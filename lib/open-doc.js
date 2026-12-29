// Native document opener for the project workbench.
//
// Document nodes carry a real local file path (the hub payload has `path` on
// every file entry, and workbench productions/assets have `artifactPath` /
// `path`). A click posts that path to the same-origin Workbench API, which
// validates it and asks Windows/macOS/Linux to open it with the system default
// application. No browser window/tab is opened on the way.
//
// Security: only existing files/directories under an explicitly allowed root
// are accepted. Roots are the current DSH workspaces, cwds of sessions linked
// to workbench projects (computed by the Host and passed in), the user's
// Downloads folder, and optional extra roots configured by the user:
//   - $WORKBENCH_ALLOWED_ROOTS  (path.delimiter separated)
//   - $DSH_HOME/storages/project-workbench/allowed-roots.json  {"roots":["D:/docs"]}
// Symlinks/junctions are resolved (realpath) before the containment check.
// There is intentionally NO fallback to a user's whole home directory.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

export class OpenDocError extends Error {
  constructor(message, status = 400, code = 'OPEN_DOC_FAILED') {
    super(message)
    this.name = 'OpenDocError'
    this.status = status
    this.code = code
  }
}

function realOrResolved(value) {
  try { return fs.realpathSync.native(value) } catch { return path.resolve(value) }
}

export function dshHome() {
  const env = process.env.DSH_HOME
  if (env && String(env).trim()) return path.resolve(String(env).trim())
  return path.join(os.homedir(), '.dsh')
}

/** User-configured extra roots (environment and workbench-owned config file). */
export function configuredRoots() {
  const roots = []
  const env = process.env.WORKBENCH_ALLOWED_ROOTS
  if (env) {
    for (const item of String(env).split(path.delimiter)) {
      if (item && item.trim()) roots.push(item.trim())
    }
  }
  const file = path.join(dshHome(), 'storages', 'project-workbench', 'allowed-roots.json')
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    const list = Array.isArray(data?.roots)
      ? data.roots
      : Array.isArray(data?.extra_roots) ? data.extra_roots : []
    for (const item of list) {
      if (typeof item === 'string' && item.trim()) roots.push(item.trim())
    }
  } catch { /* optional configuration */ }
  return roots
}

export function downloadsDirectory() {
  const env = process.env.WORKBENCH_DOWNLOADS_DIR
  if (env && String(env).trim()) return path.resolve(String(env).trim())
  return path.join(os.homedir(), 'Downloads')
}

/**
 * Build the effective allow-list: caller-provided workspace roots + Downloads +
 * user-configured roots. All entries are canonicalized and de-duplicated.
 */
export function defaultAllowedRoots(extraRoots = []) {
  const raw = []
  for (const item of [
    downloadsDirectory(),
    ...(Array.isArray(extraRoots) ? extraRoots : []),
    ...configuredRoots(),
  ]) {
    if (typeof item === 'string' && item.trim()) raw.push(item.trim())
  }
  return [...new Set(raw.map((item) => realOrResolved(item)))]
}

function isInside(root, candidate) {
  const rel = path.relative(root, candidate)
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel))
}

/**
 * Resolve an incoming path and enforce the allow-list.
 * @param {string} rawPath
 * @param {{ allowedRoots?: string[] }} [options] extra workspace roots supplied by the Host
 */
export function resolveAllowedPath(rawPath, options = {}) {
  const raw = String(rawPath || '').trim()
  if (!raw) throw new OpenDocError('缺少文档路径', 400, 'INVALID_PATH')
  if (raw.includes('\0')) throw new OpenDocError('文档路径无效', 400, 'INVALID_PATH')
  let candidate
  try {
    candidate = fs.realpathSync.native(path.resolve(raw))
  } catch (error) {
    if (error?.code === 'ENOENT') throw new OpenDocError('文件不存在：' + raw, 404, 'FILE_NOT_FOUND')
    throw new OpenDocError('无法解析文档路径：' + (error?.message || error), 400, 'INVALID_PATH')
  }
  let stat
  try { stat = fs.statSync(candidate) } catch (error) {
    throw new OpenDocError('无法读取文档路径：' + (error?.message || error), 400, 'INVALID_PATH')
  }
  if (!stat.isFile() && !stat.isDirectory()) throw new OpenDocError('仅支持打开文件或目录', 400, 'UNSUPPORTED_PATH')
  const roots = defaultAllowedRoots(Array.isArray(options.allowedRoots) ? options.allowedRoots : [])
  if (!roots.some((root) => isInside(root, candidate))) {
    throw new OpenDocError('路径不在允许访问的目录内', 403, 'PATH_NOT_ALLOWED')
  }
  return candidate
}

/** Hand a validated path to the OS default application (no browser involved). */
export function launchWithOs(absPath) {
  return new Promise((resolve, reject) => {
    let command
    let args
    if (process.platform === 'win32') {
      command = 'explorer.exe'
      args = [absPath]
    } else if (process.platform === 'darwin') {
      command = 'open'
      args = [absPath]
    } else {
      command = 'xdg-open'
      args = [absPath]
    }
    let child
    try {
      child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true })
    } catch (error) {
      reject(error)
      return
    }
    let settled = false
    child.once('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
    child.once('spawn', () => {
      if (settled) return
      settled = true
      child.unref()
      resolve()
    })
  })
}

export async function openPathWithDefaultApp(rawPath, options = {}) {
  const abs = resolveAllowedPath(rawPath, options)
  const launch = typeof options.launch === 'function' ? options.launch : launchWithOs
  try {
    await launch(abs)
  } catch (error) {
    throw new OpenDocError('无法用系统默认程序打开：' + (error?.message || error), 502, 'OPEN_FAILED')
  }
  return { ok: true, path: abs }
}
