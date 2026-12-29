import { createHash } from 'node:crypto'
import {
  cleanedMessages,
  clip,
  firstMeaningfulUserText,
  inline,
  lastAssistantText,
  markdownToPlain,
  summarizeObjective,
} from './session-util.js'

const DEV_PATTERN = /开发项目\s*0*(\d{1,3})/u
const DEV_TITLE_ONLY = /^\s*开发项目\s*0*(\d{1,3})/u
const EVALUATION_PATTERN = /你是评测\s*agent|只做两步[，,]\s*然后停止|不要继续执行任务|只判断意图/u
const GREETING_PATTERN = /^(?:你好|您好|hi|hello|哈喽|嗨|在吗|测试一下|测试|greeting)[\s,，。.!！?？~]*$/iu
const DELIVERABLE_NOUN_TEXT = '(?:插件|工具|系统|工作台|App|应用|网站|Skill|技能|工作流|自动化|视频|动画|博文|文章|报告|指南|教程|方案|规划|原型|产品|项目|Demo|demo|脚本|模板|课程|笔记|计划书|平台|Bot|Agent|智能体|知识库|清单|PPT|幻灯片|卡片|书稿|文档)'
const DELIVERABLE_NOUN = new RegExp(DELIVERABLE_NOUN_TEXT, 'iu')
const CREATE_CORE = '(?:做|搭建|构建|创建|开发|实现|设计并|制作|编写|撰写|写一|写篇|写成|整理成|整理出|生成|产出|完成|完善|迭代|升级|规划|拆解成|总结成|改写成|录一|拍一)'
const BUILD_PATTERNS = [
  new RegExp(`(?:我|我们).{0,14}(?:想要|想|要|需要|计划|准备|决定|开始|继续|正在).{0,18}${CREATE_CORE}[^。\\n]{0,30}${DELIVERABLE_NOUN_TEXT}`, 'iu'),
  new RegExp(`(?:帮我|替我|为我|给我|请).{0,20}${CREATE_CORE}[^。\\n]{0,30}${DELIVERABLE_NOUN_TEXT}`, 'iu'),
  new RegExp(`(?:^|[。；;！!\\n])\\s*(?:\\d+[.、]\\s*)?${CREATE_CORE}[^。\\n]{0,28}${DELIVERABLE_NOUN_TEXT}`, 'iu'),
  new RegExp(`(?:目标|旨在|用于|目的是).{0,18}(?:构建|开发|实现|制作|搭建|创建|写|产出)[^。\\n]{0,30}${DELIVERABLE_NOUN_TEXT}`, 'iu'),
]
const DELIVERED = /(?:已(?:经)?(?:创建|生成|写入|保存|安装|交付|发布|产出|整理|完成|上线|通过)|完整版|交付物|产物文件|运行成功|测试通过|全部通过|可运行|可下载)/u
const PRODUCT_FILE_EXT = /\.(?:mdx?|docx?|pdf|pptx?|key|js|mjs|cjs|tsx?|jsx|py|html?|css|vue|svelte|json|yaml|yml|zip|mp4|mov|webm|mkv|png|jpe?g|webp|svg|ics)\b/iu
const PROJECT_TITLE = /(?:开发|搭建|构建|设计|制作|系统|工作台|工具|插件|项目|指南|教程|方案|规划|报告|调研|总结|平台|自动化|团队|知识库|Skill|技能|App|应用|原型)/iu
const RESEARCH_TITLE = /^(?:前沿话题|前沿项目|前沿\s*\d)|(?:介绍|观点|解读|推荐|学习|是什么|怎么|如何|能否|是否)/iu
const GENERIC_TITLE_WORDS = new Set(['开发', '项目', '工具', '系统', '插件', '设计', '工作台', '平台', '应用', '助手', '专家', '管理', '方案', '规划', '总结', '指南', '教程', '调研', '战略', '全量', '搜索', '汇总', '最新', '需要'])

export function normalizeStageId(value) {
  const raw = String(value || '').trim().toLowerCase().replace(/\s+/g, '')
  if (raw === 'p-1' || raw === 'p−1') return 'p-1'
  if (raw === 'p0') return 'p0'
  if (raw === 'p1') return 'p1'
  if (raw === 'p2') return 'p2'
  if (raw === 'released' || raw === '发布' || raw === '已发布') return 'released'
  if (raw === 'maintenance' || raw === '维护' || raw === '维护中') return 'maintenance'
  return null
}

function hasBuildIntent(text) {
  if (!text) return false
  return BUILD_PATTERNS.some((pattern) => pattern.test(text))
}

function hasArtifactEvidence(text) {
  const value = String(text || '')
  if (!value) return false
  // Absolute local paths are unambiguous proof that something was produced.
  if (/(?:<|\()(?:[A-Za-z]:[\\/]|file:\/\/\/)[^>\n)]+\.(?:mdx?|docx?|pdf|pptx?|key|js|mjs|cjs|tsx?|jsx|py|html?|css|vue|svelte|json|yaml|yml|zip|mp4|mov|webm|mkv|png|jpe?g|webp|svg|ics)[^>\n)]*[>)]/iu.test(value)) return true
  if (/[A-Za-z]:\\[^\n"'`<>|]+\.(?:mdx?|docx?|pdf|pptx?|key|js|mjs|cjs|tsx?|jsx|py|html?|css|vue|svelte|json|yaml|yml|zip|mp4|mov|webm|mkv|png|jpe?g|webp|svg|ics)\b/iu.test(value)) return true
  // Markdown links to local project files use relative or file URLs; ordinary
  // web citations do not count as created artifacts.
  for (const match of value.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = String(match[1] || '').trim().replace(/^<|>$/g, '')
    if (/^https?:\/\//i.test(target)) continue
    if (PRODUCT_FILE_EXT.test(target)) return true
  }
  return false
}

function titleLooksLikeProject(title) {
  return PROJECT_TITLE.test(String(title || ''))
}

function isGenericTitle(title) {
  const value = String(title || '').trim()
  return value === '' || value === '未命名对话' || /^(?:原型图|新对话|新会话|问候测试|greeting|hello.*|测试.*)$/iu.test(value) || value.length <= 2
}

function inferKind(title, primaryText, wholeText) {
  const head = `${title}\n${clip(primaryText, 260)}`
  if (/(?:DSH|DeepSeek\s*Harness).{0,16}插件|插件.{0,16}(?:DSH|DeepSeek\s*Harness)|dsh[- ]?plugin|部署.{0,8}(?:模型|插件)/iu.test(head)) return 'plugin'
  if (/\bskill\b|技能/u.test(head) && /(?:管理|生成|制作|评测|治理|场景清单|工作台|系统|技能)/iu.test(head)) return 'skill'
  if (/(?:视频|动画|短片|分镜|Remotion|口播|影视|短剧)/iu.test(head)) return 'video'
  if (/(?:工作流|自动化|自媒体|Grok\s*Bot|内容团队|运营获客|众包|多\s*bot)/iu.test(head)) return 'workflow'
  if (/(?:App|应用|小程序|副屏|网站|网页应用|前端|后端)/iu.test(head)) return 'app'
  if (/(?:原型|交互设计|UI\s*设计|设计系统|设计稿)/iu.test(head)) return 'design'
  if (/(?:调研|研究报告|深度研究|论文|行业报告|行研)/iu.test(head)) return 'research'
  if (/(?:博文|文章|指南|教程|笔记|课程|书稿|专栏)/iu.test(head)) return 'article'
  if (/(?:插件|工具|脚本|框架|SDK|CLI|系统|工作台|知识库)/iu.test(head)) return 'code'
  if (/(?:搜索|检索|助手|Agent|智能体|工程|开发)/iu.test(wholeText)) return 'code'
  return 'other'
}

function inferStage(text, messageCount, evidence) {
  const patterns = [
    ['p-1', /(?:P\s*[-−–]?\s*1)\s*(?:阶段|战略)/giu],
    ['p0', /(?:P\s*0)\s*(?:阶段|定义)?/giu],
    ['p1', /(?:P\s*1)\s*(?:阶段|SDD|实现|原型)?/giu],
    ['p2', /(?:P\s*2)\s*(?:阶段|验证|验收)?/giu],
  ]
  let best = null
  for (const [id, pattern] of patterns) {
    for (const match of text.matchAll(pattern)) {
      if (match.index === undefined) continue
      if (!best || match.index > best.index) best = { id, index: match.index }
    }
  }
  if (best) return best.id
  const tail = text.slice(-9000)
  if (/已(?:发布|上线)|已发布版本|正式发布|release\s+notes/iu.test(tail) && !/等待发布|尚未发布|准备发布/u.test(tail)) return 'released'
  if (/(?:fixture|验收|回归测试|review\s+报告|验证阶段)/iu.test(tail) && messageCount > 20) return 'p2'
  if (/(?:proposal\.md|P0\s*定义|需求边界|定义阶段|成功标准)/iu.test(tail) && !/实现|开发完成/u.test(tail)) return 'p0'
  if (/(?:brief\.md|P-1|产品哲学|战略阶段|竞争定位)/iu.test(tail)) return 'p-1'
  if (messageCount >= 24 || evidence) return 'p1'
  return 'p0'
}

function extractSuggestedName(title, primaryText) {
  let value = inline(title)
  value = value.replace(/^开发项目\s*0*\d+\s*[:：.\-—]?\s*/u, '')
  value = value.replace(/^前沿项目\s*\d+\s*[:：.\-—]?\s*/u, '')
  value = value.replace(/^分支\s*[一二三四五六七八九十\d]+\s*[:：.\-—]?\s*/u, '')
  value = value.replace(/^任务\s*t?\d+\s*[:：.\-—]?\s*/iu, '')
  value = value.replace(/\s*\(\d+\)\s*$/u, '').trim()
  if (isGenericTitle(value)) {
    let derived = summarizeObjective([{ role: 'user', text: primaryText }], 30)
    derived = derived.replace(/^(?:一个|一套|关于|把)\s*/u, '').replace(/[，,；;：:].*$/u, '').trim()
    if (derived.length >= 4) return clip(derived, 30)
  }
  return clip(value || title || '未命名项目', 56)
}

function titleTokens(name) {
  const cleaned = String(name || '')
    .replace(/^开发项目\s*0*\d+\s*[:：.\-—]?\s*/u, '')
    .replace(/(?:APP|App|app|工具|系统|插件|开发|设计|工作台|项目|平台)$/u, '')
  const tokens = []
  for (const piece of cleaned.split(/[^A-Za-z0-9\u4e00-\u9fff]+/u).filter(Boolean)) {
    if (/^[A-Za-z0-9]+$/u.test(piece)) {
      if (piece.length >= 2) tokens.push(piece.toLowerCase())
      continue
    }
    for (let size = 2; size <= Math.min(4, piece.length); size += 1) {
      for (let index = 0; index + size <= piece.length; index += 1) {
        const token = piece.slice(index, index + size)
        if (!GENERIC_TITLE_WORDS.has(token)) tokens.push(token)
      }
    }
  }
  return [...new Set(tokens)]
}

/**
 * Long-lived DSH sessions often start with an unrelated seed prompt and are
 * renamed after the actual work takes shape. Prefer a user message that shares
 * meaningful vocabulary with the project name; fall back to the first prompt.
 */
function summariseRelevantObjective(rawMessages, suggestedName) {
  const tokens = titleTokens(suggestedName)
  const userTexts = cleanedMessages(rawMessages).filter((message) => message.role === 'user').map((message) => message.text)
  let best = ''
  let bestHits = 0
  if (tokens.length > 0) {
    for (const text of userTexts) {
      const lower = text.toLowerCase()
      let hits = 0
      for (const token of tokens) if (lower.includes(token)) hits += 1
      if (/^\s*https?:\/\//i.test(text)) hits -= 2
      if (hits > bestHits) { bestHits = hits; best = text }
    }
  }
  if (best && bestHits >= 1) {
    return summarizeObjective([{ role: 'user', text: best }], 180)
  }
  return summarizeObjective(rawMessages, 170)
}

/**
 * Classify one session using local, explainable signals. It never marks a
 * candidate as registered: the user remains the authority who confirms it.
 */
export function classifySession(input) {
  const rawMessages = Array.isArray(input.messages) ? input.messages : []
  const messages = cleanedMessages(rawMessages)
  const users = messages.filter((message) => message.role === 'user')
  const assistants = messages.filter((message) => message.role === 'assistant')
  const title = String(input.title || '未命名对话').trim()
  const firstRawUser = rawMessages.find((message) => message.role === 'user')?.text || ''
  const firstPrompt = firstMeaningfulUserText(rawMessages)
  const early = users.slice(0, 3).map((message) => message.text).join('\n')
  const lastAssistant = assistants.slice(-2).map((message) => message.text).join('\n')
  const tail = messages.slice(-18).map((message) => message.text).join('\n')
  const whole = early + '\n' + tail
  const devTitleMatch = title.match(DEV_TITLE_ONLY) || title.match(DEV_PATTERN)
  const devTitle = devTitleMatch ? Number(devTitleMatch[1]) : null
  const workspaceDev = input.workspaceDevNumber != null ? Number(input.workspaceDevNumber) : null
  const isEvaluation = EVALUATION_PATTERN.test(firstRawUser)
  const isGreeting = GREETING_PATTERN.test(firstPrompt) || GREETING_PATTERN.test(title) || /^(?:greeting|hello)\b/iu.test(title) || users.length === 0
  const isScheduledPrompt = /^\s*\[SCHEDULE REMINDER\]/i.test(firstRawUser)
  const userTail = users.slice(-8).map((message) => message.text).join('\n')
  const buildIntent = hasBuildIntent(early) || hasBuildIntent(userTail)
  const noun = DELIVERABLE_NOUN.test(title + '\n' + early)
  const evidence = DELIVERED.test(lastAssistant) && hasArtifactEvidence(lastAssistant)
  const goalRound = rawMessages.some((message) => message.role === 'user' && /<(?:goal_round|goal_blocked|goal_complete)>/i.test(message.text || ''))
  const messageCount = rawMessages.length
  const titleProject = titleLooksLikeProject(title)
  const researchTitle = RESEARCH_TITLE.test(title)
  const questionOnly = /^(?:请问|你知道|能不能|可以|怎么|如何|为什么|什么是|是什么)/u.test(firstPrompt) && !buildIntent
  let score = 0
  const reasons = []
  if (devTitle != null) { score += 8; reasons.push('对话标题明确标注为「开发项目」') }
  if (workspaceDev != null) { score += 3; reasons.push(`所在工作区对应开发项目 ${String(workspaceDev).padStart(3, '0')}`) }
  if (goalRound) { score += 3; reasons.push('这是一个持续推进目标的开发对话') }
  if (buildIntent) { score += 2; reasons.push('用户明确提出构建 / 产出可交付内容') }
  if (noun) score += 1
  if (evidence) { score += 2; reasons.push('对话已产生并交付文件或可运行产物') }
  if (titleProject) score += 1
  if (messageCount >= 12) score += 1
  if (messageCount >= 40) score += 1
  if (messageCount >= 120) score += 1
  if (Array.from(firstPrompt).length >= 80) score += 1
  if (researchTitle) score -= 1
  if (questionOnly) score -= 1
  const explicitDev = devTitle != null || devNumberFromWorkspace(input.workspaceTitle) != null
  const frontierResearch = /^(?:前沿话题|前沿项目|前沿\s*\d)/u.test(title)
  const titleExcluded = /(?:\d+\s*$|调研|选型|推荐|配置|排查|学习|课程|作业|建议|体验|资讯|测评|讨论)/u.test(title) || /^\d+\s*/u.test(title)
  let isCandidate = false
  if (!isEvaluation && !isGreeting && !isScheduledPrompt) {
    if (explicitDev) isCandidate = true
    else if (!frontierResearch && !(titleExcluded && !goalRound)) {
      if (goalRound && (buildIntent || evidence || messageCount >= 12)) isCandidate = true
      else if (buildIntent && (evidence || messageCount >= 16)) isCandidate = true
      else if (evidence && messageCount >= 8 && (titleProject || /(?:原型|设计稿|指南|工作流|方案|SOP|规则)/iu.test(title))) isCandidate = true
    }
  }
  const allText = whole + '\n' + title
  const stage = inferStage(allText, messageCount, evidence)
  const kind = inferKind(title, firstPrompt, allText)
  let confidence = 'medium'
  if (devTitle != null) confidence = 'high'
  else if (workspaceDev != null && score >= 6) confidence = 'high'
  else if (evidence && buildIntent && score >= 6) confidence = 'high'
  else if (score <= 4) confidence = 'low'
  const suggestedName = extractSuggestedName(title, firstPrompt)
  const summary = summariseRelevantObjective(rawMessages, suggestedName)
  const lastPlain = markdownToPlain(lastAssistant, 320)
  return {
    isCandidate,
    kind,
    score,
    confidence,
    reasons: [...new Set(reasons)].slice(0, 4),
    devNumber: devTitle ?? null,
    title,
    suggestedName,
    summary,
    stage,
    buildIntent,
    evidence,
    messageCount,
    preview: clip(firstPrompt, 520),
    lastPreview: lastPlain,
    exclusionReason: isEvaluation ? '评测 / 测试对话' : isGreeting ? '空对话或问候' : isScheduledPrompt ? '定时任务执行，不是新项目' : frontierResearch && !buildIntent && !evidence ? '前沿资料浏览，未形成构建行为' : null,
  }
}

export function devNumberFromWorkspace(value) {
  const match = String(value || '').match(DEV_PATTERN)
  return match ? Number(match[1]) : null
}

function workspaceGroupTitle(title) {
  const value = inline(title)
  if (/自媒体/u.test(value)) return 'Grok Bot 自媒体自动化工作流'
  if (/开发流程/u.test(value)) return 'AI 开发流程（ai-dev-flow）'
  return value
}

function broadWorkspace(title) {
  return /自媒体|开发流程/u.test(String(title || ''))
}

function candidateIdFor(groupKey) {
  return 'cand-' + createHash('sha1').update(groupKey).digest('hex').slice(0, 12)
}

/**
 * Group candidate sessions into explainable project candidates.
 *
 * @param {Array<any>} sessions classified session entries
 * @param {Record<string, {status: string, signature?: string, projectId?: string}>} decisions
 */
export function buildCandidates(sessions, decisions = {}) {
  const classified = sessions.filter((entry) => entry && entry.classification?.isCandidate)
  const byWorkspace = new Map()
  for (const entry of sessions) {
    if (!entry) continue
    const key = String(entry.workspaceId || entry.workspaceKey || entry.cwd || 'unknown')
    if (!byWorkspace.has(key)) byWorkspace.set(key, [])
    byWorkspace.get(key).push(entry)
  }

  const workspaceDevNumbers = new Map()
  for (const [key, list] of byWorkspace) {
    const numbers = new Set()
    const workspaceTitleNumber = devNumberFromWorkspace(list[0]?.workspaceTitle)
    if (workspaceTitleNumber != null) {
      workspaceDevNumbers.set(key, workspaceTitleNumber)
      continue
    }
    // A short workspace with exactly one explicitly numbered development
    // project is safe to treat as that project (e.g. AI PASSPORT / PRJ-001).
    // A large mixed workspace such as 实践项目 must not inherit one session's
    // number, otherwise unrelated research conversations get swallowed.
    if (list.length <= 8) {
      for (const entry of list) {
        const titleNumber = entry.classification?.devNumber
        if (titleNumber != null) numbers.add(titleNumber)
        const titleMatch = String(entry.title || '').match(DEV_PATTERN)
        if (titleMatch) numbers.add(Number(titleMatch[1]))
      }
      workspaceDevNumbers.set(key, numbers.size === 1 ? [...numbers][0] : null)
    } else {
      workspaceDevNumbers.set(key, null)
    }
  }

  const groups = new Map()
  for (const entry of classified) {
    const workspaceKey = String(entry.workspaceId || entry.workspaceKey || entry.cwd || 'unknown')
    const ownDev = entry.classification.devNumber ?? devNumberFromWorkspace(entry.title)
    let groupKey
    let devNumber = null
    if (ownDev != null) {
      devNumber = ownDev
      groupKey = `dev:${ownDev}`
    } else if (workspaceDevNumbers.get(workspaceKey) != null) {
      devNumber = workspaceDevNumbers.get(workspaceKey)
      groupKey = `dev:${devNumber}`
    } else if (broadWorkspace(entry.workspaceTitle)) {
      groupKey = `workspace:${workspaceKey}`
    } else {
      groupKey = `session:${entry.id}`
    }
    if (!groups.has(groupKey)) groups.set(groupKey, { groupKey, devNumber, entries: [] })
    groups.get(groupKey).entries.push(entry)
  }

  const candidates = []
  for (const group of groups.values()) {
    const entries = group.entries
    entries.sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
    let primary = group.devNumber != null
      ? entries.find((entry) => entry.classification.devNumber === group.devNumber)
      : null
    if (!primary && group.devNumber != null) {
      const nonBranch = entries.filter((entry) => !/^\s*分支/u.test(entry.title || ''))
      if (nonBranch.length > 0) {
        primary = [...nonBranch].sort((a, b) =>
          Number(b.messageTotal || b.messageCount || 0) - Number(a.messageTotal || a.messageCount || 0))[0]
      }
    }
    if (!primary && group.groupKey.startsWith('workspace:')) {
      primary = entries.find((entry) => /总规|规划|总纲|团队构建|SOP|主/.test(entry.title))
    }
    if (!primary) {
      primary = [...entries].sort((a, b) => Number(b.classification.score || 0) - Number(a.classification.score || 0))[0]
    }
    const signature = createHash('sha1')
      .update(group.groupKey + '|' + entries.map((entry) => `${entry.id}:${entry.revision || entry.updatedAt || 0}`).sort().join(','))
      .digest('hex')
      .slice(0, 16)
    const id = candidateIdFor(group.groupKey)
    const decision = decisions[id] || decisions[group.groupKey]
    if (decision?.status === 'registered') continue
    if (decision?.status === 'dismissed' && decision.signature === signature) continue

    let name = primary.classification.suggestedName
    let kind = primary.classification.kind
    let summary = primary.classification.summary
    let stage = primary.classification.stage
    let reasons = [...new Set(entries.flatMap((entry) => entry.classification.reasons || []))]
    if (group.devNumber != null) {
      const workspaceName = entries.map((entry) => entry.workspaceTitle).find((value) => devNumberFromWorkspace(value) === group.devNumber)
      const titleWithDev = entries.find((entry) => /^\s*开发项目\s*0*\d+\s*[:：]/u.test(entry.title))?.title
      const named = (titleWithDev || workspaceName || '').replace(/^.*?开发项目\s*0*\d+\s*[:：]\s*/u, '').trim()
      if (named.length >= 2) name = clip(named, 56)
      else name = `开发项目 ${String(group.devNumber).padStart(3, '0')} · ${name}`
      reasons = ['标题或工作区明确标注为开发项目', ...reasons.filter((reason) => !/明确标注为「开发项目」/.test(reason))]
      if (entries.length > 1) reasons.push(`同一项目的 ${entries.length} 个对话分支`)
    } else if (group.groupKey.startsWith('workspace:')) {
      name = workspaceGroupTitle(primary.workspaceTitle)
      kind = 'workflow'
      const totalMessages = entries.reduce((sum, entry) => sum + Number(entry.messageCount || 0), 0)
      summary = `汇总自 ${entries.length} 个相关对话（${totalMessages} 条消息）的持续建设主题。${summary ? ' ' + summary : ''}`
      reasons = [`同一工作区有 ${entries.length} 个相关对话，合并为一个候选项目`, ...reasons]
    } else if (name.length < 2) {
      name = clip(primary.title || '未命名项目', 56)
    }
    const confidence = group.devNumber != null
      ? 'high'
      : (primary.classification.confidence === 'high' && entries.length > 1 ? 'high' : primary.classification.confidence)
    candidates.push({
      id,
      groupKey: group.groupKey,
      signature,
      name,
      kind,
      summary,
      stage,
      devNumber: group.devNumber,
      suggestedCode: group.devNumber != null ? `PRJ-${String(group.devNumber).padStart(3, '0')}` : null,
      confidence,
      score: Math.max(...entries.map((entry) => Number(entry.classification.score || 0))),
      reasons: [...new Set(reasons)].slice(0, 5),
      sessionIds: entries.map((entry) => entry.id),
      sessions: entries.map((entry) => ({
        sessionId: entry.id,
        title: entry.title,
        updatedAt: entry.updatedAt,
        messageCount: entry.messageCount,
        role: entry.id === primary.id ? 'main' : 'branch',
      })),
      primarySessionId: primary.id,
      workspaceTitle: primary.workspaceTitle || '',
      cwd: primary.cwd || '',
      updatedAt: Math.max(...entries.map((entry) => Number(entry.updatedAt || 0))),
      confidenceLabel: confidence === 'high' ? '高置信' : confidence === 'medium' ? '中等置信' : '可复核',
    })
  }
  candidates.sort((a, b) => Number(b.score || 0) - Number(a.score || 0) || Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
  return candidates
}

export function updatedAtFromInput(input) {
  return Math.max(Number(input.updatedAt || 0), Number(input.classification?.messageCount || 0) > 0 ? Number(input.createdAt || 0) : 0)
}
