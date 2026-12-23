import {
  Activity,
  Download,
  Headphones,
  Play,
  Square,
  Volume2,
  Waves,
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'tone' | 'sweep' | 'binaural'
type WaveKind = OscillatorType
type StereoRoute = 'both' | 'left' | 'right' | 'out-of-phase'

interface MusicalNotePreset {
  label: string
  hz: number
}

const NOTE_PRESETS: MusicalNotePreset[] = [
  { label: 'C2 · 65.4 Hz', hz: 65.41 },
  { label: 'Sub · 100 Hz', hz: 100 },
  { label: 'C4 · 261.6 Hz', hz: 261.63 },
  { label: 'A4 · 432 Hz', hz: 432 },
  { label: 'A4 · 440 Hz', hz: 440 },
  { label: '1 kHz Ref', hz: 1000 },
  { label: '4 kHz Presence', hz: 4000 },
  { label: '8 kHz Treble', hz: 8000 },
  { label: '12 kHz Air', hz: 12000 },
  { label: '16 kHz Hearing', hz: 16000 },
]

const BINAURAL_PRESETS = [
  { id: 'delta', hz: 2.5, en: 'Delta · 2.5 Hz (Deep Sleep)', zh: 'Delta · 2.5 Hz（深度睡眠）', ja: 'デルタ · 2.5 Hz（深い睡眠）' },
  { id: 'theta', hz: 6, en: 'Theta · 6 Hz (Meditation)', zh: 'Theta · 6 Hz（冥想放松）', ja: 'シータ · 6 Hz（瞑想）' },
  { id: 'alpha', hz: 10, en: 'Alpha · 10 Hz (Calm Focus)', zh: 'Alpha · 10 Hz（平静专注）', ja: 'アルファ · 10 Hz（集中）' },
  { id: 'beta', hz: 18, en: 'Beta · 18 Hz (Active Alert)', zh: 'Beta · 18 Hz（清醒思考）', ja: 'ベータ · 18 Hz（覚醒）' },
  { id: 'gamma', hz: 40, en: 'Gamma · 40 Hz (Peak Cognition)', zh: 'Gamma · 40 Hz（高阶认知）', ja: 'ガンマ · 40 Hz（高次認知）' },
]

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function freqToNearestNote(hz: number): string {
  if (hz < 16) return 'Sub-audible'
  const midi = Math.round(69 + 12 * Math.log2(hz / 440))
  const note = NOTE_NAMES[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  const exactHz = 440 * 2 ** ((midi - 69) / 12)
  const cents = Math.round(1200 * Math.log2(hz / exactHz))
  const sign = cents > 0 ? '+' : ''
  return `${note}${octave} (${sign}${cents}¢)`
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
    default:
      return Math.sin(2 * Math.PI * t)
  }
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
  view.setUint16(20, 1, true) // PCM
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
    controlEyebrow: string
    controlTitle: string
    scopeEyebrow: string
    scopeTitle: string
    playBtn: string
    stopBtn: string
    exportWavBtn: string
    freqLabel: string
    waveLabel: string
    volumeLabel: string
    stereoLabel: string
    stereoOptions: Record<StereoRoute, string>
    waveOptions: Record<'sine' | 'square' | 'triangle' | 'sawtooth', string>
    presetsLabel: string
    sweepStart: string
    sweepEnd: string
    sweepDuration: string
    sweepCurve: string
    curveLog: string
    curveLinear: string
    binauralBase: string
    binauralBeat: string
    binauralHint: string
    exportDurLabel: string
    statLiveFreq: string
    statPitch: string
    statChannel: string
    statState: string
    statePlaying: string
    stateIdle: string
    safetyTip: string
  }
> = {
  en: {
    modeTone: 'Pure Tone',
    modeSweep: 'Frequency Sweep',
    modeBinaural: 'Binaural Beats',
    controlEyebrow: 'Web Audio Synthesizer',
    controlTitle: 'Signal Generator Controls',
    scopeEyebrow: 'Live Oscilloscope',
    scopeTitle: 'Real-Time Waveform Monitor',
    playBtn: 'Start Signal',
    stopBtn: 'Stop Signal',
    exportWavBtn: 'Export 16-bit WAV',
    freqLabel: 'Frequency (20 – 20,000 Hz)',
    waveLabel: 'Waveform',
    volumeLabel: 'Output Gain',
    stereoLabel: 'Stereo Routing & Phase Check',
    stereoOptions: {
      both: 'Stereo (L + R In-Phase)',
      left: 'Left Channel Only (L)',
      right: 'Right Channel Only (R)',
      'out-of-phase': 'Inverted Phase (L − R Polarity Check)',
    },
    waveOptions: {
      sine: 'Sine (Pure Fundamental)',
      triangle: 'Triangle (Soft Odd Harmonics)',
      square: 'Square (Crisp Odd Harmonics)',
      sawtooth: 'Sawtooth (Full Harmonics)',
    },
    presetsLabel: 'Quick Reference & Tuning Presets',
    sweepStart: 'Start Frequency (Hz)',
    sweepEnd: 'End Frequency (Hz)',
    sweepDuration: 'Sweep Duration (s)',
    sweepCurve: 'Sweep Curve',
    curveLog: 'Logarithmic (Octave-Linear · Recommended)',
    curveLinear: 'Linear (Hz/sec)',
    binauralBase: 'Carrier Base (Left Ear Hz)',
    binauralBeat: 'Beat Offset (Right − Left Hz)',
    binauralHint: 'Wear stereo headphones: Left ear hears Base Hz and Right ear hears Base + Beat Hz.',
    exportDurLabel: 'WAV Export Length (s)',
    statLiveFreq: 'Active Frequency',
    statPitch: 'Musical Pitch',
    statChannel: 'Stereo Output',
    statState: 'Oscillator',
    statePlaying: 'LIVE',
    stateIdle: 'STANDBY',
    safetyTip: 'Start at low volume (15–30%), especially above 4 kHz or with square/sawtooth waves.',
  },
  'zh-CN': {
    modeTone: '单频纯音',
    modeSweep: '扫频听力/音箱测试',
    modeBinaural: '双耳节拍',
    controlEyebrow: 'Web Audio 实时合成器',
    controlTitle: '音频信号发生器控制面板',
    scopeEyebrow: '实时示波器',
    scopeTitle: '波形输出监测',
    playBtn: '开始发声',
    stopBtn: '停止发声',
    exportWavBtn: '导出 16-bit WAV',
    freqLabel: '目标频率（20 – 20,000 Hz）',
    waveLabel: '波形类型',
    volumeLabel: '输出音量',
    stereoLabel: '左右声道与反相测试',
    stereoOptions: {
      both: '双声道同相 (L + R)',
      left: '仅左声道 (Left Only)',
      right: '仅右声道 (Right Only)',
      'out-of-phase': '左右反相 (L − R 接线极性检测)',
    },
    waveOptions: {
      sine: '正弦波 Sine（纯净基频）',
      triangle: '三角波 Triangle（柔和奇次谐波）',
      square: '方波 Square（明亮奇次谐波）',
      sawtooth: '锯齿波 Sawtooth（全谐波）',
    },
    presetsLabel: '常用校准频点与乐器调音预设',
    sweepStart: '起始频率 (Hz)',
    sweepEnd: '终止频率 (Hz)',
    sweepDuration: '扫频时长 (秒)',
    sweepCurve: '扫频曲线',
    curveLog: '对数曲线（按倍频程匀速 · 推荐）',
    curveLinear: '线性曲线（按 Hz 匀速）',
    binauralBase: '基准载波频率（左耳 Hz）',
    binauralBeat: '双耳频率差（右耳 − 左耳 Hz）',
    binauralHint: '请佩戴立体声耳机：左耳播放基准频率，右耳播放「基准 + 节拍差」频率。',
    exportDurLabel: '导出 WAV 时长 (秒)',
    statLiveFreq: '当前频率',
    statPitch: '对应音高',
    statChannel: '声道模式',
    statState: '信号状态',
    statePlaying: '输出中',
    stateIdle: '待机',
    safetyTip: '测试高频（>4 kHz）或方波/锯齿波前请先将音量调至 15%–30%，注意保护听力。',
  },
  ja: {
    modeTone: '純音トーン',
    modeSweep: '周波数スイープ',
    modeBinaural: 'バイノーラルビート',
    controlEyebrow: 'Web Audio シンセサイザー',
    controlTitle: '信号ジェネレーター設定',
    scopeEyebrow: 'ライブオシロスコープ',
    scopeTitle: 'リアルタイム波形モニター',
    playBtn: '発振スタート',
    stopBtn: '停止',
    exportWavBtn: '16-bit WAV 書き出し',
    freqLabel: '周波数（20 – 20,000 Hz）',
    waveLabel: '波形タイプ',
    volumeLabel: '出力ゲイン',
    stereoLabel: 'ステレオ出力＆位相反転テスト',
    stereoOptions: {
      both: 'ステレオ同相 (L + R)',
      left: '左チャンネルのみ (L)',
      right: '右チャンネルのみ (R)',
      'out-of-phase': '逆位相 (L − R 極性チェック)',
    },
    waveOptions: {
      sine: 'サイン波（純音）',
      triangle: '三角波（柔らかい倍音）',
      square: '矩形波（強い奇数次倍音）',
      sawtooth: 'ノコギリ波（豊かな倍音）',
    },
    presetsLabel: '基準周波数・チューニングプリセット',
    sweepStart: '開始周波数 (Hz)',
    sweepEnd: '終了周波数 (Hz)',
    sweepDuration: 'スイープ時間 (秒)',
    sweepCurve: 'スイープ曲線',
    curveLog: '対数カーブ（オクターブ均等・推奨）',
    curveLinear: 'リニアカーブ（Hz 均等）',
    binauralBase: 'ベース周波数（左耳 Hz）',
    binauralBeat: 'ビート差（右耳 − 左耳 Hz）',
    binauralHint: 'ステレオヘッドホン推奨：左耳にベース周波数、右耳にベース＋ビート差を出力します。',
    exportDurLabel: 'WAV 書き出し秒数',
    statLiveFreq: '出力周波数',
    statPitch: '音階・セント',
    statChannel: 'チャンネル',
    statState: 'ステータス',
    statePlaying: '発振中',
    stateIdle: '待機中',
    safetyTip: '4 kHz 以上の高周波や矩形波・ノコギリ波は低い音量（15–30%）からお試しください。',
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
}: {
  value: number
  min: number
  max: number
  step?: number
  fallback?: number
  onCommit: (next: number) => void
  className?: string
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
      type="number"
      min={min}
      max={max}
      step={step}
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
  const [mode, setMode] = useState<Mode>('tone')
  const [frequency, setFrequency] = useState(440)
  const [wave, setWave] = useState<'sine' | 'square' | 'triangle' | 'sawtooth'>('sine')
  const [volume, setVolume] = useState(0.25)
  const [stereo, setStereo] = useState<StereoRoute>('both')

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

  const stopAudio = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (sweepTimerRef.current !== null) {
      window.clearTimeout(sweepTimerRef.current)
      sweepTimerRef.current = null
    }

    // Capture old node references and clear live refs synchronously so a rapid
    // restart within 55ms cannot have its new nodes killed by this cleanup timer.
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

  // Draw static/idle or live oscilloscope
  const drawScope = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) return

    const w = canvas.width
    const h = canvas.height
    ctx2d.clearRect(0, 0, w, h)

    // Grid lines
    ctx2d.strokeStyle = 'rgba(140, 140, 155, 0.2)'
    ctx2d.lineWidth = 1
    ctx2d.beginPath()
    ctx2d.moveTo(0, h / 2)
    ctx2d.lineTo(w, h / 2)
    for (let x = 1; x < 8; x++) {
      ctx2d.moveTo((w * x) / 8, 0)
      ctx2d.lineTo((w * x) / 8, h)
    }
    ctx2d.stroke()

    const accent =
      getComputedStyle(document.documentElement).getPropertyValue('--pt-accent').trim() || '#f5326f'
    ctx2d.strokeStyle = accent
    ctx2d.lineWidth = 2.2
    ctx2d.beginPath()

    const analyser = analyserRef.current
    if (analyser && isPlaying) {
      const data = new Uint8Array(analyser.fftSize)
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
        const x = (i / (span - 1)) * w
        const v = (data[trigger + i] - 128) / 128
        const y = h / 2 - v * (h * 0.42)
        if (i === 0) ctx2d.moveTo(x, y)
        else ctx2d.lineTo(x, y)
      }
      ctx2d.stroke()

      if (mode === 'sweep' && ctxRef.current) {
        const elapsed = Math.max(0, ctxRef.current.currentTime - sweepStartedAtRef.current)
        const frac = Math.min(1, elapsed / Math.max(0.1, sweepDuration))
        const cur = sweepLog
          ? sweepStart * (sweepEnd / Math.max(1, sweepStart)) ** frac
          : sweepStart + (sweepEnd - sweepStart) * frac
        setLiveFreqReadout(Math.round(cur))
      }

      rafRef.current = requestAnimationFrame(drawScope)
    } else {
      // Render crisp synthetic preview of selected waveform
      const cycles = 3
      for (let i = 0; i <= w; i++) {
        const phase = (i / w) * cycles
        const amp = sampleWave(wave, phase) * Math.max(0.15, volume)
        const y = h / 2 - amp * (h * 0.38)
        if (i === 0) ctx2d.moveTo(i, y)
        else ctx2d.lineTo(i, y)
      }
      ctx2d.stroke()
    }
  }, [isPlaying, mode, sweepDuration, sweepEnd, sweepLog, sweepStart, volume, wave])

  useEffect(() => {
    drawScope()
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [drawScope])

  const startAudio = () => {
    if (isPlaying) stopAudio()
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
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

    const applyStereoGains = (route: StereoRoute) => {
      if (mode === 'binaural') {
        gainL.gain.setValueAtTime(1, now)
        gainR.gain.setValueAtTime(1, now)
        return
      }
      gainL.gain.setValueAtTime(route === 'right' ? 0 : 1, now)
      gainR.gain.setValueAtTime(route === 'left' ? 0 : route === 'out-of-phase' ? -1 : 1, now)
    }
    applyStereoGains(stereo)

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
  }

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

  const handleExportWav = () => {
    const sampleRate = 44100
    const dur = mode === 'sweep' ? Math.max(0.5, Math.min(60, sweepDuration)) : Math.max(1, Math.min(60, exportSec))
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
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download =
      mode === 'tone'
        ? `tone-${Math.round(frequency)}hz-${wave}.wav`
        : mode === 'sweep'
          ? `sweep-${Math.round(sweepStart)}to${Math.round(sweepEnd)}hz.wav`
          : `binaural-${Math.round(binauralBase)}hz-beat${binauralBeat}hz.wav`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1800)
  }

  // Logarithmic slider mapping: 0..1000 -> 20..20000 Hz
  const freqSliderVal = useMemo(() => {
    const clamped = Math.max(20, Math.min(20000, frequency))
    return Math.round((Math.log(clamped / 20) / Math.log(1000)) * 1000)
  }, [frequency])

  const displayFreq = isPlaying ? liveFreqReadout : mode === 'tone' ? frequency : mode === 'binaural' ? binauralBase : sweepStart

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statLiveFreq}
          value={`${Math.round(displayFreq * 10) / 10} Hz`}
          sub={mode === 'binaural' ? `R: ${binauralBase + binauralBeat} Hz` : undefined}
        />
        <StatTile label={copy.statPitch} value={freqToNearestNote(displayFreq)} />
        <StatTile
          label={copy.statChannel}
          value={mode === 'binaural' ? 'L ≠ R Binaural' : stereo.toUpperCase()}
        />
        <StatTile
          label={copy.statState}
          value={isPlaying ? copy.statePlaying : copy.stateIdle}
          sub={`${Math.round(volume * 100)}% gain`}
        />
      </div>

      <ToolPanel
        eyebrow={copy.controlEyebrow}
        title={copy.controlTitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <ToolButton
              variant={isPlaying ? 'secondary' : 'primary'}
              onClick={() => (isPlaying ? stopAudio() : startAudio())}
            >
              {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? copy.stopBtn : copy.playBtn}</span>
            </ToolButton>
            <ToolButton variant="ghost" onClick={handleExportWav}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.exportWavBtn}</span>
            </ToolButton>
          </div>
        }
      >
        {/* Mode Switcher */}
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              ['tone', copy.modeTone, Activity],
              ['sweep', copy.modeSweep, Waves],
              ['binaural', copy.modeBinaural, Headphones],
            ] as const
          ).map(([id, label, Icon]) => (
            <ToolButton
              key={id}
              size="sm"
              variant={mode === id ? 'primary' : 'ghost'}
              onClick={() => {
                if (isPlaying) stopAudio()
                setMode(id)
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </ToolButton>
          ))}
        </div>

        {mode === 'tone' && (
          <div className="space-y-4">
            <ToolField
              label={copy.freqLabel}
              hint={freqToNearestNote(frequency)}
              actions={
                <div className="flex items-center gap-1.5">
                  <ClampedNumberInput
                    min={20}
                    max={20000}
                    step={1}
                    value={frequency}
                    onCommit={setFrequency}
                    className="w-28 py-1 text-right pt-mono text-xs"
                  />
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">Hz</span>
                </div>
              }
            >
              <input
                type="range"
                min={0}
                max={1000}
                value={freqSliderVal}
                onChange={(e) => {
                  const s = Number(e.target.value)
                  const hz = Math.round(20 * 1000 ** (s / 1000) * 10) / 10
                  setFrequency(hz)
                }}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <div>
              <div className="pt-label mb-1.5">{copy.presetsLabel}</div>
              <div className="flex flex-wrap gap-1.5">
                {NOTE_PRESETS.map((p) => (
                  <ToolButton
                    key={p.label}
                    size="sm"
                    variant={Math.abs(frequency - p.hz) < 0.5 ? 'primary' : 'ghost'}
                    onClick={() => setFrequency(p.hz)}
                  >
                    {p.label}
                  </ToolButton>
                ))}
              </div>
            </div>
          </div>
        )}

        {mode === 'sweep' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={copy.sweepStart}>
              <ClampedNumberInput
                min={20}
                max={20000}
                value={sweepStart}
                fallback={20}
                onCommit={setSweepStart}
              />
            </ToolField>
            <ToolField label={copy.sweepEnd}>
              <ClampedNumberInput
                min={20}
                max={20000}
                value={sweepEnd}
                fallback={2000}
                onCommit={setSweepEnd}
              />
            </ToolField>
            <ToolField label={copy.sweepDuration}>
              <ClampedNumberInput
                min={1}
                max={60}
                value={sweepDuration}
                fallback={8}
                onCommit={setSweepDuration}
              />
            </ToolField>
            <ToolField label={copy.sweepCurve}>
              <ToolSelect
                value={sweepLog ? 'log' : 'linear'}
                onChange={(e) => setSweepLog(e.target.value === 'log')}
              >
                <option value="log">{copy.curveLog}</option>
                <option value="linear">{copy.curveLinear}</option>
              </ToolSelect>
            </ToolField>
          </div>
        )}

        {mode === 'binaural' && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--pt-ink-soft)]">{copy.binauralHint}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.binauralBase}>
                <ClampedNumberInput
                  min={80}
                  max={800}
                  value={binauralBase}
                  fallback={220}
                  onCommit={setBinauralBase}
                />
              </ToolField>
              <ToolField label={copy.binauralBeat}>
                <ClampedNumberInput
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={binauralBeat}
                  fallback={10}
                  onCommit={setBinauralBeat}
                />
              </ToolField>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BINAURAL_PRESETS.map((p) => (
                <ToolButton
                  key={p.id}
                  size="sm"
                  variant={binauralBeat === p.hz ? 'primary' : 'ghost'}
                  onClick={() => setBinauralBeat(p.hz)}
                >
                  {p.hz} Hz · {p.id.toUpperCase()}
                </ToolButton>
              ))}
            </div>
          </div>
        )}

        {/* Shared controls */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 border-t border-[var(--pt-border)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {mode !== 'binaural' && (
            <ToolField label={copy.waveLabel}>
              <ToolSelect
                value={wave}
                onChange={(e) => setWave(e.target.value as 'sine' | 'square' | 'triangle' | 'sawtooth')}
              >
                <option value="sine">{copy.waveOptions.sine}</option>
                <option value="triangle">{copy.waveOptions.triangle}</option>
                <option value="square">{copy.waveOptions.square}</option>
                <option value="sawtooth">{copy.waveOptions.sawtooth}</option>
              </ToolSelect>
            </ToolField>
          )}
          {mode !== 'binaural' && (
            <ToolField label={copy.stereoLabel}>
              <ToolSelect
                value={stereo}
                onChange={(e) => setStereo(e.target.value as StereoRoute)}
              >
                <option value="both">{copy.stereoOptions.both}</option>
                <option value="left">{copy.stereoOptions.left}</option>
                <option value="right">{copy.stereoOptions.right}</option>
                <option value="out-of-phase">{copy.stereoOptions['out-of-phase']}</option>
              </ToolSelect>
            </ToolField>
          )}
          <ToolField label={`${copy.volumeLabel} (${Math.round(volume * 100)}%)`}>
            <div className="flex items-center gap-2 pt-1.5">
              <Volume2 className="h-4 w-4 shrink-0 text-[var(--pt-ink-muted)]" />
              <input
                type="range"
                min={0.02}
                max={0.85}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </div>
          </ToolField>
          {mode !== 'sweep' && (
            <ToolField label={copy.exportDurLabel}>
              <ClampedNumberInput
                min={1}
                max={60}
                value={exportSec}
                fallback={5}
                onCommit={setExportSec}
              />
            </ToolField>
          )}
        </div>

        <p className="mt-3 text-xs text-[var(--pt-ink-muted)]">{copy.safetyTip}</p>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.scopeEyebrow}
        title={copy.scopeTitle}
        actions={
          <ToolBadge tone={isPlaying ? 'accent' : 'neutral'}>
            {isPlaying ? copy.statePlaying : copy.stateIdle}
          </ToolBadge>
        }
      >
        <div className="overflow-hidden rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
          <canvas
            ref={canvasRef}
            width={880}
            height={190}
            className="h-[160px] w-full sm:h-[190px]"
          />
        </div>
      </ToolPanel>
    </div>
  )
}
