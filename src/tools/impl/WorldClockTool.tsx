import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Sunrise,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pad2, safeLoadStorage, safeSaveStorage } from '#/tools/time/timeFormat'

type ViewMode = 'digital' | 'analog'

interface CityEntry {
  id: string
  timeZone: string
  names: Record<LocaleId, string>
  region: Record<LocaleId, string>
}

const CITY_CATALOG: readonly CityEntry[] = [
  { id: 'utc', timeZone: 'UTC', names: { en: 'UTC', 'zh-CN': 'UTC 标准时间', ja: 'UTC 協定世界時' }, region: { en: 'Universal', 'zh-CN': '全球基准', ja: '世界基準' } },
  { id: 'shanghai', timeZone: 'Asia/Shanghai', names: { en: 'Beijing / Shanghai', 'zh-CN': '北京 / 上海', ja: '北京・上海' }, region: { en: 'China', 'zh-CN': '中国', ja: '中国' } },
  { id: 'hong-kong', timeZone: 'Asia/Hong_Kong', names: { en: 'Hong Kong', 'zh-CN': '香港', ja: '香港' }, region: { en: 'China', 'zh-CN': '中国', ja: '中国' } },
  { id: 'taipei', timeZone: 'Asia/Taipei', names: { en: 'Taipei', 'zh-CN': '台北', ja: '台北' }, region: { en: 'Taiwan', 'zh-CN': '台湾', ja: '台湾' } },
  { id: 'tokyo', timeZone: 'Asia/Tokyo', names: { en: 'Tokyo', 'zh-CN': '东京', ja: '東京' }, region: { en: 'Japan', 'zh-CN': '日本', ja: '日本' } },
  { id: 'seoul', timeZone: 'Asia/Seoul', names: { en: 'Seoul', 'zh-CN': '首尔', ja: 'ソウル' }, region: { en: 'South Korea', 'zh-CN': '韩国', ja: '韓国' } },
  { id: 'singapore', timeZone: 'Asia/Singapore', names: { en: 'Singapore', 'zh-CN': '新加坡', ja: 'シンガポール' }, region: { en: 'Singapore', 'zh-CN': '新加坡', ja: 'シンガポール' } },
  { id: 'bangkok', timeZone: 'Asia/Bangkok', names: { en: 'Bangkok', 'zh-CN': '曼谷', ja: 'バンコク' }, region: { en: 'Thailand', 'zh-CN': '泰国', ja: 'タイ' } },
  { id: 'kolkata', timeZone: 'Asia/Kolkata', names: { en: 'Mumbai / Delhi', 'zh-CN': '孟买 / 新德里', ja: 'ムンバイ・デリー' }, region: { en: 'India', 'zh-CN': '印度', ja: 'インド' } },
  { id: 'dubai', timeZone: 'Asia/Dubai', names: { en: 'Dubai', 'zh-CN': '迪拜', ja: 'ドバイ' }, region: { en: 'UAE', 'zh-CN': '阿联酋', ja: 'UAE' } },
  { id: 'riyadh', timeZone: 'Asia/Riyadh', names: { en: 'Riyadh', 'zh-CN': '利雅得', ja: 'リヤド' }, region: { en: 'Saudi Arabia', 'zh-CN': '沙特', ja: 'サウジアラビア' } },
  { id: 'istanbul', timeZone: 'Europe/Istanbul', names: { en: 'Istanbul', 'zh-CN': '伊斯坦布尔', ja: 'イスタンブール' }, region: { en: 'Turkey', 'zh-CN': '土耳其', ja: 'トルコ' } },
  { id: 'moscow', timeZone: 'Europe/Moscow', names: { en: 'Moscow', 'zh-CN': '莫斯科', ja: 'モスクワ' }, region: { en: 'Russia', 'zh-CN': '俄罗斯', ja: 'ロシア' } },
  { id: 'london', timeZone: 'Europe/London', names: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' }, region: { en: 'UK', 'zh-CN': '英国', ja: 'イギリス' } },
  { id: 'paris', timeZone: 'Europe/Paris', names: { en: 'Paris', 'zh-CN': '巴黎', ja: 'パリ' }, region: { en: 'France', 'zh-CN': '法国', ja: 'フランス' } },
  { id: 'berlin', timeZone: 'Europe/Berlin', names: { en: 'Berlin', 'zh-CN': '柏林', ja: 'ベルリン' }, region: { en: 'Germany', 'zh-CN': '德国', ja: 'ドイツ' } },
  { id: 'amsterdam', timeZone: 'Europe/Amsterdam', names: { en: 'Amsterdam', 'zh-CN': '阿姆斯特丹', ja: 'アムステルダム' }, region: { en: 'Netherlands', 'zh-CN': '荷兰', ja: 'オランダ' } },
  { id: 'zurich', timeZone: 'Europe/Zurich', names: { en: 'Zurich', 'zh-CN': '苏黎世', ja: 'チューリッヒ' }, region: { en: 'Switzerland', 'zh-CN': '瑞士', ja: 'スイス' } },
  { id: 'new-york', timeZone: 'America/New_York', names: { en: 'New York', 'zh-CN': '纽约', ja: 'ニューヨーク' }, region: { en: 'US East', 'zh-CN': '美国东部', ja: '米国東部' } },
  { id: 'chicago', timeZone: 'America/Chicago', names: { en: 'Chicago', 'zh-CN': '芝加哥', ja: 'シカゴ' }, region: { en: 'US Central', 'zh-CN': '美国中部', ja: '米国中部' } },
  { id: 'denver', timeZone: 'America/Denver', names: { en: 'Denver', 'zh-CN': '丹佛', ja: 'デンバー' }, region: { en: 'US Mountain', 'zh-CN': '美国山地', ja: '米国山岳部' } },
  { id: 'los-angeles', timeZone: 'America/Los_Angeles', names: { en: 'San Francisco / LA', 'zh-CN': '旧金山 / 洛杉矶', ja: 'サンフランシスコ・LA' }, region: { en: 'US West', 'zh-CN': '美国西部', ja: '米国西部' } },
  { id: 'toronto', timeZone: 'America/Toronto', names: { en: 'Toronto', 'zh-CN': '多伦多', ja: 'トロント' }, region: { en: 'Canada', 'zh-CN': '加拿大', ja: 'カナダ' } },
  { id: 'vancouver', timeZone: 'America/Vancouver', names: { en: 'Vancouver', 'zh-CN': '温哥华', ja: 'バンクーバー' }, region: { en: 'Canada', 'zh-CN': '加拿大', ja: 'カナダ' } },
  { id: 'mexico-city', timeZone: 'America/Mexico_City', names: { en: 'Mexico City', 'zh-CN': '墨西哥城', ja: 'メキシコシティ' }, region: { en: 'Mexico', 'zh-CN': '墨西哥', ja: 'メキシコ' } },
  { id: 'sao-paulo', timeZone: 'America/Sao_Paulo', names: { en: 'São Paulo', 'zh-CN': '圣保罗', ja: 'サンパウロ' }, region: { en: 'Brazil', 'zh-CN': '巴西', ja: 'ブラジル' } },
  { id: 'sydney', timeZone: 'Australia/Sydney', names: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' }, region: { en: 'Australia', 'zh-CN': '澳大利亚', ja: 'オーストラリア' } },
  { id: 'auckland', timeZone: 'Pacific/Auckland', names: { en: 'Auckland', 'zh-CN': '奥克兰', ja: 'オークランド' }, region: { en: 'New Zealand', 'zh-CN': '新西兰', ja: 'ニュージーランド' } },
  { id: 'honolulu', timeZone: 'Pacific/Honolulu', names: { en: 'Honolulu', 'zh-CN': '檀香山', ja: 'ホノルル' }, region: { en: 'Hawaii', 'zh-CN': '夏威夷', ja: 'ハワイ' } },
  { id: 'johannesburg', timeZone: 'Africa/Johannesburg', names: { en: 'Johannesburg', 'zh-CN': '约翰内斯堡', ja: 'ヨハネスブルグ' }, region: { en: 'South Africa', 'zh-CN': '南非', ja: '南アフリカ' } },
]

const STORAGE_KEY = 'panetool:world-clock:cities:v1'
const DEFAULT_CITY_IDS = ['shanghai', 'tokyo', 'london', 'new-york', 'los-angeles']

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    liveBadge: string
    plannerBadge: string
    backToLive: string
    viewDigital: string
    viewAnalog: string
    dateLabel: string
    sliderLabel: string
    addCityLabel: string
    addCityBtn: string
    addCityDrawerTitle: string
    searchPlaceholder: string
    closeLabel: string
    resetDefaults: string
    copySummary: string
    localBadge: string
    workHours: string
    eveningHours: string
    nightHours: string
    yesterday: string
    today: string
    tomorrow: string
    allCitiesAdded: string
    moveLeft: string
    moveRight: string
    removeCity: string
    stageHint: string
  }
> = {
  en: {
    dateLocale: 'en-US',
    liveBadge: 'LIVE',
    plannerBadge: 'SCRUB',
    backToLive: 'Live',
    viewDigital: 'Digital',
    viewAnalog: 'Analog',
    dateLabel: 'DST Date',
    sliderLabel: 'Time Scrubber',
    addCityLabel: 'Select City',
    addCityBtn: 'Add City',
    addCityDrawerTitle: 'Pin a City to the Board',
    searchPlaceholder: 'Filter city, region or timezone...',
    closeLabel: 'Close',
    resetDefaults: 'Defaults',
    copySummary: 'Copy',
    localBadge: 'Local',
    workHours: 'Work 09–18',
    eveningHours: 'Off-hours',
    nightHours: 'Night',
    yesterday: 'Yesterday',
    today: 'Today',
    tomorrow: 'Tomorrow',
    allCitiesAdded: 'All built-in cities are pinned',
    moveLeft: 'Move earlier',
    moveRight: 'Move later',
    removeCity: 'Remove city',
    stageHint: 'Drag the 15-min scrubber or change the DST date to compare meeting times across pinned cities.',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    liveBadge: '实时',
    plannerBadge: '换算',
    backToLive: '实时',
    viewDigital: '数字',
    viewAnalog: '表盘',
    dateLabel: '夏令时日期',
    sliderLabel: '时间推演',
    addCityLabel: '选择城市',
    addCityBtn: '添加城市',
    addCityDrawerTitle: '添加城市到时钟看板',
    searchPlaceholder: '搜索城市、地区或时区...',
    closeLabel: '关闭',
    resetDefaults: '重置默认',
    copySummary: '复制',
    localBadge: '本地',
    workHours: '工作时段',
    eveningHours: '非工作时段',
    nightHours: '夜间',
    yesterday: '昨天',
    today: '今天',
    tomorrow: '明天',
    allCitiesAdded: '内置城市已全部添加',
    moveLeft: '前移',
    moveRight: '后移',
    removeCity: '移除城市',
    stageHint: '拖动下方 15 分钟步进滑块或切换日期（自动适配夏令时），快速对照跨时区会议时间。',
  },
  ja: {
    dateLocale: 'ja-JP',
    liveBadge: 'LIVE',
    plannerBadge: '比較',
    backToLive: '現在',
    viewDigital: 'デジタル',
    viewAnalog: 'アナログ',
    dateLabel: '基準日 (DST)',
    sliderLabel: '時刻スライダー',
    addCityLabel: '都市を選択',
    addCityBtn: '都市を追加',
    addCityDrawerTitle: 'ボードに都市を追加',
    searchPlaceholder: '都市・地域・タイムゾーンで絞り込み...',
    closeLabel: '閉じる',
    resetDefaults: '初期設定',
    copySummary: 'コピー',
    localBadge: 'ローカル',
    workHours: '業務時間',
    eveningHours: '時間外',
    nightHours: '夜間',
    yesterday: '前日',
    today: '当日',
    tomorrow: '翌日',
    allCitiesAdded: 'すべての都市が追加済みです',
    moveLeft: '前へ移動',
    moveRight: '後ろへ移動',
    removeCity: '都市を削除',
    stageHint: '15分刻みのスライダーや日付切替（サマータイム自動対応）で各都市の会議時刻をすぐ比較できます。',
  },
}

interface ZoneSnapshot {
  hour24: number
  minute: number
  second: number
  dayKey: string
  offsetMinutes: number
  formattedTime: string
  formattedDate: string
  offsetLabel: string
}

function getZoneSnapshot(
  date: Date,
  timeZone: string,
  dateLocale: string,
  use24h: boolean,
): ZoneSnapshot {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(safeDate)
  } catch {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(safeDate)
  }

  const map: Record<string, string> = {}
  for (const p of parts) {
    map[p.type] = p.value
  }
  const year = Number(map.year ?? 2026)
  const month = Number(map.month ?? 1)
  const day = Number(map.day ?? 1)
  const hour24 = Number(map.hour ?? 0) % 24
  const minute = Number(map.minute ?? 0)
  const second = Number(map.second ?? 0)
  const dayKey = `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`

  const zonedAsUtcMs = Date.UTC(year, month - 1, day, hour24, minute, second)
  const offsetMinutes = Math.round((zonedAsUtcMs - safeDate.getTime()) / 60_000)

  let formattedTime = `${pad2(hour24)}:${pad2(minute)}`
  let formattedDate = dayKey
  try {
    formattedTime = new Intl.DateTimeFormat(dateLocale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24h,
    }).format(safeDate)

    formattedDate = new Intl.DateTimeFormat(dateLocale, {
      timeZone,
      month: 'short',
      day: 'numeric',
      weekday: 'short',
    }).format(safeDate)
  } catch {
    // keep fallback strings
  }

  let offsetLabel = 'UTC'
  try {
    const tzPart = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(safeDate)
      .find((p) => p.type === 'timeZoneName')
    if (tzPart?.value) offsetLabel = tzPart.value.replace('GMT', 'UTC')
  } catch {
    offsetLabel = timeZone
  }

  return {
    hour24,
    minute,
    second,
    dayKey,
    offsetMinutes,
    formattedTime,
    formattedDate,
    offsetLabel,
  }
}

function formatOffsetDelta(deltaMinutes: number): string {
  if (deltaMinutes === 0) return '±0h'
  const sign = deltaMinutes > 0 ? '+' : '−'
  const abs = Math.abs(deltaMinutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  if (m === 0) return `${sign}${h}h`
  return `${sign}${h}h${pad2(m)}m`
}

function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function AnalogDial({
  hour24,
  minute,
  second,
  isLive,
  isNight,
  isWork,
  ariaLabel,
}: {
  hour24: number
  minute: number
  second: number
  isLive: boolean
  isNight: boolean
  isWork: boolean
  ariaLabel: string
}) {
  const hourAngle = ((hour24 % 12) + minute / 60) * 30
  const minAngle = (minute + (isLive ? second / 60 : 0)) * 6
  const secAngle = second * 6

  return (
    <svg
      viewBox="0 0 80 80"
      role="img"
      aria-label={ariaLabel}
      className="h-[68px] w-[68px] shrink-0"
    >
      <circle
        cx="40"
        cy="40"
        r="36"
        className={cn(
          'stroke-[1.5]',
          isNight
            ? 'fill-[var(--pt-surface-dark)] stroke-[var(--pt-border-strong)]'
            : 'fill-[var(--pt-surface)] stroke-[var(--pt-border-strong)]',
        )}
      />
      {Array.from({ length: 12 }, (_, idx) => {
        const major = idx % 3 === 0
        const deg = idx * 30
        return (
          <line
            key={idx}
            x1="40"
            y1={major ? 7.5 : 9}
            x2="40"
            y2={major ? 14 : 12.5}
            transform={`rotate(${deg} 40 40)`}
            stroke={
              isNight
                ? 'rgba(255,255,255,0.55)'
                : major
                  ? 'var(--pt-ink)'
                  : 'var(--pt-ink-muted)'
            }
            strokeWidth={major ? 1.8 : 1.1}
            strokeLinecap="round"
          />
        )
      })}
      {/* Hour hand */}
      <line
        x1="40"
        y1="40"
        x2="40"
        y2="21"
        transform={`rotate(${hourAngle} 40 40)`}
        stroke={isNight ? '#f8fafc' : 'var(--pt-ink)'}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <line
        x1="40"
        y1="40"
        x2="40"
        y2="13.5"
        transform={`rotate(${minAngle} 40 40)`}
        stroke={isNight ? '#cbd5e1' : 'var(--pt-ink-soft)'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Second hand */}
      {isLive && (
        <line
          x1="40"
          y1="45"
          x2="40"
          y2="12"
          transform={`rotate(${secAngle} 40 40)`}
          stroke={isWork ? 'var(--pt-success)' : 'var(--pt-accent)'}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      )}
      <circle
        cx="40"
        cy="40"
        r="2.4"
        fill={isWork ? 'var(--pt-success)' : 'var(--pt-accent)'}
      />
    </svg>
  )
}

export function WorldClockTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [now, setNow] = useState<Date | null>(null)
  const [localTz, setLocalTz] = useState('UTC')
  const [cityIds, setCityIds] = useState<string[]>(DEFAULT_CITY_IDS)
  const [selectedToAdd, setSelectedToAdd] = useState('')
  const [citySearch, setCitySearch] = useState('')
  const [addDrawerOpen, setAddDrawerOpen] = useState(false)
  const [use24h, setUse24h] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('digital')

  const [isLive, setIsLive] = useState(true)
  const [customDateStr, setCustomDateStr] = useState('')
  const [sliderStep, setSliderStep] = useState(36) // 09:00

  useEffect(() => {
    const current = new Date()
    setNow(current)
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      setLocalTz(detectedTz)
    } catch {
      setLocalTz('UTC')
    }
    setCustomDateStr(toLocalDateStr(current))
    setSliderStep(Math.floor((current.getHours() * 60 + current.getMinutes()) / 15))

    const saved = safeLoadStorage<string[]>(STORAGE_KEY, DEFAULT_CITY_IDS)
    const valid = saved.filter((id) => CITY_CATALOG.some((c) => c.id === id))
    setCityIds(valid.length > 0 ? valid : DEFAULT_CITY_IDS)
  }, [])

  useEffect(() => {
    if (!isLive) return
    const id = window.setInterval(() => {
      const d = new Date()
      setNow(d)
      setSliderStep(Math.floor((d.getHours() * 60 + d.getMinutes()) / 15))
    }, 1000)
    return () => window.clearInterval(id)
  }, [isLive])

  const referenceDate = useMemo(() => {
    if (isLive) return now
    if (!customDateStr) return now
    const [y, m, d] = customDateStr.split('-').map(Number)
    if (
      !Number.isFinite(y) ||
      !Number.isFinite(m) ||
      !Number.isFinite(d) ||
      y < 1 ||
      m < 1 ||
      m > 12 ||
      d < 1 ||
      d > 31
    ) {
      return now
    }
    const totalMin = sliderStep * 15
    const dt = new Date(0)
    dt.setFullYear(y, m - 1, d)
    dt.setHours(Math.floor(totalMin / 60), totalMin % 60, 0, 0)
    if (Number.isNaN(dt.getTime())) return now
    return dt
  }, [isLive, now, customDateStr, sliderStep])

  const availableToAdd = useMemo(
    () => CITY_CATALOG.filter((c) => !cityIds.includes(c.id)),
    [cityIds],
  )

  const filteredAvailable = useMemo(() => {
    const q = citySearch.trim().toLowerCase()
    if (!q) return availableToAdd
    return availableToAdd.filter(
      (c) =>
        c.names.en.toLowerCase().includes(q) ||
        c.names[locale].toLowerCase().includes(q) ||
        c.region[locale].toLowerCase().includes(q) ||
        c.timeZone.toLowerCase().includes(q),
    )
  }, [availableToAdd, citySearch, locale])

  useEffect(() => {
    if (!selectedToAdd || !filteredAvailable.some((c) => c.id === selectedToAdd)) {
      setSelectedToAdd(filteredAvailable[0]?.id ?? '')
    }
  }, [filteredAvailable, selectedToAdd])

  const pinnedCities = useMemo(
    () =>
      cityIds
        .map((id) => CITY_CATALOG.find((c) => c.id === id))
        .filter((c): c is CityEntry => Boolean(c)),
    [cityIds],
  )

  const localSnap = useMemo(() => {
    if (!referenceDate) return null
    return getZoneSnapshot(referenceDate, localTz, copy.dateLocale, use24h)
  }, [referenceDate, localTz, copy.dateLocale, use24h])

  const utcSnap = useMemo(() => {
    if (!referenceDate) return null
    return getZoneSnapshot(referenceDate, 'UTC', copy.dateLocale, use24h)
  }, [referenceDate, copy.dateLocale, use24h])

  const handleAddCity = (idToAdd = selectedToAdd) => {
    if (!idToAdd || cityIds.includes(idToAdd)) return
    const next = [...cityIds, idToAdd]
    setCityIds(next)
    safeSaveStorage(STORAGE_KEY, next)
  }

  const handleRemoveCity = (id: string) => {
    const next = cityIds.filter((c) => c !== id)
    if (next.length === 0) return
    setCityIds(next)
    safeSaveStorage(STORAGE_KEY, next)
  }

  const handleMoveCity = (id: string, delta: -1 | 1) => {
    const idx = cityIds.indexOf(id)
    if (idx === -1) return
    const target = idx + delta
    if (target < 0 || target >= cityIds.length) return
    const next = [...cityIds]
    const [item] = next.splice(idx, 1)
    next.splice(target, 0, item)
    setCityIds(next)
    safeSaveStorage(STORAGE_KEY, next)
  }

  const snapToLive = () => {
    const d = new Date()
    setNow(d)
    setCustomDateStr(toLocalDateStr(d))
    setSliderStep(Math.floor((d.getHours() * 60 + d.getMinutes()) / 15))
    setIsLive(true)
  }

  const handleResetDefaults = () => {
    setCityIds(DEFAULT_CITY_IDS)
    safeSaveStorage(STORAGE_KEY, DEFAULT_CITY_IDS)
    setCitySearch('')
    setAddDrawerOpen(false)
    snapToLive()
  }

  const isDefaultState =
    isLive &&
    cityIds.length === DEFAULT_CITY_IDS.length &&
    cityIds.every((id, i) => id === DEFAULT_CITY_IDS[i])

  const summaryText = useMemo(() => {
    if (!referenceDate) return ''
    return pinnedCities
      .map((city) => {
        const snap = getZoneSnapshot(referenceDate, city.timeZone, copy.dateLocale, use24h)
        return `${city.names[locale]} (${snap.offsetLabel}): ${snap.formattedDate} ${snap.formattedTime}`
      })
      .join('\n')
  }, [referenceDate, pinnedCities, copy.dateLocale, use24h, locale])

  const sliderTimeText = `${pad2(Math.floor((sliderStep * 15) / 60))}:${pad2((sliderStep * 15) % 60)}`

  const gridColsClass =
    pinnedCities.length === 1
      ? 'mx-auto w-full max-w-md grid-cols-1'
      : pinnedCities.length === 2
        ? 'mx-auto w-full max-w-3xl grid-cols-1 sm:grid-cols-2'
        : pinnedCities.length <= 4
          ? 'grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          {/* Left: Live Local/UTC Reference Pill + 12h/24h + Digital/Analog */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex min-h-[30px] items-center gap-2 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs">
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full',
                  isLive ? 'bg-[var(--pt-success)]' : 'bg-[var(--pt-accent)]',
                )}
              />
              <span className="pt-mono font-bold tracking-wide text-[var(--pt-ink)]">
                {isLive ? copy.liveBadge : copy.plannerBadge}
              </span>
              <span className="text-[var(--pt-border-strong)]">|</span>
              <span className="pt-mono tabular-nums text-[var(--pt-ink)]">
                {localSnap
                  ? `${localSnap.formattedTime}${isLive ? `:${pad2(localSnap.second)}` : ''}`
                  : '--:--'}
              </span>
              <span className="hidden pt-mono tabular-nums text-[var(--pt-ink-muted)] sm:inline">
                UTC {utcSnap ? `${pad2(utcSnap.hour24)}:${pad2(utcSnap.minute)}` : '--:--'}
              </span>
            </div>

            {!isLive && (
              <ToolButton variant="primary" size="sm" onClick={snapToLive}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.backToLive}</span>
              </ToolButton>
            )}

            {/* 24h / 12h Segmented Toggle */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  [true, '24h'],
                  [false, '12h'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={use24h === val}
                  onClick={() => setUse24h(val)}
                  className={cn(
                    'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                    use24h === val
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Digital / Analog View Toggle */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['digital', copy.viewDigital],
                  ['analog', copy.viewAnalog],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                    viewMode === mode
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {mode === 'analog' && <Clock className="h-3 w-3" />}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Copy + Add City Drawer + Reset Defaults */}
          <div className="flex flex-wrap items-center gap-1.5">
            <CopyButton value={summaryText} label={copy.copySummary} />

            <ToolButton
              variant={addDrawerOpen ? 'primary' : 'secondary'}
              size="sm"
              aria-expanded={addDrawerOpen}
              onClick={() => setAddDrawerOpen((open) => !open)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addCityBtn}</span>
            </ToolButton>

            <ToolButton
              variant="ghost"
              size="sm"
              disabled={isDefaultState}
              onClick={handleResetDefaults}
              title={copy.resetDefaults}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.resetDefaults}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Add City Drawer */}
        {addDrawerOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">
                {copy.addCityDrawerTitle}
              </span>
              <button
                type="button"
                aria-label={copy.closeLabel}
                onClick={() => setAddDrawerOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[180px] flex-1">
                <ToolInput
                  size="sm"
                  type="text"
                  value={citySearch}
                  placeholder={copy.searchPlaceholder}
                  onChange={(e) => setCitySearch(e.target.value)}
                />
              </div>

              <div className="min-w-[200px] flex-1">
                <ToolSelect
                  size="sm"
                  aria-label={copy.addCityLabel}
                  value={selectedToAdd}
                  disabled={filteredAvailable.length === 0}
                  onChange={(e) => setSelectedToAdd(e.target.value)}
                  className="w-full"
                >
                  {filteredAvailable.length === 0 ? (
                    <option value="">{copy.allCitiesAdded}</option>
                  ) : (
                    filteredAvailable.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.names[locale]} — {city.region[locale]} ({city.timeZone})
                      </option>
                    ))
                  )}
                </ToolSelect>
              </div>

              <ToolButton
                variant="primary"
                size="sm"
                disabled={!selectedToAdd}
                onClick={() => handleAddCity()}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addCityBtn}</span>
              </ToolButton>
            </div>

            {filteredAvailable.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {filteredAvailable.slice(0, 8).map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => handleAddCity(city.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                  >
                    <Plus className="h-3 w-3 opacity-70" />
                    <span>{city.names[locale]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Centerpiece: Responsive World Clock Grid */}
        <div className="py-1 lg:my-auto">
          <div className={cn('grid gap-3', gridColsClass)}>
            {pinnedCities.map((city, idx) => {
              const snap = referenceDate
                ? getZoneSnapshot(referenceDate, city.timeZone, copy.dateLocale, use24h)
                : null

              const isLocal = city.timeZone === localTz
              const dayStatus =
                snap && localSnap
                  ? snap.dayKey === localSnap.dayKey
                    ? copy.today
                    : snap.dayKey > localSnap.dayKey
                      ? copy.tomorrow
                      : copy.yesterday
                  : ''

              const deltaLabel =
                snap && localSnap
                  ? formatOffsetDelta(snap.offsetMinutes - localSnap.offsetMinutes)
                  : '—'

              const hour = snap?.hour24 ?? 12
              const isWork = hour >= 9 && hour < 18
              const isNight = hour < 6 || hour >= 22

              return (
                <div
                  key={city.id}
                  className={cn(
                    'pt-row-card flex flex-col justify-between gap-2.5 p-3.5 sm:p-4',
                    isLocal && 'border-[var(--pt-accent)]',
                  )}
                >
                  {/* Card Header: City + Offset Delta + Reorder/Remove */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isWork ? (
                          <Sun className="h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                        ) : isNight ? (
                          <Moon className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                        ) : (
                          <Sunrise className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent-2)]" />
                        )}
                        <span className="truncate text-sm font-bold text-[var(--pt-ink)] sm:text-[15px]">
                          {city.names[locale]}
                        </span>
                        {isLocal && <ToolBadge tone="accent">{copy.localBadge}</ToolBadge>}
                        {dayStatus && dayStatus !== copy.today && (
                          <ToolBadge tone="accent2">{dayStatus}</ToolBadge>
                        )}
                      </div>
                      <div className="mt-0.5 pt-mono truncate text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
                        {city.region[locale]} · {snap?.offsetLabel ?? '—'} · {deltaLabel}
                      </div>
                    </div>

                    {pinnedCities.length > 1 && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={copy.moveLeft}
                          title={copy.moveLeft}
                          onClick={() => handleMoveCity(city.id, -1)}
                          className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-25"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === pinnedCities.length - 1}
                          aria-label={copy.moveRight}
                          title={copy.moveRight}
                          onClick={() => handleMoveCity(city.id, 1)}
                          className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-25"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={copy.removeCity}
                          title={copy.removeCity}
                          onClick={() => handleRemoveCity(city.id)}
                          className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Card Main Readout: Digital or Analog + Digital */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {viewMode === 'analog' && (
                        <AnalogDial
                          hour24={snap?.hour24 ?? 12}
                          minute={snap?.minute ?? 0}
                          second={snap?.second ?? 0}
                          isLive={isLive}
                          isNight={isNight}
                          isWork={isWork}
                          ariaLabel={`${city.names[locale]} ${snap?.formattedTime ?? ''}`}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1">
                          <span
                            className={cn(
                              'pt-mono font-bold tabular-nums leading-none tracking-tight text-[var(--pt-ink)]',
                              viewMode === 'analog'
                                ? 'text-2xl sm:text-[1.65rem]'
                                : 'text-3xl sm:text-[2.05rem]',
                            )}
                          >
                            {snap?.formattedTime ?? '--:--'}
                          </span>
                          {isLive && snap && use24h && (
                            <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-muted)]">
                              :{pad2(snap.second)}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-[var(--pt-ink-soft)]">
                          {snap?.formattedDate ?? '—'}
                        </div>
                      </div>
                    </div>

                    <ToolBadge
                      tone={isWork ? 'success' : isNight ? 'neutral' : 'accent2'}
                    >
                      {isWork
                        ? copy.workHours
                        : isNight
                          ? copy.nightHours
                          : copy.eveningHours}
                    </ToolBadge>
                  </div>

                  {/* 24-Hour Day Progress Strip */}
                  <div className="flex gap-[1px] pt-0.5" aria-hidden="true">
                    {Array.from({ length: 24 }, (_, h) => {
                      const active = h === hour
                      const workBlock = h >= 9 && h < 18
                      return (
                        <div
                          key={h}
                          className={cn(
                            'h-1.5 flex-1 transition-colors',
                            active
                              ? 'bg-[var(--pt-accent)]'
                              : workBlock
                                ? 'bg-[var(--pt-border)] opacity-50'
                                : 'bg-[var(--pt-surface-alt)]',
                          )}
                        />
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Integrated Compact Meeting Time Scrubber Dock */}
        <div className="mt-3 flex flex-col gap-2.5 border-t border-[var(--pt-border-subtle)] pt-3 sm:flex-row sm:items-end sm:gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="pt-label">{copy.sliderLabel}</span>
              <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink)]">
                {sliderTimeText}{' '}
                <span className="font-normal text-[var(--pt-ink-muted)]">({localTz})</span>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={95}
              value={sliderStep}
              aria-label={copy.sliderLabel}
              onChange={(e) => {
                setIsLive(false)
                setSliderStep(Number(e.target.value))
              }}
              className="w-full accent-[var(--pt-accent)]"
            />
            <div className="pt-mono flex justify-between text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
              <span>23:45</span>
            </div>
          </div>

          <ToolField label={copy.dateLabel} className="sm:w-[164px] sm:shrink-0">
            <ToolInput
              size="sm"
              type="date"
              min="1900-01-01"
              max="2100-12-31"
              value={customDateStr}
              onChange={(e) => {
                setIsLive(false)
                setCustomDateStr(e.target.value)
              }}
            />
          </ToolField>
        </div>
      </ToolPanel>

      {/* External Hint Line (outside the primary stage panel) */}
      <p className="px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.stageHint}
      </p>
    </div>
  )
}
