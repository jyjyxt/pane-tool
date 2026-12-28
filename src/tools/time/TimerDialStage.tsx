import { Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useTheme } from '#/themes/ThemeProvider'
import { playDialDetent, unlockAudio } from '#/tools/time/soundEngine'
import { formatDurationMs } from '#/tools/time/timeFormat'
import { useSpringNumber } from '#/tools/time/useSpring'

export interface TimerDialStageProps {
  remainingMs: number
  totalMs: number
  running: boolean
  endAt: number | null
  finished: boolean
  isFullscreen: boolean
  muted: boolean
  dialSoundEnabled: boolean
  onCommitMinutes: (minutes: number) => void
  onPauseForScrub: () => void
  onToggleRun: () => void
  formatMinuteReadout: (minutes: number) => string
  dragHint: string
  playLabel: string
  pauseLabel: string
  dialAriaLabel: string
}

const R_OUTER = 146
const R_TICK_OUTER = 140
const R_TICK_MAJOR_INNER = 126
const R_TICK_MINOR_INNER = 132
const R_LABEL = 110
const CENTER_DOT_RADIUS = 7.5
const CENTER_BTN_RADIUS_SVG = 31
const CENTER_HALO_RADIUS_SVG = 39

const TICKS = Array.from({ length: 60 }, (_, index) => ({
  minute: index,
  angle: index * 6,
  isMajor: index % 5 === 0,
}))

const LABELS = Array.from({ length: 12 }, (_, index) => ({
  minute: index * 5,
  angle: index * 30,
}))

function polar(radius: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: radius * Math.cos(rad),
    y: radius * Math.sin(rad),
  }
}

function buildSectorPath(
  sweepDeg: number,
  outerR: number,
  innerR: number,
): string {
  const safeInner = Math.max(0.5, Math.min(outerR - 1, innerR))
  if (sweepDeg <= 0.05) return ''

  if (sweepDeg >= 359.92) {
    // Full annulus using evenodd fill rule so 60 min never disappears
    return [
      `M 0 ${-outerR}`,
      `A ${outerR} ${outerR} 0 1 1 0 ${outerR}`,
      `A ${outerR} ${outerR} 0 1 1 0 ${-outerR}`,
      'Z',
      `M 0 ${-safeInner}`,
      `A ${safeInner} ${safeInner} 0 1 0 0 ${safeInner}`,
      `A ${safeInner} ${safeInner} 0 1 0 0 ${-safeInner}`,
      'Z',
    ].join(' ')
  }

  const startOuter = polar(outerR, -sweepDeg)
  const endOuter = polar(outerR, 0)
  const endInner = polar(safeInner, 0)
  const startInner = polar(safeInner, -sweepDeg)
  const largeArc = sweepDeg > 180 ? 1 : 0

  return [
    `M ${startOuter.x.toFixed(3)} ${startOuter.y.toFixed(3)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${endOuter.x.toFixed(3)} ${endOuter.y.toFixed(3)}`,
    `L ${endInner.x.toFixed(3)} ${endInner.y.toFixed(3)}`,
    `A ${safeInner} ${safeInner} 0 ${largeArc} 0 ${startInner.x.toFixed(3)} ${startInner.y.toFixed(3)}`,
    'Z',
  ].join(' ')
}

function normalizeAngleDelta(delta: number): number {
  let d = delta
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}

function triggerHapticTick(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(4)
    } catch {
      // ignore unsupported vibration errors
    }
  }
}

export function TimerDialStage({
  remainingMs,
  totalMs,
  running,
  endAt,
  finished,
  isFullscreen,
  muted,
  dialSoundEnabled,
  onCommitMinutes,
  onPauseForScrub,
  onToggleRun,
  formatMinuteReadout,
  dragHint,
  playLabel,
  pauseLabel,
  dialAriaLabel,
}: TimerDialStageProps) {
  const { themeId, resolvedColorMode } = useTheme()
  const svgIdPrefix = useId().replaceAll(':', '')
  const svgRef = useRef<SVGSVGElement | null>(null)

  const [isDragging, setIsDragging] = useState(false)
  const [dragMinutes, setDragMinutes] = useState(0)
  const [liveRemainingMs, setLiveRemainingMs] = useState(remainingMs)

  // Live audio/haptic refs for pointer & wheel handlers
  const audioFlagsRef = useRef({ muted, dialSoundEnabled })
  audioFlagsRef.current = { muted, dialSoundEnabled }

  const dragStateRef = useRef<{
    pointerId: number | null
    lastAngle: number
    rawMinutes: number
    lastDetentMinute: number
  }>({
    pointerId: null,
    lastAngle: 0,
    rawMinutes: 0,
    lastDetentMinute: -1,
  })

  // Keep synced when not running
  useEffect(() => {
    if (!running || endAt === null) {
      setLiveRemainingMs(remainingMs)
    }
  }, [remainingMs, running, endAt])

  // Smooth 60/120fps contraction while running, zero rAF when idle/paused
  useEffect(() => {
    if (!running || endAt === null) return
    let rafId = 0
    const tick = () => {
      const next = Math.max(0, endAt - Date.now())
      setLiveRemainingMs(next)
      if (next > 0) {
        rafId = window.requestAnimationFrame(tick)
      }
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [running, endAt])

  const effectiveRemainingMs = running && endAt !== null ? liveRemainingMs : remainingMs
  const totalMinutesFloat = Math.max(0, effectiveRemainingMs / 60_000)

  // Support > 60m durations set via custom form without breaking the 60m face
  const extraHours =
    !isDragging && effectiveRemainingMs > 3_600_000
      ? Math.floor((effectiveRemainingMs - 1) / 3_600_000)
      : 0

  const dialTargetMinutes = isDragging
    ? dragMinutes
    : totalMinutesFloat <= 0
      ? 0
      : Math.min(60, totalMinutesFloat - extraHours * 60)

  // Follow pointer & live countdown immediately; spring smoothly on release, presets, +1m/+5m, reset, keyboard
  const animatedMinutes = useSpringNumber(dialTargetMinutes, {
    stiffness: 250,
    damping: 25,
    precision: 0.004,
    immediate: isDragging || running,
  })

  const hasTime = isDragging
    ? dragMinutes >= 0.35
    : effectiveRemainingMs > 0

  // Signature @sinasamaki spring pop-in/out for center Play button & inner sector cutout
  const buttonSpring = useSpringNumber(hasTime ? 1 : 0, {
    stiffness: 380,
    damping: 22,
    precision: 0.002,
  })

  const clampedMinutes = Math.max(0, Math.min(60, animatedMinutes))
  const sweepDeg = (clampedMinutes / 60) * 360
  const clampedButtonP = Math.max(0, buttonSpring)
  const innerCutoutR = CENTER_DOT_RADIUS + clampedButtonP * (CENTER_HALO_RADIUS_SVG - CENTER_DOT_RADIUS)
  const sectorPath = useMemo(
    () => buildSectorPath(sweepDeg, R_OUTER, innerCutoutR),
    [sweepDeg, innerCutoutR],
  )

  const needleOpacity = Math.max(0, Math.min(1, 1 - sweepDeg / 3.5))
  const dotScale = Math.max(0, Math.min(1, 1 - buttonSpring))

  const emitDetent = useCallback((minuteInt: number) => {
    const { muted: isMuted, dialSoundEnabled: soundOn } = audioFlagsRef.current
    if (!isMuted && soundOn) {
      playDialDetent(0.45, minuteInt % 5 === 0)
    }
    triggerHapticTick()
  }, [])

  const getPointerOffsetFromCenter = (clientX: number, clientY: number) => {
    const el = svgRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = clientX - cx
    const dy = clientY - cy
    const scale = 344 / Math.min(rect.width, rect.height)
    return { dx, dy, svgDist: Math.hypot(dx, dy) * scale }
  }

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const pos = getPointerOffsetFromCenter(e.clientX, e.clientY)
    if (!pos) return
    // Ignore outside dial outer bezel
    if (pos.svgDist > R_OUTER + 18) return

    unlockAudio()
    if (running) {
      onPauseForScrub()
    }

    const startMinutes = Math.min(60, Math.max(0, totalMinutesFloat))
    const angle = Math.atan2(pos.dy, pos.dx)

    dragStateRef.current = {
      pointerId: e.pointerId,
      lastAngle: angle,
      rawMinutes: startMinutes,
      lastDetentMinute: Math.round(startMinutes),
    }

    setDragMinutes(startMinutes)
    setIsDragging(true)

    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore synthetic event capture failures
    }
  }

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStateRef.current.pointerId !== e.pointerId) return
    const pos = getPointerOffsetFromCenter(e.clientX, e.clientY)
    if (!pos) return

    // Dead zone right around the exact center prevents angle jitter
    if (pos.svgDist < 16) return

    const currAngle = Math.atan2(pos.dy, pos.dx)
    const deltaRad = normalizeAngleDelta(currAngle - dragStateRef.current.lastAngle)
    dragStateRef.current.lastAngle = currAngle

    // Counter-clockwise drag winds the mechanical dial up (increases minutes)
    const deltaMinutes = (-deltaRad / (Math.PI * 2)) * 60
    const nextRaw = Math.max(
      0,
      Math.min(60, dragStateRef.current.rawMinutes + deltaMinutes),
    )
    dragStateRef.current.rawMinutes = nextRaw

    const rounded = Math.round(nextRaw)
    if (rounded !== dragStateRef.current.lastDetentMinute) {
      dragStateRef.current.lastDetentMinute = rounded
      emitDetent(rounded)
    }

    setDragMinutes(nextRaw)
  }

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStateRef.current.pointerId !== e.pointerId) return
    const snapped = Math.max(0, Math.min(60, Math.round(dragStateRef.current.rawMinutes)))
    dragStateRef.current.pointerId = null
    setIsDragging(false)

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // ignore release capture errors
    }

    onCommitMinutes(snapped)
  }

  // Wheel adjustment over the dial (non-passive so page does not scroll while winding)
  const wheelCommitRef = useRef({
    totalMinutesFloat,
    running,
    onCommitMinutes,
    emitDetent,
  })
  wheelCommitRef.current = {
    totalMinutesFloat,
    running,
    onCommitMinutes,
    emitDetent,
  }

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 2) return
      e.preventDefault()
      unlockAudio()
      const step = e.shiftKey ? 5 : 1
      const direction = e.deltaY < 0 ? 1 : -1
      const current = Math.round(
        Math.min(60, Math.max(0, wheelCommitRef.current.totalMinutesFloat)),
      )
      const next = Math.max(0, Math.min(60, current + direction * step))
      if (next !== current) {
        wheelCommitRef.current.emitDetent(next)
        wheelCommitRef.current.onCommitMinutes(next)
      }
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const handleDialKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 5 : 1
    const current = Math.round(Math.min(60, Math.max(0, totalMinutesFloat)))
    let next: number | null = null

    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      next = Math.min(60, current + step)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      next = Math.max(0, current - step)
    } else if (e.key === 'Home') {
      next = 0
    } else if (e.key === 'End') {
      next = 60
    }

    if (next !== null) {
      e.preventDefault()
      unlockAudio()
      if (next !== current) {
        emitDetent(next)
        onCommitMinutes(next)
      }
    }
  }

  // Theme-adapted fills for the sector and dial accents
  const isEink = themeId === 'eink'
  const isNudge = themeId === 'nudge'
  const isDark = resolvedColorMode === 'dark'

  const sectorGradId = `${svgIdPrefix}-sector-grad`
  const einkHatchId = `${svgIdPrefix}-eink-hatch`
  const faceGradId = `${svgIdPrefix}-face-grad`

  const sectorFill = isEink
    ? `url(#${einkHatchId})`
    : `url(#${sectorGradId})`

  const needleColor = isEink
    ? 'var(--pt-ink)'
    : isNudge
      ? 'var(--pt-nudge-needle, #FF473C)'
      : 'var(--pt-accent)'

  const sectorStartColor = isNudge
    ? isDark
      ? '#FF4D42'
      : '#E62238'
    : 'var(--pt-accent)'
  const sectorEndColor = isNudge
    ? isDark
      ? '#C81E32'
      : '#C2162E'
    : 'var(--pt-accent-hover, var(--pt-accent))'

  // Top primary readout
  const roundedDragMin = Math.round(dragMinutes)
  const showMinuteOnly =
    isDragging ||
    (!running &&
      !finished &&
      effectiveRemainingMs === 0)

  const readoutText = showMinuteOnly
    ? formatMinuteReadout(isDragging ? roundedDragMin : 0)
    : formatDurationMs(effectiveRemainingMs, {
        alwaysHours: totalMs >= 3_600_000 || effectiveRemainingMs >= 3_600_000,
      })

  const dialSizeClass = isFullscreen
    ? 'h-[min(56vmin,500px)] w-[min(56vmin,500px)]'
    : 'h-[min(74vw,320px)] w-[min(74vw,320px)] sm:h-[348px] sm:w-[348px]'

  const centerBtnScale = Math.max(0, buttonSpring)
  const centerBtnInteractive = hasTime && centerBtnScale > 0.35

  return (
    <div className="flex flex-col items-center select-none">
      {/* Top Time Readout (matches @sinasamaki framing, scales in fullscreen) */}
      <div className="mb-3 flex flex-col items-center gap-1 sm:mb-4">
        <div className="flex items-baseline gap-2.5">
          <div
            className={cn(
              'pt-mono font-bold tracking-tight tabular-nums leading-none transition-colors',
              isFullscreen
                ? 'text-[clamp(2.6rem,6.5vmin,5.2rem)]'
                : 'text-[clamp(2.25rem,6vw,3.5rem)]',
              finished
                ? 'animate-pulse text-[var(--pt-danger)]'
                : 'text-[var(--pt-ink)]',
            )}
          >
            {readoutText}
          </div>
          {extraHours > 0 && (
            <span className="pt-mono rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-0.5 text-xs font-bold text-[var(--pt-ink-soft)]">
              +{extraHours}h
            </span>
          )}
        </div>

        <p
          className={cn(
            'pt-mono text-xs text-[var(--pt-ink-muted)] transition-opacity duration-200',
            isDragging || running ? 'opacity-65' : 'opacity-100',
          )}
        >
          {dragHint}
        </p>
      </div>

      {/* Interactive Rotating Mechanical Dial */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={dialAriaLabel}
        aria-valuemin={0}
        aria-valuemax={60}
        aria-valuenow={Math.round(clampedMinutes)}
        aria-valuetext={readoutText}
        onKeyDown={handleDialKeyDown}
        className={cn(
          'relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--pt-surface)]',
          dialSizeClass,
        )}
      >
        <svg
          ref={svgRef}
          viewBox="-172 -172 344 344"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={cn(
            'h-full w-full touch-none overflow-visible',
            isDragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
          aria-hidden="true"
        >
          <defs>
            {/* Subtle dial face shading */}
            <radialGradient id={faceGradId} cx="50%" cy="45%" r="58%">
              <stop
                offset="0%"
                stopColor="var(--pt-surface-elevated)"
              />
              <stop
                offset="100%"
                stopColor="var(--pt-surface)"
              />
            </radialGradient>

            {/* Vivid crimson / accent radial depth for the time sector */}
            <radialGradient id={sectorGradId} cx="50%" cy="50%" r="56%">
              <stop offset="0%" stopColor={sectorEndColor} stopOpacity="0.95" />
              <stop offset="68%" stopColor={sectorStartColor} stopOpacity="0.96" />
              <stop offset="100%" stopColor={sectorStartColor} stopOpacity="1" />
            </radialGradient>

            {/* E-Ink theme signature 45° fountain-pen diagonal hatching fill */}
            <pattern
              id={einkHatchId}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect
                width="8"
                height="8"
                fill="var(--pt-accent-soft)"
              />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke="var(--pt-ink)"
                strokeWidth="2.1"
                strokeOpacity={isDark ? '0.32' : '0.26'}
              />
            </pattern>
          </defs>

          {/* Outer dial bezel */}
          <circle
            cx="0"
            cy="0"
            r={R_OUTER + 5}
            fill={`url(#${faceGradId})`}
            stroke="var(--pt-border)"
            strokeWidth={isEink ? 2 : 1.25}
          />
          {isEink && (
            <circle
              cx="0"
              cy="0"
              r={R_OUTER + 1.5}
              fill="none"
              stroke="var(--pt-border-subtle)"
              strokeWidth="1"
              strokeDasharray="6 4"
            />
          )}

          {/* Fixed 12-o'clock top anchor pip */}
          <path
            d="M -4.5 -158 L 4.5 -158 L 0 -151.5 Z"
            fill={finished ? 'var(--pt-danger)' : needleColor}
          />

          {/* Swept time sector (anchored at 12 o'clock, expanding counter-clockwise) */}
          {sectorPath && (
            <path
              d={sectorPath}
              fill={sectorFill}
              fillRule="evenodd"
              stroke={isEink ? 'var(--pt-ink)' : 'none'}
              strokeWidth={isEink ? 1.6 : 0}
              className={cn(finished && 'animate-pulse')}
            />
          )}

          {/* Rotating 60-minute dial ticks & tangential labels (rendered ABOVE sector) */}
          <g transform={`rotate(${(-sweepDeg).toFixed(3)})`}>
            {TICKS.map((tick) => {
              const pOuter = polar(R_TICK_OUTER, tick.angle)
              const pInner = polar(
                tick.isMajor ? R_TICK_MAJOR_INNER : R_TICK_MINOR_INNER,
                tick.angle,
              )
              return (
                <line
                  key={tick.minute}
                  x1={pInner.x}
                  y1={pInner.y}
                  x2={pOuter.x}
                  y2={pOuter.y}
                  stroke="var(--pt-ink)"
                  strokeWidth={tick.isMajor ? 2.5 : 1.35}
                  strokeLinecap="round"
                  strokeOpacity={tick.isMajor ? 0.92 : 0.65}
                />
              )
            })}

            {LABELS.map((item) => {
              const pt = polar(R_LABEL, item.angle)
              return (
                <text
                  key={item.minute}
                  x={pt.x}
                  y={pt.y}
                  transform={`rotate(${item.angle} ${pt.x} ${pt.y})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--pt-ink)"
                  style={{
                    fontFamily: isEink
                      ? 'var(--pt-font-display)'
                      : 'var(--pt-font-mono)',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {item.minute}
                </text>
              )
            })}
          </g>

          {/* 0-minute vertical needle (smoothly dissolves into sector edge when dragged > 0) */}
          {needleOpacity > 0.01 && (
            <line
              x1="0"
              y1={-CENTER_DOT_RADIUS}
              x2="0"
              y2={-R_TICK_OUTER + 2}
              stroke={finished ? 'var(--pt-danger)' : needleColor}
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity={needleOpacity}
            />
          )}

          {/* Center red pivot dot at 0 min (shrinks away as center Play button springs in) */}
          {dotScale > 0.01 && (
            <circle
              cx="0"
              cy="0"
              r={CENTER_DOT_RADIUS * dotScale}
              fill={finished ? 'var(--pt-danger)' : needleColor}
              opacity={dotScale}
            />
          )}

          {/* White / surface breathing halo ring behind center Play/Pause button */}
          {clampedButtonP > 0.02 && (
            <circle
              cx="0"
              cy="0"
              r={CENTER_HALO_RADIUS_SVG * clampedButtonP}
              fill="var(--pt-surface-elevated)"
            />
          )}
        </svg>

        {/* Accessible spring-animated center Play / Pause button */}
        <button
          type="button"
          aria-label={running ? pauseLabel : playLabel}
          disabled={!centerBtnInteractive}
          tabIndex={centerBtnInteractive ? 0 : -1}
          onPointerDown={(e) => {
            e.stopPropagation()
            unlockAudio()
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (!centerBtnInteractive) return
            onToggleRun()
          }}
          style={{
            width: `${((CENTER_BTN_RADIUS_SVG * 2) / 344) * 100}%`,
            height: `${((CENTER_BTN_RADIUS_SVG * 2) / 344) * 100}%`,
            transform: `translate(-50%, -50%) scale(${centerBtnScale.toFixed(4)})`,
            opacity: Math.min(1, centerBtnScale * 1.4),
            pointerEvents: centerBtnInteractive ? 'auto' : 'none',
          }}
          className={cn(
            'absolute left-1/2 top-1/2 flex cursor-pointer items-center justify-center rounded-full bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)] shadow-md transition-colors hover:opacity-92 active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pt-surface-elevated)]',
          )}
        >
          {running ? (
            <Pause
              className={cn(
                'fill-current',
                isFullscreen ? 'h-[42%] w-[42%]' : 'h-[44%] w-[44%]',
              )}
            />
          ) : (
            <Play
              className={cn(
                'translate-x-[6%] fill-current',
                isFullscreen ? 'h-[44%] w-[44%]' : 'h-[46%] w-[46%]',
              )}
            />
          )}
        </button>
      </div>
    </div>
  )
}
