/**
 * QArt GF(2) + Single-Stroke Handwriting + Contour-Morphed Noto Emoji Doodle QR Engine.
 *
 * Uses ISO/IEC 18004 EC-Level L (Versions 3..6) with exact GF(2) Gaussian elimination over
 * free padding bits across all 8 QR masks simultaneously, paired with:
 *  - Smooth Catmull-Rom single-stroke marker handwriting (Latin + Zhang-Suen thinned CJK/Unicode)
 *  - Gaussian RBF stroke & sticker contour morphing so artwork naturally hugs QR module bits
 *  - Multi-scale Noto Emoji monochrome sticker packing (Hero -> Medium -> Small -> Mini -> Micro)
 *  - Crisp pure-SVG & Canvas Path2D output
 */

import { NOTO_EMOJI_PATHS } from './notoEmojiPaths'

export interface DoodleSvgPath {
  d: string
  transform?: string
  fillRule?: 'evenodd'
  paper?: boolean
  strokeWidth?: number
}

export interface DoodleQrArt {
  size: number
  version: number
  mask: number
  risk: number
  paths: DoodleSvgPath[]
}

export interface DoodleGenerateInput {
  payload: string
  text: string
  seed: number
}

export interface DoodleGenerateResult {
  art: DoodleQrArt | null
  error: 'too-long' | 'crowded' | null
}

/* ============================================================================
 * 1. DETERMINISTIC PRNG & GEOMETRY HELPERS
 * ========================================================================== */

interface Pt {
  x: number
  y: number
}

const U32_MOD = 2 ** 32

function hashString(input: string): number {
  let h = 0x811c9dc5
  for (const ch of input) {
    h = (h * 31 + (ch.codePointAt(0) ?? 0)) % U32_MOD
  }
  return h
}

function makeRng(seed: number): () => number {
  let s = Math.trunc(Math.abs(seed)) % U32_MOD
  return () => {
    s = (1664525 * s + 0x3c6ef35f) % U32_MOD
    return s / U32_MOD
  }
}

function jitter(rng: () => number, radius: number): number {
  return (rng() - 0.5) * 2 * radius
}

function fmtNum(v: number): string {
  const r = Math.round(v * 100) / 100
  return Object.is(r, -0) ? '0' : String(r)
}

function fmtPt(p: Pt): string {
  return `${fmtNum(p.x)} ${fmtNum(p.y)}`
}

function clampPt(pts: readonly Pt[], idx: number, closed: boolean): Pt {
  if (closed) return pts[((idx % pts.length) + pts.length) % pts.length]
  return pts[Math.min(Math.max(idx, 0), pts.length - 1)]
}

function catmullSegment(pts: readonly Pt[], idx: number, closed: boolean) {
  const p0 = clampPt(pts, idx - 1, closed)
  const p1 = clampPt(pts, idx, closed)
  const p2 = clampPt(pts, idx + 1, closed)
  const p3 = clampPt(pts, idx + 2, closed)
  return {
    p1,
    p2,
    c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
    c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
  }
}

function catmullPath(pts: readonly Pt[], closed = false): string {
  if (pts.length === 0) return ''
  const segCount = closed ? pts.length : Math.max(0, pts.length - 1)
  let out = `M${fmtPt(pts[0])}`
  for (let i = 0; i < segCount; i++) {
    const { c1, c2, p2 } = catmullSegment(pts, i, closed)
    out += `C${fmtPt(c1)} ${fmtPt(c2)} ${fmtPt(p2)}`
  }
  if (closed) out += 'Z'
  return out
}

function sampleCatmull(pts: readonly Pt[], step: number): Pt[] {
  if (pts.length === 0) return []
  const out: Pt[] = [pts[0]]
  for (let i = 0; i < pts.length - 1; i++) {
    const { p1, c1, c2, p2 } = catmullSegment(pts, i, false)
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y)
    const n = Math.max(1, Math.ceil(dist / step))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const u = 1 - t
      out.push({
        x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x,
        y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y,
      })
    }
  }
  return out
}

function organicBlobPath(cx: number, cy: number, radius: number, rng: () => number): string {
  const count = 7
  const phase = jitter(rng, 0.4)
  const pts: Pt[] = []
  for (let i = 0; i < count; i++) {
    const angle = phase - Math.PI / 2 + (i / count) * Math.PI * 2
    const r = radius * (1 + jitter(rng, 0.09))
    pts.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r })
  }
  return catmullPath(pts, true)
}

function roundedSquarePath(x: number, y: number, side: number, r: number): string {
  const span = side - r * 2
  return `M${x + r} ${y}h${span}q${r} 0 ${r} ${r}v${span}q0 ${r} ${-r} ${r}h${-span}q${-r} 0 ${-r} ${-r}v${-span}q0 ${-r} ${r} ${-r}z`
}

/* ============================================================================
 * 2. ISO/IEC 18004 EC-LEVEL L QR + GF(2) LINEAR BASIS (VERSIONS 1..6)
 * ========================================================================== */

interface VersionSpec {
  blocks: number
  data: number
  parity: number
}

// EC-Level L tables (Versions 1..6; we generate Versions 3..6 for generous doodle canvas)
const VERSION_SPECS: readonly VersionSpec[] = [
  { blocks: 1, data: 19, parity: 7 },
  { blocks: 1, data: 34, parity: 10 },
  { blocks: 1, data: 55, parity: 15 },
  { blocks: 1, data: 80, parity: 20 },
  { blocks: 1, data: 108, parity: 26 },
  { blocks: 2, data: 68, parity: 18 },
]

// 15-bit format strings for EC-Level L, masks 0..7
const FORMAT_BITS_L: readonly string[] = [
  '111011111000100',
  '111001011110011',
  '111110110101010',
  '111100010011101',
  '110011000101111',
  '110001100011000',
  '110110001000001',
  '110100101110110',
]

const MASK_FNS: ReadonlyArray<(r: number, c: number) => boolean> = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

const ALPHANUM_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'

// GF(256) lookup tables (primitive poly 0x11D = 285)
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let val = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = val
    GF_EXP[i + 255] = val
    GF_LOG[val] = i
    val = (val << 1) ^ (val >= 128 ? 285 : 0)
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    const root = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], root)
    }
    poly = next
  }
  return poly.slice(1)
}

function rsParityBytes(data: Uint8Array, gen: readonly number[]): number[] {
  const rem = new Array<number>(gen.length).fill(0)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0]
    for (let j = 0; j < gen.length - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j], factor)
    }
    rem[gen.length - 1] = gfMul(gen[gen.length - 1], factor)
  }
  return rem
}

function toBits(val: number, width: number): number[] {
  const bits = new Array<number>(width)
  for (let i = 0; i < width; i++) {
    bits[i] = (val >> (width - 1 - i)) & 1
  }
  return bits
}

function encodeAlphanumSegment(str: string): number[] {
  const indices = Array.from(str, (ch) => ALPHANUM_CHARS.indexOf(ch))
  const bits: number[] = [0, 0, 1, 0, ...toBits(indices.length, 9)]
  for (let i = 0; i < indices.length; i += 2) {
    if (i + 1 < indices.length) {
      bits.push(...toBits(indices[i] * 45 + indices[i + 1], 11))
    } else {
      bits.push(...toBits(indices[i], 6))
    }
  }
  return bits
}

function encodeByteSegment(str: string): number[] {
  const bytes = new TextEncoder().encode(str)
  const bits: number[] = [0, 1, 0, 0, ...toBits(bytes.length, 8)]
  for (let i = 0; i < bytes.length; i++) {
    bits.push(...toBits(bytes[i], 8))
  }
  return bits
}

function normalizePayloadForQr(raw: string): string {
  const trimmed = raw.trim() || 'https://panetool.com'
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (!parsed.username && !parsed.password) {
        const rest = parsed.href.slice(parsed.origin.length)
        return `${parsed.origin.toUpperCase()}${rest === '/' ? '' : rest}`
      }
    } catch {
      // fall through to raw text
    }
  }
  return trimmed
}

function encodeCompactQrBits(payload: string): number[] {
  const firstNonAlpha = Array.from(payload).findIndex((ch) => !ALPHANUM_CHARS.includes(ch))
  if (firstNonAlpha === -1) return encodeAlphanumSegment(payload)
  const byteOnly = encodeByteSegment(payload)
  if (firstNonAlpha > 0) {
    const chars = Array.from(payload)
    const hybrid = [
      ...encodeAlphanumSegment(chars.slice(0, firstNonAlpha).join('')),
      ...encodeByteSegment(chars.slice(firstNonAlpha).join('')),
    ]
    if (hybrid.length < byteOnly.length) return hybrid
  }
  return byteOnly
}

function versionBitCapacity(version: number): number {
  const spec = VERSION_SPECS[version - 1]
  return spec ? spec.blocks * spec.data * 8 : 0
}

function formatStripCoords(size: number): Array<[[number, number], [number, number]]> {
  const colRows = [0, 1, 2, 3, 4, 5, 7, 8]
  for (let r = size - 7; r < size; r++) colRows.push(r)
  const rowCols: number[] = []
  for (let c = size - 1; c >= size - 8; c--) rowCols.push(c)
  rowCols.push(7, 5, 4, 3, 2, 1, 0)
  return colRows.map((r, idx) => [
    [r, 8],
    [8, rowCols[idx]],
  ])
}

function formatBitValue(mask: number, bitIdx: number): number {
  return FORMAT_BITS_L[mask]?.charAt(14 - bitIdx) === '1' ? 1 : 0
}

function isFinderOrAlignmentCell(r: number, c: number, size: number): boolean {
  const alignCenter = size - 7
  const inCorner = (r < 7 || r >= alignCenter) && (c < 7 || c >= alignCenter)
  const inAlign = Math.max(Math.abs(r - alignCenter), Math.abs(c - alignCenter)) < 3
  return (inCorner && Math.min(r, c) < 7) || (size > 21 && inAlign)
}

function buildStructuralFixedGrid(size: number): Uint8Array {
  // 0 = fixed white, 1 = fixed black, 2 = data/parity module, 3 = format info
  const grid = new Uint8Array(size * size).fill(2)
  const stampSquare = (cr: number, cc: number, radius: number, whiteRings: ReadonlySet<number>) => {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const rr = cr + dr
        const cc2 = cc + dc
        if (rr >= 0 && rr < size && cc2 >= 0 && cc2 < size) {
          const ring = Math.max(Math.abs(dr), Math.abs(dc))
          grid[rr * size + cc2] = whiteRings.has(ring) ? 0 : 1
        }
      }
    }
  }
  for (let k = 8; k < size - 8; k++) {
    grid[6 * size + k] = 1 - (k % 2)
    grid[k * size + 6] = 1 - (k % 2)
  }
  const finderWhites = new Set([2, 4])
  stampSquare(3, 3, 4, finderWhites)
  stampSquare(3, size - 4, 4, finderWhites)
  stampSquare(size - 4, 3, 4, finderWhites)
  if (size > 21) {
    stampSquare(size - 7, size - 7, 2, new Set([1]))
  }
  for (const [[r1, c1], [r2, c2]] of formatStripCoords(size)) {
    grid[r1 * size + c1] = 3
    grid[r2 * size + c2] = 3
  }
  grid[(size - 8) * size + 8] = 1
  return grid
}

function zigzagModuleOrder(fixed: Uint8Array, size: number): number[] {
  const cols: number[] = []
  for (let c = size - 1; c > 6; c -= 2) cols.push(c)
  cols.push(5, 3, 1)

  const order: number[] = []
  cols.forEach((col, colIdx) => {
    const upward = colIdx % 2 === 0
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step
      const rightIdx = r * size + col
      const leftIdx = r * size + col - 1
      if (fixed[rightIdx] === 2) order.push(rightIdx)
      if (fixed[leftIdx] === 2) order.push(leftIdx)
    }
  })
  return order
}

interface QartBoard {
  version: number
  size: number
  capacity: VersionSpec
  fixed: Uint8Array
  constants: Uint8Array
  rows: Uint32Array
  words: number
  slots: Int32Array
}

function buildQartBoard(version: number, payloadBits: readonly number[]): QartBoard {
  const spec = VERSION_SPECS[version - 1]
  const size = 17 + version * 4
  const fixed = buildStructuralFixedGrid(size)
  const { blocks, data, parity } = spec
  const totalDataBits = blocks * data * 8
  const lockedBits = Math.min(totalDataBits, payloadBits.length + 4)
  const freeBitCount = Math.max(0, totalDataBits - lockedBits)
  const words = Math.max(1, Math.ceil(freeBitCount / 32))

  const gen = rsGeneratorPoly(parity)
  const slots = new Int32Array(size * size).fill(-1)
  const rows = new Uint32Array(size * size * words)
  const constants = new Uint8Array(size * size)

  const order = zigzagModuleOrder(fixed, size)
  const totalCodewordBits = (data + parity) * blocks * 8
  for (let i = 0; i < order.length && i < totalCodewordBits; i++) {
    slots[order[i]] = Math.floor(i / 8)
  }

  const moduleAt = (blockIdx: number, bitInBlock: number): number => {
    const cwInBlock = Math.floor(bitInBlock / 8)
    const interleavedCw = cwInBlock * blocks + blockIdx
    return order[interleavedCw * 8 + (bitInBlock % 8)] ?? 0
  }

  const parityBitsOf = (dataBytes: Uint8Array): number[] => {
    const pBytes = rsParityBytes(dataBytes, gen)
    const out: number[] = []
    for (const b of pBytes) {
      for (let k = 7; k >= 0; k--) out.push((b >> k) & 1)
    }
    return out
  }

  for (let b = 0; b < blocks; b++) {
    const blockStartBit = b * data * 8
    const fixedBytes = new Uint8Array(data)

    for (let bit = 0; bit < data * 8; bit++) {
      const globalBit = blockStartBit + bit
      if (globalBit < lockedBits) {
        const val = payloadBits[globalBit] ?? 0
        constants[moduleAt(b, bit)] = val
        if (val === 1) {
          fixedBytes[Math.floor(bit / 8)] |= 1 << (7 - (bit % 8))
        }
      } else {
        // Free padding bit: record basis vector impact on self + parity bits
        const freeIdx = globalBit - lockedBits
        const wordIdx = Math.floor(freeIdx / 32)
        const bitMask = 1 << (freeIdx % 32)
        const probe = new Uint8Array(data)
        probe[Math.floor(bit / 8)] = 1 << (7 - (bit % 8))

        rows[moduleAt(b, bit) * words + wordIdx] |= bitMask
        const pBits = parityBitsOf(probe)
        for (let p = 0; p < pBits.length; p++) {
          if (pBits[p] === 1) {
            rows[moduleAt(b, data * 8 + p) * words + wordIdx] |= bitMask
          }
        }
      }
    }

    const fixedParity = parityBitsOf(fixedBytes)
    for (let p = 0; p < fixedParity.length; p++) {
      constants[moduleAt(b, data * 8 + p)] = fixedParity[p]
    }
  }

  return {
    version,
    size,
    capacity: spec,
    fixed,
    constants,
    rows,
    words,
    slots,
  }
}

function isLockedDataModule(board: QartBoard, moduleIdx: number): boolean {
  const base = moduleIdx * board.words
  for (let w = 0; w < board.words; w++) {
    if (board.rows[base + w] !== 0) return false
  }
  return true
}

function buildMaskConstraintMap(board: QartBoard, mask: number): Int8Array {
  // -1 = free/variable, 0 = locked white, 1 = locked black, 2 = structural eye black
  const { size, fixed, constants } = board
  const out = new Int8Array(size * size).fill(-1)
  for (let i = 0; i < fixed.length; i++) {
    const r = Math.floor(i / size)
    const c = i % size
    const f = fixed[i]
    if (f < 2) {
      out[i] = f === 1 && isFinderOrAlignmentCell(r, c, size) ? 2 : f
    } else if (f === 2 && isLockedDataModule(board, i)) {
      out[i] = constants[i] ^ (MASK_FNS[mask](r, c) ? 1 : 0)
    }
  }
  const strips = formatStripCoords(size)
  for (let bitIdx = 0; bitIdx < strips.length; bitIdx++) {
    const bitVal = formatBitValue(mask, bitIdx)
    for (const [r, c] of strips[bitIdx]) {
      out[r * size + c] = bitVal
    }
  }
  return out
}

interface ModulePreference {
  module: number
  dark: boolean
  weight: number
}

interface QartSolution {
  code: Uint8Array
  dark: Uint8Array
  loss: number
  mask: number
}

const ALL_MASKS = [0, 1, 2, 3, 4, 5, 6, 7] as const

interface PivotRow {
  words: Uint32Array
  rest: number
}

function solveQart(
  board: QartBoard,
  prefs: readonly ModulePreference[],
  masks: readonly number[] = ALL_MASKS,
): QartSolution {
  const { fixed, constants, rows, size, words, capacity, slots } = board
  const sorted = [...prefs].sort((a, b) => b.weight - a.weight)
  const dataPrefs = sorted.filter((p) => fixed[p.module] === 2)

  const maskLoss = new Float64Array(8)
  const mismatchMask = new Uint8Array(size * size)
  const pivots: Array<PivotRow | undefined> = []

  // GF(2) Gaussian elimination across all candidate masks in parallel
  for (const pref of dataPrefs) {
    const mod = pref.module
    const r = Math.floor(mod / size)
    const c = mod % size
    const baseTarget = (pref.dark ? 1 : 0) ^ constants[mod]
    let rest = 0
    for (const m of masks) {
      const mBit = MASK_FNS[m](r, c) ? 1 : 0
      rest |= (baseTarget ^ mBit) << m
    }
    const rowWords = rows.slice(mod * words, mod * words + words)

    let pivotBit = -1
    for (let w = 0; w < words; w++) {
      while (rowWords[w] !== 0) {
        const bit = w * 32 + 31 - Math.clz32(rowWords[w])
        const existing = pivots[bit]
        if (!existing) {
          pivotBit = bit
          break
        }
        for (let k = w; k < words; k++) {
          rowWords[k] ^= existing.words[k]
        }
        rest ^= existing.rest
      }
      if (pivotBit !== -1) break
    }

    if (pivotBit !== -1) {
      pivots[pivotBit] = { words: rowWords, rest }
    } else {
      mismatchMask[mod] = rest
      for (const m of masks) {
        if ((rest >> m) & 1) {
          maskLoss[m] += pref.weight
        }
      }
    }
  }

  // Account for format-info preference mismatches
  const formatBitLookup = new Map<number, number>()
  const strips = formatStripCoords(size)
  strips.forEach((pair, bitIdx) => {
    for (const [r, c] of pair) formatBitLookup.set(r * size + c, bitIdx)
  })
  for (const pref of sorted) {
    const bitIdx = formatBitLookup.get(pref.module)
    if (bitIdx === undefined) continue
    for (const m of masks) {
      if ((formatBitValue(m, bitIdx) === 1) !== pref.dark) {
        maskLoss[m] += pref.weight
      }
    }
  }

  let bestMask = masks[0] ?? 0
  for (const m of masks) {
    if (maskLoss[m] < maskLoss[bestMask]) bestMask = m
  }

  const code = new Uint8Array(size * size)
  for (let i = 0; i < fixed.length; i++) {
    const f = fixed[i]
    if (f === 3) {
      code[i] = formatBitValue(bestMask, formatBitLookup.get(i) ?? 0)
    } else {
      code[i] = f & 1
    }
  }
  for (const pref of dataPrefs) {
    const mismatch = (mismatchMask[pref.module] >> bestMask) & 1
    code[pref.module] = (pref.dark ? 1 : 0) ^ mismatch
  }

  // Allow flipping at most 15% of floor(parity/2) worst-loss codewords for ultra-clean art
  const dark = new Uint8Array(code)
  const cwErrorWeight = new Map<number, number>()
  for (const pref of dataPrefs) {
    const cw = slots[pref.module]
    if (cw >= 0 && (dark[pref.module] === 1) !== pref.dark) {
      cwErrorWeight.set(cw, (cwErrorWeight.get(cw) ?? 0) + pref.weight)
    }
  }
  const rankedCws = [...cwErrorWeight.entries()]
    .filter(([, w]) => w > 0.7)
    .sort((a, b) => b[1] - a[1])

  const maxFlipPerBlock = Math.floor(Math.floor(capacity.parity / 2) * 0.15)
  const blockUsed = new Int32Array(capacity.blocks)
  const flippedCws = new Set<number>()
  let savedLoss = 0
  for (const [cw, w] of rankedCws) {
    const bIdx = cw % capacity.blocks
    if (blockUsed[bIdx] < maxFlipPerBlock) {
      blockUsed[bIdx]++
      flippedCws.add(cw)
      savedLoss += w
    }
  }
  if (flippedCws.size > 0) {
    for (const pref of dataPrefs) {
      if (flippedCws.has(slots[pref.module])) {
        dark[pref.module] = pref.dark ? 1 : 0
      }
    }
  }

  return {
    code,
    dark,
    loss: maskLoss[bestMask] - savedLoss,
    mask: bestMask,
  }
}

/* ============================================================================
 * 3. NOTO EMOJI VECTOR PARSING, SUMMED-AREA TABLES & GAUSSIAN CONTOUR MORPHING
 * ========================================================================== */

interface PathPiece {
  command: 'M' | 'L' | 'Q' | 'C' | 'Z'
  points: Pt[]
}

interface CompiledEmoji {
  char: string
  pieces: PathPiece[]
  edge: Pt[][]
  ink: Uint32Array // 101x101 summed-area table of filled ink
  body: Uint32Array // 101x101 summed-area table of solid silhouette hull
  width: number
}

const CMD_RE = /([a-z])([^a-z]*)/gi
const NUM_RE = /-?\d+/g
const HEART_VARIANTS_RE = /^[♡♥🖤🤍🤎🧡💛💚💙💜🩷🩵🩶]/u
const BEZIER_STEPS = [0.2, 0.4, 0.6, 0.8, 1.0] as const
const BORDER_100: number[] = []
for (let k = 0; k < 100; k++) {
  BORDER_100.push(k, k * 100, 9900 + k, k * 100 + 99)
}

function parseSvgPathPieces(d: string): PathPiece[] {
  const pieces: PathPiece[] = []
  let cur: Pt = { x: 0, y: 0 }
  let start: Pt = { x: 0, y: 0 }
  CMD_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = CMD_RE.exec(d)) !== null) {
    const rawCmd = m[1]
    const lower = rawCmd.toLowerCase()
    if (lower === 'z') {
      cur = start
      pieces.push({ command: 'Z', points: [] })
      continue
    }
    const nums = (m[2].match(NUM_RE) ?? []).map(Number)
    const arity = lower === 'c' ? 3 : lower === 'q' ? 2 : 1
    const isRel = lower === rawCmd
    for (let i = 0; i + arity * 2 <= nums.length; i += arity * 2) {
      const origin = isRel ? cur : { x: 0, y: 0 }
      const pts: Pt[] = []
      for (let j = 0; j < arity; j++) {
        pts.push({
          x: origin.x + nums[i + j * 2],
          y: origin.y + nums[i + j * 2 + 1],
        })
      }
      cur = pts[pts.length - 1]
      if (lower === 'm') start = cur
      const upper = rawCmd.toUpperCase() as 'M' | 'L' | 'Q' | 'C'
      pieces.push({ command: upper, points: pts })
    }
  }
  return pieces
}

function evalBezier(pts: readonly Pt[], t: number): Pt {
  if (pts.length === 1) return pts[0]
  if (pts.length === 2) {
    return {
      x: pts[0].x + (pts[1].x - pts[0].x) * t,
      y: pts[0].y + (pts[1].y - pts[0].y) * t,
    }
  }
  if (pts.length === 3) {
    const u = 1 - t
    return {
      x: u * u * pts[0].x + 2 * u * t * pts[1].x + t * t * pts[2].x,
      y: u * u * pts[0].y + 2 * u * t * pts[1].y + t * t * pts[2].y,
    }
  }
  const u = 1 - t
  return {
    x:
      u * u * u * pts[0].x +
      3 * u * u * t * pts[1].x +
      3 * u * t * t * pts[2].x +
      t * t * t * pts[3].x,
    y:
      u * u * u * pts[0].y +
      3 * u * u * t * pts[1].y +
      3 * u * t * t * pts[2].y +
      t * t * t * pts[3].y,
  }
}

function flattenPieces(pieces: readonly PathPiece[]): Pt[][] {
  const contours: Pt[][] = []
  for (const piece of pieces) {
    if (piece.command === 'M') {
      contours.push([...piece.points])
    } else if (piece.command !== 'Z') {
      const cur = contours[contours.length - 1]
      const last = cur?.[cur.length - 1]
      if (!cur || !last) continue
      if (piece.points.length > 1) {
        const ctrl = [last, ...piece.points]
        for (const t of BEZIER_STEPS) cur.push(evalBezier(ctrl, t))
      } else {
        cur.push(piece.points[0])
      }
    }
  }
  return contours
}

function rasterizeContours100(contours: readonly Pt[][]): Uint8Array {
  const rows: Array<Array<{ x: number; dir: number }>> = Array.from({ length: 100 }, () => [])
  for (const poly of contours) {
    if (poly.length < 2) continue
    let prev = poly[poly.length - 1]
    for (const pt of poly) {
      const yMin = Math.max(0, Math.ceil(Math.min(prev.y, pt.y) / 2 - 0.5))
      const yMax = Math.min(100, Math.ceil(Math.max(prev.y, pt.y) / 2 - 0.5))
      if (yMax > yMin && pt.y !== prev.y) {
        const dir = pt.y > prev.y ? 1 : -1
        for (let row = yMin; row < yMax; row++) {
          const t = ((row + 0.5) * 2 - prev.y) / (pt.y - prev.y)
          rows[row].push({ x: (prev.x + (pt.x - prev.x) * t) / 2, dir })
        }
      }
      prev = pt
    }
  }
  const grid = new Uint8Array(10000)
  for (let row = 0; row < 100; row++) {
    const crossings = rows[row]
    if (crossings.length === 0) continue
    crossings.sort((a, b) => a.x - b.x)
    let winding = 0
    let prevX = 0
    for (const { x, dir } of crossings) {
      const ix = Math.min(100, Math.max(0, Math.round(x)))
      if (winding !== 0 && ix > prevX) {
        grid.fill(1, row * 100 + prevX, row * 100 + ix)
      }
      prevX = ix
      winding += dir
    }
  }
  return grid
}

function floodSolidBody100(ink: Uint8Array): Uint8Array {
  const body = new Uint8Array(10000).fill(1)
  const queue: number[] = []
  const visit = (idx: number) => {
    if (body[idx] === 1 && ink[idx] === 0) {
      body[idx] = 0
      queue.push(idx)
    }
  }
  for (const b of BORDER_100) visit(b)
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q]
    const x = cur % 100
    if (x > 0) visit(cur - 1)
    if (x < 99) visit(cur + 1)
    if (cur >= 100) visit(cur - 100)
    if (cur < 9900) visit(cur + 100)
  }
  return body
}

function buildIntegralTable100(grid: Uint8Array): Uint32Array {
  const sat = new Uint32Array(10201)
  for (let y = 0; y < 100; y++) {
    let rowSum = 0
    const rowBase = y * 100
    const satRow = (y + 1) * 101
    const satPrev = y * 101
    for (let x = 0; x < 100; x++) {
      rowSum += grid[rowBase + x]
      sat[satRow + x + 1] = rowSum + sat[satPrev + x + 1]
    }
  }
  return sat
}

function sampleSatDensity(sat: Uint32Array, pt: Pt, radius200: number): number {
  const x0 = Math.min(100, Math.max(0, Math.round((pt.x - radius200) / 2)))
  const x1 = Math.min(100, Math.max(0, Math.round((pt.x + radius200) / 2)))
  const y0 = Math.min(100, Math.max(0, Math.round((pt.y - radius200) / 2))) * 101
  const y1 = Math.min(100, Math.max(0, Math.round((pt.y + radius200) / 2))) * 101
  const area = Math.max(1e-4, radius200 * radius200)
  return (sat[y1 + x1] - sat[y0 + x1] - sat[y1 + x0] + sat[y0 + x0]) / area
}

function pointInsideEmoji(emoji: CompiledEmoji, pt: Pt): boolean {
  let winding = 0
  for (const poly of emoji.edge) {
    if (poly.length < 2) continue
    let prev = poly[poly.length - 1]
    for (const cur of poly) {
      if ((prev.y <= pt.y) !== (cur.y <= pt.y)) {
        const crossX = prev.x + ((pt.y - prev.y) / (cur.y - prev.y)) * (cur.x - prev.x)
        if (crossX > pt.x) winding += cur.y > prev.y ? 1 : -1
      }
      prev = cur
    }
  }
  return winding !== 0
}

function compileEmoji(char: string, pathStr: string): CompiledEmoji {
  const pieces = parseSvgPathPieces(pathStr)
  const edge = flattenPieces(pieces)
  const inkGrid = rasterizeContours100(edge)
  let minX = 200
  let maxX = 0
  for (const poly of edge) {
    for (const p of poly) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
    }
  }
  return {
    char,
    pieces,
    edge,
    ink: buildIntegralTable100(inkGrid),
    body: buildIntegralTable100(floodSolidBody100(inkGrid)),
    width: Math.max(40, maxX - minX),
  }
}

function morphEmoji(emoji: CompiledEmoji, warpPt: (p: Pt) => Pt): CompiledEmoji {
  const pieces = emoji.pieces.map((piece) => ({
    command: piece.command,
    points: piece.points.map(warpPt),
  }))
  const edge = flattenPieces(pieces)
  return {
    ...emoji,
    pieces,
    edge,
    ink: buildIntegralTable100(rasterizeContours100(edge)),
  }
}

function serializeEmojiPath(emoji: CompiledEmoji): string {
  let out = ''
  for (const piece of emoji.pieces) {
    out += piece.command
    if (piece.points.length > 0) {
      out += piece.points.map((p) => `${Math.round(p.x)} ${Math.round(p.y)}`).join(' ')
    }
  }
  return out
}

const EMOJI_KEYS = Object.keys(NOTO_EMOJI_PATHS)
const emojiCache = new Map<string, CompiledEmoji>()

function getCompiledEmoji(rawChar: string): CompiledEmoji | undefined {
  const normalized = rawChar.replace(/\uFE0F/g, '').replace(HEART_VARIANTS_RE, '❤')
  const key = Array.from(normalized)[0] ?? ''
  if (!key) return undefined
  const cached = emojiCache.get(key)
  if (cached) return cached
  const d = Object.hasOwn(NOTO_EMOJI_PATHS, key) ? NOTO_EMOJI_PATHS[key] : undefined
  if (!d) return undefined
  const compiled = compileEmoji(key, d)
  emojiCache.set(key, compiled)
  return compiled
}

/* ============================================================================
 * 4. STICKER SAMPLING, LOCAL POSE SEARCH & GAUSSIAN CONTOUR MORPHING
 * ========================================================================== */

interface StickerCell {
  module: number
  ink: number
  firm: number
}

interface PlacedSticker {
  emoji: CompiledEmoji
  x: number
  y: number
  size: number
  turn: number
  cells: StickerCell[]
  isTyped: boolean
}

const INK_DARK_THRESH = 0.69
const SAMPLE_RADIUS = 0.24
const CROSS_5: readonly Pt[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

function makeStickerMapper(s: Pick<PlacedSticker, 'x' | 'y' | 'size' | 'turn'>) {
  const scale = 200 / s.size
  const ca = Math.cos(s.turn) * scale
  const sa = Math.sin(s.turn) * scale
  return {
    scale,
    toLocal(gx: number, gy: number): Pt {
      return {
        x: (gx - s.x) * ca + (gy - s.y) * sa + 100,
        y: (gy - s.y) * ca - (gx - s.x) * sa + 100,
      }
    },
  }
}

function moduleCenter(mod: number, size: number): Pt {
  return { x: (mod % size) + 0.5, y: Math.floor(mod / size) + 0.5 }
}

function forEachStickerFootprint(
  s: Pick<PlacedSticker, 'emoji' | 'x' | 'y' | 'size' | 'turn'>,
  cb: (r: number, c: number, ink: number, firm: number) => void,
) {
  const { body, ink } = s.emoji
  const { toLocal, scale } = makeStickerMapper(s)
  const reach = s.size * 0.62 + 0.8
  const c0 = Math.floor(s.x - reach)
  const c1 = Math.ceil(s.x + reach)
  const r0 = Math.floor(s.y - reach)
  const r1 = Math.ceil(s.y + reach)
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      const local = toLocal(c + 0.5, r + 0.5)
      if (sampleSatDensity(body, local, 0.72 * scale) > 0.02) {
        const wide = (sampleSatDensity(ink, local, SAMPLE_RADIUS * scale) - 0.1) / 0.8
        const core = sampleSatDensity(ink, local, 0.1 * scale)
        const inkScore = (Math.min(1, Math.max(0, wide)) + Math.min(1, core)) / 2
        const firm = Math.abs(2 * sampleSatDensity(ink, local, 0.5 * scale) - 1)
        cb(r, c, inkScore, firm)
      }
    }
  }
}

function sampleStickerCells(
  s: Pick<PlacedSticker, 'emoji' | 'x' | 'y' | 'size' | 'turn'>,
  qrSize: number,
): StickerCell[] {
  const cells: StickerCell[] = []
  forEachStickerFootprint(s, (r, c, ink, firm) => {
    if (r >= 0 && r < qrSize && c >= 0 && c < qrSize) {
      cells.push({ module: r * qrSize + c, ink, firm })
    }
  })
  return cells
}

function evaluatePreciseStickerCells(sticker: PlacedSticker, qrSize: number): PlacedSticker {
  const { toLocal, scale } = makeStickerMapper(sticker)
  const cells = sticker.cells.map((cell) => {
    const center = moduleCenter(cell.module, qrSize)
    const hitRate = (rad: number) => {
      let hits = 0
      for (const off of CROSS_5) {
        if (pointInsideEmoji(sticker.emoji, toLocal(center.x + off.x * rad, center.y + off.y * rad))) {
          hits++
        }
      }
      return hits / CROSS_5.length
    }
    const coreRate = hitRate(0.06)
    const wideInk = sampleSatDensity(sticker.emoji.ink, toLocal(center.x, center.y), SAMPLE_RADIUS * scale)
    const crisp = coreRate === 1 ? wideInk > 0.7 : coreRate === 0 && wideInk < 0.3
    return {
      ...cell,
      ink: crisp ? coreRate * 0.7 + hitRate(0.14) * 0.3 : 0.5,
    }
  })
  return { ...sticker, cells }
}

function stickerPassesTolerance(
  sticker: PlacedSticker,
  dark: Uint8Array,
  qrSize: number,
  tol: { clashes: number; flaws: number },
): boolean {
  const refined = evaluatePreciseStickerCells(sticker, qrSize)
  let flaws = 0
  let hardClashes = 0
  for (const { module, ink } of refined.cells) {
    const bad = dark[module] === 1 ? ink <= INK_DARK_THRESH : ink > 0.3
    if (bad) {
      flaws++
      if (dark[module] === 0 && ink > INK_DARK_THRESH) hardClashes++
    }
  }
  return hardClashes <= tol.clashes && flaws <= 1 + refined.cells.length * tol.flaws
}

interface WarpPull {
  x: number
  y: number
  dx: number
  dy: number
}

function applyGaussianWarp(pt: Pt, pulls: readonly WarpPull[], sigma: number): Pt {
  let wSum = 0
  let dxSum = 0
  let dySum = 0
  const inv2 = 1 / (sigma * sigma)
  for (const pull of pulls) {
    const d2 = ((pt.x - pull.x) ** 2 + (pt.y - pull.y) ** 2) * inv2
    if (d2 < 6) {
      const w = Math.exp(-d2)
      wSum += w
      dxSum += pull.dx * w
      dySum += pull.dy * w
    }
  }
  const factor = 0.6 / Math.max(1, wSum)
  return { x: pt.x + dxSum * factor, y: pt.y + dySum * factor }
}

function nearestEdgePoint(emoji: CompiledEmoji, pt: Pt): { gap: number; x: number; y: number } {
  let bestGap = Number.POSITIVE_INFINITY
  let bx = 0
  let by = 0
  for (const poly of emoji.edge) {
    for (const v of poly) {
      const g = Math.hypot(pt.x - v.x, pt.y - v.y)
      if (g < bestGap) {
        bestGap = g
        bx = v.x
        by = v.y
      }
    }
  }
  return { gap: bestGap, x: bx, y: by }
}

function morphStickerToDark(
  sticker: PlacedSticker,
  dark: Uint8Array,
  qrSize: number,
  iters: number,
): PlacedSticker {
  let cur = sticker
  for (let step = 0; step < iters; step++) {
    const { toLocal, scale } = makeStickerMapper(cur)
    const pulls: WarpPull[] = []
    for (const { module, ink } of cur.cells) {
      const wantDark = dark[module] === 1
      if (Math.abs((wantDark ? 1 : 0) - ink) < 0.12) continue
      const c = moduleCenter(module, qrSize)
      const local = toLocal(c.x, c.y)
      const edgePt = nearestEdgePoint(cur.emoji, local)
      const gapMod = edgePt.gap / scale
      const dir = pointInsideEmoji(cur.emoji, local) === wantDark ? -1 : 1
      const pushMod = 0.22 + gapMod * dir
      if (pushMod < 0.01 || gapMod > 0.45) continue
      const k = (dir * pushMod * scale) / Math.max(0.5, edgePt.gap)
      pulls.push({
        x: local.x,
        y: local.y,
        dx: (local.x - edgePt.x) * k,
        dy: (local.y - edgePt.y) * k,
      })
    }
    const maxPulls = Math.max(4, cur.cells.length * 0.35)
    if (pulls.length === 0 || pulls.length > maxPulls) break
    const sigma = 150 / cur.size
    const morphed = morphEmoji(cur.emoji, (p) => applyGaussianWarp(p, pulls, sigma))
    const nextBase = { ...cur, emoji: morphed }
    cur = { ...nextBase, cells: sampleStickerCells(nextBase, qrSize) }
  }
  return cur
}

function refineStickerPose(
  sticker: PlacedSticker,
  scoreCells: (cells: readonly StickerCell[]) => number,
  qrSize: number,
  trials: number,
  rng: () => number,
): PlacedSticker {
  let best = sticker
  let bestFit = scoreCells(sticker.cells)
  for (let i = 0; i < trials; i++) {
    const candBase = {
      ...best,
      size: best.size * (1 + jitter(rng, 0.04)),
      turn: best.turn + jitter(rng, 0.06),
      x: best.x + jitter(rng, 0.25),
      y: best.y + jitter(rng, 0.25),
    }
    const cells = sampleStickerCells(candBase, qrSize)
    const fit = scoreCells(cells)
    if (fit > bestFit + 0.05) {
      bestFit = fit
      best = { ...candBase, cells }
    }
  }
  return best
}

/* ============================================================================
 * 5. SINGLE-STROKE MARKER HANDWRITING + ZHANG-SUEN CJK/UNICODE SKELETONIZATION
 * ========================================================================== */

interface GlyphDef {
  width: number
  strokes: number[][]
}

interface ParsedGlyph {
  left: number
  width: number
  strokes: Pt[][]
  emoji?: CompiledEmoji
}

interface InkStroke {
  letter: number
  half: number
  points: Pt[]
}

const g = (width: number, ...strokes: number[][]): GlyphDef => ({ width, strokes })
const dot = (x: number, y: number): number[] => [x, y, x + 0.01, y - 0.01]

// Clean rounded single-stroke marker alphabet (baseline y=0, ascender y=-0.95)
const LATIN_GLYPHS: Record<string, GlyphDef> = {
  ' ': g(0.48),
  '!': g(0.44, [0.25, -0.95, 0.23, -0.58, 0.22, -0.2], dot(0.23, -0.02)),
  '"': g(0.46, [0.14, -0.93, 0.1, -0.7], [0.34, -0.93, 0.3, -0.7]),
  '#': g(0.82, [0.24, -0.78, 0.12, -0.02], [0.62, -0.8, 0.5, -0.02], [0.05, -0.54, 0.42, -0.55, 0.74, -0.54], [0.02, -0.26, 0.4, -0.27, 0.72, -0.26]),
  $: g(0.7, [0.58, -0.76, 0.44, -0.88, 0.24, -0.88, 0.1, -0.76, 0.16, -0.58, 0.38, -0.48, 0.58, -0.36, 0.56, -0.16, 0.38, -0.04, 0.16, -0.06, 0.04, -0.18], [0.34, -0.96, 0.33, -0.46, 0.34, 0.08]),
  '%': g(0.88, [0.12, -0.84, 0.06, -0.68, 0.14, -0.56, 0.28, -0.6, 0.32, -0.76, 0.22, -0.85, 0.12, -0.84], [0.68, -0.9, 0.48, -0.45, 0.24, -0.02], [0.58, -0.24, 0.52, -0.1, 0.62, -0.01, 0.75, -0.06, 0.8, -0.19, 0.7, -0.25, 0.58, -0.24]),
  '&': g(0.84, [0.68, -0.16, 0.44, -0.46, 0.28, -0.72, 0.34, -0.9, 0.48, -0.92, 0.54, -0.76, 0.38, -0.52, 0.12, -0.28, 0.12, -0.08, 0.28, 0.01, 0.48, -0.06, 0.64, -0.24, 0.72, -0.5]),
  "'": g(0.28, [0.16, -0.93, 0.12, -0.71]),
  '(': g(0.42, [0.32, -0.93, 0.14, -0.66, 0.08, -0.38, 0.16, -0.08, 0.32, 0.12]),
  ')': g(0.42, [0.1, -0.93, 0.28, -0.66, 0.34, -0.38, 0.26, -0.08, 0.1, 0.12]),
  '*': g(0.58, [0.29, -0.78, 0.28, -0.38], [0.08, -0.68, 0.48, -0.46], [0.48, -0.7, 0.08, -0.44]),
  '+': g(0.68, [0.34, -0.72, 0.34, -0.34, 0.35, -0.02], [0.04, -0.36, 0.34, -0.37, 0.64, -0.35]),
  ',': g(0.34, [0.18, 0, 0.17, 0.09, 0.11, 0.18]),
  '-': g(0.54, [0.07, -0.29, 0.27, -0.29, 0.46, -0.3]),
  '.': g(0.34, dot(0.18, -0.02)),
  '/': g(0.54, [0.04, 0.08, 0.25, -0.42, 0.48, -0.93]),
  '0': g(0.7, [0.4, -0.94, 0.2, -0.86, 0.07, -0.58, 0.09, -0.22, 0.24, -0.01, 0.44, -0.02, 0.6, -0.24, 0.62, -0.62, 0.5, -0.88, 0.32, -0.93]),
  '1': g(0.5, [0.1, -0.72, 0.27, -0.86, 0.32, -0.9, 0.3, -0.45, 0.31, -0.02], [0.08, 0, 0.3, 0.01, 0.5, 0]),
  '2': g(0.7, [0.06, -0.68, 0.2, -0.88, 0.4, -0.94, 0.58, -0.82, 0.6, -0.62, 0.42, -0.36, 0.06, -0.03], [0.06, -0.03, 0.35, -0.01, 0.66, -0.02]),
  '3': g(0.68, [0.08, -0.84, 0.28, -0.94, 0.5, -0.9, 0.6, -0.72, 0.48, -0.54, 0.28, -0.5], [0.28, -0.5, 0.54, -0.42, 0.62, -0.22, 0.48, -0.04, 0.26, 0.01, 0.05, -0.12]),
  '4': g(0.76, [0.5, -0.94, 0.28, -0.52, 0.04, -0.2], [0.04, -0.2, 0.38, -0.21, 0.72, -0.2], [0.52, -0.94, 0.52, -0.42, 0.54, 0.02]),
  '5': g(0.72, [0.62, -0.92, 0.36, -0.93, 0.14, -0.94], [0.14, -0.94, 0.13, -0.7, 0.12, -0.5], [0.12, -0.5, 0.36, -0.58, 0.58, -0.5, 0.68, -0.28, 0.58, -0.08, 0.34, 0.01, 0.1, -0.08]),
  '6': g(0.72, [0.58, -0.86, 0.38, -0.93, 0.18, -0.78, 0.08, -0.5, 0.08, -0.22, 0.22, -0.04, 0.42, 0, 0.6, -0.14, 0.64, -0.34, 0.5, -0.5, 0.28, -0.5, 0.1, -0.36]),
  '7': g(0.66, [0.06, -0.91, 0.36, -0.93, 0.66, -0.92, 0.46, -0.5, 0.22, -0.02]),
  '8': g(0.68, [0.56, -0.78, 0.4, -0.94, 0.18, -0.88, 0.14, -0.68, 0.36, -0.5, 0.58, -0.3, 0.54, -0.06, 0.3, 0.01, 0.1, -0.12, 0.14, -0.34, 0.36, -0.5, 0.54, -0.64, 0.56, -0.78]),
  '9': g(0.72, [0.58, -0.54, 0.4, -0.5, 0.2, -0.62, 0.12, -0.82, 0.26, -0.94, 0.46, -0.9, 0.6, -0.7, 0.62, -0.4, 0.52, -0.12, 0.3, 0.02, 0.1, -0.04]),
  ':': g(0.36, dot(0.2, -0.46), dot(0.2, -0.02)),
  ';': g(0.36, dot(0.2, -0.46), [0.2, 0, 0.19, 0.09, 0.13, 0.18]),
  '<': g(0.64, [0.58, -0.78, 0.34, -0.54, 0.06, -0.36], [0.06, -0.36, 0.34, -0.16, 0.58, 0.04]),
  '=': g(0.66, [0.06, -0.56, 0.34, -0.57, 0.62, -0.56], [0.06, -0.25, 0.34, -0.26, 0.62, -0.25]),
  '>': g(0.64, [0.06, -0.78, 0.3, -0.54, 0.58, -0.36], [0.58, -0.36, 0.3, -0.16, 0.06, 0.04]),
  '?': g(0.64, [0.06, -0.72, 0.18, -0.89, 0.38, -0.94, 0.56, -0.82, 0.56, -0.62, 0.4, -0.42, 0.28, -0.26, 0.28, -0.16], dot(0.28, -0.02)),
  '@': g(0.98, [0.5, -0.26, 0.6, -0.42, 0.52, -0.56, 0.34, -0.54, 0.24, -0.36, 0.3, -0.2, 0.46, -0.18, 0.58, -0.3, 0.6, -0.58, 0.52, -0.88, 0.28, -0.98, 0.08, -0.72, 0.05, -0.34, 0.2, -0.04, 0.46, 0.04, 0.68, -0.08]),
  A: g(0.88, [0.04, -0.02, 0.24, -0.5, 0.46, -0.96], [0.46, -0.96, 0.64, -0.48, 0.84, 0], [0.16, -0.3, 0.45, -0.32, 0.74, -0.3]),
  B: g(0.82, [0.18, -0.94, 0.17, -0.46, 0.18, -0.02], [0.18, -0.93, 0.42, -0.94, 0.6, -0.82, 0.58, -0.62, 0.4, -0.52, 0.18, -0.5], [0.18, -0.5, 0.48, -0.5, 0.68, -0.36, 0.66, -0.14, 0.46, -0.02, 0.18, 0]),
  C: g(0.82, [0.74, -0.72, 0.6, -0.88, 0.4, -0.94, 0.2, -0.87, 0.06, -0.68, 0.04, -0.34, 0.16, -0.1, 0.38, 0.01, 0.6, -0.05, 0.76, -0.22]),
  D: g(0.84, [0.18, -0.94, 0.17, -0.46, 0.18, -0.02], [0.18, -0.93, 0.42, -0.9, 0.62, -0.72, 0.7, -0.46, 0.62, -0.2, 0.44, -0.04, 0.18, 0]),
  E: g(0.78, [0.18, -0.93, 0.17, -0.46, 0.18, -0.02], [0.18, -0.93, 0.45, -0.94, 0.68, -0.92], [0.18, -0.5, 0.42, -0.5, 0.62, -0.51], [0.18, 0, 0.45, 0.01, 0.7, 0]),
  F: g(0.72, [0.18, -0.93, 0.17, -0.46, 0.18, -0.02], [0.18, -0.93, 0.44, -0.94, 0.66, -0.92], [0.18, -0.5, 0.4, -0.5, 0.58, -0.51]),
  G: g(0.86, [0.74, -0.72, 0.6, -0.88, 0.4, -0.94, 0.2, -0.87, 0.06, -0.68, 0.04, -0.34, 0.16, -0.1, 0.38, 0.01, 0.6, -0.05, 0.74, -0.24, 0.74, -0.46, 0.48, -0.47]),
  H: g(0.88, [0.16, -0.94, 0.16, -0.46, 0.16, -0.02], [0.7, -0.94, 0.69, -0.46, 0.7, -0.02], [0.16, -0.5, 0.42, -0.5, 0.7, -0.49]),
  I: g(0.52, [0.24, -0.93, 0.23, -0.46, 0.24, -0.02], [0.08, -0.93, 0.24, -0.94, 0.4, -0.93], [0.08, 0, 0.24, 0.01, 0.42, 0]),
  J: g(0.72, [0.35, -0.93, 0.68, -0.93], [0.52, -0.93, 0.52, -0.45, 0.5, -0.1, 0.38, 0.01, 0.2, -0.02, 0.1, -0.16]),
  K: g(0.78, [0.18, -0.94, 0.17, -0.46, 0.18, -0.02], [0.68, -0.95, 0.42, -0.6, 0.18, -0.42], [0.3, -0.52, 0.46, -0.26, 0.7, 0]),
  L: g(0.74, [0.18, -0.93, 0.17, -0.46, 0.18, -0.02], [0.18, 0, 0.44, 0.01, 0.68, -0.01]),
  M: g(1.02, [0.14, -0.02, 0.16, -0.5, 0.18, -0.93], [0.18, -0.93, 0.34, -0.55, 0.48, -0.3], [0.48, -0.3, 0.62, -0.55, 0.8, -0.93], [0.8, -0.93, 0.82, -0.5, 0.86, -0.02]),
  N: g(0.88, [0.16, -0.02, 0.16, -0.48, 0.17, -0.92], [0.17, -0.92, 0.42, -0.5, 0.68, -0.02], [0.68, -0.02, 0.68, -0.48, 0.68, -0.93]),
  O: g(0.86, [0.46, -0.95, 0.24, -0.88, 0.08, -0.66, 0.07, -0.32, 0.22, -0.06, 0.44, 0, 0.66, -0.1, 0.78, -0.36, 0.76, -0.68, 0.6, -0.9, 0.36, -0.93]),
  P: g(0.76, [0.18, -0.93, 0.17, -0.46, 0.18, -0.02], [0.18, -0.93, 0.44, -0.93, 0.64, -0.8, 0.62, -0.58, 0.44, -0.44, 0.18, -0.4]),
  Q: g(0.88, [0.42, -0.95, 0.22, -0.88, 0.08, -0.68, 0.06, -0.34, 0.18, -0.1, 0.4, 0, 0.62, -0.08, 0.76, -0.34, 0.76, -0.66, 0.6, -0.89, 0.42, -0.95, 0.36, -0.94], [0.5, -0.18, 0.64, 0.02, 0.78, 0.12]),
  R: g(0.8, [0.18, -0.93, 0.17, -0.46, 0.18, -0.02], [0.18, -0.93, 0.44, -0.93, 0.64, -0.8, 0.62, -0.58, 0.44, -0.44, 0.18, -0.4], [0.32, -0.4, 0.5, -0.2, 0.7, 0]),
  S: g(0.78, [0.68, -0.74, 0.54, -0.9, 0.32, -0.94, 0.13, -0.84, 0.1, -0.66, 0.28, -0.52, 0.52, -0.46, 0.7, -0.3, 0.64, -0.1, 0.44, 0.01, 0.2, -0.02, 0.06, -0.18]),
  T: g(0.84, [0.05, -0.92, 0.4, -0.94, 0.75, -0.92], [0.4, -0.92, 0.4, -0.46, 0.42, 0]),
  U: g(0.88, [0.16, -0.92, 0.16, -0.5, 0.2, -0.16, 0.38, 0, 0.58, -0.06, 0.7, -0.3, 0.7, -0.6, 0.7, -0.92]),
  V: g(0.8, [0.06, -0.92, 0.22, -0.45, 0.4, 0, 0.58, -0.45, 0.74, -0.92]),
  W: g(1.18, [0.04, -0.92, 0.18, -0.4, 0.32, 0, 0.48, -0.5, 0.58, -0.8, 0.68, -0.5, 0.84, 0, 0.98, -0.4, 1.12, -0.92]),
  X: g(0.78, [0.07, -0.92, 0.3, -0.5, 0.66, 0], [0.66, -0.92, 0.4, -0.5, 0.07, 0]),
  Y: g(0.8, [0.06, -0.94, 0.2, -0.66, 0.38, -0.46], [0.74, -0.95, 0.52, -0.6, 0.38, -0.36, 0.32, 0]),
  Z: g(0.82, [0.08, -0.9, 0.4, -0.92, 0.72, -0.91], [0.72, -0.91, 0.42, -0.48, 0.07, -0.02], [0.07, -0.02, 0.4, 0, 0.76, -0.02]),
  a: g(0.78, [0.58, -0.44, 0.46, -0.57, 0.26, -0.56, 0.09, -0.43, 0.05, -0.23, 0.15, -0.06, 0.34, 0, 0.53, -0.09, 0.61, -0.28, 0.6, -0.55], [0.62, -0.56, 0.61, -0.28, 0.62, -0.04, 0.68, 0]),
  b: g(0.8, [0.18, -0.96, 0.17, -0.55, 0.17, -0.02], [0.17, -0.38, 0.28, -0.55, 0.48, -0.57, 0.63, -0.42, 0.62, -0.18, 0.48, -0.02, 0.28, 0, 0.17, -0.12]),
  c: g(0.72, [0.62, -0.44, 0.5, -0.57, 0.3, -0.57, 0.12, -0.44, 0.05, -0.24, 0.14, -0.07, 0.34, 0.01, 0.55, -0.07, 0.63, -0.2]),
  d: g(0.76, [0.57, -0.42, 0.42, -0.57, 0.22, -0.54, 0.08, -0.36, 0.09, -0.14, 0.24, 0, 0.43, -0.05, 0.58, -0.22], [0.61, -0.96, 0.59, -0.5, 0.6, -0.12, 0.65, 0]),
  e: g(0.74, [0.1, -0.32, 0.58, -0.31], [0.58, -0.31, 0.55, -0.48, 0.42, -0.57, 0.22, -0.55, 0.07, -0.38, 0.07, -0.19, 0.2, -0.03, 0.4, 0.01, 0.58, -0.07, 0.64, -0.16]),
  f: g(0.56, [0.22, -0.93, 0.22, -0.55, 0.23, 0], [0.22, -0.93, 0.35, -0.98, 0.48, -0.9], [0.02, -0.54, 0.24, -0.53, 0.46, -0.55]),
  g: g(0.78, [0.58, -0.44, 0.46, -0.57, 0.26, -0.56, 0.09, -0.43, 0.05, -0.23, 0.15, -0.06, 0.34, 0, 0.53, -0.09, 0.61, -0.28, 0.6, -0.55], [0.62, -0.56, 0.61, -0.2, 0.6, 0.12, 0.52, 0.28, 0.34, 0.32, 0.18, 0.24]),
  h: g(0.78, [0.18, -0.96, 0.17, -0.5, 0.18, -0.02], [0.18, -0.36, 0.3, -0.53, 0.48, -0.56, 0.6, -0.42, 0.61, -0.2, 0.62, -0.02]),
  i: g(0.46, [0.24, -0.56, 0.23, -0.28, 0.24, -0.02], dot(0.25, -0.82)),
  j: g(0.5, [0.32, -0.56, 0.31, -0.2, 0.3, 0.1, 0.22, 0.27, 0.08, 0.3], dot(0.33, -0.82)),
  k: g(0.74, [0.18, -0.96, 0.17, -0.48, 0.18, -0.02], [0.58, -0.54, 0.38, -0.36, 0.18, -0.24], [0.26, -0.3, 0.44, -0.14, 0.6, 0]),
  l: g(0.46, [0.23, -0.95, 0.22, -0.45, 0.23, -0.02, 0.32, 0]),
  m: g(1.12, [0.16, -0.56, 0.16, -0.02], [0.16, -0.36, 0.27, -0.54, 0.43, -0.56, 0.54, -0.42, 0.55, -0.2, 0.55, -0.02], [0.55, -0.36, 0.66, -0.54, 0.82, -0.56, 0.93, -0.42, 0.94, -0.2, 0.95, -0.02]),
  n: g(0.8, [0.17, -0.56, 0.17, -0.02], [0.17, -0.36, 0.3, -0.54, 0.48, -0.56, 0.61, -0.42, 0.63, -0.2, 0.63, -0.02]),
  o: g(0.72, [0.34, -0.57, 0.16, -0.5, 0.05, -0.3, 0.12, -0.09, 0.32, 0.01, 0.52, -0.06, 0.62, -0.26, 0.56, -0.48, 0.38, -0.57, 0.3, -0.56]),
  p: g(0.8, [0.18, 0.3, 0.17, -0.2, 0.17, -0.58], [0.17, -0.4, 0.28, -0.55, 0.48, -0.57, 0.62, -0.42, 0.62, -0.2, 0.49, -0.04, 0.3, -0.01, 0.17, -0.1]),
  q: g(0.76, [0.57, -0.42, 0.42, -0.57, 0.22, -0.54, 0.08, -0.36, 0.09, -0.14, 0.24, 0, 0.43, -0.05, 0.58, -0.22], [0.6, -0.56, 0.59, -0.1, 0.6, 0.28, 0.74, 0.2]),
  r: g(0.64, [0.18, -0.56, 0.18, -0.02], [0.18, -0.35, 0.3, -0.53, 0.46, -0.56, 0.58, -0.47]),
  s: g(0.68, [0.56, -0.44, 0.44, -0.56, 0.24, -0.55, 0.12, -0.44, 0.2, -0.32, 0.42, -0.28, 0.57, -0.18, 0.53, -0.05, 0.36, 0.02, 0.14, -0.02, 0.05, -0.12]),
  t: g(0.6, [0.28, -0.85, 0.27, -0.45, 0.27, -0.1, 0.34, 0, 0.45, -0.03], [0.04, -0.57, 0.28, -0.56, 0.52, -0.58]),
  u: g(0.8, [0.16, -0.55, 0.15, -0.25, 0.2, -0.07, 0.36, 0.01, 0.52, -0.08, 0.6, -0.3], [0.61, -0.55, 0.61, -0.25, 0.62, -0.02]),
  v: g(0.66, [0.06, -0.55, 0.18, -0.27, 0.32, 0, 0.45, -0.28, 0.58, -0.55]),
  w: g(0.98, [0.05, -0.55, 0.16, -0.25, 0.28, 0, 0.4, -0.32, 0.48, -0.5, 0.56, -0.27, 0.68, 0, 0.8, -0.28, 0.9, -0.55]),
  x: g(0.67, [0.07, -0.55, 0.26, -0.3, 0.56, 0], [0.56, -0.55, 0.34, -0.28, 0.07, 0]),
  y: g(0.68, [0.06, -0.55, 0.18, -0.28, 0.32, -0.02], [0.32, -0.02, 0.45, -0.28, 0.58, -0.55, 0.56, -0.1, 0.48, 0.18, 0.32, 0.3, 0.14, 0.27]),
  z: g(0.72, [0.08, -0.55, 0.35, -0.55, 0.62, -0.56, 0.36, -0.28, 0.08, 0], [0.08, 0, 0.36, 0, 0.64, 0.01]),
  '~': g(0.72, [0.04, -0.3, 0.18, -0.42, 0.32, -0.3, 0.46, -0.18, 0.62, -0.3]),
  '→': g(1, [0.04, -0.4, 0.3, -0.5, 0.56, -0.36, 0.92, -0.42], [0.66, -0.7, 0.93, -0.42, 0.68, -0.12]),
}

const NEIGHBORS_8: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
]

const dynamicGlyphCache = new Map<string, GlyphDef | undefined>()
const CJK_RE = /[\u3040-\u9FFF\uAC00-\uD7A3]/u

function rasterizeCharToBinary128(ch: string): Uint8Array | undefined {
  let ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null
  if (typeof OffscreenCanvas !== 'undefined') {
    ctx = new OffscreenCanvas(128, 128).getContext('2d', { willReadFrequently: true })
  } else if (typeof document !== 'undefined') {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    ctx = c.getContext('2d', { willReadFrequently: true })
  }
  if (!ctx) return undefined
  ctx.clearRect(0, 0, 128, 128)
  ctx.fillStyle = '#000'
  ctx.font = '82px system-ui, "PingFang SC", "Hiragino Sans", "Noto Sans CJK SC", sans-serif'
  ctx.fillText(ch, 22, 94)
  const data = ctx.getImageData(0, 0, 128, 128).data
  const ink = new Uint8Array(128 * 128)
  let any = false
  for (let i = 0; i < 128 * 128; i++) {
    if (data[i * 4 + 3] > 110) {
      ink[i] = 1
      any = true
    }
  }
  if (!any) return undefined
  for (let k = 0; k < 128; k++) {
    ink[k] = 0
    ink[k * 128] = 0
    ink[127 * 128 + k] = 0
    ink[k * 128 + 127] = 0
  }
  return ink
}

function zhangSuenThin128(src: Uint8Array): Uint8Array {
  let cur = new Uint8Array(src)
  for (let iter = 0; iter < 40; iter++) {
    let changed = false
    for (let pass = 0; pass < 2; pass++) {
      const next = new Uint8Array(cur)
      for (let y = 1; y < 127; y++) {
        for (let x = 1; x < 127; x++) {
          const idx = y * 128 + x
          if (cur[idx] === 0) continue
          const p2 = cur[idx - 128]
          const p3 = cur[idx - 127]
          const p4 = cur[idx + 1]
          const p5 = cur[idx + 129]
          const p6 = cur[idx + 128]
          const p7 = cur[idx + 127]
          const p8 = cur[idx - 1]
          const p9 = cur[idx - 129]
          const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
          if (b < 2 || b > 6) continue
          const ring = [p2, p3, p4, p5, p6, p7, p8, p9]
          let transitions = 0
          for (let k = 0; k < 8; k++) {
            if (ring[k] === 0 && ring[(k + 1) & 7] === 1) transitions++
          }
          if (transitions !== 1) continue
          const cond =
            pass === 0
              ? p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0
              : p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0
          if (cond) {
            next[idx] = 0
            changed = true
          }
        }
      }
      cur = next
    }
    if (!changed) break
  }
  return cur
}

function rdpSimplify(indices: readonly number[], side: number, tol: number): number[] {
  if (indices.length <= 2) return [...indices]
  const a = indices[0]
  const b = indices[indices.length - 1]
  const ax = a % side
  const ay = Math.floor(a / side)
  const vx = (b % side) - ax
  const vy = Math.floor(b / side) - ay
  const len = Math.hypot(vx, vy)
  let maxDist = 0
  let maxIdx = 0
  for (let i = 1; i < indices.length - 1; i++) {
    const px = (indices[i] % side) - ax
    const py = Math.floor(indices[i] / side) - ay
    const d = len === 0 ? Math.hypot(px, py) : Math.abs(px * vy - py * vx) / len
    if (d > maxDist) {
      maxDist = d
      maxIdx = i
    }
  }
  if (maxDist > tol) {
    const left = rdpSimplify(indices.slice(0, maxIdx + 1), side, tol)
    const right = rdpSimplify(indices.slice(maxIdx), side, tol)
    return [...left.slice(0, -1), ...right]
  }
  return [a, b]
}

function skeletonizeChar(ch: string): GlyphDef | undefined {
  if (dynamicGlyphCache.has(ch)) return dynamicGlyphCache.get(ch)
  const bin = rasterizeCharToBinary128(ch)
  if (!bin) {
    dynamicGlyphCache.set(ch, undefined)
    return undefined
  }
  const thin = zhangSuenThin128(bin)
  const adj = new Map<number, number[]>()
  const pixels: number[] = []
  for (let i = 0; i < thin.length; i++) {
    if (thin[i] === 0) continue
    pixels.push(i)
    const nbs: number[] = []
    const vals = NEIGHBORS_8.map(([dx, dy]) => thin[i + dy * 128 + dx] ?? 0)
    for (let k = 0; k < 8; k++) {
      if (vals[k] === 0) continue
      const isDiag = k % 2 === 1
      if (isDiag && (vals[(k + 7) & 7] === 1 || vals[(k + 1) & 7] === 1)) continue
      nbs.push(i + NEIGHBORS_8[k][1] * 128 + NEIGHBORS_8[k][0])
    }
    adj.set(i, nbs)
  }

  const visitedEdges = new Set<string>()
  const paths: number[][] = []
  const orderedStarts = [
    ...pixels.filter((p) => (adj.get(p)?.length ?? 0) !== 2),
    ...pixels,
  ]
  for (const start of orderedStarts) {
    const nbs = adj.get(start) ?? []
    if (nbs.length === 0) {
      paths.push([start])
      continue
    }
    for (const next of nbs) {
      const key = start < next ? `${start}-${next}` : `${next}-${start}`
      if (visitedEdges.has(key)) continue
      visitedEdges.add(key)
      const chain = [start, next]
      let prev = start
      let cur = next
      while (true) {
        const curNbs = adj.get(cur) ?? []
        if (curNbs.length !== 2) break
        const nxt = curNbs[0] === prev ? curNbs[1] : curNbs[0]
        const eKey = cur < nxt ? `${cur}-${nxt}` : `${nxt}-${cur}`
        if (visitedEdges.has(eKey)) break
        visitedEdges.add(eKey)
        chain.push(nxt)
        prev = cur
        cur = nxt
      }
      if (chain.length > 6 || chain.length === 1) {
        paths.push(chain)
      }
    }
  }

  const scale = (CJK_RE.test(ch) ? 1.0 : 1.24) / 82
  const strokes = paths
    .map((p) =>
      rdpSimplify(p, 128, 1.8).flatMap((idx) => [
        ((idx % 128) - 22) * scale,
        (Math.floor(idx / 128) - 94) * scale,
      ]),
    )
    .filter((s) => s.length >= 2)

  const def = strokes.length > 0 ? { width: 1, strokes } : undefined
  dynamicGlyphCache.set(ch, def)
  return def
}

function lookupGlyph(ch: string): ParsedGlyph | undefined {
  const emoji = getCompiledEmoji(ch)
  if (emoji) {
    return { left: 0, width: (emoji.width / 200) * 1.15, strokes: [], emoji }
  }
  let def: GlyphDef | undefined = Object.hasOwn(LATIN_GLYPHS, ch)
    ? LATIN_GLYPHS[ch]
    : undefined
  if (!def) {
    const base = ch.normalize('NFD').charAt(0)
    if (Object.hasOwn(LATIN_GLYPHS, base)) def = LATIN_GLYPHS[base]
  }
  if (!def) def = skeletonizeChar(ch)
  if (!def) return undefined

  const strokes: Pt[][] = def.strokes.map((arr) => {
    const pts: Pt[] = []
    for (let i = 0; i + 1 < arr.length; i += 2) {
      pts.push({ x: arr[i], y: arr[i + 1] })
    }
    return pts
  })
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  for (const st of strokes) {
    for (const p of st) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
    }
  }
  if (!Number.isFinite(minX)) {
    return { left: 0, width: def.width, strokes: [] }
  }
  return { left: minX, width: Math.max(0.18, maxX - minX), strokes }
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

function segmentGraphemes(word: string): string[] {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(word), (s) => s.segment)
  }
  return Array.from(word)
}

interface LayoutBox {
  largest: number
  top: number
  right: number
}

const TEXT_LAYOUT_TEMPLATES: readonly LayoutBox[] = [
  { largest: 9.6, top: 0, right: 0 },
  { largest: 9.6, top: 8.7, right: 4 },
  { largest: 5.5, top: 0, right: 4 },
  { largest: 7.5, top: 0, right: 2 },
  { largest: 4.4, top: 0, right: 0 },
  { largest: 7.5, top: 8.7, right: 0 },
  { largest: 5.0, top: 8.7, right: 2 },
]

interface LineSlot {
  base: number
  left: number
  right: number
  words: ParsedGlyph[][]
}

const LETTER_GAP = 0.15
const ASCENDER = 0.95

function wordWidth(word: readonly ParsedGlyph[], em: number, half: number): number {
  let sum = -LETTER_GAP
  for (const gl of word) sum += gl.width + LETTER_GAP
  return sum * em + Math.max(0, word.length - 1) * half * 2
}

function spaceWidth(em: number, half: number): number {
  return 0.42 * em + half * 2
}

function strokeHalfWidth(em: number, isCjk: boolean): number {
  return Math.min(0.74, Math.max(0.25, em * (isCjk ? 0.058 : 0.084)))
}

function buildTextLines(
  qrSize: number,
  em: number,
  half: number,
  lineHeightRatio: number,
  box: LayoutBox,
): LineSlot[] {
  const firstBase = box.top + ASCENDER * em + half + 0.05
  const count = Math.floor((qrSize + 0.05 - half - firstBase) / (lineHeightRatio * em)) + 1
  const lines: LineSlot[] = []
  for (let idx = 0; idx < count; idx++) {
    const base = firstBase + idx * lineHeightRatio * em
    const topY = base - ASCENDER * em - half
    const botY = base + half
    const avoidAlign = qrSize > 21 && botY > qrSize - 9 && topY < qrSize - 4
    const rightBound =
      topY < 7.6 ? qrSize - 8.3 : avoidAlign ? qrSize - 9.4 : qrSize - box.right
    lines.push({
      base,
      left: 9.1 + half,
      right: rightBound - half,
      words: [],
    })
  }
  return lines
}

function packWordsIntoLines(
  paragraphs: readonly ParsedGlyph[][][],
  lines: LineSlot[],
  em: number,
  half: number,
  allowBreak: boolean,
): boolean {
  let lineIdx = 0
  let used = 0
  const sp = spaceWidth(em, half)

  const placeWord = (word: ParsedGlyph[]): boolean => {
    while (lineIdx < lines.length) {
      const line = lines[lineIdx]
      const gap = used === 0 ? 0 : sp
      const avail = line.right - line.left - used - gap
      const w = wordWidth(word, em, half)
      if (w <= avail) {
        line.words.push(word)
        used += gap + w
        return true
      }
      if (!allowBreak || used > 0) {
        lineIdx++
        used = 0
        continue
      }
      // Break word across lines
      let fit = 0
      for (let k = word.length; k > 0; k--) {
        if (wordWidth(word.slice(0, k), em, half) <= avail) {
          fit = k
          break
        }
      }
      if (fit === 0) {
        lineIdx++
        used = 0
        continue
      }
      line.words.push(word.slice(0, fit))
      lineIdx++
      used = 0
      word = word.slice(fit)
    }
    return false
  }

  for (let p = 0; p < paragraphs.length; p++) {
    if (p > 0) {
      lineIdx++
      used = 0
    }
    for (const word of paragraphs[p]) {
      if (!placeWord(word)) return false
    }
  }
  return true
}

function layoutHandwrittenText(
  rawText: string,
  qrSize: number,
  box: LayoutBox,
  rng: () => number,
): { em: number; isBroken: boolean; inks: InkStroke[]; typed: Omit<PlacedSticker, 'cells' | 'isTyped'>[] } | null {
  const cleaned = rawText
    .replaceAll(/[‘’]/g, "'")
    .replaceAll(/[“”]/g, '"')
    .replaceAll(/[–—]/g, '-')
    .replaceAll('…', '...')
  const paragraphs = cleaned
    .split('\n')
    .map((line) =>
      line
        .split(/\s+/)
        .filter(Boolean)
        .flatMap((token) => {
          const glyphs = segmentGraphemes(token)
            .map(lookupGlyph)
            .filter((x): x is ParsedGlyph => Boolean(x))
          // Split CJK runs into individual breakable tokens for clean wrapping
          if (CJK_RE.test(token) && glyphs.length > 1) {
            return glyphs.map((gl) => [gl])
          }
          return glyphs.length > 0 ? [glyphs] : []
        }),
    )
    .filter((p) => p.length > 0)

  if (paragraphs.length === 0) {
    return { em: 5, isBroken: false, inks: [], typed: [] }
  }

  const isCjk = CJK_RE.test(cleaned)
  for (const allowBreak of [false, true]) {
    const minEm = allowBreak ? 2.5 : 3.2
    const steps = Math.max(1, Math.ceil((box.largest - minEm) / 0.15))
    for (let s = 0; s < steps; s++) {
      const em = box.largest - s * 0.15
      const half = strokeHalfWidth(em, isCjk)
      const validGrids: LineSlot[][] = []
      for (let lh = 0; lh < 12; lh++) {
        const lines = buildTextLines(qrSize, em, half, 1.2 + lh * 0.04, box)
        if (lines.length > 0 && packWordsIntoLines(paragraphs, lines, em, half, allowBreak)) {
          validGrids.push(lines)
        }
      }
      if (validGrids.length > 0) {
        const chosen = validGrids[Math.floor(validGrids.length * (0.6 + rng() * 0.39))]
        const inks: InkStroke[] = []
        const typed: Omit<PlacedSticker, 'cells' | 'isTyped'>[] = []
        let letterId = 0
        const sp = spaceWidth(em, half)

        for (const line of chosen) {
          const totalGlyphs = line.words.reduce((acc, w) => acc + w.length, 0)
          const rawLineW = line.words.reduce(
            (acc, w) => acc + wordWidth(w, em, half) + sp,
            -sp,
          )
          const extraSpace = Math.max(0, line.right - line.left - rawLineW)
          const tracking = Math.min(em * 0.07, extraSpace / Math.max(1, totalGlyphs - 1))
          let cursor = line.left

          for (const word of line.words) {
            for (const gl of word) {
              if (gl.emoji) {
                typed.push({
                  emoji: gl.emoji,
                  size: em * 1.15,
                  turn: jitter(rng, 0.08),
                  x: cursor + (gl.width * em) / 2,
                  y: line.base - 0.4 * em,
                })
              } else {
                const angle = jitter(rng, 0.07)
                const dy = jitter(rng, 0.03)
                const scaleY = 1 + jitter(rng, 0.06)
                const ca = Math.cos(angle)
                const sa = Math.sin(angle)
                const midX = gl.width / 2
                for (const st of gl.strokes) {
                  const pts = st.map((p) => {
                    const lx = p.x - gl.left - midX + jitter(rng, 0.012)
                    const ly = (p.y + 0.3) * scaleY + jitter(rng, 0.012)
                    return {
                      x: cursor + (midX + lx * ca - ly * sa) * em,
                      y: line.base + (-0.3 + dy + lx * sa + ly * ca) * em,
                    }
                  })
                  inks.push({
                    letter: letterId,
                    half,
                    points: sampleCatmull(pts, 0.18),
                  })
                }
              }
              cursor += (gl.width + LETTER_GAP) * em + half * 2 + tracking
              letterId++
            }
            cursor += sp - LETTER_GAP * em - half * 2 + tracking
          }
        }
        return { em, isBroken: allowBreak, inks, typed }
      }
    }
  }
  return null
}

/* ============================================================================
 * 6. INK DISTANCE FIELD, LETTER NUDGING & GAUSSIAN STROKE WARPING
 * ========================================================================== */

const WHITE_MARGIN = 0.16
const BLACK_MARGIN = 0.1
const STROKE_PENALTY_GAIN = 2.6
const DEFAULT_HALF = 0.27
const NUDGE_STEPS = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45] as const

interface InkField {
  distance: Float32Array
  half: Float32Array
  hits: Uint8Array
}

function buildInkField(inks: readonly InkStroke[], qrSize: number): InkField {
  const n = qrSize * qrSize
  const distance = new Float32Array(n).fill(99)
  const half = new Float32Array(n).fill(DEFAULT_HALF)
  const octantSeen = new Uint8Array(n * 8)
  const hits = new Uint8Array(n)

  for (const stroke of inks) {
    for (const pt of stroke.points) {
      const r0 = Math.floor(pt.y)
      const c0 = Math.floor(pt.x)
      for (let dr = -2; dr <= 2; dr++) {
        const rr = r0 + dr
        if (rr < 0 || rr >= qrSize) continue
        for (let dc = -2; dc <= 2; dc++) {
          const cc = c0 + dc
          if (cc < 0 || cc >= qrSize) continue
          const idx = rr * qrSize + cc
          const dx = pt.x - cc - 0.5
          const dy = pt.y - rr - 0.5
          const dist = Math.hypot(dx, dy)
          if (dist < 2) {
            const oct = (dx > 0 ? 4 : 0) + (dy > 0 ? 2 : 0) + (Math.abs(dx) > Math.abs(dy) ? 1 : 0)
            const seenIdx = idx * 8 + oct
            if (octantSeen[seenIdx] === 0) {
              octantSeen[seenIdx] = 1
              hits[idx]++
            }
          }
          if (dist < distance[idx]) {
            distance[idx] = dist
            half[idx] = stroke.half
          }
        }
      }
    }
  }
  return { distance, half, hits }
}

function whiteCost(dist: number, half: number): number {
  return Math.max(0, half + WHITE_MARGIN - dist) * STROKE_PENALTY_GAIN
}

function blackCost(dist: number, half: number): number {
  return Math.max(0, dist - (half - BLACK_MARGIN)) * STROKE_PENALTY_GAIN
}

function fieldToPreferences(field: InkField, qrSize: number): ModulePreference[] {
  const n = qrSize * qrSize
  const prefs = new Array<ModulePreference>(n)
  for (let i = 0; i < n; i++) {
    const d = field.distance[i]
    const h = field.half[i]
    const wCost = whiteCost(d, h)
    const gap = d - h
    const hCount = field.hits[i]
    const cap = gap < 0.55 ? 0.9 + hCount * 0.18 : gap < 1.5 ? 0.5 + hCount * 0.12 : 0.3
    const bCost = Math.min(blackCost(d, h), cap)
    prefs[i] = {
      module: i,
      dark: bCost < wCost,
      weight: Math.abs(bCost - wCost),
    }
  }
  return prefs
}

function groupByLetter(inks: readonly InkStroke[]): InkStroke[][] {
  const map = new Map<number, InkStroke[]>()
  for (const s of inks) {
    let arr = map.get(s.letter)
    if (!arr) {
      arr = []
      map.set(s.letter, arr)
    }
    arr.push(s)
  }
  return [...map.values()]
}

function nudgeLettersAgainstFixed(
  inks: readonly InkStroke[],
  fixedMap: Int8Array,
  qrSize: number,
): InkStroke[] {
  const groups = groupByLetter(inks)
  const boxes = groups.map((gStrokes) => {
    const h = gStrokes[0]?.half ?? DEFAULT_HALF
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const s of gStrokes) {
      for (const p of s.points) {
        if (p.x < x0) x0 = p.x
        if (p.x > x1) x1 = p.x
        if (p.y < y0) y0 = p.y
        if (p.y > y1) y1 = p.y
      }
    }
    return { x0: x0 - h, x1: x1 + h, y0: y0 - h, y1: y1 + h }
  })

  const out: InkStroke[] = []
  for (let gi = 0; gi < groups.length; gi++) {
    const gStrokes = groups[gi]
    const h = gStrokes[0]?.half ?? DEFAULT_HALF
    const pts = gStrokes.flatMap((s) => s.points)
    const box = boxes[gi]
    const neighbors = boxes.filter((other, idx) => {
      if (idx === gi) return false
      const across = Math.min(box.x1, other.x1) - Math.max(box.x0, other.x0)
      const down = Math.min(box.y1, other.y1) - Math.max(box.y0, other.y0)
      return Math.min(across, down) > -1.5
    })

    const evalShift = (dx: number, dy: number): number => {
      const distMap = new Map<number, number>()
      for (const p of pts) {
        const px = p.x + dx
        const py = p.y + dy
        const c0 = Math.floor(px)
        const r0 = Math.floor(py)
        for (let dr = -1; dr <= 1; dr++) {
          const rr = r0 + dr
          if (rr < 0 || rr >= qrSize) continue
          for (let dc = -1; dc <= 1; dc++) {
            const cc = c0 + dc
            if (cc < 0 || cc >= qrSize) continue
            const idx = rr * qrSize + cc
            if (fixedMap[idx] === -1) continue
            const d = Math.hypot(px - cc - 0.5, py - rr - 0.5)
            if (d < (distMap.get(idx) ?? 99)) distMap.set(idx, d)
          }
        }
      }
      let cost = Math.hypot(dx, dy) * 0.45
      for (const [idx, d] of distMap) {
        const f = fixedMap[idx]
        if (f === 0) cost += whiteCost(d, h)
        else if (f === 2) cost += Math.max(0, h + 0.75 - d) * STROKE_PENALTY_GAIN
        else cost += Math.min(blackCost(d, h), 0.8)
      }
      for (const nb of neighbors) {
        const across = Math.min(box.x1 + dx, nb.x1) - Math.max(box.x0 + dx, nb.x0)
        const down = Math.min(box.y1 + dy, nb.y1) - Math.max(box.y0 + dy, nb.y0)
        cost += Math.max(0, Math.min(across + 0.3, down + 0.1)) * 3
      }
      return cost
    }

    let bestCost = evalShift(0, 0)
    let bestDx = 0
    let bestDy = 0
    if (bestCost >= 0.05) {
      for (const dx of NUDGE_STEPS) {
        for (const dy of NUDGE_STEPS) {
          const c = evalShift(dx, dy)
          if (c < bestCost) {
            bestCost = c
            bestDx = dx
            bestDy = dy
          }
        }
      }
    }

    boxes[gi] = {
      x0: box.x0 + bestDx,
      x1: box.x1 + bestDx,
      y0: box.y0 + bestDy,
      y1: box.y1 + bestDy,
    }
    for (const s of gStrokes) {
      out.push({
        ...s,
        points: s.points.map((p) => ({ x: p.x + bestDx, y: p.y + bestDy })),
      })
    }
  }
  return out
}

function warpStrokesToDark(
  inks: readonly InkStroke[],
  dark: Uint8Array,
  qrSize: number,
): InkStroke[] {
  const groups = groupByLetter(inks)
  const fields = groups.map((gStrokes) => buildInkField(gStrokes, qrSize).distance)
  const result: InkStroke[] = []

  for (let gi = 0; gi < groups.length; gi++) {
    let cur = groups[gi]
    const h = cur[0]?.half ?? DEFAULT_HALF
    const dist = fields[gi]
    const reach = h + 0.3

    // Own black modules closest to this letter
    const targetBlacks: number[] = []
    for (let m = 0; m < qrSize * qrSize; m++) {
      if (dark[m] !== 1 || dist[m] >= reach) continue
      let closest = true
      for (let oi = 0; oi < fields.length; oi++) {
        if (oi !== gi && fields[oi][m] < dist[m]) {
          closest = false
          break
        }
      }
      if (closest) targetBlacks.push(m)
    }

    for (let iter = 0; iter < 60; iter++) {
      const allPts = cur.flatMap((s) => s.points)
      const pulls: WarpPull[] = []

      // Repel from nearby white modules
      for (const p of allPts) {
        const c0 = Math.floor(p.x)
        const r0 = Math.floor(p.y)
        for (let dr = -1; dr <= 1; dr++) {
          const rr = r0 + dr
          if (rr < 0 || rr >= qrSize) continue
          for (let dc = -1; dc <= 1; dc++) {
            const cc = c0 + dc
            if (cc < 0 || cc >= qrSize) continue
            if (dark[rr * qrSize + cc] !== 0) continue
            const dx = p.x - cc - 0.5
            const dy = p.y - rr - 0.5
            const d = Math.max(0.03, Math.hypot(dx, dy))
            const minClear = h + WHITE_MARGIN
            if (d < minClear - 0.01) {
              const push = (minClear - d) / d
              pulls.push({ x: p.x, y: p.y, dx: dx * push, dy: dy * push })
            }
          }
        }
      }

      // Gently pull toward owned black modules
      for (const mod of targetBlacks) {
        const mx = (mod % qrSize) + 0.5
        const my = Math.floor(mod / qrSize) + 0.5
        let bestD = 99
        let bx = 0
        let by = 0
        for (const p of allPts) {
          const d = Math.hypot(p.x - mx, p.y - my)
          if (d < bestD) {
            bestD = d
            bx = p.x
            by = p.y
          }
        }
        const maxReach = h - BLACK_MARGIN
        if (bestD - maxReach > 0.01 && bestD > 0.001) {
          const pull = (bestD - maxReach) / bestD
          pulls.push({ x: bx, y: by, dx: (mx - bx) * pull, dy: (my - by) * pull })
        }
      }

      if (pulls.length === 0) break
      cur = cur.map((s) => ({
        ...s,
        points: s.points.map((p) => applyGaussianWarp(p, pulls, 0.75)),
      }))
    }
    result.push(...cur)
  }

  return result
}

/* ============================================================================
 * 7. MULTI-SCALE STICKER PACKING + JOINT GF(2) REWEIGHTING + FINAL COMPOSITION
 * ========================================================================== */

const HERO_SIZES = [8.4, 7.4, 6.4, 5.4] as const
const FILLER_TIERS: ReadonlyArray<{ least: number; sizes: readonly number[]; allowRepeat: boolean }> = [
  { least: 0.03, sizes: [5.0, 4.4, 3.8, 3.3], allowRepeat: false },
  { least: 0.1, sizes: [2.8, 2.3], allowRepeat: false },
  { least: 0.1, sizes: [1.9, 1.5], allowRepeat: true },
]
const STICKER_TURNS = [-0.17, 0, 0.17] as const
const HALF_SHIFTS = [0, 0.5] as const
const FILLER_TOL = { clashes: 0, flaws: 0.12 }
const HERO_TOL = { clashes: 1, flaws: 0.22 }
const STICKER_INK_SPLIT = 0.4

interface StickerTemplate {
  emoji: CompiledEmoji
  size: number
  turn: number
  x: number
  y: number
  offsets: number[]
  effects: Float32Array
}

function cellAffinityWeights(ink: number, firm: number): [number, number, number, number] {
  // index 0 = blocked, 1 = white QR cell, 2 = black QR cell, 3 = free padding cell
  return [
    0,
    ink < 0.1 ? 0.05 : -ink * (0.3 + firm * 2.4),
    ink - (1 - ink) * (0.2 + firm),
    0.25,
  ]
}

function scoreCellsAgainstGrid(cells: readonly StickerCell[], grid: Uint8Array): number {
  let score = 0
  for (const { module, ink, firm } of cells) {
    const state = grid[module] ?? 0
    if (state === 0) score -= 3
    else score += cellAffinityWeights(ink, firm)[state]
  }
  return score
}

const templateCache = new Map<string, StickerTemplate[]>()

function getStickerTemplates(
  char: string,
  size: number,
  turn: number,
  paddedStride: number,
): StickerTemplate[] {
  const key = `${char}|${size}|${turn}|${paddedStride}`
  const cached = templateCache.get(key)
  if (cached) return cached
  const emoji = getCompiledEmoji(char)
  if (!emoji) return []

  const variants: StickerTemplate[] = []
  for (const ox of HALF_SHIFTS) {
    for (const oy of HALF_SHIFTS) {
      const entries: Array<{ offset: number; eff: [number, number, number, number]; worth: number }> = []
      forEachStickerFootprint({ emoji, size, turn, x: ox, y: oy }, (r, c, ink, firm) => {
        const eff = cellAffinityWeights(ink, firm)
        entries.push({
          offset: r * paddedStride + c,
          eff,
          worth: Math.abs(eff[1] - eff[2]),
        })
      })
      entries.sort((a, b) => b.worth - a.worth)
      const effects = new Float32Array(entries.length * 4)
      const offsets = new Array<number>(entries.length)
      for (let i = 0; i < entries.length; i++) {
        offsets[i] = entries[i].offset
        effects.set(entries[i].eff, i * 4)
      }
      variants.push({ emoji, size, turn, x: ox, y: oy, offsets, effects })
    }
  }
  if (templateCache.size > 4000) templateCache.clear()
  templateCache.set(key, variants)
  return variants
}

function padGridWithBorder(grid: Uint8Array, qrSize: number): Uint8Array {
  const stride = qrSize + 10
  const padded = new Uint8Array(stride * stride)
  for (let r = -1; r <= qrSize; r++) {
    for (let c = -1; c <= qrSize; c++) {
      const isQuietRing = r < 0 || c < 0 || r === qrSize || c === qrSize
      padded[(r + 5) * stride + (c + 5)] = isQuietRing ? 1 : grid[r * qrSize + c]
    }
  }
  return padded
}

function distanceTransform4(padded: Uint8Array, stride: number): Uint8Array {
  const dist = new Uint8Array(padded.length)
  let active: number[] = []
  for (let i = 0; i < padded.length; i++) {
    if (padded[i] !== 0) {
      dist[i] = 1
      active.push(i)
    }
  }
  for (let level = 1; level < 4; level++) {
    const next: number[] = []
    for (const idx of active) {
      let ok = true
      for (const [dx, dy] of NEIGHBORS_8) {
        if ((dist[idx + dy * stride + dx] ?? 0) < level) {
          ok = false
          break
        }
      }
      if (ok) next.push(idx)
    }
    for (const idx of next) dist[idx] = level + 1
    active = next
  }
  return dist
}

function packStickersIntoGrid(
  openGrid: Uint8Array,
  qrSize: number,
  opts: {
    sizes: readonly number[]
    least: number
    share: number
    budget?: number
    dark?: Uint8Array
  },
  usedChars: Set<string>,
  rng: () => number,
): PlacedSticker[] {
  const stride = qrSize + 10
  const padded = padGridWithBorder(openGrid, qrSize)
  const dist = distanceTransform4(padded, stride)

  const pool: Array<{ char: string; luck: number; turn: number }> = []
  for (const char of EMOJI_KEYS) {
    if (rng() < opts.share && !usedChars.has(char)) {
      pool.push({
        char,
        luck: 1 - rng() * 0.6,
        turn: STICKER_TURNS[Math.floor(rng() * STICKER_TURNS.length)],
      })
    }
  }

  const candidates: Array<{ pos: number; score: number; tpl: StickerTemplate }> = []
  for (const sz of opts.sizes) {
    const minDist = Math.min(4, Math.floor(sz * 0.4))
    const pockets: number[] = []
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] >= minDist) pockets.push(i)
    }
    if (pockets.length === 0) continue

    for (const { char, luck, turn } of pool) {
      const tpls = getStickerTemplates(char, sz, turn, stride)
      for (const tpl of tpls) {
        const count = tpl.offsets.length
        if (count === 0) continue
        const factor = luck / Math.sqrt(count)
        for (const pos of pockets) {
          let sum = 0
          let valid = true
          for (let k = 0; k < count; k++) {
            const state = padded[pos + tpl.offsets[k]] ?? 0
            if (state === 0 || sum < -1.6) {
              valid = false
              break
            }
            sum += tpl.effects[k * 4 + state]
          }
          if (valid && sum > opts.least * count) {
            candidates.push({ pos, score: sum * factor, tpl })
          }
        }
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score)

  let budget = opts.budget ?? Number.POSITIVE_INFINITY
  const placed: PlacedSticker[] = []

  for (const { pos, tpl } of candidates) {
    const count = tpl.offsets.length
    if (count > budget || usedChars.has(tpl.emoji.char)) continue
    let stillFree = true
    for (let k = 0; k < count; k++) {
      if (padded[pos + tpl.offsets[k]] === 0) {
        stillFree = false
        break
      }
    }
    if (!stillFree) continue

    const base = {
      emoji: tpl.emoji,
      size: tpl.size,
      turn: tpl.turn,
      x: (pos % stride) - 5 + tpl.x,
      y: Math.floor(pos / stride) - 5 + tpl.y,
      isTyped: false,
    }
    const rawSticker: PlacedSticker = {
      ...base,
      cells: sampleStickerCells(base, qrSize),
    }
    const finalSticker = opts.dark
      ? morphStickerToDark(rawSticker, opts.dark, qrSize, 6)
      : rawSticker

    if (opts.dark && !stickerPassesTolerance(finalSticker, opts.dark, qrSize, FILLER_TOL)) {
      continue
    }

    for (let k = 0; k < count; k++) padded[pos + tpl.offsets[k]] = 0
    for (const cell of finalSticker.cells) openGrid[cell.module] = 0
    usedChars.add(tpl.emoji.char)
    budget -= count
    placed.push(finalSticker)
  }

  return placed
}

function stickerCellToPref(cell: StickerCell, isTyped: boolean): ModulePreference {
  const dark = cell.ink > STICKER_INK_SPLIT
  const lightGain = 0.4 + cell.firm * (isTyped ? 1.2 : 0.9)
  return {
    module: cell.module,
    dark,
    weight: (Math.abs(cell.ink - STICKER_INK_SPLIT) / 0.6) * (dark ? 0.7 + cell.firm * 2 : lightGain),
  }
}

function solveJointWithReweight(
  board: QartBoard,
  mask: number,
  stickers: readonly PlacedSticker[],
  textPrefs: readonly ModulePreference[],
  extraWeights: Float32Array,
  rounds: number,
): QartSolution {
  const combined = [...textPrefs]
  for (const s of stickers) {
    for (const cell of s.cells) {
      combined[cell.module] = stickerCellToPref(cell, s.isTyped)
    }
  }
  const weighted = combined.map((p) => ({
    ...p,
    weight: p.weight + (extraWeights[p.module] ?? 0),
  }))
  const sol = solveQart(board, weighted, [mask])
  if (rounds === 0) return sol

  const clashes: StickerCell[] = []
  let whiteClashes = 0
  for (const s of stickers) {
    const morphed = morphStickerToDark(s, sol.dark, board.size, 6)
    for (const cell of morphed.cells) {
      const bad = sol.dark[cell.module] === 1 ? cell.ink < 0.6 : cell.ink > 0.35
      if (bad) {
        clashes.push(cell)
        if (sol.dark[cell.module] === 0) whiteClashes++
      }
    }
  }
  if (whiteClashes < 2) return sol
  for (const cell of clashes) {
    extraWeights[cell.module] += sol.dark[cell.module] === 1 ? 0.3 : 1.0
  }
  return solveJointWithReweight(board, mask, stickers, textPrefs, extraWeights, rounds - 1)
}

function settleHeroStickers(
  board: QartBoard,
  mask: number,
  stickers: PlacedSticker[],
  textPrefs: readonly ModulePreference[],
  rng: () => number,
): { solution: QartSolution; stickers: PlacedSticker[] } {
  const { size } = board
  const sol = solveJointWithReweight(board, mask, stickers, textPrefs, new Float32Array(size * size), 3)
  const darkGrid = new Uint8Array(size * size)
  for (let i = 0; i < darkGrid.length; i++) darkGrid[i] = 1 + sol.dark[i]
  const scorer = (cells: readonly StickerCell[]) => scoreCellsAgainstGrid(cells, darkGrid)

  const refined = stickers.map((s) =>
    morphStickerToDark(refineStickerPose(s, scorer, size, 40, rng), sol.dark, size, 6),
  )
  const kept = stickers.filter((_, idx) => {
    const r = refined[idx]
    return r.isTyped || stickerPassesTolerance(r, sol.dark, size, HERO_TOL)
  })
  if (kept.length === stickers.length) {
    return { solution: sol, stickers: refined }
  }
  return settleHeroStickers(board, mask, kept, textPrefs, rng)
}

/* ============================================================================
 * 8. 1x1 MICRO-SILHOUETTES FOR REMAINING UNCOVERED DARK MODULES
 * ========================================================================== */

const MICRO_PATHS: readonly string[] = [
  // Heart
  'M0 44Q-50 8-48-16-46-42-22-42-6-42 0-26 6-42 22-42 46-42 48-16 50 8 0 44z',
  // 5-point star
  'M0 -47L15 -17L48 -12L24 11L29 43L0 28L-29 43L-24 11L-48 -12L-15 -17z',
  // Cat head
  'M-38-46L-14-28Q0-32 14-28L38-46Q46-12 41 8 32 40 0 40-32 40-41 8-46-12-38-46z',
  // Bunny head
  'M-26-50Q-10-50-8-20 0-22 8-20 10-50 26-50 34-30 25-11 38 4 34 22 26 46 0 46-26 46-34 22-38 4-25-11-34-30-26-50z',
  // Bear head
  'M-11 -28a17 17 0 1 0 -34 0a17 17 0 1 0 34 0zM45 -28a17 17 0 1 0 -34 0a17 17 0 1 0 34 0zM40 4a40 40 0 1 0 -80 0a40 40 0 1 0 80 0z',
  // Ghost
  'M-35 44V-8Q-35-46 0-46 35-46 35-8V44L18 30 0 44-18 30z',
  // Fish
  'M-48 0Q-18-38 16-8L46-30Q36 0 46 30L16 8Q-18 38-48 0z',
  // Cloud
  'M-28 30Q-48 28-47 8-45-10-28-10-24-38 2-36 24-34 27-12 47-12 47 9 46 30 26 30z',
  // Drop
  'M0-50Q36-8 36 13 35 46 0 46-35 46-36 13-36-8 0-50z',
  // House
  'M0-46L48-4H35V42H-35V-4H-48z',
  // Mushroom
  'M-47 4Q-46-44 0-44 46-44 47 4 46 13 36 13H18L23 42Q0 50-23 42L-18 13H-36Q-46 13-47 4z',
  // Flower
  'M21 -26a21 21 0 1 0 -42 0a21 21 0 1 0 42 0zM46 -8a21 21 0 1 0 -42 0a21 21 0 1 0 42 0zM36 21a21 21 0 1 0 -42 0a21 21 0 1 0 42 0zM6 21a21 21 0 1 0 -42 0a21 21 0 1 0 42 0zM-4 -8a21 21 0 1 0 -42 0a21 21 0 1 0 42 0zM16 0a16 16 0 1 0 -32 0a16 16 0 1 0 32 0z',
  // 4-point sparkle
  'M0-52Q12-12 52 0 12 12 0 52-12 12-52 0-12-12 0-52z',
  // Lightning bolt
  'M12-52L-34 9H-7L-14 52 34-12H7z',
  // Crown
  'M-46-34L-21-8 0-44 21-8 46-34 37 36H-37z',
  // Pine tree
  'M0-52L27-14H16L40 22H10V48H-10V22H-40L-16-14H-27z',
  // Diamond
  'M-28-36H28L49-8 0 46-49-8z',
]

function buildTransform(x: number, y: number, turnRad: number, scale: number): string {
  const deg = ((turnRad * 180) / Math.PI).toFixed(1)
  return `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg}) scale(${scale.toFixed(4)})`
}

/* ============================================================================
 * 9. FULL GENERATOR PIPELINE (CANDIDATE LAYOUTS -> HERO -> FILL -> SVG PATHS)
 * ========================================================================== */

interface TextCandidate {
  board: QartBoard
  inks: InkStroke[]
  typed: Omit<PlacedSticker, 'cells' | 'isTyped'>[]
  mask: number
  score: number
}

function tryTextCandidate(
  board: QartBoard,
  text: string,
  box: LayoutBox,
  rng: () => number,
): TextCandidate | null {
  const laid = layoutHandwrittenText(text, board.size, box, rng)
  if (!laid) return null
  const sol1 = solveQart(board, fieldToPreferences(buildInkField(laid.inks, board.size), board.size))
  const nudged = nudgeLettersAgainstFixed(
    laid.inks,
    buildMaskConstraintMap(board, sol1.mask),
    board.size,
  )
  const sol2 = solveQart(
    board,
    fieldToPreferences(buildInkField(nudged, board.size), board.size),
    [sol1.mask],
  )
  const score =
    sol2.loss +
    (laid.isBroken ? 90 : 0) +
    board.version * 3 -
    Math.min(laid.em / board.size, 0.18) * 400 +
    Math.max(0, 3.4 - laid.em) * 20

  return {
    board,
    inks: nudged,
    typed: laid.typed,
    mask: sol2.mask,
    score,
  }
}

function completeComposition(cand: TextCandidate, rng: () => number) {
  const { board, mask } = cand
  const { size, capacity, slots } = board
  const textField = buildInkField(cand.inks, size)
  const fixedMap = buildMaskConstraintMap(board, mask)

  const openGrid = new Uint8Array(size * size)
  for (let i = 0; i < size * size; i++) {
    const clear = textField.distance[i] - textField.half[i]
    const f = fixedMap[i]
    if (f === 2 || clear < 0.5) openGrid[i] = 0
    else if (f === -1) openGrid[i] = 3
    else if (f === 1) openGrid[i] = 2
    else openGrid[i] = 1
  }

  // Inline emojis typed inside user text
  const typedStickers: PlacedSticker[] = cand.typed.map((ts) => {
    const cells = sampleStickerCells(ts, size).filter((c) => openGrid[c.module] !== 0)
    for (const c of cells) openGrid[c.module] = 0
    return { ...ts, cells, isTyped: true }
  })

  const usedChars = new Set(typedStickers.map((s) => s.emoji.char))
  const parityBits = capacity.parity * capacity.blocks * 8
  let freeOpenCount = 0
  for (let i = 0; i < size * size; i++) {
    if (fixedMap[i] === -1 && textField.distance[i] - textField.half[i] >= 1) freeOpenCount++
  }
  const heroBudget = Math.max(60, freeOpenCount - parityBits)

  const heroStickers = packStickersIntoGrid(
    new Uint8Array(openGrid),
    size,
    { budget: heroBudget, least: 0.12, share: 0.16, sizes: HERO_SIZES },
    usedChars,
    rng,
  )

  const { solution, stickers: settledHeroes } = settleHeroStickers(
    board,
    mask,
    [...typedStickers, ...heroStickers],
    fieldToPreferences(textField, size),
    rng,
  )

  const { code, dark } = solution
  const fillGrid = new Uint8Array(size * size)
  for (let i = 0; i < size * size; i++) {
    fillGrid[i] = openGrid[i] === 0 ? 0 : 1 + dark[i]
  }
  for (const s of settledHeroes) {
    for (const c of s.cells) fillGrid[c.module] = 0
  }

  const fillerStickers: PlacedSticker[] = []
  for (const tier of FILLER_TIERS) {
    const tierPlaced = packStickersIntoGrid(
      fillGrid,
      size,
      { least: tier.least, sizes: tier.sizes, dark, share: 0.72 },
      tier.allowRepeat ? new Set<string>() : usedChars,
      rng,
    )
    fillerStickers.push(...tierPlaced)
  }

  const allStickers = [...settledHeroes, ...fillerStickers].map((s) =>
    evaluatePreciseStickerCells(s, size),
  )

  const warpedInks = warpStrokesToDark(cand.inks, dark, size)
  const warpedField = buildInkField(warpedInks, size)

  // Compute rendered module ink coverage
  const looks = new Float32Array(size * size)
  for (let i = 0; i < size * size; i++) {
    const clear = warpedField.distance[i] - warpedField.half[i]
    looks[i] = clear < (code[i] === 1 ? -0.08 : 0.04) ? 1 : 0
  }
  for (const s of allStickers) {
    for (const cell of s.cells) {
      if (cell.ink > looks[cell.module]) looks[cell.module] = cell.ink
    }
  }

  // Tight zones near text or stickers get small organic dots instead of micro-silhouettes
  const tight = new Set<number>()
  for (let i = 0; i < size * size; i++) {
    if (warpedField.distance[i] - warpedField.half[i] < 0.42) tight.add(i)
  }
  for (const s of allStickers) {
    for (const cell of s.cells) tight.add(cell.module)
  }

  // Evaluate RS risk + identify marks (uncovered black) & bites (accidentally covered white)
  const brokenCws = new Set<number>()
  for (let i = 0; i < size * size; i++) {
    const cw = slots[i]
    if (cw === -1) continue
    const looksDark = looks[i] > INK_DARK_THRESH
    const isErr = code[i] === 0 ? looksDark : dark[i] === 0 && tight.has(i) && !looksDark
    if (isErr) brokenCws.add(cw)
  }

  let maxBlockErr = 0
  for (let b = 0; b < capacity.blocks; b++) {
    let cnt = 0
    for (const cw of brokenCws) {
      if (cw % capacity.blocks === b) cnt++
    }
    if (cnt > maxBlockErr) maxBlockErr = cnt
  }

  const strips = formatStripCoords(size)
  let minFormatErr = 99
  for (let copyIdx = 0; copyIdx < 2; copyIdx++) {
    let err = 0
    for (const pair of strips) {
      const [r, c] = pair[copyIdx]
      const mod = r * size + c
      if (code[mod] === 0 && looks[mod] > INK_DARK_THRESH) err++
    }
    if (err < minFormatErr) minFormatErr = err
  }

  const risk = Math.max(
    maxBlockErr / Math.max(1, Math.floor(capacity.parity / 2)),
    minFormatErr / 3,
  )

  const marks: number[] = []
  const bites: number[] = []
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size)
    const c = i % size
    const looksDark = looks[i] > INK_DARK_THRESH
    if (code[i] === 1 && !looksDark && !brokenCws.has(slots[i]) && !isFinderOrAlignmentCell(r, c, size)) {
      marks.push(i)
    } else if (code[i] === 0 && !looksDark && looks[i] > 0.3) {
      bites.push(i)
    }
  }

  const totalScore = cand.score + risk * risk * 120 + marks.length
  return {
    board,
    mask,
    risk,
    score: totalScore,
    inks: warpedInks,
    stickers: allStickers,
    marks,
    bites,
    tight,
  }
}

function assembleDoodleArt(res: ReturnType<typeof completeComposition>): DoodleQrArt {
  const { size, version } = res.board
  const rng = makeRng(res.marks.length * 7919 + size)
  const paths: DoodleSvgPath[] = []

  // Rounded Finders (3)
  const addFinder = (x: number, y: number) => {
    paths.push({
      d: roundedSquarePath(x, y, 7, 0.75) + roundedSquarePath(x + 1, y + 1, 5, 0.5),
      fillRule: 'evenodd',
    })
    paths.push({ d: roundedSquarePath(x + 2, y + 2, 3, 0.5) })
  }
  addFinder(0, 0)
  addFinder(size - 7, 0)
  addFinder(0, size - 7)

  // Rounded Alignment eye
  const al = size - 9
  paths.push({
    d: roundedSquarePath(al, al, 5, 0.6) + roundedSquarePath(al + 1, al + 1, 3, 0.4),
    fillRule: 'evenodd',
  })
  paths.push({ d: roundedSquarePath(al + 2, al + 2, 1, 0.3) })

  // Morphed Noto Emoji Stickers
  for (const s of res.stickers) {
    paths.push({
      transform: `${buildTransform(s.x, s.y, s.turn, s.size / 200)} translate(-100 -100)`,
      d: serializeEmojiPath(s.emoji),
    })
  }

  // Subtle paper cutouts where strictly needed for white module centers
  for (const mod of res.bites) {
    paths.push({
      d: organicBlobPath((mod % size) + 0.5, Math.floor(mod / size) + 0.5, 0.2, rng),
      paper: true,
    })
  }

  // Smooth Catmull-Rom marker handwriting strokes
  for (const stroke of res.inks) {
    paths.push({
      d: catmullPath(stroke.points, false),
      strokeWidth: stroke.half * 2,
    })
  }

  // Cute 1x1 micro-silhouettes (or organic dots inside tight letter/sticker pockets)
  for (const mod of res.marks) {
    const cx = (mod % size) + 0.5
    const cy = Math.floor(mod / size) + 0.5
    if (res.tight.has(mod)) {
      paths.push({ d: organicBlobPath(cx, cy, 0.26, rng) })
    } else {
      const microD = MICRO_PATHS[Math.floor(rng() * MICRO_PATHS.length)]
      paths.push({
        transform: buildTransform(cx, cy, jitter(rng, 0.2), 0.01),
        d: microD,
      })
    }
  }

  return {
    size,
    version,
    mask: res.mask,
    risk: res.risk,
    paths,
  }
}

/**
 * Generates a natural QArt Doodle QR vector composition with handwriting & Noto Emoji stickers.
 */
export function generateDoodleQrArt(input: DoodleGenerateInput): DoodleGenerateResult {
  const normalizedPayload = normalizePayloadForQr(input.payload)
  const bits = encodeCompactQrBits(normalizedPayload)
  if (bits.length > versionBitCapacity(VERSION_SPECS.length)) {
    return { art: null, error: 'too-long' }
  }

  const trimmedText = input.text.trim()
  const baseSeed = hashString(normalizedPayload) + hashString(trimmedText) + input.seed * 7919

  const boards: QartBoard[] = []
  for (let v = 3; v <= VERSION_SPECS.length; v++) {
    if (bits.length <= versionBitCapacity(v)) {
      boards.push(buildQartBoard(v, bits))
    }
  }
  if (boards.length === 0) {
    return { art: null, error: 'too-long' }
  }

  const runLayouts = (board: QartBoard, fromIdx: number, toIdx: number): TextCandidate[] => {
    const out: TextCandidate[] = []
    for (let k = fromIdx; k < toIdx; k++) {
      const tpl = TEXT_LAYOUT_TEMPLATES[k % TEXT_LAYOUT_TEMPLATES.length]
      const c = tryTextCandidate(board, trimmedText, tpl, makeRng(baseSeed + k * 101))
      if (c) out.push(c)
    }
    return out
  }

  // Stage 1: Quick screen across eligible versions -> pick top 2 versions
  const topVersions = boards
    .flatMap((board) => runLayouts(board, 0, 3).sort((a, b) => a.score - b.score).slice(0, 1))
    .sort((a, b) => a.score - b.score)
    .slice(0, 2)

  // Stage 2: Expand all 7 layout templates on top versions -> pick top 3
  const topCandidates = topVersions
    .flatMap((cand) => [cand, ...runLayouts(cand.board, 3, 7)])
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)

  if (topCandidates.length === 0) {
    return { art: null, error: 'crowded' }
  }

  // Stage 3: Full sticker packing + contour morphing on best candidates
  let best: ReturnType<typeof completeComposition> | null = null
  for (let idx = 0; idx < topCandidates.length; idx++) {
    if (best && best.risk <= 0.5) break
    const comp = completeComposition(topCandidates[idx], makeRng(baseSeed + idx * 31 + 7))
    if (!best || comp.score < best.score) best = comp
  }

  if (!best) return { art: null, error: 'crowded' }
  return { art: assembleDoodleArt(best), error: null }
}

/* ============================================================================
 * 10. PURE VECTOR SVG & HIGH-RES CANVAS RENDERING
 * ========================================================================== */

function sanitizeColor(hex: string, fallback: string): string {
  const t = hex.trim()
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t) ? t : fallback
}

export function buildDoodleQrSvg(
  art: DoodleQrArt,
  fgColor: string,
  bgColor: string,
  pixelSize = 1600,
): string {
  const fg = sanitizeColor(fgColor, '#18171c')
  const bg = sanitizeColor(bgColor, '#ffffff')
  const pad = 2.5
  const vb = `${-pad} ${-pad} ${art.size + pad * 2} ${art.size + pad * 2}`
  const body = art.paths
    .map((p) => {
      if (p.strokeWidth !== undefined) {
        return `<path d="${p.d}" fill="none" stroke="${fg}" stroke-width="${p.strokeWidth.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`
      }
      const tr = p.transform ? ` transform="${p.transform}"` : ''
      const fr = p.fillRule === 'evenodd' ? ' fill-rule="evenodd"' : ''
      return `<path d="${p.d}" fill="${p.paper ? bg : fg}"${fr}${tr}/>`
    })
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${pixelSize}" height="${pixelSize}"><rect x="${-pad}" y="${-pad}" width="100%" height="100%" fill="${bg}"/>${body}</svg>`
}

function applySvgTransform(ctx: CanvasRenderingContext2D, transform: string) {
  const re = /([a-z]+)\(([^)]+)\)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(transform)) !== null) {
    const fn = m[1].toLowerCase()
    const vals = m[2]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (fn === 'translate') {
      ctx.translate(vals[0] || 0, vals[1] || 0)
    } else if (fn === 'rotate') {
      ctx.rotate(((vals[0] || 0) * Math.PI) / 180)
    } else if (fn === 'scale') {
      ctx.scale(vals[0] ?? 1, vals[1] ?? vals[0] ?? 1)
    }
  }
}

export function renderDoodleQrArtToCanvas(
  canvas: HTMLCanvasElement,
  art: DoodleQrArt,
  pixelSize: number,
  fgColor: string,
  bgColor: string,
  freehandCanvas?: HTMLCanvasElement | null,
): void {
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const fg = sanitizeColor(fgColor, '#18171c')
  const bg = sanitizeColor(bgColor, '#ffffff')
  const pad = 2.5
  const totalUnits = art.size + pad * 2
  const unitPx = safePx / totalUnits

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  ctx.save()
  ctx.scale(unitPx, unitPx)
  ctx.translate(pad, pad)

  for (const p of art.paths) {
    const path2d = new Path2D(p.d)
    ctx.save()
    if (p.transform) applySvgTransform(ctx, p.transform)
    if (p.strokeWidth !== undefined) {
      ctx.strokeStyle = fg
      ctx.lineWidth = p.strokeWidth
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke(path2d)
    } else {
      ctx.fillStyle = p.paper ? bg : fg
      if (p.fillRule === 'evenodd') {
        ctx.fill(path2d, 'evenodd')
      } else {
        ctx.fill(path2d)
      }
    }
    ctx.restore()
  }

  ctx.restore()

  if (freehandCanvas) {
    const qrStart = pad * unitPx
    const qrSpan = art.size * unitPx
    ctx.drawImage(
      freehandCanvas,
      0,
      0,
      freehandCanvas.width,
      freehandCanvas.height,
      qrStart,
      qrStart,
      qrSpan,
      qrSpan,
    )
  }
}
