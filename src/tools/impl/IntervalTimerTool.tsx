import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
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

function clampInt(raw: string, min: number, max: number): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return min
  return Math.max(min, Math.min(max, Math.floor(n)))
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
    stageEyebrow: string
    stageTitle: string
    configEyebrow: string
    configTitle: string
    presetsLabel: string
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
    statTotalTime: string
    nextUpLabel: string
    finishedMsg: string
    shortcutsHint: string
  }
> = {
  en: {
    stageEyebrow: 'Interval Engine',
    stageTitle: 'HIIT & Tabata Timer',
    configEyebrow: 'Routine Builder',
    configTitle: 'Presets & Intervals',
    presetsLabel: 'Built-in Routines',
    presetNames: {
      tabata: 'Tabata (20/10 × 8)',
      hiit: 'HIIT (40/20 × 10)',
      emom: 'EMOM (60s × 10)',
      stretch: 'Stretch (30/10 × 8)',
      breathing: 'Box Breathing (4/4 × 12)',
      circuit: '3-Set Circuit',
    },
    phases: {
      warmup: 'Warmup',
      work: 'Work',
      rest: 'Rest',
      setRest: 'Set Recovery',
      done: 'Workout Complete!',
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
    setRestSec: 'Rest Between Sets (s)',
    countdownBeeps: 'Play 3-2-1 countdown beeps before phase changes',
    statRound: 'Round',
    statSet: 'Set',
    statTotalLeft: 'Remaining Total',
    statTotalTime: 'Total Workout',
    nextUpLabel: 'Next up:',
    finishedMsg: 'All intervals completed!',
    shortcutsHint: 'Shortcuts: Space = Start/Pause · R = Reset · F = Fullscreen',
  },
  'zh-CN': {
    stageEyebrow: '间歇引擎',
    stageTitle: 'HIIT / Tabata 间歇计时器',
    configEyebrow: '训练编排',
    configTitle: '预设模板与间歇参数',
    presetsLabel: '常用模板',
    presetNames: {
      tabata: 'Tabata（20秒/10秒 × 8）',
      hiit: 'HIIT 燃脂（40秒/20秒 × 10）',
      emom: 'EMOM 每分钟（60秒 × 10）',
      stretch: '拉伸放松（30秒/10秒 × 8）',
      breathing: '节律呼吸（4秒/4秒 × 12）',
      circuit: '三组循环训练',
    },
    phases: {
      warmup: '热身准备',
      work: '训练 / 发力',
      rest: '间歇休息',
      setRest: '组间恢复',
      done: '全部训练完成！',
    },
    start: '开始训练',
    pause: '暂停',
    resume: '继续',
    reset: '重置',
    skip: '跳过本段',
    fullscreen: '全屏模式',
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
    statRound: '当前轮次',
    statSet: '当前组数',
    statTotalLeft: '剩余总时长',
    statTotalTime: '总计划时长',
    nextUpLabel: '下一阶段：',
    finishedMsg: '所有间歇阶段已全部完成！',
    shortcutsHint: '快捷键：空格 = 开始/暂停 · R = 重置 · F = 全屏',
  },
  ja: {
    stageEyebrow: 'インターバルエンジン',
    stageTitle: 'HIIT・タバタタイマー',
    configEyebrow: 'メニュー設定',
    configTitle: 'プリセットと間隔設定',
    presetsLabel: 'プリセット',
    presetNames: {
      tabata: 'タバタ (20/10秒 × 8)',
      hiit: 'HIIT (40/20秒 × 10)',
      emom: 'EMOM (60秒 × 10)',
      stretch: 'ストレッチ (30/10秒 × 8)',
      breathing: '呼吸法 (4/4秒 × 12)',
      circuit: '3セットサーキット',
    },
    phases: {
      warmup: 'ウォームアップ',
      work: 'ワーク（運動）',
      rest: 'レスト（休憩）',
      setRest: 'セット間休憩',
      done: 'ワークアウト完了！',
    },
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    reset: 'リセット',
    skip: '次へスキップ',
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
    statTotalLeft: '残り合計時間',
    statTotalTime: '総ワークアウト時間',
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

  return (
    <div className="space-y-4">
      <div
        ref={stageRef}
        className={cn(
          fullscreen.isFullscreen &&
            'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--pt-bg)] p-6 sm:p-12',
        )}
      >
        <ToolPanel
          eyebrow={copy.stageEyebrow}
          title={copy.stageTitle}
          className={cn(fullscreen.isFullscreen && 'w-full max-w-5xl border-2 p-6 sm:p-10')}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone={phaseTone}>{copy.phases[phaseKey]}</ToolBadge>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setMuted((m) => !m)}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? copy.soundOff : copy.soundOn}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
                {fullscreen.isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {fullscreen.isFullscreen ? copy.exitFullscreen : copy.fullscreen}
                </span>
              </ToolButton>
            </div>
          }
        >
          <div className="flex flex-col items-center py-4 text-center">
            <div
              className={cn(
                'pt-display text-xl font-bold uppercase tracking-widest sm:text-2xl',
                phaseKey === 'work'
                  ? 'text-[var(--pt-accent)]'
                  : phaseKey === 'done'
                    ? 'text-[var(--pt-success)]'
                    : 'text-[var(--pt-accent-2)]',
              )}
            >
              {copy.phases[phaseKey]}
            </div>

            <div
              className={cn(
                'pt-mono mt-2 select-none font-bold leading-none tabular-nums tracking-tight text-[var(--pt-ink)]',
                fullscreen.isFullscreen
                  ? 'text-[clamp(4.5rem,18vw,14rem)]'
                  : 'text-[clamp(3.4rem,10vw,6.4rem)]',
              )}
            >
              {formatDurationMs(Math.ceil(remainingMs / 1000) * 1000)}
            </div>

            <div className="mt-5 h-2.5 w-full max-w-2xl overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
              <div
                className={cn(
                  'h-full transition-[width] duration-100',
                  phaseKey === 'work'
                    ? 'bg-[var(--pt-accent)]'
                    : phaseKey === 'done'
                      ? 'bg-[var(--pt-success)]'
                      : 'bg-[var(--pt-accent-2)]',
                )}
                style={{ width: `${stepProgressPct}%` }}
              />
            </div>

            <div className="mt-3 pt-mono text-xs text-[var(--pt-ink-soft)]">
              {finished
                ? copy.finishedMsg
                : nextSeg
                  ? `${copy.nextUpLabel} ${copy.phases[nextSeg.kind]} (${nextSeg.durationSec}s)`
                  : `${copy.statRound} ${currentSeg?.round ?? 0}/${rounds}`}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <ToolButton
                variant="primary"
                onClick={toggleRun}
                className="min-w-[120px]"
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

            <p className="mt-4 pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.shortcutsHint}
            </p>
          </div>

          {!fullscreen.isFullscreen && (
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                label={copy.statRound}
                value={`${currentSeg?.round || 0} / ${rounds}`}
              />
              <StatTile
                label={copy.statSet}
                value={`${currentSeg?.set || 1} / ${sets}`}
              />
              <StatTile
                label={copy.statTotalLeft}
                value={formatDurationMs(Math.ceil(remainingTotalMs / 1000) * 1000)}
              />
              <StatTile
                label={copy.statTotalTime}
                value={formatDurationMs(totalWorkoutSec * 1000)}
              />
            </div>
          )}
        </ToolPanel>
      </div>

      {/* Presets & Parameters */}
      <ToolPanel eyebrow={copy.configEyebrow} title={copy.configTitle}>
        <div className="space-y-4">
          <ToolField label={copy.presetsLabel}>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="pt-chip px-3 py-1.5 font-semibold"
                >
                  {copy.presetNames[p.id]}
                </button>
              ))}
            </div>
          </ToolField>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <ToolField label={copy.warmupSec}>
              <ToolInput
                type="number"
                min={0}
                max={300}
                value={warmupSec}
                onChange={(e) =>
                  updateParam({ warmupSec: clampInt(e.target.value, 0, 300) })
                }
              />
            </ToolField>
            <ToolField label={copy.workSec}>
              <ToolInput
                type="number"
                min={1}
                max={3600}
                value={workSec}
                onChange={(e) =>
                  updateParam({ workSec: clampInt(e.target.value, 1, 3600) })
                }
              />
            </ToolField>
            <ToolField label={copy.restSec}>
              <ToolInput
                type="number"
                min={0}
                max={1800}
                value={restSec}
                onChange={(e) =>
                  updateParam({ restSec: clampInt(e.target.value, 0, 1800) })
                }
              />
            </ToolField>
            <ToolField label={copy.rounds}>
              <ToolInput
                type="number"
                min={1}
                max={99}
                value={rounds}
                onChange={(e) =>
                  updateParam({ rounds: clampInt(e.target.value, 1, 99) })
                }
              />
            </ToolField>
            <ToolField label={copy.sets}>
              <ToolInput
                type="number"
                min={1}
                max={20}
                value={sets}
                onChange={(e) =>
                  updateParam({ sets: clampInt(e.target.value, 1, 20) })
                }
              />
            </ToolField>
            <ToolField label={copy.setRestSec}>
              <ToolInput
                type="number"
                min={0}
                max={600}
                value={betweenSetsSec}
                onChange={(e) =>
                  updateParam({ setRestSec: clampInt(e.target.value, 0, 600) })
                }
              />
            </ToolField>
          </div>

          <div className="border-t border-[var(--pt-border-subtle)] pt-3">
            <ToolToggle
              checked={countdownBeeps}
              onChange={setCountdownBeeps}
              label={copy.countdownBeeps}
            />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
