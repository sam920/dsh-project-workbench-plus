const formatterCache = new Map()

export function validTimeZone(timeZone, fallback = 'Asia/Shanghai') {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0)
    return timeZone
  } catch {
    return fallback
  }
}

export function parseClock(value, fallback = '21:30') {
  const match = String(value || '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if (!match) return parseClock(fallback, '21:30')
  return { hour: Number(match[1]), minute: Number(match[2]) }
}

export function normalizeClock(value, fallback = '21:30') {
  const { hour, minute } = parseClock(value, fallback)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function getFormatter(timeZone) {
  let formatter = formatterCache.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
    formatterCache.set(timeZone, formatter)
  }
  return formatter
}

export function zonedParts(ms, timeZone) {
  const parts = getFormatter(timeZone).formatToParts(new Date(ms))
  const result = {}
  for (const part of parts) {
    if (part.type !== 'literal') result[part.type] = Number(part.value)
  }
  return result
}

/**
 * Convert a wall-clock timestamp in an IANA time zone to an epoch instant.
 * Two passes are enough for all current DST transitions used by Intl.
 */
export function zonedTimeToEpoch(year, month, day, hour, minute, timeZone) {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0)
  let guess = targetAsUtc
  for (let i = 0; i < 3; i += 1) {
    const p = zonedParts(guess, timeZone)
    const presentedAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0)
    const delta = targetAsUtc - presentedAsUtc
    if (delta === 0) break
    guess += delta
  }
  return guess
}

function addLocalDays(year, month, day, days) {
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

export function firstOccurrenceAfter(afterMs, time, timeZone) {
  const { hour, minute } = parseClock(time)
  const p = zonedParts(afterMs, timeZone)
  let candidate = zonedTimeToEpoch(p.year, p.month, p.day, hour, minute, timeZone)
  if (candidate > afterMs) return candidate
  const tomorrow = addLocalDays(p.year, p.month, p.day, 1)
  candidate = zonedTimeToEpoch(tomorrow.year, tomorrow.month, tomorrow.day, hour, minute, timeZone)
  return candidate
}

/**
 * Next occurrence N local days from now at the configured review time.
 * Used after a prompt is completed or skipped, preserving the chosen cadence.
 */
export function nextPeriodAfter(afterMs, time, timeZone, intervalDays) {
  const days = Math.max(1, Math.min(30, Math.trunc(Number(intervalDays) || 1)))
  const { hour, minute } = parseClock(time)
  const p = zonedParts(afterMs, timeZone)
  let add = days
  let candidate = 0
  for (let i = 0; i < 4; i += 1) {
    const date = addLocalDays(p.year, p.month, p.day, add)
    candidate = zonedTimeToEpoch(date.year, date.month, date.day, hour, minute, timeZone)
    if (candidate > afterMs) break
    add += days
  }
  return candidate
}

export function formatLocal(ms, timeZone) {
  if (!Number.isFinite(Number(ms)) || Number(ms) <= 0) return ''
  const p = zonedParts(Number(ms), timeZone)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`
}
