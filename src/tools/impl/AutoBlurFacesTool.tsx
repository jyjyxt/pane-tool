import {
  CheckSquare,
  Download,
  Eye,
  Loader2,
  MousePointerClick,
  PenTool,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  StatTile,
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
import { drawBlurredRegion } from '#/tools/image/canvasBlur'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

type FaceEffect = 'mosaic' | 'blur' | 'emoji' | 'eye-bar' | 'solid'
type MaskShape = 'ellipse' | 'rounded' | 'rect'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'
type InteractionMode = 'toggle' | 'draw'

interface FaceBox {
  id: string
  x: number
  y: number
  w: number
  h: number
  enabled: boolean
  emoji: string
  source: 'auto' | 'manual'
}

interface NativeFaceDetector {
  detect: (source: ImageBitmapSource) => Promise<
    Array<{
      boundingBox: DOMRectReadOnly
    }>
  >
}

const EMOJI_PRESETS = [
  '😎',
  '😊',
  '🐱',
  '🐶',
  '🦊',
  '🐼',
  '🤖',
  '👽',
  '⭐',
  '🌸',
  '🎭',
  '🙈',
  '🫥',
  '🕶️',
  '🐻',
  '🦄',
]

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    demoBtn: string
    detectBtn: string
    detecting: string
    controlsEyebrow: string
    controlsTitle: string
    effectLabel: string
    effectMosaic: string
    effectBlur: string
    effectEmoji: string
    effectEyeBar: string
    effectSolid: string
    shapeLabel: string
    shapeEllipse: string
    shapeRounded: string
    shapeRect: string
    intensityLabel: string
    expandLabel: string
    solidColorLabel: string
    emojiLabel: string
    cycleEmojiToggle: string
    previewEyebrow: string
    previewTitle: string
    modeToggle: string
    modeDraw: string
    holdCompare: string
    showGuides: string
    enableAll: string
    disableAll: string
    clearAll: string
    canvasHintToggle: string
    canvasHintDraw: string
    listEyebrow: string
    listTitle: string
    noFacesYet: string
    faceLabel: (idx: number) => string
    manualLabel: string
    autoLabel: string
    formatLabel: string
    downloadBtn: string
    statDetected: string
    statCensored: string
    statEngine: string
    engineNative: string
    engineHeuristic: string
    enginePending: string
    loadError: string
    exportError: string
    noAutoFoundHint: string
  }
> = {
  en: {
    dropTitle: 'Drop, browse, or paste (⌘V / Ctrl+V) a group photo or portrait',
    dropSub: 'Auto-detects faces — mosaic, blur, eye-bar, or Emoji stickers',
    demoBtn: 'Try Demo Group Photo',
    detectBtn: 'Auto-Detect Faces',
    detecting: 'Scanning faces…',
    controlsEyebrow: 'Face Privacy',
    controlsTitle: 'Face Censor & Sticker Options',
    effectLabel: 'Censor Effect',
    effectMosaic: 'Pixel Mosaic',
    effectBlur: 'Gaussian Blur',
    effectEmoji: 'Emoji Sticker',
    effectEyeBar: 'Classic Eye Bar',
    effectSolid: 'Solid Mask',
    shapeLabel: 'Mask Shape',
    shapeEllipse: 'Oval / Ellipse',
    shapeRounded: 'Rounded Box',
    shapeRect: 'Square / Rect',
    intensityLabel: 'Blur / Mosaic Strength',
    expandLabel: 'Face Padding (%)',
    solidColorLabel: 'Mask Color',
    emojiLabel: 'Emoji Sticker',
    cycleEmojiToggle: 'Unique Emoji per Face',
    previewEyebrow: 'Interactive Stage',
    previewTitle: 'Click Any Face to Toggle or Drag to Add',
    modeToggle: 'Click to Toggle',
    modeDraw: 'Add Face Box',
    holdCompare: 'Hold to Compare',
    showGuides: 'Show Boxes',
    enableAll: 'Censor All',
    disableAll: 'Show All',
    clearAll: 'Clear Boxes',
    canvasHintToggle: 'Click any detected face outline to toggle censoring on or off individually',
    canvasHintDraw: 'Drag on the photo to manually add a face box (great for side profiles or hats)',
    listEyebrow: 'Detected Faces',
    listTitle: 'Per-Face Toggle & Sticker Selector',
    noFacesYet: 'Upload a photo and click "Auto-Detect Faces" or switch to "Add Face Box" to draw manually.',
    faceLabel: (idx) => `Face #${idx}`,
    manualLabel: 'Manual',
    autoLabel: 'Auto',
    formatLabel: 'Export Format',
    downloadBtn: 'Download Censored Photo',
    statDetected: 'Faces Found',
    statCensored: 'Censored',
    statEngine: 'Detector Engine',
    engineNative: 'Native FaceDetector',
    engineHeuristic: 'Vision Fallback',
    enginePending: 'Ready',
    loadError: 'Unable to load this photo.',
    exportError: 'Unable to export photo in the selected format. Please try JPEG or PNG.',
    noAutoFoundHint: 'No frontal face auto-detected — switch to "Add Face Box" to drag boxes over any face.',
  },
  'zh-CN': {
    dropTitle: '拖入、选择或粘贴（⌘V / Ctrl+V）合照、街拍或人像照片',
    dropSub: '自动检测人脸并一键马赛克、模糊、黑条遮眼或 Emoji 贴纸遮脸',
    demoBtn: '生成测试合照体验',
    detectBtn: '自动检测人脸',
    detecting: '正在识别人脸…',
    controlsEyebrow: '人脸隐私保护',
    controlsTitle: '遮脸样式与参数设置',
    effectLabel: '遮挡效果',
    effectMosaic: '像素马赛克',
    effectBlur: '高斯模糊',
    effectEmoji: 'Emoji 贴纸遮脸',
    effectEyeBar: '经典眼部黑条',
    effectSolid: '纯色遮罩',
    shapeLabel: '遮罩形状',
    shapeEllipse: '椭圆（贴合脸型）',
    shapeRounded: '圆角矩形',
    shapeRect: '直角矩形',
    intensityLabel: '马赛克 / 模糊强度',
    expandLabel: '脸部外扩比例 (%)',
    solidColorLabel: '遮罩颜色',
    emojiLabel: '选择 Emoji 贴纸',
    cycleEmojiToggle: '每张脸自动分配不同 Emoji',
    previewEyebrow: '交互预览',
    previewTitle: '点击任意人脸框可单独保留或遮挡',
    modeToggle: '点选人脸开关',
    modeDraw: '手动补框',
    holdCompare: '按住对比原图',
    showGuides: '显示人脸框',
    enableAll: '全部遮挡',
    disableAll: '全部取消',
    clearAll: '清空全部框',
    canvasHintToggle: '直接点击照片上的人脸框，即可单独决定哪张脸要打码、哪张脸保留',
    canvasHintDraw: '在照片上按住拖拽，可为侧脸、戴帽或漏检人物手动补框',
    listEyebrow: '人脸清单',
    listTitle: '单人开关与贴纸微调',
    noFacesYet: '点击「自动检测人脸」一键识别，或切到「手动补框」自由框选。',
    faceLabel: (idx) => `人脸 #${idx}`,
    manualLabel: '手动',
    autoLabel: '自动',
    formatLabel: '导出格式',
    downloadBtn: '导出打码照片',
    statDetected: '检测到人脸',
    statCensored: '已遮挡',
    statEngine: '检测引擎',
    engineNative: '原生 FaceDetector',
    engineHeuristic: '视觉特征检测',
    enginePending: '待检测',
    loadError: '无法读取该照片。',
    exportError: '当前浏览器不支持导出所选格式，请改选 JPEG 或 PNG。',
    noAutoFoundHint: '未自动检出正脸，可切换「手动补框」直接拖拽框选任意人脸。',
  },
  ja: {
    dropTitle: '集合写真や人物画像をドロップ／選択／貼り付け (⌘V / Ctrl+V)',
    dropSub: '顔を自動検出し、モザイク・ぼかし・目線バー・絵文字スタンプで一括保護',
    demoBtn: 'デモ集合写真で試す',
    detectBtn: '顔を自動検出',
    detecting: '顔をスキャン中…',
    controlsEyebrow: '顔隠しスタジオ',
    controlsTitle: '顔モザイク＆スタンプ設定',
    effectLabel: '隠しスタイル',
    effectMosaic: 'ピクセルモザイク',
    effectBlur: 'ガウスぼかし',
    effectEmoji: '絵文字スタンプ',
    effectEyeBar: '目線黒バー',
    effectSolid: '塗りつぶし',
    shapeLabel: 'マスク形状',
    shapeEllipse: '楕円（顔にフィット）',
    shapeRounded: '角丸四角',
    shapeRect: '長方形',
    intensityLabel: 'ぼかし／モザイク強度',
    expandLabel: '領域の拡張 (%)',
    solidColorLabel: 'マスク色',
    emojiLabel: '絵文字スタンプ',
    cycleEmojiToggle: '顔ごとに別々の絵文字を割当',
    previewEyebrow: 'インタラクティブプレビュー',
    previewTitle: '各顔枠をクリックして個別に ON / OFF',
    modeToggle: 'クリックで切替',
    modeDraw: '顔枠を手動追加',
    holdCompare: '長押しで元写真比較',
    showGuides: '検出枠を表示',
    enableAll: '全員隠す',
    disableAll: 'すべて解除',
    clearAll: '枠を全消去',
    canvasHintToggle: '写真上の顔枠をクリックすると、特定の人物だけ顔隠しを外したり適用できます',
    canvasHintDraw: '横顔や帽子着用など未検出の顔はドラッグして手動枠を追加できます',
    listEyebrow: '検出された顔',
    listTitle: '人物ごとの個別切替＆スタンプ',
    noFacesYet: '「顔を自動検出」を押すか、「顔枠を手動追加」で領域をドラッグしてください。',
    faceLabel: (idx) => `顔 #${idx}`,
    manualLabel: '手動',
    autoLabel: '自動',
    formatLabel: '書き出し形式',
    downloadBtn: '加工済み写真を保存',
    statDetected: '検出人数',
    statCensored: '顔隠し適用',
    statEngine: '検出エンジン',
    engineNative: 'ネイティブ FaceDetector',
    engineHeuristic: '視覚フォールバック',
    enginePending: '待機中',
    loadError: '写真を読み込めませんでした。',
    exportError: '選択した形式での書き出しに失敗しました。JPEG または PNG をお試しください。',
    noAutoFoundHint: '正面顔が自動検出されませんでした。「顔枠を手動追加」で直接ドラッグ指定できます。',
  },
}

/**
 * Pure local browser fallback face detector (used when native FaceDetector API is unavailable):
 * Downsamples image, extracts YCbCr skin-color regions, groups connected components,
 * filters by face-like aspect ratio & size, and verifies upper-half eye contrast / internal structure.
 */
function detectFacesHeuristic(
  img: HTMLImageElement,
  origW: number,
  origH: number,
): Array<{ x: number; y: number; w: number; h: number }> {
  if (origW <= 0 || origH <= 0) return []
  const maxDim = 260
  const scale = Math.min(1, maxDim / Math.max(origW, origH))
  const w = Math.max(32, Math.round(origW * scale))
  const h = Math.max(32, Math.round(origH * scale))
  const scaleX = w / origW
  const scaleY = h / origH

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)

  // 1. Skin probability mask in YCbCr (broad skin-tone gamut across ethnicities)
  const skin = new Uint8Array(w * h)
  const luma = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    const y = 0.299 * r + 0.587 * g + 0.114 * b
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
    luma[i] = y
    if (
      y > 42 &&
      y < 245 &&
      cb >= 76 &&
      cb <= 128 &&
      cr >= 132 &&
      cr <= 176 &&
      r > b
    ) {
      skin[i] = 1
    }
  }

  // 2. Simple 3x3 morphological close/open pass to connect eyes/mouth gaps inside faces
  const dilate = new Uint8Array(w * h)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let count = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          count += skin[(y + dy) * w + (x + dx)]
        }
      }
      if (count >= 4) dilate[y * w + x] = 1
    }
  }

  // 3. Connected-component labeling (BFS)
  const visited = new Uint8Array(w * h)
  const candidates: Array<{ x: number; y: number; w: number; h: number; score: number }> = []
  const queue = new Int32Array(w * h)
  const minArea = Math.max(90, Math.round(w * h * 0.0045))

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const startIdx = y * w + x
      if (!dilate[startIdx] || visited[startIdx]) continue
      let head = 0
      let tail = 0
      queue[tail++] = startIdx
      visited[startIdx] = 1

      let minX = x
      let maxX = x
      let minY = y
      let maxY = y
      let area = 0

      while (head < tail) {
        const idx = queue[head++]
        const cx = idx % w
        const cy = (idx - cx) / w
        area++
        if (cx < minX) minX = cx
        if (cx > maxX) maxX = cx
        if (cy < minY) minY = cy
        if (cy > maxY) maxY = cy

        const neighbors = [
          cx > 0 ? idx - 1 : -1,
          cx < w - 1 ? idx + 1 : -1,
          cy > 0 ? idx - w : -1,
          cy < h - 1 ? idx + w : -1,
        ]
        for (const n of neighbors) {
          if (n >= 0 && dilate[n] && !visited[n]) {
            visited[n] = 1
            queue[tail++] = n
          }
        }
      }

      if (area < minArea) continue
      const bw = maxX - minX + 1
      const bh = maxY - minY + 1
      const realBw = bw / scaleX
      const realBh = bh / scaleY
      const aspect = realBh / realBw
      const fillRatio = area / (bw * bh)

      // Typical head/face proportions (allow slightly elongated head+neck, crop upper head)
      if (bw < 14 || bh < 16) continue
      if (aspect < 0.65 || aspect > 2.35) continue
      if (fillRatio < 0.36) continue

      // If blob includes neck/chest (tall aspect > 1.45), focus box on upper head portion
      const headH = aspect > 1.45 ? Math.min(bh, Math.round(realBw * 1.25 * scaleY)) : bh

      // Verify internal luminance variance (faces have darker eye/brow features vs flat beige wall)
      let sum = 0
      let sumSq = 0
      let cnt = 0
      for (let py = minY + Math.floor(headH * 0.2); py < minY + Math.floor(headH * 0.65); py++) {
        for (let px = minX + Math.floor(bw * 0.15); px < minX + Math.floor(bw * 0.85); px++) {
          if (py >= 0 && py < h && px >= 0 && px < w) {
            const v = luma[py * w + px]
            sum += v
            sumSq += v * v
            cnt++
          }
        }
      }
      if (cnt === 0) continue
      const mean = sum / cnt
      const stdDev = Math.sqrt(Math.max(0, sumSq / cnt - mean * mean))
      if (stdDev < 10) continue

      const mappedX = Math.max(0, Math.min(origW, Math.round(minX / scaleX)))
      const mappedY = Math.max(0, Math.min(origH, Math.round(minY / scaleY)))
      const mappedW = Math.max(1, Math.min(origW - mappedX, Math.round(bw / scaleX)))
      const mappedH = Math.max(1, Math.min(origH - mappedY, Math.round(headH / scaleY)))

      candidates.push({
        x: mappedX,
        y: mappedY,
        w: mappedW,
        h: mappedH,
        score: area * stdDev,
      })
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ x, y, w: rw, h: rh }) => ({ x, y, w: rw, h: rh }))
}

async function generateDemoGroupPhotoFile(): Promise<File> {
  const w = 1000
  const h = 620
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Cool park/studio background (non-skin colors so heuristic + native detectors pop cleanly)
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#0EA5E9')
  bg.addColorStop(0.55, '#38BDF8')
  bg.addColorStop(0.56, '#15803D')
  bg.addColorStop(1, '#166534')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  const people = [
    { cx: 230, cy: 255, r: 66, skin: '#E7B692', hair: '#1E293B', shirt: '#3B82F6' },
    { cx: 500, cy: 235, r: 74, skin: '#C68B63', hair: '#292524', shirt: '#7C3AED' },
    { cx: 770, cy: 262, r: 64, skin: '#F1C7A8', hair: '#451A03', shirt: '#0F766E' },
  ]

  for (const p of people) {
    // Shoulders / torso
    ctx.fillStyle = p.shirt
    ctx.beginPath()
    ctx.ellipse(p.cx, p.cy + p.r * 2.5, p.r * 1.65, p.r * 1.75, 0, Math.PI, Math.PI * 2)
    ctx.fill()

    // Hair back
    ctx.fillStyle = p.hair
    ctx.beginPath()
    ctx.ellipse(p.cx, p.cy - p.r * 0.12, p.r * 1.06, p.r * 1.15, 0, 0, Math.PI * 2)
    ctx.fill()

    // Face oval
    ctx.fillStyle = p.skin
    ctx.beginPath()
    ctx.ellipse(p.cx, p.cy, p.r * 0.88, p.r * 1.05, 0, 0, Math.PI * 2)
    ctx.fill()

    // Hair bang
    ctx.fillStyle = p.hair
    ctx.beginPath()
    ctx.arc(p.cx, p.cy - p.r * 0.35, p.r * 0.88, Math.PI * 1.08, Math.PI * 1.92)
    ctx.fill()

    // Eyebrows + Eyes
    ctx.fillStyle = '#1E1B18'
    ctx.fillRect(p.cx - p.r * 0.44, p.cy - p.r * 0.25, p.r * 0.26, p.r * 0.07)
    ctx.fillRect(p.cx + p.r * 0.18, p.cy - p.r * 0.25, p.r * 0.26, p.r * 0.07)

    ctx.beginPath()
    ctx.arc(p.cx - p.r * 0.31, p.cy - p.r * 0.06, p.r * 0.09, 0, Math.PI * 2)
    ctx.arc(p.cx + p.r * 0.31, p.cy - p.r * 0.06, p.r * 0.09, 0, Math.PI * 2)
    ctx.fill()

    // Nose & Smile
    ctx.strokeStyle = 'rgba(80, 42, 24, 0.55)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(p.cx, p.cy - p.r * 0.02)
    ctx.lineTo(p.cx - p.r * 0.05, p.cy + p.r * 0.24)
    ctx.lineTo(p.cx + p.r * 0.06, p.cy + p.r * 0.24)
    ctx.stroke()

    ctx.strokeStyle = '#7F1D1D'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(p.cx, p.cy + p.r * 0.34, p.r * 0.26, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
  }

  const blob = await canvasToBlob(canvas, 'image/png', 0.95)
  return new File([blob], 'demo-group-photo.png', { type: 'image/png' })
}

export function AutoBlurFacesTool() {
  const t = useLocalizedCopy(COPY)

  const [image, setImage] = useState<LoadedImage | null>(null)
  const [faces, setFaces] = useState<FaceBox[]>([])
  const [effect, setEffect] = useState<FaceEffect>('mosaic')
  const [shape, setShape] = useState<MaskShape>('ellipse')
  const [intensity, setIntensity] = useState<number>(18)
  const [expandPct, setExpandPct] = useState<number>(12)
  const [solidColor, setSolidColor] = useState<string>('#111827')
  const [activeEmoji, setActiveEmoji] = useState<string>('😎')
  const [cycleEmoji, setCycleEmoji] = useState<boolean>(true)
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('toggle')
  const [showGuides, setShowGuides] = useState<boolean>(true)
  const [comparing, setComparing] = useState<boolean>(false)
  const [format, setFormat] = useState<ExportFormat>('image/jpeg')
  const [webpSupported, setWebpSupported] = useState<boolean>(true)

  const [busy, setBusy] = useState<boolean>(false)
  const [loadingDemo, setLoadingDemo] = useState<boolean>(false)
  const [engineUsed, setEngineUsed] = useState<'native' | 'heuristic' | null>(null)
  const [infoNotice, setInfoNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawStartRef = useRef<{ x: number; y: number } | null>(null)
  const detectionGenerationRef = useRef<number>(0)

  useEffect(() => {
    void detectWebpSupport().then((supported) => {
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/jpeg' : prev))
      }
    })
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const runFaceDetection = useCallback(
    async (loaded: LoadedImage, expectedGen?: number) => {
      const gen = expectedGen ?? ++detectionGenerationRef.current
      setBusy(true)
      setInfoNotice(null)
      let found: Array<{ x: number; y: number; w: number; h: number }> = []
      let used: 'native' | 'heuristic' = 'heuristic'

      if (typeof window !== 'undefined' && 'FaceDetector' in window) {
        try {
          const DetectorCtor = (
            window as unknown as {
              FaceDetector: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector
            }
          ).FaceDetector
          const detector = new DetectorCtor({ fastMode: false, maxDetectedFaces: 24 })
          const raw = await detector.detect(loaded.element)
          if (detectionGenerationRef.current !== gen) return
          if (raw.length > 0) {
            used = 'native'
            found = raw.map((f) => ({
              x: f.boundingBox.x,
              y: f.boundingBox.y,
              w: f.boundingBox.width,
              h: f.boundingBox.height,
            }))
          }
        } catch {
          // fallback below
        }
      }

      if (detectionGenerationRef.current !== gen) return

      if (found.length === 0) {
        used = 'heuristic'
        found = detectFacesHeuristic(loaded.element, loaded.width, loaded.height)
      }

      if (detectionGenerationRef.current !== gen) return

      setEngineUsed(used)
      if (found.length === 0) {
        setInfoNotice(t.noAutoFoundHint)
      }

      setFaces((prev) => {
        const manual = prev.filter((f) => f.source === 'manual')
        const autoMapped: FaceBox[] = found.map((b, idx) => ({
          id: `face-${Date.now()}-${idx}`,
          x: b.x,
          y: b.y,
          w: b.w,
          h: b.h,
          enabled: true,
          emoji: EMOJI_PRESETS[idx % EMOJI_PRESETS.length],
          source: 'auto',
        }))
        return [...manual, ...autoMapped]
      })
      setBusy(false)
    },
    [t.noAutoFoundHint],
  )

  const loadFiles = useCallback(
    async (files: File[]) => {
      const gen = ++detectionGenerationRef.current
      try {
        setError(null)
        setInfoNotice(null)
        setComparing(false)
        const loaded = await loadImageFromFile(files[0])
        if (detectionGenerationRef.current !== gen) {
          revokeLoadedImage(loaded)
          return
        }
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setFaces([])
        await runFaceDetection(loaded, gen)
      } catch {
        if (detectionGenerationRef.current === gen) {
          setError(t.loadError)
          setBusy(false)
        }
      }
    },
    [runFaceDetection, t.loadError],
  )

  const handleLoadDemo = async () => {
    if (loadingDemo) return
    setLoadingDemo(true)
    try {
      const file = await generateDemoGroupPhotoFile()
      await loadFiles([file])
    } finally {
      setLoadingDemo(false)
    }
  }

  const getExpandedRect = useCallback(
    (box: FaceBox, imgW: number, imgH: number) => {
      const dx = (box.w * expandPct) / 100
      const dy = (box.h * expandPct) / 100
      const x0 = Math.max(0, box.x - dx)
      const y0 = Math.max(0, box.y - dy)
      const x1 = Math.min(imgW, box.x + box.w + dx)
      const y1 = Math.min(imgH, box.y + box.h + dy)
      return {
        x: x0,
        y: y0,
        w: Math.max(0, x1 - x0),
        h: Math.max(0, y1 - y0),
      }
    },
    [expandPct],
  )

  const renderToCanvas = useCallback(
    (ctx: CanvasRenderingContext2D, includeGuides: boolean) => {
      if (!image) return
      const w = image.width
      const h = image.height
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(image.element, 0, 0, w, h)

      const showOriginal = includeGuides && comparing
      if (!showOriginal) {
        const srcCanvas = document.createElement('canvas')
        srcCanvas.width = w
        srcCanvas.height = h
        const srcCtx = srcCanvas.getContext('2d')!
        srcCtx.drawImage(image.element, 0, 0, w, h)

        faces.forEach((face, idx) => {
          if (!face.enabled) return
          const r = getExpandedRect(face, w, h)
          if (r.w <= 2 || r.h <= 2) return

          const clipShape = () => {
            ctx.beginPath()
            if (shape === 'ellipse') {
              ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2)
            } else if (shape === 'rounded') {
              ctx.roundRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) * 0.22)
            } else {
              ctx.rect(r.x, r.y, r.w, r.h)
            }
          }

          if (effect === 'mosaic') {
            const block = Math.max(4, intensity)
            const sw = Math.max(1, Math.ceil(r.w / block))
            const sh = Math.max(1, Math.ceil(r.h / block))
            const tiny = document.createElement('canvas')
            tiny.width = sw
            tiny.height = sh
            const tCtx = tiny.getContext('2d')!
            tCtx.imageSmoothingEnabled = true
            tCtx.drawImage(srcCanvas, r.x, r.y, r.w, r.h, 0, 0, sw, sh)
            ctx.save()
            clipShape()
            ctx.clip()
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(tiny, 0, 0, sw, sh, r.x, r.y, r.w, r.h)
            ctx.restore()
          } else if (effect === 'blur') {
            drawBlurredRegion(ctx, srcCanvas, w, h, r, Math.max(4, intensity), clipShape)
          } else if (effect === 'solid') {
            ctx.save()
            clipShape()
            ctx.fillStyle = solidColor
            ctx.fill()
            ctx.restore()
          } else if (effect === 'eye-bar') {
            const barH = Math.max(12, r.h * 0.28)
            const barY = r.y + r.h * 0.26
            ctx.save()
            ctx.fillStyle = solidColor
            ctx.beginPath()
            ctx.roundRect(r.x - r.w * 0.04, barY, r.w * 1.08, barH, 4)
            ctx.fill()
            ctx.restore()
          } else if (effect === 'emoji') {
            const chosen = cycleEmoji ? face.emoji || EMOJI_PRESETS[idx % EMOJI_PRESETS.length] : activeEmoji
            const size = Math.max(r.w, r.h) * 1.05
            ctx.save()
            ctx.font = `${Math.round(size)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(chosen, r.x + r.w / 2, r.y + r.h / 2 + size * 0.05)
            ctx.restore()
          }
        })
      }

      if (includeGuides && showGuides && !showOriginal) {
        faces.forEach((face, idx) => {
          const r = getExpandedRect(face, w, h)
          ctx.save()
          ctx.lineWidth = Math.max(2, Math.min(w, h) / 360)
          ctx.strokeStyle = face.enabled ? 'rgba(16, 185, 129, 0.92)' : 'rgba(148, 163, 184, 0.85)'
          ctx.setLineDash(face.enabled ? [] : [6, 4])
          ctx.strokeRect(r.x, r.y, r.w, r.h)

          // Small numeric badge at top-left
          const badgeSize = Math.max(18, Math.round(Math.min(w, h) * 0.032))
          ctx.fillStyle = face.enabled ? '#10B981' : '#64748B'
          ctx.fillRect(r.x, Math.max(0, r.y - badgeSize), badgeSize * 1.35, badgeSize)
          ctx.fillStyle = '#FFFFFF'
          ctx.font = `bold ${Math.round(badgeSize * 0.65)}px ui-monospace, monospace`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(`#${idx + 1}`, r.x + badgeSize * 0.68, Math.max(0, r.y - badgeSize) + badgeSize / 2)
          ctx.restore()
        })

        if (draftRect) {
          ctx.save()
          ctx.strokeStyle = '#F59E0B'
          ctx.fillStyle = 'rgba(245, 158, 11, 0.18)'
          ctx.lineWidth = 2
          ctx.fillRect(draftRect.x, draftRect.y, draftRect.w, draftRect.h)
          ctx.strokeRect(draftRect.x, draftRect.y, draftRect.w, draftRect.h)
          ctx.restore()
        }
      }
    },
    [
      image,
      comparing,
      faces,
      getExpandedRect,
      shape,
      effect,
      intensity,
      solidColor,
      cycleEmoji,
      activeEmoji,
      showGuides,
      draftRect,
    ],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    renderToCanvas(ctx, true)
  }, [image, renderToCanvas])

  const getCanvasCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !image) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return {
      x: Math.min(image.width, Math.max(0, ((e.clientX - rect.left) * image.width) / rect.width)),
      y: Math.min(image.height, Math.max(0, ((e.clientY - rect.top) * image.height) / rect.height)),
    }
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!image) return
    const pt = getCanvasCoords(e)
    if (!pt) return

    if (interactionMode === 'toggle') {
      for (let i = faces.length - 1; i >= 0; i--) {
        const r = getExpandedRect(faces[i], image.width, image.height)
        if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
          const targetId = faces[i].id
          setFaces((prev) =>
            prev.map((f) => (f.id === targetId ? { ...f, enabled: !f.enabled } : f)),
          )
          return
        }
      }
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    drawStartRef.current = pt
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 })
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (interactionMode !== 'draw' || !drawStartRef.current) return
    const pt = getCanvasCoords(e)
    if (!pt) return
    const s = drawStartRef.current
    setDraftRect({
      x: Math.min(s.x, pt.x),
      y: Math.min(s.y, pt.y),
      w: Math.abs(pt.x - s.x),
      h: Math.abs(pt.y - s.y),
    })
  }

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (interactionMode !== 'draw' || !drawStartRef.current) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    drawStartRef.current = null
    if (draftRect && draftRect.w >= 12 && draftRect.h >= 12) {
      setFaces((prev) => [
        ...prev,
        {
          id: `manual-${Date.now()}`,
          x: Math.round(draftRect.x),
          y: Math.round(draftRect.y),
          w: Math.round(draftRect.w),
          h: Math.round(draftRect.h),
          enabled: true,
          emoji: EMOJI_PRESETS[prev.length % EMOJI_PRESETS.length],
          source: 'manual',
        },
      ])
      setInfoNotice(null)
    }
    setDraftRect(null)
  }

  const handleExport = async () => {
    if (!image) return
    setError(null)
    try {
      const outCanvas = document.createElement('canvas')
      outCanvas.width = image.width
      outCanvas.height = image.height
      const ctx = outCanvas.getContext('2d')
      if (!ctx) return
      renderToCanvas(ctx, false)
      const blob = await canvasToBlob(outCanvas, format, 0.94)
      const ext = FORMAT_META[format].ext
      const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
      downloadBlob(blob, `${baseName}-faces-blurred.${ext}`)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.exportError)
    }
  }

  const stage = useImageStageInput({
    onFiles: loadFiles,
    hasImage: Boolean(image),
  })

  const censoredCount = faces.filter((f) => f.enabled).length

  const effectOptions: Array<{ id: FaceEffect; label: string }> = [
    { id: 'mosaic', label: t.effectMosaic },
    { id: 'blur', label: t.effectBlur },
    { id: 'emoji', label: t.effectEmoji },
    { id: 'eye-bar', label: t.effectEyeBar },
    { id: 'solid', label: t.effectSolid },
  ]

  const shapeOptions: Array<{ id: MaskShape; label: string }> = [
    { id: 'ellipse', label: t.shapeEllipse },
    { id: 'rounded', label: t.shapeRounded },
    { id: 'rect', label: t.shapeRect },
  ]

  const maskRadiusClass =
    shape === 'ellipse' ? 'rounded-full' : shape === 'rounded' ? 'rounded-lg' : 'rounded-none'

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <ScanFace className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Face Privacy Landing Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Live Face Censor Group Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <ScanFace className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {t.controlsEyebrow}
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  <ShieldCheck className="h-3 w-3 text-emerald-500" />
                  EXIF OFF
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)]"
                style={{
                  borderRadius: 'var(--pt-radius-input)',
                  background:
                    'linear-gradient(180deg, #0ea5e9 0%, #38bdf8 56%, #15803d 56%, #166534 100%)',
                }}
              >
                <div className="flex items-end justify-center gap-6 pb-4">
                  {[
                    { skin: '#e7b692', shirt: '#3b82f6', emoji: EMOJI_PRESETS[0], size: 'h-12 w-10' },
                    { skin: '#c68b63', shirt: '#7c3aed', emoji: EMOJI_PRESETS[1], size: 'h-14 w-12' },
                    { skin: '#f1c7a8', shirt: '#0f766e', emoji: EMOJI_PRESETS[2], size: 'h-12 w-10' },
                  ].map((p, idx) => (
                    <div key={idx} className="relative flex flex-col items-center">
                      <div
                        className={cn(
                          'relative flex items-center justify-center rounded-full border-2 border-emerald-400/90 shadow-sm',
                          p.size,
                        )}
                        style={{ backgroundColor: p.skin }}
                      >
                        <span className="absolute -top-3.5 left-0 rounded-xs bg-emerald-500 px-1 pt-mono text-[8px] font-bold text-white">
                          #{idx + 1}
                        </span>
                        {effect === 'mosaic' && (
                          <span
                            className={cn('absolute inset-0.5', maskRadiusClass)}
                            style={{
                              backgroundImage:
                                'repeating-conic-gradient(#d4a373 0% 25%, #a98467 0% 50%)',
                              backgroundSize: '8px 8px',
                            }}
                          />
                        )}
                        {effect === 'blur' && (
                          <span
                            className={cn(
                              'absolute inset-0.5 bg-white/45 backdrop-blur-sm',
                              maskRadiusClass,
                            )}
                          />
                        )}
                        {effect === 'solid' && (
                          <span
                            className={cn('absolute inset-0.5', maskRadiusClass)}
                            style={{ backgroundColor: solidColor }}
                          />
                        )}
                        {effect === 'eye-bar' && (
                          <span
                            className="absolute inset-x-0.5 top-[34%] h-2.5 rounded-xs"
                            style={{ backgroundColor: solidColor }}
                          />
                        )}
                        {effect === 'emoji' && (
                          <span className="text-2xl leading-none">
                            {cycleEmoji ? p.emoji : activeEmoji}
                          </span>
                        )}
                      </div>
                      <div
                        className="-mt-1 h-7 w-14 rounded-t-full"
                        style={{ backgroundColor: p.shirt }}
                      />
                    </div>
                  ))}
                </div>

                <span className="absolute bottom-2.5 rounded-full bg-black/60 px-3 py-0.5 pt-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span className="truncate">{t.dropSub}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ScanFace className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {effect === 'emoji' ? `EMOJI ${activeEmoji}` : effect.toUpperCase()} ·{' '}
                {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Effect, Shape / Emoji & Export Format Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={t.effectLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {effectOptions.map((opt) => (
                    <ToolButton
                      key={opt.id}
                      size="sm"
                      variant={effect === opt.id ? 'primary' : 'secondary'}
                      onClick={() => setEffect(opt.id)}
                    >
                      {opt.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              {(effect === 'mosaic' || effect === 'blur' || effect === 'solid') && (
                <ToolField label={t.shapeLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {shapeOptions.map((opt) => (
                      <ToolButton
                        key={opt.id}
                        size="sm"
                        variant={shape === opt.id ? 'primary' : 'secondary'}
                        onClick={() => setShape(opt.id)}
                      >
                        {opt.label}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              )}

              {effect === 'emoji' && (
                <ToolField label={t.emojiLabel}>
                  <div className="grid grid-cols-8 gap-1">
                    {EMOJI_PRESETS.slice(0, 8).map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setActiveEmoji(em)
                          setCycleEmoji(false)
                        }}
                        className={cn(
                          'flex h-7 cursor-pointer items-center justify-center border text-sm transition-transform hover:scale-110',
                          !cycleEmoji && activeEmoji === em
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/15'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                        )}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </ToolField>
              )}

              {effect === 'eye-bar' && (
                <ToolField label={t.solidColorLabel}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={solidColor}
                      onChange={(e) => setSolidColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer border border-[var(--pt-border)]"
                    />
                    <ToolInput
                      size="sm"
                      value={solidColor}
                      onChange={(e) => setSolidColor(e.target.value)}
                      className="pt-mono flex-1"
                    />
                  </div>
                </ToolField>
              )}

              <ToolField label={t.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  formats={['image/jpeg', 'image/png', 'image/webp']}
                  webpSupported={webpSupported}
                  ariaLabel={t.formatLabel}
                />
              </ToolField>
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
              <ScanFace className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="flex flex-wrap gap-1.5">
              {effectOptions.map((opt) => (
                <ToolButton
                  key={opt.id}
                  size="sm"
                  variant={effect === opt.id ? 'primary' : 'secondary'}
                  onClick={() => setEffect(opt.id)}
                >
                  {opt.label}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingDemo}
              onClick={() => void handleLoadDemo()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{loadingDemo ? stage.stageCopy.generating : t.demoBtn}</span>
            </ToolButton>
          </div>

          {error && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Face Privacy Workspace */}
      {image && (
        <>
          <ImageDropzone
            onFiles={loadFiles}
            title={t.dropTitle}
            subtitle={t.dropSub}
            compact
            currentImage={image}
            onClear={() => {
              detectionGenerationRef.current += 1
              revokeLoadedImage(image)
              setImage(null)
              setFaces([])
              setEngineUsed(null)
              setInfoNotice(null)
              setBusy(false)
              setComparing(false)
            }}
          />

          {error && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label={t.statDetected} value={faces.length} />
            <StatTile label={t.statCensored} value={censoredCount} />
            <StatTile
              label={t.statEngine}
              value={
                engineUsed === 'native'
                  ? t.engineNative
                  : engineUsed === 'heuristic'
                    ? t.engineHeuristic
                    : t.enginePending
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[330px_1fr]">
            {/* Left Controls */}
            <div>
              <ToolPanel
                eyebrow={t.controlsEyebrow}
                title={t.controlsTitle}
                actions={
                  <ToolBadge tone="success">
                    <ShieldCheck className="h-3 w-3" />
                    EXIF OFF
                  </ToolBadge>
                }
              >
                <div className="space-y-4">
                  <ToolButton
                    variant="primary"
                    onClick={() => runFaceDetection(image)}
                    disabled={busy}
                    className="w-full"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ScanFace className="h-4 w-4" />
                    )}
                    <span>{busy ? t.detecting : t.detectBtn}</span>
                  </ToolButton>

                  {infoNotice && (
                    <p className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-2 text-xs text-[var(--pt-ink-soft)]">
                      {infoNotice}
                    </p>
                  )}

                  <ToolField label={t.effectLabel}>
                    <ToolSelect
                      size="sm"
                      value={effect}
                      onChange={(e) => setEffect(e.target.value as FaceEffect)}
                    >
                      <option value="mosaic">{t.effectMosaic}</option>
                      <option value="blur">{t.effectBlur}</option>
                      <option value="emoji">{t.effectEmoji}</option>
                      <option value="eye-bar">{t.effectEyeBar}</option>
                      <option value="solid">{t.effectSolid}</option>
                    </ToolSelect>
                  </ToolField>

                  {(effect === 'mosaic' || effect === 'blur' || effect === 'solid') && (
                    <ToolField label={t.shapeLabel}>
                      <ToolSelect
                        size="sm"
                        value={shape}
                        onChange={(e) => setShape(e.target.value as MaskShape)}
                      >
                        <option value="ellipse">{t.shapeEllipse}</option>
                        <option value="rounded">{t.shapeRounded}</option>
                        <option value="rect">{t.shapeRect}</option>
                      </ToolSelect>
                    </ToolField>
                  )}

                  {(effect === 'mosaic' || effect === 'blur') && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="pt-label">{t.intensityLabel}</span>
                        <span className="pt-mono font-semibold">{intensity}px</span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={40}
                        step={1}
                        value={intensity}
                        onChange={(e) => setIntensity(Number(e.target.value))}
                        className="w-full cursor-pointer accent-[var(--pt-accent)]"
                      />
                    </div>
                  )}

                  {(effect === 'solid' || effect === 'eye-bar') && (
                    <ToolField label={t.solidColorLabel}>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={solidColor}
                          onChange={(e) => setSolidColor(e.target.value)}
                          className="h-8 w-10 cursor-pointer border border-[var(--pt-border)]"
                        />
                        <ToolInput
                          size="sm"
                          value={solidColor}
                          onChange={(e) => setSolidColor(e.target.value)}
                          className="pt-mono flex-1"
                        />
                      </div>
                    </ToolField>
                  )}

                  {effect === 'emoji' && (
                    <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3">
                      <ToolToggle
                        checked={cycleEmoji}
                        onChange={setCycleEmoji}
                        label={t.cycleEmojiToggle}
                      />
                      <div className="space-y-1.5">
                        <span className="pt-label block">{t.emojiLabel}</span>
                        <div className="grid grid-cols-8 gap-1">
                          {EMOJI_PRESETS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => {
                                setActiveEmoji(em)
                                setCycleEmoji(false)
                              }}
                              className={cn(
                                'flex h-8 cursor-pointer items-center justify-center border text-base transition-transform hover:scale-110',
                                !cycleEmoji && activeEmoji === em
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/15'
                                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                              )}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="pt-label">{t.expandLabel}</span>
                      <span className="pt-mono font-semibold">
                        {expandPct >= 0 ? `+${expandPct}%` : `${expandPct}%`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={45}
                      step={1}
                      value={expandPct}
                      onChange={(e) => setExpandPct(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[var(--pt-accent)]"
                    />
                  </div>

                  {/* Export */}
                  <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
                    <ToolField label={t.formatLabel}>
                      <ImageFormatPicker
                        value={format}
                        onChange={setFormat}
                        formats={['image/jpeg', 'image/png', 'image/webp']}
                        webpSupported={webpSupported}
                        ariaLabel={t.formatLabel}
                      />
                    </ToolField>
                    <ToolButton
                      variant="primary"
                      onClick={handleExport}
                      className="w-full"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {t.downloadBtn} ({getImageFormatLabel(format)})
                      </span>
                    </ToolButton>
                  </div>
                </div>
              </ToolPanel>
            </div>

            {/* Right Interactive Canvas & Per-Face List */}
            <div className="space-y-4">
              <ToolPanel
                eyebrow={t.previewEyebrow}
                title={t.previewTitle}
                actions={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton
                      size="sm"
                      variant={interactionMode === 'toggle' ? 'primary' : 'secondary'}
                      onClick={() => setInteractionMode('toggle')}
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                      {t.modeToggle}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant={interactionMode === 'draw' ? 'primary' : 'secondary'}
                      onClick={() => setInteractionMode('draw')}
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      {t.modeDraw}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onPointerDown={() => setComparing(true)}
                      onPointerUp={() => setComparing(false)}
                      onPointerLeave={() => setComparing(false)}
                      onPointerCancel={() => setComparing(false)}
                      onBlur={() => setComparing(false)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t.holdCompare}
                    </ToolButton>
                  </div>
                }
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setFaces((prev) => prev.map((f) => ({ ...f, enabled: true })))}
                      disabled={faces.length === 0}
                    >
                      {t.enableAll}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setFaces((prev) => prev.map((f) => ({ ...f, enabled: false })))
                      }
                      disabled={faces.length === 0}
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t.disableAll}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setFaces([])}
                      disabled={faces.length === 0}
                    >
                      <Trash2 className="h-3 w-3" />
                      {t.clearAll}
                    </ToolButton>
                  </div>
                  <ToolToggle checked={showGuides} onChange={setShowGuides} label={t.showGuides} />
                </div>

                <CheckerboardStage>
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className={cn(
                      'mx-auto max-h-[60svh] w-auto max-w-full touch-none select-none',
                      interactionMode === 'draw' ? 'cursor-crosshair' : 'cursor-pointer',
                    )}
                  />
                </CheckerboardStage>

                <p className="mt-2 text-xs text-[var(--pt-ink-muted)]">
                  {interactionMode === 'toggle' ? t.canvasHintToggle : t.canvasHintDraw}
                </p>
              </ToolPanel>

              <ToolPanel eyebrow={t.listEyebrow} title={t.listTitle}>
                {faces.length === 0 ? (
                  <p className="text-xs text-[var(--pt-ink-muted)]">{t.noFacesYet}</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {faces.map((face, idx) => (
                      <div
                        key={face.id}
                        className={cn(
                          'flex items-center justify-between gap-2 border px-2.5 py-2 text-xs',
                          face.enabled
                            ? 'border-[var(--pt-success)] bg-[var(--pt-success)]/10'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setFaces((prev) =>
                              prev.map((f) =>
                                f.id === face.id ? { ...f, enabled: !f.enabled } : f,
                              ),
                            )
                          }
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                        >
                          {face.enabled ? (
                            <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                          ) : (
                            <Square className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                          )}
                          <span className="font-semibold text-[var(--pt-ink)]">
                            {t.faceLabel(idx + 1)}
                          </span>
                          <ToolBadge tone={face.source === 'auto' ? 'accent2' : 'neutral'}>
                            {face.source === 'auto' ? t.autoLabel : t.manualLabel}
                          </ToolBadge>
                        </button>

                        <div className="flex items-center gap-1.5">
                          {effect === 'emoji' && (
                            <button
                              type="button"
                              onClick={() => {
                                const wasUniform = !cycleEmoji
                                if (wasUniform) {
                                  setCycleEmoji(true)
                                }
                                setFaces((prev) =>
                                  prev.map((f) => {
                                    const baseEmoji = wasUniform ? activeEmoji : f.emoji
                                    if (f.id !== face.id) {
                                      return wasUniform ? { ...f, emoji: activeEmoji } : f
                                    }
                                    const curIdx = EMOJI_PRESETS.indexOf(baseEmoji)
                                    const nextIdx = (curIdx + 1) % EMOJI_PRESETS.length
                                    return { ...f, emoji: EMOJI_PRESETS[nextIdx] }
                                  }),
                                )
                              }}
                              className="inline-flex h-7 w-8 cursor-pointer items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-sm"
                              title={t.emojiLabel}
                            >
                              {cycleEmoji ? face.emoji : <Smile className="h-3.5 w-3.5" />}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setFaces((prev) => prev.filter((f) => f.id !== face.id))}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                            aria-label="Remove"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
