import { AlertTriangle, CheckCircle2, FileSearch, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface MagicDetection {
  format: string
  mime: string
  extensions: string[]
  category: string
  magicHex: string
  matchedOffset: number
  matchedLength: number
  confidence: 'exact' | 'container' | 'heuristic'
  details?: string
}

interface AnalyzedFile {
  id: string
  name: string
  declaredExt: string
  declaredMime: string
  size: number
  headerBytes: Uint8Array
  detection: MagicDetection
  extMismatch: boolean
}

function bytesMatch(buf: Uint8Array, offset: number, sig: number[]): boolean {
  if (offset + sig.length > buf.length) return false
  for (let i = 0; i < sig.length; i++) {
    if (buf[offset + i] !== sig[i]) return false
  }
  return true
}

function asciiAt(buf: Uint8Array, offset: number, len: number): string {
  if (offset + len > buf.length) return ''
  let out = ''
  for (let i = 0; i < len; i++) {
    out += String.fromCharCode(buf[offset + i])
  }
  return out
}

function toHex(bytes: Uint8Array, offset: number, len: number): string {
  const end = Math.min(bytes.length, offset + len)
  const parts: string[] = []
  for (let i = offset; i < end; i++) {
    parts.push(bytes[i].toString(16).padStart(2, '0').toUpperCase())
  }
  return parts.join(' ')
}

function sniffZipSubtype(fullHeader: Uint8Array): { format: string; mime: string; exts: string[] } | null {
  const str = new TextDecoder('latin1').decode(fullHeader)
  if (str.includes('word/')) {
    return {
      format: 'Microsoft Word (DOCX / OOXML)',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      exts: ['docx'],
    }
  }
  if (str.includes('xl/')) {
    return {
      format: 'Microsoft Excel (XLSX / OOXML)',
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      exts: ['xlsx'],
    }
  }
  if (str.includes('ppt/')) {
    return {
      format: 'Microsoft PowerPoint (PPTX / OOXML)',
      mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      exts: ['pptx'],
    }
  }
  if (str.includes('mimetypeapplication/epub+zip')) {
    return { format: 'EPUB E-Book Archive', mime: 'application/epub+zip', exts: ['epub'] }
  }
  if (str.includes('AndroidManifest.xml')) {
    return { format: 'Android Package (APK)', mime: 'application/vnd.android.package-archive', exts: ['apk'] }
  }
  if (str.includes('META-INF/MANIFEST.MF')) {
    return { format: 'Java Archive (JAR)', mime: 'application/java-archive', exts: ['jar'] }
  }
  return null
}

function detectMagic(bytes: Uint8Array): MagicDetection {
  if (bytes.length === 0) {
    return {
      format: 'Empty File (0 bytes)',
      mime: 'application/octet-stream',
      extensions: [],
      category: 'Empty',
      magicHex: '',
      matchedOffset: 0,
      matchedLength: 0,
      confidence: 'exact',
    }
  }

  // Exact binary signatures
  if (bytesMatch(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return {
      format: 'PNG Image',
      mime: 'image/png',
      extensions: ['png'],
      category: 'Image',
      magicHex: toHex(bytes, 0, 8),
      matchedOffset: 0,
      matchedLength: 8,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0xff, 0xd8, 0xff])) {
    return {
      format: 'JPEG Image',
      mime: 'image/jpeg',
      extensions: ['jpg', 'jpeg', 'jpe', 'jfif'],
      category: 'Image',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 3,
      confidence: 'exact',
    }
  }
  if (
    bytesMatch(bytes, 0, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]) ||
    bytesMatch(bytes, 0, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61])
  ) {
    return {
      format: `GIF Image (${asciiAt(bytes, 0, 6)})`,
      mime: 'image/gif',
      extensions: ['gif'],
      category: 'Image',
      magicHex: toHex(bytes, 0, 6),
      matchedOffset: 0,
      matchedLength: 6,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x52, 0x49, 0x46, 0x46]) && bytes.length >= 12) {
    const fourcc = asciiAt(bytes, 8, 4)
    if (fourcc === 'WEBP') {
      return {
        format: 'WebP Image (RIFF)',
        mime: 'image/webp',
        extensions: ['webp'],
        category: 'Image',
        magicHex: toHex(bytes, 0, 12),
        matchedOffset: 0,
        matchedLength: 12,
        confidence: 'container',
      }
    }
    if (fourcc === 'WAVE') {
      return {
        format: 'WAV Audio (RIFF)',
        mime: 'audio/wav',
        extensions: ['wav', 'wave'],
        category: 'Audio',
        magicHex: toHex(bytes, 0, 12),
        matchedOffset: 0,
        matchedLength: 12,
        confidence: 'container',
      }
    }
    if (fourcc === 'AVI ') {
      return {
        format: 'AVI Video (RIFF)',
        mime: 'video/x-msvideo',
        extensions: ['avi'],
        category: 'Video',
        magicHex: toHex(bytes, 0, 12),
        matchedOffset: 0,
        matchedLength: 12,
        confidence: 'container',
      }
    }
  }
  if (bytesMatch(bytes, 0, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    const ver = asciiAt(bytes, 5, 3)
    return {
      format: `PDF Document (v${ver})`,
      mime: 'application/pdf',
      extensions: ['pdf'],
      category: 'Document',
      magicHex: toHex(bytes, 0, 8),
      matchedOffset: 0,
      matchedLength: 5,
      confidence: 'exact',
    }
  }
  if (
    bytesMatch(bytes, 0, [0x50, 0x4b, 0x03, 0x04]) ||
    bytesMatch(bytes, 0, [0x50, 0x4b, 0x05, 0x06])
  ) {
    const sub = sniffZipSubtype(bytes)
    if (sub) {
      return {
        format: sub.format,
        mime: sub.mime,
        extensions: [...sub.exts, 'zip'],
        category: 'Container',
        magicHex: toHex(bytes, 0, 4),
        matchedOffset: 0,
        matchedLength: 4,
        confidence: 'container',
        details: 'ZIP container with recognized internal manifest',
      }
    }
    return {
      format: 'ZIP Archive',
      mime: 'application/zip',
      extensions: ['zip', 'docx', 'xlsx', 'pptx', 'jar', 'apk', 'epub'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x1f, 0x8b])) {
    return {
      format: 'GZIP Compressed Archive',
      mime: 'application/gzip',
      extensions: ['gz', 'tgz', 'gzip'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 3),
      matchedOffset: 0,
      matchedLength: 2,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) {
    return {
      format: '7-Zip Archive',
      mime: 'application/x-7z-compressed',
      extensions: ['7z'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 6),
      matchedOffset: 0,
      matchedLength: 6,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) {
    return {
      format: 'RAR Archive',
      mime: 'application/vnd.rar',
      extensions: ['rar'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 7),
      matchedOffset: 0,
      matchedLength: 6,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x28, 0xb5, 0x2f, 0xfd])) {
    return {
      format: 'Zstandard (ZSTD) Compressed Data',
      mime: 'application/zstd',
      extensions: ['zst', 'zstd'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) {
    return {
      format: 'XZ Compressed Archive',
      mime: 'application/x-xz',
      extensions: ['xz'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 6),
      matchedOffset: 0,
      matchedLength: 6,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x42, 0x5a, 0x68])) {
    return {
      format: 'BZIP2 Compressed Archive',
      mime: 'application/x-bzip2',
      extensions: ['bz2'],
      category: 'Archive',
      magicHex: toHex(bytes, 0, 3),
      matchedOffset: 0,
      matchedLength: 3,
      confidence: 'exact',
    }
  }
  if (bytes.length > 262 && asciiAt(bytes, 257, 5) === 'ustar') {
    return {
      format: 'POSIX TAR Archive',
      mime: 'application/x-tar',
      extensions: ['tar'],
      category: 'Archive',
      magicHex: toHex(bytes, 257, 5),
      matchedOffset: 257,
      matchedLength: 5,
      confidence: 'exact',
    }
  }
  // ISO-BMFF (MP4 / MOV / HEIC / AVIF / M4A)
  if (bytes.length >= 12 && asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4).trim()
    if (['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand)) {
      return {
        format: `HEIF / HEIC Image (ftyp:${brand})`,
        mime: 'image/heic',
        extensions: ['heic', 'heif'],
        category: 'Image',
        magicHex: toHex(bytes, 4, 8),
        matchedOffset: 4,
        matchedLength: 8,
        confidence: 'container',
      }
    }
    if (['avif', 'avis'].includes(brand)) {
      return {
        format: `AVIF Image (ftyp:${brand})`,
        mime: 'image/avif',
        extensions: ['avif'],
        category: 'Image',
        magicHex: toHex(bytes, 4, 8),
        matchedOffset: 4,
        matchedLength: 8,
        confidence: 'container',
      }
    }
    if (brand === 'qt') {
      return {
        format: 'Apple QuickTime Video (MOV)',
        mime: 'video/quicktime',
        extensions: ['mov', 'qt'],
        category: 'Video',
        magicHex: toHex(bytes, 4, 8),
        matchedOffset: 4,
        matchedLength: 8,
        confidence: 'container',
      }
    }
    if (brand === 'M4A') {
      return {
        format: 'MPEG-4 Audio (M4A)',
        mime: 'audio/mp4',
        extensions: ['m4a', 'mp4'],
        category: 'Audio',
        magicHex: toHex(bytes, 4, 8),
        matchedOffset: 4,
        matchedLength: 8,
        confidence: 'container',
      }
    }
    return {
      format: `MP4 / ISO Base Media (ftyp:${brand})`,
      mime: 'video/mp4',
      extensions: ['mp4', 'm4v', 'm4a', 'mov'],
      category: 'Video',
      magicHex: toHex(bytes, 4, 8),
      matchedOffset: 4,
      matchedLength: 8,
      confidence: 'container',
    }
  }
  if (bytesMatch(bytes, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    const headerText = new TextDecoder('latin1').decode(bytes.subarray(0, 64))
    const isWebm = headerText.includes('webm')
    return {
      format: isWebm ? 'WebM Video (EBML)' : 'Matroska Video (MKV / EBML)',
      mime: isWebm ? 'video/webm' : 'video/x-matroska',
      extensions: isWebm ? ['webm'] : ['mkv', 'mka', 'webm'],
      category: 'Video',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'container',
    }
  }
  // Check UTF-16 BOM signatures before loose MPEG frame-sync detection (FF FE would
  // otherwise match (bytes[1] & 0xe0) === 0xe0).
  if (bytesMatch(bytes, 0, [0xff, 0xfe])) {
    return {
      format: 'UTF-16 LE Text (BOM)',
      mime: 'text/plain; charset=utf-16le',
      extensions: ['txt', 'csv', 'json', 'xml'],
      category: 'Text',
      magicHex: toHex(bytes, 0, 2),
      matchedOffset: 0,
      matchedLength: 2,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0xfe, 0xff])) {
    return {
      format: 'UTF-16 BE Text (BOM)',
      mime: 'text/plain; charset=utf-16be',
      extensions: ['txt', 'csv', 'json', 'xml'],
      category: 'Text',
      magicHex: toHex(bytes, 0, 2),
      matchedOffset: 0,
      matchedLength: 2,
      confidence: 'exact',
    }
  }
  const isMpegFrameSync =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    (bytes[1] & 0xe0) === 0xe0 &&
    (bytes[1] & 0x18) !== 0x08 &&
    (bytes[1] & 0x06) !== 0x00 &&
    (bytes[2] & 0xf0) !== 0xf0 &&
    (bytes[2] & 0x0c) !== 0x0c
  if (bytesMatch(bytes, 0, [0x49, 0x44, 0x33]) || isMpegFrameSync) {
    return {
      format: bytes[0] === 0x49 ? 'MP3 Audio (ID3 Tag)' : 'MP3 Audio (MPEG Frame Sync)',
      mime: 'audio/mpeg',
      extensions: ['mp3'],
      category: 'Audio',
      magicHex: toHex(bytes, 0, 3),
      matchedOffset: 0,
      matchedLength: bytes[0] === 0x49 ? 3 : 2,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x66, 0x4c, 0x61, 0x43])) {
    return {
      format: 'FLAC Lossless Audio',
      mime: 'audio/flac',
      extensions: ['flac'],
      category: 'Audio',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x4f, 0x67, 0x67, 0x53])) {
    return {
      format: 'OGG Container (Vorbis / Opus)',
      mime: 'audio/ogg',
      extensions: ['ogg', 'oga', 'ogv', 'opus'],
      category: 'Audio',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (asciiAt(bytes, 0, 16) === 'SQLite format 3\0') {
    return {
      format: 'SQLite 3 Database',
      mime: 'application/vnd.sqlite3',
      extensions: ['sqlite', 'sqlite3', 'db'],
      category: 'Database',
      magicHex: toHex(bytes, 0, 16),
      matchedOffset: 0,
      matchedLength: 16,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x00, 0x61, 0x73, 0x6d])) {
    return {
      format: 'WebAssembly Binary (WASM)',
      mime: 'application/wasm',
      extensions: ['wasm'],
      category: 'Executable',
      magicHex: toHex(bytes, 0, 8),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x7f, 0x45, 0x4c, 0x46])) {
    const bits = bytes[4] === 2 ? '64-bit' : bytes[4] === 1 ? '32-bit' : ''
    return {
      format: `ELF Binary Executable (${bits})`,
      mime: 'application/x-elf',
      extensions: ['elf', 'so', 'o', 'bin', ''],
      category: 'Executable',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (
    bytesMatch(bytes, 0, [0xcf, 0xfa, 0xed, 0xfe]) ||
    bytesMatch(bytes, 0, [0xfe, 0xed, 0xfa, 0xcf]) ||
    bytesMatch(bytes, 0, [0xca, 0xfe, 0xba, 0xbe])
  ) {
    return {
      format: bytes[0] === 0xca ? 'Mach-O Universal / Java Class' : 'Apple Mach-O 64-bit Binary',
      mime: 'application/x-mach-binary',
      extensions: ['dylib', 'o', 'class', 'bin', ''],
      category: 'Executable',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x4d, 0x5a])) {
    return {
      format: 'Windows PE / DOS Executable (MZ)',
      mime: 'application/vnd.microsoft.portable-executable',
      extensions: ['exe', 'dll', 'sys'],
      category: 'Executable',
      magicHex: toHex(bytes, 0, 2),
      matchedOffset: 0,
      matchedLength: 2,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x77, 0x4f, 0x46, 0x32])) {
    return {
      format: 'WOFF2 Web Font',
      mime: 'font/woff2',
      extensions: ['woff2'],
      category: 'Font',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x77, 0x4f, 0x46, 0x46])) {
    return {
      format: 'WOFF Web Font',
      mime: 'font/woff',
      extensions: ['woff'],
      category: 'Font',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x4f, 0x54, 0x54, 0x4f])) {
    return {
      format: 'OpenType Font (OTF)',
      mime: 'font/otf',
      extensions: ['otf'],
      category: 'Font',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x00, 0x01, 0x00, 0x00])) {
    return {
      format: 'TrueType Font (TTF)',
      mime: 'font/ttf',
      extensions: ['ttf'],
      category: 'Font',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x42, 0x4d])) {
    return {
      format: 'BMP Bitmap Image',
      mime: 'image/bmp',
      extensions: ['bmp'],
      category: 'Image',
      magicHex: toHex(bytes, 0, 2),
      matchedOffset: 0,
      matchedLength: 2,
      confidence: 'exact',
    }
  }
  if (bytesMatch(bytes, 0, [0x00, 0x00, 0x01, 0x00])) {
    return {
      format: 'Windows Icon (ICO)',
      mime: 'image/x-icon',
      extensions: ['ico'],
      category: 'Image',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }
  if (
    bytesMatch(bytes, 0, [0x49, 0x49, 0x2a, 0x00]) ||
    bytesMatch(bytes, 0, [0x4d, 0x4d, 0x00, 0x2a])
  ) {
    return {
      format: 'TIFF Image',
      mime: 'image/tiff',
      extensions: ['tif', 'tiff'],
      category: 'Image',
      magicHex: toHex(bytes, 0, 4),
      matchedOffset: 0,
      matchedLength: 4,
      confidence: 'exact',
    }
  }

  // Text / BOM / Structured text sniffing
  let bomNote = ''
  let textStart = 0
  if (bytesMatch(bytes, 0, [0xef, 0xbb, 0xbf])) {
    bomNote = 'UTF-8 with BOM'
    textStart = 3
  }

  const slice = bytes.subarray(textStart, Math.min(bytes.length, 512))
  let nonPrintable = 0
  for (let i = 0; i < slice.length; i++) {
    const b = slice[i]
    if (b === 0 || (b < 0x09 && b !== 0x07) || (b > 0x0d && b < 0x20)) {
      nonPrintable++
    }
  }

  if (slice.length > 0 && nonPrintable / slice.length < 0.05) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(slice).trimStart()
    if (text.startsWith('<svg') || (text.startsWith('<?xml') && text.includes('<svg'))) {
      return {
        format: 'SVG Vector Image (XML)',
        mime: 'image/svg+xml',
        extensions: ['svg'],
        category: 'Image',
        magicHex: toHex(bytes, 0, 8),
        matchedOffset: 0,
        matchedLength: 4,
        confidence: 'heuristic',
        details: bomNote || undefined,
      }
    }
    if (/^<!doctype\s+html/i.test(text) || /^<html[\s>]/i.test(text)) {
      return {
        format: 'HTML Document',
        mime: 'text/html',
        extensions: ['html', 'htm'],
        category: 'Text',
        magicHex: toHex(bytes, 0, 8),
        matchedOffset: 0,
        matchedLength: 5,
        confidence: 'heuristic',
        details: bomNote || undefined,
      }
    }
    if (text.startsWith('<?xml')) {
      return {
        format: 'XML Document',
        mime: 'application/xml',
        extensions: ['xml', 'plist', 'rss', 'xhtml'],
        category: 'Text',
        magicHex: toHex(bytes, 0, 5),
        matchedOffset: 0,
        matchedLength: 5,
        confidence: 'heuristic',
        details: bomNote || undefined,
      }
    }
    if (text.startsWith('{') || text.startsWith('[')) {
      return {
        format: 'JSON / Text Data',
        mime: 'application/json',
        extensions: ['json', 'jsonl', 'geojson', 'txt'],
        category: 'Text',
        magicHex: toHex(bytes, 0, 4),
        matchedOffset: 0,
        matchedLength: 1,
        confidence: 'heuristic',
        details: bomNote || undefined,
      }
    }
    if (text.startsWith('#!')) {
      return {
        format: 'Executable Script (Shebang #!)',
        mime: 'text/x-shellscript',
        extensions: ['sh', 'bash', 'zsh', 'py', 'js', 'rb', ''],
        category: 'Text',
        magicHex: toHex(bytes, 0, 2),
        matchedOffset: 0,
        matchedLength: 2,
        confidence: 'exact',
      }
    }
    return {
      format: bomNote ? `Plain Text (${bomNote})` : 'UTF-8 / ASCII Plain Text',
      mime: 'text/plain',
      extensions: ['txt', 'md', 'csv', 'log', 'ts', 'js', 'css', 'yaml', 'yml', 'ini', 'env'],
      category: 'Text',
      magicHex: toHex(bytes, 0, Math.min(8, bytes.length)),
      matchedOffset: 0,
      matchedLength: textStart || 0,
      confidence: 'heuristic',
    }
  }

  return {
    format: 'Unknown Binary Format',
    mime: 'application/octet-stream',
    extensions: [],
    category: 'Binary',
    magicHex: toHex(bytes, 0, Math.min(8, bytes.length)),
    matchedOffset: 0,
    matchedLength: 0,
    confidence: 'heuristic',
  }
}

function parseHexInput(raw: string): Uint8Array {
  const cleaned = raw.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  const len = Math.floor(cleaned.length / 2)
  const out = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

const HEX_SAMPLES: Array<{ label: string; name: string; hex: string }> = [
  {
    label: 'PNG masquerading as .jpg',
    name: 'suspicious-photo.jpg',
    hex: '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52 00 00 01 00 00 00 01 00 08 06 00 00 00',
  },
  {
    label: 'WebP RIFF Header',
    name: 'banner.webp',
    hex: '52 49 46 46 24 1A 00 00 57 45 42 50 56 50 38 4C',
  },
  {
    label: 'PDF 1.7 Header',
    name: 'contract.pdf',
    hex: '25 50 44 46 2D 31 2E 37 0A 25 E2 E3 CF D3 0A',
  },
  {
    label: 'SQLite 3 DB',
    name: 'app.db',
    hex: '53 51 4C 69 74 65 20 66 6F 72 6D 61 74 20 33 00 10 00 01 01 00 40 20 20',
  },
  {
    label: 'WASM Binary',
    name: 'module.wasm',
    hex: '00 61 73 6D 01 00 00 00 01 07 01 60 02 7F 7F 01 7F',
  },
]

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropHint: string
    selectFiles: string
    clearAll: string
    hexModeTitle: string
    hexPlaceholder: string
    sniffHexBtn: string
    samplesLabel: string
    resultsTitle: string
    inspectorTitle: string
    statFiles: string
    statMismatches: string
    statDetected: string
    mismatchWarning: string
    extMatches: string
    trueFormat: string
    mimeType: string
    expectedExt: string
    magicBytes: string
    declaredExt: string
    jsonReportLabel: string
  }
> = {
  en: {
    dropTitle: 'Drop Files to Sniff True Magic Bytes',
    dropHint: 'Reads only the binary header locally in memory (first 64 KB) to identify true file formats even when extensions are missing or spoofed.',
    selectFiles: 'Select Files',
    clearAll: 'Clear',
    hexModeTitle: 'Or Paste Raw Hex Header Bytes',
    hexPlaceholder: 'e.g. 89 50 4E 47 0D 0A 1A 0A ...',
    sniffHexBtn: 'Identify Hex Bytes',
    samplesLabel: 'Quick Test Signatures:',
    resultsTitle: 'Detection Results',
    inspectorTitle: 'Header Hex & ASCII Byte Inspector',
    statFiles: 'Analyzed Files',
    statMismatches: 'Extension Mismatches',
    statDetected: 'Selected Format',
    mismatchWarning: 'Extension Mismatch!',
    extMatches: 'Extension Verified',
    trueFormat: 'Detected True Format',
    mimeType: 'True MIME Type',
    expectedExt: 'Expected Extensions',
    magicBytes: 'Matched Magic Bytes',
    declaredExt: 'Declared Extension',
    jsonReportLabel: 'JSON Inspection Report',
  },
  'zh-CN': {
    dropTitle: '拖入文件嗅探真实魔数字节（Magic Bytes）',
    dropHint: '仅在本地内存中读取文件头部字节（前 64 KB），无视被修改或丢失的后缀名，精准识别真实文件格式与伪装后缀。',
    selectFiles: '选择本地文件',
    clearAll: '清空',
    hexModeTitle: '或直接粘贴十六进制（Hex）文件头',
    hexPlaceholder: '例如：89 50 4E 47 0D 0A 1A 0A ...',
    sniffHexBtn: '解析 Hex 魔数',
    samplesLabel: '快捷样本测试：',
    resultsTitle: '文件真实格式识别结果',
    inspectorTitle: '文件头 Hex + ASCII 字节视图（高亮命中魔数）',
    statFiles: '已分析文件',
    statMismatches: '后缀异常/伪装',
    statDetected: '当前识别格式',
    mismatchWarning: '扩展名与真实格式不符！',
    extMatches: '扩展名校验一致',
    trueFormat: '识别真实格式',
    mimeType: '真实 MIME 类型',
    expectedExt: '标准扩展名',
    magicBytes: '命中魔数字节',
    declaredExt: '文件声明扩展名',
    jsonReportLabel: 'JSON 检测报告',
  },
  ja: {
    dropTitle: 'ファイルをドロップして真のマジックバイトを判定',
    dropHint: '先頭 64KB のみローカルメモリで読み込み、拡張子が欠落・偽装されていても真のフォーマットを特定します。',
    selectFiles: 'ファイルを選択',
    clearAll: 'クリア',
    hexModeTitle: 'または Hex ヘッダーバイトを貼り付け',
    hexPlaceholder: '例: 89 50 4E 47 0D 0A 1A 0A ...',
    sniffHexBtn: 'Hex バイトを判定',
    samplesLabel: 'サンプル署名:',
    resultsTitle: '判定結果一覧',
    inspectorTitle: '先頭バイト Hex & ASCII インスペクタ',
    statFiles: '解析ファイル',
    statMismatches: '拡張子不一致',
    statDetected: '選択中の形式',
    mismatchWarning: '拡張子不一致！',
    extMatches: '拡張子一致',
    trueFormat: '判定フォーマット',
    mimeType: '真の MIME タイプ',
    expectedExt: '推奨拡張子',
    magicBytes: '一致マジックバイト',
    declaredExt: '現在の拡張子',
    jsonReportLabel: 'JSON 解析レポート',
  },
}

export function FileMagicTypeDetectorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [analyzed, setAnalyzed] = useState<AnalyzedFile[]>(() => {
    const sample = HEX_SAMPLES[0]
    const bytes = parseHexInput(sample.hex)
    const det = detectMagic(bytes)
    return [
      {
        id: 'init-sample',
        name: sample.name,
        declaredExt: 'jpg',
        declaredMime: 'image/jpeg',
        size: bytes.length,
        headerBytes: bytes,
        detection: det,
        extMismatch: det.extensions.length > 0 && !det.extensions.includes('jpg'),
      },
    ]
  })
  const [selectedId, setSelectedId] = useState<string>('init-sample')
  const [hexInput, setHexInput] = useState('')
  const [dragging, setDragging] = useState(false)

  const inspectFiles = useCallback(async (fileList: FileList | File[]) => {
    const files = Array.from(fileList)
    if (files.length === 0) return

    const results: AnalyzedFile[] = []
    for (const file of files) {
      const slice = file.slice(0, 65536)
      const buf = new Uint8Array(await slice.arrayBuffer())
      const detection = detectMagic(buf)
      const extMatch = file.name.match(/\.([^.]+)$/)
      const declaredExt = extMatch ? extMatch[1].toLowerCase() : ''
      const extMismatch =
        declaredExt !== '' &&
        detection.extensions.length > 0 &&
        !detection.extensions.includes(declaredExt)

      results.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        declaredExt,
        declaredMime: file.type || 'unknown',
        size: file.size,
        headerBytes: buf.subarray(0, 128),
        detection,
        extMismatch,
      })
    }

    setAnalyzed((prev) => [...results, ...prev])
    setSelectedId(results[0].id)
  }, [])

  const inspectHexString = (hex: string, name = 'pasted-header.bin') => {
    const bytes = parseHexInput(hex)
    if (bytes.length === 0) return
    const detection = detectMagic(bytes)
    const extMatch = name.match(/\.([^.]+)$/)
    const declaredExt = extMatch ? extMatch[1].toLowerCase() : ''
    const extMismatch =
      declaredExt !== '' &&
      declaredExt !== 'bin' &&
      detection.extensions.length > 0 &&
      !detection.extensions.includes(declaredExt)

    const item: AnalyzedFile = {
      id: `hex-${Date.now()}`,
      name,
      declaredExt,
      declaredMime: 'application/octet-stream',
      size: bytes.length,
      headerBytes: bytes.subarray(0, 128),
      detection,
      extMismatch,
    }
    setAnalyzed((prev) => [item, ...prev])
    setSelectedId(item.id)
  }

  const selected = useMemo(
    () => analyzed.find((a) => a.id === selectedId) ?? analyzed[0] ?? null,
    [analyzed, selectedId],
  )

  const mismatchCount = useMemo(
    () => analyzed.filter((a) => a.extMismatch).length,
    [analyzed],
  )

  const hexRows = useMemo(() => {
    if (!selected) return []
    const bytes = selected.headerBytes.subarray(0, 96)
    const rows: Array<{ offset: number; bytes: number[] }> = []
    for (let offset = 0; offset < bytes.length; offset += 16) {
      rows.push({
        offset,
        bytes: Array.from(bytes.subarray(offset, offset + 16)),
      })
    }
    return rows
  }, [selected])

  const jsonReport = useMemo(() => {
    if (!selected) return ''
    return JSON.stringify(
      {
        filename: selected.name,
        sizeBytes: selected.size,
        declaredExtension: selected.declaredExt || null,
        detectedFormat: selected.detection.format,
        detectedMime: selected.detection.mime,
        expectedExtensions: selected.detection.extensions,
        extensionMismatch: selected.extMismatch,
        magicSignatureHex: selected.detection.magicHex,
        confidence: selected.detection.confidence,
      },
      null,
      2,
    )
  }, [selected])

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.statFiles} value={analyzed.length} />
        <StatTile label={copy.statMismatches} value={mismatchCount} />
        <StatTile
          label={copy.statDetected}
          value={selected ? selected.detection.category : '—'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.dropTitle}
          actions={
            analyzed.length > 0 ? (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAnalyzed([])
                  setSelectedId('')
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearAll}
              </ToolButton>
            ) : undefined
          }
        >
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              if (e.dataTransfer.files.length > 0) void inspectFiles(e.dataTransfer.files)
            }}
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[var(--pt-radius-input)] border border-dashed p-6 text-center transition-colors"
            style={{
              borderColor: dragging ? 'var(--pt-accent)' : 'var(--pt-border-strong)',
              background: dragging ? 'var(--pt-accent-soft)' : 'var(--pt-surface-alt)',
            }}
          >
            <FileSearch className="h-7 w-7 text-[var(--pt-accent)]" />
            <p className="text-xs text-[var(--pt-ink-soft)]">{copy.dropHint}</p>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              {copy.selectFiles}
            </ToolButton>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void inspectFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </div>
        </ToolPanel>

        <ToolPanel title={copy.hexModeTitle}>
          <div className="space-y-3">
            <ToolField label={copy.samplesLabel}>
              <div className="flex flex-wrap gap-1.5">
                {HEX_SAMPLES.map((s) => (
                  <ToolButton
                    key={s.label}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setHexInput(s.hex)
                      inspectHexString(s.hex, s.name)
                    }}
                  >
                    {s.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolTextarea
              rows={3}
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              placeholder={HEX_SAMPLES[0].hex}
              className="pt-mono text-xs"
            />
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => inspectHexString(hexInput)}
            >
              {copy.sniffHexBtn}
            </ToolButton>
          </div>
        </ToolPanel>
      </div>

      {analyzed.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
          <ToolPanel title={copy.resultsTitle}>
            <div className="space-y-2">
              {analyzed.map((item) => {
                const active = selected?.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-[var(--pt-radius-input)] border p-3 text-left transition-colors"
                    style={{
                      borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                      background: active ? 'var(--pt-surface-elevated)' : 'var(--pt-surface-alt)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                        {item.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--pt-ink-soft)]">
                        {item.detection.format}
                      </div>
                      <div className="pt-mono mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                        {item.detection.mime} · {item.size.toLocaleString()} B
                      </div>
                    </div>
                    {item.extMismatch ? (
                      <ToolBadge tone="accent">
                        <AlertTriangle className="h-3 w-3" />
                      </ToolBadge>
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    )}
                  </button>
                )
              })}
            </div>
          </ToolPanel>

          {selected && (
            <ToolPanel
              title={copy.inspectorTitle}
              actions={<CopyButton value={selected.detection.magicHex} />}
            >
              <div className="space-y-3.5">
                {selected.extMismatch ? (
                  <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)] bg-[var(--pt-accent-soft)] px-3 py-2 text-xs font-medium text-[var(--pt-danger)]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      {copy.mismatchWarning} (.{selected.declaredExt} ≠{' '}
                      {selected.detection.extensions.map((e) => `.${e}`).join(' / ')})
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-success)]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>{copy.extMatches}</span>
                  </div>
                )}

                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-lg bg-[var(--pt-surface-alt)] p-2.5">
                    <div className="text-xs text-[var(--pt-ink-muted)]">{copy.trueFormat}</div>
                    <div className="mt-0.5 font-semibold text-[var(--pt-ink)]">
                      {selected.detection.format}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--pt-surface-alt)] p-2.5">
                    <div className="text-xs text-[var(--pt-ink-muted)]">{copy.mimeType}</div>
                    <div className="pt-mono mt-0.5 font-medium text-[var(--pt-ink)]">
                      {selected.detection.mime}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--pt-surface-alt)] p-2.5">
                    <div className="text-xs text-[var(--pt-ink-muted)]">{copy.magicBytes}</div>
                    <div className="pt-mono mt-0.5 font-semibold text-[var(--pt-accent)]">
                      {selected.detection.magicHex || '—'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--pt-surface-alt)] p-2.5">
                    <div className="text-xs text-[var(--pt-ink-muted)]">{copy.expectedExt}</div>
                    <div className="pt-mono mt-0.5 text-[var(--pt-ink)]">
                      {selected.detection.extensions.length > 0
                        ? selected.detection.extensions.map((e) => (e ? `.${e}` : '(none)')).join(', ')
                        : '—'}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                  <div className="pt-mono space-y-1 text-xs leading-relaxed">
                    {hexRows.map((row) => (
                      <div key={row.offset} className="flex items-center gap-3 whitespace-nowrap">
                        <span className="w-10 text-[var(--pt-ink-muted)]">
                          {row.offset.toString(16).padStart(4, '0')}
                        </span>
                        <div className="flex gap-1">
                          {row.bytes.map((b, idx) => {
                            const abs = row.offset + idx
                            const hit =
                              selected.detection.matchedLength > 0 &&
                              abs >= selected.detection.matchedOffset &&
                              abs < selected.detection.matchedOffset + selected.detection.matchedLength
                            return (
                              <span
                                key={idx}
                                className="rounded px-0.5"
                                style={{
                                  background: hit ? 'var(--pt-accent)' : 'transparent',
                                  color: hit ? 'var(--pt-accent-ink)' : 'var(--pt-ink)',
                                }}
                              >
                                {b.toString(16).padStart(2, '0').toUpperCase()}
                              </span>
                            )
                          })}
                        </div>
                        <span className="ml-auto text-[var(--pt-ink-muted)]">
                          {row.bytes
                            .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
                            .join('')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--pt-ink-muted)]">
                    {copy.jsonReportLabel}
                  </div>
                  <CodeOutput value={jsonReport} className="max-h-[180px]" />
                </div>
              </div>
            </ToolPanel>
          )}
        </div>
      )}
    </div>
  )
}
