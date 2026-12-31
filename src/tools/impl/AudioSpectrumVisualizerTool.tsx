import {
  Camera,
  Disc3,
  Download,
  Image as ImageIcon,
  Pause,
  Play,
  Radio,
  SlidersHorizontal,
  Square,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadDataUrl, downloadObjectUrl } from '#/lib/download'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

type VizStyle = 'bars' | 'mirror' | 'radial' | 'wave'
type AspectKey = '16:9' | '9:16' | '1:1' | '4:5'
type PaletteKey = 'rose' | 'cyber' | 'amber' | 'emerald' | 'mono'

interface AspectSpec {
  width: number
  height: number
  label: string
}

interface PaletteSpec {
  bgStart: string
  bgEnd: string
  primary: string
  secondary: string
  text: string
  muted: string
}

const ASPECTS: Record<AspectKey, AspectSpec> = {
  '16:9': { width: 1280, height: 720, label: '16:9 (1280×720)' },
  '9:16': { width: 720, height: 1280, label: '9:16 (720×1280)' },
  '1:1': { width: 900, height: 900, label: '1:1 (900×900)' },
  '4:5': { width: 960, height: 1200, label: '4:5 (960×1200)' },
}

const PALETTES: Record<PaletteKey, PaletteSpec> = {
  rose: {
    bgStart: '#120b18',
    bgEnd: '#25112e',
    primary: '#f5326f',
    secondary: '#8457ea',
    text: '#f8f7fa',
    muted: '#b5a8c4',
  },
  cyber: {
    bgStart: '#07131a',
    bgEnd: '#0f2838',
    primary: '#10b8d8',
    secondary: '#7cf29c',
    text: '#eefbff',
    muted: '#8eb8c7',
  },
  amber: {
    bgStart: '#181109',
    bgEnd: '#2e1d0d',
    primary: '#f59e0b',
    secondary: '#fb7185',
    text: '#fef8ee',
    muted: '#cbb697',
  },
  emerald: {
    bgStart: '#091712',
    bgEnd: '#102b21',
    primary: '#34d399',
    secondary: '#38bdf8',
    text: '#f0fdf7',
    muted: '#94c4b2',
  },
  mono: {
    bgStart: '#121210',
    bgEnd: '#22211e',
    primary: '#f5f2ea',
    secondary: '#9c988c',
    text: '#f5f2ea',
    muted: '#a7a398',
  },
}

const COPY: Record<
  LocaleId,
  {
    settingsBtn: string
    uploadAudio: string
    loadDemo: string
    uploadCover: string
    clearCover: string
    play: string
    pause: string
    recordWebm: string
    stopRecord: string
    exportPng: string
    downloadVideo: string
    styleBars: string
    styleMirror: string
    styleRadial: string
    styleWave: string
    aspectLabel: string
    paletteLabel: string
    paletteRose: string
    paletteCyber: string
    paletteAmber: string
    paletteEmerald: string
    paletteMono: string
    titleInputLabel: string
    subtitleInputLabel: string
    barCountLabel: string
    sensitivityLabel: string
    smoothingLabel: string
    showTimerLabel: string
    showProgressLabel: string
    mutePreviewLabel: string
    peakLabel: string
    statusIdle: string
    statusReady: string
    statusPlaying: string
    statusRecording: string
    recordedReady: string
    demoTrackName: string
    demoSubtitle: string
    defaultTitle: string
    defaultSubtitle: string
    noAudioYet: string
    recordUnsupported: string
  }
> = {
  en: {
    settingsBtn: 'Style',
    uploadAudio: 'Audio',
    loadDemo: 'Demo Beat',
    uploadCover: 'Cover',
    clearCover: 'Clear Cover',
    play: 'Play',
    pause: 'Pause',
    recordWebm: 'Record WebM',
    stopRecord: 'Stop & Save',
    exportPng: 'PNG',
    downloadVideo: 'Download Video',
    styleBars: 'Bars',
    styleMirror: 'Mirror',
    styleRadial: 'Radial',
    styleWave: 'Wave',
    aspectLabel: 'Aspect Ratio',
    paletteLabel: 'Color Theme',
    paletteRose: 'Rose',
    paletteCyber: 'Cyber',
    paletteAmber: 'Amber',
    paletteEmerald: 'Emerald',
    paletteMono: 'Mono',
    titleInputLabel: 'Track / Episode Title',
    subtitleInputLabel: 'Artist / Podcast Subtitle',
    barCountLabel: 'Spectrum Bars',
    sensitivityLabel: 'Gain Sensitivity',
    smoothingLabel: 'FFT Smoothing',
    showTimerLabel: 'Show Timecode',
    showProgressLabel: 'Show Progress Bar',
    mutePreviewLabel: 'Mute',
    peakLabel: 'Peak',
    statusIdle: 'No Track',
    statusReady: 'Ready',
    statusPlaying: 'Playing',
    statusRecording: 'Recording',
    recordedReady: 'Recorded video ready to download',
    demoTrackName: 'Midnight Synth Loop (118 BPM)',
    demoSubtitle: 'Web Audio Demo Track',
    defaultTitle: 'Podcast Episode #42',
    defaultSubtitle: 'PaneTool Audiogram',
    noAudioYet: 'Drop an audio file (MP3, WAV, OGG, M4A, FLAC) or generate the Demo Beat to play and record.',
    recordUnsupported: 'MediaRecorder WebM export is not supported in this browser.',
  },
  'zh-CN': {
    settingsBtn: '样式',
    uploadAudio: '音频',
    loadDemo: '示例节拍',
    uploadCover: '封面',
    clearCover: '清除封面',
    play: '播放',
    pause: '暂停',
    recordWebm: '录制视频',
    stopRecord: '停止录制',
    exportPng: '导出 PNG',
    downloadVideo: '下载视频',
    styleBars: '柱状',
    styleMirror: '镜像',
    styleRadial: '脉冲环',
    styleWave: '示波器',
    aspectLabel: '画幅比例',
    paletteLabel: '配色方案',
    paletteRose: '霓虹玫红',
    paletteCyber: '赛博青',
    paletteAmber: '琥珀暖光',
    paletteEmerald: '翡翠青',
    paletteMono: '纸墨黑白',
    titleInputLabel: '曲目 / 播客主标题',
    subtitleInputLabel: '作者 / 节目副标题',
    barCountLabel: '频谱柱数量',
    sensitivityLabel: '律动灵敏度',
    smoothingLabel: '平滑阻尼',
    showTimerLabel: '显示时间码',
    showProgressLabel: '显示底部进度条',
    mutePreviewLabel: '静音',
    peakLabel: '峰值',
    statusIdle: '待导入',
    statusReady: '已就绪',
    statusPlaying: '播放中',
    statusRecording: '录制中',
    recordedReady: '视频已生成，点击即可下载',
    demoTrackName: '午夜合成器节拍 (118 BPM)',
    demoSubtitle: 'Web Audio 合成示例音轨',
    defaultTitle: '播客特辑 #42',
    defaultSubtitle: 'PaneTool 音频频谱卡片',
    noAudioYet: '拖入音频文件（MP3 / WAV / OGG / M4A / FLAC）或点击“示例节拍”，即可实时预览并录制视频。',
    recordUnsupported: '当前浏览器不支持 MediaRecorder WebM 视频录制。',
  },
  ja: {
    settingsBtn: 'スタイル',
    uploadAudio: '音声',
    loadDemo: 'デモビート',
    uploadCover: 'カバー',
    clearCover: '画像解除',
    play: '再生',
    pause: '一時停止',
    recordWebm: '動画を録画',
    stopRecord: '録画停止',
    exportPng: 'PNG',
    downloadVideo: '動画を保存',
    styleBars: 'バー',
    styleMirror: 'ミラー',
    styleRadial: 'ラジアル',
    styleWave: '波形',
    aspectLabel: 'アスペクト比',
    paletteLabel: 'カラーテーマ',
    paletteRose: 'ローズ',
    paletteCyber: 'サイバー',
    paletteAmber: 'アンバー',
    paletteEmerald: 'エメラルド',
    paletteMono: 'モノクロ',
    titleInputLabel: 'タイトル / エピソード名',
    subtitleInputLabel: 'アーティスト / サブタイトル',
    barCountLabel: 'スペクトラム本数',
    sensitivityLabel: '感度ブースト',
    smoothingLabel: 'スムージング',
    showTimerLabel: 'タイムコード表示',
    showProgressLabel: '進捗バー表示',
    mutePreviewLabel: 'ミュート',
    peakLabel: 'ピーク',
    statusIdle: '未読込',
    statusReady: '準備完了',
    statusPlaying: '再生中',
    statusRecording: '録画中',
    recordedReady: '動画の作成が完了しました',
    demoTrackName: 'ミッドナイト・シンセループ (118 BPM)',
    demoSubtitle: 'Web Audio 合成デモ',
    defaultTitle: 'ポッドキャスト #42',
    defaultSubtitle: 'PaneTool オーディオグラム',
    noAudioYet: '音声ファイル（MP3 / WAV / OGG / M4A / FLAC）をドロップするかデモビートを生成して録画できます。',
    recordUnsupported: 'このブラウザは MediaRecorder の WebM 書き出しに対応していません。',
  },
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function encodeWavFromMono(samples: Float32Array, sampleRate: number): Blob {
  const numBytes = samples.length * 2
  const buffer = new ArrayBuffer(44 + numBytes)
  const view = new DataView(buffer)
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + numBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, numBytes, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

function buildSynthDemoWav(): Blob {
  const sampleRate = 44100
  const duration = 12
  const total = sampleRate * duration
  const samples = new Float32Array(total)
  const bpm = 118
  const beatLen = 60 / bpm
  const bassNotes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98]
  const arpNotes = [440, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 392]

  for (let i = 0; i < total; i++) {
    const t = i / sampleRate
    const beatIndex = Math.floor(t / beatLen)
    const beatPhase = (t % beatLen) / beatLen
    const halfPhase = (t % (beatLen / 2)) / (beatLen / 2)

    // Kick drum on every beat
    const kickEnv = Math.exp(-beatPhase * 11)
    const kickFreq = 48 + 115 * Math.exp(-beatPhase * 28)
    const kick = Math.sin(2 * Math.PI * kickFreq * beatPhase * beatLen) * kickEnv * 0.45

    // Snare/hat noise on offbeats
    const hatPhase = ((t + beatLen / 2) % beatLen) / beatLen
    const hatEnv = Math.exp(-hatPhase * 22)
    const pseudoNoise = Math.sin(i * 12.9898) * 43758.5453
    const noise = (pseudoNoise - Math.floor(pseudoNoise)) * 2 - 1
    const hat = noise * hatEnv * 0.12

    // Warm saw-like bass
    const bassFreq = bassNotes[beatIndex % bassNotes.length]
    const bassEnv = Math.exp(-beatPhase * 3.5)
    const bass =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.6 +
        Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.25) *
      bassEnv *
      0.32

    // Bright arpeggio pulse
    const arpFreq = arpNotes[Math.floor(t / (beatLen / 2)) % arpNotes.length]
    const arpEnv = Math.exp(-halfPhase * 5.2)
    const arp =
      (Math.sin(2 * Math.PI * arpFreq * t) + 0.3 * Math.sin(2 * Math.PI * arpFreq * 3 * t)) *
      arpEnv *
      0.16

    // Fade in / out
    const edgeFade = Math.min(1, t / 0.15, (duration - t) / 0.4)
    samples[i] = Math.tanh((kick + hat + bass + arp) * 1.15) * edgeFade
  }

  return encodeWavFromMono(samples, sampleRate)
}

export function AudioSpectrumVisualizerTool() {
  const c = useLocalizedCopy(COPY)

  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null)
  const [recordedExt, setRecordedExt] = useState<'webm' | 'mp4'>('webm')
  const [peakPct, setPeakPct] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [vizStyle, setVizStyle] = useState<VizStyle>('bars')
  const [aspect, setAspect] = useState<AspectKey>('16:9')
  const [palette, setPalette] = useState<PaletteKey>('rose')
  const [trackTitle, setTrackTitle] = useState(c.defaultTitle)
  const [trackSubtitle, setTrackSubtitle] = useState(c.defaultSubtitle)
  const [barCount, setBarCount] = useState(48)
  const [sensitivity, setSensitivity] = useState(1.25)
  const [smoothing, setSmoothing] = useState(0.8)
  const [showTimer, setShowTimer] = useState(true)
  const [showProgress, setShowProgress] = useState(true)
  const [mutedPreview, setMutedPreview] = useState(false)
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioElRef = useRef<HTMLAudioElement | null>(null)
  const coverImgRef = useRef<HTMLImageElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const destNodeRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const canvasStreamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const rafRef = useRef<number | null>(null)
  const coverInputRef = useRef<HTMLInputElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)
  audioUrlRef.current = audioUrl
  const coverUrlRef = useRef<string | null>(null)
  coverUrlRef.current = coverUrl
  const recordedUrlRef = useRef<string | null>(null)
  recordedUrlRef.current = recordedUrl

  const settingsRef = useRef({
    vizStyle,
    aspect,
    palette,
    trackTitle,
    trackSubtitle,
    barCount,
    sensitivity,
    smoothing,
    showTimer,
    showProgress,
  })
  settingsRef.current = {
    vizStyle,
    aspect,
    palette,
    trackTitle,
    trackSubtitle,
    barCount,
    sensitivity,
    smoothing,
    showTimer,
    showProgress,
  }

  useEffect(() => {
    if (analyserRef.current) {
      analyserRef.current.smoothingTimeConstant = smoothing
    }
  }, [smoothing])

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = mutedPreview ? 0 : 1
    }
  }, [mutedPreview])

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.ondataavailable = null
        recorderRef.current.onstop = null
        try {
          recorderRef.current.stop()
        } catch {
          // ignore
        }
      }
      canvasStreamRef.current?.getTracks().forEach((tr) => tr.stop())
      canvasStreamRef.current = null
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current)
      if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current)
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close()
      }
      audioCtxRef.current = null
    }
  }, [])

  const ensureAudioGraph = useCallback(() => {
    const audioEl = audioElRef.current
    if (!audioEl) return null
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtx()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = settingsRef.current.smoothing

      const gain = ctx.createGain()
      gain.gain.value = mutedPreview ? 0 : 1

      const dest = ctx.createMediaStreamDestination()
      const source = ctx.createMediaElementSource(audioEl)
      source.connect(analyser)
      analyser.connect(gain)
      gain.connect(ctx.destination)
      analyser.connect(dest)

      audioCtxRef.current = ctx
      analyserRef.current = analyser
      gainNodeRef.current = gain
      destNodeRef.current = dest
      sourceNodeRef.current = source
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume()
    }
    return analyserRef.current
  }, [mutedPreview])

  const drawFrame = useCallback((freqData?: Uint8Array, timeData?: Uint8Array) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const s = settingsRef.current
    const spec = ASPECTS[s.aspect]
    if (canvas.width !== spec.width || canvas.height !== spec.height) {
      canvas.width = spec.width
      canvas.height = spec.height
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = spec.width
    const h = spec.height
    const pal = PALETTES[s.palette]

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, w, h)
    bgGrad.addColorStop(0, pal.bgStart)
    bgGrad.addColorStop(1, pal.bgEnd)
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, w, h)

    // Subtle decorative radial glow
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.55)
    glow.addColorStop(0, `${pal.primary}22`)
    glow.addColorStop(1, 'transparent')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)

    // Subtle dot grid texture
    ctx.fillStyle = `${pal.text}10`
    const gridStep = Math.round(Math.min(w, h) / 20)
    for (let gx = gridStep; gx < w; gx += gridStep) {
      for (let gy = gridStep; gy < h; gy += gridStep) {
        ctx.fillRect(gx, gy, 2, 2)
      }
    }

    // Header: cover art + title/subtitle
    const padX = Math.round(w * 0.065)
    const padY = Math.round(h * 0.075)
    const isPortrait = h > w
    const coverSize = isPortrait ? Math.round(w * 0.22) : Math.round(h * 0.16)
    let textStartX = padX

    const coverImg = coverImgRef.current
    if (coverImg && coverImg.complete && coverImg.naturalWidth > 0) {
      ctx.save()
      const r = 16
      ctx.beginPath()
      ctx.roundRect(padX, padY, coverSize, coverSize, r)
      ctx.clip()
      const scale = Math.max(coverSize / coverImg.naturalWidth, coverSize / coverImg.naturalHeight)
      const sw = coverImg.naturalWidth * scale
      const sh = coverImg.naturalHeight * scale
      ctx.drawImage(coverImg, padX + (coverSize - sw) / 2, padY + (coverSize - sh) / 2, sw, sh)
      ctx.restore()
      ctx.strokeStyle = `${pal.text}33`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(padX, padY, coverSize, coverSize, r)
      ctx.stroke()
      textStartX = padX + coverSize + 24
    }

    const titleSize = Math.round(Math.min(w, h) * 0.05)
    const subSize = Math.round(titleSize * 0.52)
    ctx.fillStyle = pal.text
    ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`
    ctx.textBaseline = 'top'
    ctx.fillText(s.trackTitle || 'Untitled Track', textStartX, padY + 4, w - textStartX - padX)

    ctx.fillStyle = pal.muted
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`
    ctx.fillText(s.trackSubtitle || '', textStartX, padY + titleSize + 14, w - textStartX - padX)

    // Compute normalized spectrum bins
    const count = s.barCount
    const bins = new Float32Array(count)
    let maxBin = 0
    if (freqData && freqData.length > 0) {
      const usable = Math.floor(freqData.length * 0.62)
      const step = Math.max(1, Math.floor(usable / count))
      for (let i = 0; i < count; i++) {
        let sum = 0
        for (let j = 0; j < step; j++) {
          sum += freqData[Math.min(freqData.length - 1, i * step + j)]
        }
        const val = Math.min(1, (sum / step / 255) * s.sensitivity)
        bins[i] = val
        if (val > maxBin) maxBin = val
      }
    } else {
      // Static preview curve when paused/idle
      for (let i = 0; i < count; i++) {
        const norm = i / Math.max(1, count - 1)
        bins[i] = 0.14 + 0.34 * Math.sin(norm * Math.PI) * (0.65 + 0.35 * Math.cos(i * 0.9))
      }
    }

    // Visualizer region
    const vizTop = padY + Math.max(coverSize, titleSize + subSize + 24) + Math.round(h * 0.06)
    const vizBottom = h - Math.round(h * 0.14)
    const vizHeight = Math.max(140, vizBottom - vizTop)
    const vizWidth = w - padX * 2

    const barGrad = ctx.createLinearGradient(padX, vizBottom, w - padX, vizTop)
    barGrad.addColorStop(0, pal.primary)
    barGrad.addColorStop(1, pal.secondary)

    if (s.vizStyle === 'bars') {
      const gap = Math.max(3, Math.round((vizWidth / count) * 0.24))
      const barW = Math.max(3, (vizWidth - gap * (count - 1)) / count)
      ctx.fillStyle = barGrad
      for (let i = 0; i < count; i++) {
        const bh = Math.max(6, bins[i] * vizHeight * 0.92)
        const bx = padX + i * (barW + gap)
        const by = vizBottom - bh
        ctx.beginPath()
        ctx.roundRect(bx, by, barW, bh, Math.min(barW / 2, 8))
        ctx.fill()
      }
    } else if (s.vizStyle === 'mirror') {
      const centerY = vizTop + vizHeight / 2
      const gap = Math.max(3, Math.round((vizWidth / count) * 0.25))
      const barW = Math.max(3, (vizWidth - gap * (count - 1)) / count)
      ctx.fillStyle = barGrad
      for (let i = 0; i < count; i++) {
        const halfH = Math.max(4, bins[i] * (vizHeight * 0.46))
        const bx = padX + i * (barW + gap)
        ctx.beginPath()
        ctx.roundRect(bx, centerY - halfH, barW, halfH * 2, Math.min(barW / 2, 8))
        ctx.fill()
      }
      ctx.fillStyle = `${pal.text}30`
      ctx.fillRect(padX, centerY - 1, vizWidth, 2)
    } else if (s.vizStyle === 'radial') {
      const cx = w / 2
      const cy = vizTop + vizHeight / 2
      const baseR = Math.min(vizWidth, vizHeight) * 0.23
      const maxArm = Math.min(vizWidth, vizHeight) * 0.23
      const pulse = baseR * (1 + maxBin * 0.12)

      ctx.strokeStyle = `${pal.primary}44`
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(cx, cy, pulse, 0, Math.PI * 2)
      ctx.stroke()

      ctx.strokeStyle = barGrad
      ctx.lineCap = 'round'
      ctx.lineWidth = Math.max(3, (2 * Math.PI * baseR) / count * 0.48)
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2
        const len = Math.max(8, bins[i] * maxArm)
        const x1 = cx + Math.cos(angle) * (pulse + 6)
        const y1 = cy + Math.sin(angle) * (pulse + 6)
        const x2 = cx + Math.cos(angle) * (pulse + 6 + len)
        const y2 = cy + Math.sin(angle) * (pulse + 6 + len)
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
    } else {
      // Retro oscilloscope
      const centerY = vizTop + vizHeight / 2
      ctx.strokeStyle = `${pal.text}1a`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(padX, centerY)
      ctx.lineTo(w - padX, centerY)
      ctx.stroke()

      ctx.strokeStyle = barGrad
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.beginPath()
      const pts = timeData && timeData.length > 0 ? timeData.length : 128
      const stride = Math.max(1, Math.floor(pts / 256))
      let first = true
      for (let i = 0; i < pts; i += stride) {
        const normX = i / Math.max(1, pts - 1)
        const sample =
          timeData && timeData.length > 0
            ? ((timeData[i] - 128) / 128) * s.sensitivity
            : Math.sin(normX * Math.PI * 6) * Math.sin(normX * Math.PI) * 0.45
        const px = padX + normX * vizWidth
        const py = centerY + Math.max(-1, Math.min(1, sample)) * (vizHeight * 0.44)
        if (first) {
          ctx.moveTo(px, py)
          first = false
        } else {
          ctx.lineTo(px, py)
        }
      }
      ctx.stroke()
    }

    // Bottom progress bar & timecode
    const el = audioElRef.current
    const dur = el && Number.isFinite(el.duration) ? el.duration : 0
    const cur = el ? el.currentTime : 0
    const prog = dur > 0 ? Math.min(1, cur / dur) : 0.35

    const footerY = h - Math.round(h * 0.075)
    if (s.showProgress) {
      ctx.fillStyle = `${pal.text}24`
      ctx.beginPath()
      ctx.roundRect(padX, footerY, vizWidth, 7, 4)
      ctx.fill()

      ctx.fillStyle = barGrad
      ctx.beginPath()
      ctx.roundRect(padX, footerY, Math.max(10, vizWidth * prog), 7, 4)
      ctx.fill()
    }

    if (s.showTimer) {
      const monoSize = Math.round(Math.min(w, h) * 0.025)
      ctx.font = `600 ${monoSize}px "JetBrains Mono", ui-monospace, monospace`
      ctx.fillStyle = pal.muted
      ctx.textBaseline = 'bottom'
      ctx.fillText(formatClock(cur), padX, footerY - 10)
      const rightStr = formatClock(dur)
      const metrics = ctx.measureText(rightStr)
      ctx.fillText(rightStr, w - padX - metrics.width, footerY - 10)
    }

    if (freqData) {
      setPeakPct(Math.round(maxBin * 100))
    }
  }, [])

  // Redraw preview when visual settings change while paused
  useEffect(() => {
    if (!isPlaying) {
      drawFrame()
    }
  }, [
    isPlaying,
    vizStyle,
    aspect,
    palette,
    trackTitle,
    trackSubtitle,
    barCount,
    sensitivity,
    showTimer,
    showProgress,
    coverUrl,
    drawFrame,
  ])

  const startLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    const loop = () => {
      const analyser = analyserRef.current
      if (analyser) {
        const freq = new Uint8Array(analyser.frequencyBinCount)
        const time = new Uint8Array(analyser.fftSize)
        analyser.getByteFrequencyData(freq)
        analyser.getByteTimeDomainData(time)
        drawFrame(freq, time)
      } else {
        drawFrame()
      }
      if (audioElRef.current) {
        setCurrentTime(audioElRef.current.currentTime)
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
  }, [drawFrame])

  const stopLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const loadAudioBlob = useCallback(
    (blob: Blob, name: string, subtitle?: string) => {
      setErrorMsg(null)
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.ondataavailable = null
        recorderRef.current.onstop = null
        try {
          recorderRef.current.stop()
        } catch {
          // ignore
        }
      }
      recorderRef.current = null
      canvasStreamRef.current?.getTracks().forEach((tr) => tr.stop())
      canvasStreamRef.current = null
      chunksRef.current = []
      setIsRecording(false)

      if (audioElRef.current) {
        audioElRef.current.pause()
      }
      stopLoop()
      setIsPlaying(false)
      setCurrentTime(0)
      setRecordedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      const nextUrl = URL.createObjectURL(blob)
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return nextUrl
      })
      setFileName(name)
      const cleanTitle = name.replace(/\.[^.]+$/, '')
      setTrackTitle(cleanTitle)
      if (subtitle) setTrackSubtitle(subtitle)
    },
    [stopLoop],
  )

  const handleAudioFile = (file: File | undefined) => {
    if (!file) return
    loadAudioBlob(file, file.name)
  }

  const handleLoadDemo = () => {
    const wav = buildSynthDemoWav()
    loadAudioBlob(wav, c.demoTrackName, c.demoSubtitle)
  }

  const handleCoverFile = (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      coverImgRef.current = img
      setCoverUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  const togglePlay = async () => {
    const el = audioElRef.current
    if (!el || !audioUrl) return
    setErrorMsg(null)
    ensureAudioGraph()
    if (el.paused) {
      try {
        await el.play()
        setIsPlaying(true)
        startLoop()
      } catch {
        setIsPlaying(false)
      }
    } else {
      el.pause()
      setIsPlaying(false)
      stopLoop()
    }
  }

  const handleStopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop()
      } catch {
        // ignore
      }
    }
    setIsRecording(false)
  }, [])

  const handleStartRecording = async () => {
    const canvas = canvasRef.current
    const el = audioElRef.current
    if (!canvas || !el || !audioUrl) return
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setErrorMsg(c.recordUnsupported)
      return
    }
    setErrorMsg(null)
    ensureAudioGraph()
    const dest = destNodeRef.current
    if (!dest) return

    let canvasStream: MediaStream | null = null
    try {
      canvasStream = canvas.captureStream(30)
      canvasStreamRef.current = canvasStream
      const tracks = [...canvasStream.getVideoTracks(), ...dest.stream.getAudioTracks()]
      const combined = new MediaStream(tracks)

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
      ]
      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : ''

      chunksRef.current = []
      const recorder = new MediaRecorder(combined, mimeType ? { mimeType } : undefined)
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      recorder.onstop = () => {
        canvasStream?.getTracks().forEach((tr) => tr.stop())
        if (canvasStreamRef.current === canvasStream) {
          canvasStreamRef.current = null
        }
        const actualMime =
          recorder.mimeType || mimeType || chunksRef.current[0]?.type || 'video/webm'
        const isMp4 = actualMime.toLowerCase().includes('mp4')
        const blob = new Blob(chunksRef.current, { type: actualMime })
        const url = URL.createObjectURL(blob)
        setRecordedExt(isMp4 ? 'mp4' : 'webm')
        setRecordedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return url
        })
        setIsRecording(false)
      }

      recorderRef.current = recorder
      setRecordedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })

      if (el.paused) {
        await el.play()
        setIsPlaying(true)
        startLoop()
      }
      recorder.start(200)
      setIsRecording(true)
    } catch {
      canvasStream?.getTracks().forEach((tr) => tr.stop())
      if (canvasStreamRef.current === canvasStream) {
        canvasStreamRef.current = null
      }
      recorderRef.current = null
      setIsRecording(false)
      setErrorMsg(c.recordUnsupported)
    }
  }

  const handleSnapshotPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const analyser = analyserRef.current
    if (isPlaying && analyser) {
      const freq = new Uint8Array(analyser.frequencyBinCount)
      const time = new Uint8Array(analyser.fftSize)
      analyser.getByteFrequencyData(freq)
      analyser.getByteTimeDomainData(time)
      drawFrame(freq, time)
    } else {
      drawFrame()
    }
    const filename = `${(trackTitle || 'audiogram').replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase()}.png`
    downloadDataUrl(canvas.toDataURL('image/png'), filename)
  }

  const statusText = isRecording
    ? c.statusRecording
    : isPlaying
      ? c.statusPlaying
      : audioUrl
        ? c.statusReady
        : c.statusIdle

  const stage = useAudioStageInput({
    onFiles: (files) => {
      if (files[0]) handleAudioFile(files[0])
    },
    hasAudio: Boolean(audioUrl),
  })

  const displayError = errorMsg || stage.fileError

  const paletteOptions: Array<[PaletteKey, string]> = [
    ['rose', c.paletteRose],
    ['cyber', c.paletteCyber],
    ['amber', c.paletteAmber],
    ['emerald', c.paletteEmerald],
    ['mono', c.paletteMono],
  ]

  return (
    <div className="relative flex flex-1 flex-col gap-3" {...stage.rootDragProps}>
      {stage.draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/92 backdrop-blur-[2px]"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <Radio className="h-9 w-9 text-[var(--pt-accent)]" />
            <span className="text-sm font-bold text-[var(--pt-ink)]">
              {stage.stageCopy.dropOverlay}
            </span>
          </div>
        </div>
      )}

      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.webm"
        className="hidden"
        onChange={stage.onInputChange}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleCoverFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <audio
        ref={audioElRef}
        src={audioUrl ?? undefined}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          setIsPlaying(false)
          stopLoop()
          if (isRecording) handleStopRecording()
        }}
        className="hidden"
      />

      {/* Unified Live Audiogram Studio */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['bars', c.styleBars],
                ['mirror', c.styleMirror],
                ['radial', c.styleRadial],
                ['wave', c.styleWave],
              ] as const
            ).map(([id, label]) => (
              <ToolButton
                key={id}
                size="sm"
                variant={vizStyle === id ? 'primary' : 'secondary'}
                onClick={() => setVizStyle(id)}
              >
                {label}
              </ToolButton>
            ))}

            {isRecording && <ToolBadge tone="danger">REC</ToolBadge>}

            <span className="hidden items-center gap-1.5 pl-1 pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums xl:inline-flex">
              <span>{statusText}</span>
              <span>·</span>
              <span>
                {c.peakLabel} {peakPct}%
              </span>
              {fileName && (
                <>
                  <span>·</span>
                  <span className="max-w-[160px] truncate text-[var(--pt-ink)]">{fileName}</span>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={audioUrl ? 'secondary' : 'primary'}
              onClick={stage.openFilePicker}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{c.uploadAudio}</span>
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleLoadDemo}>
              <Disc3 className="h-3.5 w-3.5" />
              <span>{c.loadDemo}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={coverUrl ? 'secondary' : 'ghost'}
              onClick={() => coverInputRef.current?.click()}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{c.uploadCover}</span>
            </ToolButton>
            {coverUrl && (
              <ToolButton
                size="sm"
                variant="ghost"
                title={c.clearCover}
                aria-label={c.clearCover}
                onClick={() => {
                  coverImgRef.current = null
                  setCoverUrl((prev) => {
                    if (prev) URL.revokeObjectURL(prev)
                    return null
                  })
                }}
              >
                <X className="h-3.5 w-3.5" />
              </ToolButton>
            )}
            <ToolButton
              size="sm"
              variant={settingsOpen ? 'primary' : 'secondary'}
              onClick={() => setSettingsOpen((v) => !v)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{c.settingsBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Style, Text & Motion Drawer */}
        {settingsOpen && (
          <div className="mt-3 space-y-3 border-b border-[var(--pt-border-subtle)] pb-4">
            <div className="grid gap-3 md:grid-cols-2">
              <ToolField label={c.aspectLabel}>
                <div className="grid grid-cols-4 gap-1.5">
                  {(Object.keys(ASPECTS) as AspectKey[]).map((key) => (
                    <ToolButton
                      key={key}
                      size="sm"
                      variant={aspect === key ? 'primary' : 'secondary'}
                      onClick={() => setAspect(key)}
                    >
                      {key}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={c.paletteLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {paletteOptions.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPalette(key)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                        palette === key
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          background: `linear-gradient(135deg, ${PALETTES[key].primary}, ${PALETTES[key].secondary})`,
                        }}
                      />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={c.titleInputLabel}>
                <ToolInput
                  size="sm"
                  value={trackTitle}
                  onChange={(e) => setTrackTitle(e.target.value)}
                />
              </ToolField>
              <ToolField label={c.subtitleInputLabel}>
                <ToolInput
                  size="sm"
                  value={trackSubtitle}
                  onChange={(e) => setTrackSubtitle(e.target.value)}
                />
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label={c.barCountLabel} hint={String(barCount)}>
                <input
                  type="range"
                  min={16}
                  max={96}
                  step={4}
                  value={barCount}
                  onChange={(e) => setBarCount(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={c.sensitivityLabel} hint={`${sensitivity.toFixed(2)}×`}>
                <input
                  type="range"
                  min={0.6}
                  max={2.4}
                  step={0.05}
                  value={sensitivity}
                  onChange={(e) => setSensitivity(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={c.smoothingLabel} hint={smoothing.toFixed(2)}>
                <input
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.05}
                  value={smoothing}
                  onChange={(e) => setSmoothing(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap gap-5 pt-0.5">
              <ToolToggle checked={showTimer} onChange={setShowTimer} label={c.showTimerLabel} />
              <ToolToggle
                checked={showProgress}
                onChange={setShowProgress}
                label={c.showProgressLabel}
              />
            </div>
          </div>
        )}

        {/* Centered Live Canvas Stage & Transport */}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 pt-3 lg:my-auto">
          <div className="flex w-full max-w-[920px] flex-col gap-2.5">
            <div
              className="flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <canvas
                ref={canvasRef}
                className="block max-h-[clamp(240px,calc(100svh-24rem),520px)] w-auto max-w-full rounded shadow-sm"
              />
            </div>

            {/* Integrated Scrubber & Transport Deck */}
            <div
              className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {audioUrl && duration > 0 && (
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={0.05}
                    value={currentTime}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      if (audioElRef.current) audioElRef.current.currentTime = next
                      setCurrentTime(next)
                      if (!isPlaying) drawFrame()
                    }}
                    className="flex-1 cursor-pointer accent-[var(--pt-accent)]"
                  />
                  <span className="shrink-0 pt-mono text-[11px] font-semibold text-[var(--pt-ink)] tabular-nums">
                    {formatClock(currentTime)} / {formatClock(duration)}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={togglePlay}
                    disabled={!audioUrl}
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? c.pause : c.play}</span>
                  </ToolButton>

                  {!isRecording ? (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleStartRecording}
                      disabled={!audioUrl}
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>{c.recordWebm}</span>
                    </ToolButton>
                  ) : (
                    <ToolButton variant="primary" size="sm" onClick={handleStopRecording}>
                      <Square className="h-3.5 w-3.5" />
                      <span>{c.stopRecord}</span>
                    </ToolButton>
                  )}

                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setMutedPreview((m) => !m)}
                    disabled={!audioUrl}
                  >
                    {mutedPreview ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{c.mutePreviewLabel}</span>
                  </ToolButton>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {recordedUrl && (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        downloadObjectUrl(
                          recordedUrl,
                          `${(trackTitle || 'audiogram').replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase()}.${recordedExt}`,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{c.downloadVideo}</span>
                    </ToolButton>
                  )}
                  <ToolButton variant="secondary" size="sm" onClick={handleSnapshotPng}>
                    <Camera className="h-3.5 w-3.5" />
                    <span>{c.exportPng}</span>
                  </ToolButton>
                </div>
              </div>
            </div>

            {recordedUrl && (
              <div className="flex items-center gap-2 rounded border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink)]">
                <Radio className="h-4 w-4 text-[var(--pt-success)]" />
                <span>{c.recordedReady}</span>
              </div>
            )}

            {displayError && (
              <p className="text-center text-xs text-[var(--pt-danger)]">{displayError}</p>
            )}
          </div>
        </div>
      </ToolPanel>

      {/* Hint Outside Primary Stage */}
      {!audioUrl && (
        <p className="px-1 text-center pt-mono text-[11px] text-[var(--pt-ink-muted)]">
          {c.noAudioYet}
        </p>
      )}
    </div>
  )
}
