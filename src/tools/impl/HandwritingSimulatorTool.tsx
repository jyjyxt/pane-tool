import {
  BoxSelect,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  PenTool,
  Plus,
  RefreshCw,
  RotateCcw,
  Scan,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react'
import { PDFDocument } from '@cantoo/pdf-lib'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import {
  INITIAL_FONT_SLOTS,
  loadWebFontSlot,
  querySystemFonts,
  registerUploadedFont,
  supportsSystemFontPicker,
  warmupFontsForText,
} from '#/tools/handwriting/fonts'
import { parseDocxFile, plainTextToBlocks } from '#/tools/handwriting/docxParser'
import { paginateDocument, renderPageToCanvas } from '#/tools/handwriting/renderEngine'
import {
  DEFAULT_HANDWRITING_PARAMS,
  DEFAULT_PERSPECTIVE_QUAD,
  PAPER_PIXEL_SIZES,
  STYLE_PRESETS,
  type FontSlot,
  type HandwritingParams,
  type PaperSizeId,
  type PaperTemplate,
  type ParagraphBlock,
  type PerspectiveQuad,
  type TextAlign,
  type TypoStyle,
  type WriteRegion,
} from '#/tools/handwriting/types'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import { downloadBlob } from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

type ControlTab = 'fonts' | 'perturb' | 'paper' | 'photo'
type CanvasOverlayMode = 'preview' | 'regions' | 'perspective'

const SAMPLE_TEXT: Record<LocaleId, string> = {
  'zh-CN': `关于「慢思考」的随笔笔记

在这个一切都被加速的时代，我们习惯于在几秒钟内给出结论，却很少停下来把一个问题真正写透。纸和笔最迷人的地方，在于落笔的速度恰好与思绪同步——字句不能随意撤销，反而逼着人先想明白再动笔。

前几天整理旧笔记本，翻到三年前随手记下的几行摘录。当时的字迹略显潦草，页边还留着划掉重写的痕迹，但那种真实而鲜活的思考现场，却是任何云端文档都无法替代的。

因此，保持每周至少一次手写复盘：
1. 把最复杂的问题拆成三句简单的话；
2. 允许自己写错、划掉，再重新组织逻辑；
3. 给每一段思考留出足够的空白与停顿。`,
  en: `Notes on Slow Thinking & Craft

In a world optimized for instant answers, writing by hand forces a gentler rhythm. Because ink cannot be effortlessly deleted, your mind naturally clarifies an idea half a second before the nib touches paper.

Flipping through an old notebook from three years ago, the uneven margins, slightly tilted lines, and occasional crossed-out word carry far more warmth than a spotless digital document.

Three habits worth keeping every week:
1. Break one tangled problem into three plain sentences.
2. Allow messy drafts, scratch-outs, and honest revisions.
3. Leave generous margins for second thoughts.`,
  ja: `「ゆっくり考える」ための手書きメモ

すべてが高速化された時代だからこそ、紙とペンで思考を書き出すことには特別な価値があります。キーボードのように瞬時に消せないぶん、一文字ずつ言葉を確かめながら書くリズムが生まれます。

三年前のノートを見返すと、少し傾いた行や書き直した跡まで含めて、そのときの空気感が鮮やかに蘇ります。デジタルの整った文章にはない温度が、手書きの文字には宿っています。

毎週続けたい三つの習慣：
1. 複雑な課題を三つの短い文に分解してみる。
2. 書き間違いや訂正を恐れず、思考の跡を残す。
3. 余白をたっぷりとって、あとから気づきを書き足す。`,
}

const INK_SWATCHES = [
  { hex: '#18181b', label: { en: 'Carbon', 'zh-CN': '中性黑', ja: '黒ゲル' } },
  { hex: '#1e293b', label: { en: 'Blue-Black', 'zh-CN': '蓝黑墨水', ja: 'ブルーブラック' } },
  { hex: '#1d4088', label: { en: 'Ballpoint', 'zh-CN': '圆珠笔蓝', ja: '青ボールペン' } },
  { hex: '#134e4a', label: { en: 'Pine Ink', 'zh-CN': '松烟墨绿', ja: '深緑インク' } },
  { hex: '#991b1b', label: { en: 'Red Pen', 'zh-CN': '批改红笔', ja: '赤ペン' } },
  { hex: '#4b5563', label: { en: '2B Pencil', 'zh-CN': '2B 铅笔', ja: '2B 鉛筆' } },
]

const PAPER_SWATCHES = [
  { hex: '#fbf8f1', label: 'Warm Cream' },
  { hex: '#ffffff', label: 'Pure White' },
  { hex: '#f4ecd8', label: 'Vintage Kraft' },
  { hex: '#f3f7f4', label: 'Eye-Care Mint' },
]

const PERSPECTIVE_PRESETS: Array<{
  id: string
  label: Record<LocaleId, string>
  quad: PerspectiveQuad
}> = [
  {
    id: 'desk-right',
    label: { en: 'Desk Right Tilt', 'zh-CN': '桌面右斜拍', ja: '机上・右傾き' },
    quad: [
      { x: 0.05, y: 0.03 },
      { x: 0.94, y: 0.06 },
      { x: 0.98, y: 0.96 },
      { x: 0.02, y: 0.94 },
    ],
  },
  {
    id: 'desk-left',
    label: { en: 'Desk Left Tilt', 'zh-CN': '桌面左斜拍', ja: '机上・左傾き' },
    quad: [
      { x: 0.06, y: 0.06 },
      { x: 0.95, y: 0.03 },
      { x: 0.98, y: 0.94 },
      { x: 0.02, y: 0.96 },
    ],
  },
  {
    id: 'top-angle',
    label: { en: 'Overhead Angle', 'zh-CN': '俯拍梯形', ja: '俯瞰パース' },
    quad: [
      { x: 0.08, y: 0.04 },
      { x: 0.92, y: 0.04 },
      { x: 0.97, y: 0.96 },
      { x: 0.03, y: 0.96 },
    ],
  },
  {
    id: 'flat',
    label: { en: 'Flat Reset', 'zh-CN': '恢复平铺', ja: 'フラット' },
    quad: [
      { x: 0.02, y: 0.02 },
      { x: 0.98, y: 0.02 },
      { x: 0.98, y: 0.98 },
      { x: 0.02, y: 0.98 },
    ],
  },
]

interface Copy {
  presetsTitle: string
  inputEyebrow: string
  inputTitle: string
  importDocx: string
  loadSample: string
  docxBadge: (paras: number, aligns: number, indents: number) => string
  clearDocxFmt: string
  textPlaceholder: string
  previewEyebrow: string
  previewTitle: string
  modePreview: string
  modeRegions: string
  modePerspective: string
  rerollSeed: string
  pageOf: (cur: number, total: number) => string
  exportPng: string
  exportJpg: string
  exportPdf: string
  exportZip: string
  copyImage: string
  copied: string
  exporting: string
  statPages: string
  statChars: string
  statTypos: string
  statRender: string
  controlsEyebrow: string
  controlsTitle: string
  tabFonts: string
  tabPerturb: string
  tabPaper: string
  tabPhoto: string
  uploadFont: string
  pickSystemFont: string
  multiFontHint: string
  fontMixWeight: string
  loadWebFont: string
  loadingFont: string
  fontLoaded: string
  inkColorLabel: string
  inkOpacity: string
  inkVariation: string
  inkBleed: string
  strokeWeight: string
  fontSize: string
  lineHeight: string
  letterSpacing: string
  alignLabel: string
  alignLeft: string
  alignCenter: string
  alignRight: string
  paraIndent: string
  paraSpacing: string
  punctSqueeze: string
  alignToLines: string
  charPerturbHeading: string
  charOffsetX: string
  charOffsetY: string
  charRotation: string
  fontSizeJitter: string
  letterJitter: string
  lineJitter: string
  baselineWave: string
  lineSlant: string
  strokePerturbHeading: string
  strokePerturbToggle: string
  strokeOffset: string
  strokeRotate: string
  strokeScale: string
  typoHeading: string
  typoRate: string
  typoStyle: string
  typoScribble: string
  typoStrike: string
  typoCross: string
  paperTemplateLabel: string
  tplLined: string
  tplComposition: string
  tplGrid: string
  tplCornell: string
  tplDot: string
  tplBlank: string
  tplCustom: string
  uploadPaper: string
  clearPaper: string
  paperSizeLabel: string
  paperColorLabel: string
  lineColorLabel: string
  showMarginLine: string
  compositionCols: string
  blendMultiply: string
  customFit: string
  marginsHeading: string
  marginTop: string
  marginBottom: string
  marginLeft: string
  marginRight: string
  regionsHeading: string
  useRegionsToggle: string
  addRegion: string
  clearRegions: string
  editRegionsBtn: string
  regionsHint: string
  photoHeading: string
  paperGrain: string
  lightingStrength: string
  lightingAngle: string
  paperFold: string
  photoNoise: string
  cameraSoftness: string
  perspectiveHeading: string
  enablePerspective: string
  editPerspectiveBtn: string
  perspectiveBg: string
  perspectiveHint: string
  resetAll: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    presetsTitle: 'Quick Handwriting Presets',
    inputEyebrow: 'Text & Word (.docx) Input',
    inputTitle: 'Manuscript Content',
    importDocx: 'Import .docx / .txt',
    loadSample: 'Sample',
    docxBadge: (p, a, ind) => `DOCX loaded · ${p} paras · ${a} aligned · ${ind} indented`,
    clearDocxFmt: 'Clear DOCX fmt',
    textPlaceholder: 'Type or paste text, or drop a .docx / .txt file here…',
    previewEyebrow: 'Live Stroke-Perturbed Canvas',
    previewTitle: 'Handwriting Preview',
    modePreview: 'Preview',
    modeRegions: 'Edit Boxes',
    modePerspective: 'Drag 4 Corners',
    rerollSeed: 'Re-roll Seed',
    pageOf: (cur, total) => `Page ${cur} / ${total}`,
    exportPng: 'PNG',
    exportJpg: 'JPG',
    exportPdf: 'All Pages PDF',
    exportZip: 'All Pages ZIP',
    copyImage: 'Copy',
    copied: 'Copied',
    exporting: 'Exporting…',
    statPages: 'Pages',
    statChars: 'Glyphs',
    statTypos: 'Cross-outs',
    statRender: 'Render',
    controlsEyebrow: 'V2 Engine Inspector',
    controlsTitle: 'Style & Perturbation Controls',
    tabFonts: 'Fonts & Ink',
    tabPerturb: 'Perturb & Typo',
    tabPaper: 'Paper & Boxes',
    tabPhoto: 'Photo & Warp',
    uploadFont: 'Upload .ttf/.otf/.woff2',
    pickSystemFont: 'System Fonts',
    multiFontHint: 'Enable 2+ fonts to mix handwriting styles naturally per character.',
    fontMixWeight: 'Mix Weight',
    loadWebFont: 'Load',
    loadingFont: 'Loading…',
    fontLoaded: 'Ready',
    inkColorLabel: 'Ink Color',
    inkOpacity: 'Ink Opacity',
    inkVariation: 'Ink Pressure Jitter',
    inkBleed: 'Paper Ink Bleed',
    strokeWeight: 'Nib Boldness',
    fontSize: 'Font Size',
    lineHeight: 'Line Height',
    letterSpacing: 'Letter Spacing',
    alignLabel: 'Alignment',
    alignLeft: 'Left',
    alignCenter: 'Center',
    alignRight: 'Right',
    paraIndent: 'First-Line Indent',
    paraSpacing: 'Paragraph Gap',
    punctSqueeze: 'Squeeze CJK punctuation',
    alignToLines: 'Snap lines to ruled paper',
    charPerturbHeading: 'Character & Line Perturbation',
    charOffsetX: 'Horizontal Offset σ',
    charOffsetY: 'Vertical Offset σ',
    charRotation: 'Char Rotation σ',
    fontSizeJitter: 'Size Jitter σ',
    letterJitter: 'Spacing Jitter σ',
    lineJitter: 'Line Gap Jitter σ',
    baselineWave: 'Baseline Hand Drift',
    lineSlant: 'Line Slant Angle',
    strokePerturbHeading: 'Stroke-Level Connected-Component Perturbation',
    strokePerturbToggle: 'Enable independent per-stroke jitter (authentic same-char variation)',
    strokeOffset: 'Stroke Offset σ',
    strokeRotate: 'Stroke Rotation σ',
    strokeScale: 'Stroke Scale σ',
    typoHeading: 'Typo & Scratch-Out Simulation',
    typoRate: 'Typo Probability',
    typoStyle: 'Cross-Out Style',
    typoScribble: 'Hand Scribble',
    typoStrike: 'Double Strikethrough',
    typoCross: 'Cross Mark (×)',
    paperTemplateLabel: 'Paper Template',
    tplLined: 'Lined Notebook',
    tplComposition: 'Essay Grid (作文格)',
    tplGrid: 'Square Grid',
    tplCornell: 'Cornell Notes',
    tplDot: 'Dot Grid',
    tplBlank: 'Blank Paper',
    tplCustom: 'Custom Image',
    uploadPaper: 'Upload Paper Photo',
    clearPaper: 'Clear Photo',
    paperSizeLabel: 'Sheet Size',
    paperColorLabel: 'Paper Tint',
    lineColorLabel: 'Rule / Grid Color',
    showMarginLine: 'Show vertical margin rule',
    compositionCols: 'Grid Columns',
    blendMultiply: 'Multiply ink onto paper texture',
    customFit: 'Image Fit',
    marginsHeading: 'Page Margins',
    marginTop: 'Top',
    marginBottom: 'Bottom',
    marginLeft: 'Left',
    marginRight: 'Right',
    regionsHeading: 'Multi-Region Box Flow (Forms & Tables)',
    useRegionsToggle: 'Write inside custom region boxes',
    addRegion: 'Add Box',
    clearRegions: 'Clear',
    editRegionsBtn: 'Edit on Canvas',
    regionsHint: 'Drag on canvas to create boxes; drag inside to move, bottom-right handle to resize. Text flows R1 → R2 → …',
    photoHeading: 'Desk Photo & Paper Realism',
    paperGrain: 'Paper Fiber Grain',
    lightingStrength: 'Desk Lighting & Vignette',
    lightingAngle: 'Light Direction',
    paperFold: 'Paper Fold Crease',
    photoNoise: 'Camera Sensor Noise',
    cameraSoftness: 'Lens Softness',
    perspectiveHeading: '4-Corner Perspective Warp',
    enablePerspective: 'Enable projective perspective tilt',
    editPerspectiveBtn: 'Drag 4 Corners on Canvas',
    perspectiveBg: 'Desk Surface Color',
    perspectiveHint: 'Drag the 4 corner dots directly on the preview to match a camera angle or desk tilt.',
    resetAll: 'Reset All',
  },
  'zh-CN': {
    presetsTitle: '一键仿真风格预设',
    inputEyebrow: '文本与 Word (.docx) 导入',
    inputTitle: '手写内容输入',
    importDocx: '导入 .docx / .txt',
    loadSample: '载入示例',
    docxBadge: (p, a, ind) => `已导入 Word · ${p} 段 · 保留 ${a} 处对齐 · ${ind} 处首行缩进`,
    clearDocxFmt: '清除 Word 格式',
    textPlaceholder: '输入或粘贴正文，或直接拖入 .docx / .txt、字体文件、底纸照片…',
    previewEyebrow: '笔画级连通域扰动引擎 · 实时预览',
    previewTitle: '手写稿实时预览',
    modePreview: '预览模式',
    modeRegions: '区域框选',
    modePerspective: '透视四点拖拽',
    rerollSeed: '换一批字迹',
    pageOf: (cur, total) => `第 ${cur} / ${total} 页`,
    exportPng: '导出 PNG',
    exportJpg: '导出 JPG',
    exportPdf: '全部导出 PDF',
    exportZip: '打包 ZIP',
    copyImage: '复制图片',
    copied: '已复制',
    exporting: '渲染导出中…',
    statPages: '总页数',
    statChars: '字数',
    statTypos: '错字涂改',
    statRender: '渲染耗时',
    controlsEyebrow: 'V2 仿真参数台',
    controlsTitle: '字体 · 扰动 · 纸张 · 实拍调校',
    tabFonts: '字体与墨水',
    tabPerturb: '排版与扰动',
    tabPaper: '纸张与框选',
    tabPhoto: '实拍与透视',
    uploadFont: '上传本地字体 (.ttf/.otf)',
    pickSystemFont: '读取系统字体',
    multiFontHint: '同时勾选 2 个以上字体即可按权重逐字混排，彻底消除机械重复感。',
    fontMixWeight: '混排权重',
    loadWebFont: '加载字体',
    loadingFont: '加载中…',
    fontLoaded: '已就绪',
    inkColorLabel: '笔迹墨色',
    inkOpacity: '墨水浓度',
    inkVariation: '下笔轻重抖动',
    inkBleed: '纸面轻微晕墨',
    strokeWeight: '笔尖粗细加粗',
    fontSize: '字号',
    lineHeight: '行高倍数',
    letterSpacing: '基础字距',
    alignLabel: '段落对齐',
    alignLeft: '左对齐',
    alignCenter: '居中',
    alignRight: '右对齐',
    paraIndent: '首行缩进（字）',
    paraSpacing: '段间距',
    punctSqueeze: '中文标点挤压避头尾',
    alignToLines: '文字自动贴合横线',
    charPerturbHeading: '字形与行气随机扰动',
    charOffsetX: '横向偏移 σ',
    charOffsetY: '纵向偏移 σ',
    charRotation: '单字旋转 σ',
    fontSizeJitter: '字号起伏 σ',
    letterJitter: '字距扰动 σ',
    lineJitter: '行距扰动 σ',
    baselineWave: '行基线手抖起伏',
    lineSlant: '整行自然微斜',
    strokePerturbHeading: '笔画级连通域独立扰动（同字不同形）',
    strokePerturbToggle: '开启笔画独立拆分扰动（更接近真实手写）',
    strokeOffset: '笔画位移 σ',
    strokeRotate: '笔画旋转 σ',
    strokeScale: '笔画伸缩 σ',
    typoHeading: '错字涂抹与划掉模拟',
    typoRate: '错字出现概率',
    typoStyle: '涂改方式',
    typoScribble: '手绘乱笔涂抹',
    typoStrike: '双横线划掉',
    typoCross: '打叉划掉 (×)',
    paperTemplateLabel: '纸张底板',
    tplLined: '横线信纸本',
    tplComposition: '标准作文格',
    tplGrid: '方格纸',
    tplCornell: '康奈尔笔记',
    tplDot: '点阵本',
    tplBlank: '空白信笺',
    tplCustom: '自定义底图',
    uploadPaper: '上传实拍底纸 / 表格',
    clearPaper: '清除底图',
    paperSizeLabel: '纸张尺寸',
    paperColorLabel: '纸面底色',
    lineColorLabel: '线条 / 格线色',
    showMarginLine: '显示左侧红色装订线',
    compositionCols: '作文纸每行格数',
    blendMultiply: '正片叠底融墨（透出真实纸纹）',
    customFit: '底图适配方式',
    marginsHeading: '页边距',
    marginTop: '上边距',
    marginBottom: '下边距',
    marginLeft: '左边距',
    marginRight: '右边距',
    regionsHeading: '多区域框选（填空 / 表格 / 自定义写入区）',
    useRegionsToggle: '启用自定义写入框（按框顺序自动接续）',
    addRegion: '新增写入框',
    clearRegions: '清空框',
    editRegionsBtn: '去画布拖拽框选',
    regionsHint: '在画布空白处拖动新建区域，拖动框内移动，拖动右下角缩放；文字按 R1 → R2 顺序自动流转。',
    photoHeading: '实拍光影与纸张质感',
    paperGrain: '纸张纤维肌理',
    lightingStrength: '台灯斜射光影与暗角',
    lightingAngle: '光线入射角度',
    paperFold: '纸张对折折痕阴影',
    photoNoise: '手机镜头微噪点',
    cameraSoftness: '轻微柔焦感',
    perspectiveHeading: '四点透视变形（倾斜桌面实拍）',
    enablePerspective: '开启四点透视投影变形',
    editPerspectiveBtn: '去画布拖拽四角',
    perspectiveBg: '桌面背景底色',
    perspectiveHint: '直接在预览图上拖动 4 个蓝色角点，实时调节俯拍/斜拍透视角度。',
    resetAll: '重置全部参数',
  },
  ja: {
    presetsTitle: 'ワンクリック手書きプリセット',
    inputEyebrow: 'テキスト ＆ Word (.docx) 入力',
    inputTitle: '原稿テキスト',
    importDocx: '.docx / .txt 読込',
    loadSample: 'サンプル',
    docxBadge: (p, a, ind) => `DOCX 読込済 · ${p} 段落 · 揃え ${a} · 字下げ ${ind}`,
    clearDocxFmt: '書式をクリア',
    textPlaceholder: '文章を入力・貼り付け、または .docx / .txt・フォント・紙画像をドロップ…',
    previewEyebrow: '画数単位ストロークゆらぎエンジン',
    previewTitle: 'リアルタイム手書きプレビュー',
    modePreview: 'プレビュー',
    modeRegions: '領域ボックス編集',
    modePerspective: '4隅パース調整',
    rerollSeed: '筆致を再生成',
    pageOf: (cur, total) => `${cur} / ${total} ページ`,
    exportPng: 'PNG 保存',
    exportJpg: 'JPG 保存',
    exportPdf: '全ページ PDF',
    exportZip: '全ページ ZIP',
    copyImage: '画像コピー',
    copied: 'コピー済',
    exporting: '書き出し中…',
    statPages: 'ページ数',
    statChars: '文字数',
    statTypos: '訂正跡',
    statRender: '描画時間',
    controlsEyebrow: 'V2 エンジン調整パネル',
    controlsTitle: 'フォント・ゆらぎ・用紙・撮影質感',
    tabFonts: 'フォント・インク',
    tabPerturb: '配置・ゆらぎ',
    tabPaper: '用紙・領域',
    tabPhoto: '撮影・パース',
    uploadFont: 'ローカルフォント (.ttf/.otf)',
    pickSystemFont: 'システムフォント',
    multiFontHint: '2つ以上のフォントを有効にすると文字ごとに自然な混植が行われます。',
    fontMixWeight: '混植比率',
    loadWebFont: '読込',
    loadingFont: '読込中…',
    fontLoaded: '準備完了',
    inkColorLabel: 'インク色',
    inkOpacity: 'インク濃度',
    inkVariation: '筆圧ムラ',
    inkBleed: 'インクのにじみ',
    strokeWeight: 'ペン先太さ',
    fontSize: '文字サイズ',
    lineHeight: '行間倍率',
    letterSpacing: '文字間隔',
    alignLabel: '段落揃え',
    alignLeft: '左揃え',
    alignCenter: '中央揃え',
    alignRight: '右揃え',
    paraIndent: '段落字下げ（文字）',
    paraSpacing: '段落余白',
    punctSqueeze: '句読点詰め・禁則処理',
    alignToLines: '罫線に行を合わせる',
    charPerturbHeading: '文字・行のランダムゆらぎ',
    charOffsetX: '横位置ズレ σ',
    charOffsetY: '縦位置ズレ σ',
    charRotation: '文字傾き σ',
    fontSizeJitter: 'サイズ揺らぎ σ',
    letterJitter: '字間揺らぎ σ',
    lineJitter: '行間揺らぎ σ',
    baselineWave: '行のうねり（手ブレ）',
    lineSlant: '行全体の微傾斜',
    strokePerturbHeading: '画（ストローク）単位の独立ゆらぎ',
    strokePerturbToggle: '連結成分ごとのストローク揺らぎを有効化',
    strokeOffset: '画ズレ σ',
    strokeRotate: '画回転 σ',
    strokeScale: '画伸縮 σ',
    typoHeading: '書き間違い・訂正跡の再現',
    typoRate: '書き間違い率',
    typoStyle: '訂正スタイル',
    typoScribble: '塗りつぶし波線',
    typoStrike: '二重取消線',
    typoCross: 'バツ印 (×)',
    paperTemplateLabel: '用紙テンプレート',
    tplLined: '横罫ノート',
    tplComposition: '原稿用紙（マス目）',
    tplGrid: '方眼紙',
    tplCornell: 'コーネルノート',
    tplDot: 'ドット方眼',
    tplBlank: '無地便箋',
    tplCustom: 'カスタム紙画像',
    uploadPaper: '背景紙画像をアップロード',
    clearPaper: '背景クリア',
    paperSizeLabel: '用紙サイズ',
    paperColorLabel: '紙の色',
    lineColorLabel: '罫線・マス色',
    showMarginLine: '左余白の縦線を表示',
    compositionCols: '1行のマス数',
    blendMultiply: '乗算合成（紙の質感を透過）',
    customFit: '背景フィット',
    marginsHeading: '余白設定',
    marginTop: '上余白',
    marginBottom: '下余白',
    marginLeft: '左余白',
    marginRight: '右余白',
    regionsHeading: '複数領域ボックス（フォーム・表の記入）',
    useRegionsToggle: 'カスタム領域ボックス内に流し込む',
    addRegion: 'ボックス追加',
    clearRegions: '全削除',
    editRegionsBtn: 'キャンバスで編集',
    regionsHint: 'キャンバス上をドラッグして枠作成、枠内ドラッグで移動、右下でリサイズできます。',
    photoHeading: '実写ライティング・紙質感',
    paperGrain: '紙繊維テクスチャ',
    lightingStrength: '照明グラデ・周辺減光',
    lightingAngle: '光の角度',
    paperFold: '紙の折り目影',
    photoNoise: 'カメラノイズ',
    cameraSoftness: 'レンズの柔らかさ',
    perspectiveHeading: '4隅パースペクティブ変形',
    enablePerspective: '射影パース変形を有効化',
    editPerspectiveBtn: 'キャンバスで4隅をドラッグ',
    perspectiveBg: '机の背景色',
    perspectiveHint: 'プレビュー上の4つの青い角ハンドルをドラッグして撮影角度を調整できます。',
    resetAll: '初期値に戻す',
  },
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  suffix?: string
  onChange: (v: number) => void
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--pt-muted)]">{label}</span>
        <span className="font-mono font-semibold text-[var(--pt-ink)]">
          {Number.isInteger(step) ? Math.round(value) : value.toFixed(step < 0.01 ? 3 : step < 0.1 ? 2 : 1)}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--pt-accent)] cursor-pointer"
      />
    </div>
  )
}

export function HandwritingSimulatorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [text, setText] = useState<string>(() => SAMPLE_TEXT[locale] ?? SAMPLE_TEXT.en)
  const [userEditedText, setUserEditedText] = useState(false)
  const [docxBlocks, setDocxBlocks] = useState<ParagraphBlock[] | null>(null)
  const [docxMeta, setDocxMeta] = useState<{
    fileName: string
    paragraphs: number
    aligns: number
    indents: number
  } | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const [params, setParams] = useState<HandwritingParams>(DEFAULT_HANDWRITING_PARAMS)
  const [fonts, setFonts] = useState<FontSlot[]>(INITIAL_FONT_SLOTS)
  const [systemFontsList, setSystemFontsList] = useState<Array<{ family: string; label: string }> | null>(null)
  const [selectedSystemFont, setSelectedSystemFont] = useState('')

  const [regions, setRegions] = useState<WriteRegion[]>([
    { id: 'r-1', label: 'R1', x: 0.1, y: 0.12, w: 0.8, h: 0.34 },
    { id: 'r-2', label: 'R2', x: 0.1, y: 0.52, w: 0.8, h: 0.36 },
  ])
  const [customPaperImage, setCustomPaperImage] = useState<HTMLImageElement | null>(null)
  const [customPaperName, setCustomPaperName] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<ControlTab>('fonts')
  const [overlayMode, setOverlayMode] = useState<CanvasOverlayMode>('preview')
  const [currentPage, setCurrentPage] = useState(0)
  const [renderMs, setRenderMs] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [copiedOk, setCopiedOk] = useState(false)
  const [fontTick, setFontTick] = useState(0)

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const docxInputRef = useRef<HTMLInputElement | null>(null)
  const fontInputRef = useRef<HTMLInputElement | null>(null)
  const paperInputRef = useRef<HTMLInputElement | null>(null)

  // Drag state for region box editing & 4-corner perspective handles
  const dragRef = useRef<
    | { type: 'corner'; idx: number }
    | { type: 'region-move'; id: string; startX: number; startY: number; origX: number; origY: number }
    | { type: 'region-resize'; id: string; startX: number; startY: number; origW: number; origH: number }
    | { type: 'region-create'; id: string; startX: number; startY: number }
    | null
  >(null)

  // Sync sample text when locale switches (only if user hasn't typed custom text)
  useEffect(() => {
    if (!userEditedText && !docxBlocks) {
      setText(SAMPLE_TEXT[locale] ?? SAMPLE_TEXT.en)
    }
  }, [locale, userEditedText, docxBlocks])

  const updateParams = useCallback((patch: Partial<HandwritingParams>) => {
    setParams((prev) => ({ ...prev, ...patch }))
  }, [])

  // Handle files dropped onto Omni Desk / relayed from another tool
  const handleIncomingFiles = useCallback(
    async (files: File[]) => {
      for (const file of files) {
        const lower = file.name.toLowerCase()
        if (lower.endsWith('.docx')) {
          try {
            const res = await parseDocxFile(file)
            setDocxBlocks(res.blocks)
            setText(res.plainText)
            setUserEditedText(true)
            setDocxMeta({
              fileName: file.name,
              paragraphs: res.paragraphCount,
              aligns: res.preservedAlignCount,
              indents: res.preservedIndentCount,
            })
            setStatusMessage(null)
          } catch (err) {
            setStatusMessage(err instanceof Error ? err.message : 'Failed to read .docx')
          }
        } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
          const content = await file.text()
          setDocxBlocks(null)
          setDocxMeta(null)
          setText(content)
          setUserEditedText(true)
        } else if (/\.(ttf|otf|woff2?|ttc)$/i.test(lower)) {
          try {
            const slot = await registerUploadedFont(file)
            setFonts((prev) => [slot, ...prev.map((f) => ({ ...f, enabled: false }))])
            setFontTick((t) => t + 1)
            setActiveTab('fonts')
          } catch (err) {
            setStatusMessage(err instanceof Error ? err.message : 'Failed to load font')
          }
        } else if (file.type.startsWith('image/')) {
          const url = URL.createObjectURL(file)
          const img = new Image()
          img.onload = () => {
            setCustomPaperImage(img)
            setCustomPaperName(file.name)
            updateParams({ paperTemplate: 'custom', blendMultiply: true })
            setActiveTab('paper')
          }
          img.onerror = () => URL.revokeObjectURL(url)
          img.src = url
        }
      }
    },
    [updateParams],
  )

  useRelayedFiles('handwriting-simulator', (files) => {
    void handleIncomingFiles(files)
  })

  // Load an on-demand Google handwriting font
  const handleEnableOrLoadFont = useCallback(
    async (slotId: string, solo = false) => {
      const target = fonts.find((f) => f.id === slotId)
      if (!target) return

      if (target.source === 'web' && !target.loaded) {
        setFonts((prev) =>
          prev.map((f) => (f.id === slotId ? { ...f, loading: true, error: undefined } : f)),
        )
        try {
          await loadWebFontSlot(target, text)
          setFonts((prev) =>
            prev.map((f) => {
              if (f.id === slotId) return { ...f, loaded: true, loading: false, enabled: true }
              return solo ? { ...f, enabled: false } : f
            }),
          )
          setFontTick((t) => t + 1)
        } catch (err) {
          setFonts((prev) =>
            prev.map((f) =>
              f.id === slotId
                ? { ...f, loading: false, error: err instanceof Error ? err.message : 'Load failed' }
                : f,
            ),
          )
        }
        return
      }

      setFonts((prev) => {
        const next = prev.map((f) => {
          if (f.id === slotId) return { ...f, enabled: solo ? true : !f.enabled }
          return solo ? { ...f, enabled: false } : f
        })
        // Guarantee at least one font remains enabled
        if (!next.some((f) => f.enabled)) {
          return prev
        }
        return next
      })
      setFontTick((t) => t + 1)
    },
    [fonts, text],
  )

  // Warmup unicode-range webfont chunks when text changes
  useEffect(() => {
    const hasLoadedWeb = fonts.some((f) => f.enabled && f.source === 'web' && f.loaded)
    if (!hasLoadedWeb) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void warmupFontsForText(fonts, text).then(() => {
        if (!cancelled) setFontTick((t) => t + 1)
      })
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [text, fonts])

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const preset = STYLE_PRESETS.find((p) => p.id === presetId)
      if (!preset) return
      updateParams(preset.patch)
      if (preset.patch.enablePerspective) {
        setOverlayMode('preview')
      }
      if (preset.recommendedWebFontId) {
        const existing = fonts.find((f) => f.id === preset.recommendedWebFontId)
        if (existing && !existing.loaded && !existing.loading) {
          void handleEnableOrLoadFont(preset.recommendedWebFontId, true)
        } else if (existing && existing.loaded) {
          void handleEnableOrLoadFont(preset.recommendedWebFontId, true)
        }
      }
    },
    [fonts, handleEnableOrLoadFont, updateParams],
  )

  const handleLoadSystemFonts = useCallback(async () => {
    try {
      const list = await querySystemFonts()
      setSystemFontsList(list)
      if (list.length > 0 && !selectedSystemFont) {
        setSelectedSystemFont(list[0].family)
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'System font permission denied')
    }
  }, [selectedSystemFont])

  const handleAddSystemFont = useCallback(() => {
    if (!selectedSystemFont) return
    const id = `sys-${selectedSystemFont.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    setFonts((prev) => {
      if (prev.some((f) => f.id === id)) {
        return prev.map((f) => (f.id === id ? { ...f, enabled: true } : f))
      }
      return [
        {
          id,
          name: `${selectedSystemFont} (System)`,
          family: `"${selectedSystemFont}", "Kaiti SC", cursive`,
          weight: 400,
          enabled: true,
          mixWeight: 1,
          source: 'system',
          loaded: true,
          scale: 1,
        },
        ...prev,
      ]
    })
    setFontTick((t) => t + 1)
  }, [selectedSystemFont])

  // Build paragraph blocks from either imported DOCX or plain text
  const blocks = useMemo<ParagraphBlock[]>(() => {
    if (docxBlocks) return docxBlocks
    return plainTextToBlocks(text, params.align, params.paragraphIndent)
  }, [docxBlocks, text, params.align, params.paragraphIndent])

  // Paginate document
  const pages = useMemo(() => {
    void fontTick
    return paginateDocument(blocks, params, fonts, regions)
  }, [blocks, params, fonts, regions, fontTick])

  const totalChars = useMemo(() => pages.reduce((s, p) => s + p.charCount, 0), [pages])
  const totalTypos = useMemo(() => pages.reduce((s, p) => s + p.typoCount, 0), [pages])

  const safePageIndex = Math.min(currentPage, Math.max(0, pages.length - 1))
  useEffect(() => {
    if (currentPage !== safePageIndex) setCurrentPage(safePageIndex)
  }, [currentPage, safePageIndex])

  // Debounced preview render onto visible canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current
    const page = pages[safePageIndex]
    if (!canvas || !page) return

    const timer = window.setTimeout(() => {
      const previewScale = params.enablePerspective ? 0.56 : 0.68
      const ms = renderPageToCanvas(
        page,
        params,
        canvas,
        { fonts, customPaperImage },
        previewScale,
      )
      setRenderMs(ms)
    }, 90)

    return () => window.clearTimeout(timer)
  }, [pages, safePageIndex, params, fonts, customPaperImage, fontTick])

  // Full-resolution canvas export helper
  const renderFullPageBlob = useCallback(
    async (pageIdx: number, format: 'png' | 'jpeg'): Promise<Blob> => {
      const page = pages[pageIdx]
      const offscreen = document.createElement('canvas')
      renderPageToCanvas(page, params, offscreen, { fonts, customPaperImage }, 1)
      const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png'
      return await new Promise<Blob>((resolve, reject) => {
        offscreen.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode canvas'))),
          mime,
          format === 'jpeg' ? params.exportQuality : undefined,
        )
      })
    },
    [pages, params, fonts, customPaperImage],
  )

  const handleDownloadCurrent = useCallback(
    async (format: 'png' | 'jpeg') => {
      if (exporting || !pages[safePageIndex]) return
      setExporting(true)
      try {
        const blob = await renderFullPageBlob(safePageIndex, format)
        const ext = format === 'jpeg' ? 'jpg' : 'png'
        downloadBlob(blob, `handwriting-page-${safePageIndex + 1}.${ext}`, { brand: true })
        trackToolOutput('download', 'handwriting-simulator')
      } finally {
        setExporting(false)
      }
    },
    [exporting, pages, safePageIndex, renderFullPageBlob],
  )

  const handleCopyCurrent = useCallback(async () => {
    if (exporting || !pages[safePageIndex]) return
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      setStatusMessage('Clipboard image copy is not supported in this browser.')
      return
    }
    setExporting(true)
    try {
      const blobPromise = renderFullPageBlob(safePageIndex, 'png')
      void blobPromise.catch(() => {})
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
      trackToolOutput('copy', 'handwriting-simulator')
      setCopiedOk(true)
      window.setTimeout(() => setCopiedOk(false), 1800)
    } catch (err) {
      setStatusMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to copy image to clipboard.',
      )
    } finally {
      setExporting(false)
    }
  }, [exporting, pages, safePageIndex, renderFullPageBlob])

  const handleExportAllZip = useCallback(async () => {
    if (exporting || pages.length === 0) return
    setExporting(true)
    try {
      const ext = params.exportFormat === 'jpeg' ? 'jpg' : 'png'
      const entries: Array<{ name: string; blob: Blob }> = []
      for (let i = 0; i < pages.length; i++) {
        const blob = await renderFullPageBlob(i, params.exportFormat)
        entries.push({
          name: `handwriting-page-${String(i + 1).padStart(2, '0')}.${ext}`,
          blob,
        })
      }
      const zipBlob = await createStoreZip(entries)
      downloadBlob(zipBlob, `handwriting-${pages.length}pages.zip`, { brand: true })
      trackToolOutput('download', 'handwriting-simulator')
    } finally {
      setExporting(false)
    }
  }, [exporting, pages, params.exportFormat, renderFullPageBlob])

  const handleExportPdf = useCallback(async () => {
    if (exporting || pages.length === 0) return
    setExporting(true)
    try {
      const pdfDoc = await PDFDocument.create()
      const spec = PAPER_PIXEL_SIZES[params.paperSize]
      const ptW = (spec.mmW * 72) / 25.4
      const ptH = (spec.mmH * 72) / 25.4

      for (let i = 0; i < pages.length; i++) {
        const blob = await renderFullPageBlob(i, 'jpeg')
        const bytes = new Uint8Array(await blob.arrayBuffer())
        const img = await pdfDoc.embedJpg(bytes)
        const page = pdfDoc.addPage([ptW, ptH])
        page.drawImage(img, { x: 0, y: 0, width: ptW, height: ptH })
      }

      const pdfBytes = await pdfDoc.save()
      const pdfBlob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      downloadBlob(pdfBlob, `handwriting-${pages.length}pages.pdf`, { brand: true })
      trackToolOutput('download', 'handwriting-simulator')
    } finally {
      setExporting(false)
    }
  }, [exporting, pages, params.paperSize, renderFullPageBlob])

  const getRelayFiles = useCallback(async (): Promise<File[] | null> => {
    if (!pages[safePageIndex]) return null
    const blob = await renderFullPageBlob(safePageIndex, 'png')
    return [new File([blob], `handwriting-page-${safePageIndex + 1}.png`, { type: 'image/png' })]
  }, [pages, safePageIndex, renderFullPageBlob])

  // Pointer interaction on overlay canvas (Regions & 4-Corner Perspective)
  const getNormalizedPoint = (e: React.PointerEvent) => {
    const el = overlayRef.current
    if (!el) return { x: 0, y: 0 }
    const rect = el.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    }
  }

  const handleOverlayPointerDown = (e: React.PointerEvent) => {
    if (overlayMode !== 'regions') return
    if ((e.target as HTMLElement).dataset.regionHandle) return
    const pt = getNormalizedPoint(e)
    const id = `r-${Date.now()}`
    const label = `R${regions.length + 1}`
    setRegions((prev) => [...prev, { id, label, x: pt.x, y: pt.y, w: 0.02, h: 0.02 }])
    if (!params.useRegions) updateParams({ useRegions: true })
    dragRef.current = { type: 'region-create', id, startX: pt.x, startY: pt.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handleOverlayPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d) return
    const pt = getNormalizedPoint(e)

    if (d.type === 'corner') {
      setParams((prev) => {
        const next: PerspectiveQuad = [
          { ...prev.perspectiveQuad[0] },
          { ...prev.perspectiveQuad[1] },
          { ...prev.perspectiveQuad[2] },
          { ...prev.perspectiveQuad[3] },
        ]
        next[d.idx] = {
          x: Math.max(0.01, Math.min(0.99, pt.x)),
          y: Math.max(0.01, Math.min(0.99, pt.y)),
        }
        return { ...prev, perspectiveQuad: next }
      })
    } else if (d.type === 'region-move') {
      const dx = pt.x - d.startX
      const dy = pt.y - d.startY
      setRegions((prev) =>
        prev.map((r) =>
          r.id === d.id
            ? {
                ...r,
                x: Math.max(0, Math.min(1 - r.w, d.origX + dx)),
                y: Math.max(0, Math.min(1 - r.h, d.origY + dy)),
              }
            : r,
        ),
      )
    } else if (d.type === 'region-resize') {
      const dx = pt.x - d.startX
      const dy = pt.y - d.startY
      setRegions((prev) =>
        prev.map((r) =>
          r.id === d.id
            ? {
                ...r,
                w: Math.max(0.08, Math.min(1 - r.x, d.origW + dx)),
                h: Math.max(0.05, Math.min(1 - r.y, d.origH + dy)),
              }
            : r,
        ),
      )
    } else if (d.type === 'region-create') {
      const x = Math.min(d.startX, pt.x)
      const y = Math.min(d.startY, pt.y)
      const w = Math.max(0.06, Math.abs(pt.x - d.startX))
      const h = Math.max(0.04, Math.abs(pt.y - d.startY))
      setRegions((prev) => prev.map((r) => (r.id === d.id ? { ...r, x, y, w, h } : r)))
    }
  }

  const handleOverlayPointerUp = () => {
    dragRef.current = null
  }

  const paperAspect = useMemo(() => {
    const s = PAPER_PIXEL_SIZES[params.paperSize]
    return `${s.width} / ${s.height}`
  }, [params.paperSize])

  const paperTemplates: Array<{ id: PaperTemplate; label: string }> = [
    { id: 'lined', label: copy.tplLined },
    { id: 'composition', label: copy.tplComposition },
    { id: 'grid', label: copy.tplGrid },
    { id: 'cornell', label: copy.tplCornell },
    { id: 'dot-grid', label: copy.tplDot },
    { id: 'blank', label: copy.tplBlank },
    { id: 'custom', label: copy.tplCustom },
  ]

  return (
    <div
      className="space-y-4"
      onDragOver={(e) => {
        e.preventDefault()
      }}
      onDrop={(e) => {
        e.preventDefault()
        if (e.dataTransfer.files?.length) {
          void handleIncomingFiles(Array.from(e.dataTransfer.files))
        }
      }}
    >
      {/* Hidden file inputs */}
      <input
        ref={docxInputRef}
        type="file"
        accept=".docx,.txt,.md"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleIncomingFiles(Array.from(e.target.files))
          e.target.value = ''
        }}
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2,.ttc"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleIncomingFiles(Array.from(e.target.files))
          e.target.value = ''
        }}
      />
      <input
        ref={paperInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleIncomingFiles(Array.from(e.target.files))
          e.target.value = ''
        }}
      />

      {/* Quick Style Presets Strip */}
      <ToolPanel
        eyebrow={copy.presetsTitle}
        actions={
          <ToolButton
            size="sm"
            variant="ghost"
            onClick={() => {
              setParams(DEFAULT_HANDWRITING_PARAMS)
              setOverlayMode('preview')
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {copy.resetAll}
          </ToolButton>
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="group flex flex-col items-start rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-muted)]/60 p-2.5 text-left transition hover:border-[var(--pt-accent)] hover:bg-[var(--pt-surface)] cursor-pointer"
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="text-xs font-bold text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                  {preset.label[locale] ?? preset.label.en}
                </span>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--pt-muted)] group-hover:text-[var(--pt-accent)]" />
              </div>
              <span className="mt-1 line-clamp-2 text-xs leading-snug text-[var(--pt-muted)]">
                {preset.description[locale] ?? preset.description.en}
              </span>
            </button>
          ))}
        </div>
        {statusMessage && (
          <div className="mt-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-600 dark:text-amber-300">
            {statusMessage}
          </div>
        )}
      </ToolPanel>

      {/* Main 2-column Workbench */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Column: Text Input + Interactive Live Preview */}
        <div className="space-y-4 xl:col-span-7">
          {/* Manuscript Input */}
          <ToolPanel
            eyebrow={copy.inputEyebrow}
            title={copy.inputTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => docxInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {copy.importDocx}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDocxBlocks(null)
                    setDocxMeta(null)
                    setText(SAMPLE_TEXT[locale] ?? SAMPLE_TEXT.en)
                    setUserEditedText(false)
                  }}
                >
                  <FileText className="h-3.5 w-3.5" />
                  {copy.loadSample}
                </ToolButton>
              </div>
            }
          >
            {docxMeta && (
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--pt-accent)]/35 bg-[var(--pt-accent)]/10 px-3 py-1.5 text-xs">
                <span className="font-medium text-[var(--pt-ink)]">
                  {docxMeta.fileName} —{' '}
                  {copy.docxBadge(docxMeta.paragraphs, docxMeta.aligns, docxMeta.indents)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDocxBlocks(null)
                    setDocxMeta(null)
                  }}
                  className="text-xs font-semibold text-[var(--pt-accent)] underline cursor-pointer"
                >
                  {copy.clearDocxFmt}
                </button>
              </div>
            )}
            <ToolTextarea
              rows={6}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setUserEditedText(true)
                if (docxBlocks) {
                  setDocxBlocks(null)
                  setDocxMeta(null)
                }
              }}
              placeholder={copy.textPlaceholder}
              className="font-sans text-sm leading-relaxed"
            />
          </ToolPanel>

          {/* Live Preview Canvas + Interactive Overlay */}
          <ToolPanel
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-muted)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setOverlayMode('preview')}
                    className={`rounded px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      overlayMode === 'preview'
                        ? 'bg-[var(--pt-accent)] text-white'
                        : 'text-[var(--pt-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    {copy.modePreview}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOverlayMode('regions')
                      if (!params.useRegions) updateParams({ useRegions: true })
                    }}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      overlayMode === 'regions'
                        ? 'bg-[var(--pt-accent)] text-white'
                        : 'text-[var(--pt-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    <BoxSelect className="h-3.5 w-3.5" />
                    {copy.modeRegions}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOverlayMode('perspective')
                      if (!params.enablePerspective) updateParams({ enablePerspective: true })
                    }}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      overlayMode === 'perspective'
                        ? 'bg-[var(--pt-accent)] text-white'
                        : 'text-[var(--pt-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    <Scan className="h-3.5 w-3.5" />
                    {copy.modePerspective}
                  </button>
                </div>

                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => updateParams({ seed: Math.floor(Math.random() * 999999) + 1 })}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {copy.rerollSeed}
                </ToolButton>
              </div>
            }
          >
            {/* Compact Stats Row */}
            <div className="mb-3 grid grid-cols-4 gap-2">
              <StatTile label={copy.statPages} value={String(pages.length)} />
              <StatTile label={copy.statChars} value={String(totalChars)} />
              <StatTile label={copy.statTypos} value={String(totalTypos)} />
              <StatTile label={copy.statRender} value={`${renderMs}ms`} />
            </div>

            {/* Canvas Wrapper with Interactive Overlay */}
            <div className="flex flex-col items-center">
              <div
                ref={overlayRef}
                onPointerDown={handleOverlayPointerDown}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={handleOverlayPointerUp}
                style={{ aspectRatio: paperAspect }}
                className={`relative w-full max-w-[640px] overflow-hidden rounded-lg border border-[var(--pt-border)] bg-neutral-900/10 shadow-md select-none ${
                  overlayMode === 'regions' ? 'cursor-crosshair' : ''
                }`}
              >
                <canvas
                  ref={previewCanvasRef}
                  className="block h-full w-full object-contain"
                />

                {/* Multi-Region Interactive Boxes */}
                {overlayMode === 'regions' &&
                  regions.map((r) => (
                    <div
                      key={r.id}
                      data-region-handle="box"
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        const pt = getNormalizedPoint(e)
                        dragRef.current = {
                          type: 'region-move',
                          id: r.id,
                          startX: pt.x,
                          startY: pt.y,
                          origX: r.x,
                          origY: r.y,
                        }
                        ;(overlayRef.current as HTMLElement)?.setPointerCapture(e.pointerId)
                      }}
                      style={{
                        left: `${r.x * 100}%`,
                        top: `${r.y * 100}%`,
                        width: `${r.w * 100}%`,
                        height: `${r.h * 100}%`,
                      }}
                      className="absolute border-2 border-dashed border-sky-500 bg-sky-500/10 cursor-move"
                    >
                      <div className="flex items-center justify-between bg-sky-600 px-1.5 py-0.5 text-xs font-bold text-white">
                        <span>{r.label}</span>
                        <button
                          type="button"
                          data-region-handle="delete"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            setRegions((prev) =>
                              prev
                                .filter((item) => item.id !== r.id)
                                .map((item, idx) => ({ ...item, label: `R${idx + 1}` })),
                            )
                          }}
                          className="hover:text-rose-200 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                      <div
                        data-region-handle="resize"
                        onPointerDown={(e) => {
                          e.stopPropagation()
                          const pt = getNormalizedPoint(e)
                          dragRef.current = {
                            type: 'region-resize',
                            id: r.id,
                            startX: pt.x,
                            startY: pt.y,
                            origW: r.w,
                            origH: r.h,
                          }
                          ;(overlayRef.current as HTMLElement)?.setPointerCapture(e.pointerId)
                        }}
                        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-sm border-2 border-white bg-sky-600 shadow cursor-nwse-resize"
                      />
                    </div>
                  ))}

                {/* 4-Corner Perspective Handle Overlay */}
                {overlayMode === 'perspective' && (
                  <>
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <polygon
                        points={params.perspectiveQuad
                          .map((p) => `${p.x * 100},${p.y * 100}`)
                          .join(' ')}
                        fill="rgba(14, 165, 233, 0.08)"
                        stroke="#0ea5e9"
                        strokeWidth="0.6"
                        strokeDasharray="2 1.5"
                      />
                    </svg>
                    {params.perspectiveQuad.map((pt, idx) => (
                      <div
                        key={idx}
                        onPointerDown={(e) => {
                          e.stopPropagation()
                          dragRef.current = { type: 'corner', idx }
                          ;(overlayRef.current as HTMLElement)?.setPointerCapture(e.pointerId)
                        }}
                        style={{
                          left: `${pt.x * 100}%`,
                          top: `${pt.y * 100}%`,
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-sky-500 text-[0.75rem] font-bold text-white shadow-lg cursor-grab active:cursor-grabbing"
                      >
                        {['TL', 'TR', 'BR', 'BL'][idx]}
                      </div>
                    ))}
                  </>
                )}
              </div>

              {overlayMode === 'regions' && (
                <p className="mt-2 text-center text-xs text-[var(--pt-muted)]">{copy.regionsHint}</p>
              )}
              {overlayMode === 'perspective' && (
                <p className="mt-2 text-center text-xs text-[var(--pt-muted)]">
                  {copy.perspectiveHint}
                </p>
              )}

              {/* Page Switcher + Export Toolbar */}
              <div className="mt-3.5 flex w-full flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border)] pt-3">
                <div className="flex items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    disabled={safePageIndex <= 0}
                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </ToolButton>
                  <span className="min-w-[88px] text-center font-mono text-xs font-semibold text-[var(--pt-ink)]">
                    {copy.pageOf(safePageIndex + 1, pages.length)}
                  </span>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    disabled={safePageIndex >= pages.length - 1}
                    onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </ToolButton>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant="primary"
                    disabled={exporting}
                    onClick={() => void handleDownloadCurrent('png')}
                  >
                    {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    {exporting ? copy.exporting : copy.exportPng}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    disabled={exporting}
                    onClick={() => void handleDownloadCurrent('jpeg')}
                  >
                    {copy.exportJpg}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    disabled={exporting}
                    onClick={() => void handleCopyCurrent()}
                  >
                    {copiedOk ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedOk ? copy.copied : copy.copyImage}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    disabled={exporting}
                    onClick={() => void handleExportPdf()}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {copy.exportPdf}
                  </ToolButton>
                  {pages.length > 1 && (
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      disabled={exporting}
                      onClick={() => void handleExportAllZip()}
                    >
                      <FileArchive className="h-3.5 w-3.5" />
                      {copy.exportZip}
                    </ToolButton>
                  )}
                  <ShareToXButton
                    toolId="handwriting-simulator"
                    disabled={exporting || !pages[safePageIndex]}
                    getImageBlob={() =>
                      pages[safePageIndex]
                        ? renderFullPageBlob(safePageIndex, 'png')
                        : null
                    }
                  />
                </div>
              </div>

              {/* PaneTool Image Relay Bar */}
              <div className="mt-3 w-full">
                <ImageRelayBar
                  currentToolId="handwriting-simulator"
                  getOutputFiles={getRelayFiles}
                  disabled={exporting || pages.length === 0}
                />
              </div>
            </div>
          </ToolPanel>
        </div>

        {/* Right Column: 4-Tab V2 Engine Inspector */}
        <div className="xl:col-span-5">
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            {/* Tab Bar */}
            <div className="mb-4 grid grid-cols-4 gap-1 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-muted)] p-1">
              {(
                [
                  { id: 'fonts', label: copy.tabFonts, icon: Type },
                  { id: 'perturb', label: copy.tabPerturb, icon: Sliders },
                  { id: 'paper', label: copy.tabPaper, icon: Layers },
                  { id: 'photo', label: copy.tabPhoto, icon: Scan },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon
                const active = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-md px-1.5 py-2 text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[var(--pt-accent)] text-white shadow-sm'
                        : 'text-[var(--pt-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* TAB 1: FONTS & INK */}
            {activeTab === 'fonts' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => fontInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {copy.uploadFont}
                  </ToolButton>
                  {supportsSystemFontPicker() && (
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleLoadSystemFonts()}
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      {copy.pickSystemFont}
                    </ToolButton>
                  )}
                </div>

                {systemFontsList && systemFontsList.length > 0 && (
                  <div className="flex items-center gap-2">
                    <ToolSelect
                      value={selectedSystemFont}
                      onChange={(e) => setSelectedSystemFont(e.target.value)}
                      className="flex-1"
                    >
                      {systemFontsList.map((sf) => (
                        <option key={sf.family} value={sf.family}>
                          {sf.label}
                        </option>
                      ))}
                    </ToolSelect>
                    <ToolButton size="sm" variant="primary" onClick={handleAddSystemFont}>
                      <Plus className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                )}

                <p className="text-xs text-[var(--pt-muted)]">{copy.multiFontHint}</p>

                {/* Multi-Font Mixer List */}
                <div className="max-h-[290px] space-y-2 overflow-y-auto pr-1">
                  {fonts.map((slot) => (
                    <div
                      key={slot.id}
                      className={`rounded-lg border p-2.5 transition ${
                        slot.enabled
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/5'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-muted)]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex min-w-0 flex-1 items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={slot.enabled}
                            disabled={slot.loading}
                            onChange={() => void handleEnableOrLoadFont(slot.id, false)}
                            className="h-4 w-4 accent-[var(--pt-accent)]"
                          />
                          <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                            {slot.name}
                          </span>
                        </label>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {slot.source === 'web' && !slot.loaded ? (
                            <ToolButton
                              size="sm"
                              variant="secondary"
                              disabled={slot.loading}
                              onClick={() => void handleEnableOrLoadFont(slot.id, true)}
                            >
                              {slot.loading ? (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  {copy.loadingFont}
                                </>
                              ) : (
                                copy.loadWebFont
                              )}
                            </ToolButton>
                          ) : (
                            <ToolBadge>{copy.fontLoaded}</ToolBadge>
                          )}
                        </div>
                      </div>
                      {slot.error && (
                        <div className="mt-1 text-xs text-rose-500">{slot.error}</div>
                      )}
                      {slot.enabled && fonts.filter((f) => f.enabled).length > 1 && (
                        <div className="mt-2 pt-1.5 border-t border-[var(--pt-border)]/60">
                          <SliderRow
                            label={copy.fontMixWeight}
                            value={slot.mixWeight}
                            min={0.1}
                            max={3}
                            step={0.1}
                            onChange={(v) =>
                              setFonts((prev) =>
                                prev.map((f) => (f.id === slot.id ? { ...f, mixWeight: v } : f)),
                              )
                            }
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Ink Color & Nib Properties */}
                <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--pt-ink)]">
                      {copy.inkColorLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {INK_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label[locale] ?? sw.label.en}
                          onClick={() => updateParams({ inkColor: sw.hex })}
                          style={{ backgroundColor: sw.hex }}
                          className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                            params.inkColor.toLowerCase() === sw.hex
                              ? 'scale-110 border-[var(--pt-accent)]'
                              : 'border-white/70'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={params.inkColor}
                        onChange={(e) => updateParams({ inkColor: e.target.value })}
                        className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                      />
                    </div>
                  </div>

                  <SliderRow
                    label={copy.inkOpacity}
                    value={params.inkOpacity}
                    min={0.5}
                    max={1}
                    step={0.02}
                    onChange={(v) => updateParams({ inkOpacity: v })}
                  />
                  <SliderRow
                    label={copy.inkVariation}
                    value={params.inkVariation}
                    min={0}
                    max={0.45}
                    step={0.02}
                    onChange={(v) => updateParams({ inkVariation: v })}
                  />
                  <SliderRow
                    label={copy.inkBleed}
                    value={params.inkBleed}
                    min={0}
                    max={1.5}
                    step={0.05}
                    suffix="px"
                    onChange={(v) => updateParams({ inkBleed: v })}
                  />
                  <SliderRow
                    label={copy.strokeWeight}
                    value={params.strokeWeight}
                    min={0}
                    max={1.5}
                    step={0.05}
                    suffix="px"
                    onChange={(v) => updateParams({ strokeWeight: v })}
                  />
                </div>
              </div>
            )}

            {/* TAB 2: LAYOUT, PERTURBATION & TYPO */}
            {activeTab === 'perturb' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <SliderRow
                    label={copy.fontSize}
                    value={params.fontSize}
                    min={20}
                    max={72}
                    step={1}
                    suffix="px"
                    onChange={(v) => updateParams({ fontSize: v })}
                  />
                  <SliderRow
                    label={copy.lineHeight}
                    value={params.lineHeight}
                    min={1.2}
                    max={2.8}
                    step={0.05}
                    suffix="×"
                    onChange={(v) => updateParams({ lineHeight: v })}
                  />
                  <SliderRow
                    label={copy.letterSpacing}
                    value={params.letterSpacing}
                    min={-4}
                    max={16}
                    step={0.5}
                    suffix="px"
                    onChange={(v) => updateParams({ letterSpacing: v })}
                  />
                  <SliderRow
                    label={copy.paraIndent}
                    value={params.paragraphIndent}
                    min={0}
                    max={6}
                    step={1}
                    onChange={(v) => updateParams({ paragraphIndent: v })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={copy.alignLabel}>
                    <ToolSelect
                      value={params.align}
                      onChange={(e) => updateParams({ align: e.target.value as TextAlign })}
                    >
                      <option value="left">{copy.alignLeft}</option>
                      <option value="center">{copy.alignCenter}</option>
                      <option value="right">{copy.alignRight}</option>
                    </ToolSelect>
                  </ToolField>
                  <SliderRow
                    label={copy.paraSpacing}
                    value={params.paragraphSpacing}
                    min={0}
                    max={1.5}
                    step={0.05}
                    suffix="×"
                    onChange={(v) => updateParams({ paragraphSpacing: v })}
                  />
                </div>

                <div className="space-y-2">
                  <ToolToggle
                    checked={params.punctuationSqueeze}
                    onChange={(checked) => updateParams({ punctuationSqueeze: checked })}
                    label={copy.punctSqueeze}
                  />
                  <ToolToggle
                    checked={params.alignToPaperLines}
                    onChange={(checked) => updateParams({ alignToPaperLines: checked })}
                    label={copy.alignToLines}
                  />
                </div>

                {/* Character & Line Perturbation */}
                <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {copy.charPerturbHeading}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <SliderRow
                      label={copy.charOffsetX}
                      value={params.charOffsetX}
                      min={0}
                      max={8}
                      step={0.2}
                      suffix="px"
                      onChange={(v) => updateParams({ charOffsetX: v })}
                    />
                    <SliderRow
                      label={copy.charOffsetY}
                      value={params.charOffsetY}
                      min={0}
                      max={8}
                      step={0.2}
                      suffix="px"
                      onChange={(v) => updateParams({ charOffsetY: v })}
                    />
                    <SliderRow
                      label={copy.charRotation}
                      value={params.charRotation}
                      min={0}
                      max={10}
                      step={0.2}
                      suffix="°"
                      onChange={(v) => updateParams({ charRotation: v })}
                    />
                    <SliderRow
                      label={copy.fontSizeJitter}
                      value={params.fontSizeJitter}
                      min={0}
                      max={0.22}
                      step={0.005}
                      onChange={(v) => updateParams({ fontSizeJitter: v })}
                    />
                    <SliderRow
                      label={copy.letterJitter}
                      value={params.letterSpacingJitter}
                      min={0}
                      max={8}
                      step={0.2}
                      suffix="px"
                      onChange={(v) => updateParams({ letterSpacingJitter: v })}
                    />
                    <SliderRow
                      label={copy.lineJitter}
                      value={params.lineSpacingJitter}
                      min={0}
                      max={10}
                      step={0.2}
                      suffix="px"
                      onChange={(v) => updateParams({ lineSpacingJitter: v })}
                    />
                    <SliderRow
                      label={copy.baselineWave}
                      value={params.baselineWave}
                      min={0}
                      max={16}
                      step={0.5}
                      suffix="px"
                      onChange={(v) => updateParams({ baselineWave: v })}
                    />
                    <SliderRow
                      label={copy.lineSlant}
                      value={params.lineSlant}
                      min={0}
                      max={3}
                      step={0.05}
                      suffix="°"
                      onChange={(v) => updateParams({ lineSlant: v })}
                    />
                  </div>
                </div>

                {/* Stroke-Level Connected Component Perturbation */}
                <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {copy.strokePerturbHeading}
                  </div>
                  <ToolToggle
                    checked={params.enableStrokePerturb}
                    onChange={(checked) => updateParams({ enableStrokePerturb: checked })}
                    label={copy.strokePerturbToggle}
                  />
                  {params.enableStrokePerturb && (
                    <div className="grid grid-cols-3 gap-2.5 pt-1">
                      <SliderRow
                        label={copy.strokeOffset}
                        value={params.strokeOffsetSigma}
                        min={0}
                        max={4}
                        step={0.1}
                        suffix="px"
                        onChange={(v) => updateParams({ strokeOffsetSigma: v })}
                      />
                      <SliderRow
                        label={copy.strokeRotate}
                        value={params.strokeRotateSigma}
                        min={0}
                        max={10}
                        step={0.2}
                        suffix="°"
                        onChange={(v) => updateParams({ strokeRotateSigma: v })}
                      />
                      <SliderRow
                        label={copy.strokeScale}
                        value={params.strokeScaleSigma}
                        min={0}
                        max={0.16}
                        step={0.005}
                        onChange={(v) => updateParams({ strokeScaleSigma: v })}
                      />
                    </div>
                  )}
                </div>

                {/* Typo & Cross-Out */}
                <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">{copy.typoHeading}</div>
                  <div className="grid grid-cols-2 gap-3">
                    <SliderRow
                      label={copy.typoRate}
                      value={params.typoRate * 100}
                      min={0}
                      max={6}
                      step={0.2}
                      suffix="%"
                      onChange={(v) => updateParams({ typoRate: v / 100 })}
                    />
                    <ToolField label={copy.typoStyle}>
                      <ToolSelect
                        value={params.typoStyle}
                        onChange={(e) => updateParams({ typoStyle: e.target.value as TypoStyle })}
                      >
                        <option value="scribble">{copy.typoScribble}</option>
                        <option value="strikethrough">{copy.typoStrike}</option>
                        <option value="cross">{copy.typoCross}</option>
                      </ToolSelect>
                    </ToolField>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PAPER & REGIONS */}
            {activeTab === 'paper' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {copy.paperTemplateLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {paperTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => updateParams({ paperTemplate: tpl.id })}
                        className={`rounded-md border px-2.5 py-2 text-xs font-semibold transition cursor-pointer ${
                          params.paperTemplate === tpl.id
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/12 text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-muted)]/50 text-[var(--pt-ink)] hover:border-[var(--pt-accent)]/50'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Paper Image Upload */}
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => paperInputRef.current?.click()}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    {copy.uploadPaper}
                  </ToolButton>
                  {customPaperImage && (
                    <>
                      <ToolBadge>{customPaperName ?? 'Custom'}</ToolBadge>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setCustomPaperImage(null)
                          setCustomPaperName(null)
                          if (params.paperTemplate === 'custom') {
                            updateParams({ paperTemplate: 'lined' })
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {copy.clearPaper}
                      </ToolButton>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={copy.paperSizeLabel}>
                    <ToolSelect
                      value={params.paperSize}
                      onChange={(e) => updateParams({ paperSize: e.target.value as PaperSizeId })}
                    >
                      {(Object.keys(PAPER_PIXEL_SIZES) as PaperSizeId[]).map((id) => (
                        <option key={id} value={id}>
                          {PAPER_PIXEL_SIZES[id].label}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  {params.paperTemplate === 'composition' ? (
                    <SliderRow
                      label={copy.compositionCols}
                      value={params.compositionCols}
                      min={14}
                      max={26}
                      step={1}
                      onChange={(v) => updateParams({ compositionCols: v })}
                    />
                  ) : params.paperTemplate === 'custom' ? (
                    <ToolField label={copy.customFit}>
                      <ToolSelect
                        value={params.customPaperFit}
                        onChange={(e) =>
                          updateParams({
                            customPaperFit: e.target.value as 'cover' | 'contain' | 'stretch',
                          })
                        }
                      >
                        <option value="cover">Cover</option>
                        <option value="contain">Contain</option>
                        <option value="stretch">Stretch</option>
                      </ToolSelect>
                    </ToolField>
                  ) : (
                    <div className="flex items-end">
                      <ToolToggle
                        checked={params.showMarginLine}
                        onChange={(checked) => updateParams({ showMarginLine: checked })}
                        label={copy.showMarginLine}
                      />
                    </div>
                  )}
                </div>

                {/* Paper Tint & Rule Color */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="text-xs text-[var(--pt-muted)]">{copy.paperColorLabel}</div>
                    <div className="flex items-center gap-1.5">
                      {PAPER_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          onClick={() => updateParams({ paperColor: sw.hex })}
                          style={{ backgroundColor: sw.hex }}
                          className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                            params.paperColor.toLowerCase() === sw.hex
                              ? 'border-[var(--pt-accent)] scale-110'
                              : 'border-[var(--pt-border)]'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={params.paperColor}
                        onChange={(e) => updateParams({ paperColor: e.target.value })}
                        className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs text-[var(--pt-muted)]">{copy.lineColorLabel}</div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={params.lineColor}
                        onChange={(e) => updateParams({ lineColor: e.target.value })}
                        className="h-7 w-9 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                      />
                      <ToolInput
                        value={params.lineColor}
                        onChange={(e) => updateParams({ lineColor: e.target.value })}
                        className="font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                <ToolToggle
                  checked={params.blendMultiply}
                  onChange={(checked) => updateParams({ blendMultiply: checked })}
                  label={copy.blendMultiply}
                />

                {/* Page Margins */}
                <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {copy.marginsHeading}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <SliderRow
                      label={copy.marginTop}
                      value={params.marginTop * 100}
                      min={2}
                      max={30}
                      step={1}
                      suffix="%"
                      onChange={(v) => updateParams({ marginTop: v / 100 })}
                    />
                    <SliderRow
                      label={copy.marginBottom}
                      value={params.marginBottom * 100}
                      min={2}
                      max={30}
                      step={1}
                      suffix="%"
                      onChange={(v) => updateParams({ marginBottom: v / 100 })}
                    />
                    <SliderRow
                      label={copy.marginLeft}
                      value={params.marginLeft * 100}
                      min={2}
                      max={32}
                      step={1}
                      suffix="%"
                      onChange={(v) => updateParams({ marginLeft: v / 100 })}
                    />
                    <SliderRow
                      label={copy.marginRight}
                      value={params.marginRight * 100}
                      min={2}
                      max={32}
                      step={1}
                      suffix="%"
                      onChange={(v) => updateParams({ marginRight: v / 100 })}
                    />
                  </div>
                </div>

                {/* Multi-Region Box Manager */}
                <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {copy.regionsHeading}
                  </div>
                  <ToolToggle
                    checked={params.useRegions}
                    onChange={(checked) => {
                      updateParams({ useRegions: checked })
                      if (checked) setOverlayMode('regions')
                    }}
                    label={copy.useRegionsToggle}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const idx = regions.length + 1
                        const y = Math.min(0.75, 0.1 + ((idx - 1) % 4) * 0.18)
                        setRegions((prev) => [
                          ...prev,
                          { id: `r-${Date.now()}`, label: `R${idx}`, x: 0.12, y, w: 0.76, h: 0.16 },
                        ])
                        updateParams({ useRegions: true })
                        setOverlayMode('regions')
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {copy.addRegion}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setOverlayMode('regions')}
                    >
                      <BoxSelect className="h-3.5 w-3.5" />
                      {copy.editRegionsBtn}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setRegions([])}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {copy.clearRegions}
                    </ToolButton>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: PHOTO REALISM & 4-CORNER PERSPECTIVE */}
            {activeTab === 'photo' && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">{copy.photoHeading}</div>
                  <SliderRow
                    label={copy.paperGrain}
                    value={params.paperGrain}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(v) => updateParams({ paperGrain: v })}
                  />
                  <SliderRow
                    label={copy.lightingStrength}
                    value={params.lightingStrength}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(v) => updateParams({ lightingStrength: v })}
                  />
                  <SliderRow
                    label={copy.lightingAngle}
                    value={params.lightingAngle}
                    min={0}
                    max={360}
                    step={5}
                    suffix="°"
                    onChange={(v) => updateParams({ lightingAngle: v })}
                  />
                  <SliderRow
                    label={copy.paperFold}
                    value={params.paperFold}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(v) => updateParams({ paperFold: v })}
                  />
                  <SliderRow
                    label={copy.photoNoise}
                    value={params.photoNoise}
                    min={0}
                    max={0.6}
                    step={0.02}
                    onChange={(v) => updateParams({ photoNoise: v })}
                  />
                  <SliderRow
                    label={copy.cameraSoftness}
                    value={params.cameraSoftness}
                    min={0}
                    max={1.4}
                    step={0.05}
                    suffix="px"
                    onChange={(v) => updateParams({ cameraSoftness: v })}
                  />
                </div>

                {/* 4-Corner Perspective Warp */}
                <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {copy.perspectiveHeading}
                  </div>
                  <ToolToggle
                    checked={params.enablePerspective}
                    onChange={(checked) => {
                      updateParams({ enablePerspective: checked })
                      if (checked) setOverlayMode('perspective')
                      else if (overlayMode === 'perspective') setOverlayMode('preview')
                    }}
                    label={copy.enablePerspective}
                  />

                  <div className="grid grid-cols-2 gap-1.5">
                    {PERSPECTIVE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          updateParams({
                            enablePerspective: p.id !== 'flat',
                            perspectiveQuad: p.quad,
                          })
                          if (p.id !== 'flat') setOverlayMode('perspective')
                        }}
                        className="rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-muted)]/60 px-2.5 py-1.5 text-xs font-semibold text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] cursor-pointer"
                      >
                        {p.label[locale] ?? p.label.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--pt-muted)]">{copy.perspectiveBg}</span>
                      <input
                        type="color"
                        value={params.perspectiveBgColor}
                        onChange={(e) => updateParams({ perspectiveBgColor: e.target.value })}
                        className="h-7 w-9 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                      />
                    </div>
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        updateParams({
                          enablePerspective: true,
                          perspectiveQuad: params.perspectiveQuad ?? DEFAULT_PERSPECTIVE_QUAD,
                        })
                        setOverlayMode('perspective')
                      }}
                    >
                      <Scan className="h-3.5 w-3.5" />
                      {copy.editPerspectiveBtn}
                    </ToolButton>
                  </div>
                </div>
              </div>
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
