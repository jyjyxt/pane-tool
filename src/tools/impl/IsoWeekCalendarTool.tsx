import { CalendarDays, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface IsoWeekInfo {
  isoYear: number
  week: number
  weekday: number // 1=Mon .. 7=Sun
  isoString: string
  monday: string
  sunday: string
  dayOfYear: number
  daysInYear: number
  quarter: number
  isLeap: boolean
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function toIsoDate(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function parseUtcDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return new Date(Date.UTC(2026, 0, 1))
  return new Date(Date.UTC(y, m - 1, d))
}

function getIsoWeekInfo(isoDate: string): IsoWeekInfo {
  const d = parseUtcDate(isoDate)
  const year = d.getUTCFullYear()
  const dayNum = d.getUTCDay() || 7 // Mon=1..Sun=7

  // Shift to Thursday of current ISO week to find ISO week-year
  const thursday = new Date(d.getTime())
  thursday.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const isoYear = thursday.getUTCFullYear()
  const yearStart = new Date(Date.UTC(isoYear, 0, 1))
  const week = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)

  const monday = new Date(d.getTime())
  monday.setUTCDate(d.getUTCDate() - (dayNum - 1))
  const sunday = new Date(monday.getTime())
  sunday.setUTCDate(monday.getUTCDate() + 6)

  const jan1 = new Date(Date.UTC(year, 0, 1))
  const dayOfYear = Math.floor((d.getTime() - jan1.getTime()) / 86400000) + 1
  const leap = isLeapYear(year)
  const daysInYear = leap ? 366 : 365
  const quarter = Math.floor(d.getUTCMonth() / 3) + 1

  return {
    isoYear,
    week,
    weekday: dayNum,
    isoString: `${isoYear}-W${String(week).padStart(2, '0')}-${dayNum}`,
    monday: toIsoDate(monday),
    sunday: toIsoDate(sunday),
    dayOfYear,
    daysInYear,
    quarter,
    isLeap: leap,
  }
}

function isoWeeksInYear(isoYear: number): number {
  const dec28 = `${isoYear}-12-28`
  return getIsoWeekInfo(dec28).week
}

function isoWeekToRange(isoYear: number, week: number): { monday: string; sunday: string } {
  // Jan 4 is always in ISO Week 1
  const jan4 = new Date(Date.UTC(isoYear, 0, 4))
  const jan4Day = jan4.getUTCDay() || 7
  const week1Mon = new Date(jan4.getTime())
  week1Mon.setUTCDate(jan4.getUTCDate() - (jan4Day - 1))
  const monday = new Date(week1Mon.getTime())
  monday.setUTCDate(week1Mon.getUTCDate() + (week - 1) * 7)
  const sunday = new Date(monday.getTime())
  sunday.setUTCDate(monday.getUTCDate() + 6)
  return { monday: toIsoDate(monday), sunday: toIsoDate(sunday) }
}

const WEEKDAY_SHORT: Record<LocaleId, string[]> = {
  en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  'zh-CN': ['一', '二', '三', '四', '五', '六', '日'],
  ja: ['月', '火', '水', '木', '金', '土', '日'],
}

const COPY: Record<
  LocaleId,
  {
    lookupTitle: string
    dateInput: string
    reverseWeek: string
    statIsoWeek: string
    statRange: string
    statDayOfYear: string
    statQuarter: string
    yearCalendarTitle: string
    todayBtn: string
    exportCsv: string
    weeksInYear: string
    leapYes: string
    leapNo: string
    isoCodeLabel: string
  }
> = {
  en: {
    lookupTitle: 'Date ↔ ISO 8601 Week Lookup',
    dateInput: 'Pick Date',
    reverseWeek: 'Jump to ISO Week #',
    statIsoWeek: 'ISO Week',
    statRange: 'Week Range (Mon – Sun)',
    statDayOfYear: 'Day of Year',
    statQuarter: 'Quarter',
    yearCalendarTitle: 'Full-Year ISO Week Calendar',
    todayBtn: 'Today',
    exportCsv: 'Export Year Weeks CSV',
    weeksInYear: 'ISO Weeks',
    leapYes: 'Leap Year (366d)',
    leapNo: 'Common Year (365d)',
    isoCodeLabel: 'ISO 8601 Week Date',
  },
  'zh-CN': {
    lookupTitle: '日期 ↔ ISO 8601 周数互查',
    dateInput: '选择日期',
    reverseWeek: '按 ISO 周数反查 (W01–W53)',
    statIsoWeek: '所属 ISO 周数',
    statRange: '本周起止（周一至周日）',
    statDayOfYear: '年中第几天',
    statQuarter: '所属季度',
    yearCalendarTitle: '全年 12 个月 ISO 周数日历速览',
    todayBtn: '回到今天',
    exportCsv: '导出全年周次 CSV',
    weeksInYear: '全年 ISO 周',
    leapYes: '闰年 (366天)',
    leapNo: '平年 (365天)',
    isoCodeLabel: 'ISO 8601 标准周日期',
  },
  ja: {
    lookupTitle: '日付 ↔ ISO 8601 週番号検索',
    dateInput: '日付を選択',
    reverseWeek: 'ISO 週番号から日付範囲を検索',
    statIsoWeek: 'ISO 週番号',
    statRange: '週の期間（月〜日）',
    statDayOfYear: '年間通算日',
    statQuarter: '四半期',
    yearCalendarTitle: '年間 ISO 週番号カレンダー（12ヶ月一覧）',
    todayBtn: '今日',
    exportCsv: '年間週一覧 CSV 保存',
    weeksInYear: 'ISO 週数',
    leapYes: 'うるう年 (366日)',
    leapNo: '平年 (365日)',
    isoCodeLabel: 'ISO 8601 週日付表記',
  },
}

export function IsoWeekCalendarTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const now = new Date()
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [displayYear, setDisplayYear] = useState(now.getFullYear())

  const info = useMemo(() => getIsoWeekInfo(selectedDate), [selectedDate])
  const selectedIsoYearWeeks = useMemo(() => isoWeeksInYear(info.isoYear), [info.isoYear])
  const totalIsoWeeks = useMemo(() => isoWeeksInYear(displayYear), [displayYear])
  const isLeap = isLeapYear(displayYear)
  const [weekDraft, setWeekDraft] = useState(() => String(info.week))

  useEffect(() => {
    setWeekDraft(String(info.week))
  }, [selectedDate, info.week])

  const months = useMemo(() => {
    return Array.from({ length: 12 }, (_, mIdx) => {
      const first = new Date(Date.UTC(displayYear, mIdx, 1))
      const daysInMonth = new Date(Date.UTC(displayYear, mIdx + 1, 0)).getUTCDate()
      const startOffset = (first.getUTCDay() + 6) % 7 // Mon=0

      const weeks: Array<{ isoWeek: number; isoYear: number; days: Array<{ iso: string; day: number } | null> }> = []
      let row: Array<{ iso: string; day: number } | null> = Array(startOffset).fill(null)

      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${displayYear}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
        row.push({ iso, day: d })
        if (row.length === 7) {
          const sample = row.find((x) => x !== null)!
          const wInfo = getIsoWeekInfo(sample.iso)
          weeks.push({ isoWeek: wInfo.week, isoYear: wInfo.isoYear, days: row })
          row = []
        }
      }
      if (row.length > 0) {
        while (row.length < 7) row.push(null)
        const sample = row.find((x) => x !== null)!
        const wInfo = getIsoWeekInfo(sample.iso)
        weeks.push({ isoWeek: wInfo.week, isoYear: wInfo.isoYear, days: row })
      }

      const monthName = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(first)
      return { mIdx, monthName, weeks }
    })
  }, [displayYear, locale])

  const jumpToWeek = (weekNum: number) => {
    if (!Number.isFinite(weekNum)) return
    const clamped = Math.max(1, Math.min(selectedIsoYearWeeks, Math.trunc(weekNum)))
    const { monday } = isoWeekToRange(info.isoYear, clamped)
    setSelectedDate(monday)
    const mondayYear = Number(monday.slice(0, 4))
    if (mondayYear >= 1900 && mondayYear <= 2100) setDisplayYear(mondayYear)
  }

  const exportYearCsv = () => {
    const rows = ['ISO_Week,Monday,Sunday']
    for (let w = 1; w <= totalIsoWeeks; w++) {
      const r = isoWeekToRange(displayYear, w)
      rows.push(`${displayYear}-W${String(w).padStart(2, '0')},${r.monday},${r.sunday}`)
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `iso-weeks-${displayYear}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={copy.statIsoWeek}
          value={`W${String(info.week).padStart(2, '0')}`}
          sub={`${info.isoYear}`}
        />
        <StatTile label={copy.statRange} value={`${info.monday} → ${info.sunday}`} />
        <StatTile
          label={copy.statDayOfYear}
          value={`${info.dayOfYear} / ${info.daysInYear}`}
          sub={`-${info.daysInYear - info.dayOfYear}d`}
        />
        <StatTile label={copy.statQuarter} value={`Q${info.quarter}`} sub={info.isoString} />
      </div>

      <ToolPanel
        title={copy.lookupTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="accent">{info.isoString}</ToolBadge>
            <CopyButton value={info.isoString} label={copy.isoCodeLabel} />
          </div>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ToolField label={copy.dateInput}>
            <ToolInput
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (!e.target.value) return
                setSelectedDate(e.target.value)
                const y = Number(e.target.value.slice(0, 4))
                if (y >= 1900 && y <= 2100) setDisplayYear(y)
              }}
              className="pt-mono"
            />
          </ToolField>

          <ToolField label={`${copy.reverseWeek} (${info.isoYear}: 1–${selectedIsoYearWeeks})`}>
            <div className="flex items-center gap-2">
              <ToolInput
                type="number"
                min={1}
                max={selectedIsoYearWeeks}
                step={1}
                value={weekDraft}
                onChange={(e) => {
                  const raw = e.target.value
                  setWeekDraft(raw)
                  const trimmed = raw.trim()
                  if (trimmed === '') return
                  const parsed = Number(trimmed)
                  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= selectedIsoYearWeeks) {
                    jumpToWeek(parsed)
                  }
                }}
                onBlur={() => {
                  const trimmed = weekDraft.trim()
                  const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                  if (Number.isFinite(parsed)) {
                    const clamped = Math.max(1, Math.min(selectedIsoYearWeeks, Math.trunc(parsed)))
                    setWeekDraft(String(clamped))
                    if (clamped !== info.week) jumpToWeek(clamped)
                  } else {
                    setWeekDraft(String(info.week))
                  }
                }}
                className="pt-mono w-24"
              />
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedDate(todayIso)
                  setDisplayYear(now.getFullYear())
                }}
              >
                {copy.todayBtn}
              </ToolButton>
            </div>
          </ToolField>

          <div className="flex flex-wrap items-end gap-2 pb-1">
            <ToolBadge>{`${displayYear}: ${totalIsoWeeks} ${copy.weeksInYear}`}</ToolBadge>
            <ToolBadge>{isLeap ? copy.leapYes : copy.leapNo}</ToolBadge>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        title={`${displayYear} · ${copy.yearCalendarTitle}`}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setDisplayYear((y) => y - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </ToolButton>
            <span className="min-w-[54px] text-center pt-mono text-sm font-bold text-[var(--pt-ink)]">
              {displayYear}
            </span>
            <ToolButton variant="ghost" size="sm" onClick={() => setDisplayYear((y) => y + 1)}>
              <ChevronRight className="h-4 w-4" />
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={exportYearCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.exportCsv}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {months.map((m) => (
            <div
              key={m.mIdx}
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between border-b border-[var(--pt-border)]/70 pb-1">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <CalendarDays className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {m.monthName}
                </span>
                <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {displayYear}-{String(m.mIdx + 1).padStart(2, '0')}
                </span>
              </div>

              <div className="grid grid-cols-[28px_repeat(7,1fr)] gap-0.5 text-center pt-mono text-[0.75rem]">
                <div className="py-0.5 text-[var(--pt-ink-muted)]">W</div>
                {WEEKDAY_SHORT[locale].map((wd, i) => (
                  <div
                    key={i}
                    className={`py-0.5 font-semibold ${i >= 5 ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]'}`}
                  >
                    {wd}
                  </div>
                ))}

                {m.weeks.map((wk, wIdx) => {
                  const isActiveWeek = wk.isoWeek === info.week && wk.isoYear === info.isoYear
                  return (
                    <div key={`${m.mIdx}-${wIdx}`} className="contents">
                      <button
                        type="button"
                        onClick={() => {
                          const firstCell = wk.days.find((x) => x !== null)
                          if (firstCell) setSelectedDate(firstCell.iso)
                        }}
                        className={`py-1 text-[0.75rem] font-bold transition-colors ${
                          isActiveWeek
                            ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                        }`}
                      >
                        {String(wk.isoWeek).padStart(2, '0')}
                      </button>
                      {wk.days.map((cell, dIdx) => {
                        if (!cell) return <div key={`e-${dIdx}`} />
                        const isSel = cell.iso === selectedDate
                        const isToday = cell.iso === todayIso
                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() => setSelectedDate(cell.iso)}
                            className={`py-1 text-xs transition-colors ${
                              isSel
                                ? 'bg-[var(--pt-ink)] font-bold text-[var(--pt-surface-elevated)]'
                                : isToday
                                  ? 'border border-[var(--pt-accent)] font-bold text-[var(--pt-accent)]'
                                  : isActiveWeek
                                    ? 'bg-[var(--pt-accent)]/12 text-[var(--pt-ink)]'
                                    : 'text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]'
                            }`}
                          >
                            {cell.day}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
