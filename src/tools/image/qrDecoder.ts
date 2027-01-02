import type { ReaderOptions } from 'zxing-wasm/reader'

export interface DecodedBarcode {
  text: string
  format: string
  points: Array<{ x: number; y: number }>
}

interface DecodeOptions {
  formats?: ReaderOptions['formats']
  tryInvert?: boolean
  tryHarder?: boolean
  maxNumberOfSymbols?: number
}

let readerModulePromise: Promise<typeof import('zxing-wasm/reader')> | null = null

function loadZxingReader(): Promise<typeof import('zxing-wasm/reader')> {
  if (!readerModulePromise) {
    readerModulePromise = (async () => {
      const [reader, wasmAsset] = await Promise.all([
        import('zxing-wasm/reader'),
        import('zxing-wasm/reader/zxing_reader.wasm?url'),
      ])
      reader.prepareZXingModule({
        overrides: {
          locateFile: (filePath, prefix) =>
            filePath.endsWith('.wasm') ? wasmAsset.default : prefix + filePath,
        },
      })
      return reader
    })().catch((err) => {
      readerModulePromise = null
      throw err
    })
  }
  return readerModulePromise
}

export async function decodeBarcodesFromImageData(
  imageData: ImageData,
  options: DecodeOptions = {},
): Promise<DecodedBarcode[]> {
  const { readBarcodes } = await loadZxingReader()
  const readerOptions: ReaderOptions = {
    tryRotate: true,
    tryInvert: options.tryInvert ?? true,
    tryHarder: options.tryHarder ?? true,
    maxNumberOfSymbols: options.maxNumberOfSymbols ?? 20,
    ...(options.formats?.length ? { formats: options.formats } : {}),
  }
  const results = await readBarcodes(imageData, readerOptions)
  const out: DecodedBarcode[] = []
  for (const r of results) {
    if (!r.isValid || !r.text) continue
    const pos = r.position
    out.push({
      text: r.text,
      format: r.format || 'QRCode',
      points: [
        pos.topLeft,
        pos.topRight,
        pos.bottomRight,
        pos.bottomLeft,
      ],
    })
  }
  return out
}

export async function decodeQrFromImageData(
  imageData: ImageData,
  options: Omit<DecodeOptions, 'formats' | 'maxNumberOfSymbols'> = {},
): Promise<DecodedBarcode | null> {
  const hits = await decodeBarcodesFromImageData(imageData, {
    ...options,
    formats: ['QRCode'],
    maxNumberOfSymbols: 1,
  })
  return hits[0] ?? null
}

export async function decodeAllQrFromImageData(
  imageData: ImageData,
): Promise<DecodedBarcode[]> {
  return decodeBarcodesFromImageData(imageData, {
    formats: ['QRCode'],
    tryInvert: true,
    tryHarder: true,
    maxNumberOfSymbols: 20,
  })
}
