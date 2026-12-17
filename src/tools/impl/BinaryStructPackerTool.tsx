import {
  ArrowDown,
  ArrowUp,
  Binary,
  Code2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useState } from 'react'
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type FieldType =
  | 'u8'
  | 'i8'
  | 'u16'
  | 'i16'
  | 'u32'
  | 'i32'
  | 'u64'
  | 'i64'
  | 'f32'
  | 'f64'
  | 'bool'
  | 'char'
  | 'bytes'

type PackMode = 'natural' | '1' | '2' | '4'
type Endianness = 'le' | 'be'
type CodeLang = 'c' | 'rust' | 'python' | 'js'

interface StructField {
  id: string
  name: string
  type: FieldType
  count: number
  value: string
}

interface PlacedField {
  field: StructField
  color: string
  offset: number
  size: number
  align: number
  paddingBefore: number
}

interface LayoutResult {
  placed: PlacedField[]
  tailPadding: number
  totalSize: number
  dataSize: number
  paddingSize: number
  structAlign: number
  cells: Array<{
    offset: number
    kind: 'field' | 'padding'
    fieldName?: string
    color?: string
    byteInField?: number
  }>
}

const TYPE_META: Record<
  FieldType,
  { size: number; align: number; cType: string; rustType: string; pyFmt: string; isArray?: boolean }
> = {
  bool: { size: 1, align: 1, cType: 'bool', rustType: 'bool', pyFmt: '?' },
  u8: { size: 1, align: 1, cType: 'uint8_t', rustType: 'u8', pyFmt: 'B' },
  i8: { size: 1, align: 1, cType: 'int8_t', rustType: 'i8', pyFmt: 'b' },
  u16: { size: 2, align: 2, cType: 'uint16_t', rustType: 'u16', pyFmt: 'H' },
  i16: { size: 2, align: 2, cType: 'int16_t', rustType: 'i16', pyFmt: 'h' },
  u32: { size: 4, align: 4, cType: 'uint32_t', rustType: 'u32', pyFmt: 'I' },
  i32: { size: 4, align: 4, cType: 'int32_t', rustType: 'i32', pyFmt: 'i' },
  u64: { size: 8, align: 8, cType: 'uint64_t', rustType: 'u64', pyFmt: 'Q' },
  i64: { size: 8, align: 8, cType: 'int64_t', rustType: 'i64', pyFmt: 'q' },
  f32: { size: 4, align: 4, cType: 'float', rustType: 'f32', pyFmt: 'f' },
  f64: { size: 8, align: 8, cType: 'double', rustType: 'f64', pyFmt: 'd' },
  char: { size: 1, align: 1, cType: 'char', rustType: 'u8', pyFmt: 's', isArray: true },
  bytes: { size: 1, align: 1, cType: 'uint8_t', rustType: 'u8', pyFmt: 's', isArray: true },
}

const FIELD_COLORS = [
  '#f43f5e',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
]

const PRESETS: Record<string, { name: string; endian: Endianness; pack: PackMode; fields: StructField[] }> = {
  paddingDemo: {
    name: 'UnoptimizedPacket',
    endian: 'le',
    pack: 'natural',
    fields: [
      { id: 'f1', name: 'version', type: 'u8', count: 1, value: '2' },
      { id: 'f2', name: 'timestamp_ms', type: 'u64', count: 1, value: '1765920000123' },
      { id: 'f3', name: 'flags', type: 'u8', count: 1, value: '7' },
      { id: 'f4', name: 'temperature', type: 'f32', count: 1, value: '23.75' },
      { id: 'f5', name: 'is_valid', type: 'bool', count: 1, value: '1' },
      { id: 'f6', name: 'seq_id', type: 'u16', count: 1, value: '4096' },
    ],
  },
  telemetry: {
    name: 'SensorFrame',
    endian: 'le',
    pack: '1',
    fields: [
      { id: 't1', name: 'magic', type: 'char', count: 4, value: 'SENS' },
      { id: 't2', name: 'device_id', type: 'u16', count: 1, value: '1042' },
      { id: 't3', name: 'status', type: 'u8', count: 1, value: '1' },
      { id: 't4', name: 'latitude', type: 'f32', count: 1, value: '35.6812' },
      { id: 't5', name: 'longitude', type: 'f32', count: 1, value: '139.7671' },
      { id: 't6', name: 'crc16', type: 'u16', count: 1, value: '48879' },
    ],
  },
  wavHeader: {
    name: 'WavRiffHeader',
    endian: 'le',
    pack: '1',
    fields: [
      { id: 'w1', name: 'chunk_id', type: 'char', count: 4, value: 'RIFF' },
      { id: 'w2', name: 'chunk_size', type: 'u32', count: 1, value: '44136' },
      { id: 'w3', name: 'format', type: 'char', count: 4, value: 'WAVE' },
      { id: 'w4', name: 'audio_format', type: 'u16', count: 1, value: '1' },
      { id: 'w5', name: 'channels', type: 'u16', count: 1, value: '2' },
      { id: 'w6', name: 'sample_rate', type: 'u32', count: 1, value: '44100' },
      { id: 'w7', name: 'bits_per_sample', type: 'u16', count: 1, value: '16' },
    ],
  },
  udpHeader: {
    name: 'UdpHeader',
    endian: 'be',
    pack: '1',
    fields: [
      { id: 'u1', name: 'src_port', type: 'u16', count: 1, value: '51820' },
      { id: 'u2', name: 'dst_port', type: 'u16', count: 1, value: '443' },
      { id: 'u3', name: 'length', type: 'u16', count: 1, value: '128' },
      { id: 'u4', name: 'checksum', type: 'u16', count: 1, value: '43981' },
    ],
  },
}

function computeLayout(fields: StructField[], pack: PackMode): LayoutResult {
  const packLimit = pack === 'natural' ? Number.POSITIVE_INFINITY : Number(pack)
  let offset = 0
  let maxAlign = 1
  let dataSize = 0
  const placed: PlacedField[] = []
  const cells: LayoutResult['cells'] = []

  fields.forEach((field, idx) => {
    const meta = TYPE_META[field.type]
    const count = meta.isArray ? Math.max(1, Math.min(64, Math.floor(field.count || 1))) : 1
    const size = meta.size * count
    const align = Math.min(meta.align, packLimit)
    maxAlign = Math.max(maxAlign, align)

    const rem = offset % align
    const paddingBefore = rem === 0 ? 0 : align - rem
    for (let p = 0; p < paddingBefore; p++) {
      cells.push({ offset: offset + p, kind: 'padding' })
    }
    offset += paddingBefore

    const color = FIELD_COLORS[idx % FIELD_COLORS.length]
    placed.push({
      field: { ...field, count },
      color,
      offset,
      size,
      align,
      paddingBefore,
    })

    for (let b = 0; b < size; b++) {
      cells.push({
        offset: offset + b,
        kind: 'field',
        fieldName: field.name,
        color,
        byteInField: b,
      })
    }
    offset += size
    dataSize += size
  })

  const tailRem = offset % maxAlign
  const tailPadding = tailRem === 0 ? 0 : maxAlign - tailRem
  for (let p = 0; p < tailPadding; p++) {
    cells.push({ offset: offset + p, kind: 'padding' })
  }
  const totalSize = offset + tailPadding

  return {
    placed,
    tailPadding,
    totalSize,
    dataSize,
    paddingSize: totalSize - dataSize,
    structAlign: maxAlign,
    cells,
  }
}

function packLayoutBytes(layout: LayoutResult, endian: Endianness): Uint8Array {
  const buf = new ArrayBuffer(layout.totalSize)
  const view = new DataView(buf)
  const u8 = new Uint8Array(buf)
  const le = endian === 'le'

  for (const item of layout.placed) {
    const { field, offset, size } = item
    const valStr = field.value.trim()
    try {
      switch (field.type) {
        case 'bool': {
          const truthy = valStr === 'true' || (Number(valStr) !== 0 && valStr !== 'false' && valStr !== '')
          view.setUint8(offset, truthy ? 1 : 0)
          break
        }
        case 'u8':
          view.setUint8(offset, Number(valStr) & 0xff)
          break
        case 'i8':
          view.setInt8(offset, Number(valStr) || 0)
          break
        case 'u16':
          view.setUint16(offset, Number(valStr) & 0xffff, le)
          break
        case 'i16':
          view.setInt16(offset, Number(valStr) || 0, le)
          break
        case 'u32':
          view.setUint32(offset, (Number(valStr) || 0) >>> 0, le)
          break
        case 'i32':
          view.setInt32(offset, Number(valStr) || 0, le)
          break
        case 'u64':
          view.setBigUint64(offset, BigInt.asUintN(64, BigInt(valStr || '0')), le)
          break
        case 'i64':
          view.setBigInt64(offset, BigInt.asIntN(64, BigInt(valStr || '0')), le)
          break
        case 'f32':
          view.setFloat32(offset, Number(valStr) || 0, le)
          break
        case 'f64':
          view.setFloat64(offset, Number(valStr) || 0, le)
          break
        case 'char': {
          const encoded = new TextEncoder().encode(field.value)
          u8.set(encoded.slice(0, size), offset)
          break
        }
        case 'bytes': {
          const clean = valStr.replace(/[\s,:-]|0x/gi, '')
          for (let i = 0; i < size && i * 2 + 1 < clean.length; i++) {
            const byte = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
            if (Number.isFinite(byte)) u8[offset + i] = byte
          }
          break
        }
      }
    } catch {
      // Leave zeroed if user is mid-typing invalid numeric literal
    }
  }

  return u8
}

function unpackHexIntoFields(
  hexStr: string,
  layout: LayoutResult,
  endian: Endianness,
): StructField[] {
  const clean = hexStr.replace(/[\s,:-]|0x/gi, '')
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) {
    throw new Error('Invalid hex byte stream')
  }
  const inputBytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < inputBytes.length; i++) {
    inputBytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }

  const padded = new Uint8Array(Math.max(layout.totalSize, inputBytes.length))
  padded.set(inputBytes)
  const view = new DataView(padded.buffer)
  const le = endian === 'le'

  return layout.placed.map(({ field, offset, size }) => {
    let value = field.value
    switch (field.type) {
      case 'bool':
        value = view.getUint8(offset) ? '1' : '0'
        break
      case 'u8':
        value = String(view.getUint8(offset))
        break
      case 'i8':
        value = String(view.getInt8(offset))
        break
      case 'u16':
        value = String(view.getUint16(offset, le))
        break
      case 'i16':
        value = String(view.getInt16(offset, le))
        break
      case 'u32':
        value = String(view.getUint32(offset, le))
        break
      case 'i32':
        value = String(view.getInt32(offset, le))
        break
      case 'u64':
        value = view.getBigUint64(offset, le).toString()
        break
      case 'i64':
        value = view.getBigInt64(offset, le).toString()
        break
      case 'f32':
        value = String(Number(view.getFloat32(offset, le).toPrecision(6)))
        break
      case 'f64':
        value = String(Number(view.getFloat64(offset, le).toPrecision(12)))
        break
      case 'char':
        value = new TextDecoder().decode(padded.slice(offset, offset + size)).replace(/\0+$/, '')
        break
      case 'bytes':
        value = Array.from(padded.slice(offset, offset + size), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join(' ')
        break
    }
    return { ...field, value }
  })
}

function generateStructCode(
  structName: string,
  layout: LayoutResult,
  pack: PackMode,
  endian: Endianness,
  lang: CodeLang,
): string {
  const safeName = structName.replace(/[^A-Za-z0-9_]/g, '') || 'Packet'

  if (lang === 'c') {
    const lines: string[] = ['#include <stdint.h>', '#include <stdbool.h>', '']
    if (pack !== 'natural') lines.push(`#pragma pack(push, ${pack})`)
    lines.push(`typedef struct ${safeName} {`)
    layout.placed.forEach(({ field, offset, size }) => {
      const m = TYPE_META[field.type]
      const decl = m.isArray ? `${m.cType} ${field.name}[${field.count}];` : `${m.cType} ${field.name};`
      lines.push(`  ${decl.padEnd(28)} /* offset ${offset}, size ${size} */`)
    })
    lines.push(`} ${safeName}; // sizeof = ${layout.totalSize}, alignof = ${layout.structAlign}`)
    if (pack !== 'natural') lines.push('#pragma pack(pop)')
    return lines.join('\n')
  }

  if (lang === 'rust') {
    const repr = pack === 'natural' ? '#[repr(C)]' : `#[repr(C, packed(${pack}))]`
    const lines = [repr, '#[derive(Debug, Clone, Copy)]', `pub struct ${safeName} {`]
    layout.placed.forEach(({ field, offset, size }) => {
      const m = TYPE_META[field.type]
      const ty = m.isArray ? `[${m.rustType}; ${field.count}]` : m.rustType
      lines.push(`    pub ${field.name}: ${ty}, // offset ${offset}, size ${size}`)
    })
    lines.push(`} // size_of::<${safeName}>() == ${layout.totalSize}`)
    return lines.join('\n')
  }

  if (lang === 'python') {
    const prefix = pack === 'natural' ? (endian === 'le' ? '@' : '>') : endian === 'le' ? '<' : '>'
    let fmt = prefix
    layout.placed.forEach(({ field, paddingBefore }) => {
      if (paddingBefore > 0 && prefix !== '@') fmt += `${paddingBefore}x`
      const m = TYPE_META[field.type]
      fmt += m.isArray ? `${field.count}${m.pyFmt}` : m.pyFmt
    })
    if (layout.tailPadding > 0 && prefix !== '@') fmt += `${layout.tailPadding}x`
    return [
      'import struct',
      '',
      `FMT = "${fmt}"  # ${layout.totalSize} bytes`,
      `SIZE = struct.calcsize(FMT)`,
      '',
      `def unpack_${safeName.toLowerCase()}(data: bytes):`,
      `    values = struct.unpack(FMT, data[:SIZE])`,
      `    return dict(zip([${layout.placed.map((p) => `"${p.field.name}"`).join(', ')}], values))`,
    ].join('\n')
  }

  // JavaScript DataView
  const leBool = endian === 'le' ? 'true' : 'false'
  const lines = [
    `export function read${safeName}(buffer) {`,
    `  const view = new DataView(buffer);`,
    `  const u8 = new Uint8Array(buffer);`,
    `  return {`,
  ]
  layout.placed.forEach(({ field, offset, size }) => {
    let expr = `view.getUint8(${offset})`
    switch (field.type) {
      case 'bool':
        expr = `view.getUint8(${offset}) !== 0`
        break
      case 'i8':
        expr = `view.getInt8(${offset})`
        break
      case 'u16':
        expr = `view.getUint16(${offset}, ${leBool})`
        break
      case 'i16':
        expr = `view.getInt16(${offset}, ${leBool})`
        break
      case 'u32':
        expr = `view.getUint32(${offset}, ${leBool})`
        break
      case 'i32':
        expr = `view.getInt32(${offset}, ${leBool})`
        break
      case 'u64':
        expr = `view.getBigUint64(${offset}, ${leBool})`
        break
      case 'i64':
        expr = `view.getBigInt64(${offset}, ${leBool})`
        break
      case 'f32':
        expr = `view.getFloat32(${offset}, ${leBool})`
        break
      case 'f64':
        expr = `view.getFloat64(${offset}, ${leBool})`
        break
      case 'char':
        expr = `new TextDecoder().decode(u8.slice(${offset}, ${offset + size})).replace(/\\0+$/, '')`
        break
      case 'bytes':
        expr = `u8.slice(${offset}, ${offset + size})`
        break
    }
    lines.push(`    ${field.name}: ${expr},`)
  })
  lines.push('  };', '}')
  return lines.join('\n')
}

const COPY: Record<
  LocaleId,
  {
    fieldsTitle: string
    structName: string
    packMode: string
    endianness: string
    addField: string
    optimizeOrder: string
    presetPadding: string
    presetTelemetry: string
    presetWav: string
    presetUdp: string
    memoryGridTitle: string
    memoryGridHint: string
    paddingCell: string
    packedTitle: string
    hexSpaced: string
    cArray: string
    base64Out: string
    unpackTitle: string
    unpackBtn: string
    codeTitle: string
    statTotal: string
    statData: string
    statPadding: string
    statSaved: string
    colField: string
    colType: string
    colLen: string
    colVal: string
    colOffset: string
  }
> = {
  en: {
    fieldsTitle: 'Struct Field Definition & Live Values',
    structName: 'Struct Name',
    packMode: 'Alignment / Packing',
    endianness: 'Byte Order',
    addField: 'Add Field',
    optimizeOrder: 'Optimize Field Order',
    presetPadding: 'Padding Demo',
    presetTelemetry: 'Sensor Packet',
    presetWav: 'WAV Header',
    presetUdp: 'UDP Header',
    memoryGridTitle: '8-Byte Memory Alignment Map',
    memoryGridHint: 'Each cell shows its packed hex byte and owning field; hatched cells are wasted padding',
    paddingCell: 'PAD',
    packedTitle: 'Packed Binary Output',
    hexSpaced: 'Hex Bytes',
    cArray: 'C uint8_t[] Array',
    base64Out: 'Base64',
    unpackTitle: 'Unpack Raw Hex into Struct Fields',
    unpackBtn: 'Unpack Hex Stream',
    codeTitle: 'Generated Struct & Parser Code',
    statTotal: 'sizeof(Struct)',
    statData: 'Useful Data',
    statPadding: 'Padding Waste',
    statSaved: 'Reordering Savings',
    colField: 'Field',
    colType: 'Type',
    colLen: 'Len',
    colVal: 'Value',
    colOffset: 'Offset',
  },
  'zh-CN': {
    fieldsTitle: '结构体字段定义与实时数值',
    structName: '结构体名称',
    packMode: '对齐 / 打包模式',
    endianness: '字节序 (Endianness)',
    addField: '添加字段',
    optimizeOrder: '按对齐优化字段排序',
    presetPadding: '对齐浪费示例',
    presetTelemetry: '传感器报文',
    presetWav: 'WAV 文件头',
    presetUdp: 'UDP 首部',
    memoryGridTitle: '8 字节内存对齐可视化网格',
    memoryGridHint: '每格显示偏移与实时打包 Hex 字节，斜线灰格代表浪费的对齐填充 (Padding)',
    paddingCell: '填充',
    packedTitle: '实时二进制打包输出',
    hexSpaced: 'Hex 字节流',
    cArray: 'C 语言 uint8_t[] 数组',
    base64Out: 'Base64 编码',
    unpackTitle: '从原始 Hex 反向解包填充字段',
    unpackBtn: '按当前结构体解包 Hex',
    codeTitle: '多语言结构体与解析代码导出',
    statTotal: '结构体总大小',
    statData: '有效载荷字节',
    statPadding: '对齐填充浪费',
    statSaved: '重排可节省',
    colField: '字段名',
    colType: '类型',
    colLen: '长度',
    colVal: '数值',
    colOffset: '偏移',
  },
  ja: {
    fieldsTitle: '構造体フィールド定義＆実データ値',
    structName: '構造体名',
    packMode: 'アライメント / pack',
    endianness: 'エンディアン',
    addField: 'フィールド追加',
    optimizeOrder: 'パディング最小化ソート',
    presetPadding: 'パディング例',
    presetTelemetry: 'センサー電文',
    presetWav: 'WAV ヘッダ',
    presetUdp: 'UDP ヘッダ',
    memoryGridTitle: '8 バイト単位メモリ配置マップ',
    memoryGridHint: '各セルに実バイト値と所属フィールドを表示。斜線セルはアライメント由来のパディングです',
    paddingCell: 'PAD',
    packedTitle: 'パック済みバイナリ出力',
    hexSpaced: 'Hex バイト列',
    cArray: 'C uint8_t[] 配列',
    base64Out: 'Base64',
    unpackTitle: '生 Hex バイト列を構造体へアンパック',
    unpackBtn: 'Hex を逆解析して反映',
    codeTitle: 'C / Rust / Python / JS コード生成',
    statTotal: 'sizeof(構造体)',
    statData: '有効データ長',
    statPadding: 'パディング損失',
    statSaved: '並替で削減可能',
    colField: 'フィールド',
    colType: '型',
    colLen: '要素数',
    colVal: '値',
    colOffset: 'オフセット',
  },
}

export function BinaryStructPackerTool() {
  const c = useLocalizedCopy(COPY)

  const [structName, setStructName] = useState(PRESETS.paddingDemo.name)
  const [pack, setPack] = useState<PackMode>(PRESETS.paddingDemo.pack)
  const [endian, setEndian] = useState<Endianness>(PRESETS.paddingDemo.endian)
  const [fields, setFields] = useState<StructField[]>(PRESETS.paddingDemo.fields)
  const [codeLang, setCodeLang] = useState<CodeLang>('c')
  const [unpackInput, setUnpackInput] = useState('')
  const [unpackError, setUnpackError] = useState<string | null>(null)

  const layout = useMemo(() => computeLayout(fields, pack), [fields, pack])

  const optimizedLayout = useMemo(() => {
    const sorted = [...fields].sort((a, b) => TYPE_META[b.type].align - TYPE_META[a.type].align)
    return computeLayout(sorted, pack)
  }, [fields, pack])

  const bytes = useMemo(() => packLayoutBytes(layout, endian), [layout, endian])

  const hexSpaced = useMemo(
    () => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' '),
    [bytes],
  )
  const cArrayOut = useMemo(
    () =>
      `const uint8_t ${structName.toLowerCase() || 'packet'}[${bytes.length}] = { ${Array.from(
        bytes,
        (b) => `0x${b.toString(16).padStart(2, '0')}`,
      ).join(', ')} };`,
    [bytes, structName],
  )
  const base64Out = useMemo(() => {
    let bin = ''
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
    return btoa(bin)
  }, [bytes])

  const generatedCode = useMemo(
    () => generateStructCode(structName, layout, pack, endian, codeLang),
    [structName, layout, pack, endian, codeLang],
  )

  const savings = Math.max(0, layout.totalSize - optimizedLayout.totalSize)
  const efficiencyPct =
    layout.totalSize > 0 ? Math.round((layout.dataSize / layout.totalSize) * 100) : 100

  const loadPreset = (key: keyof typeof PRESETS) => {
    const p = PRESETS[key]
    setStructName(p.name)
    setPack(p.pack)
    setEndian(p.endian)
    setFields(p.fields.map((f) => ({ ...f })))
    setUnpackError(null)
  }

  const updateField = (id: string, patch: Partial<StructField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  }

  const moveField = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= fields.length) return
    setFields((prev) => {
      const next = [...prev]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const handleOptimize = () => {
    setFields((prev) => [...prev].sort((a, b) => TYPE_META[b.type].align - TYPE_META[a.type].align))
  }

  const handleUnpack = () => {
    setUnpackError(null)
    try {
      const next = unpackHexIntoFields(unpackInput, layout, endian)
      setFields(next)
    } catch (err) {
      setUnpackError(err instanceof Error ? err.message : String(err))
    }
  }

  const rows = useMemo(() => {
    const out: Array<{ baseOffset: number; cells: LayoutResult['cells'] }> = []
    for (let i = 0; i < layout.cells.length; i += 8) {
      out.push({ baseOffset: i, cells: layout.cells.slice(i, i + 8) })
    }
    return out
  }, [layout.cells])

  return (
    <div className="space-y-4">
      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile
          label={c.statTotal}
          value={`${layout.totalSize} B`}
          sub={`alignof = ${layout.structAlign}`}
        />
        <StatTile label={c.statData} value={`${layout.dataSize} B`} sub={`${efficiencyPct}% dense`} />
        <StatTile
          label={c.statPadding}
          value={`${layout.paddingSize} B`}
          sub={layout.paddingSize === 0 ? 'Zero waste' : `${100 - efficiencyPct}% overhead`}
        />
        <StatTile
          label={c.statSaved}
          value={savings > 0 ? `-${savings} B` : 'Optimal'}
          sub={savings > 0 ? `→ ${optimizedLayout.totalSize} B` : 'Aligned'}
        />
      </div>

      {/* Presets & Struct Controls */}
      <ToolPanel
        title={c.fieldsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="ghost" onClick={() => loadPreset('paddingDemo')}>
              {c.presetPadding}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => loadPreset('telemetry')}>
              {c.presetTelemetry}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => loadPreset('wavHeader')}>
              {c.presetWav}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => loadPreset('udpHeader')}>
              {c.presetUdp}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 grid gap-2.5 sm:grid-cols-3">
          <ToolField label={c.structName}>
            <ToolInput value={structName} onChange={(e) => setStructName(e.target.value)} />
          </ToolField>
          <ToolField label={c.packMode}>
            <ToolSelect value={pack} onChange={(e) => setPack(e.target.value as PackMode)}>
              <option value="natural">Natural C ABI Alignment</option>
              <option value="1">#pragma pack(1) (Packed)</option>
              <option value="2">#pragma pack(2)</option>
              <option value="4">#pragma pack(4)</option>
            </ToolSelect>
          </ToolField>
          <ToolField label={c.endianness}>
            <ToolSelect value={endian} onChange={(e) => setEndian(e.target.value as Endianness)}>
              <option value="le">Little-Endian (x86 / ARM)</option>
              <option value="be">Big-Endian (Network)</option>
            </ToolSelect>
          </ToolField>
        </div>

        {/* Fields Editor Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-left text-[11px] uppercase tracking-wider text-[var(--pt-ink-muted)]">
                <th className="py-1.5 pr-2">{c.colField}</th>
                <th className="py-1.5 pr-2">{c.colType}</th>
                <th className="w-16 py-1.5 pr-2">{c.colLen}</th>
                <th className="py-1.5 pr-2">{c.colVal}</th>
                <th className="py-1.5 pr-2">{c.colOffset}</th>
                <th className="py-1.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pt-border-subtle)]">
              {layout.placed.map((item, idx) => {
                const { field } = item
                const isArr = Boolean(TYPE_META[field.type].isArray)
                return (
                  <tr key={field.id}>
                    <td className="py-1.5 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm"
                          style={{ backgroundColor: item.color }}
                        />
                        <ToolInput
                          value={field.name}
                          onChange={(e) => updateField(field.id, { name: e.target.value })}
                          className="w-32 py-1 text-xs pt-mono"
                        />
                      </div>
                    </td>
                    <td className="py-1.5 pr-2">
                      <ToolSelect
                        value={field.type}
                        onChange={(e) => updateField(field.id, { type: e.target.value as FieldType })}
                        className="py-1 text-xs pt-mono"
                      >
                        {(Object.keys(TYPE_META) as FieldType[]).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </ToolSelect>
                    </td>
                    <td className="py-1.5 pr-2">
                      {isArr ? (
                        <ToolInput
                          type="number"
                          min={1}
                          max={64}
                          value={field.count}
                          onChange={(e) => updateField(field.id, { count: Number(e.target.value) })}
                          className="w-16 py-1 text-xs pt-mono"
                        />
                      ) : (
                        <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                          {item.size}B
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-2">
                      <ToolInput
                        value={field.value}
                        onChange={(e) => updateField(field.id, { value: e.target.value })}
                        className="w-full min-w-[120px] py-1 text-xs pt-mono"
                      />
                    </td>
                    <td className="py-1.5 pr-2 pt-mono text-[11px] text-[var(--pt-ink-soft)]">
                      0x{item.offset.toString(16).padStart(2, '0')}
                      {item.paddingBefore > 0 && (
                        <span className="ml-1 text-[var(--pt-danger)]">
                          (+{item.paddingBefore}B pad)
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={idx === 0}
                          onClick={() => moveField(idx, -1)}
                          className="px-1.5"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={idx === fields.length - 1}
                          onClick={() => moveField(idx, 1)}
                          className="px-1.5"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={fields.length <= 1}
                          onClick={() => setFields((prev) => prev.filter((f) => f.id !== field.id))}
                          className="px-1.5"
                        >
                          <Trash2 className="h-3 w-3" />
                        </ToolButton>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ToolButton
            size="sm"
            variant="secondary"
            onClick={() =>
              setFields((prev) => [
                ...prev,
                {
                  id: `f-${Date.now()}`,
                  name: `field_${prev.length + 1}`,
                  type: 'u32',
                  count: 1,
                  value: '0',
                },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{c.addField}</span>
          </ToolButton>
          {savings > 0 && (
            <ToolButton size="sm" variant="primary" onClick={handleOptimize}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {c.optimizeOrder} (-{savings} B)
              </span>
            </ToolButton>
          )}
        </div>
      </ToolPanel>

      {/* Memory Alignment Grid */}
      <ToolPanel title={c.memoryGridTitle} eyebrow={c.memoryGridHint}>
        <div className="space-y-1.5 overflow-x-auto">
          {rows.map((row) => (
            <div key={row.baseOffset} className="grid min-w-[540px] grid-cols-[54px_repeat(8,minmax(0,1fr))] gap-1.5">
              <div className="flex items-center pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                0x{row.baseOffset.toString(16).padStart(2, '0')}
              </div>
              {row.cells.map((cell) => {
                const byteVal = bytes[cell.offset] ?? 0
                const hexByte = byteVal.toString(16).padStart(2, '0').toUpperCase()
                if (cell.kind === 'padding') {
                  return (
                    <div
                      key={cell.offset}
                      className="flex flex-col items-center justify-center rounded-md border border-dashed border-[var(--pt-danger)]/60 bg-[var(--pt-surface-alt)] px-1 py-1.5 text-center"
                    >
                      <span className="pt-mono text-[10px] font-bold text-[var(--pt-danger)]">
                        {c.paddingCell}
                      </span>
                      <span className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">00</span>
                    </div>
                  )
                }
                return (
                  <div
                    key={cell.offset}
                    className="flex flex-col items-center justify-center rounded-md border px-1 py-1.5 text-center"
                    style={{
                      borderColor: cell.color,
                      backgroundColor: `${cell.color}20`,
                    }}
                  >
                    <span className="max-w-full truncate text-[10px] font-semibold text-[var(--pt-ink)]">
                      {cell.fieldName}
                    </span>
                    <span className="pt-mono text-[11px] font-bold text-[var(--pt-ink)]">
                      {hexByte}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Binary Packed Output + Hex Unpacker */}
        <div className="space-y-4">
          <ToolPanel
            title={c.packedTitle}
            actions={
              <ToolBadge tone="accent">
                <Binary className="h-3 w-3" />
                {bytes.length} bytes · {endian.toUpperCase()}
              </ToolBadge>
            }
          >
            <div className="space-y-2.5">
              <ToolField label={c.hexSpaced}>
                <CodeOutput value={hexSpaced} />
              </ToolField>
              <ToolField label={c.cArray}>
                <CodeOutput value={cArrayOut} />
              </ToolField>
              <ToolField label={c.base64Out}>
                <CodeOutput value={base64Out} />
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel title={c.unpackTitle}>
            <div className="space-y-2.5">
              <ToolTextarea
                rows={3}
                value={unpackInput}
                onChange={(e) => setUnpackInput(e.target.value)}
                placeholder={hexSpaced}
                className="pt-mono text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton size="sm" variant="primary" onClick={handleUnpack}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{c.unpackBtn}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setUnpackInput(hexSpaced)}
                >
                  Use Current Hex
                </ToolButton>
              </div>
              {unpackError && (
                <div className="text-xs text-[var(--pt-danger)]">{unpackError}</div>
              )}
            </div>
          </ToolPanel>
        </div>

        {/* Multi-Language Struct Code Generator */}
        <ToolPanel
          title={c.codeTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1">
              {(['c', 'rust', 'python', 'js'] as CodeLang[]).map((lang) => (
                <ToolButton
                  key={lang}
                  size="sm"
                  variant={codeLang === lang ? 'primary' : 'ghost'}
                  onClick={() => setCodeLang(lang)}
                >
                  <Code2 className="h-3 w-3" />
                  <span className="uppercase">{lang}</span>
                </ToolButton>
              ))}
              <CopyButton value={generatedCode} />
            </div>
          }
        >
          <CodeOutput value={generatedCode} copyable={false} className="min-h-[260px]" />
        </ToolPanel>
      </div>
    </div>
  )
}
