import { ArrowLeftRight, Binary, Cpu, Sparkles } from 'lucide-react'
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

type CodecMode = 'encode' | 'stream'
type StreamFormat = 'uleb128' | 'sleb128' | 'zigzag' | 'u16le' | 'u16be' | 'u32le' | 'u32be'

const COPY: Record<
  LocaleId,
  {
    tabEncode: string
    tabStream: string
    eyebrowInput: string
    titleInput: string
    eyebrowVarint: string
    titleVarint: string
    eyebrowFixed: string
    titleFixed: string
    eyebrowStream: string
    titleStream: string
    intInputLabel: string
    intInputHint: string
    presetSmall: string
    presetMedium: string
    presetNegative: string
    preset64Bit: string
    statZigZag: string
    statUlebBytes: string
    statSlebBytes: string
    statHex: string
    ulebTitle: string
    slebTitle: string
    zigzagTitle: string
    msbNote: string
    bitBreakdownLabel: string
    fixedTitle: string
    colType: string
    colLittleEndian: string
    colBigEndian: string
    codeSnippetsLabel: string
    streamFormatLabel: string
    streamInputLabel: string
    streamInputHint: string
    loadStreamSample: string
    colOffset: string
    colBytes: string
    colDecoded: string
    invalidInt: string
    invalidStream: string
    unsignedNegNote: string
  }
> = {
  en: {
    tabEncode: 'Integer → Varint & Endianness',
    tabStream: 'Hex Stream Decoder',
    eyebrowInput: '64-Bit BigInt Integer Input',
    titleInput: 'Enter Decimal, 0x Hex, or Negative Integer',
    eyebrowVarint: 'Variable-Length Encodings',
    titleVarint: 'Protobuf Varint, LEB128 & ZigZag Bit Breakdown',
    eyebrowFixed: 'Fixed-Width Byte Orders',
    titleFixed: 'Little-Endian vs Big-Endian (Network Order)',
    eyebrowStream: 'Raw Hex Stream Unpacker',
    titleStream: 'Decode Consecutive Varints or Fixed Integers',
    intInputLabel: 'Integer Value (supports decimal or 0x... hex)',
    intInputHint: 'Exact 64-bit BigInt arithmetic with zero precision loss',
    presetSmall: '150 (Protobuf doc)',
    presetMedium: '300 (2-byte)',
    presetNegative: '-1000 (ZigZag)',
    preset64Bit: '2^40 + 42',
    statZigZag: 'ZigZag Mapped',
    statUlebBytes: 'ULEB128 Bytes',
    statSlebBytes: 'SLEB128 Bytes',
    statHex: 'Hex Magnitude',
    ulebTitle: 'Unsigned LEB128 / Protobuf uint64 Varint',
    slebTitle: 'Signed LEB128 (WASM / DWARF)',
    zigzagTitle: 'Protobuf sint64 (ZigZag + Varint)',
    msbNote: 'MSB (bit 7) = 1 means another byte follows; lower 7 bits store payload in LSB-first order.',
    bitBreakdownLabel: 'Byte-by-Byte Continuation & 7-Bit Payload',
    fixedTitle: 'Fixed Integer Representations',
    colType: 'Width',
    colLittleEndian: 'Little-Endian (x86 / ARM)',
    colBigEndian: 'Big-Endian (Network / JVM)',
    codeSnippetsLabel: 'Copyable Byte Literal Formats (ZigZag / ULEB128)',
    streamFormatLabel: 'Stream Wire Format',
    streamInputLabel: 'Hex Bytes (spaces, commas, 0x prefixes allowed)',
    streamInputHint: 'Decodes sequential values until end of buffer',
    loadStreamSample: 'Load Sample Stream',
    colOffset: 'Offset',
    colBytes: 'Raw Bytes',
    colDecoded: 'Decoded Value',
    invalidInt: 'Please enter a valid signed or unsigned integer (decimal or 0x hex).',
    invalidStream: 'No valid hex bytes found.',
    unsignedNegNote: 'Negative values shown using 64-bit two’s complement for Protobuf int64',
  },
  'zh-CN': {
    tabEncode: '整数 → Varint 与大小端',
    tabStream: 'Hex 字节流批量解码',
    eyebrowInput: '64 位 BigInt 整数输入',
    titleInput: '输入十进制、0x 十六进制或负整数',
    eyebrowVarint: '变长整数编码剖析',
    titleVarint: 'Protobuf Varint、LEB128 与 ZigZag 逐位拆解',
    eyebrowFixed: '定长整数大小端对照',
    titleFixed: '小端序 (Little-Endian) 与大端序 (网络字节序)',
    eyebrowStream: '原始字节流顺序解包',
    titleStream: '连续解析 Varint 或定长整数字节流',
    intInputLabel: '整数值（支持十进制、负数或 0x 前缀十六进制）',
    intInputHint: '基于 BigInt 精确 64 位运算，无浮点数精度丢失',
    presetSmall: '150 (Protobuf 经典示例)',
    presetMedium: '300 (双字节)',
    presetNegative: '-1000 (ZigZag 负数)',
    preset64Bit: '2^40 + 42',
    statZigZag: 'ZigZag 映射值',
    statUlebBytes: 'ULEB128 字节数',
    statSlebBytes: 'SLEB128 字节数',
    statHex: '十六进制表示',
    ulebTitle: '无符号 LEB128 / Protobuf uint64 Varint',
    slebTitle: '有符号 SLEB128（WASM / DWARF 格式）',
    zigzagTitle: 'Protobuf sint64（ZigZag + Varint）',
    msbNote: '最高位 MSB (bit 7) 为 1 表示后续还有字节；低 7 位按低位优先 (LSB-first) 拼接有效载荷。',
    bitBreakdownLabel: '逐字节续传位 (MSB) 与 7-bit 载荷拆解',
    fixedTitle: '定长整数大小端对照表',
    colType: '位宽类型',
    colLittleEndian: '小端序 Little-Endian (x86/ARM)',
    colBigEndian: '大端序 Big-Endian (网络字节序)',
    codeSnippetsLabel: '多语言字节数组片段（Varint 结果）',
    streamFormatLabel: '字节流编码格式',
    streamInputLabel: '十六进制字节流（支持空格、逗号、0x 或 \\x 分隔）',
    streamInputHint: '从偏移 0 开始连续解包，自动标注每项字节偏移与长度',
    loadStreamSample: '加载示例字节流',
    colOffset: '偏移量',
    colBytes: '原始字节',
    colDecoded: '解码结果',
    invalidInt: '请输入有效的整数（十进制、负数或 0x 十六进制）。',
    invalidStream: '未检测到有效的十六进制字节。',
    unsignedNegNote: '负数在 Protobuf int64 下按 64 位二进制补码编码为 10 字节',
  },
  ja: {
    tabEncode: '整数 → Varint＆エンディアン',
    tabStream: 'Hex バイト列デコーダー',
    eyebrowInput: '64-bit BigInt 整数入力',
    titleInput: '10進数・0x 16進数・負の整数を入力',
    eyebrowVarint: '可変長エンコーディング',
    titleVarint: 'Protobuf Varint・LEB128・ZigZag ビット分解',
    eyebrowFixed: '固定長バイトオーダー',
    titleFixed: 'リトルエンディアン vs ビッグエンディアン',
    eyebrowStream: 'Hex ストリーム連続展開',
    titleStream: '連続した Varint または固定長整数をデコード',
    intInputLabel: '整数値（10進数・負数・0x 16進数に対応）',
    intInputHint: 'BigInt による正確な 64-bit 演算（精度落ちゼロ）',
    presetSmall: '150 (Protobuf 例)',
    presetMedium: '300 (2バイト)',
    presetNegative: '-1000 (ZigZag)',
    preset64Bit: '2^40 + 42',
    statZigZag: 'ZigZag 変換値',
    statUlebBytes: 'ULEB128 バイト数',
    statSlebBytes: 'SLEB128 バイト数',
    statHex: '16進表記',
    ulebTitle: '符号なし LEB128 / Protobuf uint64 Varint',
    slebTitle: '符号あり SLEB128 (WASM / DWARF)',
    zigzagTitle: 'Protobuf sint64 (ZigZag + Varint)',
    msbNote: '最上位ビット (MSB) が 1 のとき後続バイトあり。下位 7 ビットに LSB 順でペイロードを格納します。',
    bitBreakdownLabel: 'バイト別 継続ビット＆7-bit ペイロード構造',
    fixedTitle: '固定長整数バイト列',
    colType: 'ビット幅',
    colLittleEndian: 'リトルエンディアン (x86/ARM)',
    colBigEndian: 'ビッグエンディアン (ネットワーク順)',
    codeSnippetsLabel: '各種コード用バイト表現',
    streamFormatLabel: 'ストリーム形式',
    streamInputLabel: '16進バイト列（空白・カンマ・0x 区切り可）',
    streamInputHint: '先頭から順に展開し、バイトオフセットと値を一覧表示します',
    loadStreamSample: 'サンプルを読み込む',
    colOffset: 'オフセット',
    colBytes: '生バイト',
    colDecoded: 'デコード値',
    invalidInt: '有効な整数（10進数または 0x 16進数）を入力してください。',
    invalidStream: '有効な16進バイトが見つかりませんでした。',
    unsignedNegNote: '負の値は Protobuf int64 準拠で 64-bit 2の補数（10バイト）として表示します',
  },
}

const MASK_64 = (1n << 64n) - 1n

function parseBigIntInput(raw: string): bigint | null {
  const s = raw.trim().replaceAll('_', '').replaceAll(',', '')
  if (!s) return null
  try {
    if (/^[+-]?0x[0-9a-f]+$/i.test(s)) {
      const neg = s.startsWith('-')
      const body = s.replace(/^[+-]/, '')
      const val = BigInt(body)
      return neg ? -val : val
    }
    if (/^[+-]?\d+$/.test(s)) {
      return BigInt(s)
    }
    return null
  } catch {
    return null
  }
}

function encodeUleb128(value: bigint): number[] {
  let v = value < 0n ? BigInt.asUintN(64, value) : value
  const out: number[] = []
  do {
    let byte = Number(v & 0x7fn)
    v >>= 7n
    if (v !== 0n) byte |= 0x80
    out.push(byte)
  } while (v !== 0n)
  return out
}

function encodeSleb128(value: bigint): number[] {
  let v = value
  const out: number[] = []
  let more = true
  while (more) {
    let byte = Number(v & 0x7fn)
    v >>= 7n
    const signBit = (byte & 0x40) !== 0
    if ((v === 0n && !signBit) || (v === -1n && signBit)) {
      more = false
    } else {
      byte |= 0x80
    }
    out.push(byte)
  }
  return out
}

function zigzagEncode64(n: bigint): bigint {
  const s = BigInt.asIntN(64, n)
  return BigInt.asUintN(64, (s << 1n) ^ (s >> 63n))
}

function zigzagDecode64(u: bigint): bigint {
  return (u >> 1n) ^ -(u & 1n)
}

function fixedBytes(value: bigint, byteLen: number, littleEndian: boolean): number[] {
  const unsigned = BigInt.asUintN(byteLen * 8, value)
  const out: number[] = []
  for (let i = 0; i < byteLen; i++) {
    const shift = BigInt((littleEndian ? i : byteLen - 1 - i) * 8)
    out.push(Number((unsigned >> shift) & 0xffn))
  }
  return out
}

function formatHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
}

function formatBin8(b: number): string {
  return b.toString(2).padStart(8, '0')
}

function parseHexBytes(raw: string): number[] {
  const cleaned = raw
    .replaceAll('\\x', ' ')
    .replaceAll('0x', ' ')
    .replaceAll('0X', ' ')
    .replace(/[^0-9a-fA-F]+/g, ' ')
    .trim()
  if (!cleaned) return []
  const tokens = cleaned.split(/\s+/)
  const bytes: number[] = []
  for (const tok of tokens) {
    if (tok.length <= 2) {
      const n = parseInt(tok, 16)
      if (!Number.isNaN(n)) bytes.push(n)
    } else {
      const padded = tok.length % 2 === 1 ? `0${tok}` : tok
      for (let i = 0; i < padded.length; i += 2) {
        const n = parseInt(padded.slice(i, i + 2), 16)
        if (!Number.isNaN(n)) bytes.push(n)
      }
    }
  }
  return bytes
}

function decodeHexStream(
  bytes: number[],
  format: StreamFormat,
): Array<{ offset: number; raw: number[]; value: string; note?: string }> {
  const results: Array<{ offset: number; raw: number[]; value: string; note?: string }> = []
  let i = 0

  if (format === 'uleb128' || format === 'sleb128' || format === 'zigzag') {
    while (i < bytes.length) {
      const start = i
      let shift = 0n
      let acc = 0n
      const consumed: number[] = []
      let terminated = false
      while (i < bytes.length && consumed.length < 10) {
        const b = bytes[i++]
        consumed.push(b)
        acc |= BigInt(b & 0x7f) << shift
        shift += 7n
        if ((b & 0x80) === 0) {
          terminated = true
          break
        }
      }
      if (!terminated) {
        results.push({
          offset: start,
          raw: consumed,
          value: 'TRUNCATED',
          note: 'Missing continuation terminator (MSB=0)',
        })
        break
      }
      if (format === 'uleb128') {
        results.push({ offset: start, raw: consumed, value: acc.toString() })
      } else if (format === 'zigzag') {
        const signed = zigzagDecode64(acc & MASK_64)
        results.push({
          offset: start,
          raw: consumed,
          value: signed.toString(),
          note: `raw uint = ${acc.toString()}`,
        })
      } else {
        const last = consumed[consumed.length - 1]
        if ((last & 0x40) !== 0) {
          acc |= ~0n << shift
        }
        results.push({ offset: start, raw: consumed, value: acc.toString() })
      }
    }
    return results
  }

  const width = format.startsWith('u16') ? 2 : 4
  const le = format.endsWith('le')
  while (i + width <= bytes.length) {
    const slice = bytes.slice(i, i + width)
    let val = 0n
    for (let j = 0; j < width; j++) {
      const idx = le ? j : width - 1 - j
      val |= BigInt(slice[idx]) << BigInt(j * 8)
    }
    results.push({
      offset: i,
      raw: slice,
      value: `${val.toString()} (0x${val.toString(16).toUpperCase()})`,
    })
    i += width
  }
  return results
}

const SAMPLE_STREAM_HEX = '96 01 AC 02 FE FF FF FF FF FF FF FF FF 01'

export function VarintEndianCodecTool() {
  const c = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<CodecMode>('encode')
  const [intInput, setIntInput] = useState('')
  const [streamFormat, setStreamFormat] = useState<StreamFormat>('uleb128')
  const [streamInput, setStreamInput] = useState('')

  const parsedInt = useMemo(() => parseBigIntInput(intInput), [intInput])

  const encoded = useMemo(() => {
    if (parsedInt === null) return null
    const uleb = encodeUleb128(parsedInt)
    const sleb = encodeSleb128(parsedInt)
    const zzVal = zigzagEncode64(parsedInt)
    const zzBytes = encodeUleb128(zzVal)

    const widths = [
      { label: '8-bit (u8 / i8)', bytes: 1 },
      { label: '16-bit (u16 / i16)', bytes: 2 },
      { label: '32-bit (u32 / i32)', bytes: 4 },
      { label: '64-bit (u64 / i64)', bytes: 8 },
    ].map((w) => ({
      label: w.label,
      le: formatHex(fixedBytes(parsedInt, w.bytes, true)),
      be: formatHex(fixedBytes(parsedInt, w.bytes, false)),
    }))

    const primaryBytes = parsedInt < 0n ? zzBytes : uleb
    const snippets = [
      `Hex:        ${formatHex(primaryBytes)}`,
      `Escaped:    ${primaryBytes.map((b) => `\\x${b.toString(16).padStart(2, '0')}`).join('')}`,
      `Uint8Array: new Uint8Array([${primaryBytes.map((b) => `0x${b.toString(16).padStart(2, '0')}`).join(', ')}])`,
      `Rust &[u8]: &[${primaryBytes.map((b) => `0x${b.toString(16).padStart(2, '0')}`).join(', ')}]`,
    ].join('\n')

    return { uleb, sleb, zzVal, zzBytes, widths, snippets }
  }, [parsedInt])

  const streamDecoded = useMemo(() => {
    const bytes = parseHexBytes(streamInput)
    if (bytes.length === 0) return { bytes: [], rows: [] }
    return { bytes, rows: decodeHexStream(bytes, streamFormat) }
  }, [streamInput, streamFormat])

  const renderByteCards = (bytes: number[]) => (
    <div className="mt-2 flex flex-wrap gap-2">
      {bytes.map((b, idx) => {
        const cont = (b & 0x80) !== 0
        const bin = formatBin8(b)
        return (
          <div
            key={idx}
            className="rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                B{idx}
              </span>
              <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                0x{b.toString(16).toUpperCase().padStart(2, '0')}
              </span>
            </div>
            <div className="pt-mono mt-1 text-xs tracking-wider">
              <span
                className={
                  cont
                    ? 'font-bold text-[var(--pt-accent)]'
                    : 'font-bold text-[var(--pt-success)]'
                }
              >
                {bin[0]}
              </span>
              <span className="text-[var(--pt-ink-soft)]">{bin.slice(1)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={mode === 'encode' ? 'primary' : 'ghost'}
          onClick={() => setMode('encode')}
        >
          <Binary className="h-4 w-4" />
          <span>{c.tabEncode}</span>
        </ToolButton>
        <ToolButton
          variant={mode === 'stream' ? 'primary' : 'ghost'}
          onClick={() => setMode('stream')}
        >
          <ArrowLeftRight className="h-4 w-4" />
          <span>{c.tabStream}</span>
        </ToolButton>
      </div>

      {mode === 'encode' ? (
        <div className="space-y-4">
          <ToolPanel
            eyebrow={c.eyebrowInput}
            title={c.titleInput}
            actions={
              <div className="flex flex-wrap gap-1.5">
                <ToolButton variant="ghost" size="sm" onClick={() => setIntInput('150')}>
                  {c.presetSmall}
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => setIntInput('300')}>
                  {c.presetMedium}
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => setIntInput('-1000')}>
                  {c.presetNegative}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setIntInput('1099511627818')}
                >
                  {c.preset64Bit}
                </ToolButton>
              </div>
            }
          >
            <ToolField label={c.intInputLabel} hint={c.intInputHint}>
              <ToolInput
                value={intInput}
                onChange={(e) => setIntInput(e.target.value)}
                className="pt-mono text-sm"
                placeholder="150, -1000, 0xCAFEBABE..."
              />
            </ToolField>
            {intInput.trim() && parsedInt === null && (
              <p className="mt-2 text-xs text-[var(--pt-danger)]">{c.invalidInt}</p>
            )}
          </ToolPanel>

          {encoded && parsedInt !== null && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label={c.statZigZag} value={encoded.zzVal.toString()} />
                <StatTile label={c.statUlebBytes} value={`${encoded.uleb.length} B`} />
                <StatTile label={c.statSlebBytes} value={`${encoded.sleb.length} B`} />
                <StatTile
                  label={c.statHex}
                  value={`${parsedInt < 0n ? '-' : ''}0x${(parsedInt < 0n ? -parsedInt : parsedInt).toString(16).toUpperCase()}`}
                />
              </div>

              <ToolPanel eyebrow={c.eyebrowVarint} title={c.titleVarint}>
                <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{c.msbNote}</p>

                <div className="space-y-4">
                  {/* ULEB128 */}
                  <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--pt-ink)]">
                          {c.ulebTitle}
                        </span>
                        <ToolBadge tone="accent">{encoded.uleb.length} B</ToolBadge>
                      </div>
                      <CopyButton value={formatHex(encoded.uleb)} />
                    </div>
                    {parsedInt < 0n && (
                      <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                        {c.unsignedNegNote}
                      </p>
                    )}
                    {renderByteCards(encoded.uleb)}
                  </div>

                  {/* ZigZag */}
                  <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--pt-ink)]">
                          {c.zigzagTitle}
                        </span>
                        <ToolBadge tone="accent2">
                          zz={encoded.zzVal.toString()} · {encoded.zzBytes.length} B
                        </ToolBadge>
                      </div>
                      <CopyButton value={formatHex(encoded.zzBytes)} />
                    </div>
                    {renderByteCards(encoded.zzBytes)}
                  </div>

                  {/* SLEB128 */}
                  <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--pt-ink)]">
                          {c.slebTitle}
                        </span>
                        <ToolBadge tone="neutral">{encoded.sleb.length} B</ToolBadge>
                      </div>
                      <CopyButton value={formatHex(encoded.sleb)} />
                    </div>
                    {renderByteCards(encoded.sleb)}
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel eyebrow={c.eyebrowFixed} title={c.titleFixed}>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                        <th className="py-2 pr-4">{c.colType}</th>
                        <th className="py-2 pr-4">{c.colLittleEndian}</th>
                        <th className="py-2">{c.colBigEndian}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {encoded.widths.map((row) => (
                        <tr
                          key={row.label}
                          className="border-b border-[var(--pt-border-subtle)]"
                        >
                          <td className="py-2 pr-4 font-semibold text-[var(--pt-ink)]">
                            {row.label}
                          </td>
                          <td className="pt-mono py-2 pr-4 text-[var(--pt-ink-soft)]">
                            <div className="flex items-center gap-2">
                              <span>{row.le}</span>
                              <CopyButton value={row.le} />
                            </div>
                          </td>
                          <td className="pt-mono py-2 text-[var(--pt-ink-soft)]">
                            <div className="flex items-center gap-2">
                              <span>{row.be}</span>
                              <CopyButton value={row.be} />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4">
                  <ToolField label={c.codeSnippetsLabel}>
                    <CodeOutput value={encoded.snippets} />
                  </ToolField>
                </div>
              </ToolPanel>
            </>
          )}
        </div>
      ) : (
        <ToolPanel
          eyebrow={c.eyebrowStream}
          title={c.titleStream}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setStreamFormat('zigzag')
                setStreamInput('00 01 02 03 CF 0F D0 0F')
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{c.loadStreamSample}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label={c.streamFormatLabel}>
                <ToolSelect
                  value={streamFormat}
                  onChange={(e) => setStreamFormat(e.target.value as StreamFormat)}
                >
                  <option value="uleb128">Unsigned LEB128 / Protobuf uint</option>
                  <option value="zigzag">Protobuf ZigZag (sint32/sint64)</option>
                  <option value="sleb128">Signed LEB128 (WASM / DWARF)</option>
                  <option value="u16le">UInt16 Little-Endian</option>
                  <option value="u16be">UInt16 Big-Endian</option>
                  <option value="u32le">UInt32 Little-Endian</option>
                  <option value="u32be">UInt32 Big-Endian</option>
                </ToolSelect>
              </ToolField>
              <div className="sm:col-span-2">
                <ToolField label={c.streamInputLabel} hint={c.streamInputHint}>
                  <ToolTextarea
                    rows={3}
                    value={streamInput}
                    onChange={(e) => setStreamInput(e.target.value)}
                    placeholder={SAMPLE_STREAM_HEX}
                    className="pt-mono text-xs"
                  />
                </ToolField>
              </div>
            </div>

            {!streamInput.trim() ? null : streamDecoded.rows.length === 0 ? (
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.invalidStream}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                      <th className="py-2 pr-4">{c.colOffset}</th>
                      <th className="py-2 pr-4">{c.colBytes}</th>
                      <th className="py-2">{c.colDecoded}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {streamDecoded.rows.map((row, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-[var(--pt-border-subtle)]"
                      >
                        <td className="pt-mono py-2 pr-4 text-[var(--pt-ink-muted)]">
                          0x{row.offset.toString(16).padStart(4, '0')} (+{row.raw.length}B)
                        </td>
                        <td className="pt-mono py-2 pr-4 text-[var(--pt-ink-soft)]">
                          {formatHex(row.raw)}
                        </td>
                        <td className="pt-mono py-2 font-semibold text-[var(--pt-ink)]">
                          <div className="flex flex-wrap items-center gap-2">
                            <Cpu className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                            <span>{row.value}</span>
                            {row.note && (
                              <span className="text-xs font-normal text-[var(--pt-ink-muted)]">
                                ({row.note})
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
