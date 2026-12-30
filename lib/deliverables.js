/**
 * Deterministic detector for engineering deliverables announced in
 * user-visible assistant messages: package releases (npm), GitHub Releases,
 * and local release archives.
 *
 * This is intentionally separate from content productions (articles, videos,
 * slides, cards). It never reads tool payloads, reasoning, or system prompts;
 * the only evidence is the assistant's final user-visible text plus the
 * message's session/sequence metadata. Detected records carry origin
 * "auto-capture" so manual records stay authoritative.
 */
import { clip, markdownToPlain } from './session-util.js'
import { normalizeVersion } from './review.js'

const RELEASE_POSITIVE = /(?:发布成功|发布完成|已发布|已上线|上线成功|正式发布|已发布到|已推送到|现在(?:可以|已)安装|已打包|打包完成|已构建|构建完成|released|published|publish(?:ed)?\s+successfully|successfully\s+published|now\s+live|now\s+available|is\s+live|available\s+now)/iu
const RELEASE_NEGATIVE = /(?:尚未发布|还未发布|未发布|未上线|尚未上线|计划发布|准备发布|即将发布|待发布|暂未发布|并未发布|未发布成功|尚未打包|还未打包|未打包|计划打包|准备打包|待打包|not\s+yet\s+(?:published|released|built|packaged)|not\s+(?:published|released|built|packaged)\s+yet|unreleased|will\s+(?:publish|release)|planned\s+(?:release|package)|coming\s+soon)/iu

const GITHUB_RELEASE_URL = /https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/releases\/tag\/([^\s)\]>"'<>，。；、]+)/giu
const NPM_PACKAGE_URL = /https?:\/\/(?:www\.)?npmjs\.com\/package\/((?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9._-]+)(?:\/v\/([^\s)\]>"'<>，。；、]+))?/giu
const LOCAL_ARCHIVE_PATH = /(?:(?:<|\(|\s|`|^|[:：、，,])([A-Za-z]:[\\/][^\s`"'<>|]+?\.(?:tgz|tar\.gz|zip|whl|vsix))|(?:\[[^\]]+\]\((<?[^)\n]+\.(?:tgz|tar\.gz|zip|whl|vsix)>?)\))|(?:`([^`\n]+\.(?:tgz|tar\.gz|zip|whl|vsix))`)|(?:^|[\s:：、，,])((?:dist|release|releases|downloads)[\\/][^\s`"'<>|]+?\.(?:tgz|tar\.gz|zip|whl|vsix)))/giu
const DELIVERABLE_CONTEXT = /(?:发布包|安装包|打包|压缩包|构建产物|发布物|tarball|release\s+package|release\s+archive|package\s+archive|local\s+package|dist[\\/]|发版|build\s+artifact)/iu

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function cleanUrl(value) {
  return String(value || '').trim()
    .replace(/[),.;:!?，。；：、\]>"'）】`*」』》]+$/gu, '')
    .replace(/\/+$/u, '')
}

function lineAround(text, index) {
  const start = Math.max(text.lastIndexOf('\n', index - 1) + 1, index - 220)
  let end = text.indexOf('\n', index)
  if (end < 0) end = text.length
  end = Math.min(end, index + 260)
  return text.slice(start, end)
}

function clausesOf(text) {
  const out = []
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    if (/[\n,，;；。!?！？]/u.test(text[index])) {
      out.push({ text: text.slice(start, index), start, end: index })
      start = index + 1
    }
  }
  out.push({ text: text.slice(start), start, end: text.length })
  return out
}

function hasNegativeMention(text, hints) {
  const values = (Array.isArray(hints) ? hints : [hints])
    .map((value) => String(value || '').replace(/^v/i, '').toLowerCase())
    .filter((value) => value.length >= 3)
  if (values.length === 0) return false
  for (const clause of clausesOf(text)) {
    if (!RELEASE_NEGATIVE.test(clause.text)) continue
    const lower = clause.text.toLowerCase()
    if (values.some((value) => lower.includes(value))) return true
  }
  return false
}

function hasPositiveMention(text, hints) {
  const values = (Array.isArray(hints) ? hints : [hints])
    .map((value) => String(value || '').replace(/^v/i, '').toLowerCase())
    .filter((value) => value.length >= 3)
  if (values.length === 0) return false
  for (const clause of clausesOf(text)) {
    if (!RELEASE_POSITIVE.test(clause.text)) continue
    const lower = clause.text.toLowerCase()
    if (values.some((value) => lower.includes(value))) return true
  }
  return false
}

function isReleaseContext(text, index, hints = []) {
  const lineStart = text.lastIndexOf('\n', index - 1) + 1
  let lineEnd = text.indexOf('\n', index)
  if (lineEnd < 0) lineEnd = text.length
  const line = text.slice(lineStart, lineEnd)
  const relative = Math.max(0, index - lineStart)
  const clause = clausesOf(line).find((item) => relative >= item.start && relative <= item.end)
  if (RELEASE_NEGATIVE.test(clause?.text || line)) return false
  if (hasNegativeMention(text, hints)) return false
  const anyNegative = clausesOf(text).some((item) => RELEASE_NEGATIVE.test(item.text))
  if (anyNegative && !RELEASE_POSITIVE.test(clause?.text || line) && !hasPositiveMention(text, hints)) return false
  return RELEASE_POSITIVE.test(text)
}

function packageVersion(text, pkg, urlVersion, index) {
  const fromUrl = normalizeVersion(decodeURIComponent(String(urlVersion || '').replace(/\/+$/, '')), '')
  if (fromUrl) return fromUrl
  try {
    const match = String(text).match(new RegExp(`${escapeRegExp(pkg)}@(v?\\d+\\.\\d+\\.\\d+(?:[-+][0-9A-Za-z.-]+)?)`, 'iu'))
    if (match) {
      const v = normalizeVersion(match[1], '')
      if (v) return v
    }
  } catch { /* ignore malformed package names */ }
  const line = lineAround(text, index)
  const lineMatch = line.match(/\b(v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)\b/u)
  if (lineMatch) return normalizeVersion(lineMatch[1], '')
  return ''
}

function evidenceOf(message) {
  return clip(markdownToPlain(message.text || '', 700), 700)
}

/**
 * @param {string} sessionId
 * @param {string} sessionTitle
 * @param {Array<{role:'user'|'assistant', seq:number, time:number, text:string}>} messages
 */
export function detectDeliverablesFromMessages(sessionId, sessionTitle, messages) {
  const releases = new Map()
  const publications = []
  const assets = []
  const seenPublication = new Set()
  const seenAsset = new Set()

  const addRelease = (candidate) => {
    if (!candidate.version) return
    const key = candidate.version
    const existing = releases.get(key)
    if (!existing) {
      releases.set(key, {
        version: candidate.version,
        name: clip(candidate.name, 100),
        status: 'released',
        link: candidate.link,
        notes: [candidate.note].filter(Boolean),
        sourceSessionId: sessionId || '',
        sourceSessionTitle: sessionTitle || '',
        sourceMessageSeq: candidate.seq ?? null,
        sourceTime: candidate.time || 0,
        evidence: candidate.evidence || '',
        links: [candidate.link],
      })
      return
    }
    if (!existing.links.includes(candidate.link)) existing.links.push(candidate.link)
    if (candidate.note) existing.notes.push(candidate.note)
    // Prefer a GitHub Release URL as the primary link when both exist.
    if (/github\.com\/[^/]+\/[^/]+\/releases\/tag\//i.test(candidate.link)) existing.link = candidate.link
    if (!existing.sourceMessageSeq && candidate.seq != null) existing.sourceMessageSeq = candidate.seq
  }

  const addPublication = (pub) => {
    const key = `${pub.platform}|${cleanUrl(pub.url).toLowerCase()}`
    if (seenPublication.has(key)) return
    seenPublication.add(key)
    publications.push({ ...pub, url: cleanUrl(pub.url) })
  }

  const addAsset = (asset) => {
    const key = asset.url ? `url|${cleanUrl(asset.url).toLowerCase()}` : `path|${String(asset.path || '').replaceAll('\\', '/').toLowerCase()}`
    if (key === 'path|' || seenAsset.has(key)) return
    seenAsset.add(key)
    assets.push({ ...asset, url: asset.url ? cleanUrl(asset.url) : '', origin: 'auto-capture' })
  }

  const list = Array.isArray(messages) ? messages : []
  for (const message of list) {
    if (!message || message.role !== 'assistant') continue
    const raw = String(message.text || '')
    if (!raw || (!RELEASE_POSITIVE.test(raw) && !DELIVERABLE_CONTEXT.test(raw))) continue
    // Fenced code blocks are instructions/examples, not publication evidence.
    const text = raw.replace(/```[\s\S]*?```/g, (block) => block.replace(/[^\n]/g, ' '))
    const evidence = evidenceOf(message)
    const dateLine = ''
    void dateLine

    const githubMatches = [...text.matchAll(GITHUB_RELEASE_URL)]
    for (const match of githubMatches) {
      const index = match.index || 0
      const owner = match[1]
      const repo = match[2]
      const rawTag = cleanUrl(match[3])
      let tag = rawTag
      try { tag = decodeURIComponent(rawTag) } catch { /* keep raw */ }
      const version = normalizeVersion(tag, '')
      if (!isReleaseContext(text, index, [version || tag, tag].filter(Boolean))) continue
      const url = `https://github.com/${owner}/${repo}/releases/tag/${rawTag}`
      addPublication({
        platform: 'github',
        title: clip(`${repo} ${tag}`.trim(), 180),
        contentType: 'repo',
        status: 'published',
        url,
        account: owner,
        notes: clip(`GitHub Release ${owner}/${repo} ${tag}（从对话自动识别）`, 2000),
        sourceSessionId: sessionId || '',
        sourceSessionTitle: sessionTitle || '',
        sourceMessageSeq: message.seq ?? null,
        sourceTime: message.time || 0,
        evidence,
        origin: 'auto-capture',
      })
      addAsset({
        label: clip(`代码仓库 ${owner}/${repo}`, 160),
        kind: 'link',
        url: `https://github.com/${owner}/${repo}`,
        notes: 'GitHub 仓库（由 Release 链接自动识别）',
        sourceSessionId: sessionId || '',
        sourceSessionTitle: sessionTitle || '',
        sourceMessageSeq: message.seq ?? null,
        evidence,
      })
      if (version) {
        addRelease({
          version,
          name: clip(`${repo} ${version}`, 100),
          link: url,
          note: clip(`GitHub Release ${owner}/${repo} ${tag}：${url}`, 800),
          seq: message.seq,
          time: message.time,
          evidence,
        })
      }
    }

    const npmMatches = [...text.matchAll(NPM_PACKAGE_URL)]
    for (const match of npmMatches) {
      const index = match.index || 0
      const pkg = decodeURIComponent(match[1])
      const version = packageVersion(text, pkg, match[2], index)
      if (!isReleaseContext(text, index, [version, pkg].filter(Boolean))) continue
      const url = cleanUrl(match[0])
      const label = version ? `${pkg}@${version.replace(/^v/, '')}` : pkg
      addPublication({
        platform: 'npm',
        title: clip(label, 180),
        contentType: 'repo',
        status: 'published',
        url,
        account: pkg.startsWith('@') ? pkg.slice(1).split('/')[0] : '',
        notes: clip(`npm 包 ${label}（从对话自动识别；发布状态以 npm 为准）`, 2000),
        sourceSessionId: sessionId || '',
        sourceSessionTitle: sessionTitle || '',
        sourceMessageSeq: message.seq ?? null,
        sourceTime: message.time || 0,
        evidence,
        origin: 'auto-capture',
      })
      addAsset({
        label: clip(`npm 包 ${label}`, 160),
        kind: 'link',
        url,
        notes: 'npm 包链接（从对话自动识别）',
        sourceSessionId: sessionId || '',
        sourceSessionTitle: sessionTitle || '',
        sourceMessageSeq: message.seq ?? null,
        evidence,
      })
      if (version) {
        addRelease({
          version,
          name: clip(pkg, 100),
          link: url,
          note: clip(`npm 发布 ${label}：${url}`, 800),
          seq: message.seq,
          time: message.time,
          evidence,
        })
      }
    }

    // Local release archives: only within an explicit release/package context.
    for (const line of text.split(/\r?\n/)) {
      if ((!DELIVERABLE_CONTEXT.test(line) && !RELEASE_POSITIVE.test(line)) || RELEASE_NEGATIVE.test(line)) continue
      for (const match of line.matchAll(LOCAL_ARCHIVE_PATH)) {
        const rawPath = cleanUrl(match[1] || match[2] || match[3] || match[4])
        if (!rawPath) continue
        addAsset({
          label: clip(rawPath.split(/[\\/]/).pop() || rawPath, 160),
          kind: 'file',
          path: rawPath.replace(/^<|>$/g, ''),
          notes: '本地发布/打包产物（从对话自动识别）',
          sourceSessionId: sessionId || '',
          sourceSessionTitle: sessionTitle || '',
          sourceMessageSeq: message.seq ?? null,
          evidence,
        })
      }
    }
  }

  return {
    releases: [...releases.values()].map(({ links, ...item }) => ({ ...item, notes: clip(item.notes.join('；'), 2800), links })),
    publications,
    assets,
  }
}
