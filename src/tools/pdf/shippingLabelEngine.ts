import { loadPdfJs } from './pdfScannerEngine'

export type LabelCropPreset =
  | 'auto-ink'
  | 'top-half'
  | 'bottom-half'
  | 'left-half'
  | 'right-half'
  | 'top-left-quad'
  | 'top-right-quad'
  | 'custom'

export type ThermalPaperId = '4x6-in' | '100x150-mm' | '4x4-in' | 'a6'
export type RotationMode = 'auto' | '0' | '90' | '180' | '270'

/** Normalized crop rectangle in top-left origin space [0..1] */
export interface NormalizedCropBox {
  left: number
  top: number
  right: number
  bottom: number
}

interface ThermalPaperSpec {
  id: ThermalPaperId
  label: string
  widthPt: number
  heightPt: number
}

const MM_TO_PT = 72 / 25.4

export const THERMAL_PAPERS: Record<ThermalPaperId, ThermalPaperSpec> = {
  '4x6-in': {
    id: '4x6-in',
    label: '4 × 6 in (101.6 × 152.4 mm · Rollo / Munbyn / Zebra)',
    widthPt: 4 * 72,
    heightPt: 6 * 72,
  },
  '100x150-mm': {
    id: '100x150-mm',
    label: '100 × 150 mm (DHL / Vinted / PostNL EU Thermal)',
    widthPt: 100 * MM_TO_PT,
    heightPt: 150 * MM_TO_PT,
  },
  '4x4-in': {
    id: '4x4-in',
    label: '4 × 4 in (Square Thermal Label)',
    widthPt: 4 * 72,
    heightPt: 4 * 72,
  },
  a6: {
    id: 'a6',
    label: 'A6 (105 × 148 mm · International Parcel)',
    widthPt: 105 * MM_TO_PT,
    heightPt: 148 * MM_TO_PT,
  },
}

export interface LabelSourceFile {
  fileId: string
  fileName: string
  bytes: Uint8Array
  pageCount: number
}

export interface LabelPageItem {
  id: string
  fileId: string
  fileName: string
  pageIndex: number // 0-based
  widthPt: number
  heightPt: number
  previewDataUrl: string
  autoCropBox: NormalizedCropBox
  isLikelyBlank: boolean
  included: boolean
}

export interface ThermalExportOptions {
  preset: LabelCropPreset
  customBox: NormalizedCropBox
  paper: ThermalPaperId
  rotation: RotationMode
  marginMm: number
  trimExtraPaddingPct: number // small margin added around auto-ink box
}

export function getPresetCropBox(
  preset: LabelCropPreset,
  autoBox: NormalizedCropBox,
  customBox: NormalizedCropBox,
): NormalizedCropBox {
  switch (preset) {
    case 'auto-ink':
      return autoBox
    case 'top-half':
      return { left: 0.02, top: 0.02, right: 0.98, bottom: 0.5 }
    case 'bottom-half':
      return { left: 0.02, top: 0.5, right: 0.98, bottom: 0.98 }
    case 'left-half':
      return { left: 0.02, top: 0.02, right: 0.5, bottom: 0.98 }
    case 'right-half':
      return { left: 0.5, top: 0.02, right: 0.98, bottom: 0.98 }
    case 'top-left-quad':
      return { left: 0.02, top: 0.02, right: 0.5, bottom: 0.5 }
    case 'top-right-quad':
      return { left: 0.5, top: 0.02, right: 0.98, bottom: 0.5 }
    case 'custom':
      return customBox
  }
}

/**
 * Determines whether auto-rotation should rotate a visual crop box 90° clockwise
 * to match the target thermal paper orientation. Square paper never auto-rotates.
 */
export function resolveAutoRotation(
  cropW: number,
  cropH: number,
  paper: ThermalPaperSpec,
): 0 | 90 {
  if (!(cropW > 0 && cropH > 0)) return 0
  if (Math.abs(paper.heightPt - paper.widthPt) < 1) return 0
  const targetIsPortrait = paper.heightPt > paper.widthPt
  const targetIsLandscape = paper.widthPt > paper.heightPt
  const cropIsLandscape = cropW > cropH * 1.06
  const cropIsPortrait = cropH > cropW * 1.06
  if (targetIsPortrait && cropIsLandscape) return 90
  if (targetIsLandscape && cropIsPortrait) return 90
  return 0
}

/**
 * Inspects rendered page pixels to detect the primary shipping label bounding box.
 * If a full-page PDF has a label in one half and a separate low-density packing slip
 * or instructions separated by a clear whitespace gutter, prefers the denser barcode/label region.
 */
function detectInkCropBox(canvas: HTMLCanvasElement): {
  box: NormalizedCropBox
  isBlank: boolean
} {
  const w = canvas.width
  const h = canvas.height
  const ctx = canvas.getContext('2d')!
  const { data } = ctx.getImageData(0, 0, w, h)

  const rowInk = new Int32Array(h)
  const colInk = new Int32Array(w)
  let totalInk = 0

  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4
    let rCount = 0
    for (let x = 0; x < w; x++) {
      const i = rowOff + x * 4
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      if (lum < 232) {
        rCount++
        colInk[x]++
      }
    }
    rowInk[y] = rCount
    totalInk += rCount
  }

  if (totalInk < w * h * 0.0015) {
    return {
      box: { left: 0.05, top: 0.05, right: 0.95, bottom: 0.95 },
      isBlank: true,
    }
  }

  // Find vertical segments separated by significant blank gaps (>= 4.5% of height)
  const minRowInk = Math.max(2, Math.round(w * 0.004))
  const minGapRows = Math.max(12, Math.round(h * 0.045))

  interface Band {
    y0: number
    y1: number
    ink: number
  }
  const bands: Band[] = []
  let inBand = false
  let bandStart = 0
  let bandInk = 0
  let gapLen = 0

  for (let y = 0; y < h; y++) {
    if (rowInk[y] >= minRowInk) {
      if (!inBand) {
        inBand = true
        bandStart = y
        bandInk = 0
      }
      bandInk += rowInk[y]
      gapLen = 0
    } else if (inBand) {
      gapLen++
      if (gapLen >= minGapRows) {
        bands.push({ y0: bandStart, y1: y - gapLen, ink: bandInk })
        inBand = false
        gapLen = 0
      }
    }
  }
  if (inBand) {
    bands.push({ y0: bandStart, y1: h - 1 - gapLen, ink: bandInk })
  }

  // Pick the band with the highest ink mass (shipping labels with borders + barcodes are much denser than packing slips)
  let topY = 0
  let botY = h - 1
  if (bands.length > 0) {
    // Only split off secondary bands if the largest band covers a substantial shipping-label-like chunk (>= 22% height)
    const sorted = [...bands].sort((a, b) => b.ink - a.ink)
    const best = sorted[0]
    const bestHeightRatio = (best.y1 - best.y0) / h
    if (bands.length >= 2 && bestHeightRatio >= 0.22 && best.ink >= totalInk * 0.45) {
      topY = best.y0
      botY = best.y1
    } else {
      topY = bands[0].y0
      botY = bands[bands.length - 1].y1
    }
  }

  // Now scan horizontal ink strictly inside [topY..botY]
  const subColInk = new Int32Array(w)
  const minColInk = Math.max(2, Math.round((botY - topY) * 0.005))
  for (let y = topY; y <= botY; y++) {
    const rowOff = y * w * 4
    for (let x = 0; x < w; x++) {
      const i = rowOff + x * 4
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      if (lum < 232) subColInk[x]++
    }
  }

  let leftX = 0
  while (leftX < w - 1 && subColInk[leftX] < minColInk) leftX++
  let rightX = w - 1
  while (rightX > leftX && subColInk[rightX] < minColInk) rightX--

  // Add subtle 1.2% safety margin so barcode quiet zones are never clipped
  const padX = Math.round(w * 0.012)
  const padY = Math.round(h * 0.012)
  const finalLeft = Math.max(0, leftX - padX) / w
  const finalRight = Math.min(w, rightX + padX) / w
  const finalTop = Math.max(0, topY - padY) / h
  const finalBottom = Math.min(h, botY + padY) / h

  return {
    box: {
      left: Number(finalLeft.toFixed(4)),
      top: Number(finalTop.toFixed(4)),
      right: Number(Math.max(finalLeft + 0.05, finalRight).toFixed(4)),
      bottom: Number(Math.max(finalTop + 0.05, finalBottom).toFixed(4)),
    },
    isBlank: false,
  }
}

export async function analyzeShippingLabelPdf(
  file: LabelSourceFile,
): Promise<LabelPageItem[]> {
  const pdfjsLib = await loadPdfJs()
  const loadingTask = pdfjsLib.getDocument({ data: file.bytes.slice() })
  try {
    const doc = await loadingTask.promise
    const items: LabelPageItem[] = []
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const baseViewport = page.getViewport({ scale: 1 })
      // Render preview at ~680px wide for fast accurate ink detection & crisp preview
      const targetScale = Math.min(1.4, Math.max(0.7, 680 / Math.max(baseViewport.width, baseViewport.height)))
      const viewport = page.getViewport({ scale: targetScale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(viewport.width))
      canvas.height = Math.max(1, Math.round(viewport.height))
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      await page.render({ canvasContext: ctx, viewport, canvas }).promise

      const { box, isBlank } = detectInkCropBox(canvas)
      const previewDataUrl = canvas.toDataURL('image/jpeg', 0.82)

      items.push({
        id: `${file.fileId}-p${p}`,
        fileId: file.fileId,
        fileName: file.fileName,
        pageIndex: p - 1,
        widthPt: baseViewport.width,
        heightPt: baseViewport.height,
        previewDataUrl,
        autoCropBox: box,
        isLikelyBlank: isBlank,
        included: !isBlank,
      })
    }
    return items
  } finally {
    await loadingTask.destroy()
  }
}

/**
 * Exports all included label pages as a single vector-preserving thermal-ready PDF.
 * Uses pdf-lib embedPage clipping so carrier barcodes stay 100% crisp vector art.
 */
export async function buildThermalLabelsPdf(
  sourceFiles: readonly LabelSourceFile[],
  pages: readonly LabelPageItem[],
  options: ThermalExportOptions,
): Promise<{ bytes: Uint8Array; exportedCount: number }> {
  const { PDFDocument, degrees } = await import('@cantoo/pdf-lib')
  const outDoc = await PDFDocument.create()
  outDoc.setProducer('PaneTool Thermal Shipping Label Cropper')

  const paper = THERMAL_PAPERS[options.paper]
  const marginPt = Math.max(0, options.marginMm) * MM_TO_PT
  const usableW = Math.max(36, paper.widthPt - marginPt * 2)
  const usableH = Math.max(36, paper.heightPt - marginPt * 2)

  // Cache loaded source PDFDocuments by fileId
  const loadedDocs = new Map<string, Awaited<ReturnType<typeof PDFDocument.load>>>()
  const fileMap = new Map(sourceFiles.map((f) => [f.fileId, f]))

  let exportedCount = 0

  for (const item of pages) {
    if (!item.included) continue
    const srcFile = fileMap.get(item.fileId)
    if (!srcFile) continue

    let srcDoc = loadedDocs.get(item.fileId)
    if (!srcDoc) {
      srcDoc = await PDFDocument.load(srcFile.bytes, { ignoreEncryption: true })
      loadedDocs.set(item.fileId, srcDoc)
    }

    const srcPage = srcDoc.getPage(item.pageIndex)

    // Valid blank PDF pages may omit /Contents (ISO 32000-1 Table 30) or have an empty array;
    // pdf-lib throws MissingPageContentsEmbeddingError when embedding such pages.
    const pageContents = srcPage.node.normalizedEntries().Contents
    if (!pageContents || pageContents.size() === 0) {
      outDoc.addPage([paper.widthPt, paper.heightPt])
      exportedCount++
      continue
    }

    // Intersect CropBox with MediaBox (matching PDF.js viewport geometry)
    const mediaBox = srcPage.getMediaBox()
    const cropBox = srcPage.getCropBox()
    const mX0 = Math.min(mediaBox.x, mediaBox.x + mediaBox.width)
    const mY0 = Math.min(mediaBox.y, mediaBox.y + mediaBox.height)
    const mX1 = Math.max(mediaBox.x, mediaBox.x + mediaBox.width)
    const mY1 = Math.max(mediaBox.y, mediaBox.y + mediaBox.height)
    const cX0 = Math.min(cropBox.x, cropBox.x + cropBox.width)
    const cY0 = Math.min(cropBox.y, cropBox.y + cropBox.height)
    const cX1 = Math.max(cropBox.x, cropBox.x + cropBox.width)
    const cY1 = Math.max(cropBox.y, cropBox.y + cropBox.height)

    const iX0 = Math.max(mX0, cX0)
    const iY0 = Math.max(mY0, cY0)
    const iX1 = Math.min(mX1, cX1)
    const iY1 = Math.min(mY1, cY1)
    const hasValidIntersection = iX1 > iX0 && iY1 > iY0
    const boxX = hasValidIntersection ? iX0 : mX0
    const boxY = hasValidIntersection ? iY0 : mY0
    const boxW = (hasValidIntersection ? iX1 : mX1) - boxX
    const boxH = (hasValidIntersection ? iY1 : mY1) - boxY

    if (!(boxW > 0 && boxH > 0)) {
      outDoc.addPage([paper.widthPt, paper.heightPt])
      exportedCount++
      continue
    }

    // PDF /Rotate is specified clockwise in multiples of 90°
    const rawPageAngle = srcPage.getRotation().angle || 0
    const pageRotCw = (((Math.round(rawPageAngle / 90) * 90) % 360) + 360) % 360

    const rawBox = getPresetCropBox(options.preset, item.autoCropBox, options.customBox)
    const pad = options.preset === 'auto-ink' ? options.trimExtraPaddingPct / 100 : 0

    let normLeft = Math.max(0, Math.min(1, rawBox.left - pad))
    let normRight = Math.max(0, Math.min(1, rawBox.right + pad))
    if (normRight - normLeft < 0.01) {
      normLeft = Math.min(normLeft, 0.99)
      normRight = Math.min(1, normLeft + 0.01)
    }
    let normTop = Math.max(0, Math.min(1, rawBox.top - pad))
    let normBottom = Math.max(0, Math.min(1, rawBox.bottom + pad))
    if (normBottom - normTop < 0.01) {
      normTop = Math.min(normTop, 0.99)
      normBottom = Math.min(1, normTop + 0.01)
    }

    // Map normalized visual top-left coordinates inversely through /Rotate into raw PDF coordinates
    let clipLeft: number
    let clipRight: number
    let clipBottom: number
    let clipTop: number
    if (pageRotCw === 90) {
      clipLeft = boxX + normTop * boxW
      clipRight = boxX + normBottom * boxW
      clipBottom = boxY + normLeft * boxH
      clipTop = boxY + normRight * boxH
    } else if (pageRotCw === 180) {
      clipLeft = boxX + (1 - normRight) * boxW
      clipRight = boxX + (1 - normLeft) * boxW
      clipBottom = boxY + normTop * boxH
      clipTop = boxY + normBottom * boxH
    } else if (pageRotCw === 270) {
      clipLeft = boxX + (1 - normBottom) * boxW
      clipRight = boxX + (1 - normTop) * boxW
      clipBottom = boxY + (1 - normRight) * boxH
      clipTop = boxY + (1 - normLeft) * boxH
    } else {
      clipLeft = boxX + normLeft * boxW
      clipRight = boxX + normRight * boxW
      clipBottom = boxY + (1 - normBottom) * boxH
      clipTop = boxY + (1 - normTop) * boxH
    }

    const rawCropW = clipRight - clipLeft
    const rawCropH = clipTop - clipBottom
    if (!(rawCropW > 0 && rawCropH > 0)) {
      outDoc.addPage([paper.widthPt, paper.heightPt])
      exportedCount++
      continue
    }

    const pageSwapped = pageRotCw === 90 || pageRotCw === 270
    const visualCropW = pageSwapped ? rawCropH : rawCropW
    const visualCropH = pageSwapped ? rawCropW : rawCropH

    const embedded = await outDoc.embedPage(srcPage, {
      left: clipLeft,
      bottom: clipBottom,
      right: clipRight,
      top: clipTop,
    })

    // Determine user-requested clockwise rotation and compose with source page /Rotate (CW).
    // pdf-lib's drawPage({ rotate: degrees(a) }) rotates counter-clockwise in Y-up PDF coordinates,
    // so convert totalCwDeg to pdfCcwDeg = (360 - totalCwDeg) % 360.
    const rawUserRotCw =
      options.rotation === 'auto'
        ? resolveAutoRotation(visualCropW, visualCropH, paper)
        : Number(options.rotation) || 0
    const userRotCw = (((Math.round(rawUserRotCw / 90) * 90) % 360) + 360) % 360
    const totalCwDeg = (pageRotCw + userRotCw) % 360
    const pdfCcwDeg = (360 - totalCwDeg) % 360

    const isSwapped = pdfCcwDeg === 90 || pdfCcwDeg === 270
    const effW = isSwapped ? rawCropH : rawCropW
    const effH = isSwapped ? rawCropW : rawCropH

    const scale = Math.min(usableW / effW, usableH / effH)
    const drawW = rawCropW * scale
    const drawH = rawCropH * scale
    const finalW = effW * scale
    const finalH = effH * scale

    const outPage = outDoc.addPage([paper.widthPt, paper.heightPt])
    const cx = paper.widthPt / 2
    const cy = paper.heightPt / 2

    // Compute bottom-left draw origin so rotated rectangle lands centered at (cx, cy)
    let x = cx - finalW / 2
    let y = cy - finalH / 2
    if (pdfCcwDeg === 90) {
      x = cx + finalW / 2
      y = cy - finalH / 2
    } else if (pdfCcwDeg === 180) {
      x = cx + finalW / 2
      y = cy + finalH / 2
    } else if (pdfCcwDeg === 270) {
      x = cx - finalW / 2
      y = cy + finalH / 2
    }

    outPage.drawPage(embedded, {
      x,
      y,
      width: drawW,
      height: drawH,
      rotate: degrees(pdfCcwDeg),
    })
    exportedCount++
  }

  const bytes = await outDoc.save({ useObjectStreams: true })
  return { bytes, exportedCount }
}

/**
 * Generates a realistic 2-page 8.5×11 US Letter sample shipping label PDF
 * (Page 1: landscape carrier shipping label on top half + packing slip on bottom half;
 *  Page 2: portrait carrier label in top-left quadrant) so sellers can test instantly.
 */
export async function generateSampleShippingLabelPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const mono = await doc.embedFont(StandardFonts.CourierBold)

  // Page 1: 8.5×11 US Letter (612 × 792 pt) — Classic eBay/USPS Top-Half Label + Bottom Packing Slip
  const p1 = doc.addPage([612, 792])
  // Label box in top half (432 × 288 pt landscape label!)
  const lx = 90
  const ly = 454
  const lw = 432
  const lh = 288

  p1.drawRectangle({
    x: lx,
    y: ly,
    width: lw,
    height: lh,
    borderColor: rgb(0, 0, 0),
    borderWidth: 2,
  })
  // Priority P box
  p1.drawRectangle({
    x: lx,
    y: ly + lh - 68,
    width: 72,
    height: 68,
    borderColor: rgb(0, 0, 0),
    borderWidth: 1.5,
  })
  p1.drawText('P', { x: lx + 20, y: ly + lh - 54, size: 46, font: bold, color: rgb(0, 0, 0) })
  p1.drawText('PRIORITY MAIL 2-DAY', {
    x: lx + 86,
    y: ly + lh - 32,
    size: 16,
    font: bold,
    color: rgb(0, 0, 0),
  })
  p1.drawText('PREPAID POSTAGE · 1 LB 4 OZ · ZONE 4', {
    x: lx + 86,
    y: ly + lh - 52,
    size: 9,
    font,
    color: rgb(0.15, 0.15, 0.15),
  })
  p1.drawLine({
    start: { x: lx, y: ly + lh - 68 },
    end: { x: lx + lw, y: ly + lh - 68 },
    thickness: 2,
    color: rgb(0, 0, 0),
  })

  // From / To addresses
  p1.drawText('FROM: PANETOOL STUDIO · 410 TERRY AVE N · SEATTLE WA 98109', {
    x: lx + 14,
    y: ly + lh - 88,
    size: 8.5,
    font,
    color: rgb(0.1, 0.1, 0.1),
  })
  p1.drawText('SHIP TO:', { x: lx + 14, y: ly + lh - 114, size: 9, font: bold, color: rgb(0, 0, 0) })
  p1.drawText('JORDAN TAYLOR', { x: lx + 64, y: ly + lh - 114, size: 12, font: bold, color: rgb(0, 0, 0) })
  p1.drawText('742 EVERGREEN TERRACE APT 4B', { x: lx + 64, y: ly + lh - 130, size: 10.5, font: bold, color: rgb(0, 0, 0) })
  p1.drawText('PORTLAND OR 97205-1142', { x: lx + 64, y: ly + lh - 146, size: 10.5, font: bold, color: rgb(0, 0, 0) })

  // Crisp vector barcode block
  p1.drawLine({
    start: { x: lx, y: ly + 102 },
    end: { x: lx + lw, y: ly + 102 },
    thickness: 2,
    color: rgb(0, 0, 0),
  })
  p1.drawText('TRACKING #', { x: lx + 168, y: ly + 86, size: 9, font: bold, color: rgb(0, 0, 0) })
  let bx = lx + 34
  const pattern = [2, 1, 3, 1, 1, 2, 4, 1, 2, 2, 1, 3, 1, 2, 1, 4, 2, 1, 2, 3, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 4, 1, 2, 2, 1, 3, 2, 1, 2, 2]
  for (let i = 0; i < pattern.length * 2; i++) {
    const barW = pattern[i % pattern.length] * 1.4
    if (i % 2 === 0 && bx + barW < lx + lw - 32) {
      p1.drawRectangle({
        x: bx,
        y: ly + 28,
        width: barW,
        height: 52,
        color: rgb(0, 0, 0),
      })
    }
    bx += barW + 1.2
  }
  p1.drawText('9405 5112 0621 3849 2011 87', {
    x: lx + 114,
    y: ly + 10,
    size: 11,
    font: mono,
    color: rgb(0, 0, 0),
  })

  // Bottom half: sparse packing slip separated by wide whitespace gutter
  p1.drawText('--- FOLD OR CUT HERE (PACKING SLIP - DO NOT AFFIX TO PARCEL) ---', {
    x: 120,
    y: 260,
    size: 8.5,
    font,
    color: rgb(0.45, 0.45, 0.45),
  })
  p1.drawText('Order #EB-88412 · Qty 1 · Mechanical Keycap Set (PBT Dye-Sub)', {
    x: 90,
    y: 224,
    size: 10,
    font,
    color: rgb(0.3, 0.3, 0.3),
  })
  p1.drawText('Thank you for shopping with our small business!', {
    x: 90,
    y: 204,
    size: 9.5,
    font,
    color: rgb(0.4, 0.4, 0.4),
  })

  // Page 2: A4 (595 × 842 pt) — Portrait Label in Top-Left Quadrant (DHL / Vinted style)
  const p2 = doc.addPage([595, 842])
  const qx = 34
  const qy = 430
  const qw = 250
  const qh = 376
  p2.drawRectangle({
    x: qx,
    y: qy,
    width: qw,
    height: qh,
    borderColor: rgb(0, 0, 0),
    borderWidth: 1.8,
  })
  p2.drawRectangle({ x: qx, y: qy + qh - 44, width: qw, height: 44, color: rgb(0.08, 0.08, 0.08) })
  p2.drawText('EXPRESS PARCEL · 4x6', {
    x: qx + 22,
    y: qy + qh - 29,
    size: 14,
    font: bold,
    color: rgb(1, 1, 1),
  })
  p2.drawText('TO: S. TANAKA', { x: qx + 16, y: qy + qh - 76, size: 12, font: bold, color: rgb(0, 0, 0) })
  p2.drawText('2-14-8 SHIBUYA-KU', { x: qx + 16, y: qy + qh - 94, size: 10, font, color: rgb(0, 0, 0) })
  p2.drawText('TOKYO 150-0002 JAPAN', { x: qx + 16, y: qy + qh - 110, size: 10, font: bold, color: rgb(0, 0, 0) })

  let bx2 = qx + 20
  for (let i = 0; i < 46; i++) {
    const bw = ((i * 7) % 3) + 1.2
    if (i % 2 === 0 && bx2 + bw < qx + qw - 20) {
      p2.drawRectangle({ x: bx2, y: qy + 38, width: bw, height: 64, color: rgb(0, 0, 0) })
    }
    bx2 += bw + 1.4
  }
  p2.drawText('JD01 4600 0091 2284', { x: qx + 54, y: qy + 18, size: 10, font: mono, color: rgb(0, 0, 0) })

  return doc.save()
}
