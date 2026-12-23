import {
  Check,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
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
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  AmbientNoiseController,
  notifyLocal,
  playTonePreset,
  requestNotificationPermission,
} from '#/tools/time/soundEngine'
import type { AmbientSoundKind } from '#/tools/time/soundEngine'
import {
  formatDurationMs,
  isTypingTarget,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

type PomodoroPhase = 'focus' | 'short' | 'long'

interface FocusTask {
  id: string
  title: string
  done: boolean
  pomodoros: number
}

interface DailyStats {
  dateKey: string
  sessions: number
  focusMinutes: number
}

const TASKS_KEY = 'panetool:pomodoro:tasks:v1'
const STATS_KEY = 'panetool:pomodoro:stats:v1'

function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

const COPY: Record<
  LocaleId,
  {
    stageEyebrow: string
    stageTitle: string
    phases: Record<PomodoroPhase, string>
    start: string
    pause: string
    resume: string
    reset: string
    skip: string
    fullscreen: string
    exitFullscreen: string
    soundOn: string
    soundOff: string
    wakeActive: string
    activeTaskPrefix: string
    noActiveTask: string
    statsSessions: string
    statsMinutes: string
    statsCycle: string
    tasksEyebrow: string
    tasksTitle: string
    taskPlaceholder: string
    addTask: string
    clearDone: string
    emptyTasks: string
    selectTask: string
    activeBadge: string
    configEyebrow: string
    configTitle: string
    focusMin: string
    shortMin: string
    longMin: string
    longInterval: string
    autoStartBreak: string
    autoStartFocus: string
    desktopNotify: string
    ambientLabel: string
    ambientOptions: Record<AmbientSoundKind, string>
    ambientVolume: string
    notifyFocusDone: string
    notifyBreakDone: string
    shortcutsHint: string
    minUnit: string
  }
> = {
  en: {
    stageEyebrow: 'Focus Session',
    stageTitle: 'Pomodoro Timer',
    phases: {
      focus: 'Focus',
      short: 'Short Break',
      long: 'Long Break',
    },
    start: 'Start Focus',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    skip: 'Next Phase',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    wakeActive: 'Awake',
    activeTaskPrefix: 'Working on:',
    noActiveTask: 'Pick or add a task below (optional)',
    statsSessions: "Today's Pomodoros",
    statsMinutes: 'Focused Minutes',
    statsCycle: 'Cycle Progress',
    tasksEyebrow: 'Session Queue',
    tasksTitle: 'Focus Tasks',
    taskPlaceholder: 'What are you working on?',
    addTask: 'Add Task',
    clearDone: 'Clear Done',
    emptyTasks: 'No tasks yet. Add one to track completed pomodoros per item.',
    selectTask: 'Focus',
    activeBadge: 'Active',
    configEyebrow: 'Cycle & Audio',
    configTitle: 'Intervals & Ambient Noise',
    focusMin: 'Focus (min)',
    shortMin: 'Short Break (min)',
    longMin: 'Long Break (min)',
    longInterval: 'Long Break Every',
    autoStartBreak: 'Auto-start breaks',
    autoStartFocus: 'Auto-start next focus session',
    desktopNotify: 'Desktop notification on phase switch',
    ambientLabel: 'Local Ambient Sound (plays during focus)',
    ambientOptions: {
      off: 'Off',
      brown: 'Warm Brown Noise',
      rain: 'Gentle Rain',
      wind: 'Soft Wind',
    },
    ambientVolume: 'Ambient Volume',
    notifyFocusDone: 'Focus session complete — time for a break!',
    notifyBreakDone: 'Break finished — ready to focus again!',
    shortcutsHint: 'Shortcuts: Space = Start/Pause · R = Reset · F = Fullscreen',
    minUnit: 'min',
  },
  'zh-CN': {
    stageEyebrow: '专注节拍',
    stageTitle: '番茄钟工作台',
    phases: {
      focus: '专注中',
      short: '短休息',
      long: '长休息',
    },
    start: '开始专注',
    pause: '暂停',
    resume: '继续',
    reset: '重置',
    skip: '下一阶段',
    fullscreen: '全屏沉浸',
    exitFullscreen: '退出全屏',
    soundOn: '提示音开',
    soundOff: '已静音',
    wakeActive: '防熄屏',
    activeTaskPrefix: '当前专注：',
    noActiveTask: '可在下方添加或勾选本次专注任务（可选）',
    statsSessions: '今日完成番茄',
    statsMinutes: '今日专注时长',
    statsCycle: '长休周期进度',
    tasksEyebrow: '任务清单',
    tasksTitle: '专注待办',
    taskPlaceholder: '输入要专注完成的任务…',
    addTask: '添加任务',
    clearDone: '清理已完成',
    emptyTasks: '暂无任务，添加后可自动统计每项任务消耗的番茄数。',
    selectTask: '设为当前',
    activeBadge: '进行中',
    configEyebrow: '周期与白噪音',
    configTitle: '时长配置与本地白噪音',
    focusMin: '专注（分钟）',
    shortMin: '短休（分钟）',
    longMin: '长休（分钟）',
    longInterval: '每几轮长休',
    autoStartBreak: '专注结束后自动开始休息',
    autoStartFocus: '休息结束后自动开始下一轮专注',
    desktopNotify: '阶段切换时发送系统桌面通知',
    ambientLabel: '本地合成白噪音（专注运行时自动播放）',
    ambientOptions: {
      off: '关闭',
      brown: '柔和布朗噪音',
      rain: '细雨沙沙',
      wind: '轻柔微风',
    },
    ambientVolume: '白噪音音量',
    notifyFocusDone: '一轮专注完成，起来休息一下吧！',
    notifyBreakDone: '休息结束，准备开始下一轮专注！',
    shortcutsHint: '快捷键：空格 = 开始/暂停 · R = 重置 · F = 全屏',
    minUnit: '分钟',
  },
  ja: {
    stageEyebrow: 'フォーカスセッション',
    stageTitle: 'ポモドーロタイマー',
    phases: {
      focus: '集中',
      short: '小休憩',
      long: '長休憩',
    },
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    reset: 'リセット',
    skip: '次のフェーズ',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    soundOn: '音声オン',
    soundOff: 'ミュート',
    wakeActive: 'スリープ防止',
    activeTaskPrefix: '現在のタスク：',
    noActiveTask: '下のリストからタスクを追加・選択できます（任意）',
    statsSessions: '本日のポモドーロ',
    statsMinutes: '合計集中時間',
    statsCycle: '長休憩までの進捗',
    tasksEyebrow: 'タスクキュー',
    tasksTitle: '集中タスクリスト',
    taskPlaceholder: '取り組むタスクを入力…',
    addTask: '追加',
    clearDone: '完了を削除',
    emptyTasks: 'タスクはまだありません。追加すると完了セット数を記録できます。',
    selectTask: '選択',
    activeBadge: '実行中',
    configEyebrow: 'サイクルと環境音',
    configTitle: '時間設定・ローカル環境音',
    focusMin: '集中（分）',
    shortMin: '小休憩（分）',
    longMin: '長休憩（分）',
    longInterval: '長休憩の間隔',
    autoStartBreak: '休憩を自動で開始',
    autoStartFocus: '次の集中を自動で開始',
    desktopNotify: 'フェーズ切替時にデスクトップ通知',
    ambientLabel: 'ローカル環境音（集中カウント中に再生）',
    ambientOptions: {
      off: 'オフ',
      brown: 'ブラウンノイズ',
      rain: '静かな雨音',
      wind: 'やわらかな風',
    },
    ambientVolume: '環境音の音量',
    notifyFocusDone: '集中セッション完了！休憩を取りましょう。',
    notifyBreakDone: '休憩終了！次の集中を始めましょう。',
    shortcutsHint: 'ショートカット：Space = 開始/停止 · R = リセット · F = 全画面',
    minUnit: '分',
  },
}

export function PomodoroTimerTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const ambientRef = useRef<AmbientNoiseController | null>(null)
  const origTitleRef = useRef<string | null>(null)

  const [focusMins, setFocusMins] = useState(25)
  const [shortMins, setShortMins] = useState(5)
  const [longMins, setLongMins] = useState(15)
  const [longEvery, setLongEvery] = useState(4)

  const [phase, setPhase] = useState<PomodoroPhase>('focus')
  const [completedInCycle, setCompletedInCycle] = useState(0)
  const [remainingMs, setRemainingMs] = useState(25 * 60 * 1000)
  const [running, setRunning] = useState(false)
  const [endAt, setEndAt] = useState<number | null>(null)

  const [muted, setMuted] = useState(false)
  const [autoBreak, setAutoBreak] = useState(false)
  const [autoFocus, setAutoFocus] = useState(false)
  const [enableNotify, setEnableNotify] = useState(false)
  const [ambientKind, setAmbientKind] = useState<AmbientSoundKind>('off')
  const [ambientVol, setAmbientVol] = useState(0.45)

  const [tasks, setTasks] = useState<FocusTask[]>([])
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [stats, setStats] = useState<DailyStats>({
    dateKey: '',
    sessions: 0,
    focusMinutes: 0,
  })

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(running || fullscreen.isFullscreen)

  // Hydrate persisted tasks and today's stats on client
  useEffect(() => {
    const savedTasks = safeLoadStorage<FocusTask[]>(TASKS_KEY, [])
    setTasks(savedTasks)
    if (savedTasks.length > 0) {
      const firstOpen = savedTasks.find((t) => !t.done)
      if (firstOpen) setActiveTaskId(firstOpen.id)
    }
    const today = todayKey()
    const savedStats = safeLoadStorage<DailyStats>(STATS_KEY, {
      dateKey: today,
      sessions: 0,
      focusMinutes: 0,
    })
    if (savedStats.dateKey === today) {
      setStats(savedStats)
    } else {
      const reset = { dateKey: today, sessions: 0, focusMinutes: 0 }
      setStats(reset)
      safeSaveStorage(STATS_KEY, reset)
    }
  }, [])

  const getPhaseDurationMs = useCallback(
    (targetPhase: PomodoroPhase) => {
      if (targetPhase === 'focus') return focusMins * 60 * 1000
      if (targetPhase === 'short') return shortMins * 60 * 1000
      return longMins * 60 * 1000
    },
    [focusMins, shortMins, longMins],
  )

  // Ambient sound lifecycle
  useEffect(() => {
    if (!ambientRef.current) {
      ambientRef.current = new AmbientNoiseController()
    }
    const ctrl = ambientRef.current
    if (running && phase === 'focus' && ambientKind !== 'off' && !muted) {
      ctrl.start(ambientKind, ambientVol)
    } else {
      ctrl.stop()
    }
    return () => {
      ctrl.stop()
    }
  }, [running, phase, ambientKind, muted])

  useEffect(() => {
    ambientRef.current?.setVolume(ambientVol)
  }, [ambientVol])

  const advancePhase = useCallback(
    (wasCompleted: boolean) => {
      if (phase === 'focus') {
        const nextCycle = completedInCycle + (wasCompleted ? 1 : 0)
        if (wasCompleted) {
          const today = todayKey()
          setStats((prev) => {
            const base =
              prev.dateKey === today
                ? prev
                : { dateKey: today, sessions: 0, focusMinutes: 0 }
            const updated = {
              dateKey: today,
              sessions: base.sessions + 1,
              focusMinutes: base.focusMinutes + focusMins,
            }
            safeSaveStorage(STATS_KEY, updated)
            return updated
          })
          if (activeTaskId) {
            setTasks((prev) => {
              const updated = prev.map((t) =>
                t.id === activeTaskId ? { ...t, pomodoros: t.pomodoros + 1 } : t,
              )
              safeSaveStorage(TASKS_KEY, updated)
              return updated
            })
          }
          if (!muted) playTonePreset('chime', 0.7)
          if (enableNotify) notifyLocal(copy.phases.focus, copy.notifyFocusDone)
        }
        const takeLong = wasCompleted && nextCycle > 0 && nextCycle % longEvery === 0
        const nextPhase: PomodoroPhase = takeLong ? 'long' : 'short'
        const nextMs = getPhaseDurationMs(nextPhase)
        setCompletedInCycle(nextCycle)
        setPhase(nextPhase)
        setRemainingMs(nextMs)
        if (wasCompleted && autoBreak) {
          setRunning(true)
          setEndAt(Date.now() + nextMs)
        } else {
          setRunning(false)
          setEndAt(null)
        }
      } else {
        if (wasCompleted) {
          if (!muted) playTonePreset('arpeggio', 0.7)
          if (enableNotify) notifyLocal(copy.phases[phase], copy.notifyBreakDone)
        }
        const nextMs = getPhaseDurationMs('focus')
        setPhase('focus')
        setRemainingMs(nextMs)
        if (wasCompleted && autoFocus) {
          setRunning(true)
          setEndAt(Date.now() + nextMs)
        } else {
          setRunning(false)
          setEndAt(null)
        }
      }
    },
    [
      phase,
      completedInCycle,
      focusMins,
      longEvery,
      activeTaskId,
      muted,
      enableNotify,
      autoBreak,
      autoFocus,
      getPhaseDurationMs,
      copy.phases,
      copy.notifyFocusDone,
      copy.notifyBreakDone,
    ],
  )

  // Accurate tick loop
  useEffect(() => {
    if (!running || endAt === null) return
    const id = window.setInterval(() => {
      const rem = Math.max(0, endAt - Date.now())
      setRemainingMs(rem)
      if (rem === 0) {
        advancePhase(true)
      }
    }, 150)
    return () => window.clearInterval(id)
  }, [running, endAt, advancePhase])

  // Sync browser tab title
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (origTitleRef.current === null) origTitleRef.current = document.title
    if (running) {
      document.title = `${formatDurationMs(remainingMs)} · ${copy.phases[phase]} — ${origTitleRef.current}`
    } else if (origTitleRef.current) {
      document.title = origTitleRef.current
    }
    return () => {
      if (origTitleRef.current) document.title = origTitleRef.current
    }
  }, [running, remainingMs, phase, copy.phases])

  const switchPhase = (target: PomodoroPhase) => {
    const ms = getPhaseDurationMs(target)
    setPhase(target)
    setRemainingMs(ms)
    setRunning(false)
    setEndAt(null)
  }

  const toggleRun = useCallback(() => {
    if (running) {
      const rem = endAt ? Math.max(0, endAt - Date.now()) : remainingMs
      setRemainingMs(rem)
      setRunning(false)
      setEndAt(null)
    } else {
      const startFrom = remainingMs <= 0 ? getPhaseDurationMs(phase) : remainingMs
      setRemainingMs(startFrom)
      setRunning(true)
      setEndAt(Date.now() + startFrom)
    }
  }, [running, endAt, remainingMs, phase, getPhaseDurationMs])

  const resetCurrent = useCallback(() => {
    const ms = getPhaseDurationMs(phase)
    setRemainingMs(ms)
    setRunning(false)
    setEndAt(null)
  }, [phase, getPhaseDurationMs])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggleRun()
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        resetCurrent()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleRun, resetCurrent, fullscreen])

  const totalPhaseMs = getPhaseDurationMs(phase)
  const progressPct =
    totalPhaseMs > 0
      ? Math.min(100, Math.max(0, ((totalPhaseMs - remainingMs) / totalPhaseMs) * 100))
      : 0

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [tasks, activeTaskId],
  )

  const handleAddTask = () => {
    const title = newTaskTitle.trim()
    if (!title) return
    const item: FocusTask = {
      id: `task-${Date.now()}`,
      title,
      done: false,
      pomodoros: 0,
    }
    setTasks((prev) => {
      const updated = [item, ...prev]
      safeSaveStorage(TASKS_KEY, updated)
      return updated
    })
    if (!activeTaskId) setActiveTaskId(item.id)
    setNewTaskTitle('')
  }

  const toggleTaskDone = (id: string) => {
    setTasks((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
      safeSaveStorage(TASKS_KEY, updated)
      return updated
    })
  }

  const removeTask = (id: string) => {
    setTasks((prev) => {
      const updated = prev.filter((t) => t.id !== id)
      safeSaveStorage(TASKS_KEY, updated)
      return updated
    })
    if (activeTaskId === id) setActiveTaskId(null)
  }

  const clearDoneTasks = () => {
    setTasks((prev) => {
      const updated = prev.filter((t) => !t.done)
      safeSaveStorage(TASKS_KEY, updated)
      return updated
    })
  }

  const handleDurationChange = (target: PomodoroPhase, minutes: number) => {
    const clamped = Math.max(1, Math.min(120, Math.round(minutes) || 1))
    if (target === 'focus') setFocusMins(clamped)
    if (target === 'short') setShortMins(clamped)
    if (target === 'long') setLongMins(clamped)
    if (phase === target && !running) {
      setRemainingMs(clamped * 60 * 1000)
    }
  }

  const handleToggleNotify = async (next: boolean) => {
    if (next) {
      const perm = await requestNotificationPermission()
      setEnableNotify(perm === 'granted')
    } else {
      setEnableNotify(false)
    }
  }

  const cyclePos = completedInCycle % longEvery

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
          className={cn(fullscreen.isFullscreen && 'w-full max-w-4xl border-2 p-6 sm:p-10')}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {wakeLock.active && <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>}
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
          <div className="flex flex-col items-center py-3">
            {/* Phase Switch Tabs */}
            <div className="flex flex-wrap justify-center gap-1.5">
              {(['focus', 'short', 'long'] as PomodoroPhase[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  data-active={phase === p ? 'true' : 'false'}
                  onClick={() => switchPhase(p)}
                  className="pt-tab px-3.5 py-1.5 text-xs"
                >
                  {copy.phases[p]}
                </button>
              ))}
            </div>

            {/* Active Task Caption */}
            <div className="mt-4 text-center text-xs text-[var(--pt-ink-soft)]">
              {activeTask ? (
                <span>
                  <span className="pt-label mr-1.5">{copy.activeTaskPrefix}</span>
                  <strong className="text-[var(--pt-ink)]">{activeTask.title}</strong>
                </span>
              ) : (
                <span className="text-[var(--pt-ink-muted)]">{copy.noActiveTask}</span>
              )}
            </div>

            {/* Big Readout */}
            <div
              className={cn(
                'pt-mono mt-4 select-none font-bold leading-none tabular-nums tracking-tight',
                fullscreen.isFullscreen
                  ? 'text-[clamp(4.5rem,17vw,13rem)]'
                  : 'text-[clamp(3.4rem,10vw,6.4rem)]',
                phase === 'focus'
                  ? 'text-[var(--pt-ink)]'
                  : 'text-[var(--pt-accent-2)]',
              )}
            >
              {formatDurationMs(remainingMs)}
            </div>

            {/* Progress Bar */}
            <div className="mt-5 h-2.5 w-full max-w-xl overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
              <div
                className={cn(
                  'h-full transition-[width] duration-200',
                  phase === 'focus' ? 'bg-[var(--pt-accent)]' : 'bg-[var(--pt-accent-2)]',
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Cycle Dots */}
            <div className="mt-4 flex items-center gap-2">
              {Array.from({ length: longEvery }, (_, idx) => {
                const filled = idx < cyclePos
                return (
                  <span
                    key={idx}
                    className={cn(
                      'h-2.5 w-6 border border-[var(--pt-border)] transition-colors',
                      filled ? 'bg-[var(--pt-accent)]' : 'bg-[var(--pt-surface-alt)]',
                    )}
                  />
                )
              })}
            </div>

            {/* Controls */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <ToolButton
                variant="primary"
                onClick={toggleRun}
                className="min-w-[124px]"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>
                  {running
                    ? copy.pause
                    : remainingMs < totalPhaseMs && remainingMs > 0
                      ? copy.resume
                      : copy.start}
                </span>
              </ToolButton>
              <ToolButton variant="secondary" onClick={resetCurrent}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.reset}</span>
              </ToolButton>
              <ToolButton variant="ghost" onClick={() => advancePhase(false)}>
                <SkipForward className="h-3.5 w-3.5" />
                <span>{copy.skip}</span>
              </ToolButton>
            </div>

            <p className="mt-4 pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.shortcutsHint}
            </p>
          </div>

          {!fullscreen.isFullscreen && (
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile label={copy.statsSessions} value={stats.sessions} />
              <StatTile
                label={copy.statsMinutes}
                value={`${stats.focusMinutes} ${copy.minUnit}`}
              />
              <StatTile
                label={copy.statsCycle}
                value={`${cyclePos} / ${longEvery}`}
              />
            </div>
          )}
        </ToolPanel>
      </div>

      {/* Tasks & Settings Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Focus Task Queue */}
        <ToolPanel
          eyebrow={copy.tasksEyebrow}
          title={copy.tasksTitle}
          actions={
            tasks.some((t) => t.done) ? (
              <ToolButton variant="ghost" size="sm" onClick={clearDoneTasks}>
                {copy.clearDone}
              </ToolButton>
            ) : undefined
          }
        >
          <div className="space-y-3">
            <div className="flex gap-2">
              <ToolInput
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddTask()
                }}
                placeholder={copy.taskPlaceholder}
              />
              <ToolButton variant="primary" size="sm" onClick={handleAddTask}>
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addTask}</span>
              </ToolButton>
            </div>

            {tasks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.emptyTasks}
              </p>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => {
                  const isActive = task.id === activeTaskId
                  return (
                    <div
                      key={task.id}
                      className={cn(
                        'pt-row-card flex items-center justify-between gap-2 px-3 py-2',
                        isActive && 'border-[var(--pt-accent)]',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleTaskDone(task.id)}
                          className={cn(
                            'flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center border border-[var(--pt-border)]',
                            task.done
                              ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'bg-[var(--pt-surface)]',
                          )}
                        >
                          {task.done && <Check className="h-3 w-3" />}
                        </button>
                        <span
                          className={cn(
                            'truncate text-xs font-medium',
                            task.done && 'text-[var(--pt-ink-muted)] line-through',
                          )}
                        >
                          {task.title}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <ToolBadge tone={isActive ? 'accent' : 'neutral'}>
                          🍅 {task.pomodoros}
                        </ToolBadge>
                        {!task.done && !isActive && (
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            onClick={() => setActiveTaskId(task.id)}
                          >
                            {copy.selectTask}
                          </ToolButton>
                        )}
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => removeTask(task.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </ToolPanel>

        {/* Intervals & Ambient Noise */}
        <ToolPanel eyebrow={copy.configEyebrow} title={copy.configTitle}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ToolField label={copy.focusMin}>
                <ToolInput
                  type="number"
                  min={1}
                  max={120}
                  value={focusMins}
                  onChange={(e) => handleDurationChange('focus', Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={copy.shortMin}>
                <ToolInput
                  type="number"
                  min={1}
                  max={60}
                  value={shortMins}
                  onChange={(e) => handleDurationChange('short', Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={copy.longMin}>
                <ToolInput
                  type="number"
                  min={1}
                  max={90}
                  value={longMins}
                  onChange={(e) => handleDurationChange('long', Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={copy.longInterval}>
                <ToolInput
                  type="number"
                  min={2}
                  max={10}
                  value={longEvery}
                  onChange={(e) =>
                    setLongEvery(Math.max(2, Math.min(10, Number(e.target.value) || 4)))
                  }
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2">
              <ToolField label={copy.ambientLabel}>
                <ToolSelect
                  value={ambientKind}
                  onChange={(e) => setAmbientKind(e.target.value as AmbientSoundKind)}
                >
                  {(Object.keys(copy.ambientOptions) as AmbientSoundKind[]).map((k) => (
                    <option key={k} value={k}>
                      {copy.ambientOptions[k]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField
                label={copy.ambientVolume}
                hint={`${Math.round(ambientVol * 100)}%`}
              >
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(ambientVol * 100)}
                  onChange={(e) => setAmbientVol(Number(e.target.value) / 100)}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle
                checked={autoBreak}
                onChange={setAutoBreak}
                label={copy.autoStartBreak}
              />
              <ToolToggle
                checked={autoFocus}
                onChange={setAutoFocus}
                label={copy.autoStartFocus}
              />
              <ToolToggle
                checked={enableNotify}
                onChange={(next) => void handleToggleNotify(next)}
                label={copy.desktopNotify}
              />
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
