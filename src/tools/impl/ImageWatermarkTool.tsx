import {
  Check,
  Copy,
  Download,
  Eye,
  Move,
  RotateCcw,
  Stamp,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'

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

interface ImageWatermarkCopy {
  settingsEyebrow: string
  settingsTitle: string
  download: string
  copyImage: string
  copied: string
  compareHold: string
  comparingOriginal: string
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
  customPosActive: string
  resetPos: string
  edgeMarginLabel: (margin: number) => string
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
  webpUnsupported: string
  outputEyebrow: string
  outputTitle: string
  previewAlt: string
  originalAlt: string
}

const IMAGE_WATERMARK_COPY: Record<LocaleId, ImageWatermarkCopy> = {
  en: {
    settingsEyebrow: 'Stamp Studio',
    settingsTitle: 'Watermark Settings',
    download: 'Download',
    copyImage: 'Copy',
    copied: 'Copied',
    compareHold: 'Hold to Compare',
    comparingOriginal: 'Original',
    presetsLabel: 'Quick Presets',
    presets: {
      corner: 'Corner Brand',
      proof: 'Diagonal Proof',
      badge: 'Subtle Badge',
      center: 'Center Stamp',
    },
    textStampTab: 'Text Stamp',
    logoTab: 'Image / Logo',
    watermarkTextLabel: 'Watermark Text (multi-line supported)',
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
    uploadLogo: 'Upload PNG / SVG logo',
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
    dragHint: 'Tip: Drag directly on the preview image to fine-tune placement.',
    customPosActive: 'Custom dragged position',
    resetPos: 'Snap to anchor',
    edgeMarginLabel: (margin) => `Edge Margin: ${margin}`,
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
    webpUnsupported: 'WebP (Unsupported)',
    outputEyebrow: 'Output',
    outputTitle: 'Watermarked Preview',
    previewAlt: 'Watermarked result',
    originalAlt: 'Original image',
  },
  'zh-CN': {
    settingsEyebrow: '水印工坊',
    settingsTitle: '水印设置',
    download: '下载',
    copyImage: '复制图片',
    copied: '已复制',
    compareHold: '按住对比原图',
    comparingOriginal: '原图对比中',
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
    anchorLabel: '定位点',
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
    dragHint: '提示：单印章模式下，可直接拖动右侧预览图自由定位。',
    customPosActive: '已使用自由拖拽定位',
    resetPos: '回到锚点',
    edgeMarginLabel: (margin) => `边缘间距：${margin}`,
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
    webpUnsupported: 'WebP（不支持）',
    outputEyebrow: '输出结果',
    outputTitle: '水印效果预览',
    previewAlt: '水印合成预览',
    originalAlt: '原始图片',
  },
  ja: {
    settingsEyebrow: 'スタンプスタジオ',
    settingsTitle: '透かし設定',
    download: 'ダウンロード',
    copyImage: 'コピー',
    copied: 'コピー済み',
    compareHold: '長押しで原本比較',
    comparingOriginal: '原本表示中',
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
    uploadLogo: 'PNG / SVG ロゴをアップロード',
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
    dragHint: 'ヒント：単一モードでは右のプレビュー上をドラッグして自由配置できます。',
    customPosActive: 'ドラッグ位置を使用中',
    resetPos: 'アンカーに戻す',
    edgeMarginLabel: (margin) => `余白マージン：${margin}`,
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
    webpUnsupported: 'WebP（非対応）',
    outputEyebrow: '出力',
    outputTitle: '透かしプレビュー',
    previewAlt: '透かし合成プレビュー',
    originalAlt: '元画像',
  },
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

export function ImageWatermarkTool() {
  const copy = useLocalizedCopy(IMAGE_WATERMARK_COPY)
  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [mode, setMode] = useState<'text' | 'logo'>('text')
  const [text, setText] = useState('© PaneTool Studio')
  const [fontStyle, setFontStyle] = useState<FontStyleId>('sans')
  const [fontWeight, setFontWeight] = useState<'700' | '400'>('700')
  const [logo, setLogo] = useState<LoadedImage | null>(null)

  const [tiled, setTiled] = useState(false)
  const [tilePattern, setTilePattern] = useState<TilePattern>('staggered')
  const [tileDensity, setTileDensity] = useState(50)

  const [anchor, setAnchor] = useState<AnchorPos>('br')
  const [customPos, setCustomPos] = useState<{ nx: number; ny: number } | null>(null)

  const [fontSize, setFontSize] = useState(36)
  const [logoScale, setLogoScale] = useState(22)
  const [color, setColor] = useState('#FFFFFF')
  const [opacity, setOpacity] = useState(60)
  const [angle, setAngle] = useState(0)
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

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [comparing, setComparing] = useState(false)
  const [copiedImg, setCopiedImg] = useState(false)
  const [dragging, setDragging] = useState(false)

  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch
  const logoRef = useRef<LoadedImage | null>(logo)
  logoRef.current = logo
  const previewUrlRef = useRef<string | null>(previewUrl)
  const renderRunIdRef = useRef(0)
  const previewImgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    let active = true
    detectWebpSupport().then((supported) => {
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
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      revokeLoadedImage(logoRef.current)
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
  }, [])

  const applyPreset = (id: PresetId) => {
    setCustomPos(null)
    if (id === 'corner') {
      setTiled(false)
      setAnchor('br')
      setAngle(0)
      setOpacity(70)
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
      setOpacity(32)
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
      setOpacity(42)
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
    setTiled(next)
    if (next && angle === 0) {
      setAngle(-30)
    } else if (!next && angle === -30) {
      setAngle(0)
    }
  }

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    const loaded: LoadedImage[] = []
    for (const f of files) {
      try {
        loaded.push(await loadImageFromFile(f))
      } catch {
        // Skip unreadable image files
      }
    }
    if (loaded.length === 0) return
    const wasEmpty = batchRef.current.length === 0
    setBatch((prev) => [...prev, ...loaded])
    if (wasEmpty) setActiveIndex(0)
  }, [])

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
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    setBatch([])
    setActiveIndex(0)
    setCustomPos(null)
  }, [])

  const handleLogoFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const loaded = await loadImageFromFile(file)
      const prevLogo = logoRef.current
      if (prevLogo) revokeLoadedImage(prevLogo)
      setLogo(loaded)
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

      // Diagonal-normalized dimension keeps stamp proportions consistent across
      // mixed landscape and portrait images in the same batch.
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
        const sparsity = (100 - clampedDensity) / 90 // 0 (densest) -> 1 (sparsest)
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

        // Rotate the tiling plane around image center so diagonal rows stay
        // clean and parallel like professional proofing watermarks.
        ctx.save()
        ctx.translate(img.width / 2, img.height / 2)
        ctx.rotate((angle * Math.PI) / 180)
        const halfDiag = diag / 2
        let rowIdx = 0
        for (let y = -halfDiag - stepY; y <= halfDiag + stepY; y += stepY) {
          const staggerOffset =
            tilePattern === 'staggered' && rowIdx % 2 === 1 ? stepX / 2 : 0
          for (
            let x = -halfDiag - stepX;
            x <= halfDiag + stepX;
            x += stepX
          ) {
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
      // Pass a Promise to ClipboardItem synchronously within user gesture for Safari compatibility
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
    setDragging(true)
    updateCustomPosFromPointer(e)
  }

  const handlePreviewPointerMove = (e: ReactPointerEvent<HTMLImageElement>) => {
    if (!dragging || tiled || comparing) return
    updateCustomPosFromPointer(e)
  }

  const handlePreviewPointerUp = (e: ReactPointerEvent<HTMLImageElement>) => {
    if (!dragging) return
    setDragging(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const displaySrc = comparing && source ? source.url : previewUrl

  return (
    <div className="space-y-4">
      {source && (
        <ImageDropzone
          multiple
          onFiles={handleFiles}
          compact
          currentImage={source}
          onClear={handleClearBatch}
        />
      )}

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

      {source && outBlob && (
        <ImageRelayBar
          currentToolId="image-watermark"
          getOutputFiles={() => {
            const ext = resolveBlobExt(outBlob, format)
            const base = stripFinalExt(source.name)
            return [
              new File([outBlob], `${base}-watermarked.${ext}`, {
                type: outBlob.type || format,
              }),
            ]
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
        <div className={source ? '' : 'order-2 lg:order-1'}>
          <ToolPanel
            eyebrow={copy.settingsEyebrow}
            title={copy.settingsTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownload}
                disabled={!source || !outBlob}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.download}</span>
              </ToolButton>
            }
          >
              <div className="space-y-4">
                {/* Quick Presets */}
                <ToolField label={copy.presetsLabel}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['corner', 'proof', 'badge', 'center'] as const).map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => applyPreset(pid)}
                        className="pt-tab cursor-pointer px-2.5 py-1.5 text-xs"
                      >
                        {copy.presets[pid]}
                      </button>
                    ))}
                  </div>
                </ToolField>

                {/* Mode tabs */}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    data-active={mode === 'text'}
                    onClick={() => setMode('text')}
                    className="pt-tab flex-1 cursor-pointer px-3 py-1.5 text-xs"
                  >
                    {copy.textStampTab}
                  </button>
                  <button
                    type="button"
                    data-active={mode === 'logo'}
                    onClick={() => setMode('logo')}
                    className="pt-tab flex-1 cursor-pointer px-3 py-1.5 text-xs"
                  >
                    {copy.logoTab}
                  </button>
                </div>

                {mode === 'text' ? (
                  <div className="space-y-3">
                    <ToolField
                      label={copy.watermarkTextLabel}
                      hint={copy.watermarkTextHint}
                    >
                      <textarea
                        rows={2}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder={copy.watermarkTextPlaceholder}
                        className="w-full resize-y border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-muted)] focus:border-[var(--pt-accent)] focus:outline-none"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      />
                    </ToolField>

                    <div className="grid grid-cols-[1fr_110px] gap-2">
                      <ToolField label={copy.fontFamilyLabel}>
                        <ToolSelect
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

                    <div className="grid grid-cols-2 gap-3">
                      <ToolField label={copy.sizeLabel(fontSize)}>
                        <input
                          type="range"
                          min={12}
                          max={140}
                          value={fontSize}
                          aria-label={copy.sizeLabel(fontSize)}
                          onChange={(e) => setFontSize(Number(e.target.value))}
                          className="mt-2 w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>

                      <ToolField label={copy.textColorLabel}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={safeHexForColorInput(color, '#ffffff')}
                            aria-label={copy.textColorLabel}
                            onChange={(e) => setColor(e.target.value)}
                            className="h-9 w-10 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                          />
                          <ToolInput
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                          />
                        </div>
                      </ToolField>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <label
                        className="flex flex-1 cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-3.5 text-xs font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Upload className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                        <span className="truncate">
                          {logo ? logo.name : copy.uploadLogo}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.currentTarget.value = ''
                            void handleLogoFile(f)
                          }}
                        />
                      </label>
                      {logo && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={handleClearLogo}
                          aria-label={copy.clearLogo}
                          title={copy.clearLogo}
                        >
                          <X className="h-4 w-4" />
                        </ToolButton>
                      )}
                    </div>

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
                  </div>
                )}

                {/* Tiling / Placement */}
                <div
                  className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <ToolToggle
                    checked={tiled}
                    onChange={handleToggleTiled}
                    label={copy.tiledLabel}
                  />

                  {tiled ? (
                    <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-2.5">
                      <ToolField label={copy.tilePatternLabel}>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            data-active={tilePattern === 'staggered'}
                            onClick={() => setTilePattern('staggered')}
                            className="pt-tab flex-1 cursor-pointer px-2.5 py-1.5 text-xs"
                          >
                            {copy.tileStaggered}
                          </button>
                          <button
                            type="button"
                            data-active={tilePattern === 'grid'}
                            onClick={() => setTilePattern('grid')}
                            className="pt-tab flex-1 cursor-pointer px-2.5 py-1.5 text-xs"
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
                    <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
                      <div className="grid grid-cols-[112px_1fr] items-start gap-3">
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
                                className="pt-tab flex h-8 w-8 cursor-pointer items-center justify-center text-xs"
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

                      {customPos ? (
                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Move className="h-3 w-3 text-[var(--pt-accent)]" />
                            {copy.customPosActive}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCustomPos(null)}
                            className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--pt-accent)] hover:underline"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>{copy.resetPos}</span>
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                          {copy.dragHint}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Opacity & Angle */}
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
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
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {ANGLE_QUICK_VALUES.map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        data-active={angle === deg}
                        onClick={() => setAngle(deg)}
                        className="pt-tab flex-1 cursor-pointer px-1.5 py-1 pt-mono text-[11px]"
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                {/* Blend Mode & Contrast Effects */}
                <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolField label={copy.blendModeLabel}>
                    <ToolSelect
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
                </div>

                {/* Output Format & Quality */}
                <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="grid grid-cols-2 items-end gap-2">
                    <ToolField label={copy.outputFormatAria}>
                      <ToolSelect
                        value={format}
                        aria-label={copy.outputFormatAria}
                        onChange={(e) =>
                          setFormat(
                            e.target.value as 'image/png' | 'image/jpeg' | 'image/webp',
                          )
                        }
                      >
                        <option value="image/png">PNG</option>
                        <option value="image/webp" disabled={!webpSupported}>
                          {webpSupported ? 'WebP' : copy.webpUnsupported}
                        </option>
                        <option value="image/jpeg">JPEG</option>
                      </ToolSelect>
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
                          className="mb-2 w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    )}
                  </div>
                </div>
              </div>
            </ToolPanel>
        </div>

        <div className={source ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.outputEyebrow}
            title={copy.outputTitle}
            actions={
              source && (
                <div className="flex flex-wrap items-center gap-2">
                  {outBlob && (
                    <span className="inline-flex items-center gap-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <Stamp className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                      {formatBytes(outBlob.size)}
                    </span>
                  )}
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onPointerDown={() => setComparing(true)}
                    onPointerUp={() => setComparing(false)}
                    onPointerLeave={() => setComparing(false)}
                    onPointerCancel={() => setComparing(false)}
                    onBlur={() => setComparing(false)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{comparing ? copy.comparingOriginal : copy.compareHold}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyImage}
                    disabled={!outBlob}
                  >
                    {copiedImg ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedImg ? copy.copied : copy.copyImage}</span>
                  </ToolButton>
                </div>
              )
            }
          >
            {source ? (
              <CheckerboardStage className="min-h-[420px]">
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
                    className={`max-h-[540px] max-w-full select-none object-contain ${
                      !tiled && !comparing
                        ? dragging
                          ? 'cursor-grabbing'
                          : 'cursor-grab'
                        : ''
                    }`}
                  />
                )}
              </CheckerboardStage>
            ) : (
              <ImageDropzone multiple onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
