/**
 * Shared binary-search quality + proportional auto-downscale helper for fitting
 * an encoded image canvas under a target byte budget (`targetBytes`).
 */

interface TargetSizeCandidate {
  blob: Blob
  usedWasm: boolean
}

interface TargetSizeSearchResult<T extends TargetSizeCandidate> {
  encoded: T
  canvas: HTMLCanvasElement
  qualityUsed: number | null
  autoDownscaled: boolean
}

export async function fitCanvasUnderTargetBytes<T extends TargetSizeCandidate>(options: {
  initialCanvas: HTMLCanvasElement
  targetBytes: number
  supportsQualitySearch: boolean
  allowDownscale: boolean
  qualityLo?: number
  qualityHi?: number
  initialQualitySteps: number
  downscaleQualitySteps?: number
  maxDownscaleStepsFast?: number
  maxDownscaleStepsWasm?: number
  isSlowEncoder?: boolean
  renderAtSize: (w: number, h: number) => HTMLCanvasElement | Promise<HTMLCanvasElement>
  encode: (canvas: HTMLCanvasElement, quality: number, probeOnly: boolean) => Promise<T>
}): Promise<TargetSizeSearchResult<T>> {
  const {
    targetBytes,
    supportsQualitySearch,
    allowDownscale,
    qualityLo = 8,
    qualityHi = 95,
    initialQualitySteps,
    downscaleQualitySteps = 4,
    maxDownscaleStepsFast = 5,
    maxDownscaleStepsWasm = 3,
    isSlowEncoder = false,
    renderAtSize,
    encode,
  } = options

  let canvas = options.initialCanvas
  let w = canvas.width
  let h = canvas.height
  let autoDownscaled = false

  const nextDownscaledSize = (
    currentBytes: number,
    safetyFactor: number,
  ): { w: number; h: number } | null => {
    const ratio = Math.sqrt(targetBytes / Math.max(1, currentBytes)) * safetyFactor
    const factor = Math.max(0.35, Math.min(0.85, ratio))
    const nextW = Math.max(1, Math.round(w * factor))
    const nextH = Math.max(1, Math.round(h * factor))
    if (nextW === w && nextH === h) return null
    return { w: nextW, h: nextH }
  }

  if (!supportsQualitySearch) {
    let encoded = await encode(canvas, 100, false)
    if (encoded.blob.size > targetBytes && allowDownscale) {
      const maxSteps = encoded.usedWasm ? maxDownscaleStepsWasm : 6
      for (
        let step = 0;
        step < maxSteps && encoded.blob.size > targetBytes && Math.max(w, h) > 64;
        step++
      ) {
        const next = nextDownscaledSize(encoded.blob.size, 0.9)
        if (!next) break
        w = next.w
        h = next.h
        canvas = await renderAtSize(w, h)
        autoDownscaled = true
        encoded = await encode(canvas, 100, false)
      }
    }
    return { encoded, canvas, qualityUsed: null, autoDownscaled }
  }

  const searchQuality = async (
    c: HTMLCanvasElement,
    loInit: number,
    hiInit: number,
    maxSteps: number,
  ): Promise<{ encoded: T; q: number; met: boolean }> => {
    const hiTry = await encode(c, hiInit, true)
    if (hiTry.blob.size <= targetBytes) {
      return { encoded: hiTry, q: hiInit, met: true }
    }
    const loTry = await encode(c, loInit, true)
    if (loTry.blob.size > targetBytes) {
      return { encoded: loTry, q: loInit, met: false }
    }

    let lo = loInit
    let hi = hiInit
    let best = loTry
    let bestQ = loInit
    const steps = isSlowEncoder || hiTry.usedWasm ? Math.min(maxSteps, 4) : maxSteps

    for (let step = 0; step < steps && hi - lo > 2; step++) {
      const mid = Math.round((lo + hi) / 2)
      if (mid === lo || mid === hi) break
      const attempt = await encode(c, mid, true)
      if (attempt.blob.size <= targetBytes) {
        best = attempt
        bestQ = mid
        lo = mid
      } else {
        hi = mid
      }
    }

    return { encoded: best, q: bestQ, met: true }
  }

  let search = await searchQuality(canvas, qualityLo, qualityHi, initialQualitySteps)
  let encoded = search.encoded
  let qualityUsed = search.q

  if (!search.met && allowDownscale) {
    const maxDownSteps =
      isSlowEncoder || encoded.usedWasm ? maxDownscaleStepsWasm : maxDownscaleStepsFast
    for (
      let step = 0;
      step < maxDownSteps && encoded.blob.size > targetBytes && Math.max(w, h) > 64;
      step++
    ) {
      const next = nextDownscaledSize(encoded.blob.size, 0.92)
      if (!next) break
      w = next.w
      h = next.h
      canvas = await renderAtSize(w, h)
      autoDownscaled = true

      search = await searchQuality(
        canvas,
        12,
        92,
        encoded.usedWasm ? Math.min(downscaleQualitySteps, 3) : downscaleQualitySteps,
      )
      encoded = search.encoded
      qualityUsed = search.q
      if (search.met) break
    }
  }

  return { encoded, canvas, qualityUsed, autoDownscaled }
}
