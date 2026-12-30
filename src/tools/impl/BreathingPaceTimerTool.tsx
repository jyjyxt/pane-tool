import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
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
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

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

const PHASE_LIMITS: readonly { key: PhaseKey; min: number; max: number }[] = [
  { key: 'inhale', min: 1, max: 12 },
  { key: 'holdIn', min: 0, max: 12 },
  { key: 'exhale', min: 1, max: 16 },
  { key: 'holdOut', min: 0, max: 12 },
]

const PHASE_COLORS: Record<PhaseKey, string> = {
  inhale: '#10A8CB',
  holdIn: '#8457EA',
  exhale: '#16A34A',
  holdOut: '#D97706',
}

interface CopySchema {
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
  soundOn: string
  soundOff: string
  settingsBtn: string
  settingsTitle: string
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
  shortcutsHint: string
  sessionDoneBanner: string
}

const COPY: Record<LocaleId, CopySchema> = {
  en: {
    statusReady: 'Ready',
    statusRunning: 'Breathing',
    statusPaused: 'Paused',
    statusCompleted: 'Completed',
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    fullscreen: 'Focus Mode',
    exitFullscreen: 'Exit Focus',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    settingsBtn: 'Cadence & Audio Settings',
    settingsTitle: 'Cadence, Session & Audio',
    readyPrompt: 'Press Start or Space',
    completedPrompt: 'Session Complete',
    phases: { inhale: 'Inhale', holdIn: 'Hold', exhale: 'Exhale', holdOut: 'Rest' },
    presets: {
      box: { name: 'Box Breathing', desc: 'Focus & stress reset (4-4-4-4)' },
      relax478: { name: '4-7-8 Relaxing', desc: 'Sleep & nervous system calm' },
      coherent: { name: 'Coherent / Resonant', desc: 'HRV balance (~5.5 breaths/min)' },
      energizing: { name: 'Energizing Morning', desc: 'Gentle alertness boost (4-2-4)' },
      sigh: { name: 'Physiological Sigh', desc: 'Rapid calm down (3-1-6)' },
      custom: { name: 'Custom', desc: 'Tune every phase & target duration' },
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
    statsCycles: 'Cycles',
    shortcutsHint: 'Space: Start / Pause · R: Reset · F: Focus Mode',
    sessionDoneBanner: 'Well done — your guided breathing session is complete.',
  },
  'zh-CN': {
    statusReady: '就绪',
    statusRunning: '练习中',
    statusPaused: '已暂停',
    statusCompleted: '已完成',
    start: '开始',
    pause: '暂停',
    resume: '继续',
    reset: '重置',
    fullscreen: '全屏专注',
    exitFullscreen: '退出全屏',
    soundOn: '音效开',
    soundOff: '已静音',
    settingsBtn: '节律与音频设置',
    settingsTitle: '自定义节律、时长与音频',
    readyPrompt: '点击开始或按空格键',
    completedPrompt: '本次练习已完成',
    phases: { inhale: '吸气', holdIn: '屏息', exhale: '呼气', holdOut: '静息' },
    presets: {
      box: { name: '箱式呼吸', desc: '专注与压力重置 (4-4-4-4)' },
      relax478: { name: '4-7-8 放松', desc: '助眠与副交感神经放松' },
      coherent: { name: '共振呼吸', desc: '心率变异性平衡 (~5.5 次/分)' },
      energizing: { name: '晨间唤醒', desc: '温和提神提升清醒度 (4-2-4)' },
      sigh: { name: '生理性叹息', desc: '快速平复焦虑与紧绷 (3-1-6)' },
      custom: { name: '自定义', desc: '自由设定四段秒数与练习时长' },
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
    statsCycles: '轮次',
    shortcutsHint: 'Space：开始 / 暂停 · R：重置 · F：全屏专注',
    sessionDoneBanner: '很棒！本次呼吸引导练习已顺利完成。',
  },
  ja: {
    statusReady: '待機中',
    statusRunning: '呼吸中',
    statusPaused: '一時停止',
    statusCompleted: '完了',
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    reset: 'リセット',
    fullscreen: '全画面集中',
    exitFullscreen: '全画面終了',
    soundOn: '音声オン',
    soundOff: 'ミュート',
    settingsBtn: 'リズムと音声設定',
    settingsTitle: 'カスタムリズム・目標・音声',
    readyPrompt: '開始または Space キー',
    completedPrompt: 'セッション完了',
    phases: { inhale: '吸う', holdIn: '止める', exhale: '吐く', holdOut: '休む' },
    presets: {
      box: { name: 'ボックス呼吸', desc: '集中とストレスリセット (4-4-4-4)' },
      relax478: { name: '4-7-8 リラックス', desc: '入眠と自律神経の鎮静' },
      coherent: { name: 'コヒーレント', desc: 'HRV 調和 (~5.5 回/分)' },
      energizing: { name: 'モーニング覚醒', desc: '穏やかな目覚め (4-2-4)' },
      sigh: { name: '生理的ため息', desc: '素早い鎮静と緊張緩和 (3-1-6)' },
      custom: { name: 'カスタム', desc: '各フェーズ秒数と目標時間を調整' },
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
    statsCycles: 'サイクル',
    shortcutsHint: 'Space：開始 / 一時停止 · R：リセット · F：全画面',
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

function parseHalfStep(raw: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseFloat(raw.trim())
  if (!Number.isFinite(parsed)) return fallback
  return Math.round(clamp(parsed, min, max) * 2) / 2
}

function parseClampedInt(raw: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(raw.trim(), 10)
  if (!Number.isFinite(parsed)) return fallback
  return clamp(parsed, min, max)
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

const PETAL_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const
const QUADRANT_DOTS: readonly { key: PhaseKey; cx: number; cy: number }[] = [
  { key: 'inhale', cx: 140, cy: 26 },
  { key: 'holdIn', cx: 254, cy: 140 },
  { key: 'exhale', cx: 140, cy: 254 },
  { key: 'holdOut', cx: 26, cy: 140 },
]
const RING_RADIUS = 114
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function BreathingPaceTimerTool() {
  const copy = useLocalizedCopy(COPY)

  const [presetId, setPresetId] = useState<PresetId>('box')
  const [customPattern, setCustomPattern] = useState<BreathPattern>({
    inhale: 4,
    holdIn: 2,
    exhale: 6,
    holdOut: 2,
  })
  const [customDrafts, setCustomDrafts] = useState<Record<PhaseKey, string>>({
    inhale: '4',
    holdIn: '2',
    exhale: '6',
    holdOut: '2',
  })
  const [targetMode, setTargetMode] = useState<SessionTargetMode>('5')
  const [customMinutes, setCustomMinutes] = useState<number>(8)
  const [customMinutesDraft, setCustomMinutesDraft] = useState<string>('8')
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(true)
  const [breathNoiseEnabled, setBreathNoiseEnabled] = useState<boolean>(false)
  const [volume, setVolume] = useState<number>(65)
  const [muted, setMuted] = useState<boolean>(false)
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false)

  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [isCompleted, setIsCompleted] = useState<boolean>(false)
  const [frame, setFrame] = useState<PacerFrame>({
    phaseIndex: 0,
    phaseElapsed: 0,
    totalElapsed: 0,
    completedCycles: 0,
    breathLevel: 0.32,
  })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const fullscreen = useFullscreenStage(stageRef)
  useWakeLock(isRunning || fullscreen.isFullscreen)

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

  const audioPrefsRef = useRef({ chimeEnabled, breathNoiseEnabled, volume, muted })
  audioPrefsRef.current = { chimeEnabled, breathNoiseEnabled, volume, muted }

  const activePattern = useMemo<BreathPattern>(() => {
    if (presetId === 'custom') return customPattern
    return PRESETS.find((p) => p.id === presetId)?.pattern ?? PRESETS[0].pattern
  }, [presetId, customPattern])

  const activePhases = useMemo(() => buildActivePhases(activePattern), [activePattern])

  const targetSeconds = useMemo(() => {
    if (targetMode === 'endless') return 0
    if (targetMode === 'custom') return clamp(customMinutes, 1, 20) * 60
    return Number(targetMode) * 60
  }, [targetMode, customMinutes])

  const ensureAudioEngine = useCallback((): BreathAudioEngine | null => {
    if (audioRef.current) {
      const state = audioRef.current.ctx.state as AudioContextState | 'interrupted'
      if (state === 'suspended' || state === 'interrupted') {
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
    if (
      startingFresh &&
      engine &&
      !audioPrefsRef.current.muted &&
      audioPrefsRef.current.chimeEnabled
    ) {
      triggerPhaseChime(
        engine.ctx,
        activePhases[0]?.key ?? 'inhale',
        audioPrefsRef.current.volume / 100,
      )
    }
    lastTsRef.current = null
    setIsRunning(true)
  }, [activePhases, ensureAudioEngine, isCompleted, isRunning, silenceBreathNoise])

  const handleToggleMute = useCallback(() => {
    const nextMuted = !muted
    setMuted(nextMuted)
    if (nextMuted) silenceBreathNoise()
  }, [muted, silenceBreathNoise])

  const handleSelectPreset = useCallback(
    (id: PresetId) => {
      setPresetId(id)
      if (id === 'custom') {
        setSettingsOpen(true)
      }
      resetSession()
    },
    [resetSession],
  )

  const applyCustomPhaseValue = useCallback(
    (key: PhaseKey, next: number) => {
      setPresetId('custom')
      setCustomPattern((prev) => ({ ...prev, [key]: next }))
      setCustomDrafts((prev) => ({ ...prev, [key]: formatNum(next) }))
      resetSession()
    },
    [resetSession],
  )

  // Keyboard shortcuts: Space to Start/Pause, R to Reset, F to Fullscreen
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (e.code === 'Space') {
        e.preventDefault()
        handleToggleRun()
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        resetSession()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen, handleToggleRun, resetSession])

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
        if (eng && !audioPrefsRef.current.muted && audioPrefsRef.current.chimeEnabled) {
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
        if (transitionedKey && !prefs.muted && prefs.chimeEnabled) {
          triggerPhaseChime(eng.ctx, transitionedKey, prefs.volume / 100)
        }
        const audioNow = eng.ctx.currentTime
        if (!prefs.muted && prefs.breathNoiseEnabled && prefs.volume > 0) {
          const isMoving = currentPhase.key === 'inhale' || currentPhase.key === 'exhale'
          const env = isMoving ? Math.sin(clamp(progress, 0, 1) * Math.PI) : 0
          const targetGain = env * (prefs.volume / 100) * 0.2
          const targetFreq =
            currentPhase.key === 'inhale' ? 280 + breathLevel * 360 : 220 + breathLevel * 300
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
  const phaseProgress =
    currentPhase.duration > 0 ? clamp(frame.phaseElapsed / currentPhase.duration, 0, 1) : 0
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
  const ringDashOffset = RING_CIRCUMFERENCE * (1 - (hasStarted ? phaseProgress : 0))
  const haloScale = 0.56 + frame.breathLevel * 0.44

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

  const isFullscreen = fullscreen.isFullscreen

  const lotusRingStage = (
    <div
      className={cn(
        'relative flex items-center justify-center select-none',
        isFullscreen
          ? 'h-[min(64vmin,500px)] w-[min(64vmin,500px)]'
          : 'aspect-square w-full max-w-[300px] sm:max-w-[350px] lg:max-w-[clamp(260px,calc(100svh-24.5rem),430px)]',
      )}
    >
      <svg viewBox="0 0 280 280" className="h-full w-full overflow-visible" aria-hidden="true">
        {/* Outer ambient guide track */}
        <circle
          cx="140"
          cy="140"
          r={RING_RADIUS}
          fill="none"
          stroke="var(--pt-border)"
          strokeWidth="2.5"
          opacity="0.45"
        />
        {/* Phase perimeter progress arc */}
        <circle
          cx="140"
          cy="140"
          r={RING_RADIUS}
          fill="none"
          stroke={phaseColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={ringDashOffset}
          transform="rotate(-90 140 140)"
        />
        {/* Expanding / contracting geometric lotus petals */}
        <g
          transform={`translate(140 140) scale(${haloScale.toFixed(4)}) rotate(${(frame.breathLevel * 22).toFixed(2)})`}
        >
          {PETAL_ANGLES.map((deg) => (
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
        {QUADRANT_DOTS.map((dot) => {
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

      {/* Center Clickable Phase & Countdown Readout */}
      <button
        type="button"
        onClick={handleToggleRun}
        aria-label={isRunning ? copy.pause : copy.start}
        className="absolute inset-[18%] flex cursor-pointer flex-col items-center justify-center rounded-full px-4 text-center transition-transform active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
      >
        <span
          className="pt-mono text-xs font-bold uppercase tracking-[0.18em]"
          style={{ color: isCompleted ? 'var(--pt-success)' : phaseColor }}
        >
          {isCompleted ? copy.statusCompleted : copy.phases[currentPhase.key]}
        </span>
        <span
          className={cn(
            'pt-mono mt-1 font-bold leading-none tabular-nums text-[var(--pt-ink)]',
            isFullscreen
              ? 'text-[clamp(3rem,9vmin,5rem)]'
              : 'text-[clamp(2.25rem,5.5vw,3.25rem)]',
          )}
        >
          {isCompleted
            ? '0.0'
            : hasStarted || isRunning
              ? phaseRemaining.toFixed(1)
              : formatNum(currentPhase.duration)}
        </span>
        <span className="mt-1.5 text-xs font-medium text-[var(--pt-ink-muted)]">
          {isCompleted
            ? copy.completedPrompt
            : isRunning
              ? `${formatNum(currentPhase.duration)}${copy.secondsShort}`
              : copy.readyPrompt}
        </span>
      </button>
    </div>
  )

  const phasePills = (
    <div className="grid w-full max-w-md grid-cols-4 gap-1.5">
      {PHASE_ORDER.map((key) => {
        const dur = activePattern[key]
        const active =
          dur > 0 && currentPhase.key === key && (isRunning || hasStarted) && !isCompleted
        return (
          <div
            key={key}
            className={cn(
              'flex flex-col items-center rounded-[var(--pt-radius-input)] border px-2 py-1 text-center transition-colors',
              active
                ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
              dur === 0 && 'opacity-45',
            )}
          >
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: dur > 0 ? PHASE_COLORS[key] : 'var(--pt-border)' }}
              />
              <span className="text-xs font-semibold text-[var(--pt-ink)]">
                {copy.phases[key]}
              </span>
            </div>
            <span className="pt-mono mt-0.5 text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
              {dur > 0 ? `${formatNum(dur)}${copy.secondsShort}` : '—'}
            </span>
          </div>
        )
      })}
    </div>
  )

  const transportControls = (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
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
  )

  const completedBanner = isCompleted && (
    <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-success)] bg-[var(--pt-surface-elevated)] px-4 py-1.5 text-xs font-medium text-[var(--pt-ink)]">
      {copy.sessionDoneBanner}
    </div>
  )

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !isFullscreen && 'lg:flex lg:min-h-[calc(100svh-11rem)] lg:flex-col',
          isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        {isFullscreen ? (
          <>
            <div className="flex w-full flex-col items-center justify-center gap-4">
              <div className="flex flex-wrap items-center justify-center gap-2 pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-muted)]">
                <ToolBadge tone={statusTone}>{statusLabel}</ToolBadge>
                <ToolBadge tone="accent2">
                  {activePresetMeta.name} · {cadenceBadge}
                </ToolBadge>
                <span>
                  {copy.statsCycles} {frame.completedCycles} · {formatClock(frame.totalElapsed)} /{' '}
                  {targetSeconds > 0 ? formatClock(remainingSeconds) : '∞'}
                </span>
              </div>

              {lotusRingStage}
              {phasePills}
              {completedBanner}
              {transportControls}
            </div>

            <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3">
              <div className="pt-panel flex items-center gap-1.5 px-2.5 py-1.5">
                <ToolButton variant="ghost" size="sm" onClick={handleToggleMute}>
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  <span>{muted ? copy.soundOff : copy.soundOn}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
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
                <ToolBadge tone={statusTone}>{statusLabel}</ToolBadge>
                <ToolBadge tone="accent2">
                  {activePresetMeta.name} · {cadenceBadge}
                </ToolBadge>
                <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  {copy.statsCycles} {frame.completedCycles} · {formatClock(frame.totalElapsed)} /{' '}
                  {targetSeconds > 0 ? formatClock(remainingSeconds) : '∞'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handleToggleMute}
                  aria-label={muted ? copy.soundOff : copy.soundOn}
                  title={muted ? copy.soundOff : copy.soundOn}
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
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
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Progressive Settings Tray (toggled by ⚙ button or Custom pill) */}
            {settingsOpen && (
              <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">{copy.settingsTitle}</span>
                  <button
                    type="button"
                    aria-label={copy.settingsBtn}
                    onClick={() => setSettingsOpen(false)}
                    className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Custom 4-Phase Sliders */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[var(--pt-ink-soft)]">
                    {copy.customSlidersTitle}
                  </span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {PHASE_LIMITS.map(({ key, min, max }) => (
                      <ToolField
                        key={key}
                        label={copy.phases[key]}
                        hint={`${min}–${max}${copy.secondsShort}`}
                        actions={
                          <ToolInput
                            size="sm"
                            type="number"
                            inputMode="decimal"
                            min={min}
                            max={max}
                            step={0.5}
                            value={customDrafts[key]}
                            onChange={(e) =>
                              setCustomDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            onBlur={() => {
                              const v = parseHalfStep(
                                customDrafts[key],
                                min,
                                max,
                                customPattern[key],
                              )
                              setCustomDrafts((prev) => ({ ...prev, [key]: formatNum(v) }))
                              if (v !== customPattern[key] || presetId !== 'custom') {
                                applyCustomPhaseValue(key, v)
                              }
                            }}
                            className="w-18 pt-mono text-right text-xs"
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
                          onChange={(e) => {
                            const next = Math.round(clamp(Number(e.target.value), min, max) * 2) / 2
                            applyCustomPhaseValue(key, next)
                          }}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    ))}
                  </div>
                </div>

                {/* Session Target & Audio Controls */}
                <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-3 lg:grid-cols-2">
                  <div className="space-y-2.5">
                    <ToolField label={copy.targetLabel}>
                      <ToolSelect
                        size="sm"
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
                              const next = clamp(Number(e.target.value), 1, 20)
                              setCustomMinutes(next)
                              setCustomMinutesDraft(String(next))
                              resetSession()
                            }}
                            className="flex-1 accent-[var(--pt-accent)]"
                          />
                          <ToolInput
                            size="sm"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={20}
                            value={customMinutesDraft}
                            onChange={(e) => setCustomMinutesDraft(e.target.value)}
                            onBlur={() => {
                              const v = parseClampedInt(customMinutesDraft, 1, 20, customMinutes)
                              setCustomMinutesDraft(String(v))
                              if (v !== customMinutes) {
                                setCustomMinutes(v)
                                resetSession()
                              }
                            }}
                            className="w-20 pt-mono text-right text-xs"
                          />
                        </div>
                      </ToolField>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                </div>
              </div>
            )}

            {/* Centered Lotus Breathing Stage */}
            <div className="flex flex-col items-center py-1 lg:my-auto">
              {lotusRingStage}

              {/* Compact 4-Phase Timeline Pills */}
              <div className="mt-3 w-full flex justify-center">{phasePills}</div>

              {completedBanner && <div className="mt-3">{completedBanner}</div>}

              {/* Primary Transport Controls */}
              <div className="mt-4">{transportControls}</div>

              {/* Single-Row Preset Pills Strip */}
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                {PRESETS.map((preset) => {
                  const meta = copy.presets[preset.id]
                  const selected = presetId === preset.id
                  const isCustom = preset.id === 'custom'
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={selected}
                      title={meta.desc}
                      onClick={() => handleSelectPreset(preset.id)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all active:scale-95',
                        selected
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : isCustom
                            ? 'border-dashed border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {meta.name}
                    </button>
                  )
                })}
              </div>
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Shortcuts Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.shortcutsHint}</p>
    </div>
  )
}
