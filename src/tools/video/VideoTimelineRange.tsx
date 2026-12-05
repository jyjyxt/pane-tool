import { ToolButton } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { formatTimestamp } from './videoUtils'

const TIMELINE_COPY: Record<
  LocaleId,
  {
    start: string
    end: string
    selected: string
    setStartFromPlayer: string
    setEndFromPlayer: string
    reset: string
  }
> = {
  en: {
    start: 'Start',
    end: 'End',
    selected: 'Clip Length',
    setStartFromPlayer: 'Set Start = Current',
    setEndFromPlayer: 'Set End = Current',
    reset: 'Full Range',
  },
  'zh-CN': {
    start: '起始时间',
    end: '结束时间',
    selected: '选中时长',
    setStartFromPlayer: '设为当前起点',
    setEndFromPlayer: '设为当前终点',
    reset: '全片范围',
  },
  ja: {
    start: '開始位置',
    end: '終了位置',
    selected: '選択長さ',
    setStartFromPlayer: '現在位置を開始に',
    setEndFromPlayer: '現在位置を終了に',
    reset: '全体に戻す',
  },
}

export function VideoTimelineRange({
  duration,
  start,
  end,
  onChange,
  onSeek,
  currentTime,
}: {
  duration: number
  start: number
  end: number
  onChange: (nextStart: number, nextEnd: number) => void
  onSeek?: (timeSec: number) => void
  currentTime?: number
}) {
  const copy = useLocalizedCopy(TIMELINE_COPY)
  const safeDuration = Math.max(0.1, duration)
  const clampedStart = Math.max(0, Math.min(start, safeDuration - 0.1))
  const clampedEnd = Math.max(clampedStart + 0.1, Math.min(end, safeDuration))
  const leftPct = (clampedStart / safeDuration) * 100
  const widthPct = ((clampedEnd - clampedStart) / safeDuration) * 100

  return (
    <div className="space-y-3">
      {/* Visual Highlight Track */}
      <div className="space-y-1.5">
        <div className="relative h-3 w-full overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
          <div
            className="absolute inset-y-0 bg-[var(--pt-accent)] opacity-75"
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          />
          {currentTime !== undefined && duration > 0 && (
            <div
              className="absolute inset-y-0 w-0.5 bg-[var(--pt-ink)]"
              style={{
                left: `${Math.min(100, Math.max(0, (currentTime / safeDuration) * 100))}%`,
              }}
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="space-y-1">
            <div className="flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-soft)]">
              <span>{copy.start}</span>
              <span className="font-bold tabular-nums text-[var(--pt-ink)]">
                {formatTimestamp(clampedStart)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration}
              step={0.05}
              value={clampedStart}
              onChange={(e) => {
                const val = Number(e.target.value)
                const nextStart = Math.min(val, clampedEnd - 0.1)
                onChange(Math.max(0, nextStart), clampedEnd)
                onSeek?.(Math.max(0, nextStart))
              }}
              className="w-full accent-[var(--pt-accent)]"
            />
          </label>

          <label className="space-y-1">
            <div className="flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-soft)]">
              <span>{copy.end}</span>
              <span className="font-bold tabular-nums text-[var(--pt-ink)]">
                {formatTimestamp(clampedEnd)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration}
              step={0.05}
              value={clampedEnd}
              onChange={(e) => {
                const val = Number(e.target.value)
                const nextEnd = Math.max(val, clampedStart + 0.1)
                onChange(clampedStart, Math.min(safeDuration, nextEnd))
                onSeek?.(Math.min(safeDuration, nextEnd))
              }}
              className="w-full accent-[var(--pt-accent)]"
            />
          </label>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
          {copy.selected}:{' '}
          <strong className="tabular-nums text-[var(--pt-ink)]">
            {formatTimestamp(clampedEnd - clampedStart)}
          </strong>{' '}
          / {formatTimestamp(safeDuration)}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {currentTime !== undefined && (
            <>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const nextStart = Math.min(currentTime, clampedEnd - 0.1)
                  onChange(Math.max(0, nextStart), clampedEnd)
                }}
              >
                {copy.setStartFromPlayer}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const nextEnd = Math.max(currentTime, clampedStart + 0.1)
                  onChange(clampedStart, Math.min(safeDuration, nextEnd))
                }}
              >
                {copy.setEndFromPlayer}
              </ToolButton>
            </>
          )}
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() => onChange(0, safeDuration)}
          >
            {copy.reset}
          </ToolButton>
        </div>
      </div>
    </div>
  )
}
