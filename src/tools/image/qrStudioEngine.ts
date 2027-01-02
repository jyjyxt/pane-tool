import QRCode from 'qrcode'
import { canvasToBlob } from './imageUtils'

export type QrErrorLevel = 'L' | 'M' | 'Q' | 'H'

export type QrPayloadTab =
  | 'url'
  | 'wechat'
  | 'text'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'

export type DetectedQrKind =
  | 'wechat-friend'
  | 'wechat-group'
  | 'wechat-official'
  | 'wechat-pay'
  | 'wechat-other'
  | 'telegram'
  | 'whatsapp'
  | 'line'
  | 'x'
  | 'discord'
  | 'instagram'
  | 'alipay'
  | 'xiaohongshu'
  | 'tiktok'
  | 'generic'

export type QrDotStyle =
  | 'square'
  | 'rounded'
  | 'dots'
  | 'classy'
  | 'classy-rounded'
  | 'extra-rounded'
  | 'diamond'
  | 'hearts'
  | 'circuit'
  | 'sparkle'

export type QrEyeStyle = 'square' | 'rounded' | 'extra-rounded' | 'dot' | 'leaf' | 'shield'

export type QrPictureMode =
  | 'none'
  | 'halo'
  | 'halftone'
  | 'liquid-art'
  | 'cross-stitch'
  | 'blend'
  | 'logo'

export type QrLogoShape = 'rounded' | 'circle' | 'square'

export type QrFrameStyle = 'none' | 'card' | 'banner' | 'ribbon' | 'polaroid' | 'viewfinder'

export type QrGradientType = 'none' | 'linear' | 'radial'

export type SubjectProtectMode = 'soft' | 'clear'

export type GalleryArtId =
  | 'ukiyoe-wave'
  | 'starry-swirl'
  | 'cyber-cat'
  | 'kyoto-sakura'
  | 'botanical-gold'
  | 'latte-art'

export type QuickBadgeId =
  | 'wifi'
  | 'link'
  | 'heart'
  | 'star'
  | 'coffee'
  | 'shop'
  | 'music'
  | 'mail'
  | 'phone'
  | 'pin'
  | 'sparkle'
  | 'shield'

interface GalleryArtwork {
  id: GalleryArtId
  url: string
  name: { en: string; 'zh-CN': string; ja: string }
  tag: { en: string; 'zh-CN': string; ja: string }
  recommendedMode: QrPictureMode
  /** Optional default focal subject circle (normalized 0..1) for 1-click subject protection */
  defaultSubject?: { cx: number; cy: number; r: number }
}

export const QR_GALLERY_ARTWORKS: readonly GalleryArtwork[] = [
  {
    id: 'ukiyoe-wave',
    url: '/qr-gallery/ukiyoe-wave.jpg',
    name: { en: 'Great Wave', 'zh-CN': '浮世绘巨浪', ja: '浮世絵・大波' },
    tag: { en: 'Ukiyo-e', 'zh-CN': '版画', ja: '浮世絵' },
    recommendedMode: 'halo',
  },
  {
    id: 'starry-swirl',
    url: '/qr-gallery/starry-swirl.jpg',
    name: { en: 'Starry Swirl', 'zh-CN': '星夜油画', ja: '星月夜の油絵' },
    tag: { en: 'Oil Art', 'zh-CN': '油画', ja: '油絵' },
    recommendedMode: 'liquid-art',
  },
  {
    id: 'cyber-cat',
    url: '/qr-gallery/cyber-cat.jpg',
    name: { en: 'Neon Cat', 'zh-CN': '霓虹猫咪', ja: 'ネオン猫' },
    tag: { en: 'Portrait', 'zh-CN': '主体护脸', ja: 'ポートレート' },
    recommendedMode: 'halo',
    defaultSubject: { cx: 0.5, cy: 0.46, r: 0.21 },
  },
  {
    id: 'kyoto-sakura',
    url: '/qr-gallery/kyoto-sakura.jpg',
    name: { en: 'Kyoto Sakura', 'zh-CN': '京都樱花', ja: '京都の桜' },
    tag: { en: 'Pastel', 'zh-CN': '和风', ja: '和風' },
    recommendedMode: 'halftone',
  },
  {
    id: 'botanical-gold',
    url: '/qr-gallery/botanical-gold.jpg',
    name: { en: 'Botanical Gold', 'zh-CN': '金箔龟背竹', ja: '金箔ボタニカル' },
    tag: { en: 'Luxury', 'zh-CN': '轻奢', ja: 'ボタニカル' },
    recommendedMode: 'blend',
  },
  {
    id: 'latte-art',
    url: '/qr-gallery/latte-art.jpg',
    name: { en: 'Artisan Latte', 'zh-CN': '手冲拿铁', ja: 'ラテアート' },
    tag: { en: 'Cafe Menu', 'zh-CN': '咖啡菜单', ja: 'カフェ' },
    recommendedMode: 'cross-stitch',
    defaultSubject: { cx: 0.5, cy: 0.5, r: 0.19 },
  },
]

const SUBJECT_MASK_GRID = 64

export function createSubjectMask(): Float32Array {
  return new Float32Array(SUBJECT_MASK_GRID * SUBJECT_MASK_GRID)
}

export function clearSubjectMask(mask: Float32Array): Float32Array {
  return new Float32Array(mask.length)
}

/**
 * Paints or erases a smooth circular brush stroke onto the normalized 64x64 Subject Protection Mask.
 */
export function paintSubjectBrush(
  prevMask: Float32Array,
  normX: number,
  normY: number,
  radiusNorm: number,
  erase = false,
): Float32Array {
  const next = new Float32Array(prevMask)
  const g = SUBJECT_MASK_GRID
  const cx = normX * g
  const cy = normY * g
  const r = Math.max(1.5, radiusNorm * g)
  const x0 = Math.max(0, Math.floor(cx - r))
  const x1 = Math.min(g - 1, Math.ceil(cx + r))
  const y0 = Math.max(0, Math.floor(cy - r))
  const y1 = Math.min(g - 1, Math.ceil(cy + r))

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (dist > r) continue
      const falloff = clamp(1 - (dist / r) ** 2, 0, 1)
      const idx = y * g + x
      if (erase) {
        next[idx] = Math.max(0, next[idx] - falloff * 0.95)
      } else {
        next[idx] = Math.min(1, Math.max(next[idx], Math.min(1, falloff * 1.45)))
      }
    }
  }
  return next
}

export function createPresetSubjectMask(cx: number, cy: number, r: number): Float32Array {
  return paintSubjectBrush(createSubjectMask(), cx, cy, r, false)
}

/**
 * Returns percentage (0..100) of the inner QR data zone covered by the painted subject mask.
 */
export function computeSubjectCoveragePct(mask: Float32Array | null | undefined): number {
  if (!mask || mask.length === 0) return 0
  let sum = 0
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] > 0.35) sum += mask[i]
  }
  return Math.round((sum / mask.length) * 100)
}

const ALIGNMENT_COORDS: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
  [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122],
  [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
]

function getAlignmentCenters(version: number, size: number): Array<[number, number]> {
  if (version < 2 || version >= ALIGNMENT_COORDS.length) return []
  const coords = ALIGNMENT_COORDS[version]
  const centers: Array<[number, number]> = []
  for (const r of coords) {
    for (const c of coords) {
      if ((r === 6 && c === 6) || (r === 6 && c >= size - 8) || (r >= size - 8 && c === 6)) {
        continue
      }
      centers.push([r, c])
    }
  }
  return centers
}

function isInFinderSeparator(r: number, c: number, size: number): boolean {
  const tl = r < 8 && c < 8
  const tr = r < 8 && c >= size - 8
  const bl = r >= size - 8 && c < 8
  return (tl || tr || bl) && !isInFinderPattern(r, c, size)
}

function isInAlignmentPattern(
  r: number,
  c: number,
  centers: ReadonlyArray<[number, number]>,
): boolean {
  for (const [ar, ac] of centers) {
    if (Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2) return true
  }
  return false
}

function sampleSubjectMask(
  mask: Float32Array | null | undefined,
  r: number,
  c: number,
  size: number,
  alignCenters: ReadonlyArray<[number, number]> = [],
): number {
  if (!mask || mask.length !== SUBJECT_MASK_GRID * SUBJECT_MASK_GRID) return 0
  // Never protect finder patterns, separators, timing lines, or alignment patterns
  if (
    isInFinderPattern(r, c, size) ||
    isInFinderSeparator(r, c, size) ||
    r === 6 ||
    c === 6 ||
    isInAlignmentPattern(r, c, alignCenters)
  ) {
    return 0
  }
  const gx = clamp(Math.floor(((c + 0.5) / size) * SUBJECT_MASK_GRID), 0, SUBJECT_MASK_GRID - 1)
  const gy = clamp(Math.floor(((r + 0.5) / size) * SUBJECT_MASK_GRID), 0, SUBJECT_MASK_GRID - 1)
  return mask[gy * SUBJECT_MASK_GRID + gx]
}

export interface QrDesignConfig {
  errorLevel: QrErrorLevel
  margin: number // quiet zone in modules (1..6)
  dotStyle: QrDotStyle
  eyeStyle: QrEyeStyle
  fgColor: string
  fgColor2: string
  gradientType: QrGradientType
  gradientAngle: number // degrees 0..360
  bgColor: string
  transparentBg: boolean
  customEyeColors: boolean
  eyeOuterColor: string
  eyeInnerColor: string
  // Picture / Logo integration
  pictureMode: QrPictureMode
  pictureOpacity: number // 0.35..1
  pictureDotScale: number // 0.32..0.68
  pictureHarmonize: boolean
  subjectProtectMode: SubjectProtectMode
  pictureZoom: number // 1..2.6
  picturePanX: number // -1..1
  picturePanY: number // -1..1
  pictureBrightness: number // 0.7..1.35
  pictureSaturation: number // 0.5..1.6
  logoSizeRatio: number // 0.14..0.30
  logoPadding: number // 0..18
  logoShape: QrLogoShape
  logoCutout: boolean
  // Frame & CTA
  frameStyle: QrFrameStyle
  frameColor: string
  frameTextColor: string
  frameText: string
}

interface QrMatrixData {
  size: number
  version: number
  isDark: (r: number, c: number) => boolean
}

interface QrSafetyMetrics {
  matrixSize: number
  version: number
  ecMaxPct: number
  occludedPct: number
  safetyHeadroomPct: number
  contrastRatio: number
  contrastLevel: 'good' | 'warn' | 'low'
  isInverted: boolean
  overflow: boolean
  byteLength: number
  maxBytes: number
}

export interface ExtractedPhotoPalette {
  primary: string
  secondary: string
  accent: string
  lightBg: string
  darkBg: string
}

export interface QrStylePreset {
  id: string
  name: { en: string; 'zh-CN': string; ja: string }
  swatchA: string
  swatchB: string
  bgSwatch: string
  patch: Partial<QrDesignConfig>
  galleryArt?: GalleryArtId
  quickBadge?: QuickBadgeId
}

export const DEFAULT_QR_CONFIG: QrDesignConfig = {
  errorLevel: 'H',
  margin: 1,
  dotStyle: 'extra-rounded',
  eyeStyle: 'extra-rounded',
  fgColor: '#1E3A5F',
  fgColor2: '#0F766E',
  gradientType: 'linear',
  gradientAngle: 135,
  bgColor: '#FFFFFF',
  transparentBg: false,
  customEyeColors: true,
  eyeOuterColor: '#1E3A5F',
  eyeInnerColor: '#9A3412',
  pictureMode: 'halo',
  pictureOpacity: 0.96,
  pictureDotScale: 0.44,
  pictureHarmonize: true,
  subjectProtectMode: 'clear',
  pictureZoom: 1,
  picturePanX: 0,
  picturePanY: 0,
  pictureBrightness: 1,
  pictureSaturation: 1,
  logoSizeRatio: 0.22,
  logoPadding: 10,
  logoShape: 'rounded',
  logoCutout: true,
  frameStyle: 'none',
  frameColor: '#1E3A5F',
  frameTextColor: '#FFFFFF',
  frameText: '',
}

export const QR_STYLE_PRESETS: readonly QrStylePreset[] = [
  {
    id: 'qurio-halo-wave',
    name: { en: 'Halo Wave', 'zh-CN': '浮世绘光环', ja: '浮世絵ハロー' },
    swatchA: '#1E3A5F',
    swatchB: '#C2410C',
    bgSwatch: '#F7F2E8',
    galleryArt: 'ukiyoe-wave',
    patch: {
      errorLevel: 'H',
      dotStyle: 'dots',
      eyeStyle: 'extra-rounded',
      fgColor: '#162D4C',
      fgColor2: '#0F4C81',
      gradientType: 'linear',
      bgColor: '#FBF7EE',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#162D4C',
      eyeInnerColor: '#9A3412',
      pictureMode: 'halo',
      pictureOpacity: 0.96,
      pictureDotScale: 0.44,
      pictureHarmonize: true,
      frameStyle: 'none',
    },
  },
  {
    id: 'qurio-starry-liquid',
    name: { en: 'Starry Liquid', 'zh-CN': '星夜液态画', ja: '星夜リキッド' },
    swatchA: '#1D4ED8',
    swatchB: '#EAB308',
    bgSwatch: '#0B132B',
    galleryArt: 'starry-swirl',
    patch: {
      errorLevel: 'H',
      dotStyle: 'extra-rounded',
      eyeStyle: 'dot',
      fgColor: '#0B1938',
      fgColor2: '#1E3A8A',
      gradientType: 'linear',
      bgColor: '#FFFDF5',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#172554',
      eyeInnerColor: '#92400E',
      pictureMode: 'liquid-art',
      pictureOpacity: 0.96,
      frameStyle: 'none',
    },
  },
  {
    id: 'qurio-cat-subject',
    name: { en: 'Cat Portrait', 'zh-CN': '猫咪护脸码', ja: '猫ポートレート' },
    swatchA: '#EC4899',
    swatchB: '#06B6D4',
    bgSwatch: '#111827',
    galleryArt: 'cyber-cat',
    patch: {
      errorLevel: 'H',
      dotStyle: 'dots',
      eyeStyle: 'dot',
      fgColor: '#1E1B4B',
      fgColor2: '#9D174D',
      gradientType: 'linear',
      bgColor: '#FFFFFF',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#312E81',
      eyeInnerColor: '#9D174D',
      pictureMode: 'halo',
      pictureOpacity: 0.96,
      pictureDotScale: 0.45,
      subjectProtectMode: 'clear',
      frameStyle: 'none',
    },
  },
  {
    id: 'qurio-sakura-halftone',
    name: { en: 'Sakura Art', 'zh-CN': '京都樱花码', ja: '京都桜アート' },
    swatchA: '#F43F5E',
    swatchB: '#FB7185',
    bgSwatch: '#FFF1F2',
    galleryArt: 'kyoto-sakura',
    patch: {
      errorLevel: 'H',
      dotStyle: 'hearts',
      eyeStyle: 'leaf',
      fgColor: '#881337',
      fgColor2: '#E11D48',
      gradientType: 'linear',
      bgColor: '#FFF9FA',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#9F1239',
      eyeInnerColor: '#BE123C',
      pictureMode: 'halftone',
      pictureOpacity: 0.95,
      pictureDotScale: 0.44,
      pictureHarmonize: true,
      frameStyle: 'none',
    },
  },
  {
    id: 'qurio-latte-stitch',
    name: { en: 'Cafe Stitch', 'zh-CN': '拿铁十字绣', ja: 'カフェ刺繍' },
    swatchA: '#78350F',
    swatchB: '#D97706',
    bgSwatch: '#FDF8F0',
    galleryArt: 'latte-art',
    patch: {
      errorLevel: 'H',
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgColor: '#451A03',
      fgColor2: '#92400E',
      gradientType: 'none',
      bgColor: '#FDF8F0',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#451A03',
      eyeInnerColor: '#78350F',
      pictureMode: 'cross-stitch',
      pictureOpacity: 0.94,
      frameStyle: 'none',
    },
  },
  {
    id: 'qurio-botanical',
    name: { en: 'Botanical Gold', 'zh-CN': '金箔彩绘码', ja: '金箔モザイク' },
    swatchA: '#064E3B',
    swatchB: '#CA8A04',
    bgSwatch: '#ECFDF5',
    galleryArt: 'botanical-gold',
    patch: {
      errorLevel: 'H',
      dotStyle: 'sparkle',
      eyeStyle: 'leaf',
      fgColor: '#064E3B',
      fgColor2: '#0F766E',
      gradientType: 'linear',
      bgColor: '#F8FAFC',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#064E3B',
      eyeInnerColor: '#854D0E',
      pictureMode: 'blend',
      pictureOpacity: 0.88,
      frameStyle: 'none',
    },
  },
  {
    id: 'ocean',
    name: { en: 'Ocean Vector', 'zh-CN': '深海纯矢量', ja: 'オーシャン' },
    swatchA: '#0369A1',
    swatchB: '#06B6D4',
    bgSwatch: '#F0F9FF',
    patch: {
      dotStyle: 'extra-rounded',
      eyeStyle: 'dot',
      fgColor: '#0C4A6E',
      fgColor2: '#06B6D4',
      gradientType: 'linear',
      gradientAngle: 135,
      bgColor: '#FFFFFF',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#0369A1',
      eyeInnerColor: '#0891B2',
      pictureMode: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'circuit',
    name: { en: 'Cyber Circuit', 'zh-CN': '赛博电路', ja: 'サイバー回路' },
    swatchA: '#38BDF8',
    swatchB: '#C084FC',
    bgSwatch: '#090D16',
    patch: {
      dotStyle: 'circuit',
      eyeStyle: 'shield',
      fgColor: '#38BDF8',
      fgColor2: '#C084FC',
      gradientType: 'linear',
      gradientAngle: 135,
      bgColor: '#0B1120',
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: '#38BDF8',
      eyeInnerColor: '#F472B6',
      pictureMode: 'none',
      frameStyle: 'none',
    },
  },
]

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export function sanitizeHexColor(hex: string, fallback = '#0F172A'): string {
  const clean = (hex || '').trim()
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`
  }
  return fallback
}

function parseHex(hex: string): { r: number; g: number; b: number } {
  const safe = sanitizeHexColor(hex, '#0F172A').slice(1)
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  return `#${h(r)}${h(g)}${h(b)}`
}

function relativeLuminanceRgb(r: number, g: number, b: number): number {
  const norm = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * norm(r) + 0.7152 * norm(g) + 0.0722 * norm(b)
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex)
  return relativeLuminanceRgb(r, g, b)
}

export function extractPaletteFromImage(
  img: HTMLImageElement | HTMLCanvasElement,
): ExtractedPhotoPalette {
  const fallback: ExtractedPhotoPalette = {
    primary: '#1E3A5F',
    secondary: '#0F766E',
    accent: '#9A3412',
    lightBg: '#F8FAFC',
    darkBg: '#0B1120',
  }
  const w = 64
  const h = 64
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return fallback
  let data: Uint8ClampedArray
  try {
    ctx.drawImage(img, 0, 0, w, h)
    data = ctx.getImageData(0, 0, w, h).data
  } catch {
    return fallback
  }

  const buckets = new Map<string, { r: number; g: number; b: number; count: number; sat: number }>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 120) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const sat = max === 0 ? 0 : (max - min) / max
    const key = `${r >> 5},${g >> 5},${b >> 5}`
    const prev = buckets.get(key)
    if (prev) {
      prev.r += r
      prev.g += g
      prev.b += b
      prev.count++
      prev.sat += sat
    } else {
      buckets.set(key, { r, g, b, count: 1, sat })
    }
  }

  const ranked = Array.from(buckets.values())
    .map((b) => {
      const r = b.r / b.count
      const g = b.g / b.count
      const bl = b.b / b.count
      const avgSat = b.sat / b.count
      const lum = relativeLuminanceRgb(r, g, bl)
      const score = b.count * (0.4 + avgSat * 2.2) * (lum > 0.04 && lum < 0.92 ? 1.2 : 0.4)
      return { r, g, b: bl, score, avgSat }
    })
    .sort((a, b) => b.score - a.score)

  const pick1 = ranked[0] ?? { r: 24, g: 78, b: 140 }
  const pick2 =
    ranked.find((p) => Math.hypot(p.r - pick1.r, p.g - pick1.g, p.b - pick1.b) > 72) ??
    ranked[1] ?? { r: 190, g: 45, b: 110 }
  const pick3 =
    ranked.find(
      (p) =>
        Math.hypot(p.r - pick1.r, p.g - pick1.g, p.b - pick1.b) > 65 &&
        Math.hypot(p.r - pick2.r, p.g - pick2.g, p.b - pick2.b) > 65,
    ) ?? pick2

  const deepen = (p: { r: number; g: number; b: number }, maxLum = 0.2) => {
    let { r, g, b } = p
    let lum = relativeLuminanceRgb(r, g, b)
    let guard = 0
    while (lum > maxLum && guard++ < 10) {
      r *= 0.8
      g *= 0.8
      b *= 0.8
      lum = relativeLuminanceRgb(r, g, b)
    }
    return rgbToHex(r, g, b)
  }

  const primary = deepen(pick1, 0.16)
  const secondary = deepen(pick2, 0.24)
  const accent = deepen(pick3, 0.28)

  const lightBg = rgbToHex(
    Math.round(248 + (pick1.r - 128) * 0.04),
    Math.round(248 + (pick1.g - 128) * 0.04),
    Math.round(250 + (pick1.b - 128) * 0.04),
  )
  const darkBg = rgbToHex(
    Math.round(10 + pick1.r * 0.06),
    Math.round(12 + pick1.g * 0.06),
    Math.round(18 + pick1.b * 0.08),
  )

  return { primary, secondary, accent, lightBg, darkBg }
}

export function buildQrMatrix(text: string, errorLevel: QrErrorLevel): QrMatrixData {
  const raw = QRCode.create(text, { errorCorrectionLevel: errorLevel })
  const size = raw.modules.size
  const version = Math.max(1, Math.round((size - 17) / 4))
  const data = raw.modules.data
  return {
    size,
    version,
    isDark: (r: number, c: number) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return false
      return Boolean(data[r * size + c])
    },
  }
}

const QR_MAX_BYTES_BY_EC: Record<QrErrorLevel, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
}

function getPayloadByteLength(payload: string): number {
  if (!payload) return 0
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(payload).length
  }
  return payload.length
}

export function computeQrSafetyMetrics(
  payload: string,
  config: QrDesignConfig,
  hasPicture: boolean,
  subjectMask?: Float32Array | null,
): QrSafetyMetrics {
  const byteLength = getPayloadByteLength(payload)
  const maxBytes = QR_MAX_BYTES_BY_EC[config.errorLevel]
  let size = 25
  let version = 2
  let overflow = false
  try {
    const m = buildQrMatrix(payload, config.errorLevel)
    size = m.size
    version = m.version
  } catch {
    overflow = true
  }

  const ecMap: Record<QrErrorLevel, number> = { L: 7, M: 15, Q: 25, H: 30 }
  const ecMaxPct = ecMap[config.errorLevel]

  const effectiveMode: QrPictureMode = hasPicture ? config.pictureMode : 'none'
  const isArtworkMode =
    effectiveMode === 'halo' ||
    effectiveMode === 'halftone' ||
    effectiveMode === 'liquid-art' ||
    effectiveMode === 'cross-stitch' ||
    effectiveMode === 'blend'

  const bgHex =
    config.transparentBg || effectiveMode === 'halo' || effectiveMode === 'liquid-art'
      ? '#FFFFFF'
      : sanitizeHexColor(config.bgColor, '#FFFFFF')
  const bgLum = relativeLuminance(bgHex)
  const fgLum1 = relativeLuminance(sanitizeHexColor(config.fgColor, '#0F172A'))
  const fgLum2 =
    config.gradientType !== 'none'
      ? relativeLuminance(sanitizeHexColor(config.fgColor2, '#2563EB'))
      : fgLum1
  const eyeOuterLum = config.customEyeColors
    ? relativeLuminance(sanitizeHexColor(config.eyeOuterColor, '#0F172A'))
    : fgLum1
  const eyeInnerLum = config.customEyeColors
    ? relativeLuminance(sanitizeHexColor(config.eyeInnerColor, '#0F172A'))
    : fgLum1

  const calcRatio = (l1: number, l2: number) =>
    (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)

  const eyeContrast = Math.min(calcRatio(eyeOuterLum, bgLum), calcRatio(eyeInnerLum, bgLum))
  let contrastRatio = Math.min(calcRatio(fgLum1, bgLum), calcRatio(fgLum2, bgLum), eyeContrast)
  const isInverted = (fgLum1 + fgLum2) / 2 > bgLum + 0.14

  let occludedPct = 0
  const subjPct = computeSubjectCoveragePct(subjectMask)

  if (hasPicture && effectiveMode === 'logo') {
    const areaFrac =
      config.logoShape === 'circle'
        ? Math.PI * (config.logoSizeRatio / 2) ** 2
        : config.logoSizeRatio ** 2
    occludedPct = Math.round(clamp(areaFrac * 145, 0, 40))
  } else if (hasPicture && isArtworkMode) {
    if (effectiveMode === 'cross-stitch' || effectiveMode === 'blend') {
      // Data modules auto-clamp ink luminance against bg, so contrast is bounded by finder eyes
      contrastRatio = Math.min(eyeContrast, Math.max(calcRatio(fgLum1, bgLum), 5.2))
    }
    const subjCost =
      config.subjectProtectMode === 'clear' ? Math.round(subjPct * 1.1) : Math.round(subjPct * 0.35)
    const dotPenalty =
      effectiveMode === 'halo' || effectiveMode === 'halftone'
        ? Math.round((1 - config.pictureDotScale) * 8)
        : 3
    occludedPct = Math.min(45, subjCost + dotPenalty)
  }

  const contrastLevel: 'good' | 'warn' | 'low' =
    contrastRatio >= 4.5 ? 'good' : contrastRatio >= 2.8 ? 'warn' : 'low'

  const safetyHeadroomPct = Math.max(0, ecMaxPct - occludedPct)

  return {
    matrixSize: size,
    version,
    ecMaxPct,
    occludedPct,
    safetyHeadroomPct,
    contrastRatio: Number(contrastRatio.toFixed(1)),
    contrastLevel,
    isInverted,
    overflow,
    byteLength,
    maxBytes,
  }
}

function isInFinderPattern(r: number, c: number, size: number): boolean {
  const topLeft = r < 7 && c < 7
  const topRight = r < 7 && c >= size - 7
  const bottomLeft = r >= size - 7 && c < 7
  return topLeft || topRight || bottomLeft
}

function isInLogoCutout(
  r: number,
  c: number,
  size: number,
  config: QrDesignConfig,
  hasPicture: boolean,
): boolean {
  if (!hasPicture || config.pictureMode !== 'logo' || !config.logoCutout) return false
  const halfFrac = config.logoSizeRatio / 2 + 0.028
  const center = size / 2
  const dx = (c + 0.5 - center) / size
  const dy = (r + 0.5 - center) / size
  if (config.logoShape === 'circle') {
    return Math.hypot(dx, dy) <= halfFrac * 1.06
  }
  return Math.abs(dx) <= halfFrac && Math.abs(dy) <= halfFrac
}

export function composeStructuredPayload(
  tab: QrPayloadTab,
  fields: {
    url: string
    wechat: string
    text: string
    wifiSsid: string
    wifiPassword: string
    wifiEnc: 'WPA' | 'WEP' | 'nopass'
    wifiHidden: boolean
    vcardName: string
    vcardPhone: string
    vcardEmail: string
    vcardOrg: string
    vcardUrl: string
    emailTo: string
    emailSubject: string
    emailBody: string
    phoneNum: string
    smsBody: string
  },
): string {
  const escWifi = (s: string) => s.replace(/([\\;,:"])/g, '\\$1')
  const escVcard = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')

  switch (tab) {
    case 'url':
      return fields.url.trim()
    case 'wechat':
      return fields.wechat.trim()
    case 'text':
      return fields.text.trim()
    case 'wifi': {
      const ssid = fields.wifiSsid.trim()
      if (!ssid) return ''
      const passPart = fields.wifiEnc === 'nopass' ? '' : `P:${escWifi(fields.wifiPassword)};`
      const hiddenPart = fields.wifiHidden ? 'H:true;' : ''
      return `WIFI:T:${fields.wifiEnc};S:${escWifi(ssid)};${passPart}${hiddenPart};`
    }
    case 'vcard': {
      const name = fields.vcardName.trim()
      const phone = fields.vcardPhone.trim()
      const email = fields.vcardEmail.trim()
      const org = fields.vcardOrg.trim()
      const site = fields.vcardUrl.trim()
      if (!name && !phone && !email && !org && !site) return ''
      const lines = ['BEGIN:VCARD', 'VERSION:3.0']
      if (name) {
        const safeName = escVcard(name)
        lines.push(`FN:${safeName}`, `N:;${safeName};;;`)
      }
      if (org) lines.push(`ORG:${escVcard(org)}`)
      if (phone) lines.push(`TEL;TYPE=CELL:${escVcard(phone)}`)
      if (email) lines.push(`EMAIL:${escVcard(email)}`)
      if (site) lines.push(`URL:${escVcard(site)}`)
      lines.push('END:VCARD')
      return lines.join('\n')
    }
    case 'email': {
      const to = fields.emailTo.trim().replace(/[\s?#&]+/g, '')
      if (!to) return ''
      const params: string[] = []
      if (fields.emailSubject.trim()) {
        params.push(`subject=${encodeURIComponent(fields.emailSubject.trim())}`)
      }
      if (fields.emailBody.trim()) {
        params.push(`body=${encodeURIComponent(fields.emailBody.trim())}`)
      }
      return `mailto:${to}${params.length ? `?${params.join('&')}` : ''}`
    }
    case 'phone': {
      const rawNum = fields.phoneNum.trim()
      if (!rawNum) return ''
      const cleanNum = rawNum.replace(/[\s()-]+/g, '')
      if (!cleanNum) return ''
      if (fields.smsBody.trim()) {
        return `SMSTO:${cleanNum.replace(/:/g, '')}:${fields.smsBody.trim()}`
      }
      return `tel:${cleanNum}`
    }
  }
}

export function getFrameGeometry(qrSizePx: number, frame: QrFrameStyle): {
  canvasW: number
  canvasH: number
  qrX: number
  qrY: number
  qrBox: number
} {
  if (frame === 'none') {
    return { canvasW: qrSizePx, canvasH: qrSizePx, qrX: 0, qrY: 0, qrBox: qrSizePx }
  }
  const pad = Math.round(qrSizePx * 0.085)
  if (frame === 'banner' || frame === 'card') {
    const footerH = Math.round(qrSizePx * 0.17)
    return {
      canvasW: qrSizePx + pad * 2,
      canvasH: qrSizePx + pad * 2 + footerH,
      qrX: pad,
      qrY: pad,
      qrBox: qrSizePx,
    }
  }
  if (frame === 'ribbon') {
    const topH = Math.round(qrSizePx * 0.16)
    return {
      canvasW: qrSizePx + pad * 2,
      canvasH: qrSizePx + pad * 2 + topH,
      qrX: pad,
      qrY: pad + topH,
      qrBox: qrSizePx,
    }
  }
  if (frame === 'polaroid') {
    const sidePad = Math.round(qrSizePx * 0.075)
    const bottomH = Math.round(qrSizePx * 0.21)
    return {
      canvasW: qrSizePx + sidePad * 2,
      canvasH: qrSizePx + sidePad + bottomH,
      qrX: sidePad,
      qrY: sidePad,
      qrBox: qrSizePx,
    }
  }
  const vfPad = Math.round(qrSizePx * 0.11)
  const footerH = Math.round(qrSizePx * 0.14)
  return {
    canvasW: qrSizePx + vfPad * 2,
    canvasH: qrSizePx + vfPad * 2 + footerH,
    qrX: vfPad,
    qrY: vfPad,
    qrBox: qrSizePx,
  }
}

function createForegroundFill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  config: QrDesignConfig,
): string | CanvasGradient {
  const c1 = sanitizeHexColor(config.fgColor, '#0F172A')
  const c2 = sanitizeHexColor(config.fgColor2, '#2563EB')
  if (config.gradientType === 'none') return c1
  if (config.gradientType === 'radial') {
    const cx = x + size / 2
    const cy = y + size / 2
    const g = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.72)
    g.addColorStop(0, c1)
    g.addColorStop(1, c2)
    return g
  }
  const rad = (config.gradientAngle * Math.PI) / 180
  const cx = x + size / 2
  const cy = y + size / 2
  const r = size * 0.65
  const g = ctx.createLinearGradient(
    cx - Math.cos(rad) * r,
    cy - Math.sin(rad) * r,
    cx + Math.cos(rad) * r,
    cy + Math.sin(rad) * r,
  )
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  return g
}

function traceHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const cx = x + s / 2
  const topY = y + s * 0.28
  ctx.beginPath()
  ctx.moveTo(cx, y + s * 0.92)
  ctx.bezierCurveTo(x - s * 0.05, y + s * 0.56, x + s * 0.02, y + s * 0.08, cx, topY)
  ctx.bezierCurveTo(x + s * 0.98, y + s * 0.08, x + s * 1.05, y + s * 0.56, cx, y + s * 0.92)
  ctx.closePath()
}

function traceSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const cx = x + s / 2
  const cy = y + s / 2
  const r = s * 0.5
  const k = s * 0.14
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx + k, cy - k, cx + r, cy)
  ctx.quadraticCurveTo(cx + k, cy + k, cx, cy + r)
  ctx.quadraticCurveTo(cx - k, cy + k, cx - r, cy)
  ctx.quadraticCurveTo(cx - k, cy - k, cx, cy - r)
  ctx.closePath()
}

function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | [number, number, number, number],
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radii)
    return
  }
  const maxR = Math.max(0, Math.min(w, h) / 2)
  const [tl, tr, br, bl] = Array.isArray(radii)
    ? [
        clamp(radii[0], 0, maxR),
        clamp(radii[1], 0, maxR),
        clamp(radii[2], 0, maxR),
        clamp(radii[3], 0, maxR),
      ]
    : [clamp(radii, 0, maxR), clamp(radii, 0, maxR), clamp(radii, 0, maxR), clamp(radii, 0, maxR)]
  ctx.moveTo(x + tl, y)
  ctx.lineTo(x + w - tr, y)
  if (tr > 0) ctx.arcTo(x + w, y, x + w, y + tr, tr)
  ctx.lineTo(x + w, y + h - br)
  if (br > 0) ctx.arcTo(x + w, y + h, x + w - br, y + h, br)
  ctx.lineTo(x + bl, y + h)
  if (bl > 0) ctx.arcTo(x, y + h, x, y + h - bl, bl)
  ctx.lineTo(x, y + tl)
  if (tl > 0) ctx.arcTo(x, y, x + tl, y, tl)
  ctx.closePath()
}

function drawFramedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1,
  panX = 0,
  panY = 0,
): void {
  const iw =
    img instanceof HTMLImageElement ? img.naturalWidth || img.width || 512 : img.width || 512
  const ih =
    img instanceof HTMLImageElement ? img.naturalHeight || img.height || 512 : img.height || 512
  if (iw <= 0 || ih <= 0) return

  const z = clamp(zoom, 1, 3)
  const baseScale = Math.max(w / iw, h / ih) * z
  const sw = w / baseScale
  const sh = h / baseScale
  const maxOffsetX = Math.max(0, (iw - sw) / 2)
  const maxOffsetY = Math.max(0, (ih - sh) / 2)
  const sx = (iw - sw) / 2 - clamp(panX, -1, 1) * maxOffsetX
  const sy = (ih - sh) / 2 - clamp(panY, -1, 1) * maxOffsetY
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

/**
 * Renders the center logo cropped with current zoom & pan onto a transparent PNG Data URL
 * so SVG exports preserve alpha transparency and exact crop alignment.
 */
export function buildFramedLogoDataUrl(
  img: HTMLImageElement | HTMLCanvasElement,
  zoom = 1,
  panX = 0,
  panY = 0,
  sizePx = 512,
): string | null {
  const c = document.createElement('canvas')
  c.width = sizePx
  c.height = sizePx
  const ctx = c.getContext('2d')
  if (!ctx) return null
  try {
    drawFramedImage(ctx, img, 0, 0, sizePx, sizePx, zoom, panX, panY)
    return c.toDataURL('image/png')
  } catch {
    return null
  }
}

function adjustImageDataColor(
  imgData: ImageData,
  brightness: number,
  saturation: number,
): void {
  const b = clamp(brightness, 0.5, 1.6)
  const s = clamp(saturation, 0.2, 2.0)
  if (Math.abs(b - 1) < 0.01 && Math.abs(s - 1) < 0.01) return
  const d = imgData.data
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * b
    let g = d[i + 1] * b
    let bl = d[i + 2] * b
    const gray = 0.299 * r + 0.587 * g + 0.114 * bl
    r = gray + (r - gray) * s
    g = gray + (g - gray) * s
    bl = gray + (bl - gray) * s
    d[i] = clamp(Math.round(r), 0, 255)
    d[i + 1] = clamp(Math.round(g), 0, 255)
    d[i + 2] = clamp(Math.round(bl), 0, 255)
  }
}

function getEyeCornerRatio(style: QrEyeStyle): number {
  switch (style) {
    case 'square':
      return 0
    case 'rounded':
      return 0.22
    case 'extra-rounded':
      return 0.34
    case 'dot':
      return 0.5
    case 'leaf':
      return 0.4
    case 'shield':
      return 0.34
  }
}

function traceSimilarEyeShape(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sz: number,
  style: QrEyeStyle,
): void {
  // Using the EXACT same relative corner-radius ratio k across 7:5:3 concentric rings guarantees
  // exact 1:1:3:1:1 finder proportions along horizontal, vertical, AND both 45-degree diagonals!
  ctx.beginPath()
  if (style === 'square') {
    ctx.rect(sx, sy, sz, sz)
  } else if (style === 'dot') {
    ctx.arc(sx + sz / 2, sy + sz / 2, sz / 2, 0, Math.PI * 2)
  } else if (style === 'rounded') {
    traceRoundRect(ctx, sx, sy, sz, sz, sz * 0.22)
  } else if (style === 'extra-rounded') {
    traceRoundRect(ctx, sx, sy, sz, sz, sz * 0.34)
  } else if (style === 'leaf') {
    const r = sz * 0.4
    const s = sz * 0.08
    traceRoundRect(ctx, sx, sy, sz, sz, [r, s, r, s])
  } else {
    // shield
    const r = sz * 0.34
    const s = sz * 0.08
    traceRoundRect(ctx, sx, sy, sz, sz, [s, r, r, r])
  }
}

function drawFinderEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  style: QrEyeStyle,
  outerFill: string | CanvasGradient,
  innerFill: string | CanvasGradient,
  bgColor: string,
  transparentBg: boolean,
  backPlate: boolean,
): void {
  const outerSize = cell * 7
  const midOffset = cell
  const midSize = cell * 5
  const innerOffset = cell * 2
  const innerSize = cell * 3

  if (backPlate) {
    ctx.save()
    ctx.fillStyle = transparentBg ? '#FFFFFF' : bgColor
    const pad = cell * 1.05
    traceSimilarEyeShape(ctx, x - pad, y - pad, outerSize + pad * 2, style)
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  ctx.fillStyle = outerFill
  if (style === 'dot') {
    ctx.beginPath()
    ctx.arc(x + outerSize / 2, y + outerSize / 2, outerSize / 2, 0, Math.PI * 2)
    ctx.moveTo(x + outerSize / 2 + midSize / 2, y + outerSize / 2)
    ctx.arc(x + outerSize / 2, y + outerSize / 2, midSize / 2, 0, Math.PI * 2, true)
    ctx.fill()
  } else {
    traceSimilarEyeShape(ctx, x, y, outerSize, style)
    ctx.fill()
    if (transparentBg && !backPlate) {
      ctx.globalCompositeOperation = 'destination-out'
      traceSimilarEyeShape(ctx, x + midOffset, y + midOffset, midSize, style)
      ctx.fill()
    } else {
      ctx.fillStyle = backPlate && transparentBg ? '#FFFFFF' : bgColor
      traceSimilarEyeShape(ctx, x + midOffset, y + midOffset, midSize, style)
      ctx.fill()
    }
  }
  ctx.restore()

  ctx.save()
  ctx.fillStyle = innerFill
  traceSimilarEyeShape(ctx, x + innerOffset, y + innerOffset, innerSize, style)
  ctx.fill()
  ctx.restore()
}

function drawLiquidConcaveBridge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  r: number,
  c: number,
  matrix: QrMatrixData,
): void {
  const rad = cell * 0.36
  const top = matrix.isDark(r - 1, c) && !isInFinderPattern(r - 1, c, matrix.size)
  const right = matrix.isDark(r, c + 1) && !isInFinderPattern(r, c + 1, matrix.size)
  const bottom = matrix.isDark(r + 1, c) && !isInFinderPattern(r + 1, c, matrix.size)
  const left = matrix.isDark(r, c - 1) && !isInFinderPattern(r, c - 1, matrix.size)

  const fillCorner = (cx: number, cy: number, dx: number, dy: number) => {
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + dx * rad, cy)
    ctx.quadraticCurveTo(cx, cy, cx, cy + dy * rad)
    ctx.closePath()
    ctx.fill()
  }

  if (top && left && matrix.isDark(r - 1, c - 1)) fillCorner(x, y, 1, 1)
  if (top && right && matrix.isDark(r - 1, c + 1)) fillCorner(x + cell, y, -1, 1)
  if (bottom && left && matrix.isDark(r + 1, c - 1)) fillCorner(x, y + cell, 1, -1)
  if (bottom && right && matrix.isDark(r + 1, c + 1)) fillCorner(x + cell, y + cell, -1, -1)
}

function drawDataModule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  r: number,
  c: number,
  matrix: QrMatrixData,
  style: QrDotStyle,
): void {
  const gap = cell * 0.04
  switch (style) {
    case 'square':
      ctx.fillRect(x, y, cell + 0.35, cell + 0.35)
      break
    case 'rounded': {
      const pad = cell * 0.07
      const s = cell - pad * 2
      ctx.beginPath()
      traceRoundRect(ctx, x + pad, y + pad, s, s, s * 0.34)
      ctx.fill()
      break
    }
    case 'dots': {
      ctx.beginPath()
      ctx.arc(x + cell / 2, y + cell / 2, cell * 0.44, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'diamond': {
      const cx = x + cell / 2
      const cy = y + cell / 2
      const rad = cell * 0.49
      ctx.beginPath()
      ctx.moveTo(cx, cy - rad)
      ctx.lineTo(cx + rad, cy)
      ctx.lineTo(cx, cy + rad)
      ctx.lineTo(cx - rad, cy)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'hearts': {
      traceHeart(ctx, x + gap, y + gap, cell - gap * 2)
      ctx.fill()
      break
    }
    case 'sparkle': {
      traceSparkle(ctx, x + gap * 0.4, y + gap * 0.4, cell - gap * 0.8)
      ctx.fill()
      break
    }
    case 'classy': {
      const top = matrix.isDark(r - 1, c)
      const right = matrix.isDark(r, c + 1)
      const bottom = matrix.isDark(r + 1, c)
      const left = matrix.isDark(r, c - 1)
      const rad = cell * 0.46
      const tl = !top && !left ? rad : 0
      const br = !bottom && !right ? rad : 0
      ctx.beginPath()
      traceRoundRect(ctx, x, y, cell + 0.35, cell + 0.35, [tl, 0, br, 0])
      ctx.fill()
      break
    }
    case 'classy-rounded':
    case 'extra-rounded': {
      const top = matrix.isDark(r - 1, c)
      const right = matrix.isDark(r, c + 1)
      const bottom = matrix.isDark(r + 1, c)
      const left = matrix.isDark(r, c - 1)
      const rad = style === 'extra-rounded' ? cell * 0.48 : cell * 0.36
      const tl = !top && !left ? rad : 0
      const tr = !top && !right ? rad : 0
      const br = !bottom && !right ? rad : 0
      const bl = !bottom && !left ? rad : 0
      ctx.beginPath()
      traceRoundRect(ctx, x, y, cell + 0.38, cell + 0.38, [tl, tr, br, bl])
      ctx.fill()
      break
    }
    case 'circuit': {
      const cx = x + cell / 2
      const cy = y + cell / 2
      const right = matrix.isDark(r, c + 1) && !isInFinderPattern(r, c + 1, matrix.size)
      const bottom = matrix.isDark(r + 1, c) && !isInFinderPattern(r + 1, c, matrix.size)
      const left = matrix.isDark(r, c - 1) && !isInFinderPattern(r, c - 1, matrix.size)
      const top = matrix.isDark(r - 1, c) && !isInFinderPattern(r - 1, c, matrix.size)
      const traceW = cell * 0.42
      if (right) ctx.fillRect(cx, cy - traceW / 2, cell, traceW)
      if (bottom) ctx.fillRect(cx - traceW / 2, cy, traceW, cell)
      const deg = (right ? 1 : 0) + (bottom ? 1 : 0) + (left ? 1 : 0) + (top ? 1 : 0)
      ctx.beginPath()
      ctx.arc(cx, cy, deg <= 1 ? cell * 0.41 : cell * 0.34, 0, Math.PI * 2)
      ctx.fill()
      break
    }
  }
}

function drawAlignmentPattern(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  cell: number,
  style: QrEyeStyle,
  fgFill: string | CanvasGradient,
  bgHex: string,
): void {
  const k = getEyeCornerRatio(style)
  const outer = cell * 5
  const mid = cell * 3
  const inner = cell

  ctx.save()
  // Exact 5:3:1 geometric similarity keeps 1:1:1 alignment ratios intact at every scan angle!
  ctx.fillStyle = fgFill
  ctx.beginPath()
  traceRoundRect(ctx, centerX - outer / 2, centerY - outer / 2, outer, outer, outer * k)
  ctx.fill()

  ctx.fillStyle = bgHex
  ctx.beginPath()
  traceRoundRect(ctx, centerX - mid / 2, centerY - mid / 2, mid, mid, mid * k)
  ctx.fill()

  ctx.fillStyle = fgFill
  ctx.beginPath()
  traceRoundRect(ctx, centerX - inner / 2, centerY - inner / 2, inner, inner, inner * k)
  ctx.fill()
  ctx.restore()
}

function drawCrossStitchModule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  isDark: boolean,
  pr: number,
  pg: number,
  pb: number,
  bgHex: string,
  subjectAlpha = 1,
): void {
  const pad = cell * 0.14
  const lw = Math.max(2, cell * 0.28)
  ctx.save()
  ctx.globalAlpha = subjectAlpha
  ctx.lineCap = 'round'

  if (isDark) {
    const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb
    const factor = lum > 80 ? 64 / Math.max(1, lum) : 0.78
    const dr = Math.round(pr * factor)
    const dg = Math.round(pg * factor)
    const db = Math.round(pb * factor)
    ctx.strokeStyle = `rgb(${dr},${dg},${db})`
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x + pad, y + pad)
    ctx.lineTo(x + cell - pad, y + cell - pad)
    ctx.moveTo(x + cell - pad, y + pad)
    ctx.lineTo(x + pad, y + cell - pad)
    ctx.stroke()

    // Crisp center knot so center-pixel sampling always reads dark
    ctx.fillStyle = `rgb(${dr},${dg},${db})`
    ctx.beginPath()
    ctx.arc(x + cell / 2, y + cell / 2, cell * 0.22, 0, Math.PI * 2)
    ctx.fill()
  } else {
    const lr = Math.round(pr + (255 - pr) * 0.76)
    const lg = Math.round(pg + (255 - pg) * 0.76)
    const lb = Math.round(pb + (255 - pb) * 0.76)
    ctx.strokeStyle = `rgb(${lr},${lg},${lb})`
    ctx.lineWidth = lw * 0.68
    ctx.beginPath()
    ctx.moveTo(x + pad * 1.2, y + pad * 1.2)
    ctx.lineTo(x + cell - pad * 1.2, y + cell - pad * 1.2)
    ctx.moveTo(x + cell - pad * 1.2, y + pad * 1.2)
    ctx.lineTo(x + pad * 1.2, y + cell - pad * 1.2)
    ctx.stroke()

    ctx.fillStyle = bgHex
    ctx.globalAlpha = subjectAlpha * 0.94
    ctx.beginPath()
    ctx.arc(x + cell / 2, y + cell / 2, cell * 0.24, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

interface RenderQrExtras {
  showXRay?: boolean
  subjectMask?: Float32Array | null
  showSubjectBrushOverlay?: boolean
}

/**
 * Renders the full Qurio + CodexQR grade artistic QR code onto `targetCanvas`.
 */
export function renderStyledQrToCanvas(
  payload: string,
  config: QrDesignConfig,
  pictureEl: HTMLImageElement | HTMLCanvasElement | null,
  targetCanvas: HTMLCanvasElement,
  qrResolutionPx = 900,
  extras: RenderQrExtras = {},
): QrMatrixData {
  const { showXRay = false, subjectMask = null, showSubjectBrushOverlay = false } = extras
  const geo = getFrameGeometry(qrResolutionPx, config.frameStyle)

  if (targetCanvas.width !== geo.canvasW) targetCanvas.width = geo.canvasW
  if (targetCanvas.height !== geo.canvasH) targetCanvas.height = geo.canvasH

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.clearRect(0, 0, geo.canvasW, geo.canvasH)

  const matrix = buildQrMatrix(payload, config.errorLevel)

  const hasPicture = Boolean(pictureEl)
  const effectivePictureMode: QrPictureMode = hasPicture ? config.pictureMode : 'none'

  drawFrameBackdrop(ctx, geo, config)

  const { qrX, qrY, qrBox } = geo
  const totalMods = matrix.size + config.margin * 2
  const cell = qrBox / totalMods
  const modOriginX = qrX + config.margin * cell
  const modOriginY = qrY + config.margin * cell
  const innerQrPx = matrix.size * cell

  const safeBg = sanitizeHexColor(config.bgColor, '#FFFFFF')
  const safeFg = sanitizeHexColor(config.fgColor, '#0F172A')

  const isFullArtworkMode =
    effectivePictureMode === 'halo' ||
    effectivePictureMode === 'halftone' ||
    effectivePictureMode === 'liquid-art' ||
    effectivePictureMode === 'cross-stitch' ||
    effectivePictureMode === 'blend'

  ctx.save()
  if (config.frameStyle !== 'none') {
    ctx.beginPath()
    traceRoundRect(ctx, qrX, qrY, qrBox, qrBox, Math.round(qrBox * 0.045))
    ctx.clip()
  }

  if (!config.transparentBg || isFullArtworkMode) {
    ctx.fillStyle = config.transparentBg ? '#FFFFFF' : safeBg
    ctx.fillRect(qrX, qrY, qrBox, qrBox)
  }

  // Prepare tuned artwork buffer & per-module sampled pixels
  let sampledPicData: Uint8ClampedArray | null = null
  let tunedPicCanvas: HTMLCanvasElement | null = null
  const sampleGridSize = matrix.size
  const picX = config.margin === 0 ? qrX : Math.max(qrX, modOriginX - cell * 0.5)
  const picY = config.margin === 0 ? qrY : Math.max(qrY, modOriginY - cell * 0.5)
  const picSize = config.margin === 0 ? qrBox : Math.min(qrBox - (picX - qrX), innerQrPx + cell)
  const picRadius = config.margin === 0 ? 0 : cell * 0.9

  if (pictureEl && isFullArtworkMode) {
    // Cap tuned artwork buffer at 1024px to prevent iOS Safari OOM & main-thread freezes on 4096px export
    const picPx = clamp(Math.round(innerQrPx + cell), 64, 1024)
    tunedPicCanvas = document.createElement('canvas')
    tunedPicCanvas.width = picPx
    tunedPicCanvas.height = picPx
    const pCtx = tunedPicCanvas.getContext('2d', { willReadFrequently: true })
    if (pCtx) {
      drawFramedImage(
        pCtx,
        pictureEl,
        0,
        0,
        picPx,
        picPx,
        config.pictureZoom,
        config.picturePanX,
        config.picturePanY,
      )
      if (
        Math.abs(config.pictureBrightness - 1) > 0.01 ||
        Math.abs(config.pictureSaturation - 1) > 0.01
      ) {
        try {
          const id = pCtx.getImageData(0, 0, picPx, picPx)
          adjustImageDataColor(id, config.pictureBrightness, config.pictureSaturation)
          pCtx.putImageData(id, 0, 0)
        } catch {
          // ignore tainted canvas pixel adjustment
        }
      }

      const tiny = document.createElement('canvas')
      tiny.width = sampleGridSize
      tiny.height = sampleGridSize
      const tCtx = tiny.getContext('2d', { willReadFrequently: true })
      if (tCtx) {
        try {
          tCtx.drawImage(tunedPicCanvas, 0, 0, sampleGridSize, sampleGridSize)
          sampledPicData = tCtx.getImageData(0, 0, sampleGridSize, sampleGridSize).data
        } catch {
          sampledPicData = null
        }
      }

      if (
        effectivePictureMode === 'halo' ||
        effectivePictureMode === 'halftone' ||
        effectivePictureMode === 'liquid-art'
      ) {
        ctx.save()
        ctx.beginPath()
        traceRoundRect(ctx, picX, picY, picSize, picSize, picRadius)
        ctx.clip()
        ctx.globalAlpha = clamp(config.pictureOpacity, 0.35, 1)
        ctx.drawImage(tunedPicCanvas, picX, picY, picSize, picSize)
        ctx.restore()
      } else if (effectivePictureMode === 'cross-stitch') {
        ctx.save()
        ctx.beginPath()
        traceRoundRect(ctx, picX, picY, picSize, picSize, picRadius)
        ctx.clip()
        ctx.globalAlpha = clamp(config.pictureOpacity * 0.2, 0.06, 0.28)
        ctx.drawImage(tunedPicCanvas, picX, picY, picSize, picSize)
        ctx.restore()
      } else if (effectivePictureMode === 'blend') {
        ctx.save()
        ctx.beginPath()
        traceRoundRect(ctx, picX, picY, picSize, picSize, picRadius)
        ctx.clip()
        ctx.globalAlpha = clamp(config.pictureOpacity * 0.24, 0.06, 0.32)
        ctx.drawImage(tunedPicCanvas, picX, picY, picSize, picSize)
        ctx.restore()
      }
    }
  }

  const fgFill = createForegroundFill(ctx, modOriginX, modOriginY, innerQrPx, config)
  const bgHex = config.transparentBg ? '#FFFFFF' : safeBg
  const bgRgb = parseHex(bgHex)
  const fgRgb = parseHex(safeFg)
  const alignCenters = getAlignmentCenters(matrix.version, matrix.size)

  const isProtectedStructural = (r: number, c: number) =>
    isInFinderPattern(r, c, matrix.size) ||
    isInFinderSeparator(r, c, matrix.size) ||
    isInAlignmentPattern(r, c, alignCenters)

  // =========================================================================
  // ART MODE 1: QURIO SIGNATURE HALO (Concentric luminous/dark halo dots!)
  // =========================================================================
  if (effectivePictureMode === 'halo' && sampledPicData) {
    const baseRatio = clamp(config.pictureDotScale, 0.34, 0.68)
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (isProtectedStructural(r, c)) continue
        const subj = sampleSubjectMask(subjectMask, r, c, matrix.size, alignCenters)
        if (subj > 0.52 && config.subjectProtectMode === 'clear') continue

        const dark = matrix.isDark(r, c)
        const isTiming = r === 6 || c === 6
        const mx = modOriginX + c * cell
        const my = modOriginY + r * cell
        const cx = mx + cell / 2
        const cy = my + cell / 2

        const idx = (r * sampleGridSize + c) * 4
        const pr = sampledPicData[idx]
        const pg = sampledPicData[idx + 1]
        const pb = sampledPicData[idx + 2]
        const lum = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255

        const subjScale = subj > 0.15 ? 1 - subj * 0.42 : 1
        const agrees = dark ? 1 - lum : lum
        const radius = isTiming
          ? cell * 0.36
          : cell * clamp(baseRatio * (0.62 - agrees * 0.1) * subjScale, 0.18, 0.4)

        ctx.save()
        if (subj > 0.15) ctx.globalAlpha = Math.max(0.45, 1 - subj * 0.48)

        if (dark) {
          ctx.beginPath()
          ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(255, 255, 255, 0.56)'
          ctx.fill()

          if (config.pictureHarmonize && !isTiming) {
            const dr = Math.round(fgRgb.r * 0.55 + pr * 0.14)
            const dg = Math.round(fgRgb.g * 0.55 + pg * 0.14)
            const db = Math.round(fgRgb.b * 0.55 + pb * 0.14)
            ctx.fillStyle = `rgb(${dr},${dg},${db})`
          } else {
            ctx.fillStyle = fgFill
          }
          ctx.beginPath()
          ctx.arc(cx, cy, radius, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.arc(cx, cy, radius * 1.2, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(15, 23, 42, 0.2)'
          ctx.fill()

          ctx.beginPath()
          ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)'
          ctx.fill()
        }
        ctx.restore()
      }
    }
  }
  // =========================================================================
  // ART MODE 2: ADAPTIVE HALFTONE PHOTO QR
  // =========================================================================
  else if (effectivePictureMode === 'halftone' && sampledPicData) {
    const baseRatio = clamp(config.pictureDotScale, 0.34, 0.68)
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (isProtectedStructural(r, c)) continue
        const subj = sampleSubjectMask(subjectMask, r, c, matrix.size, alignCenters)
        if (subj > 0.52 && config.subjectProtectMode === 'clear') continue

        const dark = matrix.isDark(r, c)
        const isTiming = r === 6 || c === 6
        const mx = modOriginX + c * cell
        const my = modOriginY + r * cell

        const idx = (r * sampleGridSize + c) * 4
        const pr = sampledPicData[idx]
        const pg = sampledPicData[idx + 1]
        const pb = sampledPicData[idx + 2]
        const lum = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255

        const subjScale = subj > 0.15 ? 1 - subj * 0.42 : 1
        const agrees = dark ? 1 - lum : lum
        const adaptiveRatio = isTiming
          ? 0.7
          : clamp(baseRatio * (1.16 - agrees * 0.24) * subjScale, 0.34, 0.74)
        const dotSize = cell * adaptiveRatio
        const offset = (cell - dotSize) / 2

        ctx.save()
        if (subj > 0.15) ctx.globalAlpha = Math.max(0.45, 1 - subj * 0.48)
        if (dark) {
          if (config.pictureHarmonize && !isTiming) {
            const dr = Math.round(fgRgb.r * 0.55 + pr * 0.18)
            const dg = Math.round(fgRgb.g * 0.55 + pg * 0.18)
            const db = Math.round(fgRgb.b * 0.55 + pb * 0.18)
            ctx.fillStyle = `rgb(${dr},${dg},${db})`
          } else {
            ctx.fillStyle = fgFill
          }
          if (config.dotStyle === 'dots' || config.dotStyle === 'circuit') {
            ctx.beginPath()
            ctx.arc(mx + cell / 2, my + cell / 2, dotSize * 0.54, 0, Math.PI * 2)
            ctx.fill()
          } else if (config.dotStyle === 'hearts') {
            traceHeart(ctx, mx + offset * 0.65, my + offset * 0.65, dotSize * 1.18)
            ctx.fill()
          } else if (config.dotStyle === 'sparkle') {
            traceSparkle(ctx, mx + offset * 0.6, my + offset * 0.6, dotSize * 1.24)
            ctx.fill()
          } else if (config.dotStyle === 'diamond') {
            const cx = mx + cell / 2
            const cy = my + cell / 2
            const rad = dotSize * 0.58
            ctx.beginPath()
            ctx.moveTo(cx, cy - rad)
            ctx.lineTo(cx + rad, cy)
            ctx.lineTo(cx, cy + rad)
            ctx.lineTo(cx - rad, cy)
            ctx.closePath()
            ctx.fill()
          } else {
            ctx.beginPath()
            traceRoundRect(ctx, mx + offset, my + offset, dotSize, dotSize, dotSize * 0.3)
            ctx.fill()
          }
        } else {
          if (config.pictureHarmonize && !isTiming) {
            const lr = Math.round(bgRgb.r * 0.8 + (pr + (255 - pr) * 0.72) * 0.2)
            const lg = Math.round(bgRgb.g * 0.8 + (pg + (255 - pg) * 0.72) * 0.2)
            const lb = Math.round(bgRgb.b * 0.8 + (pb + (255 - pb) * 0.72) * 0.2)
            ctx.fillStyle = `rgb(${lr},${lg},${lb})`
          } else {
            ctx.fillStyle = bgHex
          }
          ctx.globalAlpha *= 0.95
          if (config.dotStyle === 'dots' || config.dotStyle === 'circuit') {
            ctx.beginPath()
            ctx.arc(mx + cell / 2, my + cell / 2, dotSize * 0.52, 0, Math.PI * 2)
            ctx.fill()
          } else {
            ctx.beginPath()
            traceRoundRect(ctx, mx + offset, my + offset, dotSize, dotSize, dotSize * 0.34)
            ctx.fill()
          }
        }
        ctx.restore()
      }
    }
  }
  // =========================================================================
  // ART MODE 3: QURIO LIQUID ART (Organic liquid ink blobs over oil painting!)
  // =========================================================================
  else if (effectivePictureMode === 'liquid-art' && sampledPicData) {
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (isProtectedStructural(r, c)) continue
        const subj = sampleSubjectMask(subjectMask, r, c, matrix.size, alignCenters)
        if (subj > 0.52 && config.subjectProtectMode === 'clear') continue

        const mx = modOriginX + c * cell
        const my = modOriginY + r * cell
        const dark = matrix.isDark(r, c)
        const isTiming = r === 6 || c === 6

        ctx.save()
        const subjFade = subj > 0.15 ? Math.max(0.32, 1 - subj * 0.62) : 1
        if (dark) {
          ctx.fillStyle = fgFill
          ctx.globalAlpha = 0.92 * subjFade
          drawDataModule(ctx, mx, my, cell, r, c, matrix, 'extra-rounded')
        } else {
          // Crisp luminous breathing core on light modules so dark oil paint never flips bit polarity!
          const idx = (r * sampleGridSize + c) * 4
          const lum =
            (0.299 * sampledPicData[idx] +
              0.587 * sampledPicData[idx + 1] +
              0.114 * sampledPicData[idx + 2]) /
            255
          const dotR = isTiming ? cell * 0.38 : lum < 0.72 ? cell * 0.3 : cell * 0.22
          ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
          ctx.globalAlpha = (isTiming ? 0.96 : lum < 0.72 ? 0.94 : 0.72) * subjFade
          ctx.beginPath()
          ctx.arc(mx + cell / 2, my + cell / 2, dotR * (subj > 0.15 ? 0.75 : 1), 0, Math.PI * 2)
          ctx.fill()

          ctx.fillStyle = fgFill
          ctx.globalAlpha = 0.86 * subjFade
          drawLiquidConcaveBridge(ctx, mx, my, cell, r, c, matrix)
        }
        ctx.restore()
      }
    }
  }
  // =========================================================================
  // ART MODE 4: CROSS-STITCH EMBROIDERY
  // =========================================================================
  else if (effectivePictureMode === 'cross-stitch' && sampledPicData) {
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (isProtectedStructural(r, c)) continue
        const subj = sampleSubjectMask(subjectMask, r, c, matrix.size, alignCenters)
        if (subj > 0.52 && config.subjectProtectMode === 'clear') {
          if (tunedPicCanvas) {
            ctx.save()
            ctx.beginPath()
            ctx.rect(modOriginX + c * cell, modOriginY + r * cell, cell + 0.5, cell + 0.5)
            ctx.clip()
            ctx.drawImage(tunedPicCanvas, picX, picY, picSize, picSize)
            ctx.restore()
          }
          continue
        }
        const idx = (r * sampleGridSize + c) * 4
        drawCrossStitchModule(
          ctx,
          modOriginX + c * cell,
          modOriginY + r * cell,
          cell,
          matrix.isDark(r, c),
          sampledPicData[idx],
          sampledPicData[idx + 1],
          sampledPicData[idx + 2],
          bgHex,
          subj > 0.15 ? Math.max(0.45, 1 - subj * 0.48) : 1,
        )
      }
    }
  }
  // =========================================================================
  // STANDARD / VECTOR / GRADIENT / BLEND / LOGO MODES
  // =========================================================================
  else {
    ctx.save()
    ctx.fillStyle = fgFill
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (isInFinderPattern(r, c, matrix.size)) continue
        if (effectivePictureMode === 'blend' && isProtectedStructural(r, c)) continue
        if (isInLogoCutout(r, c, matrix.size, config, hasPicture)) continue

        const subj = sampleSubjectMask(subjectMask, r, c, matrix.size, alignCenters)
        if (effectivePictureMode === 'blend' && subj > 0.52 && config.subjectProtectMode === 'clear') {
          if (tunedPicCanvas) {
            ctx.save()
            ctx.beginPath()
            ctx.rect(modOriginX + c * cell, modOriginY + r * cell, cell + 0.5, cell + 0.5)
            ctx.clip()
            ctx.drawImage(tunedPicCanvas, picX, picY, picSize, picSize)
            ctx.restore()
          }
          continue
        }

        const mx = modOriginX + c * cell
        const my = modOriginY + r * cell

        if (!matrix.isDark(r, c)) {
          if (config.dotStyle === 'extra-rounded' && effectivePictureMode !== 'blend') {
            drawLiquidConcaveBridge(ctx, mx, my, cell, r, c, matrix)
          }
          continue
        }

        ctx.save()
        if (effectivePictureMode === 'blend' && subj > 0.15) {
          ctx.globalAlpha = Math.max(0.42, 1 - subj * 0.52)
        }
        if (effectivePictureMode === 'blend' && sampledPicData) {
          const idx = (r * sampleGridSize + c) * 4
          const pr = sampledPicData[idx]
          const pg = sampledPicData[idx + 1]
          const pb = sampledPicData[idx + 2]
          const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb
          const bgLum = relativeLuminance(config.transparentBg ? '#FFFFFF' : safeBg) * 255
          let nr = pr
          let ng = pg
          let nb = pb
          if (bgLum > 128 && lum > 132) {
            const factor = 116 / Math.max(1, lum)
            nr = Math.round(pr * factor)
            ng = Math.round(pg * factor)
            nb = Math.round(pb * factor)
          } else if (bgLum <= 128 && lum < 142) {
            const boost = 172 / Math.max(38, lum)
            nr = Math.min(255, Math.round(pr * boost + 34))
            ng = Math.min(255, Math.round(pg * boost + 34))
            nb = Math.min(255, Math.round(pb * boost + 34))
          }
          ctx.fillStyle = `rgb(${nr},${ng},${nb})`
        }

        drawDataModule(ctx, mx, my, cell, r, c, matrix, config.dotStyle)
        ctx.restore()
      }
    }
    ctx.restore()
  }

  // 3 Finder Eyes (with crisp 1-module separator halo in artwork modes!)
  const eyeOuterFill = config.customEyeColors ? sanitizeHexColor(config.eyeOuterColor, safeFg) : fgFill
  const eyeInnerFill = config.customEyeColors ? sanitizeHexColor(config.eyeInnerColor, safeFg) : fgFill
  const needsEyePlate = isFullArtworkMode

  const eyeOrigins: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ]
  for (const [er, ec] of eyeOrigins) {
    drawFinderEye(
      ctx,
      modOriginX + ec * cell,
      modOriginY + er * cell,
      cell,
      config.eyeStyle,
      eyeOuterFill,
      eyeInnerFill,
      safeBg,
      config.transparentBg,
      needsEyePlate,
    )
  }

  // Crisp 5x5 Alignment Anchors in artwork modes (guarantees instant perspective lock!)
  if (isFullArtworkMode) {
    for (const [ar, ac] of alignCenters) {
      drawAlignmentPattern(
        ctx,
        modOriginX + (ac + 0.5) * cell,
        modOriginY + (ar + 0.5) * cell,
        cell,
        config.eyeStyle,
        eyeOuterFill,
        bgHex,
      )
    }
  }

  // Center Logo / Picture Badge
  if (pictureEl && effectivePictureMode === 'logo') {
    const logoDim = innerQrPx * clamp(config.logoSizeRatio, 0.12, 0.31)
    const padPx = (config.logoPadding / 1000) * qrBox
    const plateDim = logoDim + padPx * 2
    const cx = modOriginX + innerQrPx / 2
    const cy = modOriginY + innerQrPx / 2
    const lx = cx - logoDim / 2
    const ly = cy - logoDim / 2
    const px = cx - plateDim / 2
    const py = cy - plateDim / 2

    const plateR =
      config.logoShape === 'circle'
        ? plateDim / 2
        : config.logoShape === 'rounded'
          ? plateDim * 0.22
          : 4

    ctx.save()
    ctx.fillStyle = config.transparentBg ? '#FFFFFF' : safeBg
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)'
    ctx.shadowBlur = Math.max(5, qrBox * 0.016)
    ctx.beginPath()
    traceRoundRect(ctx, px, py, plateDim, plateDim, plateR)
    ctx.fill()
    ctx.restore()

    ctx.save()
    const imgR =
      config.logoShape === 'circle'
        ? logoDim / 2
        : config.logoShape === 'rounded'
          ? logoDim * 0.18
          : 2
    ctx.beginPath()
    traceRoundRect(ctx, lx, ly, logoDim, logoDim, imgR)
    ctx.clip()
    drawFramedImage(
      ctx,
      pictureEl,
      lx,
      ly,
      logoDim,
      logoDim,
      config.pictureZoom,
      config.picturePanX,
      config.picturePanY,
    )
    ctx.restore()
  }

  // Translucent Subject Brush Highlight Overlay (only while painting, never in export!)
  if (showSubjectBrushOverlay && subjectMask) {
    const step = innerQrPx / SUBJECT_MASK_GRID
    ctx.save()
    for (let gy = 0; gy < SUBJECT_MASK_GRID; gy++) {
      for (let gx = 0; gx < SUBJECT_MASK_GRID; gx++) {
        const v = subjectMask[gy * SUBJECT_MASK_GRID + gx]
        if (v < 0.15) continue
        ctx.fillStyle = `rgba(245, 50, 111, ${(v * 0.32).toFixed(2)})`
        ctx.fillRect(modOriginX + gx * step, modOriginY + gy * step, step + 0.6, step + 0.6)
      }
    }
    ctx.restore()
  }

  // Optional X-Ray Anatomy Overlay (preview-only!)
  if (showXRay) {
    ctx.save()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'
    ctx.lineWidth = Math.max(2, cell * 0.35)
    ctx.setLineDash([cell * 0.7, cell * 0.4])
    ctx.strokeRect(modOriginX, modOriginY, innerQrPx, innerQrPx)
    ctx.setLineDash([])

    ctx.fillStyle = 'rgba(16, 185, 129, 0.24)'
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.92)'
    ctx.lineWidth = Math.max(2, cell * 0.28)
    for (const [er, ec] of eyeOrigins) {
      const ex = modOriginX + ec * cell
      const ey = modOriginY + er * cell
      ctx.fillRect(ex, ey, cell * 7, cell * 7)
      ctx.strokeRect(ex, ey, cell * 7, cell * 7)
    }

    ctx.fillStyle = 'rgba(245, 158, 11, 0.32)'
    ctx.fillRect(modOriginX + cell * 8, modOriginY + cell * 6, (matrix.size - 16) * cell, cell)
    ctx.fillRect(modOriginX + cell * 6, modOriginY + cell * 8, cell, (matrix.size - 16) * cell)
    ctx.restore()
  }

  ctx.restore()

  drawFrameForeground(ctx, geo, config)

  return matrix
}

function drawFrameBackdrop(
  ctx: CanvasRenderingContext2D,
  geo: ReturnType<typeof getFrameGeometry>,
  config: QrDesignConfig,
): void {
  if (config.frameStyle === 'none') return
  const { canvasW, canvasH } = geo
  const r = Math.round(canvasW * 0.06)
  const safeFrame = sanitizeHexColor(config.frameColor, '#0F172A')
  const safeBg = sanitizeHexColor(config.bgColor, '#FFFFFF')

  ctx.save()
  if (config.frameStyle === 'card' || config.frameStyle === 'polaroid') {
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    traceRoundRect(ctx, 0, 0, canvasW, canvasH, r)
    ctx.fill()
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)'
    ctx.lineWidth = Math.max(2, Math.round(canvasW * 0.004))
    ctx.stroke()
  } else if (config.frameStyle === 'banner' || config.frameStyle === 'ribbon') {
    ctx.fillStyle = safeFrame
    ctx.beginPath()
    traceRoundRect(ctx, 0, 0, canvasW, canvasH, r)
    ctx.fill()
  } else if (config.frameStyle === 'viewfinder') {
    ctx.fillStyle = safeBg
    ctx.beginPath()
    traceRoundRect(ctx, 0, 0, canvasW, canvasH, r)
    ctx.fill()
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
    ctx.lineWidth = Math.max(2, Math.round(canvasW * 0.004))
    ctx.stroke()
  }
  ctx.restore()
}

function drawFrameForeground(
  ctx: CanvasRenderingContext2D,
  geo: ReturnType<typeof getFrameGeometry>,
  config: QrDesignConfig,
): void {
  if (config.frameStyle === 'none') return
  const { canvasW, canvasH, qrX, qrY, qrBox } = geo
  const label = config.frameText.trim().slice(0, 28)
  const safeFrame = sanitizeHexColor(config.frameColor, '#0F172A')
  const safeText = sanitizeHexColor(config.frameTextColor, '#FFFFFF')

  ctx.save()
  if (config.frameStyle === 'card') {
    const footerTop = qrY + qrBox
    const footerH = canvasH - footerTop
    const pillH = Math.round(footerH * 0.62)
    const pillW = Math.min(
      canvasW * 0.78,
      Math.max(canvasW * 0.44, label.length * pillH * 0.48 + 48),
    )
    const px = (canvasW - pillW) / 2
    const py = footerTop + (footerH - pillH) / 2

    ctx.fillStyle = safeFrame
    ctx.beginPath()
    traceRoundRect(ctx, px, py, pillW, pillH, pillH / 2)
    ctx.fill()

    ctx.fillStyle = safeText
    ctx.font = `800 ${Math.round(pillH * 0.46)}px system-ui, -apple-system, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, canvasW / 2, py + pillH / 2 + 1)
  } else if (config.frameStyle === 'banner') {
    const footerTop = qrY + qrBox
    const footerH = canvasH - footerTop
    ctx.fillStyle = safeText
    ctx.font = `800 ${Math.round(footerH * 0.34)}px system-ui, -apple-system, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, canvasW / 2, footerTop + footerH / 2)
  } else if (config.frameStyle === 'ribbon') {
    const headerH = qrY
    ctx.fillStyle = safeText
    ctx.font = `800 ${Math.round(headerH * 0.36)}px system-ui, -apple-system, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, canvasW / 2, headerH / 2 + 2)
  } else if (config.frameStyle === 'polaroid') {
    const footerTop = qrY + qrBox
    const footerH = canvasH - footerTop
    ctx.fillStyle = '#0F172A'
    ctx.font = `700 ${Math.round(footerH * 0.32)}px "Plus Jakarta Sans", system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, canvasW / 2, footerTop + footerH * 0.5)
  } else if (config.frameStyle === 'viewfinder') {
    const pad = Math.round(qrBox * 0.032)
    const arm = Math.round(qrBox * 0.11)
    const lw = Math.max(5, Math.round(qrBox * 0.016))
    const x0 = qrX - pad
    const y0 = qrY - pad
    const x1 = qrX + qrBox + pad
    const y1 = qrY + qrBox + pad

    ctx.strokeStyle = safeFrame
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
      ctx.beginPath()
      ctx.moveTo(cx + dx * arm, cy)
      ctx.lineTo(cx, cy)
      ctx.lineTo(cx, cy + dy * arm)
      ctx.stroke()
    }
    drawCorner(x0, y0, 1, 1)
    drawCorner(x1, y0, -1, 1)
    drawCorner(x0, y1, 1, -1)
    drawCorner(x1, y1, -1, -1)

    const footerTop = qrY + qrBox + pad
    const footerH = canvasH - footerTop
    ctx.fillStyle = safeFrame
    ctx.font = `800 ${Math.round(footerH * 0.42)}px ui-monospace, SFMono-Regular, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, canvasW / 2, footerTop + footerH / 2)
  }
  ctx.restore()
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function svgCornerRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): string {
  const f = (n: number) => n.toFixed(2)
  return [
    `M${f(x + tl)},${f(y)}`,
    `H${f(x + w - tr)}`,
    tr > 0 ? `Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + tr)}` : '',
    `V${f(y + h - br)}`,
    br > 0 ? `Q${f(x + w)},${f(y + h)} ${f(x + w - br)},${f(y + h)}` : '',
    `H${f(x + bl)}`,
    bl > 0 ? `Q${f(x)},${f(y + h)} ${f(x)},${f(y + h - bl)}` : '',
    `V${f(y + tl)}`,
    tl > 0 ? `Q${f(x)},${f(y)} ${f(x + tl)},${f(y)}` : '',
    'Z',
  ]
    .filter(Boolean)
    .join(' ')
}

export function buildQrSvgMarkup(
  payload: string,
  config: QrDesignConfig,
  pictureDataUrl: string | null,
  canvasFallbackDataUrl?: string | null,
  artworkCanvasPx?: number,
): string {
  const qrBox = 600
  const geo = getFrameGeometry(qrBox, config.frameStyle)
  const hasPicture = Boolean(pictureDataUrl)
  const effectiveMode: QrPictureMode = hasPicture ? config.pictureMode : 'none'

  if (
    (effectiveMode === 'halo' ||
      effectiveMode === 'halftone' ||
      effectiveMode === 'liquid-art' ||
      effectiveMode === 'cross-stitch' ||
      effectiveMode === 'blend') &&
    canvasFallbackDataUrl
  ) {
    const outGeo = artworkCanvasPx ? getFrameGeometry(artworkCanvasPx, config.frameStyle) : geo
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outGeo.canvasW} ${outGeo.canvasH}" width="${outGeo.canvasW}" height="${outGeo.canvasH}">`,
      `  <image href="${escapeXml(canvasFallbackDataUrl)}" width="${outGeo.canvasW}" height="${outGeo.canvasH}" />`,
      `</svg>`,
    ].join('\n')
  }

  const matrix = buildQrMatrix(payload, config.errorLevel)
  const totalMods = matrix.size + config.margin * 2
  const cell = qrBox / totalMods
  const ox = geo.qrX + config.margin * cell
  const oy = geo.qrY + config.margin * cell
  const innerQr = matrix.size * cell

  const safeFg = sanitizeHexColor(config.fgColor, '#0F172A')
  const safeFg2 = sanitizeHexColor(config.fgColor2, '#2563EB')
  const safeBg = sanitizeHexColor(config.bgColor, '#FFFFFF')
  const safeFrame = sanitizeHexColor(config.frameColor, '#0F172A')
  const safeFrameText = sanitizeHexColor(config.frameTextColor, '#FFFFFF')

  const defs: string[] = []
  let fillRef = safeFg
  if (config.gradientType === 'linear') {
    const rad = (config.gradientAngle * Math.PI) / 180
    const x1 = (50 - Math.cos(rad) * 50).toFixed(1)
    const y1 = (50 - Math.sin(rad) * 50).toFixed(1)
    const x2 = (50 + Math.cos(rad) * 50).toFixed(1)
    const y2 = (50 + Math.sin(rad) * 50).toFixed(1)
    defs.push(
      `<linearGradient id="qr-fg" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">`,
      `  <stop offset="0%" stop-color="${escapeXml(safeFg)}" />`,
      `  <stop offset="100%" stop-color="${escapeXml(safeFg2)}" />`,
      `</linearGradient>`,
    )
    fillRef = 'url(#qr-fg)'
  } else if (config.gradientType === 'radial') {
    defs.push(
      `<radialGradient id="qr-fg" cx="50%" cy="50%" r="65%">`,
      `  <stop offset="0%" stop-color="${escapeXml(safeFg)}" />`,
      `  <stop offset="100%" stop-color="${escapeXml(safeFg2)}" />`,
      `</radialGradient>`,
    )
    fillRef = 'url(#qr-fg)'
  }

  const shapes: string[] = []
  const rFrame = Math.round(geo.canvasW * 0.06)

  if (config.frameStyle === 'card' || config.frameStyle === 'polaroid') {
    shapes.push(
      `<rect x="1" y="1" width="${geo.canvasW - 2}" height="${geo.canvasH - 2}" rx="${rFrame}" fill="#FFFFFF" stroke="rgba(15,23,42,0.12)" stroke-width="2" />`,
    )
  } else if (config.frameStyle === 'banner' || config.frameStyle === 'ribbon') {
    shapes.push(
      `<rect x="0" y="0" width="${geo.canvasW}" height="${geo.canvasH}" rx="${rFrame}" fill="${escapeXml(safeFrame)}" />`,
    )
  } else if (config.frameStyle === 'viewfinder') {
    shapes.push(
      `<rect x="1" y="1" width="${geo.canvasW - 2}" height="${geo.canvasH - 2}" rx="${rFrame}" fill="${escapeXml(safeBg)}" stroke="rgba(148,163,184,0.25)" stroke-width="2" />`,
    )
  }

  if (!config.transparentBg) {
    const qrRx = config.frameStyle === 'none' ? 0 : Math.round(qrBox * 0.045)
    shapes.push(
      `<rect x="${geo.qrX}" y="${geo.qrY}" width="${qrBox}" height="${qrBox}" rx="${qrRx}" fill="${escapeXml(safeBg)}" />`,
    )
  }

  const modPaths: string[] = []
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (isInFinderPattern(r, c, matrix.size)) continue
      if (isInLogoCutout(r, c, matrix.size, config, hasPicture)) continue
      const x = ox + c * cell
      const y = oy + r * cell

      if (!matrix.isDark(r, c)) {
        if (config.dotStyle === 'extra-rounded') {
          const rad = cell * 0.36
          const top = matrix.isDark(r - 1, c) && !isInFinderPattern(r - 1, c, matrix.size)
          const right = matrix.isDark(r, c + 1) && !isInFinderPattern(r, c + 1, matrix.size)
          const bottom = matrix.isDark(r + 1, c) && !isInFinderPattern(r + 1, c, matrix.size)
          const left = matrix.isDark(r, c - 1) && !isInFinderPattern(r, c - 1, matrix.size)
          const f = (n: number) => n.toFixed(1)
          const addCorner = (cx: number, cy: number, dx: number, dy: number) => {
            modPaths.push(
              `<path d="M${f(cx)},${f(cy)} L${f(cx + dx * rad)},${f(cy)} Q${f(cx)},${f(cy)} ${f(cx)},${f(cy + dy * rad)} Z" />`,
            )
          }
          if (top && left && matrix.isDark(r - 1, c - 1)) addCorner(x, y, 1, 1)
          if (top && right && matrix.isDark(r - 1, c + 1)) addCorner(x + cell, y, -1, 1)
          if (bottom && left && matrix.isDark(r + 1, c - 1)) addCorner(x, y + cell, 1, -1)
          if (bottom && right && matrix.isDark(r + 1, c + 1)) addCorner(x + cell, y + cell, -1, -1)
        }
        continue
      }

      if (config.dotStyle === 'dots') {
        modPaths.push(
          `<circle cx="${(x + cell / 2).toFixed(2)}" cy="${(y + cell / 2).toFixed(2)}" r="${(cell * 0.44).toFixed(2)}" />`,
        )
      } else if (config.dotStyle === 'diamond') {
        const cx = x + cell / 2
        const cy = y + cell / 2
        const rad = cell * 0.49
        modPaths.push(
          `<polygon points="${cx.toFixed(1)},${(cy - rad).toFixed(1)} ${(cx + rad).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + rad).toFixed(1)} ${(cx - rad).toFixed(1)},${cy.toFixed(1)}" />`,
        )
      } else if (config.dotStyle === 'hearts') {
        const s = cell * 0.92
        const hx = x + cell * 0.04
        const hy = y + cell * 0.04
        const cx = hx + s / 2
        modPaths.push(
          `<path d="M${cx.toFixed(1)},${(hy + s * 0.92).toFixed(1)} C${(hx - s * 0.05).toFixed(1)},${(hy + s * 0.56).toFixed(1)} ${(hx + s * 0.02).toFixed(1)},${(hy + s * 0.08).toFixed(1)} ${cx.toFixed(1)},${(hy + s * 0.28).toFixed(1)} C${(hx + s * 0.98).toFixed(1)},${(hy + s * 0.08).toFixed(1)} ${(hx + s * 1.05).toFixed(1)},${(hy + s * 0.56).toFixed(1)} ${cx.toFixed(1)},${(hy + s * 0.92).toFixed(1)} Z" />`,
        )
      } else if (config.dotStyle === 'sparkle') {
        const cx = x + cell / 2
        const cy = y + cell / 2
        const rad = cell * 0.48
        const k = cell * 0.14
        modPaths.push(
          `<path d="M${cx.toFixed(1)},${(cy - rad).toFixed(1)} Q${(cx + k).toFixed(1)},${(cy - k).toFixed(1)} ${(cx + rad).toFixed(1)},${cy.toFixed(1)} Q${(cx + k).toFixed(1)},${(cy + k).toFixed(1)} ${cx.toFixed(1)},${(cy + rad).toFixed(1)} Q${(cx - k).toFixed(1)},${(cy + k).toFixed(1)} ${(cx - rad).toFixed(1)},${cy.toFixed(1)} Q${(cx - k).toFixed(1)},${(cy - k).toFixed(1)} ${cx.toFixed(1)},${(cy - rad).toFixed(1)} Z" />`,
        )
      } else if (config.dotStyle === 'circuit') {
        const cx = x + cell / 2
        const cy = y + cell / 2
        const tw = cell * 0.42
        if (matrix.isDark(r, c + 1) && !isInFinderPattern(r, c + 1, matrix.size)) {
          modPaths.push(
            `<rect x="${cx.toFixed(1)}" y="${(cy - tw / 2).toFixed(1)}" width="${cell.toFixed(1)}" height="${tw.toFixed(1)}" />`,
          )
        }
        if (matrix.isDark(r + 1, c) && !isInFinderPattern(r + 1, c, matrix.size)) {
          modPaths.push(
            `<rect x="${(cx - tw / 2).toFixed(1)}" y="${cy.toFixed(1)}" width="${tw.toFixed(1)}" height="${cell.toFixed(1)}" />`,
          )
        }
        modPaths.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(cell * 0.37).toFixed(1)}" />`)
      } else if (
        config.dotStyle === 'classy' ||
        config.dotStyle === 'classy-rounded' ||
        config.dotStyle === 'extra-rounded'
      ) {
        const top = matrix.isDark(r - 1, c)
        const right = matrix.isDark(r, c + 1)
        const bottom = matrix.isDark(r + 1, c)
        const left = matrix.isDark(r, c - 1)
        const rad =
          config.dotStyle === 'extra-rounded'
            ? cell * 0.48
            : config.dotStyle === 'classy'
              ? cell * 0.46
              : cell * 0.36
        const tl = !top && !left ? rad : 0
        const tr = config.dotStyle === 'classy' ? 0 : !top && !right ? rad : 0
        const br = !bottom && !right ? rad : 0
        const bl = config.dotStyle === 'classy' ? 0 : !bottom && !left ? rad : 0
        modPaths.push(`<path d="${svgCornerRectPath(x, y, cell + 0.3, cell + 0.3, tl, tr, br, bl)}" />`)
      } else {
        const pad = config.dotStyle === 'rounded' ? cell * 0.07 : 0
        const rx = config.dotStyle === 'rounded' ? (cell - pad * 2) * 0.34 : 0
        const s = cell - pad * 2 + (pad === 0 ? 0.3 : 0)
        modPaths.push(
          `<rect x="${(x + pad).toFixed(2)}" y="${(y + pad).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" rx="${rx.toFixed(2)}" />`,
        )
      }
    }
  }
  shapes.push(`<g fill="${fillRef}">\n  ${modPaths.join('\n  ')}\n</g>`)

  const eyeOuter = config.customEyeColors ? escapeXml(sanitizeHexColor(config.eyeOuterColor, safeFg)) : fillRef
  const eyeInner = config.customEyeColors ? escapeXml(sanitizeHexColor(config.eyeInnerColor, safeFg)) : fillRef
  const eyeOrigins: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ]
  const svgSimilarEyePath = (sx: number, sy: number, sz: number, style: QrEyeStyle): string => {
    if (style === 'square') return svgCornerRectPath(sx, sy, sz, sz, 0, 0, 0, 0)
    if (style === 'rounded') {
      const r = sz * 0.22
      return svgCornerRectPath(sx, sy, sz, sz, r, r, r, r)
    }
    if (style === 'extra-rounded') {
      const r = sz * 0.34
      return svgCornerRectPath(sx, sy, sz, sz, r, r, r, r)
    }
    if (style === 'dot') {
      const r = sz / 2
      return svgCornerRectPath(sx, sy, sz, sz, r, r, r, r)
    }
    if (style === 'leaf') {
      const r = sz * 0.4
      const s = sz * 0.08
      return svgCornerRectPath(sx, sy, sz, sz, r, s, r, s)
    }
    const r = sz * 0.34
    const s = sz * 0.08
    return svgCornerRectPath(sx, sy, sz, sz, s, r, r, r)
  }

  for (const [er, ec] of eyeOrigins) {
    const ex = ox + ec * cell
    const ey = oy + er * cell
    const os = cell * 7
    const ms = cell * 5
    const isz = cell * 3

    // Exact 7:5:3 concentric evenodd ring matches Canvas traceSimilarEyeShape & preserves transparency!
    const ringPath = `${svgSimilarEyePath(ex, ey, os, config.eyeStyle)} ${svgSimilarEyePath(ex + cell, ey + cell, ms, config.eyeStyle)}`
    const innerPath = svgSimilarEyePath(ex + cell * 2, ey + cell * 2, isz, config.eyeStyle)
    shapes.push(
      `<path d="${ringPath}" fill="${eyeOuter}" fill-rule="evenodd" />`,
      `<path d="${innerPath}" fill="${eyeInner}" />`,
    )
  }

  if (pictureDataUrl && effectiveMode === 'logo') {
    const logoDim = innerQr * clamp(config.logoSizeRatio, 0.12, 0.31)
    const padPx = (config.logoPadding / 1000) * qrBox
    const plateDim = logoDim + padPx * 2
    const cx = ox + innerQr / 2
    const cy = oy + innerQr / 2
    const plateR =
      config.logoShape === 'circle'
        ? plateDim / 2
        : config.logoShape === 'rounded'
          ? plateDim * 0.22
          : 4
    const imgR =
      config.logoShape === 'circle'
        ? logoDim / 2
        : config.logoShape === 'rounded'
          ? logoDim * 0.18
          : 2
    defs.push(
      `<clipPath id="qr-logo-clip"><rect x="${(cx - logoDim / 2).toFixed(1)}" y="${(cy - logoDim / 2).toFixed(1)}" width="${logoDim.toFixed(1)}" height="${logoDim.toFixed(1)}" rx="${imgR.toFixed(1)}" /></clipPath>`,
    )
    shapes.push(
      `<rect x="${(cx - plateDim / 2).toFixed(1)}" y="${(cy - plateDim / 2).toFixed(1)}" width="${plateDim.toFixed(1)}" height="${plateDim.toFixed(1)}" rx="${plateR.toFixed(1)}" fill="${escapeXml(config.transparentBg ? '#FFFFFF' : safeBg)}" />`,
      `<image href="${escapeXml(pictureDataUrl)}" x="${(cx - logoDim / 2).toFixed(1)}" y="${(cy - logoDim / 2).toFixed(1)}" width="${logoDim.toFixed(1)}" height="${logoDim.toFixed(1)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#qr-logo-clip)" />`,
    )
  }

  if (config.frameStyle !== 'none') {
    const label = escapeXml(config.frameText.trim().slice(0, 28))
    const footerTop = geo.qrY + qrBox
    const footerH = geo.canvasH - footerTop
    if (config.frameStyle === 'card') {
      const pillH = Math.round(footerH * 0.62)
      const pillW = Math.min(
        geo.canvasW * 0.78,
        Math.max(geo.canvasW * 0.44, label.length * pillH * 0.48 + 48),
      )
      const px = (geo.canvasW - pillW) / 2
      const py = footerTop + (footerH - pillH) / 2
      shapes.push(
        `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="${escapeXml(safeFrame)}" />`,
        `<text x="${geo.canvasW / 2}" y="${(py + pillH / 2 + 1).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${Math.round(pillH * 0.46)}" fill="${escapeXml(safeFrameText)}">${label}</text>`,
      )
    } else if (config.frameStyle === 'banner') {
      shapes.push(
        `<text x="${geo.canvasW / 2}" y="${(footerTop + footerH / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${Math.round(footerH * 0.34)}" fill="${escapeXml(safeFrameText)}">${label}</text>`,
      )
    } else if (config.frameStyle === 'ribbon') {
      shapes.push(
        `<text x="${geo.canvasW / 2}" y="${(geo.qrY / 2 + 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${Math.round(geo.qrY * 0.36)}" fill="${escapeXml(safeFrameText)}">${label}</text>`,
      )
    } else if (config.frameStyle === 'polaroid') {
      shapes.push(
        `<text x="${geo.canvasW / 2}" y="${(footerTop + footerH * 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="${Math.round(footerH * 0.32)}" fill="#0F172A">${label}</text>`,
      )
    } else if (config.frameStyle === 'viewfinder') {
      const pad = Math.round(qrBox * 0.032)
      const arm = Math.round(qrBox * 0.11)
      const lw = Math.max(5, Math.round(qrBox * 0.016))
      const x0 = geo.qrX - pad
      const y0 = geo.qrY - pad
      const x1 = geo.qrX + qrBox + pad
      const y1 = geo.qrY + qrBox + pad
      const c = escapeXml(safeFrame)
      shapes.push(
        `<path d="M${x0 + arm},${y0} L${x0},${y0} L${x0},${y0 + arm} M${x1 - arm},${y0} L${x1},${y0} L${x1},${y0 + arm} M${x0 + arm},${y1} L${x0},${y1} L${x0},${y1 - arm} M${x1 - arm},${y1} L${x1},${y1} L${x1},${y1 - arm}" fill="none" stroke="${c}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round" />`,
        `<text x="${geo.canvasW / 2}" y="${(footerTop + pad + (footerH - pad) / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="ui-monospace, SFMono-Regular, monospace" font-weight="800" font-size="${Math.round((footerH - pad) * 0.42)}" fill="${c}">${label}</text>`,
      )
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${geo.canvasW} ${geo.canvasH}" width="${geo.canvasW}" height="${geo.canvasH}">`,
    defs.length ? `  <defs>\n    ${defs.join('\n    ')}\n  </defs>` : '',
    ...shapes.map((s) => `  ${s}`),
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n')
}

export async function generateQuickBadgeFile(
  badgeId: QuickBadgeId,
  colorA: string,
  colorB: string,
): Promise<File> {
  const s = 320
  const canvas = document.createElement('canvas')
  canvas.width = s
  canvas.height = s
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const c1 = sanitizeHexColor(colorA, '#0F172A')
  const c2 = sanitizeHexColor(colorB, '#2563EB')
  const grad = ctx.createLinearGradient(0, 0, s, s)
  grad.addColorStop(0, c1)
  grad.addColorStop(1, c2)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, s, s)

  const shine = ctx.createRadialGradient(s * 0.3, s * 0.2, 8, s * 0.3, s * 0.2, s * 0.75)
  shine.addColorStop(0, 'rgba(255,255,255,0.28)')
  shine.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = shine
  ctx.fillRect(0, 0, s, s)

  ctx.strokeStyle = '#FFFFFF'
  ctx.fillStyle = '#FFFFFF'
  ctx.lineWidth = 20
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const cx = s / 2
  const cy = s / 2

  switch (badgeId) {
    case 'wifi':
      ctx.beginPath()
      ctx.arc(cx, cy + 56, 16, 0, Math.PI * 2)
      ctx.fill()
      for (const r of [56, 98, 138]) {
        ctx.beginPath()
        ctx.arc(cx, cy + 56, r, Math.PI * 1.22, Math.PI * 1.78)
        ctx.stroke()
      }
      break
    case 'link':
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(-Math.PI / 4)
      ctx.beginPath()
      traceRoundRect(ctx, -84, -26, 90, 52, 26)
      ctx.stroke()
      ctx.beginPath()
      traceRoundRect(ctx, -6, -26, 90, 52, 26)
      ctx.stroke()
      ctx.restore()
      break
    case 'heart':
      traceHeart(ctx, 64, 68, 192)
      ctx.fill()
      break
    case 'star': {
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 92 : 42
        const a = (i * Math.PI) / 5 - Math.PI / 2
        const px = cx + Math.cos(a) * rad
        const py = cy + Math.sin(a) * rad
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'coffee':
      ctx.beginPath()
      traceRoundRect(ctx, 78, 118, 132, 108, [12, 12, 46, 46])
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(210, 162, 30, -Math.PI / 2, Math.PI / 2)
      ctx.stroke()
      for (const ox of [118, 146, 174]) {
        ctx.beginPath()
        ctx.moveTo(ox, 88)
        ctx.lineTo(ox, 68)
        ctx.stroke()
      }
      break
    case 'shop':
      ctx.beginPath()
      traceRoundRect(ctx, 78, 116, 164, 128, 22)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, 116, 44, Math.PI, Math.PI * 2)
      ctx.stroke()
      break
    case 'music':
      ctx.beginPath()
      ctx.moveTo(124, 212)
      ctx.lineTo(124, 96)
      ctx.lineTo(222, 76)
      ctx.lineTo(222, 192)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(102, 214, 24, 0, Math.PI * 2)
      ctx.arc(200, 194, 24, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'mail':
      ctx.beginPath()
      traceRoundRect(ctx, 66, 96, 188, 128, 20)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(76, 110)
      ctx.lineTo(cx, 172)
      ctx.lineTo(244, 110)
      ctx.stroke()
      break
    case 'phone':
      ctx.beginPath()
      traceRoundRect(ctx, 102, 64, 116, 192, 24)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, 224, 10, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'pin':
      ctx.beginPath()
      ctx.arc(cx, 134, 58, Math.PI * 0.82, Math.PI * 2.18)
      ctx.lineTo(cx, 248)
      ctx.closePath()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, 134, 20, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'sparkle':
      traceSparkle(ctx, 64, 64, 192)
      ctx.fill()
      break
    case 'shield':
      ctx.beginPath()
      ctx.moveTo(cx, 66)
      ctx.lineTo(234, 102)
      ctx.lineTo(234, 166)
      ctx.quadraticCurveTo(234, 224, cx, 254)
      ctx.quadraticCurveTo(86, 224, 86, 166)
      ctx.lineTo(86, 102)
      ctx.closePath()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(126, 162)
      ctx.lineTo(150, 186)
      ctx.lineTo(198, 134)
      ctx.stroke()
      break
  }

  const blob = await canvasToBlob(canvas, 'image/png', 0.95)
  return new File([blob], `badge-${badgeId}.png`, { type: 'image/png' })
}

/**
 * Classifies a decoded QR payload to recognize WeChat, Telegram, WhatsApp,
 * LINE, X, Discord, Instagram, Alipay, Xiaohongshu, TikTok/Douyin, and generic QR codes.
 */
export function classifyQrPayload(raw: string): DetectedQrKind {
  const s = raw.trim()
  if (!s) return 'generic'
  const lower = s.toLowerCase()
  if (lower.startsWith('wxp://')) return 'wechat-pay'
  if (lower.startsWith('tg://')) return 'telegram'
  if (lower.startsWith('whatsapp://')) return 'whatsapp'
  if (lower.startsWith('line://')) return 'line'
  if (lower.startsWith('alipayqr://') || lower.startsWith('alipays://')) return 'alipay'
  try {
    const u = new URL(s)
    const host = u.hostname.toLowerCase()
    const matchHost = (domain: string) => host === domain || host.endsWith(`.${domain}`)
    if (matchHost('u.wechat.com') || matchHost('work.weixin.qq.com')) {
      return 'wechat-friend'
    }
    if (matchHost('weixin.qq.com')) {
      if (u.pathname.startsWith('/g/')) return 'wechat-group'
      if (u.pathname.startsWith('/r/') || u.pathname.startsWith('/q/')) {
        return 'wechat-official'
      }
      return 'wechat-other'
    }
    if (matchHost('t.me') || matchHost('telegram.me') || matchHost('telegram.dog')) {
      return 'telegram'
    }
    if (matchHost('wa.me') || matchHost('whatsapp.com')) {
      return 'whatsapp'
    }
    if (matchHost('line.me') || matchHost('lin.ee')) {
      return 'line'
    }
    if (matchHost('x.com') || matchHost('twitter.com')) {
      return 'x'
    }
    if (matchHost('discord.gg') || matchHost('discord.com') || matchHost('discordapp.com')) {
      return 'discord'
    }
    if (matchHost('instagram.com') || matchHost('instagr.am')) {
      return 'instagram'
    }
    if (matchHost('alipay.com')) {
      return 'alipay'
    }
    if (matchHost('xiaohongshu.com') || matchHost('xhslink.com')) {
      return 'xiaohongshu'
    }
    if (matchHost('tiktok.com') || matchHost('douyin.com')) {
      return 'tiktok'
    }
  } catch {
    // non-URL payload
  }
  return 'generic'
}

interface NativeBarcodeDetectorLike {
  detect: (
    source: ImageBitmapSource,
  ) => Promise<Array<{ format: string; rawValue: string }>>
}

/**
 * Locally decodes a QR code from an uploaded image element (e.g. a saved WeChat
 * friend card screenshot or any existing QR PNG/JPG/WebP).
 *
 * Uses native `BarcodeDetector` when available, then falls back to multi-scale,
 * dual-matte, and center-crop `jsQR` passes so tall phone screenshots and
 * styled WeChat cards decode reliably across Safari/Firefox/Chrome.
 */
export async function decodeQrFromImageElement(
  img: HTMLImageElement,
  width: number,
  height: number,
): Promise<string | null> {
  const safeW = Math.max(1, Math.round(width || img.naturalWidth || 1))
  const safeH = Math.max(1, Math.round(height || img.naturalHeight || 1))

  if (typeof window !== 'undefined') {
    const BD = (
      window as unknown as {
        BarcodeDetector?: new (opts?: {
          formats?: string[]
        }) => NativeBarcodeDetectorLike
      }
    ).BarcodeDetector
    if (typeof BD === 'function') {
      try {
        const detector = new BD({ formats: ['qr_code'] })
        const hits = await detector.detect(img)
        const first = hits.find((h) => h.rawValue && h.rawValue.trim().length > 0)
        if (first) return first.rawValue.trim()
      } catch {
        // Fall through to jsQR
      }
    }
  }

  const { decodeQrFromImageData } = await import('./qrDecoder')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  const scanRegion = async (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    maxDim: number,
    matte: string,
  ): Promise<string | null> => {
    const scale = Math.min(1, maxDim / Math.max(1, sw, sh))
    const dw = Math.max(1, Math.min(1600, Math.round(sw * scale)))
    const dh = Math.max(1, Math.min(1600, Math.round(sh * scale)))
    canvas.width = dw
    canvas.height = dh
    ctx.fillStyle = matte
    ctx.fillRect(0, 0, dw, dh)
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh)
    const imgData = ctx.getImageData(0, 0, dw, dh)
    const decoded = await decodeQrFromImageData(imgData)
    return decoded?.text?.trim() ? decoded.text.trim() : null
  }

  // Pass 1: Full image at high resolution (white matte, then black matte for white-on-transparent PNGs)
  const hit1 =
    (await scanRegion(0, 0, safeW, safeH, 1400, '#ffffff')) ??
    (await scanRegion(0, 0, safeW, safeH, 1400, '#000000'))
  if (hit1) return hit1

  // Pass 2: Downscaled full image (smooths JPEG artifacts / high-DPI screenshots)
  const hit2 = await scanRegion(0, 0, safeW, safeH, 800, '#ffffff')
  if (hit2) return hit2

  // Pass 3: Central crop (WeChat/Telegram/social saved cards place the QR code in the middle)
  const cropW = Math.max(1, Math.round(safeW * 0.84))
  const cropH = Math.max(1, Math.round(safeH * 0.68))
  const cropX = Math.max(0, Math.floor((safeW - cropW) / 2))
  const cropY = Math.max(0, Math.floor((safeH - cropH) / 2))
  const hit3 = await scanRegion(cropX, cropY, cropW, cropH, 960, '#ffffff')
  if (hit3) return hit3

  // Pass 4 & 5: Quiet-zone padded high-contrast binarization for colored/rounded-dot
  // social QRs (e.g. blue WeChat cards, Telegram gradient/dark QRs, WhatsApp/LINE cards)
  const scanBinarized = async (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    invertedDarkTheme: boolean,
  ): Promise<string | null> => {
    const targetSide = 640
    const pad = 72
    const scale = Math.min(1, targetSide / Math.max(1, sw, sh))
    const rw = Math.max(1, Math.round(sw * scale))
    const rh = Math.max(1, Math.round(sh * scale))
    const cw = rw + pad * 2
    const ch = rh + pad * 2
    canvas.width = cw
    canvas.height = ch
    ctx.fillStyle = invertedDarkTheme ? '#000000' : '#ffffff'
    ctx.fillRect(0, 0, cw, ch)
    ctx.drawImage(img, sx, sy, sw, sh, pad, pad, rw, rh)
    const imgData = ctx.getImageData(0, 0, cw, ch)
    const d = imgData.data
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]
      const g = d[i + 1]
      const b = d[i + 2]
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const chroma = maxC - minC
      const isModule = invertedDarkTheme
        ? maxC > 95 || chroma > 42
        : !(r > 215 && g > 215 && b > 215) && (maxC < 215 || chroma > 34)
      const v = isModule ? 0 : 255
      d[i] = v
      d[i + 1] = v
      d[i + 2] = v
      d[i + 3] = 255
    }
    const decoded = await decodeQrFromImageData(imgData, { tryInvert: false })
    return decoded?.text?.trim() ? decoded.text.trim() : null
  }

  return (
    (await scanBinarized(0, 0, safeW, safeH, false)) ??
    (await scanBinarized(cropX, cropY, cropW, cropH, false)) ??
    (await scanBinarized(0, 0, safeW, safeH, true)) ??
    (await scanBinarized(cropX, cropY, cropW, cropH, true))
  )
}
