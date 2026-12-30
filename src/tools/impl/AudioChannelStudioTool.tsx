import {
  Download,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

type ProcessMode = 'stereo-ms' | 'vocal-remove' | 'vocal-isolate' | 'mono-downmix'
type MonoMethod = 'average' | 'left' | 'right'

interface ProcessedPcm {
  left: Float32Array
  right: Float32Array
  sampleRate: number
  isMonoOutput: boolean
  duration: number
}

interface MeterSnapshot {
  leftPeak: number
  rightPeak: number
  leftRms: number
  rightRms: number
  correlation: number
}

interface CopyBundle {
  deckEyebrow: string
  loadDemo: string
  replaceAudio: string
  decodeErr: string
  monoSourceHint: string
  chStereo: string
  chMono: string
  eyebrowMode: string
  titleMode: string
  resetControls: string
  modeLabels: Record<ProcessMode, string>
  modeShort: Record<ProcessMode, string>
  modeHints: Record<ProcessMode, string>
  widthLabel: string
  leftGainLabel: string
  rightGainLabel: string
  balanceLabel: string
  swapLrLabel: string
  invertLeftLabel: string
  invertRightLabel: string
  bassXoverLabel: string
  bassXoverHint: string
  sideSuppressLabel: string
  vocalBandpassLabel: string
  monoMethodLabel: string
  monoMethods: Record<MonoMethod, string>
  play: string
  pause: string
  stop: string
  abBypass: string
  badgeOriginal: string
  badgeProcessed: string
  seekHint: string
  leftChannel: string
  rightChannel: string
  metersTitle: string
  peakLabel: string
  rmsLabel: string
  phaseLabel: string
  phaseInPhase: string
  phaseWide: string
  phaseRisk: string
  eyebrowExport: string
  titleExport: string
  exportProcessedStereo: string
  exportProcessedMono: string
  exportLeftOnly: string
  exportRightOnly: string
  exportNote: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    deckEyebrow: 'Stereo Matrix & DSP',
    loadDemo: 'Load Stereo Demo',
    replaceAudio: 'Replace Audio',
    decodeErr: 'Could not decode this audio file. Try MP3, WAV, OGG, M4A, FLAC, or WebM.',
    monoSourceHint: 'Mono input detected — duplicated to L/R for M/S and channel tools.',
    chStereo: 'Stereo',
    chMono: 'Mono',
    eyebrowMode: 'DSP Processor',
    titleMode: 'Channel Matrix & Vocal Isolator',
    resetControls: 'Reset',
    modeLabels: {
      'stereo-ms': 'Stereo Width (M/S)',
      'vocal-remove': 'Vocal Remover',
      'vocal-isolate': 'Vocal Isolator',
      'mono-downmix': 'Mono Downmix',
    },
    modeShort: {
      'stereo-ms': 'M/S',
      'vocal-remove': 'KARAOKE',
      'vocal-isolate': 'VOCAL',
      'mono-downmix': 'MONO',
    },
    modeHints: {
      'stereo-ms': 'Mid/Side stereo width, L/R gain trim, balance, channel swap, and phase invert.',
      'vocal-remove': 'Cancels centered vocals (L - R) while restoring low-end Mid bass below crossover.',
      'vocal-isolate': 'Extracts centered Mid vocal/lead content with adaptive side suppression.',
      'mono-downmix': 'Combines stereo channels into a clean mono signal or isolates a single side.',
    },
    widthLabel: 'M/S Stereo Width',
    leftGainLabel: 'Left Gain',
    rightGainLabel: 'Right Gain',
    balanceLabel: 'Balance / Pan',
    swapLrLabel: 'Swap L / R',
    invertLeftLabel: 'Invert Left Phase',
    invertRightLabel: 'Invert Right Phase',
    bassXoverLabel: 'Bass Retention Crossover',
    bassXoverHint: 'Keeps centered kick & bass below cutoff',
    sideSuppressLabel: 'Side Suppression Strength',
    vocalBandpassLabel: 'Vocal Bandpass (120 Hz – 6.5 kHz)',
    monoMethodLabel: 'Downmix Source',
    monoMethods: {
      average: '(L + R) / 2',
      left: 'Left (L)',
      right: 'Right (R)',
    },
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    abBypass: 'A/B Bypass',
    badgeOriginal: 'Original',
    badgeProcessed: 'Processed',
    seekHint: 'Click waveform to seek',
    leftChannel: 'L',
    rightChannel: 'R',
    metersTitle: 'Live L/R Levels & Stereo Phase',
    peakLabel: 'Peak',
    rmsLabel: 'RMS',
    phaseLabel: 'Stereo Phase Correlation',
    phaseInPhase: 'In Phase',
    phaseWide: 'Wide Stereo',
    phaseRisk: 'Out of Phase',
    eyebrowExport: '16-Bit PCM WAV Export',
    titleExport: 'Download Processed & Split Channels',
    exportProcessedStereo: 'Export Processed Stereo .wav',
    exportProcessedMono: 'Export Processed Mono .wav',
    exportLeftOnly: 'Export Left Channel .wav',
    exportRightOnly: 'Export Right Channel .wav',
    exportNote: 'Encoded as uncompressed 16-bit PCM WAV at the original sample rate.',
  },
  'zh-CN': {
    deckEyebrow: '立体声矩阵与 DSP',
    loadDemo: '加载立体声试音',
    replaceAudio: '更换音频',
    decodeErr: '无法解码该音频文件，请尝试标准 MP3、WAV、OGG、M4A、FLAC 或 WebM。',
    monoSourceHint: '检测到单声道输入，已镜像至 L/R 以便体验声道工具。',
    chStereo: '立体声',
    chMono: '单声道',
    eyebrowMode: 'DSP 处理器',
    titleMode: '声道矩阵与人声消除 / 提取',
    resetControls: '重置参数',
    modeLabels: {
      'stereo-ms': '声场宽度 (M/S)',
      'vocal-remove': '消除人声 (伴奏)',
      'vocal-isolate': '提取人声 (中置)',
      'mono-downmix': '单声道混缩',
    },
    modeShort: {
      'stereo-ms': 'M/S',
      'vocal-remove': '伴奏',
      'vocal-isolate': '人声',
      'mono-downmix': '单声道',
    },
    modeHints: {
      'stereo-ms': 'Mid/Side 立体声宽度调节、左右声道增益微调、声像平衡、互换声道及相位反转。',
      'vocal-remove': '通过 L - R 抵消居中人声，并用一阶低通保留分频点以下的底鼓与贝斯。',
      'vocal-isolate': '抑制左右侧伴奏声场并提取居中人声，可选 120 Hz – 6.5 kHz 人声带通滤波。',
      'mono-downmix': '按 (L+R)/2 合并为单声道，或仅保留左声道 / 右声道输出。',
    },
    widthLabel: 'M/S 声场宽度',
    leftGainLabel: '左声道增益',
    rightGainLabel: '右声道增益',
    balanceLabel: '左右平衡 / 声像',
    swapLrLabel: '互换左 / 右声道',
    invertLeftLabel: '左声道反相',
    invertRightLabel: '右声道反相',
    bassXoverLabel: '低音保留分频点',
    bassXoverHint: '保留该频率以下的中置底鼓与贝斯',
    sideSuppressLabel: '侧声道抑制强度',
    vocalBandpassLabel: '人声带通滤波 (120 Hz – 6.5 kHz)',
    monoMethodLabel: '单声道混缩方式',
    monoMethods: {
      average: '(L + R) / 2',
      left: '仅左声道 (L)',
      right: '仅右声道 (R)',
    },
    play: '播放',
    pause: '暂停',
    stop: '停止',
    abBypass: 'A/B 旁通',
    badgeOriginal: '原声',
    badgeProcessed: '处理后',
    seekHint: '点击波形跳转进度',
    leftChannel: 'L',
    rightChannel: 'R',
    metersTitle: '实时 L/R 电平与相位相关表',
    peakLabel: '峰值',
    rmsLabel: 'RMS',
    phaseLabel: '立体声相位相关性',
    phaseInPhase: '同相良好',
    phaseWide: '宽广立体声',
    phaseRisk: '反相风险',
    eyebrowExport: '16-Bit PCM WAV 导出',
    titleExport: '导出处理结果与分轨单声道',
    exportProcessedStereo: '导出处理后立体声 .wav',
    exportProcessedMono: '导出处理后单声道 .wav',
    exportLeftOnly: '仅导出左声道 .wav',
    exportRightOnly: '仅导出右声道 .wav',
    exportNote: '按原始采样率编码为无压缩 16-bit PCM WAV 文件。',
  },
  ja: {
    deckEyebrow: 'ステレオマトリクス＆DSP',
    loadDemo: 'ステレオデモ読込',
    replaceAudio: '音声を差し替え',
    decodeErr: '音声ファイルをデコードできませんでした。MP3 / WAV / OGG / M4A / FLAC / WebM をお試しください。',
    monoSourceHint: 'モノラル音源を検出しました。L/R に複製して処理します。',
    chStereo: 'ステレオ',
    chMono: 'モノラル',
    eyebrowMode: 'DSP プロセッサ',
    titleMode: 'チャンネルマトリクス＆ボーカル分離',
    resetControls: 'リセット',
    modeLabels: {
      'stereo-ms': 'ステレオ幅 (M/S)',
      'vocal-remove': 'ボーカル除去',
      'vocal-isolate': 'ボーカル抽出',
      'mono-downmix': 'モノラル変換',
    },
    modeShort: {
      'stereo-ms': 'M/S',
      'vocal-remove': 'KARAOKE',
      'vocal-isolate': 'VOCAL',
      'mono-downmix': 'MONO',
    },
    modeHints: {
      'stereo-ms': 'Mid/Side 幅調整、L/R ゲイン、パンバランス、L/R 入れ替え、位相反転を実行します。',
      'vocal-remove': '中央定位ボーカルを L - R で相殺し、クロスオーバー以下の低域ベースを復元します。',
      'vocal-isolate': 'サイド成分を抑圧してセンターのボーカルを抽出し、任意で帯域フィルタを適用します。',
      'mono-downmix': '左右平均 (L+R)/2 または片側チャンネルのみでクリーンなモノラルを生成します。',
    },
    widthLabel: 'M/S ステレオ幅',
    leftGainLabel: '左チャンネルゲイン',
    rightGainLabel: '右チャンネルゲイン',
    balanceLabel: 'バランス / パン',
    swapLrLabel: 'L / R 入れ替え',
    invertLeftLabel: '左位相反転',
    invertRightLabel: '右位相反転',
    bassXoverLabel: '低音保持クロスオーバー',
    bassXoverHint: 'カットオフ以下のキック・ベースを維持',
    sideSuppressLabel: 'サイド抑圧強度',
    vocalBandpassLabel: 'ボーカル帯域通過 (120 Hz – 6.5 kHz)',
    monoMethodLabel: 'ダウンミックス方式',
    monoMethods: {
      average: '(L + R) / 2',
      left: '左のみ (L)',
      right: '右のみ (R)',
    },
    play: '再生',
    pause: '一時停止',
    stop: '停止',
    abBypass: 'A/B バイパス',
    badgeOriginal: '原音',
    badgeProcessed: '処理後',
    seekHint: '波形クリックでシーク',
    leftChannel: 'L',
    rightChannel: 'R',
    metersTitle: 'L/R ピーク・RMS＆位相相関メーター',
    peakLabel: 'Peak',
    rmsLabel: 'RMS',
    phaseLabel: 'ステレオ位相相関',
    phaseInPhase: '同相',
    phaseWide: 'ワイド',
    phaseRisk: '逆相注意',
    eyebrowExport: '16-Bit PCM WAV 書き出し',
    titleExport: '処理済み・L/R 分離 WAV ダウンロード',
    exportProcessedStereo: '処理済みステレオ .wav を書き出し',
    exportProcessedMono: '処理済みモノラル .wav を書き出し',
    exportLeftOnly: '左チャンネルのみ .wav',
    exportRightOnly: '右チャンネルのみ .wav',
    exportNote: '元のサンプルレートで非圧縮 16-bit PCM WAV として出力します。',
  },
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  )
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function dbToLin(db: number): number {
  return Math.pow(10, db / 20)
}

function linToDb(lin: number): number {
  if (lin <= 1e-5) return -96
  return Math.max(-96, 20 * Math.log10(lin))
}

function formatTime(sec: number): string {
  const s = Math.max(0, sec)
  const mins = Math.floor(s / 60)
  const rem = s - mins * 60
  return `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`
}

/** Synthesize a 4-second stereo musical test clip:
 *  - Centered vocal-like lead melody (Mid)
 *  - Centered punchy kick & sub-bass (Low Mid, tests Bass Retention Crossover)
 *  - Wide panned stereo chords & alternating L/R arpeggios (Side, tests Width & Split L/R)
 */
function buildStereoDemoPcm(sampleRate = 44100): {
  left: Float32Array
  right: Float32Array
  sampleRate: number
  originalChannels: number
} {
  const duration = 4.0
  const len = Math.floor(sampleRate * duration)
  const left = new Float32Array(len)
  const right = new Float32Array(len)

  // Melody notes (centered lead, Hz, startSec, endSec)
  const melody: Array<[number, number, number]> = [
    [440.0, 0.15, 0.85], // A4
    [523.25, 0.95, 1.55], // C5
    [587.33, 1.65, 2.35], // D5
    [659.25, 2.45, 3.05], // E5
    [523.25, 3.15, 3.85], // C5
  ]

  // Alternating L/R arpeggios (wide stereo)
  const leftArp = [261.63, 329.63, 392.0, 523.25] // C4 E4 G4 C5
  const rightArp = [293.66, 349.23, 440.0, 587.33] // D4 F4 A4 D5

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate
    const masterEnv = Math.min(1, t / 0.04) * Math.min(1, (duration - t) / 0.12)

    // 1. Centered Kick (every 0.5s) + Sub-bass (65.41 Hz C2 / 73.42 Hz D2)
    const beatPhase = t % 0.5
    const kickEnv = Math.exp(-beatPhase * 18)
    const kickFreq = 52 + 110 * Math.exp(-beatPhase * 32)
    const kick = Math.sin(2 * Math.PI * kickFreq * beatPhase) * kickEnv * 0.34
    const bassFreq = t < 2.0 ? 65.41 : 73.42
    const bass =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.18 +
        Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.05) *
      (0.75 + 0.25 * Math.sin(2 * Math.PI * 2 * t))

    // 2. Centered Vocal-like Lead Melody (rich harmonics + gentle vibrato)
    let lead = 0
    for (const [freq, start, end] of melody) {
      if (t >= start && t <= end) {
        const local = (t - start) / (end - start)
        const env = Math.sin(Math.min(1, local * 6) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - local) * 5) * (Math.PI / 2))
        const vib = 1 + 0.008 * Math.sin(2 * Math.PI * 5.4 * t)
        const f = freq * vib
        lead +=
          env *
          0.26 *
          (0.62 * Math.sin(2 * Math.PI * f * t) +
            0.26 * Math.sin(2 * Math.PI * f * 2 * t + 0.3) +
            0.12 * Math.sin(2 * Math.PI * f * 3 * t + 0.8))
      }
    }

    // 3. Wide Stereo Pad & Panned L/R Arpeggios
    const step = Math.floor(t / 0.25)
    const stepLocal = (t % 0.25) / 0.25
    const arpEnv = Math.exp(-stepLocal * 5.2) * Math.min(1, stepLocal * 25)
    const fL = leftArp[step % leftArp.length]
    const fR = rightArp[(step + 1) % rightArp.length]

    const arpLeft =
      (Math.sin(2 * Math.PI * fL * t) * 0.7 + Math.sin(2 * Math.PI * fL * 2 * t) * 0.3) *
      arpEnv *
      0.22
    const arpRight =
      (Math.sin(2 * Math.PI * fR * t) * 0.7 + Math.sin(2 * Math.PI * fR * 2 * t) * 0.3) *
      arpEnv *
      0.22

    // Opposite-phase wide stereo shimmer chord
    const padL =
      (Math.sin(2 * Math.PI * 220 * t) + 0.6 * Math.sin(2 * Math.PI * 329.63 * t + 0.6)) * 0.08
    const padR =
      (Math.sin(2 * Math.PI * 220 * t + Math.PI * 0.75) +
        0.6 * Math.sin(2 * Math.PI * 392.0 * t + 1.4)) *
      0.08

    const center = kick + bass + lead
    left[i] = clamp((center + arpLeft + arpRight * 0.12 + padL) * masterEnv, -0.98, 0.98)
    right[i] = clamp((center + arpRight + arpLeft * 0.12 + padR) * masterEnv, -0.98, 0.98)
  }

  return { left, right, sampleRate, originalChannels: 2 }
}

function computeMeterSnapshot(
  left: Float32Array,
  right: Float32Array,
  startIdx: number,
  endIdx: number,
): MeterSnapshot {
  const s = clamp(startIdx, 0, left.length)
  const e = clamp(endIdx, s, left.length)
  const count = Math.max(1, e - s)
  const stride = count > 20000 ? Math.floor(count / 20000) : 1

  let leftPeak = 0
  let rightPeak = 0
  let sumL2 = 0
  let sumR2 = 0
  let sumLR = 0
  let samples = 0

  for (let i = s; i < e; i += stride) {
    const l = left[i]
    const r = right[i]
    const al = Math.abs(l)
    const ar = Math.abs(r)
    if (al > leftPeak) leftPeak = al
    if (ar > rightPeak) rightPeak = ar
    sumL2 += l * l
    sumR2 += r * r
    sumLR += l * r
    samples++
  }

  const denom = Math.sqrt(sumL2 * sumR2)
  const correlation = denom > 1e-9 ? clamp(sumLR / denom, -1, 1) : 0

  return {
    leftPeak,
    rightPeak,
    leftRms: Math.sqrt(sumL2 / Math.max(1, samples)),
    rightRms: Math.sqrt(sumR2 / Math.max(1, samples)),
    correlation,
  }
}

function encodeWavPcm16(channels: Float32Array[], sampleRate: number): Blob {
  const numCh = channels.length
  const totalSamples = channels[0]?.length ?? 0
  const dataBytes = totalSamples * numCh * 2
  const wav = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(wav)

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numCh, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numCh * 2, true)
  view.setUint16(32, numCh * 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataBytes, true)

  let offset = 44
  for (let i = 0; i < totalSamples; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const sample = clamp(channels[ch][i], -1, 1)
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return new Blob([wav], { type: 'audio/wav' })
}

export function AudioChannelStudioTool() {
  const t = useLocalizedCopy(COPY)

  // Source audio state (stored as stereo Float32Array pair for pure PCM DSP)
  const [source, setSource] = useState<{
    left: Float32Array
    right: Float32Array
    sampleRate: number
    originalChannels: number
    duration: number
    fileName: string
  } | null>(null)
  const [error, setError] = useState('')

  // Processing mode & DSP controls
  const [mode, setMode] = useState<ProcessMode>('stereo-ms')
  // Mode 1: Stereo Width & Balance (M/S)
  const [widthPct, setWidthPct] = useState(100)
  const [leftGainDb, setLeftGainDb] = useState(0)
  const [rightGainDb, setRightGainDb] = useState(0)
  const [balancePct, setBalancePct] = useState(0)
  const [swapLr, setSwapLr] = useState(false)
  const [invertLeft, setInvertLeft] = useState(false)
  const [invertRight, setInvertRight] = useState(false)
  // Mode 2: Vocal Remover
  const [bassCrossoverHz, setBassCrossoverHz] = useState(140)
  // Mode 3: Vocal Isolator
  const [sideSuppressPct, setSideSuppressPct] = useState(85)
  const [vocalBandpass, setVocalBandpass] = useState(true)
  // Mode 4: Mono Downmix
  const [monoMethod, setMonoMethod] = useState<MonoMethod>('average')

  // Playback & A/B bypass state
  const [abBypass, setAbBypass] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playheadSec, setPlayheadSec] = useState(0)
  const [liveMeter, setLiveMeter] = useState<MeterSnapshot | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const playStartCtxTimeRef = useRef(0)
  const playStartOffsetRef = useRef(0)
  const isPlayingRef = useRef(false)
  const objectUrlsRef = useRef<string[]>([])

  const stopAudioNodeOnly = useCallback(() => {
    if (rafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const node = sourceNodeRef.current
    if (node) {
      node.onended = null
      try {
        node.stop()
      } catch {
        // ignore if already stopped
      }
      node.disconnect()
      sourceNodeRef.current = null
    }
  }, [])

  const stopPlayback = useCallback(
    (resetToZero = true) => {
      stopAudioNodeOnly()
      isPlayingRef.current = false
      setIsPlaying(false)
      if (resetToZero) {
        playStartOffsetRef.current = 0
        setPlayheadSec(0)
        setLiveMeter(null)
      }
    },
    [stopAudioNodeOnly],
  )

  useEffect(() => {
    return () => {
      stopAudioNodeOnly()
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
      if (typeof URL !== 'undefined') {
        for (const url of objectUrlsRef.current) {
          URL.revokeObjectURL(url)
        }
        objectUrlsRef.current = []
      }
    }
  }, [stopAudioNodeOnly])

  const loadBuiltInDemo = useCallback(() => {
    stopPlayback(true)
    setError('')
    const demo = buildStereoDemoPcm(44100)
    setSource({
      ...demo,
      duration: demo.left.length / demo.sampleRate,
      fileName: 'panetool-stereo-demo-4s.wav',
    })
  }, [stopPlayback])

  const handleFile = useCallback(
    async (file: File) => {
      stopPlayback(true)
      setError('')
      const AudioCtx = getAudioContextCtor()
      if (!AudioCtx) {
        setError(t.decodeErr)
        return
      }
      let tempCtx: AudioContext | null = null
      try {
        const ab = await file.arrayBuffer()
        tempCtx = new AudioCtx()
        const decoded = await tempCtx.decodeAudioData(ab.slice(0))
        const left = new Float32Array(decoded.getChannelData(0))
        const right =
          decoded.numberOfChannels > 1
            ? new Float32Array(decoded.getChannelData(1))
            : new Float32Array(left)
        setSource({
          left,
          right,
          sampleRate: decoded.sampleRate,
          originalChannels: decoded.numberOfChannels,
          duration: decoded.duration,
          fileName: file.name,
        })
      } catch {
        setError(t.decodeErr)
      } finally {
        if (tempCtx) void tempCtx.close()
      }
    },
    [stopPlayback, t.decodeErr],
  )

  const resetCurrentMode = useCallback(() => {
    if (mode === 'stereo-ms') {
      setWidthPct(100)
      setLeftGainDb(0)
      setRightGainDb(0)
      setBalancePct(0)
      setSwapLr(false)
      setInvertLeft(false)
      setInvertRight(false)
    } else if (mode === 'vocal-remove') {
      setBassCrossoverHz(140)
    } else if (mode === 'vocal-isolate') {
      setSideSuppressPct(85)
      setVocalBandpass(true)
    } else {
      setMonoMethod('average')
    }
  }, [mode])

  // Pure Float32Array PCM DSP Engine
  const processed = useMemo<ProcessedPcm | null>(() => {
    if (!source) return null
    const { left: srcL, right: srcR, sampleRate, duration } = source
    const len = srcL.length
    const outL = new Float32Array(len)
    const outR = new Float32Array(len)

    if (mode === 'stereo-ms') {
      const width = widthPct / 100
      const gainL = dbToLin(leftGainDb) * (balancePct > 0 ? 1 - balancePct / 100 : 1)
      const gainR = dbToLin(rightGainDb) * (balancePct < 0 ? 1 + balancePct / 100 : 1)
      const invL = invertLeft ? -1 : 1
      const invR = invertRight ? -1 : 1

      for (let i = 0; i < len; i++) {
        const inL = swapLr ? srcR[i] : srcL[i]
        const inR = swapLr ? srcL[i] : srcR[i]
        const mid = (inL + inR) * 0.5
        const side = (inL - inR) * 0.5
        const l = (mid + side * width) * gainL * invL
        const r = (mid - side * width) * gainR * invR
        outL[i] = clamp(l, -1, 1)
        outR[i] = clamp(r, -1, 1)
      }
    } else if (mode === 'vocal-remove') {
      // One-pole low-pass filter on Mid channel for Bass Retention Crossover
      const rc = 1 / (2 * Math.PI * bassCrossoverHz)
      const dt = 1 / sampleRate
      const alpha = dt / (rc + dt)
      let lpMid = 0

      for (let i = 0; i < len; i++) {
        const l = srcL[i]
        const r = srcR[i]
        const mid = (l + r) * 0.5
        const side = (l - r) * 0.5
        lpMid += alpha * (mid - lpMid)
        // Center cancel (L - R scaled to preserve headroom) + retained low-end Mid bass
        outL[i] = clamp(side * 1.25 + lpMid, -1, 1)
        outR[i] = clamp(-side * 1.25 + lpMid, -1, 1)
      }
    } else if (mode === 'vocal-isolate') {
      // Adaptive center extraction + optional 120 Hz - 6500 Hz vocal bandpass
      const strength = sideSuppressPct / 100
      const envAlpha = 1 - Math.exp(-1 / (sampleRate * 0.006))
      const hpAlpha = (1 / (2 * Math.PI * 120)) / (1 / (2 * Math.PI * 120) + 1 / sampleRate)
      const lpAlpha = (1 / sampleRate) / (1 / (2 * Math.PI * 6500) + 1 / sampleRate)

      let midEnv = 0
      let sideEnv = 0
      let hpPrevInL = 0
      let hpPrevOutL = 0
      let hpPrevInR = 0
      let hpPrevOutR = 0
      let lpStateL = 0
      let lpStateR = 0

      for (let i = 0; i < len; i++) {
        const mid = (srcL[i] + srcR[i]) * 0.5
        const side = (srcL[i] - srcR[i]) * 0.5
        midEnv += envAlpha * (Math.abs(mid) - midEnv)
        sideEnv += envAlpha * (Math.abs(side) - sideEnv)

        const centerMask = midEnv / (midEnv + sideEnv * 2.6 * strength + 1e-6)
        const isolatedMid = mid * (1 - strength + strength * centerMask)
        const remSide = side * (1 - strength)
        let l = isolatedMid + remSide
        let r = isolatedMid - remSide

        if (vocalBandpass) {
          const hpL = hpAlpha * (hpPrevOutL + l - hpPrevInL)
          hpPrevInL = l
          hpPrevOutL = hpL
          lpStateL += lpAlpha * (hpL - lpStateL)
          l = lpStateL

          const hpR = hpAlpha * (hpPrevOutR + r - hpPrevInR)
          hpPrevInR = r
          hpPrevOutR = hpR
          lpStateR += lpAlpha * (hpR - lpStateR)
          r = lpStateR
        }

        outL[i] = clamp(l, -1, 1)
        outR[i] = clamp(r, -1, 1)
      }
    } else {
      for (let i = 0; i < len; i++) {
        const m =
          monoMethod === 'left'
            ? srcL[i]
            : monoMethod === 'right'
              ? srcR[i]
              : (srcL[i] + srcR[i]) * 0.5
        outL[i] = m
        outR[i] = m
      }
    }

    return {
      left: outL,
      right: outR,
      sampleRate,
      isMonoOutput: mode === 'mono-downmix',
      duration,
    }
  }, [
    source,
    mode,
    widthPct,
    leftGainDb,
    rightGainDb,
    balancePct,
    swapLr,
    invertLeft,
    invertRight,
    bassCrossoverHz,
    sideSuppressPct,
    vocalBandpass,
    monoMethod,
  ])

  const activePcm = useMemo(() => {
    if (!source || !processed) return null
    return abBypass
      ? {
          left: source.left,
          right: source.right,
          sampleRate: source.sampleRate,
          duration: source.duration,
        }
      : {
          left: processed.left,
          right: processed.right,
          sampleRate: processed.sampleRate,
          duration: processed.duration,
        }
  }, [source, processed, abBypass])

  const overallMeter = useMemo<MeterSnapshot>(() => {
    if (!activePcm) {
      return { leftPeak: 0, rightPeak: 0, leftRms: 0, rightRms: 0, correlation: 0 }
    }
    return computeMeterSnapshot(activePcm.left, activePcm.right, 0, activePcm.left.length)
  }, [activePcm])

  const displayMeter = isPlaying && liveMeter ? liveMeter : overallMeter

  const startPlaybackFrom = useCallback(
    (offsetSec: number, pcm: { left: Float32Array; right: Float32Array; sampleRate: number; duration: number }) => {
      const AudioCtx = getAudioContextCtor()
      if (!AudioCtx) return
      stopAudioNodeOnly()

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') void ctx.resume()

      const audioBuffer = ctx.createBuffer(2, pcm.left.length, pcm.sampleRate)
      audioBuffer.getChannelData(0).set(pcm.left)
      audioBuffer.getChannelData(1).set(pcm.right)

      const safeOffset = clamp(offsetSec, 0, Math.max(0, pcm.duration - 0.01))
      const node = ctx.createBufferSource()
      node.buffer = audioBuffer
      node.connect(ctx.destination)
      node.onended = () => {
        if (sourceNodeRef.current === node) {
          stopPlayback(true)
        }
      }
      node.start(0, safeOffset)

      sourceNodeRef.current = node
      playStartCtxTimeRef.current = ctx.currentTime
      playStartOffsetRef.current = safeOffset
      isPlayingRef.current = true
      setIsPlaying(true)
      setPlayheadSec(safeOffset)

      const tick = () => {
        if (!isPlayingRef.current || !audioCtxRef.current) return
        const nowSec = clamp(
          playStartOffsetRef.current + (audioCtxRef.current.currentTime - playStartCtxTimeRef.current),
          0,
          pcm.duration,
        )
        setPlayheadSec(nowSec)
        const centerSample = Math.floor(nowSec * pcm.sampleRate)
        const win = Math.floor(pcm.sampleRate * 0.05)
        setLiveMeter(computeMeterSnapshot(pcm.left, pcm.right, centerSample - win, centerSample + win))
        if (nowSec < pcm.duration && typeof window !== 'undefined') {
          rafRef.current = window.requestAnimationFrame(tick)
        }
      }
      if (typeof window !== 'undefined') {
        rafRef.current = window.requestAnimationFrame(tick)
      }
    },
    [stopAudioNodeOnly, stopPlayback],
  )

  // Seamlessly hot-swap playback buffer when A/B Bypass or DSP settings change while playing
  useEffect(() => {
    if (!isPlayingRef.current || !activePcm || !audioCtxRef.current) return
    const currentPos = clamp(
      playStartOffsetRef.current + (audioCtxRef.current.currentTime - playStartCtxTimeRef.current),
      0,
      activePcm.duration,
    )
    startPlaybackFrom(currentPos, activePcm)
  }, [activePcm, startPlaybackFrom])

  const handlePlayPause = useCallback(() => {
    if (!activePcm) return
    if (isPlaying) {
      const currentPos =
        audioCtxRef.current
          ? clamp(
              playStartOffsetRef.current + (audioCtxRef.current.currentTime - playStartCtxTimeRef.current),
              0,
              activePcm.duration,
            )
          : playheadSec
      stopAudioNodeOnly()
      playStartOffsetRef.current = currentPos
      setPlayheadSec(currentPos)
      isPlayingRef.current = false
      setIsPlaying(false)
      setLiveMeter(null)
    } else {
      const startAt = playheadSec >= activePcm.duration - 0.02 ? 0 : playheadSec
      startPlaybackFrom(startAt, activePcm)
    }
  }, [activePcm, isPlaying, playheadSec, startPlaybackFrom, stopAudioNodeOnly])

  // Draw seekable dual-channel L & R waveform on Canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !activePcm || typeof window === 'undefined') return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = canvas.clientWidth || 720
    const height = canvas.clientHeight || 168
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = window.getComputedStyle(canvas)
    const colorAccent = style.getPropertyValue('--pt-accent').trim() || '#d95d39'
    const colorAccent2 = style.getPropertyValue('--pt-accent-2').trim() || '#2f6f7e'
    const colorBorder = style.getPropertyValue('--pt-border').trim() || 'rgba(128,128,128,0.3)'
    const colorInk = style.getPropertyValue('--pt-ink').trim() || '#1f2937'
    const colorMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#6b7280'

    ctx.clearRect(0, 0, width, height)

    const halfH = height / 2
    const midL = halfH * 0.5
    const midR = halfH + halfH * 0.5
    const ampScale = halfH * 0.42

    // Divider & centerlines
    ctx.strokeStyle = colorBorder
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, halfH)
    ctx.lineTo(width, halfH)
    ctx.stroke()

    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(0, midL)
    ctx.lineTo(width, midL)
    ctx.moveTo(0, midR)
    ctx.lineTo(width, midR)
    ctx.stroke()
    ctx.setLineDash([])

    const len = activePcm.left.length
    const cols = Math.max(120, Math.floor(width))
    const step = Math.max(1, Math.floor(len / cols))
    const progressX = activePcm.duration > 0 ? (playheadSec / activePcm.duration) * width : 0

    const drawChannel = (data: Float32Array, centerY: number, waveColor: string) => {
      for (let x = 0; x < cols; x++) {
        const start = x * step
        const end = Math.min(len, start + step)
        let minV = 0
        let maxV = 0
        const innerStep = step > 256 ? Math.floor(step / 128) : 1
        for (let i = start; i < end; i += innerStep) {
          const v = data[i]
          if (v < minV) minV = v
          if (v > maxV) maxV = v
        }
        const px = (x / cols) * width
        const yTop = centerY - maxV * ampScale
        const yBot = centerY - minV * ampScale
        ctx.fillStyle = waveColor
        ctx.globalAlpha = px <= progressX ? 0.95 : 0.48
        ctx.fillRect(px, yTop, Math.max(1.2, width / cols), Math.max(1.5, yBot - yTop))
      }
      ctx.globalAlpha = 1
    }

    drawChannel(activePcm.left, midL, colorAccent)
    drawChannel(activePcm.right, midR, colorAccent2)

    // Channel tags
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillStyle = colorMuted
    ctx.fillText(t.leftChannel, 8, 16)
    ctx.fillText(t.rightChannel, 8, halfH + 16)

    // Playhead cursor
    ctx.strokeStyle = colorInk
    ctx.lineWidth = 1.75
    ctx.beginPath()
    ctx.moveTo(progressX, 0)
    ctx.lineTo(progressX, height)
    ctx.stroke()
  }, [activePcm, playheadSec, t.leftChannel, t.rightChannel])

  const handleCanvasSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activePcm || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const ratio = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1)
    const targetSec = ratio * activePcm.duration
    playStartOffsetRef.current = targetSec
    setPlayheadSec(targetSec)
    if (isPlayingRef.current) {
      startPlaybackFrom(targetSec, activePcm)
    }
  }

  const triggerWavDownload = (channels: Float32Array[], suffix: string) => {
    if (!processed || !source || typeof document === 'undefined' || typeof URL === 'undefined') return
    const blob = encodeWavPcm16(channels, processed.sampleRate)
    const url = URL.createObjectURL(blob)
    objectUrlsRef.current.push(url)
    const base = source.fileName.replace(/\.[^.]+$/, '') || 'audio'
    const a = document.createElement('a')
    a.href = url
    a.download = `${base}-${suffix}.wav`
    a.click()
    window.setTimeout(() => {
      URL.revokeObjectURL(url)
      objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== url)
    }, 3000)
  }

  const phaseStatus = useMemo(() => {
    const c = displayMeter.correlation
    if (c < 0) return { label: t.phaseRisk, tone: 'danger' as const }
    if (c < 0.45) return { label: t.phaseWide, tone: 'accent2' as const }
    return { label: t.phaseInPhase, tone: 'success' as const }
  }, [displayMeter.correlation, t.phaseInPhase, t.phaseRisk, t.phaseWide])

  const meterPct = (val: number) => clamp(((linToDb(val) + 60) / 60) * 100, 0, 100)
  const corrMarkerPct = clamp(((displayMeter.correlation + 1) / 2) * 100, 0, 100)

  const stage = useAudioStageInput({
    onFiles: (files) => {
      if (files[0]) void handleFile(files[0])
    },
    hasAudio: Boolean(source),
  })

  const displayError = error || stage.fileError

  const modeList: ProcessMode[] = ['stereo-ms', 'vocal-remove', 'vocal-isolate', 'mono-downmix']

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.webm"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Headphones className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Centered Stereo Matrix Landing Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Live L/R Channel Schematic & Drop Target */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Headphones className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {t.deckEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {t.modeShort[mode]}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#12141c] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Simulated Dual-Channel L/R Waveform Bars */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-4 pt-mono text-[10px] font-bold text-[var(--pt-accent)]">
                      {t.leftChannel}
                    </span>
                    <div className="flex h-8 flex-1 items-center gap-[3px]">
                      {[28, 62, 44, 84, 52, 92, 66, 38, 76, 88, 54, 70, 42, 82, 58, 48, 72, 34].map(
                        (h, idx) => {
                          const scale =
                            mode === 'mono-downmix' && monoMethod === 'right'
                              ? 0.25
                              : mode === 'stereo-ms'
                                ? clamp(widthPct / 120, 0.35, 1.1)
                                : 1
                          return (
                            <span
                              key={idx}
                              className="flex-1 rounded-full bg-[var(--pt-accent)]/85 transition-all"
                              style={{ height: `${Math.min(100, Math.round(h * scale))}%` }}
                            />
                          )
                        },
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 pt-mono text-[10px] font-bold text-sky-400">
                      {t.rightChannel}
                    </span>
                    <div className="flex h-8 flex-1 items-center gap-[3px]">
                      {[34, 56, 72, 48, 86, 60, 44, 78, 92, 52, 68, 84, 50, 40, 74, 62, 36, 58].map(
                        (h, idx) => {
                          const scale =
                            mode === 'mono-downmix' && monoMethod === 'left'
                              ? 0.25
                              : mode === 'vocal-remove'
                                ? 0.9
                                : mode === 'vocal-isolate'
                                  ? 0.65
                                  : clamp(widthPct / 120, 0.35, 1.1)
                          return (
                            <span
                              key={idx}
                              className="flex-1 rounded-full bg-sky-400/80 transition-all"
                              style={{ height: `${Math.min(100, Math.round(h * scale))}%` }}
                            />
                          )
                        },
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex h-9 items-center justify-center rounded border border-dashed border-[var(--pt-accent)]/70 bg-white/5 px-3">
                  <span className="pt-mono text-[11px] font-semibold text-white/85">
                    {stage.stageCopy.dropHint}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>MP3 · WAV · FLAC · M4A · OGG</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadAudio} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Sliders className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {t.modeShort[mode]} · WAV
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load DSP Mode & Primary Parameter */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={t.eyebrowMode}>
                <div className="grid grid-cols-2 gap-1.5">
                  {modeList.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`cursor-pointer border px-2.5 py-2 text-left text-xs font-semibold transition-all ${
                        mode === m
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {t.modeLabels[m]}
                    </button>
                  ))}
                </div>
              </ToolField>

              <p className="text-xs text-[var(--pt-ink-muted)]">{t.modeHints[mode]}</p>

              {mode === 'stereo-ms' && (
                <ToolField label={t.widthLabel} hint={`${widthPct}%`}>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={1}
                    value={widthPct}
                    onChange={(e) => setWidthPct(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              {mode === 'vocal-remove' && (
                <ToolField
                  label={`${t.bassXoverLabel}: ${bassCrossoverHz} Hz`}
                  hint={t.bassXoverHint}
                >
                  <input
                    type="range"
                    min={60}
                    max={250}
                    step={5}
                    value={bassCrossoverHz}
                    onChange={(e) => setBassCrossoverHz(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              {mode === 'vocal-isolate' && (
                <ToolField label={t.sideSuppressLabel} hint={`${sideSuppressPct}%`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={sideSuppressPct}
                    onChange={(e) => setSideSuppressPct(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              {mode === 'mono-downmix' && (
                <ToolField label={t.monoMethodLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['average', 'left', 'right'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setMonoMethod(method)}
                        className={`cursor-pointer border px-2 py-1.5 text-center text-xs font-semibold transition-all ${
                          monoMethod === method
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {t.monoMethods[method]}
                      </button>
                    ))}
                  </div>
                </ToolField>
              )}
            </div>
          </div>

          {/* Mobile Compact Drop Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropHint}
              </div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{t.modeHints[mode]}</p>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              {modeList.map((m) => (
                <ToolButton
                  key={m}
                  variant={mode === m ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setMode(m)}
                >
                  {t.modeLabels[m]}
                </ToolButton>
              ))}
            </div>
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton variant="primary" size="md" onClick={stage.openFilePicker}>
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadAudio}</span>
            </ToolButton>
            <ToolButton variant="secondary" size="md" onClick={loadBuiltInDemo}>
              <Sparkles className="h-4 w-4" />
              <span>{t.loadDemo}</span>
            </ToolButton>
          </div>

          {displayError && <p className="text-xs text-[var(--pt-danger)]">{displayError}</p>}
        </div>
      )}

      {/* STATE 2: ACTIVE — Dual-Channel Waveform, DSP Matrix & WAV Export */}
      {source && processed && (
        <>
          <ToolPanel>
            {/* Single-Row Top Studio Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="sm" onClick={handlePlayPause}>
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? t.pause : t.play}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => stopPlayback(true)}
                  disabled={!isPlaying && playheadSec === 0}
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>{t.stop}</span>
                </ToolButton>
                <ToolBadge tone={abBypass ? 'neutral' : 'accent'}>
                  {abBypass ? t.badgeOriginal : t.badgeProcessed}
                </ToolBadge>
                <ToolToggle checked={abBypass} onChange={setAbBypass} label={t.abBypass} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="hidden items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums xl:inline-flex">
                  <span className="max-w-[180px] truncate text-[var(--pt-ink)]">
                    {source.fileName}
                  </span>
                  <span>·</span>
                  <span>{source.duration.toFixed(2)}s</span>
                  <span>·</span>
                  <span>{(source.sampleRate / 1000).toFixed(1)} kHz</span>
                  <span>·</span>
                  <span>{source.originalChannels > 1 ? t.chStereo : t.chMono}</span>
                </span>
                <ToolButton variant="secondary" size="sm" onClick={stage.openFilePicker}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.replaceAudio}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={loadBuiltInDemo}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.loadDemo}</span>
                </ToolButton>
              </div>
            </div>

            {source.originalChannels === 1 && (
              <p className="mt-2.5 text-xs text-[var(--pt-ink-muted)]">{t.monoSourceHint}</p>
            )}
            {displayError && <p className="mt-2.5 text-xs text-[var(--pt-danger)]">{displayError}</p>}

            <div className="mt-3 space-y-3.5">
              <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>{t.seekHint}</span>
                <span className="font-semibold text-[var(--pt-ink)] tabular-nums">
                  {formatTime(playheadSec)} / {formatTime(source.duration)}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
                <canvas
                  ref={canvasRef}
                  onClick={handleCanvasSeek}
                  className="h-44 w-full cursor-pointer select-none"
                />
              </div>

              {/* Live L/R Peak & RMS Level Meters + Stereo Phase Correlation */}
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-ink)]">
                    <Volume2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    <span>{t.metersTitle}</span>
                  </div>
                  <ToolBadge tone={phaseStatus.tone}>
                    {phaseStatus.label} ({displayMeter.correlation >= 0 ? '+' : ''}
                    {displayMeter.correlation.toFixed(2)})
                  </ToolBadge>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {(
                    [
                      {
                        label: t.leftChannel,
                        peak: displayMeter.leftPeak,
                        rms: displayMeter.leftRms,
                        barColor: 'bg-[var(--pt-accent)]',
                      },
                      {
                        label: t.rightChannel,
                        peak: displayMeter.rightPeak,
                        rms: displayMeter.rightRms,
                        barColor: 'bg-[var(--pt-accent-2)]',
                      },
                    ] as const
                  ).map((ch) => (
                    <div key={ch.label} className="space-y-1">
                      <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                        <span className="font-bold text-[var(--pt-ink)]">{ch.label}</span>
                        <span>
                          {t.rmsLabel} {linToDb(ch.rms).toFixed(1)} dB · {t.peakLabel}{' '}
                          {linToDb(ch.peak).toFixed(1)} dB
                        </span>
                      </div>
                      <div className="relative h-3 overflow-hidden rounded-full bg-[var(--pt-surface)]">
                        <div
                          className={cn('h-full transition-[width] duration-75', ch.barColor)}
                          style={{ width: `${meterPct(ch.rms)}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-1 bg-[var(--pt-ink)] transition-[left] duration-75"
                          style={{ left: `calc(${meterPct(ch.peak)}% - 2px)` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 space-y-1">
                  <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                    <span>-1.0</span>
                    <span className="font-semibold text-[var(--pt-ink)]">{t.phaseLabel}</span>
                    <span>+1.0</span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-[var(--pt-surface)]">
                    <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[var(--pt-border)]" />
                    <div
                      className={cn(
                        'absolute top-0 bottom-0 w-2.5 -translate-x-1/2 rounded-full transition-[left] duration-75',
                        displayMeter.correlation < 0
                          ? 'bg-[var(--pt-danger)]'
                          : displayMeter.correlation < 0.45
                            ? 'bg-[var(--pt-accent-2)]'
                            : 'bg-[var(--pt-success)]',
                      )}
                      style={{ left: `${corrMarkerPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={t.eyebrowMode}
            title={t.titleMode}
            actions={
              <ToolButton variant="ghost" size="sm" onClick={resetCurrentMode}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.resetControls}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {modeList.map((m) => (
                  <ToolButton
                    key={m}
                    variant={mode === m ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setMode(m)}
                  >
                    <Sliders className="h-3.5 w-3.5" />
                    <span>{t.modeLabels[m]}</span>
                  </ToolButton>
                ))}
              </div>

              <p className="text-xs text-[var(--pt-ink-muted)]">{t.modeHints[mode]}</p>

              {mode === 'stereo-ms' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <ToolField label={t.widthLabel} hint={`${widthPct}%`}>
                      <input
                        type="range"
                        min={0}
                        max={200}
                        step={1}
                        value={widthPct}
                        onChange={(e) => setWidthPct(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField
                      label={t.leftGainLabel}
                      hint={`${leftGainDb > 0 ? '+' : ''}${leftGainDb.toFixed(1)} dB`}
                    >
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={leftGainDb}
                        onChange={(e) => setLeftGainDb(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField
                      label={t.rightGainLabel}
                      hint={`${rightGainDb > 0 ? '+' : ''}${rightGainDb.toFixed(1)} dB`}
                    >
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={rightGainDb}
                        onChange={(e) => setRightGainDb(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField
                      label={t.balanceLabel}
                      hint={
                        balancePct === 0
                          ? 'Center'
                          : balancePct < 0
                            ? `${Math.abs(balancePct)}% L`
                            : `${balancePct}% R`
                      }
                    >
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={balancePct}
                        onChange={(e) => setBalancePct(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>

                  <div className="flex flex-wrap gap-5 pt-1">
                    <ToolToggle checked={swapLr} onChange={setSwapLr} label={t.swapLrLabel} />
                    <ToolToggle
                      checked={invertLeft}
                      onChange={setInvertLeft}
                      label={t.invertLeftLabel}
                    />
                    <ToolToggle
                      checked={invertRight}
                      onChange={setInvertRight}
                      label={t.invertRightLabel}
                    />
                  </div>
                </div>
              )}

              {mode === 'vocal-remove' && (
                <div className="max-w-md">
                  <ToolField
                    label={`${t.bassXoverLabel}: ${bassCrossoverHz} Hz`}
                    hint={t.bassXoverHint}
                  >
                    <input
                      type="range"
                      min={60}
                      max={250}
                      step={5}
                      value={bassCrossoverHz}
                      onChange={(e) => setBassCrossoverHz(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                </div>
              )}

              {mode === 'vocal-isolate' && (
                <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                  <ToolField label={t.sideSuppressLabel} hint={`${sideSuppressPct}%`}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={sideSuppressPct}
                      onChange={(e) => setSideSuppressPct(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <div className="pb-1">
                    <ToolToggle
                      checked={vocalBandpass}
                      onChange={setVocalBandpass}
                      label={t.vocalBandpassLabel}
                    />
                  </div>
                </div>
              )}

              {mode === 'mono-downmix' && (
                <div className="max-w-md">
                  <ToolField label={t.monoMethodLabel}>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['average', 'left', 'right'] as const).map((method) => (
                        <ToolButton
                          key={method}
                          variant={monoMethod === method ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setMonoMethod(method)}
                        >
                          {t.monoMethods[method]}
                        </ToolButton>
                      ))}
                    </div>
                  </ToolField>
                </div>
              )}
            </div>
          </ToolPanel>

          <ToolPanel eyebrow={t.eyebrowExport} title={t.titleExport}>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2.5">
                <ToolButton
                  variant="primary"
                  size="md"
                  onClick={() =>
                    triggerWavDownload(
                      processed.isMonoOutput ? [processed.left] : [processed.left, processed.right],
                      processed.isMonoOutput ? 'mono' : mode,
                    )
                  }
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {processed.isMonoOutput ? t.exportProcessedMono : t.exportProcessedStereo}
                  </span>
                </ToolButton>

                <ToolButton
                  variant="secondary"
                  size="md"
                  onClick={() => triggerWavDownload([processed.left], 'left-ch')}
                >
                  <Download className="h-4 w-4" />
                  <span>{t.exportLeftOnly}</span>
                </ToolButton>

                <ToolButton
                  variant="secondary"
                  size="md"
                  onClick={() => triggerWavDownload([processed.right], 'right-ch')}
                >
                  <Download className="h-4 w-4" />
                  <span>{t.exportRightOnly}</span>
                </ToolButton>
              </div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{t.exportNote}</p>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
