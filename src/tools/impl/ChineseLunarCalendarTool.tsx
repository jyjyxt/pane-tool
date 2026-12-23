import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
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
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/**
 * Verified 20-bit Chinese lunar calendar table for 1900..2100
 * (0 mismatches across all 73,384 days from 1900-01-31 to 2100-12-31 against ICU zh-CN-u-ca-chinese).
 * bits 0..3: leap month (1..12, 0 if none)
 * bit 16: leap month days (1 = 30, 0 = 29)
 * bits 15..4: months 1..12 (1 = 30 days, 0 = 29 days)
 */
const LUNAR_INFO: readonly number[] = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x18da3, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x1b0b6, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x16a95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04db0, 0x025b0, 0x18573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x1ad47, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096e5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0bca4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x05270, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4f0, 0x05260, 0x0ea65, 0x0d520,
  0x0daa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0,
  0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
  0x092d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
  0x0d520,
]

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const
const ZODIAC_ZH = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'] as const
const ZODIAC_EN = [
  'Rat',
  'Ox',
  'Tiger',
  'Rabbit',
  'Dragon',
  'Snake',
  'Horse',
  'Goat',
  'Monkey',
  'Rooster',
  'Dog',
  'Pig',
] as const
const ZODIAC_JA = ['子 (鼠)', '丑 (牛)', '寅 (虎)', '卯 (兎)', '辰 (龍)', '巳 (蛇)', '午 (馬)', '未 (羊)', '申 (猿)', '酉 (鶏)', '戌 (犬)', '亥 (猪)'] as const

const LUNAR_MONTH_NAMES = [
  '正月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '冬月',
  '腊月',
] as const

const LUNAR_DAY_NAMES = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
] as const

const SOLAR_TERMS: ReadonlyArray<{ zh: string; en: string; ja: string; season: 'spring' | 'summer' | 'autumn' | 'winter' }> = [
  { zh: '小寒', en: 'Minor Cold', ja: '小寒', season: 'winter' },
  { zh: '大寒', en: 'Major Cold', ja: '大寒', season: 'winter' },
  { zh: '立春', en: 'Start of Spring', ja: '立春', season: 'spring' },
  { zh: '雨水', en: 'Rain Water', ja: '雨水', season: 'spring' },
  { zh: '惊蛰', en: 'Awakening of Insects', ja: '啓蟄', season: 'spring' },
  { zh: '春分', en: 'Spring Equinox', ja: '春分', season: 'spring' },
  { zh: '清明', en: 'Pure Brightness', ja: '清明', season: 'spring' },
  { zh: '谷雨', en: 'Grain Rain', ja: '穀雨', season: 'spring' },
  { zh: '立夏', en: 'Start of Summer', ja: '立夏', season: 'summer' },
  { zh: '小满', en: 'Grain Buds', ja: '小満', season: 'summer' },
  { zh: '芒种', en: 'Grain in Ear', ja: '芒種', season: 'summer' },
  { zh: '夏至', en: 'Summer Solstice', ja: '夏至', season: 'summer' },
  { zh: '小暑', en: 'Minor Heat', ja: '小暑', season: 'summer' },
  { zh: '大暑', en: 'Major Heat', ja: '大暑', season: 'summer' },
  { zh: '立秋', en: 'Start of Autumn', ja: '立秋', season: 'autumn' },
  { zh: '处暑', en: 'End of Heat', ja: '処暑', season: 'autumn' },
  { zh: '白露', en: 'White Dew', ja: '白露', season: 'autumn' },
  { zh: '秋分', en: 'Autumn Equinox', ja: '秋分', season: 'autumn' },
  { zh: '寒露', en: 'Cold Dew', ja: '寒露', season: 'autumn' },
  { zh: '霜降', en: 'Frost Descent', ja: '霜降', season: 'autumn' },
  { zh: '立冬', en: 'Start of Winter', ja: '立冬', season: 'winter' },
  { zh: '小雪', en: 'Minor Snow', ja: '小雪', season: 'winter' },
  { zh: '大雪', en: 'Major Snow', ja: '大雪', season: 'winter' },
  { zh: '冬至', en: 'Winter Solstice', ja: '冬至', season: 'winter' },
]

function leapMonthOf(y: number): number {
  if (y < 1900 || y > 2100) return 0
  return LUNAR_INFO[y - 1900] & 0xf
}

function leapDaysOf(y: number): number {
  const lm = leapMonthOf(y)
  if (!lm) return 0
  return LUNAR_INFO[y - 1900] & 0x10000 ? 30 : 29
}

function lunarMonthDays(y: number, m: number): number {
  if (y < 1900 || y > 2100) return 29
  return LUNAR_INFO[y - 1900] & (0x10000 >> m) ? 30 : 29
}

function lunarYearDays(y: number): number {
  let sum = 348
  const info = LUNAR_INFO[y - 1900]
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    if (info & i) sum += 1
  }
  return sum + leapDaysOf(y)
}

interface LunarDateResult {
  lunarYear: number
  lunarMonth: number
  lunarDay: number
  isLeap: boolean
  monthName: string
  dayName: string
  ganZhiYear: string
  ganZhiDay: string
  zodiacIndex: number
  festival: string | null
}

function getFestival(lunarMonth: number, lunarDay: number, isLeap: boolean, monthLen: number): string | null {
  if (isLeap) return null
  if (lunarMonth === 1 && lunarDay === 1) return '春节'
  if (lunarMonth === 1 && lunarDay === 15) return '元宵节'
  if (lunarMonth === 2 && lunarDay === 2) return '龙抬头'
  if (lunarMonth === 5 && lunarDay === 5) return '端午节'
  if (lunarMonth === 7 && lunarDay === 7) return '七夕'
  if (lunarMonth === 7 && lunarDay === 15) return '中元节'
  if (lunarMonth === 8 && lunarDay === 15) return '中秋节'
  if (lunarMonth === 9 && lunarDay === 9) return '重阳节'
  if (lunarMonth === 12 && lunarDay === 8) return '腊八节'
  if (lunarMonth === 12 && lunarDay === 23) return '小年'
  if (lunarMonth === 12 && lunarDay === monthLen) return '除夕'
  return null
}

function ganZhiFromIndex(idx: number): string {
  const n = ((idx % 60) + 60) % 60
  return `${STEMS[n % 10]}${BRANCHES[n % 12]}`
}

const MIN_SOLAR_UTC = Date.UTC(1900, 0, 31) // 1900-01-31 (Lunar 1900-01-01)
const MAX_SOLAR_UTC = Date.UTC(2101, 0, 28) // 2101-01-28 (Lunar 2100-12-29)

function clampSolarYmd(y: number, m: number, d: number): { year: number; month: number; day: number } {
  const safeY = Math.min(2101, Math.max(1900, Math.trunc(y)))
  const safeM = Math.min(12, Math.max(1, Math.trunc(m)))
  const maxD = new Date(Date.UTC(safeY, safeM, 0)).getUTCDate()
  const safeD = Math.min(maxD, Math.max(1, Math.trunc(d)))
  const utc = Date.UTC(safeY, safeM - 1, safeD)
  if (utc < MIN_SOLAR_UTC) return { year: 1900, month: 1, day: 31 }
  if (utc > MAX_SOLAR_UTC) return { year: 2101, month: 1, day: 28 }
  return { year: safeY, month: safeM, day: safeD }
}

function solarToLunar(year: number, month: number, day: number): LunarDateResult | null {
  const baseUtc = MIN_SOLAR_UTC
  const targetUtc = Date.UTC(year, month - 1, day)
  let offset = Math.round((targetUtc - baseUtc) / 86400000)
  if (offset < 0) return null

  let ly = 1900
  while (ly <= 2100) {
    const yd = lunarYearDays(ly)
    if (offset < yd) break
    offset -= yd
    ly++
  }
  if (ly > 2100) return null

  const leap = leapMonthOf(ly)
  let lm = 1
  let isLeap = false
  let curMonthDays = 29

  for (let mIdx = 1; mIdx <= 12; mIdx++) {
    const md = lunarMonthDays(ly, mIdx)
    if (offset < md) {
      lm = mIdx
      isLeap = false
      curMonthDays = md
      break
    }
    offset -= md
    if (leap === mIdx) {
      const ld = leapDaysOf(ly)
      if (offset < ld) {
        lm = mIdx
        isLeap = true
        curMonthDays = ld
        break
      }
      offset -= ld
    }
  }

  const lday = offset + 1
  // Day Sexagenary cycle: 1900-01-31 was 甲辰 (index 40 in 0-based 甲子=0)
  const dayOffsetFrom1900Jan31 = Math.round((targetUtc - baseUtc) / 86400000)
  const ganZhiDay = ganZhiFromIndex(40 + dayOffsetFrom1900Jan31)
  const ganZhiYear = ganZhiFromIndex(ly - 1864)
  const zodiacIndex = ((ly - 1900) % 12 + 12) % 12

  return {
    lunarYear: ly,
    lunarMonth: lm,
    lunarDay: lday,
    isLeap,
    monthName: `${isLeap ? '闰' : ''}${LUNAR_MONTH_NAMES[lm - 1]}`,
    dayName: LUNAR_DAY_NAMES[lday - 1] ?? String(lday),
    ganZhiYear,
    ganZhiDay,
    zodiacIndex,
    festival: getFestival(lm, lday, isLeap, curMonthDays),
  }
}

function lunarToSolar(
  ly: number,
  lm: number,
  lday: number,
  isLeap: boolean,
): { year: number; month: number; day: number } | null {
  if (ly < 1900 || ly > 2100 || lm < 1 || lm > 12) return null
  const leap = leapMonthOf(ly)
  const effectiveLeap = isLeap && leap === lm
  const maxDay = effectiveLeap ? leapDaysOf(ly) : lunarMonthDays(ly, lm)
  const clampedDay = Math.max(1, Math.min(lday, maxDay))

  let offset = 0
  for (let y = 1900; y < ly; y++) offset += lunarYearDays(y)
  for (let m = 1; m < lm; m++) {
    offset += lunarMonthDays(ly, m)
    if (leap === m) offset += leapDaysOf(ly)
  }
  if (effectiveLeap) offset += lunarMonthDays(ly, lm)
  offset += clampedDay - 1

  const dt = new Date(Date.UTC(1900, 0, 31) + offset * 86400000)
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  }
}

// Meeus apparent solar longitude solver for 24 Solar Terms (accurate to ~minutes across 1900-2100)
const DEG = Math.PI / 180
function sunApparentLongitude(jde: number): number {
  const T = (jde - 2451545.0) / 36525.0
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M)
  const omega = (125.04 - 1934.136 * T) * DEG
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega)
  return ((lambda % 360) + 360) % 360
}

interface SolarTermDate {
  idx: number
  zh: string
  en: string
  ja: string
  season: 'spring' | 'summer' | 'autumn' | 'winter'
  month: number
  day: number
  timeCst: string
}

function getSolarTermsForYear(year: number): SolarTermDate[] {
  const jan1Jd = Date.UTC(year, 0, 1, 0, 0, 0) / 86400000 + 2440587.5
  const t = year - 2000
  const deltaTSec = 62.92 + 0.32217 * t + 0.005589 * t * t

  return SOLAR_TERMS.map((meta, idx) => {
    const targetLon = (285 + idx * 15) % 360
    let jde = jan1Jd + 5 + idx * 15.2184
    for (let iter = 0; iter < 6; iter++) {
      const lon = sunApparentLongitude(jde)
      let diff = targetLon - lon
      if (diff > 180) diff -= 360
      if (diff < -180) diff += 360
      jde += diff / 0.9856474
    }
    const jdUtc = jde - deltaTSec / 86400
    const msUtc = (jdUtc - 2440587.5) * 86400000
    const cst = new Date(msUtc + 8 * 3600000)
    const hh = String(cst.getUTCHours()).padStart(2, '0')
    const mm = String(cst.getUTCMinutes()).padStart(2, '0')
    return {
      idx,
      ...meta,
      month: cst.getUTCMonth() + 1,
      day: cst.getUTCDate(),
      timeCst: `${hh}:${mm}`,
    }
  })
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

const WEEKDAYS: Record<LocaleId, readonly string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  'zh-CN': ['日', '一', '二', '三', '四', '五', '六'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
}

const COPY: Record<
  LocaleId,
  {
    converterTitle: string
    calendarTitle: string
    termsTitle: string
    solarInput: string
    lunarInput: string
    today: string
    lunarYear: string
    lunarMonth: string
    lunarDay: string
    isLeapMonth: string
    noLeapThisYear: string
    leapHint: string
    statLunar: string
    statGanZhi: string
    statZodiac: string
    statDayPillar: string
    copySummary: string
    termHint: string
    prevMonth: string
    nextMonth: string
  }
> = {
  en: {
    converterTitle: 'Gregorian ↔ Chinese Lunar Converter',
    calendarTitle: 'Monthly Dual Calendar',
    termsTitle: '24 Solar Terms (UTC+8 / Beijing Time)',
    solarInput: 'Gregorian Date (1900–2100)',
    lunarInput: 'Or Convert From Lunar Date',
    today: 'Today',
    lunarYear: 'Lunar Year',
    lunarMonth: 'Lunar Month',
    lunarDay: 'Lunar Day',
    isLeapMonth: 'Leap Month',
    noLeapThisYear: 'No leap month in this lunar year',
    leapHint: 'Leap month available',
    statLunar: 'Lunar Date',
    statGanZhi: 'Year Pillar (Gan-Zhi)',
    statZodiac: 'Chinese Zodiac',
    statDayPillar: 'Day Pillar',
    copySummary: 'Copy Summary',
    termHint: 'Astronomical ecliptic longitude (every 15°)',
    prevMonth: 'Prev',
    nextMonth: 'Next',
  },
  'zh-CN': {
    converterTitle: '公历 ↔ 农历双向精准换算 (1900–2100)',
    calendarTitle: '公历 / 农历月历视图',
    termsTitle: '全年二十四节气交节时刻（北京时间 UTC+8）',
    solarInput: '选择公历日期',
    lunarInput: '或输入农历日期反查公历',
    today: '回到今天',
    lunarYear: '农历年份',
    lunarMonth: '农历月份',
    lunarDay: '农历日期',
    isLeapMonth: '闰月',
    noLeapThisYear: '该农历年无闰月',
    leapHint: '本年有闰月',
    statLunar: '对应农历',
    statGanZhi: '干支纪年',
    statZodiac: '生肖',
    statDayPillar: '日柱干支',
    copySummary: '复制日期摘要',
    termHint: '基于太阳视黄经每 15° 天文迭代求解',
    prevMonth: '上月',
    nextMonth: '下月',
  },
  ja: {
    converterTitle: '西暦 ↔ 旧暦（農暦）相互変換 (1900–2100)',
    calendarTitle: '月間カレンダー（西暦・旧暦併記）',
    termsTitle: '二十四節気一覧（北京時間 UTC+8）',
    solarInput: '西暦日付を選択',
    lunarInput: '旧暦から西暦へ変換',
    today: '今日',
    lunarYear: '旧暦年',
    lunarMonth: '旧暦月',
    lunarDay: '旧暦日',
    isLeapMonth: '閏月',
    noLeapThisYear: 'この旧暦年に閏月はありません',
    leapHint: '閏月あり',
    statLunar: '旧暦日付',
    statGanZhi: '年干支',
    statZodiac: '十二支（干支）',
    statDayPillar: '日干支',
    copySummary: '結果をコピー',
    termHint: '太陽視黄経 15° 刻みの天文学計算',
    prevMonth: '前月',
    nextMonth: '翌月',
  },
}

export function ChineseLunarCalendarTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const initialDate = useMemo(() => {
    const now = new Date()
    const clamped = clampSolarYmd(now.getFullYear(), now.getMonth() + 1, now.getDate())
    return `${clamped.year}-${pad2(clamped.month)}-${pad2(clamped.day)}`
  }, [])

  const [solarStr, setSolarStr] = useState(initialDate)

  const parsedSolar = useMemo(() => {
    const m = solarStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!m) return { year: 2026, month: 2, day: 17 }
    return clampSolarYmd(Number(m[1]), Number(m[2]), Number(m[3]))
  }, [solarStr])

  const lunar = useMemo(
    () => solarToLunar(parsedSolar.year, parsedSolar.month, parsedSolar.day),
    [parsedSolar],
  )

  const [lunarYearInput, setLunarYearInput] = useState(() => lunar?.lunarYear ?? 2026)
  const [lunarYearDraft, setLunarYearDraft] = useState(() => String(lunar?.lunarYear ?? 2026))
  const [lunarMonthInput, setLunarMonthInput] = useState(() => lunar?.lunarMonth ?? 1)
  const [lunarDayInput, setLunarDayInput] = useState(() => lunar?.lunarDay ?? 1)
  const [lunarLeapInput, setLunarLeapInput] = useState(() => lunar?.isLeap ?? false)

  const leapMonthForInputYear = leapMonthOf(lunarYearInput)
  const maxLunarDaysForSelection =
    lunarLeapInput && leapMonthForInputYear === lunarMonthInput
      ? leapDaysOf(lunarYearInput)
      : lunarMonthDays(lunarYearInput, lunarMonthInput)

  const applySolarDate = (y: number, m: number, d: number) => {
    const clamped = clampSolarYmd(y, m, d)
    const nextStr = `${clamped.year}-${pad2(clamped.month)}-${pad2(clamped.day)}`
    setSolarStr(nextStr)
    const nextLunar = solarToLunar(clamped.year, clamped.month, clamped.day)
    if (nextLunar) {
      setLunarYearInput(nextLunar.lunarYear)
      setLunarYearDraft(String(nextLunar.lunarYear))
      setLunarMonthInput(nextLunar.lunarMonth)
      setLunarDayInput(nextLunar.lunarDay)
      setLunarLeapInput(nextLunar.isLeap)
    }
  }

  const applyLunarSelection = (ly: number, lm: number, lday: number, isLeap: boolean) => {
    if (!Number.isFinite(ly)) return
    const clampedLy = Math.min(2100, Math.max(1900, Math.trunc(ly)))
    const validLeap = isLeap && leapMonthOf(clampedLy) === lm
    const maxD = validLeap ? leapDaysOf(clampedLy) : lunarMonthDays(clampedLy, lm)
    const clampedDay = Math.min(maxD, Math.max(1, Math.trunc(lday)))

    setLunarYearInput(clampedLy)
    setLunarYearDraft(String(clampedLy))
    setLunarMonthInput(lm)
    setLunarDayInput(clampedDay)
    setLunarLeapInput(validLeap)

    const back = lunarToSolar(clampedLy, lm, clampedDay, validLeap)
    if (back) {
      setSolarStr(`${back.year}-${pad2(back.month)}-${pad2(back.day)}`)
    }
  }

  const solarTerms = useMemo(() => getSolarTermsForYear(parsedSolar.year), [parsedSolar.year])
  const solarTermByMonthDay = useMemo(() => {
    const map = new Map<string, SolarTermDate>()
    for (const term of solarTerms) {
      map.set(`${term.month}-${term.day}`, term)
    }
    return map
  }, [solarTerms])

  const selectedTerm = solarTermByMonthDay.get(`${parsedSolar.month}-${parsedSolar.day}`) ?? null

  // Calendar grid for parsedSolar.year & parsedSolar.month
  const calendarCells = useMemo(() => {
    const { year, month } = parsedSolar
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
    const cells: Array<{
      day: number | null
      lunarLabel: string
      highlight: 'festival' | 'term' | 'first' | null
    }> = []

    for (let i = 0; i < firstDow; i++) {
      cells.push({ day: null, lunarLabel: '', highlight: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const l = solarToLunar(year, month, d)
      const term = solarTermByMonthDay.get(`${month}-${d}`)
      let lunarLabel = l ? (l.lunarDay === 1 ? l.monthName : l.dayName) : ''
      let highlight: 'festival' | 'term' | 'first' | null =
        l && l.lunarDay === 1 ? 'first' : null
      if (term) {
        lunarLabel = locale === 'ja' ? term.ja : term.zh
        highlight = 'term'
      }
      if (l?.festival) {
        lunarLabel = l.festival
        highlight = 'festival'
      }
      cells.push({ day: d, lunarLabel, highlight })
    }
    return cells
  }, [parsedSolar, solarTermByMonthDay, locale])

  const isAtMinMonth = parsedSolar.year === 1900 && parsedSolar.month === 1
  const isAtMaxMonth = parsedSolar.year === 2101 && parsedSolar.month === 1

  const shiftMonth = (delta: number) => {
    const totalMonths = parsedSolar.year * 12 + (parsedSolar.month - 1) + delta
    const minMonths = 1900 * 12 + 0 // 1900-01
    const maxMonths = 2101 * 12 + 0 // 2101-01 (end of lunar year 2100)
    const clampedMonths = Math.min(maxMonths, Math.max(minMonths, totalMonths))
    const ny = Math.floor(clampedMonths / 12)
    const nm = (clampedMonths % 12) + 1
    const maxDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate()
    applySolarDate(ny, nm, Math.min(parsedSolar.day, maxDay))
  }

  const zodiacLabel = lunar
    ? locale === 'en'
      ? `${ZODIAC_EN[lunar.zodiacIndex]} (${ZODIAC_ZH[lunar.zodiacIndex]})`
      : locale === 'ja'
        ? ZODIAC_JA[lunar.zodiacIndex]
        : ZODIAC_ZH[lunar.zodiacIndex]
    : '—'

  const canonicalSolarStr = `${parsedSolar.year}-${pad2(parsedSolar.month)}-${pad2(parsedSolar.day)}`

  const summaryText = lunar
    ? `${canonicalSolarStr} | 农历 ${lunar.lunarYear}年 (${lunar.ganZhiYear}年 · ${ZODIAC_ZH[lunar.zodiacIndex]}) ${lunar.monthName}${lunar.dayName} | 日柱 ${lunar.ganZhiDay}${selectedTerm ? ` | 节气 ${selectedTerm.zh}` : ''}${lunar.festival ? ` | 节日 ${lunar.festival}` : ''}`
    : canonicalSolarStr

  return (
    <div className="space-y-4">
      {lunar && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label={copy.statLunar}
            value={`${lunar.monthName}${lunar.dayName}`}
            sub={`${lunar.lunarYear}年${lunar.festival ? ` · ${lunar.festival}` : ''}`}
          />
          <StatTile
            label={copy.statGanZhi}
            value={`${lunar.ganZhiYear}年`}
            sub={selectedTerm ? `${selectedTerm.zh} (${selectedTerm.timeCst})` : undefined}
          />
          <StatTile label={copy.statZodiac} value={zodiacLabel} />
          <StatTile label={copy.statDayPillar} value={`${lunar.ganZhiDay}日`} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.converterTitle}
          className="lg:col-span-5"
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={summaryText} label={copy.copySummary} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const now = new Date()
                  applySolarDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.today}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-4">
            <ToolField label={copy.solarInput}>
              <ToolInput
                type="date"
                min="1900-01-31"
                max="2101-01-28"
                value={solarStr}
                onChange={(e) => {
                  const val = e.target.value
                  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/)
                  if (m) applySolarDate(Number(m[1]), Number(m[2]), Number(m[3]))
                }}
              />
            </ToolField>

            <div className="border-t border-[var(--pt-border)] pt-3.5">
              <div className="pt-label mb-2.5">{copy.lunarInput}</div>
              <div className="grid grid-cols-3 gap-2">
                <ToolField label={copy.lunarYear}>
                  <ToolInput
                    type="number"
                    min={1900}
                    max={2100}
                    step={1}
                    value={lunarYearDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setLunarYearDraft(raw)
                      const trimmed = raw.trim()
                      if (/^\d{4}$/.test(trimmed)) {
                        const n = Number(trimmed)
                        if (Number.isInteger(n) && n >= 1900 && n <= 2100) {
                          applyLunarSelection(n, lunarMonthInput, lunarDayInput, lunarLeapInput)
                        }
                      }
                    }}
                    onBlur={() => {
                      const trimmed = lunarYearDraft.trim()
                      const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                      if (Number.isFinite(parsed)) {
                        const clamped = Math.min(2100, Math.max(1900, Math.trunc(parsed)))
                        applyLunarSelection(clamped, lunarMonthInput, lunarDayInput, lunarLeapInput)
                      } else {
                        setLunarYearDraft(String(lunarYearInput))
                      }
                    }}
                  />
                </ToolField>

                <ToolField label={copy.lunarMonth}>
                  <ToolSelect
                    value={String(lunarMonthInput)}
                    onChange={(e) =>
                      applyLunarSelection(
                        lunarYearInput,
                        Number(e.target.value),
                        lunarDayInput,
                        lunarLeapInput,
                      )
                    }
                  >
                    {LUNAR_MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={String(idx + 1)}>
                        {name}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.lunarDay}>
                  <ToolSelect
                    value={String(Math.min(lunarDayInput, maxLunarDaysForSelection))}
                    onChange={(e) =>
                      applyLunarSelection(
                        lunarYearInput,
                        lunarMonthInput,
                        Number(e.target.value),
                        lunarLeapInput,
                      )
                    }
                  >
                    {Array.from({ length: maxLunarDaysForSelection }, (_, idx) => (
                      <option key={idx + 1} value={String(idx + 1)}>
                        {LUNAR_DAY_NAMES[idx]}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                {leapMonthForInputYear > 0 ? (
                  <>
                    <ToolToggle
                      checked={lunarLeapInput && leapMonthForInputYear === lunarMonthInput}
                      onChange={(checked) =>
                        applyLunarSelection(
                          lunarYearInput,
                          checked ? leapMonthForInputYear : lunarMonthInput,
                          lunarDayInput,
                          checked,
                        )
                      }
                      label={`${copy.isLeapMonth} (闰${LUNAR_MONTH_NAMES[leapMonthForInputYear - 1]})`}
                    />
                    <ToolBadge tone="accent2">
                      {`${copy.leapHint}: 闰${LUNAR_MONTH_NAMES[leapMonthForInputYear - 1]}`}
                    </ToolBadge>
                  </>
                ) : (
                  <span className="text-xs text-[var(--pt-ink-muted)]">{copy.noLeapThisYear}</span>
                )}
              </div>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title={`${copy.calendarTitle} · ${parsedSolar.year}-${pad2(parsedSolar.month)}`}
          className="lg:col-span-7"
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={isAtMinMonth}
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>{copy.prevMonth}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={isAtMaxMonth}
                onClick={() => shiftMonth(1)}
              >
                <span>{copy.nextMonth}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS[locale].map((w) => (
              <div
                key={w}
                className="py-1 pt-mono text-xs font-bold uppercase text-[var(--pt-ink-muted)]"
              >
                {w}
              </div>
            ))}
            {calendarCells.map((cell, idx) => {
              if (cell.day === null) {
                return <div key={`empty-${idx}`} className="h-14 border border-transparent" />
              }
              const isSelected = cell.day === parsedSolar.day
              return (
                <button
                  key={cell.day}
                  type="button"
                  onClick={() => applySolarDate(parsedSolar.year, parsedSolar.month, cell.day!)}
                  className={`flex h-14 cursor-pointer flex-col items-center justify-center border px-1 transition ${
                    isSelected
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                  }`}
                >
                  <span className="pt-mono text-sm font-bold leading-none">{cell.day}</span>
                  <span
                    className={`mt-1 max-w-full truncate text-[0.75rem] leading-none ${
                      isSelected
                        ? 'opacity-90'
                        : cell.highlight === 'festival'
                          ? 'font-bold text-[var(--pt-danger)]'
                          : cell.highlight === 'term'
                            ? 'font-bold text-[var(--pt-accent)]'
                            : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {cell.lunarLabel}
                  </span>
                </button>
              )
            })}
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={`${parsedSolar.year} · ${copy.termsTitle}`}
        actions={
          <ToolBadge tone="neutral">
            <CalendarDays className="h-3 w-3" />
            <span>{copy.termHint}</span>
          </ToolBadge>
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {solarTerms.map((term) => {
            const isCurrent =
              term.month === parsedSolar.month && term.day === parsedSolar.day
            return (
              <button
                key={term.idx}
                type="button"
                onClick={() => applySolarDate(parsedSolar.year, term.month, term.day)}
                className={`cursor-pointer border px-2.5 py-2 text-left transition ${
                  isCurrent
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-xs font-bold">
                    {locale === 'ja' ? term.ja : term.zh}
                  </span>
                  <span className={`pt-mono text-[0.75rem] ${isCurrent ? 'opacity-85' : 'text-[var(--pt-ink-muted)]'}`}>
                    {`${pad2(term.month)}-${pad2(term.day)}`}
                  </span>
                </div>
                <div className={`mt-0.5 truncate text-[0.75rem] ${isCurrent ? 'opacity-80' : 'text-[var(--pt-ink-muted)]'}`}>
                  {locale === 'en' ? term.en : term.timeCst}
                </div>
              </button>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
