export interface DecodedGifFrame {
  index: number
  delayMs: number
  width: number
  height: number
  canvas: HTMLCanvasElement
  previewUrl: string
}

/**
 * Pure TypeScript GIF87a/GIF89a frame decoder with full LZW, interlacing,
 * local/global color tables, transparency, and disposal methods (0/1/2/3).
 * Works across all browsers (including Safari & Firefox without ImageDecoder).
 */
export async function decodeGifFrames(file: File): Promise<{
  width: number
  height: number
  frames: DecodedGifFrame[]
}> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.length < 14) {
    throw new Error('Invalid GIF file: too small')
  }
  const header = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5],
  )
  if (header !== 'GIF87a' && header !== 'GIF89a') {
    throw new Error('File is not a valid GIF87a/GIF89a animation')
  }

  const width = bytes[6] | (bytes[7] << 8)
  const height = bytes[8] | (bytes[9] << 8)
  const packed = bytes[10]
  const hasGlobalCT = (packed & 0x80) !== 0
  const globalCTSize = 1 << ((packed & 0x07) + 1)
  let pos = 13

  let globalCT: Uint8Array | null = null
  if (hasGlobalCT) {
    globalCT = bytes.subarray(pos, pos + globalCTSize * 3)
    pos += globalCTSize * 3
  }

  const readSubBlocks = (): Uint8Array => {
    const chunks: Uint8Array[] = []
    let total = 0
    while (pos < bytes.length) {
      const size = bytes[pos++]
      if (size === 0) break
      const slice = bytes.subarray(pos, Math.min(pos + size, bytes.length))
      chunks.push(slice)
      total += slice.length
      pos += size
    }
    const out = new Uint8Array(total)
    let offset = 0
    for (const c of chunks) {
      out.set(c, offset)
      offset += c.length
    }
    return out
  }

  const decodeLzw = (minCodeSize: number, data: Uint8Array, pixelCount: number): Uint8Array => {
    const clearCode = 1 << minCodeSize
    const eoiCode = clearCode + 1
    const output = new Uint8Array(pixelCount)
    let outPos = 0

    const prefix = new Int32Array(4096)
    const suffix = new Uint8Array(4096)
    const stack = new Uint8Array(4096)

    let codeSize = minCodeSize + 1
    let codeMask = (1 << codeSize) - 1
    let nextCode = eoiCode + 1
    let bitPos = 0
    const totalBits = data.length * 8

    const readCode = (): number => {
      if (bitPos + codeSize > totalBits) return eoiCode
      let val = 0
      for (let i = 0; i < codeSize; i++) {
        const byteIdx = (bitPos + i) >> 3
        const bitIdx = (bitPos + i) & 7
        if (data[byteIdx] & (1 << bitIdx)) {
          val |= 1 << i
        }
      }
      bitPos += codeSize
      return val & codeMask
    }

    for (let i = 0; i < clearCode; i++) {
      prefix[i] = -1
      suffix[i] = i
    }

    let prevCode = -1
    let firstChar = 0

    while (outPos < pixelCount) {
      const code = readCode()
      if (code === eoiCode) break
      if (code === clearCode) {
        codeSize = minCodeSize + 1
        codeMask = (1 << codeSize) - 1
        nextCode = eoiCode + 1
        prevCode = -1
        continue
      }

      let inCode = code
      let stackPtr = 0

      if (code >= nextCode) {
        if (prevCode === -1) break
        stack[stackPtr++] = firstChar
        inCode = prevCode
      }

      while (inCode >= clearCode && stackPtr < 4096) {
        stack[stackPtr++] = suffix[inCode]
        inCode = prefix[inCode]
      }
      firstChar = suffix[inCode]
      stack[stackPtr++] = firstChar

      for (let i = stackPtr - 1; i >= 0 && outPos < pixelCount; i--) {
        output[outPos++] = stack[i]
      }

      if (prevCode !== -1 && nextCode < 4096) {
        prefix[nextCode] = prevCode
        suffix[nextCode] = firstChar
        nextCode++
        if (nextCode === (1 << codeSize) && codeSize < 12) {
          codeSize++
          codeMask = (1 << codeSize) - 1
        }
      }
      prevCode = code
    }

    return output
  }

  // Composite state canvas
  const composite = document.createElement('canvas')
  composite.width = width
  composite.height = height
  const compCtx = composite.getContext('2d', { willReadFrequently: true })
  if (!compCtx) throw new Error('Canvas 2D context unavailable')
  compCtx.clearRect(0, 0, width, height)

  let disposal = 0
  let delayMs = 100
  let transparentIndex = -1

  const frames: DecodedGifFrame[] = []

  while (pos < bytes.length) {
    const blockId = bytes[pos++]
    if (blockId === 0x3b) {
      // Trailer
      break
    }
    if (blockId === 0x21) {
      // Extension block
      const label = bytes[pos++]
      if (label === 0xf9) {
        // Graphic Control Extension
        const blockSize = bytes[pos++]
        const gcePacked = bytes[pos]
        disposal = (gcePacked >> 2) & 0x07
        const hasTrans = (gcePacked & 0x01) !== 0
        const delayCs = bytes[pos + 1] | (bytes[pos + 2] << 8)
        delayMs = delayCs <= 1 ? 100 : delayCs * 10
        transparentIndex = hasTrans ? bytes[pos + 3] : -1
        pos += blockSize
        if (bytes[pos] === 0) pos++
      } else {
        readSubBlocks()
      }
      continue
    }

    if (blockId === 0x2c) {
      // Image Descriptor
      const left = bytes[pos] | (bytes[pos + 1] << 8)
      const top = bytes[pos + 2] | (bytes[pos + 3] << 8)
      const fWidth = bytes[pos + 4] | (bytes[pos + 5] << 8)
      const fHeight = bytes[pos + 6] | (bytes[pos + 7] << 8)
      const fPacked = bytes[pos + 8]
      pos += 9

      const hasLocalCT = (fPacked & 0x80) !== 0
      const interlaced = (fPacked & 0x40) !== 0
      const localCTSize = 1 << ((fPacked & 0x07) + 1)
      let colorTable = globalCT
      if (hasLocalCT) {
        colorTable = bytes.subarray(pos, pos + localCTSize * 3)
        pos += localCTSize * 3
      }

      const minCodeSize = bytes[pos++]
      const compressed = readSubBlocks()
      const indices = decodeLzw(minCodeSize, compressed, fWidth * fHeight)

      // Save previous snapshot if disposal == 3 (restore to previous)
      const prevSnapshot =
        disposal === 3 ? compCtx.getImageData(0, 0, width, height) : null

      // Composite pixels onto working ImageData
      const compImg = compCtx.getImageData(0, 0, width, height)
      const dst = compImg.data

      const interlaceStarts = [0, 4, 2, 1]
      const interlaceSteps = [8, 8, 4, 2]
      const rowMap = new Int32Array(fHeight)
      if (interlaced) {
        let srcRow = 0
        for (let pass = 0; pass < 4; pass++) {
          for (let y = interlaceStarts[pass]; y < fHeight; y += interlaceSteps[pass]) {
            rowMap[srcRow++] = y
          }
        }
      } else {
        for (let y = 0; y < fHeight; y++) rowMap[y] = y
      }

      if (colorTable) {
        for (let srcY = 0; srcY < fHeight; srcY++) {
          const dy = top + rowMap[srcY]
          if (dy < 0 || dy >= height) continue
          for (let srcX = 0; srcX < fWidth; srcX++) {
            const dx = left + srcX
            if (dx < 0 || dx >= width) continue
            const idx = indices[srcY * fWidth + srcX]
            if (idx === transparentIndex) continue
            const cOff = idx * 3
            const pOff = (dy * width + dx) * 4
            dst[pOff] = colorTable[cOff] ?? 0
            dst[pOff + 1] = colorTable[cOff + 1] ?? 0
            dst[pOff + 2] = colorTable[cOff + 2] ?? 0
            dst[pOff + 3] = 255
          }
        }
      }

      compCtx.putImageData(compImg, 0, 0)

      // Snapshot this composited frame
      const frameCanvas = document.createElement('canvas')
      frameCanvas.width = width
      frameCanvas.height = height
      const fCtx = frameCanvas.getContext('2d')
      if (fCtx) {
        fCtx.drawImage(composite, 0, 0)
      }

      const previewUrl = frameCanvas.toDataURL('image/png')
      frames.push({
        index: frames.length,
        delayMs,
        width,
        height,
        canvas: frameCanvas,
        previewUrl,
      })

      // Apply disposal for next frame
      if (disposal === 2) {
        compCtx.clearRect(left, top, fWidth, fHeight)
      } else if (disposal === 3 && prevSnapshot) {
        compCtx.putImageData(prevSnapshot, 0, 0)
      }

      // Reset GCE defaults
      disposal = 0
      delayMs = 100
      transparentIndex = -1
    }
  }

  if (frames.length === 0) {
    throw new Error('No image frames found in GIF file')
  }

  return { width, height, frames }
}

/**
 * Encodes an array of canvases/images into an optimized animated GIF Blob using gifenc.
 */
export async function encodeAnimatedGif(options: {
  frames: Array<{ source: CanvasImageSource; delayMs: number }>
  width: number
  height: number
  maxColors?: number
  repeat?: number // 0 = forever, -1 = once
  backgroundColor?: string
  fit?: 'contain' | 'cover'
  onProgress?: (ratio: number) => void
}): Promise<Blob> {
  const {
    frames,
    width,
    height,
    maxColors = 128,
    repeat = 0,
    backgroundColor = '#ffffff',
    fit = 'contain',
    onProgress,
  } = options

  const gifencMod = await import('gifenc')
  const gifenc = (gifencMod as unknown as { default?: typeof gifencMod }).default ?? gifencMod
  const { GIFEncoder, applyPalette, quantize } = gifenc
  const gif = GIFEncoder()
  const work = document.createElement('canvas')
  work.width = width
  work.height = height
  const ctx = work.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  for (let i = 0; i < frames.length; i++) {
    const item = frames[i]
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, height)

    const srcW =
      item.source instanceof HTMLCanvasElement
        ? item.source.width
        : item.source instanceof HTMLImageElement
          ? item.source.naturalWidth || item.source.width
          : width
    const srcH =
      item.source instanceof HTMLCanvasElement
        ? item.source.height
        : item.source instanceof HTMLImageElement
          ? item.source.naturalHeight || item.source.height
          : height

    const scale =
      fit === 'cover'
        ? Math.max(width / Math.max(1, srcW), height / Math.max(1, srcH))
        : Math.min(width / Math.max(1, srcW), height / Math.max(1, srcH))
    const drawW = srcW * scale
    const drawH = srcH * scale
    const dx = (width - drawW) / 2
    const dy = (height - drawH) / 2
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(item.source, dx, dy, drawW, drawH)

    const { data } = ctx.getImageData(0, 0, width, height)
    const palette = quantize(data, Math.max(4, Math.min(256, maxColors)), {
      format: 'rgb444',
    })
    const index = applyPalette(data, palette, 'rgb444')
    gif.writeFrame(index, width, height, {
      palette,
      delay: Math.max(20, Math.round(item.delayMs)),
      repeat: i === 0 ? repeat : undefined,
    })

    onProgress?.((i + 1) / frames.length)
    if (i % 4 === 0) {
      await new Promise((r) => window.setTimeout(r, 0))
    }
  }

  gif.finish()
  const out = gif.bytesView()
  return new Blob([new Uint8Array(out)], { type: 'image/gif' })
}
