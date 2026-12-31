// Project folder search: user-designated folders scanned recursively for
// project-related documents. Pure path/name helpers live here so both the
// project model and the workbench service can share validation rules.
import { existsSync, realpathSync, statSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export const MAX_PROJECT_FOLDERS = 20
export const MAX_PROJECT_FOLDER_FILES = 300
const MAX_FOLDER_DEPTH = 6
const MAX_FOLDER_VISITS = 20000

// Broader than the conversation-output allow-list: a user-designated project
// folder may contain code, notebooks, data tables and scientific formats too.
export const PROJECT_FOLDER_EXTENSIONS = new Set([
  '.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.md', '.tex', '.zip', '.epub', '.mobi',
  '.txt', '.csv', '.tsv', '.html', '.htm', '.json', '.ris', '.bib', '.rtf',
  '.png', '.jpg', '.jpeg', '.svg', '.webp', '.tif', '.tiff', '.gif', '.bmp',
  '.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v', '.mp3', '.wav', '.m4a', '.srt', '.vtt',
  '.fa', '.fasta', '.fna', '.faa', '.pdb', '.cif', '.pdbqt', '.sdf', '.mol', '.mol2',
  '.fastq', '.fq', '.sam', '.bam', '.vcf', '.gff', '.gff3', '.gtf', '.bed', '.gb', '.gbk',
  '.parquet', '.gz', '.tar', '.7z', '.rar', '.pkl', '.pickle', '.npy', '.npz', '.h5', '.hdf5', '.rds', '.rdata',
  '.py', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.r', '.sh', '.ps1', '.bat', '.cmd', '.sql', '.ipynb',
  '.yaml', '.yml', '.toml', '.ini', '.cfg', '.xml', '.java', '.c', '.cc', '.cpp', '.h', '.hpp', '.go', '.rs',
  '.rb', '.php', '.css', '.scss', '.less', '.vue', '.svelte', '.drawio', '.mmd', '.log', '.out', '.err',
])

// Dependency, VCS and build/cache directories are never project deliverables.
// Unlike the general auto-import filter, `archive`/`backup` are allowed here
// because a user-designated project folder may deliberately hold old versions.
const PROJECT_FOLDER_SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', '.dsh', '.trae', '.cache', '__pycache__', 'site-packages',
  '.venv', 'venv', 'dist', 'build', '.next', '.nuxt', '.idea', '.vscode', '.pytest_cache',
  '.mypy_cache', '.ruff_cache', '.tox', 'coverage', 'tmp', 'temp',
])

const PROJECT_FOLDER_SKIP_NAMES = /^(?:README|INDEX|HANDOFF|SKILL|AGENTS|CLAUDE|LICENSE|NOTICE)(?:\.[A-Za-z0-9]+)?$|^(?:manifest|_manifest)(?:[_\-][A-Za-z0-9_-]+)*(?:\.json)?$|^(?:manifest(?:\.json)?|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock)$|交接/iu

export function folderKey(value) {
  return String(value || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

/** Expand ~, strip quotes and resolve an absolute path; returns '' for invalid input. */
export function cleanFolderInput(raw) {
  let value = String(raw ?? '').trim()
  if (!value || value.includes('\0')) return ''
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1).trim()
  }
  if (value === '~') value = os.homedir()
  else if (value.startsWith('~/') || value.startsWith('~\\')) value = path.join(os.homedir(), value.slice(2))
  if (value.length > 1000) return ''
  if (!path.isAbsolute(value) && !/^[A-Za-z]:[\\/]/.test(value) && !value.startsWith('\\\\')) return ''
  try { return path.resolve(value) } catch { return '' }
}

/** Normalize a user-editable folder list; arrays or newline-separated text. */
export function normalizeScanDirList(value, maxItems = 30) {
  const list = Array.isArray(value)
    ? value
    : typeof value === 'string' ? value.split(/\r?\n/u) : []
  const result = []
  const seen = new Set()
  for (const item of list) {
    if (typeof item !== 'string') continue
    const cleaned = cleanFolderInput(item)
    if (!cleaned) continue
    const key = folderKey(cleaned)
    if (!key || seen.has(key)) continue
    seen.add(key)
    result.push(cleaned)
    if (result.length >= maxItems) break
  }
  return result
}

/** Validate that the folder exists, is a directory, and return its canonical path. */
export function canonicalExistingFolder(raw) {
  const cleaned = cleanFolderInput(raw)
  if (!cleaned) throw new Error('请填写文件夹的绝对路径（例如 D:\\资料\\项目文档）')
  let resolved
  try {
    resolved = realpathSync.native(cleaned)
  } catch (error) {
    if (error?.code === 'ENOENT') throw new Error('文件夹不存在：' + cleaned)
    throw new Error('无法访问文件夹：' + (error?.message || cleaned))
  }
  let info
  try { info = statSync(resolved) } catch (error) {
    throw new Error('无法访问文件夹：' + (error?.message || cleaned))
  }
  if (!info.isDirectory()) throw new Error('这不是文件夹：' + cleaned)
  return resolved
}

export function folderExists(folder) {
  try { return existsSync(folder) && statSync(folder).isDirectory() } catch { return false }
}

/** Filename aliases for name/tag based auto-discovery of project outputs. */
export function autoImportTerms(project) {
  const terms = new Set()
  const phrases = new Set()
  const separators = /[\s_\-./\\()（）【】\[\]·:：]+/
  const add = (value) => {
    const raw = String(value || '').trim().toLowerCase()
    if (!raw) return
    const parts = raw.split(separators).filter(Boolean)
    const compact = parts.join('')
    if (compact.length >= 2) terms.add(compact)
    if (parts.length > 1) {
      for (const part of parts) {
        if (part.length >= 2) terms.add(part)
      }
      if (compact.length >= 4) phrases.add(compact)
    }
    // Split embedded Latin words even when the name also contains Chinese,
    // e.g. "乳铁蛋白_bLF" must match both "乳铁蛋白_方案.md" and "bLF.pdf".
    for (const word of raw.split(/[^a-z0-9]+/).filter(Boolean)) {
      if (word.length >= 3) terms.add(word)
    }
    for (const run of raw.match(/[\u4e00-\u9fff]+/g) || []) {
      if (run.length >= 2 && run !== compact) terms.add(run)
    }
  }
  add(project?.name)
  for (const tag of (Array.isArray(project?.tags) ? project.tags : [])) add(tag)
  return {
    terms: [...terms].sort((a, b) => b.length - a.length),
    phrases,
  }
}

export function filenameMatchesTerms(name, terms, phrases) {
  const lower = String(name || '').toLowerCase()
  const compact = lower.replace(/[\s_\-./\\()（）【】\[\]·:：]+/g, '')
  const words = new Set(lower.split(/[^a-z0-9]+/).filter(Boolean))
  return terms.some((term) => {
    if (/^[\x00-\x7f]+$/.test(term)) {
      // Bare ASCII names must match a whole token ("AI" must not match
      // "training"). Multi-word compact phrases may match across separators.
      return words.has(term)
        || (term.length >= 4 && phrases.has(term) && compact.includes(term))
    }
    return lower.includes(term) || compact.includes(term)
  })
}

function pathSegments(value) {
  return String(value || '').split(/[\\/]+/).filter((part) => part && !/^[A-Za-z]:$/.test(part))
}

/** "term1 term2" = OR, "a+b" = all tokens inside one term. */
export function parseMatchRule(rule) {
  return String(rule || '').split(/\s+/u)
    .map((term) => term.split('+').map((part) => part.trim().toLowerCase()).filter(Boolean))
    .filter((group) => group.length > 0)
}

export function textMatchesRule(text, ruleGroups) {
  const lower = String(text || '').toLowerCase()
  if (!lower) return false
  return ruleGroups.some((group) => group.every((token) => lower.includes(token)))
}

/** Same version-family split as workbench's outputFamily. */
export function fileFamilyName(filePath) {
  const base = path.basename(String(filePath || ''))
  const stem = base.replace(/\.[^.]+$/, '')
  let match = stem.match(/^(.+?)[_ -]?[vV](\d+(?:\.\d+)*)(?:_\d{8})?$/)
  if (!match) match = stem.match(/^(.+?)[_ -]?第(\d+)版$/)
  return (match ? match[1] : stem).toLowerCase()
}

/** Whether any segment of the folder path names this project (e.g. D:\资料\乳铁蛋白). */
export function folderMatchesProject(folderPath, terms, phrases) {
  return pathSegments(folderPath).some((segment) => filenameMatchesTerms(segment, terms, phrases))
}

/**
 * Recursively collect project-related files from explicitly assigned folders.
 * A file is included when its name matches the project name/tags, or when its
 * folder (or an ancestor inside the assigned folder) matches the project — so
 * a folder named after the project contributes even generically named files.
 */
export async function collectProjectFolderFiles(project, folders, options = {}) {
  const { terms, phrases } = autoImportTerms(project)
  const ruleGroups = parseMatchRule(options.matchRule)
  const useRule = ruleGroups.length > 0
  const matchName = (name) => (useRule
    ? textMatchesRule(name, ruleGroups)
    : filenameMatchesTerms(name, terms, phrases))
  const matchFolderPath = (folderPath) => (useRule
    ? pathSegments(folderPath).some((segment) => textMatchesRule(segment, ruleGroups))
    : folderMatchesProject(folderPath, terms, phrases))
  const excludePathKeys = options.excludePathKeys instanceof Set ? options.excludePathKeys : new Set()
  const excludeFamilyKeys = options.excludeFamilyKeys instanceof Set ? options.excludeFamilyKeys : new Set()
  const maxFiles = Number.isFinite(Number(options.maxFiles)) ? Math.max(1, Number(options.maxFiles)) : MAX_PROJECT_FOLDER_FILES
  const results = []
  const matched = new Map()
  let totalScanned = 0
  let totalSkipped = 0
  let anyCapped = false

  for (const rawFolder of normalizeScanDirList(folders, MAX_PROJECT_FOLDERS)) {
    const info = {
      path: rawFolder,
      name: path.basename(rawFolder) || rawFolder,
      exists: false,
      scanned: 0,
      matched: 0,
      capped: false,
      error: '',
    }
    results.push(info)
    let start = rawFolder
    try {
      const resolved = realpathSync.native(rawFolder)
      const st = statSync(resolved)
      if (!st.isDirectory()) {
        info.error = '不是文件夹'
        continue
      }
      info.exists = true
      start = resolved
      // Keep the canonical path visible in scan results rather than a stale link.
      info.path = resolved
    } catch (error) {
      info.error = error?.code === 'ENOENT' ? '文件夹不存在' : '无法访问文件夹'
      continue
    }
    const rootMatched = matchFolderPath(start)
    let visits = 0
    const walk = async (directory, depth, inheritedMatch) => {
      if (depth > MAX_FOLDER_DEPTH || info.capped) return
      let entries
      try { entries = await readdir(directory, { withFileTypes: true }) } catch {
        if (depth === 0) info.error = '无法读取文件夹'
        return
      }
      for (const entry of entries) {
        if (info.capped) return
        visits += 1
        if (visits > MAX_FOLDER_VISITS) {
          info.capped = true
          anyCapped = true
          return
        }
        const name = String(entry.name || '')
        if (!name || name.startsWith('.') || name.startsWith('~')) continue
        const full = path.join(directory, name)
        if (entry.isSymbolicLink()) continue
        if (entry.isDirectory()) {
          if (PROJECT_FOLDER_SKIP_DIRS.has(name.toLowerCase())) continue
          const childMatch = inheritedMatch || matchName(name)
          await walk(full, depth + 1, childMatch)
          continue
        }
        if (!entry.isFile()) continue
        info.scanned += 1
        totalScanned += 1
        const lower = name.toLowerCase()
        const dot = lower.lastIndexOf('.')
        if (dot < 0 || !PROJECT_FOLDER_EXTENSIONS.has(lower.slice(dot))) continue
        if (PROJECT_FOLDER_SKIP_NAMES.test(name)) continue
        const matchedByContext = inheritedMatch || matchName(name)
        if (!matchedByContext) {
          totalSkipped += 1
          continue
        }
        let st
        try { st = await stat(full) } catch { continue }
        if (!st.isFile()) continue
        const key = folderKey(path.resolve(full))
        if (excludePathKeys.has(key)) continue
        if (excludeFamilyKeys.size > 0 && excludeFamilyKeys.has(fileFamilyName(full))) continue
        info.matched += 1
        const previous = matched.get(key)
        if (!previous || Number(st.mtimeMs) > Number(previous.mtimeMs)) {
          matched.set(key, {
            path: full,
            folder: info.path,
            folderName: info.name,
            reason: inheritedMatch ? 'folder' : 'name',
            mtimeMs: Number(st.mtimeMs) || 0,
          })
        }
      }
    }
    await walk(start, 0, rootMatched)
  }

  let files = [...matched.values()]
  const totalMatched = files.length
  if (files.length > maxFiles) {
    anyCapped = true
    files = files
      .sort((a, b) => Number(b.mtimeMs || 0) - Number(a.mtimeMs || 0))
      .slice(0, maxFiles)
  }
  return {
    files,
    folders: results,
    scanned: totalScanned,
    matched: totalMatched,
    skipped: totalSkipped,
    capped: anyCapped,
  }
}
