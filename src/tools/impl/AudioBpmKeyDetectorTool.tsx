import {
  Activity,
  Mic,
  MicOff,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

interface AudioAnalysisResult {
  fileName: string
  durationSec: number
  sampleRate: number
  channels: number
  primaryBpm: number
  halfBpm: number
  doubleBpm: number
  confidence: number
  peakDb: number
  rmsDb: number
  waveform: number[]
  beatPositions: number[]
}

interface PitchReading {
  frequency: number
  noteName: string
  octave: number
  cents: number
  midi: number
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

const TUNING_PRESETS: Array<{ label: string; notes: Array<{ name: string; freq: number }> }> = [
  {
    label: 'Guitar (EADGBE)',
    notes: [
      { name: 'E2', freq: 82.41 },
      { name: 'A2', freq: 110.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'B3', freq: 246.94 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    label: 'Ukulele (GCEA)',
    notes: [
      { name: 'G4', freq: 392.0 },
      { name: 'C4', freq: 261.63 },
      { name: 'E4', freq: 329.63 },
      { name: 'A4', freq: 440.0 },
    ],
  },
  {
    label: 'Violin (GDAE)',
    notes: [
      { name: 'G3', freq: 196.0 },
      { name: 'D4', freq: 293.66 },
      { name: 'A4', freq: 440.0 },
      { name: 'E5', freq: 659.25 },
    ],
  },
]

const A4_OPTIONS = [432, 440, 442, 444] as const

const DECK_WAVE_BARS = [
  0.85, 0.35, 0.5, 0.28, 0.92, 0.38, 0.46, 0.3, 0.88, 0.34, 0.56, 0.26, 0.95, 0.4, 0.52, 0.32,
  0.86, 0.36, 0.48, 0.28, 0.9, 0.38, 0.54, 0.3,
]

const COPY: Record<
  LocaleId,
  {
    tabAnalyze: string
    tabTap: string
    tabTuner: string
    deckEyebrow: string
    changeFile: string
    clearFile: string
    loadDemo: string
    quickToolsLabel: string
    analyzing: string
    decodeError: string
    playAudio: string
    stopAudio: string
    statBpm: string
    statConfidence: string
    statLoudness: string
    statFormat: string
    halfTime: string
    doubleTime: string
    useInDelay: string
    eyebrowTap: string
    titleTap: string
    tapBtn: string
    tapHint: string
    resetTap: string
    manualBpm: string
    tapsCount: string
    delayTableTitle: string
    colDivision: string
    colStraight: string
    colDotted: string
    colTriplet: string
    colLfo: string
    eyebrowTuner: string
    titleTuner: string
    startMic: string
    stopMic: string
    micError: string
    a4Ref: string
    tunerIdle: string
    inTune: string
    flat: string
    sharp: string
    refTonesTitle: string
    copySummary: string
  }
> = {
  en: {
    tabAnalyze: 'Audio File BPM Analyzer',
    tabTap: 'Tap Tempo & Delay Sync',
    tabTuner: 'Live Pitch Tuner',
    deckEyebrow: 'BPM · BEAT GRID · PITCH TUNER',
    changeFile: 'Change Audio',
    clearFile: 'Clear',
    loadDemo: 'Load 124 BPM Demo Beat',
    quickToolsLabel: 'Live Tools',
    analyzing: 'Analyzing onset envelope & autocorrelation…',
    decodeError: 'Could not decode this audio file. Try standard WAV, MP3, OGG, or M4A.',
    playAudio: 'Play Preview',
    stopAudio: 'Stop',
    statBpm: 'Estimated BPM',
    statConfidence: 'Beat Confidence',
    statLoudness: 'Peak / RMS',
    statFormat: 'Audio Spec',
    halfTime: 'Half-time',
    doubleTime: 'Double-time',
    useInDelay: 'Load into Delay Table',
    eyebrowTap: 'Interactive Tempo & DAW Calculator',
    titleTap: 'Tap Tempo & Note Delay Sync',
    tapBtn: 'TAP BEAT (or Spacebar)',
    tapHint: 'Tap at least 3 times steadily to measure BPM; auto-resets after 3s idle.',
    resetTap: 'Reset',
    manualBpm: 'Active BPM',
    tapsCount: 'Taps recorded',
    delayTableTitle: 'DAW Delay / Reverb / LFO Sync Table',
    colDivision: 'Note',
    colStraight: 'Straight (ms)',
    colDotted: 'Dotted (ms)',
    colTriplet: 'Triplet (ms)',
    colLfo: 'LFO (Hz)',
    eyebrowTuner: 'Chromatic Microphone Tuner',
    titleTuner: 'Live Pitch Detector & Reference Strings',
    startMic: 'Enable Microphone Tuner',
    stopMic: 'Stop Microphone',
    micError: 'Microphone access was denied or unavailable on this device.',
    a4Ref: 'A4 Calibration',
    tunerIdle: 'Enable mic and play a steady note to see cents deviation',
    inTune: 'In Tune',
    flat: 'Flat (Tune Up)',
    sharp: 'Sharp (Tune Down)',
    refTonesTitle: 'Playable Instrument Reference Tones',
    copySummary: 'Copy Report',
  },
  'zh-CN': {
    tabAnalyze: '音频文件 BPM 测速',
    tabTap: '手动打拍与延迟换算',
    tabTuner: '实时乐器调音器',
    deckEyebrow: 'BPM 测速 · 节拍网格 · 调音器',
    changeFile: '更换音频',
    clearFile: '清空',
    loadDemo: '加载 124 BPM 示例鼓点',
    quickToolsLabel: '实时工具',
    analyzing: '正在计算瞬态包络与自相关 BPM…',
    decodeError: '无法解码该音频文件，请尝试标准 WAV、MP3、OGG 或 M4A 文件。',
    playAudio: '试听音频',
    stopAudio: '停止播放',
    statBpm: '估算 BPM',
    statConfidence: '节拍置信度',
    statLoudness: '峰值 / 均方根响度',
    statFormat: '音频规格',
    halfTime: '半速候选',
    doubleTime: '倍速候选',
    useInDelay: '同步到延迟表',
    eyebrowTap: '节拍打点与 DAW 同步表',
    titleTap: 'Tap Tempo 手动测速与音符毫秒表',
    tapBtn: '点击打拍（或按空格键）',
    tapHint: '连续稳定敲击 3 次以上即可测出实时 BPM，停顿超过 3 秒自动重置。',
    resetTap: '重置',
    manualBpm: '当前 BPM',
    tapsCount: '已记录拍数',
    delayTableTitle: 'DAW 延迟 / 混响预延迟 / LFO 频率换算表',
    colDivision: '音符时值',
    colStraight: '标准 (ms)',
    colDotted: '附点 (ms)',
    colTriplet: '三连音 (ms)',
    colLfo: 'LFO (Hz)',
    eyebrowTuner: '十二平均律麦克风调音器',
    titleTuner: '实时音高检测与标准参考音',
    startMic: '开启麦克风调音',
    stopMic: '关闭麦克风',
    micError: '无法访问麦克风，请检查浏览器权限或音频输入设备。',
    a4Ref: 'A4 基准音高',
    tunerIdle: '开启麦克风后弹奏或哼唱单音，实时显示音名与音分偏差',
    inTune: '音准准确',
    flat: '偏低（需拧紧）',
    sharp: '偏高（需放松）',
    refTonesTitle: '乐器定弦标准音试听',
    copySummary: '复制分析摘要',
  },
  ja: {
    tabAnalyze: '音声ファイル BPM 解析',
    tabTap: 'タップテンポ＆ディレイ計算',
    tabTuner: 'ライブ音程チューナー',
    deckEyebrow: 'BPM 解析 · ビートグリッド · チューナー',
    changeFile: '音声を変更',
    clearFile: 'クリア',
    loadDemo: '124 BPM デモビートを読込',
    quickToolsLabel: 'ライブツール',
    analyzing: 'オンセット包絡線と自己相関から BPM を計算中…',
    decodeError: '音声をデコードできませんでした。WAV / MP3 / OGG / M4A をお試しください。',
    playAudio: 'プレビュー再生',
    stopAudio: '停止',
    statBpm: '推定 BPM',
    statConfidence: 'ビート信頼度',
    statLoudness: 'ピーク / RMS',
    statFormat: '音声仕様',
    halfTime: 'ハーフタイム',
    doubleTime: 'ダブルタイム',
    useInDelay: 'ディレイ表へ反映',
    eyebrowTap: 'テンポ計測＆DAW 同期計算',
    titleTap: 'タップテンポ＆音符ディレイ計算機',
    tapBtn: 'ビートをタップ（Space キー）',
    tapHint: '3回以上リズムよくタップすると BPM を算出します（3秒空くと自動リセット）。',
    resetTap: 'リセット',
    manualBpm: '適用 BPM',
    tapsCount: 'タップ回数',
    delayTableTitle: 'DAW ディレイ / リバーブ / LFO 同期テーブル',
    colDivision: '音符',
    colStraight: '通常 (ms)',
    colDotted: '付点 (ms)',
    colTriplet: '3連符 (ms)',
    colLfo: 'LFO (Hz)',
    eyebrowTuner: 'クロマチック・マイクチューナー',
    titleTuner: 'リアルタイム音程検出＆基準音',
    startMic: 'マイクチューナー開始',
    stopMic: 'マイク停止',
    micError: 'マイクへのアクセスが拒否されたか利用できません。',
    a4Ref: 'A4 基準ピッチ',
    tunerIdle: 'マイクを開始して単音を鳴らすと音名とセント誤差を表示します',
    inTune: 'ジャスト',
    flat: '低い（上げてください）',
    sharp: '高い（下げてください）',
    refTonesTitle: '楽器チューニング基準音再生',
    copySummary: 'レポートをコピー',
  },
}

function synthesizeDemoBeatBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate || 44100
  const targetBpm = 124
  const beatSec = 60 / targetBpm
  const dur = beatSec * 16 // 4 bars
  const len = Math.floor(sr * dur)
  const buf = ctx.createBuffer(2, len, sr)
  const left = buf.getChannelData(0)
  const right = buf.getChannelData(1)
  const bassNotes = [110, 110, 130.81, 146.83]

  for (let i = 0; i < len; i++) {
    const t = i / sr
    const beatPos = t % beatSec
    const beatIdx = Math.floor(t / beatSec)
    const kickEnv = Math.exp(-beatPos * 22)
    const kickFreq = 48 + 110 * Math.exp(-beatPos * 38)
    const kick = Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv * 0.65

    const offbeatPos = (t + beatSec * 0.5) % beatSec
    const hatEnv = Math.exp(-offbeatPos * 60)
    const hat = Math.sin(2 * Math.PI * 6800 * t + Math.sin(2 * Math.PI * 1900 * t)) * hatEnv * 0.14

    const bassFreq = bassNotes[Math.floor(beatIdx / 4) % bassNotes.length]
    const bassEnv = Math.exp(-beatPos * 5.5) * Math.min(1, beatPos / 0.01)
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.28

    const sample = Math.max(-0.95, Math.min(0.95, kick + hat + bass))
    left[i] = sample
    right[i] = sample
  }
  return buf
}

function analyzeAudioBuffer(fileName: string, buffer: AudioBuffer): AudioAnalysisResult {
  const sr = buffer.sampleRate
  const len = buffer.length
  const channels = buffer.numberOfChannels
  const mono = new Float32Array(len)

  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < len; i++) {
      mono[i] += data[i] / channels
    }
  }

  let peak = 0
  let sumSq = 0
  for (let i = 0; i < len; i++) {
    const a = Math.abs(mono[i])
    if (a > peak) peak = a
    sumSq += mono[i] * mono[i]
  }
  const rms = Math.sqrt(sumSq / Math.max(1, len))
  const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -96
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -96

  // Downsampled waveform for UI (160 bars)
  const bars = 160
  const blockSize = Math.max(1, Math.floor(len / bars))
  const waveform: number[] = []
  for (let b = 0; b < bars; b++) {
    const start = b * blockSize
    const end = Math.min(len, start + blockSize)
    let maxAmp = 0
    for (let i = start; i < end; i++) {
      const v = Math.abs(mono[i])
      if (v > maxAmp) maxAmp = v
    }
    waveform.push(maxAmp)
  }

  // Onset strength envelope (frame ~11.6ms at 44.1kHz)
  const hop = Math.max(256, Math.round(sr / 86))
  const frameCount = Math.floor(len / hop)
  const energies = new Float32Array(frameCount)
  for (let f = 0; f < frameCount; f++) {
    const start = f * hop
    let e = 0
    for (let i = 0; i < hop && start + i < len; i++) {
      const s = mono[start + i]
      e += s * s
    }
    energies[f] = Math.sqrt(e / hop)
  }

  const onset = new Float32Array(frameCount)
  let meanOnset = 0
  for (let f = 1; f < frameCount; f++) {
    const diff = energies[f] - energies[f - 1]
    onset[f] = diff > 0 ? diff : 0
    meanOnset += onset[f]
  }
  meanOnset /= Math.max(1, frameCount)

  // Autocorrelation over BPM range 65..185
  const fps = sr / hop
  const minLag = Math.max(2, Math.floor((60 / 185) * fps))
  const maxLag = Math.min(frameCount - 2, Math.ceil((60 / 65) * fps))
  let bestLag = minLag
  let bestScore = -1
  let totalScore = 0
  let lagCount = 0

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0
    const n = frameCount - lag
    for (let i = 0; i < n; i++) {
      corr += onset[i] * onset[i + lag]
    }
    corr /= Math.max(1, n)
    // Gentle preference for human tempo center (~118 BPM)
    const bpmAtLag = (60 * fps) / lag
    const prior = 1 + 0.18 * Math.exp(-Math.pow((bpmAtLag - 118) / 42, 2))
    const weighted = corr * prior
    totalScore += weighted
    lagCount++
    if (weighted > bestScore) {
      bestScore = weighted
      bestLag = lag
    }
  }

  const rawBpm = bestLag > 0 ? (60 * fps) / bestLag : 120
  const primaryBpm = Math.round(rawBpm * 10) / 10
  const avgScore = lagCount > 0 ? totalScore / lagCount : 0.0001
  const ratio = bestScore / Math.max(1e-7, avgScore)
  const confidence = Math.max(
    18,
    Math.min(99, Math.round((meanOnset > 0.001 ? ratio - 1 : 0.2) * 38 + 35)),
  )

  // Approximate beat grid positions (0..1)
  const beatStepSec = 60 / Math.max(40, primaryBpm)
  const beatPositions: number[] = []
  const maxBeats = Math.min(80, Math.floor(buffer.duration / beatStepSec))
  for (let b = 0; b <= maxBeats; b++) {
    const pos = (b * beatStepSec) / Math.max(0.01, buffer.duration)
    if (pos <= 1) beatPositions.push(pos)
  }

  return {
    fileName,
    durationSec: buffer.duration,
    sampleRate: sr,
    channels,
    primaryBpm,
    halfBpm: Math.round((primaryBpm / 2) * 10) / 10,
    doubleBpm: Math.round(primaryBpm * 2 * 10) / 10,
    confidence,
    peakDb: Math.round(peakDb * 10) / 10,
    rmsDb: Math.round(rmsDb * 10) / 10,
    waveform,
    beatPositions,
  }
}

function detectPitchAutocorr(buf: Float32Array, sampleRate: number, a4Freq: number): PitchReading | null {
  const size = buf.length
  if (size < 64 || sampleRate <= 0 || a4Freq <= 0) return null

  let mean = 0
  for (let i = 0; i < size; i++) mean += buf[i]
  mean /= size

  let rms = 0
  for (let i = 0; i < size; i++) {
    const v = buf[i] - mean
    rms += v * v
  }
  rms = Math.sqrt(rms / size)
  if (rms < 0.012) return null

  const minLag = Math.max(2, Math.floor(sampleRate / 1100))
  const maxLag = Math.min(Math.floor(size / 2) - 1, Math.floor(sampleRate / 65))
  if (maxLag <= minLag + 1) return null

  const corrs = new Float32Array(maxLag + 2)
  let crossedZero = false
  let globalMax = 0

  for (let lag = 1; lag <= maxLag + 1; lag++) {
    let num = 0
    let denA = 0
    let denB = 0
    for (let i = 0; i < size - lag; i++) {
      const a = buf[i] - mean
      const b = buf[i + lag] - mean
      num += a * b
      denA += a * a
      denB += b * b
    }
    const denom = Math.sqrt(denA * denB)
    const corr = denom > 0 ? num / denom : 0
    corrs[lag] = corr
    if (!crossedZero && corr <= 0) {
      crossedZero = true
    }
    if (crossedZero && lag >= minLag && lag <= maxLag && corr > globalMax) {
      globalMax = corr
    }
  }

  if (globalMax < 0.72) return null

  // Pick the first local peak (after initial zero crossing) >= 85% of global max
  // to avoid locking onto subharmonics (2T, 3T, ...)
  const threshold = globalMax * 0.85
  let bestLag = -1
  let seenZero = false
  let inPositive = false
  let peakLag = -1
  let peakVal = -Infinity

  for (let lag = 1; lag <= maxLag; lag++) {
    const c = corrs[lag]
    if (!seenZero) {
      if (c <= 0) seenZero = true
      continue
    }
    if (c > 0) {
      if (!inPositive) {
        inPositive = true
        peakLag = lag
        peakVal = c
      } else if (c > peakVal) {
        peakVal = c
        peakLag = lag
      }
    } else if (inPositive) {
      if (peakLag >= minLag && peakVal >= threshold) {
        bestLag = peakLag
        break
      }
      inPositive = false
      peakLag = -1
      peakVal = -Infinity
    }
  }
  if (bestLag === -1 && inPositive && peakLag >= minLag && peakVal >= threshold) {
    bestLag = peakLag
  }

  if (bestLag <= 0) return null

  // 3-point parabolic interpolation for sub-sample lag accuracy
  let refinedLag = bestLag
  if (bestLag > 1 && bestLag <= maxLag) {
    const y0 = corrs[bestLag - 1]
    const y1 = corrs[bestLag]
    const y2 = corrs[bestLag + 1]
    const denom = 2 * (y0 - 2 * y1 + y2)
    if (denom < -1e-12) {
      const shift = Math.max(-0.5, Math.min(0.5, (y0 - y2) / denom))
      refinedLag = bestLag + shift
    }
  }

  const frequency = sampleRate / refinedLag
  const midiFloat = 69 + 12 * Math.log2(frequency / a4Freq)
  const midi = Math.round(midiFloat)
  const cents = Math.round((midiFloat - midi) * 100) || 0
  const noteName = NOTE_NAMES[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  return { frequency, noteName, octave, cents, midi }
}

function clampBpm(value: number): number {
  if (!Number.isFinite(value)) return 120
  return Math.max(20, Math.min(360, value))
}

export function AudioBpmKeyDetectorTool() {
  const t = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'analyze' | 'tap' | 'tuner'>('analyze')

  // File analyzer state
  const [analysis, setAnalysis] = useState<AudioAnalysisResult | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [fileError, setFileError] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const audioBufferRef = useRef<AudioBuffer | null>(null)
  const playCtxRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null)

  // Tap tempo state
  const [bpm, setBpm] = useState(120)
  const [bpmInput, setBpmInput] = useState('120')
  const [tapTimes, setTapTimes] = useState<number[]>([])

  const commitBpm = useCallback((next: number) => {
    const clamped = clampBpm(next)
    setBpm(clamped)
    setBpmInput(String(clamped))
  }, [])

  // Tuner state
  const [micActive, setMicActive] = useState(false)
  const [micError, setMicError] = useState('')
  const [a4Ref, setA4Ref] = useState(440)
  const a4FreqRef = useRef(a4Ref)
  a4FreqRef.current = a4Ref
  const [pitch, setPitch] = useState<PitchReading | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const micCtxRef = useRef<AudioContext | null>(null)
  const micRafRef = useRef<number>(0)

  const stopPlayback = useCallback(() => {
    try {
      sourceNodeRef.current?.stop()
    } catch {
      // ignore
    }
    sourceNodeRef.current = null
    setIsPlaying(false)
  }, [])

  const handleFile = useCallback(
    async (file: File) => {
      stopPlayback()
      setAnalyzing(true)
      setFileError('')
      try {
        const arrayBuf = await file.arrayBuffer()
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const ctx = new AudioCtx()
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0))
        audioBufferRef.current = decoded
        const res = analyzeAudioBuffer(file.name, decoded)
        setAnalysis(res)
        commitBpm(Math.round(res.primaryBpm))
        await ctx.close()
      } catch {
        setFileError(t.decodeError)
      } finally {
        setAnalyzing(false)
      }
    },
    [commitBpm, stopPlayback, t.decodeError],
  )

  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      stopPlayback()
      return
    }
    const buf = audioBufferRef.current
    if (!buf) return
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!playCtxRef.current) {
      playCtxRef.current = new AudioCtx()
    }
    const ctx = playCtxRef.current
    if (ctx.state === 'suspended') void ctx.resume()
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(ctx.destination)
    src.onended = () => setIsPlaying(false)
    src.start()
    sourceNodeRef.current = src
    setIsPlaying(true)
  }, [isPlaying, stopPlayback])

  const registerTap = useCallback(() => {
    const now = performance.now()
    setTapTimes((prev) => {
      const next = prev.length > 0 && now - prev[prev.length - 1] > 3000 ? [now] : [...prev.slice(-15), now]
      if (next.length >= 2) {
        const intervals: number[] = []
        for (let i = 1; i < next.length; i++) {
          intervals.push(next[i] - next[i - 1])
        }
        const avgMs = intervals.reduce((a, b) => a + b, 0) / intervals.length
        if (avgMs > 120 && avgMs < 2000) {
          commitBpm(Math.round((60000 / avgMs) * 10) / 10)
        }
      }
      return next
    })
  }, [commitBpm])

  useEffect(() => {
    if (tab !== 'tap') return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') {
        e.preventDefault()
        registerTap()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tab, registerTap])

  const stopMic = useCallback(() => {
    cancelAnimationFrame(micRafRef.current)
    micStreamRef.current?.getTracks().forEach((tr) => tr.stop())
    micStreamRef.current = null
    if (micCtxRef.current) {
      void micCtxRef.current.close()
      micCtxRef.current = null
    }
    setMicActive(false)
    setPitch(null)
  }, [])

  const startMic = useCallback(async () => {
    setMicError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtx()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      src.connect(analyser)

      micStreamRef.current = stream
      micCtxRef.current = ctx
      setMicActive(true)

      const buffer = new Float32Array(analyser.fftSize)
      const loop = () => {
        analyser.getFloatTimeDomainData(buffer)
        const reading = detectPitchAutocorr(buffer, ctx.sampleRate, a4FreqRef.current)
        setPitch(reading)
        micRafRef.current = requestAnimationFrame(loop)
      }
      micRafRef.current = requestAnimationFrame(loop)
    } catch {
      setMicError(t.micError)
      stopMic()
    }
  }, [stopMic, t.micError])

  useEffect(() => {
    return () => {
      stopPlayback()
      stopMic()
    }
  }, [stopPlayback, stopMic])

  const playRefTone = (freq: number) => {
    const scaled = freq * (a4Ref / 440)
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(scaled, ctx.currentTime)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 1.15)
    window.setTimeout(() => void ctx.close(), 1250)
  }

  const safeBpm = clampBpm(bpm)

  const delayRows = useMemo(() => {
    const quarterMs = 60000 / safeBpm
    const divisions = [
      { name: '1/1', mult: 4 },
      { name: '1/2', mult: 2 },
      { name: '1/4', mult: 1 },
      { name: '1/8', mult: 0.5 },
      { name: '1/16', mult: 0.25 },
      { name: '1/32', mult: 0.125 },
    ]
    return divisions.map((d) => {
      const straight = quarterMs * d.mult
      const dotted = straight * 1.5
      const triplet = straight * (2 / 3)
      const hz = 1000 / straight
      return {
        name: d.name,
        straight: straight.toFixed(1),
        dotted: dotted.toFixed(1),
        triplet: triplet.toFixed(1),
        hz: hz.toFixed(2),
      }
    })
  }, [safeBpm])

  const analysisReport = useMemo(() => {
    if (!analysis) return ''
    return [
      `File: ${analysis.fileName}`,
      `Estimated BPM: ${analysis.primaryBpm} (Half: ${analysis.halfBpm}, Double: ${analysis.doubleBpm})`,
      `Confidence: ${analysis.confidence}%`,
      `Duration: ${analysis.durationSec.toFixed(2)}s | ${analysis.sampleRate} Hz | ${analysis.channels}ch`,
      `Peak: ${analysis.peakDb} dBFS | RMS: ${analysis.rmsDb} dBFS`,
    ].join('\n')
  }, [analysis])

  const loadDemoBeat = useCallback(() => {
    stopPlayback()
    setFileError('')
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const demoBuf = synthesizeDemoBeatBuffer(ctx)
    audioBufferRef.current = demoBuf
    const res = analyzeAudioBuffer('panetool-124bpm-demo.wav', demoBuf)
    setAnalysis(res)
    commitBpm(Math.round(res.primaryBpm))
    void ctx.close()
  }, [commitBpm, stopPlayback])

  const clearAnalysis = useCallback(() => {
    stopPlayback()
    audioBufferRef.current = null
    setAnalysis(null)
    setFileError('')
  }, [stopPlayback])

  const stage = useAudioStageInput({
    onFiles: (files) => {
      if (files[0]) {
        setTab('analyze')
        void handleFile(files[0])
      }
    },
    hasAudio: Boolean(analysis),
  })

  const activeFileError = fileError || stage.fileError

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,video/webm,video/mp4"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Activity className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-2">
        <ToolButton
          variant={tab === 'analyze' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('analyze')}
        >
          <Music className="h-3.5 w-3.5" />
          <span>{t.tabAnalyze}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'tap' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('tap')}
        >
          <Activity className="h-3.5 w-3.5" />
          <span>{t.tabTap}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'tuner' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('tuner')}
        >
          <Mic className="h-3.5 w-3.5" />
          <span>{t.tabTuner}</span>
        </ToolButton>
      </div>

      {/* TAB 1 STATE 1: EMPTY — 3-Column BPM & Beat Grid Deck */}
      {tab === 'analyze' && !analysis && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — BPM & Beat Grid Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Activity className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {t.deckEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  A4 = {a4Ref} Hz
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[0.75rem] text-white/55">
                  <span>65 – 185 BPM RANGE</span>
                  <span>ONSET AUTOCORR</span>
                </div>

                <div className="relative flex h-20 w-full items-center justify-between gap-1 px-1">
                  {[0, 1, 2, 3, 4, 5].map((g) => (
                    <span
                      key={g}
                      className="pointer-events-none absolute inset-y-0 w-px bg-[var(--pt-accent)]/40"
                      style={{ left: `${(g / 5) * 100}%` }}
                    />
                  ))}
                  {DECK_WAVE_BARS.map((amp, i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-full"
                      style={{
                        height: `${Math.round(amp * 100)}%`,
                        backgroundColor: i % 4 === 0 ? 'var(--pt-accent)' : 'rgba(255,255,255,0.45)',
                      }}
                    />
                  ))}
                </div>

                <div className="text-center pt-mono text-[0.75rem] text-white/60">
                  {stage.stageCopy.dropHint}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>BEAT GRID · RMS / PEAK · DELAY SYNC</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadAudio} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Activity className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase tabular-nums">
                {safeBpm} BPM
              </span>
            </div>

            {/* RIGHT CARD — A4 Calibration & Live Tools Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={t.a4Ref}>
                <div className="grid grid-cols-4 gap-1.5">
                  {A4_OPTIONS.map((hz) => (
                    <ToolButton
                      key={hz}
                      size="sm"
                      variant={a4Ref === hz ? 'primary' : 'secondary'}
                      onClick={() => setA4Ref(hz)}
                    >
                      {hz}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={t.quickToolsLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToolButton size="sm" variant="secondary" onClick={() => setTab('tap')}>
                    <Activity className="h-3.5 w-3.5" />
                    <span>{t.tabTap}</span>
                  </ToolButton>
                  <ToolButton size="sm" variant="secondary" onClick={() => setTab('tuner')}>
                    <Mic className="h-3.5 w-3.5" />
                    <span>{t.tabTuner}</span>
                  </ToolButton>
                </div>
              </ToolField>

              <button
                type="button"
                onClick={registerTap}
                className="flex cursor-pointer items-center justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-bold text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <span>{t.tapBtn}</span>
                <span className="pt-mono text-[var(--pt-accent)] tabular-nums">{safeBpm} BPM</span>
              </button>
            </div>
          </div>

          {/* Mobile Compact Deck */}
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
              <Activity className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropHint}
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
              disabled={analyzing}
            >
              <Upload className="h-4 w-4" />
              <span>{analyzing ? t.analyzing : stage.stageCopy.uploadAudio}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={loadDemoBeat}
              disabled={analyzing}
            >
              <Sparkles className="h-4 w-4" />
              <span>{t.loadDemo}</span>
            </ToolButton>
          </div>

          {activeFileError && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {activeFileError}
            </div>
          )}
        </div>
      )}

      {/* TAB 1 STATE 2: ACTIVE — BPM Analysis Result */}
      {tab === 'analyze' && analysis && (
        <div className="space-y-4">
          <ToolPanel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{analysis.fileName}</ToolBadge>
                <ToolBadge tone="neutral">{analysis.primaryBpm} BPM</ToolBadge>
                {analyzing && <ToolBadge tone="accent2">{t.analyzing}</ToolBadge>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="sm" onClick={togglePlayback}>
                  {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? t.stopAudio : t.playAudio}</span>
                </ToolButton>
                <CopyButton value={analysisReport} label={t.copySummary} />
                <ToolButton variant="secondary" size="sm" onClick={stage.openFilePicker}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.changeFile}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={clearAnalysis}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.clearFile}</span>
                </ToolButton>
              </div>
            </div>
            {activeFileError && (
              <p className="mt-2 text-xs font-medium text-[var(--pt-danger)]">{activeFileError}</p>
            )}
          </ToolPanel>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label={t.statBpm}
              value={`${analysis.primaryBpm} BPM`}
              sub={`${t.halfTime}: ${analysis.halfBpm} · ${t.doubleTime}: ${analysis.doubleBpm}`}
            />
            <StatTile label={t.statConfidence} value={`${analysis.confidence}%`} />
            <StatTile
              label={t.statLoudness}
              value={`${analysis.peakDb} dB`}
              sub={`RMS ${analysis.rmsDb} dBFS`}
            />
            <StatTile
              label={t.statFormat}
              value={`${analysis.durationSec.toFixed(1)}s`}
              sub={`${(analysis.sampleRate / 1000).toFixed(1)} kHz · ${analysis.channels}ch`}
            />
          </div>

          <ToolPanel>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                {analysis.fileName}
              </span>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  commitBpm(Math.round(analysis.primaryBpm))
                  setTab('tap')
                }}
              >
                {t.useInDelay}
              </ToolButton>
            </div>
            <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <svg viewBox="0 0 640 120" className="h-28 w-full">
                {analysis.beatPositions.map((pos, idx) => (
                  <line
                    key={`beat-${idx}`}
                    x1={pos * 640}
                    y1={0}
                    x2={pos * 640}
                    y2={120}
                    stroke="var(--pt-accent)"
                    strokeOpacity={idx % 4 === 0 ? 0.5 : 0.2}
                    strokeWidth={idx % 4 === 0 ? 1.5 : 1}
                  />
                ))}
                {analysis.waveform.map((amp, idx) => {
                  const h = Math.max(4, amp * 102)
                  const x = (idx / analysis.waveform.length) * 640
                  return (
                    <rect
                      key={`bar-${idx}`}
                      x={x}
                      y={60 - h / 2}
                      width={2.6}
                      height={h}
                      rx={1}
                      fill="var(--pt-ink)"
                      fillOpacity={0.78}
                    />
                  )
                })}
              </svg>
            </div>
          </ToolPanel>
        </div>
      )}

      {tab === 'tap' && (
        <div className="grid gap-4 lg:my-auto lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <ToolPanel eyebrow={t.eyebrowTap} title={t.titleTap}>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label={t.manualBpm} value={`${safeBpm} BPM`} />
                <StatTile label={t.tapsCount} value={tapTimes.length} />
              </div>

              <button
                type="button"
                onClick={registerTap}
                className="pt-btn-primary flex h-28 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl text-base font-bold"
              >
                <Activity className="h-6 w-6" />
                <span>{t.tapBtn}</span>
              </button>

              <p className="text-xs text-[var(--pt-ink-muted)]">{t.tapHint}</p>

              <div className="flex items-end gap-2">
                <ToolField label={t.manualBpm} className="flex-1">
                  <ToolInput
                    type="number"
                    min={20}
                    max={360}
                    step={0.5}
                    value={bpmInput}
                    onChange={(e) => {
                      const raw = e.target.value
                      setBpmInput(raw)
                      if (raw.trim() === '') return
                      const parsed = Number(raw)
                      if (Number.isFinite(parsed) && parsed > 0) {
                        setBpm(clampBpm(parsed))
                      }
                    }}
                    onBlur={() => {
                      const parsed = Number(bpmInput)
                      if (bpmInput.trim() === '' || !Number.isFinite(parsed) || parsed <= 0) {
                        setBpmInput(String(safeBpm))
                      } else {
                        commitBpm(parsed)
                      }
                    }}
                  />
                </ToolField>
                <ToolButton
                  variant="ghost"
                  onClick={() => {
                    setTapTimes([])
                    commitBpm(120)
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.resetTap}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel eyebrow={`${safeBpm} BPM`} title={t.delayTableTitle}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                    <th className="py-2 pr-3 font-semibold">{t.colDivision}</th>
                    <th className="py-2 pr-3 font-semibold">{t.colStraight}</th>
                    <th className="py-2 pr-3 font-semibold">{t.colDotted}</th>
                    <th className="py-2 pr-3 font-semibold">{t.colTriplet}</th>
                    <th className="py-2 font-semibold">{t.colLfo}</th>
                  </tr>
                </thead>
                <tbody>
                  {delayRows.map((row) => (
                    <tr key={row.name} className="border-b border-[var(--pt-border-subtle)] pt-mono">
                      <td className="py-2 pr-3 font-bold text-[var(--pt-ink)]">{row.name}</td>
                      <td className="py-2 pr-3 text-[var(--pt-ink)]">{row.straight} ms</td>
                      <td className="py-2 pr-3 text-[var(--pt-ink-soft)]">{row.dotted} ms</td>
                      <td className="py-2 pr-3 text-[var(--pt-ink-soft)]">{row.triplet} ms</td>
                      <td className="py-2 text-[var(--pt-accent)]">{row.hz} Hz</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ToolPanel>
        </div>
      )}

      {tab === 'tuner' && (
        <div className="grid gap-4 lg:my-auto lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <ToolPanel
            eyebrow={t.eyebrowTuner}
            title={t.titleTuner}
            actions={
              <ToolButton
                variant={micActive ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => (micActive ? stopMic() : void startMic())}
              >
                {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{micActive ? t.stopMic : t.startMic}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ToolField label={t.a4Ref}>
                  <div className="flex flex-wrap gap-1.5">
                    {A4_OPTIONS.map((hz) => (
                      <ToolButton
                        key={hz}
                        size="sm"
                        variant={a4Ref === hz ? 'primary' : 'secondary'}
                        onClick={() => setA4Ref(hz)}
                      >
                        {hz} Hz
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                {pitch && (
                  <ToolBadge
                    tone={
                      Math.abs(pitch.cents) <= 5
                        ? 'success'
                        : Math.abs(pitch.cents) <= 15
                          ? 'accent2'
                          : 'danger'
                    }
                  >
                    {Math.abs(pitch.cents) <= 5
                      ? t.inTune
                      : pitch.cents < 0
                        ? t.flat
                        : t.sharp}
                  </ToolBadge>
                )}
              </div>

              {micError && (
                <p className="text-xs font-medium text-[var(--pt-danger)]">{micError}</p>
              )}

              <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-7">
                <div className="pt-mono text-5xl font-extrabold tracking-tight text-[var(--pt-ink)]">
                  {pitch ? `${pitch.noteName}${pitch.octave}` : '--'}
                </div>
                <div className="pt-mono mt-1 text-xs text-[var(--pt-ink-muted)]">
                  {pitch
                    ? `${pitch.frequency.toFixed(1)} Hz · ${pitch.cents >= 0 ? '+' : ''}${pitch.cents} cents`
                    : t.tunerIdle}
                </div>

                {/* Cents meter bar */}
                <div className="relative mt-5 h-3 w-full max-w-md rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)]">
                  <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-[var(--pt-success)]" />
                  {pitch && (
                    <div
                      className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-all duration-75"
                      style={{
                        left: `${Math.max(4, Math.min(96, 50 + pitch.cents))}%`,
                        backgroundColor:
                          Math.abs(pitch.cents) <= 5
                            ? 'var(--pt-success)'
                            : 'var(--pt-accent)',
                      }}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex w-full max-w-md justify-between pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  <span>-50¢</span>
                  <span>0¢</span>
                  <span>+50¢</span>
                </div>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel eyebrow={`A4 = ${a4Ref} Hz`} title={t.refTonesTitle}>
            <div className="space-y-4">
              {TUNING_PRESETS.map((preset) => (
                <div key={preset.label} className="space-y-1.5">
                  <div className="pt-label">{preset.label}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {preset.notes.map((n) => (
                      <ToolButton
                        key={`${preset.label}-${n.name}`}
                        variant="secondary"
                        size="sm"
                        onClick={() => playRefTone(n.freq)}
                      >
                        <Volume2 className="h-3 w-3" />
                        <span className="pt-mono">{n.name}</span>
                      </ToolButton>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
