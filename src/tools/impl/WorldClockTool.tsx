import { Moon, Plus, RotateCcw, Sun, Sunrise, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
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
    plannerEyebrow: string
    plannerTitle: string
    boardEyebrow: string
    boardTitle: string
    liveBadge: string
    plannerBadge: string
    backToLive: string
    use24h: string
    dateLabel: string
    sliderLabel: string
    addCityLabel: string
    addCityBtn: string
    copySummary: string
    localBadge: string
    workHours: string
    eveningHours: string
    nightHours: string
    yesterday: string
    today: string
    tomorrow: string
    allCitiesAdded: string
  }
> = {
  en: {
    dateLocale: 'en-US',
    plannerEyebrow: 'Timezone Slider',
    plannerTitle: 'Meeting Time Converter',
    boardEyebrow: 'Global Clocks',
    boardTitle: 'Pinned Cities',
    liveBadge: 'Live Clock',
    plannerBadge: 'Custom Time',
    backToLive: 'Snap to Live',
    use24h: '24-hour format',
    dateLabel: 'Reference Date (for DST)',
    sliderLabel: 'Local Time Slider (15-min steps)',
    addCityLabel: 'Add City to Board',
    addCityBtn: 'Add City',
    copySummary: 'Copy Schedule',
    localBadge: 'Local',
    workHours: 'Work 09–18',
    eveningHours: 'Off-hours',
    nightHours: 'Night',
    yesterday: 'Yesterday',
    today: 'Today',
    tomorrow: 'Tomorrow',
    allCitiesAdded: 'All built-in cities are pinned',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    plannerEyebrow: '时区滑块换算',
    plannerTitle: '跨时区会议时间对照',
    boardEyebrow: '世界时钟',
    boardTitle: '已关注城市',
    liveBadge: '实时同步',
    plannerBadge: '自定义换算',
    backToLive: '回到实时时间',
    use24h: '24 小时制',
    dateLabel: '参考日期（自动适配夏令时）',
    sliderLabel: '本地时间滑块（每格 15 分钟）',
    addCityLabel: '添加城市',
    addCityBtn: '添加城市',
    copySummary: '复制多时区摘要',
    localBadge: '本地',
    workHours: '工作时段',
    eveningHours: '非工作时段',
    nightHours: '夜间',
    yesterday: '昨天',
    today: '今天',
    tomorrow: '明天',
    allCitiesAdded: '内置城市已全部添加',
  },
  ja: {
    dateLocale: 'ja-JP',
    plannerEyebrow: 'タイムゾーン変換',
    plannerTitle: '会議時間スライダー',
    boardEyebrow: '世界時計',
    boardTitle: 'ピン留め都市',
    liveBadge: 'リアルタイム',
    plannerBadge: '指定時刻比較',
    backToLive: '現在時刻に戻す',
    use24h: '24時間表記',
    dateLabel: '基準日（サマータイム自動対応）',
    sliderLabel: 'ローカル時刻スライダー（15分刻み）',
    addCityLabel: '都市を追加',
    addCityBtn: '追加',
    copySummary: '予定をコピー',
    localBadge: 'ローカル',
    workHours: '業務時間',
    eveningHours: '時間外',
    nightHours: '夜間',
    yesterday: '前日',
    today: '当日',
    tomorrow: '翌日',
    allCitiesAdded: 'すべての都市が追加済みです',
  },
}

function getZoneSnapshot(date: Date, timeZone: string, dateLocale: string, use24h: boolean) {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(safeDate)

  const map: Record<string, string> = {}
  for (const p of parts) {
    map[p.type] = p.value
  }
  const hour24 = Number(map.hour ?? 0)
  const minute = Number(map.minute ?? 0)
  const dayKey = `${(map.year ?? '').padStart(4, '0')}-${map.month}-${map.day}`

  const formattedTime = new Intl.DateTimeFormat(dateLocale, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: !use24h,
  }).format(safeDate)

  const formattedDate = new Intl.DateTimeFormat(dateLocale, {
    timeZone,
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  }).format(safeDate)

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

  return { hour24, minute, dayKey, formattedTime, formattedDate, offsetLabel }
}

function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function WorldClockTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [now, setNow] = useState<Date | null>(null)
  const [localTz, setLocalTz] = useState('UTC')
  const [cityIds, setCityIds] = useState<string[]>(DEFAULT_CITY_IDS)
  const [selectedToAdd, setSelectedToAdd] = useState('')
  const [use24h, setUse24h] = useState(true)

  const [isLive, setIsLive] = useState(true)
  const [customDateStr, setCustomDateStr] = useState('')
  const [sliderStep, setSliderStep] = useState(36) // 09:00

  useEffect(() => {
    const current = new Date()
    setNow(current)
    const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    setLocalTz(detectedTz)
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

  useEffect(() => {
    if (!selectedToAdd || !availableToAdd.some((c) => c.id === selectedToAdd)) {
      setSelectedToAdd(availableToAdd[0]?.id ?? '')
    }
  }, [availableToAdd, selectedToAdd])

  const pinnedCities = useMemo(
    () =>
      cityIds
        .map((id) => CITY_CATALOG.find((c) => c.id === id))
        .filter((c): c is CityEntry => Boolean(c)),
    [cityIds],
  )

  const localDayKey = useMemo(() => {
    if (!referenceDate) return ''
    return getZoneSnapshot(referenceDate, localTz, copy.dateLocale, use24h).dayKey
  }, [referenceDate, localTz, copy.dateLocale, use24h])

  const handleAddCity = () => {
    if (!selectedToAdd || cityIds.includes(selectedToAdd)) return
    const next = [...cityIds, selectedToAdd]
    setCityIds(next)
    safeSaveStorage(STORAGE_KEY, next)
  }

  const handleRemoveCity = (id: string) => {
    const next = cityIds.filter((c) => c !== id)
    if (next.length === 0) return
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

  return (
    <div className="space-y-4">
      {/* Interactive Timezone Converter Slider */}
      <ToolPanel
        eyebrow={copy.plannerEyebrow}
        title={copy.plannerTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={isLive ? 'success' : 'accent'}>
              {isLive ? copy.liveBadge : copy.plannerBadge}
            </ToolBadge>
            {!isLive && (
              <ToolButton variant="secondary" size="sm" onClick={snapToLive}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.backToLive}</span>
              </ToolButton>
            )}
            <CopyButton value={summaryText} label={copy.copySummary} />
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <ToolField
              label={copy.sliderLabel}
              hint={`${sliderTimeText} (${localTz})`}
              className="sm:col-span-7"
            >
              <input
                type="range"
                min={0}
                max={95}
                value={sliderStep}
                onChange={(e) => {
                  setIsLive(false)
                  setSliderStep(Number(e.target.value))
                }}
                className="mt-2 w-full accent-[var(--pt-accent)]"
              />
              <div className="mt-1 flex justify-between pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:45</span>
              </div>
            </ToolField>

            <ToolField label={copy.dateLabel} className="sm:col-span-3">
              <ToolInput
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

            <div className="flex items-end pb-1.5 sm:col-span-2">
              <ToolToggle checked={use24h} onChange={setUse24h} label={copy.use24h} />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
            <ToolField label={copy.addCityLabel} className="min-w-[220px] flex-1">
              <ToolSelect
                value={selectedToAdd}
                disabled={availableToAdd.length === 0}
                onChange={(e) => setSelectedToAdd(e.target.value)}
              >
                {availableToAdd.length === 0 ? (
                  <option value="">{copy.allCitiesAdded}</option>
                ) : (
                  availableToAdd.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.names[locale]} — {city.region[locale]} ({city.timeZone})
                    </option>
                  ))
                )}
              </ToolSelect>
            </ToolField>
            <ToolButton
              variant="primary"
              size="sm"
              disabled={!selectedToAdd}
              onClick={handleAddCity}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addCityBtn}</span>
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      {/* Pinned Cities Board */}
      <ToolPanel eyebrow={copy.boardEyebrow} title={copy.boardTitle}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {pinnedCities.map((city) => {
            const snap = referenceDate
              ? getZoneSnapshot(referenceDate, city.timeZone, copy.dateLocale, use24h)
              : null

            const isLocal = city.timeZone === localTz
            const dayStatus =
              snap && localDayKey
                ? snap.dayKey === localDayKey
                  ? copy.today
                  : snap.dayKey > localDayKey
                    ? copy.tomorrow
                    : copy.yesterday
                : ''

            const hour = snap?.hour24 ?? 12
            const isWork = hour >= 9 && hour < 18
            const isNight = hour < 6 || hour >= 22

            return (
              <div
                key={city.id}
                className={cn(
                  'pt-row-card flex flex-col gap-3 p-4',
                  isLocal && 'border-[var(--pt-accent)]',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-base font-bold text-[var(--pt-ink)]">
                        {city.names[locale]}
                      </span>
                      {isLocal && <ToolBadge tone="accent">{copy.localBadge}</ToolBadge>}
                      {dayStatus && dayStatus !== copy.today && (
                        <ToolBadge tone="accent2">{dayStatus}</ToolBadge>
                      )}
                    </div>
                    <div className="mt-0.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {city.region[locale]} · {city.timeZone} · {snap?.offsetLabel ?? '—'}
                    </div>
                  </div>

                  {pinnedCities.length > 1 && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveCity(city.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  )}
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div>
                    <div className="pt-mono text-3xl font-bold tabular-nums leading-none text-[var(--pt-ink)]">
                      {snap?.formattedTime ?? '--:--'}
                    </div>
                    <div className="mt-1 text-xs text-[var(--pt-ink-soft)]">
                      {snap?.formattedDate ?? '—'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isWork ? (
                      <ToolBadge tone="success">
                        <Sun className="h-3 w-3" />
                        <span>{copy.workHours}</span>
                      </ToolBadge>
                    ) : isNight ? (
                      <ToolBadge tone="neutral">
                        <Moon className="h-3 w-3" />
                        <span>{copy.nightHours}</span>
                      </ToolBadge>
                    ) : (
                      <ToolBadge tone="accent2">
                        <Sunrise className="h-3 w-3" />
                        <span>{copy.eveningHours}</span>
                      </ToolBadge>
                    )}
                  </div>
                </div>

                {/* 24-hour visual day strip */}
                <div className="grid grid-cols-24 gap-[1px] pt-1" aria-hidden="true">
                  {Array.from({ length: 24 }, (_, h) => {
                    const active = h === hour
                    const workBlock = h >= 9 && h < 18
                    return (
                      <div
                        key={h}
                        className={cn(
                          'h-2 transition-colors',
                          active
                            ? 'bg-[var(--pt-accent)]'
                            : workBlock
                              ? 'bg-[var(--pt-border)] opacity-45'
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
      </ToolPanel>
    </div>
  )
}
