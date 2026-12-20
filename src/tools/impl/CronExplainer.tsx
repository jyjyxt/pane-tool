import { useMemo, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

type CronFieldKind = 'minute' | 'hour' | 'day' | 'month' | 'weekday'

const SAMPLE_CRON = '30 8 * * 1-5'

const CRON_PRESETS = [
  { id: 'every5m', expr: '*/5 * * * *' },
  { id: 'hourly', expr: '0 * * * *' },
  { id: 'daily0900', expr: '0 9 * * *' },
  { id: 'weekdays0830', expr: '30 8 * * 1-5' },
  { id: 'firstOfMonth', expr: '0 0 1 * *' },
] as const

type CronPresetId = (typeof CRON_PRESETS)[number]['id']

const CRON_COPY: Record<
  LocaleId,
  {
    dateLocale: string
    presets: Record<CronPresetId, string>
    errorFieldCount: string
    errorInvalidSyntax: string
    fieldLabels: Record<CronFieldKind, string>
    describeField: (kind: CronFieldKind, raw: string) => string
    formatSummary: (parts: Record<CronFieldKind, string>) => string
    scheduleEyebrow: string
    scheduleTitle: string
    expressionLabel: string
    breakdownEyebrow: string
    breakdownTitle: string
    previewEyebrow: string
    previewTitle: string
    noMatchingRuns: string
    sampleBtn: string
  }
> = {
  en: {
    dateLocale: 'en',
    presets: {
      every5m: 'Every 5 min',
      hourly: 'Hourly',
      daily0900: 'Daily 09:00',
      weekdays0830: 'Weekdays 08:30',
      firstOfMonth: '1st of Month',
    },
    errorFieldCount:
      'Standard cron expects 5 fields: minute hour day-of-month month day-of-week.',
    errorInvalidSyntax: 'One or more cron fields have invalid ranges or syntax.',
    fieldLabels: {
      minute: 'Minute (0–59)',
      hour: 'Hour (0–23)',
      day: 'Day of Month (1–31)',
      month: 'Month (1–12)',
      weekday: 'Day of Week (0–6)',
    },
    describeField: (kind, raw) => {
      const units: Record<CronFieldKind, string> = {
        minute: 'minute',
        hour: 'hour',
        day: 'day',
        month: 'month',
        weekday: 'weekday',
      }
      const dowNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      const unit = units[kind]
      if (raw === '*') return `every ${unit}`
      if (raw.startsWith('*/')) return `every ${raw.slice(2)} ${unit}s`
      if (kind === 'weekday' && /^\d+$/.test(raw) && dowNames[Number(raw)]) {
        return dowNames[Number(raw)]
      }
      return `${unit} ${raw}`
    },
    formatSummary: ({ minute, hour, day, month, weekday }) =>
      `Runs at ${minute}, ${hour}, on ${day} of ${month} (${weekday}).`,
    scheduleEyebrow: '5-Field Schedule',
    scheduleTitle: 'Cron Expression',
    expressionLabel: 'Expression (min hour dom mon dow)',
    breakdownEyebrow: 'Breakdown',
    breakdownTitle: 'Field Meanings',
    previewEyebrow: 'Schedule Preview',
    previewTitle: 'Next 8 Executions (Local)',
    noMatchingRuns: 'No matching executions found within the next 12 months.',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    presets: {
      every5m: '每 5 分钟',
      hourly: '每小时',
      daily0900: '每天 09:00',
      weekdays0830: '工作日 08:30',
      firstOfMonth: '每月 1 日',
    },
    errorFieldCount: '标准 Cron 表达式需要 5 个字段：分、时、日、月、周。',
    errorInvalidSyntax: '一个或多个 Cron 字段的取值范围或语法无效。',
    fieldLabels: {
      minute: '分钟 (0–59)',
      hour: '小时 (0–23)',
      day: '日期 (1–31)',
      month: '月份 (1–12)',
      weekday: '星期 (0–6)',
    },
    describeField: (kind, raw) => {
      const dowNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
      if (raw === '*') {
        return {
          minute: '每分钟',
          hour: '每小时',
          day: '每天',
          month: '每月',
          weekday: '不限星期',
        }[kind]
      }
      if (raw.startsWith('*/')) {
        const step = raw.slice(2)
        return {
          minute: `每 ${step} 分钟`,
          hour: `每 ${step} 小时`,
          day: `每 ${step} 天`,
          month: `每 ${step} 个月`,
          weekday: `每 ${step} 天（按周）`,
        }[kind]
      }
      if (kind === 'weekday' && /^\d+$/.test(raw) && dowNames[Number(raw)]) {
        return dowNames[Number(raw)]
      }
      return {
        minute: `第 ${raw} 分`,
        hour: `第 ${raw} 时`,
        day: `${raw} 日`,
        month: `${raw} 月`,
        weekday: `星期 ${raw}`,
      }[kind]
    },
    formatSummary: ({ minute, hour, day, month, weekday }) =>
      `执行规则：${month}、${day}（${weekday}），${hour} ${minute}。`,
    scheduleEyebrow: '5 字段调度',
    scheduleTitle: 'Cron 表达式',
    expressionLabel: '表达式（分 时 日 月 周）',
    breakdownEyebrow: '字段拆解',
    breakdownTitle: '各字段含义',
    previewEyebrow: '执行预览',
    previewTitle: '接下来 8 次执行时间（本地）',
    noMatchingRuns: '未来 12 个月内未找到匹配的执行时间。',
    sampleBtn: '示例',
  },
  ja: {
    dateLocale: 'ja',
    presets: {
      every5m: '5分ごと',
      hourly: '毎時',
      daily0900: '毎日 09:00',
      weekdays0830: '平日 08:30',
      firstOfMonth: '毎月1日',
    },
    errorFieldCount:
      '標準の Cron 式は5つのフィールド（分・時・日・月・曜日）が必要です。',
    errorInvalidSyntax: '1つ以上の Cron フィールドの範囲または構文が無効です。',
    fieldLabels: {
      minute: '分 (0–59)',
      hour: '時 (0–23)',
      day: '日 (1–31)',
      month: '月 (1–12)',
      weekday: '曜日 (0–6)',
    },
    describeField: (kind, raw) => {
      const dowNames = ['日', '月', '火', '水', '木', '金', '土']
      if (raw === '*') {
        return {
          minute: '毎分',
          hour: '毎時',
          day: '毎日',
          month: '毎月',
          weekday: '全曜日',
        }[kind]
      }
      if (raw.startsWith('*/')) {
        const step = raw.slice(2)
        return {
          minute: `${step}分ごと`,
          hour: `${step}時間ごと`,
          day: `${step}日ごと`,
          month: `${step}か月ごと`,
          weekday: `${step}日ごと（曜日）`,
        }[kind]
      }
      if (kind === 'weekday' && /^\d+$/.test(raw) && dowNames[Number(raw)]) {
        return `${dowNames[Number(raw)]}曜日`
      }
      return {
        minute: `${raw}分`,
        hour: `${raw}時`,
        day: `${raw}日`,
        month: `${raw}月`,
        weekday: `曜日 ${raw}`,
      }[kind]
    },
    formatSummary: ({ minute, hour, day, month, weekday }) =>
      `実行スケジュール：${month}・${day}（${weekday}）、${hour}・${minute} に実行。`,
    scheduleEyebrow: '5フィールドスケジュール',
    scheduleTitle: 'Cron 式',
    expressionLabel: 'Cron 式（分 時 日 月 曜日）',
    breakdownEyebrow: '内訳',
    breakdownTitle: '各フィールドの意味',
    previewEyebrow: '実行プレビュー',
    previewTitle: '次の8回の実行予定（ローカル時刻）',
    noMatchingRuns: '今後12か月以内に一致する実行予定が見つかりませんでした。',
    sampleBtn: 'サンプル',
  },
}

function parseField(field: string, min: number, max: number): Set<number> | null {
  const out = new Set<number>()
  for (const rawPart of field.split(',')) {
    const part = rawPart.trim()
    if (!part) return null
    const [rangeStr, stepStr] = part.split('/')
    const step = stepStr ? Number(stepStr) : 1
    if (!Number.isInteger(step) || step <= 0) return null

    let start = min
    let end = max
    if (rangeStr !== '*') {
      if (rangeStr.includes('-')) {
        const [a, b] = rangeStr.split('-').map(Number)
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < min || b > max || a > b) {
          return null
        }
        start = a
        end = b
      } else {
        const val = Number(rangeStr)
        if (!Number.isInteger(val) || val < min || val > max) return null
        start = val
        end = stepStr ? max : val
      }
    }
    for (let v = start; v <= end; v += step) {
      out.add(v)
    }
  }
  return out.size > 0 ? out : null
}

export function CronExplainer() {
  const copy = useLocalizedCopy(CRON_COPY)
  const [expr, setExpr] = useState('')
  useRelayedText('cron-explainer', setExpr)

  const result = useMemo(() => {
    const trimmed = expr.trim()
    if (!trimmed) {
      return {
        empty: true,
        error: null as string | null,
        summary: '',
        runs: [] as Date[],
        fields: [] as Array<{ id: CronFieldKind; label: string; raw: string; desc: string }>,
      }
    }
    const parts = trimmed.split(/\s+/)
    if (parts.length !== 5) {
      return {
        empty: false,
        error: copy.errorFieldCount,
        summary: '',
        runs: [] as Date[],
        fields: [] as Array<{ id: CronFieldKind; label: string; raw: string; desc: string }>,
      }
    }
    const [mStr, hStr, domStr, monStr, dowStr] = parts
    const mins = parseField(mStr, 0, 59)
    const hours = parseField(hStr, 0, 23)
    const doms = parseField(domStr, 1, 31)
    const mons = parseField(monStr, 1, 12)
    const dows = parseField(dowStr, 0, 6)

    if (!mins || !hours || !doms || !mons || !dows) {
      return {
        empty: false,
        error: copy.errorInvalidSyntax,
        summary: '',
        runs: [] as Date[],
        fields: [],
      }
    }

    const runs: Date[] = []
    const cursor = new Date()
    cursor.setSeconds(0, 0)
    cursor.setMinutes(cursor.getMinutes() + 1)

    // Scan up to 1 year (525,600 mins) to find next 8 matching runs
    for (let i = 0; i < 525600 && runs.length < 8; i++) {
      if (
        mons.has(cursor.getMonth() + 1) &&
        doms.has(cursor.getDate()) &&
        dows.has(cursor.getDay()) &&
        hours.has(cursor.getHours()) &&
        mins.has(cursor.getMinutes())
      ) {
        runs.push(new Date(cursor.getTime()))
      }
      cursor.setMinutes(cursor.getMinutes() + 1)
    }

    const minuteDesc = copy.describeField('minute', mStr)
    const hourDesc = copy.describeField('hour', hStr)
    const dayDesc = copy.describeField('day', domStr)
    const monthDesc = copy.describeField('month', monStr)
    const weekdayDesc = copy.describeField('weekday', dowStr)

    const fields = [
      { id: 'minute' as const, label: copy.fieldLabels.minute, raw: mStr, desc: minuteDesc },
      { id: 'hour' as const, label: copy.fieldLabels.hour, raw: hStr, desc: hourDesc },
      { id: 'day' as const, label: copy.fieldLabels.day, raw: domStr, desc: dayDesc },
      { id: 'month' as const, label: copy.fieldLabels.month, raw: monStr, desc: monthDesc },
      { id: 'weekday' as const, label: copy.fieldLabels.weekday, raw: dowStr, desc: weekdayDesc },
    ]

    const summary = copy.formatSummary({
      minute: minuteDesc,
      hour: hourDesc,
      day: dayDesc,
      month: monthDesc,
      weekday: weekdayDesc,
    })

    return { empty: false, error: null, summary, runs, fields }
  }, [expr, copy])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.scheduleEyebrow}
        title={copy.scheduleTitle}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={() => setExpr(SAMPLE_CRON)}>
            {copy.sampleBtn}
          </ToolButton>
        }
      >
        <div className="space-y-3.5">
          <ToolField label={copy.expressionLabel}>
            <ToolInput
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              placeholder={SAMPLE_CRON}
              className="text-base font-bold tracking-wider"
            />
          </ToolField>

          <div className="flex flex-wrap gap-1.5">
            {CRON_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setExpr(p.expr)}
                className="pt-chip px-2.5 py-1"
              >
                {copy.presets[p.id]}: <strong>{p.expr}</strong>
              </button>
            ))}
          </div>

          {result.error ? (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">{result.error}</p>
          ) : !result.empty ? (
            <div className="pt-code-output p-3.5 text-sm font-medium text-[var(--pt-ink)]">
              {result.summary}
            </div>
          ) : null}
        </div>
      </ToolPanel>

      {!result.error && !result.empty && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolPanel eyebrow={copy.breakdownEyebrow} title={copy.breakdownTitle}>
            <div className="divide-y divide-[var(--pt-border-subtle)]">
              {result.fields.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[var(--pt-ink)]">{f.label}</div>
                    <div className="text-[var(--pt-ink-muted)]">{f.desc}</div>
                  </div>
                  <span className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono font-bold text-[var(--pt-accent)]">
                    {f.raw}
                  </span>
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel eyebrow={copy.previewEyebrow} title={copy.previewTitle}>
            {result.runs.length === 0 ? (
              <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                {copy.noMatchingRuns}
              </p>
            ) : (
              <ol className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
                {result.runs.map((d, i) => (
                  <li key={i} className="flex items-center justify-between py-2">
                    <span className="text-[var(--pt-ink-muted)]">#{i + 1}</span>
                    <span className="font-semibold text-[var(--pt-ink)]">
                      {d.toLocaleString(copy.dateLocale)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
