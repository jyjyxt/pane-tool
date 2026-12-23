import { CheckCircle2, KeyRound, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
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

type JwtAlgorithm = 'HS256' | 'HS384' | 'HS512' | 'RS256' | 'ES256'
type ToolMode = 'sign' | 'verify'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    signTab: string
    verifyTab: string
    algorithm: string
    headerLabel: string
    payloadLabel: string
    quickClaims: string
    secretLabel: string
    secretBase64: string
    randomSecret: string
    privateKeyLabel: string
    publicKeyLabel: string
    generateKeypair: string
    generating: string
    outputEyebrow: string
    outputTitle: string
    sendToVerify: string
    tokenInputLabel: string
    verifyKeyLabel: string
    verifyPublicKeyLabel: string
    verifyStatusTitle: string
    statusValid: string
    statusInvalid: string
    statusExpired: string
    statusNotYetValid: string
    statusWaiting: string
    decodedHeader: string
    decodedPayload: string
    headerPart: string
    payloadPart: string
    signaturePart: string
    bytesUnit: string
    sampleUser: string
    sampleService: string
    nowIat: string
    addJti: string
    invalidJson: string
    keyRequired: string
    invalidToken: string
    sampleBtn: string
    clearBtn: string
    signWaiting: string
  }
> = {
  en: {
    eyebrow: 'Web Crypto JWT Studio',
    title: 'JWT Builder & Signature Verifier',
    signTab: 'Sign & Build JWT',
    verifyTab: 'Verify Signature',
    algorithm: 'Signing Algorithm',
    headerLabel: 'Header (JSON)',
    payloadLabel: 'Payload Claims (JSON)',
    quickClaims: 'Quick Claims',
    secretLabel: 'HMAC Shared Secret',
    secretBase64: 'Secret is Base64URL encoded',
    randomSecret: 'Random Secret',
    privateKeyLabel: 'Private Key (PKCS#8 PEM)',
    publicKeyLabel: 'Public Key (SPKI PEM)',
    generateKeypair: 'Generate Keypair',
    generating: 'Generating…',
    outputEyebrow: 'Signed Token',
    outputTitle: 'Generated JSON Web Token',
    sendToVerify: 'Verify This Token',
    tokenInputLabel: 'JWT Token to Verify',
    verifyKeyLabel: 'Verification Secret (HMAC)',
    verifyPublicKeyLabel: 'Verification Public Key (SPKI PEM)',
    verifyStatusTitle: 'Verification Result',
    statusValid: 'Signature Valid',
    statusInvalid: 'Signature Invalid',
    statusExpired: 'Token Expired',
    statusNotYetValid: 'Not Yet Valid (nbf)',
    statusWaiting: 'Enter a JWT and key to verify',
    decodedHeader: 'Decoded Header',
    decodedPayload: 'Decoded Payload',
    headerPart: 'Header',
    payloadPart: 'Payload',
    signaturePart: 'Signature',
    bytesUnit: 'chars',
    sampleUser: 'User Session',
    sampleService: 'API Service',
    nowIat: 'Set iat = now',
    addJti: 'Add UUID jti',
    invalidJson: 'Header or Payload is not valid JSON.',
    keyRequired: 'Provide a signing secret or generate an asymmetric keypair.',
    invalidToken: 'Token must have 3 dot-separated Base64URL segments.',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    signWaiting: 'Enter payload claims and a signing key (or click Sample) to generate a signed JWT.',
  },
  'zh-CN': {
    eyebrow: 'Web Crypto JWT 工坊',
    title: 'JWT 签发器与 HS/RS/ES 签名验证',
    signTab: '签发构建 JWT',
    verifyTab: '校验签名',
    algorithm: '签名算法',
    headerLabel: 'Header 头部 (JSON)',
    payloadLabel: 'Payload 载荷声明 (JSON)',
    quickClaims: '快捷声明',
    secretLabel: 'HMAC 共享密钥',
    secretBase64: '密钥为 Base64URL 编码',
    randomSecret: '随机密钥',
    privateKeyLabel: '私钥 (PKCS#8 PEM)',
    publicKeyLabel: '公钥 (SPKI PEM)',
    generateKeypair: '本地生成密钥对',
    generating: '正在生成…',
    outputEyebrow: '已签名令牌',
    outputTitle: '生成的 JSON Web Token',
    sendToVerify: '发送到验签页',
    tokenInputLabel: '待验证的 JWT 令牌',
    verifyKeyLabel: '验签共享密钥 (HMAC)',
    verifyPublicKeyLabel: '验签公钥 (SPKI PEM)',
    verifyStatusTitle: '签名校验结果',
    statusValid: '签名验证通过',
    statusInvalid: '签名验证失败',
    statusExpired: '令牌已过期 (exp)',
    statusNotYetValid: '令牌尚未生效 (nbf)',
    statusWaiting: '输入 JWT 与密钥后自动验证',
    decodedHeader: '解码后的 Header',
    decodedPayload: '解码后的 Payload',
    headerPart: 'Header 头部',
    payloadPart: 'Payload 载荷',
    signaturePart: 'Signature 签名',
    bytesUnit: '字符',
    sampleUser: '用户会话样例',
    sampleService: '服务端 API 样例',
    nowIat: '刷新 iat 为当前',
    addJti: '生成 UUID jti',
    invalidJson: 'Header 或 Payload 不是合法的 JSON 格式。',
    keyRequired: '请输入签名密钥，或点击生成非对称公私钥对。',
    invalidToken: 'JWT 必须由点号分隔的 3 段 Base64URL 字符串组成。',
    sampleBtn: '示例',
    clearBtn: '清空',
    signWaiting: '请输入载荷声明与签名密钥（或点击“示例”）以生成已签名的 JWT。',
  },
  ja: {
    eyebrow: 'Web Crypto JWT スタジオ',
    title: 'JWT 発行・HS/RS/ES 署名検証ツール',
    signTab: 'JWT を署名・生成',
    verifyTab: '署名を検証',
    algorithm: '署名アルゴリズム',
    headerLabel: 'Header (JSON)',
    payloadLabel: 'Payload クレーム (JSON)',
    quickClaims: 'クイック設定',
    secretLabel: 'HMAC 共有シークレット',
    secretBase64: 'Base64URL エンコード鍵として扱う',
    randomSecret: 'ランダム生成',
    privateKeyLabel: '秘密鍵 (PKCS#8 PEM)',
    publicKeyLabel: '公開鍵 (SPKI PEM)',
    generateKeypair: '鍵ペアをローカル生成',
    generating: '生成中…',
    outputEyebrow: '署名済みトークン',
    outputTitle: '生成された JSON Web Token',
    sendToVerify: '検証タブへ送る',
    tokenInputLabel: '検証する JWT トークン',
    verifyKeyLabel: '検証用シークレット (HMAC)',
    verifyPublicKeyLabel: '検証用公開鍵 (SPKI PEM)',
    verifyStatusTitle: '検証結果',
    statusValid: '署名検証 OK',
    statusInvalid: '署名が無効です',
    statusExpired: '有効期限切れ (exp)',
    statusNotYetValid: '有効期間前 (nbf)',
    statusWaiting: 'JWT と鍵を入力すると自動で検証します',
    decodedHeader: 'デコード済み Header',
    decodedPayload: 'デコード済み Payload',
    headerPart: 'Header',
    payloadPart: 'Payload',
    signaturePart: 'Signature',
    bytesUnit: '文字',
    sampleUser: 'ユーザーセッション例',
    sampleService: 'API サービス例',
    nowIat: 'iat を現在時刻に',
    addJti: 'UUID jti を追加',
    invalidJson: 'Header または Payload の JSON 形式が正しくありません。',
    keyRequired: '署名鍵を入力するか、非対称鍵ペアを生成してください。',
    invalidToken: 'JWT はドット区切りの 3 セグメントである必要があります。',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    signWaiting: 'ペイロードと署名鍵を入力するか「サンプル」を押して JWT を生成してください。',
  },
}

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (normalized.length % 4)) % 4
  const padded = normalized + '='.repeat(padLen)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

function arrayBufferToPem(buffer: ArrayBuffer, label: 'PRIVATE KEY' | 'PUBLIC KEY'): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  const b64 = btoa(binary)
  const lines = b64.match(/.{1,64}/g)?.join('\n') ?? b64
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----`
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '')
  const binary = atob(cleaned)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

function isHmac(alg: JwtAlgorithm): boolean {
  return alg === 'HS256' || alg === 'HS384' || alg === 'HS512'
}

function hmacHashName(alg: JwtAlgorithm): 'SHA-256' | 'SHA-384' | 'SHA-512' {
  if (alg === 'HS384') return 'SHA-384'
  if (alg === 'HS512') return 'SHA-512'
  return 'SHA-256'
}

async function signJwt(
  alg: JwtAlgorithm,
  headerObj: Record<string, unknown>,
  payloadObj: Record<string, unknown>,
  secret: string,
  secretIsBase64: boolean,
  privateKeyPem: string,
): Promise<string> {
  const headerB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(headerObj)))
  const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payloadObj)))
  const signingInput = textEncoder.encode(`${headerB64}.${payloadB64}`)

  let sigBuffer: ArrayBuffer
  if (isHmac(alg)) {
    const rawKey = secretIsBase64 ? base64UrlToBytes(secret) : textEncoder.encode(secret)
    if (rawKey.length === 0) throw new Error('EMPTY_KEY')
    const key = await crypto.subtle.importKey(
      'raw',
      rawKey.buffer as ArrayBuffer,
      { name: 'HMAC', hash: hmacHashName(alg) },
      false,
      ['sign'],
    )
    sigBuffer = await crypto.subtle.sign('HMAC', key, signingInput)
  } else if (alg === 'RS256') {
    if (!privateKeyPem.trim()) throw new Error('EMPTY_KEY')
    const key = await crypto.subtle.importKey(
      'pkcs8',
      pemToArrayBuffer(privateKeyPem),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    sigBuffer = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, signingInput)
  } else {
    if (!privateKeyPem.trim()) throw new Error('EMPTY_KEY')
    const key = await crypto.subtle.importKey(
      'pkcs8',
      pemToArrayBuffer(privateKeyPem),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign'],
    )
    sigBuffer = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, signingInput)
  }

  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer))
  return `${headerB64}.${payloadB64}.${sigB64}`
}

async function verifyJwtSignature(
  token: string,
  secret: string,
  secretIsBase64: boolean,
  publicKeyPem: string,
): Promise<{
  valid: boolean
  alg: string
  header: Record<string, unknown>
  payload: Record<string, unknown>
  expired: boolean
  notYetValid: boolean
}> {
  const parts = token.trim().split('.')
  if (parts.length !== 3) throw new Error('INVALID_TOKEN')
  const [headerB64, payloadB64, sigB64] = parts
  const header = JSON.parse(textDecoder.decode(base64UrlToBytes(headerB64))) as Record<
    string,
    unknown
  >
  const payload = JSON.parse(textDecoder.decode(base64UrlToBytes(payloadB64))) as Record<
    string,
    unknown
  >
  const alg = String(header.alg || 'HS256') as JwtAlgorithm
  const signingInput = textEncoder.encode(`${headerB64}.${payloadB64}`)
  const sigBytes = base64UrlToBytes(sigB64)

  let valid = false
  if (alg === 'HS256' || alg === 'HS384' || alg === 'HS512') {
    const rawKey = secretIsBase64 ? base64UrlToBytes(secret) : textEncoder.encode(secret)
    if (rawKey.length === 0) throw new Error('EMPTY_KEY')
    const key = await crypto.subtle.importKey(
      'raw',
      rawKey.buffer as ArrayBuffer,
      { name: 'HMAC', hash: hmacHashName(alg) },
      false,
      ['verify'],
    )
    valid = await crypto.subtle.verify('HMAC', key, sigBytes.buffer as ArrayBuffer, signingInput)
  } else if (alg === 'RS256') {
    if (!publicKeyPem.trim()) throw new Error('EMPTY_KEY')
    const key = await crypto.subtle.importKey(
      'spki',
      pemToArrayBuffer(publicKeyPem),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      sigBytes.buffer as ArrayBuffer,
      signingInput,
    )
  } else if (alg === 'ES256') {
    if (!publicKeyPem.trim()) throw new Error('EMPTY_KEY')
    const key = await crypto.subtle.importKey(
      'spki',
      pemToArrayBuffer(publicKeyPem),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    )
    valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      sigBytes.buffer as ArrayBuffer,
      signingInput,
    )
  } else {
    throw new Error(`Unsupported algorithm: ${alg}`)
  }

  const now = Math.floor(Date.now() / 1000)
  const exp = typeof payload.exp === 'number' ? payload.exp : undefined
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : undefined

  return {
    valid,
    alg,
    header,
    payload,
    expired: exp !== undefined && now >= exp,
    notYetValid: nbf !== undefined && now < nbf,
  }
}

const SAMPLE_SECRET = 'panetool-super-secret-signing-key-2026'
const SAMPLE_PAYLOAD_PLACEHOLDER = JSON.stringify(
  {
    sub: 'user_94821',
    name: 'Ada Lovelace',
    role: 'admin',
    iat: 1735689600,
    exp: 1735693200,
  },
  null,
  2,
)

function makeDefaultPayload(): string {
  const now = Math.floor(Date.now() / 1000)
  return JSON.stringify(
    {
      sub: 'user_94821',
      name: 'Ada Lovelace',
      role: 'admin',
      iat: now,
      exp: now + 3600,
    },
    null,
    2,
  )
}

export function JwtSignerTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<ToolMode>('sign')
  const [alg, setAlg] = useState<JwtAlgorithm>('HS256')
  const [headerText, setHeaderText] = useState(() =>
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }, null, 2),
  )
  const [payloadText, setPayloadText] = useState('')
  const [secret, setSecret] = useState('')
  const [secretIsBase64, setSecretIsBase64] = useState(false)
  const [privateKeyPem, setPrivateKeyPem] = useState('')
  const [publicKeyPem, setPublicKeyPem] = useState('')
  const [keypairAlg, setKeypairAlg] = useState<'RS256' | 'ES256' | null>(null)
  const [generatingKey, setGeneratingKey] = useState(false)
  const keygenRequestIdRef = useRef(0)

  const [signedToken, setSignedToken] = useState('')
  const [signError, setSignError] = useState<string | null>(null)

  const [verifyToken, setVerifyToken] = useState('')
  const [verifySecret, setVerifySecret] = useState('')
  const [verifyPublicPem, setVerifyPublicPem] = useState('')
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'valid' | 'invalid' | 'error'
    expired?: boolean
    notYetValid?: boolean
    alg?: string
    header?: Record<string, unknown>
    payload?: Record<string, unknown>
    error?: string
  }>({ status: 'idle' })

  const handleAlgorithmChange = (nextAlg: JwtAlgorithm) => {
    setAlg(nextAlg)
    if (isHmac(nextAlg)) {
      keygenRequestIdRef.current += 1
      setGeneratingKey(false)
    } else if (keypairAlg !== nextAlg) {
      keygenRequestIdRef.current += 1
      setPrivateKeyPem('')
      setPublicKeyPem('')
      setKeypairAlg(null)
    }
    try {
      const parsed: unknown = JSON.parse(headerText)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        ;(parsed as Record<string, unknown>).alg = nextAlg
        setHeaderText(JSON.stringify(parsed, null, 2))
      } else {
        setHeaderText(JSON.stringify({ alg: nextAlg, typ: 'JWT' }, null, 2))
      }
    } catch {
      setHeaderText(JSON.stringify({ alg: nextAlg, typ: 'JWT' }, null, 2))
    }
  }

  const handleGenerateKeypair = useCallback(async (targetAlg: 'RS256' | 'ES256') => {
    const requestId = ++keygenRequestIdRef.current
    setGeneratingKey(true)
    try {
      const keyPair =
        targetAlg === 'RS256'
          ? await crypto.subtle.generateKey(
              {
                name: 'RSASSA-PKCS1-v1_5',
                modulusLength: 2048,
                publicExponent: new Uint8Array([1, 0, 1]),
                hash: 'SHA-256',
              },
              true,
              ['sign', 'verify'],
            )
          : await crypto.subtle.generateKey(
              { name: 'ECDSA', namedCurve: 'P-256' },
              true,
              ['sign', 'verify'],
            )
      const [privBuf, pubBuf] = await Promise.all([
        crypto.subtle.exportKey('pkcs8', keyPair.privateKey),
        crypto.subtle.exportKey('spki', keyPair.publicKey),
      ])
      if (keygenRequestIdRef.current !== requestId) return
      const privPem = arrayBufferToPem(privBuf, 'PRIVATE KEY')
      const pubPem = arrayBufferToPem(pubBuf, 'PUBLIC KEY')
      setPrivateKeyPem(privPem)
      setPublicKeyPem(pubPem)
      setVerifyPublicPem(pubPem)
      setKeypairAlg(targetAlg)
    } finally {
      if (keygenRequestIdRef.current === requestId) {
        setGeneratingKey(false)
      }
    }
  }, [])

  const handleRandomSecret = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    const next = bytesToBase64Url(bytes)
    setSecret(next)
    setVerifySecret(next)
  }

  const updatePayloadClaim = (updater: (obj: Record<string, unknown>) => void) => {
    try {
      const trimmed = payloadText.trim()
      const parsed: unknown = trimmed ? JSON.parse(trimmed) : {}
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
      const obj = parsed as Record<string, unknown>
      updater(obj)
      setPayloadText(JSON.stringify(obj, null, 2))
    } catch {
      // ignore if user is mid-edit
    }
  }

  useEffect(() => {
    if (!isHmac(alg) && keypairAlg !== alg) {
      void handleGenerateKeypair(alg as 'RS256' | 'ES256')
    }
  }, [alg, keypairAlg, handleGenerateKeypair])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (
        !payloadText.trim() ||
        (isHmac(alg) && !secret) ||
        (!isHmac(alg) && !privateKeyPem.trim())
      ) {
        if (!cancelled) {
          setSignedToken('')
          setSignError(null)
        }
        return
      }
      let headerObj: Record<string, unknown>
      let payloadObj: Record<string, unknown>
      try {
        headerObj = JSON.parse(headerText) as Record<string, unknown>
        payloadObj = JSON.parse(payloadText) as Record<string, unknown>
      } catch {
        if (!cancelled) {
          setSignedToken('')
          setSignError(copy.invalidJson)
        }
        return
      }

      try {
        const token = await signJwt(
          alg,
          headerObj,
          payloadObj,
          secret,
          secretIsBase64,
          privateKeyPem,
        )
        if (!cancelled) {
          setSignedToken(token)
          setSignError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setSignedToken('')
          const msg = err instanceof Error ? err.message : String(err)
          setSignError(msg === 'EMPTY_KEY' ? copy.keyRequired : msg)
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [alg, headerText, payloadText, secret, secretIsBase64, privateKeyPem, copy])

  const detectedVerifyAlg = useMemo(() => {
    const first = verifyToken.trim().split('.')[0]
    if (!first) return 'HS256'
    try {
      const parsed = JSON.parse(textDecoder.decode(base64UrlToBytes(first))) as Record<
        string,
        unknown
      >
      return String(parsed.alg || 'HS256')
    } catch {
      return 'HS256'
    }
  }, [verifyToken])

  useEffect(() => {
    if (!verifyToken.trim()) {
      setVerifyState({ status: 'idle' })
      return
    }
    let cancelled = false
    const run = async () => {
      try {
        const res = await verifyJwtSignature(
          verifyToken,
          verifySecret,
          secretIsBase64,
          verifyPublicPem,
        )
        if (!cancelled) {
          setVerifyState({
            status: res.valid ? 'valid' : 'invalid',
            expired: res.expired,
            notYetValid: res.notYetValid,
            alg: res.alg,
            header: res.header,
            payload: res.payload,
          })
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err)
          setVerifyState({
            status: 'error',
            error:
              msg === 'INVALID_TOKEN'
                ? copy.invalidToken
                : msg === 'EMPTY_KEY'
                  ? copy.keyRequired
                  : msg,
          })
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [verifyToken, verifySecret, verifyPublicPem, secretIsBase64, copy])

  const tokenParts = useMemo(() => {
    if (!signedToken) return null
    const parts = signedToken.split('.')
    if (parts.length !== 3) return null
    return { header: parts[0], payload: parts[1], signature: parts[2] }
  }, [signedToken])

  const handleSendToVerify = () => {
    setVerifyToken(signedToken)
    if (isHmac(alg)) {
      setVerifySecret(secret)
    } else {
      setVerifyPublicPem(publicKeyPem)
    }
    setMode('verify')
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
              variant={mode === 'sign' ? 'primary' : 'secondary'}
              onClick={() => setMode('sign')}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {copy.signTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={mode === 'verify' ? 'primary' : 'secondary'}
              onClick={() => setMode('verify')}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {copy.verifyTab}
            </ToolButton>
          </div>
        }
      >
        {mode === 'sign' ? (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <ToolField label={copy.algorithm}>
                <ToolSelect
                  value={alg}
                  onChange={(e) => handleAlgorithmChange(e.target.value as JwtAlgorithm)}
                >
                  <option value="HS256">HS256 (HMAC + SHA-256)</option>
                  <option value="HS384">HS384 (HMAC + SHA-384)</option>
                  <option value="HS512">HS512 (HMAC + SHA-512)</option>
                  <option value="RS256">RS256 (RSA 2048 + SHA-256)</option>
                  <option value="ES256">ES256 (ECDSA P-256 + SHA-256)</option>
                </ToolSelect>
              </ToolField>

              <div className="md:col-span-2">
                <ToolField label={copy.quickClaims}>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '+15m', sec: 900 },
                      { label: '+1h', sec: 3600 },
                      { label: '+24h', sec: 86400 },
                      { label: '+7d', sec: 604800 },
                    ].map((preset) => (
                      <ToolButton
                        key={preset.label}
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          updatePayloadClaim((obj) => {
                            const now = Math.floor(Date.now() / 1000)
                            obj.iat = now
                            obj.exp = now + preset.sec
                          })
                        }
                      >
                        exp {preset.label}
                      </ToolButton>
                    ))}
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        updatePayloadClaim((obj) => {
                          obj.iat = Math.floor(Date.now() / 1000)
                        })
                      }
                    >
                      {copy.nowIat}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        updatePayloadClaim((obj) => {
                          obj.jti = crypto.randomUUID()
                        })
                      }
                    >
                      {copy.addJti}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPayloadText(makeDefaultPayload())
                        if (isHmac(alg) && !secret) setSecret(SAMPLE_SECRET)
                      }}
                    >
                      {copy.sampleUser}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const now = Math.floor(Date.now() / 1000)
                        setPayloadText(
                          JSON.stringify(
                            {
                              iss: 'panetool-auth',
                              aud: 'api.example.com',
                              sub: 'svc_billing',
                              scope: 'read:invoices write:webhooks',
                              iat: now,
                              nbf: now,
                              exp: now + 900,
                            },
                            null,
                            2,
                          ),
                        )
                        if (isHmac(alg) && !secret) setSecret(SAMPLE_SECRET)
                      }}
                    >
                      {copy.sampleService}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPayloadText('')
                        setSecret('')
                      }}
                    >
                      {copy.clearBtn}
                    </ToolButton>
                  </div>
                </ToolField>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ToolField label={copy.headerLabel}>
                <ToolTextarea
                  rows={5}
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  className="pt-mono text-xs"
                  spellCheck={false}
                />
              </ToolField>

              <ToolField label={copy.payloadLabel}>
                <ToolTextarea
                  rows={8}
                  value={payloadText}
                  onChange={(e) => setPayloadText(e.target.value)}
                  placeholder={SAMPLE_PAYLOAD_PLACEHOLDER}
                  className="pt-mono text-xs"
                  spellCheck={false}
                />
              </ToolField>
            </div>

            {isHmac(alg) ? (
              <div className="space-y-2.5">
                <ToolField
                  label={copy.secretLabel}
                  actions={
                    <div className="flex items-center gap-1.5">
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setSecret(SAMPLE_SECRET)}
                      >
                        {copy.sampleBtn}
                      </ToolButton>
                      <ToolButton size="sm" variant="ghost" onClick={handleRandomSecret}>
                        <RefreshCw className="h-3.5 w-3.5" />
                        {copy.randomSecret}
                      </ToolButton>
                    </div>
                  }
                >
                  <ToolInput
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder={SAMPLE_SECRET}
                    className="pt-mono text-xs"
                    spellCheck={false}
                  />
                </ToolField>
                <ToolToggle
                  checked={secretIsBase64}
                  onChange={setSecretIsBase64}
                  label={copy.secretBase64}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ToolBadge tone="accent2">{alg} PEM (Web Crypto)</ToolBadge>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    disabled={generatingKey}
                    onClick={() => void handleGenerateKeypair(alg as 'RS256' | 'ES256')}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${generatingKey ? 'animate-spin' : ''}`} />
                    {generatingKey ? copy.generating : copy.generateKeypair}
                  </ToolButton>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <ToolField
                    label={copy.privateKeyLabel}
                    actions={<CopyButton value={privateKeyPem} />}
                  >
                    <ToolTextarea
                      rows={6}
                      value={privateKeyPem}
                      onChange={(e) => setPrivateKeyPem(e.target.value)}
                      className="pt-mono text-xs"
                      spellCheck={false}
                    />
                  </ToolField>
                  <ToolField
                    label={copy.publicKeyLabel}
                    actions={<CopyButton value={publicKeyPem} />}
                  >
                    <ToolTextarea
                      rows={6}
                      value={publicKeyPem}
                      onChange={(e) => setPublicKeyPem(e.target.value)}
                      className="pt-mono text-xs"
                      spellCheck={false}
                    />
                  </ToolField>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <ToolField label={copy.tokenInputLabel}>
              <ToolTextarea
                rows={4}
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            {detectedVerifyAlg.startsWith('HS') ? (
              <div className="space-y-2">
                <ToolField label={`${copy.verifyKeyLabel} (${detectedVerifyAlg})`}>
                  <ToolInput
                    value={verifySecret}
                    onChange={(e) => setVerifySecret(e.target.value)}
                    placeholder={SAMPLE_SECRET}
                    className="pt-mono text-xs"
                    spellCheck={false}
                  />
                </ToolField>
                <ToolToggle
                  checked={secretIsBase64}
                  onChange={setSecretIsBase64}
                  label={copy.secretBase64}
                />
              </div>
            ) : (
              <ToolField label={`${copy.verifyPublicKeyLabel} (${detectedVerifyAlg})`}>
                <ToolTextarea
                  rows={6}
                  value={verifyPublicPem}
                  onChange={(e) => setVerifyPublicPem(e.target.value)}
                  className="pt-mono text-xs"
                  spellCheck={false}
                />
              </ToolField>
            )}
          </div>
        )}
      </ToolPanel>

      {mode === 'sign' ? (
        <ToolPanel
          eyebrow={copy.outputEyebrow}
          title={copy.outputTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {signedToken && (
                <ToolButton size="sm" variant="secondary" onClick={handleSendToVerify}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {copy.sendToVerify}
                </ToolButton>
              )}
              <CopyButton value={signedToken} />
            </div>
          }
        >
          {signError ? (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{signError}</span>
            </div>
          ) : tokenParts ? (
            <div className="space-y-3">
              <div className="pt-code-output p-3.5 pt-mono text-xs leading-relaxed break-all">
                <span className="text-rose-500 dark:text-rose-400">{tokenParts.header}</span>
                <span className="text-[var(--pt-ink-muted)]">.</span>
                <span className="text-violet-600 dark:text-violet-400">{tokenParts.payload}</span>
                <span className="text-[var(--pt-ink-muted)]">.</span>
                <span className="text-cyan-600 dark:text-cyan-400">{tokenParts.signature}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <StatTile label={copy.algorithm} value={alg} />
                <StatTile
                  label={copy.headerPart}
                  value={`${tokenParts.header.length} ${copy.bytesUnit}`}
                />
                <StatTile
                  label={copy.payloadPart}
                  value={`${tokenParts.payload.length} ${copy.bytesUnit}`}
                />
                <StatTile
                  label={copy.signaturePart}
                  value={`${tokenParts.signature.length} ${copy.bytesUnit}`}
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.signWaiting}</p>
          )}
        </ToolPanel>
      ) : (
        <ToolPanel eyebrow={copy.verifyTab} title={copy.verifyStatusTitle}>
          {verifyState.status === 'idle' ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.statusWaiting}</p>
          ) : verifyState.status === 'error' ? (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{verifyState.error}</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {verifyState.status === 'valid' ? (
                  <ToolBadge tone="success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {copy.statusValid}
                  </ToolBadge>
                ) : (
                  <ToolBadge tone="danger">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {copy.statusInvalid}
                  </ToolBadge>
                )}
                {verifyState.alg && <ToolBadge tone="accent2">{verifyState.alg}</ToolBadge>}
                {verifyState.expired && <ToolBadge tone="danger">{copy.statusExpired}</ToolBadge>}
                {verifyState.notYetValid && (
                  <ToolBadge tone="accent">{copy.statusNotYetValid}</ToolBadge>
                )}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <ToolField
                  label={copy.decodedHeader}
                  actions={
                    <CopyButton
                      value={
                        verifyState.header ? JSON.stringify(verifyState.header, null, 2) : ''
                      }
                    />
                  }
                >
                  <pre className="pt-code-output overflow-auto p-3 pt-mono text-xs">
                    {JSON.stringify(verifyState.header, null, 2)}
                  </pre>
                </ToolField>

                <ToolField
                  label={copy.decodedPayload}
                  actions={
                    <CopyButton
                      value={
                        verifyState.payload ? JSON.stringify(verifyState.payload, null, 2) : ''
                      }
                    />
                  }
                >
                  <pre className="pt-code-output overflow-auto p-3 pt-mono text-xs">
                    {JSON.stringify(verifyState.payload, null, 2)}
                  </pre>
                </ToolField>
              </div>
            </div>
          )}
        </ToolPanel>
      )}
    </div>
  )
}
