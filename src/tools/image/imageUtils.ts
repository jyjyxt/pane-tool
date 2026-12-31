import { downloadBlob } from '#/lib/download'

export { downloadBlob }

export interface LoadedImage {
  file: File
  name: string
  size: number
  type: string
  url: string
  width: number
  height: number
  element: HTMLImageElement
}

export type OutputImageFormat =
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'image/avif'
  | 'image/bmp'
  | 'image/x-icon'

export const FORMAT_META: Record<
  OutputImageFormat,
  { label: string; ext: string; lossy: boolean; supportsAlpha: boolean }
> = {
  'image/png': { label: 'PNG', ext: 'png', lossy: false, supportsAlpha: true },
  'image/jpeg': { label: 'JPEG', ext: 'jpg', lossy: true, supportsAlpha: false },
  'image/webp': { label: 'WebP', ext: 'webp', lossy: true, supportsAlpha: true },
  'image/avif': { label: 'AVIF', ext: 'avif', lossy: true, supportsAlpha: true },
  'image/bmp': { label: 'BMP', ext: 'bmp', lossy: false, supportsAlpha: false },
  'image/x-icon': { label: 'ICO', ext: 'ico', lossy: false, supportsAlpha: true },
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x === 0 ||
    y === 0 ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y)
  ) {
    return 1
  }
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

export function extFromMime(mime: string): string {
  const lower = mime.toLowerCase().trim()
  if (lower === 'image/jpeg' || lower === 'image/jpg') return 'jpg'
  if (lower === 'image/webp') return 'webp'
  if (lower === 'image/avif') return 'avif'
  if (lower === 'image/gif') return 'gif'
  if (lower === 'image/bmp') return 'bmp'
  if (lower === 'image/svg+xml') return 'svg'
  if (lower === 'image/x-icon' || lower === 'image/vnd.microsoft.icon') return 'ico'
  return 'png'
}

export function replaceExtension(filename: string, ext: string): string {
  const cleanExt = ext.replace(/^\./, '')
  const base = filename.replace(/\.[^/.]+$/, '') || 'image'
  return `${base}.${cleanExt}`
}

export function loadImageFromFile(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({
        file,
        name: file.name,
        size: file.size,
        type: file.type || guessMimeFromName(file.name),
        url,
        width: img.naturalWidth || img.width || 512,
        height: img.naturalHeight || img.height || 512,
        element: img,
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(`Unable to decode image: ${file.name}`))
    }
    img.src = url
  })
}

export function revokeLoadedImage(img: LoadedImage | null | undefined): void {
  if (img?.url) {
    URL.revokeObjectURL(img.url)
  }
}

export function guessMimeFromName(name: string): string {
  const lower = name.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.avif')) return 'image/avif'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.bmp')) return 'image/bmp'
  if (lower.endsWith('.ico')) return 'image/x-icon'
  return 'image/png'
}

let cachedAvifSupport: boolean | null = null
let cachedWebpSupport: boolean | null = null

export async function detectAvifSupport(): Promise<boolean> {
  if (cachedAvifSupport !== null) return cachedAvifSupport
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/avif', 0.8),
    )
    cachedAvifSupport = Boolean(blob && blob.type === 'image/avif')
  } catch {
    cachedAvifSupport = false
  }
  return cachedAvifSupport
}

export async function detectWebpSupport(): Promise<boolean> {
  if (cachedWebpSupport !== null) return cachedWebpSupport
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.8),
    )
    cachedWebpSupport = Boolean(blob && blob.type === 'image/webp')
  } catch {
    cachedWebpSupport = false
  }
  return cachedWebpSupport
}

/**
 * Pure TypeScript 24-bit uncompressed BMP encoder from an HTMLCanvasElement.
 */
export function encodeBmpFromCanvas(canvas: HTMLCanvasElement, bgHex = '#ffffff'): Blob {
  const width = canvas.width
  const height = canvas.height
  const temp = document.createElement('canvas')
  temp.width = width
  temp.height = height
  const ctx = temp.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.fillStyle = bgHex
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(canvas, 0, 0)

  const { data } = ctx.getImageData(0, 0, width, height)
  const rowSize = Math.floor((24 * width + 31) / 32) * 4
  const pixelArraySize = rowSize * height
  const fileSize = 54 + pixelArraySize

  const buffer = new ArrayBuffer(fileSize)
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42) // 'B'
  view.setUint8(1, 0x4d) // 'M'
  view.setUint32(2, fileSize, true)
  view.setUint32(6, 0, true)
  view.setUint32(10, 54, true)

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true)
  view.setInt32(18, width, true)
  view.setInt32(22, height, true) // bottom-up
  view.setUint16(26, 1, true) // color planes
  view.setUint16(28, 24, true) // bits per pixel
  view.setUint32(30, 0, true) // BI_RGB
  view.setUint32(34, pixelArraySize, true)
  view.setInt32(38, 2835, true) // 72 DPI
  view.setInt32(42, 2835, true)
  view.setUint32(46, 0, true)
  view.setUint32(50, 0, true)

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4
    const dstRow = 54 + y * rowSize
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4
      const di = dstRow + x * 3
      bytes[di] = data[si + 2] // B
      bytes[di + 1] = data[si + 1] // G
      bytes[di + 2] = data[si] // R
    }
  }

  return new Blob([buffer], { type: 'image/bmp' })
}

/**
 * Pure TypeScript multi-size ICO encoder using PNG-compressed frames
 * (supported by all modern browsers, Windows Vista+, macOS, and Linux).
 */
export async function encodeIcoFromCanvases(
  canvases: HTMLCanvasElement[],
): Promise<Blob> {
  const pngBuffers: Array<{ width: number; height: number; bytes: Uint8Array }> = []

  for (const canvas of canvases) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (!blob) continue
    const ab = await blob.arrayBuffer()
    pngBuffers.push({
      width: canvas.width,
      height: canvas.height,
      bytes: new Uint8Array(ab),
    })
  }

  if (pngBuffers.length === 0) {
    throw new Error('No icon frames to encode')
  }

  const count = pngBuffers.length
  const headerSize = 6 + count * 16
  let totalSize = headerSize
  for (const frame of pngBuffers) totalSize += frame.bytes.byteLength

  const buffer = new ArrayBuffer(totalSize)
  const view = new DataView(buffer)
  const out = new Uint8Array(buffer)

  // ICONDIR header
  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // type = ICO
  view.setUint16(4, count, true)

  let offset = headerSize
  pngBuffers.forEach((frame, i) => {
    const entryOffset = 6 + i * 16
    view.setUint8(entryOffset, frame.width >= 256 ? 0 : frame.width)
    view.setUint8(entryOffset + 1, frame.height >= 256 ? 0 : frame.height)
    view.setUint8(entryOffset + 2, 0) // palette colors
    view.setUint8(entryOffset + 3, 0) // reserved
    view.setUint16(entryOffset + 4, 1, true) // color planes
    view.setUint16(entryOffset + 6, 32, true) // bits per pixel
    view.setUint32(entryOffset + 8, frame.bytes.byteLength, true)
    view.setUint32(entryOffset + 12, offset, true)
    out.set(frame.bytes, offset)
    offset += frame.bytes.byteLength
  })

  return new Blob([buffer], { type: 'image/x-icon' })
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: OutputImageFormat,
  quality = 0.85,
  bgHex = '#ffffff',
): Promise<Blob> {
  if (format === 'image/bmp') {
    return encodeBmpFromCanvas(canvas, bgHex)
  }

  if (format === 'image/x-icon') {
    const sizes = [16, 32, 48]
    const frames = sizes.map((size) => {
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      const ctx = c.getContext('2d')
      if (ctx) {
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        const scale = Math.min(size / canvas.width, size / canvas.height)
        const dw = canvas.width * scale
        const dh = canvas.height * scale
        ctx.drawImage(canvas, (size - dw) / 2, (size - dh) / 2, dw, dh)
      }
      return c
    })
    return encodeIcoFromCanvases(frames)
  }

  // Fill background matte when converting transparent image to opaque JPEG
  let targetCanvas = canvas
  if (format === 'image/jpeg') {
    const matte = document.createElement('canvas')
    matte.width = canvas.width
    matte.height = canvas.height
    const mctx = matte.getContext('2d')
    if (mctx) {
      mctx.fillStyle = bgHex
      mctx.fillRect(0, 0, matte.width, matte.height)
      mctx.drawImage(canvas, 0, 0)
      targetCanvas = matte
    }
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    targetCanvas.toBlob(resolve, format, Math.min(1, Math.max(0.01, quality))),
  )
  if (!blob) {
    throw new Error(`Browser failed to encode format ${format}`)
  }
  const normalizeMime = (m: string) => {
    const lower = m.toLowerCase().trim()
    return lower === 'image/jpg' ? 'image/jpeg' : lower
  }
  const actualType = normalizeMime(blob.type)
  const expectedType = normalizeMime(format)
  if (actualType && actualType !== expectedType) {
    throw new Error(
      `Browser does not support encoding ${format} (fell back to ${blob.type})`,
    )
  }
  return blob
}

const DEFAULT_SCENE_SAMPLE_URL = '/demo/tools/exif-frame-harbor.webp'

/**
 * Fetches a bundled static demo asset from `/demo/...` or `/qr-gallery/...`
 * as a `File`. Returns `null` if unavailable (e.g. offline/SSR) so callers can
 * fall back cleanly.
 */
export async function fetchDemoImageFile(
  url: string,
  filename?: string,
): Promise<File | null> {
  if (typeof fetch !== 'function') return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.size) return null
    const inferredName =
      filename ?? (url.split('/').pop()?.split('?')[0] || 'sample-photo.webp')
    const mime = blob.type || guessMimeFromName(inferredName)
    return new File([blob], inferredName, { type: mime })
  } catch {
    return null
  }
}

/**
 * Loads a real editorial sample photograph for `'scene'` (or a custom `sampleUrl`)
 * so users can test image tools with realistic photography in one click.
 * Uses a flat geometric emblem for `'emblem'` (chroma key / vector trace / favicon),
 * and falls back to a local procedural canvas only if the static asset cannot be fetched.
 */
export async function createSampleImageFile(
  variant: 'scene' | 'emblem' = 'scene',
  sampleUrl?: string,
): Promise<File> {
  const targetUrl = sampleUrl ?? (variant === 'scene' ? DEFAULT_SCENE_SAMPLE_URL : undefined)
  if (targetUrl) {
    const fetched = await fetchDemoImageFile(targetUrl)
    if (fetched) return fetched
  }

  const canvas = document.createElement('canvas')
  if (variant === 'emblem') {
    canvas.width = 512
    canvas.height = 512
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#1D354F'
    ctx.fillRect(0, 0, 512, 512)
    ctx.fillStyle = '#F2EAD8'
    ctx.beginPath()
    ctx.arc(256, 256, 190, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#A83A26'
    ctx.beginPath()
    ctx.arc(256, 232, 92, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1D354F'
    ctx.beginPath()
    ctx.moveTo(96, 360)
    ctx.quadraticCurveTo(186, 240, 266, 326)
    ctx.quadraticCurveTo(340, 252, 416, 360)
    ctx.closePath()
    ctx.fill()
    const blob = await canvasToBlob(canvas, 'image/png', 1)
    return new File([blob], 'panetool-emblem.png', { type: 'image/png' })
  }

  canvas.width = 1200
  canvas.height = 800
  const ctx = canvas.getContext('2d')!

  // Warm sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 540)
  sky.addColorStop(0, '#1D354F')
  sky.addColorStop(0.55, '#3E6580')
  sky.addColorStop(1, '#E8D5B7')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1200, 800)

  // Vermilion sun
  ctx.fillStyle = '#C4452D'
  ctx.beginPath()
  ctx.arc(860, 230, 108, 0, Math.PI * 2)
  ctx.fill()

  // Cloud bands
  ctx.fillStyle = 'rgba(245, 238, 222, 0.72)'
  ctx.fillRect(110, 150, 320, 22)
  ctx.fillRect(190, 185, 220, 16)
  ctx.fillRect(720, 340, 340, 18)

  // Distant mountain silhouette
  ctx.fillStyle = '#243C54'
  ctx.beginPath()
  ctx.moveTo(0, 560)
  ctx.lineTo(240, 340)
  ctx.lineTo(420, 460)
  ctx.lineTo(660, 270)
  ctx.lineTo(910, 490)
  ctx.lineTo(1200, 370)
  ctx.lineTo(1200, 800)
  ctx.lineTo(0, 800)
  ctx.closePath()
  ctx.fill()

  // Snow cap
  ctx.fillStyle = '#F2EAD8'
  ctx.beginPath()
  ctx.moveTo(660, 270)
  ctx.lineTo(598, 336)
  ctx.lineTo(632, 322)
  ctx.lineTo(662, 346)
  ctx.lineTo(695, 322)
  ctx.lineTo(726, 336)
  ctx.closePath()
  ctx.fill()

  // Stylized wave layers
  const drawWave = (yBase: number, amp: number, color: string, phase: number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, 800)
    for (let x = 0; x <= 1200; x += 20) {
      const y = yBase + Math.sin(x * 0.012 + phase) * amp
      ctx.lineTo(x, y)
    }
    ctx.lineTo(1200, 800)
    ctx.closePath()
    ctx.fill()
  }

  drawWave(575, 26, '#1E4663', 0)
  drawWave(640, 22, '#2B627E', 1.4)
  drawWave(710, 18, '#173047', 2.8)

  // Crisp editorial stamp in corner
  ctx.fillStyle = '#A83A26'
  ctx.fillRect(58, 58, 76, 76)
  ctx.strokeStyle = '#F2EAD8'
  ctx.lineWidth = 4
  ctx.strokeRect(66, 66, 60, 60)
  ctx.fillStyle = '#F2EAD8'
  ctx.font = 'bold 34px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('画', 96, 98)

  // Subtle grain texture for realistic compression testing
  const imgData = ctx.getImageData(0, 0, 1200, 800)
  const d = imgData.data
  let seed = 42
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const delta = ((seed >>> 24) % 13) - 6
    d[i] = Math.min(255, Math.max(0, d[i] + delta))
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta))
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta))
  }
  ctx.putImageData(imgData, 0, 0)

  const blob = await canvasToBlob(canvas, 'image/png', 1)
  return new File([blob], 'panetool-ukiyoe-sample.png', { type: 'image/png' })
}

// ---------------------------------------------------------------------------
// EXIF & PNG Metadata Parser + Lossless JPEG Metadata Stripper
// ---------------------------------------------------------------------------

export interface ImageMetadataReport {
  format: string
  hasExif: boolean
  hasGps: boolean
  hasAlpha: boolean
  exif: Record<string, string>
  gps: { lat: number; lng: number; alt?: number } | null
  pngText: Record<string, string>
  segments: string[]
  orientation?: number
  hasIcc?: boolean
}

const IFD0_TAGS: Record<number, string> = {
  0x010f: 'Camera Make',
  0x0110: 'Camera Model',
  0x0112: 'Orientation',
  0x011a: 'X Resolution',
  0x011b: 'Y Resolution',
  0x0131: 'Software',
  0x0132: 'Modify Date',
  0x013b: 'Artist',
  0x8298: 'Copyright',
}

const EXIF_TAGS: Record<number, string> = {
  0x829a: 'Exposure Time',
  0x829d: 'F-Number',
  0x8827: 'ISO Speed',
  0x9003: 'Date Taken',
  0x9004: 'Date Digitized',
  0x920a: 'Focal Length',
  0xa002: 'EXIF Width',
  0xa003: 'EXIF Height',
  0xa433: 'Lens Make',
  0xa434: 'Lens Model',
}

function readAscii(view: DataView, offset: number, length: number): string {
  if (offset < 0 || offset >= view.byteLength || length <= 0) return ''
  let out = ''
  const end = Math.min(view.byteLength, offset + length)
  for (let i = offset; i < end; i++) {
    const ch = view.getUint8(i)
    if (ch === 0) break
    out += String.fromCharCode(ch)
  }
  return out.trim()
}

function readRational(view: DataView, offset: number, little: boolean): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null
  const num = view.getUint32(offset, little)
  const den = view.getUint32(offset + 4, little)
  if (den === 0) return null
  const val = num / den
  return Number.isFinite(val) ? val : null
}

function parseIfd(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  little: boolean,
  tagMap: Record<number, string>,
): { entries: Record<string, string>; exifPtr?: number; gpsPtr?: number } {
  const entries = Object.create(null) as Record<string, string>
  let exifPtr: number | undefined
  let gpsPtr: number | undefined

  const base = tiffStart + ifdOffset
  if (ifdOffset < 8 || base + 2 > view.byteLength) return { entries }
  const count = Math.min(512, view.getUint16(base, little))

  for (let i = 0; i < count; i++) {
    const entry = base + 2 + i * 12
    if (entry + 12 > view.byteLength) break
    const tag = view.getUint16(entry, little)
    const type = view.getUint16(entry + 2, little)
    const numValues = view.getUint32(entry + 4, little)
    const valueOffset = entry + 8

    if (tag === 0x8769) {
      exifPtr = view.getUint32(valueOffset, little)
      continue
    }
    if (tag === 0x8825) {
      gpsPtr = view.getUint32(valueOffset, little)
      continue
    }

    if (!Object.hasOwn(tagMap, tag)) continue
    const label = tagMap[tag]

    if (type === 2) {
      // ASCII
      const safeLen = Math.min(numValues, 4096)
      const strOffset =
        numValues <= 4 ? valueOffset : tiffStart + view.getUint32(valueOffset, little)
      const val = readAscii(view, strOffset, safeLen)
      if (val) entries[label] = val
    } else if (type === 3) {
      // SHORT
      const val = view.getUint16(valueOffset, little)
      entries[label] = String(val)
    } else if (type === 4) {
      // LONG
      const val = view.getUint32(valueOffset, little)
      entries[label] = String(val)
    } else if (type === 5) {
      // RATIONAL
      const ratOffset = tiffStart + view.getUint32(valueOffset, little)
      const val = readRational(view, ratOffset, little)
      if (val !== null) {
        if (tag === 0x829a && val > 0 && val < 1) {
          entries[label] = `1/${Math.round(1 / val)} s`
        } else if (tag === 0x829d) {
          entries[label] = `f/${val.toFixed(1)}`
        } else if (tag === 0x920a) {
          entries[label] = `${val.toFixed(1)} mm`
        } else {
          entries[label] = Number.isInteger(val) ? String(val) : val.toFixed(2)
        }
      }
    }
  }

  return { entries, exifPtr, gpsPtr }
}

function parseGpsIfd(
  view: DataView,
  tiffStart: number,
  gpsOffset: number,
  little: boolean,
): { lat: number; lng: number; alt?: number } | null {
  const base = tiffStart + gpsOffset
  if (gpsOffset < 8 || base + 2 > view.byteLength) return null
  const count = Math.min(256, view.getUint16(base, little))

  let latRef = 'N'
  let lngRef = 'E'
  let latVals: number[] | null = null
  let lngVals: number[] | null = null
  let altRef = 0
  let altVal: number | null = null

  const readDms = (ptr: number): number[] | null => {
    const d = readRational(view, ptr, little)
    const m = readRational(view, ptr + 8, little)
    const s = readRational(view, ptr + 16, little)
    if (d === null || m === null || s === null) return null
    return [d, m, s]
  }

  for (let i = 0; i < count; i++) {
    const entry = base + 2 + i * 12
    if (entry + 12 > view.byteLength) break
    const tag = view.getUint16(entry, little)
    const valueOffset = entry + 8
    if (tag === 1) latRef = (readAscii(view, valueOffset, 2) || 'N').toUpperCase()
    if (tag === 3) lngRef = (readAscii(view, valueOffset, 2) || 'E').toUpperCase()
    if (tag === 2) latVals = readDms(tiffStart + view.getUint32(valueOffset, little))
    if (tag === 4) lngVals = readDms(tiffStart + view.getUint32(valueOffset, little))
    if (tag === 5) altRef = view.getUint8(valueOffset)
    if (tag === 6) altVal = readRational(view, tiffStart + view.getUint32(valueOffset, little), little)
  }

  if (!latVals || !lngVals) return null
  const lat = (latVals[0] + latVals[1] / 60 + latVals[2] / 3600) * (latRef === 'S' ? -1 : 1)
  const lng = (lngVals[0] + lngVals[1] / 60 + lngVals[2] / 3600) * (lngRef === 'W' ? -1 : 1)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null
  }
  const result: { lat: number; lng: number; alt?: number } = { lat, lng }
  if (altVal !== null && Number.isFinite(altVal)) {
    result.alt = altRef === 1 ? -altVal : altVal
  }
  return result
}

function parseTiffExif(
  view: DataView,
  tiffStart: number,
  report: ImageMetadataReport,
): void {
  if (tiffStart < 0 || tiffStart + 8 > view.byteLength) return
  const byteOrder = view.getUint16(tiffStart, false)
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return
  const little = byteOrder === 0x4949
  const magic = view.getUint16(tiffStart + 2, little)
  if (magic !== 0x002a) return

  const firstIfdOffset = view.getUint32(tiffStart + 4, little)
  const ifd0 = parseIfd(view, tiffStart, firstIfdOffset, little, IFD0_TAGS)
  for (const [k, v] of Object.entries(ifd0.entries)) {
    report.exif[k] = v
  }
  if (ifd0.entries['Orientation']) {
    const parsed = Number.parseInt(ifd0.entries['Orientation'], 10)
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 8) {
      report.orientation = parsed
    }
  }

  if (ifd0.exifPtr) {
    const sub = parseIfd(view, tiffStart, ifd0.exifPtr, little, EXIF_TAGS)
    for (const [k, v] of Object.entries(sub.entries)) {
      report.exif[k] = v
    }
  }
  if (ifd0.gpsPtr) {
    const gps = parseGpsIfd(view, tiffStart, ifd0.gpsPtr, little)
    if (gps) {
      report.hasGps = true
      report.gps = gps
    }
  }
}

export async function inspectImageMetadata(
  file: File,
  imgEl?: HTMLImageElement,
): Promise<ImageMetadataReport> {
  const buffer = await file.arrayBuffer()
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)

  const report: ImageMetadataReport = {
    format: file.type || guessMimeFromName(file.name),
    hasExif: false,
    hasGps: false,
    hasAlpha: false,
    exif: Object.create(null) as Record<string, string>,
    gps: null,
    pngText: Object.create(null) as Record<string, string>,
    segments: [],
  }

  // Detect alpha channel by sampling canvas if element provided
  if (imgEl) {
    try {
      const sample = document.createElement('canvas')
      const sw = Math.min(128, imgEl.naturalWidth || 128)
      const sh = Math.min(128, imgEl.naturalHeight || 128)
      sample.width = Math.max(1, sw)
      sample.height = Math.max(1, sh)
      const ctx = sample.getContext('2d')
      if (ctx) {
        ctx.drawImage(imgEl, 0, 0, sample.width, sample.height)
        const data = ctx.getImageData(0, 0, sample.width, sample.height).data
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] < 255) {
            report.hasAlpha = true
            break
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // Check JPEG signature (FF D8)
  if (view.byteLength >= 4 && view.getUint16(0, false) === 0xffd8) {
    report.format = 'JPEG'
    let offset = 2
    while (offset + 2 <= view.byteLength) {
      if (view.getUint8(offset) !== 0xff) break
      // Skip ITU-T T.81 §B.1.1.2 0xFF fill bytes before marker
      while (offset < view.byteLength && view.getUint8(offset) === 0xff) {
        offset++
      }
      if (offset >= view.byteLength) break
      const marker = view.getUint8(offset)
      offset++
      if (marker === 0x00) break
      if (marker === 0xd9 || marker === 0xda) {
        report.segments.push(marker === 0xda ? 'SOS (Image Data)' : 'EOI')
        break
      }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
      if (offset + 2 > view.byteLength) break
      const segLen = view.getUint16(offset, false)
      if (segLen < 2 || offset + segLen > view.byteLength) break

      if (marker >= 0xe0 && marker <= 0xef) {
        const appNum = marker - 0xe0
        const headerStr = readAscii(view, offset + 2, Math.min(12, segLen - 2))
        report.segments.push(`APP${appNum}${headerStr ? ` (${headerStr})` : ''}`)

        // APP1 Exif or XMP
        if (marker === 0xe1) {
          const app1Id = readAscii(view, offset + 2, Math.min(35, segLen - 2))
          if (app1Id === 'Exif') {
            report.hasExif = true
            parseTiffExif(view, offset + 8, report)
          } else if (
            app1Id.startsWith('http://ns.adobe.com/xap/1.0/') ||
            app1Id.startsWith('http://ns.adobe.com/xmp/extension/')
          ) {
            report.hasExif = true
          }
        } else if (marker === 0xe2) {
          const app2Id = readAscii(view, offset + 2, Math.min(12, segLen - 2))
          if (app2Id === 'ICC_PROFILE') {
            report.hasIcc = true
          }
        } else if (marker === 0xed && segLen > 2) {
          // APP13 Photoshop / IPTC metadata
          report.hasExif = true
        }
      } else if (marker === 0xfe) {
        const comment = readAscii(view, offset + 2, segLen - 2)
        report.segments.push('COM (Comment)')
        if (comment) {
          report.exif['JPEG Comment'] = comment
          report.hasExif = true
        }
      }

      offset += segLen
    }
  }
  // Check PNG signature (89 50 4E 47)
  else if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    report.format = 'PNG'
    let offset = 8
    while (offset + 12 <= view.byteLength) {
      const length = view.getUint32(offset, false)
      const chunkType = readAscii(view, offset + 4, 4)
      report.segments.push(chunkType)
      const dataStart = offset + 8
      if (length > view.byteLength - dataStart - 4) break

      if (chunkType === 'IHDR' && length >= 13) {
        const bitDepth = view.getUint8(dataStart + 8)
        const colorType = view.getUint8(dataStart + 9)
        const colorNames: Record<number, string> = {
          0: 'Grayscale',
          2: 'RGB',
          3: 'Indexed Palette',
          4: 'Grayscale + Alpha',
          6: 'RGBA',
        }
        report.exif['Bit Depth'] = `${bitDepth}-bit`
        report.exif['Color Type'] = colorNames[colorType] ?? `Type ${colorType}`
      } else if (chunkType === 'pHYs' && length >= 9) {
        const ppuX = view.getUint32(dataStart, false)
        const unit = view.getUint8(dataStart + 8)
        if (unit === 1 && ppuX > 0) {
          report.exif['DPI'] = `${Math.round(ppuX / 39.3701)} DPI`
        }
      } else if (chunkType === 'iCCP') {
        report.hasIcc = true
      } else if (chunkType === 'tEXt') {
        const chunkSlice = bytes.subarray(dataStart, dataStart + length)
        const nullIdx = chunkSlice.indexOf(0)
        if (nullIdx > 0) {
          const key = new TextDecoder('latin1').decode(chunkSlice.subarray(0, nullIdx))
          const val = new TextDecoder('latin1').decode(chunkSlice.subarray(nullIdx + 1))
          report.pngText[key] = val
          report.hasExif = true
        }
      } else if (chunkType === 'iTXt') {
        const chunkSlice = bytes.subarray(dataStart, dataStart + length)
        const keyEnd = chunkSlice.indexOf(0)
        if (keyEnd > 0 && keyEnd + 3 <= chunkSlice.length) {
          const key = new TextDecoder('latin1').decode(chunkSlice.subarray(0, keyEnd))
          const compressionFlag = chunkSlice[keyEnd + 1]
          // Skip compressionFlag (1) + compressionMethod (1)
          const langStart = keyEnd + 3
          const langEnd = chunkSlice.indexOf(0, langStart)
          const transEnd = langEnd >= 0 ? chunkSlice.indexOf(0, langEnd + 1) : -1
          if (transEnd >= 0) {
            const textBytes = chunkSlice.subarray(transEnd + 1)
            if (compressionFlag === 0) {
              report.pngText[key] = new TextDecoder('utf-8', { fatal: false }).decode(textBytes)
            } else {
              report.pngText[key] = `[Compressed iTXt, ${formatBytes(textBytes.byteLength)}]`
            }
          } else {
            report.pngText[key] = `[iTXt, ${formatBytes(length)}]`
          }
          report.hasExif = true
        }
      } else if (chunkType === 'zTXt') {
        const chunkSlice = bytes.subarray(dataStart, dataStart + length)
        const keyEnd = chunkSlice.indexOf(0)
        if (keyEnd > 0) {
          const key = new TextDecoder('latin1').decode(chunkSlice.subarray(0, keyEnd))
          const payloadLen = Math.max(0, chunkSlice.length - keyEnd - 2)
          report.pngText[key] = `[Compressed zTXt, ${formatBytes(payloadLen)}]`
          report.hasExif = true
        }
      } else if (chunkType === 'eXIf') {
        report.hasExif = true
        if (length >= 14 && readAscii(view, dataStart, 4) === 'Exif') {
          parseTiffExif(view, dataStart + 6, report)
        } else {
          parseTiffExif(view, dataStart, report)
        }
      }

      offset += 12 + length
      if (chunkType === 'IEND') break
    }
  } else if (
    bytes.length >= 12 &&
    readAscii(view, 0, 4) === 'RIFF' &&
    readAscii(view, 8, 4) === 'WEBP'
  ) {
    report.format = 'WebP'
    let offset = 12
    while (offset + 8 <= view.byteLength) {
      const chunk = readAscii(view, offset, 4)
      const size = view.getUint32(offset + 4, true)
      const dataStart = offset + 8
      if (size > view.byteLength - dataStart) break
      report.segments.push(chunk)
      if (chunk === 'EXIF') {
        report.hasExif = true
        if (size >= 14 && readAscii(view, dataStart, 4) === 'Exif') {
          parseTiffExif(view, dataStart + 6, report)
        } else {
          parseTiffExif(view, dataStart, report)
        }
      } else if (chunk === 'XMP ') {
        report.hasExif = true
      } else if (chunk === 'ICCP') {
        report.hasIcc = true
      }
      const nextOffset = offset + 8 + size + (size % 2)
      if (nextOffset <= offset) break
      offset = nextOffset
    }
  }

  return report
}

/**
 * Losslessly removes EXIF/XMP/Comment segments (APP1-APP13, COM) from JPEG bytes
 * without re-encoding image pixel data.
 */
export function stripJpegMetadataLossless(
  buffer: ArrayBuffer,
  options?: { preserveIcc?: boolean },
): Blob | null {
  const preserveIcc = options?.preserveIcc ?? false
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 4 || view.getUint16(0, false) !== 0xffd8) {
    return null
  }

  const kept: Uint8Array[] = [bytes.slice(0, 2)]
  let offset = 2
  let reachedImageData = false

  while (offset + 2 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null
    }
    // Skip ITU-T T.81 §B.1.1.2 0xFF fill bytes preceding a marker
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset++
    }
    if (offset >= bytes.length) {
      return null
    }
    const marker = bytes[offset]
    offset++
    if (marker === 0x00) {
      return null
    }
    if (marker === 0xda || marker === 0xd9) {
      // SOS or EOI: keep canonical marker prefix and rest of stream intact
      kept.push(new Uint8Array([0xff, marker]), bytes.slice(offset))
      reachedImageData = true
      break
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(new Uint8Array([0xff, marker]))
      continue
    }
    if (offset + 2 > bytes.length) {
      return null
    }
    const segLen = view.getUint16(offset, false)
    const segEnd = offset + segLen
    if (segLen < 2 || segEnd > bytes.length) {
      return null
    }

    // Strip APP1..APP13 (EXIF, XMP, ICC/IPTC/Photoshop) and COM (0xFE); keep APP0 (JFIF) & APP14 (Adobe).
    // Optionally preserve APP2 ICC_PROFILE segments to keep P3/AdobeRGB color fidelity.
    const isIccApp2 =
      preserveIcc &&
      marker === 0xe2 &&
      segLen >= 14 &&
      readAscii(view, offset + 2, 11) === 'ICC_PROFILE'

    const shouldStrip =
      !isIccApp2 && ((marker >= 0xe1 && marker <= 0xed) || marker === 0xfe)

    if (!shouldStrip) {
      kept.push(new Uint8Array([0xff, marker]), bytes.slice(offset, segEnd))
    }
    offset = segEnd
  }

  if (!reachedImageData) {
    return null
  }

  return new Blob(kept as BlobPart[], { type: 'image/jpeg' })
}
