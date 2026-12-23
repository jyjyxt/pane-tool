import { Calendar, Download, Globe2, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pad2 } from '#/tools/time/timeFormat'

interface ZonePreset {
  id: string
  timeZone: string
  names: Record<LocaleId, string>
}

const ZONE_CATALOG: readonly ZonePreset[] = [
  { id: 'shanghai', timeZone: 'Asia/Shanghai', names: { en: 'Shanghai / Beijing', 'zh-CN': '上海 / 北京', ja: '上海・北京' } },
  { id: 'tokyo', timeZone: 'Asia/Tokyo', names: { en: 'Tokyo', 'zh-CN': '东京', ja: '東京' } },
  { id: 'singapore', timeZone: 'Asia/Singapore', names: { en: 'Singapore', 'zh-CN': '新加坡', ja: 'シンガポール' } },
  { id: 'seoul', timeZone: 'Asia/Seoul', names: { en: 'Seoul', 'zh-CN': '首尔', ja: 'ソウル' } },
  { id: 'sydney', timeZone: 'Australia/Sydney', names: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' } },
  { id: 'mumbai', timeZone: 'Asia/Kolkata', names: { en: 'Bengaluru / Mumbai', 'zh-CN': '班加罗尔 / 孟买', ja: 'ベンガルール・ムンバイ' } },
  { id: 'dubai', timeZone: 'Asia/Dubai', names: { en: 'Dubai', 'zh-CN': '迪拜', ja: 'ドバイ' } },
  { id: 'london', timeZone: 'Europe/London', names: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' } },
  { id: 'berlin', timeZone: 'Europe/Berlin', names: { en: 'Berlin / Paris', 'zh-CN': '柏林 / 巴黎', ja: 'ベルリン・パリ' } },
  { id: 'new-york', timeZone: 'America/New_York', names: { en: 'New York', 'zh-CN': '纽约', ja: 'ニューヨーク' } },
  { id: 'chicago', timeZone: 'America/Chicago', names: { en: 'Chicago', 'zh-CN': '芝加哥', ja: 'シカゴ' } },
  { id: 'san-francisco', timeZone: 'America/Los_Angeles', names: { en: 'San Francisco', 'zh-CN': '旧金山', ja: 'サンフランシスコ' } },
  { id: 'sao-paulo', timeZone: 'America/Sao_Paulo', names: { en: 'São Paulo', 'zh-CN': '圣保罗', ja: 'サンパウロ' } },
  { id: 'utc', timeZone: 'UTC', names: { en: 'UTC', 'zh-CN': 'UTC 标准时', ja: 'UTC' } },
]

type SlotQuality = 'work' | 'extended' | 'night'

function getLocalParts(utcDate: Date, timeZone: string): {
  hour: number
  minute: number
  dayLabel: string
  hm: string
  offsetStr: string
} {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    hourCycle: 'h23',
  })
  const parts = dtf.formatToParts(utcDate)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const hour = Number(get('hour')) % 24
  const minute = Number(get('minute'))
  const dayLabel = `${get('weekday')}, ${get('month')} ${get('day')}`

  const tzParts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'shortOffset',
  }).formatToParts(utcDate)
  const offsetStr = tzParts.find((p) => p.type === 'timeZoneName')?.value ?? 'UTC'

  return {
    hour,
    minute,
    dayLabel,
    hm: `${pad2(hour)}:${pad2(minute)}`,
    offsetStr,
  }
}

function classifyHour(hour: number, workStart: number, workEnd: number): SlotQuality {
  if (hour >= workStart && hour < workEnd) return 'work'
  if ((hour >= Math.max(6, workStart - 2) && hour < workStart) || (hour >= workEnd && hour < Math.min(22, workEnd + 3))) {
    return 'extended'
  }
  return 'night'
}

function formatIcsUtc(date: Date): string {
  return (
    date.getUTCFullYear().toString() +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    'T' +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    '00Z'
  )
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function foldIcsLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= maxOctets) return line
  const chunks: string[] = []
  let current = ''
  let currentBytes = 0
  for (const ch of line) {
    const chBytes = encoder.encode(ch).length
    if (currentBytes + chBytes > maxOctets && current.length > 0) {
      chunks.push(current)
      current = ` ${ch}`
      currentBytes = 1 + chBytes
    } else {
      current += ch
      currentBytes += chBytes
    }
  }
  if (current.length > 0) chunks.push(current)
  return chunks.join('\r\n')
}

const COPY: Record<
  LocaleId,
  {
    controlsTitle: string
    dateLabel: string
    durationLabel: string
    workHoursLabel: string
    meetingTitleLabel: string
    addZoneLabel: string
    addZoneBtn: string
    gridTitle: string
    gridHint: string
    legendWork: string
    legendExtended: string
    legendNight: string
    legendGolden: string
    statGoldenCount: string
    statSelectedUtc: string
    statScore: string
    statParticipants: string
    jumpBest: string
    inviteTitle: string
    downloadIcs: string
    minZonesHint: string
    allWork: string
    mostlyGood: string
    someNight: string
  }
> = {
  en: {
    controlsTitle: 'Meeting Parameters & Team Cities',
    dateLabel: 'Meeting Date (UTC base)',
    durationLabel: 'Duration (min)',
    workHoursLabel: 'Core Working Hours',
    meetingTitleLabel: 'Meeting Title',
    addZoneLabel: 'Add City / Timezone',
    addZoneBtn: 'Add',
    gridTitle: '24-Hour Overlap Matrix (Click any UTC column to pick slot)',
    gridHint: 'Green = core work hours · Amber = early/late stretch · Dark = overnight',
    legendWork: 'Core Work',
    legendExtended: 'Stretch',
    legendNight: 'Night',
    legendGolden: 'Golden Overlap',
    statGoldenCount: 'Golden Hours',
    statSelectedUtc: 'Selected UTC Slot',
    statScore: 'Slot Comfort',
    statParticipants: 'Timezones',
    jumpBest: 'Pick Best Slot',
    inviteTitle: 'Multi-Timezone Invite Summary',
    downloadIcs: 'Export .ics',
    minZonesHint: 'Keep at least 2 cities to compare overlap.',
    allWork: 'Ideal (All Core)',
    mostlyGood: 'Workable (Stretch)',
    someNight: 'Off-Hours Alert',
  },
  'zh-CN': {
    controlsTitle: '会议参数与参会城市',
    dateLabel: '会议日期 (UTC 基准)',
    durationLabel: '会议时长 (分钟)',
    workHoursLabel: '核心工作时段',
    meetingTitleLabel: '会议主题',
    addZoneLabel: '添加城市 / 时区',
    addZoneBtn: '添加',
    gridTitle: '24 小时跨时区重叠矩阵（点击任意列选定会议时间）',
    gridHint: '绿 = 核心工作时间 · 琥珀 = 早晚弹性时段 · 灰暗 = 深夜休息',
    legendWork: '核心办公',
    legendExtended: '早晚弹性',
    legendNight: '深夜时段',
    legendGolden: '黄金重叠',
    statGoldenCount: '黄金重叠小时',
    statSelectedUtc: '已选 UTC 时段',
    statScore: '参会舒适度',
    statParticipants: '对比时区数',
    jumpBest: '自动选最佳时段',
    inviteTitle: '多时区会议邀请文本',
    downloadIcs: '导出 .ics 日历',
    minZonesHint: '至少保留 2 个城市以便对比重叠时段。',
    allWork: '极佳（全员办公时段）',
    mostlyGood: '可行（含弹性时段）',
    someNight: '含深夜成员',
  },
  ja: {
    controlsTitle: '会議設定＆参加都市',
    dateLabel: '会議日 (UTC 基準)',
    durationLabel: '所要時間 (分)',
    workHoursLabel: 'コア業務時間',
    meetingTitleLabel: '会議タイトル',
    addZoneLabel: '都市・タイムゾーンを追加',
    addZoneBtn: '追加',
    gridTitle: '24時間タイムゾーン重複マトリクス（列をクリックして選択）',
    gridHint: '緑 = 業務時間 · 黄 = 早朝/夕方 · 暗 = 深夜',
    legendWork: '業務時間',
    legendExtended: '早朝/夕方',
    legendNight: '深夜',
    legendGolden: '最適重複',
    statGoldenCount: '最適時間帯',
    statSelectedUtc: '選択 UTC 枠',
    statScore: '快適度判定',
    statParticipants: '対象都市数',
    jumpBest: '最適枠を自動選択',
    inviteTitle: 'マルチタイムゾーン案内文',
    downloadIcs: '.ics 出力',
    minZonesHint: '比較のため最低2都市を維持してください。',
    allWork: '最適（全員業務内）',
    mostlyGood: '調整可能（早朝/夕方含む）',
    someNight: '深夜帯あり',
  },
}

export function MeetingTimezonePlannerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [dateStr, setDateStr] = useState('2026-12-09')
  const [durationMin, setDurationMin] = useState(60)
  const [workStart, setWorkStart] = useState(9)
  const [workEnd, setWorkEnd] = useState(18)
  const [meetingTitle, setMeetingTitle] = useState('Global Product Sync')
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'shanghai',
    'london',
    'new-york',
  ])
  const [addZoneId, setAddZoneId] = useState('tokyo')
  const [selectedUtcHour, setSelectedUtcHour] = useState(13)

  useEffect(() => {
    const now = new Date()
    const y = now.getUTCFullYear()
    const m = pad2(now.getUTCMonth() + 1)
    const d = pad2(now.getUTCDate())
    setDateStr(`${y}-${m}-${d}`)
  }, [])

  const activeZones = useMemo(
    () =>
      selectedIds
        .map((id) => ZONE_CATALOG.find((z) => z.id === id))
        .filter((z): z is ZonePreset => Boolean(z)),
    [selectedIds],
  )

  const availableToAdd = useMemo(
    () => ZONE_CATALOG.filter((z) => !selectedIds.includes(z.id)),
    [selectedIds],
  )

  const baseMidnightUtcMs = useMemo(() => {
    const parsed = Date.parse(`${dateStr}T00:00:00Z`)
    return Number.isFinite(parsed) ? parsed : Date.UTC(2026, 11, 9)
  }, [dateStr])

  const hourAnalysis = useMemo(() => {
    return Array.from({ length: 24 }, (_, utcHour) => {
      const slotDate = new Date(baseMidnightUtcMs + utcHour * 3600_000)
      const perZone = activeZones.map((zone) => {
        const parts = getLocalParts(slotDate, zone.timeZone)
        const quality = classifyHour(parts.hour, workStart, workEnd)
        return { zone, parts, quality }
      })
      const workCount = perZone.filter((p) => p.quality === 'work').length
      const nightCount = perZone.filter((p) => p.quality === 'night').length
      const score = workCount * 3 + (perZone.length - workCount - nightCount) * 1 - nightCount * 4
      const isGolden = activeZones.length > 0 && workCount === activeZones.length
      const isWorkable = activeZones.length > 0 && nightCount === 0
      return { utcHour, slotDate, perZone, workCount, nightCount, score, isGolden, isWorkable }
    })
  }, [baseMidnightUtcMs, activeZones, workStart, workEnd])

  const bestHour = useMemo(() => {
    let best = hourAnalysis[0]
    for (const h of hourAnalysis) {
      if (h.score > best.score) best = h
    }
    return best
  }, [hourAnalysis])

  const goldenCount = hourAnalysis.filter((h) => h.isGolden).length
  const currentSlot = hourAnalysis[selectedUtcHour] ?? hourAnalysis[0]

  const inviteSummary = useMemo(() => {
    const startUtc = new Date(baseMidnightUtcMs + selectedUtcHour * 3600_000)
    const endUtc = new Date(startUtc.getTime() + durationMin * 60_000)
    const lines = [
      `📅 ${meetingTitle || 'Team Meeting'} (${durationMin} min)`,
      `UTC: ${dateStr} ${pad2(selectedUtcHour)}:00 – ${pad2(endUtc.getUTCHours())}:${pad2(endUtc.getUTCMinutes())} UTC`,
      '',
    ]
    for (const zone of activeZones) {
      const s = getLocalParts(startUtc, zone.timeZone)
      const e = getLocalParts(endUtc, zone.timeZone)
      lines.push(`• ${zone.names[locale]} (${s.offsetStr}): ${s.dayLabel} · ${s.hm} – ${e.hm}`)
    }
    return lines.join('\n')
  }, [baseMidnightUtcMs, selectedUtcHour, durationMin, meetingTitle, dateStr, activeZones, locale])

  const handleDownloadIcs = () => {
    const startUtc = new Date(baseMidnightUtcMs + selectedUtcHour * 3600_000)
    const endUtc = new Date(startUtc.getTime() + durationMin * 60_000)
    const ics =
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//PaneTool//Meeting Timezone Planner//EN',
        'BEGIN:VEVENT',
        `UID:panetool-${startUtc.getTime()}@panetool.com`,
        `DTSTAMP:${formatIcsUtc(new Date())}`,
        `DTSTART:${formatIcsUtc(startUtc)}`,
        `DTEND:${formatIcsUtc(endUtc)}`,
        `SUMMARY:${escapeIcsText((meetingTitle || 'Team Meeting').replace(/\r?\n/g, ' '))}`,
        `DESCRIPTION:${escapeIcsText(inviteSummary)}`,
        'END:VEVENT',
        'END:VCALENDAR',
      ]
        .map((line) => foldIcsLine(line))
        .join('\r\n') + '\r\n'
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meeting-${dateStr}-${pad2(selectedUtcHour)}00utc.ics`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const slotComfortLabel = currentSlot.isGolden
    ? copy.allWork
    : currentSlot.isWorkable
      ? copy.mostlyGood
      : copy.someNight

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="TIMEZONE PLANNER"
        title={copy.controlsTitle}
        actions={
          <ToolButton
            size="sm"
            onClick={() => setSelectedUtcHour(bestHour.utcHour)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {copy.jumpBest} ({pad2(bestHour.utcHour)}:00 UTC)
          </ToolButton>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <ToolField label={copy.meetingTitleLabel} className="lg:col-span-2">
            <ToolInput
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
            />
          </ToolField>

          <ToolField label={copy.dateLabel}>
            <ToolInput
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
            />
          </ToolField>

          <ToolField label={copy.durationLabel}>
            <ToolSelect
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
            >
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
              <option value={120}>120 min</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.workHoursLabel}>
            <div className="flex items-center gap-1.5">
              <ToolSelect
                value={workStart}
                onChange={(e) => setWorkStart(Number(e.target.value))}
                className="px-2 text-xs"
              >
                {[7, 8, 9, 10, 11].map((h) => (
                  <option key={h} value={h}>
                    {pad2(h)}:00
                  </option>
                ))}
              </ToolSelect>
              <span className="text-xs text-[var(--pt-ink-muted)]">–</span>
              <ToolSelect
                value={workEnd}
                onChange={(e) => setWorkEnd(Number(e.target.value))}
                className="px-2 text-xs"
              >
                {[16, 17, 18, 19, 20].map((h) => (
                  <option key={h} value={h}>
                    {pad2(h)}:00
                  </option>
                ))}
              </ToolSelect>
            </div>
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-[var(--pt-border-subtle)] pt-3.5">
          <ToolField label={copy.addZoneLabel} className="min-w-[220px] flex-1">
            <ToolSelect
              value={addZoneId}
              onChange={(e) => setAddZoneId(e.target.value)}
              disabled={availableToAdd.length === 0}
            >
              {availableToAdd.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.names[locale]} ({z.timeZone})
                </option>
              ))}
            </ToolSelect>
          </ToolField>
          <ToolButton
            variant="secondary"
            disabled={availableToAdd.length === 0}
            onClick={() => {
              const target = availableToAdd.find((z) => z.id === addZoneId) ?? availableToAdd[0]
              if (!target) return
              const next = [...selectedIds, target.id]
              setSelectedIds(next)
              const remaining = ZONE_CATALOG.find((z) => !next.includes(z.id))
              if (remaining) setAddZoneId(remaining.id)
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            {copy.addZoneBtn}
          </ToolButton>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statGoldenCount} value={`${goldenCount} h`} />
        <StatTile label={copy.statSelectedUtc} value={`${pad2(selectedUtcHour)}:00 UTC`} />
        <StatTile label={copy.statScore} value={slotComfortLabel} />
        <StatTile label={copy.statParticipants} value={activeZones.length} />
      </div>

      <ToolPanel
        eyebrow="OVERLAP MATRIX"
        title={copy.gridTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/70" />
              {copy.legendWork}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/65" />
              {copy.legendExtended}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--pt-surface-alt)] border border-[var(--pt-border)]" />
              {copy.legendNight}
            </span>
            <ToolBadge tone="accent">{copy.legendGolden}</ToolBadge>
          </div>
        }
      >
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.gridHint}</p>
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[820px] space-y-1.5">
            <div className="grid grid-cols-[170px_repeat(24,minmax(26px,1fr))] items-center gap-1">
              <div className="pt-label flex items-center gap-1 px-1">
                <Globe2 className="h-3.5 w-3.5" />
                UTC
              </div>
              {hourAnalysis.map((h) => {
                const isSelected = h.utcHour === selectedUtcHour
                return (
                  <button
                    key={h.utcHour}
                    type="button"
                    onClick={() => setSelectedUtcHour(h.utcHour)}
                    className={cn(
                      'cursor-pointer rounded-md py-1 text-center pt-mono text-[0.75rem] font-bold transition-all',
                      isSelected
                        ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] ring-2 ring-[var(--pt-accent)]/40'
                        : h.isGolden
                          ? 'border border-[var(--pt-accent)]/60 bg-[var(--pt-accent)]/15 text-[var(--pt-accent)]'
                          : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {pad2(h.utcHour)}
                  </button>
                )
              })}
            </div>

            {activeZones.map((zone, zIdx) => {
              const selectedParts = currentSlot.perZone[zIdx]?.parts
              return (
                <div
                  key={zone.id}
                  className="grid grid-cols-[170px_repeat(24,minmax(26px,1fr))] items-center gap-1"
                >
                  <div className="flex items-center justify-between gap-1 pr-1">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                        {zone.names[locale]}
                      </div>
                      <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {selectedParts?.hm} · {selectedParts?.offsetStr}
                      </div>
                    </div>
                    {activeZones.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds((prev) => prev.filter((id) => id !== zone.id))
                        }
                        className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        aria-label={`Remove ${zone.names.en}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {hourAnalysis.map((h) => {
                    const cell = h.perZone[zIdx]
                    const isSelected = h.utcHour === selectedUtcHour
                    const colorClass =
                      cell.quality === 'work'
                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/35'
                        : cell.quality === 'extended'
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/35'
                          : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] border-[var(--pt-border-subtle)]'
                    return (
                      <button
                        key={h.utcHour}
                        type="button"
                        onClick={() => setSelectedUtcHour(h.utcHour)}
                        title={`${zone.names[locale]}: ${cell.parts.dayLabel} ${cell.parts.hm}`}
                        className={cn(
                          'cursor-pointer rounded-md border py-1.5 text-center pt-mono text-[0.75rem] font-semibold transition-transform',
                          colorClass,
                          isSelected &&
                            'ring-2 ring-[var(--pt-accent)] font-extrabold scale-[1.06]',
                        )}
                      >
                        {pad2(cell.parts.hour)}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="SHARE & CALENDAR"
        title={copy.inviteTitle}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton size="sm" variant="secondary" onClick={handleDownloadIcs}>
              <Download className="h-3.5 w-3.5" />
              {copy.downloadIcs}
            </ToolButton>
            <CopyButton value={inviteSummary} />
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap gap-2">
          {currentSlot.perZone.map((entry) => (
            <div
              key={entry.zone.id}
              className="flex items-center gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              <span className="font-semibold text-[var(--pt-ink)]">
                {entry.zone.names[locale]}
              </span>
              <span className="pt-mono text-[var(--pt-ink-soft)]">
                {entry.parts.dayLabel} {entry.parts.hm}
              </span>
            </div>
          ))}
        </div>
        <CodeOutput value={inviteSummary} copyable={false} />
      </ToolPanel>
    </div>
  )
}
