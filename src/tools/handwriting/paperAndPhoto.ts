import { mulberry32 } from './strokePerturb'
import type { HandwritingParams, PerspectiveQuad } from './types'

/**
 * Procedural Paper Renderer + Photorealistic Post-Processing + Exact 4-Corner Homography Warp
 */

let cachedGrainCanvas: HTMLCanvasElement | null = null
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
      src[si] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r)
      src[si + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g)
      src[si + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b)
    }
  }
}

function getPaperGrainTile(): HTMLCanvasElement {
  if (cachedGrainCanvas) return cachedGrainCanvas
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const rng = mulberry32(99173)

  for (let i = 0; i < img.data.length; i += 4) {
    const n = Math.floor((rng() - 0.5) * 34 + 128)
    img.data[i] = n
    img.data[i + 1] = n - 2
    img.data[i + 2] = n - 5
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)

  // Add subtle paper fibers
  ctx.strokeStyle = 'rgba(120, 104, 82, 0.14)'
  ctx.lineWidth = 0.7
  for (let k = 0; k < 90; k++) {
    const x = rng() * size
    const y = rng() * size
    const len = 4 + rng() * 14
    const ang = rng() * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
    ctx.stroke()
  }

  cachedGrainCanvas = canvas
  return canvas
}

export interface CompositionMetrics {
  originX: number
  originY: number
  cellSize: number
  rowGap: number
  cols: number
  rows: number
}

export function computeCompositionMetrics(
  width: number,
  height: number,
  params: HandwritingParams,
): CompositionMetrics {
  const mLeft = width * params.marginLeft
  const mRight = width * params.marginRight
  const mTop = height * params.marginTop
  const mBottom = height * params.marginBottom
  const usableW = Math.max(120, width - mLeft - mRight)
  const usableH = Math.max(120, height - mTop - mBottom)

  const cols = Math.max(10, Math.min(30, Math.round(params.compositionCols)))
  const cellSize = usableW / cols
  const rowGap = cellSize * 0.24
  const rowStep = cellSize + rowGap
  const rows = Math.max(4, Math.floor((usableH + rowGap) / rowStep))

  return {
    originX: mLeft,
    originY: mTop,
    cellSize,
    rowGap,
    cols,
    rows,
  }
}

export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: HandwritingParams,
  scale: number,
  customPaperImage?: HTMLImageElement | null,
): void {
  // Base paper fill
  ctx.save()
  ctx.fillStyle = params.paperColor
  ctx.fillRect(0, 0, width, height)

  // Custom uploaded paper image
  if (params.paperTemplate === 'custom' && customPaperImage && customPaperImage.naturalWidth > 0) {
    const iw = customPaperImage.naturalWidth
    const ih = customPaperImage.naturalHeight
    if (params.customPaperFit === 'stretch') {
      ctx.drawImage(customPaperImage, 0, 0, width, height)
    } else if (params.customPaperFit === 'contain') {
      const ratio = Math.min(width / iw, height / ih)
      const dw = iw * ratio
      const dh = ih * ratio
      ctx.drawImage(customPaperImage, (width - dw) / 2, (height - dh) / 2, dw, dh)
    } else {
      // cover
      const ratio = Math.max(width / iw, height / ih)
      const dw = iw * ratio
      const dh = ih * ratio
      ctx.drawImage(customPaperImage, (width - dw) / 2, (height - dh) / 2, dw, dh)
    }
    ctx.restore()
    return
  }

  const mLeft = width * params.marginLeft
  const mRight = width * params.marginRight
  const mTop = height * params.marginTop
  const mBottom = height * params.marginBottom
  const lineStep = params.fontSize * params.lineHeight * scale

  if (params.paperTemplate === 'lined') {
    // Top header double rule
    ctx.strokeStyle = params.lineColor
    ctx.lineWidth = Math.max(1, 1.4 * scale)
    ctx.beginPath()
    ctx.moveTo(mLeft * 0.55, mTop - lineStep * 0.25)
    ctx.lineTo(width - mRight * 0.55, mTop - lineStep * 0.25)
    ctx.stroke()

    ctx.lineWidth = Math.max(0.8, 1.0 * scale)
    ctx.beginPath()
    for (let y = mTop + lineStep * 0.78; y <= height - mBottom + lineStep * 0.15; y += lineStep) {
      ctx.moveTo(mLeft * 0.55, y)
      ctx.lineTo(width - mRight * 0.55, y)
    }
    ctx.stroke()

    if (params.showMarginLine) {
      ctx.strokeStyle = params.marginLineColor
      ctx.lineWidth = Math.max(1, 1.3 * scale)
      const vx = Math.max(width * 0.06, mLeft - 14 * scale)
      ctx.beginPath()
      ctx.moveTo(vx, 0)
      ctx.lineTo(vx, height)
      ctx.stroke()
    }
  } else if (params.paperTemplate === 'cornell') {
    const headerY = mTop - lineStep * 0.3
    const summaryY = height - mBottom + lineStep * 0.35
    const cueX = Math.max(width * 0.16, mLeft - 18 * scale)

    // Horizontal ruled lines in notes zone
    ctx.strokeStyle = params.lineColor
    ctx.lineWidth = Math.max(0.8, 1.0 * scale)
    ctx.beginPath()
    for (let y = mTop + lineStep * 0.78; y < summaryY - lineStep * 0.2; y += lineStep) {
      ctx.moveTo(cueX, y)
      ctx.lineTo(width - mRight * 0.5, y)
    }
    ctx.stroke()

    // Structural Cornell dividers
    ctx.strokeStyle = params.marginLineColor
    ctx.lineWidth = Math.max(1.2, 1.8 * scale)
    ctx.beginPath()
    ctx.moveTo(width * 0.05, headerY)
    ctx.lineTo(width * 0.95, headerY)
    ctx.moveTo(width * 0.05, summaryY)
    ctx.lineTo(width * 0.95, summaryY)
    ctx.moveTo(cueX, headerY)
    ctx.lineTo(cueX, summaryY)
    ctx.stroke()
  } else if (params.paperTemplate === 'grid') {
    const step = Math.max(14 * scale, params.fontSize * 0.92 * scale)
    ctx.strokeStyle = params.lineColor
    ctx.lineWidth = Math.max(0.6, 0.85 * scale)
    ctx.globalAlpha = 0.65
    ctx.beginPath()
    for (let x = mLeft; x <= width - mRight + 1; x += step) {
      ctx.moveTo(x, mTop)
      ctx.lineTo(x, height - mBottom)
    }
    for (let y = mTop; y <= height - mBottom + 1; y += step) {
      ctx.moveTo(mLeft, y)
      ctx.lineTo(width - mRight, y)
    }
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.lineWidth = Math.max(1, 1.3 * scale)
    ctx.strokeRect(mLeft, mTop, width - mLeft - mRight, height - mTop - mBottom)
  } else if (params.paperTemplate === 'dot-grid') {
    const step = Math.max(14 * scale, params.fontSize * 0.92 * scale)
    ctx.fillStyle = params.lineColor
    const r = Math.max(1, 1.45 * scale)
    for (let y = mTop; y <= height - mBottom + 1; y += step) {
      for (let x = mLeft; x <= width - mRight + 1; x += step) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (params.paperTemplate === 'composition') {
    const m = computeCompositionMetrics(width, height, params)
    const totalW = m.cellSize * m.cols
    const totalH = m.rows * m.cellSize + (m.rows - 1) * m.rowGap

    // Outer double border
    ctx.strokeStyle = params.lineColor
    ctx.lineWidth = Math.max(1.4, 2.0 * scale)
    ctx.strokeRect(m.originX - 5 * scale, m.originY - 5 * scale, totalW + 10 * scale, totalH + 10 * scale)
    ctx.lineWidth = Math.max(0.9, 1.15 * scale)
    ctx.strokeRect(m.originX, m.originY, totalW, totalH)

    // Cells & row dividers
    for (let r = 0; r < m.rows; r++) {
      const ry = m.originY + r * (m.cellSize + m.rowGap)
      ctx.strokeStyle = params.lineColor
      ctx.lineWidth = Math.max(0.75, 0.95 * scale)
      ctx.strokeRect(m.originX, ry, totalW, m.cellSize)

      ctx.beginPath()
      for (let c = 1; c < m.cols; c++) {
        const cx = m.originX + c * m.cellSize
        ctx.moveTo(cx, ry)
        ctx.lineTo(cx, ry + m.cellSize)
      }
      ctx.stroke()

      // Every 100 chars marker in the gap below the row
      const charCountAtRowEnd = (r + 1) * m.cols
      if (charCountAtRowEnd % 100 === 0 && r < m.rows - 1) {
        ctx.fillStyle = params.lineColor
        ctx.font = `${Math.max(8, Math.round(m.rowGap * 0.82))}px sans-serif`
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(charCountAtRowEnd), m.originX + totalW - 2 * scale, ry + m.cellSize + m.rowGap * 0.5)
      }
    }
  }

  ctx.restore()
}

export function applyPhotoRealismPostProcess(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: HandwritingParams,
): void {
  // 1. Paper grain overlay
  if (params.paperGrain > 0.01) {
    ctx.save()
    const pattern = ctx.createPattern(getPaperGrainTile(), 'repeat')
    if (pattern) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.globalAlpha = Math.min(0.65, params.paperGrain * 0.55)
      ctx.fillStyle = pattern
      ctx.fillRect(0, 0, width, height)
    }
    ctx.restore()
  }

  // 2. Subtle paper fold / crease shadows
  if (params.paperFold > 0.01) {
    ctx.save()
    const strength = params.paperFold
    // Horizontal center crease
    const foldY = height * 0.5
    const bandH = height * 0.055
    const hGrad = ctx.createLinearGradient(0, foldY - bandH, 0, foldY + bandH)
    hGrad.addColorStop(0, 'rgba(0,0,0,0)')
    hGrad.addColorStop(0.46, `rgba(255,255,255,${(0.24 * strength).toFixed(3)})`)
    hGrad.addColorStop(0.5, `rgba(25,20,14,${(0.22 * strength).toFixed(3)})`)
    hGrad.addColorStop(0.56, `rgba(25,20,14,${(0.08 * strength).toFixed(3)})`)
    hGrad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = hGrad
    ctx.fillRect(0, foldY - bandH, width, bandH * 2)

    // Secondary light vertical crease when strength > 0.35
    if (strength > 0.35) {
      const foldX = width * 0.5
      const bandW = width * 0.04
      const vGrad = ctx.createLinearGradient(foldX - bandW, 0, foldX + bandW, 0)
      const vs = (strength - 0.3) * 0.8
      vGrad.addColorStop(0, 'rgba(0,0,0,0)')
      vGrad.addColorStop(0.48, `rgba(255,255,255,${(0.16 * vs).toFixed(3)})`)
      vGrad.addColorStop(0.51, `rgba(25,20,14,${(0.16 * vs).toFixed(3)})`)
      vGrad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = vGrad
      ctx.fillRect(foldX - bandW, 0, bandW * 2, height)
    }
    ctx.restore()
  }

  // 3. Directional desk lighting + warm/cool shadow gradient + subtle vignette
  if (params.lightingStrength > 0.01) {
    ctx.save()
    const rad = (params.lightingAngle * Math.PI) / 180
    const cx = width * 0.5
    const cy = height * 0.5
    const dx = Math.cos(rad) * width * 0.65
    const dy = Math.sin(rad) * height * 0.65

    const lightGrad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
    const s = params.lightingStrength
    lightGrad.addColorStop(0, `rgba(255, 250, 238, ${(0.24 * s).toFixed(3)})`)
    lightGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0)')
    lightGrad.addColorStop(1, `rgba(22, 18, 14, ${(0.34 * s).toFixed(3)})`)
    ctx.fillStyle = lightGrad
    ctx.fillRect(0, 0, width, height)

    // Soft corner vignette
    const radGrad = ctx.createRadialGradient(
      cx - dx * 0.2,
      cy - dy * 0.2,
      Math.min(width, height) * 0.35,
      cx,
      cy,
      Math.hypot(width, height) * 0.62,
    )
    radGrad.addColorStop(0, 'rgba(0,0,0,0)')
    radGrad.addColorStop(1, `rgba(18, 15, 10, ${(0.22 * s).toFixed(3)})`)
    ctx.fillStyle = radGrad
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  // 4. Camera sensor micro-noise
  if (params.photoNoise > 0.01) {
    const img = ctx.getImageData(0, 0, width, height)
    const data = img.data
    const amp = params.photoNoise * 26
    const rng = mulberry32(params.seed ^ 0x51a7c3)
    for (let i = 0; i < data.length; i += 4) {
      const n = (rng() - 0.5) * amp
      data[i] = Math.max(0, Math.min(255, data[i] + n))
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n))
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n))
    }
    ctx.putImageData(img, 0, 0)
  }

  // 5. Gentle lens softness
  if (params.cameraSoftness > 0.05 && width > 0 && height > 0) {
    if (supportsCanvasFilter()) {
      const temp = document.createElement('canvas')
      temp.width = width
      temp.height = height
      const tCtx = temp.getContext('2d')!
      tCtx.drawImage(ctx.canvas, 0, 0)
      ctx.save()
      ctx.filter = `blur(${params.cameraSoftness.toFixed(2)}px)`
      ctx.drawImage(temp, 0, 0)
      ctx.restore()
    } else {
      const img = ctx.getImageData(0, 0, width, height)
      applyGaussianBlurToImageData(img, params.cameraSoftness)
      ctx.putImageData(img, 0, 0)
    }
  }
}

/**
 * Solves an 8x8 linear system Ax = b via Gaussian elimination with partial pivoting.
 */
function solve8x8(A: number[][], b: number[]): number[] | null {
  const n = 8
  const M = A.map((row, i) => [...row, b[i]])

  for (let col = 0; col < n; col++) {
    let pivot = col
    let maxVal = Math.abs(M[col][col])
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(M[row][col])
      if (v > maxVal) {
        maxVal = v
        pivot = row
      }
    }
    if (maxVal < 1e-10) return null
    if (pivot !== col) {
      const tmp = M[col]
      M[col] = M[pivot]
      M[pivot] = tmp
    }
    const div = M[col][col]
    for (let j = col; j <= n; j++) M[col][j] /= div

    for (let row = 0; row < n; row++) {
      if (row === col) continue
      const factor = M[row][col]
      if (factor === 0) continue
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j]
      }
    }
  }

  return M.map((row) => row[n])
}

/**
 * Computes inverse homography matrix mapping destination pixel (dx, dy) -> source pixel (sx, sy)
 * given destination quad corners [tl, tr, br, bl] in pixel space and source rectangle (sw, sh).
 */
function computeInverseHomography(
  quadPx: Array<{ x: number; y: number }>,
  sw: number,
  sh: number,
): number[] | null {
  const srcPts = [
    { x: 0, y: 0 },
    { x: sw - 1, y: 0 },
    { x: sw - 1, y: sh - 1 },
    { x: 0, y: sh - 1 },
  ]

  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const dx = quadPx[i].x
    const dy = quadPx[i].y
    const sx = srcPts[i].x
    const sy = srcPts[i].y
    A.push([dx, dy, 1, 0, 0, 0, -sx * dx, -sx * dy])
    b.push(sx)
    A.push([0, 0, 0, dx, dy, 1, -sy * dx, -sy * dy])
    b.push(sy)
  }

  return solve8x8(A, b)
}

/**
 * Warps `srcCanvas` onto `dstCanvas` inside the normalized 4-corner quadrilateral `quad`
 * using exact inverse homography + bilinear filtering, with a soft desk drop shadow.
 */
export function applyPerspectiveWarp(
  srcCanvas: HTMLCanvasElement,
  dstCtx: CanvasRenderingContext2D,
  quad: PerspectiveQuad,
  bgColor: string,
): void {
  const w = srcCanvas.width
  const h = srcCanvas.height
  const quadPx = quad.map((pt) => ({ x: pt.x * w, y: pt.y * h }))

  // Draw desk surface + subtle paper drop shadow
  dstCtx.save()
  dstCtx.fillStyle = bgColor
  dstCtx.fillRect(0, 0, w, h)

  // Soft ambient shadow behind warped sheet
  dstCtx.save()
  dstCtx.shadowColor = 'rgba(0, 0, 0, 0.48)'
  dstCtx.shadowBlur = Math.max(14, w * 0.025)
  dstCtx.shadowOffsetX = w * 0.008
  dstCtx.shadowOffsetY = h * 0.012
  dstCtx.fillStyle = bgColor
  dstCtx.beginPath()
  dstCtx.moveTo(quadPx[0].x, quadPx[0].y)
  dstCtx.lineTo(quadPx[1].x, quadPx[1].y)
  dstCtx.lineTo(quadPx[2].x, quadPx[2].y)
  dstCtx.lineTo(quadPx[3].x, quadPx[3].y)
  dstCtx.closePath()
  dstCtx.fill()
  dstCtx.restore()
  dstCtx.restore()

  const H = computeInverseHomography(quadPx, w, h)
  if (!H) {
    dstCtx.drawImage(srcCanvas, 0, 0)
    return
  }

  const [h0, h1, h2, h3, h4, h5, h6, h7] = H
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true })!
  const srcData = srcCtx.getImageData(0, 0, w, h).data
  const dstImg = dstCtx.getImageData(0, 0, w, h)
  const dstData = dstImg.data

  // Tight bounding box of destination quad to skip outside pixels
  const minX = Math.max(0, Math.floor(Math.min(...quadPx.map((p) => p.x))))
  const maxX = Math.min(w - 1, Math.ceil(Math.max(...quadPx.map((p) => p.x))))
  const minY = Math.max(0, Math.floor(Math.min(...quadPx.map((p) => p.y))))
  const maxY = Math.min(h - 1, Math.ceil(Math.max(...quadPx.map((p) => p.y))))

  const maxSx = w - 1
  const maxSy = h - 1

  for (let y = minY; y <= maxY; y++) {
    const rowOff = y * w
    const numXBase = h1 * y + h2
    const numYBase = h4 * y + h5
    const denBase = h7 * y + 1

    for (let x = minX; x <= maxX; x++) {
      const den = h6 * x + denBase
      if (Math.abs(den) < 1e-8) continue
      const sx = (h0 * x + numXBase) / den
      const sy = (h3 * x + numYBase) / den

      if (sx < 0 || sy < 0 || sx > maxSx || sy > maxSy) continue

      const x0 = sx | 0
      const y0 = sy | 0
      const x1 = x0 < maxSx ? x0 + 1 : x0
      const y1 = y0 < maxSy ? y0 + 1 : y0
      const fx = sx - x0
      const fy = sy - y0
      const invFx = 1 - fx
      const invFy = 1 - fy

      const i00 = (y0 * w + x0) * 4
      const i10 = (y0 * w + x1) * 4
      const i01 = (y1 * w + x0) * 4
      const i11 = (y1 * w + x1) * 4

      const w00 = invFx * invFy
      const w10 = fx * invFy
      const w01 = invFx * fy
      const w11 = fx * fy

      const dOff = (rowOff + x) * 4
      dstData[dOff] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
      dstData[dOff + 1] =
        srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11
      dstData[dOff + 2] =
        srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11
      dstData[dOff + 3] = 255
    }
  }

  dstCtx.putImageData(dstImg, 0, 0)
}
