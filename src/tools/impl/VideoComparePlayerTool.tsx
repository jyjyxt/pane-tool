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
  SlidersHorizontal,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadDataUrl } from '#/lib/download'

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
    settingsBtn: string
    loadDemo: string
    uploadA: string
    uploadB: string
    dropOverlay: string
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
    labelA: string
    labelB: string
    demoModeBadge: string
    emptyTitle: string
    emptySub: string
    curtainHint: string
  }
> = {
  en: {
    settingsBtn: 'Sync',
    loadDemo: 'Demo',
    uploadA: 'Video A',
    uploadB: 'Video B',
    dropOverlay: 'Drop 1 or 2 videos to compare A / B',
    viewCurtain: 'Curtain',
    viewSide: 'Side-by-Side',
    viewDiff: 'Diff Heatmap',
    play: 'Play',
    pause: 'Pause',
    stepBack: '-1f',
    stepForward: '+1f',
    resetStart: '00:00',
    snapshotPng: 'Snapshot PNG',
    fpsLabel: 'Frame Step FPS',
    speedLabel: 'Playback Speed',
    offsetLabel: 'Video B Offset',
    diffGainLabel: 'Diff Gain',
    audioLabel: 'Audio',
    audioNone: 'Muted',
    audioA: 'Video A',
    audioB: 'Video B',
    loopLabel: 'Loop playback',
    labelA: 'VIDEO A',
    labelB: 'VIDEO B',
    demoModeBadge: 'DEMO',
    emptyTitle: 'Load two videos to compare frames side-by-side',
    emptySub: 'Select Video A & Video B above, drag files onto the stage, or launch the built-in A/B Demo.',
    curtainHint: 'Drag horizontally on the preview canvas to wipe between Video A and Video B.',
  },
  'zh-CN': {
    settingsBtn: '同步参数',
    loadDemo: '演示画面',
    uploadA: '视频 A',
    uploadB: '视频 B',
    dropOverlay: '松开即可载入对比视频 A / B',
    viewCurtain: '拉帘分屏',
    viewSide: '左右并排',
    viewDiff: '差异热图',
    play: '同步播放',
    pause: '暂停',
    stepBack: '-1帧',
    stepForward: '+1帧',
    resetStart: '回顶',
    snapshotPng: '导出 PNG',
    fpsLabel: '步进帧率',
    speedLabel: '播放倍速',
    offsetLabel: '视频 B 偏移',
    diffGainLabel: '差异放大',
    audioLabel: '监听音轨',
    audioNone: '静音',
    audioA: '视频 A',
    audioB: '视频 B',
    loopLabel: '循环播放',
    labelA: '视频 A',
    labelB: '视频 B',
    demoModeBadge: '演示',
    emptyTitle: '载入两段视频即可同步逐帧对比画质与差异',
    emptySub: '点击上方选择视频 A 与 B、直接拖入视频，或加载内置 A/B 演示画面。',
    curtainHint: '可在画面上左右拖动拉帘对比视频 A 与 B。',
  },
  ja: {
    settingsBtn: '同期設定',
    loadDemo: 'デモ',
    uploadA: '動画 A',
    uploadB: '動画 B',
    dropOverlay: '動画をドロップして A / B を比較',
    viewCurtain: 'スプリット',
    viewSide: '左右並列',
    viewDiff: '差分マップ',
    play: '再生',
    pause: '一時停止',
    stepBack: '-1f',
    stepForward: '+1f',
    resetStart: '先頭',
    snapshotPng: 'PNG 保存',
    fpsLabel: 'コマ送り FPS',
    speedLabel: '再生速度',
    offsetLabel: '動画 B オフセット',
    diffGainLabel: '差分増幅',
    audioLabel: '音声',
    audioNone: 'ミュート',
    audioA: '動画 A',
    audioB: '動画 B',
    loopLabel: 'ループ再生',
    labelA: '動画 A',
    labelB: '動画 B',
    demoModeBadge: 'デモ',
    emptyTitle: '2 つの動画を選んでフレーム単位で比較',
    emptySub: '上部から動画 A / B を選択、ドラッグ＆ドロップ、または内蔵デモを起動してください。',
    curtainHint: 'プレビュー上を左右にドラッグして動画 A / B の境界を動かせます。',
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
    downloadDataUrl(
      canvas.toDataURL('image/png'),
      `video-compare-${viewMode}-${currentTime.toFixed(2)}s.png`,
      { brand: true },
    )
  }

  const sizeDeltaLabel = useMemo(() => {
    if (!metaA.size || !metaB.size) return '—'
    const pct = ((metaB.size - metaA.size) / metaA.size) * 100
    return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`
  }, [metaA.size, metaB.size])

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const dragDepthRef = useRef(0)

  const handleStageDragEnter = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current += 1
    setDraggingFile(true)
  }

  const handleStageDragOver = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
  }

  const handleStageDragLeave = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDraggingFile(false)
  }

  const handleStageDrop = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = 0
    setDraggingFile(false)
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith('video/') || /\.(mp4|m4v|webm|mov|mkv|avi)$/i.test(f.name),
    )
    if (files.length >= 2) {
      handleLoadFile('a', files[0])
      handleLoadFile('b', files[1])
    } else if (files.length === 1) {
      if (demoMode || !urlA) {
        handleLoadFile('a', files[0])
      } else {
        handleLoadFile('b', files[0])
      }
    }
  }

  return (
    <div
      className="relative flex flex-1 flex-col gap-3"
      onDragEnter={handleStageDragEnter}
      onDragOver={handleStageDragOver}
      onDragLeave={handleStageDragLeave}
      onDrop={handleStageDrop}
    >
      {draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/92 backdrop-blur-[2px]"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <Columns2 className="h-9 w-9 text-[var(--pt-accent)]" />
            <span className="text-sm font-bold text-[var(--pt-ink)]">{c.dropOverlay}</span>
          </div>
        </div>
      )}

      {/* Hidden local video elements & file inputs */}
      <input
        ref={fileAInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          handleLoadFile('a', e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
      <input
        ref={fileBInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          handleLoadFile('b', e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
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

      {/* Unified Comparison Stage */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={viewMode === 'curtain' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('curtain')}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span>{c.viewCurtain}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={viewMode === 'side-by-side' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('side-by-side')}
            >
              <Film className="h-3.5 w-3.5" />
              <span>{c.viewSide}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={viewMode === 'diff' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('diff')}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>{c.viewDiff}</span>
            </ToolButton>

            {hasBothVideos && (
              <span className="hidden items-center gap-1.5 pl-1 pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums xl:inline-flex">
                <span>PSNR {metrics.psnr.toFixed(1)} dB</span>
                <span>·</span>
                <span>Δ {metrics.changedPct.toFixed(1)}%</span>
                <span>·</span>
                <span>{sizeDeltaLabel}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={!demoMode && urlA ? 'secondary' : 'ghost'}
              onClick={() => fileAInputRef.current?.click()}
              title={`${metaA.name} (${formatBytes(metaA.size)})`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>A{!demoMode && urlA ? `: ${metaA.name.slice(0, 10)}` : ''}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={!demoMode && urlB ? 'secondary' : 'ghost'}
              onClick={() => fileBInputRef.current?.click()}
              title={`${metaB.name} (${formatBytes(metaB.size)})`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>B{!demoMode && urlB ? `: ${metaB.name.slice(0, 10)}` : ''}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={demoMode ? 'secondary' : 'ghost'}
              onClick={handleEnableDemo}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{c.loadDemo}</span>
            </ToolButton>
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

        {/* Collapsible Sync & Audio Settings Tray */}
        {settingsOpen && (
          <div className="mt-3 space-y-3 border-b border-[var(--pt-border-subtle)] pb-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <ToolField label={c.fpsLabel}>
                <div className="grid grid-cols-4 gap-1">
                  {[24, 25, 30, 60].map((v) => (
                    <ToolButton
                      key={v}
                      size="sm"
                      variant={fps === v ? 'primary' : 'secondary'}
                      onClick={() => setFps(v)}
                    >
                      {v}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={c.speedLabel}>
                <div className="grid grid-cols-5 gap-1">
                  {[0.25, 0.5, 1, 1.5, 2].map((r) => (
                    <ToolButton
                      key={r}
                      size="sm"
                      variant={playbackRate === r ? 'primary' : 'secondary'}
                      onClick={() => setPlaybackRate(r)}
                    >
                      {r}×
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={`${c.offsetLabel}: ${offsetMs > 0 ? '+' : ''}${offsetMs} ms`}>
                <input
                  type="range"
                  min={-2000}
                  max={2000}
                  step={10}
                  value={offsetMs}
                  onChange={(e) => setOffsetMs(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[var(--pt-accent)]"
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
                  className="mt-1.5 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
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
          </div>
        )}

        {/* Main Interactive Comparison Canvas */}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 pt-3 lg:my-auto">
          {!hasBothVideos ? (
            <div
              className="flex w-full max-w-2xl flex-col items-center justify-center border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-6 py-12 text-center"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Film className="mb-3 h-8 w-8 text-[var(--pt-ink-muted)]" />
              <div className="text-sm font-semibold text-[var(--pt-ink)]">{c.emptyTitle}</div>
              <p className="mt-1 max-w-md text-xs text-[var(--pt-ink-muted)]">{c.emptySub}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <ToolButton variant="secondary" size="sm" onClick={() => fileAInputRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" />
                  {c.uploadA}
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={() => fileBInputRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" />
                  {c.uploadB}
                </ToolButton>
                <ToolButton variant="primary" size="sm" onClick={handleEnableDemo}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {c.loadDemo}
                </ToolButton>
              </div>
            </div>
          ) : (
            <div className="flex w-full max-w-[min(940px,calc((100svh-21rem)*1.777))] flex-col gap-2.5">
              {/* Canvas Viewport */}
              <div
                className="relative overflow-hidden border border-[var(--pt-border)] bg-black"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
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
                    <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-black/70 px-2 py-0.5 pt-mono text-[11px] font-bold text-white">
                      {c.labelA} · {metaA.width ? `${metaA.width}×${metaA.height}` : '—'}
                    </span>
                    <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-black/70 px-2 py-0.5 pt-mono text-[11px] font-bold text-white">
                      {c.labelB} · {metaB.width ? `${metaB.width}×${metaB.height}` : '—'}
                    </span>
                  </>
                )}
                {demoMode && (
                  <span className="pointer-events-none absolute bottom-2.5 left-2.5">
                    <ToolBadge tone="accent">{c.demoModeBadge}</ToolBadge>
                  </span>
                )}
              </div>

              {/* Integrated Scrubber & Transport */}
              <div
                className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={maxDuration}
                    step={0.01}
                    value={Math.min(currentTime, maxDuration)}
                    onChange={(e) => seekBoth(Number(e.target.value))}
                    className="flex-1 accent-[var(--pt-accent)]"
                  />
                  <span className="shrink-0 pt-mono text-[11px] font-semibold text-[var(--pt-ink)] tabular-nums">
                    {formatTimecode(currentTime, fps)} / {formatTimecode(maxDuration, fps)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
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

                  <div className="flex flex-wrap items-center gap-2">
                    {viewMode === 'curtain' && (
                      <label className="hidden items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)] sm:flex">
                        <span>{Math.round(splitPct)}%</span>
                        <input
                          type="range"
                          min={2}
                          max={98}
                          value={splitPct}
                          onChange={(e) => setSplitPct(Number(e.target.value))}
                          className="w-24 accent-[var(--pt-accent)]"
                        />
                      </label>
                    )}
                    <ToolButton variant="secondary" size="sm" onClick={exportSnapshot}>
                      <Camera className="h-3.5 w-3.5" />
                      {c.snapshotPng}
                    </ToolButton>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Hint Below Primary Stage */}
      {hasBothVideos && viewMode === 'curtain' && (
        <p className="px-1 text-center pt-mono text-[11px] text-[var(--pt-ink-muted)]">
          {c.curtainHint}
        </p>
      )}
    </div>
  )
}
