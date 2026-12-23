import {
  AlertTriangle,
  Binary,
  CheckCircle2,
  Sparkles,
  Wrench,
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

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
const CHARSET_MAP = new Map<string, number>(
  Array.from(CHARSET).map((ch, idx) => [ch, idx]),
)
const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
const BECH32_CONST = 1
const BECH32M_CONST = 0x2bc830a3

type Bech32Variant = 'bech32' | 'bech32m'
type LabTab = 'decode' | 'encode' | 'segwit'

function polymod(values: number[]): number {
  let chk = 1
  for (const v of values) {
    const b = chk >>> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) {
      if ((b >>> i) & 1) chk ^= GENERATOR[i]
    }
  }
  return chk >>> 0
}

function hrpExpand(hrp: string): number[] {
  const ret: number[] = []
  for (let i = 0; i < hrp.length; i++) ret.push(hrp.charCodeAt(i) >>> 5)
  ret.push(0)
  for (let i = 0; i < hrp.length; i++) ret.push(hrp.charCodeAt(i) & 31)
  return ret
}

function createChecksum(hrp: string, data: number[], variant: Bech32Variant): number[] {
  const values = [...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]
  const mod = polymod(values) ^ (variant === 'bech32m' ? BECH32M_CONST : BECH32_CONST)
  const ret: number[] = []
  for (let p = 0; p < 6; p++) ret.push((mod >>> (5 * (5 - p))) & 31)
  return ret
}

function encodeBech32(hrp: string, data5: number[], variant: Bech32Variant): string {
  const lowerHrp = hrp.toLowerCase()
  const combined = [...data5, ...createChecksum(lowerHrp, data5, variant)]
  return `${lowerHrp}1${combined.map((d) => CHARSET[d]).join('')}`
}

function convertBits(data: number[], fromBits: number, toBits: number, pad: boolean): number[] | null {
  let acc = 0
  let bits = 0
  const ret: number[] = []
  const maxv = (1 << toBits) - 1
  for (const value of data) {
    if (value < 0 || value >>> fromBits !== 0) return null
    acc = (acc << fromBits) | value
    bits += fromBits
    while (bits >= toBits) {
      bits -= toBits
      ret.push((acc >>> bits) & maxv)
    }
  }
  if (pad) {
    if (bits > 0) ret.push((acc << (toBits - bits)) & maxv)
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv) !== 0) {
    return null
  }
  return ret
}

function hexToBytes(hex: string): number[] | null {
  const clean = hex.replace(/^0x/i, '').replace(/[\s:_-]/g, '')
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) return null
  const out: number[] = []
  for (let i = 0; i < clean.length; i += 2) {
    out.push(parseInt(clean.slice(i, i + 2), 16))
  }
  return out
}

function bytesToHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('')
}

interface DecodedBech32 {
  valid: boolean
  variant?: Bech32Variant
  hrp: string
  separatorIdx: number
  data5: number[]
  checksum5: number[]
  payloadBytes?: number[]
  segwit?: { version: number; programHex: string; scriptType: string }
  nostrTlv?: Array<{ tag: number; label: string; value: string }>
  syndrome?: number
  error?: string
  suggestion?: { index: number; originalChar: string; fixedChar: string; fixedString: string; variant: Bech32Variant }
}

function decodeNostrTlv(bytes: number[]): Array<{ tag: number; label: string; value: string }> {
  const entries: Array<{ tag: number; label: string; value: string }> = []
  let i = 0
  while (i + 2 <= bytes.length) {
    const t = bytes[i]
    const l = bytes[i + 1]
    if (i + 2 + l > bytes.length) break
    const slice = bytes.slice(i + 2, i + 2 + l)
    const labelMap: Record<number, string> = {
      0: 'special (pubkey / id)',
      1: 'relay URL',
      2: 'author pubkey',
      3: 'kind (uint32)',
    }
    let val = bytesToHex(slice)
    if (t === 1) {
      val = new TextDecoder().decode(new Uint8Array(slice))
    } else if (t === 3 && slice.length === 4) {
      val = String(((slice[0] << 24) | (slice[1] << 16) | (slice[2] << 8) | slice[3]) >>> 0)
    }
    entries.push({ tag: t, label: labelMap[t] || `TLV type ${t}`, value: val })
    i += 2 + l
  }
  return entries
}

function inspectBech32(rawInput: string): DecodedBech32 {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return { valid: false, hrp: '', separatorIdx: -1, data5: [], checksum5: [], error: 'Empty input' }
  }
  const hasLower = /[a-z]/.test(trimmed)
  const hasUpper = /[A-Z]/.test(trimmed)
  if (hasLower && hasUpper) {
    return {
      valid: false,
      hrp: '',
      separatorIdx: -1,
      data5: [],
      checksum5: [],
      error: 'Mixed uppercase and lowercase characters violate BIP-173.',
    }
  }
  const str = trimmed.toLowerCase()
  const pos = str.lastIndexOf('1')
  if (pos < 1 || pos + 7 > str.length) {
    return {
      valid: false,
      hrp: '',
      separatorIdx: pos,
      data5: [],
      checksum5: [],
      error: "Missing valid '1' separator or payload shorter than 6-character checksum.",
    }
  }
  const hrp = str.slice(0, pos)
  for (let i = 0; i < hrp.length; i++) {
    const code = hrp.charCodeAt(i)
    if (code < 33 || code > 126) {
      return {
        valid: false,
        hrp,
        separatorIdx: pos,
        data5: [],
        checksum5: [],
        error: `Invalid HRP character at index ${i} (must be ASCII 33–126 per BIP-173).`,
      }
    }
  }
  const dataPart = str.slice(pos + 1)
  const all5: number[] = []
  const invalidIndices: number[] = []
  for (let i = 0; i < dataPart.length; i++) {
    const v = CHARSET_MAP.get(dataPart[i])
    if (v === undefined) {
      invalidIndices.push(pos + 1 + i)
      all5.push(0)
    } else {
      all5.push(v)
    }
  }

  const data5 = all5.slice(0, -6)
  const checksum5 = all5.slice(-6)
  const check = polymod([...hrpExpand(hrp), ...all5])
  const isSegwitHrp = hrp === 'bc' || hrp === 'tb' || hrp === 'bcrt'

  const validateSegwit = (
    payload5: number[],
    variant: Bech32Variant,
  ): {
    segwit?: DecodedBech32['segwit']
    payloadBytes?: number[]
    error?: string
  } => {
    if (payload5.length < 1) {
      return { error: 'SegWit address is missing witness version (BIP-173/BIP-350).' }
    }
    const version = payload5[0]
    if (version > 16) {
      return { error: `Invalid SegWit witness version ${version} (must be 0–16 per BIP-173/BIP-350).` }
    }
    if (version === 0 && variant !== 'bech32') {
      return { error: 'SegWit v0 requires Bech32 (BIP-173), not Bech32m.' }
    }
    if (version > 0 && variant !== 'bech32m') {
      return { error: `SegWit v${version} requires Bech32m (BIP-350), not Bech32.` }
    }
    const prog = convertBits(payload5.slice(1), 5, 8, false)
    if (!prog) {
      return { error: 'Invalid 5-to-8 bit padding in SegWit witness program (BIP-173).' }
    }
    if (prog.length < 2 || prog.length > 40) {
      return { error: `Invalid SegWit witness program length (${prog.length} bytes; must be 2–40).` }
    }
    if (version === 0 && prog.length !== 20 && prog.length !== 32) {
      return { error: `SegWit v0 witness program must be 20 or 32 bytes (got ${prog.length}).` }
    }
    let scriptType = `SegWit v${version} (${prog.length} bytes)`
    if (version === 0 && prog.length === 20) scriptType = 'P2WPKH (SegWit v0 · 20B)'
    else if (version === 0 && prog.length === 32) scriptType = 'P2WSH (SegWit v0 · 32B)'
    else if (version === 1 && prog.length === 32) scriptType = 'P2TR Taproot (SegWit v1 · 32B)'
    return {
      payloadBytes: prog,
      segwit: { version, programHex: bytesToHex(prog), scriptType },
    }
  }

  if (invalidIndices.length === 0 && (check === BECH32_CONST || check === BECH32M_CONST)) {
    const variant: Bech32Variant = check === BECH32M_CONST ? 'bech32m' : 'bech32'
    let segwit: DecodedBech32['segwit']
    let payloadBytes: number[] | undefined
    let nostrTlv: DecodedBech32['nostrTlv']

    if (isSegwitHrp) {
      const sw = validateSegwit(data5, variant)
      if (sw.error) {
        return {
          valid: false,
          variant,
          hrp,
          separatorIdx: pos,
          data5,
          checksum5,
          syndrome: check,
          error: sw.error,
        }
      }
      payloadBytes = sw.payloadBytes
      segwit = sw.segwit
    } else {
      const converted = convertBits(data5, 5, 8, false)
      if (converted) {
        payloadBytes = converted
        if (hrp === 'nprofile' || hrp === 'nevent' || hrp === 'naddr') {
          nostrTlv = decodeNostrTlv(converted)
        }
      }
    }

    return {
      valid: true,
      variant,
      hrp,
      separatorIdx: pos,
      data5,
      checksum5,
      payloadBytes,
      segwit,
      nostrTlv,
      syndrome: check,
    }
  }

  // Attempt single-character error locator across the data + checksum section
  let suggestion: DecodedBech32['suggestion']
  if (invalidIndices.length <= 1) {
    const expanded = hrpExpand(hrp)
    const searchPositions =
      invalidIndices.length === 1
        ? [invalidIndices[0] - (pos + 1)]
        : Array.from({ length: dataPart.length }, (_, idx) => idx)
    for (const i of searchPositions) {
      if (suggestion) break
      const origChar = dataPart[i]
      for (let c = 0; c < CHARSET.length; c++) {
        if (CHARSET[c] === origChar) continue
        const candidate = [...all5]
        candidate[i] = c
        const mod = polymod([...expanded, ...candidate])
        if (mod === BECH32_CONST || mod === BECH32M_CONST) {
          const candVariant: Bech32Variant = mod === BECH32M_CONST ? 'bech32m' : 'bech32'
          if (isSegwitHrp && validateSegwit(candidate.slice(0, -6), candVariant).error) {
            continue
          }
          const fixedData = dataPart.slice(0, i) + CHARSET[c] + dataPart.slice(i + 1)
          suggestion = {
            index: pos + 1 + i,
            originalChar: origChar,
            fixedChar: CHARSET[c],
            fixedString: `${hrp}1${fixedData}`,
            variant: candVariant,
          }
          break
        }
      }
    }
  }

  return {
    valid: false,
    hrp,
    separatorIdx: pos,
    data5,
    checksum5,
    syndrome: check,
    error:
      invalidIndices.length === 1
        ? `Invalid Bech32 character '${str[invalidIndices[0]]}' at index ${invalidIndices[0]}.`
        : invalidIndices.length > 1
          ? `Invalid Bech32 characters at indices ${invalidIndices.join(', ')}.`
          : `Checksum verification failed (BCH polymod = 0x${check.toString(16).padStart(8, '0')}).`,
    suggestion,
  }
}

const SAMPLE_STRINGS = [
  {
    id: 'taproot',
    label: 'Bitcoin Taproot (Bech32m · v1)',
    value: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
  },
  {
    id: 'segwit-v0',
    label: 'Bitcoin SegWit P2WPKH (Bech32 · v0)',
    value: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
  },
  {
    id: 'nostr-npub',
    label: 'Nostr Public Key (NIP-19 npub)',
    value: 'npub180cvv07tjdrrgpa0j7j7tmnyl2yr6yr7l8j4s3evf6u64th6gkwsyjh6w6',
  },
  {
    id: 'age-pubkey',
    label: 'age Encryption Public Key (X25519)',
    value: 'age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p',
  },
  {
    id: 'typo-demo',
    label: 'Broken Checksum Demo (1-Char Typo)',
    value: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5',
  },
]

const COPY: Record<
  LocaleId,
  {
    tabDecode: string
    tabEncode: string
    tabSegwit: string
    decodeEyebrow: string
    decodeTitle: string
    sampleLabel: string
    inputLabel: string
    anatomyLabel: string
    validMsg: string
    fixFoundTitle: string
    applyFixBtn: string
    payloadHexLabel: string
    payloadUtf8Label: string
    nostrTlvTitle: string
    encodeEyebrow: string
    encodeTitle: string
    hrpLabel: string
    variantLabel: string
    hexInputLabel: string
    encodedOutputLabel: string
    segwitEyebrow: string
    segwitTitle: string
    networkLabel: string
    witnessVerLabel: string
    programHexLabel: string
    segwitAddrLabel: string
    statStatus: string
    statVariant: string
    statHrp: string
    statBytes: string
    validBadge: string
    invalidBadge: string
  }
> = {
  en: {
    tabDecode: 'Inspect & Typo Locator',
    tabEncode: 'Bech32 / Bech32m Encoder',
    tabSegwit: 'Bitcoin SegWit / Taproot Builder',
    decodeEyebrow: 'BIP-173 / BIP-350 Decoder',
    decodeTitle: 'Bech32 / Bech32m Anatomy & BCH Error Locator',
    sampleLabel: 'Load Sample Vector',
    inputLabel: 'Bech32 / Bech32m String (Bitcoin, Nostr NIP-19, age, Cosmos, Lightning)',
    anatomyLabel: 'Color-Coded Character Anatomy (HRP · Separator · Data · 6-Char Checksum)',
    validMsg: 'Checksum verified cleanly against the BCH generator polynomial.',
    fixFoundTitle: 'Single-character typo located!',
    applyFixBtn: 'Apply Auto-Fix',
    payloadHexLabel: 'Decoded Payload (8-bit Hex)',
    payloadUtf8Label: 'UTF-8 / Text Preview (if printable)',
    nostrTlvTitle: 'Nostr NIP-19 TLV Records',
    encodeEyebrow: 'Custom HRP Encoder',
    encodeTitle: 'Encode Arbitrary Hex Payload to Bech32 / Bech32m',
    hrpLabel: 'Human-Readable Part (HRP)',
    variantLabel: 'Checksum Standard',
    hexInputLabel: 'Payload Hex Bytes',
    encodedOutputLabel: 'Encoded Bech32 Output',
    segwitEyebrow: 'BIP-173 / BIP-350 Address Builder',
    segwitTitle: 'Witness Program → SegWit / Taproot Address',
    networkLabel: 'Network HRP',
    witnessVerLabel: 'Witness Version (v0 = Bech32, v1–v16 = Bech32m)',
    programHexLabel: 'Witness Program Hex (20B P2WPKH or 32B P2WSH / Taproot)',
    segwitAddrLabel: 'Generated SegWit Address',
    statStatus: 'Checksum',
    statVariant: 'Standard',
    statHrp: 'HRP Prefix',
    statBytes: 'Payload Size',
    validBadge: 'VALID',
    invalidBadge: 'INVALID',
  },
  'zh-CN': {
    tabDecode: '解码剖析与单字纠错',
    tabEncode: '通用 Bech32/32m 编码',
    tabSegwit: 'SegWit / Taproot 构造器',
    decodeEyebrow: 'BIP-173 / BIP-350 协议解析',
    decodeTitle: 'Bech32 / Bech32m 字节解剖与 BCH 错字定位器',
    sampleLabel: '载入测试向量',
    inputLabel: '输入 Bech32 / Bech32m 字符串（Bitcoin、Nostr NIP-19、age、Cosmos 等）',
    anatomyLabel: '字符结构着色图（HRP 前缀 · 分隔符 1 · 5-bit 数据 · 6位 BCH 校验和）',
    validMsg: 'BCH 多项式校验完全通过，数据未被篡改。',
    fixFoundTitle: '已自动定位到 1 处字符拼写错误！',
    applyFixBtn: '一键修复',
    payloadHexLabel: '解码后的 8-bit 原始载荷（Hex）',
    payloadUtf8Label: '可打印 UTF-8 预览',
    nostrTlvTitle: 'Nostr NIP-19 TLV 字段解析',
    encodeEyebrow: '自定义 HRP 编码器',
    encodeTitle: '将任意 Hex 字节编码为 Bech32 / Bech32m',
    hrpLabel: '人类可读前缀（HRP）',
    variantLabel: '校验标准',
    hexInputLabel: '载荷字节（Hex）',
    encodedOutputLabel: 'Bech32 编码结果',
    segwitEyebrow: 'BIP-173 / BIP-350 地址构造',
    segwitTitle: '见证程序 Hex → SegWit / Taproot 地址',
    networkLabel: '网络前缀 HRP',
    witnessVerLabel: '见证版本（v0 用 Bech32，v1–v16 强制 Bech32m）',
    programHexLabel: '见证程序 Hex（20 字节 P2WPKH 或 32 字节 P2WSH / Taproot）',
    segwitAddrLabel: '生成的 SegWit 地址',
    statStatus: '校验状态',
    statVariant: '协议版本',
    statHrp: 'HRP 前缀',
    statBytes: '载荷长度',
    validBadge: '有效',
    invalidBadge: '校验失败',
  },
  ja: {
    tabDecode: 'デコード＆誤字位置検出',
    tabEncode: 'Bech32 / 32m エンコーダー',
    tabSegwit: 'SegWit / Taproot 生成',
    decodeEyebrow: 'BIP-173 / BIP-350 解析',
    decodeTitle: 'Bech32 / Bech32m 構造解析＆BCH 誤字特定ラボ',
    sampleLabel: 'サンプルベクトル',
    inputLabel: 'Bech32 / Bech32m 文字列（Bitcoin・Nostr NIP-19・age 等）',
    anatomyLabel: '文字構造ハイライト（HRP・区切り 1・5bit データ・6文字チェックサム）',
    validMsg: 'BCH 多項式チェックサム検証に合格しました。',
    fixFoundTitle: '1文字の誤入力位置を特定しました！',
    applyFixBtn: '自動修正を適用',
    payloadHexLabel: 'デコード済み 8-bit ペイロード (Hex)',
    payloadUtf8Label: 'UTF-8 テキストプレビュー',
    nostrTlvTitle: 'Nostr NIP-19 TLV フィールド',
    encodeEyebrow: 'カスタム HRP エンコード',
    encodeTitle: '任意の Hex データを Bech32 / Bech32m へ変換',
    hrpLabel: 'Human-Readable Part (HRP)',
    variantLabel: 'チェックサム規格',
    hexInputLabel: 'ペイロード Hex',
    encodedOutputLabel: 'エンコード結果',
    segwitEyebrow: 'BIP-173 / BIP-350 アドレス生成',
    segwitTitle: 'Witness Program → SegWit / Taproot アドレス',
    networkLabel: 'ネットワーク HRP',
    witnessVerLabel: 'Witness バージョン（v0=Bech32、v1〜v16=Bech32m）',
    programHexLabel: 'Witness Program Hex（20B P2WPKH または 32B P2WSH / Taproot）',
    segwitAddrLabel: '生成アドレス',
    statStatus: 'チェックサム',
    statVariant: '規格',
    statHrp: 'HRP',
    statBytes: 'ペイロード長',
    validBadge: '有効',
    invalidBadge: '不正',
  },
}

const SAMPLE_ENC_HEX = '3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d'
const SAMPLE_SW_PROG_HEX = '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'

export function Bech32CodecLabTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<LabTab>('decode')
  const [decodeInput, setDecodeInput] = useState('')

  // Encoder tab state
  const [encHrp, setEncHrp] = useState('npub')
  const [encVariant, setEncVariant] = useState<Bech32Variant>('bech32')
  const [encHex, setEncHex] = useState('')

  // SegWit tab state
  const [swNetwork, setSwNetwork] = useState<'bc' | 'tb' | 'bcrt'>('bc')
  const [swVersion, setSwVersion] = useState(1)
  const [swProgHex, setSwProgHex] = useState('')

  const decoded = useMemo(() => inspectBech32(decodeInput), [decodeInput])
  const hasDecodeInput = decodeInput.trim().length > 0

  const encodedResult = useMemo(() => {
    if (!encHex.trim()) return { error: '', value: '' }
    const cleanHrp = encHrp.trim().toLowerCase()
    if (!cleanHrp || !/^[!-~]+$/.test(cleanHrp)) {
      return { error: 'HRP must be non-empty ASCII (33–126).', value: '' }
    }
    const bytes = hexToBytes(encHex)
    if (!bytes) return { error: 'Invalid hexadecimal payload.', value: '' }
    const data5 = convertBits(bytes, 8, 5, true)
    if (!data5) return { error: 'Failed to convert 8-bit bytes to 5-bit groups.', value: '' }
    return { value: encodeBech32(cleanHrp, data5, encVariant), error: '' }
  }, [encHrp, encVariant, encHex])

  const segwitResult = useMemo(() => {
    if (!swProgHex.trim()) return { error: '', value: '', variant: undefined as Bech32Variant | undefined }
    const bytes = hexToBytes(swProgHex)
    if (!bytes) return { error: 'Invalid hexadecimal witness program.', value: '' }
    if (swVersion === 0 && bytes.length !== 20 && bytes.length !== 32) {
      return { error: 'SegWit v0 requires exactly 20 bytes (P2WPKH) or 32 bytes (P2WSH).', value: '' }
    }
    if (bytes.length < 2 || bytes.length > 40) {
      return { error: 'Witness program must be between 2 and 40 bytes.', value: '' }
    }
    const data5 = convertBits(bytes, 8, 5, true)
    if (!data5) return { error: 'Bit conversion error.', value: '' }
    const variant: Bech32Variant = swVersion === 0 ? 'bech32' : 'bech32m'
    return { value: encodeBech32(swNetwork, [swVersion, ...data5], variant), error: '', variant }
  }, [swNetwork, swVersion, swProgHex])

  const printableUtf8 = useMemo(() => {
    if (!decoded.payloadBytes || decoded.payloadBytes.length === 0) return ''
    try {
      const txt = new TextDecoder('utf-8', { fatal: true }).decode(
        new Uint8Array(decoded.payloadBytes),
      )
      return /^[\x20-\x7e\s]+$/.test(txt) ? txt : ''
    } catch {
      return ''
    }
  }, [decoded.payloadBytes])

  const normalizedInput = decodeInput.trim().toLowerCase()

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statStatus}
          value={!hasDecodeInput ? '—' : decoded.valid ? copy.validBadge : copy.invalidBadge}
        />
        <StatTile
          label={copy.statVariant}
          value={decoded.variant ? decoded.variant.toUpperCase() : '—'}
        />
        <StatTile label={copy.statHrp} value={decoded.hrp || '—'} />
        <StatTile
          label={copy.statBytes}
          value={decoded.payloadBytes ? `${decoded.payloadBytes.length} B` : '—'}
          sub={decoded.segwit?.scriptType}
        />
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['decode', copy.tabDecode],
            ['encode', copy.tabEncode],
            ['segwit', copy.tabSegwit],
          ] as const
        ).map(([id, label]) => (
          <ToolButton
            key={id}
            variant={tab === id ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTab(id)}
          >
            {label}
          </ToolButton>
        ))}
      </div>

      {tab === 'decode' && (
        <ToolPanel
          eyebrow={copy.decodeEyebrow}
          title={copy.decodeTitle}
          actions={
            hasDecodeInput ? (
              <ToolBadge tone={decoded.valid ? 'success' : 'danger'}>
                <Binary className="h-3 w-3" />
                {decoded.valid ? copy.validBadge : copy.invalidBadge}
              </ToolBadge>
            ) : undefined
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_STRINGS.map((s) => (
                <ToolButton
                  key={s.id}
                  variant="ghost"
                  size="sm"
                  onClick={() => setDecodeInput(s.value)}
                >
                  <Sparkles className="h-3 w-3" />
                  {s.label}
                </ToolButton>
              ))}
            </div>

            <ToolField label={copy.inputLabel}>
              <ToolTextarea
                rows={3}
                value={decodeInput}
                onChange={(e) => setDecodeInput(e.target.value)}
                placeholder={SAMPLE_STRINGS[0].value}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            {/* Color-coded character anatomy */}
            {normalizedInput && decoded.separatorIdx > 0 && (
              <div className="space-y-1.5">
                <div className="pt-label">{copy.anatomyLabel}</div>
                <div className="pt-mono flex flex-wrap gap-0.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-xs leading-relaxed">
                  {Array.from(normalizedInput).map((ch, idx) => {
                    const isHrp = idx < decoded.separatorIdx
                    const isSep = idx === decoded.separatorIdx
                    const isChecksum = idx >= normalizedInput.length - 6
                    const isTypo = decoded.suggestion?.index === idx
                    const cls = isTypo
                      ? 'bg-[var(--pt-danger)] text-white font-extrabold ring-2 ring-[var(--pt-danger)]'
                      : isHrp
                        ? 'bg-[var(--pt-accent)]/20 text-[var(--pt-accent)] font-bold'
                        : isSep
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface)] font-bold'
                          : isChecksum
                            ? 'bg-[var(--pt-accent-2)]/20 text-[var(--pt-accent-2)] font-bold'
                            : 'text-[var(--pt-ink)]'
                    return (
                      <span
                        key={idx}
                        title={`Index ${idx}`}
                        className={`inline-block rounded px-1 py-0.5 ${cls}`}
                      >
                        {ch}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Status / Error Locator */}
            {!hasDecodeInput ? null : decoded.valid ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-success)]/45 bg-[var(--pt-success)]/10 p-3 text-xs text-[var(--pt-ink)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                <div>
                  <div className="font-semibold">
                    {decoded.variant?.toUpperCase()} · {copy.validMsg}
                  </div>
                  {decoded.segwit && (
                    <div className="pt-mono mt-1 text-xs text-[var(--pt-ink-soft)]">
                      {decoded.segwit.scriptType}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)]/45 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="pt-mono">{decoded.error}</span>
                </div>

                {decoded.suggestion && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-accent)]/45 bg-[var(--pt-accent)]/10 p-3 text-xs text-[var(--pt-ink)]">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-[var(--pt-accent)]">
                        <Wrench className="h-3.5 w-3.5" />
                        <span>{copy.fixFoundTitle}</span>
                      </div>
                      <div className="pt-mono text-xs">
                        Index #{decoded.suggestion.index}: '{decoded.suggestion.originalChar}' → '
                        {decoded.suggestion.fixedChar}' ({decoded.suggestion.variant.toUpperCase()})
                      </div>
                    </div>
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => setDecodeInput(decoded.suggestion!.fixedString)}
                    >
                      {copy.applyFixBtn}
                    </ToolButton>
                  </div>
                )}
              </div>
            )}

            {decoded.payloadBytes && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <ToolField label={copy.payloadHexLabel}>
                  <CodeOutput value={bytesToHex(decoded.payloadBytes)} />
                </ToolField>
                <ToolField label={copy.payloadUtf8Label}>
                  <CodeOutput value={printableUtf8 || '(binary payload)'} copyable={Boolean(printableUtf8)} />
                </ToolField>
              </div>
            )}

            {decoded.nostrTlv && decoded.nostrTlv.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="pt-label">{copy.nostrTlvTitle}</div>
                {decoded.nostrTlv.map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)]/60 py-1.5 text-xs last:border-b-0"
                  >
                    <span className="font-semibold text-[var(--pt-ink)]">
                      [{entry.tag}] {entry.label}
                    </span>
                    <span className="pt-mono break-all text-xs text-[var(--pt-ink-soft)]">
                      {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </ToolPanel>
      )}

      {tab === 'encode' && (
        <ToolPanel
          eyebrow={copy.encodeEyebrow}
          title={copy.encodeTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setEncHex(SAMPLE_ENC_HEX)}
              >
                <Sparkles className="h-3 w-3" />
                <span>Sample</span>
              </ToolButton>
              <CopyButton value={encodedResult.value} />
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.hrpLabel}>
                <ToolInput
                  value={encHrp}
                  onChange={(e) => setEncHrp(e.target.value)}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={copy.variantLabel}>
                <ToolSelect
                  value={encVariant}
                  onChange={(e) => setEncVariant(e.target.value as Bech32Variant)}
                >
                  <option value="bech32">Bech32 (BIP-173 · const 0x01)</option>
                  <option value="bech32m">Bech32m (BIP-350 · const 0x2bc830a3)</option>
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField label={copy.hexInputLabel}>
              <ToolTextarea
                rows={3}
                value={encHex}
                onChange={(e) => setEncHex(e.target.value)}
                placeholder={SAMPLE_ENC_HEX}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            {encodedResult.error ? (
              <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
                {encodedResult.error}
              </div>
            ) : (
              <ToolField label={copy.encodedOutputLabel}>
                <CodeOutput value={encodedResult.value} />
              </ToolField>
            )}
          </div>
        </ToolPanel>
      )}

      {tab === 'segwit' && (
        <ToolPanel
          eyebrow={copy.segwitEyebrow}
          title={copy.segwitTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setSwProgHex(SAMPLE_SW_PROG_HEX)}
              >
                <Sparkles className="h-3 w-3" />
                <span>Sample</span>
              </ToolButton>
              <CopyButton value={segwitResult.value} />
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.networkLabel}>
                <ToolSelect
                  value={swNetwork}
                  onChange={(e) => setSwNetwork(e.target.value as 'bc' | 'tb' | 'bcrt')}
                >
                  <option value="bc">Mainnet (bc)</option>
                  <option value="tb">Testnet / Signet (tb)</option>
                  <option value="bcrt">Regtest (bcrt)</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.witnessVerLabel}>
                <ToolSelect
                  value={String(swVersion)}
                  onChange={(e) => setSwVersion(Number(e.target.value))}
                >
                  <option value="0">v0 · P2WPKH / P2WSH (Bech32)</option>
                  <option value="1">v1 · Taproot P2TR (Bech32m)</option>
                  <option value="2">v2 · Future SegWit (Bech32m)</option>
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField label={copy.programHexLabel}>
              <ToolTextarea
                rows={2}
                value={swProgHex}
                onChange={(e) => setSwProgHex(e.target.value)}
                placeholder={SAMPLE_SW_PROG_HEX}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            {segwitResult.error ? (
              <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
                {segwitResult.error}
              </div>
            ) : (
              <ToolField
                label={copy.segwitAddrLabel}
                hint={segwitResult.variant?.toUpperCase()}
              >
                <CodeOutput value={segwitResult.value} />
              </ToolField>
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
