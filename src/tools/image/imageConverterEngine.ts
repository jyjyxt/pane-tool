import {
  decodeBytesToPngBlobWithCodecWorker,
  encodeCanvasWithCodecWorker,
  type CodecWorkerDecodeFormat,
  type CodecWorkerEncodeFormat,
} from './imageCodecClient'
import {
  FORMAT_META,
  canvasToBlob,
  encodeIcoFromCanvases,
  guessMimeFromName,
  loadImageFromFile,
  revokeLoadedImage,
} from './imageUtils'
import type { LoadedImage, OutputImageFormat } from './imageUtils'
import {
  decodeBytesWithMagick,
  encodeCanvasWithMagick,
  type MagickFormatName,
} from './magickWasmDriver'

export type ConverterOutputFormat =
  | OutputImageFormat
  | 'image/gif'
  | 'image/jxl'
  | 'image/tiff'
  | 'image/vnd.adobe.photoshop'
  | 'image/qoi'
  | 'image/jp2'
  | 'image/x-tga'
  | 'image/vnd-ms.dds'
  | 'image/x-pcx'
  | 'image/x-win-bitmap'
  | 'image/x-portable-pixmap'
  | 'image/vnd.radiance'
  | 'image/x-exr'
  | 'application/pdf'

export type ConverterFormatCategory = 'web' | 'design' | 'icon'
export type ConverterFormatEngine = 'native' | 'hybrid' | 'wasm'

export type ResizeMode = 'scale' | 'maxEdge'
export type IcoFitMode = 'contain' | 'cover'
export type ResamplingQuality = 'smooth' | 'pixelated'

export const ALL_CONVERTER_FORMATS: readonly ConverterOutputFormat[] = [
  // Web & Modern (6)
  'image/webp',
  'image/avif',
  'image/jxl',
  'image/png',
  'image/jpeg',
  'image/gif',
  // Design, Print & Game Assets (8)
  'image/vnd.adobe.photoshop',
  'image/tiff',
  'image/bmp',
  'image/qoi',
  'image/jp2',
  'image/x-tga',
  'image/vnd-ms.dds',
  'image/x-pcx',
  // Icons, 3D/HDR & Document (6)
  'image/x-icon',
  'image/x-win-bitmap',
  'application/pdf',
  'image/x-exr',
  'image/vnd.radiance',
  'image/x-portable-pixmap',
]

export const DEFAULT_WHEEL_FORMATS: readonly ConverterOutputFormat[] = [
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/avif',
  'image/jxl',
  'image/gif',
  'image/x-icon',
]

export const CONVERTER_ACCEPT_STRING =
  '.heic,.heif,.svg,.ico,.cur,.bmp,.webp,.avif,.jxl,.png,.jpg,.jpeg,.jfif,.gif,.tif,.tiff,.psd,.psb,.tga,.dds,.pcx,.ppm,.pgm,.pbm,.qoi,.jp2,.j2k,.hdr,.exr,image/heic,image/heif,image/svg+xml,image/*'

export function isConvertibleImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|jfif|webp|avif|jxl|gif|bmp|svg|ico|cur|heic|heif|tiff?|psd|psb|tga|dds|pcx|p[pgb]m|qoi|jp2|j2k|hdr|exr)$/i.test(
      file.name,
    )
  )
}

export const ICO_SIZE_CHOICES = [16, 32, 48, 64, 128, 256] as const

export interface ConverterFormatMetaItem {
  label: string
  ext: string
  lossy: boolean
  supportsAlpha: boolean
  category: ConverterFormatCategory
  engine: ConverterFormatEngine
  magickFormat?: MagickFormatName
  browserPreviewable: boolean
}

export const CONVERTER_FORMAT_META: Record<
  ConverterOutputFormat,
  ConverterFormatMetaItem
> = {
  'image/webp': {
    ...FORMAT_META['image/webp'],
    category: 'web',
    engine: 'hybrid',
    magickFormat: 'WebP',
    browserPreviewable: true,
  },
  'image/avif': {
    ...FORMAT_META['image/avif'],
    category: 'web',
    engine: 'hybrid',
    magickFormat: 'Avif',
    browserPreviewable: true,
  },
  'image/jxl': {
    label: 'JXL',
    ext: 'jxl',
    lossy: true,
    supportsAlpha: true,
    category: 'web',
    engine: 'wasm',
    magickFormat: 'Jxl',
    browserPreviewable: false,
  },
  'image/png': {
    ...FORMAT_META['image/png'],
    category: 'web',
    engine: 'native',
    browserPreviewable: true,
  },
  'image/jpeg': {
    ...FORMAT_META['image/jpeg'],
    category: 'web',
    engine: 'native',
    browserPreviewable: true,
  },
  'image/gif': {
    label: 'GIF',
    ext: 'gif',
    lossy: false,
    supportsAlpha: true,
    category: 'web',
    engine: 'native',
    browserPreviewable: true,
  },
  'image/tiff': {
    label: 'TIFF',
    ext: 'tiff',
    lossy: false,
    supportsAlpha: true,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Tiff',
    browserPreviewable: false,
  },
  'image/vnd.adobe.photoshop': {
    label: 'PSD',
    ext: 'psd',
    lossy: false,
    supportsAlpha: true,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Psd',
    browserPreviewable: false,
  },
  'image/bmp': {
    ...FORMAT_META['image/bmp'],
    category: 'design',
    engine: 'native',
    browserPreviewable: true,
  },
  'image/qoi': {
    label: 'QOI',
    ext: 'qoi',
    lossy: false,
    supportsAlpha: true,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Qoi',
    browserPreviewable: false,
  },
  'image/jp2': {
    label: 'JP2',
    ext: 'jp2',
    lossy: true,
    supportsAlpha: true,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Jp2',
    browserPreviewable: false,
  },
  'image/x-tga': {
    label: 'TGA',
    ext: 'tga',
    lossy: false,
    supportsAlpha: true,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Tga',
    browserPreviewable: false,
  },
  'image/vnd-ms.dds': {
    label: 'DDS',
    ext: 'dds',
    lossy: false,
    supportsAlpha: true,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Dds',
    browserPreviewable: false,
  },
  'image/x-pcx': {
    label: 'PCX',
    ext: 'pcx',
    lossy: false,
    supportsAlpha: false,
    category: 'design',
    engine: 'wasm',
    magickFormat: 'Pcx',
    browserPreviewable: false,
  },
  'image/x-icon': {
    ...FORMAT_META['image/x-icon'],
    category: 'icon',
    engine: 'native',
    browserPreviewable: true,
  },
  'image/x-win-bitmap': {
    label: 'CUR',
    ext: 'cur',
    lossy: false,
    supportsAlpha: true,
    category: 'icon',
    engine: 'wasm',
    magickFormat: 'Cur',
    browserPreviewable: false,
  },
  'image/x-portable-pixmap': {
    label: 'PPM',
    ext: 'ppm',
    lossy: false,
    supportsAlpha: false,
    category: 'icon',
    engine: 'wasm',
    magickFormat: 'Ppm',
    browserPreviewable: false,
  },
  'image/vnd.radiance': {
    label: 'HDR',
    ext: 'hdr',
    lossy: false,
    supportsAlpha: false,
    category: 'icon',
    engine: 'wasm',
    magickFormat: 'Hdr',
    browserPreviewable: false,
  },
  'image/x-exr': {
    label: 'EXR',
    ext: 'exr',
    lossy: false,
    supportsAlpha: true,
    category: 'icon',
    engine: 'wasm',
    magickFormat: 'Exr',
    browserPreviewable: false,
  },
  'application/pdf': {
    label: 'PDF',
    ext: 'pdf',
    lossy: false,
    supportsAlpha: false,
    category: 'icon',
    engine: 'wasm',
    magickFormat: 'Pdf',
    browserPreviewable: false,
  },
}

export interface DecodedSourceImage {
  loaded: LoadedImage
  sourceFormatLabel: string
  detectedMime: string
  claimedExt: string | null
  extensionMismatch: boolean
  hasExifMetadata: boolean
  hasAlpha: boolean
  isSvg: boolean
  svgText: string | null
  isHeic: boolean
  isAnimated: boolean
  frameCount: number
  decodedViaWasm?: boolean
}

export type ConverterDemoKind = 'fake-jpg' | 'vector-svg' | 'photo-detail'

export interface ConversionOptions {
  format: ConverterOutputFormat
  quality: number // 1..100
  targetMaxKb?: number // optional max file size cap in KB (0 / undefined = disabled)
  autoDownscaleForTarget?: boolean // allow shrinking dimensions when quality alone cannot meet targetMaxKb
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
  nativeWebpSupported?: boolean
  nativeAvifSupported?: boolean
}

export interface ConversionResult {
  blob: Blob
  previewBlob: Blob | null
  width: number
  height: number
  actualMime: string
  actualExt: string
  formatLabel: string
  clamped: boolean
  clampedReason: 'edge' | 'pixels' | null
  keptOriginal: boolean
  icoSizesUsed: number[] | null
  usedWasm: boolean
  qualityUsed?: number | null
  targetMet?: boolean
  targetMissed?: boolean
  autoDownscaled?: boolean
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
  if (Object.prototype.hasOwnProperty.call(CONVERTER_FORMAT_META, n)) {
    return n as ConverterOutputFormat
  }
  return fallback
}

export function mimeToShortLabel(mime: string | undefined | null): string {
  const n = normalizeMime(mime)
  if (Object.prototype.hasOwnProperty.call(CONVERTER_FORMAT_META, n)) {
    return CONVERTER_FORMAT_META[n as ConverterOutputFormat].label
  }
  if (n === 'image/svg+xml') return 'SVG'
  if (n === 'image/heic' || n === 'image/heif') return 'HEIC'
  if (n === 'image/x-exr') return 'EXR'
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

  // CUR: 00 00 02 00
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x02 &&
    bytes[3] === 0x00
  ) {
    return { mime: 'image/x-win-bitmap', label: 'CUR', isHeic: false, isSvg: false }
  }

  // TIFF: II*\0 (little-endian) or MM\0* (big-endian)
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
  ) {
    return { mime: 'image/tiff', label: 'TIFF', isHeic: false, isSvg: false }
  }

  // PSD / PSB: '8BPS'
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x38 &&
    bytes[1] === 0x42 &&
    bytes[2] === 0x50 &&
    bytes[3] === 0x53
  ) {
    return { mime: 'image/vnd.adobe.photoshop', label: 'PSD', isHeic: false, isSvg: false }
  }

  // JPEG XL (JXL): raw codestream FF 0A or container 00 00 00 0C 4A 58 4C 20 0D 0A 87 0A
  if (
    (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0x0a) ||
    (bytes.length >= 12 &&
      bytes[0] === 0x00 &&
      bytes[1] === 0x00 &&
      bytes[2] === 0x00 &&
      bytes[3] === 0x0c &&
      bytes[4] === 0x4a &&
      bytes[5] === 0x58 &&
      bytes[6] === 0x4c &&
      bytes[7] === 0x20)
  ) {
    return { mime: 'image/jxl', label: 'JXL', isHeic: false, isSvg: false }
  }

  // QOI: 'qoif'
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x71 &&
    bytes[1] === 0x6f &&
    bytes[2] === 0x69 &&
    bytes[3] === 0x66
  ) {
    return { mime: 'image/qoi', label: 'QOI', isHeic: false, isSvg: false }
  }

  // JPEG 2000 (JP2): 00 00 00 0C 6A 50 20 20
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x00 &&
    bytes[3] === 0x0c &&
    bytes[4] === 0x6a &&
    bytes[5] === 0x50 &&
    bytes[6] === 0x20 &&
    bytes[7] === 0x20
  ) {
    return { mime: 'image/jp2', label: 'JP2', isHeic: false, isSvg: false }
  }

  // DDS: 'DDS '
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x44 &&
    bytes[1] === 0x44 &&
    bytes[2] === 0x53 &&
    bytes[3] === 0x20
  ) {
    return { mime: 'image/vnd-ms.dds', label: 'DDS', isHeic: false, isSvg: false }
  }

  // OpenEXR: 76 2F 31 01
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x76 &&
    bytes[1] === 0x2f &&
    bytes[2] === 0x31 &&
    bytes[3] === 0x01
  ) {
    return { mime: 'image/x-exr', label: 'EXR', isHeic: false, isSvg: false }
  }

  // Radiance HDR: '#?RADIANCE' or '#?RGBE'
  if (bytes.length >= 6 && bytes[0] === 0x23 && bytes[1] === 0x3f) {
    const hdrTag = String.fromCharCode(
      bytes[2],
      bytes[3],
      bytes[4],
      bytes[5],
    )
    if (hdrTag === 'RADI' || hdrTag === 'RGBE') {
      return { mime: 'image/vnd.radiance', label: 'HDR', isHeic: false, isSvg: false }
    }
  }

  // Netpbm PPM / PGM / PBM: 'P1'..'P6' followed by whitespace
  if (
    bytes.length >= 3 &&
    bytes[0] === 0x50 &&
    bytes[1] >= 0x31 &&
    bytes[1] <= 0x36 &&
    (bytes[2] === 0x0a || bytes[2] === 0x0d || bytes[2] === 0x20 || bytes[2] === 0x09)
  ) {
    return { mime: 'image/x-portable-pixmap', label: 'PPM', isHeic: false, isSvg: false }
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
  if (lowerName.endsWith('.tga')) {
    return { mime: 'image/x-tga', label: 'TGA', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.pcx')) {
    return { mime: 'image/x-pcx', label: 'PCX', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.tif') || lowerName.endsWith('.tiff')) {
    return { mime: 'image/tiff', label: 'TIFF', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.psd') || lowerName.endsWith('.psb')) {
    return { mime: 'image/vnd.adobe.photoshop', label: 'PSD', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.jxl')) {
    return { mime: 'image/jxl', label: 'JXL', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.qoi')) {
    return { mime: 'image/qoi', label: 'QOI', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.jp2') || lowerName.endsWith('.j2k')) {
    return { mime: 'image/jp2', label: 'JP2', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.dds')) {
    return { mime: 'image/vnd-ms.dds', label: 'DDS', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.hdr')) {
    return { mime: 'image/vnd.radiance', label: 'HDR', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.exr')) {
    return { mime: 'image/x-exr', label: 'EXR', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.cur')) {
    return { mime: 'image/x-win-bitmap', label: 'CUR', isHeic: false, isSvg: false }
  }
  if (lowerName.endsWith('.ppm') || lowerName.endsWith('.pgm') || lowerName.endsWith('.pbm')) {
    return { mime: 'image/x-portable-pixmap', label: 'PPM', isHeic: false, isSvg: false }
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
 * Extracts the final lowercase extension (without dot) and checks whether it
 * disagrees with the actual magic-byte format (e.g. a WebP disguised as `.jpg`).
 */
export function detectExtensionMismatch(
  filename: string,
  detectedMime: string,
): { claimedExt: string | null; extensionMismatch: boolean } {
  const match = filename.trim().match(/\.([a-zA-Z0-9]{2,6})$/)
  if (!match) {
    return { claimedExt: null, extensionMismatch: false }
  }
  const claimedExt = match[1].toLowerCase()
  const normMime = normalizeMime(detectedMime)

  const extToExpectedMime: Record<string, string> = Object.assign(
    Object.create(null),
    {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      jfif: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      avif: 'image/avif',
      gif: 'image/gif',
      bmp: 'image/bmp',
      ico: 'image/x-icon',
      cur: 'image/x-win-bitmap',
      svg: 'image/svg+xml',
      heic: 'image/heic',
      heif: 'image/heic',
      jxl: 'image/jxl',
      tif: 'image/tiff',
      tiff: 'image/tiff',
      psd: 'image/vnd.adobe.photoshop',
      psb: 'image/vnd.adobe.photoshop',
      qoi: 'image/qoi',
      jp2: 'image/jp2',
      j2k: 'image/jp2',
      tga: 'image/x-tga',
      dds: 'image/vnd-ms.dds',
      pcx: 'image/x-pcx',
      ppm: 'image/x-portable-pixmap',
      pgm: 'image/x-portable-pixmap',
      pbm: 'image/x-portable-pixmap',
      hdr: 'image/vnd.radiance',
      exr: 'image/x-exr',
    },
  )

  const expected = Object.prototype.hasOwnProperty.call(extToExpectedMime, claimedExt)
    ? extToExpectedMime[claimedExt]
    : null
  if (!expected) {
    return { claimedExt, extensionMismatch: false }
  }

  const normalizedDetected =
    normMime === 'image/heif' ? 'image/heic' : normMime
  return {
    claimedExt,
    extensionMismatch: normalizedDetected !== expected,
  }
}

/**
 * Fast header scan to detect whether EXIF / camera metadata blocks are present.
 * Properly skips consecutive 0xFF JPEG marker fill bytes.
 */
export function detectExifPresence(
  bytes: Uint8Array,
  detectedMime: string,
): boolean {
  const norm = normalizeMime(detectedMime)
  try {
    // JPEG: scan segments after SOI (FF D8), skipping consecutive 0xFF fill bytes
    if (norm === 'image/jpeg' && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let pos = 2
      let guard = 0
      while (pos + 4 <= bytes.length && guard++ < 64) {
        while (pos < bytes.length && bytes[pos] === 0xff) pos++
        if (pos >= bytes.length) break
        const marker = bytes[pos++]
        // SOS (DA) or EOI (D9) -> metadata headers finished
        if (marker === 0xda || marker === 0xd9) break
        // Standalone markers without length (RST0..RST7, TEM)
        if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue
        if (pos + 2 > bytes.length) break
        const segLen = (bytes[pos] << 8) | bytes[pos + 1]
        if (segLen < 2) break
        // APP1 (0xE1) starting with "Exif\0\0" or "http://ns.adobe.com/xap"
        if (marker === 0xe1 && pos + 8 <= bytes.length) {
          const tag = String.fromCharCode(
            bytes[pos + 2],
            bytes[pos + 3],
            bytes[pos + 4],
            bytes[pos + 5],
          )
          if (tag === 'Exif' || tag === 'http') return true
        }
        pos += segLen
      }
      return false
    }

    // PNG: scan chunks for 'eXIf' or 'iTXt' XMP
    if (norm === 'image/png' && bytes.length >= 24) {
      let pos = 8
      let guard = 0
      while (pos + 12 <= bytes.length && guard++ < 64) {
        const len =
          ((bytes[pos] << 24) |
            (bytes[pos + 1] << 16) |
            (bytes[pos + 2] << 8) |
            bytes[pos + 3]) >>>
          0
        const type = String.fromCharCode(
          bytes[pos + 4],
          bytes[pos + 5],
          bytes[pos + 6],
          bytes[pos + 7],
        )
        if (type === 'eXIf') return true
        if (type === 'IDAT' || type === 'IEND') break
        pos += 12 + len
      }
      return false
    }

    // WebP RIFF: check VP8X EXIF/XMP flags (bits 3 or 2 of byte 20)
    if (norm === 'image/webp' && bytes.length >= 21) {
      const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15])
      if (chunk === 'VP8X' && (bytes[20] & 0x0c) !== 0) {
        return true
      }
    }
  } catch {
    return false
  }
  return false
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
  const mismatch = detectExtensionMismatch(file.name, detected.mime)
  const hasExifMetadata = detectExifPresence(headBytes, detected.mime)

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
      claimedExt: mismatch.claimedExt,
      extensionMismatch: mismatch.extensionMismatch,
      hasExifMetadata: false,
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
      claimedExt: mismatch.claimedExt,
      extensionMismatch: mismatch.extensionMismatch,
      hasExifMetadata: true,
      hasAlpha,
      isSvg: false,
      svgText: null,
      isHeic: true,
      isAnimated: false,
      frameCount: 0,
    }
  }

  // 2.4) Lightweight Web-format WASM decode (JXL, QOI) via dedicated codec worker
  // (avoids pulling the 15 MB Magick-WASM binary and keeps decoding off the main thread)
  const CODEC_WORKER_DECODE_FIRST_MIMES = new Set<CodecWorkerDecodeFormat>([
    'image/jxl',
    'image/qoi',
  ])

  const decodeViaCodecWorker = async (
    format: CodecWorkerDecodeFormat,
    labelFallback: string,
  ): Promise<DecodedSourceImage> => {
    const fullBytes = new Uint8Array(await file.arrayBuffer())
    const decoded = await decodeBytesToPngBlobWithCodecWorker(fullBytes, format)
    const decodedFile = new File([decoded.pngBlob], file.name, {
      type: 'image/png',
      lastModified: file.lastModified,
    })
    const loaded = await loadImageFromFile(decodedFile)
    const fixedLoaded: LoadedImage = {
      ...loaded,
      file,
      name: file.name,
      size: file.size,
      type: format,
    }
    return {
      loaded: fixedLoaded,
      sourceFormatLabel: labelFallback || 'IMG',
      detectedMime: format,
      claimedExt: mismatch.claimedExt,
      extensionMismatch: mismatch.extensionMismatch,
      hasExifMetadata,
      hasAlpha: detectImageHasAlpha(fixedLoaded.element),
      isSvg: false,
      svgText: null,
      isHeic: false,
      isAnimated: false,
      frameCount: 0,
      decodedViaWasm: true,
    }
  }

  // 2.5) Pro / Non-native browser formats decoded directly via on-demand Magick-WASM
  const MAGICK_DECODE_FIRST_MIMES = new Set([
    'image/tiff',
    'image/vnd.adobe.photoshop',
    'image/jp2',
    'image/x-tga',
    'image/vnd-ms.dds',
    'image/x-pcx',
    'image/x-win-bitmap',
    'image/x-portable-pixmap',
    'image/vnd.radiance',
    'image/x-exr',
  ])

  const decodeViaMagickFallback = async (
    labelFallback: string,
    mimeFallback: string,
  ): Promise<DecodedSourceImage> => {
    const fullBytes = new Uint8Array(await file.arrayBuffer())
    const decoded = await decodeBytesWithMagick(fullBytes, file.name)
    const decodedFile = new File([decoded.pngBlob], file.name, {
      type: 'image/png',
      lastModified: file.lastModified,
    })
    const loaded = await loadImageFromFile(decodedFile)
    const fixedLoaded: LoadedImage = {
      ...loaded,
      file,
      name: file.name,
      size: file.size,
      type: mimeFallback || loaded.type,
    }
    return {
      loaded: fixedLoaded,
      sourceFormatLabel: labelFallback || decoded.detectedMagickFormat || 'IMG',
      detectedMime: mimeFallback,
      claimedExt: mismatch.claimedExt,
      extensionMismatch: mismatch.extensionMismatch,
      hasExifMetadata,
      hasAlpha: detectImageHasAlpha(fixedLoaded.element),
      isSvg: false,
      svgText: null,
      isHeic: false,
      isAnimated: false,
      frameCount: 0,
      decodedViaWasm: true,
    }
  }

  if (
    CODEC_WORKER_DECODE_FIRST_MIMES.has(
      detected.mime as CodecWorkerDecodeFormat,
    )
  ) {
    try {
      return await decodeViaCodecWorker(
        detected.mime as CodecWorkerDecodeFormat,
        detected.label,
      )
    } catch {
      return decodeViaMagickFallback(detected.label, detected.mime)
    }
  }

  if (MAGICK_DECODE_FIRST_MIMES.has(detected.mime)) {
    return decodeViaMagickFallback(detected.label, detected.mime)
  }

  // 3) Standard browser-decodable image path (with HEIC + Magick-WASM fallback if native decode fails)
  let loaded: LoadedImage
  try {
    loaded = await loadImageFromFile(file)
  } catch (nativeErr) {
    // Try HEIC fallback first if applicable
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
        const heicMismatch = detectExtensionMismatch(file.name, 'image/heic')
        return {
          loaded: fixedLoaded,
          sourceFormatLabel: 'HEIC',
          detectedMime: 'image/heic',
          claimedExt: heicMismatch.claimedExt,
          extensionMismatch: heicMismatch.extensionMismatch,
          hasExifMetadata: true,
          hasAlpha: detectImageHasAlpha(fixedLoaded.element),
          isSvg: false,
          svgText: null,
          isHeic: true,
          isAnimated: false,
          frameCount: 0,
        }
      }
    } catch {
      // continue to Magick-WASM universal fallback
    }

    // Lightweight WASM codec worker decode fallback for AVIF / WebP on legacy browsers
    if (detected.mime === 'image/avif' || detected.mime === 'image/webp') {
      try {
        return await decodeViaCodecWorker(detected.mime, detected.label)
      } catch {
        // continue to Magick-WASM universal fallback
      }
    }

    // Universal Magick-WASM decode fallback (e.g. AVIF on legacy browsers, rare BMP/ICO/TIFF)
    try {
      return await decodeViaMagickFallback(detected.label, detected.mime)
    } catch {
      throw nativeErr
    }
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
    claimedExt: mismatch.claimedExt,
    extensionMismatch: mismatch.extensionMismatch,
    hasExifMetadata,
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
  const rawTargetKb = options.targetMaxKb
  const targetBytes =
    typeof rawTargetKb === 'number' &&
    Number.isFinite(rawTargetKb) &&
    rawTargetKb > 0
      ? Math.round(rawTargetKb * 1024)
      : 0
  const hasTargetCap = targetBytes > 0 && options.format !== 'image/x-icon'
  const allowDownscale = options.autoDownscaleForTarget !== false

  // Optional passthrough if user explicitly enabled keeping unchanged same-format files
  // (skipped when a target size cap is active and the source already exceeds it)
  if (
    options.keepOriginalIfSameFormat &&
    (!hasTargetCap || source.loaded.file.size <= targetBytes) &&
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
      previewBlob: null,
      width: source.loaded.width,
      height: source.loaded.height,
      actualMime: options.format,
      actualExt: formatMeta.ext,
      formatLabel: formatMeta.label,
      clamped: false,
      clampedReason: null,
      keptOriginal: true,
      icoSizesUsed: null,
      usedWasm: false,
      qualityUsed: null,
      targetMet: hasTargetCap ? source.loaded.file.size <= targetBytes : undefined,
      targetMissed: hasTargetCap ? source.loaded.file.size > targetBytes : undefined,
      autoDownscaled: false,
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
      previewBlob: null,
      width: maxIcoSize,
      height: maxIcoSize,
      actualMime: 'image/x-icon',
      actualExt: 'ico',
      formatLabel: 'ICO',
      clamped: false,
      clampedReason: null,
      keptOriginal: false,
      icoSizesUsed: sizesUsed,
      usedWasm: false,
      qualityUsed: null,
    }
  }

  const dims = computeTargetDimensions(
    source.loaded.width,
    source.loaded.height,
    options.resizeMode,
    options.scale,
    options.maxEdge,
  )

  const shouldFlatten = !formatMeta.supportsAlpha || options.flattenAlpha
  const natW = source.loaded.element.naturalWidth || source.loaded.width
  const natH = source.loaded.element.naturalHeight || source.loaded.height

  const renderAtSize = async (w: number, h: number): Promise<HTMLCanvasElement> => {
    const safeW = Math.max(1, Math.min(MAX_CANVAS_EDGE, Math.round(w)))
    const safeH = Math.max(1, Math.min(MAX_CANVAS_EDGE, Math.round(h)))
    const canvas = document.createElement('canvas')
    canvas.width = safeW
    canvas.height = safeH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable')
    }

    if (shouldFlatten) {
      ctx.fillStyle = safeMatte
      ctx.fillRect(0, 0, safeW, safeH)
    } else {
      ctx.clearRect(0, 0, safeW, safeH)
    }

    ctx.imageSmoothingEnabled = options.resampling !== 'pixelated'
    if (ctx.imageSmoothingEnabled) {
      ctx.imageSmoothingQuality = 'high'
    }

    if (source.isSvg && source.svgText && (safeW !== natW || safeH !== natH)) {
      const sharp = await loadSvgElementAtSize(
        source.svgText,
        safeW,
        safeH,
        source.loaded.width,
        source.loaded.height,
      )
      try {
        ctx.drawImage(sharp.element, 0, 0, safeW, safeH)
      } finally {
        sharp.cleanup()
      }
    } else {
      ctx.drawImage(source.loaded.element, 0, 0, safeW, safeH)
    }

    return canvas
  }

  const isCodecWorkerFormat =
    options.format === 'image/jxl' ||
    options.format === 'image/qoi' ||
    options.format === 'image/avif' ||
    options.format === 'image/webp'

  const shouldUseWasmDirectly =
    formatMeta.engine === 'wasm' ||
    (options.format === 'image/avif' && options.nativeAvifSupported === false) ||
    (options.format === 'image/webp' && options.nativeWebpSupported === false)

  const needsDecodedPreview =
    !formatMeta.browserPreviewable ||
    (options.format === 'image/avif' && !options.nativeAvifSupported)

  const buildCodecWorkerPreview = async (
    canvas: HTMLCanvasElement,
    blob: Blob,
    format: CodecWorkerEncodeFormat,
  ): Promise<Blob | null> => {
    if (!needsDecodedPreview) return null
    if (format === 'image/qoi') {
      return canvasToBlob(canvas, 'image/png', 1)
    }
    if (format === 'image/jxl' || format === 'image/avif') {
      try {
        const bytes = new Uint8Array(await blob.arrayBuffer())
        const decoded = await decodeBytesToPngBlobWithCodecWorker(bytes, format)
        return decoded.pngBlob
      } catch {
        return canvasToBlob(canvas, 'image/png', 1)
      }
    }
    return null
  }

  const encodeWithLightweightWorkerOrMagick = async (
    canvas: HTMLCanvasElement,
    clampedQ: number,
    probeOnly: boolean,
  ): Promise<{ blob: Blob; previewBlob: Blob | null; usedWasm: boolean }> => {
    if (isCodecWorkerFormat) {
      const workerFmt = options.format as CodecWorkerEncodeFormat
      try {
        const blob = await encodeCanvasWithCodecWorker(canvas, workerFmt, {
          quality: clampedQ,
          fast: probeOnly,
        })
        const previewBlob = probeOnly
          ? null
          : await buildCodecWorkerPreview(canvas, blob, workerFmt)
        return { blob, previewBlob, usedWasm: true }
      } catch (err) {
        if (!formatMeta.magickFormat) throw err
        // Fall through to Magick-WASM safety net
      }
    }

    if (!formatMeta.magickFormat) {
      throw new Error(`No WASM encoder configured for ${options.format}`)
    }
    const encoded = await encodeCanvasWithMagick(
      canvas,
      formatMeta.magickFormat,
      options.format,
      {
        quality: clampedQ,
        preserveAlpha: !shouldFlatten,
        matteColor: safeMatte,
        generatePreviewPng: !probeOnly && needsDecodedPreview,
      },
    )
    return {
      blob: encoded.blob,
      previewBlob: encoded.previewBlob,
      usedWasm: true,
    }
  }

  const encodeCanvas = async (
    canvas: HTMLCanvasElement,
    qPercent: number,
    probeOnly = false,
  ): Promise<{ blob: Blob; previewBlob: Blob | null; usedWasm: boolean }> => {
    const clampedQ = Math.max(5, Math.min(100, Math.round(qPercent)))

    if (options.format === 'image/gif') {
      const blob = await encodeStaticGifFromCanvas(canvas, {
        maxColors: options.gifMaxColors,
        preserveAlpha: !shouldFlatten,
        matteColor: safeMatte,
      })
      return { blob, previewBlob: null, usedWasm: false }
    }

    if (shouldUseWasmDirectly) {
      return encodeWithLightweightWorkerOrMagick(canvas, clampedQ, probeOnly)
    }

    const nativeBlob = await canvasToBlob(
      canvas,
      options.format as OutputImageFormat,
      Math.max(0.05, Math.min(1, clampedQ / 100)),
      safeMatte,
    )
    // Safari / Firefox silent PNG fallback guard: upgrade seamlessly to WASM worker!
    if (
      formatMeta.engine === 'hybrid' &&
      normalizeMime(nativeBlob.type) !== normalizeMime(options.format)
    ) {
      return encodeWithLightweightWorkerOrMagick(canvas, clampedQ, probeOnly)
    }

    return { blob: nativeBlob, previewBlob: null, usedWasm: false }
  }

  let curW = dims.width
  let curH = dims.height
  let canvas = await renderAtSize(curW, curH)
  let finalEncoded: { blob: Blob; previewBlob: Blob | null; usedWasm: boolean }
  let qualityUsed: number | null = formatMeta.lossy ? Math.round(options.quality) : null
  let autoDownscaled = false

  if (!hasTargetCap) {
    finalEncoded = await encodeCanvas(canvas, options.quality)
  } else {
    const searchQualityForCanvas = async (
      c: HTMLCanvasElement,
      loInit: number,
      hiInit: number,
      maxSteps: number,
    ): Promise<{
      encoded: { blob: Blob; previewBlob: Blob | null; usedWasm: boolean }
      q: number
      met: boolean
    }> => {
      // Fast path: check high quality first in case it already fits under targetBytes
      const hiTry = await encodeCanvas(c, hiInit, true)
      if (hiTry.blob.size <= targetBytes) {
        return { encoded: hiTry, q: hiInit, met: true }
      }

      // Check floor quality; if even floor exceeds targetBytes, skip binary search
      const loTry = await encodeCanvas(c, loInit, true)
      if (loTry.blob.size > targetBytes) {
        return { encoded: loTry, q: loInit, met: false }
      }

      let lo = loInit
      let hi = hiInit
      let bestEncoded = loTry
      let bestQ = loInit
      const steps = hiTry.usedWasm ? Math.min(maxSteps, 4) : maxSteps

      for (let step = 0; step < steps && hi - lo > 2; step++) {
        const mid = Math.round((lo + hi) / 2)
        if (mid === lo || mid === hi) break
        const attempt = await encodeCanvas(c, mid, true)
        if (attempt.blob.size <= targetBytes) {
          bestEncoded = attempt
          bestQ = mid
          lo = mid
        } else {
          hi = mid
        }
      }

      return { encoded: bestEncoded, q: bestQ, met: true }
    }

    if (formatMeta.lossy) {
      let attempt = await searchQualityForCanvas(
        canvas,
        8,
        95,
        shouldUseWasmDirectly ? 4 : 6,
      )
      finalEncoded = attempt.encoded
      qualityUsed = attempt.q

      if (!attempt.met && allowDownscale) {
        const maxDownscaleSteps = attempt.encoded.usedWasm ? 3 : 5
        for (
          let step = 0;
          step < maxDownscaleSteps &&
          finalEncoded.blob.size > targetBytes &&
          Math.max(curW, curH) > 64;
          step++
        ) {
          const ratio =
            Math.sqrt(targetBytes / Math.max(1, finalEncoded.blob.size)) * 0.92
          const factor = Math.max(0.35, Math.min(0.85, ratio))
          const nextW = Math.max(1, Math.round(curW * factor))
          const nextH = Math.max(1, Math.round(curH * factor))
          if (nextW === curW && nextH === curH) break
          curW = nextW
          curH = nextH
          canvas = await renderAtSize(curW, curH)
          autoDownscaled = true

          attempt = await searchQualityForCanvas(
            canvas,
            12,
            92,
            finalEncoded.usedWasm ? 3 : 5,
          )
          finalEncoded = attempt.encoded
          qualityUsed = attempt.q
          if (attempt.met) break
        }
      }
    } else {
      finalEncoded = await encodeCanvas(canvas, 100)
      qualityUsed = null
      if (finalEncoded.blob.size > targetBytes && allowDownscale) {
        const maxDownscaleSteps = finalEncoded.usedWasm ? 3 : 6
        for (
          let step = 0;
          step < maxDownscaleSteps &&
          finalEncoded.blob.size > targetBytes &&
          Math.max(curW, curH) > 64;
          step++
        ) {
          const ratio =
            Math.sqrt(targetBytes / Math.max(1, finalEncoded.blob.size)) * 0.9
          const factor = Math.max(0.35, Math.min(0.85, ratio))
          const nextW = Math.max(1, Math.round(curW * factor))
          const nextH = Math.max(1, Math.round(curH * factor))
          if (nextW === curW && nextH === curH) break
          curW = nextW
          curH = nextH
          canvas = await renderAtSize(curW, curH)
          autoDownscaled = true
          finalEncoded = await encodeCanvas(canvas, 100)
        }
      }
    }

    if (needsDecodedPreview && !finalEncoded.previewBlob) {
      if (isCodecWorkerFormat) {
        finalEncoded = {
          ...finalEncoded,
          previewBlob: await buildCodecWorkerPreview(
            canvas,
            finalEncoded.blob,
            options.format as CodecWorkerEncodeFormat,
          ),
        }
      } else {
        finalEncoded = {
          ...finalEncoded,
          previewBlob: await canvasToBlob(canvas, 'image/png', 1),
        }
      }
    }
  }

  const { blob, previewBlob, usedWasm } = finalEncoded
  const actualFmt = mimeToConverterFormat(blob.type, options.format)
  const actualMeta = CONVERTER_FORMAT_META[actualFmt]

  return {
    blob,
    previewBlob,
    width: canvas.width,
    height: canvas.height,
    actualMime: blob.type || actualFmt,
    actualExt: actualMeta.ext,
    formatLabel: actualMeta.label,
    clamped: dims.clamped,
    clampedReason: dims.clampedReason,
    keptOriginal: false,
    icoSizesUsed: null,
    usedWasm,
    qualityUsed,
    targetMet: hasTargetCap ? blob.size <= targetBytes : undefined,
    targetMissed: hasTargetCap ? blob.size > targetBytes : undefined,
    autoDownscaled: hasTargetCap ? autoDownscaled : false,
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
export async function copyImageBlobToClipboard(
  blob: Blob,
  previewBlob?: Blob | null,
): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Clipboard image copy is not supported in this browser')
  }

  const pngPromise: Promise<Blob> = (async () => {
    if (previewBlob && normalizeMime(previewBlob.type) === 'image/png') {
      return previewBlob
    }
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

/**
 * Generates zero-network procedural demo files so visitors can experience
 * fake-extension X-ray detection, 4x SVG rasterization, and 4-format compression
 * showdowns within 1 second of opening the tool.
 */
export async function generateConverterDemoFile(
  kind: ConverterDemoKind,
): Promise<File> {
  if (kind === 'vector-svg') {
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
      '  <defs>',
      '    <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">',
      '      <stop offset="0%" stop-color="#F5326F"/>',
      '      <stop offset="52%" stop-color="#8457EA"/>',
      '      <stop offset="100%" stop-color="#10A8CB"/>',
      '    </linearGradient>',
      '    <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.34"/>',
      '      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.02"/>',
      '    </linearGradient>',
      '  </defs>',
      '  <rect x="44" y="44" width="424" height="424" rx="108" fill="url(#g1)"/>',
      '  <rect x="56" y="56" width="400" height="400" rx="98" fill="none" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="4"/>',
      '  <circle cx="256" cy="256" r="144" fill="url(#g2)" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="5" stroke-dasharray="14 10"/>',
      '  <circle cx="256" cy="256" r="88" fill="#121214" fill-opacity="0.88" stroke="#F5E648" stroke-width="6"/>',
      '  <path d="M256 196 L306 286 L206 286 Z" fill="#F5E648"/>',
      '  <circle cx="256" cy="256" r="18" fill="#121214"/>',
      '  <text x="256" y="422" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-weight="700" font-size="26" letter-spacing="6" fill="#FFFFFF">PANETOOL</text>',
      '</svg>',
    ].join('\n')
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    return new File([blob], 'studio-badge.svg', { type: 'image/svg+xml' })
  }

  if (kind === 'fake-jpg') {
    // Real editorial studio WebP photo intentionally named `.jpg` so Fake-Extension X-Ray
    // immediately catches the RIFF WEBP signature behind a `.jpg` extension.
    if (typeof fetch === 'function') {
      try {
        const res = await fetch('/demo/tools/resizer-studio.webp')
        if (res.ok) {
          const blob = await res.blob()
          if (blob.size > 0) {
            return new File([blob], 'product-disguised.jpg', { type: 'image/jpeg' })
          }
        }
      } catch {
        // Fallback to procedural canvas below
      }
    }
  }

  if (kind === 'photo-detail' && typeof fetch === 'function') {
    // Real high-detail golden-hour photograph re-encoded as crisp lossless PNG
    // so the 4-format AVIF / WebP / JPG loupe shows authentic textures & sky gradients.
    try {
      const res = await fetch('/demo/tools/exif-frame-harbor.webp')
      if (res.ok) {
        const srcBlob = await res.blob()
        const objUrl = URL.createObjectURL(srcBlob)
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = () => reject(new Error('decode'))
            el.src = objUrl
          })
          const c = document.createElement('canvas')
          c.width = img.naturalWidth
          c.height = img.naturalHeight
          const cctx = c.getContext('2d')
          if (cctx) {
            cctx.drawImage(img, 0, 0)
            const pngBlob = await new Promise<Blob>((resolve, reject) => {
              c.toBlob(
                (b) => (b ? resolve(b) : reject(new Error('Demo PNG encode failed'))),
                'image/png',
              )
            })
            return new File([pngBlob], 'editorial-sunset.png', { type: 'image/png' })
          }
        } finally {
          URL.revokeObjectURL(objUrl)
        }
      }
    } catch {
      // Fallback to procedural canvas below
    }
  }

  const canvas = document.createElement('canvas')
  const width = kind === 'photo-detail' ? 1200 : 960
  const height = kind === 'photo-detail' ? 800 : 720
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  if (kind === 'fake-jpg') {
    // Sleek studio hardware poster intentionally encoded as WebP (or PNG fallback)
    // and named `.jpg` so Fake-Extension X-Ray immediately catches it!
    const bg = ctx.createLinearGradient(0, 0, width, height)
    bg.addColorStop(0, '#0F172A')
    bg.addColorStop(0.55, '#1E1B4B')
    bg.addColorStop(1, '#3B0764')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)

    // Subtle dot grid
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    for (let y = 32; y < height; y += 32) {
      for (let x = 32; x < width; x += 32) {
        ctx.fillRect(x, y, 2, 2)
      }
    }

    // Glowing product disc
    const glow = ctx.createRadialGradient(480, 340, 20, 480, 340, 290)
    glow.addColorStop(0, 'rgba(245, 50, 111, 0.72)')
    glow.addColorStop(0.55, 'rgba(132, 87, 234, 0.28)')
    glow.addColorStop(1, 'rgba(15, 23, 42, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(140, 40, 680, 620)

    // Hardware camera dial silhouette
    ctx.save()
    ctx.translate(480, 340)
    ctx.beginPath()
    ctx.arc(0, 0, 178, 0, Math.PI * 2)
    ctx.fillStyle = '#141418'
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = '#3F3F46'
    ctx.stroke()

    for (let i = 0; i < 36; i++) {
      ctx.save()
      ctx.rotate((i * Math.PI * 2) / 36)
      ctx.fillStyle = i % 3 === 0 ? '#F5E648' : 'rgba(255,255,255,0.35)'
      ctx.fillRect(-1.5, -162, 3, i % 3 === 0 ? 16 : 9)
      ctx.restore()
    }

    const lens = ctx.createLinearGradient(-90, -90, 90, 90)
    lens.addColorStop(0, '#10A8CB')
    lens.addColorStop(0.5, '#8457EA')
    lens.addColorStop(1, '#F5326F')
    ctx.beginPath()
    ctx.arc(0, 0, 108, 0, Math.PI * 2)
    ctx.fillStyle = lens
    ctx.fill()

    ctx.beginPath()
    ctx.arc(0, 0, 62, 0, Math.PI * 2)
    ctx.fillStyle = '#09090B'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(-22, -22, 16, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    ctx.fill()
    ctx.restore()

    // Editorial badge typography
    ctx.fillStyle = '#F5E648'
    ctx.fillRect(72, 62, 230, 38)
    ctx.fillStyle = '#0B0B0C'
    ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText('FAKE .JPG SAMPLE', 90, 87)

    ctx.fillStyle = '#FFFFFF'
    ctx.font = '700 42px system-ui, -apple-system, sans-serif'
    ctx.fillText('DISGUISED WEBP PHOTO', 72, 616)
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.font = '500 20px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText('Named .jpg · Real magic bytes: RIFF WEBP / PNG', 72, 654)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Demo encode failed'))),
        'image/webp',
        0.92,
      )
    })
    return new File([blob], 'product-disguised.jpg', { type: 'image/jpeg' })
  }

  // 'photo-detail': high-detail editorial scene PNG (~300KB+) ideal for 4-format loupe comparison
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#0C1445')
  sky.addColorStop(0.38, '#3B1D5E')
  sky.addColorStop(0.66, '#E14D6A')
  sky.addColorStop(0.84, '#F59E0B')
  sky.addColorStop(1, '#111827')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)

  // Glowing sunset sun
  const sun = ctx.createRadialGradient(860, 440, 12, 860, 440, 260)
  sun.addColorStop(0, '#FFFBEB')
  sun.addColorStop(0.25, '#FDE047')
  sun.addColorStop(0.6, 'rgba(245, 158, 11, 0.35)')
  sun.addColorStop(1, 'rgba(245, 158, 11, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(580, 160, 560, 560)

  // Layered mountain ridges with deterministic fine texture
  const drawRidge = (baseY: number, amp: number, freq: number, phase: number, color: string) => {
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width; x += 4) {
      const y =
        baseY -
        Math.sin(x * freq + phase) * amp -
        Math.cos(x * freq * 2.3 + phase * 1.7) * (amp * 0.42) -
        Math.sin(x * freq * 5.7) * (amp * 0.12)
      ctx.lineTo(x, y)
    }
    ctx.lineTo(width, height)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }

  drawRidge(540, 115, 0.0045, 0.5, '#2E1065')
  drawRidge(625, 86, 0.0062, 2.2, '#1E1B4B')
  drawRidge(705, 55, 0.009, 4.1, '#0F172A')

  // Crisp stars + deterministic micro film grain so lossless PNG is hefty & lossy codecs really shine
  for (let i = 0; i < 420; i++) {
    const sx = ((i * 7919) % width)
    const sy = ((i * 3571) % Math.floor(height * 0.58))
    const r = (i % 3) * 0.55 + 0.5
    ctx.fillStyle = `rgba(255,255,255,${0.25 + (i % 7) * 0.1})`
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Sharp editorial overlay box & hairline test targets for 400% pixel loupe inspection
  ctx.fillStyle = 'rgba(11, 11, 14, 0.72)'
  ctx.fillRect(58, 56, 468, 178)
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = 2
  ctx.strokeRect(58, 56, 468, 178)

  ctx.fillStyle = '#F5E648'
  ctx.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText('400% LOUPE DETAIL TARGET · 1200×800', 84, 96)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '700 38px system-ui, -apple-system, sans-serif'
  ctx.fillText('AVIF · WebP · JPG', 84, 148)

  ctx.fillStyle = '#38BDF8'
  ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText('Fine text + sky gradient + sharp lines', 84, 186)

  // Resolution hairline test bars
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F5326F'
    ctx.fillRect(84 + i * 6, 202, 2, 16)
  }

  // Subtle deterministic noise layer on lower half to mimic real camera sensor entropy
  const imgData = ctx.getImageData(0, 0, width, height)
  const px = imgData.data
  let seed = 1337
  for (let i = 0; i < px.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const delta = ((seed >>> 24) & 7) - 3
    px[i] = Math.max(0, Math.min(255, px[i] + delta))
    px[i + 1] = Math.max(0, Math.min(255, px[i + 1] + delta))
    px[i + 2] = Math.max(0, Math.min(255, px[i + 2] + delta))
  }
  ctx.putImageData(imgData, 0, 0)

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Demo PNG encode failed'))),
      'image/png',
    )
  })
  return new File([pngBlob], 'editorial-sunset.png', { type: 'image/png' })
}

let sharedDialAudioCtx: AudioContext | null = null

/**
 * Tactile mechanical rotary-dial audio synthesizer (Safari-safe, zero audio assets).
 * Must be triggered from user gestures when sound is enabled.
 */
export function playDialSound(
  kind: 'tick' | 'lock' | 'complete' | 'alert',
): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    if (!sharedDialAudioCtx) {
      sharedDialAudioCtx = new AudioCtx()
    }
    const ctx = sharedDialAudioCtx
    if (
      ctx.state === 'suspended' ||
      (ctx.state as string) === 'interrupted'
    ) {
      void ctx.resume().catch(() => {})
    }
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)

    if (kind === 'tick') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(1180, now)
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.028)
      gain.gain.setValueAtTime(0.055, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032)
      osc.start(now)
      osc.stop(now + 0.035)
    } else if (kind === 'lock') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(420, now)
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.06)
      gain.gain.setValueAtTime(0.07, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075)
      osc.start(now)
      osc.stop(now + 0.08)
    } else if (kind === 'complete') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(587.33, now)
      osc.frequency.setValueAtTime(880, now + 0.065)
      gain.gain.setValueAtTime(0.06, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19)
      osc.start(now)
      osc.stop(now + 0.2)
    } else {
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(320, now)
      osc.frequency.linearRampToValueAtTime(220, now + 0.09)
      gain.gain.setValueAtTime(0.04, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
      osc.start(now)
      osc.stop(now + 0.12)
    }
  } catch {
    // Gracefully ignore audio errors in restricted contexts
  }
}
