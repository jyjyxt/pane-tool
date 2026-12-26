import type { FFmpeg } from '@ffmpeg/ffmpeg'
import {
  AUDIO_FORMAT_META,
  FRAME_FORMAT_META,
  VIDEO_FORMAT_META,
  type AudioOutputFormat,
  type ExtractedFrame,
  type FrameImageFormat,
  type VideoContainerFormat,
  type VideoJobResult,
  type VideoJobSpec,
  type VideoProgressEvent,
  type VideoQualityPreset,
} from './types'
import { buildOutputFilename, ensureEven } from './videoUtils'

const FFMPEG_CORE_CDNS = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
] as const

let cachedInstance: FFmpeg | null = null
let loadingPromise: Promise<FFmpeg> | null = null
let jobQueue: Promise<unknown> = Promise.resolve()

/**
 * Serializes FFmpeg.wasm operations because a single WASM worker owns one virtual FS.
 */
function enqueueFfmpegTask<T>(task: () => Promise<T>): Promise<T> {
  const next = jobQueue.then(task, task)
  jobQueue = next.catch(() => {})
  return next
}

function terminateFfmpeg(): void {
  if (cachedInstance) {
    try {
      cachedInstance.terminate()
    } catch {
      // ignore termination errors
    }
  }
  cachedInstance = null
  loadingPromise = null
}

function waitWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'))
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}

async function loadFfmpegInstance(
  onProgress?: (event: VideoProgressEvent) => void,
): Promise<FFmpeg> {
  if (cachedInstance?.loaded) {
    return cachedInstance
  }
  if (loadingPromise) {
    return loadingPromise
  }

  loadingPromise = (async () => {
    onProgress?.({
      progress: 0.04,
      stage: 'loading-ffmpeg',
      engine: 'ffmpeg',
      detail: 'Loading FFmpeg.wasm core (~31 MB, cached locally)…',
    })

    const [{ FFmpeg: FFmpegCtor }, { toBlobURL }] = await Promise.all([
      import('@ffmpeg/ffmpeg'),
      import('@ffmpeg/util'),
    ])

    let lastError: unknown = null
    for (const baseUrl of FFMPEG_CORE_CDNS) {
      const instance = new FFmpegCtor()
      try {
        const coreURL = await toBlobURL(
          `${baseUrl}/ffmpeg-core.js`,
          'text/javascript',
        )
        onProgress?.({
          progress: 0.1,
          stage: 'loading-ffmpeg',
          engine: 'ffmpeg',
          detail: 'Downloading FFmpeg WebAssembly binary…',
        })
        const wasmURL = await toBlobURL(
          `${baseUrl}/ffmpeg-core.wasm`,
          'application/wasm',
        )
        await instance.load({ coreURL, wasmURL })
        cachedInstance = instance
        return instance
      } catch (err) {
        lastError = err
        try {
          instance.terminate()
        } catch {
          // ignore
        }
      }
    }

    loadingPromise = null
    throw new Error(
      `Failed to load FFmpeg.wasm from CDN: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
    )
  })()

  return loadingPromise
}

function qualityToCrf(quality: VideoQualityPreset = 'medium', isWebm = false): number {
  const h264Map: Record<VideoQualityPreset, number> = {
    'very-high': 18,
    high: 22,
    medium: 26,
    low: 31,
    'very-low': 36,
  }
  const vp9Map: Record<VideoQualityPreset, number> = {
    'very-high': 24,
    high: 30,
    medium: 34,
    low: 40,
    'very-low': 46,
  }
  return isWebm ? vp9Map[quality] : h264Map[quality]
}

function qualityToVp8BitrateKbps(quality: VideoQualityPreset = 'medium'): number {
  const map: Record<VideoQualityPreset, number> = {
    'very-high': 8000,
    high: 4000,
    medium: 2000,
    low: 1000,
    'very-low': 500,
  }
  return map[quality]
}

/**
 * FFmpeg's `atempo` filter only supports [0.5, 2.0] per stage,
 * so speeds outside that range are chained cleanly (e.g. 4x -> atempo=2,atempo=2).
 */
function buildAtempoChain(speed: number): string {
  const filters: string[] = []
  let remaining = Math.max(0.25, Math.min(4, speed))
  while (remaining > 2.0) {
    filters.push('atempo=2.0')
    remaining /= 2.0
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5')
    remaining *= 2.0
  }
  filters.push(`atempo=${remaining.toFixed(4)}`)
  return filters.join(',')
}

function getSafeExtension(filename: string): string {
  const match = filename.match(/\.([a-z0-9]{1,8})$/i)
  return match ? match[1].toLowerCase() : 'mp4'
}

function toArrayBufferCopy(data: Uint8Array | string): ArrayBuffer {
  if (typeof data === 'string') {
    const encoded = new TextEncoder().encode(data)
    const copy = new Uint8Array(encoded.byteLength)
    copy.set(encoded)
    return copy.buffer
  }
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  return copy.buffer
}

function buildFfmpegArgs(
  inputName: string,
  outputName: string,
  spec: VideoJobSpec,
  webmCodec: 'libvpx-vp9' | 'libvpx' = 'libvpx-vp9',
): string[] {
  const args: string[] = []

  if (spec.trim?.start !== undefined && spec.trim.start > 0) {
    args.push('-ss', spec.trim.start.toFixed(3))
  }

  args.push('-i', inputName)

  if (spec.trim?.end !== undefined && spec.trim.end > 0) {
    const start = spec.trim.start ?? 0
    const clipDuration = Math.max(0.05, spec.trim.end - start)
    args.push('-t', clipDuration.toFixed(3))
  }

  // Audio-only extraction
  if (spec.audioOnly) {
    const audioFormat: AudioOutputFormat = spec.audioFormat ?? 'wav'
    args.push('-vn')
    const bitrateKbps = spec.audioBitrate
      ? `${Math.round(spec.audioBitrate / 1000)}k`
      : '192k'

    switch (audioFormat) {
      case 'wav':
        args.push('-c:a', 'pcm_s16le')
        break
      case 'mp3':
        args.push('-c:a', 'libmp3lame', '-b:a', bitrateKbps)
        break
      case 'm4a':
        args.push('-c:a', 'aac', '-b:a', bitrateKbps)
        break
      case 'ogg':
        args.push('-c:a', 'libopus', '-b:a', bitrateKbps)
        break
    }
    args.push(outputName)
    return args
  }

  const videoFilters: string[] = []

  // Rotation
  if (spec.rotate === 90) videoFilters.push('transpose=1')
  else if (spec.rotate === 180) videoFilters.push('transpose=1,transpose=1')
  else if (spec.rotate === 270) videoFilters.push('transpose=2')

  // Flips
  if (spec.flipH) videoFilters.push('hflip')
  if (spec.flipV) videoFilters.push('vflip')

  // Crop
  if (spec.crop) {
    const cw = ensureEven(spec.crop.width)
    const ch = ensureEven(spec.crop.height)
    const cx = Math.max(0, Math.round(spec.crop.left))
    const cy = Math.max(0, Math.round(spec.crop.top))
    videoFilters.push(`crop=${cw}:${ch}:${cx}:${cy}`)
  }

  // Resize
  if (spec.width && spec.height) {
    const w = ensureEven(spec.width)
    const h = ensureEven(spec.height)
    if (spec.fit === 'cover') {
      videoFilters.push(
        `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
      )
    } else if (spec.fit === 'contain') {
      videoFilters.push(
        `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`,
      )
    } else {
      videoFilters.push(`scale=${w}:${h}`)
    }
  } else if (spec.width) {
    videoFilters.push(`scale=${ensureEven(spec.width)}:-2`)
  } else if (spec.height) {
    // Portrait-aware short-edge cap without upscaling, preserving even dimensions (-2)
    const maxShort = ensureEven(spec.height)
    videoFilters.push(
      `scale='if(lt(iw,ih),max(2,trunc(min(${maxShort},iw)/2)*2),-2)':'if(lt(iw,ih),-2,max(2,trunc(min(${maxShort},ih)/2)*2))'`,
    )
  }

  // Frame rate
  if (spec.frameRate) {
    videoFilters.push(`fps=${spec.frameRate}`)
  }

  // Speed change
  const hasSpeedChange = spec.speed !== undefined && Math.abs(spec.speed - 1) > 0.001
  if (hasSpeedChange && spec.speed) {
    const ptsFactor = (1 / spec.speed).toFixed(5)
    videoFilters.push(`setpts=${ptsFactor}*PTS`)
  }

  const needsReencode =
    Boolean(spec.forceTranscode) ||
    videoFilters.length > 0 ||
    Boolean(spec.videoBitrate) ||
    !spec.fastCopy

  const targetFormat: VideoContainerFormat = spec.format ?? 'mp4'
  const isWebm = targetFormat === 'webm'

  if (!needsReencode && spec.fastCopy) {
    args.push('-c:v', 'copy')
    if (spec.mute) {
      args.push('-an')
    } else {
      args.push('-c:a', 'copy')
    }
  } else {
    if (videoFilters.length > 0) {
      args.push('-vf', videoFilters.join(','))
    }

    if (isWebm) {
      args.push(
        '-c:v',
        webmCodec,
        '-deadline',
        'realtime',
        '-cpu-used',
        '4',
        '-pix_fmt',
        'yuv420p',
      )
      if (spec.videoBitrate) {
        args.push('-b:v', `${Math.max(150, Math.round(spec.videoBitrate / 1000))}k`)
      } else if (webmCodec === 'libvpx-vp9') {
        args.push('-crf', String(qualityToCrf(spec.quality, true)), '-b:v', '0')
      } else {
        args.push(
          '-crf',
          String(qualityToCrf(spec.quality, true)),
          '-b:v',
          `${qualityToVp8BitrateKbps(spec.quality)}k`,
        )
      }
    } else {
      args.push('-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p')
      if (spec.videoBitrate) {
        const kbps = Math.max(150, Math.round(spec.videoBitrate / 1000))
        args.push('-b:v', `${kbps}k`, '-maxrate', `${Math.round(kbps * 1.4)}k`, '-bufsize', `${kbps * 2}k`)
      } else {
        args.push('-crf', String(qualityToCrf(spec.quality, false)))
      }
    }

    if (spec.mute) {
      args.push('-an')
    } else {
      if (hasSpeedChange && spec.speed) {
        args.push('-af', buildAtempoChain(spec.speed))
      }
      const audioBitrate = spec.audioBitrate
        ? `${Math.round(spec.audioBitrate / 1000)}k`
        : '128k'
      args.push('-c:a', isWebm ? 'libopus' : 'aac', '-b:a', audioBitrate)
    }

    if (targetFormat === 'mp4' || targetFormat === 'mov') {
      args.push('-movflags', '+faststart')
    }
  }

  args.push(outputName)
  return args
}

export async function runWithFfmpeg(
  file: File,
  spec: VideoJobSpec,
  options?: {
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
    fallbackReason?: string
  },
): Promise<VideoJobResult> {
  return enqueueFfmpegTask(async () => {
    if (options?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    const startedAt = performance.now()
    let ffmpeg: FFmpeg | null = null
    const onAbort = () => {
      if (ffmpeg) {
        terminateFfmpeg()
      }
    }
    options?.signal?.addEventListener('abort', onAbort, { once: true })

    const jobId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    const inputExt = getSafeExtension(file.name)
    const isAudioOnly = Boolean(spec.audioOnly)
    const targetFormat: VideoContainerFormat = spec.format ?? 'mp4'
    const audioFormat: AudioOutputFormat = spec.audioFormat ?? 'wav'
    const meta = isAudioOnly
      ? AUDIO_FORMAT_META[audioFormat]
      : VIDEO_FORMAT_META[targetFormat]

    const inputName = `in_${jobId}.${inputExt}`
    const outputName = `out_${jobId}.${meta.ext}`

    const onProgressHandler = ({ progress }: { progress: number }) => {
      const clamped = Number.isFinite(progress)
        ? Math.min(0.98, Math.max(0.12, 0.12 + progress * 0.86))
        : 0.5
      options?.onProgress?.({
        progress: clamped,
        stage: 'processing',
        engine: 'ffmpeg',
        detail: options.fallbackReason,
      })
    }

    let progressAttached = false

    try {
      ffmpeg = await waitWithAbort(
        loadFfmpegInstance(options?.onProgress),
        options?.signal,
      )

      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }

      ffmpeg.on('progress', onProgressHandler)
      progressAttached = true

      options?.onProgress?.({
        progress: 0.12,
        stage: 'processing',
        engine: 'ffmpeg',
        detail: options.fallbackReason,
      })

      const fileBytes = new Uint8Array(await file.arrayBuffer())
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      await ffmpeg.writeFile(inputName, fileBytes)

      let effectiveSpec = spec
      const args = buildFfmpegArgs(inputName, outputName, effectiveSpec)
      let exitCode = await ffmpeg.exec(args)

      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }

      // If fast stream copy failed (e.g. incompatible codec in container), retry with transcode
      if (exitCode !== 0 && spec.fastCopy && !spec.forceTranscode && !options?.signal?.aborted) {
        effectiveSpec = {
          ...spec,
          fastCopy: false,
          forceTranscode: true,
        }
        const retryArgs = buildFfmpegArgs(inputName, outputName, effectiveSpec)
        exitCode = await ffmpeg.exec(retryArgs)
      }

      // If VP9 encoding failed (e.g. unavailable in core build), fall back to VP8 with explicit bitrate cap
      if (exitCode !== 0 && !isAudioOnly && targetFormat === 'webm' && !options?.signal?.aborted) {
        const vp8Args = buildFfmpegArgs(
          inputName,
          outputName,
          { ...effectiveSpec, fastCopy: false, forceTranscode: true },
          'libvpx',
        )
        exitCode = await ffmpeg.exec(vp8Args)
      }

      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }

      if (exitCode !== 0) {
        throw new Error(`FFmpeg exited with status code ${exitCode}`)
      }

      options?.onProgress?.({
        progress: 0.99,
        stage: 'finalizing',
        engine: 'ffmpeg',
      })

      const outData = await ffmpeg.readFile(outputName)
      const buffer = toArrayBufferCopy(outData)
      const blob = new Blob([buffer], { type: meta.mime })
      const url = URL.createObjectURL(blob)
      const filename = buildOutputFilename(
        file.name,
        spec.filenameSuffix ?? (isAudioOnly ? '-audio' : '-converted'),
        meta.ext,
      )

      options?.onProgress?.({
        progress: 1,
        stage: 'finalizing',
        engine: 'ffmpeg',
      })

      return {
        blob,
        url,
        filename,
        mimeType: meta.mime,
        size: blob.size,
        engine: 'ffmpeg',
        elapsedMs: Math.round(performance.now() - startedAt),
        fallbackReason: options?.fallbackReason,
      }
    } finally {
      options?.signal?.removeEventListener('abort', onAbort)
      if (ffmpeg) {
        if (progressAttached) {
          ffmpeg.off('progress', onProgressHandler)
        }
        await ffmpeg.deleteFile(inputName).catch(() => {})
        await ffmpeg.deleteFile(outputName).catch(() => {})
      }
    }
  })
}

export async function extractFramesWithFfmpeg(
  file: File,
  options: {
    startSec: number
    endSec: number
    fps: number
    maxFrames: number
    maxWidth?: number
    format: FrameImageFormat
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<ExtractedFrame[]> {
  return enqueueFfmpegTask(async () => {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    let ffmpeg: FFmpeg | null = null
    const onAbort = () => {
      if (ffmpeg) {
        terminateFfmpeg()
      }
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })

    const jobId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    const inputName = `frames_in_${jobId}.${getSafeExtension(file.name)}`
    const outDir = `frames_${jobId}`
    const ext = FRAME_FORMAT_META[options.format].ext

    try {
      ffmpeg = await waitWithAbort(
        loadFfmpegInstance(options.onProgress),
        options.signal,
      )
      if (options.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }

      await ffmpeg.writeFile(inputName, new Uint8Array(await file.arrayBuffer()))
      await ffmpeg.createDir(outDir)

      const isSingleFrame = options.maxFrames <= 1
      const safeStartSec = Math.max(
        0,
        Number.isFinite(options.startSec) ? options.startSec : 0,
      )
      const safeFps =
        Number.isFinite(options.fps) && options.fps > 0
          ? Math.max(0.00001, options.fps)
          : 1
      const vfParts: string[] = []
      if (!isSingleFrame) {
        vfParts.push(`fps=${safeFps.toFixed(6).replace(/\.?0+$/, '')}`)
      }
      if (options.maxWidth) {
        vfParts.push(`scale='min(${ensureEven(options.maxWidth)},iw)':-2`)
      }

      const args = [
        '-ss',
        safeStartSec.toFixed(3),
        '-i',
        inputName,
      ]
      if (!isSingleFrame) {
        args.push('-t', Math.max(0.1, options.endSec - safeStartSec).toFixed(3))
      }
      if (vfParts.length > 0) {
        args.push('-vf', vfParts.join(','))
      }
      args.push(
        '-frames:v',
        String(Math.max(1, Math.round(options.maxFrames))),
        `${outDir}/frame_%04d.${ext}`,
      )

      options.onProgress?.({
        progress: 0.25,
        stage: 'processing',
        engine: 'ffmpeg',
      })

      const code = await ffmpeg.exec(args)
      if (options.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (code !== 0) {
        throw new Error(`FFmpeg frame extraction failed (${code})`)
      }

      const entries = (await ffmpeg.listDir(outDir))
        .filter((f) => !f.isDir && f.name.endsWith(`.${ext}`))
        .sort((a, b) => a.name.localeCompare(b.name))

      const results: ExtractedFrame[] = []
      const base = file.name.replace(/\.[^/.]+$/, '') || 'video'

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i]
        const data = await ffmpeg.readFile(`${outDir}/${entry.name}`)
        const blob = new Blob([toArrayBufferCopy(data)], { type: options.format })
        const url = URL.createObjectURL(blob)
        const timestamp = isSingleFrame ? safeStartSec : safeStartSec + i / safeFps
        results.push({
          index: i + 1,
          timestamp,
          width: options.maxWidth ?? 0,
          height: 0,
          blob,
          url,
          filename: `${base}-frame-${String(i + 1).padStart(4, '0')}.${ext}`,
        })
        options.onProgress?.({
          progress: 0.5 + ((i + 1) / Math.max(1, entries.length)) * 0.5,
          stage: 'finalizing',
          engine: 'ffmpeg',
        })
      }

      return results
    } finally {
      options.signal?.removeEventListener('abort', onAbort)
      if (ffmpeg) {
        await ffmpeg.deleteFile(inputName).catch(() => {})
        try {
          const leftovers = await ffmpeg.listDir(outDir)
          for (const f of leftovers) {
            if (!f.isDir) {
              await ffmpeg.deleteFile(`${outDir}/${f.name}`).catch(() => {})
            }
          }
          await ffmpeg.deleteDir(outDir).catch(() => {})
        } catch {
          // ignore cleanup errors
        }
      }
    }
  })
}

export async function createGifWithFfmpeg(
  file: File,
  options: {
    startSec: number
    endSec: number
    fps: number
    width: number
    maxColors: number
    loop: boolean
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
    fallbackReason?: string
  },
): Promise<VideoJobResult> {
  return enqueueFfmpegTask(async () => {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    const startedAt = performance.now()
    let ffmpeg: FFmpeg | null = null
    const onAbort = () => {
      if (ffmpeg) {
        terminateFfmpeg()
      }
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })

    const jobId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    const inputName = `gif_in_${jobId}.${getSafeExtension(file.name)}`
    const outputName = `gif_out_${jobId}.gif`

    try {
      ffmpeg = await waitWithAbort(
        loadFfmpegInstance(options.onProgress),
        options.signal,
      )
      if (options.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }

      await ffmpeg.writeFile(inputName, new Uint8Array(await file.arrayBuffer()))
      options.onProgress?.({
        progress: 0.2,
        stage: 'processing',
        engine: 'ffmpeg',
        detail: options.fallbackReason,
      })

      const MAX_GIF_FRAMES = 240
      const safeFps = Math.max(1, Number.isFinite(options.fps) ? options.fps : 12)
      const requestedDuration = Math.max(0.1, options.endSec - options.startSec)
      const clipDuration = Math.min(requestedDuration, MAX_GIF_FRAMES / safeFps)
      const filter = `fps=${safeFps},scale=${ensureEven(options.width)}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=${options.maxColors}[p];[s1][p]paletteuse=dither=bayer`
      const args = [
        '-ss',
        Math.max(0, options.startSec).toFixed(3),
        '-i',
        inputName,
        '-t',
        clipDuration.toFixed(3),
        '-vf',
        filter,
        '-frames:v',
        String(MAX_GIF_FRAMES),
        '-loop',
        options.loop ? '0' : '-1',
        outputName,
      ]

      const code = await ffmpeg.exec(args)
      if (options.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (code !== 0) {
        throw new Error(`FFmpeg GIF encoding failed (${code})`)
      }

      const outData = await ffmpeg.readFile(outputName)
      const blob = new Blob([toArrayBufferCopy(outData)], { type: 'image/gif' })
      const url = URL.createObjectURL(blob)

      options.onProgress?.({
        progress: 1,
        stage: 'finalizing',
        engine: 'ffmpeg',
      })

      return {
        blob,
        url,
        filename: buildOutputFilename(file.name, '-animated', 'gif'),
        mimeType: 'image/gif',
        size: blob.size,
        engine: 'ffmpeg',
        elapsedMs: Math.round(performance.now() - startedAt),
        fallbackReason: options.fallbackReason,
      }
    } finally {
      options.signal?.removeEventListener('abort', onAbort)
      if (ffmpeg) {
        await ffmpeg.deleteFile(inputName).catch(() => {})
        await ffmpeg.deleteFile(outputName).catch(() => {})
      }
    }
  })
}

/**
 * Losslessly remuxes MP4 / MOV / M4V video streams while stripping all container,
 * stream, chapter, QuickTime, XMP, and C2PA data-track metadata without re-encoding.
 */
export async function stripVideoMetadataWithFfmpeg(
  file: File,
  options?: {
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<{ blob: Blob; mimeType: string; ext: string; elapsedMs: number }> {
  return enqueueFfmpegTask(async () => {
    if (options?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    const startedAt = performance.now()
    let ffmpeg: FFmpeg | null = null
    const onAbort = () => {
      if (ffmpeg) {
        terminateFfmpeg()
      }
    }
    options?.signal?.addEventListener('abort', onAbort, { once: true })

    const jobId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    const inExt = getSafeExtension(file.name)
    const outExt = inExt === 'mov' ? 'mov' : inExt === 'm4v' ? 'm4v' : 'mp4'
    const mimeType = outExt === 'mov' ? 'video/quicktime' : 'video/mp4'
    const inputName = `strip_in_${jobId}.${inExt}`
    const outputName = `strip_out_${jobId}.${outExt}`

    try {
      ffmpeg = await waitWithAbort(
        loadFfmpegInstance(options?.onProgress),
        options?.signal,
      )
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }

      await ffmpeg.writeFile(inputName, new Uint8Array(await file.arrayBuffer()))
      options?.onProgress?.({
        progress: 0.35,
        stage: 'processing',
        engine: 'ffmpeg',
        detail: 'Losslessly remuxing streams & stripping metadata boxes…',
      })

      const args = [
        '-i',
        inputName,
        '-map',
        '0:v?',
        '-map',
        '0:a?',
        '-map',
        '0:s?',
        '-map_metadata',
        '-1',
        '-map_chapters',
        '-1',
        '-fflags',
        '+bitexact',
        '-flags:v',
        '+bitexact',
        '-flags:a',
        '+bitexact',
        '-c',
        'copy',
        ...(outExt === 'mp4' || outExt === 'm4v' ? ['-movflags', '+faststart'] : []),
        outputName,
      ]

      const code = await ffmpeg.exec(args)
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (code !== 0) {
        throw new Error(`FFmpeg metadata strip failed (${code})`)
      }

      const outData = await ffmpeg.readFile(outputName)
      const blob = new Blob([toArrayBufferCopy(outData)], { type: mimeType })

      options?.onProgress?.({
        progress: 1,
        stage: 'finalizing',
        engine: 'ffmpeg',
      })

      return {
        blob,
        mimeType,
        ext: outExt,
        elapsedMs: Math.round(performance.now() - startedAt),
      }
    } finally {
      options?.signal?.removeEventListener('abort', onAbort)
      if (ffmpeg) {
        await ffmpeg.deleteFile(inputName).catch(() => {})
        await ffmpeg.deleteFile(outputName).catch(() => {})
      }
    }
  })
}
