// High-craft local pixel-art & dithering engine:
// - Perceptual OKLab color space with fast linear sRGB LUT & 32x32x32 3D nearest-color LUT
// - Adaptive OKLab Median-Cut + K-Means palette extraction from any photo
// - Pixelcore-inspired cool-shadow / warm-highlight Hue-Shift shading
// - Edge-preserving Crisp / Smooth / Nearest downsampling + Orphan-pixel denoiser
// - Serpentine Floyd-Steinberg, Atkinson, Jarvis-Judice-Ninke, Bayer 2x2 / 4x4 / 8x8, and Clean Flat
// - Crisp PNG scaling, run-length merged SVG export, and Aseprite/GIMP .gpl palette export

export type PixelDitherAlgo =
  | 'none'
  | 'bayer2'
  | 'bayer4'
  | 'bayer8'
  | 'floyd-steinberg'
  | 'atkinson'
  | 'jjn'

export type DownsampleMode = 'crisp' | 'smooth' | 'nearest'

export type PixelPaletteMode = 'adaptive' | string

export interface PixelPalettePreset {
  id: string
  label: string
  colors: readonly string[]
}

export interface PixelArtOptions {
  /** Target long-edge resolution in virtual pixels (e.g. 64, 128, 192, 240, 320) */
  targetGridLongEdge: number
  downsample: DownsampleMode
  /** Edge sharpness boost before quantization (0..100) */
  sharpen: number
  /** Palette preset ID or 'adaptive' */
  paletteId: PixelPaletteMode
  /** Number of colors when paletteId === 'adaptive' (4..64) */
  adaptiveColors: number
  /** Optional user-edited override palette hexes (takes priority when non-empty) */
  customPaletteHex?: string[]
  algorithm: PixelDitherAlgo
  /** Dither strength 0..100 */
  strength: number
  /** Pre-adjustments */
  brightness: number // -40..40
  contrast: number // 60..160 (100 = neutral)
  saturation: number // 0..180 (100 = neutral)
  /** Pixelcore-inspired shadow cool-shift / highlight warm-shift (0..100) */
  hueShift: number
  /** Remove isolated 1px orphan noise speckles (0 = off, 1 = gentle, 2 = strong) */
  cleanOrphans: 0 | 1 | 2
  /** Crisp 1px outline around transparent sprite silhouettes */
  outlineEnabled: boolean
  outlineColor: string
}

export interface PixelArtResult {
  gridW: number
  gridH: number
  /** Native 1x pixel-art RGBA buffer (length = gridW * gridH * 4) */
  rgba: Uint8ClampedArray
  /** Active palette hex list used to render this frame */
  paletteHex: string[]
  /** Offscreen canvas at native gridW x gridH */
  gridCanvas: HTMLCanvasElement
  /** Render duration in milliseconds */
  renderMs: number
}

export interface PixelStylePreset {
  id: string
  swatch: readonly [string, string, string]
  patch: Partial<PixelArtOptions>
}

// ============================================================================
// Curated Lospec / 16-Bit / Pixelcore Palettes
// ============================================================================

export const CURATED_PIXEL_PALETTES: readonly PixelPalettePreset[] = [
  {
    id: 'endesga32',
    label: 'ENDESGA 32',
    colors: [
      '#be4a2f', '#d77643', '#ead4aa', '#e4a672', '#b86f50', '#733e39', '#3e2731', '#a22633',
      '#e43b44', '#f77622', '#feae34', '#fee761', '#63c74d', '#3e8948', '#265c42', '#193c3e',
      '#124e89', '#0099db', '#2ce8f5', '#ffffff', '#c0cbdc', '#8b9bb4', '#5a6988', '#3a4466',
      '#262b44', '#181425', '#ff0044', '#68386c', '#b55088', '#f6757a', '#e8b796', '#c28569',
    ],
  },
  {
    id: 'resurrect32',
    label: 'Resurrect 32',
    colors: [
      '#2e222f', '#3e3546', '#625565', '#966c6c', '#ab947a', '#694f62', '#7f708a', '#9babb2',
      '#c7dcd0', '#ffffff', '#6e2727', '#b33831', '#ea4f36', '#f57d4a', '#ae2334', '#e83b3b',
      '#fb6b1d', '#f79617', '#f9c22b', '#7a3045', '#9e4539', '#cd683d', '#e6904e', '#fbb954',
      '#4c3e24', '#676633', '#a2a947', '#d5e04b', '#fbff86', '#165a4c', '#239063', '#1ebc73',
    ],
  },
  {
    id: 'sweetie16',
    label: 'Sweetie 16',
    colors: [
      '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179',
      '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57',
    ],
  },
  {
    id: 'pico8',
    label: 'PICO-8 16',
    colors: [
      '#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
      '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa',
    ],
  },
  {
    id: 'harbor16',
    label: 'Summer Harbor 16',
    colors: [
      '#0b1b3d', '#103582', '#1a55b8', '#1782c2', '#28b3c9', '#58e0da', '#a8f4ee', '#fff8eb',
      '#dce7f7', '#8b9fb5', '#4f5966', '#2c2725', '#6b442b', '#b87a4b', '#e86832', '#4f9653',
    ],
  },
  {
    id: 'tokyo16',
    label: 'Tokyo Neon 16',
    colors: [
      '#070914', '#10172e', '#1b2a4d', '#294473', '#3f6b99', '#24b8c2', '#6cf0ed', '#f2f7ff',
      '#471c4a', '#9c2766', '#ff4d94', '#ff9eb5', '#5e2c14', '#b85c1f', '#ff9e3d', '#ffe185',
    ],
  },
  {
    id: 'nordic16',
    label: 'Nordic Snow 16',
    colors: [
      '#0b1120', '#162238', '#253959', '#3d5880', '#607fa8', '#8eb0d6', '#c3daf0', '#eef6ff',
      '#1f2d2c', '#394f47', '#574036', '#8f6046', '#cf8438', '#f5b351', '#ffe299', '#6c5a82',
    ],
  },
  {
    id: 'sunset16',
    label: 'Sunset Dusk 16',
    colors: [
      '#0e0c1f', '#1f193b', '#3a2454', '#633166', '#943f6b', '#c95367', '#eb7a60', '#faab6b',
      '#ffd485', '#fff2c2', '#203857', '#386285', '#6895b0', '#22332c', '#48634d', '#b5d472',
    ],
  },
  {
    id: 'ukiyoe',
    label: 'Ukiyo-e Woodblock 6',
    colors: ['#f4ecd8', '#d7b889', '#c23b2b', '#26466d', '#3e6b5c', '#1c1d21'],
  },
  {
    id: 'vapor',
    label: 'Synthwave 8',
    colors: ['#120458', '#2b0f54', '#7a04eb', '#fe75fe', '#ff00a0', '#00f0ff', '#fff066', '#ffffff'],
  },
  {
    id: 'gameboy',
    label: 'GameBoy DMG 4',
    colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'ink1bit',
    label: '1-Bit Ink & Paper',
    colors: ['#141414', '#faf6ec'],
  },
  {
    id: 'cga',
    label: 'Retro CGA 4',
    colors: ['#000000', '#55ffff', '#ff55ff', '#ffffff'],
  },
] as const

export const PIXEL_STYLE_PRESETS: readonly PixelStylePreset[] = [
  {
    id: 'anime-16bit',
    swatch: ['#1782c2', '#58e0da', '#fff8eb'],
    patch: {
      targetGridLongEdge: 224,
      downsample: 'crisp',
      sharpen: 35,
      paletteId: 'adaptive',
      adaptiveColors: 24,
      algorithm: 'bayer4',
      strength: 28,
      brightness: 2,
      contrast: 108,
      saturation: 118,
      hueShift: 35,
      cleanOrphans: 1,
    },
  },
  {
    id: 'snes-clean',
    swatch: ['#3b5dc9', '#38b764', '#ffcd75'],
    patch: {
      targetGridLongEdge: 160,
      downsample: 'crisp',
      sharpen: 45,
      paletteId: 'adaptive',
      adaptiveColors: 16,
      algorithm: 'none',
      strength: 0,
      brightness: 0,
      contrast: 112,
      saturation: 122,
      hueShift: 42,
      cleanOrphans: 2,
    },
  },
  {
    id: 'endesga-pro',
    swatch: ['#124e89', '#feae34', '#e43b44'],
    patch: {
      targetGridLongEdge: 180,
      downsample: 'crisp',
      sharpen: 30,
      paletteId: 'endesga32',
      algorithm: 'bayer4',
      strength: 42,
      brightness: 0,
      contrast: 108,
      saturation: 112,
      hueShift: 20,
      cleanOrphans: 1,
    },
  },
  {
    id: 'pico8-retro',
    swatch: ['#1d2b53', '#ff004d', '#ffec27'],
    patch: {
      targetGridLongEdge: 128,
      downsample: 'crisp',
      sharpen: 40,
      paletteId: 'pico8',
      algorithm: 'bayer4',
      strength: 52,
      brightness: 0,
      contrast: 112,
      saturation: 115,
      hueShift: 0,
      cleanOrphans: 1,
    },
  },
  {
    id: 'gameboy-dmg',
    swatch: ['#0f380f', '#306230', '#9bbc0f'],
    patch: {
      targetGridLongEdge: 160,
      downsample: 'crisp',
      sharpen: 35,
      paletteId: 'gameboy',
      algorithm: 'bayer4',
      strength: 65,
      brightness: 0,
      contrast: 118,
      saturation: 100,
      hueShift: 0,
      cleanOrphans: 0,
    },
  },
  {
    id: 'mac-1bit',
    swatch: ['#141414', '#888888', '#faf6ec'],
    patch: {
      targetGridLongEdge: 256,
      downsample: 'smooth',
      sharpen: 20,
      paletteId: 'ink1bit',
      algorithm: 'atkinson',
      strength: 100,
      brightness: 4,
      contrast: 124,
      saturation: 100,
      hueShift: 0,
      cleanOrphans: 0,
    },
  },
  {
    id: 'ukiyoe-print',
    swatch: ['#26466d', '#c23b2b', '#f4ecd8'],
    patch: {
      targetGridLongEdge: 220,
      downsample: 'crisp',
      sharpen: 25,
      paletteId: 'ukiyoe',
      algorithm: 'floyd-steinberg',
      strength: 78,
      brightness: 0,
      contrast: 112,
      saturation: 110,
      hueShift: 0,
      cleanOrphans: 0,
    },
  },
  {
    id: 'tokyo-night',
    swatch: ['#10172e', '#24b8c2', '#ff4d94'],
    patch: {
      targetGridLongEdge: 192,
      downsample: 'crisp',
      sharpen: 35,
      paletteId: 'tokyo16',
      algorithm: 'bayer4',
      strength: 48,
      brightness: -4,
      contrast: 116,
      saturation: 125,
      hueShift: 25,
      cleanOrphans: 1,
    },
  },
] as const

export const DEFAULT_PIXEL_OPTIONS: PixelArtOptions = {
  targetGridLongEdge: 192,
  downsample: 'crisp',
  sharpen: 35,
  paletteId: 'adaptive',
  adaptiveColors: 24,
  algorithm: 'bayer4',
  strength: 30,
  brightness: 0,
  contrast: 108,
  saturation: 116,
  hueShift: 32,
  cleanOrphans: 1,
  outlineEnabled: false,
  outlineColor: '#14141c',
}

// ============================================================================
// Fast sRGB <-> OKLab Perceptual Color Math
// ============================================================================

const SRGB_TO_LINEAR = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function linearToSrgbByte(c: number): number {
  const clamped = c <= 0 ? 0 : c >= 1 ? 1 : c
  const s =
    clamped <= 0.0031308
      ? clamped * 12.92
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
  return Math.max(0, Math.min(255, Math.round(s * 255)))
}

export function rgbBytesToOklab(
  rByte: number,
  gByte: number,
  bByte: number,
): [number, number, number] {
  const r = SRGB_TO_LINEAR[rByte < 0 ? 0 : rByte > 255 ? 255 : rByte | 0]
  const g = SRGB_TO_LINEAR[gByte < 0 ? 0 : gByte > 255 ? 255 : gByte | 0]
  const b = SRGB_TO_LINEAR[bByte < 0 ? 0 : bByte > 255 ? 255 : bByte | 0]

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function oklabToRgbBytes(
  L: number,
  a: number,
  b: number,
): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s

  return [linearToSrgbByte(r), linearToSrgbByte(g), linearToSrgbByte(bl)]
}

export function hexToRgbBytes(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n)) return [0, 0, 0]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbBytesToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  )
}

// ============================================================================
// Adaptive OKLab Median-Cut + K-Means Palette Extractor
// ============================================================================

function extractAdaptivePaletteHex(
  rgba: Uint8ClampedArray,
  k: number,
  hueShiftAmount: number,
): string[] {
  const colorCount = Math.max(2, Math.min(64, Math.round(k)))
  const pixelCount = rgba.length >>> 2
  const stride = Math.max(1, Math.floor(pixelCount / 3600))

  const samplesL: number[] = []
  const samplesA: number[] = []
  const samplesB: number[] = []

  for (let i = 0; i < pixelCount; i += stride) {
    const idx = i << 2
    if (rgba[idx + 3] < 128) continue
    const [L, a, b] = rgbBytesToOklab(rgba[idx], rgba[idx + 1], rgba[idx + 2])
    samplesL.push(L)
    samplesA.push(a)
    samplesB.push(b)
  }

  const n = samplesL.length
  if (n === 0) return ['#141414', '#faf6ec']

  // Median-cut buckets in OKLab to get a well-spread initial palette (fast & deterministic!)
  interface Bucket {
    indices: number[]
  }
  const initialIndices = new Array<number>(n)
  for (let i = 0; i < n; i++) initialIndices[i] = i
  const buckets: Bucket[] = [{ indices: initialIndices }]

  while (buckets.length < colorCount) {
    // Pick bucket with largest perceptual bounding range weighted by size
    let splitIdx = -1
    let bestScore = -1
    let bestAxis: 0 | 1 | 2 = 0

    for (let bi = 0; bi < buckets.length; bi++) {
      const idxs = buckets[bi].indices
      if (idxs.length < 2) continue
      let minL = 2,
        maxL = -2,
        minA = 2,
        maxA = -2,
        minB = 2,
        maxB = -2
      for (let j = 0; j < idxs.length; j++) {
        const p = idxs[j]
        const lv = samplesL[p]
        const av = samplesA[p]
        const bv = samplesB[p]
        if (lv < minL) minL = lv
        if (lv > maxL) maxL = lv
        if (av < minA) minA = av
        if (av > maxA) maxA = av
        if (bv < minB) minB = bv
        if (bv > maxB) maxB = bv
      }
      const rL = (maxL - minL) * 1.15
      const rA = (maxA - minA) * 1.4
      const rB = (maxB - minB) * 1.4
      const maxRange = Math.max(rL, rA, rB)
      const score = maxRange * Math.sqrt(idxs.length)
      if (score > bestScore && maxRange > 0.004) {
        bestScore = score
        splitIdx = bi
        bestAxis = rL >= rA && rL >= rB ? 0 : rA >= rB ? 1 : 2
      }
    }

    if (splitIdx < 0) break
    const bucket = buckets[splitIdx]
    const arr = bestAxis === 0 ? samplesL : bestAxis === 1 ? samplesA : samplesB
    bucket.indices.sort((u, v) => arr[u] - arr[v])
    const mid = bucket.indices.length >>> 1
    const left = bucket.indices.slice(0, mid)
    const right = bucket.indices.slice(mid)
    buckets.splice(splitIdx, 1, { indices: left }, { indices: right })
  }

  // Compute initial centroids from buckets
  const cL = new Float32Array(buckets.length)
  const cA = new Float32Array(buckets.length)
  const cB = new Float32Array(buckets.length)
  for (let c = 0; c < buckets.length; c++) {
    const idxs = buckets[c].indices
    let sL = 0,
      sA = 0,
      sB = 0
    for (let j = 0; j < idxs.length; j++) {
      const p = idxs[j]
      sL += samplesL[p]
      sA += samplesA[p]
      sB += samplesB[p]
    }
    const inv = 1 / Math.max(1, idxs.length)
    cL[c] = sL * inv
    cA[c] = sA * inv
    cB[c] = sB * inv
  }

  // 5 fast K-Means refinement passes in OKLab for crisp cluster centers
  const K = buckets.length
  const sumL = new Float32Array(K)
  const sumA = new Float32Array(K)
  const sumB = new Float32Array(K)
  const counts = new Uint32Array(K)

  for (let iter = 0; iter < 5; iter++) {
    sumL.fill(0)
    sumA.fill(0)
    sumB.fill(0)
    counts.fill(0)

    for (let i = 0; i < n; i++) {
      const lv = samplesL[i]
      const av = samplesA[i]
      const bv = samplesB[i]
      let bestC = 0
      let bestD = Infinity
      for (let c = 0; c < K; c++) {
        const dL = lv - cL[c]
        const dA = av - cA[c]
        const dB = bv - cB[c]
        const d = dL * dL + (dA * dA + dB * dB) * 1.35
        if (d < bestD) {
          bestD = d
          bestC = c
        }
      }
      sumL[bestC] += lv
      sumA[bestC] += av
      sumB[bestC] += bv
      counts[bestC]++
    }

    for (let c = 0; c < K; c++) {
      if (counts[c] > 0) {
        const inv = 1 / counts[c]
        cL[c] = sumL[c] * inv
        cA[c] = sumA[c] * inv
        cB[c] = sumB[c] * inv
      }
    }
  }

  // Sort palette from darkest to lightest & apply optional Pixelcore Hue-Shift shading
  const order = Array.from({ length: K }, (_, i) => i).sort((u, v) => cL[u] - cL[v])
  const hs = Math.max(0, Math.min(1, hueShiftAmount / 100))
  const seen = new Set<string>()
  const hexes: string[] = []

  for (const c of order) {
    const L = cL[c]
    let a = cA[c]
    let b = cB[c]
    if (hs > 0.01) {
      // Cool violet-blue tilt in shadows (L < 0.45), warm sunlit amber tilt in highlights (L > 0.62)
      const shadowWeight = Math.max(0, (0.48 - L) / 0.48)
      const lightWeight = Math.max(0, (L - 0.58) / 0.42)
      b += (lightWeight * 0.028 - shadowWeight * 0.032) * hs
      a += (shadowWeight * 0.012 + lightWeight * 0.006) * hs
    }
    const [r, g, bl] = oklabToRgbBytes(L, a, b)
    const hex = rgbBytesToHex(r, g, bl)
    if (!seen.has(hex)) {
      seen.add(hex)
      hexes.push(hex)
    }
  }

  return hexes.length > 0 ? hexes : ['#141414', '#faf6ec']
}

// ============================================================================
// Cached 32x32x32 OKLab Nearest-Palette 3D LUT (O(1) Lookup!)
// ============================================================================

interface PaletteLutEntry {
  key: string
  palR: Uint8Array
  palG: Uint8Array
  palB: Uint8Array
  /** 32*32*32 table mapping quantized RGB555 -> nearest palette index in OKLab */
  lut: Uint8Array
}

let cachedLut: PaletteLutEntry | null = null

function getPaletteLut(paletteHex: readonly string[]): PaletteLutEntry {
  const key = paletteHex.join(',')
  if (cachedLut && cachedLut.key === key) return cachedLut

  const count = Math.max(1, Math.min(255, paletteHex.length))
  const palR = new Uint8Array(count)
  const palG = new Uint8Array(count)
  const palB = new Uint8Array(count)
  const palL = new Float32Array(count)
  const palA = new Float32Array(count)
  const palBb = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    const [r, g, b] = hexToRgbBytes(paletteHex[i])
    palR[i] = r
    palG[i] = g
    palB[i] = b
    const [L, a, bb] = rgbBytesToOklab(r, g, b)
    palL[i] = L
    palA[i] = a
    palBb[i] = bb
  }

  const lut = new Uint8Array(32 * 32 * 32)
  let ptr = 0
  for (let ri = 0; ri < 32; ri++) {
    const r = (ri << 3) | (ri >> 2)
    for (let gi = 0; gi < 32; gi++) {
      const g = (gi << 3) | (gi >> 2)
      for (let bi = 0; bi < 32; bi++) {
        const b = (bi << 3) | (bi >> 2)
        const [L, a, bb] = rgbBytesToOklab(r, g, b)
        let best = 0
        let bestD = Infinity
        for (let p = 0; p < count; p++) {
          const dL = L - palL[p]
          const dA = a - palA[p]
          const dB = bb - palBb[p]
          const d = dL * dL + (dA * dA + dB * dB) * 1.28
          if (d < bestD) {
            bestD = d
            best = p
          }
        }
        lut[ptr++] = best
      }
    }
  }

  cachedLut = { key, palR, palG, palB, lut }
  return cachedLut
}

// ============================================================================
// Ordered Dither Matrices
// ============================================================================

const BAYER_2 = [
  [0, 2],
  [3, 1],
]

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

const BAYER_8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
]

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v)
}

/**
 * High-quality multi-step / crisp downsampling onto the virtual pixel grid.
 */
function sampleToPixelGrid(
  source: HTMLImageElement | HTMLCanvasElement,
  gridW: number,
  gridH: number,
  mode: DownsampleMode,
): ImageData {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height

  const dst = document.createElement('canvas')
  dst.width = gridW
  dst.height = gridH
  const dCtx = dst.getContext('2d', { willReadFrequently: true })
  if (!dCtx) throw new Error('Canvas 2D context unavailable')

  if (mode === 'nearest') {
    dCtx.imageSmoothingEnabled = false
    dCtx.drawImage(source, 0, 0, gridW, gridH)
    return dCtx.getImageData(0, 0, gridW, gridH)
  }

  // Progressive 2x halving prevents moire aliasing on high-res 4K smartphone photos
  let cur: HTMLImageElement | HTMLCanvasElement = source
  let curW = srcW
  let curH = srcH

  while (curW > gridW * 2 && curH > gridH * 2) {
    const nextW = Math.max(gridW, Math.round(curW * 0.5))
    const nextH = Math.max(gridH, Math.round(curH * 0.5))
    const step = document.createElement('canvas')
    step.width = nextW
    step.height = nextH
    const sCtx = step.getContext('2d')
    if (!sCtx) break
    sCtx.imageSmoothingEnabled = true
    sCtx.imageSmoothingQuality = 'high'
    sCtx.drawImage(cur, 0, 0, nextW, nextH)
    cur = step
    curW = nextW
    curH = nextH
  }

  dCtx.imageSmoothingEnabled = true
  dCtx.imageSmoothingQuality = 'high'
  dCtx.drawImage(cur, 0, 0, gridW, gridH)
  return dCtx.getImageData(0, 0, gridW, gridH)
}

/**
 * Edge-preserving unsharp mask on the virtual pixel grid (keeps eyes, silhouettes, and lines crisp).
 */
function applyUnsharpMask(data: Float32Array, w: number, h: number, amount: number): void {
  if (amount <= 0.01) return
  const src = new Float32Array(data)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4
      if (src[idx + 3] < 128) continue
      const u = ((y - 1) * w + x) * 4
      const d = ((y + 1) * w + x) * 4
      const l = (y * w + (x - 1)) * 4
      const r = (y * w + (x + 1)) * 4
      for (let c = 0; c < 3; c++) {
        const blur = (src[u + c] + src[d + c] + src[l + c] + src[r + c] + src[idx + c] * 2) / 6
        const diff = src[idx + c] - blur
        // Slight threshold ignores flat noise while sharpening real edges
        if (Math.abs(diff) > 3.5) {
          data[idx + c] = Math.max(0, Math.min(255, src[idx + c] + diff * amount))
        }
      }
    }
  }
}

/**
 * Removes isolated 1px "orphan" noise speckles (classic pixel-art hand-cleanup heuristic).
 */
function cleanOrphanPixels(
  indices: Uint8Array,
  alphaMask: Uint8Array,
  w: number,
  h: number,
  level: 1 | 2,
): void {
  const minAgree = level === 2 ? 6 : 7
  const orig = new Uint8Array(indices)
  const counts = new Uint8Array(256)
  const touched: number[] = []

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x
      if (!alphaMask[p]) continue
      const center = orig[p]
      let sameCount = 0
      let bestColor = center
      let bestCount = 0
      touched.length = 0

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const np = (y + dy) * w + (x + dx)
          if (!alphaMask[np]) continue
          const c = orig[np]
          if (c === center) {
            sameCount++
          } else {
            if (counts[c] === 0) touched.push(c)
            counts[c]++
            if (counts[c] > bestCount) {
              bestCount = counts[c]
              bestColor = c
            }
          }
        }
      }

      if (sameCount === 0 && bestCount >= minAgree) {
        indices[p] = bestColor
      }

      for (let i = 0; i < touched.length; i++) counts[touched[i]] = 0
    }
  }
}

/**
 * Main high-performance OKLab pixel-art & dithering renderer.
 */
export function renderPixelArt(
  source: HTMLImageElement | HTMLCanvasElement,
  options: PixelArtOptions,
): PixelArtResult {
  const t0 = performance.now()
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height
  const safeSrcW = Math.max(1, srcW)
  const safeSrcH = Math.max(1, srcH)

  const longEdge = Math.max(16, Math.min(512, Math.round(options.targetGridLongEdge)))
  const scale = longEdge / Math.max(safeSrcW, safeSrcH)
  const gridW = Math.max(8, Math.round(safeSrcW * scale))
  const gridH = Math.max(8, Math.round(safeSrcH * scale))

  const sampled = sampleToPixelGrid(source, gridW, gridH, options.downsample)
  const totalPixels = gridW * gridH

  // Pre-adjustments (brightness, contrast, saturation, optional hue-shift pre-tint)
  const brightOffset = Number.isFinite(options.brightness) ? options.brightness * 2.2 : 0
  const contrastFactor = Number.isFinite(options.contrast) ? options.contrast / 100 : 1
  const satFactor = Number.isFinite(options.saturation) ? options.saturation / 100 : 1
  const hueShiftNorm = Math.max(0, Math.min(1, (options.hueShift || 0) / 100))

  const buf = new Float32Array(totalPixels * 4)
  const alphaMask = new Uint8Array(totalPixels)

  for (let i = 0; i < totalPixels; i++) {
    const idx = i << 2
    const a = sampled.data[idx + 3]
    alphaMask[i] = a >= 128 ? 1 : 0

    let r = (sampled.data[idx] - 128) * contrastFactor + 128 + brightOffset
    let g = (sampled.data[idx + 1] - 128) * contrastFactor + 128 + brightOffset
    let b = (sampled.data[idx + 2] - 128) * contrastFactor + 128 + brightOffset

    // Saturation boost around Rec.709 luminance
    const luma = r * 0.2126 + g * 0.7152 + b * 0.0722
    r = luma + (r - luma) * satFactor
    g = luma + (g - luma) * satFactor
    b = luma + (b - luma) * satFactor

    // Subtle cool-shadow / warm-highlight artistic shift for non-adaptive palettes too
    if (hueShiftNorm > 0.01 && options.paletteId !== 'adaptive') {
      const lNorm = Math.max(0, Math.min(1, luma / 255))
      const sh = Math.max(0, (0.42 - lNorm) / 0.42) * hueShiftNorm
      const hi = Math.max(0, (lNorm - 0.62) / 0.38) * hueShiftNorm
      r += hi * 14 - sh * 8
      g += hi * 6 - sh * 4
      b += sh * 18 - hi * 10
    }

    buf[idx] = Math.max(0, Math.min(255, r))
    buf[idx + 1] = Math.max(0, Math.min(255, g))
    buf[idx + 2] = Math.max(0, Math.min(255, b))
    buf[idx + 3] = alphaMask[i] ? 255 : 0
  }

  // Optional edge-preserving sharpen for crisp silhouettes
  if (options.downsample === 'crisp' && options.sharpen > 0) {
    applyUnsharpMask(buf, gridW, gridH, (options.sharpen / 100) * 1.15)
  }

  // Resolve palette
  let paletteHex: string[]
  if (options.customPaletteHex && options.customPaletteHex.length >= 2) {
    paletteHex = [...options.customPaletteHex]
  } else if (options.paletteId === 'adaptive') {
    const preBytes = new Uint8ClampedArray(totalPixels * 4)
    for (let i = 0; i < buf.length; i++) preBytes[i] = clampByte(buf[i])
    paletteHex = extractAdaptivePaletteHex(preBytes, options.adaptiveColors, options.hueShift)
  } else {
    const preset =
      CURATED_PIXEL_PALETTES.find((p) => p.id === options.paletteId) ??
      CURATED_PIXEL_PALETTES[0]
    paletteHex = [...preset.colors]
  }

  const lutEntry = getPaletteLut(paletteHex)
  const { palR, palG, palB, lut } = lutEntry
  const indices = new Uint8Array(totalPixels)

  const strength = Math.max(0, Math.min(1, options.strength / 100))
  const algo = options.algorithm
  // Scale ordered dither amplitude inversely with palette size so 32-color palettes never over-dither
  const orderedAmp =
    (paletteHex.length <= 4 ? 84 : paletteHex.length <= 16 ? 56 : 38) * strength

  const lookupIdx = (r: number, g: number, b: number): number => {
    const ri = (r <= 0 ? 0 : r >= 255 ? 255 : r | 0) >> 3
    const gi = (g <= 0 ? 0 : g >= 255 ? 255 : g | 0) >> 3
    const bi = (b <= 0 ? 0 : b >= 255 ? 255 : b | 0) >> 3
    return lut[(ri << 10) | (gi << 5) | bi]
  }

  const spread = (
    x: number,
    y: number,
    er: number,
    eg: number,
    eb: number,
    w: number,
  ) => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return
    const p = y * gridW + x
    if (!alphaMask[p]) return
    const idx = p << 2
    buf[idx] += er * w
    buf[idx + 1] += eg * w
    buf[idx + 2] += eb * w
  }

  for (let y = 0; y < gridH; y++) {
    // Serpentine scan direction on error diffusion eliminates ugly diagonal streaking
    const reverse =
      (algo === 'floyd-steinberg' || algo === 'atkinson' || algo === 'jjn') && (y & 1) === 1
    const dir = reverse ? -1 : 1
    const xStart = reverse ? gridW - 1 : 0
    const xEnd = reverse ? -1 : gridW

    for (let x = xStart; x !== xEnd; x += dir) {
      const p = y * gridW + x
      if (!alphaMask[p]) continue
      const idx = p << 2
      let r = buf[idx]
      let g = buf[idx + 1]
      let b = buf[idx + 2]

      if (algo === 'bayer2') {
        const th = (BAYER_2[y & 1][x & 1] / 4 - 0.375) * orderedAmp
        r += th
        g += th
        b += th
      } else if (algo === 'bayer4') {
        const th = (BAYER_4[y & 3][x & 3] / 16 - 0.46875) * orderedAmp
        r += th
        g += th
        b += th
      } else if (algo === 'bayer8') {
        const th = (BAYER_8[y & 7][x & 7] / 64 - 0.4921875) * orderedAmp
        r += th
        g += th
        b += th
      }

      const rClamped = clampByte(r)
      const gClamped = clampByte(g)
      const bClamped = clampByte(b)
      const pi = lookupIdx(rClamped, gClamped, bClamped)
      indices[p] = pi

      if (algo === 'floyd-steinberg') {
        const er = (rClamped - palR[pi]) * strength
        const eg = (gClamped - palG[pi]) * strength
        const eb = (bClamped - palB[pi]) * strength
        spread(x + dir, y, er, eg, eb, 7 / 16)
        spread(x - dir, y + 1, er, eg, eb, 3 / 16)
        spread(x, y + 1, er, eg, eb, 5 / 16)
        spread(x + dir, y + 1, er, eg, eb, 1 / 16)
      } else if (algo === 'atkinson') {
        const er = (rClamped - palR[pi]) * strength
        const eg = (gClamped - palG[pi]) * strength
        const eb = (bClamped - palB[pi]) * strength
        const f = 1 / 8
        spread(x + dir, y, er, eg, eb, f)
        spread(x + dir * 2, y, er, eg, eb, f)
        spread(x - dir, y + 1, er, eg, eb, f)
        spread(x, y + 1, er, eg, eb, f)
        spread(x + dir, y + 1, er, eg, eb, f)
        spread(x, y + 2, er, eg, eb, f)
      } else if (algo === 'jjn') {
        const er = (rClamped - palR[pi]) * strength
        const eg = (gClamped - palG[pi]) * strength
        const eb = (bClamped - palB[pi]) * strength
        spread(x + dir, y, er, eg, eb, 7 / 48)
        spread(x + dir * 2, y, er, eg, eb, 5 / 48)
        spread(x - dir * 2, y + 1, er, eg, eb, 3 / 48)
        spread(x - dir, y + 1, er, eg, eb, 5 / 48)
        spread(x, y + 1, er, eg, eb, 7 / 48)
        spread(x + dir, y + 1, er, eg, eb, 5 / 48)
        spread(x + dir * 2, y + 1, er, eg, eb, 3 / 48)
        spread(x - dir * 2, y + 2, er, eg, eb, 1 / 48)
        spread(x - dir, y + 2, er, eg, eb, 3 / 48)
        spread(x, y + 2, er, eg, eb, 5 / 48)
        spread(x + dir, y + 2, er, eg, eb, 3 / 48)
        spread(x + dir * 2, y + 2, er, eg, eb, 1 / 48)
      }
    }
  }

  // Optional orphan-pixel denoising pass
  if (options.cleanOrphans === 1 || options.cleanOrphans === 2) {
    cleanOrphanPixels(indices, alphaMask, gridW, gridH, options.cleanOrphans)
  }

  // Write final native RGBA buffer
  const outRgba = new Uint8ClampedArray(totalPixels * 4)
  for (let p = 0; p < totalPixels; p++) {
    const idx = p << 2
    if (!alphaMask[p]) {
      outRgba[idx + 3] = 0
      continue
    }
    const pi = indices[p]
    outRgba[idx] = palR[pi]
    outRgba[idx + 1] = palG[pi]
    outRgba[idx + 2] = palB[pi]
    outRgba[idx + 3] = 255
  }

  // Optional crisp 1px sprite outline on transparent silhouettes
  if (options.outlineEnabled) {
    const [or, og, ob] = hexToRgbBytes(options.outlineColor)
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const p = y * gridW + x
        if (alphaMask[p]) continue
        const touchesOpaque =
          (x > 0 && alphaMask[p - 1]) ||
          (x < gridW - 1 && alphaMask[p + 1]) ||
          (y > 0 && alphaMask[p - gridW]) ||
          (y < gridH - 1 && alphaMask[p + gridW])
        if (touchesOpaque) {
          const idx = p << 2
          outRgba[idx] = or
          outRgba[idx + 1] = og
          outRgba[idx + 2] = ob
          outRgba[idx + 3] = 255
        }
      }
    }
  }

  const gridCanvas = document.createElement('canvas')
  gridCanvas.width = gridW
  gridCanvas.height = gridH
  const gCtx = gridCanvas.getContext('2d')
  if (gCtx) {
    gCtx.putImageData(new ImageData(outRgba, gridW, gridH), 0, 0)
  }

  return {
    gridW,
    gridH,
    rgba: outRgba,
    paletteHex,
    gridCanvas,
    renderMs: Math.max(0.1, performance.now() - t0),
  }
}

// ============================================================================
// Crisp Upscaled Canvas, Run-Length Merged SVG & Aseprite .gpl Exporters
// ============================================================================

export function renderScaledPixelCanvas(
  result: PixelArtResult,
  scale: number,
  options?: { showGrid?: boolean; scanlines?: boolean },
): HTMLCanvasElement {
  const s = Math.max(1, Math.min(16, Math.round(scale)))
  const out = document.createElement('canvas')
  out.width = result.gridW * s
  out.height = result.gridH * s
  const ctx = out.getContext('2d')
  if (!ctx) return out

  ctx.imageSmoothingEnabled = false
  ctx.drawImage(result.gridCanvas, 0, 0, out.width, out.height)

  if (options?.showGrid && s >= 4) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 1; x < result.gridW; x++) {
      const px = x * s + 0.5
      ctx.moveTo(px, 0)
      ctx.lineTo(px, out.height)
    }
    for (let y = 1; y < result.gridH; y++) {
      const py = y * s + 0.5
      ctx.moveTo(0, py)
      ctx.lineTo(out.width, py)
    }
    ctx.stroke()
  }

  if (options?.scanlines && s >= 3) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
    for (let y = 0; y < result.gridH; y++) {
      ctx.fillRect(0, y * s + s - 1, out.width, 1)
    }
  }

  return out
}

/**
 * Exports compact, razor-sharp SVG with horizontal run-length merging per row.
 */
export function buildPixelArtSvg(result: PixelArtResult, unitScale = 4): string {
  const { gridW, gridH, rgba } = result
  const s = Math.max(1, Math.round(unitScale))
  const w = gridW * s
  const h = gridH * s

  // Group horizontal runs by hex color for ultra-clean compact SVG
  const pathsByColor = new Map<string, string[]>()
  for (let y = 0; y < gridH; y++) {
    let x = 0
    while (x < gridW) {
      const idx = (y * gridW + x) << 2
      if (rgba[idx + 3] < 128) {
        x++
        continue
      }
      const r = rgba[idx]
      const g = rgba[idx + 1]
      const b = rgba[idx + 2]
      let run = 1
      while (x + run < gridW) {
        const nIdx = (y * gridW + x + run) << 2
        if (
          rgba[nIdx + 3] >= 128 &&
          rgba[nIdx] === r &&
          rgba[nIdx + 1] === g &&
          rgba[nIdx + 2] === b
        ) {
          run++
        } else {
          break
        }
      }
      const hex = rgbBytesToHex(r, g, b)
      let list = pathsByColor.get(hex)
      if (!list) {
        list = []
        pathsByColor.set(hex, list)
      }
      list.push(`M${x * s},${y * s}h${run * s}v${s}h-${run * s}z`)
      x += run
    }
  }

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">`,
  ]
  for (const [hex, segs] of pathsByColor) {
    parts.push(`<path fill="${hex}" d="${segs.join('')}"/>`)
  }
  parts.push('</svg>')
  return parts.join('\n')
}

export function buildGplPaletteText(name: string, colors: readonly string[]): string {
  const safeName = name.replace(/[\r\n]/g, ' ').trim() || 'PaneTool Palette'
  const lines = [
    'GIMP Palette',
    `Name: ${safeName}`,
    'Columns: 8',
    '# Generated by PaneTool Pixel Art & Dithering Lab',
  ]
  for (const hex of colors) {
    const [r, g, b] = hexToRgbBytes(hex)
    lines.push(
      `${String(r).padStart(3, ' ')} ${String(g).padStart(3, ' ')} ${String(b).padStart(3, ' ')}\t${hex.toUpperCase()}`,
    )
  }
  return lines.join('\n') + '\n'
}
