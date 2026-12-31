import {
  CheckSquare,
  Download,
  Eye,
  EyeOff,
  Loader2,
  MousePointerClick,
  PenTool,
  QrCode,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { drawBlurredRegion } from '#/tools/image/canvasBlur'
import type { LocaleId } from '#/i18n/types'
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

type OcrLang = 'chi_sim+eng' | 'eng' | 'jpn+eng' | 'chi_sim' | 'jpn'
type RedactStyle = 'hide-text' | 'mosaic' | 'blur' | 'solid' | 'marker'
type SensitiveCategory = 'phone' | 'email' | 'card' | 'id' | 'ip' | 'qr' | 'custom' | 'text' | 'manual'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'
type InteractionMode = 'toggle' | 'draw'

interface DetectedBox {
  id: string
  x: number
  y: number
  w: number
  h: number
  text: string
  category: SensitiveCategory
  redacted: boolean
  source: 'ocr-word' | 'ocr-line' | 'qr' | 'manual'
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<
    Array<{
      format: string
      rawValue: string
      boundingBox?: DOMRectReadOnly
      cornerPoints?: Array<{ x: number; y: number }>
    }>
  >
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    demoBtn: string
    scanBtn: string
    scanning: (stage: string, pct: number) => string
    controlsEyebrow: string
    controlsTitle: string
    langLabel: string
    langZhEng: string
    langEng: string
    langJaEng: string
    langZh: string
    langJa: string
    rulesLabel: string
    rulePhone: string
    ruleEmail: string
    ruleCard: string
    ruleId: string
    ruleIp: string
    ruleQr: string
    customWordsLabel: string
    customWordsPlaceholder: string
    styleLabel: string
    styleHideText: string
    styleMosaic: string
    styleBlur: string
    styleSolid: string
    styleMarker: string
    intensityLabel: string
    paddingLabel: string
    solidColorLabel: string
    watermarkToggle: string
    watermarkPlaceholder: string
    previewEyebrow: string
    previewTitle: string
    modeToggle: string
    modeDraw: string
    holdCompare: string
    showGuides: string
    redactSensitive: string
    redactAll: string
    uncheckAll: string
    clearManual: string
    canvasHintToggle: string
    canvasHintDraw: string
    listEyebrow: string
    listTitle: string
    noDetectionsYet: string
    formatLabel: string
    downloadBtn: string
    statDetected: string
    statRedacted: string
    statQrFound: string
    loadError: string
    scanError: string
    exportError: string
    categoryLabels: Record<SensitiveCategory, string>
  }
> = {
  en: {
    dropTitle: 'Drop, browse, or paste (⌘V / Ctrl+V) a screenshot, receipt, or document',
    dropSub: 'OCR + QR scanner auto-detects phones, emails, IDs, cards, IPs & codes',
    demoBtn: 'Try Demo Screenshot',
    scanBtn: 'Auto-Scan Sensitive Info',
    scanning: (stage, pct) => `${stage} (${pct}%)…`,
    controlsEyebrow: 'DAMA-Style Smart Redaction',
    controlsTitle: 'Auto Detection & Redaction Rules',
    langLabel: 'OCR Language',
    langZhEng: 'Chinese + English',
    langEng: 'English (Fastest)',
    langJaEng: 'Japanese + English',
    langZh: 'Simplified Chinese',
    langJa: 'Japanese',
    rulesLabel: 'Auto-Redact Categories',
    rulePhone: 'Phone',
    ruleEmail: 'Email',
    ruleCard: 'Bank / Card',
    ruleId: 'ID / Order #',
    ruleIp: 'IP Address',
    ruleQr: 'QR / Barcode',
    customWordsLabel: 'Custom Blocklist Words (comma-separated)',
    customWordsPlaceholder: 'e.g. Alex Rivera, Acme Corp, Project X',
    styleLabel: 'Redaction Style',
    styleHideText: 'Hide Text (Seamless BG)',
    styleMosaic: 'Pixel Mosaic',
    styleBlur: 'Gaussian Blur',
    styleSolid: 'Solid Block',
    styleMarker: 'Marker Stroke',
    intensityLabel: 'Blur / Mosaic Strength',
    paddingLabel: 'Box Margin (px)',
    solidColorLabel: 'Mask Color',
    watermarkToggle: 'Add Tiled Security Watermark',
    watermarkPlaceholder: 'CONFIDENTIAL · FOR VERIFICATION ONLY',
    previewEyebrow: 'Interactive Stage',
    previewTitle: 'Click Any Detected Box to Toggle Redaction',
    modeToggle: 'Click to Toggle',
    modeDraw: 'Draw Extra Box',
    holdCompare: 'Hold to Compare',
    showGuides: 'Show Guides',
    redactSensitive: 'Sensitive Only',
    redactAll: 'Redact All',
    uncheckAll: 'Uncheck All',
    clearManual: 'Clear Manual',
    canvasHintToggle: 'Click any text/QR outline on the image to toggle redaction on or off',
    canvasHintDraw: 'Drag anywhere on the image to add a custom redaction box (e.g. avatar)',
    listEyebrow: 'Detected Entities',
    listTitle: 'Scanned Text Blocks & QR Codes',
    noDetectionsYet: 'Click "Auto-Scan Sensitive Info" to run OCR & QR detection on this image.',
    formatLabel: 'Export Format',
    downloadBtn: 'Export Clean Image',
    statDetected: 'Detected Boxes',
    statRedacted: 'Redacted',
    statQrFound: 'QR / Barcodes',
    loadError: 'Unable to read this image file.',
    scanError: 'OCR engine could not initialize. Check network for first-time language pack caching.',
    exportError: 'Unable to export image in the selected format. Please try PNG or JPEG.',
    categoryLabels: {
      phone: 'Phone',
      email: 'Email',
      card: 'Card',
      id: 'ID / Order',
      ip: 'IP',
      qr: 'QR Code',
      custom: 'Custom',
      text: 'Text Line',
      manual: 'Manual Box',
    },
  },
  'zh-CN': {
    dropTitle: '拖入、选择或粘贴（⌘V / Ctrl+V）聊天截图、订单页或证件照片',
    dropSub: 'OCR + 二维码检测自动定位手机、邮箱、身份证、卡号、IP 与二维码',
    demoBtn: '生成演示截图体验',
    scanBtn: '智能扫描敏感信息',
    scanning: (stage, pct) => `${stage}（${pct}%）…`,
    controlsEyebrow: '类 DAMA 智能打码引擎',
    controlsTitle: '自动识别规则与打码样式',
    langLabel: 'OCR 识别语言',
    langZhEng: '中英混合（推荐）',
    langEng: '纯英文（最快）',
    langJaEng: '日英混合',
    langZh: '简体中文',
    langJa: '日语',
    rulesLabel: '自动勾选敏感类别',
    rulePhone: '手机号',
    ruleEmail: '邮箱',
    ruleCard: '银行卡/长数字',
    ruleId: '身份证/订单号',
    ruleIp: 'IP 地址',
    ruleQr: '二维码/条码',
    customWordsLabel: '自定义屏蔽关键词（逗号分隔）',
    customWordsPlaceholder: '例如：张三, 某某科技, 内部群名',
    styleLabel: '打码遮盖样式',
    styleHideText: '无痕隐藏文字（吸色覆盖）',
    styleMosaic: '像素马赛克',
    styleBlur: '高斯模糊',
    styleSolid: '纯色遮盖条',
    styleMarker: '马克笔涂黑',
    intensityLabel: '马赛克 / 模糊强度',
    paddingLabel: '遮挡外扩留白 (px)',
    solidColorLabel: '遮罩颜色',
    watermarkToggle: '叠加全屏防盗平铺水印',
    watermarkPlaceholder: '仅供本次业务核验 · 禁止二次传播',
    previewEyebrow: '交互画布',
    previewTitle: '轻点任意识别框即可开关打码',
    modeToggle: '点选文字框',
    modeDraw: '手动补画框',
    holdCompare: '按住对比原图',
    showGuides: '显示识别框线',
    redactSensitive: '仅打码敏感项',
    redactAll: '全部打码',
    uncheckAll: '全部取消',
    clearManual: '清除手动画框',
    canvasHintToggle: '直接点击图片上的文字框或二维码框，即可单条开启/取消打码',
    canvasHintDraw: '在图片任意区域（如头像、徽标）按住拖动，补充手动打码框',
    listEyebrow: '扫描清单',
    listTitle: '识别到的文字块与二维码',
    noDetectionsYet: '点击「智能扫描敏感信息」，自动识别文字行与二维码位置。',
    formatLabel: '导出格式',
    downloadBtn: '导出脱敏图片',
    statDetected: '识别区域',
    statRedacted: '已打码',
    statQrFound: '二维码',
    loadError: '无法读取该图片文件。',
    scanError: 'OCR 引擎初始化失败，请确认首次加载语言包时网络畅通。',
    exportError: '当前浏览器不支持导出所选格式，请改选 PNG 或 JPEG。',
    categoryLabels: {
      phone: '手机/电话',
      email: '邮箱',
      card: '卡号/长号',
      id: '证件/单号',
      ip: 'IP',
      qr: '二维码',
      custom: '自定义词',
      text: '普通文字',
      manual: '手动框选',
    },
  },
  ja: {
    dropTitle: 'スクショ・領収書・書類画像をドロップ／選択／貼り付け (⌘V / Ctrl+V)',
    dropSub: 'OCR＋QR 検出で電話番号・メール・ID・カード・IP・QR を自動検出し一括保護',
    demoBtn: 'デモスクショで試す',
    scanBtn: '機密情報を自動スキャン',
    scanning: (stage, pct) => `${stage} (${pct}%)…`,
    controlsEyebrow: 'スマート自動マスキング',
    controlsTitle: '自動検出ルール＆隠しスタイル',
    langLabel: 'OCR 言語',
    langZhEng: '中国語 + 英語',
    langEng: '英語（高速）',
    langJaEng: '日本語 + 英語（推奨）',
    langZh: '中国語簡体字',
    langJa: '日本語',
    rulesLabel: '自動マスク対象',
    rulePhone: '電話番号',
    ruleEmail: 'メール',
    ruleCard: 'カード/番号',
    ruleId: 'ID/伝票番号',
    ruleIp: 'IP アドレス',
    ruleQr: 'QR/バーコード',
    customWordsLabel: 'カスタム除外ワード（カンマ区切り）',
    customWordsPlaceholder: '例: 山田太郎, 株式会社テスト, 社外秘',
    styleLabel: 'マスキング方式',
    styleHideText: '背景色で文字を自然に隠す',
    styleMosaic: 'ピクセルモザイク',
    styleBlur: 'ガウスぼかし',
    styleSolid: '黒塗り／色ブロック',
    styleMarker: 'マーカー風塗りつぶし',
    intensityLabel: 'ぼかし／モザイク強度',
    paddingLabel: '余白パディング (px)',
    solidColorLabel: 'マスク色',
    watermarkToggle: '全画面タイル透かしを追加',
    watermarkPlaceholder: '社外秘・本人確認専用',
    previewEyebrow: 'インタラクティブプレビュー',
    previewTitle: '検出枠をクリックして個別に ON / OFF',
    modeToggle: '枠をクリック切替',
    modeDraw: '手動枠を追加',
    holdCompare: '長押しで元画像比較',
    showGuides: '枠線を表示',
    redactSensitive: '機密のみマスク',
    redactAll: 'すべてマスク',
    uncheckAll: 'すべて解除',
    clearManual: '手動枠を消去',
    canvasHintToggle: '画像上の文字枠や QR 枠をクリックすると個別にマスクを切り替えられます',
    canvasHintDraw: 'アイコンやロゴなど文字以外の領域をドラッグして追加マスクできます',
    listEyebrow: '検出一覧',
    listTitle: '認識されたテキストブロック＆QR',
    noDetectionsYet: '「機密情報を自動スキャン」を押すと OCR＆QR 検出を開始します。',
    formatLabel: '書き出し形式',
    downloadBtn: '保護済み画像を保存',
    statDetected: '検出領域',
    statRedacted: 'マスク適用',
    statQrFound: 'QR検出',
    loadError: '画像を読み込めませんでした。',
    scanError: 'OCR エンジンの初期化に失敗しました。初回言語データの通信環境をご確認ください。',
    exportError: '選択した形式での書き出しに失敗しました。PNG または JPEG をお試しください。',
    categoryLabels: {
      phone: '電話',
      email: 'メール',
      card: 'カード',
      id: 'ID/伝票',
      ip: 'IP',
      qr: 'QRコード',
      custom: '指定語',
      text: '通常行',
      manual: '手動枠',
    },
  },
}

const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{4}|1[3-9]\d[\s-]?\d{4}[\s-]?\d{4})/g
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const IP_RE = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/
const CARD_RE = /(?:\d[\s-]?){13,19}/g
const ID_ORDER_RE = /\b(?:\d{17}[\dXx]|\d{3}-\d{2}-\d{4}|(?:ORD|SF|YT|ZT|JD|TK|INV)[-#]?[A-Z0-9]{6,})\b/i

function classifyText(
  text: string,
  customTerms: string[],
): SensitiveCategory {
  const clean = text.trim()
  if (!clean) return 'text'
  const lower = clean.toLowerCase()
  for (const term of customTerms) {
    if (term && lower.includes(term.toLowerCase())) return 'custom'
  }
  if (EMAIL_RE.test(clean)) return 'email'
  if (IP_RE.test(clean)) return 'ip'
  if (ID_ORDER_RE.test(clean)) return 'id'
  for (const match of clean.matchAll(CARD_RE)) {
    const digitsOnly = match[0].replace(/\D/g, '')
    if (digitsOnly.length >= 13 && digitsOnly.length <= 19) return 'card'
  }
  for (const match of clean.matchAll(PHONE_RE)) {
    const digitsOnly = match[0].replace(/\D/g, '')
    if (digitsOnly.length >= 10 && digitsOnly.length <= 15) return 'phone'
  }
  return 'text'
}

/**
 * Samples pixels just outside the target box perimeter to estimate the clean background color
 * (similar to DAMA's "Hide Text" seamless solid-background erase).
 */
function sampleSurroundingColor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  imgW: number,
  imgH: number,
): string {
  const rx = Math.max(0, Math.floor(x) - 3)
  const ry = Math.max(0, Math.floor(y) - 3)
  const rw = Math.min(imgW - rx, Math.ceil(w) + 6)
  const rh = Math.min(imgH - ry, Math.ceil(h) + 6)
  if (rw <= 2 || rh <= 2) return '#FFFFFF'

  const data = ctx.getImageData(rx, ry, rw, rh).data
  const rVals: number[] = []
  const gVals: number[] = []
  const bVals: number[] = []

  const pushPx = (px: number, py: number) => {
    const idx = (py * rw + px) * 4
    rVals.push(data[idx])
    gVals.push(data[idx + 1])
    bVals.push(data[idx + 2])
  }

  const stepX = Math.max(1, Math.floor(rw / 16))
  const stepY = Math.max(1, Math.floor(rh / 8))
  for (let px = 0; px < rw; px += stepX) {
    pushPx(px, 0)
    pushPx(px, rh - 1)
  }
  for (let py = 0; py < rh; py += stepY) {
    pushPx(0, py)
    pushPx(rw - 1, py)
  }

  const median = (arr: number[]) => {
    if (arr.length === 0) return 255
    const sorted = [...arr].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
  }
  return `rgb(${median(rVals)}, ${median(gVals)}, ${median(bVals)})`
}

async function generateDemoScreenshotFile(): Promise<File> {
  const w = 1040
  const h = 680
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Clean app window backdrop
  ctx.fillStyle = '#F1F5F9'
  ctx.fillRect(0, 0, w, h)

  // Card surface
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.roundRect(48, 42, w - 96, h - 84, 18)
  ctx.fill()
  ctx.strokeStyle = '#CBD5E1'
  ctx.lineWidth = 2
  ctx.stroke()

  // Header strip
  ctx.fillStyle = '#0F172A'
  ctx.beginPath()
  ctx.roundRect(48, 42, w - 96, 76, [18, 18, 0, 0])
  ctx.fill()
  ctx.fillStyle = '#F8FAFC'
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif'
  ctx.fillText('Order Confirmation & Escalation Ticket', 84, 90)

  // Body text lines (crisp, high-contrast for instant OCR accuracy)
  const rows: Array<[string, string]> = [
    ['Customer Name:', 'Alex Rivera (Acme Corp)'],
    ['Order Ref:', 'ORD-88294015'],
    ['Mobile Phone:', '+1 415-890-4421'],
    ['Email Address:', 'alex.rivera@acme-demo.io'],
    ['Billing Card:', '4532 0151 1283 0366'],
    ['Client IP:', '203.0.113.45'],
    ['Shipping Note:', 'Leave package at front reception desk'],
  ]

  let y = 178
  for (const [label, value] of rows) {
    ctx.fillStyle = '#64748B'
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif'
    ctx.fillText(label, 84, y)

    ctx.fillStyle = '#0F172A'
    ctx.font = 'bold 23px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText(value, 290, y)

    ctx.strokeStyle = '#E2E8F0'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(84, y + 20)
    ctx.lineTo(740, y + 20)
    ctx.stroke()
    y += 64
  }

  // Real scannable QR code on the right side
  try {
    const QRCode = await import('qrcode')
    const qrCanvas = document.createElement('canvas')
    await QRCode.toCanvas(qrCanvas, 'https://panetool.com/tools/auto-redact-image', {
      width: 184,
      margin: 2,
    })
    ctx.drawImage(qrCanvas, 774, 162)
    ctx.fillStyle = '#475569'
    ctx.font = '15px system-ui, sans-serif'
    ctx.fillText('Pickup QR Code', 810, 372)
  } catch {
    // ignore if QR fails
  }

  const blob = await canvasToBlob(canvas, 'image/png', 0.95)
  return new File([blob], 'demo-order-screenshot.png', { type: 'image/png' })
}

export function AutoRedactImageTool() {
  const t = useLocalizedCopy(COPY)

  const [image, setImage] = useState<LoadedImage | null>(null)
  const [lang, setLang] = useState<OcrLang>('eng')
  const [style, setStyle] = useState<RedactStyle>('hide-text')
  const [intensity, setIntensity] = useState<number>(16)
  const [padding, setPadding] = useState<number>(4)
  const [solidColor, setSolidColor] = useState<string>('#111827')
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('toggle')
  const [showGuides, setShowGuides] = useState<boolean>(true)
  const [comparing, setComparing] = useState<boolean>(false)
  const [customWords, setCustomWords] = useState<string>('')
  const [addWatermark, setAddWatermark] = useState<boolean>(false)
  const [watermarkText, setWatermarkText] = useState<string>('')
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [webpSupported, setWebpSupported] = useState<boolean>(true)

  const [rules, setRules] = useState({
    phone: true,
    email: true,
    card: true,
    id: true,
    ip: true,
    qr: true,
  })

  const [boxes, setBoxes] = useState<DetectedBox[]>([])
  const [busy, setBusy] = useState<boolean>(false)
  const [loadingDemo, setLoadingDemo] = useState<boolean>(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawStartRef = useRef<{ x: number; y: number } | null>(null)
  const imageGenerationRef = useRef<number>(0)

  useEffect(() => {
    void detectWebpSupport().then((supported) => {
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const customTermList = useMemo(
    () =>
      customWords
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2),
    [customWords],
  )

  const isCategoryEnabled = useCallback(
    (cat: SensitiveCategory): boolean => {
      if (cat === 'custom' || cat === 'manual') return true
      if (cat === 'text') return false
      return rules[cat]
    },
    [rules],
  )

  // Re-evaluate auto-checked state when user edits rules or custom blocklist
  useEffect(() => {
    setBoxes((prev) => {
      if (prev.length === 0) return prev
      return prev.map((b) => {
        if (b.source === 'manual') return b
        if (b.source === 'qr') {
          return { ...b, redacted: rules.qr }
        }
        const nextCat = classifyText(b.text, customTermList)
        return {
          ...b,
          category: nextCat,
          redacted: isCategoryEnabled(nextCat),
        }
      })
    })
  }, [rules, customTermList, isCategoryEnabled])

  const loadFiles = useCallback(
    async (files: File[]) => {
      const gen = ++imageGenerationRef.current
      try {
        setError(null)
        setBusy(false)
        setStatus(null)
        setComparing(false)
        const loaded = await loadImageFromFile(files[0])
        if (imageGenerationRef.current !== gen) {
          revokeLoadedImage(loaded)
          return
        }
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setBoxes([])
      } catch {
        if (imageGenerationRef.current === gen) {
          setError(t.loadError)
        }
      }
    },
    [t.loadError],
  )

  const handleLoadDemo = async () => {
    if (loadingDemo) return
    setLoadingDemo(true)
    try {
      const file = await generateDemoScreenshotFile()
      await loadFiles([file])
    } finally {
      setLoadingDemo(false)
    }
  }

  const runAutoScan = async () => {
    if (!image) return
    const scanGen = imageGenerationRef.current
    setBusy(true)
    setError(null)
    setStatus(t.scanning('init', 5))

    const detected: DetectedBox[] = []
    let seq = 1

    try {
      // 1. Local QR / Barcode detection (BarcodeDetector + jsQR fallback)
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = image.width
      tempCanvas.height = image.height
      const tCtx = tempCanvas.getContext('2d')!
      tCtx.drawImage(image.element, 0, 0, image.width, image.height)

      let qrDetected = false
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const DetectorCtor = (
            window as unknown as {
              BarcodeDetector: new () => NativeBarcodeDetector
            }
          ).BarcodeDetector
          const detector = new DetectorCtor()
          const hits = await detector.detect(tempCanvas)
          if (imageGenerationRef.current !== scanGen) return
          for (const hit of hits) {
            let x = 0
            let y = 0
            let w = 0
            let h = 0
            if (hit.boundingBox) {
              x = hit.boundingBox.x
              y = hit.boundingBox.y
              w = hit.boundingBox.width
              h = hit.boundingBox.height
            } else if (hit.cornerPoints && hit.cornerPoints.length >= 3) {
              const xs = hit.cornerPoints.map((p) => p.x)
              const ys = hit.cornerPoints.map((p) => p.y)
              x = Math.min(...xs)
              y = Math.min(...ys)
              w = Math.max(...xs) - x
              h = Math.max(...ys) - y
            }
            if (w > 8 && h > 8) {
              qrDetected = true
              detected.push({
                id: `qr-${seq++}`,
                x,
                y,
                w,
                h,
                text: hit.rawValue || 'QR Code',
                category: 'qr',
                redacted: rules.qr,
                source: 'qr',
              })
            }
          }
        } catch {
          // fallback to jsQR
        }
      }

      if (!qrDetected) {
        try {
          const { default: jsQR } = await import('jsqr')
          if (imageGenerationRef.current !== scanGen) return
          const imgData = tCtx.getImageData(0, 0, image.width, image.height)
          const qr = jsQR(imgData.data, imgData.width, imgData.height)
          if (qr?.location) {
            const pts = [
              qr.location.topLeftCorner,
              qr.location.topRightCorner,
              qr.location.bottomLeftCorner,
              qr.location.bottomRightCorner,
            ]
            const minX = Math.min(...pts.map((p) => p.x))
            const minY = Math.min(...pts.map((p) => p.y))
            const maxX = Math.max(...pts.map((p) => p.x))
            const maxY = Math.max(...pts.map((p) => p.y))
            detected.push({
              id: `qr-${seq++}`,
              x: minX,
              y: minY,
              w: maxX - minX,
              h: maxY - minY,
              text: qr.data || 'QR Code',
              category: 'qr',
              redacted: rules.qr,
              source: 'qr',
            })
          }
        } catch {
          // ignore jsQR errors
        }
      }

      if (imageGenerationRef.current !== scanGen) return

      // 2. Local Tesseract.js OCR with full line & word bounding boxes
      const { createWorker } = await import('tesseract.js')
      if (imageGenerationRef.current !== scanGen) return
      const worker = await createWorker(lang, undefined, {
        logger: (m: { status: string; progress: number }) => {
          if (imageGenerationRef.current !== scanGen) return
          const pct = Math.round((m.progress ?? 0) * 100)
          setStatus(t.scanning(m.status || 'recognizing', pct))
        },
      })

      try {
        if (imageGenerationRef.current !== scanGen) return
        const res = await worker.recognize(tempCanvas, {}, { blocks: true, text: true })
        if (imageGenerationRef.current !== scanGen) return
        const blocks = res.data.blocks ?? []
        for (const block of blocks) {
          for (const para of block.paragraphs ?? []) {
            for (const line of para.lines ?? []) {
              const lineText = (line.text || '').trim()
              if (!lineText) continue
              const lineBox = line.bbox
              const lineW = lineBox.x1 - lineBox.x0
              const lineH = lineBox.y1 - lineBox.y0
              if (lineW < 6 || lineH < 6) continue

              // Check if individual words match specific sensitive tokens (tighter redaction!)
              const words = (line.words ?? []).filter((w) => (w.text || '').trim().length > 0)
              const sensitiveWords: Array<{
                x: number
                y: number
                w: number
                h: number
                text: string
                cat: SensitiveCategory
              }> = []

              for (const wd of words) {
                const wt = wd.text.trim()
                const cat = classifyText(wt, customTermList)
                if (cat !== 'text') {
                  sensitiveWords.push({
                    x: wd.bbox.x0,
                    y: wd.bbox.y0,
                    w: wd.bbox.x1 - wd.bbox.x0,
                    h: wd.bbox.y1 - wd.bbox.y0,
                    text: wt,
                    cat,
                  })
                }
              }

              // If a whole line contains a multi-word sensitive match (e.g. "4532 0151 1283 0366" or "+1 415-890-4421" or "Alex Rivera")
              const lineCat = classifyText(lineText, customTermList)
              if (sensitiveWords.length > 0 && lineCat === 'text') {
                for (const sw of sensitiveWords) {
                  detected.push({
                    id: `ocr-${seq++}`,
                    x: sw.x,
                    y: sw.y,
                    w: sw.w,
                    h: sw.h,
                    text: sw.text,
                    category: sw.cat,
                    redacted: isCategoryEnabled(sw.cat),
                    source: 'ocr-word',
                  })
                }
              } else {
                // If the line has a "Label: Value" split and value is sensitive, narrow to the right-side value words!
                let targetBox = {
                  x: lineBox.x0,
                  y: lineBox.y0,
                  w: lineW,
                  h: lineH,
                  text: lineText,
                }
                if (lineCat !== 'text' && words.length >= 2) {
                  const colonIdx = words.findIndex((w) => /[:：]$/.test(w.text.trim()))
                  if (colonIdx >= 0 && colonIdx < words.length - 1) {
                    const valueWords = words.slice(colonIdx + 1)
                    const valueText = valueWords.map((w) => w.text.trim()).join(' ')
                    if (classifyText(valueText, customTermList) === lineCat) {
                      const vx0 = Math.min(...valueWords.map((w) => w.bbox.x0))
                      const vy0 = Math.min(...valueWords.map((w) => w.bbox.y0))
                      const vx1 = Math.max(...valueWords.map((w) => w.bbox.x1))
                      const vy1 = Math.max(...valueWords.map((w) => w.bbox.y1))
                      targetBox = {
                        x: vx0,
                        y: vy0,
                        w: vx1 - vx0,
                        h: vy1 - vy0,
                        text: valueText,
                      }
                    }
                  }
                }
                detected.push({
                  id: `ocr-${seq++}`,
                  x: targetBox.x,
                  y: targetBox.y,
                  w: targetBox.w,
                  h: targetBox.h,
                  text: targetBox.text,
                  category: lineCat,
                  redacted: isCategoryEnabled(lineCat),
                  source: 'ocr-line',
                })
              }
            }
          }
        }
      } finally {
        await worker.terminate()
      }

      // Preserve any existing manual boxes
      if (imageGenerationRef.current !== scanGen) return
      setBoxes((prev) => [...prev.filter((b) => b.source === 'manual'), ...detected])
    } catch {
      if (imageGenerationRef.current === scanGen) {
        setError(t.scanError)
      }
    } finally {
      if (imageGenerationRef.current === scanGen) {
        setBusy(false)
        setStatus(null)
      }
    }
  }

  // Render composite canvas (original + redacted effects + optional watermark + optional guide outlines)
  const renderToCanvas = useCallback(
    (ctx: CanvasRenderingContext2D, includeGuides: boolean) => {
      if (!image) return
      const w = image.width
      const h = image.height
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(image.element, 0, 0, w, h)

      const showOriginal = includeGuides && comparing
      if (!showOriginal) {
        // Offscreen clean snapshot for sampling background / blur / mosaic
        const srcCanvas = document.createElement('canvas')
        srcCanvas.width = w
        srcCanvas.height = h
        const srcCtx = srcCanvas.getContext('2d')!
        srcCtx.drawImage(image.element, 0, 0, w, h)

        const activeBoxes = boxes.filter((b) => b.redacted)
        for (const box of activeBoxes) {
          const x0 = Math.max(0, Math.round(box.x - padding))
          const y0 = Math.max(0, Math.round(box.y - padding))
          const x1 = Math.min(w, Math.round(box.x + box.w + padding))
          const y1 = Math.min(h, Math.round(box.y + box.h + padding))
          const bx = x0
          const by = y0
          const bw = x1 - x0
          const bh = y1 - y0
          if (bw <= 0 || bh <= 0) continue

          if (style === 'hide-text') {
            const bg = sampleSurroundingColor(srcCtx, bx, by, bw, bh, w, h)
            ctx.fillStyle = bg
            ctx.beginPath()
            ctx.roundRect(bx, by, bw, bh, 4)
            ctx.fill()
          } else if (style === 'solid') {
            ctx.fillStyle = solidColor
            ctx.beginPath()
            ctx.roundRect(bx, by, bw, bh, 3)
            ctx.fill()
          } else if (style === 'marker') {
            ctx.save()
            ctx.translate(bx + bw / 2, by + bh / 2)
            ctx.rotate(-0.015)
            ctx.fillStyle = solidColor
            ctx.globalAlpha = 0.94
            ctx.beginPath()
            ctx.roundRect(-bw / 2 - 2, -bh / 2, bw + 4, bh, Math.min(bh / 2, 8))
            ctx.fill()
            ctx.restore()
          } else if (style === 'mosaic') {
            const block = Math.max(4, intensity)
            const sw = Math.max(1, Math.ceil(bw / block))
            const sh = Math.max(1, Math.ceil(bh / block))
            const tiny = document.createElement('canvas')
            tiny.width = sw
            tiny.height = sh
            const tCtx = tiny.getContext('2d')!
            tCtx.imageSmoothingEnabled = true
            tCtx.drawImage(srcCanvas, bx, by, bw, bh, 0, 0, sw, sh)
            ctx.save()
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(tiny, 0, 0, sw, sh, bx, by, bw, bh)
            ctx.restore()
          } else if (style === 'blur') {
            drawBlurredRegion(ctx, srcCanvas, w, h, { x: bx, y: by, w: bw, h: bh }, Math.max(4, intensity))
          }
        }

        // Optional anti-theft tiled security watermark
        if (addWatermark && watermarkText.trim()) {
          ctx.save()
          const fontSize = Math.max(16, Math.round(Math.min(w, h) * 0.032))
          ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.translate(w / 2, h / 2)
          ctx.rotate((-28 * Math.PI) / 180)
          const stepX = Math.max(220, ctx.measureText(watermarkText).width + 90)
          const stepY = fontSize * 4.2
          const span = Math.hypot(w, h)
          for (let y = -span; y <= span; y += stepY) {
            for (let x = -span; x <= span; x += stepX) {
              ctx.fillText(watermarkText, x, y)
            }
          }
          ctx.restore()
        }
      }

      // Interactive detection guides (never exported!)
      if (includeGuides && showGuides && !showOriginal) {
        for (const box of boxes) {
          const x0 = Math.max(0, Math.round(box.x - padding))
          const y0 = Math.max(0, Math.round(box.y - padding))
          const x1 = Math.min(w, Math.round(box.x + box.w + padding))
          const y1 = Math.min(h, Math.round(box.y + box.h + padding))
          ctx.save()
          ctx.lineWidth = Math.max(1.5, Math.min(w, h) / 480)
          if (box.redacted) {
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)'
            ctx.setLineDash([])
          } else {
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.7)'
            ctx.setLineDash([5, 4])
          }
          ctx.strokeRect(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0))
          ctx.restore()
        }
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
      boxes,
      padding,
      style,
      solidColor,
      intensity,
      addWatermark,
      watermarkText,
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
    const scaleX = image.width / rect.width
    const scaleY = image.height / rect.height
    return {
      x: Math.min(image.width, Math.max(0, (e.clientX - rect.left) * scaleX)),
      y: Math.min(image.height, Math.max(0, (e.clientY - rect.top) * scaleY)),
    }
  }

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasCoords(e)
    if (!pt) return

    if (interactionMode === 'toggle') {
      // Find topmost box containing click point
      for (let i = boxes.length - 1; i >= 0; i--) {
        const b = boxes[i]
        if (
          pt.x >= b.x - padding - 4 &&
          pt.x <= b.x + b.w + padding + 4 &&
          pt.y >= b.y - padding - 4 &&
          pt.y <= b.y + b.h + padding + 4
        ) {
          setBoxes((prev) =>
            prev.map((item) => (item.id === b.id ? { ...item, redacted: !item.redacted } : item)),
          )
          return
        }
      }
      return
    }

    // Draw manual box mode
    e.currentTarget.setPointerCapture(e.pointerId)
    drawStartRef.current = pt
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 })
  }

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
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

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (interactionMode !== 'draw' || !drawStartRef.current) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    drawStartRef.current = null
    if (draftRect && draftRect.w >= 8 && draftRect.h >= 8) {
      setBoxes((prev) => [
        ...prev,
        {
          id: `manual-${Date.now()}`,
          x: Math.round(draftRect.x),
          y: Math.round(draftRect.y),
          w: Math.round(draftRect.w),
          h: Math.round(draftRect.h),
          text: `${Math.round(draftRect.w)}×${Math.round(draftRect.h)}px`,
          category: 'manual',
          redacted: true,
          source: 'manual',
        },
      ])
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
      downloadBlob(blob, `${baseName}-redacted.${ext}`)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.exportError)
    }
  }

  const stage = useImageStageInput({
    onFiles: loadFiles,
    hasImage: Boolean(image),
  })

  const redactedCount = boxes.filter((b) => b.redacted).length
  const qrCount = boxes.filter((b) => b.source === 'qr').length
  const activeRuleCount = Object.values(rules).filter(Boolean).length

  const styleOptions: Array<{ id: RedactStyle; label: string }> = [
    { id: 'hide-text', label: t.styleHideText },
    { id: 'mosaic', label: t.styleMosaic },
    { id: 'blur', label: t.styleBlur },
    { id: 'solid', label: t.styleSolid },
    { id: 'marker', label: t.styleMarker },
  ]

  const langOptions: Array<{ id: OcrLang; label: string }> = [
    { id: 'chi_sim+eng', label: t.langZhEng },
    { id: 'eng', label: t.langEng },
    { id: 'jpn+eng', label: t.langJaEng },
    { id: 'chi_sim', label: t.langZh },
    { id: 'jpn', label: t.langJa },
  ]

  const ruleOptions = [
    ['phone', t.rulePhone],
    ['email', t.ruleEmail],
    ['card', t.ruleCard],
    ['id', t.ruleId],
    ['ip', t.ruleIp],
    ['qr', t.ruleQr],
  ] as const

  const renderPreviewMask = (active: boolean, text: string) => {
    if (!active) {
      return <span className="pt-mono text-[0.75rem] font-semibold text-slate-800">{text}</span>
    }
    if (style === 'hide-text') {
      return (
        <span className="inline-block h-3.5 w-28 rounded bg-slate-100/95 ring-1 ring-red-400/50" />
      )
    }
    if (style === 'mosaic') {
      return (
        <span
          className="inline-block h-3.5 w-28 rounded-xs ring-1 ring-red-400/50"
          style={{
            backgroundImage:
              'repeating-conic-gradient(#64748b 0% 25%, #cbd5e1 0% 50%)',
            backgroundSize: '6px 6px',
          }}
        />
      )
    }
    if (style === 'blur') {
      return (
        <span className="pt-mono text-[0.75rem] font-semibold text-slate-700 blur-[3px] select-none">
          {text}
        </span>
      )
    }
    return (
      <span
        className={cn(
          'inline-block h-3.5 w-28',
          style === 'marker' ? '-rotate-1 rounded-full' : 'rounded-xs',
        )}
        style={{ backgroundColor: solidColor }}
      />
    )
  }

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
            <ScanSearch className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Smart Redaction Landing Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Sensitive Document Redaction Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <ScanSearch className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {t.controlsEyebrow}
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  <ShieldCheck className="h-3 w-3 text-emerald-500" />
                  EXIF OFF
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-[var(--pt-border)] bg-slate-100 p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold text-slate-900">Order #ORD-882940</span>
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-800',
                      rules.qr && 'relative overflow-hidden',
                    )}
                  >
                    <QrCode className="h-5 w-5" />
                    {rules.qr && (
                      <span
                        className={cn(
                          'absolute inset-0',
                          style === 'blur' ? 'bg-white/70 backdrop-blur-xs' : '',
                        )}
                        style={
                          style === 'hide-text'
                            ? { backgroundColor: '#ffffff' }
                            : style === 'mosaic'
                              ? {
                                  backgroundImage:
                                    'repeating-conic-gradient(#64748b 0% 25%, #cbd5e1 0% 50%)',
                                  backgroundSize: '6px 6px',
                                }
                              : style === 'solid' || style === 'marker'
                                ? { backgroundColor: solidColor }
                                : undefined
                        }
                      />
                    )}
                  </span>
                </div>

                <div className="space-y-1.5 py-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.75rem] font-semibold text-slate-500">{t.rulePhone}</span>
                    {renderPreviewMask(rules.phone, '+1 415-890-4421')}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.75rem] font-semibold text-slate-500">{t.ruleEmail}</span>
                    {renderPreviewMask(rules.email, 'alex@acme-demo.io')}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.75rem] font-semibold text-slate-500">{t.ruleCard}</span>
                    {renderPreviewMask(rules.card, '4532 0151 1283')}
                  </div>
                </div>

                <div className="flex justify-center">
                  <span className="rounded-full bg-slate-900/75 px-3 py-0.5 pt-mono text-[0.75rem] font-semibold text-white">
                    {stage.stageCopy.dropOrPasteHint}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{t.dropSub}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ScanSearch className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {activeRuleCount} RULES · {style.toUpperCase()}
              </span>
            </div>

            {/* RIGHT CARD — Style, OCR Language & Rules Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={t.styleLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {styleOptions.map((opt) => (
                    <ToolButton
                      key={opt.id}
                      size="sm"
                      variant={style === opt.id ? 'primary' : 'secondary'}
                      onClick={() => setStyle(opt.id)}
                    >
                      {opt.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={t.langLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {langOptions.map((opt) => (
                    <ToolButton
                      key={opt.id}
                      size="sm"
                      variant={lang === opt.id ? 'primary' : 'secondary'}
                      onClick={() => setLang(opt.id)}
                    >
                      {opt.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={t.rulesLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {ruleOptions.map(([key, label]) => (
                    <ToolButton
                      key={key}
                      size="sm"
                      variant={rules[key] ? 'primary' : 'secondary'}
                      onClick={() => setRules((prev) => ({ ...prev, [key]: !prev[key] }))}
                    >
                      {label}
                    </ToolButton>
                  ))}
                </div>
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
              <ScanSearch className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="flex flex-wrap gap-1.5">
              {styleOptions.map((opt) => (
                <ToolButton
                  key={opt.id}
                  size="sm"
                  variant={style === opt.id ? 'primary' : 'secondary'}
                  onClick={() => setStyle(opt.id)}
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

      {/* STATE 2: ACTIVE — Smart Redaction Workspace */}
      {image && (
        <>
          <ImageDropzone
            onFiles={loadFiles}
            title={t.dropTitle}
            subtitle={t.dropSub}
            compact
            currentImage={image}
            onClear={() => {
              imageGenerationRef.current += 1
              revokeLoadedImage(image)
              setImage(null)
              setBoxes([])
              setBusy(false)
              setStatus(null)
              setComparing(false)
            }}
          />

          {error && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label={t.statDetected} value={boxes.length} />
            <StatTile label={t.statRedacted} value={redactedCount} />
            <StatTile label={t.statQrFound} value={qrCount} />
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
                  <ToolField label={t.langLabel}>
                    <ToolSelect
                      size="sm"
                      value={lang}
                      onChange={(e) => setLang(e.target.value as OcrLang)}
                      disabled={busy}
                    >
                      <option value="chi_sim+eng">{t.langZhEng}</option>
                      <option value="eng">{t.langEng}</option>
                      <option value="jpn+eng">{t.langJaEng}</option>
                      <option value="chi_sim">{t.langZh}</option>
                      <option value="jpn">{t.langJa}</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolButton
                    variant="primary"
                    onClick={runAutoScan}
                    disabled={busy}
                    className="w-full"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ScanSearch className="h-4 w-4" />
                    )}
                    <span>{busy && status ? status : t.scanBtn}</span>
                  </ToolButton>

                  {/* Auto-redact category checkboxes */}
                  <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
                    <span className="pt-label block">{t.rulesLabel}</span>
                    <div className="grid grid-cols-2 gap-2">
                      {ruleOptions.map(([key, label]) => (
                        <ToolToggle
                          key={key}
                          checked={rules[key]}
                          onChange={(v) => setRules((prev) => ({ ...prev, [key]: v }))}
                          label={label}
                        />
                      ))}
                    </div>
                  </div>

                  <ToolField label={t.customWordsLabel}>
                    <ToolInput
                      size="sm"
                      value={customWords}
                      onChange={(e) => setCustomWords(e.target.value)}
                      placeholder={t.customWordsPlaceholder}
                    />
                  </ToolField>

                  {/* Redaction Style */}
                  <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
                    <ToolField label={t.styleLabel}>
                      <ToolSelect
                        size="sm"
                        value={style}
                        onChange={(e) => setStyle(e.target.value as RedactStyle)}
                      >
                        <option value="hide-text">{t.styleHideText}</option>
                        <option value="mosaic">{t.styleMosaic}</option>
                        <option value="blur">{t.styleBlur}</option>
                        <option value="solid">{t.styleSolid}</option>
                        <option value="marker">{t.styleMarker}</option>
                      </ToolSelect>
                    </ToolField>

                    {(style === 'mosaic' || style === 'blur') && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="pt-label">{t.intensityLabel}</span>
                          <span className="pt-mono font-semibold">{intensity}px</span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={36}
                          step={1}
                          value={intensity}
                          onChange={(e) => setIntensity(Number(e.target.value))}
                          className="w-full cursor-pointer accent-[var(--pt-accent)]"
                        />
                      </div>
                    )}

                    {(style === 'solid' || style === 'marker') && (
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

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="pt-label">{t.paddingLabel}</span>
                        <span className="pt-mono font-semibold">{padding}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={16}
                        step={1}
                        value={padding}
                        onChange={(e) => setPadding(Number(e.target.value))}
                        className="w-full cursor-pointer accent-[var(--pt-accent)]"
                      />
                    </div>
                  </div>

                  {/* Optional tiled watermark */}
                  <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
                    <ToolToggle
                      checked={addWatermark}
                      onChange={setAddWatermark}
                      label={t.watermarkToggle}
                    />
                    {addWatermark && (
                      <ToolInput
                        size="sm"
                        value={watermarkText}
                        onChange={(e) => setWatermarkText(e.target.value)}
                        placeholder={t.watermarkPlaceholder}
                      />
                    )}
                  </div>

                  {/* Export */}
                  <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
                    <ToolField label={t.formatLabel}>
                      <ImageFormatPicker
                        value={format}
                        onChange={setFormat}
                        formats={['image/png', 'image/jpeg', 'image/webp']}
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

            {/* Right Preview & Entity List */}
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
                      onClick={() =>
                        setBoxes((prev) =>
                          prev.map((b) => ({
                            ...b,
                            redacted: b.source === 'manual' ? true : isCategoryEnabled(b.category),
                          })),
                        )
                      }
                      disabled={boxes.length === 0}
                    >
                      {t.redactSensitive}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setBoxes((prev) => prev.map((b) => ({ ...b, redacted: true })))}
                      disabled={boxes.length === 0}
                    >
                      {t.redactAll}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setBoxes((prev) => prev.map((b) => ({ ...b, redacted: false })))
                      }
                      disabled={boxes.length === 0}
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t.uncheckAll}
                    </ToolButton>
                    {boxes.some((b) => b.source === 'manual') && (
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setBoxes((prev) => prev.filter((b) => b.source !== 'manual'))
                        }
                      >
                        <Trash2 className="h-3 w-3" />
                        {t.clearManual}
                      </ToolButton>
                    )}
                  </div>
                  <ToolToggle checked={showGuides} onChange={setShowGuides} label={t.showGuides} />
                </div>

                <CheckerboardStage>
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerCancel={handleCanvasPointerUp}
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
                {boxes.length === 0 ? (
                  <p className="text-xs text-[var(--pt-ink-muted)]">{t.noDetectionsYet}</p>
                ) : (
                  <div className="grid max-h-[280px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {boxes.map((box) => (
                      <button
                        key={box.id}
                        type="button"
                        onClick={() =>
                          setBoxes((prev) =>
                            prev.map((item) =>
                              item.id === box.id ? { ...item, redacted: !item.redacted } : item,
                            ),
                          )
                        }
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 border px-2.5 py-2 text-left text-xs transition-colors',
                          box.redacted
                            ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {box.redacted ? (
                            <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[var(--pt-danger)]" />
                          ) : (
                            <Square className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                          )}
                          <span className="pt-mono truncate">{box.text}</span>
                        </div>
                        <ToolBadge
                          tone={
                            box.category === 'text'
                              ? 'neutral'
                              : box.redacted
                                ? 'danger'
                                : 'accent2'
                          }
                          className="shrink-0"
                        >
                          {box.source === 'qr' && <QrCode className="h-2.5 w-2.5" />}
                          {box.redacted && box.source !== 'qr' && <EyeOff className="h-2.5 w-2.5" />}
                          {t.categoryLabels[box.category]}
                        </ToolBadge>
                      </button>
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
