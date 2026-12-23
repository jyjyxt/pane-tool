import {
  Activity,
  Clock,
  Globe2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type MarketKind = 'all' | 'equity' | 'forex'

interface TradingSession {
  startMin: number // minutes since 00:00 in exchange local timezone
  endMin: number
  kind: 'regular' | 'pre' | 'after'
}

interface MarketSpec {
  id: string
  code: string
  kind: 'equity' | 'forex'
  region: 'americas' | 'europe' | 'asia'
  timeZone: string
  color: string
  name: Record<LocaleId, string>
  city: Record<LocaleId, string>
  /** Regular trading hours in local exchange minutes (supports split morning/afternoon lunch break) */
  sessions: TradingSession[]
  lunchBreak?: [number, number]
}

const MARKETS: MarketSpec[] = [
  {
    id: 'nyse',
    code: 'NYSE / NASDAQ',
    kind: 'equity',
    region: 'americas',
    timeZone: 'America/New_York',
    color: '#f5326f',
    name: {
      en: 'US Equities (NYSE & NASDAQ)',
      'zh-CN': '美股（纽交所 / 纳斯达克）',
      ja: '米国株式（NYSE・NASDAQ）',
    },
    city: { en: 'New York', 'zh-CN': '纽约', ja: 'ニューヨーク' },
    sessions: [
      { startMin: 4 * 60, endMin: 9 * 60 + 30, kind: 'pre' },
      { startMin: 9 * 60 + 30, endMin: 16 * 60, kind: 'regular' },
      { startMin: 16 * 60, endMin: 20 * 60, kind: 'after' },
    ],
  },
  {
    id: 'lse',
    code: 'LSE',
    kind: 'equity',
    region: 'europe',
    timeZone: 'Europe/London',
    color: '#8457ea',
    name: {
      en: 'London Stock Exchange',
      'zh-CN': '伦敦证券交易所',
      ja: 'ロンドン証券取引所',
    },
    city: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' },
    sessions: [{ startMin: 8 * 60, endMin: 16 * 60 + 30, kind: 'regular' }],
  },
  {
    id: 'xetra',
    code: 'XETRA',
    kind: 'equity',
    region: 'europe',
    timeZone: 'Europe/Berlin',
    color: '#6366f1',
    name: {
      en: 'Frankfurt XETRA',
      'zh-CN': '法兰克福 XETRA',
      ja: 'フランクフルト XETRA',
    },
    city: { en: 'Frankfurt', 'zh-CN': '法兰克福', ja: 'フランクフルト' },
    sessions: [{ startMin: 9 * 60, endMin: 17 * 60 + 30, kind: 'regular' }],
  },
  {
    id: 'tse',
    code: 'TSE / JPX',
    kind: 'equity',
    region: 'asia',
    timeZone: 'Asia/Tokyo',
    color: '#10a8cb',
    name: {
      en: 'Tokyo Stock Exchange',
      'zh-CN': '东京证券交易所',
      ja: '東京証券取引所 (JPX)',
    },
    city: { en: 'Tokyo', 'zh-CN': '东京', ja: '東京' },
    sessions: [
      { startMin: 9 * 60, endMin: 11 * 60 + 30, kind: 'regular' },
      { startMin: 12 * 60 + 30, endMin: 15 * 60 + 30, kind: 'regular' },
    ],
    lunchBreak: [11 * 60 + 30, 12 * 60 + 30],
  },
  {
    id: 'hkex',
    code: 'HKEX',
    kind: 'equity',
    region: 'asia',
    timeZone: 'Asia/Hong_Kong',
    color: '#f59e0b',
    name: {
      en: 'Hong Kong Exchange',
      'zh-CN': '香港交易所（港股）',
      ja: '香港証券取引所 (HKEX)',
    },
    city: { en: 'Hong Kong', 'zh-CN': '香港', ja: '香港' },
    sessions: [
      { startMin: 9 * 60 + 30, endMin: 12 * 60, kind: 'regular' },
      { startMin: 13 * 60, endMin: 16 * 60, kind: 'regular' },
    ],
    lunchBreak: [12 * 60, 13 * 60],
  },
  {
    id: 'sse',
    code: 'SSE / SZSE',
    kind: 'equity',
    region: 'asia',
    timeZone: 'Asia/Shanghai',
    color: '#ef4444',
    name: {
      en: 'Shanghai & Shenzhen A-Shares',
      'zh-CN': '沪深 A 股（上交所 / 深交所）',
      ja: '上海・深セン A株',
    },
    city: { en: 'Shanghai', 'zh-CN': '上海', ja: '上海' },
    sessions: [
      { startMin: 9 * 60 + 30, endMin: 11 * 60 + 30, kind: 'regular' },
      { startMin: 13 * 60, endMin: 15 * 60, kind: 'regular' },
    ],
    lunchBreak: [11 * 60 + 30, 13 * 60],
  },
  {
    id: 'sgx',
    code: 'SGX',
    kind: 'equity',
    region: 'asia',
    timeZone: 'Asia/Singapore',
    color: '#14b8a6',
    name: {
      en: 'Singapore Exchange',
      'zh-CN': '新加坡交易所',
      ja: 'シンガポール証券取引所',
    },
    city: { en: 'Singapore', 'zh-CN': '新加坡', ja: 'シンガポール' },
    sessions: [
      { startMin: 9 * 60, endMin: 12 * 60, kind: 'regular' },
      { startMin: 13 * 60, endMin: 17 * 60, kind: 'regular' },
    ],
    lunchBreak: [12 * 60, 13 * 60],
  },
  {
    id: 'asx',
    code: 'ASX',
    kind: 'equity',
    region: 'asia',
    timeZone: 'Australia/Sydney',
    color: '#22c55e',
    name: {
      en: 'Australian Securities Exchange',
      'zh-CN': '澳大利亚证券交易所',
      ja: 'オーストラリア証券取引所',
    },
    city: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' },
    sessions: [{ startMin: 10 * 60, endMin: 16 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-sydney',
    code: 'FX SYD',
    kind: 'forex',
    region: 'asia',
    timeZone: 'Australia/Sydney',
    color: '#0ea5e9',
    name: {
      en: 'Forex · Sydney Session',
      'zh-CN': '外汇 · 悉尼盘',
      ja: 'FX・シドニー市場',
    },
    city: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' },
    sessions: [{ startMin: 8 * 60, endMin: 17 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-tokyo',
    code: 'FX TYO',
    kind: 'forex',
    region: 'asia',
    timeZone: 'Asia/Tokyo',
    color: '#06b6d4',
    name: {
      en: 'Forex · Tokyo Session',
      'zh-CN': '外汇 · 东京盘',
      ja: 'FX・東京市場',
    },
    city: { en: 'Tokyo', 'zh-CN': '东京', ja: '東京' },
    sessions: [{ startMin: 9 * 60, endMin: 18 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-london',
    code: 'FX LDN',
    kind: 'forex',
    region: 'europe',
    timeZone: 'Europe/London',
    color: '#a855f7',
    name: {
      en: 'Forex · London Session',
      'zh-CN': '外汇 · 伦敦盘',
      ja: 'FX・ロンドン市場',
    },
    city: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' },
    sessions: [{ startMin: 8 * 60, endMin: 17 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-ny',
    code: 'FX NYC',
    kind: 'forex',
    region: 'americas',
    timeZone: 'America/New_York',
    color: '#ec4899',
    name: {
      en: 'Forex · New York Session',
      'zh-CN': '外汇 · 纽约盘',
      ja: 'FX・ニューヨーク市場',
    },
    city: { en: 'New York', 'zh-CN': '纽约', ja: 'ニューヨーク' },
    sessions: [{ startMin: 8 * 60, endMin: 17 * 60, kind: 'regular' }],
  },
]

const DISPLAY_TIMEZONES = [
  'local',
  'UTC',
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
]

interface ZonedParts {
  weekday: number // 0 Sun .. 6 Sat
  hour: number
  minute: number
  second: number
  totalMin: number
  timeStr: string
  shortTz: string
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  })
  const parts = dtf.formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value || ''
  const weekday = WEEKDAY_MAP[get('weekday')] ?? 1
  const hour = Number(get('hour')) || 0
  const minute = Number(get('minute')) || 0
  const second = Number(get('second')) || 0
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    weekday,
    hour,
    minute,
    second,
    totalMin: hour * 60 + minute,
    timeStr: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
    shortTz: get('timeZoneName') || timeZone,
  }
}

function getOffsetDiffMinutes(date: Date, fromTz: string, toTz: string): number {
  const tzOffsetMin = (tz: string) => {
    const p = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)
    const val = (t: string) => Number(p.find((x) => x.type === t)?.value || 0)
    const asUtc = Date.UTC(val('year'), val('month') - 1, val('day'), val('hour'), val('minute'))
    return Math.round((asUtc - date.getTime()) / 60000)
  }
  return tzOffsetMin(toTz) - tzOffsetMin(fromTz)
}

function formatMinHHMM(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  const hh = Math.floor(m / 60)
  const mm = m % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

function formatCountdown(mins: number): string {
  const total = Math.max(0, Math.round(mins))
  const d = Math.floor(total / 1440)
  const h = Math.floor((total % 1440) / 60)
  const m = total % 60
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

type MarketStatus = 'open' | 'lunch' | 'pre' | 'after' | 'closed'

interface EvaluatedMarket {
  spec: MarketSpec
  local: ZonedParts
  status: MarketStatus
  nextChangeLabel: string
  countdownMin: number
  /** Mapped regular session segments in [0, 1440] of displayTz */
  displayBars: Array<{ startMin: number; endMin: number; kind: 'regular' | 'pre' | 'after' }>
  regularDisplayLabel: string
}

function mapIntervalToDisplayDay(
  startMin: number,
  endMin: number,
  offsetDiffMin: number,
): Array<[number, number]> {
  const s = startMin + offsetDiffMin
  const e = endMin + offsetDiffMin
  const intervals: Array<[number, number]> = []
  // Project into [0, 1440] wrapping around midnight
  for (const shift of [-1440, 0, 1440]) {
    const a = Math.max(0, s + shift)
    const b = Math.min(1440, e + shift)
    if (b > a) intervals.push([a, b])
  }
  return intervals
}

function evaluateMarket(spec: MarketSpec, now: Date, displayTz: string): EvaluatedMarket {
  const local = getZonedParts(now, spec.timeZone)
  const isWeekend = local.weekday === 0 || local.weekday === 6
  const m = local.totalMin
  const regSessions = spec.sessions.filter((s) => s.kind === 'regular')
  const firstOpen = regSessions[0].startMin

  let status: MarketStatus = 'closed'
  let nextChangeLabel = 'opens'
  let countdownMin = 0

  if (!isWeekend) {
    const activeReg = regSessions.find((s) => m >= s.startMin && m < s.endMin)
    const activePre = spec.sessions.find((s) => s.kind === 'pre' && m >= s.startMin && m < s.endMin)
    const activeAfter = spec.sessions.find((s) => s.kind === 'after' && m >= s.startMin && m < s.endMin)
    const inLunch = spec.lunchBreak && m >= spec.lunchBreak[0] && m < spec.lunchBreak[1]

    if (activeReg) {
      status = 'open'
      nextChangeLabel = 'closes'
      countdownMin = activeReg.endMin - m
    } else if (inLunch && spec.lunchBreak) {
      status = 'lunch'
      nextChangeLabel = 'resumes'
      countdownMin = spec.lunchBreak[1] - m
    } else if (activePre) {
      status = 'pre'
      nextChangeLabel = 'opens'
      countdownMin = firstOpen - m
    } else if (activeAfter) {
      status = 'after'
      nextChangeLabel = 'opens'
      const daysUntilNext = local.weekday === 5 ? 3 : 1
      countdownMin = daysUntilNext * 1440 - m + firstOpen
    } else if (m < firstOpen) {
      status = 'closed'
      nextChangeLabel = 'opens'
      countdownMin = firstOpen - m
    } else {
      status = 'closed'
      nextChangeLabel = 'opens'
      const daysUntilNext = local.weekday === 5 ? 3 : 1
      countdownMin = daysUntilNext * 1440 - m + firstOpen
    }
  } else {
    status = 'closed'
    nextChangeLabel = 'opens'
    const daysToMon = local.weekday === 6 ? 2 : 1
    countdownMin = daysToMon * 1440 - m + firstOpen
  }

  const offsetDiff = getOffsetDiffMinutes(now, spec.timeZone, displayTz)
  const displayBars: EvaluatedMarket['displayBars'] = []
  for (const s of spec.sessions) {
    for (const [a, b] of mapIntervalToDisplayDay(s.startMin, s.endMin, offsetDiff)) {
      displayBars.push({ startMin: a, endMin: b, kind: s.kind })
    }
  }

  const regularDisplayLabel = regSessions
    .map(
      (s) =>
        `${formatMinHHMM(s.startMin + offsetDiff)}–${formatMinHHMM(s.endMin + offsetDiff)}`,
    )
    .join(' / ')

  return {
    spec,
    local,
    status,
    nextChangeLabel,
    countdownMin,
    displayBars,
    regularDisplayLabel,
  }
}

const COPY: Record<
  LocaleId,
  {
    controlsEyebrow: string
    controlsTitle: string
    tzLabel: string
    localTzLabel: string
    filterAll: string
    filterEquity: string
    filterForex: string
    liveBtn: string
    simBtn: string
    resetNow: string
    scrubberLabel: string
    timelineEyebrow: string
    timelineTitle: string
    overlapNote: string
    cardsEyebrow: string
    cardsTitle: string
    statusOpen: string
    statusLunch: string
    statusPre: string
    statusAfter: string
    statusClosed: string
    opensIn: string
    closesIn: string
    resumesIn: string
    localHoursLabel: string
    exchangeClock: string
    statOpenNow: string
    statOverlap: string
    statDisplayClock: string
    statActivePeak: string
    peakQuiet: string
    peakModerate: string
    peakHigh: string
    copySchedule: string
  }
> = {
  en: {
    controlsEyebrow: 'DST-Aware Global Clock',
    controlsTitle: 'Timezone, Filter & Time-Shift Simulator',
    tzLabel: 'Display Timezone',
    localTzLabel: 'Browser Local Timezone',
    filterAll: 'All Markets (12)',
    filterEquity: 'Equities (8)',
    filterForex: 'Forex Sessions (4)',
    liveBtn: 'Live Clock',
    simBtn: 'Simulate Time',
    resetNow: 'Back to Now',
    scrubberLabel: 'Time-Shift Scrubber (inspect what is open at any hour of the day)',
    timelineEyebrow: '24-Hour Session Overlap Map',
    timelineTitle: 'Visual Trading Hours & Liquidity Overlap',
    overlapNote: 'Brighter density curve at the bottom highlights multi-market golden overlap windows (e.g. London × New York).',
    cardsEyebrow: 'Live Exchange Board',
    cardsTitle: 'Exchange Status & Countdowns',
    statusOpen: 'OPEN',
    statusLunch: 'LUNCH BREAK',
    statusPre: 'PRE-MARKET',
    statusAfter: 'AFTER-HOURS',
    statusClosed: 'CLOSED',
    opensIn: 'Opens in',
    closesIn: 'Closes in',
    resumesIn: 'Resumes in',
    localHoursLabel: 'Hours in your TZ',
    exchangeClock: 'Exchange local',
    statOpenNow: 'Open Now',
    statOverlap: 'Overlap Level',
    statDisplayClock: 'Display Clock',
    statActivePeak: 'Busiest Hour',
    peakQuiet: 'Quiet',
    peakModerate: 'Active',
    peakHigh: 'Golden Overlap',
    copySchedule: 'Copy Schedule',
  },
  'zh-CN': {
    controlsEyebrow: '自动适配夏令时 / 冬令时',
    controlsTitle: '时区切换、市场筛选与时间推演',
    tzLabel: '展示参考时区',
    localTzLabel: '浏览器本地时区',
    filterAll: '全部市场 (12)',
    filterEquity: '全球股市 (8)',
    filterForex: '外汇盘口 (4)',
    liveBtn: '实时模式',
    simBtn: '模拟任意时刻',
    resetNow: '回到当前时刻',
    scrubberLabel: '24 小时时间滑块（拖动查看任意时刻全球哪些市场正在开盘）',
    timelineEyebrow: '24 小时开盘与重叠图谱',
    timelineTitle: '全球交易时段甘特图 & 黄金重叠窗口',
    overlapNote: '底部热度条越高表示同一时刻重叠开盘的市场越多（如欧洲 × 美股重叠峰值、亚太开盘窗口）。',
    cardsEyebrow: '全球交易所实时看板',
    cardsTitle: '开闭市状态、午休与倒计时',
    statusOpen: '交易中',
    statusLunch: '午间休市',
    statusPre: '盘前交易',
    statusAfter: '盘后交易',
    statusClosed: '已休市',
    opensIn: '距开盘',
    closesIn: '距收盘',
    resumesIn: '距午后复盘',
    localHoursLabel: '参考时区时段',
    exchangeClock: '交易所当地时间',
    statOpenNow: '当前开盘',
    statOverlap: '流动性热度',
    statDisplayClock: '参考时区时钟',
    statActivePeak: '最繁忙重叠时段',
    peakQuiet: '清淡',
    peakModerate: '活跃',
    peakHigh: '黄金重叠',
    copySchedule: '复制开闭市表',
  },
  ja: {
    controlsEyebrow: 'サマータイム自動対応',
    controlsTitle: 'タイムゾーン切替＆時刻シミュレーター',
    tzLabel: '表示タイムゾーン',
    localTzLabel: 'ブラウザのローカル時刻',
    filterAll: 'すべて (12)',
    filterEquity: '株式市場 (8)',
    filterForex: 'FX セッション (4)',
    liveBtn: 'リアルタイム',
    simBtn: '時刻シミュレーション',
    resetNow: '現在時刻へ戻す',
    scrubberLabel: '24時間スライダー（任意の時刻に開いている市場を確認）',
    timelineEyebrow: '24時間セッション重複マップ',
    timelineTitle: '世界市場タイムライン＆重複ピーク',
    overlapNote: '下部の密度バーは同時開場している市場数（ロンドン×NYなどの高流動性時間帯）を可視化します。',
    cardsEyebrow: 'ライブ取引所ボード',
    cardsTitle: '開場ステータス・昼休み・カウントダウン',
    statusOpen: '開場中',
    statusLunch: '昼休み',
    statusPre: 'プレ市場',
    statusAfter: '時間外',
    statusClosed: '休場',
    opensIn: '開場まで',
    closesIn: '閉場まで',
    resumesIn: '後場再開まで',
    localHoursLabel: '表示TZの取引時間',
    exchangeClock: '現地時刻',
    statOpenNow: '開場中の市場',
    statOverlap: '重複レベル',
    statDisplayClock: '表示クロック',
    statActivePeak: '最多重複時間帯',
    peakQuiet: '静穏',
    peakModerate: '活発',
    peakHigh: 'ゴールデン重複',
    copySchedule: '時間表をコピー',
  },
}

export function MarketHoursClockTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const browserTz = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    [],
  )
  const [selectedTz, setSelectedTz] = useState<string>('local')
  const [filterKind, setFilterKind] = useState<MarketKind>('all')
  const [isLive, setIsLive] = useState(true)
  const [nowTs, setNowTs] = useState(() => Date.now())
  const [simOffsetMin, setSimOffsetMin] = useState(0)

  useEffect(() => {
    if (!isLive) return
    const timer = window.setInterval(() => setNowTs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isLive])

  const displayTz = selectedTz === 'local' ? browserTz : selectedTz
  const effectiveDate = useMemo(
    () => new Date(nowTs + (isLive ? 0 : simOffsetMin * 60000)),
    [nowTs, isLive, simOffsetMin],
  )
  const displayParts = useMemo(
    () => getZonedParts(effectiveDate, displayTz),
    [effectiveDate, displayTz],
  )

  const filteredMarkets = useMemo(
    () =>
      MARKETS.filter((m) => (filterKind === 'all' ? true : m.kind === filterKind)),
    [filterKind],
  )

  const evaluated = useMemo(
    () => filteredMarkets.map((m) => evaluateMarket(m, effectiveDate, displayTz)),
    [filteredMarkets, effectiveDate, displayTz],
  )

  const openCount = useMemo(
    () => evaluated.filter((e) => e.status === 'open').length,
    [evaluated],
  )

  // Compute 48 half-hour overlap density buckets across the 24h display day
  const overlapBuckets = useMemo(() => {
    const counts = new Array<number>(48).fill(0)
    for (const item of evaluated) {
      for (const bar of item.displayBars) {
        if (bar.kind !== 'regular') continue
        for (let b = 0; b < 48; b++) {
          const mid = b * 30 + 15
          if (mid >= bar.startMin && mid < bar.endMin) counts[b]++
        }
      }
    }
    return counts
  }, [evaluated])

  const maxOverlap = Math.max(1, ...overlapBuckets)
  const peakBucketIdx = overlapBuckets.indexOf(maxOverlap)
  const peakRangeText = `${formatMinHHMM(peakBucketIdx * 30)}–${formatMinHHMM(peakBucketIdx * 30 + 60)}`

  const overlapLabel =
    openCount >= 4 ? copy.peakHigh : openCount >= 2 ? copy.peakModerate : copy.peakQuiet

  const scheduleSummary = useMemo(() => {
    const lines = [`Global Market Hours (${displayTz}) — ${displayParts.timeStr}`]
    for (const e of evaluated) {
      lines.push(
        `${e.spec.code.padEnd(13)} | ${e.spec.name[locale]} | ${e.regularDisplayLabel} (${displayParts.shortTz}) | ${e.status.toUpperCase()}`,
      )
    }
    return lines.join('\n')
  }, [displayTz, displayParts, evaluated, locale])

  const statusBadge = (status: MarketStatus) => {
    if (status === 'open') return <ToolBadge tone="success">{copy.statusOpen}</ToolBadge>
    if (status === 'lunch') return <ToolBadge tone="accent2">{copy.statusLunch}</ToolBadge>
    if (status === 'pre') return <ToolBadge tone="accent">{copy.statusPre}</ToolBadge>
    if (status === 'after') return <ToolBadge tone="accent2">{copy.statusAfter}</ToolBadge>
    return <ToolBadge tone="neutral">{copy.statusClosed}</ToolBadge>
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statDisplayClock}
          value={displayParts.timeStr}
          sub={displayTz}
        />
        <StatTile
          label={copy.statOpenNow}
          value={`${openCount} / ${evaluated.length}`}
        />
        <StatTile label={copy.statOverlap} value={overlapLabel} />
        <StatTile
          label={copy.statActivePeak}
          value={peakRangeText}
          sub={`${maxOverlap} concurrent`}
        />
      </div>

      <ToolPanel
        eyebrow={copy.controlsEyebrow}
        title={copy.controlsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <CopyButton value={scheduleSummary} label={copy.copySchedule} />
            <ToolButton
              variant={isLive ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                if (isLive) {
                  setIsLive(false)
                } else {
                  setIsLive(true)
                  setSimOffsetMin(0)
                  setNowTs(Date.now())
                }
              }}
            >
              {isLive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {copy.liveBtn}
            </ToolButton>
            {!isLive && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSimOffsetMin(0)
                  setIsLive(true)
                  setNowTs(Date.now())
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {copy.resetNow}
              </ToolButton>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <ToolField label={copy.tzLabel} className="md:col-span-5">
            <ToolSelect value={selectedTz} onChange={(e) => setSelectedTz(e.target.value)}>
              {DISPLAY_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz === 'local' ? `${copy.localTzLabel} (${browserTz})` : tz}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <div className="flex flex-wrap items-end gap-1.5 md:col-span-7">
            {(
              [
                ['all', copy.filterAll],
                ['equity', copy.filterEquity],
                ['forex', copy.filterForex],
              ] as const
            ).map(([k, label]) => (
              <ToolButton
                key={k}
                variant={filterKind === k ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setFilterKind(k)}
              >
                {label}
              </ToolButton>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[var(--pt-ink)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              {copy.scrubberLabel}
            </span>
            <span className="pt-mono font-bold text-[var(--pt-accent)]">
              {isLive
                ? `LIVE · ${displayParts.timeStr}`
                : `${simOffsetMin >= 0 ? '+' : ''}${(simOffsetMin / 60).toFixed(1)}h · ${displayParts.timeStr}`}
            </span>
          </div>
          <input
            type="range"
            min={-720}
            max={720}
            step={15}
            value={isLive ? 0 : simOffsetMin}
            onChange={(e) => {
              setIsLive(false)
              setSimOffsetMin(Number(e.target.value))
            }}
            className="w-full accent-[var(--pt-accent)]"
          />
          <div className="pt-mono mt-1 flex justify-between text-[0.75rem] text-[var(--pt-ink-muted)]">
            <span>-12h</span>
            <span>-6h</span>
            <span>NOW</span>
            <span>+6h</span>
            <span>+12h</span>
          </div>
        </div>
      </ToolPanel>

      {/* 24-Hour Timeline Visualization */}
      <ToolPanel eyebrow={copy.timelineEyebrow} title={copy.timelineTitle}>
        <div className="overflow-x-auto">
          <div className="min-w-[640px] space-y-2">
            {/* Hour ruler */}
            <div className="grid grid-cols-[150px_1fr] items-center gap-3">
              <div className="pt-label flex items-center gap-1">
                <Globe2 className="h-3.5 w-3.5" /> {displayParts.shortTz}
              </div>
              <div className="relative h-5">
                {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
                  <span
                    key={h}
                    style={{ left: `${(h / 24) * 100}%` }}
                    className="pt-mono absolute -translate-x-1/2 text-[0.75rem] text-[var(--pt-ink-muted)]"
                  >
                    {String(h).padStart(2, '0')}
                  </span>
                ))}
              </div>
            </div>

            {/* Market tracks */}
            <div className="relative space-y-1.5">
              {evaluated.map((item) => (
                <div
                  key={item.spec.id}
                  className="grid grid-cols-[150px_1fr] items-center gap-3"
                >
                  <div className="flex items-center justify-between gap-1 truncate text-xs">
                    <span className="truncate font-semibold text-[var(--pt-ink)]">
                      {item.spec.code}
                    </span>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          item.status === 'open'
                            ? 'var(--pt-success)'
                            : item.status === 'lunch'
                              ? 'var(--pt-accent-2)'
                              : 'var(--pt-border-strong)',
                      }}
                    />
                  </div>
                  <div className="relative h-6 overflow-hidden rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                    {/* Vertical 3h gridlines */}
                    {[3, 6, 9, 12, 15, 18, 21].map((h) => (
                      <div
                        key={h}
                        style={{ left: `${(h / 24) * 100}%` }}
                        className="pointer-events-none absolute top-0 bottom-0 w-px bg-[var(--pt-border)] opacity-45"
                      />
                    ))}

                    {item.displayBars.map((bar, idx) => (
                      <div
                        key={idx}
                        style={{
                          left: `${(bar.startMin / 1440) * 100}%`,
                          width: `${((bar.endMin - bar.startMin) / 1440) * 100}%`,
                          backgroundColor: item.spec.color,
                          opacity: bar.kind === 'regular' ? 0.85 : 0.28,
                        }}
                        title={`${item.spec.code}: ${formatMinHHMM(bar.startMin)}–${formatMinHHMM(bar.endMin)} (${bar.kind})`}
                        className="absolute top-1 bottom-1 rounded-sm"
                      />
                    ))}

                    {/* Current time indicator */}
                    <div
                      style={{ left: `${(displayParts.totalMin / 1440) * 100}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--pt-ink)] shadow"
                    />
                  </div>
                </div>
              ))}

              {/* Overlap Density Row */}
              <div className="grid grid-cols-[150px_1fr] items-center gap-3 pt-1">
                <div className="pt-label flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  Overlap
                </div>
                <div className="relative flex h-8 items-end gap-px overflow-hidden rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-0.5 pt-1">
                  {overlapBuckets.map((count, idx) => (
                    <div
                      key={idx}
                      title={`${formatMinHHMM(idx * 30)}–${formatMinHHMM((idx + 1) * 30)}: ${count} markets`}
                      style={{
                        height: `${Math.max(8, (count / maxOverlap) * 100)}%`,
                        opacity: count === 0 ? 0.12 : 0.35 + (count / maxOverlap) * 0.65,
                      }}
                      className="flex-1 rounded-t-sm bg-[var(--pt-accent)]"
                    />
                  ))}
                  <div
                    style={{ left: `${(displayParts.totalMin / 1440) * 100}%` }}
                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--pt-ink)]"
                  />
                </div>
              </div>
            </div>

            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.overlapNote}</p>
          </div>
        </div>
      </ToolPanel>

      {/* Exchange Cards Grid */}
      <ToolPanel eyebrow={copy.cardsEyebrow} title={copy.cardsTitle}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {evaluated.map((item) => {
            const countdownPrefix =
              item.nextChangeLabel === 'closes'
                ? copy.closesIn
                : item.nextChangeLabel === 'resumes'
                  ? copy.resumesIn
                  : copy.opensIn
            return (
              <div
                key={item.spec.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                style={{ borderTopWidth: 3, borderTopColor: item.spec.color }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                      {item.spec.code} · {item.spec.city[locale]}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-[var(--pt-ink)]">
                      {item.spec.name[locale]}
                    </div>
                  </div>
                  {statusBadge(item.status)}
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--pt-ink-muted)]">{copy.exchangeClock}</span>
                    <span className="pt-mono font-bold text-[var(--pt-ink)]">
                      {item.local.timeStr} ({item.local.shortTz})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--pt-ink-muted)]">{copy.localHoursLabel}</span>
                    <span className="pt-mono text-[var(--pt-ink-soft)]">
                      {item.regularDisplayLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--pt-border)] pt-2 text-xs">
                  <span className="flex items-center gap-1 text-[var(--pt-ink-muted)]">
                    <Clock className="h-3 w-3" /> {countdownPrefix}
                  </span>
                  <span className="pt-mono font-bold text-[var(--pt-accent)]">
                    {formatCountdown(item.countdownMin)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
