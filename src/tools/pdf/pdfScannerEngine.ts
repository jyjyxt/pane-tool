import { mulberry32 } from '#/tools/handwriting/strokePerturb'

export type ScannerPresetId = 'office-bw' | 'color-flatbed' | 'warm-fax' | 'phone-cam'
export type ScanColorMode = 'grayscale' | 'color' | 'bw-threshold'

export interface ScanEffectOptions {
  preset: ScannerPresetId
  colorMode: ScanColorMode
  dpi: 120 | 150 | 200 | 300
  maxTiltDeg: number // 0..3.5 random per-page rotation
  shiftPx: number // 0..18 subtle misalignment shift
  brightness: number // 0.8..1.2
  contrast: number // 0.85..1.55
  noise: number // 0..1 scanner sensor noise
  dustSpecks: number // 0..1 toner/glass dust specks
  blurPx: number // 0..1.2 optical softness
  edgeShadow: number // 0..1 flatbed lid / gutter vignette
  paperWarmth: number // 0..1 warm yellowing tint
  creaseStrength: number // 0..1 subtle horizontal fold crease
  borderFrame: boolean // faint dark scanner glass edge border
  jpegQuality: number // 0.45..0.95
  seed: number
}

export const SCANNER_PRESETS: Record<ScannerPresetId, Omit<ScanEffectOptions, 'preset' | 'seed'>> = {
  'office-bw': {
    colorMode: 'grayscale',
    dpi: 150,
    maxTiltDeg: 1.1,
    shiftPx: 6,
    brightness: 1.02,
    contrast: 1.24,
    noise: 0.38,
    dustSpecks: 0.3,
    blurPx: 0.35,
    edgeShadow: 0.32,
    paperWarmth: 0.14,
    creaseStrength: 0.0,
    borderFrame: true,
    jpegQuality: 0.78,
  },
  'color-flatbed': {
    colorMode: 'color',
    dpi: 150,
    maxTiltDeg: 0.8,
    shiftPx: 4,
    brightness: 1.0,
    contrast: 1.12,
    noise: 0.24,
    dustSpecks: 0.18,
    blurPx: 0.25,
    edgeShadow: 0.28,
    paperWarmth: 0.22,
    creaseStrength: 0.0,
    borderFrame: true,
    jpegQuality: 0.82,
  },
  'warm-fax': {
    colorMode: 'bw-threshold',
    dpi: 150,
    maxTiltDeg: 1.6,
    shiftPx: 9,
    brightness: 0.99,
    contrast: 1.42,
    noise: 0.55,
    dustSpecks: 0.52,
    blurPx: 0.45,
    edgeShadow: 0.42,
    paperWarmth: 0.36,
    creaseStrength: 0.22,
    borderFrame: true,
    jpegQuality: 0.72,
  },
  'phone-cam': {
    colorMode: 'color',
    dpi: 150,
    maxTiltDeg: 2.0,
    shiftPx: 10,
    brightness: 0.97,
    contrast: 1.16,
    noise: 0.42,
    dustSpecks: 0.1,
    blurPx: 0.5,
    edgeShadow: 0.58,
    paperWarmth: 0.32,
    creaseStrength: 0.3,
    borderFrame: false,
    jpegQuality: 0.8,
  },
}

export function getDefaultScanOptions(): ScanEffectOptions {
  return {
    preset: 'office-bw',
    seed: 20261221,
    ...SCANNER_PRESETS['office-bw'],
  }
}

export async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist')
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default
  }
  return pdfjsLib
}

interface RenderedPdfPage {
  canvas: HTMLCanvasElement
  widthPt: number
  heightPt: number
}

export async function renderPdfPageToCanvas(
  pdfBytes: Uint8Array,
  pageNumber: number,
  dpi: number,
): Promise<{ rendered: RenderedPdfPage; pageCount: number }> {
  const pdfjsLib = await loadPdfJs()
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() })
  try {
    const doc = await loadingTask.promise
    const clampedPage = Math.max(1, Math.min(pageNumber, doc.numPages))
    const page = await doc.getPage(clampedPage)
    const baseViewport = page.getViewport({ scale: 1 })
    const scale = dpi / 72
    const viewport = page.getViewport({ scale })

    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(viewport.width))
    canvas.height = Math.max(1, Math.round(viewport.height))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    await page.render({ canvasContext: ctx, viewport, canvas }).promise

    return {
      pageCount: doc.numPages,
      rendered: {
        canvas,
        widthPt: baseViewport.width,
        heightPt: baseViewport.height,
      },
    }
  } finally {
    await loadingTask.destroy()
  }
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v
}

let cachedCanvasFilterSupport: boolean | null = null

function supportsCanvasFilter(): boolean {
  if (cachedCanvasFilterSupport !== null) return cachedCanvasFilterSupport
  if (typeof document === 'undefined') {
    cachedCanvasFilterSupport = false
    return false
  }
  try {
    const c = document.createElement('canvas')
    c.width = 5
    c.height = 5
    const testCtx = c.getContext('2d', { willReadFrequently: true })
    if (!testCtx || typeof testCtx.filter !== 'string') {
      cachedCanvasFilterSupport = false
      return false
    }
    testCtx.fillStyle = '#000000'
    testCtx.fillRect(0, 0, 5, 5)
    testCtx.filter = 'blur(1px)'
    if (!testCtx.filter.includes('blur')) {
      cachedCanvasFilterSupport = false
      return false
    }
    testCtx.fillStyle = '#ffffff'
    testCtx.fillRect(2, 0, 1, 5)
    const neighbor = testCtx.getImageData(1, 2, 1, 1).data[0]
    cachedCanvasFilterSupport = neighbor > 0
    return cachedCanvasFilterSupport
  } catch {
    cachedCanvasFilterSupport = false
    return false
  }
}

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1
  const a = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * a)
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-a * a)
  return sign * y
}

function applyGaussianBlurToImageData(img: ImageData, sigma: number): void {
  const w = img.width
  const h = img.height
  if (w <= 0 || h <= 0 || !Number.isFinite(sigma) || sigma <= 0.04) return

  const safeSigma = Math.max(0.05, Math.min(20, sigma))
  const radius = Math.min(16, Math.max(1, Math.ceil(safeSigma * 2.5)))
  const size = radius * 2 + 1
  const kernel = new Float32Array(size)
  const invDenom = 1 / (safeSigma * Math.SQRT2)
  let sum = 0
  for (let i = -radius; i <= radius; i++) {
    const c1 = 0.5 * (1 + erfApprox((i + 0.5) * invDenom))
    const c0 = 0.5 * (1 + erfApprox((i - 0.5) * invDenom))
    const weight = Math.max(0, c1 - c0)
    kernel[i + radius] = weight
    sum += weight
  }
  if (sum > 0) {
    for (let i = 0; i < size; i++) kernel[i] /= sum
  } else {
    kernel[radius] = 1
  }
  if (kernel[radius] >= 0.9995) return

  const src = img.data
  const tmp = new Float32Array(w * h * 3)

  for (let y = 0; y < h; y++) {
    const rowSrc = y * w * 4
    const rowTmp = y * w * 3
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      for (let k = -radius; k <= radius; k++) {
        const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k
        const si = rowSrc + sx * 4
        const kw = kernel[k + radius]
        r += src[si] * kw
        g += src[si + 1] * kw
        b += src[si + 2] * kw
      }
      const ti = rowTmp + x * 3
      tmp[ti] = r
      tmp[ti + 1] = g
      tmp[ti + 2] = b
    }
  }

  for (let y = 0; y < h; y++) {
    const rowSrc = y * w * 4
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      for (let k = -radius; k <= radius; k++) {
        const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k
        const ti = (sy * w + x) * 3
        const kw = kernel[k + radius]
        r += tmp[ti] * kw
        g += tmp[ti + 1] * kw
        b += tmp[ti + 2] * kw
      }
      const si = rowSrc + x * 4
      src[si] = clampByte(Math.round(r))
      src[si + 1] = clampByte(Math.round(g))
      src[si + 2] = clampByte(Math.round(b))
    }
  }
}

/**
 * Applies realistic flatbed scanner / office copier degradation to a rendered PDF page canvas.
 * Deterministic per (seed, pageIndex) so previews match final export identically.
 */
export function applyScannerEffectToCanvas(
  sourceCanvas: HTMLCanvasElement,
  options: ScanEffectOptions,
  pageIndex: number,
): HTMLCanvasElement {
  const w = sourceCanvas.width
  const h = sourceCanvas.height
  const rng = mulberry32((options.seed ^ ((pageIndex + 1) * 0x9e3779b1)) >>> 0)

  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')!

  // 1. Base scanner bed / paper fill (slight off-white or warm paper tone)
  const warm = options.paperWarmth
  const baseR = Math.round(249 - warm * 6)
  const baseG = Math.round(248 - warm * 14)
  const baseB = Math.round(245 - warm * 28)
  ctx.fillStyle = options.borderFrame ? '#dad8d2' : `rgb(${baseR},${baseG},${baseB})`
  ctx.fillRect(0, 0, w, h)

  // 2. Compute per-page tilt & subtle placement offset
  const tiltDeg = (rng() * 2 - 1) * options.maxTiltDeg
  const tiltRad = (tiltDeg * Math.PI) / 180
  const scaleFactor = w / 1240
  const shiftX = (rng() * 2 - 1) * options.shiftPx * scaleFactor
  const shiftY = (rng() * 2 - 1) * options.shiftPx * scaleFactor

  // Slight inset when borderFrame is on so rotated paper edge shows faint scanner lid gap
  const insetScale = options.borderFrame ? 0.986 : 1.008

  ctx.save()
  ctx.translate(w / 2 + shiftX, h / 2 + shiftY)
  ctx.rotate(tiltRad)
  ctx.scale(insetScale, insetScale)

  if (options.borderFrame) {
    ctx.shadowColor = 'rgba(20, 18, 15, 0.24)'
    ctx.shadowBlur = Math.max(3, 6 * scaleFactor)
    ctx.shadowOffsetX = 1.5 * scaleFactor
    ctx.shadowOffsetY = 2 * scaleFactor
  }

  ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.shadowColor = 'transparent'

  const blurSigma = options.blurPx * scaleFactor
  if (options.blurPx > 0.04 && blurSigma > 0.04 && w > 0 && h > 0) {
    if (supportsCanvasFilter()) {
      ctx.filter = `blur(${blurSigma.toFixed(2)}px)`
      ctx.drawImage(sourceCanvas, -w / 2, -h / 2, w, h)
      ctx.filter = 'none'
    } else {
      const srcCtx = sourceCanvas.getContext('2d')!
      const blurredImg = srcCtx.getImageData(0, 0, w, h)
      applyGaussianBlurToImageData(blurredImg, blurSigma)
      const blurredCanvas = document.createElement('canvas')
      blurredCanvas.width = w
      blurredCanvas.height = h
      blurredCanvas.getContext('2d')!.putImageData(blurredImg, 0, 0)
      ctx.drawImage(blurredCanvas, -w / 2, -h / 2, w, h)
    }
  } else {
    ctx.drawImage(sourceCanvas, -w / 2, -h / 2, w, h)
  }
  ctx.restore()

  // 3. Subtle horizontal paper fold crease (like mailed/folded forms)
  if (options.creaseStrength > 0.02) {
    const s = options.creaseStrength
    const foldY = h * (0.47 + rng() * 0.06)
    const bandH = Math.max(8, h * 0.032)
    const grad = ctx.createLinearGradient(0, foldY - bandH, 0, foldY + bandH)
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(0.45, `rgba(255,255,255,${(0.24 * s).toFixed(3)})`)
    grad.addColorStop(0.51, `rgba(25,22,18,${(0.24 * s).toFixed(3)})`)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, foldY - bandH, w, bandH * 2)
  }

  // 4. Flatbed lid shadow / uneven scanner illumination & edge vignette
  if (options.edgeShadow > 0.02) {
    const es = options.edgeShadow
    // Left binding/gutter shadow (classic flatbed scanner artifact)
    const leftW = w * 0.065
    const leftGrad = ctx.createLinearGradient(0, 0, leftW, 0)
    leftGrad.addColorStop(0, `rgba(18,16,14,${(0.32 * es).toFixed(3)})`)
    leftGrad.addColorStop(1, 'rgba(18,16,14,0)')
    ctx.fillStyle = leftGrad
    ctx.fillRect(0, 0, leftW, h)

    // Top/bottom subtle scanner lamp falloff
    const topH = h * 0.045
    const topGrad = ctx.createLinearGradient(0, 0, 0, topH)
    topGrad.addColorStop(0, `rgba(18,16,14,${(0.2 * es).toFixed(3)})`)
    topGrad.addColorStop(1, 'rgba(18,16,14,0)')
    ctx.fillStyle = topGrad
    ctx.fillRect(0, 0, w, topH)

    // Subtle directional lighting gradient across sheet
    const angle = rng() * Math.PI * 2
    const dx = Math.cos(angle) * w * 0.55
    const dy = Math.sin(angle) * h * 0.55
    const dirGrad = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy)
    dirGrad.addColorStop(0, `rgba(255,252,244,${(0.1 * es).toFixed(3)})`)
    dirGrad.addColorStop(0.5, 'rgba(0,0,0,0)')
    dirGrad.addColorStop(1, `rgba(20,18,14,${(0.18 * es).toFixed(3)})`)
    ctx.fillStyle = dirGrad
    ctx.fillRect(0, 0, w, h)
  }

  // 5. Pixel-level color mode, brightness/contrast, paper warmth, sensor noise & subtle banding
  const img = ctx.getImageData(0, 0, w, h)
  const data = img.data
  const brightnessOffset = (options.brightness - 1) * 255
  const contrast = options.contrast
  const noiseAmp = options.noise * 34
  const isGray = options.colorMode === 'grayscale'
  const isBw = options.colorMode === 'bw-threshold'

  // Subtle vertical CCD scanner streak profile
  const colStreak = new Float32Array(w)
  if (options.noise > 0.05) {
    let acc = 0
    for (let x = 0; x < w; x++) {
      acc = acc * 0.82 + (rng() - 0.5) * options.noise * 5.2
      colStreak[x] = acc
    }
  }

  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4
    for (let x = 0; x < w; x++) {
      const i = rowOff + x * 4
      let r = data[i]
      let g = data[i + 1]
      let b = data[i + 2]

      if (isGray || isBw) {
        let lum = 0.299 * r + 0.587 * g + 0.114 * b
        lum = (lum - 128) * contrast + 128 + brightnessOffset + colStreak[x]
        if (noiseAmp > 0) lum += (rng() - 0.5) * noiseAmp
        if (isBw) {
          // Soft photocopier S-curve threshold (preserves anti-aliased edges better than hard binary)
          lum = lum < 155 ? lum * 0.52 : Math.min(252, 165 + (lum - 155) * 0.92)
        }
        r = lum - warm * 3
        g = lum - warm * 8
        b = lum - warm * 18
      } else {
        const n = noiseAmp > 0 ? (rng() - 0.5) * noiseAmp : 0
        const streak = colStreak[x]
        r = (r - 128) * contrast + 128 + brightnessOffset + n + streak - warm * 2
        g = (g - 128) * contrast + 128 + brightnessOffset + n + streak - warm * 7
        b = (b - 128) * contrast + 128 + brightnessOffset + n + streak - warm * 16
      }

      data[i] = clampByte(r)
      data[i + 1] = clampByte(g)
      data[i + 2] = clampByte(b)
    }
  }
  ctx.putImageData(img, 0, 0)

  // 6. Scanner glass dust specks & faint toner micro-dots
  if (options.dustSpecks > 0.02) {
    const count = Math.round(options.dustSpecks * 95)
    for (let k = 0; k < count; k++) {
      const dx = rng() * w
      const dy = rng() * h
      const radius = (0.5 + rng() * 1.45) * scaleFactor
      const alpha = 0.08 + rng() * 0.34 * options.dustSpecks
      ctx.fillStyle = rng() > 0.18 ? `rgba(38,36,34,${alpha.toFixed(3)})` : `rgba(245,244,240,${alpha.toFixed(3)})`
      ctx.beginPath()
      ctx.arc(dx, dy, radius, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  return out
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
  )
  if (!blob) throw new Error('Failed to encode scanned page JPEG')
  return new Uint8Array(await blob.arrayBuffer())
}

/**
 * Renders every page of a PDF through the scanner simulator and rebuilds a fresh,
 * completely flattened, unselectable scanned PDF via pdf-lib.
 */
export async function buildScannedPdf(
  pdfBytes: Uint8Array,
  options: ScanEffectOptions,
  onProgress?: (current: number, total: number) => void,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const [pdfjsLib, { PDFDocument }] = await Promise.all([loadPdfJs(), import('@cantoo/pdf-lib')])
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() })
  try {
    const srcDoc = await loadingTask.promise
    const total = srcDoc.numPages
    const outDoc = await PDFDocument.create()
    outDoc.setProducer('Scanner')
    outDoc.setCreator('Flatbed Scanner Utility')

    const scale = options.dpi / 72

    for (let p = 1; p <= total; p++) {
      onProgress?.(p, total)
      const page = await srcDoc.getPage(p)
      const baseViewport = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale })

      const rawCanvas = document.createElement('canvas')
      rawCanvas.width = Math.max(1, Math.round(viewport.width))
      rawCanvas.height = Math.max(1, Math.round(viewport.height))
      const rCtx = rawCanvas.getContext('2d')!
      rCtx.fillStyle = '#ffffff'
      rCtx.fillRect(0, 0, rawCanvas.width, rawCanvas.height)
      await page.render({ canvasContext: rCtx, viewport, canvas: rawCanvas }).promise

      const scannedCanvas = applyScannerEffectToCanvas(rawCanvas, options, p - 1)
      const jpgBytes = await canvasToJpegBytes(scannedCanvas, options.jpegQuality)
      const jpgImg = await outDoc.embedJpg(jpgBytes)

      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height])
      outPage.drawImage(jpgImg, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      })
    }

    const bytes = await outDoc.save({ useObjectStreams: true })
    return { bytes, pageCount: total }
  } finally {
    await loadingTask.destroy()
  }
}

/**
 * Permanently flattens every page of a PDF (baking interactive forms, annotations,
 * electronic signatures, and stamps into clean read-only raster pages) so government,
 * bank, tax, and landlord portals cannot drop signature overlays or reject editable fields.
 */
export async function flattenPdfToStaticPages(
  pdfBytes: Uint8Array,
  options?: { dpi?: number; jpegQuality?: number },
  onProgress?: (current: number, total: number) => void,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const dpi = options?.dpi ?? 200
  const jpegQuality = options?.jpegQuality ?? 0.92
  const [pdfjsLib, { PDFDocument }] = await Promise.all([loadPdfJs(), import('@cantoo/pdf-lib')])
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() })
  try {
    const srcDoc = await loadingTask.promise
    const total = srcDoc.numPages
    const outDoc = await PDFDocument.create()
    outDoc.setProducer('PaneTool Local PDF')
    outDoc.setCreator('PaneTool Flattener')

    const scale = dpi / 72

    for (let p = 1; p <= total; p++) {
      onProgress?.(p, total)
      const page = await srcDoc.getPage(p)
      const baseViewport = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(viewport.width))
      canvas.height = Math.max(1, Math.round(viewport.height))
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport, canvas }).promise

      const jpgBytes = await canvasToJpegBytes(canvas, jpegQuality)
      const jpgImg = await outDoc.embedJpg(jpgBytes)

      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height])
      outPage.drawImage(jpgImg, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      })
    }

    const bytes = await outDoc.save({ useObjectStreams: true })
    return { bytes, pageCount: total }
  } finally {
    await loadingTask.destroy()
  }
}

/**
 * Generates a realistic signed rental/NDA agreement PDF in-memory so users can test
 * the Look Scanned simulator in 1 click.
 */
export async function generateSampleContractPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic)

  const page = doc.addPage([595.28, 841.89]) // A4
  const { width, height } = page.getSize()

  page.drawText('MUTUAL NON-DISCLOSURE & CONSULTING AGREEMENT', {
    x: 56,
    y: height - 76,
    size: 15,
    font: bold,
    color: rgb(0.08, 0.08, 0.1),
  })
  page.drawLine({
    start: { x: 56, y: height - 88 },
    end: { x: width - 56, y: height - 88 },
    thickness: 1.2,
    color: rgb(0.2, 0.25, 0.35),
  })

  const metaLines = [
    'Agreement Ref: NDA-2026-0841',
    'Effective Date: December 21, 2026',
    'Between: Northwind Studio LLC ("Disclosing Party") and Alex Rivera ("Recipient")',
  ]
  metaLines.forEach((line, i) => {
    page.drawText(line, {
      x: 56,
      y: height - 118 - i * 18,
      size: 10.5,
      font,
      color: rgb(0.22, 0.22, 0.25),
    })
  })

  const sections = [
    [
      '1. Confidential Information',
      'The Recipient agrees to hold in strict confidence all technical specifications, pricing',
      'schedules, source files, and business documentation disclosed during the engagement.',
      'All processing shall remain strictly local with zero unauthorized third-party disclosure.',
    ],
    [
      '2. Term & Survival',
      'This Agreement remains in effect for two (2) years from the Effective Date above.',
      'Obligations regarding trade secrets survive termination for as long as protected by law.',
    ],
    [
      '3. Electronic Execution & Verification',
      'Signed copies delivered in scanned PDF format shall carry the same legal force and',
      'effect as an original wet-ink counterpart executed in person by authorized signatories.',
    ],
  ]

  let cursorY = height - 204
  for (const [heading, ...body] of sections) {
    page.drawText(heading, { x: 56, y: cursorY, size: 12, font: bold, color: rgb(0.1, 0.1, 0.12) })
    cursorY -= 20
    for (const line of body) {
      page.drawText(line, { x: 56, y: cursorY, size: 10.5, font, color: rgb(0.18, 0.18, 0.2) })
      cursorY -= 16
    }
    cursorY -= 18
  }

  // Signature block
  const sigY = 210
  page.drawRectangle({
    x: 56,
    y: sigY - 60,
    width: width - 112,
    height: 118,
    borderColor: rgb(0.72, 0.75, 0.8),
    borderWidth: 0.9,
  })
  page.drawText('AUTHORIZED SIGNATURES', {
    x: 72,
    y: sigY + 34,
    size: 9.5,
    font: bold,
    color: rgb(0.35, 0.38, 0.44),
  })

  // Handwritten-like blue ink signature & date
  page.drawText('Alex Rivera', {
    x: 82,
    y: sigY - 8,
    size: 24,
    font: italic,
    color: rgb(0.08, 0.2, 0.62),
  })
  page.drawLine({
    start: { x: 72, y: sigY - 20 },
    end: { x: 265, y: sigY - 20 },
    thickness: 0.8,
    color: rgb(0.3, 0.3, 0.35),
  })
  page.drawText('Recipient Signature · Date: 2026-12-21', {
    x: 72,
    y: sigY - 36,
    size: 9,
    font,
    color: rgb(0.3, 0.3, 0.35),
  })

  // Official-looking blue approval stamp box on right
  page.drawRectangle({
    x: 345,
    y: sigY - 28,
    width: 170,
    height: 46,
    borderColor: rgb(0.12, 0.35, 0.72),
    borderWidth: 1.5,
  })
  page.drawText('APPROVED & VERIFIED', {
    x: 368,
    y: sigY - 2,
    size: 10.5,
    font: bold,
    color: rgb(0.12, 0.35, 0.72),
  })
  page.drawText('NORTHWIND STUDIO · DEC 2026', {
    x: 362,
    y: sigY - 18,
    size: 8,
    font,
    color: rgb(0.12, 0.35, 0.72),
  })

  page.drawText('Page 1 of 1 — Confidential', {
    x: width / 2 - 64,
    y: 44,
    size: 9,
    font,
    color: rgb(0.45, 0.45, 0.5),
  })

  return doc.save()
}
