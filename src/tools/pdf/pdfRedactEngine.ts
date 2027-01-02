import { loadPdfJsLib } from './pdfSharedUtils'

export interface RedactBox {
  id: string
  /** 0-based page index */
  pageIndex: number
  /** Normalized coordinates [0..1] in visual top-left viewport space */
  x: number
  y: number
  w: number
  h: number
  source: 'manual' | 'auto'
  label?: string
}

export type PiiPresetId = 'email' | 'phone' | 'idcard' | 'ip'

const PII_PATTERNS: Record<PiiPresetId, RegExp> = {
  email: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{4}/g,
  idcard: /\b(?:\d{3}-\d{2}-\d{4}|\d{17}[\dXx]|\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/g,
  ip: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
}

interface RedactExportOptions {
  fillColor: string
  dpi: number // 150 | 200 | 240
  flattenAllPages: boolean
  stripMetadata: boolean
}

/**
 * Scans every page's PDF.js text layer for custom keywords and/or PII regexes,
 * returning normalized [0..1] viewport-space boxes accurate across /Rotate & /CropBox.
 */
export async function findAutoRedactionBoxes(
  pdfBytes: Uint8Array,
  keywords: string[],
  piiPresets: PiiPresetId[],
): Promise<RedactBox[]> {
  const cleanKeywords = keywords
    .map((k) => k.trim())
    .filter((k) => k.length >= 2)
  if (cleanKeywords.length === 0 && piiPresets.length === 0) return []

  const pdfjs = await loadPdfJsLib()
  const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice() })
  const pdf = await loadingTask.promise
  const boxes: RedactBox[] = []
  let seq = 1

  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const vp = page.getViewport({ scale: 1 })
      const textContent = await page.getTextContent()

      for (const rawItem of textContent.items) {
        if (!('str' in rawItem) || !rawItem.str || !rawItem.str.trim()) continue
        const str = rawItem.str
        const matches: Array<{ start: number; end: number; label: string }> = []

        for (const kw of cleanKeywords) {
          const lowerStr = str.toLowerCase()
          const lowerKw = kw.toLowerCase()
          let from = 0
          while (from < lowerStr.length) {
            const idx = lowerStr.indexOf(lowerKw, from)
            if (idx === -1) break
            matches.push({ start: idx, end: idx + lowerKw.length, label: kw })
            from = idx + lowerKw.length
          }
        }

        for (const preset of piiPresets) {
          const rx = new RegExp(PII_PATTERNS[preset].source, 'gi')
          let m: RegExpExecArray | null
          while ((m = rx.exec(str)) !== null) {
            if (m[0].length < 4) continue
            matches.push({ start: m.index, end: m.index + m[0].length, label: preset.toUpperCase() })
          }
        }

        if (matches.length === 0) continue

        // Transform PDF user-space item box into viewport coordinates (handles /Rotate & /CropBox)
        const tx = pdfjs.Util.transform(vp.transform, rawItem.transform)
        const fontHeight = Math.max(6, Math.hypot(tx[2], tx[3]))
        const itemWidth = Math.max(4, rawItem.width * vp.scale)
        const baseX = tx[4]
        const baseY = tx[5]
        const totalChars = Math.max(1, str.length)

        for (const match of matches) {
          const startRatio = match.start / totalChars
          const spanRatio = Math.max(0.08, (match.end - match.start) / totalChars)
          const padX = 2
          const padY = 2
          const bx = baseX + itemWidth * startRatio - padX
          const by = baseY - fontHeight * 0.92 - padY
          const bw = itemWidth * spanRatio + padX * 2
          const bh = fontHeight * 1.18 + padY * 2

          const nx = Math.max(0, Math.min(1, bx / vp.width))
          const ny = Math.max(0, Math.min(1, by / vp.height))
          const nw = Math.max(0.01, Math.min(1 - nx, bw / vp.width))
          const nh = Math.max(0.01, Math.min(1 - ny, bh / vp.height))

          boxes.push({
            id: `auto-${pageNum}-${seq++}`,
            pageIndex: pageNum - 1,
            x: nx,
            y: ny,
            w: nw,
            h: nh,
            source: 'auto',
            label: match.label,
          })
        }
      }
    }
    return boxes
  } finally {
    await loadingTask.destroy()
  }
}

/**
 * Permanently burns redaction boxes into affected pages by rendering them to static raster
 * images and rebuilding the PDF, destroying underlying selectable text completely.
 */
export async function exportRedactedPdf(
  sourceBytes: Uint8Array,
  boxes: ReadonlyArray<RedactBox>,
  options: RedactExportOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const { PDFDocument, PDFName } = await import('@cantoo/pdf-lib')
  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false })
  const outDoc = await PDFDocument.create()

  const boxesByPage = new Map<number, RedactBox[]>()
  for (const box of boxes) {
    const arr = boxesByPage.get(box.pageIndex) ?? []
    arr.push(box)
    boxesByPage.set(box.pageIndex, arr)
  }

  const pdfjs = await loadPdfJsLib()
  const loadingTask = pdfjs.getDocument({ data: sourceBytes.slice() })
  const pdf = await loadingTask.promise
  const totalPages = srcDoc.getPageCount()
  const targetScale = Math.min(3.5, Math.max(1.5, options.dpi / 72))

  try {
    for (let i = 0; i < totalPages; i++) {
      const pageBoxes = boxesByPage.get(i) ?? []
      const mustRasterize = options.flattenAllPages || pageBoxes.length > 0

      if (!mustRasterize) {
        const [copied] = await outDoc.copyPages(srcDoc, [i])
        outDoc.addPage(copied)
      } else {
        const page = await pdf.getPage(i + 1)
        const vp1 = page.getViewport({ scale: 1 })
        const cappedScale = Math.min(
          targetScale,
          3400 / Math.max(1, vp1.width),
          3400 / Math.max(1, vp1.height),
        )
        const vp = page.getViewport({ scale: cappedScale })

        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(vp.width))
        canvas.height = Math.max(1, Math.round(vp.height))
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise

          // Permanently burn opaque redaction rectangles into the pixel buffer
          ctx.fillStyle = options.fillColor || '#000000'
          for (const b of pageBoxes) {
            const rx = Math.floor(b.x * canvas.width)
            const ry = Math.floor(b.y * canvas.height)
            const rw = Math.ceil(b.w * canvas.width)
            const rh = Math.ceil(b.h * canvas.height)
            ctx.fillRect(rx, ry, rw, rh)
          }

          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((bl) => resolve(bl), 'image/jpeg', 0.92),
          )
          if (blob) {
            const jpgBytes = new Uint8Array(await blob.arrayBuffer())
            const embedded = await outDoc.embedJpg(jpgBytes)
            const outPage = outDoc.addPage([vp1.width, vp1.height])
            outPage.drawImage(embedded, {
              x: 0,
              y: 0,
              width: vp1.width,
              height: vp1.height,
            })
          }
        }
      }
      onProgress?.(i + 1, totalPages)
    }

    if (options.stripMetadata) {
      outDoc.setTitle('')
      outDoc.setAuthor('')
      outDoc.setSubject('')
      outDoc.setKeywords([])
      outDoc.setProducer('')
      outDoc.setCreator('')
      outDoc.catalog.delete(PDFName.of('Metadata'))
    }

    return outDoc.save({ useObjectStreams: true })
  } finally {
    await loadingTask.destroy()
  }
}

export async function generateRedactDemoPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)

  const page = doc.addPage([595.28, 841.89])
  page.drawRectangle({ x: 0, y: 745, width: 595.28, height: 96.89, color: rgb(0.11, 0.13, 0.18) })
  page.drawText('CONFIDENTIAL HR & VENDOR AGREEMENT', {
    x: 48,
    y: 798,
    size: 18,
    font: bold,
    color: rgb(1, 1, 1),
  })
  page.drawText('Sample Document — Try Auto-Find PII or Drag Boxes to Permanently Redact', {
    x: 48,
    y: 772,
    size: 10,
    font: reg,
    color: rgb(0.75, 0.78, 0.85),
  })

  const lines = [
    'Contractor Name: Jordan Rivera (Project Orion)',
    'Primary Email: jordan.rivera@example-corp.com',
    'Direct Phone: +1-415-555-0194',
    'Tax / SSN Reference: 123-45-6789',
    'Approved Wire Server IP: 192.168.42.108',
    'Compensation Rate: $14,500 USD / month (Net 15)',
    '',
    'Notes: Standard visual overlays only hide text visually while leaving it selectable.',
    'This studio burns redaction masks directly into the rasterized page pixels so',
    'redacted strings cannot be copied, searched, or extracted from the exported PDF.',
  ]

  lines.forEach((line, idx) => {
    page.drawText(line, {
      x: 48,
      y: 690 - idx * 28,
      size: 12,
      font: idx < 6 ? bold : reg,
      color: rgb(0.14, 0.16, 0.2),
    })
  })

  return doc.save()
}
