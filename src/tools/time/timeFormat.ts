export function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0')
}

export function pad3(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(3, '0')
}

export function formatDurationMs(
  rawMs: number,
  options?: {
    alwaysHours?: boolean
    showCentiseconds?: boolean
    showMilliseconds?: boolean
  },
): string {
  const clamped = Math.max(0, Math.floor(rawMs))
  const totalSeconds = Math.floor(clamped / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const ms = clamped % 1000

  const base =
    hours > 0 || options?.alwaysHours
      ? `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
      : `${pad2(minutes)}:${pad2(seconds)}`

  if (options?.showMilliseconds) {
    return `${base}.${pad3(ms)}`
  }
  if (options?.showCentiseconds) {
    return `${base}.${pad2(Math.floor(ms / 10))}`
  }
  return base
}

export function formatClockParts(
  date: Date,
  use24h: boolean,
): {
  hours: string
  minutes: string
  seconds: string
  period: 'AM' | 'PM' | null
  hoursNum: number
  minutesNum: number
  secondsNum: number
} {
  const h24 = date.getHours()
  const m = date.getMinutes()
  const s = date.getSeconds()
  if (use24h) {
    return {
      hours: pad2(h24),
      minutes: pad2(m),
      seconds: pad2(s),
      period: null,
      hoursNum: h24,
      minutesNum: m,
      secondsNum: s,
    }
  }
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return {
    hours: pad2(h12),
    minutes: pad2(m),
    seconds: pad2(s),
    period,
    hoursNum: h12,
    minutesNum: m,
    secondsNum: s,
  }
}

export function safeLoadStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function safeSaveStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage quota errors
  }
}

export function exportCsvFile(
  filename: string,
  rows: ReadonlyArray<ReadonlyArray<string | number>>,
): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell)
    if (/[",\n\r]/.test(str)) {
      return `"${str.replaceAll('"', '""')}"`
    }
    return str
  }
  const csv = rows.map((row) => row.map(escapeCell).join(',')).join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

export interface YmdParts {
  y: number
  m: number
  d: number
}

function utcMsFromYmd(y: number, m: number, d: number): number {
  const dt = new Date(0)
  dt.setUTCFullYear(y, m - 1, d)
  return dt.getTime()
}

function daysInUtcMonth(year: number, zeroBasedMonth: number): number {
  const dt = new Date(0)
  dt.setUTCFullYear(year, zeroBasedMonth + 1, 0)
  return dt.getUTCDate()
}

export function addMonthsClampedYmd(start: YmdParts, monthsToAdd: number): YmdParts {
  const zeroBasedMonth = start.m - 1 + monthsToAdd
  const targetYear = start.y + Math.floor(zeroBasedMonth / 12)
  const targetMonth = ((zeroBasedMonth % 12) + 12) % 12
  const maxDay = daysInUtcMonth(targetYear, targetMonth)
  return {
    y: targetYear,
    m: targetMonth + 1,
    d: Math.min(start.d, maxDay),
  }
}

function addMonthsClampedUtc(start: YmdParts, monthsToAdd: number): number {
  const next = addMonthsClampedYmd(start, monthsToAdd)
  return utcMsFromYmd(next.y, next.m, next.d)
}

/**
 * Exact non-negative calendar difference (years, months, days) between two
 * calendar dates (order-independent). Uses clamped month addition in UTC so
 * month-end transitions like 2026-01-31 -> 2026-03-01 yield 0y 1m 1d (never
 * negative days) and DST transitions cannot skew the day count.
 */
export function diffCalendarYmd(
  a: YmdParts,
  b: YmdParts,
): { years: number; months: number; days: number } {
  const aMs = utcMsFromYmd(a.y, a.m, a.d)
  const bMs = utcMsFromYmd(b.y, b.m, b.d)
  const start = aMs <= bMs ? a : b
  const end = aMs <= bMs ? b : a
  const endMs = Math.max(aMs, bMs)

  let totalMonths = (end.y - start.y) * 12 + (end.m - start.m)
  let anchorMs = addMonthsClampedUtc(start, totalMonths)
  if (anchorMs > endMs) {
    totalMonths -= 1
    anchorMs = addMonthsClampedUtc(start, totalMonths)
  }

  const days = Math.max(0, Math.round((endMs - anchorMs) / 86_400_000))
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  return { years, months, days }
}
