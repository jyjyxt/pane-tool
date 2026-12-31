import {
  Camera,
  CircleDot,
  Download,
  Film,
  ImagePlus,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Stamp,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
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
import { downloadDataUrl, downloadObjectUrl } from '#/lib/download'
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'

type AnchorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

type TimecodeMode = 'smpte' | 'ms' | 'frame'
type SafeGuideMode = 'none' | 'broadcast' | 'vertical-9-16'

interface VideoMeta {
  name: string
  size: number
  width: number
  height: number
  duration: number
}

const ANCHOR_POSITIONS: AnchorPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'center-left',
  'center',
  'center-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 2)} ${units[i]}`
}

function formatTimecode(sec: number, fps: number, mode: TimecodeMode): string {
  const safe = Number.isFinite(sec) && sec >= 0 ? sec : 0
  if (mode === 'frame') {
    const f = Math.floor(safe * fps)
    return `F${String(f).padStart(6, '0')}`
  }
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = Math.floor(safe % 60)
  if (mode === 'ms') {
    const totalMs = Math.floor(safe * 1000)
    const ms = totalMs % 1000
    const totalSec = Math.floor(totalMs / 1000)
    const totalMins = Math.floor(totalSec / 60)
    const s = totalSec % 60
    return `${String(totalMins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
  }
  const frames = Math.floor((safe - Math.floor(safe)) * fps)
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`
}

function resolveAnchorXY(
  pos: AnchorPosition,
  canvasW: number,
  canvasH: number,
  boxW: number,
  boxH: number,
  margin: number,
): { x: number; y: number } {
  const col = pos.endsWith('left') ? 0 : pos.endsWith('right') ? 2 : 1
  const row = pos.startsWith('top') ? 0 : pos.startsWith('bottom') ? 2 : 1

  const x =
    col === 0 ? margin : col === 2 ? canvasW - margin - boxW : (canvasW - boxW) / 2
  const y =
    row === 0 ? margin : row === 2 ? canvasH - margin - boxH : (canvasH - boxH) / 2
  return { x, y }
}

function drawSyntheticScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
) {
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, '#0f172a')
  grad.addColorStop(0.5, '#1e293b')
  grad.addColorStop(1, '#312e81')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  // Subtle architectural studio grid
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'
  ctx.lineWidth = 1
  const step = Math.max(36, Math.round(w / 20))
  for (let x = 0; x < w; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  // Flowing horizon wave
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0, h * 0.68)
  for (let x = 0; x <= w; x += 24) {
    const y =
      h * 0.64 +
      Math.sin(x * 0.008 + t * 1.6) * (h * 0.06) +
      Math.cos(x * 0.015 - t * 0.9) * (h * 0.03)
    ctx.lineTo(x, y)
  }
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  const waveGrad = ctx.createLinearGradient(0, h * 0.55, 0, h)
  waveGrad.addColorStop(0, 'rgba(99,102,241,0.42)')
  waveGrad.addColorStop(1, 'rgba(15,23,42,0.92)')
  ctx.fillStyle = waveGrad
  ctx.fill()
  ctx.restore()

  // Orbiting glowing studio subject
  const cx = w * (0.28 + 0.44 * (0.5 + 0.5 * Math.sin(t * 0.9)))
  const cy = h * (0.38 + 0.16 * Math.cos(t * 1.25))
  const r = Math.min(w, h) * 0.1
  const orb = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r)
  orb.addColorStop(0, '#fda4af')
  orb.addColorStop(0.5, '#f43f5e')
  orb.addColorStop(1, '#881337')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = orb
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = Math.max(2, w * 0.003)
  ctx.beginPath()
  ctx.arc(cx, cy, r * 1.38, t * 1.4, t * 1.4 + Math.PI * 1.25)
  ctx.stroke()

  // SMPTE-inspired color reference strip along bottom edge
  const bars = ['#e2e8f0', '#facc15', '#22d3ee', '#4ade80', '#e879f9', '#f87171', '#60a5fa']
  const bw = w / bars.length
  bars.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(i * bw, h - 10, bw + 1, 10)
  })
}

function getSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  if (typeof MediaRecorder.isTypeSupported !== 'function') return undefined
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4;codecs=h264,aac',
    'video/mp4',
  ]
  return candidates.find((c) => MediaRecorder.isTypeSupported(c))
}

const COPY: Record<
  LocaleId,
  {
    useDemo: string
    demoActive: string
    play: string
    pause: string
    snapshotPng: string
    recordFromStart: string
    recordHere: string
    stopRecord: string
    recordingBadge: string
    tabText: string
    tabTimecode: string
    tabLowerThird: string
    tabLogo: string
    enableText: string
    watermarkText: string
    tiledDiagonal: string
    tileDensity: string
    fontSize: string
    opacity: string
    angle: string
    textColor: string
    position: string
    enableLogo: string
    uploadLogo: string
    clearLogo: string
    logoScale: string
    enableTimecode: string
    timecodeFormat: string
    timecodePrefix: string
    fpsLabel: string
    enableLowerThird: string
    speakerName: string
    speakerRole: string
    accentColor: string
    alignRight: string
    guidesLabel: string
    guideNone: string
    guideBroadcast: string
    guideVertical: string
    burnGuides: string
    mute: string
    unmute: string
    recorderUnsupported: string
    exportNotice: string
  }
> = {
  en: {
    useDemo: 'Demo Clip',
    demoActive: 'Demo Clip (12s)',
    play: 'Play',
    pause: 'Pause',
    snapshotPng: 'Snapshot PNG',
    recordFromStart: 'Burn & Record',
    recordHere: 'Record Segment',
    stopRecord: 'Stop & Save',
    recordingBadge: 'REC',
    tabText: 'Text',
    tabTimecode: 'Timecode',
    tabLowerThird: 'Lower-3rd',
    tabLogo: 'Logo',
    enableText: 'Enable Text Watermark',
    watermarkText: 'Watermark Text',
    tiledDiagonal: 'Tiled Diagonal Pattern',
    tileDensity: 'Tile Spacing',
    fontSize: 'Font Size',
    opacity: 'Opacity',
    angle: 'Rotation',
    textColor: 'Text Color',
    position: 'Anchor Position',
    enableLogo: 'Enable Logo Overlay',
    uploadLogo: 'Upload PNG / SVG Logo',
    clearLogo: 'Remove',
    logoScale: 'Logo Width (%)',
    enableTimecode: 'Burn Timecode Overlay',
    timecodeFormat: 'Format',
    timecodePrefix: 'Label Prefix',
    fpsLabel: 'Timeline FPS',
    enableLowerThird: 'Enable Lower-Third',
    speakerName: 'Title / Speaker Name',
    speakerRole: 'Subtitle / Role / Channel',
    accentColor: 'Accent Bar',
    alignRight: 'Align Bottom-Right',
    guidesLabel: 'Safe-Area Guide',
    guideNone: 'None',
    guideBroadcast: '16:9 Action / Title Safe',
    guideVertical: '9:16 Vertical Crop Guide',
    burnGuides: 'Include Guide in Export',
    mute: 'Muted',
    unmute: 'Audio On',
    recorderUnsupported: 'MediaRecorder is not supported in this browser.',
    exportNotice:
      'Real-time Canvas + MediaRecorder burn-in preserves original audio when playing video files.',
  },
  'zh-CN': {
    useDemo: '演示素材',
    demoActive: '内置演示（12秒）',
    play: '播放',
    pause: '暂停',
    snapshotPng: '截取 PNG',
    recordFromStart: '从头烧录导出',
    recordHere: '录制当前片段',
    stopRecord: '停止并保存',
    recordingBadge: '录制中',
    tabText: '文字',
    tabTimecode: '时间码',
    tabLowerThird: '字幕条',
    tabLogo: 'Logo',
    enableText: '启用文字水印',
    watermarkText: '水印文本',
    tiledDiagonal: '斜向满屏平铺防盗水印',
    tileDensity: '平铺间距',
    fontSize: '字号',
    opacity: '不透明度',
    angle: '旋转角度',
    textColor: '字体颜色',
    position: '九宫格定位',
    enableLogo: '启用 Logo 图层',
    uploadLogo: '上传 PNG / SVG 透明图标',
    clearLogo: '移除',
    logoScale: 'Logo 宽度占比 (%)',
    enableTimecode: '烧录时间码角标',
    timecodeFormat: '时间码格式',
    timecodePrefix: '前缀标签',
    fpsLabel: '参考帧率 (FPS)',
    enableLowerThird: '启用人名/标题条',
    speakerName: '主标题 / 发言人',
    speakerRole: '副标题 / 职位 / 频道',
    accentColor: '左侧色条',
    alignRight: '靠右下角对齐',
    guidesLabel: '安全框参考线',
    guideNone: '关闭',
    guideBroadcast: '16:9 广电标题/动作安全框',
    guideVertical: '9:16 竖屏裁切参考框',
    burnGuides: '导出时保留参考线',
    mute: '已静音',
    unmute: '保留音频',
    recorderUnsupported: '当前浏览器不支持 MediaRecorder 录制。',
    exportNotice:
      '基于 Canvas + MediaRecorder 实时烧录导出；加载视频文件时自动透传原始音轨。',
  },
  ja: {
    useDemo: 'デモ映像',
    demoActive: '内蔵デモ（12秒）',
    play: '再生',
    pause: '一時停止',
    snapshotPng: 'PNG 保存',
    recordFromStart: '先頭から焼込録画',
    recordHere: '現在位置から録画',
    stopRecord: '停止して保存',
    recordingBadge: '録画中',
    tabText: '文字',
    tabTimecode: '時間枠',
    tabLowerThird: 'テロップ',
    tabLogo: 'ロゴ',
    enableText: 'テキスト透かしを有効化',
    watermarkText: '透かしテキスト',
    tiledDiagonal: '斜め全面タイル配置',
    tileDensity: 'タイル間隔',
    fontSize: 'フォントサイズ',
    opacity: '不透明度',
    angle: '回転角度',
    textColor: '文字色',
    position: '配置アンカー',
    enableLogo: 'ロゴオーバーレイを有効化',
    uploadLogo: 'PNG / SVG ロゴを選択',
    clearLogo: '削除',
    logoScale: 'ロゴ幅 (%)',
    enableTimecode: 'タイムコードを焼き込む',
    timecodeFormat: '表示形式',
    timecodePrefix: 'ラベル接頭辞',
    fpsLabel: '基準 FPS',
    enableLowerThird: 'ローワーサードを表示',
    speakerName: 'タイトル / 登壇者名',
    speakerRole: 'サブタイトル / 肩書き',
    accentColor: 'アクセントバー',
    alignRight: '右下に配置',
    guidesLabel: 'セーフエリアガイド',
    guideNone: 'なし',
    guideBroadcast: '16:9 タイトル/アクションセーフ',
    guideVertical: '9:16 縦動画クロップ枠',
    burnGuides: '書き出しにもガイドを含める',
    mute: 'ミュート',
    unmute: '音声あり',
    recorderUnsupported: 'このブラウザは MediaRecorder に対応していません。',
    exportNotice:
      'Canvas + MediaRecorder でリアルタイム焼き込み。動画ファイル再生時は元音声もそのまま合成します。',
  },
}

export function VideoWatermarkOverlayTool() {
  const c = useLocalizedCopy(COPY)

  const [useDemo, setUseDemo] = useState(true)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [meta, setMeta] = useState<VideoMeta>({
    name: 'demo-footage.canvas',
    size: 0,
    width: 1280,
    height: 720,
    duration: 12,
  })
  const [playing, setPlaying] = useState(true)
  const [muted, setMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [fps, setFps] = useState(30)

  // Text watermark state
  const [textEnabled, setTextEnabled] = useState(true)
  const [watermarkText, setWatermarkText] = useState('')
  const [tiled, setTiled] = useState(false)
  const [tileSpacing, setTileSpacing] = useState(260)
  const [fontSize, setFontSize] = useState(34)
  const [textOpacity, setTextOpacity] = useState(0.55)
  const [textAngle, setTextAngle] = useState(-22)
  const [textColor, setTextColor] = useState('#ffffff')
  const [textPos, setTextPos] = useState<AnchorPosition>('top-right')

  // Logo watermark state
  const [logoEnabled, setLogoEnabled] = useState(false)
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null)
  const [logoName, setLogoName] = useState('')
  const [logoScalePct, setLogoScalePct] = useState(14)
  const [logoOpacity, setLogoOpacity] = useState(0.85)
  const [logoPos, setLogoPos] = useState<AnchorPosition>('top-left')

  // Timecode state
  const [tcEnabled, setTcEnabled] = useState(true)
  const [tcMode, setTcMode] = useState<TimecodeMode>('smpte')
  const [tcPrefix, setTcPrefix] = useState('TC')
  const [tcPos, setTcPos] = useState<AnchorPosition>('top-left')

  // Lower-third state
  const [ltEnabled, setLtEnabled] = useState(false)
  const [ltName, setLtName] = useState('')
  const [ltRole, setLtRole] = useState('')
  const [ltAccent, setLtAccent] = useState('#f5326f')
  const [ltRight, setLtRight] = useState(false)

  // Guides state
  const [guideMode, setGuideMode] = useState<SafeGuideMode>('none')
  const [burnGuides, setBurnGuides] = useState(false)

  // Recording / Export state
  const [recording, setRecording] = useState(false)
  const [recordElapsed, setRecordElapsed] = useState(0)
  const [exportUrl, setExportUrl] = useState<string | null>(null)
  const [exportMime, setExportMime] = useState<string>('video/webm')
  const [exportSize, setExportSize] = useState(0)
  const [recordError, setRecordError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const [activeLayer, setActiveLayer] = useState<'text' | 'timecode' | 'lowerThird' | 'logo'>('text')

  const demoTimeRef = useRef(0)
  const lastRafRef = useRef<number | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  const audioCtxRef = useRef<AudioContext | null>(null)
  const audioSourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const audioSourceElRef = useRef<HTMLVideoElement | null>(null)
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const recordStartRef = useRef<number>(0)
  const stopOnEndRef = useRef<boolean>(false)

  // Revoke previous videoUrl when changed or on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl)
    }
  }, [videoUrl])

  // Revoke previous exportUrl when changed or on unmount
  useEffect(() => {
    return () => {
      if (exportUrl) URL.revokeObjectURL(exportUrl)
    }
  }, [exportUrl])

  // Close AudioContext and stop active recorder only on unmount
  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop()
      }
      audioCtxRef.current?.close().catch(() => undefined)
      audioCtxRef.current = null
      audioSourceRef.current = null
      audioSourceElRef.current = null
      audioDestRef.current = null
    }
  }, [])

  const drawFrame = useCallback(
    (timeSec: number, isRecordingFrame: boolean) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      // 1. Base video or synthetic demo footage
      const vid = videoRef.current
      if (!useDemo && vid && vid.readyState >= 2) {
        ctx.drawImage(vid, 0, 0, w, h)
      } else {
        drawSyntheticScene(ctx, w, h, timeSec)
      }

      const margin = Math.round(Math.min(w, h) * 0.04)

      // 2. Text Watermark Layer
      if (textEnabled && watermarkText.trim()) {
        ctx.save()
        ctx.globalAlpha = textOpacity
        ctx.fillStyle = textColor
        ctx.font = `700 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans SC', sans-serif`
        ctx.shadowColor = 'rgba(0,0,0,0.65)'
        ctx.shadowBlur = 8
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 2

        if (tiled) {
          const rad = (textAngle * Math.PI) / 180
          const diag = Math.hypot(w, h)
          ctx.translate(w / 2, h / 2)
          ctx.rotate(rad)
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          const spacingX = Math.max(120, tileSpacing)
          const spacingY = Math.max(80, Math.round(tileSpacing * 0.62))
          for (let y = -diag; y <= diag; y += spacingY) {
            const offset = Math.round(y / spacingY) % 2 === 0 ? 0 : spacingX / 2
            for (let x = -diag; x <= diag; x += spacingX) {
              ctx.fillText(watermarkText, x + offset, y)
            }
          }
        } else {
          const metrics = ctx.measureText(watermarkText)
          const boxW = metrics.width
          const boxH = fontSize * 1.15
          const { x, y } = resolveAnchorXY(textPos, w, h, boxW, boxH, margin)
          ctx.translate(x + boxW / 2, y + boxH / 2)
          ctx.rotate((textAngle * Math.PI) / 180)
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(watermarkText, 0, 0)
        }
        ctx.restore()
      }

      // 3. Logo Image Layer
      if (logoEnabled && logoImg && logoImg.naturalWidth > 0) {
        ctx.save()
        ctx.globalAlpha = logoOpacity
        const targetW = Math.max(24, (w * logoScalePct) / 100)
        const targetH = targetW * (logoImg.naturalHeight / logoImg.naturalWidth)
        const { x, y } = resolveAnchorXY(logoPos, w, h, targetW, targetH, margin)
        ctx.drawImage(logoImg, x, y, targetW, targetH)
        ctx.restore()
      }

      // 4. Timecode Overlay
      if (tcEnabled) {
        ctx.save()
        const tcText = `${tcPrefix.trim() ? `${tcPrefix.trim()} ` : ''}${formatTimecode(timeSec, fps, tcMode)}`
        const tcFontSize = Math.max(16, Math.round(h * 0.032))
        ctx.font = `700 ${tcFontSize}px 'JetBrains Mono', ui-monospace, monospace`
        const textW = ctx.measureText(tcText).width
        const padX = Math.round(tcFontSize * 0.7)
        const padY = Math.round(tcFontSize * 0.42)
        const boxW = textW + padX * 2
        const boxH = tcFontSize + padY * 2
        const { x, y } = resolveAnchorXY(tcPos, w, h, boxW, boxH, margin)

        ctx.fillStyle = 'rgba(11, 11, 14, 0.78)'
        ctx.beginPath()
        ctx.roundRect(x, y, boxW, boxH, 8)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
        ctx.lineWidth = 1.5
        ctx.stroke()

        ctx.fillStyle = '#f8fafc'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(tcText, x + padX, y + boxH / 2 + 1)
        ctx.restore()
      }

      // 5. Broadcast Lower-Third Card
      if (ltEnabled && (ltName.trim() || ltRole.trim())) {
        ctx.save()
        const titleSize = Math.max(20, Math.round(h * 0.04))
        const subSize = Math.max(13, Math.round(h * 0.024))
        ctx.font = `800 ${titleSize}px 'Plus Jakarta Sans', 'Noto Sans SC', sans-serif`
        const w1 = ctx.measureText(ltName).width
        ctx.font = `500 ${subSize}px 'Plus Jakarta Sans', 'Noto Sans SC', sans-serif`
        const w2 = ctx.measureText(ltRole).width

        const padX = Math.round(titleSize * 0.75)
        const padY = Math.round(titleSize * 0.45)
        const barW = Math.max(6, Math.round(titleSize * 0.24))
        const boxW = Math.max(w1, w2) + padX * 2 + barW + 8
        const boxH = titleSize + (ltRole.trim() ? subSize + 10 : 0) + padY * 2
        const x = ltRight ? w - margin - boxW : margin
        const y = h - margin - boxH

        ctx.fillStyle = 'rgba(12, 12, 16, 0.84)'
        ctx.beginPath()
        ctx.roundRect(x, y, boxW, boxH, 10)
        ctx.fill()

        ctx.fillStyle = ltAccent
        ctx.beginPath()
        ctx.roundRect(
          ltRight ? x + boxW - barW : x,
          y,
          barW,
          boxH,
          ltRight ? [0, 10, 10, 0] : [10, 0, 0, 10],
        )
        ctx.fill()

        const textX = ltRight ? x + boxW - barW - padX : x + barW + padX
        ctx.textAlign = ltRight ? 'right' : 'left'
        ctx.textBaseline = 'top'

        ctx.fillStyle = '#ffffff'
        ctx.font = `800 ${titleSize}px 'Plus Jakarta Sans', 'Noto Sans SC', sans-serif`
        ctx.fillText(ltName, textX, y + padY)

        if (ltRole.trim()) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.88)'
          ctx.font = `500 ${subSize}px 'Plus Jakarta Sans', 'Noto Sans SC', sans-serif`
          ctx.fillText(ltRole, textX, y + padY + titleSize + 6)
        }
        ctx.restore()
      }

      // 6. Optional Safe-Area Guides
      if (guideMode !== 'none' && (!isRecordingFrame || burnGuides)) {
        ctx.save()
        ctx.setLineDash([8, 6])
        ctx.lineWidth = 2
        if (guideMode === 'broadcast') {
          // 90% Action Safe
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'
          ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9)
          // 80% Title Safe
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)'
          ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8)
        } else if (guideMode === 'vertical-9-16') {
          const cropW = Math.min(w, (h * 9) / 16)
          const cx = (w - cropW) / 2
          ctx.fillStyle = 'rgba(0,0,0,0.42)'
          ctx.fillRect(0, 0, cx, h)
          ctx.fillRect(cx + cropW, 0, w - cx - cropW, h)
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.92)'
          ctx.strokeRect(cx, 2, cropW, h - 4)
        }
        ctx.restore()
      }
    },
    [
      useDemo,
      textEnabled,
      watermarkText,
      tiled,
      tileSpacing,
      fontSize,
      textOpacity,
      textAngle,
      textColor,
      textPos,
      logoEnabled,
      logoImg,
      logoScalePct,
      logoOpacity,
      logoPos,
      tcEnabled,
      tcMode,
      tcPrefix,
      tcPos,
      fps,
      ltEnabled,
      ltName,
      ltRole,
      ltAccent,
      ltRight,
      guideMode,
      burnGuides,
    ],
  )

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') {
      rec.stop()
    }
    recorderRef.current = null
    stopOnEndRef.current = false
    setRecording(false)
  }, [])

  // Reset RAF clock only when playback state or source changes
  useEffect(() => {
    lastRafRef.current = null
  }, [playing, useDemo])

  // Main render loop
  useEffect(() => {
    let rafId = 0
    const tick = (now: number) => {
      if (lastRafRef.current === null) lastRafRef.current = now
      const dt = Math.min(0.1, Math.max(0, (now - lastRafRef.current) / 1000))
      lastRafRef.current = now

      let t = 0
      if (useDemo) {
        if (playing) {
          demoTimeRef.current += dt
          const duration = meta.duration > 0 ? meta.duration : 12
          if (demoTimeRef.current >= duration) {
            if (stopOnEndRef.current && recording) {
              demoTimeRef.current = duration
              stopRecording()
              setPlaying(false)
            } else {
              demoTimeRef.current = demoTimeRef.current % duration
            }
          }
          setCurrentTime(demoTimeRef.current)
        }
        t = demoTimeRef.current
      } else if (videoRef.current) {
        t = videoRef.current.currentTime
        if (playing) {
          setCurrentTime(t)
        }
      }

      if (recording) {
        setRecordElapsed((now - recordStartRef.current) / 1000)
      }

      drawFrame(t, recording)
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
    }
  }, [useDemo, playing, meta.duration, drawFrame, recording, stopRecording])

  const handleLoadVideoFile = (file: File) => {
    const nextUrl = URL.createObjectURL(file)
    setVideoUrl(nextUrl)
    setUseDemo(false)
    setCurrentTime(0)
    setExportUrl(null)
    setExportSize(0)
    setRecordError(null)
    setMeta((prev) => ({
      ...prev,
      name: file.name,
      size: file.size,
    }))
  }

  const handleLogoFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setLogoImg(img)
        setLogoName(file.name)
        setLogoEnabled(true)
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleTogglePlay = () => {
    if (useDemo) {
      setPlaying((p) => !p)
      return
    }
    const vid = videoRef.current
    if (!vid) return
    if (vid.paused) {
      vid.play().catch(() => undefined)
      setPlaying(true)
    } else {
      vid.pause()
      setPlaying(false)
    }
  }

  const handleSeek = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(meta.duration || 0, nextSec))
    if (useDemo) {
      demoTimeRef.current = clamped
      setCurrentTime(clamped)
      drawFrame(clamped, recording)
      return
    }
    const vid = videoRef.current
    if (vid) {
      vid.currentTime = clamped
      setCurrentTime(clamped)
    }
  }

  const handleStepFrame = (delta: number) => {
    const step = 1 / fps
    if (playing) {
      if (!useDemo) videoRef.current?.pause()
      setPlaying(false)
    }
    handleSeek(currentTime + delta * step)
  }

  const handleSnapshotPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    drawFrame(currentTime, true)
    downloadDataUrl(
      canvas.toDataURL('image/png'),
      `panetool-frame-${Math.round(currentTime * 1000)}ms.png`,
      { brand: true },
    )
  }

  const startRecording = async (fromStart: boolean) => {
    setRecordError(null)
    const canvas = canvasRef.current
    if (!canvas) return
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setRecordError(c.recorderUnsupported)
      return
    }

    if (exportUrl) {
      setExportUrl(null)
      setExportSize(0)
    }

    if (fromStart) {
      handleSeek(0)
      stopOnEndRef.current = true
    } else {
      stopOnEndRef.current = false
    }

    let canvasStream: MediaStream | null = null
    try {
      canvasStream = canvas.captureStream(fps)
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()]

      // Attach local video audio track when available and unmuted
      if (!useDemo && videoRef.current && !muted) {
        try {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
            audioCtxRef.current = new AudioContext()
            audioSourceRef.current = null
            audioSourceElRef.current = null
            audioDestRef.current = null
          }
          const ctx = audioCtxRef.current
          if (ctx.state === 'suspended') {
            await ctx.resume()
          }
          if (!audioSourceRef.current || audioSourceElRef.current !== videoRef.current) {
            audioSourceRef.current?.disconnect()
            audioSourceRef.current = ctx.createMediaElementSource(videoRef.current)
            audioSourceElRef.current = videoRef.current
            if (!audioDestRef.current) {
              audioDestRef.current = ctx.createMediaStreamDestination()
            }
            audioSourceRef.current.connect(ctx.destination)
            audioSourceRef.current.connect(audioDestRef.current)
          }
          if (audioDestRef.current) {
            tracks.push(...audioDestRef.current.stream.getAudioTracks())
          }
        } catch {
          // Fallback to video-only if audio graph cannot attach
        }
      }

      const combinedStream = new MediaStream(tracks)
      const mimeType = getSupportedRecorderMime()
      recordedChunksRef.current = []

      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: 5_000_000,
      }
      if (mimeType) {
        recorderOptions.mimeType = mimeType
      }
      const recorder = new MediaRecorder(combinedStream, recorderOptions)
      const capturedStream = canvasStream

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data)
      }
      recorder.onerror = () => {
        capturedStream.getTracks().forEach((t) => t.stop())
        recorderRef.current = null
        stopOnEndRef.current = false
        setRecording(false)
        setRecordError(c.recorderUnsupported)
      }
      recorder.onstop = () => {
        capturedStream.getTracks().forEach((t) => t.stop())
        const actualMime = recorder.mimeType || mimeType || 'video/webm'
        const blob = new Blob(recordedChunksRef.current, { type: actualMime })
        const url = URL.createObjectURL(blob)
        setExportMime(actualMime)
        setExportUrl(url)
        setExportSize(blob.size)
        setRecording(false)
        stopOnEndRef.current = false
      }

      recorderRef.current = recorder
      recordStartRef.current = performance.now()
      setRecordElapsed(0)
      setRecording(true)
      recorder.start(250)

      // Ensure playback is running while recording
      if (useDemo) {
        setPlaying(true)
      } else if (videoRef.current) {
        videoRef.current.play().catch(() => undefined)
        setPlaying(true)
      }
    } catch (err) {
      canvasStream?.getTracks().forEach((t) => t.stop())
      recorderRef.current = null
      stopOnEndRef.current = false
      setRecording(false)
      setRecordError(err instanceof Error && err.message ? err.message : c.recorderUnsupported)
    }
  }

  const canvasDims = useMemo(() => {
    const maxW = 1280
    const scale = meta.width > maxW ? maxW / meta.width : 1
    return {
      width: Math.max(320, Math.round(meta.width * scale)),
      height: Math.max(180, Math.round(meta.height * scale)),
    }
  }, [meta.width, meta.height])

  const stage = useVideoStageInput({
    onFile: handleLoadVideoFile,
    hasVideo: !useDemo,
  })

  const layerTabs: Array<{
    id: 'text' | 'timecode' | 'lowerThird' | 'logo'
    label: string
    enabled: boolean
  }> = [
    { id: 'text', label: c.tabText, enabled: textEnabled },
    { id: 'timecode', label: c.tabTimecode, enabled: tcEnabled },
    { id: 'lowerThird', label: c.tabLowerThird, enabled: ltEnabled },
    { id: 'logo', label: c.tabLogo, enabled: logoEnabled && Boolean(logoImg) },
  ]

  return (
    <div className="relative flex flex-1 flex-col gap-3" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/92 backdrop-blur-[2px]"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <Stamp className="h-9 w-9 text-[var(--pt-accent)]" />
            <span className="text-sm font-bold text-[var(--pt-ink)]">
              {stage.stageCopy.dropOverlay}
            </span>
          </div>
        </div>
      )}

      {/* Hidden local video element */}
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          muted={muted}
          playsInline
          loop={!stopOnEndRef.current}
          className="hidden"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            setMeta((prev) => ({
              ...prev,
              width: v.videoWidth || 1280,
              height: v.videoHeight || 720,
              duration: Number.isFinite(v.duration) ? v.duration : 0,
            }))
            v.play()
              .then(() => setPlaying(true))
              .catch(() => setPlaying(false))
          }}
          onEnded={() => {
            if (stopOnEndRef.current && recording) {
              stopRecording()
              setPlaying(false)
            }
          }}
        />
      )}

      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Studio Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {recording ? (
              <ToolBadge tone="danger">
                <CircleDot className="h-3 w-3 animate-pulse" />
                {c.recordingBadge} {recordElapsed.toFixed(1)}s
              </ToolBadge>
            ) : (
              <span className="pt-mono text-xs font-bold text-[var(--pt-ink)] tabular-nums">
                {formatTimecode(currentTime, fps, tcMode)}
              </span>
            )}
            <span className="pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums">
              · {canvasDims.width}×{canvasDims.height} · {meta.duration.toFixed(1)}s
            </span>
            <span className="hidden max-w-[180px] truncate pt-mono text-xs text-[var(--pt-ink-muted)] xl:inline">
              · {useDemo ? c.demoActive : meta.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="secondary" onClick={stage.openFilePicker}>
              <Upload className="h-3.5 w-3.5" />
              <span>{stage.stageCopy.uploadVideo}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={useDemo ? 'secondary' : 'ghost'}
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.pause()
                  videoRef.current.currentTime = 0
                }
                setVideoUrl(null)
                setUseDemo(true)
                setMeta({
                  name: 'demo-footage.canvas',
                  size: 0,
                  width: 1280,
                  height: 720,
                  duration: 12,
                })
                demoTimeRef.current = 0
                setCurrentTime(0)
                setPlaying(true)
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{c.useDemo}</span>
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleSnapshotPng}>
              <Camera className="h-3.5 w-3.5" />
              <span>{c.snapshotPng}</span>
            </ToolButton>
            {!recording ? (
              <ToolButton
                size="sm"
                variant="primary"
                onClick={() => void startRecording(true)}
              >
                <Film className="h-3.5 w-3.5" />
                <span>{c.recordFromStart}</span>
              </ToolButton>
            ) : (
              <ToolButton size="sm" variant="primary" onClick={stopRecording}>
                <Square className="h-3.5 w-3.5" />
                <span>{c.stopRecord}</span>
              </ToolButton>
            )}
            {exportUrl && (
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  downloadObjectUrl(
                    exportUrl,
                    `watermarked.${exportMime.includes('mp4') ? 'mp4' : 'webm'}`,
                    { brand: true },
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                <span>{formatBytes(exportSize)}</span>
              </ToolButton>
            )}
          </div>
        </div>

        {/* Main Studio Grid */}
        <div className="mt-3 grid flex-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(310px,1fr)] lg:items-center">
          {/* Left: Live Canvas & Transport */}
          <div className="flex flex-col gap-2.5">
            <div
              className="relative flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <canvas
                ref={canvasRef}
                width={canvasDims.width}
                height={canvasDims.height}
                className="block max-h-[calc(100svh-22rem)] w-auto max-w-full object-contain"
              />
              <div className="pointer-events-none absolute right-2.5 bottom-2.5">
                <span className="rounded-md bg-black/70 px-2 py-0.5 pt-mono text-[11px] text-white/90">
                  {useDemo ? c.demoActive : meta.name}
                </span>
              </div>
            </div>

            {/* Scrubber & Transport */}
            <div
              className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <input
                type="range"
                min={0}
                max={Math.max(0.1, meta.duration)}
                step={1 / fps}
                value={Math.min(currentTime, meta.duration || 0)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton size="sm" variant="primary" onClick={handleTogglePlay}>
                    {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{playing ? c.pause : c.play}</span>
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => handleStepFrame(-1)}>
                    <SkipBack className="h-3.5 w-3.5" />
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => handleStepFrame(1)}>
                    <SkipForward className="h-3.5 w-3.5" />
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => handleSeek(0)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                  </ToolButton>
                  {!useDemo && (
                    <ToolButton size="sm" variant="ghost" onClick={() => setMuted((m) => !m)}>
                      {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      <span>{muted ? c.mute : c.unmute}</span>
                    </ToolButton>
                  )}
                </div>

                {!recording && (
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => void startRecording(false)}
                  >
                    <CircleDot className="h-3.5 w-3.5" />
                    <span>{c.recordHere}</span>
                  </ToolButton>
                )}
              </div>

              {(recordError || stage.fileError) && (
                <p className="text-xs text-[var(--pt-danger)]">
                  {recordError ?? stage.fileError}
                </p>
              )}
            </div>
          </div>

          {/* Right: Compact Tabbed Layer Inspector */}
          <div
            className="flex flex-col border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 p-3.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            {/* Layer Switcher Tabs */}
            <div className="mb-3 grid grid-cols-4 gap-1 border-b border-[var(--pt-border-subtle)] pb-2.5">
              {layerTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveLayer(tab.id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-[var(--pt-radius-input)] border px-2 py-1.5 text-xs font-semibold transition-colors',
                    activeLayer === tab.id
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]/60',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      tab.enabled
                        ? activeLayer === tab.id
                          ? 'bg-white'
                          : 'bg-[var(--pt-success)]'
                        : 'bg-current opacity-25',
                    )}
                  />
                  <span className="truncate">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Tab 1: Text Watermark */}
            {activeLayer === 'text' && (
              <div className="space-y-3">
                <ToolToggle checked={textEnabled} onChange={setTextEnabled} label={c.enableText} />

                <ToolField label={c.watermarkText}>
                  <ToolInput
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="CONFIDENTIAL · ROUGH CUT"
                  />
                </ToolField>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ToolToggle checked={tiled} onChange={setTiled} label={c.tiledDiagonal} />
                  <label className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-soft)]">
                    <span>{c.textColor}</span>
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <ToolField label={c.fontSize} hint={`${fontSize}px`}>
                    <input
                      type="range"
                      min={14}
                      max={96}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={c.opacity} hint={`${Math.round(textOpacity * 100)}%`}>
                    <input
                      type="range"
                      min={0.08}
                      max={1}
                      step={0.02}
                      value={textOpacity}
                      onChange={(e) => setTextOpacity(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={c.angle} hint={`${textAngle}°`}>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      value={textAngle}
                      onChange={(e) => setTextAngle(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  {tiled ? (
                    <ToolField label={c.tileDensity} hint={`${tileSpacing}px`}>
                      <input
                        type="range"
                        min={140}
                        max={480}
                        step={10}
                        value={tileSpacing}
                        onChange={(e) => setTileSpacing(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  ) : (
                    <ToolField label={c.position}>
                      <div className="grid grid-cols-3 gap-1">
                        {ANCHOR_POSITIONS.map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => setTextPos(pos)}
                            aria-label={pos}
                            className={`h-5 cursor-pointer rounded border transition-colors ${
                              textPos === pos
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-border-strong)]'
                            }`}
                          />
                        ))}
                      </div>
                    </ToolField>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Timecode & Safe Guides */}
            {activeLayer === 'timecode' && (
              <div className="space-y-3">
                <ToolToggle checked={tcEnabled} onChange={setTcEnabled} label={c.enableTimecode} />
                <div className="grid grid-cols-2 gap-2.5">
                  <ToolField label={c.timecodeFormat}>
                    <ToolSelect
                      size="sm"
                      value={tcMode}
                      onChange={(e) => setTcMode(e.target.value as TimecodeMode)}
                    >
                      <option value="smpte">SMPTE (HH:MM:SS:FF)</option>
                      <option value="ms">Elapsed (MM:SS.mmm)</option>
                      <option value="frame">Frame Counter</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={c.fpsLabel}>
                    <ToolSelect
                      size="sm"
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                    >
                      <option value={24}>24 fps</option>
                      <option value={25}>25 fps</option>
                      <option value={30}>30 fps</option>
                      <option value={60}>60 fps</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={c.timecodePrefix}>
                    <ToolInput
                      size="sm"
                      value={tcPrefix}
                      onChange={(e) => setTcPrefix(e.target.value)}
                      placeholder="TC"
                    />
                  </ToolField>
                  <ToolField label={c.position}>
                    <ToolSelect
                      size="sm"
                      value={tcPos}
                      onChange={(e) => setTcPos(e.target.value as AnchorPosition)}
                    >
                      <option value="top-left">Top Left</option>
                      <option value="top-center">Top Center</option>
                      <option value="top-right">Top Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="bottom-center">Bottom Center</option>
                      <option value="bottom-right">Bottom Right</option>
                    </ToolSelect>
                  </ToolField>
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolField label={c.guidesLabel}>
                    <ToolSelect
                      size="sm"
                      value={guideMode}
                      onChange={(e) => setGuideMode(e.target.value as SafeGuideMode)}
                    >
                      <option value="none">{c.guideNone}</option>
                      <option value="broadcast">{c.guideBroadcast}</option>
                      <option value="vertical-9-16">{c.guideVertical}</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolToggle checked={burnGuides} onChange={setBurnGuides} label={c.burnGuides} />
                </div>
              </div>
            )}

            {/* Tab 3: Lower-Third Title Card */}
            {activeLayer === 'lowerThird' && (
              <div className="space-y-3">
                <ToolToggle
                  checked={ltEnabled}
                  onChange={setLtEnabled}
                  label={c.enableLowerThird}
                />
                <ToolField label={c.speakerName}>
                  <ToolInput value={ltName} onChange={(e) => setLtName(e.target.value)} />
                </ToolField>
                <ToolField label={c.speakerRole}>
                  <ToolInput value={ltRole} onChange={(e) => setLtRole(e.target.value)} />
                </ToolField>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <ToolToggle checked={ltRight} onChange={setLtRight} label={c.alignRight} />
                  <label className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-soft)]">
                    <span>{c.accentColor}</span>
                    <input
                      type="color"
                      value={ltAccent}
                      onChange={(e) => setLtAccent(e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Tab 4: Image / Logo Watermark */}
            {activeLayer === 'logo' && (
              <div className="space-y-3">
                <ToolToggle checked={logoEnabled} onChange={setLogoEnabled} label={c.enableLogo} />
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleLogoFile(file)
                    e.target.value = ''
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{logoName || c.uploadLogo}</span>
                  </ToolButton>
                  {logoImg && (
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setLogoImg(null)
                        setLogoName('')
                        setLogoEnabled(false)
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{c.clearLogo}</span>
                    </ToolButton>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <ToolField label={c.logoScale} hint={`${logoScalePct}%`}>
                    <input
                      type="range"
                      min={5}
                      max={40}
                      value={logoScalePct}
                      onChange={(e) => setLogoScalePct(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={c.opacity} hint={`${Math.round(logoOpacity * 100)}%`}>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={logoOpacity}
                      onChange={(e) => setLogoOpacity(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                </div>
                <ToolField label={c.position}>
                  <ToolSelect
                    size="sm"
                    value={logoPos}
                    onChange={(e) => setLogoPos(e.target.value as AnchorPosition)}
                  >
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="center">Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                  </ToolSelect>
                </ToolField>
              </div>
            )}
          </div>
        </div>
      </ToolPanel>

      <p className="px-1 text-center pt-mono text-[11px] text-[var(--pt-ink-muted)]">
        {c.exportNotice}
      </p>
    </div>
  )
}
