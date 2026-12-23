import { CalendarDays, Calculator } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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
import { pad2 } from '#/tools/time/timeFormat'

type CalcTab = 'between' | 'add'
type WeekendScheme = 'sat-sun' | 'fri-sat' | 'sun-only'

const DAY_MS = 86_400_000
const MAX_ADD_BUSINESS_DAYS = 100_000

function parseIsoDateUtc(s: string): Date | null {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2]) - 1
  const d = Number(m[3])
  const dt = new Date(Date.UTC(y, mo, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null
  return dt
}

function formatIsoUtc(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

function isWeekendDay(dow: number, scheme: WeekendScheme): boolean {
  if (scheme === 'sat-sun') return dow === 0 || dow === 6
  if (scheme === 'fri-sat') return dow === 5 || dow === 6
  return dow === 0
}

function parseHolidaySet(raw: string): Set<string> {
  const set = new Set<string>()
  for (const line of raw.split(/[\r\n,]+/)) {
    const clean = line.trim().split(/\s+/)[0]
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) set.add(clean)
  }
  return set
}

const WEEKDAY_NAMES: Record<LocaleId, readonly string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  'zh-CN': ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
}

const HOLIDAY_PRESETS: Array<{ id: string; label: string; dates: string }> = [
  {
    id: 'none',
    label: 'None',
    dates: '',
  },
  {
    id: 'us',
    label: 'US Federal (2026–2027)',
    dates: '2026-11-26 Thanksgiving\n2026-12-25 Christmas\n2027-01-01 New Year\n2027-01-18 MLK Day',
  },
  {
    id: 'cn',
    label: 'China Sample (2027)',
    dates: '2027-01-01 元旦\n2027-02-06 春节\n2027-02-07 春节\n2027-02-08 春节\n2027-05-01 劳动节',
  },
  {
    id: 'jp',
    label: 'Japan Sample (2027)',
    dates: '2027-01-01 元日\n2027-01-11 成人の日\n2027-02-11 建国記念の日\n2027-02-23 天皇誕生日',
  },
]

const COPY: Record<
  LocaleId,
  {
    tabBetween: string
    tabAdd: string
    startDate: string
    endDate: string
    includeEnd: string
    deltaDays: string
    weekendLabel: string
    weekendSatSun: string
    weekendFriSat: string
    weekendSunOnly: string
    holidaysLabel: string
    holidaysHint: string
    holidayPresets: string
    statBusiness: string
    statCalendar: string
    statWeekends: string
    statHolidays: string
    targetDateTitle: string
    weekdayBreakdown: string
    copySummary: string
    workHoursSub: string
  }
> = {
  en: {
    tabBetween: 'Count Between Dates',
    tabAdd: 'Add / Subtract Business Days',
    startDate: 'Start Date',
    endDate: 'End Date',
    includeEnd: 'Include end date (inclusive)',
    deltaDays: 'Business Days (+/-)',
    weekendLabel: 'Weekend Definition',
    weekendSatSun: 'Saturday & Sunday',
    weekendFriSat: 'Friday & Saturday',
    weekendSunOnly: 'Sunday only',
    holidaysLabel: 'Custom Excluded Holidays (YYYY-MM-DD, one per line)',
    holidaysHint: 'Optional notes after the date are ignored automatically',
    holidayPresets: 'Preset Holidays',
    statBusiness: 'Business Days',
    statCalendar: 'Calendar Days',
    statWeekends: 'Weekend Days',
    statHolidays: 'Excluded Holidays',
    targetDateTitle: 'Calculated Target Business Date',
    weekdayBreakdown: 'Weekday Distribution',
    copySummary: 'Copy Summary',
    workHoursSub: 'h @ 8h/day',
  },
  'zh-CN': {
    tabBetween: '计算两日期间工作日',
    tabAdd: '按工作日推算截止日',
    startDate: '开始日期',
    endDate: '结束日期',
    includeEnd: '包含结束日期当日',
    deltaDays: '增减工作日数（正负均可）',
    weekendLabel: '周末双休规则',
    weekendSatSun: '周六 + 周日',
    weekendFriSat: '周五 + 周六',
    weekendSunOnly: '仅周日单休',
    holidaysLabel: '自定义排除节假日（YYYY-MM-DD，每行一条）',
    holidaysHint: '日期后可附带中文或英文备注，系统会自动提取日期',
    holidayPresets: '节假日模板',
    statBusiness: '有效工作日',
    statCalendar: '总自然日',
    statWeekends: '周末天数',
    statHolidays: '命中节假日',
    targetDateTitle: '推算出的目标工作日',
    weekdayBreakdown: '星期分布统计',
    copySummary: '复制汇总结果',
    workHoursSub: '小时（按8h/天）',
  },
  ja: {
    tabBetween: '期間内の営業日数',
    tabAdd: '営業日数の加算・減算',
    startDate: '開始日',
    endDate: '終了日',
    includeEnd: '終了日を含める',
    deltaDays: '営業日数 (+/-)',
    weekendLabel: '休日設定',
    weekendSatSun: '土曜・日曜',
    weekendFriSat: '金曜・土曜',
    weekendSunOnly: '日曜のみ',
    holidaysLabel: '除外する祝日（YYYY-MM-DD、1行1件）',
    holidaysHint: '日付の後ろにメモを書いても自動で日付のみ読み取ります',
    holidayPresets: '祝日プリセット',
    statBusiness: '営業日数',
    statCalendar: '暦日数',
    statWeekends: '週末日数',
    statHolidays: '除外された祝日',
    targetDateTitle: '算出された対象営業日',
    weekdayBreakdown: '曜日別内訳',
    copySummary: '結果をコピー',
    workHoursSub: '時間（8h/日換算）',
  },
}

export function BusinessDaysCalculatorTool() {
  const copy = useLocalizedCopy(COPY)
  const weekdayNames = useLocalizedCopy(WEEKDAY_NAMES)

  const [tab, setTab] = useState<CalcTab>('between')
  const [startStr, setStartStr] = useState('2026-12-09')
  const [endStr, setEndStr] = useState('2027-01-15')
  const [includeEnd, setIncludeEnd] = useState(true)
  const [deltaDaysInput, setDeltaDaysInput] = useState('15')
  const [weekend, setWeekend] = useState<WeekendScheme>('sat-sun')
  const [holidaysRaw, setHolidaysRaw] = useState('2026-12-25 Christmas\n2027-01-01 New Year')

  const holidaySet = useMemo(() => parseHolidaySet(holidaysRaw), [holidaysRaw])

  const betweenResult = useMemo(() => {
    const s = parseIsoDateUtc(startStr)
    const e = parseIsoDateUtc(endStr)
    if (!s || !e) return null

    const startMs = s.getTime()
    const endMs = e.getTime()
    const reverse = startMs > endMs
    const rangeStartMs = reverse ? (includeEnd ? endMs : endMs + DAY_MS) : startMs
    const rangeEndMs = reverse ? startMs : includeEnd ? endMs : endMs - DAY_MS

    if (rangeEndMs < rangeStartMs) {
      return {
        calendarDays: 0,
        businessDays: 0,
        weekendDays: 0,
        holidaysHit: 0,
        byDow: [0, 0, 0, 0, 0, 0, 0],
      }
    }

    const calendarDays = Math.round((rangeEndMs - rangeStartMs) / DAY_MS) + 1
    const fullWeeks = Math.floor(calendarDays / 7)
    const rem = calendarDays % 7
    const startDow = new Date(rangeStartMs).getUTCDay()
    const byDow = [fullWeeks, fullWeeks, fullWeeks, fullWeeks, fullWeeks, fullWeeks, fullWeeks]
    for (let i = 0; i < rem; i++) {
      byDow[(startDow + i) % 7]++
    }

    let weekendDays = 0
    for (let dow = 0; dow < 7; dow++) {
      if (isWeekendDay(dow, weekend)) {
        weekendDays += byDow[dow]
      }
    }

    let holidaysHit = 0
    for (const iso of holidaySet) {
      const dt = parseIsoDateUtc(iso)
      if (!dt) continue
      const t = dt.getTime()
      if (t >= rangeStartMs && t <= rangeEndMs && !isWeekendDay(dt.getUTCDay(), weekend)) {
        holidaysHit++
      }
    }

    const businessDays = calendarDays - weekendDays - holidaysHit
    return { calendarDays, businessDays, weekendDays, holidaysHit, byDow }
  }, [startStr, endStr, includeEnd, weekend, holidaySet])

  const effectiveDelta = useMemo(() => {
    const trimmed = deltaDaysInput.trim()
    if (!trimmed || trimmed === '-' || trimmed === '+') return 0
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) return 0
    const truncated = Math.trunc(parsed)
    return Math.max(-MAX_ADD_BUSINESS_DAYS, Math.min(MAX_ADD_BUSINESS_DAYS, truncated))
  }, [deltaDaysInput])

  const addResult = useMemo(() => {
    const s = parseIsoDateUtc(startStr)
    if (!s) return null
    const startMs = s.getTime()
    const n = Math.abs(effectiveDelta)

    if (n === 0) {
      return {
        effectiveDelta: 0,
        targetIso: formatIsoUtc(s),
        targetDow: weekdayNames[s.getUTCDay()],
        calendarDelta: 0,
        skippedWeekends: 0,
        skippedHolidays: 0,
      }
    }

    const step = effectiveDelta > 0 ? 1 : -1
    const bizPerWeek = weekend === 'sun-only' ? 6 : 5
    const fullWeeks = Math.floor((n - 1) / bizPerWeek)
    let rem = n - fullWeeks * bizPerWeek
    let curMs = startMs + step * fullWeeks * 7 * DAY_MS

    while (rem > 0) {
      curMs += step * DAY_MS
      if (!isWeekendDay(new Date(curMs).getUTCDay(), weekend)) {
        rem--
      }
    }

    const validHolidays: number[] = []
    for (const iso of holidaySet) {
      const dt = parseIsoDateUtc(iso)
      if (!dt || isWeekendDay(dt.getUTCDay(), weekend)) continue
      const t = dt.getTime()
      if (step === 1 ? t > startMs : t < startMs) {
        validHolidays.push(t)
      }
    }
    validHolidays.sort((a, b) => (step === 1 ? a - b : b - a))

    let skippedHolidays = 0
    while (
      skippedHolidays < validHolidays.length &&
      (step === 1 ? validHolidays[skippedHolidays] <= curMs : validHolidays[skippedHolidays] >= curMs)
    ) {
      skippedHolidays++
      do {
        curMs += step * DAY_MS
      } while (isWeekendDay(new Date(curMs).getUTCDay(), weekend))
    }

    const cur = new Date(curMs)
    const calendarDelta = Math.round(Math.abs(curMs - startMs) / DAY_MS)
    const skippedWeekends = calendarDelta - n - skippedHolidays

    return {
      effectiveDelta,
      targetIso: formatIsoUtc(cur),
      targetDow: weekdayNames[cur.getUTCDay()],
      calendarDelta,
      skippedWeekends,
      skippedHolidays,
    }
  }, [startStr, effectiveDelta, weekend, holidaySet, weekdayNames])

  const summaryText =
    tab === 'between' && betweenResult
      ? `${startStr} → ${endStr}: ${betweenResult.businessDays} business days (${betweenResult.businessDays * 8}h), ${betweenResult.calendarDays} calendar days, ${betweenResult.weekendDays} weekend days, ${betweenResult.holidaysHit} holidays excluded.`
      : addResult
        ? `${startStr} ${addResult.effectiveDelta >= 0 ? '+' : ''}${addResult.effectiveDelta} business days = ${addResult.targetIso} (${addResult.targetDow})`
        : ''

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={tab === 'between' ? 'primary' : 'secondary'}
            onClick={() => setTab('between')}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            {copy.tabBetween}
          </ToolButton>
          <ToolButton
            variant={tab === 'add' ? 'primary' : 'secondary'}
            onClick={() => setTab('add')}
          >
            <Calculator className="h-3.5 w-3.5" />
            {copy.tabAdd}
          </ToolButton>
        </div>
        {summaryText && <CopyButton value={summaryText} label={copy.copySummary} />}
      </div>

      <ToolPanel eyebrow="PARAMETERS" title={tab === 'between' ? copy.tabBetween : copy.tabAdd}>
        <div className="grid gap-3 sm:grid-cols-3">
          <ToolField label={copy.startDate}>
            <ToolInput
              type="date"
              value={startStr}
              onChange={(e) => setStartStr(e.target.value)}
            />
          </ToolField>

          {tab === 'between' ? (
            <ToolField label={copy.endDate}>
              <ToolInput
                type="date"
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
              />
            </ToolField>
          ) : (
            <ToolField label={copy.deltaDays}>
              <ToolInput
                type="text"
                inputMode="numeric"
                value={deltaDaysInput}
                onChange={(e) => setDeltaDaysInput(e.target.value)}
              />
            </ToolField>
          )}

          <ToolField label={copy.weekendLabel}>
            <ToolSelect
              value={weekend}
              onChange={(e) => setWeekend(e.target.value as WeekendScheme)}
            >
              <option value="sat-sun">{copy.weekendSatSun}</option>
              <option value="fri-sat">{copy.weekendFriSat}</option>
              <option value="sun-only">{copy.weekendSunOnly}</option>
            </ToolSelect>
          </ToolField>
        </div>

        {tab === 'between' && (
          <div className="mt-3">
            <ToolToggle
              checked={includeEnd}
              onChange={setIncludeEnd}
              label={copy.includeEnd}
            />
          </div>
        )}

        <div className="mt-4 space-y-2 border-t border-[var(--pt-border-subtle)] pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pt-label">{copy.holidaysLabel}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[var(--pt-ink-muted)]">{copy.holidayPresets}:</span>
              {HOLIDAY_PRESETS.map((p) => (
                <ToolButton
                  key={p.id}
                  size="sm"
                  variant="ghost"
                  onClick={() => setHolidaysRaw(p.dates)}
                >
                  {p.label}
                </ToolButton>
              ))}
            </div>
          </div>
          <ToolTextarea
            rows={4}
            value={holidaysRaw}
            onChange={(e) => setHolidaysRaw(e.target.value)}
            placeholder="2026-12-25 Christmas"
            className="pt-mono text-xs"
          />
          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.holidaysHint}</p>
        </div>
      </ToolPanel>

      {tab === 'between' && betweenResult && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.statBusiness}
              value={betweenResult.businessDays}
              sub={`${betweenResult.businessDays * 8}${copy.workHoursSub}`}
            />
            <StatTile label={copy.statCalendar} value={betweenResult.calendarDays} />
            <StatTile label={copy.statWeekends} value={betweenResult.weekendDays} />
            <StatTile label={copy.statHolidays} value={betweenResult.holidaysHit} />
          </div>

          <ToolPanel eyebrow="BREAKDOWN" title={copy.weekdayBreakdown}>
            <div className="grid grid-cols-7 gap-2">
              {weekdayNames.map((name, idx) => (
                <div
                  key={name}
                  className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-2.5 text-center"
                >
                  <div className="text-xs font-semibold text-[var(--pt-ink-muted)]">{name}</div>
                  <div className="pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
                    {betweenResult.byDow[idx]}
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>
        </>
      )}

      {tab === 'add' && addResult && (
        <ToolPanel
          eyebrow="RESULT"
          title={copy.targetDateTitle}
          actions={<ToolBadge tone="accent">{addResult.targetDow}</ToolBadge>}
        >
          <div className="mb-4 rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-5 text-center">
            <div className="pt-mono text-3xl font-extrabold text-[var(--pt-ink)]">
              {addResult.targetIso}
            </div>
            <div className="mt-1 text-xs font-semibold text-[var(--pt-accent)]">
              {addResult.targetDow}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <StatTile label={copy.statCalendar} value={addResult.calendarDelta} />
            <StatTile label={copy.statWeekends} value={addResult.skippedWeekends} />
            <StatTile label={copy.statHolidays} value={addResult.skippedHolidays} />
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
