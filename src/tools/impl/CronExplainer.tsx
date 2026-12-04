import { useMemo, useState } from 'react'
import {
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'

const PRESETS = [
  { label: 'Every 5 min', expr: '*/5 * * * *' },
  { label: 'Hourly', expr: '0 * * * *' },
  { label: 'Daily 09:00', expr: '0 9 * * *' },
  { label: 'Weekdays 08:30', expr: '30 8 * * 1-5' },
  { label: '1st of Month', expr: '0 0 1 * *' },
]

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

function describeField(raw: string, unit: string, names?: string[]): string {
  if (raw === '*') return `every ${unit}`
  if (raw.startsWith('*/')) return `every ${raw.slice(2)} ${unit}s`
  if (names && /^\d+$/.test(raw) && names[Number(raw)]) {
    return names[Number(raw)]
  }
  return `${unit} ${raw}`
}

const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function CronExplainer() {
  const [expr, setExpr] = useState('30 8 * * 1-5')

  const result = useMemo(() => {
    const parts = expr.trim().split(/\s+/)
    if (parts.length !== 5) {
      return {
        error: 'Standard cron expects 5 fields: minute hour day-of-month month day-of-week.',
        summary: '',
        runs: [] as Date[],
        fields: [] as Array<{ label: string; raw: string; desc: string }>,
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
        error: 'One or more cron fields have invalid ranges or syntax.',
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

    const fields = [
      { label: 'Minute (0–59)', raw: mStr, desc: describeField(mStr, 'minute') },
      { label: 'Hour (0–23)', raw: hStr, desc: describeField(hStr, 'hour') },
      { label: 'Day of Month (1–31)', raw: domStr, desc: describeField(domStr, 'day') },
      { label: 'Month (1–12)', raw: monStr, desc: describeField(monStr, 'month') },
      {
        label: 'Day of Week (0–6)',
        raw: dowStr,
        desc: describeField(dowStr, 'weekday', DOW_NAMES),
      },
    ]

    const summary = `Runs at ${describeField(mStr, 'minute')}, ${describeField(hStr, 'hour')}, on ${describeField(domStr, 'day')} of ${describeField(monStr, 'month')} (${describeField(dowStr, 'weekday', DOW_NAMES)}).`

    return { error: null, summary, runs, fields }
  }, [expr])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="5-Field Schedule" title="Cron Expression">
        <div className="space-y-3.5">
          <ToolField label="Expression (min hour dom mon dow)">
            <ToolInput
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              className="text-base font-bold tracking-wider"
            />
          </ToolField>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setExpr(p.expr)}
                className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] hover:border-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {p.label}: <strong>{p.expr}</strong>
              </button>
            ))}
          </div>

          {result.error ? (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">{result.error}</p>
          ) : (
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5 text-sm font-medium text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {result.summary}
            </div>
          )}
        </div>
      </ToolPanel>

      {!result.error && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolPanel eyebrow="Breakdown" title="Field Meanings">
            <div className="divide-y divide-[var(--pt-border-subtle)]">
              {result.fields.map((f) => (
                <div
                  key={f.label}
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

          <ToolPanel eyebrow="Schedule Preview" title="Next 8 Executions (Local)">
            {result.runs.length === 0 ? (
              <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                No matching executions found within the next 12 months.
              </p>
            ) : (
              <ol className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
                {result.runs.map((d, i) => (
                  <li key={i} className="flex items-center justify-between py-2">
                    <span className="text-[var(--pt-ink-muted)]">#{i + 1}</span>
                    <span className="font-semibold text-[var(--pt-ink)]">
                      {d.toLocaleString()}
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
