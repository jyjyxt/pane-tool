import {
  Code2,
  Download,
  Film,
  ImageDown,
  Pause,
  Play,
  Shuffle,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  composeBannerLines,
  computeAnimatedLines,
  computeGradientT,
  exportAsciiAnimatedGif,
  formatAsAnsiSnippet,
  formatAsCodeComment,
  formatAsSvgCard,
  PALETTE_PRESETS,
  renderBannerToCanvas,
  resolvePalette,
  sampleGradientRgb,
} from '#/tools/ascii/asciiExport'
import type {
  AnimationMode,
  AnsiShellId,
  AsciiPaletteId,
  CommentLangId,
  FrameStyleId,
  GradientDirection,
  MascotId,
} from '#/tools/ascii/asciiExport'
import {
  getCharCellWidth,
  getLineCellWidth,
  renderAsciiText,
  splitGraphemes,
} from '#/tools/ascii/asciiRenderer'
import type {
  AlignMode,
  AsciiStyleId,
  FontSourceId,
  SizePreset,
} from '#/tools/ascii/asciiRenderer'
import { canvasToBlob, downloadBlob } from '#/tools/image/imageUtils'

type OutputTabId = 'plain' | 'comment' | 'ansi' | 'svg'

interface StudioPreset {
  id: string
  label: Record<LocaleId, string>
  text: string
  subtitle: string
  style: AsciiStyleId
  fontSource: FontSourceId
  size: SizePreset
  frame: FrameStyleId
  mascot: MascotId
  palette: AsciiPaletteId
  direction: GradientDirection
  animation: AnimationMode
  mosaicPattern?: string
  italicTilt?: boolean
}

const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'cli-logo',
    label: { en: 'CLI Launch', 'zh-CN': 'CLI 启动横幅', ja: 'CLI バナー' },
    text: 'PANETOOL',
    subtitle: 'v2.0.0 · CLI TOOL · READY',
    style: 'ansi-shadow',
    fontSource: 'auto',
    size: 'normal',
    frame: 'double',
    mascot: 'none',
    palette: 'cyber-neon',
    direction: 'horizontal',
    animation: 'static',
  },
  {
    id: 'cjk-stamp',
    label: { en: 'CJK 3D Stamp', 'zh-CN': '中文 3D 印章', ja: '漢字 3D スタンプ' },
    text: '大吉大利',
    subtitle: '万事胜意 · ASCII STUDIO',
    style: 'ansi-shadow',
    fontSource: 'sans',
    size: 'normal',
    frame: 'double',
    mascot: 'wave',
    palette: 'ukiyo-vermilion',
    direction: 'diagonal',
    animation: 'static',
  },
  {
    id: 'matrix-decode',
    label: { en: 'Matrix Decode', 'zh-CN': '黑客乱码解密', ja: 'マトリックス解読' },
    text: 'HELLO',
    subtitle: 'ACCESS GRANTED // 0x2026',
    style: 'voxel-3d',
    fontSource: 'auto',
    size: 'normal',
    frame: 'heavy',
    mascot: 'bot',
    palette: 'matrix-hacker',
    direction: 'vertical',
    animation: 'matrix-decode',
  },
  {
    id: 'emoji-sculpt',
    label: { en: 'Emoji Sculpt', 'zh-CN': 'Emoji 万物拼字', ja: '絵文字アート' },
    text: 'FIRE',
    subtitle: 'BUILT WITH PURE EMOJI',
    style: 'mosaic',
    fontSource: 'pixel',
    size: 'normal',
    frame: 'rounded',
    mascot: 'none',
    palette: 'sunset-vapor',
    direction: 'horizontal',
    animation: 'neon-wave',
    mosaicPattern: '🔥',
  },
  {
    id: 'classic-slant',
    label: { en: 'Classic Slant', 'zh-CN': '经典斜体注释', ja: '定番スラント' },
    text: 'README',
    subtitle: 'PURE 7-BIT ASCII ART',
    style: 'slant',
    fontSource: 'auto',
    size: 'normal',
    frame: 'rails',
    mascot: 'cat',
    palette: 'ocean-aurora',
    direction: 'horizontal',
    animation: 'typewriter',
  },
  {
    id: 'braille-cjk',
    label: { en: 'Braille HD CJK', 'zh-CN': '高密盲文汉字', ja: '高精細点字アート' },
    text: '匠心独运',
    subtitle: '2×4 SUBPIXEL BRAILLE',
    style: 'braille',
    fontSource: 'sans',
    size: 'normal',
    frame: 'rounded',
    mascot: 'none',
    palette: 'ocean-aurora',
    direction: 'diagonal',
    animation: 'static',
  },
]

const STYLE_META: Array<{
  id: AsciiStyleId
  glyph: string
  label: Record<LocaleId, string>
}> = [
  { id: 'ansi-shadow', glyph: '█╗', label: { en: 'ANSI Shadow', 'zh-CN': 'ANSI 3D 阴影', ja: 'ANSI 3D 影' } },
  { id: 'slant', glyph: '/_/', label: { en: 'Classic Slant', 'zh-CN': '经典斜体', ja: 'スラント' } },
  { id: 'voxel-3d', glyph: '█▓░', label: { en: '3D Voxel', 'zh-CN': '体素立体', ja: '3D ボクセル' } },
  { id: 'block-hd', glyph: '▀▄█', label: { en: 'Half-Block HD', 'zh-CN': '半块高清', ja: 'ハーフブロック' } },
  { id: 'blueprint', glyph: '╔═╗', label: { en: 'Neon Outline', 'zh-CN': '双线镂空', ja: '中抜き枠線' } },
  { id: 'braille', glyph: '⣿⣷', label: { en: 'Braille HD', 'zh-CN': '盲文点阵', ja: '点字 HD' } },
  { id: 'ascii-shade', glyph: '@#*', label: { en: 'Shaded ASCII', 'zh-CN': '灰度字符', ja: '濃淡 ASCII' } },
  { id: 'matrix', glyph: '01>', label: { en: 'Matrix Cipher', 'zh-CN': '矩阵代码', ja: 'コード充填' } },
  { id: 'mosaic', glyph: '★🔥', label: { en: 'Custom Stamp', 'zh-CN': '万物拼大字', ja: 'カスタム文字' } },
  { id: 'mini', glyph: '▀▄', label: { en: 'Mini Micro', 'zh-CN': '迷你三行', ja: 'ミニ3行' } },
]

const STAMP_SUGGESTIONS = ['🔥', '★', '♥', '⚡', '♦', '¥', '福', '猫', '01', '◆']

interface AsciiStudioCopy {
  stageEyebrow: string
  stageTitle: string
  presetsLabel: string
  randomize: string
  inputLabel: string
  inputPlaceholder: string
  inputHint: string
  subtitleLabel: string
  subtitlePlaceholder: string
  copyPlain: string
  downloadTxt: string
  downloadSvg: string
  exportPng: string
  exportGif: string
  exportingGif: (pct: number) => string
  typoEyebrow: string
  typoTitle: string
  styleLabel: string
  stampLabel: string
  stampHint: string
  stampUseInput: string
  fontSourceLabel: string
  fontSources: Record<FontSourceId, string>
  sizeLabel: string
  sizes: Record<SizePreset, string>
  spacingLabel: (n: number) => string
  alignLabel: string
  aligns: Record<AlignMode, string>
  tiltLabel: string
  fxEyebrow: string
  fxTitle: string
  frameLabel: string
  frames: Record<FrameStyleId, string>
  mascotLabel: string
  mascots: Record<MascotId, string>
  paletteLabel: string
  palettes: Record<AsciiPaletteId, string>
  directionLabel: string
  directions: Record<GradientDirection, string>
  animationLabel: string
  animations: Record<AnimationMode, string>
  chromeLabel: string
  crtLabel: string
  exportEyebrow: string
  exportTitle: string
  tabs: Record<OutputTabId, string>
  commentLangLabel: string
  commentLangs: Record<CommentLangId, string>
  ansiShellLabel: string
  ansiShells: Record<AnsiShellId, string>
  ansiHint: string
  engineBadge: (e: 'pixel' | 'slant' | 'canvas') => string
  sizeBadge: (cols: number, rows: number) => string
  pauseAnim: string
  playAnim: string
}

const COPY: Record<LocaleId, AsciiStudioCopy> = {
  en: {
    stageEyebrow: 'ASCII Text Art Studio',
    stageTitle: 'Live Terminal Banner Stage',
    presetsLabel: 'Quick Inspiration',
    randomize: 'Randomize',
    inputLabel: 'Banner Text (English, CJK, Symbols — up to 4 lines)',
    inputPlaceholder: 'Type PANETOOL, HELLO, or 中文大字...',
    inputHint: 'Supports multi-line & Chinese/Japanese/Emoji',
    subtitleLabel: 'Banner Subtitle / Version Badge (Optional)',
    subtitlePlaceholder: 'e.g. v2.0.0 · CLI TOOL · READY',
    copyPlain: 'Copy Text',
    downloadTxt: '.txt',
    downloadSvg: '.svg',
    exportPng: 'PNG Poster',
    exportGif: 'Animated GIF',
    exportingGif: (pct) => `Encoding GIF ${pct}%`,
    typoEyebrow: 'Typography & Engine',
    typoTitle: 'Style & Sculpting',
    styleLabel: 'Art Style (10 Built-in Engines)',
    stampLabel: 'Custom Fill Glyph / Word / Emoji',
    stampHint: 'Sculpt big letters out of any symbol or Emoji',
    stampUseInput: 'Use Input Text',
    fontSourceLabel: 'Glyph Source',
    fontSources: {
      auto: 'Auto (Pixel for Latin · Canvas for CJK)',
      pixel: 'Crisp Built-in Pixel Font',
      sans: 'System Bold Sans (CJK / Unicode)',
      serif: 'Editorial Serif (CJK / Unicode)',
      mono: 'Monospace Technical',
    },
    sizeLabel: 'Scale',
    sizes: { compact: 'Compact', normal: 'Balanced', large: 'Large' },
    spacingLabel: (n) => `Letter Spacing (${n})`,
    alignLabel: 'Line Alignment',
    aligns: { left: 'Left', center: 'Center', right: 'Right' },
    tiltLabel: 'Italic Slant Tilt',
    fxEyebrow: 'Decoration & Motion',
    fxTitle: 'Frame, Palette & Animation',
    frameLabel: 'Border Frame',
    frames: {
      none: 'None',
      double: '╔═╗ Double Box',
      rounded: '╭─╮ Rounded Box',
      single: '┌─┐ Single Box',
      heavy: '┏━┓ Heavy Box',
      ascii: '+--+ Pure ASCII',
      star: '✦═✦ Star Crest',
      rails: '═══ Top & Bottom Rails',
    },
    mascotLabel: 'Mascot Footer',
    mascots: {
      none: 'None',
      cat: 'Terminal Cat',
      duck: 'Debug Duck',
      bot: 'CLI Robot',
      wave: 'Ukiyo Stamp',
    },
    paletteLabel: 'Terminal Gradient Palette',
    palettes: {
      'cyber-neon': 'Cyber Neon',
      'sunset-vapor': 'Sunset Vapor',
      'matrix-hacker': 'Matrix Green',
      'ocean-aurora': 'Ocean Aurora',
      'ukiyo-vermilion': 'Ukiyo Vermilion',
      'amber-crt': 'Amber CRT',
      'mono-ink': 'Paper Ink',
      custom: 'Custom',
    },
    directionLabel: 'Gradient Flow',
    directions: { horizontal: 'Horizontal', vertical: 'Vertical', diagonal: 'Diagonal' },
    animationLabel: 'Live Motion & GIF Mode',
    animations: {
      static: 'Static',
      typewriter: 'Typewriter',
      'neon-wave': 'Neon Wave',
      'matrix-decode': 'Matrix Decode',
      glitch: 'Cyber Glitch',
    },
    chromeLabel: 'macOS Terminal Chrome',
    crtLabel: 'CRT Scanlines',
    exportEyebrow: 'Developer & Creator Delivery',
    exportTitle: 'Multi-Format Code & Snippet Output',
    tabs: {
      plain: 'Plain Text',
      comment: 'Code Comment',
      ansi: 'ANSI 24-bit CLI',
      svg: 'README SVG',
    },
    commentLangLabel: 'Comment Syntax',
    commentLangs: {
      'js-block': '/* JS / TS / CSS Block */',
      'js-line': '// JS / Rust / Go / C++',
      hash: '# Python / Bash / YAML',
      html: '<!-- HTML / Markdown -->',
      sql: '-- SQL / Lua / Haskell',
    },
    ansiShellLabel: 'Target Runtime',
    ansiShells: {
      bash: 'Bash / Zsh (printf)',
      node: 'Node.js (console.log)',
      python: 'Python 3 (print)',
    },
    ansiHint: 'Paste directly into your terminal or CLI startup script for 24-bit TrueColor gradients.',
    engineBadge: (e) =>
      e === 'slant' ? 'FIGlet Slant' : e === 'canvas' ? 'Canvas HD/CJK' : 'Crisp Pixel',
    sizeBadge: (cols, rows) => `${cols} cols × ${rows} rows`,
    pauseAnim: 'Pause',
    playAnim: 'Play',
  },
  'zh-CN': {
    stageEyebrow: 'ASCII 艺术字与终端横幅工坊',
    stageTitle: '实时终端艺术字预览舞台',
    presetsLabel: '一键灵感模板',
    randomize: '随机混搭',
    inputLabel: '主标题文字（支持中 / 英 / 日 / 符号，最多 4 行）',
    inputPlaceholder: '输入 PANETOOL、HELLO 或 中文大字...',
    inputHint: '支持换行多行排版，中文自动切换高清点阵引擎',
    subtitleLabel: '底部副标题 / 版本号徽章（可选）',
    subtitlePlaceholder: '例如：v2.0.0 · CLI TOOL · READY',
    copyPlain: '复制纯文本',
    downloadTxt: '下载 .txt',
    downloadSvg: '下载 .svg',
    exportPng: '导出 PNG 海报',
    exportGif: '导出动态 GIF',
    exportingGif: (pct) => `正在生成 GIF ${pct}%`,
    typoEyebrow: '字形与渲染引擎',
    typoTitle: '风格造型与字距',
    styleLabel: '艺术字风格（10 种内置玩法）',
    stampLabel: '自定义填充字符 / 词语 / Emoji',
    stampHint: '用任意汉字、符号或 Emoji 拼出巨型字符画',
    stampUseInput: '用输入文字自己拼',
    fontSourceLabel: '字形来源',
    fontSources: {
      auto: '智能切换（英文走像素 · 中文走高清点阵）',
      pixel: '内置无损像素字库',
      sans: '系统粗黑体（适合中文 / 日文）',
      serif: '衬线宋体（复古印刷感）',
      mono: '等宽代码字体',
    },
    sizeLabel: '字号比例',
    sizes: { compact: '紧凑', normal: '标准', large: '大号' },
    spacingLabel: (n) => `字间距（${n}）`,
    alignLabel: '多行对齐',
    aligns: { left: '左对齐', center: '居中', right: '右对齐' },
    tiltLabel: '斜体倾斜效果',
    fxEyebrow: '装饰、配色与动效',
    fxTitle: '边框组合、渐变色与动态效果',
    frameLabel: '装饰边框',
    frames: {
      none: '无边框',
      double: '╔═╗ 双线经典框',
      rounded: '╭─╮ 圆角终端框',
      single: '┌─┐ 单线细框',
      heavy: '┏━┓ 粗线重框',
      ascii: '+--+ 纯 ASCII 框',
      star: '✦═✦ 星芒徽章框',
      rails: '═══ 上下双轨横幅',
    },
    mascotLabel: '底部小彩蛋吉祥物',
    mascots: {
      none: '无',
      cat: '终端小猫',
      duck: '小黄鸭',
      bot: '极客机器人',
      wave: '浮世印章',
    },
    paletteLabel: '终端渐变配色',
    palettes: {
      'cyber-neon': '赛博霓虹',
      'sunset-vapor': '日落蒸汽',
      'matrix-hacker': '黑客绿',
      'ocean-aurora': '极光蓝紫',
      'ukiyo-vermilion': '浮世朱靛',
      'amber-crt': '琥珀 CRT',
      'mono-ink': '宣纸墨黑',
      custom: '自定义渐变',
    },
    directionLabel: '渐变方向',
    directions: { horizontal: '横向渐变', vertical: '纵向渐变', diagonal: '对角渐变' },
    animationLabel: '实时动效（同步用于 GIF 导出）',
    animations: {
      static: '静止',
      typewriter: '打字机扫描',
      'neon-wave': '霓虹流光波',
      'matrix-decode': '乱码逐格解密',
      glitch: '赛博故障风',
    },
    chromeLabel: '终端窗口顶栏',
    crtLabel: 'CRT 扫描线质感',
    exportEyebrow: '开发者与创作者交付',
    exportTitle: '多格式代码与终端脚本导出',
    tabs: {
      plain: '纯文本',
      comment: '代码注释包裹',
      ansi: 'ANSI 24位终端彩字',
      svg: 'README 矢量 SVG',
    },
    commentLangLabel: '注释语言语法',
    commentLangs: {
      'js-block': '/* JS / TS / CSS 块注释 */',
      'js-line': '// JS / Rust / Go / C++',
      hash: '# Python / Shell / YAML',
      html: '<!-- HTML / Markdown -->',
      sql: '-- SQL / Lua',
    },
    ansiShellLabel: '目标运行环境',
    ansiShells: {
      bash: 'Bash / Zsh (printf)',
      node: 'Node.js (console.log)',
      python: 'Python 3 (print)',
    },
    ansiHint: '直接粘贴到终端或 CLI 启动脚本中运行，立即输出 24-bit 真彩色渐变 Logo。',
    engineBadge: (e) =>
      e === 'slant' ? 'FIGlet 斜体' : e === 'canvas' ? '高清点阵引擎' : '无损像素引擎',
    sizeBadge: (cols, rows) => `${cols} 列 × ${rows} 行`,
    pauseAnim: '暂停',
    playAnim: '播放',
  },
  ja: {
    stageEyebrow: 'ASCII テキストアート工房',
    stageTitle: 'ライブ・ターミナルバナープレビュー',
    presetsLabel: 'ワンクリック見本',
    randomize: 'ランダム',
    inputLabel: 'テキスト（英数字・日本語・漢字・絵文字対応、最大4行）',
    inputPlaceholder: 'PANETOOL、HELLO、または日本語を入力...',
    inputHint: '複数行や日本語も高精細レンダリング',
    subtitleLabel: 'サブタイトル / バージョン表記（任意）',
    subtitlePlaceholder: '例: v2.0.0 · CLI TOOL · READY',
    copyPlain: 'テキストをコピー',
    downloadTxt: '.txt 保存',
    downloadSvg: '.svg 保存',
    exportPng: 'PNG ポスター',
    exportGif: 'アニメ GIF',
    exportingGif: (pct) => `GIF 書き出し中 ${pct}%`,
    typoEyebrow: '書体とレンダリング',
    typoTitle: 'スタイル・造形設定',
    styleLabel: 'アートスタイル（10 種類）',
    stampLabel: 'カスタム充填文字 / 絵文字',
    stampHint: '任意の文字や絵文字で大きな文字を彫刻',
    stampUseInput: '入力文字で埋める',
    fontSourceLabel: 'グリフソース',
    fontSources: {
      auto: '自動（英数字はピクセル・日本語は高精細）',
      pixel: '内蔵ピクセルフォント',
      sans: 'ゴシック体（日本語・絵文字）',
      serif: '明朝体（エディトリアル風）',
      mono: '等幅フォント',
    },
    sizeLabel: 'サイズ',
    sizes: { compact: 'コンパクト', normal: '標準', large: '大きめ' },
    spacingLabel: (n) => `文字間隔 (${n})`,
    alignLabel: '行揃え',
    aligns: { left: '左揃え', center: '中央揃え', right: '右揃え' },
    tiltLabel: '斜体チルト',
    fxEyebrow: '装飾・カラー・モーション',
    fxTitle: '枠線・配色・アニメーション',
    frameLabel: '飾り枠スタイル',
    frames: {
      none: '枠なし',
      double: '╔═╗ 二重線ボックス',
      rounded: '╭─╮ 角丸ボックス',
      single: '┌─┐ 細線ボックス',
      heavy: '┏━┓ 太線ボックス',
      ascii: '+--+ 純 ASCII 枠',
      star: '✦═✦ スター装飾枠',
      rails: '═══ 上下ライン',
    },
    mascotLabel: 'マスコット添え',
    mascots: {
      none: 'なし',
      cat: 'ターミナル猫',
      duck: 'ラバーダック',
      bot: 'CLI ロボ',
      wave: '浮世印',
    },
    paletteLabel: 'グラデーション配色',
    palettes: {
      'cyber-neon': 'サイバーネオン',
      'sunset-vapor': 'サンセット',
      'matrix-hacker': 'マトリックス緑',
      'ocean-aurora': 'オーロラ青',
      'ukiyo-vermilion': '浮世朱藍',
      'amber-crt': 'アンバー CRT',
      'mono-ink': '墨インク',
      custom: 'カスタム',
    },
    directionLabel: 'グラデーション方向',
    directions: { horizontal: '横方向', vertical: '縦方向', diagonal: '斜め方向' },
    animationLabel: 'アニメーション（GIF 出力連動）',
    animations: {
      static: '静止',
      typewriter: 'タイプライター',
      'neon-wave': 'ネオンウェーブ',
      'matrix-decode': 'コード解読',
      glitch: 'グリッチ',
    },
    chromeLabel: 'ターミナルヘッダー',
    crtLabel: 'CRT 走査線',
    exportEyebrow: '開発者・クリエイター向け出力',
    exportTitle: 'コード・ターミナルスクリプト書き出し',
    tabs: {
      plain: 'プレーンテキスト',
      comment: 'コードコメント',
      ansi: 'ANSI 24bit 彩字',
      svg: 'README 用 SVG',
    },
    commentLangLabel: 'コメント形式',
    commentLangs: {
      'js-block': '/* JS / TS / CSS */',
      'js-line': '// JS / Rust / Go',
      hash: '# Python / Shell / YAML',
      html: '<!-- HTML / Markdown -->',
      sql: '-- SQL / Lua',
    },
    ansiShellLabel: '出力ランタイム',
    ansiShells: {
      bash: 'Bash / Zsh (printf)',
      node: 'Node.js (console.log)',
      python: 'Python 3 (print)',
    },
    ansiHint: 'ターミナルや CLI 起動時にそのまま貼り付けて 24bit カラーバナーを表示できます。',
    engineBadge: (e) =>
      e === 'slant' ? 'FIGlet スラント' : e === 'canvas' ? 'Canvas 高精細' : 'ピクセルエンジン',
    sizeBadge: (cols, rows) => `${cols} 列 × ${rows} 行`,
    pauseAnim: '一時停止',
    playAnim: '再生',
  },
}

const PALETTE_ORDER: AsciiPaletteId[] = [
  'cyber-neon',
  'sunset-vapor',
  'matrix-hacker',
  'ocean-aurora',
  'ukiyo-vermilion',
  'amber-crt',
  'mono-ink',
  'custom',
]

export function AsciiTextArtTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [mounted, setMounted] = useState(false)

  const [text, setText] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [style, setStyle] = useState<AsciiStyleId>('ansi-shadow')
  const [fontSource, setFontSource] = useState<FontSourceId>('auto')
  const [size, setSize] = useState<SizePreset>('normal')
  const [letterSpacing, setLetterSpacing] = useState(1)
  const [align, setAlign] = useState<AlignMode>('center')
  const [mosaicPattern, setMosaicPattern] = useState('🔥')
  const [italicTilt, setItalicTilt] = useState(false)

  const [frame, setFrame] = useState<FrameStyleId>('double')
  const [mascot, setMascot] = useState<MascotId>('none')
  const [paletteId, setPaletteId] = useState<AsciiPaletteId>('cyber-neon')
  const [customStart, setCustomStart] = useState('#00f5d4')
  const [customEnd, setCustomEnd] = useState('#ff2a85')
  const [direction, setDirection] = useState<GradientDirection>('horizontal')
  const [animation, setAnimation] = useState<AnimationMode>('static')
  const [animPlaying, setAnimPlaying] = useState(true)
  const [chrome, setChrome] = useState(true)
  const [crtScanlines, setCrtScanlines] = useState(false)

  const [outputTab, setOutputTab] = useState<OutputTabId>('ansi')
  const [commentLang, setCommentLang] = useState<CommentLangId>('js-block')
  const [ansiShell, setAnsiShell] = useState<AnsiShellId>('bash')

  const [animTick, setAnimTick] = useState(0)
  const [gifProgress, setGifProgress] = useState<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Reset animation frame only when switching animation mode (not when pausing)
  useEffect(() => {
    setAnimTick(0)
  }, [animation])

  // Lightweight animation loop only when an active animation is playing
  useEffect(() => {
    if (animation === 'static' || !animPlaying) {
      return
    }
    const intervalMs = animation === 'glitch' ? 95 : 80
    const id = window.setInterval(() => {
      setAnimTick((t) => (t + 1) % 32)
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [animation, animPlaying])

  const palette = useMemo(
    () => resolvePalette(paletteId, customStart, customEnd),
    [paletteId, customStart, customEnd],
  )

  const rendered = useMemo(() => {
    // Re-evaluate after mount so CJK/Canvas styles upgrade seamlessly on client
    void mounted
    return renderAsciiText({
      text: text || 'PANETOOL',
      style,
      fontSource,
      size,
      letterSpacing,
      align,
      mosaicPattern,
      italicTilt,
    })
  }, [text, style, fontSource, size, letterSpacing, align, mosaicPattern, italicTilt, mounted])

  const bannerLines = useMemo(
    () =>
      composeBannerLines({
        artLines: rendered.lines,
        frame,
        subtitle,
        mascot,
      }),
    [rendered.lines, frame, subtitle, mascot],
  )

  const plainOutput = useMemo(() => bannerLines.join('\n'), [bannerLines])
  const totalCols = useMemo(
    () => bannerLines.reduce((m, l) => Math.max(m, getLineCellWidth(l)), 0),
    [bannerLines],
  )

  const liveAnim = useMemo(() => {
    if (animation === 'static') {
      return { lines: bannerLines, phaseShift: 0, glitchOffset: [] as number[] }
    }
    const progress = (animTick % 32) / 32
    return computeAnimatedLines(bannerLines, animation, progress, animTick)
  }, [bannerLines, animation, animTick])

  const commentOutput = useMemo(
    () => formatAsCodeComment(bannerLines, commentLang),
    [bannerLines, commentLang],
  )

  const ansiOutput = useMemo(
    () =>
      formatAsAnsiSnippet({
        lines: bannerLines,
        stops: palette.stops,
        direction,
        shell: ansiShell,
      }),
    [bannerLines, palette.stops, direction, ansiShell],
  )

  const svgOutput = useMemo(
    () =>
      formatAsSvgCard({
        lines: bannerLines,
        palette,
        direction,
        chrome,
        title: `panetool — ${style}`,
      }),
    [bannerLines, palette, direction, chrome, style],
  )

  const activeTabValue =
    outputTab === 'plain'
      ? plainOutput
      : outputTab === 'comment'
        ? commentOutput
        : outputTab === 'ansi'
          ? ansiOutput
          : svgOutput

  const applyPreset = (preset: StudioPreset) => {
    setText(preset.text)
    setSubtitle(preset.subtitle)
    setStyle(preset.style)
    setFontSource(preset.fontSource)
    setSize(preset.size)
    setFrame(preset.frame)
    setMascot(preset.mascot)
    setPaletteId(preset.palette)
    setDirection(preset.direction)
    setAnimation(preset.animation)
    setAnimPlaying(true)
    if (preset.mosaicPattern) setMosaicPattern(preset.mosaicPattern)
    setItalicTilt(Boolean(preset.italicTilt))
  }

  const handleRandomize = () => {
    const styles: AsciiStyleId[] = [
      'ansi-shadow',
      'slant',
      'voxel-3d',
      'block-hd',
      'blueprint',
      'braille',
      'matrix',
      'mosaic',
    ]
    const frames: FrameStyleId[] = ['none', 'double', 'rounded', 'single', 'heavy', 'star', 'rails']
    const palettes: AsciiPaletteId[] = [
      'cyber-neon',
      'sunset-vapor',
      'matrix-hacker',
      'ocean-aurora',
      'ukiyo-vermilion',
      'amber-crt',
    ]
    const dirs: GradientDirection[] = ['horizontal', 'vertical', 'diagonal']
    const anims: AnimationMode[] = ['static', 'typewriter', 'neon-wave', 'matrix-decode', 'glitch']
    const mascots: MascotId[] = ['none', 'none', 'cat', 'duck', 'bot', 'wave']

    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
    setStyle(pick(styles))
    setFrame(pick(frames))
    setPaletteId(pick(palettes))
    setDirection(pick(dirs))
    setAnimation(pick(anims))
    setMascot(pick(mascots))
    setMosaicPattern(pick(STAMP_SUGGESTIONS))
    setAnimPlaying(true)
  }

  const handleDownloadTxt = () => {
    const blob = new Blob([plainOutput], { type: 'text/plain;charset=utf-8' })
    downloadBlob(blob, 'ascii-banner.txt', { brand: true })
  }

  const handleDownloadSvg = () => {
    const blob = new Blob([svgOutput], { type: 'image/svg+xml;charset=utf-8' })
    downloadBlob(blob, 'ascii-banner.svg', { brand: true })
  }

  const handleExportPng = async () => {
    const canvas = renderBannerToCanvas({
      lines: bannerLines,
      palette,
      direction,
      chrome,
      crtScanlines,
      title: `panetool — ${style}`,
      pixelRatio: 2,
    })
    const blob = await canvasToBlob(canvas, 'image/png', 1)
    downloadBlob(blob, 'ascii-banner.png', { brand: true })
  }

  const handleExportGif = async () => {
    if (gifProgress !== null) return
    try {
      setGifProgress(5)
      const blob = await exportAsciiAnimatedGif({
        lines: bannerLines,
        palette,
        direction,
        animation,
        chrome,
        crtScanlines,
        title: `panetool — ${style}`,
        onProgress: (p) => setGifProgress(Math.max(5, Math.round(p * 100))),
      })
      downloadBlob(blob, 'ascii-banner.gif', { brand: true })
    } finally {
      setGifProgress(null)
    }
  }

  const stageFontSize =
    totalCols > 96 ? '10px' : totalCols > 72 ? '12px' : totalCols > 50 ? '13.5px' : '15px'

  return (
    <div className="flex flex-col gap-5">
      {/* Top Interactive Stage */}
      <ToolPanel
        eyebrow={copy.stageEyebrow}
        title={copy.stageTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="secondary" size="sm" onClick={handleRandomize}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.randomize}</span>
            </ToolButton>
            <CopyButton value={plainOutput} label={copy.copyPlain} size="sm" />
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          {/* Quick Inspiration Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="pt-label mr-1 inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              {copy.presetsLabel}
            </span>
            {STUDIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="pt-chip cursor-pointer px-2.5 py-1 text-xs font-medium transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
              >
                {preset.label[locale]}
              </button>
            ))}
          </div>

          {/* Primary Inputs */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <ToolField
              label={copy.inputLabel}
              hint={copy.inputHint}
              className="lg:col-span-7"
            >
              <ToolTextarea
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={copy.inputPlaceholder}
                className="min-h-[60px] pt-mono text-sm font-semibold"
              />
            </ToolField>
            <ToolField label={copy.subtitleLabel} className="lg:col-span-5">
              <ToolInput
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder={copy.subtitlePlaceholder}
                className="pt-mono text-xs"
              />
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
                <span className="pt-chip px-2 py-0.5 pt-mono">
                  {copy.engineBadge(rendered.engineUsed)}
                </span>
                <span className="pt-chip px-2 py-0.5 pt-mono">
                  {copy.sizeBadge(totalCols, bannerLines.length)}
                </span>
                {animation !== 'static' && (
                  <button
                    type="button"
                    onClick={() => setAnimPlaying((p) => !p)}
                    className="pt-chip inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 pt-mono hover:border-[var(--pt-accent)]"
                  >
                    {animPlaying ? (
                      <>
                        <Pause className="h-3 w-3" />
                        <span>{copy.pauseAnim}</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" />
                        <span>{copy.playAnim}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </ToolField>
          </div>

          {/* Live Rendered Terminal Canvas Stage */}
          <div
            className="relative overflow-hidden rounded-lg border border-[var(--pt-border)] shadow-sm transition-colors"
            style={{ backgroundColor: palette.bg }}
          >
            {chrome && (
              <div
                className="flex items-center justify-between border-b px-3.5 py-2"
                style={{
                  borderColor: palette.isLight
                    ? 'rgba(0,0,0,0.08)'
                    : 'rgba(255,255,255,0.08)',
                  backgroundColor: palette.isLight
                    ? 'rgba(0,0,0,0.035)'
                    : 'rgba(255,255,255,0.04)',
                }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
                </div>
                <span
                  className="pt-mono text-xs"
                  style={{ color: palette.isLight ? '#52525b' : '#94a3b8' }}
                >
                  panetool — {style} ({totalCols}×{bannerLines.length})
                </span>
                <span className="w-10" />
              </div>
            )}

            <div className="relative overflow-x-auto px-5 py-6">
              {crtScanlines && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    backgroundImage: palette.isLight
                      ? 'repeating-linear-gradient(0deg, rgba(0,0,0,0.04) 0px, rgba(0,0,0,0.04) 1px, transparent 1px, transparent 3px)'
                      : 'repeating-linear-gradient(0deg, rgba(0,0,0,0.28) 0px, rgba(0,0,0,0.28) 1px, transparent 1px, transparent 3px)',
                  }}
                />
              )}

              <pre
                className="mx-auto w-fit pt-mono font-semibold leading-[1.22] select-all"
                style={{
                  fontSize: stageFontSize,
                  textShadow: palette.isLight ? 'none' : `0 0 10px ${palette.glow}`,
                }}
              >
                {liveAnim.lines.map((line, r) => {
                  const gx = liveAnim.glitchOffset[r] ?? 0
                  const graphemes = splitGraphemes(line)
                  const rows = Math.max(1, liveAnim.lines.length)
                  const maxCols = Math.max(1, totalCols)

                  // Group consecutive graphemes into smooth color spans to keep DOM light
                  const spans: Array<{ key: string; text: string; color: string }> = []
                  let col = 0
                  let bucketColor = ''
                  let bucketText = ''

                  const flush = (idx: number) => {
                    if (!bucketText) return
                    spans.push({ key: `${r}-${idx}`, text: bucketText, color: bucketColor })
                    bucketText = ''
                  }

                  graphemes.forEach((g, idx) => {
                    const w = Math.max(1, getCharCellWidth(g))
                    // Quantize column in chunks of 2 for crisp gradient + tiny DOM
                    const sampleCol = Math.floor(col / 2) * 2
                    const t = computeGradientT(
                      r,
                      rows,
                      sampleCol,
                      maxCols,
                      direction,
                      liveAnim.phaseShift,
                    )
                    const [cr, cg, cb] = sampleGradientRgb(palette.stops, t)
                    const color = `rgb(${cr},${cg},${cb})`
                    if (color !== bucketColor) {
                      flush(idx)
                      bucketColor = color
                    }
                    bucketText += g
                    col += w
                  })
                  flush(graphemes.length)

                  return (
                    <div
                      key={r}
                      style={gx !== 0 ? { transform: `translateX(${gx}px)` } : undefined}
                    >
                      {spans.length === 0
                        ? ' '
                        : spans.map((sp) => (
                            <span key={sp.key} style={{ color: sp.color }}>
                              {sp.text}
                            </span>
                          ))}
                    </div>
                  )
                })}
              </pre>
            </div>
          </div>

          {/* Action / Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={plainOutput} label={copy.copyPlain} size="md" />
              <ToolButton variant="secondary" size="sm" onClick={handleDownloadTxt}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadTxt}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={handleDownloadSvg}>
                <Code2 className="h-3.5 w-3.5" />
                <span>{copy.downloadSvg}</span>
              </ToolButton>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton variant="secondary" size="sm" onClick={() => void handleExportPng()}>
                <ImageDown className="h-3.5 w-3.5" />
                <span>{copy.exportPng}</span>
              </ToolButton>
              <ToolButton
                variant="primary"
                size="sm"
                disabled={gifProgress !== null}
                onClick={() => void handleExportGif()}
              >
                <Film className="h-3.5 w-3.5" />
                <span>
                  {gifProgress !== null ? copy.exportingGif(gifProgress) : copy.exportGif}
                </span>
              </ToolButton>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Two-Column Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Typography & Art Style */}
        <ToolPanel eyebrow={copy.typoEyebrow} title={copy.typoTitle}>
          <div className="flex flex-col gap-4">
            <ToolField label={copy.styleLabel}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-2 xl:grid-cols-3">
                {STYLE_META.map((item) => {
                  const active = style === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStyle(item.id)}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 border px-2.5 py-2 text-left transition-colors',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)]',
                      )}
                    >
                      <span className="inline-flex h-6 min-w-[28px] items-center justify-center rounded bg-[var(--pt-surface-alt)] px-1 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {item.glyph}
                      </span>
                      <span className="truncate text-xs font-medium">
                        {item.label[locale]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </ToolField>

            {style === 'mosaic' && (
              <ToolField
                label={copy.stampLabel}
                hint={copy.stampHint}
                actions={
                  <button
                    type="button"
                    onClick={() => setMosaicPattern(text.replace(/\s+/g, '') || '★')}
                    className="cursor-pointer text-xs font-medium text-[var(--pt-accent)] underline-offset-2 hover:underline"
                  >
                    {copy.stampUseInput}
                  </button>
                }
              >
                <div className="flex flex-col gap-2">
                  <ToolInput
                    value={mosaicPattern}
                    onChange={(e) => setMosaicPattern(e.target.value)}
                    placeholder="🔥 / ★ / 福 / A-Z"
                    className="pt-mono text-sm"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {STAMP_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setMosaicPattern(s)}
                        className={cn(
                          'pt-chip cursor-pointer px-2 py-0.5 text-xs',
                          mosaicPattern === s && 'border-[var(--pt-accent)] text-[var(--pt-accent)]',
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </ToolField>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.fontSourceLabel}>
                <ToolSelect
                  value={fontSource}
                  onChange={(e) => setFontSource(e.target.value as FontSourceId)}
                >
                  {(Object.keys(copy.fontSources) as FontSourceId[]).map((id) => (
                    <option key={id} value={id}>
                      {copy.fontSources[id]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.sizeLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['compact', 'normal', 'large'] as SizePreset[]).map((sz) => (
                    <ToolButton
                      key={sz}
                      variant={size === sz ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setSize(sz)}
                    >
                      {copy.sizes[sz]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.spacingLabel(letterSpacing)}>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={letterSpacing}
                  onChange={(e) => setLetterSpacing(Number(e.target.value))}
                  className="w-full"
                />
              </ToolField>

              <ToolField label={copy.alignLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['left', 'center', 'right'] as AlignMode[]).map((al) => (
                    <ToolButton
                      key={al}
                      variant={align === al ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setAlign(al)}
                    >
                      {copy.aligns[al]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <ToolToggle
                checked={italicTilt}
                onChange={setItalicTilt}
                label={copy.tiltLabel}
              />
            </div>
          </div>
        </ToolPanel>

        {/* Right: Frame, Color Palette & Motion */}
        <ToolPanel eyebrow={copy.fxEyebrow} title={copy.fxTitle}>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.frameLabel}>
                <ToolSelect
                  value={frame}
                  onChange={(e) => setFrame(e.target.value as FrameStyleId)}
                >
                  {(Object.keys(copy.frames) as FrameStyleId[]).map((id) => (
                    <option key={id} value={id}>
                      {copy.frames[id]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.mascotLabel}>
                <ToolSelect
                  value={mascot}
                  onChange={(e) => setMascot(e.target.value as MascotId)}
                >
                  {(Object.keys(copy.mascots) as MascotId[]).map((id) => (
                    <option key={id} value={id}>
                      {copy.mascots[id]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField label={copy.paletteLabel}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PALETTE_ORDER.map((id) => {
                  const active = paletteId === id
                  const stops =
                    id === 'custom'
                      ? [customStart, customEnd]
                      : PALETTE_PRESETS[id].stops
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaletteId(id)}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 border px-2 py-1.5 text-left text-xs transition-colors',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] font-semibold text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)]',
                      )}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-black/15"
                        style={{
                          background: `linear-gradient(135deg, ${stops.join(', ')})`,
                        }}
                      />
                      <span className="truncate">{copy.palettes[id]}</span>
                    </button>
                  )
                })}
              </div>

              {paletteId === 'custom' && (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="color"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="h-7 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <span className="pt-mono text-xs">{customStart}</span>
                  </label>
                  <span className="text-xs text-[var(--pt-ink-muted)]">→</span>
                  <label className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="color"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="h-7 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <span className="pt-mono text-xs">{customEnd}</span>
                  </label>
                </div>
              )}
            </ToolField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.directionLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['horizontal', 'vertical', 'diagonal'] as GradientDirection[]).map((dir) => (
                    <ToolButton
                      key={dir}
                      variant={direction === dir ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setDirection(dir)}
                    >
                      {copy.directions[dir]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.animationLabel}>
                <ToolSelect
                  value={animation}
                  onChange={(e) => {
                    setAnimation(e.target.value as AnimationMode)
                    setAnimPlaying(true)
                  }}
                >
                  {(Object.keys(copy.animations) as AnimationMode[]).map((id) => (
                    <option key={id} value={id}>
                      {copy.animations[id]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <ToolToggle
                checked={chrome}
                onChange={setChrome}
                label={copy.chromeLabel}
              />
              <ToolToggle
                checked={crtScanlines}
                onChange={setCrtScanlines}
                label={copy.crtLabel}
              />
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* Multi-Format Developer & Creator Delivery Panel */}
      <ToolPanel
        eyebrow={copy.exportEyebrow}
        title={copy.exportTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {(['plain', 'comment', 'ansi', 'svg'] as OutputTabId[]).map((tab) => (
              <ToolButton
                key={tab}
                variant={outputTab === tab ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setOutputTab(tab)}
              >
                {tab === 'ansi' && <Terminal className="h-3.5 w-3.5" />}
                <span>{copy.tabs[tab]}</span>
              </ToolButton>
            ))}
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {outputTab === 'comment' && (
            <div className="flex flex-wrap items-center gap-3">
              <ToolField label={copy.commentLangLabel} className="min-w-[220px]">
                <ToolSelect
                  value={commentLang}
                  onChange={(e) => setCommentLang(e.target.value as CommentLangId)}
                >
                  {(Object.keys(copy.commentLangs) as CommentLangId[]).map((id) => (
                    <option key={id} value={id}>
                      {copy.commentLangs[id]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>
          )}

          {outputTab === 'ansi' && (
            <div className="flex flex-wrap items-end justify-between gap-3">
              <ToolField label={copy.ansiShellLabel} className="min-w-[220px]">
                <ToolSelect
                  value={ansiShell}
                  onChange={(e) => setAnsiShell(e.target.value as AnsiShellId)}
                >
                  {(Object.keys(copy.ansiShells) as AnsiShellId[]).map((id) => (
                    <option key={id} value={id}>
                      {copy.ansiShells[id]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.ansiHint}</p>
            </div>
          )}

          <CodeOutput
            value={activeTabValue}
            className="max-h-[300px] overflow-auto break-normal whitespace-pre text-xs"
          />
        </div>
      </ToolPanel>
    </div>
  )
}
