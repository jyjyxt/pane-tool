import type {
  Conversion,
  ConversionAudioOptions,
  ConversionOptions,
  ConversionVideoOptions,
  OutputFormat,
  Rotation,
} from 'mediabunny'
import {
  AUDIO_FORMAT_META,
  VIDEO_FORMAT_META,
  type AudioOutputFormat,
  type VideoContainerFormat,
  type VideoJobResult,
  type VideoJobSpec,
  type VideoProbeInfo,
  type VideoProgressEvent,
  type VideoRotation,
} from './types'
import { buildOutputFilename, ensureEven, isWebCodecsAvailable } from './videoUtils'

export class MediabunnyUnsupportedError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'MediabunnyUnsupportedError'
    this.code = code
  }
}

/**
 * Algebraically collapses user (rotate, flipH, flipV) into Mediabunny's
 * (rotate, horizontalFlip) pair.
 * Because verticalFlip == rotate(180) ∘ horizontalFlip and rotate(180)
 * commutes with both flips, every combination maps cleanly to hardware WebCodecs.
 */
function resolveMediabunnyTransform(
  rotate: VideoRotation = 0,
  flipH = false,
  flipV = false,
): { rotate: Rotation; flip: boolean } {
  if (!flipV) {
    return { rotate, flip: flipH }
  }
  const combinedRotate = ((rotate + 180) % 360) as Rotation
  return {
    rotate: combinedRotate,
    flip: !flipH,
  }
}

function createVideoOutputFormat(
  mb: typeof import('mediabunny'),
  format: VideoContainerFormat,
): OutputFormat {
  switch (format) {
    case 'mp4':
      return new mb.Mp4OutputFormat({ fastStart: 'in-memory' })
    case 'mov':
      return new mb.MovOutputFormat({ fastStart: 'in-memory' })
    case 'webm':
      return new mb.WebMOutputFormat()
    case 'mkv':
      return new mb.MkvOutputFormat()
  }
}

function createAudioOutputFormat(
  mb: typeof import('mediabunny'),
  format: AudioOutputFormat,
): OutputFormat {
  switch (format) {
    case 'wav':
      return new mb.WavOutputFormat()
    case 'm4a':
      return new mb.Mp4OutputFormat({ fastStart: 'in-memory' })
    case 'ogg':
      return new mb.OggOutputFormat()
    case 'mp3':
      return new mb.Mp3OutputFormat()
  }
}

export function checkMediabunnyCompatibility(spec: VideoJobSpec): {
  supported: boolean
  reason?: string
} {
  if (!isWebCodecsAvailable()) {
    return {
      supported: false,
      reason: 'Browser does not expose WebCodecs API',
    }
  }
  if (spec.speed !== undefined && Math.abs(spec.speed - 1) > 0.001) {
    return {
      supported: false,
      reason: 'Time-stretched playback speed with synced audio requires FFmpeg',
    }
  }
  return { supported: true }
}

export async function probeWithMediabunny(file: File): Promise<VideoProbeInfo> {
  const mb = await import('mediabunny')
  const input = new mb.Input({
    formats: mb.ALL_FORMATS,
    source: new mb.BlobSource(file),
  })

  try {
    const canRead = await input.canRead()
    if (!canRead) {
      throw new MediabunnyUnsupportedError(
        'unreadable-container',
        'Container format is not natively readable by Mediabunny',
      )
    }

    const [format, mimeType, durationMeta, videoTracks, audioTracks, rawTags] =
      await Promise.all([
        input.getFormat(),
        input.getMimeType().catch(() => file.type || 'application/octet-stream'),
        input.getDurationFromMetadata().catch(() => null),
        input.getVideoTracks(),
        input.getAudioTracks(),
        input.getMetadataTags().catch(() => ({})),
      ])

    const duration =
      durationMeta && Number.isFinite(durationMeta) && durationMeta > 0
        ? durationMeta
        : await input.computeDuration().catch(() => 0)

    const probedVideoTracks = await Promise.all(
      videoTracks.map(async (track) => {
        const [
          codec,
          codecDetail,
          width,
          height,
          codedWidth,
          codedHeight,
          rotation,
          bitrate,
          hdr,
          colorSpace,
          canDecode,
          fpsMetrics,
        ] = await Promise.all([
          track.getCodec().catch(() => null),
          track.getCodecParameterString().catch(() => null),
          track.getDisplayWidth().catch(() => 0),
          track.getDisplayHeight().catch(() => 0),
          track.getCodedWidth().catch(() => 0),
          track.getCodedHeight().catch(() => 0),
          track.getRotation().catch(() => 0),
          track.getAverageBitrate().catch(() => null),
          track.hasHighDynamicRange().catch(() => false),
          track.getColorSpace().catch(() => null),
          track.canDecode().catch(() => false),
          track.computeFrameRateMetrics({ targetPacketCount: 128 }).catch(() => null),
        ])

        const colorSummary = colorSpace
          ? [colorSpace.primaries, colorSpace.transfer, colorSpace.matrix]
              .filter(Boolean)
              .join(' / ') || null
          : null

        return {
          id: track.id,
          codec,
          codecDetail,
          width,
          height,
          codedWidth,
          codedHeight,
          rotation,
          fps: fpsMetrics?.bestGuessFrameRate ?? null,
          isConstantFps: fpsMetrics?.frameRateIsConstant ?? null,
          bitrate,
          hdr,
          colorSpace: colorSummary,
          canDecode,
        }
      }),
    )

    const probedAudioTracks = await Promise.all(
      audioTracks.map(async (track) => {
        const [
          codec,
          codecDetail,
          channels,
          sampleRate,
          bitrate,
          language,
          canDecode,
        ] = await Promise.all([
          track.getCodec().catch(() => null),
          track.getCodecParameterString().catch(() => null),
          track.getNumberOfChannels().catch(() => 0),
          track.getSampleRate().catch(() => 0),
          track.getAverageBitrate().catch(() => null),
          track.getLanguageCode().catch(() => null),
          track.canDecode().catch(() => false),
        ])

        return {
          id: track.id,
          codec,
          codecDetail,
          channels,
          sampleRate,
          bitrate,
          language: language && language !== 'und' ? language : null,
          canDecode,
        }
      }),
    )

    const tags: Record<string, string> = {}
    for (const [k, v] of Object.entries(rawTags)) {
      if (typeof v === 'string' && v.trim()) {
        tags[k] = v.trim()
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        tags[k] = String(v)
      } else if (v instanceof Date) {
        tags[k] = v.toISOString()
      }
    }

    const overallBitrate = duration > 0 ? Math.round((file.size * 8) / duration) : null

    return {
      container: format.name,
      mimeType,
      duration,
      size: file.size,
      overallBitrate,
      videoTracks: probedVideoTracks,
      audioTracks: probedAudioTracks,
      tags,
      probedBy: 'webcodecs',
    }
  } finally {
    input.dispose()
  }
}

export async function runWithMediabunny(
  file: File,
  spec: VideoJobSpec,
  options?: {
    onProgress?: (event: VideoProgressEvent) => void
    signal?: AbortSignal
  },
): Promise<VideoJobResult> {
  const startedAt = performance.now()
  const compat = checkMediabunnyCompatibility(spec)
  if (!compat.supported) {
    throw new MediabunnyUnsupportedError(
      'precheck-unsupported',
      compat.reason ?? 'Unsupported by WebCodecs driver',
    )
  }

  options?.onProgress?.({
    progress: 0.02,
    stage: 'preparing',
    engine: 'webcodecs',
  })

  const mb = await import('mediabunny')

  if (spec.audioOnly && spec.audioFormat === 'mp3') {
    const canMp3 = await mb.canEncodeAudio('mp3').catch(() => false)
    if (!canMp3) {
      throw new MediabunnyUnsupportedError(
        'no-mp3-encoder',
        'Browser WebCodecs does not include a native MP3 encoder',
      )
    }
  }

  const input = new mb.Input({
    formats: mb.ALL_FORMATS,
    source: new mb.BlobSource(file),
  })

  let conversion: Conversion | null = null
  const onAbort = () => {
    void conversion?.cancel()
  }
  options?.signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const canRead = await input.canRead()
    if (!canRead) {
      throw new MediabunnyUnsupportedError(
        'unreadable-container',
        'Input container is not supported natively by Mediabunny',
      )
    }

    const isAudioOnly = Boolean(spec.audioOnly)
    const videoFormat: VideoContainerFormat = spec.format ?? 'mp4'
    const audioFormat: AudioOutputFormat = spec.audioFormat ?? 'wav'

    const outputFormat = isAudioOnly
      ? createAudioOutputFormat(mb, audioFormat)
      : createVideoOutputFormat(mb, videoFormat)

    const target = new mb.BufferTarget()
    const output = new mb.Output({ format: outputFormat, target })

    const hasTransform = Boolean(spec.rotate || spec.flipH || spec.flipV)
    const { rotate, flip } = resolveMediabunnyTransform(
      spec.rotate ?? 0,
      Boolean(spec.flipH),
      Boolean(spec.flipV),
    )

    const videoOptions: ConversionVideoOptions = isAudioOnly
      ? { discard: true }
      : {
          ...(spec.width ? { width: ensureEven(spec.width) } : {}),
          ...(spec.height ? { height: ensureEven(spec.height) } : {}),
          ...(spec.width && spec.height && spec.fit ? { fit: spec.fit } : {}),
          ...(spec.crop
            ? {
                crop: {
                  left: Math.max(0, Math.round(spec.crop.left)),
                  top: Math.max(0, Math.round(spec.crop.top)),
                  width: ensureEven(spec.crop.width),
                  height: ensureEven(spec.crop.height),
                },
              }
            : {}),
          ...(hasTransform
            ? {
                rotate,
                flip,
                // Bake transform into pixels so every player/platform renders identically
                allowTransformationMetadata: false,
                forceTranscode: true,
              }
            : {}),
          ...(spec.frameRate ? { frameRate: spec.frameRate } : {}),
          ...(spec.videoBitrate
            ? {
                quality: new mb.Quality({ bitrate: spec.videoBitrate }),
                forceTranscode: true,
              }
            : spec.quality
              ? {
                  quality: new mb.Quality(spec.quality),
                  forceTranscode: Boolean(spec.forceTranscode),
                }
              : {}),
          ...(spec.forceTranscode ? { forceTranscode: true } : {}),
        }

    const audioOptions: ConversionAudioOptions = spec.mute
      ? { discard: true }
      : {
          ...(spec.audioBitrate
            ? { quality: new mb.Quality({ bitrate: spec.audioBitrate }) }
            : spec.quality
              ? { quality: new mb.Quality(spec.quality) }
              : {}),
          ...(isAudioOnly && audioFormat === 'wav' ? { forceTranscode: true } : {}),
          ...(spec.forceTranscode ? { forceTranscode: true } : {}),
        }

    const trim =
      spec.trim && (spec.trim.start !== undefined || spec.trim.end !== undefined)
        ? {
            ...(spec.trim.start !== undefined && spec.trim.start > 0
              ? { start: spec.trim.start }
              : {}),
            ...(spec.trim.end !== undefined ? { end: spec.trim.end } : {}),
          }
        : undefined

    const conversionConfig: ConversionOptions = {
      input,
      output,
      tracks: 'primary',
      video: videoOptions,
      audio: audioOptions,
      ...(trim && (trim.start !== undefined || trim.end !== undefined) ? { trim } : {}),
      copy: spec.forceTranscode
        ? false
        : spec.fastCopy
          ? { mode: 'preferred', boundaryPolicy: 'expand' }
          : { mode: 'preferred' },
      showWarnings: false,
    }

    conversion = await mb.Conversion.init(conversionConfig)

    if (!conversion.isValid) {
      const reasons = conversion.discardedTracks
        .map((d) => `${d.track.type}:${d.reason}`)
        .join(', ')
      throw new MediabunnyUnsupportedError(
        'conversion-invalid',
        reasons || 'WebCodecs cannot encode or decode the requested tracks',
      )
    }

    // Also fallback if a required video or audio track was unexpectedly discarded due to missing codec support
    const fatalDiscard = conversion.discardedTracks.find(
      (d) =>
        d.reason === 'undecodable_source_codec' ||
        d.reason === 'no_encodable_target_codec' ||
        d.reason === 'unknown_source_codec',
    )
    if (fatalDiscard) {
      throw new MediabunnyUnsupportedError(
        fatalDiscard.reason,
        `Track ${fatalDiscard.track.type} could not be processed by WebCodecs (${fatalDiscard.reason})`,
      )
    }

    conversion.onProgress = (progress) => {
      options?.onProgress?.({
        progress: Math.min(0.98, Math.max(0.05, progress)),
        stage: 'processing',
        engine: 'webcodecs',
      })
    }

    await conversion.execute()

    options?.onProgress?.({
      progress: 0.99,
      stage: 'finalizing',
      engine: 'webcodecs',
    })

    if (!target.buffer) {
      throw new Error('Output buffer is empty after conversion')
    }

    const meta = isAudioOnly
      ? AUDIO_FORMAT_META[audioFormat]
      : VIDEO_FORMAT_META[videoFormat]
    const blob = new Blob([target.buffer], { type: meta.mime })
    const url = URL.createObjectURL(blob)
    const filename = buildOutputFilename(
      file.name,
      spec.filenameSuffix ?? (isAudioOnly ? '-audio' : '-converted'),
      meta.ext,
    )

    options?.onProgress?.({
      progress: 1,
      stage: 'finalizing',
      engine: 'webcodecs',
    })

    return {
      blob,
      url,
      filename,
      mimeType: meta.mime,
      size: blob.size,
      engine: 'webcodecs',
      elapsedMs: Math.round(performance.now() - startedAt),
    }
  } finally {
    options?.signal?.removeEventListener('abort', onAbort)
    input.dispose()
  }
}

/**
 * Fast monotonically-sorted frame extraction using Mediabunny's `CanvasSink`.
 * Decodes each video packet at most once.
 */
export async function extractCanvasesWithMediabunny(
  file: File,
  timestamps: number[],
  options?: {
    maxWidth?: number
    onProgress?: (completed: number, total: number) => void
    signal?: AbortSignal
  },
): Promise<Array<{ canvas: HTMLCanvasElement; timestamp: number }>> {
  if (!isWebCodecsAvailable()) {
    throw new MediabunnyUnsupportedError('no-webcodecs', 'WebCodecs unavailable')
  }

  const mb = await import('mediabunny')
  const input = new mb.Input({
    formats: mb.ALL_FORMATS,
    source: new mb.BlobSource(file),
  })

  try {
    const canRead = await input.canRead()
    if (!canRead) {
      throw new MediabunnyUnsupportedError('unreadable', 'Container unreadable by Mediabunny')
    }

    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack || !(await videoTrack.canDecode())) {
      throw new MediabunnyUnsupportedError('undecodable', 'Video track cannot be decoded by WebCodecs')
    }

    const displayWidth = await videoTrack.getDisplayWidth()
    const targetWidth =
      options?.maxWidth && displayWidth > options.maxWidth ? options.maxWidth : undefined

    const sink = new mb.CanvasSink(videoTrack, {
      ...(targetWidth ? { width: targetWidth } : {}),
      poolSize: 0,
    })

    const sorted = [...timestamps].sort((a, b) => a - b)
    const results: Array<{ canvas: HTMLCanvasElement; timestamp: number }> = []
    let index = 0

    for await (const wrapped of sink.canvasesAtTimestamps(sorted)) {
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (wrapped) {
        const outCanvas = document.createElement('canvas')
        outCanvas.width = wrapped.canvas.width
        outCanvas.height = wrapped.canvas.height
        const ctx = outCanvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(wrapped.canvas, 0, 0)
        }
        results.push({ canvas: outCanvas, timestamp: sorted[index] ?? wrapped.timestamp })
      }
      index += 1
      options?.onProgress?.(index, sorted.length)
    }

    return results
  } finally {
    input.dispose()
  }
}
