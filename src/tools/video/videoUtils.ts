import { canvasToBlob, formatBytes } from '#/tools/image/imageUtils'
import type { FrameImageFormat, LoadedVideo } from './types'

export { downloadBlob, formatBytes, replaceExtension } from '#/tools/image/imageUtils'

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
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  const secStr = secs.toFixed(2).padStart(5, '0')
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
  const parts = trimmed.split(':').map((p) => Number(p))
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1]
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  return null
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
        const audioCodec = await mb.getFirstEncodableAudioCodec(
          isWebM ? ['opus'] : ['aac', 'opus'],
        )
        let audioSource: InstanceType<typeof mb.AudioBufferSource> | null = null
        let audioBuffer: AudioBuffer | null = null
        if (audioCodec && typeof OfflineAudioContext !== 'undefined') {
          const sampleRate = 48000
          const offline = new OfflineAudioContext(2, sampleRate * durationSec, sampleRate)
          audioBuffer = offline.createBuffer(2, sampleRate * durationSec, sampleRate)
          const notes = [261.63, 329.63, 392.0, 523.25] // C4-E4-G4-C5
          for (let ch = 0; ch < 2; ch++) {
            const data = audioBuffer.getChannelData(ch)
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
          audioSource = new mb.AudioBufferSource({
            codec: audioCodec,
            quality: new mb.Quality('medium'),
          })
          output.addAudioTrack(audioSource)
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

  // Fallback path: MediaRecorder captureStream WebM
  if (typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function') {
    const stream = canvas.captureStream(fps)
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm'
    const recorder = new MediaRecorder(stream, { mimeType })
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }

    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }))
      recorder.onerror = () => reject(new Error('Sample recording failed'))
    })

    recorder.start()
    for (let i = 0; i < totalFrames; i++) {
      drawFrame(i)
      await new Promise((r) => window.setTimeout(r, 1000 / fps))
    }
    recorder.stop()
    const blob = await done
    return new File([blob], 'panetool-sample.webm', { type: 'video/webm' })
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

/**
 * Pure TypeScript zero-dependency STORE ZIP archive builder (valid CRC32).
 * Ideal for packaging already-compressed PNG/JPEG/WebP frame files instantaneously.
 */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export async function createStoreZip(
  entries: Array<{ name: string; blob: Blob }>,
): Promise<Blob> {
  const encoder = new TextEncoder()
  const localParts: Uint8Array<ArrayBuffer>[] = []
  const centralParts: Uint8Array<ArrayBuffer>[] = []
  let offset = 0

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name)
    const data = new Uint8Array(await entry.blob.arrayBuffer())
    const checksum = crc32(data)

    const localHeader = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true) // Local file header signature
    lv.setUint16(4, 20, true) // Version needed
    lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
    lv.setUint16(8, 0, true) // Compression method: STORE
    lv.setUint16(10, 0, true) // Mod time
    lv.setUint16(12, 0, true) // Mod date
    lv.setUint32(14, checksum, true)
    lv.setUint32(18, data.length, true)
    lv.setUint32(22, data.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)
    localHeader.set(nameBytes, 30)

    const centralHeader = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true) // Central dir header signature
    cv.setUint16(4, 20, true) // Version made by
    cv.setUint16(6, 20, true) // Version needed
    cv.setUint16(8, 0x0800, true) // UTF-8 flag
    cv.setUint16(10, 0, true) // STORE
    cv.setUint16(12, 0, true)
    cv.setUint16(14, 0, true)
    cv.setUint32(16, checksum, true)
    cv.setUint32(20, data.length, true)
    cv.setUint32(24, data.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)
    cv.setUint16(32, 0, true)
    cv.setUint16(34, 0, true)
    cv.setUint16(36, 0, true)
    cv.setUint32(38, 0, true)
    cv.setUint32(42, offset, true)
    centralHeader.set(nameBytes, 46)

    localParts.push(localHeader, data)
    centralParts.push(centralHeader)
    offset += localHeader.length + data.length
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true) // End of central dir signature
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, entries.length, true)
  ev.setUint16(10, entries.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/zip',
  })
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
