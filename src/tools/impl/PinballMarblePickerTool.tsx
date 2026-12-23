import {
  Download,
  FastForward,
  Flag,
  Gauge,
  History,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  exportTextFile,
  randomFloat,
  randomInt,
  shuffleArray,
} from '#/tools/random/randomEngine'

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

type CourseId = 'classic' | 'windmill' | 'gauntlet'
type WinMode = 'first' | 'last'
type PresetId = 'standup' | 'lunch' | 'raffle' | 'classroom' | 'grandprix'
type RacePhase = 'ready' | 'racing' | 'podium' | 'finished'

interface Participant {
  id: string
  name: string
  weight: number
  color: string
}

interface Marble {
  id: string
  number: number
  participantId: string
  name: string
  tag: string
  color: string
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  trail: Array<{ x: number; y: number }>
  finished: boolean
  finishTimeMs: number | null
  finishRank: number | null
  stuckTime: number
  bumperHits: number
}

interface Peg {
  x: number
  y: number
  r: number
  flash: number
}

interface Bumper {
  x: number
  y: number
  r: number
  kick: number
  color: string
  flash: number
  scale: number
}

interface Spinner {
  x: number
  y: number
  halfLen: number
  thickness: number
  angle: number
  omega: number
  blades: 2 | 4
  flash: number
}

interface Rail {
  x1: number
  y1: number
  x2: number
  y2: number
  thickness: number
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
  size: number
}

interface CourseGeometry {
  pegs: Peg[]
  bumpers: Bumper[]
  spinners: Spinner[]
  rails: Rail[]
}

interface FinishEntry {
  marbleId: string
  marbleNumber: number
  participantId: string
  name: string
  color: string
  finishTimeMs: number
  rank: number
}

interface RoundRecord {
  id: string
  round: number
  winnerName: string
  winnerColor: string
  winnerMarbleNumber: number
  course: CourseId
  winMode: WinMode
  finishTimeMs: number
  podium: Array<{ name: string; finishTimeMs: number }>
  totalMarbles: number
  timestamp: string
}

interface CanvasPalette {
  bgTop: string
  bgBottom: string
  gridLine: string
  railStroke: string
  railHighlight: string
  pegFill: string
  pegStroke: string
  spinnerFill: string
  spinnerStroke: string
  spinnerHub: string
  ink: string
  inkMuted: string
  accent: string
  gateLight: string
  gateDark: string
  hopperFill: string
  isEink: boolean
  isDark: boolean
}

const ARENA_W = 640
const ARENA_H = 720
const LEFT_WALL = 26
const RIGHT_WALL = ARENA_W - 26
const TOP_WALL = 22
const GATE_Y = 82
const FINISH_Y = 666
const SLOWMO_ZONE_Y = Math.round(ARENA_H * 0.82) // bottom 18%
const GATE_LEFT_X = 248
const GATE_RIGHT_X = 392
const MAX_MARBLES = 36
const GRAVITY = 730
const MAX_SPEED = 980
const SUBSTEPS = 6

const MARBLE_COLORS = [
  '#f43f5e',
  '#f97316',
  '#eab308',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#84cc16',
  '#6366f1',
  '#ef4444',
  '#0ea5e9',
  '#d946ef',
  '#f59e0b',
  '#22c55e',
]

// ---------------------------------------------------------------------------
// Presets & Trilingual Copy
// ---------------------------------------------------------------------------

const PRESETS: Record<PresetId, Record<LocaleId, string>> = {
  standup: {
    en: 'Alex\nMaya\nKenji\nSofia\nLiam\nChloe\nNoah\nPriya',
    'zh-CN': '阿林\n小周\n思琪\n明远\n嘉豪\n可欣\n子轩\n雨桐',
    ja: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村',
  },
  lunch: {
    en: 'Ramen * 2\nSushi\nTacos\nThai Curry * 2\nBurgers\nPoke Bowl\nDim Sum\nWoodfire Pizza',
    'zh-CN': '拉面 * 2\n火锅 * 2\n轻食沙拉\n粤式茶点\n炭火烤肉\n川湘小炒\n泰式咖喱\n窑烤披萨',
    ja: 'ラーメン * 2\n寿司 * 2\nスープカレー\nハンバーガー\nパスタ\n定食\n中華\nうどん',
  },
  raffle: {
    en: 'VIP Ticket A * 3\nVIP Ticket B * 3\nEarly Bird #01 * 2\nEarly Bird #02 * 2\nMember #03\nMember #04\nMember #05\nMember #06\nGuest #07\nGuest #08',
    'zh-CN': 'VIP 幸运签 A * 3\nVIP 幸运签 B * 3\n早鸟券 #01 * 2\n早鸟券 #02 * 2\n会员 #03\n会员 #04\n会员 #05\n会员 #06\n嘉宾 #07\n嘉宾 #08',
    ja: 'VIP枠 A * 3\nVIP枠 B * 3\n先行枠 #01 * 2\n先行枠 #02 * 2\nメンバー #03\nメンバー #04\nメンバー #05\nメンバー #06\nゲスト #07\nゲスト #08',
  },
  classroom: {
    en: 'Group 1 · Orion\nGroup 2 · Vega\nGroup 3 · Lyra\nGroup 4 · Nova\nGroup 5 · Atlas\nGroup 6 · Juno\nGroup 7 · Draco\nGroup 8 · Helix\nGroup 9 · Prism\nGroup 10 · Pulse',
    'zh-CN': '1组 · 猎户座\n2组 · 织女星\n3组 · 天琴座\n4组 · 新星队\n5组 · 探索队\n6组 · 极光队\n7组 · 飞龙队\n8组 · 螺旋队\n9组 · 棱镜队\n10组 · 脉动队',
    ja: '1班・オリオン\n2班・ベガ\n3班・ライラ\n4班・ノヴァ\n5班・アトラス\n6班・ジュノー\n7班・ドラコ\n8班・ヘリックス\n9班・プリズム\n10班・パルス',
  },
  grandprix: {
    en: 'Crimson Comet\nCobalt Drift\nSolar Flare\nEmerald Bolt\nViolet Storm\nAmber Surge\nCyan Phantom\nMagenta Spark\nJade Turbo\nGold Apex\nIndigo Pulse\nCoral Rocket',
    'zh-CN': '绯红彗星\n钴蓝漂移\n烈日耀斑\n翡翠闪电\n紫罗风暴\n琥珀疾风\n青影幻影\n品红火花\n碧玉涡轮\n鎏金巅峰\n靛蓝脉冲\n珊瑚火箭',
    ja: 'クリムゾン彗星\nコバルト流星\nソーラーフレア\nエメラルド閃光\nバイオレット嵐\nアンバー疾風\nシアン幻影\nマゼンタ火花\nジェイドターボ\nゴールド頂点\nインディゴ脈動\nコーラルロケット',
  },
}

interface ToolCopy {
  arenaEyebrow: string
  arenaTitle: string
  dropBtn: string
  droppingBtn: string
  dropAgainBtn: string
  skipBtn: string
  resetArenaBtn: string
  soundOn: string
  soundOff: string
  slowMoBadge: string
  statusReady: string
  statusRacing: string
  statusPodium: string
  statusFinished: string
  courseLabel: string
  courseClassic: string
  courseWindmill: string
  courseGauntlet: string
  modeLabel: string
  modeFirst: string
  modeLast: string
  noRepeatLabel: string
  slowMoLabel: string
  resetRoster: string
  allEliminated: string
  needTwoWarning: string
  configEyebrow: string
  configTitle: string
  presetsLabel: string
  presetStandup: string
  presetLunch: string
  presetRaffle: string
  presetClassroom: string
  presetGrandprix: string
  entriesLabel: string
  entriesHint: string
  entriesPlaceholder: string
  shuffleEntries: string
  cappedNotice: string
  rosterEyebrow: string
  rosterTitle: string
  winnerBannerFirst: string
  winnerBannerLast: string
  podiumTitle: string
  eliminatedFeedTitle: string
  liveStandingsEyebrow: string
  liveStandingsTitle: string
  waitingDrop: string
  place1: string
  place2: string
  place3: string
  outTag: string
  survivorTag: string
  hitCountsTitle: string
  noHitsYet: string
  historyEyebrow: string
  historyTitle: string
  copyResults: string
  exportCsv: string
  clearHistory: string
  emptyHistory: string
  statActiveMarbles: string
  statRounds: string
  statTopWinner: string
  statLastTime: string
  noneYet: string
  colRound: string
  colWinner: string
  colCourse: string
  colMode: string
  colTime: string
  colPodium: string
  colTimestamp: string
  msUnit: string
  winsUnit: string
  remainingSub: string
  marblesUnit: string
  gateLabel: string
  finishLabel: string
}

const COPY: Record<LocaleId, ToolCopy> = {
  en: {
    arenaEyebrow: '2D Physics Arena',
    arenaTitle: 'Pinball Marble Run',
    dropBtn: 'Drop Marbles',
    droppingBtn: 'Racing…',
    dropAgainBtn: 'Drop Again',
    skipBtn: 'Finish Now',
    resetArenaBtn: 'Reset Stage',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    slowMoBadge: 'SLOW-MO 0.35×',
    statusReady: 'Ready at Gate',
    statusRacing: 'Live Race',
    statusPodium: 'Podium Settling',
    statusFinished: 'Race Complete',
    courseLabel: 'Course Map',
    courseClassic: 'Classic Pinball Funnel',
    courseWindmill: 'Twin Windmill Arena',
    courseGauntlet: 'Chaos Bumper Gauntlet',
    modeLabel: 'Win Mode',
    modeFirst: 'First Across Finish',
    modeLast: 'Last Marble Standing',
    noRepeatLabel: 'No-repeat elimination',
    slowMoLabel: 'Slow-mo photo finish',
    resetRoster: 'Reset Roster',
    allEliminated: 'Every participant has already won! Click Reset Roster to start a fresh cycle.',
    needTwoWarning: 'Add at least 1 active participant to drop marbles (2+ recommended for races).',
    configEyebrow: 'Roster & Course',
    configTitle: 'Participants & Rules',
    presetsLabel: 'Quick Presets',
    presetStandup: 'Team Standup',
    presetLunch: 'Lunch Pick',
    presetRaffle: 'Prize Raffle',
    presetClassroom: 'Classroom Quiz',
    presetGrandprix: '12-Marble Grand Prix',
    entriesLabel: 'Participants (one per line)',
    entriesHint: 'Use "Name * 3" for extra marbles (max 36)',
    entriesPlaceholder: 'Alex\nMaya * 2\nKenji',
    shuffleEntries: 'Shuffle List',
    cappedNotice: 'Total marbles capped at 36 for smooth physics.',
    rosterEyebrow: 'Active Roster',
    rosterTitle: 'Marble Lineup',
    winnerBannerFirst: 'Race Champion',
    winnerBannerLast: 'Last Marble Standing',
    podiumTitle: 'Top 3 Podium',
    eliminatedFeedTitle: 'Elimination Order',
    liveStandingsEyebrow: 'Timing Gate',
    liveStandingsTitle: 'Live Standings & Hits',
    waitingDrop: 'Press Drop Marbles to release the start gate.',
    place1: '1st',
    place2: '2nd',
    place3: '3rd',
    outTag: 'OUT',
    survivorTag: 'WINNER',
    hitCountsTitle: 'Win Distribution Across Rounds',
    noHitsYet: 'Complete a race to track participant hit counts.',
    historyEyebrow: 'Race Telemetry',
    historyTitle: 'Round History',
    copyResults: 'Copy Results',
    exportCsv: 'Export CSV',
    clearHistory: 'Clear',
    emptyHistory: 'No races recorded yet. Drop the marbles to log your first round.',
    statActiveMarbles: 'Active Marbles',
    statRounds: 'Rounds Run',
    statTopWinner: 'Top Winner',
    statLastTime: 'Last Finish',
    noneYet: '—',
    colRound: 'Round',
    colWinner: 'Winner',
    colCourse: 'Course',
    colMode: 'Mode',
    colTime: 'Time',
    colPodium: 'Podium / Order',
    colTimestamp: 'Time of Day',
    msUnit: 'ms',
    winsUnit: 'wins',
    remainingSub: 'participants active',
    marblesUnit: 'marbles',
    gateLabel: 'START GATE',
    finishLabel: 'FINISH',
  },
  'zh-CN': {
    arenaEyebrow: '2D 物理弹珠赛道',
    arenaTitle: '弹珠大冒险抽签机',
    dropBtn: '释放弹珠',
    droppingBtn: '竞速中…',
    dropAgainBtn: '再来一局',
    skipBtn: '快速结算',
    resetArenaBtn: '重置赛道',
    soundOn: '音效开启',
    soundOff: '已静音',
    slowMoBadge: '慢动作 0.35×',
    statusReady: '起点待发',
    statusRacing: '激烈竞速',
    statusPodium: '领奖台结算',
    statusFinished: '本轮结束',
    courseLabel: '赛道地图',
    courseClassic: '经典弹珠漏斗',
    courseWindmill: '双风车竞技场',
    courseGauntlet: '狂暴弹射阵',
    modeLabel: '获胜规则',
    modeFirst: '率先冲线夺冠',
    modeLast: '最后存活获胜',
    noRepeatLabel: '不重复淘汰模式',
    slowMoLabel: '冲线慢动作特写',
    resetRoster: '重置名单',
    allEliminated: '所有参与者均已中签！点击「重置名单」开启新一轮循环。',
    needTwoWarning: '请至少保留 1 名有效参与者（推荐 2 名及以上开启竞速）。',
    configEyebrow: '名单与赛制',
    configTitle: '参与者与赛道设置',
    presetsLabel: '内置场景预设',
    presetStandup: '团队站会',
    presetLunch: '午餐吃什么',
    presetRaffle: '加权抽奖',
    presetClassroom: '课堂提问',
    presetGrandprix: '12弹珠大奖赛',
    entriesLabel: '参与者名单（每行一个）',
    entriesHint: '支持「名称 * 权重」生成多颗弹珠（最多 36 颗）',
    entriesPlaceholder: '阿林\n小周 * 2\n思琪',
    shuffleEntries: '打乱顺序',
    cappedNotice: '为保证物理流畅，弹珠总数上限为 36 颗。',
    rosterEyebrow: '出场阵容',
    rosterTitle: '弹珠编号对照',
    winnerBannerFirst: '本轮冠军',
    winnerBannerLast: '最终幸存者',
    podiumTitle: '前三名领奖台',
    eliminatedFeedTitle: '出局与决胜顺序',
    liveStandingsEyebrow: '终点计时门',
    liveStandingsTitle: '实时排名与命中统计',
    waitingDrop: '点击「释放弹珠」开启起点闸门。',
    place1: '第1名',
    place2: '第2名',
    place3: '第3名',
    outTag: '淘汰',
    survivorTag: '胜出',
    hitCountsTitle: '累计中签次数分布',
    noHitsYet: '完成首轮竞速后将自动统计各参与者命中次数。',
    historyEyebrow: '赛事遥测',
    historyTitle: '历史回合记录',
    copyResults: '复制结果',
    exportCsv: '导出 CSV',
    clearHistory: '清空',
    emptyHistory: '暂无记录，释放弹珠即可记录第一轮结果。',
    statActiveMarbles: '在场弹珠',
    statRounds: '已完成回合',
    statTopWinner: '最高频胜者',
    statLastTime: '上轮用时',
    noneYet: '—',
    colRound: '回合',
    colWinner: '胜者',
    colCourse: '赛道',
    colMode: '模式',
    colTime: '用时',
    colPodium: '名次 / 领奖台',
    colTimestamp: '时间',
    msUnit: 'ms',
    winsUnit: '次',
    remainingSub: '位参与者待抽',
    marblesUnit: '颗弹珠',
    gateLabel: '起点闸门',
    finishLabel: '终点线',
  },
  ja: {
    arenaEyebrow: '2D 物理アリーナ',
    arenaTitle: 'ピンボール・マーブル抽選',
    dropBtn: 'マーブル投下',
    droppingBtn: 'レース中…',
    dropAgainBtn: 'もう一度投下',
    skipBtn: '即座に決着',
    resetArenaBtn: 'ステージ初期化',
    soundOn: '効果音 ON',
    soundOff: 'ミュート',
    slowMoBadge: 'スロー 0.35×',
    statusReady: 'ゲート待機中',
    statusRacing: 'レース進行中',
    statusPodium: '表彰台確定中',
    statusFinished: 'レース終了',
    courseLabel: 'コースマップ',
    courseClassic: 'クラシック・ピンボール',
    courseWindmill: 'ツイン風車アリーナ',
    courseGauntlet: 'カオス・バンパー試練',
    modeLabel: '勝利ルール',
    modeFirst: '1着ゴール勝利',
    modeLast: 'ラスト1個サバイバル',
    noRepeatLabel: '重複なし除外モード',
    slowMoLabel: 'ゴール直前スロー演出',
    resetRoster: '名簿をリセット',
    allEliminated: '全員が当選済みです！「名簿をリセット」で新しいサイクルを開始してください。',
    needTwoWarning: '有効な参加者を1名以上入力してください（レースは2名以上推奨）。',
    configEyebrow: '参加者＆ルール',
    configTitle: 'エントリー・コース設定',
    presetsLabel: 'プリセット',
    presetStandup: '朝会チーム',
    presetLunch: 'ランチ選び',
    presetRaffle: '重み付き抽選',
    presetClassroom: '授業クイズ',
    presetGrandprix: '12球グランプリ',
    entriesLabel: '参加者リスト（1行1名）',
    entriesHint: '「名前 * 重み」で複数球を投入（最大36球）',
    entriesPlaceholder: '佐藤\n鈴木 * 2\n高橋',
    shuffleEntries: '並び替え',
    cappedNotice: '物理演算の安定性のため最大36球に制限されます。',
    rosterEyebrow: 'エントリー',
    rosterTitle: 'マーブル一覧',
    winnerBannerFirst: 'レース優勝',
    winnerBannerLast: '最終サバイバー',
    podiumTitle: 'トップ3 表彰台',
    eliminatedFeedTitle: '脱落・決着順',
    liveStandingsEyebrow: 'フィニッシュ計測',
    liveStandingsTitle: 'ライブ順位＆当選集計',
    waitingDrop: '「マーブル投下」を押してスタートゲートを開放します。',
    place1: '1位',
    place2: '2位',
    place3: '3位',
    outTag: '脱落',
    survivorTag: '勝者',
    hitCountsTitle: 'ラウンド通算の当選分布',
    noHitsYet: 'レースを完了すると参加者ごとの当選回数が集計されます。',
    historyEyebrow: 'レース記録',
    historyTitle: '履歴ログ',
    copyResults: '結果をコピー',
    exportCsv: 'CSV 出力',
    clearHistory: 'クリア',
    emptyHistory: 'まだ履歴がありません。マーブルを投下して最初のレースを始めましょう。',
    statActiveMarbles: '出走マーブル',
    statRounds: '実施ラウンド',
    statTopWinner: '最多当選',
    statLastTime: '前回タイム',
    noneYet: '—',
    colRound: '回',
    colWinner: '勝者',
    colCourse: 'コース',
    colMode: 'モード',
    colTime: 'タイム',
    colPodium: '順位 / 表彰台',
    colTimestamp: '時刻',
    msUnit: 'ms',
    winsUnit: '勝',
    remainingSub: '名が有効',
    marblesUnit: '球',
    gateLabel: 'スタートゲート',
    finishLabel: 'ゴール',
  },
}

// ---------------------------------------------------------------------------
// Helpers: Parsing, Course Builder, Web Audio, Canvas Palette
// ---------------------------------------------------------------------------

function parseParticipantsWithMeta(raw: string): {
  participants: Participant[]
  truncatedCount: number
} {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const seen = new Map<string, number>()
  const out: Participant[] = []

  for (let i = 0; i < lines.length && out.length < MAX_MARBLES; i++) {
    const line = lines[i]
    const match = line.match(/^(.*?)\s*\*\s*(\d+(?:\.\d+)?)$/)
    const baseName = (match ? match[1].trim() : line) || `#${i + 1}`
    const rawWeight = match ? Math.round(Number(match[2])) : 1
    const weight = Number.isFinite(rawWeight) ? Math.max(1, Math.min(12, rawWeight)) : 1
    const dupCount = seen.get(baseName) ?? 0
    seen.set(baseName, dupCount + 1)
    const id = `p-${i}-${baseName}`

    out.push({
      id,
      name: baseName,
      weight,
      color: MARBLE_COLORS[out.length % MARBLE_COLORS.length],
    })
  }
  return {
    participants: out,
    truncatedCount: Math.max(0, lines.length - out.length),
  }
}

function parseParticipants(raw: string): Participant[] {
  return parseParticipantsWithMeta(raw).participants
}

function makeMarbleTag(name: string, copyIndex: number, totalCopies: number): string {
  const cleaned = name.replace(/[^\p{L}\p{N}]/gu, '')
  if (!cleaned) return String(copyIndex + 1)
  const chars = Array.from(cleaned)
  const isWide = /[\u3000-\u9fff\uac00-\ud7af]/.test(chars[0])
  if (isWide) {
    return totalCopies > 1 ? `${chars[0]}${copyIndex + 1}` : chars[0]
  }
  if (totalCopies > 1) {
    return `${chars[0].toUpperCase()}${copyIndex + 1}`
  }
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    const a = Array.from(words[0])[0] ?? ''
    const b = Array.from(words[1])[0] ?? ''
    return `${a}${b}`.toUpperCase()
  }
  return chars.slice(0, 2).join('').toUpperCase()
}

function allocateMarbleCounts(
  participants: Participant[],
): { counts: number[]; capped: boolean; total: number } {
  if (participants.length === 0) return { counts: [], capped: false, total: 0 }
  const rawTotal = participants.reduce((acc, p) => acc + p.weight, 0)
  if (rawTotal <= MAX_MARBLES) {
    return {
      counts: participants.map((p) => p.weight),
      capped: false,
      total: rawTotal,
    }
  }
  // Guarantee at least 1 marble per participant, distribute remaining proportionally
  const counts = participants.map(() => 1)
  let remaining = MAX_MARBLES - participants.length
  const extras = participants.map((p) => Math.max(0, p.weight - 1))
  const extraSum = extras.reduce((a, b) => a + b, 0)
  if (remaining > 0 && extraSum > 0) {
    const fracs = extras.map((ex, idx) => {
      const exact = (ex / extraSum) * remaining
      const floor = Math.floor(exact)
      counts[idx] += floor
      return { idx, rem: exact - floor }
    })
    let used = counts.reduce((a, b) => a + b, 0)
    fracs.sort((a, b) => b.rem - a.rem)
    for (let i = 0; i < fracs.length && used < MAX_MARBLES; i++) {
      counts[fracs[i].idx] += 1
      used += 1
    }
  }
  return {
    counts,
    capped: true,
    total: counts.reduce((a, b) => a + b, 0),
  }
}

function buildMarbles(
  participants: Participant[],
  randomizeOrder: boolean,
): { marbles: Marble[]; capped: boolean } {
  const { counts, capped, total } = allocateMarbleCounts(participants)
  const radius = total <= 10 ? 15 : total <= 22 ? 13.5 : 11.8

  const rawList: Array<{
    participantId: string
    name: string
    tag: string
    color: string
  }> = []

  participants.forEach((p, idx) => {
    const count = counts[idx] ?? 0
    for (let c = 0; c < count; c++) {
      rawList.push({
        participantId: p.id,
        name: p.name,
        tag: makeMarbleTag(p.name, c, count),
        color: p.color,
      })
    }
  })

  const ordered = randomizeOrder ? shuffleArray(rawList) : rawList
  const cols = Math.min(12, Math.max(4, Math.ceil(ordered.length / 3)))
  const spanW = RIGHT_WALL - LEFT_WALL - 84
  const startX = LEFT_WALL + 42

  const marbles: Marble[] = ordered.map((item, idx) => {
    const row = Math.floor(idx / cols)
    const col = idx % cols
    const rowItems = Math.min(cols, ordered.length - row * cols)
    const stepX = rowItems > 1 ? spanW / (rowItems - 1) : 0
    const baseX = rowItems > 1 ? startX + col * stepX : ARENA_W / 2
    const jitterX = randomizeOrder ? (randomFloat() - 0.5) * 14 : 0
    const jitterY = randomizeOrder ? (randomFloat() - 0.5) * 5 : 0
    const y = GATE_Y - 14 - row * (radius * 2.15) + jitterY
    const vx = randomizeOrder ? (randomFloat() - 0.5) * 90 : 0
    const vy = randomizeOrder ? 30 + randomFloat() * 65 : 0

    return {
      id: `m-${idx}-${item.participantId}`,
      number: idx + 1,
      participantId: item.participantId,
      name: item.name,
      tag: item.tag,
      color: item.color,
      x: Math.max(LEFT_WALL + radius + 4, Math.min(RIGHT_WALL - radius - 4, baseX + jitterX)),
      y: Math.max(TOP_WALL + radius + 2, y),
      vx,
      vy,
      radius,
      trail: [],
      finished: false,
      finishTimeMs: null,
      finishRank: null,
      stuckTime: 0,
      bumperHits: 0,
    }
  })

  return { marbles, capped }
}

function buildCourse(course: CourseId): CourseGeometry {
  const bottomFunnel: Rail[] = [
    { x1: LEFT_WALL, y1: 564, x2: GATE_LEFT_X, y2: FINISH_Y - 4, thickness: 5 },
    { x1: RIGHT_WALL, y1: 564, x2: GATE_RIGHT_X, y2: FINISH_Y - 4, thickness: 5 },
    { x1: GATE_LEFT_X, y1: FINISH_Y - 4, x2: GATE_LEFT_X, y2: ARENA_H - 12, thickness: 5 },
    { x1: GATE_RIGHT_X, y1: FINISH_Y - 4, x2: GATE_RIGHT_X, y2: ARENA_H - 12, thickness: 5 },
  ]

  if (course === 'classic') {
    const pegs: Peg[] = []
    // Staggered upper pinball grid (3 rows)
    const upperRows = [
      { y: 146, xs: [110, 194, 278, 362, 446, 530] },
      { y: 202, xs: [152, 236, 320, 404, 488] },
      { y: 454, xs: [144, 232, 320, 408, 496] },
      { y: 516, xs: [188, 276, 364, 452] },
    ]
    for (const row of upperRows) {
      for (const x of row.xs) {
        pegs.push({ x, y: row.y, r: 6.5, flash: 0 })
      }
    }

    const bumpers: Bumper[] = [
      { x: 206, y: 286, r: 26, kick: 370, color: '#f43f5e', flash: 0, scale: 1 },
      { x: 434, y: 286, r: 26, kick: 370, color: '#06b6d4', flash: 0, scale: 1 },
      { x: 320, y: 376, r: 28, kick: 400, color: '#f59e0b', flash: 0, scale: 1 },
    ]

    const spinners: Spinner[] = [
      { x: 320, y: 252, halfLen: 36, thickness: 6, angle: 0.4, omega: 2.2, blades: 2, flash: 0 },
    ]

    const rails: Rail[] = [
      // Upper side guide wedges
      { x1: LEFT_WALL, y1: 112, x2: 72, y2: 148, thickness: 5 },
      { x1: RIGHT_WALL, y1: 112, x2: 568, y2: 148, thickness: 5 },
      // Mid-level angled pinball side chutes
      { x1: LEFT_WALL, y1: 344, x2: 144, y2: 406, thickness: 5 },
      { x1: RIGHT_WALL, y1: 344, x2: 496, y2: 406, thickness: 5 },
      ...bottomFunnel,
    ]

    return { pegs, bumpers, spinners, rails }
  }

  if (course === 'windmill') {
    const pegs: Peg[] = [
      { x: 148, y: 144, r: 6.5, flash: 0 },
      { x: 262, y: 144, r: 6.5, flash: 0 },
      { x: 378, y: 144, r: 6.5, flash: 0 },
      { x: 492, y: 144, r: 6.5, flash: 0 },
      { x: 320, y: 186, r: 8, flash: 0 },
      { x: 188, y: 416, r: 6.5, flash: 0 },
      { x: 452, y: 416, r: 6.5, flash: 0 },
      { x: 256, y: 504, r: 6.5, flash: 0 },
      { x: 384, y: 504, r: 6.5, flash: 0 },
    ]

    const bumpers: Bumper[] = [
      { x: 100, y: 382, r: 22, kick: 390, color: '#8b5cf6', flash: 0, scale: 1 },
      { x: 540, y: 382, r: 22, kick: 390, color: '#ec4899', flash: 0, scale: 1 },
      { x: 320, y: 432, r: 24, kick: 380, color: '#10b981', flash: 0, scale: 1 },
    ]

    const spinners: Spinner[] = [
      // Counter-rotating dual windmills
      { x: 212, y: 274, halfLen: 74, thickness: 7, angle: 0.25, omega: 2.25, blades: 4, flash: 0 },
      { x: 428, y: 274, halfLen: 74, thickness: 7, angle: 0.75, omega: -2.25, blades: 4, flash: 0 },
      // Lower neck spinner
      { x: 320, y: 556, halfLen: 48, thickness: 6, angle: 0, omega: 3.1, blades: 2, flash: 0 },
    ]

    const rails: Rail[] = [
      // Upper feed chutes toward windmills
      { x1: LEFT_WALL, y1: 122, x2: 88, y2: 162, thickness: 5 },
      { x1: RIGHT_WALL, y1: 122, x2: 552, y2: 162, thickness: 5 },
      // Narrow neck guide rails
      { x1: LEFT_WALL, y1: 456, x2: 176, y2: 526, thickness: 5 },
      { x1: RIGHT_WALL, y1: 456, x2: 464, y2: 526, thickness: 5 },
      ...bottomFunnel,
    ]

    return { pegs, bumpers, spinners, rails }
  }

  // 'gauntlet': Chaos Bumper Gauntlet
  const pegs: Peg[] = [
    { x: 112, y: 146, r: 6, flash: 0 },
    { x: 246, y: 136, r: 6, flash: 0 },
    { x: 394, y: 136, r: 6, flash: 0 },
    { x: 528, y: 146, r: 6, flash: 0 },
    { x: 166, y: 468, r: 6, flash: 0 },
    { x: 474, y: 468, r: 6, flash: 0 },
    { x: 244, y: 562, r: 6, flash: 0 },
    { x: 396, y: 562, r: 6, flash: 0 },
  ]

  const bumpers: Bumper[] = [
    { x: 190, y: 204, r: 22, kick: 420, color: '#f43f5e', flash: 0, scale: 1 },
    { x: 320, y: 184, r: 23, kick: 430, color: '#f59e0b', flash: 0, scale: 1 },
    { x: 450, y: 204, r: 22, kick: 420, color: '#06b6d4', flash: 0, scale: 1 },
    { x: 248, y: 314, r: 23, kick: 410, color: '#8b5cf6', flash: 0, scale: 1 },
    { x: 392, y: 314, r: 23, kick: 410, color: '#10b981', flash: 0, scale: 1 },
    { x: 320, y: 422, r: 25, kick: 440, color: '#ec4899', flash: 0, scale: 1 },
  ]

  const spinners: Spinner[] = [
    { x: 136, y: 356, halfLen: 40, thickness: 6, angle: 0.2, omega: 3.6, blades: 2, flash: 0 },
    { x: 504, y: 356, halfLen: 40, thickness: 6, angle: 1.1, omega: -3.6, blades: 2, flash: 0 },
    { x: 320, y: 522, halfLen: 50, thickness: 6, angle: 0.5, omega: 4.1, blades: 2, flash: 0 },
  ]

  const rails: Rail[] = [
    // Zigzag deflectors
    { x1: LEFT_WALL, y1: 236, x2: 112, y2: 276, thickness: 5 },
    { x1: RIGHT_WALL, y1: 236, x2: 528, y2: 276, thickness: 5 },
    { x1: LEFT_WALL, y1: 426, x2: 132, y2: 472, thickness: 5 },
    { x1: RIGHT_WALL, y1: 426, x2: 508, y2: 472, thickness: 5 },
    ...bottomFunnel,
  ]

  return { pegs, bumpers, spinners, rails }
}

function readCanvasPalette(): CanvasPalette {
  const fallback: CanvasPalette = {
    bgTop: '#161f2e',
    bgBottom: '#0f1724',
    gridLine: 'rgba(148, 163, 184, 0.12)',
    railStroke: '#94a3b8',
    railHighlight: '#e2e8f0',
    pegFill: '#cbd5e1',
    pegStroke: '#475569',
    spinnerFill: '#f59e0b',
    spinnerStroke: '#78350f',
    spinnerHub: '#fef3c7',
    ink: '#f1f5f9',
    inkMuted: '#94a3b8',
    accent: '#f43f5e',
    gateLight: '#f8fafc',
    gateDark: '#1e293b',
    hopperFill: 'rgba(30, 41, 59, 0.55)',
    isEink: false,
    isDark: true,
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback
  }

  const root = document.documentElement
  const style = window.getComputedStyle(root)
  const theme = root.dataset.theme ?? ''
  const colorMode = root.dataset.colorMode ?? ''
  const isEink = theme === 'eink'
  const isDark =
    colorMode === 'dark' ||
    (!colorMode && window.matchMedia?.('(prefers-color-scheme: dark)').matches)

  const getVar = (name: string, fb: string) => {
    const val = style.getPropertyValue(name).trim()
    return val || fb
  }

  const surface = getVar('--pt-surface', '#ece2cf')
  const surfaceAlt = getVar('--pt-surface-alt', '#ddd0b7')
  const surfaceDark = getVar('--pt-surface-dark', '#1c344d')
  const ink = getVar('--pt-ink', '#1e2124')
  const inkMuted = getVar('--pt-ink-muted', '#696154')
  const border = getVar('--pt-border', '#2a2c2e')
  const accent = getVar('--pt-accent', '#a83a26')

  if (isEink) {
    return {
      bgTop: surface,
      bgBottom: surfaceAlt,
      gridLine: 'rgba(20, 20, 20, 0.10)',
      railStroke: ink,
      railHighlight: surface,
      pegFill: surface,
      pegStroke: ink,
      spinnerFill: ink,
      spinnerStroke: ink,
      spinnerHub: surface,
      ink,
      inkMuted,
      accent: ink,
      gateLight: surface,
      gateDark: ink,
      hopperFill: 'rgba(0, 0, 0, 0.06)',
      isEink: true,
      isDark: false,
    }
  }

  if (isDark) {
    return {
      bgTop: surface,
      bgBottom: surfaceDark,
      gridLine: 'rgba(255, 255, 255, 0.07)',
      railStroke: border,
      railHighlight: 'rgba(255, 255, 255, 0.35)',
      pegFill: '#dbeafe',
      pegStroke: border,
      spinnerFill: '#fbbf24',
      spinnerStroke: '#78350f',
      spinnerHub: '#fffbeb',
      ink,
      inkMuted,
      accent,
      gateLight: '#f8fafc',
      gateDark: '#0f172a',
      hopperFill: 'rgba(255, 255, 255, 0.05)',
      isEink: false,
      isDark: true,
    }
  }

  return {
    bgTop: surface,
    bgBottom: surfaceAlt,
    gridLine: 'rgba(30, 33, 36, 0.07)',
    railStroke: border,
    railHighlight: 'rgba(255, 255, 255, 0.65)',
    pegFill: '#334155',
    pegStroke: '#0f172a',
    spinnerFill: '#d97706',
    spinnerStroke: '#451a03',
    spinnerHub: '#fef3c7',
    ink,
    inkMuted,
    accent,
    gateLight: '#ffffff',
    gateDark: '#1e293b',
    hopperFill: 'rgba(30, 33, 36, 0.06)',
    isEink: false,
    isDark: false,
  }
}

// Self-contained Web Audio sound synth (SSR-safe, gracefully no-ops)
class MarbleSoundEngine {
  private ctx: AudioContext | null = null
  private lastClinkMs = 0
  private lastPegMs = 0

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtor) return null
      if (!this.ctx) {
        this.ctx = new AudioCtor()
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {})
      }
      return this.ctx
    } catch {
      return null
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    offset = 0,
    endFreq?: number,
  ) {
    const ctx = this.ensureCtx()
    if (!ctx) return
    try {
      const start = ctx.currentTime + offset
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(50, endFreq), start + duration)
      }
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), start + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration + 0.02)
    } catch {
      // ignore audio errors
    }
  }

  playGateRelease(enabled: boolean) {
    if (!enabled) return
    this.playTone(330, 0.08, 'triangle', 0.08, 0, 520)
    this.playTone(587.33, 0.12, 'sine', 0.09, 0.05, 880)
  }

  playBumperClink(enabled: boolean, speedRatio = 0.6) {
    if (!enabled) return
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - this.lastClinkMs < 46) return
    this.lastClinkMs = now
    const base = 1180 + Math.min(1, Math.max(0, speedRatio)) * 720
    this.playTone(base, 0.085, 'sine', 0.075, 0, base * 1.12)
    this.playTone(base * 2.02, 0.05, 'triangle', 0.032, 0.004, base * 1.85)
  }

  playPegTap(enabled: boolean) {
    if (!enabled) return
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - this.lastPegMs < 58) return
    this.lastPegMs = now
    const freq = 760 + (now % 340)
    this.playTone(freq, 0.028, 'sine', 0.025, 0, freq * 0.78)
  }

  playCrossPop(enabled: boolean) {
    if (!enabled) return
    this.playTone(698.46, 0.07, 'sine', 0.055, 0, 880)
  }

  playFinishChime(enabled: boolean) {
    if (!enabled) return
    this.playTone(523.25, 0.18, 'triangle', 0.1, 0)
    this.playTone(659.25, 0.2, 'triangle', 0.1, 0.08)
    this.playTone(783.99, 0.22, 'triangle', 0.11, 0.16)
    this.playTone(1046.5, 0.45, 'sine', 0.13, 0.24)
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PinballMarblePickerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [preset, setPreset] = useState<PresetId>('standup')
  const [entriesText, setEntriesText] = useState<string>(() => PRESETS.standup[locale])
  const [hasCustomInput, setHasCustomInput] = useState(false)

  const [course, setCourse] = useState<CourseId>('classic')
  const [winMode, setWinMode] = useState<WinMode>('first')
  const [roundWinMode, setRoundWinMode] = useState<WinMode>('first')
  const [noRepeat, setNoRepeat] = useState(false)
  const [slowMoEnabled, setSlowMoEnabled] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)

  const [eliminatedNames, setEliminatedNames] = useState<Set<string>>(() => new Set())
  const [racePhase, setRacePhase] = useState<RacePhase>('ready')
  const [slowMoActive, setSlowMoActive] = useState(false)
  const [finishEntries, setFinishEntries] = useState<FinishEntry[]>([])
  const [roundWinner, setRoundWinner] = useState<FinishEntry | null>(null)
  const [history, setHistory] = useState<RoundRecord[]>([])
  const [hitCounts, setHitCounts] = useState<Record<string, number>>({})
  const [elapsedMsUi, setElapsedMsUi] = useState(0)

  // Keep preset text synced to locale until user edits manually
  useEffect(() => {
    if (!hasCustomInput) {
      setEntriesText(PRESETS[preset][locale])
    }
  }, [locale, preset, hasCustomInput])

  const parsedParticipants = useMemo(
    () => parseParticipantsWithMeta(entriesText),
    [entriesText],
  )
  const allParticipants = parsedParticipants.participants
  const participantsTruncated = parsedParticipants.truncatedCount > 0

  const activeParticipants = useMemo(() => {
    if (!noRepeat) return allParticipants
    return allParticipants.filter((p) => !eliminatedNames.has(p.name))
  }, [allParticipants, eliminatedNames, noRepeat])

  const marbleAllocation = useMemo(
    () => allocateMarbleCounts(activeParticipants),
    [activeParticipants],
  )

  // Mutable simulation refs (never mutated during SSR render)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const soundRef = useRef<MarbleSoundEngine | null>(null)
  const paletteRef = useRef<CanvasPalette | null>(null)

  const courseRef = useRef<CourseId>(course)
  const winModeRef = useRef<WinMode>(winMode)
  const noRepeatRef = useRef<boolean>(noRepeat)
  const slowMoEnabledRef = useRef<boolean>(slowMoEnabled)
  const soundEnabledRef = useRef<boolean>(soundEnabled)
  const roundCounterRef = useRef<number>(0)

  const geomRef = useRef<CourseGeometry>(buildCourse('classic'))
  const marblesRef = useRef<Marble[]>([])
  const sparksRef = useRef<Spark[]>([])
  const finishListRef = useRef<FinishEntry[]>([])
  const phaseRef = useRef<RacePhase>('ready')
  const raceElapsedRef = useRef<number>(0)
  const firstFinishAtRef = useRef<number | null>(null)
  const winnerCrownedRef = useRef<boolean>(false)
  const slowMoActiveRef = useRef<boolean>(false)
  const slowMoDurationRef = useRef<number>(0)
  const gateOpenProgressRef = useRef<number>(0) // 0 closed, 1 open
  const slowMoLabelRef = useRef<string>(copy.slowMoBadge)
  const gateLabelRef = useRef<string>(copy.gateLabel)
  const finishLabelRef = useRef<string>(copy.finishLabel)

  useEffect(() => {
    courseRef.current = course
  }, [course])
  useEffect(() => {
    noRepeatRef.current = noRepeat
  }, [noRepeat])
  useEffect(() => {
    slowMoEnabledRef.current = slowMoEnabled
  }, [slowMoEnabled])
  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])
  useEffect(() => {
    slowMoLabelRef.current = copy.slowMoBadge
    gateLabelRef.current = copy.gateLabel
    finishLabelRef.current = copy.finishLabel
  }, [copy.slowMoBadge, copy.gateLabel, copy.finishLabel])

  // Track theme/color-mode mutations so canvas adapts cleanly to light, dark, E-Ink
  useEffect(() => {
    paletteRef.current = readCanvasPalette()
    if (typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => {
      paletteRef.current = readCanvasPalette()
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-color-mode', 'class', 'style'],
    })
    return () => observer.disconnect()
  }, [])

  // Stage deterministic preview marbles whenever participants or course change while not racing
  const stageReadyArena = useCallback(
    (participants: Participant[], selectedCourse: CourseId) => {
      geomRef.current = buildCourse(selectedCourse)
      const { marbles } = buildMarbles(participants, false)
      marblesRef.current = marbles
      sparksRef.current = []
      finishListRef.current = []
      phaseRef.current = 'ready'
      raceElapsedRef.current = 0
      firstFinishAtRef.current = null
      winnerCrownedRef.current = false
      slowMoActiveRef.current = false
      slowMoDurationRef.current = 0
      gateOpenProgressRef.current = 0
      setRacePhase('ready')
      setSlowMoActive(false)
      setFinishEntries([])
      setElapsedMsUi(0)
    },
    [],
  )

  useEffect(() => {
    if (phaseRef.current === 'ready' || phaseRef.current === 'finished') {
      geomRef.current = buildCourse(course)
      if (phaseRef.current === 'ready') {
        const { marbles } = buildMarbles(activeParticipants, false)
        marblesRef.current = marbles
      }
    }
  }, [activeParticipants, course])

  // Record winner helper
  const crownWinner = useCallback(
    (winner: FinishEntry, currentFinishes: FinishEntry[], totalCount: number) => {
      if (winnerCrownedRef.current) return
      winnerCrownedRef.current = true
      setRoundWinner(winner)
      soundRef.current?.playFinishChime(soundEnabledRef.current)

      roundCounterRef.current += 1
      const roundNum = roundCounterRef.current
      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })

      const podiumSlice =
        winModeRef.current === 'first'
          ? currentFinishes.slice(0, 3).map((e) => ({
              name: e.name,
              finishTimeMs: e.finishTimeMs,
            }))
          : currentFinishes
              .slice(-3)
              .reverse()
              .map((e) => ({
                name: e.name,
                finishTimeMs: e.finishTimeMs,
              }))

      const record: RoundRecord = {
        id: `round-${roundNum}-${winner.marbleId}`,
        round: roundNum,
        winnerName: winner.name,
        winnerColor: winner.color,
        winnerMarbleNumber: winner.marbleNumber,
        course: courseRef.current,
        winMode: winModeRef.current,
        finishTimeMs: winner.finishTimeMs,
        podium: podiumSlice,
        totalMarbles: totalCount,
        timestamp: nowStr,
      }

      setHistory((prev) => [record, ...prev].slice(0, 50))
      setHitCounts((prev) => ({
        ...prev,
        [winner.name]: (prev[winner.name] ?? 0) + 1,
      }))

      if (noRepeatRef.current) {
        setEliminatedNames((prev) => {
          const next = new Set(prev)
          next.add(winner.name)
          return next
        })
      }
    },
    [],
  )

  // Launch a new race using CSPRNG
  const handleDropMarbles = useCallback(() => {
    if (activeParticipants.length === 0) return
    if (!soundRef.current) {
      soundRef.current = new MarbleSoundEngine()
    }
    winModeRef.current = winMode
    setRoundWinMode(winMode)
    geomRef.current = buildCourse(course)
    const { marbles } = buildMarbles(activeParticipants, true)
    marblesRef.current = marbles
    sparksRef.current = []
    finishListRef.current = []
    raceElapsedRef.current = 0
    firstFinishAtRef.current = null
    winnerCrownedRef.current = false
    slowMoActiveRef.current = false
    slowMoDurationRef.current = 0
    gateOpenProgressRef.current = 0.05
    phaseRef.current = 'racing'
    setRacePhase('racing')
    setSlowMoActive(false)
    setFinishEntries([])
    setRoundWinner(null)
    setElapsedMsUi(0)

    soundRef.current.playGateRelease(soundEnabledRef.current)
  }, [activeParticipants, course, winMode])

  // Fast-forward / instant finish remaining marbles cleanly
  const handleInstantFinish = useCallback(() => {
    if (phaseRef.current !== 'racing' && phaseRef.current !== 'podium') return
    const unfinished = marblesRef.current.filter((m) => !m.finished)
    // Sort unfinished marbles by how close they already are to the finish gate (plus tiny CSPRNG tie-break)
    const scored = unfinished.map((m) => ({
      marble: m,
      score: m.y + Math.max(0, m.vy * 0.15) - Math.abs(m.x - ARENA_W / 2) * 0.2 + randomFloat() * 18,
    }))
    scored.sort((a, b) => b.score - a.score)

    let baseMs = Math.round(raceElapsedRef.current * 1000)
    const list = [...finishListRef.current]
    for (const entry of scored) {
      baseMs += 45 + randomInt(15, 75)
      const m = entry.marble
      m.finished = true
      m.finishTimeMs = baseMs
      m.finishRank = list.length + 1
      m.y = FINISH_Y + 36
      const fe: FinishEntry = {
        marbleId: m.id,
        marbleNumber: m.number,
        participantId: m.participantId,
        name: m.name,
        color: m.color,
        finishTimeMs: baseMs,
        rank: m.finishRank,
      }
      list.push(fe)
    }

    finishListRef.current = list
    setFinishEntries(list)
    setElapsedMsUi(baseMs)

    if (!winnerCrownedRef.current && list.length > 0) {
      const winner = winModeRef.current === 'first' ? list[0] : list[list.length - 1]
      crownWinner(winner, list, marblesRef.current.length)
    } else if (winModeRef.current === 'first' && list.length > 0) {
      // Update latest history podium if 2nd/3rd were completed via instant finish
      setHistory((prev) => {
        if (prev.length === 0) return prev
        const [first, ...rest] = prev
        return [
          {
            ...first,
            podium: list.slice(0, 3).map((e) => ({
              name: e.name,
              finishTimeMs: e.finishTimeMs,
            })),
          },
          ...rest,
        ]
      })
    }

    slowMoActiveRef.current = false
    setSlowMoActive(false)
    phaseRef.current = 'finished'
    setRacePhase('finished')
  }, [crownWinner])

  const handleSelectPreset = useCallback(
    (nextPreset: PresetId) => {
      setPreset(nextPreset)
      setHasCustomInput(false)
      setEntriesText(PRESETS[nextPreset][locale])
      setEliminatedNames(new Set())
      setRoundWinner(null)
      stageReadyArena(parseParticipants(PRESETS[nextPreset][locale]), course)
    },
    [course, locale, stageReadyArena],
  )

  const handleShuffleList = useCallback(() => {
    const lines = entriesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) return
    const shuffled = shuffleArray(lines).join('\n')
    setHasCustomInput(true)
    setEntriesText(shuffled)
  }, [entriesText])

  const handleResetRoster = useCallback(() => {
    setEliminatedNames(new Set())
    setRoundWinner(null)
    stageReadyArena(allParticipants, course)
  }, [allParticipants, course, stageReadyArena])

  const handleCourseChange = useCallback(
    (nextCourse: CourseId) => {
      setCourse(nextCourse)
      geomRef.current = buildCourse(nextCourse)
      if (phaseRef.current !== 'racing' && phaseRef.current !== 'podium') {
        stageReadyArena(activeParticipants, nextCourse)
      }
    },
    [activeParticipants, stageReadyArena],
  )

  const handleWinModeChange = useCallback((nextMode: WinMode) => {
    if (phaseRef.current === 'racing' || phaseRef.current === 'podium') return
    setWinMode(nextMode)
    winModeRef.current = nextMode
  }, [])

  // -------------------------------------------------------------------------
  // Main 2D Physics & Canvas Render Loop
  // -------------------------------------------------------------------------
  useEffect(() => {
    let rafId = 0
    let lastTs = performance.now()
    let lastUiSync = lastTs

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      const sparks = sparksRef.current
      for (let i = 0; i < count; i++) {
        const angle = randomFloat() * Math.PI * 2
        const speed = 70 + randomFloat() * 190
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.34 + randomFloat() * 0.2,
          maxLife: 0.54,
          color,
          size: 2 + randomFloat() * 2.4,
        })
      }
      if (sparks.length > 140) {
        sparks.splice(0, sparks.length - 140)
      }
    }

    const collideSegment = (
      m: Marble,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      halfThick: number,
      restitution: number,
      surfaceVx = 0,
      surfaceVy = 0,
      sweepFactor = 0,
    ): boolean => {
      const dx = x2 - x1
      const dy = y2 - y1
      const lenSq = dx * dx + dy * dy
      if (lenSq < 1e-6) return false
      let t = ((m.x - x1) * dx + (m.y - y1) * dy) / lenSq
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const px = x1 + t * dx
      const py = y1 + t * dy
      const rx = m.x - px
      const ry = m.y - py
      const distSq = rx * rx + ry * ry
      const minDist = m.radius + halfThick
      if (distSq >= minDist * minDist || distSq < 1e-9) return false

      const dist = Math.sqrt(distSq)
      const nx = rx / dist
      const ny = ry / dist
      const overlap = minDist - dist
      m.x += nx * overlap
      m.y += ny * overlap

      const rvx = m.vx - surfaceVx
      const rvy = m.vy - surfaceVy
      const vn = rvx * nx + rvy * ny
      if (vn < 0) {
        const impulse = -(1 + restitution) * vn
        m.vx += impulse * nx + surfaceVx * sweepFactor
        m.vy += impulse * ny + surfaceVy * sweepFactor
        return true
      }
      return false
    }

    const stepPhysics = (rawDt: number) => {
      const phase = phaseRef.current
      const geom = geomRef.current
      const marbles = marblesRef.current
      const sparks = sparksRef.current

      // Decay visual flashes & sparks even when idle/finished
      for (const p of geom.pegs) {
        if (p.flash > 0) p.flash = Math.max(0, p.flash - rawDt * 4)
      }
      for (const b of geom.bumpers) {
        if (b.flash > 0) b.flash = Math.max(0, b.flash - rawDt * 3.5)
        if (b.scale > 1) b.scale = Math.max(1, b.scale - rawDt * 2.2)
      }
      for (const s of geom.spinners) {
        if (s.flash > 0) s.flash = Math.max(0, s.flash - rawDt * 4)
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]
        sp.life -= rawDt
        if (sp.life <= 0) {
          sparks.splice(i, 1)
        } else {
          sp.x += sp.vx * rawDt
          sp.y += sp.vy * rawDt
          sp.vy += 260 * rawDt
        }
      }

      // Gently spin windmills in ready/finished preview too
      if (phase !== 'racing' && phase !== 'podium') {
        for (const sp of geom.spinners) {
          sp.angle += sp.omega * 0.45 * rawDt
        }
        return
      }

      // Animate start gate opening
      if (gateOpenProgressRef.current < 1) {
        gateOpenProgressRef.current = Math.min(1, gateOpenProgressRef.current + rawDt * 4.5)
      }

      // Evaluate Slow-Mo Finish condition
      const activeMarbles = marbles.filter((m) => !m.finished)
      let shouldSlowMo = false
      if (slowMoEnabledRef.current && slowMoDurationRef.current < 2.6) {
        if (winModeRef.current === 'first') {
          if (finishListRef.current.length === 0) {
            shouldSlowMo = activeMarbles.some((m) => m.y >= SLOWMO_ZONE_Y)
          }
        } else {
          // Last marble standing: dramatic slow-mo when final 2 battle in finish zone (or final 1 if single marble)
          if (activeMarbles.length <= 2 && activeMarbles.length >= 1) {
            shouldSlowMo = activeMarbles.some((m) => m.y >= SLOWMO_ZONE_Y)
          }
        }
      }

      if (shouldSlowMo) {
        slowMoDurationRef.current += rawDt
      }
      if (shouldSlowMo !== slowMoActiveRef.current) {
        slowMoActiveRef.current = shouldSlowMo
        setSlowMoActive(shouldSlowMo)
      }

      const timeScale = shouldSlowMo ? 0.35 : 1.0
      const simDt = rawDt * timeScale
      raceElapsedRef.current += simDt
      const subDt = simDt / SUBSTEPS

      const elapsedSec = raceElapsedRef.current
      const extraDownBias = elapsedSec > 20 ? 180 : 0

      let newlyFinished = false

      for (let step = 0; step < SUBSTEPS; step++) {
        // Rotate spinners
        for (const sp of geom.spinners) {
          sp.angle += sp.omega * subDt
        }

        // Integrate active marbles + obstacle collisions
        for (let i = 0; i < marbles.length; i++) {
          const m = marbles[i]
          if (m.finished) {
            // Let finished marbles smoothly coast off bottom edge without colliding
            if (m.y < ARENA_H + 40) {
              m.vy += GRAVITY * 0.7 * subDt
              m.y += m.vy * subDt
              m.x += m.vx * 0.4 * subDt
            }
            continue
          }

          // Gravity & mild air drag
          m.vy += (GRAVITY + extraDownBias) * subDt
          m.vx *= 1 - 0.1 * subDt
          m.vy *= 1 - 0.05 * subDt

          // Clamp velocity to avoid tunneling
          const spdSq = m.vx * m.vx + m.vy * m.vy
          if (spdSq > MAX_SPEED * MAX_SPEED) {
            const scale = MAX_SPEED / Math.sqrt(spdSq)
            m.vx *= scale
            m.vy *= scale
          }

          m.x += m.vx * subDt
          m.y += m.vy * subDt

          // Arena boundary walls
          if (m.x - m.radius < LEFT_WALL) {
            m.x = LEFT_WALL + m.radius
            m.vx = Math.abs(m.vx) * 0.7
          } else if (m.x + m.radius > RIGHT_WALL) {
            m.x = RIGHT_WALL - m.radius
            m.vx = -Math.abs(m.vx) * 0.7
          }
          if (m.y - m.radius < TOP_WALL) {
            m.y = TOP_WALL + m.radius
            m.vy = Math.abs(m.vy) * 0.55
          }

          // Guide rails
          for (let rIdx = 0; rIdx < geom.rails.length; rIdx++) {
            const rail = geom.rails[rIdx]
            collideSegment(
              m,
              rail.x1,
              rail.y1,
              rail.x2,
              rail.y2,
              rail.thickness * 0.5,
              0.62,
            )
          }

          // Static pegs
          for (let pIdx = 0; pIdx < geom.pegs.length; pIdx++) {
            const peg = geom.pegs[pIdx]
            const dx = m.x - peg.x
            const dy = m.y - peg.y
            const minD = m.radius + peg.r
            const dSq = dx * dx + dy * dy
            if (dSq < minD * minD && dSq > 1e-8) {
              const d = Math.sqrt(dSq)
              const nx = dx / d
              const ny = dy / d
              m.x += nx * (minD - d)
              m.y += ny * (minD - d)
              const vn = m.vx * nx + m.vy * ny
              if (vn < 0) {
                const j = -(1 + 0.72) * vn
                m.vx += j * nx
                m.vy += j * ny
                // Prevent dead-center peg balancing with CSPRNG horizontal micro-nudge
                if (Math.abs(nx) < 0.14) {
                  m.vx += (randomFloat() < 0.5 ? -1 : 1) * (24 + randomFloat() * 32)
                }
                peg.flash = 1
                soundRef.current?.playPegTap(soundEnabledRef.current)
              }
            }
          }

          // Elastic kick-bumpers
          for (let bIdx = 0; bIdx < geom.bumpers.length; bIdx++) {
            const b = geom.bumpers[bIdx]
            const dx = m.x - b.x
            const dy = m.y - b.y
            const minD = m.radius + b.r
            const dSq = dx * dx + dy * dy
            if (dSq < minD * minD && dSq > 1e-8) {
              const d = Math.sqrt(dSq)
              const nx = dx / d
              const ny = dy / d
              m.x += nx * (minD - d + 0.5)
              m.y += ny * (minD - d + 0.5)

              const vn = m.vx * nx + m.vy * ny
              const speedBefore = Math.sqrt(m.vx * m.vx + m.vy * m.vy)
              if (vn < 0) {
                m.vx -= 1.85 * vn * nx
                m.vy -= 1.85 * vn * ny
              }
              // Add elastic kick impulse outward
              const kickMag = b.kick * (0.9 + randomFloat() * 0.22)
              m.vx += nx * kickMag * 0.65 + (randomFloat() - 0.5) * 35
              m.vy += ny * kickMag * 0.65

              b.flash = 1
              b.scale = 1.24
              m.bumperHits += 1
              spawnSparks(
                b.x + nx * b.r,
                b.y + ny * b.r,
                b.color,
                7,
              )
              soundRef.current?.playBumperClink(
                soundEnabledRef.current,
                speedBefore / 600,
              )
            }
          }

          // Rotating windmill / spinner bars
          for (let sIdx = 0; sIdx < geom.spinners.length; sIdx++) {
            const sp = geom.spinners[sIdx]
            const bladePairs = sp.blades === 4 ? 2 : 1
            for (let bp = 0; bp < bladePairs; bp++) {
              const ang = sp.angle + (bp * Math.PI) / 2
              const cos = Math.cos(ang)
              const sin = Math.sin(ang)
              const x1 = sp.x - cos * sp.halfLen
              const y1 = sp.y - sin * sp.halfLen
              const x2 = sp.x + cos * sp.halfLen
              const y2 = sp.y + sin * sp.halfLen

              // Closest point for rotational tangential velocity
              const dx = x2 - x1
              const dy = y2 - y1
              const lenSq = dx * dx + dy * dy
              const t = Math.max(
                0,
                Math.min(1, ((m.x - x1) * dx + (m.y - y1) * dy) / lenSq),
              )
              const px = x1 + t * dx
              const py = y1 + t * dy
              const armX = px - sp.x
              const armY = py - sp.y
              const surfVx = -sp.omega * armY
              const surfVy = sp.omega * armX

              const hit = collideSegment(
                m,
                x1,
                y1,
                x2,
                y2,
                sp.thickness * 0.5,
                0.78,
                surfVx,
                surfVy,
                0.24,
              )
              if (hit) {
                sp.flash = 1
                soundRef.current?.playPegTap(soundEnabledRef.current)
              }
            }
          }

          // Anti-stuck micro-impulse detector
          const speedNow = Math.sqrt(m.vx * m.vx + m.vy * m.vy)
          if (speedNow < 30 && m.y < FINISH_Y - 12) {
            m.stuckTime += subDt
            if (m.stuckTime > 0.32) {
              m.vx += (randomFloat() - 0.5) * 280
              m.vy -= 95 + randomFloat() * 145
              m.stuckTime = 0
              spawnSparks(m.x, m.y, m.color, 4)
            }
          } else {
            m.stuckTime = Math.max(0, m.stuckTime - subDt * 2)
          }

          // Check finish gate crossing
          if (m.y >= FINISH_Y) {
            m.finished = true
            const finishMs = Math.max(1, Math.round(raceElapsedRef.current * 1000))
            m.finishTimeMs = finishMs
            m.finishRank = finishListRef.current.length + 1
            const entry: FinishEntry = {
              marbleId: m.id,
              marbleNumber: m.number,
              participantId: m.participantId,
              name: m.name,
              color: m.color,
              finishTimeMs: finishMs,
              rank: m.finishRank,
            }
            finishListRef.current.push(entry)
            newlyFinished = true
            spawnSparks(m.x, FINISH_Y, m.color, 10)

            if (winModeRef.current === 'first') {
              if (finishListRef.current.length === 1) {
                firstFinishAtRef.current = raceElapsedRef.current
                phaseRef.current = 'podium'
                setRacePhase('podium')
                crownWinner(entry, finishListRef.current, marbles.length)
              } else {
                soundRef.current?.playCrossPop(soundEnabledRef.current)
                // Keep podium up to date in latest history entry
                if (finishListRef.current.length <= 3) {
                  const updatedPodium = finishListRef.current
                    .slice(0, 3)
                    .map((e) => ({ name: e.name, finishTimeMs: e.finishTimeMs }))
                  setHistory((prev) => {
                    if (prev.length === 0) return prev
                    const [head, ...tail] = prev
                    return [{ ...head, podium: updatedPodium }, ...tail]
                  })
                }
              }
            } else {
              // Last marble standing
              if (finishListRef.current.length < marbles.length) {
                soundRef.current?.playCrossPop(soundEnabledRef.current)
              } else {
                crownWinner(entry, finishListRef.current, marbles.length)
                phaseRef.current = 'finished'
                setRacePhase('finished')
              }
            }
          }
        }

        // Marble-to-marble elastic collisions
        for (let i = 0; i < marbles.length; i++) {
          const a = marbles[i]
          if (a.finished) continue
          for (let j = i + 1; j < marbles.length; j++) {
            const b = marbles[j]
            if (b.finished) continue
            const dx = b.x - a.x
            const dy = b.y - a.y
            const minD = a.radius + b.radius
            const dSq = dx * dx + dy * dy
            if (dSq < minD * minD && dSq > 1e-8) {
              const d = Math.sqrt(dSq)
              const nx = dx / d
              const ny = dy / d
              const overlap = (minD - d) * 0.5
              a.x -= nx * overlap
              a.y -= ny * overlap
              b.x += nx * overlap
              b.y += ny * overlap

              const rvx = b.vx - a.vx
              const rvy = b.vy - a.vy
              const vn = rvx * nx + rvy * ny
              if (vn < 0) {
                const imp = -(1 + 0.78) * vn * 0.5
                a.vx -= imp * nx
                a.vy -= imp * ny
                b.vx += imp * nx
                b.vy += imp * ny
              }
            }
          }
        }
      }

      // Record motion trails once per render frame
      for (const m of marbles) {
        if (!m.finished) {
          m.trail.push({ x: m.x, y: m.y })
          if (m.trail.length > 10) {
            m.trail.shift()
          }
        } else if (m.trail.length > 0) {
          m.trail.shift()
        }
      }

      if (newlyFinished) {
        setFinishEntries([...finishListRef.current])
      }

      // Check race completion conditions
      const allDone = marbles.every((m) => m.finished)
      if (winModeRef.current === 'first' && firstFinishAtRef.current !== null) {
        const sinceFirst = raceElapsedRef.current - firstFinishAtRef.current
        const podiumFull = finishListRef.current.length >= Math.min(3, marbles.length)
        if (allDone || (podiumFull && sinceFirst > 1.8) || sinceFirst > 4.5) {
          phaseRef.current = 'finished'
          setRacePhase('finished')
          slowMoActiveRef.current = false
          setSlowMoActive(false)
        }
      } else if (allDone && phaseRef.current !== 'finished') {
        phaseRef.current = 'finished'
        setRacePhase('finished')
        slowMoActiveRef.current = false
        setSlowMoActive(false)
      }
    }

    const drawArena = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const targetW = Math.round(ARENA_W * dpr)
      const targetH = Math.round(ARENA_H * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const pal = paletteRef.current ?? readCanvasPalette()
      const geom = geomRef.current
      const marbles = marblesRef.current
      const sparks = sparksRef.current

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_H)
      bgGrad.addColorStop(0, pal.bgTop)
      bgGrad.addColorStop(1, pal.bgBottom)
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, ARENA_W, ARENA_H)

      // Subtle pinball blueprint grid
      ctx.strokeStyle = pal.gridLine
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let gx = LEFT_WALL; gx <= RIGHT_WALL; gx += 32) {
        ctx.moveTo(gx, TOP_WALL)
        ctx.lineTo(gx, ARENA_H - 12)
      }
      for (let gy = TOP_WALL; gy <= ARENA_H - 12; gy += 32) {
        ctx.moveTo(LEFT_WALL, gy)
        ctx.lineTo(RIGHT_WALL, gy)
      }
      ctx.stroke()

      // Slow-mo photo finish zone tint (bottom 18%)
      if (slowMoEnabledRef.current) {
        ctx.save()
        ctx.fillStyle = slowMoActiveRef.current
          ? pal.isEink
            ? 'rgba(0,0,0,0.08)'
            : 'rgba(244, 63, 94, 0.14)'
          : pal.isEink
            ? 'rgba(0,0,0,0.03)'
            : 'rgba(245, 158, 11, 0.05)'
        ctx.fillRect(LEFT_WALL, SLOWMO_ZONE_Y, RIGHT_WALL - LEFT_WALL, FINISH_Y - SLOWMO_ZONE_Y)
        ctx.setLineDash([6, 6])
        ctx.strokeStyle = slowMoActiveRef.current ? pal.accent : pal.gridLine
        ctx.lineWidth = slowMoActiveRef.current ? 1.8 : 1
        ctx.beginPath()
        ctx.moveTo(LEFT_WALL, SLOWMO_ZONE_Y)
        ctx.lineTo(RIGHT_WALL, SLOWMO_ZONE_Y)
        ctx.stroke()
        ctx.restore()
      }

      // Upper start hopper area
      ctx.fillStyle = pal.hopperFill
      ctx.fillRect(LEFT_WALL, TOP_WALL, RIGHT_WALL - LEFT_WALL, GATE_Y - TOP_WALL)

      // Start gate doors (slide open when racing)
      const openRatio = gateOpenProgressRef.current
      const doorWidth = ((RIGHT_WALL - LEFT_WALL) / 2) * (1 - openRatio)
      if (doorWidth > 1) {
        ctx.save()
        ctx.strokeStyle = pal.accent
        ctx.lineWidth = 4
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(LEFT_WALL + 4, GATE_Y)
        ctx.lineTo(LEFT_WALL + doorWidth, GATE_Y)
        ctx.moveTo(RIGHT_WALL - 4, GATE_Y)
        ctx.lineTo(RIGHT_WALL - doorWidth, GATE_Y)
        ctx.stroke()

        if (openRatio < 0.05) {
          ctx.fillStyle = pal.inkMuted
          ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
          ctx.textAlign = 'center'
          ctx.fillText(gateLabelRef.current, ARENA_W / 2, GATE_Y + 15)
        }
        ctx.restore()
      }

      // Outer cabinet walls
      ctx.save()
      ctx.strokeStyle = pal.railStroke
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(LEFT_WALL, TOP_WALL)
      ctx.lineTo(LEFT_WALL, 566)
      ctx.moveTo(RIGHT_WALL, TOP_WALL)
      ctx.lineTo(RIGHT_WALL, 566)
      ctx.moveTo(LEFT_WALL, TOP_WALL)
      ctx.lineTo(RIGHT_WALL, TOP_WALL)
      ctx.stroke()
      ctx.restore()

      // Checkered finish gate band
      const tileSize = 12
      const gateW = GATE_RIGHT_X - GATE_LEFT_X
      const cols = Math.floor(gateW / tileSize)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? pal.gateLight : pal.gateDark
          ctx.fillRect(
            GATE_LEFT_X + c * tileSize,
            FINISH_Y - tileSize + r * tileSize,
            tileSize,
            tileSize,
          )
        }
      }
      ctx.fillStyle = pal.inkMuted
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.fillText(finishLabelRef.current, ARENA_W / 2, FINISH_Y + 26)

      // Guide rails
      ctx.save()
      ctx.lineCap = 'round'
      for (const rail of geom.rails) {
        ctx.strokeStyle = pal.railStroke
        ctx.lineWidth = rail.thickness + 2
        ctx.beginPath()
        ctx.moveTo(rail.x1, rail.y1)
        ctx.lineTo(rail.x2, rail.y2)
        ctx.stroke()

        ctx.strokeStyle = pal.railHighlight
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(rail.x1, rail.y1 - 1)
        ctx.lineTo(rail.x2, rail.y2 - 1)
        ctx.stroke()
      }
      ctx.restore()

      // Static pegs
      for (const peg of geom.pegs) {
        ctx.save()
        if (peg.flash > 0 && !pal.isEink) {
          ctx.beginPath()
          ctx.arc(peg.x, peg.y, peg.r + 5 * peg.flash, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(251, 191, 36, ${0.45 * peg.flash})`
          ctx.fill()
        }
        ctx.beginPath()
        ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2)
        ctx.fillStyle = peg.flash > 0.25 && !pal.isEink ? '#fde68a' : pal.pegFill
        ctx.fill()
        ctx.lineWidth = 1.6
        ctx.strokeStyle = pal.pegStroke
        ctx.stroke()

        // Tiny specular dot
        if (!pal.isEink) {
          ctx.beginPath()
          ctx.arc(peg.x - peg.r * 0.3, peg.y - peg.r * 0.3, peg.r * 0.28, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(255,255,255,0.65)'
          ctx.fill()
        }
        ctx.restore()
      }

      // Elastic kick-bumpers
      for (const b of geom.bumpers) {
        const r = b.r * b.scale
        ctx.save()
        if (!pal.isEink) {
          // Outer neon halo
          const haloGrad = ctx.createRadialGradient(b.x, b.y, r * 0.6, b.x, b.y, r * 1.55)
          haloGrad.addColorStop(0, b.flash > 0.1 ? `${b.color}aa` : `${b.color}44`)
          haloGrad.addColorStop(1, `${b.color}00`)
          ctx.fillStyle = haloGrad
          ctx.beginPath()
          ctx.arc(b.x, b.y, r * 1.55, 0, Math.PI * 2)
          ctx.fill()
        }

        // Main bumper disc
        ctx.beginPath()
        ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
        ctx.fillStyle = pal.isEink ? pal.pegFill : b.flash > 0.3 ? '#ffffff' : b.color
        ctx.fill()
        ctx.lineWidth = pal.isEink ? 2.5 : 3
        ctx.strokeStyle = pal.isEink ? pal.ink : '#ffffff'
        ctx.stroke()

        // Inner concentric ring
        ctx.beginPath()
        ctx.arc(b.x, b.y, r * 0.56, 0, Math.PI * 2)
        ctx.strokeStyle = pal.isEink ? pal.ink : 'rgba(255,255,255,0.75)'
        ctx.lineWidth = 2
        ctx.stroke()

        // Center star / bolt
        ctx.beginPath()
        ctx.arc(b.x, b.y, r * 0.22, 0, Math.PI * 2)
        ctx.fillStyle = pal.isEink ? pal.ink : '#ffffff'
        ctx.fill()
        ctx.restore()
      }

      // Rotating windmills / spinners
      for (const sp of geom.spinners) {
        ctx.save()
        ctx.translate(sp.x, sp.y)
        ctx.rotate(sp.angle)
        const bladePairs = sp.blades === 4 ? 2 : 1
        for (let bp = 0; bp < bladePairs; bp++) {
          ctx.save()
          ctx.rotate((bp * Math.PI) / 2)
          ctx.fillStyle = sp.flash > 0.25 && !pal.isEink ? '#fef08a' : pal.spinnerFill
          ctx.strokeStyle = pal.spinnerStroke
          ctx.lineWidth = 1.6
          const w = sp.halfLen * 2
          const h = sp.thickness
          ctx.beginPath()
          ctx.roundRect(-sp.halfLen, -h / 2, w, h, h / 2)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
        // Center hub rivet
        ctx.beginPath()
        ctx.arc(0, 0, sp.thickness * 0.95, 0, Math.PI * 2)
        ctx.fillStyle = pal.spinnerHub
        ctx.fill()
        ctx.strokeStyle = pal.spinnerStroke
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.restore()
      }

      // Determine leader (first mode) or sole survivor (last mode) for highlight ring
      let highlightMarbleId: string | null = null
      if (phaseRef.current === 'racing' || phaseRef.current === 'podium') {
        const active = marbles.filter((m) => !m.finished)
        if (winModeRef.current === 'first' && finishListRef.current.length === 0 && active.length > 0) {
          let lead = active[0]
          for (const m of active) {
            if (m.y > lead.y) lead = m
          }
          highlightMarbleId = lead.id
        } else if (winModeRef.current === 'last' && active.length === 1) {
          highlightMarbleId = active[0].id
        }
      }

      // Motion trails
      for (const m of marbles) {
        if (m.trail.length < 2) continue
        ctx.save()
        for (let t = 1; t < m.trail.length; t++) {
          const prevPt = m.trail[t - 1]
          const pt = m.trail[t]
          const ratio = t / m.trail.length
          ctx.strokeStyle = pal.isEink
            ? `rgba(20,20,20,${(ratio * 0.28).toFixed(2)})`
            : `${m.color}${Math.round(ratio * 110)
                .toString(16)
                .padStart(2, '0')}`
          ctx.lineWidth = Math.max(1.5, m.radius * 1.1 * ratio)
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(prevPt.x, prevPt.y)
          ctx.lineTo(pt.x, pt.y)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Marbles
      for (const m of marbles) {
        if (m.y > ARENA_H + 34) continue
        ctx.save()

        // Leader / final survivor halo
        if (m.id === highlightMarbleId && !pal.isEink) {
          ctx.beginPath()
          ctx.arc(m.x, m.y, m.radius + 4.5, 0, Math.PI * 2)
          ctx.strokeStyle = '#fbbf24'
          ctx.lineWidth = 2.5
          ctx.stroke()
        }

        // Drop shadow
        if (!pal.isEink) {
          ctx.beginPath()
          ctx.arc(m.x + 1.5, m.y + 2.5, m.radius, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
          ctx.fill()
        }

        // Marble sphere body
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2)
        if (pal.isEink) {
          ctx.fillStyle = pal.pegFill
          ctx.fill()
          ctx.lineWidth = 2
          ctx.strokeStyle = pal.ink
          ctx.stroke()
        } else {
          const grad = ctx.createRadialGradient(
            m.x - m.radius * 0.32,
            m.y - m.radius * 0.35,
            m.radius * 0.12,
            m.x,
            m.y,
            m.radius,
          )
          grad.addColorStop(0, '#ffffff')
          grad.addColorStop(0.28, m.color)
          grad.addColorStop(1, '#0f172a')
          ctx.fillStyle = grad
          ctx.fill()
          ctx.lineWidth = 1.2
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'
          ctx.stroke()

          // Crisp specular highlight arc
          ctx.beginPath()
          ctx.arc(
            m.x - m.radius * 0.34,
            m.y - m.radius * 0.34,
            m.radius * 0.24,
            0,
            Math.PI * 2,
          )
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
          ctx.fill()
        }

        // Label (tag/initials or number)
        ctx.font = `800 ${m.radius <= 12 ? 8.5 : 9.5}px ui-sans-serif, system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const displayLabel = marbles.length > 20 ? String(m.number) : m.tag
        if (!pal.isEink) {
          ctx.lineWidth = 2.6
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)'
          ctx.strokeText(displayLabel, m.x, m.y + 0.5)
          ctx.fillStyle = '#ffffff'
          ctx.fillText(displayLabel, m.x, m.y + 0.5)
        } else {
          ctx.fillStyle = pal.ink
          ctx.fillText(displayLabel, m.x, m.y + 0.5)
        }
        ctx.restore()
      }

      // Bumper & finish sparks
      if (!pal.isEink) {
        for (const sp of sparks) {
          const alpha = Math.max(0, sp.life / sp.maxLife)
          ctx.save()
          ctx.globalAlpha = alpha
          ctx.fillStyle = sp.color
          ctx.beginPath()
          ctx.arc(sp.x, sp.y, sp.size * alpha, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
      }

      // Slow-Mo HUD Pill on canvas
      if (slowMoActiveRef.current) {
        ctx.save()
        const pillW = 148
        const pillH = 26
        const px = ARENA_W / 2 - pillW / 2
        const py = SLOWMO_ZONE_Y - 34
        ctx.fillStyle = pal.isEink ? pal.ink : 'rgba(244, 63, 94, 0.92)'
        ctx.beginPath()
        ctx.roundRect(px, py, pillW, pillH, 13)
        ctx.fill()
        ctx.fillStyle = pal.isEink ? pal.pegFill : '#ffffff'
        ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(slowMoLabelRef.current, ARENA_W / 2, py + pillH / 2 + 0.5)
        ctx.restore()
      }
    }

    const tick = (now: number) => {
      const rawDt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      stepPhysics(rawDt)
      drawArena()

      if (
        (phaseRef.current === 'racing' || phaseRef.current === 'podium') &&
        now - lastUiSync > 90
      ) {
        lastUiSync = now
        setElapsedMsUi(Math.round(raceElapsedRef.current * 1000))
      }

      rafId = window.requestAnimationFrame(tick)
    }

    // Ensure initial marbles are populated on client mount
    if (marblesRef.current.length === 0 && activeParticipants.length > 0) {
      const { marbles } = buildMarbles(activeParticipants, false)
      marblesRef.current = marbles
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crownWinner])

  // -------------------------------------------------------------------------
  // Derived Stats, Copy Text & CSV Export
  // -------------------------------------------------------------------------
  const topWinnerEntry = useMemo(() => {
    const entries = Object.entries(hitCounts)
    if (entries.length === 0) return null
    entries.sort((a, b) => b[1] - a[1])
    return { name: entries[0][0], count: entries[0][1] }
  }, [hitCounts])

  const hitDistribution = useMemo(() => {
    const totalWins = Object.values(hitCounts).reduce((a, b) => a + b, 0)
    if (totalWins === 0) return []
    return Object.entries(hitCounts)
      .map(([name, count]) => {
        const match = allParticipants.find((p) => p.name === name)
        return {
          name,
          count,
          pct: Math.round((count / totalWins) * 100),
          color: match?.color ?? '#6366f1',
        }
      })
      .sort((a, b) => b.count - a.count)
  }, [hitCounts, allParticipants])

  const courseName = useCallback(
    (id: CourseId) =>
      id === 'classic'
        ? copy.courseClassic
        : id === 'windmill'
          ? copy.courseWindmill
          : copy.courseGauntlet,
    [copy.courseClassic, copy.courseGauntlet, copy.courseWindmill],
  )

  const modeName = useCallback(
    (m: WinMode) => (m === 'first' ? copy.modeFirst : copy.modeLast),
    [copy.modeFirst, copy.modeLast],
  )

  const copySummaryText = useMemo(() => {
    if (history.length === 0) return ''
    return history
      .map((rec) => {
        const podiumStr = rec.podium
          .map((p, idx) => `${idx + 1}. ${p.name} (${p.finishTimeMs}ms)`)
          .join(' | ')
        return `#${rec.round} [${rec.timestamp}] ${rec.winnerName} (${rec.finishTimeMs}ms) · ${courseName(rec.course)} · ${modeName(rec.winMode)}${podiumStr ? ` — ${podiumStr}` : ''}`
      })
      .join('\n')
  }, [history, courseName, modeName])

  const handleExportCsv = useCallback(() => {
    if (history.length === 0) return
    const header = [
      copy.colRound,
      copy.colWinner,
      copy.colCourse,
      copy.colMode,
      `${copy.colTime} (${copy.msUnit})`,
      copy.colPodium,
      copy.colTimestamp,
    ]
    const rows = history.map((rec) => [
      rec.round,
      rec.winnerName,
      courseName(rec.course),
      modeName(rec.winMode),
      rec.finishTimeMs,
      rec.podium.map((p, i) => `${i + 1}:${p.name}(${p.finishTimeMs}ms)`).join(' / '),
      rec.timestamp,
    ])
    const csv =
      '\uFEFF' +
      [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n')
    exportTextFile('pinball-marble-picker-history.csv', csv, 'text/csv;charset=utf-8')
  }, [history, copy, courseName, modeName])

  const isRunning = racePhase === 'racing' || racePhase === 'podium'
  const statusLabel =
    racePhase === 'ready'
      ? copy.statusReady
      : racePhase === 'racing'
        ? copy.statusRacing
        : racePhase === 'podium'
          ? copy.statusPodium
          : copy.statusFinished

  const displayWinMode: WinMode =
    roundWinner || finishEntries.length > 0 ? roundWinMode : winMode

  const podiumTop3 = useMemo(() => {
    if (displayWinMode === 'first') {
      return finishEntries.slice(0, 3)
    }
    return [...finishEntries].reverse().slice(0, 3)
  }, [finishEntries, displayWinMode])

  return (
    <div className="space-y-5">
      {/* Top KPI Tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={copy.statActiveMarbles}
          value={`${marbleAllocation.total} / ${MAX_MARBLES}`}
          sub={`${activeParticipants.length} ${copy.remainingSub}`}
        />
        <StatTile label={copy.statRounds} value={history.length} />
        <StatTile
          label={copy.statTopWinner}
          value={topWinnerEntry ? topWinnerEntry.name : copy.noneYet}
          sub={
            topWinnerEntry
              ? `${topWinnerEntry.count} ${copy.winsUnit}`
              : undefined
          }
        />
        <StatTile
          label={copy.statLastTime}
          value={
            roundWinner
              ? `${roundWinner.finishTimeMs.toLocaleString()} ${copy.msUnit}`
              : isRunning
                ? `${elapsedMsUi.toLocaleString()} ${copy.msUnit}`
                : copy.noneYet
          }
        />
      </div>

      {/* Main Split: Physics Arena (Left) + Controls & Standings (Right) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Interactive 2D Canvas Physics Arena */}
        <ToolPanel
          eyebrow={copy.arenaEyebrow}
          title={copy.arenaTitle}
          className="lg:col-span-7"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge
                tone={
                  slowMoActive
                    ? 'danger'
                    : isRunning
                      ? 'accent'
                      : racePhase === 'finished'
                        ? 'success'
                        : 'neutral'
                }
              >
                {slowMoActive ? copy.slowMoBadge : statusLabel}
              </ToolBadge>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>{soundEnabled ? copy.soundOn : copy.soundOff}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="flex flex-col items-center gap-4">
            {/* Responsive HiDPI Canvas */}
            <div className="relative w-full max-w-[540px] overflow-hidden border border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] shadow-sm">
              <canvas
                ref={canvasRef}
                width={ARENA_W}
                height={ARENA_H}
                className="block aspect-[640/720] w-full"
              />
            </div>

            {/* Alerts when roster exhausted */}
            {noRepeat && activeParticipants.length === 0 && allParticipants.length > 0 && (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-3.5 py-2.5 text-xs text-[var(--pt-ink)]">
                <span>{copy.allEliminated}</span>
                <ToolButton variant="primary" size="sm" onClick={handleResetRoster}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetRoster}</span>
                </ToolButton>
              </div>
            )}

            {allParticipants.length === 0 && (
              <div className="w-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs text-[var(--pt-ink-muted)]">
                {copy.needTwoWarning}
              </div>
            )}

            {/* Primary Arena Action Bar */}
            <div className="flex w-full flex-wrap items-center justify-center gap-2.5">
              <ToolButton
                variant="primary"
                disabled={
                  activeParticipants.length === 0 ||
                  racePhase === 'racing'
                }
                onClick={handleDropMarbles}
                className="px-6 py-2.5 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>
                  {racePhase === 'racing'
                    ? copy.droppingBtn
                    : racePhase === 'finished' || racePhase === 'podium'
                      ? copy.dropAgainBtn
                      : copy.dropBtn}
                </span>
              </ToolButton>

              {isRunning && (
                <ToolButton
                  variant="secondary"
                  onClick={handleInstantFinish}
                >
                  <FastForward className="h-4 w-4" />
                  <span>{copy.skipBtn}</span>
                </ToolButton>
              )}

              <ToolButton
                variant="ghost"
                onClick={() => stageReadyArena(activeParticipants, course)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetArenaBtn}</span>
              </ToolButton>
            </div>

            {/* Winner & Podium Highlight Banner */}
            {roundWinner && (
              <div className="w-full space-y-3 border border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-white/70 pt-mono text-sm font-extrabold text-white shadow"
                      style={{ backgroundColor: roundWinner.color }}
                    >
                      #{roundWinner.marbleNumber}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Trophy className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                        <span className="pt-label">
                          {displayWinMode === 'first'
                            ? copy.winnerBannerFirst
                            : copy.winnerBannerLast}
                        </span>
                      </div>
                      <div className="pt-display mt-0.5 text-2xl font-extrabold text-[var(--pt-accent)]">
                        {roundWinner.name}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolBadge tone="accent2">
                      {roundWinner.finishTimeMs.toLocaleString()} {copy.msUnit}
                    </ToolBadge>
                    <ToolBadge tone="neutral">{courseName(course)}</ToolBadge>
                  </div>
                </div>

                {/* Top 3 Podium Cards */}
                {podiumTop3.length > 0 && (
                  <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="pt-label mb-2">{copy.podiumTitle}</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {podiumTop3.map((entry, idx) => (
                        <div
                          key={entry.marbleId}
                          className={cn(
                            'flex items-center justify-between gap-2 border px-2.5 py-2 text-xs',
                            idx === 0
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)]',
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                              {idx === 0
                                ? copy.place1
                                : idx === 1
                                  ? copy.place2
                                  : copy.place3}
                            </span>
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: entry.color }}
                            />
                            <span className="truncate font-semibold text-[var(--pt-ink)]">
                              {entry.name}
                            </span>
                          </div>
                          <span className="pt-mono shrink-0 text-xs text-[var(--pt-ink-muted)]">
                            {entry.finishTimeMs}
                            {copy.msUnit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </ToolPanel>

        {/* Right Column: Configuration + Live Standings */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Course, Rules & Participants */}
          <ToolPanel
            eyebrow={copy.configEyebrow}
            title={copy.configTitle}
            actions={
              noRepeat && eliminatedNames.size > 0 ? (
                <ToolButton variant="ghost" size="sm" onClick={handleResetRoster}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetRoster}</span>
                </ToolButton>
              ) : undefined
            }
          >
            <div className="space-y-4">
              {/* Course Map & Win Mode */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ToolField label={copy.courseLabel}>
                  <ToolSelect
                    value={course}
                    onChange={(e) => handleCourseChange(e.target.value as CourseId)}
                  >
                    <option value="classic">{copy.courseClassic}</option>
                    <option value="windmill">{copy.courseWindmill}</option>
                    <option value="gauntlet">{copy.courseGauntlet}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.modeLabel}>
                  <ToolSelect
                    value={winMode}
                    disabled={isRunning}
                    onChange={(e) => handleWinModeChange(e.target.value as WinMode)}
                  >
                    <option value="first">{copy.modeFirst}</option>
                    <option value="last">{copy.modeLast}</option>
                  </ToolSelect>
                </ToolField>
              </div>

              {/* Rule Toggles */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5">
                <ToolToggle
                  checked={noRepeat}
                  onChange={(next) => {
                    setNoRepeat(next)
                    if (!next) setEliminatedNames(new Set())
                  }}
                  label={copy.noRepeatLabel}
                />
                <ToolToggle
                  checked={slowMoEnabled}
                  onChange={setSlowMoEnabled}
                  label={copy.slowMoLabel}
                />
              </div>

              {/* Presets */}
              <ToolField label={copy.presetsLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['standup', copy.presetStandup],
                      ['lunch', copy.presetLunch],
                      ['raffle', copy.presetRaffle],
                      ['classroom', copy.presetClassroom],
                      ['grandprix', copy.presetGrandprix],
                    ] as Array<[PresetId, string]>
                  ).map(([id, label]) => (
                    <ToolButton
                      key={id}
                      variant={!hasCustomInput && preset === id ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => handleSelectPreset(id)}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{label}</span>
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              {/* Participants Textarea */}
              <ToolField
                label={copy.entriesLabel}
                hint={copy.entriesHint}
                actions={
                  <ToolButton variant="ghost" size="sm" onClick={handleShuffleList}>
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>{copy.shuffleEntries}</span>
                  </ToolButton>
                }
              >
                <ToolTextarea
                  rows={6}
                  value={entriesText}
                  onChange={(e) => {
                    setHasCustomInput(true)
                    setEntriesText(e.target.value)
                  }}
                  placeholder={copy.entriesPlaceholder}
                />
              </ToolField>

              {(marbleAllocation.capped || participantsTruncated) && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--pt-warning)]">
                  <Gauge className="h-3.5 w-3.5 shrink-0" />
                  <span>{copy.cappedNotice}</span>
                </div>
              )}

              {/* Compact Marble Lineup Chips */}
              {allParticipants.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="pt-label flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {copy.rosterTitle}
                    </span>
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {marbleAllocation.total} {copy.marblesUnit}
                    </span>
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-2">
                    {allParticipants.map((p) => {
                      const isOut = noRepeat && eliminatedNames.has(p.name)
                      return (
                        <span
                          key={p.id}
                          className={cn(
                            'inline-flex items-center gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 text-xs font-medium text-[var(--pt-ink)]',
                            isOut && 'line-through opacity-40',
                          )}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="max-w-[110px] truncate">{p.name}</span>
                          {p.weight > 1 && (
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              ×{p.weight}
                            </span>
                          )}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Live Standings & Hit Counts */}
          <ToolPanel
            eyebrow={copy.liveStandingsEyebrow}
            title={copy.liveStandingsTitle}
          >
            <div className="space-y-4">
              {/* Live Gate Crossings */}
              <div>
                <div className="pt-label mb-1.5 flex items-center gap-1.5">
                  <Flag className="h-3 w-3" />
                  <span>
                    {displayWinMode === 'first'
                      ? copy.podiumTitle
                      : copy.eliminatedFeedTitle}
                  </span>
                </div>
                {finishEntries.length === 0 ? (
                  <div className="border border-dashed border-[var(--pt-border-subtle)] px-3 py-4 text-center text-xs text-[var(--pt-ink-muted)]">
                    {copy.waitingDrop}
                  </div>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {finishEntries.map((entry, idx) => {
                      const isWinnerRow = roundWinner?.marbleId === entry.marbleId
                      const isLastModeOut = displayWinMode === 'last' && !isWinnerRow
                      return (
                        <div
                          key={entry.marbleId}
                          className={cn(
                            'flex items-center justify-between gap-2 border px-2.5 py-1.5 text-xs',
                            isWinnerRow
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] font-semibold'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="pt-mono w-10 shrink-0 text-xs font-bold text-[var(--pt-ink-muted)]">
                              {displayWinMode === 'first'
                                ? `#${idx + 1}`
                                : isWinnerRow
                                  ? copy.survivorTag
                                  : `${copy.outTag} ${idx + 1}`}
                            </span>
                            <span
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full pt-mono text-[0.75rem] font-bold text-white"
                              style={{ backgroundColor: entry.color }}
                            >
                              {entry.marbleNumber}
                            </span>
                            <span
                              className={cn(
                                'truncate text-[var(--pt-ink)]',
                                isLastModeOut && 'line-through opacity-65',
                              )}
                            >
                              {entry.name}
                            </span>
                          </div>
                          <span className="pt-mono shrink-0 text-xs text-[var(--pt-ink-muted)]">
                            {entry.finishTimeMs.toLocaleString()} {copy.msUnit}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Cross-Round Participant Hit Counts */}
              <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="pt-label mb-2">{copy.hitCountsTitle}</div>
                {hitDistribution.length === 0 ? (
                  <p className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.noHitsYet}
                  </p>
                ) : (
                  <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                    {hitDistribution.map((row) => (
                      <div key={row.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 font-medium text-[var(--pt-ink)]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: row.color }}
                            />
                            <span className="truncate">{row.name}</span>
                          </span>
                          <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                            {row.count} {copy.winsUnit} ({row.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden bg-[var(--pt-surface-alt)]">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.max(4, row.pct)}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* Round History & Export Panel */}
      <ToolPanel
        eyebrow={copy.historyEyebrow}
        title={copy.historyTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={copySummaryText} label={copy.copyResults} />
            <ToolButton
              variant="secondary"
              size="sm"
              disabled={history.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.exportCsv}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              disabled={history.length === 0}
              onClick={() => {
                setHistory([])
                setHitCounts({})
                roundCounterRef.current = 0
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clearHistory}</span>
            </ToolButton>
          </div>
        }
      >
        {history.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-[var(--pt-ink-muted)]">
            <History className="h-4 w-4" />
            <span>{copy.emptyHistory}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-xs uppercase tracking-wider text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-3">{copy.colRound}</th>
                  <th className="py-2 pr-3">{copy.colWinner}</th>
                  <th className="py-2 pr-3">{copy.colCourse}</th>
                  <th className="py-2 pr-3">{copy.colMode}</th>
                  <th className="py-2 pr-3">{copy.colTime}</th>
                  <th className="py-2 pr-3">{copy.colPodium}</th>
                  <th className="py-2 text-right">{copy.colTimestamp}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                {history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[var(--pt-surface-alt)]/50">
                    <td className="pt-mono py-2 pr-3 font-bold text-[var(--pt-ink-muted)]">
                      #{rec.round}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--pt-ink)]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: rec.winnerColor }}
                        />
                        <span>{rec.winnerName}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-[var(--pt-ink-soft)]">
                      {courseName(rec.course)}
                    </td>
                    <td className="py-2 pr-3">
                      <ToolBadge tone={rec.winMode === 'first' ? 'accent' : 'accent2'}>
                        {modeName(rec.winMode)}
                      </ToolBadge>
                    </td>
                    <td className="pt-mono py-2 pr-3 text-[var(--pt-ink)]">
                      {rec.finishTimeMs.toLocaleString()} {copy.msUnit}
                    </td>
                    <td className="py-2 pr-3 text-xs text-[var(--pt-ink-muted)]">
                      {rec.podium
                        .map((p, idx) => `${idx + 1}. ${p.name}`)
                        .join(' · ')}
                    </td>
                    <td className="pt-mono py-2 text-right text-xs text-[var(--pt-ink-muted)]">
                      {rec.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
