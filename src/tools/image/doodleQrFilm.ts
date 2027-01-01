/**
 * Marker pen-reveal animation & MP4/WebM video exporter for QArt Doodle QR.
 *
 * Renders the finished scannable Doodle QR once offscreen, then uncovers it along
 * an ordered pen storyboard (finders -> handwritten marker strokes -> Noto Emoji
 * stickers + nearby micro-doodles) via canvas `source-in` compositing so the final
 * frame is guaranteed pixel-identical to the verified QR code.
 */

import {
  type DoodleQrArt,
  type DoodleSvgPath,
  renderDoodleQrArtToCanvas,
} from './doodleQrRender'

interface PenStep {
  pts: Array<[number, number]>
  brush: number
  haste: number
  clipPath?: { d: string; transform?: string }
}

interface TimedPenStep extends PenStep {
  along: number[]
  from: number
  to: number
  spots: Array<[number, number]>
}

export interface DoodleFilmExportOptions {
  art: DoodleQrArt
  fgColor: string
  bgColor: string
  textColor?: string | null
  side?: number
  fps?: number
  introSeconds?: number
  drawSeconds?: number
  holdSeconds?: number
  onProgress?: (ratio: number) => void
  isActive?: () => boolean
}

export interface DoodleFilmExportResult {
  blob: Blob
  ext: 'mp4' | 'webm'
}

const PAD = 2.5

function sampleSquarePerimeter(x: number, y: number, w: number): Array<[number, number]> {
  const corners: Array<[number, number]> = [
    [x, y],
    [x + w, y],
    [x + w, y + w],
    [x, y + w],
    [x, y],
  ]
  const pts: Array<[number, number]> = []
  for (let i = 0; i < 4; i++) {
    const [x0, y0] = corners[i]
    const [x1, y1] = corners[i + 1]
    for (let k = 0; k < 8; k++) {
      const t = k / 8
      pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t])
    }
  }
  pts.push(corners[0])
  return pts
}

function parseStrokePolyline(d: string): Array<[number, number]> {
  // Parse M x y (C x1 y1 x2 y2 x3 y3)* from Catmull-Rom marker strokes
  const pts: Array<[number, number]> = []
  const re = /([MC])([^MCZ]*)/gi
  let m: RegExpExecArray | null
  let curX = 0
  let curY = 0
  while ((m = re.exec(d)) !== null) {
    const cmd = m[1].toUpperCase()
    const nums = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
    if (cmd === 'M' && nums.length >= 2) {
      curX = nums[0]
      curY = nums[1]
      pts.push([curX, curY])
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < nums.length; i += 6) {
        const x1 = nums[i]
        const y1 = nums[i + 1]
        const x2 = nums[i + 2]
        const y2 = nums[i + 3]
        const x3 = nums[i + 4]
        const y3 = nums[i + 5]
        for (let s = 1; s <= 4; s++) {
          const t = s / 4
          const u = 1 - t
          const px =
            u * u * u * curX +
            3 * u * u * t * x1 +
            3 * u * t * t * x2 +
            t * t * t * x3
          const py =
            u * u * u * curY +
            3 * u * u * t * y1 +
            3 * u * t * t * y2 +
            t * t * t * y3
          pts.push([px, py])
        }
        curX = x3
        curY = y3
      }
    }
  }
  return pts
}

function parseTransformInfo(transform?: string): {
  x: number
  y: number
  scale: number
} | null {
  if (!transform) return null
  const tm = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/i.exec(transform)
  const sm = /scale\(\s*(-?[\d.]+)/i.exec(transform)
  if (!tm || !sm) return null
  return {
    x: Number(tm[1]),
    y: Number(tm[2]),
    scale: Number(sm[1]),
  }
}

function firstPointOfPath(d: string): [number, number] | null {
  const m = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/i.exec(d)
  if (!m) return null
  return [Number(m[1]), Number(m[2])]
}

function buildStickerSweepPts(cx: number, cy: number, size: number): Array<[number, number]> {
  // Diagonal back-and-forth marker hatch across the sticker box (clipped cleanly to sticker shape)
  const r = size * 0.54
  const rows = Math.max(3, Math.min(6, Math.round(size * 0.85)))
  const pts: Array<[number, number]> = []
  for (let i = 0; i < rows; i++) {
    const frac = rows === 1 ? 0 : (i / (rows - 1)) * 2 - 1
    const y = cy + frac * r * 0.88
    const leftX = cx - r
    const rightX = cx + r
    if (i % 2 === 0) {
      pts.push([leftX, y], [rightX, y])
    } else {
      pts.push([rightX, y], [leftX, y])
    }
  }
  return pts
}

function buildStoryboard(art: DoodleQrArt): TimedPenStep[] {
  const n = art.size
  const steps: PenStep[] = []
  const dots: Array<[number, number]> = []

  // 1. Three Finders + Alignment eye (fast confident marker strokes)
  const addFinder = (x: number, y: number) => {
    steps.push({
      pts: sampleSquarePerimeter(x + 0.5, y + 0.5, 6),
      brush: 1.55,
      haste: 5.5,
    })
    steps.push({
      pts: [
        [x + 2.5, y + 2.5],
        [x + 4.5, y + 2.5],
        [x + 2.5, y + 3.5],
        [x + 4.5, y + 3.5],
        [x + 2.5, y + 4.5],
        [x + 4.5, y + 4.5],
      ],
      brush: 1.55,
      haste: 5.5,
    })
  }
  addFinder(0, 0)
  addFinder(n - 7, 0)
  addFinder(0, n - 7)
  if (n > 21) {
    const c = n - 6.5
    steps.push({
      pts: sampleSquarePerimeter(c - 2, c - 2, 4),
      brush: 1.15,
      haste: 4.5,
    })
    steps.push({
      pts: [
        [c, c],
        [c + 0.02, c],
      ],
      brush: 1.5,
      haste: 3,
    })
  }

  // Separate art paths into handwriting strokes, stickers, and micro-dots (skip first 8 structural paths)
  const handwriting: DoodleSvgPath[] = []
  const stickers: Array<{ path: DoodleSvgPath; x: number; y: number; size: number }> = []

  for (let i = 8; i < art.paths.length; i++) {
    const p = art.paths[i]
    if (p.paper) continue
    if (p.strokeWidth !== undefined) {
      handwriting.push(p)
      continue
    }
    const tr = parseTransformInfo(p.transform)
    if (tr && p.transform?.includes('translate(-100 -100)')) {
      // Noto Emoji sticker (scale = size / 200)
      stickers.push({ path: p, x: tr.x, y: tr.y, size: tr.scale * 200 })
    } else if (tr) {
      // 1x1 micro-silhouette
      dots.push([tr.x, tr.y])
    } else {
      const pt = firstPointOfPath(p.d)
      if (pt) dots.push(pt)
    }
  }

  // 2. Handwritten marker strokes (drawn naturally in writing order!)
  for (const stroke of handwriting) {
    const pts = parseStrokePolyline(stroke.d)
    if (pts.length >= 2) {
      steps.push({
        pts,
        brush: (stroke.strokeWidth ?? 0.6) + 0.45,
        haste: 1.85,
      })
    } else if (pts.length === 1) {
      dots.push(pts[0])
    }
  }

  // 3. Noto Emoji stickers (hero -> medium -> small -> mini, swept smoothly inside their silhouette)
  for (const s of stickers) {
    const brush = Math.max(1.2, s.size * 0.42)
    steps.push({
      pts: buildStickerSweepPts(s.x, s.y, s.size),
      brush,
      haste: s.size >= 4 ? 3.0 : 4.2,
      clipPath: { d: s.path.d, transform: s.path.transform },
    })
  }

  // Attach every micro-silhouette / dot to the nearest pen step so it pops in organically
  const spotsByStep: Array<Array<[number, number]>> = steps.map(() => [])
  for (const dot of dots) {
    let bestIdx = Math.max(0, steps.length - 1)
    let bestDist = Infinity
    for (let si = 0; si < steps.length; si++) {
      const pts = steps[si].pts
      for (let pi = 0; pi < pts.length; pi++) {
        const d = Math.hypot(pts[pi][0] - dot[0], pts[pi][1] - dot[1])
        if (d < bestDist) {
          bestDist = d
          bestIdx = si
        }
      }
    }
    spotsByStep[bestIdx].push(dot)
  }

  // Normalize cumulative pen clock to [0, 1]
  let clock = 0
  const timed: TimedPenStep[] = steps.map((step, idx) => {
    const along = [0]
    for (let k = 1; k < step.pts.length; k++) {
      along.push(
        along[k - 1] +
          Math.hypot(
            step.pts[k][0] - step.pts[k - 1][0],
            step.pts[k][1] - step.pts[k - 1][1],
          ),
      )
    }
    const from = clock + 0.35 / step.haste
    clock = from + Math.max(0.45, along[along.length - 1]) / step.haste
    return {
      ...step,
      along,
      from,
      to: clock,
      spots: spotsByStep[idx],
    }
  })

  const totalClock = Math.max(1e-4, clock)
  for (const step of timed) {
    step.from /= totalClock
    step.to /= totalClock
  }
  return timed
}

function easeDraw(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  if (t < 0.05) return t * t * 10
  if (t > 0.95) return 1 - (1 - t) ** 2 * 10
  return 0.025 + ((t - 0.05) * 0.95) / 0.9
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

function createCanvas(side: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = side
  c.height = side
  return c
}

function createDoodleProjector(
  art: DoodleQrArt,
  finished: HTMLCanvasElement,
  target: HTMLCanvasElement,
  bgColor: string,
): (moment: number) => void {
  const story = buildStoryboard(art)
  const side = target.width
  const unit = side / (art.size + PAD * 2)

  const maskCanvas = createCanvas(side)
  const maskCtx = maskCanvas.getContext('2d')
  const compCanvas = createCanvas(side)
  const compCtx = compCanvas.getContext('2d')
  const outCtx = target.getContext('2d')
  if (!maskCtx || !compCtx || !outCtx) {
    return () => {}
  }

  maskCtx.setTransform(unit, 0, 0, unit, PAD * unit, PAD * unit)
  maskCtx.lineCap = 'round'
  maskCtx.lineJoin = 'round'
  maskCtx.strokeStyle = '#000'
  maskCtx.fillStyle = '#000'

  let stepIdx = 0
  let stepDone = 0

  const pointAt = (step: TimedPenStep, d: number): [number, number] => {
    let k = 1
    while (k < step.pts.length - 1 && step.along[k] < d) k++
    const a = step.pts[k - 1]
    const b = step.pts[k] ?? a
    const segLen = step.along[k] - step.along[k - 1] || 1
    const t = Math.min(1, Math.max(0, (d - step.along[k - 1]) / segLen))
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  }

  const advanceStep = (step: TimedPenStep, targetDist: number) => {
    maskCtx.save()
    if (step.clipPath) {
      maskCtx.save()
      if (step.clipPath.transform) {
        applySvgTransform(maskCtx, step.clipPath.transform)
      }
      maskCtx.clip(new Path2D(step.clipPath.d))
      maskCtx.restore()
    }
    maskCtx.lineWidth = step.brush
    maskCtx.beginPath()
    const [sx, sy] = pointAt(step, stepDone)
    maskCtx.moveTo(sx, sy)
    for (let k = 0; k < step.pts.length; k++) {
      if (step.along[k] > stepDone && step.along[k] < targetDist) {
        maskCtx.lineTo(step.pts[k][0], step.pts[k][1])
      }
    }
    const [ex, ey] = pointAt(step, targetDist)
    maskCtx.lineTo(ex + 1e-3, ey)
    maskCtx.stroke()
    maskCtx.restore()
  }

  return (moment: number) => {
    if (moment >= 1) {
      outCtx.drawImage(finished, 0, 0, side, side)
      return
    }

    while (stepIdx < story.length && story[stepIdx].from <= moment) {
      const step = story[stepIdx]
      const len = step.along[step.along.length - 1]
      const frac = Math.min(
        1,
        (moment - step.from) / Math.max(1e-5, step.to - step.from),
      )
      const d = frac * len
      advanceStep(step, d)
      stepDone = d
      if (moment < step.to) break

      // Reveal nearby 1x1 micro-doodles cleanly as the pen finishes this stroke
      for (const [dx, dy] of step.spots) {
        maskCtx.beginPath()
        maskCtx.arc(dx, dy, 0.72, 0, Math.PI * 2)
        maskCtx.fill()
      }
      stepDone = 0
      stepIdx++
    }

    compCtx.globalCompositeOperation = 'copy'
    compCtx.drawImage(maskCanvas, 0, 0)
    compCtx.globalCompositeOperation = 'source-in'
    compCtx.drawImage(finished, 0, 0, side, side)

    outCtx.fillStyle = bgColor
    outCtx.fillRect(0, 0, side, side)
    outCtx.drawImage(compCanvas, 0, 0)
  }
}

/**
 * Plays a crisp, fast live drawing animation on `targetCanvas`:
 * shows the complete QR immediately for `introSeconds` (default 0.25s),
 * then draws it completely from scratch in `drawSeconds` (default 1.6s).
 * Returns a cancel function and the offscreen finished canvas for instant jsQR verification.
 */
export function playDoodleDrawAnimation(
  art: DoodleQrArt,
  targetCanvas: HTMLCanvasElement,
  pixelSize: number,
  fgColor: string,
  bgColor: string,
  options?: {
    introSeconds?: number
    drawSeconds?: number
    textColor?: string | null
    onFinished?: () => void
  },
): { cancel: () => void; finishedCanvas: HTMLCanvasElement } {
  const introSeconds = options?.introSeconds ?? 0
  const drawSeconds = options?.drawSeconds ?? 1.6
  const textColor = options?.textColor ?? null
  const onFinished = options?.onFinished

  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const finishedCanvas = createCanvas(safePx)
  renderDoodleQrArtToCanvas(finishedCanvas, art, safePx, fgColor, bgColor, textColor)

  targetCanvas.width = safePx
  targetCanvas.height = safePx

  const outCtx = targetCanvas.getContext('2d')

  // Respect prefers-reduced-motion: show finished QR statically
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reducedMotion || drawSeconds <= 0) {
    outCtx?.drawImage(finishedCanvas, 0, 0, safePx, safePx)
    onFinished?.()
    return { cancel: () => {}, finishedCanvas }
  }

  const show = createDoodleProjector(art, finishedCanvas, targetCanvas, bgColor)
  if (introSeconds > 0) {
    outCtx?.drawImage(finishedCanvas, 0, 0, safePx, safePx)
  } else {
    show(0)
  }

  let cancelled = false
  let rafId = 0
  let startTime: number | null = null

  const tick = (now: number) => {
    if (cancelled) return
    if (startTime === null) startTime = now
    const elapsed = (now - startTime) / 1000
    if (elapsed < introSeconds) {
      rafId = window.requestAnimationFrame(tick)
      return
    }
    const t = (elapsed - introSeconds) / drawSeconds
    if (t >= 1) {
      show(1)
      onFinished?.()
      return
    }
    show(easeDraw(t))
    rafId = window.requestAnimationFrame(tick)
  }

  rafId = window.requestAnimationFrame(tick)
  return {
    finishedCanvas,
    cancel: () => {
      cancelled = true
      if (rafId) window.cancelAnimationFrame(rafId)
    },
  }
}

/**
 * Exports a relaxed-pace HD video (default 0.35s complete QR cover frame + 5.5s full drawing,
 * zero end hold) using hardware-accelerated WebCodecs MP4 (`mediabunny`, lazy-imported) with
 * automatic fallback to `MediaRecorder` MP4/WebM.
 */
export async function exportDoodleDrawVideo(
  options: DoodleFilmExportOptions,
): Promise<DoodleFilmExportResult | null> {
  const {
    art,
    fgColor,
    bgColor,
    textColor = null,
    side = 1080,
    fps = 30,
    introSeconds = 0.35,
    drawSeconds = 5.5,
    holdSeconds = 0,
    onProgress,
    isActive = () => true,
  } = options

  const finished = createCanvas(side)
  renderDoodleQrArtToCanvas(finished, art, side, fgColor, bgColor, textColor)

  const frameCanvas = createCanvas(side)
  const frameCtx = frameCanvas.getContext('2d')
  const show = createDoodleProjector(art, finished, frameCanvas, bgColor)

  const introFrames = Math.max(1, Math.round(introSeconds * fps))
  const drawFrames = Math.max(1, Math.round(drawSeconds * fps))
  const holdFrames = Math.max(0, Math.round(holdSeconds * fps))
  const totalFrames = introFrames + drawFrames + holdFrames

  // Primary path: fast offline H.264 MP4 encoding via lazy-imported mediabunny WebCodecs
  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    try {
      const mb = await import('mediabunny')
      const videoCodec = await mb.getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8'], {
        width: side,
        height: side,
      })
      if (videoCodec) {
        const isWebM = videoCodec === 'vp9' || videoCodec === 'vp8'
        const target = new mb.BufferTarget()
        const output = new mb.Output({
          format: isWebM
            ? new mb.WebMOutputFormat()
            : new mb.Mp4OutputFormat({ fastStart: 'in-memory' }),
          target,
        })
        const videoSource = new mb.CanvasSource(frameCanvas, {
          codec: videoCodec,
          quality: new mb.Quality('high'),
        })
        output.addVideoTrack(videoSource, { frameRate: fps })
        await output.start()

        for (let i = 0; i < totalFrames; i++) {
          if (!isActive()) {
            videoSource.close()
            return null
          }
          if (i < introFrames) {
            frameCtx?.drawImage(finished, 0, 0, side, side)
          } else if (i < introFrames + drawFrames) {
            const drawIdx = i - introFrames
            const isLastDraw = drawIdx === drawFrames - 1
            show(isLastDraw ? 1 : easeDraw(drawIdx / (drawFrames - 1)))
          } else {
            show(1)
          }
          await videoSource.add(i / fps, 1 / fps)
          onProgress?.((i + 1) / totalFrames)
          if (i % 4 === 0) {
            await new Promise<void>((r) => window.setTimeout(r, 0))
          }
        }

        videoSource.close()
        await output.finalize()
        if (!isActive()) return null
        if (target.buffer) {
          const ext: 'mp4' | 'webm' = isWebM ? 'webm' : 'mp4'
          return {
            blob: new Blob([target.buffer], {
              type: isWebM ? 'video/webm' : 'video/mp4',
            }),
            ext,
          }
        }
      }
    } catch {
      // Fall through to MediaRecorder below
    }
  }

  // Fallback path: real-time MediaRecorder captureStream
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof frameCanvas.captureStream !== 'function'
  ) {
    return null
  }

  const candidates = [
    'video/mp4;codecs=avc1.640028',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ]
  const mimeType =
    typeof MediaRecorder.isTypeSupported === 'function'
      ? candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
      : ''

  const stream = frameCanvas.captureStream(fps)
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
    : new MediaRecorder(stream, { videoBitsPerSecond: 6_000_000 })

  const chunks: BlobPart[] = []
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data)
  }
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve()
    recorder.onerror = () => reject(new Error('MediaRecorder failed'))
  })

  const totalSec = introSeconds + drawSeconds + holdSeconds
  frameCtx?.drawImage(finished, 0, 0, side, side)
  recorder.start(300)

  const startMs = performance.now()
  await new Promise<void>((resolve) => {
    const step = () => {
      const elapsed = (performance.now() - startMs) / 1000
      if (!isActive() || elapsed >= totalSec) {
        if (isActive()) {
          show(1)
          onProgress?.(1)
        }
        resolve()
        return
      }
      if (elapsed < introSeconds) {
        frameCtx?.drawImage(finished, 0, 0, side, side)
      } else {
        const drawT = (elapsed - introSeconds) / drawSeconds
        show(drawT >= 1 ? 1 : easeDraw(drawT))
      }
      onProgress?.(Math.min(0.99, elapsed / totalSec))
      window.requestAnimationFrame(step)
    }
    window.requestAnimationFrame(step)
  })

  if (recorder.state !== 'inactive') recorder.stop()
  await stopped
  for (const track of stream.getTracks()) track.stop()

  if (!isActive() || chunks.length === 0) return null
  const outType = (mimeType || recorder.mimeType || 'video/webm').split(';')[0]
  const ext: 'mp4' | 'webm' = outType.includes('mp4') ? 'mp4' : 'webm'
  return {
    blob: new Blob(chunks, { type: outType }),
    ext,
  }
}
