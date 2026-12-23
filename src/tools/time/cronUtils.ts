export const MONTH_NAMES: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
}

export const DOW_NAMES: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
}

export function resolveWeekdayIndex(raw: string): number | null {
  if (/^[0-7]$/.test(raw)) {
    const n = Number(raw)
    return n === 7 ? 0 : n
  }
  const upper = raw.toUpperCase()
  return upper in DOW_NAMES ? DOW_NAMES[upper] : null
}

export function parseCronField(
  field: string,
  min: number,
  max: number,
  options?: { names?: Record<string, number>; wrapSevenToZero?: boolean },
): Set<number> | null {
  const out = new Set<number>()
  const upperBound = options?.wrapSevenToZero ? 7 : max

  const parseToken = (
    rawToken: string,
    isRangeEnd: boolean,
    rangeStart?: number,
  ): number | null => {
    const token = rawToken.trim()
    if (!token) return null
    const upper = token.toUpperCase()
    if (options?.names && upper in options.names) {
      if (
        options.wrapSevenToZero &&
        isRangeEnd &&
        upper === 'SUN' &&
        rangeStart !== undefined &&
        rangeStart > 0
      ) {
        return 7
      }
      return options.names[upper]
    }
    if (!/^\d+$/.test(token)) return null
    const val = Number(token)
    if (!Number.isInteger(val) || val < min || val > upperBound) return null
    return val
  }

  for (const rawPart of field.split(',')) {
    const part = rawPart.trim()
    if (!part) return null
    const slashParts = part.split('/')
    if (slashParts.length > 2) return null
    const rangeStr = slashParts[0].trim()
    const hasStep = slashParts.length === 2
    let step = 1
    if (hasStep) {
      const stepStr = slashParts[1].trim()
      if (!/^\d+$/.test(stepStr)) return null
      step = Number(stepStr)
      if (!Number.isInteger(step) || step <= 0) return null
    }

    let start = min
    let end = max
    if (rangeStr !== '*') {
      if (rangeStr.includes('-')) {
        const dashParts = rangeStr.split('-')
        if (dashParts.length !== 2) return null
        const a = parseToken(dashParts[0], false)
        if (a === null) return null
        const b = parseToken(dashParts[1], true, a)
        if (b === null || a > b) return null
        start = a
        end = b
      } else {
        const val = parseToken(rangeStr, false)
        if (val === null) return null
        start = val
        end = hasStep ? (val > max ? val : max) : val
      }
    }
    for (let v = start; v <= end; v += step) {
      out.add(options?.wrapSevenToZero && v === 7 ? 0 : v)
    }
  }
  return out.size > 0 ? out : null
}

export interface ParsedCronSchedule {
  mins: Set<number>
  hours: Set<number>
  doms: Set<number>
  mons: Set<number>
  dows: Set<number>
  isDayOr: boolean
  parts: [string, string, string, string, string]
}

export function parseCronExpression(expr: string): ParsedCronSchedule | 'field_count' | 'syntax' {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) return 'field_count'
  const [mStr, hStr, domStr, monStr, dowStr] = parts
  const mins = parseCronField(mStr, 0, 59)
  const hours = parseCronField(hStr, 0, 23)
  const doms = parseCronField(domStr, 1, 31)
  const mons = parseCronField(monStr, 1, 12, { names: MONTH_NAMES })
  const dows = parseCronField(dowStr, 0, 6, { names: DOW_NAMES, wrapSevenToZero: true })

  if (!mins || !hours || !doms || !mons || !dows) return 'syntax'

  // Standard Vixie/POSIX cron semantics: when both day-of-month and day-of-week
  // are restricted (neither starts with '*'), a date matches if EITHER matches (OR).
  const domWild = domStr.startsWith('*')
  const dowWild = dowStr.startsWith('*')
  const isDayOr = !domWild && !dowWild

  return {
    mins,
    hours,
    doms,
    mons,
    dows,
    isDayOr,
    parts: [mStr, hStr, domStr, monStr, dowStr],
  }
}

export function computeNextCronRuns(
  schedule: ParsedCronSchedule,
  fromDate: Date = new Date(),
  count = 8,
): Date[] {
  const fromMs = fromDate.getTime()
  if (!Number.isFinite(fromMs) || count <= 0) return []

  const runs: Date[] = []
  const startMs = Math.floor(fromMs / 60_000) * 60_000 + 60_000
  const endMs = new Date(
    fromDate.getFullYear() + 1,
    fromDate.getMonth(),
    fromDate.getDate(),
    fromDate.getHours(),
    fromDate.getMinutes(),
    fromDate.getSeconds(),
    fromDate.getMilliseconds(),
  ).getTime()

  const cursor = new Date(startMs)
  while (cursor.getTime() <= endMs && runs.length < count) {
    const domMatch = schedule.doms.has(cursor.getDate())
    const dowMatch = schedule.dows.has(cursor.getDay())
    const dayMatch = schedule.isDayOr ? domMatch || dowMatch : domMatch && dowMatch
    if (
      schedule.mons.has(cursor.getMonth() + 1) &&
      dayMatch &&
      schedule.hours.has(cursor.getHours()) &&
      schedule.mins.has(cursor.getMinutes())
    ) {
      runs.push(new Date(cursor.getTime()))
    }
    cursor.setTime(cursor.getTime() + 60_000)
  }
  return runs
}
