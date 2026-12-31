import {
  Activity,
  Download,
  Headphones,
  Maximize2,
  Minimize2,
  Play,
  SlidersHorizontal,
  Square,
  Volume2,
  Waves,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  observeDevicePixelRatio,
  observeElementVisibility,
} from '#/lib/canvasRuntime'
import { downloadBlob } from '#/lib/download'
import { useTheme } from '#/themes/ThemeProvider'
import { AudioFrequencyDial } from '#/tools/audio/AudioFrequencyDial'
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage } from '#/tools/time/useFullscreenWakeLock'

type Mode = 'tone' | 'sweep' | 'binaural'
type WaveKind = 'sine' | 'triangle' | 'square' | 'sawtooth'
type StereoRoute = 'both' | 'left' | 'right' | 'out-of-phase'

interface TonePreset {
  label: string
  hz: number
}

const TONE_PRESETS: readonly TonePreset[] = [
  { label: '65 Hz', hz: 65.4 },
  { label: '100 Hz', hz: 100 },
  { label: '432 Hz', hz: 432 },
  { label: '440 Hz', hz: 440 },
  { label: '1 kHz', hz: 1000 },
  { label: '4 kHz', hz: 4000 },
  { label: '12 kHz', hz: 12000 },
]

const BINAURAL_PRESETS = [
  { id: 'delta', label: 'Delta', hz: 2.5 },
  { id: 'theta', label: 'Theta', hz: 6 },
  { id: 'alpha', label: 'Alpha', hz: 10 },
  { id: 'beta', label: 'Beta', hz: 18 },
  { id: 'gamma', label: 'Gamma', hz: 40 },
] as const

const EXPORT_DURATION_PRESETS = [3, 5, 10, 30] as const

const STEREO_CYCLE: readonly StereoRoute[] = ['both', 'left', 'right', 'out-of-phase']

const STEREO_SHORT: Record<StereoRoute, string> = {
  both: 'L+R',
  left: 'L',
  right: 'R',
  'out-of-phase': 'L−R',
}

const WAVE_KINDS: readonly WaveKind[] = ['sine', 'triangle', 'square', 'sawtooth']

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function freqToNearestNote(hz: number): string {
  if (!Number.isFinite(hz) || hz < 16) return 'Sub-audible'
  const midi = Math.round(69 + 12 * Math.log2(hz / 440))
  const note = NOTE_NAMES[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  const exactHz = 440 * 2 ** ((midi - 69) / 12)
  const cents = Math.round(1200 * Math.log2(hz / exactHz))
  const sign = cents > 0 ? '+' : ''
  return `${note}${octave} (${sign}${cents}¢)`
}

function formatCompactHz(hz: number): string {
  if (hz >= 1000) {
    const khz = hz / 1000
    return Number.isInteger(khz) ? `${khz}k` : `${khz.toFixed(1)}k`
  }
  return `${Math.round(hz)}`
}

function sampleWave(kind: WaveKind, phase: number): number {
  const t = ((phase % 1) + 1) % 1
  switch (kind) {
    case 'sine':
      return Math.sin(2 * Math.PI * t)
    case 'square':
      return t < 0.5 ? 1 : -1
    case 'sawtooth':
      return 2 * t - 1
    case 'triangle':
      return t < 0.25 ? 4 * t : t < 0.75 ? 2 - 4 * t : 4 * t - 4
  }
}

function WaveformGlyph({ kind }: { kind: WaveKind }) {
  return (
    <svg
      viewBox="0 0 24 14"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-5 shrink-0"
    >
      {kind === 'sine' && (
        <path
          d="M1 7 C4 1, 8 1, 12 7 C16 13, 20 13, 23 7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
      {kind === 'triangle' && (
        <path
          d="M1 7 L6.5 2 L17.5 12 L23 7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === 'square' && (
        <path
          d="M1 7 L1 2.5 L12 2.5 L12 11.5 L23 11.5 L23 7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === 'sawtooth' && (
        <path
          d="M1 11.5 L12 2.5 L12 11.5 L23 2.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

function encodeStereoWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Blob {
  const numFrames = left.length
  const bytesPerSample = 2
  const numChannels = 2
  const dataSize = numFrames * numChannels * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true)
  view.setUint16(32, numChannels * bytesPerSample, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]))
    const r = Math.max(-1, Math.min(1, right[i]))
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true)
    offset += 2
    view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

const COPY: Record<
  LocaleId,
  {
    modeTone: string
    modeSweep: string
    modeBinaural: string
    playBtn: string
    stopBtn: string
    exportWavShort: string
    exportWavTitle: string
    fullscreen: string
    exitFullscreen: string
    settingsBtn: string
    settingsTitle: string
    waveNames: Record<WaveKind, string>
    stereoLabel: string
    stereoOptions: Record<StereoRoute, string>
    volumeLabel: string
    sweepStart: string
    sweepEnd: string
    sweepDuration: string
    curveLog: string
    curveLinear: string
    sweepPresetHearing: string
    sweepPresetSpeaker: string
    binauralBase: string
    binauralBeat: string
    binauralHint: string
    exportDurLabel: string
    statePlaying: string
    stateIdle: string
    scopeLive: string
    scopePreview: string
    dragHintTone: string
    dragHintSweep: string
    dragHintBinaural: string
    dialAriaLabel: string
    safetyTip: string
    shortcutsHint: string
    audioUnsupported: string
  }
> = {
  en: {
    modeTone: 'Pure Tone',
    modeSweep: 'Sweep',
    modeBinaural: 'Binaural',
    playBtn: 'Start Signal',
    stopBtn: 'Stop Signal',
    exportWavShort: 'WAV',
    exportWavTitle: 'Export 16-bit stereo WAV',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    settingsBtn: 'Output & Export Settings',
    settingsTitle: 'Routing & WAV Export',
    waveNames: {
      sine: 'Sine',
      triangle: 'Triangle',
      square: 'Square',
      sawtooth: 'Sawtooth',
    },
    stereoLabel: 'Stereo Routing & Polarity',
    stereoOptions: {
      both: 'Stereo (L+R)',
      left: 'Left Only (L)',
      right: 'Right Only (R)',
      'out-of-phase': 'Inverted (L−R)',
    },
    volumeLabel: 'Output Gain',
    sweepStart: 'Start Hz',
    sweepEnd: 'End Hz',
    sweepDuration: 'Sec',
    curveLog: 'Log',
    curveLinear: 'Linear',
    sweepPresetHearing: 'Hearing 20–20k',
    sweepPresetSpeaker: 'Speaker 40–16k',
    binauralBase: 'Base (L) Hz',
    binauralBeat: 'Beat (Δ) Hz',
    binauralHint: 'Stereo headphones required: Left = Base, Right = Base + Beat.',
    exportDurLabel: 'WAV Length (s)',
    statePlaying: 'LIVE',
    stateIdle: 'STANDBY',
    scopeLive: 'LIVE SCOPE',
    scopePreview: 'WAVE PREVIEW',
    dragHintTone: 'Drag dial, scroll, or tap frequency to type exact Hz',
    dragHintSweep: 'Press Start to run real-time logarithmic or linear sweep',
    dragHintBinaural: 'Drag dial to tune carrier base · dot marks right-ear offset',
    dialAriaLabel: 'Frequency dial in Hertz',
    safetyTip: 'Start at low volume (15–30%) for >4 kHz or square/sawtooth waves.',
    shortcutsHint: 'Space Play · ↑↓ Frequency · F Fullscreen',
    audioUnsupported: 'Web Audio API is unavailable in this browser.',
  },
  'zh-CN': {
    modeTone: '单频纯音',
    modeSweep: '扫频测试',
    modeBinaural: '双耳节拍',
    playBtn: '开始发声',
    stopBtn: '停止发声',
    exportWavShort: 'WAV',
    exportWavTitle: '导出 16-bit 立体声 WAV',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    settingsBtn: '声道与导出设置',
    settingsTitle: '声道极性与 WAV 导出',
    waveNames: {
      sine: '正弦波',
      triangle: '三角波',
      square: '方波',
      sawtooth: '锯齿波',
    },
    stereoLabel: '左右声道与反相极性检测',
    stereoOptions: {
      both: '双声道同相 (L+R)',
      left: '仅左声道 (L)',
      right: '仅右声道 (R)',
      'out-of-phase': '左右反相 (L−R)',
    },
    volumeLabel: '输出音量',
    sweepStart: '起始 Hz',
    sweepEnd: '终止 Hz',
    sweepDuration: '时长 秒',
    curveLog: '对数',
    curveLinear: '线性',
    sweepPresetHearing: '听力 20–20k',
    sweepPresetSpeaker: '音箱 40–16k',
    binauralBase: '左耳载波 Hz',
    binauralBeat: '频差 Δ Hz',
    binauralHint: '请佩戴立体声耳机：左耳为基准频，右耳为「基准 + 频差」。',
    exportDurLabel: '导出 WAV 时长 (秒)',
    statePlaying: '输出中',
    stateIdle: '待机',
    scopeLive: '实时示波器',
    scopePreview: '波形预览',
    dragHintTone: '拖动圆盘、滚轮微调，或点击数字输入精确频率',
    dragHintSweep: '点击开始运行实时扫频，圆盘光弧同步追踪当前频点',
    dragHintBinaural: '拖动圆盘调左耳基准频 · 副圆点标示右耳频差',
    dialAriaLabel: '频率旋钮（赫兹）',
    safetyTip: '高频 (>4 kHz) 或方波/锯齿波请从 15%–30% 低音量开始。',
    shortcutsHint: 'Space 启停 · ↑↓ 调频 · F 全屏',
    audioUnsupported: '当前浏览器不支持 Web Audio 音频合成。',
  },
  ja: {
    modeTone: '純音トーン',
    modeSweep: 'スイープ',
    modeBinaural: 'バイノーラル',
    playBtn: '発振スタート',
    stopBtn: '停止',
    exportWavShort: 'WAV',
    exportWavTitle: '16-bit ステレオ WAV を書き出し',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    settingsBtn: '出力・書き出し設定',
    settingsTitle: 'ステレオ出力＆WAV 書き出し',
    waveNames: {
      sine: 'サイン波',
      triangle: '三角波',
      square: '矩形波',
      sawtooth: 'ノコギリ波',
    },
    stereoLabel: 'ステレオ出力＆極性テスト',
    stereoOptions: {
      both: '同相 (L+R)',
      left: '左のみ (L)',
      right: '右のみ (R)',
      'out-of-phase': '逆位相 (L−R)',
    },
    volumeLabel: '出力ゲイン',
    sweepStart: '開始 Hz',
    sweepEnd: '終了 Hz',
    sweepDuration: '秒',
    curveLog: '対数',
    curveLinear: 'リニア',
    sweepPresetHearing: '聴力 20–20k',
    sweepPresetSpeaker: 'スピーカー 40–16k',
    binauralBase: 'ベース (L) Hz',
    binauralBeat: 'ビート (Δ) Hz',
    binauralHint: 'ステレオヘッドホン推奨：左耳＝ベース、右耳＝ベース＋ビート差。',
    exportDurLabel: 'WAV 秒数',
    statePlaying: '発振中',
    stateIdle: '待機中',
    scopeLive: 'ライブ波形',
    scopePreview: '波形プレビュー',
    dragHintTone: 'ダイヤルをドラッグ・スクロール、または数値をクリックして直接入力',
    dragHintSweep: 'スタートでリアルタイムスイープを実行します',
    dragHintBinaural: 'ダイヤルで左耳ベースを調整・点が右耳オフセットを表示',
    dialAriaLabel: '周波数ダイヤル（Hz）',
    safetyTip: '4 kHz 以上や矩形波・ノコギリ波は 15–30% の低音量からお試しください。',
    shortcutsHint: 'Space 再生/停止 · ↑↓ 周波数 · F 全画面',
    audioUnsupported: 'このブラウザでは Web Audio API を利用できません。',
  },
}

function ClampedNumberInput({
  value,
  min,
  max,
  step,
  fallback,
  onCommit,
  className,
  ariaLabel,
}: {
  value: number
  min: number
  max: number
  step?: number
  fallback?: number
  onCommit: (next: number) => void
  className?: string
  ariaLabel?: string
}) {
  const [draft, setDraft] = useState(String(value))
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value))
    }
  }, [value, isFocused])

  const commit = (raw: string) => {
    const trimmed = raw.trim()
    const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
    const base = Number.isFinite(parsed) ? parsed : (fallback ?? value)
    const clamped = Math.max(min, Math.min(max, base))
    onCommit(clamped)
    setDraft(String(clamped))
  }

  return (
    <ToolInput
      size="sm"
      type="number"
      min={min}
      max={max}
      step={step}
      aria-label={ariaLabel}
      value={isFocused ? draft : String(value)}
      onFocus={() => {
        setDraft(String(value))
        setIsFocused(true)
      }}
      onChange={(e) => {
        const raw = e.target.value
        setDraft(raw)
        const trimmed = raw.trim()
        if (trimmed !== '') {
          const parsed = Number(trimmed)
          if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
            onCommit(parsed)
          }
        }
      }}
      onBlur={(e) => {
        setIsFocused(false)
        commit(e.target.value)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commit(e.currentTarget.value)
          e.currentTarget.blur()
        }
      }}
      className={className}
    />
  )
}

export function AudioToneGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const { themeId, resolvedColorMode } = useTheme()

  const [mode, setMode] = useState<Mode>('tone')
  const [frequency, setFrequency] = useState(440)
  const [wave, setWave] = useState<WaveKind>('sine')
  const [volume, setVolume] = useState(0.25)
  const [stereo, setStereo] = useState<StereoRoute>('both')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [audioError, setAudioError] = useState<string | null>(null)

  // Sweep settings
  const [sweepStart, setSweepStart] = useState(100)
  const [sweepEnd, setSweepEnd] = useState(12000)
  const [sweepDuration, setSweepDuration] = useState(8)
  const [sweepLog, setSweepLog] = useState(true)

  // Binaural settings
  const [binauralBase, setBinauralBase] = useState(220)
  const [binauralBeat, setBinauralBeat] = useState(10)

  // Export settings
  const [exportSec, setExportSec] = useState(5)

  // Live playback state
  const [isPlaying, setIsPlaying] = useState(false)
  const [liveFreqReadout, setLiveFreqReadout] = useState(440)

  const ctxRef = useRef<AudioContext | null>(null)
  const oscLRef = useRef<OscillatorNode | null>(null)
  const oscRRef = useRef<OscillatorNode | null>(null)
  const gainLRef = useRef<GainNode | null>(null)
  const gainRRef = useRef<GainNode | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const sweepTimerRef = useRef<number | null>(null)
  const sweepStartedAtRef = useRef<number>(0)
  const stopTimersRef = useRef<Set<number>>(new Set())
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const scopeBoxRef = useRef<HTMLDivElement | null>(null)
  const [scopeSize, setScopeSize] = useState({ width: 560, height: 88 })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const hudRef = useRef<HTMLDivElement | null>(null)
  const [hudVisible, setHudVisible] = useState(true)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)

  const fullscreen = useFullscreenStage(stageRef)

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

  const stopAudio = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (sweepTimerRef.current !== null) {
      window.clearTimeout(sweepTimerRef.current)
      sweepTimerRef.current = null
    }

    // Detach live refs synchronously so a rapid restart within 55ms cannot
    // have its freshly created nodes disconnected by this fade-out timer.
    const oldOscL = oscLRef.current
    const oldOscR = oscRRef.current
    const oldGainL = gainLRef.current
    const oldGainR = gainRRef.current
    const oldMaster = masterRef.current
    const oldAnalyser = analyserRef.current

    oscLRef.current = null
    oscRRef.current = null
    gainLRef.current = null
    gainRRef.current = null
    masterRef.current = null
    analyserRef.current = null

    const ctx = ctxRef.current
    if (oldMaster && ctx) {
      try {
        oldMaster.gain.cancelScheduledValues(ctx.currentTime)
        oldMaster.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.015)
      } catch {
        // ignore
      }
    }

    if (oldOscL || oldOscR || oldMaster || oldAnalyser) {
      const tid = window.setTimeout(() => {
        stopTimersRef.current.delete(tid)
        try {
          oldOscL?.stop()
          oldOscR?.stop()
          oldOscL?.disconnect()
          oldOscR?.disconnect()
          oldGainL?.disconnect()
          oldGainR?.disconnect()
          oldMaster?.disconnect()
          oldAnalyser?.disconnect()
        } catch {
          // ignore
        }
      }, 55)
      stopTimersRef.current.add(tid)
    }
    setIsPlaying(false)
  }, [])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      if (sweepTimerRef.current !== null) window.clearTimeout(sweepTimerRef.current)
      for (const tid of stopTimersRef.current) {
        window.clearTimeout(tid)
      }
      stopTimersRef.current.clear()
      try {
        oscLRef.current?.stop()
        oscRRef.current?.stop()
        void ctxRef.current?.close()
      } catch {
        // ignore
      }
    }
  }, [])

  // Keep oscilloscope canvas crisp at HiDPI across viewport & DPR changes
  const [dprTick, setDprTick] = useState(0)
  const scopeVisibleRef = useRef(true)
  const scopeBinsRef = useRef<Uint8Array<ArrayBuffer> | null>(null)
  const drawScopeRef = useRef<() => void>(() => {})

  useEffect(() => {
    const box = scopeBoxRef.current
    if (!box) return
    const updateSize = () => {
      const rect = box.getBoundingClientRect()
      const w = Math.max(200, Math.round(rect.width))
      const h = Math.max(76, Math.round(rect.height))
      setScopeSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h },
      )
    }
    updateSize()
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null
    observer?.observe(box)
    const stopDpr = observeDevicePixelRatio(() => setDprTick((t) => t + 1))
    return () => {
      observer?.disconnect()
      stopDpr()
    }
  }, [fullscreen.isFullscreen])

  const drawScope = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const cssW = scopeSize.width
    const cssH = scopeSize.height
    const targetW = Math.round(cssW * dpr)
    const targetH = Math.round(cssH * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }

    ctx2d.save()
    ctx2d.scale(dpr, dpr)
    ctx2d.clearRect(0, 0, cssW, cssH)

    const rootStyle = getComputedStyle(document.documentElement)
    const accent =
      themeId === 'eink'
        ? rootStyle.getPropertyValue('--pt-ink').trim() || '#111111'
        : rootStyle.getPropertyValue('--pt-accent').trim() || '#f5326f'
    const gridColor =
      resolvedColorMode === 'dark'
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(20, 20, 30, 0.08)'
    const centerLineColor =
      resolvedColorMode === 'dark'
        ? 'rgba(255, 255, 255, 0.14)'
        : 'rgba(20, 20, 30, 0.14)'

    // Vertical graticule lines
    ctx2d.strokeStyle = gridColor
    ctx2d.lineWidth = 1
    ctx2d.beginPath()
    for (let x = 1; x < 8; x++) {
      const px = Math.round((cssW * x) / 8) + 0.5
      ctx2d.moveTo(px, 0)
      ctx2d.lineTo(px, cssH)
    }
    ctx2d.stroke()

    // Zero-axis line
    ctx2d.strokeStyle = centerLineColor
    ctx2d.beginPath()
    const midY = Math.round(cssH / 2) + 0.5
    ctx2d.moveTo(0, midY)
    ctx2d.lineTo(cssW, midY)
    ctx2d.stroke()

    // Signal trace
    ctx2d.strokeStyle = accent
    ctx2d.lineWidth = isPlaying ? 2.1 : 1.75
    ctx2d.lineJoin = 'round'
    ctx2d.lineCap = 'round'
    ctx2d.globalAlpha = isPlaying ? 1 : 0.72
    ctx2d.beginPath()

    const analyser = analyserRef.current
    if (analyser && isPlaying) {
      if (!scopeBinsRef.current || scopeBinsRef.current.length !== analyser.fftSize) {
        scopeBinsRef.current = new Uint8Array(analyser.fftSize)
      }
      const data = scopeBinsRef.current
      analyser.getByteTimeDomainData(data)
      // Trigger on rising zero crossing for rock-steady scope trace
      let trigger = 0
      for (let i = 1; i < data.length / 2; i++) {
        if (data[i - 1] < 128 && data[i] >= 128) {
          trigger = i
          break
        }
      }
      const span = Math.min(data.length - trigger, 512)
      for (let i = 0; i < span; i++) {
        const x = (i / (span - 1)) * cssW
        const v = (data[trigger + i] - 128) / 128
        const y = cssH / 2 - v * (cssH * 0.42)
        if (i === 0) ctx2d.moveTo(x, y)
        else ctx2d.lineTo(x, y)
      }
      ctx2d.stroke()
      ctx2d.restore()

      if (mode === 'sweep' && ctxRef.current) {
        const elapsed = Math.max(
          0,
          ctxRef.current.currentTime - sweepStartedAtRef.current,
        )
        const frac = Math.min(1, elapsed / Math.max(0.1, sweepDuration))
        const cur = sweepLog
          ? sweepStart * (sweepEnd / Math.max(1, sweepStart)) ** frac
          : sweepStart + (sweepEnd - sweepStart) * frac
        setLiveFreqReadout(Math.round(cur))
      }

      if (scopeVisibleRef.current) {
        rafRef.current = requestAnimationFrame(drawScope)
      } else {
        rafRef.current = null
      }
    } else {
      const previewWave: WaveKind = mode === 'binaural' ? 'sine' : wave
      const cycles = mode === 'binaural' ? 4 : 3
      const ampScale = Math.max(0.22, Math.min(0.85, volume))
      for (let i = 0; i <= cssW; i += 2) {
        const phase = (i / cssW) * cycles
        const amp = sampleWave(previewWave, phase) * ampScale
        const y = cssH / 2 - amp * (cssH * 0.36)
        if (i === 0) ctx2d.moveTo(i, y)
        else ctx2d.lineTo(i, y)
      }
      ctx2d.stroke()
      ctx2d.restore()
    }
  }, [
    dprTick,
    isPlaying,
    mode,
    resolvedColorMode,
    scopeSize.height,
    scopeSize.width,
    sweepDuration,
    sweepEnd,
    sweepLog,
    sweepStart,
    themeId,
    volume,
    wave,
  ])

  drawScopeRef.current = drawScope

  useEffect(() => {
    const box = scopeBoxRef.current
    if (!box) return
    scopeVisibleRef.current = !document.hidden
    return observeElementVisibility(box, (visible) => {
      scopeVisibleRef.current = visible
      if (!visible) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current)
          rafRef.current = null
        }
      } else if (rafRef.current === null) {
        drawScopeRef.current()
      }
    })
  }, [fullscreen.isFullscreen])

  useEffect(() => {
    drawScope()
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [drawScope])

  const startAudio = useCallback(() => {
    if (isPlaying) stopAudio()
    setAudioError(null)

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) {
      setAudioError(copy.audioUnsupported)
      return
    }

    try {
      if (!ctxRef.current) {
        ctxRef.current = new AudioCtx()
      }
      const ctx = ctxRef.current
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }

      const now = ctx.currentTime
      const oscL = ctx.createOscillator()
      const oscR = ctx.createOscillator()
      const gainL = ctx.createGain()
      const gainR = ctx.createGain()
      const merger = ctx.createChannelMerger(2)
      const master = ctx.createGain()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048

      oscL.type = mode === 'binaural' ? 'sine' : wave
      oscR.type = mode === 'binaural' ? 'sine' : wave

      if (mode === 'tone') {
        oscL.frequency.setValueAtTime(frequency, now)
        oscR.frequency.setValueAtTime(frequency, now)
        setLiveFreqReadout(frequency)
      } else if (mode === 'binaural') {
        oscL.frequency.setValueAtTime(binauralBase, now)
        oscR.frequency.setValueAtTime(binauralBase + binauralBeat, now)
        setLiveFreqReadout(binauralBase)
      } else {
        const f0 = Math.max(20, sweepStart)
        const f1 = Math.max(20, sweepEnd)
        const dur = Math.max(0.5, sweepDuration)
        oscL.frequency.setValueAtTime(f0, now)
        oscR.frequency.setValueAtTime(f0, now)
        if (sweepLog) {
          oscL.frequency.exponentialRampToValueAtTime(f1, now + dur)
          oscR.frequency.exponentialRampToValueAtTime(f1, now + dur)
        } else {
          oscL.frequency.linearRampToValueAtTime(f1, now + dur)
          oscR.frequency.linearRampToValueAtTime(f1, now + dur)
        }
        sweepStartedAtRef.current = now
        setLiveFreqReadout(f0)
        sweepTimerRef.current = window.setTimeout(() => {
          stopAudio()
        }, dur * 1000 + 80)
      }

      if (mode === 'binaural') {
        gainL.gain.setValueAtTime(1, now)
        gainR.gain.setValueAtTime(1, now)
      } else {
        gainL.gain.setValueAtTime(stereo === 'right' ? 0 : 1, now)
        gainR.gain.setValueAtTime(
          stereo === 'left' ? 0 : stereo === 'out-of-phase' ? -1 : 1,
          now,
        )
      }

      master.gain.setValueAtTime(0.0001, now)
      master.gain.exponentialRampToValueAtTime(Math.max(0.01, volume), now + 0.03)

      oscL.connect(gainL).connect(merger, 0, 0)
      oscR.connect(gainR).connect(merger, 0, 1)
      merger.connect(master)
      master.connect(analyser)
      analyser.connect(ctx.destination)

      oscL.start(now)
      oscR.start(now)

      oscLRef.current = oscL
      oscRRef.current = oscR
      gainLRef.current = gainL
      gainRRef.current = gainR
      masterRef.current = master
      analyserRef.current = analyser
      setIsPlaying(true)
    } catch {
      setAudioError(copy.audioUnsupported)
    }
  }, [
    binauralBase,
    binauralBeat,
    copy.audioUnsupported,
    frequency,
    isPlaying,
    mode,
    stereo,
    stopAudio,
    sweepDuration,
    sweepEnd,
    sweepLog,
    sweepStart,
    volume,
    wave,
  ])

  const togglePlay = useCallback(() => {
    if (isPlaying) stopAudio()
    else startAudio()
  }, [isPlaying, startAudio, stopAudio])

  // Live parameter updates while playing
  useEffect(() => {
    const ctx = ctxRef.current
    if (!isPlaying || !ctx) return
    const now = ctx.currentTime
    if (mode === 'tone' && oscLRef.current && oscRRef.current) {
      oscLRef.current.frequency.setTargetAtTime(frequency, now, 0.015)
      oscRRef.current.frequency.setTargetAtTime(frequency, now, 0.015)
      oscLRef.current.type = wave
      oscRRef.current.type = wave
      setLiveFreqReadout(frequency)
    } else if (mode === 'binaural' && oscLRef.current && oscRRef.current) {
      oscLRef.current.frequency.setTargetAtTime(binauralBase, now, 0.015)
      oscRRef.current.frequency.setTargetAtTime(binauralBase + binauralBeat, now, 0.015)
      setLiveFreqReadout(binauralBase)
    }
    if (masterRef.current) {
      masterRef.current.gain.setTargetAtTime(Math.max(0.005, volume), now, 0.02)
    }
    if (gainLRef.current && gainRRef.current && mode !== 'binaural') {
      gainLRef.current.gain.setTargetAtTime(stereo === 'right' ? 0 : 1, now, 0.015)
      gainRRef.current.gain.setTargetAtTime(
        stereo === 'left' ? 0 : stereo === 'out-of-phase' ? -1 : 1,
        now,
        0.015,
      )
    }
  }, [frequency, wave, volume, stereo, binauralBase, binauralBeat, isPlaying, mode])

  // Global keyboard shortcuts (Space = Start/Stop, F = Fullscreen, H = HUD, ↑↓ = nudge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const lower = e.key.toLowerCase()
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
        return
      }
      if (lower === 'f') {
        e.preventDefault()
        fullscreen.toggle()
        return
      }
      if (lower === 'h' && fullscreen.isFullscreen) {
        e.preventDefault()
        if (hudHideTimerRef.current !== null) {
          window.clearTimeout(hudHideTimerRef.current)
          hudHideTimerRef.current = null
        }
        setHudVisible((v) => !v)
        return
      }
      // Avoid double-nudging when the SVG dial slider itself holds focus
      if (
        e.target instanceof Element &&
        e.target.getAttribute('role') === 'slider'
      ) {
        return
      }
      if (mode === 'sweep') return
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        const dir = e.key === 'ArrowUp' ? 1 : -1
        if (mode === 'tone') {
          setFrequency((prev) => {
            const step = e.shiftKey
              ? Math.max(10, Math.round(prev * 0.05))
              : prev >= 1000
                ? 10
                : 1
            return Math.max(20, Math.min(20000, Math.round((prev + dir * step) * 10) / 10))
          })
        } else if (mode === 'binaural') {
          setBinauralBase((prev) => {
            const step = e.shiftKey ? 10 : 1
            return Math.max(80, Math.min(800, prev + dir * step))
          })
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen, mode, togglePlay])

  const handleExportWav = () => {
    const sampleRate = 44100
    const dur =
      mode === 'sweep'
        ? Math.max(0.5, Math.min(60, sweepDuration))
        : Math.max(1, Math.min(60, exportSec))
    const total = Math.floor(sampleRate * dur)
    const left = new Float32Array(total)
    const right = new Float32Array(total)
    const amp = Math.max(0.05, Math.min(0.95, volume))
    const fadeSamples = Math.min(Math.floor(sampleRate * 0.02), Math.floor(total / 4))

    let phaseL = 0
    let phaseR = 0
    for (let i = 0; i < total; i++) {
      const tNorm = i / total
      let fL = frequency
      let fR = frequency
      let wk: WaveKind = wave

      if (mode === 'sweep') {
        const f = sweepLog
          ? sweepStart * (sweepEnd / Math.max(1, sweepStart)) ** tNorm
          : sweepStart + (sweepEnd - sweepStart) * tNorm
        fL = f
        fR = f
      } else if (mode === 'binaural') {
        fL = binauralBase
        fR = binauralBase + binauralBeat
        wk = 'sine'
      }

      phaseL += fL / sampleRate
      phaseR += fR / sampleRate

      let sL = sampleWave(wk, phaseL) * amp
      let sR = sampleWave(wk, phaseR) * amp

      if (mode !== 'binaural') {
        if (stereo === 'left') sR = 0
        else if (stereo === 'right') sL = 0
        else if (stereo === 'out-of-phase') sR = -sR
      }

      let env = 1
      if (i < fadeSamples) env = i / fadeSamples
      else if (i > total - fadeSamples) env = (total - i) / fadeSamples

      left[i] = sL * env
      right[i] = sR * env
    }

    const blob = encodeStereoWav(left, right, sampleRate)
    const filename =
      mode === 'tone'
        ? `tone-${Math.round(frequency)}hz-${wave}.wav`
        : mode === 'sweep'
          ? `sweep-${Math.round(sweepStart)}to${Math.round(sweepEnd)}hz.wav`
          : `binaural-${Math.round(binauralBase)}hz-beat${binauralBeat}hz.wav`
    downloadBlob(blob, filename, { brand: true })
  }

  const cycleStereo = () => {
    setStereo((prev) => {
      const idx = STEREO_CYCLE.indexOf(prev)
      return STEREO_CYCLE[(idx + 1) % STEREO_CYCLE.length]
    })
  }

  const displayFreq = isPlaying
    ? liveFreqReadout
    : mode === 'tone'
      ? frequency
      : mode === 'binaural'
        ? binauralBase
        : sweepStart

  const pitchLabel =
    mode === 'binaural'
      ? `${freqToNearestNote(binauralBase)} · Δ${binauralBeat} Hz`
      : freqToNearestNote(displayFreq)

  const subBadge =
    mode === 'tone'
      ? `${copy.waveNames[wave]} · ${STEREO_SHORT[stereo]}`
      : mode === 'sweep'
        ? `${formatCompactHz(sweepStart)} → ${formatCompactHz(sweepEnd)} Hz · ${sweepDuration}s ${sweepLog ? copy.curveLog : copy.curveLinear}`
        : `L ${binauralBase} Hz · R ${Math.round((binauralBase + binauralBeat) * 10) / 10} Hz`

  const dragHint =
    mode === 'tone'
      ? copy.dragHintTone
      : mode === 'sweep'
        ? copy.dragHintSweep
        : copy.dragHintBinaural

  const modeLabel =
    mode === 'tone'
      ? copy.modeTone
      : mode === 'sweep'
        ? copy.modeSweep
        : copy.modeBinaural

  const dialNode = (
    <AudioFrequencyDial
      mode={mode}
      frequency={frequency}
      liveFreq={liveFreqReadout}
      sweepStart={sweepStart}
      sweepEnd={sweepEnd}
      binauralBase={binauralBase}
      binauralBeat={binauralBeat}
      isPlaying={isPlaying}
      isFullscreen={fullscreen.isFullscreen}
      fitViewport={!fullscreen.isFullscreen}
      pitchLabel={pitchLabel}
      subBadge={subBadge}
      dragHint=""
      dialAriaLabel={copy.dialAriaLabel}
      onFrequencyChange={setFrequency}
      onBinauralBaseChange={setBinauralBase}
    />
  )

  const scopeNode = (
    <div
      ref={scopeBoxRef}
      className={cn(
        'relative w-full overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
        fullscreen.isFullscreen
          ? 'mt-5 h-[96px] max-w-2xl sm:h-[112px]'
          : 'mt-3 h-[76px] max-w-xl sm:h-[84px]',
      )}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-hidden="true"
      />
      <span className="pt-mono pointer-events-none absolute top-1.5 left-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--pt-ink-muted)] opacity-80">
        {isPlaying ? copy.scopeLive : copy.scopePreview}
      </span>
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
          fullscreen.isFullscreen && !hudVisible && 'cursor-none',
        )}
      >
      {fullscreen.isFullscreen ? (
        <>
          {/* Pure Fullscreen Studio Instrument Centerpiece */}
          <div className="flex w-full flex-col items-center justify-center">
            <div className="mb-3 flex items-center gap-2">
              <ToolBadge tone={isPlaying ? 'accent' : 'neutral'}>
                {isPlaying ? copy.statePlaying : copy.stateIdle} ·{' '}
                {Math.round(volume * 100)}%
              </ToolBadge>
              <ToolBadge tone="neutral">{modeLabel}</ToolBadge>
            </div>
            {dialNode}
            {scopeNode}
          </div>

          {/* Auto-Hiding Bottom HUD (consistent with Countdown / Alarm / Metronome) */}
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
                  <Square className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>{isPlaying ? copy.stopBtn : copy.playBtn}</span>
              </ToolButton>

              <div className="hidden items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5 sm:inline-flex">
                {(
                  [
                    ['tone', copy.modeTone],
                    ['sweep', copy.modeSweep],
                    ['binaural', copy.modeBinaural],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={mode === id}
                    onClick={() => {
                      if (isPlaying) stopAudio()
                      setMode(id)
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      mode === id
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode !== 'binaural' && (
                <div className="hidden items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5 md:inline-flex">
                  {WAVE_KINDS.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      aria-pressed={wave === kind}
                      title={copy.waveNames[kind]}
                      aria-label={copy.waveNames[kind]}
                      onClick={() => setWave(kind)}
                      className={cn(
                        'inline-flex cursor-pointer items-center justify-center rounded-[var(--pt-radius-pill)] px-2 py-1 transition-colors',
                        wave === kind
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <WaveformGlyph kind={kind} />
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1">
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                <input
                  type="range"
                  min={0.02}
                  max={0.85}
                  step={0.01}
                  aria-label={copy.volumeLabel}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 accent-[var(--pt-accent)]"
                />
              </div>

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
          {/* Compact Single-Row Control Bar (Mode + Status on Left, Routing / WAV / Settings / Fullscreen on Right) */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                {(
                  [
                    ['tone', copy.modeTone, Activity],
                    ['sweep', copy.modeSweep, Waves],
                    ['binaural', copy.modeBinaural, Headphones],
                  ] as const
                ).map(([id, label, Icon]) => {
                  const active = mode === id
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (isPlaying) stopAudio()
                        setMode(id)
                      }}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                        active
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>

              <ToolBadge tone={isPlaying ? 'accent' : 'neutral'}>
                {isPlaying ? copy.statePlaying : copy.stateIdle} ·{' '}
                {Math.round(volume * 100)}%
              </ToolBadge>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {mode !== 'binaural' && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={cycleStereo}
                  title={copy.stereoOptions[stereo]}
                  aria-label={copy.stereoOptions[stereo]}
                  className="pt-mono min-w-[44px]"
                >
                  {STEREO_SHORT[stereo]}
                </ToolButton>
              )}

              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleExportWav}
                title={copy.exportWavTitle}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportWavShort}</span>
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

          {mode !== 'binaural' && (
            <div className="space-y-1.5">
              <span className="pt-label text-[var(--pt-ink-muted)]">
                {copy.stereoLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {STEREO_CYCLE.map((route) => {
                  const active = stereo === route
                  return (
                    <button
                      key={route}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStereo(route)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all active:scale-95',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.stereoOptions[route]}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {mode !== 'sweep' && (
            <div
              className={cn(
                'flex flex-wrap items-center justify-between gap-3',
                mode !== 'binaural' &&
                  'border-t border-[var(--pt-border-subtle)] pt-3',
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="pt-label text-[var(--pt-ink-muted)]">
                  {copy.exportDurLabel}
                </span>
                <ClampedNumberInput
                  min={1}
                  max={60}
                  value={exportSec}
                  fallback={5}
                  onCommit={setExportSec}
                  ariaLabel={copy.exportDurLabel}
                  className="pt-mono w-20 text-center"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {EXPORT_DURATION_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setExportSec(sec)}
                    className={cn(
                      'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors',
                      exportSec === sec
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Single-Focus Hardware Instrument Stage */}
      <div className="flex flex-col items-center py-1 lg:my-auto">
        {/* Tactile 270° Logarithmic Frequency Dial */}
        {dialNode}

        {/* Integrated Mini Studio Oscilloscope */}
        {scopeNode}

        {/* Waveform Selector (Tone & Sweep modes) */}
        {mode !== 'binaural' && (
          <div className="mt-3 inline-flex flex-wrap items-center justify-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
            {WAVE_KINDS.map((kind) => {
              const active = wave === kind
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWave(kind)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-pill)] px-3 py-1 text-xs font-semibold transition-colors',
                    active
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  <WaveformGlyph kind={kind} />
                  <span>{copy.waveNames[kind]}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Mode-Specific Compact Controls */}
        {mode === 'tone' && (
          <div className="mt-3 flex w-full max-w-xl flex-wrap items-center justify-center gap-1.5">
            {TONE_PRESETS.map((preset) => {
              const active = Math.abs(frequency - preset.hz) < 0.6
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFrequency(preset.hz)}
                  className={cn(
                    'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold tabular-nums transition-all active:scale-95',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                      : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        )}

        {mode === 'sweep' && (
          <div className="mt-3 flex w-full max-w-xl flex-col items-center gap-2.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <label className="flex items-center gap-1.5">
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                  {copy.sweepStart}
                </span>
                <ClampedNumberInput
                  min={20}
                  max={20000}
                  value={sweepStart}
                  fallback={20}
                  onCommit={setSweepStart}
                  ariaLabel={copy.sweepStart}
                  className="pt-mono w-24 text-center"
                />
              </label>

              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">→</span>

              <label className="flex items-center gap-1.5">
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                  {copy.sweepEnd}
                </span>
                <ClampedNumberInput
                  min={20}
                  max={20000}
                  value={sweepEnd}
                  fallback={12000}
                  onCommit={setSweepEnd}
                  ariaLabel={copy.sweepEnd}
                  className="pt-mono w-24 text-center"
                />
              </label>

              <label className="flex items-center gap-1.5">
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                  {copy.sweepDuration}
                </span>
                <ClampedNumberInput
                  min={1}
                  max={60}
                  value={sweepDuration}
                  fallback={8}
                  onCommit={setSweepDuration}
                  ariaLabel={copy.sweepDuration}
                  className="pt-mono w-16 text-center"
                />
              </label>

              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                <button
                  type="button"
                  aria-pressed={sweepLog}
                  onClick={() => setSweepLog(true)}
                  className={cn(
                    'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                    sweepLog
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.curveLog}
                </button>
                <button
                  type="button"
                  aria-pressed={!sweepLog}
                  onClick={() => setSweepLog(false)}
                  className={cn(
                    'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                    !sweepLog
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.curveLinear}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSweepStart(20)
                  setSweepEnd(20000)
                  setSweepDuration(15)
                  setSweepLog(true)
                }}
                className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]"
              >
                {copy.sweepPresetHearing}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSweepStart(40)
                  setSweepEnd(16000)
                  setSweepDuration(10)
                  setSweepLog(true)
                }}
                className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]"
              >
                {copy.sweepPresetSpeaker}
              </button>
            </div>
          </div>
        )}

        {mode === 'binaural' && (
          <div className="mt-3 flex w-full max-w-xl flex-col items-center gap-2.5">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {BINAURAL_PRESETS.map((p) => {
                const active = Math.abs(binauralBeat - p.hz) < 0.05
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBinauralBeat(p.hz)}
                    className={cn(
                      'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold tabular-nums transition-all active:scale-95',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {p.label} {p.hz}Hz
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                  {copy.binauralBase}
                </span>
                <ClampedNumberInput
                  min={80}
                  max={800}
                  value={binauralBase}
                  fallback={220}
                  onCommit={setBinauralBase}
                  ariaLabel={copy.binauralBase}
                  className="pt-mono w-20 text-center"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                  {copy.binauralBeat}
                </span>
                <ClampedNumberInput
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={binauralBeat}
                  fallback={10}
                  onCommit={setBinauralBeat}
                  ariaLabel={copy.binauralBeat}
                  className="pt-mono w-20 text-center"
                />
              </label>
            </div>

            <p className="text-center text-xs text-[var(--pt-ink-muted)]">
              {copy.binauralHint}
            </p>
          </div>
        )}

        {/* Primary Action & Inline Output Gain */}
        <div className="mt-4 flex w-full max-w-xl flex-wrap items-center justify-center gap-3">
          <ToolButton
            variant="primary"
            onClick={togglePlay}
            className="min-w-[164px]"
          >
            {isPlaying ? (
              <Square className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>{isPlaying ? copy.stopBtn : copy.playBtn}</span>
          </ToolButton>

          <div className="flex items-center gap-2 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
            <input
              type="range"
              min={0.02}
              max={0.85}
              step={0.01}
              aria-label={copy.volumeLabel}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-24 accent-[var(--pt-accent)] sm:w-28"
            />
            <span className="pt-mono w-8 text-right text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
              {Math.round(volume * 100)}%
            </span>
          </div>
        </div>

        {audioError && (
          <p className="mt-3 text-center text-xs font-medium text-[var(--pt-danger)]">
            {audioError}
          </p>
        )}
      </div>
    </ToolPanel>
      )}
    </div>

      {/* Drag, Safety & Keyboard Hints (outside the tool panel for a distraction-free first screen) */}
      <p className="flex flex-wrap items-center justify-between gap-2 px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span>
          {dragHint} · {copy.safetyTip}
        </span>
        <span>{copy.shortcutsHint}</span>
      </p>
    </div>
  )
}
