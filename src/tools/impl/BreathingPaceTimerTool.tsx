import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Wind,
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

type PresetId = 'box' | 'relax478' | 'coherent' | 'energizing' | 'sigh' | 'custom'
type PhaseKey = 'inhale' | 'holdIn' | 'exhale' | 'holdOut'
type SessionTargetMode = '3' | '5' | '10' | 'endless' | 'custom'

interface BreathPattern {
  inhale: number
  holdIn: number
  exhale: number
  holdOut: number
}

interface ActivePhase {
  key: PhaseKey
  duration: number
}

interface PresetDef {
  id: PresetId
  pattern: BreathPattern
  cadenceLabel: string
}

const PRESETS: readonly PresetDef[] = [
  { id: 'box', pattern: { inhale: 4, holdIn: 4, exhale: 4, holdOut: 4 }, cadenceLabel: '4-4-4-4' },
  { id: 'relax478', pattern: { inhale: 4, holdIn: 7, exhale: 8, holdOut: 0 }, cadenceLabel: '4-7-8' },
  { id: 'coherent', pattern: { inhale: 5.5, holdIn: 0, exhale: 5.5, holdOut: 0 }, cadenceLabel: '5.5-5.5' },
  { id: 'energizing', pattern: { inhale: 4, holdIn: 2, exhale: 4, holdOut: 0 }, cadenceLabel: '4-2-4' },
  { id: 'sigh', pattern: { inhale: 3, holdIn: 1, exhale: 6, holdOut: 0 }, cadenceLabel: '3-1-6' },
  { id: 'custom', pattern: { inhale: 4, holdIn: 2, exhale: 6, holdOut: 2 }, cadenceLabel: 'Custom' },
]

const PHASE_ORDER: readonly PhaseKey[] = ['inhale', 'holdIn', 'exhale', 'holdOut']

const PHASE_COLORS: Record<PhaseKey, string> = {
  inhale: '#10A8CB',
  holdIn: '#8457EA',
  exhale: '#16A34A',
  holdOut: '#D97706',
}

interface CopySchema {
  eyebrowPacer: string
  titlePacer: string
  eyebrowPresets: string
  titlePresets: string
  eyebrowAudio: string
  titleAudio: string
  statusReady: string
  statusRunning: string
  statusPaused: string
  statusCompleted: string
  start: string
  pause: string
  resume: string
  reset: string
  fullscreen: string
  exitFullscreen: string
  readyPrompt: string
  completedPrompt: string
  phases: Record<PhaseKey, string>
  presets: Record<PresetId, { name: string; desc: string }>
  customSlidersTitle: string
  secondsShort: string
  targetLabel: string
  targetOptions: Record<SessionTargetMode, string>
  customMinutesLabel: string
  minutesShort: string
  chimeToggle: string
  breathNoiseToggle: string
  volumeLabel: string
  testChime: string
  statsCycles: string
  statsCyclesSub: (sec: string) => string
  statsBpm: string
  statsBpmUnit: string
  statsElapsed: string
  statsRemaining: string
  endlessLabel: string
  shortcutsHint: string
  sessionDoneBanner: string
}

const COPY: Record<LocaleId, CopySchema> = {
  en: {
    eyebrowPacer: 'Guided Breathing Pacer',
    titlePacer: 'Visual Breath Halo',
    eyebrowPresets: 'Science-Backed Protocols',
    titlePresets: 'Breathing Presets & Cadence',
    eyebrowAudio: 'Soundscape & Session',
    titleAudio: 'Audio Cues & Session Target',
    statusReady: 'Ready',
    statusRunning: 'Breathing',
    statusPaused: 'Paused',
    statusCompleted: 'Completed',
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    fullscreen: 'Focus Mode',
    exitFullscreen: 'Exit Focus (Esc)',
    readyPrompt: 'Press Start or Space',
    completedPrompt: 'Session Complete',
    phases: { inhale: 'Inhale', holdIn: 'Hold', exhale: 'Exhale', holdOut: 'Rest' },
    presets: {
      box: { name: 'Box Breathing', desc: 'Focus & stress reset (4-4-4-4)' },
      relax478: { name: '4-7-8 Relaxing', desc: 'Sleep & nervous system calm' },
      coherent: { name: 'Coherent / Resonant', desc: 'HRV balance (~5.5 breaths/min)' },
      energizing: { name: 'Energizing Morning', desc: 'Gentle alertness boost (4-2-4)' },
      sigh: { name: 'Physiological Sigh', desc: 'Rapid calm down (3-1-6)' },
      custom: { name: 'Custom Cadence', desc: 'Tune every phase & target duration' },
    },
    customSlidersTitle: 'Custom Phase Intervals',
    secondsShort: 's',
    targetLabel: 'Session Target',
    targetOptions: {
      '3': '3 Minutes',
      '5': '5 Minutes',
      '10': '10 Minutes',
      endless: 'Endless Cycles',
      custom: 'Custom (1–20 min)',
    },
    customMinutesLabel: 'Duration (min)',
    minutesShort: 'min',
    chimeToggle: 'Singing-Bowl Phase Chimes',
    breathNoiseToggle: 'Soft Pink-Noise Breath Cue',
    volumeLabel: 'Audio Volume',
    testChime: 'Test Chime',
    statsCycles: 'Completed Cycles',
    statsCyclesSub: (sec) => `${sec}s / cycle`,
    statsBpm: 'Breaths / Min',
    statsBpmUnit: 'bpm',
    statsElapsed: 'Elapsed Time',
    statsRemaining: 'Remaining',
    endlessLabel: 'Endless',
    shortcutsHint: 'Space: Start / Pause · R: Reset',
    sessionDoneBanner: 'Well done — your guided breathing session is complete.',
  },
  'zh-CN': {
    eyebrowPacer: '呼吸引导节拍器',
    titlePacer: '几何光环呼吸引导',
    eyebrowPresets: '科学验证方案',
    titlePresets: '呼吸模式与节律配置',
    eyebrowAudio: '音频与练习目标',
    titleAudio: '颂钵提示与时长设置',
    statusReady: '就绪',
    statusRunning: '练习中',
    statusPaused: '已暂停',
    statusCompleted: '已完成',
    start: '开始',
    pause: '暂停',
    resume: '继续',
    reset: '重置',
    fullscreen: '全屏专注',
    exitFullscreen: '退出全屏 (Esc)',
    readyPrompt: '点击开始或按空格键',
    completedPrompt: '本次练习已完成',
    phases: { inhale: '吸气', holdIn: '屏息', exhale: '呼气', holdOut: '静息' },
    presets: {
      box: { name: '箱式呼吸', desc: '专注与压力重置 (4-4-4-4)' },
      relax478: { name: '4-7-8 放松呼吸', desc: '助眠与副交感神经放松' },
      coherent: { name: '共振呼吸', desc: '心率变异性平衡 (~5.5 次/分)' },
      energizing: { name: '晨间唤醒', desc: '温和提神提升清醒度 (4-2-4)' },
      sigh: { name: '生理性叹息', desc: '快速平复焦虑与紧绷 (3-1-6)' },
      custom: { name: '自定义节律', desc: '自由设定四段秒数与练习时长' },
    },
    customSlidersTitle: '自定义呼吸阶段时长',
    secondsShort: '秒',
    targetLabel: '练习时长目标',
    targetOptions: {
      '3': '3 分钟',
      '5': '5 分钟',
      '10': '10 分钟',
      endless: '无限循环',
      custom: '自定义 (1–20 分钟)',
    },
    customMinutesLabel: '自定义时长（分钟）',
    minutesShort: '分钟',
    chimeToggle: '阶段切换颂钵提示音',
    breathNoiseToggle: '柔和粉红噪声呼吸水流声',
    volumeLabel: '提示音量',
    testChime: '试听提示音',
    statsCycles: '已完成轮次',
    statsCyclesSub: (sec) => `每轮 ${sec} 秒`,
    statsBpm: '每分钟呼吸',
    statsBpmUnit: '次/分',
    statsElapsed: '已练习时长',
    statsRemaining: '剩余 / 进度',
    endlessLabel: '无限模式',
    shortcutsHint: 'Space：开始 / 暂停 · R：重置',
    sessionDoneBanner: '很棒！本次呼吸引导练习已顺利完成。',
  },
  ja: {
    eyebrowPacer: 'ガイド付き呼吸ペーサー',
    titlePacer: 'ロータス呼吸ビジュアル',
    eyebrowPresets: '科学的呼吸プロトコル',
    titlePresets: '呼吸プリセット＆リズム設定',
    eyebrowAudio: 'サウンド＆セッション',
    titleAudio: 'オーディオガイド＆目標時間',
    statusReady: '待機中',
    statusRunning: '呼吸中',
    statusPaused: '一時停止',
    statusCompleted: '完了',
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    reset: 'リセット',
    fullscreen: '全画面集中',
    exitFullscreen: '全画面終了 (Esc)',
    readyPrompt: '開始または Space キー',
    completedPrompt: 'セッション完了',
    phases: { inhale: '吸う', holdIn: '止める', exhale: '吐く', holdOut: '休む' },
    presets: {
      box: { name: 'ボックス呼吸', desc: '集中とストレスリセット (4-4-4-4)' },
      relax478: { name: '4-7-8 リラックス', desc: '入眠と自律神経の鎮静' },
      coherent: { name: 'コヒーレント呼吸', desc: 'HRV 調和 (~5.5 回/分)' },
      energizing: { name: 'モーニング覚醒', desc: '穏やかな目覚め (4-2-4)' },
      sigh: { name: '生理的ため息', desc: '素早い鎮静と緊張緩和 (3-1-6)' },
      custom: { name: 'カスタム設定', desc: '各フェーズ秒数と目標時間を調整' },
    },
    customSlidersTitle: 'カスタムフェーズ秒数',
    secondsShort: '秒',
    targetLabel: 'セッション目標',
    targetOptions: {
      '3': '3 分',
      '5': '5 分',
      '10': '10 分',
      endless: '無制限サイクル',
      custom: 'カスタム (1–20 分)',
    },
    customMinutesLabel: '目標時間（分）',
    minutesShort: '分',
    chimeToggle: 'シンギングボウル切替音',
    breathNoiseToggle: '穏やかなピンクノイズ呼吸音',
    volumeLabel: '音量',
    testChime: 'チャイム試聴',
    statsCycles: '完了サイクル',
    statsCyclesSub: (sec) => `${sec}秒 / 周期`,
    statsBpm: '呼吸数 / 分',
    statsBpmUnit: '回/分',
    statsElapsed: '経過時間',
    statsRemaining: '残り / 進捗',
    endlessLabel: '無制限',
    shortcutsHint: 'Space：開始 / 一時停止 · R：リセット',
    sessionDoneBanner: 'お疲れさまでした。呼吸セッションが完了しました。',
  },
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(clamped / 60)
  const s = clamped % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatNum(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function buildActivePhases(pattern: BreathPattern): ActivePhase[] {
  const list: ActivePhase[] = []
  for (const key of PHASE_ORDER) {
    const duration = pattern[key]
    if (duration > 0) list.push({ key, duration })
  }
  return list.length > 0 ? list : [{ key: 'inhale', duration: 4 }, { key: 'exhale', duration: 4 }]
}

function computeBreathLevel(phase: PhaseKey, progress: number): number {
  const ease = 0.5 - 0.5 * Math.cos(Math.PI * clamp(progress, 0, 1))
  if (phase === 'inhale') return ease
  if (phase === 'holdIn') return 1 - 0.018 * Math.sin(progress * Math.PI * 2)
  if (phase === 'exhale') return 1 - ease
  return 0.015 * Math.sin(progress * Math.PI)
}

interface BreathAudioEngine {
  ctx: AudioContext
  noiseGain: GainNode
  noiseFilter: BiquadFilterNode
  noiseSource: AudioBufferSourceNode
}

function createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 3
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const out = buffer.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0
  for (let i = 0; i < length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.05
    b6 = w * 0.115926
  }
  return buffer
}

function getAudioContextConstructor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null
  const win = window as Window & { webkitAudioContext?: new () => AudioContext }
  return window.AudioContext ?? win.webkitAudioContext ?? null
}

function playBowlTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
) {
  const now = ctx.currentTime + startOffset
  const fundamental = ctx.createOscillator()
  const overtone = ctx.createOscillator()
  const fundGain = ctx.createGain()
  const overGain = ctx.createGain()

  fundamental.type = 'sine'
  fundamental.frequency.setValueAtTime(freq, now)
  overtone.type = 'sine'
  overtone.frequency.setValueAtTime(freq * 2.004, now)

  fundGain.gain.setValueAtTime(0.0001, now)
  fundGain.gain.linearRampToValueAtTime(peakGain, now + 0.045)
  fundGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  overGain.gain.setValueAtTime(0.0001, now)
  overGain.gain.linearRampToValueAtTime(peakGain * 0.24, now + 0.035)
  overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.72)

  fundamental.connect(fundGain).connect(ctx.destination)
  overtone.connect(overGain).connect(ctx.destination)

  fundamental.start(now)
  overtone.start(now)
  fundamental.stop(now + duration + 0.05)
  overtone.stop(now + duration + 0.05)
}

function triggerPhaseChime(ctx: AudioContext, phase: PhaseKey | 'complete', volume: number) {
  const amp = clamp(volume, 0, 1) * 0.24
  if (amp <= 0.001) return
  if (phase === 'inhale') {
    playBowlTone(ctx, 261.63, 0, 1.5, amp)
    playBowlTone(ctx, 392.0, 0.14, 1.65, amp * 0.88)
  } else if (phase === 'holdIn') {
    playBowlTone(ctx, 440.0, 0, 1.35, amp * 0.78)
  } else if (phase === 'exhale') {
    playBowlTone(ctx, 261.63, 0, 1.4, amp * 0.72)
    playBowlTone(ctx, 174.61, 0.12, 1.85, amp * 0.95)
  } else if (phase === 'holdOut') {
    playBowlTone(ctx, 146.83, 0, 1.4, amp * 0.68)
  } else {
    playBowlTone(ctx, 261.63, 0, 2.2, amp * 0.85)
    playBowlTone(ctx, 329.63, 0.16, 2.2, amp * 0.75)
    playBowlTone(ctx, 392.0, 0.32, 2.4, amp * 0.8)
    playBowlTone(ctx, 523.25, 0.5, 2.6, amp * 0.65)
  }
}

interface PacerFrame {
  phaseIndex: number
  phaseElapsed: number
  totalElapsed: number
  completedCycles: number
  breathLevel: number
}

export function BreathingPaceTimerTool() {
  const copy = useLocalizedCopy(COPY)

  const [presetId, setPresetId] = useState<PresetId>('box')
  const [customPattern, setCustomPattern] = useState<BreathPattern>({
    inhale: 4,
    holdIn: 2,
    exhale: 6,
    holdOut: 2,
  })
  const [targetMode, setTargetMode] = useState<SessionTargetMode>('5')
  const [customMinutes, setCustomMinutes] = useState<number>(8)
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(true)
  const [breathNoiseEnabled, setBreathNoiseEnabled] = useState<boolean>(false)
  const [volume, setVolume] = useState<number>(65)

  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [isCompleted, setIsCompleted] = useState<boolean>(false)
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false)
  const [fallbackFullscreen, setFallbackFullscreen] = useState<boolean>(false)
  const [frame, setFrame] = useState<PacerFrame>({
    phaseIndex: 0,
    phaseElapsed: 0,
    totalElapsed: 0,
    completedCycles: 0,
    breathLevel: 0.32,
  })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const audioRef = useRef<BreathAudioEngine | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastTsRef = useRef<number | null>(null)
  const engineStateRef = useRef<PacerFrame>({
    phaseIndex: 0,
    phaseElapsed: 0,
    totalElapsed: 0,
    completedCycles: 0,
    breathLevel: 0.32,
  })

  const audioPrefsRef = useRef({ chimeEnabled, breathNoiseEnabled, volume })
  audioPrefsRef.current = { chimeEnabled, breathNoiseEnabled, volume }

  const activePattern = useMemo<BreathPattern>(() => {
    if (presetId === 'custom') return customPattern
    return PRESETS.find((p) => p.id === presetId)?.pattern ?? PRESETS[0].pattern
  }, [presetId, customPattern])

  const activePhases = useMemo(() => buildActivePhases(activePattern), [activePattern])
  const cycleSeconds = useMemo(
    () => activePhases.reduce((sum, p) => sum + p.duration, 0),
    [activePhases],
  )
  const breathsPerMin = cycleSeconds > 0 ? 60 / cycleSeconds : 0

  const targetSeconds = useMemo(() => {
    if (targetMode === 'endless') return 0
    if (targetMode === 'custom') return clamp(customMinutes, 1, 20) * 60
    return Number(targetMode) * 60
  }, [targetMode, customMinutes])

  const ensureAudioEngine = useCallback((): BreathAudioEngine | null => {
    if (audioRef.current) {
      if (audioRef.current.ctx.state === 'suspended') {
        void audioRef.current.ctx.resume().catch(() => {})
      }
      return audioRef.current
    }
    const Ctor = getAudioContextConstructor()
    if (!Ctor) return null
    try {
      const ctx = new Ctor()
      const noiseSource = ctx.createBufferSource()
      noiseSource.buffer = createPinkNoiseBuffer(ctx)
      noiseSource.loop = true
      const noiseFilter = ctx.createBiquadFilter()
      noiseFilter.type = 'bandpass'
      noiseFilter.frequency.value = 380
      noiseFilter.Q.value = 1.2
      const noiseGain = ctx.createGain()
      noiseGain.gain.value = 0
      noiseSource.connect(noiseFilter).connect(noiseGain).connect(ctx.destination)
      noiseSource.start()
      const engine: BreathAudioEngine = { ctx, noiseGain, noiseFilter, noiseSource }
      audioRef.current = engine
      return engine
    } catch {
      return null
    }
  }, [])

  const silenceBreathNoise = useCallback(() => {
    const engine = audioRef.current
    if (!engine) return
    const now = engine.ctx.currentTime
    engine.noiseGain.gain.cancelScheduledValues(now)
    engine.noiseGain.gain.setTargetAtTime(0, now, 0.08)
  }, [])

  const resetSession = useCallback(() => {
    setIsRunning(false)
    setIsCompleted(false)
    lastTsRef.current = null
    const initial: PacerFrame = {
      phaseIndex: 0,
      phaseElapsed: 0,
      totalElapsed: 0,
      completedCycles: 0,
      breathLevel: 0.32,
    }
    engineStateRef.current = initial
    setFrame(initial)
    silenceBreathNoise()
  }, [silenceBreathNoise])

  const handleToggleRun = useCallback(() => {
    if (isRunning) {
      setIsRunning(false)
      lastTsRef.current = null
      silenceBreathNoise()
      return
    }
    const engine = ensureAudioEngine()
    const startingFresh = isCompleted || engineStateRef.current.totalElapsed === 0
    if (isCompleted) {
      const fresh: PacerFrame = {
        phaseIndex: 0,
        phaseElapsed: 0,
        totalElapsed: 0,
        completedCycles: 0,
        breathLevel: 0,
      }
      engineStateRef.current = fresh
      setFrame(fresh)
      setIsCompleted(false)
    }
    if (startingFresh && engine && audioPrefsRef.current.chimeEnabled) {
      triggerPhaseChime(engine.ctx, activePhases[0]?.key ?? 'inhale', audioPrefsRef.current.volume / 100)
    }
    lastTsRef.current = null
    setIsRunning(true)
  }, [activePhases, ensureAudioEngine, isCompleted, isRunning, silenceBreathNoise])

  const handleSelectPreset = useCallback(
    (id: PresetId) => {
      setPresetId(id)
      resetSession()
    },
    [resetSession],
  )

  const handleCustomPhaseChange = useCallback(
    (key: PhaseKey, rawValue: number, min: number, max: number) => {
      const next = Math.round(clamp(rawValue, min, max) * 2) / 2
      setPresetId('custom')
      setCustomPattern((prev) => ({ ...prev, [key]: next }))
      resetSession()
    },
    [resetSession],
  )

  const handleToggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen()
        } catch {
          // ignore exit failure
        }
      }
      setFallbackFullscreen(false)
      setIsFullscreen(false)
      return
    }
    const el = stageRef.current
    if (el && typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen()
        setIsFullscreen(true)
        return
      } catch {
        // fall through to fixed overlay focus mode
      }
    }
    setFallbackFullscreen(true)
    setIsFullscreen(true)
  }, [isFullscreen])

  // Sync native Fullscreen API exit (e.g. pressing Escape)
  useEffect(() => {
    if (typeof document === 'undefined') return
    const onFsChange = () => {
      const nativeActive = Boolean(document.fullscreenElement)
      if (!nativeActive) {
        setIsFullscreen(fallbackFullscreen)
      } else {
        setIsFullscreen(true)
      }
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [fallbackFullscreen])

  // Keyboard shortcuts: Space to Start/Pause, R to Reset, Escape to exit fallback fullscreen
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && fallbackFullscreen) {
        setFallbackFullscreen(false)
        setIsFullscreen(false)
        return
      }
      if (isTypingElement(e.target)) return
      if (e.code === 'Space') {
        e.preventDefault()
        handleToggleRun()
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        resetSession()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fallbackFullscreen, handleToggleRun, resetSession])

  // requestAnimationFrame loop while running
  useEffect(() => {
    if (!isRunning || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return
    }
    let active = true

    const tick = (now: number) => {
      if (!active) return
      if (lastTsRef.current === null) {
        lastTsRef.current = now
      }
      const dt = Math.min(0.1, Math.max(0, (now - lastTsRef.current) / 1000))
      lastTsRef.current = now

      const prev = engineStateRef.current
      let phaseIndex = prev.phaseIndex % activePhases.length
      let phaseElapsed = prev.phaseElapsed + dt
      const totalElapsed = prev.totalElapsed + dt
      let completedCycles = prev.completedCycles
      let transitionedKey: PhaseKey | null = null

      while (phaseElapsed >= activePhases[phaseIndex].duration) {
        phaseElapsed -= activePhases[phaseIndex].duration
        phaseIndex += 1
        if (phaseIndex >= activePhases.length) {
          phaseIndex = 0
          completedCycles += 1
        }
        transitionedKey = activePhases[phaseIndex].key
      }

      const currentPhase = activePhases[phaseIndex]
      const progress = currentPhase.duration > 0 ? phaseElapsed / currentPhase.duration : 0
      const breathLevel = computeBreathLevel(currentPhase.key, progress)

      if (targetSeconds > 0 && totalElapsed >= targetSeconds) {
        const doneFrame: PacerFrame = {
          phaseIndex,
          phaseElapsed,
          totalElapsed: targetSeconds,
          completedCycles,
          breathLevel: 0.35,
        }
        engineStateRef.current = doneFrame
        setFrame(doneFrame)
        setIsRunning(false)
        setIsCompleted(true)
        silenceBreathNoise()
        const eng = audioRef.current
        if (eng && audioPrefsRef.current.chimeEnabled) {
          triggerPhaseChime(eng.ctx, 'complete', audioPrefsRef.current.volume / 100)
        }
        return
      }

      const nextFrame: PacerFrame = {
        phaseIndex,
        phaseElapsed,
        totalElapsed,
        completedCycles,
        breathLevel,
      }
      engineStateRef.current = nextFrame
      setFrame(nextFrame)

      const eng = audioRef.current
      if (eng) {
        const prefs = audioPrefsRef.current
        if (transitionedKey && prefs.chimeEnabled) {
          triggerPhaseChime(eng.ctx, transitionedKey, prefs.volume / 100)
        }
        const audioNow = eng.ctx.currentTime
        if (prefs.breathNoiseEnabled && prefs.volume > 0) {
          const isMoving = currentPhase.key === 'inhale' || currentPhase.key === 'exhale'
          const env = isMoving ? Math.sin(clamp(progress, 0, 1) * Math.PI) : 0
          const targetGain = env * (prefs.volume / 100) * 0.2
          const targetFreq = currentPhase.key === 'inhale' ? 280 + breathLevel * 360 : 220 + breathLevel * 300
          eng.noiseGain.gain.setTargetAtTime(targetGain, audioNow, 0.06)
          eng.noiseFilter.frequency.setTargetAtTime(targetFreq, audioNow, 0.08)
        } else {
          eng.noiseGain.gain.setTargetAtTime(0, audioNow, 0.06)
        }
      }

      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
    return () => {
      active = false
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [activePhases, isRunning, silenceBreathNoise, targetSeconds])

  // Clean up RAF and AudioContext on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current)
      }
      if (audioRef.current) {
        try {
          audioRef.current.noiseSource.stop()
        } catch {
          // already stopped
        }
        void audioRef.current.ctx.close().catch(() => {})
        audioRef.current = null
      }
    }
  }, [])

  const currentPhase = activePhases[frame.phaseIndex % activePhases.length] ?? activePhases[0]
  const phaseRemaining = Math.max(0, currentPhase.duration - frame.phaseElapsed)
  const phaseProgress = currentPhase.duration > 0 ? clamp(frame.phaseElapsed / currentPhase.duration, 0, 1) : 0
  const phaseColor = PHASE_COLORS[currentPhase.key]
  const hasStarted = frame.totalElapsed > 0

  const statusTone = isCompleted ? 'success' : isRunning ? 'accent' : 'neutral'
  const statusLabel = isCompleted
    ? copy.statusCompleted
    : isRunning
      ? copy.statusRunning
      : hasStarted
        ? copy.statusPaused
        : copy.statusReady

  const remainingSeconds = targetSeconds > 0 ? Math.max(0, targetSeconds - frame.totalElapsed) : 0
  const sessionProgressPct = targetSeconds > 0 ? Math.min(100, (frame.totalElapsed / targetSeconds) * 100) : 0

  // SVG geometry for layered geometric lotus halo & perimeter progress arc
  const ringRadius = 114
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringDashOffset = ringCircumference * (1 - (hasStarted ? phaseProgress : 0))
  const haloScale = 0.56 + frame.breathLevel * 0.44
  const petalAngles = [0, 45, 90, 135, 180, 225, 270, 315]
  const quadrantDots: Array<{ key: PhaseKey; cx: number; cy: number }> = [
    { key: 'inhale', cx: 140, cy: 26 },
    { key: 'holdIn', cx: 254, cy: 140 },
    { key: 'exhale', cx: 140, cy: 254 },
    { key: 'holdOut', cx: 26, cy: 140 },
  ]

  const activePresetMeta = copy.presets[presetId]
  const cadenceBadge =
    presetId === 'custom'
      ? `${formatNum(activePattern.inhale)}-${formatNum(activePattern.holdIn)}-${formatNum(activePattern.exhale)}-${formatNum(activePattern.holdOut)}`
      : (PRESETS.find((p) => p.id === presetId)?.cadenceLabel ?? '4-4-4-4')

  const handleTestChime = () => {
    const engine = ensureAudioEngine()
    if (!engine) return
    triggerPhaseChime(engine.ctx, currentPhase.key, volume / 100)
  }

  return (
    <div className="space-y-4">
      {/* Main Interactive Visual Pacer Stage */}
      <div
        ref={stageRef}
        className={cn(
          isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col items-center justify-center overflow-auto bg-[var(--pt-bg)] p-4 sm:p-8'
            : '',
        )}
      >
        <ToolPanel
          eyebrow={copy.eyebrowPacer}
          title={`${activePresetMeta.name} · ${cadenceBadge}`}
          className={cn(isFullscreen && 'w-full max-w-4xl border-2 p-6 sm:p-8')}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone={statusTone}>{statusLabel}</ToolBadge>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setChimeEnabled((v) => !v)}
                aria-label={copy.chimeToggle}
              >
                {chimeEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>{volume}%</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={() => void handleToggleFullscreen()}>
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                <span>{isFullscreen ? copy.exitFullscreen : copy.fullscreen}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="flex flex-col items-center py-2 sm:py-4">
            {/* Layered Geometric Lotus Breathing Ring SVG */}
            <div
              className={cn(
                'relative flex items-center justify-center select-none',
                isFullscreen ? 'h-80 w-80 sm:h-96 sm:w-96' : 'h-68 w-68 sm:h-76 sm:w-76',
              )}
            >
              <svg viewBox="0 0 280 280" className="h-full w-full overflow-visible" aria-hidden="true">
                {/* Outer ambient guide track */}
                <circle
                  cx="140"
                  cy="140"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--pt-border)"
                  strokeWidth="2.5"
                  opacity="0.45"
                />
                {/* Phase perimeter progress arc */}
                <circle
                  cx="140"
                  cy="140"
                  r={ringRadius}
                  fill="none"
                  stroke={phaseColor}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  transform="rotate(-90 140 140)"
                />
                {/* Expanding / contracting geometric lotus petals */}
                <g
                  transform={`translate(140 140) scale(${haloScale.toFixed(4)}) rotate(${(frame.breathLevel * 22).toFixed(2)})`}
                >
                  {petalAngles.map((deg) => (
                    <ellipse
                      key={deg}
                      cx="0"
                      cy="-42"
                      rx="26"
                      ry="48"
                      transform={`rotate(${deg})`}
                      fill={phaseColor}
                      fillOpacity="0.11"
                      stroke={phaseColor}
                      strokeOpacity="0.32"
                      strokeWidth="1.2"
                    />
                  ))}
                  <circle
                    cx="0"
                    cy="0"
                    r="62"
                    fill={phaseColor}
                    fillOpacity="0.14"
                    stroke={phaseColor}
                    strokeOpacity="0.55"
                    strokeWidth="2"
                  />
                </g>
                {/* Inner calm core disk for crisp readability */}
                <circle
                  cx="140"
                  cy="140"
                  r="52"
                  fill="var(--pt-surface-elevated)"
                  stroke={phaseColor}
                  strokeWidth="2"
                  strokeOpacity="0.7"
                />
                {/* 4-phase perimeter indicator dots */}
                {quadrantDots.map((dot) => {
                  const duration = activePattern[dot.key]
                  const enabled = duration > 0
                  const isActive = enabled && currentPhase.key === dot.key && (isRunning || hasStarted)
                  return (
                    <g key={dot.key}>
                      {isActive && (
                        <circle
                          cx={dot.cx}
                          cy={dot.cy}
                          r="10"
                          fill={PHASE_COLORS[dot.key]}
                          fillOpacity="0.22"
                        />
                      )}
                      <circle
                        cx={dot.cx}
                        cy={dot.cy}
                        r={isActive ? 5.5 : 4}
                        fill={
                          !enabled
                            ? 'var(--pt-surface-alt)'
                            : isActive
                              ? PHASE_COLORS[dot.key]
                              : 'var(--pt-surface-elevated)'
                        }
                        stroke={enabled ? PHASE_COLORS[dot.key] : 'var(--pt-border)'}
                        strokeWidth={isActive ? 2.5 : 1.5}
                        opacity={enabled ? 1 : 0.45}
                      />
                    </g>
                  )
                })}
              </svg>

              {/* Center Instruction & Crisp Countdown */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className="pt-mono text-xs font-bold uppercase tracking-[0.18em]"
                  style={{ color: isCompleted ? 'var(--pt-success)' : phaseColor }}
                >
                  {isCompleted ? copy.statusCompleted : copy.phases[currentPhase.key]}
                </span>
                <span className="pt-mono mt-1 text-4xl font-bold tabular-nums leading-none text-[var(--pt-ink)] sm:text-5xl">
                  {isCompleted
                    ? '0.0'
                    : hasStarted || isRunning
                      ? phaseRemaining.toFixed(1)
                      : formatNum(currentPhase.duration)}
                </span>
                <span className="mt-1.5 text-[11px] font-medium text-[var(--pt-ink-muted)]">
                  {isCompleted
                    ? copy.completedPrompt
                    : isRunning
                      ? `${formatNum(currentPhase.duration)}${copy.secondsShort}`
                      : copy.readyPrompt}
                </span>
              </div>
            </div>

            {/* 4-Phase Timeline Pills */}
            <div className="mt-4 grid w-full max-w-lg grid-cols-4 gap-2">
              {PHASE_ORDER.map((key) => {
                const dur = activePattern[key]
                const active = dur > 0 && currentPhase.key === key && (isRunning || hasStarted) && !isCompleted
                return (
                  <div
                    key={key}
                    className={cn(
                      'flex flex-col items-center border px-2 py-1.5 text-center transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                      dur === 0 && 'opacity-45',
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: dur > 0 ? PHASE_COLORS[key] : 'var(--pt-border)' }}
                      />
                      <span className="text-[11px] font-semibold text-[var(--pt-ink)]">
                        {copy.phases[key]}
                      </span>
                    </div>
                    <span className="pt-mono mt-0.5 text-[11px] text-[var(--pt-ink-muted)]">
                      {dur > 0 ? `${formatNum(dur)}${copy.secondsShort}` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>

            {isCompleted && (
              <div className="mt-4 border border-[var(--pt-success)] bg-[var(--pt-surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--pt-ink)]">
                {copy.sessionDoneBanner}
              </div>
            )}

            {/* Primary Transport Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <ToolButton variant="primary" onClick={handleToggleRun} className="min-w-[124px]">
                {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isRunning ? copy.pause : hasStarted && !isCompleted ? copy.resume : copy.start}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                onClick={resetSession}
                disabled={!hasStarted && !isRunning && !isCompleted}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.reset}</span>
              </ToolButton>
            </div>

            <div className="mt-3 text-[11px] text-[var(--pt-ink-muted)]">{copy.shortcutsHint}</div>

            {/* Live Metrics Strip */}
            <div className="mt-5 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4">
              <StatTile
                label={copy.statsCycles}
                value={frame.completedCycles}
                sub={copy.statsCyclesSub(formatNum(cycleSeconds))}
              />
              <StatTile
                label={copy.statsBpm}
                value={breathsPerMin.toFixed(1)}
                sub={copy.statsBpmUnit}
              />
              <StatTile label={copy.statsElapsed} value={formatClock(frame.totalElapsed)} />
              <StatTile
                label={copy.statsRemaining}
                value={targetSeconds > 0 ? formatClock(remainingSeconds) : '∞'}
                sub={targetSeconds > 0 ? `${Math.round(sessionProgressPct)}%` : copy.endlessLabel}
              />
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* Presets & Custom Cadence + Audio / Session Target */}
      <div className="grid gap-4 lg:grid-cols-5">
        <ToolPanel
          eyebrow={copy.eyebrowPresets}
          title={copy.titlePresets}
          className="lg:col-span-3"
          actions={
            <ToolBadge tone="accent2">
              <Wind className="h-3 w-3" />
              <span>{cadenceBadge}</span>
            </ToolBadge>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {PRESETS.map((preset) => {
              const meta = copy.presets[preset.id]
              const selected = presetId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={cn(
                    'flex cursor-pointer flex-col items-start border p-3 text-left transition-colors',
                    selected
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-ink-muted)]',
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--pt-ink)]">{meta.name}</span>
                    <ToolBadge tone={selected ? 'accent' : 'neutral'}>{preset.cadenceLabel}</ToolBadge>
                  </div>
                  <span className="mt-1 text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                    {meta.desc}
                  </span>
                </button>
              )
            })}
          </div>

          {presetId === 'custom' && (
            <div className="mt-4 border-t border-[var(--pt-border)] pt-4">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-ink)]">
                <Sliders className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>{copy.customSlidersTitle}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { key: 'inhale', min: 1, max: 12 },
                    { key: 'holdIn', min: 0, max: 12 },
                    { key: 'exhale', min: 1, max: 16 },
                    { key: 'holdOut', min: 0, max: 12 },
                  ] as const
                ).map(({ key, min, max }) => (
                  <ToolField
                    key={key}
                    label={copy.phases[key]}
                    hint={`${min}–${max}${copy.secondsShort}`}
                    actions={
                      <ToolInput
                        type="number"
                        min={min}
                        max={max}
                        step={0.5}
                        value={customPattern[key]}
                        onChange={(e) =>
                          handleCustomPhaseChange(key, Number(e.target.value) || min, min, max)
                        }
                        className="w-18 py-1 text-right pt-mono text-xs"
                        aria-label={copy.phases[key]}
                      />
                    }
                  >
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={0.5}
                      value={customPattern[key]}
                      onChange={(e) => handleCustomPhaseChange(key, Number(e.target.value), min, max)}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                ))}
              </div>
            </div>
          )}
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.eyebrowAudio}
          title={copy.titleAudio}
          className="lg:col-span-2"
        >
          <div className="space-y-4">
            <ToolField label={copy.targetLabel}>
              <ToolSelect
                value={targetMode}
                onChange={(e) => {
                  setTargetMode(e.target.value as SessionTargetMode)
                  resetSession()
                }}
              >
                <option value="3">{copy.targetOptions['3']}</option>
                <option value="5">{copy.targetOptions['5']}</option>
                <option value="10">{copy.targetOptions['10']}</option>
                <option value="endless">{copy.targetOptions.endless}</option>
                <option value="custom">{copy.targetOptions.custom}</option>
              </ToolSelect>
            </ToolField>

            {targetMode === 'custom' && (
              <ToolField label={copy.customMinutesLabel} hint={`1–20 ${copy.minutesShort}`}>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={1}
                    value={customMinutes}
                    onChange={(e) => {
                      setCustomMinutes(clamp(Number(e.target.value), 1, 20))
                      resetSession()
                    }}
                    className="flex-1 accent-[var(--pt-accent)]"
                  />
                  <ToolInput
                    type="number"
                    min={1}
                    max={20}
                    value={customMinutes}
                    onChange={(e) => {
                      setCustomMinutes(clamp(Number(e.target.value) || 1, 1, 20))
                      resetSession()
                    }}
                    className="w-20 py-1.5 text-right pt-mono text-xs"
                  />
                </div>
              </ToolField>
            )}

            <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3.5">
              <ToolToggle
                checked={chimeEnabled}
                onChange={setChimeEnabled}
                label={copy.chimeToggle}
              />
              <ToolToggle
                checked={breathNoiseEnabled}
                onChange={(next) => {
                  setBreathNoiseEnabled(next)
                  if (!next) silenceBreathNoise()
                }}
                label={copy.breathNoiseToggle}
              />
            </div>

            <ToolField
              label={copy.volumeLabel}
              hint={`${volume}%`}
              actions={
                <ToolButton variant="ghost" size="sm" onClick={handleTestChime}>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{copy.testChime}</span>
                </ToolButton>
              }
            >
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={volume}
                onChange={(e) => setVolume(clamp(Number(e.target.value), 0, 100))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
