import {
  AlignCenter,
  AlignEndHorizontal,
  AlignStartHorizontal,
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Columns3,
  Copy,
  CopyPlus,
  Download,
  FlipHorizontal2,
  GripVertical,
  Hand,
  ImagePlus,
  LayoutGrid,
  LayoutTemplate,
  Move,
  RotateCcw,
  RotateCw,
  Rows3,
  Scissors,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage } from '#/tools/image/ImageDropzone'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  CANVAS_ASPECT_MAP,
  COLLAGE_GRADIENTS,
  COLLAGE_TEMPLATES,
  SOLID_SWATCHES,
  computeCollageLayout,
  createCollageDemoFiles,
  detectVerticalOverlapPct,
  pickRecommendedTemplateId,
  renderCollageToCanvas,
} from '#/tools/image/collageLayout'
import type {
  BackgroundMode,
  BadgeMode,
  BadgePosition,
  CanvasAspectKey,
  CollageItem,
  CollageLayoutConfig,
  CollageTemplate,
  CrossAlign,
  GridFit,
  LayoutMode,
  StitchSizeMode,
} from '#/tools/image/collageLayout'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import {
  FORMAT_META,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'
type SidebarTab = 'layout' | 'style' | 'export'
type DragMode = 'pan' | 'swap'

const ASPECT_OPTIONS: readonly CanvasAspectKey[] = [
  '1:1',
  '4:5',
  '3:4',
  '4:3',
  '16:9',
  '9:16',
  '3:2',
  '2:3',
]

const LANDING_ASPECT_OPTIONS: readonly CanvasAspectKey[] = [
  '4:3',
  '1:1',
  '4:5',
  '16:9',
  '9:16',
  '3:2',
]

const OUTPUT_WIDTH_PRESETS = [1080, 1440, 1920, 2400] as const
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT_RE.test(file.name)
}

interface CollageCopy {
  stageEyebrow: string
  dropHint: string
  uploadPhotos: string
  dropOverlay: string
  loadDemoBtn: string
  loadingDemo: string
  addMore: string
  sortName: string
  reverseOrder: string
  shuffleOrder: string
  clearAll: string
  tabLayout: string
  tabStyle: string
  tabExport: string
  modeVertical: string
  modeHorizontal: string
  modeTemplate: string
  modeGrid: string
  modeMasonry: string
  modeSubtitle: string
  sizeModeLabel: string
  sizeMax: string
  sizeMin: string
  sizeCustom: string
  sizeOriginal: string
  customWidthLabel: string
  customHeightLabel: string
  alignLabel: string
  alignStart: string
  alignCenter: string
  alignEnd: string
  smartOverlapBtn: string
  resetTrimsBtn: string
  overlapFound: (n: number) => string
  overlapNone: string
  templateLabel: string
  showAllTemplates: string
  showMatchedTemplates: string
  templateSlotWarning: (shown: number, total: number) => string
  canvasAspectLabel: string
  outputWidthLabel: string
  columnsLabel: string
  cellAspectLabel: string
  fitLabel: string
  fitCover: string
  fitContain: string
  subtitleHeightLabel: (v: number) => string
  subtitleHint: string
  spacingPresets: string
  presetSeamless: string
  presetTight: string
  presetEditorial: string
  gapLabel: (v: number) => string
  paddingLabel: (v: number) => string
  radiusLabel: (v: number) => string
  borderWidthLabel: (v: number) => string
  shadowLabel: (v: number) => string
  bgModeLabel: string
  bgSolid: string
  bgGradient: string
  bgTransparent: string
  badgeModeLabel: string
  badgeNone: string
  badgeNumbers: string
  badgeCaptions: string
  badgePosLabel: string
  posTopLeft: string
  posBottomLeft: string
  posBottomCenter: string
  formatLabel: string
  webpUnsupported: string
  qualityLabel: (v: number) => string
  estimatedSize: string
  clampedNotice: string
  exportBtn: string
  copyPngBtn: string
  copiedBtn: string
  copyError: string
  exportError: string
  previewEyebrow: string
  previewTitle: (w: number, h: number) => string
  dragModePan: string
  dragModeSwap: string
  canvasHintPan: string
  canvasHintSwap: string
  selectedTitle: (idx: number, name: string) => string
  zoomLabel: (v: number) => string
  trimStartVertical: (v: number) => string
  trimEndVertical: (v: number) => string
  trimStartHorizontal: (v: number) => string
  trimEndHorizontal: (v: number) => string
  captionPlaceholder: string
  rotateTip: string
  flipTip: string
  duplicateTip: string
  resetItemTip: string
  deleteTip: string
  queueEyebrow: string
  queueTitle: (n: number) => string
  queueDragHint: string
}

const COPY: Record<LocaleId, CollageCopy> = {
  en: {
    stageEyebrow: 'Collage Stage',
    dropHint: 'Drop multiple photos or paste (⌘V / Ctrl+V)',
    uploadPhotos: 'Upload Photos',
    dropOverlay: 'Drop photos to add to collage',
    loadDemoBtn: 'Load 4 Demo Photos',
    loadingDemo: 'Creating demos…',
    addMore: 'Add Images',
    sortName: 'Sort A–Z',
    reverseOrder: 'Reverse',
    shuffleOrder: 'Shuffle',
    clearAll: 'Clear All',
    tabLayout: 'Layout',
    tabStyle: 'Style',
    tabExport: 'Export',
    modeVertical: 'Vertical',
    modeHorizontal: 'Horizontal',
    modeTemplate: 'Templates',
    modeGrid: 'Grid',
    modeMasonry: 'Masonry',
    modeSubtitle: 'Subtitles',
    sizeModeLabel: 'Width / Height Alignment',
    sizeMax: 'Match Largest (Uniform)',
    sizeMin: 'Match Smallest (No Upscale)',
    sizeCustom: 'Custom Target Size',
    sizeOriginal: 'Keep Original Pixels',
    customWidthLabel: 'Target Width (px)',
    customHeightLabel: 'Target Height (px)',
    alignLabel: 'Cross-Axis Align',
    alignStart: 'Start',
    alignCenter: 'Center',
    alignEnd: 'End',
    smartOverlapBtn: 'Auto-Trim Overlaps',
    resetTrimsBtn: 'Reset Trims',
    overlapFound: (n) => `Auto-trimmed overlapping seams on ${n} image(s).`,
    overlapNone: 'No obvious overlapping scroll regions detected.',
    templateLabel: 'Bento & Editorial Templates',
    showAllTemplates: 'All',
    showMatchedTemplates: 'Matched',
    templateSlotWarning: (shown, total) =>
      `Template displays ${shown} of ${total} images — reorder or pick a larger template.`,
    canvasAspectLabel: 'Canvas Aspect Ratio',
    outputWidthLabel: 'Canvas Width (px)',
    columnsLabel: 'Columns',
    cellAspectLabel: 'Cell Ratio',
    fitLabel: 'Image Fit',
    fitCover: 'Cover (Fill & Pan)',
    fitContain: 'Contain (Full Image)',
    subtitleHeightLabel: (v) => `Subtitle Strip Height (${v}%)`,
    subtitleHint:
      'Keeps image #1 in full and stitches only the bottom subtitle strip of images #2+.',
    spacingPresets: 'Quick Spacing',
    presetSeamless: 'Seamless (0)',
    presetTight: 'Tight (8)',
    presetEditorial: 'Editorial (20)',
    gapLabel: (v) => `Gap Spacing (${v} px)`,
    paddingLabel: (v) => `Outer Padding (${v} px)`,
    radiusLabel: (v) => `Corner Radius (${v} px)`,
    borderWidthLabel: (v) => `Image Border (${v} px)`,
    shadowLabel: (v) => `Card Shadow (${v}%)`,
    bgModeLabel: 'Canvas Background',
    bgSolid: 'Solid',
    bgGradient: 'Gradient',
    bgTransparent: 'Transparent',
    badgeModeLabel: 'Overlay Badges',
    badgeNone: 'None',
    badgeNumbers: 'Numbers (1, 2, 3)',
    badgeCaptions: 'Custom Captions',
    badgePosLabel: 'Badge Position',
    posTopLeft: 'Top Left',
    posBottomLeft: 'Bottom Left',
    posBottomCenter: 'Bottom Center',
    formatLabel: 'Output Format',
    webpUnsupported: 'WebP encoding is not supported by this browser; switched to PNG.',
    qualityLabel: (v) => `Compression Quality (${v}%)`,
    estimatedSize: 'Estimated Size',
    clampedNotice: 'Auto-scaled to stay within Safari/iOS 16MP canvas safety budget.',
    exportBtn: 'Download',
    copyPngBtn: 'Copy PNG',
    copiedBtn: 'Copied!',
    copyError: 'Clipboard image copy is unavailable in this browser. Please download instead.',
    exportError: 'Failed to export collage. Try PNG format or a smaller canvas width.',
    previewEyebrow: 'Interactive Stage',
    previewTitle: (w, h) => `Live Preview (${w} × ${h} px)`,
    dragModePan: 'Drag to Pan',
    dragModeSwap: 'Drag to Swap',
    canvasHintPan: 'Click any photo to select · Drag inside cell to pan · Double-click to reset',
    canvasHintSwap: 'Drag any photo directly onto another slot to swap their positions',
    selectedTitle: (idx, name) => `#${idx + 1} · ${name}`,
    zoomLabel: (v) => `Zoom ${v.toFixed(2)}×`,
    trimStartVertical: (v) => `Top Trim ${v}%`,
    trimEndVertical: (v) => `Bottom Trim ${v}%`,
    trimStartHorizontal: (v) => `Left Trim ${v}%`,
    trimEndHorizontal: (v) => `Right Trim ${v}%`,
    captionPlaceholder: 'Badge text (e.g. Before / After)',
    rotateTip: 'Rotate 90°',
    flipTip: 'Flip Horizontal',
    duplicateTip: 'Duplicate',
    resetItemTip: 'Reset Framing & Trim',
    deleteTip: 'Remove Image',
    queueEyebrow: 'Image Order',
    queueTitle: (n) => `${n} Image(s) in Sequence`,
    queueDragHint: 'Drag cards to reorder · Click to edit',
  },
  'zh-CN': {
    stageEyebrow: '拼图画布',
    dropHint: '拖入多张照片、点击选择或直接粘贴 (⌘V / Ctrl+V)',
    uploadPhotos: '上传多张照片',
    dropOverlay: '松开即可载入拼图照片',
    loadDemoBtn: '加载 4 张示例图体验',
    loadingDemo: '生成示例图…',
    addMore: '继续添加',
    sortName: '按名称排序',
    reverseOrder: '倒序',
    shuffleOrder: '打乱',
    clearAll: '清空',
    tabLayout: '布局',
    tabStyle: '样式',
    tabExport: '导出',
    modeVertical: '纵向长图',
    modeHorizontal: '横向拼接',
    modeTemplate: '模板拼图',
    modeGrid: '自由网格',
    modeMasonry: '瀑布流',
    modeSubtitle: '电影台词',
    sizeModeLabel: '尺寸对齐策略',
    sizeMax: '统一最大边（无留白）',
    sizeMin: '统一最小边（不拉伸放大）',
    sizeCustom: '自定义目标尺寸',
    sizeOriginal: '保持原始像素尺寸',
    customWidthLabel: '目标宽度 (px)',
    customHeightLabel: '目标高度 (px)',
    alignLabel: '辅轴对齐方式',
    alignStart: '靠前',
    alignCenter: '居中',
    alignEnd: '靠后',
    smartOverlapBtn: '智能去重拼接',
    resetTrimsBtn: '重置裁边',
    overlapFound: (n) => `已自动识别并裁去 ${n} 处相邻截图的重叠区域。`,
    overlapNone: '未检测到明显重叠的滚动区域，可点击单图手动微调上下裁边。',
    templateLabel: '经典 Bento / 杂志模板',
    showAllTemplates: '全部模板',
    showMatchedTemplates: '按图数推荐',
    templateSlotWarning: (shown, total) =>
      `当前模板展示前 ${shown} 张（共 ${total} 张），可拖拽换位或切换更多格模板。`,
    canvasAspectLabel: '画布比例',
    outputWidthLabel: '画布宽度 (px)',
    columnsLabel: '列数',
    cellAspectLabel: '单格比例',
    fitLabel: '单格适配方式',
    fitCover: '裁切填满（可拖拽构图）',
    fitContain: '完整保留（不裁切）',
    subtitleHeightLabel: (v) => `台词条截取高度（底部 ${v}%）`,
    subtitleHint: '第 1 张保留完整画面，第 2 张起自动仅截取底部台词条无缝拼接。',
    spacingPresets: '快捷间距预设',
    presetSeamless: '无缝 (0)',
    presetTight: '紧凑 (8)',
    presetEditorial: '画册 (20)',
    gapLabel: (v) => `图片间距（${v} px）`,
    paddingLabel: (v) => `画布外边距（${v} px）`,
    radiusLabel: (v) => `图片圆角（${v} px）`,
    borderWidthLabel: (v) => `图片边框（${v} px）`,
    shadowLabel: (v) => `柔和投影（${v}%）`,
    bgModeLabel: '画布背景',
    bgSolid: '纯色',
    bgGradient: '渐变',
    bgTransparent: '透明',
    badgeModeLabel: '角标 / 标签',
    badgeNone: '关闭',
    badgeNumbers: '数字序号 (1, 2, 3)',
    badgeCaptions: '自定义文字标签',
    badgePosLabel: '角标位置',
    posTopLeft: '左上角',
    posBottomLeft: '左下角',
    posBottomCenter: '底部居中',
    formatLabel: '导出格式',
    webpUnsupported: '当前浏览器不支持 WebP 编码，已自动切换为 PNG。',
    qualityLabel: (v) => `压缩画质（${v}%）`,
    estimatedSize: '预估体积',
    clampedNotice: '已按浏览器 1600 万像素安全上限自动等比缩放，防止 Safari 导出空白。',
    exportBtn: '导出成品',
    copyPngBtn: '复制 PNG',
    copiedBtn: '已复制',
    copyError: '当前浏览器不支持直接复制图片，请点击导出下载。',
    exportError: '导出失败，请尝试切换 PNG 或调小画布宽度。',
    previewEyebrow: '交互画布',
    previewTitle: (w, h) => `实时预览（${w} × ${h} px）`,
    dragModePan: '拖拽调构图',
    dragModeSwap: '拖拽换位置',
    canvasHintPan: '点击画布中任意图片选中 · 格内拖拽平移构图 · 双击重置居中',
    canvasHintSwap: '在画布中将任意图片直接拖到另一格上即可互换位置',
    selectedTitle: (idx, name) => `第 ${idx + 1} 张 · ${name}`,
    zoomLabel: (v) => `缩放 ${v.toFixed(2)}×`,
    trimStartVertical: (v) => `裁去顶部 ${v}%`,
    trimEndVertical: (v) => `裁去底部 ${v}%`,
    trimStartHorizontal: (v) => `裁去左侧 ${v}%`,
    trimEndHorizontal: (v) => `裁去右侧 ${v}%`,
    captionPlaceholder: '输入标签文字（如 Before / After）',
    rotateTip: '顺时针旋转 90°',
    flipTip: '水平镜像翻转',
    duplicateTip: '复制一份',
    resetItemTip: '重置构图与裁边',
    deleteTip: '移除此图',
    queueEyebrow: '图片队列',
    queueTitle: (n) => `已加载 ${n} 张图片`,
    queueDragHint: '拖拽卡片调整顺序 · 点击选中微调',
  },
  ja: {
    stageEyebrow: 'コラージュステージ',
    dropHint: '複数画像をドロップ、選択、または貼り付け (⌘V / Ctrl+V)',
    uploadPhotos: '写真をアップロード',
    dropOverlay: 'ドロップしてコラージュに追加',
    loadDemoBtn: 'サンプル4枚で試す',
    loadingDemo: 'サンプル生成中…',
    addMore: '画像を追加',
    sortName: '名前順',
    reverseOrder: '逆順',
    shuffleOrder: 'シャッフル',
    clearAll: '全削除',
    tabLayout: 'レイアウト',
    tabStyle: 'スタイル',
    tabExport: '出力',
    modeVertical: '縦連結',
    modeHorizontal: '横連結',
    modeTemplate: 'テンプレート',
    modeGrid: 'グリッド',
    modeMasonry: 'メイソンリー',
    modeSubtitle: '映画字幕',
    sizeModeLabel: 'サイズ揃え方式',
    sizeMax: '最大サイズに揃える',
    sizeMin: '最小サイズに揃える（拡大なし）',
    sizeCustom: 'カスタム基準サイズ',
    sizeOriginal: '元のピクセルサイズを維持',
    customWidthLabel: '基準幅 (px)',
    customHeightLabel: '基準高さ (px)',
    alignLabel: '交差軸の揃え',
    alignStart: '先頭',
    alignCenter: '中央',
    alignEnd: '末尾',
    smartOverlapBtn: '重複部分を自動カット',
    resetTrimsBtn: 'トリム解除',
    overlapFound: (n) => `${n} 箇所のスクショ重複部分を自動トリミングしました。`,
    overlapNone: '明確な重複領域は検出されませんでした。手動で上下トリムを調整できます。',
    templateLabel: 'コラージュテンプレート',
    showAllTemplates: 'すべて',
    showMatchedTemplates: '枚数に最適',
    templateSlotWarning: (shown, total) =>
      `このテンプレートは先頭 ${shown} 枚を表示します（全 ${total} 枚）。`,
    canvasAspectLabel: 'キャンバス比率',
    outputWidthLabel: '出力幅 (px)',
    columnsLabel: '列数',
    cellAspectLabel: 'セル比率',
    fitLabel: 'フィット方式',
    fitCover: '全面表示（ドラッグ調整可）',
    fitContain: '全体収容（切り抜きなし）',
    subtitleHeightLabel: (v) => `字幕帯の高さ（下部 ${v}%）`,
    subtitleHint: '1枚目を全体表示し、2枚目以降は下部の字幕帯だけを連続連結します。',
    spacingPresets: '余白プリセット',
    presetSeamless: 'シームレス (0)',
    presetTight: 'タイト (8)',
    presetEditorial: 'エディトリアル (20)',
    gapLabel: (v) => `画像間隔（${v} px）`,
    paddingLabel: (v) => `外側余白（${v} px）`,
    radiusLabel: (v) => `角丸半径（${v} px）`,
    borderWidthLabel: (v) => `枠線太さ（${v} px）`,
    shadowLabel: (v) => `ドロップシャドウ（${v}%）`,
    bgModeLabel: '背景スタイル',
    bgSolid: '単色',
    bgGradient: 'グラデーション',
    bgTransparent: '透過',
    badgeModeLabel: 'ラベル・番号',
    badgeNone: 'なし',
    badgeNumbers: '番号 (1, 2, 3)',
    badgeCaptions: 'カスタム見出し',
    badgePosLabel: '表示位置',
    posTopLeft: '左上',
    posBottomLeft: '左下',
    posBottomCenter: '下部中央',
    formatLabel: '出力形式',
    webpUnsupported: 'このブラウザは WebP 出力非対応のため PNG に切替えました。',
    qualityLabel: (v) => `画質（${v}%）`,
    estimatedSize: '推定ファイルサイズ',
    clampedNotice: 'Safari/iOS の 16MP 制限内に収めるため自動スケーリングしました。',
    exportBtn: 'ダウンロード',
    copyPngBtn: 'PNGコピー',
    copiedBtn: 'コピー済',
    copyError: 'クリップボードコピーに対応していません。ダウンロードをご利用ください。',
    exportError: '出力に失敗しました。PNG形式や小さめの幅をお試しください。',
    previewEyebrow: 'インタラクティブプレビュー',
    previewTitle: (w, h) => `リアルタイム結果（${w} × ${h} px）`,
    dragModePan: 'ドラッグで構図調整',
    dragModeSwap: 'ドラッグで入替',
    canvasHintPan: '画像をクリックして選択 · セル内ドラッグで位置調整 · ダブルクリックでリセット',
    canvasHintSwap: '画像を別のセルへドラッグ＆ドロップすると位置を入れ替えられます',
    selectedTitle: (idx, name) => `#${idx + 1} · ${name}`,
    zoomLabel: (v) => `拡大 ${v.toFixed(2)}×`,
    trimStartVertical: (v) => `上カット ${v}%`,
    trimEndVertical: (v) => `下カット ${v}%`,
    trimStartHorizontal: (v) => `左カット ${v}%`,
    trimEndHorizontal: (v) => `右カット ${v}%`,
    captionPlaceholder: 'ラベル文字（例: Before / After）',
    rotateTip: '90°回転',
    flipTip: '左右反転',
    duplicateTip: '複製',
    resetItemTip: '構図とカットをリセット',
    deleteTip: '画像を削除',
    queueEyebrow: '画像の並び順',
    queueTitle: (n) => `${n} 枚の画像`,
    queueDragHint: 'ドラッグで並べ替え · クリックで詳細調整',
  },
}

function createCollageItem(image: CollageItem['image'], idSuffix: string): CollageItem {
  return {
    id: `${Date.now()}-${idSuffix}-${Math.random().toString(36).slice(2, 7)}`,
    image,
    panX: 0,
    panY: 0,
    zoom: 1,
    rotation: 0,
    flipH: false,
    trimStartPct: 0,
    trimEndPct: 0,
    caption: '',
  }
}

function TemplateMiniIcon({
  template,
  active,
}: {
  template: CollageTemplate
  active: boolean
}) {
  return (
    <svg viewBox="0 0 40 30" className="h-7 w-9 shrink-0" aria-hidden="true">
      {template.slots.map((slot, idx) => {
        const pad = 1.4
        const x = slot.x * 36 + 2 + (slot.x > 0.001 ? pad / 2 : 0)
        const y = slot.y * 26 + 2 + (slot.y > 0.001 ? pad / 2 : 0)
        const r = (slot.x + slot.w) * 36 + 2 - (slot.x + slot.w < 0.999 ? pad / 2 : 0)
        const b = (slot.y + slot.h) * 26 + 2 - (slot.y + slot.h < 0.999 ? pad / 2 : 0)
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={Math.max(2, r - x)}
            height={Math.max(2, b - y)}
            rx={1.5}
            fill={active ? 'var(--pt-accent)' : 'currentColor'}
            fillOpacity={active ? 0.85 : 0.22}
            stroke={active ? 'var(--pt-accent)' : 'currentColor'}
            strokeOpacity={active ? 1 : 0.55}
            strokeWidth={0.9}
          />
        )
      })}
    </svg>
  )
}

export function ImageCollageTool() {
  const copy = useLocalizedCopy(COPY)
  const [items, setItems] = useState<CollageItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('layout')
  const [dragMode, setDragMode] = useState<DragMode>('pan')

  // Layout states
  const [layout, setLayout] = useState<LayoutMode>('template')
  const [stitchSizeMode, setStitchSizeMode] = useState<StitchSizeMode>('max')
  const [customAxisDraft, setCustomAxisDraft] = useState('1440')
  const [crossAlign, setCrossAlign] = useState<CrossAlign>('center')
  const [templateId, setTemplateId] = useState<string>('4-bento')
  const [showAllTemplates, setShowAllTemplates] = useState(false)
  const [canvasAspect, setCanvasAspect] = useState<CanvasAspectKey>('4:3')
  const [outputWidthDraft, setOutputWidthDraft] = useState('1800')
  const [columnsDraft, setColumnsDraft] = useState('2')
  const [cellAspect, setCellAspect] = useState<CollageLayoutConfig['cellAspect']>('1:1')
  const [fit, setFit] = useState<GridFit>('cover')
  const [subtitleRatioPct, setSubtitleRatioPct] = useState(22)

  // Style states
  const [gap, setGap] = useState(14)
  const [padding, setPadding] = useState(20)
  const [radius, setRadius] = useState(12)
  const [borderWidth, setBorderWidth] = useState(0)
  const [borderColor, setBorderColor] = useState('#ffffff')
  const [shadowStrength, setShadowStrength] = useState(18)
  const [bgMode, setBgMode] = useState<BackgroundMode>('solid')
  const [bgColor, setBgColor] = useState('#f7f4ec')
  const [gradientId, setGradientId] = useState('paper')
  const [badgeMode, setBadgeMode] = useState<BadgeMode>('none')
  const [badgePosition, setBadgePosition] = useState<BadgePosition>('top-left')

  // Export & UI feedback states
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [quality, setQuality] = useState(92)
  const [webpSupported, setWebpSupported] = useState(true)
  const [estBytes, setEstBytes] = useState<number | null>(null)
  const [copiedOk, setCopiedOk] = useState(false)
  const [loadingDemo, setLoadingDemo] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Drag reorder & canvas pan/swap refs
  const [draggingQueueId, setDraggingQueueId] = useState<string | null>(null)
  const [swapHoverId, setSwapHoverId] = useState<string | null>(null)
  const [draggingFile, setDraggingFile] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const userPickedTemplateRef = useRef(false)
  const itemsRef = useRef<CollageItem[]>(items)
  itemsRef.current = items
  const unmountedRef = useRef(false)
  const loadRunRef = useRef(0)
  const estimateRunRef = useRef(0)

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = items.length === 0 && (relayScope ? relayScope.isPrimaryStage : true)

  const panSessionRef = useRef<{
    itemId: string
    startClientX: number
    startClientY: number
    startPanX: number
    startPanY: number
    cellScreenW: number
    cellScreenH: number
  } | null>(null)

  const swapSessionRef = useRef<{
    sourceId: string
  } | null>(null)

  useEffect(() => {
    unmountedRef.current = false
    void detectWebpSupport().then((ok) => {
      if (!unmountedRef.current) setWebpSupported(ok)
    })
    return () => {
      unmountedRef.current = true
      itemsRef.current.forEach((it) => revokeLoadedImage(it.image))
    }
  }, [])

  // Parse draft inputs safely without eager clamping
  const customAxisSize = useMemo(() => {
    const n = Number(customAxisDraft.trim())
    if (!Number.isFinite(n) || n < 120) return 1440
    return Math.min(4096, Math.round(n))
  }, [customAxisDraft])

  const outputWidth = useMemo(() => {
    const n = Number(outputWidthDraft.trim())
    if (!Number.isFinite(n) || n < 240) return 1800
    return Math.min(4096, Math.round(n))
  }, [outputWidthDraft])

  const columns = useMemo(() => {
    const n = Number(columnsDraft.trim())
    const minC = layout === 'masonry' ? 2 : 1
    const maxC = layout === 'masonry' ? 5 : 6
    if (!Number.isFinite(n)) return layout === 'masonry' ? 3 : 2
    return Math.max(minC, Math.min(maxC, Math.round(n)))
  }, [columnsDraft, layout])

  const layoutConfig = useMemo<CollageLayoutConfig>(
    () => ({
      layout,
      stitchSizeMode,
      customAxisSize,
      crossAlign,
      templateId,
      canvasAspect,
      outputWidth,
      columns,
      cellAspect,
      fit,
      subtitleRatioPct,
      gap,
      padding,
      radius,
      borderWidth,
      borderColor,
      shadowStrength,
      bgMode,
      bgColor,
      gradientId,
      badgeMode,
      badgePosition,
      opaqueExport: format === 'image/jpeg',
    }),
    [
      layout,
      stitchSizeMode,
      customAxisSize,
      crossAlign,
      templateId,
      canvasAspect,
      outputWidth,
      columns,
      cellAspect,
      fit,
      subtitleRatioPct,
      gap,
      padding,
      radius,
      borderWidth,
      borderColor,
      shadowStrength,
      bgMode,
      bgColor,
      gradientId,
      badgeMode,
      badgePosition,
      format,
    ],
  )

  const computed = useMemo(
    () => computeCollageLayout(items, layoutConfig),
    [items, layoutConfig],
  )

  useEffect(() => {
    if (!canvasRef.current || items.length === 0) return
    renderCollageToCanvas(canvasRef.current, items, layoutConfig, computed)
  }, [items, layoutConfig, computed])

  // Debounced file size estimation
  useEffect(() => {
    if (items.length === 0) {
      setEstBytes(null)
      return
    }
    const runId = ++estimateRunRef.current
    const timer = window.setTimeout(() => {
      if (!canvasRef.current || estimateRunRef.current !== runId || unmountedRef.current) return
      const effectiveFmt: ExportFormat =
        format === 'image/webp' && !webpSupported ? 'image/png' : format
      void canvasToBlob(canvasRef.current, effectiveFmt, quality / 100, bgColor)
        .then((blob) => {
          if (estimateRunRef.current === runId && !unmountedRef.current) {
            setEstBytes(blob.size)
          }
        })
        .catch(() => {
          if (estimateRunRef.current === runId && !unmountedRef.current) {
            setEstBytes(null)
          }
        })
    }, 280)
    return () => window.clearTimeout(timer)
  }, [items, layoutConfig, computed, format, quality, bgColor, webpSupported])

  // Auto-select valid item when selection removed
  useEffect(() => {
    if (items.length === 0) {
      setSelectedId(null)
    } else if (selectedId && !items.some((it) => it.id === selectedId)) {
      setSelectedId(items[0].id)
    }
  }, [items, selectedId])

  const appendFiles = useCallback(async (files: File[]) => {
    const valid = files.filter(isImageFile)
    if (valid.length === 0) return
    const runId = ++loadRunRef.current
    setErrorMsg(null)
    setNotice(null)
    const loaded: CollageItem[] = []
    for (let i = 0; i < valid.length; i++) {
      try {
        const img = await loadImageFromFile(valid[i])
        if (unmountedRef.current || loadRunRef.current !== runId) {
          revokeLoadedImage(img)
          continue
        }
        loaded.push(createCollageItem(img, String(i)))
      } catch {
        // skip unreadable image
      }
    }
    if (unmountedRef.current || loadRunRef.current !== runId) {
      loaded.forEach((it) => revokeLoadedImage(it.image))
      return
    }
    if (loaded.length > 0) {
      const prevCount = itemsRef.current.length
      const nextCount = prevCount + loaded.length
      setItems((prev) => [...prev, ...loaded])
      if (prevCount === 0) {
        setSelectedId(loaded[0].id)
        if (!userPickedTemplateRef.current) {
          setTemplateId(pickRecommendedTemplateId(nextCount))
        }
      }
    }
  }, [])

  const acceptIncomingFiles = useCallback(
    (raw: readonly File[]) => {
      const valid = raw.filter(isImageFile)
      if (valid.length === 0) return
      clearRecentFileRelayMeta(relayTargetId)
      void appendFiles(valid)
    },
    [appendFiles, relayTargetId],
  )

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isImageFile)
      if (valid.length > 0) void appendFiles(valid)
    },
    { disabled: !relayEnabled },
  )

  // Keep global Ctrl/Cmd+V image paste active in both landing and active workspace
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const clipItems = e.clipboardData?.items
      if (!clipItems) return
      const pasted: File[] = []
      for (const item of clipItems) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        acceptIncomingFiles(pasted)
      }
    }
    const onGlobalPointerUp = () => {
      panSessionRef.current = null
      swapSessionRef.current = null
      setSwapHoverId(null)
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('pointerup', onGlobalPointerUp)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('pointerup', onGlobalPointerUp)
    }
  }, [acceptIncomingFiles])

  const rootDragProps = {
    onDragEnter: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current += 1
      setDraggingFile(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDraggingFile(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = 0
      setDraggingFile(false)
      if (e.dataTransfer.files.length > 0) {
        acceptIncomingFiles(Array.from(e.dataTransfer.files))
      }
    },
  }

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      acceptIncomingFiles(Array.from(e.target.files))
    }
    e.target.value = ''
  }

  const handleLoadDemo = async () => {
    if (loadingDemo) return
    setLoadingDemo(true)
    setErrorMsg(null)
    try {
      clearRecentFileRelayMeta(relayTargetId)
      const demoFiles = await createCollageDemoFiles()
      if (!unmountedRef.current) {
        await appendFiles(demoFiles)
      }
    } finally {
      if (!unmountedRef.current) setLoadingDemo(false)
    }
  }

  const updateItem = useCallback((id: string, patch: Partial<CollageItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }, [])

  const moveItem = useCallback((idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const nextIdx = idx + dir
      if (nextIdx < 0 || nextIdx >= prev.length) return prev
      const arr = [...prev]
      const [moved] = arr.splice(idx, 1)
      arr.splice(nextIdx, 0, moved)
      return arr
    })
  }, [])

  const swapItemsById = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return
    setItems((prev) => {
      const a = prev.findIndex((it) => it.id === sourceId)
      const b = prev.findIndex((it) => it.id === targetId)
      if (a < 0 || b < 0) return prev
      const arr = [...prev]
      const tmp = arr[a]
      arr[a] = arr[b]
      arr[b] = tmp
      return arr
    })
  }, [])

  const reorderItemToTarget = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return
    setItems((prev) => {
      const from = prev.findIndex((it) => it.id === sourceId)
      const to = prev.findIndex((it) => it.id === targetId)
      if (from < 0 || to < 0) return prev
      const arr = [...prev]
      const [moved] = arr.splice(from, 1)
      arr.splice(to, 0, moved)
      return arr
    })
  }, [])

  const duplicateItem = useCallback(async (item: CollageItem) => {
    try {
      const clonedImg = await loadImageFromFile(item.image.file)
      if (unmountedRef.current) {
        revokeLoadedImage(clonedImg)
        return
      }
      const nextItem: CollageItem = {
        ...createCollageItem(clonedImg, 'dup'),
        panX: item.panX,
        panY: item.panY,
        zoom: item.zoom,
        rotation: item.rotation,
        flipH: item.flipH,
        trimStartPct: item.trimStartPct,
        trimEndPct: item.trimEndPct,
        caption: item.caption,
      }
      setItems((prev) => {
        const idx = prev.findIndex((it) => it.id === item.id)
        if (idx < 0) return [...prev, nextItem]
        const arr = [...prev]
        arr.splice(idx + 1, 0, nextItem)
        return arr
      })
      setSelectedId(nextItem.id)
    } catch {
      // ignore clone failure
    }
  }, [])

  const removeItem = useCallback((id: string) => {
    const target = itemsRef.current.find((i) => i.id === id)
    setItems((prev) => prev.filter((i) => i.id !== id))
    if (target) revokeLoadedImage(target.image)
  }, [])

  const clearAll = useCallback(() => {
    loadRunRef.current++
    const toRevoke = itemsRef.current
    setItems([])
    setSelectedId(null)
    setNotice(null)
    setErrorMsg(null)
    toRevoke.forEach((i) => revokeLoadedImage(i.image))
  }, [])

  const sortByName = () => {
    setItems((prev) =>
      [...prev].sort((a, b) =>
        a.image.name.localeCompare(b.image.name, undefined, { numeric: true }),
      ),
    )
  }

  const reverseItems = () => {
    setItems((prev) => [...prev].reverse())
  }

  const shuffleItems = () => {
    setItems((prev) => {
      const arr = [...prev]
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const tmp = arr[i]
        arr[i] = arr[j]
        arr[j] = tmp
      }
      return arr
    })
  }

  const handleSmartOverlapTrim = () => {
    if (items.length < 2) return
    let trimmedCount = 0
    const nextTrims = items.map((it, idx) => {
      if (idx === 0) return it.trimStartPct
      const pct = detectVerticalOverlapPct(items[idx - 1], it)
      if (pct > 0) trimmedCount++
      return pct > 0 ? pct : it.trimStartPct
    })
    setItems((prev) =>
      prev.map((it, idx) => ({
        ...it,
        trimStartPct: nextTrims[idx] ?? it.trimStartPct,
      })),
    )
    setNotice(trimmedCount > 0 ? copy.overlapFound(trimmedCount) : copy.overlapNone)
  }

  const handleResetAllTrims = () => {
    setItems((prev) => prev.map((it) => ({ ...it, trimStartPct: 0, trimEndPct: 0 })))
    setNotice(null)
  }

  const handleLayoutChange = (nextMode: LayoutMode) => {
    setLayout(nextMode)
    setNotice(null)
    if (nextMode === 'template') {
      if (items.length > 0) {
        setTemplateId(pickRecommendedTemplateId(items.length))
      }
    } else if (nextMode === 'subtitle') {
      setGap(0)
      setRadius(0)
      setPadding(0)
      setShadowStrength(0)
    } else if (nextMode === 'masonry') {
      const c = Number(columnsDraft)
      if (!Number.isFinite(c) || c < 2 || c > 5) setColumnsDraft('3')
    }
  }

  const handleFormatChange = (nextFormat: ExportFormat) => {
    setErrorMsg(null)
    if (nextFormat === 'image/webp' && !webpSupported) {
      setNotice(copy.webpUnsupported)
      setFormat('image/png')
      return
    }
    setFormat(nextFormat)
  }

  const buildExportBlob = useCallback(
    async (targetFormat?: ExportFormat): Promise<{ blob: Blob; ext: string }> => {
      if (!canvasRef.current || itemsRef.current.length === 0) {
        throw new Error('No canvas ready')
      }
      const chosen = targetFormat ?? format
      const safeFormat: ExportFormat =
        chosen === 'image/webp' && !webpSupported ? 'image/png' : chosen
      const blob = await canvasToBlob(
        canvasRef.current,
        safeFormat,
        quality / 100,
        bgColor,
      )
      const actualMime = blob.type as ExportFormat
      const ext =
        FORMAT_META[actualMime]?.ext ?? FORMAT_META[safeFormat]?.ext ?? 'png'
      return { blob, ext }
    },
    [format, webpSupported, quality, bgColor],
  )

  const handleDownload = async () => {
    if (!canvasRef.current || items.length === 0) return
    setErrorMsg(null)
    try {
      const { blob, ext } = await buildExportBlob()
      downloadBlob(blob, `collage-${layout}-${items.length}img.${ext}`, { brand: true })
    } catch {
      setErrorMsg(copy.exportError)
    }
  }

  const handleCopyPng = async () => {
    if (!canvasRef.current || items.length === 0) return
    setErrorMsg(null)
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        setErrorMsg(copy.copyError)
        return
      }
      // Safari requires ClipboardItem to be constructed synchronously inside the user gesture
      const blobPromise = canvasToBlob(canvasRef.current, 'image/png', 1, bgColor)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
      setCopiedOk(true)
      window.setTimeout(() => {
        if (!unmountedRef.current) setCopiedOk(false)
      }, 1800)
    } catch {
      setErrorMsg(copy.copyError)
    }
  }

  const getRelayFiles = useCallback(async (): Promise<File[] | null> => {
    if (!canvasRef.current || itemsRef.current.length === 0) return null
    try {
      const { blob, ext } = await buildExportBlob()
      return [
        new File([blob], `collage-${layout}-${itemsRef.current.length}img.${ext}`, {
          type: blob.type || 'image/png',
        }),
      ]
    } catch {
      return null
    }
  }, [buildExportBlob, layout])

  // Pointer handlers for interactive canvas overlay
  const handleCellPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    item: CollageItem,
  ) => {
    e.preventDefault()
    setSelectedId(item.id)

    if (dragMode === 'swap') {
      swapSessionRef.current = { sourceId: item.id }
      return
    }

    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    panSessionRef.current = {
      itemId: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: item.panX,
      startPanY: item.panY,
      cellScreenW: Math.max(1, rect.width),
      cellScreenH: Math.max(1, rect.height),
    }
  }

  const handleCellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current
    if (!session) return
    const dx = (e.clientX - session.startClientX) / (session.cellScreenW * 0.45)
    const dy = (e.clientY - session.startClientY) / (session.cellScreenH * 0.45)
    const nextX = Math.max(-1, Math.min(1, session.startPanX + dx))
    const nextY = Math.max(-1, Math.min(1, session.startPanY + dy))
    updateItem(session.itemId, { panX: nextX, panY: nextY })
  }

  const handleCellPointerUp = () => {
    panSessionRef.current = null
    if (swapSessionRef.current && swapHoverId) {
      swapItemsById(swapSessionRef.current.sourceId, swapHoverId)
    }
    swapSessionRef.current = null
    setSwapHoverId(null)
  }

  const visibleTemplates = useMemo(() => {
    if (showAllTemplates) return COLLAGE_TEMPLATES
    const matched = COLLAGE_TEMPLATES.filter(
      (t) => items.length >= t.minCount && items.length <= t.maxCount,
    )
    return matched.length > 0 ? matched : COLLAGE_TEMPLATES
  }, [showAllTemplates, items.length])

  const selectedIndex = useMemo(
    () => items.findIndex((it) => it.id === selectedId),
    [items, selectedId],
  )
  const selectedItem = selectedIndex >= 0 ? items[selectedIndex] : null

  const activeTemplate = useMemo(
    () => COLLAGE_TEMPLATES.find((t) => t.id === templateId) ?? COLLAGE_TEMPLATES[0],
    [templateId],
  )

  const layoutModes: Array<{ id: LayoutMode; label: string; icon: typeof Rows3 }> = [
    { id: 'template', label: copy.modeTemplate, icon: LayoutTemplate },
    { id: 'vertical', label: copy.modeVertical, icon: Rows3 },
    { id: 'horizontal', label: copy.modeHorizontal, icon: Columns3 },
    { id: 'grid', label: copy.modeGrid, icon: LayoutGrid },
    { id: 'masonry', label: copy.modeMasonry, icon: SlidersHorizontal },
    { id: 'subtitle', label: copy.modeSubtitle, icon: Subtitles },
  ]

  const isStitchMode = layout === 'vertical' || layout === 'horizontal'
  const isFramableMode = layout === 'template' || layout === 'grid' || layout === 'masonry'
  const activeModeMeta = layoutModes.find((m) => m.id === layout) ?? layoutModes[0]
  const ActiveModeIcon = activeModeMeta.icon
  const previewGapPx = Math.max(0, Math.min(10, Math.round(gap / 2.2)))
  const previewPadPx = Math.max(0, Math.min(14, Math.round(padding / 2.2)))
  const previewRadiusPx = Math.max(0, Math.min(10, Math.round(radius / 2)))
  const previewCanvasAspectRatio = CANVAS_ASPECT_MAP[canvasAspect] ?? 4 / 3
  const spacingPresetKey =
    gap === 0 && padding === 0
      ? 'seamless'
      : gap <= 10 && padding <= 14
        ? 'tight'
        : 'editorial'

  const previewPhotos = [
    '/demo/tools/exif-frame-harbor.webp',
    '/demo/tools/metadata-tokyo.webp',
    '/demo/tools/watermark-ceramics.webp',
    '/demo/tools/compressor-coast.webp',
    '/demo/tools/resizer-studio.webp',
    '/demo/tools/upscaler-kingfisher.webp',
  ] as const

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...rootDragProps}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <LayoutTemplate className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropOverlay}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          {/* Desktop Centered Collage Stage Deck */}
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.1fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live 4:3 Collage Hero Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <ActiveModeIcon className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.stageEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {layout === 'template'
                    ? `${canvasAspect} · GAP ${gap}px`
                    : layout === 'grid' || layout === 'masonry'
                      ? `${columns} COL · GAP ${gap}px`
                      : layout === 'subtitle'
                        ? `STRIP ${subtitleRatioPct}%`
                        : `${activeModeMeta.label} · GAP ${gap}px`}
                </span>
              </div>

              {/* 4:3 Fixed-Aspect Hero Frame clamped against svh */}
              <div
                className="relative mx-auto flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#141720] p-4"
                style={{
                  width: 'min(100%, calc((100svh - 24rem) * 1.333))',
                  borderRadius: 'var(--pt-radius-input)',
                }}
              >
                {layout === 'template' && (
                  <div
                    className="relative max-h-full max-w-full overflow-hidden border border-white/15 bg-[#f7f4ec] shadow-inner transition-all"
                    style={{
                      aspectRatio: String(previewCanvasAspectRatio),
                      height: previewCanvasAspectRatio <= 1.2 ? '100%' : 'auto',
                      width: previewCanvasAspectRatio > 1.2 ? '100%' : 'auto',
                      padding: `${previewPadPx}px`,
                      borderRadius: `${Math.max(4, previewRadiusPx)}px`,
                    }}
                  >
                    <div className="relative h-full w-full">
                      {activeTemplate.slots.map((slot, idx) => (
                        <div
                          key={idx}
                          className="absolute flex items-center justify-center overflow-hidden bg-[#1e2430] shadow-sm transition-all"
                          style={{
                            left: `calc(${slot.x * 100}% + ${slot.x > 0.001 ? previewGapPx / 2 : 0}px)`,
                            top: `calc(${slot.y * 100}% + ${slot.y > 0.001 ? previewGapPx / 2 : 0}px)`,
                            width: `calc(${slot.w * 100}% - ${(slot.x > 0.001 ? previewGapPx / 2 : 0) + (slot.x + slot.w < 0.999 ? previewGapPx / 2 : 0)}px)`,
                            height: `calc(${slot.h * 100}% - ${(slot.y > 0.001 ? previewGapPx / 2 : 0) + (slot.y + slot.h < 0.999 ? previewGapPx / 2 : 0)}px)`,
                            borderRadius: `${previewRadiusPx}px`,
                          }}
                        >
                          <img
                            src={previewPhotos[idx % previewPhotos.length]}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute right-1.5 bottom-1.5 rounded bg-black/55 px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                            0{idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {layout === 'vertical' && (
                  <div
                    className="flex h-full w-[58%] flex-col overflow-hidden border border-white/15 bg-[#f7f4ec] shadow-inner transition-all"
                    style={{
                      padding: `${previewPadPx}px`,
                      gap: `${previewGapPx}px`,
                      borderRadius: `${Math.max(4, previewRadiusPx)}px`,
                    }}
                  >
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#1e2430]"
                        style={{
                          borderRadius: `${previewRadiusPx}px`,
                        }}
                      >
                        <img
                          src={previewPhotos[idx]}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/55 px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                          0{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {layout === 'horizontal' && (
                  <div
                    className="flex h-[68%] w-full overflow-hidden border border-white/15 bg-[#f7f4ec] shadow-inner transition-all"
                    style={{
                      padding: `${previewPadPx}px`,
                      gap: `${previewGapPx}px`,
                      borderRadius: `${Math.max(4, previewRadiusPx)}px`,
                    }}
                  >
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#1e2430]"
                        style={{
                          borderRadius: `${previewRadiusPx}px`,
                        }}
                      >
                        <img
                          src={previewPhotos[idx]}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/55 px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                          0{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {layout === 'grid' && (
                  <div
                    className="grid h-full w-full overflow-hidden border border-white/15 bg-[#f7f4ec] shadow-inner transition-all"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(4, columns)}, minmax(0, 1fr))`,
                      padding: `${previewPadPx}px`,
                      gap: `${previewGapPx}px`,
                      borderRadius: `${Math.max(4, previewRadiusPx)}px`,
                    }}
                  >
                    {Array.from({ length: Math.min(8, Math.min(4, columns) * 2) }).map((_, idx) => (
                      <div
                        key={idx}
                        className="relative flex items-center justify-center overflow-hidden bg-[#1e2430]"
                        style={{
                          borderRadius: `${previewRadiusPx}px`,
                        }}
                      >
                        <img
                          src={previewPhotos[idx % previewPhotos.length]}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/55 px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                          0{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {layout === 'masonry' && (
                  <div
                    className="grid h-full w-full overflow-hidden border border-white/15 bg-[#f7f4ec] shadow-inner transition-all"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, columns))}, minmax(0, 1fr))`,
                      padding: `${previewPadPx}px`,
                      gap: `${previewGapPx}px`,
                      borderRadius: `${Math.max(4, previewRadiusPx)}px`,
                    }}
                  >
                    {Array.from({ length: Math.min(4, Math.max(2, columns)) }).map((_, colIdx) => (
                      <div
                        key={colIdx}
                        className="flex flex-col"
                        style={{ gap: `${previewGapPx}px` }}
                      >
                        <div
                          className="relative flex items-center justify-center overflow-hidden bg-[#1e2430]"
                          style={{
                            flex: colIdx % 2 === 0 ? 1.45 : 0.85,
                            borderRadius: `${previewRadiusPx}px`,
                          }}
                        >
                          <img
                            src={previewPhotos[colIdx % previewPhotos.length]}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute right-1 bottom-1 rounded bg-black/55 px-1 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                            0{colIdx + 1}
                          </span>
                        </div>
                        <div
                          className="relative flex items-center justify-center overflow-hidden bg-[#1e2430]"
                          style={{
                            flex: colIdx % 2 === 0 ? 0.85 : 1.45,
                            borderRadius: `${previewRadiusPx}px`,
                          }}
                        >
                          <img
                            src={previewPhotos[(colIdx + 3) % previewPhotos.length]}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {layout === 'subtitle' && (
                  <div className="flex h-full w-[76%] flex-col overflow-hidden rounded border border-white/20 bg-black shadow-inner">
                    <div className="relative flex flex-[2.4] items-end justify-center overflow-hidden pb-2">
                      <img
                        src={previewPhotos[0]}
                        alt=""
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                      />
                      <span className="relative z-10 rounded bg-black/65 px-2.5 py-0.5 pt-mono text-[0.75rem] font-semibold text-white">
                        “Frame 01 · Full Scene”
                      </span>
                    </div>
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="relative flex flex-1 items-center justify-center overflow-hidden border-t border-white/25"
                      >
                        <img
                          src={previewPhotos[0]}
                          alt=""
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom brightness-75"
                        />
                        <span className="relative z-10 rounded bg-black/65 px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-white">
                          Subtitle Strip #{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{copy.dropHint}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {copy.uploadPhotos} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ActiveModeIcon className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {activeModeMeta.label}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Layout, Aspect & Spacing Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.tabLayout}>
                <div className="grid grid-cols-3 gap-1.5">
                  {layoutModes.map((m) => {
                    const Icon = m.icon
                    const active = layout === m.id
                    return (
                      <ToolButton
                        key={m.id}
                        size="sm"
                        variant={active ? 'primary' : 'secondary'}
                        onClick={() => handleLayoutChange(m.id)}
                        className="justify-center px-2"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{m.label}</span>
                      </ToolButton>
                    )
                  })}
                </div>
              </ToolField>

              {layout === 'template' && (
                <ToolField label={copy.canvasAspectLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LANDING_ASPECT_OPTIONS.map((asp) => (
                      <ToolButton
                        key={asp}
                        size="sm"
                        variant={canvasAspect === asp ? 'primary' : 'secondary'}
                        onClick={() => setCanvasAspect(asp)}
                        className="pt-mono"
                      >
                        {asp}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              )}

              {(layout === 'grid' || layout === 'masonry') && (
                <ToolField label={copy.columnsLabel}>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[2, 3, 4, 5].map((c) => (
                      <ToolButton
                        key={c}
                        size="sm"
                        variant={columns === c ? 'primary' : 'secondary'}
                        onClick={() => setColumnsDraft(String(c))}
                        className="pt-mono"
                      >
                        {c}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              )}

              {isStitchMode && (
                <ToolField label={copy.sizeModeLabel}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['max', copy.sizeMax],
                        ['min', copy.sizeMin],
                        ['original', copy.sizeOriginal],
                        ['custom', copy.sizeCustom],
                      ] as const
                    ).map(([id, label]) => (
                      <ToolButton
                        key={id}
                        size="sm"
                        variant={stitchSizeMode === id ? 'primary' : 'secondary'}
                        onClick={() => setStitchSizeMode(id)}
                        className="truncate px-2"
                      >
                        <span className="truncate">{label}</span>
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              )}

              {layout === 'subtitle' && (
                <ToolField label={copy.subtitleHeightLabel(subtitleRatioPct)}>
                  <input
                    type="range"
                    min={8}
                    max={48}
                    value={subtitleRatioPct}
                    onChange={(e) => setSubtitleRatioPct(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              <ToolField label={copy.spacingPresets}>
                <div className="grid grid-cols-3 gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={spacingPresetKey === 'seamless' ? 'primary' : 'secondary'}
                    onClick={() => {
                      setGap(0)
                      setPadding(0)
                      setRadius(0)
                      setShadowStrength(0)
                    }}
                  >
                    {copy.presetSeamless}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={spacingPresetKey === 'tight' ? 'primary' : 'secondary'}
                    onClick={() => {
                      setGap(8)
                      setPadding(10)
                      setRadius(6)
                      setShadowStrength(10)
                    }}
                  >
                    {copy.presetTight}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={spacingPresetKey === 'editorial' ? 'primary' : 'secondary'}
                    onClick={() => {
                      setGap(20)
                      setPadding(28)
                      setRadius(14)
                      setShadowStrength(24)
                    }}
                  >
                    {copy.presetEditorial}
                  </ToolButton>
                </div>
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Landing Card */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <LayoutTemplate className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropHint}</div>
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              {layoutModes.slice(0, 6).map((m) => (
                <ToolButton
                  key={m.id}
                  size="sm"
                  variant={layout === m.id ? 'primary' : 'secondary'}
                  onClick={() => handleLayoutChange(m.id)}
                  className="px-2"
                >
                  <span className="truncate">{m.label}</span>
                </ToolButton>
              ))}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.uploadPhotos}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingDemo}
              onClick={() => void handleLoadDemo()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{loadingDemo ? copy.loadingDemo : copy.loadDemoBtn}</span>
            </ToolButton>
          </div>
        </div>
      ) : (
        <>
          {/* Compact Top Action Bar */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.addMore}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={sortByName}>
                <ArrowDownUp className="h-3.5 w-3.5" />
                <span>{copy.sortName}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={reverseItems}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{copy.reverseOrder}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={shuffleItems}>
                <Shuffle className="h-3.5 w-3.5" />
                <span>{copy.shuffleOrder}</span>
              </ToolButton>
            </div>

            <div className="flex items-center gap-2">
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                {computed.finalW} × {computed.finalH} px
                {estBytes !== null ? ` · ~${formatBytes(estBytes)}` : ''}
              </span>
              <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearAll}</span>
              </ToolButton>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
            {/* Left Sidebar: Tabbed Controls + Persistent Export Footer */}
            <div className="space-y-4">
              <ToolPanel className="space-y-4">
                {/* Tab Switcher */}
                <div
                  className="grid grid-cols-3 gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-1"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {(
                    [
                      { id: 'layout', label: copy.tabLayout },
                      { id: 'style', label: copy.tabStyle },
                      { id: 'export', label: copy.tabExport },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSidebarTab(t.id)}
                      className={cn(
                        'cursor-pointer py-1.5 text-xs font-semibold transition-colors',
                        sidebarTab === t.id
                          ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-sm'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                      style={{ borderRadius: 'calc(var(--pt-radius-input) - 3px)' }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* TAB 1: LAYOUT */}
                {sidebarTab === 'layout' && (
                  <div className="space-y-3.5">
                    {/* 6-Mode Visual Grid */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {layoutModes.map((m) => {
                        const Icon = m.icon
                        const active = layout === m.id
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleLayoutChange(m.id)}
                            className={cn(
                              'flex cursor-pointer flex-col items-center justify-center gap-1 border px-2 py-2 text-[0.75rem] font-semibold transition-colors',
                              active
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            <Icon className="h-4 w-4" />
                            <span className="truncate">{m.label}</span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Template Picker */}
                    {layout === 'template' && (
                      <>
                        <ToolField
                          label={copy.templateLabel}
                          actions={
                            <button
                              type="button"
                              onClick={() => setShowAllTemplates((v) => !v)}
                              className="cursor-pointer pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline"
                            >
                              {showAllTemplates
                                ? copy.showMatchedTemplates
                                : copy.showAllTemplates}
                            </button>
                          }
                        >
                          <div className="grid grid-cols-4 gap-1.5">
                            {visibleTemplates.map((tpl) => {
                              const active = templateId === tpl.id
                              return (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  onClick={() => {
                                    userPickedTemplateRef.current = true
                                    setTemplateId(tpl.id)
                                  }}
                                  title={`${tpl.slots.length} slots`}
                                  className={cn(
                                    'flex cursor-pointer items-center justify-center border p-1.5 transition-colors',
                                    active
                                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                                  )}
                                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                                >
                                  <TemplateMiniIcon template={tpl} active={active} />
                                </button>
                              )
                            })}
                          </div>
                        </ToolField>

                        {items.length > activeTemplate.slots.length && (
                          <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-[0.75rem] text-[var(--pt-ink-muted)]" style={{ borderRadius: 'var(--pt-radius-input)' }}>
                            {copy.templateSlotWarning(
                              activeTemplate.slots.length,
                              items.length,
                            )}
                          </div>
                        )}

                        <ToolField label={copy.canvasAspectLabel}>
                          <div className="flex flex-wrap gap-1">
                            {ASPECT_OPTIONS.map((asp) => (
                              <button
                                key={asp}
                                type="button"
                                onClick={() => setCanvasAspect(asp)}
                                className={cn(
                                  'cursor-pointer border px-2 py-1 pt-mono text-[0.75rem] font-semibold transition-colors',
                                  canvasAspect === asp
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                                )}
                                style={{ borderRadius: 'var(--pt-radius-pill)' }}
                              >
                                {asp}
                              </button>
                            ))}
                          </div>
                        </ToolField>
                      </>
                    )}

                    {/* Stitch Mode Controls (Vertical / Horizontal) */}
                    {isStitchMode && (
                      <>
                        <ToolField label={copy.sizeModeLabel}>
                          <ToolSelect
                            value={stitchSizeMode}
                            onChange={(e) =>
                              setStitchSizeMode(e.target.value as StitchSizeMode)
                            }
                          >
                            <option value="max">{copy.sizeMax}</option>
                            <option value="min">{copy.sizeMin}</option>
                            <option value="custom">{copy.sizeCustom}</option>
                            <option value="original">{copy.sizeOriginal}</option>
                          </ToolSelect>
                        </ToolField>

                        {stitchSizeMode === 'custom' && (
                          <ToolField
                            label={
                              layout === 'vertical'
                                ? copy.customWidthLabel
                                : copy.customHeightLabel
                            }
                          >
                            <ToolInput
                              type="number"
                              inputMode="numeric"
                              min={120}
                              max={4096}
                              value={customAxisDraft}
                              onChange={(e) => setCustomAxisDraft(e.target.value)}
                              onBlur={() => setCustomAxisDraft(String(customAxisSize))}
                            />
                          </ToolField>
                        )}

                        {stitchSizeMode === 'original' && (
                          <ToolField label={copy.alignLabel}>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  {
                                    id: 'start',
                                    label: copy.alignStart,
                                    Icon: AlignStartHorizontal,
                                  },
                                  {
                                    id: 'center',
                                    label: copy.alignCenter,
                                    Icon: AlignCenter,
                                  },
                                  {
                                    id: 'end',
                                    label: copy.alignEnd,
                                    Icon: AlignEndHorizontal,
                                  },
                                ] as const
                              ).map(({ id, label, Icon }) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => setCrossAlign(id)}
                                  className={cn(
                                    'flex cursor-pointer items-center justify-center gap-1 border py-1.5 text-xs font-semibold',
                                    crossAlign === id
                                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)]',
                                  )}
                                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                  <span>{label}</span>
                                </button>
                              ))}
                            </div>
                          </ToolField>
                        )}

                        {layout === 'vertical' && items.length >= 2 && (
                          <div className="flex flex-wrap gap-1.5">
                            <ToolButton
                              variant="secondary"
                              size="sm"
                              className="flex-1"
                              onClick={handleSmartOverlapTrim}
                            >
                              <Wand2 className="h-3.5 w-3.5" />
                              <span>{copy.smartOverlapBtn}</span>
                            </ToolButton>
                            <ToolButton
                              variant="ghost"
                              size="sm"
                              onClick={handleResetAllTrims}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>{copy.resetTrimsBtn}</span>
                            </ToolButton>
                          </div>
                        )}
                      </>
                    )}

                    {/* Subtitle Mode Controls */}
                    {layout === 'subtitle' && (
                      <>
                        <ToolField label={copy.subtitleHeightLabel(subtitleRatioPct)}>
                          <input
                            type="range"
                            min={8}
                            max={48}
                            value={subtitleRatioPct}
                            onChange={(e) => setSubtitleRatioPct(Number(e.target.value))}
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>
                        <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                          {copy.subtitleHint}
                        </p>
                      </>
                    )}

                    {/* Grid / Masonry Controls */}
                    {(layout === 'grid' || layout === 'masonry') && (
                      <div className="grid grid-cols-2 gap-2">
                        <ToolField label={copy.columnsLabel}>
                          <ToolInput
                            type="number"
                            inputMode="numeric"
                            min={layout === 'masonry' ? 2 : 1}
                            max={layout === 'masonry' ? 5 : 6}
                            value={columnsDraft}
                            onChange={(e) => setColumnsDraft(e.target.value)}
                            onBlur={() => setColumnsDraft(String(columns))}
                          />
                        </ToolField>
                        {layout === 'grid' && (
                          <ToolField label={copy.cellAspectLabel}>
                            <ToolSelect
                              value={cellAspect}
                              onChange={(e) =>
                                setCellAspect(
                                  e.target.value as CollageLayoutConfig['cellAspect'],
                                )
                              }
                            >
                              <option value="1:1">1:1</option>
                              <option value="4:3">4:3</option>
                              <option value="3:4">3:4</option>
                              <option value="16:9">16:9</option>
                              <option value="9:16">9:16</option>
                              <option value="3:2">3:2</option>
                              <option value="2:3">2:3</option>
                            </ToolSelect>
                          </ToolField>
                        )}
                      </div>
                    )}

                    {(layout === 'template' || layout === 'grid') && (
                      <ToolField label={copy.fitLabel}>
                        <ToolSelect
                          value={fit}
                          onChange={(e) => setFit(e.target.value as GridFit)}
                        >
                          <option value="cover">{copy.fitCover}</option>
                          <option value="contain">{copy.fitContain}</option>
                        </ToolSelect>
                      </ToolField>
                    )}

                    {(layout === 'template' || layout === 'grid' || layout === 'masonry') && (
                      <ToolField label={copy.outputWidthLabel}>
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-1">
                            {OUTPUT_WIDTH_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setOutputWidthDraft(String(preset))}
                                className={cn(
                                  'cursor-pointer border px-2 py-0.5 pt-mono text-[0.75rem] font-semibold',
                                  outputWidth === preset
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)]',
                                )}
                                style={{ borderRadius: 'var(--pt-radius-pill)' }}
                              >
                                {preset}px
                              </button>
                            ))}
                          </div>
                          <ToolInput
                            type="number"
                            inputMode="numeric"
                            min={240}
                            max={4096}
                            value={outputWidthDraft}
                            onChange={(e) => setOutputWidthDraft(e.target.value)}
                            onBlur={() => setOutputWidthDraft(String(outputWidth))}
                          />
                        </div>
                      </ToolField>
                    )}

                    {notice && (
                      <div
                        className="border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-xs text-[var(--pt-ink)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {notice}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: STYLE */}
                {sidebarTab === 'style' && (
                  <div className="space-y-3.5">
                    <ToolField label={copy.spacingPresets}>
                      <div className="grid grid-cols-3 gap-1.5">
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setGap(0)
                            setPadding(0)
                            setRadius(0)
                            setShadowStrength(0)
                          }}
                        >
                          {copy.presetSeamless}
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setGap(8)
                            setPadding(10)
                            setRadius(6)
                            setShadowStrength(10)
                          }}
                        >
                          {copy.presetTight}
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setGap(20)
                            setPadding(28)
                            setRadius(14)
                            setShadowStrength(24)
                          }}
                        >
                          {copy.presetEditorial}
                        </ToolButton>
                      </div>
                    </ToolField>

                    <ToolField label={copy.gapLabel(gap)}>
                      <input
                        type="range"
                        min={0}
                        max={64}
                        value={gap}
                        onChange={(e) => setGap(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.paddingLabel(padding)}>
                      <input
                        type="range"
                        min={0}
                        max={96}
                        value={padding}
                        onChange={(e) => setPadding(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.radiusLabel(radius)}>
                      <input
                        type="range"
                        min={0}
                        max={48}
                        value={radius}
                        onChange={(e) => setRadius(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                      <ToolField label={copy.borderWidthLabel(borderWidth)}>
                        <input
                          type="range"
                          min={0}
                          max={12}
                          value={borderWidth}
                          onChange={(e) => setBorderWidth(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                      <input
                        type="color"
                        value={borderColor}
                        disabled={borderWidth === 0}
                        onChange={(e) => setBorderColor(e.target.value)}
                        className="h-8 w-10 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5 disabled:opacity-40"
                      />
                    </div>

                    <ToolField label={copy.shadowLabel(shadowStrength)}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={shadowStrength}
                        onChange={(e) => setShadowStrength(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.bgModeLabel}>
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'solid', label: copy.bgSolid },
                              { id: 'gradient', label: copy.bgGradient },
                              { id: 'transparent', label: copy.bgTransparent },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setBgMode(opt.id)}
                              className={cn(
                                'cursor-pointer border py-1 text-xs font-semibold',
                                bgMode === opt.id
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)]',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-input)' }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        {bgMode === 'solid' && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {SOLID_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => setBgColor(hex)}
                                title={hex}
                                className={cn(
                                  'h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-105',
                                  bgColor.toLowerCase() === hex
                                    ? 'border-[var(--pt-accent)]'
                                    : 'border-[var(--pt-border)]',
                                )}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                            <input
                              type="color"
                              value={bgColor}
                              onChange={(e) => setBgColor(e.target.value)}
                              className="h-7 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                            />
                          </div>
                        )}

                        {bgMode === 'gradient' && (
                          <div className="grid grid-cols-6 gap-1.5">
                            {COLLAGE_GRADIENTS.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => setGradientId(g.id)}
                                title={g.id}
                                className={cn(
                                  'h-7 cursor-pointer border-2 transition-transform hover:scale-105',
                                  gradientId === g.id
                                    ? 'border-[var(--pt-accent)]'
                                    : 'border-[var(--pt-border)]',
                                )}
                                style={{
                                  borderRadius: 'var(--pt-radius-input)',
                                  background: g.via
                                    ? `linear-gradient(${g.angle}deg, ${g.from}, ${g.via}, ${g.to})`
                                    : `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </ToolField>

                    <div className="grid grid-cols-2 gap-2">
                      <ToolField label={copy.badgeModeLabel}>
                        <ToolSelect
                          value={badgeMode}
                          onChange={(e) => setBadgeMode(e.target.value as BadgeMode)}
                        >
                          <option value="none">{copy.badgeNone}</option>
                          <option value="numbers">{copy.badgeNumbers}</option>
                          <option value="captions">{copy.badgeCaptions}</option>
                        </ToolSelect>
                      </ToolField>
                      {badgeMode !== 'none' && (
                        <ToolField label={copy.badgePosLabel}>
                          <ToolSelect
                            value={badgePosition}
                            onChange={(e) =>
                              setBadgePosition(e.target.value as BadgePosition)
                            }
                          >
                            <option value="top-left">{copy.posTopLeft}</option>
                            <option value="bottom-left">{copy.posBottomLeft}</option>
                            <option value="bottom-center">{copy.posBottomCenter}</option>
                          </ToolSelect>
                        </ToolField>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: EXPORT */}
                {sidebarTab === 'export' && (
                  <div className="space-y-3.5">
                    <ToolField label={copy.formatLabel}>
                      <ImageFormatPicker
                        value={format}
                        onChange={(fmt) => handleFormatChange(fmt as ExportFormat)}
                        formats={['image/png', 'image/jpeg', 'image/webp']}
                        webpSupported={webpSupported}
                      />
                    </ToolField>

                    {format !== 'image/png' && (
                      <ToolField label={copy.qualityLabel(quality)}>
                        <input
                          type="range"
                          min={50}
                          max={100}
                          value={quality}
                          onChange={(e) => setQuality(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    )}

                    <div
                      className="space-y-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--pt-ink-muted)]">Dimensions</span>
                        <span className="font-semibold text-[var(--pt-ink)]">
                          {computed.finalW} × {computed.finalH} px
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--pt-ink-muted)]">
                          {copy.estimatedSize}
                        </span>
                        <span className="font-semibold text-[var(--pt-ink)]">
                          {estBytes !== null ? formatBytes(estBytes) : '—'}
                        </span>
                      </div>
                    </div>

                    {computed.wasClamped && (
                      <div
                        className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-xs text-[var(--pt-ink-muted)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {copy.clampedNotice}
                      </div>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <div
                    className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-xs text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {errorMsg}
                  </div>
                )}

                {/* Always-Available Export Footer */}
                <div className="flex gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolButton
                    variant="primary"
                    className="flex-1"
                    onClick={() => void handleDownload()}
                  >
                    <Download className="h-4 w-4" />
                    <span>{copy.exportBtn}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    onClick={() => void handleCopyPng()}
                    title={copy.copyPngBtn}
                  >
                    {copiedOk ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedOk ? copy.copiedBtn : copy.copyPngBtn}</span>
                  </ToolButton>
                </div>
              </ToolPanel>
            </div>

            {/* Right Main Stage */}
            <div className="space-y-4">
              <ToolPanel
                eyebrow={copy.previewEyebrow}
                title={copy.previewTitle(computed.finalW, computed.finalH)}
                actions={
                  <div className="flex items-center gap-1">
                    <ToolButton
                      variant={dragMode === 'pan' ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setDragMode('pan')}
                    >
                      <Hand className="h-3.5 w-3.5" />
                      <span>{copy.dragModePan}</span>
                    </ToolButton>
                    <ToolButton
                      variant={dragMode === 'swap' ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setDragMode('swap')}
                    >
                      <Move className="h-3.5 w-3.5" />
                      <span>{copy.dragModeSwap}</span>
                    </ToolButton>
                  </div>
                }
              >
                <div className="space-y-3">
                  <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    {dragMode === 'pan' ? copy.canvasHintPan : copy.canvasHintSwap}
                  </div>

                  <CheckerboardStage className="min-h-[340px]">
                    <div className="relative inline-block max-w-full">
                      <canvas
                        ref={canvasRef}
                        className="block max-h-[620px] max-w-full shadow-sm"
                      />

                      {/* Interactive Selection / Pan / Swap Overlay */}
                      {computed.logicalW > 0 && computed.logicalH > 0 && (
                        <div className="absolute inset-0 select-none">
                          {computed.cells.map((cell) => {
                            const item = items[cell.itemIndex]
                            if (!item) return null
                            const isSelected = item.id === selectedId
                            const isSwapTarget = swapHoverId === item.id
                            const leftPct = (cell.x / computed.logicalW) * 100
                            const topPct = (cell.y / computed.logicalH) * 100
                            const widthPct = (cell.w / computed.logicalW) * 100
                            const heightPct = (cell.h / computed.logicalH) * 100

                            return (
                              <div
                                key={`${cell.itemId}-${cell.itemIndex}`}
                                onPointerDown={(e) => handleCellPointerDown(e, item)}
                                onPointerMove={handleCellPointerMove}
                                onPointerUp={handleCellPointerUp}
                                onPointerCancel={handleCellPointerUp}
                                onPointerEnter={() => {
                                  if (swapSessionRef.current) {
                                    setSwapHoverId(item.id)
                                  }
                                }}
                                onPointerLeave={() => {
                                  if (swapHoverId === item.id) setSwapHoverId(null)
                                }}
                                onDoubleClick={() =>
                                  updateItem(item.id, { panX: 0, panY: 0, zoom: 1 })
                                }
                                className={cn(
                                  'absolute transition-colors',
                                  dragMode === 'swap'
                                    ? 'cursor-grab active:cursor-grabbing'
                                    : 'cursor-move',
                                  isSwapTarget
                                    ? 'ring-2 ring-[var(--pt-accent)] bg-[var(--pt-accent)]/20'
                                    : isSelected
                                      ? 'ring-2 ring-dashed ring-[var(--pt-accent)] ring-inset'
                                      : 'hover:ring-1 hover:ring-white/70 hover:ring-inset',
                                )}
                                style={{
                                  left: `${leftPct}%`,
                                  top: `${topPct}%`,
                                  width: `${widthPct}%`,
                                  height: `${heightPct}%`,
                                }}
                              >
                                {isSelected && (
                                  <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-[var(--pt-accent)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white shadow">
                                    #{cell.itemIndex + 1}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </CheckerboardStage>

                  {/* Selected Image Inline Inspector */}
                  {selectedItem && (
                    <div
                      className="space-y-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                            {copy.selectedTitle(selectedIndex, selectedItem.image.name)}
                          </div>
                          <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {selectedItem.image.width} × {selectedItem.image.height} px
                            {selectedItem.rotation !== 0 ? ` · ${selectedItem.rotation}°` : ''}
                            {selectedItem.flipH ? ' · FlipH' : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            title={copy.rotateTip}
                            onClick={() =>
                              updateItem(selectedItem.id, {
                                rotation: (((selectedItem.rotation + 90) % 360) as
                                  | 0
                                  | 90
                                  | 180
                                  | 270),
                              })
                            }
                            className="px-2"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            title={copy.flipTip}
                            onClick={() =>
                              updateItem(selectedItem.id, { flipH: !selectedItem.flipH })
                            }
                            className="px-2"
                          >
                            <FlipHorizontal2 className="h-3.5 w-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            title={copy.duplicateTip}
                            onClick={() => void duplicateItem(selectedItem)}
                            className="px-2"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            title={copy.resetItemTip}
                            onClick={() =>
                              updateItem(selectedItem.id, {
                                panX: 0,
                                panY: 0,
                                zoom: 1,
                                rotation: 0,
                                flipH: false,
                                trimStartPct: 0,
                                trimEndPct: 0,
                              })
                            }
                            className="px-2"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            title={copy.deleteTip}
                            onClick={() => removeItem(selectedItem.id)}
                            className="px-2"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </ToolButton>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {isFramableMode && (
                          <label className="flex flex-col gap-1 text-xs text-[var(--pt-ink-soft)]">
                            <span className="pt-mono text-[0.75rem]">
                              {copy.zoomLabel(selectedItem.zoom)}
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={3}
                              step={0.05}
                              value={selectedItem.zoom}
                              onChange={(e) =>
                                updateItem(selectedItem.id, {
                                  zoom: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[var(--pt-accent)]"
                            />
                          </label>
                        )}

                        {(isStitchMode || layout === 'subtitle') && (
                          <>
                            <label className="flex flex-col gap-1 text-xs text-[var(--pt-ink-soft)]">
                              <span className="flex items-center gap-1 pt-mono text-[0.75rem]">
                                <Scissors className="h-3 w-3" />
                                {layout === 'horizontal'
                                  ? copy.trimStartHorizontal(selectedItem.trimStartPct)
                                  : copy.trimStartVertical(selectedItem.trimStartPct)}
                              </span>
                              <input
                                type="range"
                                min={0}
                                max={45}
                                value={selectedItem.trimStartPct}
                                onChange={(e) =>
                                  updateItem(selectedItem.id, {
                                    trimStartPct: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-[var(--pt-accent)]"
                              />
                            </label>
                            <label className="flex flex-col gap-1 text-xs text-[var(--pt-ink-soft)]">
                              <span className="flex items-center gap-1 pt-mono text-[0.75rem]">
                                <Scissors className="h-3 w-3" />
                                {layout === 'horizontal'
                                  ? copy.trimEndHorizontal(selectedItem.trimEndPct)
                                  : copy.trimEndVertical(selectedItem.trimEndPct)}
                              </span>
                              <input
                                type="range"
                                min={0}
                                max={45}
                                value={selectedItem.trimEndPct}
                                onChange={(e) =>
                                  updateItem(selectedItem.id, {
                                    trimEndPct: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-[var(--pt-accent)]"
                              />
                            </label>
                          </>
                        )}

                        {badgeMode === 'captions' && (
                          <div className="sm:col-span-2">
                            <ToolInput
                              type="text"
                              value={selectedItem.caption}
                              placeholder={copy.captionPlaceholder}
                              onChange={(e) =>
                                updateItem(selectedItem.id, { caption: e.target.value })
                              }
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </ToolPanel>

              {/* Draggable Horizontal Filmstrip Queue */}
              <ToolPanel
                eyebrow={copy.queueEyebrow}
                title={copy.queueTitle(items.length)}
                actions={
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    {copy.queueDragHint}
                  </span>
                }
              >
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {items.map((it, idx) => {
                    const active = it.id === selectedId
                    return (
                      <div
                        key={it.id}
                        draggable
                        onDragStart={() => setDraggingQueueId(it.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault()
                          if (draggingQueueId) {
                            reorderItemToTarget(draggingQueueId, it.id)
                          }
                          setDraggingQueueId(null)
                        }}
                        onDragEnd={() => setDraggingQueueId(null)}
                        onClick={() => setSelectedId(it.id)}
                        className={cn(
                          'group relative flex w-32 shrink-0 cursor-pointer flex-col gap-1.5 border p-1.5 transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-border-strong)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--pt-surface-alt)]">
                          <img
                            src={it.image.url}
                            alt={it.image.name}
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute top-1 left-1 flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                            <GripVertical className="h-2.5 w-2.5 opacity-80" />
                            {idx + 1}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="truncate pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink)]">
                            {it.image.name}
                          </div>
                          <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {it.image.width}×{it.image.height}
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between gap-0.5 border-t border-[var(--pt-border-subtle)] pt-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveItem(idx, -1)}
                            className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => moveItem(idx, 1)}
                            className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(it.id)}
                            className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-danger)]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ToolPanel>

              {/* Relay Output To Other PaneTool Image Tools */}
              <ImageRelayBar
                currentToolId="image-collage"
                getOutputFiles={getRelayFiles}
                disabled={items.length === 0}
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
