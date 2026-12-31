import {
  CHALLENGE_SEVERITIES,
  CHALLENGE_STATUSES,
  CONTENT_TYPES,
  DEV_STAGES,
  PLATFORM_GROUPS,
  PLATFORMS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  PUBLICATION_STATUSES,
  PUBLISHING_STAGES,
  RELEASE_STATUSES,
} from './constants.js'
import { openPathWithDefaultApp } from './open-doc.js'
import { pickFolder } from './folder-picker.js'
import { clip } from './session-util.js'

export const API_PREFIX = '/project-workbench/api'
const MAX_BODY_BYTES = 1_000_000

class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': String(Buffer.byteLength(text)),
  })
  res.end(text)
}

function sendError(res, status, code, message) {
  sendJson(res, status, { ok: false, error: { code, message } })
}

function readJson(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    let settled = false
    const fail = (error) => {
      if (settled) return
      settled = true
      reject(error)
    }
    req.on('data', (chunk) => {
      if (settled) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > maxBytes) {
        fail(new HttpError(413, 'PAYLOAD_TOO_LARGE', '请求内容过大'))
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (text === '') return resolve({})
      try {
        const parsed = JSON.parse(text)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return reject(new HttpError(400, 'INVALID_REQUEST', '请求 JSON 必须是对象'))
        resolve(parsed)
      } catch {
        reject(new HttpError(400, 'INVALID_REQUEST', '请求 JSON 无法解析'))
      }
    })
    req.on('error', () => fail(new HttpError(400, 'INVALID_REQUEST', '请求读取失败')))
  })
}

export function catalog() {
  return {
    devStages: DEV_STAGES,
    publishingStages: PUBLISHING_STAGES,
    projectTypes: PROJECT_TYPES,
    projectStatuses: PROJECT_STATUSES,
    releaseStatuses: RELEASE_STATUSES,
    publicationStatuses: PUBLICATION_STATUSES,
    challengeStatuses: CHALLENGE_STATUSES,
    challengeSeverities: CHALLENGE_SEVERITIES,
    platformGroups: PLATFORM_GROUPS,
    platforms: PLATFORMS,
    contentTypes: CONTENT_TYPES,
  }
}

function methodNotAllowed(res, allowed) {
  res.setHeader('allow', allowed.join(', '))
  sendError(res, 405, 'METHOD_NOT_ALLOWED', `仅支持 ${allowed.join(', ')}`)
}

/**
 * Build the same-origin JSON API. Authentication is inherited from DSH's Web
 * server; this handler never opts out to anonymous access.
 */
export function createWorkbenchApi(service) {
  return async function handler(req, res) {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = url.pathname.replace(/\/+$/, '') || '/'
      if (!pathname.startsWith(API_PREFIX)) return sendError(res, 404, 'NOT_FOUND', '接口不存在')
      const sub = pathname.slice(API_PREFIX.length) || '/'
      const method = String(req.method || 'GET').toUpperCase()

      if (sub === '/state') {
        if (method !== 'GET') return methodNotAllowed(res, ['GET'])
        const state = await service.getPublicState()
        return sendJson(res, 200, { ok: true, state, catalog: catalog() })
      }

      if (sub === '/scan') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req, 4096)
        service.scan({ force: body.force === true }).catch(() => {})
        return sendJson(res, 202, { ok: true, accepted: true })
      }

      if (sub === '/settings') {
        if (method !== 'POST' && method !== 'PATCH') return methodNotAllowed(res, ['POST', 'PATCH'])
        const body = await readJson(req)
        const state = await service.updateSettings(body)
        return sendJson(res, 200, { ok: true, state })
      }

      if (sub === '/schedule/action') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req, 4096)
        const state = await service.scheduleAction(String(body.action || ''))
        return sendJson(res, 200, { ok: true, state })
      }

      if (sub === '/open-doc') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req, 4096)
        try {
          const roots = typeof service.getAllowedRoots === 'function' ? service.getAllowedRoots() : []
          const result = await openPathWithDefaultApp(body.path, { allowedRoots: roots })
          return sendJson(res, 200, { ok: true, path: result.path })
        } catch (error) {
          const status = Number(error?.status) || 502
          return sendError(res, status, error?.code || 'OPEN_DOC_FAILED', clip(String(error?.message || '打开文档失败'), 400))
        }
      }

      if (sub === '/pick-folder') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        try {
          const result = await pickFolder()
          return sendJson(res, 200, { ok: true, ...result })
        } catch (error) {
          return sendError(res, 500, 'PICK_FOLDER_FAILED', clip(String(error?.message || '无法打开文件夹选择框'), 300))
        }
      }

      const candidateMatch = sub.match(/^\/candidates\/([^/]+)\/(register|dismiss)$/)
      if (candidateMatch) {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const id = decodeURIComponent(candidateMatch[1])
        if (candidateMatch[2] === 'dismiss') {
          const result = await service.dismissCandidate(id)
          return sendJson(res, 200, { ok: true, ...result })
        }
        const body = await readJson(req, 4096)
        const result = await service.registerCandidate(id, {
          autoUpdate: body.autoUpdate !== false,
          name: typeof body.name === 'string' ? body.name : undefined,
        })
        return sendJson(res, 200, { ok: true, ...result })
      }

      if (sub === '/projects') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req)
        const project = await service.createProject(body)
        return sendJson(res, 201, { ok: true, project })
      }

      const folderMatch = sub.match(/^\/projects\/([^/]+)\/folders$/)
      if (folderMatch) {
        const id = decodeURIComponent(folderMatch[1])
        if (method === 'POST') {
          const body = await readJson(req, 4096)
          const result = await service.addProjectFolder(id, body.path)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (method === 'DELETE') {
          const body = await readJson(req, 4096)
          const result = await service.removeProjectFolder(id, body.path)
          return sendJson(res, 200, { ok: true, ...result })
        }
        return methodNotAllowed(res, ['POST', 'DELETE'])
      }

      const projectMatch = sub.match(/^\/projects\/([^/]+)(?:\/(discover|refresh-links|scan-folders|assign-output|ignore-output|stages\/add|stages\/rename|stages\/delete|stages\/reorder))?$/)
      if (projectMatch) {
        const id = decodeURIComponent(projectMatch[1])
        if (projectMatch[2] === 'refresh-links') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const result = await service.refreshAutoLinks(id)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'discover') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const result = await service.autoDiscoverProject(id, { full: true })
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'scan-folders') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const result = await service.scanProjectFolders(id)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'assign-output') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const body = await readJson(req, 4096)
          const result = await service.assignPendingOutput(id, body)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'ignore-output') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const body = await readJson(req, 4096)
          const result = await service.ignoreOutput(id, body)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'stages/add') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const body = await readJson(req, 4096)
          const result = await service.addOutputStage(id, body)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'stages/rename') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const body = await readJson(req, 4096)
          const result = await service.renameOutputStage(id, body)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'stages/delete') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const body = await readJson(req, 4096)
          const result = await service.deleteOutputStage(id, body)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (projectMatch[2] === 'stages/reorder') {
          if (method !== 'POST') return methodNotAllowed(res, ['POST'])
          const body = await readJson(req, 4096)
          const result = await service.reorderOutputStages(id, body)
          return sendJson(res, 200, { ok: true, ...result })
        }
        if (method !== 'PATCH' && method !== 'POST') return methodNotAllowed(res, ['PATCH', 'POST'])
        const body = await readJson(req)
        const project = await service.updateProject(id, body)
        return sendJson(res, 200, { ok: true, project })
      }

      if (sub === '/review/run') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req, 16_384)
        const report = await service.runReview({
          trigger: typeof body.trigger === 'string' ? body.trigger : 'manual',
          projectIds: Array.isArray(body.projectIds) ? body.projectIds : null,
          useModel: body.useModel !== false,
          classifyWithModel: typeof body.classifyWithModel === 'boolean' ? body.classifyWithModel : undefined,
        })
        return sendJson(res, 200, { ok: true, report })
      }

      if (sub === '/review/undo') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req, 4096)
        const reportId = String(body.reportId || '')
        if (!reportId) throw new HttpError(400, 'INVALID_REQUEST', '缺少 reportId')
        const result = await service.undoReview(reportId)
        return sendJson(res, 200, { ok: true, ...result })
      }

      if (sub === '/export') {
        if (method !== 'GET') return methodNotAllowed(res, ['GET'])
        const state = await service.getPublicState()
        const payload = {
          exportedAt: new Date().toISOString(),
          format: 'project-workbench/v1',
          settings: state.settings,
          schedule: state.schedule,
          projects: state.projects,
        }
        return sendJson(res, 200, { ok: true, export: payload })
      }

      return sendError(res, 404, 'NOT_FOUND', '接口不存在')
    } catch (error) {
      const status = Number(error?.status) || 400
      const message = clip(String(error?.message || '操作失败'), 500)
      if (process.env.DSH_PROJECT_WORKBENCH_DEBUG === '1') console.error('[project-workbench]', error)
      return sendError(res, status, error?.code || 'REQUEST_FAILED', message)
    }
  }
}
