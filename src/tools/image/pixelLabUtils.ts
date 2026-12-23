// Shared pure-TypeScript image processing algorithms:
// - Flood-fill & global solid background removal / color replacement
// - Lanczos-3 + Contrast Adaptive Sharpening (CAS) & EPX Scale2x upscaling
// - Pixel art & classic dithering (Floyd-Steinberg, Atkinson, Bayer 4x4/8x8)
// - ASCII / Unicode Block / Braille art rendering
// - Color blindness LMS simulation & RGB/Luminance histogram computation

export interface RgbTuple {
  r: number
  g: number
  b: number
}

export function hexToRgbTuple(hex: string): RgbTuple {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const num = parseInt(full, 16)
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  }
}

export function rgbTupleToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  )
}

/**
 * Removes or replaces a target color either globally or via contiguous flood-fill from seed points.
 */
export function applyChromaKey(
  imageData: ImageData,
  options: {
    targetColor: RgbTuple
    tolerance: number // 0..160 Euclidean RGB distance
    feather: number // 0..40 soft transition width
    contiguous: boolean
    seeds: Array<{ x: number; y: number }>
    mode: 'transparent' | 'replace'
    replaceColor?: RgbTuple
  },
): ImageData {
  const { width, height, data } = imageData
  const out = new Uint8ClampedArray(data)
  const { targetColor, tolerance, feather, contiguous, seeds, mode, replaceColor } = options
  const hardLimit = Math.max(1, tolerance * 2.2)
  const softLimit = hardLimit + Math.max(0, feather * 2.4)

  const colorDist = (idx: number) => {
    const dr = data[idx] - targetColor.r
    const dg = data[idx + 1] - targetColor.g
    const db = data[idx + 2] - targetColor.b
    return Math.sqrt(dr * dr + dg * dg + db * db)
  }

  const mask = new Float32Array(width * height) // 0 = keep, 1 = fully removed/replaced

  if (contiguous && seeds.length > 0) {
    const visited = new Uint8Array(width * height)
    const queue = new Int32Array(width * height)
    let head = 0
    let tail = 0

    for (const s of seeds) {
      const sx = Math.max(0, Math.min(width - 1, Math.round(s.x)))
      const sy = Math.max(0, Math.min(height - 1, Math.round(s.y)))
      const p = sy * width + sx
      if (!visited[p]) {
        visited[p] = 1
        queue[tail++] = p
      }
    }

    while (head < tail) {
      const p = queue[head++]
      const d = colorDist(p * 4)
      if (d <= softLimit) {
        mask[p] =
          d <= hardLimit
            ? 1
            : 1 - (d - hardLimit) / Math.max(1, softLimit - hardLimit)
        if (d <= hardLimit + feather * 1.2) {
          const x = p % width
          const y = Math.floor(p / width)
          const neighbors = [
            x > 0 ? p - 1 : -1,
            x < width - 1 ? p + 1 : -1,
            y > 0 ? p - width : -1,
            y < height - 1 ? p + width : -1,
          ]
          for (const n of neighbors) {
            if (n >= 0 && !visited[n]) {
              visited[n] = 1
              queue[tail++] = n
            }
          }
        }
      }
    }
  } else {
    for (let p = 0; p < width * height; p++) {
      const d = colorDist(p * 4)
      if (d <= hardLimit) {
        mask[p] = 1
      } else if (d <= softLimit) {
        mask[p] = 1 - (d - hardLimit) / Math.max(1, softLimit - hardLimit)
      }
    }
  }

  for (let p = 0; p < width * height; p++) {
    const m = mask[p]
    if (m <= 0) continue
    const idx = p * 4
    if (mode === 'transparent') {
      out[idx + 3] = Math.round(out[idx + 3] * (1 - m))
    } else if (replaceColor) {
      out[idx] = Math.round(out[idx] * (1 - m) + replaceColor.r * m)
      out[idx + 1] = Math.round(out[idx + 1] * (1 - m) + replaceColor.g * m)
      out[idx + 2] = Math.round(out[idx + 2] * (1 - m) + replaceColor.b * m)
    }
  }

  return new ImageData(out, width, height)
}

/**
 * High-quality upscaling algorithms:
 * - 'cas-lanczos': Separable Lanczos-3 resampling + AMD Contrast Adaptive Sharpening
 * - 'detail-sr': Edge-directed Lanczos + halo-free multi-scale detail restoration + gentle denoise
 * - 'pixel-epx': EPX / Scale2x pixel-art upscaling (repeated for 4x)
 */
export type UpscaleEngineMode = 'cas-lanczos' | 'detail-sr' | 'pixel-epx'

function sinc(x: number): number {
  if (x === 0) return 1
  const pix = Math.PI * x
  return Math.sin(pix) / pix
}

function lanczosKernel(x: number, a = 3): number {
  if (Math.abs(x) >= a) return 0
  return sinc(x) * sinc(x / a)
}

function lanczosResize(src: ImageData, dstW: number, dstH: number): ImageData {
  const { width: srcW, height: srcH, data: sData } = src
  const a = 3

  // Horizontal pass
  const tmp = new Float32Array(dstW * srcH * 4)
  const scaleX = srcW / dstW
  for (let dx = 0; dx < dstW; dx++) {
    const center = (dx + 0.5) * scaleX - 0.5
    const start = Math.max(0, Math.floor(center - a))
    const end = Math.min(srcW - 1, Math.ceil(center + a))
    const weights: number[] = []
    let sumW = 0
    for (let sx = start; sx <= end; sx++) {
      const w = lanczosKernel(sx - center, a)
      weights.push(w)
      sumW += w
    }
    const invW = sumW !== 0 ? 1 / sumW : 1
    for (let sy = 0; sy < srcH; sy++) {
      let r = 0
      let g = 0
      let b = 0
      let al = 0
      for (let i = 0; i < weights.length; i++) {
        const w = weights[i] * invW
        const sIdx = (sy * srcW + (start + i)) * 4
        r += sData[sIdx] * w
        g += sData[sIdx + 1] * w
        b += sData[sIdx + 2] * w
        al += sData[sIdx + 3] * w
      }
      const tIdx = (sy * dstW + dx) * 4
      tmp[tIdx] = r
      tmp[tIdx + 1] = g
      tmp[tIdx + 2] = b
      tmp[tIdx + 3] = al
    }
  }

  // Vertical pass
  const dst = new Uint8ClampedArray(dstW * dstH * 4)
  const scaleY = srcH / dstH
  for (let dy = 0; dy < dstH; dy++) {
    const center = (dy + 0.5) * scaleY - 0.5
    const start = Math.max(0, Math.floor(center - a))
    const end = Math.min(srcH - 1, Math.ceil(center + a))
    const weights: number[] = []
    let sumW = 0
    for (let sy = start; sy <= end; sy++) {
      const w = lanczosKernel(sy - center, a)
      weights.push(w)
      sumW += w
    }
    const invW = sumW !== 0 ? 1 / sumW : 1
    for (let dx = 0; dx < dstW; dx++) {
      let r = 0
      let g = 0
      let b = 0
      let al = 0
      for (let i = 0; i < weights.length; i++) {
        const w = weights[i] * invW
        const tIdx = ((start + i) * dstW + dx) * 4
        r += tmp[tIdx] * w
        g += tmp[tIdx + 1] * w
        b += tmp[tIdx + 2] * w
        al += tmp[tIdx + 3] * w
      }
      const dIdx = (dy * dstW + dx) * 4
      dst[dIdx] = Math.max(0, Math.min(255, Math.round(r)))
      dst[dIdx + 1] = Math.max(0, Math.min(255, Math.round(g)))
      dst[dIdx + 2] = Math.max(0, Math.min(255, Math.round(b)))
      dst[dIdx + 3] = Math.max(0, Math.min(255, Math.round(al)))
    }
  }

  return new ImageData(dst, dstW, dstH)
}

function applyContrastAdaptiveSharpen(img: ImageData, sharpness: number): ImageData {
  if (sharpness <= 0) return img
  const { width, height, data } = img
  const out = new Uint8ClampedArray(data)
  const peak = -(0.125 + sharpness * 0.085)

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const c = (y * width + x) * 4
      const n = ((y - 1) * width + x) * 4
      const s = ((y + 1) * width + x) * 4
      const w = (y * width + (x - 1)) * 4
      const e = (y * width + (x + 1)) * 4

      for (let ch = 0; ch < 3; ch++) {
        const vc = data[c + ch] / 255
        const vn = data[n + ch] / 255
        const vs = data[s + ch] / 255
        const vw = data[w + ch] / 255
        const ve = data[e + ch] / 255

        const minV = Math.min(vc, vn, vs, vw, ve)
        const maxV = Math.max(vc, vn, vs, vw, ve)
        const amp = Math.sqrt(Math.min(minV, 1 - maxV) / Math.max(0.001, maxV))
        const weight = amp * peak
        const res = (vc + weight * (vn + vs + vw + ve)) / (1 + 4 * weight)
        out[c + ch] = Math.max(0, Math.min(255, Math.round(res * 255)))
      }
    }
  }
  return new ImageData(out, width, height)
}

function scale2xEpx(src: ImageData): ImageData {
  const { width, height, data } = src
  const outW = width * 2
  const outH = height * 2
  const dst = new Uint8ClampedArray(outW * outH * 4)

  const pxEq = (a: number, b: number) =>
    data[a] === data[b] &&
    data[a + 1] === data[b + 1] &&
    data[a + 2] === data[b + 2] &&
    data[a + 3] === data[b + 3]

  const copyPx = (srcIdx: number, dstX: number, dstY: number) => {
    const d = (dstY * outW + dstX) * 4
    dst[d] = data[srcIdx]
    dst[d + 1] = data[srcIdx + 1]
    dst[d + 2] = data[srcIdx + 2]
    dst[d + 3] = data[srcIdx + 3]
  }

  for (let y = 0; y < height; y++) {
    const yUp = Math.max(0, y - 1)
    const yDn = Math.min(height - 1, y + 1)
    for (let x = 0; x < width; x++) {
      const xLt = Math.max(0, x - 1)
      const xRt = Math.min(width - 1, x + 1)
      const p = (y * width + x) * 4
      const a = (yUp * width + x) * 4
      const b = (y * width + xRt) * 4
      const c = (y * width + xLt) * 4
      const d = (yDn * width + x) * 4

      const abEq = pxEq(a, b)
      const acEq = pxEq(a, c)
      const dbEq = pxEq(d, b)
      const dcEq = pxEq(d, c)
      const adDiff = !pxEq(a, d)
      const cbDiff = !pxEq(c, b)

      copyPx(acEq && adDiff && cbDiff ? a : p, x * 2, y * 2)
      copyPx(abEq && adDiff && cbDiff ? b : p, x * 2 + 1, y * 2)
      copyPx(dcEq && adDiff && cbDiff ? c : p, x * 2, y * 2 + 1)
      copyPx(dbEq && adDiff && cbDiff ? d : p, x * 2 + 1, y * 2 + 1)
    }
  }
  return new ImageData(dst, outW, outH)
}

export function upscaleImageCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  options: {
    factor: 2 | 3 | 4
    engine: UpscaleEngineMode
    sharpness: number // 0..1
    denoise: number // 0..1
  },
): HTMLCanvasElement {
  const srcW = Math.max(
    1,
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width,
  )
  const srcH = Math.max(
    1,
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height,
  )

  // Guard maximum output canvas size (~4096px) while preserving exact aspect ratio
  const maxScale = Math.min(options.factor, 4096 / srcW, 4096 / srcH)
  const targetW = Math.max(1, Math.round(srcW * maxScale))
  const targetH = Math.max(1, Math.round(srcH * maxScale))

  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = srcW
  srcCanvas.height = srcH
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true })
  if (!sCtx) throw new Error('Canvas 2D context unavailable')
  sCtx.drawImage(source, 0, 0, srcW, srcH)
  let imgData = sCtx.getImageData(0, 0, srcW, srcH)

  let result: ImageData
  if (options.engine === 'pixel-epx') {
    let cur = scale2xEpx(imgData)
    if (options.factor === 4 && maxScale > 2) {
      cur = scale2xEpx(cur)
    }
    if (cur.width !== targetW || cur.height !== targetH) {
      const tmpC = document.createElement('canvas')
      tmpC.width = cur.width
      tmpC.height = cur.height
      tmpC.getContext('2d')?.putImageData(cur, 0, 0)
      const fin = document.createElement('canvas')
      fin.width = targetW
      fin.height = targetH
      const fCtx = fin.getContext('2d')
      if (fCtx) {
        fCtx.imageSmoothingEnabled = false
        fCtx.drawImage(tmpC, 0, 0, targetW, targetH)
      }
      return fin
    }
    result = cur
  } else {
    // Optional gentle edge-preserving denoise before detail-sr
    if (options.denoise > 0 && options.engine === 'detail-sr') {
      const { width, height, data } = imgData
      const smoothed = new Uint8ClampedArray(data)
      const strength = options.denoise * 0.65
      const threshold = 24 + options.denoise * 36
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const c = (y * width + x) * 4
          let rSum = data[c]
          let gSum = data[c + 1]
          let bSum = data[c + 2]
          let wSum = 1
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue
              const n = ((y + dy) * width + (x + dx)) * 4
              const diff =
                Math.abs(data[n] - data[c]) +
                Math.abs(data[n + 1] - data[c + 1]) +
                Math.abs(data[n + 2] - data[c + 2])
              if (diff < threshold) {
                rSum += data[n]
                gSum += data[n + 1]
                bSum += data[n + 2]
                wSum++
              }
            }
          }
          smoothed[c] = Math.round(data[c] * (1 - strength) + (rSum / wSum) * strength)
          smoothed[c + 1] = Math.round(
            data[c + 1] * (1 - strength) + (gSum / wSum) * strength,
          )
          smoothed[c + 2] = Math.round(
            data[c + 2] * (1 - strength) + (bSum / wSum) * strength,
          )
        }
      }
      imgData = new ImageData(smoothed, width, height)
    }

    if (options.engine === 'detail-sr' && options.factor === 4 && maxScale > 2) {
      // Progressive 2-stage upscale -> CAS -> final upscale -> CAS preserves aspect ratio and avoids downscaling
      const midScale = Math.sqrt(maxScale)
      const midW = Math.max(1, Math.round(srcW * midScale))
      const midH = Math.max(1, Math.round(srcH * midScale))
      const mid = applyContrastAdaptiveSharpen(
        lanczosResize(imgData, midW, midH),
        options.sharpness * 0.65,
      )
      result = applyContrastAdaptiveSharpen(
        lanczosResize(mid, targetW, targetH),
        options.sharpness,
      )
    } else {
      result = applyContrastAdaptiveSharpen(
        lanczosResize(imgData, targetW, targetH),
        options.sharpness,
      )
    }
  }

  const outCanvas = document.createElement('canvas')
  outCanvas.width = result.width
  outCanvas.height = result.height
  outCanvas.getContext('2d')?.putImageData(result, 0, 0)
  return outCanvas
}

// =========================================================================
// Pixel Art & Dithering
// =========================================================================

export type DitherAlgorithm = 'none' | 'floyd-steinberg' | 'atkinson' | 'bayer4' | 'bayer8'

export interface DitherPalettePreset {
  id: string
  label: string
  colors: string[]
}

export const DITHER_PALETTES: readonly DitherPalettePreset[] = [
  {
    id: 'ukiyoe',
    label: 'Ukiyo-e Woodblock',
    colors: ['#f4ecd8', '#d7b889', '#c23b2b', '#26466d', '#3e6b5c', '#1c1d21'],
  },
  {
    id: 'gameboy',
    label: 'GameBoy 4',
    colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'ink1bit',
    label: '1-Bit Ink & Paper',
    colors: ['#141414', '#faf6ec'],
  },
  {
    id: 'ansi16',
    label: 'ANSI BBS 16',
    colors: [
      '#000000', '#aa0000', '#00aa00', '#aa5500',
      '#0000aa', '#aa00aa', '#00aaaa', '#aaaaaa',
      '#555555', '#ff5555', '#55ff55', '#ffff55',
      '#5555ff', '#ff55ff', '#55ffff', '#ffffff',
    ],
  },
  {
    id: 'cga',
    label: 'Retro CGA',
    colors: ['#000000', '#55ffff', '#ff55ff', '#ffffff'],
  },
  {
    id: 'vapor',
    label: 'Synthwave 8',
    colors: ['#120458', '#2b0f54', '#7a04eb', '#fe75fe', '#ff00a0', '#00f0ff', '#fff066', '#ffffff'],
  },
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

function applyContrastChannel(v: number, factor: number): number {
  return Math.max(0, Math.min(255, (v - 128) * factor + 128))
}

export function renderPixelDither(
  source: HTMLImageElement | HTMLCanvasElement,
  options: {
    pixelSize: number // 1..24
    algorithm: DitherAlgorithm
    paletteHex: string[]
    strength: number // 0..1.5
    contrast: number // 50..180
  },
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height

  const ps = Math.max(1, Math.round(options.pixelSize))
  const gridW = Math.max(4, Math.round(srcW / ps))
  const gridH = Math.max(4, Math.round(srcH / ps))

  const small = document.createElement('canvas')
  small.width = gridW
  small.height = gridH
  const sCtx = small.getContext('2d', { willReadFrequently: true })
  if (!sCtx) throw new Error('Canvas 2D context unavailable')
  sCtx.drawImage(source, 0, 0, gridW, gridH)

  const img = sCtx.getImageData(0, 0, gridW, gridH)
  const contrastFactor = Number.isFinite(options.contrast) ? options.contrast / 100 : 1
  const buf = new Float32Array(img.data.length)
  for (let i = 0; i < img.data.length; i += 4) {
    buf[i] = applyContrastChannel(img.data[i], contrastFactor)
    buf[i + 1] = applyContrastChannel(img.data[i + 1], contrastFactor)
    buf[i + 2] = applyContrastChannel(img.data[i + 2], contrastFactor)
    buf[i + 3] = img.data[i + 3]
  }

  const pal = options.paletteHex.map(hexToRgbTuple)
  const nearest = (r: number, g: number, b: number): RgbTuple => {
    let best = pal[0]
    let bestD = Infinity
    for (const c of pal) {
      const dr = r - c.r
      const dg = g - c.g
      const db = b - c.b
      const d = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114
      if (d < bestD) {
        bestD = d
        best = c
      }
    }
    return best
  }

  const spreadError = (x: number, y: number, er: number, eg: number, eb: number, w: number) => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return
    const idx = (y * gridW + x) * 4
    buf[idx] += er * w
    buf[idx + 1] += eg * w
    buf[idx + 2] += eb * w
  }

  const strength = options.strength

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = (y * gridW + x) * 4
      let r = buf[idx]
      let g = buf[idx + 1]
      let b = buf[idx + 2]

      if (options.algorithm === 'bayer4') {
        const threshold = (BAYER_4[y & 3][x & 3] / 16 - 0.5) * 96 * strength
        r += threshold
        g += threshold
        b += threshold
      } else if (options.algorithm === 'bayer8') {
        const threshold = (BAYER_8[y & 7][x & 7] / 64 - 0.5) * 96 * strength
        r += threshold
        g += threshold
        b += threshold
      }

      const chosen = nearest(r, g, b)
      img.data[idx] = chosen.r
      img.data[idx + 1] = chosen.g
      img.data[idx + 2] = chosen.b

      if (options.algorithm === 'floyd-steinberg') {
        const er = (r - chosen.r) * strength
        const eg = (g - chosen.g) * strength
        const eb = (b - chosen.b) * strength
        spreadError(x + 1, y, er, eg, eb, 7 / 16)
        spreadError(x - 1, y + 1, er, eg, eb, 3 / 16)
        spreadError(x, y + 1, er, eg, eb, 5 / 16)
        spreadError(x + 1, y + 1, er, eg, eb, 1 / 16)
      } else if (options.algorithm === 'atkinson') {
        const er = (r - chosen.r) * strength
        const eg = (g - chosen.g) * strength
        const eb = (b - chosen.b) * strength
        const f = 1 / 8
        spreadError(x + 1, y, er, eg, eb, f)
        spreadError(x + 2, y, er, eg, eb, f)
        spreadError(x - 1, y + 1, er, eg, eb, f)
        spreadError(x, y + 1, er, eg, eb, f)
        spreadError(x + 1, y + 1, er, eg, eb, f)
        spreadError(x, y + 2, er, eg, eb, f)
      }
    }
  }

  sCtx.putImageData(img, 0, 0)

  const out = document.createElement('canvas')
  out.width = gridW * ps
  out.height = gridH * ps
  const oCtx = out.getContext('2d')
  if (oCtx) {
    oCtx.imageSmoothingEnabled = false
    oCtx.drawImage(small, 0, 0, out.width, out.height)
  }
  return out
}

// =========================================================================
// ASCII / Block / Braille Art
// =========================================================================

export type AsciiCharsetMode = 'standard' | 'dense' | 'blocks' | 'braille'

export function renderImageToAscii(
  source: HTMLImageElement | HTMLCanvasElement,
  options: {
    columns: number
    mode: AsciiCharsetMode
    invert: boolean
    contrast: number
    threshold?: number
  },
): { text: string; coloredRows: Array<Array<{ ch: string; color: string }>> } {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height

  const cols = Math.max(20, Math.min(200, Math.round(options.columns)))
  const aspect = srcH / Math.max(1, srcW)
  const contrastFactor = Number.isFinite(options.contrast) ? options.contrast / 100 : 1

  if (options.mode === 'braille') {
    // Each Braille char is 2x4 subpixels
    const pxW = cols * 2
    const rows = Math.max(8, Math.round(cols * aspect * 0.5))
    const pxH = rows * 4
    const c = document.createElement('canvas')
    c.width = pxW
    c.height = pxH
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return { text: '', coloredRows: [] }
    ctx.drawImage(source, 0, 0, pxW, pxH)
    const { data } = ctx.getImageData(0, 0, pxW, pxH)
    const thr = options.threshold ?? 128

    // Braille bit mapping:
    // (0,0):0x01 (0,1):0x02 (0,2):0x04 (0,3):0x40
    // (1,0):0x08 (1,1):0x10 (1,2):0x20 (1,3):0x80
    const bitMap = [
      [0x01, 0x08],
      [0x02, 0x10],
      [0x04, 0x20],
      [0x40, 0x80],
    ]

    const lines: string[] = []
    const coloredRows: Array<Array<{ ch: string; color: string }>> = []

    for (let r = 0; r < rows; r++) {
      let line = ''
      const rowCells: Array<{ ch: string; color: string }> = []
      for (let col = 0; col < cols; col++) {
        let bits = 0
        let sr = 0
        let sg = 0
        let sb = 0
        let count = 0
        for (let dy = 0; dy < 4; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const idx = ((r * 4 + dy) * pxW + (col * 2 + dx)) * 4
            const pr = applyContrastChannel(data[idx], contrastFactor)
            const pg = applyContrastChannel(data[idx + 1], contrastFactor)
            const pb = applyContrastChannel(data[idx + 2], contrastFactor)
            const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb
            const active = options.invert ? lum >= thr : lum < thr
            if (active) bits |= bitMap[dy][dx]
            sr += pr
            sg += pg
            sb += pb
            count++
          }
        }
        const ch = String.fromCharCode(0x2800 + bits)
        line += ch
        rowCells.push({
          ch,
          color: rgbTupleToHex(sr / count, sg / count, sb / count),
        })
      }
      lines.push(line)
      coloredRows.push(rowCells)
    }

    return { text: lines.join('\n'), coloredRows }
  }

  const ramps: Record<Exclude<AsciiCharsetMode, 'braille'>, string> = {
    standard: '@%#*+=-:. ',
    dense: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ',
    blocks: '█▓▒░ ',
  }
  const ramp = ramps[options.mode]
  // Monospace characters are roughly twice as tall as wide
  const rows = Math.max(10, Math.round(cols * aspect * 0.5))

  const c = document.createElement('canvas')
  c.width = cols
  c.height = rows
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return { text: '', coloredRows: [] }
  ctx.drawImage(source, 0, 0, cols, rows)
  const { data } = ctx.getImageData(0, 0, cols, rows)

  const lines: string[] = []
  const coloredRows: Array<Array<{ ch: string; color: string }>> = []

  for (let y = 0; y < rows; y++) {
    let line = ''
    const rowCells: Array<{ ch: string; color: string }> = []
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4
      const pr = applyContrastChannel(data[idx], contrastFactor)
      const pg = applyContrastChannel(data[idx + 1], contrastFactor)
      const pb = applyContrastChannel(data[idx + 2], contrastFactor)
      const lum = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255
      const norm = options.invert ? 1 - lum : lum
      const charIdx = Math.min(ramp.length - 1, Math.max(0, Math.floor(norm * ramp.length)))
      const ch = ramp[charIdx]
      line += ch
      rowCells.push({
        ch,
        color: rgbTupleToHex(pr, pg, pb),
      })
    }
    lines.push(line)
    coloredRows.push(rowCells)
  }

  return { text: lines.join('\n'), coloredRows }
}

// =========================================================================
// Color Blindness Simulation (Machado 2009 matrices) & RGB Histogram
// =========================================================================

export type ColorBlindType =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia'

const CB_MATRICES: Record<Exclude<ColorBlindType, 'normal'>, readonly number[]> = {
  protanopia: [
    0.152286, 1.052583, -0.204868,
    0.114503, 0.786281, 0.099216,
    -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968,
    0.280085, 0.672501, 0.047413,
    -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779,
    -0.078411, 0.930809, 0.147602,
    0.004733, 0.691367, 0.3039,
  ],
  achromatopsia: [
    0.2126, 0.7152, 0.0722,
    0.2126, 0.7152, 0.0722,
    0.2126, 0.7152, 0.0722,
  ],
}

export function simulateColorBlindCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  type: ColorBlindType,
  maxDim = 1200,
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height
  const scale = Math.min(1, maxDim / Math.max(1, srcW, srcH))
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))

  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return c
  ctx.drawImage(source, 0, 0, w, h)
  if (type === 'normal') return c

  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const m = CB_MATRICES[type]

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]
    const g = d[i + 1]
    const b = d[i + 2]
    d[i] = Math.max(0, Math.min(255, Math.round(r * m[0] + g * m[1] + b * m[2])))
    d[i + 1] = Math.max(0, Math.min(255, Math.round(r * m[3] + g * m[4] + b * m[5])))
    d[i + 2] = Math.max(0, Math.min(255, Math.round(r * m[6] + g * m[7] + b * m[8])))
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export interface ImageHistogramData {
  r: number[]
  g: number[]
  b: number[]
  luma: number[]
  meanLuma: number
  contrastStd: number
  clippedHighlightsPct: number
  clippedShadowsPct: number
}

export function computeImageHistogram(
  source: HTMLImageElement | HTMLCanvasElement,
): ImageHistogramData {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height
  const scale = Math.min(1, 512 / Math.max(1, srcW, srcH))
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))

  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  const r = new Array<number>(256).fill(0)
  const g = new Array<number>(256).fill(0)
  const b = new Array<number>(256).fill(0)
  const luma = new Array<number>(256).fill(0)
  if (!ctx) {
    return { r, g, b, luma, meanLuma: 0, contrastStd: 0, clippedHighlightsPct: 0, clippedShadowsPct: 0 }
  }

  ctx.drawImage(source, 0, 0, w, h)
  const d = ctx.getImageData(0, 0, w, h).data
  const total = w * h
  let sumL = 0
  let sumL2 = 0
  let highlights = 0
  let shadows = 0

  for (let i = 0; i < d.length; i += 4) {
    const rv = d[i]
    const gv = d[i + 1]
    const bv = d[i + 2]
    const lv = Math.min(255, Math.max(0, Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv)))
    r[rv]++
    g[gv]++
    b[bv]++
    luma[lv]++
    sumL += lv
    sumL2 += lv * lv
    if (lv >= 250) highlights++
    if (lv <= 5) shadows++
  }

  const meanLuma = sumL / Math.max(1, total)
  const variance = Math.max(0, sumL2 / Math.max(1, total) - meanLuma * meanLuma)

  return {
    r,
    g,
    b,
    luma,
    meanLuma,
    contrastStd: Math.sqrt(variance),
    clippedHighlightsPct: (highlights / Math.max(1, total)) * 100,
    clippedShadowsPct: (shadows / Math.max(1, total)) * 100,
  }
}
