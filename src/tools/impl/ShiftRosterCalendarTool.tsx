import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ShiftKind = 'day' | 'evening' | 'night' | 'off' | 'oncall'

interface ShiftDef {
  kind: ShiftKind
  label: Record<LocaleId, string>
  short: Record<LocaleId, string>
  hours: number
  start: string
  end: string
  bg: string
  fg: string
}

const SHIFT_DEFS: Record<ShiftKind, ShiftDef> = {
  day: {
    kind: 'day',
    label: { en: 'Day Shift', 'zh-CN': '早班 / 白班', ja: '日勤' },
    short: { en: 'DAY', 'zh-CN': '早班', ja: '日勤' },
    hours: 8,
    start: '08:00',
    end: '16:00',
    bg: '#dbeafe',
    fg: '#1e40af',
  },
  evening: {
    kind: 'evening',
    label: { en: 'Evening / Swing', 'zh-CN': '中班 / 晚班', ja: '準夜勤' },
    short: { en: 'EVE', 'zh-CN': '中班', ja: '準夜' },
    hours: 8,
    start: '16:00',
    end: '00:00',
    bg: '#fef3c7',
    fg: '#92400e',
  },
  night: {
    kind: 'night',
    label: { en: 'Night Shift', 'zh-CN': '夜班 / 大夜', ja: '夜勤' },
    short: { en: 'NGT', 'zh-CN': '夜班', ja: '夜勤' },
    hours: 12,
    start: '20:00',
    end: '08:00',
    bg: '#e0e7ff',
    fg: '#3730a3',
  },
  off: {
    kind: 'off',
    label: { en: 'Rest / Off', 'zh-CN': '休息日', ja: '休み' },
    short: { en: 'OFF', 'zh-CN': '休', ja: '休' },
    hours: 0,
    start: '',
    end: '',
    bg: '#dcfce7',
    fg: '#166534',
  },
  oncall: {
    kind: 'oncall',
    label: { en: 'On-Call / Standby', 'zh-CN': '值班 / 待命', ja: '当直・待機' },
    short: { en: 'CALL', 'zh-CN': '值班', ja: '当直' },
    hours: 12,
    start: '09:00',
    end: '21:00',
    bg: '#fce7f3',
    fg: '#9d174d',
  },
}

const SHIFT_ORDER: ShiftKind[] = ['day', 'evening', 'night', 'off', 'oncall']

const PRESETS: Array<{
  id: string
  label: Record<LocaleId, string>
  cycle: ShiftKind[]
}> = [
  {
    id: '4on2off',
    label: { en: '4 On / 2 Off (6d)', 'zh-CN': '做四休二 (6天循环)', ja: '4勤2休 (6日周期)' },
    cycle: ['day', 'day', 'day', 'day', 'off', 'off'],
  },
  {
    id: '2d2n4off',
    label: { en: '2 Day · 2 Night · 4 Off (8d)', 'zh-CN': '两白两夜四休 (8天循环)', ja: '日2・夜2・休4 (8日)' },
    cycle: ['day', 'day', 'night', 'night', 'off', 'off', 'off', 'off'],
  },
  {
    id: '3shift',
    label: { en: '3-Shift Rotation (8d)', 'zh-CN': '三班倒 (早2中2夜2休2)', ja: '3交代制 (日2準2夜2休2)' },
    cycle: ['day', 'day', 'evening', 'evening', 'night', 'night', 'off', 'off'],
  },
  {
    id: '2on2off',
    label: { en: '2 On / 2 Off (4d)', 'zh-CN': '做二休二 (4天循环)', ja: '2勤2休 (4日周期)' },
    cycle: ['day', 'day', 'off', 'off'],
  },
  {
    id: 'dupont',
    label: { en: 'DuPont 12h (28d)', 'zh-CN': '杜邦 12h 排班 (28天)', ja: 'デュポン12h (28日)' },
    cycle: [
      'night', 'night', 'night', 'night', 'off', 'off', 'off',
      'day', 'day', 'day', 'off', 'night', 'night', 'night',
      'off', 'off', 'off', 'day', 'day', 'day', 'day',
      'off', 'off', 'off', 'off', 'off', 'off', 'off',
    ],
  },
]

const WEEKDAYS: Record<LocaleId, string[]> = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  'zh-CN': ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
  ja: ['月', '火', '水', '木', '金', '土', '日'],
}

function toIsoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function parseIsoDateUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return Date.UTC(2026, 0, 1)
  return Date.UTC(y, m - 1, d)
}

function shiftForDate(iso: string, anchorIso: string, cycle: ShiftKind[]): { kind: ShiftKind; dayIndex: number } {
  if (cycle.length === 0) return { kind: 'off', dayIndex: 0 }
  const diffDays = Math.round((parseIsoDateUtc(iso) - parseIsoDateUtc(anchorIso)) / 86400000)
  const mod = ((diffDays % cycle.length) + cycle.length) % cycle.length
  return { kind: cycle[mod], dayIndex: mod }
}

function formatIcsDate(y: number, m: number, d: number): string {
  return `${y}${String(m + 1).padStart(2, '0')}${String(d).padStart(2, '0')}`
}

const COPY: Record<
  LocaleId,
  {
    configTitle: string
    presetsLabel: string
    anchorDate: string
    cycleEditor: string
    cycleHint: string
    addDay: string
    lookupTitle: string
    lookupDate: string
    lookupResult: string
    cyclePos: string
    calendarTitle: string
    exportIcs: string
    exportCsv: string
    icsMonths: string
    statWorkDays: string
    statOffDays: string
    statEstHours: string
    todayBtn: string
  }
> = {
  en: {
    configTitle: 'Rotation Pattern & Start Date',
    presetsLabel: 'Common Shift Presets',
    anchorDate: 'Cycle Day 1 Start Date',
    cycleEditor: 'Repeating Cycle Slots',
    cycleHint: 'Click any slot to cycle shift type (Day → Evening → Night → Off → On-Call).',
    addDay: 'Add Day',
    lookupTitle: 'Quick Future Date Lookup',
    lookupDate: 'Check Any Date',
    lookupResult: 'Scheduled Shift',
    cyclePos: 'Cycle Position',
    calendarTitle: 'Monthly Shift Calendar',
    exportIcs: 'Export .ics Calendar',
    exportCsv: 'Export CSV',
    icsMonths: 'Export Range',
    statWorkDays: 'Work Days (Month)',
    statOffDays: 'Rest Days (Month)',
    statEstHours: 'Est. Hours (Month)',
    todayBtn: 'Today',
  },
  'zh-CN': {
    configTitle: '排班循环周期与起始日',
    presetsLabel: '常见倒班模板',
    anchorDate: '循环第 1 天起始日期',
    cycleEditor: '自定义循环班次序列',
    cycleHint: '点击任意方块即可切换班次类型（早班 → 中班 → 夜班 → 休 → 值班）。',
    addDay: '增加一天',
    lookupTitle: '任意未来日期速查',
    lookupDate: '选择查询日期（如节假日）',
    lookupResult: '当日班次',
    cyclePos: '周期位置',
    calendarTitle: '月度排班日历',
    exportIcs: '导出 .ics 日历订阅',
    exportCsv: '导出 CSV',
    icsMonths: '导出时长',
    statWorkDays: '本月上班天数',
    statOffDays: '本月休息天数',
    statEstHours: '本月预估工时',
    todayBtn: '回到本月',
  },
  ja: {
    configTitle: 'シフト周期・基準日設定',
    presetsLabel: '定番シフトテンプレート',
    anchorDate: '周期1日目の開始日',
    cycleEditor: '繰り返しサイクル設定',
    cycleHint: '各日をクリックして勤務区分を切り替えられます（日勤→準夜→夜勤→休→当直）。',
    addDay: '日を追加',
    lookupTitle: '指定日のシフト検索',
    lookupDate: '確認したい日付',
    lookupResult: '予定シフト',
    cyclePos: '周期位置',
    calendarTitle: '月間シフトカレンダー',
    exportIcs: '.ics カレンダー保存',
    exportCsv: 'CSV 保存',
    icsMonths: '書き出し期間',
    statWorkDays: '今月の出勤日数',
    statOffDays: '今月の休日数',
    statEstHours: '今月の推定労働時間',
    todayBtn: '今月',
  },
}

export function ShiftRosterCalendarTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const now = new Date()
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate())

  const [anchorDate, setAnchorDate] = useState(todayIso)
  const [cycle, setCycle] = useState<ShiftKind[]>(PRESETS[1].cycle)
  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [lookupDate, setLookupDate] = useState(() => {
    const future = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    return toIsoDate(future.getFullYear(), future.getMonth(), future.getDate())
  })
  const [exportMonths, setExportMonths] = useState(3)

  const monthCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1)
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7
    const cells: Array<{ iso: string; day: number; inMonth: boolean; shift: ShiftKind }> = []

    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate()
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthDays - i
      const py = viewMonth === 0 ? viewYear - 1 : viewYear
      const pm = viewMonth === 0 ? 11 : viewMonth - 1
      const iso = toIsoDate(py, pm, d)
      cells.push({ iso, day: d, inMonth: false, shift: shiftForDate(iso, anchorDate, cycle).kind })
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(viewYear, viewMonth, d)
      cells.push({ iso, day: d, inMonth: true, shift: shiftForDate(iso, anchorDate, cycle).kind })
    }

    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - startOffset - daysInMonth + 1
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear
      const nm = viewMonth === 11 ? 0 : viewMonth + 1
      const iso = toIsoDate(ny, nm, nextDay)
      cells.push({ iso, day: nextDay, inMonth: false, shift: shiftForDate(iso, anchorDate, cycle).kind })
    }

    return cells
  }, [viewYear, viewMonth, anchorDate, cycle])

  const monthStats = useMemo(() => {
    let work = 0
    let off = 0
    let hours = 0
    for (const c of monthCells) {
      if (!c.inMonth) continue
      const def = SHIFT_DEFS[c.shift]
      if (c.shift === 'off') off++
      else {
        work++
        hours += def.hours
      }
    }
    return { work, off, hours }
  }, [monthCells])

  const lookupInfo = useMemo(() => {
    const res = shiftForDate(lookupDate, anchorDate, cycle)
    return { ...res, def: SHIFT_DEFS[res.kind] }
  }, [lookupDate, anchorDate, cycle])

  const cycleSlot = (idx: number) => {
    setCycle((prev) =>
      prev.map((kind, i) => {
        if (i !== idx) return kind
        const nextIdx = (SHIFT_ORDER.indexOf(kind) + 1) % SHIFT_ORDER.length
        return SHIFT_ORDER[nextIdx]
      }),
    )
  }

  const removeSlot = (idx: number) => {
    if (cycle.length <= 2) return
    setCycle((prev) => prev.filter((_, i) => i !== idx))
  }

  const addSlot = () => {
    if (cycle.length >= 35) return
    setCycle((prev) => [...prev, 'off'])
  }

  const stepMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(dt.getFullYear())
    setViewMonth(dt.getMonth())
  }

  const generateExportRange = () => {
    const start = new Date(Date.UTC(viewYear, viewMonth, 1))
    const end = new Date(Date.UTC(viewYear, viewMonth + exportMonths, 0))
    const out: Array<{ y: number; m: number; d: number; iso: string; kind: ShiftKind }> = []
    for (let dt = new Date(start.getTime()); dt <= end; dt.setUTCDate(dt.getUTCDate() + 1)) {
      const y = dt.getUTCFullYear()
      const m = dt.getUTCMonth()
      const d = dt.getUTCDate()
      const iso = toIsoDate(y, m, d)
      out.push({ y, m, d, iso, kind: shiftForDate(iso, anchorDate, cycle).kind })
    }
    return out
  }

  const exportIcs = () => {
    const days = generateExportRange()
    const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PaneTool//Shift Roster Planner//EN',
      'CALSCALE:GREGORIAN',
    ]
    for (const item of days) {
      const def = SHIFT_DEFS[item.kind]
      const dtStart = formatIcsDate(item.y, item.m, item.d)
      const nextDate = new Date(Date.UTC(item.y, item.m, item.d + 1))
      const dtEnd = formatIcsDate(
        nextDate.getUTCFullYear(),
        nextDate.getUTCMonth(),
        nextDate.getUTCDate(),
      )
      lines.push(
        'BEGIN:VEVENT',
        `UID:panetool-shift-${item.iso}@panetool.com`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${def.label[locale]}${def.start ? ` (${def.start}-${def.end})` : ''}`,
        'END:VEVENT',
      )
    }
    lines.push('END:VCALENDAR')
    const blob = new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `shift-roster-${viewYear}-${String(viewMonth + 1).padStart(2, '0')}.ics`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportCsv = () => {
    const days = generateExportRange()
    const rows = [
      'Date,Shift,Hours,TimeWindow',
      ...days.map((item) => {
        const def = SHIFT_DEFS[item.kind]
        return `${item.iso},"${def.label[locale]}",${def.hours},"${def.start ? `${def.start}-${def.end}` : 'OFF'}"`
      }),
    ]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `shift-roster-${viewYear}-${String(viewMonth + 1).padStart(2, '0')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const monthHeading = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(
    new Date(viewYear, viewMonth, 1),
  )

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.statWorkDays} value={monthStats.work} />
        <StatTile label={copy.statOffDays} value={monthStats.off} />
        <StatTile label={copy.statEstHours} value={`${monthStats.hours} h`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
        {/* Left: Cycle Setup & Date Lookup */}
        <div className="flex flex-col gap-5">
          <ToolPanel title={copy.configTitle}>
            <div className="space-y-4">
              <ToolField label={copy.presetsLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <ToolButton
                      key={p.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => setCycle([...p.cycle])}
                    >
                      {p.label[locale]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.anchorDate}>
                <ToolInput
                  type="date"
                  value={anchorDate}
                  onChange={(e) => setAnchorDate(e.target.value)}
                  className="pt-mono"
                />
              </ToolField>

              <ToolField
                label={`${copy.cycleEditor} (${cycle.length}d)`}
                hint={copy.cycleHint}
                actions={
                  <ToolButton variant="secondary" size="sm" onClick={addSlot} disabled={cycle.length >= 35}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addDay}</span>
                  </ToolButton>
                }
              >
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                  {cycle.map((kind, idx) => {
                    const def = SHIFT_DEFS[kind]
                    return (
                      <div
                        key={idx}
                        className="group relative flex flex-col items-center border border-[var(--pt-border)] p-1.5"
                        style={{ backgroundColor: def.bg, color: def.fg }}
                      >
                        <button
                          type="button"
                          onClick={() => cycleSlot(idx)}
                          className="flex w-full flex-col items-center text-center"
                        >
                          <span className="pt-mono text-[0.75rem] opacity-75">D{idx + 1}</span>
                          <span className="text-xs font-bold">{def.short[locale]}</span>
                        </button>
                        {cycle.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeSlot(idx)}
                            className="absolute top-0.5 right-0.5 opacity-0 transition-opacity hover:text-red-700 group-hover:opacity-100"
                            aria-label={`Remove day ${idx + 1}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </ToolField>

              {/* Legend */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SHIFT_ORDER.map((k) => {
                  const def = SHIFT_DEFS[k]
                  return (
                    <span
                      key={k}
                      className="inline-flex items-center gap-1 border border-black/10 px-2 py-0.5 text-xs font-medium"
                      style={{ backgroundColor: def.bg, color: def.fg }}
                    >
                      {def.label[locale]}
                    </span>
                  )
                })}
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.lookupTitle}
            actions={<Search className="h-4 w-4 text-[var(--pt-accent)]" />}
          >
            <div className="space-y-3">
              <ToolField label={copy.lookupDate}>
                <ToolInput
                  type="date"
                  value={lookupDate}
                  onChange={(e) => setLookupDate(e.target.value)}
                  className="pt-mono"
                />
              </ToolField>

              <div
                className="flex items-center justify-between border border-[var(--pt-border)] px-4 py-3"
                style={{ backgroundColor: lookupInfo.def.bg, color: lookupInfo.def.fg }}
              >
                <div>
                  <div className="text-xs font-medium opacity-80">{copy.lookupResult}</div>
                  <div className="text-lg font-bold">{lookupInfo.def.label[locale]}</div>
                  {lookupInfo.def.start && (
                    <div className="pt-mono text-xs opacity-85">
                      {lookupInfo.def.start} – {lookupInfo.def.end} ({lookupInfo.def.hours}h)
                    </div>
                  )}
                </div>
                <div className="text-right pt-mono text-xs font-semibold">
                  <div>{copy.cyclePos}</div>
                  <div className="text-base">
                    D{lookupInfo.dayIndex + 1} / {cycle.length}
                  </div>
                </div>
              </div>
            </div>
          </ToolPanel>
        </div>

        {/* Right: Monthly Calendar + ICS Export */}
        <ToolPanel
          title={copy.calendarTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolSelect
                size="sm"
                value={exportMonths}
                onChange={(e) => setExportMonths(Number(e.target.value))}
                className="w-auto max-w-full"
                aria-label={copy.icsMonths}
              >
                <option value={1}>1M</option>
                <option value={3}>3M</option>
                <option value={6}>6M</option>
                <option value={12}>12M</option>
              </ToolSelect>
              <ToolButton variant="ghost" size="sm" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportCsv}</span>
              </ToolButton>
              <ToolButton variant="primary" size="sm" onClick={exportIcs}>
                <CalendarDays className="h-3.5 w-3.5" />
                <span>{copy.exportIcs}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ToolButton variant="ghost" size="sm" onClick={() => stepMonth(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </ToolButton>
              <span className="min-w-[130px] text-center text-sm font-bold text-[var(--pt-ink)]">
                {monthHeading}
              </span>
              <ToolButton variant="ghost" size="sm" onClick={() => stepMonth(1)}>
                <ChevronRight className="h-4 w-4" />
              </ToolButton>
            </div>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setViewYear(now.getFullYear())
                setViewMonth(now.getMonth())
              }}
            >
              {copy.todayBtn}
            </ToolButton>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS[locale].map((wd) => (
              <div key={wd} className="py-1.5 pt-label text-xs">
                {wd}
              </div>
            ))}
            {monthCells.map((cell) => {
              const def = SHIFT_DEFS[cell.shift]
              const isToday = cell.iso === todayIso
              const isLookup = cell.iso === lookupDate
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setLookupDate(cell.iso)}
                  className={`flex min-h-[62px] flex-col items-center justify-between border p-1.5 text-center transition-all ${
                    isLookup
                      ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]'
                      : isToday
                        ? 'border-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)]'
                  } ${cell.inMonth ? '' : 'opacity-40'}`}
                  style={{ backgroundColor: def.bg, color: def.fg }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="pt-mono text-xs font-bold">{cell.day}</span>
                    {isToday && (
                      <ToolBadge tone="accent" className="!px-1 !py-0 !text-[0.75rem]">
                        •
                      </ToolBadge>
                    )}
                  </div>
                  <span className="text-xs font-semibold leading-tight">{def.short[locale]}</span>
                </button>
              )
            })}
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
