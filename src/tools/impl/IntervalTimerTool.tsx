import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { playCue } from '#/tools/time/soundEngine'
import { formatDurationMs, isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

type SegmentKind = 'warmup' | 'work' | 'rest' | 'setRest'

interface IntervalSegment {
  kind: SegmentKind
  durationSec: number
  round: number
  set: number
}

interface IntervalPreset {
  id: string
  warmupSec: number
  workSec: number
  restSec: number
  rounds: number
  sets: number
  setRestSec: number
}

const PRESETS: readonly IntervalPreset[] = [
  { id: 'tabata', warmupSec: 10, workSec: 20, restSec: 10, rounds: 8, sets: 1, setRestSec: 0 },
  { id: 'hiit', warmupSec: 10, workSec: 40, restSec: 20, rounds: 10, sets: 1, setRestSec: 0 },
  { id: 'emom', warmupSec: 5, workSec: 60, restSec: 0, rounds: 10, sets: 1, setRestSec: 0 },
  { id: 'stretch', warmupSec: 5, workSec: 30, restSec: 10, rounds: 8, sets: 1, setRestSec: 0 },
  { id: 'breathing', warmupSec: 0, workSec: 4, restSec: 4, rounds: 12, sets: 1, setRestSec: 0 },
  { id: 'circuit', warmupSec: 15, workSec: 45, restSec: 15, rounds: 4, sets: 3, setRestSec: 60 },
]

function clampInt(raw: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(raw.trim(), 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(min, Math.min(max, parsed))
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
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
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, r, startAngle)
  const end = polarToCartesian(cx, cy, r, endAngle)
  const largeArc = endAngle - startAngle > 180 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

const DIAL_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angle = idx * 6
  const isMajor = idx % 5 === 0
  const inner = polarToCartesian(180, 180, isMajor ? 116 : 120, angle)
  const outer = polarToCartesian(180, 180, 125, angle)
  return { idx, isMajor, x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y }
})

const INNER_RING_R = 138
const INNER_RING_C = 2 * Math.PI * INNER_RING_R
const OUTER_HALO_R = 162

function segmentColor(kind: SegmentKind | 'done'): string {
  if (kind === 'work') return 'var(--pt-accent)'
  if (kind === 'done') return 'var(--pt-success)'
  if (kind === 'warmup') return 'var(--pt-accent-2)'
  return 'var(--pt-ink-soft)'
}

function buildSegments(cfg: {
  warmupSec: number
  workSec: number
  restSec: number
  rounds: number
  sets: number
  setRestSec: number
}): IntervalSegment[] {
  const warmupSec = Math.max(0, Math.floor(Number.isFinite(cfg.warmupSec) ? cfg.warmupSec : 0))
  const workSec = Math.max(1, Math.floor(Number.isFinite(cfg.workSec) ? cfg.workSec : 1))
  const restSec = Math.max(0, Math.floor(Number.isFinite(cfg.restSec) ? cfg.restSec : 0))
  const rounds = Math.max(1, Math.floor(Number.isFinite(cfg.rounds) ? cfg.rounds : 1))
  const sets = Math.max(1, Math.floor(Number.isFinite(cfg.sets) ? cfg.sets : 1))
  const setRestSec = Math.max(0, Math.floor(Number.isFinite(cfg.setRestSec) ? cfg.setRestSec : 0))
  const list: IntervalSegment[] = []
  if (warmupSec > 0) {
    list.push({ kind: 'warmup', durationSec: warmupSec, round: 0, set: 1 })
  }
  for (let s = 1; s <= sets; s++) {
    for (let r = 1; r <= rounds; r++) {
      if (workSec > 0) {
        list.push({ kind: 'work', durationSec: workSec, round: r, set: s })
      }
      const isLastRoundOfSet = r === rounds
      if (restSec > 0 && !isLastRoundOfSet) {
        list.push({ kind: 'rest', durationSec: restSec, round: r, set: s })
      }
    }
    if (s < sets && setRestSec > 0) {
      list.push({ kind: 'setRest', durationSec: setRestSec, round: rounds, set: s })
    }
  }
  return list
}

const COPY: Record<
  LocaleId,
  {
    configTitle: string
    customBtn: string
    settingsBtn: string
    presetNames: Record<string, string>
    phases: Record<SegmentKind | 'done', string>
    start: string
    pause: string
    resume: string
    reset: string
    skip: string
    fullscreen: string
    exitFullscreen: string
    soundOn: string
    soundOff: string
    warmupSec: string
    workSec: string
    restSec: string
    rounds: string
    sets: string
    setRestSec: string
    countdownBeeps: string
    statRound: string
    statSet: string
    statTotalLeft: string
    nextUpLabel: string
    finishedMsg: string
    shortcutsHint: string
  }
> = {
  en: {
    configTitle: 'Custom Intervals & Audio',
    customBtn: 'Custom',
    settingsBtn: 'Intervals & Audio',
    presetNames: {
      tabata: 'Tabata 20/10',
      hiit: 'HIIT 40/20',
      emom: 'EMOM 60s',
      stretch: 'Stretch 30/10',
      breathing: 'Box 4/4',
      circuit: '3-Set Circuit',
    },
    phases: {
      warmup: 'Warmup',
      work: 'Work',
      rest: 'Rest',
      setRest: 'Set Recovery',
      done: 'Complete',
    },
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    skip: 'Skip Step',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    soundOn: 'Cues On',
    soundOff: 'Muted',
    warmupSec: 'Warmup (s)',
    workSec: 'Work (s)',
    restSec: 'Rest (s)',
    rounds: 'Rounds / Set',
    sets: 'Sets',
    setRestSec: 'Between Sets (s)',
    countdownBeeps: 'Play 3-2-1 countdown beeps before phase changes',
    statRound: 'Round',
    statSet: 'Set',
    statTotalLeft: 'Left',
    nextUpLabel: 'Next:',
    finishedMsg: 'All intervals completed!',
    shortcutsHint: 'Shortcuts: Space = Start/Pause · R = Reset · F = Fullscreen',
  },
  'zh-CN': {
    configTitle: '自定义间歇与提示音',
    customBtn: '自定义',
    settingsBtn: '间歇参数与音效',
    presetNames: {
      tabata: 'Tabata 20/10',
      hiit: 'HIIT 40/20',
      emom: 'EMOM 60s',
      stretch: '拉伸 30/10',
      breathing: '呼吸 4/4',
      circuit: '三组循环',
    },
    phases: {
      warmup: '热身准备',
      work: '训练发力',
      rest: '间歇休息',
      setRest: '组间恢复',
      done: '训练完成',
    },
    start: '开始训练',
    pause: '暂停',
    resume: '继续',
    reset: '重置',
    skip: '跳过本段',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    soundOn: '音效开',
    soundOff: '已静音',
    warmupSec: '热身（秒）',
    workSec: '训练（秒）',
    restSec: '休息（秒）',
    rounds: '每组轮次',
    sets: '总组数',
    setRestSec: '组间休息（秒）',
    countdownBeeps: '阶段切换前 3-2-1 倒数滴声提示',
    statRound: '轮次',
    statSet: '组数',
    statTotalLeft: '剩余',
    nextUpLabel: '下一段：',
    finishedMsg: '所有间歇阶段已全部完成！',
    shortcutsHint: '快捷键：空格 = 开始/暂停 · R = 重置 · F = 全屏',
  },
  ja: {
    configTitle: 'カスタム間隔とサウンド',
    customBtn: 'カスタム',
    settingsBtn: '間隔とサウンド設定',
    presetNames: {
      tabata: 'タバタ 20/10',
      hiit: 'HIIT 40/20',
      emom: 'EMOM 60s',
      stretch: 'ストレッチ 30/10',
      breathing: '呼吸 4/4',
      circuit: '3セット',
    },
    phases: {
      warmup: 'ウォームアップ',
      work: 'ワーク',
      rest: 'レスト',
      setRest: 'セット休憩',
      done: '完了',
    },
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    reset: 'リセット',
    skip: 'スキップ',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    soundOn: '音声オン',
    soundOff: 'ミュート',
    warmupSec: 'ウォームアップ (秒)',
    workSec: 'ワーク (秒)',
    restSec: 'レスト (秒)',
    rounds: 'ラウンド数',
    sets: 'セット数',
    setRestSec: 'セット間休憩 (秒)',
    countdownBeeps: '切替前の 3-2-1 カウントダウン音を鳴らす',
    statRound: 'ラウンド',
    statSet: 'セット',
    statTotalLeft: '残り',
    nextUpLabel: '次：',
    finishedMsg: 'すべてのインターバルが完了しました！',
    shortcutsHint: 'ショートカット：Space = 開始/停止 · R = リセット · F = 全画面',
  },
}

export function IntervalTimerTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const lastBeepSecRef = useRef<number | null>(null)

  const [warmupSec, setWarmupSec] = useState(10)
  const [workSec, setWorkSec] = useState(20)
  const [restSec, setRestSec] = useState(10)
  const [rounds, setRounds] = useState(8)
  const [sets, setSets] = useState(1)
  const [betweenSetsSec, setBetweenSetsSec] = useState(0)

  const [warmupDraft, setWarmupDraft] = useState('10')
  const [workDraft, setWorkDraft] = useState('20')
  const [restDraft, setRestDraft] = useState('10')
  const [roundsDraft, setRoundsDraft] = useState('8')
  const [setsDraft, setSetsDraft] = useState('1')
  const [betweenSetsDraft, setBetweenSetsDraft] = useState('0')

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [muted, setMuted] = useState(false)
  const [countdownBeeps, setCountdownBeeps] = useState(true)

  const segments = useMemo(
    () =>
      buildSegments({
        warmupSec,
        workSec,
        restSec,
        rounds,
        sets,
        setRestSec: betweenSetsSec,
      }),
    [warmupSec, workSec, restSec, rounds, sets, betweenSetsSec],
  )

  const totalWorkoutSec = useMemo(
    () => segments.reduce((acc, s) => acc + s.durationSec, 0),
    [segments],
  )

  const [stepIdx, setStepIdx] = useState(0)
  const [remainingMs, setRemainingMs] = useState(10 * 1000)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [endAt, setEndAt] = useState<number | null>(null)

  const fullscreen = useFullscreenStage(stageRef)
  useWakeLock(running || fullscreen.isFullscreen)

  const currentSeg = segments[stepIdx] ?? null
  const nextSeg = segments[stepIdx + 1] ?? null

  const resetWorkout = useCallback(
    (customSegs?: IntervalSegment[]) => {
      const list = customSegs ?? segments
      setRunning(false)
      setFinished(false)
      setStepIdx(0)
      setEndAt(null)
      lastBeepSecRef.current = null
      setRemainingMs((list[0]?.durationSec ?? 0) * 1000)
    },
    [segments],
  )

  const applyPreset = (p: IntervalPreset) => {
    setWarmupSec(p.warmupSec)
    setWorkSec(p.workSec)
    setRestSec(p.restSec)
    setRounds(p.rounds)
    setSets(p.sets)
    setBetweenSetsSec(p.setRestSec)
    setWarmupDraft(String(p.warmupSec))
    setWorkDraft(String(p.workSec))
    setRestDraft(String(p.restSec))
    setRoundsDraft(String(p.rounds))
    setSetsDraft(String(p.sets))
    setBetweenSetsDraft(String(p.setRestSec))
    const nextSegs = buildSegments(p)
    resetWorkout(nextSegs)
  }

  const updateParam = (
    patch: Partial<{
      warmupSec: number
      workSec: number
      restSec: number
      rounds: number
      sets: number
      setRestSec: number
    }>,
  ) => {
    const nextCfg = {
      warmupSec: patch.warmupSec ?? warmupSec,
      workSec: patch.workSec ?? workSec,
      restSec: patch.restSec ?? restSec,
      rounds: patch.rounds ?? rounds,
      sets: patch.sets ?? sets,
      setRestSec: patch.setRestSec ?? betweenSetsSec,
    }
    setWarmupSec(nextCfg.warmupSec)
    setWorkSec(nextCfg.workSec)
    setRestSec(nextCfg.restSec)
    setRounds(nextCfg.rounds)
    setSets(nextCfg.sets)
    setBetweenSetsSec(nextCfg.setRestSec)
    resetWorkout(buildSegments(nextCfg))
  }

  const toggleRun = useCallback(() => {
    if (segments.length === 0) return
    if (finished) {
      const firstMs = segments[0].durationSec * 1000
      setStepIdx(0)
      setFinished(false)
      setRemainingMs(firstMs)
      setRunning(true)
      setEndAt(Date.now() + firstMs)
      lastBeepSecRef.current = null
      if (!muted) playCue('go', 0.7)
      return
    }
    if (running) {
      const rem = endAt ? Math.max(0, endAt - Date.now()) : remainingMs
      setRemainingMs(rem)
      setRunning(false)
      setEndAt(null)
    } else {
      const startFrom =
        remainingMs > 0 ? remainingMs : (currentSeg?.durationSec ?? 0) * 1000
      setRemainingMs(startFrom)
      setRunning(true)
      setEndAt(Date.now() + startFrom)
    }
  }, [segments, finished, running, endAt, remainingMs, currentSeg, muted])

  const advanceStep = useCallback(
    (autoContinue: boolean) => {
      const nextIndex = stepIdx + 1
      lastBeepSecRef.current = null
      if (nextIndex >= segments.length) {
        setRunning(false)
        setFinished(true)
        setRemainingMs(0)
        setEndAt(null)
        if (!muted) playCue('done', 0.75)
        return
      }
      const nextItem = segments[nextIndex]
      const nextMs = nextItem.durationSec * 1000
      setStepIdx(nextIndex)
      setRemainingMs(nextMs)
      if (!muted) {
        playCue(nextItem.kind === 'work' ? 'go' : 'rest', 0.7)
      }
      if (autoContinue) {
        setRunning(true)
        setEndAt(Date.now() + nextMs)
      } else {
        setRunning(false)
        setEndAt(null)
      }
    },
    [stepIdx, segments, muted],
  )

  useEffect(() => {
    if (!running || endAt === null) return
    const id = window.setInterval(() => {
      const rem = Math.max(0, endAt - Date.now())
      setRemainingMs(rem)

      if (countdownBeeps && !muted && rem > 0 && rem <= 3000) {
        const secCeil = Math.ceil(rem / 1000)
        if (lastBeepSecRef.current !== secCeil) {
          lastBeepSecRef.current = secCeil
          playCue('tick', 0.65)
        }
      }

      if (rem === 0) {
        advanceStep(true)
      }
    }, 80)
    return () => window.clearInterval(id)
  }, [running, endAt, countdownBeeps, muted, advanceStep])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggleRun()
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        resetWorkout()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleRun, resetWorkout, fullscreen])

  const remainingTotalMs = useMemo(() => {
    if (finished) return 0
    let sum = remainingMs
    for (let i = stepIdx + 1; i < segments.length; i++) {
      sum += segments[i].durationSec * 1000
    }
    return sum
  }, [finished, remainingMs, stepIdx, segments])

  const stepProgressPct =
    currentSeg && currentSeg.durationSec > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((currentSeg.durationSec * 1000 - remainingMs) /
              (currentSeg.durationSec * 1000)) *
              100,
          ),
        )
      : finished
        ? 100
        : 0

  const phaseKey: SegmentKind | 'done' = finished
    ? 'done'
    : (currentSeg?.kind ?? 'work')

  const phaseTone =
    phaseKey === 'work'
      ? 'accent'
      : phaseKey === 'done'
        ? 'success'
        : phaseKey === 'warmup'
          ? 'accent2'
          : 'neutral'

  const activeColor = segmentColor(phaseKey)

  const outerArcs = useMemo(() => {
    if (segments.length <= 1 || segments.length > 48 || totalWorkoutSec <= 0) {
      return null
    }
    const gapDeg = segments.length > 24 ? 1.8 : 2.6
    const usableDeg = Math.max(180, 360 - segments.length * gapDeg)
    let cursor = 0
    return segments.map((seg, idx) => {
      const span = Math.max(1.2, (seg.durationSec / totalWorkoutSec) * usableDeg)
      const start = cursor + gapDeg / 2
      const end = start + span
      cursor += span + gapDeg
      return {
        idx,
        kind: seg.kind,
        d: describeArc(180, 180, OUTER_HALO_R, start, Math.min(start + 359.2, end)),
      }
    })
  }, [segments, totalWorkoutSec])

  const totalProgressRatio =
    totalWorkoutSec > 0
      ? Math.min(
          1,
          Math.max(
            0,
            (totalWorkoutSec * 1000 - remainingTotalMs) / (totalWorkoutSec * 1000),
          ),
        )
      : 0

  const transportControls = (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <ToolButton
        variant="primary"
        onClick={toggleRun}
        className="min-w-[124px]"
      >
        {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        <span>
          {running ? copy.pause : !finished && stepIdx > 0 ? copy.resume : copy.start}
        </span>
      </ToolButton>
      <ToolButton variant="secondary" onClick={() => resetWorkout()}>
        <RotateCcw className="h-3.5 w-3.5" />
        <span>{copy.reset}</span>
      </ToolButton>
      <ToolButton
        variant="ghost"
        disabled={finished}
        onClick={() => advanceStep(running)}
      >
        <SkipForward className="h-3.5 w-3.5" />
        <span>{copy.skip}</span>
      </ToolButton>
    </div>
  )

  const hiitRingStage = (
    <div
      className={cn(
        'relative flex items-center justify-center select-none',
        fullscreen.isFullscreen
          ? 'h-[min(66vmin,540px)] w-[min(66vmin,540px)]'
          : 'aspect-square w-full max-w-[330px] sm:max-w-[380px] lg:max-w-[clamp(270px,calc(100svh-23rem),460px)]',
      )}
    >
      <svg
        viewBox="0 0 360 360"
        className="h-full w-full overflow-visible"
        aria-hidden="true"
      >
        {/* Outer Segmented Workout Timeline Halo */}
        {outerArcs ? (
          outerArcs.map((arc) => {
            const isPast = finished || arc.idx < stepIdx
            const isCurrent = !finished && arc.idx === stepIdx
            return (
              <path
                key={arc.idx}
                d={arc.d}
                fill="none"
                stroke={isPast || isCurrent ? segmentColor(arc.kind) : 'var(--pt-border)'}
                strokeWidth={isCurrent ? 7.5 : 5}
                strokeLinecap="round"
                opacity={isCurrent ? 1 : isPast ? 0.72 : 0.35}
                className="transition-all duration-200"
              />
            )
          })
        ) : (
          <>
            <circle
              cx={180}
              cy={180}
              r={OUTER_HALO_R}
              fill="none"
              stroke="var(--pt-border)"
              strokeWidth={5}
              opacity={0.35}
            />
            <circle
              cx={180}
              cy={180}
              r={OUTER_HALO_R}
              fill="none"
              stroke={activeColor}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * OUTER_HALO_R}
              strokeDashoffset={2 * Math.PI * OUTER_HALO_R * (1 - totalProgressRatio)}
              transform="rotate(-90 180 180)"
            />
          </>
        )}

        {/* Inner Precision Step Track & 60 Dial Ticks */}
        <circle
          cx={180}
          cy={180}
          r={INNER_RING_R}
          fill="var(--pt-surface-alt)"
          fillOpacity={0.45}
          stroke="var(--pt-border-subtle)"
          strokeWidth={10}
        />

        {DIAL_TICKS.map((t) => (
          <line
            key={t.idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke="var(--pt-border-strong)"
            strokeWidth={t.isMajor ? 1.6 : 1}
            opacity={t.isMajor ? 0.6 : 0.28}
          />
        ))}

        <circle
          cx={180}
          cy={180}
          r={INNER_RING_R}
          fill="none"
          stroke={activeColor}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={INNER_RING_C}
          strokeDashoffset={INNER_RING_C * (1 - stepProgressPct / 100)}
          transform="rotate(-90 180 180)"
          className="transition-[stroke-dashoffset] duration-100"
        />
      </svg>

      {/* Center Clickable Phase + Countdown Readout */}
      <button
        type="button"
        onClick={toggleRun}
        aria-label={running ? copy.pause : copy.start}
        className="absolute inset-[18%] flex cursor-pointer flex-col items-center justify-center rounded-full px-4 text-center transition-transform active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
      >
        <span
          className={cn(
            'pt-mono text-xs font-bold uppercase tracking-[0.18em] sm:text-[13px]',
            phaseKey === 'work'
              ? 'text-[var(--pt-accent)]'
              : phaseKey === 'done'
                ? 'text-[var(--pt-success)]'
                : 'text-[var(--pt-accent-2)]',
          )}
        >
          {copy.phases[phaseKey]}
        </span>

        <span
          className={cn(
            'pt-mono mt-1.5 font-bold leading-none tabular-nums tracking-tight text-[var(--pt-ink)]',
            fullscreen.isFullscreen
              ? 'text-[clamp(3.2rem,10vmin,5.4rem)]'
              : 'text-[clamp(2.4rem,6.5vw,3.8rem)]',
          )}
        >
          {formatDurationMs(Math.ceil(remainingMs / 1000) * 1000)}
        </span>

        <span className="mt-2.5 max-w-[85%] truncate rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
          {finished
            ? copy.finishedMsg
            : nextSeg
              ? `${copy.nextUpLabel} ${copy.phases[nextSeg.kind]} ${nextSeg.durationSec}s`
              : `${copy.statRound} ${currentSeg?.round ?? 0}/${rounds}`}
        </span>
      </button>
    </div>
  )

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-11rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            <div className="flex w-full flex-col items-center justify-center gap-5">
              <div className="flex flex-wrap items-center justify-center gap-2 pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-muted)]">
                <ToolBadge tone={phaseTone}>{copy.phases[phaseKey]}</ToolBadge>
                <span>
                  {copy.statRound} {currentSeg?.round || 0}/{rounds}
                </span>
                {sets > 1 && (
                  <span>
                    · {copy.statSet} {currentSeg?.set || 1}/{sets}
                  </span>
                )}
                <span>
                  · {copy.statTotalLeft}{' '}
                  {formatDurationMs(Math.ceil(remainingTotalMs / 1000) * 1000)}
                </span>
              </div>

              {hiitRingStage}
              {transportControls}
            </div>

            <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3">
              <div className="pt-panel flex items-center gap-1.5 px-2.5 py-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setMuted((m) => !m)}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{muted ? copy.soundOff : copy.soundOn}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{copy.exitFullscreen}</span>
                </ToolButton>
              </div>
            </div>
          </>
        ) : (
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone={phaseTone}>{copy.phases[phaseKey]}</ToolBadge>
                <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                  {copy.statRound} {currentSeg?.round || 0}/{rounds}
                  {sets > 1 ? ` · ${copy.statSet} ${currentSeg?.set || 1}/${sets}` : ''}
                </span>
                <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] sm:inline">
                  · {copy.statTotalLeft}{' '}
                  {formatDurationMs(Math.ceil(remainingTotalMs / 1000) * 1000)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? copy.soundOff : copy.soundOn}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </ToolButton>
                <ToolButton
                  variant={settingsOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-expanded={settingsOpen}
                  aria-label={copy.settingsBtn}
                  title={copy.settingsBtn}
                  onClick={() => setSettingsOpen((o) => !o)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Progressive Custom Intervals & Audio Tray (toggled by ⚙ or Custom pill) */}
            {settingsOpen && (
              <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.configTitle}
                  </span>
                  <button
                    type="button"
                    aria-label={copy.settingsBtn}
                    onClick={() => setSettingsOpen(false)}
                    className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  <ToolField label={copy.warmupSec}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={300}
                      value={warmupDraft}
                      onChange={(e) => setWarmupDraft(e.target.value)}
                      onBlur={() => {
                        const v = clampInt(warmupDraft, 0, 300, warmupSec)
                        setWarmupDraft(String(v))
                        if (v !== warmupSec) updateParam({ warmupSec: v })
                      }}
                    />
                  </ToolField>
                  <ToolField label={copy.workSec}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={3600}
                      value={workDraft}
                      onChange={(e) => setWorkDraft(e.target.value)}
                      onBlur={() => {
                        const v = clampInt(workDraft, 1, 3600, workSec)
                        setWorkDraft(String(v))
                        if (v !== workSec) updateParam({ workSec: v })
                      }}
                    />
                  </ToolField>
                  <ToolField label={copy.restSec}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={1800}
                      value={restDraft}
                      onChange={(e) => setRestDraft(e.target.value)}
                      onBlur={() => {
                        const v = clampInt(restDraft, 0, 1800, restSec)
                        setRestDraft(String(v))
                        if (v !== restSec) updateParam({ restSec: v })
                      }}
                    />
                  </ToolField>
                  <ToolField label={copy.rounds}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={99}
                      value={roundsDraft}
                      onChange={(e) => setRoundsDraft(e.target.value)}
                      onBlur={() => {
                        const v = clampInt(roundsDraft, 1, 99, rounds)
                        setRoundsDraft(String(v))
                        if (v !== rounds) updateParam({ rounds: v })
                      }}
                    />
                  </ToolField>
                  <ToolField label={copy.sets}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={20}
                      value={setsDraft}
                      onChange={(e) => setSetsDraft(e.target.value)}
                      onBlur={() => {
                        const v = clampInt(setsDraft, 1, 20, sets)
                        setSetsDraft(String(v))
                        if (v !== sets) updateParam({ sets: v })
                      }}
                    />
                  </ToolField>
                  <ToolField label={copy.setRestSec}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={600}
                      value={betweenSetsDraft}
                      onChange={(e) => setBetweenSetsDraft(e.target.value)}
                      onBlur={() => {
                        const v = clampInt(betweenSetsDraft, 0, 600, betweenSetsSec)
                        setBetweenSetsDraft(String(v))
                        if (v !== betweenSetsSec) updateParam({ setRestSec: v })
                      }}
                    />
                  </ToolField>
                </div>

                <div className="border-t border-[var(--pt-border-subtle)] pt-2.5">
                  <ToolToggle
                    checked={countdownBeeps}
                    onChange={setCountdownBeeps}
                    label={copy.countdownBeeps}
                  />
                </div>
              </div>
            )}

            {/* Single-Focus Centered HIIT Chrono Ring Centerpiece */}
            <div className="flex flex-col items-center py-1 lg:my-auto">
              {hiitRingStage}

              {/* Primary Transport Controls */}
              <div className="mt-4">{transportControls}</div>

              {/* Single-Row Built-in Routine Presets */}
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                {PRESETS.map((p) => {
                  const active =
                    warmupSec === p.warmupSec &&
                    workSec === p.workSec &&
                    restSec === p.restSec &&
                    rounds === p.rounds &&
                    sets === p.sets &&
                    betweenSetsSec === p.setRestSec
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPreset(p)}
                      className={cn(
                        'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold tabular-nums transition-all active:scale-95',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.presetNames[p.id]}
                    </button>
                  )
                })}
                <button
                  type="button"
                  aria-expanded={settingsOpen}
                  onClick={() => setSettingsOpen((o) => !o)}
                  className={cn(
                    'cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all',
                    settingsOpen
                      ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                      : 'border-dashed border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.customBtn}
                </button>
              </div>
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Shortcuts Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutsHint}
      </p>
    </div>
  )
}
