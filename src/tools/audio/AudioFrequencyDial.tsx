import { Minus, Plus } from 'lucide-react'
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
import { useSpringNumber } from '#/tools/time/useSpring'

export type ToneDialMode = 'tone' | 'sweep' | 'binaural'

export interface AudioFrequencyDialProps {
  mode: ToneDialMode
  frequency: number
  liveFreq: number
  sweepStart: number
  sweepEnd: number
  binauralBase: number
  binauralBeat: number
  isPlaying: boolean
  isFullscreen?: boolean
  fitViewport?: boolean
  pitchLabel: string
  subBadge?: string
  dragHint: string
  dialAriaLabel: string
  onFrequencyChange: (hz: number) => void
  onBinauralBaseChange: (hz: number) => void
}

const CX = 180
const CY = 180
const ARC_R = 142
const ARC_STROKE = 14
const START_ANGLE = -135
const END_ANGLE = 135
const TOTAL_SWEEP = 270

const MIN_HZ = 20
const MAX_HZ = 20000
const LOG_SPAN = Math.log(MAX_HZ / MIN_HZ)

const CALIBRATION_MARKS: ReadonlyArray<{ hz: number; label: string }> = [
  { hz: 20, label: '20' },
  { hz: 100, label: '100' },
  { hz: 440, label: '440' },
  { hz: 1000, label: '1k' },
  { hz: 4000, label: '4k' },
  { hz: 20000, label: '20k' },
]

// 30 logarithmic scale ticks (20 Hz -> 20 kHz)
const LOG_TICKS = Array.from({ length: 31 }, (_, i) => {
  const frac = i / 30
  const hz = MIN_HZ * Math.exp(frac * LOG_SPAN)
  return {
    index: i,
    hz,
    angleDeg: START_ANGLE + frac * TOTAL_SWEEP,
    isMajor: i % 5 === 0,
  }
})

function hzToRatio(hz: number): number {
  const clamped = Math.max(MIN_HZ, Math.min(MAX_HZ, hz))
  return Math.log(clamped / MIN_HZ) / LOG_SPAN
}

function ratioToHz(ratio: number): number {
  const r = Math.max(0, Math.min(1, ratio))
  const raw = MIN_HZ * Math.exp(r * LOG_SPAN)
  if (raw < 100) return Math.round(raw * 10) / 10
  if (raw < 1000) return Math.round(raw)
  return Math.round(raw / 10) * 10
}

function hzToAngle(hz: number): number {
  return START_ANGLE + hzToRatio(hz) * TOTAL_SWEEP
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const sweep = endDeg - startDeg
  if (Math.abs(sweep) < 0.2) return ''
  const a = Math.min(startDeg, endDeg)
  const b = Math.max(startDeg, endDeg)
  const start = polar(cx, cy, r, a)
  const end = polar(cx, cy, r, b)
  const largeArc = b - a > 180 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

function formatHzReadout(hz: number): { value: string; unit: 'Hz' | 'kHz' } {
  if (hz >= 10000) {
    return { value: (hz / 1000).toFixed(1), unit: 'kHz' }
  }
  if (hz >= 1000) {
    return { value: (hz / 1000).toFixed(2), unit: 'kHz' }
  }
  const rounded = hz < 100 ? Math.round(hz * 10) / 10 : Math.round(hz)
  return { value: String(rounded), unit: 'Hz' }
}

export function AudioFrequencyDial({
  mode,
  frequency,
  liveFreq,
  sweepStart,
  sweepEnd,
  binauralBase,
  binauralBeat,
  isPlaying,
  isFullscreen = false,
  fitViewport = false,
  pitchLabel,
  subBadge,
  dragHint,
  dialAriaLabel,
  onFrequencyChange,
  onBinauralBaseChange,
}: AudioFrequencyDialProps) {
  const uid = useId().replace(/:/g, '')
  const { themeId, resolvedColorMode } = useTheme()
  const isEink = themeId === 'eink'
  const isDark = resolvedColorMode === 'dark'
  const useGlow = !isEink && isDark

  const svgRef = useRef<SVGSVGElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [editingInline, setEditingInline] = useState(false)
  const [inlineDraft, setInlineDraft] = useState('')
  const dragPointerRef = useRef<number | null>(null)

  const activeHz =
    mode === 'sweep'
      ? isPlaying
        ? liveFreq
        : sweepStart
      : mode === 'binaural'
        ? binauralBase
        : frequency

  const targetAngle = hzToAngle(activeHz)
  const animatedAngle = useSpringNumber(targetAngle, {
    stiffness: 340,
    damping: 30,
    immediate: isDragging || (mode === 'sweep' && isPlaying),
  })

  const sweepStartAngle = hzToAngle(sweepStart)
  const sweepEndAngle = hzToAngle(sweepEnd)
  const binauralRightAngle = hzToAngle(binauralBase + binauralBeat)

  const canDragDial = mode !== 'sweep'

  const commitDialHz = useCallback(
    (hz: number) => {
      if (mode === 'binaural') {
        onBinauralBaseChange(Math.max(80, Math.min(800, Math.round(hz))))
      } else if (mode === 'tone') {
        onFrequencyChange(Math.max(MIN_HZ, Math.min(MAX_HZ, hz)))
      }
    },
    [mode, onFrequencyChange, onBinauralBaseChange],
  )

  const pointerToHz = useCallback(
    (clientX: number, clientY: number): number | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = clientX - cx
      const dy = clientY - cy
      if (Math.hypot(dx, dy) < rect.width * 0.16) return null

      let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90
      if (angleDeg > 180) angleDeg -= 360
      if (angleDeg < -180) angleDeg += 360

      const clamped = Math.max(START_ANGLE, Math.min(END_ANGLE, angleDeg))
      const ratio = (clamped - START_ANGLE) / TOTAL_SWEEP
      return ratioToHz(ratio)
    },
    [],
  )

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!canDragDial) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const nextHz = pointerToHz(e.clientX, e.clientY)
    if (nextHz === null) return

    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }
    dragPointerRef.current = e.pointerId
    setIsDragging(true)
    commitDialHz(nextHz)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragPointerRef.current !== e.pointerId) return
    const nextHz = pointerToHz(e.clientX, e.clientY)
    if (nextHz === null) return
    commitDialHz(nextHz)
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

  // Smooth logarithmic wheel scrub
  const wheelRef = useRef({ activeHz, canDragDial, commitDialHz })
  wheelRef.current = { activeHz, canDragDial, commitDialHz }

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      if (!wheelRef.current.canDragDial || Math.abs(e.deltaY) < 2) return
      e.preventDefault()
      const factor = e.shiftKey ? 1.05 : 1.01
      const next =
        e.deltaY < 0
          ? wheelRef.current.activeHz * factor
          : wheelRef.current.activeHz / factor
      wheelRef.current.commitDialHz(Math.round(next * 10) / 10)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const nudgeStep = (direction: -1 | 1, shift = false) => {
    if (!canDragDial) return
    const step = shift
      ? Math.max(10, Math.round(activeHz * 0.05))
      : activeHz < 100
        ? 1
        : activeHz < 1000
          ? 1
          : 10
    commitDialHz(activeHz + direction * step)
  }

  const handleKeyDown = (e: ReactKeyboardEvent<SVGSVGElement>) => {
    if (!canDragDial) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      nudgeStep(1, e.shiftKey)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      nudgeStep(-1, e.shiftKey)
    }
  }

  const commitInline = (raw: string) => {
    const parsed = Number(raw.trim())
    if (Number.isFinite(parsed)) {
      commitDialHz(parsed)
    }
    setEditingInline(false)
  }

  const glowId = `pt-tone-glow-${uid}`
  const thumbPos = polar(CX, CY, ARC_R, animatedAngle)
  const formatted = formatHzReadout(activeHz)

  return (
    <div className="flex w-full flex-col items-center select-none">
      <div
        className={cn(
          'relative flex aspect-square w-full items-center justify-center',
          isFullscreen
            ? 'max-w-[min(440px,54dvh)]'
            : fitViewport
              ? 'max-w-[290px] sm:max-w-[324px] lg:w-[clamp(248px,calc(100svh-31.5rem),352px)] lg:max-w-full'
              : 'max-w-[300px] sm:max-w-[336px]',
        )}
      >
        <svg
          ref={svgRef}
          viewBox="14 14 332 332"
          role="slider"
          tabIndex={0}
          aria-label={dialAriaLabel}
          aria-valuemin={mode === 'binaural' ? 80 : MIN_HZ}
          aria-valuemax={mode === 'binaural' ? 800 : MAX_HZ}
          aria-valuenow={Math.round(activeHz)}
          aria-valuetext={`${Math.round(activeHz)} Hz`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleKeyDown}
          className={cn(
            'h-full w-full touch-none overflow-visible rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--pt-surface)]',
            !canDragDial
              ? 'cursor-default'
              : isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab',
          )}
        >
          {useGlow && (
            <defs>
              <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="5.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
          )}

          {/* Subtle live output aura */}
          <circle
            cx={CX}
            cy={CY}
            r={ARC_R + 13}
            fill="none"
            stroke="var(--pt-accent)"
            strokeWidth={isPlaying ? 1.8 : 1}
            opacity={isPlaying ? 0.42 : 0}
            style={{ transition: 'opacity 220ms ease' }}
          />

          {/* Base 270° recessed track */}
          <path
            d={describeArc(CX, CY, ARC_R, START_ANGLE, END_ANGLE)}
            fill="none"
            stroke="var(--pt-surface-alt)"
            strokeWidth={ARC_STROKE}
            strokeLinecap="round"
          />
          <path
            d={describeArc(CX, CY, ARC_R, START_ANGLE, END_ANGLE)}
            fill="none"
            stroke="var(--pt-border-subtle)"
            strokeWidth={ARC_STROKE + 1}
            strokeLinecap="round"
            opacity="0.35"
          />

          {/* Mode-specific luminous arc */}
          {mode === 'sweep' ? (
            <>
              {/* Planned sweep band */}
              <path
                d={describeArc(CX, CY, ARC_R, sweepStartAngle, sweepEndAngle)}
                fill="none"
                stroke={isEink ? 'var(--pt-border-strong)' : 'var(--pt-accent-2)'}
                strokeWidth={ARC_STROKE}
                strokeLinecap="round"
                opacity={isDark ? 0.45 : 0.35}
              />
              {/* Live swept trail while playing */}
              {isPlaying && (
                <path
                  d={describeArc(CX, CY, ARC_R, sweepStartAngle, animatedAngle)}
                  fill="none"
                  stroke={isEink ? 'var(--pt-ink)' : 'var(--pt-accent)'}
                  strokeWidth={ARC_STROKE}
                  strokeLinecap="round"
                  filter={useGlow ? `url(#${glowId})` : undefined}
                />
              )}
            </>
          ) : (
            <path
              d={describeArc(CX, CY, ARC_R, START_ANGLE, animatedAngle)}
              fill="none"
              stroke={isEink ? 'var(--pt-ink)' : 'var(--pt-accent)'}
              strokeWidth={ARC_STROKE}
              strokeLinecap="round"
              filter={useGlow ? `url(#${glowId})` : undefined}
            />
          )}

          {/* Binaural right-ear marker dot on ring */}
          {mode === 'binaural' && (
            <circle
              cx={polar(CX, CY, ARC_R, binauralRightAngle).x}
              cy={polar(CX, CY, ARC_R, binauralRightAngle).y}
              r={5.5}
              fill="var(--pt-accent-2)"
              stroke="var(--pt-surface-elevated)"
              strokeWidth="2"
            />
          )}

          {/* Logarithmic calibration ticks */}
          {LOG_TICKS.map((tick) => {
            const pOuter = polar(CX, CY, ARC_R - 12, tick.angleDeg)
            const pInner = polar(
              CX,
              CY,
              tick.isMajor ? ARC_R - 22 : ARC_R - 17,
              tick.angleDeg,
            )
            return (
              <line
                key={tick.index}
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke={
                  tick.hz <= activeHz
                    ? 'var(--pt-ink-soft)'
                    : 'var(--pt-border-strong)'
                }
                strokeWidth={tick.isMajor ? 1.5 : 1}
                strokeLinecap="round"
                opacity={tick.isMajor ? 0.78 : 0.42}
              />
            )
          })}

          {/* Key Hz reference engravings */}
          {CALIBRATION_MARKS.map((mark) => {
            const pos = polar(CX, CY, ARC_R - 32, hzToAngle(mark.hz))
            return (
              <text
                key={mark.label}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--pt-ink-muted)"
                fontSize="9.5"
                fontWeight="600"
                opacity="0.7"
                style={{ fontFamily: 'var(--pt-font-mono)' }}
              >
                {mark.label}
              </text>
            )
          })}

          {/* Active frequency thumb / sweep cursor */}
          <circle
            cx={thumbPos.x}
            cy={thumbPos.y}
            r={isDragging ? 11.5 : 8.8}
            fill="var(--pt-surface-elevated)"
            stroke={isEink ? 'var(--pt-ink)' : 'var(--pt-accent)'}
            strokeWidth={isDragging ? 3.5 : 2.8}
            style={{ transition: 'r 120ms ease' }}
          />
        </svg>

        {/* Centered Frequency & Musical Pitch Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
          <span className="pt-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--pt-accent)]">
            {pitchLabel}
          </span>

          <div className="pointer-events-auto mt-1.5 flex items-center justify-center gap-1.5">
            {canDragDial && (
              <button
                type="button"
                onClick={(e) => nudgeStep(-1, e.shiftKey)}
                aria-label="Decrease frequency"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-90"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
            )}

            {editingInline && canDragDial ? (
              <input
                autoFocus
                type="number"
                min={mode === 'binaural' ? 80 : MIN_HZ}
                max={mode === 'binaural' ? 800 : MAX_HZ}
                value={inlineDraft}
                onChange={(e) => setInlineDraft(e.target.value)}
                onBlur={(e) => commitInline(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInline(e.currentTarget.value)
                  if (e.key === 'Escape') setEditingInline(false)
                }}
                className="pt-mono w-28 rounded-lg border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-2 py-1 text-center text-2xl font-extrabold tabular-nums text-[var(--pt-ink)] outline-none"
              />
            ) : (
              <button
                type="button"
                disabled={!canDragDial}
                onClick={() => {
                  if (!canDragDial) return
                  setInlineDraft(String(Math.round(activeHz * 10) / 10))
                  setEditingInline(true)
                }}
                className={cn(
                  'flex items-baseline justify-center gap-1 rounded-lg px-1.5 py-0.5 transition-colors',
                  canDragDial && 'cursor-pointer hover:bg-[var(--pt-surface-alt)]',
                )}
              >
                <span
                  className={cn(
                    'font-extrabold leading-none tabular-nums tracking-tight',
                    isPlaying ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink)]',
                  )}
                  style={{
                    fontSize: 'clamp(2.05rem, 6.8vw, 2.75rem)',
                    fontFamily: 'var(--pt-font-display, var(--pt-font-sans))',
                  }}
                >
                  {formatted.value}
                </span>
                <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                  {formatted.unit}
                </span>
              </button>
            )}

            {canDragDial && (
              <button
                type="button"
                onClick={(e) => nudgeStep(1, e.shiftKey)}
                aria-label="Increase frequency"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-90"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {subBadge && (
            <span className="pt-mono mt-1.5 text-[11px] font-semibold tabular-nums text-[var(--pt-ink-muted)]">
              {subBadge}
            </span>
          )}
        </div>
      </div>

      {!isFullscreen && dragHint && (
        <p className="pt-mono mt-1 text-center text-[11px] text-[var(--pt-ink-muted)] opacity-85">
          {dragHint}
        </p>
      )}
    </div>
  )
}
