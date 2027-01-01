type RgbTuple = [number, number, number]
type OklabTuple = [number, number, number]

export interface PaletteSwatch {
  id: string
  /** Original extracted or pin-sampled RGB from the source image */
  sourceRgb: RgbTuple
  sourceHex: string
  /** Current (possibly shifted) target RGB */
  targetRgb: RgbTuple
  targetHex: string
  /** Normalized anchor position on the image (0..1) */
  x: number
  y: number
  /** Percentage of opaque image pixels closest to this swatch (0..100) */
  pct: number
  /** Locked swatches stay untouched during batch mood / hue shifts */
  locked: boolean
}

export type PaletteMoodId = 'warm' | 'cool' | 'vivid' | 'pastel' | 'invert' | 'shuffle'

// Precomputed sRGB [0..255] -> linear [0..1] lookup table
const SRGB_TO_LINEAR = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function linearToSrgbByte(c: number): number {
  const clamped = c <= 0 ? 0 : c >= 1 ? 1 : c
  const s =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
  return Math.max(0, Math.min(255, Math.round(s * 255)))
}

function rgbToOklab(r: number, g: number, b: number): OklabTuple {
  const lr = SRGB_TO_LINEAR[Math.max(0, Math.min(255, Math.round(r)))]
  const lg = SRGB_TO_LINEAR[Math.max(0, Math.min(255, Math.round(g)))]
  const lb = SRGB_TO_LINEAR[Math.max(0, Math.min(255, Math.round(b)))]

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToRgb(L: number, a: number, b: number): RgbTuple {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s

  return [linearToSrgbByte(lr), linearToSrgbByte(lg), linearToSrgbByte(lb)]
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`
}

export function hexToRgb(hex: string): RgbTuple | null {
  const cleaned = hex.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned[0] + cleaned[0], 16)
    const g = Number.parseInt(cleaned[1] + cleaned[1], 16)
    const b = Number.parseInt(cleaned[2] + cleaned[2], 16)
    return [r, g, b]
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const n = Number.parseInt(cleaned, 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  return null
}

export function rgbToHslStr(r: number, g: number, b: number): string {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h /= 6
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`
}

export function isLightRgb(rgb: RgbTuple): boolean {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] > 158
}

/**
 * Produces a subtle tonal companion color in OKLab for dual-tone swatch chips
 * before a user has applied an explicit color shift.
 */
export function deriveCompanionHex(rgb: RgbTuple): string {
  const [L, a, b] = rgbToOklab(rgb[0], rgb[1], rgb[2])
  const nextL = L < 0.55 ? Math.min(0.95, L + 0.075) : Math.max(0.08, L - 0.055)
  const [r, g, bl] = oklabToRgb(nextL, a * 0.82, b * 0.82)
  return rgbToHex(r, g, bl)
}

function oklabDistSq(a: OklabTuple, b: OklabTuple): number {
  const dL = a[0] - b[0]
  const da = a[1] - b[1]
  const db = a[2] - b[2]
  return dL * dL + da * da + db * db
}

/**
 * Chroma-emphasized OKLab distance for palette clustering so distinct hues
 * (e.g. ochre laces, vermilion heel, cobalt upper) separate cleanly before
 * splitting neutral light/dark shadows.
 */
function clusterDistSq(a: OklabTuple, b: OklabTuple): number {
  const dL = a[0] - b[0]
  const da = a[1] - b[1]
  const db = a[2] - b[2]
  return dL * dL + 2.8 * (da * da + db * db)
}

export interface ImageAnalysisSample {
  width: number
  height: number
  /** Flat RGBA of downsampled analysis canvas (maxDim <= 120) */
  data: Uint8ClampedArray
}

/**
 * Downsamples an image once for fast OKLab clustering and pin share recalculations.
 */
export function buildAnalysisSample(img: HTMLImageElement): ImageAnalysisSample {
  const maxDim = 120
  const natW = Math.max(1, img.naturalWidth || img.width || 1)
  const natH = Math.max(1, img.naturalHeight || img.height || 1)
  const scale = Math.min(1, maxDim / Math.max(natW, natH))
  const width = Math.max(1, Math.round(natW * scale))
  const height = Math.max(1, Math.round(natH * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return { width, height, data: new Uint8ClampedArray(width * height * 4) }
  }
  ctx.drawImage(img, 0, 0, width, height)
  return { width, height, data: ctx.getImageData(0, 0, width, height).data }
}

/**
 * Extracts perceptual dominant colors using deterministic OKLab K-Means++
 * and locates a clean anchor coordinate (x, y) in [0, 1] for each swatch.
 */
export function extractImagePalette(
  sample: ImageAnalysisSample,
  k: number,
): PaletteSwatch[] {
  const targetK = Math.max(1, Math.min(12, Math.round(k)))
  const { width, height, data } = sample
  const pixelCount = width * height

  const labs: OklabTuple[] = []
  const coords: number[] = []

  for (let idx = 0; idx < pixelCount; idx++) {
    const off = idx * 4
    if (data[off + 3] < 128) continue
    labs.push(rgbToOklab(data[off], data[off + 1], data[off + 2]))
    coords.push(idx)
  }

  const n = labs.length
  if (n === 0) return []

  // Deterministic K-Means++ seeding (farthest-point style in OKLab)
  // Pick first seed as the pixel closest to the overall median/mean chroma-weighted center
  let sumL = 0
  let sumA = 0
  let sumB = 0
  for (let i = 0; i < n; i++) {
    sumL += labs[i][0]
    sumA += labs[i][1]
    sumB += labs[i][2]
  }
  const meanLab: OklabTuple = [sumL / n, sumA / n, sumB / n]
  let firstIdx = 0
  let bestFirst = Infinity
  for (let i = 0; i < n; i++) {
    const d = oklabDistSq(labs[i], meanLab)
    if (d < bestFirst) {
      bestFirst = d
      firstIdx = i
    }
  }

  const centroids: OklabTuple[] = [[...labs[firstIdx]]]
  const minDist = new Float32Array(n).fill(Infinity)

  for (let c = 1; c < targetK; c++) {
    const last = centroids[c - 1]
    let farthestIdx = -1
    let farthestScore = -1
    for (let i = 0; i < n; i++) {
      const d = clusterDistSq(labs[i], last)
      if (d < minDist[i]) minDist[i] = d
      const score = minDist[i]
      if (score > farthestScore) {
        farthestScore = score
        farthestIdx = i
      }
    }
    if (farthestIdx < 0 || farthestScore <= 1e-6) break
    centroids.push([...labs[farthestIdx]])
  }

  const actualK = centroids.length
  const assign = new Uint8Array(n)
  const counts = new Int32Array(actualK)

  for (let iter = 0; iter < 10; iter++) {
    const sumLC = new Float64Array(actualK)
    const sumAC = new Float64Array(actualK)
    const sumBC = new Float64Array(actualK)
    counts.fill(0)

    for (let i = 0; i < n; i++) {
      const p = labs[i]
      let bestC = 0
      let bestD = Infinity
      for (let c = 0; c < actualK; c++) {
        const d = clusterDistSq(p, centroids[c])
        if (d < bestD) {
          bestD = d
          bestC = c
        }
      }
      assign[i] = bestC
      counts[bestC]++
      sumLC[bestC] += p[0]
      sumAC[bestC] += p[1]
      sumBC[bestC] += p[2]
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroids[c] = [
          sumLC[c] / counts[c],
          sumAC[c] / counts[c],
          sumBC[c] / counts[c],
        ]
      }
    }
  }

  // Order clusters by descending share before assigning anchor pins so major colors pick cleanest anchors first
  const order = Array.from({ length: actualK }, (_, i) => i)
    .filter((c) => counts[c] > 0)
    .sort((a, b) => counts[b] - counts[a])

  const usedPins: Array<[number, number]> = []
  const rawSwatches: PaletteSwatch[] = []

  for (const c of order) {
    const centroid = centroids[c]
    const rgb = oklabToRgb(centroid[0], centroid[1], centroid[2])
    const hex = rgbToHex(rgb[0], rgb[1], rgb[2])
    const pct = (counts[c] / n) * 100

    // Find best representative pixel in this cluster:
    // close in OKLab, away from extreme edges (6%..94%), and separated from already-placed pins
    let bestPixelIdx = coords[0]
    let bestCost = Infinity
    for (let i = 0; i < n; i++) {
      if (assign[i] !== c) continue
      const pix = coords[i]
      const px = ((pix % width) + 0.5) / width
      const py = (Math.floor(pix / width) + 0.5) / height
      let cost = oklabDistSq(labs[i], centroid) * 12

      // Gently nudge pins off the very edge so they remain easy to grab
      const edgePenalty =
        (px < 0.07 || px > 0.93 ? 0.025 : 0) +
        (py < 0.07 || py > 0.93 ? 0.025 : 0)
      cost += edgePenalty

      // Repel slightly from existing pins to prevent overlapping markers
      for (const [ux, uy] of usedPins) {
        const dx = px - ux
        const dy = py - uy
        const dist2 = dx * dx + dy * dy
        if (dist2 < 0.014) {
          cost += (0.014 - dist2) * 8
        }
      }

      if (cost < bestCost) {
        bestCost = cost
        bestPixelIdx = pix
      }
    }

    const ax = ((bestPixelIdx % width) + 0.5) / width
    const ay = (Math.floor(bestPixelIdx / width) + 0.5) / height
    usedPins.push([ax, ay])

    rawSwatches.push({
      id: `swatch-${rawSwatches.length}`,
      sourceRgb: rgb,
      sourceHex: hex,
      targetRgb: [...rgb] as RgbTuple,
      targetHex: hex,
      x: ax,
      y: ay,
      pct,
      locked: false,
    })
  }

  return rawSwatches
}

/**
 * Recomputes pixel share percentages after a user moves an anchor pin.
 */
export function recomputeSwatchShares(
  sample: ImageAnalysisSample,
  swatches: PaletteSwatch[],
): PaletteSwatch[] {
  if (swatches.length === 0) return swatches
  const { width, height, data } = sample
  const sourceLabs = swatches.map((s) =>
    rgbToOklab(s.sourceRgb[0], s.sourceRgb[1], s.sourceRgb[2]),
  )
  const counts = new Int32Array(swatches.length)
  let total = 0

  const len = width * height
  for (let idx = 0; idx < len; idx++) {
    const off = idx * 4
    if (data[off + 3] < 128) continue
    total++
    const p = rgbToOklab(data[off], data[off + 1], data[off + 2])
    let bestC = 0
    let bestD = Infinity
    for (let c = 0; c < sourceLabs.length; c++) {
      const d = oklabDistSq(p, sourceLabs[c])
      if (d < bestD) {
        bestD = d
        bestC = c
      }
    }
    counts[bestC]++
  }

  if (total === 0) return swatches
  return swatches.map((s, idx) => ({
    ...s,
    pct: (counts[idx] / total) * 100,
  }))
}

/**
 * Samples a smooth 3x3 average RGB around normalized coordinates (x, y) on an ImageData buffer.
 */
export function sampleNormalizedRgb(
  imageData: ImageData,
  nx: number,
  ny: number,
): RgbTuple {
  const { width, height, data } = imageData
  const cx = Math.max(0, Math.min(width - 1, Math.round(nx * (width - 1))))
  const cy = Math.max(0, Math.min(height - 1, Math.round(ny * (height - 1))))
  let sr = 0
  let sg = 0
  let sb = 0
  let count = 0
  for (let dy = -1; dy <= 1; dy++) {
    const y = cy + dy
    if (y < 0 || y >= height) continue
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx
      if (x < 0 || x >= width) continue
      const off = (y * width + x) * 4
      if (data[off + 3] < 16) continue
      sr += data[off]
      sg += data[off + 1]
      sb += data[off + 2]
      count++
    }
  }
  if (count === 0) {
    const off = (cy * width + cx) * 4
    return [data[off], data[off + 1], data[off + 2]]
  }
  return [Math.round(sr / count), Math.round(sg / count), Math.round(sb / count)]
}

/**
 * Rotates an RGB color's perceptual hue in OKLab by `degrees` while preserving lightness and chroma.
 */
export function rotateRgbHueOklab(rgb: RgbTuple, degrees: number): RgbTuple {
  const rad = (degrees * Math.PI) / 180
  if (Math.abs(rad) < 1e-4) return [...rgb] as RgbTuple
  const [L, a, b] = rgbToOklab(rgb[0], rgb[1], rgb[2])
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return oklabToRgb(L, a * cos - b * sin, a * sin + b * cos)
}

/**
 * Applies a mood preset or hue rotation to all UNLOCKED swatches.
 */
export function applyPaletteMood(
  swatches: PaletteSwatch[],
  mood: PaletteMoodId,
  shuffleSeed = 1,
): PaletteSwatch[] {
  const unlockedIndices = swatches
    .map((s, idx) => (s.locked ? -1 : idx))
    .filter((idx) => idx >= 0)
  if (unlockedIndices.length === 0) return swatches

  if (mood === 'shuffle') {
    // Deterministic seeded harmony jump in OKLab hue + mild chroma variation
    const baseHue = 38 + ((shuffleSeed * 73) % 284)
    return swatches.map((s, idx) => {
      if (s.locked) return s
      const [L, a, b] = rgbToOklab(s.sourceRgb[0], s.sourceRgb[1], s.sourceRgb[2])
      const jitter = (((shuffleSeed * 31 + idx * 57) % 41) - 20)
      const rad = ((baseHue + jitter) * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      const chromaBoost = 1 + (((shuffleSeed + idx * 17) % 21) - 8) * 0.015
      const next = oklabToRgb(
        Math.max(0.06, Math.min(0.96, L)),
        (a * cos - b * sin) * chromaBoost,
        (a * sin + b * cos) * chromaBoost,
      )
      return { ...s, targetRgb: next, targetHex: rgbToHex(next[0], next[1], next[2]) }
    })
  }

  return swatches.map((s) => {
    if (s.locked) return s
    const [L, a, b] = rgbToOklab(s.sourceRgb[0], s.sourceRgb[1], s.sourceRgb[2])
    let nextL = L
    let nextA = a
    let nextB = b

    if (mood === 'warm') {
      // Shift toward golden / terracotta warmth
      const rad = (-22 * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      nextA = (a * cos - b * sin) * 1.08 + 0.022
      nextB = (a * sin + b * cos) * 1.08 + 0.032
    } else if (mood === 'cool') {
      // Shift toward crisp slate / cyan-blue
      const rad = (24 * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      nextA = (a * cos - b * sin) * 1.04 - 0.015
      nextB = (a * sin + b * cos) * 1.04 - 0.036
    } else if (mood === 'vivid') {
      nextA = a * 1.42
      nextB = b * 1.42
      nextL = Math.max(0.08, Math.min(0.94, 0.5 + (L - 0.5) * 1.06))
    } else if (mood === 'pastel') {
      nextL = Math.min(0.94, L * 0.65 + 0.31)
      nextA = a * 0.68
      nextB = b * 0.68
    } else if (mood === 'invert') {
      nextA = -a
      nextB = -b
    }

    const next = oklabToRgb(nextL, nextA, nextB)
    return {
      ...s,
      targetRgb: next,
      targetHex: rgbToHex(next[0], next[1], next[2]),
    }
  })
}

export function hasAnyColorShift(swatches: PaletteSwatch[]): boolean {
  return swatches.some((s) => s.targetHex !== s.sourceHex)
}

/* ============================================================================
 * FAST 3D OKLAB RADIAL-BASIS COLOR LUT FOR REAL-TIME RECOLOR & REGION INSPECT
 * ========================================================================== */

const LUT_DIM = 25
const LUT_MAX = LUT_DIM - 1
const LUT_STRIDE_G = LUT_DIM
const LUT_STRIDE_R = LUT_DIM * LUT_DIM

interface RecolorLutOptions {
  /** Index of swatch currently inspected (dims non-matching pixels to reveal where color lives) */
  inspectIndex: number | null
  /** Show original unshifted pixels (used for Hold-to-Compare) */
  showOriginal?: boolean
}

function buildPaletteLut(
  swatches: PaletteSwatch[],
  options: RecolorLutOptions,
): Uint8Array {
  const lut = new Uint8Array(LUT_DIM * LUT_DIM * LUT_DIM * 3)
  const k = swatches.length
  const showOriginal = Boolean(options.showOriginal)
  const inspectIdx =
    options.inspectIndex !== null &&
    options.inspectIndex >= 0 &&
    options.inspectIndex < k
      ? options.inspectIndex
      : null

  const sourceLabs = swatches.map((s) =>
    rgbToOklab(s.sourceRgb[0], s.sourceRgb[1], s.sourceRgb[2]),
  )
  const deltas: OklabTuple[] = swatches.map((s, idx) => {
    if (showOriginal || s.targetHex === s.sourceHex) return [0, 0, 0]
    const t = rgbToOklab(s.targetRgb[0], s.targetRgb[1], s.targetRgb[2])
    const src = sourceLabs[idx]
    return [t[0] - src[0], t[1] - src[1], t[2] - src[2]]
  })

  // Adaptive perceptual sigma from nearest-neighbor distances between swatches
  let sigma = 0.115
  if (k >= 2) {
    let sumNearest = 0
    for (let i = 0; i < k; i++) {
      let nearest = Infinity
      for (let j = 0; j < k; j++) {
        if (i === j) continue
        const d = Math.sqrt(oklabDistSq(sourceLabs[i], sourceLabs[j]))
        if (d < nearest) nearest = d
      }
      if (Number.isFinite(nearest)) sumNearest += nearest
    }
    const avgNearest = sumNearest / k
    sigma = Math.max(0.065, Math.min(0.15, avgNearest * 0.62))
  }
  const invTwoSigmaSq = 1 / (2 * sigma * sigma)
  const invInspectSigmaSq = 1 / (2 * (sigma * 1.15) * (sigma * 1.15))
  const anchorWeight = 0.018

  const weights = new Float64Array(k)
  let ptr = 0

  for (let ri = 0; ri < LUT_DIM; ri++) {
    const r = (ri * 255) / LUT_MAX
    for (let gi = 0; gi < LUT_DIM; gi++) {
      const g = (gi * 255) / LUT_MAX
      for (let bi = 0; bi < LUT_DIM; bi++) {
        const b = (bi * 255) / LUT_MAX
        const lab = rgbToOklab(r, g, b)

        let totalW = 0
        let dL = 0
        let da = 0
        let db = 0
        let activeD2 = 0

        for (let i = 0; i < k; i++) {
          const d2 = oklabDistSq(lab, sourceLabs[i])
          if (i === inspectIdx) activeD2 = d2
          const w = Math.exp(-d2 * invTwoSigmaSq)
          weights[i] = w
          totalW += w
          dL += w * deltas[i][0]
          da += w * deltas[i][1]
          db += w * deltas[i][2]
        }

        const denom = totalW + anchorWeight
        let outRgb: RgbTuple
        if (showOriginal) {
          outRgb = [Math.round(r), Math.round(g), Math.round(b)]
        } else {
          outRgb = oklabToRgb(
            lab[0] + dL / denom,
            lab[1] + da / denom,
            lab[2] + db / denom,
          )
        }

        if (inspectIdx !== null) {
          // Spotlight pixels belonging to inspectIdx; gently dim & desaturate everything else
          const share = totalW > 1e-9 ? weights[inspectIdx] / totalW : 0
          const proximity = Math.exp(-activeD2 * invInspectSigmaSq)
          const rawFocus = share * (0.35 + 0.65 * proximity)
          const focus = Math.max(0, Math.min(1, (rawFocus - 0.14) / 0.42))
          const lum = 0.299 * outRgb[0] + 0.587 * outRgb[1] + 0.114 * outRgb[2]
          const bgGray = lum * 0.26 + 10
          outRgb = [
            Math.round(bgGray + (outRgb[0] - bgGray) * focus),
            Math.round(bgGray + (outRgb[1] - bgGray) * focus),
            Math.round(bgGray + (outRgb[2] - bgGray) * focus),
          ]
        }

        lut[ptr++] = outRgb[0]
        lut[ptr++] = outRgb[1]
        lut[ptr++] = outRgb[2]
      }
    }
  }

  return lut
}

/**
 * Applies the 3D OKLab palette LUT to `sourceData` using trilinear interpolation
 * and writes into `targetData` (same dimensions). Preserves alpha untouched.
 */
export function applyPaletteTransformToImageData(
  sourceData: ImageData,
  targetData: ImageData,
  swatches: PaletteSwatch[],
  options: RecolorLutOptions,
): void {
  const src = sourceData.data
  const dst = targetData.data
  const isNoop =
    options.inspectIndex === null &&
    (options.showOriginal || !hasAnyColorShift(swatches) || swatches.length === 0)

  if (isNoop) {
    dst.set(src)
    return
  }

  const lut = buildPaletteLut(swatches, options)
  const scale = LUT_MAX / 255
  const len = src.length

  for (let i = 0; i < len; i += 4) {
    const a = src[i + 3]
    if (a === 0) {
      dst[i] = 0
      dst[i + 1] = 0
      dst[i + 2] = 0
      dst[i + 3] = 0
      continue
    }

    const fr = src[i] * scale
    const fg = src[i + 1] * scale
    const fb = src[i + 2] * scale

    const r0 = fr | 0
    const g0 = fg | 0
    const b0 = fb | 0
    const r1 = r0 < LUT_MAX ? r0 + 1 : LUT_MAX
    const g1 = g0 < LUT_MAX ? g0 + 1 : LUT_MAX
    const b1 = b0 < LUT_MAX ? b0 + 1 : LUT_MAX

    const dr = fr - r0
    const dg = fg - g0
    const db = fb - b0
    const ir = 1 - dr
    const ig = 1 - dg
    const ib = 1 - db

    const o000 = (r0 * LUT_STRIDE_R + g0 * LUT_STRIDE_G + b0) * 3
    const o001 = (r0 * LUT_STRIDE_R + g0 * LUT_STRIDE_G + b1) * 3
    const o010 = (r0 * LUT_STRIDE_R + g1 * LUT_STRIDE_G + b0) * 3
    const o011 = (r0 * LUT_STRIDE_R + g1 * LUT_STRIDE_G + b1) * 3
    const o100 = (r1 * LUT_STRIDE_R + g0 * LUT_STRIDE_G + b0) * 3
    const o101 = (r1 * LUT_STRIDE_R + g0 * LUT_STRIDE_G + b1) * 3
    const o110 = (r1 * LUT_STRIDE_R + g1 * LUT_STRIDE_G + b0) * 3
    const o111 = (r1 * LUT_STRIDE_R + g1 * LUT_STRIDE_G + b1) * 3

    const w000 = ir * ig * ib
    const w001 = ir * ig * db
    const w010 = ir * dg * ib
    const w011 = ir * dg * db
    const w100 = dr * ig * ib
    const w101 = dr * ig * db
    const w110 = dr * dg * ib
    const w111 = dr * dg * db

    dst[i] = Math.round(
      lut[o000] * w000 +
        lut[o001] * w001 +
        lut[o010] * w010 +
        lut[o011] * w011 +
        lut[o100] * w100 +
        lut[o101] * w101 +
        lut[o110] * w110 +
        lut[o111] * w111,
    )
    dst[i + 1] = Math.round(
      lut[o000 + 1] * w000 +
        lut[o001 + 1] * w001 +
        lut[o010 + 1] * w010 +
        lut[o011 + 1] * w011 +
        lut[o100 + 1] * w100 +
        lut[o101 + 1] * w101 +
        lut[o110 + 1] * w110 +
        lut[o111 + 1] * w111,
    )
    dst[i + 2] = Math.round(
      lut[o000 + 2] * w000 +
        lut[o001 + 2] * w001 +
        lut[o010 + 2] * w010 +
        lut[o011 + 2] * w011 +
        lut[o100 + 2] * w100 +
        lut[o101 + 2] * w101 +
        lut[o110 + 2] * w110 +
        lut[o111 + 2] * w111,
    )
    dst[i + 3] = a
  }
}

/**
 * Renders the full-resolution recolored image onto a fresh offscreen canvas for lossless PNG export.
 */
export function renderFullResRecoloredCanvas(
  img: HTMLImageElement,
  swatches: PaletteSwatch[],
): HTMLCanvasElement {
  const width = Math.max(1, img.naturalWidth || img.width || 1)
  const height = Math.max(1, img.naturalHeight || img.height || 1)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.drawImage(img, 0, 0, width, height)
  if (!hasAnyColorShift(swatches) || swatches.length === 0) {
    return canvas
  }

  const srcData = ctx.getImageData(0, 0, width, height)
  const outData = ctx.createImageData(width, height)
  applyPaletteTransformToImageData(srcData, outData, swatches, {
    inspectIndex: null,
    showOriginal: false,
  })
  ctx.putImageData(outData, 0, 0)
  return canvas
}
