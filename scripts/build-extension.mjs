/**
 * Zero-dependency ZIP packager for the PaneTool Chrome/Edge MV3 Side Panel extension.
 * Produces `public/downloads/panetool-extension.zip` suitable for both:
 *  - Direct upload to Chrome Web Store & Microsoft Edge Add-ons
 *  - User download + drag-and-drop into chrome://extensions
 */

import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EXT_DIR = path.join(ROOT, 'extension')
const OUT_DIR = path.join(ROOT, 'public', 'downloads')
const OUT_ZIP = path.join(OUT_DIR, 'panetool-extension.zip')

const EXCLUDED_NAMES = new Set(['.DS_Store', 'README.md', 'Thumbs.db'])

// Precomputed CRC32 table
const CRC_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  CRC_TABLE[i] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

async function collectFiles(dir, prefix = '') {
  const entries = await readdir(dir)
  entries.sort()
  const files = []
  for (const name of entries) {
    if (EXCLUDED_NAMES.has(name) || name.startsWith('.')) continue
    const fullPath = path.join(dir, name)
    const relPath = prefix ? `${prefix}/${name}` : name
    const st = await stat(fullPath)
    if (st.isDirectory()) {
      files.push(...(await collectFiles(fullPath, relPath)))
    } else if (st.isFile()) {
      files.push({ fullPath, relPath })
    }
  }
  return files
}

function createZipBuffer(fileEntries) {
  const localParts = []
  const centralParts = []
  let offset = 0

  // Deterministic DOS timestamp (2026-01-01 00:00:00) for reproducible builds
  const dosTime = 0
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1

  for (const entry of fileEntries) {
    const nameBuf = Buffer.from(entry.relPath, 'utf8')
    const raw = entry.data
    const crc = crc32(raw)
    const deflated = deflateRawSync(raw, { level: 9 })
    const useDeflate = deflated.length < raw.length
    const method = useDeflate ? 8 : 0
    const body = useDeflate ? deflated : raw

    // Local File Header (30 bytes + name)
    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4) // version needed
    localHeader.writeUInt16LE(0x0800, 6) // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8)
    localHeader.writeUInt16LE(dosTime, 10)
    localHeader.writeUInt16LE(dosDate, 12)
    localHeader.writeUInt32LE(crc, 14)
    localHeader.writeUInt32LE(body.length, 18)
    localHeader.writeUInt32LE(raw.length, 22)
    localHeader.writeUInt16LE(nameBuf.length, 26)
    localHeader.writeUInt16LE(0, 28)

    localParts.push(localHeader, nameBuf, body)

    // Central Directory Header (46 bytes + name)
    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(20, 4) // version made by
    centralHeader.writeUInt16LE(20, 6) // version needed
    centralHeader.writeUInt16LE(0x0800, 8) // UTF-8 flag
    centralHeader.writeUInt16LE(method, 10)
    centralHeader.writeUInt16LE(dosTime, 12)
    centralHeader.writeUInt16LE(dosDate, 14)
    centralHeader.writeUInt32LE(crc, 16)
    centralHeader.writeUInt32LE(body.length, 20)
    centralHeader.writeUInt32LE(raw.length, 24)
    centralHeader.writeUInt16LE(nameBuf.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    centralHeader.writeUInt32LE(0, 38)
    centralHeader.writeUInt32LE(offset, 42)

    centralParts.push(centralHeader, nameBuf)
    offset += localHeader.length + nameBuf.length + body.length
  }

  const centralDir = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(fileEntries.length, 8)
  eocd.writeUInt16LE(fileEntries.length, 10)
  eocd.writeUInt32LE(centralDir.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, centralDir, eocd])
}

async function main() {
  const files = await collectFiles(EXT_DIR)
  const loaded = await Promise.all(
    files.map(async (f) => ({
      relPath: f.relPath,
      data: await readFile(f.fullPath),
    })),
  )

  const zipBuf = createZipBuffer(loaded)
  await mkdir(OUT_DIR, { recursive: true })
  await writeFile(OUT_ZIP, zipBuf)
  console.log(
    `[build-extension] packaged ${loaded.length} files -> ${path.relative(ROOT, OUT_ZIP)} (${(zipBuf.length / 1024).toFixed(1)} KB)`,
  )
}

main().catch((err) => {
  console.error('[build-extension] failed:', err)
  process.exit(1)
})
