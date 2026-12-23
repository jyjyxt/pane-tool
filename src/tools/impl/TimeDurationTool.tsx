import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pad2 } from '#/tools/time/timeFormat'

interface DurationRow {
  id: string
  sign: 1 | -1
  label: string
  hours: number
  minutes: number
  seconds: number
}

interface ShiftRow {
  id: string
  dayLabel: string
  start: string
  end: string
  breakMin: number
}

function formatSignedSeconds(totalSec: number): string {
  const neg = totalSec < 0
  const abs = Math.abs(Math.round(totalSec))
  const h = Math.floor(abs / 3600)
  const m = Math.floor((abs % 3600) / 60)
  const s = abs % 60
  return `${neg ? '−' : ''}${pad2(h)}:${pad2(m)}:${pad2(s)}`
}

function calcShiftMinutes(start: string, end: string, breakMin: number): number {
  const smatch = /^(\d{1,2}):(\d{2})$/.exec(start.trim())
  const ematch = /^(\d{1,2}):(\d{2})$/.exec(end.trim())
  if (!smatch || !ematch) return 0
  const sh = Number(smatch[1])
  const sm = Number(smatch[2])
  const eh = Number(ematch[1])
  const em = Number(ematch[2])
  if (
    [sh, sm, eh, em].some((n) => !Number.isFinite(n)) ||
    sh > 23 ||
    sm > 59 ||
    eh > 23 ||
    em > 59
  ) {
    return 0
  }
  const safeBreak = Number.isFinite(breakMin) ? Math.max(0, breakMin) : 0
  const startTotal = sh * 60 + sm
  let endTotal = eh * 60 + em
  if (endTotal < startTotal) {
    // Overnight shift support
    endTotal += 24 * 60
  }
  return Math.max(0, endTotal - startTotal - safeBreak)
}

const COPY: Record<
  LocaleId,
  {
    adderEyebrow: string
    adderTitle: string
    addRow: string
    resetRows: string
    opLabel: string
    noteLabel: string
    notePlaceholder: string
    hours: string
    minutes: string
    seconds: string
    totalHms: string
    decimalHours: string
    totalMinutes: string
    totalSeconds: string
    copyTotal: string
    shiftEyebrow: string
    shiftTitle: string
    dayCol: string
    startCol: string
    endCol: string
    breakCol: string
    netCol: string
    hourlyRateLabel: string
    hourlyRateHint: string
    weeklyTotal: string
    weeklyDecimal: string
    estimatedPay: string
    addShift: string
    resetShifts: string
    copyTimesheet: string
    defaultDays: string[]
    shiftNote: string
    hourUnit: string
    minUnit: string
  }
> = {
  en: {
    adderEyebrow: 'Duration Math',
    adderTitle: 'Time Duration Adder & Subtractor',
    addRow: 'Add Row',
    resetRows: 'Reset',
    opLabel: 'Op',
    noteLabel: 'Note (Optional)',
    notePlaceholder: 'e.g. Video Clip 1, Design Review…',
    hours: 'Hours',
    minutes: 'Min',
    seconds: 'Sec',
    totalHms: 'Total (HH:MM:SS)',
    decimalHours: 'Decimal Hours',
    totalMinutes: 'Total Minutes',
    totalSeconds: 'Total Seconds',
    copyTotal: 'Copy Result',
    shiftEyebrow: 'Timesheet & Shifts',
    shiftTitle: 'Work Hours & Break Calculator',
    dayCol: 'Label / Day',
    startCol: 'Clock In',
    endCol: 'Clock Out',
    breakCol: 'Break (min)',
    netCol: 'Net Hours',
    hourlyRateLabel: 'Hourly Rate (Optional)',
    hourlyRateHint: 'Leave 0 to hide pay estimate',
    weeklyTotal: 'Total Worked',
    weeklyDecimal: 'Decimal Hours',
    estimatedPay: 'Estimated Total',
    addShift: 'Add Day',
    resetShifts: 'Reset Week',
    copyTimesheet: 'Copy Timesheet',
    defaultDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    shiftNote: 'Supports overnight shifts automatically when Clock Out is earlier than Clock In.',
    hourUnit: 'h',
    minUnit: 'm',
  },
  'zh-CN': {
    adderEyebrow: '时长加减',
    adderTitle: '多段时长累加 / 相减计算器',
    addRow: '新增一行',
    resetRows: '重置',
    opLabel: '符号',
    noteLabel: '备注（可选）',
    notePlaceholder: '例如：片段一、播客剪辑、会议耗时…',
    hours: '时',
    minutes: '分',
    seconds: '秒',
    totalHms: '总时长（HH:MM:SS）',
    decimalHours: '小数小时',
    totalMinutes: '总分钟数',
    totalSeconds: '总秒数',
    copyTotal: '复制结果',
    shiftEyebrow: '工时考勤',
    shiftTitle: '上下班工时与午休扣除计算',
    dayCol: '日期 / 班次',
    startCol: '上班时间',
    endCol: '下班时间',
    breakCol: '午休扣除（分）',
    netCol: '净工时',
    hourlyRateLabel: '时薪（可选）',
    hourlyRateHint: '填 0 则仅统计工时',
    weeklyTotal: '累计净工时',
    weeklyDecimal: '折合小数小时',
    estimatedPay: '预估薪酬',
    addShift: '新增班次',
    resetShifts: '恢复周一至周五',
    copyTimesheet: '复制工时表',
    defaultDays: ['周一', '周二', '周三', '周四', '周五'],
    shiftNote: '支持跨零点夜班：当「下班时间」早于「上班时间」时自动按次日计算。',
    hourUnit: '小时',
    minUnit: '分钟',
  },
  ja: {
    adderEyebrow: '時間計算',
    adderTitle: '複数タイム加算・減算ツール',
    addRow: '行を追加',
    resetRows: 'リセット',
    opLabel: '記号',
    noteLabel: 'メモ（任意）',
    notePlaceholder: '例：動画クリップ1、会議時間…',
    hours: '時間',
    minutes: '分',
    seconds: '秒',
    totalHms: '合計 (HH:MM:SS)',
    decimalHours: '10進数時間',
    totalMinutes: '合計分数',
    totalSeconds: '合計秒数',
    copyTotal: '結果をコピー',
    shiftEyebrow: '勤務時間・シフト',
    shiftTitle: '労働時間 & 休憩控除計算機',
    dayCol: '曜日 / シフト',
    startCol: '出勤時刻',
    endCol: '退勤時刻',
    breakCol: '休憩 (分)',
    netCol: '実働時間',
    hourlyRateLabel: '時給（任意）',
    hourlyRateHint: '0 の場合は金額計算を省略',
    weeklyTotal: '合計実働時間',
    weeklyDecimal: '10進数時間',
    estimatedPay: '概算金額',
    addShift: '行を追加',
    resetShifts: '平日5日に戻す',
    copyTimesheet: '勤怠表をコピー',
    defaultDays: ['月', '火', '水', '木', '金'],
    shiftNote: '退勤時刻が出勤時刻より早い場合は自動的に日跨ぎ（夜勤）として計算されます。',
    hourUnit: '時間',
    minUnit: '分',
  },
}

const INITIAL_ROWS: DurationRow[] = [
  { id: 'r1', sign: 1, label: '', hours: 1, minutes: 35, seconds: 20 },
  { id: 'r2', sign: 1, label: '', hours: 0, minutes: 48, seconds: 45 },
]

function makeDefaultShifts(labels: string[]): ShiftRow[] {
  return labels.map((dayLabel, i) => ({
    id: `s-${i + 1}`,
    dayLabel,
    start: '09:00',
    end: '18:00',
    breakMin: 60,
  }))
}

export function TimeDurationTool() {
  const copy = useLocalizedCopy(COPY)

  const [rows, setRows] = useState<DurationRow[]>(INITIAL_ROWS)
  const [shifts, setShifts] = useState<ShiftRow[]>(() =>
    makeDefaultShifts(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
  )
  const [hourlyRate, setHourlyRate] = useState(0)

  const durationTotals = useMemo(() => {
    const totalSec = rows.reduce(
      (acc, r) =>
        acc + r.sign * (Math.max(0, r.hours) * 3600 + Math.max(0, r.minutes) * 60 + Math.max(0, r.seconds)),
      0,
    )
    return {
      totalSec,
      hms: formatSignedSeconds(totalSec),
      decimalHours: (totalSec / 3600).toFixed(2),
      totalMinutes: (totalSec / 60).toFixed(2),
    }
  }, [rows])

  const shiftTotals = useMemo(() => {
    const perRow = shifts.map((s) => calcShiftMinutes(s.start, s.end, s.breakMin))
    const totalMin = perRow.reduce((a, b) => a + b, 0)
    const hours = Math.floor(totalMin / 60)
    const mins = totalMin % 60
    const decimal = totalMin / 60
    return {
      perRow,
      totalMin,
      readable: `${hours}${copy.hourUnit} ${mins}${copy.minUnit}`,
      decimalStr: decimal.toFixed(2),
      pay: hourlyRate > 0 ? (decimal * hourlyRate).toFixed(2) : null,
    }
  }, [shifts, hourlyRate, copy.hourUnit, copy.minUnit])

  const updateRow = (id: string, patch: Partial<DurationRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { id: `r-${Date.now()}`, sign: 1, label: '', hours: 0, minutes: 30, seconds: 0 },
    ])
  }

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev))
  }

  const updateShift = (id: string, patch: Partial<ShiftRow>) => {
    setShifts((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  const addShift = () => {
    setShifts((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}`,
        dayLabel: `#${prev.length + 1}`,
        start: '09:00',
        end: '18:00',
        breakMin: 60,
      },
    ])
  }

  const removeShift = (id: string) => {
    setShifts((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== id) : prev))
  }

  const timesheetText = useMemo(() => {
    const lines = shifts.map((s, idx) => {
      const m = shiftTotals.perRow[idx] ?? 0
      return `${s.dayLabel}: ${s.start}–${s.end} (-${s.breakMin}m) = ${Math.floor(m / 60)}h ${m % 60}m`
    })
    lines.push(`Total: ${shiftTotals.readable} (${shiftTotals.decimalStr}h)`)
    return lines.join('\n')
  }, [shifts, shiftTotals])

  return (
    <div className="space-y-4">
      {/* 1. Multi-Row Duration Adder / Subtractor */}
      <ToolPanel
        eyebrow={copy.adderEyebrow}
        title={copy.adderTitle}
        actions={
          <div className="flex items-center gap-2">
            <CopyButton value={durationTotals.hms} label={copy.copyTotal} />
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setRows(INITIAL_ROWS)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetRows}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          {rows.map((row) => (
            <div
              key={row.id}
              className="pt-row-card grid grid-cols-12 items-end gap-2 p-3"
            >
              <ToolField label={copy.opLabel} className="col-span-3 sm:col-span-2">
                <ToolSelect
                  value={row.sign}
                  onChange={(e) =>
                    updateRow(row.id, { sign: Number(e.target.value) === -1 ? -1 : 1 })
                  }
                >
                  <option value={1}>+</option>
                  <option value={-1}>−</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.hours} className="col-span-3 sm:col-span-2">
                <ToolInput
                  type="number"
                  min={0}
                  value={row.hours}
                  onChange={(e) =>
                    updateRow(row.id, { hours: Math.max(0, Number(e.target.value) || 0) })
                  }
                />
              </ToolField>

              <ToolField label={copy.minutes} className="col-span-3 sm:col-span-2">
                <ToolInput
                  type="number"
                  min={0}
                  value={row.minutes}
                  onChange={(e) =>
                    updateRow(row.id, {
                      minutes: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </ToolField>

              <ToolField label={copy.seconds} className="col-span-3 sm:col-span-2">
                <ToolInput
                  type="number"
                  min={0}
                  value={row.seconds}
                  onChange={(e) =>
                    updateRow(row.id, {
                      seconds: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </ToolField>

              <ToolField label={copy.noteLabel} className="col-span-10 sm:col-span-3">
                <ToolInput
                  value={row.label}
                  onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  placeholder={copy.notePlaceholder}
                />
              </ToolField>

              <div className="col-span-2 flex justify-end sm:col-span-1">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={rows.length <= 1}
                  onClick={() => removeRow(row.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            </div>
          ))}

          <div>
            <ToolButton variant="secondary" size="sm" onClick={addRow}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addRow}</span>
            </ToolButton>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 lg:grid-cols-4">
            <StatTile label={copy.totalHms} value={durationTotals.hms} />
            <StatTile
              label={copy.decimalHours}
              value={`${durationTotals.decimalHours} h`}
            />
            <StatTile label={copy.totalMinutes} value={durationTotals.totalMinutes} />
            <StatTile
              label={copy.totalSeconds}
              value={durationTotals.totalSec.toLocaleString()}
            />
          </div>
        </div>
      </ToolPanel>

      {/* 2. Work Hours & Shift Calculator */}
      <ToolPanel
        eyebrow={copy.shiftEyebrow}
        title={copy.shiftTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={timesheetText} label={copy.copyTimesheet} />
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setShifts(makeDefaultShifts(copy.defaultDays))}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetShifts}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2.5">
            {shifts.map((shift, idx) => {
              const netMin = shiftTotals.perRow[idx] ?? 0
              return (
                <div
                  key={shift.id}
                  className="pt-row-card grid grid-cols-12 items-end gap-2 p-3"
                >
                  <ToolField label={copy.dayCol} className="col-span-6 sm:col-span-2">
                    <ToolInput
                      value={shift.dayLabel}
                      onChange={(e) =>
                        updateShift(shift.id, { dayLabel: e.target.value })
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.startCol} className="col-span-6 sm:col-span-3">
                    <ToolInput
                      type="time"
                      value={shift.start}
                      onChange={(e) =>
                        updateShift(shift.id, { start: e.target.value })
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.endCol} className="col-span-6 sm:col-span-3">
                    <ToolInput
                      type="time"
                      value={shift.end}
                      onChange={(e) =>
                        updateShift(shift.id, { end: e.target.value })
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.breakCol} className="col-span-4 sm:col-span-2">
                    <ToolInput
                      type="number"
                      min={0}
                      max={600}
                      value={shift.breakMin}
                      onChange={(e) =>
                        updateShift(shift.id, {
                          breakMin: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                    />
                  </ToolField>
                  <div className="col-span-2 flex items-center justify-between gap-1 sm:col-span-2">
                    <div className="min-w-0">
                      <div className="pt-label">{copy.netCol}</div>
                      <div className="pt-mono mt-1 text-xs font-bold tabular-nums text-[var(--pt-accent)]">
                        {pad2(Math.floor(netMin / 60))}:{pad2(netMin % 60)}
                      </div>
                    </div>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={shifts.length <= 1}
                      onClick={() => removeShift(shift.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <ToolButton variant="secondary" size="sm" onClick={addShift}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addShift}</span>
            </ToolButton>

            <ToolField
              label={copy.hourlyRateLabel}
              hint={copy.hourlyRateHint}
              className="w-full sm:w-56"
            >
              <ToolInput
                type="number"
                min={0}
                step="0.5"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Math.max(0, Number(e.target.value) || 0))}
              />
            </ToolField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile label={copy.weeklyTotal} value={shiftTotals.readable} />
            <StatTile
              label={copy.weeklyDecimal}
              value={`${shiftTotals.decimalStr} h`}
            />
            <StatTile
              label={copy.estimatedPay}
              value={shiftTotals.pay ? shiftTotals.pay : '—'}
            />
          </div>

          <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
            {copy.shiftNote}
          </p>
        </div>
      </ToolPanel>
    </div>
  )
}
