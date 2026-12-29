import {
  Activity,
  AlignLeft,
  Clock,
  Globe2,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  type MarketDialBar,
  MarketHoursDial,
  type MarketRingStatus,
} from '#/tools/time/MarketHoursDial'
import { isTypingTarget, pad2 } from '#/tools/time/timeFormat'
import {
  useFullscreenStage,
  useWakeLock,
} from '#/tools/time/useFullscreenWakeLock'

type MarketGroup = 'equity' | 'forex'
type ViewMode = 'dial' | 'timeline'

interface TradingSession {
  startMin: number // minutes since 00:00 in exchange local timezone
  endMin: number
  kind: 'regular' | 'pre' | 'after'
}

interface MarketSpec {
  id: string
  code: string
  shortCode: string
  kind: 'equity' | 'forex'
  core: boolean
  timeZone: string
  name: Record<LocaleId, string>
  city: Record<LocaleId, string>
  sessions: TradingSession[]
  lunchBreak?: [number, number]
}

const MARKETS: readonly MarketSpec[] = [
  {
    id: 'nyse',
    code: 'NYSE / NASDAQ',
    shortCode: 'NYSE',
    kind: 'equity',
    core: true,
    timeZone: 'America/New_York',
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
    shortCode: 'LSE',
    kind: 'equity',
    core: true,
    timeZone: 'Europe/London',
    name: {
      en: 'London Stock Exchange',
      'zh-CN': '伦敦证券交易所',
      ja: 'ロンドン証券取引所',
    },
    city: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' },
    sessions: [{ startMin: 8 * 60, endMin: 16 * 60 + 30, kind: 'regular' }],
  },
  {
    id: 'hkex',
    code: 'HKEX',
    shortCode: 'HKEX',
    kind: 'equity',
    core: true,
    timeZone: 'Asia/Hong_Kong',
    name: {
      en: 'Hong Kong Exchange',
      'zh-CN': '香港交易所（港股）',
      ja: '香港証券取引所',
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
    shortCode: 'A-Share',
    kind: 'equity',
    core: true,
    timeZone: 'Asia/Shanghai',
    name: {
      en: 'Shanghai & Shenzhen A-Shares',
      'zh-CN': '沪深 A 股',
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
    id: 'tse',
    code: 'TSE / JPX',
    shortCode: 'TSE',
    kind: 'equity',
    core: true,
    timeZone: 'Asia/Tokyo',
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
    id: 'xetra',
    code: 'XETRA',
    shortCode: 'XETRA',
    kind: 'equity',
    core: false,
    timeZone: 'Europe/Berlin',
    name: {
      en: 'Frankfurt XETRA',
      'zh-CN': '法兰克福 XETRA',
      ja: 'フランクフルト XETRA',
    },
    city: { en: 'Frankfurt', 'zh-CN': '法兰克福', ja: 'フランクフルト' },
    sessions: [{ startMin: 9 * 60, endMin: 17 * 60 + 30, kind: 'regular' }],
  },
  {
    id: 'sgx',
    code: 'SGX',
    shortCode: 'SGX',
    kind: 'equity',
    core: false,
    timeZone: 'Asia/Singapore',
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
    shortCode: 'ASX',
    kind: 'equity',
    core: false,
    timeZone: 'Australia/Sydney',
    name: {
      en: 'Australian Securities Exchange',
      'zh-CN': '澳大利亚证券交易所',
      ja: 'オーストラリア証券取引所',
    },
    city: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' },
    sessions: [{ startMin: 10 * 60, endMin: 16 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-ny',
    code: 'FX NYC',
    shortCode: 'NYC',
    kind: 'forex',
    core: true,
    timeZone: 'America/New_York',
    name: {
      en: 'Forex · New York Session',
      'zh-CN': '外汇 · 纽约盘',
      ja: 'FX・ニューヨーク市場',
    },
    city: { en: 'New York', 'zh-CN': '纽约', ja: 'ニューヨーク' },
    sessions: [{ startMin: 8 * 60, endMin: 17 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-london',
    code: 'FX LDN',
    shortCode: 'LDN',
    kind: 'forex',
    core: true,
    timeZone: 'Europe/London',
    name: {
      en: 'Forex · London Session',
      'zh-CN': '外汇 · 伦敦盘',
      ja: 'FX・ロンドン市場',
    },
    city: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' },
    sessions: [{ startMin: 8 * 60, endMin: 17 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-tokyo',
    code: 'FX TYO',
    shortCode: 'TYO',
    kind: 'forex',
    core: true,
    timeZone: 'Asia/Tokyo',
    name: {
      en: 'Forex · Tokyo Session',
      'zh-CN': '外汇 · 东京盘',
      ja: 'FX・東京市場',
    },
    city: { en: 'Tokyo', 'zh-CN': '东京', ja: '東京' },
    sessions: [{ startMin: 9 * 60, endMin: 18 * 60, kind: 'regular' }],
  },
  {
    id: 'fx-sydney',
    code: 'FX SYD',
    shortCode: 'SYD',
    kind: 'forex',
    core: true,
    timeZone: 'Australia/Sydney',
    name: {
      en: 'Forex · Sydney Session',
      'zh-CN': '外汇 · 悉尼盘',
      ja: 'FX・シドニー市場',
    },
    city: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' },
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
] as const

// Deterministic SSR anchor (Monday 14:30 UTC — London & NY active) to avoid hydration mismatch
const SSR_ANCHOR_MS = Date.UTC(2026, 0, 5, 14, 30, 0)

interface ZonedParts {
  weekday: number // 0 Sun .. 6 Sat
  hour: number
  minute: number
  second: number
  totalMin: number
  totalSec: number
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

const dtfCache = new Map<string, Intl.DateTimeFormat>()
const offsetDtfCache = new Map<string, Intl.DateTimeFormat>()

function getCachedDtf(timeZone: string): Intl.DateTimeFormat {
  let dtf = dtfCache.get(timeZone)
  if (!dtf) {
    try {
      dtf = new Intl.DateTimeFormat('en-US', {
        timeZone,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
        timeZoneName: 'short',
      })
    } catch {
      dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
        timeZoneName: 'short',
      })
    }
    dtfCache.set(timeZone, dtf)
  }
  return dtf
}

function getCachedOffsetDtf(timeZone: string): Intl.DateTimeFormat {
  let dtf = offsetDtfCache.get(timeZone)
  if (!dtf) {
    try {
      dtf = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    } catch {
      dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    }
    offsetDtfCache.set(timeZone, dtf)
  }
  return dtf
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = getCachedDtf(timeZone).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value || ''
  const weekday = WEEKDAY_MAP[get('weekday')] ?? 1
  const hour = Number(get('hour')) % 24 || 0
  const minute = Number(get('minute')) || 0
  const second = Number(get('second')) || 0
  const totalMin = hour * 60 + minute
  return {
    weekday,
    hour,
    minute,
    second,
    totalMin,
    totalSec: totalMin * 60 + second,
    timeStr: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    shortTz: get('timeZoneName') || timeZone,
  }
}

function getOffsetDiffMinutes(date: Date, fromTz: string, toTz: string): number {
  const tzOffsetMin = (tz: string) => {
    const p = getCachedOffsetDtf(tz).formatToParts(date)
    const val = (t: string) => Number(p.find((x) => x.type === t)?.value || 0)
    const asUtc = Date.UTC(
      val('year'),
      val('month') - 1,
      val('day'),
      val('hour') % 24,
      val('minute'),
    )
    return Math.round((asUtc - date.getTime()) / 60000)
  }
  return tzOffsetMin(toTz) - tzOffsetMin(fromTz)
}

function formatMinHHMM(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  const hh = Math.floor(m / 60)
  const mm = m % 60
  return `${pad2(hh)}:${pad2(mm)}`
}

function formatHeroCountdown(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  if (total >= 86400) {
    const d = Math.floor(total / 86400)
    const h = Math.floor((total % 86400) / 3600)
    const m = Math.floor((total % 3600) / 60)
    return `${d}d ${pad2(h)}h ${pad2(m)}m`
  }
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`
}

function formatCompactCountdown(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  if (total >= 86400) {
    const d = Math.floor(total / 86400)
    const h = Math.floor((total % 86400) / 3600)
    return `${d}d ${h}h`
  }
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h ${pad2(m)}m`
  return `${m}m ${pad2(s)}s`
}

interface EvaluatedMarket {
  spec: MarketSpec
  local: ZonedParts
  status: MarketRingStatus
  nextChange: 'opens' | 'closes' | 'resumes'
  countdownSec: number
  displayBars: MarketDialBar[]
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
  for (const shift of [-1440, 0, 1440]) {
    const a = Math.max(0, s + shift)
    const b = Math.min(1440, e + shift)
    if (b > a) intervals.push([a, b])
  }
  return intervals
}

function evaluateMarket(
  spec: MarketSpec,
  now: Date,
  displayTz: string,
): EvaluatedMarket {
  const local = getZonedParts(now, spec.timeZone)
  const isWeekend = local.weekday === 0 || local.weekday === 6
  const sec = local.totalSec
  const regSessions = spec.sessions.filter((s) => s.kind === 'regular')
  const firstOpenSec = regSessions[0].startMin * 60

  let status: MarketRingStatus = 'closed'
  let nextChange: 'opens' | 'closes' | 'resumes' = 'opens'
  let countdownSec = 0

  if (!isWeekend) {
    const activeReg = regSessions.find(
      (s) => sec >= s.startMin * 60 && sec < s.endMin * 60,
    )
    const activePre = spec.sessions.find(
      (s) => s.kind === 'pre' && sec >= s.startMin * 60 && sec < s.endMin * 60,
    )
    const activeAfter = spec.sessions.find(
      (s) => s.kind === 'after' && sec >= s.startMin * 60 && sec < s.endMin * 60,
    )
    const inLunch =
      spec.lunchBreak &&
      sec >= spec.lunchBreak[0] * 60 &&
      sec < spec.lunchBreak[1] * 60

    if (activeReg) {
      status = 'open'
      nextChange = 'closes'
      countdownSec = activeReg.endMin * 60 - sec
    } else if (inLunch && spec.lunchBreak) {
      status = 'lunch'
      nextChange = 'resumes'
      countdownSec = spec.lunchBreak[1] * 60 - sec
    } else if (activePre) {
      status = 'pre'
      nextChange = 'opens'
      countdownSec = firstOpenSec - sec
    } else if (activeAfter) {
      status = 'after'
      nextChange = 'opens'
      const daysUntilNext = local.weekday === 5 ? 3 : 1
      countdownSec = daysUntilNext * 86400 - sec + firstOpenSec
    } else if (sec < firstOpenSec) {
      status = 'closed'
      nextChange = 'opens'
      countdownSec = firstOpenSec - sec
    } else {
      status = 'closed'
      nextChange = 'opens'
      const daysUntilNext = local.weekday === 5 ? 3 : 1
      countdownSec = daysUntilNext * 86400 - sec + firstOpenSec
    }
  } else {
    status = 'closed'
    nextChange = 'opens'
    const daysToMon = local.weekday === 6 ? 2 : 1
    countdownSec = daysToMon * 86400 - sec + firstOpenSec
  }

  const offsetDiff = getOffsetDiffMinutes(now, spec.timeZone, displayTz)
  const displayBars: MarketDialBar[] = []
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
    nextChange,
    countdownSec,
    displayBars,
    regularDisplayLabel,
  }
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    stageTitle: string
    groupEquity: string
    groupForex: string
    viewDial: string
    viewTimeline: string
    settingsBtn: string
    settingsTitle: string
    tzLabel: string
    localTzLabel: string
    showExtended: string
    keepAwake: string
    wakeActive: string
    copySchedule: string
    fullscreen: string
    exitFullscreen: string
    resetNow: string
    liveBadge: string
    statusOpen: string
    statusLunch: string
    statusPre: string
    statusAfter: string
    statusClosed: string
    opensIn: string
    closesIn: string
    resumesIn: string
    openCount: (open: number, total: number) => string
    goldenOverlap: string
    peakWindow: string
    overlapLegend: string
    dragHintDial: string
    dragHintTimeline: string
    dialAriaLabel: string
    shortcutsHint: string
    dstHint: string
  }
> = {
  en: {
    eyebrow: 'DST-Aware Global Trading Clock',
    stageTitle: 'Market Hours Clock',
    groupEquity: 'Equities',
    groupForex: 'Forex',
    viewDial: '24h Dial',
    viewTimeline: '24h Bar',
    settingsBtn: 'Timezone & Display Settings',
    settingsTitle: 'Timezone, Markets & Desk Display',
    tzLabel: 'Display Timezone',
    localTzLabel: 'Local',
    showExtended: 'Include Frankfurt (XETRA), Singapore (SGX) & Sydney (ASX)',
    keepAwake: 'Keep screen awake while open',
    wakeActive: 'Awake',
    copySchedule: 'Copy Schedule',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    resetNow: 'Live',
    liveBadge: 'LIVE',
    statusOpen: 'OPEN',
    statusLunch: 'LUNCH',
    statusPre: 'PRE-MKT',
    statusAfter: 'AFTER-HRS',
    statusClosed: 'CLOSED',
    opensIn: 'Opens in',
    closesIn: 'Closes in',
    resumesIn: 'Resumes in',
    openCount: (o, t) => `${o}/${t} Open`,
    goldenOverlap: 'Golden Overlap',
    peakWindow: 'Peak',
    overlapLegend: 'Overlap',
    dragHintDial: 'Drag clock hand or scroll to scrub ±12h · Tap any ring or card to focus',
    dragHintTimeline: 'Drag across 24h ruler to scrub time · Tap any row to focus countdown',
    dialAriaLabel: '24-hour global market clock scrubber',
    shortcutsHint: '←→ ±15m · R Live · F Fullscreen',
    dstHint: 'Auto-DST · Dotted wings = Pre/After-hours · Gaps = Asian lunch breaks',
  },
  'zh-CN': {
    eyebrow: '自动夏令时全球交易时钟',
    stageTitle: '全球市场开闭市时钟',
    groupEquity: '全球股市',
    groupForex: '外汇 4 大盘',
    viewDial: '24h 圆盘',
    viewTimeline: '24h 时间轴',
    settingsBtn: '时区与展示设置',
    settingsTitle: '参考时区、交易所与常亮设置',
    tzLabel: '参考时区',
    localTzLabel: '本地时区',
    showExtended: '同时显示法兰克福 (XETRA)、新加坡 (SGX) 与悉尼 (ASX)',
    keepAwake: '看盘期间保持屏幕常亮',
    wakeActive: '常亮',
    copySchedule: '复制时间表',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    resetNow: '回到实时',
    liveBadge: '实时',
    statusOpen: '交易中',
    statusLunch: '午休',
    statusPre: '盘前',
    statusAfter: '盘后',
    statusClosed: '休市',
    opensIn: '距开盘',
    closesIn: '距收盘',
    resumesIn: '距复盘',
    openCount: (o, t) => `${o}/${t} 开盘中`,
    goldenOverlap: '黄金重叠',
    peakWindow: '峰值',
    overlapLegend: '重叠热度',
    dragHintDial: '拖动表盘指针或滚轮推演 ±12h · 点击任意圆环或市场卡切换焦点',
    dragHintTimeline: '在 24h 时间轴上拖动推演任意时刻 · 点击任意行聚焦倒计时',
    dialAriaLabel: '24 小时全球市场时钟指针',
    shortcutsHint: '←→ 推演 · R 实时 · F 全屏',
    dstHint: '自动适配夏/冬令时 · 虚线翼=盘前/盘后 · 缺口=亚太午休',
  },
  ja: {
    eyebrow: 'サマータイム自動対応グローバル市場時計',
    stageTitle: '世界市場・FX取引時間クロック',
    groupEquity: '株式市場',
    groupForex: 'FX 4市場',
    viewDial: '24h ダイヤル',
    viewTimeline: '24h バー',
    settingsBtn: 'タイムゾーン・表示設定',
    settingsTitle: 'タイムゾーン・市場・常時表示設定',
    tzLabel: '表示タイムゾーン',
    localTzLabel: 'ローカル',
    showExtended: 'フランクフルト (XETRA)・シンガポール (SGX)・シドニー (ASX) を追加',
    keepAwake: '画面をスリープさせない',
    wakeActive: '常時点灯',
    copySchedule: '時間表をコピー',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    resetNow: '現在へ',
    liveBadge: 'LIVE',
    statusOpen: '開場中',
    statusLunch: '昼休み',
    statusPre: 'プレ市場',
    statusAfter: '時間外',
    statusClosed: '休場',
    opensIn: '開場まで',
    closesIn: '閉場まで',
    resumesIn: '後場まで',
    openCount: (o, t) => `${o}/${t} 開場`,
    goldenOverlap: 'ゴールデン重複',
    peakWindow: 'ピーク',
    overlapLegend: '重複度',
    dragHintDial: '針をドラッグ・スクロールで ±12h シミュレート · リングやカードで市場選択',
    dragHintTimeline: '24h バーをドラッグして時刻を移動 · 行をクリックしてカウントダウン表示',
    dialAriaLabel: '24時間世界市場クロック',
    shortcutsHint: '←→ ±15分 · R 現在 · F 全画面',
    dstHint: 'DST自動対応 · 点線=プレ/時間外 · 切れ目=昼休み',
  },
}

export function MarketHoursClockTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [browserTz, setBrowserTz] = useState<string>('UTC')
  const [selectedTz, setSelectedTz] = useState<string>('local')
  const [group, setGroup] = useState<MarketGroup>('equity')
  const [showExtended, setShowExtended] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('dial')
  const [focusedId, setFocusedId] = useState<string>('nyse')
  const [isLive, setIsLive] = useState(true)
  const [nowTs, setNowTs] = useState<number>(SSR_ANCHOR_MS)
  const [simOffsetMin, setSimOffsetMin] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [keepAwake, setKeepAwake] = useState(false)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const hudRef = useRef<HTMLDivElement | null>(null)
  const timelineDragRef = useRef<number | null>(null)
  const [hudVisible, setHudVisible] = useState(true)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(keepAwake && (isLive || fullscreen.isFullscreen))

  // Hydrate browser local timezone & live timestamp safely on client mount
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (tz) setBrowserTz(tz)
    } catch {
      // fallback UTC
    }
    setNowTs(Date.now())
  }, [])

  useEffect(() => {
    if (!isLive) return
    const timer = window.setInterval(() => setNowTs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isLive])

  // Auto-hiding fullscreen HUD (identical pattern to Countdown / Alarm / Metronome)
  const scheduleHudHide = useCallback(() => {
    if (hudHideTimerRef.current !== null) {
      window.clearTimeout(hudHideTimerRef.current)
      hudHideTimerRef.current = null
    }
    if (!fullscreen.isFullscreen) return
    hudHideTimerRef.current = window.setTimeout(() => {
      hudHideTimerRef.current = null
      if (!hudHoveredRef.current && !hudFocusedRef.current) {
        setHudVisible(false)
      }
    }, 2400)
  }, [fullscreen.isFullscreen])

  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      hudHoveredRef.current = false
      hudFocusedRef.current = false
      setHudVisible(true)
      return
    }

    const wakeHud = (e: Event) => {
      if (
        e instanceof KeyboardEvent &&
        e.key.toLowerCase() === 'h' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTypingTarget(e.target)
      ) {
        return
      }
      setHudVisible(true)
      scheduleHudHide()
    }

    setHudVisible(true)
    scheduleHudHide()
    window.addEventListener('mousemove', wakeHud)
    window.addEventListener('pointerdown', wakeHud)
    window.addEventListener('touchstart', wakeHud)
    window.addEventListener('keydown', wakeHud)
    return () => {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      window.removeEventListener('mousemove', wakeHud)
      window.removeEventListener('pointerdown', wakeHud)
      window.removeEventListener('touchstart', wakeHud)
      window.removeEventListener('keydown', wakeHud)
    }
  }, [fullscreen.isFullscreen, scheduleHudHide])

  useEffect(() => {
    const el = hudRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (!el) return
    el.inert = fullscreen.isFullscreen && !hudVisible
  }, [fullscreen.isFullscreen, hudVisible])

  const displayTz = selectedTz === 'local' ? browserTz : selectedTz

  const liveDate = useMemo(() => new Date(nowTs), [nowTs])
  const effectiveDate = useMemo(
    () => new Date(nowTs + (isLive ? 0 : simOffsetMin * 60000)),
    [nowTs, isLive, simOffsetMin],
  )

  const liveDisplayParts = useMemo(
    () => getZonedParts(liveDate, displayTz),
    [liveDate, displayTz],
  )
  const displayParts = useMemo(
    () => getZonedParts(effectiveDate, displayTz),
    [effectiveDate, displayTz],
  )

  const visibleMarkets = useMemo(
    () =>
      MARKETS.filter((m) => {
        if (m.kind !== group) return false
        if (group === 'equity' && !showExtended && !m.core) return false
        return true
      }),
    [group, showExtended],
  )

  const evaluated = useMemo(
    () => visibleMarkets.map((m) => evaluateMarket(m, effectiveDate, displayTz)),
    [visibleMarkets, effectiveDate, displayTz],
  )

  // Keep focusedId valid when switching between Equities / Forex
  const activeFocused = useMemo(() => {
    const direct = evaluated.find((e) => e.spec.id === focusedId)
    if (direct) return direct
    const firstOpen = evaluated.find((e) => e.status === 'open')
    if (firstOpen) return firstOpen
    return evaluated.reduce(
      (best, cur) => (cur.countdownSec < best.countdownSec ? cur : best),
      evaluated[0],
    )
  }, [evaluated, focusedId])

  const openCount = useMemo(
    () => evaluated.filter((e) => e.status === 'open').length,
    [evaluated],
  )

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
  const peakIdx = overlapBuckets.indexOf(maxOverlap)
  const peakRange = `${formatMinHHMM(peakIdx * 30)}–${formatMinHHMM(peakIdx * 30 + 60)}`

  const resetLive = useCallback(() => {
    setSimOffsetMin(0)
    setIsLive(true)
    setNowTs(Date.now())
  }, [])

  const handleScrubDisplayMinutes = useCallback(
    (targetDisplayMin: number) => {
      // Map target minute-of-day to shortest delta in [-720, +720] from live clock
      let delta = targetDisplayMin - liveDisplayParts.totalMin
      if (delta > 720) delta -= 1440
      if (delta < -720) delta += 1440
      const clamped = Math.max(-720, Math.min(720, Math.round(delta / 15) * 15))
      setIsLive(false)
      setSimOffsetMin(clamped)
    },
    [liveDisplayParts.totalMin],
  )

  const handleNudgeMinutes = useCallback((deltaMin: number) => {
    setIsLive(false)
    setSimOffsetMin((prev) => Math.max(-720, Math.min(720, prev + deltaMin)))
  }, [])

  // Keyboard shortcuts: ←/→ scrub time, R reset live, F fullscreen, H toggle HUD
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const lower = e.key.toLowerCase()
      if (lower === 'f') {
        e.preventDefault()
        fullscreen.toggle()
        return
      }
      if (lower === 'r') {
        e.preventDefault()
        resetLive()
        return
      }
      if (lower === 'h' && fullscreen.isFullscreen) {
        e.preventDefault()
        if (hudHideTimerRef.current !== null) {
          window.clearTimeout(hudHideTimerRef.current)
          hudHideTimerRef.current = null
        }
        setHudVisible((v) => !v)
        return
      }
      // Avoid double-nudging when SVG dial itself holds focus
      if (
        e.target instanceof Element &&
        e.target.getAttribute('role') === 'slider'
      ) {
        return
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        const step = e.shiftKey ? 60 : 15
        handleNudgeMinutes(e.key === 'ArrowRight' ? step : -step)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen, handleNudgeMinutes, resetLive])

  const statusLabelOf = useCallback(
    (status: MarketRingStatus) => {
      if (status === 'open') return copy.statusOpen
      if (status === 'lunch') return copy.statusLunch
      if (status === 'pre') return copy.statusPre
      if (status === 'after') return copy.statusAfter
      return copy.statusClosed
    },
    [copy],
  )

  const countdownPrefixOf = useCallback(
    (nextChange: EvaluatedMarket['nextChange']) => {
      if (nextChange === 'closes') return copy.closesIn
      if (nextChange === 'resumes') return copy.resumesIn
      return copy.opensIn
    },
    [copy],
  )

  const scheduleSummary = useMemo(() => {
    const lines = [`Global Market Hours (${displayTz}) — ${displayParts.timeStr}`]
    for (const e of evaluated) {
      lines.push(
        `${e.spec.code.padEnd(13)} | ${e.spec.name[locale]} | ${e.regularDisplayLabel} (${displayParts.shortTz}) | ${e.status.toUpperCase()}`,
      )
    }
    return lines.join('\n')
  }, [displayTz, displayParts, evaluated, locale])

  const dialRings = useMemo(
    () =>
      evaluated.map((e) => ({
        id: e.spec.id,
        shortCode: e.spec.shortCode,
        label: `${e.spec.code} · ${e.regularDisplayLabel}`,
        status: e.status,
        displayBars: e.displayBars,
      })),
    [evaluated],
  )

  const isGoldenOverlap =
    (group === 'forex' && openCount >= 2) || (group === 'equity' && openCount >= 2)

  // Interactive scrub handler for the 24h horizontal bar view
  const scrubTimelineFromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    handleScrubDisplayMinutes(Math.round((ratio * 1440) / 15) * 15)
  }

  const dialNode = (
    <MarketHoursDial
      rings={dialRings}
      focusedId={activeFocused.spec.id}
      displayMinutes={displayParts.totalMin + displayParts.second / 60}
      displayClockStr={displayParts.timeStr}
      shortTz={displayParts.shortTz}
      overlapBuckets={overlapBuckets}
      maxOverlap={maxOverlap}
      isLive={isLive}
      simOffsetMin={simOffsetMin}
      isFullscreen={fullscreen.isFullscreen}
      focusedCode={activeFocused.spec.shortCode}
      focusedStatusLabel={statusLabelOf(activeFocused.status)}
      focusedStatus={activeFocused.status}
      countdownPrefix={countdownPrefixOf(activeFocused.nextChange)}
      countdownValue={formatHeroCountdown(activeFocused.countdownSec)}
      dragHint={copy.dragHintDial}
      resetLiveLabel={copy.resetNow}
      liveBadgeLabel={copy.liveBadge}
      dialAriaLabel={copy.dialAriaLabel}
      onSelectMarket={setFocusedId}
      onScrubMinutes={handleScrubDisplayMinutes}
      onNudgeMinutes={handleNudgeMinutes}
      onResetLive={resetLive}
    />
  )

  return (
    <div
      ref={stageRef}
      className={cn(
        fullscreen.isFullscreen &&
          'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        fullscreen.isFullscreen && !hudVisible && 'cursor-none',
      )}
    >
      {fullscreen.isFullscreen ? (
        <>
          {/* Pure Fullscreen Trader Desk Centerpiece */}
          <div className="flex w-full flex-col items-center justify-center">
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
              <ToolBadge tone={openCount > 0 ? 'success' : 'neutral'}>
                {copy.openCount(openCount, evaluated.length)}
              </ToolBadge>
              {isGoldenOverlap && (
                <ToolBadge tone="accent">{copy.goldenOverlap}</ToolBadge>
              )}
              {wakeLock.active && (
                <ToolBadge tone="neutral">{copy.wakeActive}</ToolBadge>
              )}
            </div>

            {dialNode}

            {/* Ultra-clean interactive market focus strip under fullscreen dial */}
            <div className="mt-4 flex max-w-2xl flex-wrap items-center justify-center gap-1.5">
              {evaluated.map((item) => {
                const isFocused = item.spec.id === activeFocused.spec.id
                return (
                  <button
                    key={item.spec.id}
                    type="button"
                    aria-pressed={isFocused}
                    onClick={() => setFocusedId(item.spec.id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all active:scale-95',
                      isFocused
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          item.status === 'open'
                            ? 'var(--pt-success)'
                            : item.status === 'pre'
                              ? 'var(--pt-accent)'
                              : item.status === 'lunch' || item.status === 'after'
                                ? 'var(--pt-accent-2)'
                                : 'var(--pt-border-strong)',
                      }}
                    />
                    <span className="pt-mono">{item.spec.shortCode}</span>
                    <span className="pt-mono text-[11px] tabular-nums opacity-75">
                      {formatCompactCountdown(item.countdownSec)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Auto-Hiding Bottom HUD */}
          <div
            ref={hudRef}
            aria-hidden={!hudVisible}
            onMouseEnter={() => {
              hudHoveredRef.current = true
              if (hudHideTimerRef.current !== null) {
                window.clearTimeout(hudHideTimerRef.current)
                hudHideTimerRef.current = null
              }
            }}
            onMouseLeave={() => {
              hudHoveredRef.current = false
              scheduleHudHide()
            }}
            onFocusCapture={() => {
              hudFocusedRef.current = true
              setHudVisible(true)
              if (hudHideTimerRef.current !== null) {
                window.clearTimeout(hudHideTimerRef.current)
                hudHideTimerRef.current = null
              }
            }}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                hudFocusedRef.current = false
                scheduleHudHide()
              }
            }}
            className={cn(
              'fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3 transition-opacity duration-300',
              hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                {(
                  [
                    ['equity', copy.groupEquity],
                    ['forex', copy.groupForex],
                  ] as const
                ).map(([g, label]) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={group === g}
                    onClick={() => setGroup(g)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      group === g
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {!isLive && (
                <ToolButton variant="primary" size="sm" onClick={resetLive}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetNow}</span>
                </ToolButton>
              )}

              <span className="pt-mono hidden px-2 text-xs text-[var(--pt-ink-muted)] sm:inline">
                {displayTz}
              </span>

              <ToolButton
                variant="secondary"
                size="sm"
                onClick={fullscreen.toggle}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{copy.exitFullscreen}</span>
              </ToolButton>
            </div>
          </div>
        </>
      ) : (
        <ToolPanel
          eyebrow={copy.eyebrow}
          title={copy.stageTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <ToolBadge tone={openCount > 0 ? 'success' : 'neutral'}>
                {copy.openCount(openCount, evaluated.length)}
              </ToolBadge>

              {isGoldenOverlap && (
                <ToolBadge tone="accent">{copy.goldenOverlap}</ToolBadge>
              )}

              {!isLive && (
                <ToolButton variant="primary" size="sm" onClick={resetLive}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetNow}</span>
                </ToolButton>
              )}

              {/* Compact Dial | 24h Bar View Toggle */}
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                <button
                  type="button"
                  aria-pressed={viewMode === 'dial'}
                  title={copy.viewDial}
                  aria-label={copy.viewDial}
                  onClick={() => setViewMode('dial')}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2 py-1 text-xs font-semibold transition-colors',
                    viewMode === 'dial'
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  <Clock className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'timeline'}
                  title={copy.viewTimeline}
                  aria-label={copy.viewTimeline}
                  onClick={() => setViewMode('timeline')}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2 py-1 text-xs font-semibold transition-colors',
                    viewMode === 'timeline'
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              <ToolButton
                variant={settingsOpen ? 'secondary' : 'ghost'}
                size="sm"
                aria-expanded={settingsOpen}
                aria-label={copy.settingsBtn}
                title={copy.settingsBtn}
                onClick={() => setSettingsOpen((o) => !o)}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </ToolButton>

              <ToolButton
                variant="secondary"
                size="sm"
                onClick={fullscreen.toggle}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>{copy.fullscreen}</span>
              </ToolButton>
            </div>
          }
        >
          {/* Progressive Settings Tray */}
          {settingsOpen && (
            <div className="mb-5 space-y-3.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="pt-label text-[var(--pt-ink-muted)]">
                  {copy.settingsTitle}
                </span>
                <button
                  type="button"
                  aria-label={copy.settingsBtn}
                  onClick={() => setSettingsOpen(false)}
                  className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.tzLabel}
                  </span>
                  <ToolSelect
                    size="sm"
                    value={selectedTz}
                    onChange={(e) => setSelectedTz(e.target.value)}
                    className="w-auto max-w-full"
                  >
                    {DISPLAY_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz === 'local'
                          ? `${copy.localTzLabel} (${browserTz})`
                          : tz}
                      </option>
                    ))}
                  </ToolSelect>
                </div>

                <CopyButton value={scheduleSummary} label={copy.copySchedule} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
                {group === 'equity' && (
                  <ToolToggle
                    checked={showExtended}
                    onChange={setShowExtended}
                    label={copy.showExtended}
                  />
                )}
                <ToolToggle
                  checked={keepAwake}
                  onChange={setKeepAwake}
                  label={copy.keepAwake}
                />
              </div>
            </div>
          )}

          {/* Dial Cockpit (Asymmetric Left-Right Desktop Layout) vs Full-Width 24h Bar */}
          {viewMode === 'dial' ? (
            <div className="grid grid-cols-1 items-center gap-6 py-2 lg:grid-cols-[minmax(0,1.25fr)_minmax(310px,360px)] lg:gap-8">
              {/* Left Column: Oversized 480px 24h Concentric Dial */}
              <div className="flex flex-col items-center justify-center">
                {dialNode}
              </div>

              {/* Right Column: Group Switcher + Vertical Market Radar List */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                    {(
                      [
                        ['equity', copy.groupEquity],
                        ['forex', copy.groupForex],
                      ] as const
                    ).map(([g, label]) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={group === g}
                        onClick={() => setGroup(g)}
                        className={cn(
                          'cursor-pointer rounded-[var(--pt-radius-pill)] px-3 py-1.5 text-xs font-semibold transition-colors',
                          group === g
                            ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                            : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <span className="pt-mono text-[11px] font-semibold tabular-nums text-[var(--pt-ink-muted)]">
                    {copy.peakWindow} {peakRange}
                  </span>
                </div>

                <div
                  className={cn(
                    'flex flex-col gap-2',
                    evaluated.length > 5 && 'lg:max-h-[430px] lg:overflow-y-auto lg:pr-1',
                  )}
                >
                  {evaluated.map((item) => {
                    const isFocused = item.spec.id === activeFocused.spec.id
                    return (
                      <button
                        key={item.spec.id}
                        type="button"
                        aria-pressed={isFocused}
                        onClick={() => setFocusedId(item.spec.id)}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--pt-radius-card)] border px-3.5 py-2.5 text-left transition-all active:scale-[0.99]',
                          isFocused
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]',
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  item.status === 'open'
                                    ? 'var(--pt-success)'
                                    : item.status === 'pre'
                                      ? 'var(--pt-accent)'
                                      : item.status === 'lunch' ||
                                          item.status === 'after'
                                        ? 'var(--pt-accent-2)'
                                        : 'var(--pt-border-strong)',
                              }}
                            />
                            <span
                              className={cn(
                                'pt-mono text-xs font-extrabold',
                                isFocused
                                  ? 'text-[var(--pt-accent)]'
                                  : 'text-[var(--pt-ink)]',
                              )}
                            >
                              {item.spec.shortCode}
                            </span>
                            <span className="truncate text-xs text-[var(--pt-ink-muted)]">
                              {item.spec.city[locale]} · {item.local.timeStr.slice(0, 5)}
                            </span>
                          </div>
                          <div className="pt-mono mt-1 truncate text-[11px] tabular-nums text-[var(--pt-ink-soft)]">
                            {item.regularDisplayLabel} ({displayParts.shortTz})
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-0.5">
                          <span
                            className={cn(
                              'pt-mono text-[10px] font-bold uppercase tracking-wide',
                              item.status === 'open'
                                ? 'text-[var(--pt-success)]'
                                : item.status === 'pre'
                                  ? 'text-[var(--pt-accent)]'
                                  : item.status === 'lunch' ||
                                      item.status === 'after'
                                    ? 'text-[var(--pt-accent-2)]'
                                    : 'text-[var(--pt-ink-muted)]',
                            )}
                          >
                            {statusLabelOf(item.status)}
                          </span>
                          <span className="pt-mono text-xs font-extrabold tabular-nums text-[var(--pt-ink)]">
                            {formatCompactCountdown(item.countdownSec)}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center py-1 sm:py-2">
              <div className="mb-3 inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                {(
                  [
                    ['equity', copy.groupEquity],
                    ['forex', copy.groupForex],
                  ] as const
                ).map(([g, label]) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={group === g}
                    onClick={() => setGroup(g)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-3.5 py-1.5 text-xs font-semibold transition-colors',
                      group === g
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="w-full max-w-4xl space-y-3 py-1">
                {/* Compact Focused Countdown Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                      {activeFocused.spec.code}
                    </span>
                    <ToolBadge
                      tone={
                        activeFocused.status === 'open'
                          ? 'success'
                          : activeFocused.status === 'pre'
                            ? 'accent'
                            : activeFocused.status === 'lunch' ||
                                activeFocused.status === 'after'
                              ? 'accent2'
                              : 'neutral'
                      }
                    >
                      {statusLabelOf(activeFocused.status)}
                    </ToolBadge>
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {countdownPrefixOf(activeFocused.nextChange)}
                    </span>
                    <span className="pt-mono text-sm font-extrabold tabular-nums text-[var(--pt-accent)]">
                      {formatHeroCountdown(activeFocused.countdownSec)}
                    </span>
                  </div>
                  <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-muted)]">
                    {displayParts.timeStr} {displayParts.shortTz}
                  </span>
                </div>

                {/* Interactive 24h Scrubbable Timeline */}
                <div className="overflow-x-auto">
                  <div className="min-w-[540px] space-y-2">
                    <div className="grid grid-cols-[110px_1fr] items-center gap-3">
                      <div className="pt-mono flex items-center gap-1 text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                        <Globe2 className="h-3 w-3" /> {displayParts.shortTz}
                      </div>
                      <div
                        onPointerDown={(e) => {
                          try {
                            e.currentTarget.setPointerCapture(e.pointerId)
                          } catch {
                            // ignore
                          }
                          timelineDragRef.current = e.pointerId
                          scrubTimelineFromEvent(e)
                        }}
                        onPointerMove={(e) => {
                          if (timelineDragRef.current !== e.pointerId) return
                          scrubTimelineFromEvent(e)
                        }}
                        onPointerUp={(e) => {
                          if (timelineDragRef.current === e.pointerId) {
                            timelineDragRef.current = null
                          }
                        }}
                        onPointerCancel={(e) => {
                          if (timelineDragRef.current === e.pointerId) {
                            timelineDragRef.current = null
                          }
                        }}
                        className="relative h-5 cursor-ew-resize touch-none select-none"
                      >
                        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
                          <span
                            key={h}
                            style={{ left: `${(h / 24) * 100}%` }}
                            className="pt-mono pointer-events-none absolute -translate-x-1/2 text-[11px] text-[var(--pt-ink-muted)]"
                          >
                            {pad2(h)}
                          </span>
                        ))}
                      </div>
                    </div>

                    {evaluated.map((item) => {
                      const isFocused = item.spec.id === activeFocused.spec.id
                      return (
                        <div
                          key={item.spec.id}
                          onClick={() => setFocusedId(item.spec.id)}
                          className="grid cursor-pointer grid-cols-[110px_1fr] items-center gap-3"
                        >
                          <div className="flex items-center justify-between gap-1 text-xs">
                            <span
                              className={cn(
                                'pt-mono truncate font-bold',
                                isFocused
                                  ? 'text-[var(--pt-accent)]'
                                  : 'text-[var(--pt-ink)]',
                              )}
                            >
                              {item.spec.shortCode}
                            </span>
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  item.status === 'open'
                                    ? 'var(--pt-success)'
                                    : item.status === 'pre'
                                      ? 'var(--pt-accent)'
                                      : item.status === 'lunch' ||
                                          item.status === 'after'
                                        ? 'var(--pt-accent-2)'
                                        : 'var(--pt-border-strong)',
                              }}
                            />
                          </div>

                          <div
                            onPointerDown={(e) => {
                              try {
                                e.currentTarget.setPointerCapture(e.pointerId)
                              } catch {
                                // ignore
                              }
                              timelineDragRef.current = e.pointerId
                              scrubTimelineFromEvent(e)
                            }}
                            onPointerMove={(e) => {
                              if (timelineDragRef.current !== e.pointerId) return
                              scrubTimelineFromEvent(e)
                            }}
                            onPointerUp={(e) => {
                              if (timelineDragRef.current === e.pointerId) {
                                timelineDragRef.current = null
                              }
                            }}
                            onPointerCancel={(e) => {
                              if (timelineDragRef.current === e.pointerId) {
                                timelineDragRef.current = null
                              }
                            }}
                            className={cn(
                              'relative h-6 cursor-ew-resize touch-none overflow-hidden rounded-md border bg-[var(--pt-surface-alt)]',
                              isFocused
                                ? 'border-[var(--pt-accent)]'
                                : 'border-[var(--pt-border)]',
                            )}
                          >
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
                                  backgroundColor: isFocused
                                    ? 'var(--pt-accent)'
                                    : item.status === 'open'
                                      ? 'var(--pt-success)'
                                      : 'var(--pt-ink-muted)',
                                  opacity:
                                    bar.kind === 'regular'
                                      ? isFocused
                                        ? 0.92
                                        : 0.65
                                      : 0.25,
                                }}
                                className="pointer-events-none absolute top-1 bottom-1 rounded-sm"
                              />
                            ))}

                            <div
                              style={{
                                left: `${(displayParts.totalMin / 1440) * 100}%`,
                              }}
                              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--pt-ink)]"
                            />
                          </div>
                        </div>
                      )
                    })}

                    {/* Compact Overlap Histogram */}
                    <div className="grid grid-cols-[110px_1fr] items-center gap-3 pt-1">
                      <div className="pt-mono flex items-center gap-1 text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                        <Activity className="h-3 w-3 text-[var(--pt-accent)]" />
                        {copy.overlapLegend}
                      </div>
                      <div className="relative flex h-6 items-end gap-px overflow-hidden rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-0.5 pt-1">
                        {overlapBuckets.map((count, idx) => (
                          <div
                            key={idx}
                            style={{
                              height: `${Math.max(10, (count / maxOverlap) * 100)}%`,
                              opacity:
                                count === 0
                                  ? 0.1
                                  : 0.3 + (count / maxOverlap) * 0.7,
                            }}
                            className="flex-1 rounded-t-sm bg-[var(--pt-accent)]"
                          />
                        ))}
                        <div
                          style={{
                            left: `${(displayParts.totalMin / 1440) * 100}%`,
                          }}
                          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--pt-ink)]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <p className="pt-mono text-center text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.dragHintTimeline}
                </p>
              </div>
            </div>
          )}

          {/* Compact Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
            <span className="text-xs text-[var(--pt-ink-muted)]">
              {copy.peakWindow}: {peakRange} ({displayParts.shortTz}) · {copy.dstHint}
            </span>
            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.shortcutsHint}
            </span>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
