import {
  Compass,
  Download,
  Globe,
  Grid3x3,
  Layers,
  MapPin,
  Navigation,
  RotateCcw,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type InputMode = 'auto' | 'coord' | 'geohash' | 'pluscode'
type InputDatum = 'wgs84' | 'gcj02' | 'bd09'
type DetectedKind = 'coord' | 'geohash' | 'pluscode'

interface LatLng {
  lat: number
  lng: number
}

interface BoundsBox {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
}

interface DecodedGeohash extends LatLng, BoundsBox {
  latErr: number
  lngErr: number
  widthMeters: number
  heightMeters: number
}

interface DecodedPlusCode extends LatLng, BoundsBox {
  codeLength: number
}

interface ParsedLocation {
  wgs84: LatLng
  kind: DetectedKind
  sourceHash?: string
  sourcePlusCode?: string
  bounds?: BoundsBox
}

interface CityPreset {
  id: string
  lat: number
  lng: number
  label: Record<LocaleId, string>
}

const PI = Math.PI
const KRASOVSKY_A = 6378245.0
const KRASOVSKY_EE = 0.00669342162296594323
const X_PI = (PI * 3000.0) / 180.0
const EARTH_RADIUS_M = 6371008.8

const GEOHASH_ALPHABET = '0123456789bcdefghjkmnpqrstuvwxyz'
const OLC_ALPHABET = '23456789CFGHJMPQRVWX'
const OLC_PAIR_RESOLUTIONS = [20, 1, 0.05, 0.0025, 0.000125] as const
const OLC_FINAL_LAT_PRECISION = 25_000_000 // 8000 * 5^5
const OLC_FINAL_LNG_PRECISION = 8_192_000 // 8000 * 4^5

const CARDINALS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const

const NEIGHBOR_GRID: ReadonlyArray<{
  dir: string
  dLat: number
  dLng: number
  isCenter?: boolean
}> = [
  { dir: 'NW', dLat: 1, dLng: -1 },
  { dir: 'N', dLat: 1, dLng: 0 },
  { dir: 'NE', dLat: 1, dLng: 1 },
  { dir: 'W', dLat: 0, dLng: -1 },
  { dir: 'C', dLat: 0, dLng: 0, isCenter: true },
  { dir: 'E', dLat: 0, dLng: 1 },
  { dir: 'SW', dLat: -1, dLng: -1 },
  { dir: 'S', dLat: -1, dLng: 0 },
  { dir: 'SE', dLat: -1, dLng: 1 },
]

const LADDER_PRECISIONS = [4, 5, 6, 7, 8, 9] as const

const CITY_PRESETS: readonly CityPreset[] = [
  {
    id: 'tokyo',
    lat: 35.681236,
    lng: 139.767125,
    label: { en: 'Tokyo Station', 'zh-CN': '东京站', ja: '東京駅' },
  },
  {
    id: 'beijing',
    lat: 39.908722,
    lng: 116.397499,
    label: { en: 'Beijing Tiananmen', 'zh-CN': '北京天安门', ja: '北京天安門' },
  },
  {
    id: 'sf',
    lat: 37.774929,
    lng: -122.419418,
    label: { en: 'San Francisco', 'zh-CN': '旧金山', ja: 'サンフランシスコ' },
  },
  {
    id: 'london',
    lat: 51.507351,
    lng: -0.127758,
    label: { en: 'London', 'zh-CN': '伦敦', ja: 'ロンドン' },
  },
  {
    id: 'sydney',
    lat: -33.86882,
    lng: 151.20929,
    label: { en: 'Sydney', 'zh-CN': '悉尼', ja: 'シドニー' },
  },
  {
    id: 'nyc',
    lat: 40.712776,
    lng: -74.005974,
    label: { en: 'New York', 'zh-CN': '纽约', ja: 'ニューヨーク' },
  },
]

const SAMPLE_BATCH = `35.681236, 139.767125
39.908722, 116.397499
37°46'29.7"N 122°25'09.9"W
wx4g0b7
8Q7XMQJ8+FV`

// --- Pure Geodetic & Spatial Hash Algorithms ---

function toRad(deg: number): number {
  return (deg * PI) / 180
}

function toDeg(rad: number): number {
  return (rad * 180) / PI
}

function clampLat(lat: number): number {
  return Math.max(-90, Math.min(90, lat))
}

function wrapLng(lng: number): number {
  let v = ((lng + 180) % 360 + 360) % 360 - 180
  if (v === -180 && lng > 0) v = 180
  return v
}

function outOfChina(lat: number, lng: number): boolean {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x: number, y: number): number {
  let ret =
    -100.0 +
    2.0 * x +
    3.0 * y +
    0.2 * y * y +
    0.1 * x * y +
    0.2 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0
  return ret
}

function transformLng(x: number, y: number): number {
  let ret =
    300.0 +
    x +
    2.0 * y +
    0.1 * x * x +
    0.1 * x * y +
    0.1 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0
  return ret
}

function wgs84ToGcj02(pt: LatLng): LatLng {
  if (outOfChina(pt.lat, pt.lng)) return { ...pt }
  let dLat = transformLat(pt.lng - 105.0, pt.lat - 35.0)
  let dLng = transformLng(pt.lng - 105.0, pt.lat - 35.0)
  const radLat = (pt.lat / 180.0) * PI
  const sinLat = Math.sin(radLat)
  const magic = 1 - KRASOVSKY_EE * sinLat * sinLat
  const sqrtMagic = Math.sqrt(magic)
  dLat =
    (dLat * 180.0) /
    (((KRASOVSKY_A * (1 - KRASOVSKY_EE)) / (magic * sqrtMagic)) * PI)
  dLng = (dLng * 180.0) / ((KRASOVSKY_A / sqrtMagic) * Math.cos(radLat) * PI)
  return { lat: pt.lat + dLat, lng: pt.lng + dLng }
}

function gcj02ToWgs84(pt: LatLng): LatLng {
  if (outOfChina(pt.lat, pt.lng)) return { ...pt }
  let wLat = pt.lat
  let wLng = pt.lng
  for (let i = 0; i < 12; i++) {
    const projected = wgs84ToGcj02({ lat: wLat, lng: wLng })
    const dLat = projected.lat - pt.lat
    const dLng = projected.lng - pt.lng
    wLat -= dLat
    wLng -= dLng
    if (Math.abs(dLat) < 1e-11 && Math.abs(dLng) < 1e-11) break
  }
  return { lat: wLat, lng: wLng }
}

function gcj02ToBd09(pt: LatLng): LatLng {
  const z = Math.sqrt(pt.lng * pt.lng + pt.lat * pt.lat) + 0.00002 * Math.sin(pt.lat * X_PI)
  const theta = Math.atan2(pt.lat, pt.lng) + 0.000003 * Math.cos(pt.lng * X_PI)
  return {
    lat: z * Math.sin(theta) + 0.006,
    lng: z * Math.cos(theta) + 0.0065,
  }
}

function bd09ToGcj02(pt: LatLng): LatLng {
  const x = pt.lng - 0.0065
  const y = pt.lat - 0.006
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI)
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI)
  return {
    lat: z * Math.sin(theta),
    lng: z * Math.cos(theta),
  }
}

function convertToWgs84(pt: LatLng, datum: InputDatum): LatLng {
  if (datum === 'wgs84') return pt
  if (datum === 'gcj02') return gcj02ToWgs84(pt)
  return gcj02ToWgs84(bd09ToGcj02(pt))
}

function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

function initialBearing(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const dLng = toRad(b.lng - a.lng)
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

function bearingToCardinal(deg: number): string {
  return CARDINALS[Math.round(deg / 22.5) % 16]
}

function sphericalMidpoint(a: LatLng, b: LatLng): LatLng {
  const lat1 = toRad(a.lat)
  const lng1 = toRad(a.lng)
  const lat2 = toRad(b.lat)
  const dLng = toRad(b.lng - a.lng)
  const bx = Math.cos(lat2) * Math.cos(dLng)
  const by = Math.cos(lat2) * Math.sin(dLng)
  const midLat = Math.atan2(
    Math.sin(lat1) + Math.sin(lat2),
    Math.sqrt((Math.cos(lat1) + bx) ** 2 + by ** 2),
  )
  const midLng = lng1 + Math.atan2(by, Math.cos(lat1) + bx)
  return { lat: toDeg(midLat), lng: wrapLng(toDeg(midLng)) }
}

function isValidGeohash(raw: string): boolean {
  const s = raw.trim().toLowerCase()
  if (s.length < 1 || s.length > 12) return false
  for (let i = 0; i < s.length; i++) {
    if (!GEOHASH_ALPHABET.includes(s[i])) return false
  }
  return true
}

function encodeGeohash(lat: number, lng: number, precision: number): string {
  const safeLat = clampLat(lat)
  const safeLng = wrapLng(lng)
  let latMin = -90
  let latMax = 90
  let lngMin = -180
  let lngMax = 180
  let isLngBit = true
  let bit = 0
  let ch = 0
  let hash = ''

  while (hash.length < precision) {
    if (isLngBit) {
      const mid = (lngMin + lngMax) / 2
      if (safeLng >= mid) {
        ch = (ch << 1) | 1
        lngMin = mid
      } else {
        ch = ch << 1
        lngMax = mid
      }
    } else {
      const mid = (latMin + latMax) / 2
      if (safeLat >= mid) {
        ch = (ch << 1) | 1
        latMin = mid
      } else {
        ch = ch << 1
        latMax = mid
      }
    }
    isLngBit = !isLngBit
    bit += 1
    if (bit === 5) {
      hash += GEOHASH_ALPHABET[ch]
      bit = 0
      ch = 0
    }
  }
  return hash
}

function decodeGeohash(raw: string): DecodedGeohash | null {
  const hash = raw.trim().toLowerCase()
  if (!isValidGeohash(hash)) return null
  let minLat = -90
  let maxLat = 90
  let minLng = -180
  let maxLng = 180
  let isLngBit = true

  for (let i = 0; i < hash.length; i++) {
    const idx = GEOHASH_ALPHABET.indexOf(hash[i])
    for (let mask = 16; mask >= 1; mask >>= 1) {
      if (isLngBit) {
        const mid = (minLng + maxLng) / 2
        if ((idx & mask) !== 0) minLng = mid
        else maxLng = mid
      } else {
        const mid = (minLat + maxLat) / 2
        if ((idx & mask) !== 0) minLat = mid
        else maxLat = mid
      }
      isLngBit = !isLngBit
    }
  }

  const lat = (minLat + maxLat) / 2
  const lng = (minLng + maxLng) / 2
  const widthMeters = haversineMeters({ lat, lng: minLng }, { lat, lng: maxLng })
  const heightMeters = haversineMeters({ lat: minLat, lng }, { lat: maxLat, lng })
  return {
    lat,
    lng,
    minLat,
    maxLat,
    minLng,
    maxLng,
    latErr: (maxLat - minLat) / 2,
    lngErr: (maxLng - minLng) / 2,
    widthMeters,
    heightMeters,
  }
}

function geohashNeighbor(hash: string, dLatStep: number, dLngStep: number): string | null {
  if (dLatStep === 0 && dLngStep === 0) return hash
  const decoded = decodeGeohash(hash)
  if (!decoded) return null
  const nextLat = decoded.lat + dLatStep * decoded.latErr * 2
  if (nextLat > 90 || nextLat < -90) return null
  const nextLng = wrapLng(decoded.lng + dLngStep * decoded.lngErr * 2)
  return encodeGeohash(nextLat, nextLng, hash.length)
}

function encodePlusCode(lat: number, lng: number, codeLength: 10 | 11 = 10): string {
  let safeLat = clampLat(lat)
  let safeLng = wrapLng(lng)
  if (safeLng === 180) safeLng = -180
  if (safeLat === 90) {
    safeLat -= codeLength === 11 ? 0.000025 : 0.000125
  }

  let latVal = Math.min(
    Math.floor(Number(((safeLat + 90) * OLC_FINAL_LAT_PRECISION).toFixed(6))),
    180 * OLC_FINAL_LAT_PRECISION - 1,
  )
  let lngVal = Math.min(
    Math.floor(Number(((safeLng + 180) * OLC_FINAL_LNG_PRECISION).toFixed(6))),
    360 * OLC_FINAL_LNG_PRECISION - 1,
  )

  const gridChars: string[] = []
  for (let i = 0; i < 5; i++) {
    const latDigit = latVal % 5
    const lngDigit = lngVal % 4
    gridChars.push(OLC_ALPHABET[latDigit * 4 + lngDigit])
    latVal = Math.floor(latVal / 5)
    lngVal = Math.floor(lngVal / 4)
  }
  gridChars.reverse()

  const pairChars: string[] = []
  for (let i = 0; i < 5; i++) {
    pairChars.push(OLC_ALPHABET[lngVal % 20])
    pairChars.push(OLC_ALPHABET[latVal % 20])
    latVal = Math.floor(latVal / 20)
    lngVal = Math.floor(lngVal / 20)
  }
  pairChars.reverse()

  const full = `${pairChars.slice(0, 8).join('')}+${pairChars.slice(8).join('')}${gridChars.join('')}`
  return full.slice(0, codeLength + 1)
}

function decodePlusCode(raw: string): DecodedPlusCode | null {
  const s = raw.trim().toUpperCase()
  const plusIdx = s.indexOf('+')
  if (plusIdx !== 8 || s.lastIndexOf('+') !== 8) return null
  const clean = s.slice(0, 8) + s.slice(9)
  if (clean.length < 10 || clean.length > 15) return null
  for (let i = 0; i < clean.length; i++) {
    if (!OLC_ALPHABET.includes(clean[i])) return null
  }
  const latFirst = OLC_ALPHABET.indexOf(clean[0])
  const lngFirst = OLC_ALPHABET.indexOf(clean[1])
  if (latFirst >= 9 || lngFirst >= 18) return null

  let minLat = -90
  let minLng = -180
  let latRes = 20
  let lngRes = 20

  for (let pair = 0; pair < 5; pair++) {
    latRes = OLC_PAIR_RESOLUTIONS[pair]
    lngRes = OLC_PAIR_RESOLUTIONS[pair]
    minLat += OLC_ALPHABET.indexOf(clean[pair * 2]) * latRes
    minLng += OLC_ALPHABET.indexOf(clean[pair * 2 + 1]) * lngRes
  }

  for (let i = 10; i < clean.length; i++) {
    const idx = OLC_ALPHABET.indexOf(clean[i])
    const row = Math.floor(idx / 4)
    const col = idx % 4
    latRes /= 5
    lngRes /= 4
    minLat += row * latRes
    minLng += col * lngRes
  }

  const maxLat = Math.min(90, minLat + latRes)
  const maxLng = Math.min(180, minLng + lngRes)
  return {
    minLat,
    maxLat,
    minLng,
    maxLng,
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2,
    codeLength: clean.length,
  }
}

function parseCoordString(raw: string): LatLng | null {
  const text = raw.trim()
  if (!text) return null

  // 1) DMS / DDM format (contains degree sign)
  if (text.includes('°')) {
    const dmsRegex =
      /([NSEW])?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*[′']\s*)?(?:(\d{1,2}(?:\.\d+)?)\s*[″"]\s*)?([NSEW])?/gi
    const parts: Array<{ value: number; hemi: string }> = []
    let match: RegExpExecArray | null
    while ((match = dmsRegex.exec(text)) !== null) {
      const hemi = (match[1] || match[5] || '').toUpperCase()
      const degStr = match[2]
      const deg = Number(degStr)
      const min = match[3] ? Number(match[3]) : 0
      const sec = match[4] ? Number(match[4]) : 0
      if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return null
      const mag = Math.abs(deg) + min / 60 + sec / 3600
      const sign = degStr.startsWith('-') || hemi === 'S' || hemi === 'W' ? -1 : 1
      parts.push({ value: sign * mag, hemi })
    }
    if (parts.length === 2) {
      let [first, second] = parts
      if ((first.hemi === 'E' || first.hemi === 'W') && (second.hemi === 'N' || second.hemi === 'S')) {
        ;[first, second] = [second, first]
      }
      if (Math.abs(first.value) <= 90 && Math.abs(second.value) <= 180) {
        return { lat: first.value, lng: second.value }
      }
    }
    return null
  }

  // 2) Decimal Degrees format: "35.681236, 139.767125" or "35.681N 139.767E"
  const decRegex =
    /^\(?\s*([NS])?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*([NS])?\s*[,;\s]+\s*([EW])?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*([EW])?\s*\)?$/i
  const decMatch = decRegex.exec(text)
  if (!decMatch) return null

  const latHemi = (decMatch[1] || decMatch[3] || '').toUpperCase()
  const lngHemi = (decMatch[4] || decMatch[6] || '').toUpperCase()
  let lat = Number(decMatch[2])
  let lng = Number(decMatch[5])
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (latHemi === 'S') lat = -Math.abs(lat)
  if (latHemi === 'N') lat = Math.abs(lat)
  if (lngHemi === 'W') lng = -Math.abs(lng)
  if (lngHemi === 'E') lng = Math.abs(lng)
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

function parseInput(raw: string, mode: InputMode, datum: InputDatum): ParsedLocation | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (mode === 'pluscode' || (mode === 'auto' && trimmed.includes('+'))) {
    const decoded = decodePlusCode(trimmed)
    if (decoded) {
      return {
        wgs84: { lat: decoded.lat, lng: decoded.lng },
        kind: 'pluscode',
        sourcePlusCode: trimmed.toUpperCase(),
        bounds: decoded,
      }
    }
    if (mode === 'pluscode') return null
  }

  if (mode === 'coord' || mode === 'auto') {
    const coord = parseCoordString(trimmed)
    if (coord) {
      return {
        wgs84: convertToWgs84(coord, datum),
        kind: 'coord',
      }
    }
    if (mode === 'coord') return null
  }

  if (mode === 'geohash' || mode === 'auto') {
    const decoded = decodeGeohash(trimmed)
    if (decoded) {
      return {
        wgs84: { lat: decoded.lat, lng: decoded.lng },
        kind: 'geohash',
        sourceHash: trimmed.toLowerCase(),
        bounds: decoded,
      }
    }
  }

  return null
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters)) return '—'
  if (meters >= 1000) return `${(meters / 1000).toFixed(meters >= 100_000 ? 1 : 2)} km`
  if (meters >= 10) return `${meters.toFixed(1)} m`
  if (meters >= 1) return `${meters.toFixed(2)} m`
  return `${(meters * 100).toFixed(1)} cm`
}

function formatDecPair(pt: LatLng): string {
  return `${pt.lat.toFixed(6)}, ${pt.lng.toFixed(6)}`
}

function formatDmsValue(value: number, posHemi: string, negHemi: string): string {
  const hemi = value < 0 ? negHemi : posHemi
  let totalSec = Math.round(Math.abs(value) * 3600 * 100) / 100
  let deg = Math.floor(totalSec / 3600)
  totalSec -= deg * 3600
  let min = Math.floor(totalSec / 60)
  let sec = totalSec - min * 60
  if (sec >= 59.995) {
    sec = 0
    min += 1
  }
  if (min >= 60) {
    min = 0
    deg += 1
  }
  const minStr = String(min).padStart(2, '0')
  const secStr = sec.toFixed(2).padStart(5, '0')
  return `${deg}°${minStr}'${secStr}"${hemi}`
}

function formatDdmValue(value: number, posHemi: string, negHemi: string): string {
  const hemi = value < 0 ? negHemi : posHemi
  const abs = Math.abs(value)
  let deg = Math.floor(abs)
  let min = (abs - deg) * 60
  if (min >= 59.99995) {
    min = 0
    deg += 1
  }
  return `${deg}°${min.toFixed(4).padStart(7, '0')}'${hemi}`
}

function formatDmsPair(pt: LatLng): string {
  return `${formatDmsValue(pt.lat, 'N', 'S')} ${formatDmsValue(pt.lng, 'E', 'W')}`
}

function formatDdmPair(pt: LatLng): string {
  return `${formatDdmValue(pt.lat, 'N', 'S')} ${formatDdmValue(pt.lng, 'E', 'W')}`
}

function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}

// --- Trilingual UI Copy ---

const COPY: Record<
  LocaleId,
  {
    eyebrowInput: string
    titleInput: string
    presetsLabel: string
    resetBtn: string
    modeLabel: string
    modeAuto: string
    modeCoord: string
    modeGeohash: string
    modePluscode: string
    inputLabel: string
    inputPlaceholder: string
    datumLabel: string
    datumWgs84: string
    datumGcj02: string
    datumBd09: string
    precisionLabel: string
    detectedCoord: string
    detectedGeohash: string
    detectedPluscode: string
    invalidInput: string
    statGeohash: string
    statPluscode: string
    statCellSize: string
    statError: string
    precisionChars: (n: number) => string
    eyebrowTable: string
    titleTable: string
    groupWgs84: string
    groupChina: string
    groupSpatial: string
    lblDecimal: string
    lblDms: string
    lblDdm: string
    lblGeoJson: string
    lblGcj02: string
    lblBd09: string
    outsideChinaTag: string
    insideChinaTag: string
    lblGeohashSelected: string
    lblGeohashLadder: string
    lblPlus10: string
    lblPlus11: string
    eyebrowNeighbors: string
    titleNeighbors: string
    neighborsHint: string
    bboxLabel: string
    centerTag: string
    eyebrowDistance: string
    titleDistance: string
    pointALabel: string
    pointBLabel: string
    pointBPlaceholder: string
    distStatLabel: string
    bearingStatLabel: string
    midpointStatLabel: string
    jumpMidpoint: string
    invalidPointB: string
    eyebrowBatch: string
    titleBatch: string
    batchHint: string
    batchInputLabel: string
    batchOutputLabel: string
    loadSample: string
    clearBtn: string
    downloadCsv: string
    batchSummary: (ok: number, fail: number) => string
  }
> = {
  en: {
    eyebrowInput: 'Coordinate & Spatial Hash Input',
    titleInput: 'Geohash, Plus Code & WGS84 / GCJ-02 / BD-09 Lab',
    presetsLabel: 'Quick City Presets',
    resetBtn: 'Reset',
    modeLabel: 'Input Mode',
    modeAuto: 'Auto-Detect',
    modeCoord: 'Lat / Lng',
    modeGeohash: 'Geohash',
    modePluscode: 'Plus Code',
    inputLabel: 'Location Input (Decimal, DMS, Geohash, or Plus Code)',
    inputPlaceholder: `e.g. 35.681236, 139.767125 or 35°40'52.4"N 139°46'01.6"E or xn76urx or 8Q7XMQJ8+FV`,
    datumLabel: 'Input Datum (for Lat/Lng)',
    datumWgs84: 'WGS84 (GPS / Global)',
    datumGcj02: 'GCJ-02 (Amap / Tencent)',
    datumBd09: 'BD-09 (Baidu Maps)',
    precisionLabel: 'Geohash Precision',
    detectedCoord: 'Lat / Lng',
    detectedGeohash: 'Geohash',
    detectedPluscode: 'Plus Code (OLC)',
    invalidInput: 'Unable to parse input. Enter Decimal Lat/Lng, DMS, a 1–12 char Geohash, or a full 10–11 char Plus Code.',
    statGeohash: 'Geohash',
    statPluscode: 'Plus Code (OLC)',
    statCellSize: 'Geohash Cell Size',
    statError: 'Center Error (±)',
    precisionChars: (n) => `${n} chars`,
    eyebrowTable: 'Coordinate Systems & Spatial Hashes',
    titleTable: 'Multi-Datum Conversion Table',
    groupWgs84: 'WGS84 (GPS / Standard)',
    groupChina: 'Chinese Map Datums',
    groupSpatial: 'Spatial Grid Encodings',
    lblDecimal: 'Decimal Degrees',
    lblDms: 'DMS (Deg Min Sec)',
    lblDdm: 'DDM (Deg Dec Min)',
    lblGeoJson: 'GeoJSON Point',
    lblGcj02: 'GCJ-02 (Mars / Amap / Tencent)',
    lblBd09: 'BD-09 (Baidu Maps)',
    outsideChinaTag: 'Outside CN (0 offset)',
    insideChinaTag: 'CN offset active',
    lblGeohashSelected: 'Selected Precision',
    lblGeohashLadder: 'Precision Ladder (Click to select)',
    lblPlus10: 'Plus Code (10-char ~14m)',
    lblPlus11: 'Plus Code (11-char ~3m)',
    eyebrowNeighbors: 'Spatial Adjacency Explorer',
    titleNeighbors: 'Interactive 3×3 Geohash Neighbors',
    neighborsHint: 'Click any adjacent cell to jump there and inspect its neighborhood.',
    bboxLabel: 'Cell Bounding Box (minLat, minLng, maxLat, maxLng)',
    centerTag: 'CENTER',
    eyebrowDistance: 'Spherical Geometry',
    titleDistance: 'Distance, Bearing & Midpoint Calculator',
    pointALabel: 'Point A (Current WGS84)',
    pointBLabel: 'Point B (Lat/Lng, DMS, Geohash, or Plus Code)',
    pointBPlaceholder: 'e.g. 39.908722, 116.397499 or wx4g0b7',
    distStatLabel: 'Haversine Distance',
    bearingStatLabel: 'Initial Compass Bearing',
    midpointStatLabel: 'Spherical Midpoint',
    jumpMidpoint: 'Jump to Midpoint',
    invalidPointB: 'Enter a valid Point B coordinate, Geohash, or Plus Code to calculate distance.',
    eyebrowBatch: 'Bulk Conversion',
    titleBatch: 'Batch Coordinate & Geohash to CSV',
    batchHint: 'One coordinate (Decimal/DMS), Geohash, or Plus Code per line. Lat/Lng lines use the selected Input Datum.',
    batchInputLabel: 'Input Lines',
    batchOutputLabel: 'CSV Output',
    loadSample: 'Load Sample',
    clearBtn: 'Clear',
    downloadCsv: 'Download .csv',
    batchSummary: (ok, fail) => `${ok} converted${fail > 0 ? ` · ${fail} invalid` : ''}`,
  },
  'zh-CN': {
    eyebrowInput: '坐标与空间网格输入',
    titleInput: 'Geohash、Plus Code 与 WGS84 / GCJ-02 / BD-09 转换实验室',
    presetsLabel: '常用城市预设',
    resetBtn: '重置',
    modeLabel: '输入模式',
    modeAuto: '自动识别',
    modeCoord: '经纬度',
    modeGeohash: 'Geohash',
    modePluscode: 'Plus Code',
    inputLabel: '位置输入（十进制度、度分秒 DMS、Geohash 或 Plus Code）',
    inputPlaceholder: `例如：35.681236, 139.767125 或 35°40'52.4"N 139°46'01.6"E 或 xn76urx 或 8Q7XMQJ8+FV`,
    datumLabel: '输入坐标系（经纬度生效）',
    datumWgs84: 'WGS84（GPS / 国际标准）',
    datumGcj02: 'GCJ-02（高德 / 腾讯火星）',
    datumBd09: 'BD-09（百度地图）',
    precisionLabel: 'Geohash 精度',
    detectedCoord: '经纬度坐标',
    detectedGeohash: 'Geohash 网格',
    detectedPluscode: 'Plus Code (OLC)',
    invalidInput: '无法解析输入。请输入十进制经纬度、度分秒 DMS、1–12 位 Geohash 或 10–11 位完整 Plus Code。',
    statGeohash: 'Geohash 编码',
    statPluscode: 'Plus Code (OLC)',
    statCellSize: '网格物理尺寸',
    statError: '中心误差 (±)',
    precisionChars: (n) => `${n} 位精度`,
    eyebrowTable: '多坐标系与空间编码对照',
    titleTable: '坐标系转换与编码结果表',
    groupWgs84: 'WGS84（GPS / 国际标准）',
    groupChina: '国内地图坐标系',
    groupSpatial: '空间网格编码',
    lblDecimal: '十进制度 (Decimal)',
    lblDms: '度分秒 (DMS)',
    lblDdm: '度分 (DDM)',
    lblGeoJson: 'GeoJSON Point',
    lblGcj02: 'GCJ-02（高德 / 腾讯）',
    lblBd09: 'BD-09（百度地图）',
    outsideChinaTag: '境外坐标（无加密偏移）',
    insideChinaTag: '已应用国测局偏移',
    lblGeohashSelected: '当前精度 Geohash',
    lblGeohashLadder: '多精度阶梯（点击切换）',
    lblPlus10: 'Plus Code（10位 ~14m）',
    lblPlus11: 'Plus Code（11位 ~3m）',
    eyebrowNeighbors: '空间邻域探索',
    titleNeighbors: '3×3 Geohash 邻格交互地图',
    neighborsHint: '点击任意相邻格子即可跳转至该网格中心，连续漫游周边编码。',
    bboxLabel: '网格边界框 (minLat, minLng, maxLat, maxLng)',
    centerTag: '中心',
    eyebrowDistance: '球面几何测算',
    titleDistance: '两点距离、方位角与中点计算器',
    pointALabel: '起点 A（当前 WGS84）',
    pointBLabel: '终点 B（经纬度 / DMS / Geohash / Plus Code）',
    pointBPlaceholder: '例如：39.908722, 116.397499 或 wx4g0b7',
    distStatLabel: 'Haversine 球面距离',
    bearingStatLabel: '初始真北方位角',
    midpointStatLabel: '球面中点坐标',
    jumpMidpoint: '跳转到中点',
    invalidPointB: '请输入有效的终点 B 坐标、Geohash 或 Plus Code 以计算距离与方位。',
    eyebrowBatch: '批量转换导出',
    titleBatch: '批量坐标 / Geohash 转 CSV',
    batchHint: '每行输入一个坐标（十进制/DMS）、Geohash 或 Plus Code；经纬度行按上方所选输入坐标系转换。',
    batchInputLabel: '批量输入（每行一条）',
    batchOutputLabel: 'CSV 输出结果',
    loadSample: '加载示例',
    clearBtn: '清空',
    downloadCsv: '下载 .csv',
    batchSummary: (ok, fail) => `已转换 ${ok} 条${fail > 0 ? ` · ${fail} 条无效` : ''}`,
  },
  ja: {
    eyebrowInput: '座標・空間ハッシュ入力',
    titleInput: 'Geohash・Plus Code・WGS84 / GCJ-02 / BD-09 変換ラボ',
    presetsLabel: '都市プリセット',
    resetBtn: 'リセット',
    modeLabel: '入力モード',
    modeAuto: '自動判別',
    modeCoord: '緯度 / 経度',
    modeGeohash: 'Geohash',
    modePluscode: 'Plus Code',
    inputLabel: '位置入力（10進度・DMS・Geohash・Plus Code）',
    inputPlaceholder: `例: 35.681236, 139.767125 / 35°40'52.4"N 139°46'01.6"E / xn76urx / 8Q7XMQJ8+FV`,
    datumLabel: '入力測地系（緯度経度用）',
    datumWgs84: 'WGS84（GPS / 世界標準）',
    datumGcj02: 'GCJ-02（高徳 / 騰訊）',
    datumBd09: 'BD-09（百度地図）',
    precisionLabel: 'Geohash 桁数',
    detectedCoord: '緯度・経度',
    detectedGeohash: 'Geohash',
    detectedPluscode: 'Plus Code (OLC)',
    invalidInput: '入力を解析できません。10進緯度経度・DMS・1〜12桁 Geohash・10〜11桁 Plus Code を入力してください。',
    statGeohash: 'Geohash',
    statPluscode: 'Plus Code (OLC)',
    statCellSize: 'セルサイズ',
    statError: '中心誤差 (±)',
    precisionChars: (n) => `${n} 桁`,
    eyebrowTable: '測地系・空間コード一覧',
    titleTable: '座標系変換＆空間ハッシュ表',
    groupWgs84: 'WGS84（GPS / 標準）',
    groupChina: '中国地図座標系',
    groupSpatial: '空間グリッド符号',
    lblDecimal: '10進度 (Decimal)',
    lblDms: '度分秒 (DMS)',
    lblDdm: '度分 (DDM)',
    lblGeoJson: 'GeoJSON Point',
    lblGcj02: 'GCJ-02（高徳 / Tencent）',
    lblBd09: 'BD-09（Baidu Maps）',
    outsideChinaTag: '中国国外（オフセットなし）',
    insideChinaTag: '中国オフセット適用',
    lblGeohashSelected: '選択桁数 Geohash',
    lblGeohashLadder: '桁数ラダー（クリックで切替）',
    lblPlus10: 'Plus Code（10桁 約14m）',
    lblPlus11: 'Plus Code（11桁 約3m）',
    eyebrowNeighbors: '隣接セル探索',
    titleNeighbors: '3×3 Geohash 隣接グリッド',
    neighborsHint: '任意の隣接セルをクリックするとそのセルへ移動し、周囲を連続探索できます。',
    bboxLabel: 'セル境界ボックス (minLat, minLng, maxLat, maxLng)',
    centerTag: '中心',
    eyebrowDistance: '球面幾何計算',
    titleDistance: '距離・方位角・中点計算',
    pointALabel: '地点 A（現在の WGS84）',
    pointBLabel: '地点 B（緯度経度・DMS・Geohash・Plus Code）',
    pointBPlaceholder: '例: 39.908722, 116.397499 / wx4g0b7',
    distStatLabel: 'Haversine 距離',
    bearingStatLabel: '初期方位角',
    midpointStatLabel: '球面中点',
    jumpMidpoint: '中点へ移動',
    invalidPointB: '有効な地点 B（座標・Geohash・Plus Code）を入力すると距離と方位を計算します。',
    eyebrowBatch: '一括変換',
    titleBatch: '座標・Geohash 一括 CSV 変換',
    batchHint: '1行に1件（10進度/DMS・Geohash・Plus Code）を入力。緯度経度行には選択中の測地系を適用します。',
    batchInputLabel: '入力リスト（1行1件）',
    batchOutputLabel: 'CSV 出力',
    loadSample: 'サンプル読込',
    clearBtn: 'クリア',
    downloadCsv: 'CSV を保存',
    batchSummary: (ok, fail) => `${ok} 件変換${fail > 0 ? ` ・ ${fail} 件エラー` : ''}`,
  },
}

// --- Component ---

const SAMPLE_COORD_A = '35.681236, 139.767125'
const SAMPLE_COORD_B = '39.908722, 116.397499'

export function GeohashCoordCodecTool() {
  const copy = useLocalizedCopy(COPY)
  const localeCopy = useLocalizedCopy<LocaleId>({ en: 'en', 'zh-CN': 'zh-CN', ja: 'ja' })

  const [mode, setMode] = useState<InputMode>('auto')
  const [datum, setDatum] = useState<InputDatum>('wgs84')
  const [inputValue, setInputValue] = useState<string>('')
  const [precision, setPrecision] = useState<number>(7)
  const [pointBInput, setPointBInput] = useState<string>('')
  const [batchInput, setBatchInput] = useState<string>('')

  const parsed = useMemo(
    () => parseInput(inputValue, mode, datum),
    [inputValue, mode, datum],
  )

  const computed = useMemo(() => {
    if (!parsed) return null
    const wgs84 = parsed.wgs84
    const gcj02 = wgs84ToGcj02(wgs84)
    const bd09 = gcj02ToBd09(gcj02)
    const inChina = !outOfChina(wgs84.lat, wgs84.lng)

    const geohash = encodeGeohash(wgs84.lat, wgs84.lng, precision)
    const cell = decodeGeohash(geohash)!
    const plus10 = encodePlusCode(wgs84.lat, wgs84.lng, 10)
    const plus11 = encodePlusCode(wgs84.lat, wgs84.lng, 11)
    const geoJson = JSON.stringify({
      type: 'Point',
      coordinates: [Number(wgs84.lng.toFixed(6)), Number(wgs84.lat.toFixed(6))],
    })

    const ladder = LADDER_PRECISIONS.map((p) => ({
      p,
      hash: encodeGeohash(wgs84.lat, wgs84.lng, p),
    }))

    const neighbors = NEIGHBOR_GRID.map((n) => ({
      ...n,
      hash: geohashNeighbor(geohash, n.dLat, n.dLng),
    }))

    const bboxText = `${cell.minLat.toFixed(6)}, ${cell.minLng.toFixed(6)}, ${cell.maxLat.toFixed(6)}, ${cell.maxLng.toFixed(6)}`

    return {
      wgs84,
      gcj02,
      bd09,
      inChina,
      geohash,
      cell,
      plus10,
      plus11,
      geoJson,
      ladder,
      neighbors,
      bboxText,
    }
  }, [parsed, precision])

  const distanceCalc = useMemo(() => {
    if (!computed) return null
    const parsedB = parseInput(pointBInput, 'auto', datum)
    if (!parsedB) return null
    const meters = haversineMeters(computed.wgs84, parsedB.wgs84)
    const bearing = initialBearing(computed.wgs84, parsedB.wgs84)
    const cardinal = bearingToCardinal(bearing)
    const midpoint = sphericalMidpoint(computed.wgs84, parsedB.wgs84)
    const midGeohash = encodeGeohash(midpoint.lat, midpoint.lng, precision)
    return {
      pointB: parsedB.wgs84,
      meters,
      km: meters / 1000,
      miles: meters / 1609.344,
      bearing,
      cardinal,
      midpoint,
      midGeohash,
    }
  }, [computed, pointBInput, datum, precision])

  const batchResult = useMemo(() => {
    const lines = batchInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    const header =
      'input,wgs84_lat,wgs84_lng,gcj02_lat,gcj02_lng,bd09_lat,bd09_lng,geohash,pluscode'
    const rows: string[] = [header]
    let ok = 0
    let fail = 0
    for (const line of lines) {
      const p = parseInput(line, 'auto', datum)
      if (!p) {
        fail += 1
        rows.push(`${csvEscape(line)},INVALID,,,,,,,`)
        continue
      }
      ok += 1
      const gcj = wgs84ToGcj02(p.wgs84)
      const bd = gcj02ToBd09(gcj)
      const gh = encodeGeohash(p.wgs84.lat, p.wgs84.lng, precision)
      const pc = encodePlusCode(p.wgs84.lat, p.wgs84.lng, 10)
      rows.push(
        [
          csvEscape(line),
          p.wgs84.lat.toFixed(6),
          p.wgs84.lng.toFixed(6),
          gcj.lat.toFixed(6),
          gcj.lng.toFixed(6),
          bd.lat.toFixed(6),
          bd.lng.toFixed(6),
          gh,
          pc,
        ].join(','),
      )
    }
    return { csv: lines.length > 0 ? rows.join('\n') : '', ok, fail }
  }, [batchInput, datum, precision])

  const handleSelectPreset = (preset: CityPreset) => {
    setMode('auto')
    setDatum('wgs84')
    setInputValue(`${preset.lat.toFixed(6)}, ${preset.lng.toFixed(6)}`)
  }

  const handleJumpGeohash = (hash: string) => {
    setMode('auto')
    setPrecision(hash.length)
    setInputValue(hash)
  }

  const handleDownloadCsv = () => {
    if (!batchResult.csv || typeof window === 'undefined') return
    const blob = new Blob([batchResult.csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'panetool-geohash-coords.csv'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const detectedBadgeLabel = parsed
    ? parsed.kind === 'coord'
      ? copy.detectedCoord
      : parsed.kind === 'geohash'
        ? copy.detectedGeohash
        : copy.detectedPluscode
    : null

  return (
    <div className="space-y-4">
      {/* Input & Presets Panel */}
      <ToolPanel
        eyebrow={copy.eyebrowInput}
        title={copy.titleInput}
        actions={
          <div className="flex items-center gap-2">
            {detectedBadgeLabel && (
              <ToolBadge tone="accent">{detectedBadgeLabel}</ToolBadge>
            )}
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setMode('auto')
                setDatum('wgs84')
                setPrecision(7)
                setInputValue('35.681236, 139.767125')
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.resetBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3.5">
          {/* Quick City Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1 flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {copy.presetsLabel}:
            </span>
            {CITY_PRESETS.map((preset) => (
              <ToolButton
                key={preset.id}
                variant="secondary"
                size="sm"
                onClick={() => handleSelectPreset(preset)}
              >
                {preset.label[localeCopy]}
              </ToolButton>
            ))}
          </div>

          {/* Mode Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1">{copy.modeLabel}:</span>
            {(
              [
                ['auto', copy.modeAuto],
                ['coord', copy.modeCoord],
                ['geohash', copy.modeGeohash],
                ['pluscode', copy.modePluscode],
              ] as const
            ).map(([id, label]) => (
              <ToolButton
                key={id}
                variant={mode === id ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setMode(id)}
              >
                {label}
              </ToolButton>
            ))}
          </div>

          {/* Main Input Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <ToolField label={copy.inputLabel} className="md:col-span-6">
              <ToolInput
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={SAMPLE_COORD_A}
                className="pt-mono text-sm"
                spellCheck={false}
              />
            </ToolField>

            <ToolField label={copy.datumLabel} className="md:col-span-3">
              <ToolSelect
                value={datum}
                onChange={(e) => setDatum(e.target.value as InputDatum)}
                disabled={mode === 'geohash' || mode === 'pluscode'}
              >
                <option value="wgs84">{copy.datumWgs84}</option>
                <option value="gcj02">{copy.datumGcj02}</option>
                <option value="bd09">{copy.datumBd09}</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.precisionLabel} className="md:col-span-3">
              <ToolSelect
                value={precision}
                onChange={(e) => setPrecision(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((p) => (
                  <option key={p} value={p}>
                    {copy.precisionChars(p)}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          </div>

          {inputValue.trim() && !parsed && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {copy.invalidInput}
            </div>
          )}
        </div>
      </ToolPanel>

      {/* StatTile Strip */}
      {computed && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label={copy.statGeohash}
            value={computed.geohash}
            sub={copy.precisionChars(precision)}
          />
          <StatTile
            label={copy.statPluscode}
            value={computed.plus10}
            sub={`11c: ${computed.plus11}`}
          />
          <StatTile
            label={copy.statCellSize}
            value={`${formatDistance(computed.cell.widthMeters)} × ${formatDistance(computed.cell.heightMeters)}`}
            sub={`W × H (${precision}c)`}
          />
          <StatTile
            label={copy.statError}
            value={`±${formatDistance(computed.cell.heightMeters / 2)}`}
            sub={`lng ±${formatDistance(computed.cell.widthMeters / 2)}`}
          />
        </div>
      )}

      {/* Main Two-Column Workbench: Conversion Table + 3x3 Neighbor Grid */}
      {computed && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Coordinate System Conversion Table */}
          <ToolPanel
            eyebrow={copy.eyebrowTable}
            title={copy.titleTable}
            className="xl:col-span-7"
            actions={
              <ToolBadge tone={computed.inChina ? 'accent2' : 'neutral'}>
                <Globe className="h-3 w-3" />
                {computed.inChina ? copy.insideChinaTag : copy.outsideChinaTag}
              </ToolBadge>
            }
          >
            <div className="space-y-4">
              {/* WGS84 Group */}
              <div className="space-y-1.5">
                <div className="pt-label text-[var(--pt-accent)]">{copy.groupWgs84}</div>
                <div className="divide-y divide-[var(--pt-border)] border border-[var(--pt-border)]">
                  {[
                    { label: copy.lblDecimal, value: formatDecPair(computed.wgs84) },
                    { label: copy.lblDms, value: formatDmsPair(computed.wgs84) },
                    { label: copy.lblDdm, value: formatDdmPair(computed.wgs84) },
                    { label: copy.lblGeoJson, value: computed.geoJson },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="text-xs text-[var(--pt-ink-muted)]">{row.label}</span>
                      <div className="flex items-center gap-2">
                        <code className="pt-mono text-xs text-[var(--pt-ink)] break-all">
                          {row.value}
                        </code>
                        <CopyButton value={row.value} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chinese Map Datums */}
              <div className="space-y-1.5">
                <div className="pt-label text-[var(--pt-accent)]">{copy.groupChina}</div>
                <div className="divide-y divide-[var(--pt-border)] border border-[var(--pt-border)]">
                  {[
                    { label: copy.lblGcj02, value: formatDecPair(computed.gcj02) },
                    { label: copy.lblBd09, value: formatDecPair(computed.bd09) },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="text-xs text-[var(--pt-ink-muted)]">{row.label}</span>
                      <div className="flex items-center gap-2">
                        <code className="pt-mono text-xs text-[var(--pt-ink)]">
                          {row.value}
                        </code>
                        <CopyButton value={row.value} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Spatial Hashes & Plus Code */}
              <div className="space-y-1.5">
                <div className="pt-label text-[var(--pt-accent)]">{copy.groupSpatial}</div>
                <div className="divide-y divide-[var(--pt-border)] border border-[var(--pt-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.lblGeohashSelected} ({precision})
                    </span>
                    <div className="flex items-center gap-2">
                      <code className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {computed.geohash}
                      </code>
                      <CopyButton value={computed.geohash} />
                    </div>
                  </div>
                  <div className="space-y-1.5 px-3 py-2">
                    <div className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.lblGeohashLadder}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {computed.ladder.map((item) => (
                        <button
                          key={item.p}
                          type="button"
                          onClick={() => setPrecision(item.p)}
                          className={cn(
                            'cursor-pointer border px-2 py-1 pt-mono text-xs transition-colors',
                            precision === item.p
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                          )}
                        >
                          <span className="opacity-70">{item.p}:</span> {item.hash}
                        </button>
                      ))}
                    </div>
                  </div>
                  {[
                    { label: copy.lblPlus10, value: computed.plus10 },
                    { label: copy.lblPlus11, value: computed.plus11 },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="text-xs text-[var(--pt-ink-muted)]">{row.label}</span>
                      <div className="flex items-center gap-2">
                        <code className="pt-mono text-xs text-[var(--pt-ink)]">
                          {row.value}
                        </code>
                        <CopyButton value={row.value} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </ToolPanel>

          {/* Interactive 3x3 Geohash Neighbor Grid */}
          <ToolPanel
            eyebrow={copy.eyebrowNeighbors}
            title={copy.titleNeighbors}
            className="xl:col-span-5"
            actions={
              <div className="flex items-center gap-1">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={precision <= 1}
                  onClick={() => setPrecision((p) => Math.max(1, p - 1))}
                  title="Zoom out (-1)"
                >
                  −
                </ToolButton>
                <ToolBadge tone="neutral">
                  <Grid3x3 className="h-3 w-3" />
                  P{precision}
                </ToolBadge>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={precision >= 12}
                  onClick={() => setPrecision((p) => Math.min(12, p + 1))}
                  title="Zoom in (+1)"
                >
                  +
                </ToolButton>
              </div>
            }
          >
            <div className="space-y-3">
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.neighborsHint}</p>

              <div className="grid grid-cols-3 gap-2">
                {computed.neighbors.map((cell) => (
                  <button
                    key={cell.dir}
                    type="button"
                    disabled={!cell.hash}
                    onClick={() => cell.hash && handleJumpGeohash(cell.hash)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1 border p-3 text-center transition-colors',
                      cell.hash ? 'cursor-pointer' : 'cursor-not-allowed opacity-40',
                      cell.isCenter
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                    )}
                  >
                    <span
                      className={cn(
                        'pt-mono text-[0.75rem] font-bold uppercase tracking-wider',
                        cell.isCenter ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                      )}
                    >
                      {cell.isCenter ? copy.centerTag : cell.dir}
                    </span>
                    <span className="pt-mono text-xs font-bold break-all">
                      {cell.hash ?? '—'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label">{copy.bboxLabel}</span>
                  <CopyButton value={computed.bboxText} />
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink)] break-all">
                  [{computed.bboxText}]
                </div>
                <div className="grid grid-cols-2 gap-1 pt-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span>N: {computed.cell.maxLat.toFixed(6)}</span>
                  <span>S: {computed.cell.minLat.toFixed(6)}</span>
                  <span>W: {computed.cell.minLng.toFixed(6)}</span>
                  <span>E: {computed.cell.maxLng.toFixed(6)}</span>
                </div>
              </div>
            </div>
          </ToolPanel>
        </div>
      )}

      {/* Distance, Bearing & Midpoint Calculator */}
      {computed && (
        <ToolPanel
          eyebrow={copy.eyebrowDistance}
          title={copy.titleDistance}
          actions={
            distanceCalc && (
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMode('auto')
                  setDatum('wgs84')
                  setInputValue(formatDecPair(distanceCalc.midpoint))
                }}
              >
                <Navigation className="h-3.5 w-3.5" />
                {copy.jumpMidpoint}
              </ToolButton>
            )
          }
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ToolField label={copy.pointALabel}>
                <ToolInput
                  value={formatDecPair(computed.wgs84)}
                  readOnly
                  className="pt-mono text-xs opacity-80"
                />
              </ToolField>

              <ToolField
                label={copy.pointBLabel}
                actions={
                  <div className="flex flex-wrap gap-1">
                    {CITY_PRESETS.slice(0, 4).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setPointBInput(`${preset.lat.toFixed(6)}, ${preset.lng.toFixed(6)}`)
                        }
                        className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 text-[0.75rem] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                      >
                        {preset.label[localeCopy]}
                      </button>
                    ))}
                  </div>
                }
              >
                <ToolInput
                  value={pointBInput}
                  onChange={(e) => setPointBInput(e.target.value)}
                  placeholder={SAMPLE_COORD_B}
                  className="pt-mono text-xs"
                  spellCheck={false}
                />
              </ToolField>
            </div>

            {distanceCalc ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <StatTile
                  label={copy.distStatLabel}
                  value={
                    distanceCalc.meters >= 1000
                      ? `${distanceCalc.km.toFixed(2)} km`
                      : `${distanceCalc.meters.toFixed(1)} m`
                  }
                  sub={`${Math.round(distanceCalc.meters).toLocaleString()} m · ${distanceCalc.miles.toFixed(2)} mi`}
                />

                <div className="pt-stat-tile flex items-center justify-between px-3 py-2.5">
                  <div>
                    <div className="pt-label">{copy.bearingStatLabel}</div>
                    <div className="pt-stat-value pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
                      {distanceCalc.bearing.toFixed(1)}° {distanceCalc.cardinal}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                      A → B
                    </div>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                    <Compass
                      className="h-5 w-5 text-[var(--pt-accent)] transition-transform"
                      style={{ transform: `rotate(${distanceCalc.bearing}deg)` }}
                    />
                  </div>
                </div>

                <div className="pt-stat-tile flex flex-col justify-between px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.midpointStatLabel}</span>
                    <CopyButton value={formatDecPair(distanceCalc.midpoint)} />
                  </div>
                  <div className="pt-mono mt-1 text-sm font-bold text-[var(--pt-ink)]">
                    {formatDecPair(distanceCalc.midpoint)}
                  </div>
                  <div className="mt-0.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                    Geohash: {distanceCalc.midGeohash}
                  </div>
                </div>
              </div>
            ) : pointBInput.trim() ? (
              <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-muted)]">
                {copy.invalidPointB}
              </div>
            ) : null}
          </div>
        </ToolPanel>
      )}

      {/* Batch Converter Panel */}
      <ToolPanel
        eyebrow={copy.eyebrowBatch}
        title={copy.titleBatch}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={batchResult.fail > 0 ? 'danger' : 'success'}>
              <Layers className="h-3 w-3" />
              {copy.batchSummary(batchResult.ok, batchResult.fail)}
            </ToolBadge>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setBatchInput(SAMPLE_BATCH)}
            >
              {copy.loadSample}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setBatchInput('')}
              disabled={!batchInput}
            >
              {copy.clearBtn}
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={handleDownloadCsv}
              disabled={!batchResult.csv}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.downloadCsv}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.batchHint}</p>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ToolField label={copy.batchInputLabel}>
              <ToolTextarea
                rows={6}
                value={batchInput}
                onChange={(e) => setBatchInput(e.target.value)}
                placeholder={SAMPLE_BATCH}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            <ToolField label={copy.batchOutputLabel}>
              <CodeOutput
                value={batchResult.csv}
                className="min-h-[144px] max-h-[260px] overflow-auto"
              />
            </ToolField>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
