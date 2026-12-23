import {
  ArrowLeft,
  ArrowRight,
  Award,
  Coins,
  Crown,
  Download,
  Equal,
  FileText,
  Filter,
  GitMerge,
  History,
  Image as ImageIcon,
  ListOrdered,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Undo2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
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

type RankingMode = 'merge' | 'elo' | 'knockout'
type AppPhase = 'setup' | 'arena' | 'results'
type TextExportFormat = 'markdown' | 'plain' | 'csv'

interface ActiveMerge {
  left: number[]
  right: number[]
  leftIdx: number
  rightIdx: number
  merged: number[]
}

interface MergeState {
  runs: number[][]
  nextRuns: number[][]
  activeMerge: ActiveMerge | null
  completedOrder: number[] | null
  wins: Record<number, number>
  losses: Record<number, number>
  comparisons: number
  pass: number
}

interface EloItemStat {
  rating: number
  wins: number
  losses: number
  ties: number
  matches: number
  opponents: Record<number, number>
}

interface EloState {
  stats: Record<number, EloItemStat>
  currentPair: [number, number]
  targetRounds: number
  endless: boolean
  comparisons: number
}

interface KnockoutMatch {
  id: string
  round: number
  index: number
  left: number | null
  right: number | null
  winner: number | null
  loser: number | null
  isBye: boolean
  decidedBy?: 'user' | 'coin' | 'bye'
}

interface KnockoutState {
  bracketSize: number
  totalRounds: number
  seedOrderIndices: number[]
  rounds: KnockoutMatch[][]
  champion: number | null
  comparisons: number
  totalRealMatches: number
}

interface MatchHistoryEntry {
  id: number
  mode: RankingMode
  leftIndex: number
  rightIndex: number
  outcome: 'left' | 'right' | 'tie'
  decidedBy: 'user' | 'coin'
  eloDeltaLeft?: number
  eloDeltaRight?: number
  roundLabel?: string
}

interface SessionState {
  mode: RankingMode
  items: string[]
  merge: MergeState | null
  elo: EloState | null
  knockout: KnockoutState | null
  history: MatchHistoryEntry[]
}

interface UndoSnapshot {
  phase: AppPhase
  session: SessionState
}

interface RankedRow {
  rank: number
  itemIndex: number
  label: string
  scoreLabel: string
  scoreNumeric: number
  wins: number
  losses: number
  ties: number
  matches: number
  winRate: number
}

const ELO_BASE = 1500
const ELO_K = 32

interface ToolCopy {
  eyebrowSetup: string
  titleSetup: string
  eyebrowAlgo: string
  titleAlgo: string
  eyebrowArena: string
  titleArena: string
  eyebrowResults: string
  titleResults: string
  eyebrowExport: string
  titleExport: string
  eyebrowLeaderboard: string
  titleLeaderboard: string
  eyebrowHistory: string
  titleHistory: string
  eyebrowLiveBoard: string
  titleLiveBoard: string
  eyebrowBracket: string
  titleBracket: string
  statMode: string
  statItems: string
  statDuels: string
  statProgressLeader: string
  statUniqueSub: string
  statCoinSub: string
  statEstSub: string
  statLeaderPrefix: string
  modeMerge: string
  modeMergeShort: string
  modeMergeBadge: string
  modeMergeDesc: string
  modeElo: string
  modeEloShort: string
  modeEloBadge: string
  modeEloDesc: string
  modeKnockout: string
  modeKnockoutShort: string
  modeKnockoutBadge: string
  modeKnockoutDesc: string
  inputLabel: string
  inputHint: string
  inputPlaceholder: string
  presetsLabel: string
  presetDinner: string
  presetWeekend: string
  presetFeatures: string
  presetMovies: string
  presetDinnerItems: string[]
  presetWeekendItems: string[]
  presetFeaturesItems: string[]
  presetMoviesItems: string[]
  btnDedupe: string
  btnShuffle: string
  btnImport: string
  btnClear: string
  btnStart: string
  btnUndo: string
  btnViewResults: string
  btnEditList: string
  btnTie: string
  btnCoinFlip: string
  btnCoinFlipping: string
  btnContinueFive: string
  btnContinueEndless: string
  btnBackArena: string
  btnRematch: string
  btnNewList: string
  btnExportSvg: string
  btnExportPng: string
  btnDownloadText: string
  eloTargetLabel: string
  eloTargetHint: string
  eloEndlessLabel: string
  shuffleStartLabel: string
  needTwoHint: string
  dupesNotice: string
  estMergeRange: string
  estKnockoutExact: string
  estEloTarget: string
  estEloEndless: string
  keyPickLeft: string
  keyPickRight: string
  keyLegend: string
  keyLegendElo: string
  vsLabel: string
  coinBadge: string
  tieBadge: string
  seedPrefix: string
  passLabel: string
  roundFinal: string
  roundSemi: string
  roundQuarter: string
  roundPrefix: string
  matchOf: string
  byeLabel: string
  tbdLabel: string
  colRank: string
  colItem: string
  colScore: string
  colRecord: string
  colWinRate: string
  scoreExactPrefix: string
  scoreChampion: string
  scoreFinalist: string
  scoreSemifinalist: string
  scoreElimRound: string
  formatMarkdown: string
  formatPlain: string
  formatCsv: string
  noHistory: string
  remainingRange: string
  remainingExact: string
  eloTargetReached: string
  eloEndlessActive: string
  importSuccess: string
  dedupeDone: string
  podiumCardSubtitle: string
  podiumMoreItems: string
}

const COPY: Record<LocaleId, ToolCopy> = {
  en: {
    eyebrowSetup: 'Option Pool & Presets',
    titleSetup: 'Prepare Your Choices',
    eyebrowAlgo: 'Ranking Engine',
    titleAlgo: 'Select Algorithm & Launch',
    eyebrowArena: 'Tactile 1v1 Duel Arena',
    titleArena: 'Pick Your Winner',
    eyebrowResults: 'Final Standings',
    titleResults: 'Winner Podium & Rankings',
    eyebrowExport: 'Studio Card & Data Export',
    titleExport: 'Export Podium & Tables',
    eyebrowLeaderboard: 'Full Standings',
    titleLeaderboard: 'Ranked Leaderboard',
    eyebrowHistory: 'Audit Trail',
    titleHistory: 'Matchup History',
    eyebrowLiveBoard: 'Live Standings',
    titleLiveBoard: 'Real-Time Elo Leaderboard',
    eyebrowBracket: 'Elimination Tree',
    titleBracket: 'Live Bracket Progress',
    statMode: 'Mode',
    statItems: 'Items',
    statDuels: 'Completed Duels',
    statProgressLeader: 'Progress / Leader',
    statUniqueSub: 'Unique entries',
    statCoinSub: 'coin flips',
    statEstSub: 'Estimated duels',
    statLeaderPrefix: '#1',
    modeMerge: 'Exact Merge-Sort',
    modeMergeShort: 'Merge-Sort',
    modeMergeBadge: 'Exact O(n log n)',
    modeMergeDesc:
      'Guaranteed exact total order from #1 to #N in minimal comparisons using true interactive merge sort.',
    modeElo: 'Adaptive Elo Arena',
    modeEloShort: 'Elo Arena',
    modeEloBadge: 'Swiss · K=32',
    modeEloDesc:
      'Pairs closest ratings (base 1500) with live leaderboard updates, tie votes, and endless battles.',
    modeKnockout: 'Random Knockout',
    modeKnockoutShort: 'Knockout',
    modeKnockoutBadge: 'Fast n − 1',
    modeKnockoutDesc:
      'CSPRNG single-elimination bracket with automatic byes to crown a single champion rapidly.',
    inputLabel: 'Choices (one item per line)',
    inputHint: 'Duplicates are merged on start',
    inputPlaceholder: 'Enter at least 2 choices, one per line...',
    presetsLabel: 'Quick Presets',
    presetDinner: 'Dinner Tonight',
    presetWeekend: 'Weekend Activity',
    presetFeatures: 'Product Features',
    presetMovies: 'Movie Genre Night',
    presetDinnerItems: [
      'Tonkotsu Ramen',
      'Wood-Fired Margherita Pizza',
      'Crispy Pork Tacos',
      'Omakase Sushi Platter',
      'Spicy Sichuan Hotpot',
      'Smash Cheeseburger & Fries',
      'Thai Green Curry',
      'Charcoal Yakitori Skewers',
    ],
    presetWeekendItems: [
      'Sunrise Mountain Hike',
      'Art Museum & Coffee Walk',
      'Board Game Café Marathon',
      'Coastal Cycling Loop',
      'Farmers Market & Home Cooking',
      'Indie Cinema Double Feature',
      'Botanical Garden Sketching',
      'Hot Spring & Reading Day',
    ],
    presetFeaturesItems: [
      'Offline-First Sync Engine',
      'Keyboard Command Palette',
      'Real-Time Multiplayer Cursors',
      'One-Click PDF & SVG Export',
      'Custom Plugin API & Webhooks',
      'End-to-End Encrypted Vault',
      'Automated Weekly Digest',
      'Dark & High-Contrast Themes',
    ],
    presetMoviesItems: [
      'Neo-Noir Sci-Fi Thriller',
      'Studio Ghibli Animation',
      'Whodunit Murder Mystery',
      'Heist & Caper Comedy',
      'Psychological Horror',
      'Historical Samurai Epic',
      'Time-Loop Mind Bender',
      'Cozy Slice-of-Life Drama',
    ],
    btnDedupe: 'Dedupe',
    btnShuffle: 'CSPRNG Shuffle',
    btnImport: 'Import TXT/CSV',
    btnClear: 'Clear',
    btnStart: 'Start Ranking Arena',
    btnUndo: 'Undo',
    btnViewResults: 'View Podium',
    btnEditList: 'Edit List',
    btnTie: 'Tie / Too Close',
    btnCoinFlip: 'Coin Flip',
    btnCoinFlipping: 'Flipping...',
    btnContinueFive: 'Continue (+5 Duels)',
    btnContinueEndless: 'Battle Endlessly',
    btnBackArena: 'Back to Arena',
    btnRematch: 'Rematch',
    btnNewList: 'Edit List',
    btnExportSvg: 'SVG Podium Card',
    btnExportPng: '2× PNG Image',
    btnDownloadText: 'Download',
    eloTargetLabel: 'Target Duels',
    eloTargetHint: 'Pause for podium here (you can always continue)',
    eloEndlessLabel: 'Endless Arena (no automatic pause)',
    shuffleStartLabel: 'CSPRNG shuffle initial order on start',
    needTwoHint: 'Add at least 2 unique items to launch the arena.',
    dupesNotice: 'duplicate(s) will be removed',
    estMergeRange: 'duels (min–max)',
    estKnockoutExact: 'duels exact',
    estEloTarget: 'target duels',
    estEloEndless: 'endless duels',
    keyPickLeft: 'Pick Left',
    keyPickRight: 'Pick Right',
    keyLegend: '← / A / 1 Left · → / D / 2 Right · Space / R Coin Flip · Z Undo',
    keyLegendElo: '← / A / 1 Left · → / D / 2 Right · ↓ / T Tie · Space / R Coin · Z Undo',
    vsLabel: 'VS',
    coinBadge: 'Coin',
    tieBadge: 'Tie',
    seedPrefix: 'Seed',
    passLabel: 'Merge Pass',
    roundFinal: 'Grand Final',
    roundSemi: 'Semifinals',
    roundQuarter: 'Quarterfinals',
    roundPrefix: 'Round',
    matchOf: 'Match',
    byeLabel: 'BYE',
    tbdLabel: 'TBD',
    colRank: 'Rank',
    colItem: 'Choice',
    colScore: 'Score / Tier',
    colRecord: 'Record',
    colWinRate: 'Win Rate',
    scoreExactPrefix: 'Exact',
    scoreChampion: 'Champion',
    scoreFinalist: 'Finalist',
    scoreSemifinalist: 'Semifinalist',
    scoreElimRound: 'Elim R',
    formatMarkdown: 'Markdown Table',
    formatPlain: 'Plain List',
    formatCsv: 'CSV',
    noHistory: 'No matchups recorded yet.',
    remainingRange: 'left',
    remainingExact: 'left',
    eloTargetReached: 'Target duels reached — inspect results or keep battling for sharper Elo precision.',
    eloEndlessActive: 'Endless Elo Arena',
    importSuccess: 'Imported items from file.',
    dedupeDone: 'Removed duplicate lines.',
    podiumCardSubtitle: '100% Local Pairwise Ranking Report',
    podiumMoreItems: 'more ranked items',
  },
  'zh-CN': {
    eyebrowSetup: '候选项与预设',
    titleSetup: '准备待排序清单',
    eyebrowAlgo: '排序引擎',
    titleAlgo: '选择算法并开赛',
    eyebrowArena: '1v1 对决竞技场',
    titleArena: '选出你更偏爱的一项',
    eyebrowResults: '最终排名',
    titleResults: '前三领奖台与完整榜单',
    eyebrowExport: '卡片与数据导出',
    titleExport: '导出领奖台与表格',
    eyebrowLeaderboard: '总排行榜',
    titleLeaderboard: '完整胜率排名表',
    eyebrowHistory: '对局审计',
    titleHistory: '历史交锋记录',
    eyebrowLiveBoard: '实时榜单',
    titleLiveBoard: 'Elo 实时积分榜',
    eyebrowBracket: '淘汰赛程',
    titleBracket: '实时晋级对阵',
    statMode: '模式',
    statItems: '候选项',
    statDuels: '已完成对决',
    statProgressLeader: '进度 / 领先者',
    statUniqueSub: '去重后条目',
    statCoinSub: '次抛硬币',
    statEstSub: '预计对决数',
    statLeaderPrefix: '#1',
    modeMerge: '精确归并排序',
    modeMergeShort: '归并排序',
    modeMergeBadge: '严格 O(n log n)',
    modeMergeDesc: '通过交互式归并排序以最少比较次数得出从第 1 到第 N 名的严格全序。',
    modeElo: '自适应 Elo 竞技场',
    modeEloShort: 'Elo 竞技场',
    modeEloBadge: '瑞士轮 · K=32',
    modeEloDesc: '初始 1500 分，优先匹配积分相近对手，支持平局、实时榜单与无限加赛。',
    modeKnockout: '随机单败淘汰赛',
    modeKnockoutShort: '淘汰赛',
    modeKnockoutBadge: '极速 n − 1',
    modeKnockoutDesc: 'CSPRNG 随机种子单败淘汰，自动分配轮空位，快速决出唯一冠军。',
    inputLabel: '候选列表（每行一项）',
    inputHint: '开始时会自动合并重复项',
    inputPlaceholder: '请输入至少 2 个候选项，每行一个...',
    presetsLabel: '一键预设',
    presetDinner: '今晚吃什么',
    presetWeekend: '周末去哪玩',
    presetFeatures: '产品功能优先级',
    presetMovies: '电影类型之夜',
    presetDinnerItems: [
      '博多豚骨拉面',
      '柴火窑烤玛格丽特披萨',
      '川味牛油火锅',
      '主厨严选寿司拼盘',
      '现烤炭火烧鸟串',
      '美式双层芝士汉堡',
      '泰式青咖喱鸡配香米',
      '潮汕鲜切牛肉火锅',
    ],
    presetWeekendItems: [
      '清晨登山看云海',
      '美术馆看展与手冲咖啡',
      '桌游馆好友局',
      '滨海绿道骑行',
      '逛菜市场亲手做大餐',
      '独立影院连看两场',
      '植物园写生与漫步',
      '温泉泡汤与读完一本书',
    ],
    presetFeaturesItems: [
      '离线优先本地同步引擎',
      '全键盘快捷命令面板',
      '多人实时协作光标',
      '一键高清 PDF 与 SVG 导出',
      '插件 API 与 Webhook 扩展',
      '端到端加密本地保险库',
      '自动化每周复盘摘要',
      '深色与高对比度多主题',
    ],
    presetMoviesItems: [
      '赛博新黑色科幻悬疑',
      '吉卜力治愈系动画',
      '密室本格推理悬疑',
      '高智商盗窃喜剧',
      '心理惊悚片',
      '历史武侠动作史诗',
      '时间循环烧脑片',
      '轻松治愈日常剧情',
    ],
    btnDedupe: '去重',
    btnShuffle: 'CSPRNG 洗牌',
    btnImport: '导入 TXT/CSV',
    btnClear: '清空',
    btnStart: '进入对决竞技场',
    btnUndo: '撤销',
    btnViewResults: '查看榜单',
    btnEditList: '返回编辑',
    btnTie: '难分伯仲（平局）',
    btnCoinFlip: '抛硬币决定',
    btnCoinFlipping: '抛掷中...',
    btnContinueFive: '继续加赛（+5 局）',
    btnContinueEndless: '切换无限对战',
    btnBackArena: '回到竞技场',
    btnRematch: '同名单重赛',
    btnNewList: '修改名单',
    btnExportSvg: '导出 SVG 领奖台',
    btnExportPng: '导出 2× PNG 图片',
    btnDownloadText: '下载文件',
    eloTargetLabel: '目标对决数',
    eloTargetHint: '达到后展示领奖台（可随时继续加赛）',
    eloEndlessLabel: '无限对战模式（不自动暂停）',
    shuffleStartLabel: '开赛时使用 CSPRNG 随机打乱顺序',
    needTwoHint: '请至少输入 2 个不重复的候选项再开始。',
    dupesNotice: '个重复项将在开赛时合并',
    estMergeRange: '局对决（最少–最多）',
    estKnockoutExact: '局恰好决出冠军',
    estEloTarget: '局目标对决',
    estEloEndless: '无限对决',
    keyPickLeft: '选左侧',
    keyPickRight: '选右侧',
    keyLegend: '← / A / 1 选左 · → / D / 2 选右 · Space / R 抛硬币 · Z 撤销',
    keyLegendElo: '← / A / 1 选左 · → / D / 2 选右 · ↓ / T 平局 · Space / R 抛硬币 · Z 撤销',
    vsLabel: 'VS',
    coinBadge: '硬币',
    tieBadge: '平局',
    seedPrefix: '种子',
    passLabel: '归并轮次',
    roundFinal: '总决赛',
    roundSemi: '半决赛',
    roundQuarter: '四分之一决赛',
    roundPrefix: '第',
    matchOf: '场次',
    byeLabel: '轮空',
    tbdLabel: '待定',
    colRank: '排名',
    colItem: '候选项',
    colScore: '分值 / 轮次',
    colRecord: '战绩',
    colWinRate: '胜率',
    scoreExactPrefix: '精确',
    scoreChampion: '冠军',
    scoreFinalist: '亚军',
    scoreSemifinalist: '四强',
    scoreElimRound: '止步 R',
    formatMarkdown: 'Markdown 表格',
    formatPlain: '纯文本榜单',
    formatCsv: 'CSV 数据',
    noHistory: '暂无对决记录。',
    remainingRange: '局剩余',
    remainingExact: '局剩余',
    eloTargetReached: '已完成预设局数——可立即导出结果，或继续对战让 Elo 积分更精确。',
    eloEndlessActive: '无限 Elo 竞技场',
    importSuccess: '已从本地文件导入候选项。',
    dedupeDone: '已清理重复行。',
    podiumCardSubtitle: '纯本地两两对决排序报告',
    podiumMoreItems: '项更多排名',
  },
  ja: {
    eyebrowSetup: '候補リスト＆プリセット',
    titleSetup: '比較する選択肢を準備',
    eyebrowAlgo: 'ランキング方式',
    titleAlgo: 'アルゴリズムを選択して開始',
    eyebrowArena: '1v1 対決アリーナ',
    titleArena: 'より良い方を選択',
    eyebrowResults: '最終結果',
    titleResults: '表彰台＆ランキング',
    eyebrowExport: 'カード＆データ書き出し',
    titleExport: '表彰台カード・表を出力',
    eyebrowLeaderboard: '総合順位表',
    titleLeaderboard: '全候補ランキング',
    eyebrowHistory: '対戦ログ',
    titleHistory: 'マッチアップ履歴',
    eyebrowLiveBoard: 'リアルタイム順位',
    titleLiveBoard: 'ライブ Elo リーダーボード',
    eyebrowBracket: 'トーナメント表',
    titleBracket: 'ノックアウト進行状況',
    statMode: '方式',
    statItems: '候補数',
    statDuels: '完了対戦数',
    statProgressLeader: '進捗 / 首位',
    statUniqueSub: '重複除外済み',
    statCoinSub: '回コイントス',
    statEstSub: '推定対戦数',
    statLeaderPrefix: '#1',
    modeMerge: '厳密マージソート',
    modeMergeShort: 'マージソート',
    modeMergeBadge: '厳密 O(n log n)',
    modeMergeDesc: '最小限の比較回数で 1 位から最下位まで厳密な全順序を確定する対話型マージソート。',
    modeElo: '適応型 Elo アリーナ',
    modeEloShort: 'Elo アリーナ',
    modeEloBadge: 'スイス式 · K=32',
    modeEloDesc: '初期値 1500・近接レート優先対戦。引き分け投票やリアルタイム順位更新・無制限対戦に対応。',
    modeKnockout: 'ランダムノックアウト',
    modeKnockoutShort: 'ノックアウト',
    modeKnockoutBadge: '最速 n − 1',
    modeKnockoutDesc: 'CSPRNG シード＆不戦勝対応の単一敗退トーナメントで素早く優勝を決定。',
    inputLabel: '選択肢（1 行に 1 項目）',
    inputHint: '開始時に重複項目は自動統合されます',
    inputPlaceholder: '2 件以上の候補を 1 行ずつ入力してください...',
    presetsLabel: 'プリセット',
    presetDinner: '今夜の夕食',
    presetWeekend: '週末の過ごし方',
    presetFeatures: '機能優先度',
    presetMovies: '映画ジャンル',
    presetDinnerItems: [
      '濃厚豚骨ラーメン',
      '窯焼きマルゲリータピザ',
      'おまかせ握り寿司',
      '炭火焼き鳥盛り合わせ',
      'スパイシー四川火鍋',
      'スマッシュチーズバーガー',
      'タイ風グリーンカレー',
      '黒毛和牛すき焼き',
    ],
    presetWeekendItems: [
      '早朝ハイキング＆絶景',
      '美術館巡り＆焙煎コーヒー',
      'ボードゲームカフェ',
      '海沿いサイクリング',
      '朝市で食材調達＆自炊',
      'ミニシアター 2 本立て',
      '植物園でスケッチ散歩',
      '日帰り温泉＆読書デイ',
    ],
    presetFeaturesItems: [
      'オフライン優先同期エンジン',
      'キーボードコマンドパレット',
      'リアルタイム共同編集カーソル',
      'ワンクリック PDF/SVG 出力',
      'プラグイン API＆Webhook',
      'エンドツーエンド暗号化金庫',
      '週次自動ダイジェスト',
      'ダーク＆高コントラストテーマ',
    ],
    presetMoviesItems: [
      'ネオノワール SF スリラー',
      '名作ファンタジーアニメ',
      '本格クローズドミステリー',
      '痛快ケイパー・強盗コメディ',
      'サイコロジカルホラー',
      '重厚な時代劇アクション',
      'タイムループ考察作品',
      '心地よい日常系ドラマ',
    ],
    btnDedupe: '重複除去',
    btnShuffle: 'CSPRNG シャッフル',
    btnImport: 'TXT/CSV 読込',
    btnClear: 'クリア',
    btnStart: '対決アリーナを開始',
    btnUndo: '元に戻す',
    btnViewResults: '結果を見る',
    btnEditList: 'リスト編集',
    btnTie: '引き分け',
    btnCoinFlip: 'コイントス',
    btnCoinFlipping: 'トス中...',
    btnContinueFive: '続行（+5 戦）',
    btnContinueEndless: 'エンドレス続行',
    btnBackArena: 'アリーナへ戻る',
    btnRematch: '再戦する',
    btnNewList: 'リスト編集',
    btnExportSvg: 'SVG 表彰台カード',
    btnExportPng: '2× PNG 画像',
    btnDownloadText: 'ダウンロード',
    eloTargetLabel: '目標対戦数',
    eloTargetHint: '到達時に結果画面へ（後から続行可能）',
    eloEndlessLabel: 'エンドレスモード（自動停止なし）',
    shuffleStartLabel: '開始時に CSPRNG で初期順をシャッフル',
    needTwoHint: '開始するには重複しない候補を 2 件以上入力してください。',
    dupesNotice: '件の重複が開始時に統合されます',
    estMergeRange: '戦（最小〜最大）',
    estKnockoutExact: '戦で優勝決定',
    estEloTarget: '戦目標',
    estEloEndless: 'エンドレス',
    keyPickLeft: '左を選択',
    keyPickRight: '右を選択',
    keyLegend: '← / A / 1 左 · → / D / 2 右 · Space / R コイントス · Z 元に戻す',
    keyLegendElo: '← / A / 1 左 · → / D / 2 右 · ↓ / T 引き分け · Space / R コイン · Z 元に戻す',
    vsLabel: 'VS',
    coinBadge: 'コイン',
    tieBadge: '引分',
    seedPrefix: 'シード',
    passLabel: 'マージ段階',
    roundFinal: '決勝戦',
    roundSemi: '準決勝',
    roundQuarter: '準々決勝',
    roundPrefix: '回戦',
    matchOf: '第',
    byeLabel: '不戦勝',
    tbdLabel: '未定',
    colRank: '順位',
    colItem: '候補',
    colScore: 'スコア / 成績',
    colRecord: '勝敗',
    colWinRate: '勝率',
    scoreExactPrefix: '厳密',
    scoreChampion: '優勝',
    scoreFinalist: '準優勝',
    scoreSemifinalist: 'ベスト4',
    scoreElimRound: '敗退 R',
    formatMarkdown: 'Markdown 表',
    formatPlain: 'プレーン順位',
    formatCsv: 'CSV',
    noHistory: '対戦履歴はまだありません。',
    remainingRange: '戦残り',
    remainingExact: '戦残り',
    eloTargetReached: '目標対戦数に到達しました。結果を書き出すか、続けて精度を高められます。',
    eloEndlessActive: 'エンドレス Elo アリーナ',
    importSuccess: 'ファイルから候補を読み込みました。',
    dedupeDone: '重複行を削除しました。',
    podiumCardSubtitle: '完全ローカル ペアワイズ順位レポート',
    podiumMoreItems: '件の追加順位',
  },
}

// ============================================================================
// CSPRNG Helpers (NEVER called during render; only inside event handlers)
// ============================================================================

function csprngUint32(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buf)
    return buf[0]
  }
  return 0
}

function csprngInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive
    const buf = new Uint32Array(1)
    let val = 0
    do {
      globalThis.crypto.getRandomValues(buf)
      val = buf[0]
    } while (val >= limit)
    return val % maxExclusive
  }
  return 0
}

function csprngBool(): boolean {
  return (csprngUint32() & 1) === 1
}

function csprngShuffle<T>(arr: readonly T[]): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = csprngInt(i + 1)
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

// ============================================================================
// Input Parsing & CSV Helpers
// ============================================================================

function parseRawLines(raw: string): {
  allNonEmpty: string[]
  unique: string[]
  duplicateCount: number
} {
  const allNonEmpty = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  const seen = new Set<string>()
  const unique: string[] = []
  for (const item of allNonEmpty) {
    const key = item.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(item)
    }
  }
  return {
    allNonEmpty,
    unique,
    duplicateCount: allNonEmpty.length - unique.length,
  }
}

function parseImportedFileText(content: string, isCsv: boolean): string[] {
  const cleaned = content.replace(/^\uFEFF/, '')
  const lines = cleaned.split(/\r?\n/)
  const out: string[] = []

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue
    if (!isCsv) {
      out.push(trimmed)
      continue
    }
    // Extract first CSV field respecting RFC-4180 quotes
    if (trimmed.startsWith('"')) {
      let field = ''
      let i = 1
      while (i < trimmed.length) {
        if (trimmed[i] === '"') {
          if (trimmed[i + 1] === '"') {
            field += '"'
            i += 2
          } else {
            break
          }
        } else {
          field += trimmed[i]
          i += 1
        }
      }
      if (field.trim()) out.push(field.trim())
    } else {
      const commaIdx = trimmed.indexOf(',')
      const first = (commaIdx === -1 ? trimmed : trimmed.slice(0, commaIdx)).trim()
      if (first) out.push(first)
    }
  }
  return out
}

// ============================================================================
// Algorithm 1: Exact Interactive Bottom-Up Merge Sort
// ============================================================================

function advanceMergeState(state: MergeState): MergeState {
  let runs = state.runs.map((r) => [...r])
  let nextRuns = state.nextRuns.map((r) => [...r])
  let activeMerge: ActiveMerge | null = state.activeMerge
    ? {
        left: [...state.activeMerge.left],
        right: [...state.activeMerge.right],
        leftIdx: state.activeMerge.leftIdx,
        rightIdx: state.activeMerge.rightIdx,
        merged: [...state.activeMerge.merged],
      }
    : null
  let completedOrder = state.completedOrder ? [...state.completedOrder] : null
  let pass = state.pass

  while (true) {
    if (activeMerge) {
      if (
        activeMerge.leftIdx < activeMerge.left.length &&
        activeMerge.rightIdx < activeMerge.right.length
      ) {
        break
      }
      const tailLeft = activeMerge.left.slice(activeMerge.leftIdx)
      const tailRight = activeMerge.right.slice(activeMerge.rightIdx)
      nextRuns.push([...activeMerge.merged, ...tailLeft, ...tailRight])
      activeMerge = null
      continue
    }

    if (runs.length >= 2) {
      const left = runs.shift()!
      const right = runs.shift()!
      activeMerge = { left, right, leftIdx: 0, rightIdx: 0, merged: [] }
      continue
    }

    if (runs.length === 1) {
      nextRuns.push(runs.shift()!)
      continue
    }

    // runs.length === 0
    if (nextRuns.length <= 1) {
      completedOrder = nextRuns[0] ?? []
      break
    }

    runs = nextRuns
    nextRuns = []
    pass += 1
  }

  return {
    ...state,
    runs,
    nextRuns,
    activeMerge,
    completedOrder,
    pass,
  }
}

function createMergeState(orderedIndices: number[]): MergeState {
  const wins: Record<number, number> = {}
  const losses: Record<number, number> = {}
  for (const idx of orderedIndices) {
    wins[idx] = 0
    losses[idx] = 0
  }
  return advanceMergeState({
    runs: orderedIndices.map((idx) => [idx]),
    nextRuns: [],
    activeMerge: null,
    completedOrder: orderedIndices.length <= 1 ? [...orderedIndices] : null,
    wins,
    losses,
    comparisons: 0,
    pass: 1,
  })
}

function applyMergeVote(state: MergeState, choice: 'left' | 'right'): MergeState {
  if (!state.activeMerge) return state
  const am = state.activeMerge
  const leftItem = am.left[am.leftIdx]
  const rightItem = am.right[am.rightIdx]
  const winner = choice === 'left' ? leftItem : rightItem
  const loser = choice === 'left' ? rightItem : leftItem

  const nextActive: ActiveMerge = {
    left: am.left,
    right: am.right,
    leftIdx: choice === 'left' ? am.leftIdx + 1 : am.leftIdx,
    rightIdx: choice === 'right' ? am.rightIdx + 1 : am.rightIdx,
    merged: [...am.merged, winner],
  }

  return advanceMergeState({
    ...state,
    activeMerge: nextActive,
    wins: { ...state.wins, [winner]: (state.wins[winner] ?? 0) + 1 },
    losses: { ...state.losses, [loser]: (state.losses[loser] ?? 0) + 1 },
    comparisons: state.comparisons + 1,
  })
}

function estimateMergeBoundsForCount(n: number): { min: number; max: number } {
  if (n <= 1) return { min: 0, max: 0 }
  let cur = Array.from({ length: n }, () => 1)
  let nxt: number[] = []
  let min = 0
  let max = 0
  while (cur.length + nxt.length > 1) {
    if (cur.length >= 2) {
      const a = cur.shift()!
      const b = cur.shift()!
      min += Math.min(a, b)
      max += a + b - 1
      nxt.push(a + b)
    } else if (cur.length === 1) {
      nxt.push(cur.shift()!)
    } else {
      cur = nxt
      nxt = []
    }
  }
  return { min, max }
}

function estimateRemainingMerge(state: MergeState): { min: number; max: number } {
  if (state.completedOrder !== null) return { min: 0, max: 0 }
  let min = 0
  let max = 0
  let cur = state.runs.map((r) => r.length)
  let nxt = state.nextRuns.map((r) => r.length)

  if (state.activeMerge) {
    const a = state.activeMerge.left.length - state.activeMerge.leftIdx
    const b = state.activeMerge.right.length - state.activeMerge.rightIdx
    min += Math.min(a, b)
    max += Math.max(0, a + b - 1)
    nxt.push(state.activeMerge.left.length + state.activeMerge.right.length)
  }

  while (cur.length + nxt.length > 1) {
    if (cur.length >= 2) {
      const a = cur.shift()!
      const b = cur.shift()!
      min += Math.min(a, b)
      max += a + b - 1
      nxt.push(a + b)
    } else if (cur.length === 1) {
      nxt.push(cur.shift()!)
    } else {
      cur = nxt
      nxt = []
    }
  }

  return { min, max }
}

// ============================================================================
// Algorithm 2: Adaptive Elo Arena (Swiss Closest-Rating Pairing)
// ============================================================================

function pickNextEloPair(
  itemCount: number,
  stats: Record<number, EloItemStat>,
  lastPair: [number, number] | null,
): [number, number] {
  if (itemCount <= 2) {
    return csprngBool() ? [0, 1] : [1, 0]
  }

  const lastKey = lastPair
    ? `${Math.min(lastPair[0], lastPair[1])}-${Math.max(lastPair[0], lastPair[1])}`
    : ''

  // Build candidate pool: for large lists (>80), sort by matches then rating and check local windows
  const indices = Array.from({ length: itemCount }, (_, i) => i)
  const pairs: Array<{ a: number; b: number; cost: number }> = []

  const evaluatePair = (a: number, b: number) => {
    const sa = stats[a]
    const sb = stats[b]
    const pairKey = `${Math.min(a, b)}-${Math.max(a, b)}`
    const repeatedImmediately = pairKey === lastKey ? 1 : 0
    const facedCount = sa.opponents[b] ?? 0
    const matchSum = sa.matches + sb.matches
    const ratingDiff = Math.abs(sa.rating - sb.rating)
    // Priority: avoid immediate repeat -> fewest head-to-head -> fewest total matches -> closest Elo
    const cost =
      repeatedImmediately * 1_000_000 +
      facedCount * 100_000 +
      matchSum * 2_000 +
      ratingDiff
    pairs.push({ a, b, cost })
  }

  if (itemCount <= 80) {
    for (let i = 0; i < itemCount; i++) {
      for (let j = i + 1; j < itemCount; j++) {
        evaluatePair(i, j)
      }
    }
  } else {
    indices.sort((a, b) => {
      const dm = stats[a].matches - stats[b].matches
      if (dm !== 0) return dm
      return stats[b].rating - stats[a].rating
    })
    const windowSize = 18
    for (let i = 0; i < indices.length; i++) {
      for (let k = 1; k <= windowSize && i + k < indices.length; k++) {
        evaluatePair(indices[i], indices[i + k])
      }
    }
  }

  let bestCost = Infinity
  for (const p of pairs) {
    if (p.cost < bestCost) bestCost = p.cost
  }

  // Pick randomly among pairs within a tiny tolerance of bestCost to keep arena lively
  const nearBest = pairs.filter((p) => p.cost <= bestCost + 18)
  const chosen = nearBest[csprngInt(nearBest.length)] ?? pairs[0]
  return csprngBool() ? [chosen.a, chosen.b] : [chosen.b, chosen.a]
}

function createEloState(
  itemCount: number,
  targetRounds: number,
  endless: boolean,
): EloState {
  const stats: Record<number, EloItemStat> = {}
  for (let i = 0; i < itemCount; i++) {
    stats[i] = {
      rating: ELO_BASE,
      wins: 0,
      losses: 0,
      ties: 0,
      matches: 0,
      opponents: {},
    }
  }
  const firstPair = pickNextEloPair(itemCount, stats, null)
  return {
    stats,
    currentPair: firstPair,
    targetRounds: Math.max(1, targetRounds),
    endless,
    comparisons: 0,
  }
}

function applyEloVote(
  state: EloState,
  itemCount: number,
  outcome: 'left' | 'right' | 'tie',
): { nextState: EloState; deltaLeft: number; deltaRight: number } {
  const [a, b] = state.currentPair
  const statA = state.stats[a]
  const statB = state.stats[b]

  const expectedA = 1 / (1 + Math.pow(10, (statB.rating - statA.rating) / 400))
  const expectedB = 1 - expectedA

  const scoreA = outcome === 'left' ? 1 : outcome === 'tie' ? 0.5 : 0
  const scoreB = outcome === 'right' ? 1 : outcome === 'tie' ? 0.5 : 0

  const rawDeltaA = ELO_K * (scoreA - expectedA)
  const rawDeltaB = ELO_K * (scoreB - expectedB)
  const deltaLeft = Math.round(rawDeltaA)
  const deltaRight = Math.round(rawDeltaB)

  const nextStats: Record<number, EloItemStat> = {
    ...state.stats,
    [a]: {
      rating: statA.rating + rawDeltaA,
      wins: statA.wins + (outcome === 'left' ? 1 : 0),
      losses: statA.losses + (outcome === 'right' ? 1 : 0),
      ties: statA.ties + (outcome === 'tie' ? 1 : 0),
      matches: statA.matches + 1,
      opponents: {
        ...statA.opponents,
        [b]: (statA.opponents[b] ?? 0) + 1,
      },
    },
    [b]: {
      rating: statB.rating + rawDeltaB,
      wins: statB.wins + (outcome === 'right' ? 1 : 0),
      losses: statB.losses + (outcome === 'left' ? 1 : 0),
      ties: statB.ties + (outcome === 'tie' ? 1 : 0),
      matches: statB.matches + 1,
      opponents: {
        ...statB.opponents,
        [a]: (statB.opponents[a] ?? 0) + 1,
      },
    },
  }

  const nextPair = pickNextEloPair(itemCount, nextStats, [a, b])

  return {
    nextState: {
      ...state,
      stats: nextStats,
      currentPair: nextPair,
      comparisons: state.comparisons + 1,
    },
    deltaLeft,
    deltaRight,
  }
}

// ============================================================================
// Algorithm 3: CSPRNG Single-Elimination Knockout Bracket (with Byes)
// ============================================================================

function nextPowerOfTwo(n: number): number {
  let p = 2
  while (p < n) p *= 2
  return p
}

function buildSeedOrder(size: number): number[] {
  let order = [1, 2]
  while (order.length < size) {
    const nextSize = order.length * 2
    const expanded: number[] = []
    for (const seed of order) {
      expanded.push(seed, nextSize + 1 - seed)
    }
    order = expanded
  }
  return order
}

function propagateKnockoutByes(rounds: KnockoutMatch[][]): void {
  for (let r = 0; r < rounds.length; r++) {
    for (const m of rounds[r]) {
      if (m.isBye && m.winner !== null && r + 1 < rounds.length) {
        const nextMatch = rounds[r + 1][Math.floor(m.index / 2)]
        if (m.index % 2 === 0) {
          nextMatch.left = m.winner
        } else {
          nextMatch.right = m.winner
        }
      }
    }
  }
}

function createKnockoutState(seededIndices: number[]): KnockoutState {
  const n = seededIndices.length
  const bracketSize = nextPowerOfTwo(Math.max(2, n))
  const totalRounds = Math.round(Math.log2(bracketSize))
  const seedOrder = buildSeedOrder(bracketSize)

  const slots: Array<number | null> = seedOrder.map(
    (seed) => seededIndices[seed - 1] ?? null,
  )

  const rounds: KnockoutMatch[][] = []

  // Round 0
  const r0: KnockoutMatch[] = []
  for (let i = 0; i < bracketSize / 2; i++) {
    const left = slots[i * 2]
    const right = slots[i * 2 + 1]
    const isBye = left === null || right === null
    const winner = isBye ? (left ?? right) : null
    r0.push({
      id: `R0-M${i}`,
      round: 0,
      index: i,
      left,
      right,
      winner,
      loser: null,
      isBye,
      decidedBy: isBye ? 'bye' : undefined,
    })
  }
  rounds.push(r0)

  // Subsequent rounds
  for (let r = 1; r < totalRounds; r++) {
    const count = bracketSize / Math.pow(2, r + 1)
    const roundMatches: KnockoutMatch[] = []
    for (let i = 0; i < count; i++) {
      roundMatches.push({
        id: `R${r}-M${i}`,
        round: r,
        index: i,
        left: null,
        right: null,
        winner: null,
        loser: null,
        isBye: false,
      })
    }
    rounds.push(roundMatches)
  }

  propagateKnockoutByes(rounds)

  const finalMatch = rounds[totalRounds - 1]?.[0]
  return {
    bracketSize,
    totalRounds,
    seedOrderIndices: [...seededIndices],
    rounds,
    champion: finalMatch?.winner ?? null,
    comparisons: 0,
    totalRealMatches: Math.max(0, n - 1),
  }
}

function findNextKnockoutMatch(state: KnockoutState): KnockoutMatch | null {
  for (const round of state.rounds) {
    for (const match of round) {
      if (
        !match.isBye &&
        match.winner === null &&
        match.left !== null &&
        match.right !== null
      ) {
        return match
      }
    }
  }
  return null
}

function applyKnockoutVote(
  state: KnockoutState,
  choice: 'left' | 'right',
  decidedBy: 'user' | 'coin',
): KnockoutState {
  const active = findNextKnockoutMatch(state)
  if (!active || active.left === null || active.right === null) return state

  const nextRounds = state.rounds.map((round) => round.map((m) => ({ ...m })))
  const target = nextRounds[active.round][active.index]
  const winner = choice === 'left' ? active.left : active.right
  const loser = choice === 'left' ? active.right : active.left

  target.winner = winner
  target.loser = loser
  target.decidedBy = decidedBy

  if (active.round + 1 < state.totalRounds) {
    const nextMatch = nextRounds[active.round + 1][Math.floor(active.index / 2)]
    if (active.index % 2 === 0) {
      nextMatch.left = winner
    } else {
      nextMatch.right = winner
    }
  }

  const finalMatch = nextRounds[state.totalRounds - 1][0]
  return {
    ...state,
    rounds: nextRounds,
    champion: finalMatch.winner,
    comparisons: state.comparisons + 1,
  }
}

function getKnockoutRoundLabel(
  roundIndex: number,
  totalRounds: number,
  copy: ToolCopy,
  locale: LocaleId,
): string {
  const remaining = totalRounds - roundIndex
  if (remaining === 1) return copy.roundFinal
  if (remaining === 2) return copy.roundSemi
  if (remaining === 3) return copy.roundQuarter
  if (locale === 'zh-CN') return `第 ${roundIndex + 1} 轮`
  if (locale === 'ja') return `${roundIndex + 1} 回戦`
  return `${copy.roundPrefix} ${roundIndex + 1}`
}

// ============================================================================
// Unified Leaderboard Builder
// ============================================================================

function buildRankedRows(
  session: SessionState,
  copy: ToolCopy,
): RankedRow[] {
  const { items, mode } = session

  if (mode === 'merge' && session.merge) {
    const m = session.merge
    const order =
      m.completedOrder ??
      items.map((_, idx) => idx).sort((a, b) => {
        const wa = m.wins[a] ?? 0
        const wb = m.wins[b] ?? 0
        if (wb !== wa) return wb - wa
        return (m.losses[a] ?? 0) - (m.losses[b] ?? 0)
      })

    return order.map((itemIndex, pos) => {
      const wins = m.wins[itemIndex] ?? 0
      const losses = m.losses[itemIndex] ?? 0
      const matches = wins + losses
      const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0
      return {
        rank: pos + 1,
        itemIndex,
        label: items[itemIndex],
        scoreLabel: `${copy.scoreExactPrefix} #${pos + 1}`,
        scoreNumeric: items.length - pos,
        wins,
        losses,
        ties: 0,
        matches,
        winRate,
      }
    })
  }

  if (mode === 'elo' && session.elo) {
    const e = session.elo
    const sorted = items.map((_, idx) => idx).sort((a, b) => {
      const sa = e.stats[a]
      const sb = e.stats[b]
      if (Math.abs(sb.rating - sa.rating) > 1e-6) return sb.rating - sa.rating
      if (sb.wins !== sa.wins) return sb.wins - sa.wins
      if (sa.losses !== sb.losses) return sa.losses - sb.losses
      return a - b
    })

    return sorted.map((itemIndex, pos) => {
      const s = e.stats[itemIndex]
      const roundedElo = Math.round(s.rating)
      const effectiveWins = s.wins + s.ties * 0.5
      const winRate = s.matches > 0 ? Math.round((effectiveWins / s.matches) * 100) : 0
      return {
        rank: pos + 1,
        itemIndex,
        label: items[itemIndex],
        scoreLabel: `${roundedElo} Elo`,
        scoreNumeric: roundedElo,
        wins: s.wins,
        losses: s.losses,
        ties: s.ties,
        matches: s.matches,
        winRate,
      }
    })
  }

  if (mode === 'knockout' && session.knockout) {
    const k = session.knockout
    const wins: Record<number, number> = {}
    const losses: Record<number, number> = {}
    const elimRound: Record<number, number> = {}
    const seedRank: Record<number, number> = {}

    k.seedOrderIndices.forEach((itemIdx, pos) => {
      wins[itemIdx] = 0
      losses[itemIdx] = 0
      elimRound[itemIdx] = k.totalRounds // default: still alive / champion
      seedRank[itemIdx] = pos
    })

    for (const round of k.rounds) {
      for (const match of round) {
        if (match.isBye) continue
        if (match.winner !== null) {
          wins[match.winner] = (wins[match.winner] ?? 0) + 1
        }
        if (match.loser !== null) {
          losses[match.loser] = (losses[match.loser] ?? 0) + 1
          elimRound[match.loser] = match.round
        }
      }
    }

    const sorted = items.map((_, idx) => idx).sort((a, b) => {
      if (k.champion === a) return -1
      if (k.champion === b) return 1
      if (elimRound[b] !== elimRound[a]) return elimRound[b] - elimRound[a]
      if (wins[b] !== wins[a]) return wins[b] - wins[a]
      return (seedRank[a] ?? a) - (seedRank[b] ?? b)
    })

    return sorted.map((itemIndex, pos) => {
      const w = wins[itemIndex] ?? 0
      const l = losses[itemIndex] ?? 0
      const matches = w + l
      const winRate = matches > 0 ? Math.round((w / matches) * 100) : 0
      let scoreLabel = `${copy.scoreElimRound}${elimRound[itemIndex] + 1}`
      if (k.champion === itemIndex) {
        scoreLabel = copy.scoreChampion
      } else if (elimRound[itemIndex] === k.totalRounds - 1) {
        scoreLabel = copy.scoreFinalist
      } else if (elimRound[itemIndex] === k.totalRounds - 2 && k.totalRounds >= 2) {
        scoreLabel = copy.scoreSemifinalist
      }
      return {
        rank: pos + 1,
        itemIndex,
        label: items[itemIndex],
        scoreLabel,
        scoreNumeric: k.champion === itemIndex ? k.totalRounds + 1 : elimRound[itemIndex] + 1,
        wins: w,
        losses: l,
        ties: 0,
        matches,
        winRate,
      }
    })
  }

  return []
}

// ============================================================================
// Export Generators (Markdown, Plain, CSV, Vector SVG, 2× Canvas PNG)
// ============================================================================

function escapeCsvCell(val: string | number): string {
  const s = String(val)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function truncateText(str: string, maxChars: number): string {
  const chars = Array.from(str)
  if (chars.length <= maxChars) return str
  return `${chars.slice(0, Math.max(1, maxChars - 1)).join('')}…`
}

function formatTextExport(
  format: TextExportFormat,
  rows: RankedRow[],
  mode: RankingMode,
  copy: ToolCopy,
): string {
  if (rows.length === 0) return ''

  if (format === 'plain') {
    return rows
      .map((r) => `${r.rank}. ${r.label} (${r.scoreLabel})`)
      .join('\n')
  }

  if (format === 'markdown') {
    const header = `| ${copy.colRank} | ${copy.colItem} | ${copy.colScore} | ${copy.colRecord} | ${copy.colWinRate} |`
    const sep = '| ---: | :--- | :--- | :---: | ---: |'
    const body = rows.map((r) => {
      const rec = mode === 'elo' ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`
      const safeLabel = r.label.replace(/\|/g, '\\|')
      return `| #${r.rank} | ${safeLabel} | ${r.scoreLabel} | ${rec} | ${r.winRate}% |`
    })
    return [header, sep, ...body].join('\n')
  }

  // CSV
  const headers = ['Rank', 'Item', 'Score', 'Wins', 'Losses', 'Ties', 'Matches', 'WinRatePct']
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.rank,
        escapeCsvCell(r.label),
        escapeCsvCell(r.scoreLabel),
        r.wins,
        r.losses,
        r.ties,
        r.matches,
        r.winRate,
      ].join(','),
    ),
  ]
  return lines.join('\n')
}

interface CardPalette {
  bg: string
  card: string
  cardAlt: string
  border: string
  ink: string
  muted: string
  accent: string
  accent2: string
  gold: string
  silver: string
  bronze: string
}

function readHardwareCardPalette(): CardPalette {
  let accent = '#d4553e'
  let accent2 = '#3b82f6'
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const cs = window.getComputedStyle(document.documentElement)
    const a1 = cs.getPropertyValue('--pt-accent').trim()
    const a2 = cs.getPropertyValue('--pt-accent-2').trim()
    if (a1) accent = a1
    if (a2) accent2 = a2
  }
  return {
    bg: '#121720',
    card: '#1a212e',
    cardAlt: '#222b3b',
    border: '#323e52',
    ink: '#f1eadc',
    muted: '#9aa7bc',
    accent,
    accent2,
    gold: '#eab308',
    silver: '#cbd5e1',
    bronze: '#d97706',
  }
}

function buildPodiumSvgString(
  rows: RankedRow[],
  modeName: string,
  totalDuels: number,
  mode: RankingMode,
  copy: ToolCopy,
): string {
  const pal = readHardwareCardPalette()
  const maxTableRows = 12
  const displayRows = rows.slice(0, maxTableRows)
  const overflow = Math.max(0, rows.length - maxTableRows)

  const W = 880
  const podiumY = 122
  const podiumH = 228
  const tableStartY = podiumY + podiumH + 34
  const rowH = 38
  const footerH = overflow > 0 ? 64 : 44
  const H = tableStartY + 34 + displayRows.length * rowH + footerH

  const p1 = rows[0]
  const p2 = rows[1]
  const p3 = rows[2]

  const podiumBlocks: string[] = []

  const drawPedestal = (
    row: RankedRow | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
    medalColor: string,
    rankTag: string,
  ) => {
    if (!row) return
    const rec = mode === 'elo' ? `${row.wins}-${row.losses}-${row.ties}` : `${row.wins}W-${row.losses}L`
    podiumBlocks.push(`
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${pal.cardAlt}" stroke="${medalColor}" stroke-width="2" />
        <rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${medalColor}" />
        <text x="${x + w / 2}" y="${y + 32}" text-anchor="middle" fill="${medalColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" letter-spacing="1.5">${escapeXml(rankTag)}</text>
        <text x="${x + w / 2}" y="${y + 66}" text-anchor="middle" fill="${pal.ink}" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', sans-serif" font-size="18" font-weight="700">${escapeXml(truncateText(row.label, 18))}</text>
        <text x="${x + w / 2}" y="${y + 92}" text-anchor="middle" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="600">${escapeXml(row.scoreLabel)} · ${escapeXml(rec)}</text>
        <text x="${x + w / 2}" y="${y + h - 18}" text-anchor="middle" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11">${row.winRate}% WIN</text>
      </g>
    `)
  }

  // 2nd (left), 1st (center), 3rd (right)
  drawPedestal(p2, 48, podiumY + 42, 244, 178, pal.silver, '#2 SILVER')
  drawPedestal(p1, 310, podiumY + 8, 260, 212, pal.gold, '#1 CHAMPION')
  drawPedestal(p3, 588, podiumY + 58, 244, 162, pal.bronze, '#3 BRONZE')

  const tableRowsSvg = displayRows
    .map((r, idx) => {
      const ry = tableStartY + 34 + idx * rowH
      const bgFill = idx % 2 === 0 ? pal.card : pal.bg
      const barW = Math.round((r.winRate / 100) * 116)
      const rec = mode === 'elo' ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`
      const rankColor =
        r.rank === 1
          ? pal.gold
          : r.rank === 2
            ? pal.silver
            : r.rank === 3
              ? pal.bronze
              : pal.muted
      return `
        <g>
          <rect x="48" y="${ry}" width="${W - 96}" height="${rowH - 4}" rx="4" fill="${bgFill}" stroke="${pal.border}" stroke-opacity="0.45" />
          <text x="72" y="${ry + 22}" fill="${rankColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700">#${r.rank}</text>
          <text x="122" y="${ry + 22}" fill="${pal.ink}" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', sans-serif" font-size="14" font-weight="600">${escapeXml(truncateText(r.label, 34))}</text>
          <text x="530" y="${ry + 22}" text-anchor="end" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12">${escapeXml(r.scoreLabel)}</text>
          <text x="615" y="${ry + 22}" text-anchor="end" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12">${escapeXml(rec)}</text>
          <rect x="642" y="${ry + 12}" width="116" height="10" rx="2" fill="${pal.cardAlt}" />
          <rect x="642" y="${ry + 12}" width="${barW}" height="10" rx="2" fill="${r.rank === 1 ? pal.gold : pal.accent}" />
          <text x="814" y="${ry + 22}" text-anchor="end" fill="${pal.ink}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="600">${r.winRate}%</text>
        </g>
      `
    })
    .join('')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${pal.bg}" />
  <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="12" fill="${pal.card}" stroke="${pal.border}" stroke-width="1.5" />
  <rect x="16" y="16" width="${W - 32}" height="5" rx="2.5" fill="${pal.accent}" />

  <text x="48" y="54" fill="${pal.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="700" letter-spacing="2">PANETOOL · PAIRWISE CHOICE RANKER</text>
  <text x="48" y="84" fill="${pal.ink}" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', sans-serif" font-size="24" font-weight="800">${escapeXml(copy.titleResults)}</text>
  <text x="48" y="106" fill="${pal.muted}" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', sans-serif" font-size="12">${escapeXml(copy.podiumCardSubtitle)}</text>

  <rect x="${W - 280}" y="42" width="232" height="54" rx="6" fill="${pal.cardAlt}" stroke="${pal.border}" />
  <text x="${W - 264}" y="64" fill="${pal.ink}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="700">${escapeXml(modeName.toUpperCase())}</text>
  <text x="${W - 264}" y="84" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11">${rows.length} ${escapeXml(copy.statItems)} · ${totalDuels} ${escapeXml(copy.statDuels)}</text>

  ${podiumBlocks.join('')}

  <text x="48" y="${tableStartY + 18}" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="700" letter-spacing="1.5">${escapeXml(copy.titleLeaderboard.toUpperCase())}</text>
  ${tableRowsSvg}

  ${
    overflow > 0
      ? `<text x="48" y="${H - 42}" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11">+${overflow} ${escapeXml(copy.podiumMoreItems)}</text>`
      : ''
  }
  <text x="${W - 48}" y="${H - 26}" text-anchor="end" fill="${pal.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10">100% BROWSER-LOCAL · PANETOOL R-29</text>
</svg>`
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function exportPodiumPng2x(
  rows: RankedRow[],
  modeName: string,
  totalDuels: number,
  mode: RankingMode,
  copy: ToolCopy,
): void {
  const pal = readHardwareCardPalette()
  const maxTableRows = 12
  const displayRows = rows.slice(0, maxTableRows)
  const overflow = Math.max(0, rows.length - maxTableRows)

  const W = 880
  const podiumY = 122
  const podiumH = 228
  const tableStartY = podiumY + podiumH + 34
  const rowH = 38
  const footerH = overflow > 0 ? 64 : 44
  const H = tableStartY + 34 + displayRows.length * rowH + footerH

  const scale = 2
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.scale(scale, scale)

  const sansFont = "-apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', 'Hiragino Sans', sans-serif"
  const monoFont = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

  // Outer backdrop
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)

  // Hardware chassis frame
  drawRoundedRect(ctx, 16, 16, W - 32, H - 32, 12)
  ctx.fillStyle = pal.card
  ctx.fill()
  ctx.strokeStyle = pal.border
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Top accent rail
  drawRoundedRect(ctx, 16, 16, W - 32, 5, 2.5)
  ctx.fillStyle = pal.accent
  ctx.fill()

  // Header left
  ctx.fillStyle = pal.accent
  ctx.font = `700 11px ${monoFont}`
  ctx.fillText('PANETOOL · PAIRWISE CHOICE RANKER', 48, 54)

  ctx.fillStyle = pal.ink
  ctx.font = `800 24px ${sansFont}`
  ctx.fillText(copy.titleResults, 48, 84)

  ctx.fillStyle = pal.muted
  ctx.font = `500 12px ${sansFont}`
  ctx.fillText(copy.podiumCardSubtitle, 48, 106)

  // Header badge right
  drawRoundedRect(ctx, W - 280, 42, 232, 54, 6)
  ctx.fillStyle = pal.cardAlt
  ctx.fill()
  ctx.strokeStyle = pal.border
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = pal.ink
  ctx.font = `700 12px ${monoFont}`
  ctx.fillText(truncateText(modeName.toUpperCase(), 24), W - 264, 64)

  ctx.fillStyle = pal.muted
  ctx.font = `500 11px ${monoFont}`
  ctx.fillText(`${rows.length} ${copy.statItems} · ${totalDuels} ${copy.statDuels}`, W - 264, 84)

  // Podium pedestals
  const drawPedestal = (
    row: RankedRow | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
    medalColor: string,
    rankTag: string,
  ) => {
    if (!row) return
    drawRoundedRect(ctx, x, y, w, h, 8)
    ctx.fillStyle = pal.cardAlt
    ctx.fill()
    ctx.strokeStyle = medalColor
    ctx.lineWidth = 2
    ctx.stroke()

    drawRoundedRect(ctx, x, y, w, 6, 3)
    ctx.fillStyle = medalColor
    ctx.fill()

    ctx.textAlign = 'center'
    ctx.fillStyle = medalColor
    ctx.font = `700 14px ${monoFont}`
    ctx.fillText(rankTag, x + w / 2, y + 32)

    ctx.fillStyle = pal.ink
    ctx.font = `700 18px ${sansFont}`
    ctx.fillText(truncateText(row.label, 18), x + w / 2, y + 66)

    const rec = mode === 'elo' ? `${row.wins}-${row.losses}-${row.ties}` : `${row.wins}W-${row.losses}L`
    ctx.fillStyle = pal.muted
    ctx.font = `600 12px ${monoFont}`
    ctx.fillText(`${row.scoreLabel} · ${rec}`, x + w / 2, y + 92)

    ctx.font = `500 11px ${monoFont}`
    ctx.fillText(`${row.winRate}% WIN`, x + w / 2, y + h - 18)
    ctx.textAlign = 'left'
  }

  drawPedestal(rows[1], 48, podiumY + 42, 244, 178, pal.silver, '#2 SILVER')
  drawPedestal(rows[0], 310, podiumY + 8, 260, 212, pal.gold, '#1 CHAMPION')
  drawPedestal(rows[2], 588, podiumY + 58, 244, 162, pal.bronze, '#3 BRONZE')

  // Table header
  ctx.fillStyle = pal.muted
  ctx.font = `700 11px ${monoFont}`
  ctx.fillText(copy.titleLeaderboard.toUpperCase(), 48, tableStartY + 18)

  displayRows.forEach((r, idx) => {
    const ry = tableStartY + 34 + idx * rowH
    drawRoundedRect(ctx, 48, ry, W - 96, rowH - 4, 4)
    ctx.fillStyle = idx % 2 === 0 ? pal.card : pal.bg
    ctx.fill()
    ctx.strokeStyle = 'rgba(50, 62, 82, 0.45)'
    ctx.lineWidth = 1
    ctx.stroke()

    const rankColor =
      r.rank === 1
        ? pal.gold
        : r.rank === 2
          ? pal.silver
          : r.rank === 3
            ? pal.bronze
            : pal.muted

    ctx.fillStyle = rankColor
    ctx.font = `700 13px ${monoFont}`
    ctx.fillText(`#${r.rank}`, 72, ry + 22)

    ctx.fillStyle = pal.ink
    ctx.font = `600 14px ${sansFont}`
    ctx.fillText(truncateText(r.label, 34), 122, ry + 22)

    const rec = mode === 'elo' ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`

    ctx.textAlign = 'right'
    ctx.fillStyle = pal.muted
    ctx.font = `500 12px ${monoFont}`
    ctx.fillText(r.scoreLabel, 530, ry + 22)
    ctx.fillText(rec, 615, ry + 22)

    drawRoundedRect(ctx, 642, ry + 12, 116, 10, 2)
    ctx.fillStyle = pal.cardAlt
    ctx.fill()

    const barW = Math.round((r.winRate / 100) * 116)
    if (barW > 0) {
      drawRoundedRect(ctx, 642, ry + 12, barW, 10, 2)
      ctx.fillStyle = r.rank === 1 ? pal.gold : pal.accent
      ctx.fill()
    }

    ctx.fillStyle = pal.ink
    ctx.font = `600 12px ${monoFont}`
    ctx.fillText(`${r.winRate}%`, 814, ry + 22)
    ctx.textAlign = 'left'
  })

  if (overflow > 0) {
    ctx.fillStyle = pal.muted
    ctx.font = `500 11px ${monoFont}`
    ctx.fillText(`+${overflow} ${copy.podiumMoreItems}`, 48, H - 42)
  }

  ctx.textAlign = 'right'
  ctx.fillStyle = pal.muted
  ctx.font = `500 10px ${monoFont}`
  ctx.fillText('100% BROWSER-LOCAL · PANETOOL R-29', W - 48, H - 26)
  ctx.textAlign = 'left'

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, 'pairwise-choice-podium-2x.png')
  }, 'image/png')
}

// ============================================================================
// Main Component
// ============================================================================

const DEFAULT_INPUT = COPY.en.presetDinnerItems.join('\n')

export function PairwiseChoiceRankerTool() {
  const copy = useLocalizedCopy(COPY)
  // Detect locale key cleanly from copy reference without extra context call
  const activeLocale: LocaleId =
    copy === COPY['zh-CN'] ? 'zh-CN' : copy === COPY.ja ? 'ja' : 'en'

  // Setup state (deterministic for SSR hydration)
  const [rawInput, setRawInput] = useState<string>(DEFAULT_INPUT)
  const [selectedMode, setSelectedMode] = useState<RankingMode>('merge')
  const [eloTargetInput, setEloTargetInput] = useState<number>(16)
  const [eloEndless, setEloEndless] = useState<boolean>(false)
  const [shuffleOnStart, setShuffleOnStart] = useState<boolean>(false)
  const [setupNotice, setSetupNotice] = useState<string | null>(null)

  // Active session & workflow state
  const [phase, setPhase] = useState<AppPhase>('setup')
  const [session, setSession] = useState<SessionState | null>(null)
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([])

  // Tactile duel animation state
  const [isCoinFlipping, setIsCoinFlipping] = useState<boolean>(false)
  const [coinPreviewSide, setCoinPreviewSide] = useState<'left' | 'right' | null>(null)
  const [lastFlashSide, setLastFlashSide] = useState<'left' | 'right' | 'tie' | null>(null)
  const [textExportFormat, setTextExportFormat] = useState<TextExportFormat>('markdown')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const coinTimerRef = useRef<number | null>(null)
  const coinIntervalRef = useRef<number | null>(null)
  const flashTimerRef = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (typeof window === 'undefined') return
    if (coinTimerRef.current !== null) {
      window.clearTimeout(coinTimerRef.current)
      coinTimerRef.current = null
    }
    if (coinIntervalRef.current !== null) {
      window.clearInterval(coinIntervalRef.current)
      coinIntervalRef.current = null
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current)
      flashTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearTimers()
    }
  }, [clearTimers])

  const parsedInput = useMemo(() => parseRawLines(rawInput), [rawInput])

  const setupEstimate = useMemo(() => {
    const n = parsedInput.unique.length
    if (n < 2) return '—'
    if (selectedMode === 'merge') {
      const b = estimateMergeBoundsForCount(n)
      return b.min === b.max
        ? `${b.min} ${copy.estKnockoutExact}`
        : `${b.min}–${b.max} ${copy.estMergeRange}`
    }
    if (selectedMode === 'knockout') {
      return `${n - 1} ${copy.estKnockoutExact}`
    }
    if (eloEndless) return copy.estEloEndless
    return `${Math.max(1, eloTargetInput)} ${copy.estEloTarget}`
  }, [parsedInput.unique.length, selectedMode, eloTargetInput, eloEndless, copy])

  const modeDisplayName = useCallback(
    (m: RankingMode) => {
      if (m === 'merge') return copy.modeMerge
      if (m === 'elo') return copy.modeElo
      return copy.modeKnockout
    },
    [copy],
  )

  const modeShortName = useCallback(
    (m: RankingMode) => {
      if (m === 'merge') return copy.modeMergeShort
      if (m === 'elo') return copy.modeEloShort
      return copy.modeKnockoutShort
    },
    [copy],
  )

  // Current matchup derived from session
  const currentMatchup = useMemo((): {
    leftIndex: number
    rightIndex: number
    roundLabel: string
    subLabel: string
  } | null => {
    if (!session) return null

    if (session.mode === 'merge' && session.merge?.activeMerge) {
      const am = session.merge.activeMerge
      return {
        leftIndex: am.left[am.leftIdx],
        rightIndex: am.right[am.rightIdx],
        roundLabel: `${copy.passLabel} ${session.merge.pass}`,
        subLabel: `${am.left.length} vs ${am.right.length}`,
      }
    }

    if (session.mode === 'elo' && session.elo) {
      const [l, r] = session.elo.currentPair
      return {
        leftIndex: l,
        rightIndex: r,
        roundLabel: session.elo.endless
          ? copy.eloEndlessActive
          : `${copy.statDuels} #${session.elo.comparisons + 1} / ${session.elo.targetRounds}`,
        subLabel: 'Elo K=32',
      }
    }

    if (session.mode === 'knockout' && session.knockout) {
      const active = findNextKnockoutMatch(session.knockout)
      if (!active || active.left === null || active.right === null) return null
      const rLabel = getKnockoutRoundLabel(
        active.round,
        session.knockout.totalRounds,
        copy,
        activeLocale,
      )
      const realInRound = session.knockout.rounds[active.round].filter((m) => !m.isBye)
      const posInRound = realInRound.findIndex((m) => m.id === active.id) + 1
      return {
        leftIndex: active.left,
        rightIndex: active.right,
        roundLabel: rLabel,
        subLabel: `${copy.matchOf} ${posInRound} / ${realInRound.length}`,
      }
    }

    return null
  }, [session, copy, activeLocale])

  const rankedRows = useMemo(() => {
    if (!session) return []
    return buildRankedRows(session, copy)
  }, [session, copy])

  // Progress calculation
  const progressInfo = useMemo(() => {
    if (!session) {
      return { percent: 0, remainingLabel: setupEstimate }
    }

    if (session.mode === 'merge' && session.merge) {
      if (session.merge.completedOrder !== null) {
        return { percent: 100, remainingLabel: '100%' }
      }
      const rem = estimateRemainingMerge(session.merge)
      const estRem = (rem.min + rem.max) / 2
      const done = session.merge.comparisons
      const pct = done + estRem > 0 ? Math.min(99, Math.round((done / (done + estRem)) * 100)) : 0
      const label =
        rem.min === rem.max
          ? `${rem.min} ${copy.remainingExact}`
          : `${rem.min}–${rem.max} ${copy.remainingRange}`
      return { percent: pct, remainingLabel: label }
    }

    if (session.mode === 'knockout' && session.knockout) {
      const total = Math.max(1, session.knockout.totalRealMatches)
      const done = session.knockout.comparisons
      const rem = Math.max(0, total - done)
      const pct = Math.min(100, Math.round((done / total) * 100))
      return {
        percent: pct,
        remainingLabel: rem === 0 ? '100%' : `${rem} ${copy.remainingExact}`,
      }
    }

    if (session.mode === 'elo' && session.elo) {
      if (session.elo.endless) {
        return {
          percent: 100,
          remainingLabel: copy.eloEndlessActive,
        }
      }
      const total = Math.max(1, session.elo.targetRounds)
      const done = session.elo.comparisons
      const rem = Math.max(0, total - done)
      const pct = Math.min(100, Math.round((done / total) * 100))
      return {
        percent: pct,
        remainingLabel: rem === 0 ? '100%' : `${rem} ${copy.remainingExact}`,
      }
    }

    return { percent: 0, remainingLabel: '0%' }
  }, [session, setupEstimate, copy])

  const coinFlipCount = useMemo(() => {
    if (!session) return 0
    return session.history.filter((h) => h.decidedBy === 'coin').length
  }, [session])

  const textExportContent = useMemo(() => {
    if (!session || rankedRows.length === 0) return ''
    return formatTextExport(textExportFormat, rankedRows, session.mode, copy)
  }, [session, rankedRows, textExportFormat, copy])

  // ============================================================================
  // Setup Handlers
  // ============================================================================

  const handleLoadPreset = (items: string[]) => {
    setRawInput(items.join('\n'))
    setEloTargetInput(Math.max(items.length * 2, 12))
    setSetupNotice(null)
  }

  const handleDedupe = () => {
    setRawInput(parsedInput.unique.join('\n'))
    setSetupNotice(copy.dedupeDone)
  }

  const handleShuffleInput = () => {
    const shuffled = csprngShuffle(parsedInput.unique)
    setRawInput(shuffled.join('\n'))
    setSetupNotice(null)
  }

  const handleClearInput = () => {
    setRawInput('')
    setSetupNotice(null)
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const isCsv = file.name.toLowerCase().endsWith('.csv') || file.type.includes('csv')
      const items = parseImportedFileText(text, isCsv)
      if (items.length > 0) {
        setRawInput(items.join('\n'))
        setEloTargetInput(Math.max(items.length * 2, 12))
        setSetupNotice(copy.importSuccess)
      }
    } catch {
      // ignore read failure
    }
  }

  const launchSession = useCallback(
    (items: string[], mode: RankingMode, doShuffle: boolean) => {
      clearTimers()
      setIsCoinFlipping(false)
      setCoinPreviewSide(null)
      setLastFlashSide(null)

      const baseIndices = items.map((_, i) => i)
      const orderedIndices =
        mode === 'knockout' || doShuffle ? csprngShuffle(baseIndices) : baseIndices

      let newSession: SessionState
      if (mode === 'merge') {
        newSession = {
          mode: 'merge',
          items,
          merge: createMergeState(orderedIndices),
          elo: null,
          knockout: null,
          history: [],
        }
      } else if (mode === 'elo') {
        newSession = {
          mode: 'elo',
          items,
          merge: null,
          elo: createEloState(items.length, Math.max(1, eloTargetInput), eloEndless),
          knockout: null,
          history: [],
        }
      } else {
        newSession = {
          mode: 'knockout',
          items,
          merge: null,
          elo: null,
          knockout: createKnockoutState(orderedIndices),
          history: [],
        }
      }

      setSession(newSession)
      setUndoStack([])
      setPhase('arena')
    },
    [clearTimers, eloTargetInput, eloEndless],
  )

  const handleStart = () => {
    if (parsedInput.unique.length < 2) return
    launchSession(parsedInput.unique, selectedMode, shuffleOnStart)
  }

  // ============================================================================
  // Duel & Undo Handlers
  // ============================================================================

  const commitVote = useCallback(
    (outcome: 'left' | 'right' | 'tie', decidedBy: 'user' | 'coin') => {
      if (!session || phase !== 'arena') return
      if (outcome === 'tie' && session.mode !== 'elo') return

      const snapshot: UndoSnapshot = { phase, session }

      if (session.mode === 'merge' && session.merge?.activeMerge) {
        if (outcome === 'tie') return
        const am = session.merge.activeMerge
        const leftIndex = am.left[am.leftIdx]
        const rightIndex = am.right[am.rightIdx]
        const nextMerge = applyMergeVote(session.merge, outcome)
        const entry: MatchHistoryEntry = {
          id: session.history.length + 1,
          mode: 'merge',
          leftIndex,
          rightIndex,
          outcome,
          decidedBy,
          roundLabel: `${copy.passLabel} ${session.merge.pass}`,
        }
        const nextSession: SessionState = {
          ...session,
          merge: nextMerge,
          history: [...session.history, entry],
        }
        setUndoStack((prev) => [...prev, snapshot])
        setSession(nextSession)
        if (nextMerge.completedOrder !== null) {
          setPhase('results')
        }
        return
      }

      if (session.mode === 'elo' && session.elo) {
        const [leftIndex, rightIndex] = session.elo.currentPair
        const { nextState, deltaLeft, deltaRight } = applyEloVote(
          session.elo,
          session.items.length,
          outcome,
        )
        const entry: MatchHistoryEntry = {
          id: session.history.length + 1,
          mode: 'elo',
          leftIndex,
          rightIndex,
          outcome,
          decidedBy,
          eloDeltaLeft: deltaLeft,
          eloDeltaRight: deltaRight,
        }
        const nextSession: SessionState = {
          ...session,
          elo: nextState,
          history: [...session.history, entry],
        }
        setUndoStack((prev) => [...prev, snapshot])
        setSession(nextSession)

        if (!nextState.endless && nextState.comparisons >= nextState.targetRounds) {
          setPhase('results')
        }
        return
      }

      if (session.mode === 'knockout' && session.knockout) {
        if (outcome === 'tie') return
        const active = findNextKnockoutMatch(session.knockout)
        if (!active || active.left === null || active.right === null) return
        const rLabel = getKnockoutRoundLabel(
          active.round,
          session.knockout.totalRounds,
          copy,
          activeLocale,
        )
        const nextKnockout = applyKnockoutVote(session.knockout, outcome, decidedBy)
        const entry: MatchHistoryEntry = {
          id: session.history.length + 1,
          mode: 'knockout',
          leftIndex: active.left,
          rightIndex: active.right,
          outcome,
          decidedBy,
          roundLabel: rLabel,
        }
        const nextSession: SessionState = {
          ...session,
          knockout: nextKnockout,
          history: [...session.history, entry],
        }
        setUndoStack((prev) => [...prev, snapshot])
        setSession(nextSession)
        if (nextKnockout.champion !== null) {
          setPhase('results')
        }
      }
    },
    [session, phase, copy, activeLocale],
  )

  const handleUserPick = useCallback(
    (outcome: 'left' | 'right' | 'tie') => {
      if (isCoinFlipping) return
      setLastFlashSide(outcome)
      if (typeof window !== 'undefined') {
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current)
        flashTimerRef.current = window.setTimeout(() => {
          setLastFlashSide(null)
          flashTimerRef.current = null
        }, 180)
      }
      commitVote(outcome, 'user')
    },
    [isCoinFlipping, commitVote],
  )

  const handleCoinFlip = useCallback(() => {
    if (!session || phase !== 'arena' || isCoinFlipping || !currentMatchup) return
    clearTimers()

    const winnerSide: 'left' | 'right' = csprngBool() ? 'left' : 'right'
    setIsCoinFlipping(true)
    let toggle: 'left' | 'right' = 'left'
    setCoinPreviewSide(toggle)

    if (typeof window !== 'undefined') {
      coinIntervalRef.current = window.setInterval(() => {
        toggle = toggle === 'left' ? 'right' : 'left'
        setCoinPreviewSide(toggle)
      }, 75)

      coinTimerRef.current = window.setTimeout(() => {
        if (coinIntervalRef.current !== null) {
          window.clearInterval(coinIntervalRef.current)
          coinIntervalRef.current = null
        }
        setCoinPreviewSide(winnerSide)
        coinTimerRef.current = window.setTimeout(() => {
          setIsCoinFlipping(false)
          setCoinPreviewSide(null)
          coinTimerRef.current = null
          commitVote(winnerSide, 'coin')
        }, 160)
      }, 340)
    } else {
      setIsCoinFlipping(false)
      setCoinPreviewSide(null)
      commitVote(winnerSide, 'coin')
    }
  }, [session, phase, isCoinFlipping, currentMatchup, clearTimers, commitVote])

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return
    clearTimers()
    setIsCoinFlipping(false)
    setCoinPreviewSide(null)
    const last = undoStack[undoStack.length - 1]
    setUndoStack((prev) => prev.slice(0, -1))
    setSession(last.session)
    setPhase(last.phase)
  }, [undoStack, clearTimers])

  const handleContinueElo = (modeChoice: 'plus5' | 'endless' | 'resume') => {
    if (!session || !session.elo) return
    if (modeChoice === 'plus5') {
      setSession({
        ...session,
        elo: {
          ...session.elo,
          endless: false,
          targetRounds: session.elo.comparisons + 5,
        },
      })
    } else if (
      modeChoice === 'endless' ||
      (!session.elo.endless && session.elo.comparisons >= session.elo.targetRounds)
    ) {
      setSession({
        ...session,
        elo: {
          ...session.elo,
          endless: true,
        },
      })
    }
    setPhase('arena')
  }

  // ============================================================================
  // Keyboard Shortcuts (Strictly ignores input/textarea/select/contentEditable)
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (phase !== 'arena' && phase !== 'results') return

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const activeEl = document.activeElement as HTMLElement | null
      const isEditable = (el: HTMLElement | null) => {
        if (!el) return false
        const tag = el.tagName
        return (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          el.isContentEditable
        )
      }
      if (isEditable(target) || isEditable(activeEl)) return

      const key = e.key.toLowerCase()

      // Undo works in both Arena & Results (Z or Ctrl/Cmd+Z)
      if (key === 'z' && !e.altKey) {
        if (undoStack.length > 0) {
          e.preventDefault()
          handleUndo()
        }
        return
      }

      // Arena-only duel shortcuts (never hijack Ctrl/Meta/Alt combos)
      if (phase !== 'arena' || e.ctrlKey || e.metaKey || e.altKey) return

      if (e.key === 'ArrowLeft' || key === 'a' || key === '1') {
        e.preventDefault()
        handleUserPick('left')
      } else if (e.key === 'ArrowRight' || key === 'd' || key === '2') {
        e.preventDefault()
        handleUserPick('right')
      } else if (
        (e.key === 'ArrowDown' || key === 't') &&
        session?.mode === 'elo'
      ) {
        e.preventDefault()
        handleUserPick('tie')
      } else if (e.key === ' ' || key === 'r') {
        e.preventDefault()
        handleCoinFlip()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, session?.mode, undoStack.length, handleUndo, handleUserPick, handleCoinFlip])

  // ============================================================================
  // Export Handlers
  // ============================================================================

  const handleExportSvg = () => {
    if (!session || rankedRows.length === 0) return
    const svg = buildPodiumSvgString(
      rankedRows,
      modeDisplayName(session.mode),
      session.history.length,
      session.mode,
      copy,
    )
    downloadBlob(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      'pairwise-choice-podium.svg',
    )
  }

  const handleExportPng = () => {
    if (!session || rankedRows.length === 0) return
    exportPodiumPng2x(
      rankedRows,
      modeDisplayName(session.mode),
      session.history.length,
      session.mode,
      copy,
    )
  }

  const handleDownloadTextExport = () => {
    if (!textExportContent) return
    const ext =
      textExportFormat === 'markdown'
        ? 'md'
        : textExportFormat === 'csv'
          ? 'csv'
          : 'txt'
    const mime =
      textExportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'text/plain;charset=utf-8'
    downloadBlob(
      new Blob([textExportContent], { type: mime }),
      `pairwise-choice-ranking.${ext}`,
    )
  }

  // ============================================================================
  // Derived StatTile Values
  // ============================================================================

  const activeMode = session ? session.mode : selectedMode
  const activeItemCount = session ? session.items.length : parsedInput.unique.length
  const completedDuels = session ? session.history.length : 0

  const statProgressValue = useMemo(() => {
    if (phase === 'setup') return setupEstimate
    if (phase === 'results' && rankedRows[0]) {
      return truncateText(rankedRows[0].label, 18)
    }
    if (session?.mode === 'elo' && session.history.length > 0 && rankedRows[0]) {
      return truncateText(rankedRows[0].label, 18)
    }
    return `${progressInfo.percent}%`
  }, [phase, setupEstimate, rankedRows, session, progressInfo.percent])

  const statProgressSub = useMemo(() => {
    if (phase === 'setup') return copy.statEstSub
    if (phase === 'results' && rankedRows[0]) {
      return `${copy.statLeaderPrefix} · ${rankedRows[0].scoreLabel}`
    }
    if (session?.mode === 'elo' && session.history.length > 0 && rankedRows[0]) {
      return `${copy.statLeaderPrefix} · ${rankedRows[0].scoreLabel}`
    }
    return progressInfo.remainingLabel
  }, [phase, copy, rankedRows, session, progressInfo.remainingLabel])

  // Helper to get per-item card meta during Arena
  const getCardMeta = (itemIndex: number): string => {
    if (!session) return ''
    if (session.mode === 'elo' && session.elo) {
      const s = session.elo.stats[itemIndex]
      return `${Math.round(s.rating)} Elo · ${s.wins}W-${s.losses}L${s.ties > 0 ? `-${s.ties}T` : ''}`
    }
    if (session.mode === 'merge' && session.merge) {
      const w = session.merge.wins[itemIndex] ?? 0
      const l = session.merge.losses[itemIndex] ?? 0
      return `${w}W-${l}L`
    }
    if (session.mode === 'knockout' && session.knockout) {
      const seedPos = session.knockout.seedOrderIndices.indexOf(itemIndex) + 1
      return `${copy.seedPrefix} #${seedPos}`
    }
    return ''
  }

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="flex flex-col gap-4">
      {/* Top StatTiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={copy.statMode}
          value={modeShortName(activeMode)}
          sub={
            activeMode === 'merge'
              ? copy.modeMergeBadge
              : activeMode === 'elo'
                ? copy.modeEloBadge
                : copy.modeKnockoutBadge
          }
        />
        <StatTile
          label={copy.statItems}
          value={activeItemCount}
          sub={copy.statUniqueSub}
        />
        <StatTile
          label={copy.statDuels}
          value={completedDuels}
          sub={
            coinFlipCount > 0
              ? `${coinFlipCount} ${copy.statCoinSub}`
              : phase === 'setup'
                ? copy.statEstSub
                : undefined
          }
        />
        <StatTile
          label={copy.statProgressLeader}
          value={statProgressValue}
          sub={statProgressSub}
        />
      </div>

      {/* ====================================================================
          PHASE 1: SETUP
         ==================================================================== */}
      {phase === 'setup' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr]">
          {/* Option Pool Panel */}
          <ToolPanel
            eyebrow={copy.eyebrowSetup}
            title={copy.titleSetup}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolBadge tone={parsedInput.unique.length >= 2 ? 'accent' : 'danger'}>
                  {parsedInput.unique.length} {copy.statItems}
                </ToolBadge>
                <ToolBadge tone="neutral">{setupEstimate}</ToolBadge>
              </div>
            }
          >
            {/* Presets Row */}
            <div className="mb-3">
              <div className="pt-label mb-1.5">{copy.presetsLabel}</div>
              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleLoadPreset(copy.presetDinnerItems)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.presetDinner}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleLoadPreset(copy.presetWeekendItems)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.presetWeekend}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleLoadPreset(copy.presetFeaturesItems)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.presetFeatures}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleLoadPreset(copy.presetMoviesItems)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.presetMovies}</span>
                </ToolButton>
              </div>
            </div>

            {/* Textarea Field */}
            <ToolField
              label={copy.inputLabel}
              hint={copy.inputHint}
              actions={
                <div className="flex flex-wrap items-center gap-1">
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleDedupe}
                    disabled={parsedInput.duplicateCount === 0}
                  >
                    <Filter className="h-3.5 w-3.5" />
                    <span>{copy.btnDedupe}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleShuffleInput}
                    disabled={parsedInput.unique.length < 2}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>{copy.btnShuffle}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{copy.btnImport}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleClearInput}
                    disabled={!rawInput}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.btnClear}</span>
                  </ToolButton>
                </div>
              }
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                className="hidden"
                onChange={handleImportFile}
              />
              <ToolTextarea
                rows={11}
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value)
                  if (setupNotice) setSetupNotice(null)
                }}
                placeholder={copy.inputPlaceholder}
                className="pt-mono text-sm leading-relaxed"
              />
            </ToolField>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {parsedInput.duplicateCount > 0 && (
                  <span className="text-[var(--pt-warning)]">
                    {parsedInput.duplicateCount} {copy.dupesNotice}
                  </span>
                )}
                {setupNotice && (
                  <span className="text-[var(--pt-success)]">{setupNotice}</span>
                )}
              </div>
              {parsedInput.unique.length < 2 && (
                <span className="text-[var(--pt-danger)]">{copy.needTwoHint}</span>
              )}
            </div>
          </ToolPanel>

          {/* Algorithm Selection Panel */}
          <ToolPanel eyebrow={copy.eyebrowAlgo} title={copy.titleAlgo}>
            <div className="flex flex-col gap-2.5">
              {(
                [
                  {
                    id: 'merge' as const,
                    title: copy.modeMerge,
                    badge: copy.modeMergeBadge,
                    desc: copy.modeMergeDesc,
                    icon: GitMerge,
                  },
                  {
                    id: 'elo' as const,
                    title: copy.modeElo,
                    badge: copy.modeEloBadge,
                    desc: copy.modeEloDesc,
                    icon: Swords,
                  },
                  {
                    id: 'knockout' as const,
                    title: copy.modeKnockout,
                    badge: copy.modeKnockoutBadge,
                    desc: copy.modeKnockoutDesc,
                    icon: Trophy,
                  },
                ] as const
              ).map((algo) => {
                const Icon = algo.icon
                const active = selectedMode === algo.id
                return (
                  <button
                    key={algo.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMode(algo.id)}
                    className={cn(
                      'w-full cursor-pointer border p-3.5 text-left transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-border)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-card)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            active ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]',
                          )}
                        />
                        <span className="pt-display text-sm font-bold text-[var(--pt-ink)]">
                          {algo.title}
                        </span>
                      </div>
                      <ToolBadge tone={active ? 'accent' : 'neutral'}>
                        {algo.badge}
                      </ToolBadge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                      {algo.desc}
                    </p>
                  </button>
                )
              })}
            </div>

            {/* Algorithm-Specific Options */}
            <div className="mt-4 flex flex-col gap-3 border-t border-[var(--pt-border-subtle)] pt-3.5">
              {selectedMode === 'elo' ? (
                <>
                  <ToolToggle
                    checked={eloEndless}
                    onChange={setEloEndless}
                    label={copy.eloEndlessLabel}
                  />
                  {!eloEndless && (
                    <ToolField label={copy.eloTargetLabel} hint={copy.eloTargetHint}>
                      <div className="flex items-center gap-2">
                        <ToolInput
                          type="number"
                          min={2}
                          max={500}
                          value={eloTargetInput}
                          onChange={(e) => {
                            const v = Number.parseInt(e.target.value, 10)
                            if (!Number.isNaN(v)) setEloTargetInput(Math.max(1, Math.min(500, v)))
                          }}
                          className="pt-mono w-24 text-sm"
                        />
                        <div className="flex flex-wrap gap-1">
                          {[1, 2, 3].map((mult) => {
                            const val = Math.max(4, parsedInput.unique.length * mult)
                            return (
                              <ToolButton
                                key={mult}
                                variant={eloTargetInput === val ? 'secondary' : 'ghost'}
                                size="sm"
                                onClick={() => setEloTargetInput(val)}
                              >
                                {mult}×n ({val})
                              </ToolButton>
                            )
                          })}
                        </div>
                      </div>
                    </ToolField>
                  )}
                </>
              ) : selectedMode === 'merge' ? (
                <ToolToggle
                  checked={shuffleOnStart}
                  onChange={setShuffleOnStart}
                  label={copy.shuffleStartLabel}
                />
              ) : null}

              <ToolButton
                variant="primary"
                className="mt-1 w-full py-2.5 text-sm font-bold"
                disabled={parsedInput.unique.length < 2}
                onClick={handleStart}
              >
                <Play className="h-4 w-4" />
                <span>{copy.btnStart}</span>
              </ToolButton>
            </div>
          </ToolPanel>
        </div>
      )}

      {/* ====================================================================
          PHASE 2: TACTILE 1v1 DUEL ARENA
         ==================================================================== */}
      {phase === 'arena' && session && currentMatchup && (
        <div className="flex flex-col gap-4">
          <ToolPanel
            eyebrow={copy.eyebrowArena}
            title={copy.titleArena}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>{copy.btnUndo}</span>
                </ToolButton>
                {session.mode === 'elo' && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={session.history.length === 0}
                    onClick={() => {
                      clearTimers()
                      setIsCoinFlipping(false)
                      setCoinPreviewSide(null)
                      setLastFlashSide(null)
                      setPhase('results')
                    }}
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>{copy.btnViewResults}</span>
                  </ToolButton>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearTimers()
                    setIsCoinFlipping(false)
                    setCoinPreviewSide(null)
                    setPhase('setup')
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.btnEditList}</span>
                </ToolButton>
              </div>
            }
          >
            {/* Progress & Round Header */}
            <div className="mb-4 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <ToolBadge tone="accent2">{currentMatchup.roundLabel}</ToolBadge>
                  <span className="pt-mono text-[var(--pt-ink-muted)]">
                    {currentMatchup.subLabel}
                  </span>
                </div>
                <span className="pt-mono font-semibold text-[var(--pt-ink-soft)]">
                  {progressInfo.remainingLabel}
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <div
                  className="h-full bg-[var(--pt-accent)] transition-all duration-300"
                  style={{ width: `${progressInfo.percent}%` }}
                />
              </div>
            </div>

            {/* Tactile 1v1 Choice Cards */}
            <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-4">
              {/* LEFT CHOICE CARD */}
              <button
                type="button"
                disabled={isCoinFlipping}
                onClick={() => handleUserPick('left')}
                className={cn(
                  'group relative flex min-h-[176px] cursor-pointer flex-col justify-between border-2 p-5 text-left transition-all duration-150 active:scale-[0.985] disabled:cursor-wait',
                  coinPreviewSide === 'left' || lastFlashSide === 'left'
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] shadow-md'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:-translate-y-0.5 hover:border-[var(--pt-accent)] hover:bg-[var(--pt-accent-soft)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-mono inline-flex items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 text-xs font-bold text-[var(--pt-ink-soft)]">
                    <ArrowLeft className="h-3 w-3" />
                    <span>A / 1</span>
                  </span>
                  <span className="pt-mono text-xs font-medium text-[var(--pt-ink-muted)]">
                    {getCardMeta(currentMatchup.leftIndex)}
                  </span>
                </div>

                <div className="my-5 text-center">
                  <div className="pt-display break-words text-xl font-bold leading-snug text-[var(--pt-ink)] sm:text-2xl">
                    {session.items[currentMatchup.leftIndex]}
                  </div>
                </div>

                <div className="flex items-center justify-center">
                  <span className="pt-mono text-xs font-semibold uppercase tracking-wider text-[var(--pt-ink-muted)] transition-colors group-hover:text-[var(--pt-accent)]">
                    {copy.keyPickLeft}
                  </span>
                </div>
              </button>

              {/* CENTER VS MEDALLION */}
              <div className="flex flex-row items-center justify-center gap-2 md:flex-col">
                <div
                  className={cn(
                    'pt-mono flex h-12 w-12 items-center justify-center border-2 text-sm font-black tracking-widest transition-transform duration-150',
                    isCoinFlipping
                      ? 'scale-110 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-dark)] text-[var(--pt-surface-dark-ink)]',
                  )}
                  style={{ borderRadius: '9999px' }}
                >
                  {isCoinFlipping ? (
                    <Coins className="h-5 w-5 animate-spin" />
                  ) : (
                    copy.vsLabel
                  )}
                </div>
              </div>

              {/* RIGHT CHOICE CARD */}
              <button
                type="button"
                disabled={isCoinFlipping}
                onClick={() => handleUserPick('right')}
                className={cn(
                  'group relative flex min-h-[176px] cursor-pointer flex-col justify-between border-2 p-5 text-left transition-all duration-150 active:scale-[0.985] disabled:cursor-wait',
                  coinPreviewSide === 'right' || lastFlashSide === 'right'
                    ? 'border-[var(--pt-accent-2)] bg-[var(--pt-surface-alt)] shadow-md'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:-translate-y-0.5 hover:border-[var(--pt-accent)] hover:bg-[var(--pt-accent-soft)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-mono text-xs font-medium text-[var(--pt-ink-muted)]">
                    {getCardMeta(currentMatchup.rightIndex)}
                  </span>
                  <span className="pt-mono inline-flex items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 text-xs font-bold text-[var(--pt-ink-soft)]">
                    <span>D / 2</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>

                <div className="my-5 text-center">
                  <div className="pt-display break-words text-xl font-bold leading-snug text-[var(--pt-ink)] sm:text-2xl">
                    {session.items[currentMatchup.rightIndex]}
                  </div>
                </div>

                <div className="flex items-center justify-center">
                  <span className="pt-mono text-xs font-semibold uppercase tracking-wider text-[var(--pt-ink-muted)] transition-colors group-hover:text-[var(--pt-accent)]">
                    {copy.keyPickRight}
                  </span>
                </div>
              </button>
            </div>

            {/* Secondary Duel Actions + Shortcut Legend */}
            <div className="mt-4 flex flex-col items-center gap-2.5 border-t border-[var(--pt-border-subtle)] pt-3.5">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {session.mode === 'elo' && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={isCoinFlipping}
                    onClick={() => handleUserPick('tie')}
                  >
                    <Equal className="h-3.5 w-3.5" />
                    <span>{copy.btnTie}</span>
                    <span className="pt-mono opacity-75">[↓/T]</span>
                  </ToolButton>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={isCoinFlipping}
                  onClick={handleCoinFlip}
                >
                  <Coins className={cn('h-3.5 w-3.5', isCoinFlipping && 'animate-spin')} />
                  <span>{isCoinFlipping ? copy.btnCoinFlipping : copy.btnCoinFlip}</span>
                  <span className="pt-mono opacity-75">[Space/R]</span>
                </ToolButton>
              </div>
              <div className="pt-mono text-center text-xs text-[var(--pt-ink-muted)]">
                {session.mode === 'elo' ? copy.keyLegendElo : copy.keyLegend}
              </div>
            </div>
          </ToolPanel>

          {/* Arena Secondary Info Split */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Live Elo Leaderboard OR Knockout Bracket Progress */}
            {session.mode === 'elo' && (
              <ToolPanel
                eyebrow={copy.eyebrowLiveBoard}
                title={copy.titleLiveBoard}
              >
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--pt-border-subtle)] text-left text-[var(--pt-ink-muted)]">
                        <th className="py-1.5 pr-2 pt-mono">#</th>
                        <th className="py-1.5 pr-2">{copy.colItem}</th>
                        <th className="py-1.5 pr-2 text-right pt-mono">Elo</th>
                        <th className="py-1.5 text-right pt-mono">{copy.colRecord}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankedRows.map((row) => {
                        const isBattling =
                          row.itemIndex === currentMatchup.leftIndex ||
                          row.itemIndex === currentMatchup.rightIndex
                        return (
                          <tr
                            key={row.itemIndex}
                            className={cn(
                              'border-b border-[var(--pt-border-subtle)]/60',
                              isBattling && 'bg-[var(--pt-accent-soft)]',
                            )}
                          >
                            <td className="py-1.5 pr-2 pt-mono font-bold text-[var(--pt-ink-muted)]">
                              #{row.rank}
                            </td>
                            <td className="py-1.5 pr-2 font-medium text-[var(--pt-ink)]">
                              {row.label}
                            </td>
                            <td className="py-1.5 pr-2 text-right pt-mono font-bold text-[var(--pt-ink)]">
                              {row.scoreNumeric}
                            </td>
                            <td className="py-1.5 text-right pt-mono text-[var(--pt-ink-muted)]">
                              {row.wins}-{row.losses}-{row.ties}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </ToolPanel>
            )}

            {session.mode === 'knockout' && session.knockout && (
              <ToolPanel
                eyebrow={copy.eyebrowBracket}
                title={copy.titleBracket}
              >
                <div className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-1">
                  {session.knockout.rounds.map((round, rIdx) => (
                    <div key={rIdx} className="flex flex-col gap-1.5">
                      <div className="pt-label">
                        {getKnockoutRoundLabel(
                          rIdx,
                          session.knockout!.totalRounds,
                          copy,
                          activeLocale,
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {round.map((m) => {
                          const isCurrent =
                            !m.isBye &&
                            m.winner === null &&
                            m.left === currentMatchup.leftIndex &&
                            m.right === currentMatchup.rightIndex
                          return (
                            <div
                              key={m.id}
                              className={cn(
                                'border px-2.5 py-1.5 text-xs',
                                isCurrent
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)]',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-input)' }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    'truncate',
                                    m.winner !== null && m.winner === m.left
                                      ? 'font-bold text-[var(--pt-ink)]'
                                      : m.winner !== null
                                        ? 'text-[var(--pt-ink-muted)] line-through'
                                        : 'text-[var(--pt-ink-soft)]',
                                  )}
                                >
                                  {m.left !== null ? session.items[m.left] : copy.tbdLabel}
                                </span>
                                {m.isBye && <ToolBadge tone="neutral">{copy.byeLabel}</ToolBadge>}
                              </div>
                              {!m.isBye && (
                                <div
                                  className={cn(
                                    'mt-0.5 truncate',
                                    m.winner !== null && m.winner === m.right
                                      ? 'font-bold text-[var(--pt-ink)]'
                                      : m.winner !== null
                                        ? 'text-[var(--pt-ink-muted)] line-through'
                                        : 'text-[var(--pt-ink-soft)]',
                                  )}
                                >
                                  {m.right !== null ? session.items[m.right] : copy.tbdLabel}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </ToolPanel>
            )}

            {/* Matchup History Log */}
            <ToolPanel
              eyebrow={copy.eyebrowHistory}
              title={copy.titleHistory}
              className={session.mode === 'merge' ? 'lg:col-span-2' : undefined}
            >
              <MatchupHistoryList
                history={session.history}
                items={session.items}
                copy={copy}
              />
            </ToolPanel>
          </div>
        </div>
      )}

      {/* ====================================================================
          PHASE 3: RESULTS PODIUM, ANALYTICS & EXPORT
         ==================================================================== */}
      {phase === 'results' && session && (
        <div className="flex flex-col gap-4">
          {/* Podium Panel */}
          <ToolPanel
            eyebrow={copy.eyebrowResults}
            title={copy.titleResults}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                {session.mode === 'elo' && (
                  <>
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => handleContinueElo('plus5')}
                    >
                      <Swords className="h-3.5 w-3.5" />
                      <span>{copy.btnContinueFive}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleContinueElo('endless')}
                    >
                      <span>{copy.btnContinueEndless}</span>
                    </ToolButton>
                  </>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>{copy.btnUndo}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => launchSession(session.items, session.mode, shuffleOnStart)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.btnRematch}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setPhase('setup')}
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                  <span>{copy.btnNewList}</span>
                </ToolButton>
              </div>
            }
          >
            {session.mode === 'elo' && (
              <div
                className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-soft)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <span>{copy.eloTargetReached}</span>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleContinueElo('resume')}
                >
                  <span>{copy.btnBackArena}</span>
                </ToolButton>
              </div>
            )}

            {/* Top-3 Visual Podium */}
            <div className="grid grid-cols-1 items-end gap-3 pt-2 md:grid-cols-3">
              {/* 2nd Place (Left on md+) */}
              {rankedRows[1] && (
                <div
                  className="order-2 flex flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4 md:order-1 md:min-h-[168px]"
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <ToolBadge tone="neutral">#2</ToolBadge>
                    <Award className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                  </div>
                  <div className="my-3">
                    <div className="pt-display break-words text-lg font-bold text-[var(--pt-ink)]">
                      {rankedRows[1].label}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                    <span>{rankedRows[1].scoreLabel}</span>
                    <span>{rankedRows[1].winRate}% WIN</span>
                  </div>
                </div>
              )}

              {/* 1st Place Champion (Center on md+) */}
              {rankedRows[0] && (
                <div
                  className="order-1 flex flex-col justify-between border-2 border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] p-5 md:order-2 md:min-h-[208px]"
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <ToolBadge tone="accent">#1 · {copy.scoreChampion}</ToolBadge>
                    <Crown className="h-5 w-5 text-[var(--pt-accent)]" />
                  </div>
                  <div className="my-4">
                    <div className="pt-display break-words text-2xl font-bold leading-snug text-[var(--pt-ink)]">
                      {rankedRows[0].label}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-mono text-xs font-semibold text-[var(--pt-ink-soft)]">
                    <span>{rankedRows[0].scoreLabel}</span>
                    <span>
                      {session.mode === 'elo'
                        ? `${rankedRows[0].wins}-${rankedRows[0].losses}-${rankedRows[0].ties}`
                        : `${rankedRows[0].wins}W-${rankedRows[0].losses}L`}{' '}
                      · {rankedRows[0].winRate}%
                    </span>
                  </div>
                </div>
              )}

              {/* 3rd Place (Right on md+) */}
              {rankedRows[2] ? (
                <div
                  className="order-3 flex flex-col justify-between border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-4 md:min-h-[144px]"
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <ToolBadge tone="neutral">#3</ToolBadge>
                    <Award className="h-4 w-4 text-[var(--pt-warning)]" />
                  </div>
                  <div className="my-3">
                    <div className="pt-display break-words text-base font-bold text-[var(--pt-ink)]">
                      {rankedRows[2].label}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                    <span>{rankedRows[2].scoreLabel}</span>
                    <span>{rankedRows[2].winRate}% WIN</span>
                  </div>
                </div>
              ) : (
                <div className="order-3 hidden md:block" />
              )}
            </div>
          </ToolPanel>

          {/* Full Leaderboard & Export Split */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
            {/* Full Ranked Leaderboard Table */}
            <ToolPanel
              eyebrow={copy.eyebrowLeaderboard}
              title={copy.titleLeaderboard}
            >
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] text-left text-[var(--pt-ink-muted)]">
                      <th className="py-2 pr-3 pt-mono">{copy.colRank}</th>
                      <th className="py-2 pr-3">{copy.colItem}</th>
                      <th className="py-2 pr-3 pt-mono">{copy.colScore}</th>
                      <th className="py-2 pr-3 pt-mono">{copy.colRecord}</th>
                      <th className="py-2 pt-mono">{copy.colWinRate}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedRows.map((row) => (
                      <tr
                        key={row.itemIndex}
                        className="border-b border-[var(--pt-border-subtle)]/70"
                      >
                        <td className="py-2.5 pr-3 pt-mono font-bold">
                          <span
                            className={cn(
                              row.rank === 1
                                ? 'text-[var(--pt-accent)]'
                                : 'text-[var(--pt-ink-muted)]',
                            )}
                          >
                            #{row.rank}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-[var(--pt-ink)]">
                          {row.label}
                        </td>
                        <td className="py-2.5 pr-3 pt-mono text-[var(--pt-ink-soft)] whitespace-nowrap">
                          {row.scoreLabel}
                        </td>
                        <td className="py-2.5 pr-3 pt-mono text-[var(--pt-ink-muted)] whitespace-nowrap">
                          {session.mode === 'elo'
                            ? `${row.wins}-${row.losses}-${row.ties}`
                            : `${row.wins}-${row.losses}`}
                        </td>
                        <td className="py-2.5 min-w-[116px]">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-2 flex-1 overflow-hidden bg-[var(--pt-surface-alt)]"
                              style={{ borderRadius: 'var(--pt-radius-pill)' }}
                            >
                              <div
                                className="h-full bg-[var(--pt-accent)]"
                                style={{ width: `${row.winRate}%` }}
                              />
                            </div>
                            <span className="pt-mono w-8 text-right font-semibold text-[var(--pt-ink)]">
                              {row.winRate}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ToolPanel>

            {/* Export Studio Panel */}
            <ToolPanel eyebrow={copy.eyebrowExport} title={copy.titleExport}>
              {/* Visual Card Exports */}
              <div className="mb-4 flex flex-wrap gap-2">
                <ToolButton variant="primary" size="sm" onClick={handleExportSvg}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.btnExportSvg}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleExportPng}>
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{copy.btnExportPng}</span>
                </ToolButton>
              </div>

              {/* Text Export Tabs */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'markdown' as const, label: copy.formatMarkdown },
                      { id: 'plain' as const, label: copy.formatPlain },
                      { id: 'csv' as const, label: copy.formatCsv },
                    ] as const
                  ).map((tab) => (
                    <ToolButton
                      key={tab.id}
                      variant={textExportFormat === tab.id ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setTextExportFormat(tab.id)}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </ToolButton>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <CopyButton value={textExportContent} />
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleDownloadTextExport}
                    disabled={!textExportContent}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.btnDownloadText}</span>
                  </ToolButton>
                </div>
              </div>

              <CodeOutput
                value={textExportContent}
                copyable={false}
                className="max-h-64 overflow-y-auto"
              />
            </ToolPanel>
          </div>

          {/* Matchup History Log */}
          <ToolPanel eyebrow={copy.eyebrowHistory} title={copy.titleHistory}>
            <MatchupHistoryList
              history={session.history}
              items={session.items}
              copy={copy}
            />
          </ToolPanel>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Subcomponent: Matchup History Audit Log
// ============================================================================

function MatchupHistoryList({
  history,
  items,
  copy,
}: {
  history: MatchHistoryEntry[]
  items: string[]
  copy: ToolCopy
}) {
  if (history.length === 0) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-[var(--pt-ink-muted)]">
        <History className="h-4 w-4" />
        <span>{copy.noHistory}</span>
      </div>
    )
  }

  const reversed = [...history].reverse()

  return (
    <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1">
      {reversed.map((h) => {
        const leftName = items[h.leftIndex]
        const rightName = items[h.rightIndex]
        return (
          <div
            key={h.id}
            className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-mono font-bold text-[var(--pt-ink-muted)]">
                #{h.id}
              </span>
              <span
                className={cn(
                  h.outcome === 'left'
                    ? 'font-bold text-[var(--pt-ink)]'
                    : h.outcome === 'right'
                      ? 'text-[var(--pt-ink-muted)]'
                      : 'font-medium text-[var(--pt-ink-soft)]',
                )}
              >
                {leftName}
              </span>
              <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                {copy.vsLabel}
              </span>
              <span
                className={cn(
                  h.outcome === 'right'
                    ? 'font-bold text-[var(--pt-ink)]'
                    : h.outcome === 'left'
                      ? 'text-[var(--pt-ink-muted)]'
                      : 'font-medium text-[var(--pt-ink-soft)]',
                )}
              >
                {rightName}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {h.outcome === 'tie' && (
                <ToolBadge tone="neutral">{copy.tieBadge}</ToolBadge>
              )}
              {h.decidedBy === 'coin' && (
                <ToolBadge tone="accent2">
                  <Coins className="h-3 w-3" />
                  <span>{copy.coinBadge}</span>
                </ToolBadge>
              )}
              {h.mode === 'elo' &&
                h.eloDeltaLeft !== undefined &&
                h.eloDeltaRight !== undefined && (
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {h.eloDeltaLeft >= 0 ? `+${h.eloDeltaLeft}` : h.eloDeltaLeft} /{' '}
                    {h.eloDeltaRight >= 0 ? `+${h.eloDeltaRight}` : h.eloDeltaRight}
                  </span>
                )}
              {h.roundLabel && (
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {h.roundLabel}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
