import { loadPdfJsLib } from './pdfSharedUtils'

export type CompressPresetId = 'lossless' | 'balanced' | 'compact' | 'custom'

export interface CompressOptions {
  preset: CompressPresetId
  dpi: number // 72..240
  jpegQuality: number // 0.3..0.95
  grayscale: boolean
  stripMetadata: boolean
}

export const COMPRESS_PRESETS: Record<
  Exclude<CompressPresetId, 'custom'>,
  Omit<CompressOptions, 'preset'>
> = {
  lossless: {
    dpi: 150,
    jpegQuality: 0.9,
    grayscale: false,
    stripMetadata: true,
  },
  balanced: {
    dpi: 144,
    jpegQuality: 0.72,
    grayscale: false,
    stripMetadata: true,
  },
  compact: {
    dpi: 96,
    jpegQuality: 0.52,
    grayscale: false,
    stripMetadata: true,
  },
}

export interface CompressResult {
  bytes: Uint8Array
  originalBytes: number
  compressedBytes: number
  pageCount: number
  usedOriginalFallback: boolean
}

const MAX_CANVAS_DIM = 3200

function applyGrayscalePixels(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8
    d[i] = lum
    d[i + 1] = lum
    d[i + 2] = lum
  }
  ctx.putImageData(img, 0, 0)
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const q = Math.min(0.95, Math.max(0.25, quality))
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/jpeg', q)
  })
  if (blob) {
    return new Uint8Array(await blob.arrayBuffer())
  }
  // Fallback via data URL if toBlob returns null
  const dataUrl = canvas.toDataURL('image/jpeg', q)
  const base64 = dataUrl.split(',')[1] ?? ''
  const bin = atob(base64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export async function compressPdfBytes(
  sourceBytes: Uint8Array,
  options: CompressOptions,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<CompressResult> {
  const { PDFDocument, PDFName } = await import('@cantoo/pdf-lib')

  if (options.preset === 'lossless') {
    const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false })
    if (options.stripMetadata) {
      doc.setTitle('')
      doc.setAuthor('')
      doc.setSubject('')
      doc.setKeywords([])
      doc.setProducer('')
      doc.setCreator('')
      doc.catalog.delete(PDFName.of('Metadata'))
    }
    const out = await doc.save({ useObjectStreams: true, addDefaultPage: false })
    const pageCount = doc.getPageCount()
    onProgress?.(pageCount, pageCount)
    const smaller = out.byteLength < sourceBytes.byteLength
    return {
      bytes: smaller ? out : sourceBytes,
      originalBytes: sourceBytes.byteLength,
      compressedBytes: smaller ? out.byteLength : sourceBytes.byteLength,
      pageCount,
      usedOriginalFallback: !smaller,
    }
  }

  // Image-recompressed raster pass via PDF.js + JPEG embedding
  const pdfjs = await loadPdfJsLib()
  const loadingTask = pdfjs.getDocument({ data: sourceBytes.slice() })
  const pdf = await loadingTask.promise
  const totalPages = pdf.numPages

  try {
    const outDoc = await PDFDocument.create()
    const targetDpi = Math.min(240, Math.max(60, options.dpi))
    const baseScale = targetDpi / 72

    for (let i = 1; i <= totalPages; i++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const page = await pdf.getPage(i)
      const vp1 = page.getViewport({ scale: 1 })
      const maxDimScale = Math.min(
        baseScale,
        MAX_CANVAS_DIM / Math.max(1, vp1.width),
        MAX_CANVAS_DIM / Math.max(1, vp1.height),
      )
      const vp = page.getViewport({ scale: Math.max(0.25, maxDimScale) })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) continue

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise

      if (options.grayscale) {
        applyGrayscalePixels(canvas)
      }

      const jpgBytes = await canvasToJpegBytes(canvas, options.jpegQuality)
      const embedded = await outDoc.embedJpg(jpgBytes)
      const outPage = outDoc.addPage([vp1.width, vp1.height])
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: vp1.width,
        height: vp1.height,
      })

      onProgress?.(i, totalPages)
    }

    if (options.stripMetadata) {
      outDoc.setProducer('')
      outDoc.setCreator('')
    }

    const outBytes = await outDoc.save({ useObjectStreams: true })
    const smaller = outBytes.byteLength < sourceBytes.byteLength
    return {
      bytes: smaller ? outBytes : sourceBytes,
      originalBytes: sourceBytes.byteLength,
      compressedBytes: smaller ? outBytes.byteLength : sourceBytes.byteLength,
      pageCount: totalPages,
      usedOriginalFallback: !smaller,
    }
  } finally {
    await loadingTask.destroy()
  }
}

/** Generates a 3-page demo PDF containing uncompressed PNG artwork so compression savings are clearly visible. */
export async function generateCompressDemoPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)

  const palettes: Array<[string, string, string]> = [
    ['#1d4ed8', '#9333ea', 'Q4 Marketing Deck — Visual Cover'],
    ['#0f766e', '#0284c7', 'Product Photography & Print Asset'],
    ['#b45309', '#be123c', 'Scanned Receipt & Appendix Pack'],
  ]

  for (let i = 0; i < palettes.length; i++) {
    const [c1, c2, title] = palettes[i]
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 800
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 1200, 800)
      grad.addColorStop(0, c1)
      grad.addColorStop(1, c2)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 1200, 800)
      // Deterministic rich noise/shapes so PNG is realistically large
      for (let k = 0; k < 240; k++) {
        const x = ((k * 197 + i * 73) % 1160) + 20
        const y = ((k * 313 + i * 41) % 760) + 20
        const r = 12 + ((k * 29) % 48)
        ctx.fillStyle = `rgba(255,255,255,${0.05 + ((k % 7) * 0.025)})`
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 42px sans-serif'
      ctx.fillText(title, 64, 140)
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    const page = doc.addPage([595.28, 841.89])
    if (blob) {
      const pngBytes = new Uint8Array(await blob.arrayBuffer())
      const img = await doc.embedPng(pngBytes)
      page.drawImage(img, { x: 40, y: 360, width: 515, height: 343 })
    }
    page.drawText(`PAGE ${i + 1} · HIGH-RESOLUTION DEMO`, {
      x: 40,
      y: 760,
      size: 16,
      font: bold,
      color: rgb(0.12, 0.14, 0.18),
    })
    page.drawText(
      'Contains an embedded high-resolution raster figure to demonstrate real file-size reduction across Balanced and Compact presets.',
      {
        x: 40,
        y: 310,
        size: 12,
        font: reg,
        color: rgb(0.3, 0.32, 0.38),
        maxWidth: 515,
      },
    )
  }

  return doc.save({ useObjectStreams: false })
}
