import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bookmark,
  ClipboardPaste,
  Download,
  Eye,
  FlipHorizontal,
  Grid2X2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import { downloadDataUrl } from '#/lib/download'
import { useRelayedText } from '#/tools/omni/payloadRelay'
import type { LocaleId } from '#/i18n/types'
import {
  useFullscreenStage,
  useWakeLock,
} from '#/tools/time/useFullscreenWakeLock'

type StageMode = 'large' | 'inspect' | 'marquee'
type FontStyleId = 'sans' | 'mono' | 'serif' | 'rounded'
type AlignMode = 'left' | 'center' | 'right'
type WrapMode = 'auto' | 'nowrap'
type FontWeightValue = 500 | 700 | 900

interface StagePalette {
  id: string
  bg: string
  fg: string
  muted: string
  cellBg: string
  cellBorder: string
  digitColor: string
  upperColor: string
  symbolColor: string
}

interface PresetItem {
  id: string
  text: string
  mode?: StageMode
  paletteId?: string
  fontStyle?: FontStyleId
}

interface SavedPhrase {
  id: string
  text: string
  createdAt: number
}

type CharKind = 'digit' | 'upper' | 'lower' | 'space' | 'symbol' | 'cjk' | 'other'

interface CharToken {
  index: number
  char: string
  displayChar: string
  kind: CharKind
  codePoint: string
  isNewline: boolean
}

const STORAGE_RECENT_KEY = 'panetool:text-magnifier:saved:v1'

const STAGE_PALETTES: readonly StagePalette[] = [
  {
    id: 'obsidian',
    bg: '#09090B',
    fg: '#FFFFFF',
    muted: '#A1A1AA',
    cellBg: 'rgba(255, 255, 255, 0.06)',
    cellBorder: 'rgba(255, 255, 255, 0.16)',
    digitColor: '#38BDF8',
    upperColor: '#FACC15',
    symbolColor: '#FB7185',
  },
  {
    id: 'paper',
    bg: '#FFFFFF',
    fg: '#09090B',
    muted: '#52525B',
    cellBg: 'rgba(9, 9, 11, 0.04)',
    cellBorder: 'rgba(9, 9, 11, 0.16)',
    digitColor: '#0369A1',
    upperColor: '#B45309',
    symbolColor: '#BE123C',
  },
  {
    id: 'highvis',
    bg: '#0A0A0A',
    fg: '#FACC15',
    muted: '#CA8A04',
    cellBg: 'rgba(250, 204, 21, 0.09)',
    cellBorder: 'rgba(250, 204, 21, 0.28)',
    digitColor: '#38BDF8',
    upperColor: '#FFFFFF',
    symbolColor: '#FB7185',
  },
  {
    id: 'amber',
    bg: '#14100C',
    fg: '#FDE68A',
    muted: '#B4935E',
    cellBg: 'rgba(253, 230, 138, 0.07)',
    cellBorder: 'rgba(253, 230, 138, 0.22)',
    digitColor: '#7DD3FC',
    upperColor: '#FDBA74',
    symbolColor: '#FDA4AF',
  },
  {
    id: 'neon',
    bg: '#04140A',
    fg: '#4ADE80',
    muted: '#34A85F',
    cellBg: 'rgba(74, 222, 128, 0.08)',
    cellBorder: 'rgba(74, 222, 128, 0.24)',
    digitColor: '#67E8F9',
    upperColor: '#FDE047',
    symbolColor: '#F472B6',
  },
  {
    id: 'rose',
    bg: '#16070D',
    fg: '#FF7AA8',
    muted: '#C05A80',
    cellBg: 'rgba(255, 122, 168, 0.08)',
    cellBorder: 'rgba(255, 122, 168, 0.25)',
    digitColor: '#67E8F9',
    upperColor: '#FDE047',
    symbolColor: '#FFFFFF',
  },
] as const

const FONT_STACKS: Record<FontStyleId, string> = {
  sans: "'Plus Jakarta Sans', 'Inter', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, 'PingFang SC', monospace",
  serif: "'Songti SC', 'Noto Serif SC', 'Hiragino Mincho ProN', Georgia, 'Times New Roman', serif",
  rounded: "'Hiragino Maru Gothic ProN', 'Yuanti SC', 'Quicksand', 'PingFang SC', ui-rounded, system-ui, sans-serif",
}

const DEFAULT_TEXT: Record<LocaleId, string> = {
  en: 'Hello! Look here',
  'zh-CN': '你好！请看这里',
  ja: 'こんにちは！こちらです',
}

const PRESETS: Record<LocaleId, readonly (PresetItem & { label: string })[]> = {
  en: [
    { id: 'phone', label: 'Phone', text: '555 0199 4820', mode: 'large', fontStyle: 'mono' },
    { id: 'wifi', label: 'Wi-Fi Pass', text: 'P@ss0wO1lI', mode: 'inspect', fontStyle: 'mono' },
    { id: 'pickup', label: 'Pickup Sign', text: 'ALEX CHEN · GATE B', mode: 'large', paletteId: 'highvis' },
    { id: 'address', label: 'Address', text: 'Bldg 3, Apt 1208', mode: 'large' },
    { id: 'marquee', label: 'Banner', text: 'TABLE 12 · OVER HERE! 👋', mode: 'marquee', paletteId: 'highvis' },
  ],
  'zh-CN': [
    { id: 'phone', label: '电话号码', text: '138 0013 8000', mode: 'large', fontStyle: 'mono' },
    { id: 'wifi', label: 'Wi-Fi 密码', text: 'P@ss0wO1lI', mode: 'inspect', fontStyle: 'mono' },
    { id: 'pickup', label: '接机/找人', text: '王小明 · 出口 B', mode: 'large', paletteId: 'highvis' },
    { id: 'address', label: '门牌地址', text: '3号楼 1208室', mode: 'large' },
    { id: 'marquee', label: '手持弹幕', text: '这边这边！12号桌 👋', mode: 'marquee', paletteId: 'highvis' },
  ],
  ja: [
    { id: 'phone', label: '電話番号', text: '090 1234 5678', mode: 'large', fontStyle: 'mono' },
    { id: 'wifi', label: 'Wi-Fi パス', text: 'P@ss0wO1lI', mode: 'inspect', fontStyle: 'mono' },
    { id: 'pickup', label: 'お迎えボード', text: '山田 太郎 様', mode: 'large', paletteId: 'highvis' },
    { id: 'address', label: '部屋番号', text: '3号棟 1208号室', mode: 'large' },
    { id: 'marquee', label: '横スクロール', text: 'こちらです！12番テーブル 👋', mode: 'marquee', paletteId: 'highvis' },
  ],
}

interface MagnifierCopy {
  inputTitle: string
  inputEyebrow: string
  inputPlaceholder: string
  stagePlaceholder: string
  fullscreen: string
  exitFullscreen: string
  paste: string
  clear: string
  group4: string
  speak: string
  stopSpeak: string
  savePhrase: string
  savedToast: string
  presetsLabel: string
  modeLarge: string
  modeInspect: string
  modeMarquee: string
  flip180: string
  mirrorX: string
  pulseMode: string
  wakeLock: string
  wakeLockActive: string
  colorCodeChars: string
  wrapAuto: string
  wrapSingle: string
  controlsTitle: string
  controlsEyebrow: string
  themeSection: string
  customBg: string
  customFg: string
  swapColors: string
  contrastLabel: string
  typographySection: string
  fontFamily: string
  fontSans: string
  fontMono: string
  fontSerif: string
  fontRounded: string
  fontWeight: string
  weightMedium: string
  weightBold: string
  weightBlack: string
  alignLabel: string
  scaleLabel: string
  resetAuto: string
  letterSpacingLabel: string
  lineHeightLabel: string
  paddingLabel: string
  marqueeSpeedLabel: string
  marqueePlay: string
  marqueePause: string
  exportTitle: string
  exportLandscape: string
  exportPortrait: string
  savedTitle: string
  savedEmpty: string
  clearSaved: string
  statChars: string
  statLines: string
  statFontSize: string
  statContrast: string
  shortcutsHint: string
  doubleClickHint: string
  tapHudHint: string
  editInline: string
  doneEdit: string
  cycleTheme: string
  legendDigit: string
  legendUpper: string
  legendLower: string
  legendSymbol: string
  legendSpace: string
  legendCjk: string
  spotlightHint: string
  charZeroHint: string
  charUpperOHint: string
  charLowerLHint: string
  charUpperIHint: string
  charOneHint: string
  paletteNames: Record<string, string>
}

const COPY: Record<LocaleId, MagnifierCopy> = {
  en: {
    inputTitle: 'Text to Enlarge',
    inputEyebrow: 'Type or Paste',
    inputPlaceholder: 'Type a few words, phone number, Wi-Fi password, or address to display huge...',
    stagePlaceholder: 'Type above to magnify text',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    paste: 'Paste',
    clear: 'Clear',
    group4: 'Group by 4',
    speak: 'Read Aloud',
    stopSpeak: 'Stop',
    savePhrase: 'Pin Phrase',
    savedToast: 'Pinned',
    presetsLabel: 'Quick examples',
    modeLarge: 'Large Type',
    modeInspect: 'Char Index',
    modeMarquee: 'Scroll Banner',
    flip180: 'Flip 180°',
    mirrorX: 'Mirror',
    pulseMode: 'Pulse',
    wakeLock: 'Keep Screen Awake',
    wakeLockActive: 'Awake',
    colorCodeChars: 'Color-Code Types',
    wrapAuto: 'Smart Wrap',
    wrapSingle: 'Single Line',
    controlsTitle: 'Display & Typography',
    controlsEyebrow: 'Readability Controls',
    themeSection: 'High-Contrast Theme',
    customBg: 'Background',
    customFg: 'Text Color',
    swapColors: 'Swap',
    contrastLabel: 'Contrast',
    typographySection: 'Typography & Layout',
    fontFamily: 'Typeface',
    fontSans: 'Sans',
    fontMono: 'Mono (0̸)',
    fontSerif: 'Serif',
    fontRounded: 'Rounded',
    fontWeight: 'Weight',
    weightMedium: 'Medium',
    weightBold: 'Bold',
    weightBlack: 'Black',
    alignLabel: 'Alignment',
    scaleLabel: 'Zoom Scale',
    resetAuto: 'Auto 100%',
    letterSpacingLabel: 'Letter Spacing',
    lineHeightLabel: 'Line Height',
    paddingLabel: 'Safe Margin',
    marqueeSpeedLabel: 'Scroll Speed',
    marqueePlay: 'Play',
    marqueePause: 'Pause',
    exportTitle: 'Export High-Res Card',
    exportLandscape: 'Landscape PNG (1920×1080)',
    exportPortrait: 'Portrait PNG (1080×1920)',
    savedTitle: 'Pinned Phrases',
    savedEmpty: 'Pin frequently shown phone numbers, Wi-Fi passwords, or addresses for 1-tap display.',
    clearSaved: 'Clear All',
    statChars: 'Characters',
    statLines: 'Lines',
    statFontSize: 'Auto Size',
    statContrast: 'WCAG Ratio',
    shortcutsHint: 'Shortcuts: F = Fullscreen · +/- = Zoom · R = Flip 180° · I = Char Index · Esc = Exit',
    doubleClickHint: 'Double-click stage for fullscreen',
    tapHudHint: 'Tap stage to toggle controls · Esc to exit',
    editInline: 'Edit',
    doneEdit: 'Done',
    cycleTheme: 'Theme',
    legendDigit: 'Digit',
    legendUpper: 'UPPER',
    legendLower: 'lower',
    legendSymbol: 'Symbol',
    legendSpace: 'Space (␣)',
    legendCjk: 'Text',
    spotlightHint: 'Click any character cell to inspect closely',
    charZeroHint: 'Digit Zero (0) — not letter O',
    charUpperOHint: 'Capital Letter O — not digit 0',
    charLowerLHint: 'Lowercase L (l) — not I or 1',
    charUpperIHint: 'Capital Letter I — not l or 1',
    charOneHint: 'Digit One (1) — not l or I',
    paletteNames: {
      obsidian: 'Obsidian',
      paper: 'Daylight',
      highvis: 'High-Vis',
      amber: 'Warm Amber',
      neon: 'LED Green',
      rose: 'Rose Signal',
    },
  },
  'zh-CN': {
    inputTitle: '输入要放大的文字',
    inputEyebrow: '即打即放大',
    inputPlaceholder: '输入几个字、电话号码、Wi-Fi 密码、门牌号或短句，立刻全屏放大方便别人看...',
    stagePlaceholder: '在上方输入文字，即可自动放大展示',
    fullscreen: '全屏展示',
    exitFullscreen: '退出全屏',
    paste: '粘贴',
    clear: '清空',
    group4: '每4位空格',
    speak: '朗读',
    stopSpeak: '停止',
    savePhrase: '存为常用',
    savedToast: '已收藏',
    presetsLabel: '快速示例',
    modeLarge: '满屏大字',
    modeInspect: '防看错逐字',
    modeMarquee: '滚动横幅',
    flip180: '倒置 180°',
    mirrorX: '水平镜像',
    pulseMode: '闪烁提醒',
    wakeLock: '展示时防息屏',
    wakeLockActive: '常亮中',
    colorCodeChars: '按字符类型着色',
    wrapAuto: '智能换行',
    wrapSingle: '强制单行',
    controlsTitle: '配色与排版微调',
    controlsEyebrow: '清晰度控制',
    themeSection: '高对比度配色',
    customBg: '背景色',
    customFg: '文字色',
    swapColors: '反色',
    contrastLabel: '对比度',
    typographySection: '字体与版式',
    fontFamily: '字体风格',
    fontSans: '黑体',
    fontMono: '等宽(带斜杠0)',
    fontSerif: '宋体',
    fontRounded: '圆体',
    fontWeight: '字重',
    weightMedium: '常规',
    weightBold: '粗体',
    weightBlack: '特粗',
    alignLabel: '对齐方式',
    scaleLabel: '缩放倍率',
    resetAuto: '恢复自适应',
    letterSpacingLabel: '字间距',
    lineHeightLabel: '行高',
    paddingLabel: '安全留白',
    marqueeSpeedLabel: '滚动速度',
    marqueePlay: '继续滚动',
    marqueePause: '暂停',
    exportTitle: '保存高清大字图片',
    exportLandscape: '导出横屏 PNG (1920×1080)',
    exportPortrait: '导出竖屏 PNG (1080×1920)',
    savedTitle: '常用大字卡片',
    savedEmpty: '可以把常用电话、Wi-Fi 密码或地址存为常用卡片，需要给别人看时一键调出。',
    clearSaved: '清空常用',
    statChars: '字符数',
    statLines: '行数',
    statFontSize: '当前字号',
    statContrast: '对比度',
    shortcutsHint: '快捷键：F 全屏 · +/- 缩放 · R 倒置180° · I 逐字编号 · Esc 退出全屏',
    doubleClickHint: '双击大字区域可一键全屏',
    tapHudHint: '轻触画面显示/隐藏操作栏 · Esc 退出',
    editInline: '改字',
    doneEdit: '完成',
    cycleTheme: '换配色',
    legendDigit: '数字',
    legendUpper: '大写',
    legendLower: '小写',
    legendSymbol: '符号',
    legendSpace: '空格 (␣)',
    legendCjk: '汉字/文字',
    spotlightHint: '点击任意字符格可单独放大并查看防混淆提示',
    charZeroHint: '数字 0（带斜杠，非字母 O）',
    charUpperOHint: '大写字母 O（非数字 0）',
    charLowerLHint: '小写字母 l（非大写 I 或数字 1）',
    charUpperIHint: '大写字母 I（非小写 l 或数字 1）',
    charOneHint: '数字 1（非字母 l 或 I）',
    paletteNames: {
      obsidian: '黑底白字',
      paper: '白底黑字',
      highvis: '黑底黄字',
      amber: '暖光琥珀',
      neon: '荧光绿牌',
      rose: '玫瑰高亮',
    },
  },
  ja: {
    inputTitle: '拡大する文字を入力',
    inputEyebrow: '即時拡大表示',
    inputPlaceholder: '短い言葉、電話番号、Wi-Fi パスワード、住所などを入力して画面いっぱいに表示...',
    stagePlaceholder: '上に文字を入力すると大きく表示されます',
    fullscreen: '全画面表示',
    exitFullscreen: '終了',
    paste: '貼付',
    clear: 'クリア',
    group4: '4桁区切り',
    speak: '読み上げ',
    stopSpeak: '停止',
    savePhrase: '定番保存',
    savedToast: '保存済',
    presetsLabel: 'サンプル',
    modeLarge: '大文字表示',
    modeInspect: '1文字番号',
    modeMarquee: '横スクロール',
    flip180: '180°反転',
    mirrorX: '左右鏡面',
    pulseMode: '点滅強調',
    wakeLock: '画面スリープ防止',
    wakeLockActive: '点灯維持',
    colorCodeChars: '文字種別カラー',
    wrapAuto: '自動折返し',
    wrapSingle: '1行固定',
    controlsTitle: '配色・タイポグラフィ',
    controlsEyebrow: '視認性コントロール',
    themeSection: '高コントラスト配色',
    customBg: '背景色',
    customFg: '文字色',
    swapColors: '色反転',
    contrastLabel: 'コントラスト',
    typographySection: 'フォント・レイアウト',
    fontFamily: '書体',
    fontSans: 'ゴシック',
    fontMono: '等幅(0̸)',
    fontSerif: '明朝',
    fontRounded: '丸文字',
    fontWeight: '太さ',
    weightMedium: '標準',
    weightBold: '太字',
    weightBlack: '極太',
    alignLabel: '揃え',
    scaleLabel: 'ズーム倍率',
    resetAuto: '自動 100%',
    letterSpacingLabel: '字間',
    lineHeightLabel: '行間',
    paddingLabel: '余白',
    marqueeSpeedLabel: 'スクロール速度',
    marqueePlay: '再生',
    marqueePause: '一時停止',
    exportTitle: '高画質 PNG カード保存',
    exportLandscape: '横長 PNG (1920×1080)',
    exportPortrait: '縦長 PNG (1080×1920)',
    savedTitle: 'よく使うフレーズ',
    savedEmpty: '電話番号や Wi-Fi パスワードを保存しておくと、ワンタップで大きく見せられます。',
    clearSaved: 'すべて削除',
    statChars: '文字数',
    statLines: '行数',
    statFontSize: '現在サイズ',
    statContrast: 'WCAG 比',
    shortcutsHint: 'ショートカット: F 全画面 · +/- 拡大縮小 · R 180°反転 · I 1文字番号 · Esc 終了',
    doubleClickHint: '表示エリアをダブルクリックで全画面',
    tapHudHint: '画面タップで操作バー切替 · Esc で終了',
    editInline: '編集',
    doneEdit: '完了',
    cycleTheme: '配色',
    legendDigit: '数字',
    legendUpper: '大文字',
    legendLower: '小文字',
    legendSymbol: '記号',
    legendSpace: '空白 (␣)',
    legendCjk: '文字',
    spotlightHint: '各文字をタップすると拡大して見分け方を表示します',
    charZeroHint: '数字の 0（アルファベット O ではありません）',
    charUpperOHint: '大文字の O（数字の 0 ではありません）',
    charLowerLHint: '小文字の l（大文字 I や数字 1 ではありません）',
    charUpperIHint: '大文字の I（小文字 l や数字 1 ではありません）',
    charOneHint: '数字の 1（文字 l や I ではありません）',
    paletteNames: {
      obsidian: '黒地×白',
      paper: '白地×黒',
      highvis: '黒地×黄',
      amber: 'アンバー',
      neon: 'LED 緑',
      rose: 'ローズ',
    },
  },
}

function parseHexColor(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace(/^#/, '')
  if (cleaned.length === 3) {
    const r = Number.parseInt(cleaned[0] + cleaned[0], 16)
    const g = Number.parseInt(cleaned[1] + cleaned[1], 16)
    const b = Number.parseInt(cleaned[2] + cleaned[2], 16)
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
    return [r, g, b]
  }
  if (cleaned.length === 6) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16)
    const g = Number.parseInt(cleaned.slice(2, 4), 16)
    const b = Number.parseInt(cleaned.slice(4, 6), 16)
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
    return [r, g, b]
  }
  return null
}

function relativeLuminance(rgb: [number, number, number]): number {
  const toLinear = (channel: number) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2])
}

function computeContrastRatio(bgHex: string, fgHex: string): number {
  const bg = parseHexColor(bgHex)
  const fg = parseHexColor(fgHex)
  if (!bg || !fg) return 1
  const l1 = relativeLuminance(bg)
  const l2 = relativeLuminance(fg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function splitGraphemes(input: string): string[] {
  if (!input) return []
  try {
    const SegmenterCtor = (
      Intl as unknown as {
        Segmenter?: new (
          locale?: string,
          opts?: { granularity: 'grapheme' },
        ) => { segment: (s: string) => Iterable<{ segment: string }> }
      }
    ).Segmenter
    if (SegmenterCtor) {
      const seg = new SegmenterCtor(undefined, { granularity: 'grapheme' })
      return Array.from(seg.segment(input), (item) => item.segment)
    }
  } catch {
    // fallback below
  }
  return Array.from(input)
}

function classifyChar(ch: string): CharKind {
  if (ch === ' ' || ch === '\t' || ch === '\u3000') return 'space'
  if (/^[0-9]$/.test(ch)) return 'digit'
  if (/^[A-Z]$/.test(ch)) return 'upper'
  if (/^[a-z]$/.test(ch)) return 'lower'
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(ch)) return 'cjk'
  if (/^[\p{P}\p{S}]$/u.test(ch)) return 'symbol'
  return 'other'
}

function formatCodePoint(ch: string): string {
  const cp = ch.codePointAt(0)
  if (cp === undefined) return ''
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
}

function tokenizeCharacters(text: string): CharToken[] {
  const graphemes = splitGraphemes(text.replace(/\r\n?/g, '\n'))
  const tokens: CharToken[] = []
  let idx = 0
  for (const ch of graphemes) {
    if (ch === '\r') continue
    if (ch === '\n') {
      tokens.push({
        index: -1,
        char: '\n',
        displayChar: '↵',
        kind: 'space',
        codePoint: 'U+000A',
        isNewline: true,
      })
      continue
    }
    idx += 1
    const kind = classifyChar(ch)
    tokens.push({
      index: idx,
      char: ch,
      displayChar: kind === 'space' ? '␣' : ch,
      kind,
      codePoint: formatCodePoint(ch),
      isNewline: false,
    })
  }
  return tokens
}

function groupByFour(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => {
      const compact = line.replace(/\s+/g, '')
      if (!compact) return ''
      const chars = splitGraphemes(compact)
      const chunks: string[] = []
      for (let i = 0; i < chars.length; i += 4) {
        chunks.push(chars.slice(i, i + 4).join(''))
      }
      return chunks.join(' ')
    })
    .join('\n')
}

function loadSavedPhrases(): SavedPhrase[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is SavedPhrase =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.text === 'string' &&
          typeof item.createdAt === 'number',
      )
      .slice(0, 10)
  } catch {
    return []
  }
}

function persistSavedPhrases(items: SavedPhrase[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(items.slice(0, 10)))
  } catch {
    // ignore storage quota errors
  }
}

function getDisambiguationHint(ch: string, copy: MagnifierCopy): string | null {
  if (ch === '0') return copy.charZeroHint
  if (ch === 'O') return copy.charUpperOHint
  if (ch === 'l') return copy.charLowerLHint
  if (ch === 'I') return copy.charUpperIHint
  if (ch === '1') return copy.charOneHint
  return null
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  nowrap: boolean,
): string[] {
  const rawLines = text.replace(/\r\n?/g, '\n').split('\n')
  if (nowrap) return rawLines
  const out: string[] = []
  for (const rawLine of rawLines) {
    if (!rawLine) {
      out.push('')
      continue
    }
    if (ctx.measureText(rawLine).width <= maxWidth) {
      out.push(rawLine)
      continue
    }
    let current = ''
    const graphemes = splitGraphemes(rawLine)
    for (const ch of graphemes) {
      const candidate = current + ch
      if (current && ctx.measureText(candidate).width > maxWidth) {
        out.push(current)
        current = ch === ' ' ? '' : ch
      } else {
        current = candidate
      }
    }
    if (current) out.push(current)
  }
  return out
}

export function TextMagnifierTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const presets = PRESETS[locale] ?? PRESETS.en

  const [text, setText] = useState<string>(() => DEFAULT_TEXT[locale] ?? DEFAULT_TEXT.en)
  const [hasEdited, setHasEdited] = useState(false)

  useRelayedText('text-magnifier', (relayed) => {
    setText(relayed)
    setHasEdited(true)
  })
  const [stageMode, setStageMode] = useState<StageMode>('large')
  const [paletteId, setPaletteId] = useState<string>('obsidian')
  const [customBg, setCustomBg] = useState<string>('#09090B')
  const [customFg, setCustomFg] = useState<string>('#FFFFFF')
  const [useCustomColors, setUseCustomColors] = useState<boolean>(false)

  const [fontStyle, setFontStyle] = useState<FontStyleId>('sans')
  const [fontWeight, setFontWeight] = useState<FontWeightValue>(700)
  const [align, setAlign] = useState<AlignMode>('center')
  const [wrapMode, setWrapMode] = useState<WrapMode>('auto')
  const [scalePct, setScalePct] = useState<number>(100)
  const [letterSpacingEm, setLetterSpacingEm] = useState<number>(0.02)
  const [lineHeight, setLineHeight] = useState<number>(1.12)
  const [paddingPct, setPaddingPct] = useState<number>(8)

  const [flip180, setFlip180] = useState<boolean>(false)
  const [mirrorX, setMirrorX] = useState<boolean>(false)
  const [pulseAttention, setPulseAttention] = useState<boolean>(false)
  const [keepAwake, setKeepAwake] = useState<boolean>(true)
  const [colorCodeChars, setColorCodeChars] = useState<boolean>(true)

  const [marqueeSpeed, setMarqueeSpeed] = useState<number>(2.5)
  const [marqueePlaying, setMarqueePlaying] = useState<boolean>(true)

  const [selectedTokenIndex, setSelectedTokenIndex] = useState<number | null>(null)
  const [savedPhrases, setSavedPhrases] = useState<SavedPhrase[]>([])
  const [justSaved, setJustSaved] = useState<boolean>(false)
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false)
  const [speechSupported, setSpeechSupported] = useState<boolean>(false)

  const [hudVisible, setHudVisible] = useState<boolean>(true)
  const [inlineEditing, setInlineEditing] = useState<boolean>(false)
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 800,
    height: 360,
  })
  const [autoFontPx, setAutoFontPx] = useState<number>(96)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const probeRef = useRef<HTMLDivElement | null>(null)
  const hudTimerRef = useRef<number | null>(null)
  const marqueeTrackRef = useRef<HTMLDivElement | null>(null)
  const marqueeOffsetRef = useRef<number>(0)
  const marqueeSpeedRef = useRef<number>(marqueeSpeed)
  marqueeSpeedRef.current = marqueeSpeed

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(keepAwake && text.trim().length > 0)

  // Keep default text aligned with locale until user edits
  useEffect(() => {
    if (!hasEdited) {
      setText(DEFAULT_TEXT[locale] ?? DEFAULT_TEXT.en)
    }
  }, [locale, hasEdited])

  // Load saved phrases & detect Web Speech API on mount
  useEffect(() => {
    setSavedPhrases(loadSavedPhrases())
    setSpeechSupported(typeof window !== 'undefined' && 'speechSynthesis' in window)
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel()
        } catch {
          // ignore
        }
      }
    }
  }, [])

  const activePalette = useMemo<StagePalette>(() => {
    const base = STAGE_PALETTES.find((p) => p.id === paletteId) ?? STAGE_PALETTES[0]
    if (!useCustomColors) return base
    const bgRgb = parseHexColor(customBg)
    const isLightBg = bgRgb ? relativeLuminance(bgRgb) > 0.45 : false
    return {
      ...base,
      id: 'custom',
      bg: customBg,
      fg: customFg,
      muted: isLightBg ? 'rgba(9, 9, 11, 0.55)' : 'rgba(255, 255, 255, 0.62)',
      cellBg: isLightBg ? 'rgba(9, 9, 11, 0.05)' : 'rgba(255, 255, 255, 0.07)',
      cellBorder: isLightBg ? 'rgba(9, 9, 11, 0.2)' : 'rgba(255, 255, 255, 0.2)',
      digitColor: isLightBg ? '#0369A1' : '#38BDF8',
      upperColor: isLightBg ? '#B45309' : '#FACC15',
      symbolColor: isLightBg ? '#BE123C' : '#FB7185',
    }
  }, [paletteId, useCustomColors, customBg, customFg])

  const contrastRatio = useMemo(
    () => computeContrastRatio(activePalette.bg, activePalette.fg),
    [activePalette.bg, activePalette.fg],
  )

  const contrastBadge = useMemo(() => {
    if (contrastRatio >= 7) return { grade: 'AAA', tone: 'success' as const }
    if (contrastRatio >= 4.5) return { grade: 'AA', tone: 'accent2' as const }
    return { grade: 'LOW', tone: 'danger' as const }
  }, [contrastRatio])

  const charTokens = useMemo(() => tokenizeCharacters(text), [text])
  const visibleCharCount = useMemo(
    () => charTokens.filter((t) => !t.isNewline).length,
    [charTokens],
  )

  // Clear character spotlight when text changes out of bounds
  useEffect(() => {
    if (selectedTokenIndex !== null && selectedTokenIndex > visibleCharCount) {
      setSelectedTokenIndex(null)
    }
  }, [selectedTokenIndex, visibleCharCount])

  const selectedToken = useMemo(() => {
    if (selectedTokenIndex === null) return null
    return charTokens.find((t) => t.index === selectedTokenIndex) ?? null
  }, [charTokens, selectedTokenIndex])

  // Observe stage container dimensions
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) =>
          Math.abs(prev.width - rect.width) > 1 || Math.abs(prev.height - rect.height) > 1
            ? { width: rect.width, height: rect.height }
            : prev,
        )
      }
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [fullscreen.isFullscreen])

  const stagePadding = useMemo(() => {
    const padX = Math.max(20, Math.round((stageSize.width * paddingPct) / 100))
    const padY = Math.max(20, Math.round((stageSize.height * paddingPct) / 100))
    return { padX, padY }
  }, [stageSize.width, stageSize.height, paddingPct])

  // Binary search auto-fit font size for Large Type mode
  useLayoutEffect(() => {
    if (stageMode !== 'large') return
    const probe = probeRef.current
    if (!probe) return

    const displayText = text.trim().length > 0 ? text : copy.stagePlaceholder
    const { padX, padY } = stagePadding
    const availW = Math.max(120, stageSize.width - padX * 2)
    const availH = Math.max(80, stageSize.height - padY * 2)

    probe.textContent = displayText
    probe.style.fontFamily = FONT_STACKS[fontStyle]
    probe.style.fontWeight = String(fontWeight)
    probe.style.letterSpacing = `${letterSpacingEm}em`
    probe.style.lineHeight = String(lineHeight)
    probe.style.whiteSpace = wrapMode === 'nowrap' ? 'pre' : 'pre-wrap'
    probe.style.wordBreak = wrapMode === 'nowrap' ? 'normal' : 'normal'
    probe.style.overflowWrap = wrapMode === 'nowrap' ? 'normal' : 'break-word'
    probe.style.width = wrapMode === 'nowrap' ? 'auto' : `${availW}px`
    probe.style.maxWidth = wrapMode === 'nowrap' ? 'none' : `${availW}px`

    let lo = 16
    let hi = Math.min(520, Math.round(Math.max(availW, availH) * 1.15))
    let best = lo

    for (let iter = 0; iter < 15 && lo <= hi; iter += 1) {
      const mid = Math.floor((lo + hi) / 2)
      probe.style.fontSize = `${mid}px`
      const fitsW = probe.scrollWidth <= availW + 1.5
      const fitsH = probe.scrollHeight <= availH + 1.5
      if (fitsW && fitsH) {
        best = mid
        lo = mid + 1
      } else {
        hi = mid - 1
      }
    }

    setAutoFontPx(best)
  }, [
    stageMode,
    text,
    copy.stagePlaceholder,
    stageSize.width,
    stageSize.height,
    stagePadding,
    fontStyle,
    fontWeight,
    letterSpacingEm,
    lineHeight,
    wrapMode,
  ])

  const effectiveFontPx = useMemo(() => {
    if (stageMode === 'marquee') {
      const base = Math.round(stageSize.height * 0.42)
      return Math.max(36, Math.min(360, Math.round((base * scalePct) / 100)))
    }
    return Math.max(14, Math.min(560, Math.round((autoFontPx * scalePct) / 100)))
  }, [stageMode, stageSize.height, autoFontPx, scalePct])

  // Reset marquee position only when switching mode or changing text
  useEffect(() => {
    marqueeOffsetRef.current = 0
    const track = marqueeTrackRef.current
    if (track) {
      track.style.transform = 'translate3d(0px, 0, 0)'
    }
  }, [stageMode, text])

  // Smooth rAF marquee scrolling (preserves position on pause & speed changes)
  useEffect(() => {
    if (stageMode !== 'marquee') return
    const track = marqueeTrackRef.current
    if (!track) return

    track.style.transform = `translate3d(${-marqueeOffsetRef.current}px, 0, 0)`
    if (!marqueePlaying) return

    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000)
      lastTs = now
      const halfWidth = track.scrollWidth / 2
      if (halfWidth > 0) {
        const pxPerSec = 70 + marqueeSpeedRef.current * 70
        marqueeOffsetRef.current = (marqueeOffsetRef.current + pxPerSec * dt) % halfWidth
        track.style.transform = `translate3d(${-marqueeOffsetRef.current}px, 0, 0)`
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [stageMode, marqueePlaying])

  // Auto-hide fullscreen HUD after inactivity
  const bumpHud = useCallback(() => {
    setHudVisible(true)
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current)
      hudTimerRef.current = null
    }
    if (fullscreen.isFullscreen && !inlineEditing) {
      hudTimerRef.current = window.setTimeout(() => {
        setHudVisible(false)
      }, 3600)
    }
  }, [fullscreen.isFullscreen, inlineEditing])

  useEffect(() => {
    if (fullscreen.isFullscreen) {
      bumpHud()
    } else {
      setHudVisible(true)
      setInlineEditing(false)
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current)
        hudTimerRef.current = null
      }
    }
  }, [fullscreen.isFullscreen, bumpHud])

  // Keyboard shortcuts when not focused in an input
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (isEditingField || event.metaKey || event.ctrlKey || event.altKey) return

      const key = event.key.toLowerCase()
      if (key === 'f') {
        event.preventDefault()
        fullscreen.toggle()
      } else if (key === 'r') {
        event.preventDefault()
        setFlip180((v) => !v)
      } else if (key === 'i') {
        event.preventDefault()
        setStageMode((m) => (m === 'inspect' ? 'large' : 'inspect'))
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        setScalePct((v) => Math.min(150, v + 10))
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        setScalePct((v) => Math.max(50, v - 10))
      } else if (key === '0') {
        event.preventDefault()
        setScalePct(100)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  const handleSelectPalette = useCallback((p: StagePalette) => {
    setPaletteId(p.id)
    setCustomBg(p.bg)
    setCustomFg(p.fg)
    setUseCustomColors(false)
  }, [])

  const handleCyclePalette = useCallback(() => {
    const idx = STAGE_PALETTES.findIndex((p) => p.id === paletteId)
    const next = STAGE_PALETTES[(idx + 1) % STAGE_PALETTES.length]
    handleSelectPalette(next)
  }, [paletteId, handleSelectPalette])

  const handleSwapColors = useCallback(() => {
    const nextBg = activePalette.fg
    const nextFg = activePalette.bg
    setCustomBg(nextBg)
    setCustomFg(nextFg)
    setUseCustomColors(true)
  }, [activePalette.bg, activePalette.fg])

  const handlePaste = useCallback(async () => {
    try {
      const clip = await navigator.clipboard.readText()
      if (clip) {
        setHasEdited(true)
        setText(clip)
      }
    } catch {
      // clipboard permission unavailable
    }
  }, [])

  const handleSpeak = useCallback(() => {
    if (!speechSupported) return
    const synth = window.speechSynthesis
    if (isSpeaking) {
      synth.cancel()
      setIsSpeaking(false)
      return
    }
    if (!text.trim()) return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text.trim())
    const hasCjk = /[\u4e00-\u9fff]/.test(text)
    const hasKana = /[\u3040-\u30ff]/.test(text)
    utterance.lang = hasKana ? 'ja-JP' : hasCjk ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : locale === 'zh-CN' ? 'zh-CN' : 'en-US'
    utterance.rate = 0.92
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)
    setIsSpeaking(true)
    synth.speak(utterance)
  }, [speechSupported, text, isSpeaking, locale])

  const handleSavePhrase = useCallback(() => {
    const trimmed = text.trim()
    if (!trimmed) return
    setSavedPhrases((prev) => {
      const filtered = prev.filter((item) => item.text !== trimmed)
      const next: SavedPhrase[] = [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: trimmed, createdAt: Date.now() },
        ...filtered,
      ].slice(0, 10)
      persistSavedPhrases(next)
      return next
    })
    setJustSaved(true)
    window.setTimeout(() => setJustSaved(false), 1400)
  }, [text])

  const handleRemovePhrase = useCallback((id: string) => {
    setSavedPhrases((prev) => {
      const next = prev.filter((item) => item.id !== id)
      persistSavedPhrases(next)
      return next
    })
  }, [])

  const handleClearSaved = useCallback(() => {
    setSavedPhrases([])
    persistSavedPhrases([])
  }, [])

  const handleExportPng = useCallback(
    (width: number, height: number) => {
      const content = text.trim() || copy.stagePlaceholder
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.fillStyle = activePalette.bg
      ctx.fillRect(0, 0, width, height)

      ctx.save()
      ctx.translate(width / 2, height / 2)
      if (flip180) ctx.rotate(Math.PI)
      if (mirrorX) ctx.scale(-1, 1)

      const padX = Math.round((width * paddingPct) / 100)
      const padY = Math.round((height * paddingPct) / 100)
      const maxW = width - padX * 2
      const maxH = height - padY * 2
      const fontFamily = FONT_STACKS[fontStyle]

      let lo = 24
      let hi = Math.min(480, Math.round(maxH * 0.9))
      let bestSize = lo

      for (let i = 0; i < 15 && lo <= hi; i += 1) {
        const mid = Math.floor((lo + hi) / 2)
        ctx.font = `${fontWeight} ${mid}px ${fontFamily}`
        const lines = wrapCanvasLines(ctx, content, maxW, wrapMode === 'nowrap')
        const widest = lines.reduce((acc, ln) => Math.max(acc, ctx.measureText(ln).width), 0)
        const totalH = lines.length * mid * lineHeight
        if (widest <= maxW && totalH <= maxH) {
          bestSize = mid
          lo = mid + 1
        } else {
          hi = mid - 1
        }
      }

      const finalSize = Math.max(20, Math.round((bestSize * scalePct) / 100))
      ctx.font = `${fontWeight} ${finalSize}px ${fontFamily}`
      const lines = wrapCanvasLines(ctx, content, maxW, wrapMode === 'nowrap')
      const linePx = finalSize * lineHeight
      const totalH = lines.length * linePx
      const startY = -totalH / 2 + linePx / 2

      ctx.fillStyle = activePalette.fg
      ctx.textBaseline = 'middle'
      ctx.textAlign = align
      const anchorX = align === 'left' ? -maxW / 2 : align === 'right' ? maxW / 2 : 0

      lines.forEach((ln, idx) => {
        ctx.fillText(ln, anchorX, startY + idx * linePx, maxW)
      })
      ctx.restore()

      downloadDataUrl(
        canvas.toDataURL('image/png'),
        `panetool-large-text-${width}x${height}.png`,
        { brand: true },
      )
    },
    [
      text,
      copy.stagePlaceholder,
      activePalette.bg,
      activePalette.fg,
      flip180,
      mirrorX,
      paddingPct,
      fontStyle,
      fontWeight,
      wrapMode,
      lineHeight,
      scalePct,
      align,
    ],
  )

  const stageTransform = useMemo(() => {
    const parts: string[] = []
    if (flip180) parts.push('rotate(180deg)')
    if (mirrorX) parts.push('scaleX(-1)')
    return parts.length > 0 ? parts.join(' ') : undefined
  }, [flip180, mirrorX])

  const getTokenColor = useCallback(
    (kind: CharKind): string => {
      if (!colorCodeChars) return activePalette.fg
      switch (kind) {
        case 'digit':
          return activePalette.digitColor
        case 'upper':
          return activePalette.upperColor
        case 'symbol':
          return activePalette.symbolColor
        case 'space':
          return activePalette.muted
        default:
          return activePalette.fg
      }
    },
    [colorCodeChars, activePalette],
  )

  const inspectCellFontPx = useMemo(() => {
    const count = Math.max(1, visibleCharCount)
    const base =
      count <= 4
        ? Math.min(130, stageSize.width / (count + 1.4))
        : count <= 10
          ? Math.min(88, stageSize.width / Math.min(count, 8))
          : count <= 20
            ? 56
            : 40
    return Math.max(24, Math.min(160, Math.round((base * scalePct) / 100)))
  }, [visibleCharCount, stageSize.width, scalePct])

  const marqueeText = (text.trim() || copy.stagePlaceholder).replace(/\s*[\r\n]+\s*/g, '   ·   ')

  const isEmpty = text.trim().length === 0

  return (
    <div className="space-y-3">
      {/* Unified Desktop Viewport-Stage Panel (Top Control Bar + Inline Input + Auto-Expanding Giant Canvas) */}
      <ToolPanel className="flex flex-col gap-3 lg:min-h-[calc(100svh-12.5rem)]">
        {/* Compact Single-Row Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Stage Mode Switcher */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  { id: 'large', label: copy.modeLarge, icon: Maximize2 },
                  { id: 'inspect', label: copy.modeInspect, icon: Grid2X2 },
                  { id: 'marquee', label: copy.modeMarquee, icon: MoveHorizontal },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={stageMode === id}
                  onClick={() => setStageMode(id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                    stageMode === id
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* 1-Click High-Contrast Theme Swatch Dots */}
            <div className="hidden items-center gap-1 sm:flex">
              {STAGE_PALETTES.map((p) => {
                const active = !useCustomColors && paletteId === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    title={copy.paletteNames[p.id] ?? p.id}
                    aria-label={copy.paletteNames[p.id] ?? p.id}
                    onClick={() => handleSelectPalette(p)}
                    style={{ backgroundColor: p.bg, color: p.fg }}
                    className={cn(
                      'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border text-[0.75rem] font-black transition-transform hover:scale-110',
                      active
                        ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)] ring-offset-1 ring-offset-[var(--pt-surface)]'
                        : 'border-[var(--pt-border-strong)]/60',
                    )}
                  >
                    A
                  </button>
                )
              })}
            </div>

            <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] xl:inline">
              {visibleCharCount} ·{' '}
              {stageMode === 'inspect' ? inspectCellFontPx : effectiveFontPx}px ·{' '}
              {contrastRatio.toFixed(1)}:1 {contrastBadge.grade}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {wakeLock.active && (
              <ToolBadge tone="success">
                <Eye className="h-3 w-3" />
                {copy.wakeLockActive}
              </ToolBadge>
            )}
            <ToolButton
              variant={flip180 ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setFlip180((v) => !v)}
              title={`${copy.flip180} (R)`}
              aria-label={copy.flip180}
            >
              <RotateCw className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              variant={mirrorX ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setMirrorX((v) => !v)}
              title={copy.mirrorX}
              aria-label={copy.mirrorX}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              variant={pulseAttention ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setPulseAttention((v) => !v)}
              title={copy.pulseMode}
              aria-label={copy.pulseMode}
            >
              <Sun className="h-3.5 w-3.5" />
            </ToolButton>
            {speechSupported && (
              <ToolButton
                variant={isSpeaking ? 'secondary' : 'ghost'}
                size="sm"
                onClick={handleSpeak}
                disabled={isEmpty && !isSpeaking}
                title={isSpeaking ? copy.stopSpeak : copy.speak}
                aria-label={isSpeaking ? copy.stopSpeak : copy.speak}
              >
                {isSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </ToolButton>
            )}
            <ToolButton
              variant="primary"
              size="sm"
              onClick={fullscreen.toggle}
              title="F"
            >
              {fullscreen.isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span>{fullscreen.isFullscreen ? copy.exitFullscreen : copy.fullscreen}</span>
            </ToolButton>
          </div>
        </div>

        {/* Compact Inline Text Input + Scenario Presets */}
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <ToolTextarea
              rows={1}
              value={text}
              onChange={(e) => {
                setHasEdited(true)
                setText(e.target.value)
              }}
              placeholder={copy.inputPlaceholder}
              className="min-h-[40px] flex-1 text-sm font-medium leading-snug sm:text-base"
              aria-label={copy.inputTitle}
            />
            <div className="flex shrink-0 flex-wrap items-center gap-1">
              <ToolButton variant="ghost" size="sm" onClick={handlePaste} title={copy.paste}>
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span className="sm:hidden">{copy.paste}</span>
              </ToolButton>
              <CopyButton value={text} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setHasEdited(true)
                  setText((prev) => groupByFour(prev))
                }}
                disabled={isEmpty}
                title={copy.group4}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{copy.group4}</span>
              </ToolButton>
              <ToolButton
                variant={justSaved ? 'secondary' : 'ghost'}
                size="sm"
                onClick={handleSavePhrase}
                disabled={isEmpty}
                title={copy.savePhrase}
              >
                <Bookmark className="h-3.5 w-3.5" />
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (speechSupported && isSpeaking) {
                    try {
                      window.speechSynthesis.cancel()
                    } catch {
                      // ignore
                    }
                    setIsSpeaking(false)
                  }
                  setHasEdited(true)
                  setText('')
                  setSelectedTokenIndex(null)
                }}
                disabled={text.length === 0}
                title={copy.clear}
                aria-label={copy.clear}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-0.5 text-xs">{copy.presetsLabel}</span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setHasEdited(true)
                  setText(preset.text)
                  if (preset.mode) setStageMode(preset.mode)
                  if (preset.fontStyle) setFontStyle(preset.fontStyle)
                  if (preset.paletteId) {
                    const pal = STAGE_PALETTES.find((p) => p.id === preset.paletteId)
                    if (pal) handleSelectPalette(pal)
                  }
                  setSelectedTokenIndex(null)
                }}
                className="cursor-pointer rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 text-xs font-medium text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Hero Fullscreen-Capable Large Display Stage (auto-stretches to fill remaining viewport height on desktop) */}
        <div
          ref={stageRef}
          onMouseMove={fullscreen.isFullscreen ? bumpHud : undefined}
          onClick={() => {
            if (fullscreen.isFullscreen && !inlineEditing) {
              setHudVisible((v) => !v)
            }
          }}
          onDoubleClick={() => {
            if (!fullscreen.isFullscreen) {
              void fullscreen.enter()
            }
          }}
          style={{
            backgroundColor: activePalette.bg,
            color: activePalette.fg,
          }}
          className={cn(
            'relative flex select-text flex-col items-center justify-center overflow-hidden transition-colors duration-200',
            fullscreen.isPseudoFullscreen
              ? 'fixed inset-0 z-[9999] h-dvh w-screen rounded-none border-0'
              : fullscreen.isNativeFullscreen
                ? 'h-full w-full rounded-none border-0'
                : 'min-h-[280px] w-full flex-1 rounded-2xl border border-[var(--pt-border)] shadow-sm sm:min-h-[360px]',
            pulseAttention && 'ring-4 ring-inset ring-current/40',
          )}
        >
        {/* Hidden measurement probe for accurate auto-fit font sizing */}
        <div
          ref={probeRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            visibility: 'hidden',
            pointerEvents: 'none',
            top: 0,
            left: 0,
            zIndex: -1,
            fontVariantNumeric: fontStyle === 'mono' ? 'slashed-zero tabular-nums' : 'tabular-nums',
          }}
        />

        {/* Subtle pulse frame overlay */}
        {pulseAttention && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 animate-pulse rounded-xl border-4 opacity-50"
            style={{ borderColor: activePalette.fg }}
          />
        )}

        {/* Mode 1: Auto-Fitted Large Type */}
        {stageMode === 'large' && (
          <div
            style={{
              padding: `${stagePadding.padY}px ${stagePadding.padX}px`,
              transform: stageTransform,
              fontFamily: FONT_STACKS[fontStyle],
              fontWeight,
              fontSize: `${effectiveFontPx}px`,
              lineHeight,
              letterSpacing: `${letterSpacingEm}em`,
              textAlign: align,
              whiteSpace: wrapMode === 'nowrap' ? 'pre' : 'pre-wrap',
              overflowWrap: wrapMode === 'nowrap' ? 'normal' : 'break-word',
              fontVariantNumeric:
                fontStyle === 'mono' ? 'slashed-zero tabular-nums' : 'tabular-nums',
              color: isEmpty ? activePalette.muted : activePalette.fg,
            }}
            className={cn(
              'flex h-full w-full items-center transition-[transform] duration-200',
              align === 'left'
                ? 'justify-start'
                : align === 'right'
                  ? 'justify-end'
                  : 'justify-center',
            )}
          >
            <div className={wrapMode === 'nowrap' ? 'max-w-full' : 'w-full'}>
              {isEmpty ? copy.stagePlaceholder : text}
            </div>
          </div>
        )}

        {/* Mode 2: Character Disambiguation & Index Grid */}
        {stageMode === 'inspect' && (
          <div
            style={{
              padding: `${Math.max(16, Math.round(stagePadding.padY * 0.75))}px ${Math.max(16, Math.round(stagePadding.padX * 0.75))}px`,
              transform: stageTransform,
            }}
            className="flex h-full w-full flex-col items-center justify-center gap-4 overflow-y-auto"
          >
            {isEmpty ? (
              <div
                style={{ color: activePalette.muted, fontFamily: FONT_STACKS[fontStyle] }}
                className="text-2xl font-semibold"
              >
                {copy.stagePlaceholder}
              </div>
            ) : (
              <>
                <div
                  className={cn(
                    'flex max-w-full flex-wrap items-center gap-2 sm:gap-2.5',
                    align === 'left'
                      ? 'justify-start'
                      : align === 'right'
                        ? 'justify-end'
                        : 'justify-center',
                  )}
                >
                  {charTokens.map((tok, i) => {
                    if (tok.isNewline) {
                      return <div key={`nl-${i}`} className="h-0 basis-full" />
                    }
                    const isSelected = selectedTokenIndex === tok.index
                    return (
                      <button
                        key={`ch-${tok.index}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedTokenIndex((cur) =>
                            cur === tok.index ? null : tok.index,
                          )
                        }}
                        style={{
                          backgroundColor: activePalette.cellBg,
                          borderColor: isSelected
                            ? activePalette.fg
                            : activePalette.cellBorder,
                          minWidth: `${Math.round(inspectCellFontPx * 1.18)}px`,
                        }}
                        className={cn(
                          'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 px-2.5 py-2 transition-transform hover:scale-105',
                          isSelected && 'scale-105 shadow-lg',
                        )}
                      >
                        <span
                          style={{
                            fontFamily: FONT_STACKS.mono,
                            fontWeight,
                            fontSize: `${inspectCellFontPx}px`,
                            lineHeight: 1.05,
                            color: getTokenColor(tok.kind),
                            fontVariantNumeric: 'slashed-zero tabular-nums',
                          }}
                        >
                          {tok.displayChar}
                        </span>
                        <span
                          style={{ color: activePalette.muted }}
                          className="pt-mono mt-1 text-xs font-semibold sm:text-sm"
                        >
                          {tok.index}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Single-Character Spotlight or Color Legend */}
                {selectedToken ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      backgroundColor: activePalette.cellBg,
                      borderColor: activePalette.cellBorder,
                    }}
                    className="flex flex-wrap items-center justify-center gap-3 rounded-xl border px-4 py-2.5 text-sm"
                  >
                    <span
                      style={{
                        fontFamily: FONT_STACKS.mono,
                        color: getTokenColor(selectedToken.kind),
                        fontVariantNumeric: 'slashed-zero',
                      }}
                      className="text-4xl font-black leading-none"
                    >
                      {selectedToken.displayChar}
                    </span>
                    <div className="flex flex-col text-left">
                      <span className="pt-mono text-xs font-bold">
                        #{selectedToken.index} · {selectedToken.codePoint}
                      </span>
                      <span
                        style={{ color: activePalette.muted }}
                        className="text-xs font-medium"
                      >
                        {getDisambiguationHint(selectedToken.char, copy) ??
                          (selectedToken.kind === 'digit'
                            ? copy.legendDigit
                            : selectedToken.kind === 'upper'
                              ? copy.legendUpper
                              : selectedToken.kind === 'lower'
                                ? copy.legendLower
                                : selectedToken.kind === 'symbol'
                                  ? copy.legendSymbol
                                  : selectedToken.kind === 'space'
                                    ? copy.legendSpace
                                    : copy.legendCjk)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTokenIndex(null)}
                      style={{ color: activePalette.muted }}
                      className="cursor-pointer rounded-full p-1 hover:opacity-80"
                      aria-label="Close spotlight"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div
                    style={{ color: activePalette.muted }}
                    className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs"
                  >
                    {colorCodeChars && (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: activePalette.digitColor }}
                          />
                          {copy.legendDigit}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: activePalette.upperColor }}
                          />
                          {copy.legendUpper}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: activePalette.fg }}
                          />
                          {copy.legendLower}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: activePalette.symbolColor }}
                          />
                          {copy.legendSymbol}
                        </span>
                      </>
                    )}
                    <span className="opacity-80">· {copy.spotlightHint}</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Mode 3: Handheld Scrolling Marquee Banner */}
        {stageMode === 'marquee' && (
          <div
            style={{ transform: stageTransform }}
            className="flex h-full w-full items-center overflow-hidden"
          >
            <div
              ref={marqueeTrackRef}
              style={{
                fontFamily: FONT_STACKS[fontStyle],
                fontWeight,
                fontSize: `${effectiveFontPx}px`,
                letterSpacing: `${letterSpacingEm}em`,
                lineHeight: 1.1,
                color: isEmpty ? activePalette.muted : activePalette.fg,
                willChange: 'transform',
              }}
              className="flex shrink-0 items-center whitespace-nowrap"
            >
              <span className="px-16">{marqueeText}</span>
              <span className="px-16" aria-hidden="true">
                {marqueeText}
              </span>
            </div>
          </div>
        )}

        {/* Non-fullscreen subtle corner hint + fullscreen button */}
        {!fullscreen.isFullscreen && (
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between text-xs">
            <span style={{ color: activePalette.muted }} className="opacity-70">
              {copy.doubleClickHint}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                void fullscreen.enter()
              }}
              style={{
                backgroundColor: activePalette.cellBg,
                borderColor: activePalette.cellBorder,
                color: activePalette.fg,
              }}
              className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur-sm transition-opacity hover:opacity-90"
            >
              <Maximize2 className="h-3 w-3" />
              <span>{copy.fullscreen}</span>
            </button>
          </div>
        )}

        {/* Fullscreen Inline Quick-Edit Overlay */}
        {fullscreen.isFullscreen && inlineEditing && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-4 top-4 z-20 mx-auto max-w-xl rounded-2xl border border-white/20 bg-black/80 p-3 text-white shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start gap-2">
              <textarea
                autoFocus
                rows={2}
                value={text}
                onChange={(e) => {
                  setHasEdited(true)
                  setText(e.target.value)
                }}
                placeholder={copy.inputPlaceholder}
                className="w-full resize-none rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-base text-white placeholder:text-white/50 focus:border-white/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setInlineEditing(false)}
                className="shrink-0 cursor-pointer rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-black hover:bg-white/90"
              >
                {copy.doneEdit}
              </button>
            </div>
          </div>
        )}

        {/* Fullscreen Floating Auto-Hide HUD */}
        {fullscreen.isFullscreen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'absolute inset-x-4 bottom-5 z-20 mx-auto flex w-fit max-w-[95vw] flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur-md transition-opacity duration-200',
              hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <button
              type="button"
              onClick={() => setInlineEditing((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 font-semibold hover:bg-white/20"
            >
              <Type className="h-3.5 w-3.5" />
              <span>{copy.editInline}</span>
            </button>

            <div className="flex items-center gap-1 rounded-full bg-white/10 px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => setScalePct((v) => Math.max(50, v - 10))}
                className="cursor-pointer rounded-full p-1 hover:bg-white/15"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setScalePct(100)}
                className="pt-mono cursor-pointer px-1 text-xs font-bold hover:underline"
              >
                {scalePct}%
              </button>
              <button
                type="button"
                onClick={() => setScalePct((v) => Math.min(150, v + 10))}
                className="cursor-pointer rounded-full p-1 hover:bg-white/15"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setStageMode((m) =>
                  m === 'large' ? 'inspect' : m === 'inspect' ? 'marquee' : 'large',
                )
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 font-semibold hover:bg-white/20"
            >
              <Grid2X2 className="h-3.5 w-3.5" />
              <span>
                {stageMode === 'large'
                  ? copy.modeLarge
                  : stageMode === 'inspect'
                    ? copy.modeInspect
                    : copy.modeMarquee}
              </span>
            </button>

            {stageMode === 'marquee' && (
              <button
                type="button"
                onClick={() => setMarqueePlaying((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 font-semibold hover:bg-white/20"
              >
                {marqueePlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setFlip180((v) => !v)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 font-semibold',
                flip180 ? 'bg-white text-black' : 'bg-white/10 hover:bg-white/20',
              )}
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>180°</span>
            </button>

            <button
              type="button"
              onClick={handleCyclePalette}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 font-semibold hover:bg-white/20"
            >
              <Palette className="h-3.5 w-3.5" />
              <span>{copy.cycleTheme}</span>
            </button>

            <button
              type="button"
              onClick={() => void fullscreen.exit()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-3 py-1.5 font-bold text-black hover:bg-white/90"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>{copy.exitFullscreen}</span>
            </button>
          </div>
        )}
      </div>
      </ToolPanel>

      {/* Shortcut Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutsHint}
      </p>

      {/* Controls Deck: Colors + Typography (naturally below the first-screen fold) */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* High-Contrast Themes & Custom Colors */}
        <ToolPanel
          title={copy.themeSection}
          eyebrow={copy.controlsEyebrow}
          actions={
            <ToolBadge tone={contrastBadge.tone}>
              {contrastRatio.toFixed(1)}:1 · {contrastBadge.grade}
            </ToolBadge>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STAGE_PALETTES.map((p) => {
                const active = !useCustomColors && paletteId === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPalette(p)}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] ring-1 ring-[var(--pt-accent)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]',
                    )}
                  >
                    <span
                      style={{ backgroundColor: p.bg, color: p.fg }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 text-sm font-black shadow-inner"
                    >
                      Aa
                    </span>
                    <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                      {copy.paletteNames[p.id] ?? p.id}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--pt-ink)]">
                <input
                  type="color"
                  value={activePalette.bg}
                  onChange={(e) => {
                    setCustomBg(e.target.value)
                    setCustomFg(activePalette.fg)
                    setUseCustomColors(true)
                  }}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent p-0.5"
                />
                <span>{copy.customBg}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--pt-ink)]">
                <input
                  type="color"
                  value={activePalette.fg}
                  onChange={(e) => {
                    setCustomBg(activePalette.bg)
                    setCustomFg(e.target.value)
                    setUseCustomColors(true)
                  }}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent p-0.5"
                />
                <span>{copy.customFg}</span>
              </label>

              <ToolButton variant="ghost" size="sm" onClick={handleSwapColors}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.swapColors}</span>
              </ToolButton>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle
                checked={keepAwake}
                onChange={setKeepAwake}
                label={copy.wakeLock}
              />
              {stageMode === 'inspect' && (
                <ToolToggle
                  checked={colorCodeChars}
                  onChange={setColorCodeChars}
                  label={copy.colorCodeChars}
                />
              )}
            </div>

            {/* Export PNG Card */}
            <div className="border-t border-[var(--pt-border-subtle)] pt-3">
              <div className="pt-label mb-2">{copy.exportTitle}</div>
              <div className="flex flex-wrap gap-2">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => handleExportPng(1920, 1080)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportLandscape}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleExportPng(1080, 1920)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportPortrait}</span>
                </ToolButton>
              </div>
            </div>
          </div>
        </ToolPanel>

        {/* Typography & Layout Controls */}
        <ToolPanel title={copy.typographySection} eyebrow={copy.controlsTitle}>
          <div className="space-y-4">
            {/* Font Family */}
            <ToolField label={copy.fontFamily}>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(
                  [
                    { id: 'sans', label: copy.fontSans },
                    { id: 'mono', label: copy.fontMono },
                    { id: 'serif', label: copy.fontSerif },
                    { id: 'rounded', label: copy.fontRounded },
                  ] as const
                ).map((item) => (
                  <ToolButton
                    key={item.id}
                    variant={fontStyle === item.id ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setFontStyle(item.id)}
                  >
                    {item.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            {/* Weight + Alignment + Wrap */}
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.fontWeight}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { val: 500, label: copy.weightMedium },
                      { val: 700, label: copy.weightBold },
                      { val: 900, label: copy.weightBlack },
                    ] as const
                  ).map((item) => (
                    <ToolButton
                      key={item.val}
                      variant={fontWeight === item.val ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setFontWeight(item.val)}
                    >
                      {item.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.alignLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { val: 'left', icon: AlignLeft },
                      { val: 'center', icon: AlignCenter },
                      { val: 'right', icon: AlignRight },
                    ] as const
                  ).map(({ val, icon: Icon }) => (
                    <ToolButton
                      key={val}
                      variant={align === val ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setAlign(val)}
                      aria-label={val}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>

            {stageMode === 'large' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={wrapMode === 'auto' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setWrapMode('auto')}
                >
                  {copy.wrapAuto}
                </ToolButton>
                <ToolButton
                  variant={wrapMode === 'nowrap' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setWrapMode('nowrap')}
                >
                  {copy.wrapSingle}
                </ToolButton>
              </div>
            )}

            {/* Zoom Scale Slider */}
            <ToolField
              label={copy.scaleLabel}
              hint={`${scalePct}%`}
              actions={
                scalePct !== 100 ? (
                  <button
                    type="button"
                    onClick={() => setScalePct(100)}
                    className="cursor-pointer text-xs font-semibold text-[var(--pt-accent)] hover:underline"
                  >
                    {copy.resetAuto}
                  </button>
                ) : null
              }
            >
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={scalePct}
                onChange={(e) => setScalePct(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            {/* Spacing, Line Height, Margin or Marquee Speed */}
            {stageMode === 'marquee' ? (
              <ToolField
                label={copy.marqueeSpeedLabel}
                hint={`${marqueeSpeed.toFixed(1)}×`}
                actions={
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setMarqueePlaying((v) => !v)}
                  >
                    {marqueePlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{marqueePlaying ? copy.marqueePause : copy.marqueePlay}</span>
                  </ToolButton>
                }
              >
                <input
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={marqueeSpeed}
                  onChange={(e) => setMarqueeSpeed(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <ToolField
                  label={copy.letterSpacingLabel}
                  hint={`${letterSpacingEm.toFixed(2)}em`}
                >
                  <input
                    type="range"
                    min={-0.04}
                    max={0.25}
                    step={0.01}
                    value={letterSpacingEm}
                    onChange={(e) => setLetterSpacingEm(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.lineHeightLabel} hint={`${lineHeight.toFixed(2)}×`}>
                  <input
                    type="range"
                    min={0.95}
                    max={1.6}
                    step={0.05}
                    value={lineHeight}
                    onChange={(e) => setLineHeight(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.paddingLabel} hint={`${paddingPct}%`}>
                  <input
                    type="range"
                    min={3}
                    max={18}
                    step={1}
                    value={paddingPct}
                    onChange={(e) => setPaddingPct(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              </div>
            )}
          </div>
        </ToolPanel>
      </div>

      {/* Pinned / Local Quick Phrases (shown once at least one phrase is saved) */}
      {savedPhrases.length > 0 && (
        <ToolPanel
          title={copy.savedTitle}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={handleClearSaved}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clearSaved}</span>
            </ToolButton>
          }
        >
          <div className="flex flex-wrap gap-2">
            {savedPhrases.map((item) => (
              <div
                key={item.id}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pl-3 pr-1.5 py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setHasEdited(true)
                    setText(item.text)
                    setSelectedTokenIndex(null)
                  }}
                  className="max-w-[240px] cursor-pointer truncate font-medium text-[var(--pt-ink)] hover:text-[var(--pt-accent)]"
                >
                  {item.text.replace(/\n+/g, ' · ')}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemovePhrase(item.id)}
                  className="cursor-pointer rounded-full p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                  aria-label="Remove phrase"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
