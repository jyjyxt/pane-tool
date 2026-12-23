import { useCallback, useEffect, useRef, useState } from 'react'
import { canvasToBlob } from '#/tools/image/imageUtils'
import {
  FRAME_FORMAT_META,
  type ExtractedFrame,
  type FrameImageFormat,
  type LoadedVideo,
  type VideoEngineMode,
  type VideoJobResult,
  type VideoJobSpec,
  type VideoProbeInfo,
  type VideoProgressEvent,
} from './types'
import {
  buildOutputFilename,
  encodeImageDataToGif,
  ensureEven,
  seekVideoElement,
} from './videoUtils'

type MediabunnyDriverModule = typeof import('./mediabunnyDriver')
type FfmpegDriverModule = typeof import('./ffmpegDriver')

let mediabunnyDriverPromise: Promise<MediabunnyDriverModule> | null = null
let ffmpegDriverPromise: Promise<FfmpegDriverModule> | null = null

function loadMediabunnyDriver(): Promise<MediabunnyDriverModule> {
  if (!mediabunnyDriverPromise) {
    mediabunnyDriverPromise = import('./mediabunnyDriver')
  }
  return mediabunnyDriverPromise
}

function loadFfmpegDriver(): Promise<FfmpegDriverModule> {
  if (!ffmpegDriverPromise) {
    ffmpegDriverPromise = import('./ffmpegDriver')
  }
  return ffmpegDriverPromise
}

function isMediabunnyUnsupportedError(err: unknown): err is Error {
  return err instanceof Error && err.name === 'MediabunnyUnsupportedError'
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof DOMException && err.name === 'AbortError'
  ) || (err instanceof Error && err.name === 'ConversionCanceledError')
}

/**
 * Unified video transcoding / processing pipeline.
 * - `'auto'` (default): tries hardware-accelerated WebCodecs (`mediabunny`) first,
 *   and transparently falls back to lazy-loaded FFmpeg.wasm if the container,
 *   codec, or requested filter is not natively supported.
 * - `'webcodecs'`: strictly runs on WebCodecs (`mediabunny`).
 * - `'ffmpeg'`: forces FFmpeg.wasm compatibility engine directly.
 */
export async function runVideoJob(
  file: File,
  spec: VideoJobSpec,
  options?: {
    engineMode?: VideoEngineMode
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<VideoJobResult> {
  const engineMode: VideoEngineMode = options?.engineMode ?? 'auto'

  if (engineMode === 'ffmpeg') {
    const { runWithFfmpeg } = await loadFfmpegDriver()
    return runWithFfmpeg(file, spec, {
      onProgress: options?.onProgress,
      signal: options?.signal,
    })
  }

  const { checkMediabunnyCompatibility, runWithMediabunny } =
    await loadMediabunnyDriver()

  const compat = checkMediabunnyCompatibility(spec)
  if (!compat.supported) {
    if (engineMode === 'webcodecs') {
      throw new Error(compat.reason ?? 'Requested operation is not supported by WebCodecs')
    }
    const { runWithFfmpeg } = await loadFfmpegDriver()
    return runWithFfmpeg(file, spec, {
      onProgress: options?.onProgress,
      signal: options?.signal,
      fallbackReason: compat.reason,
    })
  }

  try {
    return await runWithMediabunny(file, spec, {
      onProgress: options?.onProgress,
      signal: options?.signal,
    })
  } catch (err) {
    if (isAbortError(err) || options?.signal?.aborted) {
      throw err
    }
    if (engineMode === 'webcodecs') {
      throw err
    }
    const reason = isMediabunnyUnsupportedError(err)
      ? err.message
      : err instanceof Error
        ? `WebCodecs fallback: ${err.message}`
        : 'Switched to FFmpeg compatibility mode'

    const { runWithFfmpeg } = await loadFfmpegDriver()
    return runWithFfmpeg(file, spec, {
      onProgress: options?.onProgress,
      signal: options?.signal,
      fallbackReason: reason,
    })
  }
}

/**
 * Probes deep container/track metadata via Mediabunny, gracefully falling back
 * to HTMLVideoElement metadata for containers that Mediabunny cannot parse.
 */
export async function probeVideoFile(
  file: File,
  loadedVideo?: LoadedVideo | null,
): Promise<VideoProbeInfo> {
  try {
    const { probeWithMediabunny } = await loadMediabunnyDriver()
    return await probeWithMediabunny(file)
  } catch {
    const ext = file.name.split('.').pop()?.toUpperCase() || 'UNKNOWN'
    const duration = loadedVideo?.duration ?? 0
    return {
      container: ext,
      mimeType: file.type || 'application/octet-stream',
      duration,
      size: file.size,
      overallBitrate: duration > 0 ? Math.round((file.size * 8) / duration) : null,
      videoTracks:
        loadedVideo && loadedVideo.width > 0
          ? [
              {
                id: 1,
                codec: null,
                codecDetail: null,
                width: loadedVideo.width,
                height: loadedVideo.height,
                codedWidth: loadedVideo.width,
                codedHeight: loadedVideo.height,
                rotation: 0,
                fps: null,
                isConstantFps: null,
                bitrate: null,
                hdr: false,
                colorSpace: null,
                canDecode: loadedVideo.browserPlayable,
              },
            ]
          : [],
      audioTracks: [],
      tags: {},
      probedBy: 'native',
    }
  }
}

/**
 * Helper that captures canvases at exact timestamps via an offscreen HTMLVideoElement.
 */
async function extractCanvasesWithVideoElement(
  videoUrl: string,
  timestamps: number[],
  options?: {
    maxWidth?: number
    onProgress?: (completed: number, total: number) => void
    signal?: AbortSignal
  },
): Promise<Array<{ canvas: HTMLCanvasElement; timestamp: number }>> {
  if (options?.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'

  try {
    await new Promise<void>((resolve, reject) => {
      if (options?.signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'))
        return
      }

      const onLoaded = () => {
        cleanup()
        resolve()
      }
      const onErr = () => {
        cleanup()
        reject(new Error('Browser <video> could not decode this file'))
      }
      const onAbort = () => {
        cleanup()
        reject(new DOMException('Aborted', 'AbortError'))
      }
      const timer = window.setTimeout(() => {
        cleanup()
        reject(new Error('Timed out waiting for browser <video> to decode this file'))
      }, 5000)

      const cleanup = () => {
        window.clearTimeout(timer)
        video.removeEventListener('loadeddata', onLoaded)
        video.removeEventListener('error', onErr)
        options?.signal?.removeEventListener('abort', onAbort)
      }

      video.addEventListener('loadeddata', onLoaded, { once: true })
      video.addEventListener('error', onErr, { once: true })
      options?.signal?.addEventListener('abort', onAbort, { once: true })
      video.src = videoUrl
    })

    const natW = video.videoWidth
    const natH = video.videoHeight
    if (!Number.isFinite(natW) || !Number.isFinite(natH) || natW <= 0 || natH <= 0) {
      throw new Error('Browser <video> decoded no video frames')
    }
    const scale =
      options?.maxWidth && natW > options.maxWidth ? options.maxWidth / natW : 1
    const targetW = Math.max(2, Math.round(natW * scale))
    const targetH = Math.max(2, Math.round(natH * scale))

    const results: Array<{ canvas: HTMLCanvasElement; timestamp: number }> = []
    for (let i = 0; i < timestamps.length; i++) {
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      const ts = timestamps[i]
      await seekVideoElement(video, ts)
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(video, 0, 0, targetW, targetH)
      }
      results.push({ canvas, timestamp: ts })
      options?.onProgress?.(i + 1, timestamps.length)
    }
    return results
  } finally {
    video.removeAttribute('src')
    video.load()
  }
}

/**
 * Extracts canvases at specific timestamps using:
 * 1) Mediabunny WebCodecs CanvasSink (fastest, single-pass)
 * 2) Native HTMLVideoElement seeking fallback
 */
export async function captureVideoCanvases(
  loaded: LoadedVideo,
  timestamps: number[],
  options?: {
    maxWidth?: number
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<{
  canvases: Array<{ canvas: HTMLCanvasElement; timestamp: number }>
  engine: 'webcodecs' | 'native'
}> {
  try {
    const { extractCanvasesWithMediabunny } = await loadMediabunnyDriver()
    const canvases = await extractCanvasesWithMediabunny(loaded.file, timestamps, {
      maxWidth: options?.maxWidth,
      signal: options?.signal,
      onProgress: (done, total) => {
        options?.onProgress?.({
          progress: Math.min(0.95, done / Math.max(1, total)),
          stage: 'processing',
          engine: 'webcodecs',
          detail: `${done} / ${total}`,
        })
      },
    })
    if (canvases.length > 0) {
      return { canvases, engine: 'webcodecs' }
    }
  } catch (err) {
    if (isAbortError(err) || options?.signal?.aborted) throw err
    // Fall through to native <video> seeking
  }

  const canvases = await extractCanvasesWithVideoElement(loaded.url, timestamps, {
    maxWidth: options?.maxWidth,
    signal: options?.signal,
    onProgress: (done, total) => {
      options?.onProgress?.({
        progress: Math.min(0.95, done / Math.max(1, total)),
        stage: 'processing',
        engine: 'native',
        detail: `${done} / ${total}`,
      })
    },
  })
  return { canvases, engine: 'native' }
}

/**
 * Extracts image frames (PNG / JPEG / WebP) from a video across a time range.
 * Supports WebCodecs, native <video>, and FFmpeg.wasm fallback.
 */
export async function extractVideoFrames(
  loaded: LoadedVideo,
  options: {
    timestamps: number[]
    startSec: number
    endSec: number
    fps: number
    maxWidth?: number
    format: FrameImageFormat
    quality: number
    engineMode?: VideoEngineMode
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<{ frames: ExtractedFrame[]; engine: 'webcodecs' | 'native' | 'ffmpeg' }> {
  const engineMode = options.engineMode ?? 'auto'
  const base = loaded.name.replace(/\.[^/.]+$/, '') || 'video'
  const ext = FRAME_FORMAT_META[options.format].ext

  const runFfmpegFrameExtraction = async () => {
    if (options.timestamps.length === 0) {
      return { frames: [] as ExtractedFrame[], engine: 'ffmpeg' as const }
    }
    const { extractFramesWithFfmpeg } = await loadFfmpegDriver()
    const isSingleTimestamp = options.timestamps.length === 1
    const rawSingleTs = isSingleTimestamp ? options.timestamps[0] : options.startSec
    const singleTs = Number.isFinite(rawSingleTs) ? Math.max(0, rawSingleTs) : 0
    const startSec = isSingleTimestamp ? singleTs : options.startSec
    const endSec = isSingleTimestamp ? singleTs + 0.5 : options.endSec
    const fps = isSingleTimestamp ? Math.max(2, options.fps) : options.fps
    const frames = await extractFramesWithFfmpeg(loaded.file, {
      startSec,
      endSec,
      fps,
      maxFrames: options.timestamps.length,
      maxWidth: options.maxWidth,
      format: options.format,
      onProgress: options.onProgress,
      signal: options.signal,
    })
    return { frames, engine: 'ffmpeg' as const }
  }

  if (engineMode === 'ffmpeg') {
    return runFfmpegFrameExtraction()
  }

  try {
    const { canvases, engine } = await captureVideoCanvases(
      loaded,
      options.timestamps,
      {
        maxWidth: options.maxWidth,
        onProgress: options.onProgress,
        signal: options.signal,
      },
    )

    const frames: ExtractedFrame[] = []
    for (let i = 0; i < canvases.length; i++) {
      if (options.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      const item = canvases[i]
      const blob = await canvasToBlob(item.canvas, options.format, options.quality)
      const url = URL.createObjectURL(blob)
      frames.push({
        index: i + 1,
        timestamp: item.timestamp,
        width: item.canvas.width,
        height: item.canvas.height,
        blob,
        url,
        filename: `${base}-frame-${String(i + 1).padStart(4, '0')}.${ext}`,
      })
    }

    options.onProgress?.({
      progress: 1,
      stage: 'finalizing',
      engine,
    })

    return { frames, engine }
  } catch (err) {
    if (isAbortError(err) || options.signal?.aborted || engineMode === 'webcodecs') {
      throw err
    }
    return runFfmpegFrameExtraction()
  }
}

/**
 * Converts a video segment into an animated GIF.
 * Uses WebCodecs/Canvas + `gifenc` for instant zero-WASM encoding,
 * with automatic fallback to FFmpeg palettegen/paletteuse when needed.
 */
export async function createGifFromVideo(
  loaded: LoadedVideo,
  options: {
    startSec: number
    endSec: number
    fps: number
    width: number
    maxColors: number
    loop: boolean
    engineMode?: VideoEngineMode
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<VideoJobResult> {
  const startedAt = performance.now()
  const engineMode = options.engineMode ?? 'auto'

  if (engineMode === 'ffmpeg') {
    const { createGifWithFfmpeg } = await loadFfmpegDriver()
    return createGifWithFfmpeg(loaded.file, options)
  }

  try {
    const duration = Math.max(0.1, options.endSec - options.startSec)
    const count = Math.min(240, Math.max(2, Math.floor(duration * options.fps)))
    const timestamps: number[] = []
    for (let i = 0; i < count; i++) {
      timestamps.push(options.startSec + i / options.fps)
    }

    const { canvases, engine } = await captureVideoCanvases(loaded, timestamps, {
      maxWidth: ensureEven(options.width),
      signal: options.signal,
      onProgress: (ev) => {
        options.onProgress?.({
          ...ev,
          progress: ev.progress * 0.72,
        })
      },
    })

    if (canvases.length === 0) {
      throw new Error('Could not decode any video frames')
    }

    const gifW = canvases[0].canvas.width
    const gifH = canvases[0].canvas.height
    const frames: ImageData[] = []

    for (let i = 0; i < canvases.length; i++) {
      if (options.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      const ctx = canvases[i].canvas.getContext('2d')
      if (ctx) {
        frames.push(ctx.getImageData(0, 0, gifW, gifH))
      }
    }

    options.onProgress?.({
      progress: 0.82,
      stage: 'finalizing',
      engine,
      detail: `Encoding ${frames.length} GIF frames…`,
    })

    const blob = await encodeImageDataToGif(frames, {
      width: gifW,
      height: gifH,
      fps: options.fps,
      maxColors: options.maxColors,
      repeat: options.loop ? 0 : -1,
    })

    const url = URL.createObjectURL(blob)
    options.onProgress?.({
      progress: 1,
      stage: 'finalizing',
      engine,
    })

    return {
      blob,
      url,
      filename: buildOutputFilename(loaded.name, '-animated', 'gif'),
      mimeType: 'image/gif',
      size: blob.size,
      engine,
      elapsedMs: Math.round(performance.now() - startedAt),
    }
  } catch (err) {
    if (isAbortError(err) || options.signal?.aborted || engineMode === 'webcodecs') {
      throw err
    }
    const { createGifWithFfmpeg } = await loadFfmpegDriver()
    return createGifWithFfmpeg(loaded.file, {
      ...options,
      fallbackReason:
        err instanceof Error ? err.message : 'Switched to FFmpeg GIF encoder',
    })
  }
}

function extractResultUrl(value: unknown): string | null {
  if (
    value &&
    typeof value === 'object' &&
    'url' in value &&
    typeof (value as { url?: unknown }).url === 'string'
  ) {
    return (value as { url: string }).url
  }
  return null
}

/**
 * Reusable React hook that manages video job execution, progress,
 * engine selection, cancellation, error state, and ObjectURL lifecycle.
 */
export function useVideoJob<T extends object = VideoJobResult>(
  initialEngineMode: VideoEngineMode = 'auto',
) {
  const [engineMode, setEngineMode] = useState<VideoEngineMode>(initialEngineMode)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<VideoProgressEvent | null>(null)
  const [result, setResult] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const resultUrlRef = useRef<string | null>(null)

  const clearResult = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setRunning(false)
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current)
      resultUrlRef.current = null
    }
    setResult(null)
    setError(null)
    setProgress(null)
  }, [])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setRunning(false)
  }, [])

  const execute = useCallback(
    async (
      runner: (ctx: {
        engineMode: VideoEngineMode
        signal: AbortSignal
        onProgress: (ev: VideoProgressEvent) => void
      }) => Promise<T>,
    ): Promise<T | null> => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setRunning(true)
      setError(null)
      setProgress({
        progress: 0.02,
        stage: 'preparing',
        engine: engineMode === 'ffmpeg' ? 'ffmpeg' : 'webcodecs',
      })

      try {
        const next = await runner({
          engineMode,
          signal: controller.signal,
          onProgress: (ev) => {
            if (!controller.signal.aborted) {
              setProgress(ev)
            }
          },
        })

        const nextUrl = extractResultUrl(next)
        if (controller.signal.aborted) {
          if (nextUrl) URL.revokeObjectURL(nextUrl)
          return null
        }

        if (resultUrlRef.current && resultUrlRef.current !== nextUrl) {
          URL.revokeObjectURL(resultUrlRef.current)
        }
        resultUrlRef.current = nextUrl
        setResult(next)
        return next
      } catch (err) {
        if (!controller.signal.aborted && !isAbortError(err)) {
          setError(err instanceof Error ? err.message : String(err))
        }
        return null
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          setRunning(false)
        }
      }
    },
    [engineMode],
  )

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current)
      }
    }
  }, [])

  return {
    engineMode,
    setEngineMode,
    running,
    progress,
    result,
    error,
    execute,
    cancel,
    clearResult,
  }
}
