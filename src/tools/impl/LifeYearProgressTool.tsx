import {
  Calendar,
  Clock,
  Compass,
  Download,
  FileCode2,
  Flag,
  Hourglass,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pad2, safeLoadStorage, safeSaveStorage } from '#/tools/time/timeFormat'

// ============================================================================
// Types & Constants
// ============================================================================

type WeekStart = 'mon' | 'sun'
type TextBarStyle = 'shade' | 'block' | 'dot'
type PosterKind = 'year' | 'life'
type PosterRatio = '16:9' | '3:4'
type PosterThemeId = 'obsidian' | 'paper' | 'blueprint' | 'eink'
type ChapterId = 'early' | 'school' | 'university' | 'career' | 'golden'
type PresetMilestoneKey = 'graduation' | 'firstJob' | 'dreamGoal'

interface LifeMilestone {
  id: string
  title: string
  date: string
  color: string
  presetKey?: PresetMilestoneKey
}

interface PersistedState {
  birthDate: string
  lifespan: number
  showChapters: boolean
  weekStart: WeekStart
  barStyle: TextBarStyle
  milestones: LifeMilestone[]
}

interface MeterMetric {
  id: 'year' | 'quarter' | 'month' | 'week' | 'day'
  periodLabel: string
  ratio: number
  elapsedMs: number
  remainingMs: number
  totalMs: number
}

interface CalendarSnapshot {
  isLive: boolean
  year: number
  quarter: number
  monthIndex: number // 0..11
  dayOfMonth: number // 1..31
  dayOfYear: number // 1..366
  totalDaysInYear: number // 365 | 366
  isLeap: boolean
  weekdayMon0: number // 0=Mon..6=Sun
  hour: number
  minute: number
  second: number
  todayYmd: string
  clockStr: string
  meters: {
    year: MeterMetric
    quarter: MeterMetric
    month: MeterMetric
    week: MeterMetric
    day: MeterMetric
  }
}

interface YearDayCell {
  index: number // 0..364/365
  dayOfYear: number // 1..365/366
  ymd: string
  monthIndex: number
  dayOfMonth: number
  weekdayMon0: number // 0=Mon..6=Sun
  isWeekend: boolean
  col: number // 0..52
  row: number // 0..6
  status: 'past' | 'today' | 'future'
  yearPct: number
}

interface ResolvedMilestone {
  milestone: LifeMilestone
  displayTitle: string
  utcMs: number
  ageYears: number
  weekInYear: number // 0..51
  globalWeek: number // 0..totalWeeks-1 (may be outside range)
  inGrid: boolean
  diffDays: number // positive = upcoming, negative = elapsed, 0 = today
}

interface HoveredWeekInfo {
  age: number
  weekInYear: number // 0..51
  globalWeek: number // 1-indexed
  startYmd: string
  endYmd: string
  chapter: ChapterId
  status: 'lived' | 'current' | 'future'
  milestones: ResolvedMilestone[]
}

interface PosterPalette {
  bg: string
  bgAlt: string
  panel: string
  gridLine: string
  ink: string
  inkMuted: string
  accent: string
  accentSoft: string
  cellPast: string
  cellFuture: string
  cellWeekendPast: string
  cellWeekendFuture: string
  border: string
  chapters: Record<ChapterId, string>
}

const DAY_MS = 86_400_000
const STORAGE_KEY = 'panetool:life-year-progress:v1'
const DEFAULT_BIRTH_DATE = '1996-06-15'
const DEFAULT_LIFESPAN = 90

const MILESTONE_COLORS = [
  '#e05a3a',
  '#2d7ff9',
  '#1f9d63',
  '#d98a1c',
  '#8b5cf6',
] as const

const DEFAULT_MILESTONES: LifeMilestone[] = [
  {
    id: 'preset-grad',
    title: 'University Graduation',
    date: '2018-06-20',
    color: '#2d7ff9',
    presetKey: 'graduation',
  },
  {
    id: 'preset-job',
    title: 'First Career Chapter',
    date: '2020-09-01',
    color: '#1f9d63',
    presetKey: 'firstJob',
  },
  {
    id: 'preset-dream',
    title: 'Next Decade Horizon',
    date: '2030-01-01',
    color: '#d98a1c',
    presetKey: 'dreamGoal',
  },
]

const CHAPTER_DEFS: ReadonlyArray<{
  id: ChapterId
  startAge: number
  endAge: number
  lightColor: string
  darkColor: string
}> = [
  { id: 'early', startAge: 0, endAge: 6, lightColor: '#d97706', darkColor: '#f59e0b' },
  { id: 'school', startAge: 6, endAge: 18, lightColor: '#0284c7', darkColor: '#38bdf8' },
  { id: 'university', startAge: 18, endAge: 22, lightColor: '#7c3aed', darkColor: '#a78bfa' },
  { id: 'career', startAge: 22, endAge: 65, lightColor: '#0f766e', darkColor: '#2dd4bf' },
  { id: 'golden', startAge: 65, endAge: 120, lightColor: '#be123c', darkColor: '#fb7185' },
]

const POSTER_PALETTES: Record<PosterThemeId, PosterPalette> = {
  obsidian: {
    bg: '#0c0f14',
    bgAlt: '#131820',
    panel: '#161c26',
    gridLine: 'rgba(255, 255, 255, 0.06)',
    ink: '#f3efe6',
    inkMuted: '#8d96a6',
    accent: '#e05a3a',
    accentSoft: 'rgba(224, 90, 58, 0.24)',
    cellPast: '#e05a3a',
    cellFuture: '#222a36',
    cellWeekendPast: '#f08a6c',
    cellWeekendFuture: '#2c3545',
    border: '#2c3545',
    chapters: {
      early: '#f59e0b',
      school: '#38bdf8',
      university: '#a78bfa',
      career: '#2dd4bf',
      golden: '#fb7185',
    },
  },
  paper: {
    bg: '#f4ede0',
    bgAlt: '#ece2cf',
    panel: '#faf5ea',
    gridLine: 'rgba(30, 33, 36, 0.07)',
    ink: '#1e2124',
    inkMuted: '#6a6255',
    accent: '#a83a26',
    accentSoft: 'rgba(168, 58, 38, 0.16)',
    cellPast: '#1f354d',
    cellFuture: '#dcd1bc',
    cellWeekendPast: '#a83a26',
    cellWeekendFuture: '#cfc1a7',
    border: '#b8aa92',
    chapters: {
      early: '#c97a16',
      school: '#23689b',
      university: '#6c4ab6',
      career: '#246b5c',
      golden: '#a83a26',
    },
  },
  blueprint: {
    bg: '#0d2038',
    bgAlt: '#122a48',
    panel: '#102642',
    gridLine: 'rgba(148, 206, 255, 0.11)',
    ink: '#eaf5ff',
    inkMuted: '#8bb4d9',
    accent: '#5cd2ff',
    accentSoft: 'rgba(92, 210, 255, 0.2)',
    cellPast: '#5cd2ff',
    cellFuture: '#1a385d',
    cellWeekendPast: '#ffd166',
    cellWeekendFuture: '#224570',
    border: '#2d5a8a',
    chapters: {
      early: '#ffd166',
      school: '#5cd2ff',
      university: '#c084fc',
      career: '#4ade80',
      golden: '#fb923c',
    },
  },
  eink: {
    bg: '#f7f7f5',
    bgAlt: '#eeeeea',
    panel: '#ffffff',
    gridLine: 'rgba(17, 17, 17, 0.08)',
    ink: '#111111',
    inkMuted: '#595959',
    accent: '#111111',
    accentSoft: 'rgba(17, 17, 17, 0.12)',
    cellPast: '#171717',
    cellFuture: '#dcdcd8',
    cellWeekendPast: '#4a4a4a',
    cellWeekendFuture: '#c8c8c2',
    border: '#171717',
    chapters: {
      early: '#525252',
      school: '#3a3a3a',
      university: '#262626',
      career: '#141414',
      golden: '#6b6b6b',
    },
  },
}

// ============================================================================
// Trilingual Copy
// ============================================================================

interface ToolCopy {
  // Panel 1: Live Calendar
  calendarEyebrow: string
  calendarTitle: string
  liveBadge: string
  syncingBadge: string
  weekStartLabel: string
  weekMon: string
  weekSun: string
  barStyleLabel: string
  barShade: string
  barBlock: string
  barDot: string
  copyAllBars: string
  meterYear: string
  meterQuarter: string
  meterMonth: string
  meterWeek: string
  meterToday: string
  elapsedLabel: string
  remainingLabel: string
  monthNames: readonly string[]
  monthShort: readonly string[]
  weekdayShortMon: readonly string[]
  weekdayShortSun: readonly string[]
  // Panel 2: Year Dot Matrix
  matrixEyebrow: string
  matrixTitle: string
  dayOfYearBadge: string
  daysLeftBadge: string
  weekendsLeftBadge: string
  leapYearBadge: string
  legendPast: string
  legendToday: string
  legendFuture: string
  legendWeekend: string
  matrixHoverHint: string
  statusPast: string
  statusToday: string
  statusFuture: string
  // Panel 3: Memento Mori
  lifeEyebrow: string
  lifeTitle: string
  birthDateLabel: string
  lifespanLabel: string
  lifespanYearsUnit: string
  chaptersToggle: string
  resetDefaults: string
  statWeeksLived: string
  statWeeksRemaining: string
  statLifeProgress: string
  statDaysLived: string
  statNextMilestone: string
  ofTotalWeeks: string
  nextDecadeSub: string
  dayNthLabel: string
  inDaysShort: string
  daysAgoShort: string
  todayShort: string
  chapters: Record<ChapterId, { name: string; range: string }>
  weekInspectorHint: string
  ageLabel: string
  weekOfYearLabel: string
  globalWeekLabel: string
  dateRangeLabel: string
  chapterLabel: string
  statusLived: string
  statusCurrentWeek: string
  statusFutureWeek: string
  clickWeekToAdd: string
  useWeekDate: string
  // Milestones
  milestonesTitle: string
  milestoneNamePlaceholder: string
  milestoneDateLabel: string
  addMilestone: string
  noMilestones: string
  presetMilestones: Record<PresetMilestoneKey, string>
  // Panel 4: Poster Exporter
  posterEyebrow: string
  posterTitle: string
  posterKindLabel: string
  posterYearCard: string
  posterLifeCard: string
  posterRatioLabel: string
  ratio169: string
  ratio34: string
  posterStyleLabel: string
  styles: Record<PosterThemeId, string>
  posterMottoLabel: string
  defaultMotto: string
  exportPng: string
  exportSvg: string
  previewLabel: string
  posterWeeksSubtitle: string
  posterYearSubtitle: string
  // Duration units
  unitD: string
  unitH: string
  unitM: string
  unitS: string
  decadeAxis: string
  weekAxis: string
}

const COPY: Record<LocaleId, ToolCopy> = {
  en: {
    calendarEyebrow: 'LIVE TIME TELEMETRY',
    calendarTitle: 'Calendar Progress Meters',
    liveBadge: 'LIVE · 1S',
    syncingBadge: 'SYNCING',
    weekStartLabel: 'Week Start',
    weekMon: 'Mon – Sun (ISO)',
    weekSun: 'Sun – Sat',
    barStyleLabel: 'Text Bar',
    barShade: '▓░ Shade',
    barBlock: '█░ Solid',
    barDot: '●○ Dots',
    copyAllBars: 'Copy All Bars',
    meterYear: 'Current Year',
    meterQuarter: 'Current Quarter',
    meterMonth: 'Current Month',
    meterWeek: 'Current Week',
    meterToday: 'Today (24h)',
    elapsedLabel: 'Elapsed',
    remainingLabel: 'Remaining',
    monthNames: [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ],
    monthShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekdayShortMon: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    weekdayShortSun: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    matrixEyebrow: 'ANNUAL DOT MATRIX',
    matrixTitle: '365 / 366-Day Year Grid',
    dayOfYearBadge: 'Day',
    daysLeftBadge: 'days left',
    weekendsLeftBadge: 'weekends left',
    leapYearBadge: 'Leap Year',
    legendPast: 'Elapsed',
    legendToday: 'Today',
    legendFuture: 'Remaining',
    legendWeekend: 'Weekend',
    matrixHoverHint: 'Hover any day tile to inspect its date, weekday, and exact year percentage.',
    statusPast: 'Elapsed',
    statusToday: 'Today',
    statusFuture: 'Remaining',
    lifeEyebrow: 'MEMENTO MORI',
    lifeTitle: 'Life in Weeks Grid',
    birthDateLabel: 'Date of Birth',
    lifespanLabel: 'Target Lifespan',
    lifespanYearsUnit: 'yrs',
    chaptersToggle: 'Life Chapters Color Coding',
    resetDefaults: 'Reset',
    statWeeksLived: 'Weeks Lived',
    statWeeksRemaining: 'Weeks Remaining',
    statLifeProgress: 'Life Progress',
    statDaysLived: 'Days Lived',
    statNextMilestone: 'Next Round-Day',
    ofTotalWeeks: 'of {n} weeks',
    nextDecadeSub: 'Next decade: Age {age} ({date})',
    dayNthLabel: '{n}th Day',
    inDaysShort: 'in {n}d',
    daysAgoShort: '{n}d ago',
    todayShort: 'Today',
    chapters: {
      early: { name: 'Early Years', range: '0–6' },
      school: { name: 'School', range: '6–18' },
      university: { name: 'University', range: '18–22' },
      career: { name: 'Career', range: '22–65' },
      golden: { name: 'Golden Years', range: '65+' },
    },
    weekInspectorHint: 'Hover any week square to inspect Age, Week #, and Date Range. Click a week to pin it for milestones.',
    ageLabel: 'Age',
    weekOfYearLabel: 'Wk',
    globalWeekLabel: 'Week #',
    dateRangeLabel: 'Range',
    chapterLabel: 'Chapter',
    statusLived: 'Lived',
    statusCurrentWeek: 'This Week',
    statusFutureWeek: 'Ahead',
    clickWeekToAdd: 'Click any week on the grid to copy its start date into the milestone form.',
    useWeekDate: 'Add Milestone Here',
    milestonesTitle: 'Personal Milestones',
    milestoneNamePlaceholder: 'e.g. Graduation, First Home, Sabbatical…',
    milestoneDateLabel: 'Milestone Date',
    addMilestone: 'Add Milestone',
    noMilestones: 'No milestones yet. Add a past memory or future goal above.',
    presetMilestones: {
      graduation: 'University Graduation',
      firstJob: 'First Career Chapter',
      dreamGoal: 'Next Decade Horizon',
    },
    posterEyebrow: 'WALLPAPER & PRINT STUDIO',
    posterTitle: 'HD Poster & Wallpaper Exporter',
    posterKindLabel: 'Poster Content',
    posterYearCard: 'Year Progress Card',
    posterLifeCard: 'Life in Weeks (Memento Mori)',
    posterRatioLabel: 'Resolution & Aspect',
    ratio169: '16:9 Desktop (1920×1080)',
    ratio34: '3:4 Mobile / Poster (1080×1440)',
    posterStyleLabel: 'Visual Style',
    styles: {
      obsidian: 'Obsidian Dark',
      paper: 'Warm Paper Light',
      blueprint: 'Blueprint Indigo',
      eink: 'Monochrome E-Ink',
    },
    posterMottoLabel: 'Poster Motto / Footer',
    defaultMotto: 'TEMPUS FUGIT · MAKE EVERY WEEK COUNT',
    exportPng: 'Download PNG',
    exportSvg: 'Download SVG',
    previewLabel: 'Live HD Preview',
    posterWeeksSubtitle: 'EACH SQUARE REPRESENTS ONE WEEK OF A {n}-YEAR LIFE',
    posterYearSubtitle: 'LIVE CALENDAR TELEMETRY & ANNUAL DAY MATRIX',
    unitD: 'd',
    unitH: 'h',
    unitM: 'm',
    unitS: 's',
    decadeAxis: 'AGE',
    weekAxis: 'WEEK OF YEAR →',
  },
  'zh-CN': {
    calendarEyebrow: '实时时间刻度',
    calendarTitle: '日历实时进度仪表盘',
    liveBadge: '实时 · 每秒',
    syncingBadge: '同步中',
    weekStartLabel: '每周起始日',
    weekMon: '周一至周日 (ISO)',
    weekSun: '周日至周六',
    barStyleLabel: '文本进度条',
    barShade: '▓░ 质感块',
    barBlock: '█░ 实心条',
    barDot: '●○ 圆点条',
    copyAllBars: '复制全部进度条',
    meterYear: '本年度进度',
    meterQuarter: '本季度进度',
    meterMonth: '本月度进度',
    meterWeek: '本周进度',
    meterToday: '今日进度 (24h)',
    elapsedLabel: '已过去',
    remainingLabel: '剩余',
    monthNames: [
      '1月',
      '2月',
      '3月',
      '4月',
      '5月',
      '6月',
      '7月',
      '8月',
      '9月',
      '10月',
      '11月',
      '12月',
    ],
    monthShort: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    weekdayShortMon: ['一', '二', '三', '四', '五', '六', '日'],
    weekdayShortSun: ['日', '一', '二', '三', '四', '五', '六'],
    matrixEyebrow: '年度日期点阵',
    matrixTitle: '全年 365 / 366 天矩阵图',
    dayOfYearBadge: '第',
    daysLeftBadge: '天剩余',
    weekendsLeftBadge: '个周末剩余',
    leapYearBadge: '闰年 366 天',
    legendPast: '已度过',
    legendToday: '今天',
    legendFuture: '未到来',
    legendWeekend: '周末标识',
    matrixHoverHint: '悬停任意日期方格，查看当天日期、星期与全年百分比刻度。',
    statusPast: '已过去',
    statusToday: '今天',
    statusFuture: '未到来',
    lifeEyebrow: '人生进度 · MEMENTO MORI',
    lifeTitle: '人生周历网格（Life in Weeks）',
    birthDateLabel: '出生日期',
    lifespanLabel: '目标寿命预期',
    lifespanYearsUnit: '岁',
    chaptersToggle: '人生阶段分色标注',
    resetDefaults: '恢复默认',
    statWeeksLived: '已度过周数',
    statWeeksRemaining: '剩余周数',
    statLifeProgress: '人生进度',
    statDaysLived: '已存活天数',
    statNextMilestone: '下个整千天里程碑',
    ofTotalWeeks: '共 {n} 周',
    nextDecadeSub: '下个整十岁：{age}岁 ({date})',
    dayNthLabel: '第 {n} 天',
    inDaysShort: '{n}天后',
    daysAgoShort: '{n}天前',
    todayShort: '就是今天',
    chapters: {
      early: { name: '童年启蒙', range: '0–6岁' },
      school: { name: '中小学阶段', range: '6–18岁' },
      university: { name: '大学时光', range: '18–22岁' },
      career: { name: '职业与创造', range: '22–65岁' },
      golden: { name: '黄金晚年', range: '65岁+' },
    },
    weekInspectorHint: '悬停任意周格子查看准确年龄、总周次与日期区间；点击格子可快速填入里程碑日期。',
    ageLabel: '年龄',
    weekOfYearLabel: '第',
    globalWeekLabel: '累计周次',
    dateRangeLabel: '日期区间',
    chapterLabel: '人生阶段',
    statusLived: '已度过',
    statusCurrentWeek: '当前周',
    statusFutureWeek: '未来周',
    clickWeekToAdd: '点击网格中的任意一周，即可把该周日期填入下方里程碑表单。',
    useWeekDate: '标记此周为里程碑',
    milestonesTitle: '个人重要里程碑',
    milestoneNamePlaceholder: '如：大学毕业、第一份工作、环游世界…',
    milestoneDateLabel: '里程碑日期',
    addMilestone: '添加里程碑',
    noMilestones: '暂无个人里程碑，可在上方添加过去回忆或未来目标。',
    presetMilestones: {
      graduation: '大学毕业典礼',
      firstJob: '开启职业新篇章',
      dreamGoal: '下一个十年目标',
    },
    posterEyebrow: '高清壁纸与海报工坊',
    posterTitle: 'HD 海报 / 壁纸导出器',
    posterKindLabel: '海报内容',
    posterYearCard: '年度进度卡片',
    posterLifeCard: '人生周历 Memento Mori 海报',
    posterRatioLabel: '画幅与分辨率',
    ratio169: '16:9 桌面壁纸 (1920×1080)',
    ratio34: '3:4 手机 / 打印海报 (1080×1440)',
    posterStyleLabel: '视觉主题风格',
    styles: {
      obsidian: '黑曜石深色 Obsidian',
      paper: '暖纸典藏 Paper Light',
      blueprint: '蓝图靛蓝 Blueprint',
      eink: '墨水屏单色 E-Ink',
    },
    posterMottoLabel: '海报底部铭言',
    defaultMotto: '光阴似箭 · 认真度过人生的每一周',
    exportPng: '导出高清 PNG',
    exportSvg: '导出矢量 SVG',
    previewLabel: '实时画布预览',
    posterWeeksSubtitle: '每一个方格代表 {n} 年人生中的一周',
    posterYearSubtitle: '实时日历进度与全年 365 天矩阵视图',
    unitD: '天',
    unitH: '小时',
    unitM: '分',
    unitS: '秒',
    decadeAxis: '年龄',
    weekAxis: '年度第 1–52 周 →',
  },
  ja: {
    calendarEyebrow: 'リアルタイム時間計測',
    calendarTitle: 'カレンダー進捗メーター',
    liveBadge: 'LIVE · 1秒更新',
    syncingBadge: '同期中',
    weekStartLabel: '週の始まり',
    weekMon: '月曜〜日曜 (ISO)',
    weekSun: '日曜〜土曜',
    barStyleLabel: 'テキストバー',
    barShade: '▓░ シェード',
    barBlock: '█░ ソリッド',
    barDot: '●○ ドット',
    copyAllBars: '全バーをコピー',
    meterYear: '今年',
    meterQuarter: '今四半期',
    meterMonth: '今月',
    meterWeek: '今週',
    meterToday: '今日 (24時間)',
    elapsedLabel: '経過',
    remainingLabel: '残り',
    monthNames: [
      '1月',
      '2月',
      '3月',
      '4月',
      '5月',
      '6月',
      '7月',
      '8月',
      '9月',
      '10月',
      '11月',
      '12月',
    ],
    monthShort: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    weekdayShortMon: ['月', '火', '水', '木', '金', '土', '日'],
    weekdayShortSun: ['日', '月', '火', '水', '木', '金', '土'],
    matrixEyebrow: '年間ドットマトリクス',
    matrixTitle: '365 / 366日 年間グリッド',
    dayOfYearBadge: '通算',
    daysLeftBadge: '日残り',
    weekendsLeftBadge: '週末残り',
    leapYearBadge: 'うるう年',
    legendPast: '経過済み',
    legendToday: '今日',
    legendFuture: 'これから',
    legendWeekend: '週末',
    matrixHoverHint: '日付タイルにカーソルを合わせると日付・曜日・年間進捗率を確認できます。',
    statusPast: '経過',
    statusToday: '今日',
    statusFuture: '未来',
    lifeEyebrow: 'メメント・モリ',
    lifeTitle: '人生の週間グリッド (Life in Weeks)',
    birthDateLabel: '生年月日',
    lifespanLabel: '想定寿命',
    lifespanYearsUnit: '歳',
    chaptersToggle: 'ライフステージ色分け',
    resetDefaults: 'リセット',
    statWeeksLived: '生きた週数',
    statWeeksRemaining: '残りの週数',
    statLifeProgress: '人生の進捗率',
    statDaysLived: '生きた日数',
    statNextMilestone: '次の節目日数',
    ofTotalWeeks: '全 {n} 週中',
    nextDecadeSub: '次の大台: {age}歳 ({date})',
    dayNthLabel: '生後 {n} 日目',
    inDaysShort: 'あと{n}日',
    daysAgoShort: '{n}日前',
    todayShort: '今日',
    chapters: {
      early: { name: '幼少期', range: '0–6歳' },
      school: { name: '学齢期', range: '6–18歳' },
      university: { name: '大学・専門', range: '18–22歳' },
      career: { name: 'キャリア期', range: '22–65歳' },
      golden: { name: 'セカンドライフ', range: '65歳+' },
    },
    weekInspectorHint: 'マスにカーソルを合わせると年齢・通算週番号・日付範囲を表示。クリックでマイルストーン日付に入力できます。',
    ageLabel: '年齢',
    weekOfYearLabel: '第',
    globalWeekLabel: '通算週',
    dateRangeLabel: '期間',
    chapterLabel: 'ステージ',
    statusLived: '経過済み',
    statusCurrentWeek: '今週',
    statusFutureWeek: 'これから',
    clickWeekToAdd: 'グリッドの任意の週をクリックすると、その開始日がフォームに入力されます。',
    useWeekDate: 'この週をマイルストーンに追加',
    milestonesTitle: '個人マイルストーン',
    milestoneNamePlaceholder: '例：大学卒業、初就職、夢の実現…',
    milestoneDateLabel: '日付',
    addMilestone: '追加',
    noMilestones: 'マイルストーンがまだありません。思い出や将来の目標を追加してください。',
    presetMilestones: {
      graduation: '大学卒業',
      firstJob: 'キャリア開始',
      dreamGoal: '次の10年の目標',
    },
    posterEyebrow: '壁紙＆ポスター書き出し',
    posterTitle: 'HD ポスター / 壁紙エクスポーター',
    posterKindLabel: 'コンテンツ種類',
    posterYearCard: '年間進捗カード',
    posterLifeCard: '人生の週間ポスター (Memento Mori)',
    posterRatioLabel: '解像度・アスペクト比',
    ratio169: '16:9 デスクトップ壁紙 (1920×1080)',
    ratio34: '3:4 スマホ / ポスター (1080×1440)',
    posterStyleLabel: 'ビジュアルスタイル',
    styles: {
      obsidian: 'オブシディアン・ダーク',
      paper: 'ウォームペーパー・ライト',
      blueprint: 'ブループリント・インディゴ',
      eink: 'モノクロ E-Ink',
    },
    posterMottoLabel: 'フッター・モットー',
    defaultMotto: 'TEMPUS FUGIT · 一週間を大切に生きる',
    exportPng: 'PNG を保存',
    exportSvg: 'SVG を保存',
    previewLabel: 'リアルタイムプレビュー',
    posterWeeksSubtitle: '1マスは {n} 年の人生における1週間を表します',
    posterYearSubtitle: 'リアルタイム年間進捗＆365日マトリクス',
    unitD: '日',
    unitH: '時間',
    unitM: '分',
    unitS: '秒',
    decadeAxis: '年齢',
    weekAxis: '年の第1〜52週 →',
  },
}

// ============================================================================
// Pure Date, Calendar & Life Calculation Helpers (100% SSR-Safe)
// ============================================================================

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365
}

function parseYmd(str: string): { y: number; m: number; d: number } | null {
  const match = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null
  const test = new Date(Date.UTC(y, m - 1, d))
  if (
    test.getUTCFullYear() !== y ||
    test.getUTCMonth() !== m - 1 ||
    test.getUTCDate() !== d
  ) {
    return null
  }
  return { y, m, d }
}

function formatUtcYmd(utcMs: number): string {
  const dt = new Date(utcMs)
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

function getBirthdayUtcMs(
  birth: { y: number; m: number; d: number },
  ageYears: number,
): number {
  const targetYear = birth.y + ageYears
  if (birth.m === 2 && birth.d === 29 && !isLeapYear(targetYear)) {
    return Date.UTC(targetYear, 1, 28)
  }
  return Date.UTC(targetYear, birth.m - 1, birth.d)
}

function getChapterForAge(age: number): ChapterId {
  if (age < 6) return 'early'
  if (age < 18) return 'school'
  if (age < 22) return 'university'
  if (age < 65) return 'career'
  return 'golden'
}

function buildTextProgressBar(
  ratio: number,
  style: TextBarStyle,
  length = 16,
): string {
  const clamped = clamp(ratio, 0, 1)
  const filled = Math.round(clamped * length)
  const empty = length - filled
  const pair =
    style === 'shade'
      ? ['▓', '░']
      : style === 'block'
        ? ['█', '░']
        : ['●', '○']
  return `${pair[0].repeat(filled)}${pair[1].repeat(empty)}`
}

function formatDurationCompact(ms: number, copy: ToolCopy): string {
  const clamped = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(clamped / 86400)
  const hours = Math.floor((clamped % 86400) / 3600)
  const minutes = Math.floor((clamped % 3600) / 60)
  const seconds = clamped % 60

  if (days >= 1) {
    return `${days}${copy.unitD} ${hours}${copy.unitH}`
  }
  if (hours >= 1) {
    return `${hours}${copy.unitH} ${minutes}${copy.unitM}`
  }
  return `${minutes}${copy.unitM} ${pad2(seconds)}${copy.unitS}`
}

function formatNumber(n: number, locale: LocaleId): string {
  return new Intl.NumberFormat(locale).format(n)
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

// Pure deterministic SSR snapshot (NEVER calls new Date() or local timezone)
const SSR_INITIAL_SNAPSHOT: CalendarSnapshot = {
  isLive: false,
  year: 2026,
  quarter: 1,
  monthIndex: 0,
  dayOfMonth: 1,
  dayOfYear: 1,
  totalDaysInYear: 365,
  isLeap: false,
  weekdayMon0: 3, // Thu Jan 1 2026
  hour: 0,
  minute: 0,
  second: 0,
  todayYmd: '2026-01-01',
  clockStr: '00:00:00',
  meters: {
    year: {
      id: 'year',
      periodLabel: '2026',
      ratio: 0,
      elapsedMs: 0,
      remainingMs: 365 * DAY_MS,
      totalMs: 365 * DAY_MS,
    },
    quarter: {
      id: 'quarter',
      periodLabel: 'Q1 2026',
      ratio: 0,
      elapsedMs: 0,
      remainingMs: 90 * DAY_MS,
      totalMs: 90 * DAY_MS,
    },
    month: {
      id: 'month',
      periodLabel: '2026-01',
      ratio: 0,
      elapsedMs: 0,
      remainingMs: 31 * DAY_MS,
      totalMs: 31 * DAY_MS,
    },
    week: {
      id: 'week',
      periodLabel: 'W01',
      ratio: 0,
      elapsedMs: 0,
      remainingMs: 7 * DAY_MS,
      totalMs: 7 * DAY_MS,
    },
    day: {
      id: 'day',
      periodLabel: '2026-01-01',
      ratio: 0,
      elapsedMs: 0,
      remainingMs: DAY_MS,
      totalMs: DAY_MS,
    },
  },
}

function getIsoWeekNumber(year: number, monthIndex: number, dayOfMonth: number): number {
  const dt = new Date(Date.UTC(year, monthIndex, dayOfMonth))
  const dayNum = dt.getUTCDay() || 7
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1))
  return Math.ceil(((dt.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7)
}

function computeCalendarSnapshot(now: Date, weekStart: WeekStart): CalendarSnapshot {
  const nowMs = now.getTime()
  const year = now.getFullYear()
  const monthIndex = now.getMonth()
  const dayOfMonth = now.getDate()
  const hour = now.getHours()
  const minute = now.getMinutes()
  const second = now.getSeconds()
  const weekdaySun0 = now.getDay() // 0=Sun..6=Sat
  const weekdayMon0 = (weekdaySun0 + 6) % 7 // 0=Mon..6=Sun

  const totalDaysInYear = getDaysInYear(year)
  const isLeap = totalDaysInYear === 366

  const startOfYearUtc = Date.UTC(year, 0, 1)
  const todayUtc = Date.UTC(year, monthIndex, dayOfMonth)
  const dayOfYear = Math.floor((todayUtc - startOfYearUtc) / DAY_MS) + 1

  const quarter = Math.floor(monthIndex / 3) + 1

  // Local calendar boundaries for exact elapsed/remaining progress
  const yearStart = new Date(year, 0, 1, 0, 0, 0, 0).getTime()
  const yearEnd = new Date(year + 1, 0, 1, 0, 0, 0, 0).getTime()

  const qStartMonth = (quarter - 1) * 3
  const quarterStart = new Date(year, qStartMonth, 1, 0, 0, 0, 0).getTime()
  const quarterEnd = new Date(year, qStartMonth + 3, 1, 0, 0, 0, 0).getTime()

  const monthStart = new Date(year, monthIndex, 1, 0, 0, 0, 0).getTime()
  const monthEnd = new Date(year, monthIndex + 1, 1, 0, 0, 0, 0).getTime()

  const daysSinceWeekStart = weekStart === 'mon' ? weekdayMon0 : weekdaySun0
  const weekStartMs = new Date(
    year,
    monthIndex,
    dayOfMonth - daysSinceWeekStart,
    0,
    0,
    0,
    0,
  ).getTime()
  const weekEndMs = new Date(
    year,
    monthIndex,
    dayOfMonth - daysSinceWeekStart + 7,
    0,
    0,
    0,
    0,
  ).getTime()

  const dayStart = new Date(year, monthIndex, dayOfMonth, 0, 0, 0, 0).getTime()
  const dayEnd = new Date(year, monthIndex, dayOfMonth + 1, 0, 0, 0, 0).getTime()

  const makeMetric = (
    id: MeterMetric['id'],
    periodLabel: string,
    start: number,
    end: number,
  ): MeterMetric => {
    const totalMs = Math.max(1, end - start)
    const elapsedMs = clamp(nowMs - start, 0, totalMs)
    const remainingMs = Math.max(0, totalMs - elapsedMs)
    return {
      id,
      periodLabel,
      ratio: clamp(elapsedMs / totalMs, 0, 1),
      elapsedMs,
      remainingMs,
      totalMs,
    }
  }

  const todayYmd = `${year}-${pad2(monthIndex + 1)}-${pad2(dayOfMonth)}`
  const isoWeek = getIsoWeekNumber(year, monthIndex, dayOfMonth)

  return {
    isLive: true,
    year,
    quarter,
    monthIndex,
    dayOfMonth,
    dayOfYear,
    totalDaysInYear,
    isLeap,
    weekdayMon0,
    hour,
    minute,
    second,
    todayYmd,
    clockStr: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    meters: {
      year: makeMetric('year', String(year), yearStart, yearEnd),
      quarter: makeMetric('quarter', `Q${quarter} ${year}`, quarterStart, quarterEnd),
      month: makeMetric('month', `${year}-${pad2(monthIndex + 1)}`, monthStart, monthEnd),
      week: makeMetric('week', `W${pad2(isoWeek)}`, weekStartMs, weekEndMs),
      day: makeMetric('day', todayYmd, dayStart, dayEnd),
    },
  }
}

function buildYearMatrix(
  year: number,
  todayDayOfYear: number,
  weekStart: WeekStart,
): {
  cells: YearDayCell[]
  totalCols: number
  monthColStarts: Array<{ monthIndex: number; col: number }>
  weekendsRemaining: number
} {
  const totalDays = getDaysInYear(year)
  const jan1Utc = Date.UTC(year, 0, 1)
  const jan1Sun0 = new Date(jan1Utc).getUTCDay()
  const jan1Row = weekStart === 'mon' ? (jan1Sun0 + 6) % 7 : jan1Sun0

  const cells: YearDayCell[] = []
  const monthSeen = new Set<number>()
  const monthColStarts: Array<{ monthIndex: number; col: number }> = []
  let weekendDaysRemaining = 0

  for (let i = 0; i < totalDays; i++) {
    const utcMs = jan1Utc + i * DAY_MS
    const dt = new Date(utcMs)
    const monthIndex = dt.getUTCMonth()
    const dayOfMonth = dt.getUTCDate()
    const sun0 = dt.getUTCDay()
    const mon0 = (sun0 + 6) % 7
    const isWeekend = sun0 === 0 || sun0 === 6

    const offset = jan1Row + i
    const col = Math.floor(offset / 7)
    const row = offset % 7

    if (!monthSeen.has(monthIndex)) {
      monthSeen.add(monthIndex)
      monthColStarts.push({ monthIndex, col })
    }

    const dayOfYear = i + 1
    const status: YearDayCell['status'] =
      dayOfYear < todayDayOfYear
        ? 'past'
        : dayOfYear === todayDayOfYear
          ? 'today'
          : 'future'

    if (status === 'future' && sun0 === 6) {
      weekendDaysRemaining += 1
    }

    cells.push({
      index: i,
      dayOfYear,
      ymd: formatUtcYmd(utcMs),
      monthIndex,
      dayOfMonth,
      weekdayMon0: mon0,
      isWeekend,
      col,
      row,
      status,
      yearPct: (dayOfYear / totalDays) * 100,
    })
  }

  const totalCols = cells.length > 0 ? cells[cells.length - 1].col + 1 : 53
  return {
    cells,
    totalCols,
    monthColStarts,
    weekendsRemaining: weekendDaysRemaining,
  }
}

interface LifeModel {
  valid: boolean
  birth: { y: number; m: number; d: number }
  birthUtcMs: number
  todayUtcMs: number
  lifespan: number
  totalWeeks: number
  ageYears: number
  currentWeekInYear: number
  currentGlobalWeek: number // 0-indexed (can exceed totalWeeks)
  weeksLived: number
  weeksRemaining: number
  daysLived: number
  lifeProgressPct: number
  nextRoundDay: {
    targetDays: number
    dateYmd: string
    daysLeft: number
  }
  nextDecade: {
    age: number
    dateYmd: string
    daysLeft: number
  }
  milestones: ResolvedMilestone[]
  milestoneByCell: Map<number, ResolvedMilestone[]>
}

function locateDateInLife(
  birth: { y: number; m: number; d: number },
  targetUtcMs: number,
): { ageYears: number; weekInYear: number; globalWeek: number } {
  const dt = new Date(targetUtcMs)
  const ty = dt.getUTCFullYear()

  let ageYears = ty - birth.y
  const bdayThisYearUtc = getBirthdayUtcMs(birth, ageYears)
  if (targetUtcMs < bdayThisYearUtc) {
    ageYears -= 1
  }

  if (ageYears < 0) {
    return { ageYears, weekInYear: 0, globalWeek: -1 }
  }

  const lastBdayUtc = getBirthdayUtcMs(birth, ageYears)
  const daysSinceBday = Math.max(0, Math.floor((targetUtcMs - lastBdayUtc) / DAY_MS))
  const weekInYear = Math.min(51, Math.floor(daysSinceBday / 7))
  return {
    ageYears,
    weekInYear,
    globalWeek: ageYears * 52 + weekInYear,
  }
}

function computeLifeModel(
  birthDateStr: string,
  todayYmd: string,
  lifespan: number,
  milestones: LifeMilestone[],
  copy: ToolCopy,
): LifeModel {
  const parsedBirth = parseYmd(birthDateStr) ?? { y: 1996, m: 6, d: 15 }
  const parsedToday = parseYmd(todayYmd) ?? { y: 2026, m: 1, d: 1 }
  const birthUtcMs = Date.UTC(parsedBirth.y, parsedBirth.m - 1, parsedBirth.d)
  const todayUtcMs = Date.UTC(parsedToday.y, parsedToday.m - 1, parsedToday.d)
  const totalWeeks = lifespan * 52

  const daysLived = Math.max(0, Math.floor((todayUtcMs - birthUtcMs) / DAY_MS))
  const loc = locateDateInLife(parsedBirth, todayUtcMs)
  const currentGlobalWeek = loc.globalWeek
  const weeksLived = clamp(Math.max(0, currentGlobalWeek), 0, totalWeeks)
  const weeksRemaining = Math.max(0, totalWeeks - weeksLived)

  const targetEndUtcMs = getBirthdayUtcMs(parsedBirth, lifespan)
  const totalExpectedDays = Math.max(1, Math.floor((targetEndUtcMs - birthUtcMs) / DAY_MS))
  const lifeProgressPct = clamp((daysLived / totalExpectedDays) * 100, 0, 100)

  // Next Round-Day milestone (e.g., 5,000 / 10,000 / 12,000 / 15,000 / 20,000 / 25,000 / 30,000 / 35,000 / 40,000)
  const roundTargets = [
    1000, 2000, 3000, 5000, 7500, 10000, 12000, 15000, 17500, 20000, 22222,
    25000, 27500, 30000, 33333, 35000, 40000,
  ]
  const nextTargetDays =
    roundTargets.find((t) => t > daysLived) ?? (Math.floor(daysLived / 5000) + 1) * 5000
  const nextRoundUtc = birthUtcMs + nextTargetDays * DAY_MS
  const nextRoundDay = {
    targetDays: nextTargetDays,
    dateYmd: formatUtcYmd(nextRoundUtc),
    daysLeft: Math.max(0, nextTargetDays - daysLived),
  }

  // Next Decade birthday (10, 20, 30, 40...)
  const nextDecadeAge = Math.max(10, (Math.floor(Math.max(0, loc.ageYears) / 10) + 1) * 10)
  const nextDecadeUtc = getBirthdayUtcMs(parsedBirth, nextDecadeAge)
  const nextDecade = {
    age: nextDecadeAge,
    dateYmd: formatUtcYmd(nextDecadeUtc),
    daysLeft: Math.max(0, Math.ceil((nextDecadeUtc - todayUtcMs) / DAY_MS)),
  }

  const resolvedMilestones: ResolvedMilestone[] = []
  const milestoneByCell = new Map<number, ResolvedMilestone[]>()

  for (const ms of milestones) {
    const p = parseYmd(ms.date)
    if (!p) continue
    const utcMs = Date.UTC(p.y, p.m - 1, p.d)
    const mLoc = locateDateInLife(parsedBirth, utcMs)
    const inGrid = mLoc.globalWeek >= 0 && mLoc.globalWeek < totalWeeks
    const diffDays = Math.round((utcMs - todayUtcMs) / DAY_MS)
    const displayTitle = ms.presetKey ? copy.presetMilestones[ms.presetKey] : ms.title

    const resolved: ResolvedMilestone = {
      milestone: ms,
      displayTitle,
      utcMs,
      ageYears: mLoc.ageYears,
      weekInYear: mLoc.weekInYear,
      globalWeek: mLoc.globalWeek,
      inGrid,
      diffDays,
    }
    resolvedMilestones.push(resolved)
    if (inGrid) {
      const list = milestoneByCell.get(mLoc.globalWeek)
      if (list) list.push(resolved)
      else milestoneByCell.set(mLoc.globalWeek, [resolved])
    }
  }

  resolvedMilestones.sort((a, b) => a.utcMs - b.utcMs)

  return {
    valid: Boolean(parseYmd(birthDateStr)),
    birth: parsedBirth,
    birthUtcMs,
    todayUtcMs,
    lifespan,
    totalWeeks,
    ageYears: Math.max(0, loc.ageYears),
    currentWeekInYear: loc.weekInYear,
    currentGlobalWeek,
    weeksLived,
    weeksRemaining,
    daysLived,
    lifeProgressPct,
    nextRoundDay,
    nextDecade,
    milestones: resolvedMilestones,
    milestoneByCell,
  }
}

function getWeekDateRange(
  birth: { y: number; m: number; d: number },
  age: number,
  weekInYear: number,
): { startYmd: string; endYmd: string } {
  const bdayUtc = getBirthdayUtcMs(birth, age)
  const startUtc = bdayUtc + weekInYear * 7 * DAY_MS
  const nextBdayUtc = getBirthdayUtcMs(birth, age + 1)
  const endUtc = weekInYear === 51 ? nextBdayUtc - DAY_MS : startUtc + 6 * DAY_MS
  return {
    startYmd: formatUtcYmd(startUtc),
    endYmd: formatUtcYmd(Math.max(startUtc, endUtc)),
  }
}

// ============================================================================
// Poster / Wallpaper Renderer (Canvas 2D + Standalone SVG)
// ============================================================================

interface PosterRenderConfig {
  kind: PosterKind
  ratio: PosterRatio
  theme: PosterThemeId
  motto: string
  showChapters: boolean
  weekStart: WeekStart
  snapshot: CalendarSnapshot
  yearMatrix: ReturnType<typeof buildYearMatrix>
  life: LifeModel
  copy: ToolCopy
  locale: LocaleId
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
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function renderPosterToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: PosterRenderConfig,
): void {
  const pal = POSTER_PALETTES[cfg.theme]
  const isPortrait = height > width
  const pad = isPortrait ? 64 : 72

  // 1. Background
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, width, height)

  // Subtle blueprint / archival grid texture
  if (cfg.theme === 'blueprint' || cfg.theme === 'paper') {
    ctx.strokeStyle = pal.gridLine
    ctx.lineWidth = 1
    const step = cfg.theme === 'blueprint' ? 40 : 64
    ctx.beginPath()
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()
  }

  // Outer editorial hairline frame
  ctx.strokeStyle = pal.border
  ctx.lineWidth = cfg.theme === 'eink' ? 2 : 1.5
  ctx.strokeRect(pad * 0.45, pad * 0.45, width - pad * 0.9, height - pad * 0.9)

  const fontMono = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'
  const fontSans = 'Inter, "PingFang SC", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif'

  if (cfg.kind === 'year') {
    // ------------------------------------------------------------------------
    // YEAR PROGRESS CARD POSTER
    // ------------------------------------------------------------------------
    const snap = cfg.snapshot
    const yearPct = (snap.meters.year.ratio * 100).toFixed(2)

    // Header
    ctx.fillStyle = pal.inkMuted
    ctx.font = `600 ${isPortrait ? 18 : 16}px ${fontMono}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(cfg.copy.posterYearSubtitle, pad, pad)

    // Big Year Title + Percentage
    ctx.fillStyle = pal.ink
    ctx.font = `800 ${isPortrait ? 108 : 104}px ${fontSans}`
    ctx.fillText(String(snap.year), pad, pad + 34)

    ctx.fillStyle = pal.accent
    ctx.font = `700 ${isPortrait ? 86 : 96}px ${fontMono}`
    ctx.textAlign = 'right'
    ctx.fillText(`${yearPct}%`, width - pad, pad + (isPortrait ? 46 : 38))

    // Hero segmented progress bar
    const barY = pad + (isPortrait ? 168 : 156)
    const barW = width - pad * 2
    const barH = isPortrait ? 34 : 30
    const segs = 40
    const segGap = 6
    const segW = (barW - segGap * (segs - 1)) / segs
    for (let i = 0; i < segs; i++) {
      const segStart = i / segs
      const segEnd = (i + 1) / segs
      const fill = clamp((snap.meters.year.ratio - segStart) / (segEnd - segStart), 0, 1)
      const sx = pad + i * (segW + segGap)
      ctx.fillStyle = pal.cellFuture
      drawRoundedRect(ctx, sx, barY, segW, barH, 3)
      ctx.fill()
      if (fill > 0) {
        ctx.fillStyle = pal.accent
        drawRoundedRect(ctx, sx, barY, Math.max(2, segW * fill), barH, 3)
        ctx.fill()
      }
    }

    // 4 sub-meter cards (Quarter, Month, Week, Today)
    const cardsY = barY + barH + (isPortrait ? 44 : 34)
    const subMeters = [
      { label: cfg.copy.meterQuarter, m: snap.meters.quarter },
      { label: cfg.copy.meterMonth, m: snap.meters.month },
      { label: cfg.copy.meterWeek, m: snap.meters.week },
      { label: cfg.copy.meterToday, m: snap.meters.day },
    ]
    const cols = isPortrait ? 2 : 4
    const cardGap = 20
    const cardW = (barW - cardGap * (cols - 1)) / cols
    const cardH = isPortrait ? 128 : 116

    subMeters.forEach((item, idx) => {
      const r = Math.floor(idx / cols)
      const c = idx % cols
      const cx = pad + c * (cardW + cardGap)
      const cy = cardsY + r * (cardH + cardGap)
      ctx.fillStyle = pal.panel
      drawRoundedRect(ctx, cx, cy, cardW, cardH, 6)
      ctx.fill()
      ctx.strokeStyle = pal.border
      ctx.lineWidth = 1
      ctx.stroke()

      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 15px ${fontMono}`
      ctx.textAlign = 'left'
      ctx.fillText(`${item.label.toUpperCase()} · ${item.m.periodLabel}`, cx + 18, cy + 18)

      ctx.fillStyle = pal.ink
      ctx.font = `700 34px ${fontMono}`
      ctx.fillText(`${(item.m.ratio * 100).toFixed(1)}%`, cx + 18, cy + 44)

      // Mini bar
      const mbY = cy + cardH - 24
      const mbW = cardW - 36
      ctx.fillStyle = pal.cellFuture
      drawRoundedRect(ctx, cx + 18, mbY, mbW, 8, 3)
      ctx.fill()
      ctx.fillStyle = pal.accent
      drawRoundedRect(ctx, cx + 18, mbY, Math.max(4, mbW * item.m.ratio), 8, 3)
      ctx.fill()
    })

    // 365/366-Day Dot Matrix panel
    const matrixTop =
      cardsY + (isPortrait ? cardH * 2 + cardGap + 44 : cardH + 40)
    const footerH = 74
    const matrixBoxH = height - matrixTop - pad - footerH

    ctx.fillStyle = pal.panel
    drawRoundedRect(ctx, pad, matrixTop, barW, matrixBoxH, 8)
    ctx.fill()
    ctx.strokeStyle = pal.border
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = pal.inkMuted
    ctx.font = `600 16px ${fontMono}`
    ctx.textAlign = 'left'
    ctx.fillText(
      `${cfg.copy.matrixTitle.toUpperCase()} · ${snap.dayOfYear} / ${snap.totalDaysInYear}`,
      pad + 24,
      matrixTop + 20,
    )

    // Render dot matrix (in portrait: 19 cols × 20 rows crisp dense grid; in landscape: 53 cols × 7 rows week-aligned!)
    const innerX = pad + 28
    const innerY = matrixTop + 60
    const innerW = barW - 56
    const innerH = matrixBoxH - 86

    if (isPortrait) {
      // Clean flowing 20 columns × 19 rows calendar dot matrix for vertical posters
      const gridCols = 20
      const gridRows = Math.ceil(cfg.yearMatrix.cells.length / gridCols)
      const cellPitchX = innerW / gridCols
      const cellPitchY = innerH / gridRows
      const size = Math.min(cellPitchX, cellPitchY) * 0.72
      const startX = innerX + (innerW - gridCols * cellPitchX) / 2
      const startY = innerY + (innerH - gridRows * cellPitchY) / 2

      for (const cell of cfg.yearMatrix.cells) {
        const gc = cell.index % gridCols
        const gr = Math.floor(cell.index / gridCols)
        const cx = startX + gc * cellPitchX + (cellPitchX - size) / 2
        const cy = startY + gr * cellPitchY + (cellPitchY - size) / 2

        if (cell.status === 'today') {
          ctx.fillStyle = pal.accent
          drawRoundedRect(ctx, cx - 2, cy - 2, size + 4, size + 4, 4)
          ctx.fill()
          ctx.strokeStyle = pal.ink
          ctx.lineWidth = 2.5
          ctx.stroke()
        } else {
          ctx.fillStyle =
            cell.status === 'past'
              ? cell.isWeekend
                ? pal.cellWeekendPast
                : pal.cellPast
              : cell.isWeekend
                ? pal.cellWeekendFuture
                : pal.cellFuture
          drawRoundedRect(ctx, cx, cy, size, size, 3)
          ctx.fill()
        }
      }
    } else {
      // 53 cols × 7 rows week-aligned matrix for 16:9 desktop wallpaper
      const colsCount = cfg.yearMatrix.totalCols
      const rowsCount = 7
      const labelLeft = 48
      const labelTop = 28
      const availW = innerW - labelLeft
      const availH = innerH - labelTop
      const pitch = Math.min(availW / colsCount, availH / rowsCount)
      const size = pitch * 0.76
      const originX = innerX + labelLeft + (availW - colsCount * pitch) / 2
      const originY = innerY + labelTop + (availH - rowsCount * pitch) / 2

      // Month labels
      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 13px ${fontMono}`
      ctx.textAlign = 'left'
      for (const m of cfg.yearMatrix.monthColStarts) {
        ctx.fillText(
          cfg.copy.monthShort[m.monthIndex],
          originX + m.col * pitch,
          originY - 22,
        )
      }

      // Weekday labels
      const wdLabels =
        cfg.weekStart === 'mon'
          ? cfg.copy.weekdayShortMon
          : cfg.copy.weekdayShortSun
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      for (let r = 0; r < 7; r++) {
        ctx.fillText(
          wdLabels[r],
          originX - 12,
          originY + r * pitch + size / 2,
        )
      }

      for (const cell of cfg.yearMatrix.cells) {
        const cx = originX + cell.col * pitch
        const cy = originY + cell.row * pitch
        if (cell.status === 'today') {
          ctx.fillStyle = pal.accent
          drawRoundedRect(ctx, cx - 1.5, cy - 1.5, size + 3, size + 3, 3)
          ctx.fill()
          ctx.strokeStyle = pal.ink
          ctx.lineWidth = 2
          ctx.stroke()
        } else {
          ctx.fillStyle =
            cell.status === 'past'
              ? cell.isWeekend
                ? pal.cellWeekendPast
                : pal.cellPast
              : cell.isWeekend
                ? pal.cellWeekendFuture
                : pal.cellFuture
          drawRoundedRect(ctx, cx, cy, size, size, 3)
          ctx.fill()
        }
      }
    }

    // Footer
    ctx.textBaseline = 'bottom'
    ctx.fillStyle = pal.inkMuted
    ctx.font = `600 15px ${fontMono}`
    ctx.textAlign = 'left'
    ctx.fillText(cfg.motto || cfg.copy.defaultMotto, pad, height - pad * 0.72)

    ctx.textAlign = 'right'
    ctx.fillText(
      `${snap.todayYmd} · PANETOOL`,
      width - pad,
      height - pad * 0.72,
    )
    return
  }

  // --------------------------------------------------------------------------
  // MEMENTO MORI — LIFE IN WEEKS POSTER
  // --------------------------------------------------------------------------
  const life = cfg.life
  const headerH = isPortrait ? 132 : 96
  const footerH = isPortrait ? 86 : 64

  // Title & Subtitle
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  ctx.fillStyle = pal.ink
  ctx.font = `800 ${isPortrait ? 46 : 40}px ${fontSans}`
  ctx.fillText('MEMENTO MORI', pad, pad)

  ctx.fillStyle = pal.inkMuted
  ctx.font = `600 ${isPortrait ? 15 : 14}px ${fontMono}`
  ctx.fillText(
    cfg.copy.posterWeeksSubtitle.replace('{n}', String(life.lifespan)),
    pad,
    pad + (isPortrait ? 56 : 48),
  )

  // Right stats summary
  ctx.textAlign = 'right'
  ctx.fillStyle = pal.accent
  ctx.font = `700 ${isPortrait ? 42 : 38}px ${fontMono}`
  ctx.fillText(`${life.lifeProgressPct.toFixed(1)}%`, width - pad, pad)

  ctx.fillStyle = pal.inkMuted
  ctx.font = `600 ${isPortrait ? 15 : 14}px ${fontMono}`
  ctx.fillText(
    `${formatNumber(life.weeksLived, cfg.locale)} / ${formatNumber(life.totalWeeks, cfg.locale)} WKS · ${life.birth.y}–${life.birth.y + life.lifespan}`,
    width - pad,
    pad + (isPortrait ? 52 : 46),
  )

  // Grid area
  const gridTop = pad + headerH
  const gridBottom = height - pad - footerH
  const gridAvailH = gridBottom - gridTop

  // In landscape (16:9), place grid on left + stats & milestones sidebar on right!
  // In portrait (3:4), full-width grid + compact legend below.
  const sidebarW = isPortrait ? 0 : 420
  const gridLeft = pad + 38
  const gridRight = width - pad - (isPortrait ? 0 : sidebarW + 44)
  const gridAvailW = gridRight - gridLeft

  const cols = 52
  const rows = life.lifespan
  const quarterGaps = 3
  const decadeGaps = Math.floor((rows - 1) / 10)
  const gapExtraX = isPortrait ? 6 : 5
  const gapExtraY = isPortrait ? 6 : 4

  const pitchX = (gridAvailW - quarterGaps * gapExtraX) / cols
  const pitchY = (gridAvailH - decadeGaps * gapExtraY) / rows
  const pitch = Math.min(pitchX, pitchY)
  const cellSize = Math.max(2, pitch * 0.72)

  const totalGridW = cols * pitch + quarterGaps * gapExtraX
  const totalGridH = rows * pitch + decadeGaps * gapExtraY
  const startX = gridLeft + (gridAvailW - totalGridW) / 2
  const startY = gridTop + (gridAvailH - totalGridH) / 2

  // Column ticks (1, 13, 26, 39, 52)
  ctx.fillStyle = pal.inkMuted
  ctx.font = `600 11px ${fontMono}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  for (const colNum of [1, 13, 26, 39, 52]) {
    const c = colNum - 1
    const qOff = Math.floor(c / 13) * gapExtraX
    const cx = startX + c * pitch + qOff + cellSize / 2
    ctx.fillText(String(colNum), cx, startY - 6)
  }

  // Decade row labels + Cells
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let r = 0; r < rows; r++) {
    const dOff = Math.floor(r / 10) * gapExtraY
    const cy = startY + r * pitch + dOff

    if (r % 10 === 0) {
      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 11px ${fontMono}`
      ctx.fillText(String(r), startX - 10, cy + cellSize / 2)
    }

    const chapter = getChapterForAge(r)

    for (let c = 0; c < cols; c++) {
      const qOff = Math.floor(c / 13) * gapExtraX
      const cx = startX + c * pitch + qOff
      const gIdx = r * 52 + c
      const cellMilestones = life.milestoneByCell.get(gIdx)
      const isCurrent = gIdx === life.currentGlobalWeek
      const isLived = gIdx < life.currentGlobalWeek

      if (isCurrent) {
        ctx.fillStyle = pal.accent
        ctx.fillRect(cx - 1, cy - 1, cellSize + 2, cellSize + 2)
        ctx.strokeStyle = pal.ink
        ctx.lineWidth = 1.5
        ctx.strokeRect(cx - 2, cy - 2, cellSize + 4, cellSize + 4)
      } else if (cellMilestones && cellMilestones.length > 0) {
        ctx.fillStyle =
          cfg.theme === 'eink' ? pal.ink : cellMilestones[0].milestone.color
        ctx.fillRect(cx - 0.5, cy - 0.5, cellSize + 1, cellSize + 1)
        ctx.strokeStyle = pal.ink
        ctx.lineWidth = 1.2
        ctx.strokeRect(cx - 1.5, cy - 1.5, cellSize + 3, cellSize + 3)
      } else if (isLived) {
        ctx.fillStyle = cfg.showChapters ? pal.chapters[chapter] : pal.cellPast
        ctx.fillRect(cx, cy, cellSize, cellSize)
      } else {
        ctx.fillStyle = pal.cellFuture
        ctx.fillRect(cx, cy, cellSize, cellSize)
      }
    }
  }

  // Landscape Right Sidebar (Chapters + Stats + Milestones)
  if (!isPortrait) {
    const sx = width - pad - sidebarW
    let sy = gridTop

    // Summary panel
    ctx.fillStyle = pal.panel
    drawRoundedRect(ctx, sx, sy, sidebarW, 200, 8)
    ctx.fill()
    ctx.strokeStyle = pal.border
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const statRows = [
      [cfg.copy.statWeeksLived, formatNumber(life.weeksLived, cfg.locale)],
      [cfg.copy.statWeeksRemaining, formatNumber(life.weeksRemaining, cfg.locale)],
      [cfg.copy.statDaysLived, formatNumber(life.daysLived, cfg.locale)],
      [
        cfg.copy.statNextMilestone,
        `${formatNumber(life.nextRoundDay.targetDays, cfg.locale)} (${life.nextRoundDay.dateYmd})`,
      ],
    ]
    statRows.forEach(([k, v], i) => {
      const ry = sy + 20 + i * 42
      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 13px ${fontMono}`
      ctx.fillText(k.toUpperCase(), sx + 20, ry)
      ctx.fillStyle = pal.ink
      ctx.font = `700 18px ${fontMono}`
      ctx.textAlign = 'right'
      ctx.fillText(v, sx + sidebarW - 20, ry - 2)
      ctx.textAlign = 'left'
    })
    sy += 224

    // Chapters legend
    if (cfg.showChapters) {
      ctx.fillStyle = pal.panel
      drawRoundedRect(ctx, sx, sy, sidebarW, 210, 8)
      ctx.fill()
      ctx.strokeStyle = pal.border
      ctx.stroke()

      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 13px ${fontMono}`
      ctx.fillText(cfg.copy.chaptersToggle.toUpperCase(), sx + 20, sy + 18)

      CHAPTER_DEFS.forEach((ch, idx) => {
        const cy = sy + 48 + idx * 30
        ctx.fillStyle = pal.chapters[ch.id]
        ctx.fillRect(sx + 20, cy + 2, 14, 14)
        ctx.fillStyle = pal.ink
        ctx.font = `600 14px ${fontSans}`
        ctx.fillText(cfg.copy.chapters[ch.id].name, sx + 44, cy)
        ctx.fillStyle = pal.inkMuted
        ctx.font = `500 13px ${fontMono}`
        ctx.textAlign = 'right'
        ctx.fillText(cfg.copy.chapters[ch.id].range, sx + sidebarW - 20, cy + 1)
        ctx.textAlign = 'left'
      })
      sy += 234
    }

    // Milestones list
    if (life.milestones.length > 0) {
      const remH = Math.max(120, gridBottom - sy)
      ctx.fillStyle = pal.panel
      drawRoundedRect(ctx, sx, sy, sidebarW, remH, 8)
      ctx.fill()
      ctx.strokeStyle = pal.border
      ctx.stroke()

      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 13px ${fontMono}`
      ctx.fillText(cfg.copy.milestonesTitle.toUpperCase(), sx + 20, sy + 18)

      const maxItems = Math.max(1, Math.floor((remH - 54) / 36))
      life.milestones.slice(0, maxItems).forEach((m, idx) => {
        const my = sy + 48 + idx * 36
        ctx.fillStyle = cfg.theme === 'eink' ? pal.ink : m.milestone.color
        ctx.fillRect(sx + 20, my + 3, 12, 12)
        ctx.fillStyle = pal.ink
        ctx.font = `600 14px ${fontSans}`
        const clipped =
          m.displayTitle.length > 22
            ? `${m.displayTitle.slice(0, 21)}…`
            : m.displayTitle
        ctx.fillText(clipped, sx + 42, my)
        ctx.fillStyle = pal.inkMuted
        ctx.font = `500 12px ${fontMono}`
        ctx.textAlign = 'right'
        ctx.fillText(m.milestone.date, sx + sidebarW - 20, my + 2)
        ctx.textAlign = 'left'
      })
    }
  } else if (cfg.showChapters) {
    // Portrait compact legend strip right above footer
    const legY = gridBottom + 18
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    let lx = pad
    CHAPTER_DEFS.forEach((ch) => {
      ctx.fillStyle = pal.chapters[ch.id]
      ctx.fillRect(lx, legY - 6, 12, 12)
      ctx.fillStyle = pal.inkMuted
      ctx.font = `600 12px ${fontSans}`
      const label = `${cfg.copy.chapters[ch.id].name} (${cfg.copy.chapters[ch.id].range})`
      ctx.fillText(label, lx + 17, legY)
      lx += ctx.measureText(label).width + 26
    })
  }

  // Footer
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = pal.inkMuted
  ctx.font = `600 14px ${fontMono}`
  ctx.textAlign = 'left'
  ctx.fillText(cfg.motto || cfg.copy.defaultMotto, pad, height - pad * 0.65)
  ctx.textAlign = 'right'
  ctx.fillText(
    `${cfg.snapshot.todayYmd} · PANETOOL`,
    width - pad,
    height - pad * 0.65,
  )
}

function buildPosterSvg(
  width: number,
  height: number,
  cfg: PosterRenderConfig,
): string {
  const pal = POSTER_PALETTES[cfg.theme]
  const isPortrait = height > width
  const pad = isPortrait ? 64 : 72
  const parts: string[] = []

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
  )
  parts.push(`<rect width="${width}" height="${height}" fill="${pal.bg}" />`)
  if (cfg.theme === 'blueprint' || cfg.theme === 'paper') {
    const step = cfg.theme === 'blueprint' ? 40 : 64
    const lines: string[] = []
    for (let x = step; x < width; x += step) {
      lines.push(`M${x} 0V${height}`)
    }
    for (let y = step; y < height; y += step) {
      lines.push(`M0 ${y}H${width}`)
    }
    parts.push(`<path d="${lines.join('')}" stroke="${pal.gridLine}" stroke-width="1" />`)
  }
  parts.push(
    `<rect x="${pad * 0.45}" y="${pad * 0.45}" width="${width - pad * 0.9}" height="${height - pad * 0.9}" fill="none" stroke="${pal.border}" stroke-width="${cfg.theme === 'eink' ? 2 : 1.5}" />`,
  )

  const mono = 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace'
  const sans = 'Inter, PingFang SC, Hiragino Sans, Yu Gothic, system-ui, sans-serif'

  if (cfg.kind === 'year') {
    const snap = cfg.snapshot
    const yearPct = (snap.meters.year.ratio * 100).toFixed(2)
    parts.push(
      `<text x="${pad}" y="${pad + 14}" fill="${pal.inkMuted}" font-family="${mono}" font-size="${isPortrait ? 18 : 16}" font-weight="600">${escapeXml(cfg.copy.posterYearSubtitle)}</text>`,
    )
    parts.push(
      `<text x="${pad}" y="${pad + 124}" fill="${pal.ink}" font-family="${sans}" font-size="${isPortrait ? 108 : 104}" font-weight="800">${snap.year}</text>`,
    )
    parts.push(
      `<text x="${width - pad}" y="${pad + 124}" text-anchor="end" fill="${pal.accent}" font-family="${mono}" font-size="${isPortrait ? 86 : 96}" font-weight="700">${yearPct}%</text>`,
    )

    // Segmented bar
    const barY = pad + (isPortrait ? 168 : 156)
    const barW = width - pad * 2
    const barH = isPortrait ? 34 : 30
    const segs = 40
    const segGap = 6
    const segW = (barW - segGap * (segs - 1)) / segs
    for (let i = 0; i < segs; i++) {
      const segStart = i / segs
      const segEnd = (i + 1) / segs
      const fill = clamp((snap.meters.year.ratio - segStart) / (segEnd - segStart), 0, 1)
      const sx = pad + i * (segW + segGap)
      parts.push(
        `<rect x="${sx.toFixed(1)}" y="${barY}" width="${segW.toFixed(1)}" height="${barH}" rx="3" fill="${pal.cellFuture}" />`,
      )
      if (fill > 0) {
        parts.push(
          `<rect x="${sx.toFixed(1)}" y="${barY}" width="${Math.max(2, segW * fill).toFixed(1)}" height="${barH}" rx="3" fill="${pal.accent}" />`,
        )
      }
    }

    // Sub-meter cards
    const cardsY = barY + barH + (isPortrait ? 44 : 34)
    const subMeters = [
      { label: cfg.copy.meterQuarter, m: snap.meters.quarter },
      { label: cfg.copy.meterMonth, m: snap.meters.month },
      { label: cfg.copy.meterWeek, m: snap.meters.week },
      { label: cfg.copy.meterToday, m: snap.meters.day },
    ]
    const cols = isPortrait ? 2 : 4
    const cardGap = 20
    const cardW = (barW - cardGap * (cols - 1)) / cols
    const cardH = isPortrait ? 128 : 116
    subMeters.forEach((item, idx) => {
      const r = Math.floor(idx / cols)
      const c = idx % cols
      const cx = pad + c * (cardW + cardGap)
      const cy = cardsY + r * (cardH + cardGap)
      parts.push(
        `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${cardW.toFixed(1)}" height="${cardH}" rx="6" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1" />`,
      )
      parts.push(
        `<text x="${(cx + 18).toFixed(1)}" y="${(cy + 32).toFixed(1)}" fill="${pal.inkMuted}" font-family="${mono}" font-size="14" font-weight="600">${escapeXml(`${item.label.toUpperCase()} · ${item.m.periodLabel}`)}</text>`,
      )
      parts.push(
        `<text x="${(cx + 18).toFixed(1)}" y="${(cy + 76).toFixed(1)}" fill="${pal.ink}" font-family="${mono}" font-size="34" font-weight="700">${(item.m.ratio * 100).toFixed(1)}%</text>`,
      )
      const mbY = cy + cardH - 24
      const mbW = cardW - 36
      parts.push(
        `<rect x="${(cx + 18).toFixed(1)}" y="${mbY}" width="${mbW.toFixed(1)}" height="8" rx="3" fill="${pal.cellFuture}" />`,
      )
      parts.push(
        `<rect x="${(cx + 18).toFixed(1)}" y="${mbY}" width="${Math.max(4, mbW * item.m.ratio).toFixed(1)}" height="8" rx="3" fill="${pal.accent}" />`,
      )
    })

    // Year dot matrix
    const matrixTop =
      cardsY + (isPortrait ? cardH * 2 + cardGap + 44 : cardH + 40)
    const footerH = 74
    const matrixBoxH = height - matrixTop - pad - footerH
    parts.push(
      `<rect x="${pad}" y="${matrixTop}" width="${barW}" height="${matrixBoxH}" rx="8" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1" />`,
    )
    parts.push(
      `<text x="${pad + 24}" y="${matrixTop + 36}" fill="${pal.inkMuted}" font-family="${mono}" font-size="16" font-weight="600">${escapeXml(`${cfg.copy.matrixTitle.toUpperCase()} · ${snap.dayOfYear} / ${snap.totalDaysInYear}`)}</text>`,
    )

    const innerX = pad + 28
    const innerY = matrixTop + 60
    const innerW = barW - 56
    const innerH = matrixBoxH - 86

    if (isPortrait) {
      const gridCols = 20
      const gridRows = Math.ceil(cfg.yearMatrix.cells.length / gridCols)
      const cellPitchX = innerW / gridCols
      const cellPitchY = innerH / gridRows
      const size = Math.min(cellPitchX, cellPitchY) * 0.72
      const startX = innerX + (innerW - gridCols * cellPitchX) / 2
      const startY = innerY + (innerH - gridRows * cellPitchY) / 2
      for (const cell of cfg.yearMatrix.cells) {
        const gc = cell.index % gridCols
        const gr = Math.floor(cell.index / gridCols)
        const cx = startX + gc * cellPitchX + (cellPitchX - size) / 2
        const cy = startY + gr * cellPitchY + (cellPitchY - size) / 2
        const fill =
          cell.status === 'today'
            ? pal.accent
            : cell.status === 'past'
              ? cell.isWeekend
                ? pal.cellWeekendPast
                : pal.cellPast
              : cell.isWeekend
                ? pal.cellWeekendFuture
                : pal.cellFuture
        const strokeAttr =
          cell.status === 'today' ? ` stroke="${pal.ink}" stroke-width="2.5"` : ''
        parts.push(
          `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="3" fill="${fill}"${strokeAttr} />`,
        )
      }
    } else {
      const colsCount = cfg.yearMatrix.totalCols
      const rowsCount = 7
      const labelLeft = 48
      const labelTop = 28
      const availW = innerW - labelLeft
      const availH = innerH - labelTop
      const pitch = Math.min(availW / colsCount, availH / rowsCount)
      const size = pitch * 0.76
      const originX = innerX + labelLeft + (availW - colsCount * pitch) / 2
      const originY = innerY + labelTop + (availH - rowsCount * pitch) / 2
      for (const m of cfg.yearMatrix.monthColStarts) {
        parts.push(
          `<text x="${(originX + m.col * pitch).toFixed(1)}" y="${(originY - 10).toFixed(1)}" fill="${pal.inkMuted}" font-family="${mono}" font-size="13" font-weight="600">${escapeXml(cfg.copy.monthShort[m.monthIndex])}</text>`,
        )
      }
      for (const cell of cfg.yearMatrix.cells) {
        const cx = originX + cell.col * pitch
        const cy = originY + cell.row * pitch
        const fill =
          cell.status === 'today'
            ? pal.accent
            : cell.status === 'past'
              ? cell.isWeekend
                ? pal.cellWeekendPast
                : pal.cellPast
              : cell.isWeekend
                ? pal.cellWeekendFuture
                : pal.cellFuture
        const strokeAttr =
          cell.status === 'today' ? ` stroke="${pal.ink}" stroke-width="2"` : ''
        parts.push(
          `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="3" fill="${fill}"${strokeAttr} />`,
        )
      }
    }
  } else {
    // Memento Mori SVG
    const life = cfg.life
    const headerH = isPortrait ? 132 : 96
    const footerH = isPortrait ? 86 : 64
    const gridTop = pad + headerH
    const gridBottom = height - pad - footerH
    const gridAvailH = gridBottom - gridTop
    const sidebarW = isPortrait ? 0 : 420
    const gridLeft = pad + 38
    const gridRight = width - pad - (isPortrait ? 0 : sidebarW + 44)
    const gridAvailW = gridRight - gridLeft

    parts.push(
      `<text x="${pad}" y="${pad + 38}" fill="${pal.ink}" font-family="${sans}" font-size="${isPortrait ? 46 : 40}" font-weight="800">MEMENTO MORI</text>`,
    )
    parts.push(
      `<text x="${pad}" y="${pad + (isPortrait ? 70 : 62)}" fill="${pal.inkMuted}" font-family="${mono}" font-size="${isPortrait ? 15 : 14}" font-weight="600">${escapeXml(cfg.copy.posterWeeksSubtitle.replace('{n}', String(life.lifespan)))}</text>`,
    )
    parts.push(
      `<text x="${width - pad}" y="${pad + 38}" text-anchor="end" fill="${pal.accent}" font-family="${mono}" font-size="${isPortrait ? 42 : 38}" font-weight="700">${life.lifeProgressPct.toFixed(1)}%</text>`,
    )
    parts.push(
      `<text x="${width - pad}" y="${pad + (isPortrait ? 68 : 60)}" text-anchor="end" fill="${pal.inkMuted}" font-family="${mono}" font-size="${isPortrait ? 15 : 14}" font-weight="600">${escapeXml(`${formatNumber(life.weeksLived, cfg.locale)} / ${formatNumber(life.totalWeeks, cfg.locale)} WKS · ${life.birth.y}–${life.birth.y + life.lifespan}`)}</text>`,
    )

    const cols = 52
    const rows = life.lifespan
    const quarterGaps = 3
    const decadeGaps = Math.floor((rows - 1) / 10)
    const gapExtraX = isPortrait ? 6 : 5
    const gapExtraY = isPortrait ? 6 : 4
    const pitchX = (gridAvailW - quarterGaps * gapExtraX) / cols
    const pitchY = (gridAvailH - decadeGaps * gapExtraY) / rows
    const pitch = Math.min(pitchX, pitchY)
    const cellSize = Math.max(2, pitch * 0.72)
    const totalGridW = cols * pitch + quarterGaps * gapExtraX
    const totalGridH = rows * pitch + decadeGaps * gapExtraY
    const startX = gridLeft + (gridAvailW - totalGridW) / 2
    const startY = gridTop + (gridAvailH - totalGridH) / 2

    for (let r = 0; r < rows; r++) {
      const dOff = Math.floor(r / 10) * gapExtraY
      const cy = startY + r * pitch + dOff
      if (r % 10 === 0) {
        parts.push(
          `<text x="${(startX - 10).toFixed(1)}" y="${(cy + cellSize / 2 + 4).toFixed(1)}" text-anchor="end" fill="${pal.inkMuted}" font-family="${mono}" font-size="11" font-weight="600">${r}</text>`,
        )
      }
      const chapter = getChapterForAge(r)
      for (let c = 0; c < cols; c++) {
        const qOff = Math.floor(c / 13) * gapExtraX
        const cx = startX + c * pitch + qOff
        const gIdx = r * 52 + c
        const cellMs = life.milestoneByCell.get(gIdx)
        const isCurrent = gIdx === life.currentGlobalWeek
        const isLived = gIdx < life.currentGlobalWeek
        let fill = pal.cellFuture
        let extra = ''
        if (isCurrent) {
          fill = pal.accent
          extra = ` stroke="${pal.ink}" stroke-width="1.5"`
        } else if (cellMs && cellMs.length > 0) {
          fill = cfg.theme === 'eink' ? pal.ink : cellMs[0].milestone.color
          extra = ` stroke="${pal.ink}" stroke-width="1.2"`
        } else if (isLived) {
          fill = cfg.showChapters ? pal.chapters[chapter] : pal.cellPast
        }
        parts.push(
          `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${cellSize.toFixed(1)}" height="${cellSize.toFixed(1)}" fill="${fill}"${extra} />`,
        )
      }
    }

    if (!isPortrait) {
      const sx = width - pad - sidebarW
      let sy = gridTop
      parts.push(
        `<rect x="${sx}" y="${sy}" width="${sidebarW}" height="200" rx="8" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1" />`,
      )
      const statRows = [
        [cfg.copy.statWeeksLived, formatNumber(life.weeksLived, cfg.locale)],
        [cfg.copy.statWeeksRemaining, formatNumber(life.weeksRemaining, cfg.locale)],
        [cfg.copy.statDaysLived, formatNumber(life.daysLived, cfg.locale)],
        [
          cfg.copy.statNextMilestone,
          `${formatNumber(life.nextRoundDay.targetDays, cfg.locale)} (${life.nextRoundDay.dateYmd})`,
        ],
      ]
      statRows.forEach(([k, v], i) => {
        const ry = sy + 36 + i * 42
        parts.push(
          `<text x="${sx + 20}" y="${ry}" fill="${pal.inkMuted}" font-family="${mono}" font-size="13" font-weight="600">${escapeXml(k.toUpperCase())}</text>`,
        )
        parts.push(
          `<text x="${sx + sidebarW - 20}" y="${ry}" text-anchor="end" fill="${pal.ink}" font-family="${mono}" font-size="17" font-weight="700">${escapeXml(v)}</text>`,
        )
      })
      sy += 224

      if (cfg.showChapters) {
        parts.push(
          `<rect x="${sx}" y="${sy}" width="${sidebarW}" height="210" rx="8" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1" />`,
        )
        parts.push(
          `<text x="${sx + 20}" y="${sy + 32}" fill="${pal.inkMuted}" font-family="${mono}" font-size="13" font-weight="600">${escapeXml(cfg.copy.chaptersToggle.toUpperCase())}</text>`,
        )
        CHAPTER_DEFS.forEach((ch, idx) => {
          const cy = sy + 52 + idx * 30
          parts.push(
            `<rect x="${sx + 20}" y="${cy}" width="14" height="14" fill="${pal.chapters[ch.id]}" />`,
          )
          parts.push(
            `<text x="${sx + 44}" y="${cy + 12}" fill="${pal.ink}" font-family="${sans}" font-size="14" font-weight="600">${escapeXml(cfg.copy.chapters[ch.id].name)}</text>`,
          )
          parts.push(
            `<text x="${sx + sidebarW - 20}" y="${cy + 12}" text-anchor="end" fill="${pal.inkMuted}" font-family="${mono}" font-size="13" font-weight="500">${escapeXml(cfg.copy.chapters[ch.id].range)}</text>`,
          )
        })
        sy += 234
      }

      if (life.milestones.length > 0) {
        const remH = Math.max(120, gridBottom - sy)
        parts.push(
          `<rect x="${sx}" y="${sy}" width="${sidebarW}" height="${remH}" rx="8" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1" />`,
        )
        parts.push(
          `<text x="${sx + 20}" y="${sy + 32}" fill="${pal.inkMuted}" font-family="${mono}" font-size="13" font-weight="600">${escapeXml(cfg.copy.milestonesTitle.toUpperCase())}</text>`,
        )
        const maxItems = Math.max(1, Math.floor((remH - 54) / 36))
        life.milestones.slice(0, maxItems).forEach((m, idx) => {
          const my = sy + 52 + idx * 36
          const mColor = cfg.theme === 'eink' ? pal.ink : m.milestone.color
          const clipped =
            m.displayTitle.length > 22
              ? `${m.displayTitle.slice(0, 21)}…`
              : m.displayTitle
          parts.push(
            `<rect x="${sx + 20}" y="${my}" width="12" height="12" fill="${mColor}" />`,
          )
          parts.push(
            `<text x="${sx + 42}" y="${my + 11}" fill="${pal.ink}" font-family="${sans}" font-size="14" font-weight="600">${escapeXml(clipped)}</text>`,
          )
          parts.push(
            `<text x="${sx + sidebarW - 20}" y="${my + 11}" text-anchor="end" fill="${pal.inkMuted}" font-family="${mono}" font-size="12" font-weight="500">${escapeXml(m.milestone.date)}</text>`,
          )
        })
      }
    } else if (cfg.showChapters) {
      const legY = gridBottom + 20
      const itemW = (width - pad * 2) / CHAPTER_DEFS.length
      CHAPTER_DEFS.forEach((ch, idx) => {
        const lx = pad + idx * itemW
        parts.push(
          `<rect x="${lx.toFixed(1)}" y="${legY - 8}" width="12" height="12" fill="${pal.chapters[ch.id]}" />`,
        )
        parts.push(
          `<text x="${(lx + 18).toFixed(1)}" y="${legY + 2}" fill="${pal.inkMuted}" font-family="${sans}" font-size="12" font-weight="600">${escapeXml(`${cfg.copy.chapters[ch.id].name} (${cfg.copy.chapters[ch.id].range})`)}</text>`,
        )
      })
    }
  }

  parts.push(
    `<text x="${pad}" y="${height - pad * 0.65}" fill="${pal.inkMuted}" font-family="${mono}" font-size="14" font-weight="600">${escapeXml(cfg.motto || cfg.copy.defaultMotto)}</text>`,
  )
  parts.push(
    `<text x="${width - pad}" y="${height - pad * 0.65}" text-anchor="end" fill="${pal.inkMuted}" font-family="${mono}" font-size="14" font-weight="600">${escapeXml(`${cfg.snapshot.todayYmd} · PANETOOL`)}</text>`,
  )
  parts.push('</svg>')
  return parts.join('\n')
}

// ============================================================================
// Interactive HiDPI Canvas for Memento Mori Life-in-Weeks Grid
// ============================================================================

interface LifeWeeksCanvasProps {
  life: LifeModel
  showChapters: boolean
  copy: ToolCopy
  pinnedGlobalWeek: number | null
  onHoverChange: (info: HoveredWeekInfo | null) => void
  onSelectWeek: (info: HoveredWeekInfo) => void
}

function LifeWeeksCanvas({
  life,
  showChapters,
  copy,
  pinnedGlobalWeek,
  onHoverChange,
  onSelectWeek,
}: LifeWeeksCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [containerWidth, setContainerWidth] = useState(760)
  const [themeTick, setThemeTick] = useState(0)
  const [hoveredCell, setHoveredCell] = useState<{ age: number; week: number } | null>(null)

  // Observe container resize
  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = () => {
      const w = Math.floor(el.clientWidth)
      if (w > 120) setContainerWidth(w)
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  // Observe PaneTool theme / color mode changes so canvas always stays theme-native
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() => {
      setThemeTick((t) => t + 1)
    })
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-color-mode', 'class', 'style'],
    })
    return () => obs.disconnect()
  }, [])

  // Compute crisp grid geometry
  const layout = useMemo(() => {
    const cols = 52
    const rows = life.lifespan
    const leftPad = 36
    const rightPad = 12
    const topPad = 24
    const bottomPad = 12
    const qGap = 5
    const dGap = 6
    const usableW = Math.max(360, containerWidth - leftPad - rightPad)
    const pitch = Math.max(6, Math.floor((usableW - qGap * 3) / cols))
    const cellSize = Math.max(4, pitch - 2)
    const totalW = leftPad + cols * pitch + qGap * 3 + rightPad
    const totalH =
      topPad + rows * pitch + Math.floor((rows - 1) / 10) * dGap + bottomPad
    return {
      cols,
      rows,
      leftPad,
      topPad,
      qGap,
      dGap,
      pitch,
      cellSize,
      totalW,
      totalH,
    }
  }, [containerWidth, life.lifespan])

  // Draw HiDPI canvas
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(layout.totalW * dpr)
    canvas.height = Math.round(layout.totalH * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const cs = getComputedStyle(wrap)
    const isDark =
      document.documentElement.getAttribute('data-color-mode') === 'dark'
    const cSurface = cs.getPropertyValue('--pt-surface-elevated').trim() || '#f2ead8'
    const cSurfaceAlt = cs.getPropertyValue('--pt-surface-alt').trim() || '#ddd0b7'
    const cInk = cs.getPropertyValue('--pt-ink').trim() || '#1e2124'
    const cInkMuted = cs.getPropertyValue('--pt-ink-muted').trim() || '#696154'
    const cAccent = cs.getPropertyValue('--pt-accent').trim() || '#a83a26'
    const cAccent2 = cs.getPropertyValue('--pt-accent-2').trim() || '#1d354f'
    const cBorderSubtle =
      cs.getPropertyValue('--pt-border-subtle').trim() || 'rgba(30,33,36,0.22)'

    ctx.fillStyle = cSurface
    ctx.fillRect(0, 0, layout.totalW, layout.totalH)

    // Column headers (1, 13, 26, 39, 52)
    ctx.fillStyle = cInkMuted
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    for (const num of [1, 13, 26, 39, 52]) {
      const c = num - 1
      const x =
        layout.leftPad + c * layout.pitch + Math.floor(c / 13) * layout.qGap + layout.cellSize / 2
      ctx.fillText(`W${num}`, x, layout.topPad - 6)
    }

    // Top-left age label
    ctx.textAlign = 'right'
    ctx.fillText(copy.decadeAxis, layout.leftPad - 8, layout.topPad - 6)

    // Rows & cells
    ctx.textBaseline = 'middle'
    for (let r = 0; r < layout.rows; r++) {
      const y =
        layout.topPad + r * layout.pitch + Math.floor(r / 10) * layout.dGap

      if (r % 5 === 0) {
        ctx.fillStyle = r % 10 === 0 ? cInk : cInkMuted
        ctx.font =
          r % 10 === 0
            ? '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
            : '500 9px ui-monospace, SFMono-Regular, Menlo, monospace'
        ctx.textAlign = 'right'
        ctx.fillText(String(r), layout.leftPad - 8, y + layout.cellSize / 2)
      }

      const chapter = getChapterForAge(r)
      const chapterDef = CHAPTER_DEFS.find((d) => d.id === chapter)!
      const chapterColor = isDark ? chapterDef.darkColor : chapterDef.lightColor

      for (let c = 0; c < layout.cols; c++) {
        const x =
          layout.leftPad + c * layout.pitch + Math.floor(c / 13) * layout.qGap
        const gIdx = r * 52 + c
        const cellMs = life.milestoneByCell.get(gIdx)
        const isCurrent = gIdx === life.currentGlobalWeek
        const isLived = gIdx < life.currentGlobalWeek
        const isHovered =
          hoveredCell !== null && hoveredCell.age === r && hoveredCell.week === c
        const isPinned = pinnedGlobalWeek === gIdx

        if (isCurrent) {
          ctx.fillStyle = cAccent
          ctx.fillRect(x, y, layout.cellSize, layout.cellSize)
          ctx.strokeStyle = cInk
          ctx.lineWidth = 1.5
          ctx.strokeRect(x - 1, y - 1, layout.cellSize + 2, layout.cellSize + 2)
        } else if (cellMs && cellMs.length > 0) {
          ctx.fillStyle = cellMs[0].milestone.color
          ctx.fillRect(x, y, layout.cellSize, layout.cellSize)
          ctx.strokeStyle = cInk
          ctx.lineWidth = 1.25
          ctx.strokeRect(x - 0.5, y - 0.5, layout.cellSize + 1, layout.cellSize + 1)
        } else if (isLived) {
          ctx.fillStyle = showChapters ? chapterColor : cAccent2
          ctx.fillRect(x, y, layout.cellSize, layout.cellSize)
        } else {
          ctx.fillStyle = cSurfaceAlt
          ctx.fillRect(x, y, layout.cellSize, layout.cellSize)
          if (layout.cellSize >= 6) {
            ctx.strokeStyle = cBorderSubtle
            ctx.lineWidth = 0.5
            ctx.strokeRect(x + 0.25, y + 0.25, layout.cellSize - 0.5, layout.cellSize - 0.5)
          }
        }

        if (isPinned || isHovered) {
          ctx.strokeStyle = isHovered ? cAccent : cInk
          ctx.lineWidth = 2
          ctx.strokeRect(x - 1.5, y - 1.5, layout.cellSize + 3, layout.cellSize + 3)
        }
      }
    }
  }, [layout, life, showChapters, hoveredCell, pinnedGlobalWeek, themeTick, copy.decadeAxis])

  const hitTest = useCallback(
    (clientX: number, clientY: number): HoveredWeekInfo | null => {
      const canvas = canvasRef.current
      if (!canvas) return null
      const rect = canvas.getBoundingClientRect()
      const scaleX = layout.totalW / rect.width
      const scaleY = layout.totalH / rect.height
      const mx = (clientX - rect.left) * scaleX
      const my = (clientY - rect.top) * scaleY

      // Find column
      let foundCol = -1
      for (let c = 0; c < layout.cols; c++) {
        const x =
          layout.leftPad + c * layout.pitch + Math.floor(c / 13) * layout.qGap
        if (mx >= x - 1 && mx <= x + layout.pitch) {
          foundCol = c
          break
        }
      }
      if (foundCol < 0) return null

      // Find row
      let foundRow = -1
      for (let r = 0; r < layout.rows; r++) {
        const y =
          layout.topPad + r * layout.pitch + Math.floor(r / 10) * layout.dGap
        if (my >= y - 1 && my <= y + layout.pitch) {
          foundRow = r
          break
        }
      }
      if (foundRow < 0) return null

      const gIdx = foundRow * 52 + foundCol
      const range = getWeekDateRange(life.birth, foundRow, foundCol)
      const status: HoveredWeekInfo['status'] =
        gIdx < life.currentGlobalWeek
          ? 'lived'
          : gIdx === life.currentGlobalWeek
            ? 'current'
            : 'future'

      return {
        age: foundRow,
        weekInYear: foundCol,
        globalWeek: gIdx + 1,
        startYmd: range.startYmd,
        endYmd: range.endYmd,
        chapter: getChapterForAge(foundRow),
        status,
        milestones: life.milestoneByCell.get(gIdx) ?? [],
      }
    },
    [layout, life],
  )

  return (
    <div ref={wrapRef} className="w-full overflow-x-auto">
      <canvas
        ref={canvasRef}
        style={{
          width: `${layout.totalW}px`,
          height: `${layout.totalH}px`,
        }}
        className="block cursor-crosshair border border-[var(--pt-border-subtle)]"
        onMouseMove={(e) => {
          const hit = hitTest(e.clientX, e.clientY)
          if (hit) {
            setHoveredCell({ age: hit.age, week: hit.weekInYear })
            onHoverChange(hit)
          } else {
            setHoveredCell(null)
            onHoverChange(null)
          }
        }}
        onMouseLeave={() => {
          setHoveredCell(null)
          onHoverChange(null)
        }}
        onClick={(e) => {
          const hit = hitTest(e.clientX, e.clientY)
          if (hit) onSelectWeek(hit)
        }}
      />
    </div>
  )
}

// ============================================================================
// Main Tool Component
// ============================================================================

export function LifeYearProgressTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  // Live clock state (null on SSR & initial hydration pass -> 100% hydration-safe)
  const [weekStart, setWeekStart] = useState<WeekStart>('mon')
  const [barStyle, setBarStyle] = useState<TextBarStyle>('shade')
  const [liveSnapshot, setLiveSnapshot] = useState<CalendarSnapshot | null>(null)

  // Life in Weeks state (SSR-safe defaults, hydrated from localStorage in useEffect)
  const [birthDate, setBirthDate] = useState<string>(DEFAULT_BIRTH_DATE)
  const [lifespan, setLifespan] = useState<number>(DEFAULT_LIFESPAN)
  const [showChapters, setShowChapters] = useState<boolean>(true)
  const [milestones, setMilestones] = useState<LifeMilestone[]>(DEFAULT_MILESTONES)
  const storageHydratedRef = useRef(false)

  // Interactive hover & milestone creation state
  const [hoveredDay, setHoveredDay] = useState<YearDayCell | null>(null)
  const [hoveredWeek, setHoveredWeek] = useState<HoveredWeekInfo | null>(null)
  const [pinnedWeek, setPinnedWeek] = useState<HoveredWeekInfo | null>(null)
  const [newMsTitle, setNewMsTitle] = useState('')
  const [newMsDate, setNewMsDate] = useState('2028-06-15')
  const [newMsColor, setNewMsColor] = useState<string>(MILESTONE_COLORS[0])

  // Poster exporter state
  const [posterKind, setPosterKind] = useState<PosterKind>('year')
  const [posterRatio, setPosterRatio] = useState<PosterRatio>('16:9')
  const [posterTheme, setPosterTheme] = useState<PosterThemeId>('obsidian')
  const [customMotto, setCustomMotto] = useState('')
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)

  // 1. Hydrate persisted preferences from localStorage safely inside useEffect
  useEffect(() => {
    const saved = safeLoadStorage<Partial<PersistedState> | null>(STORAGE_KEY, null)
    if (saved) {
      if (typeof saved.birthDate === 'string' && parseYmd(saved.birthDate)) {
        setBirthDate(saved.birthDate)
      }
      if (
        typeof saved.lifespan === 'number' &&
        saved.lifespan >= 65 &&
        saved.lifespan <= 100
      ) {
        setLifespan(Math.round(saved.lifespan))
      }
      if (typeof saved.showChapters === 'boolean') {
        setShowChapters(saved.showChapters)
      }
      if (saved.weekStart === 'mon' || saved.weekStart === 'sun') {
        setWeekStart(saved.weekStart)
      }
      if (
        saved.barStyle === 'shade' ||
        saved.barStyle === 'block' ||
        saved.barStyle === 'dot'
      ) {
        setBarStyle(saved.barStyle)
      }
      if (Array.isArray(saved.milestones)) {
        const cleaned = saved.milestones.filter(
          (m): m is LifeMilestone =>
            Boolean(m) &&
            typeof m.id === 'string' &&
            typeof m.title === 'string' &&
            typeof m.date === 'string' &&
            typeof m.color === 'string',
        )
        setMilestones(cleaned)
      }
    }
    storageHydratedRef.current = true
  }, [])

  // Persist user preferences after hydration
  useEffect(() => {
    if (!storageHydratedRef.current) return
    const payload: PersistedState = {
      birthDate,
      lifespan,
      showChapters,
      weekStart,
      barStyle,
      milestones,
    }
    safeSaveStorage(STORAGE_KEY, payload)
  }, [birthDate, lifespan, showChapters, weekStart, barStyle, milestones])

  // 2. Live 1-second clock ticker (runs purely on client after mount)
  useEffect(() => {
    const tick = () => {
      setLiveSnapshot(computeCalendarSnapshot(new Date(), weekStart))
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [weekStart])

  const snapshot = liveSnapshot ?? SSR_INITIAL_SNAPSHOT

  // 3. Memoized Year 365/366-Day Matrix (only recomputes on day/year/weekStart change)
  const yearMatrix = useMemo(
    () => buildYearMatrix(snapshot.year, snapshot.dayOfYear, weekStart),
    [snapshot.year, snapshot.dayOfYear, weekStart],
  )

  // 4. Memoized Life in Weeks model (only recomputes when day/birth/lifespan/milestones change)
  const life = useMemo(
    () => computeLifeModel(birthDate, snapshot.todayYmd, lifespan, milestones, copy),
    [birthDate, snapshot.todayYmd, lifespan, milestones, copy],
  )

  // 5. Meter presentation list & copyable text bars
  const meterCards = useMemo(() => {
    const m = snapshot.meters
    const list: Array<{
      metric: MeterMetric
      title: string
      shortKey: string
      featured?: boolean
    }> = [
      {
        metric: m.year,
        title: copy.meterYear,
        shortKey: String(snapshot.year),
        featured: true,
      },
      {
        metric: m.quarter,
        title: copy.meterQuarter,
        shortKey: `Q${snapshot.quarter}`,
      },
      {
        metric: m.month,
        title: copy.meterMonth,
        shortKey: copy.monthNames[snapshot.monthIndex],
      },
      {
        metric: m.week,
        title: copy.meterWeek,
        shortKey: m.week.periodLabel,
      },
      {
        metric: m.day,
        title: copy.meterToday,
        shortKey: copy.meterToday,
      },
    ]

    return list.map((item) => {
      const bar = buildTextProgressBar(item.metric.ratio, barStyle, 16)
      const pctShort = (item.metric.ratio * 100).toFixed(1)
      const textBar = `${item.shortKey}: ${bar} ${pctShort}%`
      return { ...item, textBar }
    })
  }, [snapshot, copy, barStyle])

  const allTextBars = useMemo(
    () => meterCards.map((c) => c.textBar).join('\n'),
    [meterCards],
  )

  // 6. Milestone handlers
  const handleAddMilestone = () => {
    const trimmed = newMsTitle.trim()
    if (!trimmed || !parseYmd(newMsDate)) return
    const next: LifeMilestone = {
      id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      date: newMsDate,
      color: newMsColor,
    }
    setMilestones((prev) => [...prev, next])
    setNewMsTitle('')
  }

  const handleRemoveMilestone = (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id))
  }

  const handleResetLife = () => {
    setBirthDate(DEFAULT_BIRTH_DATE)
    setLifespan(DEFAULT_LIFESPAN)
    setShowChapters(true)
    setMilestones(DEFAULT_MILESTONES)
    setPinnedWeek(null)
  }

  // 7. Live Poster Preview Canvas rendering
  const posterDims = useMemo(
    () => (posterRatio === '16:9' ? { w: 1920, h: 1080 } : { w: 1080, h: 1440 }),
    [posterRatio],
  )

  const posterConfig: PosterRenderConfig = useMemo(
    () => ({
      kind: posterKind,
      ratio: posterRatio,
      theme: posterTheme,
      motto: customMotto.trim() || copy.defaultMotto,
      showChapters,
      weekStart,
      snapshot,
      yearMatrix,
      life,
      copy,
      locale,
    }),
    [
      posterKind,
      posterRatio,
      posterTheme,
      customMotto,
      copy,
      showChapters,
      weekStart,
      snapshot,
      yearMatrix,
      life,
      locale,
    ],
  )

  // Redraw preview canvas (throttled naturally to 1s via snapshot, and crisp at half-res preview)
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const previewScale = 0.5
    const pw = Math.round(posterDims.w * previewScale)
    const ph = Math.round(posterDims.h * previewScale)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    ctx.save()
    ctx.scale(previewScale, previewScale)
    renderPosterToCanvas(ctx, posterDims.w, posterDims.h, posterConfig)
    ctx.restore()
  }, [posterDims, posterConfig])

  const handleExportPng = () => {
    const offscreen = document.createElement('canvas')
    offscreen.width = posterDims.w
    offscreen.height = posterDims.h
    const ctx = offscreen.getContext('2d')
    if (!ctx) return
    renderPosterToCanvas(ctx, posterDims.w, posterDims.h, posterConfig)
    offscreen.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `panetool-${posterKind}-progress-${posterRatio.replace(':', 'x')}-${posterTheme}.png`
      link.click()
      URL.revokeObjectURL(url)
    }, 'image/png')
  }

  const handleExportSvg = () => {
    const svgText = buildPosterSvg(posterDims.w, posterDims.h, posterConfig)
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `panetool-${posterKind}-progress-${posterRatio.replace(':', 'x')}-${posterTheme}.svg`
    link.click()
    URL.revokeObjectURL(url)
  }

  const activeWeekInspector = hoveredWeek ?? pinnedWeek
  const weekdayLabels =
    weekStart === 'mon' ? copy.weekdayShortMon : copy.weekdayShortSun

  // SVG constants for Year Dot Matrix
  const dotPitch = 15
  const dotSize = 11
  const svgLeftPad = 32
  const svgTopPad = 20
  const svgWidth = svgLeftPad + yearMatrix.totalCols * dotPitch + 8
  const svgHeight = svgTopPad + 7 * dotPitch + 6

  return (
    <div className="flex flex-col gap-5">
      {/* =====================================================================
          PANEL 1: LIVE CALENDAR PROGRESS METERS
         ===================================================================== */}
      <ToolPanel
        eyebrow={copy.calendarEyebrow}
        title={copy.calendarTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={snapshot.isLive ? 'accent' : 'neutral'}>
              <Clock className="h-3 w-3" />
              <span>
                {snapshot.isLive
                  ? `${snapshot.todayYmd} · ${snapshot.clockStr}`
                  : copy.syncingBadge}
              </span>
            </ToolBadge>
            <CopyButton value={allTextBars} label={copy.copyAllBars} />
          </div>
        }
      >
        {/* Controls Row */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--pt-border-subtle)] pb-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <ToolField label={copy.weekStartLabel}>
              <div className="inline-flex border border-[var(--pt-border)]">
                <button
                  type="button"
                  onClick={() => setWeekStart('mon')}
                  className={cn(
                    'cursor-pointer px-3 py-1.5 text-xs font-medium transition-colors',
                    weekStart === 'mon'
                      ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]',
                  )}
                >
                  {copy.weekMon}
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStart('sun')}
                  className={cn(
                    'cursor-pointer border-l border-[var(--pt-border)] px-3 py-1.5 text-xs font-medium transition-colors',
                    weekStart === 'sun'
                      ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]',
                  )}
                >
                  {copy.weekSun}
                </button>
              </div>
            </ToolField>

            <ToolField label={copy.barStyleLabel}>
              <ToolSelect
                value={barStyle}
                onChange={(e) => setBarStyle(e.target.value as TextBarStyle)}
                className="py-1.5 text-xs"
              >
                <option value="shade">{copy.barShade}</option>
                <option value="block">{copy.barBlock}</option>
                <option value="dot">{copy.barDot}</option>
              </ToolSelect>
            </ToolField>
          </div>

          <ToolBadge tone={snapshot.isLive ? 'success' : 'neutral'}>
            {snapshot.isLive ? copy.liveBadge : copy.syncingBadge}
          </ToolBadge>
        </div>

        {/* Progress Meter Cards */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {meterCards.map((card) => {
            const pctHigh = (card.metric.ratio * 100).toFixed(4)
            const segments = card.featured ? 28 : 20

            return (
              <div
                key={card.metric.id}
                className={cn(
                  'border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5 sm:p-4',
                  card.featured && 'md:col-span-2',
                )}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="pt-display text-sm font-bold text-[var(--pt-ink)] sm:text-base">
                      {card.title}
                    </span>
                    <ToolBadge tone={card.featured ? 'accent' : 'neutral'}>
                      {card.metric.periodLabel}
                    </ToolBadge>
                  </div>

                  <div
                    className={cn(
                      'pt-mono font-bold tabular-nums tracking-tight text-[var(--pt-accent)]',
                      card.featured ? 'text-2xl sm:text-3xl' : 'text-xl',
                    )}
                  >
                    {pctHigh}%
                  </div>
                </div>

                {/* Segmented Progress Bar */}
                <div
                  className="mt-3 grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))`,
                  }}
                  role="progressbar"
                  aria-valuenow={Number((card.metric.ratio * 100).toFixed(2))}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={card.title}
                >
                  {Array.from({ length: segments }).map((_, segIdx) => {
                    const segStart = segIdx / segments
                    const segEnd = (segIdx + 1) / segments
                    const fill = clamp(
                      (card.metric.ratio - segStart) / (segEnd - segStart),
                      0,
                      1,
                    )
                    return (
                      <div
                        key={segIdx}
                        className={cn(
                          'relative overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
                          card.featured ? 'h-4' : 'h-3',
                        )}
                      >
                        {fill > 0 && (
                          <div
                            className="h-full transition-[width] duration-300"
                            style={{
                              width: `${(fill * 100).toFixed(1)}%`,
                              backgroundColor: card.featured
                                ? 'var(--pt-accent)'
                                : 'var(--pt-accent-2)',
                            }}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Elapsed / Remaining + Copyable Text Bar */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="pt-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--pt-ink-muted)]">
                    <span>
                      {copy.elapsedLabel}:{' '}
                      <strong className="text-[var(--pt-ink)]">
                        {formatDurationCompact(card.metric.elapsedMs, copy)}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      {copy.remainingLabel}:{' '}
                      <strong className="text-[var(--pt-ink)]">
                        {formatDurationCompact(card.metric.remainingMs, copy)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5">
                    <code className="pt-mono text-[11px] text-[var(--pt-ink)]">
                      {card.textBar}
                    </code>
                    <CopyButton value={card.textBar} size="sm" className="!px-1.5 !py-0.5" />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>

      {/* =====================================================================
          PANEL 2: 365/366-DAY YEAR DOT MATRIX
         ===================================================================== */}
      <ToolPanel
        eyebrow={copy.matrixEyebrow}
        title={`${snapshot.year} · ${copy.matrixTitle}`}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="accent2">
              <Calendar className="h-3 w-3" />
              <span>
                {copy.dayOfYearBadge} {snapshot.dayOfYear} / {snapshot.totalDaysInYear}
              </span>
            </ToolBadge>
            <ToolBadge tone="neutral">
              {snapshot.totalDaysInYear - snapshot.dayOfYear} {copy.daysLeftBadge}
            </ToolBadge>
            <ToolBadge tone="neutral">
              {yearMatrix.weekendsRemaining} {copy.weekendsLeftBadge}
            </ToolBadge>
            {snapshot.isLeap && (
              <ToolBadge tone="accent">{copy.leapYearBadge}</ToolBadge>
            )}
          </div>
        }
      >
        {/* Interactive Hover Inspector Strip */}
        <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-1.5 text-xs">
          {hoveredDay ? (
            <div className="pt-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--pt-ink)]">
              <span className="font-bold">{hoveredDay.ymd}</span>
              <span className="text-[var(--pt-ink-muted)]">
                {copy.weekdayShortMon[hoveredDay.weekdayMon0]}
              </span>
              <span>
                #{hoveredDay.dayOfYear} / {snapshot.totalDaysInYear}
              </span>
              <span className="text-[var(--pt-accent)] font-semibold">
                {hoveredDay.yearPct.toFixed(1)}%
              </span>
              <ToolBadge
                tone={
                  hoveredDay.status === 'today'
                    ? 'accent'
                    : hoveredDay.status === 'past'
                      ? 'accent2'
                      : 'neutral'
                }
              >
                {hoveredDay.status === 'today'
                  ? copy.statusToday
                  : hoveredDay.status === 'past'
                    ? copy.statusPast
                    : copy.statusFuture}
              </ToolBadge>
              {hoveredDay.isWeekend && (
                <ToolBadge tone="neutral">{copy.legendWeekend}</ToolBadge>
              )}
            </div>
          ) : (
            <span className="text-[var(--pt-ink-muted)]">{copy.matrixHoverHint}</span>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--pt-ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5"
                style={{ backgroundColor: 'var(--pt-accent-2)' }}
              />
              {copy.legendPast}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 ring-1 ring-[var(--pt-ink)]"
                style={{ backgroundColor: 'var(--pt-accent)' }}
              />
              {copy.legendToday}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]" />
              {copy.legendFuture}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 border border-dashed border-[var(--pt-accent)]"
                style={{ backgroundColor: 'var(--pt-accent-soft)' }}
              />
              {copy.legendWeekend}
            </span>
          </div>
        </div>

        {/* Year 53x7 SVG Matrix */}
        <div className="w-full overflow-x-auto pb-1">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            width={svgWidth}
            height={svgHeight}
            className="mx-auto block max-w-full"
            onMouseLeave={() => setHoveredDay(null)}
          >
            {/* Month labels */}
            {yearMatrix.monthColStarts.map((m) => (
              <text
                key={m.monthIndex}
                x={svgLeftPad + m.col * dotPitch}
                y={13}
                fill="var(--pt-ink-muted)"
                fontSize="10"
                fontFamily="var(--pt-font-mono)"
                fontWeight="600"
              >
                {copy.monthShort[m.monthIndex]}
              </text>
            ))}

            {/* Weekday labels */}
            {weekdayLabels.map((wd, rowIdx) => (
              <text
                key={rowIdx}
                x={svgLeftPad - 6}
                y={svgTopPad + rowIdx * dotPitch + dotSize - 2}
                textAnchor="end"
                fill="var(--pt-ink-muted)"
                fontSize="9"
                fontFamily="var(--pt-font-mono)"
              >
                {wd}
              </text>
            ))}

            {/* 365/366 Day Tiles */}
            {yearMatrix.cells.map((cell) => {
              const x = svgLeftPad + cell.col * dotPitch
              const y = svgTopPad + cell.row * dotPitch
              const isHovered = hoveredDay?.index === cell.index

              let fill = 'var(--pt-surface-alt)'
              let fillOpacity = 1
              let stroke = 'var(--pt-border-subtle)'
              let strokeWidth = 0.75

              if (cell.status === 'today') {
                fill = 'var(--pt-accent)'
                stroke = 'var(--pt-ink)'
                strokeWidth = 1.6
              } else if (cell.status === 'past') {
                fill = cell.isWeekend ? 'var(--pt-accent)' : 'var(--pt-accent-2)'
                fillOpacity = cell.isWeekend ? 0.78 : 0.92
                stroke = 'none'
                strokeWidth = 0
              } else if (cell.isWeekend) {
                fill = 'var(--pt-accent-soft)'
                stroke = 'var(--pt-accent)'
                strokeWidth = 0.65
              }

              if (isHovered) {
                stroke = 'var(--pt-ink)'
                strokeWidth = 1.8
              }

              return (
                <rect
                  key={cell.index}
                  x={x}
                  y={y}
                  width={dotSize}
                  height={dotSize}
                  rx={1.5}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredDay(cell)}
                />
              )
            })}
          </svg>
        </div>
      </ToolPanel>

      {/* =====================================================================
          PANEL 3: MEMENTO MORI — LIFE IN WEEKS
         ===================================================================== */}
      <ToolPanel
        eyebrow={copy.lifeEyebrow}
        title={copy.lifeTitle}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={handleResetLife}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{copy.resetDefaults}</span>
          </ToolButton>
        }
      >
        {/* Life Settings Row */}
        <div className="mb-4 grid grid-cols-1 items-end gap-4 border-b border-[var(--pt-border-subtle)] pb-4 md:grid-cols-3">
          <ToolField label={copy.birthDateLabel}>
            <ToolInput
              type="date"
              value={birthDate}
              min="1900-01-01"
              max="2100-12-31"
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </ToolField>

          <ToolField
            label={copy.lifespanLabel}
            hint={`${lifespan} ${copy.lifespanYearsUnit} · ${formatNumber(lifespan * 52, locale)} W`}
          >
            <div className="flex items-center gap-3 py-1.5">
              <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">65</span>
              <input
                type="range"
                min={65}
                max={100}
                step={1}
                value={lifespan}
                onChange={(e) => setLifespan(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[var(--pt-accent)]"
              />
              <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">100</span>
            </div>
          </ToolField>

          <div className="flex items-center pb-1.5 md:justify-end">
            <ToolToggle
              checked={showChapters}
              onChange={setShowChapters}
              label={copy.chaptersToggle}
            />
          </div>
        </div>

        {/* Rich StatTiles */}
        <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-5">
          <StatTile
            label={copy.statWeeksLived}
            value={formatNumber(life.weeksLived, locale)}
            sub={copy.ofTotalWeeks.replace(
              '{n}',
              formatNumber(life.totalWeeks, locale),
            )}
          />
          <StatTile
            label={copy.statWeeksRemaining}
            value={formatNumber(life.weeksRemaining, locale)}
            sub={`${(100 - life.lifeProgressPct).toFixed(1)}%`}
          />
          <StatTile
            label={copy.statLifeProgress}
            value={`${life.lifeProgressPct.toFixed(2)}%`}
            sub={`${copy.ageLabel} ${life.ageYears} · ${life.birth.y}–${life.birth.y + life.lifespan}`}
          />
          <StatTile
            label={copy.statDaysLived}
            value={formatNumber(life.daysLived, locale)}
            sub={copy.nextDecadeSub
              .replace('{age}', String(life.nextDecade.age))
              .replace('{date}', life.nextDecade.dateYmd)}
          />
          <StatTile
            label={copy.statNextMilestone}
            value={copy.dayNthLabel.replace(
              '{n}',
              formatNumber(life.nextRoundDay.targetDays, locale),
            )}
            sub={`${life.nextRoundDay.dateYmd} · ${copy.inDaysShort.replace(
              '{n}',
              formatNumber(life.nextRoundDay.daysLeft, locale),
            )}`}
          />
        </div>

        {/* Chapter Legend (when enabled) */}
        {showChapters && (
          <div className="mb-3 flex flex-wrap items-center gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-2 text-xs">
            {CHAPTER_DEFS.map((ch) => (
              <div key={ch.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-3 w-3 shrink-0"
                  style={{ backgroundColor: ch.lightColor }}
                />
                <span className="font-medium text-[var(--pt-ink)]">
                  {copy.chapters[ch.id].name}
                </span>
                <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                  ({copy.chapters[ch.id].range})
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Hover / Pinned Week Inspector Bar */}
        <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs">
          {activeWeekInspector ? (
            <>
              <div className="pt-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--pt-ink)]">
                <span className="font-bold text-[var(--pt-accent)]">
                  {copy.ageLabel} {activeWeekInspector.age} · {copy.weekOfYearLabel}
                  {activeWeekInspector.weekInYear + 1}
                </span>
                <span>
                  {copy.globalWeekLabel}
                  {formatNumber(activeWeekInspector.globalWeek, locale)} /{' '}
                  {formatNumber(life.totalWeeks, locale)}
                </span>
                <span className="text-[var(--pt-ink-muted)]">
                  {copy.dateRangeLabel}: {activeWeekInspector.startYmd} →{' '}
                  {activeWeekInspector.endYmd}
                </span>
                <ToolBadge
                  tone={
                    activeWeekInspector.status === 'current'
                      ? 'accent'
                      : activeWeekInspector.status === 'lived'
                        ? 'accent2'
                        : 'neutral'
                  }
                >
                  {activeWeekInspector.status === 'current'
                    ? copy.statusCurrentWeek
                    : activeWeekInspector.status === 'lived'
                      ? copy.statusLived
                      : copy.statusFutureWeek}
                </ToolBadge>
                <ToolBadge tone="neutral">
                  {copy.chapters[activeWeekInspector.chapter].name}
                </ToolBadge>
                {activeWeekInspector.milestones.map((m) => (
                  <ToolBadge key={m.milestone.id} tone="success">
                    <Flag className="h-3 w-3" />
                    <span>{m.displayTitle}</span>
                  </ToolBadge>
                ))}
              </div>
              {pinnedWeek && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setNewMsDate(pinnedWeek.startYmd)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.useWeekDate}</span>
                </ToolButton>
              )}
            </>
          ) : (
            <span className="flex items-center gap-1.5 text-[var(--pt-ink-muted)]">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.weekInspectorHint}</span>
            </span>
          )}
        </div>

        {/* Full Lifespan × 52 Interactive Canvas */}
        <LifeWeeksCanvas
          life={life}
          showChapters={showChapters}
          copy={copy}
          pinnedGlobalWeek={pinnedWeek ? pinnedWeek.globalWeek - 1 : null}
          onHoverChange={setHoveredWeek}
          onSelectWeek={(info) => {
            setPinnedWeek(info)
            setNewMsDate(info.startYmd)
          }}
        />

        {/* Personal Milestones Manager */}
        <div className="mt-5 border-t border-[var(--pt-border-subtle)] pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-[var(--pt-accent)]" />
              <h3 className="pt-display text-sm font-bold text-[var(--pt-ink)]">
                {copy.milestonesTitle}
              </h3>
              <ToolBadge tone="neutral">{life.milestones.length}</ToolBadge>
            </div>
            <span className="text-[11px] text-[var(--pt-ink-muted)]">
              {copy.clickWeekToAdd}
            </span>
          </div>

          {/* Add Milestone Form */}
          <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_170px_auto_auto]">
            <ToolInput
              type="text"
              value={newMsTitle}
              maxLength={48}
              placeholder={copy.milestoneNamePlaceholder}
              onChange={(e) => setNewMsTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddMilestone()
              }}
            />
            <ToolInput
              type="date"
              value={newMsDate}
              min="1900-01-01"
              max="2150-12-31"
              aria-label={copy.milestoneDateLabel}
              onChange={(e) => setNewMsDate(e.target.value)}
            />
            <div className="flex items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5">
              {MILESTONE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  onClick={() => setNewMsColor(c)}
                  className={cn(
                    'h-4 w-4 cursor-pointer transition-transform',
                    newMsColor === c && 'scale-125 ring-2 ring-[var(--pt-ink)]',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <ToolButton
              variant="primary"
              onClick={handleAddMilestone}
              disabled={!newMsTitle.trim() || !parseYmd(newMsDate)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addMilestone}</span>
            </ToolButton>
          </div>

          {/* Milestones List */}
          {life.milestones.length === 0 ? (
            <div className="border border-dashed border-[var(--pt-border-subtle)] px-3 py-4 text-center text-xs text-[var(--pt-ink-muted)]">
              {copy.noMilestones}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {life.milestones.map((item) => {
                const counterText =
                  item.diffDays === 0
                    ? copy.todayShort
                    : item.diffDays > 0
                      ? copy.inDaysShort.replace(
                          '{n}',
                          formatNumber(item.diffDays, locale),
                        )
                      : copy.daysAgoShort.replace(
                          '{n}',
                          formatNumber(Math.abs(item.diffDays), locale),
                        )

                return (
                  <div
                    key={item.milestone.id}
                    className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2"
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                      onClick={() => {
                        if (!item.inGrid) return
                        const range = getWeekDateRange(
                          life.birth,
                          item.ageYears,
                          item.weekInYear,
                        )
                        setPinnedWeek({
                          age: item.ageYears,
                          weekInYear: item.weekInYear,
                          globalWeek: item.globalWeek + 1,
                          startYmd: range.startYmd,
                          endYmd: range.endYmd,
                          chapter: getChapterForAge(item.ageYears),
                          status:
                            item.globalWeek < life.currentGlobalWeek
                              ? 'lived'
                              : item.globalWeek === life.currentGlobalWeek
                                ? 'current'
                                : 'future',
                          milestones: life.milestoneByCell.get(item.globalWeek) ?? [],
                        })
                      }}
                    >
                      <span
                        className="h-3 w-3 shrink-0"
                        style={{ backgroundColor: item.milestone.color }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                          {item.displayTitle}
                        </div>
                        <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                          {item.milestone.date}
                          {item.inGrid
                            ? ` · ${copy.ageLabel} ${item.ageYears} · W${formatNumber(item.globalWeek + 1, locale)}`
                            : ''}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <ToolBadge
                        tone={
                          item.diffDays === 0
                            ? 'accent'
                            : item.diffDays > 0
                              ? 'success'
                              : 'neutral'
                        }
                      >
                        <Hourglass className="h-2.5 w-2.5" />
                        <span>{counterText}</span>
                      </ToolBadge>
                      <button
                        type="button"
                        onClick={() => handleRemoveMilestone(item.milestone.id)}
                        aria-label="Delete milestone"
                        className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </ToolPanel>

      {/* =====================================================================
          PANEL 4: HD POSTER & WALLPAPER CARD EXPORTER
         ===================================================================== */}
      <ToolPanel
        eyebrow={copy.posterEyebrow}
        title={copy.posterTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="primary" size="sm" onClick={handleExportPng}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.exportPng}</span>
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={handleExportSvg}>
              <FileCode2 className="h-3.5 w-3.5" />
              <span>{copy.exportSvg}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_1fr]">
          {/* Exporter Controls */}
          <div className="flex flex-col gap-3.5">
            <ToolField label={copy.posterKindLabel}>
              <ToolSelect
                value={posterKind}
                onChange={(e) => setPosterKind(e.target.value as PosterKind)}
              >
                <option value="year">{copy.posterYearCard}</option>
                <option value="life">{copy.posterLifeCard}</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.posterRatioLabel}>
              <ToolSelect
                value={posterRatio}
                onChange={(e) => setPosterRatio(e.target.value as PosterRatio)}
              >
                <option value="16:9">{copy.ratio169}</option>
                <option value="3:4">{copy.ratio34}</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.posterStyleLabel}>
              <div className="grid grid-cols-2 gap-2">
                {(['obsidian', 'paper', 'blueprint', 'eink'] as const).map((styleId) => {
                  const pal = POSTER_PALETTES[styleId]
                  const active = posterTheme === styleId
                  return (
                    <button
                      key={styleId}
                      type="button"
                      onClick={() => setPosterTheme(styleId)}
                      className={cn(
                        'flex cursor-pointer flex-col gap-1.5 border p-2.5 text-left transition-colors',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-border)]',
                      )}
                    >
                      <div className="flex items-center gap-1">
                        <span
                          className="h-3.5 w-3.5 border border-black/20"
                          style={{ backgroundColor: pal.bg }}
                        />
                        <span
                          className="h-3.5 w-3.5 border border-black/20"
                          style={{ backgroundColor: pal.accent }}
                        />
                        <span
                          className="h-3.5 w-3.5 border border-black/20"
                          style={{ backgroundColor: pal.ink }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold leading-tight text-[var(--pt-ink)]">
                        {copy.styles[styleId]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </ToolField>

            <ToolField label={copy.posterMottoLabel}>
              <ToolInput
                type="text"
                maxLength={70}
                value={customMotto}
                placeholder={copy.defaultMotto}
                onChange={(e) => setCustomMotto(e.target.value)}
              />
            </ToolField>

            <div className="flex flex-wrap gap-2 pt-1">
              <ToolButton
                variant="primary"
                onClick={handleExportPng}
                className="flex-1"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>{copy.exportPng}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                onClick={handleExportSvg}
                className="flex-1"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>{copy.exportSvg}</span>
              </ToolButton>
            </div>
          </div>

          {/* Live HD Poster Preview */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="pt-label flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
                <span>{copy.previewLabel}</span>
              </span>
              <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                {posterDims.w} × {posterDims.h}px
              </span>
            </div>

            <div className="flex items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 sm:p-4">
              <canvas
                ref={previewCanvasRef}
                className={cn(
                  'block border border-[var(--pt-border-subtle)] shadow-sm',
                  posterRatio === '16:9'
                    ? 'w-full max-w-[720px] aspect-[16/9]'
                    : 'w-full max-w-[420px] aspect-[3/4]',
                )}
              />
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
