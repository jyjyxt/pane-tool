import {
  Check,
  ListTodo,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Trash2,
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
import {
  AmbientNoiseController,
  notifyLocal,
  playTonePreset,
  requestNotificationPermission,
  unlockAudio,
} from '#/tools/time/soundEngine'
import type { AmbientSoundKind } from '#/tools/time/soundEngine'
import {
  formatDurationMs,
  isTypingTarget,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'
import { TimerDialStage } from '#/tools/time/TimerDialStage'
import type { DialUnit } from '#/tools/time/TimerDialStage'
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

function parseClampedInt(raw: string, min: number, max: number, fallback: number): number {
  const trimmed = raw.trim()
  if (!trimmed) return fallback
  const parsed = Number.parseInt(trimmed, 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(min, Math.min(max, parsed))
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
    dialSoundToggle: string
    ambientLabel: string
    ambientOptions: Record<AmbientSoundKind, string>
    ambientVolume: string
    notifyFocusDone: string
    notifyBreakDone: string
    shortcutsHint: string
    minUnit: string
    dialUnitMin: string
    dialUnitSec: string
    dialUnitDual: string
    tasksBtn: string
    settingsBtn: string
    sprintBadge: string
    dialDragHint: string
    dialAriaLabelMin: string
    dialAriaLabelSec: string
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
    dialSoundToggle: 'Mechanical dial & button clicks',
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
    dialUnitMin: 'Min',
    dialUnitSec: 'Sec',
    dialUnitDual: 'Dual',
    tasksBtn: 'Tasks',
    settingsBtn: 'Settings',
    sprintBadge: 'FINAL 60S',
    dialDragHint: 'Drag or scroll dial to adjust · Tap min/sec to switch',
    dialAriaLabelMin: 'Pomodoro timer dial (0 to 60 minutes)',
    dialAriaLabelSec: 'Pomodoro timer dial (0 to 60 seconds)',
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
    dialSoundToggle: '机械表盘阻尼与按键声',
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
    dialUnitMin: '分',
    dialUnitSec: '秒',
    dialUnitDual: '双盘',
    tasksBtn: '任务',
    settingsBtn: '设置',
    sprintBadge: '最后 60 秒',
    dialDragHint: '拖拽或滚轮旋转表盘调时长 · 点击分/秒切换刻度',
    dialAriaLabelMin: '番茄钟分钟表盘（0 到 60 分钟）',
    dialAriaLabelSec: '番茄钟秒级表盘（0 到 60 秒）',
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
    dialSoundToggle: 'ダイヤル回転・機械クリック音',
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
    dialUnitMin: '分',
    dialUnitSec: '秒',
    dialUnitDual: 'デュアル',
    tasksBtn: 'タスク',
    settingsBtn: '設定',
    sprintBadge: 'ラスト 60 秒',
    dialDragHint: 'ダイヤルをドラッグ・スクロールで調整 · 分/秒タップで切替',
    dialAriaLabelMin: 'ポモドーロダイヤル（0〜60分）',
    dialAriaLabelSec: 'ポモドーロダイヤル（0〜60秒）',
  },
}

export function PomodoroTimerTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const ambientRef = useRef<AmbientNoiseController | null>(null)
  const origTitleRef = useRef<string | null>(null)
  const hydratedRef = useRef(false)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)

  const [focusMins, setFocusMins] = useState(25)
  const [shortMins, setShortMins] = useState(5)
  const [longMins, setLongMins] = useState(15)
  const [longEvery, setLongEvery] = useState(4)

  // Draft input strings (never clamp eagerly on keystroke)
  const [focusDraft, setFocusDraft] = useState('25')
  const [shortDraft, setShortDraft] = useState('5')
  const [longDraft, setLongDraft] = useState('15')
  const [longEveryDraft, setLongEveryDraft] = useState('4')

  const [phase, setPhase] = useState<PomodoroPhase>('focus')
  const [completedInCycle, setCompletedInCycle] = useState(0)
  const [phaseTotalMs, setPhaseTotalMs] = useState(25 * 60 * 1000)
  const [remainingMs, setRemainingMs] = useState(25 * 60 * 1000)
  const [running, setRunning] = useState(false)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [dialUnit, setDialUnit] = useState<DialUnit>('min')
  const [dualDial, setDualDial] = useState(false)

  const [muted, setMuted] = useState(false)
  const [dialSoundEnabled, setDialSoundEnabled] = useState(true)
  const [autoBreak, setAutoBreak] = useState(false)
  const [autoFocus, setAutoFocus] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [tasksOpen, setTasksOpen] = useState(false)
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
  const [hudVisible, setHudVisible] = useState(true)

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
    hydratedRef.current = true
  }, [])

  // Persist tasks outside React state updaters (StrictMode & React 19 safe)
  useEffect(() => {
    if (!hydratedRef.current) return
    safeSaveStorage(TASKS_KEY, tasks)
  }, [tasks])

  useEffect(() => {
    if (!hydratedRef.current || !stats.dateKey) return
    safeSaveStorage(STATS_KEY, stats)
  }, [stats])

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

  // Auto-hiding minimal HUD in pure fullscreen
  const scheduleHudHide = useCallback(() => {
    if (hudHideTimerRef.current !== null) {
      window.clearTimeout(hudHideTimerRef.current)
      hudHideTimerRef.current = null
    }
    if (hudHoveredRef.current || hudFocusedRef.current) return
    hudHideTimerRef.current = window.setTimeout(() => {
      setHudVisible(false)
      hudHideTimerRef.current = null
    }, 2600)
  }, [])

  const revealHud = useCallback(() => {
    setHudVisible(true)
    scheduleHudHide()
  }, [scheduleHudHide])

  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      hudHoveredRef.current = false
      hudFocusedRef.current = false
      setHudVisible(true)
      return
    }

    revealHud()
    const onMove = () => revealHud()
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
    }
  }, [fullscreen.isFullscreen, revealHud])

  const advancePhase = useCallback(
    (wasCompleted: boolean) => {
      if (phase === 'focus') {
        const nextCycle = completedInCycle + (wasCompleted ? 1 : 0)
        if (wasCompleted) {
          const today = todayKey()
          const creditedMins = Math.max(1, Math.round(phaseTotalMs / 60_000))
          setStats((prev) => {
            const base =
              prev.dateKey === today
                ? prev
                : { dateKey: today, sessions: 0, focusMinutes: 0 }
            return {
              dateKey: today,
              sessions: base.sessions + 1,
              focusMinutes: base.focusMinutes + creditedMins,
            }
          })
          if (activeTaskId) {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === activeTaskId ? { ...t, pomodoros: t.pomodoros + 1 } : t,
              ),
            )
          }
          if (!muted) playTonePreset('chime', 0.7)
          if (enableNotify) notifyLocal(copy.phases.focus, copy.notifyFocusDone)
        }
        const takeLong =
          wasCompleted && nextCycle > 0 && nextCycle % longEvery === 0
        const nextPhase: PomodoroPhase = takeLong ? 'long' : 'short'
        const nextMs = getPhaseDurationMs(nextPhase)
        setCompletedInCycle(nextCycle)
        setPhase(nextPhase)
        setPhaseTotalMs(nextMs)
        setRemainingMs(nextMs)
        setDialUnit(nextMs < 60_000 ? 'sec' : 'min')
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
        setPhaseTotalMs(nextMs)
        setRemainingMs(nextMs)
        setDialUnit(nextMs < 60_000 ? 'sec' : 'min')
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
      phaseTotalMs,
      completedInCycle,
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

  const switchPhase = useCallback(
    (target: PomodoroPhase) => {
      unlockAudio()
      const ms = getPhaseDurationMs(target)
      setPhase(target)
      setPhaseTotalMs(ms)
      setRemainingMs(ms)
      setRunning(false)
      setEndAt(null)
      setDialUnit(ms < 60_000 ? 'sec' : 'min')
    },
    [getPhaseDurationMs],
  )

  const pauseForScrub = useCallback(() => {
    if (!running) return
    const rem = endAt ? Math.max(0, endAt - Date.now()) : remainingMs
    setRemainingMs(rem)
    setRunning(false)
    setEndAt(null)
  }, [running, endAt, remainingMs])

  const commitDialMs = useCallback(
    (nextMs: number) => {
      const safeMs = Math.max(0, Math.round(nextMs))
      setRunning(false)
      setEndAt(null)
      setRemainingMs(safeMs)
      setPhaseTotalMs(safeMs)

      // Keep phase minute configuration cleanly synchronized when wound to whole minutes
      if (safeMs >= 60_000 && safeMs % 60_000 === 0) {
        const mins = Math.round(safeMs / 60_000)
        if (phase === 'focus' && mins <= 120) {
          setFocusMins(mins)
          setFocusDraft(String(mins))
        } else if (phase === 'short' && mins <= 60) {
          setShortMins(mins)
          setShortDraft(String(mins))
        } else if (phase === 'long' && mins <= 90) {
          setLongMins(mins)
          setLongDraft(String(mins))
        }
      }
    },
    [phase],
  )

  const toggleRun = useCallback(() => {
    unlockAudio()
    if (running) {
      const rem = endAt ? Math.max(0, endAt - Date.now()) : remainingMs
      setRemainingMs(rem)
      setRunning(false)
      setEndAt(null)
    } else {
      const startFrom =
        remainingMs <= 0 ? getPhaseDurationMs(phase) : remainingMs
      setRemainingMs(startFrom)
      if (remainingMs <= 0) {
        setPhaseTotalMs(startFrom)
      }
      setRunning(true)
      setEndAt(Date.now() + startFrom)
    }
  }, [running, endAt, remainingMs, phase, getPhaseDurationMs])

  const resetCurrent = useCallback(() => {
    unlockAudio()
    const ms = getPhaseDurationMs(phase)
    setPhaseTotalMs(ms)
    setRemainingMs(ms)
    setRunning(false)
    setEndAt(null)
    setDialUnit(ms < 60_000 ? 'sec' : 'min')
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

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [tasks, activeTaskId],
  )

  const handleAddTask = () => {
    const title = newTaskTitle.trim()
    if (!title) return
    const item: FocusTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      done: false,
      pomodoros: 0,
    }
    setTasks((prev) => [item, ...prev])
    if (!activeTaskId) setActiveTaskId(item.id)
    setNewTaskTitle('')
  }

  const toggleTaskDone = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    )
  }

  const removeTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
    if (activeTaskId === id) setActiveTaskId(null)
  }

  const clearDoneTasks = () => {
    setTasks((prev) => prev.filter((t) => !t.done))
  }

  const applyDurationMinutes = (target: PomodoroPhase, clamped: number) => {
    if (target === 'focus') setFocusMins(clamped)
    if (target === 'short') setShortMins(clamped)
    if (target === 'long') setLongMins(clamped)
    if (phase === target && !running) {
      const ms = clamped * 60 * 1000
      setPhaseTotalMs(ms)
      setRemainingMs(ms)
      setDialUnit('min')
    }
  }

  const handleDraftChange = (
    target: PomodoroPhase,
    raw: string,
    max: number,
  ) => {
    if (target === 'focus') setFocusDraft(raw)
    if (target === 'short') setShortDraft(raw)
    if (target === 'long') setLongDraft(raw)
    const trimmed = raw.trim()
    if (!trimmed) return
    const parsed = Number.parseInt(trimmed, 10)
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= max) {
      applyDurationMinutes(target, parsed)
    }
  }

  const handleDraftBlur = (
    target: PomodoroPhase,
    raw: string,
    max: number,
    fallback: number,
  ) => {
    const clamped = parseClampedInt(raw, 1, max, fallback)
    if (target === 'focus') setFocusDraft(String(clamped))
    if (target === 'short') setShortDraft(String(clamped))
    if (target === 'long') setLongDraft(String(clamped))
    applyDurationMinutes(target, clamped)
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
  const accentTone = phase === 'focus' ? 'primary' : 'secondary'

  const cycleDots = (
    <div
      className="flex items-center gap-2"
      aria-label={`${copy.statsCycle}: ${cyclePos} / ${longEvery}`}
    >
      {Array.from({ length: longEvery }, (_, idx) => {
        const filled = idx < cyclePos
        const isCurrent = idx === cyclePos && phase === 'focus' && running
        return (
          <span
            key={idx}
            className={cn(
              'h-2.5 w-6 rounded-full border transition-all duration-200',
              filled
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]'
                : isCurrent
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
            )}
          />
        )
      })}
    </div>
  )

  return (
    <div className="space-y-4">
      <div
        ref={stageRef}
        className={cn(
          fullscreen.isFullscreen &&
            'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--pt-bg)] p-4 sm:p-8',
          fullscreen.isFullscreen && !hudVisible && 'cursor-none',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            {/* Pure Fullscreen Centerpiece — Phase, Task, Dial & Cycle Dots */}
            <div className="flex w-full flex-col items-center justify-center gap-3 sm:gap-4">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <ToolBadge tone={phase === 'focus' ? 'accent' : 'neutral'}>
                  {copy.phases[phase]}
                </ToolBadge>
                {activeTask && (
                  <span className="max-w-[70vw] truncate text-sm font-semibold text-[var(--pt-ink-soft)]">
                    {activeTask.title}
                  </span>
                )}
              </div>

              <TimerDialStage
                remainingMs={remainingMs}
                totalMs={phaseTotalMs}
                running={running}
                endAt={endAt}
                finished={false}
                isFullscreen
                muted={muted}
                dialSoundEnabled={dialSoundEnabled}
                dialUnit={dialUnit}
                dualDial={dualDial}
                accentTone={accentTone}
                onDialUnitChange={(unit) => {
                  setDualDial(false)
                  setDialUnit(unit)
                }}
                onCommitMs={commitDialMs}
                onPauseForScrub={pauseForScrub}
                onToggleRun={toggleRun}
                onResetFromFinished={resetCurrent}
                unitMinLabel={copy.dialUnitMin}
                unitSecLabel={copy.dialUnitSec}
                sprintBadgeLabel={copy.sprintBadge}
                dragHint={copy.dialDragHint}
                playLabel={copy.start}
                pauseLabel={copy.pause}
                resetLabel={copy.reset}
                dialAriaLabel={
                  dialUnit === 'sec'
                    ? copy.dialAriaLabelSec
                    : copy.dialAriaLabelMin
                }
                dialAriaLabelSec={copy.dialAriaLabelSec}
              />

              <div className="mt-1">{cycleDots}</div>
            </div>

            {/* Auto-Hiding Minimal Fullscreen Bottom HUD */}
            <div
              aria-hidden={!hudVisible}
              onMouseEnter={() => {
                hudHoveredRef.current = true
                if (hudHideTimerRef.current !== null) {
                  window.clearTimeout(hudHideTimerRef.current)
                  hudHideTimerRef.current = null
                }
              }}
              onMouseLeave={() => {
                hudHoveredRef.current = false
                scheduleHudHide()
              }}
              onFocusCapture={() => {
                hudFocusedRef.current = true
                setHudVisible(true)
                if (hudHideTimerRef.current !== null) {
                  window.clearTimeout(hudHideTimerRef.current)
                  hudHideTimerRef.current = null
                }
              }}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  hudFocusedRef.current = false
                  scheduleHudHide()
                }
              }}
              className={cn(
                'fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3 transition-opacity duration-300',
                hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {(['focus', 'short', 'long'] as PomodoroPhase[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={phase === p}
                      onClick={() => switchPhase(p)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                        phase === p
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.phases[p]}
                    </button>
                  ))}
                </div>
                <div className="hidden items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5 md:inline-flex">
                  <button
                    type="button"
                    aria-pressed={!dualDial && dialUnit === 'min'}
                    onClick={() => {
                      unlockAudio()
                      setDualDial(false)
                      setDialUnit('min')
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      !dualDial && dialUnit === 'min'
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.dialUnitMin}
                  </button>
                  <button
                    type="button"
                    aria-pressed={!dualDial && dialUnit === 'sec'}
                    onClick={() => {
                      unlockAudio()
                      setDualDial(false)
                      setDialUnit('sec')
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      !dualDial && dialUnit === 'sec'
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.dialUnitSec}
                  </button>
                  <button
                    type="button"
                    aria-pressed={dualDial}
                    onClick={() => {
                      unlockAudio()
                      setDualDial(true)
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      dualDial
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.dialUnitDual}
                  </button>
                </div>
                <ToolButton variant="ghost" size="sm" onClick={resetCurrent}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.reset}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    unlockAudio()
                    advancePhase(false)
                  }}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>{copy.skip}</span>
                </ToolButton>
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
          <ToolPanel
            eyebrow={copy.stageEyebrow}
            title={copy.stageTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <ToolBadge tone={stats.sessions > 0 ? 'accent' : 'neutral'}>
                  🍅 {stats.sessions} · {stats.focusMinutes} {copy.minUnit}
                </ToolBadge>
                {ambientKind !== 'off' && (
                  <ToolBadge tone="accent2">
                    {copy.ambientOptions[ambientKind]}
                  </ToolBadge>
                )}
                {wakeLock.active && (
                  <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
                )}
                <ToolButton
                  variant={tasksOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-expanded={tasksOpen}
                  onClick={() => setTasksOpen((o) => !o)}
                >
                  <ListTodo className="h-3.5 w-3.5" />
                  <span>
                    {copy.tasksBtn}
                    {tasks.length > 0 ? ` (${tasks.length})` : ''}
                  </span>
                </ToolButton>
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
            }
          >
            {/* Progressive Settings Tray (toggled by header ⚙ icon) */}
            {settingsOpen && (
              <div className="mb-5 space-y-3.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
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

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <ToolField label={copy.focusMin}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={120}
                      value={focusDraft}
                      onChange={(e) =>
                        handleDraftChange('focus', e.target.value, 120)
                      }
                      onBlur={() =>
                        handleDraftBlur('focus', focusDraft, 120, focusMins)
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.shortMin}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={60}
                      value={shortDraft}
                      onChange={(e) =>
                        handleDraftChange('short', e.target.value, 60)
                      }
                      onBlur={() =>
                        handleDraftBlur('short', shortDraft, 60, shortMins)
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.longMin}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={90}
                      value={longDraft}
                      onChange={(e) =>
                        handleDraftChange('long', e.target.value, 90)
                      }
                      onBlur={() =>
                        handleDraftBlur('long', longDraft, 90, longMins)
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.longInterval}>
                    <ToolInput
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      min={2}
                      max={10}
                      value={longEveryDraft}
                      onChange={(e) => {
                        const raw = e.target.value
                        setLongEveryDraft(raw)
                        const parsed = Number.parseInt(raw.trim(), 10)
                        if (
                          Number.isFinite(parsed) &&
                          parsed >= 2 &&
                          parsed <= 10
                        ) {
                          setLongEvery(parsed)
                        }
                      }}
                      onBlur={() => {
                        const clamped = parseClampedInt(
                          longEveryDraft,
                          2,
                          10,
                          longEvery,
                        )
                        setLongEvery(clamped)
                        setLongEveryDraft(String(clamped))
                      }}
                    />
                  </ToolField>
                </div>

                {/* Ambient Soundscape Pills + Volume */}
                <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pt-label text-[var(--pt-ink-muted)]">
                      {copy.ambientLabel}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        aria-label={copy.ambientVolume}
                        value={Math.round(ambientVol * 100)}
                        onChange={(e) =>
                          setAmbientVol(Number(e.target.value) / 100)
                        }
                        className="w-28 accent-[var(--pt-accent)]"
                      />
                      <span className="pt-mono w-8 text-right text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
                        {Math.round(ambientVol * 100)}%
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(copy.ambientOptions) as AmbientSoundKind[]).map(
                      (k) => {
                        const active = ambientKind === k
                        return (
                          <button
                            key={k}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              unlockAudio()
                              setAmbientKind(k)
                            }}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all active:scale-95',
                              active
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                            )}
                          >
                            {active && k !== 'off' && (
                              <Volume2 className="h-3 w-3 shrink-0" />
                            )}
                            <span>{copy.ambientOptions[k]}</span>
                          </button>
                        )
                      },
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-4">
                  <ToolToggle
                    checked={dialSoundEnabled}
                    onChange={setDialSoundEnabled}
                    label={copy.dialSoundToggle}
                  />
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
            )}

            {/* Single-Focus Zero-Distraction Centerpiece */}
            <div className="flex flex-col items-center py-2 sm:py-4">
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

              {/* Active Task Caption (clickable to open/manage tasks) */}
              <button
                type="button"
                onClick={() => setTasksOpen((o) => !o)}
                className="mt-2.5 mb-2.5 cursor-pointer text-center text-xs text-[var(--pt-ink-soft)] transition-colors hover:text-[var(--pt-ink)]"
              >
                {activeTask ? (
                  <span>
                    <span className="pt-label mr-1.5">
                      {copy.activeTaskPrefix}
                    </span>
                    <strong className="text-[var(--pt-ink)]">
                      {activeTask.title}
                    </strong>
                  </span>
                ) : (
                  <span className="text-[var(--pt-ink-muted)] hover:underline">
                    + {copy.tasksTitle}
                  </span>
                )}
              </button>

              {/* Interactive Mechanical Dial (Single or Desktop Dual MIN+SEC) */}
              <TimerDialStage
                remainingMs={remainingMs}
                totalMs={phaseTotalMs}
                running={running}
                endAt={endAt}
                finished={false}
                isFullscreen={false}
                muted={muted}
                dialSoundEnabled={dialSoundEnabled}
                dialUnit={dialUnit}
                dualDial={dualDial}
                accentTone={accentTone}
                modeSlot={
                  <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                    <button
                      type="button"
                      aria-pressed={!dualDial && dialUnit === 'min'}
                      onClick={() => {
                        unlockAudio()
                        setDualDial(false)
                        setDialUnit('min')
                      }}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                        !dualDial && dialUnit === 'min'
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.dialUnitMin}
                    </button>
                    <button
                      type="button"
                      aria-pressed={!dualDial && dialUnit === 'sec'}
                      onClick={() => {
                        unlockAudio()
                        setDualDial(false)
                        setDialUnit('sec')
                      }}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                        !dualDial && dialUnit === 'sec'
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.dialUnitSec}
                    </button>
                    <button
                      type="button"
                      aria-pressed={dualDial}
                      onClick={() => {
                        unlockAudio()
                        setDualDial(true)
                      }}
                      className={cn(
                        'hidden cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors md:inline-flex',
                        dualDial
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.dialUnitDual}
                    </button>
                  </div>
                }
                onDialUnitChange={(unit) => {
                  setDualDial(false)
                  setDialUnit(unit)
                }}
                onCommitMs={commitDialMs}
                onPauseForScrub={pauseForScrub}
                onToggleRun={toggleRun}
                onResetFromFinished={resetCurrent}
                unitMinLabel={copy.dialUnitMin}
                unitSecLabel={copy.dialUnitSec}
                sprintBadgeLabel={copy.sprintBadge}
                dragHint={copy.dialDragHint}
                playLabel={copy.start}
                pauseLabel={copy.pause}
                resetLabel={copy.reset}
                dialAriaLabel={
                  dialUnit === 'sec'
                    ? copy.dialAriaLabelSec
                    : copy.dialAriaLabelMin
                }
                dialAriaLabelSec={copy.dialAriaLabelSec}
              />

              {/* Cycle Progress Dots */}
              <div className="mt-4">{cycleDots}</div>

              {/* Primary Transport Controls */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <ToolButton
                  variant="primary"
                  onClick={toggleRun}
                  className="min-w-[124px]"
                >
                  {running ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span>
                    {running
                      ? copy.pause
                      : remainingMs < phaseTotalMs && remainingMs > 0
                        ? copy.resume
                        : copy.start}
                  </span>
                </ToolButton>
                <ToolButton variant="secondary" onClick={resetCurrent}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.reset}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  onClick={() => {
                    unlockAudio()
                    advancePhase(false)
                  }}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>{copy.skip}</span>
                </ToolButton>
              </div>
            </div>

            {/* Progressive Focus Tasks Dock (shown when Tasks toggled open or tasks exist) */}
            {(tasksOpen || tasks.length > 0) && (
              <div className="mx-auto mt-4 max-w-2xl space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-4">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.tasksTitle}
                  </span>
                  <div className="flex items-center gap-3">
                    {tasks.some((t) => t.done) && (
                      <button
                        type="button"
                        onClick={clearDoneTasks}
                        className="cursor-pointer text-[11px] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                      >
                        {copy.clearDone}
                      </button>
                    )}
                    {tasks.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setTasksOpen(false)}
                        className="cursor-pointer rounded-full p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <ToolInput
                    size="sm"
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

                {tasks.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {tasks.map((task) => {
                      const isActive = task.id === activeTaskId
                      return (
                        <div
                          key={task.id}
                          className={cn(
                            'pt-row-card flex items-center justify-between gap-2 px-3 py-2 transition-colors',
                            isActive && 'border-[var(--pt-accent)]',
                          )}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleTaskDone(task.id)}
                              className={cn(
                                'flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[var(--pt-border)] transition-colors',
                                task.done
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : 'bg-[var(--pt-surface)]',
                              )}
                            >
                              {task.done && <Check className="h-3 w-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!task.done) setActiveTaskId(task.id)
                              }}
                              className={cn(
                                'min-w-0 flex-1 truncate text-left text-xs font-medium',
                                !task.done &&
                                  'cursor-pointer hover:text-[var(--pt-accent)]',
                                task.done &&
                                  'text-[var(--pt-ink-muted)] line-through',
                              )}
                            >
                              {task.title}
                            </button>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <ToolBadge tone={isActive ? 'accent' : 'neutral'}>
                              🍅 {task.pomodoros}
                            </ToolBadge>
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
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                {copy.statsCycle}: {cyclePos} / {longEvery} · {focusMins}/{shortMins}/{longMins}{copy.minUnit}
              </span>
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                {copy.shortcutsHint}
              </span>
            </div>
          </ToolPanel>
        )}
      </div>
    </div>
  )
}
