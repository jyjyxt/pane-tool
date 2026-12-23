import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

type CurveOption = 'P-256' | 'P-384' | 'P-521' | 'X25519'

interface PartyState {
  publicJwk: string
  privateJwk: string
  keyPair: CryptoKeyPair | null
}

interface WireEnvelope {
  curve: CurveOption
  kdf: 'HKDF-SHA-256'
  cipher: 'AES-256-GCM'
  saltB64: string
  info: string
  ivB64: string
  aad: string
  ciphertextB64: string
}

const CURVE_BITS: Record<CurveOption, number> = {
  'P-256': 256,
  'P-384': 384,
  'P-521': 528,
  X25519: 256,
}

const SAMPLE_PLAINTEXT =
  'Meet at 15:00 UTC · Release key verified via local ECDH + HKDF + AES-256-GCM.'
const SAMPLE_AAD = 'channel:ops-2026'

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function formatSafetyNumber(hashBytes: Uint8Array): string {
  // 12 groups of 5 digits (Signal-style 60-digit safety code derived from SHA-256)
  const groups: string[] = []
  for (let i = 0; i < 12; i++) {
    const a = hashBytes[(i * 2) % hashBytes.length]
    const b = hashBytes[(i * 2 + 1) % hashBytes.length]
    const c = hashBytes[(i * 2 + 2) % hashBytes.length]
    const num = ((a << 16) | (b << 8) | c) % 100000
    groups.push(String(num).padStart(5, '0'))
  }
  return groups.join(' ')
}

async function generateEcdhPair(curve: CurveOption): Promise<CryptoKeyPair> {
  if (curve === 'X25519') {
    return (await crypto.subtle.generateKey({ name: 'X25519' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair
  }
  return await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: curve },
    true,
    ['deriveBits'],
  )
}

async function importEcdhPublicJwk(curve: CurveOption, jwkText: string): Promise<CryptoKey> {
  const jwk = JSON.parse(jwkText) as JsonWebKey
  const cleanJwk: JsonWebKey = { ...jwk }
  delete cleanJwk.d
  delete cleanJwk.key_ops
  if (curve === 'X25519') {
    return await crypto.subtle.importKey('jwk', cleanJwk, { name: 'X25519' }, true, [])
  }
  return await crypto.subtle.importKey(
    'jwk',
    cleanJwk,
    { name: 'ECDH', namedCurve: curve },
    true,
    [],
  )
}

async function deriveSharedSecret(
  curve: CurveOption,
  privateKey: CryptoKey,
  peerPublicKey: CryptoKey,
): Promise<Uint8Array> {
  const bits =
    curve === 'X25519'
      ? await crypto.subtle.deriveBits(
          { name: 'X25519', public: peerPublicKey },
          privateKey,
          CURVE_BITS[curve],
        )
      : await crypto.subtle.deriveBits(
          { name: 'ECDH', public: peerPublicKey },
          privateKey,
          CURVE_BITS[curve],
        )
  return new Uint8Array(bits)
}

async function hkdfDeriveAesKey(
  sharedSecret: Uint8Array,
  salt: Uint8Array,
  infoStr: string,
): Promise<{ key: CryptoKey; rawHex: string }> {
  const ikm = await crypto.subtle.importKey(
    'raw',
    sharedSecret.slice().buffer,
    { name: 'HKDF' },
    false,
    ['deriveKey', 'deriveBits'],
  )
  const infoBytes = new TextEncoder().encode(infoStr)
  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: salt.slice().buffer,
      info: infoBytes.slice().buffer,
    },
    ikm,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', aesKey))
  return { key: aesKey, rawHex: bytesToHex(raw) }
}

const COPY: Record<
  LocaleId,
  {
    controlsEyebrow: string
    controlsTitle: string
    curveLabel: string
    regenBoth: string
    regenAlice: string
    regenBob: string
    x25519Unsupported: string
    aliceTitle: string
    bobTitle: string
    pubJwkLabel: string
    privJwkLabel: string
    secretEyebrow: string
    secretTitle: string
    aliceSecret: string
    bobSecret: string
    matchOk: string
    matchFail: string
    safetyNumberLabel: string
    safetyNumberHint: string
    hkdfSaltLabel: string
    hkdfSaltInvalid: string
    hkdfInfoLabel: string
    aesSessionKey: string
    e2eeEyebrow: string
    e2eeTitle: string
    plaintextLabel: string
    aadLabel: string
    encryptBtn: string
    tamperBtn: string
    wireEnvelopeLabel: string
    bobDecryptedLabel: string
    decryptOk: string
    decryptFail: string
    codeEyebrow: string
    codeTitle: string
    statCurve: string
    statSecretBits: string
    statAgreement: string
    statAead: string
    verifiedText: string
    tamperedText: string
    sampleBtn: string
    clearBtn: string
    emptyPlaintextHint: string
  }
> = {
  en: {
    controlsEyebrow: 'Web Crypto API · Zero Network',
    controlsTitle: 'Curve & Ephemeral Keypair Controls',
    curveLabel: 'Elliptic Curve',
    regenBoth: 'Regenerate Both Keypairs',
    regenAlice: 'Rotate Alice',
    regenBob: 'Rotate Bob',
    x25519Unsupported: 'This browser does not support Web Crypto X25519 yet — fell back to P-256.',
    aliceTitle: 'Party A · Alice (Sender)',
    bobTitle: 'Party B · Bob (Receiver)',
    pubJwkLabel: 'Public Key (JWK · Shareable / Editable)',
    privJwkLabel: 'Private Key (JWK · Never Leaves Device)',
    secretEyebrow: 'Diffie-Hellman Proof',
    secretTitle: 'Independent Shared Secret & HKDF Session Key',
    aliceSecret: 'Alice computed: ECDH(Alice.priv, Bob.pub)',
    bobSecret: 'Bob computed: ECDH(Bob.priv, Alice.pub)',
    matchOk: 'Byte-for-byte identical shared secret derived independently on both sides!',
    matchFail: 'Mismatch — public keys do not match or were edited.',
    safetyNumberLabel: '60-Digit Safety Number (SHA-256 Peer Verification Fingerprint)',
    safetyNumberHint: 'Compare out-of-band (like Signal / WhatsApp) to rule out MITM attacks.',
    hkdfSaltLabel: 'HKDF Salt (Base64)',
    hkdfSaltInvalid: 'Invalid Base64 in HKDF Salt — enter valid Base64 characters (or leave empty).',
    hkdfInfoLabel: 'HKDF Info / Context String',
    aesSessionKey: 'Derived AES-256-GCM Session Key (HKDF-SHA-256)',
    e2eeEyebrow: 'End-to-End Encrypted Channel',
    e2eeTitle: 'Alice Encrypts → Wire Envelope → Bob Decrypts (AES-256-GCM)',
    plaintextLabel: 'Alice Plaintext Message',
    aadLabel: 'Optional AAD (Additional Authenticated Data)',
    encryptBtn: 'Encrypt & Transmit',
    tamperBtn: 'Flip 1 Bit in Ciphertext (Tamper Test)',
    wireEnvelopeLabel: 'Wire Envelope (Transmitted Over Untrusted Network)',
    bobDecryptedLabel: 'Bob Decrypted Verification',
    decryptOk: 'AEAD tag verified — decrypted message matches Alice’s plaintext.',
    decryptFail: 'GCM Authentication Failed! Ciphertext or AAD was tampered with or key mismatched.',
    codeEyebrow: 'Copy-Ready Reference',
    codeTitle: 'Web Crypto TypeScript Handshake Snippet',
    statCurve: 'Active Curve',
    statSecretBits: 'Shared Secret',
    statAgreement: 'DH Agreement',
    statAead: 'AES-GCM Auth',
    verifiedText: 'VERIFIED',
    tamperedText: 'REJECTED',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    emptyPlaintextHint: 'Enter a plaintext message or click Sample to encrypt and verify.',
  },
  'zh-CN': {
    controlsEyebrow: '纯浏览器 Web Crypto API · 零上传',
    controlsTitle: '椭圆曲线与临时密钥对控制台',
    curveLabel: '椭圆曲线算法',
    regenBoth: '同时重新生成双方密钥对',
    regenAlice: '轮换 Alice',
    regenBob: '轮换 Bob',
    x25519Unsupported: '当前浏览器暂不支持原生 Web Crypto X25519，已自动回退至 P-256。',
    aliceTitle: '发送方 A · Alice',
    bobTitle: '接收方 B · Bob',
    pubJwkLabel: '公钥（JWK · 可公开交换或粘贴对方公钥）',
    privJwkLabel: '私钥（JWK · 永不离开本地设备）',
    secretEyebrow: '迪菲-赫尔曼密钥协商验证',
    secretTitle: '双端独立共享密钥 & HKDF 会话密钥派生',
    aliceSecret: 'Alice 独立算出：ECDH(Alice私钥, Bob公钥)',
    bobSecret: 'Bob 独立算出：ECDH(Bob私钥, Alice公钥)',
    matchOk: '双方在互不传输私钥的前提下，独立推导出逐字节完全一致的共享密钥！',
    matchFail: '双端共享密钥不一致（公钥可能被修改或格式有误）。',
    safetyNumberLabel: '60 位安全码（SHA-256 双向防中间人指纹）',
    safetyNumberHint: '类 Signal / WhatsApp 安全核验码，离线核对即可确认未遭中间人劫持。',
    hkdfSaltLabel: 'HKDF 盐值 Salt（Base64）',
    hkdfSaltInvalid: 'HKDF 盐值不是有效的 Base64 编码，请输入合法的 Base64 字符串（或留空）。',
    hkdfInfoLabel: 'HKDF 上下文 Info',
    aesSessionKey: 'HKDF-SHA-256 派生出的 AES-256-GCM 会话密钥',
    e2eeEyebrow: '端到端加密通信演示',
    e2eeTitle: 'Alice 加密 → 密文信封 → Bob 鉴权解密（AES-256-GCM）',
    plaintextLabel: 'Alice 待发送明文',
    aadLabel: '可选 AAD（附加认证数据，如会话 ID）',
    encryptBtn: '重新随机 IV 并加密发送',
    tamperBtn: '篡改密文 1 比特（模拟中间人篡改）',
    wireEnvelopeLabel: '网络传输信封（可安全经由不可信信道传输）',
    bobDecryptedLabel: 'Bob 本地解密与认证结果',
    decryptOk: 'GCM 认证标签校验通过 — Bob 完整还原了 Alice 的明文。',
    decryptFail: 'AES-GCM 完整性校验失败！密文/AAD 遭到篡改或密钥不匹配，已拒绝解密。',
    codeEyebrow: '可直接复用的工程代码',
    codeTitle: 'Web Crypto TypeScript 密钥协商代码片段',
    statCurve: '当前曲线',
    statSecretBits: '共享密钥位数',
    statAgreement: '密钥协商',
    statAead: 'GCM 完整性',
    verifiedText: '校验通过',
    tamperedText: '鉴权拒绝',
    sampleBtn: '示例',
    clearBtn: '清空',
    emptyPlaintextHint: '输入明文消息或点击“示例”以加密并验证 Bob 解密结果。',
  },
  ja: {
    controlsEyebrow: 'ブラウザ標準 Web Crypto API・ローカル完結',
    controlsTitle: '楕円曲線＆エフェメラル鍵ペア制御',
    curveLabel: '楕円曲線アルゴリズム',
    regenBoth: '両者の鍵ペアを再生成',
    regenAlice: 'Alice 再生成',
    regenBob: 'Bob 再生成',
    x25519Unsupported: 'このブラウザは Web Crypto X25519 に未対応のため P-256 にフォールバックしました。',
    aliceTitle: '送信側 A・Alice',
    bobTitle: '受信側 B・Bob',
    pubJwkLabel: '公開鍵（JWK・共有/編集可能）',
    privJwkLabel: '秘密鍵（JWK・ローカル限定）',
    secretEyebrow: 'ディフィー・ヘルマン鍵共有検証',
    secretTitle: '独立算出された共有シークレット＆HKDF セッション鍵',
    aliceSecret: 'Alice 計算結果: ECDH(Alice秘密鍵, Bob公開鍵)',
    bobSecret: 'Bob 計算結果: ECDH(Bob秘密鍵, Alice公開鍵)',
    matchOk: '秘密鍵を送信せずに、両端でバイト単位まで完全一致する共有鍵を生成しました！',
    matchFail: '共有シークレットが一致しません（公開鍵の編集を確認してください）。',
    safetyNumberLabel: '60桁セーフティナンバー（SHA-256 MITM 検証フィンガープリント）',
    safetyNumberHint: 'Signal / WhatsApp 同様にオフライン照合することで中間者攻撃を検知できます。',
    hkdfSaltLabel: 'HKDF ソルト (Base64)',
    hkdfSaltInvalid: 'HKDF ソルトの Base64 形式が不正です。有効な Base64 文字列を入力するか空欄にしてください。',
    hkdfInfoLabel: 'HKDF コンテキスト Info',
    aesSessionKey: 'HKDF-SHA-256 導出 AES-256-GCM セッション鍵',
    e2eeEyebrow: 'エンドツーエンド暗号化デモ',
    e2eeTitle: 'Alice 暗号化 → 送信エンベロープ → Bob 復号検証 (AES-256-GCM)',
    plaintextLabel: 'Alice 平文メッセージ',
    aadLabel: '任意 AAD（追加認証データ）',
    encryptBtn: '新規 IV で暗号化・送信',
    tamperBtn: '暗号文を1ビット改ざん（検知テスト）',
    wireEnvelopeLabel: 'ネットワーク転送エンベロープ (JSON)',
    bobDecryptedLabel: 'Bob 復号・認証ステータス',
    decryptOk: 'GCM 認証タグ検証成功 — Alice の平文を正確に復号しました。',
    decryptFail: 'AES-GCM 認証失敗！暗号文または AAD の改ざん・鍵不一致を検知しました。',
    codeEyebrow: 'コピー可能な実装スニペット',
    codeTitle: 'Web Crypto TypeScript ハンドシェイク例',
    statCurve: '使用曲線',
    statSecretBits: '共有鍵長',
    statAgreement: '鍵共有',
    statAead: 'GCM 認証',
    verifiedText: '検証済',
    tamperedText: '拒否',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    emptyPlaintextHint: '平文メッセージを入力するか「サンプル」を押して暗号化・復号を検証してください。',
  },
}

export function EcdhKeyExchangeLabTool() {
  const copy = useLocalizedCopy(COPY)
  const [curve, setCurve] = useState<CurveOption>('P-256')
  const [x25519FallbackNotice, setX25519FallbackNotice] = useState(false)
  const skipNextCurveEffectRef = useRef(false)
  const [alice, setAlice] = useState<PartyState>({ publicJwk: '', privateJwk: '', keyPair: null })
  const [bob, setBob] = useState<PartyState>({ publicJwk: '', privateJwk: '', keyPair: null })

  const [aliceSecretHex, setAliceSecretHex] = useState('')
  const [bobSecretHex, setBobSecretHex] = useState('')
  const [safetyNumber, setSafetyNumber] = useState('')
  const [saltB64, setSaltB64] = useState(() => {
    const buf = new Uint8Array(16)
    crypto.getRandomValues(buf)
    return bytesToB64(buf)
  })
  const [saltError, setSaltError] = useState<string | null>(null)
  const [hkdfInfo, setHkdfInfo] = useState('panetool-e2ee-v1')
  const [aesKeyHex, setAesKeyHex] = useState('')

  const [plaintext, setPlaintext] = useState('')
  const [aad, setAad] = useState('')
  const [envelope, setEnvelope] = useState<WireEnvelope | null>(null)
  const [decryptedText, setDecryptedText] = useState<string | null>(null)
  const [decryptError, setDecryptError] = useState<string | null>(null)

  const makeParty = useCallback(async (c: CurveOption): Promise<PartyState> => {
    const kp = await generateEcdhPair(c)
    const pub = await crypto.subtle.exportKey('jwk', kp.publicKey)
    const priv = await crypto.subtle.exportKey('jwk', kp.privateKey)
    return {
      keyPair: kp,
      publicJwk: JSON.stringify(pub, null, 2),
      privateJwk: JSON.stringify(priv, null, 2),
    }
  }, [])

  const initBoth = useCallback(
    async (requestedCurve: CurveOption) => {
      setX25519FallbackNotice(false)
      try {
        const [a, b] = await Promise.all([makeParty(requestedCurve), makeParty(requestedCurve)])
        setAlice(a)
        setBob(b)
      } catch {
        if (requestedCurve === 'X25519') {
          skipNextCurveEffectRef.current = true
          setCurve('P-256')
          setX25519FallbackNotice(true)
          const [a, b] = await Promise.all([makeParty('P-256'), makeParty('P-256')])
          setAlice(a)
          setBob(b)
        }
      }
    },
    [makeParty],
  )

  useEffect(() => {
    if (skipNextCurveEffectRef.current) {
      skipNextCurveEffectRef.current = false
      return
    }
    void initBoth(curve)
  }, [curve, initBoth])

  // Recompute shared secrets, safety number, HKDF session key, and auto-encrypt
  useEffect(() => {
    let cancelled = false
    async function compute() {
      if (!alice.keyPair || !bob.keyPair || !alice.publicJwk || !bob.publicJwk) return

      let secA: Uint8Array
      let secB: Uint8Array
      let fp: Uint8Array
      try {
        const [bobPubKey, alicePubKey] = await Promise.all([
          importEcdhPublicJwk(curve, bob.publicJwk),
          importEcdhPublicJwk(curve, alice.publicJwk),
        ])
        ;[secA, secB] = await Promise.all([
          deriveSharedSecret(curve, alice.keyPair.privateKey, bobPubKey),
          deriveSharedSecret(curve, bob.keyPair.privateKey, alicePubKey),
        ])

        const sortedPubs = [alice.publicJwk, bob.publicJwk].sort().join('|')
        fp = new Uint8Array(
          await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sortedPubs)),
        )
      } catch {
        if (!cancelled) {
          setAliceSecretHex('')
          setBobSecretHex('')
          setSafetyNumber('')
          setAesKeyHex('')
          setSaltError(null)
          setEnvelope(null)
          setDecryptedText(null)
          setDecryptError(copy.matchFail)
        }
        return
      }

      if (cancelled) return
      const secAHex = bytesToHex(secA)
      const secBHex = bytesToHex(secB)
      const safetyNum = formatSafetyNumber(fp)

      let saltBytes: Uint8Array
      try {
        saltBytes = b64ToBytes(saltB64)
      } catch {
        if (!cancelled) {
          setAliceSecretHex(secAHex)
          setBobSecretHex(secBHex)
          setSafetyNumber(safetyNum)
          setAesKeyHex('')
          setSaltError(copy.hkdfSaltInvalid)
          setEnvelope(null)
          setDecryptedText(null)
          setDecryptError(copy.hkdfSaltInvalid)
        }
        return
      }

      try {
        const { key: aesKeyA, rawHex } = await hkdfDeriveAesKey(secA, saltBytes, hkdfInfo)
        const { key: aesKeyB } = await hkdfDeriveAesKey(secB, saltBytes, hkdfInfo)

        if (!plaintext) {
          if (!cancelled) {
            setAliceSecretHex(secAHex)
            setBobSecretHex(secBHex)
            setSafetyNumber(safetyNum)
            setAesKeyHex(rawHex)
            setSaltError(null)
            setEnvelope(null)
            setDecryptedText(null)
            setDecryptError(null)
          }
          return
        }

        const iv = new Uint8Array(12)
        crypto.getRandomValues(iv)
        const aadBytes = new TextEncoder().encode(aad)
        const ctBuf = await crypto.subtle.encrypt(
          {
            name: 'AES-GCM',
            iv: iv.slice().buffer,
            additionalData: aadBytes.slice().buffer,
          },
          aesKeyA,
          new TextEncoder().encode(plaintext),
        )
        const env: WireEnvelope = {
          curve,
          kdf: 'HKDF-SHA-256',
          cipher: 'AES-256-GCM',
          saltB64,
          info: hkdfInfo,
          ivB64: bytesToB64(iv),
          aad,
          ciphertextB64: bytesToB64(new Uint8Array(ctBuf)),
        }

        let bobPlain: string | null = null
        let bobErr: string | null = null
        try {
          const decBuf = await crypto.subtle.decrypt(
            {
              name: 'AES-GCM',
              iv: iv.slice().buffer,
              additionalData: aadBytes.slice().buffer,
            },
            aesKeyB,
            ctBuf,
          )
          bobPlain = new TextDecoder().decode(decBuf)
        } catch {
          bobErr = copy.decryptFail
        }

        if (!cancelled) {
          setAliceSecretHex(secAHex)
          setBobSecretHex(secBHex)
          setSafetyNumber(safetyNum)
          setAesKeyHex(rawHex)
          setSaltError(null)
          setEnvelope(env)
          setDecryptedText(bobPlain)
          setDecryptError(bobErr)
        }
      } catch {
        if (!cancelled) {
          setAliceSecretHex(secAHex)
          setBobSecretHex(secBHex)
          setSafetyNumber(safetyNum)
          setAesKeyHex('')
          setSaltError(null)
          setEnvelope(null)
          setDecryptedText(null)
          setDecryptError(copy.decryptFail)
        }
      }
    }
    void compute()
    return () => {
      cancelled = true
    }
  }, [
    alice,
    bob,
    curve,
    saltB64,
    hkdfInfo,
    plaintext,
    aad,
    copy.decryptFail,
    copy.hkdfSaltInvalid,
    copy.matchFail,
  ])

  const secretsMatch = Boolean(aliceSecretHex && aliceSecretHex === bobSecretHex)

  const handleEncryptFresh = async () => {
    if (!alice.keyPair || !bob.keyPair || !aliceSecretHex) return
    let saltBytes: Uint8Array
    try {
      saltBytes = b64ToBytes(saltB64)
    } catch {
      setAesKeyHex('')
      setSaltError(copy.hkdfSaltInvalid)
      setEnvelope(null)
      setDecryptedText(null)
      setDecryptError(copy.hkdfSaltInvalid)
      return
    }
    try {
      const bobPubKey = await importEcdhPublicJwk(curve, bob.publicJwk)
      const alicePubKey = await importEcdhPublicJwk(curve, alice.publicJwk)
      const secA = await deriveSharedSecret(curve, alice.keyPair.privateKey, bobPubKey)
      const secB = await deriveSharedSecret(curve, bob.keyPair.privateKey, alicePubKey)
      const { key: aesKeyA } = await hkdfDeriveAesKey(secA, saltBytes, hkdfInfo)
      const { key: aesKeyB } = await hkdfDeriveAesKey(secB, saltBytes, hkdfInfo)
      const iv = new Uint8Array(12)
      crypto.getRandomValues(iv)
      const aadBytes = new TextEncoder().encode(aad)
      const ctBuf = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv.slice().buffer, additionalData: aadBytes.slice().buffer },
        aesKeyA,
        new TextEncoder().encode(plaintext),
      )
      setSaltError(null)
      setEnvelope({
        curve,
        kdf: 'HKDF-SHA-256',
        cipher: 'AES-256-GCM',
        saltB64,
        info: hkdfInfo,
        ivB64: bytesToB64(iv),
        aad,
        ciphertextB64: bytesToB64(new Uint8Array(ctBuf)),
      })
      try {
        const dec = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv.slice().buffer, additionalData: aadBytes.slice().buffer },
          aesKeyB,
          ctBuf,
        )
        setDecryptedText(new TextDecoder().decode(dec))
        setDecryptError(null)
      } catch {
        setDecryptedText(null)
        setDecryptError(copy.decryptFail)
      }
    } catch {
      setEnvelope(null)
      setDecryptedText(null)
      setDecryptError(copy.matchFail)
    }
  }

  const handleTamperCiphertext = async () => {
    if (!envelope || !bob.keyPair || !alice.publicJwk) return
    const bytes = b64ToBytes(envelope.ciphertextB64)
    if (bytes.length === 0) return
    // Flip 1 bit in the first byte
    bytes[0] ^= 0x01
    const tamperedEnv: WireEnvelope = { ...envelope, ciphertextB64: bytesToB64(bytes) }
    setEnvelope(tamperedEnv)
    try {
      const alicePubKey = await importEcdhPublicJwk(curve, alice.publicJwk)
      const secB = await deriveSharedSecret(curve, bob.keyPair.privateKey, alicePubKey)
      const { key: aesKeyB } = await hkdfDeriveAesKey(
        secB,
        b64ToBytes(tamperedEnv.saltB64),
        tamperedEnv.info,
      )
      const dec = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: b64ToBytes(tamperedEnv.ivB64).slice().buffer,
          additionalData: new TextEncoder().encode(tamperedEnv.aad).slice().buffer,
        },
        aesKeyB,
        bytes.slice().buffer,
      )
      setDecryptedText(new TextDecoder().decode(dec))
      setDecryptError(null)
    } catch {
      setDecryptedText(null)
      setDecryptError(copy.decryptFail)
    }
  }

  const tsSnippet = useMemo(() => {
    const algo = curve === 'X25519' ? `{ name: 'X25519' }` : `{ name: 'ECDH', namedCurve: '${curve}' }`
    const deriveAlgo =
      curve === 'X25519'
        ? `{ name: 'X25519', public: bob.publicKey }`
        : `{ name: 'ECDH', public: bob.publicKey }`
    return `// 1. Generate ephemeral ${curve} keypairs
const alice = await crypto.subtle.generateKey(${algo}, true, ['deriveBits'])
const bob   = await crypto.subtle.generateKey(${algo}, true, ['deriveBits'])

// 2. Derive identical ${CURVE_BITS[curve]}-bit shared secret
const sharedBits = await crypto.subtle.deriveBits(${deriveAlgo}, alice.privateKey, ${CURVE_BITS[curve]})

// 3. Stretch shared secret into an AES-256-GCM key with HKDF-SHA-256
const ikm = await crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey'])
const aesKey = await crypto.subtle.deriveKey(
  { name: 'HKDF', hash: 'SHA-256', salt, info: new TextEncoder().encode('${hkdfInfo}') },
  ikm,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt', 'decrypt']
)`
  }, [curve, hkdfInfo])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statCurve} value={curve} />
        <StatTile label={copy.statSecretBits} value={`${CURVE_BITS[curve]} bits`} />
        <StatTile
          label={copy.statAgreement}
          value={secretsMatch ? copy.verifiedText : copy.tamperedText}
        />
        <StatTile
          label={copy.statAead}
          value={
            decryptError
              ? copy.tamperedText
              : decryptedText !== null
                ? copy.verifiedText
                : '—'
          }
        />
      </div>

      <ToolPanel
        eyebrow={copy.controlsEyebrow}
        title={copy.controlsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="primary" size="sm" onClick={() => void initBoth(curve)}>
              <RefreshCw className="h-3.5 w-3.5" />
              {copy.regenBoth}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={async () => setAlice(await makeParty(curve))}
            >
              {copy.regenAlice}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={async () => setBob(await makeParty(curve))}
            >
              {copy.regenBob}
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ToolField label={copy.curveLabel}>
            <ToolSelect
              value={curve}
              onChange={(e) => setCurve(e.target.value as CurveOption)}
            >
              <option value="P-256">NIST P-256 (secp256r1)</option>
              <option value="P-384">NIST P-384 (secp384r1)</option>
              <option value="P-521">NIST P-521 (secp521r1)</option>
              <option value="X25519">Curve25519 (X25519)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.hkdfSaltLabel}>
            <ToolInput
              value={saltB64}
              onChange={(e) => setSaltB64(e.target.value)}
              className="pt-mono text-xs"
            />
          </ToolField>

          <ToolField label={copy.hkdfInfoLabel}>
            <ToolInput
              value={hkdfInfo}
              onChange={(e) => setHkdfInfo(e.target.value)}
              className="pt-mono text-xs"
            />
          </ToolField>
        </div>

        {x25519FallbackNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--pt-accent)]/40 bg-[var(--pt-accent)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <span>{copy.x25519Unsupported}</span>
          </div>
        )}

        {saltError && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--pt-danger)]/45 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{saltError}</span>
          </div>
        )}
      </ToolPanel>

      {/* Alice & Bob Keypairs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.aliceTitle}
          actions={<CopyButton value={alice.publicJwk} />}
        >
          <div className="space-y-3">
            <ToolField label={copy.pubJwkLabel}>
              <ToolTextarea
                rows={5}
                value={alice.publicJwk}
                onChange={(e) => setAlice((prev) => ({ ...prev, publicJwk: e.target.value }))}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>
            <ToolField label={copy.privJwkLabel}>
              <CodeOutput value={alice.privateJwk} className="max-h-32 overflow-y-auto text-xs" />
            </ToolField>
          </div>
        </ToolPanel>

        <ToolPanel
          title={copy.bobTitle}
          actions={<CopyButton value={bob.publicJwk} />}
        >
          <div className="space-y-3">
            <ToolField label={copy.pubJwkLabel}>
              <ToolTextarea
                rows={5}
                value={bob.publicJwk}
                onChange={(e) => setBob((prev) => ({ ...prev, publicJwk: e.target.value }))}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>
            <ToolField label={copy.privJwkLabel}>
              <CodeOutput value={bob.privateJwk} className="max-h-32 overflow-y-auto text-xs" />
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      {/* Shared Secret Proof & Safety Number */}
      <ToolPanel
        eyebrow={copy.secretEyebrow}
        title={copy.secretTitle}
        actions={
          <ToolBadge tone={secretsMatch ? 'success' : 'danger'}>
            <ArrowLeftRight className="h-3 w-3" />
            {secretsMatch ? copy.verifiedText : copy.tamperedText}
          </ToolBadge>
        }
      >
        <div className="space-y-3">
          <div
            className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
              secretsMatch
                ? 'border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 text-[var(--pt-ink)]'
                : 'border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 text-[var(--pt-danger)]'
            }`}
          >
            {secretsMatch ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
            )}
            <span>{secretsMatch ? copy.matchOk : copy.matchFail}</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToolField label={copy.aliceSecret}>
              <CodeOutput value={aliceSecretHex} className="text-xs" />
            </ToolField>
            <ToolField label={copy.bobSecret}>
              <CodeOutput value={bobSecretHex} className="text-xs" />
            </ToolField>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToolField label={copy.aesSessionKey}>
              <CodeOutput value={aesKeyHex} className="text-xs" />
            </ToolField>
            <ToolField label={copy.safetyNumberLabel} hint={copy.safetyNumberHint}>
              <div className="pt-mono rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs font-bold tracking-widest text-[var(--pt-ink)]">
                {safetyNumber || '—'}
              </div>
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      {/* Live E2EE Channel */}
      <ToolPanel
        eyebrow={copy.e2eeEyebrow}
        title={copy.e2eeTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setPlaintext(SAMPLE_PLAINTEXT)
                setAad(SAMPLE_AAD)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setPlaintext('')
                setAad('')
              }}
            >
              {copy.clearBtn}
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              disabled={!plaintext}
              onClick={() => void handleEncryptFresh()}
            >
              <Lock className="h-3.5 w-3.5" />
              {copy.encryptBtn}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              disabled={!envelope}
              onClick={() => void handleTamperCiphertext()}
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
              {copy.tamperBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <ToolField label={copy.plaintextLabel}>
              <ToolTextarea
                rows={4}
                value={plaintext}
                onChange={(e) => setPlaintext(e.target.value)}
                placeholder={SAMPLE_PLAINTEXT}
                className="text-xs"
              />
            </ToolField>
            <ToolField label={copy.aadLabel}>
              <ToolInput
                value={aad}
                onChange={(e) => setAad(e.target.value)}
                placeholder={SAMPLE_AAD}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <ToolField label={copy.wireEnvelopeLabel}>
              <CodeOutput
                value={envelope ? JSON.stringify(envelope, null, 2) : ''}
                className="max-h-44 overflow-y-auto text-xs"
              />
            </ToolField>

            <ToolField label={copy.bobDecryptedLabel}>
              {decryptError ? (
                <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)]/45 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{decryptError}</span>
                </div>
              ) : decryptedText !== null ? (
                <div className="space-y-1.5 rounded-xl border border-[var(--pt-success)]/45 bg-[var(--pt-success)]/10 p-3 text-xs text-[var(--pt-ink)]">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--pt-success)]">
                    <Unlock className="h-3.5 w-3.5" />
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{copy.decryptOk}</span>
                  </div>
                  <p className="pt-mono break-words text-[var(--pt-ink)]">{decryptedText}</p>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-xs text-[var(--pt-ink-muted)]">
                  {copy.emptyPlaintextHint}
                </div>
              )}
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.codeEyebrow}
        title={copy.codeTitle}
        actions={
          <ToolBadge tone="accent">
            <KeyRound className="h-3 w-3" /> Web Crypto
          </ToolBadge>
        }
      >
        <CodeOutput value={tsSnippet} />
      </ToolPanel>
    </div>
  )
}
