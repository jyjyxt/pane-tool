import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'

function formatRelative(targetMs: number, nowMs: number): string {
  const diffSec = Math.round((targetMs - nowMs) / 1000)
  const abs = Math.abs(diffSec)
  const suffix = diffSec >= 0 ? 'from now' : 'ago'
  if (abs < 60) return `${abs}s ${suffix}`
  if (abs < 3600) return `${Math.round(abs / 60)}m ${suffix}`
  if (abs < 86400) return `${Math.round(abs / 3600)}h ${suffix}`
  return `${Math.round(abs / 86400)}d ${suffix}`
}

export function TimestampTool() {
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)))

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const parsed = useMemo(() => {
    const trimmed = input.trim()
    if (!trimmed) return null
    let date: Date | null = null
    if (/^-?\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      // Heuristic: >= 12 digits treated as ms, otherwise seconds
      const ms = Math.abs(n) >= 1e12 ? n : n * 1000
      date = new Date(ms)
    } else {
      date = new Date(trimmed)
    }
    if (!date || Number.isNaN(date.getTime())) return null
    return {
      seconds: Math.floor(date.getTime() / 1000),
      milliseconds: date.getTime(),
      iso: date.toISOString(),
      utc: date.toUTCString(),
      local: date.toLocaleString(),
      relative: formatRelative(date.getTime(), nowMs),
    }
  }, [input, nowMs])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="Live Clock"
        title="Current Epoch"
        actions={
          <ToolButton
            variant="secondary"
            size="sm"
            onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}
          >
            Use Current Time
          </ToolButton>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label="Unix Seconds" value={Math.floor(nowMs / 1000)} />
          <StatTile label="Unix Milliseconds" value={nowMs} />
          <StatTile label="UTC ISO 8601" value={new Date(nowMs).toISOString()} />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Converter" title="Epoch ↔ Human Date">
        <div className="space-y-4">
          <ToolField
            label="Unix Timestamp (s or ms) or ISO Date String"
            hint="Auto-detects seconds, milliseconds, or ISO-8601"
          >
            <ToolInput
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="1764811200 or 2026-12-04T09:00:00Z"
            />
          </ToolField>

          {!parsed ? (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">
              Could not parse timestamp or date string.
            </p>
          ) : (
            <div className="space-y-2.5">
              {[
                ['Unix Seconds', String(parsed.seconds)],
                ['Unix Milliseconds', String(parsed.milliseconds)],
                ['ISO 8601 (UTC)', parsed.iso],
                ['RFC 2822 / UTC', parsed.utc],
                ['Local Time', parsed.local],
                ['Relative', parsed.relative],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="min-w-0">
                    <div className="pt-label">{label}</div>
                    <div className="truncate pt-mono text-xs font-bold">{val}</div>
                  </div>
                  <CopyButton value={val} />
                </div>
              ))}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
