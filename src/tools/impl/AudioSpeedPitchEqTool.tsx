import {
  Download,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

const EQ_BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const
const EQ_LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'] as const

type EqPresetKey = 'flat' | 'bass' | 'vocal' | 'podcast' | 'lofi' | 'treble'
type FxPresetKey = 'original' | 'slowedReverb' | 'nightcore' | 'podcast' | 'lofi' | 'reverseDream'

const EQ_PRESETS: Record<EqPresetKey, number[]> = {
  flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  bass: [7, 6, 4.5, 2, 0, -1, -1, 0, 1, 1.5],
  vocal: [-3, -2, -1, 1.5, 3.5, 4.5, 4, 2.5, 1, -1],
  podcast: [-6, -4, -1.5, 1, 2.5, 3.5, 3, 1.5, -1, -3],
  lofi: [-8, -5, -1, 2.5, 3, 2, -2, -6, -9, -11],
  treble: [-1, -1, 0, 0, 0.5, 1.5, 3, 5, 6.5, 7],
}

interface CopyBundle {
  deckEyebrow: string
  changeFile: string
  clearFile: string
  loadDemo: string
  decoding: string
  fxPresetsTitle: string
  fxPresetsEyebrow: string
  fxNames: Record<FxPresetKey, string>
  transportTitle: string
  transportEyebrow: string
  play: string
  pause: string
  stop: string
  loop: string
  resetAll: string
  exportWav: string
  exporting: string
  speedPitchTitle: string
  speedPitchEyebrow: string
  speedLabel: string
  semitoneLabel: string
  speedHint: string
  gainLabel: string
  reverbMixLabel: string
  reverbSizeLabel: string
  reverseLabel: string
  monoLabel: string
  normalizeLabel: string
  eqTitle: string
  eqEyebrow: string
  eqPresetNames: Record<EqPresetKey, string>
  statOrigDur: string
  statOutDur: string
  statFormat: string
  statPeak: string
  peakNormalized: string
  peakRaw: string
  demoTrackName: string
  errDecode: string
  exportedMsg: (name: string, size: string) => string
  spectrumLabel: string
  eqCurveLabel: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    deckEyebrow: 'SPEED · PITCH · 10-BAND EQ',
    changeFile: 'Change Audio',
    clearFile: 'Clear',
    loadDemo: 'Load Synth Demo Track',
    decoding: 'Decoding audio...',
    fxPresetsTitle: 'Quick Studio Presets',
    fxPresetsEyebrow: 'ONE-CLICK AUDIO PROFILES',
    fxNames: {
      original: 'Original / Flat',
      slowedReverb: 'Slowed + Reverb',
      nightcore: 'Nightcore (Fast + High)',
      podcast: 'Podcast Clarity',
      lofi: 'Lo-Fi Radio',
      reverseDream: 'Reverse Dream',
    },
    transportTitle: 'Live Spectrum, EQ Curve & Playback',
    transportEyebrow: 'REAL-TIME WEB AUDIO ENGINE · INTERACTIVE SCRUB',
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    loop: 'Loop',
    resetAll: 'Reset All',
    exportWav: 'Export 16-bit WAV',
    exporting: 'Rendering WAV...',
    speedPitchTitle: 'Speed, Pitch, Reverb & Output',
    speedPitchEyebrow: 'RESAMPLING · CONVOLUTION REVERB · NORMALIZER',
    speedLabel: 'Speed / Pitch Rate',
    semitoneLabel: 'Semitone Shift',
    speedHint: 'Classic tape-style resampling couples playback speed and pitch cleanly without metallic artifacts.',
    gainLabel: 'Master Output Gain',
    reverbMixLabel: 'Reverb Wet Mix',
    reverbSizeLabel: 'Reverb Tail Length',
    reverseLabel: 'Reverse Audio',
    monoLabel: 'Mono Downmix',
    normalizeLabel: 'Peak Normalize (-0.5 dBFS)',
    eqTitle: '10-Band Graphic Equalizer',
    eqEyebrow: '32 HZ – 16 KHZ · PEAKING BIQUAD FILTERS',
    eqPresetNames: {
      flat: 'Flat',
      bass: 'Bass Boost',
      vocal: 'Vocal Boost',
      podcast: 'Podcast',
      lofi: 'Lo-Fi',
      treble: 'Treble Crisp',
    },
    statOrigDur: 'Source Duration',
    statOutDur: 'Output Duration',
    statFormat: 'Audio Stream',
    statPeak: 'Output Gain Mode',
    peakNormalized: 'Normalized (-0.5 dB)',
    peakRaw: 'Direct Gain',
    demoTrackName: 'panetool-synth-demo.wav',
    errDecode: 'Could not decode audio from this file. Try MP3, WAV, M4A, OGG, or MP4.',
    exportedMsg: (name, size) => `Exported ${name} (${size}).`,
    spectrumLabel: 'Live Spectrum',
    eqCurveLabel: 'EQ Response Curve',
  },
  'zh-CN': {
    deckEyebrow: '变速变调 · 10 段均衡器',
    changeFile: '更换音频',
    clearFile: '清空',
    loadDemo: '加载内置合成示例曲',
    decoding: '正在解码音频...',
    fxPresetsTitle: '一键音效预设',
    fxPresetsEyebrow: '常用调音与二创风格模板',
    fxNames: {
      original: '原声复位',
      slowedReverb: 'Slowed + 混响',
      nightcore: 'Nightcore 加速升调',
      podcast: '播客人声增强',
      lofi: 'Lo-Fi 复古电台',
      reverseDream: '梦幻倒放',
    },
    transportTitle: '实时频谱、EQ 响应曲线与试听',
    transportEyebrow: '实时 WEB AUDIO 音频链 · 点击进度条跳转',
    play: '播放',
    pause: '暂停',
    stop: '停止',
    loop: '循环',
    resetAll: '全部重置',
    exportWav: '导出无损 WAV',
    exporting: '正在渲染 WAV...',
    speedPitchTitle: '变速变调、混响与输出控制',
    speedPitchEyebrow: '磁带重采样 · 卷积混响 · 峰值归一化',
    speedLabel: '播放速度 / 音高倍率',
    semitoneLabel: '半音移调（Semitones）',
    speedHint: '经典磁带式重采样将速度与音高自然联动，无金属伪影，适合 Slowed+Reverb、Nightcore 与乐器移调。',
    gainLabel: '主输出增益',
    reverbMixLabel: '混响干湿比（Wet）',
    reverbSizeLabel: '混响空间尾音',
    reverseLabel: '音频倒放（Reverse）',
    monoLabel: '合并为单声道（Mono）',
    normalizeLabel: '峰值归一化（-0.5 dBFS 防削波）',
    eqTitle: '10 段图示均衡器（Graphic EQ）',
    eqEyebrow: '32 HZ – 16 KHZ · 双二阶峰值滤波器',
    eqPresetNames: {
      flat: '平直',
      bass: '重低音增强',
      vocal: '人声清晰',
      podcast: '播客降闷',
      lofi: 'Lo-Fi 电话感',
      treble: '高频通透',
    },
    statOrigDur: '原始时长',
    statOutDur: '处理后时长',
    statFormat: '采样率 / 声道',
    statPeak: '输出电平策略',
    peakNormalized: '峰值归一化 (-0.5 dB)',
    peakRaw: '直出增益',
    demoTrackName: 'panetool-synth-demo.wav',
    errDecode: '无法从该文件解码音频，请尝试常见的 MP3、WAV、M4A、OGG 或 MP4 文件。',
    exportedMsg: (name, size) => `已生成并下载 ${name}（${size}）。`,
    spectrumLabel: '实时频谱',
    eqCurveLabel: 'EQ 频响曲线',
  },
  ja: {
    deckEyebrow: '速度・ピッチ・10 バンド EQ',
    changeFile: '音声を変更',
    clearFile: 'クリア',
    loadDemo: 'シンセデモ音源を読み込む',
    decoding: '音声をデコード中...',
    fxPresetsTitle: 'ワンクリック音質プリセット',
    fxPresetsEyebrow: '定番エフェクトプロファイル',
    fxNames: {
      original: 'オリジナル / フラット',
      slowedReverb: 'Slowed + Reverb',
      nightcore: 'Nightcore（高速＋高音）',
      podcast: 'ポッドキャスト明瞭化',
      lofi: 'Lo-Fi ラジオ風',
      reverseDream: 'リバースドリーム',
    },
    transportTitle: 'リアルタイムスペクトラム・EQ カーブ・試聴',
    transportEyebrow: 'WEB AUDIO リアルタイム処理 · シーク対応',
    play: '再生',
    pause: '一時停止',
    stop: '停止',
    loop: 'ループ',
    resetAll: 'すべてリセット',
    exportWav: '16-bit WAV 書出し',
    exporting: 'WAV をレンダリング中...',
    speedPitchTitle: '速度・ピッチ・リバーブ・出力設定',
    speedPitchEyebrow: 'リサンプリング · 畳み込みリバーブ · ノーマライズ',
    speedLabel: '再生速度 / ピッチ倍率',
    semitoneLabel: '半音シフト（Semitones）',
    speedHint: 'テープ式リサンプリングにより、金属的な劣化なく速度とピッチを滑らかに連動変化させます。',
    gainLabel: 'マスターゲイン',
    reverbMixLabel: 'リバーブミックス（Wet）',
    reverbSizeLabel: '残響の長さ',
    reverseLabel: '逆再生（リバース）',
    monoLabel: 'モノラル変換',
    normalizeLabel: 'ピークノーマライズ (-0.5 dBFS)',
    eqTitle: '10 バンド・グラフィックイコライザー',
    eqEyebrow: '32 HZ – 16 KHZ · ピーキングフィルタ',
    eqPresetNames: {
      flat: 'フラット',
      bass: '重低音ブースト',
      vocal: 'ボーカル強調',
      podcast: 'ポッドキャスト',
      lofi: 'Lo-Fi',
      treble: '高音クリア',
    },
    statOrigDur: '元の長さ',
    statOutDur: '出力の長さ',
    statFormat: 'サンプルレート / ch',
    statPeak: '出力レベル制御',
    peakNormalized: 'ノーマライズ (-0.5 dB)',
    peakRaw: 'ダイレクトゲイン',
    demoTrackName: 'panetool-synth-demo.wav',
    errDecode: '音声をデコードできませんでした。MP3 / WAV / M4A / OGG / MP4 をお試しください。',
    exportedMsg: (name, size) => `${name}（${size}）を書き出しました。`,
    spectrumLabel: 'リアルタイムスペクトラム',
    eqCurveLabel: 'EQ 周波数特性',
  },
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.0'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  const tenths = Math.floor((sec % 1) * 10)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function createReverbImpulse(
  ctx: BaseAudioContext,
  durationSec: number,
  decay = 2.6,
): AudioBuffer {
  const rate = ctx.sampleRate
  const length = Math.max(1, Math.floor(rate * durationSec))
  const impulse = ctx.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    let seed = (ch + 1) * 987654321
    for (let i = 0; i < length; i++) {
      // Deterministic PRNG for consistent offline/live reverb texture
      seed = (seed * 1664525 + 1013904223) >>> 0
      const white = (seed / 0xffffffff) * 2 - 1
      const env = Math.pow(1 - i / length, decay)
      data[i] = white * env
    }
  }
  return impulse
}

function prepareSourceBuffer(
  ctx: BaseAudioContext,
  original: AudioBuffer,
  reverse: boolean,
  mono: boolean,
): AudioBuffer {
  const numChannels = mono ? 1 : original.numberOfChannels
  const length = original.length
  const out = ctx.createBuffer(numChannels, length, original.sampleRate)

  if (mono) {
    const dst = out.getChannelData(0)
    const chCount = original.numberOfChannels
    for (let c = 0; c < chCount; c++) {
      const src = original.getChannelData(c)
      for (let i = 0; i < length; i++) {
        const idx = reverse ? length - 1 - i : i
        dst[i] += src[idx] / chCount
      }
    }
  } else {
    for (let c = 0; c < numChannels; c++) {
      const src = original.getChannelData(c)
      const dst = out.getChannelData(c)
      if (reverse) {
        for (let i = 0; i < length; i++) {
          dst[i] = src[length - 1 - i]
        }
      } else {
        dst.set(src)
      }
    }
  }
  return out
}

function encodeWav16Bit(buffer: AudioBuffer, normalize: boolean): Blob {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const length = buffer.length

  let peak = 0
  if (normalize) {
    for (let c = 0; c < numChannels; c++) {
      const ch = buffer.getChannelData(c)
      for (let i = 0; i < length; i++) {
        const a = Math.abs(ch[i])
        if (a > peak) peak = a
      }
    }
  }
  const targetPeak = Math.pow(10, -0.5 / 20) // -0.5 dBFS ≈ 0.944
  const scale = normalize && peak > 1e-6 ? targetPeak / peak : 1

  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const dataSize = length * blockAlign
  const arrayBuffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(arrayBuffer)

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const channels: Float32Array[] = []
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c))

  let offset = 44
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] * scale))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

function synthesizeDemoBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate
  const dur = 6.4
  const len = Math.floor(sr * dur)
  const buf = ctx.createBuffer(2, len, sr)
  const L = buf.getChannelData(0)
  const R = buf.getChannelData(1)

  // Warm 4-chord synth progression (Cmaj7 -> Am7 -> Fmaj7 -> G6) with kick & arpeggio
  const chords = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
  ]
  const chordDur = dur / 4
  const beatDur = 0.4

  for (let i = 0; i < len; i++) {
    const t = i / sr
    const chordIdx = Math.min(3, Math.floor(t / chordDur))
    const chordT = t - chordIdx * chordDur
    const padEnv = Math.min(1, chordT / 0.08) * Math.min(1, (chordDur - chordT) / 0.14)
    const freqs = chords[chordIdx]

    let padL = 0
    let padR = 0
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k]
      const detune = (k - 1.5) * 0.6
      const wL = Math.sin(2 * Math.PI * (f + detune) * t) + 0.25 * Math.sin(4 * Math.PI * f * t)
      const wR = Math.sin(2 * Math.PI * (f - detune) * t) + 0.25 * Math.sin(4 * Math.PI * f * t)
      padL += wL * 0.09
      padR += wR * 0.09
    }

    // Bass note
    const bassFreq = freqs[0] * 0.5
    const beatT = t % beatDur
    const kickEnv = Math.exp(-beatT * 18)
    const kickFreq = 52 + 85 * Math.exp(-beatT * 34)
    const kick = Math.sin(2 * Math.PI * kickFreq * beatT) * kickEnv * 0.34
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.18 * padEnv

    // Pluck arpeggio
    const step = Math.floor(t / 0.2)
    const stepT = t % 0.2
    const arpFreq = freqs[step % freqs.length] * 2
    const arpEnv = Math.exp(-stepT * 12)
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.14
    const pan = step % 2 === 0 ? 0.72 : 0.28

    // Gentle fade out at end
    const masterEnv = Math.min(1, t / 0.04) * Math.min(1, (dur - t) / 0.15)
    L[i] = (padL * padEnv + kick + bass + arp * pan) * masterEnv
    R[i] = (padR * padEnv + kick + bass + arp * (1 - pan)) * masterEnv
  }

  return buf
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

export function AudioSpeedPitchEqTool() {
  const copy = useLocalizedCopy(COPY)

  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const [decoding, setDecoding] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string>('')
  const [statusMsg, setStatusMsg] = useState<string>('')

  const [speed, setSpeed] = useState<number>(1)
  const [eqGains, setEqGains] = useState<number[]>(() => [...EQ_PRESETS.flat])
  const [gainDb, setGainDb] = useState<number>(0)
  const [reverbMix, setReverbMix] = useState<number>(0)
  const [reverbSize, setReverbSize] = useState<number>(1.8)
  const [reverse, setReverse] = useState<boolean>(false)
  const [mono, setMono] = useState<boolean>(false)
  const [normalize, setNormalize] = useState<boolean>(true)
  const [loop, setLoop] = useState<boolean>(true)
  const [activeFxPreset, setActiveFxPreset] = useState<FxPresetKey | null>('original')

  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [playheadSec, setPlayheadSec] = useState<number>(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null)
  const eqNodesRef = useRef<BiquadFilterNode[]>([])
  const masterGainRef = useRef<GainNode | null>(null)
  const dryGainRef = useRef<GainNode | null>(null)
  const wetGainRef = useRef<GainNode | null>(null)
  const convolverRef = useRef<ConvolverNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number>(0)

  // Track logical playback position in source-buffer seconds
  const startedAtCtxTimeRef = useRef<number>(0)
  const startOffsetSourceSecRef = useRef<number>(0)
  const speedRef = useRef<number>(speed)
  speedRef.current = speed
  const loopRef = useRef<boolean>(loop)
  loopRef.current = loop

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioCtxRef.current = new Ctx()
    }
    return audioCtxRef.current
  }, [])

  const stopPlayback = useCallback((resetPos = false) => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null
        sourceNodeRef.current.stop()
        sourceNodeRef.current.disconnect()
      } catch {
        // already stopped
      }
      sourceNodeRef.current = null
    }
    setIsPlaying(false)
    if (resetPos) {
      startOffsetSourceSecRef.current = 0
      setPlayheadSec(0)
    }
  }, [])

  const startPlayback = useCallback(
    async (fromSourceSec?: number) => {
      if (!audioBuffer) return
      const ctx = getAudioCtx()
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }
      stopPlayback(false)

      const prepared = prepareSourceBuffer(ctx, audioBuffer, reverse, mono)
      const source = ctx.createBufferSource()
      source.buffer = prepared
      source.playbackRate.value = speed
      source.loop = loop

      // Build 10-band peaking EQ chain
      const filters: BiquadFilterNode[] = EQ_BANDS.map((freq, idx) => {
        const f = ctx.createBiquadFilter()
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking'
        f.frequency.value = freq
        f.Q.value = 1.4
        f.gain.value = eqGains[idx]
        return f
      })

      let tail: AudioNode = source
      for (const f of filters) {
        tail.connect(f)
        tail = f
      }

      // Parallel Dry / Wet Reverb
      const dry = ctx.createGain()
      const wet = ctx.createGain()
      const conv = ctx.createConvolver()
      conv.buffer = createReverbImpulse(ctx, reverbSize)
      dry.gain.value = 1 - reverbMix * 0.55
      wet.gain.value = reverbMix

      const master = ctx.createGain()
      master.gain.value = Math.pow(10, gainDb / 20)

      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.78

      tail.connect(dry)
      tail.connect(conv)
      conv.connect(wet)
      dry.connect(master)
      wet.connect(master)
      master.connect(analyser)
      analyser.connect(ctx.destination)

      const offset = Math.max(
        0,
        Math.min(prepared.duration - 0.01, fromSourceSec ?? startOffsetSourceSecRef.current),
      )

      sourceNodeRef.current = source
      eqNodesRef.current = filters
      masterGainRef.current = master
      dryGainRef.current = dry
      wetGainRef.current = wet
      convolverRef.current = conv
      analyserRef.current = analyser

      startedAtCtxTimeRef.current = ctx.currentTime
      startOffsetSourceSecRef.current = offset

      source.onended = () => {
        if (sourceNodeRef.current === source && !loopRef.current) {
          sourceNodeRef.current = null
          startOffsetSourceSecRef.current = 0
          setPlayheadSec(0)
          setIsPlaying(false)
        }
      }

      source.start(0, offset)
      setIsPlaying(true)
    },
    [audioBuffer, eqGains, gainDb, getAudioCtx, loop, mono, reverbMix, reverbSize, reverse, speed, stopPlayback],
  )

  // Live update EQ, Gain, Speed, Reverb Mix while playing
  useEffect(() => {
    if (!isPlaying) return
    eqNodesRef.current.forEach((node, i) => {
      node.gain.setTargetAtTime(eqGains[i], node.context.currentTime, 0.02)
    })
  }, [eqGains, isPlaying])

  useEffect(() => {
    if (!isPlaying || !masterGainRef.current) return
    masterGainRef.current.gain.setTargetAtTime(
      Math.pow(10, gainDb / 20),
      masterGainRef.current.context.currentTime,
      0.02,
    )
  }, [gainDb, isPlaying])

  useEffect(() => {
    if (!isPlaying || !dryGainRef.current || !wetGainRef.current) return
    const now = dryGainRef.current.context.currentTime
    dryGainRef.current.gain.setTargetAtTime(1 - reverbMix * 0.55, now, 0.03)
    wetGainRef.current.gain.setTargetAtTime(reverbMix, now, 0.03)
  }, [reverbMix, isPlaying])

  useEffect(() => {
    if (!isPlaying || !convolverRef.current || !audioCtxRef.current) return
    convolverRef.current.buffer = createReverbImpulse(audioCtxRef.current, reverbSize)
  }, [reverbSize, isPlaying])

  useEffect(() => {
    if (!isPlaying || !sourceNodeRef.current || !audioCtxRef.current || !audioBuffer) return
    // Re-anchor playhead before changing playbackRate so playhead stays continuous
    const ctx = audioCtxRef.current
    const elapsedSource = (ctx.currentTime - startedAtCtxTimeRef.current) * sourceNodeRef.current.playbackRate.value
    const cur = (startOffsetSourceSecRef.current + elapsedSource) % audioBuffer.duration
    startOffsetSourceSecRef.current = cur
    startedAtCtxTimeRef.current = ctx.currentTime
    sourceNodeRef.current.playbackRate.value = speed
  }, [speed, isPlaying, audioBuffer])

  useEffect(() => {
    if (!isPlaying || !sourceNodeRef.current) return
    sourceNodeRef.current.loop = loop
  }, [loop, isPlaying])

  // Restart buffer when reverse or mono toggles while playing
  useEffect(() => {
    if (!isPlaying || !audioBuffer) return
    let currentPos = startOffsetSourceSecRef.current
    if (audioCtxRef.current && audioBuffer.duration > 0) {
      const rate = sourceNodeRef.current?.playbackRate.value ?? speedRef.current
      const elapsedSource =
        Math.max(0, audioCtxRef.current.currentTime - startedAtCtxTimeRef.current) * rate
      const rawPos = startOffsetSourceSecRef.current + elapsedSource
      currentPos = loopRef.current
        ? rawPos % audioBuffer.duration
        : Math.min(Math.max(0, audioBuffer.duration - 0.01), rawPos)
    }
    startOffsetSourceSecRef.current = currentPos
    setPlayheadSec(currentPos)
    void startPlayback(currentPos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reverse, mono])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current)
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.stop()
        } catch {
          // ignore
        }
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close()
      }
    }
  }, [])

  // Draw live spectrum + EQ response curve & update playhead
  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current
      if (canvas) {
        const dpr = window.devicePixelRatio || 1
        const w = canvas.clientWidth || 640
        const h = canvas.clientHeight || 156
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr)
          canvas.height = Math.round(h * dpr)
        }
        const c = canvas.getContext('2d')
        if (c) {
          c.save()
          c.scale(dpr, dpr)
          const style = getComputedStyle(canvas)
          const bg = style.getPropertyValue('--pt-surface-alt').trim() || '#17171a'
          const border = style.getPropertyValue('--pt-border').trim() || '#333'
          const accent = style.getPropertyValue('--pt-accent').trim() || '#f5326f'
          const accent2 = style.getPropertyValue('--pt-accent-2').trim() || '#8457ea'
          const muted = style.getPropertyValue('--pt-ink-muted').trim() || '#8f8f94'

          c.fillStyle = bg
          c.fillRect(0, 0, w, h)

          // Horizontal grid (+12 / 0 / -12 dB)
          c.strokeStyle = border
          c.lineWidth = 1
          c.setLineDash([3, 4])
          for (const ratio of [0.2, 0.5, 0.8]) {
            const y = Math.round(h * ratio) + 0.5
            c.beginPath()
            c.moveTo(0, y)
            c.lineTo(w, y)
            c.stroke()
          }
          c.setLineDash([])

          // Live FFT bars if playing
          if (isPlaying && analyserRef.current) {
            const bins = new Uint8Array(analyserRef.current.frequencyBinCount)
            analyserRef.current.getByteFrequencyData(bins)
            const barCount = 48
            const gap = 3
            const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount)
            for (let i = 0; i < barCount; i++) {
              const binIdx = Math.min(bins.length - 1, Math.floor((i / barCount) * bins.length * 0.75))
              const val = bins[binIdx] / 255
              const bh = val * (h - 14)
              c.fillStyle = accent2
              c.globalAlpha = 0.28 + val * 0.45
              c.fillRect(i * (barW + gap), h - bh, barW, bh)
            }
            c.globalAlpha = 1
          }

          // Smooth EQ curve across 10 bands (Catmull-Rom / quadratic interpolation)
          const padX = 24
          const pts = eqGains.map((g, idx) => {
            const x = padX + (idx / (EQ_BANDS.length - 1)) * (w - padX * 2)
            const y = h * 0.5 - (g / 14) * (h * 0.4)
            return { x, y }
          })

          c.beginPath()
          c.moveTo(pts[0].x, pts[0].y)
          for (let i = 0; i < pts.length - 1; i++) {
            const xc = (pts[i].x + pts[i + 1].x) / 2
            const yc = (pts[i].y + pts[i + 1].y) / 2
            c.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc)
          }
          c.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)
          c.strokeStyle = accent
          c.lineWidth = 2.5
          c.stroke()

          // Band dots & labels
          c.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
          c.textAlign = 'center'
          for (let i = 0; i < pts.length; i++) {
            c.beginPath()
            c.arc(pts[i].x, pts[i].y, 3.5, 0, Math.PI * 2)
            c.fillStyle = accent
            c.fill()
            c.fillStyle = muted
            c.fillText(EQ_LABELS[i], pts[i].x, h - 6)
          }

          c.restore()
        }
      }

      if (isPlaying && audioCtxRef.current && audioBuffer) {
        const elapsedSource = (audioCtxRef.current.currentTime - startedAtCtxTimeRef.current) * speedRef.current
        let pos = startOffsetSourceSecRef.current + elapsedSource
        if (loopRef.current) {
          pos = pos % audioBuffer.duration
        } else {
          pos = Math.min(audioBuffer.duration, pos)
        }
        setPlayheadSec(pos)
      }

      if (isPlaying) {
        rafRef.current = requestAnimationFrame(draw)
      }
    }

    draw()
    return () => cancelAnimationFrame(rafRef.current)
  }, [isPlaying, eqGains, audioBuffer])

  const loadFile = async (file: File) => {
    setError('')
    setStatusMsg('')
    setDecoding(true)
    stopPlayback(true)
    try {
      const ctx = getAudioCtx()
      const arrayBuf = await file.arrayBuffer()
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0))
      setAudioBuffer(decoded)
      setFileName(file.name)
      startOffsetSourceSecRef.current = 0
      setPlayheadSec(0)
    } catch {
      setError(copy.errDecode)
    } finally {
      setDecoding(false)
    }
  }

  const handleLoadDemo = () => {
    setError('')
    setStatusMsg('')
    stopPlayback(true)
    const ctx = getAudioCtx()
    const demo = synthesizeDemoBuffer(ctx)
    setAudioBuffer(demo)
    setFileName(copy.demoTrackName)
    startOffsetSourceSecRef.current = 0
    setPlayheadSec(0)
  }

  const handleTogglePlay = async () => {
    if (!audioBuffer) return
    if (isPlaying) {
      if (audioCtxRef.current) {
        const elapsedSource = (audioCtxRef.current.currentTime - startedAtCtxTimeRef.current) * speed
        startOffsetSourceSecRef.current = (startOffsetSourceSecRef.current + elapsedSource) % audioBuffer.duration
        setPlayheadSec(startOffsetSourceSecRef.current)
      }
      stopPlayback(false)
    } else {
      await startPlayback(startOffsetSourceSecRef.current)
    }
  }

  const handleSeek = (ratio: number) => {
    if (!audioBuffer) return
    const nextSec = Math.max(0, Math.min(audioBuffer.duration - 0.02, ratio * audioBuffer.duration))
    startOffsetSourceSecRef.current = nextSec
    setPlayheadSec(nextSec)
    if (isPlaying) {
      void startPlayback(nextSec)
    }
  }

  const applyFxPreset = (preset: FxPresetKey) => {
    setActiveFxPreset(preset)
    if (preset === 'original') {
      setSpeed(1)
      setEqGains([...EQ_PRESETS.flat])
      setGainDb(0)
      setReverbMix(0)
      setReverbSize(1.8)
      setReverse(false)
      setMono(false)
    } else if (preset === 'slowedReverb') {
      setSpeed(0.82)
      setEqGains([3.5, 2.5, 1, 0, -0.5, -1, -1.5, -1, 0, -1])
      setGainDb(0)
      setReverbMix(0.45)
      setReverbSize(3.0)
      setReverse(false)
      setMono(false)
    } else if (preset === 'nightcore') {
      setSpeed(1.26)
      setEqGains([2, 1.5, 0, 0, 1, 2, 2.5, 3, 2, 1.5])
      setGainDb(0)
      setReverbMix(0.1)
      setReverbSize(1.2)
      setReverse(false)
      setMono(false)
    } else if (preset === 'podcast') {
      setSpeed(1)
      setEqGains([...EQ_PRESETS.podcast])
      setGainDb(2)
      setReverbMix(0)
      setReverse(false)
      setMono(true)
    } else if (preset === 'lofi') {
      setSpeed(0.94)
      setEqGains([...EQ_PRESETS.lofi])
      setGainDb(1)
      setReverbMix(0.28)
      setReverbSize(2.0)
      setReverse(false)
      setMono(false)
    } else if (preset === 'reverseDream') {
      setSpeed(0.88)
      setEqGains([1, 0, -1, 0, 1, 2, 2, 1, 0, -1])
      setGainDb(0)
      setReverbMix(0.55)
      setReverbSize(3.4)
      setReverse(true)
      setMono(false)
    }
  }

  const handleExportWav = async () => {
    if (!audioBuffer) return
    setExporting(true)
    setError('')
    setStatusMsg('')
    try {
      const sampleRate = audioBuffer.sampleRate
      const outChannels = mono ? 1 : audioBuffer.numberOfChannels
      const tailExtra = reverbMix > 0.01 ? Math.min(2.5, reverbSize * 0.7) : 0
      const outDuration = audioBuffer.duration / speed + tailExtra
      const outLength = Math.max(1, Math.ceil(outDuration * sampleRate))

      const offline = new OfflineAudioContext(outChannels, outLength, sampleRate)
      const prepared = prepareSourceBuffer(offline, audioBuffer, reverse, mono)
      const source = offline.createBufferSource()
      source.buffer = prepared
      source.playbackRate.value = speed

      let tail: AudioNode = source
      EQ_BANDS.forEach((freq, idx) => {
        const f = offline.createBiquadFilter()
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking'
        f.frequency.value = freq
        f.Q.value = 1.4
        f.gain.value = eqGains[idx]
        tail.connect(f)
        tail = f
      })

      const dry = offline.createGain()
      const wet = offline.createGain()
      dry.gain.value = 1 - reverbMix * 0.55
      wet.gain.value = reverbMix

      const master = offline.createGain()
      master.gain.value = Math.pow(10, gainDb / 20)

      tail.connect(dry)
      dry.connect(master)

      if (reverbMix > 0.001) {
        const conv = offline.createConvolver()
        conv.buffer = createReverbImpulse(offline, reverbSize)
        tail.connect(conv)
        conv.connect(wet)
        wet.connect(master)
      }

      master.connect(offline.destination)
      source.start(0)

      const rendered = await offline.startRendering()
      const wavBlob = encodeWav16Bit(rendered, normalize)
      const base = (fileName || 'audio').replace(/\.[^.]+$/, '')
      const outName = `${base}-${speed.toFixed(2)}x.wav`
      downloadBlob(wavBlob, outName)
      setStatusMsg(copy.exportedMsg(outName, formatBytes(wavBlob.size)))
    } catch {
      setError(copy.errDecode)
    } finally {
      setExporting(false)
    }
  }

  const stage = useAudioStageInput({
    onFiles: (files) => {
      if (files[0]) void loadFile(files[0])
    },
    hasAudio: Boolean(audioBuffer),
  })

  const clearAudio = () => {
    stopPlayback(true)
    setAudioBuffer(null)
    setFileName('')
    setError('')
    setStatusMsg('')
  }

  const semitones = useMemo(() => Math.round(12 * Math.log2(speed) * 10) / 10, [speed])
  const outputDuration = audioBuffer ? audioBuffer.duration / speed : 0
  const eqPreviewPoints = useMemo(() => {
    return eqGains
      .map((g, idx) => {
        const x = 12 + (idx / (EQ_BANDS.length - 1)) * 276
        const y = 36 - (g / 14) * 26
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  }, [eqGains])

  const activeError = error || stage.fileError

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,video/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <SlidersHorizontal className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — 3-Column Speed, Pitch & EQ Deck */}
      {!audioBuffer && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Speed / Pitch / EQ Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.deckEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {reverse ? 'REVERSE' : reverbMix > 0 ? `VERB ${Math.round(reverbMix * 100)}%` : 'DRY'}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col items-center justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[10px] text-white/55">
                  <span>{semitones >= 0 ? `+${semitones.toFixed(1)}` : semitones.toFixed(1)} st</span>
                  <span>{mono ? 'MONO' : 'STEREO'} · 10-BAND EQ</span>
                </div>

                <div className="flex w-full flex-col items-center gap-2">
                  <span className="pt-mono text-3xl font-black tracking-tight text-white tabular-nums">
                    {speed.toFixed(2)}×
                  </span>
                  <svg viewBox="0 0 300 72" className="h-12 w-full">
                    <line x1="12" y1="36" x2="288" y2="36" stroke="rgba(255,255,255,0.16)" strokeDasharray="3 4" />
                    <polyline
                      fill="none"
                      stroke="var(--pt-accent)"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={eqPreviewPoints}
                    />
                  </svg>
                </div>

                <div className="pt-mono text-[10px] text-white/60">
                  {stage.stageCopy.dropHint}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>0.5× – 2.0× · REVERB · 16-BIT WAV</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadAudio} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <SlidersHorizontal className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase tabular-nums">
                {speed.toFixed(2)}×{reverse ? ' · REV' : ''}
              </span>
            </div>

            {/* RIGHT CARD — FX Preset & Speed/Reverb Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.fxPresetsTitle}>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(copy.fxNames) as FxPresetKey[]).map((key) => (
                    <ToolButton
                      key={key}
                      size="sm"
                      variant={activeFxPreset === key ? 'primary' : 'secondary'}
                      onClick={() => applyFxPreset(key)}
                    >
                      {copy.fxNames[key]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.speedLabel} hint={`${speed.toFixed(2)}×`}>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.01}
                    value={speed}
                    onChange={(e) => {
                      setActiveFxPreset(null)
                      setSpeed(Number(e.target.value))
                    }}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.reverbMixLabel} hint={`${Math.round(reverbMix * 100)}%`}>
                  <input
                    type="range"
                    min={0}
                    max={0.75}
                    step={0.01}
                    value={reverbMix}
                    onChange={(e) => {
                      setActiveFxPreset(null)
                      setReverbMix(Number(e.target.value))
                    }}
                    className="w-full accent-[var(--pt-accent-2)]"
                  />
                </ToolField>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <ToolToggle
                  checked={reverse}
                  onChange={(v) => {
                    setActiveFxPreset(null)
                    setReverse(v)
                  }}
                  label={copy.reverseLabel}
                />
                <ToolToggle
                  checked={mono}
                  onChange={(v) => {
                    setActiveFxPreset(null)
                    setMono(v)
                  }}
                  label={copy.monoLabel}
                />
              </div>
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
              <SlidersHorizontal className="h-7 w-7 text-[var(--pt-accent)]" />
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
              disabled={decoding}
            >
              <Upload className="h-4 w-4" />
              <span>{decoding ? copy.decoding : stage.stageCopy.uploadAudio}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={handleLoadDemo}
              disabled={decoding}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadDemo}</span>
            </ToolButton>
          </div>

          {activeError && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {activeError}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Audio Speed, Pitch & 10-Band EQ */}
      {audioBuffer && (
        <>
          <ToolPanel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent2">{fileName}</ToolBadge>
                {decoding && <ToolBadge tone="accent">{copy.decoding}</ToolBadge>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={stage.openFilePicker}
                  disabled={decoding}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.changeFile}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handleLoadDemo}
                  disabled={decoding}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadDemo}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={clearAudio}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearFile}</span>
                </ToolButton>
              </div>
            </div>

            {activeError && (
              <p className="mt-2 text-xs font-semibold text-[var(--pt-danger)]">{activeError}</p>
            )}
            {statusMsg && (
              <p className="mt-2 text-xs font-semibold text-[var(--pt-success)]">{statusMsg}</p>
            )}

            {/* Metrics */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <StatTile label={copy.statOrigDur} value={formatTime(audioBuffer.duration)} />
              <StatTile
                label={copy.statOutDur}
                value={formatTime(outputDuration)}
                sub={`${speed.toFixed(2)}× (${semitones >= 0 ? '+' : ''}${semitones.toFixed(1)} st)`}
              />
              <StatTile
                label={copy.statFormat}
                value={`${(audioBuffer.sampleRate / 1000).toFixed(1)} kHz`}
                sub={`${mono ? 1 : audioBuffer.numberOfChannels} ch`}
              />
              <StatTile
                label={copy.statPeak}
                value={normalize ? copy.peakNormalized : copy.peakRaw}
                sub={`${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)} dB`}
              />
            </div>
          </ToolPanel>

          {/* One-Click FX Presets */}
          <ToolPanel title={copy.fxPresetsTitle} eyebrow={copy.fxPresetsEyebrow}>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(copy.fxNames) as FxPresetKey[]).map((key) => (
                <ToolButton
                  key={key}
                  variant={activeFxPreset === key ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => applyFxPreset(key)}
                >
                  <Sparkles className="h-3 w-3" />
                  {copy.fxNames[key]}
                </ToolButton>
              ))}
            </div>
          </ToolPanel>

          {/* Live Spectrum + EQ Curve + Playback Transport */}
          <ToolPanel
            title={copy.transportTitle}
            eyebrow={copy.transportEyebrow}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="ghost" size="sm" onClick={() => applyFxPreset('original')}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {copy.resetAll}
                </ToolButton>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => void handleExportWav()}
                  disabled={exporting}
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting ? copy.exporting : copy.exportWav}
                </ToolButton>
              </div>
            }
          >
            <div className="mb-2 flex items-center justify-between text-xs text-[var(--pt-ink-muted)]">
              <span>
                {copy.spectrumLabel} + {copy.eqCurveLabel}
              </span>
              <span className="pt-mono">
                {formatTime(playheadSec / speed)} / {formatTime(outputDuration)}
              </span>
            </div>

            <canvas
              ref={canvasRef}
              className="h-40 w-full rounded-[var(--pt-radius-input)] border border-[var(--pt-border)]"
            />

            {/* Scrub bar */}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <ToolButton variant="primary" onClick={() => void handleTogglePlay()}>
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? copy.pause : copy.play}
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => stopPlayback(true)}>
                <Square className="h-3.5 w-3.5" />
                {copy.stop}
              </ToolButton>

              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round((playheadSec / audioBuffer.duration) * 1000)}
                onChange={(e) => handleSeek(Number(e.target.value) / 1000)}
                className="min-w-[160px] flex-1 accent-[var(--pt-accent)]"
              />

              <ToolToggle checked={loop} onChange={setLoop} label={copy.loop} />
            </div>
          </ToolPanel>

          {/* Speed, Pitch, Reverb & Output */}
          <ToolPanel title={copy.speedPitchTitle} eyebrow={copy.speedPitchEyebrow}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <ToolField label={copy.speedLabel} hint={`${speed.toFixed(2)}×`}>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.01}
                    value={speed}
                    onChange={(e) => {
                      setActiveFxPreset(null)
                      setSpeed(Number(e.target.value))
                    }}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {[0.75, 0.85, 1.0, 1.15, 1.25, 1.5].map((r) => (
                      <ToolButton
                        key={r}
                        size="sm"
                        variant={Math.abs(speed - r) < 0.01 ? 'primary' : 'ghost'}
                        onClick={() => {
                          setActiveFxPreset(null)
                          setSpeed(r)
                        }}
                      >
                        {r.toFixed(2)}×
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolField
                  label={copy.semitoneLabel}
                  hint={`${semitones >= 0 ? '+' : ''}${semitones.toFixed(1)} st`}
                >
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={Math.max(-12, Math.min(12, semitones))}
                    onChange={(e) => {
                      const st = Number(e.target.value)
                      setActiveFxPreset(null)
                      setSpeed(Math.max(0.5, Math.min(2.0, Math.pow(2, st / 12))))
                    }}
                    className="w-full accent-[var(--pt-accent-2)]"
                  />
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.speedHint}</p>
                </ToolField>
              </div>

              <div className="space-y-3">
                <ToolField
                  label={copy.gainLabel}
                  hint={`${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)} dB`}
                >
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={gainDb}
                      onChange={(e) => {
                        setActiveFxPreset(null)
                        setGainDb(Number(e.target.value))
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                </ToolField>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.reverbMixLabel} hint={`${Math.round(reverbMix * 100)}%`}>
                    <input
                      type="range"
                      min={0}
                      max={0.75}
                      step={0.01}
                      value={reverbMix}
                      onChange={(e) => {
                        setActiveFxPreset(null)
                        setReverbMix(Number(e.target.value))
                      }}
                      className="w-full accent-[var(--pt-accent-2)]"
                    />
                  </ToolField>

                  <ToolField label={copy.reverbSizeLabel} hint={`${reverbSize.toFixed(1)} s`}>
                    <input
                      type="range"
                      min={0.5}
                      max={4.0}
                      step={0.1}
                      value={reverbSize}
                      onChange={(e) => {
                        setActiveFxPreset(null)
                        setReverbSize(Number(e.target.value))
                      }}
                      className="w-full accent-[var(--pt-accent-2)]"
                    />
                  </ToolField>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <ToolToggle
                    checked={reverse}
                    onChange={(v) => {
                      setActiveFxPreset(null)
                      setReverse(v)
                    }}
                    label={copy.reverseLabel}
                  />
                  <ToolToggle
                    checked={mono}
                    onChange={(v) => {
                      setActiveFxPreset(null)
                      setMono(v)
                    }}
                    label={copy.monoLabel}
                  />
                  <ToolToggle
                    checked={normalize}
                    onChange={setNormalize}
                    label={copy.normalizeLabel}
                  />
                </div>
              </div>
            </div>
          </ToolPanel>

          {/* 10-Band Graphic Equalizer */}
          <ToolPanel
            title={copy.eqTitle}
            eyebrow={copy.eqEyebrow}
            actions={
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(EQ_PRESETS) as EqPresetKey[]).map((key) => (
                  <ToolButton
                    key={key}
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setActiveFxPreset(null)
                      setEqGains([...EQ_PRESETS[key]])
                    }}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    {copy.eqPresetNames[key]}
                  </ToolButton>
                ))}
              </div>
            }
          >
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {EQ_BANDS.map((freq, idx) => {
                const val = eqGains[idx]
                return (
                  <div
                    key={freq}
                    className="flex flex-col items-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-2.5"
                  >
                    <span className="pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)]">
                      {val > 0 ? `+${val}` : val}
                    </span>
                    <div className="my-2 flex h-28 items-center justify-center">
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={val}
                        aria-label={`${EQ_LABELS[idx]} Hz`}
                        onChange={(e) => {
                          setActiveFxPreset(null)
                          const next = [...eqGains]
                          next[idx] = Number(e.target.value)
                          setEqGains(next)
                        }}
                        className="h-24 w-6 cursor-pointer accent-[var(--pt-accent)] [writing-mode:vertical-lr] [direction:rtl]"
                      />
                    </div>
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {EQ_LABELS[idx]}Hz
                    </span>
                  </div>
                )
              })}
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
