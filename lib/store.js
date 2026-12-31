import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export const STATE_VERSION = 1

export function defaultStateFile(env = process.env) {
  const home = env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'storages', 'project-workbench', 'state.v1.json')
}

export function defaultSettings() {
  return {
    enabled: true,
    reviewEnabled: true,
    reviewTime: '21:30',
    intervalDays: 1,
    timezone: 'Asia/Shanghai',
    autoScanOnStart: true,
    promptCandidates: true,
    autoCapture: true,
    classifyOutputsWithModel: false,
    scanDirs: [],
  }
}

export function defaultState(now = Date.now()) {
  return {
    version: STATE_VERSION,
    meta: {
      createdAt: now,
      updatedAt: now,
      revision: 0,
      lastScanAt: null,
      nextProjectSeq: 1,
      restoredFromCorruptionAt: null,
    },
    settings: defaultSettings(),
    schedule: {
      nextReviewAt: null,
      pendingReview: null,
      lastPromptAt: null,
      lastReviewAt: null,
      lastSkipAt: null,
    },
    projects: [],
    candidates: [],
    sessions: {},
    decisions: {},
    reviewReports: [],
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeLoadedState(raw, now) {
  const base = defaultState(now)
  if (!isObject(raw)) throw new Error('根节点不是对象')
  const state = {
    ...base,
    ...raw,
    meta: { ...base.meta, ...(isObject(raw.meta) ? raw.meta : {}) },
    settings: { ...base.settings, ...(isObject(raw.settings) ? raw.settings : {}) },
    schedule: { ...base.schedule, ...(isObject(raw.schedule) ? raw.schedule : {}) },
    projects: Array.isArray(raw.projects) ? raw.projects : [],
    candidates: Array.isArray(raw.candidates) ? raw.candidates : [],
    sessions: isObject(raw.sessions) ? raw.sessions : {},
    decisions: isObject(raw.decisions) ? raw.decisions : {},
    reviewReports: Array.isArray(raw.reviewReports) ? raw.reviewReports : [],
  }
  if (state.version !== STATE_VERSION) {
    // The storage path is versioned. A foreign future version is never guessed:
    // keep a backup and start clean instead of writing through unknown fields.
    throw new Error(`不支持的存储版本：${String(raw.version)}`)
  }
  return state
}

export class WorkbenchStore {
  constructor(options = {}) {
    this.file = options.file || defaultStateFile(options.env)
    this.now = options.now || (() => Date.now())
    this.state = defaultState(this.now())
    this.loaded = false
    this.loadError = null
    this.corruptBackup = null
    this.writeError = null
    this._queue = Promise.resolve()
  }

  async load() {
    if (this.loaded) return this.state
    let parsed
    try {
      const text = await readFile(this.file, 'utf8')
      parsed = JSON.parse(text)
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        this.state = defaultState(this.now())
        this.loaded = true
        return this.state
      }
      this.loadError = String(error?.message || error)
      await this.#backupCorrupt()
      this.state = defaultState(this.now())
      this.loaded = true
      await this.#save(this.state)
      return this.state
    }
    try {
      this.state = normalizeLoadedState(parsed, this.now())
    } catch (error) {
      this.loadError = String(error?.message || error)
      await this.#backupCorrupt()
      this.state = defaultState(this.now())
      this.state.meta.restoredFromCorruptionAt = this.now()
      this.loaded = true
      await this.#save(this.state)
      return this.state
    }
    this.loaded = true
    return this.state
  }

  async #backupCorrupt() {
    const backup = `${this.file}.corrupt-${this.now()}`
    try {
      await mkdir(path.dirname(this.file), { recursive: true })
      await rename(this.file, backup)
      this.corruptBackup = backup
    } catch {
      this.corruptBackup = null
    }
  }

  async #save(state) {
    const temp = `${this.file}.${process.pid}.${this.now()}.tmp`
    try {
      await mkdir(path.dirname(this.file), { recursive: true })
      await writeFile(this.file + '.bak', JSON.stringify(state, null, 2), 'utf8').catch(() => {})
      await writeFile(temp, JSON.stringify(state, null, 2), 'utf8')
      try {
        await rename(temp, this.file)
      } catch {
        try { await unlink(this.file) } catch { /* absent is fine */ }
        await rename(temp, this.file)
      }
      this.writeError = null
    } catch (error) {
      this.writeError = String(error?.message || error)
      try { await unlink(temp) } catch { /* best effort */ }
      throw error
    }
  }

  /**
   * Clone → mutate → persist → publish. A failed mutation never leaves a partial
   * draft in memory; concurrent mutations are serialized by this queue.
   */
  mutate(mutator) {
    const run = async () => {
      if (!this.loaded) await this.load()
      const draft = structuredClone(this.state)
      const result = await mutator(draft)
      draft.meta.revision = Number(this.state.meta.revision || 0) + 1
      draft.meta.updatedAt = this.now()
      await this.#save(draft)
      this.state = draft
      return result
    }
    const next = this._queue.then(run, run)
    this._queue = next.then(() => undefined, () => undefined)
    return next
  }
}

export function defaultDataDirectory(env = process.env) {
  return path.dirname(defaultStateFile(env))
}
