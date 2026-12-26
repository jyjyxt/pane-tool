import type {
  IMagickImage,
  MagickFormat as MagickFormatType,
} from '@imagemagick/magick-wasm'

export type MagickEnginePhase = 'idle' | 'loading' | 'ready' | 'error'

export interface MagickEngineStatus {
  phase: MagickEnginePhase
  progressPct: number
  error: string | null
}

type MagickModule = typeof import('@imagemagick/magick-wasm')

const CDN_FALLBACK_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.47/dist/x86/magick.wasm'

let magickMod: MagickModule | null = null
let initPromise: Promise<MagickModule> | null = null
let jobQueue: Promise<unknown> = Promise.resolve()

let currentStatus: MagickEngineStatus = {
  phase: 'idle',
  progressPct: 0,
  error: null,
}

const listeners = new Set<(status: MagickEngineStatus) => void>()

function emitStatus(next: MagickEngineStatus) {
  currentStatus = next
  for (const fn of listeners) {
    try {
      fn(next)
    } catch {
      // ignore listener errors
    }
  }
}

export function getMagickStatus(): MagickEngineStatus {
  return currentStatus
}

export function subscribeMagickStatus(
  listener: (status: MagickEngineStatus) => void,
): () => void {
  listeners.add(listener)
  listener(currentStatus)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Serializes Magick-WASM operations so concurrent UI requests (batch queue +
 * 4-format PK showdown) never contend on the single WASM linear heap.
 */
function enqueueMagickJob<T>(task: () => Promise<T>): Promise<T> {
  const next = jobQueue.then(task, task)
  jobQueue = next.catch(() => {})
  return next
}

async function fetchWasmWithProgress(url: string): Promise<Uint8Array> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching magick.wasm`)
  }
  const contentLengthHeader = res.headers.get('content-length')
  const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0

  if (!res.body || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    const ab = await res.arrayBuffer()
    emitStatus({ phase: 'loading', progressPct: 92, error: null })
    return new Uint8Array(ab)
  }

  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      chunks.push(value)
      received += value.byteLength
      const pct = Math.min(94, Math.max(4, Math.round((received / totalBytes) * 94)))
      emitStatus({ phase: 'loading', progressPct: pct, error: null })
    }
  }

  const merged = new Uint8Array(received)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

/**
 * Lazily downloads and initializes @imagemagick/magick-wasm on first demand.
 * Zero bytes are fetched until the user actually drops or selects a WASM format.
 */
export async function ensureMagickLoaded(): Promise<MagickModule> {
  if (magickMod) return magickMod
  if (initPromise) return initPromise

  initPromise = (async () => {
    emitStatus({ phase: 'loading', progressPct: 4, error: null })
    try {
      const [mod, wasmUrlMod] = await Promise.all([
        import('@imagemagick/magick-wasm'),
        import('@imagemagick/magick-wasm/magick.wasm?url'),
      ])
      const localWasmUrl = wasmUrlMod.default

      let wasmBytes: Uint8Array
      try {
        wasmBytes = await fetchWasmWithProgress(localWasmUrl)
      } catch {
        wasmBytes = await fetchWasmWithProgress(CDN_FALLBACK_WASM_URL)
      }

      emitStatus({ phase: 'loading', progressPct: 97, error: null })
      await mod.initializeImageMagick(wasmBytes)
      magickMod = mod
      emitStatus({ phase: 'ready', progressPct: 100, error: null })
      return mod
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to initialize Magick WASM'
      initPromise = null
      emitStatus({ phase: 'error', progressPct: 0, error: msg })
      throw err
    }
  })()

  return initPromise
}

export type MagickFormatName =
  | 'Avif'
  | 'Jxl'
  | 'WebP'
  | 'Png'
  | 'Jpeg'
  | 'Tiff'
  | 'Psd'
  | 'Tga'
  | 'Dds'
  | 'Pcx'
  | 'Ppm'
  | 'Bmp'
  | 'Gif'
  | 'Ico'
  | 'Cur'
  | 'Hdr'
  | 'Exr'
  | 'Jp2'
  | 'Qoi'
  | 'Heic'
  | 'Pdf'

function guessMagickHintFromFilename(
  filename: string,
  mod: MagickModule,
): MagickFormatType | null {
  const m = filename.trim().toLowerCase().match(/\.([a-z0-9]{2,5})$/)
  if (!m) return null
  const ext = m[1]
  const map: Record<string, MagickFormatType | undefined> = Object.assign(
    Object.create(null),
    {
      avif: mod.MagickFormat.Avif,
      jxl: mod.MagickFormat.Jxl,
      webp: mod.MagickFormat.WebP,
      png: mod.MagickFormat.Png,
      jpg: mod.MagickFormat.Jpeg,
      jpeg: mod.MagickFormat.Jpeg,
      tif: mod.MagickFormat.Tiff,
      tiff: mod.MagickFormat.Tiff,
      psd: mod.MagickFormat.Psd,
      psb: mod.MagickFormat.Psb,
      tga: mod.MagickFormat.Tga,
      dds: mod.MagickFormat.Dds,
      pcx: mod.MagickFormat.Pcx,
      ppm: mod.MagickFormat.Ppm,
      pgm: mod.MagickFormat.Pgm,
      pbm: mod.MagickFormat.Pbm,
      bmp: mod.MagickFormat.Bmp,
      gif: mod.MagickFormat.Gif,
      ico: mod.MagickFormat.Ico,
      cur: mod.MagickFormat.Cur,
      hdr: mod.MagickFormat.Hdr,
      exr: mod.MagickFormat.Exr,
      jp2: mod.MagickFormat.Jp2,
      j2k: mod.MagickFormat.J2k,
      qoi: mod.MagickFormat.Qoi,
      heic: mod.MagickFormat.Heic,
      heif: mod.MagickFormat.Heif,
    },
  )
  return Object.prototype.hasOwnProperty.call(map, ext) ? map[ext] ?? null : null
}

function readMagickFormat(
  mod: MagickModule,
  bytes: Uint8Array,
  hint: MagickFormatType | null,
  callback: (image: IMagickImage) => void,
): void {
  if (hint) {
    try {
      mod.ImageMagick.read(bytes, hint, callback)
      return
    } catch {
      // Fall back to auto-sniffing if extension lied (e.g. fake .jpg!)
    }
  }
  mod.ImageMagick.read(bytes, callback)
}

/**
 * Decodes any Magick-supported image buffer (PSD, TIFF, JXL, AVIF, TGA, DDS,
 * QOI, JP2, PCX, PPM, HDR, EXR, CUR, etc.) into a crisp lossless PNG Blob
 * suitable for browser display and canvas processing.
 */
export async function decodeBytesWithMagick(
  bytes: Uint8Array,
  filename: string,
  explicitHint?: MagickFormatName,
): Promise<{
  pngBlob: Blob
  width: number
  height: number
  detectedMagickFormat: string
}> {
  return enqueueMagickJob(async () => {
    const mod = await ensureMagickLoaded()
    const hint = explicitHint
      ? mod.MagickFormat[explicitHint]
      : guessMagickHintFromFilename(filename, mod)

    let pngBytes: Uint8Array | null = null
    let width = 0
    let height = 0
    let detectedMagickFormat = ''

    readMagickFormat(mod, bytes, hint, (img) => {
      img.autoOrient()
      width = img.width
      height = img.height
      detectedMagickFormat = String(img.format || '')
      img.write(mod.MagickFormat.Png, (out) => {
        // Copy out of WASM linear memory before callback exits!
        pngBytes = new Uint8Array(out)
      })
    })

    if (!pngBytes || width <= 0 || height <= 0) {
      throw new Error(`Magick WASM failed to decode ${filename}`)
    }

    return {
      pngBlob: new Blob([pngBytes], { type: 'image/png' }),
      width,
      height,
      detectedMagickFormat,
    }
  })
}

/**
 * Encodes an HTMLCanvasElement into any Magick-WASM output format
 * (AVIF, JXL, WebP, TIFF, PSD, QOI, JP2, TGA, DDS, PCX, PPM, CUR, HDR, EXR).
 * Optionally decodes the encoded output back to PNG so lossy codecs like
 * AVIF/JXL/JP2 show authentic compression detail in the Split Compare & Sync Loupe!
 */
export async function encodeCanvasWithMagick(
  canvas: HTMLCanvasElement,
  formatName: MagickFormatName,
  outputMime: string,
  options: {
    quality: number
    preserveAlpha: boolean
    matteColor: string
    generatePreviewPng?: boolean
  },
): Promise<{ blob: Blob; previewBlob: Blob | null }> {
  const sourcePngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas PNG snapshot failed'))),
      'image/png',
    )
  })
  const sourceBytes = new Uint8Array(await sourcePngBlob.arrayBuffer())

  return enqueueMagickJob(async () => {
    const mod = await ensureMagickLoaded()
    const targetFmt = mod.MagickFormat[formatName]

    let encodedBytes: Uint8Array | null = null
    mod.ImageMagick.read(sourceBytes, mod.MagickFormat.Png, (img) => {
      img.strip()
      img.quality = Math.max(1, Math.min(100, Math.round(options.quality)))

      if (!options.preserveAlpha) {
        img.backgroundColor = new mod.MagickColor(options.matteColor)
        img.alpha(mod.AlphaAction.Remove)
      }

      // Windows .cur requires <= 256px dimensions
      if (formatName === 'Cur' && (img.width > 256 || img.height > 256)) {
        const ratio = Math.min(256 / img.width, 256 / img.height)
        const nw = Math.max(1, Math.round(img.width * ratio))
        const nh = Math.max(1, Math.round(img.height * ratio))
        img.resize(nw, nh)
      }

      img.write(targetFmt, (out) => {
        encodedBytes = new Uint8Array(out)
      })
    })

    if (!encodedBytes) {
      throw new Error(`Magick WASM failed to encode ${formatName}`)
    }

    const blob = new Blob([encodedBytes], { type: outputMime })

    let previewBlob: Blob | null = null
    if (options.generatePreviewPng) {
      if (formatName === 'Pdf') {
        previewBlob = sourcePngBlob
      } else {
        try {
          let decodedPreview: Uint8Array | null = null
          mod.ImageMagick.read(encodedBytes, targetFmt, (back) => {
            back.write(mod.MagickFormat.Png, (pngOut) => {
              decodedPreview = new Uint8Array(pngOut)
            })
          })
          if (decodedPreview) {
            previewBlob = new Blob([decodedPreview], { type: 'image/png' })
          }
        } catch {
          // Fallback to lossless canvas snapshot if round-trip preview decode fails
          previewBlob = sourcePngBlob
        }
      }
    }

    return { blob, previewBlob }
  })
}
