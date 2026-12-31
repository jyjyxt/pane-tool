import { RotateCcw } from 'lucide-react'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { cn } from '#/components/ui/Primitives'
import { useTheme } from '#/themes/ThemeProvider'

export type MarketRingStatus = 'open' | 'lunch' | 'pre' | 'after' | 'closed'

export interface MarketDialBar {
  startMin: number
  endMin: number
  kind: 'regular' | 'pre' | 'after'
}

export interface MarketDialRing {
  id: string
  shortCode: string
  label: string
  status: MarketRingStatus
  displayBars: MarketDialBar[]
}

export interface MarketHoursDialProps {
  rings: readonly MarketDialRing[]
  focusedId: string
  /** Current or simulated display time in minutes [0, 1440) */
  displayMinutes: number
  /** Formatted display clock HH:MM:SS */
  displayClockStr: string
  /** Short timezone tag, e.g. CST / EDT / UTC */
  shortTz: string
  /** 48 half-hour concurrency counts for outer liquidity halo */
  overlapBuckets: readonly number[]
  maxOverlap: number
  isLive: boolean
  simOffsetMin: number
  isFullscreen?: boolean
  fitViewport?: boolean
  focusedCode: string
  focusedStatusLabel: string
  focusedStatus: MarketRingStatus
  countdownPrefix: string
  countdownValue: string
  dragHint: string
  resetLiveLabel: string
  liveBadgeLabel: string
  dialAriaLabel: string
  onSelectMarket: (id: string) => void
  onScrubMinutes: (targetDisplayMinutes: number) => void
  onNudgeMinutes: (deltaMin: number) => void
  onResetLive: () => void
}

const CX = 200
const CY = 200
const BEZEL_R = 176
const HALO_R = 165
const OUTER_RING_R = 151

const HOUR_LABELS: ReadonlyArray<{ hour: number; text: string }> = [
  { hour: 12, text: '12' },
  { hour: 15, text: '15' },
  { hour: 18, text: '18' },
  { hour: 21, text: '21' },
  { hour: 0, text: '00' },
  { hour: 3, text: '03' },
  { hour: 6, text: '06' },
  { hour: 9, text: '09' },
]

const TICKS_24 = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  isMajor: hour % 3 === 0,
  angleDeg: minutesToAngleDeg(hour * 60),
}))

/**
 * Solar 24-hour mapping (consistent with AlarmDialStage):
 * 12:00 = 0° (top), 18:00 = 90° (right), 00:00 = 180° (bottom), 06:00 = 270° (left).
 */
function minutesToAngleDeg(totalMinutes: number): number {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440
  return ((wrapped / 1440) * 360 + 180) % 360
}

function angleDegToMinutes(angleDeg: number): number {
  const norm = ((angleDeg % 360) + 360) % 360
  const fromMidnight = ((norm - 180 + 360) % 360) / 360
  return Math.round((fromMidnight * 1440) / 15) * 15 % 1440
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeRingArc(
  cx: number,
  cy: number,
  r: number,
  startMin: number,
  endMin: number,
): string {
  const spanMin = endMin - startMin
  if (spanMin <= 1) return ''
  // Avoid degenerate full 360° arc
  const safeSpan = Math.min(spanMin, 1438)
  const startDeg = minutesToAngleDeg(startMin)
  const endDeg = startDeg + (safeSpan / 1440) * 360
  const start = polar(cx, cy, r, startDeg)
  const end = polar(cx, cy, r, endDeg)
  const largeArc = safeSpan > 720 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

export function MarketHoursDial({
  rings,
  focusedId,
  displayMinutes,
  displayClockStr,
  shortTz,
  overlapBuckets,
  maxOverlap,
  isLive,
  simOffsetMin,
  isFullscreen = false,
  fitViewport = false,
  focusedCode,
  focusedStatusLabel,
  focusedStatus,
  countdownPrefix,
  countdownValue,
  dragHint,
  resetLiveLabel,
  liveBadgeLabel,
  dialAriaLabel,
  onSelectMarket,
  onScrubMinutes,
  onNudgeMinutes,
  onResetLive,
}: MarketHoursDialProps) {
  const uid = useId().replace(/:/g, '')
  const { themeId, resolvedColorMode } = useTheme()
  const isEink = themeId === 'eink'
  const isDark = resolvedColorMode === 'dark'
  const useGlow = !isEink && isDark

  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragPointerRef = useRef<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const ringCount = Math.max(1, rings.length)
  // Keep concentric rings comfortable and preserve a spacious central readout hub
  const ringStep = ringCount <= 4 ? 12.5 : ringCount <= 5 ? 11 : 8.5
  const ringStroke = ringCount <= 4 ? 7.5 : ringCount <= 5 ? 6.5 : 5.2

  const pointerToMinutes = useCallback(
    (clientX: number, clientY: number): number | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = clientX - cx
      const dy = clientY - cy
      const distRatio = Math.hypot(dx, dy) / (rect.width / 2)
      // Require dragging outside the central hub
      if (distRatio < 0.42) return null

      const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360
      return angleDegToMinutes(angleDeg)
    },
    [],
  )

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    // Let clicks directly on market ring paths select that market unless dragging handle
    const target = e.target as Element | null
    const isHand = target?.getAttribute('data-hand') === 'true'
    const ringId = isHand ? null : target?.getAttribute('data-ring-id')
    if (ringId) {
      onSelectMarket(ringId)
      return
    }
    const mins = pointerToMinutes(e.clientX, e.clientY)
    if (mins === null) return

    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }
    dragPointerRef.current = e.pointerId
    setIsDragging(true)
    onScrubMinutes(mins)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragPointerRef.current !== e.pointerId) return
    const mins = pointerToMinutes(e.clientX, e.clientY)
    if (mins === null) return
    onScrubMinutes(mins)
  }

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragPointerRef.current !== e.pointerId) return
    dragPointerRef.current = null
    setIsDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }

  const wheelRef = useRef(onNudgeMinutes)
  wheelRef.current = onNudgeMinutes

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 2) return
      e.preventDefault()
      const step = e.shiftKey ? 60 : 15
      wheelRef.current(e.deltaY < 0 ? step : -step)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const handleKeyDown = (e: ReactKeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 60 : 15
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onNudgeMinutes(step)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onNudgeMinutes(-step)
    }
  }

  const glowId = `pt-mkt-glow-${uid}`
  const handAngle = minutesToAngleDeg(displayMinutes)
  const innermostRingR = OUTER_RING_R - (ringCount - 1) * ringStep
  const handInner = polar(CX, CY, Math.max(82, innermostRingR - 10), handAngle)
  const handOuter = polar(CX, CY, BEZEL_R, handAngle)

  const statusTextColor =
    focusedStatus === 'open'
      ? isEink
        ? 'text-[var(--pt-ink)]'
        : 'text-[var(--pt-success)]'
      : focusedStatus === 'pre'
        ? 'text-[var(--pt-accent)]'
        : focusedStatus === 'lunch' || focusedStatus === 'after'
          ? 'text-[var(--pt-accent-2)]'
          : 'text-[var(--pt-ink-muted)]'

  const simDeltaLabel =
    simOffsetMin === 0
      ? '0h'
      : `${simOffsetMin > 0 ? '+' : ''}${(simOffsetMin / 60).toFixed(1).replace(/\.0$/, '')}h`

  return (
    <div className="flex w-full flex-col items-center select-none">
      <div
        className={cn(
          'relative flex aspect-square w-full items-center justify-center',
          isFullscreen
            ? 'max-w-[min(560px,66dvh)]'
            : fitViewport
              ? 'max-w-[356px] sm:max-w-[440px] lg:w-[clamp(360px,calc(100svh-18.5rem),520px)] lg:max-w-full'
              : 'max-w-[356px] sm:max-w-[440px] lg:max-w-[480px]',
        )}
      >
        <svg
          ref={svgRef}
          viewBox="6 6 388 388"
          role="slider"
          tabIndex={0}
          aria-label={dialAriaLabel}
          aria-valuemin={0}
          aria-valuemax={1439}
          aria-valuenow={Math.round(displayMinutes)}
          aria-valuetext={`${displayClockStr} ${shortTz}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleKeyDown}
          className={cn(
            'h-full w-full touch-none overflow-visible rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--pt-surface)]',
            isDragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          {useGlow && (
            <defs>
              <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
          )}

          {/* Outer Bezel Hairline */}
          <circle
            cx={CX}
            cy={CY}
            r={BEZEL_R}
            fill="none"
            stroke="var(--pt-border)"
            strokeWidth="1"
            opacity="0.7"
          />

          {/* 24-Hour Calibration Ticks */}
          {TICKS_24.map((tick) => {
            const pOuter = polar(CX, CY, BEZEL_R, tick.angleDeg)
            const pInner = polar(
              CX,
              CY,
              tick.isMajor ? BEZEL_R - 6.5 : BEZEL_R - 3.5,
              tick.angleDeg,
            )
            return (
              <line
                key={tick.hour}
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke={
                  tick.isMajor ? 'var(--pt-ink-muted)' : 'var(--pt-border-strong)'
                }
                strokeWidth={tick.isMajor ? 1.4 : 0.9}
                strokeLinecap="round"
                opacity={tick.isMajor ? 0.85 : 0.45}
              />
            )
          })}

          {/* 24-Hour Perimeter Labels */}
          {HOUR_LABELS.map((lbl) => {
            const pos = polar(CX, CY, BEZEL_R + 11.5, minutesToAngleDeg(lbl.hour * 60))
            return (
              <text
                key={lbl.hour}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--pt-ink-muted)"
                fontSize="9.5"
                fontWeight="700"
                style={{ fontFamily: 'var(--pt-font-mono)' }}
              >
                {lbl.text}
              </text>
            )
          })}

          {/* Outer Liquidity Overlap Halo (48 half-hour segments) */}
          {overlapBuckets.map((count, idx) => {
            if (count < 2) return null
            const intensity = Math.min(1, count / Math.max(2, maxOverlap))
            return (
              <path
                key={idx}
                d={describeRingArc(CX, CY, HALO_R, idx * 30 + 2, (idx + 1) * 30 - 2)}
                fill="none"
                stroke={isEink ? 'var(--pt-ink)' : 'var(--pt-accent)'}
                strokeWidth={count >= 3 ? 3.5 : 2.2}
                strokeLinecap="round"
                opacity={0.18 + intensity * 0.55}
              />
            )
          })}

          {/* Concentric Market Session Rings */}
          {rings.map((ring, idx) => {
            const r = OUTER_RING_R - idx * ringStep
            const isFocused = ring.id === focusedId
            const isOpen = ring.status === 'open'
            const isExtended = ring.status === 'pre' || ring.status === 'after'
            const isLunch = ring.status === 'lunch'

            const regStroke = isFocused
              ? isEink
                ? 'var(--pt-ink)'
                : 'var(--pt-accent)'
              : isOpen
                ? isEink
                  ? 'var(--pt-ink-soft)'
                  : 'var(--pt-success)'
                : isExtended || isLunch
                  ? isEink
                    ? 'var(--pt-ink-muted)'
                    : 'var(--pt-accent-2)'
                  : 'var(--pt-border-strong)'

            const regOpacity = isFocused
              ? 1
              : isOpen
                ? isDark
                  ? 0.84
                  : 0.78
                : isExtended || isLunch
                  ? 0.65
                  : isDark
                    ? 0.44
                    : 0.38

            return (
              <g key={ring.id}>
                {/* Recessed full-day track */}
                <circle
                  cx={CX}
                  cy={CY}
                  r={r}
                  fill="none"
                  stroke="var(--pt-surface-alt)"
                  strokeWidth={ringStroke}
                />
                <circle
                  cx={CX}
                  cy={CY}
                  r={r}
                  fill="none"
                  stroke="var(--pt-border-subtle)"
                  strokeWidth={ringStroke + 0.8}
                  opacity={isFocused ? 0.5 : 0.22}
                />

                {/* Pre-market & after-hours wings */}
                {ring.displayBars
                  .filter((b) => b.kind !== 'regular')
                  .map((bar, bIdx) => (
                    <path
                      key={`ext-${bIdx}`}
                      data-ring-id={ring.id}
                      d={describeRingArc(CX, CY, r, bar.startMin, bar.endMin)}
                      fill="none"
                      stroke={regStroke}
                      strokeWidth={Math.max(3, ringStroke - 1.5)}
                      strokeLinecap="round"
                      strokeDasharray="2 5"
                      opacity={isFocused ? 0.65 : 0.35}
                      className="cursor-pointer"
                    />
                  ))}

                {/* Regular trading session arcs */}
                {ring.displayBars
                  .filter((b) => b.kind === 'regular')
                  .map((bar, bIdx) => (
                    <path
                      key={`reg-${bIdx}`}
                      data-ring-id={ring.id}
                      d={describeRingArc(CX, CY, r, bar.startMin, bar.endMin)}
                      fill="none"
                      stroke={regStroke}
                      strokeWidth={isFocused ? ringStroke + 1.2 : ringStroke}
                      strokeLinecap="round"
                      opacity={regOpacity}
                      filter={isFocused && useGlow ? `url(#${glowId})` : undefined}
                      className="cursor-pointer transition-opacity duration-200"
                    >
                      <title>{ring.label}</title>
                    </path>
                  ))}
              </g>
            )
          })}

          {/* Inner Hub Subtle Ring Divider */}
          <circle
            cx={CX}
            cy={CY}
            r={Math.max(82, innermostRingR - 11)}
            fill="var(--pt-surface)"
            stroke="var(--pt-border-subtle)"
            strokeWidth="1"
            opacity="0.9"
          />

          {/* Live / Simulated Time-Scrubber Hand */}
          <line
            data-hand="true"
            x1={handInner.x}
            y1={handInner.y}
            x2={handOuter.x}
            y2={handOuter.y}
            stroke={isLive ? 'var(--pt-ink)' : 'var(--pt-accent-2)'}
            strokeWidth={isDragging ? 2.4 : 1.8}
            strokeLinecap="round"
          />
          <circle
            data-hand="true"
            cx={handOuter.x}
            cy={handOuter.y}
            r={16}
            fill="transparent"
            className={isDragging ? 'cursor-grabbing' : 'cursor-grab'}
          />
          <circle
            data-hand="true"
            cx={handOuter.x}
            cy={handOuter.y}
            r={isDragging ? 7.5 : 5.5}
            fill="var(--pt-surface-elevated)"
            stroke={isLive ? 'var(--pt-accent)' : 'var(--pt-accent-2)'}
            strokeWidth={isDragging ? 3 : 2.2}
            style={{ transition: 'r 120ms ease' }}
          />
        </svg>

        {/* Centered Focus Market Countdown & Live Clock Hub */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <div className="flex items-center gap-1.5">
            <span className="pt-mono text-[0.75rem] font-bold uppercase tracking-[0.16em] text-[var(--pt-ink-muted)]">
              {focusedCode}
            </span>
            <span className={cn('pt-mono text-[0.75rem] font-bold uppercase tracking-[0.12em]', statusTextColor)}>
              · {focusedStatusLabel}
            </span>
          </div>

          <span className="mt-1 text-[0.75rem] font-medium text-[var(--pt-ink-muted)]">
            {countdownPrefix}
          </span>

          <div
            className={cn(
              'pt-mono mt-0.5 font-extrabold leading-none tabular-nums tracking-tight',
              focusedStatus === 'open'
                ? 'text-[var(--pt-ink)]'
                : 'text-[var(--pt-ink)]',
            )}
            style={{
              fontSize: 'clamp(1.65rem, 4.6vw, 2.3rem)',
            }}
          >
            {countdownValue}
          </div>

          <div className="pointer-events-auto mt-2 flex items-center justify-center gap-1.5">
            <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-muted)]">
              {displayClockStr} {shortTz}
            </span>
          </div>

          {!isLive ? (
            <button
              type="button"
              onClick={onResetLive}
              className="pointer-events-auto pt-mono mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-2 py-0.5 text-[0.75rem] font-bold text-[var(--pt-accent)] transition-transform active:scale-95"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>
                {simDeltaLabel} · {resetLiveLabel}
              </span>
            </button>
          ) : (
            <span className="pt-mono mt-1.5 inline-flex items-center gap-1 text-[0.75rem] font-bold uppercase tracking-[0.14em] text-[var(--pt-accent)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
              {liveBadgeLabel}
            </span>
          )}
        </div>
      </div>

      {!isFullscreen && dragHint && (
        <p className="pt-mono mt-2 text-center text-xs text-[var(--pt-ink-muted)] opacity-85">
          {dragHint}
        </p>
      )}
    </div>
  )
}
