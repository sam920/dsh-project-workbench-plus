/**
 * Session log readers shared by conversation self-check and review. Only
 * user-visible text is read: system prompts, reasoning, tool payloads and
 * subagent internal messages never become project content.
 */

const FALLBACK_TITLE_LIMIT = 44

export function inline(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

export function clip(value, maxChars = 160, suffix = '…') {
  const text = String(value ?? '').trim()
  const chars = Array.from(text)
  return chars.length > maxChars ? chars.slice(0, maxChars).join('') + suffix : text
}

/**
 * Extract text blocks from a session message content array.
 * @param {unknown} content
 * @returns {string}
 */
export function contentToText(content) {
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
      const text = block.text.trim()
      if (text !== '') parts.push(text)
    }
  }
  return parts.join('\n').trim()
}

export function deriveTitle(messages) {
  const first = messages.find((message) => message.role === 'user') ?? messages[0]
  if (!first) return '未命名对话'
  const line = String(first.text ?? '')
    .split(/\r?\n/)
    .map((part) => part.replace(/^[\s#>*`\-]+/, '').replace(/\s+/g, ' ').trim())
    .find(Boolean)
  if (!line) return '未命名对话'
  const points = Array.from(line)
  return points.length > FALLBACK_TITLE_LIMIT
    ? points.slice(0, FALLBACK_TITLE_LIMIT).join('') + '…'
    : line
}

/**
 * @param {readonly any[]} events
 * @returns {{title: string, messages: Array<{role: 'user'|'assistant', seq: number, time: number, text: string}>, updatedAt: number}}
 */
export function extractSession(events) {
  let title = ''
  let latestTime = 0
  const messages = []
  if (!Array.isArray(events)) return { title: '未命名对话', messages, updatedAt: 0 }

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index]
    if (!event || typeof event !== 'object') continue
    const time = Number(event.time)
    if (Number.isFinite(time) && time > latestTime) latestTime = time
    if (event.type === 'session/title') {
      const candidate = inline(event.data?.title)
      if (candidate !== '') title = candidate
      continue
    }
    if (event.type !== 'user/message' && event.type !== 'assistant/message') continue
    const role = event.type === 'user/message' ? 'user' : 'assistant'
    const content = role === 'user' ? event.data?.content : event.data?.message?.content
    const text = contentToText(content)
    if (text === '') continue
    messages.push({
      role,
      seq: Number.isFinite(Number(event.seq)) ? Number(event.seq) : index,
      time: Number.isFinite(time) ? time : 0,
      text,
    })
  }

  return {
    title: title || deriveTitle(messages),
    messages,
    updatedAt: latestTime,
  }
}

/**
 * Strip harness-injected blocks from a user message and unwrap the actual
 * objective of a goal-round prompt. This is for summaries/classification only;
 * the session log itself is never modified.
 */
export function cleanUserText(text) {
  let value = String(text ?? '')
  value = value.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, ' ')
  if (/^\s*\[SCHEDULE REMINDER\]/i.test(value)) {
    const reminderMatch = value.match(/reminder_prompt_json:\s*("(?:\\.|[^"\\])*")/i)
    if (reminderMatch) {
      try { return cleanUserText(JSON.parse(reminderMatch[1])) } catch { /* keep original below */ }
    }
  }
  const goalMatch = value.match(/<(?:goal_round|goal_blocked|goal_complete)>([\s\S]*?)<\/(?:goal_round|goal_blocked|goal_complete)>/i)
  if (goalMatch) {
    const objectiveMatch = goalMatch[1].match(/Objective:\s*("(?:\\.|[^"\\])*")/i)
    if (objectiveMatch) {
      try {
        value = JSON.parse(objectiveMatch[1])
      } catch {
        value = goalMatch[1].replace(/^[\s\S]*?Objective:\s*/i, '')
      }
    } else {
      value = goalMatch[1]
    }
  }
  value = value.replace(/<\/?(?:goal_round|goal_blocked|goal_complete)>/gi, ' ')
  value = value.replace(/Round:\s*\d+\s*\/\s*\d+[\s\S]*$/i, ' ')
  value = value.replace(/\r/g, '')
  value = value.split('\n').filter((line) => !isRuntimeNoticeLine(line)).join('\n')
  return value.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
}

function isRuntimeNoticeLine(line) {
  const value = String(line || '').trim()
  return /^(?:The user changed the approval policy|Approval prompts are disabled|Time sampled while preparing|Elapsed since the preceding|Current working directory:|Browser time zone for this request:)/i.test(value)
}

export function cleanedMessages(messages) {
  if (!Array.isArray(messages)) return []
  const result = []
  for (const message of messages) {
    const text = message.role === 'user' ? cleanUserText(message.text) : String(message.text ?? '').trim()
    if (text === '') continue
    if (message.role === 'user' && isBoilerplateUserText(text)) continue
    result.push({ ...message, text })
  }
  return result
}

function isBoilerplateUserText(text) {
  const value = String(text || '').trim()
  return /^我最近对以下的内容感到十分好奇[，,]\s*需要补充最新行业知识/u.test(value)
    || /^(?:Background (?:subagent|job)|Subagent )[\s\S]{0,120}(?:finished|完成|不再工作)/iu.test(value)
    || /^This is an automatically generated checkpoint condensing/iu.test(value)
    || /^\[SCHEDULE CHANGE\]/iu.test(value)
    || /^The user switched this session to (?:plan|normal|execute) mode\.?$/iu.test(value)
    || /^Agent\s+\S+\s+sent a message:/iu.test(value)
    || /^Subagent\b[\s\S]{0,120}(?:finished|sent a message)/iu.test(value)
}

export function firstMeaningfulUserText(messages) {
  const userTexts = cleanedMessages(messages)
    .filter((message) => message.role === 'user')
    .map((message) => inline(message.text))
    .filter((text) => text.length >= 2)
  return userTexts.find((text) => Array.from(text).length >= 24) || userTexts[0] || ''
}

export function lastAssistantText(messages) {
  const cleaned = cleanedMessages(messages)
  for (let index = cleaned.length - 1; index >= 0; index -= 1) {
    if (cleaned[index].role === 'assistant') return cleaned[index].text
  }
  return ''
}

export function markdownToPlain(text, limit = 240) {
  let value = String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_~`>#|]+/g, ' ')
    .replace(/^\s*(?:[-+•]|\d+[.)、])\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  value = value.replace(/^(?:好的|当然|明白|收到)[，,。.!！\s]*/u, '')
  return clip(value, limit)
}

/**
 * Pull a compact first-person objective from the earliest meaningful prompt.
 * It never invents words: it only strips boilerplate and trims.
 */
export function summarizeObjective(messages, maxChars = 180) {
  const first = firstMeaningfulUserText(messages)
  if (!first) return ''
  let value = first
    .replace(/^(?:https?:\/\/\S+\s*)+/iu, '')
    .replace(/^(?:我需要|我想要|我想做|我想|帮我|请帮我|请|能不能|可以帮我|麻烦你?)\s*/u, '')
    .replace(/^今天的?日期[^。]*[。；;]\s*/u, '')
    .trim()
  value = value
    .replace(/^#{1,6}\s*/u, '')
    .replace(/\s+#{1,6}\s+/g, ' · ')
    .replace(/\s+/g, ' ')
  value = markdownToPlain(value, Math.max(maxChars * 2, 360))
  const sentence = value.split(/[。！？!?]\s*/u).map((part) => part.trim()).find(Boolean) || value
  return clip(sentence, maxChars)
}

export function disposeObservation(observation) {
  if (observation === null || observation === undefined) return
  const explicit = typeof Symbol === 'function' ? Symbol.dispose : undefined
  if (explicit !== undefined && typeof observation[explicit] === 'function') {
    observation[explicit]()
    return
  }
  if (typeof observation.dispose === 'function') observation.dispose()
}

export function normalizeWorkspacePath(value) {
  return String(value ?? '').replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase()
}
