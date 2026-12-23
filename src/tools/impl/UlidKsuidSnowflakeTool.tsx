import { Binary, Fingerprint, RefreshCw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ToolTab = 'generate' | 'decode'
type IdFormat = 'ulid' | 'ksuid' | 'snowflake'
type SnowflakePresetId = 'twitter' | 'discord' | 'instagram' | 'custom'

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CROCKFORD_MAP: Record<string, number> = (() => {
  const m: Record<string, number> = {}
  for (let i = 0; i < CROCKFORD.length; i++) m[CROCKFORD[i]] = i
  m.O = 0
  m.I = 1
  m.L = 1
  return m
})()

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const BASE62_MAP: Record<string, bigint> = (() => {
  const m: Record<string, bigint> = {}
  for (let i = 0; i < BASE62.length; i++) m[BASE62[i]] = BigInt(i)
  return m
})()

const KSUID_EPOCH = 1400000000 // 2014-05-13T16:53:20Z
const MAX_DATE_MS = 8_640_000_000_000_000
const MAX_ULID_MS = 2 ** 48 - 1

interface SnowflakePreset {
  id: SnowflakePresetId
  label: string
  epochMs: number
  signBits: number
  datacenterBits: number
  workerBits: number
  sequenceBits: number
}

const SNOWFLAKE_PRESETS: Record<SnowflakePresetId, SnowflakePreset> = {
  twitter: {
    id: 'twitter',
    label: 'Twitter (2010-11-04 · 41/5/5/12)',
    epochMs: 1288834974657,
    signBits: 1,
    datacenterBits: 5,
    workerBits: 5,
    sequenceBits: 12,
  },
  discord: {
    id: 'discord',
    label: 'Discord (2015-01-01 · 42/5/5/12)',
    epochMs: 1420070400000,
    signBits: 0,
    datacenterBits: 5,
    workerBits: 5,
    sequenceBits: 12,
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram (2011-08-24 · 41/13/0/10)',
    epochMs: 1314220021721,
    signBits: 0,
    datacenterBits: 13,
    workerBits: 0,
    sequenceBits: 10,
  },
  custom: {
    id: 'custom',
    label: 'Custom Epoch (41/5/5/12)',
    epochMs: 1704067200000, // 2024-01-01T00:00:00Z
    signBits: 1,
    datacenterBits: 5,
    workerBits: 5,
    sequenceBits: 12,
  },
}

function randomBytes(len: number): Uint8Array {
  const out = new Uint8Array(len)
  crypto.getRandomValues(out)
  return out
}

function encodeUlidTime(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.min(MAX_ULID_MS, Math.max(0, Math.floor(ms))) : 0
  let n = BigInt(safeMs)
  let str = ''
  for (let i = 0; i < 10; i++) {
    str = CROCKFORD[Number(n & 31n)] + str
    n >>= 5n
  }
  return str
}

function encodeUlidRandom(rand80: bigint): string {
  let n = rand80
  let str = ''
  for (let i = 0; i < 16; i++) {
    str = CROCKFORD[Number(n & 31n)] + str
    n >>= 5n
  }
  return str
}

function randomBigIntBits(bits: number): bigint {
  const byteCount = Math.ceil(bits / 8)
  const bytes = randomBytes(byteCount)
  let n = 0n
  for (const b of bytes) n = (n << 8n) | BigInt(b)
  const mask = (1n << BigInt(bits)) - 1n
  return n & mask
}

function generateUlidBatch(count: number, baseMs: number, monotonic: boolean): string[] {
  const out: string[] = []
  let prevRand = randomBigIntBits(80)
  for (let i = 0; i < count; i++) {
    const tStr = encodeUlidTime(baseMs)
    const rand = monotonic
      ? (prevRand + BigInt(i)) & ((1n << 80n) - 1n)
      : randomBigIntBits(80)
    out.push(tStr + encodeUlidRandom(rand))
  }
  return out
}

function generateKsuidBatch(count: number, baseMs: number): string[] {
  const tsSec = Math.max(0, Math.floor(baseMs / 1000) - KSUID_EPOCH)
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const payload = randomBytes(16)
    const buf = new Uint8Array(20)
    buf[0] = (tsSec >>> 24) & 0xff
    buf[1] = (tsSec >>> 16) & 0xff
    buf[2] = (tsSec >>> 8) & 0xff
    buf[3] = tsSec & 0xff
    buf.set(payload, 4)

    let num = 0n
    for (const b of buf) num = (num << 8n) | BigInt(b)
    let encoded = ''
    for (let k = 0; k < 27; k++) {
      encoded = BASE62[Number(num % 62n)] + encoded
      num /= 62n
    }
    out.push(encoded)
  }
  return out
}

function generateSnowflakeBatch(
  count: number,
  baseMs: number,
  epochMs: number,
  datacenterBits: number,
  workerBits: number,
  sequenceBits: number,
  datacenterId: number,
  workerId: number,
  startSeq: number,
): string[] {
  const safeBaseMs = Number.isFinite(baseMs) ? baseMs : Date.now()
  const safeEpochMs = Number.isFinite(epochMs) ? epochMs : 0
  const rawDelta = Math.floor(safeBaseMs - safeEpochMs)
  const delta = BigInt(Number.isFinite(rawDelta) ? Math.max(0, rawDelta) : 0)
  const dcMask = (1n << BigInt(datacenterBits)) - 1n
  const wkMask = (1n << BigInt(workerBits)) - 1n
  const seqMask = (1n << BigInt(sequenceBits)) - 1n

  const dcShift = BigInt(workerBits + sequenceBits)
  const wkShift = BigInt(sequenceBits)
  const tsShift = BigInt(datacenterBits + workerBits + sequenceBits)

  const safeDc = BigInt(Number.isFinite(datacenterId) ? Math.max(0, Math.trunc(datacenterId)) : 0) & dcMask
  const safeWk = BigInt(Number.isFinite(workerId) ? Math.max(0, Math.trunc(workerId)) : 0) & wkMask
  const safeStartSeq = BigInt(Number.isFinite(startSeq) ? Math.max(0, Math.trunc(startSeq)) : 0)

  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const seq = (safeStartSeq + BigInt(i)) & seqMask
    const id =
      (delta << tsShift) |
      (safeDc << dcShift) |
      (safeWk << wkShift) |
      seq
    out.push(id.toString(10))
  }
  return out
}

interface DecodedId {
  raw: string
  format: IdFormat | 'unknown'
  valid: boolean
  error?: string
  timestampMs?: number
  isoTime?: string
  hex?: string
  binary?: string
  entropyHex?: string
  uuidEquivalent?: string
  snowflakeParts?: {
    preset: string
    epochMs: number
    timestampDelta: string
    datacenterId: number
    workerId: number
    sequence: number
    bitSegments: Array<{ label: string; bits: string; colorClass: string }>
  }
}

function formatUuidFrom128(n: bigint): string {
  const hex = n.toString(16).padStart(32, '0')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function decodeUlid(raw: string): DecodedId {
  const upper = raw.toUpperCase()
  if (upper.length !== 26) {
    return { raw, format: 'ulid', valid: false, error: 'ULID must be 26 Crockford Base32 characters' }
  }
  let full = 0n
  for (let i = 0; i < 26; i++) {
    const v = CROCKFORD_MAP[upper[i]]
    if (v === undefined) {
      return { raw, format: 'ulid', valid: false, error: `Invalid Crockford Base32 char "${upper[i]}"` }
    }
    if (i === 0 && v > 7) {
      return { raw, format: 'ulid', valid: false, error: 'ULID overflow: first character must be 0–7' }
    }
    full = (full << 5n) | BigInt(v)
  }
  const tsMs = Number(full >> 80n)
  const entropy = full & ((1n << 80n) - 1n)
  return {
    raw,
    format: 'ulid',
    valid: true,
    timestampMs: tsMs,
    isoTime: new Date(tsMs).toISOString(),
    hex: full.toString(16).padStart(32, '0'),
    binary: full.toString(2).padStart(128, '0'),
    entropyHex: entropy.toString(16).padStart(20, '0'),
    uuidEquivalent: formatUuidFrom128(full),
  }
}

function decodeKsuid(raw: string): DecodedId {
  if (raw.length !== 27) {
    return { raw, format: 'ksuid', valid: false, error: 'KSUID must be 27 Base62 characters' }
  }
  let num = 0n
  for (let i = 0; i < 27; i++) {
    const v = BASE62_MAP[raw[i]]
    if (v === undefined) {
      return { raw, format: 'ksuid', valid: false, error: `Invalid Base62 char "${raw[i]}"` }
    }
    num = num * 62n + v
  }
  if (num >= 1n << 160n) {
    return { raw, format: 'ksuid', valid: false, error: 'KSUID exceeds 160-bit range' }
  }
  const tsOffset = Number(num >> 128n)
  const tsMs = (tsOffset + KSUID_EPOCH) * 1000
  const payload = num & ((1n << 128n) - 1n)
  return {
    raw,
    format: 'ksuid',
    valid: true,
    timestampMs: tsMs,
    isoTime: new Date(tsMs).toISOString(),
    hex: num.toString(16).padStart(40, '0'),
    entropyHex: payload.toString(16).padStart(32, '0'),
  }
}

function decodeSnowflake(raw: string, preset: SnowflakePreset, customEpochMs: number): DecodedId {
  if (!/^\d{10,20}$/.test(raw)) {
    return { raw, format: 'snowflake', valid: false, error: 'Snowflake must be a 64-bit unsigned decimal integer' }
  }
  let num: bigint
  try {
    num = BigInt(raw)
  } catch {
    return { raw, format: 'snowflake', valid: false, error: 'Invalid integer' }
  }
  if (num < 0n || num >= 1n << 64n) {
    return { raw, format: 'snowflake', valid: false, error: 'Value outside 64-bit range' }
  }
  const epochMs = preset.id === 'custom' ? customEpochMs : preset.epochMs
  const dcBits = preset.datacenterBits
  const wkBits = preset.workerBits
  const seqBits = preset.sequenceBits

  const seqMask = (1n << BigInt(seqBits)) - 1n
  const wkMask = (1n << BigInt(wkBits)) - 1n
  const dcMask = (1n << BigInt(dcBits)) - 1n

  const sequence = Number(num & seqMask)
  const workerId = Number((num >> BigInt(seqBits)) & wkMask)
  const datacenterId = Number((num >> BigInt(seqBits + wkBits)) & dcMask)
  const tsDelta = num >> BigInt(seqBits + wkBits + dcBits)
  const tsMs = epochMs + Number(tsDelta)

  const bin64 = num.toString(2).padStart(64, '0')
  const signBitCount = preset.signBits
  const tsLen = 64 - signBitCount - dcBits - wkBits - seqBits
  const signBitStr = bin64.slice(0, signBitCount)
  const tsBits = bin64.slice(signBitCount, signBitCount + tsLen)
  const dcBitStr = bin64.slice(signBitCount + tsLen, signBitCount + tsLen + dcBits)
  const wkBitStr = bin64.slice(signBitCount + tsLen + dcBits, signBitCount + tsLen + dcBits + wkBits)
  const seqBitStr = bin64.slice(64 - seqBits)

  const segments: Array<{ label: string; bits: string; colorClass: string }> = []
  if (signBitCount > 0) {
    segments.push({
      label: `Sign (${signBitCount}b)`,
      bits: signBitStr,
      colorClass: 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
    })
  }
  segments.push({
    label: `Timestamp (${tsLen}b)`,
    bits: tsBits,
    colorClass: 'bg-[var(--pt-accent)]/15 text-[var(--pt-accent)]',
  })
  if (dcBits > 0) {
    segments.push({
      label: `Datacenter / Shard (${dcBits}b)`,
      bits: dcBitStr,
      colorClass: 'bg-[var(--pt-accent-2)]/15 text-[var(--pt-accent-2)]',
    })
  }
  if (wkBits > 0) {
    segments.push({
      label: `Worker (${wkBits}b)`,
      bits: wkBitStr,
      colorClass: 'bg-emerald-500/15 text-emerald-500',
    })
  }
  segments.push({
    label: `Sequence (${seqBits}b)`,
    bits: seqBitStr,
    colorClass: 'bg-amber-500/15 text-amber-500',
  })

  const decodedDate = Number.isFinite(tsMs) ? new Date(tsMs) : null
  const isoTime =
    decodedDate && !Number.isNaN(decodedDate.getTime()) ? decodedDate.toISOString() : 'Invalid Date'

  return {
    raw,
    format: 'snowflake',
    valid: true,
    timestampMs: tsMs,
    isoTime,
    hex: num.toString(16).padStart(16, '0'),
    binary: bin64,
    snowflakeParts: {
      preset: preset.label,
      epochMs,
      timestampDelta: tsDelta.toString(10),
      datacenterId,
      workerId,
      sequence,
      bitSegments: segments,
    },
  }
}

function autoDecodeId(rawInput: string, sfPreset: SnowflakePreset, customEpochMs: number): DecodedId {
  const s = rawInput.trim()
  if (/^\d{10,20}$/.test(s)) {
    return decodeSnowflake(s, sfPreset, customEpochMs)
  }
  if (s.length === 26 && /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-zOoIiLl]{26}$/.test(s)) {
    return decodeUlid(s)
  }
  if (s.length === 27 && /^[0-9A-Za-z]{27}$/.test(s)) {
    return decodeKsuid(s)
  }
  return {
    raw: s,
    format: 'unknown',
    valid: false,
    error: 'Unrecognized format (expected 26-char ULID, 27-char KSUID, or 64-bit Snowflake decimal)',
  }
}

const SAMPLE_DECODE_INPUT = `01JEGH8T9M4V7K2P5Q8R1S3W6X
2q5w8K9m3N1p7R4t6V2x8Y0z3B5
1865319248391045120`

const COPY: Record<
  LocaleId,
  {
    tabGenerate: string
    tabDecode: string
    formatLabel: string
    countLabel: string
    monotonicLabel: string
    useCustomTime: string
    customTimeLabel: string
    sfPresetLabel: string
    sfEpochLabel: string
    sfDatacenter: string
    sfWorker: string
    sfSequence: string
    generateBtn: string
    decodeSelectedBtn: string
    outputTitle: string
    outputEyebrow: string
    decodeInputTitle: string
    decodeInputHint: string
    loadSamples: string
    resultsTitle: string
    statFormat: string
    statTimestamp: string
    statEpochMs: string
    statEntropy: string
    uuidCompat: string
    bitLayout: string
    dcId: string
    wkId: string
    seqId: string
    hexLabel: string
    emptyDecode: string
    localNote: string
    clearBtn: string
  }
> = {
  en: {
    tabGenerate: 'Generate IDs',
    tabDecode: 'Universal Decoder',
    formatLabel: 'ID Format',
    countLabel: 'Batch Count',
    monotonicLabel: 'Monotonic increment (same ms)',
    useCustomTime: 'Custom timestamp',
    customTimeLabel: 'UTC ISO / Unix ms',
    sfPresetLabel: 'Snowflake Layout',
    sfEpochLabel: 'Custom Epoch (ms)',
    sfDatacenter: 'Datacenter / Shard',
    sfWorker: 'Worker ID',
    sfSequence: 'Start Sequence',
    generateBtn: 'Regenerate',
    decodeSelectedBtn: 'Inspect First ID',
    outputTitle: 'Generated IDs',
    outputEyebrow: 'CSPRNG · Lexicographically Sortable',
    decodeInputTitle: 'Paste ULID, KSUID, or Snowflake IDs',
    decodeInputHint: 'One ID per line — format is auto-detected',
    loadSamples: 'Load Samples',
    resultsTitle: 'Decoded Breakdown',
    statFormat: 'Format',
    statTimestamp: 'Timestamp (UTC)',
    statEpochMs: 'Unix Epoch (ms)',
    statEntropy: 'Random / Payload Hex',
    uuidCompat: 'UUIDv4-Compatible 128-bit View',
    bitLayout: '64-Bit Field Breakdown',
    dcId: 'Datacenter / Shard',
    wkId: 'Worker ID',
    seqId: 'Sequence',
    hexLabel: 'Full Hex',
    emptyDecode: 'Enter one or more ULID, KSUID, or Snowflake IDs to inspect.',
    localNote: 'All IDs are generated locally via Web Crypto CSPRNG.',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    tabGenerate: '批量生成 ID',
    tabDecode: '通用解析器',
    formatLabel: 'ID 类型',
    countLabel: '生成数量',
    monotonicLabel: '同毫秒单调递增 (Monotonic)',
    useCustomTime: '指定时间戳',
    customTimeLabel: 'ISO 时间或毫秒时间戳',
    sfPresetLabel: 'Snowflake 位段预设',
    sfEpochLabel: '自定义纪元 Epoch (ms)',
    sfDatacenter: '数据中心 / 分片 ID',
    sfWorker: '机器节点 Worker ID',
    sfSequence: '起始序列号',
    generateBtn: '重新生成',
    decodeSelectedBtn: '解析首条 ID',
    outputTitle: '生成结果',
    outputEyebrow: 'CSPRNG 加密随机 · 字典序可排序',
    decodeInputTitle: '粘贴 ULID、KSUID 或 Snowflake ID',
    decodeInputHint: '每行一条，自动识别格式并提取时间戳与位段',
    loadSamples: '载入示例',
    resultsTitle: '结构化解析结果',
    statFormat: '识别格式',
    statTimestamp: '嵌入时间 (UTC)',
    statEpochMs: '毫秒时间戳',
    statEntropy: '随机负载 (Hex)',
    uuidCompat: '兼容 128 位 UUID 格式',
    bitLayout: '64 位二进制位段拆解',
    dcId: '数据中心 / 分片',
    wkId: 'Worker 节点',
    seqId: '序列号',
    hexLabel: '完整十六进制',
    emptyDecode: '输入一条或多条 ULID / KSUID / Snowflake ID 以开始解析。',
    localNote: '所有 ID 均在浏览器本地通过 Web Crypto 密码学随机数生成。',
    clearBtn: '清空',
  },
  ja: {
    tabGenerate: 'ID 一括生成',
    tabDecode: 'ユニバーサル解析',
    formatLabel: 'ID 形式',
    countLabel: '生成件数',
    monotonicLabel: '同一ミリ秒で単調増加 (Monotonic)',
    useCustomTime: '時刻を指定',
    customTimeLabel: 'ISO 日時または Unix ms',
    sfPresetLabel: 'Snowflake ビット構成',
    sfEpochLabel: 'カスタムエポック (ms)',
    sfDatacenter: 'データセンター / シャード',
    sfWorker: 'ワーカー ID',
    sfSequence: '開始シーケンス',
    generateBtn: '再生成',
    decodeSelectedBtn: '先頭 ID を解析',
    outputTitle: '生成された ID',
    outputEyebrow: 'CSPRNG · 辞書順ソート可能',
    decodeInputTitle: 'ULID / KSUID / Snowflake ID を貼り付け',
    decodeInputHint: '1行につき1件、形式を自動判別して時刻やビット構成を抽出します',
    loadSamples: 'サンプル読込',
    resultsTitle: '解析結果',
    statFormat: '判別形式',
    statTimestamp: '埋め込み時刻 (UTC)',
    statEpochMs: 'Unix 時刻 (ms)',
    statEntropy: 'ランダムペイロード (Hex)',
    uuidCompat: '128ビット UUID 互換表現',
    bitLayout: '64ビット構成内訳',
    dcId: 'データセンター / シャード',
    wkId: 'ワーカー ID',
    seqId: 'シーケンス',
    hexLabel: '完全 Hex',
    emptyDecode: 'ULID・KSUID・Snowflake ID を入力してください。',
    localNote: 'すべての ID はブラウザ内の Web Crypto CSPRNG でローカル生成されます。',
    clearBtn: 'クリア',
  },
}

export function UlidKsuidSnowflakeTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<ToolTab>('generate')
  const [format, setFormat] = useState<IdFormat>('ulid')
  const [count, setCount] = useState(8)
  const [monotonic, setMonotonic] = useState(true)
  const [useCustomTime, setUseCustomTime] = useState(false)
  const [customTimeInput, setCustomTimeInput] = useState('2026-01-01T00:00:00.000Z')

  const [sfPresetId, setSfPresetId] = useState<SnowflakePresetId>('twitter')
  const [customEpochMs, setCustomEpochMs] = useState('1704067200000')
  const [datacenterId, setDatacenterId] = useState(1)
  const [workerId, setWorkerId] = useState(7)
  const [startSeq, setStartSeq] = useState(0)

  const [generated, setGenerated] = useState<string[]>([])
  const [decodeInput, setDecodeInput] = useState('')

  const sfPreset = SNOWFLAKE_PRESETS[sfPresetId]
  const parsedCustomEpoch = useMemo(() => {
    const n = Number(customEpochMs)
    return Number.isFinite(n) && n >= 0 ? Math.min(MAX_DATE_MS, Math.floor(n)) : 1704067200000
  }, [customEpochMs])

  const resolveTimestampMs = (): number => {
    if (!useCustomTime) return Date.now()
    const trimmed = customTimeInput.trim()
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      if (!Number.isFinite(n)) return Date.now()
      const ms = n < 1e12 ? n * 1000 : n
      return Math.min(MAX_DATE_MS, Math.max(0, Math.floor(ms)))
    }
    const parsed = Date.parse(trimmed)
    return Number.isFinite(parsed) ? parsed : Date.now()
  }

  const sanitizeIntField = (raw: string, max: number): number => {
    const n = Number(raw)
    if (!Number.isFinite(n)) return 0
    return Math.min(max, Math.max(0, Math.trunc(n)))
  }

  const regenerate = () => {
    const safeCount = Math.min(100, Math.max(1, Math.trunc(count) || 1))
    const baseMs = resolveTimestampMs()
    if (format === 'ulid') {
      setGenerated(generateUlidBatch(safeCount, baseMs, monotonic))
    } else if (format === 'ksuid') {
      setGenerated(generateKsuidBatch(safeCount, baseMs))
    } else {
      const epoch = sfPreset.id === 'custom' ? parsedCustomEpoch : sfPreset.epochMs
      setGenerated(
        generateSnowflakeBatch(
          safeCount,
          baseMs,
          epoch,
          sfPreset.datacenterBits,
          sfPreset.workerBits,
          sfPreset.sequenceBits,
          datacenterId,
          workerId,
          startSeq,
        ),
      )
    }
  }

  useEffect(() => {
    regenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, count, monotonic, useCustomTime, sfPresetId, datacenterId, workerId, startSeq])

  const decodedItems = useMemo(() => {
    const lines = decodeInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 50)
    return lines.map((line) => autoDecodeId(line, sfPreset, parsedCustomEpoch))
  }, [decodeInput, sfPreset, parsedCustomEpoch])

  const firstGeneratedDecoded = useMemo(() => {
    if (!generated[0]) return null
    return autoDecodeId(generated[0], sfPreset, parsedCustomEpoch)
  }, [generated, sfPreset, parsedCustomEpoch])

  const joinedOutput = generated.join('\n')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={tab === 'generate' ? 'primary' : 'secondary'}
            onClick={() => setTab('generate')}
          >
            <Fingerprint className="h-3.5 w-3.5" />
            {copy.tabGenerate}
          </ToolButton>
          <ToolButton
            variant={tab === 'decode' ? 'primary' : 'secondary'}
            onClick={() => setTab('decode')}
          >
            <Search className="h-3.5 w-3.5" />
            {copy.tabDecode}
          </ToolButton>
        </div>
        <span className="text-xs text-[var(--pt-ink-muted)]">{copy.localNote}</span>
      </div>

      {tab === 'generate' ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <ToolPanel
            className="lg:col-span-5"
            eyebrow="ULID · KSUID · SNOWFLAKE"
            title={copy.tabGenerate}
            actions={
              <ToolButton onClick={regenerate} size="sm">
                <RefreshCw className="h-3.5 w-3.5" />
                {copy.generateBtn}
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <ToolField label={copy.formatLabel}>
                <div className="grid grid-cols-3 gap-2">
                  {(['ulid', 'ksuid', 'snowflake'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormat(f)}
                      className={cn(
                        'cursor-pointer rounded-xl border px-3 py-2 pt-mono text-xs font-bold uppercase transition-colors',
                        format === f
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </ToolField>

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.countLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    max={100}
                    value={count}
                    onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
                  />
                </ToolField>
                {format === 'ulid' && (
                  <div className="flex items-end pb-2">
                    <ToolToggle
                      checked={monotonic}
                      onChange={setMonotonic}
                      label={copy.monotonicLabel}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-3">
                <ToolToggle
                  checked={useCustomTime}
                  onChange={setUseCustomTime}
                  label={copy.useCustomTime}
                />
                {useCustomTime && (
                  <ToolField label={copy.customTimeLabel}>
                    <ToolInput
                      value={customTimeInput}
                      onChange={(e) => setCustomTimeInput(e.target.value)}
                      onBlur={regenerate}
                      placeholder="2026-01-01T00:00:00.000Z or 1767225600000"
                    />
                  </ToolField>
                )}
              </div>

              {format === 'snowflake' && (
                <div className="space-y-3 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-3">
                  <ToolField label={copy.sfPresetLabel}>
                    <ToolSelect
                      value={sfPresetId}
                      onChange={(e) => setSfPresetId(e.target.value as SnowflakePresetId)}
                    >
                      {Object.values(SNOWFLAKE_PRESETS).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  {sfPresetId === 'custom' && (
                    <ToolField label={copy.sfEpochLabel}>
                      <ToolInput
                        value={customEpochMs}
                        onChange={(e) => setCustomEpochMs(e.target.value)}
                        onBlur={regenerate}
                      />
                    </ToolField>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <ToolField label={copy.sfDatacenter}>
                      <ToolInput
                        type="number"
                        min={0}
                        max={(1 << sfPreset.datacenterBits) - 1}
                        value={datacenterId}
                        onChange={(e) =>
                          setDatacenterId(
                            sanitizeIntField(e.target.value, (1 << sfPreset.datacenterBits) - 1),
                          )
                        }
                      />
                    </ToolField>
                    <ToolField label={copy.sfWorker}>
                      <ToolInput
                        type="number"
                        min={0}
                        max={sfPreset.workerBits > 0 ? (1 << sfPreset.workerBits) - 1 : 0}
                        disabled={sfPreset.workerBits === 0}
                        value={workerId}
                        onChange={(e) =>
                          setWorkerId(
                            sanitizeIntField(
                              e.target.value,
                              sfPreset.workerBits > 0 ? (1 << sfPreset.workerBits) - 1 : 0,
                            ),
                          )
                        }
                      />
                    </ToolField>
                    <ToolField label={copy.sfSequence}>
                      <ToolInput
                        type="number"
                        min={0}
                        max={(1 << sfPreset.sequenceBits) - 1}
                        value={startSeq}
                        onChange={(e) =>
                          setStartSeq(
                            sanitizeIntField(e.target.value, (1 << sfPreset.sequenceBits) - 1),
                          )
                        }
                      />
                    </ToolField>
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>

          <div className="space-y-4 lg:col-span-7">
            <ToolPanel
              eyebrow={copy.outputEyebrow}
              title={copy.outputTitle}
              actions={
                <div className="flex items-center gap-2">
                  {generated[0] && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDecodeInput(generated[0])
                        setTab('decode')
                      }}
                    >
                      <Binary className="h-3.5 w-3.5" />
                      {copy.decodeSelectedBtn}
                    </ToolButton>
                  )}
                  <CopyButton value={joinedOutput} />
                </div>
              }
            >
              <CodeOutput value={joinedOutput} copyable={false} className="max-h-64 overflow-auto" />
            </ToolPanel>

            {firstGeneratedDecoded?.valid && (
              <ToolPanel eyebrow={firstGeneratedDecoded.raw} title={copy.resultsTitle}>
                <DecodedCard item={firstGeneratedDecoded} copy={copy} />
              </ToolPanel>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <ToolPanel
            eyebrow="AUTO-DETECT"
            title={copy.decodeInputTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolSelect
                  value={sfPresetId}
                  onChange={(e) => setSfPresetId(e.target.value as SnowflakePresetId)}
                  className="py-1 text-xs"
                >
                  {Object.values(SNOWFLAKE_PRESETS).map((p) => (
                    <option key={p.id} value={p.id}>
                      Snowflake: {p.label}
                    </option>
                  ))}
                </ToolSelect>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setDecodeInput(SAMPLE_DECODE_INPUT)}
                >
                  {copy.loadSamples}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setDecodeInput('')}
                >
                  {copy.clearBtn}
                </ToolButton>
              </div>
            }
          >
            <div className="space-y-2">
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.decodeInputHint}</p>
              <ToolTextarea
                rows={4}
                value={decodeInput}
                onChange={(e) => setDecodeInput(e.target.value)}
                placeholder={SAMPLE_DECODE_INPUT}
                className="pt-mono text-xs"
              />
            </div>
          </ToolPanel>

          {decodedItems.length === 0 ? (
            <ToolPanel>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.emptyDecode}</p>
            </ToolPanel>
          ) : (
            <div className="space-y-3">
              {decodedItems.map((item, idx) => (
                <ToolPanel
                  key={`${item.raw}-${idx}`}
                  eyebrow={`#${idx + 1} · ${item.format.toUpperCase()}`}
                  title={item.raw}
                  actions={
                    <div className="flex items-center gap-2">
                      <ToolBadge tone={item.valid ? 'success' : 'danger'}>
                        {item.valid ? item.format.toUpperCase() : 'INVALID'}
                      </ToolBadge>
                      <CopyButton value={item.raw} />
                    </div>
                  }
                >
                  <DecodedCard item={item} copy={copy} />
                </ToolPanel>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function DecodedCard({
  item,
  copy,
}: {
  item: DecodedId
  copy: (typeof COPY)['en']
}) {
  if (!item.valid) {
    return (
      <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
        {item.error}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={copy.statFormat} value={item.format.toUpperCase()} />
        <StatTile label={copy.statTimestamp} value={item.isoTime ?? '—'} />
        <StatTile label={copy.statEpochMs} value={item.timestampMs ?? '—'} />
        <StatTile
          label={copy.hexLabel}
          value={item.hex ? `0x${item.hex.slice(0, 14)}${item.hex.length > 14 ? '…' : ''}` : '—'}
          sub={item.hex ? `${item.hex.length * 4} bits` : undefined}
        />
      </div>

      {item.uuidEquivalent && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
          <div>
            <div className="pt-label">{copy.uuidCompat}</div>
            <div className="pt-mono mt-0.5 text-xs text-[var(--pt-ink)]">{item.uuidEquivalent}</div>
          </div>
          <CopyButton value={item.uuidEquivalent} />
        </div>
      )}

      {item.entropyHex && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
          <div>
            <div className="pt-label">{copy.statEntropy}</div>
            <div className="pt-mono mt-0.5 break-all text-xs text-[var(--pt-ink)]">
              {item.entropyHex}
            </div>
          </div>
          <CopyButton value={item.entropyHex} />
        </div>
      )}

      {item.snowflakeParts && (
        <div className="space-y-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pt-label">{copy.bitLayout}</span>
            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {item.snowflakeParts.preset}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {item.snowflakeParts.bitSegments.map((seg) => (
              <div
                key={seg.label}
                className={cn(
                  'rounded-lg border border-[var(--pt-border-subtle)] px-2 py-1.5',
                  seg.colorClass,
                )}
              >
                <div className="text-[0.75rem] font-semibold uppercase tracking-wide opacity-80">
                  {seg.label}
                </div>
                <div className="pt-mono mt-0.5 break-all text-xs font-bold">{seg.bits}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <StatTile label={copy.dcId} value={item.snowflakeParts.datacenterId} />
            <StatTile label={copy.wkId} value={item.snowflakeParts.workerId} />
            <StatTile label={copy.seqId} value={item.snowflakeParts.sequence} />
          </div>
        </div>
      )}
    </div>
  )
}
