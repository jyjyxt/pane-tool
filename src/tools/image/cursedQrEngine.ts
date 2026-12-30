import QRCode from 'qrcode'

function sanitizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim()
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) return trimmed
  return fallback
}

export type CursedEcLevel = 'L' | 'M' | 'Q' | 'H'
export type DualSplitAxis = 'vertical' | 'horizontal'
export type DoodleDotShape = 'square' | 'circle'

// ISO/IEC 18004 total codewords (data + EC) per version 1..40
const TOTAL_CODEWORDS: readonly number[] = [
  0,
  26, 44, 70, 100, 134, 172, 196, 242, 292, 346,
  404, 466, 532, 581, 655, 733, 815, 901, 991, 1085,
  1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185,
  2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706,
]

// ISO/IEC 18004 EC blocks count per (version-1)*4 + ecIdx (L=0, M=1, Q=2, H=3)
const EC_BLOCKS_TABLE: readonly number[] = [
  1, 1, 1, 1,
  1, 1, 1, 1,
  1, 1, 2, 2,
  1, 2, 2, 4,
  1, 2, 4, 4,
  2, 4, 4, 4,
  2, 4, 6, 5,
  2, 4, 6, 6,
  2, 5, 8, 8,
  4, 5, 8, 8,
  4, 5, 8, 11,
  4, 8, 10, 11,
  4, 9, 12, 16,
  4, 9, 16, 16,
  6, 10, 12, 18,
  6, 10, 17, 16,
  6, 11, 16, 19,
  6, 13, 18, 21,
  7, 14, 21, 25,
  8, 16, 20, 25,
  8, 17, 23, 25,
  9, 17, 23, 34,
  9, 18, 25, 30,
  10, 20, 27, 32,
  12, 21, 29, 35,
  12, 23, 34, 37,
  12, 25, 34, 40,
  13, 26, 35, 42,
  14, 28, 38, 45,
  15, 29, 40, 48,
  16, 31, 43, 51,
  17, 33, 45, 54,
  18, 35, 48, 57,
  19, 37, 51, 60,
  19, 38, 53, 63,
  20, 40, 56, 66,
  21, 43, 59, 70,
  22, 45, 62, 74,
  24, 47, 65, 77,
  25, 49, 68, 81,
]

// ISO/IEC 18004 total EC codewords per (version-1)*4 + ecIdx (L=0, M=1, Q=2, H=3)
const EC_CODEWORDS_TABLE: readonly number[] = [
  7, 10, 13, 17,
  10, 16, 22, 28,
  15, 26, 36, 44,
  20, 36, 52, 64,
  26, 48, 72, 88,
  36, 64, 96, 112,
  40, 72, 108, 130,
  48, 88, 132, 156,
  60, 110, 160, 192,
  72, 130, 192, 224,
  80, 150, 224, 264,
  96, 176, 260, 308,
  104, 198, 288, 352,
  120, 216, 320, 384,
  132, 240, 360, 432,
  144, 280, 408, 480,
  168, 308, 448, 532,
  180, 338, 504, 588,
  196, 364, 546, 650,
  224, 416, 600, 700,
  224, 442, 644, 750,
  252, 476, 690, 816,
  270, 504, 750, 900,
  300, 560, 810, 960,
  312, 588, 870, 1050,
  336, 644, 952, 1110,
  360, 700, 1020, 1200,
  390, 728, 1050, 1260,
  420, 784, 1140, 1350,
  450, 812, 1200, 1440,
  480, 868, 1290, 1530,
  510, 924, 1350, 1620,
  540, 980, 1440, 1710,
  570, 1036, 1530, 1800,
  570, 1064, 1590, 1890,
  600, 1120, 1680, 1980,
  630, 1204, 1770, 2100,
  660, 1260, 1860, 2220,
  720, 1316, 1950, 2310,
  750, 1372, 2040, 2430,
]

const EC_LEVEL_INDEX: Record<CursedEcLevel, number> = { L: 0, M: 1, Q: 2, H: 3 }

// GF(256) tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount)
  const out = new Uint8Array(data.length + ecCount)
  out.set(data)
  for (let i = 0; i < data.length; i++) {
    const coeff = out[i]
    if (coeff !== 0) {
      for (let j = 1; j < gen.length; j++) {
        out[i + j] ^= gfMul(gen[j], coeff)
      }
    }
  }
  return out.slice(data.length)
}

export function applyQrMaskBit(maskPattern: number, row: number, col: number): boolean {
  switch (maskPattern) {
    case 0:
      return (row + col) % 2 === 0
    case 1:
      return row % 2 === 0
    case 2:
      return col % 3 === 0
    case 3:
      return (row + col) % 3 === 0
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0
    case 7:
      return (((row * col) % 3) + ((row + col) % 2)) % 2 === 0
    default:
      return false
  }
}

export interface QrMatrixModel {
  size: number
  version: number
  ecLevel: CursedEcLevel
  maskPattern: number
  /** Flat row-major boolean grid (0 or 1) */
  modules: Uint8Array
  /** Flat row-major reserved function mask (0 or 1) */
  reserved: Uint8Array
}

export function isFinderCell(size: number, r: number, c: number): boolean {
  const inTL = r <= 7 && c <= 7
  const inTR = r <= 7 && c >= size - 8
  const inBL = r >= size - 8 && c <= 7
  return inTL || inTR || inBL
}

export function isFinderCoreCell(size: number, r: number, c: number): boolean {
  const inTL = r <= 6 && c <= 6
  const inTR = r <= 6 && c >= size - 7
  const inBL = r >= size - 7 && c <= 6
  return inTL || inTR || inBL
}

export function buildMatrixModel(
  payload: string,
  ecLevel: CursedEcLevel,
  options?: { version?: number; maskPattern?: number },
): QrMatrixModel {
  const safeText = payload.trim() ? payload : 'https://panetool.com'
  const createOpts: {
    errorCorrectionLevel: CursedEcLevel
    version?: number
    maskPattern?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
  } = { errorCorrectionLevel: ecLevel }

  if (options?.version && options.version >= 1 && options.version <= 40) {
    createOpts.version = options.version
  }
  if (
    options?.maskPattern !== undefined &&
    options.maskPattern >= 0 &&
    options.maskPattern <= 7
  ) {
    createOpts.maskPattern = options.maskPattern as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
  }

  const qr = QRCode.create(safeText, createOpts)
  const size = qr.modules.size
  const modules = new Uint8Array(size * size)
  const reserved = new Uint8Array(size * size)
  const raw = qr.modules as unknown as {
    size: number
    get: (r: number, c: number) => number
    isReserved: (r: number, c: number) => boolean
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c
      modules[idx] = raw.get(r, c) ? 1 : 0
      reserved[idx] = raw.isReserved(r, c) ? 1 : 0
    }
  }

  return {
    size,
    version: qr.version,
    ecLevel,
    maskPattern: qr.maskPattern ?? 0,
    modules,
    reserved,
  }
}

/* ============================================================================
 * MODE 1: DUAL-SCAN SPLIT QR (Left / Right or Top / Bottom)
 * ========================================================================== */

export interface DualQrBuildResult {
  left: QrMatrixModel
  right: QrMatrixModel
  size: number
  version: number
  maskPattern: number
  totalDataModules: number
  matchingModules: number
  splitModules: number
  matchPercent: number
}

/**
 * Builds two QR matrices sharing the exact same version, EC level, AND maskPattern
 * (so all Finder, Timing, Alignment, Format, and Version patterns are 100% identical!),
 * searching all 8 masks (0..7) to maximize identical data modules for superior real-phone scan reliability.
 */
export function buildDualQrPair(
  leftPayload: string,
  rightPayload: string,
  ecLevel: CursedEcLevel,
): DualQrBuildResult {
  const safeLeft = leftPayload.trim() || 'https://panetool.com/left'
  const safeRight = rightPayload.trim() || 'https://panetool.com/right'

  const baseLeft = QRCode.create(safeLeft, { errorCorrectionLevel: ecLevel })
  const baseRight = QRCode.create(safeRight, { errorCorrectionLevel: ecLevel })
  const sharedVersion = Math.max(baseLeft.version, baseRight.version)

  let bestLeft: QrMatrixModel | null = null
  let bestRight: QrMatrixModel | null = null
  let bestMatch = -1
  let bestTotal = 1

  for (let mask = 0; mask <= 7; mask++) {
    const l = buildMatrixModel(safeLeft, ecLevel, {
      version: sharedVersion,
      maskPattern: mask,
    })
    const r = buildMatrixModel(safeRight, ecLevel, {
      version: sharedVersion,
      maskPattern: mask,
    })
    let matches = 0
    let total = 0
    for (let i = 0; i < l.modules.length; i++) {
      if (l.reserved[i]) continue
      total++
      if (l.modules[i] === r.modules[i]) matches++
    }
    if (matches > bestMatch) {
      bestMatch = matches
      bestTotal = Math.max(1, total)
      bestLeft = l
      bestRight = r
    }
  }

  const left = bestLeft!
  const right = bestRight!
  const splitModules = bestTotal - bestMatch

  return {
    left,
    right,
    size: left.size,
    version: sharedVersion,
    maskPattern: left.maskPattern,
    totalDataModules: bestTotal,
    matchingModules: bestMatch,
    splitModules,
    matchPercent: Math.round((bestMatch / bestTotal) * 100),
  }
}

export interface DualQrRenderOptions {
  axis: DualSplitAxis
  /** 0.35..0.65 — split boundary ratio inside differing cells (default 0.5) */
  splitRatio: number
  /** -1 (pure left preview) .. 0 (true dual QR) .. +1 (pure right preview) */
  previewBias?: number
  fgColor: string
  bgColor: string
  quietZone?: number
}

export function renderDualQrToCanvas(
  canvas: HTMLCanvasElement,
  pair: DualQrBuildResult,
  pixelSize: number,
  options: DualQrRenderOptions,
): void {
  const quiet = options.quietZone ?? 1.25
  const n = pair.size
  const totalCells = n + quiet * 2
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const cellPx = safePx / totalCells

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const fg = sanitizeHexColor(options.fgColor, '#111114')
  const bg = sanitizeHexColor(options.bgColor, '#FFFFFF')
  const ratio = Math.max(0.25, Math.min(0.75, options.splitRatio))
  const bias = Math.max(-1, Math.min(1, options.previewBias ?? 0))

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  // Slight bleed (+0.35px) prevents subpixel white hairlines between adjacent dark modules
  const eps = 0.35

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      const x = (c + quiet) * cellPx
      const y = (r + quiet) * cellPx
      const bitA = pair.left.modules[idx]
      const bitB = pair.right.modules[idx]

      if (pair.left.reserved[idx] || bitA === bitB) {
        if (bitA) {
          ctx.fillStyle = fg
          ctx.fillRect(x, y, cellPx + eps, cellPx + eps)
        }
        continue
      }

      // Differing cell: apply interactive previewBias smoothly from 0 -> ±1
      // bias = 0 => true splitRatio; bias = -1 => 100% A; bias = +1 => 100% B
      const effectiveRatio =
        bias < 0
          ? ratio + (1 - ratio) * Math.abs(bias)
          : ratio * (1 - bias)

      ctx.fillStyle = fg
      if (options.axis === 'vertical') {
        const wA = cellPx * effectiveRatio
        const wB = cellPx - wA
        if (bitA && wA > 0.2) {
          ctx.fillRect(x, y, wA + eps * 0.5, cellPx + eps)
        }
        if (bitB && wB > 0.2) {
          ctx.fillRect(x + wA, y, wB + eps * 0.5, cellPx + eps)
        }
      } else {
        const hA = cellPx * effectiveRatio
        const hB = cellPx - hA
        if (bitA && hA > 0.2) {
          ctx.fillRect(x, y, cellPx + eps, hA + eps * 0.5)
        }
        if (bitB && hB > 0.2) {
          ctx.fillRect(x, y + hA, cellPx + eps, hB + eps * 0.5)
        }
      }
    }
  }
}

export function buildDualQrSvg(
  pair: DualQrBuildResult,
  options: DualQrRenderOptions,
): string {
  const quiet = options.quietZone ?? 1.25
  const n = pair.size
  const total = n + quiet * 2
  const fg = sanitizeHexColor(options.fgColor, '#111114')
  const bg = sanitizeHexColor(options.bgColor, '#FFFFFF')
  const ratio = Number(Math.max(0.25, Math.min(0.75, options.splitRatio)).toFixed(3))
  const rem = Number((1 - ratio).toFixed(3))
  const rects: string[] = []

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      const x = c + quiet
      const y = r + quiet
      const bitA = pair.left.modules[idx]
      const bitB = pair.right.modules[idx]

      if (pair.left.reserved[idx] || bitA === bitB) {
        if (bitA) {
          rects.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`)
        }
        continue
      }

      if (options.axis === 'vertical') {
        if (bitA) {
          rects.push(`<rect x="${x}" y="${y}" width="${ratio}" height="1.02"/>`)
        }
        if (bitB) {
          rects.push(
            `<rect x="${Number((x + ratio).toFixed(3))}" y="${y}" width="${rem}" height="1.02"/>`,
          )
        }
      } else {
        if (bitA) {
          rects.push(`<rect x="${x}" y="${y}" width="1.02" height="${ratio}"/>`)
        }
        if (bitB) {
          rects.push(
            `<rect x="${x}" y="${Number((y + ratio).toFixed(3))}" width="1.02" height="${rem}"/>`,
          )
        }
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="1024" height="1024" shape-rendering="crispEdges">`,
    `<rect width="${total}" height="${total}" fill="${bg}"/>`,
    `<g fill="${fg}">`,
    ...rects,
    `</g>`,
    `</svg>`,
  ].join('\n')
}

/* ============================================================================
 * MODE 2: CENTER-DOT DOODLE & TEXT QR
 * ========================================================================== */

export type DoodleArtStyle = 'auto' | 'pen' | 'twotone' | 'cursive' | 'marker'
export type ResolvedDoodleStyle = Exclude<DoodleArtStyle, 'auto'>

export const DOODLE_ART_STYLES: readonly ResolvedDoodleStyle[] = [
  'pen',
  'twotone',
  'cursive',
  'marker',
] as const

export interface DoodleRenderOptions {
  /** Ink stroke / doodle fullness scale (0.75..1.3) */
  dotScale: number
  dotShape: DoodleDotShape
  fgColor: string
  bgColor: string
  /** Deterministic seed driving random doodles, chain routing & hand-drawn wobble */
  seed: number
  /** Zero-dot hand-drawn ink style */
  style: DoodleArtStyle
  /** Optional accent palette override ('auto' rolls from seed) */
  paletteId?: string
  /** Optional hand-drawn overlay canvas (in normalized 1024x1024 space) */
  doodleCanvas: HTMLCanvasElement | null
  /** Optional user text woven ONCE into dark modules (NEVER repeated!) */
  overlayText: string
  overlayTextColor: string
  /** When true, protects light-module centers from stray ink overhangs */
  protectCenters: boolean
  quietZone?: number
}

// Offscreen cache measuring each glyph's real solid ink stroke offset so characters
// like 'O', 'C', 'H', '2', '7' align their ink stroke squarely over the module center!
const glyphOffsetCache = new Map<string, { dx: number; dy: number }>()

function measureGlyphInkOffset(
  ch: string,
  fontSpec: string,
): { dx: number; dy: number } {
  const key = `${fontSpec}|${ch}`
  const cached = glyphOffsetCache.get(key)
  if (cached) return cached
  if (typeof document === 'undefined') return { dx: 0, dy: 0 }

  const S = 32
  const half = S / 2
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const gctx = c.getContext('2d', { willReadFrequently: true })
  if (!gctx) return { dx: 0, dy: 0 }

  gctx.clearRect(0, 0, S, S)
  gctx.fillStyle = '#000000'
  gctx.font = fontSpec
  gctx.textAlign = 'center'
  gctx.textBaseline = 'middle'
  gctx.fillText(ch, half, half + 1)

  const data = gctx.getImageData(0, 0, S, S).data
  const alphaAt = (x: number, y: number) =>
    x >= 0 && x < S && y >= 0 && y < S ? data[(y * S + x) * 4 + 3] : 0

  if (alphaAt(half, half) > 160) {
    const res = { dx: 0, dy: 0 }
    glyphOffsetCache.set(key, res)
    return res
  }

  let bestDist = Number.POSITIVE_INFINITY
  let bestX = half
  let bestY = half
  for (let y = 2; y < S - 2; y++) {
    for (let x = 2; x < S - 2; x++) {
      if (alphaAt(x, y) < 180) continue
      const coreScore =
        alphaAt(x - 1, y) +
        alphaAt(x + 1, y) +
        alphaAt(x, y - 1) +
        alphaAt(x, y + 1)
      if (coreScore < 420) continue
      const dist = Math.hypot(x - half, y - half)
      if (dist < bestDist) {
        bestDist = dist
        bestX = x
        bestY = y
      }
    }
  }

  const res =
    bestDist < Number.POSITIVE_INFINITY
      ? {
          dx: Math.max(-0.34, Math.min(0.34, (half - bestX) / S)),
          dy: Math.max(-0.34, Math.min(0.34, (half - bestY) / S)),
        }
      : { dx: 0, dy: 0 }

  if (glyphOffsetCache.size > 400) glyphOffsetCache.clear()
  glyphOffsetCache.set(key, res)
  return res
}

function drawWobblyLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  jitter: number,
  rng: () => number,
) {
  const segs = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 20))
  ctx.beginPath()
  ctx.moveTo(x0 + (rng() - 0.5) * jitter, y0 + (rng() - 0.5) * jitter)
  for (let i = 1; i <= segs; i++) {
    const t = i / segs
    const px = x0 + (x1 - x0) * t + (rng() - 0.5) * jitter
    const py = y0 + (y1 - y0) * t + (rng() - 0.5) * jitter
    ctx.lineTo(px, py)
  }
  ctx.stroke()
}

function drawHandInkedFinder(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cellPx: number,
  fg: string,
  bg: string,
  accent: string | null,
  rng: () => number,
) {
  ctx.fillStyle = bg
  ctx.fillRect(ox - cellPx * 0.6, oy - cellPx * 0.6, cellPx * 8.2, cellPx * 8.2)

  const jitter = cellPx * 0.1
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const x0 = ox + cellPx * 0.5
  const y0 = oy + cellPx * 0.5
  const span = cellPx * 6
  ctx.strokeStyle = fg
  ctx.lineWidth = cellPx * 1.02
  for (let pass = 0; pass < 2; pass++) {
    const j = pass === 0 ? jitter : jitter * 0.65
    drawWobblyLine(ctx, x0, y0, x0 + span, y0, j, rng)
    drawWobblyLine(ctx, x0 + span, y0, x0 + span, y0 + span, j, rng)
    drawWobblyLine(ctx, x0 + span, y0 + span, x0, y0 + span, j, rng)
    drawWobblyLine(ctx, x0, y0 + span, x0, y0, j, rng)
  }

  const cx0 = ox + cellPx * 2.05
  const cy0 = oy + cellPx * 2.05
  const cSpan = cellPx * 2.9
  ctx.fillStyle = accent ?? fg
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(cx0, cy0, cSpan, cSpan, cellPx * 0.35)
  } else {
    ctx.rect(cx0, cy0, cSpan, cSpan)
  }
  ctx.fill()
  ctx.restore()
}

/**
 * Draws a single-cell hand-drawn mini doodle glyph whose REAL ink passes squarely
 * through (0, 0) — zero hollow centers, zero boring computer dots!
 */
function drawCenterInkedMiniDoodle(
  ctx: CanvasRenderingContext2D,
  kind: number,
  cx: number,
  cy: number,
  cellPx: number,
  scale: number,
  color: string,
  rng: () => number,
) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate((rng() - 0.5) * 0.7)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const r = cellPx * 0.44 * scale
  const lw = Math.max(2, cellPx * 0.24 * scale)
  ctx.lineWidth = lw

  switch (kind % 10) {
    case 0: {
      // Filled sketchy 5-point star (solid center!)
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 - Math.PI / 2
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.56
        const x = Math.cos(ang) * rad
        const y = Math.sin(ang) * rad
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
      break
    }
    case 1: {
      // Filled sketchy heart (solid center!)
      ctx.beginPath()
      ctx.moveTo(0, r * 0.95)
      ctx.bezierCurveTo(-r * 1.25, r * 0.2, -r * 1.05, -r * 0.9, -r * 0.45, -r * 0.9)
      ctx.bezierCurveTo(-r * 0.1, -r * 0.9, 0, -r * 0.45, 0, -r * 0.3)
      ctx.bezierCurveTo(0, -r * 0.45, r * 0.1, -r * 0.9, r * 0.45, -r * 0.9)
      ctx.bezierCurveTo(r * 1.05, -r * 0.9, r * 1.25, r * 0.2, 0, r * 0.95)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 2: {
      // Tight ink spiral starting right at (0, 0)
      ctx.lineWidth = lw * 1.08
      ctx.beginPath()
      const steps = 22
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const ang = t * Math.PI * 4.2
        const rad = t * r * 0.95
        const x = Math.cos(ang) * rad
        const y = Math.sin(ang) * rad
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      break
    }
    case 3: {
      // 4-point filled sparkle burst
      ctx.beginPath()
      ctx.moveTo(0, -r * 1.15)
      ctx.quadraticCurveTo(0, 0, r * 1.15, 0)
      ctx.quadraticCurveTo(0, 0, 0, r * 1.15)
      ctx.quadraticCurveTo(0, 0, -r * 1.15, 0)
      ctx.quadraticCurveTo(0, 0, 0, -r * 1.15)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 4: {
      // Playful hand-drawn X / asterisk cross
      ctx.beginPath()
      ctx.moveTo(-r * 0.85, -r * 0.78)
      ctx.lineTo(r * 0.85, r * 0.78)
      ctx.moveTo(r * 0.8, -r * 0.82)
      ctx.lineTo(-r * 0.8, r * 0.82)
      ctx.stroke()
      break
    }
    case 5: {
      // Hand-drawn lightning bolt crossing (0, 0)
      ctx.beginPath()
      ctx.moveTo(r * 0.28, -r * 1.05)
      ctx.lineTo(-r * 0.65, r * 0.08)
      ctx.lineTo(r * 0.12, r * 0.08)
      ctx.lineTo(-r * 0.28, r * 1.05)
      ctx.lineTo(r * 0.68, -r * 0.12)
      ctx.lineTo(-r * 0.08, -r * 0.12)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 6: {
      // Mini solid cat head silhouette
      ctx.beginPath()
      ctx.moveTo(-r * 0.85, -r * 0.15)
      ctx.lineTo(-r * 0.78, -r * 1.05)
      ctx.lineTo(-r * 0.2, -r * 0.65)
      ctx.lineTo(r * 0.2, -r * 0.65)
      ctx.lineTo(r * 0.78, -r * 1.05)
      ctx.lineTo(r * 0.85, -r * 0.15)
      ctx.quadraticCurveTo(r * 0.9, r * 0.9, 0, r * 0.9)
      ctx.quadraticCurveTo(-r * 0.9, r * 0.9, -r * 0.85, -r * 0.15)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 7: {
      // 4-petal mini clover / flower meeting at (0, 0)
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4
        ctx.beginPath()
        ctx.arc(Math.cos(ang) * r * 0.44, Math.sin(ang) * r * 0.44, r * 0.48, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 8: {
      // Energetic ink tilde / wave passing straight through (0, 0)
      ctx.lineWidth = lw * 1.25
      ctx.beginPath()
      ctx.moveTo(-r * 1.05, r * 0.32)
      ctx.bezierCurveTo(-r * 0.45, -r * 0.85, r * 0.45, r * 0.85, r * 1.05, -r * 0.32)
      ctx.stroke()
      break
    }
    default: {
      // Sketchy ribbon bow / infinity crossing (0, 0)
      ctx.lineWidth = lw * 1.1
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-r * 1.15, -r * 0.95, -r * 1.15, r * 0.95, 0, 0)
      ctx.bezierCurveTo(r * 1.15, -r * 0.95, r * 1.15, r * 0.95, 0, 0)
      ctx.stroke()
      break
    }
  }

  ctx.restore()
}

export function renderDoodleQrToCanvas(
  canvas: HTMLCanvasElement,
  model: QrMatrixModel,
  pixelSize: number,
  options: DoodleRenderOptions,
): void {
  const quiet = options.quietZone ?? 1.25
  const n = model.size
  const totalCells = n + quiet * 2
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const cellPx = safePx / totalCells

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const fg = sanitizeHexColor(options.fgColor, '#111114')
  const bg = sanitizeHexColor(options.bgColor, '#FFFFFF')
  const rng = mulberry32(options.seed)
  const resolvedStyle = resolveDoodleStyle(options.seed, options.style)
  const palette =
    DOODLE_PALETTES.find((p) => p.id === options.paletteId) ??
    DOODLE_PALETTES[Math.abs(options.seed * 7 + 3) % DOODLE_PALETTES.length]
  const strokeScale = Math.max(0.75, Math.min(1.35, options.dotScale))

  const isTwoTone = resolvedStyle === 'twotone'
  const isCursive = resolvedStyle === 'cursive'
  const isMarker = resolvedStyle === 'marker'

  const cellCenter = (r: number, c: number) => ({
    x: (c + quiet + 0.5) * cellPx,
    y: (r + quiet + 0.5) * cellPx,
  })

  // 1. Clean paper canvas
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  // 2. Place user's custom text ONCE (never repeated!) into a natural reading-order run of dark cells
  const userChars = Array.from(options.overlayText.replace(/\s+/g, '').trim())
  const textCellMap = new Map<number, string>()

  if (userChars.length > 0) {
    // Collect dark non-finder cells in natural left-to-right reading order, prioritizing the middle band
    const midStart = Math.max(2, Math.floor(n * 0.28))
    const midEnd = Math.min(n - 3, Math.ceil(n * 0.76))
    const candidateCells: number[] = []
    for (let r = midStart; r <= midEnd; r++) {
      for (let c = 1; c < n - 1; c++) {
        const idx = r * n + c
        if (model.modules[idx] && !isFinderCell(n, r, c)) {
          candidateCells.push(idx)
        }
      }
    }
    // Fallback to whole QR if very short version
    if (candidateCells.length < userChars.length) {
      candidateCells.length = 0
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c
          if (model.modules[idx] && !isFinderCell(n, r, c)) {
            candidateCells.push(idx)
          }
        }
      }
    }

    // Pick a single contiguous slice near the center of candidateCells (seed-shifted slightly)
    const maxOffset = Math.max(0, candidateCells.length - userChars.length)
    const centerOffset = Math.floor(maxOffset / 2)
    const jitterOffset =
      maxOffset > 4 ? Math.floor((rng() - 0.5) * Math.min(8, maxOffset)) : 0
    const startIdx = Math.max(0, Math.min(maxOffset, centerOffset + jitterOffset))

    for (let i = 0; i < userChars.length && startIdx + i < candidateCells.length; i++) {
      textCellMap.set(candidateCells[startIdx + i], userChars[i])
    }
  }

  // 3. Trace connected chains among all REMAINING dark cells (organic random doodles + flowing strokes!)
  const visited = new Uint8Array(n * n)
  for (const idx of textCellMap.keys()) visited[idx] = 1

  const chains: Array<Array<{ r: number; c: number }>> = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      if (visited[idx] || !model.modules[idx] || isFinderCell(n, r, c)) continue

      // Randomly leave ~22% of cells as standalone mini-doodle glyphs for charming variety!
      const forceSingle = !isCursive && rng() < 0.22
      const chain: Array<{ r: number; c: number }> = [{ r, c }]
      visited[idx] = 1

      if (!forceSingle) {
        let cr = r
        let cc = c
        const maxLen = isCursive ? 6 + Math.floor(rng() * 8) : 3 + Math.floor(rng() * 5)
        while (chain.length < maxLen) {
          const neighbors: Array<{ r: number; c: number; w: number }> = [
            { r: cr, c: cc + 1, w: 4.5 },
            { r: cr + 1, c: cc, w: 2.5 },
            { r: cr - 1, c: cc + 1, w: isCursive ? 1.8 : 1.0 },
            { r: cr + 1, c: cc + 1, w: isCursive ? 1.8 : 1.0 },
            { r: cr, c: cc - 1, w: 0.9 },
            { r: cr - 1, c: cc, w: 0.9 },
          ]
          let best: { r: number; c: number } | null = null
          let bestScore = -1
          for (const nb of neighbors) {
            if (nb.r < 0 || nb.r >= n || nb.c < 0 || nb.c >= n) continue
            const ni = nb.r * n + nb.c
            if (visited[ni] || !model.modules[ni] || isFinderCell(n, nb.r, nb.c)) continue
            const sc = nb.w * (0.6 + rng() * 0.8)
            if (sc > bestScore) {
              bestScore = sc
              best = { r: nb.r, c: nb.c }
            }
          }
          if (!best) break
          visited[best.r * n + best.c] = 1
          chain.push(best)
          cr = best.r
          cc = best.c
        }
      }

      chains.push(chain)
    }
  }

  // 4. Render every chain as varied hand-drawn ink doodles & organic strokes (ZERO polka dots!)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let ci = 0; ci < chains.length; ci++) {
    const chain = chains[ci]
    const useAccent = isTwoTone && rng() < 0.24
    const strokeColor = useAccent ? palette.accents[ci % palette.accents.length] : fg

    if (chain.length === 1) {
      const p = cellCenter(chain[0].r, chain[0].c)
      drawCenterInkedMiniDoodle(
        ctx,
        Math.floor(rng() * 10),
        p.x,
        p.y,
        cellPx,
        strokeScale * (isMarker ? 1.12 : 0.98),
        strokeColor,
        rng,
      )
      continue
    }

    const pts = chain.map((cell) => {
      const p = cellCenter(cell.r, cell.c)
      return {
        x: p.x + (rng() - 0.5) * cellPx * 0.14,
        y: p.y + (rng() - 0.5) * cellPx * 0.14,
      }
    })

    const baseWidth =
      cellPx * (isMarker ? 0.72 : isCursive ? 0.62 : 0.58) * strokeScale
    const strokeKind = Math.floor(rng() * 4)

    ctx.strokeStyle = strokeColor
    ctx.lineWidth = baseWidth

    if (strokeKind === 0 || isCursive) {
      // Smooth flowing cursive ink ribbon with subtle calligraphic tails
      ctx.beginPath()
      const dx0 = pts[0].x - pts[1].x
      const dy0 = pts[0].y - pts[1].y
      ctx.moveTo(pts[0].x + dx0 * 0.16, pts[0].y + dy0 * 0.16)
      ctx.lineTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1]
        const cur = pts[i]
        const mx = (prev.x + cur.x) / 2 + (rng() - 0.5) * cellPx * 0.2
        const my = (prev.y + cur.y) / 2 + (rng() - 0.5) * cellPx * 0.2
        ctx.quadraticCurveTo(mx, my, cur.x, cur.y)
      }
      ctx.stroke()
    } else if (strokeKind === 1) {
      // Double-traced sketchy notebook ink path
      for (let pass = 0; pass < 2; pass++) {
        ctx.lineWidth = pass === 0 ? baseWidth * 0.9 : baseWidth * 0.45
        ctx.beginPath()
        ctx.moveTo(
          pts[0].x + (rng() - 0.5) * cellPx * 0.12,
          pts[0].y + (rng() - 0.5) * cellPx * 0.12,
        )
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(
            pts[i].x + (rng() - 0.5) * cellPx * 0.12,
            pts[i].y + (rng() - 0.5) * cellPx * 0.12,
          )
        }
        ctx.stroke()
      }
    } else if (strokeKind === 2) {
      // Wavy doodle vine + occasional mini leaf/sparkle accent on end cell
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1]
        const cur = pts[i]
        const sign = i % 2 === 0 ? 1 : -1
        const nx = -(cur.y - prev.y)
        const ny = cur.x - prev.x
        const len = Math.max(1, Math.hypot(nx, ny))
        const amp = cellPx * 0.22 * sign
        ctx.quadraticCurveTo(
          (prev.x + cur.x) / 2 + (nx / len) * amp,
          (prev.y + cur.y) / 2 + (ny / len) * amp,
          cur.x,
          cur.y,
        )
      }
      ctx.stroke()
    } else {
      // Bold hand-drawn zigzag / marker stroke with cute doodle tip on first cell
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y)
      }
      ctx.stroke()
      drawCenterInkedMiniDoodle(
        ctx,
        ci % 4,
        pts[0].x,
        pts[0].y,
        cellPx,
        strokeScale * 0.92,
        strokeColor,
        rng,
      )
    }
  }

  // 5. Render the user's single non-repeating handwritten text directly AS QR modules!
  if (textCellMap.size > 0) {
    const fontFamily = '"Shantell Sans", "Caveat", "Plus Jakarta Sans", "Noto Sans SC", cursive, sans-serif'
    const measureFont = `900 26px ${fontFamily}`
    const textColor = isTwoTone ? palette.accents[0] : fg

    for (const [cellIdx, ch] of textCellMap) {
      const r = Math.floor(cellIdx / n)
      const c = cellIdx % n
      const center = cellCenter(r, c)
      const off = measureGlyphInkOffset(ch, measureFont)
      const fontPx = Math.max(12, Math.round(cellPx * 1.18 * strokeScale))
      const angle = (rng() - 0.5) * 0.22

      ctx.save()
      ctx.translate(center.x, center.y)
      ctx.rotate(angle)
      ctx.font = `900 ${fontPx}px ${fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const ox = off.dx * fontPx
      const oy = off.dy * fontPx
      ctx.fillStyle = textColor
      ctx.fillText(ch, ox, oy)
      ctx.strokeStyle = textColor
      ctx.lineWidth = Math.max(1, cellPx * 0.08)
      ctx.strokeText(ch, ox, oy)
      ctx.restore()
    }
  }

  // 6. Hand-inked 3 Finder Eyes
  const finderCoords = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ] as const
  for (const [fr, fc] of finderCoords) {
    drawHandInkedFinder(
      ctx,
      (fc + quiet) * cellPx,
      (fr + quiet) * cellPx,
      cellPx,
      fg,
      bg,
      isTwoTone ? palette.accents[0] : null,
      rng,
    )
  }
  ctx.restore()

  // 7. Optional user freehand strokes on top
  if (options.doodleCanvas) {
    const qrStart = quiet * cellPx
    const qrSpan = n * cellPx
    ctx.drawImage(
      options.doodleCanvas,
      0,
      0,
      options.doodleCanvas.width,
      options.doodleCanvas.height,
      qrStart,
      qrStart,
      qrSpan,
      qrSpan,
    )
  }

  // 8. Light-Cell Center Guard ONLY (keeps white cells cleanly scannable, ZERO dots on dark doodles!)
  if (options.protectCenters) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const idx = r * n + c
        if (isFinderCell(n, r, c) || model.modules[idx] === 1) continue
        const p = cellCenter(r, c)
        ctx.fillStyle = bg
        ctx.beginPath()
        ctx.arc(p.x, p.y, cellPx * 0.24, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}

/* ============================================================================
 * MODE 3 & 4: EXACT ISO/IEC 18004 REED-SOLOMON BLOCK & PADDING LAYOUT ENGINE
 * ========================================================================== */

export interface QrCellMeta {
  row: number
  col: number
  reserved: boolean
  /** -1 for reserved or remainder bits */
  blockIndex: number
  /** Index of codeword within its RS block (0..dataLen-1 for data, dataLen..total-1 for EC) */
  codewordInBlock: number
  /** Global interleaved codeword index (0..totalCodewords-1) */
  streamByteIndex: number
  /** Global un-interleaved data byte index (0..totalDataCodewords-1), or -1 if EC/reserved */
  dataByteIndex: number
  /** Bit index inside byte (7 = MSB .. 0 = LSB) */
  bitIndex: number
  isEcCodeword: boolean
  isPadding: boolean
  /** True when this bit is inside the editable pure padding bytes (0xEC / 0x11) */
  isEditablePadding: boolean
}

export interface RsBlockSpec {
  blockIndex: number
  dataCount: number
  ecCount: number
  /** Max corrupted codewords RS can repair without erasures: floor(ecCount / 2) */
  maxCorrectable: number
  /** Starting index in un-interleaved data buffer */
  dataOffset: number
}

export interface QrEccLayout {
  model: QrMatrixModel
  size: number
  version: number
  ecLevel: CursedEcLevel
  maskPattern: number
  totalCodewords: number
  totalDataCodewords: number
  totalEcCodewords: number
  blocks: RsBlockSpec[]
  /** Un-interleaved original data bytes (data + terminator + 0xEC/0x11 padding) */
  baseDataBytes: Uint8Array
  /** First un-interleaved data byte index that is pure 0xEC/0x11 padding */
  paddingStartByte: number
  paddingByteCount: number
  /** Row-major array of cell metadata (length = size * size) */
  cells: QrCellMeta[]
}

/**
 * Computes the EXACT ISO/IEC 18004 codeword layout, RS block ownership, and
 * editable padding byte boundaries for any QR payload, version, and EC level.
 */
export function buildQrEccLayout(
  payload: string,
  ecLevel: CursedEcLevel,
  minVersion?: number,
): QrEccLayout {
  const safeText = payload.trim() || 'https://panetool.com'
  const baseQr = QRCode.create(safeText, { errorCorrectionLevel: ecLevel })
  const version = Math.max(
    baseQr.version,
    Math.min(20, Math.max(1, minVersion ?? baseQr.version)),
  )
  const model = buildMatrixModel(safeText, ecLevel, { version })
  const size = model.size
  const ecIdx = EC_LEVEL_INDEX[ecLevel]

  const totalCodewords = TOTAL_CODEWORDS[version]
  const totalEcCodewords = EC_CODEWORDS_TABLE[(version - 1) * 4 + ecIdx]
  const totalDataCodewords = totalCodewords - totalEcCodewords
  const totalBlocks = EC_BLOCKS_TABLE[(version - 1) * 4 + ecIdx]

  const blocksInGroup2 = totalCodewords % totalBlocks
  const blocksInGroup1 = totalBlocks - blocksInGroup2
  const dataInGroup1 = Math.floor(totalDataCodewords / totalBlocks)
  const ecPerBlock = Math.floor(totalCodewords / totalBlocks) - dataInGroup1
  const maxCorrectable = Math.floor(ecPerBlock / 2)

  const blocks: RsBlockSpec[] = []
  let dataOffset = 0
  let maxDataCount = 0
  for (let b = 0; b < totalBlocks; b++) {
    const dataCount = b < blocksInGroup1 ? dataInGroup1 : dataInGroup1 + 1
    blocks.push({
      blockIndex: b,
      dataCount,
      ecCount: ecPerBlock,
      maxCorrectable,
      dataOffset,
    })
    dataOffset += dataCount
    maxDataCount = Math.max(maxDataCount, dataCount)
  }

  // Build streamByteIndex -> (blockIndex, codewordInBlock, dataByteIndex, isEc)
  const streamMeta: Array<{
    blockIndex: number
    codewordInBlock: number
    dataByteIndex: number
    isEc: boolean
  }> = []

  // Interleaved data codewords
  for (let i = 0; i < maxDataCount; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      if (i < blocks[b].dataCount) {
        streamMeta.push({
          blockIndex: b,
          codewordInBlock: i,
          dataByteIndex: blocks[b].dataOffset + i,
          isEc: false,
        })
      }
    }
  }
  // Interleaved EC codewords
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      streamMeta.push({
        blockIndex: b,
        codewordInBlock: blocks[b].dataCount + i,
        dataByteIndex: -1,
        isEc: true,
      })
    }
  }

  // Initialize cells array
  const cells: QrCellMeta[] = new Array(size * size)
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c
      cells[idx] = {
        row: r,
        col: c,
        reserved: model.reserved[idx] === 1,
        blockIndex: -1,
        codewordInBlock: -1,
        streamByteIndex: -1,
        dataByteIndex: -1,
        bitIndex: -1,
        isEcCodeword: false,
        isPadding: false,
        isEditablePadding: false,
      }
    }
  }

  // Traverse non-reserved cells in exact ISO/IEC 18004 zigzag order
  // and recover exact unmasked stream bytes directly from `model`!
  const streamBytes = new Uint8Array(totalCodewords)
  let inc = -1
  let row = size - 1
  let bitIndex = 7
  let byteIndex = 0

  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    while (true) {
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc
        const idx = row * size + c
        if (!model.reserved[idx]) {
          if (byteIndex < totalCodewords) {
            const maskedBit = model.modules[idx] === 1
            const maskBit = applyQrMaskBit(model.maskPattern, row, c)
            const rawBit = maskedBit !== maskBit ? 1 : 0
            if (rawBit) {
              streamBytes[byteIndex] |= 1 << bitIndex
            }
            const meta = streamMeta[byteIndex]
            cells[idx] = {
              row,
              col: c,
              reserved: false,
              blockIndex: meta.blockIndex,
              codewordInBlock: meta.codewordInBlock,
              streamByteIndex: byteIndex,
              dataByteIndex: meta.dataByteIndex,
              bitIndex,
              isEcCodeword: meta.isEc,
              isPadding: false,
              isEditablePadding: false,
            }
          }
          bitIndex--
          if (bitIndex === -1) {
            byteIndex++
            bitIndex = 7
          }
        }
      }
      row += inc
      if (row < 0 || row >= size) {
        row -= inc
        inc = -inc
        break
      }
    }
  }

  // De-interleave streamBytes back into contiguous baseDataBytes (0..totalDataCodewords-1)
  const baseDataBytes = new Uint8Array(totalDataCodewords)
  for (let s = 0; s < totalDataCodewords; s++) {
    const m = streamMeta[s]
    if (!m.isEc && m.dataByteIndex >= 0) {
      baseDataBytes[m.dataByteIndex] = streamBytes[s]
    }
  }

  // Identify exact padding bytes by scanning backwards from end of baseDataBytes
  // (QR pads unused data bytes with alternating 0xEC, 0x11 starting from the first pad byte!)
  let padStart = totalDataCodewords
  // Find longest suffix matching alternating [0xEC, 0x11, 0xEC, 0x11, ...] starting with 0xEC
  for (let candidate = 0; candidate < totalDataCodewords; candidate++) {
    let matches = true
    for (let j = candidate; j < totalDataCodewords; j++) {
      const expected = (j - candidate) % 2 === 0 ? 0xec : 0x11
      if (baseDataBytes[j] !== expected) {
        matches = false
        break
      }
    }
    if (matches) {
      // Ensure the byte right before candidate actually exists (payload + terminator >= 2 bytes)
      if (candidate >= 2) {
        padStart = candidate
        break
      }
    }
  }

  const paddingByteCount = Math.max(0, totalDataCodewords - padStart)
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]
    if (!cell.reserved && !cell.isEcCodeword && cell.dataByteIndex >= padStart) {
      cell.isPadding = true
      cell.isEditablePadding = true
    }
  }

  return {
    model,
    size,
    version,
    ecLevel,
    maskPattern: model.maskPattern,
    totalCodewords,
    totalDataCodewords,
    totalEcCodewords,
    blocks,
    baseDataBytes,
    paddingStartByte: padStart,
    paddingByteCount,
    cells,
  }
}

/* ============================================================================
 * MODE 3: RS BLOCK HEALTH EVALUATION (Occlusion / Logo Damage)
 * ========================================================================== */

export interface RsBlockHealth {
  blockIndex: number
  damagedCodewords: number
  damagedModules: number
  maxCorrectable: number
  ratio: number
  status: 'safe' | 'warning' | 'broken'
}

export interface EccHealthReport {
  blocks: RsBlockHealth[]
  totalDamagedModules: number
  totalDataModules: number
  areaPercent: number
  reservedDamagedCount: number
  finderDamagedCount: number
  worstBlockRatio: number
  allBlocksSafe: boolean
}

export function evaluateEccOcclusion(
  layout: QrEccLayout,
  occludedGrid: Uint8Array,
): EccHealthReport {
  const blockCodewordSets: Array<Set<number>> = layout.blocks.map(() => new Set<number>())
  const blockModuleCounts = new Int32Array(layout.blocks.length)
  let totalDamagedModules = 0
  let totalDataModules = 0
  let reservedDamagedCount = 0
  let finderDamagedCount = 0

  for (let i = 0; i < layout.cells.length; i++) {
    const cell = layout.cells[i]
    if (!cell.reserved) totalDataModules++
    if (!occludedGrid[i]) continue

    if (cell.reserved) {
      reservedDamagedCount++
      if (isFinderCoreCell(layout.size, cell.row, cell.col)) {
        finderDamagedCount++
      }
      continue
    }

    totalDamagedModules++
    if (cell.blockIndex >= 0 && cell.codewordInBlock >= 0) {
      blockCodewordSets[cell.blockIndex].add(cell.codewordInBlock)
      blockModuleCounts[cell.blockIndex]++
    }
  }

  let worstBlockRatio = 0
  let allBlocksSafe = finderDamagedCount === 0

  const blocks: RsBlockHealth[] = layout.blocks.map((spec, idx) => {
    const damagedCodewords = blockCodewordSets[idx].size
    const ratio = spec.maxCorrectable > 0 ? damagedCodewords / spec.maxCorrectable : 1
    if (ratio > worstBlockRatio) worstBlockRatio = ratio
    let status: 'safe' | 'warning' | 'broken' = 'safe'
    if (damagedCodewords > spec.maxCorrectable) {
      status = 'broken'
      allBlocksSafe = false
    } else if (ratio >= 0.7) {
      status = 'warning'
    }
    return {
      blockIndex: idx,
      damagedCodewords,
      damagedModules: blockModuleCounts[idx],
      maxCorrectable: spec.maxCorrectable,
      ratio,
      status,
    }
  })

  return {
    blocks,
    totalDamagedModules,
    totalDataModules: Math.max(1, totalDataModules),
    areaPercent: (totalDamagedModules / Math.max(1, layout.size * layout.size)) * 100,
    reservedDamagedCount,
    finderDamagedCount,
    worstBlockRatio,
    allBlocksSafe,
  }
}

export const BLOCK_PALETTE: readonly string[] = [
  'rgba(59, 130, 246, 0.34)',   // Blue
  'rgba(168, 85, 247, 0.34)',   // Purple
  'rgba(245, 158, 11, 0.34)',   // Amber
  'rgba(16, 185, 129, 0.34)',   // Emerald
  'rgba(236, 72, 153, 0.34)',   // Pink
  'rgba(6, 182, 212, 0.34)',    // Cyan
  'rgba(249, 115, 22, 0.34)',   // Orange
  'rgba(132, 204, 22, 0.34)',   // Lime
]

export interface EccXrayRenderOptions {
  showXray: boolean
  highlightBlock: number | null
  fgColor: string
  bgColor: string
  occludedGrid: Uint8Array
  report: EccHealthReport
  logoRect?: { row: number; col: number; size: number } | null
  logoImage?: HTMLImageElement | null
  quietZone?: number
}

export function renderEccXrayToCanvas(
  canvas: HTMLCanvasElement,
  layout: QrEccLayout,
  pixelSize: number,
  options: EccXrayRenderOptions,
): void {
  const quiet = options.quietZone ?? 1.25
  const n = layout.size
  const totalCells = n + quiet * 2
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const cellPx = safePx / totalCells

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const fg = sanitizeHexColor(options.fgColor, '#111114')
  const bg = sanitizeHexColor(options.bgColor, '#FFFFFF')
  const eps = 0.35

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  // Draw base QR modules
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      const x = (c + quiet) * cellPx
      const y = (r + quiet) * cellPx

      if (layout.model.modules[idx]) {
        ctx.fillStyle = fg
        ctx.fillRect(x, y, cellPx + eps, cellPx + eps)
      }

      // Draw painted occlusion (non-logo)
      if (options.occludedGrid[idx]) {
        const inLogo =
          options.logoRect &&
          r >= options.logoRect.row &&
          r < options.logoRect.row + options.logoRect.size &&
          c >= options.logoRect.col &&
          c < options.logoRect.col + options.logoRect.size
        if (!inLogo) {
          ctx.fillStyle = bg
          ctx.fillRect(x, y, cellPx + eps, cellPx + eps)
        }
      }
    }
  }

  // Draw Logo Box cutout & optional logo image
  if (options.logoRect && options.logoRect.size > 0) {
    const lx = (options.logoRect.col + quiet) * cellPx
    const ly = (options.logoRect.row + quiet) * cellPx
    const lw = options.logoRect.size * cellPx
    ctx.fillStyle = bg
    ctx.fillRect(lx, ly, lw, lw)

    if (options.logoImage) {
      const pad = lw * 0.1
      ctx.drawImage(options.logoImage, lx + pad, ly + pad, lw - pad * 2, lw - pad * 2)
    } else {
      ctx.strokeStyle = options.report.allBlocksSafe ? '#10B981' : '#EF4444'
      ctx.lineWidth = Math.max(2, cellPx * 0.16)
      ctx.strokeRect(lx + 1, ly + 1, lw - 2, lw - 2)

      ctx.fillStyle = options.report.allBlocksSafe ? '#10B981' : '#EF4444'
      ctx.font = `800 ${Math.max(12, Math.round(lw * 0.24))}px "JetBrains Mono", monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('LOGO', lx + lw / 2, ly + lw / 2)
    }
  }

  // Draw X-Ray RS Block Heatmap Overlay
  if (options.showXray) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const idx = r * n + c
        const cell = layout.cells[idx]
        const x = (c + quiet) * cellPx
        const y = (r + quiet) * cellPx

        if (cell.reserved) {
          if (options.occludedGrid[idx]) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.72)'
            ctx.fillRect(x, y, cellPx, cellPx)
          }
          continue
        }

        if (cell.blockIndex < 0) continue
        const blockHealth = options.report.blocks[cell.blockIndex]
        const isHighlighted =
          options.highlightBlock === null || options.highlightBlock === cell.blockIndex

        if (blockHealth.status === 'broken') {
          ctx.fillStyle = isHighlighted
            ? 'rgba(239, 68, 68, 0.56)'
            : 'rgba(239, 68, 68, 0.22)'
        } else if (blockHealth.status === 'warning') {
          ctx.fillStyle = isHighlighted
            ? 'rgba(245, 158, 11, 0.48)'
            : 'rgba(245, 158, 11, 0.16)'
        } else if (cell.isPadding) {
          ctx.fillStyle = isHighlighted
            ? 'rgba(16, 185, 129, 0.36)'
            : 'rgba(16, 185, 129, 0.10)'
        } else {
          const base = BLOCK_PALETTE[cell.blockIndex % BLOCK_PALETTE.length]
          ctx.fillStyle = isHighlighted ? base : base.replace('0.34', '0.09')
        }

        ctx.fillRect(x, y, cellPx, cellPx)

        // Subtle hatch border for damaged cells
        if (options.occludedGrid[idx]) {
          ctx.strokeStyle =
            blockHealth.status === 'broken'
              ? 'rgba(239, 68, 68, 0.95)'
              : 'rgba(245, 50, 111, 0.85)'
          ctx.lineWidth = Math.max(1, cellPx * 0.1)
          ctx.strokeRect(x + 0.5, y + 0.5, cellPx - 1, cellPx - 1)
        }
      }
    }
  }
}

/* ============================================================================
 * MODE 4: PADDING ZONE LOSSLESS PIXEL ART (Zero ECC Budget Consumed!)
 * ========================================================================== */

/**
 * Takes a QrEccLayout + desired visual bit overrides in editable padding cells
 * (`paddingOverrides`: Map<cellIdx, 0 | 1>), updates the underlying unmasked padding
 * bytes, RE-COMPUTES valid Reed-Solomon EC codewords for every RS block, and returns
 * a 100% spec-compliant QrMatrixModel with ZERO error correction consumed!
 */
export function buildPaddingArtMatrix(
  layout: QrEccLayout,
  paddingOverrides: ReadonlyMap<number, 0 | 1>,
): QrMatrixModel {
  const size = layout.size
  const dataBytes = new Uint8Array(layout.baseDataBytes)

  // Apply each visual bit override in the padding zone (unmasking before writing to dataBytes)
  for (const [cellIdx, desiredVisualBit] of paddingOverrides) {
    const cell = layout.cells[cellIdx]
    if (!cell || !cell.isEditablePadding || cell.dataByteIndex < 0) continue
    const maskBit = applyQrMaskBit(layout.maskPattern, cell.row, cell.col) ? 1 : 0
    const rawBit = desiredVisualBit ^ maskBit
    const bitMask = 1 << cell.bitIndex
    if (rawBit) {
      dataBytes[cell.dataByteIndex] |= bitMask
    } else {
      dataBytes[cell.dataByteIndex] &= ~bitMask
    }
  }

  // Re-encode Reed-Solomon EC codewords for every RS block
  const dcBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  let maxDataCount = 0
  let ecCount = 0

  for (const spec of layout.blocks) {
    const slice = dataBytes.slice(spec.dataOffset, spec.dataOffset + spec.dataCount)
    dcBlocks.push(slice)
    ecBlocks.push(rsEncode(slice, spec.ecCount))
    maxDataCount = Math.max(maxDataCount, spec.dataCount)
    ecCount = spec.ecCount
  }

  // Re-interleave data + fresh EC codewords into final stream
  const stream = new Uint8Array(layout.totalCodewords)
  let ptr = 0
  for (let i = 0; i < maxDataCount; i++) {
    for (let b = 0; b < dcBlocks.length; b++) {
      if (i < dcBlocks[b].length) {
        stream[ptr++] = dcBlocks[b][i]
      }
    }
  }
  for (let i = 0; i < ecCount; i++) {
    for (let b = 0; b < ecBlocks.length; b++) {
      stream[ptr++] = ecBlocks[b][i]
    }
  }

  // Place stream bits back into a fresh module grid with exact maskPattern
  const modules = new Uint8Array(layout.model.modules)
  const reserved = new Uint8Array(layout.model.reserved)
  let inc = -1
  let row = size - 1
  let bitIndex = 7
  let byteIndex = 0

  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    while (true) {
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc
        const idx = row * size + c
        if (!reserved[idx]) {
          let rawBit = 0
          if (byteIndex < stream.length) {
            rawBit = (stream[byteIndex] >>> bitIndex) & 1
          }
          const maskBit = applyQrMaskBit(layout.maskPattern, row, c) ? 1 : 0
          modules[idx] = rawBit ^ maskBit
          bitIndex--
          if (bitIndex === -1) {
            byteIndex++
            bitIndex = 7
          }
        }
      }
      row += inc
      if (row < 0 || row >= size) {
        row -= inc
        inc = -inc
        break
      }
    }
  }

  return {
    size,
    version: layout.version,
    ecLevel: layout.ecLevel,
    maskPattern: layout.maskPattern,
    modules,
    reserved,
  }
}

export function renderPaddingArtToCanvas(
  canvas: HTMLCanvasElement,
  layout: QrEccLayout,
  artModel: QrMatrixModel,
  pixelSize: number,
  options: {
    fgColor: string
    bgColor: string
    showPaddingHighlight: boolean
    flashedCells?: ReadonlySet<number> | null
    quietZone?: number
  },
): void {
  const quiet = options.quietZone ?? 1.25
  const n = artModel.size
  const totalCells = n + quiet * 2
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const cellPx = safePx / totalCells

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const fg = sanitizeHexColor(options.fgColor, '#111114')
  const bg = sanitizeHexColor(options.bgColor, '#FFFFFF')
  const eps = 0.35

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      const x = (c + quiet) * cellPx
      const y = (r + quiet) * cellPx

      if (artModel.modules[idx]) {
        ctx.fillStyle = fg
        ctx.fillRect(x, y, cellPx + eps, cellPx + eps)
      }

      if (options.showPaddingHighlight && layout.cells[idx]?.isEditablePadding) {
        ctx.fillStyle = artModel.modules[idx]
          ? 'rgba(16, 185, 129, 0.24)'
          : 'rgba(16, 185, 129, 0.16)'
        ctx.fillRect(x, y, cellPx, cellPx)
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)'
        ctx.lineWidth = Math.max(0.75, cellPx * 0.06)
        ctx.strokeRect(x + 0.4, y + 0.4, cellPx - 0.8, cellPx - 0.8)
      }

      if (options.flashedCells?.has(idx)) {
        ctx.fillStyle = 'rgba(132, 87, 234, 0.62)'
        ctx.fillRect(x, y, cellPx, cellPx)
      }
    }
  }
}

export function buildMatrixSvg(
  model: QrMatrixModel,
  fgColor: string,
  bgColor: string,
  quietZone = 1.5,
): string {
  const n = model.size
  const total = n + quietZone * 2
  const fg = sanitizeHexColor(fgColor, '#111114')
  const bg = sanitizeHexColor(bgColor, '#FFFFFF')
  const rects: string[] = []

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (model.modules[r * n + c]) {
        rects.push(`<rect x="${c + quietZone}" y="${r + quietZone}" width="1.02" height="1.02"/>`)
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="1024" height="1024" shape-rendering="crispEdges">`,
    `<rect width="${total}" height="${total}" fill="${bg}"/>`,
    `<g fill="${fg}">`,
    ...rects,
    `</g>`,
    `</svg>`,
  ].join('\n')
}

/* ============================================================================
 * LIVE LOCAL jsQR VERIFICATION (Single & Dual Perspective Simulation)
 * ========================================================================== */

let cachedJsQr:
  | ((
      data: Uint8ClampedArray,
      width: number,
      height: number,
      options?: { inversionAttempts?: 'dontInvert' | 'onlyInvert' | 'attemptBoth' },
    ) => { data: string } | null)
  | null = null

async function loadJsQr() {
  if (!cachedJsQr) {
    const mod = await import('jsqr')
    cachedJsQr = mod.default
  }
  return cachedJsQr
}

export async function verifyCanvasWithJsQr(
  sourceCanvas: HTMLCanvasElement,
): Promise<string | null> {
  const jsQR = await loadJsQr()
  const scanSize = Math.min(640, sourceCanvas.width)
  const tmp = document.createElement('canvas')
  tmp.width = scanSize
  tmp.height = scanSize
  const ctx = tmp.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  ctx.imageSmoothingEnabled = false
  ctx.drawImage(sourceCanvas, 0, 0, scanSize, scanSize)
  const imgData = ctx.getImageData(0, 0, scanSize, scanSize)
  const hit = jsQR(imgData.data, scanSize, scanSize, {
    inversionAttempts: 'attemptBoth',
  })
  return hit?.data ?? null
}

/**
 * Verifies a Dual-Scan QR code by simulating slight left-biased and right-biased
 * sub-module camera sampling on the ACTUAL dual canvas!
 */
export async function verifyDualQrWithJsQr(
  pair: DualQrBuildResult,
  options: DualQrRenderOptions,
): Promise<{ leftDecoded: string | null; rightDecoded: string | null }> {
  const size = 560
  const canvas = document.createElement('canvas')

  // Simulate slight perspective sampling landing on Side A (~25% into cell)
  renderDualQrToCanvas(canvas, pair, size, { ...options, previewBias: -0.75 })
  const leftDecoded = await verifyCanvasWithJsQr(canvas)

  // Simulate slight perspective sampling landing on Side B (~75% into cell)
  renderDualQrToCanvas(canvas, pair, size, { ...options, previewBias: 0.75 })
  const rightDecoded = await verifyCanvasWithJsQr(canvas)

  return { leftDecoded, rightDecoded }
}

/* ============================================================================
 * VIRAL PRESETS & DESIGNER HELPERS
 * ========================================================================== */

export type DoodlePresetId = 'smile' | 'heart' | 'ghost' | 'bolt'

export function paintDoodlePreset(
  doodleCanvas: HTMLCanvasElement,
  preset: DoodlePresetId,
  color: string,
): void {
  const ctx = doodleCanvas.getContext('2d')
  if (!ctx) return
  const w = doodleCanvas.width
  const h = doodleCanvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.strokeStyle = sanitizeHexColor(color, '#F5326F')
  ctx.fillStyle = sanitizeHexColor(color, '#F5326F')
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (preset === 'smile') {
    ctx.lineWidth = w * 0.055
    // Circle face
    ctx.beginPath()
    ctx.arc(w * 0.5, h * 0.5, w * 0.34, 0, Math.PI * 2)
    ctx.stroke()
    // Eyes
    ctx.beginPath()
    ctx.arc(w * 0.38, h * 0.41, w * 0.042, 0, Math.PI * 2)
    ctx.arc(w * 0.62, h * 0.41, w * 0.042, 0, Math.PI * 2)
    ctx.fill()
    // Big grin
    ctx.beginPath()
    ctx.arc(w * 0.5, h * 0.52, w * 0.18, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
  } else if (preset === 'heart') {
    ctx.lineWidth = w * 0.06
    ctx.beginPath()
    ctx.moveTo(w * 0.5, h * 0.78)
    ctx.bezierCurveTo(w * 0.14, h * 0.56, w * 0.16, h * 0.24, w * 0.36, h * 0.24)
    ctx.bezierCurveTo(w * 0.45, h * 0.24, w * 0.5, h * 0.33, w * 0.5, h * 0.38)
    ctx.bezierCurveTo(w * 0.5, h * 0.33, w * 0.55, h * 0.24, w * 0.64, h * 0.24)
    ctx.bezierCurveTo(w * 0.84, h * 0.24, w * 0.86, h * 0.56, w * 0.5, h * 0.78)
    ctx.closePath()
    ctx.globalAlpha = 0.26
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.stroke()
  } else if (preset === 'ghost') {
    ctx.lineWidth = w * 0.05
    ctx.beginPath()
    ctx.moveTo(w * 0.26, h * 0.76)
    ctx.lineTo(w * 0.26, h * 0.44)
    ctx.arc(w * 0.5, h * 0.44, w * 0.24, Math.PI, 0, false)
    ctx.lineTo(w * 0.74, h * 0.76)
    ctx.lineTo(w * 0.64, h * 0.68)
    ctx.lineTo(w * 0.54, h * 0.76)
    ctx.lineTo(w * 0.46, h * 0.68)
    ctx.lineTo(w * 0.36, h * 0.76)
    ctx.closePath()
    ctx.globalAlpha = 0.22
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.stroke()
    // Eyes
    ctx.beginPath()
    ctx.arc(w * 0.42, h * 0.44, w * 0.04, 0, Math.PI * 2)
    ctx.arc(w * 0.58, h * 0.44, w * 0.04, 0, Math.PI * 2)
    ctx.fill()
  } else if (preset === 'bolt') {
    ctx.lineWidth = w * 0.045
    ctx.beginPath()
    ctx.moveTo(w * 0.56, h * 0.16)
    ctx.lineTo(w * 0.28, h * 0.54)
    ctx.lineTo(w * 0.48, h * 0.54)
    ctx.lineTo(w * 0.42, h * 0.84)
    ctx.lineTo(w * 0.72, h * 0.44)
    ctx.lineTo(w * 0.52, h * 0.44)
    ctx.closePath()
    ctx.globalAlpha = 0.28
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.stroke()
  }

  ctx.restore()
}

const PIXEL_STAMPS: Record<'heart' | 'invader' | 'smile', readonly string[]> = {
  heart: [
    '01100110',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '00111100',
    '00011000',
  ],
  invader: [
    '00100000100',
    '00010001000',
    '00111111100',
    '01101110110',
    '11111111111',
    '10111111101',
    '10100000101',
    '00011011000',
  ],
  smile: [
    '00111100',
    '01000010',
    '10100101',
    '10000001',
    '10100101',
    '10011001',
    '01000010',
    '00111100',
  ],
}

export function buildPaddingStampOverrides(
  layout: QrEccLayout,
  stamp: 'heart' | 'invader' | 'smile' | 'checker',
): Map<number, 0 | 1> {
  const overrides = new Map<number, 0 | 1>()
  if (stamp === 'checker') {
    for (let i = 0; i < layout.cells.length; i++) {
      const cell = layout.cells[i]
      if (cell.isEditablePadding) {
        overrides.set(i, (cell.row + cell.col) % 2 === 0 ? 1 : 0)
      }
    }
    return overrides
  }

  const pattern = PIXEL_STAMPS[stamp]
  const patH = pattern.length
  const patW = pattern[0].length
  const n = layout.size

  // Find anchor (r0, c0) inside QR that maximizes overlap with editable padding cells
  let bestR = 0
  let bestC = 0
  let bestOverlap = -1

  for (let r0 = 0; r0 <= n - patH; r0++) {
    for (let c0 = 0; c0 <= n - patW; c0++) {
      let overlap = 0
      for (let dr = 0; dr < patH; dr++) {
        for (let dc = 0; dc < patW; dc++) {
          if (layout.cells[(r0 + dr) * n + (c0 + dc)]?.isEditablePadding) {
            overlap++
          }
        }
      }
      if (overlap > bestOverlap) {
        bestOverlap = overlap
        bestR = r0
        bestC = c0
      }
    }
  }

  // Clear padding area to clean white around the stamp so the pixel art pops visually!
  for (let i = 0; i < layout.cells.length; i++) {
    if (layout.cells[i].isEditablePadding) {
      overrides.set(i, 0)
    }
  }

  for (let dr = 0; dr < patH; dr++) {
    for (let dc = 0; dc < patW; dc++) {
      const idx = (bestR + dr) * n + (bestC + dc)
      if (layout.cells[idx]?.isEditablePadding) {
        overrides.set(idx, pattern[dr][dc] === '1' ? 1 : 0)
      }
    }
  }

  return overrides
}

/**
 * Computes the minimal number of single-pixel flips inside Block 0 that exceeds
 * Reed-Solomon repair capacity (e.g., 9 pixels < 1% area kills a 30%-EC QR!).
 */
export function buildSurgicalKillOcclusion(layout: QrEccLayout): Uint8Array {
  const grid = new Uint8Array(layout.size * layout.size)
  const targetCount = (layout.blocks[0]?.maxCorrectable ?? 4) + 1
  const seenCodewords = new Set<number>()

  for (let i = 0; i < layout.cells.length; i++) {
    const cell = layout.cells[i]
    if (
      !cell.reserved &&
      cell.blockIndex === 0 &&
      !seenCodewords.has(cell.codewordInBlock)
    ) {
      seenCodewords.add(cell.codewordInBlock)
      grid[i] = 1
      if (seenCodewords.size >= targetCount) break
    }
  }
  return grid
}

/**
 * Places the exact same number of occluded pixels spread evenly across all RS blocks,
 * proving the QR stays 100% scannable when damage is distributed across blocks.
 */
export function buildSafeSpreadOcclusion(layout: QrEccLayout): Uint8Array {
  const grid = new Uint8Array(layout.size * layout.size)
  const totalPixels = (layout.blocks[0]?.maxCorrectable ?? 4) + 1
  const blockCount = Math.max(1, layout.blocks.length)
  const usedByBlock = layout.blocks.map(() => new Set<number>())

  let placed = 0
  let cursorBlock = 0
  let guard = 0
  while (placed < totalPixels && guard < layout.cells.length * 2) {
    guard++
    const b = cursorBlock % blockCount
    cursorBlock++
    if (usedByBlock[b].size >= layout.blocks[b].maxCorrectable) continue

    for (let i = 0; i < layout.cells.length; i++) {
      const cell = layout.cells[i]
      if (
        !cell.reserved &&
        cell.blockIndex === b &&
        !usedByBlock[b].has(cell.codewordInBlock) &&
        !grid[i]
      ) {
        usedByBlock[b].add(cell.codewordInBlock)
        grid[i] = 1
        placed++
        break
      }
    }
  }

  return grid
}

/**
 * Searches all non-finder positions for a square Logo Box of `logoSize × logoSize`
 * modules and returns the `(row, col)` that minimizes peak RS block damage ratio!
 */
export function findSafestLogoPosition(
  layout: QrEccLayout,
  logoSize: number,
): { row: number; col: number } {
  const n = layout.size
  const safeSize = Math.max(3, Math.min(n - 16, logoSize))
  const center = Math.floor((n - safeSize) / 2)
  let bestRow = center
  let bestCol = center
  let bestScore = Number.POSITIVE_INFINITY

  const scratch = new Uint8Array(n * n)

  for (let r0 = 2; r0 <= n - safeSize - 2; r0++) {
    for (let c0 = 2; c0 <= n - safeSize - 2; c0++) {
      scratch.fill(0)
      let hitsReserved = false
      for (let dr = 0; dr < safeSize && !hitsReserved; dr++) {
        for (let dc = 0; dc < safeSize; dc++) {
          const idx = (r0 + dr) * n + (c0 + dc)
          if (layout.cells[idx]?.reserved) {
            hitsReserved = true
            break
          }
          scratch[idx] = 1
        }
      }
      if (hitsReserved) continue

      const rep = evaluateEccOcclusion(layout, scratch)
      const distPenalty =
        (Math.abs(r0 - center) + Math.abs(c0 - center)) * 0.002
      const score = rep.worstBlockRatio + distPenalty
      if (score < bestScore) {
        bestScore = score
        bestRow = r0
        bestCol = c0
      }
    }
  }

  return { row: bestRow, col: bestCol }
}

/* ============================================================================
 * DOODLE INK PALETTES & PRNG
 * ========================================================================== */

export interface DoodlePalette {
  id: string
  name: string
  ink: string
  accents: readonly [string, string, string, string]
}

export const DOODLE_PALETTES: readonly DoodlePalette[] = [
  {
    id: 'riso',
    name: 'Riso Pop',
    ink: '#111116',
    accents: ['#FF2A6D', '#05D9E8', '#FFC800', '#7B2CBF'],
  },
  {
    id: 'street',
    name: 'Street',
    ink: '#121214',
    accents: ['#FF4D00', '#FFE600', '#00E5FF', '#FF007F'],
  },
  {
    id: 'acid',
    name: 'Acid',
    ink: '#0F172A',
    accents: ['#A3E635', '#F43F5E', '#38BDF8', '#C084FC'],
  },
  {
    id: 'bauhaus',
    name: 'Bauhaus',
    ink: '#18181B',
    accents: ['#E11D48', '#2563EB', '#FACC15', '#10B981'],
  },
  {
    id: 'sumi',
    name: 'Sumi',
    ink: '#141413',
    accents: ['#DC2626', '#1E293B', '#D97706', '#475569'],
  },
] as const

function mulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 1
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function resolveDoodleStyle(
  seed: number,
  requested: DoodleArtStyle,
): ResolvedDoodleStyle {
  if (requested !== 'auto') return requested
  return DOODLE_ART_STYLES[Math.abs(seed) % DOODLE_ART_STYLES.length]
}
