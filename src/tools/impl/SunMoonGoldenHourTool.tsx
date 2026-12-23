import { Compass, MapPin, Moon, Sun } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pad2 } from '#/tools/time/timeFormat'

interface CityPreset {
  name: string
  lat: number
  lon: number
  tzOffset: number // hours from UTC
}

const CITY_PRESETS: CityPreset[] = [
  { name: 'Beijing', lat: 39.9042, lon: 116.4074, tzOffset: 8 },
  { name: 'Shanghai', lat: 31.2304, lon: 121.4737, tzOffset: 8 },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503, tzOffset: 9 },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198, tzOffset: 8 },
  { name: 'London', lat: 51.5074, lon: -0.1278, tzOffset: 0 },
  { name: 'Paris', lat: 48.8566, lon: 2.3522, tzOffset: 1 },
  { name: 'New York', lat: 40.7128, lon: -74.006, tzOffset: -5 },
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194, tzOffset: -8 },
  { name: 'Sydney', lat: -33.8688, lon: 151.2093, tzOffset: 10 },
  { name: 'Reykjavik', lat: 64.1466, lon: -21.9426, tzOffset: 0 },
]

const DEG = Math.PI / 180
const RAD = 180 / Math.PI

function julianDayFromYmd(y: number, m: number, d: number): number {
  const utcMs = Date.UTC(y, m - 1, d, 12, 0, 0)
  return utcMs / 86_400_000 + 2440587.5
}

// NOAA Solar equations
function computeSolarForDate(y: number, m: number, d: number, rawLat: number, lon: number, tzOffset: number) {
  const lat = Math.max(-90, Math.min(90, rawLat))
  const jd = julianDayFromYmd(y, m, d)
  const T = (jd - 2451545.0) / 36525.0

  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
  const C =
    Math.sin(M * DEG) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * M * DEG) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * M * DEG) * 0.000289
  const trueLong = L0 + C
  const omega = 125.04 - 1934.136 * T
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * DEG)

  const obliq0 =
    23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
  const obliq = obliq0 + 0.00256 * Math.cos(omega * DEG)

  const declRad = Math.asin(Math.sin(obliq * DEG) * Math.sin(lambda * DEG))
  const declDeg = declRad * RAD

  const yVar = Math.tan((obliq * DEG) / 2) ** 2
  const eqTimeMin =
    4 *
    RAD *
    (yVar * Math.sin(2 * L0 * DEG) -
      2 * e * Math.sin(M * DEG) +
      4 * e * yVar * Math.sin(M * DEG) * Math.cos(2 * L0 * DEG) -
      0.5 * yVar * yVar * Math.sin(4 * L0 * DEG) -
      1.25 * e * e * Math.sin(2 * M * DEG))

  const solarNoonMin = 720 - 4 * lon - eqTimeMin + tzOffset * 60
  const maxElevation = 90 - Math.abs(lat - declDeg)

  const timeForAltitude = (
    altDeg: number,
  ): { rise: number | null; set: number | null; state: 'normal' | 'always' | 'never' } => {
    const zenithRad = (90 - altDeg) * DEG
    const latRad = lat * DEG
    const denom = Math.cos(latRad) * Math.cos(declRad)
    const numer = Math.cos(zenithRad) - Math.sin(latRad) * Math.sin(declRad)
    if (Math.abs(denom) < 1e-12) {
      const poleAlt = lat >= 0 ? declDeg : -declDeg
      return poleAlt >= altDeg
        ? { rise: null, set: null, state: 'always' }
        : { rise: null, set: null, state: 'never' }
    }
    const cosH = numer / denom
    if (cosH < -1) return { rise: null, set: null, state: 'always' }
    if (cosH > 1) return { rise: null, set: null, state: 'never' }
    const haDeg = Math.acos(cosH) * RAD
    return {
      rise: solarNoonMin - 4 * haDeg,
      set: solarNoonMin + 4 * haDeg,
      state: 'normal',
    }
  }

  const sun = timeForAltitude(-0.833)
  const civil = timeForAltitude(-6)
  const nautical = timeForAltitude(-12)
  const astro = timeForAltitude(-18)
  const goldenEnd = timeForAltitude(6)
  const blueStart = timeForAltitude(-4)

  const dayLengthMin =
    sun.rise !== null && sun.set !== null
      ? sun.set - sun.rise
      : sun.state === 'always'
        ? 1440
        : 0

  return {
    solarNoonMin,
    maxElevation,
    dayLengthMin,
    sunrise: sun.rise,
    sunset: sun.set,
    civilDawn: civil.rise,
    civilDusk: civil.set,
    nauticalDawn: nautical.rise,
    nauticalDusk: nautical.set,
    astroDawn: astro.rise,
    astroDusk: astro.set,
    goldenAmEnd: goldenEnd.rise,
    goldenPmStart: goldenEnd.set,
    blueAmEnd: blueStart.rise,
    bluePmStart: blueStart.set,
  }
}

function formatMinutes(min: number | null): string {
  if (min === null || Number.isNaN(min)) return '—'
  const wrapped = ((Math.round(min) % 1440) + 1440) % 1440
  const h = Math.floor(wrapped / 60)
  const m = wrapped % 60
  return `${pad2(h)}:${pad2(m)}`
}

function formatDuration(mins: number): string {
  const total = Math.max(0, Math.round(mins))
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${h}h ${pad2(m)}m`
}

// Synodic moon phase calculation (reference New Moon: 2000-01-06 18:14 UTC)
const SYNODIC_MONTH = 29.53058867
const REF_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0)

function computeMoonPhase(y: number, m: number, d: number) {
  const targetMs = Date.UTC(y, m - 1, d, 12, 0, 0)
  const daysSinceRef = (targetMs - REF_NEW_MOON_MS) / 86_400_000
  const cycle = ((daysSinceRef % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH
  const fraction = cycle / SYNODIC_MONTH
  const illumination = ((1 - Math.cos(fraction * 2 * Math.PI)) / 2) * 100

  let phaseKey = 0
  if (fraction < 0.03 || fraction >= 0.97) phaseKey = 0
  else if (fraction < 0.22) phaseKey = 1
  else if (fraction < 0.28) phaseKey = 2
  else if (fraction < 0.47) phaseKey = 3
  else if (fraction < 0.53) phaseKey = 4
  else if (fraction < 0.72) phaseKey = 5
  else if (fraction < 0.78) phaseKey = 6
  else phaseKey = 7

  const daysToFull =
    fraction <= 0.5
      ? (0.5 - fraction) * SYNODIC_MONTH
      : (1.5 - fraction) * SYNODIC_MONTH
  const daysToNew = (1 - fraction) * SYNODIC_MONTH

  return {
    ageDays: cycle,
    fraction,
    illumination,
    phaseKey,
    daysToFull: Math.round(daysToFull),
    daysToNew: Math.round(daysToNew),
  }
}

const MOON_NAMES: Record<LocaleId, string[]> = {
  en: [
    'New Moon',
    'Waxing Crescent',
    'First Quarter',
    'Waxing Gibbous',
    'Full Moon',
    'Waning Gibbous',
    'Last Quarter',
    'Waning Crescent',
  ],
  'zh-CN': ['新月（朔）', '蛾眉月', '上弦月', '盈凸月', '满月（望）', '亏凸月', '下弦月', '残月'],
  ja: ['新月', '三日月', '上弦の月', '十三夜月', '満月', '十六夜月', '下弦の月', '有明月'],
}

const COPY: Record<
  LocaleId,
  {
    locTitle: string
    useGeo: string
    dateLabel: string
    latLabel: string
    lonLabel: string
    tzLabel: string
    sunTitle: string
    sunrise: string
    sunset: string
    solarNoon: string
    dayLength: string
    photoTitle: string
    blueAm: string
    goldenAm: string
    goldenPm: string
    bluePm: string
    twilightTitle: string
    civil: string
    nautical: string
    astro: string
    moonTitle: string
    illumination: string
    lunarAge: string
    nextFull: string
    nextNew: string
    days: string
  }
> = {
  en: {
    locTitle: 'Location, Coordinates & Date',
    useGeo: 'Use My Location',
    dateLabel: 'Date',
    latLabel: 'Latitude (°N)',
    lonLabel: 'Longitude (°E)',
    tzLabel: 'UTC Offset (h)',
    sunTitle: 'Solar Ephemeris & Daylight Bar',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    solarNoon: 'Solar Noon',
    dayLength: 'Day Length',
    photoTitle: 'Photography Golden Hour & Blue Hour',
    blueAm: 'Morning Blue Hour',
    goldenAm: 'Morning Golden Hour',
    goldenPm: 'Evening Golden Hour',
    bluePm: 'Evening Blue Hour',
    twilightTitle: 'Civil, Nautical & Astronomical Twilight',
    civil: 'Civil Twilight (−6°)',
    nautical: 'Nautical Twilight (−12°)',
    astro: 'Astronomical Twilight (−18°)',
    moonTitle: 'Lunar Phase & Illumination',
    illumination: 'Illumination',
    lunarAge: 'Lunar Age',
    nextFull: 'Next Full Moon',
    nextNew: 'Next New Moon',
    days: 'days',
  },
  'zh-CN': {
    locTitle: '城市经纬度与日期选择',
    useGeo: '获取当前位置',
    dateLabel: '计算日期',
    latLabel: '纬度 Latitude (°N)',
    lonLabel: '经度 Longitude (°E)',
    tzLabel: '时区偏移 (UTC±h)',
    sunTitle: '日出日落、正午太阳高度与昼夜分布',
    sunrise: '日出时刻',
    sunset: '日落时刻',
    solarNoon: '太阳中天 (正午)',
    dayLength: '白昼时长',
    photoTitle: '摄影蓝调时刻 (Blue Hour) 与黄金时刻 (Golden Hour)',
    blueAm: '清晨蓝调时刻',
    goldenAm: '清晨黄金时刻',
    goldenPm: '傍晚黄金时刻',
    bluePm: '傍晚蓝调时刻',
    twilightTitle: '民用 / 航海 / 天文晨昏蒙影时刻',
    civil: '民用曙暮光 (−6°)',
    nautical: '航海曙暮光 (−12°)',
    astro: '天文曙暮光 (−18°)',
    moonTitle: '月相盈亏与照明度',
    illumination: '月面照明度',
    lunarAge: '月龄',
    nextFull: '距下次满月',
    nextNew: '距下次新月',
    days: '天',
  },
  ja: {
    locTitle: '地点・緯度経度・日付設定',
    useGeo: '現在地を取得',
    dateLabel: '日付',
    latLabel: '緯度 (°N)',
    lonLabel: '経度 (°E)',
    tzLabel: 'UTC オフセット (時間)',
    sunTitle: '日の出・日の入り＆昼夜タイムライン',
    sunrise: '日の出',
    sunset: '日の入り',
    solarNoon: '南中時刻',
    dayLength: '昼の長さ',
    photoTitle: '撮影ゴールデンアワー＆ブルーアワー',
    blueAm: '朝のブルーアワー',
    goldenAm: '朝のゴールデンアワー',
    goldenPm: '夕のゴールデンアワー',
    bluePm: '夕のブルーアワー',
    twilightTitle: '薄明時刻（市民・航海・天文）',
    civil: '市民薄明 (−6°)',
    nautical: '航海薄明 (−12°)',
    astro: '天文薄明 (−18°)',
    moonTitle: '月齢・月相＆輝面比',
    illumination: '輝面比',
    lunarAge: '月齢',
    nextFull: '次の満月まで',
    nextNew: '次の新月まで',
    days: '日',
  },
}

function parseClampedNumeric(raw: string, min: number, max: number, fallback: number): number {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '-' || trimmed === '+' || trimmed === '.' || trimmed === '-.' || trimmed === '+.') {
    return fallback
  }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export function SunMoonGoldenHourTool() {
  const copy = useLocalizedCopy(COPY)
  const moonNames = useLocalizedCopy(MOON_NAMES)
  const [dateStr, setDateStr] = useState('2026-12-09')
  const [latInput, setLatInput] = useState('39.9042')
  const [lonInput, setLonInput] = useState('116.4074')
  const [tzOffsetInput, setTzOffsetInput] = useState('8')
  const [selectedCity, setSelectedCity] = useState('Beijing')

  const lat = useMemo(() => parseClampedNumeric(latInput, -90, 90, 0), [latInput])
  const lon = useMemo(() => parseClampedNumeric(lonInput, -180, 180, 0), [lonInput])
  const tzOffset = useMemo(() => parseClampedNumeric(tzOffsetInput, -12, 14, 0), [tzOffsetInput])

  useEffect(() => {
    const now = new Date()
    setDateStr(`${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`)
  }, [])

  const applyGeolocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatInput(String(Number(pos.coords.latitude.toFixed(4))))
      setLonInput(String(Number(pos.coords.longitude.toFixed(4))))
      setTzOffsetInput(String(Number((-new Date().getTimezoneOffset() / 60).toFixed(2))))
      setSelectedCity('My Location')
    })
  }

  const parsedDate = useMemo(() => {
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!m) return { y: 2026, m: 12, d: 9 }
    return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
  }, [dateStr])

  const solar = useMemo(
    () => computeSolarForDate(parsedDate.y, parsedDate.m, parsedDate.d, lat, lon, tzOffset),
    [parsedDate, lat, lon, tzOffset],
  )
  const moon = useMemo(
    () => computeMoonPhase(parsedDate.y, parsedDate.m, parsedDate.d),
    [parsedDate],
  )

  const summary = `${selectedCity} (${lat}, ${lon}) ${dateStr} | Sunrise ${formatMinutes(solar.sunrise)} | Sunset ${formatMinutes(solar.sunset)} | Golden PM ${formatMinutes(solar.goldenPmStart)}-${formatMinutes(solar.sunset)} | Moon ${moonNames[moon.phaseKey]} (${moon.illumination.toFixed(0)}%)`

  const barPct = (m: number | null) =>
    m === null ? 0 : Math.max(0, Math.min(100, ((((m % 1440) + 1440) % 1440) / 1440) * 100))

  const wrappedSegments = (
    startMin: number | null,
    endMin: number | null,
  ): Array<{ left: number; width: number }> => {
    if (startMin === null || endMin === null || Number.isNaN(startMin) || Number.isNaN(endMin)) {
      return []
    }
    const duration = endMin - startMin
    if (duration <= 0) return []
    if (duration >= 1440) return [{ left: 0, width: 100 }]
    const startPct = barPct(startMin)
    const endPct = barPct(endMin)
    if (startPct <= endPct) {
      return [{ left: startPct, width: endPct - startPct }]
    }
    const segs: Array<{ left: number; width: number }> = []
    if (100 - startPct > 0) segs.push({ left: startPct, width: 100 - startPct })
    if (endPct > 0) segs.push({ left: 0, width: endPct })
    return segs
  }

  // Exact SVG path for illuminated lunar disk (right-lit waxing, left-lit waning)
  const moonLitPath = useMemo(() => {
    const r = 32
    const cx = 40
    const cy = 40
    const f = moon.fraction
    if (f < 0.01 || f > 0.99) return ''
    if (Math.abs(f - 0.5) < 0.01) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`
    }
    const rx = Math.abs(Math.cos(f * 2 * Math.PI)) * r
    const waxing = f < 0.5
    const gibbous = f > 0.25 && f < 0.75
    // Outer limb: top -> bottom on right (sweep=1) for waxing, on left (sweep=0) for waning
    const outerSweep = waxing ? 1 : 0
    // Terminator: bottom -> top
    const innerSweep = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1
    return `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`
  }, [moon.fraction])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="COORDINATES & DATE"
        title={copy.locTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton size="sm" variant="secondary" onClick={applyGeolocation}>
              <MapPin className="h-3.5 w-3.5" />
              {copy.useGeo}
            </ToolButton>
            <CopyButton value={summary} />
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1.5">
          {CITY_PRESETS.map((city) => (
            <ToolButton
              key={city.name}
              size="sm"
              variant={selectedCity === city.name ? 'primary' : 'ghost'}
              onClick={() => {
                setSelectedCity(city.name)
                setLatInput(String(city.lat))
                setLonInput(String(city.lon))
                setTzOffsetInput(String(city.tzOffset))
              }}
            >
              {city.name}
            </ToolButton>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <ToolField label={copy.dateLabel}>
            <ToolInput type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
          </ToolField>
          <ToolField label={copy.latLabel}>
            <ToolInput
              type="text"
              inputMode="decimal"
              value={latInput}
              onChange={(e) => {
                setLatInput(e.target.value)
                setSelectedCity('Custom')
              }}
            />
          </ToolField>
          <ToolField label={copy.lonLabel}>
            <ToolInput
              type="text"
              inputMode="decimal"
              value={lonInput}
              onChange={(e) => {
                setLonInput(e.target.value)
                setSelectedCity('Custom')
              }}
            />
          </ToolField>
          <ToolField label={copy.tzLabel}>
            <ToolInput
              type="text"
              inputMode="decimal"
              value={tzOffsetInput}
              onChange={(e) => setTzOffsetInput(e.target.value)}
            />
          </ToolField>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="SOLAR EPHEMERIS"
        title={copy.sunTitle}
        actions={
          <ToolBadge tone="accent">
            <Sun className="h-3.5 w-3.5" />
            Max Alt {solar.maxElevation.toFixed(1)}°
          </ToolBadge>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={copy.sunrise} value={formatMinutes(solar.sunrise)} />
          <StatTile label={copy.sunset} value={formatMinutes(solar.sunset)} />
          <StatTile
            label={copy.solarNoon}
            value={formatMinutes(solar.solarNoonMin)}
            sub={`${solar.maxElevation.toFixed(1)}°`}
          />
          <StatTile label={copy.dayLength} value={formatDuration(solar.dayLengthMin)} />
        </div>

        {/* 24-hour visual daylight timeline */}
        {solar.sunrise !== null && solar.sunset !== null && (
          <div className="mt-4 space-y-1.5">
            <div className="relative h-6 w-full overflow-hidden rounded-full border border-[var(--pt-border)] bg-slate-900">
              {wrappedSegments(solar.civilDawn, solar.civilDusk).map((seg, i) => (
                <div
                  key={`civil-${i}`}
                  className="absolute inset-y-0 bg-indigo-500/70"
                  style={{ left: `${seg.left}%`, width: `${seg.width}%` }}
                />
              ))}
              {wrappedSegments(solar.sunrise, solar.sunset).map((seg, i) => (
                <div
                  key={`day-${i}`}
                  className="absolute inset-y-0 bg-amber-400"
                  style={{ left: `${seg.left}%`, width: `${seg.width}%` }}
                />
              ))}
              {wrappedSegments(solar.goldenAmEnd, solar.goldenPmStart).map((seg, i) => (
                <div
                  key={`mid-${i}`}
                  className="absolute inset-y-0 bg-sky-300"
                  style={{ left: `${seg.left}%`, width: `${seg.width}%` }}
                />
              ))}
            </div>
            <div className="pt-mono flex justify-between text-[0.75rem] text-[var(--pt-ink-muted)]">
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
              <span>24:00</span>
            </div>
          </div>
        )}
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel eyebrow="PHOTOGRAPHY" title={copy.photoTitle}>
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label={copy.blueAm}
              value={`${formatMinutes(solar.civilDawn)} – ${formatMinutes(solar.blueAmEnd)}`}
            />
            <StatTile
              label={copy.goldenAm}
              value={`${formatMinutes(solar.sunrise)} – ${formatMinutes(solar.goldenAmEnd)}`}
            />
            <StatTile
              label={copy.goldenPm}
              value={`${formatMinutes(solar.goldenPmStart)} – ${formatMinutes(solar.sunset)}`}
            />
            <StatTile
              label={copy.bluePm}
              value={`${formatMinutes(solar.bluePmStart)} – ${formatMinutes(solar.civilDusk)}`}
            />
          </div>

          <div className="mt-4 space-y-2 border-t border-[var(--pt-border)] pt-3 text-xs">
            <div className="pt-label flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" />
              {copy.twilightTitle}
            </div>
            <div className="grid gap-1.5 pt-mono text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--pt-ink-muted)]">{copy.civil}</span>
                <span>
                  {formatMinutes(solar.civilDawn)} / {formatMinutes(solar.civilDusk)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--pt-ink-muted)]">{copy.nautical}</span>
                <span>
                  {formatMinutes(solar.nauticalDawn)} / {formatMinutes(solar.nauticalDusk)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--pt-ink-muted)]">{copy.astro}</span>
                <span>
                  {formatMinutes(solar.astroDawn)} / {formatMinutes(solar.astroDusk)}
                </span>
              </div>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow="LUNAR PHASE"
          title={copy.moonTitle}
          actions={
            <ToolBadge tone="accent2">
              <Moon className="h-3.5 w-3.5" />
              {moonNames[moon.phaseKey]}
            </ToolBadge>
          }
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <svg
              viewBox="0 0 80 80"
              className="h-24 w-24 shrink-0 rounded-full border border-[var(--pt-border)] bg-slate-900"
              aria-label={moonNames[moon.phaseKey]}
            >
              <circle cx="40" cy="40" r="32" fill="#1e293b" />
              {moonLitPath && <path d={moonLitPath} fill="#f8fafc" />}
            </svg>
            <div className="grid flex-1 grid-cols-2 gap-3">
              <StatTile
                label={copy.illumination}
                value={`${moon.illumination.toFixed(1)}%`}
              />
              <StatTile
                label={copy.lunarAge}
                value={`${moon.ageDays.toFixed(1)} d`}
                sub={`/ ${SYNODIC_MONTH.toFixed(1)} d`}
              />
              <StatTile
                label={copy.nextFull}
                value={`${moon.daysToFull} ${copy.days}`}
              />
              <StatTile
                label={copy.nextNew}
                value={`${moon.daysToNew} ${copy.days}`}
              />
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
