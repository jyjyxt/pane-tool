import type { LocaleId } from '#/i18n/types'

export type LabMode = 'dual' | 'doodle' | 'xray' | 'padding' | 'riddle'
export type XrayTool = 'logo' | 'brush'
export type PaddingPaintMode = 'dark' | 'light'

interface TextColorPreset {
  id: string
  hex: string
  label: string
}

interface DualPresetItem {
  id: string
  label: string
  left: string
  right: string
}

interface RiddlePresetItem {
  id: string
  label: string
  riddle: string
  answer: string
}

const LAB_STYLE_ALIASES: Record<string, LabMode> = {
  doodle: 'doodle',
  draw: 'doodle',
  handdrawn: 'doodle',
  '1': 'doodle',
  dual: 'dual',
  split: 'dual',
  'dual-scan': 'dual',
  '2': 'dual',
  xray: 'xray',
  'x-ray': 'xray',
  ecc: 'xray',
  rs: 'xray',
  '3': 'xray',
  padding: 'padding',
  pixel: 'padding',
  art: 'padding',
  'padding-art': 'padding',
  '4': 'padding',
  riddle: 'riddle',
  quiz: 'riddle',
  puzzle: 'riddle',
  '5': 'riddle',
}

export function isLightHex(hex: string): boolean {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim())
  if (!m) return false
  const n = Number.parseInt(m[1], 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.299 * r + 0.587 * g + 0.114 * b > 160
}

export function randomSeed(): number {
  return 10000 + Math.floor(Math.random() * 89999)
}

export function parseLabStyleFromSearch(search: string): LabMode | null {
  if (!search) return null
  try {
    const params = new URLSearchParams(search)
    const raw = (params.get('s') ?? params.get('style') ?? '').trim().toLowerCase()
    if (raw && Object.hasOwn(LAB_STYLE_ALIASES, raw)) {
      return LAB_STYLE_ALIASES[raw]
    }
  } catch {
    // ignore malformed query string
  }
  return null
}

export function syncLabStyleToUrl(nextMode: LabMode) {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.get('s') === nextMode && !url.searchParams.has('style')) return
    url.searchParams.delete('style')
    url.searchParams.set('s', nextMode)
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    )
  } catch {
    // ignore history API restrictions
  }
}

export interface CursedCopy {
  modeDual: string
  modeDoodle: string
  modeXray: string
  modePadding: string
  modeRiddle: string
  exhibitDual: string
  exhibitDoodle: (seed: number) => string
  exhibitXray: string
  exhibitPadding: string
  exhibitRiddle: (seed: number) => string
  filmMode: string
  exitFilmMode: string

  // Common
  payloadPlaceholder: string
  ecLevelLabel: string
  fgLabel: string
  bgLabel: string
  copyPng: string
  copied: string
  downloadPng: string
  downloadSvg: string
  downloadVideo: string
  videoUnsupported: string
  replayDraw: string
  tuneBtn: string
  regularQrLink: string
  encodingError: string
  doodleTooLongError: string
  doodleCrowdedError: string
  verifying: string
  scanVerified: string
  scanFailed: string

  // Dual mode
  dualPresets: readonly DualPresetItem[]
  dualPlaceholderA: string
  dualPlaceholderB: string
  swapPayloads: string
  axisVertical: string
  axisHorizontal: string
  splitRatioLabel: (pct: number) => string
  tiltLeft: string
  tiltDual: string
  tiltRight: string
  dualSharedMeta: (pct: number, mask: number) => string
  dualHoverHint: string
  dualFilmTip: string
  sideALabel: string
  sideBLabel: string

  // Doodle mode
  randomizeDoodle: (seed: number) => string
  doodlePureChip: string
  doodleSampleChips: readonly string[]
  seedLabel: string
  overlayTextPlaceholder: string
  doodleHint: string
  doodleGenerating: string
  textColorLabel: string
  textColorMatchInk: string
  textColorCustom: string
  textColorPresets: readonly TextColorPreset[]

  // X-Ray mode
  surgicalKillBtn: (px: number) => string
  safeSpreadBtn: (px: number) => string
  autoSafeLogoBtn: string
  xrayResetBtn: string
  xrayToolLogo: string
  xrayToolBrush: string
  xrayToggleShort: string
  xrayExportIncludeOverlay: string
  logoSizeLabel: (cells: number) => string
  uploadLogoBtn: string
  clearLogoBtn: string
  xrayAreaSummary: (px: number, pct: string) => string
  xrayFinderWarn: string
  xrayHoverHint: string
  cellReserved: string
  cellPadding: string
  cellEc: string
  cellData: string

  // Padding mode
  padPresetHeart: string
  padPresetInvader: string
  padPresetSmile: string
  padPresetChecker: string
  padClear: string
  padPaintDark: string
  padPaintLight: string
  padVersionLabel: string
  padStatsPill: (cells: number) => string
  padZeroEccBadge: string
  padRecalcPulse: (count: number) => string
  padDrawHint: string
  padLowSpaceWarn: string

  // Riddle mode
  riddlePresets: readonly RiddlePresetItem[]
  riddleQuestionPlaceholder: string
  riddleAnswerPlaceholder: string
  riddleNextBtn: string
  riddleShuffleStyleBtn: (seed: number) => string
  riddleHint: string
  riddleGenerating: string
  riddleTooLongError: string
  riddleCrowdedError: string
  riddleHideAnswer: string
  riddleShowAnswer: string
  riddlePeekBtn: string
  riddleHidePeekBtn: string
  riddleSpoilerTag: string
}

export const CURSED_COPY: Record<LocaleId, CursedCopy> = {
  en: {
    modeDual: 'Dual-Scan',
    modeDoodle: 'Random Doodle',
    modeXray: 'ECC X-Ray',
    modePadding: 'Padding Art',
    modeRiddle: 'Riddle QR',
    exhibitDoodle: (seed) => `NO.01 · DOODLE #${seed}`,
    exhibitDual: 'NO.02 · DUAL-SCAN SPLIT',
    exhibitXray: 'NO.03 · RS BLOCK X-RAY',
    exhibitPadding: 'NO.04 · ZERO-ECC PADDING',
    exhibitRiddle: (seed) => `NO.05 · RIDDLE #${seed}`,
    filmMode: 'Film Mode',
    exitFilmMode: 'Exit Film Mode',

    payloadPlaceholder: 'https://panetool.com',
    ecLevelLabel: 'Error Correction',
    fgLabel: 'Ink',
    bgLabel: 'Paper',
    copyPng: 'Copy',
    copied: 'Copied',
    downloadPng: 'PNG',
    downloadSvg: 'SVG',
    downloadVideo: 'Video',
    videoUnsupported: 'Video export is not supported in this browser.',
    replayDraw: 'Replay',
    tuneBtn: 'Tune',
    regularQrLink: 'QR Studio →',
    encodingError: 'Payload too long for this QR version. Shorten text or lower EC level.',
    doodleTooLongError: 'Link or text is too long for Doodle QR (max ~136 bytes). Try a shorter URL.',
    doodleCrowdedError: 'Too many words to fit cleanly inside this QR. Try shorter text.',
    verifying: 'Scanning…',
    scanVerified: 'SCAN OK',
    scanFailed: 'UNREADABLE',

    dualPresets: [
      {
        id: 'newyear',
        label: 'Bye 2026 · Hi 2027',
        left: 'Bye 2026 👋',
        right: 'Hi 2027 🎉',
      },
      {
        id: 'inner-voice',
        label: 'Polite / Inner Voice',
        left: 'Sure boss, happy to help!',
        right: 'Who approved this?! 🙃',
      },
      {
        id: 'diet',
        label: 'Pizza / Diet',
        left: 'Treat yourself 🍕',
        right: 'Diet starts today 🥗',
      },
      {
        id: 'prank',
        label: 'Docs / Rickroll',
        left: 'https://panetool.com',
        right: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
    ],
    dualPlaceholderA: 'Bye 2026 👋',
    dualPlaceholderB: 'Hi 2027 🎉',
    swapPayloads: 'Swap A/B',
    axisVertical: 'Left / Right',
    axisHorizontal: 'Top / Bottom',
    splitRatioLabel: (pct) => `Split Balance ${pct}/${100 - pct}`,
    tiltLeft: '← A',
    tiltDual: 'Dual',
    tiltRight: 'B →',
    dualSharedMeta: (pct, mask) => `${pct}% shared · M${mask}`,
    dualHoverHint: 'Sweep cursor or finger across QR to 3D-tilt between A & B',
    dualFilmTip: 'Real phone: hold 25cm away, shift slightly left or right.',
    sideALabel: 'A',
    sideBLabel: 'B',

    randomizeDoodle: (seed) => `Shuffle Doodles #${seed}`,
    doodlePureChip: 'Doodles Only',
    doodleSampleChips: ['hi 2027 bye 2026', 'SCAN ME'],
    seedLabel: 'Doodle Seed',
    overlayTextPlaceholder: 'Optional words (empty = pure doodles), e.g. hi 2027 bye 2026',
    doodleHint: 'Hand-drawn monochrome doodles + optional handwritten words — zero plain dots, still scans!',
    doodleGenerating: 'Drawing doodles…',
    textColorLabel: 'Text Ink',
    textColorMatchInk: 'Same as QR ink',
    textColorCustom: 'Custom text color',
    textColorPresets: [
      { id: 'crimson', hex: '#C81E1E', label: 'Crimson' },
      { id: 'cobalt', hex: '#1D4ED8', label: 'Cobalt Blue' },
      { id: 'emerald', hex: '#047857', label: 'Emerald' },
      { id: 'violet', hex: '#6D28D9', label: 'Violet' },
      { id: 'amber', hex: '#B45309', label: 'Burnt Orange' },
    ],

    surgicalKillBtn: (px) => `Kill 30% with ${px}px`,
    safeSpreadBtn: (px) => `Spread ${px}px Safely`,
    autoSafeLogoBtn: 'Auto-Safe Logo',
    xrayResetBtn: 'Reset',
    xrayToolLogo: 'Logo Box',
    xrayToolBrush: 'Damage Brush',
    xrayToggleShort: 'X-Ray',
    xrayExportIncludeOverlay: 'Keep X-Ray overlay in PNG',
    logoSizeLabel: (cells) => `Logo ${cells}×${cells}`,
    uploadLogoBtn: 'Upload Logo',
    clearLogoBtn: 'Remove',
    xrayAreaSummary: (px, pct) => `${px}px (${pct}%)`,
    xrayFinderWarn: 'Finder eye damaged!',
    xrayHoverHint: 'Drag Logo or paint damage · hover RS blocks below to isolate',
    cellReserved: 'Finder / Sync',
    cellPadding: 'Padding',
    cellEc: 'ECC Parity',
    cellData: 'Payload',

    padPresetHeart: 'Heart',
    padPresetInvader: 'Invader',
    padPresetSmile: 'Smile',
    padPresetChecker: 'Checker',
    padClear: 'Reset',
    padPaintDark: 'Ink',
    padPaintLight: 'White',
    padVersionLabel: 'QR Canvas Size',
    padStatsPill: (cells) => `${cells} px free`,
    padZeroEccBadge: '0% ECC USED',
    padRecalcPulse: (count) => `RS recomputed ${count} parity cells`,
    padDrawHint: 'Paint inside green padding cells — watch purple ECC cells recompute live',
    padLowSpaceWarn: 'Increase QR size in Tune to unlock padding canvas',

    riddlePresets: [
      {
        id: 'towel',
        label: 'Gets wetter',
        riddle: 'Gets wetter\nas it dries?',
        answer: 'Answer: A towel 🧺',
      },
      {
        id: 'map',
        label: 'Cities, no people',
        riddle: 'Cities but\nno people?',
        answer: 'Answer: A map 🗺️',
      },
      {
        id: 'keyboard',
        label: 'Keys, no locks',
        riddle: 'Many keys\nno locks?',
        answer: 'Answer: A keyboard ⌨️',
      },
      {
        id: 'silence',
        label: 'Say my name',
        riddle: 'Say my name\nI break?',
        answer: 'Answer: Silence 🤫',
      },
      {
        id: 'shadow',
        label: 'Follows you',
        riddle: 'Follows you\nin the sun?',
        answer: 'Answer: Your shadow 👤',
      },
      {
        id: 'tomorrow',
        label: 'Never arrives',
        riddle: 'Always coming\nnever here?',
        answer: 'Answer: Tomorrow 🌅',
      },
    ],
    riddleQuestionPlaceholder: 'Riddle written inside the QR (1–3 short lines)',
    riddleAnswerPlaceholder: 'Answer revealed when scanned',
    riddleNextBtn: 'Random Riddle',
    riddleShuffleStyleBtn: (seed) => `Style #${seed}`,
    riddleHint: 'Riddle drawn inside the QR — scan with any phone to reveal the answer!',
    riddleGenerating: 'Drawing riddle QR…',
    riddleTooLongError: 'Answer is too long for Riddle QR (max ~136 bytes). Shorten the answer.',
    riddleCrowdedError: 'Riddle text is too long to fit cleanly inside this QR. Try 1–3 short lines.',
    riddleHideAnswer: 'Hide answer (anti-spoiler)',
    riddleShowAnswer: 'Show answer',
    riddlePeekBtn: 'Peek scanned answer',
    riddleHidePeekBtn: 'Hide answer',
    riddleSpoilerTag: 'Scan QR to reveal',
  },
  'zh-CN': {
    modeDual: '左右双面码',
    modeDoodle: '随机涂鸦码',
    modeXray: '纠错块透视',
    modePadding: '无损像素画',
    modeRiddle: '谜语码',
    exhibitDoodle: (seed) => `NO.01 · 随机涂鸦 #${seed}`,
    exhibitDual: 'NO.02 · 左右双面码',
    exhibitXray: 'NO.03 · RS 纠错块透视',
    exhibitPadding: 'NO.04 · 0% 容错画图',
    exhibitRiddle: (seed) => `NO.05 · 谜语码 #${seed}`,
    filmMode: '纯净录屏',
    exitFilmMode: '退出录屏态',

    payloadPlaceholder: 'https://panetool.com',
    ecLevelLabel: '容错等级',
    fgLabel: '前景色',
    bgLabel: '背景色',
    copyPng: '复制',
    copied: '已复制',
    downloadPng: 'PNG',
    downloadSvg: 'SVG',
    downloadVideo: '视频',
    videoUnsupported: '当前浏览器暂不支持视频导出。',
    replayDraw: '重播绘制',
    tuneBtn: '调参',
    regularQrLink: '常规 QR →',
    encodingError: '内容超出当前版本容量，请缩短文案或调低容错等级。',
    doodleTooLongError: '链接或内容超出涂鸦码容量（约 136 字节上限），请换用更短的链接。',
    doodleCrowdedError: '手写文字太多，当前二维码画布放不下，请适当精简文字。',
    verifying: '校验中…',
    scanVerified: '秒扫通过',
    scanFailed: '无法解码',

    dualPresets: [
      {
        id: 'newyear',
        label: 'Bye 2026 · Hi 2027',
        left: 'Bye 2026 👋',
        right: 'Hi 2027 🎉',
      },
      {
        id: 'inner-voice',
        label: '嘴上说 / 心里想',
        left: '老板放心，马上改好！',
        right: '这需求到底谁提的 🙃',
      },
      {
        id: 'diet',
        label: '放纵 / 减肥',
        left: '今晚吃顿好的 🍜',
        right: '今天开始减肥 🥗',
      },
      {
        id: 'prank',
        label: '官网 / Rickroll',
        left: 'https://panetool.com',
        right: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
    ],
    dualPlaceholderA: 'Bye 2026 👋',
    dualPlaceholderB: 'Hi 2027 🎉',
    swapPayloads: '互换 A/B',
    axisVertical: '左右劈半',
    axisHorizontal: '上下劈半',
    splitRatioLabel: (pct) => `劈分比例 ${pct}/${100 - pct}`,
    tiltLeft: '← A面',
    tiltDual: '双面真码',
    tiltRight: 'B面 →',
    dualSharedMeta: (pct, mask) => `${pct}% 共享 · M${mask}`,
    dualHoverHint: '鼠标或手指在二维码上左右划动，3D 倾斜实时预览 A / B 两面',
    dualFilmTip: '手机实拍：距屏 25cm，微微左移或右移扫出两个链接。',
    sideALabel: 'A',
    sideBLabel: 'B',

    randomizeDoodle: (seed) => `随机换一批涂鸦 #${seed}`,
    doodlePureChip: '纯涂鸦',
    doodleSampleChips: ['hi 2027 bye 2026', '再见2026 你好2027'],
    seedLabel: '涂鸦种子 Seed',
    overlayTextPlaceholder: '输入手写词（留空则全用涂鸦），如 hi 2027 bye 2026',
    doodleHint: '纯黑白手绘涂鸦 + 可选手写文字拼满全码，彻底零黑点、依然秒扫',
    doodleGenerating: '正在绘制涂鸦码…',
    textColorLabel: '文字色',
    textColorMatchInk: '随前景色（黑白）',
    textColorCustom: '自定义文字颜色',
    textColorPresets: [
      { id: 'crimson', hex: '#C81E1E', label: '深红' },
      { id: 'cobalt', hex: '#1D4ED8', label: '钴蓝' },
      { id: 'emerald', hex: '#047857', label: '墨绿' },
      { id: 'violet', hex: '#6D28D9', label: '深紫' },
      { id: 'amber', hex: '#B45309', label: '焦橙' },
    ],

    surgicalKillBtn: (px) => `${px} 像素秒杀 30%`,
    safeSpreadBtn: (px) => `同 ${px} 像素复活`,
    autoSafeLogoBtn: '自动避坑放 Logo',
    xrayResetBtn: '清空',
    xrayToolLogo: '拖 Logo 框',
    xrayToolBrush: '破坏笔刷',
    xrayToggleShort: '透视层',
    xrayExportIncludeOverlay: '导出 PNG 保留透视热力图',
    logoSizeLabel: (cells) => `Logo ${cells}×${cells} 格`,
    uploadLogoBtn: '上传 Logo',
    clearLogoBtn: '移除',
    xrayAreaSummary: (px, pct) => `${px} 像素 (${pct}%)`,
    xrayFinderWarn: '定位角眼受损！',
    xrayHoverHint: '直接在码上拖 Logo 或涂抹 · 悬停下方 RS 块隔离高亮',
    cellReserved: '定位角 / 功能区',
    cellPadding: 'Padding 填充',
    cellEc: 'ECC 纠错',
    cellData: '数据字节',

    padPresetHeart: '像素爱心',
    padPresetInvader: '小怪兽',
    padPresetSmile: '像素笑脸',
    padPresetChecker: '棋盘格',
    padClear: '重置',
    padPaintDark: '画黑',
    padPaintLight: '画白',
    padVersionLabel: '二维码版本画布',
    padStatsPill: (cells) => `${cells} 格可画`,
    padZeroEccBadge: '0% 容错消耗',
    padRecalcPulse: (count) => `纠错区实时重算 ${count} 格`,
    padDrawHint: '在绿色填充区直接点画，注意看紫色脉冲——纠错字节实时重算',
    padLowSpaceWarn: '当前版本已满，点「调参」调大版本即可解锁画布',

    riddlePresets: [
      {
        id: 'water',
        label: '越洗越脏',
        riddle: '越洗越脏\n是什么?',
        answer: '谜底：水 💧',
      },
      {
        id: 'map',
        label: '有海无水',
        riddle: '有山无石\n有海无水',
        answer: '谜底：地图 🗺️',
      },
      {
        id: 'keyboard',
        label: '满身是键',
        riddle: '满身是键\n打不开门',
        answer: '谜底：键盘 ⌨️',
      },
      {
        id: 'secret',
        label: '说破就没',
        riddle: '说出口\n就消失了',
        answer: '谜底：秘密 🤫',
      },
      {
        id: 'shadow',
        label: '踩它不疼',
        riddle: '越亮越明显\n踩它不疼',
        answer: '谜底：影子 👤',
      },
      {
        id: 'tomorrow',
        label: '永远不到',
        riddle: '总在路上\n永远不到',
        answer: '谜底：明天 🌅',
      },
      {
        id: 'mirror',
        label: '笑它也笑',
        riddle: '你笑它笑\n你哭它哭',
        answer: '谜底：镜子 🪞',
      },
      {
        id: 'time',
        label: '越花越少',
        riddle: '越花越少\n买不到?',
        answer: '谜底：时间 ⏳',
      },
    ],
    riddleQuestionPlaceholder: '输入谜面（写在二维码里，支持换行）',
    riddleAnswerPlaceholder: '输入谜底（手机扫码后弹出）',
    riddleNextBtn: '随机换一题',
    riddleShuffleStyleBtn: (seed) => `换画风 #${seed}`,
    riddleHint: '谜面手写在二维码里，拿手机扫一扫瞬间揭晓谜底',
    riddleGenerating: '正在绘制谜语码…',
    riddleTooLongError: '谜底超出容量（约 136 字节 / 45 字上限），请精简谜底。',
    riddleCrowdedError: '谜面字数太多，二维码画布放不下，建议精简到 12 字以内。',
    riddleHideAnswer: '隐藏谜底（防剧透）',
    riddleShowAnswer: '显示谜底',
    riddlePeekBtn: '偷看扫码谜底',
    riddleHidePeekBtn: '收起谜底',
    riddleSpoilerTag: '扫码揭晓谜底',
  },
  ja: {
    modeDual: '左右デュアル',
    modeDoodle: 'ランダム落書き',
    modeXray: 'RS 透視',
    modePadding: '無劣化ドット絵',
    modeRiddle: 'なぞなぞ QR',
    exhibitDoodle: (seed) => `NO.01 · DOODLE #${seed}`,
    exhibitDual: 'NO.02 · 左右デュアル QR',
    exhibitXray: 'NO.03 · RS ブロック透視',
    exhibitPadding: 'NO.04 · 0% ECC ドット絵',
    exhibitRiddle: (seed) => `NO.05 · なぞなぞ #${seed}`,
    filmMode: '録画モード',
    exitFilmMode: '録画モード終了',

    payloadPlaceholder: 'https://panetool.com',
    ecLevelLabel: '誤り訂正',
    fgLabel: 'インク',
    bgLabel: '紙色',
    copyPng: 'コピー',
    copied: '完了',
    downloadPng: 'PNG',
    downloadSvg: 'SVG',
    downloadVideo: '動画',
    videoUnsupported: 'このブラウザでは動画書き出しに対応していません。',
    replayDraw: '再描画',
    tuneBtn: '詳細',
    regularQrLink: '通常 QR →',
    encodingError: '文字数が多すぎます。短くするか訂正レベルを下げてください。',
    doodleTooLongError: 'リンクが長すぎて落書き QR に収まりません（上限 約136バイト）。短縮 URL をお試しください。',
    doodleCrowdedError: '文字数が多すぎて収まりません。もう少し短くしてみてください。',
    verifying: '検証中…',
    scanVerified: '読取 OK',
    scanFailed: '読取不可',

    dualPresets: [
      {
        id: 'newyear',
        label: 'Bye 2026 · Hi 2027',
        left: 'Bye 2026 👋',
        right: 'Hi 2027 🎉',
      },
      {
        id: 'inner-voice',
        label: '建前 / 本音',
        left: '承知しました！すぐ直します',
        right: '誰だこの仕様決めたの 🙃',
      },
      {
        id: 'diet',
        label: 'ご褒美 / ダイエット',
        left: '今日はラーメン 🍜',
        right: '今日からダイエット 🥗',
      },
      {
        id: 'prank',
        label: '公式 / Rickroll',
        left: 'https://panetool.com',
        right: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
    ],
    dualPlaceholderA: 'Bye 2026 👋',
    dualPlaceholderB: 'Hi 2027 🎉',
    swapPayloads: 'A/B 入替',
    axisVertical: '左右分割',
    axisHorizontal: '上下分割',
    splitRatioLabel: (pct) => `分割比 ${pct}/${100 - pct}`,
    tiltLeft: '← A面',
    tiltDual: 'デュアル',
    tiltRight: 'B面 →',
    dualSharedMeta: (pct, mask) => `共通 ${pct}% · M${mask}`,
    dualHoverHint: 'QR 上でカーソルや指を左右に動かすと 3D チルトで A / B を体験',
    dualFilmTip: '実機撮影：25cm 離して左右に少し傾けると別リンクを読み取ります。',
    sideALabel: 'A',
    sideBLabel: 'B',

    randomizeDoodle: (seed) => `落書きシャッフル #${seed}`,
    doodlePureChip: '落書きのみ',
    doodleSampleChips: ['hi 2027 bye 2026', 'SCAN ME'],
    seedLabel: 'シード値',
    overlayTextPlaceholder: '任意の手書き文字（空欄なら落書きのみ）例: hi 2027 bye 2026',
    doodleHint: 'モノクロ手描き落書き＋任意の手書き文字で構成。ドットゼロでもそのままスキャン可能',
    doodleGenerating: '落書きを描画中…',
    textColorLabel: '文字色',
    textColorMatchInk: '前景色と同じ（モノクロ）',
    textColorCustom: 'カスタム文字色',
    textColorPresets: [
      { id: 'crimson', hex: '#C81E1E', label: '深紅' },
      { id: 'cobalt', hex: '#1D4ED8', label: 'コバルトブルー' },
      { id: 'emerald', hex: '#047857', label: '深緑' },
      { id: 'violet', hex: '#6D28D9', label: '深紫' },
      { id: 'amber', hex: '#B45309', label: '焦げ茶橙' },
    ],

    surgicalKillBtn: (px) => `${px}px で 30% 破壊`,
    safeSpreadBtn: (px) => `${px}px を安全分散`,
    autoSafeLogoBtn: '安全ロゴ自動配置',
    xrayResetBtn: 'リセット',
    xrayToolLogo: 'ロゴ枠移動',
    xrayToolBrush: '破損ブラシ',
    xrayToggleShort: '透視',
    xrayExportIncludeOverlay: '透視レイヤー付きで PNG 保存',
    logoSizeLabel: (cells) => `ロゴ ${cells}×${cells}`,
    uploadLogoBtn: 'ロゴ画像',
    clearLogoBtn: '解除',
    xrayAreaSummary: (px, pct) => `${px}px (${pct}%)`,
    xrayFinderWarn: 'ファインダー損傷！',
    xrayHoverHint: 'ロゴ移動や破損ペイント・下の RS ブロックにカーソルで強調',
    cellReserved: '機能パターン',
    cellPadding: 'Padding',
    cellEc: 'ECC パリティ',
    cellData: 'データ本体',

    padPresetHeart: 'ハート',
    padPresetInvader: 'インベーダー',
    padPresetSmile: 'スマイル',
    padPresetChecker: '市松',
    padClear: 'リセット',
    padPaintDark: '黒',
    padPaintLight: '白',
    padVersionLabel: 'QR キャンバスサイズ',
    padStatsPill: (cells) => `${cells} セル空き`,
    padZeroEccBadge: '誤り訂正消費 0%',
    padRecalcPulse: (count) => `パリティ ${count} セル再計算`,
    padDrawHint: '緑色の Padding 領域に描くと紫のパリティセルがリアルタイム再計算',
    padLowSpaceWarn: '「詳細」で QR サイズを上げると描画領域が広がります',

    riddlePresets: [
      {
        id: 'map',
        label: '水のない海',
        riddle: '海はあるのに\n水がない?',
        answer: '答え：地図 🗺️',
      },
      {
        id: 'tomorrow',
        label: '来そうで来ない',
        riddle: 'いつも来るのに\n着かない?',
        answer: '答え：明日 🌅',
      },
      {
        id: 'keyboard',
        label: '開かない鍵',
        riddle: 'キーだらけ\n開かない?',
        answer: '答え：キーボード ⌨️',
      },
      {
        id: 'secret',
        label: '言うと消える',
        riddle: '口にすると\n消えるもの?',
        answer: '答え：秘密 🤫',
      },
      {
        id: 'shadow',
        label: '踏んでも平気',
        riddle: '踏んでも\n痛くない黒?',
        answer: '答え：影 👤',
      },
      {
        id: 'mirror',
        label: 'まねっこ',
        riddle: '笑えば笑い\n泣けば泣く?',
        answer: '答え：鏡 🪞',
      },
    ],
    riddleQuestionPlaceholder: '問題文を入力（QR内に手描き・改行可）',
    riddleAnswerPlaceholder: '答えを入力（スキャンで表示）',
    riddleNextBtn: '別のなぞなぞ',
    riddleShuffleStyleBtn: (seed) => `柄変更 #${seed}`,
    riddleHint: 'QRコード内に問題を手描き・スマホでスキャンすると答えが出現',
    riddleGenerating: 'なぞなぞ QR を描画中…',
    riddleTooLongError: '答えが長すぎます（上限 約136バイト）。短くしてください。',
    riddleCrowdedError: '問題文が長すぎて収まりません。短め（1〜3行）にしてください。',
    riddleHideAnswer: '答えを隠す（ネタバレ防止）',
    riddleShowAnswer: '答えを表示',
    riddlePeekBtn: 'スキャン結果を見る',
    riddleHidePeekBtn: '隠す',
    riddleSpoilerTag: 'スキャンで正解',
  },
}
