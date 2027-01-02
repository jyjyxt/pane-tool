/**
 * Dedicated Web Worker for lightweight per-format WASM image codecs (@jsquash/* + UPNG).
 *
 * Each codec's single-threaded WASM module is lazily loaded on first demand and cached
 * inside the worker, keeping heavy encoders off the main thread and out of the UI chunk.
 */

import type { AVIFModule as AvifDecModule } from '@jsquash/avif/codec/dec/avif_dec.js'
import type { AVIFModule as AvifEncModule } from '@jsquash/avif/codec/enc/avif_enc.js'
import type { MozJPEGModule } from '@jsquash/jpeg/codec/enc/mozjpeg_enc.js'
import type { JXLModule as JxlDecModule } from '@jsquash/jxl/codec/dec/jxl_dec.js'
import type { JXLModule as JxlEncModule } from '@jsquash/jxl/codec/enc/jxl_enc.js'
import type { QOIModule as QoiDecModule } from '@jsquash/qoi/codec/dec/qoi_dec.js'
import type { QOIModule as QoiEncModule } from '@jsquash/qoi/codec/enc/qoi_enc.js'
import type { WebPModule as WebpDecModule } from '@jsquash/webp/codec/dec/webp_dec.js'
import type { WebPModule as WebpEncModule } from '@jsquash/webp/codec/enc/webp_enc.js'

export type CodecWorkerEncodeFormat =
  | 'image/jpeg'
  | 'image/webp'
  | 'image/avif'
  | 'image/jxl'
  | 'image/qoi'
  | 'image/png'

export type CodecWorkerDecodeFormat =
  | 'image/avif'
  | 'image/jxl'
  | 'image/qoi'
  | 'image/webp'

interface CodecWorkerEncodeRequest {
  type: 'encode'
  id: number
  format: CodecWorkerEncodeFormat
  rgba: ArrayBuffer
  width: number
  height: number
  quality: number
  fast?: boolean
  /** PNG palette color count: 0 = lossless OxiPNG; 2..256 = lossy UPNG palette + optional OxiPNG. */
  pngColors?: number
  /** Skip OxiPNG pass after UPNG quantization (used for fast target-KB binary search probes). */
  skipOxipng?: boolean
  /** OxiPNG optimization level (1..4, default 2). */
  oxipngLevel?: number
}

interface CodecWorkerDecodeRequest {
  type: 'decode'
  id: number
  format: CodecWorkerDecodeFormat
  bytes: ArrayBuffer
}

export type CodecWorkerRequest =
  | CodecWorkerEncodeRequest
  | CodecWorkerDecodeRequest

export type CodecWorkerResponse =
  | {
      type: 'encode-result'
      id: number
      bytes: ArrayBuffer
    }
  | {
      type: 'decode-result'
      id: number
      rgba: ArrayBuffer
      width: number
      height: number
    }
  | {
      type: 'error'
      id: number
      error: string
    }

interface EmscriptenFactory<T> {
  default: (opts: { noInitialRun: boolean; locateFile: () => string }) => Promise<T>
}

interface WasmUrlModule {
  default: string
}

interface OxipngApi {
  optimise: (
    data: Uint8Array,
    level: number,
    interlace: boolean,
    optimizeAlpha: boolean,
  ) => Uint8Array
  optimise_raw: (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    level: number,
    interlace: boolean,
    optimizeAlpha: boolean,
  ) => Uint8Array
}

interface UpngModule {
  encode: (
    imgs: ArrayBuffer[],
    w: number,
    h: number,
    cnum: number,
  ) => ArrayBuffer
}

const moduleCache = new Map<string, Promise<unknown>>()

function getCached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const existing = moduleCache.get(key)
  if (existing) return existing as Promise<T>
  const promise = loader().catch((err) => {
    moduleCache.delete(key)
    throw err
  })
  moduleCache.set(key, promise)
  return promise
}

function loadEmscriptenCodec<T>(
  key: string,
  loadJs: () => Promise<EmscriptenFactory<T>>,
  loadWasm: () => Promise<WasmUrlModule>,
): Promise<T> {
  return getCached(key, async () => {
    const [mod, wasmUrl] = await Promise.all([loadJs(), loadWasm()])
    return mod.default({
      noInitialRun: true,
      locateFile: () => wasmUrl.default,
    })
  })
}

function loadEncoderWithMeta<T, O>(
  key: string,
  loadJs: () => Promise<EmscriptenFactory<T>>,
  loadWasm: () => Promise<WasmUrlModule>,
  loadMeta: () => Promise<{ defaultOptions: O }>,
): Promise<{ enc: T; defaultOptions: O }> {
  return getCached(key, async () => {
    const [mod, wasmUrl, meta] = await Promise.all([
      loadJs(),
      loadWasm(),
      loadMeta(),
    ])
    const enc = await mod.default({
      noInitialRun: true,
      locateFile: () => wasmUrl.default,
    })
    return { enc, defaultOptions: meta.defaultOptions }
  })
}

const loadMozjpegEnc = () =>
  loadEncoderWithMeta<
    MozJPEGModule,
    typeof import('@jsquash/jpeg/meta.js').defaultOptions
  >(
    'mozjpeg-enc',
    () => import('@jsquash/jpeg/codec/enc/mozjpeg_enc.js'),
    () => import('@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?url'),
    () => import('@jsquash/jpeg/meta.js'),
  )

const loadWebpEnc = () =>
  loadEncoderWithMeta<
    WebpEncModule,
    typeof import('@jsquash/webp/meta.js').defaultOptions
  >(
    'webp-enc',
    () => import('@jsquash/webp/codec/enc/webp_enc.js'),
    () => import('@jsquash/webp/codec/enc/webp_enc.wasm?url'),
    () => import('@jsquash/webp/meta.js'),
  )

const loadWebpDec = () =>
  loadEmscriptenCodec<WebpDecModule>(
    'webp-dec',
    () => import('@jsquash/webp/codec/dec/webp_dec.js'),
    () => import('@jsquash/webp/codec/dec/webp_dec.wasm?url'),
  )

const loadAvifEnc = () =>
  loadEncoderWithMeta<
    AvifEncModule,
    typeof import('@jsquash/avif/meta.js').defaultOptions
  >(
    'avif-enc',
    () => import('@jsquash/avif/codec/enc/avif_enc.js'),
    () => import('@jsquash/avif/codec/enc/avif_enc.wasm?url'),
    () => import('@jsquash/avif/meta.js'),
  )

const loadAvifDec = () =>
  loadEmscriptenCodec<AvifDecModule>(
    'avif-dec',
    () => import('@jsquash/avif/codec/dec/avif_dec.js'),
    () => import('@jsquash/avif/codec/dec/avif_dec.wasm?url'),
  )

const loadJxlEnc = () =>
  loadEncoderWithMeta<
    JxlEncModule,
    typeof import('@jsquash/jxl/meta.js').defaultOptions
  >(
    'jxl-enc',
    () => import('@jsquash/jxl/codec/enc/jxl_enc.js'),
    () => import('@jsquash/jxl/codec/enc/jxl_enc.wasm?url'),
    () => import('@jsquash/jxl/meta.js'),
  )

const loadJxlDec = () =>
  loadEmscriptenCodec<JxlDecModule>(
    'jxl-dec',
    () => import('@jsquash/jxl/codec/dec/jxl_dec.js'),
    () => import('@jsquash/jxl/codec/dec/jxl_dec.wasm?url'),
  )

const loadQoiEnc = () =>
  loadEmscriptenCodec<QoiEncModule>(
    'qoi-enc',
    () => import('@jsquash/qoi/codec/enc/qoi_enc.js'),
    () => import('@jsquash/qoi/codec/enc/qoi_enc.wasm?url'),
  )

const loadQoiDec = () =>
  loadEmscriptenCodec<QoiDecModule>(
    'qoi-dec',
    () => import('@jsquash/qoi/codec/dec/qoi_dec.js'),
    () => import('@jsquash/qoi/codec/dec/qoi_dec.wasm?url'),
  )

function loadOxipng(): Promise<OxipngApi> {
  return getCached('oxipng', async () => {
    const [mod, wasmUrl] = await Promise.all([
      import('@jsquash/oxipng/codec/pkg/squoosh_oxipng.js'),
      import('@jsquash/oxipng/codec/pkg/squoosh_oxipng_bg.wasm?url'),
    ])
    await mod.default({ module_or_path: wasmUrl.default })
    return {
      optimise: mod.optimise,
      optimise_raw: mod.optimise_raw,
    }
  })
}

function loadUpng(): Promise<UpngModule> {
  return getCached('upng', async () => {
    // upng-js checks `typeof require === 'function'` before invoking its bundled
    // `require('pako')` call, otherwise falling back to `window.pako` (missing in Workers).
    const g = globalThis as Record<string, unknown>
    const hadRequire = 'require' in g
    const prevRequire = g.require
    if (typeof g.require !== 'function') {
      g.require = () => undefined
    }
    try {
      const mod = (await import('upng-js')) as unknown as {
        default?: UpngModule
        encode?: UpngModule['encode']
      }
      const api = mod.default ?? (mod as unknown as UpngModule)
      if (!api || typeof api.encode !== 'function') {
        throw new Error('UPNG encoder unavailable')
      }
      return api
    } finally {
      if (hadRequire) {
        g.require = prevRequire
      } else {
        delete g.require
      }
    }
  })
}

/**
 * Copies a WASM-backed typed array view into an owned standalone ArrayBuffer
 * so transferring it via postMessage never detaches WASM linear memory.
 */
function copyToStandaloneBuffer(
  view: Uint8Array | Uint8ClampedArray,
): ArrayBuffer {
  return view.slice().buffer
}

async function handleEncode(req: CodecWorkerEncodeRequest): Promise<ArrayBuffer> {
  const q = Math.max(1, Math.min(100, Math.round(req.quality)))
  const rgba = new Uint8Array(req.rgba)

  switch (req.format) {
    case 'image/jpeg': {
      const { enc, defaultOptions } = await loadMozjpegEnc()
      const result = enc.encode(rgba, req.width, req.height, {
        ...defaultOptions,
        quality: q,
        progressive: true,
        optimize_coding: true,
        auto_subsample: true,
      })
      if (!result) throw new Error('MozJPEG encoding failed')
      return copyToStandaloneBuffer(result)
    }

    case 'image/webp': {
      const { enc, defaultOptions } = await loadWebpEnc()
      const result = enc.encode(rgba, req.width, req.height, {
        ...defaultOptions,
        quality: q,
        lossless: 0,
        method: req.fast ? 2 : 4,
        use_sharp_yuv: req.fast ? 0 : 1,
      })
      if (!result) throw new Error('WebP encoding failed')
      return copyToStandaloneBuffer(result)
    }

    case 'image/avif': {
      const { enc, defaultOptions } = await loadAvifEnc()
      const result = enc.encode(rgba, req.width, req.height, {
        ...defaultOptions,
        quality: q,
        qualityAlpha: -1,
        subsample: 1,
        speed: req.fast ? 8 : 6,
        bitDepth: 8,
      })
      if (!result) throw new Error('AVIF encoding failed')
      return copyToStandaloneBuffer(result)
    }

    case 'image/jxl': {
      const { enc, defaultOptions } = await loadJxlEnc()
      const result = enc.encode(rgba, req.width, req.height, {
        ...defaultOptions,
        quality: q,
        effort: req.fast ? 4 : 7,
        lossless: false,
        lossyModular: false,
        lossyPalette: false,
      })
      if (!result) throw new Error('JXL encoding failed')
      return copyToStandaloneBuffer(result)
    }

    case 'image/qoi': {
      const enc = await loadQoiEnc()
      const result = enc.encode(rgba, req.width, req.height)
      if (!result) throw new Error('QOI encoding failed')
      return copyToStandaloneBuffer(result)
    }

    case 'image/png': {
      const level = Math.max(1, Math.min(4, Math.round(req.oxipngLevel ?? 2)))
      const cnum = Math.max(0, Math.min(256, Math.round(req.pngColors ?? 0)))

      if (cnum > 0) {
        const upng = await loadUpng()
        const quantizedBuffer = upng.encode([req.rgba], req.width, req.height, cnum)
        if (req.skipOxipng) {
          return quantizedBuffer
        }
        try {
          const oxipng = await loadOxipng()
          const optimized = oxipng.optimise(
            new Uint8Array(quantizedBuffer),
            level,
            false,
            true,
          )
          if (optimized.byteLength < quantizedBuffer.byteLength) {
            return copyToStandaloneBuffer(optimized)
          }
        } catch {
          // Keep UPNG output if OxiPNG fails to initialize
        }
        return quantizedBuffer
      }

      const oxipng = await loadOxipng()
      const clamped = new Uint8ClampedArray(req.rgba)
      const optimized = oxipng.optimise_raw(
        clamped,
        req.width,
        req.height,
        level,
        false,
        true,
      )
      return copyToStandaloneBuffer(optimized)
    }
  }
}

async function handleDecode(
  req: CodecWorkerDecodeRequest,
): Promise<{ rgba: ArrayBuffer; width: number; height: number }> {
  const bytes = new Uint8Array(req.bytes)
  let imageData: ImageData | null = null

  switch (req.format) {
    case 'image/avif': {
      const dec = await loadAvifDec()
      imageData = dec.decode(bytes, 8)
      break
    }
    case 'image/jxl': {
      const dec = await loadJxlDec()
      imageData = dec.decode(bytes)
      break
    }
    case 'image/qoi': {
      const dec = await loadQoiDec()
      imageData = dec.decode(bytes)
      break
    }
    case 'image/webp': {
      const dec = await loadWebpDec()
      imageData = dec.decode(bytes)
      break
    }
  }

  if (!imageData || !imageData.width || !imageData.height) {
    throw new Error(`Failed to decode ${req.format}`)
  }

  return {
    rgba: copyToStandaloneBuffer(imageData.data),
    width: imageData.width,
    height: imageData.height,
  }
}

const workerScope = self as unknown as {
  onmessage: ((e: MessageEvent<CodecWorkerRequest>) => void) | null
  postMessage: (message: CodecWorkerResponse, transfer?: Transferable[]) => void
}

workerScope.onmessage = async (e: MessageEvent<CodecWorkerRequest>) => {
  const req = e.data
  try {
    if (req.type === 'encode') {
      const bytes = await handleEncode(req)
      workerScope.postMessage({ type: 'encode-result', id: req.id, bytes }, [
        bytes,
      ])
    } else {
      const decoded = await handleDecode(req)
      workerScope.postMessage(
        {
          type: 'decode-result',
          id: req.id,
          rgba: decoded.rgba,
          width: decoded.width,
          height: decoded.height,
        },
        [decoded.rgba],
      )
    }
  } catch (err) {
    workerScope.postMessage({
      type: 'error',
      id: req.id,
      error: err instanceof Error ? err.message : 'WASM codec error',
    })
  }
}
