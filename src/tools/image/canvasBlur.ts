/**
 * Browser-independent pixel-level Gaussian-approximated blur for Canvas 2D.
 *
 * Safari (desktop & iOS) and hardened browsers can disable or ignore
 * `CanvasRenderingContext2D.filter`, which would silently leave sensitive
 * regions unredacted. Running a 3-pass separable sliding-window box blur on
 * pixel buffers guarantees privacy redaction always takes effect.
 */

function boxBlurHorizontal(
  src: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  radius: number,
): void {
  const invDiv = 1 / (radius * 2 + 1)
  for (let y = 0; y < h; y++) {
    const row = y * w * 4
    let r = src[row] * (radius + 1)
    let g = src[row + 1] * (radius + 1)
    let b = src[row + 2] * (radius + 1)
    let a = src[row + 3] * (radius + 1)

    for (let i = 1; i <= radius; i++) {
      const idx = row + Math.min(i, w - 1) * 4
      r += src[idx]
      g += src[idx + 1]
      b += src[idx + 2]
      a += src[idx + 3]
    }

    for (let x = 0; x < w; x++) {
      const out = row + x * 4
      dst[out] = r * invDiv
      dst[out + 1] = g * invDiv
      dst[out + 2] = b * invDiv
      dst[out + 3] = a * invDiv

      const addIdx = row + Math.min(x + radius + 1, w - 1) * 4
      const subIdx = row + Math.max(x - radius, 0) * 4
      r += src[addIdx] - src[subIdx]
      g += src[addIdx + 1] - src[subIdx + 1]
      b += src[addIdx + 2] - src[subIdx + 2]
      a += src[addIdx + 3] - src[subIdx + 3]
    }
  }
}

function boxBlurVertical(
  src: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  radius: number,
): void {
  const invDiv = 1 / (radius * 2 + 1)
  const stride = w * 4
  for (let x = 0; x < w; x++) {
    const col = x * 4
    let r = src[col] * (radius + 1)
    let g = src[col + 1] * (radius + 1)
    let b = src[col + 2] * (radius + 1)
    let a = src[col + 3] * (radius + 1)

    for (let i = 1; i <= radius; i++) {
      const idx = Math.min(i, h - 1) * stride + col
      r += src[idx]
      g += src[idx + 1]
      b += src[idx + 2]
      a += src[idx + 3]
    }

    for (let y = 0; y < h; y++) {
      const out = y * stride + col
      dst[out] = r * invDiv
      dst[out + 1] = g * invDiv
      dst[out + 2] = b * invDiv
      dst[out + 3] = a * invDiv

      const addIdx = Math.min(y + radius + 1, h - 1) * stride + col
      const subIdx = Math.max(y - radius, 0) * stride + col
      r += src[addIdx] - src[subIdx]
      g += src[addIdx + 1] - src[subIdx + 1]
      b += src[addIdx + 2] - src[subIdx + 2]
      a += src[addIdx + 3] - src[subIdx + 3]
    }
  }
}

/**
 * Applies a 3-pass separable box blur (closely approximating a Gaussian blur
 * with sigma ~= radiusPx) directly to an ImageData buffer in place.
 */
export function blurImageData(imageData: ImageData, radiusPx: number): void {
  const { width: w, height: h, data } = imageData
  const radius = Math.max(1, Math.round(radiusPx))
  if (w < 2 && h < 2) return

  const len = data.length
  const bufA = new Float32Array(len)
  const bufB = new Float32Array(len)

  for (let i = 0; i < len; i += 4) {
    const alpha = data[i + 3]
    if (alpha === 255) {
      bufA[i] = data[i]
      bufA[i + 1] = data[i + 1]
      bufA[i + 2] = data[i + 2]
      bufA[i + 3] = 255
    } else if (alpha === 0) {
      bufA[i] = 0
      bufA[i + 1] = 0
      bufA[i + 2] = 0
      bufA[i + 3] = 0
    } else {
      const factor = alpha / 255
      bufA[i] = data[i] * factor
      bufA[i + 1] = data[i + 1] * factor
      bufA[i + 2] = data[i + 2] * factor
      bufA[i + 3] = alpha
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    boxBlurHorizontal(bufA, bufB, w, h, radius)
    boxBlurVertical(bufB, bufA, w, h, radius)
  }

  for (let i = 0; i < len; i += 4) {
    const alpha = bufA[i + 3]
    if (alpha >= 254.5) {
      data[i] = Math.min(255, Math.max(0, Math.round(bufA[i])))
      data[i + 1] = Math.min(255, Math.max(0, Math.round(bufA[i + 1])))
      data[i + 2] = Math.min(255, Math.max(0, Math.round(bufA[i + 2])))
      data[i + 3] = 255
    } else if (alpha <= 0.5) {
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 0
    } else {
      const inv = 255 / alpha
      data[i] = Math.min(255, Math.max(0, Math.round(bufA[i] * inv)))
      data[i + 1] = Math.min(255, Math.max(0, Math.round(bufA[i + 1] * inv)))
      data[i + 2] = Math.min(255, Math.max(0, Math.round(bufA[i + 2] * inv)))
      data[i + 3] = Math.min(255, Math.max(0, Math.round(alpha)))
    }
  }
}

function computeBlurWorkScale(width: number, height: number, blurPx: number): number {
  const maxWorkPixels = 600_000
  if (blurPx < 4 || width * height <= maxWorkPixels) return 1
  const areaScale = Math.sqrt(maxWorkPixels / (width * height))
  return Math.min(1, Math.max(areaScale, 2 / blurPx))
}

/**
 * Renders a blurred full-size canvas from `source` without relying on `ctx.filter`.
 */
export function renderBlurredCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
  blurPx: number,
): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const outCtx = out.getContext('2d')
  if (!outCtx || width <= 0 || height <= 0) return out

  const radius = Math.max(1, blurPx)
  const scale = computeBlurWorkScale(width, height, radius)
  const sw = Math.max(1, Math.round(width * scale))
  const sh = Math.max(1, Math.round(height * scale))

  const work = document.createElement('canvas')
  work.width = sw
  work.height = sh
  const workCtx = work.getContext('2d')
  if (!workCtx) {
    outCtx.drawImage(source, 0, 0, width, height)
    return out
  }

  workCtx.imageSmoothingEnabled = true
  workCtx.imageSmoothingQuality = 'high'
  workCtx.drawImage(source, 0, 0, sw, sh)

  const imgData = workCtx.getImageData(0, 0, sw, sh)
  blurImageData(imgData, Math.max(1, radius * scale))
  workCtx.putImageData(imgData, 0, 0)

  outCtx.imageSmoothingEnabled = true
  outCtx.imageSmoothingQuality = 'high'
  outCtx.drawImage(work, 0, 0, sw, sh, 0, 0, width, height)
  return out
}

/**
 * Draws a blurred copy of `rect` from `source` onto `ctx` (optionally clipped
 * by a custom `clipPath`) without relying on `ctx.filter`.
 */
export function drawBlurredRegion(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceW: number,
  sourceH: number,
  rect: { x: number; y: number; w: number; h: number },
  blurPx: number,
  clipPath?: () => void,
): void {
  const rx = Math.max(0, Math.floor(rect.x))
  const ry = Math.max(0, Math.floor(rect.y))
  const rw = Math.min(sourceW - rx, Math.ceil(rect.x + rect.w) - rx)
  const rh = Math.min(sourceH - ry, Math.ceil(rect.y + rect.h) - ry)
  if (rw <= 0 || rh <= 0) return

  const radius = Math.max(1, blurPx)
  const pad = Math.min(Math.ceil(radius * 2), 64)
  const px = Math.max(0, rx - pad)
  const py = Math.max(0, ry - pad)
  const pw = Math.min(sourceW - px, rx + rw + pad - px)
  const ph = Math.min(sourceH - py, ry + rh + pad - py)
  if (pw <= 0 || ph <= 0) return

  const scale = computeBlurWorkScale(pw, ph, radius)
  const sw = Math.max(1, Math.round(pw * scale))
  const sh = Math.max(1, Math.round(ph * scale))

  const work = document.createElement('canvas')
  work.width = sw
  work.height = sh
  const workCtx = work.getContext('2d')
  if (!workCtx) return

  workCtx.imageSmoothingEnabled = true
  workCtx.imageSmoothingQuality = 'high'
  workCtx.drawImage(source, px, py, pw, ph, 0, 0, sw, sh)

  const imgData = workCtx.getImageData(0, 0, sw, sh)
  blurImageData(imgData, Math.max(1, radius * scale))
  workCtx.putImageData(imgData, 0, 0)

  ctx.save()
  if (clipPath) {
    clipPath()
  } else {
    ctx.beginPath()
    ctx.rect(rect.x, rect.y, rect.w, rect.h)
  }
  ctx.clip()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(work, 0, 0, sw, sh, px, py, pw, ph)
  ctx.restore()
}
