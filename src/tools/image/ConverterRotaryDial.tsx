import {
  ChevronDown,
  ChevronUp,
  FileWarning,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pin,
  PinOff,
  Search,
  Sparkles,
  Trophy,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import {
  type DragEvent as ReactDragEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ToolBadge, ToolButton, ToolInput } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  ALL_CONVERTER_FORMATS,
  CONVERTER_FORMAT_META,
  type ConverterDemoKind,
  type ConverterFormatCategory,
  type ConverterOutputFormat,
  isConvertibleImageFile,
} from './imageConverterEngine'
import type { MagickEngineStatus } from './magickWasmDriver'

export const CONVERTER_DEMO_DRAG_MIME = 'application/x-panetool-converter-demo'
export const CONVERTER_QUEUE_ITEM_DRAG_MIME =
  'application/x-panetool-converter-item'

const PETAL_SHORT_TAGS: Record<ConverterOutputFormat, Record<LocaleId, string>> =
  {
    'image/webp': { en: 'Web Best', 'zh-CN': '网页首选', ja: 'Web最適' },
    'image/png': { en: 'Lossless', 'zh-CN': '无损透明', ja: '可逆透過' },
    'image/jpeg': { en: 'Universal', 'zh-CN': '通用兼容', ja: '汎用写真' },
    'image/avif': { en: 'Smallest', 'zh-CN': '极致体积', ja: '最小容量' },
    'image/jxl': { en: 'Next-Gen', 'zh-CN': '摄影新锐', ja: '次世代' },
    'image/gif': { en: '256-Color', 'zh-CN': '256色', ja: '256色' },
    'image/tiff': { en: 'Print Std', 'zh-CN': '印刷无损', ja: '印刷標準' },
    'image/vnd.adobe.photoshop': {
      en: 'Photoshop',
      'zh-CN': 'PS 位图',
      ja: 'PS形式',
    },
    'image/bmp': { en: 'Raw 24b', 'zh-CN': '无压缩', ja: '非圧縮' },
    'image/qoi': { en: 'Fast Raw', 'zh-CN': '极速无损', ja: '高速可逆' },
    'image/jp2': { en: 'JPEG 2000', 'zh-CN': '小波压缩', ja: 'JP2000' },
    'image/x-tga': { en: 'Game Tex', 'zh-CN': '游戏贴图', ja: 'テクスチャ' },
    'image/vnd-ms.dds': { en: 'GPU Tex', 'zh-CN': '显卡纹理', ja: 'GPU向け' },
    'image/x-pcx': { en: 'Legacy', 'zh-CN': '经典位图', ja: 'レガシー' },
    'image/x-icon': { en: 'Multi-ICO', 'zh-CN': '多尺寸图标', ja: 'マルチICO' },
    'image/x-win-bitmap': { en: 'Cursor', 'zh-CN': '鼠标指针', ja: 'カーソル' },
    'application/pdf': { en: 'Doc PDF', 'zh-CN': '单页 PDF', ja: 'PDF出力' },
    'image/x-exr': { en: 'VFX 3D', 'zh-CN': '影视 3D', ja: 'VFX 3D' },
    'image/vnd.radiance': { en: 'HDRI', 'zh-CN': '环境光图', ja: 'HDRI' },
    'image/x-portable-pixmap': {
      en: 'Netpbm',
      'zh-CN': '科研像素',
      ja: 'Netpbm',
    },
  }

const FORMAT_SEARCH_KEYWORDS: Record<ConverterOutputFormat, string> = {
  'image/webp': 'webp web small alpha 网页 压缩 小 透明 微信 小程序',
  'image/avif': 'avif av1 smallest nextgen web alpha 极致 最小 压缩 透明',
  'image/jxl': 'jxl jpegxl photo nextgen alpha 摄影 次世代 高画质 透明',
  'image/png': 'png lossless alpha screenshot logo ui 无损 透明 截图 图标',
  'image/jpeg': 'jpg jpeg photo universal 照片 通用 微信 ppt word 兼容 假jpg',
  'image/gif': 'gif 256 palette badge 动图 徽章 兼容',
  'image/vnd.adobe.photoshop': 'psd ps photoshop adobe design 设计 修图',
  'image/tiff': 'tif tiff print scan lossless prepress 印刷 扫描 出版 无损',
  'image/bmp': 'bmp windows bitmap raw 位图 无压缩',
  'image/qoi': 'qoi fast lossless game engine 极速 无损 游戏',
  'image/jp2': 'jp2 j2k jpeg2000 wavelet medical cinema 小波 医疗 影视',
  'image/x-tga': 'tga targa game texture 3d 游戏 贴图 纹理 透明',
  'image/vnd-ms.dds': 'dds directx gpu unity unreal texture 显卡 游戏 纹理',
  'image/x-pcx': 'pcx legacy retro 经典 工业 怀旧',
  'image/x-icon': 'ico favicon icon app desktop 图标 网站 桌面',
  'image/x-win-bitmap': 'cur cursor mouse pointer 鼠标 指针 光标',
  'application/pdf': 'pdf document print share 文档 打印 导出',
  'image/x-exr': 'exr openexr vfx blender 3d cinema hdr 影视 渲染',
  'image/vnd.radiance': 'hdr hdri radiance ibl lighting 3d 光照 环境光',
  'image/x-portable-pixmap': 'ppm pgm pbm netpbm raw science 科研 视觉 原始',
}

const CATEGORY_DOT_COLORS: Record<ConverterFormatCategory, string> = {
  web: 'var(--pt-accent)',
  design: '#8457EA',
  icon: '#10A8CB',
}

const INPUT_FORMAT_PILLS: Record<LocaleId, readonly string[]> = {
  en: [
    'iPhone HEIC / HEIF',
    'Photoshop PSD / PSB',
    'Vector SVG',
    'Print TIFF',
    'JPEG XL (JXL)',
    'AVIF / WebP',
    'OpenEXR / HDR',
    'Game TGA / DDS',
    'QOI / JP2',
    'ICO / CUR',
    'GIF / BMP / PCX / PPM',
    '+ 100+ Magick Formats',
  ],
  'zh-CN': [
    '苹果 HEIC / HEIF',
    'Photoshop PSD / PSB',
    '矢量 SVG',
    '印刷 TIFF',
    'JPEG XL (JXL)',
    'AVIF / WebP',
    '影视 EXR / HDR',
    '游戏 TGA / DDS',
    'QOI / JP2',
    'ICO / CUR 图标',
    'GIF / BMP / PCX / PPM',
    '+ Magick 100+ 专业格式',
  ],
  ja: [
    'iPhone HEIC / HEIF',
    'Photoshop PSD / PSB',
    'ベクター SVG',
    '印刷 TIFF',
    'JPEG XL (JXL)',
    'AVIF / WebP',
    'VFX EXR / HDR',
    'ゲーム TGA / DDS',
    'QOI / JP2',
    'ICO / CUR',
    'GIF / BMP / PCX / PPM',
    '+ Magick 100+ 形式',
  ],
}

type CategoryFilter = 'all' | ConverterFormatCategory

interface DialCopy {
  eyebrow: string
  heroCountOutput: (count: number) => string
  heroCountInput: string
  dropPrompt: string
  releaseToConvert: (label: string) => string
  releaseToShowdown: string
  releaseToOverride: (label: string) => string
  centerAction: string
  showdownTarget: string
  showdownTargetSub: string
  expandDial: string
  collapseDial: string
  compactDropHint: string
  compactPickMore: string
  compactAllFormatsToggle: (count: number) => string
  cloudTitle: (count: number) => string
  cloudSearchPlaceholder: string
  cloudFilterAll: (count: number) => string
  cloudEmpty: string
  cloudDragTip: string
  cloudShowAllMobile: (hiddenCount: number, total: number) => string
  cloudCollapseMobile: string
  wasmOnDemandTip: string
  wasmReadyTip: string
  pinToWheel: string
  pinnedOnWheel: string
  inputUniverseHeading: string
  inputUniverseSub: string
  categories: Record<ConverterFormatCategory, string>
  demoHeading: string
  demoDragTip: string
  demos: Record<
    ConverterDemoKind,
    { title: string; filename: string; badge: string; desc: string }
  >
}

const DIAL_COPY: Record<LocaleId, DialCopy> = {
  en: {
    eyebrow: 'Universal Image Format Studio',
    heroCountOutput: (count) => `${count} Output Formats`,
    heroCountInput: '100+ Drag-In Decode',
    dropPrompt: 'Drop onto the wheel or any format tile on the right',
    releaseToConvert: (label) => `Release → ${label}`,
    releaseToShowdown: 'Release → 4-Format PK',
    releaseToOverride: (label) => `Switch file → ${label}`,
    centerAction: 'Pick or Drop Files',
    showdownTarget: '4-Format PK',
    showdownTargetSub: 'AVIF · WebP · JPG · PNG (+ JXL)',
    expandDial: 'Open Wheel & Format Cloud',
    collapseDial: 'Compact Bar',
    compactDropHint:
      'Drop images onto any format pill to convert — or drag any queue thumbnail onto a format to override:',
    compactPickMore: 'Add Images',
    compactAllFormatsToggle: (count) => `All ${count} Formats`,
    cloudTitle: (count) => `Format Cloud (${count} Targets)`,
    cloudSearchPlaceholder: 'Search format or use case (PSD, print, game, PDF, alpha…)',
    cloudFilterAll: (count) => `All (${count})`,
    cloudEmpty: 'No matching format — try WebP, PSD, TIFF, PDF, or TGA.',
    cloudDragTip: 'Click to select · Drop file directly · 📌 pin to wheel',
    cloudShowAllMobile: (hiddenCount, total) =>
      `Show all ${total} formats (+${hiddenCount}: PSD, TIFF, PDF, EXR, TGA…)`,
    cloudCollapseMobile: 'Show fewer formats',
    wasmOnDemandTip: '⚡ Lazy WASM (~4.5 MB on first use)',
    wasmReadyTip: '⚡ Magick WASM ready',
    pinToWheel: 'Pin onto wheel',
    pinnedOnWheel: 'Pinned on wheel',
    inputUniverseHeading: 'Also accepts 100+ pro source formats directly (drag & drop):',
    inputUniverseSub: 'Zero uploads · Auto-decoded locally',
    categories: {
      web: 'Web & Next-Gen',
      design: 'Design, Print & Game',
      icon: 'Icons, 3D & PDF',
    },
    demoHeading: '1-Second Tryout — Drag a sample card into the wheel or any format tile:',
    demoDragTip: 'Drag into any format →',
    demos: {
      'fake-jpg': {
        title: 'Fake .JPG Trap',
        filename: 'product-disguised.jpg',
        badge: 'X-Ray Test',
        desc: 'Named .jpg, actually WebP bytes',
      },
      'vector-svg': {
        title: 'Vector Badge',
        filename: 'studio-badge.svg',
        badge: 'SVG + Alpha',
        desc: 'Test 4× sharp render & multi-ICO',
      },
      'photo-detail': {
        title: 'Detail Scene',
        filename: 'editorial-sunset.png',
        badge: '400% Loupe',
        desc: 'Compare AVIF / JXL / WebP / JPG savings',
      },
    },
  },
  'zh-CN': {
    eyebrow: '全能本地图片格式工作台',
    heroCountOutput: (count) => `${count} 种输出格式`,
    heroCountInput: '100+ 源格式直拖解码',
    dropPrompt: '直接把图拖进左侧转盘，或拖到右侧任意格式卡片松手即转',
    releaseToConvert: (label) => `松手即转 → ${label}`,
    releaseToShowdown: '松手进入 → 4 格式同屏 PK',
    releaseToOverride: (label) => `松手将该图改转为 → ${label}`,
    centerAction: '点击选图或直接拖入',
    showdownTarget: '4 格式同屏 PK',
    showdownTargetSub: 'AVIF · WebP · JPG · PNG（可选 JXL）',
    expandDial: '展开转盘与全格式云',
    collapseDial: '收起舞台',
    compactDropHint:
      '拖新图到下方任意格式胶囊即可开转，也可以把队列里的缩略图直接甩到格式上单独改转：',
    compactPickMore: '继续添加图片',
    compactAllFormatsToggle: (count) => `全部 ${count} 种格式云`,
    cloudTitle: (count) => `全格式磁吸云（共 ${count} 种目标格式）`,
    cloudSearchPlaceholder: '搜格式或场景：PSD / 印刷 / 游戏 / PDF / 透明 / JXL…',
    cloudFilterAll: (count) => `全部 (${count})`,
    cloudEmpty: '没有匹配的格式，试试搜 WebP、PSD、TIFF、PDF 或游戏贴图。',
    cloudDragTip: '点选或直接拖图投放 · 点 📌 钉上左侧转盘',
    cloudShowAllMobile: (hiddenCount, total) =>
      `展开全部 ${total} 种格式（+${hiddenCount}：PSD / TIFF / PDF / EXR / TGA…）`,
    cloudCollapseMobile: '收起部分格式',
    wasmOnDemandTip: '⚡ 按需 WASM（首次约 4.5 MB）',
    wasmReadyTip: '⚡ Magick WASM 已就绪',
    pinToWheel: '钉选到左侧转盘',
    pinnedOnWheel: '已在转盘上',
    inputUniverseHeading: '不仅能转出 20 种格式，更支持直接拖入 100+ 专业源文件本地解码：',
    inputUniverseSub: '零上传 · 自动识别魔数',
    categories: {
      web: '网页 / 新一代',
      design: '设计 / 印刷 / 游戏',
      icon: '图标 / 3D / PDF',
    },
    demoHeading: '1 秒试玩 — 抓起任意样图卡片甩进转盘或右侧任意格式（也可直接点击）：',
    demoDragTip: '拖向任意格式即可开转 →',
    demos: {
      'fake-jpg': {
        title: '假 JPG 陷阱图',
        filename: 'product-disguised.jpg',
        badge: '照妖镜必测',
        desc: '套着 .jpg 后缀的真 WebP，一丢就现形',
      },
      'vector-svg': {
        title: '矢量透明徽标',
        filename: 'studio-badge.svg',
        badge: 'SVG 矢量',
        desc: '体验 4× 超清栅格化与多尺寸 ICO',
      },
      'photo-detail': {
        title: '高细节摄影图',
        filename: 'editorial-sunset.png',
        badge: '400% 放大镜',
        desc: '体验 AVIF / JXL / WebP 同屏画质对比',
      },
    },
  },
  ja: {
    eyebrow: 'ユニバーサル画像形式スタジオ',
    heroCountOutput: (count) => `${count} 種類の出力形式`,
    heroCountInput: '100+ 形式を直接読込',
    dropPrompt: '左のダイヤルまたは右の形式クラウドへドロップして即変換',
    releaseToConvert: (label) => `離して変換 → ${label}`,
    releaseToShowdown: '離して開始 → 4形式PK比較',
    releaseToOverride: (label) => `この画像を切替 → ${label}`,
    centerAction: '画像を選択 / ドロップ',
    showdownTarget: '4形式PK比較',
    showdownTargetSub: 'AVIF · WebP · JPG · PNG (+ JXL)',
    expandDial: 'ダイヤルと形式クラウドを展開',
    collapseDial: 'コンパクト表示',
    compactDropHint:
      '形式ボタンにドロップして即変換。キューのサムネイルをドラッグして個別形式変更もできます：',
    compactPickMore: '画像を追加',
    compactAllFormatsToggle: (count) => `全 ${count} 形式クラウド`,
    cloudTitle: (count) => `マグネット形式クラウド（全 ${count} 形式）`,
    cloudSearchPlaceholder: '形式・用途を検索（PSD, 印刷, ゲーム, PDF, 透過…）',
    cloudFilterAll: (count) => `すべて (${count})`,
    cloudEmpty: '一致する形式がありません。WebP / PSD / TIFF / PDF などをお試しください。',
    cloudDragTip: 'クリックまたは直接ドロップ · 📌 でダイヤルに固定',
    cloudShowAllMobile: (hiddenCount, total) =>
      `全 ${total} 形式を表示（+${hiddenCount}：PSD / TIFF / PDF / EXR…）`,
    cloudCollapseMobile: '表示を折りたたむ',
    wasmOnDemandTip: '⚡ オンデマンド WASM（初回約4.5MB）',
    wasmReadyTip: '⚡ Magick WASM 準備完了',
    pinToWheel: 'ダイヤルに固定',
    pinnedOnWheel: 'ダイヤル固定中',
    inputUniverseHeading: '100+ 種類のプロ向けソース形式もそのままドラッグ＆ドロップで読込可能：',
    inputUniverseSub: '完全ローカル処理',
    categories: {
      web: 'Web / 次世代',
      design: 'デザイン / 印刷 / ゲーム',
      icon: 'アイコン / 3D / PDF',
    },
    demoHeading: '1秒体験 — サンプルカードを任意の形式へドラッグ（またはクリック）：',
    demoDragTip: '形式へドラッグして即変換 →',
    demos: {
      'fake-jpg': {
        title: '偽 .JPG サンプル',
        filename: 'product-disguised.jpg',
        badge: '偽装検知',
        desc: '拡張子は .jpg、実体は WebP',
      },
      'vector-svg': {
        title: 'ベクター SVG ロゴ',
        filename: 'studio-badge.svg',
        badge: 'SVG 透過',
        desc: '4倍高精細変換・ICO 生成を体験',
      },
      'photo-detail': {
        title: '高精細シーン',
        filename: 'editorial-sunset.png',
        badge: '400%ルーペ',
        desc: 'AVIF / JXL / WebP の画質・容量比較',
      },
    },
  },
}

const DEMO_CARDS: ReadonlyArray<{
  kind: ConverterDemoKind
  tilt: 'left' | 'center' | 'right'
  gradient: string
}> = [
  {
    kind: 'fake-jpg',
    tilt: 'left',
    gradient: 'linear-gradient(135deg, #1E1B4B 0%, #581C87 60%, #F5326F 100%)',
  },
  {
    kind: 'vector-svg',
    tilt: 'center',
    gradient: 'linear-gradient(135deg, #F5326F 0%, #8457EA 52%, #10A8CB 100%)',
  },
  {
    kind: 'photo-detail',
    tilt: 'right',
    gradient: 'linear-gradient(135deg, #0C1445 0%, #E14D6A 62%, #F59E0B 100%)',
  },
]

const FORMAT_CATEGORIES: readonly ConverterFormatCategory[] = [
  'web',
  'design',
  'icon',
]

export interface ConverterRotaryDialProps {
  accept: string
  activeFormat: ConverterOutputFormat
  wheelFormats: readonly ConverterOutputFormat[]
  nativeWebpSupported: boolean
  nativeAvifSupported: boolean
  magickStatus: MagickEngineStatus
  hasItems: boolean
  converting: boolean
  convertProgressPct: number
  onSelectFormat: (fmt: ConverterOutputFormat) => void
  onPinFormatToWheel: (fmt: ConverterOutputFormat) => void
  onDropFiles: (
    files: File[],
    targetFormat?: ConverterOutputFormat,
    openShowdown?: boolean,
  ) => void
  onRejectedFiles: (files: File[]) => void
  onTriggerDemo: (
    kind: ConverterDemoKind,
    targetFormat?: ConverterOutputFormat,
    openShowdown?: boolean,
  ) => void
  onOverrideQueueItem: (itemId: string, format: ConverterOutputFormat) => void
  onPlaySound?: (kind: 'tick' | 'lock') => void
}

export function ConverterRotaryDial({
  accept,
  activeFormat,
  wheelFormats,
  nativeWebpSupported,
  nativeAvifSupported,
  magickStatus,
  hasItems,
  converting,
  convertProgressPct,
  onSelectFormat,
  onPinFormatToWheel,
  onDropFiles,
  onRejectedFiles,
  onTriggerDemo,
  onOverrideQueueItem,
  onPlaySound,
}: ConverterRotaryDialProps) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(DIAL_COPY)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [expandedWhenLoaded, setExpandedWhenLoaded] = useState(false)
  const [showCompactAllWall, setShowCompactAllWall] = useState(false)
  const [mobileCloudExpanded, setMobileCloudExpanded] = useState(false)
  const [cloudFilter, setCloudFilter] = useState<CategoryFilter>('all')
  const [cloudQuery, setCloudQuery] = useState('')
  const [isDragOverStage, setIsDragOverStage] = useState(false)
  const [hoveredFormat, setHoveredFormat] =
    useState<ConverterOutputFormat | null>(null)
  const [hoveringShowdown, setHoveringShowdown] = useState(false)
  const [draggingDemoKind, setDraggingDemoKind] =
    useState<ConverterDemoKind | null>(null)
  const [isDraggingQueueItem, setIsDraggingQueueItem] = useState(false)
  const lastTickTargetRef = useRef<string | null>(null)

  const showFullDial = !hasItems || expandedWhenLoaded

  const needsWasmBadge = useCallback(
    (fmt: ConverterOutputFormat): boolean => {
      const m = CONVERTER_FORMAT_META[fmt]
      if (m.engine === 'wasm') return true
      if (fmt === 'image/avif' && !nativeAvifSupported) return true
      if (fmt === 'image/webp' && !nativeWebpSupported) return true
      return false
    },
    [nativeAvifSupported, nativeWebpSupported],
  )

  // Polar coordinates evenly distributed around 360deg for the pinned wheel formats
  const petals = useMemo(() => {
    const list =
      wheelFormats.length > 0 ? wheelFormats : ALL_CONVERTER_FORMATS.slice(0, 7)
    const count = list.length
    const radiusPct = 39
    return list.map((fmt, index) => {
      const angleDeg = -90 + (index * 360) / count
      const angleRad = (angleDeg * Math.PI) / 180
      const xPct = 50 + radiusPct * Math.cos(angleRad)
      const yPct = 50 + radiusPct * Math.sin(angleRad)
      return {
        fmt,
        angleDeg,
        xPct,
        yPct,
        label: CONVERTER_FORMAT_META[fmt].label,
      }
    })
  }, [wheelFormats])

  const categoryCounts = useMemo(() => {
    const counts: Record<ConverterFormatCategory, number> = {
      web: 0,
      design: 0,
      icon: 0,
    }
    for (const fmt of ALL_CONVERTER_FORMATS) {
      counts[CONVERTER_FORMAT_META[fmt].category] += 1
    }
    return counts
  }, [])

  const filteredCloudFormats = useMemo(() => {
    const q = cloudQuery.trim().toLowerCase()
    return ALL_CONVERTER_FORMATS.filter((fmt) => {
      const m = CONVERTER_FORMAT_META[fmt]
      if (cloudFilter !== 'all' && m.category !== cloudFilter) {
        return false
      }
      if (!q) return true
      const tag = (PETAL_SHORT_TAGS[fmt][locale] ?? PETAL_SHORT_TAGS[fmt].en).toLowerCase()
      const haystack = `${m.label.toLowerCase()} .${m.ext} ${tag} ${FORMAT_SEARCH_KEYWORDS[fmt]}`
      return haystack.includes(q)
    })
  }, [cloudFilter, cloudQuery, locale])

  const wheelSet = useMemo(() => new Set(wheelFormats), [wheelFormats])

  const focusedFormat = hoveredFormat ?? activeFormat
  const focusedPetal = useMemo(
    () => petals.find((p) => p.fmt === focusedFormat) ?? null,
    [petals, focusedFormat],
  )

  const emitHoverTick = useCallback(
    (key: string) => {
      if (lastTickTargetRef.current !== key) {
        lastTickTargetRef.current = key
        onPlaySound?.('tick')
      }
    },
    [onPlaySound],
  )

  useEffect(() => {
    const clearDrag = () => {
      setIsDragOverStage(false)
      setHoveredFormat(null)
      setHoveringShowdown(false)
      setDraggingDemoKind(null)
      setIsDraggingQueueItem(false)
      lastTickTargetRef.current = null
    }
    window.addEventListener('dragend', clearDrag)
    window.addEventListener('drop', clearDrag)
    return () => {
      window.removeEventListener('dragend', clearDrag)
      window.removeEventListener('drop', clearDrag)
    }
  }, [])

  const extractIncomingDrop = useCallback(
    (
      e: ReactDragEvent,
      targetFmt?: ConverterOutputFormat,
      openShowdown = false,
    ) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragOverStage(false)
      setHoveredFormat(null)
      setHoveringShowdown(false)
      setDraggingDemoKind(null)
      setIsDraggingQueueItem(false)
      lastTickTargetRef.current = null

      // 1) Queue thumbnail flicked onto a format pill/petal
      const queueItemId = e.dataTransfer.getData(CONVERTER_QUEUE_ITEM_DRAG_MIME)
      if (queueItemId && targetFmt) {
        onPlaySound?.('lock')
        onOverrideQueueItem(queueItemId, targetFmt)
        return
      }

      // 2) Built-in Demo Card dragged into wheel or format cloud
      const demoRaw =
        e.dataTransfer.getData(CONVERTER_DEMO_DRAG_MIME) || draggingDemoKind
      if (
        demoRaw === 'fake-jpg' ||
        demoRaw === 'vector-svg' ||
        demoRaw === 'photo-detail'
      ) {
        onPlaySound?.('lock')
        onTriggerDemo(demoRaw, targetFmt, openShowdown)
        return
      }

      // 3) Real OS files dropped
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const all = Array.from(e.dataTransfer.files)
        const valid = all.filter(isConvertibleImageFile)
        const invalid = all.filter((f) => !isConvertibleImageFile(f))
        if (invalid.length > 0) onRejectedFiles(invalid)
        if (valid.length > 0) {
          onPlaySound?.('lock')
          onDropFiles(valid, targetFmt, openShowdown)
        }
      }
    },
    [
      draggingDemoKind,
      onDropFiles,
      onOverrideQueueItem,
      onPlaySound,
      onRejectedFiles,
      onTriggerDemo,
    ],
  )

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (raw.length === 0) return
    const valid = raw.filter(isConvertibleImageFile)
    const invalid = raw.filter((f) => !isConvertibleImageFile(f))
    if (invalid.length > 0) onRejectedFiles(invalid)
    if (valid.length > 0) {
      onPlaySound?.('lock')
      onDropFiles(valid)
    }
  }

  const handleStageDragOver = (e: ReactDragEvent) => {
    e.preventDefault()
    if (!isDragOverStage) setIsDragOverStage(true)
    const isQueueDrag = e.dataTransfer.types.includes(
      CONVERTER_QUEUE_ITEM_DRAG_MIME,
    )
    if (isQueueDrag !== isDraggingQueueItem) {
      setIsDraggingQueueItem(isQueueDrag)
    }
    e.dataTransfer.dropEffect = isQueueDrag ? 'move' : 'copy'
  }

  const handleStageDragLeave = (e: ReactDragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOverStage(false)
      setIsDraggingQueueItem(false)
      setHoveredFormat(null)
      setHoveringShowdown(false)
    }
  }

  const renderInteractiveFormatCloud = (options?: { fullWidth?: boolean }) => {
    const fullWidth = options?.fullWidth ?? false
    return (
      <div className="flex h-full flex-col justify-between gap-2.5">
        <div className="space-y-2.5">
          {/* Cloud Header + WASM Readiness */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="pt-mono text-xs font-extrabold text-[var(--pt-ink)]">
              {copy.cloudTitle(ALL_CONVERTER_FORMATS.length)}
            </span>
            <span className="pt-mono text-[0.66rem] text-[var(--pt-ink-muted)]">
              {magickStatus.phase === 'ready'
                ? copy.wasmReadyTip
                : copy.wasmOnDemandTip}
            </span>
          </div>

          {/* Search Input + Compact Category Filter Tabs */}
          <div
            className={
              fullWidth
                ? 'flex flex-col gap-2 sm:flex-row sm:items-center'
                : 'space-y-2'
            }
          >
            <div className={fullWidth ? 'relative flex-1' : 'relative'}>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
              <ToolInput
                size="sm"
                value={cloudQuery}
                onChange={(e) => setCloudQuery(e.target.value)}
                placeholder={copy.cloudSearchPlaceholder}
                className="w-full pl-8 pr-7"
              />
              {cloudQuery && (
                <button
                  type="button"
                  onClick={() => setCloudQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="pt-conv-hscroll flex flex-nowrap items-center gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                data-active={cloudFilter === 'all'}
                onClick={() => setCloudFilter('all')}
                className="pt-tab shrink-0 cursor-pointer px-2 py-1 pt-mono text-[0.68rem] font-semibold"
              >
                {copy.cloudFilterAll(ALL_CONVERTER_FORMATS.length)}
              </button>
              {FORMAT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-active={cloudFilter === cat}
                  onClick={() => setCloudFilter(cat)}
                  className="pt-tab inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1 pt-mono text-[0.68rem] font-semibold"
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: CATEGORY_DOT_COLORS[cat] }}
                  />
                  <span>
                    {copy.categories[cat]} ({categoryCounts[cat]})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Magnetic Format Cloud Grid (compact 3-col secondary rail on desktop, full-width 5-col when expanded in compact bar) */}
          {filteredCloudFormats.length === 0 ? (
            <div
              className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 py-6 text-center text-xs text-[var(--pt-ink-muted)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {copy.cloudEmpty}
            </div>
          ) : (
            <>
              <div
                className={
                  fullWidth
                    ? 'grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
                    : 'grid grid-cols-3 gap-1.5'
                }
              >
                {filteredCloudFormats.map((fmt, idx) => {
                  const fmtMeta = CONVERTER_FORMAT_META[fmt]
                  const isActive = activeFormat === fmt
                  const isHovered = hoveredFormat === fmt
                  const isPinned = wheelSet.has(fmt)
                  const isWasm = needsWasmBadge(fmt)
                  const dotColor = CATEGORY_DOT_COLORS[fmtMeta.category]
                  const hiddenOnMobile =
                    !mobileCloudExpanded &&
                    cloudFilter === 'all' &&
                    !cloudQuery.trim() &&
                    idx >= 6 &&
                    !isActive
                  return (
                    <div
                      key={fmt}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setIsDragOverStage(true)
                        setHoveredFormat(fmt)
                        emitHoverTick(`cloud-${fmt}`)
                      }}
                      onDragLeave={() => {
                        setHoveredFormat((cur) => (cur === fmt ? null : cur))
                      }}
                      onDrop={(e) => extractIncomingDrop(e, fmt)}
                      className={`group relative overflow-hidden border transition-all ${
                        hiddenOnMobile ? 'hidden sm:flex' : 'flex'
                      } ${
                        isHovered
                          ? 'z-10 scale-[1.04] border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white shadow-md'
                          : isActive
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onPlaySound?.('tick')
                          onSelectFormat(fmt)
                        }}
                        className="flex min-w-0 flex-1 cursor-pointer flex-col items-start px-2 py-1.5 text-left"
                      >
                        <div className="flex w-full items-center gap-1 pr-3.5">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: isHovered ? '#FFFFFF' : dotColor,
                            }}
                          />
                          <span className="truncate pt-mono text-[0.72rem] font-extrabold tracking-tight">
                            .{fmtMeta.ext.toUpperCase()}
                          </span>
                          {isWasm && (
                            <Zap
                              className={`h-2.5 w-2.5 shrink-0 ${
                                isHovered
                                  ? 'text-white'
                                  : magickStatus.phase === 'ready'
                                    ? 'text-[var(--pt-success,var(--pt-accent))]'
                                    : 'text-[var(--pt-accent)] opacity-75'
                              }`}
                            />
                          )}
                        </div>
                        <span
                          className={`mt-0.5 w-full truncate text-[0.62rem] leading-tight ${
                            isHovered
                              ? 'text-white/90'
                              : 'text-[var(--pt-ink-muted)]'
                          }`}
                        >
                          {PETAL_SHORT_TAGS[fmt][locale] ??
                            PETAL_SHORT_TAGS[fmt].en}
                        </span>
                      </button>

                      <button
                        type="button"
                        title={isPinned ? copy.pinnedOnWheel : copy.pinToWheel}
                        aria-label={
                          isPinned ? copy.pinnedOnWheel : copy.pinToWheel
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          onPlaySound?.('tick')
                          onPinFormatToWheel(fmt)
                        }}
                        className={`absolute top-1 right-1 hidden cursor-pointer items-center justify-center rounded p-0.5 transition-opacity sm:flex ${
                          isHovered
                            ? 'text-white/90 opacity-100 hover:text-white'
                            : isPinned
                              ? 'text-[var(--pt-accent)] opacity-90'
                              : 'text-[var(--pt-ink-muted)] opacity-0 group-hover:opacity-75 focus-visible:opacity-100 hover:text-[var(--pt-accent)] hover:opacity-100'
                        }`}
                      >
                        {isPinned ? (
                          <Pin className="h-2.5 w-2.5 fill-current" />
                        ) : (
                          <PinOff className="h-2.5 w-2.5" />
                        )}
                      </button>
                    </div>
                  )
                })}
              </div>

              {cloudFilter === 'all' &&
                !cloudQuery.trim() &&
                filteredCloudFormats.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setMobileCloudExpanded((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-2 pt-mono text-xs font-semibold text-[var(--pt-accent)] sm:hidden"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {mobileCloudExpanded ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        <span>{copy.cloudCollapseMobile}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        <span>
                          {copy.cloudShowAllMobile(
                            filteredCloudFormats.length - 6,
                            filteredCloudFormats.length,
                          )}
                        </span>
                      </>
                    )}
                  </button>
                )}
            </>
          )}
        </div>

        <p className="hidden text-[0.68rem] text-[var(--pt-ink-muted)] sm:block">
          {copy.cloudDragTip}
        </p>
      </div>
    )
  }

  const renderSourceInputStrip = () => (
    <div
      className="flex flex-col gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 text-[0.72rem]">
        <span className="font-bold text-[var(--pt-ink)]">
          {copy.inputUniverseHeading}
        </span>
        <span className="pt-mono text-[0.66rem] text-[var(--pt-accent)] sm:hidden">
          {copy.inputUniverseSub}
        </span>
      </div>

      <div className="pt-conv-hscroll flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {(INPUT_FORMAT_PILLS[locale] ?? INPUT_FORMAT_PILLS.en).map(
          (pill, idx, arr) => {
            const isMoreBadge = idx === arr.length - 1
            return (
              <span
                key={pill}
                className={`inline-flex shrink-0 items-center px-2 py-0.5 pt-mono text-[0.66rem] font-semibold ${
                  isMoreBadge
                    ? 'bg-[var(--pt-accent)] text-white'
                    : 'border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {pill}
              </span>
            )
          },
        )}
      </div>
    </div>
  )

  const renderHiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      accept={accept}
      onChange={handleFileInputChange}
      className="hidden"
      tabIndex={-1}
    />
  )

  if (!showFullDial) {
    // Compact interactive magnetic drop bar when files are loaded
    return (
      <div
        onDragOver={handleStageDragOver}
        onDragLeave={handleStageDragLeave}
        onDrop={(e) => extractIncomingDrop(e)}
        className={`pt-panel space-y-3 p-3.5 transition-colors ${
          isDragOverStage ? 'border-[var(--pt-accent)]' : ''
        }`}
      >
        {renderHiddenFileInput}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.compactPickMore}</span>
            </ToolButton>

            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => setExpandedWhenLoaded(true)}
            >
              <ChevronDown className="h-3.5 w-3.5" />
              <span>{copy.expandDial}</span>
            </ToolButton>

            <ToolButton
              variant={showCompactAllWall ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setShowCompactAllWall((v) => !v)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {copy.compactAllFormatsToggle(ALL_CONVERTER_FORMATS.length)}
              </span>
            </ToolButton>
          </div>

          <div className="hidden items-center gap-1.5 sm:flex">
            <ToolBadge tone="accent">
              {copy.heroCountOutput(ALL_CONVERTER_FORMATS.length)}
            </ToolBadge>
            <ToolBadge tone="neutral">{copy.heroCountInput}</ToolBadge>
          </div>
        </div>

        <p className="text-xs text-[var(--pt-ink-muted)]">
          {copy.compactDropHint}
        </p>

        {/* Pinned Wheel Quick Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {wheelFormats.map((fmt) => {
            const active = activeFormat === fmt
            const hovered = hoveredFormat === fmt
            const fmtMeta = CONVERTER_FORMAT_META[fmt]
            const isWasm = needsWasmBadge(fmt)
            return (
              <button
                key={fmt}
                type="button"
                data-active={active || hovered}
                onClick={() => {
                  onPlaySound?.('tick')
                  onSelectFormat(fmt)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setIsDragOverStage(true)
                  setHoveredFormat(fmt)
                  emitHoverTick(`compact-${fmt}`)
                }}
                onDragLeave={() => {
                  setHoveredFormat((cur) => (cur === fmt ? null : cur))
                }}
                onDrop={(e) => extractIncomingDrop(e, fmt)}
                className={`pt-tab inline-flex cursor-pointer items-center gap-1 px-3 py-1.5 pt-mono text-xs font-semibold transition-transform ${
                  hovered ? 'scale-105 border-[var(--pt-accent)]' : ''
                }`}
              >
                <span>{fmtMeta.label}</span>
                {isWasm && <Zap className="h-2.5 w-2.5 opacity-75" />}
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => {
              onPlaySound?.('tick')
              fileInputRef.current?.click()
            }}
            onDragOver={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setIsDragOverStage(true)
              setHoveringShowdown(true)
              emitHoverTick('compact-showdown')
            }}
            onDragLeave={() => setHoveringShowdown(false)}
            onDrop={(e) => extractIncomingDrop(e, undefined, true)}
            className={`flex cursor-pointer items-center gap-1 border px-2.5 py-1.5 pt-mono text-xs font-semibold transition-transform ${
              hoveringShowdown
                ? 'scale-105 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                : 'border-dashed border-[var(--pt-accent)] text-[var(--pt-accent)] hover:bg-[var(--pt-surface-alt)]'
            }`}
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Trophy className="h-3 w-3" />
            <span>{copy.showdownTarget}</span>
          </button>
        </div>

        {showCompactAllWall && (
          <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
            {renderInteractiveFormatCloud({ fullWidth: true })}
            {renderSourceInputStrip()}
          </div>
        )}
      </div>
    )
  }

  // Full Above-the-Fold 2-Column Hero: Left Rotary Wheel + Right 20-Format Cloud & 100+ Input Universe
  const progressCircumference = 2 * Math.PI * 102
  const progressDashOffset =
    progressCircumference *
    (1 - Math.max(0, Math.min(100, convertProgressPct)) / 100)

  return (
    <div
      onDragOver={handleStageDragOver}
      onDragLeave={handleStageDragLeave}
      onDrop={(e) => extractIncomingDrop(e)}
      className="pt-panel @container space-y-4 overflow-hidden p-4 sm:p-5"
    >
      {renderHiddenFileInput}

      {/* Hero Capability Strip — immediately communicates breadth */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="pt-eyebrow">{copy.eyebrow}</span>
          <ToolBadge tone="accent">
            <Sparkles className="h-3 w-3" />
            <span>{copy.heroCountOutput(ALL_CONVERTER_FORMATS.length)}</span>
          </ToolBadge>
          <ToolBadge tone="accent2">
            <Layers className="h-3 w-3" />
            <span>{copy.heroCountInput}</span>
          </ToolBadge>
        </div>

        {hasItems && (
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() => setExpandedWhenLoaded(false)}
          >
            <ChevronUp className="h-3.5 w-3.5" />
            <span>{copy.collapseDial}</span>
          </ToolButton>
        )}
      </div>

      {/* Hero-First 2-Column Stage: Left (~64%) = Expansive Rotary Drop Stage, Right (~36%) = Compact Pro Format Rail */}
      <div className="grid grid-cols-1 items-stretch gap-4 @[780px]:grid-cols-[minmax(0,1fr)_316px] @[960px]:grid-cols-[minmax(0,1fr)_348px]">
        {/* Left Hero Column: Generous Drop Well + Enlarged Rotary Aperture Wheel + Showdown Dock */}
        <div
          className={`flex flex-col items-center justify-center border border-dashed px-3 py-5 transition-colors sm:px-6 sm:py-6 ${
            isDragOverStage
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface)]'
          }`}
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div
            data-dragging={isDragOverStage}
            className="pt-conv-dial-ring relative mx-auto aspect-square w-full max-w-[324px] rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] select-none sm:max-w-[420px] @[780px]:max-w-[448px] @[960px]:max-w-[480px]"
          >
            <svg
              viewBox="0 0 240 240"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {Array.from({ length: 36 }).map((_, i) => {
                const deg = i * 10
                const major = i % 3 === 0
                return (
                  <line
                    key={i}
                    x1="120"
                    y1={major ? '8' : '11'}
                    x2="120"
                    y2={major ? '16' : '15'}
                    stroke="currentColor"
                    strokeWidth={major ? '1.6' : '1'}
                    className={
                      major
                        ? 'text-[var(--pt-border-strong,var(--pt-border))]'
                        : 'text-[var(--pt-border)] opacity-50'
                    }
                    transform={`rotate(${deg} 120 120)`}
                  />
                )
              })}

              <circle
                cx="120"
                cy="120"
                r="93"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="4 6"
                data-fast={isDragOverStage || converting}
                className="pt-conv-orbit-dashed origin-center text-[var(--pt-border)] opacity-60"
              />

              {converting && (
                <circle
                  cx="120"
                  cy="120"
                  r="102"
                  fill="none"
                  stroke="var(--pt-accent)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={progressCircumference}
                  strokeDashoffset={progressDashOffset}
                  transform="rotate(-90 120 120)"
                  style={{ transition: 'stroke-dashoffset 160ms ease' }}
                />
              )}
            </svg>

            {/* Rotating Magnetic Pointer Needle (fades out cleanly when an off-wheel format is active) */}
            <div
              aria-hidden="true"
              className={`pt-conv-needle pointer-events-none absolute inset-0 ${
                focusedPetal ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                transform: `rotate(${(focusedPetal?.angleDeg ?? -90) + 90}deg)`,
              }}
            >
              <div className="absolute top-[18.5%] left-1/2 h-[13.5%] w-0.5 -translate-x-1/2 rounded-full bg-[var(--pt-accent)] opacity-80" />
              <div className="absolute top-[17%] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[var(--pt-accent)]" />
            </div>

            {/* 7 Radial Magnetic Format Petals */}
            {petals.map((petal) => {
              const isActive = activeFormat === petal.fmt
              const isHovered = hoveredFormat === petal.fmt
              const isWasm = needsWasmBadge(petal.fmt)
              const tag = PETAL_SHORT_TAGS[petal.fmt]
              return (
                <button
                  key={petal.fmt}
                  type="button"
                  data-active={isActive}
                  data-hovered={isHovered}
                  onClick={() => {
                    onPlaySound?.('tick')
                    onSelectFormat(petal.fmt)
                  }}
                  onMouseEnter={() => setHoveredFormat(petal.fmt)}
                  onMouseLeave={() => {
                    setHoveredFormat((cur) => (cur === petal.fmt ? null : cur))
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setIsDragOverStage(true)
                    setHoveringShowdown(false)
                    setHoveredFormat(petal.fmt)
                    emitHoverTick(`petal-${petal.fmt}`)
                  }}
                  onDragLeave={() => {
                    setHoveredFormat((cur) => (cur === petal.fmt ? null : cur))
                  }}
                  onDrop={(e) => extractIncomingDrop(e, petal.fmt)}
                  style={{
                    left: `${petal.xPct}%`,
                    top: `${petal.yPct}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`pt-conv-petal absolute z-10 flex min-w-[66px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-2.5 py-1.5 text-center sm:min-w-[82px] sm:px-3 sm:py-2 ${
                    isHovered
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                      : isActive
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                  }`}
                >
                  <span className="flex items-center gap-0.5 pt-mono text-xs font-extrabold tracking-tight sm:text-[0.8125rem]">
                    <span>{petal.label}</span>
                    {isWasm && (
                      <Zap
                        className={`h-2.5 w-2.5 ${
                          isHovered
                            ? 'text-white'
                            : magickStatus.phase === 'ready'
                              ? 'text-[var(--pt-success,var(--pt-accent))]'
                              : 'text-[var(--pt-accent)]'
                        }`}
                      />
                    )}
                  </span>
                  <span
                    className={`mt-0.5 text-[0.62rem] leading-none font-medium sm:text-[0.66rem] ${
                      isHovered ? 'text-white/90' : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {tag[locale] ?? tag.en}
                  </span>
                </button>
              )
            })}

            {/* Enlarged Center Aperture Core */}
            <button
              type="button"
              data-idle={!isDragOverStage && !converting}
              data-hot={isDragOverStage || hoveringShowdown}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setIsDragOverStage(true)
                setHoveredFormat(null)
                setHoveringShowdown(false)
                emitHoverTick('core')
              }}
              onDrop={(e) => extractIncomingDrop(e)}
              className="pt-conv-aperture-core absolute top-1/2 left-1/2 z-10 flex h-[44%] w-[44%] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full border-2 border-dashed border-[var(--pt-border-strong,var(--pt-border))] bg-[var(--pt-surface-elevated)] p-3.5 text-center hover:border-[var(--pt-accent)] sm:p-4"
            >
              {converting ? (
                <Loader2 className="h-6 w-6 animate-spin text-[var(--pt-accent)] sm:h-7 sm:w-7" />
              ) : (
                <Upload className="h-5 w-5 text-[var(--pt-accent)] sm:h-6 sm:w-6" />
              )}

              <span className="mt-2 pt-mono text-xs leading-snug font-bold text-[var(--pt-ink)] sm:text-[0.8125rem]">
                {hoveringShowdown
                  ? copy.releaseToShowdown
                  : isDragOverStage && hoveredFormat
                    ? isDraggingQueueItem
                      ? copy.releaseToOverride(
                          CONVERTER_FORMAT_META[hoveredFormat].label,
                        )
                      : copy.releaseToConvert(
                          CONVERTER_FORMAT_META[hoveredFormat].label,
                        )
                    : isDragOverStage
                      ? copy.releaseToConvert(
                          CONVERTER_FORMAT_META[activeFormat].label,
                        )
                      : copy.centerAction}
              </span>

              <span
                className="mt-1.5 inline-flex items-center gap-1 bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.68rem] font-bold text-[var(--pt-accent)] sm:text-xs"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                → {CONVERTER_FORMAT_META[focusedFormat].label}
              </span>
            </button>
          </div>

          {/* Dedicated 4-Format Showdown Drop Dock */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setIsDragOverStage(true)
                setHoveredFormat(null)
                setHoveringShowdown(true)
                emitHoverTick('showdown-dock')
              }}
              onDragLeave={() => setHoveringShowdown(false)}
              onDrop={(e) => extractIncomingDrop(e, undefined, true)}
              className={`flex cursor-pointer items-center gap-1.5 border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                hoveringShowdown
                  ? 'scale-105 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white shadow-md'
                  : 'border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-solid'
              }`}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Trophy
                className={`h-3.5 w-3.5 ${
                  hoveringShowdown ? 'text-white' : 'text-[var(--pt-accent)]'
                }`}
              />
              <span className="pt-mono">{copy.showdownTarget}</span>
              <span
                className={`text-[0.68rem] ${
                  hoveringShowdown ? 'text-white/90' : 'text-[var(--pt-ink-muted)]'
                }`}
              >
                · {copy.showdownTargetSub}
              </span>
            </button>
          </div>

          <p className="mt-2 text-center text-[0.72rem] text-[var(--pt-ink-muted)]">
            {copy.dropPrompt}
          </p>
        </div>

        {/* Right Secondary Column: Compact 20-Format Rail (always drop-ready without overshadowing the dial) */}
        <aside
          className="min-w-0 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          {renderInteractiveFormatCloud()}
        </aside>
      </div>

      {/* Slim Full-Width 100+ Source Input Capability Strip */}
      {renderSourceInputStrip()}

      {/* 3 Draggable Tactile Demo Cards */}
      <div className="border-t border-[var(--pt-border-subtle)] pt-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
          <span className="font-semibold text-[var(--pt-ink-soft)]">
            {copy.demoHeading}
          </span>
          <span className="hidden pt-mono text-[0.7rem] text-[var(--pt-accent)] sm:inline">
            {copy.demoDragTip}
          </span>
        </div>

        <div className="pt-conv-hscroll flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
          {DEMO_CARDS.map((card) => {
            const info = copy.demos[card.kind]
            const isDraggingThis = draggingDemoKind === card.kind
            return (
              <button
                key={card.kind}
                type="button"
                draggable
                data-tilt={card.tilt}
                data-dragging={isDraggingThis}
                onDragStart={(e) => {
                  setDraggingDemoKind(card.kind)
                  e.dataTransfer.effectAllowed = 'copy'
                  e.dataTransfer.setData(CONVERTER_DEMO_DRAG_MIME, card.kind)
                  e.dataTransfer.setData('text/plain', info.filename)
                  onPlaySound?.('tick')
                }}
                onDragEnd={() => setDraggingDemoKind(null)}
                onClick={() => {
                  onPlaySound?.('lock')
                  onTriggerDemo(
                    card.kind,
                    undefined,
                    card.kind === 'photo-detail',
                  )
                }}
                className="pt-conv-demo-card group flex min-w-[232px] shrink-0 snap-start cursor-grab items-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5 text-left hover:border-[var(--pt-accent)] active:cursor-grabbing sm:min-w-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ background: card.gradient }}
                >
                  {card.kind === 'fake-jpg' ? (
                    <FileWarning className="h-5 w-5" />
                  ) : card.kind === 'vector-svg' ? (
                    <Layers className="h-5 w-5" />
                  ) : (
                    <ImageIcon className="h-5 w-5" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-[var(--pt-ink)]">
                      {info.title}
                    </span>
                    <span
                      className="shrink-0 bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.62rem] font-semibold text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {info.badge}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate pt-mono text-[0.68rem] text-[var(--pt-ink-muted)]">
                    {info.filename}
                  </div>
                  <div className="mt-0.5 truncate text-[0.7rem] text-[var(--pt-ink-soft)]">
                    {info.desc}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
