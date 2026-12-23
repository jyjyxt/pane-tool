import { ArrowLeftRight, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  addMonthsClampedYmd,
  diffCalendarYmd,
  pad2,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'

interface MilestoneEvent {
  id: string
  title: string
  dateStr: string
}

const EVENTS_KEY = 'panetool:date-calc:events:v1'

function formatYmd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function parseYmd(str: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2]) - 1
  const d = Number(m[3])
  const dt = new Date(y, mo, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null
  return dt
}

function calendarDiff(a: Date, b: Date): { years: number; months: number; days: number } {
  return diffCalendarYmd(
    { y: a.getFullYear(), m: a.getMonth() + 1, d: a.getDate() },
    { y: b.getFullYear(), m: b.getMonth() + 1, d: b.getDate() },
  )
}

const DAY_MS = 86_400_000
const MAX_OFFSET_AMOUNT = 10000

function toUtcDayIndex(d: Date): number {
  const utc = new Date(0)
  utc.setUTCFullYear(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round(utc.getTime() / DAY_MS)
}

function fromUtcDayIndex(dayIndex: number): Date {
  const utc = new Date(dayIndex * DAY_MS)
  if (Number.isNaN(utc.getTime())) return utc
  const local = new Date(0)
  local.setFullYear(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
  local.setHours(0, 0, 0, 0)
  return local
}

function countWeekdays(start: Date, end: Date, inclusive: boolean): { workdays: number; weekends: number } {
  const sIdx = toUtcDayIndex(start)
  const eIdx = toUtcDayIndex(end)
  const lo = Math.min(sIdx, eIdx)
  const hi = Math.max(sIdx, eIdx)
  const totalDays = hi - lo + (inclusive ? 1 : 0)
  if (totalDays <= 0) return { workdays: 0, weekends: 0 }

  const fullWeeks = Math.floor(totalDays / 7)
  const rem = totalDays % 7
  let workdays = fullWeeks * 5
  let weekends = fullWeeks * 2

  const startDow = new Date(lo * DAY_MS).getUTCDay()
  for (let i = 0; i < rem; i++) {
    const dow = (startDow + i) % 7
    if (dow === 0 || dow === 6) weekends++
    else workdays++
  }
  return { workdays, weekends }
}

function addBusinessDays(base: Date, delta: number): Date {
  if (delta === 0) return new Date(base)
  let dayIdx = toUtcDayIndex(base)
  let dow = new Date(dayIdx * DAY_MS).getUTCDay()

  if (delta > 0) {
    if (dow === 6) {
      dayIdx += 1
      dow = 0
    }
    const total = dow + delta
    const weekends = Math.floor((total - 1) / 5)
    dayIdx += delta + weekends * 2
  } else {
    const rem = -delta
    if (dow === 0) {
      dayIdx -= 1
      dow = 6
    }
    const revDow = 6 - dow
    const total = revDow + rem
    const weekends = Math.floor((total - 1) / 5)
    dayIdx -= rem + weekends * 2
  }
  return fromUtcDayIndex(dayIdx)
}

function getIsoWeek(date: Date): number {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = utc.getUTCDay() || 7
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1))
  return Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    diffEyebrow: string
    diffTitle: string
    startDate: string
    endDate: string
    swap: string
    includeEnd: string
    setToday: string
    exactSpan: string
    totalDays: string
    weeksAndDays: string
    businessDays: string
    weekendDays: string
    totalHours: string
    spanFormat: (y: number, m: number, d: number) => string
    weeksFormat: (w: number, d: number) => string
    shiftEyebrow: string
    shiftTitle: string
    baseDate: string
    operation: string
    opAdd: string
    opSub: string
    amount: string
    unit: string
    units: { days: string; businessDays: string; weeks: string; months: string; years: string }
    resultDate: string
    weekdayLabel: string
    isoWeekLabel: string
    eventsEyebrow: string
    eventsTitle: string
    eventName: string
    eventNamePlaceholder: string
    eventDate: string
    addEvent: string
    emptyEvents: string
    daysLeft: (n: number) => string
    daysAgo: (n: number) => string
    isToday: string
    defaultNewYear: string
  }
> = {
  en: {
    dateLocale: 'en-US',
    diffEyebrow: 'Date Span',
    diffTitle: 'Days Between Two Dates',
    startDate: 'Start Date',
    endDate: 'End Date',
    swap: 'Swap',
    includeEnd: 'Include end date (+1 day)',
    setToday: 'Today',
    exactSpan: 'Calendar Breakdown',
    totalDays: 'Total Days',
    weeksAndDays: 'Weeks & Days',
    businessDays: 'Working Days (Mon–Fri)',
    weekendDays: 'Weekend Days',
    totalHours: 'Total Hours',
    spanFormat: (y, m, d) => `${y}y ${m}m ${d}d`,
    weeksFormat: (w, d) => `${w}w ${d}d`,
    shiftEyebrow: 'Date Offset',
    shiftTitle: 'Add or Subtract Time from a Date',
    baseDate: 'Base Date',
    operation: 'Operation',
    opAdd: 'Add (+)',
    opSub: 'Subtract (−)',
    amount: 'Amount',
    unit: 'Unit',
    units: {
      days: 'Calendar Days',
      businessDays: 'Working Days (Mon–Fri)',
      weeks: 'Weeks',
      months: 'Months',
      years: 'Years',
    },
    resultDate: 'Resulting Date',
    weekdayLabel: 'Weekday',
    isoWeekLabel: 'ISO Week',
    eventsEyebrow: 'Countdown Days',
    eventsTitle: 'Saved Milestones & Deadlines',
    eventName: 'Event Name',
    eventNamePlaceholder: 'e.g. Product Launch, Exam Day, Holiday…',
    eventDate: 'Target Date',
    addEvent: 'Add Milestone',
    emptyEvents: 'Add important dates to track days remaining or elapsed locally.',
    daysLeft: (n) => `${n} days left`,
    daysAgo: (n) => `${n} days ago`,
    isToday: 'Today!',
    defaultNewYear: 'Next New Year',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    diffEyebrow: '日期间隔',
    diffTitle: '两个日期相差天数计算',
    startDate: '开始日期',
    endDate: '结束日期',
    swap: '互换日期',
    includeEnd: '包含结束当天（+1 天）',
    setToday: '设为今天',
    exactSpan: '年月日拆解',
    totalDays: '总天数',
    weeksAndDays: '周数与余天',
    businessDays: '工作日（周一至周五）',
    weekendDays: '周末天数',
    totalHours: '折合小时',
    spanFormat: (y, m, d) => `${y} 年 ${m} 个月 ${d} 天`,
    weeksFormat: (w, d) => `${w} 周 ${d} 天`,
    shiftEyebrow: '日期推算',
    shiftTitle: '日期加减推算',
    baseDate: '基准日期',
    operation: '运算方向',
    opAdd: '往后加（+）',
    opSub: '往前减（−）',
    amount: '数量',
    unit: '单位',
    units: {
      days: '自然日',
      businessDays: '工作日（跳过周末）',
      weeks: '周',
      months: '月',
      years: '年',
    },
    resultDate: '推算结果日期',
    weekdayLabel: '星期',
    isoWeekLabel: 'ISO 周数',
    eventsEyebrow: '倒数日卡片',
    eventsTitle: '重要节点与倒数日（本地保存）',
    eventName: '事件名称',
    eventNamePlaceholder: '例如：版本发布、考研/高考、假期…',
    eventDate: '目标日期',
    addEvent: '添加倒数日',
    emptyEvents: '添加关键日期，实时记录距离目标还有多少天或已过去多少天。',
    daysLeft: (n) => `还有 ${n} 天`,
    daysAgo: (n) => `已过 ${n} 天`,
    isToday: '就是今天！',
    defaultNewYear: '下一个元旦',
  },
  ja: {
    dateLocale: 'ja-JP',
    diffEyebrow: '日数計算',
    diffTitle: '2つの日付の差を計算',
    startDate: '開始日',
    endDate: '終了日',
    swap: '入替',
    includeEnd: '終了日を含める（+1日）',
    setToday: '今日',
    exactSpan: '年月日の内訳',
    totalDays: '合計日数',
    weeksAndDays: '週数と日数',
    businessDays: '平日（月〜金）',
    weekendDays: '土日日数',
    totalHours: '合計時間',
    spanFormat: (y, m, d) => `${y}年 ${m}ヶ月 ${d}日`,
    weeksFormat: (w, d) => `${w}週 ${d}日`,
    shiftEyebrow: '日付の加減算',
    shiftTitle: 'N日後・N日前の日付を計算',
    baseDate: '基準日',
    operation: '計算方法',
    opAdd: '加算（+）',
    opSub: '減算（−）',
    amount: '数値',
    unit: '単位',
    units: {
      days: '日（カレンダー）',
      businessDays: '営業日（土日除く）',
      weeks: '週間',
      months: 'ヶ月',
      years: '年',
    },
    resultDate: '計算結果の日付',
    weekdayLabel: '曜日',
    isoWeekLabel: 'ISO 週番号',
    eventsEyebrow: 'カウントダウン日',
    eventsTitle: '大切な予定・締切（ローカル保存）',
    eventName: 'イベント名',
    eventNamePlaceholder: '例：リリース日、試験日、記念日…',
    eventDate: '目標日',
    addEvent: '追加',
    emptyEvents: '大切な日付を登録すると残り日数・経過日数を一覧表示します。',
    daysLeft: (n) => `あと ${n} 日`,
    daysAgo: (n) => `${n} 日前`,
    isToday: '本日！',
    defaultNewYear: '次の元日',
  },
}

export function DateCalculatorTool() {
  const copy = useLocalizedCopy(COPY)

  const [todayStr, setTodayStr] = useState('2026-01-01')
  const [startStr, setStartStr] = useState('2026-01-01')
  const [endStr, setEndStr] = useState('2026-02-01')
  const [includeEnd, setIncludeEnd] = useState(false)

  const [baseStr, setBaseStr] = useState('2026-01-01')
  const [op, setOp] = useState<'add' | 'sub'>('add')
  const [amount, setAmount] = useState(30)
  const [unit, setUnit] = useState<'days' | 'businessDays' | 'weeks' | 'months' | 'years'>('days')

  const [events, setEvents] = useState<MilestoneEvent[]>([])
  const [eventTitle, setEventTitle] = useState('')
  const [eventDate, setEventDate] = useState('')
  const defaultNewYearRef = useRef(copy.defaultNewYear)
  defaultNewYearRef.current = copy.defaultNewYear

  useEffect(() => {
    const now = new Date()
    const today = formatYmd(now)
    const plus30 = new Date(now)
    plus30.setDate(plus30.getDate() + 30)
    const nextYear = `${now.getFullYear() + 1}-01-01`

    setTodayStr(today)
    setStartStr(today)
    setEndStr(formatYmd(plus30))
    setBaseStr(today)
    setEventDate(nextYear)

    const saved = safeLoadStorage<MilestoneEvent[] | null>(EVENTS_KEY, null)
    if (saved !== null) {
      setEvents(saved)
    } else {
      setEvents([{ id: 'preset-new-year', title: defaultNewYearRef.current, dateStr: nextYear }])
    }
  }, [])

  useEffect(() => {
    setEvents((prev) =>
      prev.some((e) => e.id === 'preset-new-year')
        ? prev.map((e) =>
            e.id === 'preset-new-year' ? { ...e, title: copy.defaultNewYear } : e,
          )
        : prev,
    )
  }, [copy.defaultNewYear])

  const diffResult = useMemo(() => {
    const a = parseYmd(startStr)
    const b = parseYmd(endStr)
    if (!a || !b) return null
    const rawDays = Math.abs(toUtcDayIndex(b) - toUtcDayIndex(a))
    const totalDays = rawDays + (includeEnd ? 1 : 0)
    const endAdjusted = new Date(a <= b ? b : a)
    if (includeEnd) endAdjusted.setDate(endAdjusted.getDate() + 1)
    const startOrdered = a <= b ? a : b
    const span = calendarDiff(startOrdered, endAdjusted)
    const { workdays, weekends } = countWeekdays(a, b, includeEnd)
    return {
      totalDays,
      weeks: Math.floor(totalDays / 7),
      remDays: totalDays % 7,
      hours: totalDays * 24,
      span,
      workdays,
      weekends,
    }
  }, [startStr, endStr, includeEnd])

  const shiftResult = useMemo(() => {
    const base = parseYmd(baseStr)
    if (!base) return null
    const safeAmount = Number.isFinite(amount)
      ? Math.min(MAX_OFFSET_AMOUNT, Math.max(0, Math.floor(amount)))
      : 0
    const signed = (op === 'add' ? 1 : -1) * safeAmount
    let res: Date
    if (unit === 'days') {
      res = fromUtcDayIndex(toUtcDayIndex(base) + signed)
    } else if (unit === 'weeks') {
      res = fromUtcDayIndex(toUtcDayIndex(base) + signed * 7)
    } else if (unit === 'months' || unit === 'years') {
      const next = addMonthsClampedYmd(
        { y: base.getFullYear(), m: base.getMonth() + 1, d: base.getDate() },
        unit === 'years' ? signed * 12 : signed,
      )
      res = new Date(0)
      res.setFullYear(next.y, next.m - 1, next.d)
      res.setHours(0, 0, 0, 0)
    } else {
      res = addBusinessDays(base, signed)
    }

    if (Number.isNaN(res.getTime())) return null

    const weekday = new Intl.DateTimeFormat(copy.dateLocale, { weekday: 'long' }).format(res)
    const longDate = new Intl.DateTimeFormat(copy.dateLocale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(res)
    return {
      ymd: formatYmd(res),
      longDate,
      weekday,
      isoWeek: `W${pad2(getIsoWeek(res))}`,
    }
  }, [baseStr, op, amount, unit, copy.dateLocale])

  const handleAddEvent = () => {
    const title = eventTitle.trim()
    if (!title || !parseYmd(eventDate)) return
    const next = [...events, { id: `evt-${Date.now()}`, title, dateStr: eventDate }]
    setEvents(next)
    safeSaveStorage(EVENTS_KEY, next)
    setEventTitle('')
  }

  const handleRemoveEvent = (id: string) => {
    const next = events.filter((e) => e.id !== id)
    setEvents(next)
    safeSaveStorage(EVENTS_KEY, next)
  }

  const todayDateObj = useMemo(() => parseYmd(todayStr) ?? new Date(), [todayStr])

  return (
    <div className="space-y-4">
      {/* 1. Date Difference */}
      <ToolPanel
        eyebrow={copy.diffEyebrow}
        title={copy.diffTitle}
        actions={
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() => {
              setStartStr(endStr)
              setEndStr(startStr)
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{copy.swap}</span>
          </ToolButton>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToolField
              label={copy.startDate}
              actions={
                <button
                  type="button"
                  onClick={() => setStartStr(todayStr)}
                  className="pt-mono text-xs font-semibold text-[var(--pt-accent)] hover:underline"
                >
                  {copy.setToday}
                </button>
              }
            >
              <ToolInput
                type="date"
                value={startStr}
                onChange={(e) => setStartStr(e.target.value)}
              />
            </ToolField>

            <ToolField
              label={copy.endDate}
              actions={
                <button
                  type="button"
                  onClick={() => setEndStr(todayStr)}
                  className="pt-mono text-xs font-semibold text-[var(--pt-accent)] hover:underline"
                >
                  {copy.setToday}
                </button>
              }
            >
              <ToolInput
                type="date"
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
              />
            </ToolField>
          </div>

          <ToolToggle
            checked={includeEnd}
            onChange={setIncludeEnd}
            label={copy.includeEnd}
          />

          {diffResult && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <StatTile
                label={copy.totalDays}
                value={diffResult.totalDays.toLocaleString()}
              />
              <StatTile
                label={copy.exactSpan}
                value={copy.spanFormat(
                  diffResult.span.years,
                  diffResult.span.months,
                  diffResult.span.days,
                )}
              />
              <StatTile
                label={copy.weeksAndDays}
                value={copy.weeksFormat(diffResult.weeks, diffResult.remDays)}
              />
              <StatTile
                label={copy.businessDays}
                value={diffResult.workdays.toLocaleString()}
              />
              <StatTile
                label={copy.weekendDays}
                value={diffResult.weekends.toLocaleString()}
              />
              <StatTile
                label={copy.totalHours}
                value={diffResult.hours.toLocaleString()}
              />
            </div>
          )}
        </div>
      </ToolPanel>

      {/* 2. Add / Subtract Date */}
      <ToolPanel eyebrow={copy.shiftEyebrow} title={copy.shiftTitle}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <ToolField label={copy.baseDate} className="sm:col-span-4">
              <ToolInput
                type="date"
                value={baseStr}
                onChange={(e) => setBaseStr(e.target.value)}
              />
            </ToolField>
            <ToolField label={copy.operation} className="sm:col-span-3">
              <ToolSelect
                value={op}
                onChange={(e) => setOp(e.target.value as 'add' | 'sub')}
              >
                <option value="add">{copy.opAdd}</option>
                <option value="sub">{copy.opSub}</option>
              </ToolSelect>
            </ToolField>
            <ToolField label={copy.amount} className="sm:col-span-2">
              <ToolInput
                type="number"
                min={0}
                max={MAX_OFFSET_AMOUNT}
                value={amount}
                onChange={(e) => {
                  const raw = Number(e.target.value)
                  setAmount(
                    Number.isFinite(raw)
                      ? Math.min(MAX_OFFSET_AMOUNT, Math.max(0, Math.floor(raw)))
                      : 0,
                  )
                }}
              />
            </ToolField>
            <ToolField label={copy.unit} className="sm:col-span-3">
              <ToolSelect
                value={unit}
                onChange={(e) =>
                  setUnit(
                    e.target.value as
                      | 'days'
                      | 'businessDays'
                      | 'weeks'
                      | 'months'
                      | 'years',
                  )
                }
              >
                <option value="days">{copy.units.days}</option>
                <option value="businessDays">{copy.units.businessDays}</option>
                <option value="weeks">{copy.units.weeks}</option>
                <option value="months">{copy.units.months}</option>
                <option value="years">{copy.units.years}</option>
              </ToolSelect>
            </ToolField>
          </div>

          {shiftResult && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="pt-stat-tile flex items-center justify-between gap-2 px-3 py-2.5 sm:col-span-1">
                <div>
                  <div className="pt-label">{copy.resultDate}</div>
                  <div className="pt-mono mt-1 text-base font-bold text-[var(--pt-accent)]">
                    {shiftResult.ymd}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                    {shiftResult.longDate}
                  </div>
                </div>
                <CopyButton value={shiftResult.ymd} />
              </div>
              <StatTile label={copy.weekdayLabel} value={shiftResult.weekday} />
              <StatTile label={copy.isoWeekLabel} value={shiftResult.isoWeek} />
            </div>
          )}
        </div>
      </ToolPanel>

      {/* 3. Saved Countdown Days / Milestones */}
      <ToolPanel eyebrow={copy.eventsEyebrow} title={copy.eventsTitle}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <ToolField label={copy.eventName} className="sm:col-span-6">
              <ToolInput
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddEvent()
                }}
                placeholder={copy.eventNamePlaceholder}
              />
            </ToolField>
            <ToolField label={copy.eventDate} className="sm:col-span-4">
              <ToolInput
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </ToolField>
            <div className="flex items-end sm:col-span-2">
              <ToolButton
                variant="primary"
                className="w-full"
                disabled={!eventTitle.trim() || !eventDate}
                onClick={handleAddEvent}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addEvent}</span>
              </ToolButton>
            </div>
          </div>

          {events.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">
              {copy.emptyEvents}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {events.map((evt) => {
                const target = parseYmd(evt.dateStr)
                const diffDays = target
                  ? Math.round((target.getTime() - todayDateObj.getTime()) / 86400000)
                  : 0
                return (
                  <div
                    key={evt.id}
                    className="pt-row-card flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[var(--pt-ink)]">
                        {evt.title}
                      </div>
                      <div className="pt-mono mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                        {evt.dateStr}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <ToolBadge
                        tone={
                          diffDays === 0
                            ? 'danger'
                            : diffDays > 0
                              ? 'accent'
                              : 'neutral'
                        }
                      >
                        {diffDays === 0
                          ? copy.isToday
                          : diffDays > 0
                            ? copy.daysLeft(diffDays)
                            : copy.daysAgo(Math.abs(diffDays))}
                      </ToolBadge>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveEvent(evt.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
