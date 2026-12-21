/**
 * Stroke-Level Connected-Component Perturbation Engine
 * Inspired by bamboostrip/Handwriting-simulator (FastEngine) & handright.
 *
 * Pipeline per glyph:
 * 1. Rasterize the character cleanly on a small padded offscreen canvas.
 * 2. Run 8-connected Component Labeling (Union-Find) on the alpha mask to separate
 *    independent strokes / radicals of the glyph.
 * 3. Apply seeded Gaussian micro-displacement (dx, dy), micro-rotation, micro-scale,
 *    and subtle ink density variation independently to each stroke component.
 * 4. Composite all perturbed strokes onto a target glyph canvas and draw it onto the page.
 */

export interface StrokePerturbConfig {
  offsetSigma: number // px at current render scale
  rotateSigmaRad: number // radians
  scaleSigma: number // e.g. 0.045
  inkVariation: number // 0..0.45
  strokeWeight: number // simulated nib boldness
  inkBleed: number // slight paper spread
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function gaussianRandom(rng: () => number): number {
  let u = 0
  let v = 0
  while (u === 0) u = rng()
  while (v === 0) v = rng()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

interface ComponentBox {
  root: number
  minX: number
  minY: number
  maxX: number
  maxY: number
  count: number
}

// Reusable scratch canvases to avoid GC churn across hundreds of characters per page
let scratchSrcCanvas: HTMLCanvasElement | null = null
let scratchSrcCtx: CanvasRenderingContext2D | null = null
let scratchCompCanvas: HTMLCanvasElement | null = null
let scratchCompCtx: CanvasRenderingContext2D | null = null
let scratchOutCanvas: HTMLCanvasElement | null = null
let scratchOutCtx: CanvasRenderingContext2D | null = null

function ensureScratchCanvases(size: number) {
  if (!scratchSrcCanvas) {
    scratchSrcCanvas = document.createElement('canvas')
    scratchSrcCtx = scratchSrcCanvas.getContext('2d', { willReadFrequently: true })
  }
  if (!scratchCompCanvas) {
    scratchCompCanvas = document.createElement('canvas')
    scratchCompCtx = scratchCompCanvas.getContext('2d')
  }
  if (!scratchOutCanvas) {
    scratchOutCanvas = document.createElement('canvas')
    scratchOutCtx = scratchOutCanvas.getContext('2d')
  }

  if (scratchSrcCanvas.width < size || scratchSrcCanvas.height < size) {
    scratchSrcCanvas.width = size
    scratchSrcCanvas.height = size
    scratchCompCanvas.width = size
    scratchCompCanvas.height = size
    scratchOutCanvas.width = size
    scratchOutCanvas.height = size
  }

  return {
    srcCanvas: scratchSrcCanvas,
    srcCtx: scratchSrcCtx!,
    compCanvas: scratchCompCanvas,
    compCtx: scratchCompCtx!,
    outCanvas: scratchOutCanvas,
    outCtx: scratchOutCtx!,
  }
}

/**
 * Draws a single glyph with per-stroke connected-component perturbation
 * centered at (cx, cy) on `targetCtx`.
 */
export function drawPerturbedGlyph(
  targetCtx: CanvasRenderingContext2D,
  char: string,
  cx: number,
  cy: number,
  fontCss: string,
  fontSizePx: number,
  inkColor: string,
  baseAlpha: number,
  charRotationRad: number,
  glyphSeed: number,
  cfg: StrokePerturbConfig,
): void {
  const pad = Math.max(10, Math.ceil(fontSizePx * 0.45))
  const boxSize = Math.min(220, Math.max(32, Math.ceil(fontSizePx + pad * 2)))
  const { srcCtx, compCanvas, compCtx, outCanvas, outCtx } = ensureScratchCanvases(boxSize)

  srcCtx.clearRect(0, 0, boxSize, boxSize)
  srcCtx.save()
  srcCtx.font = fontCss
  srcCtx.fillStyle = inkColor
  srcCtx.textAlign = 'center'
  srcCtx.textBaseline = 'middle'
  srcCtx.fillText(char, boxSize / 2, boxSize / 2)
  if (cfg.strokeWeight > 0.05) {
    srcCtx.strokeStyle = inkColor
    srcCtx.lineWidth = cfg.strokeWeight
    srcCtx.lineJoin = 'round'
    srcCtx.strokeText(char, boxSize / 2, boxSize / 2)
  }
  srcCtx.restore()

  const imgData = srcCtx.getImageData(0, 0, boxSize, boxSize)
  const data = imgData.data
  const totalPx = boxSize * boxSize

  // Two-pass 8-connected component labeling with union-find
  const labels = new Int32Array(totalPx)
  const parent = new Int32Array(Math.max(64, Math.ceil(totalPx / 4)))
  let nextLabel = 1

  const find = (x: number): number => {
    let r = x
    while (parent[r] !== r) r = parent[r]
    let curr = x
    while (parent[curr] !== r) {
      const next = parent[curr]
      parent[curr] = r
      curr = next
    }
    return r
  }

  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) {
      if (ra < rb) parent[rb] = ra
      else parent[ra] = rb
    }
  }

  const alphaThreshold = 20
  let fgCount = 0

  for (let y = 0; y < boxSize; y++) {
    const rowOff = y * boxSize
    for (let x = 0; x < boxSize; x++) {
      const idx = rowOff + x
      if (data[idx * 4 + 3] <= alphaThreshold) continue
      fgCount++

      let minNeighbor = 0
      const check = (nIdx: number) => {
        const nl = labels[nIdx]
        if (nl > 0) {
          if (minNeighbor === 0) {
            minNeighbor = nl
          } else if (nl !== minNeighbor) {
            union(minNeighbor, nl)
            if (nl < minNeighbor) minNeighbor = nl
          }
        }
      }

      if (x > 0) check(idx - 1)
      if (y > 0) {
        if (x > 0) check(idx - boxSize - 1)
        check(idx - boxSize)
        if (x + 1 < boxSize) check(idx - boxSize + 1)
      }

      if (minNeighbor === 0) {
        if (nextLabel >= parent.length) {
          // Extremely fragmented fallback: bail out to whole-glyph draw
          fgCount = 0
          break
        }
        const lbl = nextLabel++
        parent[lbl] = lbl
        labels[idx] = lbl
      } else {
        labels[idx] = minNeighbor
      }
    }
    if (fgCount === 0 && nextLabel > 1) break
  }

  if (fgCount === 0) {
    // Whitespace or empty glyph
    return
  }

  // Collect component bounding boxes
  const compMap = new Map<number, ComponentBox>()
  for (let y = 0; y < boxSize; y++) {
    const rowOff = y * boxSize
    for (let x = 0; x < boxSize; x++) {
      const idx = rowOff + x
      const raw = labels[idx]
      if (raw === 0) continue
      const root = find(raw)
      labels[idx] = root
      const box = compMap.get(root)
      if (!box) {
        compMap.set(root, { root, minX: x, minY: y, maxX: x, maxY: y, count: 1 })
      } else {
        if (x < box.minX) box.minX = x
        if (y < box.minY) box.minY = y
        if (x > box.maxX) box.maxX = x
        if (y > box.maxY) box.maxY = y
        box.count++
      }
    }
  }

  const components = Array.from(compMap.values())
  const rng = mulberry32(glyphSeed)

  outCtx.clearRect(0, 0, boxSize, boxSize)

  // If only 1 connected component (e.g. 'o', '一', '口'), still apply subtle stroke scale/jitter
  // For multi-stroke glyphs (most CJK chars & i/j/t/f/=/:/;), each stroke perturbs independently!
  const maxComponents = 28
  if (components.length > maxComponents) {
    // Fallback for decorative ultra-speckled fonts
    outCtx.drawImage(scratchSrcCanvas!, 0, 0, boxSize, boxSize, 0, 0, boxSize, boxSize)
  } else {
    for (const comp of components) {
      const cw = comp.maxX - comp.minX + 1
      const ch = comp.maxY - comp.minY + 1
      const compImg = compCtx.createImageData(cw, ch)
      const cData = compImg.data

      for (let y = comp.minY; y <= comp.maxY; y++) {
        const srcRow = y * boxSize
        const dstRow = (y - comp.minY) * cw
        for (let x = comp.minX; x <= comp.maxX; x++) {
          const sIdx = srcRow + x
          if (labels[sIdx] !== comp.root) continue
          const dOff = (dstRow + (x - comp.minX)) * 4
          const sOff = sIdx * 4
          cData[dOff] = data[sOff]
          cData[dOff + 1] = data[sOff + 1]
          cData[dOff + 2] = data[sOff + 2]
          cData[dOff + 3] = data[sOff + 3]
        }
      }

      compCtx.clearRect(0, 0, cw + 2, ch + 2)
      compCtx.putImageData(compImg, 0, 0)

      // Clamp extreme Gaussian tails so strokes never fly apart unnaturally
      const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))
      const dx = clamp(gaussianRandom(rng) * cfg.offsetSigma, cfg.offsetSigma * 2.2)
      const dy = clamp(gaussianRandom(rng) * cfg.offsetSigma, cfg.offsetSigma * 2.2)
      const rot = clamp(gaussianRandom(rng) * cfg.rotateSigmaRad, cfg.rotateSigmaRad * 2.1)
      const sx = 1 + clamp(gaussianRandom(rng) * cfg.scaleSigma, cfg.scaleSigma * 2.0)
      const sy = 1 + clamp(gaussianRandom(rng) * cfg.scaleSigma, cfg.scaleSigma * 2.0)
      const strokeAlpha = Math.max(
        0.55,
        Math.min(1, 1 - Math.abs(gaussianRandom(rng)) * cfg.inkVariation * 0.45),
      )

      const midX = comp.minX + cw / 2
      const midY = comp.minY + ch / 2

      outCtx.save()
      outCtx.globalAlpha = strokeAlpha
      outCtx.translate(midX + dx, midY + dy)
      outCtx.rotate(rot)
      outCtx.scale(sx, sy)
      outCtx.drawImage(compCanvas, 0, 0, cw, ch, -cw / 2, -ch / 2, cw, ch)
      outCtx.restore()
    }
  }

  targetCtx.save()
  targetCtx.translate(cx, cy)
  targetCtx.rotate(charRotationRad)
  targetCtx.globalAlpha = baseAlpha
  if (cfg.inkBleed > 0.05) {
    targetCtx.shadowColor = inkColor
    targetCtx.shadowBlur = cfg.inkBleed
  }
  targetCtx.drawImage(outCanvas, 0, 0, boxSize, boxSize, -boxSize / 2, -boxSize / 2, boxSize, boxSize)
  targetCtx.restore()
}
