import {
  CheckCircle2,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type HkdfHash = 'SHA-256' | 'SHA-384' | 'SHA-512'
type InputEncoding = 'hex' | 'utf8'

interface SubkeySpec {
  id: string
  name: string
  info: string
  bytes: number
}

interface HkdfResult {
  hashLen: number
  effectiveSaltHex: string
  prkHex: string
  blocks: Array<{ index: number; hex: string }>
  okmBytes: Uint8Array
  okmHex: string
  okmBase64: string
  okmBase64Url: string
  webCryptoMatches: boolean
}

const HASH_LENGTHS: Record<HkdfHash, number> = {
  'SHA-256': 32,
  'SHA-384': 48,
  'SHA-512': 64,
}

// Official RFC 5869 Appendix A Test Cases (SHA-256)
const RFC5869_VECTORS = {
  case1: {
    label: 'RFC 5869 Case 1 (Basic)',
    hash: 'SHA-256' as HkdfHash,
    ikm: '0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b',
    salt: '000102030405060708090a0b0c',
    info: 'f0f1f2f3f4f5f6f7f8f9',
    length: 42,
    expectedPrk: '077709362c2e32df0ddc3f0dc47bba6390b6c73bb50f9c3122ec844ad7c2b3e5',
    expectedOkm:
      '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
  },
  case2: {
    label: 'RFC 5869 Case 2 (Longer Inputs)',
    hash: 'SHA-256' as HkdfHash,
    ikm: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f303132333435363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f',
    salt: '606162636465666768696a6b6c6d6e6f707172737475767778797a7b7c7d7e7f808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9fa0a1a2a3a4a5a6a7a8a9aaabacadaeaf',
    info: 'b0b1b2b3b4b5b6b7b8b9babbbcbdbebfc0c1c2c3c4c5c6c7c8c9cacbcccdcecfd0d1d2d3d4d5d6d7d8d9dadbdcdddedfe0e1e2e3e4e5e6e7e8e9eaebecedeeeff0f1f2f3f4f5f6f7f8f9fafbfcfdfeff',
    length: 82,
    expectedPrk: '06a6b88c5853361a06104c9ceb35b45cef760014904671014a193f40c15fc244',
    expectedOkm:
      'b11e398dc80327a1c8e7f78c596a49344f012eda2d4efad8a050cc4c19afa97c59045a99cac7827271cb41c65e590e09da3275600c2f09b8367793a9aca3db71cc30c58179ec3e87c14c01d5c1f3434f1d87',
  },
  case3: {
    label: 'RFC 5869 Case 3 (Empty Salt & Info)',
    hash: 'SHA-256' as HkdfHash,
    ikm: '0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b',
    salt: '',
    info: '',
    length: 42,
    expectedPrk: '19ef24a32c717b167f33a91d6f648bdf96596776afdb6377ac434c1c293ccb04',
    expectedOkm:
      '8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8',
  },
} as const

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i])
  }
  return btoa(bin)
}

function parseInputBytes(value: string, encoding: InputEncoding): { bytes: Uint8Array; error?: string } {
  if (encoding === 'utf8') {
    return { bytes: new TextEncoder().encode(value) }
  }
  const clean = value.replace(/[\s,:_-]|0x/gi, '')
  if (clean.length === 0) return { bytes: new Uint8Array(0) }
  if (!/^[0-9a-f]+$/i.test(clean) || clean.length % 2 !== 0) {
    return { bytes: new Uint8Array(0), error: 'Invalid even-length hex string' }
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return { bytes: out }
}

function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(u8.byteLength)
  copy.set(u8)
  return copy.buffer
}

async function hmacSign(hash: HkdfHash, keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const rawKey = keyBytes.length > 0 ? keyBytes : new Uint8Array(HASH_LENGTHS[hash])
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(rawKey),
    { name: 'HMAC', hash },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, toArrayBuffer(data))
  return new Uint8Array(sig)
}

async function runHkdf(
  hash: HkdfHash,
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<HkdfResult> {
  const hashLen = HASH_LENGTHS[hash]
  const effectiveSalt = salt.length > 0 ? salt : new Uint8Array(hashLen)
  const prk = await hmacSign(hash, effectiveSalt, ikm)

  const n = Math.ceil(length / hashLen)
  const blocks: Array<{ index: number; hex: string }> = []
  const okm = new Uint8Array(length)
  let prev: Uint8Array = new Uint8Array(0)
  let offset = 0

  for (let i = 1; i <= n; i++) {
    const input = new Uint8Array(prev.length + info.length + 1)
    input.set(prev, 0)
    input.set(info, prev.length)
    input[input.length - 1] = i
    const t = await hmacSign(hash, prk, input)
    blocks.push({ index: i, hex: bytesToHex(t) })
    const take = Math.min(t.length, length - offset)
    okm.set(t.subarray(0, take), offset)
    offset += take
    prev = t
  }

  // Cross-verify against native Web Crypto HKDF deriveBits
  let webCryptoMatches = false
  try {
    const baseKey = await crypto.subtle.importKey('raw', toArrayBuffer(ikm), 'HKDF', false, [
      'deriveBits',
    ])
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'HKDF',
        hash,
        salt: toArrayBuffer(salt),
        info: toArrayBuffer(info),
      },
      baseKey,
      length * 8,
    )
    webCryptoMatches = bytesToHex(new Uint8Array(derived)) === bytesToHex(okm)
  } catch {
    webCryptoMatches = false
  }

  const okmBase64 = bytesToBase64(okm)
  const okmBase64Url = okmBase64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

  return {
    hashLen,
    effectiveSaltHex: bytesToHex(effectiveSalt),
    prkHex: bytesToHex(prk),
    blocks,
    okmBytes: okm,
    okmHex: bytesToHex(okm),
    okmBase64,
    okmBase64Url,
    webCryptoMatches,
  }
}

const COPY: Record<
  LocaleId,
  {
    eyebrowInputs: string
    titleInputs: string
    eyebrowProtocol: string
    titleProtocol: string
    eyebrowSubkeys: string
    titleSubkeys: string
    hashLabel: string
    lengthLabel: string
    ikmLabel: string
    saltLabel: string
    infoLabel: string
    encHex: string
    encUtf8: string
    randomIkm: string
    randomSalt: string
    statPrkLen: string
    statOkmLen: string
    statBlocks: string
    statVerify: string
    verifiedWebCrypto: string
    rfcMatchPass: string
    rfcMatchFail: string
    step1Title: string
    step2Title: string
    step3Title: string
    hexLabel: string
    base64Label: string
    base64UrlLabel: string
    codeSnippetLabel: string
    addSubkey: string
    subkeyHint: string
    colKeyName: string
    colContextInfo: string
    colBytes: string
    colDerivedHex: string
    copySubkeysJson: string
    invalidInput: string
    clearBtn: string
  }
> = {
  en: {
    eyebrowInputs: 'RFC 5869 HKDF Parameters',
    titleInputs: 'IKM, Salt, Context Info & Official Test Vectors',
    eyebrowProtocol: 'Two-Stage Extract & Expand Inspector',
    titleProtocol: 'PRK, T(1)..T(N) Blocks & Output Keying Material (OKM)',
    eyebrowSubkeys: 'Domain Separation Multi-Key Splitter',
    titleSubkeys: 'Derive Independent Subkeys from One Master Secret',
    hashLabel: 'HMAC Hash Function',
    lengthLabel: 'Output Length L (bytes)',
    ikmLabel: 'Input Keying Material (IKM)',
    saltLabel: 'Salt (optional; empty = HashLen zero bytes)',
    infoLabel: 'Application Context Info (domain separator)',
    encHex: 'Hex',
    encUtf8: 'UTF-8',
    randomIkm: 'CSPRNG 32B IKM',
    randomSalt: 'CSPRNG 16B Salt',
    statPrkLen: 'PRK Size',
    statOkmLen: 'OKM Output',
    statBlocks: 'Expand Rounds N',
    statVerify: 'Web Crypto Cross-Check',
    verifiedWebCrypto: 'EXACT MATCH',
    rfcMatchPass: 'RFC 5869 VECTOR PASS',
    rfcMatchFail: 'CUSTOM INPUT',
    step1Title: 'Stage 1 · HKDF-Extract: PRK = HMAC-Hash(salt, IKM)',
    step2Title: 'Stage 2 · HKDF-Expand: T(i) = HMAC-Hash(PRK, T(i-1) || info || 0x0i)',
    step3Title: 'Final OKM Formats & Code Literals',
    hexLabel: 'OKM (Hex)',
    base64Label: 'OKM (Base64)',
    base64UrlLabel: 'OKM (Base64URL)',
    codeSnippetLabel: 'JS Uint8Array / Rust &[u8]',
    addSubkey: 'Add Subkey',
    subkeyHint: 'Each subkey uses the same IKM + Salt above with its own unique `info` label.',
    colKeyName: 'Key Name',
    colContextInfo: 'Info Context (UTF-8)',
    colBytes: 'Bytes',
    colDerivedHex: 'Derived Key (Hex)',
    copySubkeysJson: 'Copy Subkeys JSON',
    invalidInput: 'Check hex inputs — must contain an even number of hexadecimal characters.',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    eyebrowInputs: 'RFC 5869 HKDF 输入参数',
    titleInputs: '配置 IKM、Salt、上下文 Info 与官方测试向量',
    eyebrowProtocol: '两阶段 Extract / Expand 透明拆解',
    titleProtocol: '中间密钥 PRK、逐块 T(1)..T(N) 与最终派生密钥 OKM',
    eyebrowSubkeys: '多子密钥域隔离派生台',
    titleSubkeys: '从单个主密钥按不同 Info 标签安全派生多组独立子密钥',
    hashLabel: 'HMAC 哈希算法',
    lengthLabel: '输出长度 L（字节）',
    ikmLabel: '输入密钥材料 (IKM)',
    saltLabel: '盐值 Salt（可选；留空按规范补 HashLen 个 0x00）',
    infoLabel: '应用上下文 Info（域隔离标识）',
    encHex: 'Hex',
    encUtf8: 'UTF-8',
    randomIkm: '随机 32B IKM',
    randomSalt: '随机 16B Salt',
    statPrkLen: 'PRK 长度',
    statOkmLen: 'OKM 输出长度',
    statBlocks: 'Expand 轮数 N',
    statVerify: 'Web Crypto 交叉验证',
    verifiedWebCrypto: '逐位一致',
    rfcMatchPass: 'RFC 5869 向量通过',
    rfcMatchFail: '自定义输入',
    step1Title: '阶段 1 · HKDF-Extract：PRK = HMAC-Hash(salt, IKM)',
    step2Title: '阶段 2 · HKDF-Expand：T(i) = HMAC-Hash(PRK, T(i-1) || info || 0x0i)',
    step3Title: '最终 OKM 多格式编码与代码片段',
    hexLabel: 'OKM（十六进制 Hex）',
    base64Label: 'OKM（Base64）',
    base64UrlLabel: 'OKM（Base64URL）',
    codeSnippetLabel: 'JS Uint8Array / Rust &[u8]',
    addSubkey: '新增子密钥',
    subkeyHint: '所有子密钥共享上方 IKM 与 Salt，通过各自独立的 info 上下文实现密码学隔离。',
    colKeyName: '密钥名称',
    colContextInfo: '上下文 Info (UTF-8)',
    colBytes: '字节',
    colDerivedHex: '派生密钥 (Hex)',
    copySubkeysJson: '复制子密钥 JSON',
    invalidInput: '请检查十六进制输入：需为偶数位合法 0-9 / a-f 字符。',
    clearBtn: '清空',
  },
  ja: {
    eyebrowInputs: 'RFC 5869 HKDF パラメータ',
    titleInputs: 'IKM・Salt・コンテキスト Info と公式テストベクタ',
    eyebrowProtocol: 'Extract / Expand 2 段階解析',
    titleProtocol: 'PRK・T(1)..T(N) ブロック・出力鍵マテリアル (OKM)',
    eyebrowSubkeys: 'ドメイン分離サブ鍵スプリッター',
    titleSubkeys: '単一マスター秘密鍵から用途別の独立サブ鍵を一括導出',
    hashLabel: 'HMAC ハッシュ関数',
    lengthLabel: '出力長 L（バイト）',
    ikmLabel: '入力鍵マテリアル (IKM)',
    saltLabel: 'ソルト Salt（任意・空時は HashLen バイトの 0x00）',
    infoLabel: 'アプリ文脈 Info（ドメイン分離ラベル）',
    encHex: 'Hex',
    encUtf8: 'UTF-8',
    randomIkm: '乱数 32B IKM',
    randomSalt: '乱数 16B Salt',
    statPrkLen: 'PRK サイズ',
    statOkmLen: 'OKM 出力長',
    statBlocks: 'Expand 回数 N',
    statVerify: 'Web Crypto 照合',
    verifiedWebCrypto: '完全一致',
    rfcMatchPass: 'RFC 5869 ベクタ適合',
    rfcMatchFail: 'カスタム入力',
    step1Title: '段階 1 · HKDF-Extract: PRK = HMAC-Hash(salt, IKM)',
    step2Title: '段階 2 · HKDF-Expand: T(i) = HMAC-Hash(PRK, T(i-1) || info || 0x0i)',
    step3Title: '最終 OKM 出力形式＆コード断片',
    hexLabel: 'OKM (Hex)',
    base64Label: 'OKM (Base64)',
    base64UrlLabel: 'OKM (Base64URL)',
    codeSnippetLabel: 'JS Uint8Array / Rust &[u8]',
    addSubkey: 'サブ鍵を追加',
    subkeyHint: '上部の IKM と Salt を共有し、固有の info ラベルで暗号学的に独立した鍵を導出します。',
    colKeyName: '鍵名',
    colContextInfo: 'Info コンテキスト (UTF-8)',
    colBytes: 'バイト',
    colDerivedHex: '導出鍵 (Hex)',
    copySubkeysJson: 'サブ鍵 JSON をコピー',
    invalidInput: 'Hex 入力を確認してください（偶数桁の 16 進文字が必要です）。',
    clearBtn: 'クリア',
  },
}

export function HkdfKeyDerivationLabTool() {
  const c = useLocalizedCopy(COPY)

  const [hash, setHash] = useState<HkdfHash>('SHA-256')
  const [ikmVal, setIkmVal] = useState<string>('')
  const [ikmEnc, setIkmEnc] = useState<InputEncoding>('hex')
  const [saltVal, setSaltVal] = useState<string>('')
  const [saltEnc, setSaltEnc] = useState<InputEncoding>('hex')
  const [infoVal, setInfoVal] = useState<string>('')
  const [infoEnc, setInfoEnc] = useState<InputEncoding>('hex')
  const [length, setLength] = useState<number>(RFC5869_VECTORS.case1.length)
  const [activeVector, setActiveVector] = useState<keyof typeof RFC5869_VECTORS | null>(null)

  const [result, setResult] = useState<HkdfResult | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)

  const [subkeys, setSubkeys] = useState<SubkeySpec[]>([
    { id: 'sk-1', name: 'aes_256_gcm_key', info: 'app/v1/encryption', bytes: 32 },
    { id: 'sk-2', name: 'hmac_auth_key', info: 'app/v1/authentication', bytes: 32 },
    { id: 'sk-3', name: 'nonce_iv_base', info: 'app/v1/iv', bytes: 12 },
  ])
  const [derivedSubkeys, setDerivedSubkeys] = useState<Record<string, string>>({})

  const maxLen = HASH_LENGTHS[hash] * 255

  const loadVector = (key: keyof typeof RFC5869_VECTORS) => {
    const v = RFC5869_VECTORS[key]
    setHash(v.hash)
    setIkmEnc('hex')
    setSaltEnc('hex')
    setInfoEnc('hex')
    setIkmVal(v.ikm)
    setSaltVal(v.salt)
    setInfoVal(v.info)
    setLength(v.length)
    setActiveVector(key)
  }

  const randomizeBytes = (setter: (v: string) => void, encSetter: (e: InputEncoding) => void, size: number) => {
    const buf = new Uint8Array(size)
    crypto.getRandomValues(buf)
    encSetter('hex')
    setter(bytesToHex(buf))
    setActiveVector(null)
  }

  useEffect(() => {
    let cancelled = false
    if (!ikmVal.trim()) {
      setParseError(null)
      setResult(null)
      setDerivedSubkeys({})
      return
    }
    const pIkm = parseInputBytes(ikmVal, ikmEnc)
    const pSalt = parseInputBytes(saltVal, saltEnc)
    const pInfo = parseInputBytes(infoVal, infoEnc)

    if (pIkm.error || pSalt.error || pInfo.error) {
      setParseError(c.invalidInput)
      setResult(null)
      setDerivedSubkeys({})
      return
    }
    setParseError(null)

    const safeLen = Math.max(1, Math.min(maxLen, Math.floor(length) || 32))
    void runHkdf(hash, pIkm.bytes, pSalt.bytes, pInfo.bytes, safeLen).then((res) => {
      if (!cancelled) setResult(res)
    })

    // Also derive domain-separated subkeys
    void Promise.all(
      subkeys.map(async (sk) => {
        const infoBytes = new TextEncoder().encode(sk.info)
        const skRes = await runHkdf(
          hash,
          pIkm.bytes,
          pSalt.bytes,
          infoBytes,
          Math.max(1, Math.min(256, sk.bytes)),
        )
        return [sk.id, skRes.okmHex] as const
      }),
    ).then((pairs) => {
      if (!cancelled) {
        setDerivedSubkeys(Object.fromEntries(pairs))
      }
    })

    return () => {
      cancelled = true
    }
  }, [hash, ikmVal, ikmEnc, saltVal, saltEnc, infoVal, infoEnc, length, maxLen, subkeys, c.invalidInput])

  const rfcVectorPassed = useMemo(() => {
    if (!activeVector || !result) return false
    const v = RFC5869_VECTORS[activeVector]
    return result.prkHex === v.expectedPrk && result.okmHex === v.expectedOkm
  }, [activeVector, result])

  const codeSnippets = useMemo(() => {
    if (!result) return ''
    const hexList = Array.from(result.okmBytes, (b) => `0x${b.toString(16).padStart(2, '0')}`).join(', ')
    return `// JavaScript / TypeScript\nconst okm = new Uint8Array([${hexList}]);\n\n// Rust\nconst OKM: [u8; ${result.okmBytes.length}] = [${hexList}];`
  }, [result])

  const subkeysJson = useMemo(() => {
    const obj: Record<string, { info: string; bytes: number; hex: string }> = {}
    for (const sk of subkeys) {
      obj[sk.name] = { info: sk.info, bytes: sk.bytes, hex: derivedSubkeys[sk.id] ?? '' }
    }
    return JSON.stringify({ hash, subkeys: obj }, null, 2)
  }, [hash, subkeys, derivedSubkeys])

  return (
    <div className="space-y-4">
      {/* Inputs Panel */}
      <ToolPanel
        eyebrow={c.eyebrowInputs}
        title={c.titleInputs}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(RFC5869_VECTORS) as Array<keyof typeof RFC5869_VECTORS>).map((k) => (
              <ToolButton
                key={k}
                size="sm"
                variant={activeVector === k ? 'primary' : 'ghost'}
                onClick={() => loadVector(k)}
              >
                {RFC5869_VECTORS[k].label}
              </ToolButton>
            ))}
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setIkmVal('')
                setSaltVal('')
                setInfoVal('')
                setActiveVector(null)
              }}
            >
              {c.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={c.hashLabel}>
              <ToolSelect
                value={hash}
                onChange={(e) => {
                  setHash(e.target.value as HkdfHash)
                  setActiveVector(null)
                }}
              >
                <option value="SHA-256">HMAC-SHA-256 (32 B)</option>
                <option value="SHA-384">HMAC-SHA-384 (48 B)</option>
                <option value="SHA-512">HMAC-SHA-512 (64 B)</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={c.lengthLabel} hint={`1–${maxLen}`}>
              <ToolInput
                type="number"
                min={1}
                max={maxLen}
                value={length}
                onChange={(e) => {
                  setLength(Math.max(1, Number(e.target.value) || 32))
                  setActiveVector(null)
                }}
                className="pt-mono text-xs"
              />
            </ToolField>

            <div className="flex items-end gap-2 sm:col-span-2">
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() => randomizeBytes(setIkmVal, setIkmEnc, 32)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {c.randomIkm}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() => randomizeBytes(setSaltVal, setSaltEnc, 16)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {c.randomSalt}
              </ToolButton>
            </div>
          </div>

          {/* IKM */}
          <ToolField
            label={c.ikmLabel}
            actions={
              <div className="flex gap-1">
                {(['hex', 'utf8'] as const).map((enc) => (
                  <ToolButton
                    key={enc}
                    size="sm"
                    variant={ikmEnc === enc ? 'primary' : 'ghost'}
                    onClick={() => {
                      setIkmEnc(enc)
                      setActiveVector(null)
                    }}
                  >
                    {enc === 'hex' ? c.encHex : c.encUtf8}
                  </ToolButton>
                ))}
              </div>
            }
          >
            <ToolInput
              value={ikmVal}
              onChange={(e) => {
                setIkmVal(e.target.value)
                setActiveVector(null)
              }}
              placeholder={RFC5869_VECTORS.case1.ikm}
              className="pt-mono text-xs"
            />
          </ToolField>

          {/* Salt */}
          <ToolField
            label={c.saltLabel}
            actions={
              <div className="flex gap-1">
                {(['hex', 'utf8'] as const).map((enc) => (
                  <ToolButton
                    key={enc}
                    size="sm"
                    variant={saltEnc === enc ? 'primary' : 'ghost'}
                    onClick={() => {
                      setSaltEnc(enc)
                      setActiveVector(null)
                    }}
                  >
                    {enc === 'hex' ? c.encHex : c.encUtf8}
                  </ToolButton>
                ))}
              </div>
            }
          >
            <ToolInput
              value={saltVal}
              onChange={(e) => {
                setSaltVal(e.target.value)
                setActiveVector(null)
              }}
              placeholder={RFC5869_VECTORS.case1.salt}
              className="pt-mono text-xs"
            />
          </ToolField>

          {/* Info */}
          <ToolField
            label={c.infoLabel}
            actions={
              <div className="flex gap-1">
                {(['hex', 'utf8'] as const).map((enc) => (
                  <ToolButton
                    key={enc}
                    size="sm"
                    variant={infoEnc === enc ? 'primary' : 'ghost'}
                    onClick={() => {
                      setInfoEnc(enc)
                      setActiveVector(null)
                    }}
                  >
                    {enc === 'hex' ? c.encHex : c.encUtf8}
                  </ToolButton>
                ))}
              </div>
            }
          >
            <ToolInput
              value={infoVal}
              onChange={(e) => {
                setInfoVal(e.target.value)
                setActiveVector(null)
              }}
              placeholder={RFC5869_VECTORS.case1.info}
              className="pt-mono text-xs"
            />
          </ToolField>

          {parseError && (
            <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {parseError}
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Stats */}
      {result && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={c.statPrkLen} value={`${result.hashLen} B`} sub={`${result.hashLen * 8} bits`} />
          <StatTile label={c.statOkmLen} value={`${result.okmBytes.length} B`} sub={`${result.okmBytes.length * 8} bits`} />
          <StatTile label={c.statBlocks} value={`N = ${result.blocks.length}`} sub={hash} />
          <StatTile
            label={c.statVerify}
            value={result.webCryptoMatches ? c.verifiedWebCrypto : '—'}
            sub={rfcVectorPassed ? c.rfcMatchPass : c.rfcMatchFail}
          />
        </div>
      )}

      {/* Extract & Expand Breakdown */}
      {result && (
        <ToolPanel
          eyebrow={c.eyebrowProtocol}
          title={c.titleProtocol}
          actions={
            <div className="flex flex-wrap gap-1.5">
              {result.webCryptoMatches && (
                <ToolBadge tone="success">
                  <ShieldCheck className="h-3 w-3" />
                  WebCrypto HKDF ✓
                </ToolBadge>
              )}
              {rfcVectorPassed && (
                <ToolBadge tone="accent">
                  <CheckCircle2 className="h-3 w-3" />
                  {c.rfcMatchPass}
                </ToolBadge>
              )}
            </div>
          }
        >
          <div className="space-y-4">
            {/* Step 1: PRK */}
            <ToolField label={c.step1Title}>
              <CodeOutput value={result.prkHex} />
            </ToolField>

            {/* Step 2: Expand Blocks */}
            <div className="space-y-2">
              <div className="pt-label">{c.step2Title}</div>
              <div className="space-y-1.5">
                {result.blocks.map((blk) => (
                  <div
                    key={blk.index}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ToolBadge tone="accent2">
                        T({blk.index}) · 0x{blk.index.toString(16).padStart(2, '0')}
                      </ToolBadge>
                      <code className="pt-mono text-xs break-all text-[var(--pt-ink)]">
                        {blk.hex}
                      </code>
                    </div>
                    <CopyButton value={blk.hex} />
                  </div>
                ))}
              </div>
            </div>

            {/* Step 3: Final OKM */}
            <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
              <div className="pt-label flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                {c.step3Title}
              </div>
              <ToolField label={c.hexLabel}>
                <CodeOutput value={result.okmHex} />
              </ToolField>
              <div className="grid gap-3 md:grid-cols-2">
                <ToolField label={c.base64Label}>
                  <CodeOutput value={result.okmBase64} />
                </ToolField>
                <ToolField label={c.base64UrlLabel}>
                  <CodeOutput value={result.okmBase64Url} />
                </ToolField>
              </div>
              <ToolField label={c.codeSnippetLabel}>
                <CodeOutput value={codeSnippets} className="break-normal" />
              </ToolField>
            </div>
          </div>
        </ToolPanel>
      )}

      {/* Multi-Subkey Domain Separation Splitter */}
      <ToolPanel
        eyebrow={c.eyebrowSubkeys}
        title={c.titleSubkeys}
        actions={
          <div className="flex items-center gap-1.5">
            <CopyButton value={subkeysJson} label={c.copySubkeysJson} />
            <ToolButton
              size="sm"
              variant="primary"
              onClick={() =>
                setSubkeys((prev) => [
                  ...prev,
                  {
                    id: `sk-${Date.now()}`,
                    name: `subkey_${prev.length + 1}`,
                    info: `app/v1/key-${prev.length + 1}`,
                    bytes: 32,
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              {c.addSubkey}
            </ToolButton>
          </div>
        }
      >
        <p className="mb-3 flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
          <Layers className="h-3.5 w-3.5 shrink-0" />
          {c.subkeyHint}
        </p>

        <div className="space-y-2">
          {subkeys.map((sk) => {
            const hex = derivedSubkeys[sk.id] ?? ''
            return (
              <div
                key={sk.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-3">
                  <ToolInput
                    value={sk.name}
                    aria-label={c.colKeyName}
                    onChange={(e) =>
                      setSubkeys((prev) =>
                        prev.map((x) => (x.id === sk.id ? { ...x, name: e.target.value } : x)),
                      )
                    }
                    className="w-full py-1.5 pt-mono text-xs font-semibold"
                  />
                </div>
                <div className="lg:col-span-3">
                  <ToolInput
                    value={sk.info}
                    aria-label={c.colContextInfo}
                    onChange={(e) =>
                      setSubkeys((prev) =>
                        prev.map((x) => (x.id === sk.id ? { ...x, info: e.target.value } : x)),
                      )
                    }
                    className="w-full py-1.5 pt-mono text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 lg:col-span-1">
                  <ToolInput
                    type="number"
                    min={1}
                    max={256}
                    value={sk.bytes}
                    aria-label={c.colBytes}
                    onChange={(e) =>
                      setSubkeys((prev) =>
                        prev.map((x) =>
                          x.id === sk.id
                            ? { ...x, bytes: Math.max(1, Math.min(256, Number(e.target.value) || 16)) }
                            : x,
                        ),
                      )
                    }
                    className="w-full py-1.5 text-center pt-mono text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 lg:col-span-5">
                  <code className="truncate pt-mono text-xs text-[var(--pt-ink)]" title={hex}>
                    {hex || '—'}
                  </code>
                  <div className="flex shrink-0 items-center gap-1">
                    <CopyButton value={hex} />
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      disabled={subkeys.length <= 1}
                      onClick={() => setSubkeys((prev) => prev.filter((x) => x.id !== sk.id))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
