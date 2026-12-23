import { ArrowLeftRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type CodecScheme =
  | 'base32'
  | 'base32hex'
  | 'crockford'
  | 'base58'
  | 'base58check'
  | 'ascii85'
  | 'z85'

type Direction = 'encode' | 'decode'
type ByteFormat = 'utf8' | 'hex'

const RFC4648_B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const RFC4648_B32HEX = '0123456789ABCDEFGHIJKLMNOPQRSTUV'
const CROCKFORD_B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const BITCOIN_B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const Z85_ALPHABET =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    scheme: string
    encode: string
    decode: string
    swap: string
    inputFormat: string
    utf8Mode: string
    hexMode: string
    usePadding: string
    ascii85Delimiters: string
    inputLabel: string
    outputLabel: string
    hexView: string
    inputBytes: string
    outputChars: string
    expansion: string
    matrixEyebrow: string
    matrixTitle: string
    checksumOk: string
    sampleText: string
    sampleHex: string
    z85Note: string
  }
> = {
  en: {
    eyebrow: 'Binary & Text Codecs',
    title: 'Base32, Base58 & Base85 (Z85) Codec',
    scheme: 'Encoding Scheme',
    encode: 'Encode',
    decode: 'Decode',
    swap: 'Swap',
    inputFormat: 'Raw Data Format',
    utf8Mode: 'UTF-8 Text',
    hexMode: 'Hex Bytes',
    usePadding: 'Include "=" padding (Base32)',
    ascii85Delimiters: 'Wrap with <~ ... ~> (ASCII85)',
    inputLabel: 'Input',
    outputLabel: 'Output',
    hexView: 'Hex Byte Representation',
    inputBytes: 'Raw Bytes',
    outputChars: 'Encoded Length',
    expansion: 'Ratio',
    matrixEyebrow: 'Side-by-Side Comparison',
    matrixTitle: 'All Encodings Matrix',
    checksumOk: 'Base58Check SHA-256d Verified',
    sampleText: 'Sample Text',
    sampleHex: 'Sample 20-byte Hash',
    z85Note: 'Z85 requires 4-byte multiples; trailing zero padding is automatically applied when encoding.',
  },
  'zh-CN': {
    eyebrow: '二进制与文本编解码',
    title: 'Base32 / Base58 / Base85 (Z85) 编解码器',
    scheme: '编码标准',
    encode: '编码 (Encode)',
    decode: '解码 (Decode)',
    swap: '互换输入输出',
    inputFormat: '原始数据格式',
    utf8Mode: 'UTF-8 文本',
    hexMode: '十六进制字节 (Hex)',
    usePadding: '保留 "=" 填充位 (Base32)',
    ascii85Delimiters: '包裹 <~ ... ~> 定界符 (ASCII85)',
    inputLabel: '输入内容',
    outputLabel: '转换结果',
    hexView: '十六进制字节视图',
    inputBytes: '原始字节数',
    outputChars: '编码后长度',
    expansion: '膨胀率',
    matrixEyebrow: '多编码横向对照',
    matrixTitle: '全格式编码对比矩阵',
    checksumOk: 'Base58Check 双重 SHA-256 校验通过',
    sampleText: '示例文本',
    sampleHex: '示例 20 字节哈希',
    z85Note: 'Z85 规范要求输入为 4 字节整数倍；编码非对齐数据时将自动补零对齐。',
  },
  ja: {
    eyebrow: 'バイナリ・テキスト符号化',
    title: 'Base32 / Base58 / Base85 (Z85) エンコーダー',
    scheme: 'エンコード方式',
    encode: 'エンコード',
    decode: 'デコード',
    swap: '入出力を入れ替え',
    inputFormat: '生データ形式',
    utf8Mode: 'UTF-8 テキスト',
    hexMode: '16進バイト (Hex)',
    usePadding: '"=" パディングを付与 (Base32)',
    ascii85Delimiters: '<~ ... ~> で囲む (ASCII85)',
    inputLabel: '入力',
    outputLabel: '出力',
    hexView: '16進バイト表示',
    inputBytes: '元バイト数',
    outputChars: '出力文字数',
    expansion: '倍率',
    matrixEyebrow: '一括比較',
    matrixTitle: '全方式エンコード比較',
    checksumOk: 'Base58Check SHA-256d 検証 OK',
    sampleText: 'サンプル文字列',
    sampleHex: 'サンプル 20 バイト',
    z85Note: 'Z85 は 4 バイト単位が必須のため、端数がある場合は自動でゼロパディングしてエンコードします。',
  },
}

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: false })

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ')
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\b0x(?=[0-9a-fA-F])/gi, '').replace(/[\s,:-]+/g, '')
  if (/[^0-9a-fA-F]/.test(clean)) {
    throw new Error('Hex input contains invalid non-hex characters.')
  }
  if (clean.length % 2 !== 0) {
    throw new Error('Hex input must have an even number of hex digits.')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function encodeBase32(bytes: Uint8Array, alphabet: string, pad: boolean): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) {
    out += alphabet[(value << (5 - bits)) & 31]
  }
  if (pad) {
    while (out.length % 8 !== 0) out += '='
  }
  return out
}

function decodeBase32(input: string, alphabet: string, crockford = false): Uint8Array {
  let clean = input.replace(/[\s=-]+/g, '').toUpperCase()
  if (crockford) {
    clean = clean.replace(/[IL]/g, '1').replace(/O/g, '0')
  }
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch)
    if (idx === -1) throw new Error(`Invalid Base32 character: "${ch}"`)
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return ''
  let zeros = 0
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++
  let num = 0n
  for (const b of bytes) num = (num << 8n) + BigInt(b)
  let out = ''
  while (num > 0n) {
    const rem = Number(num % 58n)
    out = BITCOIN_B58[rem] + out
    num /= 58n
  }
  return '1'.repeat(zeros) + out
}

function decodeBase58(input: string): Uint8Array {
  const clean = input.trim()
  if (!clean) return new Uint8Array(0)
  let zeros = 0
  while (zeros < clean.length && clean[zeros] === '1') zeros++
  let num = 0n
  for (const ch of clean) {
    const idx = BITCOIN_B58.indexOf(ch)
    if (idx === -1) throw new Error(`Invalid Base58 character: "${ch}"`)
    num = num * 58n + BigInt(idx)
  }
  const bytes: number[] = []
  while (num > 0n) {
    bytes.push(Number(num & 0xffn))
    num >>= 8n
  }
  bytes.reverse()
  const out = new Uint8Array(zeros + bytes.length)
  out.set(bytes, zeros)
  return out
}

async function doubleSha256(bytes: Uint8Array): Promise<Uint8Array> {
  const view = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const first = await crypto.subtle.digest('SHA-256', view)
  const second = await crypto.subtle.digest('SHA-256', first)
  return new Uint8Array(second)
}

async function encodeBase58Check(bytes: Uint8Array): Promise<string> {
  const hash = await doubleSha256(bytes)
  const payload = new Uint8Array(bytes.length + 4)
  payload.set(bytes, 0)
  payload.set(hash.subarray(0, 4), bytes.length)
  return encodeBase58(payload)
}

async function decodeBase58Check(input: string): Promise<Uint8Array> {
  const raw = decodeBase58(input)
  if (raw.length < 4) throw new Error('Base58Check payload too short (< 4 bytes).')
  const payload = raw.subarray(0, raw.length - 4)
  const checksum = raw.subarray(raw.length - 4)
  const expected = (await doubleSha256(payload)).subarray(0, 4)
  for (let i = 0; i < 4; i++) {
    if (checksum[i] !== expected[i]) {
      throw new Error('Base58Check checksum mismatch.')
    }
  }
  return payload
}

function encodeAscii85(bytes: Uint8Array, delimiters: boolean): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 4) {
    const remaining = Math.min(4, bytes.length - i)
    let val = 0
    for (let j = 0; j < 4; j++) {
      val = val * 256 + (j < remaining ? bytes[i + j] : 0)
    }
    if (remaining === 4 && val === 0) {
      out += 'z'
      continue
    }
    const chars = new Array<string>(5)
    for (let k = 4; k >= 0; k--) {
      chars[k] = String.fromCharCode((val % 85) + 33)
      val = Math.floor(val / 85)
    }
    out += chars.slice(0, remaining + 1).join('')
  }
  return delimiters ? `<~${out}~>` : out
}

function decodeAscii85(input: string): Uint8Array {
  let clean = input.trim()
  if (clean.startsWith('<~')) clean = clean.slice(2)
  if (clean.endsWith('~>')) clean = clean.slice(0, -2)
  clean = clean.replace(/\s+/g, '')

  const out: number[] = []
  let group: number[] = []

  for (const ch of clean) {
    if (ch === 'z') {
      if (group.length !== 0) throw new Error('Unexpected "z" inside ASCII85 group.')
      out.push(0, 0, 0, 0)
      continue
    }
    const code = ch.charCodeAt(0)
    if (code < 33 || code > 117) throw new Error(`Invalid ASCII85 character: "${ch}"`)
    group.push(code - 33)
    if (group.length === 5) {
      let val = 0
      for (const n of group) val = val * 85 + n
      if (val > 0xffffffff) throw new Error('ASCII85 32-bit overflow.')
      out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff)
      group = []
    }
  }

  if (group.length === 1) throw new Error('Invalid trailing single ASCII85 character.')
  if (group.length > 1) {
    const padCount = 5 - group.length
    for (let i = 0; i < padCount; i++) group.push(84)
    let val = 0
    for (const n of group) val = val * 85 + n
    if (val > 0xffffffff) throw new Error('ASCII85 32-bit overflow.')
    const block = [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff]
    out.push(...block.slice(0, 4 - padCount))
  }
  return new Uint8Array(out)
}

function encodeZ85(bytes: Uint8Array): string {
  const paddedLen = Math.ceil(bytes.length / 4) * 4
  const padded = new Uint8Array(paddedLen)
  padded.set(bytes, 0)
  let out = ''
  for (let i = 0; i < padded.length; i += 4) {
    let val =
      ((padded[i] << 24) >>> 0) + (padded[i + 1] << 16) + (padded[i + 2] << 8) + padded[i + 3]
    const chars = new Array<string>(5)
    for (let k = 4; k >= 0; k--) {
      chars[k] = Z85_ALPHABET[val % 85]
      val = Math.floor(val / 85)
    }
    out += chars.join('')
  }
  return out
}

function decodeZ85(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, '')
  if (clean.length % 5 !== 0) {
    throw new Error('Z85 string length must be a multiple of 5.')
  }
  const out = new Uint8Array((clean.length / 5) * 4)
  for (let i = 0; i < clean.length; i += 5) {
    let val = 0
    for (let j = 0; j < 5; j++) {
      const idx = Z85_ALPHABET.indexOf(clean[i + j])
      if (idx === -1) throw new Error(`Invalid Z85 character: "${clean[i + j]}"`)
      val = val * 85 + idx
    }
    if (val > 0xffffffff) throw new Error('Z85 32-bit overflow.')
    const base = (i / 5) * 4
    out[base] = (val >>> 24) & 0xff
    out[base + 1] = (val >>> 16) & 0xff
    out[base + 2] = (val >>> 8) & 0xff
    out[base + 3] = val & 0xff
  }
  return out
}

const SAMPLE_TEXT_INPUT = 'Hello PaneTool! Local-first codecs.'
const SAMPLE_HEX_INPUT = '00 89 ab cd ef ab ba ab ba ab ba ab ba ab ba ab ba ab ba ab ba'

export function BaseEncodingsTool() {
  const copy = useLocalizedCopy(COPY)
  const [scheme, setScheme] = useState<CodecScheme>('base58')
  const [direction, setDirection] = useState<Direction>('encode')
  const [byteFormat, setByteFormat] = useState<ByteFormat>('utf8')
  const [usePadding, setUsePadding] = useState(true)
  const [ascii85Delimiters, setAscii85Delimiters] = useState(true)
  const [input, setInput] = useState('')

  const [result, setResult] = useState<{
    output: string
    rawBytes: Uint8Array
    error: string | null
    checksumVerified: boolean
  }>({ output: '', rawBytes: new Uint8Array(0), error: null, checksumVerified: false })

  const [matrix, setMatrix] = useState<Array<{ label: string; value: string }>>([])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!input.trim()) {
        if (!cancelled) {
          setResult({ output: '', rawBytes: new Uint8Array(0), error: null, checksumVerified: false })
          setMatrix([])
        }
        return
      }
      try {
        if (direction === 'encode') {
          const bytes = byteFormat === 'hex' ? hexToBytes(input) : encoder.encode(input)
          let encoded = ''
          switch (scheme) {
            case 'base32':
              encoded = encodeBase32(bytes, RFC4648_B32, usePadding)
              break
            case 'base32hex':
              encoded = encodeBase32(bytes, RFC4648_B32HEX, usePadding)
              break
            case 'crockford':
              encoded = encodeBase32(bytes, CROCKFORD_B32, false)
              break
            case 'base58':
              encoded = encodeBase58(bytes)
              break
            case 'base58check':
              encoded = await encodeBase58Check(bytes)
              break
            case 'ascii85':
              encoded = encodeAscii85(bytes, ascii85Delimiters)
              break
            case 'z85':
              encoded = encodeZ85(bytes)
              break
          }

          const b58c = await encodeBase58Check(bytes)
          if (!cancelled) {
            setResult({ output: encoded, rawBytes: bytes, error: null, checksumVerified: false })
            setMatrix([
              { label: 'RFC 4648 Base32', value: encodeBase32(bytes, RFC4648_B32, usePadding) },
              { label: 'Crockford Base32', value: encodeBase32(bytes, CROCKFORD_B32, false) },
              { label: 'Bitcoin Base58', value: encodeBase58(bytes) },
              { label: 'Base58Check', value: b58c },
              { label: 'ASCII85 (Adobe)', value: encodeAscii85(bytes, ascii85Delimiters) },
              { label: 'ZeroMQ Z85', value: encodeZ85(bytes) },
            ])
          }
        } else {
          let bytes: Uint8Array
          let verified = false
          switch (scheme) {
            case 'base32':
              bytes = decodeBase32(input, RFC4648_B32)
              break
            case 'base32hex':
              bytes = decodeBase32(input, RFC4648_B32HEX)
              break
            case 'crockford':
              bytes = decodeBase32(input, CROCKFORD_B32, true)
              break
            case 'base58':
              bytes = decodeBase58(input)
              break
            case 'base58check':
              bytes = await decodeBase58Check(input)
              verified = true
              break
            case 'ascii85':
              bytes = decodeAscii85(input)
              break
            case 'z85':
              bytes = decodeZ85(input)
              break
          }
          const outText = byteFormat === 'hex' ? bytesToHex(bytes) : decoder.decode(bytes)
          if (!cancelled) {
            setResult({
              output: outText,
              rawBytes: bytes,
              error: null,
              checksumVerified: verified,
            })
            setMatrix([])
          }
        }
      } catch (err) {
        if (!cancelled) {
          setResult({
            output: '',
            rawBytes: new Uint8Array(0),
            error: err instanceof Error ? err.message : String(err),
            checksumVerified: false,
          })
          setMatrix([])
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [input, scheme, direction, byteFormat, usePadding, ascii85Delimiters])

  const ratio = useMemo(() => {
    if (result.rawBytes.length === 0) return '—'
    const encodedLen = direction === 'encode' ? result.output.length : input.trim().length
    return `${(encodedLen / result.rawBytes.length).toFixed(2)}×`
  }, [result, direction, input])

  const handleSwap = () => {
    if (result.error || !result.output) return
    setInput(result.output)
    setDirection((d) => (d === 'encode' ? 'decode' : 'encode'))
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={direction === 'encode' ? 'primary' : 'secondary'}
              onClick={() => setDirection('encode')}
            >
              {copy.encode}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={direction === 'decode' ? 'primary' : 'secondary'}
              onClick={() => setDirection('decode')}
            >
              {copy.decode}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {copy.swap}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <ToolField label={copy.scheme}>
              <ToolSelect
                value={scheme}
                onChange={(e) => setScheme(e.target.value as CodecScheme)}
              >
                <option value="base32">RFC 4648 Base32</option>
                <option value="base32hex">RFC 4648 Base32hex</option>
                <option value="crockford">Crockford Base32</option>
                <option value="base58">Bitcoin / IPFS Base58</option>
                <option value="base58check">Base58Check (SHA-256d)</option>
                <option value="ascii85">Adobe ASCII85 (Base85)</option>
                <option value="z85">ZeroMQ Z85</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.inputFormat}>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  size="sm"
                  variant={byteFormat === 'utf8' ? 'primary' : 'secondary'}
                  onClick={() => setByteFormat('utf8')}
                >
                  {copy.utf8Mode}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={byteFormat === 'hex' ? 'primary' : 'secondary'}
                  onClick={() => setByteFormat('hex')}
                >
                  {copy.hexMode}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDirection('encode')
                    setByteFormat('utf8')
                    setInput(SAMPLE_TEXT_INPUT)
                  }}
                >
                  {copy.sampleText}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDirection('encode')
                    setByteFormat('hex')
                    setInput(SAMPLE_HEX_INPUT)
                  }}
                >
                  {copy.sampleHex}
                </ToolButton>
              </div>
            </ToolField>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {(scheme === 'base32' || scheme === 'base32hex') && (
              <ToolToggle checked={usePadding} onChange={setUsePadding} label={copy.usePadding} />
            )}
            {scheme === 'ascii85' && (
              <ToolToggle
                checked={ascii85Delimiters}
                onChange={setAscii85Delimiters}
                label={copy.ascii85Delimiters}
              />
            )}
            {scheme === 'z85' && (
              <span className="text-xs text-[var(--pt-ink-muted)]">{copy.z85Note}</span>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolField label={copy.inputLabel}>
              <ToolTextarea
                rows={6}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={byteFormat === 'hex' ? SAMPLE_HEX_INPUT : SAMPLE_TEXT_INPUT}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            <ToolField
              label={copy.outputLabel}
              actions={
                result.checksumVerified ? (
                  <ToolBadge tone="success">{copy.checksumOk}</ToolBadge>
                ) : undefined
              }
            >
              {result.error ? (
                <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
                  {result.error}
                </div>
              ) : (
                <CodeOutput value={result.output} className="min-h-[144px]" />
              )}
            </ToolField>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <StatTile label={copy.inputBytes} value={`${result.rawBytes.length} B`} />
            <StatTile
              label={copy.outputChars}
              value={direction === 'encode' ? result.output.length : input.trim().length}
            />
            <StatTile label={copy.expansion} value={ratio} />
          </div>

          {result.rawBytes.length > 0 && (
            <ToolField label={copy.hexView}>
              <CodeOutput value={bytesToHex(result.rawBytes)} />
            </ToolField>
          )}
        </div>
      </ToolPanel>

      {direction === 'encode' && matrix.length > 0 && (
        <ToolPanel eyebrow={copy.matrixEyebrow} title={copy.matrixTitle}>
          <div className="space-y-2">
            {matrix.map((row) => (
              <div
                key={row.label}
                className="flex flex-col gap-1.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="pt-label mb-1">{row.label}</div>
                  <div className="pt-mono break-all text-xs text-[var(--pt-ink)]">
                    {row.value || '—'}
                  </div>
                </div>
                <CopyButton value={row.value} className="shrink-0" />
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
