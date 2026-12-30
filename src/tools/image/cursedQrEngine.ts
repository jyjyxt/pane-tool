import QRCode from 'qrcode'
import {
  LARGE_INK_DOODLES,
  type LargeInkDoodle,
  MICRO_SILHOUETTE_DOODLES,
} from './cursedDoodleLibrary'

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
  const safeLeft = leftPayload.trim() || 'https://panetool.com'
  const safeRight = rightPayload.trim() || 'https://panetool.com/tools/qr-code'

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
 * MODE 2: MONOCHROME HAND-DRAWN DOODLE + HANDWRITTEN WORDS QR (ZERO DOTS!)
 * ========================================================================== */

// ISO/IEC 18004 alignment pattern center coordinates (versions 1..20)
const ALIGNMENT_COORDS: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
]

function getAlignmentCenters(version: number, size: number): Array<[number, number]> {
  const coords = ALIGNMENT_COORDS[version]
  if (!coords || coords.length === 0) return []
  const centers: Array<[number, number]> = []
  for (const r of coords) {
    for (const c of coords) {
      if (r <= 8 && c <= 8) continue
      if (r <= 8 && c >= size - 9) continue
      if (r >= size - 9 && c <= 8) continue
      centers.push([r, c])
    }
  }
  return centers
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  ctx.lineTo(x + rr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr)
  ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}

function drawCleanRoundedFinder(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cellPx: number,
  fg: string,
  bg: string,
) {
  // Clean paper quiet border around 7x7 finder
  ctx.fillStyle = bg
  ctx.fillRect(ox - cellPx * 0.85, oy - cellPx * 0.85, cellPx * 8.7, cellPx * 8.7)

  // Outer 7x7 rounded dark square
  ctx.fillStyle = fg
  drawRoundedRect(ctx, ox, oy, cellPx * 7, cellPx * 7, cellPx * 0.78)
  ctx.fill()

  // Inner 5x5 rounded white cutout
  ctx.fillStyle = bg
  drawRoundedRect(
    ctx,
    ox + cellPx,
    oy + cellPx,
    cellPx * 5,
    cellPx * 5,
    cellPx * 0.5,
  )
  ctx.fill()

  // Center 3x3 rounded dark core
  ctx.fillStyle = fg
  drawRoundedRect(
    ctx,
    ox + cellPx * 2,
    oy + cellPx * 2,
    cellPx * 3,
    cellPx * 3,
    cellPx * 0.44,
  )
  ctx.fill()
}

function drawCleanRoundedAlignment(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  cellPx: number,
  fg: string,
  bg: string,
) {
  const ox = centerX - cellPx * 2.5
  const oy = centerY - cellPx * 2.5
  // Outer 5x5 rounded dark ring
  ctx.fillStyle = fg
  drawRoundedRect(ctx, ox, oy, cellPx * 5, cellPx * 5, cellPx * 0.56)
  ctx.fill()

  // Inner 3x3 rounded white ring
  ctx.fillStyle = bg
  drawRoundedRect(
    ctx,
    ox + cellPx,
    oy + cellPx,
    cellPx * 3,
    cellPx * 3,
    cellPx * 0.34,
  )
  ctx.fill()

  // Center 1x1 rounded dark pip
  ctx.fillStyle = fg
  drawRoundedRect(
    ctx,
    ox + cellPx * 2,
    oy + cellPx * 2,
    cellPx,
    cellPx,
    cellPx * 0.26,
  )
  ctx.fill()
}

export interface DoodleRenderOptions {
  fgColor: string
  bgColor: string
  /** Deterministic seed driving random monochrome doodle composition & hand-lettering */
  seed: number
  /** Optional hand-drawn overlay canvas (in normalized 1024x1024 space) */
  doodleCanvas: HTMLCanvasElement | null
  /** Optional user words written by hand inside the QR; empty = 100% pure doodles */
  overlayText: string
  /** When true (default), enforces RS-block error budget so QR always scans cleanly */
  protectCenters: boolean
  quietZone?: number
}

const DOODLE_MASK_RES = 24
const doodleMaskCache = new Map<string, Uint8Array>()

function getLargeDoodleMask(doodle: LargeInkDoodle): Uint8Array {
  const cached = doodleMaskCache.get(doodle.id)
  if (cached) return cached

  const mask = new Uint8Array(DOODLE_MASK_RES * DOODLE_MASK_RES)
  if (typeof document === 'undefined') {
    mask.fill(1)
    return mask
  }
  const off = document.createElement('canvas')
  off.width = DOODLE_MASK_RES
  off.height = DOODLE_MASK_RES
  const octx = off.getContext('2d', { willReadFrequently: true })
  if (!octx) return mask

  octx.fillStyle = '#FFFFFF'
  octx.fillRect(0, 0, DOODLE_MASK_RES, DOODLE_MASK_RES)
  octx.save()
  octx.translate(DOODLE_MASK_RES / 2, DOODLE_MASK_RES / 2)
  octx.scale(DOODLE_MASK_RES * 0.48, DOODLE_MASK_RES * 0.48)
  doodle.draw(octx, '#000000', '#FFFFFF')
  octx.restore()

  const data = octx.getImageData(0, 0, DOODLE_MASK_RES, DOODLE_MASK_RES).data
  for (let i = 0; i < DOODLE_MASK_RES * DOODLE_MASK_RES; i++) {
    mask[i] = data[i * 4] < 145 ? 1 : 0
  }
  doodleMaskCache.set(doodle.id, mask)
  return mask
}

/**
 * Splits optional user text into 1..4 short hand-lettered tokens (matching the
 * organic multi-band layout: e.g. "hi 2027, bye 2026" -> ["hi", "2027", "bye", "2026"]).
 * Returns [] when input is empty so 100% of the QR fills with random doodles.
 */
function splitHandwrittenTokens(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed) return []

  // Split by newlines, commas, slashes, or whitespace
  const pieces = trimmed
    .split(/[\n,，、/|]+/)
    .flatMap((seg) => seg.trim().split(/\s+/))
    .map((s) => s.trim())
    .filter(Boolean)

  if (pieces.length === 0) return []

  // If a single long CJK/no-space token (>= 6 graphemes), split into 2..3 balanced chunks
  if (pieces.length === 1) {
    const chars = Array.from(pieces[0])
    if (chars.length >= 6) {
      const chunkCount = chars.length >= 10 ? 3 : 2
      const chunkSize = Math.ceil(chars.length / chunkCount)
      const out: string[] = []
      for (let i = 0; i < chars.length; i += chunkSize) {
        out.push(chars.slice(i, i + chunkSize).join(''))
      }
      return out.slice(0, 4)
    }
    return [pieces[0]]
  }

  // Merge excess tokens down to at most 4 readable bands
  const tokens = [...pieces]
  while (tokens.length > 4) {
    let bestIdx = 0
    let bestLen = Number.POSITIVE_INFINITY
    for (let i = 0; i < tokens.length - 1; i++) {
      const combined = tokens[i].length + tokens[i + 1].length
      if (combined < bestLen) {
        bestLen = combined
        bestIdx = i
      }
    }
    tokens.splice(bestIdx, 2, `${tokens[bestIdx]} ${tokens[bestIdx + 1]}`)
  }
  return tokens
}

interface WordSlot {
  r0: number
  r1: number
  c0: number
  c1: number
}

function hexToLuma(hex: string): number {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean
  const r = Number.parseInt(full.slice(0, 2), 16) || 0
  const g = Number.parseInt(full.slice(2, 4), 16) || 0
  const b = Number.parseInt(full.slice(4, 6), 16) || 0
  return r * 0.299 + g * 0.587 + b * 0.114
}

function buildWordSlots(tokenCount: number, n: number, rng: () => number): WordSlot[] {
  const topGap: WordSlot = { r0: 0.6, r1: 5.4, c0: 9.0, c1: n - 8.4 }
  const upperMid: WordSlot = {
    r0: Math.max(9.2, n * 0.31),
    r1: Math.min(n - 9.4, n * 0.5),
    c0: 4.0,
    c1: n - 4.0,
  }
  const lowerMid: WordSlot = {
    r0: Math.max(13.2, n * 0.52),
    r1: Math.min(n - 6.6, n * 0.71),
    c0: 4.0,
    c1: n - 4.0,
  }
  // Keep bottom slot clear of bottom-left finder + format col 8 and bottom-right alignment
  const bottomGap: WordSlot = {
    r0: n - 5.4,
    r1: n - 0.6,
    c0: 9.0,
    c1: n - 8.6,
  }

  if (tokenCount >= 4) {
    return [topGap, upperMid, lowerMid, bottomGap]
  }
  if (tokenCount === 3) {
    return rng() > 0.5
      ? [topGap, upperMid, lowerMid]
      : [upperMid, lowerMid, bottomGap]
  }
  if (tokenCount === 2) {
    return [
      { ...upperMid, c0: 5.0, c1: n - 5.0 },
      { ...lowerMid, c0: 5.0, c1: n - 5.0 },
    ]
  }
  return [
    {
      r0: n * 0.38,
      r1: n * 0.62,
      c0: 4.5,
      c1: n - 4.5,
    },
  ]
}

function drawHandwrittenWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  centerX: number,
  centerY: number,
  fontPx: number,
  fg: string,
  rng: () => number,
): { widthPx: number; heightPx: number } {
  const fontFamily =
    '"Shantell Sans", "Fredoka", "Comic Neue", "Chalkboard SE", "Hiragino Maru Gothic ProN", "PingFang SC", "Noto Sans SC", cursive, sans-serif'
  const chars = Array.from(word)

  ctx.save()
  ctx.font = `700 ${Math.round(fontPx)}px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  const advances = chars.map((ch) => {
    const w = ctx.measureText(ch).width
    return Math.max(fontPx * 0.34, w * 1.04)
  })
  const totalW = advances.reduce((a, b) => a + b, 0)
  let cursorX = centerX - totalW / 2

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const adv = advances[i]
    const cx = cursorX + adv / 2
    cursorX += adv
    if (!ch.trim()) continue

    const angle = (rng() - 0.5) * 0.14
    const dy = (rng() - 0.5) * fontPx * 0.08
    const sx = 0.94 + rng() * 0.12
    const sy = 0.95 + rng() * 0.12

    ctx.save()
    ctx.translate(cx, centerY + dy)
    ctx.rotate(angle)
    ctx.scale(sx, sy)
    ctx.font = `700 ${Math.round(fontPx)}px ${fontFamily}`
    // Bold rounded hand-drawn marker stroke + fill (pure monochrome ink, zero messy halo)
    ctx.strokeStyle = fg
    ctx.lineWidth = Math.max(2.5, fontPx * 0.065)
    ctx.strokeText(ch, 0, 0)
    ctx.fillStyle = fg
    ctx.fillText(ch, 0, 0)
    ctx.restore()
  }
  ctx.restore()

  return { widthPx: totalW, heightPx: fontPx * 0.94 }
}

function drawMicroSilhouetteAt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sizePx: number,
  fg: string,
  bg: string,
  rng: () => number,
) {
  const micro =
    MICRO_SILHOUETTE_DOODLES[
      Math.floor(rng() * MICRO_SILHOUETTE_DOODLES.length)
    ]
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate((rng() - 0.5) * 0.44)
  ctx.scale(sizePx, sizePx)
  micro.draw(ctx, fg, bg)
  ctx.restore()
}

function drawWhiteSparkleCutout(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusPx: number,
  bg: string,
) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.moveTo(0, -radiusPx)
  ctx.quadraticCurveTo(radiusPx * 0.38, -radiusPx * 0.38, radiusPx, 0)
  ctx.quadraticCurveTo(radiusPx * 0.38, radiusPx * 0.38, 0, radiusPx)
  ctx.quadraticCurveTo(-radiusPx * 0.38, radiusPx * 0.38, -radiusPx, 0)
  ctx.quadraticCurveTo(-radiusPx * 0.38, -radiusPx * 0.38, 0, -radiusPx)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function renderDoodleQrToCanvas(
  canvas: HTMLCanvasElement,
  layout: QrEccLayout,
  pixelSize: number,
  options: DoodleRenderOptions,
): void {
  const model = layout.model
  const quiet = options.quietZone ?? 1.25
  const n = model.size
  const totalCells = n + quiet * 2
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const cellPx = safePx / totalCells

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return

  const fg = sanitizeHexColor(options.fgColor, '#141518')
  const bg = sanitizeHexColor(options.bgColor, '#FFFFFF')
  const rng = mulberry32(options.seed)

  const qrStart = quiet * cellPx
  const qrSpan = n * cellPx

  // 1. Clean crisp paper background
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  // 2. Build structural masks (Finders, Alignment patterns, Format Info vs Timing Pattern)
  //    occupied values: 0 = open, 1 = finder/alignment, 2 = handwritten word, 3 = large/medium doodle
  const occupied = new Uint8Array(n * n)
  const isStructuralEye = new Uint8Array(n * n)
  const isFormatCell = new Uint8Array(n * n)

  const alignCenters = getAlignmentCenters(model.version, n)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      if (isFinderCell(n, r, c)) {
        occupied[idx] = 1
        isStructuralEye[idx] = 1
      } else if (model.reserved[idx] === 1) {
        // Timing pattern (row 6 / col 6) can host Hero/Medium doodles cleanly (just like cho.sh!);
        // only Format/Version info cells need strict protection for scanner lock.
        const isTiming =
          (r === 6 && c >= 8 && c <= n - 9) ||
          (c === 6 && r >= 8 && r <= n - 9)
        if (!isTiming) {
          isFormatCell[idx] = 1
        }
      }
    }
  }
  for (const [ar, ac] of alignCenters) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const rr = ar + dr
        const cc = ac + dc
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) {
          occupied[rr * n + cc] = 1
          isStructuralEye[rr * n + cc] = 1
          isFormatCell[rr * n + cc] = 0
        }
      }
    }
  }

  // 3. Optional Handwritten Words (ONLY when user entered text; empty = 100% pure doodles!)
  const tokens = splitHandwrittenTokens(options.overlayText)
  if (tokens.length > 0) {
    const slots = buildWordSlots(tokens.length, n, rng)
    for (let i = 0; i < tokens.length && i < slots.length; i++) {
      const token = tokens[i]
      const slot = slots[i]
      const slotWCells = Math.max(4, slot.c1 - slot.c0)
      const slotHCells = Math.max(3, slot.r1 - slot.r0)
      const charCount = Math.max(1, Array.from(token).length)

      // Match bold hand-lettered scale (~3.5..4.6 modules tall, never overflowing slot width)
      const maxFontByH = slotHCells * cellPx * 0.94
      const maxFontByW = (slotWCells * cellPx * 0.96) / Math.max(1.8, charCount * 0.66)
      const fontPx = Math.max(cellPx * 2.3, Math.min(maxFontByH, maxFontByW, cellPx * 4.7))

      const jitterCol = (rng() - 0.5) * Math.min(1.8, Math.max(0, slotWCells - charCount * 2.2) * 0.35)
      const jitterRow = (rng() - 0.5) * 0.45
      const centerCol = (slot.c0 + slot.c1) / 2 + jitterCol
      const centerRow = (slot.r0 + slot.r1) / 2 + jitterRow

      const measured = drawHandwrittenWord(
        ctx,
        token,
        (centerCol + quiet) * cellPx,
        (centerRow + quiet) * cellPx,
        fontPx,
        fg,
        rng,
      )

      // Mark the word's bounding region occupied with breathing room so doodles frame it cleanly
      const halfWCells = measured.widthPx / cellPx / 2 + 0.55
      const halfHCells = measured.heightPx / cellPx / 2 + 0.42
      const wr0 = Math.max(0, Math.floor(centerRow - halfHCells))
      const wr1 = Math.min(n - 1, Math.ceil(centerRow + halfHCells))
      const wc0 = Math.max(0, Math.floor(centerCol - halfWCells))
      const wc1 = Math.min(n - 1, Math.ceil(centerCol + halfWCells))
      for (let r = wr0; r <= wr1; r++) {
        for (let c = wc0; c <= wc1; c++) {
          const idx = r * n + c
          if (occupied[idx] === 0) occupied[idx] = 2
        }
      }
    }
  }

  // 4. Dramatic Two-Tier Unique Monochrome Doodle Packing (GIANT Hero 6x6/5x5 + Clean Medium 4x4)
  //    Strict no-duplicate rule + generous sizing so big expressive illustrations dominate the code
  //    (just like cho.sh!) and ZERO cramped mini-doodles or duplicate icons appear.
  const usedDoodleIds = new Set<string>()
  const doodleList = [...LARGE_INK_DOODLES]

  const packSpans: ReadonlyArray<{ span: number; maxCount: number; drawScale: number }> = [
    { span: Math.min(7, Math.max(6, Math.round(n * 0.22))), maxCount: tokens.length >= 3 ? 2 : 3, drawScale: 0.48 },
    { span: 5, maxCount: tokens.length >= 3 ? 3 : 5, drawScale: 0.47 },
    { span: 4, maxCount: tokens.length >= 3 ? 7 : 11, drawScale: 0.45 },
  ]

  for (const { span, maxCount, drawScale } of packSpans) {
    // Build all candidate top-left positions and Fisher-Yates shuffle deterministically
    const positions: Array<[number, number]> = []
    for (let r = 0; r <= n - span; r++) {
      for (let c = 0; c <= n - span; c++) {
        positions.push([r, c])
      }
    }
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = positions[i]
      positions[i] = positions[j]
      positions[j] = tmp
    }

    let placedInTier = 0
    for (const [r0, c0] of positions) {
      if (placedInTier >= maxCount) break

      // Ensure pocket is completely free of finders, alignment eyes, words, and other doodles
      let free = true
      for (let r = r0; r < r0 + span && free; r++) {
        for (let c = c0; c < c0 + span; c++) {
          if (occupied[r * n + c] !== 0) {
            free = false
            break
          }
        }
      }
      if (!free) continue

      // Evaluate ALL unused doodles (normal & h-flipped) to pick the best QR-bit match!
      let bestDoodle: LargeInkDoodle | null = null
      let bestFlipX = false
      let bestScore = -1e9

      for (const cand of doodleList) {
        if (usedDoodleIds.has(cand.id)) continue
        const mask = getLargeDoodleMask(cand)
        for (const flipX of [false, true]) {
          let score = rng() * 1.2
          let formatConflicts = 0

          for (let r = r0; r < r0 + span; r++) {
            const ny = (r - r0 + 0.5) / span
            const my = Math.min(DOODLE_MASK_RES - 1, Math.floor(ny * DOODLE_MASK_RES))
            for (let c = c0; c < c0 + span; c++) {
              const nx = (c - c0 + 0.5) / span
              const mxRaw = Math.min(DOODLE_MASK_RES - 1, Math.floor(nx * DOODLE_MASK_RES))
              const mx = flipX ? DOODLE_MASK_RES - 1 - mxRaw : mxRaw
              const idx = r * n + c
              const inkBit = mask[my * DOODLE_MASK_RES + mx]
              const qrBit = model.modules[idx]

              if (isFormatCell[idx] === 1 && inkBit !== qrBit) {
                formatConflicts++
                if (formatConflicts > 1) break
              }

              if (qrBit === 1 && inkBit === 1) score += 2.6
              else if (qrBit === 0 && inkBit === 0) score += 1.7
              else if (qrBit === 1 && inkBit === 0) score -= 0.7
              else score -= 3.0
            }
            if (formatConflicts > 1) break
          }

          if (formatConflicts <= 1 && score > bestScore) {
            bestScore = score
            bestDoodle = cand
            bestFlipX = flipX
          }
        }
      }

      if (!bestDoodle) continue

      // Draw winning bold hand-drawn monochrome doodle!
      const drawCx = (c0 + span / 2 + quiet) * cellPx
      const drawCy = (r0 + span / 2 + quiet) * cellPx
      const scaleX = (span * cellPx * drawScale) * (bestFlipX ? -1 : 1)
      const scaleY = span * cellPx * drawScale

      ctx.save()
      ctx.translate(drawCx, drawCy)
      ctx.rotate((rng() - 0.5) * 0.1)
      ctx.scale(scaleX, scaleY)
      bestDoodle.draw(ctx, fg, bg)
      ctx.restore()

      usedDoodleIds.add(bestDoodle.id)
      placedInTier++
      for (let r = r0; r < r0 + span; r++) {
        for (let c = c0; c < c0 + span; c++) {
          occupied[r * n + c] = 3
        }
      }
    }
  }

  // 5. Optional user freehand strokes on top
  if (options.doodleCanvas) {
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

  // 6. ZERO-DOT 1x1 MICRO-SILHOUETTE FILL + EXACT RS-BLOCK SCAN GUARANTEE!
  const imgData = ctx.getImageData(0, 0, safePx, safePx).data
  const sampleLuminance = (cx: number, cy: number): number => {
    const ix = Math.max(1, Math.min(safePx - 2, Math.round(cx)))
    const iy = Math.max(1, Math.min(safePx - 2, Math.round(cy)))
    let sum = 0
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const p = ((iy + dy) * safePx + (ix + dx)) * 4
        sum += imgData[p] * 0.299 + imgData[p + 1] * 0.587 + imgData[p + 2] * 0.114
      }
    }
    return sum / 9
  }

  // Track rendered bit at every cell center (1 = matches fg ink, 0 = matches bg paper)
  const fgLuma = hexToLuma(fg)
  const bgLuma = hexToLuma(bg)
  const actualBit = new Uint8Array(n * n)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      if (isStructuralEye[idx] === 1) {
        actualBit[idx] = model.modules[idx]
        continue
      }
      const cx = (c + quiet + 0.5) * cellPx
      const cy = (r + quiet + 0.5) * cellPx
      const luma = sampleLuminance(cx, cy)
      actualBit[idx] =
        Math.abs(luma - fgLuma) < Math.abs(luma - bgLuma) ? 1 : 0
    }
  }

  // Step 6A: Fill ONLY the remaining uncovered open-crevice black cells & Format Info cells
  //          with crisp 1x1 silhouettes (ZERO plain dots!). Consumes 0% RS budget so the entire
  //          30% ECC-H budget is reserved to keep Hero/Medium doodles & words completely clean!
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c
      if (isStructuralEye[idx] === 1) continue
      const target = model.modules[idx]
      const cx = (c + quiet + 0.5) * cellPx
      const cy = (r + quiet + 0.5) * cellPx

      if (occupied[idx] === 0 || isFormatCell[idx] === 1) {
        if (target === 1 && actualBit[idx] === 0) {
          const microPx = cellPx * (0.76 + rng() * 0.14)
          drawMicroSilhouetteAt(ctx, cx, cy, microPx, fg, bg, rng)
          actualBit[idx] = 1
        } else if (
          options.protectCenters &&
          isFormatCell[idx] === 1 &&
          target === 0 &&
          actualBit[idx] === 1
        ) {
          drawWhiteSparkleCutout(ctx, cx, cy, cellPx * 0.34, bg)
          actualBit[idx] = 0
        }
      }
    }
  }

  // Step 6B: Exact ISO/IEC 18004 RS-Block Error Budget Enforcement!
  // With 0% RS spent on open crevices, up to 68% of ECC-H keeps big doodles & words pristine!
  if (options.protectCenters) {
    for (const block of layout.blocks) {
      const safeLimit = Math.max(1, Math.floor(block.maxCorrectable * 0.68))
      const cwMap = new Map<
        number,
        { cells: number[]; touchesWord: boolean }
      >()

      for (let i = 0; i < layout.cells.length; i++) {
        const meta = layout.cells[i]
        if (meta.reserved || meta.blockIndex !== block.blockIndex) continue
        if (actualBit[i] !== model.modules[i]) {
          let entry = cwMap.get(meta.codewordInBlock)
          if (!entry) {
            entry = { cells: [], touchesWord: false }
            cwMap.set(meta.codewordInBlock, entry)
          }
          entry.cells.push(i)
          if (occupied[i] === 2) entry.touchesWord = true
        }
      }

      if (cwMap.size <= safeLimit) continue

      // Prioritize fixing codewords inside doodles first (leaving handwritten words pristine!)
      // and codewords with fewest mismatched bits first (maximum RS recovery per tiny detail!)
      const candidates = Array.from(cwMap.values()).sort((a, b) => {
        if (a.touchesWord !== b.touchesWord) return a.touchesWord ? 1 : -1
        return a.cells.length - b.cells.length
      })

      let remaining = cwMap.size
      for (const cw of candidates) {
        if (remaining <= safeLimit) break
        for (const idx of cw.cells) {
          const r = Math.floor(idx / n)
          const c = idx % n
          const cx = (c + quiet + 0.5) * cellPx
          const cy = (r + quiet + 0.5) * cellPx
          if (model.modules[idx] === 1) {
            if (occupied[idx] === 0) {
              drawMicroSilhouetteAt(ctx, cx, cy, cellPx * 0.78, fg, bg, rng)
            } else {
              // Inside a large doodle or word: subtle tiny 4-point ink sparkle (never a plain dot or stray animal!)
              drawWhiteSparkleCutout(ctx, cx, cy, cellPx * 0.32, fg)
            }
            actualBit[idx] = 1
          } else {
            // Subtle white ink glint only where strictly required for RS safety
            drawWhiteSparkleCutout(ctx, cx, cy, cellPx * 0.26, bg)
            actualBit[idx] = 0
          }
        }
        remaining--
      }
    }
  }

  // 7. Crisp Rounded-Square Finder Eyes (3) & Alignment Patterns on Top!
  const finderCoords = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ] as const
  for (const [fr, fc] of finderCoords) {
    drawCleanRoundedFinder(
      ctx,
      (fc + quiet) * cellPx,
      (fr + quiet) * cellPx,
      cellPx,
      fg,
      bg,
    )
  }
  for (const [ar, ac] of alignCenters) {
    drawCleanRoundedAlignment(
      ctx,
      (ac + quiet + 0.5) * cellPx,
      (ar + quiet + 0.5) * cellPx,
      cellPx,
      fg,
      bg,
    )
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
 * DETERMINISTIC PRNG
 * ========================================================================== */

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
