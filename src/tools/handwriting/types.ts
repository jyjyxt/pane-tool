export type PaperTemplate =
  | 'lined'
  | 'composition'
  | 'grid'
  | 'cornell'
  | 'dot-grid'
  | 'blank'
  | 'custom'

export type PaperSizeId = 'a4' | 'b5' | 'a5' | 'letter'
export type TextAlign = 'left' | 'center' | 'right'
export type TypoStyle = 'scribble' | 'strikethrough' | 'cross'

export interface ParagraphBlock {
  text: string
  align?: TextAlign
  indentChars?: number
  isHeading?: boolean
}

/** Normalized 0..1 writing region on the page */
export interface WriteRegion {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
}

/** Normalized 0..1 corner point [x, y] */
export interface QuadPoint {
  x: number
  y: number
}

export type PerspectiveQuad = [QuadPoint, QuadPoint, QuadPoint, QuadPoint]

export interface FontSlot {
  id: string
  name: string
  family: string
  weight: number
  enabled: boolean
  mixWeight: number
  source: 'builtin' | 'web' | 'upload' | 'system'
  cssUrl?: string
  loaded: boolean
  loading?: boolean
  error?: string
  /** Optional optical size multiplier for mixed fonts */
  scale?: number
}

export interface HandwritingParams {
  // Seed & quality
  seed: number
  paperSize: PaperSizeId
  exportFormat: 'png' | 'jpeg'
  exportQuality: number

  // Typography & layout
  fontSize: number
  lineHeight: number // multiplier relative to fontSize (e.g. 1.75)
  letterSpacing: number // px
  paragraphIndent: number // chars (e.g. 2 for CJK)
  paragraphSpacing: number // multiplier of lineHeight
  align: TextAlign
  punctuationSqueeze: boolean
  alignToPaperLines: boolean

  // Margins (normalized 0..0.35 of page width/height)
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number

  // Ink
  inkColor: string
  inkOpacity: number // 0.5..1
  inkVariation: number // 0..0.45 random per-char darkness jitter
  inkBleed: number // 0..1.5 slight paper spread px
  strokeWeight: number // -0.5..1.5 simulated nib boldness

  // Character & line perturbation
  charOffsetX: number // px sigma
  charOffsetY: number // px sigma
  charRotation: number // deg sigma
  fontSizeJitter: number // 0..0.25 relative sigma
  letterSpacingJitter: number // px sigma
  lineSpacingJitter: number // px sigma
  baselineWave: number // px amplitude of human hand drift along line
  lineSlant: number // deg subtle slope per line

  // Stroke-level connected-component perturbation
  enableStrokePerturb: boolean
  strokeOffsetSigma: number // px
  strokeRotateSigma: number // deg
  strokeScaleSigma: number // 0..0.2

  // Typo & cross-out simulation
  typoRate: number // 0..0.08
  typoStyle: TypoStyle

  // Paper
  paperTemplate: PaperTemplate
  paperColor: string
  lineColor: string
  marginLineColor: string
  showMarginLine: boolean
  compositionCols: number
  blendMultiply: boolean
  customPaperFit: 'cover' | 'contain' | 'stretch'

  // Region boxes
  useRegions: boolean

  // Realistic photo & perspective post-processing
  paperGrain: number // 0..1
  lightingStrength: number // 0..1
  lightingAngle: number // 0..360 deg
  paperFold: number // 0..1
  photoNoise: number // 0..1
  cameraSoftness: number // 0..1.5 px
  enablePerspective: boolean
  perspectiveQuad: PerspectiveQuad
  perspectiveBgColor: string
}

export const PAPER_PIXEL_SIZES: Record<
  PaperSizeId,
  { label: string; width: number; height: number; mmW: number; mmH: number }
> = {
  a4: { label: 'A4 (210 × 297 mm)', width: 1240, height: 1754, mmW: 210, mmH: 297 },
  b5: { label: 'B5 (176 × 250 mm)', width: 1040, height: 1476, mmW: 176, mmH: 250 },
  a5: { label: 'A5 (148 × 210 mm)', width: 874, height: 1240, mmW: 148, mmH: 210 },
  letter: { label: 'US Letter (8.5 × 11 in)', width: 1275, height: 1650, mmW: 215.9, mmH: 279.4 },
}

export const DEFAULT_PERSPECTIVE_QUAD: PerspectiveQuad = [
  { x: 0.04, y: 0.03 },
  { x: 0.96, y: 0.05 },
  { x: 0.98, y: 0.97 },
  { x: 0.02, y: 0.95 },
]

export const DEFAULT_HANDWRITING_PARAMS: HandwritingParams = {
  seed: 202604,
  paperSize: 'a4',
  exportFormat: 'png',
  exportQuality: 0.92,

  fontSize: 40,
  lineHeight: 1.85,
  letterSpacing: 1.5,
  paragraphIndent: 2,
  paragraphSpacing: 0.35,
  align: 'left',
  punctuationSqueeze: true,
  alignToPaperLines: true,

  marginTop: 0.1,
  marginRight: 0.08,
  marginBottom: 0.09,
  marginLeft: 0.1,

  inkColor: '#1f2937',
  inkOpacity: 0.92,
  inkVariation: 0.16,
  inkBleed: 0.25,
  strokeWeight: 0.15,

  charOffsetX: 2.2,
  charOffsetY: 2.8,
  charRotation: 3.2,
  fontSizeJitter: 0.065,
  letterSpacingJitter: 2.4,
  lineSpacingJitter: 2.5,
  baselineWave: 5.5,
  lineSlant: 0.35,

  enableStrokePerturb: true,
  strokeOffsetSigma: 1.4,
  strokeRotateSigma: 3.4,
  strokeScaleSigma: 0.045,

  typoRate: 0.012,
  typoStyle: 'scribble',

  paperTemplate: 'lined',
  paperColor: '#fbf8f1',
  lineColor: '#b7c7d6',
  marginLineColor: '#e2a3a3',
  showMarginLine: true,
  compositionCols: 20,
  blendMultiply: true,
  customPaperFit: 'cover',

  useRegions: false,

  paperGrain: 0.22,
  lightingStrength: 0.18,
  lightingAngle: 35,
  paperFold: 0,
  photoNoise: 0.08,
  cameraSoftness: 0.2,
  enablePerspective: false,
  perspectiveQuad: DEFAULT_PERSPECTIVE_QUAD,
  perspectiveBgColor: '#262420',
}

export interface PlacedGlyph {
  char: string
  x: number
  y: number
  fontSize: number
  rotationRad: number
  fontId: string
  inkAlpha: number
  isTypo?: boolean
  typoStyle?: TypoStyle
  glyphSeed: number
}

export interface PaginatedPage {
  pageIndex: number
  width: number
  height: number
  glyphs: PlacedGlyph[]
  lineCount: number
  charCount: number
  typoCount: number
}

export interface StylePreset {
  id: string
  label: { en: string; 'zh-CN': string; ja: string }
  description: { en: string; 'zh-CN': string; ja: string }
  patch: Partial<HandwritingParams>
  recommendedWebFontId?: string
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'notebook',
    label: { en: 'Neat Notebook', 'zh-CN': '课堂笔记', ja: 'きれいノート' },
    description: {
      en: 'Lined cream paper, balanced stroke jitter, subtle desk lighting',
      'zh-CN': '米黄横线纸 + 自然笔画扰动 + 柔和台灯光感',
      ja: 'クリーム罫線ノート・自然な筆致ゆらぎ・柔らかな照明',
    },
    recommendedWebFontId: 'web-klee-one',
    patch: {
      paperTemplate: 'lined',
      paperColor: '#fbf8f1',
      lineColor: '#b7c7d6',
      showMarginLine: true,
      inkColor: '#1e293b',
      inkOpacity: 0.92,
      fontSize: 40,
      lineHeight: 1.85,
      charOffsetX: 2.0,
      charOffsetY: 2.5,
      charRotation: 2.8,
      enableStrokePerturb: true,
      strokeOffsetSigma: 1.3,
      strokeRotateSigma: 3.0,
      typoRate: 0.01,
      paperGrain: 0.22,
      lightingStrength: 0.18,
      paperFold: 0,
      photoNoise: 0.08,
      cameraSoftness: 0.2,
      enablePerspective: false,
    },
  },
  {
    id: 'composition',
    label: { en: 'Exam Essay Grid', 'zh-CN': '考试作文格', ja: '原稿用紙' },
    description: {
      en: 'Classic 20-col Chinese composition grid with gel pen ink',
      'zh-CN': '标准 20 列绿色方格作文纸，中性黑笔字迹',
      ja: '20マス作文用紙・ゲルインク風の筆致',
    },
    recommendedWebFontId: 'web-long-cang',
    patch: {
      paperTemplate: 'composition',
      paperColor: '#fdfcf8',
      lineColor: '#69a67a',
      showMarginLine: false,
      inkColor: '#18181b',
      inkOpacity: 0.94,
      fontSize: 38,
      lineHeight: 1.9,
      paragraphIndent: 2,
      charOffsetX: 1.8,
      charOffsetY: 2.2,
      charRotation: 2.6,
      baselineWave: 2.4,
      enableStrokePerturb: true,
      strokeOffsetSigma: 1.2,
      strokeRotateSigma: 2.8,
      typoRate: 0.012,
      typoStyle: 'scribble',
      paperGrain: 0.16,
      lightingStrength: 0.12,
      paperFold: 0,
      photoNoise: 0.06,
      cameraSoftness: 0.15,
      enablePerspective: false,
    },
  },
  {
    id: 'ballpoint-photo',
    label: { en: 'Phone Desk Photo', 'zh-CN': '手机实拍感', ja: 'スマホ撮影風' },
    description: {
      en: 'Blue ballpoint pen, paper fold crease, warm shadow & slight camera tilt',
      'zh-CN': '蓝色圆珠笔 + 纸张折痕 + 桌面斜射光影与轻微透视',
      ja: '青ボールペン・紙の折り目・斜め照明とパース歪み',
    },
    recommendedWebFontId: 'web-zhi-mang-xing',
    patch: {
      paperTemplate: 'lined',
      paperColor: '#f6f1e6',
      lineColor: '#9eb6cc',
      showMarginLine: true,
      inkColor: '#1d4088',
      inkOpacity: 0.88,
      inkVariation: 0.24,
      fontSize: 42,
      lineHeight: 1.85,
      charOffsetX: 2.8,
      charOffsetY: 3.4,
      charRotation: 4.0,
      baselineWave: 7.5,
      lineSlant: 0.65,
      enableStrokePerturb: true,
      strokeOffsetSigma: 1.7,
      strokeRotateSigma: 4.2,
      typoRate: 0.02,
      typoStyle: 'scribble',
      paperGrain: 0.36,
      lightingStrength: 0.44,
      lightingAngle: 42,
      paperFold: 0.45,
      photoNoise: 0.2,
      cameraSoftness: 0.45,
      enablePerspective: true,
      perspectiveQuad: [
        { x: 0.05, y: 0.03 },
        { x: 0.94, y: 0.06 },
        { x: 0.98, y: 0.96 },
        { x: 0.02, y: 0.94 },
      ],
    },
  },
  {
    id: 'cornell-study',
    label: { en: 'Cornell Study Notes', 'zh-CN': '康奈尔读书笔记', ja: 'コーネルノート' },
    description: {
      en: 'Structured Cornell layout with crisp dark-teal fountain ink',
      'zh-CN': '康奈尔三分栏纸面 + 墨绿钢笔质感',
      ja: 'コーネル式レイアウト・深緑の万年筆インク',
    },
    recommendedWebFontId: 'web-caveat',
    patch: {
      paperTemplate: 'cornell',
      paperColor: '#faf8f3',
      lineColor: '#c3ccd5',
      marginLineColor: '#cf7f7f',
      showMarginLine: true,
      inkColor: '#134e4a',
      inkOpacity: 0.9,
      fontSize: 38,
      lineHeight: 1.82,
      marginLeft: 0.24,
      marginTop: 0.13,
      marginBottom: 0.18,
      charOffsetX: 2.0,
      charOffsetY: 2.4,
      charRotation: 2.5,
      enableStrokePerturb: true,
      strokeOffsetSigma: 1.1,
      strokeRotateSigma: 2.6,
      typoRate: 0.008,
      paperGrain: 0.18,
      lightingStrength: 0.14,
      paperFold: 0,
      photoNoise: 0.05,
      cameraSoftness: 0.15,
      enablePerspective: false,
    },
  },
  {
    id: 'letter-minimal',
    label: { en: 'Warm Cream Letter', 'zh-CN': '素雅米黄信笺', ja: 'クリーム便箋' },
    description: {
      en: 'Clean ivory paper, soft charcoal ink, gentle organic baseline flow',
      'zh-CN': '空白温润道林纸 + 炭黑墨迹，适合手写信与明信片',
      ja: '無地クリーム紙・墨黒インクの手紙スタイル',
    },
    recommendedWebFontId: 'web-ma-shan-zheng',
    patch: {
      paperTemplate: 'blank',
      paperColor: '#f8f3e8',
      showMarginLine: false,
      inkColor: '#292524',
      inkOpacity: 0.89,
      inkVariation: 0.2,
      fontSize: 44,
      lineHeight: 1.95,
      charOffsetX: 2.4,
      charOffsetY: 3.0,
      charRotation: 3.5,
      baselineWave: 6.5,
      enableStrokePerturb: true,
      strokeOffsetSigma: 1.5,
      strokeRotateSigma: 3.8,
      typoRate: 0.005,
      paperGrain: 0.3,
      lightingStrength: 0.22,
      paperFold: 0.18,
      photoNoise: 0.1,
      cameraSoftness: 0.25,
      enablePerspective: false,
    },
  },
]
