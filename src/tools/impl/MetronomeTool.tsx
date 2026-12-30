import {
  Hand,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  MetronomeDialStage,
  type MetronomeBeatLevel,
} from '#/tools/time/MetronomeDialStage'
import { isTypingTarget } from '#/tools/time/timeFormat'
import {
  useFullscreenStage,
  useWakeLock,
} from '#/tools/time/useFullscreenWakeLock'

type SoundTimbre = 'woodblock' | 'classic' | 'rimshot' | 'soft'
type Subdivision = 1 | 2 | 3 | 4

interface TimeSignature {
  label: string
  beats: number
  unit: number
  defaultPattern: MetronomeBeatLevel[]
}

const TIME_SIGNATURES: readonly TimeSignature[] = [
  { label: '2/4', beats: 2, unit: 4, defaultPattern: ['accent', 'normal'] },
  { label: '3/4', beats: 3, unit: 4, defaultPattern: ['accent', 'normal', 'normal'] },
  { label: '4/4', beats: 4, unit: 4, defaultPattern: ['accent', 'normal', 'normal', 'normal'] },
  {
    label: '5/4',
    beats: 5,
    unit: 4,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal'],
  },
  {
    label: '6/8',
    beats: 6,
    unit: 8,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal', 'normal'],
  },
  {
    label: '7/8',
    beats: 7,
    unit: 8,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal', 'accent', 'normal'],
  },
  {
    label: '9/8',
    beats: 9,
    unit: 8,
    defaultPattern: [
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
    ],
  },
  {
    label: '12/8',
    beats: 12,
    unit: 8,
    defaultPattern: [
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
    ],
  },
]

// The 4 everyday meters covering 95% of practice sessions (2/4, 3/4, 4/4, 6/8)
const CORE_SIG_INDICES = [0, 1, 2, 4] as const
const TEMPO_PRESETS = [60, 72, 84, 96, 108, 120, 144, 160, 180] as const

const SUBDIVISIONS: ReadonlyArray<{ value: Subdivision; glyph: string }> = [
  { value: 1, glyph: '♩' },
  { value: 2, glyph: '♫' },
  { value: 3, glyph: '³' },
  { value: 4, glyph: '♬' },
]

function getTempoMarking(bpm: number): string {
  if (bpm < 40) return 'Grave'
  if (bpm < 60) return 'Largo'
  if (bpm < 66) return 'Larghetto'
  if (bpm < 76) return 'Adagio'
  if (bpm < 108) return 'Andante'
  if (bpm < 120) return 'Moderato'
  if (bpm < 156) return 'Allegro'
  if (bpm < 176) return 'Vivace'
  if (bpm < 200) return 'Presto'
  return 'Prestissimo'
}

function scheduleClick(
  ctx: AudioContext,
  time: number,
  level: MetronomeBeatLevel | 'sub',
  timbre: SoundTimbre,
  volume: number,
) {
  if (level === 'mute' || volume <= 0) return

  const gain = ctx.createGain()
  const peak =
    volume * (level === 'accent' ? 1.0 : level === 'normal' ? 0.65 : 0.34)

  if (timbre === 'woodblock') {
    const osc = ctx.createOscillator()
    const baseFreq = level === 'accent' ? 1180 : level === 'normal' ? 840 : 620
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(baseFreq, time)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, time + 0.035)
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.linearRampToValueAtTime(peak, time + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.055)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.06)
    return
  }

  if (timbre === 'rimshot') {
    const osc = ctx.createOscillator()
    osc.type = 'square'
    const freq = level === 'accent' ? 1650 : level === 'normal' ? 1120 : 880
    osc.frequency.setValueAtTime(freq, time)
    osc.frequency.exponentialRampToValueAtTime(220, time + 0.025)
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.linearRampToValueAtTime(peak * 0.75, time + 0.0015)
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.032)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.035)
    return
  }

  if (timbre === 'soft') {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(
      level === 'accent' ? 880 : level === 'normal' ? 660 : 520,
      time,
    )
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.linearRampToValueAtTime(peak * 0.8, time + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.08)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.085)
    return
  }

  // Classic digital beep
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(
    level === 'accent' ? 1500 : level === 'normal' ? 1000 : 750,
    time,
  )
  gain.gain.setValueAtTime(0.001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.045)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(time)
  osc.stop(time + 0.05)
}

const COPY: Record<
  LocaleId,
  {
    startBtn: string
    stopBtn: string
    tapBtn: string
    tapShort: string
    measurePrefix: string
    settingsTitle: string
    settingsBtn: string
    fullscreen: string
    exitFullscreen: string
    mute: string
    unmute: string
    keepAwake: string
    wakeActive: string
    timeSigLabel: string
    subdivTitles: Record<Subdivision, string>
    soundLabel: string
    soundOptions: Record<SoundTimbre, string>
    volumeLabel: string
    presetsLabel: string
    dragHint: string
    beatCycleTitle: string
    dialAriaLabel: string
    bpmMinusAria: string
    bpmPlusAria: string
    shortcutsHint: string
  }
> = {
  en: {
    startBtn: 'Start',
    stopBtn: 'Stop',
    tapBtn: 'Tap Tempo',
    tapShort: 'Tap',
    measurePrefix: 'Bar',
    settingsTitle: 'Meter, Sound & Practice',
    settingsBtn: 'Settings',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    mute: 'Muted',
    unmute: 'Sound',
    keepAwake: 'Keep screen awake while practicing',
    wakeActive: 'Awake',
    timeSigLabel: 'Time Signature',
    subdivTitles: {
      1: 'Quarter notes (1×)',
      2: 'Eighth notes (2×)',
      3: 'Triplets (3×)',
      4: 'Sixteenth notes (4×)',
    },
    soundLabel: 'Click Sound (tap to preview)',
    soundOptions: {
      woodblock: 'Woodblock',
      classic: 'Classic',
      rimshot: 'Rimshot',
      soft: 'Soft Pulse',
    },
    volumeLabel: 'Volume',
    presetsLabel: 'Quick BPM',
    dragHint: 'Drag or scroll dial · Click beats to toggle Accent / Normal / Mute',
    beatCycleTitle: 'Click to cycle: Accent → Normal → Mute',
    dialAriaLabel: 'Metronome tempo dial (20 to 300 BPM)',
    bpmMinusAria: 'Decrease tempo by 1 BPM',
    bpmPlusAria: 'Increase tempo by 1 BPM',
    shortcutsHint: 'Space = Start/Stop · T = Tap Tempo · ↑/↓ = ±1 BPM · F = Fullscreen',
  },
  'zh-CN': {
    startBtn: '开始打拍',
    stopBtn: '停止',
    tapBtn: '敲击测速',
    tapShort: '测速',
    measurePrefix: '小节',
    settingsTitle: '拍号、音色与练琴设置',
    settingsBtn: '设置',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    mute: '已静音',
    unmute: '声音',
    keepAwake: '打拍期间保持屏幕常亮（谱架模式）',
    wakeActive: '防熄屏',
    timeSigLabel: '全部拍号',
    subdivTitles: {
      1: '四分音符 (1×)',
      2: '八分音符 (2×)',
      3: '三连音 (3×)',
      4: '十六分音符 (4×)',
    },
    soundLabel: '节拍音色（点选即试听）',
    soundOptions: {
      woodblock: '木鱼',
      classic: '经典电子',
      rimshot: '清脆鼓边',
      soft: '柔和脉冲',
    },
    volumeLabel: '音量',
    presetsLabel: '常用 BPM',
    dragHint: '拖动或滚轮调 BPM · 点击拍点切换 重拍 / 常规 / 静音',
    beatCycleTitle: '点击循环切换：重拍 → 常规 → 静音',
    dialAriaLabel: '节拍器速度旋钮（20 到 300 BPM）',
    bpmMinusAria: '速度减 1 BPM',
    bpmPlusAria: '速度加 1 BPM',
    shortcutsHint: '空格 = 启停 · T = 敲击测速 · ↑/↓ = ±1 BPM · F = 全屏',
  },
  ja: {
    startBtn: 'スタート',
    stopBtn: 'ストップ',
    tapBtn: 'タップテンポ',
    tapShort: 'タップ',
    measurePrefix: '小節',
    settingsTitle: '拍子・音色・練習設定',
    settingsBtn: '設定',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    mute: 'ミュート',
    unmute: '音声',
    keepAwake: '再生中は画面スリープを防止',
    wakeActive: 'スリープ防止',
    timeSigLabel: '拍子',
    subdivTitles: {
      1: '四分音符 (1×)',
      2: '八分音符 (2×)',
      3: '三連符 (3×)',
      4: '十六分音符 (4×)',
    },
    soundLabel: 'クリック音色（タップで試聴）',
    soundOptions: {
      woodblock: 'ウッドブロック',
      classic: 'クラシック',
      rimshot: 'リムショット',
      soft: 'ソフトパルス',
    },
    volumeLabel: '音量',
    presetsLabel: '定番 BPM',
    dragHint: 'ダイヤルをドラッグ・スクロール · 各拍タップで 強拍 / 通常 / 消音',
    beatCycleTitle: 'タップで切替：強拍 → 通常 → ミュート',
    dialAriaLabel: 'メトロノームテンポダイヤル（20〜300 BPM）',
    bpmMinusAria: 'テンポを1 BPM下げる',
    bpmPlusAria: 'テンポを1 BPM上げる',
    shortcutsHint: 'Space = 再生/停止 · T = タップテンポ · ↑/↓ = ±1 BPM · F = 全画面',
  },
}

export function MetronomeTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)

  const [bpm, setBpm] = useState(120)
  const [sigIndex, setSigIndex] = useState(2) // 4/4
  const [pattern, setPattern] = useState<MetronomeBeatLevel[]>(
    TIME_SIGNATURES[2].defaultPattern,
  )
  const [subdivision, setSubdivision] = useState<Subdivision>(1)
  const [timbre, setTimbre] = useState<SoundTimbre>('woodblock')
  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const [keepAwake, setKeepAwake] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [hudVisible, setHudVisible] = useState(true)
  const [tapPulse, setTapPulse] = useState(false)

  const [isPlaying, setIsPlaying] = useState(false)
  const [activeBeat, setActiveBeat] = useState(-1)
  const [activeSub, setActiveSub] = useState(0)
  const [measureCount, setMeasureCount] = useState(1)
  const [lastBeatPerfMs, setLastBeatPerfMs] = useState(0)
  const [totalBeatCount, setTotalBeatCount] = useState(0)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const timerIdRef = useRef<number | null>(null)
  const visualTimeoutsRef = useRef<Set<number>>(new Set())
  const nextNoteTimeRef = useRef(0)
  const measureRef = useRef(1)
  const beatInMeasureRef = useRef(0)
  const subInBeatRef = useRef(0)
  const totalBeatsRef = useRef(0)
  const tapTimesRef = useRef<number[]>([])
  const tapPulseTimerRef = useRef<number | null>(null)

  const liveRef = useRef({ bpm, pattern, subdivision, timbre, volume, muted })
  liveRef.current = { bpm, pattern, subdivision, timbre, volume, muted }

  const currentSig = TIME_SIGNATURES[sigIndex]
  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(
    keepAwake && (isPlaying || fullscreen.isFullscreen),
  )

  const clampBpm = (val: number) => Math.max(20, Math.min(300, Math.round(val)))

  const ensureAudioContext = useCallback((): AudioContext | null => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return null
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx()
      }
    } catch {
      return null
    }
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    return ctx
  }, [])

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

  useEffect(() => {
    const el = hudRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (!el) return
    el.inert = fullscreen.isFullscreen && !hudVisible
  }, [fullscreen.isFullscreen, hudVisible])

  const clearVisualTimeouts = useCallback(() => {
    for (const tid of visualTimeoutsRef.current) {
      window.clearTimeout(tid)
    }
    visualTimeoutsRef.current.clear()
  }, [])

  const stop = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current)
      timerIdRef.current = null
    }
    clearVisualTimeouts()
    setIsPlaying(false)
    setActiveBeat(-1)
    setActiveSub(0)
    setLastBeatPerfMs(0)
  }, [clearVisualTimeouts])

  const start = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current)
      timerIdRef.current = null
    }
    clearVisualTimeouts()

    const ctx = ensureAudioContext()
    if (!ctx) return

    measureRef.current = 1
    beatInMeasureRef.current = 0
    subInBeatRef.current = 0
    totalBeatsRef.current = 0
    setMeasureCount(1)
    setTotalBeatCount(0)
    nextNoteTimeRef.current = ctx.currentTime + 0.05
    setIsPlaying(true)

    const lookaheadMs = 25
    const scheduleAheadSec = 0.12

    const tick = () => {
      const c = audioCtxRef.current
      if (!c) return

      if (nextNoteTimeRef.current < c.currentTime - 0.15) {
        nextNoteTimeRef.current = c.currentTime + 0.05
      }

      let scheduledThisTick = 0
      while (
        nextNoteTimeRef.current < c.currentTime + scheduleAheadSec &&
        scheduledThisTick < 32
      ) {
        scheduledThisTick += 1
        const {
          bpm: curBpm,
          pattern: curPattern,
          subdivision: curSub,
          timbre: curTimbre,
          volume: curVol,
          muted: isMuted,
        } = liveRef.current

        if (subInBeatRef.current >= curSub) {
          subInBeatRef.current = 0
          beatInMeasureRef.current += 1
        }
        if (beatInMeasureRef.current >= curPattern.length) {
          beatInMeasureRef.current = 0
          measureRef.current += 1
        }

        const beatIdx = beatInMeasureRef.current
        const subIdx = subInBeatRef.current
        const currentMeasure = measureRef.current
        const scheduledTime = nextNoteTimeRef.current

        const level = subIdx === 0 ? (curPattern[beatIdx] ?? 'normal') : 'sub'
        if (!isMuted) {
          scheduleClick(c, scheduledTime, level, curTimbre, curVol)
        }

        const isMainBeat = subIdx === 0
        const hitCount = isMainBeat ? ++totalBeatsRef.current : totalBeatsRef.current
        const delayMs = Math.max(0, (scheduledTime - c.currentTime) * 1000)

        const tid = window.setTimeout(() => {
          visualTimeoutsRef.current.delete(tid)
          setActiveBeat(beatIdx)
          setActiveSub(subIdx)
          setMeasureCount(currentMeasure)
          if (isMainBeat) {
            setLastBeatPerfMs(performance.now())
            setTotalBeatCount(hitCount)
          }
        }, delayMs)
        visualTimeoutsRef.current.add(tid)

        const secPerBeat = 60 / curBpm
        nextNoteTimeRef.current += secPerBeat / curSub

        subInBeatRef.current += 1
        if (subInBeatRef.current >= curSub) {
          subInBeatRef.current = 0
          beatInMeasureRef.current += 1
          if (beatInMeasureRef.current >= curPattern.length) {
            beatInMeasureRef.current = 0
            measureRef.current += 1
          }
        }
      }
    }

    tick()
    timerIdRef.current = window.setInterval(tick, lookaheadMs)
  }, [clearVisualTimeouts, ensureAudioContext])

  const togglePlay = useCallback(() => {
    if (isPlaying) stop()
    else start()
  }, [isPlaying, start, stop])

  const handleTapTempo = useCallback(() => {
    const now = performance.now()
    const recent = tapTimesRef.current.filter((t) => now - t < 2500)
    recent.push(now)
    if (recent.length > 8) recent.shift()
    tapTimesRef.current = recent

    setTapPulse(true)
    if (tapPulseTimerRef.current !== null) {
      window.clearTimeout(tapPulseTimerRef.current)
    }
    tapPulseTimerRef.current = window.setTimeout(() => setTapPulse(false), 140)

    if (!isPlaying && !muted) {
      const ctx = ensureAudioContext()
      if (ctx) {
        scheduleClick(ctx, ctx.currentTime + 0.005, 'normal', liveRef.current.timbre, liveRef.current.volume * 0.65)
      }
    }

    if (recent.length >= 2) {
      let sum = 0
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1]
      }
      const avgMs = sum / (recent.length - 1)
      if (avgMs > 0) {
        setBpm(clampBpm(60000 / avgMs))
      }
    }
  }, [isPlaying, muted, ensureAudioContext])

  const previewTimbre = (next: SoundTimbre) => {
    setTimbre(next)
    if (!isPlaying && !muted) {
      const ctx = ensureAudioContext()
      if (ctx) {
        scheduleClick(ctx, ctx.currentTime + 0.005, 'accent', next, volume)
      }
    }
  }

  useEffect(() => {
    return () => {
      if (timerIdRef.current !== null) window.clearInterval(timerIdRef.current)
      if (tapPulseTimerRef.current !== null) {
        window.clearTimeout(tapPulseTimerRef.current)
      }
      clearVisualTimeouts()
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [clearVisualTimeouts])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const lower = e.key.toLowerCase()
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (lower === 't') {
        e.preventDefault()
        handleTapTempo()
      } else if (lower === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      } else if (lower === 'h' && fullscreen.isFullscreen) {
        e.preventDefault()
        if (hudHideTimerRef.current !== null) {
          window.clearTimeout(hudHideTimerRef.current)
          hudHideTimerRef.current = null
        }
        setHudVisible((v) => !v)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setBpm((b) => clampBpm(b + (e.shiftKey ? 5 : 1)))
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setBpm((b) => clampBpm(b - (e.shiftKey ? 5 : 1)))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [togglePlay, handleTapTempo, fullscreen])

  const handleChangeSignature = (idx: number) => {
    setSigIndex(idx)
    setPattern([...TIME_SIGNATURES[idx].defaultPattern])
    measureRef.current = 1
    beatInMeasureRef.current = 0
    subInBeatRef.current = 0
    setMeasureCount(1)
  }

  const cycleBeat = (idx: number) => {
    setPattern((prev) =>
      prev.map((lvl, i) =>
        i !== idx
          ? lvl
          : lvl === 'accent'
            ? 'normal'
            : lvl === 'normal'
              ? 'mute'
              : 'accent',
      ),
    )
  }

  const beatMs = useMemo(() => (60000 / bpm).toFixed(0), [bpm])
  const marking = useMemo(() => getTempoMarking(bpm), [bpm])

  // Show the 4 everyday meters plus the active one if an odd meter (5/4, 7/8, etc.) is chosen
  const quickMeters = useMemo(() => {
    const indices: number[] = [...CORE_SIG_INDICES]
    if (!indices.includes(sigIndex)) indices.push(sigIndex)
    return indices
  }, [sigIndex])

  const dialNode = (
    <MetronomeDialStage
      bpm={bpm}
      marking={marking}
      beatMsLabel={beatMs}
      isPlaying={isPlaying}
      activeBeat={activeBeat}
      activeSub={activeSub}
      subdivision={subdivision}
      pattern={pattern}
      lastBeatPerfMs={lastBeatPerfMs}
      totalBeatCount={totalBeatCount}
      isFullscreen={fullscreen.isFullscreen}
      fitViewport={!fullscreen.isFullscreen}
      muted={muted}
      onBpmChange={(next) => setBpm(clampBpm(next))}
      onCycleBeat={cycleBeat}
      dialAriaLabel={copy.dialAriaLabel}
      bpmMinusAria={copy.bpmMinusAria}
      bpmPlusAria={copy.bpmPlusAria}
      beatCycleTitle={copy.beatCycleTitle}
      dragHint=""
    />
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
          fullscreen.isFullscreen && !hudVisible && 'cursor-none',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            {/* Pure Fullscreen Music-Stand Centerpiece */}
            <div className="flex w-full flex-col items-center justify-center gap-4">
              <div className="flex items-center gap-2">
                <ToolBadge tone={isPlaying ? 'accent' : 'neutral'}>
                  {currentSig.label} · {marking}
                </ToolBadge>
                {isPlaying && (
                  <ToolBadge tone="neutral">
                    {copy.measurePrefix} #{measureCount}
                  </ToolBadge>
                )}
              </div>
              {dialNode}
            </div>

            {/* Auto-Hiding Bottom HUD (identical pattern to CountdownTimerTool) */}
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
              <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
                <ToolButton variant="primary" size="sm" onClick={togglePlay}>
                  {isPlaying ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span>{isPlaying ? copy.stopBtn : copy.startBtn}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={handleTapTempo}>
                  <Hand className="h-3.5 w-3.5" />
                  <span>{copy.tapShort}</span>
                </ToolButton>
                <div className="hidden items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5 sm:inline-flex">
                  {CORE_SIG_INDICES.map((idx) => (
                    <button
                      key={TIME_SIGNATURES[idx].label}
                      type="button"
                      aria-pressed={sigIndex === idx}
                      onClick={() => handleChangeSignature(idx)}
                      className={cn(
                        'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] px-2 py-1 text-xs font-semibold transition-colors',
                        sigIndex === idx
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {TIME_SIGNATURES[idx].label}
                    </button>
                  ))}
                </div>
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
            {/* Compact Single-Row Control Bar (Meters + Subdivisions on Left, Actions on Right) */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {quickMeters.map((idx) => (
                    <button
                      key={TIME_SIGNATURES[idx].label}
                      type="button"
                      aria-pressed={sigIndex === idx}
                      onClick={() => handleChangeSignature(idx)}
                      className={cn(
                        'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                        sigIndex === idx
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {TIME_SIGNATURES[idx].label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {SUBDIVISIONS.map((sub) => (
                    <button
                      key={sub.value}
                      type="button"
                      aria-pressed={subdivision === sub.value}
                      title={copy.subdivTitles[sub.value]}
                      aria-label={copy.subdivTitles[sub.value]}
                      onClick={() => setSubdivision(sub.value)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-bold transition-colors',
                        subdivision === sub.value
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {sub.glyph}
                    </button>
                  ))}
                </div>

                <ToolBadge tone={isPlaying ? 'accent' : 'neutral'}>
                  {copy.measurePrefix} #{measureCount}
                </ToolBadge>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="hidden pt-mono text-xs text-[var(--pt-ink-muted)] xl:inline">
                  {copy.soundOptions[timbre]} · {Math.round(volume * 100)}%
                </span>
                {wakeLock.active && (
                  <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? copy.mute : copy.unmute}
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
            {/* Progressive Settings Tray (toggled by header ⚙ icon) */}
            {settingsOpen && (
              <div className="mb-5 space-y-3.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.settingsTitle}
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

                {/* All 8 Time Signatures */}
                <div className="space-y-1.5">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.timeSigLabel}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TIME_SIGNATURES.map((sig, idx) => {
                      const active = sigIndex === idx
                      return (
                        <button
                          key={sig.label}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleChangeSignature(idx)}
                          className={cn(
                            'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all active:scale-95',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                          )}
                        >
                          {sig.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Click-to-Preview Timbre Pills + Volume */}
                <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pt-label text-[var(--pt-ink-muted)]">
                      {copy.soundLabel}
                    </span>
                    <div className="flex items-center gap-2">
                      <Volume2 className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        aria-label={copy.volumeLabel}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-28 accent-[var(--pt-accent)]"
                      />
                      <span className="pt-mono w-8 text-right text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
                        {Math.round(volume * 100)}%
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(copy.soundOptions) as SoundTimbre[]).map(
                      (key) => {
                        const active = timbre === key
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => previewTimbre(key)}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all active:scale-95',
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
                </div>

                {/* Quick BPM Presets + Wake Lock */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="pt-label mr-1 text-[var(--pt-ink-muted)]">
                      {copy.presetsLabel}
                    </span>
                    {TEMPO_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBpm(preset)}
                        className={cn(
                          'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors',
                          bpm === preset
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <ToolToggle
                    checked={keepAwake}
                    onChange={setKeepAwake}
                    label={copy.keepAwake}
                  />
                </div>
              </div>
            )}

            {/* Single-Focus Hardware Instrument Stage */}
            <div className="flex flex-col items-center py-1 lg:my-auto">
              {dialNode}

              {/* Primary Action Row: Start/Stop + Tap Tempo */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <ToolButton
                  variant="primary"
                  onClick={togglePlay}
                  className="min-w-[144px]"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span>{isPlaying ? copy.stopBtn : copy.startBtn}</span>
                </ToolButton>

                <ToolButton
                  variant="secondary"
                  onClick={handleTapTempo}
                  className={cn(
                    'transition-transform duration-100',
                    tapPulse && 'scale-95 border-[var(--pt-accent)] text-[var(--pt-accent)]',
                  )}
                >
                  <Hand className="h-4 w-4" />
                  <span>{copy.tapBtn}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Drag & Keyboard Hints (outside the tool panel for a distraction-free first screen) */}
      <p className="flex flex-wrap items-center justify-between gap-2 px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span>{copy.dragHint}</span>
        <span>{copy.shortcutsHint}</span>
      </p>
    </div>
  )
}
