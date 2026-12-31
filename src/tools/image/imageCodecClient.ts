/**
 * Lightweight main-thread client for the shared WASM image codec Web Worker
 * (`imageCodec.worker.ts`). Zero WASM dependencies are imported on the main thread.
 */

import type {
  CodecWorkerDecodeFormat,
  CodecWorkerEncodeFormat,
  CodecWorkerRequest,
  CodecWorkerResponse,
} from './imageCodec.worker'

export type { CodecWorkerDecodeFormat, CodecWorkerEncodeFormat }

export interface CodecEncodeOptions {
  quality: number
  /** Matte fill color applied before encoding opaque formats like JPEG. */
  matteColor?: string
  lossless?: boolean
  fast?: boolean
  /** PNG palette size: 0 = lossless OxiPNG, 2..256 = lossy palette quantization. */
  pngColors?: number
  skipOxipng?: boolean
  oxipngLevel?: number
}

interface PendingJob {
  resolve: (value: CodecWorkerResponse) => void
  reject: (err: Error) => void
}

let sharedWorker: Worker | null = null
let nextJobId = 1
const pendingJobs = new Map<number, PendingJob>()

function resetWorkerWithError(err: Error) {
  if (sharedWorker) {
    try {
      sharedWorker.terminate()
    } catch {
      // ignore terminate error
    }
    sharedWorker = null
  }
  for (const [, job] of pendingJobs) {
    job.reject(err)
  }
  pendingJobs.clear()
}

function getOrCreateWorker(): Worker {
  if (typeof Worker === 'undefined') {
    throw new Error('Web Workers are unavailable in this environment')
  }
  if (sharedWorker) return sharedWorker

  const worker = new Worker(
    new URL('./imageCodec.worker.ts', import.meta.url),
    { type: 'module' },
  )

  worker.onmessage = (e: MessageEvent<CodecWorkerResponse>) => {
    const msg = e.data
    const job = pendingJobs.get(msg.id)
    if (!job) return
    pendingJobs.delete(msg.id)
    if (msg.type === 'error') {
      job.reject(new Error(msg.error))
    } else {
      job.resolve(msg)
    }
  }

  worker.onerror = (ev) => {
    resetWorkerWithError(
      new Error(ev.message || 'Image codec worker crashed unexpectedly'),
    )
  }

  worker.onmessageerror = () => {
    resetWorkerWithError(new Error('Image codec worker message error'))
  }

  sharedWorker = worker
  return worker
}

function sendWorkerRequest(
  req: CodecWorkerRequest,
  transfer: Transferable[],
): Promise<CodecWorkerResponse> {
  const worker = getOrCreateWorker()
  return new Promise<CodecWorkerResponse>((resolve, reject) => {
    pendingJobs.set(req.id, { resolve, reject })
    try {
      worker.postMessage(req, transfer)
    } catch (err) {
      pendingJobs.delete(req.id)
      const error =
        err instanceof Error ? err : new Error('Failed to post codec worker job')
      resetWorkerWithError(error)
      reject(error)
    }
  })
}

/**
 * Maps a 5..100 UI quality slider to a PNG palette color count:
 * - 100 -> 0 (pixel-exact lossless OxiPNG)
 * - 5..99 -> 16..256 optimal palette colors (TinyPNG-style quantization + OxiPNG)
 */
export function pngQualityToColorCount(qualityPercent: number): number {
  const q = Math.max(5, Math.min(100, Math.round(qualityPercent)))
  if (q >= 100) return 0
  return Math.max(16, Math.min(256, Math.round(16 + ((q - 5) / 94) * 240)))
}

/**
 * Extracts RGBA pixel bytes from a canvas, compositing over `matteColor` when
 * encoding opaque formats (JPEG) so transparent areas never turn black.
 */
function extractCanvasRgbaBuffer(
  canvas: HTMLCanvasElement,
  format: CodecWorkerEncodeFormat,
  matteColor?: string,
): { buffer: ArrayBuffer; width: number; height: number } {
  const width = canvas.width
  const height = canvas.height
  let sourceCanvas = canvas

  if (format === 'image/jpeg' && matteColor) {
    const temp = document.createElement('canvas')
    temp.width = width
    temp.height = height
    const tempCtx = temp.getContext('2d')
    if (!tempCtx) throw new Error('Canvas 2D context unavailable')
    tempCtx.fillStyle = matteColor
    tempCtx.fillRect(0, 0, width, height)
    tempCtx.drawImage(canvas, 0, 0)
    sourceCanvas = temp
  }

  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  const imageData = ctx.getImageData(0, 0, width, height)
  // Slice to ensure we own an exact transferable ArrayBuffer
  const owned = new Uint8Array(imageData.data.byteLength)
  owned.set(imageData.data)
  return { buffer: owned.buffer, width, height }
}

/**
 * Encodes an HTMLCanvasElement via the off-main-thread WASM codec worker.
 */
export async function encodeCanvasWithCodecWorker(
  canvas: HTMLCanvasElement,
  format: CodecWorkerEncodeFormat,
  options: CodecEncodeOptions,
): Promise<Blob> {
  const { buffer, width, height } = extractCanvasRgbaBuffer(
    canvas,
    format,
    options.matteColor,
  )
  const id = nextJobId++
  const res = await sendWorkerRequest(
    {
      type: 'encode',
      id,
      format,
      rgba: buffer,
      width,
      height,
      quality: options.quality,
      lossless: options.lossless,
      fast: options.fast,
      pngColors: options.pngColors,
      skipOxipng: options.skipOxipng,
      oxipngLevel: options.oxipngLevel,
    },
    [buffer],
  )

  if (res.type !== 'encode-result') {
    throw new Error('Unexpected codec worker response')
  }
  return new Blob([res.bytes], { type: format })
}

/**
 * Decodes AVIF / JXL / QOI / WebP bytes into a browser-renderable PNG Blob
 * via the lightweight WASM codec worker (avoiding the 15 MB Magick WASM download).
 */
export async function decodeBytesToPngBlobWithCodecWorker(
  bytes: Uint8Array,
  format: CodecWorkerDecodeFormat,
): Promise<{ pngBlob: Blob; width: number; height: number }> {
  const owned = new Uint8Array(bytes.byteLength)
  owned.set(bytes)
  const id = nextJobId++
  const res = await sendWorkerRequest(
    {
      type: 'decode',
      id,
      format,
      bytes: owned.buffer,
    },
    [owned.buffer],
  )

  if (res.type !== 'decode-result') {
    throw new Error('Unexpected codec worker decode response')
  }

  const canvas = document.createElement('canvas')
  canvas.width = res.width
  canvas.height = res.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const clamped = new Uint8ClampedArray(res.rgba)
  ctx.putImageData(new ImageData(clamped, res.width, res.height), 0, 0)

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to create preview PNG'))),
      'image/png',
    )
  })
  return { pngBlob, width: res.width, height: res.height }
}
