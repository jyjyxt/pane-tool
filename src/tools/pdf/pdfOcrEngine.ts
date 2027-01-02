import { loadPdfJsLib } from './pdfSharedUtils'

export type OcrLanguageId = 'eng' | 'chi_sim' | 'chi_tra' | 'jpn' | 'kor' | 'deu' | 'fra' | 'spa'

export interface OcrProgress {
  pageIndex: number // 1-based
  totalPages: number
  stage: 'loading-engine' | 'rendering' | 'recognizing' | 'merging'
  pagePct: number // 0..100
}

interface PdfOcrPageResult {
  pageNumber: number
  text: string
  confidence: number
}

export interface PdfOcrResult {
  searchablePdfBytes: Uint8Array
  pages: PdfOcrPageResult[]
  fullText: string
  avgConfidence: number
}

export async function runPdfOcr(
  sourceBytes: Uint8Array,
  language: OcrLanguageId,
  options: { dpi?: number; pdfTitle?: string },
  onProgress?: (p: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<PdfOcrResult> {
  const pdfjs = await loadPdfJsLib()
  const loadingTask = pdfjs.getDocument({ data: sourceBytes.slice() })
  const pdf = await loadingTask.promise
  const totalPages = pdf.numPages
  const targetDpi = Math.min(240, Math.max(120, options.dpi ?? 180))

  onProgress?.({ pageIndex: 0, totalPages, stage: 'loading-engine', pagePct: 0 })

  const { createWorker } = await import('tesseract.js')
  let activePageIdx = 1
  const worker = await createWorker(language, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.({
          pageIndex: activePageIdx,
          totalPages,
          stage: 'recognizing',
          pagePct: Math.round(m.progress * 100),
        })
      }
    },
  })

  try {
    const { PDFDocument } = await import('@cantoo/pdf-lib')
    const mergedDoc = await PDFDocument.create()
    const pages: PdfOcrPageResult[] = []

    for (let i = 1; i <= totalPages; i++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      activePageIdx = i
      onProgress?.({ pageIndex: i, totalPages, stage: 'rendering', pagePct: 0 })

      const page = await pdf.getPage(i)
      const vp1 = page.getViewport({ scale: 1 })
      const scale = Math.min(
        targetDpi / 72,
        2800 / Math.max(1, vp1.width),
        2800 / Math.max(1, vp1.height),
      )
      const vp = page.getViewport({ scale: Math.max(1, scale) })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) continue

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise

      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      onProgress?.({ pageIndex: i, totalPages, stage: 'recognizing', pagePct: 5 })

      const res = await worker.recognize(
        canvas,
        { pdfTitle: options.pdfTitle || 'Searchable PDF' },
        { text: true, pdf: true },
      )

      const pageText = (res.data.text || '').trim()
      const confidence = Number.isFinite(res.data.confidence) ? res.data.confidence : 0
      pages.push({ pageNumber: i, text: pageText, confidence })

      if (res.data.pdf && res.data.pdf.length > 0) {
        const singlePdfBytes = new Uint8Array(res.data.pdf)
        const singleDoc = await PDFDocument.load(singlePdfBytes)
        const copied = await mergedDoc.copyPages(singleDoc, singleDoc.getPageIndices())
        copied.forEach((p) => mergedDoc.addPage(p))
      } else {
        // Safe fallback if native PDF bytes were absent
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9),
        )
        const outPage = mergedDoc.addPage([vp1.width, vp1.height])
        if (blob) {
          const emb = await mergedDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
          outPage.drawImage(emb, { x: 0, y: 0, width: vp1.width, height: vp1.height })
        }
      }
    }

    onProgress?.({ pageIndex: totalPages, totalPages, stage: 'merging', pagePct: 100 })
    const searchablePdfBytes = await mergedDoc.save({ useObjectStreams: true })
    const fullText = pages
      .map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`)
      .join('\n\n')
    const avgConfidence =
      pages.length > 0 ? pages.reduce((s, p) => s + p.confidence, 0) / pages.length : 0

    return {
      searchablePdfBytes,
      pages,
      fullText,
      avgConfidence,
    }
  } finally {
    await worker.terminate().catch(() => {})
    await loadingTask.destroy().catch(() => {})
  }
}

/** Generates a 1-page rasterized (image-only, unselectable) scanned receipt demo PDF for testing OCR. */
export async function generateScannedDemoPdf(): Promise<Uint8Array> {
  const { PDFDocument } = await import('@cantoo/pdf-lib')
  const canvas = document.createElement('canvas')
  canvas.width = 1100
  canvas.height = 1420
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#faf9f5'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#18181b'
    ctx.font = 'bold 42px sans-serif'
    ctx.fillText('ACME LOGISTICS INVOICE #INV-2026-8841', 80, 140)
    ctx.font = '28px sans-serif'
    const lines = [
      'Date: December 31, 2026',
      'Billed To: PaneTool Operations Studio',
      'Tracking Reference: TRK-9941-2085-A',
      '',
      'Description: Annual Cloud Archive & Hardware Calibration',
      'Subtotal: $1,250.00 USD',
      'Tax (8%): $100.00 USD',
      'Total Due: $1,350.00 USD',
      '',
      'This sample page is stored purely as a flat bitmap image.',
      'Run OCR to add a hidden selectable text layer to the PDF.',
    ]
    lines.forEach((line, idx) => {
      ctx.fillText(line, 80, 240 + idx * 62)
    })
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9),
  )
  const doc = await PDFDocument.create()
  const page = doc.addPage([595.28, 768])
  if (blob) {
    const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
    page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 768 })
  }
  return doc.save()
}
