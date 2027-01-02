/**
 * Pure pdf-lib lossless vector geometry engine for:
 * 1) Margin / visual Crop (honoring /CropBox and /Rotate)
 * 2) Standardizing mixed page sizes (A4 / Letter / A5 / Legal)
 * 3) N-Up multi-page handouts (2-up, 4-up, 6-up) and Saddle-Stitch Booklet Imposition
 */

export type CropLayoutMode = 'crop' | 'resize' | 'nup'
export type PaperSizeId = 'a4' | 'letter' | 'a5' | 'legal'
export type OrientationMode = 'portrait' | 'landscape'
export type NupGridId = '2up' | '4up' | '6up' | 'booklet'

export const PAPER_SIZES_PT: Record<PaperSizeId, { width: number; height: number; label: string }> =
  {
    a4: { width: 595.28, height: 841.89, label: 'A4 (210×297 mm)' },
    letter: { width: 612, height: 792, label: 'US Letter (8.5×11 in)' },
    a5: { width: 419.53, height: 595.28, label: 'A5 (148×210 mm)' },
    legal: { width: 612, height: 1008, label: 'US Legal (8.5×14 in)' },
  }

export interface CropInsetsPct {
  /** Normalized insets [0..0.45] in visual page orientation */
  top: number
  right: number
  bottom: number
  left: number
}

interface ResizeOptions {
  paper: PaperSizeId
  orientation: OrientationMode
  marginPt: number
}

interface NupOptions {
  layout: NupGridId
  paper: PaperSizeId
  orientation: OrientationMode
  marginPt: number
  gapPt: number
  drawBorder: boolean
}

function getTargetPaperDims(paper: PaperSizeId, orientation: OrientationMode): [number, number] {
  const spec = PAPER_SIZES_PT[paper]
  return orientation === 'landscape' ? [spec.height, spec.width] : [spec.width, spec.height]
}

/**
 * Maps visual (top/right/bottom/left) crop insets into unrotated PDF page coordinates,
 * honoring both /Rotate (0/90/180/270) and non-zero /CropBox offsets.
 */
export async function cropPdfPages(
  sourceBytes: Uint8Array,
  insets: CropInsetsPct,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false })

  const clamp = (v: number) => Math.max(0, Math.min(0.45, Number.isFinite(v) ? v : 0))
  const vTop = clamp(insets.top)
  const vRight = clamp(insets.right)
  const vBottom = clamp(insets.bottom)
  const vLeft = clamp(insets.left)

  for (const page of doc.getPages()) {
    const box = page.getCropBox()
    const rot = ((page.getRotation().angle % 360) + 360) % 360

    // Map visual insets back to PDF unrotated bottom-left coordinate system
    let pdfLeft = vLeft
    let pdfRight = vRight
    let pdfTop = vTop
    let pdfBottom = vBottom

    if (rot === 90) {
      pdfLeft = vTop
      pdfRight = vBottom
      pdfTop = vRight
      pdfBottom = vLeft
    } else if (rot === 180) {
      pdfLeft = vRight
      pdfRight = vLeft
      pdfTop = vBottom
      pdfBottom = vTop
    } else if (rot === 270) {
      pdfLeft = vBottom
      pdfRight = vTop
      pdfTop = vLeft
      pdfBottom = vRight
    }

    const nx = box.x + box.width * pdfLeft
    const ny = box.y + box.height * pdfBottom
    const nw = Math.max(24, box.width * (1 - pdfLeft - pdfRight))
    const nh = Math.max(24, box.height * (1 - pdfTop - pdfBottom))

    page.setCropBox(nx, ny, nw, nh)
    page.setMediaBox(nx, ny, nw, nh)
  }

  return doc.save({ useObjectStreams: true })
}

/**
 * Scales & centers every page losslessly onto a uniform target paper size.
 */
export async function resizePdfPages(
  sourceBytes: Uint8Array,
  options: ResizeOptions,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('@cantoo/pdf-lib')
  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false })
  const outDoc = await PDFDocument.create()

  const [targetW, targetH] = getTargetPaperDims(options.paper, options.orientation)
  const margin = Math.max(0, Math.min(120, options.marginPt))
  const availW = Math.max(36, targetW - margin * 2)
  const availH = Math.max(36, targetH - margin * 2)

  const srcPages = srcDoc.getPages()
  const embeddedPages = await outDoc.embedPages(srcPages)

  for (const emb of embeddedPages) {
    const outPage = outDoc.addPage([targetW, targetH])
    const scale = Math.min(availW / Math.max(1, emb.width), availH / Math.max(1, emb.height))
    const drawW = emb.width * scale
    const drawH = emb.height * scale
    const x = (targetW - drawW) / 2
    const y = (targetH - drawH) / 2
    outPage.drawPage(emb, { x, y, width: drawW, height: drawH })
  }

  return outDoc.save({ useObjectStreams: true })
}

/**
 * Computes saddle-stitch booklet imposition sheet pairs (0-based indices; -1 = padded blank page).
 * Example for 4 pages: Sheet 1 front = [3, 0], back = [1, 2].
 */
function buildBookletPairs(pageCount: number): Array<[number, number]> {
  const totalSlots = Math.max(4, Math.ceil(pageCount / 4) * 4)
  const pairs: Array<[number, number]> = []
  let left = 0
  let right = totalSlots - 1
  let isFront = true

  while (left < right) {
    const lIdx = left < pageCount ? left : -1
    const rIdx = right < pageCount ? right : -1
    if (isFront) {
      pairs.push([rIdx, lIdx])
    } else {
      pairs.push([lIdx, rIdx])
    }
    left += 1
    right -= 1
    isFront = !isFront
  }
  return pairs
}

/**
 * Arranges multiple source pages per output sheet (2-up, 4-up, 6-up, or saddle-stitch Booklet).
 */
export async function buildNupPdf(
  sourceBytes: Uint8Array,
  options: NupOptions,
): Promise<Uint8Array> {
  const { PDFDocument, rgb } = await import('@cantoo/pdf-lib')
  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false })
  const outDoc = await PDFDocument.create()

  const [sheetW, sheetH] = getTargetPaperDims(options.paper, options.orientation)
  const margin = Math.max(0, Math.min(72, options.marginPt))
  const gap = Math.max(0, Math.min(36, options.gapPt))

  const srcPages = srcDoc.getPages()
  const embedded = await outDoc.embedPages(srcPages)

  const drawSlot = (
    outPage: ReturnType<typeof outDoc.addPage>,
    embIndex: number,
    cellX: number,
    cellY: number,
    cellW: number,
    cellH: number,
  ) => {
    if (embIndex >= 0 && embIndex < embedded.length) {
      const emb = embedded[embIndex]
      const scale = Math.min(cellW / Math.max(1, emb.width), cellH / Math.max(1, emb.height))
      const drawW = emb.width * scale
      const drawH = emb.height * scale
      const dx = cellX + (cellW - drawW) / 2
      const dy = cellY + (cellH - drawH) / 2
      outPage.drawPage(emb, { x: dx, y: dy, width: drawW, height: drawH })
    }
    if (options.drawBorder) {
      outPage.drawRectangle({
        x: cellX,
        y: cellY,
        width: cellW,
        height: cellH,
        borderColor: rgb(0.75, 0.77, 0.82),
        borderWidth: 0.6,
      })
    }
  }

  if (options.layout === 'booklet') {
    const pairs = buildBookletPairs(embedded.length)
    const cellW = Math.max(24, (sheetW - margin * 2 - gap) / 2)
    const cellH = Math.max(24, sheetH - margin * 2)
    for (const [leftIdx, rightIdx] of pairs) {
      const outPage = outDoc.addPage([sheetW, sheetH])
      drawSlot(outPage, leftIdx, margin, margin, cellW, cellH)
      drawSlot(outPage, rightIdx, margin + cellW + gap, margin, cellW, cellH)
    }
    return outDoc.save({ useObjectStreams: true })
  }

  const gridMap: Record<'2up' | '4up' | '6up', { cols: number; rows: number }> = {
    '2up': options.orientation === 'landscape' ? { cols: 2, rows: 1 } : { cols: 1, rows: 2 },
    '4up': { cols: 2, rows: 2 },
    '6up': options.orientation === 'landscape' ? { cols: 3, rows: 2 } : { cols: 2, rows: 3 },
  }
  const { cols, rows } = gridMap[options.layout]
  const perSheet = cols * rows
  const cellW = Math.max(24, (sheetW - margin * 2 - gap * (cols - 1)) / cols)
  const cellH = Math.max(24, (sheetH - margin * 2 - gap * (rows - 1)) / rows)

  for (let start = 0; start < embedded.length; start += perSheet) {
    const outPage = outDoc.addPage([sheetW, sheetH])
    for (let slot = 0; slot < perSheet; slot++) {
      const idx = start + slot
      if (idx >= embedded.length) break
      const col = slot % cols
      const row = Math.floor(slot / cols)
      const cx = margin + col * (cellW + gap)
      const cy = sheetH - margin - (row + 1) * cellH - row * gap
      drawSlot(outPage, idx, cx, cy, cellW, cellH)
    }
  }

  return outDoc.save({ useObjectStreams: true })
}

export async function generateLayoutDemoPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)

  const pagesMeta = [
    { title: 'Page 1 — Cover Sheet', w: 595.28, h: 841.89, col: rgb(0.92, 0.2, 0.42) },
    { title: 'Page 2 — Wide Slide', w: 720, h: 540, col: rgb(0.14, 0.46, 0.84) },
    { title: 'Page 3 — Handout Notes', w: 595.28, h: 841.89, col: rgb(0.08, 0.62, 0.48) },
    { title: 'Page 4 — Summary & Back', w: 595.28, h: 841.89, col: rgb(0.52, 0.34, 0.92) },
  ]

  for (const m of pagesMeta) {
    const p = doc.addPage([m.w, m.h])
    p.drawRectangle({
      x: 54,
      y: 54,
      width: m.w - 108,
      height: m.h - 108,
      borderColor: m.col,
      borderWidth: 2,
    })
    p.drawText(m.title, { x: 76, y: m.h - 110, size: 22, font: bold, color: m.col })
    p.drawText(
      `Dimensions: ${Math.round(m.w)} × ${Math.round(m.h)} pt — Try Crop Margins, Standardize to A4, or 2-Up / Booklet Imposition.`,
      { x: 76, y: m.h - 150, size: 12, font: reg, color: rgb(0.2, 0.22, 0.28), maxWidth: m.w - 152 },
    )
  }

  return doc.save()
}
