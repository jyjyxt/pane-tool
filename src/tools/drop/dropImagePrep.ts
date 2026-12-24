/**
 * Client-side privacy image preparation for Private Drop (/drop).
 *
 * Automatically strips EXIF/GPS/camera metadata by redrawing onto a bounded canvas,
 * smartly compresses oversized phone photos for fast WeChat loading, and optionally
 * burns a tiled diagonal anti-misuse watermark directly into pixels before encryption.
 */

import { replaceExtension } from '#/tools/image/imageUtils'

export const DROP_IMAGE_MAX_DIM = 2048
const WATERMARK_MAX_LEN = 48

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

function loadBitmapOrImage(file: Blob): Promise<{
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
 * and optionally burns a tiled diagonal anti-misuse watermark.
 */
export async function prepareDropImage(
  file: File,
  options?: {
    watermarkText?: string
    maxDimension?: number
  },
): Promise<PreparedDropImage> {
  const maxDim = Math.max(256, Math.min(4096, options?.maxDimension ?? DROP_IMAGE_MAX_DIM))
  const watermark = options?.watermarkText?.trim() ?? ''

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
    // otherwise composite onto white before encoding JPEG for universal WeChat compatibility.
    let outputBlob: Blob | null = null

    if (isPngInput && targetW <= 1800 && targetH <= 1800) {
      ctx.drawImage(loaded.source, 0, 0, targetW, targetH)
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
    }
  } finally {
    loaded.cleanup()
  }
}
