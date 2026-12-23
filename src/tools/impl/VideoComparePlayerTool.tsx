import {
  Camera,
  Columns2,
  Film,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type CompareView = 'curtain' | 'side-by-side' | 'diff'
type AudioSource = 'none' | 'a' | 'b'

interface VideoMeta {
  name: string
  size: number
  width: number
  height: number
  duration: number
}

interface DiffMetrics {
  mae: number
  psnr: number
  changedPct: number
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 2)} ${units[i]}`
}

function formatTimecode(sec: number, fps: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.000 (f0)'
  const mins = Math.floor(sec / 60)
  const rem = sec % 60
  const frame = Math.round(sec * fps)
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(3).padStart(6, '0')} (f${frame})`
}

function drawSyntheticDemoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  variant: 'original' | 'compressed',
) {
  // Smooth animated gradient backdrop
  const phase = (timeSec * 0.45) % 1
  const grad = ctx.createLinearGradient(0, 0, width, height)
  grad.addColorStop(0, variant === 'original' ? '#0f172a' : '#111827')
  grad.addColorStop(0.5, variant === 'original' ? '#1e3a5f' : '#213654')
  grad.addColorStop(1, variant === 'original' ? '#4c1d95' : '#4a1e88')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, height)

  // Moving geometric test chart blocks
  const cx = width * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(timeSec * 1.4)))
  const cy = height * (0.35 + 0.25 * Math.cos(timeSec * 1.1))

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1
  for (let x = 0; x < width; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  for (let y = 0; y < height; y += 48) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }

  // Color bars on bottom
  const barColors = ['#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899']
  const barW = width / barColors.length
  barColors.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(i * barW, height - 34, barW, 34)
  })

  // Orbiting glowing orb + fine detail ring
  ctx.beginPath()
  ctx.arc(cx, cy, 44, 0, Math.PI * 2)
  ctx.fillStyle = variant === 'original' ? '#f43f5e' : '#e83e5d'
  ctx.fill()

  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = variant === 'original' ? 3 : 4
  ctx.beginPath()
  ctx.arc(cx, cy, 62, phase * Math.PI * 2, phase * Math.PI * 2 + Math.PI * 1.3)
  ctx.stroke()

  // Simulated macroblock & chroma shift on 'compressed' B clip
  if (variant === 'compressed') {
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    for (let bx = 0; bx < width; bx += 32) {
      for (let by = 0; by < height - 36; by += 32) {
        if ((bx + by + Math.floor(timeSec * 8)) % 96 === 0) {
          ctx.fillRect(bx, by, 16, 16)
        }
      }
    }
    // Slight subtle text blur shadow
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)'
    ctx.fillRect(width * 0.56, 44, 150, 28)
  }

  // Crisp timecode & badge
  ctx.fillStyle = 'rgba(0,0,0,0.58)'
  ctx.fillRect(16, 16, 218, 56)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText(variant === 'original' ? 'CLIP A · SOURCE' : 'CLIP B · ENCODED', 28, 40)
  ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillStyle = '#a5f3fc'
  ctx.fillText(`t = ${timeSec.toFixed(3)}s`, 28, 60)
}

const COPY: Record<
  LocaleId,
  {
    eyebrowSources: string
    titleSources: string
    eyebrowStage: string
    titleStage: string
    eyebrowMetrics: string
    titleMetrics: string
    loadDemo: string
    uploadA: string
    uploadB: string
    dropHint: string
    viewCurtain: string
    viewSide: string
    viewDiff: string
    play: string
    pause: string
    stepBack: string
    stepForward: string
    resetStart: string
    snapshotPng: string
    fpsLabel: string
    speedLabel: string
    offsetLabel: string
    diffGainLabel: string
    audioLabel: string
    audioNone: string
    audioA: string
    audioB: string
    loopLabel: string
    splitPosLabel: string
    labelA: string
    labelB: string
    demoModeBadge: string
    statResolution: string
    statSizeDelta: string
    statPsnr: string
    statChangedPx: string
    emptyTitle: string
    emptySub: string
    clipAMeta: string
    clipBMeta: string
    durationLabel: string
    sizeLabel: string
    curtainHint: string
  }
> = {
  en: {
    eyebrowSources: 'Local Video Inputs (Zero Upload)',
    titleSources: 'Load Video A & Video B — or Launch Interactive Demo',
    eyebrowStage: 'Synchronized Frame Comparator',
    titleStage: 'Split Curtain, Side-by-Side & Pixel Diff Heatmap',
    eyebrowMetrics: 'Playback & Frame Metrics',
    titleMetrics: 'Synchronization & Quality Readout',
    loadDemo: 'Load Built-in A/B Demo',
    uploadA: 'Select Video A (Before / Source)',
    uploadB: 'Select Video B (After / Encoded)',
    dropHint: 'MP4, WebM, MOV — processed 100% locally in memory',
    viewCurtain: 'Split Curtain',
    viewSide: 'Side-by-Side',
    viewDiff: 'Pixel Diff Heatmap',
    play: 'Play Sync',
    pause: 'Pause',
    stepBack: '-1 Frame',
    stepForward: '+1 Frame',
    resetStart: '00:00',
    snapshotPng: 'Export Frame PNG',
    fpsLabel: 'Frame Step FPS',
    speedLabel: 'Playback Speed',
    offsetLabel: 'Video B Offset (ms)',
    diffGainLabel: 'Diff Amplification',
    audioLabel: 'Audio Track',
    audioNone: 'Muted',
    audioA: 'Video A',
    audioB: 'Video B',
    loopLabel: 'Loop playback',
    splitPosLabel: 'Split Curtain Position',
    labelA: 'VIDEO A',
    labelB: 'VIDEO B',
    demoModeBadge: 'LIVE SYNTHETIC DEMO',
    statResolution: 'Resolution A / B',
    statSizeDelta: 'File Size Delta',
    statPsnr: 'Frame PSNR',
    statChangedPx: 'Changed Pixels',
    emptyTitle: 'Load two local videos to compare frames side-by-side',
    emptySub: 'Or click “Load Built-in A/B Demo” to test Split Curtain, Frame Stepper, and PSNR Heatmap immediately.',
    clipAMeta: 'Video A',
    clipBMeta: 'Video B',
    durationLabel: 'Duration',
    sizeLabel: 'Size',
    curtainHint: 'Drag horizontally on the preview canvas or use the slider to wipe between A and B.',
  },
  'zh-CN': {
    eyebrowSources: '纯本地视频载入（零上传）',
    titleSources: '选择视频 A 与视频 B，或一键加载演示对比画面',
    eyebrowStage: '同步帧级对比画布',
    titleStage: '拉帘分屏、左右并排与像素差异热图',
    eyebrowMetrics: '播放控制与画质指标',
    titleMetrics: '帧同步参数与实时 PSNR 读数',
    loadDemo: '加载内置 A/B 演示画面',
    uploadA: '选择视频 A（原片 / 压缩前）',
    uploadB: '选择视频 B（处理后 / 压缩后）',
    dropHint: '支持 MP4、WebM、MOV，全部在浏览器本地解码对比',
    viewCurtain: '拉帘分屏',
    viewSide: '左右并排',
    viewDiff: '差异热图',
    play: '同步播放',
    pause: '暂停',
    stepBack: '上一帧',
    stepForward: '下一帧',
    resetStart: '回到开头',
    snapshotPng: '导出对比图 PNG',
    fpsLabel: '逐帧步进帧率',
    speedLabel: '播放倍速',
    offsetLabel: '视频 B 时间偏移 (ms)',
    diffGainLabel: '差异放大倍率',
    audioLabel: '监听音轨',
    audioNone: '全部静音',
    audioA: '仅听视频 A',
    audioB: '仅听视频 B',
    loopLabel: '循环播放',
    splitPosLabel: '分屏拉帘位置',
    labelA: '视频 A',
    labelB: '视频 B',
    demoModeBadge: '内置实时演示',
    statResolution: '分辨率 A / B',
    statSizeDelta: '体积变化',
    statPsnr: '当前帧 PSNR',
    statChangedPx: '差异像素占比',
    emptyTitle: '载入两段本地视频即可同步逐帧对比画质与剪辑差异',
    emptySub: '也可点击「加载内置 A/B 演示画面」立即体验拉帘对比、逐帧步进与 PSNR 差异热图。',
    clipAMeta: '视频 A',
    clipBMeta: '视频 B',
    durationLabel: '时长',
    sizeLabel: '体积',
    curtainHint: '可在预览画面上左右拖动，或调节下方滑块滑动对比视频 A 与 B。',
  },
  ja: {
    eyebrowSources: 'ローカル動画入力（アップロード不要）',
    titleSources: '動画 A / B を選択、または内蔵デモで即比較',
    eyebrowStage: '同期フレーム比較ステージ',
    titleStage: 'スプリットカーテン・並列・差分ヒートマップ',
    eyebrowMetrics: '再生制御＆画質メトリクス',
    titleMetrics: 'フレーム同期設定とリアルタイム PSNR',
    loadDemo: '内蔵 A/B デモを読み込む',
    uploadA: '動画 A を選択（元動画 / 処理前）',
    uploadB: '動画 B を選択（エンコード後 / 処理後）',
    dropHint: 'MP4・WebM・MOV 対応、ブラウザ内で 100% ローカル再生',
    viewCurtain: 'スプリット比較',
    viewSide: '左右並列',
    viewDiff: '差分ヒートマップ',
    play: '同期再生',
    pause: '一時停止',
    stepBack: '-1 フレーム',
    stepForward: '+1 フレーム',
    resetStart: '先頭へ',
    snapshotPng: '比較 PNG を保存',
    fpsLabel: 'コマ送り FPS',
    speedLabel: '再生速度',
    offsetLabel: '動画 B オフセット (ms)',
    diffGainLabel: '差分増幅倍率',
    audioLabel: '音声ソース',
    audioNone: 'ミュート',
    audioA: '動画 A のみ',
    audioB: '動画 B のみ',
    loopLabel: 'ループ再生',
    splitPosLabel: '分割スライダー位置',
    labelA: '動画 A',
    labelB: '動画 B',
    demoModeBadge: 'ライブ合成デモ',
    statResolution: '解像度 A / B',
    statSizeDelta: 'サイズ差',
    statPsnr: 'フレーム PSNR',
    statChangedPx: '変化ピクセル率',
    emptyTitle: '2 つのローカル動画を選んでフレーム単位で比較',
    emptySub: '「内蔵 A/B デモを読み込む」ですぐにスプリット比較・コマ送り・PSNR 差分を試せます。',
    clipAMeta: '動画 A',
    clipBMeta: '動画 B',
    durationLabel: '再生時間',
    sizeLabel: 'サイズ',
    curtainHint: 'プレビュー上を左右にドラッグするか、スライダーで A / B の境界を動かせます。',
  },
}

export function VideoComparePlayerTool() {
  const c = useLocalizedCopy(COPY)

  const [demoMode, setDemoMode] = useState(true)
  const [urlA, setUrlA] = useState<string | null>(null)
  const [urlB, setUrlB] = useState<string | null>(null)
  const [metaA, setMetaA] = useState<VideoMeta>({
    name: 'demo-source-1080p.mp4',
    size: 18_400_000,
    width: 960,
    height: 540,
    duration: 10,
  })
  const [metaB, setMetaB] = useState<VideoMeta>({
    name: 'demo-compressed-crf28.mp4',
    size: 6_250_000,
    width: 960,
    height: 540,
    duration: 10,
  })

  const [viewMode, setViewMode] = useState<CompareView>('curtain')
  const [splitPct, setSplitPct] = useState(50)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(1.2)
  const [fps, setFps] = useState(30)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [offsetMs, setOffsetMs] = useState(0)
  const [diffGain, setDiffGain] = useState(4)
  const [audioSource, setAudioSource] = useState<AudioSource>('none')
  const [loop, setLoop] = useState(true)
  const [metrics, setMetrics] = useState<DiffMetrics>({ mae: 0, psnr: 0, changedPct: 0 })

  const videoARef = useRef<HTMLVideoElement | null>(null)
  const videoBRef = useRef<HTMLVideoElement | null>(null)
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const bufACanvasRef = useRef<HTMLCanvasElement | null>(null)
  const bufBCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileAInputRef = useRef<HTMLInputElement | null>(null)
  const fileBInputRef = useRef<HTMLInputElement | null>(null)
  const isDraggingCurtainRef = useRef(false)
  const lastMetricTsRef = useRef(0)
  const urlARef = useRef<string | null>(null)
  urlARef.current = urlA
  const urlBRef = useRef<string | null>(null)
  urlBRef.current = urlB
  const currentTimeRef = useRef(currentTime)
  currentTimeRef.current = currentTime
  const demoTimeRef = useRef(currentTime)
  const playbackRateRef = useRef(playbackRate)
  playbackRateRef.current = playbackRate
  const loopRef = useRef(loop)
  loopRef.current = loop
  const offsetMsRef = useRef(offsetMs)
  offsetMsRef.current = offsetMs

  const hasBothVideos = demoMode || (Boolean(urlA) && Boolean(urlB))
  const maxDuration = useMemo(() => {
    if (demoMode) return 10
    return Math.max(metaA.duration || 0, metaB.duration || 0, 0.1)
  }, [demoMode, metaA.duration, metaB.duration])

  // Revoke object URLs on unmount only
  useEffect(() => {
    return () => {
      if (urlARef.current) URL.revokeObjectURL(urlARef.current)
      if (urlBRef.current) URL.revokeObjectURL(urlBRef.current)
    }
  }, [])

  const handleLoadFile = (slot: 'a' | 'b', file: File | null) => {
    if (!file) return
    const nextUrl = URL.createObjectURL(file)
    setIsPlaying(false)
    setDemoMode(false)
    if (slot === 'a') {
      if (urlA) URL.revokeObjectURL(urlA)
      setUrlA(nextUrl)
      setMetaA({ name: file.name, size: file.size, width: 0, height: 0, duration: 0 })
    } else {
      if (urlB) URL.revokeObjectURL(urlB)
      setUrlB(nextUrl)
      setMetaB({ name: file.name, size: file.size, width: 0, height: 0, duration: 0 })
    }
  }

  const handleEnableDemo = () => {
    setIsPlaying(false)
    setDemoMode(true)
    demoTimeRef.current = 1.2
    setCurrentTime(1.2)
    setOffsetMs(0)
    setMetaA({
      name: 'demo-source-raw.mp4',
      size: 18_400_000,
      width: 960,
      height: 540,
      duration: 10,
    })
    setMetaB({
      name: 'demo-encoded-crf28.mp4',
      size: 6_250_000,
      width: 960,
      height: 540,
      duration: 10,
    })
  }

  // Sync audio & playbackRate on real videos
  useEffect(() => {
    const va = videoARef.current
    const vb = videoBRef.current
    if (va) {
      va.playbackRate = playbackRate
      va.muted = audioSource !== 'a'
    }
    if (vb) {
      vb.playbackRate = playbackRate
      vb.muted = audioSource !== 'b'
    }
  }, [playbackRate, audioSource, demoMode, urlA, urlB])

  const seekBoth = useCallback(
    (nextTime: number) => {
      const clamped = Math.max(0, Math.min(maxDuration, nextTime))
      demoTimeRef.current = clamped
      setCurrentTime(clamped)
      if (!demoMode) {
        const va = videoARef.current
        const vb = videoBRef.current
        if (va && va.readyState >= 1) {
          const maxA = Number.isFinite(va.duration) && va.duration > 0 ? va.duration : clamped
          va.currentTime = Math.min(maxA, clamped)
        }
        if (vb && vb.readyState >= 1) {
          const bTime = Math.max(0, clamped + offsetMs / 1000)
          const maxB = Number.isFinite(vb.duration) && vb.duration > 0 ? vb.duration : bTime
          vb.currentTime = Math.min(maxB, bTime)
        }
      }
    },
    [demoMode, maxDuration, offsetMs],
  )

  const seekBothRef = useRef(seekBoth)
  seekBothRef.current = seekBoth

  const togglePlay = useCallback(() => {
    if (!hasBothVideos) return
    if (demoMode) {
      setIsPlaying((prev) => {
        if (!prev && demoTimeRef.current >= 10) {
          demoTimeRef.current = 0
          setCurrentTime(0)
        }
        return !prev
      })
      return
    }
    const va = videoARef.current
    const vb = videoBRef.current
    if (!va || !vb) return
    if (isPlaying) {
      va.pause()
      vb.pause()
      setIsPlaying(false)
    } else {
      va.playbackRate = playbackRate
      va.muted = audioSource !== 'a'
      vb.playbackRate = playbackRate
      vb.muted = audioSource !== 'b'
      const bTarget = Math.max(0, va.currentTime + offsetMs / 1000)
      if (Math.abs(vb.currentTime - bTarget) > 0.04) {
        const maxB = Number.isFinite(vb.duration) && vb.duration > 0 ? vb.duration : bTarget
        vb.currentTime = Math.min(maxB, bTarget)
      }
      void va.play().catch(() => {})
      void vb.play().catch(() => {})
      setIsPlaying(true)
    }
  }, [hasBothVideos, demoMode, isPlaying, offsetMs, playbackRate, audioSource])

  const stepFrame = useCallback(
    (delta: number) => {
      if (isPlaying) {
        setIsPlaying(false)
        videoARef.current?.pause()
        videoBRef.current?.pause()
      }
      seekBoth(currentTime + delta / fps)
    },
    [isPlaying, currentTime, fps, seekBoth],
  )

  // Render comparison frame onto unified canvas
  const renderComparison = useCallback(
    (timeForDemo: number, forceMetrics = false) => {
      const canvas = stageCanvasRef.current
      if (!canvas || !hasBothVideos) return

      const outW = 960
      const outH = 540
      if (canvas.width !== outW || canvas.height !== outH) {
        canvas.width = outW
        canvas.height = outH
      }

      if (!bufACanvasRef.current) {
        bufACanvasRef.current = document.createElement('canvas')
      }
      if (!bufBCanvasRef.current) {
        bufBCanvasRef.current = document.createElement('canvas')
      }
      const bufA = bufACanvasRef.current
      const bufB = bufBCanvasRef.current
      if (bufA.width !== outW || bufA.height !== outH) {
        bufA.width = outW
        bufA.height = outH
        bufB.width = outW
        bufB.height = outH
      }

      const ctxA = bufA.getContext('2d', { willReadFrequently: true })
      const ctxB = bufB.getContext('2d', { willReadFrequently: true })
      const ctx = canvas.getContext('2d')
      if (!ctxA || !ctxB || !ctx) return

      if (demoMode) {
        drawSyntheticDemoFrame(ctxA, outW, outH, timeForDemo, 'original')
        drawSyntheticDemoFrame(
          ctxB,
          outW,
          outH,
          Math.max(0, timeForDemo + offsetMs / 1000),
          'compressed',
        )
      } else {
        const va = videoARef.current
        const vb = videoBRef.current
        ctxA.fillStyle = '#09090b'
        ctxA.fillRect(0, 0, outW, outH)
        ctxB.fillStyle = '#09090b'
        ctxB.fillRect(0, 0, outW, outH)

        const drawContain = (
          targetCtx: CanvasRenderingContext2D,
          video: HTMLVideoElement | null,
        ) => {
          if (!video || video.readyState < 2 || !video.videoWidth) return
          const scale = Math.min(outW / video.videoWidth, outH / video.videoHeight)
          const dw = video.videoWidth * scale
          const dh = video.videoHeight * scale
          targetCtx.drawImage(video, (outW - dw) / 2, (outH - dh) / 2, dw, dh)
        }
        drawContain(ctxA, va)
        drawContain(ctxB, vb)
      }

      ctx.clearRect(0, 0, outW, outH)

      if (viewMode === 'curtain') {
        const splitX = Math.round((splitPct / 100) * outW)
        ctx.drawImage(bufB, 0, 0)
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, splitX, outH)
        ctx.clip()
        ctx.drawImage(bufA, 0, 0)
        ctx.restore()

        // Divider line & handle
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(splitX, 0)
        ctx.lineTo(splitX, outH)
        ctx.stroke()

        ctx.fillStyle = '#f5326f'
        ctx.beginPath()
        ctx.arc(splitX, outH / 2, 16, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2
        ctx.stroke()

        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 13px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('↔', splitX, outH / 2)
        ctx.textAlign = 'start'
      } else if (viewMode === 'side-by-side') {
        const halfW = outW / 2
        const halfH = Math.round(halfW * (outH / outW))
        const yOff = Math.round((outH - halfH) / 2)
        ctx.fillStyle = '#09090b'
        ctx.fillRect(0, 0, outW, outH)
        ctx.drawImage(bufA, 0, 0, outW, outH, 0, yOff, halfW - 2, halfH)
        ctx.drawImage(bufB, 0, 0, outW, outH, halfW + 2, yOff, halfW - 2, halfH)
        ctx.fillStyle = '#52525b'
        ctx.fillRect(halfW - 2, 0, 4, outH)
      }

      // Compute pixel diff (always for diff view, throttled for metrics readout)
      const now = performance.now()
      if (viewMode === 'diff' || forceMetrics || now - lastMetricTsRef.current > 240) {
        lastMetricTsRef.current = now
        const imgA = ctxA.getImageData(0, 0, outW, outH)
        const imgB = ctxB.getImageData(0, 0, outW, outH)
        const dA = imgA.data
        const dB = imgB.data
        const outImg = viewMode === 'diff' ? ctx.createImageData(outW, outH) : null
        const dOut = outImg?.data

        let sumAbs = 0
        let sumSq = 0
        let changed = 0
        const totalPixels = outW * outH

        for (let i = 0; i < dA.length; i += 4) {
          const dr = Math.abs(dA[i] - dB[i])
          const dg = Math.abs(dA[i + 1] - dB[i + 1])
          const db = Math.abs(dA[i + 2] - dB[i + 2])
          const avg = (dr + dg + db) / 3
          sumAbs += avg
          sumSq += (dr * dr + dg * dg + db * db) / 3
          if (avg > 4) changed += 1

          if (dOut) {
            const v = Math.min(255, avg * diffGain)
            // Inferno-inspired thermal ramp: black -> purple -> crimson -> yellow
            if (v < 85) {
              dOut[i] = Math.round(v * 1.4)
              dOut[i + 1] = 0
              dOut[i + 2] = Math.round(v * 2.1)
            } else if (v < 170) {
              const t = (v - 85) / 85
              dOut[i] = Math.round(120 + t * 135)
              dOut[i + 1] = Math.round(t * 70)
              dOut[i + 2] = Math.round(180 * (1 - t))
            } else {
              const t = (v - 170) / 85
              dOut[i] = 255
              dOut[i + 1] = Math.round(70 + t * 185)
              dOut[i + 2] = Math.round(t * 140)
            }
            dOut[i + 3] = 255
          }
        }

        if (outImg) {
          ctx.putImageData(outImg, 0, 0)
        }

        const mse = sumSq / totalPixels
        const mae = sumAbs / totalPixels
        const psnr = mse <= 1e-6 ? 99.9 : 10 * Math.log10((255 * 255) / mse)
        setMetrics({
          mae,
          psnr: Math.min(99.9, psnr),
          changedPct: (changed / totalPixels) * 100,
        })
      }
    },
    [demoMode, hasBothVideos, offsetMs, viewMode, splitPct, diffGain],
  )

  const renderComparisonRef = useRef(renderComparison)
  renderComparisonRef.current = renderComparison

  // Immediately re-seek Video B when offsetMs changes (both paused and playing)
  useEffect(() => {
    if (demoMode) return
    const vb = videoBRef.current
    if (!vb || vb.readyState < 1) return
    const va = videoARef.current
    const baseTime = va && va.readyState >= 1 ? va.currentTime : currentTimeRef.current
    const bTarget = Math.max(0, baseTime + offsetMs / 1000)
    const maxB = Number.isFinite(vb.duration) && vb.duration > 0 ? vb.duration : bTarget
    vb.currentTime = Math.min(maxB, bTarget)
  }, [demoMode, offsetMs])

  // Animation loop while playing
  useEffect(() => {
    if (!isPlaying) return
    let rafId = 0
    let lastTs = performance.now()
    demoTimeRef.current = currentTimeRef.current

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - lastTs) / 1000)) * playbackRateRef.current
      lastTs = now
      if (demoMode) {
        let demoT = demoTimeRef.current + dt
        if (demoT >= 10) {
          if (loopRef.current) {
            demoT %= 10
          } else {
            demoTimeRef.current = 10
            setCurrentTime(10)
            renderComparisonRef.current(10, true)
            setIsPlaying(false)
            return
          }
        }
        demoTimeRef.current = demoT
        setCurrentTime(demoT)
        renderComparisonRef.current(demoT)
      } else {
        const va = videoARef.current
        const vb = videoBRef.current
        if (va) {
          setCurrentTime(va.currentTime)
          if (vb && !vb.paused) {
            const expectedB = Math.max(0, va.currentTime + offsetMsRef.current / 1000)
            const maxB = Number.isFinite(vb.duration) && vb.duration > 0 ? vb.duration : 1e9
            if (Math.abs(vb.currentTime - expectedB) > 0.12 && expectedB < maxB) {
              vb.currentTime = expectedB
            }
          }
          if (va.ended) {
            if (loopRef.current) {
              seekBothRef.current(0)
              void va.play().catch(() => {})
              void vb?.play().catch(() => {})
            } else {
              vb?.pause()
              renderComparisonRef.current(va.currentTime, true)
              setIsPlaying(false)
              return
            }
          }
        }
        renderComparisonRef.current(va?.currentTime ?? 0)
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isPlaying, demoMode])

  // Re-render when sliders / settings change while paused
  useEffect(() => {
    if (!isPlaying) {
      renderComparison(currentTime, true)
    }
  }, [viewMode, splitPct, diffGain, offsetMs, currentTime, isPlaying, renderComparison])

  const updateSplitFromPointer = (clientX: number) => {
    const canvas = stageCanvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplitPct(Math.max(2, Math.min(98, pct)))
  }

  const exportSnapshot = () => {
    const canvas = stageCanvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `video-compare-${viewMode}-${currentTime.toFixed(2)}s.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const sizeDeltaLabel = useMemo(() => {
    if (!metaA.size || !metaB.size) return '—'
    const pct = ((metaB.size - metaA.size) / metaA.size) * 100
    return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`
  }, [metaA.size, metaB.size])

  return (
    <div className="space-y-4">
      {/* Hidden local video elements */}
      {!demoMode && urlA && (
        <video
          ref={videoARef}
          src={urlA}
          muted={audioSource !== 'a'}
          playsInline
          preload="auto"
          className="hidden"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            v.playbackRate = playbackRate
            v.muted = audioSource !== 'a'
            setMetaA((prev) => ({
              ...prev,
              width: v.videoWidth,
              height: v.videoHeight,
              duration: v.duration,
            }))
            window.setTimeout(() => renderComparison(v.currentTime, true), 80)
          }}
          onSeeked={() => renderComparison(videoARef.current?.currentTime ?? 0, true)}
        />
      )}
      {!demoMode && urlB && (
        <video
          ref={videoBRef}
          src={urlB}
          muted={audioSource !== 'b'}
          playsInline
          preload="auto"
          className="hidden"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            v.playbackRate = playbackRate
            v.muted = audioSource !== 'b'
            setMetaB((prev) => ({
              ...prev,
              width: v.videoWidth,
              height: v.videoHeight,
              duration: v.duration,
            }))
            if (offsetMs !== 0) {
              const baseTime = videoARef.current?.readyState ? videoARef.current.currentTime : currentTimeRef.current
              const bTarget = Math.max(0, baseTime + offsetMs / 1000)
              const maxB = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : bTarget
              v.currentTime = Math.min(maxB, bTarget)
            }
            window.setTimeout(() => renderComparison(videoARef.current?.currentTime ?? 0, true), 80)
          }}
          onSeeked={() => renderComparison(videoARef.current?.currentTime ?? 0, true)}
        />
      )}

      {/* Source Upload & Demo Panel */}
      <ToolPanel
        eyebrow={c.eyebrowSources}
        title={c.titleSources}
        actions={
          <ToolButton variant="secondary" size="sm" onClick={handleEnableDemo}>
            <Sparkles className="h-3.5 w-3.5" />
            {c.loadDemo}
          </ToolButton>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex items-center justify-between gap-2">
              <ToolBadge tone="accent">{c.labelA}</ToolBadge>
              <span className="truncate pt-mono text-xs text-[var(--pt-ink-muted)]">
                {metaA.name}
              </span>
            </div>
            <input
              ref={fileAInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => handleLoadFile('a', e.target.files?.[0] ?? null)}
            />
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => fileAInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {c.uploadA}
            </ToolButton>
            <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
              <span>{metaA.width ? `${metaA.width}×${metaA.height}` : '—'}</span>
              <span>{metaA.duration ? `${metaA.duration.toFixed(2)}s` : '—'}</span>
              <span>{formatBytes(metaA.size)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex items-center justify-between gap-2">
              <ToolBadge tone="accent2">{c.labelB}</ToolBadge>
              <span className="truncate pt-mono text-xs text-[var(--pt-ink-muted)]">
                {metaB.name}
              </span>
            </div>
            <input
              ref={fileBInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => handleLoadFile('b', e.target.files?.[0] ?? null)}
            />
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => fileBInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {c.uploadB}
            </ToolButton>
            <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
              <span>{metaB.width ? `${metaB.width}×${metaB.height}` : '—'}</span>
              <span>{metaB.duration ? `${metaB.duration.toFixed(2)}s` : '—'}</span>
              <span>{formatBytes(metaB.size)}</span>
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-[var(--pt-ink-muted)]">{c.dropHint}</p>
      </ToolPanel>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={c.statResolution}
          value={
            metaA.width && metaB.width
              ? `${metaA.width}×${metaA.height}`
              : '—'
          }
          sub={metaB.width ? `B: ${metaB.width}×${metaB.height}` : undefined}
        />
        <StatTile
          label={c.statSizeDelta}
          value={sizeDeltaLabel}
          sub={`${formatBytes(metaA.size)} → ${formatBytes(metaB.size)}`}
        />
        <StatTile
          label={c.statPsnr}
          value={hasBothVideos ? `${metrics.psnr.toFixed(2)} dB` : '—'}
          sub={hasBothVideos ? `MAE: ${metrics.mae.toFixed(2)} / 255` : undefined}
        />
        <StatTile
          label={c.statChangedPx}
          value={hasBothVideos ? `${metrics.changedPct.toFixed(1)}%` : '—'}
          sub={formatTimecode(currentTime, fps)}
        />
      </div>

      {/* Main Stage */}
      <ToolPanel
        eyebrow={c.eyebrowStage}
        title={c.titleStage}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {demoMode && <ToolBadge tone="accent">{c.demoModeBadge}</ToolBadge>}
            <ToolButton
              size="sm"
              variant={viewMode === 'curtain' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('curtain')}
            >
              <Columns2 className="h-3.5 w-3.5" />
              {c.viewCurtain}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={viewMode === 'side-by-side' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('side-by-side')}
            >
              <Film className="h-3.5 w-3.5" />
              {c.viewSide}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={viewMode === 'diff' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('diff')}
            >
              <Flame className="h-3.5 w-3.5" />
              {c.viewDiff}
            </ToolButton>
          </div>
        }
      >
        {!hasBothVideos ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-6 py-14 text-center">
            <Film className="mb-3 h-8 w-8 text-[var(--pt-ink-muted)]" />
            <div className="text-sm font-semibold text-[var(--pt-ink)]">{c.emptyTitle}</div>
            <p className="mt-1 max-w-md text-xs text-[var(--pt-ink-muted)]">{c.emptySub}</p>
            <ToolButton variant="primary" className="mt-4" onClick={handleEnableDemo}>
              <Sparkles className="h-3.5 w-3.5" />
              {c.loadDemo}
            </ToolButton>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Interactive Canvas Viewport */}
            <div className="relative overflow-hidden rounded-xl border border-[var(--pt-border)] bg-black">
              <canvas
                ref={stageCanvasRef}
                className="block h-auto w-full select-none"
                style={{ cursor: viewMode === 'curtain' ? 'ew-resize' : 'default' }}
                onPointerDown={(e) => {
                  if (viewMode !== 'curtain') return
                  isDraggingCurtainRef.current = true
                  e.currentTarget.setPointerCapture(e.pointerId)
                  updateSplitFromPointer(e.clientX)
                }}
                onPointerMove={(e) => {
                  if (!isDraggingCurtainRef.current || viewMode !== 'curtain') return
                  updateSplitFromPointer(e.clientX)
                }}
                onPointerUp={() => {
                  isDraggingCurtainRef.current = false
                }}
              />
              {viewMode !== 'diff' && (
                <>
                  <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                    {c.labelA}
                  </span>
                  <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                    {c.labelB}
                  </span>
                </>
              )}
            </div>

            {viewMode === 'curtain' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--pt-ink-muted)]">
                  <span>{c.curtainHint}</span>
                  <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                    {Math.round(splitPct)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={98}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </div>
            )}

            {/* Timeline Scrubber */}
            <div className="space-y-1.5 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <div className="flex items-center justify-between pt-mono text-xs">
                <span className="font-bold text-[var(--pt-ink)]">
                  {formatTimecode(currentTime, fps)}
                </span>
                <span className="text-[var(--pt-ink-muted)]">
                  / {formatTimecode(maxDuration, fps)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxDuration}
                step={0.01}
                value={Math.min(currentTime, maxDuration)}
                onChange={(e) => seekBoth(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton variant="primary" size="sm" onClick={togglePlay}>
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {isPlaying ? c.pause : c.play}
                  </ToolButton>
                  <ToolButton variant="secondary" size="sm" onClick={() => stepFrame(-1)}>
                    <SkipBack className="h-3.5 w-3.5" />
                    {c.stepBack}
                  </ToolButton>
                  <ToolButton variant="secondary" size="sm" onClick={() => stepFrame(1)}>
                    <SkipForward className="h-3.5 w-3.5" />
                    {c.stepForward}
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={() => seekBoth(0)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    {c.resetStart}
                  </ToolButton>
                </div>

                <ToolButton variant="secondary" size="sm" onClick={exportSnapshot}>
                  <Camera className="h-3.5 w-3.5" />
                  {c.snapshotPng}
                </ToolButton>
              </div>
            </div>
          </div>
        )}
      </ToolPanel>

      {/* Sync Controls Panel */}
      <ToolPanel eyebrow={c.eyebrowMetrics} title={c.titleMetrics}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={c.fpsLabel}>
            <ToolSelect value={fps} onChange={(e) => setFps(Number(e.target.value))}>
              <option value={24}>24 fps (Cinema)</option>
              <option value={25}>25 fps (PAL)</option>
              <option value={30}>30 fps (Web / NTSC)</option>
              <option value={60}>60 fps (High Frame Rate)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={c.speedLabel}>
            <ToolSelect
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
            >
              <option value={0.25}>0.25×</option>
              <option value={0.5}>0.5×</option>
              <option value={1}>1.0×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2.0×</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={`${c.offsetLabel}: ${offsetMs > 0 ? '+' : ''}${offsetMs} ms`}>
            <input
              type="range"
              min={-2000}
              max={2000}
              step={10}
              value={offsetMs}
              onChange={(e) => setOffsetMs(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={`${c.diffGainLabel}: ${diffGain}×`}>
            <input
              type="range"
              min={1}
              max={12}
              step={1}
              value={diffGain}
              onChange={(e) => setDiffGain(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="pt-label flex items-center gap-1">
              {audioSource === 'none' ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              {c.audioLabel}
            </span>
            {(['none', 'a', 'b'] as const).map((src) => (
              <ToolButton
                key={src}
                size="sm"
                variant={audioSource === src ? 'primary' : 'ghost'}
                onClick={() => setAudioSource(src)}
              >
                {src === 'none' ? c.audioNone : src === 'a' ? c.audioA : c.audioB}
              </ToolButton>
            ))}
          </div>

          <ToolToggle checked={loop} onChange={setLoop} label={c.loopLabel} />
        </div>
      </ToolPanel>
    </div>
  )
}
