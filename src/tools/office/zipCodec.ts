/**
 * Pure-browser OOXML ZIP reader & writer (STORE + DEFLATE via native Web Streams).
 * Handles bit-3 data descriptors (reads true sizes from Central Directory),
 * ZIP64 extra fields, and UTF-8 filenames (flag 0x0800).
 */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function normalizeZipPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '')
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser does not support DecompressionStream for compressed Office files.')
  }
  const copy = new Uint8Array(compressed.byteLength)
  copy.set(compressed)
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const ab = await new Response(stream).arrayBuffer()
  return new Uint8Array(ab)
}

async function deflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined' || data.byteLength < 64) {
    return null
  }
  try {
    const copy = new Uint8Array(data.byteLength)
    copy.set(data)
    const stream = new Blob([copy]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const ab = await new Response(stream).arrayBuffer()
    const out = new Uint8Array(ab)
    return out.byteLength < data.byteLength ? out : null
  } catch {
    return null
  }
}

interface RawZipEntryMeta {
  name: string
  compressionMethod: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
  isDir: boolean
}

function findEocdOffset(view: DataView): number {
  const minOffset = Math.max(0, view.byteLength - 65557)
  for (let i = view.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      const commentLen = view.getUint16(i + 20, true)
      if (i + 22 + commentLen <= view.byteLength) {
        return i
      }
    }
  }
  return -1
}

function readUint64AsNumber(view: DataView, offset: number): number {
  const lo = view.getUint32(offset, true)
  const hi = view.getUint32(offset + 4, true)
  return hi * 0x100000000 + lo
}

function parseZipDirectory(buffer: ArrayBuffer): RawZipEntryMeta[] {
  const view = new DataView(buffer)
  const eocdOffset = findEocdOffset(view)
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP container: missing End of Central Directory.')
  }

  let totalEntries = view.getUint16(eocdOffset + 10, true)
  let centralDirOffset = view.getUint32(eocdOffset + 16, true)

  // Support ZIP64 End of Central Directory Locator if present
  if (
    (totalEntries === 0xffff || centralDirOffset === 0xffffffff) &&
    eocdOffset >= 20 &&
    view.getUint32(eocdOffset - 20, true) === 0x07064b50
  ) {
    const zip64EocdOffset = readUint64AsNumber(view, eocdOffset - 12)
    if (
      zip64EocdOffset >= 0 &&
      zip64EocdOffset + 56 <= view.byteLength &&
      view.getUint32(zip64EocdOffset, true) === 0x06064b50
    ) {
      totalEntries = readUint64AsNumber(view, zip64EocdOffset + 32)
      centralDirOffset = readUint64AsNumber(view, zip64EocdOffset + 48)
    }
  }

  const decoder = new TextDecoder('utf-8')
  const entries: RawZipEntryMeta[] = []
  let cursor = centralDirOffset
  const maxEntries = Math.min(totalEntries, 50000)

  for (let i = 0; i < maxEntries && cursor + 46 <= view.byteLength; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const compressionMethod = view.getUint16(cursor + 10, true)
    let compressedSize = view.getUint32(cursor + 20, true)
    let uncompressedSize = view.getUint32(cursor + 24, true)
    const nameLen = view.getUint16(cursor + 28, true)
    const extraLen = view.getUint16(cursor + 30, true)
    const commentLen = view.getUint16(cursor + 32, true)
    let localHeaderOffset = view.getUint32(cursor + 42, true)

    const nameEnd = cursor + 46 + nameLen
    const extraEnd = nameEnd + extraLen
    if (extraEnd > view.byteLength) break

    // Parse ZIP64 extra field (header ID 0x0001) if any 32-bit field is saturated
    if (
      uncompressedSize === 0xffffffff ||
      compressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      let ex = nameEnd
      while (ex + 4 <= extraEnd) {
        const headerId = view.getUint16(ex, true)
        const dataSize = view.getUint16(ex + 2, true)
        const dataPos = ex + 4
        if (dataPos + dataSize > extraEnd) break
        if (headerId === 0x0001) {
          let p = dataPos
          if (uncompressedSize === 0xffffffff && p + 8 <= dataPos + dataSize) {
            uncompressedSize = readUint64AsNumber(view, p)
            p += 8
          }
          if (compressedSize === 0xffffffff && p + 8 <= dataPos + dataSize) {
            compressedSize = readUint64AsNumber(view, p)
            p += 8
          }
          if (localHeaderOffset === 0xffffffff && p + 8 <= dataPos + dataSize) {
            localHeaderOffset = readUint64AsNumber(view, p)
          }
          break
        }
        ex = dataPos + dataSize
      }
    }

    const rawName = decoder.decode(new Uint8Array(buffer, cursor + 46, nameLen))
    const name = normalizeZipPath(rawName)
    entries.push({
      name,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      isDir: name.endsWith('/') || name.length === 0,
    })

    cursor = extraEnd + commentLen
  }

  return entries
}

/**
 * In-memory random-access ZIP archive tailored for OOXML (.pptx / .docx / .xlsx).
 */
export class ZipArchive {
  private readonly files = new Map<string, Uint8Array>()

  static async fromBuffer(buffer: ArrayBuffer): Promise<ZipArchive> {
    const metas = parseZipDirectory(buffer)
    const view = new DataView(buffer)
    const archive = new ZipArchive()

    for (const meta of metas) {
      if (meta.isDir) continue
      const off = meta.localHeaderOffset
      if (off + 30 > view.byteLength || view.getUint32(off, true) !== 0x04034b50) {
        throw new Error(`Corrupt ZIP local header for "${meta.name}".`)
      }
      const localNameLen = view.getUint16(off + 26, true)
      const localExtraLen = view.getUint16(off + 28, true)
      const dataStart = off + 30 + localNameLen + localExtraLen
      const dataEnd = dataStart + meta.compressedSize
      if (dataEnd > view.byteLength) {
        throw new Error(`Truncated ZIP entry "${meta.name}".`)
      }

      const raw = new Uint8Array(buffer, dataStart, meta.compressedSize)
      let content: Uint8Array
      if (meta.compressionMethod === 0) {
        content = new Uint8Array(raw.byteLength)
        content.set(raw)
      } else if (meta.compressionMethod === 8) {
        content = await inflateRaw(raw)
      } else {
        throw new Error(`Unsupported ZIP compression method (${meta.compressionMethod}) in "${meta.name}".`)
      }
      archive.files.set(meta.name, content)
    }

    return archive
  }

  listPaths(): string[] {
    return Array.from(this.files.keys())
  }

  has(path: string): boolean {
    return this.files.has(normalizeZipPath(path))
  }

  getBytes(path: string): Uint8Array | null {
    return this.files.get(normalizeZipPath(path)) ?? null
  }

  getText(path: string): string | null {
    const bytes = this.getBytes(path)
    if (!bytes) return null
    return new TextDecoder('utf-8').decode(bytes)
  }

  setBytes(path: string, data: Uint8Array): void {
    const copy = new Uint8Array(data.byteLength)
    copy.set(data)
    this.files.set(normalizeZipPath(path), copy)
  }

  setText(path: string, text: string): void {
    this.files.set(normalizeZipPath(path), new TextEncoder().encode(text))
  }

  delete(path: string): void {
    this.files.delete(normalizeZipPath(path))
  }

  clone(): ZipArchive {
    const copy = new ZipArchive()
    for (const [k, v] of this.files.entries()) {
      copy.setBytes(k, v)
    }
    return copy
  }

  async toUint8Array(): Promise<Uint8Array<ArrayBuffer>> {
    const enc = new TextEncoder()
    const localParts: Uint8Array[] = []
    const centralParts: Uint8Array[] = []
    let offset = 0
    let entryCount = 0

    // Standard DOS date/time stamp (2026-01-01 00:00:00)
    const dosTime = 0
    const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1

    for (const [name, uncompressed] of this.files.entries()) {
      const nameBytes = enc.encode(name)
      const checksum = crc32(uncompressed)
      const deflated = await deflateRaw(uncompressed)
      const method = deflated ? 8 : 0
      const payload = deflated ?? uncompressed

      const localHeader = new Uint8Array(30 + nameBytes.length)
      const lv = new DataView(localHeader.buffer)
      lv.setUint32(0, 0x04034b50, true)
      lv.setUint16(4, 20, true)
      lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
      lv.setUint16(8, method, true)
      lv.setUint16(10, dosTime, true)
      lv.setUint16(12, dosDate, true)
      lv.setUint32(14, checksum, true)
      lv.setUint32(18, payload.byteLength, true)
      lv.setUint32(22, uncompressed.byteLength, true)
      lv.setUint16(26, nameBytes.length, true)
      lv.setUint16(28, 0, true)
      localHeader.set(nameBytes, 30)

      const centralHeader = new Uint8Array(46 + nameBytes.length)
      const cv = new DataView(centralHeader.buffer)
      cv.setUint32(0, 0x02014b50, true)
      cv.setUint16(4, 20, true)
      cv.setUint16(6, 20, true)
      cv.setUint16(8, 0x0800, true)
      cv.setUint16(10, method, true)
      cv.setUint16(12, dosTime, true)
      cv.setUint16(14, dosDate, true)
      cv.setUint32(16, checksum, true)
      cv.setUint32(20, payload.byteLength, true)
      cv.setUint32(24, uncompressed.byteLength, true)
      cv.setUint16(28, nameBytes.length, true)
      cv.setUint16(30, 0, true)
      cv.setUint16(32, 0, true)
      cv.setUint16(34, 0, true)
      cv.setUint16(36, 0, true)
      cv.setUint32(38, 0, true)
      cv.setUint32(42, offset, true)
      centralHeader.set(nameBytes, 46)

      localParts.push(localHeader, payload)
      centralParts.push(centralHeader)
      offset += localHeader.byteLength + payload.byteLength
      entryCount++
    }

    const centralSize = centralParts.reduce((sum, p) => sum + p.byteLength, 0)
    const eocd = new Uint8Array(22)
    const ev = new DataView(eocd.buffer)
    ev.setUint32(0, 0x06054b50, true)
    ev.setUint16(4, 0, true)
    ev.setUint16(6, 0, true)
    ev.setUint16(8, entryCount, true)
    ev.setUint16(10, entryCount, true)
    ev.setUint32(12, centralSize, true)
    ev.setUint32(16, offset, true)
    ev.setUint16(20, 0, true)

    const totalLen = offset + centralSize + eocd.byteLength
    const out = new Uint8Array(new ArrayBuffer(totalLen))
    let pos = 0
    for (const part of localParts) {
      out.set(part, pos)
      pos += part.byteLength
    }
    for (const part of centralParts) {
      out.set(part, pos)
      pos += part.byteLength
    }
    out.set(eocd, pos)
    return out
  }

  async toArrayBuffer(): Promise<ArrayBuffer> {
    const bytes = await this.toUint8Array()
    return bytes.buffer
  }

  async toBlob(mimeType: string): Promise<Blob> {
    const bytes = await this.toUint8Array()
    return new Blob([bytes], { type: mimeType })
  }
}
