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
  URL.revokeObjectURL(url)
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
