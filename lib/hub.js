// Local bridge for 环节产出 (stage outputs) shown by the workbench UI.
// Data is owned by the workbench itself: lib/outputs_hub.py reads
//   <DSH_HOME>/storages/project-workbench/outputs.v1.json  (optional stage config)
//   <DSH_HOME>/storages/project-workbench/state.v1.json
//   <DSH_HOME>/storages/project-workbench/ledger.json     (optional delivery ledger)
// and prints one JSON document. The exporter is read-only: auto-discovered links
// are applied in memory only. When Python is unavailable the hub is simply empty
// and the rest of the workbench keeps working.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = 'outputs_hub.py'
const SCRIPT_DIR = process.env.WORKBENCH_OUTPUTS_DIR
  ? resolve(process.env.WORKBENCH_OUTPUTS_DIR)
  : HERE
const CACHE_MS = 30000
let cache = null
let cacheAt = 0
let inflight = null
let generation = 0

function candidates() {
  const list = []
  if (process.env.WORKBENCH_OUTPUTS_PYTHON) {
    list.push({ cmd: process.env.WORKBENCH_OUTPUTS_PYTHON, args: [] })
  }
  if (process.platform === 'win32') {
    list.push({ cmd: join(homedir(), 'AppData', 'Local', 'Programs', 'Python', 'Python312', 'python.exe'), args: [] })
    list.push({ cmd: 'python', args: [] })
    list.push({ cmd: 'py', args: ['-3'] })
    list.push({ cmd: 'python3', args: [] })
  } else {
    list.push({ cmd: 'python3', args: [] })
    list.push({ cmd: 'python', args: [] })
  }
  const seen = new Set()
  return list.filter((item) => {
    const key = `${item.cmd}\u0000${item.args.join('\u0000')}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function looksLikePath(cmd) {
  return isAbsolute(cmd) || cmd.includes('/') || cmd.includes('\\')
}

function runOnce(candidate) {
  return new Promise((resolveDone, reject) => {
    const script = join(SCRIPT_DIR, SCRIPT)
    execFile(candidate.cmd, [...candidate.args, '-B', '-X', 'utf8', script], {
      cwd: SCRIPT_DIR,
      timeout: 25000,
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
    }, (error, stdout) => {
      if (error) return reject(error)
      try { resolveDone(JSON.parse(String(stdout || ''))) } catch (e) { reject(e) }
    })
  })
}

async function exportHub() {
  const script = join(SCRIPT_DIR, SCRIPT)
  if (!existsSync(script)) throw new Error('outputs_hub.py missing')
  const errors = []
  for (const candidate of candidates()) {
    if (looksLikePath(candidate.cmd) && !existsSync(candidate.cmd)) continue
    try {
      return await runOnce(candidate)
    } catch (error) {
      errors.push(error)
    }
  }
  const detail = errors.map((error) => error?.code || error?.message || 'failed').join(', ')
  throw new Error('no Python interpreter available' + (detail ? ` (${detail})` : ''))
}

export async function loadHubData() {
  if (cache && Date.now() - cacheAt < CACHE_MS) return cache
  if (inflight) return inflight
  const started = generation
  inflight = (async () => {
    try {
      const data = await exportHub()
      if (started === generation) {
        cache = data
        cacheAt = Date.now()
        return data
      }
      // A mutation invalidated the cache while this export was running; never
      // persist pre-mutation data and restart from the current state.
      return loadHubData()
    } catch {
      return started === generation ? cache : loadHubData()
    } finally {
      if (started === generation) inflight = null
    }
  })()
  return inflight
}

/** Drop the in-memory export cache so the next state read reflects new links. */
export function invalidateHubCache() {
  cache = null
  cacheAt = 0
  generation += 1
  inflight = null
}
