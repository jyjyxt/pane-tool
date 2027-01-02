import {
  ChevronDown,
  Compass,
  MapPin,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react'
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
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pad2 } from '#/tools/time/timeFormat'

interface CityPreset {
  name: string
  lat: number
  lon: number
  tzOffset: number // hours from UTC
}

const CITY_PRESETS: readonly CityPreset[] = [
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
function computeSolarForDate(
  y: number,
  m: number,
  d: number,
  rawLat: number,
  lon: number,
  tzOffset: number,
) {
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
  const latRad = lat * DEG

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
    latRad,
    declRad,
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

function computeSolarAltitude(
  minOfDay: number,
  solarNoonMin: number,
  latRad: number,
  declRad: number,
): number {
  const haRad = ((minOfDay - solarNoonMin) / 4) * DEG
  const sinAlt =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad)
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD
}

function wrapMin(min: number): number {
  return ((min % 1440) + 1440) % 1440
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

function formatCoord(lat: number, lon: number, tzOffset: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`
  const tzSign = tzOffset >= 0 ? '+' : '−'
  const tzVal = Number.isInteger(tzOffset) ? String(Math.abs(tzOffset)) : Math.abs(tzOffset).toFixed(1)
  return `${latStr}, ${lonStr} · UTC${tzSign}${tzVal}`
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
    useGeo: string
    customOption: string
    myLocationOption: string
    settingsBtn: string
    settingsTitle: string
    latLabel: string
    lonLabel: string
    tzLabel: string
    maxAlt: string
    sunrise: string
    sunset: string
    solarNoon: string
    dayLength: string
    morningLight: string
    eveningLight: string
    goldenHour: string
    blueHour: string
    daylightCard: string
    twilightTitle: string
    dawnCol: string
    duskCol: string
    civil: string
    nautical: string
    astro: string
    illumination: string
    lunarAge: string
    nextFull: string
    nextNew: string
    daysShort: string
    phaseDaylight: string
    phaseGolden: string
    phaseBlue: string
    phaseTwilight: string
    phaseNight: string
    horizonLabel: string
    arcHint: string
    arcAriaLabel: string
  }
> = {
  en: {
    useGeo: 'Locate',
    customOption: 'Custom Coordinates',
    myLocationOption: 'My Location',
    settingsBtn: 'Coordinates & Presets',
    settingsTitle: 'City Presets & Custom Coordinates',
    latLabel: 'Latitude (°N)',
    lonLabel: 'Longitude (°E)',
    tzLabel: 'UTC Offset (h)',
    maxAlt: 'Peak',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    solarNoon: 'Noon',
    dayLength: 'Daylight',
    morningLight: 'Morning Light',
    eveningLight: 'Evening Light',
    goldenHour: 'Golden',
    blueHour: 'Blue',
    daylightCard: 'Sun & Daylight',
    twilightTitle: 'Civil, Nautical & Astronomical Twilight',
    dawnCol: 'Dawn',
    duskCol: 'Dusk',
    civil: 'Civil Twilight (−6°)',
    nautical: 'Nautical Twilight (−12°)',
    astro: 'Astronomical Twilight (−18°)',
    illumination: 'Lit',
    lunarAge: 'Age',
    nextFull: 'Full',
    nextNew: 'New',
    daysShort: 'd',
    phaseDaylight: 'Daylight',
    phaseGolden: 'Golden Hour',
    phaseBlue: 'Blue Hour',
    phaseTwilight: 'Twilight',
    phaseNight: 'Night',
    horizonLabel: 'Horizon 0°',
    arcHint: 'Hover or drag across the solar arc to inspect exact sun elevation and sky phase at any time of day.',
    arcAriaLabel: '24-hour solar elevation arc and twilight horizon chart',
  },
  'zh-CN': {
    useGeo: '定位',
    customOption: '自定义坐标',
    myLocationOption: '当前位置',
    settingsBtn: '坐标与城市设置',
    settingsTitle: '城市预设与自定义经纬度',
    latLabel: '纬度 (°N)',
    lonLabel: '经度 (°E)',
    tzLabel: '时区偏移 (UTC±h)',
    maxAlt: '最高仰角',
    sunrise: '日出',
    sunset: '日落',
    solarNoon: '中天',
    dayLength: '白昼',
    morningLight: '清晨光影',
    eveningLight: '傍晚光影',
    goldenHour: '黄金时刻',
    blueHour: '蓝调时刻',
    daylightCard: '日出日落与白昼',
    twilightTitle: '民用 / 航海 / 天文晨昏蒙影时刻表',
    dawnCol: '晨光始',
    duskCol: '昏影终',
    civil: '民用曙暮光 (−6°)',
    nautical: '航海曙暮光 (−12°)',
    astro: '天文曙暮光 (−18°)',
    illumination: '照明度',
    lunarAge: '月龄',
    nextFull: '满月',
    nextNew: '新月',
    daysShort: '天',
    phaseDaylight: '日间',
    phaseGolden: '黄金时刻',
    phaseBlue: '蓝调时刻',
    phaseTwilight: '曙暮光',
    phaseNight: '夜间',
    horizonLabel: '地平线 0°',
    arcHint: '在太阳轨迹图上悬停或拖动，可实时查看全天任意时刻的太阳高度角与天光阶段。',
    arcAriaLabel: '24小时太阳高度轨迹与晨昏地平线图',
  },
  ja: {
    useGeo: '現在地',
    customOption: 'カスタム座標',
    myLocationOption: '現在地',
    settingsBtn: '座標・都市設定',
    settingsTitle: '都市プリセット＆カスタム緯度経度',
    latLabel: '緯度 (°N)',
    lonLabel: '経度 (°E)',
    tzLabel: 'UTC オフセット (h)',
    maxAlt: '南中高度',
    sunrise: '日の出',
    sunset: '日の入り',
    solarNoon: '南中',
    dayLength: '昼の長さ',
    morningLight: '朝の光',
    eveningLight: '夕方の光',
    goldenHour: 'ゴールデン',
    blueHour: 'ブルー',
    daylightCard: '太陽・昼の長さ',
    twilightTitle: '薄明時刻表（市民・航海・天文）',
    dawnCol: '夜明け',
    duskCol: '日没後',
    civil: '市民薄明 (−6°)',
    nautical: '航海薄明 (−12°)',
    astro: '天文薄明 (−18°)',
    illumination: '輝面比',
    lunarAge: '月齢',
    nextFull: '満月',
    nextNew: '新月',
    daysShort: '日',
    phaseDaylight: '日中',
    phaseGolden: 'ゴールデンアワー',
    phaseBlue: 'ブルーアワー',
    phaseTwilight: '薄明',
    phaseNight: '夜間',
    horizonLabel: '地平線 0°',
    arcHint: '太陽軌道グラフ上をホバーまたはドラッグすると、任意の時刻の太陽高度と空のフェーズを確認できます。',
    arcAriaLabel: '24時間太陽高度アーク＆薄明ホライズンチャート',
  },
}

function parseClampedNumeric(raw: string, min: number, max: number, fallback: number): number {
  const trimmed = raw.trim()
  if (
    !trimmed ||
    trimmed === '-' ||
    trimmed === '+' ||
    trimmed === '.' ||
    trimmed === '-.' ||
    trimmed === '+.'
  ) {
    return fallback
  }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

// SVG plot geometry constants
const SVG_W = 880
const SVG_H = 286
const PLOT_L = 44
const PLOT_R = 856
const PLOT_T = 26
const PLOT_B = 250
const PLOT_W = PLOT_R - PLOT_L
const PLOT_H = PLOT_B - PLOT_T
const ALT_MAX = 90
const ALT_MIN = -60

function minToX(min: number): number {
  return PLOT_L + (wrapMin(min) / 1440) * PLOT_W
}

function altToY(altDeg: number): number {
  const clamped = Math.max(ALT_MIN, Math.min(ALT_MAX, altDeg))
  return PLOT_T + ((ALT_MAX - clamped) / (ALT_MAX - ALT_MIN)) * PLOT_H
}

function wrappedMinuteBands(
  startMin: number | null,
  endMin: number | null,
): Array<{ x: number; w: number }> {
  if (
    startMin === null ||
    endMin === null ||
    Number.isNaN(startMin) ||
    Number.isNaN(endMin)
  ) {
    return []
  }
  const duration = endMin - startMin
  if (duration <= 0) return []
  if (duration >= 1440) return [{ x: PLOT_L, w: PLOT_W }]
  const s = wrapMin(startMin)
  const e = wrapMin(endMin)
  if (s <= e) {
    return [{ x: PLOT_L + (s / 1440) * PLOT_W, w: ((e - s) / 1440) * PLOT_W }]
  }
  const segs: Array<{ x: number; w: number }> = []
  if (1440 - s > 0) {
    segs.push({ x: PLOT_L + (s / 1440) * PLOT_W, w: ((1440 - s) / 1440) * PLOT_W })
  }
  if (e > 0) {
    segs.push({ x: PLOT_L, w: (e / 1440) * PLOT_W })
  }
  return segs
}

export function SunMoonGoldenHourTool() {
  const copy = useLocalizedCopy(COPY)
  const moonNames = useLocalizedCopy(MOON_NAMES)
  const svgUid = useId().replace(/:/g, '')

  const [dateStr, setDateStr] = useState('2026-12-09')
  const [latInput, setLatInput] = useState('39.9042')
  const [lonInput, setLonInput] = useState('116.4074')
  const [tzOffsetInput, setTzOffsetInput] = useState('8')
  const [selectedCity, setSelectedCity] = useState('Beijing')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [twilightOpen, setTwilightOpen] = useState(false)
  const [nowUtcMin, setNowUtcMin] = useState<number | null>(null)
  const [inspectMin, setInspectMin] = useState<number | null>(null)

  const lat = useMemo(() => parseClampedNumeric(latInput, -90, 90, 0), [latInput])
  const lon = useMemo(() => parseClampedNumeric(lonInput, -180, 180, 0), [lonInput])
  const tzOffset = useMemo(() => parseClampedNumeric(tzOffsetInput, -12, 14, 0), [tzOffsetInput])

  useEffect(() => {
    const syncClock = () => {
      const now = new Date()
      setNowUtcMin(now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60)
    }
    const init = new Date()
    setDateStr(`${init.getFullYear()}-${pad2(init.getMonth() + 1)}-${pad2(init.getDate())}`)
    syncClock()
    const timer = window.setInterval(syncClock, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const applyPreset = (city: CityPreset) => {
    setSelectedCity(city.name)
    setLatInput(String(city.lat))
    setLonInput(String(city.lon))
    setTzOffsetInput(String(city.tzOffset))
  }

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

  const liveLocalMin = useMemo(() => {
    if (nowUtcMin === null) return null
    return wrapMin(nowUtcMin + tzOffset * 60)
  }, [nowUtcMin, tzOffset])

  const activeMarkerMin = inspectMin ?? liveLocalMin

  const activeMarker = useMemo(() => {
    if (activeMarkerMin === null) return null
    const alt = computeSolarAltitude(
      activeMarkerMin,
      solar.solarNoonMin,
      solar.latRad,
      solar.declRad,
    )
    let phase = copy.phaseNight
    if (alt >= 6) phase = copy.phaseDaylight
    else if (alt >= -0.833) phase = copy.phaseGolden
    else if (alt >= -6) phase = copy.phaseBlue
    else if (alt >= -18) phase = copy.phaseTwilight

    return {
      min: activeMarkerMin,
      x: minToX(activeMarkerMin),
      y: altToY(alt),
      alt,
      phase,
      isInspect: inspectMin !== null,
    }
  }, [activeMarkerMin, solar, copy, inspectMin])

  // Build smooth 24h solar altitude curve + daylight dome area path
  const solarCurve = useMemo(() => {
    const steps = 144
    const pts: Array<{ x: number; y: number }> = []
    for (let i = 0; i <= steps; i++) {
      const m = (i / steps) * 1440
      const alt = computeSolarAltitude(m, solar.solarNoonMin, solar.latRad, solar.declRad)
      pts.push({
        x: PLOT_L + (i / steps) * PLOT_W,
        y: altToY(alt),
      })
    }
    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ')
    const yHorizon = altToY(0)
    const areaPath = `${linePath} L ${PLOT_R.toFixed(1)} ${yHorizon.toFixed(1)} L ${PLOT_L.toFixed(1)} ${yHorizon.toFixed(1)} Z`
    return { linePath, areaPath, yHorizon }
  }, [solar])

  const noonPeak = useMemo(() => {
    const noonWrapped = wrapMin(solar.solarNoonMin)
    const alt = computeSolarAltitude(noonWrapped, solar.solarNoonMin, solar.latRad, solar.declRad)
    return {
      x: minToX(noonWrapped),
      y: altToY(alt),
      alt,
      label: formatMinutes(solar.solarNoonMin),
    }
  }, [solar])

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
    const outerSweep = waxing ? 1 : 0
    const innerSweep = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1
    return `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`
  }, [moon.fraction])

  const handleArcPointer = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_W
    const ratio = Math.max(0, Math.min(1, (svgX - PLOT_L) / PLOT_W))
    setInspectMin(Math.round(ratio * 1440))
  }

  const handleArcPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore if pointer capture is unavailable
    }
    handleArcPointer(e)
  }

  const yHorizon = solarCurve.yHorizon
  const yGoldenTop = altToY(6)
  const yBlueBottom = altToY(-6)
  const yNautical = altToY(-12)
  const yAstro = altToY(-18)

  const goldenAmBands = wrappedMinuteBands(solar.sunrise, solar.goldenAmEnd)
  const goldenPmBands = wrappedMinuteBands(solar.goldenPmStart, solar.sunset)
  const blueAmBands = wrappedMinuteBands(solar.civilDawn, solar.blueAmEnd)
  const bluePmBands = wrappedMinuteBands(solar.bluePmStart, solar.civilDusk)

  const isPresetSelected = CITY_PRESETS.some((c) => c.name === selectedCity)

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          {/* Left: City Selector + GPS Locate + Date Picker */}
          <div className="flex flex-wrap items-center gap-2">
            <ToolSelect
              size="sm"
              value={isPresetSelected ? selectedCity : '__custom__'}
              onChange={(e) => {
                const found = CITY_PRESETS.find((c) => c.name === e.target.value)
                if (found) applyPreset(found)
              }}
              className="w-auto max-w-full"
            >
              {!isPresetSelected && (
                <option value="__custom__">
                  {selectedCity === 'My Location' ? copy.myLocationOption : copy.customOption}
                </option>
              )}
              {CITY_PRESETS.map((city) => (
                <option key={city.name} value={city.name}>
                  {city.name}
                </option>
              ))}
            </ToolSelect>

            <ToolButton size="sm" variant="secondary" onClick={applyGeolocation}>
              <MapPin className="h-3.5 w-3.5" />
              <span>{copy.useGeo}</span>
            </ToolButton>

            <ToolInput
              size="sm"
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-auto"
            />
          </div>

          {/* Right: Coordinates Pill + Peak Alt + Copy + Coordinates Drawer */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSettingsOpen((o) => !o)}
              className="pt-mono hidden cursor-pointer items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs tabular-nums text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] xl:inline-flex"
            >
              {formatCoord(lat, lon, tzOffset)}
            </button>

            <ToolBadge tone="accent">
              <Sun className="h-3 w-3" />
              <span>
                {copy.maxAlt} {solar.maxElevation.toFixed(1)}°
              </span>
            </ToolBadge>

            <CopyButton value={summary} />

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
          </div>
        </div>

        {/* Collapsible Coordinates & Quick City Presets Drawer */}
        {settingsOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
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

            <div className="flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((city) => (
                <ToolButton
                  key={city.name}
                  size="sm"
                  variant={selectedCity === city.name ? 'primary' : 'ghost'}
                  onClick={() => applyPreset(city)}
                >
                  {city.name}
                </ToolButton>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-3">
              <ToolField label={copy.latLabel}>
                <ToolInput
                  size="sm"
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
                  size="sm"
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
                  size="sm"
                  type="text"
                  inputMode="decimal"
                  value={tzOffsetInput}
                  onChange={(e) => setTzOffsetInput(e.target.value)}
                />
              </ToolField>
            </div>
          </div>
        )}

        {/* Centerpiece: Live Solar Arc SVG + Compact Golden/Blue/Daylight/Moon Readout Strip */}
        <div className="flex flex-col gap-3 py-1 lg:my-auto">
          {/* svh-Scaled Live Solar Arc & Twilight Horizon SVG */}
          <div className="relative overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-slate-950">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label={copy.arcAriaLabel}
              onPointerMove={handleArcPointer}
              onPointerDown={handleArcPointerDown}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                }
              }}
              onPointerLeave={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
                  setInspectMin(null)
                }
              }}
              className="block h-auto max-h-[clamp(220px,calc(100svh-28rem),380px)] w-full cursor-crosshair select-none touch-pan-y"
            >
              <defs>
                <linearGradient id={`${svgUid}-sky-above`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0c1936" />
                  <stop offset="72%" stopColor="#162d55" />
                  <stop offset="100%" stopColor="#263c5e" />
                </linearGradient>
                <linearGradient id={`${svgUid}-sky-below`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f172a" />
                  <stop offset="45%" stopColor="#090f1f" />
                  <stop offset="100%" stopColor="#050812" />
                </linearGradient>
                <linearGradient id={`${svgUid}-solar-dome`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.06" />
                </linearGradient>
                <clipPath id={`${svgUid}-above-horizon`}>
                  <rect x={PLOT_L} y={PLOT_T} width={PLOT_W} height={yHorizon - PLOT_T} />
                </clipPath>
                <clipPath id={`${svgUid}-below-horizon`}>
                  <rect x={PLOT_L} y={yHorizon} width={PLOT_W} height={PLOT_B - yHorizon} />
                </clipPath>
              </defs>

              {/* Sky & Sub-Horizon Matte Backdrop */}
              <rect
                x={PLOT_L}
                y={PLOT_T}
                width={PLOT_W}
                height={yHorizon - PLOT_T}
                fill={`url(#${svgUid}-sky-above)`}
              />
              <rect
                x={PLOT_L}
                y={yHorizon}
                width={PLOT_W}
                height={PLOT_B - yHorizon}
                fill={`url(#${svgUid}-sky-below)`}
              />

              {/* Horizontal Golden Hour (+0°..+6°) & Blue Hour (-6°..0°) Elevation Bands */}
              <rect
                x={PLOT_L}
                y={yGoldenTop}
                width={PLOT_W}
                height={yHorizon - yGoldenTop}
                fill="#f59e0b"
                fillOpacity="0.11"
              />
              <rect
                x={PLOT_L}
                y={yHorizon}
                width={PLOT_W}
                height={yBlueBottom - yHorizon}
                fill="#3b82f6"
                fillOpacity="0.14"
              />

              {/* Vertical Golden Hour & Blue Hour Window Ribbons */}
              {[...blueAmBands, ...bluePmBands].map((seg, i) => (
                <rect
                  key={`blue-${i}`}
                  x={seg.x}
                  y={PLOT_T}
                  width={seg.w}
                  height={PLOT_H}
                  fill="#60a5fa"
                  fillOpacity="0.14"
                />
              ))}
              {[...goldenAmBands, ...goldenPmBands].map((seg, i) => (
                <rect
                  key={`gold-${i}`}
                  x={seg.x}
                  y={PLOT_T}
                  width={seg.w}
                  height={PLOT_H}
                  fill="#fbbf24"
                  fillOpacity="0.15"
                />
              ))}

              {/* Subtle Vertical Hour Gridlines */}
              {[3, 6, 9, 12, 15, 18, 21].map((h) => {
                const x = PLOT_L + (h / 24) * PLOT_W
                return (
                  <line
                    key={h}
                    x1={x}
                    y1={PLOT_T}
                    x2={x}
                    y2={PLOT_B}
                    stroke="#94a3b8"
                    strokeOpacity="0.13"
                    strokeWidth="1"
                  />
                )
              })}

              {/* Altitude Reference Lines (+60°, +30°, Civil -6°, Nautical -12°, Astro -18°) */}
              {[60, 30].map((deg) => (
                <line
                  key={deg}
                  x1={PLOT_L}
                  y1={altToY(deg)}
                  x2={PLOT_R}
                  y2={altToY(deg)}
                  stroke="#94a3b8"
                  strokeOpacity="0.14"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
              ))}
              <line
                x1={PLOT_L}
                y1={yBlueBottom}
                x2={PLOT_R}
                y2={yBlueBottom}
                stroke="#60a5fa"
                strokeOpacity="0.28"
                strokeDasharray="2 4"
                strokeWidth="1"
              />
              <line
                x1={PLOT_L}
                y1={yNautical}
                x2={PLOT_R}
                y2={yNautical}
                stroke="#6366f1"
                strokeOpacity="0.22"
                strokeDasharray="2 4"
                strokeWidth="1"
              />
              <line
                x1={PLOT_L}
                y1={yAstro}
                x2={PLOT_R}
                y2={yAstro}
                stroke="#818cf8"
                strokeOpacity="0.22"
                strokeDasharray="2 4"
                strokeWidth="1"
              />

              {/* Crisp Horizon 0° Rule */}
              <line
                x1={PLOT_L}
                y1={yHorizon}
                x2={PLOT_R}
                y2={yHorizon}
                stroke="#e2e8f0"
                strokeOpacity="0.55"
                strokeWidth="1.25"
              />

              {/* Daylight Filled Dome Clipped Above Horizon */}
              <path
                d={solarCurve.areaPath}
                fill={`url(#${svgUid}-solar-dome)`}
                clipPath={`url(#${svgUid}-above-horizon)`}
              />

              {/* Solar Altitude Curve: Cool Below Horizon + Warm Gold Above Horizon */}
              <path
                d={solarCurve.linePath}
                fill="none"
                stroke="#64748b"
                strokeWidth="1.75"
                strokeDasharray="4 4"
                clipPath={`url(#${svgUid}-below-horizon)`}
              />
              <path
                d={solarCurve.linePath}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.6"
                strokeLinecap="round"
                clipPath={`url(#${svgUid}-above-horizon)`}
              />

              {/* Sunrise / Sunset Horizon Crossing Markers */}
              {solar.sunrise !== null && (
                <g>
                  <circle
                    cx={minToX(solar.sunrise)}
                    cy={yHorizon}
                    r="4.2"
                    fill="#fbbf24"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                  <text
                    x={Math.max(PLOT_L + 44, minToX(solar.sunrise) - 6)}
                    y={yHorizon - 10}
                    textAnchor="end"
                    fill="#fde68a"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    ↑ {formatMinutes(solar.sunrise)}
                  </text>
                </g>
              )}

              {solar.sunset !== null && (
                <g>
                  <circle
                    cx={minToX(solar.sunset)}
                    cy={yHorizon}
                    r="4.2"
                    fill="#f97316"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                  <text
                    x={Math.min(PLOT_R - 44, minToX(solar.sunset) + 6)}
                    y={yHorizon - 10}
                    textAnchor="start"
                    fill="#fed7aa"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    ↓ {formatMinutes(solar.sunset)}
                  </text>
                </g>
              )}

              {/* Solar Noon Apex Marker */}
              <g>
                <line
                  x1={noonPeak.x}
                  y1={noonPeak.y}
                  x2={noonPeak.x}
                  y2={yHorizon}
                  stroke="#fbbf24"
                  strokeOpacity="0.28"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
                <circle
                  cx={noonPeak.x}
                  cy={noonPeak.y}
                  r="3.5"
                  fill="#fef08a"
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                <text
                  x={Math.max(PLOT_L + 58, Math.min(PLOT_R - 58, noonPeak.x))}
                  y={Math.max(PLOT_T + 14, noonPeak.y - 10)}
                  textAnchor="middle"
                  fill="#fef08a"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {copy.solarNoon} {noonPeak.label} · {noonPeak.alt.toFixed(1)}°
                </text>
              </g>

              {/* Live Sun / Scrubbed Inspection Position */}
              {activeMarker && (
                <g>
                  <line
                    x1={activeMarker.x}
                    y1={PLOT_T}
                    x2={activeMarker.x}
                    y2={PLOT_B}
                    stroke={activeMarker.alt >= 0 ? '#fde047' : '#93c5fd'}
                    strokeOpacity="0.45"
                    strokeWidth="1.25"
                  />
                  <circle
                    cx={activeMarker.x}
                    cy={activeMarker.y}
                    r="11"
                    fill={activeMarker.alt >= 0 ? '#fbbf24' : '#60a5fa'}
                    fillOpacity="0.22"
                  />
                  <circle
                    cx={activeMarker.x}
                    cy={activeMarker.y}
                    r="5.5"
                    fill={activeMarker.alt >= 0 ? '#fef08a' : '#bfdbfe'}
                    stroke={activeMarker.alt >= 0 ? '#f59e0b' : '#3b82f6'}
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* Top-Left Live / Inspected Telemetry HUD */}
              {activeMarker && (
                <g transform={`translate(${PLOT_L + 10}, ${PLOT_T + 8})`}>
                  <rect
                    x="0"
                    y="0"
                    width="256"
                    height="24"
                    rx="12"
                    fill="#020617"
                    fillOpacity="0.78"
                    stroke="#334155"
                    strokeWidth="1"
                  />
                  <circle
                    cx="13"
                    cy="12"
                    r="3.5"
                    fill={activeMarker.isInspect ? '#38bdf8' : '#22c55e'}
                  />
                  <text
                    x="24"
                    y="15.5"
                    fill="#f8fafc"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {formatMinutes(activeMarker.min)} ·{' '}
                    {activeMarker.alt >= 0 ? '+' : '−'}
                    {Math.abs(activeMarker.alt).toFixed(1)}° · {activeMarker.phase}
                  </text>
                </g>
              )}

              {/* Right-Aligned Horizon Legend */}
              <text
                x={PLOT_R - 6}
                y={yHorizon - 5}
                textAnchor="end"
                fill="#cbd5e1"
                fillOpacity="0.65"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {copy.horizonLabel}
              </text>

              {/* Left Y-Axis Degree Labels */}
              {[60, 30, 0, -18].map((deg) => (
                <text
                  key={deg}
                  x={PLOT_L - 7}
                  y={altToY(deg) + 3.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {deg > 0 ? `+${deg}°` : `${deg}°`}
                </text>
              ))}

              {/* Bottom 24h Time Axis Ticks & Labels */}
              {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => {
                const x = PLOT_L + (h / 24) * PLOT_W
                return (
                  <g key={h}>
                    <line
                      x1={x}
                      y1={PLOT_B}
                      x2={x}
                      y2={PLOT_B + 5}
                      stroke="#64748b"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={PLOT_B + 19}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10.5"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {pad2(h)}:00
                    </text>
                  </g>
                )
              })}

              {/* Plot Frame Hairline */}
              <rect
                x={PLOT_L}
                y={PLOT_T}
                width={PLOT_W}
                height={PLOT_H}
                fill="none"
                stroke="#334155"
                strokeOpacity="0.7"
                strokeWidth="1"
              />
            </svg>
          </div>

          {/* Compact Readout Strip: Daylight · Morning Light · Evening Light · Moon Phase */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {/* Daylight & Sun */}
            <div className="rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
              <div className="pt-label mb-1.5 text-[var(--pt-ink-muted)]">
                {copy.daylightCard}
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[var(--pt-ink-soft)]">
                  {copy.sunrise} / {copy.sunset}
                </span>
                <span className="pt-mono font-bold tabular-nums text-[var(--pt-ink)]">
                  {formatMinutes(solar.sunrise)} – {formatMinutes(solar.sunset)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                <span>
                  {copy.dayLength} {formatDuration(solar.dayLengthMin)}
                </span>
                <span>
                  {copy.solarNoon} {formatMinutes(solar.solarNoonMin)}
                </span>
              </div>
            </div>

            {/* Morning Golden & Blue Hour */}
            <div className="rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
              <div className="pt-label mb-1.5 text-[var(--pt-ink-muted)]">
                {copy.morningLight}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pt-ink-soft)]">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  {copy.goldenHour}
                </span>
                <span className="pt-mono text-xs font-bold tabular-nums text-[var(--pt-ink)]">
                  {formatMinutes(solar.sunrise)} – {formatMinutes(solar.goldenAmEnd)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pt-ink-soft)]">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  {copy.blueHour}
                </span>
                <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                  {formatMinutes(solar.civilDawn)} – {formatMinutes(solar.blueAmEnd)}
                </span>
              </div>
            </div>

            {/* Evening Golden & Blue Hour */}
            <div className="rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
              <div className="pt-label mb-1.5 text-[var(--pt-ink-muted)]">
                {copy.eveningLight}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pt-ink-soft)]">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  {copy.goldenHour}
                </span>
                <span className="pt-mono text-xs font-bold tabular-nums text-[var(--pt-ink)]">
                  {formatMinutes(solar.goldenPmStart)} – {formatMinutes(solar.sunset)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pt-ink-soft)]">
                  <span className="h-2 w-2 rounded-full bg-indigo-400" />
                  {copy.blueHour}
                </span>
                <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                  {formatMinutes(solar.bluePmStart)} – {formatMinutes(solar.civilDusk)}
                </span>
              </div>
            </div>

            {/* Compact Moon Phase & Illumination */}
            <div className="flex items-center gap-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
              <svg
                viewBox="0 0 80 80"
                className="h-12 w-12 shrink-0 rounded-full border border-[var(--pt-border)] bg-slate-900"
                aria-label={moonNames[moon.phaseKey]}
              >
                <circle cx="40" cy="40" r="32" fill="#1e293b" />
                {moonLitPath && <path d={moonLitPath} fill="#f8fafc" />}
              </svg>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-[var(--pt-ink)]">
                  {moonNames[moon.phaseKey]}
                </div>
                <div className="mt-0.5 pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                  {copy.illumination} {moon.illumination.toFixed(0)}% · {copy.lunarAge}{' '}
                  {moon.ageDays.toFixed(1)}
                  {copy.daysShort}
                </div>
                <div className="mt-0.5 pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  {copy.nextFull} {moon.daysToFull}
                  {copy.daysShort} · {copy.nextNew} {moon.daysToNew}
                  {copy.daysShort}
                </div>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Expandable Full Twilight Schedule (keeps primary stage inside desktop first screen) */}
      <section data-pt-tool-panel="true" className="pt-panel overflow-hidden">
        <button
          type="button"
          aria-expanded={twilightOpen}
          onClick={() => setTwilightOpen((o) => !o)}
          className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--pt-surface-alt)] sm:px-5"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
            <span className="pt-label truncate text-[var(--pt-ink)]">
              {copy.twilightTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] sm:inline">
              −6° {formatMinutes(solar.civilDawn)} / {formatMinutes(solar.civilDusk)} · −12°{' '}
              {formatMinutes(solar.nauticalDawn)} / {formatMinutes(solar.nauticalDusk)} · −18°{' '}
              {formatMinutes(solar.astroDawn)} / {formatMinutes(solar.astroDusk)}
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 text-[var(--pt-ink-muted)] transition-transform duration-200',
                twilightOpen && 'rotate-180',
              )}
            />
          </div>
        </button>

        {twilightOpen && (
          <div className="border-t border-[var(--pt-border-subtle)] px-3.5 py-3 sm:px-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border-subtle)] text-[var(--pt-ink-muted)]">
                    <th className="pb-2 font-semibold">{copy.twilightTitle}</th>
                    <th className="pb-2 text-right font-semibold">{copy.dawnCol}</th>
                    <th className="pb-2 text-right font-semibold">{copy.duskCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono tabular-nums">
                  <tr>
                    <td className="py-2 font-sans text-[var(--pt-ink-soft)]">{copy.civil}</td>
                    <td className="py-2 text-right font-semibold text-[var(--pt-ink)]">
                      {formatMinutes(solar.civilDawn)}
                    </td>
                    <td className="py-2 text-right font-semibold text-[var(--pt-ink)]">
                      {formatMinutes(solar.civilDusk)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-sans text-[var(--pt-ink-soft)]">{copy.nautical}</td>
                    <td className="py-2 text-right font-semibold text-[var(--pt-ink)]">
                      {formatMinutes(solar.nauticalDawn)}
                    </td>
                    <td className="py-2 text-right font-semibold text-[var(--pt-ink)]">
                      {formatMinutes(solar.nauticalDusk)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-sans text-[var(--pt-ink-soft)]">{copy.astro}</td>
                    <td className="py-2 text-right font-semibold text-[var(--pt-ink)]">
                      {formatMinutes(solar.astroDawn)}
                    </td>
                    <td className="py-2 text-right font-semibold text-[var(--pt-ink)]">
                      {formatMinutes(solar.astroDusk)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* External Hint Line (outside the primary stage panel) */}
      <p className="px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.arcHint}
      </p>
    </div>
  )
}
