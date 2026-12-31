import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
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
  notifyLocal,
  playCountdownTick,
  playTonePreset,
  requestNotificationPermission,
  unlockAudio,
} from '#/tools/time/soundEngine'
import type { SoundPresetId } from '#/tools/time/soundEngine'
import { formatDurationMs, isTypingTarget } from '#/tools/time/timeFormat'
import { TimerDialStage } from '#/tools/time/TimerDialStage'
import type { DialUnit } from '#/tools/time/TimerDialStage'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

interface CountdownItem {
  id: string
  label: string
  totalMs: number
  remainingMs: number
  running: boolean
  endAt: number | null
  finished: boolean
}

const PRESETS_MIN = [1, 3, 5, 10, 15, 25] as const

const COPY: Record<
  LocaleId,
  {
    titleStage: string
    eyebrowSetup: string
    titleSetup: string
    eyebrowMulti: string
    titleMulti: string
    labelInput: string
    labelPlaceholder: string
    defaultTimerName: (n: number) => string
    hours: string
    minutes: string
    seconds: string
    presets: string
    minuteShort: (m: number) => string
    dialUnitMin: string
    dialUnitSec: string
    dialUnitDual: string
    customBtn: string
    settingsBtn: string
    addParallelShort: string
    sprintBadge: string
    dialDragHint: string
    dialAriaLabelMin: string
    dialAriaLabelSec: string
    dialTickSound: string
    start: string
    pause: string
    resume: string
    reset: string
    addOneMin: string
    addFiveMin: string
    addTimer: string
    applyToActive: string
    fullscreen: string
    exitFullscreen: string
    soundLabel: string
    soundOptions: Record<SoundPresetId, string>
    testSound: string
    mute: string
    unmute: string
    syncTitle: string
    keepAwake: string
    wakeActive: string
    desktopNotify: string
    statusRunning: string
    statusPaused: string
    statusFinished: string
    statusReady: string
    finishedBanner: string
    dismissAlert: string
    activeCount: string
    finishAtLabel: string
    shortcutsHint: string
    selectTimer: string
    removeTimer: string
  }
> = {
  en: {
    titleStage: 'Countdown Display',
    eyebrowSetup: 'Configure & Presets',
    titleSetup: 'Timer Setup & Audio',
    eyebrowMulti: 'Parallel Timers',
    titleMulti: 'Multiple Timers',
    labelInput: 'Timer Label',
    labelPlaceholder: 'e.g. Tea, Standup, Sprint Review…',
    defaultTimerName: (n) => `Timer #${n}`,
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
    presets: 'Quick Presets',
    minuteShort: (m) => `${m}m`,
    dialUnitMin: 'Min',
    dialUnitSec: 'Sec',
    dialUnitDual: 'Dual',
    customBtn: 'Custom',
    settingsBtn: 'Settings',
    addParallelShort: 'Parallel',
    sprintBadge: 'FINAL 60S',
    dialDragHint: 'Tap min/sec to switch · Drag or scroll dial',
    dialAriaLabelMin: 'Countdown timer dial (0 to 60 minutes)',
    dialAriaLabelSec: 'Countdown timer dial (0 to 60 seconds)',
    dialTickSound: 'Mechanical dial & countdown acoustics',
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    addOneMin: '+1m',
    addFiveMin: '+5m',
    addTimer: 'Add Parallel Timer',
    applyToActive: 'Set Active Timer',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    soundLabel: 'Alert Sound',
    soundOptions: {
      chime: 'Warm Chime',
      bell: 'Classic Bell',
      digital: 'Digital Beep',
      soft: 'Soft Pulse',
      arpeggio: 'Bright Arpeggio',
    },
    testSound: 'Test',
    mute: 'Sound Off',
    unmute: 'Sound On',
    syncTitle: 'Show remaining time in browser tab',
    keepAwake: 'Keep screen awake while running',
    wakeActive: 'Screen Lock Active',
    desktopNotify: 'Desktop notification on finish',
    statusRunning: 'Running',
    statusPaused: 'Paused',
    statusFinished: "Time's Up!",
    statusReady: 'Ready',
    finishedBanner: 'Countdown finished!',
    dismissAlert: 'Stop Alert',
    activeCount: 'Running Timers',
    finishAtLabel: 'Ends At',
    shortcutsHint: 'Shortcuts: Space = Start/Pause · R = Reset · F = Fullscreen',
    selectTimer: 'Focus',
    removeTimer: 'Delete',
  },
  'zh-CN': {
    titleStage: '倒计时主屏',
    eyebrowSetup: '时长与音效',
    titleSetup: '定时设置与预设',
    eyebrowMulti: '多组并行',
    titleMulti: '多定时器列表',
    labelInput: '定时器名称',
    labelPlaceholder: '例如：会议限时、泡茶、演讲倒计时…',
    defaultTimerName: (n) => `定时器 #${n}`,
    hours: '小时',
    minutes: '分钟',
    seconds: '秒',
    presets: '常用快捷时长',
    minuteShort: (m) => `${m} 分钟`,
    dialUnitMin: '分',
    dialUnitSec: '秒',
    dialUnitDual: '双盘',
    customBtn: '自定义',
    settingsBtn: '设置',
    addParallelShort: '并行',
    sprintBadge: '最后 60 秒',
    dialDragHint: '点分 / 秒位切换 · 拖转或滚轮可组合设时长',
    dialAriaLabelMin: '倒计时旋转表盘（0 到 60 分钟）',
    dialAriaLabelSec: '倒计时旋转表盘（0 到 60 秒）',
    dialTickSound: '表盘机械棘轮与倒数声效',
    start: '开始',
    pause: '暂停',
    resume: '继续',
    reset: '重置',
    addOneMin: '+1 分钟',
    addFiveMin: '+5 分钟',
    addTimer: '新增并行定时器',
    applyToActive: '应用到当前',
    fullscreen: '全屏显示',
    exitFullscreen: '退出全屏',
    soundLabel: '结束提示音',
    soundOptions: {
      chime: '柔和和弦',
      bell: '清脆铃声',
      digital: '电子蜂鸣',
      soft: '轻柔双音',
      arpeggio: '清亮琶音',
    },
    testSound: '试听',
    mute: '已静音',
    unmute: '提示音开启',
    syncTitle: '在浏览器标签页标题显示剩余时间',
    keepAwake: '计时期间保持屏幕常亮',
    wakeActive: '防熄屏已开启',
    desktopNotify: '结束时发送系统桌面通知',
    statusRunning: '计时中',
    statusPaused: '已暂停',
    statusFinished: '时间到！',
    statusReady: '就绪',
    finishedBanner: '倒计时已结束！',
    dismissAlert: '停止提醒',
    activeCount: '运行中定时器',
    finishAtLabel: '预计结束时刻',
    shortcutsHint: '快捷键：空格 = 开始/暂停 · R = 重置 · F = 全屏',
    selectTimer: '切换主屏',
    removeTimer: '删除',
  },
  ja: {
    titleStage: 'カウントダウン表示',
    eyebrowSetup: '時間・サウンド設定',
    titleSetup: 'タイマー設定とプリセット',
    eyebrowMulti: '並列タイマー',
    titleMulti: '複数タイマー管理',
    labelInput: 'タイマー名',
    labelPlaceholder: '例：会議、プレゼン、抽出時間…',
    defaultTimerName: (n) => `タイマー #${n}`,
    hours: '時間',
    minutes: '分',
    seconds: '秒',
    presets: 'クイック設定',
    minuteShort: (m) => `${m}分`,
    dialUnitMin: '分',
    dialUnitSec: '秒',
    dialUnitDual: 'デュアル',
    customBtn: 'カスタム',
    settingsBtn: '設定',
    addParallelShort: '並列',
    sprintBadge: 'ラスト 60 秒',
    dialDragHint: '分・秒をタップで切替・ダイヤルを回して設定',
    dialAriaLabelMin: 'カウントダウンタイマーダイヤル（0〜60分）',
    dialAriaLabelSec: 'カウントダウンタイマーダイヤル（0〜60秒）',
    dialTickSound: 'ダイヤル回転・カウントダウン効果音',
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    reset: 'リセット',
    addOneMin: '+1分',
    addFiveMin: '+5分',
    addTimer: '並列タイマーを追加',
    applyToActive: '現在のタイマーに適用',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    soundLabel: 'アラーム音',
    soundOptions: {
      chime: 'チャイム',
      bell: 'ベル',
      digital: 'デジタル音',
      soft: 'ソフトパルス',
      arpeggio: 'アルペジオ',
    },
    testSound: '試聴',
    mute: 'ミュート中',
    unmute: 'サウンド有効',
    syncTitle: 'ブラウザのタブに残り時間を表示',
    keepAwake: '動作中は画面スリープを防止',
    wakeActive: 'スリープ防止中',
    desktopNotify: '終了時にデスクトップ通知',
    statusRunning: '実行中',
    statusPaused: '一時停止',
    statusFinished: '終了！',
    statusReady: '待機中',
    finishedBanner: 'タイマーが終了しました！',
    dismissAlert: 'アラーム停止',
    activeCount: '実行中タイマー',
    finishAtLabel: '終了予定時刻',
    shortcutsHint: 'ショートカット：Space = 開始/停止 · R = リセット · F = 全画面',
    selectTimer: '選択',
    removeTimer: '削除',
  },
}

function makeInitialTimer(): CountdownItem {
  return {
    id: 'timer-1',
    label: '',
    totalMs: 5 * 60 * 1000,
    remainingMs: 5 * 60 * 1000,
    running: false,
    endAt: null,
    finished: false,
  }
}

function parseClampedInt(raw: string, min: number, max: number): number {
  const trimmed = raw.trim()
  if (!trimmed) return 0
  const parsed = Number.parseInt(trimmed, 10)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(min, Math.min(max, parsed))
}

export function CountdownTimerTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const nextIdRef = useRef(2)
  const originalTitleRef = useRef<string | null>(null)

  const [timers, setTimers] = useState<CountdownItem[]>(() => [makeInitialTimer()])
  const [activeId, setActiveId] = useState<string>('timer-1')

  // String drafts prevent eager clamping mid-keystroke (preserves Backspace & multi-digit typing)
  const [hoursDraft, setHoursDraft] = useState('0')
  const [minutesDraft, setMinutesDraft] = useState('5')
  const [secondsDraft, setSecondsDraft] = useState('0')
  const [inputLabel, setInputLabel] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const [soundPreset, setSoundPreset] = useState<SoundPresetId>('chime')
  const [muted, setMuted] = useState(false)
  const [dialUnit, setDialUnit] = useState<DialUnit>('min')
  const [dualDial, setDualDial] = useState(false)
  const [dialSoundEnabled, setDialSoundEnabled] = useState(true)
  const [syncTabTitle, setSyncTabTitle] = useState(true)
  const [keepAwake, setKeepAwake] = useState(true)
  const [enableNotify, setEnableNotify] = useState(false)
  const [ringingTimerId, setRingingTimerId] = useState<string | null>(null)
  const [hudVisible, setHudVisible] = useState(true)
  const hudRef = useRef<HTMLDivElement>(null)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)

  const activeTimer = useMemo(
    () => timers.find((t) => t.id === activeId) ?? timers[0],
    [timers, activeId],
  )

  const anyRunning = useMemo(() => timers.some((t) => t.running), [timers])
  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(keepAwake && (anyRunning || fullscreen.isFullscreen))

  const scheduleHudHide = useCallback(() => {
    if (hudHideTimerRef.current !== null) {
      window.clearTimeout(hudHideTimerRef.current)
      hudHideTimerRef.current = null
    }
    if (!fullscreen.isFullscreen) return
    hudHideTimerRef.current = window.setTimeout(() => {
      hudHideTimerRef.current = null
      if (!hudHoveredRef.current && !hudFocusedRef.current) {
        setHudVisible(false)
      }
    }, 2400)
  }, [fullscreen.isFullscreen])

  // Auto-hide fullscreen floating HUD after brief idle (matching FullscreenClockTool)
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

    const wakeHud = (e: Event) => {
      if (
        e instanceof KeyboardEvent &&
        e.key.toLowerCase() === 'h' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTypingTarget(e.target)
      ) {
        return
      }
      setHudVisible(true)
      scheduleHudHide()
    }

    setHudVisible(true)
    scheduleHudHide()
    window.addEventListener('mousemove', wakeHud)
    window.addEventListener('pointerdown', wakeHud)
    window.addEventListener('touchstart', wakeHud)
    window.addEventListener('keydown', wakeHud)
    return () => {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      window.removeEventListener('mousemove', wakeHud)
      window.removeEventListener('pointerdown', wakeHud)
      window.removeEventListener('touchstart', wakeHud)
      window.removeEventListener('keydown', wakeHud)
    }
  }, [fullscreen.isFullscreen, scheduleHudHide])

  // Keep hidden fullscreen HUD non-interactive via `inert`
  useEffect(() => {
    const el = hudRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (!el) return
    el.inert = fullscreen.isFullscreen && !hudVisible
  }, [fullscreen.isFullscreen, hudVisible])

  // Repeat alert chime gently while a timer is ringing
  useEffect(() => {
    if (!ringingTimerId || muted) return
    const id = window.setInterval(() => {
      playTonePreset(soundPreset, 0.7)
    }, 2600)
    return () => window.clearInterval(id)
  }, [ringingTimerId, muted, soundPreset])

  const prevFinishedIdsRef = useRef<Set<string>>(new Set())
  const lastFinalTickSecRef = useRef<number | null>(null)
  const alertOptionsRef = useRef({
    muted,
    dialSoundEnabled,
    soundPreset,
    enableNotify,
    statusFinished: copy.statusFinished,
    finishedBanner: copy.finishedBanner,
  })
  alertOptionsRef.current = {
    muted,
    dialSoundEnabled,
    soundPreset,
    enableNotify,
    statusFinished: copy.statusFinished,
    finishedBanner: copy.finishedBanner,
  }

  // Subtle low heartbeat pulse on the final 3 seconds of the active running timer
  useEffect(() => {
    if (!activeTimer?.running || activeTimer.remainingMs <= 0) {
      lastFinalTickSecRef.current = null
      return
    }
    const wholeSec = Math.ceil(activeTimer.remainingMs / 1000)
    if (wholeSec > 3) {
      lastFinalTickSecRef.current = null
      return
    }
    if (wholeSec >= 1 && wholeSec <= 3 && wholeSec !== lastFinalTickSecRef.current) {
      lastFinalTickSecRef.current = wholeSec
      const opts = alertOptionsRef.current
      if (!opts.muted && opts.dialSoundEnabled) {
        playCountdownTick(wholeSec, 0.36)
      }
    }
  }, [activeTimer?.running, activeTimer?.remainingMs])

  // Trigger completion alert when any timer transitions to finished
  useEffect(() => {
    const prevFinished = prevFinishedIdsRef.current
    const newlyFinished = timers.filter((t) => t.finished && !prevFinished.has(t.id))
    prevFinishedIdsRef.current = new Set(
      timers.filter((t) => t.finished).map((t) => t.id),
    )

    if (newlyFinished.length > 0) {
      const first = newlyFinished[0]
      const opts = alertOptionsRef.current
      setRingingTimerId(first.id)
      if (!opts.muted) {
        playTonePreset(opts.soundPreset, 0.75)
      }
      if (opts.enableNotify) {
        notifyLocal(
          first.label || opts.statusFinished,
          opts.finishedBanner,
        )
      }
    }
  }, [timers])

  // High-precision wall-clock tick (Date.now() anchor prevents background-tab drift)
  useEffect(() => {
    if (!anyRunning) return
    const id = window.setInterval(() => {
      const now = Date.now()
      setTimers((prev) =>
        prev.map((timer) => {
          if (!timer.running || timer.endAt === null) return timer
          const remaining = Math.max(0, timer.endAt - now)
          if (remaining === 0) {
            return {
              ...timer,
              remainingMs: 0,
              running: false,
              endAt: null,
              finished: true,
            }
          }
          return { ...timer, remainingMs: remaining }
        }),
      )
    }, 100)

    return () => window.clearInterval(id)
  }, [anyRunning])

  // Sync remaining time to document.title
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title
    }
    if (syncTabTitle && activeTimer && (activeTimer.running || activeTimer.finished)) {
      const text = activeTimer.finished
        ? `⏰ ${copy.statusFinished}`
        : `⏱ ${formatDurationMs(activeTimer.remainingMs)}`
      document.title = `${text} — ${originalTitleRef.current}`
    } else if (originalTitleRef.current) {
      document.title = originalTitleRef.current
    }

    return () => {
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current
      }
    }
  }, [syncTabTitle, activeTimer, copy.statusFinished])

  const toggleTimer = useCallback(
    (id: string) => {
      // Unlock/resume AudioContext synchronously within user gesture for Safari/iOS
      unlockAudio()
      setRingingTimerId((curr) => (curr === id ? null : curr))
      const target = timers.find((t) => t.id === id)
      if (target && !target.running && id === activeId) {
        const startFrom =
          target.remainingMs <= 0 ? target.totalMs : target.remainingMs
        if (startFrom > 0) {
          // When starting a >60s timer (e.g. 05:20 composed on sec dial), show full min face
          // so the final-60s auto-zoom sprint can bloom cleanly at 01:00!
          setDialUnit(startFrom <= 60_000 ? 'sec' : 'min')
        }
      }
      setTimers((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t
          if (t.running) {
            const rem = t.endAt
              ? Math.max(0, t.endAt - Date.now())
              : t.remainingMs
            return { ...t, running: false, endAt: null, remainingMs: rem }
          }
          const startFrom = t.remainingMs <= 0 ? t.totalMs : t.remainingMs
          if (startFrom <= 0) return t
          return {
            ...t,
            remainingMs: startFrom,
            running: true,
            finished: false,
            endAt: Date.now() + startFrom,
          }
        }),
      )
    },
    [timers, activeId],
  )

  const pauseTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id || !t.running) return t
        const rem = t.endAt ? Math.max(0, t.endAt - Date.now()) : t.remainingMs
        return { ...t, running: false, endAt: null, remainingMs: rem }
      }),
    )
  }, [])

  const resetTimer = useCallback((id: string) => {
    setRingingTimerId((curr) => (curr === id ? null : curr))
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              remainingMs: t.totalMs,
              running: false,
              endAt: null,
              finished: false,
            }
          : t,
      ),
    )
  }, [])

  const bumpTimer = useCallback((id: string, deltaMs: number) => {
    unlockAudio()
    setRingingTimerId((curr) => (curr === id ? null : curr))
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        const currentRem =
          t.running && t.endAt !== null
            ? Math.max(0, t.endAt - Date.now())
            : t.remainingMs
        const nextRem = Math.max(1000, currentRem + deltaMs)
        const nextTotal = Math.max(t.totalMs, nextRem)
        return {
          ...t,
          totalMs: nextTotal,
          remainingMs: nextRem,
          finished: false,
          endAt: t.running ? Date.now() + nextRem : null,
        }
      }),
    )
  }, [])

  const applyDurationToActive = useCallback(
    (totalMs: number, customLabel?: string) => {
      if (totalMs <= 0 || !activeTimer) return
      setDialUnit(totalMs < 60 * 1000 ? 'sec' : 'min')
      setRingingTimerId((curr) => (curr === activeTimer.id ? null : curr))
      setTimers((prev) =>
        prev.map((t) =>
          t.id === activeTimer.id
            ? {
                ...t,
                label: customLabel !== undefined ? customLabel : t.label,
                totalMs,
                remainingMs: totalMs,
                running: false,
                endAt: null,
                finished: false,
              }
            : t,
        ),
      )
    },
    [activeTimer],
  )

  const commitDialMs = useCallback(
    (nextTotalMs: number) => {
      if (!activeTimer) return
      const clampedMs = Math.max(0, Math.min(99 * 3_600_000, Math.round(nextTotalMs / 1000) * 1000))
      const totalSec = Math.floor(clampedMs / 1000)
      const h = Math.floor(totalSec / 3600)
      const m = Math.floor((totalSec % 3600) / 60)
      const s = totalSec % 60

      setHoursDraft(String(h))
      setMinutesDraft(String(m))
      setSecondsDraft(String(s))
      setRingingTimerId((curr) => (curr === activeTimer.id ? null : curr))
      setTimers((prev) =>
        prev.map((t) =>
          t.id === activeTimer.id
            ? {
                ...t,
                totalMs: clampedMs,
                remainingMs: clampedMs,
                running: false,
                endAt: null,
                finished: false,
              }
            : t,
        ),
      )
    },
    [activeTimer],
  )

  const inputHours = parseClampedInt(hoursDraft, 0, 99)
  const inputMinutes = parseClampedInt(minutesDraft, 0, 59)
  const inputSeconds = parseClampedInt(secondsDraft, 0, 59)

  const computedInputMs =
    (inputHours * 3600 + inputMinutes * 60 + inputSeconds) * 1000

  const handleAddParallelTimer = () => {
    const durationMs = computedInputMs > 0 ? computedInputMs : 5 * 60 * 1000
    const n = nextIdRef.current++
    const id = `timer-${n}`
    const newItem: CountdownItem = {
      id,
      label: inputLabel.trim() || copy.defaultTimerName(n),
      totalMs: durationMs,
      remainingMs: durationMs,
      running: false,
      endAt: null,
      finished: false,
    }
    setTimers((prev) => [...prev, newItem])
    setActiveId(id)
    setDialUnit(durationMs < 60 * 1000 ? 'sec' : 'min')
  }

  const removeTimer = (id: string) => {
    setRingingTimerId((curr) => (curr === id ? null : curr))
    setTimers((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((t) => t.id !== id)
      if (activeId === id && next[0]) {
        setActiveId(next[0].id)
      }
      return next
    })
  }

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space' && activeTimer) {
        e.preventDefault()
        toggleTimer(activeTimer.id)
      } else if (e.key.toLowerCase() === 'r' && activeTimer) {
        e.preventDefault()
        resetTimer(activeTimer.id)
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      } else if (e.key.toLowerCase() === 'h' && fullscreen.isFullscreen) {
        e.preventDefault()
        if (hudHideTimerRef.current !== null) {
          window.clearTimeout(hudHideTimerRef.current)
          hudHideTimerRef.current = null
        }
        setHudVisible((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeTimer, toggleTimer, resetTimer, fullscreen])

  const endsAtLabel =
    activeTimer?.running && activeTimer.endAt
      ? new Date(activeTimer.endAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : '—'

  const statusTone = activeTimer?.finished
    ? 'danger'
    : activeTimer?.running
      ? 'accent'
      : 'neutral'

  const statusText = activeTimer?.finished
    ? copy.statusFinished
    : activeTimer?.running
      ? copy.statusRunning
      : activeTimer && activeTimer.remainingMs < activeTimer.totalMs
        ? copy.statusPaused
        : copy.statusReady

  const customTimerTitle =
    activeTimer?.label ||
    (timers.length >= 2
      ? copy.defaultTimerName(
          Math.max(1, timers.findIndex((t) => t.id === activeTimer?.id) + 1),
        )
      : '')

  const handleToggleNotify = async (next: boolean) => {
    if (next) {
      const perm = await requestNotificationPermission()
      setEnableNotify(perm === 'granted')
    } else {
      setEnableNotify(false)
    }
  }

  const handleApplyPresetMinutes = useCallback(
    (mins: number) => {
      unlockAudio()
      setHoursDraft(mins === 60 ? '1' : '0')
      setMinutesDraft(mins === 60 ? '0' : String(mins))
      setSecondsDraft('0')
      applyDurationToActive(mins * 60 * 1000)
    },
    [applyDurationToActive],
  )

  const canStartOrPause = Boolean(
    activeTimer &&
      (activeTimer.running || activeTimer.remainingMs > 0 || activeTimer.totalMs > 0),
  )

  const primaryActionLabel = activeTimer?.running
    ? copy.pause
    : activeTimer &&
        activeTimer.remainingMs < activeTimer.totalMs &&
        activeTimer.remainingMs > 0
      ? copy.resume
      : copy.start

  const headerActions = (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {endsAtLabel !== '—' && (
        <span className="pt-mono rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
          {copy.finishAtLabel}: {endsAtLabel}
        </span>
      )}
      {wakeLock.active && <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>}
      <ToolButton
        variant="ghost"
        size="sm"
        onClick={() => {
          unlockAudio()
          handleAddParallelTimer()
        }}
        title={copy.addTimer}
      >
        <Plus className="h-3.5 w-3.5" />
        <span>{copy.addParallelShort}</span>
      </ToolButton>
      <ToolButton variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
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
  )

  const dialModeSwitch = (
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
  )

  const transportControls = activeTimer && (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <ToolButton
        variant="primary"
        disabled={!canStartOrPause}
        onClick={() => toggleTimer(activeTimer.id)}
        className="min-w-[124px]"
      >
        {activeTimer.running ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
        <span>{primaryActionLabel}</span>
      </ToolButton>

      <ToolButton
        variant="secondary"
        disabled={activeTimer.totalMs <= 0}
        onClick={() => resetTimer(activeTimer.id)}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>{copy.reset}</span>
      </ToolButton>

      <ToolButton
        variant="ghost"
        onClick={() => bumpTimer(activeTimer.id, 60 * 1000)}
      >
        {copy.addOneMin}
      </ToolButton>
    </div>
  )

  const alertBanner = ringingTimerId && (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-4 py-2">
      <span className="pt-mono text-xs font-bold text-[var(--pt-danger)]">
        {copy.finishedBanner}
      </span>
      <ToolButton
        variant="primary"
        size="sm"
        onClick={() => setRingingTimerId(null)}
      >
        {copy.dismissAlert}
      </ToolButton>
    </div>
  )

  return (
    <div className="space-y-3">
      {/* Main Display Stage (Supports Native OS Fullscreen & iOS/Fallback Fullscreen) */}
      <div
        ref={stageRef}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
          fullscreen.isFullscreen && !hudVisible && !ringingTimerId && 'cursor-none',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            {/* Pure Fullscreen Centerpiece — Dial Only */}
            <div className="flex w-full flex-col items-center justify-center gap-5">
              {activeTimer && (
                <TimerDialStage
                  remainingMs={activeTimer.remainingMs}
                  totalMs={activeTimer.totalMs}
                  running={activeTimer.running}
                  endAt={activeTimer.endAt}
                  finished={activeTimer.finished}
                  isFullscreen
                  muted={muted}
                  dialSoundEnabled={dialSoundEnabled}
                  dialUnit={dialUnit}
                  dualDial={dualDial}
                  onDialUnitChange={(unit) => {
                    setDualDial(false)
                    setDialUnit(unit)
                  }}
                  onCommitMs={commitDialMs}
                  onPauseForScrub={() => pauseTimer(activeTimer.id)}
                  onToggleRun={() => toggleTimer(activeTimer.id)}
                  onResetFromFinished={() => {
                    resetTimer(activeTimer.id)
                    setDialUnit(activeTimer.totalMs <= 60_000 ? 'sec' : 'min')
                  }}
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
              )}
              {alertBanner}
            </div>

            {/* Minimal Auto-Hiding Bottom HUD (appears on hover/tap, fades out when idle) */}
            <div
              ref={hudRef}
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
              <div className="pt-panel flex items-center gap-1.5 px-2.5 py-1.5">
                {dialModeSwitch}
                {activeTimer && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={activeTimer.totalMs <= 0}
                    onClick={() => resetTimer(activeTimer.id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.reset}</span>
                  </ToolButton>
                )}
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
                  <span>{muted ? copy.mute : copy.unmute}</span>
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
            {/* Compact Single-Row Control Bar (Mode Switch + Status on Left, Actions on Right) */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {dialModeSwitch}
                <ToolBadge tone={statusTone}>{statusText}</ToolBadge>
                {customTimerTitle && (
                  <span className="truncate text-xs font-semibold text-[var(--pt-ink-soft)]">
                    {customTimerTitle}
                  </span>
                )}
              </div>
              {headerActions}
            </div>
            {/* Progressive Settings Tray (toggled by header ⚙ icon) */}
            {settingsOpen && (
              <div className="mb-5 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.soundLabel}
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

                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(copy.soundOptions) as SoundPresetId[]).map(
                    (key) => {
                      const active = soundPreset === key
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            unlockAudio()
                            setSoundPreset(key)
                            playTonePreset(key, 0.7)
                          }}
                          className={cn(
                            'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-all active:scale-95',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                          )}
                        >
                          {active && <Volume2 className="h-3 w-3 shrink-0" />}
                          <span>{copy.soundOptions[key]}</span>
                        </button>
                      )
                    },
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-4">
                  <ToolToggle
                    checked={dialSoundEnabled}
                    onChange={setDialSoundEnabled}
                    label={copy.dialTickSound}
                  />
                  <ToolToggle
                    checked={syncTabTitle}
                    onChange={setSyncTabTitle}
                    label={copy.syncTitle}
                  />
                  <ToolToggle
                    checked={keepAwake}
                    onChange={setKeepAwake}
                    label={copy.keepAwake}
                  />
                  <ToolToggle
                    checked={enableNotify}
                    onChange={(next) => void handleToggleNotify(next)}
                    label={copy.desktopNotify}
                  />
                </div>
              </div>
            )}

            {/* Single-Focus Hardware Centerpiece */}
            <div className="flex flex-col items-center py-1 lg:my-auto">
              {activeTimer && (
                <TimerDialStage
                  remainingMs={activeTimer.remainingMs}
                  totalMs={activeTimer.totalMs}
                  running={activeTimer.running}
                  endAt={activeTimer.endAt}
                  finished={activeTimer.finished}
                  isFullscreen={false}
                  fitViewport
                  muted={muted}
                  dialSoundEnabled={dialSoundEnabled}
                  dialUnit={dialUnit}
                  dualDial={dualDial}
                  onDialUnitChange={(unit) => {
                    setDualDial(false)
                    setDialUnit(unit)
                  }}
                  onCommitMs={commitDialMs}
                  onPauseForScrub={() => pauseTimer(activeTimer.id)}
                  onToggleRun={() => toggleTimer(activeTimer.id)}
                  onResetFromFinished={() => {
                    resetTimer(activeTimer.id)
                    setDialUnit(activeTimer.totalMs <= 60_000 ? 'sec' : 'min')
                  }}
                  unitMinLabel={copy.dialUnitMin}
                  unitSecLabel={copy.dialUnitSec}
                  sprintBadgeLabel={copy.sprintBadge}
                  dragHint=""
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
              )}

              {alertBanner && <div className="mt-3.5">{alertBanner}</div>}

              {/* Primary Transport Bar (directly beneath the dial) */}
              <div className="mt-4">{transportControls}</div>

              {/* Single-Row Clean Quick Preset Strip */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {PRESETS_MIN.map((mins) => {
                  const isCurrentPreset =
                    activeTimer &&
                    activeTimer.totalMs === mins * 60 * 1000 &&
                    !activeTimer.running
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleApplyPresetMinutes(mins)}
                      className={cn(
                        'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold tabular-nums transition-all active:scale-95',
                        isCurrentPreset
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.minuteShort(mins)}
                    </button>
                  )
                })}
                <button
                  type="button"
                  aria-expanded={customOpen}
                  onClick={() => setCustomOpen((o) => !o)}
                  className={cn(
                    'cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all',
                    customOpen
                      ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                      : 'border-dashed border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.customBtn}
                </button>
              </div>

              {/* Progressive Inline Custom HH:MM:SS + Label Bar (only when expanded) */}
              {customOpen && (
                <div className="mt-3 w-full max-w-xl rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-12">
                    <ToolField label={copy.hours} className="sm:col-span-2">
                      <ToolInput
                        size="sm"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={99}
                        value={hoursDraft}
                        onChange={(e) => setHoursDraft(e.target.value)}
                        onBlur={() =>
                          setHoursDraft(
                            String(parseClampedInt(hoursDraft, 0, 99)),
                          )
                        }
                        className="pt-mono font-bold tabular-nums"
                      />
                    </ToolField>
                    <ToolField label={copy.minutes} className="sm:col-span-2">
                      <ToolInput
                        size="sm"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={59}
                        value={minutesDraft}
                        onChange={(e) => setMinutesDraft(e.target.value)}
                        onBlur={() =>
                          setMinutesDraft(
                            String(parseClampedInt(minutesDraft, 0, 59)),
                          )
                        }
                        className="pt-mono font-bold tabular-nums"
                      />
                    </ToolField>
                    <ToolField label={copy.seconds} className="sm:col-span-2">
                      <ToolInput
                        size="sm"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={59}
                        value={secondsDraft}
                        onChange={(e) => setSecondsDraft(e.target.value)}
                        onBlur={() =>
                          setSecondsDraft(
                            String(parseClampedInt(secondsDraft, 0, 59)),
                          )
                        }
                        className="pt-mono font-bold tabular-nums"
                      />
                    </ToolField>
                    <ToolField
                      label={copy.labelInput}
                      className="col-span-3 sm:col-span-6"
                    >
                      <ToolInput
                        size="sm"
                        value={inputLabel}
                        onChange={(e) => setInputLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && computedInputMs > 0) {
                            applyDurationToActive(
                              computedInputMs,
                              inputLabel.trim() || activeTimer?.label || '',
                            )
                            setCustomOpen(false)
                          }
                        }}
                        placeholder={copy.labelPlaceholder}
                      />
                    </ToolField>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setCustomOpen(false)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </ToolButton>
                    <ToolButton
                      variant="primary"
                      size="sm"
                      disabled={computedInputMs <= 0}
                      onClick={() => {
                        applyDurationToActive(
                          computedInputMs,
                          inputLabel.trim() || activeTimer?.label || '',
                        )
                        setCustomOpen(false)
                      }}
                    >
                      {copy.applyToActive}
                    </ToolButton>
                  </div>
                </div>
              )}
            </div>

            {/* Parallel Timers Dock — only shown when >= 2 timers exist (zero single-timer duplication!) */}
            {timers.length >= 2 && (
              <div className="mt-4 space-y-2 border-t border-[var(--pt-border-subtle)] pt-4">
                <div className="flex items-center justify-between px-0.5">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.titleMulti} ({timers.filter((t) => t.running).length} /{' '}
                    {timers.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {timers.map((timer, idx) => {
                    const isSelected = timer.id === activeTimer?.id
                    const pct =
                      timer.totalMs > 0
                        ? Math.min(
                            100,
                            Math.max(
                              0,
                              ((timer.totalMs - timer.remainingMs) /
                                timer.totalMs) *
                                100,
                            ),
                          )
                        : 0
                    return (
                      <div
                        key={timer.id}
                        onClick={() => {
                          if (!isSelected) {
                            setActiveId(timer.id)
                            if (timer.totalMs > 0) {
                              setDialUnit(
                                timer.totalMs < 60 * 1000 ? 'sec' : 'min',
                              )
                            }
                          }
                        }}
                        className={cn(
                          'pt-row-card flex flex-col gap-2 px-3.5 py-2.5 transition-colors',
                          !isSelected && 'cursor-pointer',
                          isSelected && 'border-[var(--pt-accent)]',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-[var(--pt-ink-soft)]">
                                {timer.label || copy.defaultTimerName(idx + 1)}
                              </span>
                              {timer.finished && (
                                <ToolBadge tone="danger">
                                  {copy.statusFinished}
                                </ToolBadge>
                              )}
                            </div>
                            <div className="pt-mono mt-0.5 text-lg font-bold tabular-nums leading-none text-[var(--pt-ink)]">
                              {formatDurationMs(timer.remainingMs, {
                                alwaysHours: timer.totalMs >= 3600 * 1000,
                              })}
                            </div>
                          </div>

                          <div
                            className="flex shrink-0 items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ToolButton
                              variant={timer.running ? 'secondary' : 'primary'}
                              size="sm"
                              disabled={
                                !timer.running &&
                                timer.remainingMs <= 0 &&
                                timer.totalMs <= 0
                              }
                              onClick={() => toggleTimer(timer.id)}
                              aria-label={timer.running ? copy.pause : copy.start}
                            >
                              {timer.running ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </ToolButton>
                            <ToolButton
                              variant="ghost"
                              size="sm"
                              onClick={() => removeTimer(timer.id)}
                              title={copy.removeTimer}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </ToolButton>
                          </div>
                        </div>

                        <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                          <div
                            className="h-full bg-[var(--pt-accent)] transition-[width] duration-150"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

          </ToolPanel>
        )}
      </div>

      {/* Operation Hint & Shortcuts (outside the tool panel for a distraction-free first screen) */}
      <p className="flex flex-wrap items-center justify-between gap-2 px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span>{copy.dialDragHint}</span>
        <span>{copy.shortcutsHint}</span>
      </p>
    </div>
  )
}
