import { Pause, Play, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useTheme } from '#/themes/ThemeProvider'
import { OdometerReadout } from '#/tools/time/OdometerReadout'
import {
  playDialDetent,
  playMechanicalClick,
  unlockAudio,
} from '#/tools/time/soundEngine'
import { useSpringNumber } from '#/tools/time/useSpring'

export type DialUnit = 'min' | 'sec'

export interface TimerDialStageProps {
  remainingMs: number
  totalMs: number
  running: boolean
  endAt: number | null
  finished: boolean
  isFullscreen: boolean
  muted: boolean
  dialSoundEnabled: boolean
  dialUnit: DialUnit
  /** When true (desktop md+), renders side-by-side MIN + SEC twin mechanical dials sharing the top odometer. */
  dualDial?: boolean
  /** When true (desktop lg+), scales dial cap smoothly with `svh` so the whole panel fits cleanly in one PC viewport. */
  fitViewport?: boolean
  accentTone?: 'primary' | 'secondary'
  onDialUnitChange: (unit: DialUnit, isManual?: boolean) => void
  onCommitMs: (nextTotalMs: number) => void
  onPauseForScrub: () => void
  onToggleRun: () => void
  onResetFromFinished: () => void
  unitMinLabel: string
  unitSecLabel: string
  sprintBadgeLabel: string
  dragHint: string
  playLabel: string
  pauseLabel: string
  resetLabel: string
  dialAriaLabel: string
  dialAriaLabelSec?: string
  /** Optional inline slot rendered directly between the odometer readout and the dial(s) (e.g. MIN / SEC / DUAL selector). */
  modeSlot?: React.ReactNode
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
  index,
  angle: index * 6,
  isMajor: index % 5 === 0,
}))

const LABELS = Array.from({ length: 12 }, (_, index) => ({
  value: index * 5,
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

function triggerHapticTick(duration = 4): void {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(duration)
    } catch {
      // ignore unsupported vibration errors
    }
  }
}

/**
 * Decompose current duration for compositional editing of either minutes or seconds
 * without wiping the other unit (so 05:00 -> switch to Sec -> wind 20 -> 05:20).
 */
function decomposeForEdit(
  ms: number,
  unit: DialUnit,
): { startUnits: number; baseOtherMs: number } {
  const totalSec = ms > 0 ? Math.ceil(ms / 1000) : 0
  if (unit === 'sec') {
    if (totalSec === 0) return { startUnits: 0, baseOtherMs: 0 }
    if (totalSec <= 60) return { startUnits: totalSec, baseOtherMs: 0 }
    const secInMin = totalSec % 60
    const wholeMinMs = Math.floor(totalSec / 60) * 60_000
    return { startUnits: secInMin, baseOtherMs: wholeMinMs }
  }

  // unit === 'min'
  if (totalSec === 0) return { startUnits: 0, baseOtherMs: 0 }
  const preservedSec = totalSec % 60
  const totalMin = Math.floor(totalSec / 60)
  if (totalMin <= 60 && (totalMin < 60 || preservedSec === 0)) {
    return { startUnits: totalMin, baseOtherMs: preservedSec * 1000 }
  }
  const extraHours = Math.floor((totalMin - 1) / 60)
  const remMin = totalMin - extraHours * 60
  return {
    startUnits: remMin,
    baseOtherMs: extraHours * 3_600_000 + preservedSec * 1000,
  }
}

function composeMs(
  units: number,
  unit: DialUnit,
  baseOtherMs: number,
): number {
  const clamped = Math.max(0, Math.min(60, Math.round(units)))
  const unitMs = unit === 'sec' ? 1_000 : 60_000
  return Math.max(0, baseOtherMs + clamped * unitMs)
}

interface MechanicalDialWheelProps {
  unit: DialUnit
  effectiveRemainingMs: number
  running: boolean
  finished: boolean
  muted: boolean
  dialSoundEnabled: boolean
  accentTone: 'primary' | 'secondary'
  isAutoSprint: boolean
  unitTransitioning: boolean
  showCenterButton: boolean
  sizeClass: string
  dialAriaLabel: string
  playLabel: string
  pauseLabel: string
  resetLabel: string
  onBeforeScrub: () => void
  onPreviewMsChange: (previewMs: number | null) => void
  onCommitMs: (nextTotalMs: number) => void
  onToggleRun: () => void
  onResetFromFinished: () => void
}

function MechanicalDialWheel({
  unit,
  effectiveRemainingMs,
  running,
  finished,
  muted,
  dialSoundEnabled,
  accentTone,
  isAutoSprint,
  unitTransitioning,
  showCenterButton,
  sizeClass,
  dialAriaLabel,
  playLabel,
  pauseLabel,
  resetLabel,
  onBeforeScrub,
  onPreviewMsChange,
  onCommitMs,
  onToggleRun,
  onResetFromFinished,
}: MechanicalDialWheelProps) {
  const { themeId, resolvedColorMode } = useTheme()
  const svgIdPrefix = useId().replaceAll(':', '')
  const svgRef = useRef<SVGSVGElement | null>(null)

  const [isDragging, setIsDragging] = useState(false)
  const [dragUnits, setDragUnits] = useState(0)
  const [dragBaseOtherMs, setDragBaseOtherMs] = useState(0)
  const [overdragTargetDeg, setOverdragTargetDeg] = useState(0)

  const coastingUntilRef = useRef(0)
  const lastCoastDetentRef = useRef(-1)

  const audioFlagsRef = useRef({ muted, dialSoundEnabled })
  audioFlagsRef.current = { muted, dialSoundEnabled }

  const dragStateRef = useRef<{
    pointerId: number | null
    lastAngle: number
    rawUnclamped: number
    lastDetentUnit: number
    baseOtherMs: number
    unit: DialUnit
    velocityUnitsPerSec: number
    lastMoveTime: number
  }>({
    pointerId: null,
    lastAngle: 0,
    rawUnclamped: 0,
    lastDetentUnit: -1,
    baseOtherMs: 0,
    unit,
    velocityUnitsPerSec: 0,
    lastMoveTime: 0,
  })

  // Compute current dial visual sweep in [0..60] units
  const dialTargetUnits = useMemo(() => {
    if (isDragging) return dragUnits
    if (effectiveRemainingMs <= 0) return 0

    if (unit === 'sec') {
      if (effectiveRemainingMs <= 60_000) {
        return effectiveRemainingMs / 1_000
      }
      const remSec = (effectiveRemainingMs / 1_000) % 60
      return remSec
    }

    if (effectiveRemainingMs <= 3_600_000) {
      return effectiveRemainingMs / 60_000
    }
    const extraHrs = Math.floor((effectiveRemainingMs - 1) / 3_600_000)
    return Math.min(60, (effectiveRemainingMs - extraHrs * 3_600_000) / 60_000)
  }, [isDragging, dragUnits, effectiveRemainingMs, unit])

  const animatedUnits = useSpringNumber(dialTargetUnits, {
    stiffness: unitTransitioning ? 175 : 235,
    damping: unitTransitioning ? 22 : 24,
    precision: 0.004,
    immediate: isDragging || (running && !unitTransitioning),
  })

  const animatedOverdragDeg = useSpringNumber(overdragTargetDeg, {
    stiffness: 420,
    damping: 18,
    precision: 0.01,
    immediate: isDragging,
  })

  // Trailing detent clicks while flick-coasting
  useEffect(() => {
    if (isDragging || performance.now() > coastingUntilRef.current) return
    const rounded = Math.round(animatedUnits)
    if (rounded !== lastCoastDetentRef.current) {
      lastCoastDetentRef.current = rounded
      const { muted: isMuted, dialSoundEnabled: soundOn } = audioFlagsRef.current
      if (!isMuted && soundOn) {
        playDialDetent(0.28, rounded % 5 === 0, 0.9)
      }
    }
  }, [animatedUnits, isDragging])

  const hasTime = isDragging
    ? dragBaseOtherMs > 0 || dragUnits >= 0.35
    : effectiveRemainingMs > 0

  const showCenterControl = showCenterButton && (hasTime || finished)
  const buttonSpring = useSpringNumber(showCenterControl ? 1 : 0, {
    stiffness: 380,
    damping: 22,
    precision: 0.002,
  })

  const clampedUnits = Math.max(0, Math.min(60, animatedUnits))
  const sweepDeg = (clampedUnits / 60) * 360
  const clampedButtonP = Math.max(0, buttonSpring)
  const innerCutoutR =
    CENTER_DOT_RADIUS +
    clampedButtonP * (CENTER_HALO_RADIUS_SVG - CENTER_DOT_RADIUS)
  const sectorPath = useMemo(
    () => buildSectorPath(sweepDeg, R_OUTER, innerCutoutR),
    [sweepDeg, innerCutoutR],
  )

  const needleOpacity = Math.max(0, Math.min(1, 1 - sweepDeg / 3.5))
  const dotScale = Math.max(0, Math.min(1, 1 - buttonSpring))

  const emitDetent = useCallback((unitInt: number, speed = 1) => {
    const { muted: isMuted, dialSoundEnabled: soundOn } = audioFlagsRef.current
    if (!isMuted && soundOn) {
      playDialDetent(0.48, unitInt % 5 === 0, speed)
    }
    triggerHapticTick(unitInt % 5 === 0 ? 6 : 3)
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
    if (pos.svgDist > R_OUTER + 18) return

    unlockAudio()
    coastingUntilRef.current = 0
    onBeforeScrub()

    const { startUnits, baseOtherMs } = decomposeForEdit(effectiveRemainingMs, unit)
    const angle = Math.atan2(pos.dy, pos.dx)

    dragStateRef.current = {
      pointerId: e.pointerId,
      lastAngle: angle,
      rawUnclamped: startUnits,
      lastDetentUnit: Math.round(startUnits),
      baseOtherMs,
      unit,
      velocityUnitsPerSec: 0,
      lastMoveTime: performance.now(),
    }

    setDragBaseOtherMs(baseOtherMs)
    setDragUnits(startUnits)
    setOverdragTargetDeg(0)
    setIsDragging(true)
    onPreviewMsChange(composeMs(startUnits, unit, baseOtherMs))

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
    if (pos.svgDist < 16) return

    const now = performance.now()
    const currAngle = Math.atan2(pos.dy, pos.dx)
    const deltaRad = normalizeAngleDelta(currAngle - dragStateRef.current.lastAngle)
    dragStateRef.current.lastAngle = currAngle

    const deltaUnits = (-deltaRad / (Math.PI * 2)) * 60
    const dtMs = now - dragStateRef.current.lastMoveTime
    dragStateRef.current.lastMoveTime = now

    if (dtMs >= 4 && dtMs <= 90) {
      const instantVel = deltaUnits / (dtMs / 1000)
      dragStateRef.current.velocityUnitsPerSec =
        dragStateRef.current.velocityUnitsPerSec * 0.55 + instantVel * 0.45
    } else if (dtMs > 90) {
      dragStateRef.current.velocityUnitsPerSec = 0
    }

    const nextUnclamped = Math.max(
      -12,
      Math.min(72, dragStateRef.current.rawUnclamped + deltaUnits),
    )
    dragStateRef.current.rawUnclamped = nextUnclamped

    const clamped = Math.max(0, Math.min(60, nextUnclamped))
    const excess =
      nextUnclamped < 0
        ? nextUnclamped
        : nextUnclamped > 60
          ? nextUnclamped - 60
          : 0
    setOverdragTargetDeg(excess === 0 ? 0 : Math.tanh(excess / 7) * 3.4)

    const rounded = Math.round(clamped)
    if (rounded !== dragStateRef.current.lastDetentUnit) {
      dragStateRef.current.lastDetentUnit = rounded
      emitDetent(rounded, Math.abs(dragStateRef.current.velocityUnitsPerSec))
    }

    setDragUnits(clamped)
    onPreviewMsChange(
      composeMs(clamped, dragStateRef.current.unit, dragStateRef.current.baseOtherMs),
    )
  }

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStateRef.current.pointerId !== e.pointerId) return
    const {
      rawUnclamped,
      baseOtherMs,
      unit: lockedUnit,
      velocityUnitsPerSec,
      lastMoveTime,
    } = dragStateRef.current

    dragStateRef.current.pointerId = null
    setIsDragging(false)
    setOverdragTargetDeg(0)
    onPreviewMsChange(null)

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // ignore release capture errors
    }

    const clamped = Math.max(0, Math.min(60, rawUnclamped))
    const recentFlick = performance.now() - lastMoveTime < 85
    const canCoast =
      recentFlick &&
      Math.abs(velocityUnitsPerSec) > 10 &&
      clamped > 0 &&
      clamped < 60

    let targetUnits = Math.round(clamped)
    if (canCoast) {
      const coastDelta = Math.max(-10, Math.min(10, velocityUnitsPerSec * 0.12))
      targetUnits = Math.max(0, Math.min(60, Math.round(clamped + coastDelta)))
      if (targetUnits !== Math.round(clamped)) {
        lastCoastDetentRef.current = Math.round(clamped)
        coastingUntilRef.current = performance.now() + 420
      }
    }

    onCommitMs(composeMs(targetUnits, lockedUnit, baseOtherMs))
  }

  // Wheel adjustment over this dial wheel
  const wheelCommitRef = useRef({
    effectiveRemainingMs,
    unit,
    onCommitMs,
    emitDetent,
  })
  wheelCommitRef.current = {
    effectiveRemainingMs,
    unit,
    onCommitMs,
    emitDetent,
  }

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 2) return
      e.preventDefault()
      unlockAudio()
      const {
        effectiveRemainingMs: rem,
        unit: activeUnit,
        onCommitMs: commit,
        emitDetent: detent,
      } = wheelCommitRef.current
      const { startUnits, baseOtherMs } = decomposeForEdit(rem, activeUnit)
      const step = e.shiftKey ? 5 : 1
      const direction = e.deltaY < 0 ? 1 : -1
      const next = Math.max(0, Math.min(60, startUnits + direction * step))
      if (next !== startUnits) {
        detent(next, 2)
        commit(composeMs(next, activeUnit, baseOtherMs))
      }
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const handleDialKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const { startUnits, baseOtherMs } = decomposeForEdit(effectiveRemainingMs, unit)
    const step = e.shiftKey ? 5 : 1
    let next: number | null = null

    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      next = Math.min(60, startUnits + step)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      next = Math.max(0, startUnits - step)
    } else if (e.key === 'Home') {
      next = 0
    } else if (e.key === 'End') {
      next = 60
    }

    if (next !== null) {
      e.preventDefault()
      unlockAudio()
      if (next !== startUnits) {
        emitDetent(next, 1.5)
        onCommitMs(composeMs(next, unit, baseOtherMs))
      }
    }
  }

  const isEink = themeId === 'eink'
  const isNudge = themeId === 'nudge'
  const isDark = resolvedColorMode === 'dark'

  const sectorGradId = `${svgIdPrefix}-sector-grad`
  const einkHatchId = `${svgIdPrefix}-eink-hatch`
  const faceGradId = `${svgIdPrefix}-face-grad`
  const bezelGradId = `${svgIdPrefix}-bezel-grad`

  const sectorFill = isEink ? `url(#${einkHatchId})` : `url(#${sectorGradId})`

  const isSecFace = unit === 'sec'
  const isSecondary = accentTone === 'secondary'
  const needleColor = isEink
    ? 'var(--pt-ink)'
    : isSecondary
      ? isNudge
        ? isDark
          ? '#9670F5'
          : '#7346D9'
        : 'var(--pt-accent-2)'
      : isNudge
        ? isSecFace
          ? '#FF5E3A'
          : 'var(--pt-nudge-needle, #FF473C)'
        : 'var(--pt-accent)'

  const sectorStartColor = isSecondary
    ? isNudge
      ? isDark
        ? '#8F64F2'
        : '#7346D9'
      : 'var(--pt-accent-2)'
    : isNudge
      ? isSecFace
        ? isDark
          ? '#FF6040'
          : '#F03828'
        : isDark
          ? '#FF4D42'
          : '#E62238'
      : 'var(--pt-accent)'
  const sectorEndColor = isSecondary
    ? isNudge
      ? isDark
        ? '#633AB8'
        : '#542BB0'
      : 'var(--pt-accent-2)'
    : isNudge
      ? isSecFace
        ? isDark
          ? '#D92B2B'
          : '#C91E2A'
        : isDark
          ? '#C41C32'
          : '#BE152D'
      : 'var(--pt-accent-hover, var(--pt-accent))'

  const centerBtnScale = Math.max(0, buttonSpring)
  const centerBtnInteractive = showCenterControl && centerBtnScale > 0.35

  const handleCenterButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (!centerBtnInteractive) return
    if (!audioFlagsRef.current.muted && audioFlagsRef.current.dialSoundEnabled) {
      playMechanicalClick('press', 0.42)
    }
    triggerHapticTick(8)
    if (finished) {
      onResetFromFinished()
    } else {
      onToggleRun()
    }
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={dialAriaLabel}
      aria-valuemin={0}
      aria-valuemax={60}
      aria-valuenow={Math.round(clampedUnits)}
      onKeyDown={handleDialKeyDown}
      className={cn(
        'relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--pt-surface)]',
        sizeClass,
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
              stopColor={isDark ? 'rgba(0,0,0,0.65)' : 'rgba(18,18,20,0.22)'}
            />
          </linearGradient>

          <radialGradient id={faceGradId} cx="46%" cy="38%" r="62%">
            <stop offset="0%" stopColor="var(--pt-surface-elevated)" />
            <stop offset="82%" stopColor="var(--pt-surface)" />
            <stop offset="100%" stopColor="var(--pt-surface-alt)" />
          </radialGradient>

          <radialGradient id={sectorGradId} cx="50%" cy="50%" r="58%">
            <stop offset="0%" stopColor={sectorEndColor} stopOpacity="0.96" />
            <stop offset="66%" stopColor={sectorStartColor} stopOpacity="0.97" />
            <stop offset="100%" stopColor={sectorStartColor} stopOpacity="1" />
          </radialGradient>

          <pattern
            id={einkHatchId}
            width={isSecondary ? '11' : '8'}
            height={isSecondary ? '11' : '8'}
            patternUnits="userSpaceOnUse"
            patternTransform={isSecondary ? 'rotate(-45)' : 'rotate(45)'}
          >
            <rect
              width={isSecondary ? '11' : '8'}
              height={isSecondary ? '11' : '8'}
              fill="var(--pt-accent-soft)"
            />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2={isSecondary ? '11' : '8'}
              stroke="var(--pt-ink)"
              strokeWidth={isSecondary ? '1.6' : '2.1'}
              strokeOpacity={
                isDark
                  ? isSecondary
                    ? '0.24'
                    : '0.32'
                  : isSecondary
                    ? '0.18'
                    : '0.26'
              }
            />
          </pattern>
        </defs>

        {finished && (
          <>
            <circle
              cx="0"
              cy="0"
              r={R_OUTER + 6}
              fill="none"
              stroke="var(--pt-danger)"
              strokeWidth="2.4"
              className="pt-dial-sonar"
            />
            <circle
              cx="0"
              cy="0"
              r={R_OUTER + 6}
              fill="none"
              stroke="var(--pt-danger)"
              strokeWidth="1.8"
              className="pt-dial-sonar-delayed"
            />
          </>
        )}

        <circle
          cx="0"
          cy="0"
          r={R_OUTER + 6.5}
          fill="none"
          stroke={isEink ? 'var(--pt-border)' : `url(#${bezelGradId})`}
          strokeWidth={isEink ? 2 : 2.5}
        />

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

        {isAutoSprint && running && !finished && (
          <circle
            cx="0"
            cy="0"
            r={R_OUTER + 8.5}
            fill="none"
            stroke={needleColor}
            strokeWidth="1.5"
            strokeOpacity="0.48"
          />
        )}

        <path
          d="M -4.8 -159 L 4.8 -159 L 0 -152 Z"
          fill={finished ? 'var(--pt-danger)' : needleColor}
        />

        {sectorPath && (
          <path
            d={sectorPath}
            fill={sectorFill}
            fillRule="evenodd"
            stroke={isEink ? 'var(--pt-ink)' : 'none'}
            strokeWidth={isEink ? 1.6 : 0}
          />
        )}

        <text
          x="0"
          y="71"
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--pt-ink)"
          opacity="0.42"
          style={{
            fontFamily: 'var(--pt-font-mono)',
            fontSize: '9.5px',
            fontWeight: 700,
            letterSpacing: '0.24em',
          }}
        >
          {unit === 'sec' ? 'SEC' : 'MIN'}
        </text>

        <g transform={`rotate(${(-sweepDeg - animatedOverdragDeg).toFixed(3)})`}>
          {TICKS.map((tick) => {
            const pOuter = polar(R_TICK_OUTER, tick.angle)
            const pInner = polar(
              tick.isMajor ? R_TICK_MAJOR_INNER : R_TICK_MINOR_INNER,
              tick.angle,
            )
            return (
              <line
                key={tick.index}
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
                key={item.value}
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
                {item.value}
              </text>
            )
          })}
        </g>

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

        {dotScale > 0.01 && (
          <circle
            cx="0"
            cy="0"
            r={CENTER_DOT_RADIUS * dotScale}
            fill={finished ? 'var(--pt-danger)' : needleColor}
            opacity={dotScale}
          />
        )}

        {clampedButtonP > 0.02 && (
          <circle
            cx="0"
            cy="0"
            r={CENTER_HALO_RADIUS_SVG * clampedButtonP}
            fill="var(--pt-surface-elevated)"
          />
        )}
      </svg>

      {showCenterButton && (
        <button
          type="button"
          aria-label={finished ? resetLabel : running ? pauseLabel : playLabel}
          disabled={!centerBtnInteractive}
          tabIndex={centerBtnInteractive ? 0 : -1}
          onPointerDown={(e) => {
            e.stopPropagation()
            unlockAudio()
          }}
          onClick={handleCenterButtonClick}
          style={{
            width: `${((CENTER_BTN_RADIUS_SVG * 2) / 344) * 100}%`,
            height: `${((CENTER_BTN_RADIUS_SVG * 2) / 344) * 100}%`,
            transform: `translate(-50%, -50%) scale(${centerBtnScale.toFixed(4)})`,
            opacity: Math.min(1, centerBtnScale * 1.4),
            pointerEvents: centerBtnInteractive ? 'auto' : 'none',
          }}
          className={cn(
            'absolute left-1/2 top-1/2 flex cursor-pointer items-center justify-center rounded-full shadow-md transition-colors hover:opacity-92 active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pt-surface-elevated)]',
            finished
              ? 'bg-[var(--pt-danger)] text-white'
              : 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]',
          )}
        >
          {finished ? (
            <RotateCcw className="h-[44%] w-[44%]" />
          ) : running ? (
            <Pause className="h-[43%] w-[43%] fill-current" />
          ) : (
            <Play className="h-[45%] w-[45%] translate-x-[6%] fill-current" />
          )}
        </button>
      )}
    </div>
  )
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
  dialUnit,
  dualDial = false,
  fitViewport = false,
  accentTone = 'primary',
  onDialUnitChange,
  onCommitMs,
  onPauseForScrub,
  onToggleRun,
  onResetFromFinished,
  unitMinLabel,
  unitSecLabel,
  sprintBadgeLabel,
  dragHint,
  playLabel,
  pauseLabel,
  resetLabel,
  dialAriaLabel,
  dialAriaLabelSec,
  modeSlot,
}: TimerDialStageProps) {
  const [liveRemainingMs, setLiveRemainingMs] = useState(remainingMs)
  const [dragPreviewMs, setDragPreviewMs] = useState<number | null>(null)
  const [unitTransitioning, setUnitTransitioning] = useState(false)

  const manualUnitDuringRunRef = useRef(false)
  const prevRunningRef = useRef(running)
  const prevEffectiveUnitRef = useRef<DialUnit>(dialUnit)
  const audioFlagsRef = useRef({ muted, dialSoundEnabled })
  audioFlagsRef.current = { muted, dialSoundEnabled }

  useEffect(() => {
    if (!running || endAt === null) {
      setLiveRemainingMs(remainingMs)
    }
  }, [remainingMs, running, endAt])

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

  useEffect(() => {
    if (running !== prevRunningRef.current) {
      manualUnitDuringRunRef.current = false
    }
    prevRunningRef.current = running
  }, [running])

  const effectiveRemainingMs =
    running && endAt !== null ? liveRemainingMs : remainingMs

  const isDraggingAny = dragPreviewMs !== null

  const isAutoSprint =
    !dualDial &&
    running &&
    !isDraggingAny &&
    !manualUnitDuringRunRef.current &&
    totalMs > 60_000 &&
    effectiveRemainingMs > 0 &&
    effectiveRemainingMs <= 60_000

  const effectiveUnit: DialUnit = isAutoSprint ? 'sec' : dialUnit

  useEffect(() => {
    if (prevEffectiveUnitRef.current !== effectiveUnit) {
      const enteredAutoSprint =
        isAutoSprint &&
        prevEffectiveUnitRef.current === 'min' &&
        effectiveUnit === 'sec'
      prevEffectiveUnitRef.current = effectiveUnit
      setUnitTransitioning(true)
      if (
        enteredAutoSprint &&
        !audioFlagsRef.current.muted &&
        audioFlagsRef.current.dialSoundEnabled
      ) {
        playMechanicalClick('switch', 0.35)
      }
      const id = window.setTimeout(() => setUnitTransitioning(false), 480)
      return () => window.clearTimeout(id)
    }
  }, [effectiveUnit, isAutoSprint])

  const handleSelectUnit = useCallback(
    (nextUnit: DialUnit) => {
      unlockAudio()
      if (nextUnit !== effectiveUnit) {
        if (!audioFlagsRef.current.muted && audioFlagsRef.current.dialSoundEnabled) {
          playMechanicalClick('switch', 0.38)
        }
        if (running) {
          manualUnitDuringRunRef.current = true
        }
        onDialUnitChange(nextUnit, true)
      }
    },
    [effectiveUnit, running, onDialUnitChange],
  )

  const previewMs =
    dragPreviewMs !== null
      ? dragPreviewMs
      : effectiveRemainingMs > 0
        ? Math.ceil(effectiveRemainingMs / 1000) * 1000
        : 0

  const extraRevolutions =
    !isDraggingAny && effectiveRemainingMs > 3_600_000
      ? Math.floor((effectiveRemainingMs - 1) / 3_600_000)
      : 0

  const overflowBadge =
    extraRevolutions > 0 && (dualDial || effectiveUnit === 'min')
      ? `+${extraRevolutions}h`
      : null

  const singleSizeClass = isFullscreen
    ? 'h-[min(66vmin,570px)] w-[min(66vmin,570px)]'
    : fitViewport
      ? 'aspect-square w-full max-w-[340px] sm:max-w-[388px] lg:max-w-[clamp(280px,calc(100svh-24.5rem),480px)]'
      : 'aspect-square w-full max-w-[340px] sm:max-w-[388px] xl:max-w-[412px]'

  const dualWheelSizeClass = isFullscreen
    ? 'h-[min(42vmin,400px)] w-[min(42vmin,400px)]'
    : fitViewport
      ? 'aspect-square w-full max-w-[276px] lg:max-w-[clamp(220px,calc(100svh-26.5rem),360px)]'
      : 'aspect-square w-full max-w-[276px] lg:max-w-[312px]'

  return (
    <div className="flex w-full flex-col items-center select-none">
      {/* Top Centered Odometer Readout (100% aligned with dial center) */}
      <div
        className={cn(
          'flex flex-col items-center gap-2',
          isFullscreen ? 'mb-5 sm:mb-7' : fitViewport ? 'mb-2.5' : 'mb-4',
        )}
      >
        <div className="flex items-center gap-2">
          <OdometerReadout
            displayMs={previewMs}
            alwaysHours={
              previewMs >= 3_600_000 || (!isDraggingAny && totalMs >= 3_600_000)
            }
            activeUnit={effectiveUnit}
            accentTone={accentTone}
            isFullscreen={isFullscreen}
            compact={fitViewport}
            finished={finished}
            running={running}
            isSprint={isAutoSprint}
            onSelectUnit={handleSelectUnit}
            unitMinLabel={unitMinLabel}
            unitSecLabel={unitSecLabel}
            sprintBadgeLabel={sprintBadgeLabel}
          />
          {overflowBadge && (
            <span className="pt-mono -mt-2 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-0.5 text-xs font-bold text-[var(--pt-ink-soft)]">
              {overflowBadge}
            </span>
          )}
        </div>

        {modeSlot && !isFullscreen && <div>{modeSlot}</div>}
      </div>

      {/* Dial Stage: Single Centerpiece OR Desktop Twin MIN + SEC Dual Dials */}
      {dualDial ? (
        <>
          {/* Desktop md+ Twin Side-by-Side MIN + SEC Dials */}
          <div
            className={cn(
              'hidden w-full items-center justify-center md:flex',
              isFullscreen ? 'gap-10 lg:gap-14' : 'gap-6 lg:gap-10',
            )}
          >
            <div className="flex flex-1 flex-col items-center gap-2 max-w-[312px]">
              <MechanicalDialWheel
                unit="min"
                effectiveRemainingMs={effectiveRemainingMs}
                running={running}
                finished={finished}
                muted={muted}
                dialSoundEnabled={dialSoundEnabled}
                accentTone={accentTone}
                isAutoSprint={false}
                unitTransitioning={false}
                showCenterButton
                sizeClass={dualWheelSizeClass}
                dialAriaLabel={dialAriaLabel}
                playLabel={playLabel}
                pauseLabel={pauseLabel}
                resetLabel={resetLabel}
                onBeforeScrub={() => {
                  if (running) onPauseForScrub()
                }}
                onPreviewMsChange={setDragPreviewMs}
                onCommitMs={onCommitMs}
                onToggleRun={onToggleRun}
                onResetFromFinished={onResetFromFinished}
              />
              <span className="pt-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--pt-ink-muted)]">
                {unitMinLabel}
              </span>
            </div>

            <div className="flex flex-1 flex-col items-center gap-2 max-w-[312px]">
              <MechanicalDialWheel
                unit="sec"
                effectiveRemainingMs={effectiveRemainingMs}
                running={running}
                finished={finished}
                muted={muted}
                dialSoundEnabled={dialSoundEnabled}
                accentTone="secondary"
                isAutoSprint={false}
                unitTransitioning={false}
                showCenterButton={false}
                sizeClass={dualWheelSizeClass}
                dialAriaLabel={dialAriaLabelSec || dialAriaLabel}
                playLabel={playLabel}
                pauseLabel={pauseLabel}
                resetLabel={resetLabel}
                onBeforeScrub={() => {
                  if (running) onPauseForScrub()
                }}
                onPreviewMsChange={setDragPreviewMs}
                onCommitMs={onCommitMs}
                onToggleRun={onToggleRun}
                onResetFromFinished={onResetFromFinished}
              />
              <span className="pt-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--pt-ink-muted)]">
                {unitSecLabel}
              </span>
            </div>
          </div>

          {/* Mobile (< md) graceful fallback to crisp Single Dial */}
          <div className="flex w-full justify-center md:hidden">
            <MechanicalDialWheel
              unit={effectiveUnit}
              effectiveRemainingMs={effectiveRemainingMs}
              running={running}
              finished={finished}
              muted={muted}
              dialSoundEnabled={dialSoundEnabled}
              accentTone={accentTone}
              isAutoSprint={isAutoSprint}
              unitTransitioning={unitTransitioning}
              showCenterButton
              sizeClass={singleSizeClass}
              dialAriaLabel={dialAriaLabel}
              playLabel={playLabel}
              pauseLabel={pauseLabel}
              resetLabel={resetLabel}
              onBeforeScrub={() => {
                if (isAutoSprint && dialUnit !== 'sec') onDialUnitChange('sec')
                if (running) onPauseForScrub()
              }}
              onPreviewMsChange={setDragPreviewMs}
              onCommitMs={onCommitMs}
              onToggleRun={onToggleRun}
              onResetFromFinished={onResetFromFinished}
            />
          </div>
        </>
      ) : (
        <MechanicalDialWheel
          unit={effectiveUnit}
          effectiveRemainingMs={effectiveRemainingMs}
          running={running}
          finished={finished}
          muted={muted}
          dialSoundEnabled={dialSoundEnabled}
          accentTone={accentTone}
          isAutoSprint={isAutoSprint}
          unitTransitioning={unitTransitioning}
          showCenterButton
          sizeClass={singleSizeClass}
          dialAriaLabel={dialAriaLabel}
          playLabel={playLabel}
          pauseLabel={pauseLabel}
          resetLabel={resetLabel}
          onBeforeScrub={() => {
            if (isAutoSprint && dialUnit !== 'sec') onDialUnitChange('sec')
            if (running) onPauseForScrub()
          }}
          onPreviewMsChange={setDragPreviewMs}
          onCommitMs={onCommitMs}
          onToggleRun={onToggleRun}
          onResetFromFinished={onResetFromFinished}
        />
      )}

      {!isFullscreen && dragHint && (
        <p
          className={cn(
            'pt-mono mt-2.5 text-center text-xs text-[var(--pt-ink-muted)] transition-opacity duration-200',
            isDraggingAny || running ? 'opacity-60' : 'opacity-85',
          )}
        >
          {dragHint}
        </p>
      )}
    </div>
  )
}
