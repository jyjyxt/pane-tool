import type { LocaleId } from '#/i18n/types'
import {
  parseLosslessJson,
  stringifyLosslessJson,
} from '#/tools/json/losslessJson'
import { registerTextDetector } from '../registry'
import type { OmniField, OmniLocalizedText, OmniTextDetector, OmniToolAction } from '../types'
import {
  decodeBase64UrlToUtf8,
  formatByteSize,
  formatLocalDate,
  formatRelativeDelta,
  isMostlyPrintableUtf8,
  resolveLocalizedText,
} from '../utils'

function t(text: OmniLocalizedText, locale: LocaleId): string {
  return resolveLocalizedText(text, locale)
}

function action(
  toolId: string,
  label: OmniLocalizedText,
  relayText: string,
  locale: LocaleId,
): OmniToolAction {
  return {
    toolId,
    route: 'tool',
    label: t(label, locale),
    relayKind: 'text',
    relayText,
  }
}

/* ── Helpers for Cron / Color / CIDR / Math ────────────────────── */

const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

function parseCronField(expr: string, min: number, max: number): Set<number> | null {
  const values = new Set<number>()
  for (const part of expr.split(',')) {
    if (!part) return null
    const [rangePart, stepPart] = part.split('/')
    const step = stepPart !== undefined ? Number(stepPart) : 1
    if (!Number.isInteger(step) || step <= 0 || step > max) return null

    if (rangePart === '*') {
      for (let v = min; v <= max; v += step) values.add(v)
    } else if (rangePart.includes('-')) {
      const [sStr, eStr] = rangePart.split('-')
      const start = Number(sStr)
      const end = Number(eStr)
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < min || end > max || start > end) {
        return null
      }
      for (let v = start; v <= end; v += step) values.add(v)
    } else {
      const val = Number(rangePart)
      if (!Number.isInteger(val) || val < min || val > max) return null
      if (stepPart !== undefined) {
        for (let v = val; v <= max; v += step) values.add(v)
      } else {
        values.add(val)
      }
    }
  }
  return values.size > 0 ? values : null
}

function computeNextCronRuns(expr: string, count = 3): Date[] | null {
  const normalized = CRON_MACROS[expr.toLowerCase()] ?? expr
  const parts = normalized.trim().split(/\s+/)
  if (parts.length !== 5) return null
  if (!parts.every((p) => /^[\d*,/-]+$/.test(p))) return null
  if (!parts.some((p) => p === '*' || p.includes('/') || p.includes('-') || p.includes(','))) {
    if (!parts.every((p) => /^\d{1,2}$/.test(p))) return null
  }

  const mins = parseCronField(parts[0], 0, 59)
  const hours = parseCronField(parts[1], 0, 23)
  const doms = parseCronField(parts[2], 1, 31)
  const months = parseCronField(parts[3], 1, 12)
  const dowsRaw = parseCronField(parts[4], 0, 7)
  if (!mins || !hours || !doms || !months || !dowsRaw) return null

  const dows = new Set<number>()
  for (const d of dowsRaw) dows.add(d === 7 ? 0 : d)
  const domAny = parts[2] === '*'
  const dowAny = parts[4] === '*'

  const results: Date[] = []
  const cursor = new Date()
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  const maxDate = cursor.getTime() + 366 * 24 * 60 * 60 * 1000 * 2
  let guard = 0
  while (results.length < count && cursor.getTime() < maxDate && guard < 10_000) {
    guard++
    if (!months.has(cursor.getMonth() + 1)) {
      cursor.setMonth(cursor.getMonth() + 1, 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }
    const domMatch = doms.has(cursor.getDate())
    const dowMatch = dows.has(cursor.getDay())
    const dayOk = domAny && dowAny ? true : domAny ? dowMatch : dowAny ? domMatch : domMatch || dowMatch
    if (!dayOk) {
      cursor.setDate(cursor.getDate() + 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }
    if (!hours.has(cursor.getHours())) {
      cursor.setHours(cursor.getHours() + 1, 0, 0, 0)
      continue
    }
    if (!mins.has(cursor.getMinutes())) {
      cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
      continue
    }
    results.push(new Date(cursor.getTime()))
    cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
  }

  return results.length > 0 ? results : null
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0)
        break
      case gn:
        h = (bn - rn) / d + 2
        break
      default:
        h = (rn - gn) / d + 4
        break
    }
    h *= 60
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100
  const ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = ln - c / 2
  let rn = 0
  let gn = 0
  let bn = 0
  if (h < 60) [rn, gn, bn] = [c, x, 0]
  else if (h < 120) [rn, gn, bn] = [x, c, 0]
  else if (h < 180) [rn, gn, bn] = [0, c, x]
  else if (h < 240) [rn, gn, bn] = [0, x, c]
  else if (h < 300) [rn, gn, bn] = [x, 0, c]
  else [rn, gn, bn] = [c, 0, x]
  return [Math.round((rn + m) * 255), Math.round((gn + m) * 255), Math.round((bn + m) * 255)]
}

function relativeLuminance(r: number, g: number, b: number): number {
  const chan = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2]
}

function contrastRatio(lum1: number, lum2: number): number {
  return (Math.max(lum1, lum2) + 0.05) / (Math.min(lum1, lum2) + 0.05)
}

function ipToInt(parts: number[]): number {
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

function evalSafeMath(input: string): number | null {
  const normalized = input.replace(/\*\*/g, '^').replace(/\s+/g, '')
  if (!/^[\d.+*/%^()-]+$/.test(normalized)) return null
  if (!/[+*/%^]/.test(normalized) && !/\d-\d/.test(normalized)) return null

  let pos = 0
  const peek = () => normalized[pos]

  function parseExpression(): number | null {
    let left = parseTerm()
    if (left === null) return null
    while (peek() === '+' || peek() === '-') {
      const op = normalized[pos++]
      const right = parseTerm()
      if (right === null) return null
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseTerm(): number | null {
    let left = parsePower()
    if (left === null) return null
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = normalized[pos++]
      const right = parsePower()
      if (right === null) return null
      if ((op === '/' || op === '%') && right === 0) return null
      left = op === '*' ? left * right : op === '/' ? left / right : left % right
    }
    return left
  }

  function parsePower(): number | null {
    const base = parseUnary()
    if (base === null) return null
    if (peek() === '^') {
      pos++
      const exp = parsePower()
      if (exp === null || Math.abs(exp) > 1000) return null
      return base ** exp
    }
    return base
  }

  function parseUnary(): number | null {
    if (peek() === '+') {
      pos++
      return parseUnary()
    }
    if (peek() === '-') {
      pos++
      const v = parseUnary()
      return v === null ? null : -v
    }
    return parsePrimary()
  }

  function parsePrimary(): number | null {
    if (peek() === '(') {
      pos++
      const v = parseExpression()
      if (v === null || peek() !== ')') return null
      pos++
      return v
    }
    const start = pos
    let dotSeen = false
    while (pos < normalized.length) {
      const ch = normalized[pos]
      if (ch >= '0' && ch <= '9') pos++
      else if (ch === '.' && !dotSeen) {
        dotSeen = true
        pos++
      } else break
    }
    if (pos === start) return null
    const num = Number(normalized.slice(start, pos))
    return Number.isFinite(num) ? num : null
  }

  const value = parseExpression()
  if (value === null || pos !== normalized.length || !Number.isFinite(value)) return null
  return value
}

/* ── Helpers for Timezone & Unit Conversion ────────────────────── */

const TZ_OFFSETS_MIN: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  BST: 60,
  CET: 60,
  CEST: 120,
  EET: 120,
  EEST: 180,
  EST: -300,
  EDT: -240,
  CST: -360,
  CDT: -300,
  MST: -420,
  MDT: -360,
  PST: -480,
  PDT: -420,
  IST: 330,
  SGT: 480,
  HKT: 480,
  JST: 540,
  KST: 540,
  AEST: 600,
  AEDT: 660,
  NZST: 720,
}

function formatInTimeZone(date: Date, locale: LocaleId, timeZone?: string): string {
  const intlLocale = locale === 'zh-CN' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US'
  try {
    return new Intl.DateTimeFormat(intlLocale, {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: locale === 'en',
      timeZoneName: 'short',
    }).format(date)
  } catch {
    return date.toISOString().slice(11, 16) + ' UTC'
  }
}

function fmtUnitNum(val: number): string {
  const abs = Math.abs(val)
  const decimals = abs >= 1000 ? 1 : abs >= 10 ? 2 : 3
  const rounded = Number(val.toFixed(decimals))
  return rounded.toLocaleString('en-US', { maximumFractionDigits: decimals })
}

interface UnitConversionResult {
  category: OmniLocalizedText
  primaryDisplay: string
  primaryCopy: string
  fields: OmniField[]
}

function convertCommonUnit(rawValue: number, rawUnit: string, locale: LocaleId): UnitConversionResult | null {
  const u = rawUnit.toLowerCase().replace(/\s+/g, ' ').trim()

  // Temperature
  if (u === '°f' || u === 'f' || u === 'degf' || u === 'fahrenheit') {
    if (rawValue < -459.67 || rawValue > 2000) return null
    const c = ((rawValue - 32) * 5) / 9
    const k = c + 273.15
    const cStr = `${fmtUnitNum(c)}°C`
    const kStr = `${fmtUnitNum(k)} K`
    return {
      category: { en: 'Temperature', 'zh-CN': '温度换算', ja: '温度変換' },
      primaryDisplay: cStr,
      primaryCopy: cStr,
      fields: [
        { label: t({ en: 'Celsius', 'zh-CN': '摄氏度 (°C)', ja: '摂氏 (°C)' }, locale), value: cStr, tone: 'accent', copyValue: cStr },
        { label: t({ en: 'Kelvin', 'zh-CN': '开尔文 (K)', ja: 'ケルビン (K)' }, locale), value: kStr, copyValue: kStr },
      ],
    }
  }
  if (u === '°c' || u === 'c' || u === 'degc' || u === 'celsius') {
    if (rawValue < -273.15 || rawValue > 2000) return null
    const f = (rawValue * 9) / 5 + 32
    const k = rawValue + 273.15
    const fStr = `${fmtUnitNum(f)}°F`
    const kStr = `${fmtUnitNum(k)} K`
    return {
      category: { en: 'Temperature', 'zh-CN': '温度换算', ja: '温度変換' },
      primaryDisplay: fStr,
      primaryCopy: fStr,
      fields: [
        { label: t({ en: 'Fahrenheit', 'zh-CN': '华氏度 (°F)', ja: '華氏 (°F)' }, locale), value: fStr, tone: 'accent', copyValue: fStr },
        { label: t({ en: 'Kelvin', 'zh-CN': '开尔文 (K)', ja: 'ケルビン (K)' }, locale), value: kStr, copyValue: kStr },
      ],
    }
  }

  if (rawValue < 0) return null

  // Weight
  if (u === 'lb' || u === 'lbs' || u === 'pound' || u === 'pounds') {
    const kg = rawValue * 0.45359237
    const oz = rawValue * 16
    const kgStr = `${fmtUnitNum(kg)} kg`
    const ozStr = `${fmtUnitNum(oz)} oz`
    return {
      category: { en: 'Weight', 'zh-CN': '重量换算', ja: '重量変換' },
      primaryDisplay: kgStr,
      primaryCopy: kgStr,
      fields: [
        { label: t({ en: 'Kilograms', 'zh-CN': '千克 (kg)', ja: 'キログラム (kg)' }, locale), value: kgStr, tone: 'accent', copyValue: kgStr },
        { label: t({ en: 'Ounces', 'zh-CN': '盎司 (oz)', ja: 'オンス (oz)' }, locale), value: ozStr, copyValue: ozStr },
      ],
    }
  }
  if (u === 'kg' || u === 'kilogram' || u === 'kilograms') {
    const lb = rawValue / 0.45359237
    const oz = lb * 16
    const lbStr = `${fmtUnitNum(lb)} lbs`
    const ozStr = `${fmtUnitNum(oz)} oz`
    return {
      category: { en: 'Weight', 'zh-CN': '重量换算', ja: '重量変換' },
      primaryDisplay: lbStr,
      primaryCopy: lbStr,
      fields: [
        { label: t({ en: 'Pounds', 'zh-CN': '磅 (lbs)', ja: 'ポンド (lbs)' }, locale), value: lbStr, tone: 'accent', copyValue: lbStr },
        { label: t({ en: 'Ounces', 'zh-CN': '盎司 (oz)', ja: 'オンス (oz)' }, locale), value: ozStr, copyValue: ozStr },
      ],
    }
  }
  if (u === 'oz' || u === 'ounce' || u === 'ounces') {
    const g = rawValue * 28.349523125
    const lb = rawValue / 16
    const gStr = `${fmtUnitNum(g)} g`
    const lbStr = `${fmtUnitNum(lb)} lbs`
    return {
      category: { en: 'Weight', 'zh-CN': '重量换算', ja: '重量変換' },
      primaryDisplay: gStr,
      primaryCopy: gStr,
      fields: [
        { label: t({ en: 'Grams', 'zh-CN': '克 (g)', ja: 'グラム (g)' }, locale), value: gStr, tone: 'accent', copyValue: gStr },
        { label: t({ en: 'Pounds', 'zh-CN': '磅 (lbs)', ja: 'ポンド (lbs)' }, locale), value: lbStr, copyValue: lbStr },
      ],
    }
  }

  // Distance / Length
  if (u === 'mi' || u === 'mile' || u === 'miles') {
    const km = rawValue * 1.609344
    const kmStr = `${fmtUnitNum(km)} km`
    const mStr = `${fmtUnitNum(km * 1000)} m`
    return {
      category: { en: 'Distance', 'zh-CN': '距离换算', ja: '距離変換' },
      primaryDisplay: kmStr,
      primaryCopy: kmStr,
      fields: [
        { label: t({ en: 'Kilometers', 'zh-CN': '公里 (km)', ja: 'キロメートル (km)' }, locale), value: kmStr, tone: 'accent', copyValue: kmStr },
        { label: t({ en: 'Meters', 'zh-CN': '米 (m)', ja: 'メートル (m)' }, locale), value: mStr, copyValue: mStr },
      ],
    }
  }
  if (u === 'km' || u === 'kilometer' || u === 'kilometers') {
    const mi = rawValue / 1.609344
    const miStr = `${fmtUnitNum(mi)} mi`
    const mStr = `${fmtUnitNum(rawValue * 1000)} m`
    return {
      category: { en: 'Distance', 'zh-CN': '距离换算', ja: '距離変換' },
      primaryDisplay: miStr,
      primaryCopy: miStr,
      fields: [
        { label: t({ en: 'Miles', 'zh-CN': '英里 (mi)', ja: 'マイル (mi)' }, locale), value: miStr, tone: 'accent', copyValue: miStr },
        { label: t({ en: 'Meters', 'zh-CN': '米 (m)', ja: 'メートル (m)' }, locale), value: mStr, copyValue: mStr },
      ],
    }
  }
  if (u === 'ft' || u === 'foot' || u === 'feet') {
    const m = rawValue * 0.3048
    const cm = m * 100
    const mStr = `${fmtUnitNum(m)} m`
    const cmStr = `${fmtUnitNum(cm)} cm`
    return {
      category: { en: 'Length', 'zh-CN': '长度换算', ja: '長さ変換' },
      primaryDisplay: mStr,
      primaryCopy: mStr,
      fields: [
        { label: t({ en: 'Meters', 'zh-CN': '米 (m)', ja: 'メートル (m)' }, locale), value: mStr, tone: 'accent', copyValue: mStr },
        { label: t({ en: 'Centimeters', 'zh-CN': '厘米 (cm)', ja: 'センチ (cm)' }, locale), value: cmStr, copyValue: cmStr },
      ],
    }
  }
  if (u === 'in' || u === 'inch' || u === 'inches') {
    const cm = rawValue * 2.54
    const mm = cm * 10
    const cmStr = `${fmtUnitNum(cm)} cm`
    const mmStr = `${fmtUnitNum(mm)} mm`
    return {
      category: { en: 'Length', 'zh-CN': '长度换算', ja: '長さ変換' },
      primaryDisplay: cmStr,
      primaryCopy: cmStr,
      fields: [
        { label: t({ en: 'Centimeters', 'zh-CN': '厘米 (cm)', ja: 'センチ (cm)' }, locale), value: cmStr, tone: 'accent', copyValue: cmStr },
        { label: t({ en: 'Millimeters', 'zh-CN': '毫米 (mm)', ja: 'ミリ (mm)' }, locale), value: mmStr, copyValue: mmStr },
      ],
    }
  }
  if (u === 'cm') {
    const totalInches = rawValue / 2.54
    const ft = Math.floor(totalInches / 12)
    const remIn = totalInches - ft * 12
    const inStr = `${fmtUnitNum(totalInches)} in`
    const ftInStr = `${ft} ft ${fmtUnitNum(remIn)} in`
    return {
      category: { en: 'Length', 'zh-CN': '长度换算', ja: '長さ変換' },
      primaryDisplay: ft >= 1 ? ftInStr : inStr,
      primaryCopy: ft >= 1 ? ftInStr : inStr,
      fields: [
        { label: t({ en: 'Feet & Inches', 'zh-CN': '英尺 / 英寸', ja: 'フィート・インチ' }, locale), value: ftInStr, tone: 'accent', copyValue: ftInStr },
        { label: t({ en: 'Inches', 'zh-CN': '英寸 (in)', ja: 'インチ (in)' }, locale), value: inStr, copyValue: inStr },
      ],
    }
  }

  // Area
  if (u === 'sq ft' || u === 'sqft' || u === 'ft²' || u === 'ft2') {
    const sqm = rawValue * 0.09290304
    const sqmStr = `${fmtUnitNum(sqm)} m²`
    const pingStr = `${fmtUnitNum(sqm / 3.305785)} 坪`
    return {
      category: { en: 'Area', 'zh-CN': '面积换算', ja: '面積変換' },
      primaryDisplay: sqmStr,
      primaryCopy: sqmStr,
      fields: [
        { label: t({ en: 'Square Meters', 'zh-CN': '平方米 (m²)', ja: '平方メートル (m²)' }, locale), value: sqmStr, tone: 'accent', copyValue: sqmStr },
        { label: t({ en: 'Tsubo / Ping', 'zh-CN': '坪', ja: '坪' }, locale), value: pingStr, copyValue: pingStr },
      ],
    }
  }
  if (u === 'sq m' || u === 'sqm' || u === 'm²' || u === 'm2') {
    const sqft = rawValue / 0.09290304
    const sqftStr = `${fmtUnitNum(sqft)} sq ft`
    const pingStr = `${fmtUnitNum(rawValue / 3.305785)} 坪`
    return {
      category: { en: 'Area', 'zh-CN': '面积换算', ja: '面積変換' },
      primaryDisplay: sqftStr,
      primaryCopy: sqftStr,
      fields: [
        { label: t({ en: 'Square Feet', 'zh-CN': '平方英尺 (sq ft)', ja: '平方フィート (sq ft)' }, locale), value: sqftStr, tone: 'accent', copyValue: sqftStr },
        { label: t({ en: 'Tsubo / Ping', 'zh-CN': '坪', ja: '坪' }, locale), value: pingStr, copyValue: pingStr },
      ],
    }
  }

  // Volume
  if (u === 'gal' || u === 'gallon' || u === 'gallons') {
    const liters = rawValue * 3.785411784
    const lStr = `${fmtUnitNum(liters)} L`
    const flOzStr = `${fmtUnitNum(rawValue * 128)} fl oz`
    return {
      category: { en: 'Volume', 'zh-CN': '容积换算', ja: '容積変換' },
      primaryDisplay: lStr,
      primaryCopy: lStr,
      fields: [
        { label: t({ en: 'Liters', 'zh-CN': '升 (L)', ja: 'リットル (L)' }, locale), value: lStr, tone: 'accent', copyValue: lStr },
        { label: t({ en: 'Fluid Ounces', 'zh-CN': '液盎司 (fl oz)', ja: '液量オンス (fl oz)' }, locale), value: flOzStr, copyValue: flOzStr },
      ],
    }
  }
  if (u === 'fl oz' || u === 'floz') {
    const ml = rawValue * 29.5735295625
    const mlStr = `${fmtUnitNum(ml)} ml`
    const cupsStr = `${fmtUnitNum(rawValue / 8)} cups`
    return {
      category: { en: 'Volume', 'zh-CN': '容积换算', ja: '容積変換' },
      primaryDisplay: mlStr,
      primaryCopy: mlStr,
      fields: [
        { label: t({ en: 'Milliliters', 'zh-CN': '毫升 (ml)', ja: 'ミリリットル (ml)' }, locale), value: mlStr, tone: 'accent', copyValue: mlStr },
        { label: t({ en: 'US Cups', 'zh-CN': '美制量杯 (cups)', ja: 'カップ (US)' }, locale), value: cupsStr, copyValue: cupsStr },
      ],
    }
  }
  if (u === 'cup' || u === 'cups') {
    const ml = rawValue * 236.5882365
    const mlStr = `${fmtUnitNum(ml)} ml`
    const flOzStr = `${fmtUnitNum(rawValue * 8)} fl oz`
    return {
      category: { en: 'Volume', 'zh-CN': '容积换算', ja: '容積変換' },
      primaryDisplay: mlStr,
      primaryCopy: mlStr,
      fields: [
        { label: t({ en: 'Milliliters', 'zh-CN': '毫升 (ml)', ja: 'ミリリットル (ml)' }, locale), value: mlStr, tone: 'accent', copyValue: mlStr },
        { label: t({ en: 'Fluid Ounces', 'zh-CN': '液盎司 (fl oz)', ja: '液量オンス (fl oz)' }, locale), value: flOzStr, copyValue: flOzStr },
      ],
    }
  }

  // Speed
  if (u === 'mph') {
    const kmh = rawValue * 1.609344
    const kmhStr = `${fmtUnitNum(kmh)} km/h`
    return {
      category: { en: 'Speed', 'zh-CN': '速度换算', ja: '速度変換' },
      primaryDisplay: kmhStr,
      primaryCopy: kmhStr,
      fields: [
        { label: 'km/h', value: kmhStr, tone: 'accent', copyValue: kmhStr },
        { label: 'm/s', value: `${fmtUnitNum(kmh / 3.6)} m/s` },
      ],
    }
  }
  if (u === 'km/h' || u === 'kph') {
    const mph = rawValue / 1.609344
    const mphStr = `${fmtUnitNum(mph)} mph`
    return {
      category: { en: 'Speed', 'zh-CN': '速度换算', ja: '速度変換' },
      primaryDisplay: mphStr,
      primaryCopy: mphStr,
      fields: [
        { label: 'mph', value: mphStr, tone: 'accent', copyValue: mphStr },
        { label: 'm/s', value: `${fmtUnitNum(rawValue / 3.6)} m/s` },
      ],
    }
  }

  return null
}

const TRACKING_PARAM_RE = /^(?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|si|yclid)$/i

/* ── Declarative Built-In Text Detectors ───────────────────────── */

const BUILTIN_TEXT_DETECTORS: readonly OmniTextDetector[] = [
  {
    id: 'jwt',
    priority: 100,
    quickCheck: (s) => s.includes('.') && (s.startsWith('eyJ') || /^Bearer\s+eyJ/i.test(s)),
    detect: ({ trimmed, locale }) => {
      const token = trimmed.replace(/^Bearer\s+/i, '')
      const parts = token.split('.')
      if (parts.length !== 3) return null
      if (!/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null

      const headerStr = decodeBase64UrlToUtf8(parts[0])
      const payloadStr = decodeBase64UrlToUtf8(parts[1])
      if (!headerStr || !payloadStr) return null

      const header = JSON.parse(headerStr) as Record<string, unknown>
      const payload = JSON.parse(payloadStr) as Record<string, unknown>
      if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') {
        return null
      }

      const alg = typeof header.alg === 'string' ? header.alg : 'unknown'
      const exp = typeof payload.exp === 'number' ? payload.exp : null
      const isExpired = exp !== null && exp * 1000 < Date.now()
      const prettyPayload = JSON.stringify(payload, null, 2)

      const fields: OmniField[] = [
        {
          label: t({ en: 'Algorithm', 'zh-CN': '签名算法', ja: 'アルゴリズム' }, locale),
          value: alg,
          tone: 'accent',
        },
      ]
      const principal =
        typeof payload.sub === 'string'
          ? payload.sub
          : typeof payload.email === 'string'
            ? payload.email
            : typeof payload.iss === 'string'
              ? payload.iss
              : null
      if (principal) {
        fields.push({
          label: t({ en: 'Subject / Issuer', 'zh-CN': '主体 / 签发者', ja: 'Subject / Issuer' }, locale),
          value: principal,
        })
      }
      if (exp !== null) {
        fields.push({
          label: t({ en: 'Expires At', 'zh-CN': '过期时间', ja: '有効期限' }, locale),
          value: `${formatLocalDate(new Date(exp * 1000), locale)} (${formatRelativeDelta(exp * 1000, locale)})`,
          tone: isExpired ? 'warn' : 'good',
        })
      }

      return {
        kind: 'jwt',
        badge: 'JWT',
        title: `JWT · ${alg}`,
        summary: Object.keys(payload).slice(0, 6).join(', '),
        statusBadge:
          exp === null
            ? { label: t({ en: 'NO EXPIRY', 'zh-CN': '无过期声明', ja: '期限なし' }, locale), tone: 'default' }
            : isExpired
              ? { label: t({ en: 'EXPIRED', 'zh-CN': '已过期', ja: '期限切れ' }, locale), tone: 'warn' }
              : { label: t({ en: 'VALID', 'zh-CN': '有效期内', ja: '有効期限内' }, locale), tone: 'good' },
        fields,
        previewCode: prettyPayload.slice(0, 420),
        primaryCopyLabel: t(
          { en: 'Copy Payload JSON', 'zh-CN': '复制 Payload JSON', ja: 'Payload JSON をコピー' },
          locale,
        ),
        primaryCopyValue: prettyPayload,
        actions: [
          action('jwt-decoder', { en: 'JWT Decoder', 'zh-CN': 'JWT 解析器', ja: 'JWT デコーダー' }, token, locale),
          action('json-formatter', { en: 'JSON Formatter', 'zh-CN': 'JSON 格式化', ja: 'JSON 整形' }, prettyPayload, locale),
        ],
      }
    },
  },
  {
    id: 'timestamp',
    priority: 95,
    quickCheck: (s) => /^-?\d{10}(\d{3})?$/.test(s),
    detect: ({ trimmed, locale }) => {
      const num = Number(trimmed)
      if (!Number.isFinite(num)) return null
      const isMs = trimmed.replace('-', '').length === 13
      const ms = isMs ? num : num * 1000
      if (ms < 31_536_000_000 || ms > 4_102_444_800_000) return null

      const date = new Date(ms)
      if (Number.isNaN(date.getTime())) return null

      const iso = date.toISOString()
      const local = formatLocalDate(date, locale)
      const rel = formatRelativeDelta(ms, locale)

      return {
        kind: 'timestamp',
        badge: 'UNIX TIME',
        title: local,
        summary: isMs
          ? t({ en: 'Milliseconds (13-digit)', 'zh-CN': '毫秒级 (13 位)', ja: 'ミリ秒 (13桁)' }, locale)
          : t({ en: 'Seconds (10-digit)', 'zh-CN': '秒级 (10 位)', ja: '秒 (10桁)' }, locale),
        fields: [
          { label: t({ en: 'Local Time', 'zh-CN': '本地时间', ja: 'ローカル時刻' }, locale), value: local, tone: 'accent', copyValue: local },
          { label: 'UTC / ISO-8601', value: iso, copyValue: iso },
          { label: t({ en: 'Relative', 'zh-CN': '相对时间', ja: '相対時間' }, locale), value: rel },
        ],
        primaryCopyLabel: t({ en: 'Copy ISO-8601', 'zh-CN': '复制 ISO 时间', ja: 'ISO-8601 をコピー' }, locale),
        primaryCopyValue: iso,
        actions: [
          action('timestamp', { en: 'Timestamp Studio', 'zh-CN': 'Unix 时间戳', ja: 'Unix タイムスタンプ' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'color',
    priority: 90,
    quickCheck: (s) => s.startsWith('#') || /^(?:rgb|hsl)/i.test(s),
    detect: ({ trimmed, locale }) => {
      let r: number | null = null
      let g: number | null = null
      let b: number | null = null

      const hexMatch = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)
      if (hexMatch) {
        const h = hexMatch[1]
        if (h.length === 3) {
          r = parseInt(h[0] + h[0], 16)
          g = parseInt(h[1] + h[1], 16)
          b = parseInt(h[2] + h[2], 16)
        } else {
          r = parseInt(h.slice(0, 2), 16)
          g = parseInt(h.slice(2, 4), 16)
          b = parseInt(h.slice(4, 6), 16)
        }
      }

      const rgbMatch = trimmed.match(
        /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i,
      )
      if (rgbMatch) {
        r = Number(rgbMatch[1])
        g = Number(rgbMatch[2])
        b = Number(rgbMatch[3])
        if (r > 255 || g > 255 || b > 255) return null
      }

      const hslMatch = trimmed.match(
        /^hsla?\(\s*(\d{1,3}(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i,
      )
      if (hslMatch) {
        const h = ((Number(hslMatch[1]) % 360) + 360) % 360
        const s = Number(hslMatch[2])
        const l = Number(hslMatch[3])
        if (s > 100 || l > 100) return null
        ;[r, g, b] = hslToRgb(h, s, l)
      }

      if (r === null || g === null || b === null) return null

      const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`
      const rgbStr = `rgb(${r}, ${g}, ${b})`
      const [h, s, l] = rgbToHsl(r, g, b)
      const hslStr = `hsl(${h}, ${s}%, ${l}%)`
      const lum = relativeLuminance(r, g, b)
      const vsWhite = contrastRatio(lum, 1).toFixed(2)
      const vsBlack = contrastRatio(lum, 0).toFixed(2)

      return {
        kind: 'color',
        badge: 'COLOR',
        title: hex,
        summary: `${rgbStr} · ${hslStr}`,
        swatchColor: hex,
        fields: [
          { label: 'HEX', value: hex, tone: 'accent', copyValue: hex },
          { label: 'RGB', value: rgbStr, copyValue: rgbStr },
          { label: 'HSL', value: hslStr, copyValue: hslStr },
          {
            label: t({ en: 'Contrast vs White', 'zh-CN': '对比度 (白底)', ja: '白背景コントラスト' }, locale),
            value: `${vsWhite}:1 (${Number(vsWhite) >= 4.5 ? 'AA' : 'Low'})`,
            tone: Number(vsWhite) >= 4.5 ? 'good' : 'default',
          },
          {
            label: t({ en: 'Contrast vs Black', 'zh-CN': '对比度 (黑底)', ja: '黒背景コントラスト' }, locale),
            value: `${vsBlack}:1 (${Number(vsBlack) >= 4.5 ? 'AA' : 'Low'})`,
            tone: Number(vsBlack) >= 4.5 ? 'good' : 'default',
          },
        ],
        primaryCopyLabel: trimmed.startsWith('#')
          ? t({ en: 'Copy RGB', 'zh-CN': '复制 RGB', ja: 'RGB をコピー' }, locale)
          : t({ en: 'Copy HEX', 'zh-CN': '复制 HEX 色值', ja: 'HEX をコピー' }, locale),
        primaryCopyValue: trimmed.startsWith('#') ? rgbStr : hex,
        actions: [
          action('color-converter', { en: 'Color Converter', 'zh-CN': '色彩空间转换', ja: 'カラー変換' }, hex, locale),
          action('tailwind-color-shades', { en: 'Tailwind Shades', 'zh-CN': 'Tailwind 色阶', ja: 'Tailwind シェード' }, hex, locale),
          action('color-contrast-matrix', { en: 'Contrast Matrix', 'zh-CN': '对比度矩阵', ja: 'コントラスト表' }, hex, locale),
        ],
      }
    },
  },
  {
    id: 'timezone',
    priority: 88,
    quickCheck: (s) =>
      s.length >= 6 &&
      s.length <= 28 &&
      /^\d{1,2}/.test(s) &&
      /(?:UTC|GMT|EST|EDT|CST|CDT|MST|MDT|PST|PDT|BST|CET|CEST|EET|EEST|IST|SGT|HKT|JST|KST|AEST|AEDT|NZST)$/i.test(
        s,
      ),
    detect: ({ trimmed, locale }) => {
      const m = trimmed.match(
        /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s+(UTC|GMT|EST|EDT|CST|CDT|MST|MDT|PST|PDT|BST|CET|CEST|EET|EEST|IST|SGT|HKT|JST|KST|AEST|AEDT|NZST)$/i,
      )
      if (!m) return null
      const rawHour = Number(m[1])
      const minStr = m[2]
      const ampm = m[3]?.toUpperCase()
      const tz = m[4].toUpperCase()
      if (!ampm && minStr === undefined) return null

      const minute = minStr !== undefined ? Number(minStr) : 0
      if (minute < 0 || minute > 59) return null

      let hour24 = rawHour
      if (ampm) {
        if (rawHour < 1 || rawHour > 12) return null
        hour24 = ampm === 'AM' ? (rawHour === 12 ? 0 : rawHour) : rawHour === 12 ? 12 : rawHour + 12
      } else if (rawHour < 0 || rawHour > 23) {
        return null
      }

      const offsetMin = TZ_OFFSETS_MIN[tz]
      if (offsetMin === undefined) return null

      const now = new Date()
      const utcMs =
        Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), hour24, minute) -
        offsetMin * 60_000
      const targetDate = new Date(utcMs)

      const localStr = formatInTimeZone(targetDate, locale)
      const nyStr = formatInTimeZone(targetDate, locale, 'America/New_York')
      const londonStr = formatInTimeZone(targetDate, locale, 'Europe/London')
      const tokyoStr = formatInTimeZone(targetDate, locale, 'Asia/Tokyo')

      return {
        kind: 'timezone',
        badge: 'TIMEZONE',
        title: `${trimmed} → ${localStr}`,
        summary: `${nyStr} · ${londonStr} · ${tokyoStr}`,
        fields: [
          {
            label: t({ en: 'Your Local Time', 'zh-CN': '你的本地时间', ja: '現地時刻' }, locale),
            value: localStr,
            tone: 'accent',
            copyValue: localStr,
          },
          {
            label: t({ en: 'New York', 'zh-CN': '纽约 (美东)', ja: 'ニューヨーク' }, locale),
            value: nyStr,
            copyValue: nyStr,
          },
          {
            label: t({ en: 'London', 'zh-CN': '伦敦 (英国)', ja: 'ロンドン' }, locale),
            value: londonStr,
            copyValue: londonStr,
          },
          {
            label: t({ en: 'Tokyo', 'zh-CN': '东京 (日本)', ja: '東京' }, locale),
            value: tokyoStr,
            copyValue: tokyoStr,
          },
        ],
        primaryCopyLabel: t(
          { en: 'Copy Local Time', 'zh-CN': '复制本地时间', ja: '現地時刻をコピー' },
          locale,
        ),
        primaryCopyValue: localStr,
        actions: [
          action(
            'meeting-timezone-planner',
            { en: 'Meeting Planner', 'zh-CN': '跨时区会议规划', ja: '時差ミーティング調整' },
            trimmed,
            locale,
          ),
          action(
            'world-clock',
            { en: 'World Clock', 'zh-CN': '世界时钟', ja: '世界時計' },
            trimmed,
            locale,
          ),
        ],
      }
    },
  },
  {
    id: 'cidr',
    priority: 85,
    quickCheck: (s) => s.includes('/') && /^\d/.test(s),
    detect: ({ trimmed, locale }) => {
      const m = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/)
      if (!m) return null
      const octets = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])]
      const prefix = Number(m[5])
      if (octets.some((o) => o > 255) || prefix < 0 || prefix > 32) return null

      const ipInt = ipToInt(octets)
      const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0
      const network = (ipInt & mask) >>> 0
      const broadcast = (network | (~mask >>> 0)) >>> 0
      const total = 2 ** (32 - prefix)
      const usableCount = prefix >= 31 ? total : Math.max(0, total - 2)
      const firstHost = prefix >= 31 ? network : (network + 1) >>> 0
      const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0
      const rangeStr = `${intToIp(firstHost)} – ${intToIp(lastHost)} (${usableCount.toLocaleString()})`
      const summaryText = `${intToIp(network)}/${prefix} | Mask ${intToIp(mask)} | ${rangeStr}`

      return {
        kind: 'cidr',
        badge: 'CIDR',
        title: `${intToIp(network)}/${prefix}`,
        summary: rangeStr,
        fields: [
          { label: t({ en: 'Network', 'zh-CN': '网络地址', ja: 'ネットワーク' }, locale), value: `${intToIp(network)}/${prefix}`, tone: 'accent' },
          { label: t({ en: 'Subnet Mask', 'zh-CN': '子网掩码', ja: 'サブネットマスク' }, locale), value: intToIp(mask) },
          { label: t({ en: 'Broadcast', 'zh-CN': '广播地址', ja: 'ブロードキャスト' }, locale), value: intToIp(broadcast) },
          { label: t({ en: 'Usable Hosts', 'zh-CN': '可用主机范围', ja: '利用可能ホスト' }, locale), value: rangeStr },
        ],
        primaryCopyLabel: t({ en: 'Copy Result', 'zh-CN': '复制结果', ja: '結果をコピー' }, locale),
        primaryCopyValue: summaryText,
        actions: [
          action('ipv4-subnet', { en: 'IPv4 / CIDR Calc', 'zh-CN': 'IPv4 / CIDR 子网', ja: 'IPv4 / CIDR 計算' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'curl',
    priority: 82,
    quickCheck: (s) => /^curl\s+/i.test(s),
    detect: ({ trimmed, locale }) => {
      const urlMatch = trimmed.match(/(?:https?:\/\/[^\s'"]+)/i)
      if (!urlMatch) return null
      const url = urlMatch[0]
      const methodMatch = trimmed.match(/(?:-X|--request)\s+['"]?([A-Z]+)['"]?/i)
      const hasData = /(?:-d|--data|--data-raw|--data-binary|--json)\s+/.test(trimmed)
      const method = (methodMatch?.[1] ?? (hasData ? 'POST' : 'GET')).toUpperCase()

      const headers: Record<string, string> = {}
      const headerRe = /(?:-H|--header)\s+['"]([^'"]+)['"]/g
      let hm: RegExpExecArray | null
      while ((hm = headerRe.exec(trimmed)) !== null) {
        const idx = hm[1].indexOf(':')
        if (idx > 0) headers[hm[1].slice(0, idx).trim()] = hm[1].slice(idx + 1).trim()
      }

      const dataMatch = trimmed.match(/(?:-d|--data|--data-raw|--data-binary|--json)\s+(['"])([\s\S]*?)\1/)
      const body = dataMatch?.[2]

      const fetchOpts: Record<string, unknown> = { method }
      if (Object.keys(headers).length > 0) fetchOpts.headers = headers
      if (body !== undefined) fetchOpts.body = body
      const fetchCode = `const res = await fetch(${JSON.stringify(url)}, ${JSON.stringify(fetchOpts, null, 2)});\nconst data = await res.json();`

      return {
        kind: 'curl',
        badge: 'cURL',
        title: `${method} ${url.length > 52 ? `${url.slice(0, 52)}…` : url}`,
        summary: `${Object.keys(headers).length} headers${body ? ' · with body' : ''}`,
        fields: [
          { label: t({ en: 'Method', 'zh-CN': '请求方法', ja: 'メソッド' }, locale), value: method, tone: 'accent' },
          { label: t({ en: 'URL', 'zh-CN': '目标地址', ja: 'URL' }, locale), value: url },
          { label: t({ en: 'Headers', 'zh-CN': '请求头', ja: 'ヘッダー' }, locale), value: String(Object.keys(headers).length) },
        ],
        previewCode: fetchCode.slice(0, 380),
        primaryCopyLabel: t({ en: 'Copy fetch() Code', 'zh-CN': '复制 fetch() 代码', ja: 'fetch() をコピー' }, locale),
        primaryCopyValue: fetchCode,
        actions: [
          action('curl-to-code', { en: 'cURL → Code', 'zh-CN': 'cURL 转代码', ja: 'cURL → コード' }, trimmed, locale),
          action('url-parser', { en: 'URL Parser', 'zh-CN': 'URL 解析与编解码', ja: 'URL 解析' }, url, locale),
        ],
      }
    },
  },
  {
    id: 'url',
    priority: 78,
    quickCheck: (s) => /^https?:\/\/\S+$/i.test(s),
    detect: ({ trimmed, locale }) => {
      const parsed = new URL(trimmed)
      const paramsEntries = Array.from(parsed.searchParams.entries())
      let decodedUrl = trimmed
      try {
        decodedUrl = decodeURI(trimmed)
      } catch {
        // keep raw
      }

      const trackingKeys = paramsEntries
        .map(([k]) => k)
        .filter((k) => TRACKING_PARAM_RE.test(k))
      const hasTracking = trackingKeys.length > 0
      let cleanUrl: string | null = null
      if (hasTracking) {
        const cleaned = new URL(trimmed)
        for (const k of trackingKeys) {
          cleaned.searchParams.delete(k)
        }
        cleanUrl = cleaned.toString()
      }

      const fields: OmniField[] = [
        { label: t({ en: 'Host', 'zh-CN': '主机名', ja: 'ホスト' }, locale), value: parsed.host, tone: 'accent' },
        { label: t({ en: 'Path', 'zh-CN': '路径', ja: 'パス' }, locale), value: parsed.pathname || '/' },
      ]
      if (cleanUrl) {
        fields.push({
          label: t(
            { en: 'Clean URL (No Tracking)', 'zh-CN': '干净链接（已去追踪）', ja: 'クリーン URL（追跡除去）' },
            locale,
          ),
          value: cleanUrl,
          tone: 'good',
          copyValue: cleanUrl,
        })
      }
      if (paramsEntries.length > 0) {
        fields.push({
          label: `${t({ en: 'Query Params', 'zh-CN': '查询参数', ja: 'クエリ引数' }, locale)} (${paramsEntries.length})`,
          value: paramsEntries
            .slice(0, 4)
            .map(([k, v]) => `${k}=${v}`)
            .join(' · '),
          copyValue: JSON.stringify(Object.fromEntries(paramsEntries), null, 2),
        })
      }

      const primaryCopy = cleanUrl
        ? cleanUrl
        : paramsEntries.length > 0
          ? JSON.stringify(Object.fromEntries(paramsEntries), null, 2)
          : decodedUrl

      const actions: OmniToolAction[] = hasTracking
        ? [
            action('qr-code', { en: 'QR Generator', 'zh-CN': '生成二维码', ja: 'QR 生成' }, trimmed, locale),
            action('utm-link-builder', { en: 'UTM Builder', 'zh-CN': 'UTM 链接生成', ja: 'UTM リンク作成' }, trimmed, locale),
            action('url-parser', { en: 'URL Parser', 'zh-CN': 'URL 解析与编解码', ja: 'URL 解析' }, trimmed, locale),
          ]
        : [
            action('url-parser', { en: 'URL Parser', 'zh-CN': 'URL 解析与编解码', ja: 'URL 解析' }, trimmed, locale),
            action('qr-code', { en: 'QR Generator', 'zh-CN': '矢量二维码', ja: 'QR 生成' }, trimmed, locale),
          ]

      return {
        kind: 'url',
        badge: hasTracking ? 'UTM LINK' : 'URL',
        title: parsed.host,
        summary: hasTracking
          ? `${trackingKeys.length} tracking params`
          : paramsEntries.length > 0
            ? `${paramsEntries.length} query params`
            : parsed.pathname,
        fields,
        primaryCopyLabel: cleanUrl
          ? t({ en: 'Copy Clean URL', 'zh-CN': '复制干净链接', ja: 'クリーン URL をコピー' }, locale)
          : paramsEntries.length > 0
            ? t({ en: 'Copy Params JSON', 'zh-CN': '复制参数 JSON', ja: '引数 JSON をコピー' }, locale)
            : t({ en: 'Copy Decoded URL', 'zh-CN': '复制解码链接', ja: 'デコード結果をコピー' }, locale),
        primaryCopyValue: primaryCopy,
        actions,
      }
    },
  },
  {
    id: 'json',
    priority: 75,
    quickCheck: (s) =>
      s.length >= 2 &&
      s.length <= 1_000_000 &&
      ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))),
    detect: ({ trimmed, locale }) => {
      const parsed = parseLosslessJson(trimmed)
      const isLarge = trimmed.length > 100_000
      const pretty = isLarge
        ? trimmed
        : stringifyLosslessJson(parsed, { indent: 2 })
      const sizeStr = formatByteSize(new Blob([trimmed]).size)
      const itemCount =
        parsed.type === 'array'
          ? `${parsed.items.length} items`
          : parsed.type === 'object'
            ? `${parsed.entries.length} keys`
            : '1 value'

      return {
        kind: 'json',
        badge: 'JSON',
        title:
          parsed.type === 'array'
            ? `JSON Array (${parsed.items.length})`
            : `JSON Object (${itemCount})`,
        summary: sizeStr,
        fields: [
          { label: t({ en: 'Keys / Items', 'zh-CN': '键 / 条目数', ja: 'キー / 要素数' }, locale), value: itemCount, tone: 'accent' },
          { label: t({ en: 'Payload Size', 'zh-CN': '数据体积', ja: 'サイズ' }, locale), value: sizeStr },
        ],
        previewCode: isLarge ? undefined : pretty.slice(0, 420),
        primaryCopyLabel: isLarge
          ? t({ en: 'Copy JSON', 'zh-CN': '复制 JSON', ja: 'JSON をコピー' }, locale)
          : t({ en: 'Copy Pretty JSON', 'zh-CN': '复制格式化 JSON', ja: '整形 JSON をコピー' }, locale),
        primaryCopyValue: pretty,
        actions: [
          action('json-formatter', { en: 'JSON Formatter', 'zh-CN': 'JSON 格式化', ja: 'JSON 整形' }, trimmed, locale),
          action('json-yaml-csv', 'JSON / YAML / CSV', trimmed, locale),
          action('json-to-code-types', { en: 'JSON → Types', 'zh-CN': 'JSON 转类型代码', ja: 'JSON → 型定義' }, trimmed, locale),
          action('json-path-jq-playground', { en: 'JSONPath Query', 'zh-CN': 'JSONPath 查询', ja: 'JSONPath 検索' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'uuid',
    priority: 70,
    quickCheck: (s) => s.length === 36 && s.includes('-'),
    detect: ({ trimmed, locale }) => {
      const m = trimmed.match(
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-([1-8])[0-9a-fA-F]{3}-([89abAB])[0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,
      )
      if (!m) return null
      const version = `v${m[1]}`
      const compactUpper = trimmed.replace(/-/g, '').toUpperCase()

      return {
        kind: 'uuid',
        badge: `UUID ${version}`,
        title: trimmed.toLowerCase(),
        summary: `RFC 4122 / 9562 · ${version}`,
        fields: [
          { label: t({ en: 'Version', 'zh-CN': '版本', ja: 'バージョン' }, locale), value: version, tone: 'accent' },
          { label: t({ en: 'Compact Upper', 'zh-CN': '无横杠大写', ja: 'ハイフンなし大文字' }, locale), value: compactUpper, copyValue: compactUpper },
        ],
        primaryCopyLabel: t({ en: 'Copy Compact', 'zh-CN': '复制紧凑格式', ja: '結果をコピー' }, locale),
        primaryCopyValue: compactUpper,
        actions: [
          action('uuid-generator', { en: 'UUID Inspector', 'zh-CN': 'UUID 工具', ja: 'UUID ツール' }, trimmed, locale),
          action('hash-generator', { en: 'Hash Generator', 'zh-CN': '哈希生成器', ja: 'ハッシュ生成' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'cron',
    priority: 65,
    quickCheck: (s) => s.length <= 64 && !s.includes('\n'),
    detect: ({ trimmed, locale }) => {
      const isMacro = trimmed.toLowerCase() in CRON_MACROS
      const parts = trimmed.split(/\s+/)
      if (!isMacro && parts.length !== 5) return null
      if (!isMacro && !/[*/,-]/.test(trimmed)) return null

      const runs = computeNextCronRuns(trimmed, 3)
      if (!runs) return null

      const formattedRuns = runs.map((d) => formatLocalDate(d, locale))
      return {
        kind: 'cron',
        badge: 'CRON',
        title: trimmed,
        summary: formattedRuns[0],
        fields: [
          { label: t({ en: 'Cron Pattern', 'zh-CN': 'Cron 表达式', ja: 'Cron パターン' }, locale), value: CRON_MACROS[trimmed.toLowerCase()] ?? trimmed, tone: 'accent' },
          { label: t({ en: 'Next 3 Runs', 'zh-CN': '接下来 3 次触发', ja: '次回実行 (3回)' }, locale), value: formattedRuns.join(' · ') },
        ],
        primaryCopyLabel: t({ en: 'Copy Schedule', 'zh-CN': '复制触发时间', ja: '結果をコピー' }, locale),
        primaryCopyValue: formattedRuns.join('\n'),
        actions: [
          action('cron-explainer', { en: 'Cron Explainer', 'zh-CN': 'Cron 解析器', ja: 'Cron 解析' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'unit',
    priority: 62,
    quickCheck: (s) =>
      s.length >= 2 &&
      s.length <= 32 &&
      /^-?[\d,]/.test(s) &&
      /[a-zA-Z°²]/.test(s) &&
      !s.includes('\n'),
    detect: ({ trimmed, locale }) => {
      const m = trimmed.match(
        /^(-?\d{1,3}(?:,\d{3})*(?:\.\d+)?|-?\d+(?:\.\d+)?)\s*(°\s*[CF]|deg[CF]|fahrenheit|celsius|[CF]|lbs?|pounds?|kg|kilograms?|oz|ounces?|mi|miles?|km|kilometers?|ft|feet|foot|in|inch(?:es)?|cm|sq\s*ft|sqft|ft²|ft2|sq\s*m|sqm|m²|m2|gal(?:lons?)?|fl\s*oz|floz|cups?|mph|km\/h|kph)$/i,
      )
      if (!m) return null
      const num = Number(m[1].replace(/,/g, ''))
      if (!Number.isFinite(num)) return null
      const unitToken = m[2].replace(/^°\s+/, '°')

      const converted = convertCommonUnit(num, unitToken, locale)
      if (!converted) return null

      return {
        kind: 'unit',
        badge: 'UNIT',
        title: `${trimmed} = ${converted.primaryDisplay}`,
        summary: t(converted.category, locale),
        fields: converted.fields,
        primaryCopyLabel: t(
          {
            en: `Copy ${converted.primaryCopy}`,
            'zh-CN': `复制 ${converted.primaryCopy}`,
            ja: `${converted.primaryCopy} をコピー`,
          },
          locale,
        ),
        primaryCopyValue: converted.primaryCopy,
        actions: [
          action(
            'unit-converter',
            { en: 'Unit Converter', 'zh-CN': '全能单位换算', ja: '単位変換' },
            trimmed,
            locale,
          ),
        ],
      }
    },
  },
  {
    id: 'urlencoded',
    priority: 55,
    quickCheck: (s) => /%[0-9A-Fa-f]{2}/.test(s),
    detect: ({ trimmed, locale }) => {
      const decoded = decodeURIComponent(trimmed.replace(/\+/g, ' '))
      if (decoded === trimmed) return null
      return {
        kind: 'urlencoded',
        badge: 'URL ENCODED',
        title: decoded.length > 64 ? `${decoded.slice(0, 64)}…` : decoded,
        summary: `${trimmed.length} → ${decoded.length} chars`,
        fields: [
          { label: t({ en: 'Decoded', 'zh-CN': '解码结果', ja: 'デコード結果' }, locale), value: decoded.slice(0, 260), tone: 'accent' },
        ],
        primaryCopyLabel: t({ en: 'Copy Decoded Text', 'zh-CN': '复制解码文本', ja: 'デコード結果をコピー' }, locale),
        primaryCopyValue: decoded,
        actions: [
          action('url-parser', { en: 'URL Parser', 'zh-CN': 'URL 解析与编解码', ja: 'URL 解析' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'math',
    priority: 50,
    quickCheck: (s) => s.length >= 3 && s.length <= 80 && !/^\d{4}-\d{2}-\d{2}$/.test(s),
    detect: ({ trimmed, locale }) => {
      const val = evalSafeMath(trimmed)
      if (val === null) return null

      const formatted = Number.isInteger(val)
        ? val.toLocaleString('en-US')
        : Number(val.toPrecision(12)).toString()
      const rawResult = Number.isInteger(val) ? String(val) : Number(val.toPrecision(12)).toString()

      return {
        kind: 'math',
        badge: 'CALC',
        title: `= ${formatted}`,
        summary: trimmed,
        fields: [
          { label: t({ en: 'Expression', 'zh-CN': '算式', ja: '数式' }, locale), value: trimmed },
          { label: t({ en: 'Result', 'zh-CN': '计算结果', ja: '計算結果' }, locale), value: formatted, tone: 'accent', copyValue: rawResult },
        ],
        primaryCopyLabel: t({ en: 'Copy Result', 'zh-CN': '复制结果', ja: '結果をコピー' }, locale),
        primaryCopyValue: rawResult,
        actions: [],
      }
    },
  },
  {
    id: 'html-entity',
    priority: 45,
    quickCheck: (s) => /&(?:#\d+|#x[0-9a-fA-F]+|lt|gt|amp|quot|apos|nbsp);/.test(s),
    detect: ({ trimmed, locale }) => {
      const map: Record<string, string> = {
        '&lt;': '<',
        '&gt;': '>',
        '&amp;': '&',
        '&quot;': '"',
        '&apos;': "'",
        '&nbsp;': ' ',
      }
      const decoded = trimmed.replace(
        /&(?:#(\d+)|#x([0-9a-fA-F]+)|lt|gt|amp|quot|apos|nbsp);/g,
        (full, dec, hex) => {
          if (dec) return String.fromCodePoint(Number(dec))
          if (hex) return String.fromCodePoint(parseInt(hex, 16))
          return map[full] ?? full
        },
      )
      if (decoded === trimmed) return null

      return {
        kind: 'html-entity',
        badge: 'HTML ENTITY',
        title: decoded.length > 64 ? `${decoded.slice(0, 64)}…` : decoded,
        summary: `${trimmed.length} → ${decoded.length} chars`,
        fields: [
          { label: t({ en: 'Decoded', 'zh-CN': '解码结果', ja: 'デコード結果' }, locale), value: decoded.slice(0, 260), tone: 'accent' },
        ],
        primaryCopyLabel: t({ en: 'Copy Decoded Text', 'zh-CN': '复制解码文本', ja: 'デコード結果をコピー' }, locale),
        primaryCopyValue: decoded,
        actions: [
          action('html-entity-codec', { en: 'HTML Entities', 'zh-CN': 'HTML 实体编解码', ja: 'HTML 実体変換' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'regex',
    priority: 40,
    quickCheck: (s) => s.startsWith('/') && s.length >= 3,
    detect: ({ trimmed, locale }) => {
      const m = trimmed.match(/^\/(.+)\/([dgimsuvy]*)$/)
      if (!m || m[1].startsWith('/')) return null
      new RegExp(m[1], m[2])

      return {
        kind: 'regex',
        badge: 'REGEX',
        title: trimmed,
        summary: m[2] ? `flags: ${m[2]}` : 'no flags',
        fields: [
          { label: t({ en: 'Pattern', 'zh-CN': '匹配模式', ja: 'パターン' }, locale), value: m[1], tone: 'accent' },
          { label: t({ en: 'Flags', 'zh-CN': '修饰符', ja: 'フラグ' }, locale), value: m[2] || '—' },
        ],
        primaryCopyLabel: t({ en: 'Copy Pattern', 'zh-CN': '复制表达式', ja: '結果をコピー' }, locale),
        primaryCopyValue: m[1],
        actions: [
          action('regex-tester', { en: 'Regex Tester', 'zh-CN': '正则测试替换', ja: '正規表現テスト' }, trimmed, locale),
        ],
      }
    },
  },
  {
    id: 'base64',
    priority: 25,
    quickCheck: (s) => s.length >= 12 && s.length <= 200_000 && !/\s/.test(s),
    detect: ({ trimmed, locale, mode }) => {
      if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(trimmed) || trimmed.length % 4 === 1) return null

      const hasB64Signal =
        trimmed.endsWith('=') ||
        /[+/]/.test(trimmed) ||
        (trimmed.length >= 16 &&
          /[A-Z]/.test(trimmed) &&
          /[a-z]/.test(trimmed) &&
          /[0-9]/.test(trimmed))
      if (!hasB64Signal && mode === 'search') return null
      if (mode === 'paste' && !hasB64Signal && trimmed.length < 20) return null

      const decoded = decodeBase64UrlToUtf8(trimmed)
      if (!decoded || decoded.length < 3 || !isMostlyPrintableUtf8(decoded)) return null

      return {
        kind: 'base64',
        badge: 'BASE64 → UTF-8',
        title: decoded.length > 68 ? `${decoded.slice(0, 68)}…` : decoded,
        summary: `${trimmed.length} chars → ${decoded.length} chars`,
        fields: [
          { label: t({ en: 'Decoded', 'zh-CN': '解码结果', ja: 'デコード結果' }, locale), value: decoded.slice(0, 260), tone: 'accent' },
        ],
        primaryCopyLabel: t({ en: 'Copy Decoded Text', 'zh-CN': '复制解码文本', ja: 'デコード結果をコピー' }, locale),
        primaryCopyValue: decoded,
        actions: [
          action('base64-decoder', { en: 'Base64 Decoder', 'zh-CN': 'Base64 解码', ja: 'Base64 デコード' }, trimmed, locale),
          action('base64-encoder', { en: 'Base64 Encoder', 'zh-CN': 'Base64 编码', ja: 'Base64 エンコード' }, decoded, locale),
        ],
      }
    },
  },
  {
    id: 'structured-doc',
    priority: 10,
    modes: ['paste'],
    quickCheck: (s) => s.length >= 16,
    detect: ({ trimmed, locale }) => {
      const lines = trimmed.split(/\r?\n/)
      const sizeLabel = t({ en: 'Payload Size', 'zh-CN': '数据体积', ja: 'サイズ' }, locale)
      const copyLabel = t({ en: 'Copy Result', 'zh-CN': '复制结果', ja: '結果をコピー' }, locale)

      if (/^(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|WITH)\s+/i.test(trimmed)) {
        return {
          kind: 'structured-doc',
          badge: 'SQL',
          title: lines[0].slice(0, 64),
          summary: `${lines.length} lines · ${formatByteSize(new Blob([trimmed]).size)}`,
          fields: [{ label: sizeLabel, value: `${lines.length} lines`, tone: 'accent' }],
          previewCode: trimmed.slice(0, 360),
          primaryCopyLabel: copyLabel,
          primaryCopyValue: trimmed,
          actions: [
            action('sql-formatter-dialect', { en: 'SQL Formatter', 'zh-CN': 'SQL 格式化', ja: 'SQL 整形' }, trimmed, locale),
            action('text-diff', { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' }, trimmed, locale),
          ],
        }
      }

      if (trimmed.startsWith('<') && trimmed.endsWith('>') && /<\/[a-zA-Z][\w:-]*>$/.test(trimmed)) {
        const isSvg = /^<svg[\s>]/i.test(trimmed)
        const isHtml = !isSvg && /<(?:html|body|div|p|span|a|ul|ol|li|h[1-6]|table|article|section)\b/i.test(trimmed)
        return {
          kind: 'structured-doc',
          badge: isSvg ? 'SVG' : isHtml ? 'HTML' : 'XML / HTML',
          title: isSvg ? 'SVG Markup' : isHtml ? 'HTML Snippet' : 'XML / HTML Markup',
          summary: `${lines.length} lines · ${formatByteSize(new Blob([trimmed]).size)}`,
          fields: [{ label: sizeLabel, value: formatByteSize(new Blob([trimmed]).size), tone: 'accent' }],
          previewCode: trimmed.slice(0, 360),
          primaryCopyLabel: copyLabel,
          primaryCopyValue: trimmed,
          actions: isSvg
            ? [
                action('image-svg-optimizer', { en: 'SVG Optimizer', 'zh-CN': 'SVG 压缩优化', ja: 'SVG 最適化' }, trimmed, locale),
                action('xml-formatter-converter', { en: 'XML Formatter', 'zh-CN': 'XML 格式化', ja: 'XML 整形' }, trimmed, locale),
              ]
            : isHtml
              ? [
                  action('html-to-markdown', { en: 'HTML → Markdown', 'zh-CN': 'HTML 转 Markdown', ja: 'HTML → Markdown' }, trimmed, locale),
                  action('xml-formatter-converter', { en: 'XML / HTML Formatter', 'zh-CN': 'HTML 格式化', ja: 'HTML 整形' }, trimmed, locale),
                ]
              : [
                  action('xml-formatter-converter', { en: 'XML Formatter', 'zh-CN': 'XML 格式化', ja: 'XML 整形' }, trimmed, locale),
                  action('text-diff', { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' }, trimmed, locale),
                ],
        }
      }

      if (lines.length >= 3) {
        const commaCounts = lines.slice(0, 5).map((l) => (l.match(/,/g) ?? []).length)
        if (commaCounts[0] >= 2 && commaCounts.every((c) => c === commaCounts[0])) {
          return {
            kind: 'structured-doc',
            badge: 'CSV',
            title: `${lines.length} rows × ${commaCounts[0] + 1} cols`,
            summary: lines[0].slice(0, 64),
            fields: [
              { label: t({ en: 'Keys / Items', 'zh-CN': '键 / 条目数', ja: 'キー / 要素数' }, locale), value: `${lines.length} rows`, tone: 'accent' },
            ],
            previewCode: lines.slice(0, 6).join('\n').slice(0, 360),
            primaryCopyLabel: copyLabel,
            primaryCopyValue: trimmed,
            actions: [
              action('csv-table-editor', { en: 'CSV Table Editor', 'zh-CN': 'CSV 表格编辑', ja: 'CSV テーブル編集' }, trimmed, locale),
              action('json-yaml-csv', 'JSON / YAML / CSV', trimmed, locale),
            ],
          }
        }
      }

      if (
        lines.length >= 3 &&
        lines.slice(0, 6).filter((l) => /^\s*[a-zA-Z0-9_-]+:\s*.+$/.test(l)).length >= 3
      ) {
        return {
          kind: 'structured-doc',
          badge: 'YAML',
          title: `YAML · ${lines.length} lines`,
          summary: lines[0].slice(0, 64),
          fields: [{ label: sizeLabel, value: `${lines.length} lines`, tone: 'accent' }],
          previewCode: lines.slice(0, 8).join('\n').slice(0, 360),
          primaryCopyLabel: copyLabel,
          primaryCopyValue: trimmed,
          actions: [
            action('json-yaml-csv', 'JSON / YAML / CSV', trimmed, locale),
            action('text-diff', { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' }, trimmed, locale),
          ],
        }
      }

      if (lines.length >= 2 && /^#{1,6}\s+.+/m.test(trimmed)) {
        return {
          kind: 'structured-doc',
          badge: 'MARKDOWN',
          title:
            lines
              .find((l) => /^#{1,6}\s+/.test(l))
              ?.replace(/^#+\s+/, '')
              .slice(0, 60) ?? 'Markdown',
          summary: `${lines.length} lines · ${trimmed.length} chars`,
          fields: [{ label: sizeLabel, value: `${lines.length} lines`, tone: 'accent' }],
          previewCode: trimmed.slice(0, 360),
          primaryCopyLabel: copyLabel,
          primaryCopyValue: trimmed,
          actions: [
            action('markdown-live-editor', { en: 'Markdown Editor', 'zh-CN': 'Markdown 编辑器', ja: 'Markdown エディタ' }, trimmed, locale),
            action('text-diff', { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' }, trimmed, locale),
          ],
        }
      }

      return null
    },
  },
]

export function registerBuiltinTextDetectors(): void {
  for (const detector of BUILTIN_TEXT_DETECTORS) {
    registerTextDetector(detector)
  }
}
