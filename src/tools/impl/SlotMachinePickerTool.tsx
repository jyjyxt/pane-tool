import {
  Dices,
  Download,
  Lock,
  LockOpen,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { isTypingTarget } from '#/tools/time/timeFormat'

type SlotMode = 'raffle' | 'combo'
type RafflePresetKey = 'lunch' | 'prizes' | 'icebreaker' | 'lucky'
type ComboPresetKey = 'story' | 'dinner' | 'product'

interface WeightedEntry {
  id: string
  label: string
  weight: number
}

interface ComboReelConfig {
  title: string
  raw: string
}

interface HistoryRecord {
  id: number
  mode: SlotMode
  result: string
  detail: string
  timestamp: string
}

interface WinBannerState {
  mode: SlotMode
  headline: string
  detail: string
  spinId: number
}

const REEL_INDICES = [0, 1, 2] as const

function secureRandomFloat(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buf)
    return buf[0] / 0x1_0000_0000
  }
  return Math.random()
}

function pickWeightedIndex(items: ReadonlyArray<{ weight: number }>): number {
  if (items.length === 0) return -1
  let totalWeight = 0
  for (const item of items) {
    totalWeight += Math.max(0.0001, item.weight)
  }
  let cursor = secureRandomFloat() * totalWeight
  for (let i = 0; i < items.length; i++) {
    cursor -= Math.max(0.0001, items[i].weight)
    if (cursor <= 0) return i
  }
  return items.length - 1
}

function parseWeightedList(raw: string): WeightedEntry[] {
  const lines = raw.split(/\r?\n/)
  const parsed: WeightedEntry[] = []
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    const match = trimmed.match(/^(.*?)\s*\*\s*(\d+(?:\.\d+)?)\s*$/)
    if (match && match[1].trim().length > 0) {
      const weight = Math.min(1000, Math.max(0.1, Number.parseFloat(match[2])))
      parsed.push({
        id: `entry-${i}`,
        label: match[1].trim(),
        weight: Number.isFinite(weight) ? weight : 1,
      })
    } else {
      parsed.push({
        id: `entry-${i}`,
        label: trimmed,
        weight: 1,
      })
    }
  }
  return parsed
}

function parsePlainLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

function wrapAt<T>(items: ReadonlyArray<T>, index: number): T | undefined {
  if (items.length === 0) return undefined
  const mod = ((index % items.length) + items.length) % items.length
  return items[mod]
}

function formatTimeNow(): string {
  const d = new Date()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

interface CopyBundle {
  modeRaffle: string
  modeCombo: string
  setupBtn: string
  spinBtn: string
  spinningBtn: string
  drawFiveBtn: string
  resetPoolBtn: string
  unlockAllBtn: string
  paylineTag: string
  holdLocked: string
  holdUnlocked: string
  jackpotTag: string
  comboTag: string
  readyBanner: string
  emptyPoolBanner: string
  allLockedBanner: string
  statSpins: string
  statCombos: string
  toggleRemoveWinner: string
  toggleInstantSpin: string
  toggleSound: string
  raffleEntriesLabel: string
  raffleEntriesHint: string
  eliminatedNote: (count: number) => string
  reelTitlePlaceholder: (n: number) => string
  reelItemsHint: (count: number) => string
  historyTitle: string
  clearHistory: string
  copyHistory: string
  exportCsv: string
  colIndex: string
  colMode: string
  colResult: string
  colDetail: string
  colTime: string
  shortcutHint: string
  weightDetail: (weight: number, pct: string) => string
  heldDetail: (count: number) => string
  rafflePresets: Record<RafflePresetKey, { label: string; raw: string }>
  comboPresets: Record<
    ComboPresetKey,
    { label: string; reels: [ComboReelConfig, ComboReelConfig, ComboReelConfig] }
  >
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    modeRaffle: 'Raffle / Jackpot',
    modeCombo: '3-Column Combo',
    setupBtn: 'Entries & Setup',
    spinBtn: 'Pull Lever / Spin',
    spinningBtn: 'Spinning...',
    drawFiveBtn: 'Draw 5x',
    resetPoolBtn: 'Restore Pool',
    unlockAllBtn: 'Unlock All',
    paylineTag: 'PAYLINE',
    holdLocked: 'LOCKED',
    holdUnlocked: 'HOLD',
    jackpotTag: 'JACKPOT',
    comboTag: 'COMBO HIT',
    readyBanner: 'Pull the lever or press Draw 5x to spin the reels.',
    emptyPoolBanner: 'All entries have been drawn — click Restore Pool to spin again.',
    allLockedBanner: 'All 3 reels are locked — unlock at least one reel to re-spin.',
    statSpins: 'spins',
    statCombos: 'combos',
    toggleRemoveWinner: 'Remove winner after draw',
    toggleInstantSpin: 'Instant spin',
    toggleSound: 'Mechanical clicks & chime',
    raffleEntriesLabel: 'Participants / Prizes',
    raffleEntriesHint: 'One per line · optional Name *3 weight syntax',
    eliminatedNote: (count) => `${count} removed`,
    reelTitlePlaceholder: (n) => `Reel ${n} Title`,
    reelItemsHint: (count) => `${count} items`,
    historyTitle: 'Draw History',
    clearHistory: 'Clear',
    copyHistory: 'Copy List',
    exportCsv: 'Export CSV',
    colIndex: '#',
    colMode: 'Mode',
    colResult: 'Result',
    colDetail: 'Notes',
    colTime: 'Time',
    shortcutHint: 'Space = Pull Lever / Spin · Use HOLD buttons to lock reels in Combo mode',
    weightDetail: (w, pct) => `Weight ×${w} (${pct}%)`,
    heldDetail: (count) => (count > 0 ? `${count} reel locked` : 'All 3 reels spun'),
    rafflePresets: {
      lunch: {
        label: 'Team Lunch',
        raw: [
          'Ramen Bar *2',
          'Wood-Fired Pizza *2',
          'Street Tacos',
          'Sushi & Donburi',
          'Thai Green Curry',
          'Poke Bowls',
          'Handmade Dumplings *2',
          'Smash Burgers',
        ].join('\n'),
      },
      prizes: {
        label: 'Prize Pool',
        raw: [
          'Mechanical Keyboard *1',
          'Noise-Canceling Headphones *1',
          '$50 Coffee Card *3',
          'Team Hoodie *4',
          'Half-Day PTO Voucher *2',
          'Desk Mat & Stickers *6',
          'Mystery Snack Box *5',
        ].join('\n'),
      },
      icebreaker: {
        label: 'Icebreaker Tasks',
        raw: [
          'Share a hidden talent',
          'Show your favorite mug',
          'Two truths & one lie',
          'Best travel photo story',
          'Recommend a book or film',
          'Favorite shortcut trick',
          'Dream weekend itinerary',
          'Unpopular food opinion',
        ].join('\n'),
      },
      lucky: {
        label: 'Lucky Numbers',
        raw: [
          '07 *2',
          '13',
          '21',
          '28',
          '36',
          '42 *2',
          '55',
          '68',
          '77 *2',
          '88 *2',
          '99',
        ].join('\n'),
      },
    },
    comboPresets: {
      story: {
        label: 'Who × Action × Place',
        reels: [
          {
            title: 'Who',
            raw: 'Time Traveler\nGrumpy Cat\nIndie Founder\nSpace Botanist\nRetired Wizard\nJazz Robot',
          },
          {
            title: 'Action',
            raw: 'Negotiates a truce\nDebugs reality\nBakes sourdough\nFinds a secret map\nHosts karaoke\nStarts a heist',
          },
          {
            title: 'Place',
            raw: 'In a neon subway\nOn a floating island\nInside a ramen shop\nAt a midnight library\nOn Europa\nIn an elevator',
          },
        ],
      },
      dinner: {
        label: 'Cuisine × Method × Side',
        reels: [
          {
            title: 'Cuisine',
            raw: 'Japanese\nSichuan\nMexican\nMediterranean\nKorean\nThai',
          },
          {
            title: 'Method',
            raw: 'Char-Grilled\nWok Stir-Fried\nSlow-Braised\nCrispy Air-Fried\nSmoky Roasted\nSteamed & Glazed',
          },
          {
            title: 'Side',
            raw: 'Garlic Fried Rice\nPickled Cucumber Slaw\nWarm Flatbread\nMiso Soup\nHerb Potatoes\nChili Noodles',
          },
        ],
      },
      product: {
        label: 'Feature × Audience × Twist',
        reels: [
          {
            title: 'Feature',
            raw: 'Habit Tracker\nVoice Memo Vault\nDaily Planner\nFocus Timer\nReading Queue\nExpense Splitter',
          },
          {
            title: 'Audience',
            raw: 'Solo Developers\nRemote Teams\nGrad Students\nFreelance Designers\nNight Owls\nTravel Photographers',
          },
          {
            title: 'Twist',
            raw: 'Zero-UI Keyboard Only\nRetro E-Ink Aesthetic\nMultiplayer Co-op\nOne-Minute Daily Cap\nZero-Latency Instant\nVoice-Driven',
          },
        ],
      },
    },
  },
  'zh-CN': {
    modeRaffle: '抽奖 / 三连大奖',
    modeCombo: '三列组合模式',
    setupBtn: '名单与设置',
    spinBtn: '拉动摇杆 / 开始',
    spinningBtn: '滚轮转动中...',
    drawFiveBtn: '批量 5 连抽',
    resetPoolBtn: '恢复奖池',
    unlockAllBtn: '全部解锁',
    paylineTag: '中奖线',
    holdLocked: '已锁定',
    holdUnlocked: '锁定',
    jackpotTag: '三连大奖',
    comboTag: '组合结果',
    readyBanner: '拉动摇杆或点击「批量 5 连抽」启动三滚轮。',
    emptyPoolBanner: '奖池已全部抽完，点击「恢复奖池」即可重新开始。',
    allLockedBanner: '三列均已锁定，请至少解锁一列后再摇奖。',
    statSpins: '次抽取',
    statCombos: '种组合',
    toggleRemoveWinner: '抽中后自动移出（不重复）',
    toggleInstantSpin: '极速直出（跳过动画）',
    toggleSound: '机械棘轮与中奖音效',
    raffleEntriesLabel: '参与者 / 奖品列表',
    raffleEntriesHint: '每行一项 · 支持「名称 *3」权重语法',
    eliminatedNote: (count) => `已移出 ${count} 项`,
    reelTitlePlaceholder: (n) => `第 ${n} 列标题`,
    reelItemsHint: (count) => `${count} 项`,
    historyTitle: '历史开奖日志',
    clearHistory: '清空',
    copyHistory: '复制列表',
    exportCsv: '导出 CSV',
    colIndex: '#',
    colMode: '模式',
    colResult: '结果',
    colDetail: '备注',
    colTime: '时间',
    shortcutHint: 'Space = 拉动摇杆开始 · 组合模式下可点击「锁定」固定单列滚轮',
    weightDetail: (w, pct) => `权重 ×${w} (${pct}%)`,
    heldDetail: (count) => (count > 0 ? `锁定 ${count} 列` : '三列全转'),
    rafflePresets: {
      lunch: {
        label: '团队午餐',
        raw: [
          '日式拉面 *2',
          '窑炉披萨 *2',
          '川味冒菜',
          '寿司盖饭',
          '泰式绿咖喱',
          '轻食波奇饭',
          '手工水饺 *2',
          '和牛汉堡',
        ].join('\n'),
      },
      prizes: {
        label: '年会奖池',
        raw: [
          '客制化机械键盘 *1',
          '主动降噪耳机 *1',
          '200元咖啡卡 *3',
          '团队限定卫衣 *4',
          '半天带薪休假券 *2',
          '桌垫贴纸礼盒 *6',
          '神秘零食大礼包 *5',
        ].join('\n'),
      },
      icebreaker: {
        label: '破冰任务',
        raw: [
          '分享一个冷门技能',
          '展示手边的水杯',
          '两真一假小故事',
          '最难忘的旅行照片',
          '安利一本书或电影',
          '最爱用的快捷键',
          '理想中的周末行程',
          '说一个反常识美食观',
        ].join('\n'),
      },
      lucky: {
        label: '幸运数字',
        raw: [
          '07 *2',
          '13',
          '21',
          '28',
          '36',
          '42 *2',
          '55',
          '68',
          '77 *2',
          '88 *2',
          '99',
        ].join('\n'),
      },
    },
    comboPresets: {
      story: {
        label: '角色 × 动作 × 地点',
        reels: [
          {
            title: '角色',
            raw: '时间旅人\n暴躁橘猫\n独立开发者\n太空植物学家\n退休魔法师\n爵士机器人',
          },
          {
            title: '动作',
            raw: '秘密谈判\n修复现实 Bug\n烤酸面包\n发现藏宝图\n连唱三首 K 歌\n策划大逃亡',
          },
          {
            title: '地点',
            raw: '霓虹地铁站\n浮空岛屿\n深夜拉面馆\n午夜图书馆\n木卫二基地\n故障电梯里',
          },
        ],
      },
      dinner: {
        label: '菜系 × 做法 × 配菜',
        reels: [
          {
            title: '菜系',
            raw: '日式\n川渝\n墨西哥风味\n地中海\n韩式\n泰式',
          },
          {
            title: '做法',
            raw: '炭火直烤\n大火爆炒\n慢火炖煮\n空气炸酥\n烟熏慢烤\n清蒸浇汁',
          },
          {
            title: '配菜',
            raw: '蒜香炒饭\n酸辣拍黄瓜\n热烤馕饼\n味噌豆腐汤\n迷迭香烤薯\n红油拌面',
          },
        ],
      },
      product: {
        label: '功能 × 人群 × 脑洞',
        reels: [
          {
            title: '功能',
            raw: '习惯打卡器\n语音备忘录\n每日日程表\n番茄专注钟\n稍后阅读清单\n旅行 AA 记账',
          },
          {
            title: '人群',
            raw: '独立开发者\n远程团队\n在读研究生\n自由设计师\n夜猫子创作者\n旅行摄影师',
          },
          {
            title: '脑洞',
            raw: '纯键盘零界面\n复古墨水屏风\n多人联机协作\n每天限用一分钟\n零延迟极速响应\n全语音交互',
          },
        ],
      },
    },
  },
  ja: {
    modeRaffle: '抽選 / ジャックポット',
    modeCombo: '3 列コンボモード',
    setupBtn: '設定・編集',
    spinBtn: 'レバーを引く / 回転',
    spinningBtn: '回転中...',
    drawFiveBtn: '5 回まとめて抽選',
    resetPoolBtn: 'プールを復元',
    unlockAllBtn: '全ロック解除',
    paylineTag: 'ペイライン',
    holdLocked: 'ロック中',
    holdUnlocked: 'ホールド',
    jackpotTag: 'ジャックポット',
    comboTag: 'コンボ確定',
    readyBanner: 'レバーを引くか「5 回まとめて抽選」を押してスタート。',
    emptyPoolBanner: 'すべての項目が当選済みです。「プールを復元」で再開できます。',
    allLockedBanner: '全 3 リールがロック中です。少なくとも 1 列のロックを解除してください。',
    statSpins: '回転',
    statCombos: '通り',
    toggleRemoveWinner: '当選後にリストから除外',
    toggleInstantSpin: '即時結果（演出スキップ）',
    toggleSound: 'クリック音＆ファンファーレ',
    raffleEntriesLabel: '参加者 / 景品リスト',
    raffleEntriesHint: '1 行 1 項目 · 「名前 *3」形式で重み指定可',
    eliminatedNote: (count) => `${count} 件除外済み`,
    reelTitlePlaceholder: (n) => `リール ${n} 見出し`,
    reelItemsHint: (count) => `${count} 件`,
    historyTitle: '当選履歴',
    clearHistory: 'クリア',
    copyHistory: 'リストをコピー',
    exportCsv: 'CSV 出力',
    colIndex: '#',
    colMode: 'モード',
    colResult: '結果',
    colDetail: '詳細',
    colTime: '時刻',
    shortcutHint: 'Space = レバーを引いて回転 · コンボモードでは各列をホールド可能',
    weightDetail: (w, pct) => `重み ×${w} (${pct}%)`,
    heldDetail: (count) => (count > 0 ? `${count} 列ロック` : '全 3 列回転'),
    rafflePresets: {
      lunch: {
        label: 'チームランチ',
        raw: [
          '濃厚ラーメン *2',
          '窯焼きピザ *2',
          'タコス',
          '寿司・海鮮丼',
          'グリーンカレー',
          'ポキボウル',
          '手作り餃子 *2',
          'スマッシュバーガー',
        ].join('\n'),
      },
      prizes: {
        label: '景品プール',
        raw: [
          'メカニカルキーボード *1',
          'ノイキャンヘッドホン *1',
          'カフェギフト券 *3',
          'チーム限定パーカー *4',
          '半休チケット *2',
          'デスクマット＆ステッカー *6',
          'お楽しみスナック箱 *5',
        ].join('\n'),
      },
      icebreaker: {
        label: 'アイスブレイク',
        raw: [
          '隠れた特技を話す',
          '愛用マグカップ紹介',
          '2つの真実と1つの嘘',
          '最高の旅エピソード',
          '推し本・映画を紹介',
          'お気に入りショートカット',
          '理想の週末プラン',
          'こだわりの食トーク',
        ].join('\n'),
      },
      lucky: {
        label: 'ラッキーナンバー',
        raw: [
          '07 *2',
          '13',
          '21',
          '28',
          '36',
          '42 *2',
          '55',
          '68',
          '77 *2',
          '88 *2',
          '99',
        ].join('\n'),
      },
    },
    comboPresets: {
      story: {
        label: '誰 × 行動 × 場所',
        reels: [
          {
            title: '誰が',
            raw: 'タイムトラベラー\n不機嫌な猫\n個人開発者\n宇宙植物学者\n引退した魔法使い\nジャズロボット',
          },
          {
            title: '何をする',
            raw: '停戦交渉する\n現実をデバッグする\nパンを焼く\n秘密の地図を見つける\nカラオケ大会を開く\n大脱出を企てる',
          },
          {
            title: 'どこで',
            raw: 'ネオンの地下鉄で\n浮遊島の上で\n深夜のラーメン屋で\n真夜中の図書館で\nエウロパ基地で\n止まったエレベーターで',
          },
        ],
      },
      dinner: {
        label: '料理 × 調理法 × 副菜',
        reels: [
          {
            title: 'ジャンル',
            raw: '和食\n四川中華\nメキシカン\n地中海\n韓国料理\nタイ料理',
          },
          {
            title: '調理法',
            raw: '炭火焼き\n強火炒め\nじっくり煮込み\nカリッと揚げ焼き\nスモークロースト\n蒸し仕上げ',
          },
          {
            title: '副菜',
            raw: 'ガーリック炒飯\nピリ辛きゅうり\n焼きたてフラットブレッド\n味噌汁\nハーブポテト\n坦々まぜ麺',
          },
        ],
      },
      product: {
        label: '機能 × 対象 × ひねり',
        reels: [
          {
            title: '機能',
            raw: '習慣トラッカー\n音声メモ金庫\nデイリー予定表\n集中タイマー\nあとで読むリスト\n割り勘メモ',
          },
          {
            title: '対象',
            raw: '個人開発者\nリモートチーム\n大学院生\nフリーランスデザイナー\n夜型クリエイター\n旅カメラマン',
          },
          {
            title: 'ひねり',
            raw: '完全キーボード操作\nレトロ電子ペーパー風\nマルチ協力プレイ\n1日1分だけ使える\nゼロ遅延・即応\n音声コマンド専用',
          },
        ],
      },
    },
  },
}

const DEFAULT_RAFFLE_RAW = COPY.en.rafflePresets.lunch.raw
const DEFAULT_COMBO_REELS: [ComboReelConfig, ComboReelConfig, ComboReelConfig] = [
  { ...COPY.en.comboPresets.story.reels[0] },
  { ...COPY.en.comboPresets.story.reels[1] },
  { ...COPY.en.comboPresets.story.reels[2] },
]

export function SlotMachinePickerTool() {
  const copy = useLocalizedCopy(COPY)

  const [mode, setMode] = useState<SlotMode>('raffle')
  const [setupOpen, setSetupOpen] = useState(false)
  const [rafflePreset, setRafflePreset] = useState<RafflePresetKey>('lunch')
  const [comboPreset, setComboPreset] = useState<ComboPresetKey>('story')

  const [raffleRaw, setRaffleRaw] = useState<string>(DEFAULT_RAFFLE_RAW)
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([])

  const [comboReels, setComboReels] =
    useState<[ComboReelConfig, ComboReelConfig, ComboReelConfig]>(DEFAULT_COMBO_REELS)
  const [lockedReels, setLockedReels] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ])

  const [removeWinner, setRemoveWinner] = useState(false)
  const [instantSpin, setInstantSpin] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)

  const [reelIndices, setReelIndices] = useState<[number, number, number]>([0, 2, 4])
  const [reelSpinning, setReelSpinning] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ])
  const [isSpinning, setIsSpinning] = useState(false)
  const [leverPulled, setLeverPulled] = useState(false)
  const [totalSpins, setTotalSpins] = useState(0)
  const [winBanner, setWinBanner] = useState<WinBannerState | null>(null)
  const [history, setHistory] = useState<HistoryRecord[]>([])

  const timersRef = useRef<number[]>([])
  const audioCtxRef = useRef<AudioContext | null>(null)
  const lastTickAudioRef = useRef(0)
  const historySeqRef = useRef(1)

  const parsedEntries = useMemo(() => parseWeightedList(raffleRaw), [raffleRaw])
  const eliminatedSet = useMemo(() => new Set(eliminatedIds), [eliminatedIds])

  const activeEntries = useMemo(
    () => parsedEntries.filter((entry) => !eliminatedSet.has(entry.id)),
    [parsedEntries, eliminatedSet],
  )

  const totalActiveWeight = useMemo(
    () => activeEntries.reduce((sum, entry) => sum + entry.weight, 0),
    [activeEntries],
  )

  const comboLists = useMemo<[string[], string[], string[]]>(
    () => [
      parsePlainLines(comboReels[0].raw),
      parsePlainLines(comboReels[1].raw),
      parsePlainLines(comboReels[2].raw),
    ],
    [comboReels],
  )

  const totalCombinations = useMemo(
    () => comboLists[0].length * comboLists[1].length * comboLists[2].length,
    [comboLists],
  )

  const unlockedReelCount = useMemo(
    () => lockedReels.filter((locked) => !locked).length,
    [lockedReels],
  )

  const clearScheduledTimers = useCallback(() => {
    if (typeof window === 'undefined') return
    for (const id of timersRef.current) {
      window.clearTimeout(id)
    }
    timersRef.current = []
  }, [])

  useEffect(() => {
    return () => {
      clearScheduledTimers()
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {})
      }
    }
  }, [clearScheduledTimers])

  const getAudioCtx = useCallback((): AudioContext | null => {
    if (!soundEnabled || typeof window === 'undefined') return null
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new Ctor()
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {})
      }
      return audioCtxRef.current
    } catch {
      return null
    }
  }, [soundEnabled])

  const playTick = useCallback(
    (reelIdx: number) => {
      try {
        const ctx = getAudioCtx()
        if (!ctx) return
        const nowMs = Date.now()
        if (nowMs - lastTickAudioRef.current < 32) return
        lastTickAudioRef.current = nowMs

        const now = ctx.currentTime
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(520 + reelIdx * 85, now)
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.025)
        gain.gain.setValueAtTime(0.055, now)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now)
        osc.stop(now + 0.03)
      } catch {
        // Ignore Web Audio errors
      }
    },
    [getAudioCtx],
  )

  const playReelStop = useCallback(
    (reelIdx: number) => {
      try {
        const ctx = getAudioCtx()
        if (!ctx) return
        const now = ctx.currentTime

        const thump = ctx.createOscillator()
        const thumpGain = ctx.createGain()
        thump.type = 'sine'
        thump.frequency.setValueAtTime(175 + reelIdx * 24, now)
        thump.frequency.exponentialRampToValueAtTime(72, now + 0.08)
        thumpGain.gain.setValueAtTime(0.14, now)
        thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
        thump.connect(thumpGain)
        thumpGain.connect(ctx.destination)
        thump.start(now)
        thump.stop(now + 0.095)

        const ping = ctx.createOscillator()
        const pingGain = ctx.createGain()
        ping.type = 'triangle'
        ping.frequency.setValueAtTime(640 + reelIdx * 120, now)
        pingGain.gain.setValueAtTime(0.07, now)
        pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
        ping.connect(pingGain)
        pingGain.connect(ctx.destination)
        ping.start(now)
        ping.stop(now + 0.12)
      } catch {
        // Ignore Web Audio errors
      }
    },
    [getAudioCtx],
  )

  const playJackpotFanfare = useCallback(() => {
    try {
      const ctx = getAudioCtx()
      if (!ctx) return
      const now = ctx.currentTime
      const notes = [523.25, 659.25, 783.99, 1046.5]
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.075
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = idx === notes.length - 1 ? 'triangle' : 'sine'
        osc.frequency.setValueAtTime(freq, start)
        gain.gain.setValueAtTime(0.001, start)
        gain.gain.linearRampToValueAtTime(0.11, start + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === notes.length - 1 ? 0.42 : 0.22))
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(start)
        osc.stop(start + 0.44)
      })
    } catch {
      // Ignore Web Audio errors
    }
  }, [getAudioCtx])

  const reelDisplayLists = useMemo<[string[], string[], string[]]>(() => {
    if (mode === 'raffle') {
      const labels = parsedEntries.map((item) => item.label)
      return [labels, labels, labels]
    }
    return comboLists
  }, [mode, parsedEntries, comboLists])

  const canSpin = useMemo(() => {
    if (isSpinning) return false
    if (mode === 'raffle') return activeEntries.length > 0
    return (
      unlockedReelCount > 0 &&
      comboLists[0].length > 0 &&
      comboLists[1].length > 0 &&
      comboLists[2].length > 0
    )
  }, [isSpinning, mode, activeEntries.length, unlockedReelCount, comboLists])

  const handleModeChange = (nextMode: SlotMode) => {
    if (nextMode === mode) return
    clearScheduledTimers()
    setIsSpinning(false)
    setReelSpinning([false, false, false])
    setWinBanner(null)
    setMode(nextMode)
    setReelIndices([0, 1, 2])
  }

  const handleRafflePresetChange = (key: RafflePresetKey) => {
    clearScheduledTimers()
    setIsSpinning(false)
    setReelSpinning([false, false, false])
    setRafflePreset(key)
    setRaffleRaw(copy.rafflePresets[key].raw)
    setEliminatedIds([])
    setWinBanner(null)
    setReelIndices([0, 2, 4])
  }

  const handleComboPresetChange = (key: ComboPresetKey) => {
    clearScheduledTimers()
    setIsSpinning(false)
    setReelSpinning([false, false, false])
    setComboPreset(key)
    const presetReels = copy.comboPresets[key].reels
    setComboReels([{ ...presetReels[0] }, { ...presetReels[1] }, { ...presetReels[2] }])
    setLockedReels([false, false, false])
    setWinBanner(null)
    setReelIndices([0, 1, 2])
  }

  const toggleLockReel = (reelIdx: 0 | 1 | 2) => {
    if (isSpinning) return
    setLockedReels((prev) => {
      const next: [boolean, boolean, boolean] = [...prev]
      next[reelIdx] = !next[reelIdx]
      return next
    })
  }

  const updateComboReel = (reelIdx: 0 | 1 | 2, patch: Partial<ComboReelConfig>) => {
    clearScheduledTimers()
    setIsSpinning(false)
    setReelSpinning([false, false, false])
    setLeverPulled(false)
    setComboReels((prev) => {
      const next: [ComboReelConfig, ComboReelConfig, ComboReelConfig] = [
        { ...prev[0] },
        { ...prev[1] },
        { ...prev[2] },
      ]
      next[reelIdx] = { ...next[reelIdx], ...patch }
      return next
    })
  }

  const appendHistory = useCallback((records: Omit<HistoryRecord, 'id'>[]) => {
    setHistory((prev) => {
      const stamped = records.map((rec) => ({
        ...rec,
        id: historySeqRef.current++,
      }))
      return [...stamped.reverse(), ...prev].slice(0, 200)
    })
  }, [])

  const triggerLeverVisual = useCallback(() => {
    setLeverPulled(true)
    if (typeof window !== 'undefined') {
      const t = window.setTimeout(() => setLeverPulled(false), 260)
      timersRef.current.push(t)
    }
  }, [])

  const handleSpin = useCallback(() => {
    if (!canSpin) return
    clearScheduledTimers()
    triggerLeverVisual()

    if (mode === 'raffle') {
      const pool = activeEntries
      const winIdx = pickWeightedIndex(pool)
      if (winIdx < 0) return
      const winner = pool[winIdx]
      const displayIdx = Math.max(
        0,
        parsedEntries.findIndex((entry) => entry.id === winner.id),
      )
      const displayLen = Math.max(1, parsedEntries.length)
      const pct =
        totalActiveWeight > 0
          ? ((winner.weight / totalActiveWeight) * 100).toFixed(1)
          : '100.0'
      const detail = copy.weightDetail(winner.weight, pct)
      const targetIndices: [number, number, number] = [displayIdx, displayIdx, displayIdx]

      const finalizeRaffle = () => {
        setReelIndices(targetIndices)
        setReelSpinning([false, false, false])
        setIsSpinning(false)
        setTotalSpins((n) => n + 1)
        setWinBanner({
          mode: 'raffle',
          headline: winner.label,
          detail,
          spinId: Date.now(),
        })
        appendHistory([
          {
            mode: 'raffle',
            result: winner.label,
            detail,
            timestamp: formatTimeNow(),
          },
        ])
        if (removeWinner) {
          setEliminatedIds((prev) => (prev.includes(winner.id) ? prev : [...prev, winner.id]))
        }
        playJackpotFanfare()
      }

      if (instantSpin || typeof window === 'undefined') {
        finalizeRaffle()
        return
      }

      setIsSpinning(true)
      setWinBanner(null)
      setReelSpinning([true, true, true])

      const stopTimes = [1150, 1780, 2380]
      let finishedCount = 0

      REEL_INDICES.forEach((reelIdx) => {
        const stopAt = stopTimes[reelIdx]
        const startTs = performance.now()
        let currentIdx = (reelIndices[reelIdx] + reelIdx + 1) % displayLen

        const step = () => {
          const elapsed = performance.now() - startTs
          if (elapsed >= stopAt) {
            setReelIndices((prev) => {
              const next: [number, number, number] = [...prev]
              next[reelIdx] = displayIdx
              return next
            })
            setReelSpinning((prev) => {
              const next: [boolean, boolean, boolean] = [...prev]
              next[reelIdx] = false
              return next
            })
            playReelStop(reelIdx)
            finishedCount += 1
            if (finishedCount === 3) {
              finalizeRaffle()
            }
            return
          }

          currentIdx = (currentIdx + 1) % displayLen
          setReelIndices((prev) => {
            const next: [number, number, number] = [...prev]
            next[reelIdx] = currentIdx
            return next
          })
          playTick(reelIdx)

          const progress = Math.min(1, elapsed / stopAt)
          const delay = Math.round(42 + Math.pow(progress, 2.35) * 215)
          const timerId = window.setTimeout(step, delay)
          timersRef.current.push(timerId)
        }

        const initialTimer = window.setTimeout(step, 30 + reelIdx * 24)
        timersRef.current.push(initialTimer)
      })
      return
    }

    // 3-Column Combo Mode
    const targets: [number, number, number] = [
      lockedReels[0]
        ? reelIndices[0] % comboLists[0].length
        : Math.floor(secureRandomFloat() * comboLists[0].length),
      lockedReels[1]
        ? reelIndices[1] % comboLists[1].length
        : Math.floor(secureRandomFloat() * comboLists[1].length),
      lockedReels[2]
        ? reelIndices[2] % comboLists[2].length
        : Math.floor(secureRandomFloat() * comboLists[2].length),
    ]

    const resultParts = REEL_INDICES.map((r) => comboLists[r][targets[r]] ?? '')
    const combinedText = resultParts.join(' · ')
    const lockedCount = lockedReels.filter(Boolean).length
    const detail = copy.heldDetail(lockedCount)

    const finalizeCombo = () => {
      setReelIndices(targets)
      setReelSpinning([false, false, false])
      setIsSpinning(false)
      setTotalSpins((n) => n + 1)
      setWinBanner({
        mode: 'combo',
        headline: combinedText,
        detail,
        spinId: Date.now(),
      })
      appendHistory([
        {
          mode: 'combo',
          result: combinedText,
          detail,
          timestamp: formatTimeNow(),
        },
      ])
      playJackpotFanfare()
    }

    if (instantSpin || typeof window === 'undefined') {
      finalizeCombo()
      return
    }

    const spinningOrder = REEL_INDICES.filter((r) => !lockedReels[r])
    setIsSpinning(true)
    setWinBanner(null)
    setReelSpinning([!lockedReels[0], !lockedReels[1], !lockedReels[2]])

    const baseStops =
      spinningOrder.length === 1
        ? [1800]
        : spinningOrder.length === 2
          ? [1320, 2050]
          : [1120, 1740, 2320]

    let finishedCount = 0

    spinningOrder.forEach((reelIdx, orderPos) => {
      const listLen = comboLists[reelIdx].length
      const stopAt = baseStops[orderPos]
      const startTs = performance.now()
      let currentIdx = (reelIndices[reelIdx] + 1) % listLen

      const step = () => {
        const elapsed = performance.now() - startTs
        if (elapsed >= stopAt) {
          setReelIndices((prev) => {
            const next: [number, number, number] = [...prev]
            next[reelIdx] = targets[reelIdx]
            return next
          })
          setReelSpinning((prev) => {
            const next: [boolean, boolean, boolean] = [...prev]
            next[reelIdx] = false
            return next
          })
          playReelStop(reelIdx)
          finishedCount += 1
          if (finishedCount === spinningOrder.length) {
            finalizeCombo()
          }
          return
        }

        currentIdx = (currentIdx + 1) % listLen
        setReelIndices((prev) => {
          const next: [number, number, number] = [...prev]
          next[reelIdx] = currentIdx
          return next
        })
        playTick(reelIdx)

        const progress = Math.min(1, elapsed / stopAt)
        const delay = Math.round(44 + Math.pow(progress, 2.3) * 205)
        const timerId = window.setTimeout(step, delay)
        timersRef.current.push(timerId)
      }

      const initialTimer = window.setTimeout(step, 30 + orderPos * 28)
      timersRef.current.push(initialTimer)
    })
  }, [
    canSpin,
    clearScheduledTimers,
    triggerLeverVisual,
    mode,
    activeEntries,
    parsedEntries,
    totalActiveWeight,
    copy,
    removeWinner,
    instantSpin,
    reelIndices,
    lockedReels,
    comboLists,
    appendHistory,
    playJackpotFanfare,
    playReelStop,
    playTick,
  ])

  const handleBatchDraw = useCallback(() => {
    if (!canSpin) return
    clearScheduledTimers()
    triggerLeverVisual()

    const nowStamp = formatTimeNow()

    if (mode === 'raffle') {
      const workingPool = [...activeEntries]
      const newRecords: Omit<HistoryRecord, 'id'>[] = []
      const removedNow: string[] = []
      let lastIdxInActive = 0
      let lastWinnerLabel = ''
      let lastDetail = ''

      const drawsToRun = removeWinner ? Math.min(5, workingPool.length) : 5
      for (let i = 0; i < drawsToRun; i++) {
        if (workingPool.length === 0) break
        const poolWeight = workingPool.reduce((s, e) => s + e.weight, 0)
        const pickIdx = pickWeightedIndex(workingPool)
        if (pickIdx < 0) break
        const picked = workingPool[pickIdx]
        const pct = poolWeight > 0 ? ((picked.weight / poolWeight) * 100).toFixed(1) : '100.0'
        const detail = copy.weightDetail(picked.weight, pct)
        newRecords.push({
          mode: 'raffle',
          result: picked.label,
          detail,
          timestamp: nowStamp,
        })
        lastWinnerLabel = picked.label
        lastDetail = detail
        const origIdx = parsedEntries.findIndex((e) => e.id === picked.id)
        if (origIdx >= 0) lastIdxInActive = origIdx
        if (removeWinner) {
          removedNow.push(picked.id)
          workingPool.splice(pickIdx, 1)
        }
      }

      if (newRecords.length === 0) return

      setReelIndices([lastIdxInActive, lastIdxInActive, lastIdxInActive])
      setTotalSpins((n) => n + newRecords.length)
      if (removedNow.length > 0) {
        setEliminatedIds((prev) => Array.from(new Set([...prev, ...removedNow])))
      }
      appendHistory(newRecords)
      setWinBanner({
        mode: 'raffle',
        headline: `${newRecords.length}× · ${lastWinnerLabel}`,
        detail: lastDetail,
        spinId: Date.now(),
      })
      playJackpotFanfare()
      return
    }

    // Batch 5x in Combo Mode
    const newRecords: Omit<HistoryRecord, 'id'>[] = []
    let lastTargets: [number, number, number] = [...reelIndices]
    const lockedCount = lockedReels.filter(Boolean).length
    const detail = copy.heldDetail(lockedCount)

    for (let i = 0; i < 5; i++) {
      const targets: [number, number, number] = [
        lockedReels[0]
          ? reelIndices[0] % comboLists[0].length
          : Math.floor(secureRandomFloat() * comboLists[0].length),
        lockedReels[1]
          ? reelIndices[1] % comboLists[1].length
          : Math.floor(secureRandomFloat() * comboLists[1].length),
        lockedReels[2]
          ? reelIndices[2] % comboLists[2].length
          : Math.floor(secureRandomFloat() * comboLists[2].length),
      ]
      lastTargets = targets
      const combined = REEL_INDICES.map((r) => comboLists[r][targets[r]] ?? '').join(' · ')
      newRecords.push({
        mode: 'combo',
        result: combined,
        detail,
        timestamp: nowStamp,
      })
    }

    setReelIndices(lastTargets)
    setTotalSpins((n) => n + newRecords.length)
    appendHistory(newRecords)
    setWinBanner({
      mode: 'combo',
      headline: `5× · ${newRecords[newRecords.length - 1].result}`,
      detail,
      spinId: Date.now(),
    })
    playJackpotFanfare()
  }, [
    canSpin,
    clearScheduledTimers,
    triggerLeverVisual,
    mode,
    activeEntries,
    parsedEntries,
    removeWinner,
    copy,
    appendHistory,
    playJackpotFanfare,
    reelIndices,
    lockedReels,
    comboLists,
  ])

  const historyCopyText = useMemo(
    () =>
      history
        .map(
          (row, idx) =>
            `${history.length - idx}. [${row.timestamp}] ${row.result} (${row.detail})`,
        )
        .join('\n'),
    [history],
  )

  const handleExportCsv = () => {
    if (history.length === 0 || typeof window === 'undefined') return
    const header = [copy.colIndex, copy.colTime, copy.colMode, copy.colResult, copy.colDetail]
    const rows = history.map((row, idx) => [
      String(history.length - idx),
      row.timestamp,
      row.mode === 'raffle' ? copy.modeRaffle : copy.modeCombo,
      row.result,
      row.detail,
    ])
    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `slot-machine-history-${mode}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        handleSpin()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleSpin])

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Main 3-Reel Slot Machine Stage */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              <button
                type="button"
                aria-pressed={mode === 'raffle'}
                onClick={() => handleModeChange('raffle')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                  mode === 'raffle'
                    ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>{copy.modeRaffle}</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'combo'}
                onClick={() => handleModeChange('combo')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                  mode === 'combo'
                    ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Dices className="h-3.5 w-3.5" />
                <span>{copy.modeCombo}</span>
              </button>
            </div>

            {/* Quick Presets */}
            <div className="inline-flex flex-wrap items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {mode === 'raffle'
                ? (Object.keys(copy.rafflePresets) as RafflePresetKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={rafflePreset === key}
                      onClick={() => handleRafflePresetChange(key)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2 py-1 text-xs font-semibold transition-colors',
                        rafflePreset === key
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.rafflePresets[key].label}
                    </button>
                  ))
                : (Object.keys(copy.comboPresets) as ComboPresetKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={comboPreset === key}
                      onClick={() => handleComboPresetChange(key)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2 py-1 text-xs font-semibold transition-colors',
                        comboPreset === key
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.comboPresets[key].label}
                    </button>
                  ))}
            </div>

            {/* Compact Tabular Telemetry */}
            <div className="hidden items-center gap-1.5 pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] xl:flex">
              <span>
                {mode === 'raffle'
                  ? `${activeEntries.length}/${parsedEntries.length}`
                  : `${totalCombinations.toLocaleString()} ${copy.statCombos}`}
              </span>
              {mode === 'raffle' && eliminatedIds.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{copy.eliminatedNote(eliminatedIds.length)}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {totalSpins} {copy.statSpins}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={copy.toggleSound}
              title={copy.toggleSound}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </ToolButton>

            <ToolButton
              variant={setupOpen ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSetupOpen((v) => !v)}
              aria-expanded={setupOpen}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{copy.setupBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Entries & Rules Drawer */}
        {setupOpen && (
          <div className="mb-3 space-y-3 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              {mode === 'raffle' && (
                <ToolToggle
                  checked={removeWinner}
                  onChange={setRemoveWinner}
                  label={copy.toggleRemoveWinner}
                />
              )}
              <ToolToggle
                checked={instantSpin}
                onChange={setInstantSpin}
                label={copy.toggleInstantSpin}
              />
              <ToolToggle
                checked={soundEnabled}
                onChange={setSoundEnabled}
                label={copy.toggleSound}
              />
            </div>

            {mode === 'raffle' ? (
              <ToolField
                label={copy.raffleEntriesLabel}
                hint={copy.raffleEntriesHint}
                actions={
                  eliminatedIds.length > 0 ? (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setEliminatedIds([])}
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{copy.resetPoolBtn}</span>
                    </ToolButton>
                  ) : undefined
                }
              >
                <ToolTextarea
                  rows={5}
                  value={raffleRaw}
                  onChange={(e) => {
                    clearScheduledTimers()
                    setIsSpinning(false)
                    setReelSpinning([false, false, false])
                    setLeverPulled(false)
                    setRaffleRaw(e.target.value)
                    setEliminatedIds([])
                  }}
                  className="pt-mono text-xs leading-relaxed"
                />
              </ToolField>
            ) : (
              <div className="grid gap-3 md:grid-cols-3">
                {REEL_INDICES.map((reelIdx) => (
                  <div key={reelIdx} className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5">
                    <ToolField
                      label={`REEL ${reelIdx + 1}`}
                      hint={copy.reelItemsHint(comboLists[reelIdx].length)}
                      actions={
                        lockedReels[reelIdx] ? (
                          <ToolBadge tone="accent2">{copy.holdLocked}</ToolBadge>
                        ) : undefined
                      }
                    >
                      <ToolInput
                        size="sm"
                        value={comboReels[reelIdx].title}
                        placeholder={copy.reelTitlePlaceholder(reelIdx + 1)}
                        onChange={(e) => updateComboReel(reelIdx, { title: e.target.value })}
                        className="font-semibold"
                      />
                    </ToolField>
                    <ToolTextarea
                      rows={5}
                      value={comboReels[reelIdx].raw}
                      onChange={(e) => updateComboReel(reelIdx, { raw: e.target.value })}
                      className="pt-mono text-xs leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Centered Slot Cabinet Centerpiece */}
        <div className="mx-auto flex w-full max-w-[820px] flex-col gap-3 py-1 lg:my-auto">
          {/* Celebratory / Status Banner */}
          <div
            className={cn(
              'flex min-h-[46px] flex-wrap items-center justify-between gap-2 border px-3.5 py-2 transition-colors',
              winBanner
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/10 text-[var(--pt-ink)]'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {winBanner ? (
                <>
                  <ToolBadge tone="accent">
                    <Sparkles className="h-3 w-3" />
                    <span>{winBanner.mode === 'raffle' ? copy.jackpotTag : copy.comboTag}</span>
                  </ToolBadge>
                  <span className="truncate text-sm font-bold text-[var(--pt-ink)] sm:text-base">
                    {winBanner.headline}
                  </span>
                </>
              ) : (
                <span className="text-xs font-medium">
                  {mode === 'raffle' && activeEntries.length === 0
                    ? copy.emptyPoolBanner
                    : mode === 'combo' && unlockedReelCount === 0
                      ? copy.allLockedBanner
                      : copy.readyBanner}
                </span>
              )}
            </div>
            {winBanner && (
              <div className="flex items-center gap-2">
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {winBanner.detail}
                </span>
                <CopyButton value={winBanner.headline} size="sm" />
              </div>
            )}
          </div>

          {/* 3-Reel Slot Window + Lever */}
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="relative flex-1 overflow-hidden border-2 border-[var(--pt-border-strong,var(--pt-border))] bg-[var(--pt-surface-alt)] p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between">
                <ToolBadge tone="neutral">{copy.paylineTag}</ToolBadge>
                <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  {mode === 'raffle'
                    ? `${activeEntries.length} / ${parsedEntries.length}`
                    : `${unlockedReelCount} / 3`}
                </span>
              </div>

              {/* Reel Column Headers */}
              <div className="mb-1.5 grid grid-cols-3 gap-2 sm:gap-3">
                {REEL_INDICES.map((reelIdx) => {
                  const locked = mode === 'combo' && lockedReels[reelIdx]
                  const headerLabel =
                    mode === 'combo'
                      ? comboReels[reelIdx].title || copy.reelTitlePlaceholder(reelIdx + 1)
                      : `REEL ${reelIdx + 1}`

                  return (
                    <div key={reelIdx} className="flex items-center justify-between gap-1 px-0.5">
                      <span className="pt-label truncate">{headerLabel}</span>
                      {locked && (
                        <ToolBadge tone="accent2" className="px-1.5 py-0 text-[0.75rem]">
                          {copy.holdLocked}
                        </ToolBadge>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* 3 Vertical Reels + Centered Payline Bar */}
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-2 top-1/2 z-10 -translate-y-1/2"
                >
                  <div className="flex items-center justify-between">
                    <span className="h-3.5 w-1.5 bg-[var(--pt-accent)]" />
                    <div className="h-14 flex-1 border-y-2 border-[var(--pt-accent)] bg-[var(--pt-accent)]/10" />
                    <span className="h-3.5 w-1.5 bg-[var(--pt-accent)]" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {REEL_INDICES.map((reelIdx) => {
                    const items = reelDisplayLists[reelIdx]
                    const centerIdx = reelIndices[reelIdx]
                    const prevItem = wrapAt(items, centerIdx - 1) ?? '—'
                    const activeItem = wrapAt(items, centerIdx) ?? '—'
                    const nextItem = wrapAt(items, centerIdx + 1) ?? '—'
                    const spinning = reelSpinning[reelIdx]
                    const locked = mode === 'combo' && lockedReels[reelIdx]

                    return (
                      <div
                        key={reelIdx}
                        className={cn(
                          'relative flex h-44 flex-col justify-between overflow-hidden border bg-[var(--pt-surface-elevated)] px-2 py-2.5 text-center transition-all lg:h-[clamp(11rem,calc(100svh-31rem),14.5rem)]',
                          locked
                            ? 'border-[var(--pt-accent-2)] ring-1 ring-[var(--pt-accent-2)]'
                            : winBanner && !isSpinning
                              ? 'border-[var(--pt-accent)]'
                              : 'border-[var(--pt-border)]',
                        )}
                      >
                        {/* Previous Item */}
                        <div
                          className={cn(
                            'truncate pt-mono text-xs text-[var(--pt-ink-muted)] opacity-55 transition-all duration-75',
                            spinning && 'translate-y-1 blur-[0.6px]',
                          )}
                          title={prevItem}
                        >
                          {prevItem}
                        </div>

                        {/* Active Center Payline Item */}
                        <div
                          className={cn(
                            'relative z-20 flex h-12 items-center justify-center px-1 text-xs font-bold leading-snug text-[var(--pt-ink)] transition-transform duration-75 sm:text-sm',
                            spinning && 'scale-95 blur-[0.8px]',
                            !spinning && winBanner && 'text-[var(--pt-accent)]',
                          )}
                          title={activeItem}
                        >
                          <span className="line-clamp-2 break-words">{activeItem}</span>
                        </div>

                        {/* Next Item */}
                        <div
                          className={cn(
                            'truncate pt-mono text-xs text-[var(--pt-ink-muted)] opacity-55 transition-all duration-75',
                            spinning && '-translate-y-1 blur-[0.6px]',
                          )}
                          title={nextItem}
                        >
                          {nextItem}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Per-Reel Hold / Lock Controls (Combo Mode) */}
              {mode === 'combo' && (
                <div className="mt-2.5 grid grid-cols-3 gap-2 sm:gap-3">
                  {REEL_INDICES.map((reelIdx) => {
                    const locked = lockedReels[reelIdx]
                    return (
                      <ToolButton
                        key={reelIdx}
                        variant={locked ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={isSpinning}
                        onClick={() => toggleLockReel(reelIdx)}
                        className="w-full"
                      >
                        {locked ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          <LockOpen className="h-3.5 w-3.5" />
                        )}
                        <span>{locked ? copy.holdLocked : copy.holdUnlocked}</span>
                      </ToolButton>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Side Lever / Action Column */}
            <div className="flex flex-row items-stretch justify-between gap-2 sm:w-44 sm:flex-col">
              <button
                type="button"
                onClick={handleSpin}
                disabled={!canSpin}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
                className={cn(
                  'pt-btn-primary group relative flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 px-4 py-3 text-center transition-transform disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[144px]',
                  leverPulled && 'translate-y-1 scale-[0.98]',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full border border-current/35 bg-current/10 transition-transform duration-200',
                    leverPulled && 'translate-y-2',
                    isSpinning && 'animate-spin',
                  )}
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider">
                  {isSpinning ? copy.spinningBtn : copy.spinBtn}
                </span>
              </button>

              <div className="flex flex-col gap-2 sm:w-full">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleBatchDraw}
                  disabled={!canSpin}
                  className="w-full"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{copy.drawFiveBtn}</span>
                </ToolButton>

                {mode === 'raffle' && eliminatedIds.length > 0 && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEliminatedIds([])
                      setWinBanner(null)
                    }}
                    className="w-full"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.resetPoolBtn}</span>
                  </ToolButton>
                )}

                {mode === 'combo' && lockedReels.some(Boolean) && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={isSpinning}
                    onClick={() => setLockedReels([false, false, false])}
                    className="w-full"
                  >
                    <LockOpen className="h-3.5 w-3.5" />
                    <span>{copy.unlockAllBtn}</span>
                  </ToolButton>
                )}
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Shortcut Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Draw History Panel (shown only when populated) */}
      {history.length > 0 && (
        <ToolPanel
          title={copy.historyTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton value={historyCopyText} label={copy.copyHistory} />
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={handleExportCsv}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportCsv}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setHistory([])
                  setWinBanner(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearHistory}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="max-h-72 overflow-auto border border-[var(--pt-border)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[var(--pt-surface-alt)] text-xs uppercase tracking-wider text-[var(--pt-ink-muted)]">
                <tr className="border-b border-[var(--pt-border)]">
                  <th className="px-3 py-2 font-semibold">{copy.colIndex}</th>
                  <th className="px-3 py-2 font-semibold">{copy.colMode}</th>
                  <th className="px-3 py-2 font-semibold">{copy.colResult}</th>
                  <th className="px-3 py-2 font-semibold">{copy.colDetail}</th>
                  <th className="px-3 py-2 text-right font-semibold">{copy.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--pt-border)] last:border-b-0 hover:bg-[var(--pt-surface-alt)]/60"
                  >
                    <td className="px-3 py-2 pt-mono text-[var(--pt-ink-muted)]">
                      {history.length - idx}
                    </td>
                    <td className="px-3 py-2">
                      <ToolBadge tone={row.mode === 'raffle' ? 'accent' : 'accent2'}>
                        {row.mode === 'raffle' ? copy.modeRaffle : copy.modeCombo}
                      </ToolBadge>
                    </td>
                    <td className="px-3 py-2 font-semibold text-[var(--pt-ink)]">
                      {row.result}
                    </td>
                    <td className="px-3 py-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {row.detail}
                    </td>
                    <td className="px-3 py-2 text-right pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {row.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
