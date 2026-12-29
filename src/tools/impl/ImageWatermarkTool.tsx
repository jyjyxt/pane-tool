import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  Grid2x2,
  ImagePlus,
  Move,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  createSampleImageFile,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

type AnchorPos =
  | 'tl'
  | 'tc'
  | 'tr'
  | 'ml'
  | 'c'
  | 'mr'
  | 'bl'
  | 'bc'
  | 'br'

type FontStyleId = 'sans' | 'serif' | 'mono' | 'display' | 'script'
type TilePattern = 'staggered' | 'grid'
type BlendModeId =
  | 'source-over'
  | 'overlay'
  | 'soft-light'
  | 'multiply'
  | 'screen'
  | 'difference'

type PresetId = 'corner' | 'proof' | 'badge' | 'center'
type DrawerTabId = 'style' | 'layout' | 'export'

const DEMO_PHOTO_URL = '/demo/tools/watermark-ceramics.webp'

const CHECKERBOARD_STYLE = {
  backgroundColor: 'var(--pt-surface-alt)',
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const

const FONT_STACKS: Record<FontStyleId, string> = {
  sans: 'Inter, ui-sans-serif, system-ui, -apple-system, "PingFang SC", sans-serif',
  serif: 'Georgia, "Times New Roman", "Songti SC", "Hiragino Mincho ProN", serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  display: 'Impact, "Arial Black", "Helvetica Neue", "PingFang SC", sans-serif',
  script: '"Shantell Sans", "Bradley Hand", "Segoe Script", cursive',
}

const ANCHORS: Array<{ id: AnchorPos; label: string }> = [
  { id: 'tl', label: '↖' },
  { id: 'tc', label: '↑' },
  { id: 'tr', label: '↗' },
  { id: 'ml', label: '←' },
  { id: 'c', label: '•' },
  { id: 'mr', label: '→' },
  { id: 'bl', label: '↙' },
  { id: 'bc', label: '↓' },
  { id: 'br', label: '↘' },
]

const ANGLE_QUICK_VALUES = [-45, -30, 0, 30, 45] as const
const MAX_TILE_STAMPS = 2500

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

function safeHexForColorInput(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback
}

function safeCanvasColor(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(hex.trim()) ? hex.trim() : fallback
}

function resolveBlobExt(blob: Blob, fallback: OutputImageFormat): string {
  const mime = blob.type as OutputImageFormat
  if (mime && mime in FORMAT_META) {
    return FORMAT_META[mime].ext
  }
  return FORMAT_META[fallback].ext
}

function stripFinalExt(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'image'
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

interface ImageWatermarkCopy {
  loadError: string
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  addImages: string
  clearAll: string
  relayedBadge: string
  trySampleBtn: string
  loadingSample: string
  defaultDemoWatermark: string
  satPresetsTitle: string
  satPresetsHint: string
  satModeTitle: string
  demoAlt: string
  demoModeBadgeSingle: string
  demoModeBadgeTiled: string
  download: string
  copyImage: string
  copied: string
  compareHold: string
  comparingOriginal: string
  moreOptions: string
  drawerTabStyle: string
  drawerTabLayout: string
  drawerTabExport: string
  closePanelAria: string
  singleShort: string
  tiledShort: string
  textShort: string
  logoShort: string
  quickTextPlaceholder: string
  presetsLabel: string
  presets: Record<PresetId, string>
  textStampTab: string
  logoTab: string
  watermarkTextLabel: string
  watermarkTextPlaceholder: string
  watermarkTextHint: string
  fontFamilyLabel: string
  fonts: Record<FontStyleId, string>
  fontWeightLabel: string
  weightBold: string
  weightRegular: string
  sizeLabel: (size: number) => string
  textColorLabel: string
  uploadLogo: string
  clearLogo: string
  logoWidthLabel: (pct: number) => string
  tiledLabel: string
  tilePatternLabel: string
  tileStaggered: string
  tileGrid: string
  tileDensityLabel: (pct: number) => string
  anchorLabel: string
  anchorNames: Record<AnchorPos, string>
  dragHint: string
  dragStageBadge: string
  customPosActive: string
  resetPos: string
  edgeMarginLabel: (margin: number) => string
  opacityShort: string
  opacityLabel: (opacity: number) => string
  angleLabel: (angle: number) => string
  blendModeLabel: string
  blendModes: Record<BlendModeId, string>
  dropShadowLabel: string
  strokeLabel: string
  strokeColorLabel: string
  bgBadgeLabel: string
  bgBadgeColorLabel: string
  outputFormatAria: string
  qualityLabel: (q: number) => string
  previewAlt: string
  originalAlt: string
  localPrivacyFooter: string
}

const IMAGE_WATERMARK_COPY: Record<LocaleId, ImageWatermarkCopy> = {
  en: {
    loadError: 'Failed to load image',
    uploadCta: 'Upload or Drop Images',
    dropWhisper: 'Batch JPG, PNG, WebP · Text & Logo · Diagonal tiling · ⌘V paste · Free',
    dropOverlayTitle: 'Release to add watermark',
    addImages: 'Add',
    clearAll: 'Clear',
    relayedBadge: 'Relayed',
    trySampleBtn: 'Try with sample photo',
    loadingSample: 'Loading…',
    defaultDemoWatermark: '© STUDIO ARCHIVE',
    satPresetsTitle: 'Style Presets',
    satPresetsHint: 'Live preview on stage',
    satModeTitle: 'Layout & Opacity',
    demoAlt: 'Sample ceramics portfolio photo with watermark preview',
    demoModeBadgeSingle: 'Single Stamp',
    demoModeBadgeTiled: 'Diagonal Tiled',
    download: 'Download',
    copyImage: 'Copy',
    copied: 'Copied',
    compareHold: 'Original',
    comparingOriginal: 'Original',
    moreOptions: 'Style & Export',
    drawerTabStyle: 'Style',
    drawerTabLayout: 'Layout',
    drawerTabExport: 'Effects & Export',
    closePanelAria: 'Close style panel',
    singleShort: 'Single',
    tiledShort: 'Tiled',
    textShort: 'Text',
    logoShort: 'Logo',
    quickTextPlaceholder: '© Your Brand',
    presetsLabel: 'Quick Presets',
    presets: {
      corner: 'Corner Brand',
      proof: 'Diagonal Proof',
      badge: 'Subtle Badge',
      center: 'Center Stamp',
    },
    textStampTab: 'Text Stamp',
    logoTab: 'Image / Logo',
    watermarkTextLabel: 'Watermark Text (multi-line)',
    watermarkTextPlaceholder: '© Your Brand\nDO NOT REPOST',
    watermarkTextHint: 'Press Enter for multiple lines',
    fontFamilyLabel: 'Font Style',
    fonts: {
      sans: 'Clean Sans',
      serif: 'Editorial Serif',
      mono: 'Monospace',
      display: 'Bold Display',
      script: 'Handwritten',
    },
    fontWeightLabel: 'Weight',
    weightBold: 'Bold',
    weightRegular: 'Regular',
    sizeLabel: (size) => `Size: ${size}`,
    textColorLabel: 'Text Color',
    uploadLogo: 'Upload PNG / SVG Logo',
    clearLogo: 'Remove logo',
    logoWidthLabel: (pct) => `Logo Width: ${pct}%`,
    tiledLabel: 'Repeat / Tile across image',
    tilePatternLabel: 'Tile Pattern',
    tileStaggered: 'Staggered',
    tileGrid: 'Straight Grid',
    tileDensityLabel: (pct) => `Repeat Density: ${pct}%`,
    anchorLabel: 'Anchor',
    anchorNames: {
      tl: 'Top Left',
      tc: 'Top Center',
      tr: 'Top Right',
      ml: 'Middle Left',
      c: 'Center',
      mr: 'Middle Right',
      bl: 'Bottom Left',
      bc: 'Bottom Center',
      br: 'Bottom Right',
    },
    dragHint: 'Drag directly on the image to position freely.',
    dragStageBadge: 'Drag to position',
    customPosActive: 'Custom position',
    resetPos: 'Snap to anchor',
    edgeMarginLabel: (margin) => `Edge Margin: ${margin}`,
    opacityShort: 'Opacity',
    opacityLabel: (opacity) => `Opacity: ${opacity}%`,
    angleLabel: (angle) => `Angle: ${angle}°`,
    blendModeLabel: 'Blend Mode',
    blendModes: {
      'source-over': 'Normal',
      overlay: 'Overlay',
      'soft-light': 'Soft Light',
      multiply: 'Multiply',
      screen: 'Screen',
      difference: 'Difference',
    },
    dropShadowLabel: 'Drop shadow',
    strokeLabel: 'Outline stroke',
    strokeColorLabel: 'Outline Color',
    bgBadgeLabel: 'Contrast backdrop pill',
    bgBadgeColorLabel: 'Backdrop Color',
    outputFormatAria: 'Output Format',
    qualityLabel: (q) => `Quality: ${q}%`,
    previewAlt: 'Watermarked preview',
    originalAlt: 'Original image',
    localPrivacyFooter: '100% local in your browser — originals & IDs never leave your device.',
  },
  'zh-CN': {
    loadError: '图片加载失败',
    uploadCta: '选择或拖入图片（支持批量）',
    dropWhisper: '支持文字与 Logo 水印 · 全图防盗斜铺 · 批量打包 ZIP · ⌘V 粘贴 · 免费',
    dropOverlayTitle: '松手即可添加水印',
    addImages: '添加图片',
    clearAll: '清空',
    relayedBadge: '接力载入',
    trySampleBtn: '用示例图试一下',
    loadingSample: '载入中…',
    defaultDemoWatermark: '© 仅供审核 禁止盗图',
    satPresetsTitle: '一键水印风格',
    satPresetsHint: '点击实时预览效果',
    satModeTitle: '排布与透明度',
    demoAlt: '带实时水印预览的陶瓷静物示例图',
    demoModeBadgeSingle: '单印章模式',
    demoModeBadgeTiled: '全图防盗斜铺',
    download: '下载',
    copyImage: '复制',
    copied: '已复制',
    compareHold: '看原图',
    comparingOriginal: '原图',
    moreOptions: '样式 / 导出',
    drawerTabStyle: '文字/Logo',
    drawerTabLayout: '位置与角度',
    drawerTabExport: '特效与导出',
    closePanelAria: '收起样式面板',
    singleShort: '单印章',
    tiledShort: '全图平铺',
    textShort: '文字',
    logoShort: 'Logo',
    quickTextPlaceholder: '输入水印文字…',
    presetsLabel: '一键风格预设',
    presets: {
      corner: '角落品牌',
      proof: '全图防盗',
      badge: '半透底框',
      center: '居中印章',
    },
    textStampTab: '文字水印',
    logoTab: '图片 / Logo',
    watermarkTextLabel: '水印文字（支持换行多行）',
    watermarkTextPlaceholder: '© 你的品牌名\n仅供预览 请勿盗图',
    watermarkTextHint: '回车可输入多行文字',
    fontFamilyLabel: '字体风格',
    fonts: {
      sans: '现代无衬线',
      serif: '杂志衬线体',
      mono: '等宽代码体',
      display: '粗黑海报体',
      script: '手写签名风',
    },
    fontWeightLabel: '字重',
    weightBold: '粗体',
    weightRegular: '常规',
    sizeLabel: (size) => `字号：${size}`,
    textColorLabel: '文字颜色',
    uploadLogo: '上传 PNG / SVG Logo',
    clearLogo: '移除 Logo',
    logoWidthLabel: (pct) => `Logo 宽度：${pct}%`,
    tiledLabel: '全图平铺重复水印',
    tilePatternLabel: '平铺排布',
    tileStaggered: '交错斜铺',
    tileGrid: '整齐网格',
    tileDensityLabel: (pct) => `重复密度：${pct}%`,
    anchorLabel: '九宫格定位',
    anchorNames: {
      tl: '左上',
      tc: '上中',
      tr: '右上',
      ml: '左中',
      c: '正中',
      mr: '右中',
      bl: '左下',
      bc: '下中',
      br: '右下',
    },
    dragHint: '单印章模式下，可直接拖动图片自由定位水印。',
    dragStageBadge: '拖拽自由定位',
    customPosActive: '已使用自由拖拽定位',
    resetPos: '回到锚点',
    edgeMarginLabel: (margin) => `边缘间距：${margin}`,
    opacityShort: '透明',
    opacityLabel: (opacity) => `不透明度：${opacity}%`,
    angleLabel: (angle) => `旋转角度：${angle}°`,
    blendModeLabel: '混合模式',
    blendModes: {
      'source-over': '正常',
      overlay: '叠加 (Overlay)',
      'soft-light': '柔光 (Soft Light)',
      multiply: '正片叠底 (Multiply)',
      screen: '滤色 (Screen)',
      difference: '差值 (Difference)',
    },
    dropShadowLabel: '文字投影',
    strokeLabel: '高对比描边',
    strokeColorLabel: '描边颜色',
    bgBadgeLabel: '半透明底框',
    bgBadgeColorLabel: '底框颜色',
    outputFormatAria: '输出格式',
    qualityLabel: (q) => `导出质量：${q}%`,
    previewAlt: '水印合成预览',
    originalAlt: '原始图片',
    localPrivacyFooter: '100% 本地浏览器合成，证件与原图素材绝不上传服务器。',
  },
  ja: {
    loadError: '画像の読み込みに失敗しました',
    uploadCta: '画像を選択 / ドロップ（複数可）',
    dropWhisper: 'テキスト・ロゴ透かし · 全面斜めタイル · 一括 ZIP · ⌘V 貼付対応',
    dropOverlayTitle: 'ドロップして透かしを追加',
    addImages: '追加',
    clearAll: 'クリア',
    relayedBadge: 'リレー読込',
    trySampleBtn: 'サンプル写真で試す',
    loadingSample: '読込中…',
    defaultDemoWatermark: '© STUDIO SAMPLE',
    satPresetsTitle: 'スタイルプリセット',
    satPresetsHint: 'クリックで即時プレビュー',
    satModeTitle: '配置・不透明度',
    demoAlt: '透かしプレビュー付きのサンプル写真',
    demoModeBadgeSingle: '単一スタンプ',
    demoModeBadgeTiled: '全面斜めタイル',
    download: '保存',
    copyImage: 'コピー',
    copied: '完了',
    compareHold: '元画像',
    comparingOriginal: '元画像',
    moreOptions: '詳細設定',
    drawerTabStyle: '文字・ロゴ',
    drawerTabLayout: '配置・角度',
    drawerTabExport: '効果・出力',
    closePanelAria: '設定パネルを閉じる',
    singleShort: '単一',
    tiledShort: 'タイル',
    textShort: '文字',
    logoShort: 'ロゴ',
    quickTextPlaceholder: '透かし文字を入力…',
    presetsLabel: 'クイックプリセット',
    presets: {
      corner: '角ブランド',
      proof: '全面保護タイル',
      badge: '背景バッジ',
      center: '中央スタンプ',
    },
    textStampTab: 'テキスト透かし',
    logoTab: '画像 / ロゴ',
    watermarkTextLabel: '透かしテキスト（複数行対応）',
    watermarkTextPlaceholder: '© ブランド名\n無断転載禁止',
    watermarkTextHint: 'Enter で改行できます',
    fontFamilyLabel: 'フォント',
    fonts: {
      sans: 'ゴシック / Sans',
      serif: '明朝 / Serif',
      mono: '等幅 / Mono',
      display: '極太ディスプレイ',
      script: '手書き風',
    },
    fontWeightLabel: '太さ',
    weightBold: '太字',
    weightRegular: '標準',
    sizeLabel: (size) => `サイズ：${size}`,
    textColorLabel: '文字色',
    uploadLogo: 'PNG / SVG ロゴを選択',
    clearLogo: 'ロゴを削除',
    logoWidthLabel: (pct) => `ロゴ幅：${pct}%`,
    tiledLabel: '画像全体にタイル繰り返し',
    tilePatternLabel: 'タイル配列',
    tileStaggered: '千鳥配置',
    tileGrid: '格子グリッド',
    tileDensityLabel: (pct) => `繰り返し密度：${pct}%`,
    anchorLabel: '配置位置',
    anchorNames: {
      tl: '左上',
      tc: '上中央',
      tr: '右上',
      ml: '左中央',
      c: '中央',
      mr: '右中央',
      bl: '左下',
      bc: '下中央',
      br: '右下',
    },
    dragHint: '単一モードでは画像上をドラッグして自由に配置できます。',
    dragStageBadge: 'ドラッグで自由配置',
    customPosActive: 'ドラッグ位置を使用中',
    resetPos: 'アンカーに戻す',
    edgeMarginLabel: (margin) => `余白マージン：${margin}`,
    opacityShort: '不透明',
    opacityLabel: (opacity) => `不透明度：${opacity}%`,
    angleLabel: (angle) => `角度：${angle}°`,
    blendModeLabel: '描画モード',
    blendModes: {
      'source-over': '通常',
      overlay: 'オーバーレイ',
      'soft-light': 'ソフトライト',
      multiply: '乗算',
      screen: 'スクリーン',
      difference: '差の絶対値',
    },
    dropShadowLabel: 'ドロップシャドウ',
    strokeLabel: '縁取りアウトライン',
    strokeColorLabel: '縁取り色',
    bgBadgeLabel: '背景バッジ枠',
    bgBadgeColorLabel: '背景色',
    outputFormatAria: '出力形式',
    qualityLabel: (q) => `画質：${q}%`,
    previewAlt: '透かし合成プレビュー',
    originalAlt: '元画像',
    localPrivacyFooter: '完全ブラウザ完結 — 元画像や証明書が外部送信されることはありません。',
  },
}

export function ImageWatermarkTool() {
  const copy = useLocalizedCopy(IMAGE_WATERMARK_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [activePreset, setActivePreset] = useState<PresetId | null>('proof')
  const [mode, setMode] = useState<'text' | 'logo'>('text')
  const [text, setText] = useState('')
  const [fontStyle, setFontStyle] = useState<FontStyleId>('sans')
  const [fontWeight, setFontWeight] = useState<'700' | '400'>('700')
  const [logo, setLogo] = useState<LoadedImage | null>(null)

  const [tiled, setTiled] = useState(true)
  const [tilePattern, setTilePattern] = useState<TilePattern>('staggered')
  const [tileDensity, setTileDensity] = useState(50)

  const [anchor, setAnchor] = useState<AnchorPos>('br')
  const [customPos, setCustomPos] = useState<{ nx: number; ny: number } | null>(null)

  const [fontSize, setFontSize] = useState(34)
  const [logoScale, setLogoScale] = useState(22)
  const [color, setColor] = useState('#FFFFFF')
  const [opacity, setOpacity] = useState(36)
  const [angle, setAngle] = useState(-30)
  const [margin, setMargin] = useState(32)

  const [blendMode, setBlendMode] = useState<BlendModeId>('source-over')
  const [shadow, setShadow] = useState(true)
  const [strokeEnabled, setStrokeEnabled] = useState(false)
  const [strokeColor, setStrokeColor] = useState('#000000')
  const [bgBadge, setBgBadge] = useState(false)
  const [bgBadgeColor, setBgBadgeColor] = useState('#111111')

  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png')
  const [quality, setQuality] = useState(92)
  const [webpSupported, setWebpSupported] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState<DrawerTabId>('style')

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [comparing, setComparing] = useState(false)
  const [copiedImg, setCopiedImg] = useState(false)
  const [draggingStamp, setDraggingStamp] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })
  const [error, setError] = useState<string | null>(null)

  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch
  const logoRef = useRef<LoadedImage | null>(logo)
  logoRef.current = logo
  const previewUrlRef = useRef<string | null>(previewUrl)
  const renderRunIdRef = useRef(0)
  const previewImgRef = useRef<HTMLImageElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)

  useEffect(() => {
    let active = true
    void detectWebpSupport().then((supported) => {
      if (!active) return
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      renderRunIdRef.current += 1
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      revokeLoadedImage(logoRef.current)
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
  }, [])

  const applyPreset = (id: PresetId) => {
    setActivePreset(id)
    setCustomPos(null)
    if (id === 'corner') {
      setTiled(false)
      setAnchor('br')
      setAngle(0)
      setOpacity(75)
      setFontSize(34)
      setFontStyle('sans')
      setFontWeight('700')
      setColor('#FFFFFF')
      setShadow(true)
      setStrokeEnabled(false)
      setBgBadge(false)
      setBlendMode('source-over')
      setMargin(32)
    } else if (id === 'proof') {
      setTiled(true)
      setTilePattern('staggered')
      setTileDensity(50)
      setAngle(-30)
      setOpacity(36)
      setFontSize(34)
      setFontStyle('sans')
      setFontWeight('700')
      setColor('#FFFFFF')
      setShadow(true)
      setStrokeEnabled(false)
      setBgBadge(false)
      setBlendMode('source-over')
    } else if (id === 'badge') {
      setTiled(false)
      setAnchor('bl')
      setAngle(0)
      setOpacity(88)
      setFontSize(28)
      setFontStyle('mono')
      setFontWeight('700')
      setColor('#FFFFFF')
      setShadow(false)
      setStrokeEnabled(false)
      setBgBadge(true)
      setBgBadgeColor('#111111')
      setBlendMode('source-over')
      setMargin(28)
    } else if (id === 'center') {
      setTiled(false)
      setAnchor('c')
      setAngle(-18)
      setOpacity(45)
      setFontSize(72)
      setFontStyle('display')
      setFontWeight('700')
      setColor('#FFFFFF')
      setShadow(false)
      setStrokeEnabled(true)
      setStrokeColor('#000000')
      setBgBadge(false)
      setBlendMode('overlay')
    }
  }

  const handleToggleTiled = (next: boolean) => {
    setActivePreset(null)
    setTiled(next)
    if (next && angle === 0) {
      setAngle(-30)
    } else if (!next && angle === -30) {
      setAngle(0)
    }
  }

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
        if (wasEmpty) {
          setActiveIndex(0)
          // Seed editable default text on first upload so user immediately sees the stamp
          setText((prev) => (prev.trim() ? prev : copyRef.current.defaultDemoWatermark))
        }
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

  const handleRemoveBatchItem = useCallback((idx: number) => {
    const current = batchRef.current
    const removed = current[idx]
    if (!removed) return
    revokeLoadedImage(removed)
    const nextLength = current.length - 1
    setBatch((prev) => prev.filter((_, i) => i !== idx))
    setActiveIndex((cur) => Math.max(0, Math.min(cur, Math.max(0, nextLength - 1))))
  }, [])

  const handleClearBatch = useCallback(() => {
    renderRunIdRef.current += 1
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setBatch([])
    setActiveIndex(0)
    setCustomPos(null)
    setPreviewUrl(null)
    setOutBlob(null)
    setComparing(false)
    setRelayedLoaded(false)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setError(null)
    try {
      const res = await fetch(DEMO_PHOTO_URL)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const sampleFile = new File([blob], 'sample-ceramics.webp', {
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

  const handleLogoFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const loaded = await loadImageFromFile(file)
      const prevLogo = logoRef.current
      if (prevLogo) revokeLoadedImage(prevLogo)
      setLogo(loaded)
      setMode('logo')
    } catch {
      // Ignore unreadable logo
    }
  }

  const handleClearLogo = () => {
    if (logoRef.current) {
      revokeLoadedImage(logoRef.current)
    }
    setLogo(null)
  }

  const renderWatermarked = useCallback(
    async (img: LoadedImage): Promise<Blob> => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas 2D context unavailable')

      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, img.width, img.height)
      }
      ctx.drawImage(img.element, 0, 0)

      const normDim = Math.hypot(img.width, img.height) / Math.SQRT2
      const lines = text
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l, i, arr) => l.length > 0 || (arr.length > 1 && i > 0 && i < arr.length - 1))
      const hasText = mode === 'text' && lines.some((l) => l.trim().length > 0)
      const hasLogo = mode === 'logo' && Boolean(logo)

      if (!hasText && !hasLogo) {
        return canvasToBlob(canvas, format, quality / 100)
      }

      const scaledFont = Math.max(10, Math.round((fontSize * normDim) / 1000))
      const lineHeight = Math.round(scaledFont * 1.24)
      const fontDecl = `${fontWeight} ${scaledFont}px ${FONT_STACKS[fontStyle]}`
      const safeFill = safeCanvasColor(color, '#ffffff')
      const safeStroke = safeCanvasColor(strokeColor, '#000000')
      const safeBadge = safeCanvasColor(bgBadgeColor, '#111111')

      let contentW = 120
      let contentH = 40
      let logoW = 0
      let logoH = 0

      if (hasText) {
        ctx.save()
        ctx.font = fontDecl
        let maxW = 0
        for (const line of lines) {
          const w = ctx.measureText(line || ' ').width
          if (w > maxW) maxW = w
        }
        ctx.restore()
        contentW = Math.max(scaledFont, maxW)
        contentH = Math.max(scaledFont, lines.length * lineHeight)
      } else if (hasLogo && logo) {
        logoW = Math.max(16, (normDim * logoScale) / 100)
        logoH = (logoW * logo.height) / Math.max(1, logo.width)
        contentW = logoW
        contentH = logoH
      }

      const badgePadX = bgBadge ? Math.max(10, Math.round(scaledFont * 0.55)) : 0
      const badgePadY = bgBadge ? Math.max(6, Math.round(scaledFont * 0.34)) : 0
      const stampW = contentW + badgePadX * 2
      const stampH = contentH + badgePadY * 2

      const drawStampAt = (cx: number, cy: number, rotDeg: number) => {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate((rotDeg * Math.PI) / 180)
        ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity / 100))
        ctx.globalCompositeOperation = blendMode

        if (bgBadge) {
          ctx.save()
          ctx.fillStyle = safeBadge
          ctx.globalAlpha = Math.max(0.05, Math.min(1, (opacity / 100) * 0.72))
          drawRoundedRectPath(
            ctx,
            -stampW / 2,
            -stampH / 2,
            stampW,
            stampH,
            Math.max(6, Math.round(stampH * 0.24)),
          )
          ctx.fill()
          ctx.restore()
        }

        if (shadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.48)'
          ctx.shadowBlur = Math.max(4, Math.round(scaledFont * 0.22))
          ctx.shadowOffsetX = Math.max(1, Math.round(scaledFont * 0.05))
          ctx.shadowOffsetY = Math.max(1, Math.round(scaledFont * 0.05))
        }

        if (hasText) {
          ctx.font = fontDecl
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          const startY = -((lines.length - 1) * lineHeight) / 2

          if (strokeEnabled) {
            ctx.save()
            ctx.strokeStyle = safeStroke
            ctx.lineWidth = Math.max(2, Math.round(scaledFont * 0.09))
            ctx.lineJoin = 'round'
            ctx.miterLimit = 2
            for (let i = 0; i < lines.length; i++) {
              ctx.strokeText(lines[i], 0, startY + i * lineHeight)
            }
            ctx.restore()
          }

          ctx.fillStyle = safeFill
          for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], 0, startY + i * lineHeight)
          }
        } else if (hasLogo && logo) {
          ctx.drawImage(logo.element, -logoW / 2, -logoH / 2, logoW, logoH)
        }

        ctx.restore()
      }

      if (tiled) {
        const clampedDensity = Math.max(10, Math.min(100, tileDensity))
        const sparsity = (100 - clampedDensity) / 90
        const baseStepX = Math.max(stampW * 1.18, normDim * 0.1)
        const baseStepY = Math.max(stampH * 1.5, normDim * 0.08)
        let stepX = Math.max(28, Math.round(baseStepX + Math.max(stampW * 2.2, normDim * 0.36) * sparsity))
        let stepY = Math.max(24, Math.round(baseStepY + Math.max(stampH * 3.0, normDim * 0.28) * sparsity))

        const diag = Math.hypot(img.width, img.height)
        const span = diag + Math.max(stepX, stepY) * 2
        const estCols = Math.ceil(span / stepX) + 1
        const estRows = Math.ceil(span / stepY) + 1
        if (estCols * estRows > MAX_TILE_STAMPS) {
          const factor = Math.sqrt((estCols * estRows) / MAX_TILE_STAMPS)
          stepX = Math.ceil(stepX * factor)
          stepY = Math.ceil(stepY * factor)
        }

        ctx.save()
        ctx.translate(img.width / 2, img.height / 2)
        ctx.rotate((angle * Math.PI) / 180)
        const halfDiag = diag / 2
        let rowIdx = 0
        for (let y = -halfDiag - stepY; y <= halfDiag + stepY; y += stepY) {
          const staggerOffset =
            tilePattern === 'staggered' && rowIdx % 2 === 1 ? stepX / 2 : 0
          for (let x = -halfDiag - stepX; x <= halfDiag + stepX; x += stepX) {
            drawStampAt(x + staggerOffset, y, 0)
          }
          rowIdx += 1
        }
        ctx.restore()
      } else {
        let cx = img.width / 2
        let cy = img.height / 2

        if (customPos) {
          cx = Math.max(0, Math.min(1, customPos.nx)) * img.width
          cy = Math.max(0, Math.min(1, customPos.ny)) * img.height
        } else {
          const rad = (angle * Math.PI) / 180
          const absCos = Math.abs(Math.cos(rad))
          const absSin = Math.abs(Math.sin(rad))
          const rotW = stampW * absCos + stampH * absSin
          const rotH = stampW * absSin + stampH * absCos

          const m = Math.max(0, Math.round((margin * normDim) / 1000))
          const row = anchor[0]

          if (anchor === 'tl' || anchor === 'ml' || anchor === 'bl') {
            cx = Math.min(m + rotW / 2, img.width / 2)
          }
          if (anchor === 'tr' || anchor === 'mr' || anchor === 'br') {
            cx = Math.max(img.width - m - rotW / 2, img.width / 2)
          }
          if (row === 't') {
            cy = Math.min(m + rotH / 2, img.height / 2)
          }
          if (row === 'b') {
            cy = Math.max(img.height - m - rotH / 2, img.height / 2)
          }
        }

        drawStampAt(cx, cy, angle)
      }

      return canvasToBlob(canvas, format, quality / 100)
    },
    [
      mode,
      text,
      fontStyle,
      fontWeight,
      logo,
      tiled,
      tilePattern,
      tileDensity,
      anchor,
      customPos,
      fontSize,
      logoScale,
      color,
      opacity,
      angle,
      margin,
      blendMode,
      shadow,
      strokeEnabled,
      strokeColor,
      bgBadge,
      bgBadgeColor,
      format,
      quality,
    ],
  )

  useEffect(() => {
    const runId = ++renderRunIdRef.current
    if (!source) {
      setOutBlob(null)
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
      setPreviewUrl(null)
      return
    }

    const timer = window.setTimeout(async () => {
      try {
        const blob = await renderWatermarked(source)
        if (renderRunIdRef.current !== runId) return
        const url = URL.createObjectURL(blob)
        const oldUrl = previewUrlRef.current
        previewUrlRef.current = url
        setOutBlob(blob)
        setPreviewUrl(url)
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl)
        }
      } catch {
        // Ignore transient canvas errors
      }
    }, 50)

    return () => {
      window.clearTimeout(timer)
    }
  }, [source, renderWatermarked])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = resolveBlobExt(outBlob, format)
    const base = stripFinalExt(source.name)
    downloadBlob(outBlob, `${base}-watermarked.${ext}`)
  }

  const handleCopyImage = () => {
    if (!source || typeof navigator === 'undefined' || !navigator.clipboard?.write) return
    try {
      const pngPromise = (async () => {
        if (outBlob && outBlob.type === 'image/png') return outBlob
        const blob = outBlob ?? (await renderWatermarked(source))
        if (blob.type === 'image/png') return blob
        const imgUrl = URL.createObjectURL(blob)
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = reject
            el.src = imgUrl
          })
          const c = document.createElement('canvas')
          c.width = img.naturalWidth || source.width
          c.height = img.naturalHeight || source.height
          const cCtx = c.getContext('2d')
          if (!cCtx) return blob
          cCtx.drawImage(img, 0, 0)
          return await canvasToBlob(c, 'image/png', 1)
        } finally {
          URL.revokeObjectURL(imgUrl)
        }
      })()

      void navigator.clipboard
        .write([new ClipboardItem({ 'image/png': pngPromise })])
        .then(() => {
          setCopiedImg(true)
          window.setTimeout(() => setCopiedImg(false), 1800)
        })
        .catch(() => {
          // Ignore clipboard permission errors
        })
    } catch {
      // Ignore unsupported ClipboardItem environments
    }
  }

  const updateCustomPosFromPointer = (e: ReactPointerEvent<HTMLImageElement>) => {
    const el = previewImgRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width))
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height))
    setCustomPos({ nx, ny })
  }

  const handlePreviewPointerDown = (e: ReactPointerEvent<HTMLImageElement>) => {
    if (tiled || comparing) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDraggingStamp(true)
    updateCustomPosFromPointer(e)
  }

  const handlePreviewPointerMove = (e: ReactPointerEvent<HTMLImageElement>) => {
    if (!draggingStamp || tiled || comparing) return
    updateCustomPosFromPointer(e)
  }

  const handlePreviewPointerUp = (e: ReactPointerEvent<HTMLImageElement>) => {
    if (!draggingStamp) return
    setDraggingStamp(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const displaySrc = comparing && source ? source.url : (previewUrl ?? source?.url ?? null)
  const demoText = text.trim() || copy.defaultDemoWatermark

  const demoAnchorPositionClass = (() => {
    if (anchor === 'tl') return 'top-5 left-5'
    if (anchor === 'tc') return 'top-5 left-1/2 -translate-x-1/2'
    if (anchor === 'tr') return 'top-5 right-5'
    if (anchor === 'ml') return 'top-1/2 left-5 -translate-y-1/2'
    if (anchor === 'c') return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'
    if (anchor === 'mr') return 'top-1/2 right-5 -translate-y-1/2'
    if (anchor === 'bl') return 'bottom-9 left-5'
    if (anchor === 'bc') return 'bottom-9 left-1/2 -translate-x-1/2'
    return 'bottom-9 right-5'
  })()

  return (
    <div
      className="relative space-y-4"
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
      {/* Hidden Multi-File Input */}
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

      {/* Hidden Logo Input */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.currentTarget.value = ''
          void handleLogoFile(f)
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
        <div className="relative overflow-x-clip py-2 sm:py-4">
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
            {/* LEFT SATELLITE CARD: Interactive Style Presets + Sample */}
            <div className="relative z-10 -mr-4 hidden w-[196px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[216px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satPresetsTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satPresetsHint}
                </p>

                <div className="grid grid-cols-2 gap-1.5">
                  {(['proof', 'corner', 'badge', 'center'] as const).map((pid) => {
                    const active = activePreset === pid
                    return (
                      <button
                        key={pid}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyPreset(pid)}
                        className={cn(
                          'cursor-pointer border px-2 py-1 text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {copy.presets[pid]}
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

            {/* CENTER HERO STAGE: Wide 4:3 Live Watermark Preview on Ceramics Portfolio Shot */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 680px, calc(56vh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  className="relative aspect-[4/3] w-full overflow-hidden border border-[var(--pt-border-subtle)] select-none"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  <img
                    src={DEMO_PHOTO_URL}
                    alt={copy.demoAlt}
                    draggable={false}
                    className="block h-full w-full object-cover"
                  />

                  {/* Live Interactive Watermark Overlay */}
                  {tiled ? (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-24 flex flex-col justify-center gap-10"
                      style={{
                        transform: `rotate(${angle}deg)`,
                        opacity: Math.max(0.16, Math.min(0.95, opacity / 100 + 0.12)),
                      }}
                    >
                      {[0, 1, 2, 3, 4, 5].map((row) => (
                        <div
                          key={row}
                          className="flex items-center justify-center gap-10 whitespace-nowrap"
                          style={{
                            transform:
                              tilePattern === 'staggered' && row % 2 === 1
                                ? 'translateX(56px)'
                                : undefined,
                          }}
                        >
                          {[0, 1, 2, 3, 4].map((col) => (
                            <span
                              key={col}
                              className="text-sm font-bold tracking-wider text-white sm:text-base"
                              style={{
                                fontFamily: FONT_STACKS[fontStyle],
                                textShadow: shadow ? '0 1px 6px rgba(0,0,0,0.55)' : undefined,
                              }}
                            >
                              {demoText}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute whitespace-nowrap transition-all duration-200',
                        demoAnchorPositionClass,
                      )}
                      style={{
                        opacity: Math.max(0.2, Math.min(1, opacity / 100)),
                      }}
                    >
                      <span
                        className="inline-block tracking-wide"
                        style={{
                          transform: `rotate(${angle}deg)`,
                          fontFamily: FONT_STACKS[fontStyle],
                          fontWeight: Number(fontWeight),
                          fontSize:
                            fontSize >= 60 ? 'clamp(22px, 4vw, 34px)' : 'clamp(13px, 2vw, 18px)',
                          color: safeCanvasColor(color, '#ffffff'),
                          backgroundColor: bgBadge
                            ? `${safeCanvasColor(bgBadgeColor, '#111111')}cc`
                            : undefined,
                          padding: bgBadge ? '5px 12px' : undefined,
                          borderRadius: bgBadge ? '9999px' : undefined,
                          textShadow: shadow ? '0 2px 10px rgba(0,0,0,0.6)' : undefined,
                          WebkitTextStroke: strokeEnabled
                            ? `1px ${safeCanvasColor(strokeColor, '#000000')}`
                            : undefined,
                        }}
                      >
                        {demoText}
                      </span>
                    </div>
                  )}

                  {/* Top Corner Status Pills */}
                  <span
                    className="pointer-events-none absolute top-3 left-3 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {tiled ? copy.demoModeBadgeTiled : copy.demoModeBadgeSingle}
                  </span>
                  <span
                    className="pointer-events-none absolute top-3 right-3 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.opacityShort} {opacity}% · {angle}°
                  </span>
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

            {/* RIGHT SATELLITE CARD: Interactive Layout & Opacity Presets */}
            <div className="relative z-10 -ml-4 hidden w-[200px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[218px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satModeTitle}</span>
                </div>

                {/* Single vs Tiled Pills */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={!tiled}
                    onClick={() => handleToggleTiled(false)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                      !tiled
                        ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.singleShort}
                  </button>
                  <button
                    type="button"
                    aria-pressed={tiled}
                    onClick={() => handleToggleTiled(true)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                      tiled
                        ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.tiledShort}
                  </button>
                </div>

                {/* Opacity Quick Pills */}
                <div className="mt-2.5 grid grid-cols-3 gap-1">
                  {[30, 60, 85].map((op) => {
                    const active = Math.abs(opacity - op) <= 6
                    return (
                      <button
                        key={op}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setActivePreset(null)
                          setOpacity(op)
                        }}
                        className={cn(
                          'cursor-pointer border px-1.5 py-1 pt-mono text-[10.5px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {op}%
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Quick Preset Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            {(['proof', 'corner'] as const).map((pid) => {
              const active = activePreset === pid
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => applyPreset(pid)}
                  className={cn(
                    'cursor-pointer border px-3 py-1 text-xs font-semibold',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.presets[pid]}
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
          {/* Multi-Image Batch Queue Bar */}
          <BatchQueueBar
            items={batch}
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
            onRemove={handleRemoveBatchItem}
            onClearAll={handleClearBatch}
            processItem={async (img) => {
              const blob = await renderWatermarked(img)
              const ext = resolveBlobExt(blob, format)
              const base = stripFinalExt(img.name)
              return { name: `${base}-watermarked.${ext}`, blob }
            }}
            zipFilename={`watermarked-batch-${batch.length}.zip`}
          />

          {/* Compact Single-Row Top Strip */}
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
                onClick={handleClearBatch}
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
                  {source.width}×{source.height}
                </span>
              </div>

              {outBlob && (
                <span
                  className="shrink-0 bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[11px] font-bold text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {getImageFormatLabel(format)} · {formatBytes(outBlob.size)}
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

            {/* Right Micro Actions: Copy Image + Hold Original */}
            <div className="flex shrink-0 items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleCopyImage}
                disabled={!outBlob}
              >
                {copiedImg ? (
                  <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {copiedImg ? copy.copied : copy.copyImage}
                </span>
              </ToolButton>

              <ToolButton
                variant={comparing ? 'primary' : 'secondary'}
                size="sm"
                onPointerDown={() => setComparing(true)}
                onPointerUp={() => setComparing(false)}
                onPointerLeave={() => setComparing(false)}
                onPointerCancel={() => setComparing(false)}
                onBlur={() => setComparing(false)}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {comparing ? copy.comparingOriginal : copy.compareHold}
                </span>
              </ToolButton>
            </div>
          </div>

          {/* Centerpiece Interactive Watermark Stage (+ Side-by-Side Live Inspector when Style Panel is Open) */}
          <div
            className={cn(
              optionsOpen && 'grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_350px]',
            )}
          >
            {/* LEFT / FULL: Live Preview Canvas + Floating Hardware Pill Dock */}
            <div className={cn('relative', optionsOpen && 'sticky top-2 z-20 lg:top-4')}>
              <div
                className={cn(
                  'relative flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:p-4',
                  optionsOpen
                    ? 'min-h-[220px] sm:min-h-[300px] lg:min-h-[min(460px,56vh)]'
                    : 'min-h-[min(360px,50vh)] sm:min-h-[min(450px,54vh)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  className="relative flex w-full items-center justify-center overflow-hidden p-1 sm:p-3"
                  style={{
                    borderRadius: 'calc(var(--pt-radius-card) * 0.65)',
                    ...CHECKERBOARD_STYLE,
                  }}
                >
                  {displaySrc && (
                    <img
                      ref={previewImgRef}
                      src={displaySrc}
                      alt={comparing ? copy.originalAlt : copy.previewAlt}
                      draggable={false}
                      onPointerDown={handlePreviewPointerDown}
                      onPointerMove={handlePreviewPointerMove}
                      onPointerUp={handlePreviewPointerUp}
                      onPointerCancel={handlePreviewPointerUp}
                      className={cn(
                        'block max-w-full select-none object-contain',
                        optionsOpen
                          ? 'max-h-[34vh] lg:max-h-[min(520px,56vh)]'
                          : 'max-h-[min(560px,56vh)]',
                        !tiled && !comparing
                          ? draggingStamp
                            ? 'cursor-grabbing'
                            : 'cursor-grab'
                          : '',
                      )}
                    />
                  )}

                  {/* Subtle Status Pill */}
                  {comparing ? (
                    <span
                      className="pointer-events-none absolute top-2.5 left-2.5 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.comparingOriginal}
                    </span>
                  ) : !tiled ? (
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span
                        className="pointer-events-none inline-flex items-center gap-1 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <Move className="h-3 w-3" />
                        <span>{customPos ? copy.customPosActive : copy.dragStageBadge}</span>
                      </span>
                      {customPos && (
                        <button
                          type="button"
                          onClick={() => setCustomPos(null)}
                          className="inline-flex cursor-pointer items-center gap-1 bg-[var(--pt-surface-elevated)] px-2 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent)] shadow-sm"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>{copy.resetPos}</span>
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* ==================== FLOATING HARDWARE PILL DOCK ==================== */}
              <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
                <div
                  className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  {/* Text / Logo Segmented Pill */}
                  <div
                    role="radiogroup"
                    className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={mode === 'text'}
                      onClick={() => setMode('text')}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                        mode === 'text'
                          ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                          : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Type className="h-3 w-3" />
                      <span>{copy.textShort}</span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={mode === 'logo'}
                      onClick={() => setMode('logo')}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                        mode === 'logo'
                          ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                          : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Stamp className="h-3 w-3" />
                      <span>{copy.logoShort}</span>
                    </button>
                  </div>

                  {/* Inline Quick Text Input or Logo Picker */}
                  {mode === 'text' ? (
                    <ToolInput
                      size="sm"
                      value={text.replace(/\n/g, ' ')}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={copy.quickTextPlaceholder}
                      aria-label={copy.watermarkTextLabel}
                      className={cn(optionsOpen ? 'w-32 sm:w-40' : 'w-36 sm:w-48')}
                    />
                  ) : (
                    <div className="flex items-center gap-1">
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => logoInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span className="max-w-[110px] truncate">
                          {logo ? logo.name : copy.uploadLogo}
                        </span>
                      </ToolButton>
                      {logo && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={handleClearLogo}
                          aria-label={copy.clearLogo}
                        >
                          <X className="h-3.5 w-3.5" />
                        </ToolButton>
                      )}
                    </div>
                  )}

                  <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                  {/* Single / Tiled Toggle Pill */}
                  <div
                    role="radiogroup"
                    className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!tiled}
                      onClick={() => handleToggleTiled(false)}
                      className={cn(
                        'cursor-pointer px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                        !tiled
                          ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                          : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.singleShort}
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={tiled}
                      onClick={() => handleToggleTiled(true)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                        tiled
                          ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                          : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Grid2x2 className="h-3 w-3" />
                      <span>{copy.tiledShort}</span>
                    </button>
                  </div>

                  {/* Inline Opacity Slider */}
                  {!optionsOpen && (
                    <div className="hidden items-center gap-1.5 px-1 md:flex">
                      <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
                        {opacity}%
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={opacity}
                        aria-label={copy.opacityLabel(opacity)}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                        className="w-16 accent-[var(--pt-accent)] lg:w-20"
                      />
                    </div>
                  )}

                  <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                  {/* Expandable Pro Options Side Panel Toggle */}
                  <ToolButton
                    variant={optionsOpen ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setOptionsOpen((v) => !v)}
                    aria-expanded={optionsOpen}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>{copy.moreOptions}</span>
                  </ToolButton>

                  {/* Primary Download CTA */}
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={handleDownload}
                    disabled={!outBlob}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {copy.download} {getImageFormatLabel(format)}
                    </span>
                  </ToolButton>
                </div>
              </div>
            </div>

            {/* ==================== SIDE-BY-SIDE COMPACT TABBED INSPECTOR PANEL ==================== */}
            {optionsOpen && (
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3 shadow-sm sm:p-3.5"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Header: 3 Compact Tabs + Close */}
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
                  <div
                    role="tablist"
                    className="inline-flex flex-1 items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {(
                      [
                        ['style', copy.drawerTabStyle],
                        ['layout', copy.drawerTabLayout],
                        ['export', copy.drawerTabExport],
                      ] as const
                    ).map(([id, label]) => {
                      const active = drawerTab === id
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setDrawerTab(id)}
                          className={cn(
                            'flex-1 cursor-pointer px-2 py-1 text-center text-[11px] font-semibold transition-colors',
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

                  <button
                    type="button"
                    aria-label={copy.closePanelAria}
                    onClick={() => setOptionsOpen(false)}
                    className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quick Style Presets (always 1 click away at top) */}
                <div className="mb-3 grid grid-cols-2 gap-1.5">
                  {(['proof', 'corner', 'badge', 'center'] as const).map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      data-active={activePreset === pid}
                      onClick={() => applyPreset(pid)}
                      className="pt-tab cursor-pointer px-2 py-1 text-[11px]"
                    >
                      {copy.presets[pid]}
                    </button>
                  ))}
                </div>

                {/* TAB 1: Style (Text / Logo, Font, Size, Color, Opacity) */}
                {drawerTab === 'style' && (
                  <div className="space-y-3">
                    {mode === 'text' ? (
                      <>
                        <ToolField
                          label={copy.watermarkTextLabel}
                          hint={copy.watermarkTextHint}
                        >
                          <textarea
                            rows={2}
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder={copy.watermarkTextPlaceholder}
                            className="w-full resize-y border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-muted)] focus:border-[var(--pt-accent)] focus:outline-none"
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          />
                        </ToolField>

                        <div className="grid grid-cols-[1fr_92px] gap-2">
                          <ToolField label={copy.fontFamilyLabel}>
                            <ToolSelect
                              size="sm"
                              value={fontStyle}
                              onChange={(e) => setFontStyle(e.target.value as FontStyleId)}
                            >
                              {(['sans', 'serif', 'mono', 'display', 'script'] as const).map(
                                (fId) => (
                                  <option key={fId} value={fId}>
                                    {copy.fonts[fId]}
                                  </option>
                                ),
                              )}
                            </ToolSelect>
                          </ToolField>

                          <ToolField label={copy.fontWeightLabel}>
                            <ToolSelect
                              size="sm"
                              value={fontWeight}
                              onChange={(e) =>
                                setFontWeight(e.target.value as '700' | '400')
                              }
                            >
                              <option value="700">{copy.weightBold}</option>
                              <option value="400">{copy.weightRegular}</option>
                            </ToolSelect>
                          </ToolField>
                        </div>

                        <ToolField label={copy.sizeLabel(fontSize)}>
                          <input
                            type="range"
                            min={12}
                            max={140}
                            value={fontSize}
                            aria-label={copy.sizeLabel(fontSize)}
                            onChange={(e) => setFontSize(Number(e.target.value))}
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>

                        <ToolField label={copy.textColorLabel}>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={safeHexForColorInput(color, '#ffffff')}
                              aria-label={copy.textColorLabel}
                              onChange={(e) => setColor(e.target.value)}
                              className="h-8 w-9 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                            />
                            <ToolInput
                              size="sm"
                              value={color}
                              onChange={(e) => setColor(e.target.value)}
                            />
                          </div>
                        </ToolField>
                      </>
                    ) : (
                      <ToolField label={copy.logoWidthLabel(logoScale)}>
                        <input
                          type="range"
                          min={5}
                          max={70}
                          value={logoScale}
                          aria-label={copy.logoWidthLabel(logoScale)}
                          onChange={(e) => setLogoScale(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    )}

                    <ToolField label={copy.opacityLabel(opacity)}>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={opacity}
                        aria-label={copy.opacityLabel(opacity)}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>
                )}

                {/* TAB 2: Layout & Angle (Tile / Anchor, Margin, Rotation) */}
                {drawerTab === 'layout' && (
                  <div className="space-y-3">
                    <div
                      className="space-y-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-2.5"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <ToolToggle
                        checked={tiled}
                        onChange={handleToggleTiled}
                        label={copy.tiledLabel}
                      />

                      {tiled ? (
                        <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-2">
                          <ToolField label={copy.tilePatternLabel}>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                data-active={tilePattern === 'staggered'}
                                onClick={() => setTilePattern('staggered')}
                                className="pt-tab flex-1 cursor-pointer px-2 py-1 text-xs"
                              >
                                {copy.tileStaggered}
                              </button>
                              <button
                                type="button"
                                data-active={tilePattern === 'grid'}
                                onClick={() => setTilePattern('grid')}
                                className="pt-tab flex-1 cursor-pointer px-2 py-1 text-xs"
                              >
                                {copy.tileGrid}
                              </button>
                            </div>
                          </ToolField>

                          <ToolField label={copy.tileDensityLabel(tileDensity)}>
                            <input
                              type="range"
                              min={10}
                              max={100}
                              value={tileDensity}
                              aria-label={copy.tileDensityLabel(tileDensity)}
                              onChange={(e) => setTileDensity(Number(e.target.value))}
                              className="w-full accent-[var(--pt-accent)]"
                            />
                          </ToolField>
                        </div>
                      ) : (
                        <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-2">
                          <div className="grid grid-cols-[100px_1fr] items-start gap-2.5">
                            <ToolField label={copy.anchorLabel}>
                              <div className="grid grid-cols-3 gap-1">
                                {ANCHORS.map((a) => (
                                  <button
                                    key={a.id}
                                    type="button"
                                    onClick={() => {
                                      setAnchor(a.id)
                                      setCustomPos(null)
                                    }}
                                    data-active={!customPos && anchor === a.id}
                                    title={copy.anchorNames[a.id]}
                                    aria-label={copy.anchorNames[a.id]}
                                    className="pt-tab flex h-7 w-7 cursor-pointer items-center justify-center text-xs"
                                  >
                                    {a.label}
                                  </button>
                                ))}
                              </div>
                            </ToolField>

                            <ToolField label={copy.edgeMarginLabel(margin)}>
                              <input
                                type="range"
                                min={0}
                                max={150}
                                value={margin}
                                disabled={Boolean(customPos)}
                                aria-label={copy.edgeMarginLabel(margin)}
                                onChange={(e) => setMargin(Number(e.target.value))}
                                className="mt-2 w-full accent-[var(--pt-accent)] disabled:opacity-45"
                              />
                            </ToolField>
                          </div>
                          <p className="text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                            {copy.dragHint}
                          </p>
                        </div>
                      )}
                    </div>

                    <ToolField label={copy.angleLabel(angle)}>
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        value={angle}
                        aria-label={copy.angleLabel(angle)}
                        onChange={(e) => setAngle(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <div className="flex flex-wrap gap-1">
                      {ANGLE_QUICK_VALUES.map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          data-active={angle === deg}
                          onClick={() => setAngle(deg)}
                          className="pt-tab flex-1 cursor-pointer px-1.5 py-0.5 pt-mono text-[11px]"
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 3: Effects & Export (Blend, Shadow, Stroke, Backdrop, Format, Quality) */}
                {drawerTab === 'export' && (
                  <div className="space-y-3">
                    <ToolField label={copy.blendModeLabel}>
                      <ToolSelect
                        size="sm"
                        value={blendMode}
                        onChange={(e) => setBlendMode(e.target.value as BlendModeId)}
                      >
                        {(
                          [
                            'source-over',
                            'overlay',
                            'soft-light',
                            'multiply',
                            'screen',
                            'difference',
                          ] as const
                        ).map((bm) => (
                          <option key={bm} value={bm}>
                            {copy.blendModes[bm]}
                          </option>
                        ))}
                      </ToolSelect>
                    </ToolField>

                    <div className="flex flex-col gap-2">
                      <ToolToggle
                        checked={shadow}
                        onChange={setShadow}
                        label={copy.dropShadowLabel}
                      />

                      {mode === 'text' && (
                        <div className="flex items-center justify-between gap-2">
                          <ToolToggle
                            checked={strokeEnabled}
                            onChange={setStrokeEnabled}
                            label={copy.strokeLabel}
                          />
                          {strokeEnabled && (
                            <input
                              type="color"
                              value={safeHexForColorInput(strokeColor, '#000000')}
                              aria-label={copy.strokeColorLabel}
                              onChange={(e) => setStrokeColor(e.target.value)}
                              className="h-7 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                            />
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <ToolToggle
                          checked={bgBadge}
                          onChange={setBgBadge}
                          label={copy.bgBadgeLabel}
                        />
                        {bgBadge && (
                          <input
                            type="color"
                            value={safeHexForColorInput(bgBadgeColor, '#111111')}
                            aria-label={copy.bgBadgeColorLabel}
                            onChange={(e) => setBgBadgeColor(e.target.value)}
                            className="h-7 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
                      <ToolField label={copy.outputFormatAria}>
                        <ImageFormatPicker
                          value={format}
                          onChange={setFormat}
                          webpSupported={webpSupported}
                          ariaLabel={copy.outputFormatAria}
                        />
                      </ToolField>

                      {format !== 'image/png' && (
                        <ToolField label={copy.qualityLabel(quality)}>
                          <input
                            type="range"
                            min={50}
                            max={100}
                            value={quality}
                            aria-label={copy.qualityLabel(quality)}
                            onChange={(e) => setQuality(Number(e.target.value))}
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2 text-[11px] text-[var(--pt-ink-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.localPrivacyFooter}</span>
                </div>
              </div>
            )}
          </div>

          {/* Tool-to-Tool Relay Bar (single & batch) */}
          {outBlob && (
            <ImageRelayBar
              currentToolId="image-watermark"
              getOutputFiles={async () => {
                if (batch.length <= 1) {
                  const ext = resolveBlobExt(outBlob, format)
                  const base = stripFinalExt(source.name)
                  return [
                    new File([outBlob], `${base}-watermarked.${ext}`, {
                      type: outBlob.type || format,
                    }),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const itemBlob = i === activeIndex ? outBlob : await renderWatermarked(img)
                  const ext = resolveBlobExt(itemBlob, format)
                  const base = stripFinalExt(img.name)
                  files.push(
                    new File([itemBlob], `${base}-watermarked.${ext}`, {
                      type: itemBlob.type || format,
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
