import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  Brush,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Grid2x2,
  HelpCircle,
  ImagePlus,
  KeyRound,
  Layers,
  Minimize2,
  Move,
  Play,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Shuffle,
  Skull,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Type,
  Video,
  Wand2,
  X,
  XCircle,
} from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  type CursedEcLevel,
  type DualSplitAxis,
  buildDualQrPair,
  buildDualQrSvg,
  buildMatrixSvg,
  buildPaddingArtMatrix,
  buildPaddingStampOverrides,
  buildQrEccLayout,
  buildSafeSpreadOcclusion,
  buildSurgicalKillOcclusion,
  evaluateEccOcclusion,
  findSafestLogoPosition,
  renderDualQrToCanvas,
  renderEccXrayToCanvas,
  renderPaddingArtToCanvas,
  verifyCanvasWithJsQr,
  verifyDualQrWithJsQr,
} from '#/tools/image/cursedQrEngine'
import {
  type DoodleQrArt,
  buildDoodleQrSvg,
  renderDoodleQrArtToCanvas,
} from '#/tools/image/doodleQrRender'
import {
  exportDoodleDrawVideo,
  playDoodleDrawAnimation,
} from '#/tools/image/doodleQrFilm'
import type {
  DoodleWorkerRequest,
  DoodleWorkerResponse,
} from '#/tools/image/doodleQr.worker'
import { canvasToBlob, downloadBlob } from '#/tools/image/imageUtils'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

type LabMode = 'dual' | 'doodle' | 'xray' | 'padding' | 'riddle'
type XrayTool = 'logo' | 'brush'
type PaddingPaintMode = 'dark' | 'light'

interface TextColorPreset {
  id: string
  hex: string
  label: string
}

function isLightHex(hex: string): boolean {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim())
  if (!m) return false
  const n = Number.parseInt(m[1], 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.299 * r + 0.587 * g + 0.114 * b > 160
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

function parseLabStyleFromSearch(search: string): LabMode | null {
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

function syncLabStyleToUrl(nextMode: LabMode) {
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

interface CursedCopy {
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
  padHighlightShort: string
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

const CURSED_COPY: Record<LocaleId, CursedCopy> = {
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
    padHighlightShort: 'Padding Zone',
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
    padHighlightShort: '高亮可画区',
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
    padHighlightShort: '描画領域強調',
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

interface HoveredCellInfo {
  row: number
  col: number
  reserved: boolean
  blockIndex: number
  codewordInBlock: number
  isEc: boolean
  isPadding: boolean
  bitIndex: number
}

function randomSeed(): number {
  return 10000 + Math.floor(Math.random() * 89999)
}

export function CursedQrCodeTool() {
  const copy = useLocalizedCopy(CURSED_COPY)

  const [mode, setMode] = useState<LabMode>('doodle')
  const [filmMode, setFilmMode] = useState(false)
  const [tuneOpen, setTuneOpen] = useState(false)
  const [fgColor, setFgColor] = useState('#111114')
  const [bgColor, setBgColor] = useState('#FFFFFF')
  const [textColor, setTextColor] = useState<string | null>('#C81E1E')
  const [copied, setCopied] = useState(false)

  // ---- Mode 1: Dual-Scan Split ----
  const [leftPayload, setLeftPayload] = useState('')
  const [rightPayload, setRightPayload] = useState('')
  const [dualEc, setDualEc] = useState<CursedEcLevel>('M')
  const [splitAxis, setSplitAxis] = useState<DualSplitAxis>('vertical')
  const [splitRatio, setSplitRatio] = useState(50)
  // Interactive 3D tilt & bias (-100..100). Hover drives it smoothly unless locked!
  const [lockedBias, setLockedBias] = useState<number | null>(null)
  const [hoverTilt, setHoverTilt] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [dualVerify, setDualVerify] = useState<{
    checking: boolean
    left: string | null
    right: string | null
  }>({ checking: false, left: null, right: null })

  // ---- Mode 2 & 5: QArt GF(2) Monochrome Noto Emoji Doodles + Marker Handwriting / Riddle QR ----
  const [doodlePayload, setDoodlePayload] = useState('')
  const [doodleSeed, setDoodleSeed] = useState<number>(45300)
  const [doodleSeedDraft, setDoodleSeedDraft] = useState<string>('45300')
  const [overlayText, setOverlayText] = useState('')
  const [riddleQuestion, setRiddleQuestion] = useState('')
  const [riddleAnswer, setRiddleAnswer] = useState('')
  const [riddlePresetIdx, setRiddlePresetIdx] = useState(0)
  const [riddleSeed, setRiddleSeed] = useState<number>(52013)
  const [riddleSeedDraft, setRiddleSeedDraft] = useState<string>('52013')
  const [hideRiddleAnswer, setHideRiddleAnswer] = useState(false)
  const [peekRiddleAnswer, setPeekRiddleAnswer] = useState(false)
  const [riddleInstantNonce, setRiddleInstantNonce] = useState(0)
  const [doodleArtState, setDoodleArtState] = useState<{
    forMode: 'doodle' | 'riddle' | null
    art: DoodleQrArt | null
    error: 'too-long' | 'crowded' | null
    computing: boolean
  }>({ forMode: null, art: null, error: null, computing: false })
  const [doodleReplayNonce, setDoodleReplayNonce] = useState(0)
  const [videoExport, setVideoExport] = useState<{
    busy: boolean
    progress: number
    error: string | null
  }>({ busy: false, progress: 0, error: null })

  // ---- Mode 3: ECC Block X-Ray ----
  const [xrayPayload, setXrayPayload] = useState('')
  const [xrayEc, setXrayEc] = useState<CursedEcLevel>('H')
  const [showXray, setShowXray] = useState(true)
  const [exportWithXray, setExportWithXray] = useState(false)
  const [xrayTool, setXrayTool] = useState<XrayTool>('logo')
  const [highlightBlock, setHighlightBlock] = useState<number | null>(null)
  const [logoBox, setLogoBox] = useState<{ row: number; col: number; size: number } | null>({
    row: 12,
    col: 12,
    size: 9,
  })
  const [logoImgUrl, setLogoImgUrl] = useState<string | null>(null)
  const [logoImgEl, setLogoImgEl] = useState<HTMLImageElement | null>(null)
  const [manualOcclusion, setManualOcclusion] = useState<Set<number>>(() => new Set())
  const [hoveredCell, setHoveredCell] = useState<HoveredCellInfo | null>(null)

  // ---- Mode 4: Padding Pixel Art + Live RS Parity Ripple ----
  const [paddingPayload, setPaddingPayload] = useState('')
  const [paddingEc, setPaddingEc] = useState<CursedEcLevel>('M')
  const [paddingMinVersion, setPaddingMinVersion] = useState<number>(5)
  const [showPaddingHighlight, setShowPaddingHighlight] = useState(true)
  const [paddingPaintMode, setPaddingPaintMode] = useState<PaddingPaintMode>('dark')
  const [paddingOverrides, setPaddingOverrides] = useState<Map<number, 0 | 1>>(
    () => new Map(),
  )
  const [flashedEcCells, setFlashedEcCells] = useState<Set<number> | null>(null)
  const [lastRecalcCount, setLastRecalcCount] = useState(0)

  // ---- Shared Live Scan Verification ----
  const [singleVerify, setSingleVerify] = useState<{
    checking: boolean
    decoded: string | null
  }>({ checking: false, decoded: null })

  // ---- Refs ----
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const xrayBrushValueRef = useRef<boolean>(true)
  const verifyRunIdRef = useRef(0)
  const doodleWorkerRef = useRef<Worker | null>(null)
  const doodleWorkerFailedRef = useRef(false)
  const doodleRunIdRef = useRef(0)
  const videoRunIdRef = useRef(0)
  const lastAnimatedArtRef = useRef<{ art: DoodleQrArt | null; replay: number }>({
    art: null,
    replay: 0,
  })
  const isArtMode = mode === 'doodle' || mode === 'riddle'
  const activeArtSeed = mode === 'riddle' ? riddleSeed : doodleSeed
  const defaultRiddlePreset =
    copy.riddlePresets[riddlePresetIdx % copy.riddlePresets.length] ??
    copy.riddlePresets[0]
  const effectiveRiddleQuestion =
    riddleQuestion.trim() || defaultRiddlePreset.riddle
  const effectiveRiddleAnswer =
    riddleAnswer.trim() || defaultRiddlePreset.answer
  const activeArt =
    isArtMode && doodleArtState.forMode === mode ? doodleArtState.art : null
  const activeArtError =
    isArtMode && doodleArtState.forMode === mode ? doodleArtState.error : null
  const isArtComputing =
    isArtMode && (doodleArtState.computing || doodleArtState.forMode !== mode)

  const hasDoodleArtRef = useRef(false)
  hasDoodleArtRef.current = Boolean(activeArt)
  const prevDoodleKeyRef = useRef<{ mode: LabMode; seed: number; instant: number }>({
    mode: 'dual',
    seed: 45300,
    instant: 0,
  })
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const logoUrlRef = useRef<string | null>(null)
  logoUrlRef.current = logoImgUrl
  const paddingSeededRef = useRef(false)
  const prevPaddingModulesRef = useRef<Uint8Array | null>(null)
  const flashTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const applyFromLocation = () => {
      const fromUrl = parseLabStyleFromSearch(window.location.search)
      if (fromUrl) setMode(fromUrl)
    }
    applyFromLocation()
    window.addEventListener('popstate', applyFromLocation)
    return () => {
      window.removeEventListener('popstate', applyFromLocation)
      videoRunIdRef.current++
      if (doodleWorkerRef.current) {
        doodleWorkerRef.current.terminate()
        doodleWorkerRef.current = null
      }
      if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current)
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
    }
  }, [])

  // ---- Derived Models ----
  const dualResult = useMemo(() => {
    if (mode !== 'dual') return { pair: null, error: null as string | null }
    try {
      return {
        pair: buildDualQrPair(
          leftPayload.trim() || copy.dualPlaceholderA,
          rightPayload.trim() || copy.dualPlaceholderB,
          dualEc,
        ),
        error: null as string | null,
      }
    } catch {
      return { pair: null, error: copy.encodingError }
    }
  }, [
    mode,
    leftPayload,
    rightPayload,
    dualEc,
    copy.dualPlaceholderA,
    copy.dualPlaceholderB,
    copy.encodingError,
  ])

  // Async QArt Doodle / Riddle QR generation in Web Worker (debounced on typing, instant on first load/shuffle/preset/mode switch)
  useEffect(() => {
    const prevKey = prevDoodleKeyRef.current
    const immediate =
      !hasDoodleArtRef.current ||
      prevKey.mode !== mode ||
      prevKey.seed !== activeArtSeed ||
      prevKey.instant !== riddleInstantNonce
    prevDoodleKeyRef.current = {
      mode,
      seed: activeArtSeed,
      instant: riddleInstantNonce,
    }
    if (mode !== 'doodle' && mode !== 'riddle') return

    const targetMode: 'doodle' | 'riddle' = mode
    const runId = ++doodleRunIdRef.current
    const payload =
      targetMode === 'riddle'
        ? effectiveRiddleAnswer
        : doodlePayload.trim() || 'https://panetool.com'
    const text = targetMode === 'riddle' ? effectiveRiddleQuestion : overlayText
    const req: DoodleWorkerRequest = {
      runId,
      payload,
      text,
      seed: activeArtSeed,
    }
    setDoodleArtState((prev) => ({
      forMode: targetMode,
      art: prev.forMode === targetMode ? prev.art : null,
      error: prev.forMode === targetMode ? prev.error : null,
      computing: true,
    }))

    const runMainThreadFallback = () => {
      void import('#/tools/image/doodleQrEngine')
        .then((mod) => {
          if (runId !== doodleRunIdRef.current) return
          const res = mod.generateDoodleQrArt(req)
          setDoodleArtState((prev) => ({
            forMode: targetMode,
            art:
              res.art ??
              (res.error === 'crowded' && prev.forMode === targetMode ? prev.art : null),
            error: res.error,
            computing: false,
          }))
        })
        .catch(() => {
          if (runId !== doodleRunIdRef.current) return
          setDoodleArtState((prev) => ({ ...prev, computing: false }))
        })
    }

    let cleanupWorker: (() => void) | null = null
    const dispatch = () => {
      if (runId !== doodleRunIdRef.current) return

      let worker = doodleWorkerRef.current
      if (!worker && !doodleWorkerFailedRef.current && typeof Worker !== 'undefined') {
        try {
          worker = new Worker(
            new URL('../image/doodleQr.worker.ts', import.meta.url),
            { type: 'module' },
          )
          doodleWorkerRef.current = worker
        } catch {
          doodleWorkerFailedRef.current = true
          worker = null
        }
      }

      if (worker) {
        const activeWorker = worker
        const onMessage = (ev: MessageEvent<DoodleWorkerResponse>) => {
          const res = ev.data
          if (res.runId !== doodleRunIdRef.current) return
          setDoodleArtState((prev) => ({
            forMode: targetMode,
            art:
              res.art ??
              (res.error === 'crowded' && prev.forMode === targetMode ? prev.art : null),
            error: res.error,
            computing: false,
          }))
        }
        const onError = () => {
          activeWorker.terminate()
          if (doodleWorkerRef.current === activeWorker) {
            doodleWorkerRef.current = null
          }
          doodleWorkerFailedRef.current = true
          if (runId === doodleRunIdRef.current) {
            runMainThreadFallback()
          }
        }
        activeWorker.addEventListener('message', onMessage)
        activeWorker.addEventListener('error', onError)
        cleanupWorker = () => {
          activeWorker.removeEventListener('message', onMessage)
          activeWorker.removeEventListener('error', onError)
        }
        activeWorker.postMessage(req)
        return
      }

      runMainThreadFallback()
    }

    if (immediate) {
      dispatch()
      return () => {
        cleanupWorker?.()
      }
    }

    const timer = window.setTimeout(dispatch, 140)
    return () => {
      window.clearTimeout(timer)
      cleanupWorker?.()
    }
  }, [
    mode,
    doodlePayload,
    overlayText,
    effectiveRiddleQuestion,
    effectiveRiddleAnswer,
    activeArtSeed,
    riddleInstantNonce,
  ])

  const doodleError =
    isArtMode && activeArtError
      ? activeArtError === 'crowded'
        ? mode === 'riddle'
          ? copy.riddleCrowdedError
          : copy.doodleCrowdedError
        : mode === 'riddle'
          ? copy.riddleTooLongError
          : copy.doodleTooLongError
      : null

  useEffect(() => {
    videoRunIdRef.current++
    setVideoExport({ busy: false, progress: 0, error: null })
  }, [mode, activeArt])

  const xrayLayoutResult = useMemo(() => {
    if (mode !== 'xray') return { layout: null, error: null as string | null }
    try {
      return {
        layout: buildQrEccLayout(xrayPayload.trim() || 'https://panetool.com', xrayEc, 4),
        error: null as string | null,
      }
    } catch {
      return { layout: null, error: copy.encodingError }
    }
  }, [mode, xrayPayload, xrayEc, copy.encodingError])

  const paddingLayoutResult = useMemo(() => {
    if (mode !== 'padding') return { layout: null, error: null as string | null }
    try {
      return {
        layout: buildQrEccLayout(paddingPayload, paddingEc, paddingMinVersion),
        error: null as string | null,
      }
    } catch {
      return { layout: null, error: copy.encodingError }
    }
  }, [mode, paddingPayload, paddingEc, paddingMinVersion, copy.encodingError])

  // Seed initial heart stamp on first visit to Padding mode
  useEffect(() => {
    const layout = paddingLayoutResult.layout
    if (
      mode === 'padding' &&
      layout &&
      !paddingSeededRef.current &&
      layout.paddingByteCount > 0
    ) {
      paddingSeededRef.current = true
      setPaddingOverrides(buildPaddingStampOverrides(layout, 'heart'))
    }
  }, [mode, paddingLayoutResult.layout])

  const clampedLogoBox = useMemo(() => {
    const layout = xrayLayoutResult.layout
    if (!layout || !logoBox) return null
    const maxS = Math.max(3, layout.size - 16)
    const size = Math.max(3, Math.min(maxS, logoBox.size))
    const row = Math.max(0, Math.min(layout.size - size, logoBox.row))
    const col = Math.max(0, Math.min(layout.size - size, logoBox.col))
    return { row, col, size }
  }, [xrayLayoutResult.layout, logoBox])

  const xrayOcclusion = useMemo(() => {
    const layout = xrayLayoutResult.layout
    if (!layout) return null
    const n = layout.size
    const grid = new Uint8Array(n * n)
    for (const idx of manualOcclusion) {
      if (idx >= 0 && idx < grid.length) grid[idx] = 1
    }
    if (clampedLogoBox) {
      for (let dr = 0; dr < clampedLogoBox.size; dr++) {
        for (let dc = 0; dc < clampedLogoBox.size; dc++) {
          const idx = (clampedLogoBox.row + dr) * n + (clampedLogoBox.col + dc)
          if (idx >= 0 && idx < grid.length) grid[idx] = 1
        }
      }
    }
    return { grid, report: evaluateEccOcclusion(layout, grid) }
  }, [xrayLayoutResult.layout, manualOcclusion, clampedLogoBox])

  const paddingArtModel = useMemo(() => {
    const layout = paddingLayoutResult.layout
    if (!layout) return null
    return buildPaddingArtMatrix(layout, paddingOverrides)
  }, [paddingLayoutResult.layout, paddingOverrides])

  // Trigger brief purple parity ripple whenever Padding Art flips ECC cells!
  useEffect(() => {
    const layout = paddingLayoutResult.layout
    if (mode !== 'padding' || !layout || !paddingArtModel) {
      prevPaddingModulesRef.current = null
      return
    }
    const prev = prevPaddingModulesRef.current
    const cur = paddingArtModel.modules
    if (prev && prev.length === cur.length) {
      const changed = new Set<number>()
      for (let i = 0; i < cur.length; i++) {
        if (prev[i] !== cur[i] && layout.cells[i]?.isEcCodeword) {
          changed.add(i)
        }
      }
      if (changed.size > 0) {
        setFlashedEcCells(changed)
        setLastRecalcCount(changed.size)
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
        flashTimerRef.current = window.setTimeout(() => {
          setFlashedEcCells(null)
        }, 320)
      }
    }
    prevPaddingModulesRef.current = new Uint8Array(cur)
  }, [mode, paddingLayoutResult.layout, paddingArtModel])

  // Compute effective dual preview bias (-100..100) from locked button OR live 3D hover tilt
  const activeDualBias = useMemo(() => {
    if (lockedBias !== null) return lockedBias
    if (!hoverTilt.active) return 0
    const axisVal = splitAxis === 'vertical' ? hoverTilt.x : hoverTilt.y
    // Deadzone in the center so hovering near middle stays True Dual
    if (Math.abs(axisVal) < 0.14) return 0
    const norm = (Math.abs(axisVal) - 0.14) / 0.72
    const clamped = Math.min(1, Math.max(0, norm))
    return Math.round(Math.sign(axisVal) * clamped * 100)
  }, [lockedBias, hoverTilt, splitAxis])

  const activeError =
    dualResult.error ??
    doodleError ??
    xrayLayoutResult.error ??
    paddingLayoutResult.error

  // ---- Render Stage Canvas + Debounced Live jsQR Verification ----
  useEffect(() => {
    const canvas = stageCanvasRef.current
    if (!canvas) return
    const px = 1200
    const myRunId = ++verifyRunIdRef.current

    if (mode === 'dual') {
      const pair = dualResult.pair
      if (!pair) return
      const renderOpts = {
        axis: splitAxis,
        splitRatio: splitRatio / 100,
        previewBias: activeDualBias / 100,
        fgColor,
        bgColor,
      }
      renderDualQrToCanvas(canvas, pair, px, renderOpts)

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setDualVerify((prev) => ({ ...prev, checking: true }))
        try {
          const res = await verifyDualQrWithJsQr(pair, {
            ...renderOpts,
            previewBias: 0,
          })
          if (myRunId !== verifyRunIdRef.current) return
          setDualVerify({
            checking: false,
            left: res.leftDecoded,
            right: res.rightDecoded,
          })
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setDualVerify({ checking: false, left: null, right: null })
          }
        }
      }, 150)
      return () => window.clearTimeout(timer)
    }

    if (mode === 'doodle' || mode === 'riddle') {
      const art = activeArt
      if (!art) {
        // Clear any stale QR from a previously active mode while the worker computes
        canvas.width = px
        canvas.height = px
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = bgColor
          ctx.fillRect(0, 0, px, px)
        }
        return
      }

      const shouldAnimate =
        lastAnimatedArtRef.current.art !== art ||
        lastAnimatedArtRef.current.replay !== doodleReplayNonce
      lastAnimatedArtRef.current = { art, replay: doodleReplayNonce }

      let cancelAnim: (() => void) | null = null
      let verifyTarget: HTMLCanvasElement = canvas

      if (shouldAnimate) {
        const anim = playDoodleDrawAnimation(art, canvas, px, fgColor, bgColor, {
          introSeconds: 0,
          drawSeconds: 1.6,
          textColor,
        })
        cancelAnim = anim.cancel
        verifyTarget = anim.finishedCanvas
      } else {
        renderDoodleQrArtToCanvas(canvas, art, px, fgColor, bgColor, textColor)
      }

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setSingleVerify((prev) => ({ ...prev, checking: true }))
        try {
          const decoded = await verifyCanvasWithJsQr(verifyTarget)
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded })
          }
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded: null })
          }
        }
      }, 90)
      return () => {
        cancelAnim?.()
        window.clearTimeout(timer)
      }
    }

    if (mode === 'xray') {
      const layout = xrayLayoutResult.layout
      if (!layout || !xrayOcclusion) return
      renderEccXrayToCanvas(canvas, layout, px, {
        showXray,
        highlightBlock,
        fgColor,
        bgColor,
        occludedGrid: xrayOcclusion.grid,
        report: xrayOcclusion.report,
        logoRect: clampedLogoBox,
        logoImage: logoImgEl,
      })

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setSingleVerify((prev) => ({ ...prev, checking: true }))
        try {
          const verifyCanvas = document.createElement('canvas')
          renderEccXrayToCanvas(verifyCanvas, layout, 560, {
            showXray: false,
            highlightBlock: null,
            fgColor,
            bgColor,
            occludedGrid: xrayOcclusion.grid,
            report: xrayOcclusion.report,
            logoRect: clampedLogoBox,
            logoImage: logoImgEl,
          })
          const decoded = await verifyCanvasWithJsQr(verifyCanvas)
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded })
          }
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded: null })
          }
        }
      }, 140)
      return () => window.clearTimeout(timer)
    }

    if (mode === 'padding') {
      const layout = paddingLayoutResult.layout
      if (!layout || !paddingArtModel) return
      renderPaddingArtToCanvas(canvas, layout, paddingArtModel, px, {
        fgColor,
        bgColor,
        showPaddingHighlight,
        flashedCells: flashedEcCells,
      })

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setSingleVerify((prev) => ({ ...prev, checking: true }))
        try {
          const verifyCanvas = document.createElement('canvas')
          renderPaddingArtToCanvas(verifyCanvas, layout, paddingArtModel, 560, {
            fgColor,
            bgColor,
            showPaddingHighlight: false,
          })
          const decoded = await verifyCanvasWithJsQr(verifyCanvas)
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded })
          }
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded: null })
          }
        }
      }, 130)
      return () => window.clearTimeout(timer)
    }
  }, [
    mode,
    fgColor,
    bgColor,
    textColor,
    dualResult.pair,
    splitAxis,
    splitRatio,
    activeDualBias,
    activeArt,
    doodleReplayNonce,
    xrayLayoutResult.layout,
    xrayOcclusion,
    showXray,
    highlightBlock,
    clampedLogoBox,
    logoImgEl,
    paddingLayoutResult.layout,
    paddingArtModel,
    showPaddingHighlight,
    flashedEcCells,
  ])

  // ---- Coordinate Mapping & Direct Stage Manipulation ----
  const getQrCellFromPointer = (
    e: ReactPointerEvent<HTMLCanvasElement>,
    matrixSize: number,
    quiet = 1.25,
  ): { row: number; col: number } | null => {
    const canvas = stageCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const total = matrixSize + quiet * 2
    const gx = ((e.clientX - rect.left) / rect.width) * total - quiet
    const gy = ((e.clientY - rect.top) / rect.height) * total - quiet
    const col = Math.floor(gx)
    const row = Math.floor(gy)
    if (row < 0 || row >= matrixSize || col < 0 || col >= matrixSize) return null
    return { row, col }
  }

  const updateDualTiltFromPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    setLockedBias(null)
    setHoverTilt({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
      active: true,
    })
  }

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (mode === 'dual') {
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true
      updateDualTiltFromPointer(e)
      return
    }

    if (mode === 'xray' && xrayLayoutResult.layout) {
      const layout = xrayLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true

      if (xrayTool === 'logo') {
        const size = clampedLogoBox?.size ?? 9
        const nextRow = Math.max(
          0,
          Math.min(layout.size - size, pos.row - Math.floor(size / 2)),
        )
        const nextCol = Math.max(
          0,
          Math.min(layout.size - size, pos.col - Math.floor(size / 2)),
        )
        setLogoBox({ row: nextRow, col: nextCol, size })
      } else {
        const idx = pos.row * layout.size + pos.col
        const shouldAdd = !manualOcclusion.has(idx)
        xrayBrushValueRef.current = shouldAdd
        setManualOcclusion((prev) => {
          const next = new Set(prev)
          if (shouldAdd) next.add(idx)
          else next.delete(idx)
          return next
        })
      }
      return
    }

    if (mode === 'padding' && paddingLayoutResult.layout) {
      const layout = paddingLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      const idx = pos.row * layout.size + pos.col
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true
      if (layout.cells[idx]?.isEditablePadding) {
        const val: 0 | 1 = paddingPaintMode === 'dark' ? 1 : 0
        setPaddingOverrides((prev) => {
          const next = new Map(prev)
          next.set(idx, val)
          return next
        })
      }
    }
  }

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (mode === 'dual') {
      if (e.pointerType === 'mouse' || drawingRef.current) {
        updateDualTiltFromPointer(e)
      }
      return
    }

    if (mode === 'xray' && xrayLayoutResult.layout) {
      const layout = xrayLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (pos) {
        const cell = layout.cells[pos.row * layout.size + pos.col]
        if (cell) {
          setHoveredCell({
            row: cell.row,
            col: cell.col,
            reserved: cell.reserved,
            blockIndex: cell.blockIndex,
            codewordInBlock: cell.codewordInBlock,
            isEc: cell.isEcCodeword,
            isPadding: cell.isPadding,
            bitIndex: cell.bitIndex,
          })
        }
      } else {
        setHoveredCell(null)
      }
    }

    if (!drawingRef.current) return

    if (mode === 'xray' && xrayLayoutResult.layout) {
      const layout = xrayLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      if (xrayTool === 'logo') {
        const size = clampedLogoBox?.size ?? 9
        const nextRow = Math.max(
          0,
          Math.min(layout.size - size, pos.row - Math.floor(size / 2)),
        )
        const nextCol = Math.max(
          0,
          Math.min(layout.size - size, pos.col - Math.floor(size / 2)),
        )
        setLogoBox({ row: nextRow, col: nextCol, size })
      } else {
        const idx = pos.row * layout.size + pos.col
        const shouldAdd = xrayBrushValueRef.current
        setManualOcclusion((prev) => {
          if (shouldAdd && prev.has(idx)) return prev
          if (!shouldAdd && !prev.has(idx)) return prev
          const next = new Set(prev)
          if (shouldAdd) next.add(idx)
          else next.delete(idx)
          return next
        })
      }
      return
    }

    if (mode === 'padding' && paddingLayoutResult.layout) {
      const layout = paddingLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      const idx = pos.row * layout.size + pos.col
      if (layout.cells[idx]?.isEditablePadding) {
        const val: 0 | 1 = paddingPaintMode === 'dark' ? 1 : 0
        setPaddingOverrides((prev) => {
          if (prev.get(idx) === val) return prev
          const next = new Map(prev)
          next.set(idx, val)
          return next
        })
      }
    }
  }

  const endStagePointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (mode === 'dual' && e.pointerType !== 'mouse') {
      setHoverTilt({ x: 0, y: 0, active: false })
    }
  }

  // ---- Export Helpers ----
  const buildExportCanvas = (): HTMLCanvasElement | null => {
    const out = document.createElement('canvas')
    const exportPx = 1600

    if (mode === 'dual' && dualResult.pair) {
      renderDualQrToCanvas(out, dualResult.pair, exportPx, {
        axis: splitAxis,
        splitRatio: splitRatio / 100,
        previewBias: 0,
        fgColor,
        bgColor,
      })
      return out
    }

    if (isArtMode && activeArt) {
      renderDoodleQrArtToCanvas(out, activeArt, exportPx, fgColor, bgColor, textColor)
      return out
    }

    if (mode === 'xray' && xrayLayoutResult.layout && xrayOcclusion) {
      renderEccXrayToCanvas(out, xrayLayoutResult.layout, exportPx, {
        showXray: exportWithXray,
        highlightBlock: null,
        fgColor,
        bgColor,
        occludedGrid: xrayOcclusion.grid,
        report: xrayOcclusion.report,
        logoRect: clampedLogoBox,
        logoImage: logoImgEl,
      })
      return out
    }

    if (mode === 'padding' && paddingLayoutResult.layout && paddingArtModel) {
      renderPaddingArtToCanvas(out, paddingLayoutResult.layout, paddingArtModel, exportPx, {
        fgColor,
        bgColor,
        showPaddingHighlight: false,
      })
      return out
    }

    return null
  }

  const buildExportFilename = (ext: string): string =>
    isArtMode ? `cursed-qr-${mode}-${activeArtSeed}.${ext}` : `cursed-qr-${mode}.${ext}`

  const handleDownloadPng = async () => {
    const out = buildExportCanvas()
    if (!out) return
    const blob = await canvasToBlob(out, 'image/png', 1)
    downloadBlob(blob, buildExportFilename('png'), { brand: true })
  }

  const handleCopyPng = async () => {
    const out = buildExportCanvas()
    if (!out) return
    try {
      const blobPromise = canvasToBlob(out, 'image/png', 1)
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blobPromise }),
        ])
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
        return
      }
      const blob = await blobPromise
      downloadBlob(blob, buildExportFilename('png'), { brand: true })
    } catch {
      const blob = await canvasToBlob(out, 'image/png', 1)
      downloadBlob(blob, buildExportFilename('png'), { brand: true })
    }
  }

  const handleDownloadSvg = () => {
    if (mode === 'dual' && dualResult.pair) {
      const svg = buildDualQrSvg(dualResult.pair, {
        axis: splitAxis,
        splitRatio: splitRatio / 100,
        fgColor,
        bgColor,
      })
      downloadBlob(
        new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
        buildExportFilename('svg'),
        { brand: true },
      )
      return
    }
    if (isArtMode && activeArt) {
      const svg = buildDoodleQrSvg(activeArt, fgColor, bgColor, 1600, textColor)
      downloadBlob(
        new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
        buildExportFilename('svg'),
        { brand: true },
      )
      return
    }
    if (mode === 'padding' && paddingArtModel) {
      const svg = buildMatrixSvg(paddingArtModel, fgColor, bgColor)
      downloadBlob(
        new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
        buildExportFilename('svg'),
        { brand: true },
      )
    }
  }

  const handleDownloadVideo = async () => {
    const art = activeArt
    if (!isArtMode || !art || videoExport.busy) return
    const runId = ++videoRunIdRef.current
    setVideoExport({ busy: true, progress: 0, error: null })
    try {
      const res = await exportDoodleDrawVideo({
        art,
        fgColor,
        bgColor,
        textColor,
        side: 1080,
        fps: 30,
        introSeconds: 0.35,
        drawSeconds: 5.5,
        holdSeconds: 0,
        onProgress: (ratio) => {
          if (runId !== videoRunIdRef.current) return
          setVideoExport((prev) => ({
            ...prev,
            progress: Math.min(99, Math.round(ratio * 100)),
          }))
        },
        isActive: () => runId === videoRunIdRef.current,
      })
      if (runId !== videoRunIdRef.current) return
      if (!res) {
        setVideoExport({ busy: false, progress: 0, error: copy.videoUnsupported })
        return
      }
      downloadBlob(res.blob, buildExportFilename(res.ext), { brand: true })
      setVideoExport({ busy: false, progress: 100, error: null })
    } catch {
      if (runId === videoRunIdRef.current) {
        setVideoExport({ busy: false, progress: 0, error: copy.videoUnsupported })
      }
    }
  }

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current)
      logoUrlRef.current = url
      setLogoImgUrl(url)
      setLogoImgEl(img)
      if (!logoBox && xrayLayoutResult.layout) {
        const s = 9
        const mid = Math.floor((xrayLayoutResult.layout.size - s) / 2)
        setLogoBox({ row: mid, col: mid, size: s })
      }
    }
    img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
  }

  const surgicalKillCount = xrayLayoutResult.layout
    ? (xrayLayoutResult.layout.blocks[0]?.maxCorrectable ?? 8) + 1
    : 9

  const editablePaddingCells = useMemo(() => {
    const layout = paddingLayoutResult.layout
    if (!layout) return 0
    let count = 0
    for (let i = 0; i < layout.cells.length; i++) {
      if (layout.cells[i].isEditablePadding) count++
    }
    return count
  }, [paddingLayoutResult.layout])

  // Stage health state drives viewfinder corner bracket colors & ambient alarm aura!
  const isSingleBusy = singleVerify.checking || isArtComputing

  const isStageDanger =
    Boolean(activeError) ||
    (mode === 'xray' &&
      Boolean(xrayOcclusion && !xrayOcclusion.report.allBlocksSafe)) ||
    (mode !== 'dual' && !isSingleBusy && singleVerify.decoded === null)

  const isStageHealthy =
    !activeError &&
    ((mode === 'dual' && Boolean(dualVerify.left && dualVerify.right)) ||
      (mode !== 'dual' && !isSingleBusy && Boolean(singleVerify.decoded)))

  // 3D Tilt transform for Dual-Scan physical card illusion
  const tiltTransform = useMemo(() => {
    if (mode !== 'dual') return undefined
    const biasFrac = activeDualBias / 100
    if (biasFrac === 0 && !hoverTilt.active) {
      return 'perspective(1100px) rotateX(0deg) rotateY(0deg)'
    }
    if (splitAxis === 'vertical') {
      const rotY = biasFrac * 15
      const rotX = hoverTilt.active ? -hoverTilt.y * 4 : 0
      return `perspective(1100px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`
    }
    const rotX = -biasFrac * 15
    const rotY = hoverTilt.active ? hoverTilt.x * 4 : 0
    return `perspective(1100px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`
  }, [mode, activeDualBias, hoverTilt, splitAxis])

  const activePhoneToast = useMemo(() => {
    if (mode !== 'dual') return null
    if (activeDualBias <= -25) {
      return { side: 'A' as const, text: leftPayload.trim() || copy.dualPlaceholderA }
    }
    if (activeDualBias >= 25) {
      return { side: 'B' as const, text: rightPayload.trim() || copy.dualPlaceholderB }
    }
    return null
  }, [mode, activeDualBias, leftPayload, rightPayload, copy.dualPlaceholderA, copy.dualPlaceholderB])

  const exhibitStamp =
    mode === 'dual'
      ? copy.exhibitDual
      : mode === 'doodle'
        ? copy.exhibitDoodle(doodleSeed)
        : mode === 'riddle'
          ? copy.exhibitRiddle(riddleSeed)
          : mode === 'xray'
            ? copy.exhibitXray
            : copy.exhibitPadding

  const bracketColorClass = isStageDanger
    ? 'border-[var(--pt-danger)]'
    : isStageHealthy
      ? 'border-[var(--pt-success)]'
      : 'border-[var(--pt-accent)]'

  const supportsSvgExport =
    mode === 'dual' || mode === 'doodle' || mode === 'riddle' || mode === 'padding'

  const modeTabs: Array<{
    id: LabMode
    num: string
    label: string
    icon: typeof SplitSquareHorizontal
    wide?: boolean
  }> = [
    { id: 'doodle', num: '01', label: copy.modeDoodle, icon: Dices },
    { id: 'dual', num: '02', label: copy.modeDual, icon: SplitSquareHorizontal },
    { id: 'xray', num: '03', label: copy.modeXray, icon: ScanLine },
    { id: 'padding', num: '04', label: copy.modePadding, icon: Grid2x2 },
    { id: 'riddle', num: '05', label: copy.modeRiddle, icon: HelpCircle, wide: true },
  ]

  const isCustomTextColor =
    textColor !== null &&
    !copy.textColorPresets.some((p) => p.hex.toLowerCase() === textColor.toLowerCase())

  const textColorSwatchBar = (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      <span className="mr-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
        {copy.textColorLabel}
      </span>

      <button
        type="button"
        onClick={() => setTextColor(null)}
        aria-label={copy.textColorMatchInk}
        aria-pressed={textColor === null}
        title={copy.textColorMatchInk}
        className={cn(
          'relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110',
          textColor === null
            ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35 ring-offset-1 ring-offset-[var(--pt-surface)]'
            : 'border-[var(--pt-border)]',
        )}
        style={{ backgroundColor: fgColor }}
      >
        {textColor === null && (
          <Check
            className="h-3 w-3"
            style={{ color: isLightHex(fgColor) ? '#111114' : '#FFFFFF' }}
          />
        )}
      </button>

      {copy.textColorPresets.map((preset) => {
        const active = textColor?.toLowerCase() === preset.hex.toLowerCase()
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => setTextColor(preset.hex)}
            aria-label={preset.label}
            aria-pressed={active}
            title={preset.label}
            className={cn(
              'relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110',
              active
                ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35 ring-offset-1 ring-offset-[var(--pt-surface)]'
                : 'border-black/15 dark:border-white/15',
            )}
            style={{ backgroundColor: preset.hex }}
          >
            {active && <Check className="h-3 w-3 text-white" />}
          </button>
        )
      })}

      <label
        title={copy.textColorCustom}
        className={cn(
          'relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-110 focus-within:ring-2 focus-within:ring-[var(--pt-accent)]',
          isCustomTextColor
            ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35 ring-offset-1 ring-offset-[var(--pt-surface)]'
            : 'border-[var(--pt-border)]',
        )}
        style={{
          background:
            isCustomTextColor && textColor
              ? textColor
              : 'conic-gradient(#dc2626, #d97706, #059669, #2563eb, #7c3aed, #dc2626)',
        }}
      >
        <input
          type="color"
          aria-label={copy.textColorCustom}
          value={textColor ?? fgColor}
          onChange={(e) => setTextColor(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {isCustomTextColor && textColor && (
          <Check
            className="pointer-events-none h-3 w-3"
            style={{ color: isLightHex(textColor) ? '#111114' : '#FFFFFF' }}
          />
        )}
      </label>
    </div>
  )

  const consoleTop = (
    <div className="space-y-3">
      {/* 2x2 Tactile Exhibit Mode Switcher */}
      <div
        role="tablist"
        className="grid grid-cols-2 gap-1.5"
      >
        {modeTabs.map((tab) => {
          const Icon = tab.icon
          const active = mode === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(tab.id)
                setLockedBias(null)
                setHoverTilt({ x: 0, y: 0, active: false })
                if (tab.id === 'riddle') setPeekRiddleAnswer(false)
                syncLabStyleToUrl(tab.id)
              }}
              className={cn(
                'flex cursor-pointer items-center gap-2 border px-2.5 py-2 text-left text-xs font-bold transition-all',
                tab.wide && 'col-span-2',
                active
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* MODE-SPECIFIC INPUTS & QUICK SHOWCASE PRESETS */}
      <div className="space-y-2.5">
        {/* MODE 1: Stacked Magnetic Dual-Link Inputs + Story Presets */}
        {mode === 'dual' && (
          <>
            <div
              className="space-y-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex items-center gap-2 rounded-lg bg-[var(--pt-surface)] px-2 py-0.5">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--pt-accent)] pt-mono text-[0.75rem] font-black text-[var(--pt-accent-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.sideALabel}
                </span>
                <input
                  type="text"
                  value={leftPayload}
                  onChange={(e) => setLeftPayload(e.target.value)}
                  placeholder={copy.dualPlaceholderA}
                  aria-label="Left payload"
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {leftPayload && (
                  <button
                    type="button"
                    onClick={() => setLeftPayload('')}
                    aria-label="Clear A"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-[var(--pt-surface)] px-2 py-0.5">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--pt-accent-2)] pt-mono text-[0.75rem] font-black text-white"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.sideBLabel}
                </span>
                <input
                  type="text"
                  value={rightPayload}
                  onChange={(e) => setRightPayload(e.target.value)}
                  placeholder={copy.dualPlaceholderB}
                  aria-label="Right payload"
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {rightPayload && (
                  <button
                    type="button"
                    onClick={() => setRightPayload('')}
                    aria-label="Clear B"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLeftPayload(rightPayload)
                    setRightPayload(leftPayload)
                  }}
                  title={copy.swapPayloads}
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {copy.dualPresets.map((preset) => {
                const active =
                  leftPayload === preset.left && rightPayload === preset.right
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setLeftPayload(preset.left)
                      setRightPayload(preset.right)
                      setLockedBias(null)
                    }}
                    className={cn(
                      'cursor-pointer truncate border px-2.5 py-1.5 pt-mono text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {/* MODE 2: URL + Direct Text-As-QR Input + Random Seed + 4 True Ink-IS-QR Styles */}
        {mode === 'doodle' && (
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <div
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                <input
                  type="text"
                  value={doodlePayload}
                  onChange={(e) => setDoodlePayload(e.target.value)}
                  placeholder={copy.payloadPlaceholder}
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {doodlePayload && (
                  <button
                    type="button"
                    onClick={() => setDoodlePayload('')}
                    aria-label="Clear URL"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <Type className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <input
                  type="text"
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  placeholder={copy.overlayTextPlaceholder}
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {overlayText && (
                  <button
                    type="button"
                    onClick={() => setOverlayText('')}
                    aria-label="Clear text"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="primary"
                className="flex-1 py-2.5"
                onClick={() => {
                  const next = randomSeed()
                  setDoodleSeed(next)
                  setDoodleSeedDraft(String(next))
                }}
              >
                <Dices className="h-4 w-4" />
                <span className="pt-mono">{copy.randomizeDoodle(doodleSeed)}</span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                className="shrink-0 px-2.5 py-2.5"
                disabled={!activeArt || isArtComputing}
                title={copy.replayDraw}
                aria-label={copy.replayDraw}
                onClick={() => setDoodleReplayNonce((n) => n + 1)}
              >
                <Play className="h-4 w-4" />
              </ToolButton>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setOverlayText('')}
                className={cn(
                  'cursor-pointer border px-2 py-1 pt-mono text-xs font-semibold transition-colors',
                  overlayText.trim() === ''
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {copy.doodlePureChip}
              </button>
              {copy.doodleSampleChips.map((sample) => {
                const active = overlayText.trim() === sample
                return (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setOverlayText(sample)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {sample}
                  </button>
                )
              })}
            </div>

            {overlayText.trim().length > 0 && textColorSwatchBar}
          </div>
        )}

        {/* MODE 3: URL + 40C3 3-Act Narrative Theater Buttons */}
        {mode === 'xray' && (
          <div className="space-y-2.5">
            <div
              className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
              <input
                type="text"
                value={xrayPayload}
                onChange={(e) => setXrayPayload(e.target.value)}
                placeholder={copy.payloadPlaceholder}
                className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
              />
              {xrayPayload && (
                <button
                  type="button"
                  onClick={() => setXrayPayload('')}
                  aria-label="Clear URL"
                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <ToolButton
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => {
                  if (!xrayLayoutResult.layout) return
                  setLogoBox(null)
                  setShowXray(true)
                  const grid = buildSurgicalKillOcclusion(xrayLayoutResult.layout)
                  const s = new Set<number>()
                  for (let i = 0; i < grid.length; i++) if (grid[i]) s.add(i)
                  setManualOcclusion(s)
                }}
              >
                <Skull className="h-3.5 w-3.5 shrink-0 text-[var(--pt-danger)]" />
                <span className="truncate">{copy.surgicalKillBtn(surgicalKillCount)}</span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => {
                  if (!xrayLayoutResult.layout) return
                  setLogoBox(null)
                  setShowXray(true)
                  const grid = buildSafeSpreadOcclusion(xrayLayoutResult.layout)
                  const s = new Set<number>()
                  for (let i = 0; i < grid.length; i++) if (grid[i]) s.add(i)
                  setManualOcclusion(s)
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                <span className="truncate">{copy.safeSpreadBtn(surgicalKillCount)}</span>
              </ToolButton>

              <ToolButton
                variant="primary"
                size="sm"
                className="col-span-2 w-full justify-center"
                onClick={() => {
                  if (!xrayLayoutResult.layout) return
                  setManualOcclusion(new Set())
                  const s = clampedLogoBox?.size ?? 9
                  const best = findSafestLogoPosition(xrayLayoutResult.layout, s)
                  setLogoBox({ row: best.row, col: best.col, size: s })
                  setXrayTool('logo')
                }}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{copy.autoSafeLogoBtn}</span>
              </ToolButton>
            </div>
          </div>
        )}

        {/* MODE 4: URL + 2x2 Instant Zero-ECC Pixel Stamps */}
        {mode === 'padding' && (
          <div className="space-y-2.5">
            <div
              className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
              <input
                type="text"
                value={paddingPayload}
                onChange={(e) => {
                  setPaddingPayload(e.target.value)
                  setPaddingOverrides(new Map())
                }}
                placeholder={copy.payloadPlaceholder}
                className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
              />
              {paddingPayload && (
                <button
                  type="button"
                  onClick={() => {
                    setPaddingPayload('')
                    setPaddingOverrides(new Map())
                  }}
                  aria-label="Clear URL"
                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'heart', label: copy.padPresetHeart },
                  { id: 'invader', label: copy.padPresetInvader },
                  { id: 'smile', label: copy.padPresetSmile },
                  { id: 'checker', label: copy.padPresetChecker },
                ] as const
              ).map((stamp) => (
                <button
                  key={stamp.id}
                  type="button"
                  disabled={editablePaddingCells === 0}
                  onClick={() => {
                    if (!paddingLayoutResult.layout) return
                    setPaddingOverrides(
                      buildPaddingStampOverrides(paddingLayoutResult.layout, stamp.id),
                    )
                  }}
                  className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)] disabled:opacity-40"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Sparkles className="mr-1 inline h-3 w-3 text-[var(--pt-accent)]" />
                  {stamp.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MODE 5: Riddle QR (Riddle handwritten in QR -> Answer revealed on scan) */}
        {mode === 'riddle' && (
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <div
                className="flex items-start gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <HelpCircle className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <textarea
                  rows={2}
                  value={riddleQuestion}
                  onChange={(e) => setRiddleQuestion(e.target.value)}
                  placeholder={defaultRiddlePreset.riddle}
                  aria-label={copy.riddleQuestionPlaceholder}
                  className="w-full min-w-0 resize-none bg-transparent pt-mono text-xs leading-relaxed text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {riddleQuestion && (
                  <button
                    type="button"
                    onClick={() => setRiddleQuestion('')}
                    aria-label="Clear riddle"
                    className="mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                <input
                  type={hideRiddleAnswer ? 'password' : 'text'}
                  value={riddleAnswer}
                  onChange={(e) => setRiddleAnswer(e.target.value)}
                  placeholder={
                    hideRiddleAnswer ? '••••••••' : defaultRiddlePreset.answer
                  }
                  aria-label={copy.riddleAnswerPlaceholder}
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setHideRiddleAnswer((v) => !v)}
                  title={hideRiddleAnswer ? copy.riddleShowAnswer : copy.riddleHideAnswer}
                  aria-label={hideRiddleAnswer ? copy.riddleShowAnswer : copy.riddleHideAnswer}
                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                >
                  {hideRiddleAnswer ? (
                    <EyeOff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
                {riddleAnswer && (
                  <button
                    type="button"
                    onClick={() => setRiddleAnswer('')}
                    aria-label="Clear answer"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {textColorSwatchBar}

            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="primary"
                className="flex-1 py-2.5"
                onClick={() => {
                  const total = copy.riddlePresets.length
                  const curIdx = riddlePresetIdx % total
                  const nextIdx =
                    total > 1
                      ? (curIdx + 1 + Math.floor(Math.random() * (total - 1))) % total
                      : 0
                  const picked = copy.riddlePresets[nextIdx]
                  const nextSeed = randomSeed()
                  setRiddlePresetIdx(nextIdx)
                  setRiddleQuestion(picked.riddle)
                  setRiddleAnswer(picked.answer)
                  setRiddleSeed(nextSeed)
                  setRiddleSeedDraft(String(nextSeed))
                  setPeekRiddleAnswer(false)
                }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="pt-mono">{copy.riddleNextBtn}</span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                className="shrink-0 px-2.5 py-2.5"
                title={copy.riddleShuffleStyleBtn(riddleSeed)}
                aria-label={copy.riddleShuffleStyleBtn(riddleSeed)}
                onClick={() => {
                  const next = randomSeed()
                  setRiddleSeed(next)
                  setRiddleSeedDraft(String(next))
                }}
              >
                <Dices className="h-4 w-4" />
              </ToolButton>

              <ToolButton
                variant="secondary"
                className="shrink-0 px-2.5 py-2.5"
                disabled={!activeArt || isArtComputing}
                title={copy.replayDraw}
                aria-label={copy.replayDraw}
                onClick={() => setDoodleReplayNonce((n) => n + 1)}
              >
                <Play className="h-4 w-4" />
              </ToolButton>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {copy.riddlePresets.slice(0, 4).map((preset, idx) => {
                const active =
                  effectiveRiddleQuestion === preset.riddle &&
                  effectiveRiddleAnswer === preset.answer
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setRiddlePresetIdx(idx)
                      setRiddleQuestion(preset.riddle)
                      setRiddleAnswer(preset.answer)
                      setPeekRiddleAnswer(false)
                      setRiddleInstantNonce((n) => n + 1)
                    }}
                    className={cn(
                      'cursor-pointer truncate border px-2.5 py-1.5 pt-mono text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="relative mx-auto max-w-[1100px] overflow-x-clip py-1">
      {/* Hidden Logo File Input */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleLogoUpload(f)
          e.target.value = ''
        }}
      />

      <div
        className={
          filmMode
            ? 'mx-auto max-w-[740px]'
            : 'grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_352px] 2xl:grid-cols-[minmax(0,1fr)_368px]'
        }
      >
        {/* ==================== LEFT: GIANT OPTICAL BENCH VIEWFINDER ==================== */}
        <div className="relative min-w-0">
        {/* Dynamic Mood-Shifting Chromatic Stage Aura */}
        {mode === 'dual' ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[360px] w-[420px] -translate-x-[72%] -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-300"
              style={{
                backgroundColor: 'var(--pt-accent)',
                opacity: activeDualBias < -20 ? 0.24 : 0.11,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[360px] w-[420px] -translate-x-[28%] -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-300"
              style={{
                backgroundColor: 'var(--pt-accent-2)',
                opacity: activeDualBias > 20 ? 0.24 : 0.11,
              }}
            />
          </>
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[380px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-all duration-300"
            style={{
              backgroundColor: isStageDanger
                ? 'var(--pt-danger)'
                : mode === 'padding'
                  ? 'var(--pt-success)'
                  : isArtMode
                    ? 'var(--pt-accent)'
                    : 'var(--pt-success)',
              opacity: isStageDanger ? 0.2 : 0.13,
            }}
          />
        )}

        {/* Optical Bench Housing */}
        <div
          className="relative flex flex-col items-center border border-[var(--pt-border)] bg-[var(--pt-surface)]/92 px-3.5 py-3.5 shadow-[0_24px_64px_rgba(0,0,0,0.13)] backdrop-blur-md sm:px-6 sm:py-5"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          {/* Top Viewfinder HUD Strip */}
          <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  isStageDanger
                    ? 'bg-[var(--pt-danger)]'
                    : isStageHealthy
                      ? 'bg-[var(--pt-success)]'
                      : 'bg-[var(--pt-accent)]',
                )}
              />
              <span className="pt-mono text-xs font-extrabold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
                {exhibitStamp}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Live Scanner Verification HUD Badge */}
              {mode === 'dual' ? (
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-0.5 pt-mono text-[0.75rem] font-bold',
                      dualVerify.left && dualVerify.right
                        ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                        : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>
                      A {dualVerify.left ? '✓' : '…'} · B {dualVerify.right ? '✓' : '…'}
                    </span>
                  </span>
                  {dualResult.pair && (
                    <span className="hidden pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] sm:inline">
                      {copy.dualSharedMeta(
                        dualResult.pair.matchPercent,
                        dualResult.pair.maskPattern,
                      )}
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-0.5 pt-mono text-[0.75rem] font-extrabold tracking-wide',
                      isSingleBusy
                        ? 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                        : singleVerify.decoded
                          ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                          : 'bg-[var(--pt-danger)]/15 text-[var(--pt-danger)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {isSingleBusy ? (
                      <ScanLine className="h-3 w-3" />
                    ) : singleVerify.decoded ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    <span>
                      {isSingleBusy
                        ? copy.verifying
                        : singleVerify.decoded
                          ? copy.scanVerified
                          : copy.scanFailed}
                    </span>
                  </span>

                  {mode === 'padding' && (
                    <span
                      className="hidden bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)] sm:inline-block"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.padZeroEccBadge}
                    </span>
                  )}

                  {mode === 'xray' && xrayOcclusion && (
                    <span className="hidden pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] sm:inline">
                      {copy.xrayAreaSummary(
                        xrayOcclusion.report.totalDamagedModules,
                        xrayOcclusion.report.areaPercent.toFixed(1),
                      )}
                    </span>
                  )}
                </div>
              )}

              <ToolButton
                variant={filmMode ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setFilmMode((v) => !v)}
              >
                {filmMode ? (
                  <Minimize2 className="h-3 w-3" />
                ) : (
                  <Film className="h-3 w-3 text-[var(--pt-accent)]" />
                )}
                <span>{filmMode ? copy.exitFilmMode : copy.filmMode}</span>
              </ToolButton>
            </div>
          </div>

          {/* Floating Simulated Phone Scanner Toast (Mode 1 Dual-Scan!) */}
          <div className="mb-2 flex min-h-[28px] items-center justify-center">
            {mode === 'dual' && activePhoneToast ? (
              <div
                className={cn(
                  'inline-flex max-w-full items-center gap-2 px-3 py-1 pt-mono text-xs font-bold text-white shadow-md transition-all',
                  activePhoneToast.side === 'A'
                    ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'bg-[var(--pt-accent-2)] text-white',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{activePhoneToast.text}</span>
              </div>
            ) : mode === 'padding' && lastRecalcCount > 0 && flashedEcCells ? (
              <div
                className="inline-flex items-center gap-1.5 bg-[var(--pt-accent-2)]/15 px-3 py-0.5 pt-mono text-xs font-bold text-[var(--pt-accent-2)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.padRecalcPulse(lastRecalcCount)}</span>
              </div>
            ) : mode === 'xray' &&
              xrayOcclusion &&
              xrayOcclusion.report.finderDamagedCount > 0 ? (
              <div
                className="inline-flex items-center gap-1.5 bg-[var(--pt-danger)]/15 px-3 py-0.5 pt-mono text-xs font-bold text-[var(--pt-danger)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{copy.xrayFinderWarn}</span>
              </div>
            ) : (
              <span className="text-center text-xs text-[var(--pt-ink-muted)]">
                {mode === 'dual'
                  ? copy.dualHoverHint
                  : mode === 'doodle'
                    ? copy.doodleHint
                    : mode === 'riddle'
                      ? copy.riddleHint
                      : mode === 'xray'
                        ? copy.xrayHoverHint
                        : editablePaddingCells > 0
                          ? copy.padDrawHint
                          : copy.padLowSpaceWarn}
              </span>
            )}
          </div>

          {/* VIEWFINDER FRAME WITH L-BRACKETS + PHYSICAL QR CANVAS */}
          <div
            className="relative mx-auto flex items-center justify-center p-1.5 sm:p-2"
            style={{
              width: filmMode
                ? 'min(100%, clamp(320px, calc(100dvh - 210px), 620px))'
                : 'min(100%, clamp(300px, calc(100dvh - 280px), 548px))',
            }}
          >
            {/* 4 Precision Viewfinder Corner Brackets */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-0 left-0 h-5 w-5 border-t-2 border-l-2 transition-colors duration-200',
                bracketColorClass,
              )}
              style={{ borderTopLeftRadius: '6px' }}
            />
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-0 right-0 h-5 w-5 border-t-2 border-r-2 transition-colors duration-200',
                bracketColorClass,
              )}
              style={{ borderTopRightRadius: '6px' }}
            />
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 transition-colors duration-200',
                bracketColorClass,
              )}
              style={{ borderBottomLeftRadius: '6px' }}
            />
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 transition-colors duration-200',
                bracketColorClass,
              )}
              style={{ borderBottomRightRadius: '6px' }}
            />

            {activeError ? (
              <div
                role="alert"
                className="flex aspect-square w-full max-w-[380px] flex-col items-center justify-center gap-2 border border-dashed border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-6 text-center text-xs text-[var(--pt-danger)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <AlertTriangle className="h-6 w-6" />
                <span>{activeError}</span>
              </div>
            ) : (
              <div
                className="relative w-full transition-transform duration-150 ease-out will-change-transform"
                style={{ transform: tiltTransform }}
              >
                <canvas
                  ref={stageCanvasRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={endStagePointer}
                  onPointerCancel={endStagePointer}
                  onPointerLeave={() => {
                    setHoveredCell(null)
                    if (mode === 'dual') {
                      setHoverTilt({ x: 0, y: 0, active: false })
                    }
                  }}
                  className={cn(
                    'block aspect-square w-full touch-none select-none border border-[var(--pt-border)] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.16)] transition-opacity duration-200',
                    mode === 'dual' && 'cursor-ew-resize',
                    mode === 'xray' &&
                      (xrayTool === 'logo' ? 'cursor-move' : 'cursor-crosshair'),
                    mode === 'padding' && 'cursor-pointer',
                    isArtMode && !activeArt && 'opacity-0',
                    isArtMode && activeArt && isArtComputing && 'opacity-65',
                  )}
                  style={{
                    borderRadius: 'var(--pt-radius-input)',
                    imageRendering: isArtMode ? 'auto' : 'pixelated',
                  }}
                />

                {/* Smooth QR Finder Skeleton while initial Doodle / Riddle QR is generating (zero blank white flash) */}
                {isArtMode && !activeArt && (
                  <div
                    aria-live="polite"
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center border border-[var(--pt-border)] bg-white p-7 shadow-[0_20px_50px_rgba(0,0,0,0.12)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="relative h-full w-full">
                      <div className="absolute top-0 left-0 h-[22%] w-[22%] animate-pulse rounded-lg border-[5px] border-neutral-900/18 p-[4%]">
                        <div className="h-full w-full rounded-sm bg-neutral-900/18" />
                      </div>
                      <div className="absolute top-0 right-0 h-[22%] w-[22%] animate-pulse rounded-lg border-[5px] border-neutral-900/18 p-[4%]">
                        <div className="h-full w-full rounded-sm bg-neutral-900/18" />
                      </div>
                      <div className="absolute bottom-0 left-0 h-[22%] w-[22%] animate-pulse rounded-lg border-[5px] border-neutral-900/18 p-[4%]">
                        <div className="h-full w-full rounded-sm bg-neutral-900/18" />
                      </div>
                      <div className="absolute right-[14%] bottom-[14%] h-[14%] w-[14%] animate-pulse rounded-md border-[4px] border-neutral-900/14 p-[3.5%]">
                        <div className="h-full w-full rounded-xs bg-neutral-900/14" />
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span
                          className="inline-flex items-center gap-1.5 bg-neutral-900/8 px-3 py-1.5 pt-mono text-xs font-semibold text-neutral-600"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          <Sparkles className="h-3.5 w-3.5 animate-pulse text-[var(--pt-accent)]" />
                          <span>
                            {mode === 'riddle'
                              ? copy.riddleGenerating
                              : copy.doodleGenerating}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Subtle regenerating pill when updating an already-visible Doodle / Riddle QR */}
                {isArtMode && activeArt && isArtComputing && (
                    <div
                      aria-live="polite"
                      className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 bg-black/75 px-2.5 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-sm"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Sparkles className="h-3 w-3 animate-pulse" />
                      <span>
                        {mode === 'riddle'
                          ? copy.riddleGenerating
                          : copy.doodleGenerating}
                      </span>
                    </div>
                  )}

                {/* Subtle Specular Optical Sheen on 3D Dual Tilt */}
                {mode === 'dual' && Math.abs(activeDualBias) > 10 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div
                      className="h-full w-full"
                      style={{
                        background:
                          activeDualBias < 0
                            ? 'linear-gradient(115deg, rgba(255,255,255,0.22) 0%, transparent 55%)'
                            : 'linear-gradient(245deg, rgba(255,255,255,0.22) 0%, transparent 55%)',
                      }}
                    />
                  </div>
                )}

                {/* Floating Pixel Microscope HUD (Mode 3 X-Ray Hover) */}
                {mode === 'xray' && hoveredCell && (
                  <div
                    className="pointer-events-none absolute bottom-2.5 left-2.5 max-w-[90%] truncate bg-black/78 px-2.5 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    R{hoveredCell.row}·C{hoveredCell.col} ·{' '}
                    {hoveredCell.reserved
                      ? copy.cellReserved
                      : `B#${hoveredCell.blockIndex} · Byte ${hoveredCell.codewordInBlock} (${
                          hoveredCell.isEc
                            ? copy.cellEc
                            : hoveredCell.isPadding
                              ? copy.cellPadding
                              : copy.cellData
                        })`}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        </div>

        {/* ==================== RIGHT: TACTILE HARDWARE CONSOLE ==================== */}
        {!filmMode && (
          <aside className="mx-auto w-full max-w-[560px] min-w-0 xl:sticky xl:top-4 xl:mx-0 xl:max-w-none">
            <div
              className="space-y-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[0_14px_38px_rgba(0,0,0,0.08)] sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {consoleTop}

              {/* Mode-Specific Direct Control Deck */}
              {mode !== 'doodle' && (
              <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                {/* MODE 1: Tilt Lock + Axis Toggle */}
                {mode === 'dual' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div
                        className="inline-flex items-center gap-0.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-0.5"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {[
                          { label: copy.tiltLeft, val: -100 },
                          { label: copy.tiltDual, val: 0 },
                          { label: copy.tiltRight, val: 100 },
                        ].map((btn) => {
                          const active =
                            (btn.val === 0 && activeDualBias === 0) ||
                            (btn.val < 0 && activeDualBias <= -50) ||
                            (btn.val > 0 && activeDualBias >= 50)
                          return (
                            <button
                              key={btn.val}
                              type="button"
                              onClick={() =>
                                setLockedBias(btn.val === 0 ? null : btn.val)
                              }
                              className={cn(
                                'cursor-pointer px-2.5 py-1 pt-mono text-xs font-bold transition-colors',
                                active
                                  ? btn.val > 0
                                    ? 'bg-[var(--pt-accent-2)] text-white'
                                    : 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-pill)' }}
                            >
                              {btn.label}
                            </button>
                          )
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSplitAxis((a) =>
                            a === 'vertical' ? 'horizontal' : 'vertical',
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {splitAxis === 'vertical' ? (
                          <ArrowLeftRight className="h-3 w-3 text-[var(--pt-accent)]" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-[var(--pt-accent)]" />
                        )}
                        <span>
                          {splitAxis === 'vertical'
                            ? copy.axisVertical
                            : copy.axisHorizontal}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                      {copy.dualFilmTip}
                    </p>
                  </div>
                )}

                {/* MODE 3: 2-Column RS Block Battery Grid + Tools */}
                {mode === 'xray' && xrayOcclusion && (
                  <div className="space-y-2.5">
                    <div className="grid max-h-[168px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                      {xrayOcclusion.report.blocks.map((b) => {
                        const pct = Math.min(100, Math.round(b.ratio * 100))
                        return (
                          <button
                            key={b.blockIndex}
                            type="button"
                            onMouseEnter={() => setHighlightBlock(b.blockIndex)}
                            onMouseLeave={() => setHighlightBlock(null)}
                            onClick={() =>
                              setHighlightBlock((cur) =>
                                cur === b.blockIndex ? null : b.blockIndex,
                              )
                            }
                            className={cn(
                              'flex cursor-pointer flex-col gap-1 border px-2 py-1.5 text-left transition-all',
                              b.status === 'broken'
                                ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/12'
                                : b.status === 'warning'
                                  ? 'border-amber-500/70 bg-amber-500/10'
                                  : highlightBlock === b.blockIndex
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem] font-bold">
                              <span className="text-[var(--pt-ink)]">B{b.blockIndex}</span>
                              <span
                                className={cn(
                                  b.status === 'broken'
                                    ? 'text-[var(--pt-danger)]'
                                    : b.status === 'warning'
                                      ? 'text-amber-500'
                                      : 'text-[var(--pt-success)]',
                                )}
                              >
                                {b.damagedCodewords}/{b.maxCorrectable}
                              </span>
                            </div>
                            <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-[width] duration-150',
                                  b.status === 'broken'
                                    ? 'bg-[var(--pt-danger)]'
                                    : b.status === 'warning'
                                      ? 'bg-amber-500'
                                      : 'bg-[var(--pt-success)]',
                                )}
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant={xrayTool === 'logo' ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => {
                            setXrayTool('logo')
                            if (!logoBox && xrayLayoutResult.layout) {
                              const s = 9
                              const mid = Math.floor((xrayLayoutResult.layout.size - s) / 2)
                              setLogoBox({ row: mid, col: mid, size: s })
                            }
                          }}
                        >
                          <Move className="h-3.5 w-3.5" />
                          <span>{copy.xrayToolLogo}</span>
                        </ToolButton>

                        <ToolButton
                          variant={xrayTool === 'brush' ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setXrayTool('brush')}
                        >
                          <Brush className="h-3.5 w-3.5" />
                          <span>{copy.xrayToolBrush}</span>
                        </ToolButton>
                      </div>

                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant={showXray ? 'secondary' : 'ghost'}
                          size="sm"
                          onClick={() => setShowXray((v) => !v)}
                        >
                          <Eye className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          <span>{copy.xrayToggleShort}</span>
                        </ToolButton>

                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setManualOcclusion(new Set())
                            setLogoBox(null)
                          }}
                          aria-label={copy.xrayResetBtn}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODE 4: Pixel Paint Controls + Live Stats */}
                {mode === 'padding' && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <ToolButton
                        variant={paddingPaintMode === 'dark' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setPaddingPaintMode('dark')}
                      >
                        <Brush className="h-3.5 w-3.5" />
                        <span>{copy.padPaintDark}</span>
                      </ToolButton>

                      <ToolButton
                        variant={paddingPaintMode === 'light' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setPaddingPaintMode('light')}
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>{copy.padPaintLight}</span>
                      </ToolButton>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPaddingHighlight((v) => !v)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 pt-mono text-xs font-bold',
                          showPaddingHighlight
                            ? 'text-[var(--pt-success)]'
                            : 'text-[var(--pt-ink-muted)]',
                        )}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>{copy.padStatsPill(editablePaddingCells)}</span>
                      </button>

                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setPaddingOverrides(new Map())}
                        aria-label={copy.padClear}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                )}

                {/* MODE 5: Spoiler-Shielded Scanned Answer Peek */}
                {mode === 'riddle' && (
                  <div
                    className="flex items-center justify-between gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="min-w-0 flex-1">
                      {peekRiddleAnswer ? (
                        <p className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                          {singleVerify.decoded ?? effectiveRiddleAnswer}
                        </p>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)]">
                          <ScanLine className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          <span>{copy.riddleSpoilerTag}</span>
                        </span>
                      )}
                    </div>
                    <ToolButton
                      variant={peekRiddleAnswer ? 'ghost' : 'secondary'}
                      size="sm"
                      className="shrink-0"
                      onClick={() => setPeekRiddleAnswer((v) => !v)}
                    >
                      {peekRiddleAnswer ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>{copy.riddleHidePeekBtn}</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          <span>{copy.riddlePeekBtn}</span>
                        </>
                      )}
                    </ToolButton>
                  </div>
                )}
              </div>
              )}

              {/* Export + Tune Action Bar */}
              <div className="space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                    onClick={() => void handleDownloadPng()}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadPng}</span>
                  </ToolButton>

                  {supportsSvgExport && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                      onClick={handleDownloadSvg}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadSvg}</span>
                    </ToolButton>
                  )}

                  {isArtMode && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={
                        Boolean(activeError) || !activeArt || videoExport.busy
                      }
                      onClick={() => void handleDownloadVideo()}
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>
                        {videoExport.busy
                          ? `${videoExport.progress}%`
                          : copy.downloadVideo}
                      </span>
                    </ToolButton>
                  )}

                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                    onClick={() => void handleCopyPng()}
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copied ? copy.copied : copy.copyPng}</span>
                  </ToolButton>

                  <ShareToXButton
                    toolId="cursed-qr-code"
                    pathQuery={`?s=${mode}`}
                    disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                    getImageBlob={() => {
                      const out = buildExportCanvas()
                      return out ? canvasToBlob(out, 'image/png', 1) : null
                    }}
                  />
                </div>

                <ToolButton
                  variant={tuneOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setTuneOpen((v) => !v)}
                  aria-expanded={tuneOpen}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.tuneBtn}</span>
                </ToolButton>
              </div>
              {isArtMode && videoExport.error && (
                <p className="text-xs text-[var(--pt-danger)]">
                  {videoExport.error}
                </p>
              )}
              </div>

              {/* Collapsible Compact Tune Tray inside Console */}
              {tuneOpen && (
                <div
                  className="grid grid-cols-1 gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3 sm:grid-cols-2"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                {/* EC Level (Dual / X-Ray / Padding; Doodle & Riddle auto-optimize EC-L via QArt GF(2)) */}
                {!isArtMode && (
                  <ToolField label={copy.ecLevelLabel}>
                    <ToolSelect
                      size="sm"
                      value={
                        mode === 'dual'
                          ? dualEc
                          : mode === 'xray'
                            ? xrayEc
                            : paddingEc
                      }
                      onChange={(e) => {
                        const v = e.target.value as CursedEcLevel
                        if (mode === 'dual') setDualEc(v)
                        else if (mode === 'xray') setXrayEc(v)
                        else {
                          setPaddingEc(v)
                          setPaddingOverrides(new Map())
                        }
                      }}
                    >
                      <option value="L">L (7%)</option>
                      <option value="M">M (15%)</option>
                      <option value="Q">Q (25%)</option>
                      <option value="H">H (30%)</option>
                    </ToolSelect>
                  </ToolField>
                )}

                {/* Dual-specific tuning */}
                {mode === 'dual' && (
                  <ToolField
                    label={copy.splitRatioLabel(splitRatio)}
                    className="sm:col-span-2"
                  >
                    <input
                      type="range"
                      min={38}
                      max={62}
                      value={splitRatio}
                      onChange={(e) => setSplitRatio(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                )}

                {/* Doodle / Riddle seed tuning */}
                {isArtMode && (
                  <ToolField label={copy.seedLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      value={mode === 'riddle' ? riddleSeedDraft : doodleSeedDraft}
                      onChange={(e) => {
                        const raw = e.target.value
                        if (mode === 'riddle') {
                          setRiddleSeedDraft(raw)
                          const trimmed = raw.trim()
                          if (trimmed !== '') {
                            const n = Number(trimmed)
                            if (Number.isFinite(n)) setRiddleSeed(Math.trunc(n))
                          }
                        } else {
                          setDoodleSeedDraft(raw)
                          const trimmed = raw.trim()
                          if (trimmed !== '') {
                            const n = Number(trimmed)
                            if (Number.isFinite(n)) setDoodleSeed(Math.trunc(n))
                          }
                        }
                      }}
                      onBlur={() => {
                        if (mode === 'riddle') setRiddleSeedDraft(String(riddleSeed))
                        else setDoodleSeedDraft(String(doodleSeed))
                      }}
                    />
                  </ToolField>
                )}

                {/* X-Ray-specific tuning */}
                {mode === 'xray' && (
                  <>
                    <ToolField label={copy.logoSizeLabel(clampedLogoBox?.size ?? 9)}>
                      <input
                        type="range"
                        min={3}
                        max={Math.max(5, (xrayLayoutResult.layout?.size ?? 33) - 16)}
                        value={clampedLogoBox?.size ?? 9}
                        onChange={(e) => {
                          const s = Number(e.target.value)
                          setLogoBox((prev) =>
                            prev ? { ...prev, size: s } : { row: 10, col: 10, size: s },
                          )
                        }}
                        className="mt-1.5 w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.uploadLogoBtn}>
                      <div className="flex items-center gap-1.5">
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => logoInputRef.current?.click()}
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>{copy.uploadLogoBtn}</span>
                        </ToolButton>
                        {logoImgEl && (
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current)
                              logoUrlRef.current = null
                              setLogoImgUrl(null)
                              setLogoImgEl(null)
                            }}
                          >
                            <span>{copy.clearLogoBtn}</span>
                          </ToolButton>
                        )}
                      </div>
                    </ToolField>

                    <label className="flex cursor-pointer items-center gap-2 pt-2 text-xs text-[var(--pt-ink-soft)] select-none sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={exportWithXray}
                        onChange={(e) => setExportWithXray(e.target.checked)}
                        className="accent-[var(--pt-accent)]"
                      />
                      <span>{copy.xrayExportIncludeOverlay}</span>
                    </label>
                  </>
                )}

                {/* Padding-specific tuning */}
                {mode === 'padding' && (
                  <ToolField label={copy.padVersionLabel}>
                    <ToolSelect
                      size="sm"
                      value={String(paddingMinVersion)}
                      onChange={(e) => {
                        setPaddingMinVersion(Number(e.target.value))
                        setPaddingOverrides(new Map())
                      }}
                    >
                      <option value="3">v3 (29×29)</option>
                      <option value="4">v4 (33×33)</option>
                      <option value="5">v5 (37×37)</option>
                      <option value="6">v6 (41×41)</option>
                      <option value="7">v7 (45×45)</option>
                    </ToolSelect>
                  </ToolField>
                )}

                {/* Shared Ink & Paper Colors */}
                <ToolField label={`${copy.fgLabel} / ${copy.bgLabel}`}>
                  <div className="flex items-center gap-3 pt-1">
                    <label className="flex cursor-pointer items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-soft)]">
                      <input
                        type="color"
                        value={fgColor}
                        onChange={(e) => setFgColor(e.target.value)}
                        className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                      />
                      <span>{copy.fgLabel}</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-soft)]">
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                        className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                      />
                      <span>{copy.bgLabel}</span>
                    </label>
                  </div>
                </ToolField>
              </div>
              )}

              {/* Slim Console Footer: Regular QR Studio */}
              <div className="flex items-center justify-end border-t border-[var(--pt-border-subtle)] pt-2.5 text-xs text-[var(--pt-ink-muted)]">
                <Link
                  to="/tools/$toolId"
                  params={{ toolId: 'qr-code' }}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--pt-ink-soft)] transition-colors hover:text-[var(--pt-accent)]"
                >
                  <QrCode className="h-3 w-3" />
                  <span>{copy.regularQrLink}</span>
                </Link>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
