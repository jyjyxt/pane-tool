import { drawBlurredRegion } from './canvasBlur'
import { canvasToBlob } from './imageUtils'

export type ChatPlatform = 'auto' | 'wechat' | 'line' | 'telegram'
export type ResolvedPlatform = 'wechat' | 'line' | 'telegram'

export type RegionKind =
  | 'avatar'
  | 'header'
  | 'nickname'
  | 'statusbar'
  | 'sensitive'
  | 'qr'
  | 'manual'

export type AvatarMaskStyle = 'role-badge' | 'emoji' | 'frosted' | 'mosaic' | 'solid'
export type TextMaskStyle = 'seamless' | 'frosted' | 'mosaic' | 'marker' | 'solid'

export interface RGB {
  r: number
  g: number
  b: number
}

export interface ChatRegion {
  id: string
  kind: RegionKind
  /** Pixel coordinates in original image space */
  x: number
  y: number
  w: number
  h: number
  /** Shape hint for avatar clipping */
  shape: 'circle' | 'rounded' | 'rect'
  /** Active redaction toggle */
  redacted: boolean
  /** Detected speaker cluster id (for avatars & linked nicknames) */
  speakerId?: string
  /** Whether avatar is on the left (other) or right (self) */
  side?: 'left' | 'right' | 'top'
  /** Human-readable label or OCR text */
  label: string
  /** Optional sampled background color for seamless erase */
  bgColor?: RGB
  /** Confidence 0..1 */
  confidence: number
  /** Detection source */
  source: 'structure' | 'ocr' | 'qr' | 'manual'
  /** Sub-category for sensitive OCR hits */
  sensitiveTag?: 'phone' | 'email' | 'handle' | 'card' | 'amount' | 'id' | 'ip' | 'custom'
}

export interface SpeakerProfile {
  id: string
  label: string
  shortBadge: string
  emoji: string
  bgHex: string
  fgHex: string
  side: 'left' | 'right'
  count: number
}

export interface StructureScanResult {
  detectedPlatform: ResolvedPlatform
  isDarkTheme: boolean
  bgColor: RGB
  bgVariance: number
  isWallpaperLikely: boolean
  regions: ChatRegion[]
  speakers: SpeakerProfile[]
}

export interface RedactRenderOptions {
  avatarStyle: AvatarMaskStyle
  textStyle: TextMaskStyle
  blurStrength: number // 6..32
  mosaicSize: number // 6..28
  paddingPx: number // 0..12
  solidColor: string
  markerColor: string
  addWatermark: boolean
  watermarkText: string
  watermarkOpacity: number // 0.04..0.28
  speakers: readonly SpeakerProfile[]
}

export const SPEAKER_PALETTE: ReadonlyArray<{
  badge: string
  emoji: string
  bgHex: string
  fgHex: string
}> = [
  { badge: 'A', emoji: '🦊', bgHex: '#F97316', fgHex: '#FFFFFF' },
  { badge: 'B', emoji: '🐼', bgHex: '#3B82F6', fgHex: '#FFFFFF' },
  { badge: 'C', emoji: '🐱', bgHex: '#A855F7', fgHex: '#FFFFFF' },
  { badge: 'D', emoji: '🐻', bgHex: '#10B981', fgHex: '#FFFFFF' },
  { badge: 'E', emoji: '🐨', bgHex: '#EC4899', fgHex: '#FFFFFF' },
  { badge: 'F', emoji: '🦁', bgHex: '#EAB308', fgHex: '#111827' },
  { badge: 'G', emoji: '🐙', bgHex: '#06B6D4', fgHex: '#FFFFFF' },
  { badge: 'H', emoji: '🐸', bgHex: '#84CC16', fgHex: '#111827' },
]

export const SELF_SPEAKER_PRESET = {
  badge: 'ME',
  emoji: '😎',
  bgHex: '#1E293B',
  fgHex: '#F8FAFC',
}

export const EMOJI_CHOICES = [
  '🦊',
  '🐼',
  '🐱',
  '🐻',
  '🐨',
  '🦁',
  '🐙',
  '🐸',
  '😎',
  '🤖',
  '👻',
  '🦄',
  '🐶',
  '🦉',
  '🐧',
  '🐝',
] as const

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function colorDist(a: RGB, b: RGB): number {
  const dr = a.r - b.r
  const dg = a.g - b.g
  const db = a.b - b.b
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

function luma(c: RGB): number {
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b
}

function rgbToHex(c: RGB): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`
}

function getPixel(data: Uint8ClampedArray, w: number, h: number, x: number, y: number): RGB {
  const cx = clamp(Math.round(x), 0, w - 1)
  const cy = clamp(Math.round(y), 0, h - 1)
  const idx = (cy * w + cx) * 4
  return { r: data[idx], g: data[idx + 1], b: data[idx + 2] }
}

/**
 * Finds the dominant color in a sampled set using quantized histogram buckets (8-step).
 */
function findDominantColor(samples: RGB[]): { color: RGB; matchRatio: number; variance: number } {
  if (samples.length === 0) {
    return { color: { r: 237, g: 237, b: 237 }, matchRatio: 1, variance: 0 }
  }
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>()
  for (const s of samples) {
    const key = `${s.r >> 3},${s.g >> 3},${s.b >> 3}`
    const prev = buckets.get(key)
    if (prev) {
      prev.count++
      prev.r += s.r
      prev.g += s.g
      prev.b += s.b
    } else {
      buckets.set(key, { count: 1, r: s.r, g: s.g, b: s.b })
    }
  }
  let best = { count: 0, r: 0, g: 0, b: 0 }
  for (const entry of buckets.values()) {
    if (entry.count > best.count) best = entry
  }
  const color: RGB = {
    r: Math.round(best.r / Math.max(1, best.count)),
    g: Math.round(best.g / Math.max(1, best.count)),
    b: Math.round(best.b / Math.max(1, best.count)),
  }
  let closeCount = 0
  let distSum = 0
  for (const s of samples) {
    const d = colorDist(s, color)
    distSum += d
    if (d < 24) closeCount++
  }
  return {
    color,
    matchRatio: closeCount / samples.length,
    variance: distSum / samples.length,
  }
}

/**
 * Samples the ring immediately outside a bounding box to estimate clean surrounding background.
 */
export function sampleSurroundingColor(
  data: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  x: number,
  y: number,
  w: number,
  h: number,
): RGB {
  const samples: RGB[] = []
  const pad = 3
  const x0 = clamp(Math.floor(x - pad), 0, imgW - 1)
  const y0 = clamp(Math.floor(y - pad), 0, imgH - 1)
  const x1 = clamp(Math.ceil(x + w + pad), 0, imgW - 1)
  const y1 = clamp(Math.ceil(y + h + pad), 0, imgH - 1)

  const stepX = Math.max(1, Math.floor((x1 - x0) / 18))
  const stepY = Math.max(1, Math.floor((y1 - y0) / 10))

  for (let px = x0; px <= x1; px += stepX) {
    samples.push(getPixel(data, imgW, imgH, px, y0))
    samples.push(getPixel(data, imgW, imgH, px, y1))
  }
  for (let py = y0; py <= y1; py += stepY) {
    samples.push(getPixel(data, imgW, imgH, x0, py))
    samples.push(getPixel(data, imgW, imgH, x1, py))
  }
  return findDominantColor(samples).color
}

/**
 * Computes a 4x4 interior color fingerprint for speaker avatar clustering.
 */
function computeAvatarSignature(
  data: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  x: number,
  y: number,
  w: number,
  h: number,
): number[] {
  const sig: number[] = []
  const grid = 4
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      // Sample within the inner 70% so circular/rounded corners do not skew fingerprint
      const fx = x + w * (0.18 + ((gx + 0.5) / grid) * 0.64)
      const fy = y + h * (0.18 + ((gy + 0.5) / grid) * 0.64)
      const p = getPixel(data, imgW, imgH, fx, fy)
      sig.push(p.r, p.g, p.b)
    }
  }
  return sig
}

function signatureDistance(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length)
  if (n === 0) return 999
  let sum = 0
  for (let i = 0; i < n; i += 3) {
    const dr = a[i] - b[i]
    const dg = a[i + 1] - b[i + 1]
    const db = a[i + 2] - b[i + 2]
    sum += Math.sqrt(dr * dr + dg * dg + db * db)
  }
  return sum / (n / 3)
}

/**
 * Evaluates whether a detected avatar box is circular (LINE/TG) vs rounded-square (WeChat)
 * by comparing its 4 outer corners against the surrounding chat background.
 */
function detectBoxShape(
  data: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: RGB,
): 'circle' | 'rounded' {
  const corners = [
    getPixel(data, imgW, imgH, x + w * 0.06, y + h * 0.06),
    getPixel(data, imgW, imgH, x + w * 0.94, y + h * 0.06),
    getPixel(data, imgW, imgH, x + w * 0.06, y + h * 0.94),
    getPixel(data, imgW, imgH, x + w * 0.94, y + h * 0.94),
  ]
  const inner = [
    getPixel(data, imgW, imgH, x + w * 0.28, y + h * 0.28),
    getPixel(data, imgW, imgH, x + w * 0.72, y + h * 0.28),
    getPixel(data, imgW, imgH, x + w * 0.28, y + h * 0.72),
    getPixel(data, imgW, imgH, x + w * 0.72, y + h * 0.72),
  ]
  let cornerBgMatches = 0
  for (const c of corners) {
    if (colorDist(c, bg) < 28) cornerBgMatches++
  }
  let innerDiffs = 0
  for (const c of inner) {
    if (colorDist(c, bg) > 22) innerDiffs++
  }
  return cornerBgMatches >= 3 && innerDiffs >= 2 ? 'circle' : 'rounded'
}

interface RawAvatarHit {
  x: number
  y: number
  w: number
  h: number
  side: 'left' | 'right'
  shape: 'circle' | 'rounded'
  signature: number[]
  confidence: number
}

/**
 * Fast pixel-level structural analyzer for WeChat, LINE, and Telegram chat screenshots.
 * Runs completely locally on downscaled pixel buffers (~40-120ms) with zero model downloads.
 */
export function analyzeChatScreenshotStructure(
  image: HTMLImageElement | HTMLCanvasElement,
  imgW: number,
  imgH: number,
  platformHint: ChatPlatform = 'auto',
): StructureScanResult {
  // Scale down to a consistent analysis width (<= 440px) while keeping exact aspect ratio
  // For very tall long screenshots, cap working height at 3200px so it stays instant and safe.
  const targetW = Math.min(imgW, 440)
  const rawScale = targetW / Math.max(1, imgW)
  const scale = imgH * rawScale > 3200 ? 3200 / Math.max(1, imgH) : rawScale
  const sw = Math.max(64, Math.round(imgW * scale))
  const sh = Math.max(64, Math.round(imgH * scale))
  const invScaleX = imgW / sw
  const invScaleY = imgH / sh

  const work = document.createElement('canvas')
  work.width = sw
  work.height = sh
  const ctx = work.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, sw, sh)
  const { data } = ctx.getImageData(0, 0, sw, sh)

  // 1. Estimate dominant chat canvas background color using margins & center vertical slices
  // Use width-relative top/bottom exclusion so long screenshots still sample chat area accurately
  const approxHeaderEndY = Math.min(Math.round(sw * 0.25), Math.round(sh * 0.22))
  const approxFooterStartY = Math.max(approxHeaderEndY + 20, sh - Math.round(sw * 0.22))

  const bgSamples: RGB[] = []
  const sampleXs = [
    Math.round(sw * 0.025),
    Math.round(sw * 0.18),
    Math.round(sw * 0.5),
    Math.round(sw * 0.82),
    Math.round(sw * 0.975),
  ]
  const stepY = Math.max(2, Math.floor((approxFooterStartY - approxHeaderEndY) / 90))
  for (let y = approxHeaderEndY; y < approxFooterStartY; y += stepY) {
    for (const sx of sampleXs) {
      bgSamples.push(getPixel(data, sw, sh, sx, y))
    }
  }
  const bgInfo = findDominantColor(bgSamples)
  const bgColor = bgInfo.color
  const isDarkTheme = luma(bgColor) < 95
  const isWallpaperLikely = bgInfo.matchRatio < 0.34 && bgInfo.variance > 36

  // 2. Detect platform heuristics (if 'auto')
  let detectedPlatform: ResolvedPlatform = 'wechat'
  if (platformHint !== 'auto') {
    detectedPlatform = platformHint
  } else {
    // LINE light classic blue-gray sky (#7494C0 .. #9BB7DB)
    const isLineSky =
      bgColor.b > bgColor.r + 22 &&
      bgColor.b > bgColor.g + 10 &&
      bgColor.r >= 100 &&
      bgColor.r <= 175 &&
      bgColor.b >= 165
    // Telegram dark navy (#0E1621 .. #1C2733)
    const isTgDarkNavy =
      isDarkTheme && bgColor.b > bgColor.r + 7 && bgColor.b >= 22 && bgColor.b <= 70
    // Sample bubble colors to further distinguish WeChat vs LINE vs TG
    let tgBlueBubbles = 0
    let wechatGreenBubbles = 0
    let lineGreenBubbles = 0
    for (let y = approxHeaderEndY; y < approxFooterStartY; y += Math.max(4, stepY * 2)) {
      const pr = getPixel(data, sw, sh, sw * 0.72, y)
      if (pr.b > pr.r + 30 && pr.b > pr.g + 8 && pr.b > 110) tgBlueBubbles++
      if (pr.g > pr.r + 28 && pr.g > pr.b + 38 && pr.r > 120 && pr.g > 200) {
        if (pr.b < 115) wechatGreenBubbles++
        else lineGreenBubbles++
      }
    }
    if (isLineSky || (lineGreenBubbles > 4 && lineGreenBubbles > wechatGreenBubbles)) {
      detectedPlatform = 'line'
    } else if (isTgDarkNavy || tgBlueBubbles > 5) {
      detectedPlatform = 'telegram'
    } else {
      detectedPlatform = 'wechat'
    }
  }

  // 3. Detect top status bar & header bar boundary using horizontal color continuity
  const maxTopScanY = Math.min(Math.round(sw * 0.32), Math.round(sh * 0.3))
  const rowDiffFromBg: number[] = new Array(maxTopScanY).fill(0)
  const rowMeanLuma: number[] = new Array(maxTopScanY).fill(0)

  for (let y = 0; y < maxTopScanY; y++) {
    let diffCnt = 0
    let lumSum = 0
    let samples = 0
    for (let x = Math.round(sw * 0.08); x < Math.round(sw * 0.92); x += 4) {
      const p = getPixel(data, sw, sh, x, y)
      lumSum += luma(p)
      if (colorDist(p, bgColor) > 12) diffCnt++
      samples++
    }
    rowDiffFromBg[y] = diffCnt / Math.max(1, samples)
    rowMeanLuma[y] = lumSum / Math.max(1, samples)
  }

  // Detect whether image starts with a mobile status bar (~8-13% of width) + header (~11-15% of width)
  const expectedStatusH = Math.round(sw * 0.095)
  const expectedHeaderH = Math.round(sw * 0.125)

  // Look for a horizontal divider line or background transition between 10%w and 30%w
  let headerBottomY = Math.min(sh - 20, expectedStatusH + expectedHeaderH)
  const searchHeaderMin = Math.round(sw * 0.1)
  const searchHeaderMax = Math.min(maxTopScanY - 2, Math.round(sw * 0.28))

  // Check if there is a clear flat horizontal border / transition into chat bg
  let foundHeaderEdge = false
  for (let y = searchHeaderMax; y >= searchHeaderMin; y--) {
    const prevLum = rowMeanLuma[Math.max(0, y - 2)]
    const curLum = rowMeanLuma[y]
    const nextLum = rowMeanLuma[Math.min(maxTopScanY - 1, y + 2)]
    const lumaStep = Math.abs(nextLum - prevLum)
    const isHairline =
      Math.abs(curLum - prevLum) > 6 && Math.abs(curLum - nextLum) > 6 && rowDiffFromBg[y] > 0.5
    const isBgDrop = rowDiffFromBg[Math.max(0, y - 3)] > 0.65 && rowDiffFromBg[y + 1] < 0.35
    if (isHairline || isBgDrop || lumaStep > 14) {
      headerBottomY = y + 1
      foundHeaderEdge = true
      break
    }
  }

  // Determine whether top has a status bar (aspect ratio >= 1.35 or headerBottom >= 0.18*w)
  const isPhoneAspect = sh / sw >= 1.3
  const hasStatusBar = isPhoneAspect && headerBottomY >= Math.round(sw * 0.155)
  const statusBarH = hasStatusBar
    ? clamp(Math.round(headerBottomY * 0.43), Math.round(sw * 0.055), Math.round(sw * 0.12))
    : 0
  const headerTopY = statusBarH

  // Check if top area actually looks like a header (has centered/left text ink in header band)
  const headerBandH = Math.max(8, headerBottomY - headerTopY)
  const headerBgSamples: RGB[] = []
  for (let x = Math.round(sw * 0.04); x < Math.round(sw * 0.96); x += 8) {
    headerBgSamples.push(getPixel(data, sw, sh, x, headerTopY + 2))
    headerBgSamples.push(getPixel(data, sw, sh, x, Math.max(headerTopY + 2, headerBottomY - 3)))
  }
  const headerBg = findDominantColor(headerBgSamples).color

  // Detect bottom input bar (composer) so we don't scan bottom buttons as avatars
  let footerTopY = sh
  const bottomScanLimit = Math.max(headerBottomY + 40, sh - Math.round(sw * 0.26))
  for (let y = bottomScanLimit; y < sh - 6; y++) {
    let diffCnt = 0
    let samples = 0
    for (let x = Math.round(sw * 0.08); x < Math.round(sw * 0.92); x += 5) {
      if (colorDist(getPixel(data, sw, sh, x, y), bgColor) > 12) diffCnt++
      samples++
    }
    const ratio = diffCnt / Math.max(1, samples)
    // Check if below this line stays consistently different from chat bg (composer strip)
    if (ratio > 0.72) {
      let sustained = 0
      const checkSpan = Math.min(18, sh - y - 1)
      for (let ky = y; ky < y + checkSpan; ky += 3) {
        let d2 = 0
        let s2 = 0
        for (let x = Math.round(sw * 0.12); x < Math.round(sw * 0.88); x += 8) {
          if (colorDist(getPixel(data, sw, sh, x, ky), bgColor) > 10) d2++
          s2++
        }
        if (d2 / Math.max(1, s2) > 0.65) sustained++
      }
      if (sustained >= Math.max(2, Math.floor(checkSpan / 4))) {
        footerTopY = y
        break
      }
    }
  }

  // 4. Scan Left & Right Avatar Columns
  const diffThreshold = isWallpaperLikely ? 34 : 18
  const minAvSize = Math.max(18, Math.round(sw * 0.072))
  const maxAvSize = Math.round(sw * 0.165)

  const scanAvatarColumn = (side: 'left' | 'right'): RawAvatarHit[] => {
    const stripX0 = side === 'left' ? Math.round(sw * 0.015) : Math.round(sw * 0.825)
    const stripX1 = side === 'left' ? Math.round(sw * 0.175) : Math.round(sw * 0.985)
    const stripW = Math.max(1, stripX1 - stripX0)

    const yStart = Math.min(sh - 10, headerBottomY + Math.round(sw * 0.015))
    const yEnd = Math.max(yStart + 10, footerTopY - Math.round(sw * 0.015))

    // Vertical energy profile: fraction of non-background pixels per row in the avatar strip
    const rowEnergy = new Float32Array(sh)
    for (let y = yStart; y < yEnd; y++) {
      let fg = 0
      for (let x = stripX0; x < stripX1; x++) {
        const p = getPixel(data, sw, sh, x, y)
        if (colorDist(p, bgColor) > diffThreshold) fg++
      }
      rowEnergy[y] = fg / stripW
    }

    // Extract contiguous vertical bands with active energy
    const hits: RawAvatarHit[] = []
    let runStart = -1
    let gapCount = 0
    const maxGap = Math.max(2, Math.round(sw * 0.008))

    const flushRun = (y0: number, y1: number) => {
      const runH = y1 - y0
      if (runH < minAvSize * 0.78 || runH > maxAvSize * 1.45) return

      // Measure horizontal tight bounding box within strip
      let minX = stripX1
      let maxX = stripX0
      let fgTotal = 0
      const colCounts = new Int32Array(stripW)
      for (let y = y0; y < y1; y++) {
        for (let x = stripX0; x < stripX1; x++) {
          if (colorDist(getPixel(data, sw, sh, x, y), bgColor) > diffThreshold) {
            colCounts[x - stripX0]++
            fgTotal++
          }
        }
      }
      const minColHeight = Math.max(3, Math.round(runH * 0.25))
      for (let i = 0; i < stripW; i++) {
        if (colCounts[i] >= minColHeight) {
          const ax = stripX0 + i
          if (ax < minX) minX = ax
          if (ax > maxX) maxX = ax
        }
      }
      const boxW = maxX - minX + 1
      if (boxW < minAvSize * 0.72 || boxW > maxAvSize * 1.35) return

      const aspect = boxW / Math.max(1, runH)
      if (aspect < 0.72 || aspect > 1.38) return

      const fillRatio = fgTotal / Math.max(1, boxW * runH)
      if (fillRatio < 0.42) return

      // Check separation gap between avatar and message bubble towards the center
      const probeX =
        side === 'left'
          ? clamp(maxX + Math.max(2, Math.round(sw * 0.012)), 0, sw - 1)
          : clamp(minX - Math.max(2, Math.round(sw * 0.012)), 0, sw - 1)
      let bgGapHits = 0
      const gapSamples = 7
      for (let i = 0; i < gapSamples; i++) {
        const py = y0 + Math.round(((i + 0.5) / gapSamples) * runH)
        if (colorDist(getPixel(data, sw, sh, probeX, py), bgColor) < diffThreshold + 10) {
          bgGapHits++
        }
      }
      // Avatars almost always have a clear background gutter separating them from bubbles
      if (bgGapHits < 3 && !isWallpaperLikely) return

      // Ensure it is not a flat solid white/green bubble leaking into the edge
      // Check internal color variance or distinction from pure chat bubble
      const shape = detectBoxShape(data, sw, sh, minX, y0, boxW, runH, bgColor)
      const sig = computeAvatarSignature(data, sw, sh, minX, y0, boxW, runH)
      const sideScore =
        side === 'left' ? (minX < sw * 0.07 ? 1 : 0.78) : maxX > sw * 0.93 ? 1 : 0.78
      const aspectScore = 1 - Math.abs(1 - aspect) * 0.8
      const confidence = clamp(sideScore * 0.5 + aspectScore * 0.5, 0.55, 0.99)

      hits.push({
        x: minX,
        y: y0,
        w: boxW,
        h: runH,
        side,
        shape,
        signature: sig,
        confidence,
      })
    }

    for (let y = yStart; y < yEnd; y++) {
      if (rowEnergy[y] > 0.24) {
        if (runStart === -1) runStart = y
        gapCount = 0
      } else if (runStart !== -1) {
        gapCount++
        if (gapCount > maxGap) {
          flushRun(runStart, y - gapCount)
          runStart = -1
          gapCount = 0
        }
      }
    }
    if (runStart !== -1) {
      flushRun(runStart, yEnd)
    }
    return hits
  }

  let leftAvatars = scanAvatarColumn('left')
  let rightAvatars = scanAvatarColumn('right')

  // Normalize avatar sizes if multiple hits exist (reject outlier stray icons far from median size)
  const allRawAvatars = [...leftAvatars, ...rightAvatars]
  if (allRawAvatars.length >= 2) {
    const sizes = allRawAvatars.map((a) => (a.w + a.h) / 2).sort((a, b) => a - b)
    const medianSize = sizes[Math.floor(sizes.length / 2)]
    const keep = (a: RawAvatarHit) => {
      const sz = (a.w + a.h) / 2
      return sz >= medianSize * 0.72 && sz <= medianSize * 1.32
    }
    leftAvatars = leftAvatars.filter(keep)
    rightAvatars = rightAvatars.filter(keep)
  }

  // Refine auto platform detection using avatar shape & right-side presence
  if (platformHint === 'auto' && allRawAvatars.length > 0) {
    const circleCount = [...leftAvatars, ...rightAvatars].filter((a) => a.shape === 'circle').length
    const totalCount = leftAvatars.length + rightAvatars.length
    if (circleCount / Math.max(1, totalCount) >= 0.65 && rightAvatars.length === 0) {
      if (detectedPlatform === 'wechat') {
        detectedPlatform = isDarkTheme ? 'telegram' : 'line'
      }
    } else if (rightAvatars.length > 0 && circleCount === 0) {
      detectedPlatform = 'wechat'
    }
  }

  // 5. Cluster avatars into consistent Speaker Profiles!
  const speakers: SpeakerProfile[] = []
  const speakerSigs = new Map<string, number[]>()
  const avatarSpeakerMap = new Map<RawAvatarHit, string>()

  const getOrCreateSpeaker = (hit: RawAvatarHit): string => {
    if (hit.side === 'right') {
      let selfProfile = speakers.find((s) => s.id === 'speaker-me')
      if (!selfProfile) {
        selfProfile = {
          id: 'speaker-me',
          label: 'Me',
          shortBadge: SELF_SPEAKER_PRESET.badge,
          emoji: SELF_SPEAKER_PRESET.emoji,
          bgHex: SELF_SPEAKER_PRESET.bgHex,
          fgHex: SELF_SPEAKER_PRESET.fgHex,
          side: 'right',
          count: 0,
        }
        speakers.push(selfProfile)
        speakerSigs.set(selfProfile.id, hit.signature)
      }
      selfProfile.count++
      return selfProfile.id
    }

    // Match against existing left speakers by perceptual 4x4 color signature
    let bestId: string | null = null
    let bestDist = 48
    for (const sp of speakers) {
      if (sp.side !== 'left') continue
      const refSig = speakerSigs.get(sp.id)
      if (!refSig) continue
      const d = signatureDistance(hit.signature, refSig)
      if (d < bestDist) {
        bestDist = d
        bestId = sp.id
      }
    }

    if (bestId) {
      const found = speakers.find((s) => s.id === bestId)!
      found.count++
      return bestId
    }

    const leftIdx = speakers.filter((s) => s.side === 'left').length
    const preset = SPEAKER_PALETTE[leftIdx % SPEAKER_PALETTE.length]
    const id = `speaker-${leftIdx + 1}`
    const profile: SpeakerProfile = {
      id,
      label: `Speaker ${preset.badge}`,
      shortBadge: preset.badge,
      emoji: preset.emoji,
      bgHex: preset.bgHex,
      fgHex: preset.fgHex,
      side: 'left',
      count: 1,
    }
    speakers.push(profile)
    speakerSigs.set(id, hit.signature)
    return id
  }

  const regions: ChatRegion[] = []
  let seq = 1

  // 5a. Status Bar Region (default OFF so users can toggle with 1 click)
  if (hasStatusBar && statusBarH >= 10) {
    regions.push({
      id: `struct-status-${seq++}`,
      kind: 'statusbar',
      x: 0,
      y: 0,
      w: imgW,
      h: Math.round(statusBarH * invScaleY),
      shape: 'rect',
      redacted: false,
      side: 'top',
      label: 'Status Bar',
      bgColor: headerBg,
      confidence: 0.9,
      source: 'structure',
    })
  }

  // 5b. Header Title (Contact / Group Name) & Optional Telegram/LINE Header Avatar
  if (foundHeaderEdge || headerBandH >= sw * 0.075) {
    const titleX0 = Math.round(sw * 0.13)
    const titleX1 = Math.round(sw * 0.86)
    const titleY0 = headerTopY + Math.max(2, Math.round(headerBandH * 0.16))
    const titleY1 = Math.max(titleY0 + 4, headerBottomY - Math.max(2, Math.round(headerBandH * 0.14)))

    let minTx = titleX1
    let maxTx = titleX0
    let minTy = titleY1
    let maxTy = titleY0
    let inkPixels = 0

    for (let y = titleY0; y < titleY1; y++) {
      for (let x = titleX0; x < titleX1; x++) {
        if (colorDist(getPixel(data, sw, sh, x, y), headerBg) > 22) {
          inkPixels++
          if (x < minTx) minTx = x
          if (x > maxTx) maxTx = x
          if (y < minTy) minTy = y
          if (y > maxTy) maxTy = y
        }
      }
    }

    if (inkPixels >= 18 && maxTx - minTx >= sw * 0.06 && maxTy - minTy >= 5) {
      const padX = Math.round(sw * 0.018)
      const padY = Math.round(sw * 0.012)
      const hx = clamp(minTx - padX, Math.round(sw * 0.1), sw - 10)
      const hy = clamp(minTy - padY, headerTopY + 1, headerBottomY - 4)
      const hw = clamp(maxTx - minTx + padX * 2, 20, Math.round(sw * 0.74))
      const hh = clamp(maxTy - minTy + padY * 2, 10, headerBottomY - hy - 1)

      regions.push({
        id: `struct-header-${seq++}`,
        kind: 'header',
        x: Math.round(hx * invScaleX),
        y: Math.round(hy * invScaleY),
        w: Math.round(hw * invScaleX),
        h: Math.round(hh * invScaleY),
        shape: 'rounded',
        redacted: true,
        side: 'top',
        label: 'Contact / Group Name',
        bgColor: headerBg,
        confidence: 0.92,
        source: 'structure',
      })
    }
  }

  // 5c. Add Avatar Regions (ordered top to bottom)
  const orderedAvatars = [...leftAvatars, ...rightAvatars].sort((a, b) => a.y - b.y)
  const preferredShape: 'circle' | 'rounded' =
    detectedPlatform === 'wechat' ? 'rounded' : 'circle'

  for (const av of orderedAvatars) {
    const speakerId = getOrCreateSpeaker(av)
    avatarSpeakerMap.set(av, speakerId)
    const sp = speakers.find((s) => s.id === speakerId)
    // Make square-ish avatar bounds clean & centered
    const sidePxW = Math.round(av.w * invScaleX)
    const sidePxH = Math.round(av.h * invScaleY)
    regions.push({
      id: `struct-avatar-${seq++}`,
      kind: 'avatar',
      x: Math.round(av.x * invScaleX),
      y: Math.round(av.y * invScaleY),
      w: sidePxW,
      h: sidePxH,
      shape: platformHint === 'auto' ? av.shape : preferredShape,
      redacted: true,
      speakerId,
      side: av.side,
      label: sp ? `${sp.label} Avatar` : 'Avatar',
      bgColor,
      confidence: av.confidence,
      source: 'structure',
    })
  }

  // 5d. Group Nickname Detector anchored to Left Avatars
  for (const av of leftAvatars) {
    const speakerId = avatarSpeakerMap.get(av)
    const sp = speakers.find((s) => s.id === speakerId)

    const nickX0 = clamp(av.x + av.w + Math.max(4, Math.round(sw * 0.018)), 0, sw - 10)
    const nickX1 = clamp(nickX0 + Math.round(sw * 0.48), nickX0 + 16, Math.round(sw * 0.82))

    if (detectedPlatform === 'telegram') {
      // In Telegram group chats, sender name is the top colored text line inside the bubble!
      // Locate the bubble top near avatar y (or slightly above if multi-line bubble anchors avatar at bottom)
      const searchY0 = clamp(av.y - Math.round(av.h * 0.15), headerBottomY + 2, sh - 10)
      const searchY1 = clamp(av.y + Math.round(av.h * 0.58), searchY0 + 8, footerTopY - 4)

      // Find bubble background color inside [nickX0 + 6 .. nickX0 + 80]
      const bubbleSamples: RGB[] = []
      for (let y = searchY0; y < searchY1; y += 2) {
        for (let x = nickX0 + 4; x < Math.min(nickX1, nickX0 + 60); x += 4) {
          const p = getPixel(data, sw, sh, x, y)
          if (colorDist(p, bgColor) > 12) bubbleSamples.push(p)
        }
      }
      if (bubbleSamples.length < 15) continue
      const bubbleBg = findDominantColor(bubbleSamples).color

      // Scan top rows of bubble for colored/accent nickname text
      let bubbleTop = -1
      for (let y = searchY0; y < searchY1; y++) {
        let hits = 0
        for (let x = nickX0 + 6; x < Math.min(nickX1, nickX0 + 50); x += 4) {
          if (colorDist(getPixel(data, sw, sh, x, y), bubbleBg) < 16) hits++
        }
        if (hits >= 5) {
          bubbleTop = y
          break
        }
      }
      if (bubbleTop === -1) continue

      const lineY0 = bubbleTop + 2
      const lineY1 = clamp(bubbleTop + Math.round(av.h * 0.56), lineY0 + 6, footerTopY - 2)
      let minNx = nickX1
      let maxNx = nickX0
      let minNy = lineY1
      let maxNy = lineY0
      let coloredPixels = 0

      for (let y = lineY0; y < lineY1; y++) {
        for (let x = nickX0 + 4; x < nickX1; x++) {
          const p = getPixel(data, sw, sh, x, y)
          if (colorDist(p, bubbleBg) > 28 && colorDist(p, bgColor) > 20) {
            // Check saturation (Telegram sender names are distinctively tinted)
            const maxC = Math.max(p.r, p.g, p.b)
            const minC = Math.min(p.r, p.g, p.b)
            if (maxC - minC >= 24) {
              coloredPixels++
              if (x < minNx) minNx = x
              if (x > maxNx) maxNx = x
              if (y < minNy) minNy = y
              if (y > maxNy) maxNy = y
            }
          }
        }
      }

      if (coloredPixels >= 10 && maxNx - minNx >= 14 && maxNy - minNy >= 4) {
        const pad = 3
        regions.push({
          id: `struct-nick-${seq++}`,
          kind: 'nickname',
          x: Math.round(Math.max(0, minNx - pad) * invScaleX),
          y: Math.round(Math.max(0, minNy - pad) * invScaleY),
          w: Math.round((maxNx - minNx + pad * 2) * invScaleX),
          h: Math.round((maxNy - minNy + pad * 2) * invScaleY),
          shape: 'rounded',
          redacted: true,
          speakerId,
          side: 'left',
          label: sp ? `${sp.label} Name` : 'Sender Name',
          bgColor: bubbleBg,
          confidence: 0.84,
          source: 'structure',
        })
      }
    } else {
      // WeChat & LINE group chats: nickname sits on the chat background just above the bubble!
      // First find where the solid message bubble starts vertically beside this avatar
      const probeY0 = clamp(av.y - Math.round(av.h * 0.16), headerBottomY + 2, sh - 10)
      const probeY1 = clamp(av.y + Math.round(av.h * 0.95), probeY0 + 10, footerTopY - 2)

      let bubbleTopY = -1
      for (let y = probeY0; y < probeY1; y++) {
        // A message bubble row has a dense solid horizontal span differing from chat bg
        let solidRun = 0
        let maxRun = 0
        for (let x = nickX0; x < Math.min(nickX1, nickX0 + Math.round(sw * 0.25)); x++) {
          if (colorDist(getPixel(data, sw, sh, x, y), bgColor) > 14) {
            solidRun++
            if (solidRun > maxRun) maxRun = solidRun
          } else {
            solidRun = 0
          }
        }
        if (maxRun >= Math.round(sw * 0.09)) {
          bubbleTopY = y
          break
        }
      }

      // If the bubble begins clearly below the avatar top (space for a nickname line!)
      const minGapForNick = Math.max(8, Math.round(av.h * 0.24))
      if (bubbleTopY !== -1 && bubbleTopY - probeY0 >= minGapForNick) {
        const bandY0 = probeY0
        const bandY1 = bubbleTopY - 2
        let minNx = nickX1
        let maxNx = nickX0
        let minNy = bandY1
        let maxNy = bandY0
        let inkCount = 0

        for (let y = bandY0; y < bandY1; y++) {
          for (let x = nickX0; x < nickX1; x++) {
            const d = colorDist(getPixel(data, sw, sh, x, y), bgColor)
            if (d > 16) {
              inkCount++
              if (x < minNx) minNx = x
              if (x > maxNx) maxNx = x
              if (y < minNy) minNy = y
              if (y > maxNy) maxNy = y
            }
          }
        }

        const nw = maxNx - minNx
        const nh = maxNy - minNy
        if (inkCount >= 8 && nw >= 12 && nh >= 4 && nh <= av.h * 0.55) {
          const pad = 3
          regions.push({
            id: `struct-nick-${seq++}`,
            kind: 'nickname',
            x: Math.round(Math.max(0, minNx - pad) * invScaleX),
            y: Math.round(Math.max(0, minNy - pad) * invScaleY),
            w: Math.round((nw + pad * 2) * invScaleX),
            h: Math.round((nh + pad * 2) * invScaleY),
            shape: 'rounded',
            redacted: true,
            speakerId,
            side: 'left',
            label: sp ? `${sp.label} Nickname` : 'Group Nickname',
            bgColor,
            confidence: 0.88,
            source: 'structure',
          })
        }
      }
    }
  }

  return {
    detectedPlatform,
    isDarkTheme,
    bgColor,
    bgVariance: bgInfo.variance,
    isWallpaperLikely,
    regions,
    speakers,
  }
}

/**
 * Classifies an OCR text span for chat-specific sensitive info:
 * phones, emails, @handles, cards, amounts, IDs, IPs, and custom blocklist words.
 */
export function classifySensitiveChatText(
  raw: string,
  customTerms: readonly string[],
): ChatRegion['sensitiveTag'] | null {
  const text = raw.trim()
  if (!text) return null
  const lower = text.toLowerCase()

  for (const term of customTerms) {
    if (term.length >= 2 && lower.includes(term.toLowerCase())) {
      return 'custom'
    }
  }

  // @username / Telegram handle / WeChat mention
  if (/(^|\s)@[A-Za-z0-9_.\u4e00-\u9fff\u3040-\u30ff-]{2,32}/.test(text)) {
    return 'handle'
  }

  // Email
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) {
    return 'email'
  }

  // IPv4
  if (/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/.test(text)) {
    return 'ip'
  }

  // Money / transfer amounts
  if (/(?:¥|￥|\$|€|£|NT\$|HK\$|RMB|CNY|USD|JPY)\s*\d[\d,]*(?:\.\d{1,2})?/i.test(text)) {
    return 'amount'
  }

  const digitsOnly = text.replace(/\D/g, '')

  // Bank / credit card (13-19 digits)
  if (digitsOnly.length >= 13 && digitsOnly.length <= 19 && /^[\d\s-]+$/.test(text)) {
    return 'card'
  }

  // Phone numbers (CN 11-digit, JP, US, international)
  if (
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{4}/.test(text) &&
    digitsOnly.length >= 10 &&
    digitsOnly.length <= 15
  ) {
    return 'phone'
  }

  // Chinese ID / order / tracking codes
  if (
    /\b\d{17}[\dXx]\b/.test(text) ||
    /\b(?:ORD|INV|TXN|NO|ID|WX|SF|YT|ZTO)[-#:\s]?[A-Z0-9]{5,}\b/i.test(text)
  ) {
    return 'id'
  }

  return null
}

/**
 * Checks whether two rectangles overlap significantly (IoU or containment).
 */
export function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  const x0 = Math.max(a.x, b.x)
  const y0 = Math.max(a.y, b.y)
  const x1 = Math.min(a.x + a.w, b.x + b.w)
  const y1 = Math.min(a.y + a.h, b.y + b.h)
  if (x1 <= x0 || y1 <= y0) return false
  const inter = (x1 - x0) * (y1 - y0)
  const minArea = Math.max(1, Math.min(a.w * a.h, b.w * b.h))
  return inter / minArea > 0.45
}

/**
 * Draws a clipped path (circle, rounded rect, or rect) on Canvas 2D.
 */
function traceRegionShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shape: ChatRegion['shape'],
  kind: RegionKind,
): void {
  ctx.beginPath()
  if (shape === 'circle') {
    const cx = x + w / 2
    const cy = y + h / 2
    const rx = w / 2
    const ry = h / 2
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2)
  } else if (shape === 'rounded') {
    const radius = kind === 'avatar' ? Math.min(w, h) * 0.18 : Math.min(8, h * 0.28)
    ctx.roundRect(x, y, w, h, radius)
  } else {
    ctx.rect(x, y, w, h)
  }
}

/**
 * Applies pixel mosaic inside the currently clipped region (works cleanly on transparent PNGs & Safari).
 */
function drawMosaicRegion(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  blockSize: number,
): void {
  const bx = Math.max(0, Math.floor(x))
  const by = Math.max(0, Math.floor(y))
  const bw = Math.min(sourceCanvas.width - bx, Math.ceil(w))
  const bh = Math.min(sourceCanvas.height - by, Math.ceil(h))
  if (bw <= 0 || bh <= 0) return

  const cell = Math.max(4, Math.round(blockSize))
  const tinyW = Math.max(1, Math.ceil(bw / cell))
  const tinyH = Math.max(1, Math.ceil(bh / cell))

  const tiny = document.createElement('canvas')
  tiny.width = tinyW
  tiny.height = tinyH
  const tCtx = tiny.getContext('2d')!
  tCtx.imageSmoothingEnabled = true
  tCtx.drawImage(sourceCanvas, bx, by, bw, bh, 0, 0, tinyW, tinyH)

  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(bx, by, bw, bh)
  ctx.drawImage(tiny, 0, 0, tinyW, tinyH, bx, by, bw, bh)
  ctx.restore()
}

/**
 * Renders the fully redacted chat screenshot onto `targetCanvas` at full resolution.
 * Never reads transient UI compare state — safe for both live preview and privacy-clean export.
 */
export function renderRedactedChatCanvas(
  sourceImage: HTMLImageElement | HTMLCanvasElement,
  imgW: number,
  imgH: number,
  regions: readonly ChatRegion[],
  options: RedactRenderOptions,
  targetCanvas: HTMLCanvasElement,
): void {
  if (targetCanvas.width !== imgW) targetCanvas.width = imgW
  if (targetCanvas.height !== imgH) targetCanvas.height = imgH

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true })!
  ctx.clearRect(0, 0, imgW, imgH)
  ctx.drawImage(sourceImage, 0, 0, imgW, imgH)

  // Keep a clean source snapshot for blur/mosaic/color sampling
  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = imgW
  srcCanvas.height = imgH
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true })!
  srcCtx.drawImage(sourceImage, 0, 0, imgW, imgH)
  const srcImageData = srcCtx.getImageData(0, 0, imgW, imgH).data

  const speakerMap = new Map<string, SpeakerProfile>()
  for (const sp of options.speakers) {
    speakerMap.set(sp.id, sp)
  }

  for (const region of regions) {
    if (!region.redacted) continue

    const isAvatar = region.kind === 'avatar'
    const pad = region.kind === 'statusbar' ? 0 : isAvatar ? Math.round(options.paddingPx * 0.4) : options.paddingPx
    const rx = clamp(region.x - pad, 0, imgW - 2)
    const ry = clamp(region.y - pad, 0, imgH - 2)
    const rw = clamp(region.w + pad * 2, 2, imgW - rx)
    const rh = clamp(region.h + pad * 2, 2, imgH - ry)

    ctx.save()
    traceRegionShape(ctx, rx, ry, rw, rh, region.shape, region.kind)
    ctx.clip()

    if (isAvatar) {
      const style = options.avatarStyle
      const sp = region.speakerId ? speakerMap.get(region.speakerId) : undefined

      if (style === 'role-badge') {
        const bgHex = sp?.bgHex ?? '#3B82F6'
        const fgHex = sp?.fgHex ?? '#FFFFFF'
        const badge = sp?.shortBadge ?? 'A'
        const grad = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh)
        grad.addColorStop(0, bgHex)
        grad.addColorStop(1, shadeHex(bgHex, -22))
        ctx.fillStyle = grad
        ctx.fillRect(rx, ry, rw, rh)

        // Subtle inner highlight ring
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'
        ctx.lineWidth = Math.max(1.5, rw * 0.04)
        traceRegionShape(ctx, rx + 1, ry + 1, rw - 2, rh - 2, region.shape, region.kind)
        ctx.stroke()

        // Crisp speaker badge text
        const fontSize = Math.max(11, Math.round(Math.min(rw, rh) * (badge.length > 1 ? 0.36 : 0.48)))
        ctx.fillStyle = fgHex
        ctx.font = `700 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(badge, rx + rw / 2, ry + rh / 2 + fontSize * 0.04)
      } else if (style === 'emoji') {
        const bgHex = sp?.bgHex ?? '#6366F1'
        const emoji = sp?.emoji ?? '🦊'
        ctx.fillStyle = tintHex(bgHex, 0.82)
        ctx.fillRect(rx, ry, rw, rh)

        const fontSize = Math.max(14, Math.round(Math.min(rw, rh) * 0.62))
        ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(emoji, rx + rw / 2, ry + rh / 2 + fontSize * 0.06)
      } else if (style === 'frosted') {
        ctx.clearRect(rx, ry, rw, rh)
        drawBlurredRegion(ctx, srcCanvas, imgW, imgH, { x: rx, y: ry, w: rw, h: rh }, Math.max(8, options.blurStrength))
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
        ctx.fillRect(rx, ry, rw, rh)
      } else if (style === 'mosaic') {
        drawMosaicRegion(ctx, srcCanvas, rx, ry, rw, rh, options.mosaicSize)
      } else {
        ctx.fillStyle = options.solidColor
        ctx.fillRect(rx, ry, rw, rh)
      }
    } else {
      const style = options.textStyle
      if (style === 'seamless') {
        const fillRgb =
          region.bgColor ?? sampleSurroundingColor(srcImageData, imgW, imgH, rx, ry, rw, rh)
        ctx.fillStyle = rgbToHex(fillRgb)
        ctx.fillRect(rx, ry, rw, rh)
      } else if (style === 'frosted') {
        ctx.clearRect(rx, ry, rw, rh)
        drawBlurredRegion(ctx, srcCanvas, imgW, imgH, { x: rx, y: ry, w: rw, h: rh }, Math.max(6, options.blurStrength))
      } else if (style === 'mosaic') {
        drawMosaicRegion(ctx, srcCanvas, rx, ry, rw, rh, options.mosaicSize)
      } else if (style === 'marker') {
        // Bold privacy highlighter / sharpie swipe
        ctx.fillStyle = options.markerColor
        ctx.fillRect(rx, ry, rw, rh)
        // Subtle marker grain highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
        ctx.fillRect(rx, ry + rh * 0.12, rw, rh * 0.22)
      } else {
        ctx.fillStyle = options.solidColor
        ctx.fillRect(rx, ry, rw, rh)
      }
    }

    ctx.restore()
  }

  // Optional subtle diagonal tiled watermark
  if (options.addWatermark && options.watermarkText.trim().length > 0) {
    const label = options.watermarkText.trim().slice(0, 64)
    ctx.save()
    const fontSize = clamp(Math.round(imgW * 0.036), 14, 34)
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`
    ctx.fillStyle = `rgba(128, 128, 128, ${clamp(options.watermarkOpacity, 0.04, 0.35)})`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const stepX = Math.max(180, Math.round(ctx.measureText(label).width + imgW * 0.18))
    const stepY = Math.max(120, Math.round(fontSize * 5.2))

    ctx.translate(imgW / 2, imgH / 2)
    ctx.rotate(-Math.PI / 7)
    const diag = Math.ceil(Math.hypot(imgW, imgH))
    for (let y = -diag; y <= diag; y += stepY) {
      for (let x = -diag; x <= diag; x += stepX) {
        ctx.fillText(label, x, y)
      }
    }
    ctx.restore()
  }
}

function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return hex
  const r = clamp(parseInt(clean.slice(0, 2), 16) + delta, 0, 255)
  const g = clamp(parseInt(clean.slice(2, 4), 16) + delta, 0, 255)
  const b = clamp(parseInt(clean.slice(4, 6), 16) + delta, 0, 255)
  return rgbToHex({ r, g, b })
}

function tintHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return '#E2E8F0'
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return rgbToHex({
    r: Math.round(r + (255 - r) * factor),
    g: Math.round(g + (255 - g) * factor),
    b: Math.round(b + (255 - b) * factor),
  })
}

/**
 * Helper to draw an illustrated mock avatar (distinct color + stylized face/icon) for demo screenshots.
 */
function drawDemoAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  shape: 'circle' | 'rounded',
  bgA: string,
  bgB: string,
  accent: string,
  glyph: string,
): void {
  ctx.save()
  ctx.beginPath()
  if (shape === 'circle') {
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  } else {
    ctx.roundRect(x, y, size, size, size * 0.14)
  }
  ctx.clip()

  const grad = ctx.createLinearGradient(x, y, x + size, y + size)
  grad.addColorStop(0, bgA)
  grad.addColorStop(1, bgB)
  ctx.fillStyle = grad
  ctx.fillRect(x, y, size, size)

  // Stylized portrait silhouette / sunlit circle
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(x + size * 0.5, y + size * 0.38, size * 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x + size * 0.5, y + size * 0.96, size * 0.36, Math.PI, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.font = `700 ${Math.round(size * 0.26)}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(glyph, x + size * 0.5, y + size * 0.39)
  ctx.restore()
}

/**
 * Generates realistic synthetic demo screenshots for WeChat, LINE, and Telegram
 * so users can drag or click any platform card and immediately experience the full scan & redaction!
 */
export async function generateDemoChatScreenshot(
  platform: ResolvedPlatform,
): Promise<File> {
  const w = 750
  const h = 1180
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  if (platform === 'wechat') {
    // WeChat Light Group Chat
    ctx.fillStyle = '#EDEDED'
    ctx.fillRect(0, 0, w, h)

    // Top status bar + nav bar
    ctx.fillStyle = '#EDEDED'
    ctx.fillRect(0, 0, w, 170)
    // Status bar
    ctx.fillStyle = '#111111'
    ctx.font = '600 26px system-ui, -apple-system, sans-serif'
    ctx.fillText('14:28', 46, 52)
    ctx.font = '600 22px system-ui, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText('5G  88%', w - 42, 52)
    ctx.textAlign = 'left'

    // Header back arrow, group title, menu dots
    ctx.strokeStyle = '#111111'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(52, 108)
    ctx.lineTo(36, 124)
    ctx.lineTo(52, 140)
    ctx.stroke()

    ctx.fillStyle = '#111111'
    ctx.font = '600 32px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Product Launch Group (12)', w / 2, 134)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#111111'
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(w - 66 + i * 14, 124, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
    // Hairline divider
    ctx.fillStyle = '#DCDCDC'
    ctx.fillRect(0, 170, w, 2)

    // Timestamp pill
    ctx.fillStyle = '#9E9E9E'
    ctx.font = '500 22px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('14:22', w / 2, 224)
    ctx.textAlign = 'left'

    const avSize = 84
    const leftX = 24
    const rightX = w - 24 - avSize

    // Msg 1: Left Speaker 1 (with group nickname above white bubble)
    const y1 = 260
    drawDemoAvatar(ctx, leftX, y1, avSize, 'rounded', '#2563EB', '#60A5FA', 'rgba(255,255,255,0.22)', 'LM')
    ctx.fillStyle = '#7A7A7A'
    ctx.font = '500 22px system-ui, -apple-system, sans-serif'
    ctx.fillText('Lin Ming · PM', leftX + avSize + 22, y1 + 20)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 20, y1 + 32, 470, 120, 12)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.font = '400 27px system-ui, -apple-system, sans-serif'
    ctx.fillText('Contract signed! Call the vendor', leftX + avSize + 42, y1 + 76)
    ctx.fillText('at +86 138-0013-8000 before 5pm.', leftX + avSize + 42, y1 + 118)

    // Msg 2: Right Self (WeChat green bubble)
    const y2 = 446
    drawDemoAvatar(ctx, rightX, y2, avSize, 'rounded', '#0F172A', '#334155', 'rgba(255,255,255,0.2)', 'ME')
    ctx.fillStyle = '#95EC69'
    ctx.beginPath()
    ctx.roundRect(w - 24 - avSize - 20 - 410, y2, 410, 108, 12)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.font = '400 27px system-ui, -apple-system, sans-serif'
    ctx.fillText('Got it! Wired ¥18,500 deposit', w - 24 - avSize - 410, y2 + 46)
    ctx.fillText('from acct 6222 0210 0118 4920.', w - 24 - avSize - 410, y2 + 86)

    // Msg 3: Left Speaker 2 (distinct avatar + group nickname)
    const y3 = 594
    drawDemoAvatar(ctx, leftX, y3, avSize, 'rounded', '#DB2777', '#F472B6', 'rgba(255,255,255,0.22)', 'SY')
    ctx.fillStyle = '#7A7A7A'
    ctx.font = '500 22px system-ui, -apple-system, sans-serif'
    ctx.fillText('Sarah Yan · Finance', leftX + avSize + 22, y3 + 20)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 20, y3 + 32, 466, 120, 12)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.font = '400 27px system-ui, -apple-system, sans-serif'
    ctx.fillText('Invoice copy sent to', leftX + avSize + 42, y3 + 76)
    ctx.fillText('sarah.yan@acme-demo.io', leftX + avSize + 42, y3 + 118)

    // Msg 4: Left Speaker 1 again (same avatar -> tests speaker clustering!)
    const y4 = 782
    drawDemoAvatar(ctx, leftX, y4, avSize, 'rounded', '#2563EB', '#60A5FA', 'rgba(255,255,255,0.22)', 'LM')
    ctx.fillStyle = '#7A7A7A'
    ctx.font = '500 22px system-ui, -apple-system, sans-serif'
    ctx.fillText('Lin Ming · PM', leftX + avSize + 22, y4 + 20)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 20, y4 + 32, 430, 88, 12)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.font = '400 27px system-ui, -apple-system, sans-serif'
    ctx.fillText('Awesome, sharing summary now.', leftX + avSize + 42, y4 + 86)

    // Msg 5: Right Self again
    const y5 = 932
    drawDemoAvatar(ctx, rightX, y5, avSize, 'rounded', '#0F172A', '#334155', 'rgba(255,255,255,0.2)', 'ME')
    ctx.fillStyle = '#95EC69'
    ctx.beginPath()
    ctx.roundRect(w - 24 - avSize - 20 - 300, y5, 300, 84, 12)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.font = '400 27px system-ui, -apple-system, sans-serif'
    ctx.fillText('See you at 6pm!', w - 24 - avSize - 294, y5 + 52)

    // Bottom WeChat input bar
    ctx.fillStyle = '#F7F7F7'
    ctx.fillRect(0, 1068, w, h - 1068)
    ctx.fillStyle = '#DCDCDC'
    ctx.fillRect(0, 1068, w, 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(98, 1088, 464, 64, 10)
    ctx.fill()
  } else if (platform === 'line') {
    // LINE Classic Sky Blue Group Chat
    ctx.fillStyle = '#8CABD9'
    ctx.fillRect(0, 0, w, h)

    // Header
    ctx.fillStyle = '#7E9ECA'
    ctx.fillRect(0, 0, w, 168)
    ctx.fillStyle = '#111827'
    ctx.font = '600 25px system-ui, sans-serif'
    ctx.fillText('19:05', 46, 50)
    ctx.textAlign = 'right'
    ctx.fillText('LTE  92%', w - 42, 50)
    ctx.textAlign = 'left'

    // Back chevron + Group Name
    ctx.strokeStyle = '#111827'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(52, 106)
    ctx.lineTo(36, 122)
    ctx.lineTo(52, 138)
    ctx.stroke()

    ctx.fillStyle = '#111827'
    ctx.font = '700 32px system-ui, -apple-system, sans-serif'
    ctx.fillText('Kyoto Weekend Trip (5)', 98, 132)

    ctx.fillStyle = '#6E8FB8'
    ctx.fillRect(0, 168, w, 2)

    // Date badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)'
    ctx.beginPath()
    ctx.roundRect(w / 2 - 86, 198, 172, 38, 19)
    ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.font = '500 21px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Today', w / 2, 224)
    ctx.textAlign = 'left'

    const avSize = 80
    const leftX = 24

    // Msg 1: Left Speaker 1 (Circular Avatar + Nickname + White Pill Bubble)
    const y1 = 266
    drawDemoAvatar(ctx, leftX, y1, avSize, 'circle', '#F97316', '#FDBA74', 'rgba(255,255,255,0.25)', 'YK')
    ctx.fillStyle = '#1E293B'
    ctx.font = '600 22px system-ui, sans-serif'
    ctx.fillText('Yuki Tanaka', leftX + avSize + 20, y1 + 20)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 18, y1 + 32, 438, 114, 24)
    ctx.fill()
    ctx.fillStyle = '#111827'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Booked the ryokan! Ref ID:', leftX + avSize + 40, y1 + 76)
    ctx.fillText('ORD-9940218 · 090-4421-8812', leftX + avSize + 40, y1 + 116)
    ctx.fillStyle = '#1E293B'
    ctx.font = '500 18px system-ui, sans-serif'
    ctx.fillText('18:54', leftX + avSize + 468, y1 + 136)

    // Msg 2: Right Self (LINE has NO right avatar, green rounded bubble + Read 3)
    const y2 = 446
    ctx.fillStyle = '#8DE055'
    ctx.beginPath()
    ctx.roundRect(w - 30 - 380, y2, 380, 108, 24)
    ctx.fill()
    ctx.fillStyle = '#111827'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Split is ¥24,000 each right?', w - 30 - 356, y2 + 46)
    ctx.fillText('Sending via PayPay now!', w - 30 - 356, y2 + 84)
    ctx.fillStyle = '#1E293B'
    ctx.font = '500 18px system-ui, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText('Read 3', w - 30 - 392, y2 + 76)
    ctx.fillText('18:56', w - 30 - 392, y2 + 98)
    ctx.textAlign = 'left'

    // Msg 3: Left Speaker 2
    const y3 = 594
    drawDemoAvatar(ctx, leftX, y3, avSize, 'circle', '#7C3AED', '#C084FC', 'rgba(255,255,255,0.25)', 'KT')
    ctx.fillStyle = '#1E293B'
    ctx.font = '600 22px system-ui, sans-serif'
    ctx.fillText('Kenji Sato', leftX + avSize + 20, y3 + 20)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 18, y3 + 32, 460, 114, 24)
    ctx.fill()
    ctx.fillStyle = '#111827'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Forward tickets to my email:', leftX + avSize + 40, y3 + 76)
    ctx.fillText('kenji.sato@example.jp', leftX + avSize + 40, y3 + 116)

    // Msg 4: Left Speaker 1 again
    const y4 = 776
    drawDemoAvatar(ctx, leftX, y4, avSize, 'circle', '#F97316', '#FDBA74', 'rgba(255,255,255,0.25)', 'YK')
    ctx.fillStyle = '#1E293B'
    ctx.font = '600 22px system-ui, sans-serif'
    ctx.fillText('Yuki Tanaka', leftX + avSize + 20, y4 + 20)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 18, y4 + 32, 390, 84, 24)
    ctx.fill()
    ctx.fillStyle = '#111827'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Meet at Kyoto Station 10am!', leftX + avSize + 40, y4 + 82)

    // Bottom LINE composer bar
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 1068, w, h - 1068)
    ctx.fillStyle = '#F1F5F9'
    ctx.beginPath()
    ctx.roundRect(140, 1088, 480, 62, 31)
    ctx.fill()
  } else {
    // Telegram Dark Mode Group Chat
    ctx.fillStyle = '#0E1621'
    ctx.fillRect(0, 0, w, h)

    // Top bar
    ctx.fillStyle = '#17212B'
    ctx.fillRect(0, 0, w, 172)
    ctx.fillStyle = '#E2E8F0'
    ctx.font = '600 25px system-ui, sans-serif'
    ctx.fillText('21:14', 46, 50)
    ctx.textAlign = 'right'
    ctx.fillText('5G  76%', w - 42, 50)
    ctx.textAlign = 'left'

    // Back chevron + Group Name + Subtitle
    ctx.strokeStyle = '#6C7883'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(52, 108)
    ctx.lineTo(36, 124)
    ctx.lineTo(52, 140)
    ctx.stroke()

    ctx.fillStyle = '#F8FAFC'
    ctx.font = '700 30px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Alpha Founders Private', w / 2, 118)
    ctx.fillStyle = '#6C7883'
    ctx.font = '500 21px system-ui, sans-serif'
    ctx.fillText('48 members, 9 online', w / 2, 148)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#0B121B'
    ctx.fillRect(0, 172, w, 2)

    const avSize = 78
    const leftX = 20

    // Msg 1: Left Speaker 1 (Circular avatar + dark bubble with colored sender name inside!)
    const y1 = 236
    drawDemoAvatar(ctx, leftX, y1, avSize, 'circle', '#0EA5E9', '#38BDF8', 'rgba(255,255,255,0.22)', 'AX')
    ctx.fillStyle = '#182533'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 18, y1, 510, 152, 18)
    ctx.fill()
    ctx.fillStyle = '#60A5FA'
    ctx.font = '700 24px system-ui, sans-serif'
    ctx.fillText('Alex Volkov', leftX + avSize + 38, y1 + 36)
    ctx.fillStyle = '#F1F5F9'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Ping @alex_ops or deploy node', leftX + avSize + 38, y1 + 78)
    ctx.fillText('203.0.113.45 before midnight.', leftX + avSize + 38, y1 + 118)

    // Msg 2: Right Self (Telegram blue bubble, no right avatar)
    const y2 = 428
    ctx.fillStyle = '#2B5278'
    ctx.beginPath()
    ctx.roundRect(w - 28 - 440, y2, 440, 112, 18)
    ctx.fill()
    ctx.fillStyle = '#F8FAFC'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Done! Sent $4,250 retainer', w - 28 - 418, y2 + 46)
    ctx.fillText('receipt to ops@alpha-lab.io', w - 28 - 418, y2 + 86)

    // Msg 3: Left Speaker 2
    const y3 = 580
    drawDemoAvatar(ctx, leftX, y3, avSize, 'circle', '#10B981', '#34D399', 'rgba(255,255,255,0.22)', 'MK')
    ctx.fillStyle = '#182533'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 18, y3, 494, 152, 18)
    ctx.fill()
    ctx.fillStyle = '#F472B6'
    ctx.font = '700 24px system-ui, sans-serif'
    ctx.fillText('Mina K.', leftX + avSize + 38, y3 + 36)
    ctx.fillStyle = '#F1F5F9'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('Backup hotline is +1 415-890-4421', leftX + avSize + 38, y3 + 78)
    ctx.fillText('if the staging cluster drops.', leftX + avSize + 38, y3 + 118)

    // Msg 4: Left Speaker 1 again
    const y4 = 776
    drawDemoAvatar(ctx, leftX, y4, avSize, 'circle', '#0EA5E9', '#38BDF8', 'rgba(255,255,255,0.22)', 'AX')
    ctx.fillStyle = '#182533'
    ctx.beginPath()
    ctx.roundRect(leftX + avSize + 18, y4, 420, 118, 18)
    ctx.fill()
    ctx.fillStyle = '#60A5FA'
    ctx.font = '700 24px system-ui, sans-serif'
    ctx.fillText('Alex Volkov', leftX + avSize + 38, y4 + 36)
    ctx.fillStyle = '#F1F5F9'
    ctx.font = '400 26px system-ui, sans-serif'
    ctx.fillText('All green now, ship it!', leftX + avSize + 38, y4 + 80)

    // Bottom Telegram composer
    ctx.fillStyle = '#17212B'
    ctx.fillRect(0, 1068, w, h - 1068)
    ctx.fillStyle = '#242F3D'
    ctx.beginPath()
    ctx.roundRect(96, 1088, 558, 62, 31)
    ctx.fill()
  }

  const blob = await canvasToBlob(canvas, 'image/png', 0.95)
  return new File([blob], `demo-${platform}-chat.png`, { type: 'image/png' })
}
