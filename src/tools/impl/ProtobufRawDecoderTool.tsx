import {
  AlertCircle,
  Binary,
  ChevronDown,
  ChevronRight,
  Code2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type WireType = 0 | 1 | 2 | 5
type InputEncoding = 'auto' | 'hex' | 'base64'

interface DecodedField {
  fieldNumber: number
  wireType: WireType
  byteOffset: number
  byteLength: number
  rawHex: string
  // WireType 0 (varint)
  varintBigInt?: bigint
  sint64?: bigint
  int64Signed?: bigint
  // WireType 1 (64-bit)
  fixed64Hex?: string
  fixed64Uint?: bigint
  fixed64Double?: number
  // WireType 5 (32-bit)
  fixed32Hex?: string
  fixed32Uint?: number
  fixed32Int?: number
  fixed32Float?: number
  // WireType 2 (length-delimited)
  utf8String?: string
  isPrintableUtf8?: boolean
  packedVarints?: bigint[]
  nestedFields?: DecodedField[]
}

const WIRE_TYPE_NAMES: Record<WireType, string> = {
  0: 'Varint',
  1: '64-bit',
  2: 'Length-Delimited',
  5: '32-bit',
}

// Pre-encoded rich Protobuf message:
// field 1 (varint): 10042
// field 2 (string): "panetool.dev"
// field 3 (nested message): { 1: "grpc-v3", 2: 200, 3: 1 (bool) }
// field 4 (packed varints): [10, 20, 30, 42]
// field 5 (fixed64 double): 99.95
// field 6 (fixed32 float): 3.14
const SAMPLE_HEX =
  '08 ba 4e 12 0c 70 61 6e 65 74 6f 6f 6c 2e 64 65 76 1a 0e 0a 07 67 72 70 63 2d 76 33 10 c8 01 18 01 22 04 0a 14 1e 2a 29 cd cc cc cc cc fc 58 40 35 c3 f5 48 40'

function bytesToHex(bytes: Uint8Array, spaced = true): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(spaced ? ' ' : '')
}

function parseInputBytes(
  raw: string,
  encoding: InputEncoding,
): { bytes: Uint8Array; detected: 'hex' | 'base64'; error?: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { bytes: new Uint8Array(), detected: 'hex' }

  const strippedHex = trimmed
    .replace(/0x/gi, '')
    .replace(/\\x/gi, '')
    .replace(/[\s,:-]+/g, '')

  const looksLikeHex = strippedHex.length >= 2 && strippedHex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(strippedHex)
  const useHex = encoding === 'hex' || (encoding === 'auto' && looksLikeHex)

  if (useHex) {
    if (!/^[0-9a-fA-F]*$/.test(strippedHex) || strippedHex.length % 2 !== 0) {
      return { bytes: new Uint8Array(), detected: 'hex', error: 'Invalid hex input (must contain an even number of 0-9/A-F digits).' }
    }
    const out = new Uint8Array(strippedHex.length / 2)
    for (let i = 0; i < out.length; i++) {
      out[i] = Number.parseInt(strippedHex.slice(i * 2, i * 2 + 2), 16)
    }
    return { bytes: out, detected: 'hex' }
  }

  try {
    const cleanB64 = trimmed.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
    const padded = cleanB64 + '='.repeat((4 - (cleanB64.length % 4)) % 4)
    const bin = atob(padded)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return { bytes: out, detected: 'base64' }
  } catch {
    return { bytes: new Uint8Array(), detected: 'base64', error: 'Invalid Base64 or Hex payload.' }
  }
}

function readVarint(bytes: Uint8Array, offset: number): { value: bigint; nextOffset: number } {
  let result = 0n
  let shift = 0n
  let pos = offset
  while (pos < bytes.length) {
    const b = bytes[pos++]
    if (shift === 63n && b > 0x01) {
      throw new Error(`Varint overflow at byte ${offset}`)
    }
    result |= BigInt(b & 0x7f) << shift
    if ((b & 0x80) === 0) {
      return { value: result, nextOffset: pos }
    }
    shift += 7n
    if (shift > 63n) throw new Error(`Varint overflow at byte ${offset}`)
  }
  throw new Error(`Truncated varint at byte ${offset}`)
}

function zigzagDecode(n: bigint): bigint {
  return (n >> 1n) ^ -(n & 1n)
}

function toSigned64(n: bigint): bigint {
  const mask = (1n << 64n) - 1n
  const v = n & mask
  return v >= 1n << 63n ? v - (1n << 64n) : v
}

function tryUtf8Printable(slice: Uint8Array): { text?: string; printable: boolean } {
  if (slice.length === 0) return { text: '', printable: true }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(slice)
    let printableChars = 0
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i)
      if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
        printableChars++
      }
    }
    const printable = text.length > 0 && printableChars / text.length >= 0.92
    return { text, printable }
  } catch {
    return { printable: false }
  }
}

function tryDecodePackedVarints(slice: Uint8Array): bigint[] | undefined {
  if (slice.length < 2 || slice.length > 512) return undefined
  const out: bigint[] = []
  let pos = 0
  try {
    while (pos < slice.length) {
      const { value, nextOffset } = readVarint(slice, pos)
      out.push(value)
      pos = nextOffset
    }
    return out.length >= 2 ? out : undefined
  } catch {
    return undefined
  }
}

function decodeProtobufMessage(
  bytes: Uint8Array,
  baseOffset = 0,
  depth = 0,
): { fields: DecodedField[]; error?: string } {
  if (depth > 8) return { fields: [], error: 'Max nesting depth exceeded' }
  const fields: DecodedField[] = []
  let pos = 0

  try {
    while (pos < bytes.length) {
      const start = pos
      const tag = readVarint(bytes, pos)
      pos = tag.nextOffset
      const wireTypeNum = Number(tag.value & 7n)
      const fieldNumber = Number(tag.value >> 3n)

      if (fieldNumber <= 0 || fieldNumber > 536870911) {
        throw new Error(`Invalid field number ${fieldNumber} at byte ${baseOffset + start}`)
      }
      if (wireTypeNum !== 0 && wireTypeNum !== 1 && wireTypeNum !== 2 && wireTypeNum !== 5) {
        throw new Error(`Unsupported wire type ${wireTypeNum} at byte ${baseOffset + start}`)
      }

      const wireType = wireTypeNum as WireType

      if (wireType === 0) {
        const val = readVarint(bytes, pos)
        pos = val.nextOffset
        fields.push({
          fieldNumber,
          wireType,
          byteOffset: baseOffset + start,
          byteLength: pos - start,
          rawHex: bytesToHex(bytes.subarray(start, pos)),
          varintBigInt: val.value,
          sint64: zigzagDecode(val.value),
          int64Signed: toSigned64(val.value),
        })
      } else if (wireType === 1) {
        if (pos + 8 > bytes.length) throw new Error(`Truncated 64-bit field #${fieldNumber}`)
        const slice = bytes.subarray(pos, pos + 8)
        const dv = new DataView(slice.buffer, slice.byteOffset, 8)
        pos += 8
        fields.push({
          fieldNumber,
          wireType,
          byteOffset: baseOffset + start,
          byteLength: pos - start,
          rawHex: bytesToHex(bytes.subarray(start, pos)),
          fixed64Hex: bytesToHex(slice, false),
          fixed64Uint: dv.getBigUint64(0, true),
          fixed64Double: dv.getFloat64(0, true),
        })
      } else if (wireType === 5) {
        if (pos + 4 > bytes.length) throw new Error(`Truncated 32-bit field #${fieldNumber}`)
        const slice = bytes.subarray(pos, pos + 4)
        const dv = new DataView(slice.buffer, slice.byteOffset, 4)
        pos += 4
        fields.push({
          fieldNumber,
          wireType,
          byteOffset: baseOffset + start,
          byteLength: pos - start,
          rawHex: bytesToHex(bytes.subarray(start, pos)),
          fixed32Hex: bytesToHex(slice, false),
          fixed32Uint: dv.getUint32(0, true),
          fixed32Int: dv.getInt32(0, true),
          fixed32Float: dv.getFloat32(0, true),
        })
      } else if (wireType === 2) {
        const lenRes = readVarint(bytes, pos)
        const len = Number(lenRes.value)
        pos = lenRes.nextOffset
        if (len < 0 || pos + len > bytes.length) {
          throw new Error(`Truncated length-delimited field #${fieldNumber} (needs ${len} bytes)`)
        }
        const slice = bytes.subarray(pos, pos + len)
        const payloadOffset = baseOffset + pos
        pos += len

        const utf8 = tryUtf8Printable(slice)
        let nestedFields: DecodedField[] | undefined
        if (slice.length >= 2 && !utf8.printable) {
          const nested = decodeProtobufMessage(slice, payloadOffset, depth + 1)
          if (!nested.error && nested.fields.length > 0) {
            nestedFields = nested.fields
          }
        } else if (slice.length >= 2) {
          // Even if bytes happen to be printable ASCII, check if it cleanly decodes as a multi-field message
          const nested = decodeProtobufMessage(slice, payloadOffset, depth + 1)
          if (!nested.error && nested.fields.length >= 2) {
            nestedFields = nested.fields
          }
        }
        const packedVarints = !utf8.printable && !nestedFields ? tryDecodePackedVarints(slice) : undefined

        fields.push({
          fieldNumber,
          wireType,
          byteOffset: baseOffset + start,
          byteLength: pos - start,
          rawHex: bytesToHex(slice),
          utf8String: utf8.text,
          isPrintableUtf8: utf8.printable,
          nestedFields,
          packedVarints,
        })
      }
    }
    return { fields }
  } catch (err) {
    return { fields, error: err instanceof Error ? err.message : String(err) }
  }
}

function inferProtoSchema(fields: DecodedField[], msgName = 'RootMessage', indent = ''): string {
  const lines: string[] = []
  if (!indent) {
    lines.push('syntax = "proto3";', '')
  }
  lines.push(`${indent}message ${msgName} {`)
  const counts = new Map<number, number>()
  for (const f of fields) counts.set(f.fieldNumber, (counts.get(f.fieldNumber) ?? 0) + 1)

  const seen = new Set<number>()
  for (const f of fields) {
    if (seen.has(f.fieldNumber)) continue
    seen.add(f.fieldNumber)
    const repeated = (counts.get(f.fieldNumber) ?? 0) > 1 ? 'repeated ' : ''
    let protoType = 'bytes'
    if (f.wireType === 0) protoType = 'int64'
    else if (f.wireType === 1) protoType = 'double'
    else if (f.wireType === 5) protoType = 'float'
    else if (f.wireType === 2) {
      if (f.nestedFields && f.nestedFields.length > 0) {
        const subName = `Field${f.fieldNumber}Message`
        lines.push(inferProtoSchema(f.nestedFields, subName, `${indent}  `))
        protoType = subName
      } else if (f.isPrintableUtf8) {
        protoType = 'string'
      } else if (f.packedVarints) {
        lines.push(`${indent}  repeated int64 field_${f.fieldNumber} = ${f.fieldNumber}; // packed varint`)
        continue
      }
    }
    lines.push(`${indent}  ${repeated}${protoType} field_${f.fieldNumber} = ${f.fieldNumber};`)
  }
  lines.push(`${indent}}`)
  return lines.join('\n')
}

function fieldsToJsonPreview(fields: DecodedField[]): unknown {
  const maxSafeBigInt = BigInt(Number.MAX_SAFE_INTEGER)
  const obj: Record<string, unknown> = {}
  for (const f of fields) {
    const key = `field_${f.fieldNumber}`
    let val: unknown
    if (f.wireType === 0) val = (f.varintBigInt ?? 0n) <= maxSafeBigInt ? Number(f.varintBigInt ?? 0n) : String(f.varintBigInt)
    else if (f.wireType === 1) val = f.fixed64Double
    else if (f.wireType === 5) val = Number((f.fixed32Float ?? 0).toPrecision(6))
    else if (f.nestedFields) val = fieldsToJsonPreview(f.nestedFields)
    else if (f.isPrintableUtf8) val = f.utf8String
    else if (f.packedVarints) val = f.packedVarints.map((v) => (v <= maxSafeBigInt ? Number(v) : String(v)))
    else val = `0x${f.rawHex.replace(/\s+/g, '')}`

    if (key in obj) {
      if (Array.isArray(obj[key])) (obj[key] as unknown[]).push(val)
      else obj[key] = [obj[key], val]
    } else {
      obj[key] = val
    }
  }
  return obj
}

function FieldTreeRow({ field, depth = 0 }: { field: DecodedField; depth?: number }) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = Boolean(field.nestedFields && field.nestedFields.length > 0)

  return (
    <div style={{ marginLeft: depth * 18 }} className="mt-2">
      <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {hasChildren && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              >
                {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            )}
            <ToolBadge tone="accent">Field #{field.fieldNumber}</ToolBadge>
            <ToolBadge tone="neutral">
              WT {field.wireType} · {WIRE_TYPE_NAMES[field.wireType]}
            </ToolBadge>
            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              offset {field.byteOffset} · {field.byteLength} B
            </span>
          </div>
        </div>

        <div className="mt-2.5 grid gap-1.5 pt-mono text-xs">
          {field.wireType === 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong className="text-[var(--pt-ink-muted)]">uint64:</strong>{' '}
                {field.varintBigInt?.toString()}
              </span>
              <span>
                <strong className="text-[var(--pt-ink-muted)]">sint64 (ZigZag):</strong>{' '}
                {field.sint64?.toString()}
              </span>
              <span>
                <strong className="text-[var(--pt-ink-muted)]">int64:</strong>{' '}
                {field.int64Signed?.toString()}
              </span>
              {(field.varintBigInt === 0n || field.varintBigInt === 1n) && (
                <span>
                  <strong className="text-[var(--pt-ink-muted)]">bool:</strong>{' '}
                  {field.varintBigInt === 1n ? 'true' : 'false'}
                </span>
              )}
            </div>
          )}

          {field.wireType === 1 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong className="text-[var(--pt-ink-muted)]">double:</strong>{' '}
                {field.fixed64Double}
              </span>
              <span>
                <strong className="text-[var(--pt-ink-muted)]">fixed64:</strong>{' '}
                {field.fixed64Uint?.toString()}
              </span>
              <span>
                <strong className="text-[var(--pt-ink-muted)]">hex:</strong> 0x{field.fixed64Hex}
              </span>
            </div>
          )}

          {field.wireType === 5 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong className="text-[var(--pt-ink-muted)]">float:</strong>{' '}
                {Number((field.fixed32Float ?? 0).toPrecision(7))}
              </span>
              <span>
                <strong className="text-[var(--pt-ink-muted)]">fixed32:</strong> {field.fixed32Uint}
              </span>
              <span>
                <strong className="text-[var(--pt-ink-muted)]">sfixed32:</strong> {field.fixed32Int}
              </span>
            </div>
          )}

          {field.wireType === 2 && (
            <div className="space-y-1">
              {field.isPrintableUtf8 && !hasChildren && (
                <div className="break-all">
                  <strong className="text-[var(--pt-ink-muted)]">string:</strong>{' '}
                  <span className="text-[var(--pt-accent)]">&quot;{field.utf8String}&quot;</span>
                </div>
              )}
              {field.packedVarints && (
                <div className="break-all">
                  <strong className="text-[var(--pt-ink-muted)]">packed varints:</strong> [
                  {field.packedVarints.map((v) => v.toString()).join(', ')}]
                </div>
              )}
              <div className="break-all text-[var(--pt-ink-muted)]">
                <strong>bytes:</strong> {field.rawHex || '(empty)'}
              </div>
            </div>
          )}
        </div>
      </div>

      {hasChildren && expanded && (
        <div className="border-l border-dashed border-[var(--pt-border)] pl-2">
          {field.nestedFields!.map((child, idx) => (
            <FieldTreeRow key={`${child.fieldNumber}-${child.byteOffset}-${idx}`} field={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  )
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    encodingLabel: string
    autoDetect: string
    hexMode: string
    b64Mode: string
    sampleBtn: string
    clearBtn: string
    treeTitle: string
    treeHint: string
    schemaTab: string
    jsonTab: string
    statBytes: string
    statFields: string
    statEncoding: string
    statStatus: string
    valid: string
    error: string
    emptyHint: string
    inferredTitle: string
  }
> = {
  en: {
    inputTitle: 'Protobuf Raw Payload (Hex or Base64)',
    encodingLabel: 'Input Format',
    autoDetect: 'Auto Detect (Hex / Base64)',
    hexMode: 'Hex Bytes',
    b64Mode: 'Base64',
    sampleBtn: 'Load Sample',
    clearBtn: 'Clear',
    treeTitle: 'Decoded Wire Format Tree',
    treeHint: 'Recursively inspects varints, ZigZag sint64, float/double, UTF-8 strings, packed arrays, and nested sub-messages without a .proto file.',
    schemaTab: 'Inferred .proto3',
    jsonTab: 'JSON Preview',
    statBytes: 'Payload Size',
    statFields: 'Top-Level Fields',
    statEncoding: 'Detected Input',
    statStatus: 'Decoder Status',
    valid: 'Valid Wire',
    error: 'Parse Warning',
    emptyHint: 'Paste Protobuf Hex or Base64 bytes to decode.',
    inferredTitle: 'Inferred Schema & JSON View',
  },
  'zh-CN': {
    inputTitle: 'Protobuf 原始二进制载荷（Hex 或 Base64）',
    encodingLabel: '输入格式',
    autoDetect: '自动识别（Hex / Base64）',
    hexMode: '十六进制 Hex',
    b64Mode: 'Base64 编码',
    sampleBtn: '加载示例',
    clearBtn: '清空',
    treeTitle: 'Wire Format 无 Schema 树状解码',
    treeHint: '无需 .proto 文件，自动识别 Varint / ZigZag / Float / Double / UTF-8 字符串 / Packed 数组与嵌套子消息。',
    schemaTab: '推断 .proto3 草案',
    jsonTab: 'JSON 视图',
    statBytes: '载荷字节数',
    statFields: '顶层字段数',
    statEncoding: '识别编码',
    statStatus: '解码状态',
    valid: '合法 Wire',
    error: '解析异常',
    emptyHint: '请粘贴十六进制（Hex）或 Base64 编码的 Protobuf 二进制数据。',
    inferredTitle: '推断 .proto 草案与 JSON 视图',
  },
  ja: {
    inputTitle: 'Protobuf 生バイナリ入力（Hex / Base64）',
    encodingLabel: '入力形式',
    autoDetect: '自動判定（Hex / Base64）',
    hexMode: '16進数 Hex',
    b64Mode: 'Base64',
    sampleBtn: 'サンプル読込',
    clearBtn: 'クリア',
    treeTitle: 'Wire Format スキーマレス解析ツリー',
    treeHint: '.proto ファイルなしで Varint・ZigZag・Float/Double・UTF-8・Packed配列・ネスト構造を再帰デコードします。',
    schemaTab: '推定 .proto3',
    jsonTab: 'JSON プレビュー',
    statBytes: 'バイト数',
    statFields: 'トップフィールド',
    statEncoding: '入力判定',
    statStatus: '解析ステータス',
    valid: '正常',
    error: '解析警告',
    emptyHint: 'Protobuf の Hex または Base64 データを貼り付けてください。',
    inferredTitle: '推定 .proto3 スキーマ / JSON',
  },
}

export function ProtobufRawDecoderTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [encoding, setEncoding] = useState<InputEncoding>('auto')
  const [outputTab, setOutputTab] = useState<'proto' | 'json'>('proto')

  const parsed = useMemo(() => parseInputBytes(input, encoding), [input, encoding])
  const decoded = useMemo(() => {
    if (parsed.error || parsed.bytes.length === 0) {
      return { fields: [] as DecodedField[], error: parsed.error }
    }
    return decodeProtobufMessage(parsed.bytes, 0, 0)
  }, [parsed])

  const inferredProto = useMemo(
    () => (decoded.fields.length > 0 ? inferProtoSchema(decoded.fields) : ''),
    [decoded.fields],
  )

  const jsonPreview = useMemo(
    () => (decoded.fields.length > 0 ? JSON.stringify(fieldsToJsonPreview(decoded.fields), null, 2) : ''),
    [decoded.fields],
  )

  const activeExport = outputTab === 'proto' ? inferredProto : jsonPreview

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statBytes} value={`${parsed.bytes.length} B`} />
        <StatTile label={copy.statFields} value={decoded.fields.length} />
        <StatTile label={copy.statEncoding} value={parsed.detected.toUpperCase()} />
        <StatTile
          label={copy.statStatus}
          value={decoded.error ? copy.error : copy.valid}
        />
      </div>

      <ToolPanel
        title={copy.inputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolSelect
              value={encoding}
              onChange={(e) => setEncoding(e.target.value as InputEncoding)}
              aria-label={copy.encodingLabel}
              className="py-1.5 text-xs"
            >
              <option value="auto">{copy.autoDetect}</option>
              <option value="hex">{copy.hexMode}</option>
              <option value="base64">{copy.b64Mode}</option>
            </ToolSelect>
            <ToolButton size="sm" variant="secondary" onClick={() => setInput(SAMPLE_HEX)}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              <Trash2 className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <ToolField label={copy.encodingLabel}>
          <ToolTextarea
            rows={4}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={SAMPLE_HEX}
            className="w-full pt-mono text-xs"
          />
        </ToolField>

        {decoded.error && (
          <div className="mt-3 flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{decoded.error}</span>
          </div>
        )}
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-5">
        <ToolPanel title={copy.treeTitle} eyebrow={copy.treeHint} className="lg:col-span-3">
          {decoded.fields.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--pt-ink-muted)]">
              <Binary className="h-4 w-4" />
              <span>{copy.emptyHint}</span>
            </div>
          ) : (
            <div className="max-h-[480px] overflow-auto pr-1">
              {decoded.fields.map((f, idx) => (
                <FieldTreeRow key={`${f.fieldNumber}-${f.byteOffset}-${idx}`} field={f} />
              ))}
            </div>
          )}
        </ToolPanel>

        <ToolPanel
          title={copy.inferredTitle}
          className="lg:col-span-2"
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                size="sm"
                variant={outputTab === 'proto' ? 'primary' : 'ghost'}
                onClick={() => setOutputTab('proto')}
              >
                <Code2 className="h-3.5 w-3.5" />
                {copy.schemaTab}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={outputTab === 'json' ? 'primary' : 'ghost'}
                onClick={() => setOutputTab('json')}
              >
                {copy.jsonTab}
              </ToolButton>
              <CopyButton value={activeExport} />
            </div>
          }
        >
          <CodeOutput
            value={activeExport}
            placeholder={copy.emptyHint}
            copyable={false}
            className="max-h-[460px] min-h-[260px] overflow-auto break-normal"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
