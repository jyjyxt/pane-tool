import { Flag, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useTheme } from '#/themes/ThemeProvider'
import { pad2 } from '#/tools/time/timeFormat'
import { useSpringNumber } from '#/tools/time/useSpring'

export interface ChronographDialStageProps {
  elapsedMs: number
  currentLapSplitMs: number
  lapCount: number
  fastestLapMs: number | null
  lastLapMs: number | null
  running: boolean
  threeDigits: boolean
  isFullscreen: boolean
  fitViewport?: boolean
  onToggleRun: () => void
  onLap: () => void
  onReset: () => void
  currentSplitLabel: string
  startLabel: string
  pauseLabel: string
  lapLabel: string
  resetLabel: string
  dialAriaLabel: string
}

const R_OUTER = 146
const R_TICK_OUTER = 140
const R_TICK_MAJOR_INNER = 126
const R_TICK_SEC_INNER = 132
const R_TICK_SUB_INNER = 135.5
const R_LABEL = 111

// 30-minute totalizer sub-dial centered at 12 o'clock inside upper hemisphere
const SUB_CX = 0
const SUB_CY = -60
const SUB_R = 27

// 240 ticks = 60 seconds × 4 (each quarter-second / 4Hz visual precision)
const MAIN_TICKS = Array.from({ length: 240 }, (_, index) => {
  const isMajor = index % 20 === 0 // every 5s
  const isSecond = index % 4 === 0 // every 1s
  return {
    index,
    angle: index * 1.5,
    isMajor,
    isSecond,
  }
})

const MAIN_LABELS = Array.from({ length: 12 }, (_, index) => {
  const value = index === 0 ? 60 : index * 5
  return {
    value: pad2(value),
    angle: index * 30,
  }
})

const SUB_TICKS = Array.from({ length: 30 }, (_, index) => ({
  index,
  angle: index * 12,
  isMajor: index % 5 === 0,
}))

const SUB_LABELS = [
  { label: '30', angle: 0 },
  { label: '10', angle: 120 },
  { label: '20', angle: 240 },
] as const

function polar(radius: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: radius * Math.cos(rad),
    y: radius * Math.sin(rad),
  }
}

function buildRimArcPath(sweepDeg: number, radius: number): string {
  const clamped = Math.max(0, Math.min(359.8, sweepDeg))
  if (clamped <= 0.15) return ''
  const end = polar(radius, clamped)
  const largeArc = clamped > 180 ? 1 : 0
  return `M 0 ${-radius} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`
}

/**
 * Splits elapsed milliseconds safely (rounding total sub-seconds FIRST to prevent
 * .100 / .1000 / :60 rollover bugs per PaneTool quality guardrails).
 */
function splitChronoTime(
  ms: number,
  threeDigits: boolean,
): { main: string; frac: string; full: string } {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0
  const divisor = threeDigits ? 1 : 10
  const unitScale = threeDigits ? 1000 : 100
  const roundedUnits = Math.round(safe / divisor)
  const subUnits = roundedUnits % unitScale
  const totalSec = Math.floor(roundedUnits / unitScale)

  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60

  const main =
    hours > 0
      ? `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
      : `${pad2(minutes)}:${pad2(seconds)}`
  const frac = threeDigits
    ? `.${String(subUnits).padStart(3, '0')}`
    : `.${pad2(subUnits)}`

  return { main, frac, full: `${main}${frac}` }
}

export function ChronographDialStage({
  elapsedMs,
  currentLapSplitMs,
  lapCount,
  fastestLapMs,
  lastLapMs,
  running,
  threeDigits,
  isFullscreen,
  fitViewport = false,
  onToggleRun,
  onLap,
  onReset,
  currentSplitLabel,
  startLabel,
  pauseLabel,
  lapLabel,
  resetLabel,
  dialAriaLabel,
}: ChronographDialStageProps) {
  const { themeId, resolvedColorMode } = useTheme()
  const svgIdPrefix = useId().replaceAll(':', '')
  const [pressedPusher, setPressedPusher] = useState<'right' | 'left' | null>(
    null,
  )
  const pusherTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (pusherTimerRef.current !== null) {
        window.clearTimeout(pusherTimerRef.current)
      }
    }
  }, [])

  const isEink = themeId === 'eink'
  const isNudge = themeId === 'nudge'
  const isDark = resolvedColorMode === 'dark'

  const safeElapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0
  const safeSplit = Number.isFinite(currentLapSplitMs)
    ? Math.max(0, currentLapSplitMs)
    : 0

  // Raw hand angles in [0, 360)
  const rawSecAngle = ((safeElapsed / 1000) % 60) * 6
  const rawMinAngle = ((safeElapsed / 60_000) % 30) * 12
  const rawSplitAngle = ((safeSplit / 1000) % 60) * 6

  // Zero-lag rAF tracking when active/paused; crisp mechanical flyback spring on Reset -> 0
  const isResetZero = !running && safeElapsed === 0
  const secAngle = useSpringNumber(rawSecAngle, {
    stiffness: 310,
    damping: 25,
    precision: 0.08,
    immediate: !isResetZero,
  })
  const minAngle = useSpringNumber(rawMinAngle, {
    stiffness: 290,
    damping: 26,
    precision: 0.08,
    immediate: !isResetZero,
  })
  const splitAngle = useSpringNumber(lapCount > 0 ? rawSplitAngle : 0, {
    stiffness: 320,
    damping: 25,
    precision: 0.08,
    immediate: !isResetZero && lapCount > 0,
  })

  const readout = useMemo(
    () => splitChronoTime(safeElapsed, threeDigits),
    [safeElapsed, threeDigits],
  )
  const splitReadout = useMemo(
    () => splitChronoTime(safeSplit, threeDigits),
    [safeSplit, threeDigits],
  )

  const rimArcPath = useMemo(
    () => buildRimArcPath(secAngle, R_OUTER + 1),
    [secAngle],
  )

  const bezelGradId = `${svgIdPrefix}-chrono-bezel`
  const faceGradId = `${svgIdPrefix}-chrono-face`

  const primaryHandColor = isEink
    ? 'var(--pt-ink)'
    : isNudge
      ? 'var(--pt-nudge-needle, #FF473C)'
      : 'var(--pt-accent)'

  const splitHandColor = isEink
    ? 'var(--pt-ink-muted)'
    : isNudge
      ? isDark
        ? '#9670F5'
        : '#7346D9'
      : 'var(--pt-accent-2)'

  const fastestMarkerPos = useMemo(() => {
    if (fastestLapMs === null || lapCount < 2) return null
    const deg = ((Math.max(0, fastestLapMs) / 1000) % 60) * 6
    return polar(R_TICK_OUTER + 3.5, deg)
  }, [fastestLapMs, lapCount])

  const lastMarkerPos = useMemo(() => {
    if (lastLapMs === null || lapCount < 1) return null
    const deg = ((Math.max(0, lastLapMs) / 1000) % 60) * 6
    return polar(R_TICK_OUTER + 3.5, deg)
  }, [lastLapMs, lapCount])

  const dialSizeClass = isFullscreen
    ? 'h-[min(58vmin,510px)] w-[min(58vmin,510px)]'
    : fitViewport
      ? 'h-[min(74vw,320px)] w-[min(74vw,320px)] sm:h-[352px] sm:w-[352px] lg:h-[clamp(280px,calc(100svh-24rem),480px)] lg:w-[clamp(280px,calc(100svh-24rem),480px)]'
      : 'h-[min(74vw,320px)] w-[min(74vw,320px)] sm:h-[352px] sm:w-[352px]'

  const canLapOrReset = running || safeElapsed > 0 || lapCount > 0
  const leftPusherActionLabel = running ? lapLabel : resetLabel

  const handleLeftPusher = () => {
    if (!canLapOrReset) return
    if (running) {
      onLap()
    } else {
      onReset()
    }
  }

  const triggerPusherVisual = (side: 'left' | 'right') => {
    if (pusherTimerRef.current !== null) {
      window.clearTimeout(pusherTimerRef.current)
    }
    setPressedPusher(side)
    pusherTimerRef.current = window.setTimeout(() => {
      setPressedPusher((cur) => (cur === side ? null : cur))
      pusherTimerRef.current = null
    }, 140)
  }

  return (
    <div className="flex flex-col items-center select-none">
      {/* Crisp High-Contrast Digital Readout (no rolling blur on sub-seconds) */}
      <div
        className={cn(
          'flex flex-col items-center gap-1.5',
          isFullscreen ? 'mb-4 sm:mb-6' : fitViewport ? 'mb-2.5' : 'mb-4',
        )}
      >
        <div
          className={cn(
            'pt-mono inline-flex items-baseline font-bold leading-none tabular-nums tracking-tight text-[var(--pt-ink)]',
            isFullscreen
              ? 'text-[clamp(2.8rem,7.8vmin,5.6rem)]'
              : fitViewport
                ? 'text-[2.1rem] sm:text-[2.55rem]'
                : 'text-[clamp(2.35rem,6.5vw,3.6rem)]',
          )}
          aria-label={readout.full}
        >
          <span>{readout.main}</span>
          <span
            className={cn(
              'font-semibold',
              threeDigits ? 'text-[0.58em]' : 'text-[0.66em]',
              running ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]',
            )}
          >
            {readout.frac}
          </span>
        </div>

        {/* Live Current Lap Split Pill (height reserved to prevent CLS on first lap) */}
        <div className="min-h-[22px]">
          {lapCount > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-xs">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: splitHandColor }}
                aria-hidden="true"
              />
              <span className="text-[var(--pt-ink-muted)]">
                {currentSplitLabel} #{lapCount + 1}:
              </span>
              <span className="font-bold tabular-nums text-[var(--pt-ink)]">
                {splitReadout.full}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Mechanical Chronograph Watch Dial */}
      <div
        role="img"
        aria-label={dialAriaLabel}
        className={cn('relative rounded-full', dialSizeClass)}
      >
        <svg
          viewBox="-176 -176 352 352"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Outer hardware bezel gradient */}
            <linearGradient id={bezelGradId} x1="18%" y1="8%" x2="84%" y2="92%">
              <stop
                offset="0%"
                stopColor={
                  isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)'
                }
              />
              <stop offset="50%" stopColor="var(--pt-border)" />
              <stop
                offset="100%"
                stopColor={
                  isDark ? 'rgba(0,0,0,0.65)' : 'rgba(18,18,20,0.22)'
                }
              />
            </linearGradient>

            {/* Recessed matte dial face */}
            <radialGradient id={faceGradId} cx="46%" cy="38%" r="62%">
              <stop offset="0%" stopColor="var(--pt-surface-elevated)" />
              <stop offset="82%" stopColor="var(--pt-surface)" />
              <stop offset="100%" stopColor="var(--pt-surface-alt)" />
            </radialGradient>
          </defs>

          {/* 10 o'clock Mechanical Pusher Lug (Lap / Reset) */}
          <g
            transform={`rotate(-36) translate(0, ${pressedPusher === 'left' ? 4 : 0})`}
            className="transition-transform duration-100"
          >
            <rect
              x="-7"
              y={-(R_OUTER + 17)}
              width="14"
              height="12"
              rx="3"
              fill="var(--pt-surface-alt)"
              stroke="var(--pt-border-strong)"
              strokeWidth="1.6"
            />
            <rect
              x="-11"
              y={-(R_OUTER + 22)}
              width="22"
              height="6.5"
              rx="3"
              fill="var(--pt-surface-elevated)"
              stroke="var(--pt-border-strong)"
              strokeWidth="1.6"
            />
          </g>

          {/* 2 o'clock Mechanical Pusher Lug (Start / Pause) */}
          <g
            transform={`rotate(36) translate(0, ${pressedPusher === 'right' ? 4 : 0})`}
            className="transition-transform duration-100"
          >
            <rect
              x="-7"
              y={-(R_OUTER + 17)}
              width="14"
              height="12"
              rx="3"
              fill="var(--pt-surface-alt)"
              stroke="var(--pt-border-strong)"
              strokeWidth="1.6"
            />
            <rect
              x="-11"
              y={-(R_OUTER + 22)}
              width="22"
              height="6.5"
              rx="3"
              fill={running ? primaryHandColor : 'var(--pt-surface-elevated)'}
              stroke={running ? primaryHandColor : 'var(--pt-border-strong)'}
              strokeWidth="1.6"
            />
          </g>

          {/* Outer precision hardware bezel */}
          <circle
            cx="0"
            cy="0"
            r={R_OUTER + 6.5}
            fill="none"
            stroke={isEink ? 'var(--pt-border)' : `url(#${bezelGradId})`}
            strokeWidth={isEink ? 2 : 2.5}
          />

          {/* Recessed dial face */}
          <circle
            cx="0"
            cy="0"
            r={R_OUTER + 4}
            fill={`url(#${faceGradId})`}
            stroke="var(--pt-border-subtle)"
            strokeWidth="1"
          />

          {isEink && (
            <circle
              cx="0"
              cy="0"
              r={R_OUTER + 1}
              fill="none"
              stroke="var(--pt-border-subtle)"
              strokeWidth="1"
              strokeDasharray="6 4"
            />
          )}

          {/* Ultra-crisp outer progress trace following the 60s sweep hand */}
          {rimArcPath && (
            <path
              d={rimArcPath}
              fill="none"
              stroke={primaryHandColor}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeOpacity={isEink ? 0.5 : 0.72}
            />
          )}

          {/* 12 o'clock top anchor triangle */}
          <path
            d="M -4.2 -159 L 4.2 -159 L 0 -152.5 Z"
            fill={primaryHandColor}
          />

          {/* 240-tick precision chronograph scale */}
          {MAIN_TICKS.map((tick) => {
            const innerR = tick.isMajor
              ? R_TICK_MAJOR_INNER
              : tick.isSecond
                ? R_TICK_SEC_INNER
                : R_TICK_SUB_INNER
            const pOuter = polar(R_TICK_OUTER, tick.angle)
            const pInner = polar(innerR, tick.angle)
            return (
              <line
                key={tick.index}
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke="var(--pt-ink)"
                strokeWidth={tick.isMajor ? 2.4 : tick.isSecond ? 1.35 : 0.85}
                strokeLinecap="round"
                strokeOpacity={
                  tick.isMajor ? 0.92 : tick.isSecond ? 0.65 : 0.28
                }
              />
            )
          })}

          {/* 60 / 05 / 10 ... 55 upright numerals */}
          {MAIN_LABELS.map((item) => {
            const pt = polar(R_LABEL, item.angle)
            return (
              <text
                key={item.value}
                x={pt.x}
                y={pt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--pt-ink)"
                style={{
                  fontFamily: isEink
                    ? 'var(--pt-font-display)'
                    : 'var(--pt-font-mono)',
                  fontSize: item.value === '60' ? '13.5px' : '12.5px',
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {item.value}
              </text>
            )
          })}

          {/* Recessed 30-Minute Totalizer Sub-Dial (12 o'clock) */}
          <g transform={`translate(${SUB_CX}, ${SUB_CY})`}>
            <circle
              cx="0"
              cy="0"
              r={SUB_R}
              fill="var(--pt-surface-alt)"
              stroke="var(--pt-border)"
              strokeWidth="1.2"
            />
            {SUB_TICKS.map((t) => {
              const pO = polar(SUB_R - 2.5, t.angle)
              const pI = polar(SUB_R - (t.isMajor ? 7.5 : 5), t.angle)
              return (
                <line
                  key={t.index}
                  x1={pI.x}
                  y1={pI.y}
                  x2={pO.x}
                  y2={pO.y}
                  stroke="var(--pt-ink)"
                  strokeWidth={t.isMajor ? 1.5 : 0.9}
                  strokeOpacity={t.isMajor ? 0.85 : 0.45}
                  strokeLinecap="round"
                />
              )
            })}
            {SUB_LABELS.map((item) => {
              const pt = polar(SUB_R - 12, item.angle)
              return (
                <text
                  key={item.label}
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--pt-ink-muted)"
                  style={{
                    fontFamily: 'var(--pt-font-mono)',
                    fontSize: '7px',
                    fontWeight: 700,
                  }}
                >
                  {item.label}
                </text>
              )
            })}
            <text
              x="0"
              y="13.5"
              textAnchor="middle"
              dominantBaseline="central"
              fill="var(--pt-ink-muted)"
              opacity="0.65"
              style={{
                fontFamily: 'var(--pt-font-mono)',
                fontSize: '6px',
                fontWeight: 700,
                letterSpacing: '0.16em',
              }}
            >
              MIN
            </text>
            {/* 30-Minute Sub-Dial Hand */}
            <g transform={`rotate(${minAngle.toFixed(2)})`}>
              <line
                x1="0"
                y1="6"
                x2="0"
                y2={-(SUB_R - 6)}
                stroke={primaryHandColor}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="0" cy="0" r="2.8" fill="var(--pt-ink)" />
            </g>
          </g>

          {/* Subtle lower-hemisphere chronograph engraving */}
          <text
            x="0"
            y="64"
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--pt-ink)"
            opacity="0.34"
            style={{
              fontFamily: 'var(--pt-font-mono)',
              fontSize: '8.5px',
              fontWeight: 700,
              letterSpacing: '0.24em',
            }}
          >
            {lapCount > 0 ? `LAPS ${pad2(lapCount)}` : 'PANETOOL'}
          </text>

          {/* Last-Lap & Fastest-Lap Outer Rim Reference Pips */}
          {lastMarkerPos && (
            <circle
              cx={lastMarkerPos.x}
              cy={lastMarkerPos.y}
              r="3.1"
              fill="var(--pt-surface-elevated)"
              stroke={splitHandColor}
              strokeWidth="1.6"
            />
          )}
          {fastestMarkerPos && (
            <circle
              cx={fastestMarkerPos.x}
              cy={fastestMarkerPos.y}
              r="3.4"
              fill="var(--pt-success)"
              stroke="var(--pt-surface-elevated)"
              strokeWidth="1.2"
            />
          )}

          {/* Rattrapante Split-Second Lap Hand (sweeps current lap split when laps > 0) */}
          {lapCount > 0 && (
            <g transform={`rotate(${splitAngle.toFixed(2)})`}>
              <line
                x1="0"
                y1="24"
                x2="0"
                y2={-(R_TICK_OUTER - 5)}
                stroke={splitHandColor}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeDasharray={isEink ? '5 3' : undefined}
              />
              <circle
                cx="0"
                cy="24"
                r="3.2"
                fill="var(--pt-surface-elevated)"
                stroke={splitHandColor}
                strokeWidth="1.6"
              />
            </g>
          )}

          {/* Primary 60-Second Continuous Sweep Chronograph Hand */}
          <g transform={`rotate(${secAngle.toFixed(2)})`}>
            {/* Weighted counterbalance tail */}
            <line
              x1="0"
              y1="29"
              x2="0"
              y2="0"
              stroke={primaryHandColor}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Slender precision sweep needle */}
            <line
              x1="0"
              y1="0"
              x2="0"
              y2={-(R_TICK_OUTER - 2)}
              stroke={primaryHandColor}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle
              cx="0"
              cy="28"
              r="4.2"
              fill="var(--pt-surface-elevated)"
              stroke={primaryHandColor}
              strokeWidth="2"
            />
          </g>

          {/* Center Pivot Halo */}
          <circle
            cx="0"
            cy="0"
            r="26"
            fill="var(--pt-surface-elevated)"
            stroke="var(--pt-border)"
            strokeWidth="1.2"
          />
        </svg>

        {/* Accessible Clickable 10-o'clock Pusher Overlay (Lap / Reset) */}
        <button
          type="button"
          aria-label={leftPusherActionLabel}
          title={leftPusherActionLabel}
          disabled={!canLapOrReset}
          onClick={() => {
            triggerPusherVisual('left')
            handleLeftPusher()
          }}
          style={{
            left: '20.5%',
            top: '9.5%',
            transform: 'translate(-50%, -50%)',
          }}
          className={cn(
            'absolute flex h-9 w-9 items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]',
            canLapOrReset
              ? 'cursor-pointer opacity-0 hover:bg-[var(--pt-surface-alt)]/70 hover:opacity-100 focus-visible:opacity-100'
              : 'pointer-events-none opacity-0',
          )}
        >
          {running ? (
            <Flag className="h-3.5 w-3.5" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Accessible Clickable 2-o'clock Pusher Overlay (Start / Pause) */}
        <button
          type="button"
          aria-label={running ? pauseLabel : startLabel}
          title={running ? pauseLabel : startLabel}
          onClick={() => {
            triggerPusherVisual('right')
            onToggleRun()
          }}
          style={{
            left: '79.5%',
            top: '9.5%',
            transform: 'translate(-50%, -50%)',
          }}
          className="absolute flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] opacity-0 transition-opacity hover:bg-[var(--pt-surface-alt)]/70 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
        >
          {running ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Accessible Center Start / Pause Chronograph Hub */}
        <button
          type="button"
          aria-label={running ? pauseLabel : startLabel}
          onClick={() => {
            triggerPusherVisual('right')
            onToggleRun()
          }}
          style={{
            width: `${(44 / 352) * 100}%`,
            height: `${(44 / 352) * 100}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className={cn(
            'absolute left-1/2 top-1/2 flex cursor-pointer items-center justify-center rounded-full shadow-md transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pt-surface-elevated)]',
            running
              ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
              : 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]',
          )}
        >
          {running ? (
            <Pause className="h-[42%] w-[42%] fill-current" />
          ) : (
            <Play className="h-[44%] w-[44%] translate-x-[6%] fill-current" />
          )}
        </button>
      </div>
    </div>
  )
}
