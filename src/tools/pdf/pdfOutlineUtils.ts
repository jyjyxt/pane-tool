import type { PDFDocument } from '@cantoo/pdf-lib'
import { loadPdfJsLib } from './pdfSharedUtils'

export interface PdfOutlineEntry {
  title: string
  /** 0-based page index */
  pageIndex: number
}

/**
 * Encodes a string as UTF-16BE with BOM (FEFF) hex string for PDF Outline titles,
 * guaranteeing crisp CJK, Emoji, and Latin rendering in Acrobat, Preview, and Chrome.
 */
function encodePdfUtf16BeHex(text: string): string {
  let hex = 'FEFF'
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    hex += code.toString(16).toUpperCase().padStart(4, '0')
  }
  return hex
}

/**
 * Attaches top-level PDF bookmarks (/Outlines) to a pdf-lib PDFDocument.
 * Safe against out-of-range page indices and empty lists.
 */
export async function addTopLevelOutlines(
  pdfDoc: PDFDocument,
  entries: ReadonlyArray<PdfOutlineEntry>,
): Promise<void> {
  const pages = pdfDoc.getPages()
  if (pages.length === 0 || entries.length === 0) return

  const valid = entries.filter(
    (e) =>
      e.title.trim().length > 0 &&
      Number.isInteger(e.pageIndex) &&
      e.pageIndex >= 0 &&
      e.pageIndex < pages.length,
  )
  if (valid.length === 0) return

  const { PDFArray, PDFDict, PDFHexString, PDFName, PDFNumber } = await import('@cantoo/pdf-lib')
  const ctx = pdfDoc.context

  const outlinesDict = PDFDict.withContext(ctx)
  const outlinesRef = ctx.register(outlinesDict)

  const itemRefs = valid.map(() => ctx.nextRef())

  for (let i = 0; i < valid.length; i++) {
    const entry = valid[i]
    const pageRef = pages[entry.pageIndex].ref
    const dest = PDFArray.withContext(ctx)
    dest.push(pageRef)
    dest.push(PDFName.of('Fit'))

    const item = PDFDict.withContext(ctx)
    item.set(PDFName.of('Title'), PDFHexString.of(encodePdfUtf16BeHex(entry.title.trim())))
    item.set(PDFName.of('Parent'), outlinesRef)
    item.set(PDFName.of('Dest'), dest)
    if (i > 0) item.set(PDFName.of('Prev'), itemRefs[i - 1])
    if (i < valid.length - 1) item.set(PDFName.of('Next'), itemRefs[i + 1])

    ctx.assign(itemRefs[i], item)
  }

  outlinesDict.set(PDFName.of('Type'), PDFName.of('Outlines'))
  outlinesDict.set(PDFName.of('First'), itemRefs[0])
  outlinesDict.set(PDFName.of('Last'), itemRefs[itemRefs.length - 1])
  outlinesDict.set(PDFName.of('Count'), PDFNumber.of(valid.length))

  pdfDoc.catalog.set(PDFName.of('Outlines'), outlinesRef)
  pdfDoc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'))
}

/**
 * Extracts top-level bookmarks and their resolved 0-based page numbers using PDF.js.
 */
export async function extractTopLevelOutlines(
  pdfBytes: Uint8Array,
  password?: string,
): Promise<PdfOutlineEntry[]> {
  const pdfjs = await loadPdfJsLib()
  const loadingTask = pdfjs.getDocument({
    data: pdfBytes.slice(),
    password: password || undefined,
  })
  const doc = await loadingTask.promise
  try {
    const outline = await doc.getOutline()
    if (!outline || outline.length === 0) return []

    const entries: PdfOutlineEntry[] = []
    for (const item of outline) {
      if (!item.title) continue
      let dest = item.dest
      if (typeof dest === 'string') {
        dest = await doc.getDestination(dest)
      }
      if (!Array.isArray(dest) || dest.length === 0) continue
      const ref = dest[0]
      let pageIndex = -1
      if (typeof ref === 'number') {
        pageIndex = ref
      } else if (ref && typeof ref === 'object') {
        try {
          pageIndex = await doc.getPageIndex(ref as Parameters<typeof doc.getPageIndex>[0])
        } catch {
          pageIndex = -1
        }
      }
      if (pageIndex >= 0 && pageIndex < doc.numPages) {
        entries.push({ title: item.title.trim(), pageIndex })
      }
    }
    return entries
  } finally {
    await loadingTask.destroy()
  }
}
