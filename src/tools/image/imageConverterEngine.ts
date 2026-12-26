import {
  FORMAT_META,
  canvasToBlob,
  encodeIcoFromCanvases,
  guessMimeFromName,
  loadImageFromFile,
  revokeLoadedImage,
} from './imageUtils'
import type { LoadedImage, OutputImageFormat } from './imageUtils'

export type ConverterOutputFormat = OutputImageFormat | 'image/gif'

export type ResizeMode = 'scale' | 'maxEdge'
export type IcoFitMode = 'contain' | 'cover'
export type ResamplingQuality = 'smooth' | 'pixelated'

export const ALL_CONVERTER_FORMATS: readonly ConverterOutputFormat[] = [
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/avif',
  'image/gif',
  'image/bmp',
  'image/x-icon',
]

export const ICO_SIZE_CHOICES = [16, 32, 48, 64, 128, 256] as const
export type IcoSizeChoice = (typeof ICO_SIZE_CHOICES)[number]

export const CONVERTER_FORMAT_META: Record<
  ConverterOutputFormat,
  {
    label: string
    ext: string
    lossy: boolean
    supportsAlpha: boolean
  }
> = {
  ...FORMAT_META,
  'image/gif': {
    label: 'GIF',
    ext: 'gif',
    lossy: false,
    supportsAlpha: true,
  },
}

export interface DecodedSourceImage {
  loaded: LoadedImage
  sourceFormatLabel: string
  detectedMime: string
  hasAlpha: boolean
  isSvg: boolean
  svgText: string | null
  isHeic: boolean
  isAnimated: boolean
  frameCount: number
}

export interface ConversionOptions {
  format: ConverterOutputFormat
  quality: number // 1..100
  resizeMode: ResizeMode
  scale: number // e.g. 0.5, 1, 2, 4
  maxEdge: number // 0 = no limit
  matteColor: string // validated #RRGGBB
  flattenAlpha: boolean // flatten even when output supports alpha
  resampling: ResamplingQuality
  icoSizes: readonly number[]
  icoFit: IcoFitMode
  gifMaxColors: number // 16..256
  keepOriginalIfSameFormat?: boolean
}

export interface ConversionResult {
  blob: Blob
  width: number
  height: number
  actualMime: string
  actualExt: string
  formatLabel: string
  clamped: boolean
  clampedReason: 'edge' | 'pixels' | null
  keptOriginal: boolean
  icoSizesUsed: number[] | null
}

export interface NamingOptions {
  prefix: string
  suffix: string
  addSequence: boolean
  lowercaseExt: boolean
}

export const DEFAULT_NAMING_OPTIONS: NamingOptions = {
  prefix: '',
  suffix: '',
  addSequence: false,
  lowercaseExt: true,
}

export const MAX_CANVAS_EDGE = 16384
const DESKTOP_MAX_CANVAS_PIXELS = 67_108_864 // 64 MP (e.g. 8192 x 8192)
const MOBILE_WEBKIT_MAX_CANVAS_PIXELS = 16_777_216 // 16 MP (iOS Safari safe budget)

function isLikelyIosWebkit(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return (
    /iP(ad|hone|od)/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function getMaxCanvasPixels(): number {
  return isLikelyIosWebkit()
    ? MOBILE_WEBKIT_MAX_CANVAS_PIXELS
    : DESKTOP_MAX_CANVAS_PIXELS
}

/**
 * Normalizes user hex input (#fff, fff, #aabbcc, aabbcc) into uppercase #RRGGBB.
 * Returns null if the string cannot be interpreted as a valid RGB hex color.
 */
export function parseHexColor(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toUpperCase()
    return `#${expanded}`
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`
  }
  return null
}

export function normalizeHexColor(raw: string, fallback = '#FFFFFF'): string {
  return parseHexColor(raw) ?? fallback
}

export function normalizeMime(mime: string | undefined | null): string {
  const lower = (mime || '').toLowerCase().trim()
  if (lower === 'image/jpg') return 'image/jpeg'
  if (lower === 'image/vnd.microsoft.icon' || lower === 'image/ico') {
    return 'image/x-icon'
  }
  return lower
}

export function mimeToConverterFormat(
  mime: string | undefined | null,
  fallback: ConverterOutputFormat,
): ConverterOutputFormat {
  const n = normalizeMime(mime)
  if (
    n === 'image/webp' ||
    n === 'image/png' ||
    n === 'image/jpeg' ||
    n === 'image/avif' ||
    n === 'image/gif' ||
    n === 'image/bmp' ||
    n === 'image/x-icon'
  ) {
    return n
  }
  return fallback
}

export function mimeToShortLabel(mime: string | undefined | null): string {
  const n = normalizeMime(mime)
  if (n === 'image/png') return 'PNG'
  if (n === 'image/jpeg') return 'JPEG'
  if (n === 'image/webp') return 'WebP'
  if (n === 'image/avif') return 'AVIF'
  if (n === 'image/gif') return 'GIF'
  if (n === 'image/bmp') return 'BMP'
  if (n === 'image/svg+xml') return 'SVG'
  if (n === 'image/x-icon') return 'ICO'
  if (n === 'image/heic' || n === 'image/heif') return 'HEIC'
  return 'IMG'
}

/**
 * Inspects file header magic bytes to identify the true format even when
 * extensions or browser-reported MIME types are missing or misleading
 * (e.g. a WebP saved as `.jpg`, or a HEIC with empty MIME on Windows).
 */
export function detectFormatFromBytes(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
): { mime: string; label: string; isHeic: boolean; isSvg: boolean } {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { mime: 'image/png', label: 'PNG', isHeic: false, isSvg: false }
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', label: 'JPEG', isHeic: false, isSvg: false }
  }

  // GIF87a / GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mime: 'image/gif', label: 'GIF', isHeic: false, isSvg: false }
  }

  // RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', label: 'WebP', isHeic: false, isSvg: false }
  }

  // BMP: 'B' 'M'
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { mime: 'image/bmp', label: 'BMP', isHeic: false, isSvg: false }
  }

  // ICO: 00 00 01 00
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    return { mime: 'image/x-icon', label: 'ICO', isHeic: false, isSvg: false }
  }

  // ISO BMFF (ftyp box): HEIC / HEIF / AVIF
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 && // f
    bytes[5] === 0x74 && // t
    bytes[6] === 0x79 && // y
    bytes[7] === 0x70 // p
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase()
    if (brand === 'avif' || brand === 'avis') {
      return { mime: 'image/avif', label: 'AVIF', isHeic: false, isSvg: false }
    }
    if (
      brand === 'heic' ||
      brand === 'heix' ||
      brand === 'hevc' ||
      brand === 'hevx' ||
      brand === 'heim' ||
      brand === 'heis' ||
      brand === 'mif1' ||
      brand === 'msf1'
    ) {
      // Check compatible brands for avif when major brand is mif1
      const boxLen = Math.min(bytes.length, 64)
      let compatStr = ''
      for (let i = 16; i + 4 <= boxLen; i += 4) {
        compatStr += String.fromCharCode(
          bytes[i],
          bytes[i + 1],
          bytes[i + 2],
          bytes[i + 3],
        )
      }
      if (compatStr.toLowerCase().includes('avif') && !/\.(heic|heif)$/i.test(filename)) {
        return { mime: 'image/avif', label: 'AVIF', isHeic: false, isSvg: false }
      }
      return { mime: 'image/heic', label: 'HEIC', isHeic: true, isSvg: false }
    }
  }

  // SVG XML sniff (check first 512 bytes for <svg, skipping optional UTF-8 BOM)
  if (bytes.length > 0) {
    const startIdx =
      bytes.length >= 3 &&
      bytes[0] === 0xef &&
      bytes[1] === 0xbb &&
      bytes[2] === 0xbf
        ? 3
        : 0
    const headLen = Math.min(bytes.length, startIdx + 512)
    let head = ''
    for (let i = startIdx; i < headLen; i++) {
      const b = bytes[i]
      if (b === 0) {
        head = ''
        break
      }
      head += String.fromCharCode(b)
    }
    if (/^\s*(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[\s\S]*?>\s*)*<svg\b/i.test(head)) {
      return { mime: 'image/svg+xml', label: 'SVG', isHeic: false, isSvg: true }
    }
  }

  // Fallback to extension / reported MIME
  const lowerName = filename.toLowerCase()
  const lowerMime = normalizeMime(mimeType)
  if (
    lowerName.endsWith('.heic') ||
    lowerName.endsWith('.heif') ||
    lowerMime === 'image/heic' ||
    lowerMime === 'image/heif'
  ) {
    return { mime: 'image/heic', label: 'HEIC', isHeic: true, isSvg: false }
  }
  if (lowerName.endsWith('.svg') || lowerMime === 'image/svg+xml') {
    return { mime: 'image/svg+xml', label: 'SVG', isHeic: false, isSvg: true }
  }

  const guessed = lowerMime.startsWith('image/')
    ? lowerMime
    : guessMimeFromName(filename)
  return {
    mime: guessed,
    label: mimeToShortLabel(guessed),
    isHeic: false,
    isSvg: false,
  }
}

/**
 * Counts image descriptor blocks in a GIF87a/GIF89a byte stream to detect
 * animated GIFs quickly without full LZW decompression.
 */
export function countGifFramesFast(bytes: Uint8Array): number {
  if (bytes.length < 14) return 0
  const sig = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5],
  )
  if (sig !== 'GIF87a' && sig !== 'GIF89a') return 0

  const packed = bytes[10]
  const hasGlobalCT = (packed & 0x80) !== 0
  const globalCTSize = 1 << ((packed & 0x07) + 1)
  let pos = 13 + (hasGlobalCT ? globalCTSize * 3 : 0)
  let frames = 0
  const maxIterations = 200_000
  let iter = 0

  const skipSubBlocks = () => {
    while (pos < bytes.length && iter++ < maxIterations) {
      const size = bytes[pos++]
      if (size === 0) break
      pos += size
    }
  }

  while (pos < bytes.length && iter++ < maxIterations) {
    const introducer = bytes[pos++]
    if (introducer === 0x3b) break // Trailer
    if (introducer === 0x2c) {
      // Image Descriptor
      frames++
      if (pos + 9 > bytes.length) break
      const imgPacked = bytes[pos + 8]
      pos += 9
      if ((imgPacked & 0x80) !== 0) {
        const localCTSize = 1 << ((imgPacked & 0x07) + 1)
        pos += localCTSize * 3
      }
      if (pos >= bytes.length) break
      pos++ // LZW minimum code size
      skipSubBlocks()
    } else if (introducer === 0x21) {
      // Extension
      if (pos >= bytes.length) break
      pos++ // extension label
      skipSubBlocks()
    } else {
      break
    }
  }

  return frames
}

/**
 * Checks WebP RIFF VP8X animation flag (bit 1 of byte 20) to detect animated WebP.
 */
export function isAnimatedWebpBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 21) return false
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15])
  if (riff !== 'RIFF' || webp !== 'WEBP' || chunk !== 'VP8X') return false
  return (bytes[20] & 0x02) !== 0
}

/**
 * Parses an SVG string's intrinsic pixel dimensions cleanly, honoring explicit
 * numeric width/height attributes first and falling back to viewBox so
 * non-square viewBox-only SVGs never get stretched to 512x512.
 */
export function parseSvgIntrinsicSize(svgText: string): {
  width: number
  height: number
  valid: boolean
} {
  const parsePx = (raw: string | null): number => {
    if (!raw) return NaN
    const m = raw.trim().match(/^(\d+(?:\.\d+)?|\.\d+)(?:px)?$/i)
    if (!m) return NaN
    const v = parseFloat(m[1])
    return Number.isFinite(v) && v > 0 ? v : NaN
  }

  const parseViewBox = (raw: string | null): { w: number; h: number } | null => {
    if (!raw) return null
    const parts = raw
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (
      parts.length === 4 &&
      Number.isFinite(parts[2]) &&
      parts[2] > 0 &&
      Number.isFinite(parts[3]) &&
      parts[3] > 0
    ) {
      return { w: parts[2], h: parts[3] }
    }
    return null
  }

  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml')
      const parseError = doc.querySelector('parsererror')
      const svgEl = doc.querySelector('svg')
      if (parseError || !svgEl) {
        return { width: 512, height: 512, valid: false }
      }
      const wAttr = parsePx(svgEl.getAttribute('width'))
      const hAttr = parsePx(svgEl.getAttribute('height'))
      const vb = parseViewBox(svgEl.getAttribute('viewBox'))

      if (Number.isFinite(wAttr) && Number.isFinite(hAttr)) {
        return {
          width: Math.max(1, Math.round(wAttr)),
          height: Math.max(1, Math.round(hAttr)),
          valid: true,
        }
      }
      if (vb) {
        if (Number.isFinite(wAttr)) {
          return {
            width: Math.max(1, Math.round(wAttr)),
            height: Math.max(1, Math.round((wAttr * vb.h) / vb.w)),
            valid: true,
          }
        }
        if (Number.isFinite(hAttr)) {
          return {
            width: Math.max(1, Math.round((hAttr * vb.w) / vb.h)),
            height: Math.max(1, Math.round(hAttr)),
            valid: true,
          }
        }
        return {
          width: Math.max(1, Math.round(vb.w)),
          height: Math.max(1, Math.round(vb.h)),
          valid: true,
        }
      }
      return { width: 512, height: 512, valid: true }
    } catch {
      return { width: 512, height: 512, valid: false }
    }
  }

  // Node / non-DOM fallback (also used in tests)
  const vbMatch = svgText.match(/viewBox\s*=\s*["']([^"']+)["']/i)
  const wMatch = svgText.match(/\bwidth\s*=\s*["']([^"']+)["']/i)
  const hMatch = svgText.match(/\bheight\s*=\s*["']([^"']+)["']/i)
  const wAttr = parsePx(wMatch?.[1] ?? null)
  const hAttr = parsePx(hMatch?.[1] ?? null)
  const vb = parseViewBox(vbMatch?.[1] ?? null)

  if (!/<svg\b/i.test(svgText)) {
    return { width: 512, height: 512, valid: false }
  }
  if (Number.isFinite(wAttr) && Number.isFinite(hAttr)) {
    return { width: Math.max(1, Math.round(wAttr)), height: Math.max(1, Math.round(hAttr)), valid: true }
  }
  if (vb) {
    return { width: Math.max(1, Math.round(vb.w)), height: Math.max(1, Math.round(vb.h)), valid: true }
  }
  return { width: 512, height: 512, valid: true }
}

/**
 * Prepares an SVG string with explicit pixel width/height and viewBox so
 * browser rasterization stays crisp at arbitrary target dimensions (e.g. 4x).
 */
export function prepareSvgForRasterization(
  svgText: string,
  targetW: number,
  targetH: number,
  intrinsicW: number,
  intrinsicH: number,
): string {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
    return svgText
  }
  try {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml')
    const svgEl = doc.querySelector('svg')
    if (!svgEl || doc.querySelector('parsererror')) return svgText

    if (!svgEl.getAttribute('xmlns')) {
      svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    }
    if (!svgEl.getAttribute('viewBox')) {
      svgEl.setAttribute('viewBox', `0 0 ${intrinsicW} ${intrinsicH}`)
    }
    svgEl.setAttribute('width', String(targetW))
    svgEl.setAttribute('height', String(targetH))
    return new XMLSerializer().serializeToString(svgEl)
  } catch {
    return svgText
  }
}

/**
 * Samples a decoded image on a small offscreen canvas to determine if any pixel
 * has transparency (alpha < 255). Safe against tainted canvases.
 */
export function detectImageHasAlpha(img: HTMLImageElement): boolean {
  try {
    const natW = img.naturalWidth || img.width || 1
    const natH = img.naturalHeight || img.height || 1
    const scale = Math.min(1, 128 / Math.max(natW, natH))
    const sw = Math.max(1, Math.round(natW * scale))
    const sh = Math.max(1, Math.round(natH * scale))
    const canvas = document.createElement('canvas')
    canvas.width = sw
    canvas.height = sh
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false
    ctx.clearRect(0, 0, sw, sh)
    ctx.drawImage(img, 0, 0, sw, sh)
    const { data } = ctx.getImageData(0, 0, sw, sh)
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true
    }
    return false
  } catch {
    return false
  }
}

/**
 * Decodes any supported image file — including PNG, JPEG, WebP, AVIF, GIF, BMP,
 * ICO, SVG (with accurate viewBox dimensions), and Apple HEIC/HEIF (via local WASM).
 */
export async function decodeConvertibleImage(
  file: File,
): Promise<DecodedSourceImage> {
  if (file.size <= 0) {
    throw new Error(`Empty file: ${file.name}`)
  }

  const headSlice = file.slice(0, Math.min(file.size, 65536))
  const headBytes = new Uint8Array(await headSlice.arrayBuffer())
  const detected = detectFormatFromBytes(headBytes, file.name, file.type)

  // 1) SVG path: parse intrinsic size cleanly & prepare crisp preview load
  if (detected.isSvg) {
    const svgText = await file.text()
    const parsed = parseSvgIntrinsicSize(svgText)
    if (!parsed.valid) {
      throw new Error(`Invalid SVG markup: ${file.name}`)
    }
    // Keep initial preview <img> within safe bounds so huge viewBox SVGs never fail decode
    const previewScale = Math.min(1, 2048 / Math.max(parsed.width, parsed.height))
    const previewW = Math.max(1, Math.round(parsed.width * previewScale))
    const previewH = Math.max(1, Math.round(parsed.height * previewScale))
    const normalizedSvg = prepareSvgForRasterization(
      svgText,
      previewW,
      previewH,
      parsed.width,
      parsed.height,
    )
    const svgBlob = new Blob([normalizedSvg], { type: 'image/svg+xml;charset=utf-8' })
    const svgFile = new File([svgBlob], file.name, {
      type: 'image/svg+xml',
      lastModified: file.lastModified,
    })
    const loaded = await loadImageFromFile(svgFile)
    // Preserve true original file metadata & intrinsic SVG dimensions
    const fixedLoaded: LoadedImage = {
      ...loaded,
      file,
      name: file.name,
      size: file.size,
      type: 'image/svg+xml',
      width: parsed.width,
      height: parsed.height,
    }
    const hasAlpha = detectImageHasAlpha(fixedLoaded.element)
    return {
      loaded: fixedLoaded,
      sourceFormatLabel: 'SVG',
      detectedMime: 'image/svg+xml',
      hasAlpha,
      isSvg: true,
      svgText,
      isHeic: false,
      isAnimated: false,
      frameCount: 0,
    }
  }

  // 2) HEIC / HEIF path: decode locally via heic-to WASM into PNG so lossless pixels are preserved
  if (detected.isHeic) {
    const { heicTo } = await import('heic-to')
    const decodedPng = await heicTo({
      blob: file,
      type: 'image/png',
    })
    const decodedFile = new File([decodedPng], file.name, {
      type: 'image/png',
      lastModified: file.lastModified,
    })
    const loaded = await loadImageFromFile(decodedFile)
    const fixedLoaded: LoadedImage = {
      ...loaded,
      file,
      name: file.name,
      size: file.size,
      type: 'image/heic',
    }
    const hasAlpha = detectImageHasAlpha(fixedLoaded.element)
    return {
      loaded: fixedLoaded,
      sourceFormatLabel: 'HEIC',
      detectedMime: 'image/heic',
      hasAlpha,
      isSvg: false,
      svgText: null,
      isHeic: true,
      isAnimated: false,
      frameCount: 0,
    }
  }

  // 3) Standard browser-decodable image path (with HEIC fallback if native decode fails)
  let loaded: LoadedImage
  try {
    loaded = await loadImageFromFile(file)
  } catch (nativeErr) {
    // Some misnamed HEIC files might fail header checks or native decode; check with heic-to
    try {
      const { isHeic, heicTo } = await import('heic-to')
      if (await isHeic(file)) {
        const decodedPng = await heicTo({ blob: file, type: 'image/png' })
        const decodedFile = new File([decodedPng], file.name, {
          type: 'image/png',
          lastModified: file.lastModified,
        })
        const heicLoaded = await loadImageFromFile(decodedFile)
        const fixedLoaded: LoadedImage = {
          ...heicLoaded,
          file,
          name: file.name,
          size: file.size,
          type: 'image/heic',
        }
        return {
          loaded: fixedLoaded,
          sourceFormatLabel: 'HEIC',
          detectedMime: 'image/heic',
          hasAlpha: detectImageHasAlpha(fixedLoaded.element),
          isSvg: false,
          svgText: null,
          isHeic: true,
          isAnimated: false,
          frameCount: 0,
        }
      }
    } catch {
      // fall through and rethrow original decode error
    }
    throw nativeErr
  }

  // Check animated GIF or animated WebP
  let frameCount = 0
  let isAnimated = false
  if (detected.mime === 'image/gif') {
    const fullBytes =
      file.size <= 65536
        ? headBytes
        : new Uint8Array(await file.arrayBuffer())
    frameCount = countGifFramesFast(fullBytes)
    isAnimated = frameCount > 1
  } else if (detected.mime === 'image/webp') {
    isAnimated = isAnimatedWebpBytes(headBytes)
  }

  const fixedLoaded: LoadedImage = {
    ...loaded,
    type: detected.mime || loaded.type,
  }
  const hasAlpha =
    detected.mime === 'image/jpeg' || detected.mime === 'image/bmp'
      ? false
      : detectImageHasAlpha(fixedLoaded.element)

  return {
    loaded: fixedLoaded,
    sourceFormatLabel: detected.label,
    detectedMime: detected.mime,
    hasAlpha,
    isSvg: false,
    svgText: null,
    isHeic: false,
    isAnimated,
    frameCount,
  }
}

/**
 * Computes safe output dimensions with browser-safe edge and total pixel caps
 * so huge images * 4x never silently produce blank canvases or OOM crashes.
 */
export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  resizeMode: ResizeMode,
  scale: number,
  maxEdge: number,
  maxPixels: number = getMaxCanvasPixels(),
): {
  width: number
  height: number
  clamped: boolean
  clampedReason: 'edge' | 'pixels' | null
} {
  const safeSrcW = Math.max(1, Math.round(Number.isFinite(srcWidth) && srcWidth > 0 ? srcWidth : 1))
  const safeSrcH = Math.max(1, Math.round(Number.isFinite(srcHeight) && srcHeight > 0 ? srcHeight : 1))

  let desiredW = safeSrcW
  let desiredH = safeSrcH

  if (resizeMode === 'scale') {
    const safeScale = Number.isFinite(scale) && scale > 0 ? Math.min(8, Math.max(0.05, scale)) : 1
    desiredW = Math.max(1, Math.round(safeSrcW * safeScale))
    desiredH = Math.max(1, Math.round(safeSrcH * safeScale))
  } else if (resizeMode === 'maxEdge' && Number.isFinite(maxEdge) && maxEdge > 0) {
    const cap = Math.max(16, Math.round(maxEdge))
    const longest = Math.max(safeSrcW, safeSrcH)
    if (longest > cap) {
      const ratio = cap / longest
      desiredW = Math.max(1, Math.round(safeSrcW * ratio))
      desiredH = Math.max(1, Math.round(safeSrcH * ratio))
    }
  }

  let clamped = false
  let clampedReason: 'edge' | 'pixels' | null = null

  if (desiredW > MAX_CANVAS_EDGE || desiredH > MAX_CANVAS_EDGE) {
    const ratio = Math.min(MAX_CANVAS_EDGE / desiredW, MAX_CANVAS_EDGE / desiredH)
    desiredW = Math.max(1, Math.floor(desiredW * ratio))
    desiredH = Math.max(1, Math.floor(desiredH * ratio))
    clamped = true
    clampedReason = 'edge'
  }

  if (desiredW * desiredH > maxPixels) {
    const ratio = Math.sqrt(maxPixels / (desiredW * desiredH))
    desiredW = Math.max(1, Math.floor(desiredW * ratio))
    desiredH = Math.max(1, Math.floor(desiredH * ratio))
    clamped = true
    clampedReason = 'pixels'
  }

  return {
    width: desiredW,
    height: desiredH,
    clamped,
    clampedReason,
  }
}

async function loadSvgElementAtSize(
  svgText: string,
  targetW: number,
  targetH: number,
  intrinsicW: number,
  intrinsicH: number,
): Promise<{ element: HTMLImageElement; cleanup: () => void }> {
  const prepared = prepareSvgForRasterization(
    svgText,
    targetW,
    targetH,
    intrinsicW,
    intrinsicH,
  )
  const blob = new Blob([prepared], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const element = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to rasterize SVG at target size'))
      img.src = url
    })
    return {
      element,
      cleanup: () => URL.revokeObjectURL(url),
    }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  }
}

/**
 * Encodes a static canvas into an indexed-color GIF using `gifenc`.
 * Supports 1-bit transparency when alpha pixels exist and flattening is off.
 */
async function encodeStaticGifFromCanvas(
  canvas: HTMLCanvasElement,
  options: { maxColors: number; preserveAlpha: boolean; matteColor: string },
): Promise<Blob> {
  const width = canvas.width
  const height = canvas.height
  const work = document.createElement('canvas')
  work.width = width
  work.height = height
  const ctx = work.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  if (!options.preserveAlpha) {
    ctx.fillStyle = options.matteColor
    ctx.fillRect(0, 0, width, height)
  } else {
    ctx.clearRect(0, 0, width, height)
  }
  ctx.drawImage(canvas, 0, 0)

  const { data } = ctx.getImageData(0, 0, width, height)
  let hasTransparentPixels = false
  if (options.preserveAlpha) {
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 128) {
        hasTransparentPixels = true
        data[i] = 0
      } else {
        data[i] = 255
      }
    }
  }

  const gifencMod = await import('gifenc')
  const gifenc =
    (gifencMod as unknown as { default?: typeof gifencMod }).default ?? gifencMod
  const { GIFEncoder, applyPalette, quantize } = gifenc

  const maxColors = Math.max(16, Math.min(256, Math.round(options.maxColors)))
  const gif = GIFEncoder()

  if (hasTransparentPixels) {
    const palette = quantize(data, maxColors, {
      format: 'rgba4444',
      oneBitAlpha: true,
    })
    const index = applyPalette(data, palette, 'rgba4444')
    const transparentIndex = palette.findIndex(
      (c: number[]) => c.length >= 4 && c[3] === 0,
    )
    gif.writeFrame(index, width, height, {
      palette,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
    })
  } else {
    const palette = quantize(data, maxColors, { format: 'rgb444' })
    const index = applyPalette(data, palette, 'rgb444')
    gif.writeFrame(index, width, height, { palette })
  }

  gif.finish()
  const out = gif.bytesView()
  return new Blob([new Uint8Array(out)], { type: 'image/gif' })
}

/**
 * Encodes a multi-size ICO container with user-selected sizes and fit mode.
 */
async function encodeCustomIcoFromSource(
  drawSource: HTMLImageElement,
  srcW: number,
  srcH: number,
  options: {
    sizes: readonly number[]
    fit: IcoFitMode
    flattenAlpha: boolean
    matteColor: string
    resampling: ResamplingQuality
    svgText: string | null
  },
): Promise<{ blob: Blob; sizesUsed: number[] }> {
  const normalizedSizes = Array.from(
    new Set(
      options.sizes
        .map((s) => Math.round(s))
        .filter((s) => Number.isFinite(s) && s >= 16 && s <= 256),
    ),
  ).sort((a, b) => a - b)

  const sizesUsed = normalizedSizes.length > 0 ? normalizedSizes : [16, 32, 48]
  const frames: HTMLCanvasElement[] = []

  for (const size of sizesUsed) {
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')

    if (options.flattenAlpha) {
      ctx.fillStyle = options.matteColor
      ctx.fillRect(0, 0, size, size)
    } else {
      ctx.clearRect(0, 0, size, size)
    }

    ctx.imageSmoothingEnabled = options.resampling !== 'pixelated'
    if (ctx.imageSmoothingEnabled) {
      ctx.imageSmoothingQuality = 'high'
    }

    const ratio =
      options.fit === 'cover'
        ? Math.max(size / Math.max(1, srcW), size / Math.max(1, srcH))
        : Math.min(size / Math.max(1, srcW), size / Math.max(1, srcH))
    const dw = Math.max(1, Math.round(srcW * ratio))
    const dh = Math.max(1, Math.round(srcH * ratio))
    const dx = Math.round((size - dw) / 2)
    const dy = Math.round((size - dh) / 2)

    if (options.svgText) {
      const svgFrame = await loadSvgElementAtSize(
        options.svgText,
        dw,
        dh,
        srcW,
        srcH,
      )
      try {
        ctx.drawImage(svgFrame.element, dx, dy, dw, dh)
      } finally {
        svgFrame.cleanup()
      }
    } else {
      ctx.drawImage(drawSource, dx, dy, dw, dh)
    }

    frames.push(c)
  }

  const blob = await encodeIcoFromCanvases(frames)
  return { blob, sizesUsed }
}

/**
 * Converts a decoded image according to the full ConversionOptions.
 * Guarantees crisp SVG rasterization, safe canvas clamping, matte flattening,
 * verified output MIME, and custom ICO/GIF encoding.
 */
export async function convertDecodedImage(
  source: DecodedSourceImage,
  options: ConversionOptions,
): Promise<ConversionResult> {
  const safeMatte = normalizeHexColor(options.matteColor, '#FFFFFF')
  const formatMeta = CONVERTER_FORMAT_META[options.format]

  // Optional passthrough if user explicitly enabled keeping unchanged same-format files
  if (
    options.keepOriginalIfSameFormat &&
    !source.isSvg &&
    !source.isHeic &&
    options.format !== 'image/x-icon' &&
    !options.flattenAlpha &&
    normalizeMime(source.detectedMime) === normalizeMime(options.format) &&
    ((options.resizeMode === 'scale' && Math.abs(options.scale - 1) < 1e-6) ||
      (options.resizeMode === 'maxEdge' &&
        (options.maxEdge <= 0 ||
          Math.max(source.loaded.width, source.loaded.height) <= options.maxEdge)))
  ) {
    return {
      blob: source.loaded.file,
      width: source.loaded.width,
      height: source.loaded.height,
      actualMime: options.format,
      actualExt: formatMeta.ext,
      formatLabel: formatMeta.label,
      clamped: false,
      clampedReason: null,
      keptOriginal: true,
      icoSizesUsed: null,
    }
  }

  // ICO has its own dedicated multi-size container pipeline
  if (options.format === 'image/x-icon') {
    const { blob, sizesUsed } = await encodeCustomIcoFromSource(
      source.loaded.element,
      source.loaded.width,
      source.loaded.height,
      {
        sizes: options.icoSizes,
        fit: options.icoFit,
        flattenAlpha: options.flattenAlpha,
        matteColor: safeMatte,
        resampling: options.resampling,
        svgText: source.svgText,
      },
    )
    const maxIcoSize = sizesUsed[sizesUsed.length - 1] ?? 48
    return {
      blob,
      width: maxIcoSize,
      height: maxIcoSize,
      actualMime: 'image/x-icon',
      actualExt: 'ico',
      formatLabel: 'ICO',
      clamped: false,
      clampedReason: null,
      keptOriginal: false,
      icoSizesUsed: sizesUsed,
    }
  }

  const dims = computeTargetDimensions(
    source.loaded.width,
    source.loaded.height,
    options.resizeMode,
    options.scale,
    options.maxEdge,
  )

  const canvas = document.createElement('canvas')
  canvas.width = dims.width
  canvas.height = dims.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  const shouldFlatten = !formatMeta.supportsAlpha || options.flattenAlpha
  if (shouldFlatten) {
    ctx.fillStyle = safeMatte
    ctx.fillRect(0, 0, dims.width, dims.height)
  } else {
    ctx.clearRect(0, 0, dims.width, dims.height)
  }

  ctx.imageSmoothingEnabled = options.resampling !== 'pixelated'
  if (ctx.imageSmoothingEnabled) {
    ctx.imageSmoothingQuality = 'high'
  }

  // Vector-sharp SVG re-rasterization whenever target size differs from preview element size
  const natW = source.loaded.element.naturalWidth || source.loaded.width
  const natH = source.loaded.element.naturalHeight || source.loaded.height
  if (
    source.isSvg &&
    source.svgText &&
    (dims.width !== natW || dims.height !== natH)
  ) {
    const sharp = await loadSvgElementAtSize(
      source.svgText,
      dims.width,
      dims.height,
      source.loaded.width,
      source.loaded.height,
    )
    try {
      ctx.drawImage(sharp.element, 0, 0, dims.width, dims.height)
    } finally {
      sharp.cleanup()
    }
  } else {
    ctx.drawImage(source.loaded.element, 0, 0, dims.width, dims.height)
  }

  let blob: Blob
  if (options.format === 'image/gif') {
    blob = await encodeStaticGifFromCanvas(canvas, {
      maxColors: options.gifMaxColors,
      preserveAlpha: !shouldFlatten,
      matteColor: safeMatte,
    })
  } else {
    blob = await canvasToBlob(
      canvas,
      options.format,
      Math.max(0.05, Math.min(1, options.quality / 100)),
      safeMatte,
    )
  }

  const actualFmt = mimeToConverterFormat(blob.type, options.format)
  const actualMeta = CONVERTER_FORMAT_META[actualFmt]

  return {
    blob,
    width: dims.width,
    height: dims.height,
    actualMime: blob.type || actualFmt,
    actualExt: actualMeta.ext,
    formatLabel: actualMeta.label,
    clamped: dims.clamped,
    clampedReason: dims.clampedReason,
    keptOriginal: false,
    icoSizesUsed: null,
  }
}

export function sanitizeFilenameSegment(raw: string): string {
  return raw.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim()
}

/**
 * Computes deterministic, case-insensitively deduplicated output filenames for
 * an entire batch, preserving multi-dot stems (only stripping the final extension).
 */
export function buildBatchFilenames(
  items: ReadonlyArray<{ id: string; sourceName: string; ext: string }>,
  naming: NamingOptions,
): Map<string, string> {
  const result = new Map<string, string>()
  const usedLower = new Map<string, number>()
  const padWidth = Math.max(2, String(items.length).length)
  const cleanPrefix = sanitizeFilenameSegment(naming.prefix)
  const cleanSuffix = sanitizeFilenameSegment(naming.suffix)

  items.forEach((item, index) => {
    const rawStem = item.sourceName.replace(/\.[^.]+$/, '') || 'image'
    const cleanStem = sanitizeFilenameSegment(rawStem) || 'image'
    const seqPrefix = naming.addSequence
      ? `${String(index + 1).padStart(padWidth, '0')}_`
      : ''
    const cleanExt = item.ext.replace(/^\./, '')
    const finalExt = naming.lowercaseExt ? cleanExt.toLowerCase() : cleanExt
    const baseName = `${seqPrefix}${cleanPrefix}${cleanStem}${cleanSuffix}`
    const candidate = `${baseName}.${finalExt}`
    const lowerKey = candidate.toLowerCase()

    const prevCount = usedLower.get(lowerKey) ?? 0
    if (prevCount === 0) {
      usedLower.set(lowerKey, 1)
      result.set(item.id, candidate)
    } else {
      let seq = prevCount + 1
      let unique = `${baseName}_${seq}.${finalExt}`
      while (usedLower.has(unique.toLowerCase())) {
        seq++
        unique = `${baseName}_${seq}.${finalExt}`
      }
      usedLower.set(lowerKey, seq)
      usedLower.set(unique.toLowerCase(), 1)
      result.set(item.id, unique)
    }
  })

  return result
}

/**
 * Extracts the largest embedded PNG frame from a PNG-in-ICO buffer (if present).
 */
export async function extractLargestPngFromIco(icoBlob: Blob): Promise<Blob | null> {
  try {
    const ab = await icoBlob.arrayBuffer()
    const view = new DataView(ab)
    if (ab.byteLength < 22) return null
    const reserved = view.getUint16(0, true)
    const type = view.getUint16(2, true)
    const count = view.getUint16(4, true)
    if (reserved !== 0 || type !== 1 || count <= 0) return null

    let bestSize = -1
    let bestSlice: Uint8Array | null = null
    for (let i = 0; i < count; i++) {
      const entry = 6 + i * 16
      if (entry + 16 > ab.byteLength) break
      const rawW = view.getUint8(entry)
      const rawH = view.getUint8(entry + 1)
      const w = rawW === 0 ? 256 : rawW
      const h = rawH === 0 ? 256 : rawH
      const byteSize = view.getUint32(entry + 8, true)
      const offset = view.getUint32(entry + 12, true)
      if (byteSize < 8 || offset + byteSize > ab.byteLength) continue
      const slice = new Uint8Array(ab, offset, byteSize)
      // Verify PNG magic signature
      if (
        slice[0] === 0x89 &&
        slice[1] === 0x50 &&
        slice[2] === 0x4e &&
        slice[3] === 0x47
      ) {
        const area = w * h
        if (area > bestSize) {
          bestSize = area
          bestSlice = slice
        }
      }
    }
    return bestSlice ? new Blob([new Uint8Array(bestSlice)], { type: 'image/png' }) : null
  } catch {
    return null
  }
}

/**
 * Safari-safe clipboard image copy: converts any converted blob to PNG inside a
 * Promise passed synchronously to ClipboardItem within the user's click gesture.
 */
export async function copyImageBlobToClipboard(blob: Blob): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Clipboard image copy is not supported in this browser')
  }

  const pngPromise: Promise<Blob> = (async () => {
    const normMime = normalizeMime(blob.type)
    if (normMime === 'image/png') {
      return blob
    }
    if (normMime === 'image/x-icon') {
      const extracted = await extractLargestPngFromIco(blob)
      if (extracted) return extracted
    }
    const url = URL.createObjectURL(blob)
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('Failed to decode image for clipboard'))
        el.src = url
      })
      const w = Math.max(1, img.naturalWidth || img.width || 1)
      const h = Math.max(1, img.naturalHeight || img.height || 1)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas 2D context unavailable')
      ctx.drawImage(img, 0, 0, w, h)
      const png = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      )
      if (!png) throw new Error('PNG clipboard encoding failed')
      return png
    } finally {
      URL.revokeObjectURL(url)
    }
  })()

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngPromise })])
}

export function revokeDecodedSourceImage(
  source: DecodedSourceImage | null | undefined,
): void {
  if (source?.loaded) {
    revokeLoadedImage(source.loaded)
  }
}
