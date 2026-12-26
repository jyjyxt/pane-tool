import { canvasToBlob, formatBytes } from '#/tools/image/imageUtils'
import type { FrameImageFormat, LoadedVideo } from './types'

export { downloadBlob, formatBytes } from '#/tools/image/imageUtils'
export { createStoreZip } from '#/tools/image/zipUtils'

export function isWebCodecsAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.VideoDecoder === 'function' &&
    typeof window.VideoEncoder === 'function'
  )
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00'
  const totalCs = Math.round(seconds * 100)
  const hrs = Math.floor(totalCs / 360000)
  const mins = Math.floor((totalCs % 360000) / 6000)
  const secs = Math.floor((totalCs % 6000) / 100)
  const cs = totalCs % 100
  const secStr = `${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${secStr}`
  }
  return `${String(mins).padStart(2, '0')}:${secStr}`
}

export function parseTimeInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const val = Number(trimmed)
    return Number.isFinite(val) ? val : null
  }
  const rawParts = trimmed.split(':')
  if (rawParts.length !== 2 && rawParts.length !== 3) return null
  const segments = rawParts.map((p) => p.trim())
  const lastIdx = segments.length - 1
  for (let i = 0; i < segments.length; i++) {
    const pattern = i === lastIdx ? /^\d+(\.\d+)?$/ : /^\d+$/
    if (!pattern.test(segments[i])) return null
  }
  const parts = segments.map((s) => Number(s))
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1]
  }
  return parts[0] * 3600 + parts[1] * 60 + parts[2]
}

export function formatBitrate(bps: number | null | undefined): string {
  if (!bps || !Number.isFinite(bps) || bps <= 0) return '—'
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`
  return `${Math.round(bps / 1000)} kbps`
}

export function buildOutputFilename(
  originalName: string,
  suffix: string,
  ext: string,
): string {
  const cleanExt = ext.replace(/^\./, '')
  const base = originalName.replace(/\.[^/.]+$/, '') || 'video'
  return `${base}${suffix}.${cleanExt}`
}

export function ensureEven(value: number, min = 2): number {
  const rounded = Math.max(min, Math.round(value))
  return rounded % 2 === 0 ? rounded : rounded + 1
}

export interface TargetVideoBitrateInput {
  targetMb: number
  durationSec: number
  audioBps?: number
  sourceBytes?: number
  headroom?: number
  minBps?: number
  maxBps?: number
  sourceCapRatio?: number
}

export interface TargetVideoBitrateResult {
  /** Final video bitrate in bps (clamped to [minBps, maxBps] and capped below source bitrate when provided). */
  videoBitrate: number
  /** Uncapped video bitrate implied strictly by targetMb & durationSec before source/min/max clamping. */
  rawVideoBitrate: number
  /** Estimated overall source bitrate in bps (null if sourceBytes is unavailable). */
  sourceBitrate: number | null
  /** Minimum feasible output size in MB at minBps + audioBps (including container headroom). */
  minPossibleMb: number
  /** True when targetMb is below minPossibleMb (even at floor video bitrate). */
  belowMinimum: boolean
  /** True when videoBitrate was capped against the source bitrate to prevent bloating. */
  cappedBySource: boolean
}

/**
 * Pure helper for Target-MB video bitrate calculation, source-bitrate capping,
 * and minimum-feasible-MB math. Returns null when targetMb or durationSec is invalid.
 */
export function computeTargetVideoBitrate({
  targetMb,
  durationSec,
  audioBps = 0,
  sourceBytes,
  headroom = 0.9,
  minBps = 150_000,
  maxBps = 20_000_000,
  sourceCapRatio = 0.92,
}: TargetVideoBitrateInput): TargetVideoBitrateResult | null {
  if (
    !Number.isFinite(targetMb) ||
    targetMb <= 0 ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0
  ) {
    return null
  }

  const safeHeadroom =
    Number.isFinite(headroom) && headroom > 0 && headroom <= 1 ? headroom : 0.9
  const safeMinBps = Number.isFinite(minBps) && minBps > 0 ? minBps : 150_000
  const safeMaxBps =
    Number.isFinite(maxBps) && maxBps >= safeMinBps
      ? maxBps
      : Math.max(safeMinBps, 20_000_000)
  const safeAudioBps = Number.isFinite(audioBps) && audioBps > 0 ? audioBps : 0
  const safeSourceCapRatio =
    Number.isFinite(sourceCapRatio) && sourceCapRatio > 0 && sourceCapRatio <= 1
      ? sourceCapRatio
      : 0.92

  const totalBps = (targetMb * 1024 * 1024 * 8) / durationSec
  const rawVideoBitrate = Math.round(totalBps * safeHeadroom - safeAudioBps)

  const minTotalBps = (safeMinBps + safeAudioBps) / safeHeadroom
  const minPossibleMb = (minTotalBps * durationSec) / 8 / (1024 * 1024)
  const belowMinimum = rawVideoBitrate < safeMinBps

  const sourceBitrate =
    sourceBytes !== undefined && Number.isFinite(sourceBytes) && sourceBytes > 0
      ? Math.round((sourceBytes * 8) / durationSec)
      : null

  let candidate = Math.min(safeMaxBps, rawVideoBitrate)
  let cappedBySource = false

  if (sourceBitrate !== null) {
    const sourceVideoCap = Math.max(
      safeMinBps,
      Math.round(sourceBitrate * safeSourceCapRatio - safeAudioBps),
    )
    if (candidate > sourceVideoCap) {
      candidate = sourceVideoCap
      cappedBySource = true
    }
  }

  const videoBitrate = Math.max(safeMinBps, candidate)

  return {
    videoBitrate,
    rawVideoBitrate,
    sourceBitrate,
    minPossibleMb,
    belowMinimum,
    cappedBySource,
  }
}

export function revokeLoadedVideo(video: LoadedVideo | null | undefined): void {
  if (video?.url) {
    URL.revokeObjectURL(video.url)
  }
}

/**
 * Loads a File into a LoadedVideo descriptor.
 * If the browser's <video> element cannot decode the container (e.g. AVI/FLV/MKV),
 * it still resolves gracefully with `browserPlayable: false` so FFmpeg fallback can run.
 */
export function loadVideoFromFile(file: File): Promise<LoadedVideo> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    let settled = false
    const finish = (playable: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      const width = Number.isFinite(video.videoWidth) ? video.videoWidth : 0
      const height = Number.isFinite(video.videoHeight) ? video.videoHeight : 0
      const duration =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
      video.removeAttribute('src')
      video.load()
      resolve({
        file,
        name: file.name,
        size: file.size,
        type: file.type || 'video/mp4',
        url,
        width,
        height,
        duration,
        browserPlayable: playable && (width > 0 || duration > 0),
      })
    }

    const timer = window.setTimeout(() => finish(false), 5000)
    video.onloadedmetadata = () => finish(true)
    video.onerror = () => finish(false)
    video.src = url
  })
}

export function seekVideoElement(
  video: HTMLVideoElement,
  timeSec: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const clamped = Math.max(
      0,
      Math.min(
        Number.isFinite(video.duration) ? Math.max(0, video.duration - 0.005) : timeSec,
        timeSec,
      ),
    )

    if (Math.abs(video.currentTime - clamped) < 0.004 && video.readyState >= 2) {
      resolve()
      return
    }

    const onSeeked = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Failed to seek video frame'))
    }
    const timer = window.setTimeout(() => {
      cleanup()
      resolve()
    }, 4000)

    const cleanup = () => {
      window.clearTimeout(timer)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onError)
    }

    video.addEventListener('seeked', onSeeked, { once: true })
    video.addEventListener('error', onError, { once: true })
    video.currentTime = clamped
  })
}

/**
 * Generates a real 3-second 640×360 animated demo video (with synthesized chime audio)
 * purely in the browser so users can test every video tool with one click.
 */
export async function createSampleVideoFile(): Promise<File> {
  const width = 640
  const height = 360
  const fps = 24
  const durationSec = 3
  const totalFrames = fps * durationSec

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  const drawFrame = (frameIndex: number) => {
    const t = frameIndex / totalFrames
    const sec = frameIndex / fps

    // Warm woodblock-inspired gradient sky
    const bg = ctx.createLinearGradient(0, 0, width, height)
    bg.addColorStop(0, '#1d354f')
    bg.addColorStop(0.55, '#2b4d6f')
    bg.addColorStop(1, '#a83a26')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)

    // Subtle animated grid lines
    ctx.strokeStyle = 'rgba(244, 236, 220, 0.12)'
    ctx.lineWidth = 1
    const offset = (t * 48) % 32
    for (let x = -32 + offset; x < width + 32; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }

    // Orbiting emblem sun
    const cx = 130 + t * (width - 260)
    const cy = height * 0.42 - Math.sin(t * Math.PI) * 72
    ctx.fillStyle = '#f4ecdc'
    ctx.beginPath()
    ctx.arc(cx, cy, 42, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#a83a26'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, 26 + Math.sin(t * Math.PI * 4) * 5, 0, Math.PI * 2)
    ctx.stroke()

    // Layered rolling wave silhouettes
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath()
      const baseY = 230 + layer * 34
      ctx.moveTo(0, height)
      for (let x = 0; x <= width; x += 12) {
        const y =
          baseY +
          Math.sin((x / 90) + t * Math.PI * 2 * (layer + 1) + layer) * (14 - layer * 2)
        ctx.lineTo(x, y)
      }
      ctx.lineTo(width, height)
      ctx.closePath()
      ctx.fillStyle =
        layer === 0
          ? 'rgba(23, 38, 56, 0.65)'
          : layer === 1
            ? 'rgba(18, 30, 44, 0.8)'
            : '#141d29'
      ctx.fill()
    }

    // Registration frame + timecode overlay
    ctx.strokeStyle = 'rgba(244, 236, 220, 0.45)'
    ctx.lineWidth = 2
    ctx.strokeRect(18, 18, width - 36, height - 36)

    ctx.fillStyle = '#f4ecdc'
    ctx.font = 'bold 24px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText('PANETOOL // SAMPLE CLIP', 36, 56)

    ctx.fillStyle = 'rgba(244, 236, 220, 0.85)'
    ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText(
      `TC 00:00:${sec.toFixed(2).padStart(5, '0')}  ·  FRAME ${String(frameIndex + 1).padStart(2, '0')}/${totalFrames}  ·  640×360`,
      36,
      height - 34,
    )

    // Progress bar
    ctx.fillStyle = 'rgba(244, 236, 220, 0.2)'
    ctx.fillRect(36, height - 24, width - 72, 4)
    ctx.fillStyle = '#e26750'
    ctx.fillRect(36, height - 24, (width - 72) * t, 4)
  }

  // Primary path: encode crisp MP4 with video + soft chord audio via mediabunny WebCodecs
  if (isWebCodecsAvailable()) {
    try {
      const mb = await import('mediabunny')
      const videoCodec = await mb.getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8'], {
        width,
        height,
      })

      if (videoCodec) {
        const isWebM = videoCodec === 'vp9' || videoCodec === 'vp8'
        const target = new mb.BufferTarget()
        const output = new mb.Output({
          format: isWebM ? new mb.WebMOutputFormat() : new mb.Mp4OutputFormat(),
          target,
        })

        const videoSource = new mb.CanvasSource(canvas, {
          codec: videoCodec,
          quality: new mb.Quality('medium'),
        })
        output.addVideoTrack(videoSource, { frameRate: fps })

        // Add a soft synthesized musical chime audio track when audio encoding is supported
        const audioCodec = await mb
          .getFirstEncodableAudioCodec(isWebM ? ['opus'] : ['aac', 'opus'])
          .catch(() => null)
        let audioSource: InstanceType<typeof mb.AudioBufferSource> | null = null
        let audioBuffer: AudioBuffer | null = null
        if (audioCodec && typeof OfflineAudioContext !== 'undefined') {
          try {
            const sampleRate = 48000
            const offline = new OfflineAudioContext(
              2,
              sampleRate * durationSec,
              sampleRate,
            )
            const nextBuffer = offline.createBuffer(
              2,
              sampleRate * durationSec,
              sampleRate,
            )
            const notes = [261.63, 329.63, 392.0, 523.25] // C4-E4-G4-C5
            for (let ch = 0; ch < 2; ch++) {
              const data = nextBuffer.getChannelData(ch)
              for (let i = 0; i < data.length; i++) {
                const t = i / sampleRate
                const noteIdx = Math.min(notes.length - 1, Math.floor(t / 0.75))
                const localT = t - noteIdx * 0.75
                const env = Math.min(1, localT / 0.03) * Math.exp(-localT * 3.2)
                const freq = notes[noteIdx]
                data[i] =
                  (Math.sin(2 * Math.PI * freq * t) * 0.24 +
                    Math.sin(2 * Math.PI * freq * 2 * t) * 0.08) *
                  env
              }
            }
            const nextSource = new mb.AudioBufferSource({
              codec: audioCodec,
              quality: new mb.Quality('medium'),
            })
            output.addAudioTrack(nextSource)
            audioBuffer = nextBuffer
            audioSource = nextSource
          } catch {
            // Audio synthesis failed (e.g. restricted iOS/Safari OfflineAudioContext) — continue video-only
            audioSource = null
            audioBuffer = null
          }
        }

        await output.start()
        for (let i = 0; i < totalFrames; i++) {
          drawFrame(i)
          await videoSource.add(i / fps, 1 / fps)
        }
        videoSource.close()

        if (audioSource && audioBuffer) {
          await audioSource.add(audioBuffer)
          audioSource.close()
        }

        await output.finalize()
        if (target.buffer) {
          const mime = isWebM ? 'video/webm' : 'video/mp4'
          const ext = isWebM ? 'webm' : 'mp4'
          return new File([target.buffer], `panetool-sample.${ext}`, { type: mime })
        }
      }
    } catch {
      // Fall through to MediaRecorder fallback below
    }
  }

  // Fallback path: MediaRecorder captureStream
  if (typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function') {
    const stream = canvas.captureStream(fps)
    try {
      const candidateMimeTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4;codecs=avc1',
        'video/mp4',
      ]
      const chosenMimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateMimeTypes.find((type) => {
              try {
                return MediaRecorder.isTypeSupported(type)
              } catch {
                return false
              }
            })
          : undefined

      let recorder: MediaRecorder | null = null
      try {
        recorder = chosenMimeType
          ? new MediaRecorder(stream, { mimeType: chosenMimeType })
          : new MediaRecorder(stream)
      } catch {
        try {
          recorder = new MediaRecorder(stream)
        } catch {
          recorder = null
        }
      }

      if (recorder) {
        const activeRecorder = recorder
        const chunks: BlobPart[] = []
        activeRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data)
        }

        const done = new Promise<{ blob: Blob; mime: string }>((resolve, reject) => {
          activeRecorder.onstop = () => {
            const rawMime = activeRecorder.mimeType || chosenMimeType || 'video/webm'
            const baseMime = rawMime.split(';')[0].trim() || 'video/webm'
            resolve({ blob: new Blob(chunks, { type: baseMime }), mime: baseMime })
          }
          activeRecorder.onerror = () => reject(new Error('Sample recording failed'))
        })

        try {
          activeRecorder.start()
          for (let i = 0; i < totalFrames; i++) {
            drawFrame(i)
            await new Promise((r) => window.setTimeout(r, 1000 / fps))
          }
          if (activeRecorder.state !== 'inactive') {
            try {
              activeRecorder.stop()
            } catch {
              // ignore stop error on already-stopped recorder
            }
          }
          const { blob, mime } = await done
          if (blob.size > 0) {
            const ext = mime.toLowerCase().includes('mp4') ? 'mp4' : 'webm'
            return new File([blob], `panetool-sample.${ext}`, { type: mime })
          }
        } catch {
          if (activeRecorder.state !== 'inactive') {
            try {
              activeRecorder.stop()
            } catch {
              // ignore cleanup stop errors
            }
          }
          // Fall through to friendly browser capability error below
        }
      }
    } finally {
      for (const track of stream.getTracks()) {
        track.stop()
      }
    }
  }

  throw new Error('This browser cannot synthesize a sample video locally.')
}

/**
 * Encodes an array of RGBA ImageData frames into an animated GIF using `gifenc`.
 */
export async function encodeImageDataToGif(
  frames: ImageData[],
  options: {
    width: number
    height: number
    fps: number
    maxColors?: number
    repeat?: number
  },
): Promise<Blob> {
  const { width, height, fps, maxColors = 128, repeat = 0 } = options
  const delayMs = Math.max(20, Math.round(1000 / Math.max(1, fps)))
  const gifencMod = await import('gifenc')
  const gifenc =
    (gifencMod as unknown as { default?: typeof gifencMod }).default ?? gifencMod
  const { GIFEncoder, applyPalette, quantize } = gifenc
  const gif = GIFEncoder()

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]
    const palette = quantize(frame.data, maxColors)
    const indexed = applyPalette(frame.data, palette)
    gif.writeFrame(indexed, width, height, {
      palette,
      delay: delayMs,
      repeat,
    })
  }

  gif.finish()
  const bytes = gif.bytes()
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], { type: 'image/gif' })
}

/**
 * Generates a single contact-sheet grid image from a list of frame canvases.
 */
export async function renderContactSheetBlob(
  frames: Array<{ canvas: HTMLCanvasElement | OffscreenCanvas; timestamp: number }>,
  options: {
    columns: number
    tileWidth: number
    padding?: number
    headerTitle?: string
    headerSubtitle?: string
    showTimestamps?: boolean
    format?: FrameImageFormat
    quality?: number
  },
): Promise<{ blob: Blob; width: number; height: number }> {
  if (frames.length === 0) {
    throw new Error('No frames available for contact sheet')
  }

  const {
    columns,
    tileWidth,
    padding = 12,
    headerTitle,
    headerSubtitle,
    showTimestamps = true,
    format = 'image/jpeg',
    quality = 0.9,
  } = options

  const first = frames[0].canvas
  const aspect = first.height / Math.max(1, first.width)
  const tileHeight = Math.max(24, Math.round(tileWidth * aspect))
  const rows = Math.ceil(frames.length / columns)
  const headerHeight = headerTitle ? 58 : 0

  const totalWidth = padding + columns * (tileWidth + padding)
  const totalHeight = headerHeight + padding + rows * (tileHeight + padding)

  const sheet = document.createElement('canvas')
  sheet.width = totalWidth
  sheet.height = totalHeight
  const ctx = sheet.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  ctx.fillStyle = '#14171c'
  ctx.fillRect(0, 0, totalWidth, totalHeight)

  if (headerTitle) {
    ctx.fillStyle = '#f2ead8'
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText(headerTitle, padding, 26)
    if (headerSubtitle) {
      ctx.fillStyle = '#a4abb6'
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillText(headerSubtitle, padding, 46)
    }
  }

  for (let i = 0; i < frames.length; i++) {
    const col = i % columns
    const row = Math.floor(i / columns)
    const x = padding + col * (tileWidth + padding)
    const y = headerHeight + padding + row * (tileHeight + padding)

    ctx.drawImage(frames[i].canvas, x, y, tileWidth, tileHeight)
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, tileWidth - 1, tileHeight - 1)

    if (showTimestamps) {
      const label = formatTimestamp(frames[i].timestamp)
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'
      const textWidth = ctx.measureText(label).width
      const pillW = textWidth + 10
      const pillH = 18
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'
      ctx.fillRect(x + tileWidth - pillW - 5, y + tileHeight - pillH - 5, pillW, pillH)
      ctx.fillStyle = '#f4ecdc'
      ctx.fillText(label, x + tileWidth - pillW, y + tileHeight - 10)
    }
  }

  const blob = await canvasToBlob(sheet, format, quality)
  return { blob, width: totalWidth, height: totalHeight }
}

export function describeSizeDelta(
  originalBytes: number,
  nextBytes: number,
): { savedPercent: number; summary: string } {
  if (originalBytes <= 0) return { savedPercent: 0, summary: formatBytes(nextBytes) }
  const delta = originalBytes - nextBytes
  const pct = (delta / originalBytes) * 100
  return {
    savedPercent: pct,
    summary: `${formatBytes(Math.abs(delta))} (${Math.abs(pct).toFixed(1)}%)`,
  }
}
