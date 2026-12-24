/**
 * Client-side privacy image preparation for Private Drop (/drop).
 *
 * Automatically strips EXIF/GPS/camera metadata by redrawing onto a bounded canvas,
 * smartly compresses oversized phone photos for fast chat loading, burns permanent
 * pixel-level redaction strokes (mosaic or solid bar, Safari/iOS safe without ctx.filter),
 * and optionally stamps a tiled diagonal anti-misuse watermark directly into pixels before encryption.
 */

import { replaceExtension } from '#/tools/image/imageUtils'

export const DROP_IMAGE_MAX_DIM = 2048
const WATERMARK_MAX_LEN = 64

export type RedactionMode = 'mosaic' | 'solid'

export interface RedactionStroke {
  id: string
  mode: RedactionMode
  /** Brush diameter as a fraction of min(width, height), e.g. 0.04..0.12 */
  size: number
  /** Normalized [0..1] image coordinates */
  points: Array<{ x: number; y: number }>
}

export interface PreparedDropImage {
  blob: Blob
  name: string
  type: string
  width: number
  height: number
  originalSize: number
  compressedSize: number
  metadataStripped: boolean
  watermarked: boolean
  redacted: boolean
}

export function getTodayYmd(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatWatermarkWithDate(rawText: string, includeDate: boolean): string {
  const trimmed = rawText.trim()
  if (!trimmed) return ''
  if (!includeDate) return trimmed.slice(0, WATERMARK_MAX_LEN)
  const today = getTodayYmd()
  if (trimmed.includes(today)) return trimmed.slice(0, WATERMARK_MAX_LEN)
  return `${today} ${trimmed}`.slice(0, WATERMARK_MAX_LEN)
}

export function isRasterImageFile(file: Pick<File, 'name' | 'type'>): boolean {
  const type = (file.type || '').toLowerCase()
  const name = (file.name || '').toLowerCase()
  // Never rasterize SVG (keep as raw file to avoid script/taint edge cases)
  if (type === 'image/svg+xml' || name.endsWith('.svg')) return false
  // Preserve animated GIFs as raw files so animation is not lost
  if (type === 'image/gif' || name.endsWith('.gif')) return false
  if (type.startsWith('image/')) return true
  return /\.(?:jpe?g|png|webp|avif|bmp|heic|heif)$/i.test(name)
}

export function loadBitmapOrImage(file: Blob): Promise<{
  source: CanvasImageSource
  width: number
  height: number
  cleanup: () => void
}> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      const width = img.naturalWidth || img.width || 1
      const height = img.naturalHeight || img.height || 1
      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(url),
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('IMAGE_DECODE_FAILED'))
    }
    img.src = url
  })
}

function drawStrokePath(
  ctx: CanvasRenderingContext2D,
  stroke: RedactionStroke,
  width: number,
  height: number,
): void {
  if (stroke.points.length === 0) return
  const minDim = Math.max(1, Math.min(width, height))
  const brushPx = Math.max(6, Math.min(minDim * 0.25, stroke.size * minDim))

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = brushPx

  if (stroke.points.length === 1) {
    const p = stroke.points[0]
    ctx.beginPath()
    ctx.arc(p.x * width, p.y * height, brushPx / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }

  ctx.beginPath()
  ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height)
  for (let i = 1; i < stroke.points.length; i++) {
    ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height)
  }
  ctx.stroke()
}

/**
 * Burns permanent, irreversible redaction strokes directly onto canvas pixels.
 * Uses pure nearest-neighbor downscale/upscale pixelation (never ctx.filter)
 * and clears underlying alpha on transparent PNGs before painting mosaic blocks
 * so zero original pixels can bleed through.
 */
export function applyRedactionStrokes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: ReadonlyArray<RedactionStroke>,
): void {
  if (!strokes || strokes.length === 0) return

  const mosaicStrokes = strokes.filter((s) => s.mode === 'mosaic' && s.points.length > 0)
  const solidStrokes = strokes.filter((s) => s.mode === 'solid' && s.points.length > 0)

  if (mosaicStrokes.length > 0) {
    const blockPx = Math.max(10, Math.min(36, Math.round(Math.min(width, height) * 0.024)))
    const smallW = Math.max(1, Math.ceil(width / blockPx))
    const smallH = Math.max(1, Math.ceil(height / blockPx))

    // 1. Downscale current canvas onto tiny buffer (averaging blocks)
    const tinyCanvas = document.createElement('canvas')
    tinyCanvas.width = smallW
    tinyCanvas.height = smallH
    const tinyCtx = tinyCanvas.getContext('2d')

    // 2. Build opaque pixelated version at full resolution
    const mosaicCanvas = document.createElement('canvas')
    mosaicCanvas.width = width
    mosaicCanvas.height = height
    const mosaicCtx = mosaicCanvas.getContext('2d')

    // 3. Build brush stroke mask
    const maskCanvas = document.createElement('canvas')
    maskCanvas.width = width
    maskCanvas.height = height
    const maskCtx = maskCanvas.getContext('2d')

    if (tinyCtx && mosaicCtx && maskCtx) {
      tinyCtx.fillStyle = '#e5e7eb'
      tinyCtx.fillRect(0, 0, smallW, smallH)
      tinyCtx.imageSmoothingEnabled = true
      tinyCtx.drawImage(ctx.canvas, 0, 0, smallW, smallH)

      mosaicCtx.imageSmoothingEnabled = false
      mosaicCtx.drawImage(tinyCanvas, 0, 0, smallW, smallH, 0, 0, width, height)

      maskCtx.fillStyle = '#000000'
      maskCtx.strokeStyle = '#000000'
      for (const stroke of mosaicStrokes) {
        drawStrokePath(maskCtx, stroke, width, height)
      }

      // Clip mosaic strictly to brush mask
      mosaicCtx.globalCompositeOperation = 'destination-in'
      mosaicCtx.drawImage(maskCanvas, 0, 0)
      mosaicCtx.globalCompositeOperation = 'source-over'

      // Erase original pixels under the mask first (prevents transparent PNG ghosting)
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.drawImage(maskCanvas, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.drawImage(mosaicCanvas, 0, 0)
      ctx.restore()
    }
  }

  if (solidStrokes.length > 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#111827'
    ctx.strokeStyle = '#111827'
    for (const stroke of solidStrokes) {
      drawStrokePath(ctx, stroke, width, height)
    }
    ctx.restore()
  }
}

function drawTiledWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rawText: string,
): void {
  const text = rawText.trim().slice(0, WATERMARK_MAX_LEN)
  if (!text) return

  const diag = Math.hypot(width, height)
  const fontSize = Math.max(15, Math.min(44, Math.round(Math.min(width, height) * 0.036)))

  ctx.save()
  ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const measured = Math.max(ctx.measureText(text).width, fontSize * 4)
  const stepX = Math.max(measured + fontSize * 2.8, Math.round(width * 0.36))
  const stepY = Math.max(fontSize * 4.2, Math.round(height * 0.2))

  ctx.translate(width / 2, height / 2)
  ctx.rotate((-28 * Math.PI) / 180)

  const halfSpan = Math.ceil(diag * 0.75)
  const maxCols = 16
  const maxRows = 16
  const cols = Math.min(maxCols, Math.ceil((halfSpan * 2) / stepX) + 1)
  const rows = Math.min(maxRows, Math.ceil((halfSpan * 2) / stepY) + 1)

  const startX = -((cols - 1) * stepX) / 2
  const startY = -((rows - 1) * stepY) / 2

  ctx.lineWidth = Math.max(1.5, fontSize * 0.08)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)'
  ctx.fillStyle = 'rgba(15, 23, 42, 0.30)'

  for (let r = 0; r < rows; r++) {
    const offsetX = r % 2 === 1 ? stepX * 0.5 : 0
    const y = startY + r * stepY
    for (let c = 0; c < cols; c++) {
      const x = startX + c * stepX + offsetX
      ctx.strokeText(text, x, y)
      ctx.fillText(text, x, y)
    }
  }

  ctx.restore()
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality)
    } catch {
      resolve(null)
    }
  })
}

/**
 * Redraws a raster image to strip EXIF/GPS metadata, bounds dimensions for mobile speed,
 * burns any user redaction strokes permanently into pixels, and optionally stamps a
 * tiled diagonal anti-misuse watermark.
 */
export async function prepareDropImage(
  file: File,
  options?: {
    watermarkText?: string
    redactionStrokes?: ReadonlyArray<RedactionStroke>
    maxDimension?: number
  },
): Promise<PreparedDropImage> {
  const maxDim = Math.max(256, Math.min(4096, options?.maxDimension ?? DROP_IMAGE_MAX_DIM))
  const watermark = options?.watermarkText?.trim() ?? ''
  const strokes = options?.redactionStrokes ?? []

  const loaded = await loadBitmapOrImage(file)
  try {
    const scale = Math.min(1, maxDim / Math.max(loaded.width, loaded.height))
    const targetW = Math.max(1, Math.round(loaded.width * scale))
    const targetH = Math.max(1, Math.round(loaded.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE')
    }

    const isPngInput =
      file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')

    // Keep PNG transparency intact for screenshots when PNG output stays compact;
    // otherwise composite onto white before encoding JPEG for universal chat compatibility.
    let outputBlob: Blob | null = null

    if (isPngInput && targetW <= 1800 && targetH <= 1800) {
      ctx.drawImage(loaded.source, 0, 0, targetW, targetH)
      if (strokes.length > 0) {
        applyRedactionStrokes(ctx, targetW, targetH, strokes)
      }
      if (watermark) {
        drawTiledWatermark(ctx, targetW, targetH, watermark)
      }
      const pngBlob = await canvasToBlob(canvas, 'image/png')
      if (pngBlob && pngBlob.size <= 900 * 1024) {
        outputBlob = pngBlob
      }
    }

    if (!outputBlob) {
      ctx.clearRect(0, 0, targetW, targetH)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, targetW, targetH)
      ctx.drawImage(loaded.source, 0, 0, targetW, targetH)
      if (strokes.length > 0) {
        applyRedactionStrokes(ctx, targetW, targetH, strokes)
      }
      if (watermark) {
        drawTiledWatermark(ctx, targetW, targetH, watermark)
      }
      outputBlob = await canvasToBlob(canvas, 'image/jpeg', 0.86)
      if (outputBlob && outputBlob.size > 1.6 * 1024 * 1024) {
        const smaller = await canvasToBlob(canvas, 'image/jpeg', 0.74)
        if (smaller && smaller.size < outputBlob.size) {
          outputBlob = smaller
        }
      }
    }

    if (!outputBlob) {
      throw new Error('IMAGE_ENCODE_FAILED')
    }

    const actualMime = outputBlob.type || 'image/jpeg'
    const ext =
      actualMime === 'image/png'
        ? 'png'
        : actualMime === 'image/webp'
          ? 'webp'
          : 'jpg'
    const outName = replaceExtension(file.name || `photo.${ext}`, ext)

    return {
      blob: outputBlob,
      name: outName,
      type: actualMime,
      width: targetW,
      height: targetH,
      originalSize: file.size,
      compressedSize: outputBlob.size,
      metadataStripped: true,
      watermarked: Boolean(watermark),
      redacted: strokes.length > 0,
    }
  } finally {
    loaded.cleanup()
  }
}
