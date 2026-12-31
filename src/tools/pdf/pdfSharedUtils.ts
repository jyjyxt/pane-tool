/**
 * Shared client-side PDF utilities: formatting, filename handling, UTF-8 ZIP archive builder,
 * lazy PDF.js loader, and blank-page detection.
 */

export function formatPdfBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Strip only the final filename extension (safe for multi-dot filenames). */
export function stripPdfExt(fileName: string): string {
  const trimmed = fileName.trim()
  if (!trimmed) return 'document'
  return trimmed.replace(/\.[^.]+$/, '') || 'document'
}

export function createPdfFileFromBytes(bytes: Uint8Array, fileName: string): File {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const safeName = fileName.toLowerCase().endsWith('.pdf') ? fileName : `${fileName}.pdf`
  return new File([copy], safeName, { type: 'application/pdf' })
}

let pdfJsLoadPromise: Promise<typeof import('pdfjs-dist')> | null = null

export async function loadPdfJsLib(): Promise<typeof import('pdfjs-dist')> {
  if (!pdfJsLoadPromise) {
    pdfJsLoadPromise = (async () => {
      const pdfjs = await import('pdfjs-dist')
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default
      }
      return pdfjs
    })().catch((err) => {
      pdfJsLoadPromise = null
      throw err
    })
  }
  return pdfJsLoadPromise
}

/**
 * Inspects a rendered page canvas to determine whether the page is visually blank.
 * Ignores outer 4% border margin (scanner shadows/edges) and counts non-white pixels.
 */
export function isPageCanvasBlank(
  canvas: HTMLCanvasElement,
  options?: { whiteThreshold?: number; maxInkRatio?: number },
): boolean {
  const whiteThreshold = options?.whiteThreshold ?? 242
  const maxInkRatio = options?.maxInkRatio ?? 0.0025
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return false
  const { width, height } = canvas
  if (width <= 0 || height <= 0) return true

  const marginX = Math.floor(width * 0.04)
  const marginY = Math.floor(height * 0.04)
  const x0 = Math.min(marginX, width - 1)
  const y0 = Math.min(marginY, height - 1)
  const rw = Math.max(1, width - x0 * 2)
  const rh = Math.max(1, height - y0 * 2)

  const data = ctx.getImageData(x0, y0, rw, rh).data
  const totalPixels = rw * rh
  let inkPixels = 0
  const maxInkCount = Math.ceil(totalPixels * maxInkRatio)

  // Sample every 2nd pixel for speed on thumbnails
  for (let i = 0; i < data.length; i += 8) {
    const a = data[i + 3]
    if (a < 16) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const lum = (r * 77 + g * 150 + b * 29) >> 8
    if (lum < whiteThreshold) {
      inkPixels += 2
      if (inkPixels > maxInkCount) return false
    }
  }
  return true
}

// Pure-JS STORE ZIP archive builder with UTF-8 filename flag (0x0800)
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    tbl[i] = c >>> 0
  }
  return tbl
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

export function buildPdfZipArchive(
  files: ReadonlyArray<{ name: string; data: Uint8Array }>,
): Blob {
  const enc = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const f of files) {
    const nameBytes = enc.encode(f.name)
    const crc = crc32(f.data)
    const size = f.data.byteLength

    const local = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
    lv.setUint16(8, 0, true) // STORE
    lv.setUint32(14, crc, true)
    lv.setUint32(18, size, true)
    lv.setUint32(22, size, true)
    lv.setUint16(26, nameBytes.length, true)
    local.set(nameBytes, 30)
    localParts.push(local, f.data)

    const central = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true) // UTF-8 filename flag
    cv.setUint16(10, 0, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, size, true)
    cv.setUint32(24, size, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint32(42, offset, true)
    central.set(nameBytes, 46)
    centralParts.push(central)

    offset += local.byteLength + size
  }

  const centralSize = centralParts.reduce((s, p) => s + p.byteLength, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, files.length, true)
  ev.setUint16(10, files.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)

  const parts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ]
  return new Blob(parts, { type: 'application/zip' })
}
