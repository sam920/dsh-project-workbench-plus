import { randomUUID } from 'node:crypto'
import {
  CHALLENGE_SEVERITIES,
  CHALLENGE_STATUSES,
  CONTENT_TYPES,
  DEV_STAGES,
  PLATFORMS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  PUBLICATION_STATUSES,
  PUBLISHING_STAGES,
  RELEASE_STATUSES,
  STAGE_IDS,
  STATUS_IDS,
  TYPE_IDS,
  PUBLISHING_STAGE_IDS,
  RELEASE_STATUS_IDS,
  PUBLICATION_STATUS_IDS,
} from './constants.js'
import { normalizeVersion } from './review.js'
import { clip, inline } from './session-util.js'
import { normalizeScanDirList } from './folders.js'

export function uid(prefix = 'id') {
  return `${prefix}-${randomUUID()}`
}

export function nowIso(ms = Date.now()) {
  return new Date(ms).toISOString()
}

function text(value, max = 4000) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max)
}

function oneLine(value, max = 240) {
  return inline(value).slice(0, max)
}

function stringList(value, maxItems = 30, maxChars = 400) {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\n+/u) : []
  return [...new Set(list.map((item) => text(item, maxChars)).filter(Boolean))].slice(0, maxItems)
}

function bool(value, fallback = false) {
  return typeof value === 'boolean' ? value : fallback
}

function idOf(raw, prefix, old) {
  if (old && typeof old.id === 'string' && old.id) return old.id
  if (raw && typeof raw.id === 'string' && raw.id && raw.id.length <= 160) return raw.id
  return uid(prefix)
}

function idSet(items) {
  return new Set((Array.isArray(items) ? items : []).map((item) => item?.id).filter(Boolean))
}

// PATCH bodies resend whole arrays (e.g. nextActions, releases). Re-normalizing
// unchanged children must not bump their updatedAt, otherwise every PATCH looks
// like a change to every array and pollutes the project history with no-ops.
function stampUpdatedAt(old, next) {
  if (!old) return next
  const content = (item) => {
    const { updatedAt, ...rest } = item
    return JSON.stringify(rest)
  }
  return content(old) === content(next) ? { ...next, updatedAt: Number(old.updatedAt) || next.updatedAt } : next
}

function normalizeIdArray(raw, oldList, normalizeItem) {
  const oldById = new Map((oldList || []).map((item) => [item.id, item]))
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set()
  const out = []
  for (const rawItem of list) {
    if (!rawItem || typeof rawItem !== 'object') continue
    const normalized = normalizeItem(rawItem, oldById.get(rawItem.id))
    if (!normalized) continue
    if (seen.has(normalized.id)) continue
    seen.add(normalized.id)
    out.push(normalized)
  }
  return out.slice(0, 120)
}

function normalizeMilestone(raw, old) {
  const title = oneLine(raw.title ?? old?.title, 160)
  if (!title) return null
  return {
    id: idOf(raw, 'mil', old),
    title,
    status: ['todo', 'doing', 'done'].includes(raw.status) ? raw.status : (old?.status || 'todo'),
    due: oneLine(raw.due ?? old?.due ?? '', 32),
    notes: text(raw.notes ?? old?.notes ?? '', 800),
  }
}

function normalizeRelease(raw, old) {
  const version = normalizeVersion(raw.version ?? old?.version ?? 'v0.1.0', normalizeVersion(old?.version, 'v0.1.0'))
  const status = RELEASE_STATUS_IDS.has(raw.status) ? raw.status : (RELEASE_STATUS_IDS.has(old?.status) ? old.status : 'planned')
  return stampUpdatedAt(old, {
    id: idOf(raw, 'rel', old),
    version,
    name: oneLine(raw.name ?? old?.name ?? `${version} 版本`, 100),
    status,
    devStage: STAGE_IDS.has(raw.devStage) ? raw.devStage : (STAGE_IDS.has(old?.devStage) ? old.devStage : 'p1'),
    publishStage: PUBLISHING_STAGE_IDS.has(raw.publishStage) ? raw.publishStage : (PUBLISHING_STAGE_IDS.has(old?.publishStage) ? old.publishStage : 'not_started'),
    notes: text(raw.notes ?? old?.notes ?? '', 4000),
    link: text(raw.link ?? old?.link ?? '', 1200),
    date: oneLine(raw.date ?? old?.date ?? '', 32),
    origin: raw.origin || old?.origin || 'manual',
    sourceSessionId: oneLine(raw.sourceSessionId ?? old?.sourceSessionId ?? '', 160),
    sourceSessionTitle: oneLine(raw.sourceSessionTitle ?? old?.sourceSessionTitle ?? '', 200),
    sourceMessageSeq: raw.sourceMessageSeq ?? old?.sourceMessageSeq ?? null,
    evidence: text(raw.evidence ?? old?.evidence ?? '', 1200),
    createdAt: Number(old?.createdAt) || Number(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  })
}

function normalizePublication(raw, old) {
  const platform = String(raw.platform ?? old?.platform ?? 'other').trim()
  const validPlatform = PLATFORMS.some((item) => item.id === platform) ? platform : (platform || 'other')
  return stampUpdatedAt(old, {
    id: idOf(raw, 'pub', old),
    platform: validPlatform,
    title: oneLine(raw.title ?? old?.title ?? '未命名发布', 180),
    contentType: CONTENT_TYPES.some((item) => item.id === (raw.contentType ?? old?.contentType)) ? (raw.contentType ?? old?.contentType) : 'article',
    status: PUBLICATION_STATUS_IDS.has(raw.status) ? raw.status : (PUBLICATION_STATUS_IDS.has(old?.status) ? old.status : 'planned'),
    url: text(raw.url ?? old?.url ?? '', 1600),
    publishedAt: oneLine(raw.publishedAt ?? old?.publishedAt ?? '', 40),
    account: oneLine(raw.account ?? old?.account ?? '', 100),
    productionId: oneLine(raw.productionId ?? old?.productionId ?? '', 160),
    notes: text(raw.notes ?? old?.notes ?? '', 2000),
    origin: raw.origin || old?.origin || 'manual',
    sourceSessionId: oneLine(raw.sourceSessionId ?? old?.sourceSessionId ?? '', 160),
    sourceSessionTitle: oneLine(raw.sourceSessionTitle ?? old?.sourceSessionTitle ?? '', 200),
    sourceMessageSeq: raw.sourceMessageSeq ?? old?.sourceMessageSeq ?? null,
    evidence: text(raw.evidence ?? old?.evidence ?? '', 1200),
    createdAt: Number(old?.createdAt) || Number(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  })
}

function normalizeProductionVersion(raw, old) {
  const at = Number(raw.at ?? old?.at) || Date.now()
  const version = normalizeVersion(raw.version ?? old?.version ?? 'v0.1', 'v0.1')
  return {
    id: idOf(raw, 'prv', old),
    version,
    at,
    stage: PUBLISHING_STAGE_IDS.has(raw.stage) ? raw.stage : (PUBLISHING_STAGE_IDS.has(old?.stage) ? old.stage : 'text_editing'),
    notes: text(raw.notes ?? old?.notes ?? '', 2000),
    artifactPath: text(raw.artifactPath ?? old?.artifactPath ?? '', 1200),
    sourceMessageSeq: raw.sourceMessageSeq ?? old?.sourceMessageSeq ?? null,
  }
}

function normalizeProduction(raw, old) {
  const title = oneLine(raw.title ?? old?.title ?? '未命名内容作品', 160)
  const version = normalizeVersion(raw.version ?? old?.version ?? 'v0.1', 'v0.1')
  const stage = PUBLISHING_STAGE_IDS.has(raw.stage) ? raw.stage : (PUBLISHING_STAGE_IDS.has(old?.stage) ? old.stage : 'text_editing')
  const rawVersions = Array.isArray(raw.versions) ? raw.versions : (Array.isArray(old?.versions) ? old.versions : [])
  const oldVersions = Array.isArray(old?.versions) ? old.versions : []
  const oldVersionById = new Map(oldVersions.filter((item) => item?.id).map((item) => [item.id, item]))
  let versions = normalizeIdArray(rawVersions, oldVersions, (item, prior) => normalizeProductionVersion(item, oldVersionById.get(item.id) || prior))
  if (!Array.isArray(raw.versions) && old) versions = old.versions || versions
  if (versions.length === 0) {
    versions = [normalizeProductionVersion({ version, at: Number(old?.createdAt) || Date.now(), stage, notes: raw.notes ?? old?.notes, artifactPath: raw.artifactPath ?? old?.artifactPath }, null)]
  }
  return stampUpdatedAt(old, {
    id: idOf(raw, 'prd', old),
    title,
    type: ['article', 'video', 'animation', 'slides', 'card', 'other'].includes(raw.type ?? old?.type) ? (raw.type ?? old?.type) : 'other',
    workflow: ['dsh', 'grokbot', 'other'].includes(raw.workflow ?? old?.workflow) ? (raw.workflow ?? old?.workflow) : 'dsh',
    version,
    stage,
    sourceSessionId: oneLine(raw.sourceSessionId ?? old?.sourceSessionId ?? '', 160),
    sourceSessionTitle: oneLine(raw.sourceSessionTitle ?? old?.sourceSessionTitle ?? '', 200),
    sourceMessageSeq: raw.sourceMessageSeq ?? old?.sourceMessageSeq ?? null,
    sourceTime: Number(raw.sourceTime ?? old?.sourceTime) || 0,
    artifactPath: text(raw.artifactPath ?? old?.artifactPath ?? '', 1200),
    notes: text(raw.notes ?? old?.notes ?? '', 3000),
    origin: raw.origin || old?.origin || 'manual',
    versions,
    createdAt: Number(old?.createdAt) || Number(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  })
}

function normalizeChallenge(raw, old) {
  const title = oneLine(raw.title ?? old?.title ?? '', 140)
  if (!title) return null
  return stampUpdatedAt(old, {
    id: idOf(raw, 'chl', old),
    title,
    detail: text(raw.detail ?? old?.detail ?? '', 2500),
    status: CHALLENGE_STATUSES.some((item) => item.id === (raw.status ?? old?.status)) ? (raw.status ?? old?.status) : 'open',
    severity: CHALLENGE_SEVERITIES.some((item) => item.id === (raw.severity ?? old?.severity)) ? (raw.severity ?? old?.severity) : 'medium',
    createdAt: Number(old?.createdAt) || Number(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  })
}

function normalizeNextAction(raw, old) {
  const title = oneLine(raw.title ?? old?.title ?? '', 220)
  if (!title) return null
  return stampUpdatedAt(old, {
    id: idOf(raw, 'act', old),
    title,
    done: bool(raw.done, bool(old?.done, false)),
    due: oneLine(raw.due ?? old?.due ?? '', 32),
    createdAt: Number(old?.createdAt) || Number(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  })
}

function normalizeAsset(raw, old) {
  const label = oneLine(raw.label ?? old?.label ?? '', 160)
  const url = text(raw.url ?? old?.url ?? '', 1500)
  const filePath = text(raw.path ?? old?.path ?? '', 1000)
  if (!label && !url && !filePath) return null
  return {
    id: idOf(raw, 'ast', old),
    label: label || '未命名素材',
    kind: ['link', 'file', 'note'].includes(raw.kind ?? old?.kind) ? (raw.kind ?? old?.kind) : (url ? 'link' : 'file'),
    url,
    path: filePath,
    notes: text(raw.notes ?? old?.notes ?? '', 1200),
    origin: raw.origin || old?.origin || 'manual',
    sourceSessionId: oneLine(raw.sourceSessionId ?? old?.sourceSessionId ?? '', 160),
    sourceSessionTitle: oneLine(raw.sourceSessionTitle ?? old?.sourceSessionTitle ?? '', 200),
    sourceMessageSeq: raw.sourceMessageSeq ?? old?.sourceMessageSeq ?? null,
    evidence: text(raw.evidence ?? old?.evidence ?? '', 1200),
    createdAt: Number(old?.createdAt) || Number(raw.createdAt) || Date.now(),
  }
}

function normalizeConversation(raw, old, sessionLookup) {
  const sessionId = oneLine(raw.sessionId ?? old?.sessionId ?? '', 180)
  if (!sessionId) return null
  const fromCache = typeof sessionLookup === 'function' ? sessionLookup(sessionId) : undefined
  const historical = raw.historical === true || old?.historical === true
    || ['自检自动关联', '手动关联'].includes(String(raw.label ?? old?.label ?? ''))
  const reviewedRaw = raw.reviewedThrough ?? old?.reviewedThrough
  const reviewedThrough = reviewedRaw === undefined || reviewedRaw === null || reviewedRaw === '' ? undefined : Number(reviewedRaw)
  const discoveryRaw = raw.autoDiscoveryThrough ?? old?.autoDiscoveryThrough
  const autoDiscoveryThrough = discoveryRaw === undefined || discoveryRaw === null || discoveryRaw === '' ? undefined : Number(discoveryRaw)
  return {
    sessionId,
    title: oneLine(raw.title ?? old?.title ?? fromCache?.title ?? '未命名对话', 200),
    role: (raw.role ?? old?.role) === 'main' ? 'main' : 'branch',
    label: oneLine(raw.label ?? old?.label ?? '', 100),
    ...(historical ? { historical: true } : {}),
    addedAt: Number(raw.addedAt ?? old?.addedAt) || Date.now(),
    archived: bool(raw.archived, bool(old?.archived, bool(fromCache?.archived, false))),
    updatedAt: Number(fromCache?.updatedAt ?? raw.updatedAt ?? old?.updatedAt) || 0,
    ...(Number.isFinite(reviewedThrough) ? { reviewedThrough } : {}),
    ...(Number.isFinite(autoDiscoveryThrough) ? { autoDiscoveryThrough } : {}),
  }
}

function normalizeJournalEntry(raw, old) {
  if (!raw || typeof raw !== 'object') return null
  return {
    id: idOf(raw, 'jrn', old),
    at: Number(raw.at ?? old?.at) || Date.now(),
    source: ['registration', 'review', 'manual', 'auto-discovery', 'scheduled'].includes(raw.source) ? raw.source : 'manual',
    summary: text(raw.summary ?? old?.summary ?? '', 800),
    details: stringList(raw.details ?? old?.details ?? [], 12, 260),
  }
}

function normalizeHistory(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    id: idOf(raw, 'his', null),
    at: Number(raw.at) || Date.now(),
    kind: oneLine(raw.kind || 'edit', 32),
    summary: oneLine(raw.summary || '更新项目', 360),
  }
}

export function createDefaultProject({ name, code, type = 'other', stage = 'p0', summary = '', now = Date.now() }) {
  return {
    id: uid('prj'),
    code,
    name: oneLine(name, 120) || '未命名项目',
    type: TYPE_IDS.has(type) ? type : 'other',
    status: 'active',
    summary: text(summary, 1200),
    statusSummary: '',
    tags: [],
    stage: STAGE_IDS.has(stage) ? stage : 'p0',
    currentVersion: 'v0.1.0',
    releases: [],
    intent: { origin: '', targetAudience: '', successCriteria: '', useCases: [], painPoints: [] },
    plan: { design: '', scope: '', outOfScope: '', milestones: [] },
    conversations: [],
    publishingStage: 'not_started',
    productions: [],
    publications: [],
    assets: [],
    challenges: [],
    nextActions: [],
    journal: [],
    autoUpdate: true,
    scanDirs: [],
    outputAssignments: {},
    ignoredOutputs: {},
    outputStageRenames: {},
    outputHiddenStages: [],
    outputAddedStages: [],
    outputStageOrder: [],
    reviewFromAt: now,
    lastReviewedAt: null,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    history: [],
  }
}

const FIELD_LABELS = {
  name: '项目名称',
  type: '项目类型',
  status: '项目状态',
  summary: '项目定义',
  statusSummary: '项目近况',
  tags: '标签',
  stage: '开发阶段',
  currentVersion: '当前版本',
  autoUpdate: '自动内容更新',
  scanDirs: '搜索文件夹',
  intent: '开发意图',
  plan: '规划设计',
  milestones: '里程碑',
  releases: '版本列表',
  conversations: '对话分支',
  publishingStage: '发布阶段',
  productions: '内容作品',
  publications: '发布记录',
  assets: '链接与素材',
  challenges: '难点与风险',
  nextActions: '下一步',
}

function changesOf(before, after) {
  const keys = []
  if (before.name !== after.name) keys.push('项目名称')
  if (before.type !== after.type) keys.push('项目类型')
  if (before.status !== after.status) keys.push('项目状态')
  if (before.summary !== after.summary) keys.push('项目定义')
  if (before.statusSummary !== after.statusSummary) keys.push('项目近况')
  if (JSON.stringify(before.tags) !== JSON.stringify(after.tags)) keys.push('标签')
  if (before.stage !== after.stage) keys.push('开发阶段')
  if (before.currentVersion !== after.currentVersion) keys.push('当前版本')
  if (before.autoUpdate !== after.autoUpdate) keys.push('自动内容更新')
  if (JSON.stringify(before.scanDirs) !== JSON.stringify(after.scanDirs)) keys.push('搜索文件夹')
  if (JSON.stringify(before.intent) !== JSON.stringify(after.intent)) keys.push('开发意图')
  if (JSON.stringify(before.plan) !== JSON.stringify(after.plan)) keys.push('规划设计')
  if (JSON.stringify(before.releases) !== JSON.stringify(after.releases)) keys.push('版本列表')
  if (JSON.stringify(before.conversations) !== JSON.stringify(after.conversations)) keys.push('对话分支')
  if (before.publishingStage !== after.publishingStage) keys.push('发布阶段')
  if (JSON.stringify(before.productions) !== JSON.stringify(after.productions)) keys.push('内容作品')
  if (JSON.stringify(before.publications) !== JSON.stringify(after.publications)) keys.push('发布记录')
  if (JSON.stringify(before.assets) !== JSON.stringify(after.assets)) keys.push('链接与素材')
  if (JSON.stringify(before.challenges) !== JSON.stringify(after.challenges)) keys.push('难点与风险')
  if (JSON.stringify(before.nextActions) !== JSON.stringify(after.nextActions)) keys.push('下一步')
  return keys
}

export function addHistory(project, kind, summary, at = Date.now()) {
  if (!Array.isArray(project.history)) project.history = []
  project.history.unshift({ id: uid('his'), at, kind, summary: oneLine(summary, 360) })
  if (project.history.length > 240) project.history.length = 240
}

export function addJournal(project, entry, at = Date.now()) {
  if (!Array.isArray(project.journal)) project.journal = []
  project.journal.unshift({
    id: uid('jrn'),
    at,
    source: entry.source || 'manual',
    summary: text(entry.summary || '', 800),
    details: stringList(entry.details || [], 12, 260),
  })
  if (project.journal.length > 80) project.journal.length = 80
}

/**
 * Apply a client patch to one cloned project. Unknown fields are ignored;
 * arrays supplied by the client are normalized id-by-id so deletions work.
 */
export function applyProjectPatch(project, patch, options = {}) {
  const now = options.now ?? Date.now()
  const sessionLookup = options.sessionLookup
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return []
  if (!Array.isArray(project.scanDirs)) project.scanDirs = []
  const before = structuredClone(project)

  if (Object.hasOwn(patch, 'name')) {
    const value = oneLine(patch.name, 120)
    if (value) project.name = value
  }
  if (Object.hasOwn(patch, 'type') && TYPE_IDS.has(patch.type)) project.type = patch.type
  if (Object.hasOwn(patch, 'status') && STATUS_IDS.has(patch.status)) project.status = patch.status
  if (Object.hasOwn(patch, 'summary')) project.summary = text(patch.summary, 1600)
  if (Object.hasOwn(patch, 'statusSummary')) project.statusSummary = text(patch.statusSummary, 1200)
  if (Object.hasOwn(patch, 'tags')) project.tags = stringList(patch.tags, 20, 48)
  if (Object.hasOwn(patch, 'stage') && STAGE_IDS.has(patch.stage)) project.stage = patch.stage
  if (Object.hasOwn(patch, 'currentVersion')) project.currentVersion = normalizeVersion(patch.currentVersion, project.currentVersion || 'v0.1.0')
  if (Object.hasOwn(patch, 'autoUpdate')) project.autoUpdate = bool(patch.autoUpdate, project.autoUpdate)
  if (Object.hasOwn(patch, 'scanDirs')) project.scanDirs = normalizeScanDirList(patch.scanDirs, 20)
  if (Object.hasOwn(patch, 'publishingStage') && PUBLISHING_STAGE_IDS.has(patch.publishingStage)) project.publishingStage = patch.publishingStage

  if (Object.hasOwn(patch, 'intent') && patch.intent && typeof patch.intent === 'object') {
    const incoming = patch.intent
    project.intent = {
      origin: Object.hasOwn(incoming, 'origin') ? text(incoming.origin, 3000) : project.intent?.origin || '',
      targetAudience: Object.hasOwn(incoming, 'targetAudience') ? text(incoming.targetAudience, 1600) : project.intent?.targetAudience || '',
      successCriteria: Object.hasOwn(incoming, 'successCriteria') ? text(incoming.successCriteria, 2400) : project.intent?.successCriteria || '',
      useCases: Object.hasOwn(incoming, 'useCases') ? stringList(incoming.useCases, 20, 500) : project.intent?.useCases || [],
      painPoints: Object.hasOwn(incoming, 'painPoints') ? stringList(incoming.painPoints, 20, 500) : project.intent?.painPoints || [],
    }
  }

  if (Object.hasOwn(patch, 'plan') && patch.plan && typeof patch.plan === 'object') {
    const incoming = patch.plan
    const oldPlan = project.plan || {}
    const nextPlan = {
      design: Object.hasOwn(incoming, 'design') ? text(incoming.design, 8000) : oldPlan.design || '',
      scope: Object.hasOwn(incoming, 'scope') ? text(incoming.scope, 4000) : oldPlan.scope || '',
      outOfScope: Object.hasOwn(incoming, 'outOfScope') ? text(incoming.outOfScope, 4000) : oldPlan.outOfScope || '',
      milestones: Array.isArray(incoming.milestones)
        ? normalizeIdArray(incoming.milestones, oldPlan.milestones || [], normalizeMilestone)
        : (oldPlan.milestones || []),
    }
    project.plan = nextPlan
  }

  if (Array.isArray(patch.releases)) project.releases = normalizeIdArray(patch.releases, project.releases, normalizeRelease)
  if (Array.isArray(patch.publications)) project.publications = normalizeIdArray(patch.publications, project.publications, normalizePublication)
  if (Array.isArray(patch.productions)) project.productions = normalizeIdArray(patch.productions, project.productions, normalizeProduction)
  if (Array.isArray(patch.challenges)) project.challenges = normalizeIdArray(patch.challenges, project.challenges, normalizeChallenge)
  if (Array.isArray(patch.nextActions)) project.nextActions = normalizeIdArray(patch.nextActions, project.nextActions, normalizeNextAction)
  if (Array.isArray(patch.assets)) project.assets = normalizeIdArray(patch.assets, project.assets, normalizeAsset)
  if (Array.isArray(patch.conversations)) {
    const oldById = new Map((project.conversations || []).map((item) => [item.sessionId, item]))
    const normalized = []
    const seen = new Set()
    for (const raw of patch.conversations) {
      if (!raw || typeof raw !== 'object') continue
      const conv = normalizeConversation(raw, oldById.get(raw.sessionId), sessionLookup)
      if (!conv || seen.has(conv.sessionId)) continue
      seen.add(conv.sessionId)
      normalized.push(conv)
    }
    let mainCount = 0
    for (const conv of normalized) {
      if (conv.role === 'main') mainCount += 1
      if (mainCount > 1) conv.role = 'branch'
    }
    if (normalized.length > 0 && normalized.every((conv) => conv.role !== 'main')) normalized[0].role = 'main'
    project.conversations = normalized
  }

  // Status and archive metadata stay in sync.
  if (project.status === 'archived' && before.status !== 'archived') project.archivedAt = now
  if (project.status !== 'archived') project.archivedAt = null
  if (project.archivedAt == null && project.status === 'archived') project.archivedAt = before.archivedAt || now

  if (!Array.isArray(project.releases)) project.releases = []
  if (!Array.isArray(project.productions)) project.productions = []
  if (!Array.isArray(project.publications)) project.publications = []
  if (!Array.isArray(project.challenges)) project.challenges = []
  if (!Array.isArray(project.nextActions)) project.nextActions = []
  if (!Array.isArray(project.assets)) project.assets = []

  const changed = changesOf(before, project)
  if (changed.length > 0) {
    project.updatedAt = now
    let kind = 'edit'
    if (before.status !== project.status) kind = project.status === 'archived' ? 'archive' : 'restore'
    else if (before.stage !== project.stage) kind = 'stage'
    else if (JSON.stringify(before.releases) !== JSON.stringify(project.releases)) kind = 'release'
    else if (JSON.stringify(before.productions) !== JSON.stringify(project.productions)) kind = 'production'
    else if (JSON.stringify(before.publications) !== JSON.stringify(project.publications)) kind = 'publication'
    else if (JSON.stringify(before.conversations) !== JSON.stringify(project.conversations)) kind = 'conversation'
    let summary
    if (before.stage !== project.stage) {
      const a = DEV_STAGES.find((item) => item.id === before.stage)?.label || before.stage
      const b = DEV_STAGES.find((item) => item.id === project.stage)?.label || project.stage
      summary = `开发阶段：${a} → ${b}（同时更新：${changed.filter((item) => item !== '开发阶段').join('、') || '无'}）`
    } else if (before.publishingStage !== project.publishingStage) {
      const a = PUBLISHING_STAGES.find((item) => item.id === before.publishingStage)?.label || before.publishingStage
      const b = PUBLISHING_STAGES.find((item) => item.id === project.publishingStage)?.label || project.publishingStage
      summary = `内容发布阶段：${a} → ${b}`
      kind = kind === 'edit' ? 'publishing' : kind
    } else if (before.status !== project.status) {
      summary = project.status === 'archived' ? '项目归档；工作台保留档案与对话记录' : '项目恢复为「推进中」'
    } else {
      summary = `更新了 ${changed.join('、')}`
    }
    // For concise review-generated histories the service appends its own entry.
    if (options.recordHistory !== false) addHistory(project, kind, summary, now)
  }
  return changed
}

export function publicReviewReport(report) {
  if (!report || typeof report !== 'object') return null
  return {
    id: report.id,
    at: report.at,
    trigger: report.trigger,
    analysisMode: report.analysisMode,
    warnings: report.warnings || [],
    projectIds: report.projectIds || [],
    undoneAt: report.undoneAt || null,
    items: (report.items || []).map((item) => ({
      projectId: item.projectId,
      projectName: item.projectName,
      noNewMessages: Boolean(item.noNewMessages),
      analysisMode: item.analysisMode,
      warnings: item.warnings || [],
      summary: item.summary || '',
      progress: item.progress || [],
      changes: item.changes || [],
      suggestedStage: item.suggestedStage || null,
      sourceCount: item.sourceCount || 0,
      messageCount: item.messageCount || 0,
      afterUpdatedAt: item.afterUpdatedAt || null,
    })),
  }
}
