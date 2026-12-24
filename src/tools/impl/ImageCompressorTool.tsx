import {
  AlertTriangle,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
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
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  detectAvifSupport,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type EncodedFormat = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/avif'
type CompressFormatChoice = 'original' | EncodedFormat
type MaxDimMode = '0' | '2560' | '1920' | '1280' | '800' | '512' | 'custom'
type PreviewZoom = 'fit' | 'actual'

const FORMAT_CHOICES: readonly CompressFormatChoice[] = [
  'original',
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/avif',
]

const TARGET_KB_PRESETS = [
  { label: '50 KB', kb: '50' },
  { label: '100 KB', kb: '100' },
  { label: '200 KB', kb: '200' },
  { label: '500 KB', kb: '500' },
  { label: '1 MB', kb: '1024' },
] as const

const MATTE_SWATCHES = ['#FFFFFF', '#000000', '#F3F4F6'] as const
const MAX_CANVAS_EDGE = 16384

interface CompressorCopy {
  loadError: string
  compressionError: string
  originalSize: string
  compressedSize: string
  calculating: string
  sizeDelta: string
  savedBytes: (size: string) => string
  largerBy: (size: string) => string
  keptOriginalSub: string
  effectiveQuality: string
  lossless: string
  keptOriginalValue: string
  targetCap: (kb: string) => string
  targetCapDownscaled: (kb: string) => string
  manualSlider: string
  compressionEyebrow: string
  encoderSettingsTitle: string
  download: string
  outputFormat: string
  formatOptionOriginal: string
  formatHintOriginal: (resolvedLabel?: string) => string
  formatHintWebp: string
  formatHintJpeg: string
  formatHintPng: string
  formatHintAvif: string
  unsupportedInBrowser: (label: string) => string
  qualityLabel: (q: number) => string
  overriddenByTarget: string
  presetCompact: string
  presetBalanced: string
  presetHigh: string
  targetSizeLabel: string
  targetSizeHint: string
  targetSizeHintPng: string
  targetSizePlaceholder: string
  clear: string
  autoDownscaleLabel: string
  targetMissedWarning: (kb: string, autoDownscale: boolean) => string
  maxDimensionLabel: string
  maxDimensionHint: string
  dimOriginal: (w: number, h: number) => string
  dim2560: string
  dim1920: string
  dim1280: string
  dim800: string
  dim512: string
  dimCustom: string
  customMaxDimPlaceholder: string
  transparencyMatte: string
  transparencyMatteHint: string
  keepOriginalIfLargerLabel: string
  keepOriginalIfLargerHint: string
  exifStrippedNotice: string
  exifPreservedNotice: string
  filenameLabel: (name: string) => string
  liveCompareEyebrow: string
  liveCompareTitle: string
  encoding: string
  savedPercent: (pct: string) => string
  keptOriginalBadge: string
  largerBadge: (pct: string) => string
  compressedPreviewAlt: string
  originalPreviewAlt: string
  originalBadge: string
  compressedBadge: string
  splitLabel: (pos: number) => string
  dragHint: string
  zoomFit: string
  zoomActual: string
  holdOriginal: string
  viewingOriginalBadge: string
}

const COMPRESSOR_COPY: Record<LocaleId, CompressorCopy> = {
  en: {
    loadError: 'Failed to load image',
    compressionError: 'Compression failed',
    originalSize: 'Original Size',
    compressedSize: 'Compressed Size',
    calculating: 'Calculating',
    sizeDelta: 'Space Saved',
    savedBytes: (size) => `Saved ${size}`,
    largerBy: (size) => `Larger by ${size}`,
    keptOriginalSub: 'Original file kept (smaller)',
    effectiveQuality: 'Effective Quality',
    lossless: 'Lossless',
    keptOriginalValue: 'Original',
    targetCap: (kb) => `Target ≤ ${kb} KB`,
    targetCapDownscaled: (kb) => `Target ≤ ${kb} KB · auto-resized`,
    manualSlider: 'Manual slider',
    compressionEyebrow: 'Compression',
    encoderSettingsTitle: 'Output & Quality Settings',
    download: 'Download',
    outputFormat: 'Output Format',
    formatOptionOriginal: 'Original',
    formatHintOriginal: (resolvedLabel) =>
      resolvedLabel
        ? `Keeps the source format (${resolvedLabel}) for maximum compatibility.`
        : 'Keeps each image’s original format when supported by the browser.',
    formatHintWebp:
      'Recommended: typically 25–35% smaller than JPEG while preserving transparency.',
    formatHintJpeg:
      'Universal compatibility for photos and upload portals (transparent areas are filled).',
    formatHintPng:
      'Lossless encoding — size drops little unless you cap dimensions or switch to WebP.',
    formatHintAvif:
      'Smallest file size at high quality, though slower to encode with narrower legacy support.',
    unsupportedInBrowser: (label) => `${label} encoding is unsupported in this browser`,
    qualityLabel: (q) => `Output Quality: ${q}%`,
    overriddenByTarget: 'Auto-tuned by Target KB',
    presetCompact: 'Compact (55%)',
    presetBalanced: 'Balanced (78%)',
    presetHigh: 'High (90%)',
    targetSizeLabel: 'Target Size Cap (KB, optional)',
    targetSizeHint: 'Auto-fits highest quality',
    targetSizeHintPng: 'Auto-shrinks dimensions for PNG',
    targetSizePlaceholder: 'e.g. 200',
    clear: 'Clear',
    autoDownscaleLabel: 'Auto-shrink dimensions if quality alone cannot meet target',
    targetMissedWarning: (kb, autoDownscale) =>
      autoDownscale
        ? `Still above ${kb} KB even at minimum quality and size. Try switching to WebP/AVIF or raising the cap.`
        : `Even at minimum quality, output exceeds ${kb} KB. Enable auto-shrink dimensions, lower max edge, or switch to WebP.`,
    maxDimensionLabel: 'Max Edge Limit',
    maxDimensionHint: 'Scales down proportionally · never upscales',
    dimOriginal: (w, h) => `Keep Original (${w} × ${h})`,
    dim2560: '2560 px (High-Res)',
    dim1920: '1920 px (Full HD)',
    dim1280: '1280 px (Web Hero)',
    dim800: '800 px (Blog / Card)',
    dim512: '512 px (Avatar / Thumb)',
    dimCustom: 'Custom max edge (px)…',
    customMaxDimPlaceholder: 'e.g. 1600',
    transparencyMatte: 'Transparency Matte',
    transparencyMatteHint: 'Fills transparent pixels for JPEG',
    keepOriginalIfLargerLabel: 'Keep original file if output is larger',
    keepOriginalIfLargerHint: 'Prevents already-optimized files from growing',
    exifStrippedNotice:
      'Local re-encoding automatically strips EXIF GPS coordinates and camera metadata.',
    exifPreservedNotice:
      'Original file bytes kept as-is (uncheck “Keep original” above to re-encode & strip EXIF).',
    filenameLabel: (name) => `Output file: ${name}`,
    liveCompareEyebrow: 'Live Compare',
    liveCompareTitle: 'Original vs. Compressed',
    encoding: 'Encoding…',
    savedPercent: (pct) => `Saved ${pct}%`,
    keptOriginalBadge: 'Kept Original',
    largerBadge: (pct) => `+${pct}% Larger`,
    compressedPreviewAlt: 'Compressed preview',
    originalPreviewAlt: 'Original preview',
    originalBadge: 'Original',
    compressedBadge: 'Compressed',
    splitLabel: (pos) => `Split ${pos}%`,
    dragHint: 'Drag directly on image to compare',
    zoomFit: 'Fit',
    zoomActual: '100% Detail',
    holdOriginal: 'Hold Original',
    viewingOriginalBadge: 'Viewing Original',
  },
  'zh-CN': {
    loadError: '图片加载失败',
    compressionError: '压缩失败',
    originalSize: '原始体积',
    compressedSize: '压缩后体积',
    calculating: '计算中',
    sizeDelta: '节省空间',
    savedBytes: (size) => `节省 ${size}`,
    largerBy: (size) => `增加 ${size}`,
    keptOriginalSub: '已保留更小的原文件',
    effectiveQuality: '采用画质',
    lossless: '无损',
    keptOriginalValue: '保留原图',
    targetCap: (kb) => `目标 ≤ ${kb} KB`,
    targetCapDownscaled: (kb) => `目标 ≤ ${kb} KB · 已自动缩图`,
    manualSlider: '手动滑块',
    compressionEyebrow: '压缩参数',
    encoderSettingsTitle: '输出与画质设置',
    download: '下载',
    outputFormat: '输出格式',
    formatOptionOriginal: '原格式',
    formatHintOriginal: (resolvedLabel) =>
      resolvedLabel
        ? `保持原图格式（${resolvedLabel}）输出，兼容性最稳妥。`
        : '尽量保持每张图片的原始格式输出，兼容性最稳妥。',
    formatHintWebp: '推荐：同画质比 JPEG 省 25%–35%，且保留透明背景。',
    formatHintJpeg: '通用性最好，适合照片与报名/证件系统上传（不支持透明）。',
    formatHintPng: '无损编码，仅重编码通常缩幅有限；建议搭配限宽或改选 WebP。',
    formatHintAvif: '极致压缩率，体积最小但编码较慢、部分老设备暂不支持。',
    unsupportedInBrowser: (label) => `当前浏览器不支持 ${label} 编码`,
    qualityLabel: (q) => `输出画质：${q}%`,
    overriddenByTarget: '已由目标体积自动计算',
    presetCompact: '极限省流 (55%)',
    presetBalanced: '推荐均衡 (78%)',
    presetHigh: '高画质 (90%)',
    targetSizeLabel: '目标体积上限（KB，可选）',
    targetSizeHint: '自动拟合最高画质',
    targetSizeHintPng: 'PNG 将自动缩尺寸达标',
    targetSizePlaceholder: '例如 200',
    clear: '清除',
    autoDownscaleLabel: '仅降画质不够时，自动缩小尺寸以达标',
    targetMissedWarning: (kb, autoDownscale) =>
      autoDownscale
        ? `已压至最低画质与尺寸仍大于 ${kb} KB，建议切换为 WebP/AVIF 或适当放宽上限。`
        : `已压至最低画质仍大于 ${kb} KB，建议勾选「自动缩小尺寸」、调小最大边长或改用 WebP。`,
    maxDimensionLabel: '最大边长限制',
    maxDimensionHint: '等比缩小，不会放大原图',
    dimOriginal: (w, h) => `保持原尺寸 (${w} × ${h})`,
    dim2560: '2560 px（高清大图）',
    dim1920: '1920 px（全高清 / 公众号）',
    dim1280: '1280 px（网页配图）',
    dim800: '800 px（博客 / 电商卡片）',
    dim512: '512 px（头像 / 缩略图）',
    dimCustom: '自定义最大边长 (px)…',
    customMaxDimPlaceholder: '例如 1600',
    transparencyMatte: '透明区域底色',
    transparencyMatteHint: 'JPEG 不支持透明，将用此颜色填充',
    keepOriginalIfLargerLabel: '压缩后变大时保留原图',
    keepOriginalIfLargerHint: '避免已压缩图片越压越大',
    exifStrippedNotice: '本地重编码会自动清除 EXIF GPS 定位与相机参数，外发更安心。',
    exifPreservedNotice: '当前已原样保留原文件（如需剥离 EXIF 请取消勾选上方「保留原图」）。',
    filenameLabel: (name) => `导出文件：${name}`,
    liveCompareEyebrow: '实时对比',
    liveCompareTitle: '原图 vs. 压缩后',
    encoding: '编码中…',
    savedPercent: (pct) => `节省 ${pct}%`,
    keptOriginalBadge: '已保留原图',
    largerBadge: (pct) => `增大 +${pct}%`,
    compressedPreviewAlt: '压缩后预览',
    originalPreviewAlt: '原图预览',
    originalBadge: '原图',
    compressedBadge: '压缩后',
    splitLabel: (pos) => `对比分割 ${pos}%`,
    dragHint: '可直接拖动图片上的分割线',
    zoomFit: '适应画布',
    zoomActual: '100% 细节',
    holdOriginal: '按住看原图',
    viewingOriginalBadge: '正在查看原图',
  },
  ja: {
    loadError: '画像の読み込みに失敗しました',
    compressionError: '圧縮に失敗しました',
    originalSize: '元のサイズ',
    compressedSize: '圧縮後サイズ',
    calculating: '計算中',
    sizeDelta: '削減サイズ',
    savedBytes: (size) => `${size} 削減`,
    largerBy: (size) => `${size} 増加`,
    keptOriginalSub: '元画像の方が小さいため維持',
    effectiveQuality: '適用品質',
    lossless: '可逆圧縮',
    keptOriginalValue: '元画像維持',
    targetCap: (kb) => `目標 ≤ ${kb} KB`,
    targetCapDownscaled: (kb) => `目標 ≤ ${kb} KB・自動縮小済`,
    manualSlider: '手動スライダー',
    compressionEyebrow: '圧縮設定',
    encoderSettingsTitle: '出力・画質設定',
    download: 'ダウンロード',
    outputFormat: '出力形式',
    formatOptionOriginal: '元の形式',
    formatHintOriginal: (resolvedLabel) =>
      resolvedLabel
        ? `元の形式（${resolvedLabel}）を維持して互換性を保ちます。`
        : 'ブラウザが対応する範囲で元画像の形式をそのまま維持します。',
    formatHintWebp: 'おすすめ：同画質の JPEG より 25〜35% 軽量で透過にも対応します。',
    formatHintJpeg: '写真や各種フォーム提出に最も汎用的な形式です（透過は塗りつぶし）。',
    formatHintPng: '可逆圧縮のため容量削減は限定的です。リサイズや WebP 切替が効果的です。',
    formatHintAvif: '最小サイズを実現しますが、エンコードに時間がかかり一部環境では非対応です。',
    unsupportedInBrowser: (label) => `このブラウザでは ${label} エンコードに非対応です`,
    qualityLabel: (q) => `出力品質: ${q}%`,
    overriddenByTarget: '目標 KB により自動調整中',
    presetCompact: '軽量優先 (55%)',
    presetBalanced: 'バランス (78%)',
    presetHigh: '高画質 (90%)',
    targetSizeLabel: '目標ファイルサイズ（KB・任意）',
    targetSizeHint: '最高画質を自動探索',
    targetSizeHintPng: 'PNG はリサイズで自動調整',
    targetSizePlaceholder: '例: 200',
    clear: 'クリア',
    autoDownscaleLabel: '品質調整だけで収まらない場合は解像度も自動縮小する',
    targetMissedWarning: (kb, autoDownscale) =>
      autoDownscale
        ? `最小品質・最小サイズでも ${kb} KB を超えています。WebP/AVIF への切替か上限緩和をお試しください。`
        : `最小品質でも ${kb} KB を超えています。自動縮小を ON にするか、最大辺を小さくしてください。`,
    maxDimensionLabel: '最大辺の上限',
    maxDimensionHint: '比率を維持して縮小（拡大はしません）',
    dimOriginal: (w, h) => `元のサイズ (${w} × ${h})`,
    dim2560: '2560 px（高解像度）',
    dim1920: '1920 px（Full HD）',
    dim1280: '1280 px（Web ヒーロー）',
    dim800: '800 px（ブログ / カード）',
    dim512: '512 px（アイコン / サムネ）',
    dimCustom: 'カスタム最大辺 (px)…',
    customMaxDimPlaceholder: '例: 1600',
    transparencyMatte: '透過背景の塗りつぶし色',
    transparencyMatteHint: 'JPEG の透過部分をこの色で塗りつぶします',
    keepOriginalIfLargerLabel: '圧縮後に大きくなる場合は元画像を維持',
    keepOriginalIfLargerHint: '最適化済み画像の容量増加を防ぎます',
    exifStrippedNotice:
      'ローカル再エンコード時に EXIF の位置情報（GPS）やカメラ情報は自動で削除されます。',
    exifPreservedNotice:
      '元ファイルをそのまま維持しています（EXIF を削除するには上の維持オプションを OFF にしてください）。',
    filenameLabel: (name) => `出力ファイル: ${name}`,
    liveCompareEyebrow: 'リアルタイム比較',
    liveCompareTitle: '元画像 vs. 圧縮後',
    encoding: 'エンコード中…',
    savedPercent: (pct) => `${pct}% 削減`,
    keptOriginalBadge: '元画像維持',
    largerBadge: (pct) => `+${pct}% 増加`,
    compressedPreviewAlt: '圧縮後のプレビュー',
    originalPreviewAlt: '元画像のプレビュー',
    originalBadge: '元画像',
    compressedBadge: '圧縮後',
    splitLabel: (pos) => `分割位置 ${pos}%`,
    dragHint: '画像上の分割線を直接ドラッグできます',
    zoomFit: '画面に合わせる',
    zoomActual: '100% 等倍',
    holdOriginal: '長押しで元画像',
    viewingOriginalBadge: '元画像を表示中',
  },
}

interface CompressedResult {
  blob: Blob
  url: string
  width: number
  height: number
  qualityUsed: number
  outputFormat: EncodedFormat
  actualMime: string
  keptOriginal: boolean
  targetMissed: boolean
  autoDownscaled: boolean
}

function normalizeMime(mime: string | undefined): string {
  const lower = (mime || '').toLowerCase().trim()
  if (lower === 'image/jpg') return 'image/jpeg'
  return lower
}

function resolveTargetFormat(
  choice: CompressFormatChoice,
  sourceMime: string | undefined,
  webpSupported: boolean,
  avifSupported: boolean,
): EncodedFormat {
  if (choice !== 'original') {
    if (choice === 'image/webp' && !webpSupported) return 'image/jpeg'
    if (choice === 'image/avif' && !avifSupported) {
      return webpSupported ? 'image/webp' : 'image/jpeg'
    }
    return choice
  }

  const normalized = normalizeMime(sourceMime)
  if (normalized === 'image/jpeg') return 'image/jpeg'
  if (normalized === 'image/png') return 'image/png'
  if (normalized === 'image/webp' && webpSupported) return 'image/webp'
  if (normalized === 'image/avif' && avifSupported) return 'image/avif'
  return webpSupported ? 'image/webp' : 'image/jpeg'
}

function mimeToFormatMeta(mime: string | undefined, fallback: EncodedFormat) {
  const normalized = normalizeMime(mime)
  if (normalized === 'image/webp') return FORMAT_META['image/webp']
  if (normalized === 'image/jpeg') return FORMAT_META['image/jpeg']
  if (normalized === 'image/png') return FORMAT_META['image/png']
  if (normalized === 'image/avif') return FORMAT_META['image/avif']
  return FORMAT_META[fallback]
}

function mimeToDisplayLabel(mime: string | undefined, fallback: EncodedFormat): string {
  const normalized = normalizeMime(mime)
  if (normalized === 'image/webp') return 'WebP'
  if (normalized === 'image/jpeg') return 'JPEG'
  if (normalized === 'image/png') return 'PNG'
  if (normalized === 'image/avif') return 'AVIF'
  if (normalized === 'image/gif') return 'GIF'
  if (normalized === 'image/bmp') return 'BMP'
  if (normalized === 'image/svg+xml') return 'SVG'
  if (normalized === 'image/x-icon' || normalized === 'image/vnd.microsoft.icon') return 'ICO'
  return FORMAT_META[fallback].label
}

function getChoiceLabel(choice: CompressFormatChoice, originalLabel: string): string {
  if (choice === 'original') return originalLabel
  return FORMAT_META[choice].label
}

function buildOutputFilename(
  sourceName: string,
  actualMime: string | undefined,
  fallbackFormat: EncodedFormat,
  keptOriginal: boolean,
): string {
  if (keptOriginal) {
    return sourceName || 'image'
  }
  const ext = mimeToFormatMeta(actualMime, fallbackFormat).ext
  const base = sourceName.replace(/\.[^.]+$/, '') || 'image'
  return `${base}-compressed.${ext}`
}

function renderCanvasAtSize(
  img: LoadedImage,
  targetW: number,
  targetH: number,
): HTMLCanvasElement {
  const w = Math.max(1, Math.min(MAX_CANVAS_EDGE, Math.round(targetW)))
  const h = Math.max(1, Math.min(MAX_CANVAS_EDGE, Math.round(targetH)))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img.element, 0, 0, w, h)
  return canvas
}

function computeInitialDimensions(img: LoadedImage, maxDim: number): { w: number; h: number } {
  let w = Math.max(1, Math.round(img.width || img.element.naturalWidth || 1))
  let h = Math.max(1, Math.round(img.height || img.element.naturalHeight || 1))
  const cap = maxDim > 0 ? Math.min(maxDim, MAX_CANVAS_EDGE) : MAX_CANVAS_EDGE
  if (w > cap || h > cap) {
    const scale = Math.min(cap / w, cap / h)
    w = Math.max(1, Math.round(w * scale))
    h = Math.max(1, Math.round(h * scale))
  }
  return { w, h }
}

export function ImageCompressorTool() {
  const copy = useLocalizedCopy(COMPRESSOR_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [formatChoice, setFormatChoice] = useState<CompressFormatChoice>('image/webp')
  const [webpSupported, setWebpSupported] = useState(true)
  const [avifSupported, setAvifSupported] = useState(false)
  const [quality, setQuality] = useState(78)
  const [maxDimMode, setMaxDimMode] = useState<MaxDimMode>('0')
  const [customMaxDim, setCustomMaxDim] = useState('1600')
  const [targetKb, setTargetKb] = useState('')
  const [autoDownscaleTarget, setAutoDownscaleTarget] = useState(true)
  const [keepOriginalIfLarger, setKeepOriginalIfLarger] = useState(true)
  const [matteColor, setMatteColor] = useState('#FFFFFF')

  const [result, setResult] = useState<CompressedResult | null>(null)
  const [splitPos, setSplitPos] = useState(50)
  const [previewZoom, setPreviewZoom] = useState<PreviewZoom>('fit')
  const [peekingOriginal, setPeekingOriginal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const batchRef = useRef<LoadedImage[]>([])
  batchRef.current = batch
  const resultUrlRef = useRef<string | null>(null)
  resultUrlRef.current = result?.url ?? null
  const runIdRef = useRef(0)
  const compareStageRef = useRef<HTMLDivElement>(null)
  const draggingSplitRef = useRef(false)

  useEffect(() => {
    let active = true
    void Promise.all([detectWebpSupport(), detectAvifSupport()]).then(([webp, avif]) => {
      if (!active) return
      setWebpSupported(webp)
      setAvifSupported(avif)
      if (!webp) {
        setFormatChoice((prev) => (prev === 'image/webp' ? 'image/jpeg' : prev))
      }
    })
    return () => {
      active = false
    }
  }, [])

  const resolvedSourceFormat = resolveTargetFormat(
    formatChoice,
    source?.type,
    webpSupported,
    avifSupported,
  )
  const isLosslessOutput = resolvedSourceFormat === 'image/png'

  const parsedCustomMaxDim = Number(customMaxDim)
  const effectiveMaxDimension =
    maxDimMode === 'custom'
      ? Number.isFinite(parsedCustomMaxDim) && parsedCustomMaxDim >= 16
        ? Math.min(MAX_CANVAS_EDGE, Math.round(parsedCustomMaxDim))
        : 0
      : Number(maxDimMode)

  const parsedTargetKb = Number(targetKb)
  const hasValidTargetKb =
    targetKb.trim() !== '' && Number.isFinite(parsedTargetKb) && parsedTargetKb > 0

  const compressOne = useCallback(
    async (
      img: LoadedImage,
    ): Promise<Omit<CompressedResult, 'url'>> => {
      const targetFormat = resolveTargetFormat(
        formatChoice,
        img.type,
        webpSupported,
        avifSupported,
      )
      const lossy = targetFormat !== 'image/png'
      const targetBytes = hasValidTargetKb ? parsedTargetKb * 1024 : 0
      let { w, h } = computeInitialDimensions(img, effectiveMaxDimension)
      let canvas = renderCanvasAtSize(img, w, h)
      let chosenQuality = quality / 100
      let blob: Blob
      let autoDownscaled = false

      if (hasValidTargetKb) {
        if (lossy) {
          let lo = 0.05
          let hi = 0.98
          let bestBlob = await canvasToBlob(canvas, targetFormat, lo, matteColor)
          let bestQ = lo
          for (let step = 0; step < 7; step++) {
            const mid = (lo + hi) / 2
            const attempt = await canvasToBlob(canvas, targetFormat, mid, matteColor)
            if (attempt.size <= targetBytes) {
              bestBlob = attempt
              bestQ = mid
              lo = mid
            } else {
              hi = mid
            }
          }
          blob = bestBlob
          chosenQuality = bestQ

          if (blob.size > targetBytes && autoDownscaleTarget) {
            for (let step = 0; step < 6 && blob.size > targetBytes && Math.max(w, h) > 64; step++) {
              const ratio = Math.sqrt(targetBytes / Math.max(1, blob.size)) * 0.92
              const factor = Math.max(0.35, Math.min(0.85, ratio))
              const nextW = Math.max(1, Math.round(w * factor))
              const nextH = Math.max(1, Math.round(h * factor))
              if (nextW === w && nextH === h) break
              w = nextW
              h = nextH
              canvas = renderCanvasAtSize(img, w, h)
              autoDownscaled = true

              let sLo = 0.12
              let sHi = 0.92
              let sBestBlob = await canvasToBlob(canvas, targetFormat, sLo, matteColor)
              let sBestQ = sLo
              for (let qStep = 0; qStep < 5; qStep++) {
                const mid = (sLo + sHi) / 2
                const attempt = await canvasToBlob(canvas, targetFormat, mid, matteColor)
                if (attempt.size <= targetBytes) {
                  sBestBlob = attempt
                  sBestQ = mid
                  sLo = mid
                } else {
                  sHi = mid
                }
              }
              blob = sBestBlob
              chosenQuality = sBestQ
            }
          }
        } else {
          blob = await canvasToBlob(canvas, targetFormat, 1, matteColor)
          if (blob.size > targetBytes && autoDownscaleTarget) {
            for (let step = 0; step < 6 && blob.size > targetBytes && Math.max(w, h) > 64; step++) {
              const ratio = Math.sqrt(targetBytes / Math.max(1, blob.size)) * 0.9
              const factor = Math.max(0.35, Math.min(0.85, ratio))
              const nextW = Math.max(1, Math.round(w * factor))
              const nextH = Math.max(1, Math.round(h * factor))
              if (nextW === w && nextH === h) break
              w = nextW
              h = nextH
              canvas = renderCanvasAtSize(img, w, h)
              autoDownscaled = true
              blob = await canvasToBlob(canvas, targetFormat, 1, matteColor)
            }
          }
          chosenQuality = 1
        }
      } else {
        blob = await canvasToBlob(canvas, targetFormat, lossy ? chosenQuality : 1, matteColor)
      }

      if (keepOriginalIfLarger && blob.size >= img.size && img.file.size > 0) {
        return {
          blob: img.file,
          width: img.width,
          height: img.height,
          qualityUsed: 100,
          outputFormat: targetFormat,
          actualMime: img.file.type || img.type,
          keptOriginal: true,
          targetMissed: hasValidTargetKb && img.file.size > targetBytes,
          autoDownscaled: false,
        }
      }

      return {
        blob,
        width: canvas.width,
        height: canvas.height,
        qualityUsed: lossy ? Math.round(chosenQuality * 100) : 100,
        outputFormat: targetFormat,
        actualMime: blob.type || targetFormat,
        keptOriginal: false,
        targetMissed: hasValidTargetKb && blob.size > targetBytes,
        autoDownscaled,
      }
    },
    [
      formatChoice,
      webpSupported,
      avifSupported,
      quality,
      effectiveMaxDimension,
      hasValidTargetKb,
      parsedTargetKb,
      autoDownscaleTarget,
      keepOriginalIfLarger,
      matteColor,
    ],
  )

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    const loaded: LoadedImage[] = []
    try {
      for (const f of files) {
        loaded.push(await loadImageFromFile(f))
      }
      const wasEmpty = batchRef.current.length === 0
      setBatch((prev) => [...prev, ...loaded])
      if (wasEmpty) setActiveIndex(0)
      setError(null)
    } catch (err) {
      loaded.forEach((b) => revokeLoadedImage(b))
      setError(err instanceof Error ? err.message : copyRef.current.loadError)
    }
  }, [])

  const handleClearAll = useCallback(() => {
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    setBatch([])
    setActiveIndex(0)
    setPeekingOriginal(false)
  }, [])

  const handleRemoveItem = useCallback((idx: number) => {
    const current = batchRef.current
    const target = current[idx]
    if (!target) return
    revokeLoadedImage(target)
    const nextLength = current.length - 1
    setBatch((prev) => prev.filter((_, i) => i !== idx))
    setActiveIndex((cur) => Math.max(0, Math.min(cur, nextLength - 1)))
  }, [])

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
    }
  }, [])

  useEffect(() => {
    const myRunId = ++runIdRef.current
    if (!source) {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current)
        resultUrlRef.current = null
      }
      setResult(null)
      setBusy(false)
      return
    }

    const timer = window.setTimeout(async () => {
      if (myRunId !== runIdRef.current) return
      setBusy(true)
      try {
        const res = await compressOne(source)
        if (myRunId !== runIdRef.current) return
        const url = URL.createObjectURL(res.blob)
        const prevUrl = resultUrlRef.current
        resultUrlRef.current = url
        setResult({ ...res, url })
        if (prevUrl) URL.revokeObjectURL(prevUrl)
        setError(null)
      } catch (err) {
        if (myRunId === runIdRef.current) {
          setError(
            err instanceof Error ? err.message : copyRef.current.compressionError,
          )
        }
      } finally {
        if (myRunId === runIdRef.current) setBusy(false)
      }
    }, 80)

    return () => {
      window.clearTimeout(timer)
    }
  }, [source, compressOne])

  const savingsBytes = source && result ? source.size - result.blob.size : 0
  const savingsPct =
    source && result && source.size > 0
      ? ((source.size - result.blob.size) / source.size) * 100
      : 0

  const outputFilename = source
    ? buildOutputFilename(
        source.name,
        result?.actualMime,
        result?.outputFormat ?? resolvedSourceFormat,
        Boolean(result?.keptOriginal),
      )
    : ''

  const downloadFormatLabel = result
    ? mimeToFormatMeta(result.actualMime, result.outputFormat).label
    : getChoiceLabel(formatChoice, copy.formatOptionOriginal)

  const handleDownload = () => {
    if (!source || !result) return
    downloadBlob(result.blob, outputFilename)
  }

  const updateSplitFromClientX = (clientX: number) => {
    const el = compareStageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplitPos(Math.max(0, Math.min(100, Math.round(pct))))
  }

  const formatHintText = (() => {
    if (formatChoice === 'original') {
      return copy.formatHintOriginal(
        source ? FORMAT_META[resolvedSourceFormat].label : undefined,
      )
    }
    if (formatChoice === 'image/webp') return copy.formatHintWebp
    if (formatChoice === 'image/jpeg') return copy.formatHintJpeg
    if (formatChoice === 'image/png') return copy.formatHintPng
    return copy.formatHintAvif
  })()

  return (
    <div className="space-y-4">
      {source && (
        <ImageDropzone
          multiple
          onFiles={handleFiles}
          compact
          currentImage={source}
          onClear={handleClearAll}
        />
      )}

      <BatchQueueBar
        items={batch}
        activeIndex={activeIndex}
        onSelect={setActiveIndex}
        onRemove={handleRemoveItem}
        onClearAll={handleClearAll}
        processItem={async (img) => {
          const res = await compressOne(img)
          const name = buildOutputFilename(
            img.name,
            res.actualMime,
            res.outputFormat,
            res.keptOriginal,
          )
          return { name, blob: res.blob }
        }}
        zipFilename={`compressed-batch-${batch.length}.zip`}
      />

      {error && (
        <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 pt-mono text-xs text-[var(--pt-danger)]">
          {error}
        </div>
      )}

      {source && (
        <>
          {result && (
            <ImageRelayBar
              currentToolId="image-compressor"
              disabled={busy}
              getOutputFiles={async () => {
                if (batch.length <= 1) {
                  return [
                    new File([result.blob], outputFilename, {
                      type: result.actualMime || result.outputFormat,
                    }),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const itemRes = i === activeIndex ? result : await compressOne(img)
                  const name = buildOutputFilename(
                    img.name,
                    itemRes.actualMime,
                    itemRes.outputFormat,
                    itemRes.keptOriginal,
                  )
                  files.push(
                    new File([itemRes.blob], name, {
                      type: itemRes.actualMime || itemRes.outputFormat,
                    }),
                  )
                }
                return files
              }}
            />
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.originalSize}
              value={formatBytes(source.size)}
              sub={`${source.width} × ${source.height} px · ${mimeToDisplayLabel(source.type, resolvedSourceFormat)}`}
            />
            <StatTile
              label={copy.compressedSize}
              value={result ? formatBytes(result.blob.size) : '…'}
              sub={
                result
                  ? `${result.width} × ${result.height} px · ${mimeToFormatMeta(result.actualMime, result.outputFormat).label}`
                  : copy.calculating
              }
            />
            <StatTile
              label={copy.sizeDelta}
              value={
                result
                  ? result.keptOriginal
                    ? '0.0%'
                    : `${savingsPct >= 0 ? '-' : '+'}${Math.abs(savingsPct).toFixed(1)}%`
                  : '…'
              }
              sub={
                result
                  ? result.keptOriginal
                    ? copy.keptOriginalSub
                    : savingsBytes >= 0
                      ? copy.savedBytes(formatBytes(savingsBytes))
                      : copy.largerBy(formatBytes(-savingsBytes))
                  : ''
              }
            />
            <StatTile
              label={copy.effectiveQuality}
              value={
                result?.keptOriginal
                  ? copy.keptOriginalValue
                  : isLosslessOutput
                    ? copy.lossless
                    : result
                      ? `${result.qualityUsed}%`
                      : `${quality}%`
              }
              sub={
                result?.keptOriginal
                  ? mimeToFormatMeta(result.actualMime, result.outputFormat).label
                  : hasValidTargetKb
                    ? result?.autoDownscaled
                      ? copy.targetCapDownscaled(String(parsedTargetKb))
                      : copy.targetCap(String(parsedTargetKb))
                    : isLosslessOutput
                      ? FORMAT_META['image/png'].label
                      : copy.manualSlider
              }
            />
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
        <div className={source ? '' : 'order-2 lg:order-1'}>
          <ToolPanel
            eyebrow={copy.compressionEyebrow}
            title={copy.encoderSettingsTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownload}
                disabled={!source || !result || busy}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {copy.download} {downloadFormatLabel}
                </span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <ToolField label={copy.outputFormat}>
                <div
                  role="radiogroup"
                  aria-label={copy.outputFormat}
                  className="grid grid-cols-5 gap-1"
                >
                  {FORMAT_CHOICES.map((choice) => {
                    const active = formatChoice === choice
                    const unavailable =
                      (choice === 'image/webp' && !webpSupported) ||
                      (choice === 'image/avif' && !avifSupported)
                    const label = getChoiceLabel(choice, copy.formatOptionOriginal)
                    return (
                      <button
                        key={choice}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-active={active}
                        disabled={unavailable}
                        title={
                          unavailable ? copy.unsupportedInBrowser(label) : undefined
                        }
                        onClick={() => setFormatChoice(choice)}
                        className="pt-tab cursor-pointer px-1.5 py-1.5 text-center pt-mono text-[0.72rem] font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                  {formatHintText}
                </p>
              </ToolField>

              {!isLosslessOutput && (
                <ToolField
                  label={copy.qualityLabel(quality)}
                  hint={hasValidTargetKb ? copy.overriddenByTarget : undefined}
                >
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={quality}
                    disabled={hasValidTargetKb}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)] disabled:opacity-45"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[
                      { label: copy.presetCompact, q: 55 },
                      { label: copy.presetBalanced, q: 78 },
                      { label: copy.presetHigh, q: 90 },
                    ].map((p) => {
                      const active = !hasValidTargetKb && quality === p.q
                      return (
                        <button
                          key={p.q}
                          type="button"
                          data-active={active}
                          onClick={() => {
                            setTargetKb('')
                            setQuality(p.q)
                          }}
                          className={`pt-tab cursor-pointer px-2 py-0.5 text-xs ${
                            active ? 'font-bold' : ''
                          }`}
                        >
                          {p.label}
                        </button>
                      )
                    })}
                  </div>
                </ToolField>
              )}

              <ToolField
                label={copy.targetSizeLabel}
                hint={isLosslessOutput ? copy.targetSizeHintPng : copy.targetSizeHint}
              >
                <div className="flex items-center gap-2">
                  <ToolInput
                    type="number"
                    min={10}
                    placeholder={copy.targetSizePlaceholder}
                    value={targetKb}
                    onChange={(e) => setTargetKb(e.target.value)}
                  />
                  {targetKb && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setTargetKb('')}
                    >
                      {copy.clear}
                    </ToolButton>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {TARGET_KB_PRESETS.map((preset) => {
                    const active = targetKb.trim() === preset.kb
                    return (
                      <button
                        key={preset.kb}
                        type="button"
                        data-active={active}
                        onClick={() => setTargetKb(active ? '' : preset.kb)}
                        className="pt-tab cursor-pointer px-2 py-0.5 pt-mono text-[0.72rem]"
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
                {hasValidTargetKb && (
                  <label className="mt-2 flex cursor-pointer items-start gap-2 text-xs text-[var(--pt-ink-soft)] select-none">
                    <input
                      type="checkbox"
                      checked={autoDownscaleTarget}
                      onChange={(e) => setAutoDownscaleTarget(e.target.checked)}
                      className="mt-0.5 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.autoDownscaleLabel}</span>
                  </label>
                )}
                {result?.targetMissed && (
                  <div
                    className="mt-2 flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-2.5 py-2 text-xs leading-relaxed text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {copy.targetMissedWarning(
                        String(parsedTargetKb),
                        autoDownscaleTarget,
                      )}
                    </span>
                  </div>
                )}
              </ToolField>

              <ToolField
                label={copy.maxDimensionLabel}
                hint={copy.maxDimensionHint}
              >
                <ToolSelect
                  value={maxDimMode}
                  onChange={(e) => setMaxDimMode(e.target.value as MaxDimMode)}
                >
                  <option value="0">
                    {source
                      ? copy.dimOriginal(source.width, source.height)
                      : copy.originalBadge}
                  </option>
                  <option value="2560">{copy.dim2560}</option>
                  <option value="1920">{copy.dim1920}</option>
                  <option value="1280">{copy.dim1280}</option>
                  <option value="800">{copy.dim800}</option>
                  <option value="512">{copy.dim512}</option>
                  <option value="custom">{copy.dimCustom}</option>
                </ToolSelect>
                {maxDimMode === 'custom' && (
                  <div className="mt-2 flex items-center gap-2">
                    <ToolInput
                      type="number"
                      min={16}
                      max={MAX_CANVAS_EDGE}
                      placeholder={copy.customMaxDimPlaceholder}
                      value={customMaxDim}
                      onChange={(e) => setCustomMaxDim(e.target.value)}
                    />
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">px</span>
                  </div>
                )}
              </ToolField>

              {resolvedSourceFormat === 'image/jpeg' && (
                <ToolField
                  label={copy.transparencyMatte}
                  hint={copy.transparencyMatteHint}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={matteColor}
                      onChange={(e) => setMatteColor(e.target.value)}
                      className="h-9 w-11 shrink-0 cursor-pointer border border-[var(--pt-border)]"
                    />
                    <ToolInput
                      value={matteColor}
                      onChange={(e) => setMatteColor(e.target.value)}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {MATTE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setMatteColor(hex)}
                        title={hex}
                        className={`flex cursor-pointer items-center gap-1 border px-2 py-0.5 pt-mono text-[0.7rem] ${
                          matteColor.toUpperCase() === hex
                            ? 'border-[var(--pt-accent)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] text-[var(--pt-ink-muted)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--pt-border)]"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{hex}</span>
                      </button>
                    ))}
                  </div>
                </ToolField>
              )}

              <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--pt-ink)] select-none">
                  <input
                    type="checkbox"
                    checked={keepOriginalIfLarger}
                    onChange={(e) => setKeepOriginalIfLarger(e.target.checked)}
                    className="mt-0.5 accent-[var(--pt-accent)]"
                  />
                  <span>
                    <span className="font-medium">{copy.keepOriginalIfLargerLabel}</span>
                    <span className="block text-[0.72rem] text-[var(--pt-ink-muted)]">
                      {copy.keepOriginalIfLargerHint}
                    </span>
                  </span>
                </label>

                <div className="flex items-start gap-2 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>
                    {result?.keptOriginal
                      ? copy.exifPreservedNotice
                      : copy.exifStrippedNotice}
                  </span>
                </div>

                {source && (
                  <div className="flex items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                    <span className="truncate pt-mono">
                      {copy.filenameLabel(outputFilename)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </ToolPanel>
        </div>

        <div className={source ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.liveCompareEyebrow}
            title={copy.liveCompareTitle}
            actions={
              source && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant={previewZoom === 'actual' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() =>
                      setPreviewZoom((z) => (z === 'fit' ? 'actual' : 'fit'))
                    }
                  >
                    {previewZoom === 'actual' ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {previewZoom === 'actual' ? copy.zoomFit : copy.zoomActual}
                    </span>
                  </ToolButton>

                  <ToolButton
                    variant={peekingOriginal ? 'primary' : 'secondary'}
                    size="sm"
                    onPointerDown={() => setPeekingOriginal(true)}
                    onPointerUp={() => setPeekingOriginal(false)}
                    onPointerLeave={() => setPeekingOriginal(false)}
                    onPointerCancel={() => setPeekingOriginal(false)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{copy.holdOriginal}</span>
                  </ToolButton>

                  <ToolBadge
                    tone={
                      busy
                        ? 'neutral'
                        : result?.keptOriginal
                          ? 'accent'
                          : savingsBytes >= 0
                            ? 'success'
                            : 'danger'
                    }
                  >
                    {busy
                      ? copy.encoding
                      : result?.keptOriginal
                        ? copy.keptOriginalBadge
                        : savingsBytes >= 0
                          ? copy.savedPercent(savingsPct.toFixed(1))
                          : copy.largerBadge(Math.abs(savingsPct).toFixed(1))}
                  </ToolBadge>
                </div>
              )
            }
          >
            {source ? (
              <div className="space-y-3">
                <CheckerboardStage
                  className={
                    previewZoom === 'actual'
                      ? 'min-h-[320px] max-h-[520px] items-start justify-start overflow-auto'
                      : 'min-h-[320px]'
                  }
                >
                  <div
                    ref={compareStageRef}
                    onPointerDown={(e) => {
                      if (peekingOriginal) return
                      draggingSplitRef.current = true
                      e.currentTarget.setPointerCapture(e.pointerId)
                      updateSplitFromClientX(e.clientX)
                    }}
                    onPointerMove={(e) => {
                      if (!draggingSplitRef.current) return
                      updateSplitFromClientX(e.clientX)
                    }}
                    onPointerUp={() => {
                      draggingSplitRef.current = false
                    }}
                    onPointerCancel={() => {
                      draggingSplitRef.current = false
                    }}
                    className={`relative inline-block touch-none overflow-hidden select-none ${
                      peekingOriginal ? 'cursor-default' : 'cursor-ew-resize'
                    } ${
                      previewZoom === 'actual'
                        ? 'max-w-none'
                        : 'max-h-[440px] max-w-full'
                    }`}
                  >
                    {/* Base: Compressed (or Original when peeking) */}
                    <img
                      src={peekingOriginal ? source.url : (result?.url ?? source.url)}
                      alt={
                        peekingOriginal
                          ? copy.originalPreviewAlt
                          : copy.compressedPreviewAlt
                      }
                      draggable={false}
                      className={
                        previewZoom === 'actual'
                          ? 'block max-w-none'
                          : 'block max-h-[440px] max-w-full object-contain'
                      }
                      style={
                        previewZoom === 'actual'
                          ? { width: source.width, height: source.height }
                          : undefined
                      }
                    />

                    {!peekingOriginal && (
                      <>
                        {/* Overlay: Original clipped to splitPos */}
                        <div
                          className="pointer-events-none absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                        >
                          <img
                            src={source.url}
                            alt={copy.originalPreviewAlt}
                            draggable={false}
                            className="block h-full w-full object-contain"
                          />
                        </div>
                        {/* Divider Line + Handle */}
                        <div
                          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                          style={{ left: `${splitPos}%` }}
                        >
                          <span className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)] shadow">
                            <MoveHorizontal className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </>
                    )}

                    {peekingOriginal ? (
                      <span className="pointer-events-none absolute top-2 left-2 bg-black/75 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                        {copy.viewingOriginalBadge} · {formatBytes(source.size)}
                      </span>
                    ) : (
                      <>
                        <span className="pointer-events-none absolute top-2 left-2 bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                          {copy.originalBadge} · {formatBytes(source.size)}
                        </span>
                        <span className="pointer-events-none absolute top-2 right-2 bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                          {copy.compressedBadge} ·{' '}
                          {result ? formatBytes(result.blob.size) : '…'}
                        </span>
                      </>
                    )}
                  </div>
                </CheckerboardStage>

                <div className="flex flex-wrap items-center gap-3">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label shrink-0">{copy.splitLabel(splitPos)}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    className="min-w-[140px] flex-1 accent-[var(--pt-accent)]"
                  />
                  <span className="hidden text-xs text-[var(--pt-ink-muted)] sm:inline">
                    {copy.dragHint}
                  </span>
                </div>
              </div>
            ) : (
              <ImageDropzone multiple onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
