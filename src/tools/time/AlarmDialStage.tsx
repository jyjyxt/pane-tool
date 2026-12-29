import { Bell, BellRing, Check, Minus, Plus } from 'lucide-react'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { useTheme } from '#/themes/ThemeProvider'
import { playDialDetent, playMechanicalClick, unlockAudio } from '#/tools/time/soundEngine'
import { pad2 } from '#/tools/time/timeFormat'
import { useSpringNumber } from '#/tools/time/useSpring'

export interface DialAlarmMarker {
  id: string
  time: string // HH:MM
  label: string
  enabled: boolean
  isSnooze?: boolean
  nextMs: number | null
}

export interface AlarmDialStageCopy {
  dragHint: string
  setAlarmCta: (timeStr: string) => string
  saveAlarmCta: (timeStr: string) => string
  draftEyebrow: string
  ringingEyebrow: string
  idleEyebrow: string
  cardNow: string
  cardNext: string
  cardLeft: string
  cardNone: string
  countdownPrefix: (text: string) => string
  snooze5: string
  snooze10: string
  dismiss: string
  dialAriaLabel: string
  nudgeMinusAria: string
  nudgePlusAria: string
  alarmPinAria: (timeStr: string, label: string) => string
}

export interface AlarmDialStageProps {
  now: Date | null
  alarms: readonly DialAlarmMarker[]
  draftTime: string // HH:MM
  draftLabel: string
  editingId: string | null
  ringingAlarm: { id: string; time: string; label: string; queueCount: number } | null
  use12h: boolean
  isFullscreen: boolean
  dialSoundOn: boolean
  copy: AlarmDialStageCopy
  onDraftTimeChange: (hm: string) => void
  onQuickCommit: () => void
  onSelectAlarm: (id: string) => void
  onSnooze: (minutes: number) => void
  onDismiss: () => void
}

const CX = 180
const CY = 180
const RING_R = 142
const RING_STROKE = 15
const TICK_OUTER_R = 131
const TICK_MAJOR_INNER_R = 123
const TICK_MINOR_INNER_R = 127
const LABEL_R = 112

const HOUR_LABELS: ReadonlyArray<{ hour: number; text: string }> = [
  { hour: 12, text: '12p' },
  { hour: 15, text: '3p' },
  { hour: 18, text: '6p' },
  { hour: 21, text: '9p' },
  { hour: 0, text: '12a' },
  { hour: 3, text: '3a' },
  { hour: 6, text: '6a' },
  { hour: 9, text: '9a' },
]

const TICKS_24 = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  isMajor: hour % 3 === 0,
  angleDeg: hourToAngleDeg(hour * 60),
}))

/**
 * Solar 24-hour mapping:
 * 12:00 (12p) = 0 deg (top), 18:00 (6p) = 90 deg (right),
 * 00:00 (12a) = 180 deg (bottom), 06:00 (6a) = 270 deg (left).
 */
function hourToAngleDeg(totalMinutes: number): number {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440
  return ((wrapped / 1440) * 360 + 180) % 360
}

function angleDegToMinutes(angleDeg: number): number {
  const norm = ((angleDeg % 360) + 360) % 360
  const fromMidnight = ((norm - 180 + 360) % 360) / 360
  return Math.round(fromMidnight * 1440) % 1440
}

function hmToMinutes(hm: string): number {
  if (!/^\d{2}:\d{2}$/.test(hm)) return 9 * 60
  const h = Number(hm.slice(0, 2))
  const m = Number(hm.slice(3, 5))
  if (!Number.isInteger(h) || !Number.isInteger(m)) return 9 * 60
  return Math.min(1439, Math.max(0, h * 60 + m))
}

function minutesToHm(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  const h = Math.floor(wrapped / 60)
  const m = wrapped % 60
  return `${pad2(h)}:${pad2(m)}`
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
  startAngleDeg: number,
  sweepDeg: number,
): string {
  const clamped = Math.max(0.2, Math.min(359.2, sweepDeg))
  const start = polar(cx, cy, r, startAngleDeg)
  const end = polar(cx, cy, r, startAngleDeg + clamped)
  const largeArc = clamped > 180 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

function formatHmParts(hm: string, use12h: boolean): { main: string; meridiem: string | null } {
  const mins = hmToMinutes(hm)
  const h24 = Math.floor(mins / 60)
  const m = mins % 60
  if (!use12h) {
    return { main: `${pad2(h24)}:${pad2(m)}`, meridiem: null }
  }
  const meridiem = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return { main: `${h12}:${pad2(m)}`, meridiem }
}

function formatClockShort(date: Date, use12h: boolean): string {
  const h24 = date.getHours()
  const m = pad2(date.getMinutes())
  const s = pad2(date.getSeconds())
  if (!use12h) return `${pad2(h24)}:${m}:${s}`
  const meridiem = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return `${h12}:${m}:${s} ${meridiem}`
}

function formatCompactDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const totalMin = Math.floor(totalSec / 60)
  const days = Math.floor(totalMin / 1440)
  const hours = Math.floor((totalMin % 1440) / 60)
  const mins = totalMin % 60
  const secs = totalSec % 60
  if (days > 0) return `${days}d ${hours}h ${mins}m`
  if (hours > 0) return `${hours}h ${pad2(mins)}m`
  if (mins > 0) return `${mins}m ${pad2(secs)}s`
  return `${secs}s`
}

function computeDraftCountdownMs(targetHm: string, now: Date): number {
  const mins = hmToMinutes(targetHm)
  const targetH = Math.floor(mins / 60)
  const targetM = mins % 60
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    targetH,
    targetM,
    0,
    0,
  )
  if (candidate.getTime() <= now.getTime()) {
    candidate.setDate(candidate.getDate() + 1)
  }
  return Math.max(0, candidate.getTime() - now.getTime())
}

function triggerHaptic(duration = 4) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(duration)
    } catch {
      // ignore unsupported vibration
    }
  }
}

export function AlarmDialStage({
  now,
  alarms,
  draftTime,
  draftLabel,
  editingId,
  ringingAlarm,
  use12h,
  isFullscreen,
  dialSoundOn,
  copy,
  onDraftTimeChange,
  onQuickCommit,
  onSelectAlarm,
  onSnooze,
  onDismiss,
}: AlarmDialStageProps) {
  const uid = useId().replace(/:/g, '')
  const { theme, colorMode } = useTheme()
  const isEink = theme.id === 'eink'
  const isDark = colorMode === 'dark'
  const useGlow = !isEink && isDark

  const svgRef = useRef<SVGSVGElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [hasDraftTouched, setHasDraftTouched] = useState(false)

  const dragStateRef = useRef<{
    pointerId: number
    lastSnappedMin: number
    lastMoveTime: number
  } | null>(null)

  const nextAlarm = useMemo(() => {
    let best: DialAlarmMarker | null = null
    for (const a of alarms) {
      if (!a.enabled || a.nextMs === null) continue
      if (!best || (best.nextMs !== null && a.nextMs < best.nextMs)) {
        best = a
      }
    }
    return best
  }, [alarms])

  const enabledAlarms = useMemo(
    () => alarms.filter((a) => a.enabled),
    [alarms],
  )

  const showDraftMode = Boolean(
    !ringingAlarm && (isDragging || editingId || hasDraftTouched || !nextAlarm),
  )

  const activeTimeHm = ringingAlarm
    ? ringingAlarm.time
    : showDraftMode
      ? draftTime
      : nextAlarm
        ? nextAlarm.time
        : draftTime

  const activeMinutes = hmToMinutes(activeTimeHm)
  const nowMinutes = now
    ? now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
    : 12 * 60

  // Continuous unwrapped target angle so spring animation always takes the shortest arc
  const targetAngleRef = useRef<number>(hourToAngleDeg(activeMinutes))
  const rawAngle = hourToAngleDeg(activeMinutes)
  let delta = rawAngle - (((targetAngleRef.current % 360) + 360) % 360)
  if (delta > 180) delta -= 360
  if (delta < -180) delta += 360
  targetAngleRef.current += delta

  const animatedAngle = useSpringNumber(targetAngleRef.current, {
    stiffness: 340,
    damping: 30,
    immediate: isDragging,
  })

  const displayAlarmAngle = ((animatedAngle % 360) + 360) % 360
  const nowAngle = hourToAngleDeg(nowMinutes)

  // Clear draft mode once a new alarm is saved
  const prevAlarmsCountRef = useRef(alarms.length)
  useEffect(() => {
    if (alarms.length > prevAlarmsCountRef.current && !editingId) {
      setHasDraftTouched(false)
    }
    prevAlarmsCountRef.current = alarms.length
  }, [alarms.length, editingId])

  const pointerToMinutes = useCallback(
    (clientX: number, clientY: number, fineMode: boolean): number | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = clientX - cx
      const dy = clientY - cy
      if (Math.hypot(dx, dy) < rect.width * 0.14) {
        return null
      }
      const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360
      const rawMins = angleDegToMinutes(angleDeg)
      const step = fineMode ? 1 : 5
      return (Math.round(rawMins / step) * step) % 1440
    },
    [],
  )

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (ringingAlarm) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const mins = pointerToMinutes(e.clientX, e.clientY, e.shiftKey)
    if (mins === null) return

    e.preventDefault()
    unlockAudio()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }

    dragStateRef.current = {
      pointerId: e.pointerId,
      lastSnappedMin: mins,
      lastMoveTime: performance.now(),
    }
    setIsDragging(true)
    setHasDraftTouched(true)
    onDraftTimeChange(minutesToHm(mins))
    if (dialSoundOn) {
      playDialDetent(0.28, mins % 60 === 0, 1)
    }
    triggerHaptic(5)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const st = dragStateRef.current
    if (!st || st.pointerId !== e.pointerId) return
    const mins = pointerToMinutes(e.clientX, e.clientY, e.shiftKey)
    if (mins === null || mins === st.lastSnappedMin) return

    const t = performance.now()
    const dt = Math.max(8, t - st.lastMoveTime)
    const speed = Math.min(18, 120 / dt)
    st.lastSnappedMin = mins
    st.lastMoveTime = t

    onDraftTimeChange(minutesToHm(mins))
    if (dialSoundOn) {
      playDialDetent(0.24, mins % 60 === 0, speed)
    }
    triggerHaptic(3)
  }

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    const st = dragStateRef.current
    if (!st || st.pointerId !== e.pointerId) return
    dragStateRef.current = null
    setIsDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }

  const nudgeMinutes = (deltaMin: number) => {
    unlockAudio()
    const base = hmToMinutes(activeTimeHm)
    const next = ((base + deltaMin) % 1440 + 1440) % 1440
    setHasDraftTouched(true)
    onDraftTimeChange(minutesToHm(next))
    if (dialSoundOn) {
      playDialDetent(0.22, next % 60 === 0, 1)
    }
    triggerHaptic(3)
  }

  const handleDialKeyDown = (e: ReactKeyboardEvent<SVGSVGElement>) => {
    if (ringingAlarm) return
    const step = e.shiftKey ? 1 : 5
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      nudgeMinutes(step)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      nudgeMinutes(-step)
    } else if (e.key === 'Enter' && showDraftMode) {
      e.preventDefault()
      if (dialSoundOn) playMechanicalClick('press', 0.3)
      onQuickCommit()
      setHasDraftTouched(false)
    }
  }

  // Remaining sweep angle from NOW -> Active Alarm
  const rawSweep = (displayAlarmAngle - nowAngle + 360) % 360
  const waitSweep = rawSweep < 0.5 ? 0 : rawSweep

  // Luminous primary capsule highlight anchored at the target alarm
  const primaryCapsuleSpan = 24
  const primaryCapsuleStart = (displayAlarmAngle - primaryCapsuleSpan + 360) % 360

  // Subtle overnight band (22:00 -> 06:30)
  const nightStartAngle = hourToAngleDeg(22 * 60)
  const nightSweep = ((8.5 * 60) / 1440) * 360

  const nowOrb = polar(CX, CY, RING_R, nowAngle)
  const alarmHandle = polar(CX, CY, RING_R, displayAlarmAngle)

  const heroParts = formatHmParts(activeTimeHm, use12h)
  const nowShortHm = now
    ? formatHmParts(`${pad2(now.getHours())}:${pad2(now.getMinutes())}`, use12h)
    : null

  const activeCountdownMs = useMemo(() => {
    if (!now) return null
    if (ringingAlarm) return 0
    if (showDraftMode) return computeDraftCountdownMs(draftTime, now)
    return nextAlarm?.nextMs ?? null
  }, [now, ringingAlarm, showDraftMode, draftTime, nextAlarm])

  const nextAlarmShort = nextAlarm ? formatHmParts(nextAlarm.time, use12h) : null

  const heroEyebrow = ringingAlarm
    ? copy.ringingEyebrow
    : showDraftMode
      ? draftLabel.trim() || copy.draftEyebrow
      : nextAlarm
        ? nextAlarm.label
        : copy.idleEyebrow

  const windowLine =
    nowShortHm && !ringingAlarm
      ? `${nowShortHm.main}${nowShortHm.meridiem ? ` ${nowShortHm.meridiem}` : ''} – ${heroParts.main}${heroParts.meridiem ? ` ${heroParts.meridiem}` : ''}`
      : ringingAlarm
        ? ringingAlarm.label
        : ''

  const primaryGlowId = `pt-alarm-glow-${uid}`
  const secondaryGlowId = `pt-alarm-sec-glow-${uid}`
  const orbGlowId = `pt-alarm-orb-glow-${uid}`
  const waitGradId = `pt-alarm-wait-grad-${uid}`

  // 100% theme-integrated color tokens (adapts across nudge, eink, ukiyoe, doujin, ansi-bbs & light/dark)
  const primaryColor = ringingAlarm ? 'var(--pt-danger)' : 'var(--pt-accent)'
  const secondaryColor = isEink ? 'var(--pt-ink-soft)' : 'var(--pt-accent-2)'
  const ctaTimeLabel = `${heroParts.main}${heroParts.meridiem ? ` ${heroParts.meridiem}` : ''}`

  const dialSizeClass = isFullscreen
    ? 'h-[min(60vmin,470px)] w-[min(60vmin,470px)]'
    : 'h-[min(78vw,320px)] w-[min(78vw,320px)] sm:h-[352px] sm:w-[352px]'

  return (
    <div className="flex w-full flex-col items-center select-none">
      {/* Subtle drag hint (hidden in pure fullscreen, matching TimerDialStage) */}
      {!isFullscreen && (
        <p
          className={cn(
            'pt-mono mb-2 text-center text-xs text-[var(--pt-ink-muted)] transition-opacity duration-200',
            isDragging ? 'opacity-60' : 'opacity-95',
          )}
        >
          {copy.dragHint}
        </p>
      )}

      {/* 24-Hour Interactive Solar Ring */}
      <div className={cn('relative flex items-center justify-center', dialSizeClass)}>
        <svg
          ref={svgRef}
          viewBox="0 0 360 360"
          role="slider"
          tabIndex={0}
          aria-label={copy.dialAriaLabel}
          aria-valuemin={0}
          aria-valuemax={1439}
          aria-valuenow={activeMinutes}
          aria-valuetext={ctaTimeLabel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleDialKeyDown}
          className={cn(
            'h-full w-full touch-none overflow-visible rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--pt-surface)]',
            ringingAlarm ? 'cursor-default' : isDragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          <defs>
            {useGlow && (
              <>
                <filter id={primaryGlowId} x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="6.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id={secondaryGlowId} x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id={orbGlowId} x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </>
            )}
            <linearGradient id={waitGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={secondaryColor} stopOpacity={isDark ? '0.24' : '0.18'} />
              <stop offset="100%" stopColor={primaryColor} stopOpacity={isDark ? '0.46' : '0.32'} />
            </linearGradient>
          </defs>

          {/* Soft sonar ripples while ringing (consistent with TimerDialStage) */}
          {ringingAlarm && (
            <>
              <circle
                cx={CX}
                cy={CY}
                r={RING_R + 10}
                fill="none"
                stroke="var(--pt-danger)"
                strokeWidth="2.2"
                className="pt-dial-sonar"
              />
              <circle
                cx={CX}
                cy={CY}
                r={RING_R + 10}
                fill="none"
                stroke="var(--pt-danger)"
                strokeWidth="1.6"
                className="pt-dial-sonar-delayed"
              />
            </>
          )}

          {/* Base 24h circular track */}
          <circle
            cx={CX}
            cy={CY}
            r={RING_R}
            fill="none"
            stroke="var(--pt-surface-alt)"
            strokeWidth={RING_STROKE}
          />
          <circle
            cx={CX}
            cy={CY}
            r={RING_R + RING_STROKE / 2}
            fill="none"
            stroke="var(--pt-border-subtle)"
            strokeWidth="1"
          />
          <circle
            cx={CX}
            cy={CY}
            r={RING_R - RING_STROKE / 2}
            fill="none"
            stroke="var(--pt-border-subtle)"
            strokeWidth="1"
          />

          {/* Subtle overnight ambient arc (22:00 -> 06:30) */}
          <path
            d={describeArc(CX, CY, RING_R, nightStartAngle, nightSweep)}
            fill="none"
            stroke="var(--pt-border-strong)"
            strokeWidth={RING_STROKE - 1}
            strokeLinecap="round"
            opacity={isEink ? 0.22 : isDark ? 0.42 : 0.28}
          />

          {/* Remaining wait arc from NOW -> Active Alarm */}
          {now && waitSweep > 1.5 && (
            <path
              d={describeArc(CX, CY, RING_R, nowAngle, waitSweep)}
              fill="none"
              stroke={isEink ? 'var(--pt-border-strong)' : `url(#${waitGradId})`}
              strokeWidth={RING_STROKE - 3}
              strokeLinecap="round"
              opacity={isEink ? 0.42 : 0.95}
            />
          )}

          {/* 24-hour inner ticks */}
          {TICKS_24.map((tick) => {
            const p1 = polar(CX, CY, TICK_OUTER_R, tick.angleDeg)
            const p2 = polar(
              CX,
              CY,
              tick.isMajor ? TICK_MAJOR_INNER_R : TICK_MINOR_INNER_R,
              tick.angleDeg,
            )
            return (
              <line
                key={tick.hour}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={tick.isMajor ? 'var(--pt-ink-muted)' : 'var(--pt-border-strong)'}
                strokeWidth={tick.isMajor ? 1.5 : 1}
                strokeLinecap="round"
                opacity={tick.isMajor ? 0.72 : 0.45}
              />
            )
          })}

          {/* 24h solar labels: 12p top, 3p, 6p, 9p, 12a bottom, 3a, 6a, 9a */}
          {HOUR_LABELS.map((item) => {
            const pos = polar(CX, CY, LABEL_R, hourToAngleDeg(item.hour * 60))
            return (
              <text
                key={item.text}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--pt-ink-muted)"
                fontSize="11.5"
                fontWeight="600"
                style={{
                  fontFamily: 'var(--pt-font-mono)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {item.text}
              </text>
            )
          })}

          {/* Other enabled scheduled alarms as theme secondary accent capsule arcs */}
          {enabledAlarms.map((alarm) => {
            const isCurrentlyFocused = !showDraftMode && nextAlarm?.id === alarm.id
            if (isCurrentlyFocused || ringingAlarm?.id === alarm.id) return null
            const aAngle = hourToAngleDeg(hmToMinutes(alarm.time))
            const pinSpan = 15
            const pinStart = (aAngle - pinSpan / 2 + 360) % 360
            const pinLabel = formatHmParts(alarm.time, use12h)
            const timeStr = `${pinLabel.main}${pinLabel.meridiem ? ` ${pinLabel.meridiem}` : ''}`
            return (
              <g
                key={alarm.id}
                role="button"
                tabIndex={-1}
                aria-label={copy.alarmPinAria(timeStr, alarm.label)}
                onPointerDown={(ev) => {
                  ev.stopPropagation()
                  unlockAudio()
                  if (dialSoundOn) playMechanicalClick('switch', 0.25)
                  setHasDraftTouched(false)
                  onSelectAlarm(alarm.id)
                }}
                className="cursor-pointer"
              >
                <path
                  d={describeArc(CX, CY, RING_R, pinStart, pinSpan)}
                  fill="none"
                  stroke={secondaryColor}
                  strokeWidth={RING_STROKE}
                  strokeLinecap="round"
                  filter={useGlow ? `url(#${secondaryGlowId})` : undefined}
                  opacity={0.92}
                />
                <title>{`${timeStr} · ${alarm.label}`}</title>
              </g>
            )
          })}

          {/* Primary theme-accent capsule arc for the active / draft alarm */}
          <path
            d={describeArc(CX, CY, RING_R, primaryCapsuleStart, primaryCapsuleSpan)}
            fill="none"
            stroke={primaryColor}
            strokeWidth={RING_STROKE + (ringingAlarm ? 2 : 0)}
            strokeLinecap="round"
            filter={useGlow ? `url(#${primaryGlowId})` : undefined}
          />

          {/* Current time orb on the track */}
          {now && (
            <g filter={useGlow ? `url(#${orbGlowId})` : undefined}>
              <circle
                cx={nowOrb.x}
                cy={nowOrb.y}
                r={10.5}
                fill="var(--pt-border-strong)"
                opacity={isDark ? 0.72 : 0.35}
              />
              <circle
                cx={nowOrb.x}
                cy={nowOrb.y}
                r={6.8}
                fill={isDark ? 'var(--pt-ink)' : 'var(--pt-surface-elevated)'}
                stroke={isDark ? 'none' : 'var(--pt-ink)'}
                strokeWidth={isDark ? 0 : 2.2}
              />
            </g>
          )}

          {/* Draggable target alarm thumb indicator */}
          {!ringingAlarm && (
            <g>
              <circle
                cx={alarmHandle.x}
                cy={alarmHandle.y}
                r={isDragging ? 11.5 : 8.5}
                fill="var(--pt-surface-elevated)"
                stroke={primaryColor}
                strokeWidth={isDragging ? 3.5 : 2.8}
                style={{ transition: 'r 120ms ease' }}
              />
            </g>
          )}
        </svg>

        {/* Centered Focal Readout Overlay */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
          <div className="flex items-center gap-1.5">
            {ringingAlarm ? (
              <BellRing className="h-3.5 w-3.5 animate-bounce text-[var(--pt-danger)]" />
            ) : (
              <Bell className="h-3 w-3 text-[var(--pt-ink-muted)] opacity-75" />
            )}
            <span
              className={cn(
                'max-w-[155px] truncate text-[11px] font-bold uppercase tracking-[0.16em]',
                ringingAlarm ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-ink-muted)]',
              )}
            >
              {heroEyebrow}
            </span>
          </div>

          {/* Big rounded hero time + tactile ±1m nudge controls */}
          <div className="pointer-events-auto mt-1.5 flex items-center justify-center gap-1.5">
            {!ringingAlarm && (
              <button
                type="button"
                onClick={() => nudgeMinutes(-1)}
                aria-label={copy.nudgeMinusAria}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-90"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="flex items-baseline justify-center gap-1">
              <span
                className={cn(
                  'font-extrabold leading-none tabular-nums tracking-tight',
                  ringingAlarm ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-ink)]',
                )}
                style={{
                  fontSize: isFullscreen
                    ? 'clamp(3.1rem, 8vw, 4.4rem)'
                    : 'clamp(2.45rem, 8vw, 3.25rem)',
                  fontFamily: 'var(--pt-font-display, var(--pt-font-sans))',
                }}
              >
                {heroParts.main}
              </span>
              {heroParts.meridiem && (
                <span className="text-xs font-bold tracking-wider text-[var(--pt-ink-muted)]">
                  {heroParts.meridiem}
                </span>
              )}
            </div>
            {!ringingAlarm && (
              <button
                type="button"
                onClick={() => nudgeMinutes(1)}
                aria-label={copy.nudgePlusAria}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-90"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Theme-accent range / label line */}
          {windowLine && (
            <div
              className={cn(
                'mt-1.5 max-w-[180px] truncate text-xs font-semibold tabular-nums sm:text-[13px]',
                ringingAlarm ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-accent)]',
              )}
            >
              {windowLine}
            </div>
          )}

          {/* Soft countdown line */}
          {!ringingAlarm && activeCountdownMs !== null && (
            <div className="mt-1 text-xs font-medium tabular-nums text-[var(--pt-ink-muted)]">
              {copy.countdownPrefix(formatCompactDuration(activeCountdownMs))}
            </div>
          )}
        </div>
      </div>

      {/* Contextual Action Bar right under the dial: Ringing controls OR Quick Set CTA */}
      {ringingAlarm ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <ToolButton variant="secondary" size="sm" onClick={() => onSnooze(5)}>
            {copy.snooze5}
          </ToolButton>
          <ToolButton variant="secondary" size="sm" onClick={() => onSnooze(10)}>
            {copy.snooze10}
          </ToolButton>
          <ToolButton variant="primary" size="sm" onClick={onDismiss}>
            {copy.dismiss}
            {ringingAlarm.queueCount > 1 ? ` (+${ringingAlarm.queueCount - 1})` : ''}
          </ToolButton>
        </div>
      ) : showDraftMode ? (
        <div className="mt-3 flex justify-center">
          <ToolButton
            variant="primary"
            size="sm"
            onClick={() => {
              unlockAudio()
              if (dialSoundOn) playMechanicalClick('press', 0.3)
              onQuickCommit()
              setHasDraftTouched(false)
            }}
          >
            {editingId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>
              {editingId ? copy.saveAlarmCta(ctaTimeLabel) : copy.setAlarmCta(ctaTimeLabel)}
            </span>
          </ToolButton>
        </div>
      ) : null}

      {/* Bottom 3 Theme-Integrated Metric Cards */}
      <div
        className={cn(
          'grid w-full max-w-md grid-cols-3 gap-2.5 sm:gap-3',
          isFullscreen ? 'mt-6' : 'mt-5',
        )}
      >
        <div className="rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-3 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--pt-ink-muted)]">
            {copy.cardNow}
          </div>
          <div className="pt-mono mt-1 text-sm font-bold tabular-nums text-[var(--pt-ink)] sm:text-base">
            {now ? formatClockShort(now, use12h) : '--:--:--'}
          </div>
        </div>

        <div className="rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-3 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--pt-ink-muted)]">
            {copy.cardNext}
          </div>
          <div
            className={cn(
              'pt-mono mt-1 text-sm font-bold tabular-nums sm:text-base',
              nextAlarmShort ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]',
            )}
          >
            {nextAlarmShort
              ? `${nextAlarmShort.main}${nextAlarmShort.meridiem ? ` ${nextAlarmShort.meridiem}` : ''}`
              : copy.cardNone}
          </div>
        </div>

        <div className="rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-3 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--pt-ink-muted)]">
            {copy.cardLeft}
          </div>
          <div
            className={cn(
              'pt-mono mt-1 text-sm font-bold tabular-nums sm:text-base',
              nextAlarm && nextAlarm.nextMs !== null
                ? isEink
                  ? 'text-[var(--pt-ink)]'
                  : 'text-[var(--pt-accent-2)]'
                : 'text-[var(--pt-ink-muted)]',
            )}
          >
            {nextAlarm && nextAlarm.nextMs !== null
              ? formatCompactDuration(nextAlarm.nextMs)
              : copy.cardNone}
          </div>
        </div>
      </div>
    </div>
  )
}
