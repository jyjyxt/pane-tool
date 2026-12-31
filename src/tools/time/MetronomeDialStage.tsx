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
import { playDialDetent, unlockAudio } from '#/tools/time/soundEngine'
import { useSpringNumber } from '#/tools/time/useSpring'

export type MetronomeBeatLevel = 'accent' | 'normal' | 'mute'

export interface MetronomeDialStageProps {
  bpm: number
  minBpm?: number
  maxBpm?: number
  marking: string
  beatMsLabel: string
  isPlaying: boolean
  activeBeat: number
  activeSub: number
  subdivision: number
  pattern: readonly MetronomeBeatLevel[]
  /** Monotonic timestamp (performance.now()) when the last main beat hit, for smooth pendulum phase sync. */
  lastBeatPerfMs: number
  /** Cumulative beat count since playback started, used to alternate pendulum left <-> right. */
  totalBeatCount: number
  isFullscreen: boolean
  fitViewport?: boolean
  muted: boolean
  onBpmChange: (nextBpm: number) => void
  onCycleBeat: (idx: number) => void
  dialAriaLabel: string
  bpmMinusAria: string
  bpmPlusAria: string
  beatCycleTitle: string
  dragHint: string
}

const CX = 180
const CY = 180
const ARC_R = 142
const ARC_STROKE = 14
const START_ANGLE = -135 // 7:30 o'clock (min BPM)
const END_ANGLE = 135 // 4:30 o'clock (max BPM)
const TOTAL_SWEEP = END_ANGLE - START_ANGLE // 270 deg

const TICK_COUNT = 28 // 20..300 BPM (every 10 BPM = 28 intervals, 29 ticks)
const DIAL_TICKS = Array.from({ length: TICK_COUNT + 1 }, (_, i) => {
  const frac = i / TICK_COUNT
  const angleDeg = START_ANGLE + frac * TOTAL_SWEEP
  const bpmVal = 20 + i * 10
  return {
    bpmVal,
    angleDeg,
    isMajor: bpmVal % 40 === 0 || bpmVal === 20 || bpmVal === 300,
  }
})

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
  if (Math.abs(sweep) < 0.15) return ''
  const start = polar(cx, cy, r, startDeg)
  const end = polar(cx, cy, r, endDeg)
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0
  const sweepFlag = sweep >= 0 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function triggerHaptic(duration = 3) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(duration)
    } catch {
      // ignore unsupported vibration
    }
  }
}

export function MetronomeDialStage({
  bpm,
  minBpm = 20,
  maxBpm = 300,
  marking,
  beatMsLabel,
  isPlaying,
  activeBeat,
  activeSub,
  subdivision,
  pattern,
  lastBeatPerfMs,
  totalBeatCount,
  isFullscreen,
  fitViewport = false,
  muted,
  onBpmChange,
  onCycleBeat,
  dialAriaLabel,
  bpmMinusAria,
  bpmPlusAria,
  beatCycleTitle,
  dragHint,
}: MetronomeDialStageProps) {
  const uid = useId().replace(/:/g, '')
  const { themeId, resolvedColorMode } = useTheme()
  const isEink = themeId === 'eink'
  const isDark = resolvedColorMode === 'dark'
  const useGlow = !isEink && isDark

  const svgRef = useRef<SVGSVGElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [pendulumDeg, setPendulumDeg] = useState(0)

  const dragRef = useRef<{
    pointerId: number
    lastBpm: number
    lastMoveMs: number
  } | null>(null)

  const clampBpm = useCallback(
    (v: number) => Math.max(minBpm, Math.min(maxBpm, Math.round(v))),
    [minBpm, maxBpm],
  )

  const bpmToAngle = useCallback(
    (val: number) => {
      const ratio = (val - minBpm) / Math.max(1, maxBpm - minBpm)
      return START_ANGLE + Math.max(0, Math.min(1, ratio)) * TOTAL_SWEEP
    },
    [minBpm, maxBpm],
  )

  const targetAngle = bpmToAngle(bpm)
  const animatedAngle = useSpringNumber(targetAngle, {
    stiffness: 360,
    damping: 30,
    immediate: isDragging,
  })

  // Phase-locked sinusoidal pendulum arm driven by rAF while playing (zero CPU when stopped)
  const pendulumMetaRef = useRef({ bpm, lastBeatPerfMs, totalBeatCount })
  pendulumMetaRef.current = { bpm, lastBeatPerfMs, totalBeatCount }

  useEffect(() => {
    if (!isPlaying || prefersReducedMotion()) {
      setPendulumDeg(0)
      return
    }
    let rafId = 0
    const MAX_SWING_DEG = 34
    const step = () => {
      const { bpm: curBpm, lastBeatPerfMs: hitMs, totalBeatCount: count } =
        pendulumMetaRef.current
      if (hitMs > 0) {
        const beatDurationMs = 60_000 / Math.max(20, curBpm)
        const elapsed = Math.max(0, performance.now() - hitMs)
        const phase = Math.min(1.25, elapsed / beatDurationMs)
        // Smooth cosine swing: even beat goes -MAX -> +MAX, odd beat goes +MAX -> -MAX
        const dir = count % 2 === 0 ? 1 : -1
        const angle = -dir * MAX_SWING_DEG * Math.cos(Math.PI * Math.min(1, phase))
        setPendulumDeg(angle)
      }
      rafId = window.requestAnimationFrame(step)
    }
    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [isPlaying])

  const pointerToBpm = useCallback(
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

      // Angle where 0 is top, -180..+180
      let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90
      if (angleDeg > 180) angleDeg -= 360
      if (angleDeg < -180) angleDeg += 360

      // Clamp dead-zone at the bottom gap (-135..+135)
      const clampedAngle = Math.max(START_ANGLE, Math.min(END_ANGLE, angleDeg))
      const ratio = (clampedAngle - START_ANGLE) / TOTAL_SWEEP
      return clampBpm(minBpm + ratio * (maxBpm - minBpm))
    },
    [clampBpm, minBpm, maxBpm],
  )

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const next = pointerToBpm(e.clientX, e.clientY)
    if (next === null) return

    e.preventDefault()
    unlockAudio()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }

    dragRef.current = {
      pointerId: e.pointerId,
      lastBpm: next,
      lastMoveMs: performance.now(),
    }
    setIsDragging(true)
    if (next !== bpm) {
      onBpmChange(next)
      if (!isPlaying && !muted) playDialDetent(0.24, next % 10 === 0, 1)
      triggerHaptic(3)
    }
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const st = dragRef.current
    if (!st || st.pointerId !== e.pointerId) return
    const next = pointerToBpm(e.clientX, e.clientY)
    if (next === null || next === st.lastBpm) return

    const now = performance.now()
    const dt = Math.max(8, now - st.lastMoveMs)
    const speed = Math.min(18, 90 / dt)
    st.lastBpm = next
    st.lastMoveMs = now

    onBpmChange(next)
    if (!isPlaying && !muted) playDialDetent(0.22, next % 10 === 0, speed)
    triggerHaptic(2)
  }

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    const st = dragRef.current
    if (!st || st.pointerId !== e.pointerId) return
    dragRef.current = null
    setIsDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }

  // Wheel scroll over dial adjusts BPM cleanly
  const wheelRef = useRef({ bpm, isPlaying, muted, clampBpm, onBpmChange })
  wheelRef.current = { bpm, isPlaying, muted, clampBpm, onBpmChange }

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 2) return
      e.preventDefault()
      unlockAudio()
      const { bpm: cur, isPlaying: playing, muted: isMuted, clampBpm: clamp, onBpmChange: set } =
        wheelRef.current
      const step = e.shiftKey ? 5 : 1
      const delta = e.deltaY < 0 ? step : -step
      const next = clamp(cur + delta)
      if (next !== cur) {
        set(next)
        if (!playing && !isMuted) playDialDetent(0.22, next % 10 === 0, 1.5)
      }
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const handleKeyDown = (e: ReactKeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 5 : 1
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onBpmChange(clampBpm(bpm + step))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onBpmChange(clampBpm(bpm - step))
    }
  }

  const activeLevel =
    isPlaying && activeBeat >= 0 ? (pattern[activeBeat] ?? 'normal') : null
  const isAccentFlash = isPlaying && activeSub === 0 && activeLevel === 'accent'
  const isBeatFlash =
    isPlaying && activeSub === 0 && activeLevel !== null && activeLevel !== 'mute'

  const thumbPos = polar(CX, CY, ARC_R, animatedAngle)
  const glowId = `pt-metro-glow-${uid}`
  const pendGlowId = `pt-metro-pend-${uid}`

  const dialSizeClass = isFullscreen
    ? 'h-[min(62vmin,520px)] w-[min(62vmin,520px)]'
    : fitViewport
      ? 'aspect-square w-full max-w-[330px] sm:max-w-[380px] lg:max-w-[clamp(270px,calc(100svh-24rem),460px)]'
      : 'aspect-square w-full max-w-[330px] sm:max-w-[380px] xl:max-w-[404px]'

  // Compact beat LED sizing when meter has many beats (e.g., 9/8 or 12/8)
  const isDenseMeter = pattern.length > 6

  return (
    <div className="flex w-full flex-col items-center select-none">
      {/* 270° Tactile Hardware BPM Dial + Phase-Locked Pendulum */}
      <div className={cn('relative flex items-center justify-center', dialSizeClass)}>
        <svg
          ref={svgRef}
          viewBox="12 12 336 336"
          role="slider"
          tabIndex={0}
          aria-label={dialAriaLabel}
          aria-valuemin={minBpm}
          aria-valuemax={maxBpm}
          aria-valuenow={bpm}
          aria-valuetext={`${bpm} BPM, ${marking}`}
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
              <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="5.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id={pendGlowId} x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
          )}

          {/* Subtle outer beat-sync pulse halo on accented Beat 1 */}
          <circle
            cx={CX}
            cy={CY}
            r={ARC_R + 14}
            fill="none"
            stroke="var(--pt-accent)"
            strokeWidth={isAccentFlash ? 2.5 : 1}
            opacity={isAccentFlash ? 0.55 : isBeatFlash ? 0.18 : 0}
            style={{ transition: 'opacity 140ms ease-out' }}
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

          {/* Active BPM arc from min -> current BPM */}
          <path
            d={describeArc(CX, CY, ARC_R, START_ANGLE, animatedAngle)}
            fill="none"
            stroke={isEink ? 'var(--pt-ink)' : 'var(--pt-accent)'}
            strokeWidth={ARC_STROKE}
            strokeLinecap="round"
            filter={useGlow ? `url(#${glowId})` : undefined}
          />

          {/* Calibrated BPM inner ticks (20..300) */}
          {DIAL_TICKS.map((tick) => {
            const pOuter = polar(CX, CY, ARC_R - 12, tick.angleDeg)
            const pInner = polar(
              CX,
              CY,
              tick.isMajor ? ARC_R - 22 : ARC_R - 17,
              tick.angleDeg,
            )
            return (
              <line
                key={tick.bpmVal}
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke={
                  tick.bpmVal <= bpm
                    ? 'var(--pt-ink-soft)'
                    : 'var(--pt-border-strong)'
                }
                strokeWidth={tick.isMajor ? 1.6 : 1}
                strokeLinecap="round"
                opacity={tick.isMajor ? 0.78 : 0.42}
              />
            )
          })}

          {/* Min / Mid / Max subtle technical engravings */}
          {[
            { val: '20', deg: START_ANGLE },
            { val: '160', deg: 0 },
            { val: '300', deg: END_ANGLE },
          ].map((lbl) => {
            const pos = polar(CX, CY, ARC_R - 32, lbl.deg)
            return (
              <text
                key={lbl.val}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--pt-ink-muted)"
                fontSize="10"
                fontWeight="600"
                opacity="0.65"
                style={{ fontFamily: 'var(--pt-font-mono)' }}
              >
                {lbl.val}
              </text>
            )
          })}

          {/* Top Visual Pendulum Arc & Smooth Swinging Bead (pivots cleanly at top of dial) */}
          <path
            d={describeArc(CX, CY, ARC_R - 46, -34, 34)}
            fill="none"
            stroke="var(--pt-border-subtle)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.8"
          />
          <g
            transform={`rotate(${pendulumDeg.toFixed(2)} ${CX} ${CY})`}
            filter={useGlow && isPlaying ? `url(#${pendGlowId})` : undefined}
          >
            {/* Slim machined needle tip near top */}
            <line
              x1={CX}
              y1={CY - (ARC_R - 54)}
              x2={CX}
              y2={CY - (ARC_R - 38)}
              stroke={
                isPlaying
                  ? isAccentFlash
                    ? 'var(--pt-accent)'
                    : 'var(--pt-ink)'
                  : 'var(--pt-ink-muted)'
              }
              strokeWidth={isPlaying ? 3 : 2}
              strokeLinecap="round"
              opacity={isPlaying ? 1 : 0.45}
            />
            <circle
              cx={CX}
              cy={CY - (ARC_R - 46)}
              r={isAccentFlash ? 6.5 : isPlaying ? 5 : 3.5}
              fill={
                isPlaying
                  ? isAccentFlash
                    ? 'var(--pt-accent)'
                    : 'var(--pt-ink)'
                  : 'var(--pt-ink-muted)'
              }
              opacity={isPlaying ? 1 : 0.45}
            />
          </g>

          {/* Draggable tactile BPM thumb knob */}
          <circle
            cx={thumbPos.x}
            cy={thumbPos.y}
            r={isDragging ? 12 : 9}
            fill="var(--pt-surface-elevated)"
            stroke={isEink ? 'var(--pt-ink)' : 'var(--pt-accent)'}
            strokeWidth={isDragging ? 3.5 : 2.8}
            style={{ transition: 'r 120ms ease' }}
          />
        </svg>

        {/* Centered BPM Hero Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-5 text-center">
          <span className="pt-mono text-[0.75rem] font-bold uppercase tracking-[0.2em] text-[var(--pt-ink-muted)]">
            {marking}
          </span>

          <div className="pointer-events-auto mt-1 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                unlockAudio()
                onBpmChange(clampBpm(bpm - 1))
              }}
              aria-label={bpmMinusAria}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-90"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            <span
              className={cn(
                'font-extrabold leading-none tabular-nums tracking-tight transition-colors duration-100',
                isAccentFlash ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink)]',
              )}
              style={{
                fontSize: isFullscreen
                  ? 'clamp(3.6rem, 9vw, 5.2rem)'
                  : 'clamp(2.95rem, 9vw, 4.1rem)',
                fontFamily: 'var(--pt-font-display, var(--pt-font-sans))',
              }}
            >
              {bpm}
            </span>

            <button
              type="button"
              onClick={() => {
                unlockAudio()
                onBpmChange(clampBpm(bpm + 1))
              }}
              aria-label={bpmPlusAria}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-90"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="pt-mono mt-1.5 text-xs font-semibold tracking-widest text-[var(--pt-ink-muted)]">
            BPM · {beatMsLabel} ms
          </span>
        </div>
      </div>

      {/* Interactive Beat Sequencer LEDs (click any beat to cycle Accent -> Normal -> Mute) */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-center',
          isFullscreen ? 'mt-3 gap-3' : 'mt-1 gap-2',
        )}
      >
        {pattern.map((lvl, idx) => {
          const isActive = isPlaying && activeBeat === idx
          const isMainHit = isActive && activeSub === 0
          const isAccent = lvl === 'accent'
          const isMutedBeat = lvl === 'mute'
          return (
            <button
              key={idx}
              type="button"
              title={beatCycleTitle}
              onClick={() => onCycleBeat(idx)}
              className={cn(
                'relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border transition-all duration-100 active:scale-95',
                isFullscreen
                  ? isDenseMeter
                    ? 'h-12 w-10'
                    : 'h-16 w-14'
                  : isDenseMeter
                    ? 'h-11 w-9'
                    : 'h-13 w-12',
                isActive && !isMutedBeat
                  ? isAccent
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-[0_0_20px_var(--pt-accent-soft)]'
                    : 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                  : isAccent
                    ? 'border-[var(--pt-accent)]/60 bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                    : isMutedBeat
                      ? 'border-dashed border-[var(--pt-border-subtle)] bg-transparent text-[var(--pt-ink-muted)] opacity-45'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
              )}
              style={{
                transform: isMainHit && !isMutedBeat ? 'scale(1.1)' : 'scale(1)',
              }}
            >
              <span className="pt-mono text-sm font-bold leading-none tabular-nums">
                {idx + 1}
              </span>
              <span className="mt-1 flex items-center gap-0.5">
                {isMutedBeat ? (
                  <span className="text-[0.75rem] leading-none">×</span>
                ) : (
                  <span
                    className={cn(
                      'rounded-full',
                      isAccent ? 'h-1.5 w-3' : 'h-1.5 w-1.5',
                      isActive
                        ? 'bg-current'
                        : isAccent
                          ? 'bg-[var(--pt-accent)]'
                          : 'bg-[var(--pt-ink-muted)]/60',
                    )}
                  />
                )}
              </span>
            </button>
          )
        })}
      </div>

      {/* Subtle subdivision micro-indicator while playing with 2x/3x/4x */}
      {subdivision > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {Array.from({ length: subdivision }, (_, sIdx) => {
            const lit = isPlaying && activeSub === sIdx
            return (
              <span
                key={sIdx}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-75',
                  sIdx === 0 ? 'w-3' : 'w-1.5',
                  lit
                    ? 'bg-[var(--pt-accent)] scale-125'
                    : 'bg-[var(--pt-border-strong)] opacity-45',
                )}
              />
            )
          })}
        </div>
      )}

      {/* Subtle drag hint in normal mode (omitted when tool renders hint outside panel) */}
      {!isFullscreen && dragHint && (
        <p className="pt-mono mt-2.5 text-center text-xs text-[var(--pt-ink-muted)] opacity-85">
          {dragHint}
        </p>
      )}
    </div>
  )
}
