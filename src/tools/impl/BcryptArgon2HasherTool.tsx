import { CheckCircle2, KeyRound, Lock, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type KdfAlgo = 'pbkdf2-sha256' | 'pbkdf2-sha512' | 'scrypt'

const SAMPLE_PASSWORD = 'Correct-Horse-Battery-Staple!42'
const MAX_SCRYPT_MEMORY_BYTES = 128 * 1024 * 1024 // 128 MiB (supports OWASP ln=17, r=8, p=1)
const MAX_SCRYPT_P = 16
const MAX_PBKDF2_ITERATIONS = 10_000_000

function parsePositiveInt(val: string | undefined): number | null {
  if (!val || !/^\d+$/.test(val)) return null
  const n = Number(val)
  if (!Number.isSafeInteger(n) || n < 1) return null
  return n
}

function bytesToBase64NoPad(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/=+$/, '')
}

function base64NoPadToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

async function derivePbkdf2(
  password: string,
  salt: Uint8Array,
  iterations: number,
  keyLenBytes: number,
  hash: 'SHA-256' | 'SHA-512',
): Promise<Uint8Array> {
  const enc = new TextEncoder()
  const keyMat = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations, hash },
    keyMat,
    keyLenBytes * 8,
  )
  return new Uint8Array(bits)
}

// Pure RFC 7914 Scrypt implementation using Salsa20/8 + Web Crypto PBKDF2-SHA256
function rotl32(v: number, n: number): number {
  return ((v << n) | (v >>> (32 - n))) >>> 0
}

function salsa20_8(B: Uint32Array, offset: number): void {
  const x = new Uint32Array(16)
  for (let i = 0; i < 16; i++) x[i] = B[offset + i]

  for (let i = 8; i > 0; i -= 2) {
    x[4] ^= rotl32((x[0] + x[12]) >>> 0, 7)
    x[8] ^= rotl32((x[4] + x[0]) >>> 0, 9)
    x[12] ^= rotl32((x[8] + x[4]) >>> 0, 13)
    x[0] ^= rotl32((x[12] + x[8]) >>> 0, 18)

    x[9] ^= rotl32((x[5] + x[1]) >>> 0, 7)
    x[13] ^= rotl32((x[9] + x[5]) >>> 0, 9)
    x[1] ^= rotl32((x[13] + x[9]) >>> 0, 13)
    x[5] ^= rotl32((x[1] + x[13]) >>> 0, 18)

    x[14] ^= rotl32((x[10] + x[6]) >>> 0, 7)
    x[2] ^= rotl32((x[14] + x[10]) >>> 0, 9)
    x[6] ^= rotl32((x[2] + x[14]) >>> 0, 13)
    x[10] ^= rotl32((x[6] + x[2]) >>> 0, 18)

    x[3] ^= rotl32((x[15] + x[11]) >>> 0, 7)
    x[7] ^= rotl32((x[3] + x[15]) >>> 0, 9)
    x[11] ^= rotl32((x[7] + x[3]) >>> 0, 13)
    x[15] ^= rotl32((x[11] + x[7]) >>> 0, 18)

    x[1] ^= rotl32((x[0] + x[3]) >>> 0, 7)
    x[2] ^= rotl32((x[1] + x[0]) >>> 0, 9)
    x[3] ^= rotl32((x[2] + x[1]) >>> 0, 13)
    x[0] ^= rotl32((x[3] + x[2]) >>> 0, 18)

    x[6] ^= rotl32((x[5] + x[4]) >>> 0, 7)
    x[7] ^= rotl32((x[6] + x[5]) >>> 0, 9)
    x[4] ^= rotl32((x[7] + x[6]) >>> 0, 13)
    x[5] ^= rotl32((x[4] + x[7]) >>> 0, 18)

    x[11] ^= rotl32((x[10] + x[9]) >>> 0, 7)
    x[8] ^= rotl32((x[11] + x[10]) >>> 0, 9)
    x[9] ^= rotl32((x[8] + x[11]) >>> 0, 13)
    x[10] ^= rotl32((x[9] + x[8]) >>> 0, 18)

    x[12] ^= rotl32((x[15] + x[14]) >>> 0, 7)
    x[13] ^= rotl32((x[12] + x[15]) >>> 0, 9)
    x[14] ^= rotl32((x[13] + x[12]) >>> 0, 13)
    x[15] ^= rotl32((x[14] + x[13]) >>> 0, 18)
  }

  for (let i = 0; i < 16; i++) B[offset + i] = (B[offset + i] + x[i]) >>> 0
}

function scryptBlockMix(B: Uint32Array, Y: Uint32Array, r: number): void {
  const X = new Uint32Array(16)
  const lastBlock = (2 * r - 1) * 16
  for (let i = 0; i < 16; i++) X[i] = B[lastBlock + i]

  for (let i = 0; i < 2 * r; i++) {
    const off = i * 16
    for (let k = 0; k < 16; k++) X[k] ^= B[off + k]
    salsa20_8(X, 0)
    const dest = (i % 2 === 0 ? i / 2 : r + Math.floor(i / 2)) * 16
    for (let k = 0; k < 16; k++) Y[dest + k] = X[k]
  }
}

async function deriveScrypt(
  password: string,
  salt: Uint8Array,
  N: number,
  r: number,
  p: number,
  dkLen: number,
): Promise<Uint8Array> {
  const blockWords = 32 * r
  const B = await derivePbkdf2(password, salt, 1, p * 128 * r, 'SHA-256')
  const view = new DataView(B.buffer, B.byteOffset, B.byteLength)

  const X = new Uint32Array(blockWords)
  const Y = new Uint32Array(blockWords)
  const V = new Uint32Array(N * blockWords)

  for (let lane = 0; lane < p; lane++) {
    const laneByteOff = lane * 128 * r
    for (let i = 0; i < blockWords; i++) {
      X[i] = view.getUint32(laneByteOff + i * 4, true)
    }

    for (let i = 0; i < N; i++) {
      V.set(X, i * blockWords)
      scryptBlockMix(X, Y, r)
      X.set(Y)
    }

    const mask = N - 1
    const intOff = (2 * r - 1) * 16
    for (let i = 0; i < N; i++) {
      const j = X[intOff] & mask
      const vOff = j * blockWords
      for (let k = 0; k < blockWords; k++) X[k] ^= V[vOff + k]
      scryptBlockMix(X, Y, r)
      X.set(Y)
    }

    for (let i = 0; i < blockWords; i++) {
      view.setUint32(laneByteOff + i * 4, X[i], true)
    }
  }

  return derivePbkdf2(password, B, 1, dkLen, 'SHA-256')
}

interface ParsedPhc {
  scheme: string
  params: Record<string, string>
  saltB64?: string
  hashB64?: string
  verifiable: boolean
}

function parseHashString(raw: string): ParsedPhc | null {
  const s = raw.trim()
  if (!s.startsWith('$')) return null

  // Bcrypt $2a$12$...
  const bcryptMatch = s.match(/^\$(2[abxy])\$(\d{2})\$(.{22})(.{31})$/)
  if (bcryptMatch) {
    return {
      scheme: `bcrypt (${bcryptMatch[1]})`,
      params: { cost: bcryptMatch[2], rounds: String(2 ** Number(bcryptMatch[2])) },
      saltB64: bcryptMatch[3],
      hashB64: bcryptMatch[4],
      verifiable: false,
    }
  }

  const parts = s.split('$').filter(Boolean)
  if (parts.length < 3) return null
  const id = parts[0]

  if (id === 'pbkdf2-sha256' || id === 'pbkdf2-sha512') {
    const paramMap: Record<string, string> = {}
    parts[1].split(',').forEach((kv) => {
      const [k, v] = kv.split('=')
      if (k && v) paramMap[k] = v
    })
    return {
      scheme: id,
      params: paramMap,
      saltB64: parts[2],
      hashB64: parts[3],
      verifiable: Boolean(paramMap.i && parts[2] && parts[3]),
    }
  }

  if (id === 'scrypt') {
    const paramMap: Record<string, string> = {}
    parts[1].split(',').forEach((kv) => {
      const [k, v] = kv.split('=')
      if (k && v) paramMap[k] = v
    })
    return {
      scheme: 'scrypt',
      params: paramMap,
      saltB64: parts[2],
      hashB64: parts[3],
      verifiable: Boolean(paramMap.ln && paramMap.r && paramMap.p && parts[2] && parts[3]),
    }
  }

  if (id.startsWith('argon2')) {
    const paramMap: Record<string, string> = {}
    const paramPart = parts[1].startsWith('v=') ? parts[2] : parts[1]
    const offset = parts[1].startsWith('v=') ? 1 : 0
    paramPart?.split(',').forEach((kv) => {
      const [k, v] = kv.split('=')
      if (k && v) paramMap[k] = v
    })
    return {
      scheme: id,
      params: paramMap,
      saltB64: parts[2 + offset],
      hashB64: parts[3 + offset],
      verifiable: false,
    }
  }

  return null
}

const COPY: Record<
  LocaleId,
  {
    genTitle: string
    genEyebrow: string
    verifyTitle: string
    verifyEyebrow: string
    passwordLabel: string
    passwordPlaceholder: string
    algoLabel: string
    iterationsLabel: string
    scryptNLabel: string
    scryptRLabel: string
    scryptPLabel: string
    keyLenLabel: string
    saltLabel: string
    randomSaltBtn: string
    generateBtn: string
    computingBtn: string
    phcOutputLabel: string
    hexOutputLabel: string
    verifyPasswordLabel: string
    verifyHashLabel: string
    verifyHashPlaceholder: string
    verifyBtn: string
    verifyingBtn: string
    matchOk: string
    matchFail: string
    inspectOnlyNote: string
    unsupportedCostNote: string
    statAlgo: string
    statDuration: string
    statMemory: string
    statCompliance: string
    owaspStrong: string
    owaspModerate: string
    owaspFast: string
    useGeneratedBtn: string
    inspectorTitle: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    genTitle: 'Password KDF & Hash Generator',
    genEyebrow: 'WEB CRYPTO PBKDF2 & RFC 7914 SCRYPT',
    verifyTitle: 'Verify Password & PHC Hash Inspector',
    verifyEyebrow: 'CONSTANT-TIME VERIFICATION & PARAMETER DECODER',
    passwordLabel: 'Password / Secret Input',
    passwordPlaceholder: 'Enter a test password…',
    algoLabel: 'Derivation Algorithm',
    iterationsLabel: 'PBKDF2 Iterations',
    scryptNLabel: 'Scrypt Cost Factor (N = 2^ln)',
    scryptRLabel: 'Block Size (r)',
    scryptPLabel: 'Parallelism (p)',
    keyLenLabel: 'Derived Key Length (bytes)',
    saltLabel: 'Salt (Base64)',
    randomSaltBtn: 'New 16B Salt',
    generateBtn: 'Derive Password Hash',
    computingBtn: 'Computing KDF…',
    phcOutputLabel: 'Standard PHC Hash String',
    hexOutputLabel: 'Derived Key (Hex)',
    verifyPasswordLabel: 'Candidate Password',
    verifyHashLabel: 'PHC / Bcrypt / Argon2 Hash String',
    verifyHashPlaceholder: '$pbkdf2-sha256$i=310000$... or $scrypt$ln=14,r=8,p=1$...',
    verifyBtn: 'Verify Password',
    verifyingBtn: 'Verifying…',
    matchOk: 'MATCH — Password verified against stored hash (constant-time)',
    matchFail: 'MISMATCH — Password does not match this hash',
    inspectOnlyNote: 'Parameters decoded! Live verification is supported for PBKDF2-SHA256, PBKDF2-SHA512, and Scrypt PHC strings.',
    unsupportedCostNote: 'Parameters decoded (inspect-only) — cost or memory parameters exceed browser verification safety limits (up to 128 MB for Scrypt).',
    statAlgo: 'Algorithm',
    statDuration: 'Compute Time',
    statMemory: 'Est. Work Memory',
    statCompliance: 'OWASP Strength',
    owaspStrong: 'OWASP Strong',
    owaspModerate: 'Balanced',
    owaspFast: 'Fast / Dev',
    useGeneratedBtn: 'Copy into Verifier',
    inspectorTitle: 'Decoded Hash Parameters',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    genTitle: '密码哈希与密钥派生器 (PBKDF2 / Scrypt)',
    genEyebrow: '原生 Web Crypto PBKDF2 · 标准 RFC 7914 Scrypt',
    verifyTitle: '密码哈希校验与 PHC 参数解析',
    verifyEyebrow: '恒定时间比对 · 支持解析 Bcrypt / Argon2 / Scrypt / PBKDF2',
    passwordLabel: '待哈希密码 / 密钥明文',
    passwordPlaceholder: '输入测试密码…',
    algoLabel: '密钥派生算法',
    iterationsLabel: 'PBKDF2 迭代次数',
    scryptNLabel: 'Scrypt 内存成本因子 (N = 2^ln)',
    scryptRLabel: '块大小 (r)',
    scryptPLabel: '并行度 (p)',
    keyLenLabel: '派生密钥长度（字节）',
    saltLabel: '随机盐值 Salt (Base64)',
    randomSaltBtn: '生成 16B 随机盐',
    generateBtn: '计算密码哈希',
    computingBtn: '正在本地派生计算…',
    phcOutputLabel: '标准 PHC 格式哈希串',
    hexOutputLabel: '派生密钥（Hex）',
    verifyPasswordLabel: '待验证明文密码',
    verifyHashLabel: '已存储哈希串（支持 PHC / Bcrypt / Argon2 识别）',
    verifyHashPlaceholder: '$pbkdf2-sha256$i=310000$... 或 $scrypt$ln=14,r=8,p=1$...',
    verifyBtn: '立即校验匹配',
    verifyingBtn: '校验中…',
    matchOk: '校验通过 — 密码与该哈希完全匹配（恒定时间比对）',
    matchFail: '校验失败 — 明文密码与该哈希不匹配',
    inspectOnlyNote: '已识别并解析该哈希参数；在线校验当前支持 PBKDF2-SHA256、PBKDF2-SHA512 与 Scrypt 标准 PHC 串。',
    unsupportedCostNote: '已解析该哈希参数（仅查看）— 成本或内存参数超出浏览器离线校验安全上限（Scrypt 上限 128 MB），无法直接校验。',
    statAlgo: '当前算法',
    statDuration: '本地计算耗时',
    statMemory: '估算内存消耗',
    statCompliance: '安全强度评估',
    owaspStrong: 'OWASP 推荐强度',
    owaspModerate: '均衡级别',
    owaspFast: '开发/测试档',
    useGeneratedBtn: '填入右侧校验器',
    inspectorTitle: '解析出的哈希参数',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    genTitle: 'パスワード KDF / ハッシュ生成器',
    genEyebrow: 'WEB CRYPTO PBKDF2 & RFC 7914 SCRYPT',
    verifyTitle: 'パスワード検証＆PHC ハッシュ解析',
    verifyEyebrow: '定数時間比較・Bcrypt / Argon2 / Scrypt / PBKDF2 解析',
    passwordLabel: 'パスワード / シークレット',
    passwordPlaceholder: 'テスト用パスワードを入力…',
    algoLabel: 'アルゴリズム',
    iterationsLabel: 'PBKDF2 反復回数',
    scryptNLabel: 'Scrypt コスト係数 (N = 2^ln)',
    scryptRLabel: 'ブロックサイズ (r)',
    scryptPLabel: '並列度 (p)',
    keyLenLabel: '出力キー長（バイト）',
    saltLabel: 'ソルト (Base64)',
    randomSaltBtn: '16B 乱数ソルト',
    generateBtn: 'ハッシュを生成',
    computingBtn: '計算中…',
    phcOutputLabel: '標準 PHC ハッシュ文字列',
    hexOutputLabel: '導出キー (Hex)',
    verifyPasswordLabel: '検証するパスワード',
    verifyHashLabel: 'ハッシュ文字列（PHC / Bcrypt / Argon2）',
    verifyHashPlaceholder: '$pbkdf2-sha256$i=310000$... または $scrypt$ln=14,r=8,p=1$...',
    verifyBtn: '一致を検証',
    verifyingBtn: '検証中…',
    matchOk: '一致 — パスワードはハッシュと完全に一致しました（定数時間比較）',
    matchFail: '不一致 — パスワードがこのハッシュと一致しません',
    inspectOnlyNote: 'パラメータを解析しました。ライブ検証は PBKDF2-SHA256 / PBKDF2-SHA512 / Scrypt に対応しています。',
    unsupportedCostNote: 'パラメータを解析しました（参照のみ）— コストまたはメモリ設定がブラウザ検証の安全上限（Scrypt は 128 MB）を超えています。',
    statAlgo: 'アルゴリズム',
    statDuration: '計算時間',
    statMemory: '推定作業メモリ',
    statCompliance: 'OWASP 強度評価',
    owaspStrong: 'OWASP 推奨強度',
    owaspModerate: 'バランス',
    owaspFast: '開発・軽量',
    useGeneratedBtn: '検証欄へ転送',
    inspectorTitle: '解析されたハッシュパラメータ',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

export function BcryptArgon2HasherTool() {
  const copy = useLocalizedCopy(COPY)
  const [password, setPassword] = useState<string>('')
  const [algo, setAlgo] = useState<KdfAlgo>('pbkdf2-sha256')
  const [iterations, setIterations] = useState<number>(310000)
  const [scryptLn, setScryptLn] = useState<number>(14) // N = 16384
  const [scryptR, setScryptR] = useState<number>(8)
  const [scryptP, setScryptP] = useState<number>(1)
  const [keyLen, setKeyLen] = useState<number>(32)
  const [saltB64, setSaltB64] = useState<string>('cGFuZXRvb2wtc2FsdC0xNg')

  const [computing, setComputing] = useState<boolean>(false)
  const [phcOutput, setPhcOutput] = useState<string>('')
  const [hexOutput, setHexOutput] = useState<string>('')
  const [durationMs, setDurationMs] = useState<number | null>(null)

  const [verifyPwd, setVerifyPwd] = useState<string>('')
  const [verifyHash, setVerifyHash] = useState<string>('')
  const [verifying, setVerifying] = useState<boolean>(false)
  const [verifyResult, setVerifyResult] = useState<
    'match' | 'mismatch' | 'inspect-only' | 'unsupported-cost' | null
  >(null)

  const parsedVerify = useMemo(() => parseHashString(verifyHash), [verifyHash])

  const estMemoryMb = useMemo(() => {
    if (algo === 'scrypt') {
      return (128 * scryptR * 2 ** scryptLn) / (1024 * 1024)
    }
    return 0.05
  }, [algo, scryptLn, scryptR])

  const compliance = useMemo(() => {
    if (algo === 'scrypt') {
      if (scryptLn >= 15) return { label: copy.owaspStrong, tone: 'success' as const }
      if (scryptLn >= 14) return { label: copy.owaspModerate, tone: 'accent2' as const }
      return { label: copy.owaspFast, tone: 'neutral' as const }
    }
    if (algo === 'pbkdf2-sha512') {
      if (iterations >= 210000) return { label: copy.owaspStrong, tone: 'success' as const }
      if (iterations >= 100000) return { label: copy.owaspModerate, tone: 'accent2' as const }
      return { label: copy.owaspFast, tone: 'neutral' as const }
    }
    if (iterations >= 600000) return { label: copy.owaspStrong, tone: 'success' as const }
    if (iterations >= 200000) return { label: copy.owaspModerate, tone: 'accent2' as const }
    return { label: copy.owaspFast, tone: 'neutral' as const }
  }, [algo, iterations, scryptLn, copy.owaspStrong, copy.owaspModerate, copy.owaspFast])

  const handleRandomSalt = () => {
    const buf = new Uint8Array(16)
    crypto.getRandomValues(buf)
    setSaltB64(bytesToBase64NoPad(buf))
  }

  const handleGenerate = async () => {
    if (!password) return
    setComputing(true)
    const t0 = performance.now()
    try {
      let salt: Uint8Array
      try {
        salt = base64NoPadToBytes(saltB64.trim() || 'c2FsdA')
      } catch {
        salt = new TextEncoder().encode(saltB64)
      }

      let derived: Uint8Array
      let phc: string
      if (algo === 'scrypt') {
        const N = 2 ** scryptLn
        derived = await deriveScrypt(password, salt, N, scryptR, scryptP, keyLen)
        phc = `$scrypt$ln=${scryptLn},r=${scryptR},p=${scryptP}$${bytesToBase64NoPad(salt)}$${bytesToBase64NoPad(derived)}`
      } else {
        const hashName = algo === 'pbkdf2-sha512' ? 'SHA-512' : 'SHA-256'
        derived = await derivePbkdf2(password, salt, iterations, keyLen, hashName)
        phc = `$${algo}$i=${iterations}$${bytesToBase64NoPad(salt)}$${bytesToBase64NoPad(derived)}`
      }

      setPhcOutput(phc)
      setHexOutput(bytesToHex(derived))
      setDurationMs(performance.now() - t0)
    } finally {
      setComputing(false)
    }
  }

  const handleVerify = async () => {
    const parsed = parseHashString(verifyHash)
    if (!parsed) {
      setVerifyResult('mismatch')
      return
    }
    if (!parsed.verifiable || !parsed.saltB64 || !parsed.hashB64) {
      setVerifyResult('inspect-only')
      return
    }

    setVerifying(true)
    try {
      const salt = base64NoPadToBytes(parsed.saltB64)
      const expected = base64NoPadToBytes(parsed.hashB64)
      let actual: Uint8Array

      if (parsed.scheme === 'scrypt') {
        const ln = parsePositiveInt(parsed.params.ln)
        const r = parsePositiveInt(parsed.params.r)
        const p = parsePositiveInt(parsed.params.p)
        if (ln === null || r === null || p === null || expected.length < 1) {
          setVerifyResult('mismatch')
          return
        }
        const estMemBytes = ln > 30 ? Number.POSITIVE_INFINITY : 128 * r * 2 ** ln
        const totalLaneBytes = p * 128 * r
        if (
          estMemBytes > MAX_SCRYPT_MEMORY_BYTES ||
          totalLaneBytes > MAX_SCRYPT_MEMORY_BYTES ||
          p > MAX_SCRYPT_P
        ) {
          setVerifyResult('unsupported-cost')
          return
        }
        actual = await deriveScrypt(verifyPwd, salt, 2 ** ln, r, p, expected.length)
      } else {
        const iters = parsePositiveInt(parsed.params.i)
        if (iters === null || expected.length < 1) {
          setVerifyResult('mismatch')
          return
        }
        if (iters > MAX_PBKDF2_ITERATIONS) {
          setVerifyResult('unsupported-cost')
          return
        }
        const hashName = parsed.scheme === 'pbkdf2-sha512' ? 'SHA-512' : 'SHA-256'
        actual = await derivePbkdf2(verifyPwd, salt, iters, expected.length, hashName)
      }

      setVerifyResult(constantTimeEqual(actual, expected) ? 'match' : 'mismatch')
    } catch (err) {
      setVerifyResult(err instanceof RangeError ? 'unsupported-cost' : 'mismatch')
    } finally {
      setVerifying(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statAlgo} value={algo.toUpperCase()} />
        <StatTile
          label={copy.statDuration}
          value={durationMs !== null ? `${durationMs.toFixed(1)} ms` : '—'}
        />
        <StatTile
          label={copy.statMemory}
          value={algo === 'scrypt' ? `${estMemoryMb.toFixed(1)} MB` : '< 0.1 MB'}
        />
        <StatTile label={copy.statCompliance} value={compliance.label} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Generator */}
        <ToolPanel
          className="lg:col-span-6"
          eyebrow={copy.genEyebrow}
          title={copy.genTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setPassword(SAMPLE_PASSWORD)}
              >
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPassword('')
                  setPhcOutput('')
                  setHexOutput('')
                  setDurationMs(null)
                }}
              >
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3.5">
            <ToolField label={copy.passwordLabel}>
              <ToolInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={SAMPLE_PASSWORD}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.algoLabel}>
                <ToolSelect value={algo} onChange={(e) => setAlgo(e.target.value as KdfAlgo)}>
                  <option value="pbkdf2-sha256">PBKDF2-HMAC-SHA256</option>
                  <option value="pbkdf2-sha512">PBKDF2-HMAC-SHA512</option>
                  <option value="scrypt">Scrypt (RFC 7914)</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.keyLenLabel}>
                <ToolSelect value={keyLen} onChange={(e) => setKeyLen(Number(e.target.value))}>
                  <option value={16}>16 bytes (128-bit)</option>
                  <option value={32}>32 bytes (256-bit)</option>
                  <option value={64}>64 bytes (512-bit)</option>
                </ToolSelect>
              </ToolField>
            </div>

            {algo === 'scrypt' ? (
              <div className="grid grid-cols-3 gap-2.5">
                <ToolField label={copy.scryptNLabel} hint={`N=${2 ** scryptLn}`}>
                  <ToolSelect
                    value={scryptLn}
                    onChange={(e) => setScryptLn(Number(e.target.value))}
                  >
                    {[10, 12, 13, 14, 15].map((ln) => (
                      <option key={ln} value={ln}>
                        2^{ln} ({(2 ** ln).toLocaleString()})
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
                <ToolField label={copy.scryptRLabel}>
                  <ToolSelect value={scryptR} onChange={(e) => setScryptR(Number(e.target.value))}>
                    {[4, 8, 16].map((r) => (
                      <option key={r} value={r}>
                        r = {r}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
                <ToolField label={copy.scryptPLabel}>
                  <ToolSelect value={scryptP} onChange={(e) => setScryptP(Number(e.target.value))}>
                    {[1, 2, 4].map((p) => (
                      <option key={p} value={p}>
                        p = {p}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
              </div>
            ) : (
              <ToolField label={copy.iterationsLabel} hint={iterations.toLocaleString()}>
                <div className="flex flex-wrap items-center gap-2">
                  <ToolInput
                    type="number"
                    min={1000}
                    max={2000000}
                    step={10000}
                    value={iterations}
                    onChange={(e) =>
                      setIterations(Math.max(1000, Math.min(2000000, Number(e.target.value) || 100000)))
                    }
                    className="w-36 pt-mono text-xs"
                  />
                  {[100000, 210000, 310000, 600000].map((it) => (
                    <ToolButton
                      key={it}
                      size="sm"
                      variant={iterations === it ? 'primary' : 'ghost'}
                      onClick={() => setIterations(it)}
                    >
                      {it / 1000}k
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            )}

            <ToolField
              label={copy.saltLabel}
              actions={
                <ToolButton size="sm" variant="ghost" onClick={handleRandomSalt}>
                  <RefreshCw className="h-3 w-3" />
                  {copy.randomSaltBtn}
                </ToolButton>
              }
            >
              <ToolInput
                value={saltB64}
                onChange={(e) => setSaltB64(e.target.value)}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <div className="flex flex-wrap gap-2 pt-1">
              <ToolButton
                variant="primary"
                className="flex-1"
                disabled={computing || !password}
                onClick={() => void handleGenerate()}
              >
                <Lock className="h-4 w-4" />
                {computing ? copy.computingBtn : copy.generateBtn}
              </ToolButton>
              {phcOutput && (
                <ToolButton
                  variant="secondary"
                  onClick={() => {
                    setVerifyPwd(password)
                    setVerifyHash(phcOutput)
                    setVerifyResult(null)
                  }}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {copy.useGeneratedBtn}
                </ToolButton>
              )}
            </div>

            <ToolField label={copy.phcOutputLabel}>
              <CodeOutput value={phcOutput} />
            </ToolField>

            <ToolField label={copy.hexOutputLabel}>
              <CodeOutput value={hexOutput} />
            </ToolField>
          </div>
        </ToolPanel>

        {/* Verifier & Inspector */}
        <ToolPanel
          className="lg:col-span-6"
          eyebrow={copy.verifyEyebrow}
          title={copy.verifyTitle}
        >
          <div className="space-y-3.5">
            <ToolField label={copy.verifyPasswordLabel}>
              <ToolInput
                value={verifyPwd}
                onChange={(e) => {
                  setVerifyPwd(e.target.value)
                  setVerifyResult(null)
                }}
                placeholder={SAMPLE_PASSWORD}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={copy.verifyHashLabel}>
              <ToolInput
                value={verifyHash}
                onChange={(e) => {
                  setVerifyHash(e.target.value)
                  setVerifyResult(null)
                }}
                placeholder={copy.verifyHashPlaceholder}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <ToolButton
              variant="primary"
              className="w-full"
              disabled={verifying || !verifyHash.trim()}
              onClick={() => void handleVerify()}
            >
              <KeyRound className="h-4 w-4" />
              {verifying ? copy.verifyingBtn : copy.verifyBtn}
            </ToolButton>

            {verifyResult === 'match' && (
              <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/50 bg-[var(--pt-success)]/15 px-3 py-2.5 text-xs font-semibold text-[var(--pt-ink)]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                <span>{copy.matchOk}</span>
              </div>
            )}

            {verifyResult === 'mismatch' && (
              <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/15 px-3 py-2.5 text-xs font-semibold text-[var(--pt-danger)]">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{copy.matchFail}</span>
              </div>
            )}

            {verifyResult === 'inspect-only' && (
              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs text-[var(--pt-ink-soft)]">
                {copy.inspectOnlyNote}
              </div>
            )}

            {verifyResult === 'unsupported-cost' && (
              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs text-[var(--pt-ink-soft)]">
                {copy.unsupportedCostNote}
              </div>
            )}

            {parsedVerify && (
              <div className="space-y-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label">{copy.inspectorTitle}</span>
                  <ToolBadge tone={parsedVerify.verifiable ? 'accent' : 'accent2'}>
                    {parsedVerify.scheme}
                  </ToolBadge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(parsedVerify.params).map(([k, v]) => (
                    <ToolBadge key={k} tone="neutral">
                      {k}={v}
                    </ToolBadge>
                  ))}
                </div>
                {parsedVerify.saltB64 && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <span className="truncate pt-mono text-[var(--pt-ink-muted)]">
                      salt: {parsedVerify.saltB64}
                    </span>
                    <CopyButton value={parsedVerify.saltB64} label="Salt" />
                  </div>
                )}
              </div>
            )}
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
