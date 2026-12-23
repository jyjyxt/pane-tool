import { CheckCircle2, Download, KeyRound, Lock, ShieldCheck, Unlock, XCircle } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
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

type AlgorithmFamily = 'ECDSA' | 'RSA-PSS' | 'RSASSA-PKCS1-v1_5' | 'RSA-OAEP' | 'Ed25519'
type EcCurve = 'P-256' | 'P-384' | 'P-521'
type RsaBits = 2048 | 3072 | 4096
type HashAlg = 'SHA-256' | 'SHA-384' | 'SHA-512'
type OutputEncoding = 'base64' | 'hex'

const SAMPLE_MESSAGE = '{"action":"deploy","env":"production","ts":1735689600}'

interface GeneratedKeyBundle {
  algorithm: AlgorithmFamily
  detail: string
  publicPem: string
  privatePem: string
  publicJwk: string
  privateJwk: string
  fingerprintHex: string
  fingerprintB64: string
  generatedMs: number
  keyPair: CryptoKeyPair
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function base64ToBytes(b64: string): Uint8Array {
  const normalized = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToHex(bytes: Uint8Array, sep = ''): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(sep)
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  if (clean.length % 2 !== 0) throw new Error('Invalid hex length')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function toPem(buffer: ArrayBuffer, label: 'PUBLIC KEY' | 'PRIVATE KEY'): string {
  const b64 = bytesToBase64(new Uint8Array(buffer))
  const lines = b64.match(/.{1,64}/g) ?? []
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
    .replace(/-----END [A-Z0-9 ]+-----/g, '')
    .replace(/\s+/g, '')
  const bytes = base64ToBytes(body)
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    algorithm: string
    curve: string
    keySize: string
    hash: string
    generate: string
    generating: string
    keyFormatPem: string
    keyFormatJwk: string
    publicKey: string
    privateKey: string
    downloadPem: string
    downloadJwk: string
    statAlgo: string
    statFingerprint: string
    statTime: string
    statMode: string
    modeSign: string
    modeEncrypt: string
    signEyebrow: string
    signTitle: string
    encryptEyebrow: string
    encryptTitle: string
    messageLabel: string
    signatureLabel: string
    ciphertextLabel: string
    encodingLabel: string
    signBtn: string
    verifyBtn: string
    encryptBtn: string
    decryptBtn: string
    useCustomPubPem: string
    verifyValid: string
    verifyInvalid: string
    decryptedLabel: string
    privacyNote: string
    ed25519Unsupported: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    eyebrow: 'Web Crypto Asymmetric Lab',
    title: 'RSA / ECDSA / Ed25519 Keypair & Signer',
    algorithm: 'Algorithm',
    curve: 'Elliptic Curve',
    keySize: 'RSA Modulus Bits',
    hash: 'Digest Hash',
    generate: 'Generate Keypair',
    generating: 'Generating…',
    keyFormatPem: 'PEM (SPKI / PKCS#8)',
    keyFormatJwk: 'JWK (JSON)',
    publicKey: 'Public Key',
    privateKey: 'Private Key (Keep Secret)',
    downloadPem: 'Download .pem',
    downloadJwk: 'Download .jwk.json',
    statAlgo: 'Key Spec',
    statFingerprint: 'SPKI SHA-256 Fingerprint',
    statTime: 'Generation Time',
    statMode: 'Capability',
    modeSign: 'Sign / Verify',
    modeEncrypt: 'Encrypt / Decrypt',
    signEyebrow: 'Digital Signature Lab',
    signTitle: 'Sign & Verify Message',
    encryptEyebrow: 'RSA-OAEP Lab',
    encryptTitle: 'Public-Key Encrypt & Private-Key Decrypt',
    messageLabel: 'Plaintext Message (UTF-8)',
    signatureLabel: 'Signature Output / Input to Verify',
    ciphertextLabel: 'Ciphertext Output / Input to Decrypt',
    encodingLabel: 'Output Encoding',
    signBtn: 'Sign with Private Key',
    verifyBtn: 'Verify with Public Key',
    encryptBtn: 'Encrypt with Public Key',
    decryptBtn: 'Decrypt with Private Key',
    useCustomPubPem: 'Optional Override Public Key PEM (leave empty to use active key)',
    verifyValid: 'Signature Valid — Message authenticated by public key.',
    verifyInvalid: 'Signature Invalid — Message, signature, or key does not match.',
    decryptedLabel: 'Decrypted Plaintext',
    privacyNote: 'Generated locally via Web Crypto API — private keys never leave this browser tab.',
    ed25519Unsupported:
      'Your current browser runtime does not expose Ed25519 in Web Crypto SubtleCrypto. Switch to ECDSA P-256 or RSA-PSS.',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    eyebrow: 'Web Crypto 非对称加密工坊',
    title: 'RSA / ECDSA / Ed25519 密钥对与签名工具',
    algorithm: '密钥算法',
    curve: '椭圆曲线',
    keySize: 'RSA 密钥长度',
    hash: '摘要哈希',
    generate: '生成新密钥对',
    generating: '正在生成…',
    keyFormatPem: 'PEM 格式 (SPKI / PKCS#8)',
    keyFormatJwk: 'JWK 格式 (JSON)',
    publicKey: '公钥 (Public Key)',
    privateKey: '私钥 (Private Key · 严禁泄露)',
    downloadPem: '下载 .pem',
    downloadJwk: '下载 .jwk.json',
    statAlgo: '当前规格',
    statFingerprint: '公钥 SHA-256 指纹',
    statTime: '生成耗时',
    statMode: '支持能力',
    modeSign: '数字签名 / 验签',
    modeEncrypt: '公钥加密 / 私钥解密',
    signEyebrow: '签名与验签测试',
    signTitle: '消息数字签名 / 验签',
    encryptEyebrow: 'RSA-OAEP 加解密测试',
    encryptTitle: '公钥加密与私钥解密',
    messageLabel: '待处理消息原文 (UTF-8)',
    signatureLabel: '签名结果（可直接修改测试验签）',
    ciphertextLabel: '密文结果（可用于私钥解密验证）',
    encodingLabel: '编码格式',
    signBtn: '使用私钥签名',
    verifyBtn: '使用公钥验签',
    encryptBtn: '使用公钥加密',
    decryptBtn: '使用私钥解密',
    useCustomPubPem: '可选：粘贴外部公钥 PEM 进行验签（留空则使用当前生成的公钥）',
    verifyValid: '验签通过 — 消息与公钥签名完全匹配。',
    verifyInvalid: '验签失败 — 消息被篡改、签名错误或密钥不匹配。',
    decryptedLabel: '解密还原的明文',
    privacyNote: '100% 调用浏览器原生 Web Crypto API 本地生成，私钥不会经过任何服务器。',
    ed25519Unsupported:
      '当前浏览器暂不支持 Web Crypto 原生 Ed25519，请改用 ECDSA P-256 或 RSA-PSS。',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    eyebrow: 'Web Crypto 公開鍵暗号ラボ',
    title: 'RSA / ECDSA / Ed25519 鍵ペア生成・署名',
    algorithm: 'アルゴリズム',
    curve: '楕円曲線',
    keySize: 'RSA 鍵長',
    hash: 'ハッシュ',
    generate: '鍵ペアを生成',
    generating: '生成中…',
    keyFormatPem: 'PEM (SPKI / PKCS#8)',
    keyFormatJwk: 'JWK (JSON)',
    publicKey: '公開鍵 (Public Key)',
    privateKey: '秘密鍵 (Private Key)',
    downloadPem: '.pem を保存',
    downloadJwk: '.jwk.json を保存',
    statAlgo: '鍵仕様',
    statFingerprint: 'SPKI SHA-256 フィンガープリント',
    statTime: '生成時間',
    statMode: '用途',
    modeSign: '署名 / 検証',
    modeEncrypt: '暗号化 / 復号',
    signEyebrow: 'デジタル署名テスト',
    signTitle: 'メッセージ署名・検証',
    encryptEyebrow: 'RSA-OAEP テスト',
    encryptTitle: '公開鍵暗号化・秘密鍵復号',
    messageLabel: 'メッセージ本文 (UTF-8)',
    signatureLabel: '署名データ（検証入力兼用）',
    ciphertextLabel: '暗号文（復号入力兼用）',
    encodingLabel: '出力エンコード',
    signBtn: '秘密鍵で署名',
    verifyBtn: '公開鍵で検証',
    encryptBtn: '公開鍵で暗号化',
    decryptBtn: '秘密鍵で復号',
    useCustomPubPem: '任意: 検証に使う別公開鍵 PEM（空欄で生成済み公開鍵を使用）',
    verifyValid: '検証成功 — 署名は有効です。',
    verifyInvalid: '検証失敗 — メッセージまたは署名が一致しません。',
    decryptedLabel: '復号結果',
    privacyNote: 'Web Crypto API によりブラウザ内で完結します。秘密鍵は外部送信されません。',
    ed25519Unsupported:
      'このブラウザは Web Crypto の Ed25519 に未対応です。ECDSA P-256 または RSA-PSS をご利用ください。',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

export function RsaEcdsaKeygenTool() {
  const c = useLocalizedCopy(COPY)
  const [algorithm, setAlgorithm] = useState<AlgorithmFamily>('ECDSA')
  const [curve, setCurve] = useState<EcCurve>('P-256')
  const [rsaBits, setRsaBits] = useState<RsaBits>(2048)
  const [hashAlg, setHashAlg] = useState<HashAlg>('SHA-256')
  const [keyFormat, setKeyFormat] = useState<'pem' | 'jwk'>('pem')
  const [bundle, setBundle] = useState<GeneratedKeyBundle | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState('')
  const [encoding, setEncoding] = useState<OutputEncoding>('base64')
  const [signatureOrCipher, setSignatureOrCipher] = useState('')
  const [overridePublicPem, setOverridePublicPem] = useState('')
  const [verifyResult, setVerifyResult] = useState<'idle' | 'valid' | 'invalid'>('idle')
  const [decryptedText, setDecryptedText] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const reqIdRef = useRef(0)

  const isEncryption = algorithm === 'RSA-OAEP'
  const actionsDisabled = busy || !bundle || bundle.algorithm !== algorithm

  useEffect(() => {
    return () => {
      reqIdRef.current += 1
    }
  }, [])

  const generateKeys = useCallback(
    async (alg: AlgorithmFamily, crv: EcCurve, bits: RsaBits, hash: HashAlg) => {
      const reqId = ++reqIdRef.current
      setBusy(true)
      setError(null)
      setActionError(null)
      setSignatureOrCipher('')
      setVerifyResult('idle')
      setDecryptedText('')
      setBundle((prev) => (prev && prev.algorithm === alg ? prev : null))

      try {
        const t0 = performance.now()
        let keyPair: CryptoKeyPair
        let detail = ''

        if (alg === 'ECDSA') {
          keyPair = await crypto.subtle.generateKey(
            { name: 'ECDSA', namedCurve: crv },
            true,
            ['sign', 'verify'],
          )
          detail = `ECDSA ${crv} (${hash})`
        } else if (alg === 'Ed25519') {
          keyPair = (await crypto.subtle.generateKey(
            { name: 'Ed25519' } as AlgorithmIdentifier,
            true,
            ['sign', 'verify'],
          )) as CryptoKeyPair
          detail = 'Ed25519 (Curve25519)'
        } else if (alg === 'RSA-OAEP') {
          keyPair = await crypto.subtle.generateKey(
            {
              name: 'RSA-OAEP',
              modulusLength: bits,
              publicExponent: new Uint8Array([1, 0, 1]),
              hash,
            },
            true,
            ['encrypt', 'decrypt'],
          )
          detail = `RSA-OAEP ${bits}-bit (${hash})`
        } else {
          keyPair = await crypto.subtle.generateKey(
            {
              name: alg,
              modulusLength: bits,
              publicExponent: new Uint8Array([1, 0, 1]),
              hash,
            },
            true,
            ['sign', 'verify'],
          )
          detail = `${alg} ${bits}-bit (${hash})`
        }

        const [spki, pkcs8, pubJwk, privJwk] = await Promise.all([
          crypto.subtle.exportKey('spki', keyPair.publicKey),
          crypto.subtle.exportKey('pkcs8', keyPair.privateKey),
          crypto.subtle.exportKey('jwk', keyPair.publicKey),
          crypto.subtle.exportKey('jwk', keyPair.privateKey),
        ])

        const fpDigest = new Uint8Array(await crypto.subtle.digest('SHA-256', spki))
        const generatedMs = Math.max(1, Math.round(performance.now() - t0))

        if (reqId !== reqIdRef.current) return

        setBundle({
          algorithm: alg,
          detail,
          publicPem: toPem(spki, 'PUBLIC KEY'),
          privatePem: toPem(pkcs8, 'PRIVATE KEY'),
          publicJwk: JSON.stringify(pubJwk, null, 2),
          privateJwk: JSON.stringify(privJwk, null, 2),
          fingerprintHex: bytesToHex(fpDigest, ':').slice(0, 47),
          fingerprintB64: `SHA256:${bytesToBase64(fpDigest).replace(/=+$/, '')}`,
          generatedMs,
          keyPair,
        })
      } catch (err) {
        if (reqId !== reqIdRef.current) return
        setBundle(null)
        if (alg === 'Ed25519') {
          setError('ed25519_unsupported')
        } else {
          setError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setBusy(false)
        }
      }
    },
    [],
  )

  useEffect(() => {
    void generateKeys(algorithm, curve, rsaBits, hashAlg)
  }, [algorithm, curve, rsaBits, hashAlg, generateKeys])

  const getSignParams = (): AlgorithmIdentifier | RsaPssParams | EcdsaParams => {
    if (algorithm === 'ECDSA') return { name: 'ECDSA', hash: hashAlg }
    if (algorithm === 'RSA-PSS') {
      const saltLength = hashAlg === 'SHA-512' ? 64 : hashAlg === 'SHA-384' ? 48 : 32
      return { name: 'RSA-PSS', saltLength }
    }
    if (algorithm === 'Ed25519') return { name: 'Ed25519' }
    return { name: 'RSASSA-PKCS1-v1_5' }
  }

  const handleSign = async () => {
    if (busy || !bundle || bundle.algorithm !== algorithm) return
    setActionError(null)
    setVerifyResult('idle')
    try {
      const data = new TextEncoder().encode(message)
      const sig = new Uint8Array(
        await crypto.subtle.sign(getSignParams(), bundle.keyPair.privateKey, data),
      )
      setSignatureOrCipher(encoding === 'base64' ? bytesToBase64(sig) : bytesToHex(sig))
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err))
    }
  }

  const handleVerify = async () => {
    if (busy || !bundle || bundle.algorithm !== algorithm) return
    setActionError(null)
    try {
      const data = new TextEncoder().encode(message)
      const sigBytes =
        encoding === 'base64' ? base64ToBytes(signatureOrCipher) : hexToBytes(signatureOrCipher)
      const sigBuf = sigBytes.buffer.slice(
        sigBytes.byteOffset,
        sigBytes.byteOffset + sigBytes.byteLength,
      ) as ArrayBuffer

      let verifyKey = bundle.keyPair.publicKey
      if (overridePublicPem.trim()) {
        const importAlg =
          algorithm === 'ECDSA'
            ? { name: 'ECDSA', namedCurve: curve }
            : algorithm === 'Ed25519'
              ? { name: 'Ed25519' }
              : { name: algorithm, hash: hashAlg }
        verifyKey = await crypto.subtle.importKey(
          'spki',
          pemToArrayBuffer(overridePublicPem),
          importAlg,
          false,
          ['verify'],
        )
      }

      const ok = await crypto.subtle.verify(getSignParams(), verifyKey, sigBuf, data)
      setVerifyResult(ok ? 'valid' : 'invalid')
    } catch (err) {
      setVerifyResult('invalid')
      setActionError(err instanceof Error ? err.message : String(err))
    }
  }

  const handleEncrypt = async () => {
    if (busy || !bundle || bundle.algorithm !== algorithm) return
    setActionError(null)
    setDecryptedText('')
    try {
      const data = new TextEncoder().encode(message)
      const encrypted = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, bundle.keyPair.publicKey, data),
      )
      setSignatureOrCipher(
        encoding === 'base64' ? bytesToBase64(encrypted) : bytesToHex(encrypted),
      )
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err))
    }
  }

  const handleDecrypt = async () => {
    if (busy || !bundle || bundle.algorithm !== algorithm) return
    setActionError(null)
    try {
      const bytes =
        encoding === 'base64' ? base64ToBytes(signatureOrCipher) : hexToBytes(signatureOrCipher)
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      const plain = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, bundle.keyPair.privateKey, buf)
      setDecryptedText(new TextDecoder().decode(plain))
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={c.eyebrow}
        title={c.title}
        actions={
          <ToolButton
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => void generateKeys(algorithm, curve, rsaBits, hashAlg)}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {busy ? c.generating : c.generate}
          </ToolButton>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={c.algorithm}>
            <ToolSelect
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as AlgorithmFamily)}
            >
              <option value="ECDSA">ECDSA (Sign / Verify)</option>
              <option value="Ed25519">Ed25519 (Sign / Verify)</option>
              <option value="RSA-PSS">RSA-PSS (Sign / Verify)</option>
              <option value="RSASSA-PKCS1-v1_5">RSASSA-PKCS1-v1_5 (Sign / Verify)</option>
              <option value="RSA-OAEP">RSA-OAEP (Encrypt / Decrypt)</option>
            </ToolSelect>
          </ToolField>

          {algorithm === 'ECDSA' && (
            <ToolField label={c.curve}>
              <ToolSelect value={curve} onChange={(e) => setCurve(e.target.value as EcCurve)}>
                <option value="P-256">P-256 (secp256r1)</option>
                <option value="P-384">P-384 (secp384r1)</option>
                <option value="P-521">P-521 (secp521r1)</option>
              </ToolSelect>
            </ToolField>
          )}

          {algorithm.startsWith('RSA') && (
            <ToolField label={c.keySize}>
              <ToolSelect
                value={rsaBits}
                onChange={(e) => setRsaBits(Number(e.target.value) as RsaBits)}
              >
                <option value={2048}>2048 bits</option>
                <option value={3072}>3072 bits</option>
                <option value={4096}>4096 bits</option>
              </ToolSelect>
            </ToolField>
          )}

          {algorithm !== 'Ed25519' && (
            <ToolField label={c.hash}>
              <ToolSelect value={hashAlg} onChange={(e) => setHashAlg(e.target.value as HashAlg)}>
                <option value="SHA-256">SHA-256</option>
                <option value="SHA-384">SHA-384</option>
                <option value="SHA-512">SHA-512</option>
              </ToolSelect>
            </ToolField>
          )}
        </div>

        <p className="mt-3 text-xs text-[var(--pt-ink-muted)]">{c.privacyNote}</p>

        {error && (
          <div className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
            {error === 'ed25519_unsupported' ? c.ed25519Unsupported : error}
          </div>
        )}

        {bundle && (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={c.statAlgo} value={bundle.detail} />
            <StatTile label={c.statMode} value={isEncryption ? c.modeEncrypt : c.modeSign} />
            <StatTile label={c.statTime} value={`${bundle.generatedMs} ms`} />
            <StatTile label={c.statFingerprint} value={bundle.fingerprintB64.slice(0, 22) + '…'} sub={bundle.fingerprintHex.slice(0, 23)} />
          </div>
        )}
      </ToolPanel>

      {bundle && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={keyFormat === 'pem' ? 'primary' : 'ghost'}
              onClick={() => setKeyFormat('pem')}
            >
              {c.keyFormatPem}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={keyFormat === 'jwk' ? 'primary' : 'ghost'}
              onClick={() => setKeyFormat('jwk')}
            >
              {c.keyFormatJwk}
            </ToolButton>
            <ToolBadge tone="neutral">{bundle.fingerprintB64}</ToolBadge>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <ToolPanel
              title={c.publicKey}
              actions={
                <div className="flex items-center gap-1.5">
                  <CopyButton value={keyFormat === 'pem' ? bundle.publicPem : bundle.publicJwk} />
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      downloadText(
                        keyFormat === 'pem' ? 'public.pem' : 'public.jwk.json',
                        keyFormat === 'pem' ? bundle.publicPem : bundle.publicJwk,
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    {keyFormat === 'pem' ? c.downloadPem : c.downloadJwk}
                  </ToolButton>
                </div>
              }
            >
              <CodeOutput
                value={keyFormat === 'pem' ? bundle.publicPem : bundle.publicJwk}
                copyable={false}
                className="max-h-72 overflow-auto"
              />
            </ToolPanel>

            <ToolPanel
              title={c.privateKey}
              actions={
                <div className="flex items-center gap-1.5">
                  <CopyButton value={keyFormat === 'pem' ? bundle.privatePem : bundle.privateJwk} />
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      downloadText(
                        keyFormat === 'pem' ? 'private.pem' : 'private.jwk.json',
                        keyFormat === 'pem' ? bundle.privatePem : bundle.privateJwk,
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    {keyFormat === 'pem' ? c.downloadPem : c.downloadJwk}
                  </ToolButton>
                </div>
              }
            >
              <CodeOutput
                value={keyFormat === 'pem' ? bundle.privatePem : bundle.privateJwk}
                copyable={false}
                className="max-h-72 overflow-auto"
              />
            </ToolPanel>
          </div>

          <ToolPanel
            eyebrow={isEncryption ? c.encryptEyebrow : c.signEyebrow}
            title={isEncryption ? c.encryptTitle : c.signTitle}
            actions={
              <div className="flex items-center gap-2">
                <ToolSelect
                  value={encoding}
                  onChange={(e) => setEncoding(e.target.value as OutputEncoding)}
                  aria-label={c.encodingLabel}
                  className="py-1 text-xs"
                >
                  <option value="base64">Base64</option>
                  <option value="hex">Hex</option>
                </ToolSelect>
              </div>
            }
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <ToolField
                  label={c.messageLabel}
                  actions={
                    <div className="flex items-center gap-1.5">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setMessage(SAMPLE_MESSAGE)
                          setVerifyResult('idle')
                        }}
                      >
                        {c.sampleBtn}
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setMessage('')
                          setSignatureOrCipher('')
                          setVerifyResult('idle')
                          setDecryptedText('')
                          setActionError(null)
                        }}
                      >
                        {c.clearBtn}
                      </ToolButton>
                    </div>
                  }
                >
                  <ToolTextarea
                    rows={5}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value)
                      setVerifyResult('idle')
                    }}
                    placeholder={SAMPLE_MESSAGE}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                <div className="flex flex-wrap gap-2">
                  {isEncryption ? (
                    <>
                      <ToolButton
                        variant="primary"
                        size="sm"
                        disabled={actionsDisabled}
                        onClick={() => void handleEncrypt()}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {c.encryptBtn}
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        disabled={actionsDisabled || !signatureOrCipher.trim()}
                        onClick={() => void handleDecrypt()}
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        {c.decryptBtn}
                      </ToolButton>
                    </>
                  ) : (
                    <>
                      <ToolButton
                        variant="primary"
                        size="sm"
                        disabled={actionsDisabled}
                        onClick={() => void handleSign()}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {c.signBtn}
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        disabled={actionsDisabled || !signatureOrCipher.trim()}
                        onClick={() => void handleVerify()}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {c.verifyBtn}
                      </ToolButton>
                    </>
                  )}
                </div>

                {!isEncryption && (
                  <ToolField label={c.useCustomPubPem}>
                    <ToolTextarea
                      rows={3}
                      value={overridePublicPem}
                      onChange={(e) => setOverridePublicPem(e.target.value)}
                      placeholder="-----BEGIN PUBLIC KEY-----"
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                )}
              </div>

              <div className="space-y-3">
                <ToolField
                  label={isEncryption ? c.ciphertextLabel : c.signatureLabel}
                  actions={<CopyButton value={signatureOrCipher} />}
                >
                  <ToolTextarea
                    rows={5}
                    value={signatureOrCipher}
                    onChange={(e) => {
                      setSignatureOrCipher(e.target.value)
                      setVerifyResult('idle')
                    }}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                {verifyResult !== 'idle' && (
                  <div
                    className={
                      verifyResult === 'valid'
                        ? 'flex items-center gap-2 border border-[var(--pt-success)] bg-[var(--pt-success)]/12 p-3 text-xs font-medium text-[var(--pt-success)]'
                        : 'flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/12 p-3 text-xs font-medium text-[var(--pt-danger)]'
                    }
                  >
                    {verifyResult === 'valid' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{verifyResult === 'valid' ? c.verifyValid : c.verifyInvalid}</span>
                  </div>
                )}

                {decryptedText && (
                  <ToolField label={c.decryptedLabel}>
                    <CodeOutput value={decryptedText} />
                  </ToolField>
                )}

                {actionError && (
                  <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-2.5 text-xs text-[var(--pt-danger)]">
                    {actionError}
                  </div>
                )}
              </div>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
