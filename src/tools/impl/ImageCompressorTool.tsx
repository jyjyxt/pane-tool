import {
  AlertTriangle,
  Download,
  Eye,
  ImagePlus,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import {
  encodeCanvasWithCodecWorker,
  pngQualityToColorCount,
} from '#/tools/image/imageCodecClient'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  createSampleImageFile,
  detectAvifSupport,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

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

const CHECKERBOARD_STYLE = {
  backgroundColor: 'var(--pt-surface-alt)',
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const

const DEMO_PHOTO_URL = '/demo/tools/compressor-coast.webp'
const DEMO_ORIG_KB = 2480 // Representative 2.48 MB camera/phone photo size for landing demo

interface CompressorCopy {
  loadError: string
  compressionError: string
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  addImages: string
  clearAll: string
  relayedBadge: string
  trySampleBtn: string
  loadingSample: string
  satTargetTitle: string
  satTargetHint: string
  satQualityTitle: string
  demoOriginalLabel: string
  demoCompressedLabel: string
  download: string
  moreOptions: string
  outputFormat: string
  formatOptionOriginal: string
  formatHintOriginal: (resolvedLabel?: string) => string
  formatHintWebp: string
  formatHintJpeg: string
  formatHintPng: string
  formatHintAvif: string
  qualityShort: string
  qualityLabel: (q: number) => string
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
  proEngineLabel: string
  proEngineHint: string
  exifStrippedNotice: string
  exifPreservedNotice: string
  encoding: string
  savedPercent: (pct: string) => string
  keptOriginalBadge: string
  largerBadge: (pct: string) => string
  compressedPreviewAlt: string
  originalPreviewAlt: string
  originalBadge: string
  compressedBadge: string
  splitAria: string
  dragHint: string
  zoomFit: string
  zoomActual: string
  holdOriginal: string
  viewingOriginalBadge: string
  lossless: string
  targetActiveChip: (kb: string) => string
}

const COMPRESSOR_COPY: Record<LocaleId, CompressorCopy> = {
  en: {
    loadError: 'Failed to load image',
    compressionError: 'Compression failed',
    uploadCta: 'Upload or Drop Images',
    dropWhisper: 'Batch JPG, PNG, WebP · Paste with ⌘V · Free & no watermark',
    dropOverlayTitle: 'Release to compress images',
    addImages: 'Add',
    clearAll: 'Clear',
    relayedBadge: 'Relayed',
    trySampleBtn: 'Try with sample photo',
    loadingSample: 'Loading…',
    satTargetTitle: 'Target Size Cap',
    satTargetHint: 'Auto-fit under exact KB',
    satQualityTitle: 'Format & Quality',
    demoOriginalLabel: 'Original',
    demoCompressedLabel: 'Compressed',
    download: 'Download',
    moreOptions: 'Target KB & Resize',
    outputFormat: 'Output Format',
    formatOptionOriginal: 'Original',
    formatHintOriginal: (resolvedLabel) =>
      resolvedLabel
        ? `Keeps the source format (${resolvedLabel}) for maximum compatibility.`
        : 'Keeps each image’s original format when supported.',
    formatHintWebp: 'Recommended: typically 25–35% smaller than JPEG with transparency.',
    formatHintJpeg: 'Encoded with MozJPEG (progressive + optimized Huffman) for smaller universal photos.',
    formatHintPng: 'Smart palette quantization + OxiPNG under 100%; slide to 100% for pixel-exact lossless OxiPNG.',
    formatHintAvif: 'Smallest file size at high quality, powered by libavif WASM across all browsers.',
    qualityShort: 'Quality',
    qualityLabel: (q) => `Quality: ${q}%`,
    presetCompact: 'Compact',
    presetBalanced: 'Balanced',
    presetHigh: 'High',
    targetSizeLabel: 'Target Size Cap (KB)',
    targetSizeHint: 'Finds highest quality under cap',
    targetSizeHintPng: 'Auto-tunes PNG palette & dimensions under cap',
    targetSizePlaceholder: 'e.g. 200',
    clear: 'Clear',
    autoDownscaleLabel: 'Auto-shrink dimensions if quality alone cannot hit target',
    targetMissedWarning: (kb, autoDownscale) =>
      autoDownscale
        ? `Still above ${kb} KB even at minimum quality and size. Try WebP or a higher cap.`
        : `Even at minimum quality, output exceeds ${kb} KB. Enable auto-shrink or switch to WebP.`,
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
    transparencyMatte: 'Transparency Fill',
    transparencyMatteHint: 'Fills transparent pixels for JPEG',
    keepOriginalIfLargerLabel: 'Keep original file if output is larger',
    keepOriginalIfLargerHint: 'Prevents already-optimized files from growing',
    proEngineLabel: 'Pro WASM codecs (MozJPEG · OxiPNG · AVIF)',
    proEngineHint: 'Runs Squoosh-grade codecs in a Web Worker for smaller files and lossy PNG',
    exifStrippedNotice: 'Re-encoding automatically strips EXIF GPS and camera metadata.',
    exifPreservedNotice: 'Original file kept as-is (uncheck “Keep original” to strip EXIF).',
    encoding: 'Compressing…',
    savedPercent: (pct) => `-${pct}%`,
    keptOriginalBadge: 'Kept Original',
    largerBadge: (pct) => `+${pct}%`,
    compressedPreviewAlt: 'Compressed preview',
    originalPreviewAlt: 'Original preview',
    originalBadge: 'Original',
    compressedBadge: 'Compressed',
    splitAria: 'Original and compressed comparison position',
    dragHint: 'Drag across photo to inspect sharpness',
    zoomFit: 'Fit',
    zoomActual: '100%',
    holdOriginal: 'Original',
    viewingOriginalBadge: 'Original',
    lossless: 'Lossless',
    targetActiveChip: (kb) => `≤ ${kb} KB`,
  },
  'zh-CN': {
    loadError: '图片加载失败',
    compressionError: '压缩失败',
    uploadCta: '选择或拖入图片（支持批量）',
    dropWhisper: '支持 JPG、PNG、WebP、AVIF · ⌘V 直接粘贴 · 免费无水印',
    dropOverlayTitle: '松手即可开始压缩',
    addImages: '添加图片',
    clearAll: '清空',
    relayedBadge: '接力载入',
    trySampleBtn: '用示例图试一下',
    loadingSample: '载入中…',
    satTargetTitle: '指定体积上限',
    satTargetHint: '自动压到指定 KB 以内',
    satQualityTitle: '格式与画质',
    demoOriginalLabel: '原图',
    demoCompressedLabel: '压缩后',
    download: '下载',
    moreOptions: '目标 KB / 缩尺寸',
    outputFormat: '输出格式',
    formatOptionOriginal: '原格式',
    formatHintOriginal: (resolvedLabel) =>
      resolvedLabel
        ? `保持原图格式（${resolvedLabel}）输出，兼容性最稳妥。`
        : '尽量保持每张图片的原始格式输出。',
    formatHintWebp: '推荐：同画质比 JPG 省 25%–35%，且保留透明背景。',
    formatHintJpeg: '采用 MozJPEG 渐进式编码，兼容全平台且体积更小。',
    formatHintPng: '画质 <100% 启用调色板量化 + OxiPNG（类似 TinyPNG）；拉满 100% 为 OxiPNG 深度无损。',
    formatHintAvif: '极限压缩率，基于 libavif WASM 全浏览器可用。',
    qualityShort: '画质',
    qualityLabel: (q) => `画质 ${q}%`,
    presetCompact: '轻量',
    presetBalanced: '均衡',
    presetHigh: '高清',
    targetSizeLabel: '目标体积上限（KB）',
    targetSizeHint: '自动拟合最高画质',
    targetSizeHintPng: '自动拟合 PNG 调色板色数与尺寸',
    targetSizePlaceholder: '例如 200',
    clear: '清除',
    autoDownscaleLabel: '仅降画质不够时，自动缩小尺寸以达标',
    targetMissedWarning: (kb, autoDownscale) =>
      autoDownscale
        ? `已压至最低画质与尺寸仍大于 ${kb} KB，建议切换为 WebP 或放宽上限。`
        : `已压至最低画质仍大于 ${kb} KB，建议勾选「自动缩小尺寸」或切换为 WebP。`,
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
    keepOriginalIfLargerHint: '避免已优化图片越压越大',
    proEngineLabel: '深度压缩引擎（MozJPEG · OxiPNG · AVIF）',
    proEngineHint: '后台 Web Worker 运行专业 WASM 编码器，支持 PNG 深度压缩与全端 AVIF',
    exifStrippedNotice: '重编码时会自动清除 EXIF 定位与相机参数，外发更安心。',
    exifPreservedNotice: '已保留原文件（如需清除 EXIF 请取消勾选「保留原图」）。',
    encoding: '压缩中…',
    savedPercent: (pct) => `省 ${pct}%`,
    keptOriginalBadge: '已保留原图',
    largerBadge: (pct) => `+${pct}%`,
    compressedPreviewAlt: '压缩后预览',
    originalPreviewAlt: '原图预览',
    originalBadge: '原图',
    compressedBadge: '压缩后',
    splitAria: '原图与压缩后对比位置',
    dragHint: '在图片上左右拖动即可检查画质细节',
    zoomFit: '适应',
    zoomActual: '100%',
    holdOriginal: '看原图',
    viewingOriginalBadge: '原图',
    lossless: '无损',
    targetActiveChip: (kb) => `≤ ${kb} KB`,
  },
  ja: {
    loadError: '画像の読み込みに失敗しました',
    compressionError: '圧縮に失敗しました',
    uploadCta: '画像を選択 / ドロップ（複数可）',
    dropWhisper: 'JPG・PNG・WebP・AVIF 対応 · ⌘V 貼り付け · 無料＆透かしなし',
    dropOverlayTitle: 'ドロップして圧縮を開始',
    addImages: '追加',
    clearAll: 'クリア',
    relayedBadge: 'リレー読込',
    trySampleBtn: 'サンプル画像で試す',
    loadingSample: '読込中…',
    satTargetTitle: '目標サイズ指定',
    satTargetHint: '指定 KB 以下に自動調整',
    satQualityTitle: '形式・画質',
    demoOriginalLabel: '元画像',
    demoCompressedLabel: '圧縮後',
    download: '保存',
    moreOptions: '目標 KB・リサイズ',
    outputFormat: '出力形式',
    formatOptionOriginal: '元形式',
    formatHintOriginal: (resolvedLabel) =>
      resolvedLabel
        ? `元の形式（${resolvedLabel}）を維持します。`
        : '元画像の形式をそのまま維持します。',
    formatHintWebp: 'おすすめ：JPEG より 25〜35% 軽量で透過にも対応します。',
    formatHintJpeg: 'MozJPEG（プログレッシブ最適化）で高画質かつ軽量にエンコードします。',
    formatHintPng: '画質 100% 未満でパレット減色＋OxiPNG 圧縮、100% で可逆 OxiPNG 最適化を行います。',
    formatHintAvif: '最小サイズを実現。libavif WASM により全ブラウザで動作します。',
    qualityShort: '画質',
    qualityLabel: (q) => `画質 ${q}%`,
    presetCompact: '軽量',
    presetBalanced: '標準',
    presetHigh: '高画質',
    targetSizeLabel: '目標ファイルサイズ（KB）',
    targetSizeHint: '上限内の最高画質を自動探索',
    targetSizeHintPng: 'PNG のパレット色数と解像度を自動調整',
    targetSizePlaceholder: '例: 200',
    clear: 'クリア',
    autoDownscaleLabel: '画質調整だけで収まらない場合は解像度も自動縮小する',
    targetMissedWarning: (kb, autoDownscale) =>
      autoDownscale
        ? `最小画質・サイズでも ${kb} KB を超えています。WebP 切替か上限緩和をお試しください。`
        : `最小画質でも ${kb} KB を超えています。自動縮小を ON にするか WebP に切り替えてください。`,
    maxDimensionLabel: '最大辺の上限',
    maxDimensionHint: '比率を維持して縮小（拡大しません）',
    dimOriginal: (w, h) => `元のサイズ (${w} × ${h})`,
    dim2560: '2560 px（高解像度）',
    dim1920: '1920 px（Full HD）',
    dim1280: '1280 px（Web ヒーロー）',
    dim800: '800 px（ブログ / カード）',
    dim512: '512 px（アイコン / サムネ）',
    dimCustom: 'カスタム最大辺 (px)…',
    customMaxDimPlaceholder: '例: 1600',
    transparencyMatte: '透過部分の塗りつぶし色',
    transparencyMatteHint: 'JPEG の透過部分をこの色で塗りつぶします',
    keepOriginalIfLargerLabel: '圧縮後に大きくなる場合は元画像を維持',
    keepOriginalIfLargerHint: '最適化済み画像の容量増加を防ぎます',
    proEngineLabel: '高圧縮 WASM エンジン（MozJPEG・OxiPNG・AVIF）',
    proEngineHint: 'Web Worker 上で専用コーデックを実行し、PNG 減色圧縮と全ブラウザ AVIF に対応',
    exifStrippedNotice: '再エンコード時に EXIF 位置情報やカメラ情報は自動削除されます。',
    exifPreservedNotice: '元ファイルを維持中（EXIF 削除するにはチェックを外してください）。',
    encoding: '圧縮中…',
    savedPercent: (pct) => `-${pct}%`,
    keptOriginalBadge: '元画像維持',
    largerBadge: (pct) => `+${pct}%`,
    compressedPreviewAlt: '圧縮後のプレビュー',
    originalPreviewAlt: '元画像のプレビュー',
    originalBadge: '元画像',
    compressedBadge: '圧縮後',
    splitAria: '元画像と圧縮後の比較位置',
    dragHint: '画像上を左右にドラッグして鮮明さを比較できます',
    zoomFit: '全体',
    zoomActual: '100%',
    holdOriginal: '元画像',
    viewingOriginalBadge: '元画像',
    lossless: '可逆',
    targetActiveChip: (kb) => `≤ ${kb} KB`,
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
  codecLabel: string | null
  keptOriginal: boolean
  targetMissed: boolean
  autoDownscaled: boolean
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

function normalizeMime(mime: string | undefined): string {
  const lower = (mime || '').toLowerCase().trim()
  if (lower === 'image/jpg') return 'image/jpeg'
  return lower
}

function resolveTargetFormat(
  choice: CompressFormatChoice,
  sourceMime: string | undefined,
): EncodedFormat {
  if (choice !== 'original') {
    return choice
  }

  const normalized = normalizeMime(sourceMime)
  if (normalized === 'image/jpeg') return 'image/jpeg'
  if (normalized === 'image/png') return 'image/png'
  if (normalized === 'image/webp') return 'image/webp'
  if (normalized === 'image/avif') return 'image/avif'
  return 'image/webp'
}

function mimeToFormatMeta(mime: string | undefined, fallback: EncodedFormat) {
  const normalized = normalizeMime(mime)
  if (normalized === 'image/webp') return FORMAT_META['image/webp']
  if (normalized === 'image/jpeg') return FORMAT_META['image/jpeg']
  if (normalized === 'image/png') return FORMAT_META['image/png']
  if (normalized === 'image/avif') return FORMAT_META['image/avif']
  return FORMAT_META[fallback]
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

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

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
  const [useWasmCodecs, setUseWasmCodecs] = useState(true)
  const [matteColor, setMatteColor] = useState('#FFFFFF')
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const [result, setResult] = useState<CompressedResult | null>(null)
  const [splitPos, setSplitPos] = useState(50)
  const [demoSplit, setDemoSplit] = useState(48)
  const [previewZoom, setPreviewZoom] = useState<PreviewZoom>('fit')
  const [peekingOriginal, setPeekingOriginal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })
  const [error, setError] = useState<string | null>(null)

  const batchRef = useRef<LoadedImage[]>([])
  batchRef.current = batch
  const resultUrlRef = useRef<string | null>(null)
  resultUrlRef.current = result?.url ?? null
  const runIdRef = useRef(0)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const demoStageRef = useRef<HTMLDivElement | null>(null)
  const compareStageRef = useRef<HTMLDivElement | null>(null)
  const draggingDemoRef = useRef(false)
  const draggingSplitRef = useRef(false)
  const dragDepthRef = useRef(0)

  useEffect(() => {
    let active = true
    void Promise.all([detectWebpSupport(), detectAvifSupport()]).then(([webp, avif]) => {
      if (!active) return
      setWebpSupported(webp)
      setAvifSupported(avif)
    })
    return () => {
      active = false
    }
  }, [])

  const resolvedSourceFormat = resolveTargetFormat(formatChoice, source?.type)
  const isLosslessOutput =
    resolvedSourceFormat === 'image/png' && (!useWasmCodecs || quality >= 100)
  const showQualitySlider =
    resolvedSourceFormat !== 'image/png' || useWasmCodecs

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

  const encodeCandidate = useCallback(
    async (
      canvas: HTMLCanvasElement,
      targetFormat: EncodedFormat,
      qPercent: number,
      probeOnly: boolean,
    ): Promise<{ blob: Blob; codecLabel: string | null; usedWasm: boolean }> => {
      const clampedQ = Math.max(5, Math.min(100, Math.round(qPercent)))
      const mustUseWasm =
        (targetFormat === 'image/avif' && !avifSupported) ||
        (targetFormat === 'image/webp' && !webpSupported)
      const preferWasm = useWasmCodecs || mustUseWasm

      if (preferWasm) {
        try {
          if (targetFormat === 'image/png') {
            const pngColors = pngQualityToColorCount(clampedQ)
            const blob = await encodeCanvasWithCodecWorker(canvas, 'image/png', {
              quality: clampedQ,
              pngColors,
              skipOxipng: probeOnly && pngColors > 0,
              oxipngLevel: probeOnly ? 1 : 2,
            })
            const codecLabel =
              pngColors > 0 ? `PNG-${pngColors} + OxiPNG` : 'OxiPNG'
            return { blob, codecLabel, usedWasm: true }
          }

          if (targetFormat === 'image/jpeg') {
            const blob = await encodeCanvasWithCodecWorker(canvas, 'image/jpeg', {
              quality: clampedQ,
              matteColor,
            })
            return { blob, codecLabel: 'MozJPEG', usedWasm: true }
          }

          if (targetFormat === 'image/webp') {
            const blob = await encodeCanvasWithCodecWorker(canvas, 'image/webp', {
              quality: clampedQ,
              fast: probeOnly,
            })
            return { blob, codecLabel: 'WebP WASM', usedWasm: true }
          }

          const blob = await encodeCanvasWithCodecWorker(canvas, 'image/avif', {
            quality: clampedQ,
            fast: probeOnly,
          })
          return { blob, codecLabel: 'AVIF WASM', usedWasm: true }
        } catch (err) {
          if (mustUseWasm) throw err
          // Graceful fallback to native Canvas encoder when WASM fails
        }
      }

      const nativeBlob = await canvasToBlob(
        canvas,
        targetFormat,
        targetFormat === 'image/png' ? 1 : clampedQ / 100,
        matteColor,
      )
      return { blob: nativeBlob, codecLabel: null, usedWasm: false }
    },
    [avifSupported, webpSupported, useWasmCodecs, matteColor],
  )

  const compressOne = useCallback(
    async (img: LoadedImage): Promise<Omit<CompressedResult, 'url'>> => {
      const targetFormat = resolveTargetFormat(formatChoice, img.type)
      const supportsQualitySearch =
        targetFormat !== 'image/png' || useWasmCodecs
      const targetBytes = hasValidTargetKb ? parsedTargetKb * 1024 : 0
      let { w, h } = computeInitialDimensions(img, effectiveMaxDimension)
      let canvas = renderCanvasAtSize(img, w, h)
      let chosenQuality = quality
      let encoded: { blob: Blob; codecLabel: string | null; usedWasm: boolean }
      let autoDownscaled = false

      if (hasValidTargetKb) {
        if (supportsQualitySearch) {
          const isAvifWasm =
            targetFormat === 'image/avif' && (useWasmCodecs || !avifSupported)
          const searchQuality = async (
            c: HTMLCanvasElement,
            loInit: number,
            hiInit: number,
            maxSteps: number,
          ) => {
            const hiTry = await encodeCandidate(c, targetFormat, hiInit, true)
            if (hiTry.blob.size <= targetBytes) {
              return { encoded: hiTry, q: hiInit, met: true }
            }
            const loTry = await encodeCandidate(c, targetFormat, loInit, true)
            if (loTry.blob.size > targetBytes) {
              return { encoded: loTry, q: loInit, met: false }
            }
            let lo = loInit
            let hi = hiInit
            let best = loTry
            let bestQ = loInit
            const steps = isAvifWasm ? Math.min(maxSteps, 4) : maxSteps
            for (let step = 0; step < steps && hi - lo > 2; step++) {
              const mid = Math.round((lo + hi) / 2)
              if (mid === lo || mid === hi) break
              const attempt = await encodeCandidate(c, targetFormat, mid, true)
              if (attempt.blob.size <= targetBytes) {
                best = attempt
                bestQ = mid
                lo = mid
              } else {
                hi = mid
              }
            }
            return { encoded: best, q: bestQ, met: true }
          }

          const hiStart = targetFormat === 'image/png' ? 99 : 95
          let search = await searchQuality(canvas, 6, hiStart, 6)
          encoded = search.encoded
          chosenQuality = search.q

          if (!search.met && autoDownscaleTarget) {
            const maxDownSteps = isAvifWasm ? 3 : 5
            for (
              let step = 0;
              step < maxDownSteps &&
              encoded.blob.size > targetBytes &&
              Math.max(w, h) > 64;
              step++
            ) {
              const ratio =
                Math.sqrt(targetBytes / Math.max(1, encoded.blob.size)) * 0.92
              const factor = Math.max(0.35, Math.min(0.85, ratio))
              const nextW = Math.max(1, Math.round(w * factor))
              const nextH = Math.max(1, Math.round(h * factor))
              if (nextW === w && nextH === h) break
              w = nextW
              h = nextH
              canvas = renderCanvasAtSize(img, w, h)
              autoDownscaled = true

              search = await searchQuality(canvas, 12, 92, 4)
              encoded = search.encoded
              chosenQuality = search.q
              if (search.met) break
            }
          }

          // Final high-efficiency pass on winning PNG/WebP/AVIF candidate
          if (
            encoded.usedWasm &&
            (targetFormat === 'image/png' || targetFormat === 'image/webp')
          ) {
            const polished = await encodeCandidate(
              canvas,
              targetFormat,
              chosenQuality,
              false,
            )
            if (polished.blob.size <= encoded.blob.size) {
              encoded = polished
            }
          }
        } else {
          encoded = await encodeCandidate(canvas, targetFormat, 100, false)
          if (encoded.blob.size > targetBytes && autoDownscaleTarget) {
            for (
              let step = 0;
              step < 6 && encoded.blob.size > targetBytes && Math.max(w, h) > 64;
              step++
            ) {
              const ratio =
                Math.sqrt(targetBytes / Math.max(1, encoded.blob.size)) * 0.9
              const factor = Math.max(0.35, Math.min(0.85, ratio))
              const nextW = Math.max(1, Math.round(w * factor))
              const nextH = Math.max(1, Math.round(h * factor))
              if (nextW === w && nextH === h) break
              w = nextW
              h = nextH
              canvas = renderCanvasAtSize(img, w, h)
              autoDownscaled = true
              encoded = await encodeCandidate(canvas, targetFormat, 100, false)
            }
          }
          chosenQuality = 100
        }
      } else {
        encoded = await encodeCandidate(
          canvas,
          targetFormat,
          supportsQualitySearch ? chosenQuality : 100,
          false,
        )
      }

      const blob = encoded.blob

      if (keepOriginalIfLarger && blob.size >= img.size && img.file.size > 0) {
        return {
          blob: img.file,
          width: img.width,
          height: img.height,
          qualityUsed: 100,
          outputFormat: targetFormat,
          actualMime: img.file.type || img.type,
          codecLabel: null,
          keptOriginal: true,
          targetMissed: hasValidTargetKb && img.file.size > targetBytes,
          autoDownscaled: false,
        }
      }

      return {
        blob,
        width: canvas.width,
        height: canvas.height,
        qualityUsed: supportsQualitySearch ? Math.round(chosenQuality) : 100,
        outputFormat: targetFormat,
        actualMime: blob.type || targetFormat,
        codecLabel: encoded.codecLabel,
        keptOriginal: false,
        targetMissed: hasValidTargetKb && blob.size > targetBytes,
        autoDownscaled,
      }
    },
    [
      formatChoice,
      useWasmCodecs,
      avifSupported,
      quality,
      effectiveMaxDimension,
      hasValidTargetKb,
      parsedTargetKb,
      autoDownscaleTarget,
      keepOriginalIfLarger,
      encodeCandidate,
    ],
  )

  const handleFiles = useCallback(
    async (files: File[], fromRelay = false) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      if (!fromRelay) {
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedLoaded(false)
      }
      const loaded: LoadedImage[] = []
      try {
        for (const f of valid) {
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
    },
    [relayTargetId],
  )

  const handleFilesRef = useRef(handleFiles)
  handleFilesRef.current = handleFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      setRelayedLoaded(true)
      void handleFilesRef.current(valid, true)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (!relayEnabled) return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        void handleFilesRef.current(pasted, false)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [relayEnabled])

  const handleClearAll = useCallback(() => {
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    setBatch([])
    setActiveIndex(0)
    setPeekingOriginal(false)
    setRelayedLoaded(false)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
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

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setError(null)
    try {
      const res = await fetch(DEMO_PHOTO_URL)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const sampleFile = new File([blob], 'sample-coastline.webp', {
        type: blob.type || 'image/webp',
      })
      await handleFiles([sampleFile], false)
    } catch {
      try {
        const fallback = await createSampleImageFile('scene')
        await handleFiles([fallback], false)
      } catch {
        setError(copyRef.current.loadError)
      }
    } finally {
      setLoadingSample(false)
    }
  }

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
    }, useWasmCodecs ? 140 : 80)

    return () => {
      window.clearTimeout(timer)
    }
  }, [source, compressOne, useWasmCodecs])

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

  const updateDemoSplitFromX = (clientX: number) => {
    const el = demoStageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = Math.min(94, Math.max(6, Math.round(((clientX - rect.left) / rect.width) * 100)))
    setDemoSplit(pct)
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

  // Live preview estimate for the landing showcase pill when user tweaks format/quality/targetKB
  const demoEstimatedKb = (() => {
    if (hasValidTargetKb) return Math.min(DEMO_ORIG_KB, Math.round(parsedTargetKb * 0.94))
    const formatFactor =
      formatChoice === 'image/avif'
        ? 0.08
        : formatChoice === 'image/webp'
          ? 0.12
          : formatChoice === 'image/jpeg'
            ? useWasmCodecs
              ? 0.14
              : 0.17
            : formatChoice === 'image/png'
              ? useWasmCodecs && quality < 100
                ? 0.28
                : 0.52
              : 0.15
    const qFactor =
      formatChoice === 'image/png' && (!useWasmCodecs || quality >= 100)
        ? 1
        : 0.45 + (quality / 100) * 0.85
    return Math.max(24, Math.round(DEMO_ORIG_KB * formatFactor * qFactor))
  })()
  const demoSavedPct = Math.max(
    5,
    Math.min(98, Math.round(((DEMO_ORIG_KB - demoEstimatedKb) / DEMO_ORIG_KB) * 100)),
  )

  const hasAdvancedActive =
    hasValidTargetKb ||
    maxDimMode !== '0' ||
    !keepOriginalIfLarger ||
    !useWasmCodecs ||
    resolvedSourceFormat === 'image/jpeg'
  const showAdvancedDrawer = advancedOpen || Boolean(result?.targetMissed)

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) {
          setDraggingFile(false)
        }
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(Array.from(e.dataTransfer.files), false)
        }
      }}
    >
      {/* Hidden Multi-File Input (always reset after select) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) {
            void handleFiles(Array.from(list), false)
          }
          e.target.value = ''
        }}
      />

      {/* Full-Stage Drag Overlay */}
      {draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-bg)]/85 backdrop-blur-sm"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <p className="pt-display text-base font-bold text-[var(--pt-ink)]">
              {copy.dropOverlayTitle}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-auto flex max-w-2xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== STATE 1: WIDE LAYERED STUDIO COLLAGE ==================== */}
      {!source ? (
        <div className="relative overflow-x-clip py-2 sm:py-4 lg:my-auto">
          {/* Soft Theme-Harmonized Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[560px] -translate-x-[58%] -translate-y-1/2 rounded-full blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-soft)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[320px] w-[440px] -translate-x-[28%] -translate-y-[42%] rounded-full opacity-12 blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-2)' }}
          />

          <div className="relative mx-auto flex max-w-[1160px] items-center justify-center px-0 sm:px-2">
            {/* LEFT SATELLITE CARD: Interactive Target KB Presets */}
            <div className="relative z-10 -mr-4 hidden w-[192px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[212px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satTargetTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satTargetHint}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {TARGET_KB_PRESETS.map((preset) => {
                    const active = targetKb.trim() === preset.kb
                    return (
                      <button
                        key={preset.kb}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTargetKb(active ? '' : preset.kb)}
                        className={cn(
                          'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        ≤ {preset.label}
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample()}
                  className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>{loadingSample ? copy.loadingSample : copy.trySampleBtn}</span>
                </button>
              </div>
            </div>

            {/* CENTER HERO STAGE: Wide 4:3 Viewport-Adaptive Real Photo Compare */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 720px, calc(60svh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  ref={demoStageRef}
                  onPointerDown={(e) => {
                    draggingDemoRef.current = true
                    e.currentTarget.setPointerCapture(e.pointerId)
                    updateDemoSplitFromX(e.clientX)
                  }}
                  onPointerMove={(e) => {
                    if (!draggingDemoRef.current) return
                    updateDemoSplitFromX(e.clientX)
                  }}
                  onPointerUp={(e) => {
                    if (!draggingDemoRef.current) return
                    draggingDemoRef.current = false
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                  }}
                  onPointerCancel={() => {
                    draggingDemoRef.current = false
                  }}
                  className="relative aspect-[4/3] w-full cursor-ew-resize touch-pan-y select-none overflow-hidden border border-[var(--pt-border-subtle)]"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  <img
                    src={DEMO_PHOTO_URL}
                    alt={copy.compressedPreviewAlt}
                    draggable={false}
                    className="block h-full w-full object-cover"
                  />

                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - demoSplit}% 0 0)` }}
                  >
                    <img
                      src={DEMO_PHOTO_URL}
                      alt={copy.originalPreviewAlt}
                      draggable={false}
                      className="block h-full w-full object-cover"
                    />
                  </div>

                  {/* Clean Size Comparison Pills */}
                  <span
                    className="pointer-events-none absolute top-3 left-3 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoOriginalLabel} · 2.48 MB
                  </span>
                  <span
                    className="pointer-events-none absolute top-3 right-3 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoCompressedLabel} · {demoEstimatedKb} KB (-{demoSavedPct}%)
                  </span>

                  {/* Center split line & tactile knob */}
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_14px_rgba(0,0,0,0.34)]"
                    style={{ left: `${demoSplit}%` }}
                  >
                    <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-xs font-extrabold text-[var(--pt-ink)] shadow-lg">
                      ↔
                    </div>
                  </div>
                </div>
              </div>

              {/* Overlapping Floating Primary Upload Pill */}
              <div className="relative z-30 -mt-6 flex flex-col items-center">
                <ToolButton
                  variant="primary"
                  className="px-8 py-3.5 text-sm shadow-[0_16px_36px_rgba(0,0,0,0.18)]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{copy.uploadCta}</span>
                </ToolButton>
                <p className="mt-2.5 text-center text-xs text-[var(--pt-ink-muted)]">
                  {copy.dropWhisper}
                </p>
              </div>
            </div>

            {/* RIGHT SATELLITE CARD: Interactive Format & Quality Presets */}
            <div className="relative z-10 -ml-4 hidden w-[200px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[218px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satQualityTitle}</span>
                </div>

                {/* Format Pills */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    ['image/webp', 'image/avif', 'image/jpeg', 'image/png'] as const
                  ).map((choice) => {
                    const active = formatChoice === choice
                    const label = getChoiceLabel(choice, copy.formatOptionOriginal)
                    return (
                      <button
                        key={choice}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFormatChoice(choice)}
                        className={cn(
                          'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                {/* Quality Preset Pills */}
                <div className="mt-2.5 grid grid-cols-3 gap-1">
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
                        aria-pressed={active}
                        onClick={() => {
                          setTargetKb('')
                          setQuality(p.q)
                        }}
                        className={cn(
                          'cursor-pointer border px-1.5 py-1 text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {p.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Quick Preset Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            {(['100', '200'] as const).map((kb) => {
              const active = targetKb.trim() === kb
              return (
                <button
                  key={kb}
                  type="button"
                  onClick={() => setTargetKb(active ? '' : kb)}
                  className={cn(
                    'cursor-pointer border px-2.5 py-1 pt-mono text-xs font-semibold',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  ≤ {kb} KB
                </button>
              )
            })}
            <button
              type="button"
              disabled={loadingSample}
              onClick={() => void handleLoadSample()}
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {loadingSample ? copy.loadingSample : copy.trySampleBtn}
            </button>
          </div>
        </div>
      ) : (
        /* ==================== STATE 2: FULL-BREATH CANVAS + FLOATING DOCK ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Multi-Image Batch Queue Bar (renders automatically when batch.length > 1) */}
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

          {/* Compact Single-Row Top Strip (strict truncation + inline size delta) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.addImages}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClearAll}
                aria-label={copy.clearAll}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>

              <div className="flex min-w-0 items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span
                  title={source.name}
                  className="hidden max-w-[140px] truncate md:inline lg:max-w-[220px]"
                >
                  {source.name}
                </span>
                <span className="shrink-0 text-[var(--pt-ink-soft)]">
                  {formatBytes(source.size)} → {result ? formatBytes(result.blob.size) : '…'}
                </span>
              </div>

              <span
                className={cn(
                  'shrink-0 px-2 py-0.5 pt-mono text-[11px] font-bold',
                  busy
                    ? 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                    : result?.keptOriginal
                      ? 'bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                      : savingsBytes >= 0
                        ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                        : 'bg-[var(--pt-danger)]/15 text-[var(--pt-danger)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {busy
                  ? copy.encoding
                  : result?.keptOriginal
                    ? copy.keptOriginalBadge
                    : savingsBytes >= 0
                      ? copy.savedPercent(savingsPct.toFixed(1))
                      : copy.largerBadge(Math.abs(savingsPct).toFixed(1))}
              </span>

              {result?.codecLabel && !busy && !result.keptOriginal && (
                <span
                  className="hidden shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] sm:inline-block"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {result.codecLabel}
                </span>
              )}

              {relayedLoaded && (
                <span
                  className="hidden shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)] lg:inline-block"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.relayedBadge}
                </span>
              )}
            </div>

            {/* Zoom 100% + Hold-to-Compare Micro Pills */}
            <div className="flex shrink-0 items-center gap-1.5">
              <ToolButton
                variant={previewZoom === 'actual' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setPreviewZoom((z) => (z === 'fit' ? 'actual' : 'fit'))}
              >
                {previewZoom === 'actual' ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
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
                <span className="hidden sm:inline">{copy.holdOriginal}</span>
              </ToolButton>
            </div>
          </div>

          {/* Centerpiece Compare Canvas */}
          <div className="relative">
            <div
              className={cn(
                'relative flex overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:p-4',
                previewZoom === 'actual'
                  ? 'min-h-[340px] max-h-[min(580px,58svh)] items-start justify-start overflow-auto'
                  : 'min-h-[min(360px,50svh)] items-center justify-center sm:min-h-[min(450px,54svh)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div
                className={cn(
                  'flex w-full overflow-hidden p-0 sm:p-3',
                  previewZoom === 'actual'
                    ? 'items-start justify-start'
                    : 'items-center justify-center',
                )}
                style={{
                  borderRadius: 'calc(var(--pt-radius-card) * 0.65)',
                  ...CHECKERBOARD_STYLE,
                }}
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
                  onPointerUp={(e) => {
                    if (!draggingSplitRef.current) return
                    draggingSplitRef.current = false
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                  }}
                  onPointerCancel={() => {
                    draggingSplitRef.current = false
                  }}
                  className={cn(
                    'relative inline-block touch-pan-y overflow-hidden select-none',
                    peekingOriginal ? 'cursor-default' : 'cursor-ew-resize',
                    previewZoom === 'actual' ? 'max-w-none' : 'max-w-full',
                  )}
                >
                  <img
                    src={peekingOriginal ? source.url : (result?.url ?? source.url)}
                    alt={
                      peekingOriginal ? copy.originalPreviewAlt : copy.compressedPreviewAlt
                    }
                    draggable={false}
                    className={
                      previewZoom === 'actual'
                        ? 'block max-w-none'
                        : 'block max-h-[min(560px,56svh)] max-w-full object-contain'
                    }
                    style={
                      previewZoom === 'actual'
                        ? { width: source.width, height: source.height }
                        : undefined
                    }
                  />

                  {!peekingOriginal && (
                    <>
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

                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.34)]"
                        style={{ left: `${splitPos}%` }}
                      >
                        <span className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-lg">
                          <MoveHorizontal className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </>
                  )}

                  {peekingOriginal ? (
                    <span
                      className="pointer-events-none absolute top-2.5 left-2.5 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.viewingOriginalBadge} · {formatBytes(source.size)}
                    </span>
                  ) : (
                    <>
                      <span
                        className="pointer-events-none absolute top-2.5 left-2.5 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {copy.originalBadge} · {formatBytes(source.size)}
                      </span>
                      <span
                        className="pointer-events-none absolute top-2.5 right-2.5 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {copy.compressedBadge} · {result ? formatBytes(result.blob.size) : '…'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              <div
                className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Format Segmented Pill */}
                <div
                  role="radiogroup"
                  aria-label={copy.outputFormat}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {FORMAT_CHOICES.map((choice) => {
                    const active = formatChoice === choice
                    const label = getChoiceLabel(choice, copy.formatOptionOriginal)
                    return (
                      <button
                        key={choice}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setFormatChoice(choice)}
                        className={cn(
                          'cursor-pointer px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Inline Quality Slider or Target KB / Lossless Chip */}
                {hasValidTargetKb ? (
                  <button
                    type="button"
                    onClick={() => setAdvancedOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-2.5 py-1 pt-mono text-[11px] font-bold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <span>{copy.targetActiveChip(String(parsedTargetKb))}</span>
                    {result && !result.keptOriginal && showQualitySlider && (
                      <span className="opacity-75">· Q{result.qualityUsed}</span>
                    )}
                  </button>
                ) : !showQualitySlider ? (
                  <span
                    className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.lossless}
                  </span>
                ) : (
                  <div className="flex items-center gap-2 px-1">
                    <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
                      {isLosslessOutput
                        ? copy.lossless
                        : `${copy.qualityShort} ${quality}%`}
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={quality}
                      aria-label={copy.qualityLabel(quality)}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="w-20 accent-[var(--pt-accent)] sm:w-28"
                    />
                  </div>
                )}

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Expandable Target KB & Resize Drawer Toggle */}
                <ToolButton
                  variant={showAdvancedDrawer ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  aria-expanded={showAdvancedDrawer}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.moreOptions}</span>
                  {hasAdvancedActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                {/* Primary Download CTA */}
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!result || busy}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {copy.download} {downloadFormatLabel}
                  </span>
                </ToolButton>
              </div>
            </div>
          </div>

          {/* ==================== COMPACT EXPANDABLE POWER OPTIONS DRAWER ==================== */}
          {showAdvancedDrawer && (
            <div
              className="mx-auto max-w-4xl border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-3.5 shadow-sm sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Left: Target Size Cap (KB) */}
                <ToolField
                  label={copy.targetSizeLabel}
                  hint={isLosslessOutput ? copy.targetSizeHintPng : copy.targetSizeHint}
                >
                  <div className="flex items-center gap-2">
                    <ToolInput
                      size="sm"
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

                {/* Right: Max Edge Resize + JPEG Matte + Keep Original */}
                <div className="space-y-3">
                  <ToolField label={copy.maxDimensionLabel} hint={copy.maxDimensionHint}>
                    <ToolSelect
                      size="sm"
                      value={maxDimMode}
                      onChange={(e) => setMaxDimMode(e.target.value as MaxDimMode)}
                    >
                      <option value="0">
                        {copy.dimOriginal(source.width, source.height)}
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
                          size="sm"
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="color"
                          value={matteColor}
                          onChange={(e) => setMatteColor(e.target.value)}
                          className="h-7 w-8 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                        />
                        {MATTE_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setMatteColor(hex)}
                            className={cn(
                              'flex cursor-pointer items-center gap-1 border px-2 py-0.5 pt-mono text-[0.7rem]',
                              matteColor.toUpperCase() === hex
                                ? 'border-[var(--pt-accent)] text-[var(--pt-ink)]'
                                : 'border-[var(--pt-border)] text-[var(--pt-ink-muted)]',
                            )}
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

                  <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--pt-ink)] select-none">
                    <input
                      type="checkbox"
                      checked={useWasmCodecs}
                      onChange={(e) => setUseWasmCodecs(e.target.checked)}
                      className="mt-0.5 accent-[var(--pt-accent)]"
                    />
                    <span>
                      <span className="font-medium">{copy.proEngineLabel}</span>
                      <span className="block text-[0.72rem] text-[var(--pt-ink-muted)]">
                        {copy.proEngineHint}
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              {/* Compact format hint & EXIF notice footer */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5 text-[11.5px] text-[var(--pt-ink-muted)]">
                <span>{formatHintText}</span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>
                    {result?.keptOriginal ? copy.exifPreservedNotice : copy.exifStrippedNotice}
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* Subtle keyboard-accessible compare slider */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 px-1">
            <span className="text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={splitPos}
              aria-label={copy.splitAria}
              onChange={(e) => setSplitPos(Number(e.target.value))}
              className="w-28 accent-[var(--pt-accent)] sm:w-36"
            />
            <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
              {splitPos}%
            </span>
          </div>

          {/* Tool-to-Tool Relay Bar (preserved 100%) */}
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
        </div>
      )}
    </div>
  )
}
