import {
  CalendarDays,
  Download,
  ExternalLink,
  Repeat,
  Search,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Freq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
type WeekdayCode = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU'

const WEEKDAYS: Array<{ code: WeekdayCode; jsDay: number; label: Record<LocaleId, string> }> = [
  { code: 'MO', jsDay: 1, label: { en: 'Mon', 'zh-CN': '周一', ja: '月' } },
  { code: 'TU', jsDay: 2, label: { en: 'Tue', 'zh-CN': '周二', ja: '火' } },
  { code: 'WE', jsDay: 3, label: { en: 'Wed', 'zh-CN': '周三', ja: '水' } },
  { code: 'TH', jsDay: 4, label: { en: 'Thu', 'zh-CN': '周四', ja: '木' } },
  { code: 'FR', jsDay: 5, label: { en: 'Fri', 'zh-CN': '周五', ja: '金' } },
  { code: 'SA', jsDay: 6, label: { en: 'Sat', 'zh-CN': '周六', ja: '土' } },
  { code: 'SU', jsDay: 0, label: { en: 'Sun', 'zh-CN': '周日', ja: '日' } },
]

const TIMEZONES = [
  'UTC',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Australia/Sydney',
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

function utf8CharByteLength(ch: string): number {
  const cp = ch.codePointAt(0) ?? 0
  if (cp <= 0x7f) return 1
  if (cp <= 0x7ff) return 2
  if (cp <= 0xffff) return 3
  return 4
}

function foldIcsLine(line: string): string {
  const parts: string[] = []
  let cur = ''
  let curBytes = 0

  for (const ch of line) {
    const chBytes = utf8CharByteLength(ch)
    if (curBytes + chBytes > 75 && cur.length > 0) {
      parts.push(cur)
      cur = ` ${ch}`
      curBytes = 1 + chBytes
    } else {
      cur += ch
      curBytes += chBytes
    }
  }
  if (cur.length > 0 || parts.length === 0) {
    parts.push(cur)
  }
  return parts.join('\r\n')
}

function addUtcDaysYmd(dateStr: string, days: number): string {
  const m = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return dateStr
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days))
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

function getTzOffsetMs(utcMs: number, tz: string): number {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
    const parts = dtf.formatToParts(new Date(utcMs))
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
    const asUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour') % 24,
      get('minute'),
      get('second'),
    )
    return asUtc - utcMs
  } catch {
    return 0
  }
}

function formatUntilUtcForTz(untilDate: string, tz: string): string {
  const m = untilDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return `${untilDate.replace(/-/g, '')}T235959Z`
  if (tz === 'UTC') {
    return `${m[1]}${m[2]}${m[3]}T235959Z`
  }
  const wallAsUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59)
  const offset1 = getTzOffsetMs(wallAsUtc, tz)
  const offset2 = getTzOffsetMs(wallAsUtc - offset1, tz)
  const dt = new Date(wallAsUtc - offset2)
  return `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}${pad2(dt.getUTCSeconds())}Z`
}

function formatDateCompact(dateStr: string, timeStr: string, allDay: boolean, isUtc: boolean): string {
  const d = dateStr.replace(/-/g, '')
  if (allDay) return d
  const t = `${timeStr.replace(/:/g, '')}00`
  return `${d}T${t}${isUtc ? 'Z' : ''}`
}

function computeNextOccurrences(params: {
  startDate: string
  startTime: string
  allDay: boolean
  recurring: boolean
  freq: Freq
  interval: number
  weekdays: WeekdayCode[]
  endMode: 'never' | 'count' | 'until'
  count: number
  untilDate: string
  limit?: number
}): Date[] {
  const [y, m, d] = params.startDate.split('-').map(Number)
  if (!y || !m || !d) return []
  const [hh, mm] = params.allDay ? [9, 0] : params.startTime.split(':').map(Number)
  const start = new Date(Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0))
  if (Number.isNaN(start.getTime())) return []

  if (!params.recurring) return [start]

  const maxOut = Math.min(
    params.limit ?? 10,
    params.endMode === 'count' ? Math.max(1, params.count) : 10,
  )
  const untilMs =
    params.endMode === 'until' && params.untilDate
      ? Date.parse(`${params.untilDate}T23:59:59Z`)
      : Number.POSITIVE_INFINITY
  const interval = Math.max(1, params.interval)
  const out: Date[] = []

  if (params.freq === 'DAILY') {
    let cur = new Date(start.getTime())
    for (let i = 0; i < 400 && out.length < maxOut; i++) {
      if (cur.getTime() > untilMs) break
      out.push(new Date(cur.getTime()))
      cur = new Date(cur.getTime() + interval * 86_400_000)
    }
  } else if (params.freq === 'WEEKLY') {
    const allowedOffsets = Array.from(
      new Set(
        (params.weekdays.length > 0 ? params.weekdays : ['MO']).map(
          (code) => WEEKDAYS.find((w) => w.code === code)?.jsDay ?? 1,
        ),
      ),
    )
      .map((jsDay) => (jsDay + 6) % 7)
      .sort((a, b) => a - b)

    const startMondayOffset = (start.getUTCDay() + 6) % 7
    const startWeekAnchor = start.getTime() - startMondayOffset * 86_400_000
    const startMs = start.getTime()

    for (let weekStep = 0; weekStep < 500 && out.length < maxOut; weekStep++) {
      const weekAnchor = startWeekAnchor + weekStep * interval * 7 * 86_400_000
      if (weekAnchor > untilMs) break
      for (const monOffset of allowedOffsets) {
        const candidateMs = weekAnchor + monOffset * 86_400_000
        if (candidateMs < startMs) continue
        if (candidateMs > untilMs) break
        out.push(new Date(candidateMs))
        if (out.length >= maxOut) break
      }
    }
  } else if (params.freq === 'MONTHLY') {
    for (let step = 0; step < 500 && out.length < maxOut; step++) {
      const totalMonths = m - 1 + step * interval
      const ty = y + Math.floor(totalMonths / 12)
      const tm = totalMonths % 12
      const daysInMonth = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate()
      if (d > daysInMonth) {
        if (Date.UTC(ty, tm, 1) > untilMs) break
        continue
      }
      const cand = new Date(Date.UTC(ty, tm, d, hh || 0, mm || 0, 0))
      if (cand.getTime() > untilMs) break
      out.push(cand)
    }
  } else if (params.freq === 'YEARLY') {
    for (let step = 0; step < 400 && out.length < maxOut; step++) {
      const ty = y + step * interval
      const daysInMonth = new Date(Date.UTC(ty, m, 0)).getUTCDate()
      if (d > daysInMonth) {
        if (Date.UTC(ty, m - 1, 1) > untilMs) break
        continue
      }
      const cand = new Date(Date.UTC(ty, m - 1, d, hh || 0, mm || 0, 0))
      if (cand.getTime() > untilMs) break
      out.push(cand)
    }
  }

  return out
}

interface ParsedIcsSummary {
  summary: string
  dtstart: string
  dtend: string
  location: string
  rrule: string
  description: string
  attendees: string[]
  alarm: string
}

function splitIcsContentLine(line: string): { name: string; value: string } | null {
  let inQuotes = false
  let colonIdx = -1
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === ':' && !inQuotes) {
      colonIdx = i
      break
    }
  }
  if (colonIdx === -1) return null
  const header = line.slice(0, colonIdx)
  const semiIdx = header.indexOf(';')
  const name = (semiIdx === -1 ? header : header.slice(0, semiIdx)).trim().toUpperCase()
  const value = line.slice(colonIdx + 1)
  return { name, value }
}

function unescapeIcsText(s: string): string {
  return s.replace(/\\([\\,;nN])/g, (_, ch: string) => {
    if (ch === 'n' || ch === 'N') return '\n'
    return ch
  })
}

function parseIcsOrRrule(raw: string): ParsedIcsSummary {
  const unfolded = raw.replace(/\r?\n[ \t]/g, '')
  const lines = unfolded.split(/\r?\n/).map((l) => l.trim())
  const res: ParsedIcsSummary = {
    summary: '',
    dtstart: '',
    dtend: '',
    location: '',
    rrule: '',
    description: '',
    attendees: [],
    alarm: '',
  }

  let inValarm = false
  for (const line of lines) {
    if (!line) continue
    if (/^BEGIN:VALARM$/i.test(line)) {
      inValarm = true
      continue
    }
    if (/^END:VALARM$/i.test(line)) {
      inValarm = false
      continue
    }
    if (/^FREQ=/i.test(line)) {
      res.rrule = line.trim()
      continue
    }
    const parsed = splitIcsContentLine(line)
    if (!parsed) continue
    const { name, value } = parsed
    if (inValarm) {
      if (name === 'TRIGGER' && !res.alarm) res.alarm = value.trim()
      continue
    }
    if (name === 'RRULE') res.rrule = value.trim()
    else if (name === 'SUMMARY') res.summary = unescapeIcsText(value)
    else if (name === 'DTSTART') res.dtstart = value.trim()
    else if (name === 'DTEND') res.dtend = value.trim()
    else if (name === 'LOCATION') res.location = unescapeIcsText(value)
    else if (name === 'DESCRIPTION') res.description = unescapeIcsText(value)
    else if (name === 'ATTENDEE') res.attendees.push(value.trim().replace(/^mailto:/i, ''))
    else if (name === 'TRIGGER') res.alarm = value.trim()
  }

  return res
}

const COPY: Record<
  LocaleId,
  {
    tabBuilder: string
    tabInspector: string
    eventTitle: string
    summaryLabel: string
    locationLabel: string
    descLabel: string
    startDateLabel: string
    startTimeLabel: string
    endDateLabel: string
    endTimeLabel: string
    allDayLabel: string
    tzLabel: string
    alarmLabel: string
    attendeesLabel: string
    rruleTitle: string
    recurringToggle: string
    freqLabel: string
    intervalLabel: string
    weekdaysLabel: string
    endCondLabel: string
    countLabel: string
    untilLabel: string
    previewTitle: string
    exportTitle: string
    downloadIcs: string
    googleCal: string
    inspectorTitle: string
    inspectorLabel: string
    presetStandup: string
    presetRelease: string
    presetBilling: string
  }
> = {
  en: {
    tabBuilder: 'ICS & RRULE Builder',
    tabInspector: 'ICS / RRULE Inspector',
    eventTitle: 'Calendar Event Details (RFC 5545)',
    summaryLabel: 'Event Title (SUMMARY)',
    locationLabel: 'Location / Meeting Link',
    descLabel: 'Description / Agenda',
    startDateLabel: 'Start Date',
    startTimeLabel: 'Start Time',
    endDateLabel: 'End Date',
    endTimeLabel: 'End Time',
    allDayLabel: 'All-day event',
    tzLabel: 'Timezone',
    alarmLabel: 'Reminder (VALARM)',
    attendeesLabel: 'Attendees (emails, comma-separated)',
    rruleTitle: 'Recurrence Rule (RRULE)',
    recurringToggle: 'Enable recurring schedule',
    freqLabel: 'Frequency',
    intervalLabel: 'Repeat Every',
    weekdaysLabel: 'Repeat on Weekdays',
    endCondLabel: 'End Condition',
    countLabel: 'Occurrences (COUNT)',
    untilLabel: 'Until Date (UNTIL)',
    previewTitle: 'Upcoming Occurrences Preview',
    exportTitle: 'Generated .ics File & Quick Links',
    downloadIcs: 'Download .ics',
    googleCal: 'Google Calendar',
    inspectorTitle: 'Parse Existing .ics or RRULE String',
    inspectorLabel: 'Paste VEVENT .ics text or RRULE:FREQ=...',
    presetStandup: 'Weekly Standup',
    presetRelease: 'Monthly Release',
    presetBilling: 'Annual Renewal',
  },
  'zh-CN': {
    tabBuilder: 'ICS 与 RRULE 生成器',
    tabInspector: 'ICS / RRULE 解析器',
    eventTitle: '日历事件基础信息 (RFC 5545)',
    summaryLabel: '事件标题 (SUMMARY)',
    locationLabel: '地点 / 会议链接',
    descLabel: '日程说明 / 议程',
    startDateLabel: '开始日期',
    startTimeLabel: '开始时间',
    endDateLabel: '结束日期',
    endTimeLabel: '结束时间',
    allDayLabel: '全天事件',
    tzLabel: '时区 (TZID)',
    alarmLabel: '提前提醒 (VALARM)',
    attendeesLabel: '参与人邮箱（逗号分隔）',
    rruleTitle: '周期重复规则 (RRULE)',
    recurringToggle: '开启周期性重复日程',
    freqLabel: '重复频率',
    intervalLabel: '间隔周期',
    weekdaysLabel: '每周重复星期',
    endCondLabel: '结束条件',
    countLabel: '重复次数 (COUNT)',
    untilLabel: '截止日期 (UNTIL)',
    previewTitle: '未来重复触发日期预览',
    exportTitle: '生成的 .ics 文件与快捷导入',
    downloadIcs: '下载 .ics 文件',
    googleCal: '添加到 Google 日历',
    inspectorTitle: '解析已有 .ics 日历文件或 RRULE 字符串',
    inspectorLabel: '粘贴 .ics 内容或 RRULE:FREQ=... 表达式',
    presetStandup: '每周例会',
    presetRelease: '月度发版',
    presetBilling: '年度续费提醒',
  },
  ja: {
    tabBuilder: 'ICS & RRULE ビルダー',
    tabInspector: 'ICS / RRULE 解析',
    eventTitle: 'カレンダー予定の詳細 (RFC 5545)',
    summaryLabel: '予定タイトル (SUMMARY)',
    locationLabel: '場所 / 会議 URL',
    descLabel: '説明・アジェンダ',
    startDateLabel: '開始日',
    startTimeLabel: '開始時刻',
    endDateLabel: '終了日',
    endTimeLabel: '終了時刻',
    allDayLabel: '終日イベント',
    tzLabel: 'タイムゾーン',
    alarmLabel: 'リマインダー (VALARM)',
    attendeesLabel: '参加者メール（カンマ区切り）',
    rruleTitle: '繰り返しルール (RRULE)',
    recurringToggle: '繰り返しスケジュールを有効化',
    freqLabel: '頻度',
    intervalLabel: '間隔',
    weekdaysLabel: '繰り返す曜日',
    endCondLabel: '終了条件',
    countLabel: '回数指定 (COUNT)',
    untilLabel: '終了日指定 (UNTIL)',
    previewTitle: '今後の発生日時プレビュー',
    exportTitle: '生成された .ics ファイル＆リンク',
    downloadIcs: '.ics をダウンロード',
    googleCal: 'Google カレンダーに追加',
    inspectorTitle: '既存の .ics / RRULE 文字列を解析',
    inspectorLabel: '.ics テキストまたは RRULE:FREQ=... を貼り付け',
    presetStandup: '週次定例',
    presetRelease: '月次リリース',
    presetBilling: '年次更新',
  },
}

export function IcalRruleGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'builder' | 'inspector'>('builder')

  const [summary, setSummary] = useState('Engineering Architecture Sync')
  const [location, setLocation] = useState('https://meet.example.com/arch-sync')
  const [description, setDescription] = useState(
    'Weekly review of RFCs, performance budgets, and upcoming releases.',
  )
  const [startDate, setStartDate] = useState('2026-12-14')
  const [startTime, setStartTime] = useState('10:00')
  const [endDate, setEndDate] = useState('2026-12-14')
  const [endTime, setEndTime] = useState('11:00')
  const [allDay, setAllDay] = useState(false)
  const [tz, setTz] = useState('Asia/Shanghai')
  const [alarmMins, setAlarmMins] = useState<number>(15)
  const [attendees, setAttendees] = useState('alice@example.com, bob@example.com')

  // RRULE state
  const [recurring, setRecurring] = useState(true)
  const [freq, setFreq] = useState<Freq>('WEEKLY')
  const [interval, setInterval] = useState(1)
  const [weekdays, setWeekdays] = useState<WeekdayCode[]>(['MO', 'TH'])
  const [endMode, setEndMode] = useState<'never' | 'count' | 'until'>('count')
  const [count, setCount] = useState(12)
  const [untilDate, setUntilDate] = useState('2027-06-30')

  const [inspectInput, setInspectInput] = useState('')

  const rruleString = useMemo(() => {
    if (!recurring) return ''
    const parts: string[] = [`FREQ=${freq}`]
    if (interval > 1) parts.push(`INTERVAL=${interval}`)
    if (freq === 'WEEKLY' && weekdays.length > 0) {
      parts.push(`BYDAY=${weekdays.join(',')}`)
    }
    if (endMode === 'count') {
      parts.push(`COUNT=${Math.max(1, count)}`)
    } else if (endMode === 'until' && untilDate) {
      if (allDay) {
        parts.push(`UNTIL=${untilDate.replace(/-/g, '')}`)
      } else {
        parts.push(`UNTIL=${formatUntilUtcForTz(untilDate, tz)}`)
      }
    }
    return parts.join(';')
  }, [recurring, freq, interval, weekdays, endMode, count, untilDate, allDay, tz])

  const occurrences = useMemo(
    () =>
      computeNextOccurrences({
        startDate,
        startTime,
        allDay,
        recurring,
        freq,
        interval,
        weekdays,
        endMode,
        count,
        untilDate,
        limit: 10,
      }),
    [startDate, startTime, allDay, recurring, freq, interval, weekdays, endMode, count, untilDate],
  )

  const icsContent = useMemo(() => {
    const isUtc = tz === 'UTC'
    const dtStartVal = formatDateCompact(startDate, startTime, allDay, isUtc)
    const effectiveEndDate = allDay
      ? addUtcDaysYmd(endDate && endDate >= startDate ? endDate : startDate, 1)
      : endDate || startDate
    const dtEndVal = formatDateCompact(effectiveEndDate, endTime, allDay, isUtc)
    const dtStamp = `${startDate.replace(/-/g, '')}T000000Z`
    const uid = `panetool-${startDate.replace(/-/g, '')}-${summary.length}@panetool.com`

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PaneTool//iCalendar RRULE Builder//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
    ]

    if (allDay) {
      lines.push(`DTSTART;VALUE=DATE:${dtStartVal}`)
      lines.push(`DTEND;VALUE=DATE:${dtEndVal}`)
    } else if (isUtc) {
      lines.push(`DTSTART:${dtStartVal}`)
      lines.push(`DTEND:${dtEndVal}`)
    } else {
      lines.push(`DTSTART;TZID=${tz}:${dtStartVal}`)
      lines.push(`DTEND;TZID=${tz}:${dtEndVal}`)
    }

    if (rruleString) lines.push(`RRULE:${rruleString}`)
    lines.push(`SUMMARY:${escapeIcsText(summary || 'Untitled Event')}`)
    if (location.trim()) lines.push(`LOCATION:${escapeIcsText(location.trim())}`)
    if (description.trim()) lines.push(`DESCRIPTION:${escapeIcsText(description.trim())}`)
    lines.push('STATUS:CONFIRMED')

    for (const email of attendees
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      lines.push(`ATTENDEE;RSVP=TRUE:mailto:${email}`)
    }

    if (alarmMins > 0) {
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push(`DESCRIPTION:${escapeIcsText(summary || 'Reminder')}`)
      lines.push(`TRIGGER:-PT${alarmMins}M`)
      lines.push('END:VALARM')
    }

    lines.push('END:VEVENT')
    lines.push('END:VCALENDAR')

    return lines.map(foldIcsLine).join('\r\n')
  }, [
    summary,
    location,
    description,
    startDate,
    startTime,
    endDate,
    endTime,
    allDay,
    tz,
    alarmMins,
    attendees,
    rruleString,
  ])

  const googleCalUrl = useMemo(() => {
    const dtStart = formatDateCompact(startDate, startTime, allDay, false)
    const effectiveEndDate = allDay
      ? addUtcDaysYmd(endDate && endDate >= startDate ? endDate : startDate, 1)
      : endDate || startDate
    const dtEnd = formatDateCompact(effectiveEndDate, endTime, allDay, false)
    const qs = new URLSearchParams({
      action: 'TEMPLATE',
      text: summary || 'Event',
      dates: `${dtStart}/${dtEnd}`,
      details: description,
      location,
      ctz: tz,
    })
    if (rruleString) qs.set('recur', `RRULE:${rruleString}`)
    return `https://calendar.google.com/calendar/render?${qs.toString()}`
  }, [summary, startDate, startTime, endDate, endTime, allDay, description, location, tz, rruleString])

  const handleDownloadIcs = () => {
    if (typeof window === 'undefined') return
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const slug = (summary || 'event')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const a = document.createElement('a')
    a.href = url
    a.download = `${slug || 'event'}.ics`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const toggleWeekday = (code: WeekdayCode) => {
    setWeekdays((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code],
    )
  }

  const inspected = useMemo(() => parseIcsOrRrule(inspectInput || icsContent), [inspectInput, icsContent])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="ICALENDAR & RRULE"
        title={tab === 'builder' ? copy.eventTitle : copy.inspectorTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={tab === 'builder' ? 'primary' : 'ghost'}
              onClick={() => setTab('builder')}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {copy.tabBuilder}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={tab === 'inspector' ? 'primary' : 'ghost'}
              onClick={() => {
                if (!inspectInput) setInspectInput(icsContent)
                setTab('inspector')
              }}
            >
              <Search className="h-3.5 w-3.5" />
              {copy.tabInspector}
            </ToolButton>
          </div>
        }
      >
        {tab === 'builder' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSummary('Daily / Weekly Standup')
                  setRecurring(true)
                  setFreq('WEEKLY')
                  setInterval(1)
                  setWeekdays(['MO', 'TU', 'WE', 'TH', 'FR'])
                  setEndMode('count')
                  setCount(20)
                  setAllDay(false)
                }}
              >
                <Sparkles className="h-3 w-3" />
                {copy.presetStandup}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSummary('Monthly Production Release')
                  setRecurring(true)
                  setFreq('MONTHLY')
                  setInterval(1)
                  setEndMode('count')
                  setCount(12)
                  setAllDay(false)
                }}
              >
                <Sparkles className="h-3 w-3" />
                {copy.presetRelease}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSummary('SSL / Domain Annual Renewal')
                  setRecurring(true)
                  setFreq('YEARLY')
                  setInterval(1)
                  setEndMode('never')
                  setAllDay(true)
                }}
              >
                <Sparkles className="h-3 w-3" />
                {copy.presetBilling}
              </ToolButton>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ToolField label={copy.summaryLabel}>
                <ToolInput value={summary} onChange={(e) => setSummary(e.target.value)} />
              </ToolField>
              <ToolField label={copy.locationLabel}>
                <ToolInput value={location} onChange={(e) => setLocation(e.target.value)} />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ToolField label={copy.startDateLabel}>
                <ToolInput
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    if (endDate < e.target.value) setEndDate(e.target.value)
                  }}
                />
              </ToolField>
              {!allDay && (
                <ToolField label={copy.startTimeLabel}>
                  <ToolInput
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </ToolField>
              )}
              <ToolField label={copy.endDateLabel}>
                <ToolInput
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </ToolField>
              {!allDay && (
                <ToolField label={copy.endTimeLabel}>
                  <ToolInput
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </ToolField>
              )}
            </div>

            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
              <div className="pb-1">
                <ToolToggle checked={allDay} onChange={setAllDay} label={copy.allDayLabel} />
              </div>
              <ToolField label={copy.tzLabel}>
                <ToolSelect value={tz} onChange={(e) => setTz(e.target.value)}>
                  {TIMEZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.alarmLabel}>
                <ToolSelect
                  value={alarmMins}
                  onChange={(e) => setAlarmMins(Number(e.target.value))}
                >
                  <option value={0}>None</option>
                  <option value={5}>5 min before</option>
                  <option value={15}>15 min before</option>
                  <option value={30}>30 min before</option>
                  <option value={60}>1 hour before</option>
                  <option value={1440}>1 day before</option>
                </ToolSelect>
              </ToolField>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ToolField label={copy.attendeesLabel}>
                <ToolInput
                  value={attendees}
                  className="pt-mono text-xs"
                  onChange={(e) => setAttendees(e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.descLabel}>
                <ToolInput value={description} onChange={(e) => setDescription(e.target.value)} />
              </ToolField>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <ToolField label={copy.inspectorLabel}>
              <ToolTextarea
                rows={8}
                className="pt-mono text-xs"
                value={inspectInput}
                onChange={(e) => setInspectInput(e.target.value)}
              />
            </ToolField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <StatTile label="SUMMARY" value={inspected.summary || '—'} />
              <StatTile label="RRULE" value={inspected.rrule || 'None'} />
              <StatTile label="DTSTART" value={inspected.dtstart || '—'} />
              <StatTile label="DTEND" value={inspected.dtend || '—'} />
            </div>

            {(inspected.location || inspected.attendees.length > 0 || inspected.alarm) && (
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 p-3 text-xs space-y-1.5">
                {inspected.location && (
                  <div>
                    <span className="pt-label mr-2">LOCATION:</span>
                    <span className="pt-mono text-[var(--pt-ink)]">{inspected.location}</span>
                  </div>
                )}
                {inspected.alarm && (
                  <div>
                    <span className="pt-label mr-2">VALARM TRIGGER:</span>
                    <span className="pt-mono text-[var(--pt-ink)]">{inspected.alarm}</span>
                  </div>
                )}
                {inspected.attendees.length > 0 && (
                  <div>
                    <span className="pt-label mr-2">ATTENDEES:</span>
                    <span className="pt-mono text-[var(--pt-ink)]">
                      {inspected.attendees.join(', ')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </ToolPanel>

      {tab === 'builder' && (
        <>
          <ToolPanel
            eyebrow="RECURRENCE"
            title={copy.rruleTitle}
            actions={
              rruleString ? (
                <div className="flex items-center gap-1.5">
                  <ToolBadge tone="accent">
                    <Repeat className="h-3 w-3" />
                    RRULE
                  </ToolBadge>
                  <CopyButton value={`RRULE:${rruleString}`} />
                </div>
              ) : null
            }
          >
            <div className="space-y-4">
              <ToolToggle
                checked={recurring}
                onChange={setRecurring}
                label={copy.recurringToggle}
              />

              {recurring && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <ToolField label={copy.freqLabel}>
                      <ToolSelect
                        value={freq}
                        onChange={(e) => setFreq(e.target.value as Freq)}
                      >
                        <option value="DAILY">DAILY</option>
                        <option value="WEEKLY">WEEKLY</option>
                        <option value="MONTHLY">MONTHLY</option>
                        <option value="YEARLY">YEARLY</option>
                      </ToolSelect>
                    </ToolField>
                    <ToolField label={copy.intervalLabel}>
                      <ToolInput
                        type="number"
                        min={1}
                        max={99}
                        value={interval}
                        onChange={(e) => setInterval(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </ToolField>
                    <ToolField label={copy.endCondLabel}>
                      <ToolSelect
                        value={endMode}
                        onChange={(e) =>
                          setEndMode(e.target.value as 'never' | 'count' | 'until')
                        }
                      >
                        <option value="never">Never</option>
                        <option value="count">After N occurrences</option>
                        <option value="until">Until date</option>
                      </ToolSelect>
                    </ToolField>
                  </div>

                  {freq === 'WEEKLY' && (
                    <div>
                      <div className="pt-label mb-2">{copy.weekdaysLabel}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAYS.map((wd) => (
                          <WeekdayChip
                            key={wd.code}
                            wd={wd}
                            active={weekdays.includes(wd.code)}
                            onClick={() => toggleWeekday(wd.code)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {endMode === 'count' && (
                    <div className="max-w-xs">
                      <ToolField label={copy.countLabel}>
                        <ToolInput
                          type="number"
                          min={1}
                          max={500}
                          value={count}
                          onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
                        />
                      </ToolField>
                    </div>
                  )}

                  {endMode === 'until' && (
                    <div className="max-w-xs">
                      <ToolField label={copy.untilLabel}>
                        <ToolInput
                          type="date"
                          value={untilDate}
                          onChange={(e) => setUntilDate(e.target.value)}
                        />
                      </ToolField>
                    </div>
                  )}

                  <CodeOutput value={`RRULE:${rruleString}`} />
                </>
              )}

              <div>
                <div className="pt-label mb-2">
                  {copy.previewTitle} ({occurrences.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {occurrences.map((dt, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs text-[var(--pt-ink)]"
                    >
                      #{idx + 1} {dt.getUTCFullYear()}-{pad2(dt.getUTCMonth() + 1)}-
                      {pad2(dt.getUTCDate())}
                      {allDay ? '' : ` ${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}`}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow="EXPORT .ICS"
            title={copy.exportTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton size="sm" variant="primary" onClick={handleDownloadIcs}>
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadIcs}
                </ToolButton>
                <a
                  href={googleCalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {copy.googleCal}
                </a>
                <CopyButton value={icsContent} />
              </div>
            }
          >
            <CodeOutput value={icsContent} copyable={false} />
          </ToolPanel>
        </>
      )}
    </div>
  )
}

function WeekdayChip({
  wd,
  active,
  onClick,
}: {
  wd: { code: WeekdayCode; label: Record<LocaleId, string> }
  active: boolean
  onClick: () => void
}) {
  const label = useLocalizedCopy(wd.label)
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer rounded-full border px-3 py-1 pt-mono text-xs font-semibold transition-colors ${
        active
          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
      }`}
    >
      {label}
    </button>
  )
}
