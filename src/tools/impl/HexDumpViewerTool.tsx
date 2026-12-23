import { Binary, FileUp, Search, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type InputMode = 'utf8' | 'hex' | 'base64' | 'file'
type ExportFormat = 'xxd' | 'c' | 'js' | 'rust' | 'python'

const MAX_INSPECT_BYTES = 65536 // 64 KiB cap for smooth browser table rendering
const PAGE_ROWS = 32

interface MagicSignature {
  name: string
  mime: string
  match: (b: Uint8Array) => boolean
}

const MAGIC_SIGNATURES: MagicSignature[] = [
  { name: 'PNG Image', mime: 'image/png', match: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { name: 'JPEG Image', mime: 'image/jpeg', match: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { name: 'GIF Image', mime: 'image/gif', match: (b) => b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 },
  { name: 'WebP Image', mime: 'image/webp', match: (b) => b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
  { name: 'PDF Document', mime: 'application/pdf', match: (b) => b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
  { name: 'ZIP / DOCX / JAR', mime: 'application/zip', match: (b) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) },
  { name: 'GZIP Archive', mime: 'application/gzip', match: (b) => b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b },
  { name: 'ELF Binary', mime: 'application/x-elf', match: (b) => b.length >= 4 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46 },
  { name: 'WebAssembly (WASM)', mime: 'application/wasm', match: (b) => b.length >= 4 && b[0] === 0x00 && b[1] === 0x61 && b[2] === 0x73 && b[3] === 0x6d },
  { name: 'SQLite 3 Database', mime: 'application/vnd.sqlite3', match: (b) => b.length >= 16 && b[0] === 0x53 && b[1] === 0x51 && b[2] === 0x4c && b[3] === 0x69 && b[4] === 0x74 && b[5] === 0x65 },
  { name: 'Windows PE / MZ', mime: 'application/x-msdownload', match: (b) => b.length >= 2 && b[0] === 0x4d && b[1] === 0x5a },
  { name: 'UTF-8 BOM Text', mime: 'text/plain', match: (b) => b.length >= 3 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf },
]

const SAMPLES: Array<{ id: string; label: string; mode: InputMode; value: string }> = [
  {
    id: 'png',
    label: 'PNG Header',
    mode: 'hex',
    value: '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52 00 00 01 00 00 00 01 00 08 06 00 00 00 5C 72 A8 66',
  },
  {
    id: 'elf',
    label: 'ELF64 Header',
    mode: 'hex',
    value: '7F 45 4C 46 02 01 01 00 00 00 00 00 00 00 00 00 03 00 3E 00 01 00 00 00 60 10 00 00 00 00 00 00',
  },
  {
    id: 'wasm',
    label: 'WASM Module',
    mode: 'hex',
    value: '00 61 73 6D 01 00 00 00 01 07 01 60 02 7F 7F 01 7F 03 02 01 00 07 07 01 03 61 64 64 00 00 0A 09 01 07 00 20 00 20 01 6A 0B',
  },
  {
    id: 'utf8',
    label: 'UTF-8 & Emoji',
    mode: 'utf8',
    value: 'PaneTool Hex Dump 🚀\n本地二进制查看器 / ローカル解析 0xCAFEBABE',
  },
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    sourceMode: string
    modeUtf8: string
    modeHex: string
    modeBase64: string
    modeFile: string
    pickFile: string
    clearFile: string
    bytesPerRow: string
    uppercase: string
    searchLabel: string
    searchPlaceholder: string
    searchMatches: string
    statSize: string
    statSignature: string
    statPrintable: string
    statEntropy: string
    dumpTitle: string
    dumpHint: string
    inspectorTitle: string
    inspectorEyebrow: string
    selectedOffset: string
    binaryBits: string
    littleEndian: string
    bigEndian: string
    exportTitle: string
    exportFormat: string
    pageLabel: string
    prev: string
    next: string
    truncatedNote: string
    unknownBin: string
    textLikely: string
  }
> = {
  en: {
    eyebrow: 'Low-Level Binary Inspector',
    title: 'Hex Dump & Binary File Viewer (xxd)',
    sourceMode: 'Input Source',
    modeUtf8: 'UTF-8 Text',
    modeHex: 'Hex Bytes',
    modeBase64: 'Base64',
    modeFile: 'Local File',
    pickFile: 'Choose / Drop Any File',
    clearFile: 'Clear',
    bytesPerRow: 'Bytes / Row',
    uppercase: 'Uppercase Hex',
    searchLabel: 'Find Hex or ASCII',
    searchPlaceholder: 'e.g. 89 50 4E or IHDR',
    searchMatches: 'matches',
    statSize: 'Inspected Size',
    statSignature: 'Magic Signature',
    statPrintable: 'Printable ASCII',
    statEntropy: 'Shannon Entropy',
    dumpTitle: 'Offset · Hex · ASCII View',
    dumpHint: 'Click any byte cell to decode integers, floats, and bit flags at that offset.',
    inspectorTitle: 'Byte Data Inspector',
    inspectorEyebrow: 'Multi-Type Cursor Decoder',
    selectedOffset: 'Cursor Offset',
    binaryBits: '8-Bit Binary',
    littleEndian: 'Little-Endian',
    bigEndian: 'Big-Endian',
    exportTitle: 'Code & Dump Export',
    exportFormat: 'Export Format',
    pageLabel: 'Page',
    prev: 'Prev',
    next: 'Next',
    truncatedNote: 'Showing first 64 KiB of the local file for instant interactive inspection.',
    unknownBin: 'Raw Binary / Unknown',
    textLikely: 'UTF-8 / ASCII Text',
  },
  'zh-CN': {
    eyebrow: '底层字节与二进制剖析',
    title: '十六进制文件查看器与二进制转储 (Hex Dump)',
    sourceMode: '数据来源',
    modeUtf8: 'UTF-8 文本',
    modeHex: '十六进制字节',
    modeBase64: 'Base64 字符串',
    modeFile: '本地文件',
    pickFile: '选择或拖放任意本地文件',
    clearFile: '清除',
    bytesPerRow: '每行字节数',
    uppercase: '大写十六进制',
    searchLabel: '搜索字节序列或 ASCII',
    searchPlaceholder: '如 89 50 4E 或 IHDR',
    searchMatches: '处匹配',
    statSize: '当前剖析体积',
    statSignature: '魔数类型识别',
    statPrintable: '可打印 ASCII 占比',
    statEntropy: '香农信息熵 (bits/B)',
    dumpTitle: '偏移量 · 十六进制 · ASCII 视图',
    dumpHint: '点击任意字节即可实时解码该偏移处的大小端整数、浮点数与二进制位。',
    inspectorTitle: '字节数据解码器',
    inspectorEyebrow: '多类型光标剖析',
    selectedOffset: '当前偏移量',
    binaryBits: '8 位二进制',
    littleEndian: '小端序 (LE)',
    bigEndian: '大端序 (BE)',
    exportTitle: '转储与代码数组导出',
    exportFormat: '导出格式',
    pageLabel: '分页',
    prev: '上一页',
    next: '下一页',
    truncatedNote: '为保证交互流畅，超大文件仅截取前 64 KiB 字节进行本地查看。',
    unknownBin: '原始二进制 / 未知格式',
    textLikely: '纯文本 (UTF-8 / ASCII)',
  },
  ja: {
    eyebrow: 'バイナリ・低レベル解析',
    title: 'Hex ダンプ・バイナリファイルビューア (xxd)',
    sourceMode: '入力ソース',
    modeUtf8: 'UTF-8 テキスト',
    modeHex: '16進バイト列',
    modeBase64: 'Base64',
    modeFile: 'ローカルファイル',
    pickFile: 'ファイルを選択 / ドロップ',
    clearFile: 'クリア',
    bytesPerRow: '1行のバイト数',
    uppercase: '大文字 Hex',
    searchLabel: 'Hex / ASCII 検索',
    searchPlaceholder: '例: 89 50 4E または IHDR',
    searchMatches: '件一致',
    statSize: '解析サイズ',
    statSignature: 'マジックナンバー判定',
    statPrintable: '表示可能 ASCII 率',
    statEntropy: 'シャノンエントロピー',
    dumpTitle: 'オフセット · Hex · ASCII ビュー',
    dumpHint: '任意のバイトをクリックすると、その位置の整数・浮動小数点・ビット列をデコードします。',
    inspectorTitle: 'バイトデータインスペクタ',
    inspectorEyebrow: 'カーソル位置デコーダ',
    selectedOffset: '選択オフセット',
    binaryBits: '8ビット 2進数',
    littleEndian: 'リトルエンディアン',
    bigEndian: 'ビッグエンディアン',
    exportTitle: 'ダンプ・コード配列エクスポート',
    exportFormat: '出力形式',
    pageLabel: 'ページ',
    prev: '前へ',
    next: '次へ',
    truncatedNote: '高速な操作のため、大きいファイルは先頭 64 KiB のみを表示しています。',
    unknownBin: 'バイナリ / 不明形式',
    textLikely: 'UTF-8 / ASCII テキスト',
  },
}

function parseHexBytes(input: string): Uint8Array {
  const cleaned = input.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  if (cleaned.length % 2 !== 0) throw new Error('Hex input has an odd number of hex digits.')
  const out = new Uint8Array(cleaned.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function parseBase64Bytes(input: string): Uint8Array {
  const cleaned = input.replace(/\s+/g, '')
  if (!cleaned) return new Uint8Array(0)
  const bin = atob(cleaned)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function formatHexByte(b: number, upper: boolean): string {
  const s = b.toString(16).padStart(2, '0')
  return upper ? s.toUpperCase() : s
}

function formatOffset(offset: number, upper: boolean): string {
  const s = offset.toString(16).padStart(8, '0')
  return upper ? s.toUpperCase() : s
}

function asciiChar(b: number): string {
  return b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.'
}

function computeEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0
  const freq = new Uint32Array(256)
  for (let i = 0; i < bytes.length; i++) freq[bytes[i]]++
  let h = 0
  const n = bytes.length
  for (let i = 0; i < 256; i++) {
    if (freq[i] === 0) continue
    const p = freq[i] / n
    h -= p * Math.log2(p)
  }
  return h
}

function findPatternMatches(bytes: Uint8Array, query: string): Set<number> {
  const matched = new Set<number>()
  const trimmed = query.trim()
  if (!trimmed || bytes.length === 0) return matched

  // Try hex pattern if input looks like hex bytes (e.g. "89 50 4e" or "0x89 0x50")
  const hexTokens = trimmed.replace(/0x/gi, '').split(/[\s,]+/).filter(Boolean)
  const looksHex =
    hexTokens.length > 0 &&
    hexTokens.every((t) => /^[0-9a-fA-F]{2}$/.test(t)) &&
    (hexTokens.length >= 2 || /^0x/i.test(trimmed))

  const pattern = looksHex
    ? new Uint8Array(hexTokens.map((t) => parseInt(t, 16)))
    : new TextEncoder().encode(trimmed)

  if (pattern.length === 0 || pattern.length > bytes.length) return matched

  for (let i = 0; i <= bytes.length - pattern.length; i++) {
    let ok = true
    for (let j = 0; j < pattern.length; j++) {
      if (bytes[i + j] !== pattern[j]) {
        ok = false
        break
      }
    }
    if (ok) {
      for (let j = 0; j < pattern.length; j++) matched.add(i + j)
    }
  }
  return matched
}

function buildExportString(bytes: Uint8Array, format: ExportFormat, rowWidth: number, upper: boolean): string {
  if (bytes.length === 0) return ''

  if (format === 'xxd') {
    const lines: string[] = []
    for (let off = 0; off < bytes.length; off += rowWidth) {
      const chunk = bytes.subarray(off, Math.min(bytes.length, off + rowWidth))
      const hexParts: string[] = []
      let ascii = ''
      for (let i = 0; i < rowWidth; i++) {
        if (i < chunk.length) {
          hexParts.push(formatHexByte(chunk[i], upper))
          ascii += asciiChar(chunk[i])
        } else {
          hexParts.push('  ')
        }
      }
      lines.push(`${formatOffset(off, upper)}: ${hexParts.join(' ')}  |${ascii}|`)
    }
    return lines.join('\n')
  }

  const hexList = Array.from(bytes, (b) => `0x${formatHexByte(b, upper)}`)
  const grouped: string[] = []
  for (let i = 0; i < hexList.length; i += 12) {
    grouped.push('  ' + hexList.slice(i, i + 12).join(', '))
  }

  if (format === 'c') {
    return `const unsigned char data[${bytes.length}] = {\n${grouped.join(',\n')}\n};`
  }
  if (format === 'js') {
    return `const bytes = new Uint8Array([\n${grouped.join(',\n')}\n]);`
  }
  if (format === 'rust') {
    return `const DATA: [u8; ${bytes.length}] = [\n${grouped.join(',\n')}\n];`
  }
  const pyHex = Array.from(bytes, (b) => `\\x${formatHexByte(b, false)}`).join('')
  return `data = b"${pyHex}"`
}

export function HexDumpViewerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [mode, setMode] = useState<InputMode>('hex')
  const [textInput, setTextInput] = useState('')
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null)
  const [fileMeta, setFileMeta] = useState<{ name: string; totalSize: number } | null>(null)
  const [rowWidth, setRowWidth] = useState<8 | 16 | 24>(16)
  const [uppercase, setUppercase] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedOffset, setSelectedOffset] = useState(0)
  const [page, setPage] = useState(0)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('xxd')

  const { bytes, parseError } = useMemo(() => {
    try {
      if (mode === 'file') {
        return { bytes: fileBytes ?? new Uint8Array(0), parseError: null }
      }
      if (mode === 'utf8') {
        return { bytes: new TextEncoder().encode(textInput).subarray(0, MAX_INSPECT_BYTES), parseError: null }
      }
      if (mode === 'hex') {
        return { bytes: parseHexBytes(textInput).subarray(0, MAX_INSPECT_BYTES), parseError: null }
      }
      return { bytes: parseBase64Bytes(textInput).subarray(0, MAX_INSPECT_BYTES), parseError: null }
    } catch (err) {
      return {
        bytes: new Uint8Array(0),
        parseError: err instanceof Error ? err.message : String(err),
      }
    }
  }, [mode, textInput, fileBytes])

  const stats = useMemo(() => {
    const magic = MAGIC_SIGNATURES.find((sig) => sig.match(bytes))
    let printable = 0
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i]
      if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d) printable++
    }
    const printablePct = bytes.length > 0 ? Math.round((printable / bytes.length) * 100) : 0
    const signatureLabel = magic
      ? magic.name
      : printablePct >= 90 && bytes.length > 0
        ? copy.textLikely
        : copy.unknownBin
    return {
      signatureLabel,
      mime: magic?.mime ?? 'application/octet-stream',
      printablePct,
      entropy: computeEntropy(bytes).toFixed(2),
    }
  }, [bytes, copy.textLikely, copy.unknownBin])

  const matchedOffsets = useMemo(() => findPatternMatches(bytes, searchQuery), [bytes, searchQuery])

  const totalRows = Math.ceil(bytes.length / rowWidth)
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_ROWS))
  const safePage = Math.min(page, totalPages - 1)
  const startRow = safePage * PAGE_ROWS
  const endRow = Math.min(totalRows, startRow + PAGE_ROWS)

  const clampedCursor = bytes.length > 0 ? Math.min(selectedOffset, bytes.length - 1) : 0

  const decodedCursor = useMemo(() => {
    if (bytes.length === 0) return null
    const off = clampedCursor
    const rem = bytes.length - off
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const u8 = dv.getUint8(off)
    const i8 = dv.getInt8(off)
    const u16LE = rem >= 2 ? dv.getUint16(off, true) : null
    const u16BE = rem >= 2 ? dv.getUint16(off, false) : null
    const i16LE = rem >= 2 ? dv.getInt16(off, true) : null
    const i16BE = rem >= 2 ? dv.getInt16(off, false) : null
    const u32LE = rem >= 4 ? dv.getUint32(off, true) : null
    const u32BE = rem >= 4 ? dv.getUint32(off, false) : null
    const i32LE = rem >= 4 ? dv.getInt32(off, true) : null
    const i32BE = rem >= 4 ? dv.getInt32(off, false) : null
    const f32LE = rem >= 4 ? dv.getFloat32(off, true) : null
    const f32BE = rem >= 4 ? dv.getFloat32(off, false) : null
    const f64LE = rem >= 8 ? dv.getFloat64(off, true) : null
    const f64BE = rem >= 8 ? dv.getFloat64(off, false) : null
    return {
      offset: off,
      hex: `0x${formatHexByte(u8, uppercase)}`,
      bin: u8.toString(2).padStart(8, '0'),
      ascii: u8 >= 0x20 && u8 <= 0x7e ? `'${String.fromCharCode(u8)}'` : 'non-printable',
      u8,
      i8,
      u16LE,
      u16BE,
      i16LE,
      i16BE,
      u32LE,
      u32BE,
      i32LE,
      i32BE,
      f32LE,
      f32BE,
      f64LE,
      f64BE,
    }
  }, [bytes, clampedCursor, uppercase])

  const exportedText = useMemo(
    () => buildExportString(bytes, exportFormat, rowWidth, uppercase),
    [bytes, exportFormat, rowWidth, uppercase],
  )

  const handleFileLoad = async (file: File | undefined) => {
    if (!file) return
    const slice = file.slice(0, MAX_INSPECT_BYTES)
    const buf = await slice.arrayBuffer()
    setFileBytes(new Uint8Array(buf))
    setFileMeta({ name: file.name, totalSize: file.size })
    setMode('file')
    setSelectedOffset(0)
    setPage(0)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {SAMPLES.map((s) => (
              <ToolButton
                key={s.id}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMode(s.mode)
                  setTextInput(s.value)
                  setSelectedOffset(0)
                  setPage(0)
                }}
              >
                {s.label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['hex', copy.modeHex],
              ['utf8', copy.modeUtf8],
              ['base64', copy.modeBase64],
              ['file', copy.modeFile],
            ] as const
          ).map(([m, label]) => (
            <ToolButton
              key={m}
              variant={mode === m ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setMode(m)
                setPage(0)
              }}
            >
              {label}
            </ToolButton>
          ))}
        </div>

        <div className="mt-3">
          {mode === 'file' ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                void handleFileLoad(e.dataTransfer.files[0])
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-[var(--pt-radius-input)] border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
            >
              <FileUp className="h-6 w-6 text-[var(--pt-accent)]" />
              <div className="text-xs font-medium text-[var(--pt-ink)]">
                {fileMeta
                  ? `${fileMeta.name} (${fileMeta.totalSize.toLocaleString()} bytes)`
                  : copy.pickFile}
              </div>
              {fileMeta && fileMeta.totalSize > MAX_INSPECT_BYTES && (
                <div className="text-xs text-[var(--pt-ink-muted)]">{copy.truncatedNote}</div>
              )}
              <div className="flex gap-2">
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {copy.pickFile}
                </ToolButton>
                {fileMeta && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFileBytes(null)
                      setFileMeta(null)
                      if (fileInputRef.current) fileInputRef.current.value = ''
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.clearFile}</span>
                  </ToolButton>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => void handleFileLoad(e.target.files?.[0])}
              />
            </div>
          ) : (
            <ToolTextarea
              rows={3}
              className="pt-mono text-xs"
              value={textInput}
              placeholder={
                mode === 'utf8'
                  ? SAMPLES[3].value
                  : mode === 'base64'
                    ? 'iVBORw0KGgoAAAANSUhEUg=='
                    : SAMPLES[0].value
              }
              onChange={(e) => {
                setTextInput(e.target.value)
                setSelectedOffset(0)
                setPage(0)
              }}
            />
          )}
          {parseError && <div className="mt-2 text-xs text-[var(--pt-danger)]">{parseError}</div>}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <ToolField label={copy.bytesPerRow}>
            <ToolSelect
              value={String(rowWidth)}
              onChange={(e) => {
                setRowWidth(Number(e.target.value) as 8 | 16 | 24)
                setPage(0)
              }}
            >
              <option value="8">8 bytes / row</option>
              <option value="16">16 bytes / row (xxd)</option>
              <option value="24">24 bytes / row</option>
            </ToolSelect>
          </ToolField>

          <ToolField
            label={copy.searchLabel}
            hint={
              searchQuery.trim()
                ? `${matchedOffsets.size} bytes ${copy.searchMatches}`
                : undefined
            }
            className="md:col-span-2"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
              <ToolInput
                className="w-full pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
              />
            </div>
          </ToolField>

          <div className="flex items-end pb-1">
            <ToolToggle checked={uppercase} onChange={setUppercase} label={copy.uppercase} />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <StatTile
            label={copy.statSize}
            value={`${bytes.length.toLocaleString()} B`}
            sub={`0x${bytes.length.toString(16).toUpperCase()}`}
          />
          <StatTile label={copy.statSignature} value={stats.signatureLabel} sub={stats.mime} />
          <StatTile label={copy.statPrintable} value={`${stats.printablePct}%`} />
          <StatTile label={copy.statEntropy} value={stats.entropy} sub="0.00 – 8.00" />
        </div>
      </ToolPanel>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ToolPanel
          title={copy.dumpTitle}
          eyebrow={copy.dumpHint}
          className="xl:col-span-2"
          actions={
            totalPages > 1 && (
              <div className="flex items-center gap-1.5 text-xs">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  {copy.prev}
                </ToolButton>
                <span className="pt-mono text-[var(--pt-ink-muted)]">
                  {copy.pageLabel} {safePage + 1}/{totalPages}
                </span>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  {copy.next}
                </ToolButton>
              </div>
            )
          }
        >
          <div className="overflow-x-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 pt-mono text-xs leading-6">
            {bytes.length === 0 ? (
              <div className="py-8 text-center text-[var(--pt-ink-muted)]">—</div>
            ) : (
              <div className="min-w-max space-y-0.5">
                {Array.from({ length: endRow - startRow }, (_, idx) => {
                  const rowIndex = startRow + idx
                  const rowOffset = rowIndex * rowWidth
                  return (
                    <div key={rowOffset} className="flex items-center gap-3">
                      <span className="select-none text-[var(--pt-ink-muted)]">
                        {formatOffset(rowOffset, uppercase)}
                      </span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: rowWidth }, (__, col) => {
                          const abs = rowOffset + col
                          if (abs >= bytes.length) {
                            return (
                              <span key={col} className="inline-block w-5 text-center opacity-0">
                                00
                              </span>
                            )
                          }
                          const isSelected = abs === clampedCursor
                          const isMatch = matchedOffsets.has(abs)
                          const isNull = bytes[abs] === 0
                          return (
                            <button
                              key={col}
                              type="button"
                              onClick={() => setSelectedOffset(abs)}
                              className={[
                                'inline-block w-5 cursor-pointer rounded px-0.5 text-center transition-colors',
                                col === 7 && rowWidth === 16 ? 'mr-1.5' : '',
                                isSelected
                                  ? 'bg-[var(--pt-accent)] font-bold text-[var(--pt-accent-ink)]'
                                  : isMatch
                                    ? 'bg-[var(--pt-accent-2)] font-semibold text-[var(--pt-accent-2-ink)]'
                                    : isNull
                                      ? 'text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-elevated)]'
                                      : 'text-[var(--pt-ink)] hover:bg-[var(--pt-surface-elevated)]',
                              ].join(' ')}
                            >
                              {formatHexByte(bytes[abs], uppercase)}
                            </button>
                          )
                        })}
                      </div>
                      <div className="border-l border-[var(--pt-border)] pl-3 tracking-wider">
                        {Array.from({ length: Math.min(rowWidth, bytes.length - rowOffset) }, (__, col) => {
                          const abs = rowOffset + col
                          const isSelected = abs === clampedCursor
                          const isMatch = matchedOffsets.has(abs)
                          return (
                            <span
                              key={col}
                              onClick={() => setSelectedOffset(abs)}
                              className={[
                                'cursor-pointer',
                                isSelected
                                  ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : isMatch
                                    ? 'bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]'
                                    : bytes[abs] >= 0x20 && bytes[abs] <= 0x7e
                                      ? 'text-[var(--pt-ink)]'
                                      : 'text-[var(--pt-ink-muted)]',
                              ].join(' ')}
                            >
                              {asciiChar(bytes[abs])}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </ToolPanel>

        <ToolPanel title={copy.inspectorTitle} eyebrow={copy.inspectorEyebrow}>
          {decodedCursor ? (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
                <div>
                  <div className="pt-label">{copy.selectedOffset}</div>
                  <div className="pt-mono mt-0.5 font-bold text-[var(--pt-ink)]">
                    0x{formatOffset(decodedCursor.offset, uppercase)} ({decodedCursor.offset})
                  </div>
                </div>
                <ToolBadge tone="accent">
                  <Binary className="h-3 w-3" />
                  {decodedCursor.hex}
                </ToolBadge>
              </div>

              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="pt-label">{copy.binaryBits}</span>
                  <span className="pt-mono text-[var(--pt-ink-muted)]">{decodedCursor.ascii}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-8 gap-1 text-center pt-mono font-bold">
                  {decodedCursor.bin.split('').map((bit, i) => (
                    <span
                      key={i}
                      className={
                        bit === '1'
                          ? 'rounded bg-[var(--pt-accent)] py-0.5 text-[var(--pt-accent-ink)]'
                          : 'rounded bg-[var(--pt-surface)] py-0.5 text-[var(--pt-ink-muted)]'
                      }
                    >
                      {bit}
                    </span>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-[var(--pt-radius-input)] border border-[var(--pt-border)]">
                <table className="w-full text-left pt-mono text-xs">
                  <thead className="bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]">
                    <tr>
                      <th className="px-2.5 py-1.5">Type</th>
                      <th className="px-2.5 py-1.5">{copy.littleEndian}</th>
                      <th className="px-2.5 py-1.5">{copy.bigEndian}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">UInt8 / Int8</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]" colSpan={2}>
                        {decodedCursor.u8} / {decodedCursor.i8}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">UInt16</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.u16LE ?? '—'}</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.u16BE ?? '—'}</td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">Int16</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.i16LE ?? '—'}</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.i16BE ?? '—'}</td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">UInt32</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.u32LE ?? '—'}</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.u32BE ?? '—'}</td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">Int32</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.i32LE ?? '—'}</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">{decodedCursor.i32BE ?? '—'}</td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">Float32</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">
                        {decodedCursor.f32LE !== null ? Number(decodedCursor.f32LE.toPrecision(6)) : '—'}
                      </td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">
                        {decodedCursor.f32BE !== null ? Number(decodedCursor.f32BE.toPrecision(6)) : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">Float64</td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">
                        {decodedCursor.f64LE !== null ? Number(decodedCursor.f64LE.toPrecision(6)) : '—'}
                      </td>
                      <td className="px-2.5 py-1.5 text-[var(--pt-ink)]">
                        {decodedCursor.f64BE !== null ? Number(decodedCursor.f64BE.toPrecision(6)) : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">—</div>
          )}
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.exportTitle}
        eyebrow="xxd / C / JS / Rust / Python"
        actions={
          <div className="flex items-center gap-2">
            <ToolSelect
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              className="py-1 text-xs"
            >
              <option value="xxd">xxd Text Dump</option>
              <option value="c">C unsigned char[]</option>
              <option value="js">JS Uint8Array</option>
              <option value="rust">Rust [u8; N]</option>
              <option value="python">Python bytes</option>
            </ToolSelect>
            <CopyButton value={exportedText} />
          </div>
        }
      >
        <CodeOutput value={exportedText} copyable={false} className="max-h-64 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
