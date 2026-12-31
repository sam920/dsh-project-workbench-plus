import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, resolve as resolvePath } from 'node:path'
import { DEV_STAGES, PLATFORMS, PUBLISHING_STAGES } from './constants.js'
import { detectDeliverablesFromMessages } from './deliverables.js'
import { invalidateHubCache, loadHubData } from './hub.js'
import { verifyOutputStagesWithModel } from './classify-model.js'
import {
  MAX_PROJECT_FOLDERS,
  autoImportTerms,
  canonicalExistingFolder,
  cleanFolderInput,
  collectProjectFolderFiles,
  fileFamilyName,
  filenameMatchesTerms,
  folderKey,
  normalizeScanDirList,
} from './folders.js'
import {
  buildCandidates,
  classifySession,
  devNumberFromWorkspace,
} from './detect.js'
import {
  addHistory,
  addJournal,
  applyProjectPatch,
  createDefaultProject,
  publicReviewReport,
  uid,
} from './project-model.js'
import {
  analyzeDeltaWithModel,
  compareVersions,
  detectProductionsFromMessages,
  localDeltaAnalysis,
  normalizeVersion,
} from './review.js'
import {
  firstOccurrenceAfter,
  formatLocal,
  nextPeriodAfter,
  normalizeClock,
  validTimeZone,
} from './schedule.js'
import {
  clip,
  cleanedMessages,
  disposeObservation,
  extractSession,
  inline,
  normalizeWorkspacePath,
} from './session-util.js'
import { defaultSettings } from './store.js'

function nowOf(service) {
  const value = Number(service.now())
  return Number.isFinite(value) ? value : Date.now()
}

function codeForNumber(number) {
  return `PRJ-${String(number).padStart(3, '0')}`
}

function allocateCode(state, preferred) {
  const used = new Set((state.projects || []).map((project) => project.code))
  if (preferred && !used.has(preferred)) return preferred
  let number = Math.max(1, Number(state.meta.nextProjectSeq) || 1)
  while (used.has(codeForNumber(number))) number += 1
  state.meta.nextProjectSeq = number + 1
  return codeForNumber(number)
}

function normalizedKey(value) {
  return inline(value).replace(/[\s，。,.；;：:、!?！？\-—_]/gu, '').toLowerCase()
}

function candidateSignature(candidate) {
  const parts = (candidate.sessions || []).map((session) => `${session.sessionId}:${session.messageCount}:${session.updatedAt}`).sort()
  return createHash('sha1').update(`${candidate.groupKey || candidate.id}|${parts.join(',')}`).digest('hex').slice(0, 16)
}

function countArrayDiff(before, after) {
  const old = new Set((before || []).map((item) => item.id))
  const next = new Set((after || []).map((item) => item.id))
  let added = 0
  let removed = 0
  for (const id of next) if (!old.has(id)) added += 1
  for (const id of old) if (!next.has(id)) removed += 1
  return { added, removed }
}

function isEmptyDelta(sources) {
  return sources.every((source) => source.messages.length === 0)
}

function emptyDiscoverySummary() {
  return {
    contentAdded: 0,
    contentUpdated: 0,
    releasesAdded: 0,
    releasesUpdated: 0,
    publicationsAdded: 0,
    publicationsUpdated: 0,
    assetsAdded: 0,
    assetsUpdated: 0,
    cursorChanged: false,
  }
}

function isAbsoluteLocalPath(value) {
  return isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value) || /^\\\\/.test(value)
}

const MATCH_LATIN_STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'http', 'https', 'www', 'com',
])
const BODY_LATIN_STOP = new Set([
  'sam92', 'trae', 'users', 'documents', 'projects', 'python', 'pwsh', 'bash', 'shell',
  'file', 'files', 'tool', 'tools', 'json', 'output', 'result', 'status', 'background',
  'job', 'path', 'exit', 'code', 'read', 'write', 'edit', 'true', 'false', 'null',
  'error', 'task', 'runs', 'step', 'steps', 'node', 'npm', 'pdf', 'md', 'tex', 'docx',
])

/** Word/phrase features used only for local, explainable topic matching. */
export function topicTerms(text) {
  const value = String(text || '').toLowerCase()
  const terms = new Set()
  for (const match of value.matchAll(/[a-z][a-z0-9_]{2,}/g)) {
    for (const part of match[0].split('_')) {
      if (part.length >= 3 && !MATCH_LATIN_STOP.has(part)) terms.add(part)
    }
  }
  for (const run of value.match(/[\u4e00-\u9fff]+/g) || []) {
    for (const n of [2, 3, 4]) {
      for (let i = 0; i + n <= run.length; i += 1) terms.add(run.slice(i, i + n))
    }
  }
  return terms
}

function sessionCorpusText(session) {
  const classification = session?.classification || {}
  return [
    session?.title,
    classification.title,
    classification.summary,
    classification.preview,
    classification.lastPreview,
    ...(Array.isArray(session?.searchTerms) ? session.searchTerms : []),
  ].filter(Boolean).join(' ')
}

/** Compact per-session term list from cleaned message bodies for fast matching. */
export function bodySearchTermsDetailed(messages) {
  const userCounts = new Map()
  const assistantCounts = new Map()
  for (const message of cleanedMessages(messages || [])) {
    const text = String(message.text || '')
    if (!text) continue
    if (text.includes('<available_skills>') || /skills are available in this session/i.test(text)
      || /^Current runtime context/i.test(text) || /^Time sampled while preparing/i.test(text)
      || /^background job\b/i.test(text) || /^This is an automatically generated checkpoint/i.test(text)
      || text.includes('Available skills') || text.includes('"type":"tool/call"')) continue
    const counts = message.role === 'user' ? userCounts : assistantCounts
    for (const term of topicTerms(text)) {
      if (term.length < 3) continue
      if (/^[a-z]/.test(term) && BODY_LATIN_STOP.has(term)) continue
      counts.set(term, (counts.get(term) || 0) + 1)
    }
  }
  const rank = (counts) => [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
  const userTerms = rank(userCounts).slice(0, 400).map(([term]) => term)
  const assistantTerms = rank(assistantCounts).slice(0, 250).map(([term]) => term).filter((term) => !userCounts.has(term))
  return { searchTerms: [...userTerms, ...assistantTerms], userTerms }
}

export function bodySearchTerms(messages) {
  return bodySearchTermsDetailed(messages).searchTerms
}

function isProjectDedicatedConversation(conv) {
  return Boolean(conv && (String(conv.label || '') === '项目专属对话'
    || String(conv.title || '').startsWith('项目对话 · ')))
}

function hasProjectProfile(project) {
  const intent = project?.intent || {}
  const plan = project?.plan || {}
  return Boolean(
    String(project?.summary || '').trim()
    || (Array.isArray(project?.tags) && project.tags.length > 0)
    || String(intent.origin || '').trim()
    || String(intent.targetAudience || '').trim()
    || String(intent.successCriteria || '').trim()
    || (Array.isArray(intent.useCases) && intent.useCases.length > 0)
    || (Array.isArray(intent.painPoints) && intent.painPoints.length > 0)
    || String(plan.design || '').trim()
    || String(plan.scope || '').trim()
    || (Array.isArray(plan.milestones) && plan.milestones.length > 0)
  )
}

function manualSeedConversations(project) {
  return (project?.conversations || []).filter((conv) => (
    conv && conv.sessionId
    && !isProjectDedicatedConversation(conv)
    && String(conv.label || '') !== '自检自动关联'
  ))
}

/**
 * Find historical top-level conversations related to a project.
 *
 * Matching is intentionally conservative and no longer relies on the project
 * name alone. The query combines project name, summary, tags, intent and plan;
 * conversations the user linked manually also act as seeds (title + user terms
 * only — assistant/tool-loop terms are deliberately ignored). A project with
 * neither profile detail nor seeds gets no automatic matches.
 */
export function matchSessionsToProject(project, sessions, linkedIds) {
  const seeds = manualSeedConversations(project)
  const corpus = new Map()
  const df = new Map()
  for (const [id, session] of Object.entries(sessions || {})) {
    const terms = topicTerms(sessionCorpusText(session))
    corpus.set(id, terms)
    for (const term of terms) df.set(term, (df.get(term) || 0) + 1)
  }
  const total = Math.max(1, corpus.size)
  const idf = (term) => Math.log((total + 1) / ((df.get(term) || 0) + 1)) + 1
  const maxProjectDf = Math.max(30, Math.round(total * 0.12))
  const maxRareDf = Math.max(15, Math.round(total * 0.06))
  const distinctiveDf = Math.max(8, Math.round(total * 0.035))
  const nameOnlyDistinctive = seeds.length === 0 && !hasProjectProfile(project)
  if (nameOnlyDistinctive) {
    // A concise domain name such as "乳铁蛋白" is itself a strong signal and
    // must still auto-link. Only generic/long names (e.g. "人工智能在蛋白质
    // 预测领域的应用") stay empty until the user adds a profile or seeds.
    // Require a short name containing a rare term actually present in the corpus.
    const compactName = String(project?.name || '').replace(/\s+/g, '')
    // Chinese names are information-dense, while single English domain words
    // such as "AlphaFold" or "Lactoferrin" are longer but still specific.
    const maxNameLength = /^[\x00-\x7f]+$/.test(compactName) ? 24 : 8
    const distinctive = compactName.length > 0 && compactName.length <= maxNameLength
      && [...topicTerms(compactName)].some((term) => (
        (term.length >= 3 || /^[a-z][a-z0-9]{2,}$/i.test(term))
        && (df.get(term) || 0) > 0
        && (df.get(term) || 0) <= distinctiveDf
      ))
    if (!distinctive) return []
  }
  const query = new Map()
  const seedTerms = new Set()
  const addQuery = (text, weight, seed = false) => {
    for (const term of topicTerms(text)) {
      if (term.length < 3 && !/^[a-z][a-z0-9]{2,}$/i.test(term)) continue
      if ((df.get(term) || 0) > maxProjectDf) continue
      if (weight > (query.get(term) || 0)) query.set(term, weight)
      if (seed) seedTerms.add(term)
    }
  }
  addQuery(project?.name, 2.5)
  addQuery(project?.summary || '', 1.5)
  addQuery((Array.isArray(project?.tags) ? project.tags : []).join(' '), 3)
  const intent = project?.intent || {}
  const plan = project?.plan || {}
  addQuery([
    intent.origin,
    intent.targetAudience,
    intent.successCriteria,
    ...(Array.isArray(intent.useCases) ? intent.useCases : []),
    ...(Array.isArray(intent.painPoints) ? intent.painPoints : []),
    plan.design,
    plan.scope,
    plan.outOfScope,
    ...(Array.isArray(plan.milestones) ? plan.milestones.map((item) => item?.title) : []),
  ].filter(Boolean).join(' '), 0.8)
  for (const seed of seeds) {
    const cached = sessions?.[String(seed.sessionId)] || {}
    addQuery(seed.title || '', 3, true)
    addQuery(cached.title || '', 3, true)
    // Seed conversation titles are clean, intent-bearing terms. userTerms are
    // the user's own words; searchTerms are intentionally NOT used as seeds
    // because they include assistant/tool-loop vocabulary and add heavy noise.
    addQuery((Array.isArray(cached.userTerms) ? cached.userTerms.slice(0, 160) : []).join(' '), 2.5, true)
  }
  if (query.size === 0) return []
  const nameTerms = topicTerms(project?.name)
  // Tags and manual seeds are explicit scope hints. When a project has
  // non-name tag terms, a candidate must share at least one of them; this is
  // what stops a manual seed's workflow words (e.g. "微信文章", "工作台") or a
  // generic project word ("人工智能") from pulling in unrelated weekly reports.
  const tagScope = new Set()
  for (const tag of (Array.isArray(project?.tags) ? project.tags : [])) {
    for (const term of topicTerms(tag)) {
      if (term.length < 3 && !/^[a-z][a-z0-9]{2,}$/i.test(term)) continue
      if ((df.get(term) || 0) > maxProjectDf) continue
      if (!nameTerms.has(term)) tagScope.add(term)
    }
  }
  // Explicit scope hints (tags or manual seeds) require a candidate to share
  // something beyond the generic project name. This keeps "人工智能" in a
  // title from auto-linking every AI-related conversation. A prose summary
  // alone is not a hard gate because it may be written in different words
  // than the conversation.
  const contextTerms = new Set([...query.keys()].filter((term) => !nameTerms.has(term)))
  const requireContext = seeds.length > 0 || (Array.isArray(project?.tags) && project.tags.length > 0)
  let ceiling = 0
  for (const [term, weight] of query) ceiling += weight * Math.max(1, term.length - 1) * idf(term) * idf(term)
  const scored = []
  for (const [id, session] of Object.entries(sessions || {})) {
    if (linkedIds.has(id) || linkedIds.has(String(session?.id || ''))) continue
    if (String(session?.title || '').startsWith('项目对话 · ')) continue
    if (/(?:项目工作台|workbench).*(?:插件|plugin)|(?:插件|plugin).*(?:项目工作台|workbench)/i.test(String(session?.title || ''))) continue
    if (session?.origin === 'subagent') continue
    const terms = corpus.get(id)
    if (!terms) continue
    const matched = [...query.keys()].filter((term) => terms.has(term))
    if (matched.length === 0) continue
    if (tagScope.size > 0) {
      // One ambiguous 3-letter tag such as "cap" appears in unrelated texts
      // ("capacity", etc.); require two distinct tag terms when available.
      const tagHits = matched.filter((term) => tagScope.has(term))
      if (tagHits.length < Math.min(2, tagScope.size)) continue
    }
    if (requireContext && contextTerms.size > 0 && !matched.some((term) => contextTerms.has(term))) continue
    if (!matched.some((term) => term.length >= 4 || /^[a-z][a-z0-9]{2,}$/i.test(term))) continue
    const rare = matched.filter((term) => (df.get(term) || 0) <= maxRareDf)
    if (nameOnlyDistinctive) {
      // Chinese names expand into overlapping n-grams, so they naturally hit
      // several rare terms. A single distinctive English word (e.g.
      // "AlphaFold") or acronym (e.g. "bLF") is one term and must not be
      // rejected by a rule that assumes n-gram expansion.
      const nameHit = matched.some((term) => (
        nameTerms.has(term)
        && (term.length >= 3 || /^[a-z][a-z0-9]{2,}$/i.test(term))
        && (df.get(term) || 0) <= distinctiveDf
      ))
      if (!nameHit) continue
    } else if (rare.length < 3) continue
    if (seeds.length > 0) {
      const seedHits = matched.filter((term) => seedTerms.has(term))
      if (seedHits.length === 0) continue
      if (!seedHits.some((term) => (df.get(term) || 0) <= maxRareDf)) continue
    }
    const titleTerms = topicTerms(session?.title || '')
    const userTerms = new Set(Array.isArray(session?.userTerms) ? session.userTerms : [])
    const userHit = matched.some((term) => userTerms.has(term))
    const seedHit = matched.some((term) => seedTerms.has(term))
    let score = 0
    for (const term of matched) {
      const weight = query.get(term) || 1
      score += weight * Math.max(1, term.length - 1) * idf(term) * idf(term)
      if (term.length >= 3 && titleTerms.has(term)) score += 50
    }
    const normalized = score / Math.max(1, ceiling)
    if (normalized < 0.02) continue
    if (!userHit && !seedHit && normalized < 0.35) continue
    scored.push({ id, score })
  }
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  return scored.slice(0, 40).map((item) => item.id)
}

const OUTPUT_FILE_EXT = /\.(?:pdf|docx?|pptx?|xlsx?|tex|md|zip|epub|csv|html?)$/i
const AUTO_IMPORT_EXT = new Set([
  '.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.md', '.tex', '.zip', '.epub', '.mobi',
  '.txt', '.csv', '.tsv', '.html', '.htm', '.json', '.ris', '.bib', '.png', '.jpg', '.jpeg', '.svg', '.webp',
  '.tif', '.tiff', '.rtf', '.gif', '.mp4', '.mov', '.webm', '.mp3', '.wav', '.fa', '.fasta', '.pdb', '.cif',
])
const AUTO_IMPORT_SKIP_DIRS = new Set([
  'node_modules', '.git', '.dsh', '.trae', '.cache', '__pycache__', 'site-packages', '.venv', 'venv',
  'dist', 'build', '.next', '.idea', '.vscode', 'tmp', 'temp', '_archive', 'archive', 'backup', 'backups',
])

const OUTPUT_EXCLUDED_PATH = /(?:^|\/)(?:\.trae|\.dsh|\.git|\.cache|node_modules|sessions|tmp|temp|refs|references|literature|archive|__pycache__)(?:\/|$)/i
const OUTPUT_EXCLUDED_NAME = /^(?:README|INDEX|HANDOFF|SKILL|AGENTS|CLAUDE|00_|reviews_|refs_)|交接|复盘|manifest/i
const OUTPUT_EXT_RANK = ['.pdf', '.docx', '.pptx', '.xlsx', '.zip', '.epub', '.doc', '.ppt', '.xls', '.csv', '.md', '.tex', '.html', '.htm']

const OUTPUT_ARTIFACT_RULES = [
  [/\.(?:pdf|docx?|odt|rtf|tex|md|txt|html?|epub)$/iu, '文档'],
  [/\.(?:pptx?|key)$/iu, '演示'],
  [/\.(?:xlsx?|csv|tsv)$/iu, '数据表'],
  [/\.(?:png|jpe?g|gif|svg|webp|tiff?|bmp)$/iu, '图像'],
  [/\.(?:zip|7z|rar|tar|gz)$/iu, '压缩包'],
  [/\.(?:py|js|mjs|cjs|ts|tsx|jsx|r|sh|ps1|bat|java|cpp|c|h|go|rs|sql|ipynb)$/iu, '代码'],
]

/** The file's format is a separate facet, never a project stage. */
export function outputArtifactKind(filePath) {
  const name = String(filePath || '')
  for (const [pattern, kind] of OUTPUT_ARTIFACT_RULES) if (pattern.test(name)) return kind
  return '文件'
}

/** Draft/final maturity is a separate facet, not a project stage. */
export function outputStatusFor(filePath) {
  const name = outputFamily(basename(String(filePath || ''))).name
  if (/最终|终稿|定稿|提交版|final/iu.test(name)) return 'final'
  if (/初稿|草稿|draft/iu.test(name)) return 'draft'
  if (/返修|修订|修改稿|revised|revision/iu.test(name)) return 'revising'
  if (/评审稿|审阅|review/iu.test(name)) return 'in_review'
  if (/归档|存档|archive/iu.test(name)) return 'archived'
  return ''
}

export const OUTPUT_PENDING_STAGE = '待归类'

// Document-form words are facets (see outputArtifactKind / outputStatusFor),
// not evidence of a project stage. If a stage name itself contains one ("工艺
// 方案"), it still counts a little when another activity term matched, but it
// can never by itself make that stage win.
const OUTPUT_GENERIC_TERMS = new Set([
  '方案', '报告', '文档', '文件', '材料', '摘要', '大纲', '提纲', '幻灯片', '演示', '图表', '表格',
  '清单', '列表', '附件', '版本', '草稿', '初稿', '终稿', '定稿', '记录', '汇总', '合集', '说明', '说明书', '模板',
  'report', 'reports', 'document', 'documents', 'doc', 'docs', 'file', 'files', 'slide', 'slides', 'deck',
  'paper', 'papers', 'manuscript', 'manuscripts', 'draft', 'drafts', 'final', 'summary', 'outline',
  'table', 'tables', 'chart', 'charts', 'figure', 'figures', 'list', 'lists', 'note', 'notes', 'template', 'templates',
])

/**
 * Project-agnostic fallback taxonomy. It follows the generic project / research
 * data lifecycle (plan -> research & design -> execute -> verify -> deliver ->
 * archive). A project's milestones or its configured taxonomy replace it, so
 * domain stages never live in the plugin source. Keywords describe the activity
 * that produced a file; file format and draft/final maturity are separate facets.
 */
export const DEFAULT_OUTPUT_TAXONOMY = Object.freeze([
  { id: 'planning', name: '规划与立项', description: '项目目标、范围、可行性与进度规划；立项、开题、提案与总体方案。', keywords: '立项 开题 论证 提案 可行性 预算 计划 规划 目标 范围 成功标准' },
  { id: 'research', name: '调研与设计', description: '背景、文献、市场、需求与候选方案调研；技术路线、实验设计、选型比较与资料梳理。', keywords: '调研 文献 综述 背景 需求 市场 路线 设计 实验设计 选型 对比 资料 访谈 成本 价格 商业 筛选' },
  { id: 'execution', name: '执行与产出', description: '数据采集与处理、实验记录、开发实现、制作过程、阶段结果与初稿。', keywords: '实验 记录 采集 处理 分析 实现 开发 制作 结果 初稿 草稿 计算 预测' },
  { id: 'validation', name: '验证与评估', description: '测试、质控、评审、核查、风险审计与证据评估，以及对应的修正意见。', keywords: '测试 验证 质控 评审 审查 核查 核验 审计 检查 风险 评估 验收 复核 更正 修正 修改' },
  { id: 'delivery', name: '交付与发布', description: '对外交付、投稿发布、上线部署与移交材料。', keywords: '交付 发布 上线 部署 投稿 移交 分享 对外' },
  { id: 'archive', name: '复盘与归档', description: '复盘与经验教训、归档存档、可复用资产与后续维护资料。', keywords: '复盘 归档 存档 沉淀 复用 模板 维护 资产' },
])

function normalizeOutputStage(raw, index) {
  const value = typeof raw === 'string' ? { name: raw } : raw
  if (!value || typeof value !== 'object') return null
  const name = clip(inline(value.name ?? value.title ?? ''), 48, '')
  if (!name || name === OUTPUT_PENDING_STAGE) return null
  const keywords = Array.isArray(value.keywords) ? value.keywords.join(' ') : String(value.keywords ?? '')
  const examples = (Array.isArray(value.examples) ? value.examples : [])
    .map((item) => clip(inline(item), 120, ''))
    .filter(Boolean)
    .slice(0, 12)
  return {
    id: clip(inline(value.id ?? ''), 40, '') || `stage-${index + 1}`,
    name,
    description: clip(inline(value.description ?? value.note ?? ''), 300, ''),
    keywords: clip(inline(keywords), 400, ''),
    examples,
  }
}

function normalizeOutputTaxonomy(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const stages = []
  for (const raw of value) {
    const stage = normalizeOutputStage(raw, stages.length)
    if (!stage || seen.has(stage.name)) continue
    seen.add(stage.name)
    stages.push(stage)
  }
  return stages
}

/**
 * Resolve the stage taxonomy for one project:
 *   1. an explicit taxonomy with `taxonomySource: "configured"` (user/assistant),
 *   2. the project's own milestones (>= 2) — each milestone is a stage,
 *   3. the generic lifecycle fallback.
 * Generated taxonomies are re-derived on every sync; only `configured` sticks.
 */
export function outputTaxonomyFor(project, previousEntry) {
  if (previousEntry && previousEntry.taxonomySource === 'configured') {
    const configured = normalizeOutputTaxonomy(previousEntry.taxonomy)
    if (configured.length > 0) return { source: 'configured', stages: configured }
  }
  const milestones = Array.isArray(project?.plan?.milestones) ? project.plan.milestones : []
  const fromPlan = normalizeOutputTaxonomy(milestones.map((item) => (
    item && typeof item === 'object'
      ? { name: item.title, description: item.notes || '', keywords: '' }
      : item
  )))
  if (fromPlan.length >= 2) return { source: 'project-plan', stages: fromPlan }
  return { source: 'default', stages: normalizeOutputTaxonomy(DEFAULT_OUTPUT_TAXONOMY) }
}

function outputTaxonomyTerms(stage) {
  const terms = new Map()
  const add = (text, weight, minLength) => {
    for (const term of topicTerms(text)) {
      if (term.length < minLength) continue
      if (/^[a-z]/.test(term) && (MATCH_LATIN_STOP.has(term) || BODY_LATIN_STOP.has(term))) continue
      const key = term.toLowerCase()
      const effectiveWeight = OUTPUT_GENERIC_TERMS.has(key) ? Math.min(weight, 0.35) : weight
      const previous = terms.get(key)
      if (!previous || previous.weight < effectiveWeight) terms.set(key, { weight: effectiveWeight })
    }
  }
  add(stage.name, 1.3, 2)
  add(stage.keywords || '', 1.15, 2)
  for (const example of stage.examples || []) add(example, 1.0, 2)
  add(stage.description || '', 0.45, 3)
  return terms
}

function outputPathKey(filePath) {
  return String(filePath || '').replace(/\\/g, '/').toLowerCase()
}

// A cached LLM decision is only reused while its inputs are unchanged: project
// name, the full stage definitions (names/descriptions/keywords/examples), the
// file path, and the stored conversation title/context evidence. Editing the
// taxonomy or the evidence therefore triggers a fresh verification.
function outputVerificationKey(project, taxonomy, item) {
  const payload = JSON.stringify({
    project: String(project?.name || ''),
    summary: String(project?.summary || ''),
    tags: Array.isArray(project?.tags) ? project.tags : [],
    stages: (taxonomy?.stages || []).map((stage) => [
      stage.name,
      stage.description || '',
      stage.keywords || '',
      Array.isArray(stage.examples) ? stage.examples : [],
    ]),
    path: outputPathKey(item?.path),
    sessionTitle: String(item?.sessionTitle || ''),
    context: String(item?.context || ''),
  })
  return createHash('sha1').update(payload).digest('hex').slice(0, 20)
}

/** All known files of an auto entry: stored sources plus any extra stage links. */
function outputFilesFromEntry(entry) {
  const files = new Map()
  if (entry?.sources && typeof entry.sources === 'object') {
    for (const item of Object.values(entry.sources)) {
      if (!item || typeof item.path !== 'string' || !item.path) continue
      files.set(outputPathKey(item.path), {
        path: item.path,
        sessionTitle: item.sessionTitle || '',
        context: item.context || '',
      })
    }
  }
  for (const stage of entry?.stages || []) {
    for (const link of stage.links || []) {
      if (typeof link !== 'string' || !link || link.startsWith('@')) continue
      const key = outputPathKey(link)
      if (!files.has(key)) files.set(key, { path: link, sessionTitle: '', context: '' })
    }
  }
  return [...files.values()]
}

// "已生成并交付 / 已保存 / 已导出" in the assistant's sentence is boilerplate
// around every attached file, not evidence that the work belongs to a delivery
// stage. Strip it before the reply context is used as classification evidence.
const OUTPUT_CONTEXT_BOILERPLATE = /已(?:经)?(?:生成|交付|保存|导出|输出|整理|完成|写好|写完|提供|更新)(?:并(?:交付|保存|导出|输出|提供))?/gu

function outputCorrectionFor(corrections, filePath) {
  if (!corrections || typeof corrections !== 'object') return null
  const path = String(filePath || '')
  const keys = [
    path,
    outputPathKey(path),
    basename(path),
    outputFamily(basename(path)).name,
    outputFamily(basename(path)).name.toLowerCase(),
  ]
  for (const key of keys) {
    if (!key) continue
    const value = corrections[key]
    const stage = typeof value === 'string' ? value.trim() : (value && typeof value.stage === 'string' ? value.stage.trim() : '')
    if (stage) return stage
  }
  return null
}

/**
 * Classify one output against a taxonomy using explainable, project-local
 * evidence: file name, folder/path, the title of the conversation that produced
 * it, and the assistant reply context around the file link. Ambiguous files are
 * NOT forced into a stage; they return `stage: null` with ranked candidates so
 * they can be put in the review queue (待归类).
 */
export function classifyOutput(fileEntry, taxonomy, options = {}) {
  const stages = normalizeOutputTaxonomy(Array.isArray(taxonomy?.stages) ? taxonomy.stages : taxonomy)
  const artifactKind = outputArtifactKind(fileEntry?.path)
  const status = outputStatusFor(fileEntry?.path)
  if (stages.length === 0) {
    return { stage: null, stageId: null, confidence: 0, candidates: [], artifactKind, status, source: 'classifier' }
  }
  // Project-name words identify the whole project, not a stage.
  // Downweight them so "噪声" in one stage name cannot swallow every file of a
  // noise project; activity words from the stage name/keywords still decide.
  const subjectTerms = options?.topicTerms instanceof Set
    ? options.topicTerms
    : new Set(Array.isArray(options?.topicTerms) ? options.topicTerms : [])
  const filePath = String(fileEntry?.path || '')
  const stem = outputFamily(basename(filePath)).name
  const fields = [
    { text: stem, weight: 1.3 },
    { text: String(fileEntry?.sessionTitle || ''), weight: 1.35 },
    { text: String(fileEntry?.context || '').replace(OUTPUT_CONTEXT_BOILERPLATE, ' '), weight: 0.95 },
    { text: filePath, weight: 0.55 },
  ].filter((field) => field.text).map((field) => ({ ...field, lower: field.text.toLowerCase() }))
  const labels = stages.map((stage) => ({ stage, terms: outputTaxonomyTerms(stage) }))
  const df = new Map()
  for (const label of labels) for (const term of label.terms.keys()) df.set(term, (df.get(term) || 0) + 1)
  const total = Math.max(1, labels.length)
  const idf = (term) => Math.log((total + 1) / ((df.get(term) || 0) + 0.5)) + 1
  const scored = labels.map(({ stage, terms }) => {
    let score = 0
    let strong = false
    for (const [term, meta] of terms) {
      let best = 0
      for (const field of fields) if (field.lower.includes(term)) best = Math.max(best, field.weight)
      if (best === 0) continue
      const lengthFactor = term.length >= 4 ? 2 : (term.length === 3 ? 1.5 : 1)
      const subjectFactor = subjectTerms.has(term) ? 0.3 : 1
      score += best * meta.weight * lengthFactor * idf(term) * subjectFactor
      if (meta.weight >= 1.1 && subjectFactor === 1) strong = true
    }
    return { stage, score, strong }
  }).sort((a, b) => b.score - a.score || a.stage.name.localeCompare(b.stage.name))
  // Description-only overlap can never justify a stage: a label must match at
  // least one name/keyword/example term (strong) to compete.
  const eligible = scored.filter((item) => item.strong && item.score > 0)
  const top = eligible[0]
  const second = eligible[1]
  const separation = top && top.score > 0 ? Math.max(0, (top.score - (second?.score || 0)) / top.score) : 0
  const strength = top ? 1 - Math.exp(-top.score / 4.5) : 0
  const confidence = Math.max(0, Math.min(1, strength * (0.55 + 0.45 * separation)))
  const accepted = Boolean(
    top
    && top.strong
    && top.score >= 3
    && (second?.score || 0) <= top.score * 0.9
    && confidence >= 0.5
  )
  const candidates = eligible
    .slice(0, 3)
    .map((item) => ({
      name: item.stage.name,
      score: Math.round(item.score * 100) / 100,
      confidence: Math.round((item === top
        ? confidence
        : Math.min(1, 1 - Math.exp(-item.score / 4.5))) * 100) / 100,
    }))
  return {
    stage: accepted ? top.stage.name : null,
    stageId: accepted ? top.stage.id : null,
    confidence: Math.round(confidence * 1000) / 1000,
    candidates,
    artifactKind,
    status,
    source: 'classifier',
  }
}

function outputFamily(filename) {
  const stem = String(filename || '').replace(/\.[^.]+$/, '')
  let match = stem.match(/^(.+?)[_ -]?[vV](\d+(?:\.\d+)*)(?:_\d{8})?$/)
  if (!match) match = stem.match(/^(.+?)[_ -]?第(\d+)版$/)
  return { name: match ? match[1] : stem, version: match ? match[2] : '' }
}

/** Case-insensitive keys of outputs the user removed and asked never to re-import. */
function ignoredOutputKeySet(project) {
  const keys = new Set()
  const add = (value) => {
    const text = String(value || '').trim().toLowerCase()
    if (text) keys.add(text)
  }
  const raw = project?.ignoredOutputs
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') add(item)
      else if (item && typeof item === 'object') {
        add(item.title)
        if (item.path) add(fileFamilyName(String(item.path)))
      }
    }
  } else if (raw && typeof raw === 'object') {
    for (const [key, value] of Object.entries(raw)) {
      add(key)
      if (value && typeof value === 'object') {
        add(value.familyKey)
        add(value.title)
        if (value.path) add(fileFamilyName(String(value.path)))
      }
    }
  }
  return keys
}

function isIgnoredOutputPath(keys, filePath) {
  if (!keys || keys.size === 0) return false
  const base = basename(String(filePath || ''))
  if (!base) return false
  return keys.has(fileFamilyName(filePath))
    || keys.has(base.toLowerCase())
    || keys.has(outputFamily(base).name.toLowerCase())
}

function normalizeOutputStageName(raw) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!name) throw new Error('环节名称不能为空')
  if (name.length > 80) throw new Error('环节名称不能超过 80 个字符')
  if (name === '待归入') throw new Error('「待归入」是保留名称，不能用作环节名称')
  return name
}

function outputStageRenamesOf(project) {
  const raw = project?.outputStageRenames
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out = {}
  for (const [key, value] of Object.entries(raw)) {
    if (String(key).trim() && typeof value === 'string' && value.trim()) out[String(key)] = value.trim()
  }
  return out
}

function outputHiddenStagesOf(project) {
  const raw = project?.outputHiddenStages
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.map((item) => String(item || '').trim()).filter(Boolean))]
}

function outputAddedStagesOf(project) {
  const raw = project?.outputAddedStages
  if (!Array.isArray(raw)) return []
  const out = []
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ id: item.trim(), name: item.trim() })
      continue
    }
    if (!item || typeof item !== 'object') continue
    const name = String(item.name || '').trim()
    const id = String(item.id || item.key || name).trim()
    if (name && id) out.push({ ...item, id, name })
  }
  return out
}

function outputStageOrderOf(project) {
  const raw = project?.outputStageOrder
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.map((item) => String(item || '').trim()).filter(Boolean))]
}

/** Effective stages of a project after state layout overrides (shared with outputs_hub.py). */
function outputStageLayout(project, rawStages) {
  const renames = outputStageRenamesOf(project)
  const hidden = new Set(outputHiddenStagesOf(project))
  const stages = []
  for (const stage of Array.isArray(rawStages) ? rawStages : []) {
    if (!stage || typeof stage !== 'object' || !stage.name) continue
    const key = String(stage.name)
    if (hidden.has(key)) continue
    stages.push({ key, name: renames[key] || key })
  }
  for (const added of outputAddedStagesOf(project)) {
    if (stages.some((stage) => stage.name === added.name)) continue
    stages.push({ key: added.id, name: added.name })
  }
  return stages
}

function orderedOutputStageLayout(project, rawStages) {
  const layout = outputStageLayout(project, rawStages)
  const order = outputStageOrderOf(project)
  if (order.length === 0) return layout
  const rank = new Map(order.map((key, index) => [key, index]))
  return layout
    .map((stage, index) => ({ stage, index }))
    .sort((a, b) => {
      const ra = rank.has(a.stage.key) ? rank.get(a.stage.key) : Number.MAX_SAFE_INTEGER
      const rb = rank.has(b.stage.key) ? rank.get(b.stage.key) : Number.MAX_SAFE_INTEGER
      return ra - rb || a.index - b.index
    })
    .map((item) => item.stage)
}

async function loadProjectOutputEntry(store, project) {
  try {
    const doc = JSON.parse(await readFile(join(dirname(store.file), 'outputs.v1.json'), 'utf8'))
    return (doc.projects || []).find((item) => item && (
      String(item.projectId || '') === String(project.id)
      || (item.code && String(item.code).toUpperCase() === String(project.code || '').toUpperCase())
      || (item.name && String(item.name) === String(project.name || ''))
    )) || null
  } catch {
    return null
  }
}

function compareVersionText(a, b) {
  const pa = String(a || '').split('.').map((part) => Number(part) || 0)
  const pb = String(b || '').split('.').map((part) => Number(part) || 0)
  const length = Math.max(pa.length, pb.length)
  for (let i = 0; i < length; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

function extractOutputPath(text) {
  const regex = /[A-Za-z]:[\\/][^\n\r"<>|`]+?\.(?:pdf|docx?|pptx?|xlsx?|tex|md|zip|epub|csv|html?)/gi
  const found = []
  for (const match of String(text || '').matchAll(regex)) {
    let raw = match[0].trim().replace(/[.,;:)\]）】]+$/, '')
    raw = raw.replace(/\\\\/g, '\\')
    if (raw) found.push(raw)
  }
  const relative = /(?:^|[\s(（\[「“"'`])([^\s"<>|`（）()\[\]]*[\\/][^\s"<>|`（）()\[\]]+?\.(?:pdf|docx?|pptx?|xlsx?|tex|md|zip|epub|csv|html?))/gi
  for (const match of String(text || '').matchAll(relative)) {
    let raw = match[1].trim().replace(/[.,;:)\]）】]+$/, '').replace(/%20/gi, ' ')
    if (!raw || raw.includes('://') || /^[A-Za-z]:[\\/]/.test(raw) || raw.length > 400) continue
    found.push(raw)
  }
  return found
}

export function isAllowedOutputPath(file, cwd) {
  let resolved
  try { resolved = resolvePath(file) } catch { return false }
  const roots = [
    cwd,
    join(homedir(), 'Downloads'),
    join(homedir(), 'Desktop'),
    join(homedir(), 'Documents'),
  ].filter(Boolean)
  const normalized = resolved.replace(/\\/g, '/').toLowerCase()
  return roots.some((root) => {
    const base = resolvePath(String(root)).replace(/\\/g, '/').toLowerCase().replace(/\/+$/, '')
    return normalized === base || normalized.startsWith(base + '/')
  })
}

function messageContext(text, raw, resolved) {
  const source = String(text || '')
  const ownName = basename(String(resolved || '')).toLowerCase()
  const ownStem = outputFamily(basename(String(resolved || ''))).name.toLowerCase()
  const keepOwn = (label, target) => {
    const labelText = String(label || '').toLowerCase()
    const targetText = String(target || '').toLowerCase()
    return Boolean(
      (ownName && targetText.includes(ownName))
      || (ownStem && labelText.includes(ownStem))
    )
  }
  // A reply often lists several files. Remove the other files (both markdown
  // links and bare absolute paths) BEFORE slicing around this file, otherwise
  // a neighbouring link can be cut in half and leak its name into the evidence.
  let cleaned = source.replace(/\[([^\]]*)\]\(([^)]+)\)/g, (whole, label, target) => (
    keepOwn(label, target) ? whole : ' '
  ))
  cleaned = cleaned.replace(/[A-Za-z]:[\\/][^\s"'<>|`]+?\.(?:pdf|docx?|pptx?|xlsx?|tex|md|zip|epub|csv|html?)/gi, (match) => (
    ownName && match.toLowerCase().includes(ownName) ? match : ' '
  ))
  const needles = [
    String(raw || ''),
    String(raw || '').replace(/\\/g, '/'),
    String(resolved || ''),
    String(resolved || '').replace(/\\/g, '/'),
    resolved ? basename(String(resolved)) : '',
  ].filter(Boolean)
  let found = null
  for (const needle of needles) {
    const index = cleaned.indexOf(needle)
    if (index >= 0) {
      found = { index, length: needle.length }
      break
    }
  }
  if (!found) return clip(inline(cleaned), 240)
  const start = Math.max(0, found.index - 100)
  const end = Math.min(cleaned.length, found.index + found.length + 100)
  return clip(inline(cleaned.slice(start, end)), 240)
}

function collectOutputFiles(observed, sessions, topicTermsSet, options = {}) {
  const skipAnchor = options.skipAnchorSessionIds instanceof Set ? options.skipAnchorSessionIds : new Set()
  const found = new Map()
  for (const item of observed) {
    const session = sessions?.[item.id] || {}
    const sessionTitle = String(item.title || session.title || '历史对话')
    for (const message of item.messages || []) {
      if (message.role !== 'assistant') continue
      for (const raw of extractOutputPath(message.text)) {
        let file
        try { file = isAbsolute(raw) ? raw : resolvePath(session.cwd || '', raw) } catch { continue }
        if (!OUTPUT_FILE_EXT.test(file)) continue
        const normalized = file.replace(/\\/g, '/')
        if (!isAllowedOutputPath(file, session.cwd)) continue
        const cwdBase = session.cwd ? resolvePath(session.cwd).replace(/\\/g, '/').toLowerCase().replace(/\/+$/, '') : ''
        const relativePath = cwdBase && normalized.toLowerCase().startsWith(cwdBase + '/')
          ? normalized.slice(cwdBase.length + 1)
          : normalized
        if (OUTPUT_EXCLUDED_PATH.test(relativePath)) continue
        const name = basename(normalized)
        if (OUTPUT_EXCLUDED_NAME.test(name)) continue
        const lower = name.toLowerCase()
        if (topicTermsSet.size > 0 && !skipAnchor.has(String(item.id))
          && ![...topicTermsSet].some((term) => lower.includes(term))) continue
        const key = normalized.toLowerCase()
        if (found.has(key)) continue
        try { if (!existsSync(file)) continue } catch { continue }
        found.set(key, {
          path: file.replace(/\//g, '\\'),
          sessionId: item.id,
          sessionTitle,
          sourceMessageSeq: message.seq ?? null,
          sourceTime: Number(message.time) || 0,
          context: messageContext(message.text, raw, file),
        })
      }
    }
  }
  // Link only the newest file of each version family; outputs_hub expands siblings.
  const families = new Map()
  for (const entry of found.values()) {
    const family = outputFamily(basename(entry.path))
    const key = family.name.toLowerCase()
    const ext = (entry.path.match(/\.[^.]+$/) || [''])[0].toLowerCase()
    const rank = OUTPUT_EXT_RANK.indexOf(ext)
    const rankValue = rank >= 0 ? rank : OUTPUT_EXT_RANK.length
    const current = families.get(key)
    if (!current
      || compareVersionText(family.version, current.family.version) > 0
      || (compareVersionText(family.version, current.family.version) === 0 && rankValue < current.rank)) {
      families.set(key, { entry, family, rank: rankValue })
    }
  }
  return [...families.values()].map((item) => item.entry)
    .sort((a, b) => a.path.localeCompare(b.path))
    .slice(0, 80)
}

/**
 * Only entries carrying one of the plugin's own bookkeeping fields are managed
 * automatically. An older `autoGenerated: true` entry that was hand-curated (no
 * taxonomySource / sources / classifications) is treated as user-owned.
 */
function isManagedAutoOutputEntry(entry) {
  return Boolean(entry && entry.autoGenerated === true
    && (entry.taxonomySource || entry.sources || entry.classifications))
}

/**
 * Build (but do not persist) the auto-generated outputs entry for one project.
 * Kept pure so both initial discovery and later reclassification apply exactly
 * the same taxonomy, evidence, corrections and confidence policy.
 */
function buildAutoOutputEntry(project, previous, files, conversationCount, stamp, llmDecisions = null, llmVerification = null) {
  const taxonomy = outputTaxonomyFor(project, previous)
  // Only the project name is treated as project-wide subject. Summaries and
  // tags often describe workstreams explicitly (e.g. one tag per workstream),
  // so downweighting them would erase the most useful stage evidence.
  const subjectTerms = topicTerms(project.name)
  const taxonomyByName = new Map(taxonomy.stages.map((stage) => [stage.name, stage]))
  const corrections = previous && previous.corrections && typeof previous.corrections === 'object'
    ? previous.corrections
    : {}
  const grouped = new Map(taxonomy.stages.map((stage) => [stage.name, { stage, links: [] }]))
  const unclassified = []
  const classifications = {}
  const sources = {}
  for (const item of files) {
    const pathKey = outputPathKey(item.path)
    sources[pathKey] = {
      path: item.path,
      sessionTitle: clip(String(item.sessionTitle || ''), 160),
      context: clip(String(item.context || ''), 240),
    }
    const correction = outputCorrectionFor(corrections, item.path)
    let result
    if (correction && taxonomyByName.has(correction)) {
      const stage = taxonomyByName.get(correction)
      result = {
        stage: stage.name,
        stageId: stage.id,
        confidence: 1,
        candidates: [{ name: stage.name, score: 0, confidence: 1 }],
        artifactKind: outputArtifactKind(item.path),
        status: outputStatusFor(item.path),
        source: 'correction',
      }
    } else {
      result = classifyOutput(item, taxonomy, { topicTerms: subjectTerms })
      if (result.stage === null) {
        const fresh = llmDecisions && typeof llmDecisions === 'object' ? llmDecisions[pathKey] : null
        const cached = previous?.llmVerification && typeof previous.llmVerification === 'object'
          ? previous.llmVerification[pathKey]
          : null
        const cachedValid = cached && cached.key === outputVerificationKey(project, taxonomy, item)
        const decision = fresh || (cachedValid ? cached : null)
        if (decision && decision.stage && taxonomyByName.has(decision.stage)) {
          const stage = taxonomyByName.get(decision.stage)
          const confidence = Math.max(0, Math.min(1, Number(decision.confidence) || 0))
          result = {
            stage: stage.name,
            stageId: stage.id,
            confidence,
            candidates: [{ name: stage.name, score: 0, confidence }],
            artifactKind: outputArtifactKind(item.path),
            status: outputStatusFor(item.path),
            source: 'llm',
            reason: clip(String(decision.reason || ''), 200),
          }
        }
      }
    }
    classifications[pathKey] = {
      stage: result.stage || null,
      stageId: result.stageId || null,
      confidence: result.confidence,
      candidates: result.candidates || [],
      artifactKind: result.artifactKind,
      status: result.status,
      source: result.source || 'classifier',
      ...(result.reason ? { reason: result.reason } : {}),
    }
    if (result.stage && grouped.has(result.stage)) grouped.get(result.stage).links.push(item.path)
    else unclassified.push({ item, result })
  }
  const autoNote = `自检自动关联 ${conversationCount} 个历史对话后发现（按版本系列取最新版链接，同系列其他版本会自动带出）。`
  const stages = []
  for (const { stage, links: stageLinks } of grouped.values()) {
    if (stageLinks.length === 0) continue
    stages.push({
      id: stage.id,
      name: stage.name,
      status: `自动归集 ${stageLinks.length} 组`,
      note: `${stage.description ? stage.description + ' ' : ''}${autoNote}`.trim(),
      keywords: stage.keywords || '',
      links: stageLinks,
      versions: {},
    })
  }
  if (unclassified.length > 0) {
    const suggestions = unclassified.slice(0, 8).map(({ item, result }) => {
      const top = (result.candidates || [])[0]
      const suggestion = top
        ? `${top.name}（${Math.round(Math.max(0, Math.min(1, Number(top.confidence) || 0)) * 100)}%）`
        : '无明确候选'
      return `${outputFamily(basename(item.path)).name} → ${suggestion}`
    })
    stages.push({
      name: OUTPUT_PENDING_STAGE,
      status: `${unclassified.length} 项待确认`,
      note: clip(`未达到自动归入阈值，保留待确认；可在 outputs.v1.json 中用 taxonomy（taxonomySource: configured）或 corrections 调整。候选：${suggestions.join('；')}`, 700),
      keywords: '',
      links: unclassified.map(({ item }) => item.path),
      versions: {},
    })
  }
  const previousVerification = previous?.llmVerification && typeof previous.llmVerification === 'object'
    ? previous.llmVerification
    : {}
  const mergedVerification = {
    ...previousVerification,
    ...(llmVerification && typeof llmVerification === 'object' ? llmVerification : {}),
  }
  for (const key of Object.keys(mergedVerification)) {
    if (!sources[key]) delete mergedVerification[key]
  }
  const scanDirs = normalizeScanDirList([
    ...(Array.isArray(previous?.scanDirs) ? previous.scanDirs : []),
    ...(Array.isArray(project?.scanDirs) ? project.scanDirs : []),
  ], 30)
  return {
    projectId: project.id,
    code: project.code,
    name: project.name,
    match: previous?.match || project.name,
    // The exporter's own keyword auto-link is intentionally off for auto entries:
    // classified links come only from the confidence-gated classifier above.
    auto: previous?.auto ?? false,
    ignored: Array.isArray(previous?.ignored) ? previous.ignored : [],
    ...(scanDirs.length > 0 ? { scanDirs } : {}),
    autoGenerated: true,
    generatedAt: stamp,
    taxonomy: taxonomy.stages,
    taxonomySource: taxonomy.source,
    ...(Object.keys(corrections).length > 0 ? { corrections } : {}),
    classifications,
    sources,
    ...(Object.keys(mergedVerification).length > 0 ? { llmVerification: mergedVerification } : {}),
    ...(previous?.llmClassification && typeof previous.llmClassification === 'object'
      ? { llmClassification: previous.llmClassification }
      : {}),
    stages,
  }
}

export class WorkbenchService {
  constructor(deps = {}) {
    this.store = deps.store
    this.sessionQuery = deps.sessionQuery
    this.sessionPersistence = deps.sessionPersistence || null
    this.workspaceRegistry = deps.workspaceRegistry || null
    this.getLlm = deps.getLlm || (() => undefined)
    this.getDefaultModel = deps.getDefaultModel || (() => undefined)
    this.now = deps.now || (() => Date.now())
    this.scanState = {
      phase: 'idle',
      mode: 'idle',
      done: 0,
      total: 0,
      skipped: 0,
      startedAt: null,
      finishedAt: null,
      lastError: null,
    }
    this.reviewRunning = false
    this.reviewStartedAt = null
    this.reviewPromise = null
    this._scanPromise = null
    // Conversations with activity since the last scan. The periodic timer uses
    // this dirty set so idle periods cost nothing and busy periods only read
    // the conversations that actually changed.
    this._dirtyAt = new Map()
    this.initialized = false
  }

  async init() {
    if (this.initialized) return
    await this.store.load()
    this.initialized = true
    const state = this.store.state
    // One-time per-conversation progress baseline for states written before
    // reviewedThrough existed. The baseline is frozen here (old lastReviewedAt)
    // so a failed read during the first upgraded review still retries later.
    const needsProgressBaseline = (state.projects || []).some((project) =>
      (project?.conversations || []).some((conv) => {
        if (!conv) return false
        const historical = conv.historical === true || conv.label === '自检自动关联'
        if (historical) {
          if (conv.historical !== true) return true
          if (conv.reviewedThrough !== undefined && conv.reviewedThrough !== null
            && project.lastReviewedAt && Number(conv.reviewedThrough) === Number(project.lastReviewedAt)
            && Number(conv.addedAt) > Number(project.lastReviewedAt)) return true
          return false
        }
        return conv.reviewedThrough === undefined || conv.reviewedThrough === null
      }))
    if (needsProgressBaseline) {
      await this.store.mutate((draft) => {
        for (const project of draft.projects || []) {
          const baseline = Number(project.lastReviewedAt) || 0
          for (const conv of project.conversations || []) {
            if (!conv) continue
            const historical = conv.historical === true || conv.label === '自检自动关联'
            if (historical) {
              conv.historical = true
              // Repair the older baseline mistake: auto-linked historical
              // conversations must not inherit the project's last review time.
              if (conv.reviewedThrough !== undefined && conv.reviewedThrough !== null
                && project.lastReviewedAt && Number(conv.reviewedThrough) === Number(project.lastReviewedAt)
                && Number(conv.addedAt) > Number(project.lastReviewedAt)) conv.reviewedThrough = 0
              continue
            }
            if (conv.reviewedThrough === undefined || conv.reviewedThrough === null) conv.reviewedThrough = baseline
          }
        }
      })
    }
    if (state.settings.enabled && state.settings.reviewEnabled && !state.schedule.nextReviewAt) {
      const now = nowOf(this)
      await this.store.mutate((draft) => {
        draft.schedule.nextReviewAt = firstOccurrenceAfter(now, draft.settings.reviewTime, draft.settings.timezone)
      })
    }
  }

  #workspaces() {
    try {
      const list = this.workspaceRegistry?.list?.()
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }

  #workspaceMaps() {
    const workspaces = this.#workspaces()
    const bySession = new Map()
    const byPath = new Map()
    for (const workspace of workspaces) {
      for (const sessionId of workspace.sessionIds || []) bySession.set(String(sessionId), workspace)
      // DSH 0.3 exposed Workspace.path. DSH 0.4 moves the directory into the
      // workspace's default environment and removes Workspace.path. Keep the
      // old spelling as a fallback so one bundle works on both version lines.
      let directory = workspace.path
      if (!directory && workspace.defaultEnvironmentId) {
        try {
          directory = this.workspaceRegistry?.environments?.mainDirectory?.(workspace.defaultEnvironmentId)
        } catch { /* unmatched workspace, cwd fallback below still applies */ }
      }
      if (directory) byPath.set(normalizeWorkspacePath(directory), workspace)
    }
    let archived = new Set()
    try { archived = new Set((this.workspaceRegistry?.archivedSessionIds || []).map(String)) } catch { /* optional */ }
    return { workspaces, bySession, byPath, archived }
  }

  #workspaceFor(id, cwd, maps) {
    return maps.bySession.get(id) || maps.byPath.get(normalizeWorkspacePath(cwd))
  }

  async #persistenceRevisions() {
    const snapshots = new Map()
    try {
      if (this.sessionPersistence && typeof this.sessionPersistence.list === 'function') {
        for (const snapshot of await this.sessionPersistence.list()) {
          const id = snapshot?.header?.id
          if (id !== undefined) snapshots.set(String(id), snapshot)
        }
      }
    } catch {
      // Revisions are an optimization only; re-reading stays correct.
    }
    return snapshots
  }

  /**
   * Incrementally read top-level DSH conversations and rebuild pending project
   * candidates. This only prepares a confirmation dialog; it never registers.
   */
  markSessionDirty(sessionId) {
    const id = String(sessionId || '').trim()
    if (!id) return
    this._dirtyAt.set(id, Date.now())
  }

  scan(options = {}) {
    if (this._scanPromise) return this._scanPromise
    const force = options.force === true
    this._scanPromise = this.#scan(force).finally(() => { this._scanPromise = null })
    return this._scanPromise
  }

  /**
   * Periodic refresh: a no-op when nothing happened since the last pass (no
   * session listing at all); otherwise read only the dirty conversations.
   */
  scanDirty() {
    if (this._scanPromise) return this._scanPromise
    this._scanPromise = this.#scanDirty().finally(() => { this._scanPromise = null })
    return this._scanPromise
  }

  #buildEntry(id, header, observation, maps, existing) {
    const events = Array.isArray(observation.events) ? observation.events : []
    const extracted = extractSession(events)
    const workspace = this.#workspaceFor(id, header.cwd, maps)
    const wsTitle = String(workspace?.title || '').trim()
    const archived = maps.archived.has(id)
    const workspaceTitle = wsTitle || (() => {
      const path = String(header.cwd || '').replace(/[\\/]+$/, '')
      return path.split(/[\\/]/).pop() || '未归属工作区'
    })()
    const workspaceDevNumber = devNumberFromWorkspace(workspaceTitle)
    const classification = classifySession({
      title: extracted.title,
      messages: extracted.messages,
      workspaceTitle,
      workspaceDevNumber,
    })
    return {
      id,
      title: extracted.title,
      cwd: String(header.cwd || ''),
      workspaceId: String(workspace?.id || ''),
      workspaceKey: String(workspace?.id || normalizeWorkspacePath(header.cwd || '')),
      workspaceTitle,
      archived,
      origin: header.origin || null,
      parentSession: header.parentSession || null,
      createdAt: Number(header.createdAt) || 0,
      updatedAt: Number(extracted.updatedAt) || Number(header.createdAt) || 0,
      messageCount: events.length,
      messageTotal: extracted.messages.length,
      revision: observation.revision !== undefined ? String(observation.revision) : (existing?.revision || ''),
      sourceEventCount: events.length,
      ...(() => {
        const detail = bodySearchTermsDetailed(extracted.messages)
        return { searchTerms: detail.searchTerms, userTerms: detail.userTerms }
      })(),
      workspaceDevNumber,
      classification,
    }
  }

  async #scan(force) {
    await this.init()
    const startedAt = nowOf(this)
    const scanStartedAt = Date.now()
    this.scanState = { phase: 'scanning', mode: 'full', done: 0, total: 0, skipped: 0, startedAt, finishedAt: null, lastError: null }
    try {
      const allRecords = await this.sessionQuery.listSessions()
      const records = (Array.isArray(allRecords) ? allRecords : []).filter((record) =>
        record?.header && typeof record.header.id === 'string'
        && record.header.origin !== 'subagent'
        && record.formatStatus !== 'migration-required')
      const maps = this.#workspaceMaps()
      const snapshots = await this.#persistenceRevisions()
      const previous = this.store.state.sessions || {}
      const next = { ...previous }
      const work = []
      // Decide what actually changed before reading any conversation. Unchanged
      // sessions keep their cached entry; progress counts real work only.
      for (const record of records) {
        const id = String(record.header.id)
        const cached = previous[id]
        const snapshot = snapshots.get(id)
        const workspace = this.#workspaceFor(id, record.header.cwd, maps)
        const wsTitle = String(workspace?.title || '').trim()
        const workspaceTitle = wsTitle || (() => {
          const path = String(record.header.cwd || '').replace(/[\\/]+$/, '')
          return path.split(/[\\/]/).pop() || '未归属工作区'
        })()
        const archived = maps.archived.has(id)
        const revision = snapshot?.revision !== undefined ? String(snapshot.revision) : undefined
        const unchanged = !force && cached && revision !== undefined
          && record.live !== true
          && cached.revision === revision
          && Number(cached.sourceEventCount) === Number(snapshot.eventCount)
          && cached.workspaceTitle === workspaceTitle
          && Boolean(cached.archived) === archived
        if (unchanged) next[id] = cached
        else work.push({ id })
      }
      this.scanState.total = work.length
      this.scanState.skipped = records.length - work.length
      let cursor = 0
      let changed = false
      const worker = async () => {
        while (true) {
          const index = cursor
          cursor += 1
          if (index >= work.length) return
          const { id } = work[index]
          const cached = previous[id]
          try {
            const observation = await this.sessionQuery.observeSession(id, { projectionMode: 'none' })
            try {
              const header = observation.header || {}
              if (header.origin === 'subagent') {
                if (cached) next[id] = cached
              } else {
                next[id] = this.#buildEntry(id, header, observation, maps, cached)
                changed = true
              }
            } finally {
              try { disposeObservation(observation) } catch { /* lease cleanup is best effort */ }
            }
          } catch (error) {
            if (cached) next[id] = cached
            this.scanState.lastError = clip(error?.message || '读取对话失败', 160)
          } finally {
            this.scanState.done += 1
          }
        }
      }
      const workers = []
      for (let i = 0; i < Math.min(4, Math.max(1, work.length)); i += 1) workers.push(worker())
      await Promise.all(workers)
      const candidates = buildCandidates(Object.values(next), this.store.state.decisions || {})
      await this.store.mutate((draft) => {
        draft.sessions = next
        draft.candidates = candidates
        draft.meta.lastScanAt = nowOf(this)
      })
      // Keep anything that changed while this scan was running for the next pass.
      for (const [id, stamp] of [...this._dirtyAt.entries()]) {
        if (stamp <= scanStartedAt) this._dirtyAt.delete(id)
      }
      try { await this.#autoEnrichProjects() } catch { /* best-effort enrichment */ }
      try { await this.#autoImportProjectOutputs() } catch { /* best-effort file discovery */ }
      this.scanState.phase = 'ready'
      this.scanState.finishedAt = nowOf(this)
      return { scanned: records.length, checked: work.length, skipped: records.length - work.length, candidates: candidates.length, changed }
    } catch (error) {
      this.scanState.phase = 'error'
      this.scanState.finishedAt = nowOf(this)
      this.scanState.lastError = clip(error?.message || '对话自检失败', 200)
      throw error
    }
  }

  #autoImportRoots() {
    const roots = new Set()
    const add = (value) => {
      try {
        const path = String(value || '').trim()
        if (path && existsSync(path)) roots.add(resolvePath(path))
      } catch { /* invalid path is skipped */ }
    }
    // Explicit scan dirs come first so a configured folder is always covered
    // even if the user's Downloads directory is huge.
    try {
      for (const part of String(process.env.WORKBENCH_SCAN_DIRS || '').split(delimiter)) add(part)
    } catch { /* optional environment override */ }
    const extra = this.store.state.settings?.scanDirs
    if (Array.isArray(extra)) for (const directory of extra) add(directory)
    for (const workspace of this.#workspaces()) {
      let directory = workspace?.path
      if (!directory && workspace?.defaultEnvironmentId) {
        try {
          directory = this.workspaceRegistry?.environments?.mainDirectory?.(workspace.defaultEnvironmentId)
        } catch { /* unmatched workspace */ }
      }
      add(directory)
    }
    add(join(homedir(), 'Downloads'))
    return [...roots]
  }

  /**
   * Generic file discovery: index files under DSH workspaces, Downloads and
   * configured scan dirs, then attach files whose names contain the project
   * name or one of its tags to the plugin-managed outputs entry. Hand-curated
   * outputs entries are never touched.
   */
  async #autoImportProjectOutputs() {
    const projects = (this.store.state.projects || []).filter((project) => project && project.status === 'active')
    if (projects.length === 0) return
    const indexed = projects
      .map((project) => ({ project, ...autoImportTerms(project) }))
      .filter((item) => item.terms.length > 0)
    if (indexed.length === 0) return
    const file = join(dirname(this.store.file), 'outputs.v1.json')
    let doc
    try { doc = JSON.parse(await readFile(file, 'utf8')) }
    catch { doc = { version: 1, projects: [] } }
    if (!doc || !Array.isArray(doc.projects)) doc = { version: 1, projects: [] }
    const managed = indexed.filter(({ project }) => {
      const entry = doc.projects.find((item) => item && (
        String(item.projectId || '') === String(project.id)
        || (item.code && String(item.code).toUpperCase() === String(project.code || '').toUpperCase())
        || (item.name && String(item.name) === String(project.name || ''))
      ))
      return !entry || (entry.autoGenerated === true && isManagedAutoOutputEntry(entry))
    })
    if (managed.length === 0) return
    const roots = this.#autoImportRoots()
    const matchesByProject = new Map(managed.map(({ project }) => [project.id, new Set()]))
    const scan = async (directory, depth) => {
      if (depth > 2) return
      let entries
      try { entries = await readdir(directory, { withFileTypes: true }) } catch { return }
      for (const entry of entries) {
        if (!entry.name || entry.name.startsWith('.')) continue
        const full = join(directory, entry.name)
        if (entry.isDirectory()) {
          if (entry.isSymbolicLink()) continue
          if (AUTO_IMPORT_SKIP_DIRS.has(entry.name.toLowerCase())) continue
          await scan(full, depth + 1)
        } else if (entry.isFile()) {
          const lower = entry.name.toLowerCase()
          const dot = lower.lastIndexOf('.')
          if (dot < 0 || !AUTO_IMPORT_EXT.has(lower.slice(dot))) continue
          for (const { project, terms, phrases } of managed) {
            const matches = matchesByProject.get(project.id)
            if (matches.size >= 300) continue
            if (filenameMatchesTerms(lower, terms, phrases)) matches.add(full)
          }
        }
      }
    }
    if (roots.length > 0) for (const root of roots) await scan(root, 0)
    for (const { project } of managed) {
      const ignoredKeys = ignoredOutputKeySet(project)
      const matches = [...matchesByProject.get(project.id)].filter((path) => !isIgnoredOutputPath(ignoredKeys, path))
      if (matches.length > 0) {
        await this.#appendAutoOutputs(project, matches.map((path) => ({
          path,
          sessionTitle: '',
          context: '文件名匹配项目名称/标签（自动发现）',
        })))
      }
      if (normalizeScanDirList(project.scanDirs, MAX_PROJECT_FOLDERS).length > 0) {
        try { await this.scanProjectFolders(project.id) } catch { /* folder scan is best effort */ }
      }
    }
    // Manually curated stage-output entries are excluded from name/tag auto
    // discovery above, but their user-designated folders still need scanning.
    const scannedIds = new Set(managed.map(({ project }) => project.id))
    for (const project of projects) {
      if (scannedIds.has(project.id)) continue
      if (normalizeScanDirList(project.scanDirs, MAX_PROJECT_FOLDERS).length === 0) continue
      try { await this.scanProjectFolders(project.id) } catch { /* folder scan is best effort */ }
    }
  }

  /**
   * Newly created projects (no historical conversations linked yet) get their
   * strongly related past conversations attached automatically. This is
   * deterministic topic matching, not an LLM guess; existing projects that
   * already have historical conversations are left untouched.
   */
  async #autoEnrichProjects() {
    const state = this.store.state
    const settings = state.settings || {}
    if (settings.enabled === false || settings.autoCapture === false) return
    let sessions = state.sessions || {}
    const eligible = (state.projects || []).filter((project) => {
      if (!project || project.status !== 'active') return false
      const conversations = project.conversations || []
      const hasHistorical = conversations.some((conv) => conv && conv.sessionId && !isProjectDedicatedConversation(conv))
      return !hasHistorical
    })
    if (eligible.length === 0) return

    // Older session caches only carry the first/last message preview. If a new
    // project has no historical conversations yet, backfill a compact term list
    // from the full message bodies once so body-only mentions are not missed.
    const needBackfill = Object.entries(sessions).filter(([id, session]) =>
      session && !Array.isArray(session.searchTerms)
      && Number(session.messageTotal) > 0
      && session.origin !== 'subagent'
      && !String(session.title || '').startsWith('项目对话 · '))
    if (needBackfill.length > 0) {
      const updates = {}
      let cursor = 0
      const scanWorker = async () => {
        while (true) {
          const index = cursor
          cursor += 1
          if (index >= needBackfill.length) return
          const [id] = needBackfill[index]
          try {
            const extracted = await this.#observeExtracted(id)
            updates[id] = bodySearchTermsDetailed(extracted.messages || [])
          } catch {
            updates[id] = { searchTerms: [], userTerms: [] }
          }
        }
      }
      const workers = []
      for (let i = 0; i < Math.min(4, needBackfill.length); i += 1) workers.push(scanWorker())
      await Promise.all(workers)
      await this.store.mutate((draft) => {
        for (const [id, terms] of Object.entries(updates)) {
          if (draft.sessions[id]) {
            draft.sessions[id].searchTerms = terms.searchTerms
            draft.sessions[id].userTerms = terms.userTerms
          }
        }
      })
      sessions = this.store.state.sessions || sessions
    }

    for (const project of eligible) {
      if (!project || project.status !== 'active') continue
      const conversations = project.conversations || []
      const hasHistorical = conversations.some((conv) => conv && conv.sessionId && !isProjectDedicatedConversation(conv))
      if (hasHistorical) continue
      // Only exclude sessions already linked to THIS project. A conversation
      // may legitimately feed several projects (e.g. a Cap prediction chat
      // belongs to both the vaccine project and an AI-protein-prediction project).
      const ownLinkedIds = new Set(conversations.map((conv) => String(conv.sessionId)))
      // Attach up to six high-confidence matches; the matcher already gates
      // out generic names and weak candidates, and a single attached log is
      // too little for projects that span months of work.
      const matchedIds = matchSessionsToProject(project, sessions, ownLinkedIds).slice(0, 6)
      if (matchedIds.length === 0) continue
      const observed = []
      for (const id of matchedIds) {
        try {
          const extracted = await this.#observeExtracted(id)
          observed.push({ id, ...extracted })
        } catch { /* an unavailable conversation is skipped */ }
      }
      if (observed.length === 0) continue
      const terms = topicTerms([
        project.name,
        ...observed.map((item) => item.title || sessions[item.id]?.title || ''),
      ].join(' '))
      const anchorTerms = new Set([...terms].filter((term) => term.length >= 3 || /^[a-z]/.test(term)))
      const files = collectOutputFiles(observed, sessions, anchorTerms)
      const now = nowOf(this)
      const titles = observed.map((item) => String(item.title || sessions[item.id]?.title || '历史对话'))
      await this.store.mutate((draft) => {
        const target = draft.projects.find((item) => item.id === project.id)
        if (!target) return
        const existing = new Set((target.conversations || []).map((conv) => String(conv.sessionId)))
        let added = 0
        for (const item of observed) {
          const id = String(item.id)
          if (existing.has(id)) continue
          existing.add(id)
          const cached = sessions[id] || {}
          target.conversations.push({
            sessionId: id,
            title: String(item.title || cached.title || '历史对话'),
            role: 'branch',
            label: '自检自动关联',
            historical: true,
            addedAt: Number(cached.createdAt) || now,
            archived: Boolean(cached.archived),
            updatedAt: Number(cached.updatedAt) || 0,
          })
          added += 1
        }
        if ((target.conversations || []).length > 0 && !target.conversations.some((conv) => conv.role === 'main')) {
          target.conversations[0].role = 'main'
        }
        if (added === 0 && files.length === 0) return
        target.updatedAt = now
        addJournal(target, {
          source: 'auto-discovery',
          summary: `自检对话自动关联 ${added} 个历史对话${files.length ? `，发现 ${files.length} 组 AI 产出` : ''}`,
          details: [
            clip(titles.slice(0, 4).join('、'), 240),
            ...(files.length ? [`产出文件：${files.slice(0, 3).map((item) => basename(item.path)).join('、')}`] : []),
          ],
        }, now)
        addHistory(target, 'conversation', `自动关联历史对话：${clip(titles.slice(0, 3).join('、'), 180)}`, now)
      })
      await this.#syncAutoOutputs(project, files, observed.length)
      try { await this.autoDiscoverProject(project.id, { full: true }) } catch { /* best effort */ }
      // A freshly created project has never been reviewed. Run one immediate
      // pass over the newly linked historical conversations so 近况/下一步/难点
      // are populated without waiting for the scheduled evening review.
      // Respect the project's "automatic content update" switch: linking and
      // deterministic capture may proceed, but a background model review must
      // not overwrite status for a project whose autoUpdate is off.
      const latest = this.store.state.projects.find((item) => item.id === project.id)
      if (latest?.autoUpdate !== false) {
        try { await this.runReview({ projectIds: [project.id], useModel: true }) } catch { /* best effort */ }
      }
    }
  }

  /**
   * Write the workbench-owned 环节产出 config for an auto-generated project.
   * A hand-written outputs.v1.json entry for the same project always wins.
   */
  async #syncAutoOutputs(project, files, conversationCount) {
    const ignoredKeys = ignoredOutputKeySet(project)
    files = (files || []).filter((item) => item && !isIgnoredOutputPath(ignoredKeys, item.path))
    if (!files.length) return
    const dir = dirname(this.store.file)
    const file = join(dir, 'outputs.v1.json')
    let doc
    let original = null
    try {
      original = await readFile(file, 'utf8')
      doc = JSON.parse(original)
    } catch (error) {
      if (error?.code === 'ENOENT') doc = { version: 1, projects: [] }
      else return
    }
    if (!doc || typeof doc !== 'object') return
    if (!Array.isArray(doc.projects)) doc.projects = []
    const index = doc.projects.findIndex((entry) => entry && (
      String(entry.projectId || '') === String(project.id)
      || (entry.code && String(entry.code).toUpperCase() === String(project.code || '').toUpperCase())
      || (entry.name && String(entry.name) === String(project.name || ''))
    ))
    const previous = index >= 0 && doc.projects[index] && doc.projects[index].autoGenerated === true
      ? doc.projects[index]
      : null
    if (index >= 0 && doc.projects[index] && doc.projects[index].autoGenerated !== true) return
    if (previous && !isManagedAutoOutputEntry(previous)) return
    const now = nowOf(this)
    const timezone = this.store.state.settings?.timezone || 'Asia/Shanghai'
    const stamp = formatLocal(now, timezone) || new Date(now).toISOString()
    const entry = buildAutoOutputEntry(project, previous, files, conversationCount, stamp)
    if (index >= 0) doc.projects[index] = entry
    else doc.projects.push(entry)
    doc.updatedAt = stamp
    const text = JSON.stringify(doc, null, 2)
    if (original && original === text) return
    try {
      if (original) await writeFile(file + '.bak', original, 'utf8')
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(tmp, text, 'utf8')
      try {
        await rename(tmp, file)
      } catch {
        try { await writeFile(file, text, 'utf8') } catch { /* best effort */ }
      }
      invalidateHubCache()
    } catch { /* outputs config is best-effort; linking still stands */ }
  }

  /**
   * Re-run classification for an auto-generated outputs entry from its stored
   * evidence. Manual (non-autoGenerated) entries are never touched.
   */
  async refreshAutoOutputs(projectId) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) return false
    const dir = dirname(this.store.file)
    const file = join(dir, 'outputs.v1.json')
    let doc
    let original = null
    try {
      original = await readFile(file, 'utf8')
      doc = JSON.parse(original)
    } catch {
      return false
    }
    if (!doc || typeof doc !== 'object' || !Array.isArray(doc.projects)) return false
    const index = doc.projects.findIndex((entry) => entry && (
      String(entry.projectId || '') === String(project.id)
      || (entry.code && String(entry.code).toUpperCase() === String(project.code || '').toUpperCase())
      || (entry.name && String(entry.name) === String(project.name || ''))
    ))
    if (index < 0) return false
    const previous = doc.projects[index]
    if (!isManagedAutoOutputEntry(previous)) return false
    const ignoredKeys = ignoredOutputKeySet(project)
    const files = outputFilesFromEntry(previous).filter((item) => !isIgnoredOutputPath(ignoredKeys, item.path))
    if (files.length === 0) return false
    const now = nowOf(this)
    const timezone = this.store.state.settings?.timezone || 'Asia/Shanghai'
    const stamp = formatLocal(now, timezone) || new Date(now).toISOString()
    const conversationCount = Array.isArray(project.conversations) ? project.conversations.length : 0
    const entry = buildAutoOutputEntry(project, previous, files, conversationCount, previous.generatedAt || stamp)
    doc.projects[index] = entry
    if (original === JSON.stringify(doc, null, 2)) return false
    doc.updatedAt = stamp
    const text = JSON.stringify(doc, null, 2)
    try {
      await writeFile(file + '.bak', original, 'utf8')
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(tmp, text, 'utf8')
      try {
        await rename(tmp, file)
      } catch {
        try { await writeFile(file, text, 'utf8') } catch { return false }
      }
      invalidateHubCache()
      return true
    } catch {
      return false
    }
  }

  /**
   * Merge newly observed output files into a project's outputs config. Manual
   * entries are skipped. Auto entries keep their existing evidence; new files
   * are classified together with it so confidence/margin are evaluated on the
   * real competition between stages.
   */
  async #appendAutoOutputs(project, files) {
    const none = { changed: false, added: 0, total: 0, protected: false }
    if (!Array.isArray(files) || files.length === 0) return none
    const ignoredKeys = ignoredOutputKeySet(project)
    const dir = dirname(this.store.file)
    const file = join(dir, 'outputs.v1.json')
    let doc
    let original = null
    try {
      original = await readFile(file, 'utf8')
      doc = JSON.parse(original)
    } catch (error) {
      if (error?.code === 'ENOENT') doc = { version: 1, projects: [] }
      else return none
    }
    if (!doc || typeof doc !== 'object') return none
    if (!Array.isArray(doc.projects)) doc.projects = []
    const index = doc.projects.findIndex((entry) => entry && (
      String(entry.projectId || '') === String(project.id)
      || (entry.code && String(entry.code).toUpperCase() === String(project.code || '').toUpperCase())
      || (entry.name && String(entry.name) === String(project.name || ''))
    ))
    if (index >= 0 && doc.projects[index] && !isManagedAutoOutputEntry(doc.projects[index])) {
      return { changed: false, added: 0, total: 0, protected: true }
    }
    const previous = index >= 0 ? doc.projects[index] : null
    const previousKeys = new Set(outputFilesFromEntry(previous).map((item) => outputPathKey(item.path)))
    const merged = new Map()
    const add = (item) => {
      if (!item || typeof item.path !== 'string' || !item.path) return
      if (isIgnoredOutputPath(ignoredKeys, item.path)) return
      const key = outputPathKey(item.path)
      const prior = merged.get(key)
      merged.set(key, {
        path: item.path,
        sessionTitle: item.sessionTitle || prior?.sessionTitle || '',
        context: item.context || prior?.context || '',
      })
    }
    for (const item of outputFilesFromEntry(previous)) add(item)
    for (const item of files) add(item)
    if (merged.size === 0) return none
    const added = [...merged.keys()].filter((key) => !previousKeys.has(key)).length
    const now = nowOf(this)
    const timezone = this.store.state.settings?.timezone || 'Asia/Shanghai'
    const stamp = formatLocal(now, timezone) || new Date(now).toISOString()
    const conversationCount = Array.isArray(project.conversations) ? project.conversations.length : 0
    const entry = buildAutoOutputEntry(project, previous, [...merged.values()], conversationCount, stamp)
    if (index >= 0) doc.projects[index] = entry
    else doc.projects.push(entry)
    doc.updatedAt = stamp
    const text = JSON.stringify(doc, null, 2)
    if (original === text) return { changed: false, added, total: merged.size, protected: false }
    try {
      if (original) await writeFile(file + '.bak', original, 'utf8')
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(tmp, text, 'utf8')
      try {
        await rename(tmp, file)
      } catch {
        try { await writeFile(file, text, 'utf8') } catch { return none }
      }
      invalidateHubCache()
      return { changed: true, added, total: merged.size, protected: false }
    } catch {
      return none
    }
  }

  /**
   * Recompute auto-linked conversations for one project from its current
   * profile and manually linked seed conversations. Only conversations labeled
   * "自检自动关联" are replaced; dedicated project chats and manual links stay.
   */
  async refreshAutoLinks(projectId) {
    await this.init()
    const current = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!current) throw new Error('项目不存在')
    const sessions = this.store.state.sessions || {}
    const autoConversations = (current.conversations || []).filter((conv) => conv && String(conv.label || '') === '自检自动关联')
    const manualOrDedicated = (current.conversations || []).filter((conv) => !conv || String(conv.label || '') !== '自检自动关联')
    const projectForMatch = { ...current, conversations: manualOrDedicated }
    const seeds = manualSeedConversations(projectForMatch)
    const excluded = new Set(manualOrDedicated.map((conv) => conv?.sessionId && String(conv.sessionId)).filter(Boolean))
    const ranked = matchSessionsToProject(projectForMatch, sessions, excluded)
    if (seeds.length === 0 && !hasProjectProfile(projectForMatch) && ranked.length === 0) {
      return {
        projectId: current.id,
        code: current.code,
        skipped: true,
        reason: '项目缺少摘要/标签/规划，也没有手动关联的种子对话；未改动自动关联。请先补充项目画像或手动选择种子对话。',
        added: [],
        removed: [],
      }
    }
    // Expand to six related conversations (still replaceable auto results).
    const limit = 6
    const ids = ranked.slice(0, limit)
    const oldById = new Map(autoConversations.map((conv) => [String(conv.sessionId), conv]))
    const now = nowOf(this)
    const nextAuto = ids.map((id) => {
      const old = oldById.get(String(id))
      const cached = sessions[id] || {}
      if (old) return { ...old, title: String(old.title || cached.title || '历史对话') }
      return {
        sessionId: String(id),
        title: String(cached.title || '历史对话'),
        role: 'branch',
        label: '自检自动关联',
        historical: true,
        addedAt: now,
        archived: Boolean(cached.archived),
        updatedAt: Number(cached.updatedAt) || 0,
      }
    })
    const nextConversations = [...manualOrDedicated, ...nextAuto]
    if (nextConversations.length > 0 && !nextConversations.some((conv) => conv.role === 'main')) {
      nextConversations[0].role = 'main'
    }
    const oldIds = new Set(autoConversations.map((conv) => String(conv.sessionId)))
    const added = nextAuto.filter((conv) => !oldIds.has(String(conv.sessionId)))
    const removed = autoConversations.filter((conv) => !ids.includes(String(conv.sessionId)))
    const changed = added.length > 0 || removed.length > 0
      || nextAuto.some((conv) => oldById.get(String(conv.sessionId))?.title !== conv.title)
    if (changed) {
      await this.store.mutate((draft) => {
        const target = draft.projects.find((item) => item.id === current.id)
        if (!target) return
        target.conversations = nextConversations
        target.updatedAt = now
        addJournal(target, {
          source: 'auto-discovery',
          summary: `重新匹配对话：新增 ${added.length} 个、移除 ${removed.length} 个自动关联`,
          details: [
            ...added.slice(0, 6).map((conv) => `+ ${conv.title}`),
            ...removed.slice(0, 6).map((conv) => `- ${conv.title}`),
            seeds.length > 0 ? `使用 ${seeds.length} 个手动种子对话` : '依据项目画像匹配',
          ],
        }, now)
        addHistory(target, 'conversation', `重新匹配自动关联对话：新增 ${added.length} 个，移除 ${removed.length} 个`, now)
      })
    }
    return {
      projectId: current.id,
      code: current.code,
      skipped: false,
      added: added.map((conv) => ({ sessionId: conv.sessionId, title: conv.title })),
      removed: removed.map((conv) => ({ sessionId: conv.sessionId, title: conv.title })),
      autoLinked: nextAuto.map((conv) => ({ sessionId: conv.sessionId, title: conv.title })),
      manualOrDedicated: manualOrDedicated.map((conv) => ({ sessionId: conv.sessionId, title: conv.title, label: conv.label || '' })),
      matchedCount: ranked.length,
      usedSeeds: seeds.length,
      message: '自动关联已重算；新增对话将在下一次整理时导入近况与产出。',
    }
  }

  /**
   * Optional middle tier: send only 待归类 files of an auto-generated entry to
   * the default model, with the closed stage list and evidence. Accepted
   * decisions and negative results are cached in `llmVerification` keyed by a
   * hash of taxonomy + evidence, so unchanged items are not re-sent on every
   * review. Off unless settings.classifyOutputsWithModel is true or the caller
   * explicitly enables it for one review.
   */
  async #verifyOutputsWithModel(project, options = {}) {
    const settings = this.store.state.settings || {}
    // `classifyWithModel: true` explicitly allows model classification even
    // when the summary (`useModel`) is local-only. A bare useModel:false still
    // suppresses model calls unless classification was explicitly opted in.
    const enabled = options.classifyWithModel === true
      || (options.classifyWithModel !== false
        && options.useModel !== false
        && settings.classifyOutputsWithModel === true)
    if (!enabled) return { warnings: [] }
    const dir = dirname(this.store.file)
    const file = join(dir, 'outputs.v1.json')
    let doc
    let original = null
    try {
      original = await readFile(file, 'utf8')
      doc = JSON.parse(original)
    } catch {
      return { warnings: [] }
    }
    if (!doc || typeof doc !== 'object' || !Array.isArray(doc.projects)) return { warnings: [] }
    const index = doc.projects.findIndex((entry) => entry && (
      String(entry.projectId || '') === String(project.id)
      || (entry.code && String(entry.code).toUpperCase() === String(project.code || '').toUpperCase())
      || (entry.name && String(entry.name) === String(project.name || ''))
    ))
    if (index < 0) return { warnings: [] }
    const previous = doc.projects[index]
    if (!isManagedAutoOutputEntry(previous)) return { warnings: [] }
    const pendingStage = (previous.stages || []).find((stage) => stage && stage.name === OUTPUT_PENDING_STAGE)
    const pendingLinks = [...new Set((pendingStage?.links || []).filter((link) => (
      typeof link === 'string' && link && !link.startsWith('@')
    )))]
    if (pendingLinks.length === 0) return { warnings: [] }

    const taxonomy = outputTaxonomyFor(project, previous)
    const subjectTerms = topicTerms(project.name)
    const verification = previous.llmVerification && typeof previous.llmVerification === 'object'
      ? { ...previous.llmVerification }
      : {}
    const previousFiles = new Map(outputFilesFromEntry(previous).map((item) => [outputPathKey(item.path), item]))

    // Collect every pending item that has no matching cached verification.
    // Then cap the batch so one review cannot trigger an unbounded model bill;
    // a cached (including negative) result never blocks the next unasked item.
    const askCandidates = []
    for (const link of pendingLinks) {
      const key = outputPathKey(link)
      const source = previousFiles.get(key) || { path: link, sessionTitle: '', context: '' }
      const item = { path: source.path, sessionTitle: source.sessionTitle || '', context: source.context || '' }
      const fingerprint = outputVerificationKey(project, taxonomy, item)
      const cached = verification[key]
      if (cached && cached.key === fingerprint) continue
      const deterministic = classifyOutput(item, taxonomy, { topicTerms: subjectTerms })
      if (deterministic.stage) continue
      askCandidates.push({
        key,
        path: item.path,
        sessionTitle: item.sessionTitle,
        context: item.context,
        name: basename(item.path),
        candidates: deterministic.candidates || [],
      })
    }
    const MAX_ITEMS_PER_REVIEW = 24
    const items = askCandidates.slice(0, MAX_ITEMS_PER_REVIEW)
    if (items.length === 0) return { warnings: [] }
    let llm = null
    let selection = null
    try { llm = this.getLlm?.() } catch { llm = null }
    try { selection = this.getDefaultModel?.()?.currentSelection?.() } catch { selection = null }
    if (!llm || typeof llm.prepareCall !== 'function' || !selection?.provider || !selection?.model) {
      return { warnings: ['已开启模型复核阶段分类，但当前没有可用的默认模型；待归类文件保持原样。'] }
    }
    const result = await verifyOutputStagesWithModel({
      llm,
      selection,
      project,
      taxonomy: { stages: taxonomy.stages },
      items,
    })
    const now = nowOf(this)
    const timezone = settings.timezone || 'Asia/Shanghai'
    const stamp = formatLocal(now, timezone) || new Date(now).toISOString()
    let accepted = 0
    const newDecisions = {}
    for (const item of items) {
      const decision = result.decisions?.[item.key]
      if (!decision) continue
      const record = {
        key: outputVerificationKey(project, taxonomy, item),
        stage: decision.stage || null,
        confidence: Number(decision.confidence) || 0,
        reason: decision.reason || '',
        checkedAt: stamp,
      }
      verification[item.key] = record
      newDecisions[item.key] = record
      if (record.stage) accepted += 1
    }
    if (Object.keys(newDecisions).length === 0) return { warnings: result.warnings || [] }

    const filesMap = new Map(previousFiles)
    for (const link of pendingLinks) {
      const key = outputPathKey(link)
      if (!filesMap.has(key)) filesMap.set(key, { path: link, sessionTitle: '', context: '' })
    }
    const conversationCount = Array.isArray(project.conversations) ? project.conversations.length : 0
    const entry = buildAutoOutputEntry(
      project,
      previous,
      [...filesMap.values()],
      conversationCount,
      previous.generatedAt || stamp,
      newDecisions,
      verification,
    )
    entry.llmClassification = {
      at: stamp,
      provider: selection.provider,
      model: selection.model,
      attempted: items.length,
      accepted,
      calls: result.calls || 0,
      ...(result.warnings && result.warnings.length > 0 ? { warnings: result.warnings } : {}),
    }
    doc.projects[index] = entry
    doc.updatedAt = stamp
    const text = JSON.stringify(doc, null, 2)
    if (original !== text) {
      try {
        await writeFile(file + '.bak', original, 'utf8')
        const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
        await writeFile(tmp, text, 'utf8')
        try {
          await rename(tmp, file)
        } catch {
          await writeFile(file, text, 'utf8')
        }
        invalidateHubCache()
      } catch {
        return {
          warnings: [...(result.warnings || []), '模型分类结果未能写入 outputs.v1.json，待归类文件保持原样。'],
        }
      }
    }
    const warnings = [...(result.warnings || [])]
    if (askCandidates.length > MAX_ITEMS_PER_REVIEW) {
      warnings.push(`还有 ${askCandidates.length - MAX_ITEMS_PER_REVIEW} 个待归类文件未在本轮送模型复核，下次整理会继续。`)
    }
    return { warnings, attempted: items.length, accepted }
  }

  /**
   * Persist a configured stage taxonomy for one project. Auto-generated entries
   * are reclassified immediately from their stored evidence; manual entries keep
   * their hand-written stages and only store the taxonomy for future reference.
   */
  async setOutputTaxonomy(projectId, stages) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const taxonomy = normalizeOutputTaxonomy(stages)
    if (taxonomy.length === 0) throw new Error('taxonomy 至少需要一个阶段（name 必填）')
    const dir = dirname(this.store.file)
    const file = join(dir, 'outputs.v1.json')
    let doc
    let original = null
    try {
      original = await readFile(file, 'utf8')
      doc = JSON.parse(original)
    } catch (error) {
      if (error?.code === 'ENOENT') doc = { version: 1, projects: [] }
      else throw error
    }
    if (!doc || typeof doc !== 'object') throw new Error('outputs.v1.json 格式无效')
    if (!Array.isArray(doc.projects)) doc.projects = []
    let index = doc.projects.findIndex((entry) => entry && (
      String(entry.projectId || '') === String(project.id)
      || (entry.code && String(entry.code).toUpperCase() === String(project.code || '').toUpperCase())
      || (entry.name && String(entry.name) === String(project.name || ''))
    ))
    const timezone = this.store.state.settings?.timezone || 'Asia/Shanghai'
    const stamp = formatLocal(nowOf(this), timezone) || new Date().toISOString()
    let autoGenerated = false
    if (index < 0) {
      index = doc.projects.length
      doc.projects.push({
        projectId: project.id,
        code: project.code,
        name: project.name,
        match: project.name,
        auto: true,
        ignored: [],
        ...(Array.isArray(project.scanDirs) && project.scanDirs.length > 0 ? { scanDirs: project.scanDirs } : {}),
        autoGenerated: true,
        generatedAt: stamp,
        taxonomy,
        taxonomySource: 'configured',
        classifications: {},
        sources: {},
        stages: [],
      })
      autoGenerated = true
    } else {
      const entry = doc.projects[index]
      const wasManaged = isManagedAutoOutputEntry(entry)
      entry.taxonomy = taxonomy
      entry.taxonomySource = 'configured'
      if (!wasManaged && entry.autoGenerated === true) delete entry.autoGenerated
      autoGenerated = wasManaged
    }
    doc.updatedAt = stamp
    const text = JSON.stringify(doc, null, 2)
    if (original !== text) {
      try { await writeFile(file + '.bak', original, 'utf8') } catch { /* ignore */ }
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(tmp, text, 'utf8')
      try {
        await rename(tmp, file)
      } catch {
        await writeFile(file, text, 'utf8')
      }
      invalidateHubCache()
    }
    const applied = autoGenerated ? await this.refreshAutoOutputs(project.id) : false
    let modelVerification = { warnings: [] }
    if (autoGenerated) {
      try {
        modelVerification = await this.#verifyOutputsWithModel(project, {})
      } catch (error) {
        modelVerification = { warnings: [`模型复核失败：${clip(error?.message || '未知错误', 100)}`] }
      }
    }
    return {
      projectId: project.id,
      code: project.code,
      taxonomy,
      taxonomySource: 'configured',
      autoGenerated,
      reclassified: applied,
      modelVerification,
      note: autoGenerated
        ? (applied ? '已按新 taxonomy 重新分类自动产出' : '已保存 taxonomy；当前没有可重新分类的自动产出')
        : '手工整理的阶段产出不会被自动改写；taxonomy 已保存供以后使用',
    }
  }

  async #scanDirty() {
    await this.init()
    const work = [...this._dirtyAt.entries()]
    const previous = this.store.state.sessions || {}
    const startedAt = nowOf(this)
    if (work.length === 0) {
      this.scanState = { phase: 'ready', mode: 'dirty', done: 0, total: 0, skipped: Object.keys(previous).length, startedAt, finishedAt: nowOf(this), lastError: null }
      return { scanned: 0, checked: 0, skipped: Object.keys(previous).length, candidates: (this.store.state.candidates || []).length, changed: false }
    }
    this.scanState = { phase: 'scanning', mode: 'dirty', done: 0, total: work.length, skipped: 0, startedAt, finishedAt: null, lastError: null }
    try {
      const maps = this.#workspaceMaps()
      const next = { ...previous }
      let cursor = 0
      let changed = false
      const worker = async () => {
        while (true) {
          const index = cursor
          cursor += 1
          if (index >= work.length) return
          const [id, stamp] = work[index]
          const cached = previous[id]
          try {
            if (typeof this.sessionQuery.observeSession !== 'function') throw new Error('会话读取服务不可用')
            const observation = await this.sessionQuery.observeSession(id, { projectionMode: 'none' })
            try {
              const header = observation.header || {}
              if (header.origin === 'subagent') {
                if (cached) next[id] = cached
              } else {
                next[id] = this.#buildEntry(id, header, observation, maps, cached)
                changed = true
              }
            } finally {
              try { disposeObservation(observation) } catch { /* lease cleanup is best effort */ }
            }
            if (this._dirtyAt.get(id) === stamp) this._dirtyAt.delete(id)
          } catch (error) {
            if (cached) next[id] = cached
            this.scanState.lastError = clip(error?.message || '读取对话失败', 160)
          } finally {
            this.scanState.done += 1
          }
        }
      }
      const workers = []
      for (let i = 0; i < Math.min(4, work.length); i += 1) workers.push(worker())
      await Promise.all(workers)
      const candidates = buildCandidates(Object.values(next), this.store.state.decisions || {})
      await this.store.mutate((draft) => {
        draft.sessions = next
        draft.candidates = candidates
        draft.meta.lastScanAt = nowOf(this)
      })
      this.scanState.phase = 'ready'
      this.scanState.finishedAt = nowOf(this)
      return { scanned: work.length, checked: work.length, skipped: Object.keys(previous).length, candidates: candidates.length, changed }
    } catch (error) {
      this.scanState.phase = 'error'
      this.scanState.finishedAt = nowOf(this)
      this.scanState.lastError = clip(error?.message || '对话自检失败', 200)
      throw error
    }
  }

  async tickSchedule() {
    if (!this.initialized) return
    const state = this.store.state
    const settings = state.settings
    const schedule = state.schedule
    if (!settings.enabled || !settings.reviewEnabled) {
      if (schedule.pendingReview || schedule.nextReviewAt) {
        await this.store.mutate((draft) => {
          draft.schedule.pendingReview = null
          draft.schedule.nextReviewAt = null
        })
      }
      return
    }
    const now = nowOf(this)
    if (schedule.nextReviewAt == null) {
      await this.store.mutate((draft) => {
        draft.schedule.nextReviewAt = firstOccurrenceAfter(now, draft.settings.reviewTime, draft.settings.timezone)
      })
      return
    }
    if (!schedule.pendingReview && now >= Number(schedule.nextReviewAt)) {
      await this.store.mutate((draft) => {
        draft.schedule.pendingReview = {
          id: uid('due'),
          dueAt: Number(draft.schedule.nextReviewAt),
          promptedAt: now,
          preview: false,
        }
        draft.schedule.lastPromptAt = now
      })
    }
  }

  async updateSettings(patch = {}) {
    await this.init()
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('设置格式无效')
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const current = draft.settings
      // Defaults only fill keys missing from the stored settings. Spreading the
      // defaults last would reset every untouched setting on a partial PATCH
      // (e.g. the review prompt only sends { intervalDays }).
      const next = { ...defaultSettings(), ...current }
      if (Object.hasOwn(patch, 'enabled')) next.enabled = patch.enabled === true
      if (Object.hasOwn(patch, 'reviewEnabled')) next.reviewEnabled = patch.reviewEnabled === true
      if (Object.hasOwn(patch, 'autoScanOnStart')) next.autoScanOnStart = patch.autoScanOnStart === true
      if (Object.hasOwn(patch, 'promptCandidates')) next.promptCandidates = patch.promptCandidates === true
      if (Object.hasOwn(patch, 'autoCapture')) next.autoCapture = patch.autoCapture === true
      if (Object.hasOwn(patch, 'classifyOutputsWithModel')) next.classifyOutputsWithModel = patch.classifyOutputsWithModel === true
      if (Object.hasOwn(patch, 'scanDirs')) next.scanDirs = normalizeScanDirList(patch.scanDirs, 30)
      if (Object.hasOwn(patch, 'reviewTime')) next.reviewTime = normalizeClock(patch.reviewTime, current.reviewTime)
      if (Object.hasOwn(patch, 'intervalDays')) {
        const value = Math.trunc(Number(patch.intervalDays))
        if (Number.isFinite(value) && value >= 1 && value <= 30) next.intervalDays = value
      }
      if (Object.hasOwn(patch, 'timezone')) next.timezone = validTimeZone(String(patch.timezone || ''), current.timezone)
      draft.settings = next
      if (!next.enabled || !next.reviewEnabled) {
        draft.schedule.pendingReview = null
        draft.schedule.nextReviewAt = null
      } else if (!draft.schedule.pendingReview) {
        draft.schedule.nextReviewAt = firstOccurrenceAfter(now, next.reviewTime, next.timezone)
      }
    })
    return this.getPublicState()
  }

  async scheduleAction(action) {
    await this.init()
    const now = nowOf(this)
    if (!['snooze', 'skip', 'preview'].includes(action)) throw new Error('未知的提醒操作')
    await this.store.mutate((draft) => {
      if (action === 'preview') {
        draft.schedule.pendingReview = { id: uid('due'), dueAt: now, promptedAt: now, preview: true }
        draft.schedule.lastPromptAt = now
        return
      }
      if (action === 'snooze') {
        draft.schedule.pendingReview = null
        draft.schedule.nextReviewAt = now + 60 * 60 * 1000
        return
      }
      if (action === 'skip') {
        draft.schedule.pendingReview = null
        draft.schedule.lastSkipAt = now
        draft.schedule.nextReviewAt = nextPeriodAfter(now, draft.settings.reviewTime, draft.settings.timezone, draft.settings.intervalDays)
      }
    })
    return this.getPublicState()
  }

  async createProject(input = {}) {
    await this.init()
    const now = nowOf(this)
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('项目资料格式无效')
    const name = inline(input.name).slice(0, 120)
    if (!name) throw new Error('项目名称不能为空')
    // Agent-created projects carry the calling session id (from ToolRunContext).
    // Attach it immediately so later discovery can see real work instead of an
    // empty, newly-created project chat. UI/API callers without a session keep
    // the old manual-create behavior and can link conversations explicitly.
    const requestedSessionId = typeof input.sessionId === 'string' ? inline(input.sessionId).slice(0, 180) : ''
    let sourceSession = null
    if (requestedSessionId) {
      const dedicatedElsewhere = (this.store.state.projects || []).some((project) =>
        (project?.conversations || []).some((conv) => conv && conv.sessionId === requestedSessionId
          && (conv.label === '项目专属对话' || String(conv.title || '').startsWith('项目对话 · '))))
      if (!dedicatedElsewhere) {
        const cached = this.store.state.sessions?.[requestedSessionId] || {}
        sourceSession = {
          sessionId: requestedSessionId,
          title: inline(cached.title || ''),
          archived: Boolean(cached.archived),
          updatedAt: Number(cached.updatedAt) || 0,
          cwd: typeof cached.cwd === 'string' ? cached.cwd : '',
        }
        if (!sourceSession.title) {
          try {
            const extracted = await this.#observeExtracted(requestedSessionId)
            sourceSession.title = inline(extracted.title || '')
            sourceSession.updatedAt = Number(extracted.updatedAt) || sourceSession.updatedAt
          } catch { /* session may not be observable yet; keep the link with a fallback title */ }
        }
      }
    }
    let createdId = null
    await this.store.mutate((draft) => {
      const project = createDefaultProject({
        name,
        code: allocateCode(draft, input.code),
        type: input.type || 'other',
        stage: input.stage || 'p0',
        summary: input.summary || '',
        now,
      })
      applyProjectPatch(project, input, {
        now,
        recordHistory: false,
        sessionLookup: (sessionId) => draft.sessions[sessionId],
      })
      if (sourceSession) {
        project.conversations = [{
          sessionId: sourceSession.sessionId,
          title: sourceSession.title || '来源对话',
          role: 'main',
          label: '来源对话',
          addedAt: now,
          archived: sourceSession.archived,
          updatedAt: sourceSession.updatedAt,
        }]
      }
      project.reviewFromAt = now
      project.createdAt = now
      project.updatedAt = now
      addJournal(project, {
        source: 'manual',
        summary: sourceSession ? '手动创建项目档案并关联来源对话' : '手动创建项目档案',
        details: [
          input.summary ? clip(input.summary, 160) : '等待补充项目定义与计划。',
          ...(sourceSession ? [`来源对话：${sourceSession.title || sourceSession.sessionId}`] : []),
        ],
      }, now)
      addHistory(project, 'created', '手动创建项目', now)
      draft.projects.push(project)
      createdId = project.id
    })
    if (sourceSession && this.store.state.settings?.enabled !== false && this.store.state.settings?.autoCapture !== false) {
      try {
        await this.autoDiscoverProject(createdId, { full: true })
      } catch { /* discovery is best-effort and must not fail project creation */ }
    }
    return this.store.state.projects.find((project) => project.id === createdId)
  }

  async updateProject(id, patch = {}) {
    await this.init()
    const now = nowOf(this)
    let found = false
    await this.store.mutate((draft) => {
      const project = draft.projects.find((item) => item.id === id)
      if (!project) return
      found = true
      applyProjectPatch(project, patch, {
        now,
        sessionLookup: (sessionId) => draft.sessions[sessionId],
      })
    })
    if (!found) throw new Error('项目不存在或已被移除')
    if (patch && typeof patch === 'object' && Object.hasOwn(patch, 'scanDirs')) {
      try { await this.scanProjectFolders(id) } catch { /* scan errors are reported separately */ }
    }
    return this.store.state.projects.find((project) => project.id === id)
  }

  /**
   * Scan the user-designated folders of one project. Managed auto entries get
   * matched files appended and classified; manually curated entries are never
   * rewritten — their matches are kept in state as `folderFiles` and merged
   * into the visible pending list by the read-only exporter.
   */
  async scanProjectFolders(projectId) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const dirs = normalizeScanDirList(project.scanDirs, MAX_PROJECT_FOLDERS)
    const ignoredKeys = ignoredOutputKeySet(project)
    const now = nowOf(this)
    let entry = null
    try {
      const doc = JSON.parse(await readFile(join(dirname(this.store.file), 'outputs.v1.json'), 'utf8'))
      entry = (doc.projects || []).find((item) => item && (
        String(item.projectId || '') === String(project.id)
        || (item.code && String(item.code).toUpperCase() === String(project.code || '').toUpperCase())
        || (item.name && String(item.name) === String(project.name || ''))
      )) || null
    } catch { /* no outputs config yet: the project is managed via auto entry */ }
    const managed = !entry || isManagedAutoOutputEntry(entry)
    let collected = { files: [], folders: [], scanned: 0, matched: 0, skipped: 0, capped: false }
    let added = 0
    let protectedFlag = false
    let folderFilesNext = null
    if (managed) {
      if (dirs.length > 0) {
        collected = await collectProjectFolderFiles(project, dirs, { excludeFamilyKeys: ignoredKeys })
      }
      let append = { changed: false, added: 0, total: 0, protected: false }
      if (collected.files.length > 0) {
        const items = collected.files.map((file) => ({
          path: file.path,
          sessionTitle: '',
          context: file.reason === 'folder'
            ? `用户指定文件夹「${file.folderName}」中与项目相关的文件（自动发现）`
            : '用户指定文件夹中文件名匹配项目名称/标签（自动发现）',
        }))
        append = await this.#appendAutoOutputs(project, items)
      }
      added = append.added
      protectedFlag = append.protected
    } else {
      // Manual entry: honor its configured `match` rule (same semantics as
      // outputs_hub.py) and skip families already linked or ignored.
      const excludeFamilies = new Set(ignoredKeys)
      const excludePaths = new Set()
      const excludeValue = (value) => {
        const text = String(value || '').trim()
        if (!text) return
        if (text.startsWith('@')) {
          excludeFamilies.add(text.slice(1).toLowerCase())
          return
        }
        excludeFamilies.add(outputFamily(basename(text)).name.toLowerCase())
        excludePaths.add(outputPathKey(text))
      }
      for (const stage of entry.stages || []) for (const link of stage.links || []) excludeValue(link)
      for (const ignored of entry.ignored || []) excludeValue(ignored)
      if (dirs.length > 0) {
        collected = await collectProjectFolderFiles(project, dirs, {
          matchRule: String(entry.match || '').trim(),
          excludePathKeys: excludePaths,
          excludeFamilyKeys: excludeFamilies,
          maxFiles: 300,
        })
      }
      const newestByFamily = new Map()
      for (const file of collected.files) {
        const key = fileFamilyName(file.path)
        const prior = newestByFamily.get(key)
        if (!prior || Number(file.mtimeMs || 0) > Number(prior.mtimeMs || 0)) newestByFamily.set(key, file)
      }
      const selected = [...newestByFamily.values()]
        .sort((a, b) => Number(b.mtimeMs || 0) - Number(a.mtimeMs || 0))
        .slice(0, 300)
      collected = { ...collected, files: selected, matched: selected.length }
      const previousFiles = Array.isArray(project.folderFiles) ? project.folderFiles : []
      const previousKeys = new Set(previousFiles.map((item) => outputPathKey(item && typeof item === 'object' ? item.path : item)))
      folderFilesNext = selected.map((file) => ({ path: file.path, folder: file.folder, matchedAt: now }))
      added = folderFilesNext.filter((item) => !previousKeys.has(outputPathKey(item.path))).length
    }
    const folderScan = {
      at: now,
      folders: collected.folders,
      scanned: collected.scanned,
      matched: collected.matched,
      added,
      skipped: collected.skipped,
      capped: collected.capped,
      protected: protectedFlag,
    }
    const previousSummary = project.folderScan ? JSON.stringify(project.folderScan) : ''
    const previousFolderFiles = Array.isArray(project.folderFiles) ? project.folderFiles : []
    const folderFilesChanged = folderFilesNext !== null
      && JSON.stringify(previousFolderFiles) !== JSON.stringify(folderFilesNext)
    if (previousSummary !== JSON.stringify(folderScan) || folderFilesChanged) {
      await this.store.mutate((draft) => {
        const target = draft.projects.find((item) => item.id === project.id)
        if (!target) return
        target.folderScan = folderScan
        if (folderFilesNext !== null) target.folderFiles = folderFilesNext
        if (added > 0) {
          target.updatedAt = now
          addJournal(target, {
            source: 'auto-discovery',
            summary: `扫描项目文件夹：新增 ${added} 个相关文件`,
            details: collected.folders.slice(0, 6).map((folder) => (
              folder.error ? `${folder.name}：${folder.error}` : `${folder.name}：匹配 ${folder.matched} 个`
            )),
          }, now)
        }
      })
      invalidateHubCache()
    }
    return {
      projectId: project.id,
      folders: collected.folders,
      scanned: collected.scanned,
      matched: collected.matched,
      added,
      skipped: collected.skipped,
      capped: collected.capped,
      protected: protectedFlag,
      errors: collected.folders
        .filter((folder) => folder.error)
        .map((folder) => ({ path: folder.path, error: folder.error })),
    }
  }

  /** Add one existing local folder to a project and scan it immediately. */
  async addProjectFolder(projectId, rawPath) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const canonical = canonicalExistingFolder(rawPath)
    const current = normalizeScanDirList(project.scanDirs, MAX_PROJECT_FOLDERS)
    if (current.some((folder) => folderKey(folder) === folderKey(canonical))) {
      return { projectId: project.id, folder: canonical, added: false, project, scan: null }
    }
    if (current.length >= MAX_PROJECT_FOLDERS) throw new Error(`每个项目最多添加 ${MAX_PROJECT_FOLDERS} 个搜索文件夹`)
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      target.scanDirs = normalizeScanDirList([...(target.scanDirs || []), canonical], MAX_PROJECT_FOLDERS)
      target.updatedAt = now
      addJournal(target, { source: 'manual', summary: `添加搜索文件夹：${clip(canonical, 160)}` }, now)
      addHistory(target, 'edit', `添加搜索文件夹：${clip(basename(canonical), 80)}`, now)
    })
    let scan
    try {
      scan = await this.scanProjectFolders(project.id)
    } catch (error) {
      scan = {
        projectId: project.id, folders: [], scanned: 0, matched: 0, added: 0, skipped: 0,
        capped: false, protected: false, errors: [{ path: canonical, error: String(error?.message || error) }],
      }
    }
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, folder: canonical, added: true, project: fresh, scan }
  }

  /** Remove one folder from a project's search list. Existing file links stay. */
  async removeProjectFolder(projectId, rawPath) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const cleaned = cleanFolderInput(rawPath) || String(rawPath || '').trim()
    if (!cleaned) throw new Error('缺少要移除的文件夹路径')
    const key = folderKey(cleaned)
    const current = normalizeScanDirList(project.scanDirs, MAX_PROJECT_FOLDERS)
    const removedFolder = current.find((folder) => folderKey(folder) === key)
    if (!removedFolder) return { projectId: project.id, folder: cleaned, removed: false, project, scan: null }
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      target.scanDirs = normalizeScanDirList(target.scanDirs, MAX_PROJECT_FOLDERS)
        .filter((folder) => folderKey(folder) !== key)
      target.folderFiles = (Array.isArray(target.folderFiles) ? target.folderFiles : [])
        .filter((item) => folderKey(item && typeof item === 'object' ? item.folder : '') !== key)
      if (target.folderScan && Array.isArray(target.folderScan.folders)) {
        target.folderScan = {
          ...target.folderScan,
          folders: target.folderScan.folders.filter((folder) => folderKey(folder && folder.path) !== key),
        }
      }
      target.updatedAt = now
      addJournal(target, { source: 'manual', summary: `移除搜索文件夹：${clip(removedFolder, 160)}` }, now)
      addHistory(target, 'edit', `移除搜索文件夹：${clip(basename(removedFolder), 80)}`, now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, folder: removedFolder, removed: true, project: fresh, scan: null }
  }

  /** Assign a pending output to one stage without rewriting outputs.v1.json. */
  async assignPendingOutput(projectId, input = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const rawStage = inline(input?.stage || '')
    const rawPath = typeof input?.path === 'string' ? input.path.trim() : ''
    const rawTitle = inline(input?.title || '')
    if (!rawStage) throw new Error('缺少要归入的环节')
    if (!rawPath && !rawTitle) throw new Error('缺少要归入的文件')
    let entry = null
    try {
      const doc = JSON.parse(await readFile(join(dirname(this.store.file), 'outputs.v1.json'), 'utf8'))
      entry = (doc.projects || []).find((item) => item && (
        String(item.projectId || '') === String(project.id)
        || (item.code && String(item.code).toUpperCase() === String(project.code || '').toUpperCase())
        || (item.name && String(item.name) === String(project.name || ''))
      )) || null
    } catch { /* handled below */ }
    const rawStages = entry && Array.isArray(entry.stages) ? entry.stages : []
    const stages = outputStageLayout(project, rawStages)
      .filter((stage) => stage.name !== OUTPUT_PENDING_STAGE && stage.key !== OUTPUT_PENDING_STAGE)
    if (stages.length === 0) throw new Error('该项目的环节配置不存在')
    const target = stages.find((stage) => stage.name === rawStage || stage.key === rawStage)
    if (!target) throw new Error(`环节不存在：${rawStage}`)
    const title = rawTitle || (rawPath ? outputFamily(basename(rawPath)).name : '')
    const key = (rawPath ? outputFamily(basename(rawPath)).name : title).toLowerCase()
    if (!key) throw new Error('缺少要归入的文件')
    const now = nowOf(this)
    const assignment = { stage: target.name, title, path: rawPath, at: now }
    await this.store.mutate((draft) => {
      const targetProject = draft.projects.find((item) => item.id === project.id)
      if (!targetProject) return
      if (!targetProject.outputAssignments || typeof targetProject.outputAssignments !== 'object' || Array.isArray(targetProject.outputAssignments)) {
        targetProject.outputAssignments = {}
      }
      targetProject.outputAssignments[key] = assignment
      targetProject.updatedAt = now
      addJournal(targetProject, {
        source: 'manual',
        summary: `归入环节：${clip(title || basename(rawPath), 120)} → ${target.name}`,
      }, now)
      addHistory(targetProject, 'edit', `待归入文件归入环节：${clip(title || basename(rawPath), 80)} → ${target.name}`, now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, key, title, path: rawPath, stage: target.name, assignment, project: fresh }
  }

  /**
   * Remove a pending or already-filed output and remember its family so later
   * folder scans, reviews and exporter snapshots never bring it back. Manual
   * outputs.v1.json files are never rewritten.
   */
  async ignoreOutput(projectId, input = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const rawPath = typeof input?.path === 'string' ? input.path.trim() : ''
    const rawTitle = inline(input?.title || '')
    if (!rawPath && !rawTitle) throw new Error('缺少要移除的文件')
    const title = rawTitle || (rawPath ? outputFamily(basename(rawPath)).name : '')
    const family = rawPath ? outputFamily(basename(rawPath)).name : title
    const keys = [...new Set([title.toLowerCase(), family.toLowerCase()].filter(Boolean))]
    if (keys.length === 0) throw new Error('缺少要移除的文件')
    const keySet = new Set(keys)
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      if (!target.ignoredOutputs || typeof target.ignoredOutputs !== 'object' || Array.isArray(target.ignoredOutputs)) {
        target.ignoredOutputs = {}
      }
      const record = {
        title: title || family,
        familyKey: family.toLowerCase(),
        path: rawPath,
        at: now,
      }
      for (const key of keys) target.ignoredOutputs[key] = record
      if (Array.isArray(target.folderFiles)) {
        target.folderFiles = target.folderFiles.filter((item) => {
          const file = item && typeof item === 'object' ? item.path : item
          if (!file) return true
          const name = outputFamily(basename(String(file))).name.toLowerCase()
          return !keySet.has(name) && !keySet.has(basename(String(file)).toLowerCase())
        })
      }
      if (target.outputAssignments && typeof target.outputAssignments === 'object' && !Array.isArray(target.outputAssignments)) {
        for (const key of Object.keys(target.outputAssignments)) {
          const assignment = target.outputAssignments[key]
          const assignedTitle = assignment && typeof assignment === 'object'
            ? String(assignment.title || '').toLowerCase()
            : ''
          if (keySet.has(String(key).toLowerCase()) || (assignedTitle && keySet.has(assignedTitle))) {
            delete target.outputAssignments[key]
          }
        }
      }
      target.updatedAt = now
      addJournal(target, {
        source: 'manual',
        summary: `移除并忽略产出：${clip(title || family, 120)}（后续搜索不再收入）`,
      }, now)
      addHistory(target, 'edit', `移除产出并忽略：${clip(title || family, 80)}`, now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, title: title || family, keys, project: fresh }
  }

  /** Rename an existing output stage in state only (manual outputs.v1.json untouched). */
  async renameOutputStage(projectId, input = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const rawKey = String(input?.key ?? input?.stage ?? '').trim()
    if (!rawKey) throw new Error('缺少要重命名的环节')
    const name = normalizeOutputStageName(input?.name)
    const entry = await loadProjectOutputEntry(this.store, project)
    const rawStages = entry && Array.isArray(entry.stages) ? entry.stages : []
    const layout = orderedOutputStageLayout(project, rawStages)
    const stage = layout.find((item) => item.key === rawKey) || layout.find((item) => item.name === rawKey)
    if (!stage) throw new Error(`环节不存在：${rawKey}`)
    if (stage.name === name) {
      return { projectId: project.id, stageKey: stage.key, name, unchanged: true, project }
    }
    if (layout.some((item) => item.key !== stage.key && item.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`环节已存在：${name}`)
    }
    const isAdded = outputAddedStagesOf(project).some((item) => item.id === stage.key)
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      if (isAdded) {
        target.outputAddedStages = outputAddedStagesOf(target).map((item) => (
          item.id === stage.key ? { ...item, name } : item
        ))
      } else {
        const renames = outputStageRenamesOf(target)
        if (name === stage.key) delete renames[stage.key]
        else renames[stage.key] = name
        target.outputStageRenames = renames
      }
      if (target.outputAssignments && typeof target.outputAssignments === 'object' && !Array.isArray(target.outputAssignments)) {
        for (const assignment of Object.values(target.outputAssignments)) {
          if (!assignment || typeof assignment !== 'object') continue
          if (String(assignment.stage || '') === stage.name || String(assignment.stage || '') === stage.key) {
            assignment.stage = name
          }
        }
      }
      target.updatedAt = now
      addJournal(target, {
        source: 'manual',
        summary: `重命名环节：${clip(stage.name, 80)} → ${clip(name, 80)}`,
      }, now)
      addHistory(target, 'edit', `重命名环节：${clip(stage.name, 80)} → ${clip(name, 80)}`, now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, stageKey: stage.key, name, from: stage.name, project: fresh }
  }

  /** Delete an output stage in state only; hidden base stages surface their items as pending. */
  async deleteOutputStage(projectId, input = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const rawKey = String(input?.key ?? input?.stage ?? '').trim()
    if (!rawKey) throw new Error('缺少要删除的环节')
    const entry = await loadProjectOutputEntry(this.store, project)
    const rawStages = entry && Array.isArray(entry.stages) ? entry.stages : []
    const layout = outputStageLayout(project, rawStages)
    const stage = layout.find((item) => item.key === rawKey) || layout.find((item) => item.name === rawKey)
    if (!stage) throw new Error(`环节不存在：${rawKey}`)
    const isAdded = outputAddedStagesOf(project).some((item) => item.id === stage.key)
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      if (isAdded) {
        target.outputAddedStages = outputAddedStagesOf(target).filter((item) => item.id !== stage.key)
        target.outputStageOrder = outputStageOrderOf(target).filter((key) => key !== stage.key)
      } else {
        const hidden = outputHiddenStagesOf(target)
        if (!hidden.includes(stage.key)) hidden.push(stage.key)
        target.outputHiddenStages = hidden
        const renames = outputStageRenamesOf(target)
        delete renames[stage.key]
        target.outputStageRenames = renames
      }
      if (target.outputAssignments && typeof target.outputAssignments === 'object' && !Array.isArray(target.outputAssignments)) {
        for (const [key, assignment] of Object.entries(target.outputAssignments)) {
          const assignedStage = assignment && typeof assignment === 'object' ? assignment.stage : assignment
          if (String(assignedStage || '') === stage.name || String(assignedStage || '') === stage.key) {
            delete target.outputAssignments[key]
          }
        }
      }
      target.updatedAt = now
      addJournal(target, { source: 'manual', summary: `删除环节：${clip(stage.name, 120)}` }, now)
      addHistory(target, 'edit', `删除环节：${clip(stage.name, 80)}`, now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, stageKey: stage.key, name: stage.name, project: fresh }
  }

  /** Add a new empty stage (or restore a previously deleted base stage with the same name). */
  async addOutputStage(projectId, input = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const name = normalizeOutputStageName(input?.name)
    const entry = await loadProjectOutputEntry(this.store, project)
    const rawStages = entry && Array.isArray(entry.stages) ? entry.stages : []
    const layout = outputStageLayout(project, rawStages)
    if (layout.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`环节已存在：${name}`)
    }
    const hiddenRestore = outputHiddenStagesOf(project).find((key) => key.toLowerCase() === name.toLowerCase()) || ''
    const baseOrderKeys = layout.map((stage) => stage.key)
    const now = nowOf(this)
    let stageKey = ''
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      if (hiddenRestore) {
        target.outputHiddenStages = outputHiddenStagesOf(target).filter((key) => key !== hiddenRestore)
        const renames = outputStageRenamesOf(target)
        delete renames[hiddenRestore]
        target.outputStageRenames = renames
        stageKey = hiddenRestore
        const order = outputStageOrderOf(target)
        if (order.length > 0 && !order.includes(stageKey)) {
          target.outputStageOrder = [...baseOrderKeys, stageKey]
        }
      } else {
        const added = outputAddedStagesOf(target)
        stageKey = `stage-${randomUUID().slice(0, 8)}`
        added.push({ id: stageKey, name, at: now })
        target.outputAddedStages = added
        target.outputStageOrder = [...baseOrderKeys, stageKey]
      }
      target.updatedAt = now
      addJournal(target, {
        source: 'manual',
        summary: hiddenRestore ? `恢复环节：${clip(name, 120)}` : `添加环节：${clip(name, 120)}`,
      }, now)
      addHistory(target, 'edit', hiddenRestore ? `恢复环节：${clip(name, 80)}` : `添加环节：${clip(name, 80)}`, now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return {
      projectId: project.id,
      stageKey,
      name,
      restored: Boolean(hiddenRestore),
      stage: { key: stageKey, name },
      project: fresh,
    }
  }

  /** Reorder output stages in state (both stage outputs and mind map follow the same order). */
  async reorderOutputStages(projectId, input = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId || item.code === projectId)
    if (!project) throw new Error('项目不存在')
    const rawKeys = Array.isArray(input?.keys) ? input.keys : []
    const entry = await loadProjectOutputEntry(this.store, project)
    const rawStages = entry && Array.isArray(entry.stages) ? entry.stages : []
    const layout = outputStageLayout(project, rawStages)
    const known = new Map(layout.map((stage) => [stage.key, stage]))
    const ordered = []
    for (const raw of rawKeys) {
      const key = String(raw || '').trim()
      if (key && known.has(key) && !ordered.includes(key)) ordered.push(key)
    }
    if (ordered.length === 0) throw new Error('缺少可排序的环节')
    for (const stage of layout) {
      if (!ordered.includes(stage.key)) ordered.push(stage.key)
    }
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === project.id)
      if (!target) return
      target.outputStageOrder = ordered
      target.updatedAt = now
      addHistory(target, 'edit', '调整环节顺序', now)
    })
    invalidateHubCache()
    const fresh = this.store.state.projects.find((item) => item.id === project.id)
    return { projectId: project.id, keys: ordered, project: fresh }
  }

  async registerCandidate(candidateId, options = {}) {
    await this.init()
    const now = nowOf(this)
    const autoUpdate = options.autoUpdate !== false
    let projectId = null
    let newlyRegistered = false
    await this.store.mutate((draft) => {
      const existingDecision = draft.decisions[candidateId]
      if (existingDecision?.status === 'registered' && existingDecision.projectId) {
        projectId = existingDecision.projectId
        return
      }
      let candidate = draft.candidates.find((item) => item.id === candidateId)
      if (!candidate) {
        // Candidate ids are deterministic; rebuild is unnecessary here. This
        // path only handles a stale dialog that raced with another decision.
        throw new Error('该候选已更新或处理，请刷新后重试')
      }
      if (options.name && inline(options.name)) candidate = { ...candidate, name: inline(options.name).slice(0, 120) }
      const project = createDefaultProject({
        name: candidate.name,
        code: allocateCode(draft, candidate.suggestedCode),
        type: candidate.kind,
        stage: candidate.stage || 'p0',
        summary: candidate.summary || '',
        now,
      })
      applyProjectPatch(project, {
        autoUpdate,
        intent: { origin: candidate.summary || '' },
        conversations: (candidate.sessions || []).map((session) => ({
          sessionId: session.sessionId,
          title: session.title,
          role: session.role,
          addedAt: now,
          archived: Boolean(draft.sessions[session.sessionId]?.archived),
        })),
      }, {
        now,
        recordHistory: false,
        sessionLookup: (sessionId) => draft.sessions[sessionId],
      })
      project.autoUpdate = autoUpdate
      project.stage = candidate.stage || project.stage
      project.statusSummary = '已从对话自检登记，等待第一次近况整理。'
      project.reviewFromAt = now
      project.lastReviewedAt = null
      project.createdAt = now
      project.updatedAt = now
      project.journal = []
      project.history = []
      addJournal(project, {
        source: 'registration',
        summary: '从对话自检登记为项目',
        details: [
          `关联 ${candidate.sessions?.length || 0} 个对话`,
          autoUpdate ? '已开启自动内容更新，后续整理会写入项目档案' : '未开启自动内容更新，可随时在详情中打开',
        ],
      }, now)
      addHistory(project, 'created', '由对话自检登记为项目', now)
      draft.projects.push(project)
      draft.decisions[candidate.id] = { status: 'registered', at: now, projectId: project.id }
      draft.candidates = draft.candidates.filter((item) => item.id !== candidate.id)
      projectId = project.id
      newlyRegistered = true
    })
    let productionSummary = { added: 0, updated: 0 }
    if (newlyRegistered) {
      try {
        productionSummary = await this.discoverProductionsForProject(projectId, { full: true })
      } catch {
        productionSummary = { added: 0, updated: 0 }
      }
    }
    return {
      projectId,
      productionAdded: productionSummary.added,
      productionUpdated: productionSummary.updated,
    }
  }

  async dismissCandidate(candidateId) {
    await this.init()
    const now = nowOf(this)
    await this.store.mutate((draft) => {
      const candidate = draft.candidates.find((item) => item.id === candidateId)
      if (!candidate) return
      draft.decisions[candidateId] = {
        status: 'dismissed',
        at: now,
        signature: candidate.signature || candidateSignature(candidate),
      }
      draft.candidates = draft.candidates.filter((item) => item.id !== candidateId)
    })
    return { ok: true }
  }

  async #observeExtracted(sessionId) {
    if (!this.sessionQuery || typeof this.sessionQuery.observeSession !== 'function') {
      throw new Error('会话读取服务不可用')
    }
    const observation = await this.sessionQuery.observeSession(sessionId, { projectionMode: 'none' })
    try {
      return {
        ...extractSession(observation.events || []),
        revision: observation.revision,
        cwd: typeof observation.header?.cwd === 'string' ? observation.header.cwd : '',
      }
    } finally {
      try { disposeObservation(observation) } catch { /* best effort */ }
    }
  }

  #mergeProductionsInPlace(project, detected, now) {
    let added = 0
    let updated = 0
    if (!Array.isArray(project.productions)) project.productions = []
    const productionKey = (item) => normalizedKey(`${item.type}|${item.title}|${String(item.artifactPath || '').replaceAll('\\', '/')}`)
    for (const found of detected) {
      // Forked conversations often repeat the same history verbatim. Dedupe a
      // content work by type + title + artifact, not by source session.
      const key = productionKey(found)
      const existing = project.productions.find((item) => productionKey(item) === key)
      if (existing) {
        // Only plugin-owned auto entries may be refreshed. A manually curated
        // content work with the same title/path always wins.
        if (existing.origin !== 'auto') continue
        let touched = false
        if (found.version && found.version !== existing.version) {
          if (!Array.isArray(existing.versions)) existing.versions = []
          if (!existing.versions.some((version) => version.version === found.version)) {
            existing.versions.push({
              id: uid('prv'),
              version: found.version,
              at: found.sourceTime || now,
              stage: found.stage,
              notes: `从对话自动发现 ${found.version}`,
              artifactPath: found.artifactPath || '',
              sourceMessageSeq: found.sourceMessageSeq ?? null,
            })
          }
          existing.version = found.version
          touched = true
        }
        if (found.stage && found.stage !== existing.stage) {
          existing.stage = found.stage
          touched = true
        }
        if (found.notes && !existing.notes) {
          existing.notes = found.notes
          touched = true
        }
        if (touched) {
          existing.updatedAt = now
          updated += 1
        }
        continue
      }
      project.productions.push({
        id: uid('prd'),
        title: found.title || '未命名内容作品',
        type: found.type || 'other',
        workflow: found.workflow || 'dsh',
        version: normalizeVersion(found.version, 'v0.1'),
        stage: found.stage || 'text_editing',
        sourceSessionId: found.sourceSessionId || '',
        sourceSessionTitle: found.sourceSessionTitle || '',
        sourceMessageSeq: found.sourceMessageSeq ?? null,
        sourceTime: found.sourceTime || now,
        artifactPath: found.artifactPath || '',
        notes: found.notes || '',
        origin: 'auto',
        versions: [{
          id: uid('prv'),
          version: normalizeVersion(found.version, 'v0.1'),
          at: found.sourceTime || now,
          stage: found.stage || 'text_editing',
          notes: '从 DSH 对话产物自动归档',
          artifactPath: found.artifactPath || '',
          sourceMessageSeq: found.sourceMessageSeq ?? null,
        }],
        createdAt: found.sourceTime || now,
        updatedAt: now,
      })
      added += 1
    }
    if (added > 0 && project.publishingStage === 'not_started') {
      project.publishingStage = detected.some((item) => item.stage === 'ready_to_publish') ? 'ready_to_publish' : 'text_editing'
    }
    return { added, updated }
  }

  async #mergeDetectedProductions(projectId, detected, options = {}) {
    if (!Array.isArray(detected) || detected.length === 0) return { added: 0, updated: 0 }
    const now = options.now ?? nowOf(this)
    let summary = { added: 0, updated: 0 }
    await this.store.mutate((draft) => {
      const project = draft.projects.find((item) => item.id === projectId)
      if (!project) return
      summary = this.#mergeProductionsInPlace(project, detected, now)
      if (summary.added > 0 || summary.updated > 0) {
        project.updatedAt = now
        if (options.announce !== false) {
          const labels = [...new Set(detected.map((item) => item.title))].slice(0, 4).join('、')
          addJournal(project, {
            source: 'auto-discovery',
            summary: `从 DSH 对话中归档内容作品${summary.added ? ` ${summary.added} 个新增` : ''}${summary.updated ? ` ${summary.updated} 个版本更新` : ''}`,
            details: [clip(labels, 240)],
          }, now)
          addHistory(project, 'production', `自动归档内容作品：${labels}`, now)
        }
      }
    })
    return summary
  }

  async discoverProductionsForProject(projectId, options = {}) {
    await this.init()
    const project = this.store.state.projects.find((item) => item.id === projectId)
    if (!project) throw new Error('项目不存在')
    const cutoff = options.full ? 0 : (Number(options.cutoff) || 0)
    const detected = []
    for (const conv of project.conversations || []) {
      try {
        const extracted = await this.#observeExtracted(conv.sessionId)
        const messages = (extracted.messages || []).filter((message) => !cutoff || Number(message.time) > cutoff)
        detected.push(...detectProductionsFromMessages(conv.sessionId, extracted.title || conv.title, messages))
      } catch {
        // A single unavailable conversation does not block the rest.
      }
    }
    const summary = await this.#mergeDetectedProductions(projectId, detected, { now: nowOf(this) })
    return summary
  }

  /**
   * Merge auto-detected engineering deliverables into the fields that own
   * them: releases, publications and assets. Content productions are merged
   * separately by the existing production detector. Manual records always win;
   * auto-capture records are idempotent and carry their conversation source.
   */
  #mergeDeliverablesInPlace(project, detected = {}, options = {}) {
    const now = options.now ?? nowOf(this)
    const timezone = options.timezone || 'Asia/Shanghai'
    const sessions = options.sessions || {}
    const sessionCwds = options.sessionCwds || new Map()
    let releasesAdded = 0
    let releasesUpdated = 0
    let publicationsAdded = 0
    let publicationsUpdated = 0
    let assetsAdded = 0
    let assetsUpdated = 0
    if (!Array.isArray(project.releases)) project.releases = []
    if (!Array.isArray(project.publications)) project.publications = []
    if (!Array.isArray(project.assets)) project.assets = []

    for (const raw of detected.releases || []) {
      const version = normalizeVersion(raw.version, '')
      if (!version) continue
      const existing = project.releases.find((item) => normalizeVersion(item.version, '') === version)
      if (existing) {
        if (existing.origin !== 'auto-capture') continue
        let touched = false
        if (!existing.link && raw.link) { existing.link = raw.link; touched = true }
        if (!existing.notes && raw.notes) { existing.notes = raw.notes; touched = true }
        if (!existing.evidence && raw.evidence) { existing.evidence = raw.evidence; touched = true }
        if (touched) { existing.updatedAt = now; releasesUpdated += 1 }
        continue
      }
      project.releases.push({
        id: uid('rel'),
        version,
        name: clip(raw.name || `${version} release`, 100),
        status: raw.status || 'released',
        devStage: project.stage === 'maintenance' ? 'maintenance' : 'released',
        publishStage: 'published',
        notes: clip(raw.notes || '', 3000),
        link: raw.link || '',
        date: formatLocal(Number(raw.sourceTime) || now, timezone).slice(0, 10),
        origin: 'auto-capture',
        sourceSessionId: raw.sourceSessionId || '',
        sourceSessionTitle: raw.sourceSessionTitle || '',
        sourceMessageSeq: raw.sourceMessageSeq ?? null,
        evidence: clip(raw.evidence || '', 1200),
        createdAt: now,
        updatedAt: now,
      })
      releasesAdded += 1
    }

    const publicationKeys = new Set()
    for (const item of project.publications || []) {
      if (!item) continue
      const key = `${String(item.platform || '').toLowerCase()}|${String(item.url || '').trim().toLowerCase()}`
      if (item.url) publicationKeys.add(key)
      if (item.platform && item.title) publicationKeys.add(`title|${String(item.platform).toLowerCase()}|${normalizedKey(item.title)}`)
    }
    for (const raw of detected.publications || []) {
      const platform = String(raw.platform || 'other').toLowerCase()
      const url = String(raw.url || '').trim()
      if (!url) continue
      const key = `${platform}|${url.toLowerCase()}`
      const titleKey = `title|${platform}|${normalizedKey(raw.title || '')}`
      if (publicationKeys.has(key) || publicationKeys.has(titleKey)) continue
      project.publications.push({
        id: uid('pub'),
        platform,
        title: clip(raw.title || '未命名发布', 180),
        contentType: raw.contentType || 'repo',
        status: raw.status || 'published',
        url,
        publishedAt: formatLocal(Number(raw.sourceTime) || now, timezone).slice(0, 10),
        account: clip(raw.account || '', 100),
        productionId: '',
        notes: clip(raw.notes || '', 2000),
        origin: 'auto-capture',
        sourceSessionId: raw.sourceSessionId || '',
        sourceSessionTitle: raw.sourceSessionTitle || '',
        sourceMessageSeq: raw.sourceMessageSeq ?? null,
        evidence: clip(raw.evidence || '', 1200),
        createdAt: now,
        updatedAt: now,
      })
      publicationKeys.add(key)
      if (raw.title) publicationKeys.add(titleKey)
      publicationsAdded += 1
    }

    const assetKeys = new Set()
    for (const item of project.assets || []) {
      if (!item) continue
      if (item.url) assetKeys.add(`url|${String(item.url).trim().toLowerCase()}`)
      if (item.path) assetKeys.add(`path|${String(item.path).replaceAll('\\', '/').toLowerCase()}`)
    }
    for (const raw of detected.assets || []) {
      let url = String(raw.url || '').trim()
      let localPath = String(raw.path || '').trim()
      if (localPath) {
        const cwd = sessions[raw.sourceSessionId]?.cwd || sessionCwds.get(raw.sourceSessionId) || ''
        if (!isAbsoluteLocalPath(localPath)) {
          if (!cwd) continue
          localPath = resolvePath(cwd, localPath)
        }
        if (!existsSync(localPath)) continue
      }
      const key = url ? `url|${url.toLowerCase()}` : `path|${localPath.replaceAll('\\', '/').toLowerCase()}`
      if (assetKeys.has(key)) continue
      project.assets.push({
        id: uid('ast'),
        label: clip(raw.label || (localPath ? localPath.split(/[\\/]/).pop() : url), 160),
        kind: raw.kind || (url ? 'link' : 'file'),
        url,
        path: localPath,
        notes: clip(raw.notes || '', 1200),
        origin: 'auto-capture',
        sourceSessionId: raw.sourceSessionId || '',
        sourceSessionTitle: raw.sourceSessionTitle || '',
        sourceMessageSeq: raw.sourceMessageSeq ?? null,
        evidence: clip(raw.evidence || '', 1200),
        createdAt: now,
      })
      assetKeys.add(key)
      assetsAdded += 1
    }

    const detectedPublished = (detected.releases || []).length + (detected.publications || []).length > 0
    if (detectedPublished) {
      const earlyStages = new Set(['not_started', 'text_editing', 'github_updated', 'grokbot_workflow', 'ready_to_publish'])
      if (earlyStages.has(project.publishingStage)) project.publishingStage = 'published'
      let highest = normalizeVersion(project.currentVersion, 'v0.1.0') || 'v0.1.0'
      for (const raw of detected.releases || []) {
        const version = normalizeVersion(raw.version, '')
        if (version && compareVersions(version, highest) > 0) highest = version
      }
      if (highest !== project.currentVersion) project.currentVersion = highest
    }

    return {
      releasesAdded,
      releasesUpdated,
      publicationsAdded,
      publicationsUpdated,
      assetsAdded,
      assetsUpdated,
    }
  }

  /**
   * Deterministic auto-discovery for one project. It merges both content
   * productions and engineering deliverables, advancing a separate
   * per-conversation cursor so event-driven scans only read new messages.
   * It never calls an LLM and never modifies existing manual records.
   */
  async autoDiscoverProject(projectId, options = {}) {
    await this.init()
    const full = options.full === true
    const state = this.store.state
    if (!full && (state.settings?.enabled === false || state.settings?.autoCapture === false)) {
      return { projectId, added: 0, updated: 0, ...emptyDiscoverySummary() }
    }
    const project = state.projects.find((item) => item.id === projectId)
    if (!project) throw new Error('项目不存在')

    const detectedContent = []
    const detectedDeliverables = { releases: [], publications: [], assets: [] }
    const cursors = new Map()
    const sessionCwds = new Map()
    for (const conv of project.conversations || []) {
      try {
        const extracted = await this.#observeExtracted(conv.sessionId)
        if (extracted.cwd) sessionCwds.set(conv.sessionId, extracted.cwd)
        const messages = extracted.messages || []
        const maxSeq = messages.reduce((max, message) => Math.max(max, Number(message.seq) || 0), 0)
        const cursor = full ? 0 : Math.max(0, Number(conv.autoDiscoveryThrough) || 0)
        const fresh = cursor > 0 ? messages.filter((message) => Number(message.seq) > cursor) : messages
        if (fresh.length > 0) {
          const title = extracted.title || conv.title || '未命名对话'
          detectedContent.push(...detectProductionsFromMessages(conv.sessionId, title, fresh))
          const found = detectDeliverablesFromMessages(conv.sessionId, title, fresh)
          detectedDeliverables.releases.push(...found.releases)
          detectedDeliverables.publications.push(...found.publications)
          detectedDeliverables.assets.push(...found.assets)
        }
        if (maxSeq > cursor || (!Number.isFinite(Number(conv.autoDiscoveryThrough)) && messages.length === 0)) {
          cursors.set(conv.sessionId, maxSeq)
        }
      } catch {
        // One unavailable conversation must not block the others or advance its cursor.
      }
    }

    const now = nowOf(this)
    const summary = emptyDiscoverySummary()
    const sourceTitles = [...new Set((project.conversations || [])
      .filter((conv) => cursors.has(conv.sessionId))
      .map((conv) => conv.title || '未命名对话'))]
    await this.store.mutate((draft) => {
      const target = draft.projects.find((item) => item.id === projectId)
      if (!target) return
      const content = this.#mergeProductionsInPlace(target, detectedContent, now)
      const delivery = this.#mergeDeliverablesInPlace(target, detectedDeliverables, {
        now,
        timezone: draft.settings?.timezone || 'Asia/Shanghai',
        sessions: draft.sessions || state.sessions || {},
        sessionCwds,
      })
      let cursorChanged = false
      for (const [sessionId, maxSeq] of cursors) {
        const conv = (target.conversations || []).find((item) => item.sessionId === sessionId)
        if (!conv) continue
        const previous = Number(conv.autoDiscoveryThrough)
        if (!Number.isFinite(previous) || maxSeq > previous) {
          conv.autoDiscoveryThrough = maxSeq
          cursorChanged = true
        }
      }
      const addedTotal = content.added + delivery.releasesAdded + delivery.publicationsAdded + delivery.assetsAdded
      const updatedTotal = content.updated + delivery.releasesUpdated + delivery.publicationsUpdated + delivery.assetsUpdated
      if (addedTotal > 0 || updatedTotal > 0) {
        target.updatedAt = now
        const parts = []
        if (delivery.releasesAdded) parts.push(`新增 ${delivery.releasesAdded} 个版本`)
        if (delivery.publicationsAdded) parts.push(`新增 ${delivery.publicationsAdded} 条发布记录`)
        if (delivery.assetsAdded) parts.push(`新增 ${delivery.assetsAdded} 条资料素材`)
        if (content.added) parts.push(`归档 ${content.added} 个内容作品`)
        if (updatedTotal) parts.push(`更新 ${updatedTotal} 项`)
        const summaryText = `自动归档交付物：${parts.join('、')}`
        addJournal(target, {
          source: 'auto-discovery',
          summary: clip(summaryText, 500),
          details: sourceTitles.slice(0, 4).map((title) => clip(title, 120)),
        }, now)
        addHistory(target, delivery.releasesAdded || delivery.publicationsAdded ? 'release' : (content.added ? 'production' : 'edit'), clip(summaryText, 220), now)
      }
      Object.assign(summary, {
        contentAdded: content.added,
        contentUpdated: content.updated,
        ...delivery,
        cursorChanged,
      })
    })
    return {
      projectId,
      added: summary.contentAdded,
      updated: summary.contentUpdated,
      ...summary,
      deliverablesAdded: summary.releasesAdded + summary.publicationsAdded + summary.assetsAdded,
    }
  }

  async autoDiscoverSession(sessionId) {
    await this.init()
    const state = this.store.state
    if (!sessionId || state.settings?.enabled === false || state.settings?.autoCapture === false) return { projects: [] }
    const targets = (state.projects || []).filter((project) => project.status === 'active'
      && (project.conversations || []).some((conv) => conv && conv.sessionId === sessionId))
    const projects = []
    for (const project of targets) {
      try {
        projects.push(await this.autoDiscoverProject(project.id, { full: false }))
      } catch { /* auto-discovery is best-effort */ }
    }
    return { projects }
  }

  /**
   * Maintenance for detector upgrades: drop only auto-discovered productions
   * (manual works survive), drop their auto-discovery journal lines, then
   * re-run the current, stricter DSH-only detector over linked conversations.
   */
  async rebuildAutoProductions(options = {}) {
    await this.init()
    const now = nowOf(this)
    const requested = Array.isArray(options.projectIds) && options.projectIds.length
      ? new Set(options.projectIds.map(String))
      : null
    const targets = this.store.state.projects.filter((project) => !requested || requested.has(project.id))
    const summary = []
    for (const target of targets) {
      let removed = 0
      await this.store.mutate((draft) => {
        const project = draft.projects.find((item) => item.id === target.id)
        if (!project) return
        const hadAuto = (project.productions || []).some((item) => item.origin === 'auto')
        const kept = (project.productions || []).filter((item) => item.origin !== 'auto')
        removed = (project.productions || []).length - kept.length
        if (removed === 0) return
        project.productions = kept
        project.publications = (project.publications || []).map((pub) => {
          if (pub.productionId && !kept.some((item) => item.id === pub.productionId)) return { ...pub, productionId: '' }
          return pub
        })
        project.journal = (project.journal || []).filter((entry) => !(entry.source === 'auto-discovery' && /^从 DSH 对话中归档内容作品/u.test(entry.summary || '')))
        project.history = (project.history || []).filter((entry) => !(entry.kind === 'production' && /^自动归档内容作品/u.test(entry.summary || '')))
        if (kept.length === 0 && (project.publications || []).length === 0 && project.publishingStage !== 'not_started') {
          // The old auto-discovery advanced this stage on registration; restore the neutral starting point.
          project.publishingStage = 'not_started'
        }
        project.updatedAt = now
        addHistory(project, 'maintenance', `重建自动归档：移除 ${removed} 条旧规则误归档的内容作品`, now)
      })
      const discovered = removed > 0 ? await this.discoverProductionsForProject(target.id, { full: true }) : { added: 0, updated: 0 }
      const after = this.store.state.projects.find((item) => item.id === target.id)
      summary.push({ projectId: target.id, name: target.name, removed, added: discovered.added, updated: discovered.updated, remaining: after?.productions?.length || 0 })
    }
    return { projects: summary }
  }

  async #loadDeltaForProject(project) {
    const baseCutoff = Math.max(
      Number(project.reviewFromAt) || 0,
      Number(project.createdAt) || 0,
    )
    const sources = []
    const warnings = []
    for (const conv of project.conversations || []) {
      // Progress is tracked per conversation: a log that failed to read keeps
      // its previous cutoff so its unseen messages are never skipped. Newly
      // linked conversations have no reviewedThrough yet (baseline 0).
      const reviewedThrough = Number(conv.reviewedThrough) || 0
      const historical = conv.historical === true || conv.label === '自检自动关联'
      const neverReviewed = reviewedThrough === 0
      // Historical conversations attached to a newly created project predate
      // the project creation/addedAt timestamps. Their first review must read
      // from the beginning; after it completes reviewedThrough advances to now.
      const cutoff = historical && neverReviewed
        ? 0
        : Math.max(baseCutoff, Number(conv.addedAt) || 0, reviewedThrough)
      try {
        const extracted = await this.#observeExtracted(conv.sessionId)
        const messages = (extracted.messages || []).filter((message) => Number(message.time) > cutoff)
        sources.push({
          id: conv.sessionId,
          title: extracted.title || conv.title || '未命名对话',
          messages,
          revision: extracted.revision,
        })
      } catch (error) {
        warnings.push(`读取对话「${conv.title || conv.sessionId}」失败：${clip(error?.message || '未知错误', 90)}`)
      }
    }
    return { sources, warnings }
  }

  #markConversationsReviewed(project, sources, now) {
    const ids = new Set((sources || []).map((source) => source.id))
    for (const conv of project.conversations || []) {
      if (conv && ids.has(conv.sessionId)) conv.reviewedThrough = now
    }
  }

  runReview(options = {}) {
    if (this.reviewPromise) return this.reviewPromise
    this.reviewPromise = this.#runReview(options).finally(() => {
      this.reviewPromise = null
      this.reviewRunning = false
      this.reviewStartedAt = null
    })
    return this.reviewPromise
  }

  async #runReview(options) {
    await this.init()
    this.reviewRunning = true
    this.reviewStartedAt = nowOf(this)
    const now = nowOf(this)
    const trigger = options.trigger === 'scheduled' ? 'scheduled' : 'manual'
    const projectIds = Array.isArray(options.projectIds) ? [...new Set(options.projectIds.map(String))] : null
    const allForGlobal = projectIds === null
    const state = this.store.state
    const targets = allForGlobal
      ? state.projects.filter((project) => project.status === 'active' && project.autoUpdate)
      : state.projects.filter((project) => projectIds.includes(project.id))
    const items = []
    const reportWarnings = []
    const modes = new Set()

    for (const target of targets) {
      try {
        // Taxonomy or correction edits in outputs.v1.json take effect on the
        // next review even when there are no new conversation messages.
        try { await this.refreshAutoOutputs(target.id) } catch { /* best effort */ }
        const { sources, warnings } = await this.#loadDeltaForProject(target)
        const messageCount = sources.reduce((sum, source) => sum + source.messages.length, 0)
        const activeSources = sources.filter((source) => source.messages.length > 0)
        if (activeSources.length > 0) {
          try {
            const terms = topicTerms([
              target.name,
              ...activeSources.map((source) => source.title || ''),
            ].join(' '))
            const anchorTerms = new Set([...terms].filter((term) => term.length >= 3 || /^[a-z]/.test(term)))
            // Manually linked seed conversations are trusted sources: collect
            // every explicit file link they delivered, without requiring the
            // file name to repeat the project name or conversation title.
            const manualSourceIds = new Set((target.conversations || [])
              .filter((conv) => conv && conv.sessionId
                && !isProjectDedicatedConversation(conv)
                && String(conv.label || '') !== '自检自动关联')
              .map((conv) => String(conv.sessionId)))
            const files = collectOutputFiles(activeSources, this.store.state.sessions, anchorTerms, {
              skipAnchorSessionIds: manualSourceIds,
            })
            if (files.length > 0) await this.#appendAutoOutputs(target, files)
          } catch { /* output capture is best-effort and never blocks review */ }
        }
        let outputVerification = { attempted: 0, accepted: 0, warnings: [] }
        try {
          outputVerification = await this.#verifyOutputsWithModel(target, {
            useModel: options.useModel !== false,
            classifyWithModel: options.classifyWithModel,
          }) || outputVerification
          const verification = outputVerification
          if (verification?.warnings?.length) {
            for (const warning of verification.warnings) {
              reportWarnings.push(`「${target.name}」自动产出阶段分类：${warning}`)
            }
          }
        } catch (error) {
          reportWarnings.push(`「${target.name}」自动产出阶段分类复核失败：${clip(error?.message || '未知错误', 100)}`)
        }
        reportWarnings.push(...warnings)
        if (isEmptyDelta(sources)) {
          if (sources.length === 0 && warnings.length > 0) {
            // Every linked conversation failed to read. Never advance progress:
            // marking it reviewed here would permanently skip their new messages.
            items.push({
              projectId: target.id,
              projectName: target.name,
              noNewMessages: false,
              analysisMode: 'error',
              warnings,
              summary: '本次未能读取关联对话，已保留未读进度，下次整理会重试。',
              progress: [],
              changes: ['读取失败，未推进整理进度'],
              suggestedStage: null,
              sourceCount: 0,
              messageCount: 0,
              afterUpdatedAt: null,
              before: null,
            })
            modes.add('error')
            continue
          }
          let savedItem = null
          await this.store.mutate((draft) => {
            const project = draft.projects.find((item) => item.id === target.id)
            if (!project) return
            const before = structuredClone(project)
            this.#markConversationsReviewed(project, sources, now)
            project.lastReviewedAt = now
            project.updatedAt = now
            const partial = warnings.length > 0
            const outputNote = outputVerification.attempted > 0
              ? `模型复核了 ${outputVerification.attempted} 个待归类产出（接受 ${outputVerification.accepted || 0} 个）`
              : ''
            addHistory(project, 'review', partial
              ? '整理近况：部分对话读取失败，已保留未读进度'
              : `整理近况：本次未发现新增对话${outputNote ? `；${outputNote}` : ''}`, now)
            savedItem = {
              projectId: project.id,
              projectName: project.name,
              noNewMessages: !partial,
              analysisMode: partial ? 'error' : 'none',
              warnings,
              summary: partial
                ? '部分对话读取失败，已按对话保留未读进度，下次整理会重试。'
                : `本次未发现新增对话${outputNote ? `；${outputNote}` : ''}`,
              progress: [],
              changes: [
                ...(partial ? ['部分对话未能读取'] : ['无新增对话']),
                ...(outputNote ? [outputNote] : []),
              ],
              suggestedStage: null,
              sourceCount: 0,
              messageCount: 0,
              afterUpdatedAt: project.updatedAt,
              before,
              afterSnapshot: structuredClone(project),
            }
          })
          if (savedItem) items.push(savedItem)
          modes.add('none')
          continue
        }

        const flatDelta = activeSources.flatMap((source) =>
          source.messages.map((message) => ({ ...message, sessionId: source.id, sessionTitle: source.title })))
        let boundedDelta = flatDelta
        if (flatDelta.length > 80) {
          // Spread the 80-message budget over every active conversation so a
          // multi-conversation first review is not dominated by the last log.
          const perSource = Math.max(1, Math.floor(80 / Math.max(1, activeSources.length)))
          // A long mixed conversation may contain months of unrelated work.
          // Prefer messages that mention the project name/tags/summary, then
          // fill the remaining slots with the most recent messages.
          const projectTerms = [...topicTerms([
            target.name,
            ...(Array.isArray(target.tags) ? target.tags : []),
            target.summary || '',
          ].join(' '))].filter((term) => term.length >= 2)
          const relevanceScore = (message) => {
            const text = String(message?.text || '').toLowerCase()
            if (!text) return 0
            let score = 0
            for (const term of projectTerms) {
              if (text.includes(term)) score += Math.min(4, term.length)
            }
            return score
          }
          const spread = activeSources.flatMap((source) => {
            const picked = new Set()
            const scored = source.messages
              .map((message, index) => ({ index, score: relevanceScore(message) }))
              .filter((item) => item.score > 0)
              .sort((a, b) => b.score - a.score || b.index - a.index)
            for (const item of scored.slice(0, perSource)) picked.add(item.index)
            for (let index = source.messages.length - 1; index >= 0 && picked.size < perSource; index -= 1) picked.add(index)
            return [...picked].sort((a, b) => a - b).map((index) => ({
              ...source.messages[index], sessionId: source.id, sessionTitle: source.title,
            }))
          })
          boundedDelta = spread.sort((a, b) => Number(a.time) - Number(b.time)).slice(-80)
        }
        let llm = null
        let selection = null
        try { llm = this.getLlm?.() } catch { llm = null }
        try { selection = this.getDefaultModel?.()?.currentSelection?.() } catch { selection = null }
        let analysis
        if (options.useModel !== false && llm && selection?.provider && selection?.model) {
          analysis = await analyzeDeltaWithModel({ llm, selection, project: target, delta: boundedDelta })
        } else {
          analysis = localDeltaAnalysis(boundedDelta)
          if (options.useModel !== false && !selection?.provider) analysis.warnings = ['当前没有可用的默认模型，使用本地摘录整理。']
        }
        if (flatDelta.length > boundedDelta.length) {
          analysis.warnings = [...(analysis.warnings || []), `新增消息较多，本次模型整理读取最近 ${boundedDelta.length} 条，其余保留在原始会话中。`]
        }
        modes.add(analysis.analysisMode)

        const detected = activeSources.flatMap((source) =>
          detectProductionsFromMessages(source.id, source.title, source.messages))

        let savedItem = null
        await this.store.mutate((draft) => {
          const project = draft.projects.find((item) => item.id === target.id)
          if (!project) return
          const before = structuredClone(project)
          const changes = []
          this.#markConversationsReviewed(project, sources, now)
          if (warnings.length > 0) changes.push('部分对话读取失败，未读进度已保留')
          if (outputVerification.attempted > 0) {
            changes.push(`模型复核了 ${outputVerification.attempted} 个待归类产出（接受 ${outputVerification.accepted || 0} 个）`)
          }
          if (analysis.currentState && analysis.currentState !== project.statusSummary) {
            project.statusSummary = analysis.currentState
            changes.push('更新项目近况')
          }
          const progress = Array.isArray(analysis.progress) ? analysis.progress.slice(0, 5) : []
          const nextActions = []
          for (const raw of analysis.nextActions || []) {
            const title = clip(String(raw || ''), 180)
            if (!title) continue
            const key = normalizedKey(title)
            if (!key || (project.nextActions || []).some((item) => normalizedKey(item.title) === key) || nextActions.some((item) => normalizedKey(item.title) === key)) continue
            nextActions.push({ id: uid('act'), title, done: false, due: '', createdAt: now, updatedAt: now })
          }
          if (nextActions.length) {
            project.nextActions = [...(project.nextActions || []), ...nextActions]
            changes.push(`新增 ${nextActions.length} 条下一步`)
          }
          const newChallenges = []
          for (const raw of analysis.challenges || []) {
            const title = clip(String(raw?.title || ''), 48)
            if (!title) continue
            const key = normalizedKey(title)
            if (!key || (project.challenges || []).some((item) => normalizedKey(item.title) === key) || newChallenges.some((item) => normalizedKey(item.title) === key)) continue
            newChallenges.push({
              id: uid('chl'),
              title,
              detail: clip(String(raw?.detail || title), 260),
              status: 'open',
              severity: ['low', 'medium', 'high'].includes(raw?.severity) ? raw.severity : 'medium',
              createdAt: now,
              updatedAt: now,
            })
          }
          if (newChallenges.length) {
            project.challenges = [...(project.challenges || []), ...newChallenges]
            changes.push(`记录 ${newChallenges.length} 个难点 / 风险`)
          }
          const versionSuggestion = analysis.versionSuggestion
          if (versionSuggestion?.version) {
            const version = normalizeVersion(versionSuggestion.version)
            if (version && !(project.releases || []).some((release) => normalizeVersion(release.version) === version)) {
              if (!Array.isArray(project.releases)) project.releases = []
              project.releases.push({
                id: uid('rel'),
                version,
                name: clip(String(versionSuggestion.name || `${version} 进展`), 100),
                status: 'in_progress',
                devStage: project.stage,
                publishStage: project.publishingStage,
                notes: clip(String(versionSuggestion.notes || analysis.currentState || ''), 3000),
                link: '',
                date: formatLocal(now, draft.settings.timezone).slice(0, 10),
                origin: 'auto-review',
                createdAt: now,
                updatedAt: now,
              })
              project.currentVersion = version
              changes.push(`登记版本 ${version}`)
            }
          }
          const prodSummary = this.#mergeProductionsInPlace(project, detected, now)
          if (prodSummary.added > 0 || prodSummary.updated > 0) {
            changes.push(
              [prodSummary.added ? `自动归档 ${prodSummary.added} 个内容作品` : '', prodSummary.updated ? `${prodSummary.updated} 个作品版本更新` : '']
                .filter(Boolean).join('，'),
            )
          }
          const journalSummary = clip(analysis.journal || analysis.currentState || progress[0] || '整理了最近对话', 800)
          addJournal(project, {
            source: trigger === 'scheduled' ? 'scheduled' : 'review',
            summary: journalSummary,
            details: [...progress, ...(detected.length ? [`已从 DSH 对话归档 ${detected.length} 个产物线索`] : [])].slice(0, 12),
          }, now)
          project.lastReviewedAt = now
          project.updatedAt = now
          const suggestedStage = analysis.stageSuggestion && analysis.stageSuggestion !== project.stage
            && DEV_STAGES.some((stage) => stage.id === analysis.stageSuggestion)
            ? analysis.stageSuggestion
            : null
          if (suggestedStage) {
            const label = DEV_STAGES.find((stage) => stage.id === suggestedStage)?.label || suggestedStage
            changes.push(`建议开发阶段调整为 ${label}（未自动修改）`)
          }
          addHistory(project, 'review', `整理近况：${clip(journalSummary, 220)}`, now)
          savedItem = {
            projectId: project.id,
            projectName: project.name,
            noNewMessages: false,
            analysisMode: analysis.analysisMode,
            warnings: [...(analysis.warnings || []), ...warnings],
            summary: journalSummary,
            progress,
            changes: changes.length ? changes : ['未发现可写入档案的新信息'],
            suggestedStage,
            sourceCount: activeSources.length,
            messageCount,
            afterUpdatedAt: project.updatedAt,
            afterSnapshot: structuredClone(project),
            before,
          }
        })
        if (savedItem) items.push(savedItem)
      } catch (error) {
        const warning = `整理「${target.name}」失败：${clip(error?.message || '未知错误', 120)}`
        reportWarnings.push(warning)
        items.push({
          projectId: target.id,
          projectName: target.name,
          noNewMessages: false,
          analysisMode: 'error',
          warnings: [warning],
          summary: '本次未能读取新增对话',
          progress: [],
          changes: [],
          suggestedStage: null,
          sourceCount: 0,
          messageCount: 0,
          afterUpdatedAt: null,
          before: null,
        })
      }
    }

    const report = {
      id: uid('rev'),
      at: now,
      trigger,
      analysisMode: [...modes].filter((mode) => mode !== 'none').join('+') || (items.length ? 'none' : 'none'),
      warnings: [...new Set(reportWarnings)],
      projectIds: items.map((item) => item.projectId),
      undoneAt: null,
      items,
    }
    await this.store.mutate((draft) => {
      if (allForGlobal) {
        draft.schedule.pendingReview = null
        draft.schedule.lastReviewAt = now
        draft.schedule.nextReviewAt = nextPeriodAfter(now, draft.settings.reviewTime, draft.settings.timezone, draft.settings.intervalDays)
      }
      draft.reviewReports = [report, ...(draft.reviewReports || [])].slice(0, 8)
    })
    return publicReviewReport(report)
  }

  async undoReview(reportId) {
    await this.init()
    const now = nowOf(this)
    let restored = 0
    let skipped = 0
    let message = ''
    await this.store.mutate((draft) => {
      const report = (draft.reviewReports || []).find((item) => item.id === reportId)
      if (!report) { message = '找不到这次整理记录'; return }
      if (report.undoneAt) { message = '这次整理已经撤销过'; return }
      for (const item of report.items || []) {
        const index = draft.projects.findIndex((project) => project.id === item.projectId)
        if (index < 0 || !item.before) { skipped += 1; continue }
        const current = draft.projects[index]
        let restoredProject = null
        if (Number(current.updatedAt) === Number(item.afterUpdatedAt)) {
          restoredProject = structuredClone(item.before)
          restoredProject.updatedAt = now
          addHistory(restoredProject, 'undo', `撤销 ${formatLocal(report.at, draft.settings.timezone) || ''} 的近况整理`, now)
        } else if (item.afterSnapshot) {
          // Deterministic auto-capture may legitimately add releases, publications,
          // assets or content works after a review. Keep those auto records and
          // still let the user undo the review when nothing else changed.
          restoredProject = this.#restoreReviewKeepingAutoCapture(item.before, item.afterSnapshot, current, now, report.at, draft.settings.timezone)
        }
        if (!restoredProject) { skipped += 1; continue }
        draft.projects[index] = restoredProject
        restored += 1
      }
      report.undoneAt = now
      message = skipped > 0 ? `已恢复 ${restored} 个项目；${skipped} 个因后续被编辑或不存在而跳过` : `已恢复 ${restored} 个项目到整理前`
    })
    return { restored, skipped, message, state: await this.getPublicState() }
  }

  #restoreReviewKeepingAutoCapture(before, afterSnapshot, current, now, reportAt, timezone) {
    const stable = (value) => JSON.stringify(value ?? null)
    const ignoredTopLevel = new Set([
      'updatedAt', 'journal', 'history',
      'productions', 'releases', 'publications', 'assets', 'conversations',
      'currentVersion', 'publishingStage',
    ])
    const keys = new Set([...Object.keys(before), ...Object.keys(afterSnapshot), ...Object.keys(current)])
    for (const key of keys) {
      if (ignoredTopLevel.has(key)) continue
      if (stable(current[key]) !== stable(afterSnapshot[key])) return null
    }
    const stripConversations = (list) => (list || []).map((conv) => {
      const { autoDiscoveryThrough, ...rest } = conv || {}
      return rest
    })
    if (stable(stripConversations(current.conversations)) !== stable(stripConversations(afterSnapshot.conversations))) return null

    const autoOrigins = new Set(['auto', 'auto-capture'])
    const changedItems = (field) => {
      const afterList = Array.isArray(afterSnapshot[field]) ? afterSnapshot[field] : []
      const currentList = Array.isArray(current[field]) ? current[field] : []
      const afterById = new Map(afterList.filter((item) => item && item.id).map((item) => [item.id, item]))
      const currentById = new Map(currentList.filter((item) => item && item.id).map((item) => [item.id, item]))
      for (const id of afterById.keys()) {
        if (!currentById.has(id)) return null
      }
      const changed = []
      for (const [id, item] of currentById) {
        const previous = afterById.get(id)
        if (!previous || stable(previous) !== stable(item)) {
          if (!autoOrigins.has(item?.origin)) return null
          changed.push(item)
        }
      }
      return changed
    }
    const productionChanges = changedItems('productions')
    const releaseChanges = changedItems('releases')
    const publicationChanges = changedItems('publications')
    const assetChanges = changedItems('assets')
    if (!productionChanges || !releaseChanges || !publicationChanges || !assetChanges) return null
    const versionChanged = stable(current.currentVersion) !== stable(afterSnapshot.currentVersion)
    const publishingChanged = stable(current.publishingStage) !== stable(afterSnapshot.publishingStage)
    if ((versionChanged || publishingChanged) && releaseChanges.length + publicationChanges.length === 0) return null

    const restored = structuredClone(before)
    const upsert = (field, items) => {
      if (!Array.isArray(restored[field])) restored[field] = []
      for (const item of items) {
        const index = restored[field].findIndex((existing) => existing && existing.id === item.id)
        if (index >= 0) restored[field][index] = structuredClone(item)
        else restored[field].push(structuredClone(item))
      }
    }
    upsert('productions', productionChanges)
    upsert('releases', releaseChanges)
    upsert('publications', publicationChanges)
    upsert('assets', assetChanges)
    const currentConversations = new Map((current.conversations || []).map((conv) => [conv.sessionId, conv]))
    restored.conversations = (restored.conversations || []).map((conv) => {
      const live = currentConversations.get(conv.sessionId)
      if (!live || !Number.isFinite(Number(live.autoDiscoveryThrough))) return conv
      return { ...conv, autoDiscoveryThrough: Number(live.autoDiscoveryThrough) }
    })
    if (versionChanged) restored.currentVersion = current.currentVersion
    if (publishingChanged) restored.publishingStage = current.publishingStage
    const preserved = productionChanges.length + releaseChanges.length + publicationChanges.length + assetChanges.length
    restored.updatedAt = now
    addHistory(restored, 'undo', `撤销 ${formatLocal(reportAt, timezone) || ''} 的近况整理（保留 ${preserved} 项自动归档记录）`, now)
    return restored
  }

  /** Roots the Host may hand to the OS opener for local document links. */
  getAllowedRoots() {
    const roots = []
    try {
      for (const workspace of this.workspaceRegistry?.list?.() || []) {
        if (workspace && typeof workspace.path === 'string' && workspace.path) roots.push(workspace.path)
      }
    } catch { /* optional */ }
    try {
      const state = this.store.state
      const sessionIds = new Set()
      for (const project of state.projects || []) {
        for (const folder of project?.scanDirs || []) {
          if (typeof folder === 'string' && folder.trim()) roots.push(folder.trim())
        }
        for (const conv of project?.conversations || []) {
          if (conv && conv.sessionId) sessionIds.add(conv.sessionId)
        }
      }
      for (const folder of state.settings?.scanDirs || []) {
        if (typeof folder === 'string' && folder.trim()) roots.push(folder.trim())
      }
      for (const sessionId of sessionIds) {
        const cwd = state.sessions?.[sessionId]?.cwd
        if (typeof cwd === 'string' && cwd) roots.push(cwd)
      }
    } catch { /* optional */ }
    return [...new Set(roots.filter((item) => typeof item === 'string' && item.trim()))]
  }

  async getPublicState() {
    await this.init()
    await this.tickSchedule()
    const state = this.store.state
    const projects = state.projects
    const active = projects.filter((project) => project.status === 'active')
    const archived = projects.filter((project) => project.status === 'archived')
    const paused = projects.filter((project) => project.status === 'paused')
    const candidates = [...(state.candidates || [])]
    const pendingProjects = active.filter((project) => project.autoUpdate)
    const reports = (state.reviewReports || []).slice(0, 5).map(publicReviewReport)
    const sessionList = Object.values(state.sessions || {})
      .map((entry) => ({
        id: entry.id,
        title: entry.title,
        cwd: entry.cwd,
        workspaceTitle: entry.workspaceTitle,
        workspaceId: entry.workspaceId,
        updatedAt: entry.updatedAt,
        messageCount: entry.messageTotal ?? entry.messageCount ?? 0,
        archived: Boolean(entry.archived),
        candidate: Boolean(entry.classification?.isCandidate),
        kind: entry.classification?.kind || 'other',
      }))
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
    let modelAvailable = false
    try {
      const selection = this.getDefaultModel?.()?.currentSelection?.()
      modelAvailable = Boolean(selection?.provider && selection?.model && this.getLlm?.())
    } catch { modelAvailable = false }
    const now = nowOf(this)
    let hub = null
    try { hub = await loadHubData() } catch { hub = null }
    return {
      now,
      meta: {
        revision: state.meta.revision,
        updatedAt: state.meta.updatedAt,
        lastScanAt: state.meta.lastScanAt,
        restoredFromCorruptionAt: state.meta.restoredFromCorruptionAt || null,
      },
      settings: state.settings,
      schedule: {
        ...state.schedule,
        pendingProjectCount: pendingProjects.length,
        status: state.schedule.pendingReview ? 'pending' : (state.settings.enabled && state.settings.reviewEnabled ? 'scheduled' : 'disabled'),
      },
      scan: {
        ...this.scanState,
        running: Boolean(this._scanPromise),
        lastScanAt: state.meta.lastScanAt,
        pendingCount: candidates.length,
      },
      review: {
        running: this.reviewRunning,
        startedAt: this.reviewStartedAt,
        modelAvailable,
        lastReport: reports[0] || null,
        reports,
      },
      stats: {
        total: projects.length,
        active: active.length,
        archived: archived.length,
        paused: paused.length,
        candidates: candidates.length,
        autoUpdate: pendingProjects.length,
        released: projects.filter((project) => project.stage === 'released' || project.stage === 'maintenance').length,
        publishedWorks: projects.reduce((sum, project) => sum + (project.productions || []).filter((item) => item.stage === 'published').length, 0),
      },
      projects,
      hub,
      candidates,
      sessions: sessionList,
      reviewReports: reports,
      diagnostics: {
        loadError: this.store.loadError || null,
        writeError: this.store.writeError || null,
        corruptBackup: this.store.corruptBackup || null,
        client: typeof this.getClientInfo === 'function' ? this.getClientInfo() : null,
      },
    }
  }
}

export function stageLabel(stageId) {
  return DEV_STAGES.find((stage) => stage.id === stageId)?.label || stageId
}
