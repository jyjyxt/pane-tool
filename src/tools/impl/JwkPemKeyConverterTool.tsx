import {
  ArrowLeftRight,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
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

type SampleKind = 'ec-p256' | 'ec-p384' | 'rsa-2048' | 'ed25519'

interface ExtendedJwk extends JsonWebKey {
  kid?: string
}

interface ConvertedKeyResult {
  kty: string
  detail: string
  suggestedAlg: string
  isPrivate: boolean
  publicPem: string
  privatePem?: string
  publicJwk: ExtendedJwk
  privateJwk?: ExtendedJwk
  jwksJson: string
  canonicalThumbprintInput: string
  thumbprintSha256: string
  thumbprintSha384: string
  thumbprintSha512: string
  thumbprintSha256Hex: string
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '')
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const norm = b64u.replaceAll('-', '+').replaceAll('_', '/')
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4))
  return base64ToBytes(norm + pad)
}

function derToPem(der: ArrayBuffer, label: 'PUBLIC KEY' | 'PRIVATE KEY'): string {
  const b64 = bytesToBase64(new Uint8Array(der))
  const lines = b64.match(/.{1,64}/g) ?? []
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

function parsePem(input: string): { label: string; der: Uint8Array } | null {
  const match = input.match(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/)
  if (!match) return null
  return {
    label: match[1].trim(),
    der: base64ToBytes(match[2]),
  }
}

/**
 * RFC 7638 canonical JSON representation for JWK thumbprint computation.
 * Members are strictly lexicographically sorted per key type.
 */
function buildRfc7638CanonicalJson(jwk: JsonWebKey): string {
  if (jwk.kty === 'RSA') {
    return JSON.stringify({ e: jwk.e, kty: 'RSA', n: jwk.n })
  }
  if (jwk.kty === 'EC') {
    return JSON.stringify({ crv: jwk.crv, kty: 'EC', x: jwk.x, y: jwk.y })
  }
  if (jwk.kty === 'OKP') {
    return JSON.stringify({ crv: jwk.crv, kty: 'OKP', x: jwk.x })
  }
  if (jwk.kty === 'oct') {
    return JSON.stringify({ k: jwk.k, kty: 'oct' })
  }
  throw new Error(`Unsupported JWK kty "${String(jwk.kty)}" for RFC 7638 thumbprint`)
}

function stripPrivateJwkFields(jwk: ExtendedJwk): ExtendedJwk {
  const pub: Record<string, unknown> = {}
  const publicKeys = ['kty', 'crv', 'x', 'y', 'n', 'e', 'use', 'alg', 'kid', 'x5c', 'x5t', 'x5t#S256']
  for (const k of publicKeys) {
    const val = (jwk as Record<string, unknown>)[k]
    if (val !== undefined) pub[k] = val
  }
  return pub as ExtendedJwk
}

function guessAlg(jwk: JsonWebKey): string {
  if (jwk.alg) return jwk.alg
  if (jwk.kty === 'RSA') return jwk.use === 'enc' ? 'RSA-OAEP-256' : 'RS256'
  if (jwk.kty === 'EC') {
    if (jwk.use === 'enc') return 'ECDH-ES'
    if (jwk.crv === 'P-384') return 'ES384'
    if (jwk.crv === 'P-521') return 'ES512'
    return 'ES256'
  }
  if (jwk.kty === 'OKP') return 'EdDSA'
  return 'HS256'
}

function inferUseFromAlg(alg?: string): 'sig' | 'enc' {
  if (!alg) return 'sig'
  if (
    alg === 'RSA1_5' ||
    alg === 'dir' ||
    alg.startsWith('RSA-OAEP') ||
    alg.startsWith('ECDH-ES') ||
    alg.startsWith('PBES2-') ||
    /^A(128|192|256)(KW|GCMKW|GCM|CBC-HS)/.test(alg)
  ) {
    return 'enc'
  }
  return 'sig'
}

function describeKey(jwk: JsonWebKey): string {
  if (jwk.kty === 'RSA' && jwk.n) {
    const bits = base64UrlToBytes(jwk.n).length * 8
    return `RSA-${bits}`
  }
  if (jwk.kty === 'EC') {
    return `EC ${jwk.crv ?? 'P-256'}`
  }
  if (jwk.kty === 'OKP') {
    return `OKP ${jwk.crv ?? 'Ed25519'}`
  }
  return jwk.kty ?? 'Unknown'
}

function getImportCandidatesForJwk(jwk: JsonWebKey, isPrivate: boolean): Array<{
  alg: AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams
  usages: KeyUsage[]
}> {
  if (jwk.kty === 'RSA') {
    const hash = jwk.alg?.includes('512')
      ? 'SHA-512'
      : jwk.alg?.includes('384')
        ? 'SHA-384'
        : jwk.alg === 'RSA-OAEP'
          ? 'SHA-1'
          : 'SHA-256'
    return [
      { alg: { name: 'RSASSA-PKCS1-v1_5', hash }, usages: isPrivate ? ['sign'] : ['verify'] },
      { alg: { name: 'RSA-PSS', hash }, usages: isPrivate ? ['sign'] : ['verify'] },
      { alg: { name: 'RSA-OAEP', hash }, usages: isPrivate ? ['decrypt'] : ['encrypt'] },
      { alg: { name: 'RSA-OAEP', hash: 'SHA-1' }, usages: isPrivate ? ['decrypt'] : ['encrypt'] },
    ]
  }
  if (jwk.kty === 'EC') {
    const namedCurve = jwk.crv ?? 'P-256'
    return [
      { alg: { name: 'ECDSA', namedCurve }, usages: isPrivate ? ['sign'] : ['verify'] },
      { alg: { name: 'ECDH', namedCurve }, usages: isPrivate ? ['deriveBits'] : [] },
    ]
  }
  if (jwk.kty === 'OKP' && jwk.crv === 'Ed25519') {
    return [{ alg: { name: 'Ed25519' }, usages: isPrivate ? ['sign'] : ['verify'] }]
  }
  return []
}

async function importPemKey(
  der: Uint8Array,
  isPrivate: boolean,
): Promise<{ key: CryptoKey; alg: AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams }> {
  const format = isPrivate ? 'pkcs8' : 'spki'
  const attempts: Array<{
    alg: AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams
    usages: KeyUsage[]
  }> = [
    { alg: { name: 'ECDSA', namedCurve: 'P-256' }, usages: isPrivate ? ['sign'] : ['verify'] },
    { alg: { name: 'ECDSA', namedCurve: 'P-384' }, usages: isPrivate ? ['sign'] : ['verify'] },
    { alg: { name: 'ECDSA', namedCurve: 'P-521' }, usages: isPrivate ? ['sign'] : ['verify'] },
    { alg: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, usages: isPrivate ? ['sign'] : ['verify'] },
    { alg: { name: 'Ed25519' }, usages: isPrivate ? ['sign'] : ['verify'] },
  ]

  const copyBuf = new Uint8Array(der).buffer
  for (const cand of attempts) {
    try {
      const key = await crypto.subtle.importKey(format, copyBuf, cand.alg, true, cand.usages)
      return { key, alg: cand.alg }
    } catch {
      // Try next algorithm
    }
  }
  throw new Error(
    'Unable to import PEM key. Supported formats: PKCS#8 Private Key and SPKI Public Key for RSA, EC (P-256/384/521), or Ed25519.',
  )
}

async function computeThumbprints(canonicalJson: string): Promise<{
  sha256: string
  sha384: string
  sha512: string
  sha256Hex: string
}> {
  const data = new TextEncoder().encode(canonicalJson)
  const [h256, h384, h512] = await Promise.all([
    crypto.subtle.digest('SHA-256', data),
    crypto.subtle.digest('SHA-384', data),
    crypto.subtle.digest('SHA-512', data),
  ])
  const b256 = new Uint8Array(h256)
  return {
    sha256: bytesToBase64Url(b256),
    sha384: bytesToBase64Url(new Uint8Array(h384)),
    sha512: bytesToBase64Url(new Uint8Array(h512)),
    sha256Hex: bytesToHex(b256),
  }
}

async function convertAnyKeyInput(
  rawInput: string,
  opts: {
    selectedJwksIndex: number
    includeKid: boolean
    includeUseAlg: boolean
  },
): Promise<{
  result: ConvertedKeyResult
  jwksList?: Array<{ idx: number; label: string }>
}> {
  const trimmed = rawInput.trim()
  if (!trimmed) throw new Error('Empty input')

  let publicJwk: ExtendedJwk
  let privateJwk: ExtendedJwk | undefined
  let publicPem = ''
  let privatePem: string | undefined
  let jwksList: Array<{ idx: number; label: string }> | undefined

  if (trimmed.includes('-----BEGIN')) {
    const parsed = parsePem(trimmed)
    if (!parsed) throw new Error('Malformed PEM block. Check BEGIN/END headers.')
    if (parsed.label === 'RSA PUBLIC KEY' || parsed.label === 'RSA PRIVATE KEY' || parsed.label === 'EC PRIVATE KEY') {
      throw new Error(
        `Detected legacy ${parsed.label} (PKCS#1 / SEC1). Convert to SPKI ("BEGIN PUBLIC KEY") or PKCS#8 ("BEGIN PRIVATE KEY") first, e.g. via openssl pkcs8 -topk8 -nocrypt.`,
      )
    }

    const isPrivate = parsed.label.includes('PRIVATE')
    const { key, alg } = await importPemKey(parsed.der, isPrivate)
    const exportedJwk = await crypto.subtle.exportKey('jwk', key)

    if (isPrivate) {
      privateJwk = { ...exportedJwk }
      delete privateJwk.ext
      delete privateJwk.key_ops
      privatePem = derToPem(await crypto.subtle.exportKey('pkcs8', key), 'PRIVATE KEY')

      // Derive public key by importing stripped public JWK
      const strippedPub = stripPrivateJwkFields(privateJwk)
      const pubCandidates = getImportCandidatesForJwk(strippedPub, false)
      const pubKey = await crypto.subtle.importKey(
        'jwk',
        strippedPub,
        pubCandidates[0]?.alg ?? alg,
        true,
        pubCandidates[0]?.usages ?? ['verify'],
      )
      publicPem = derToPem(await crypto.subtle.exportKey('spki', pubKey), 'PUBLIC KEY')
      publicJwk = stripPrivateJwkFields(await crypto.subtle.exportKey('jwk', pubKey))
    } else {
      publicJwk = stripPrivateJwkFields(exportedJwk)
      publicPem = derToPem(await crypto.subtle.exportKey('spki', key), 'PUBLIC KEY')
    }
  } else {
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(trimmed)
    } catch {
      throw new Error('Input is neither valid PEM nor valid JSON (JWK / JWKS).')
    }

    let targetJwk: ExtendedJwk
    if (
      parsedJson &&
      typeof parsedJson === 'object' &&
      'keys' in parsedJson &&
      Array.isArray((parsedJson as { keys: unknown[] }).keys)
    ) {
      const keys = (parsedJson as { keys: ExtendedJwk[] }).keys
      if (keys.length === 0) throw new Error('JWKS "keys" array is empty.')
      jwksList = keys.map((k, idx) => ({
        idx,
        label: `#${idx + 1} · ${describeKey(k)}${k.kid ? ` (${k.kid})` : ''}${k.alg ? ` [${k.alg}]` : ''}`,
      }))
      const safeIdx = Math.max(0, Math.min(keys.length - 1, opts.selectedJwksIndex))
      targetJwk = keys[safeIdx]
    } else if (parsedJson && typeof parsedJson === 'object' && 'kty' in parsedJson) {
      targetJwk = parsedJson as ExtendedJwk
    } else {
      throw new Error('JSON must be a JWK object with "kty" or a JWKS object with "keys": [...].')
    }

    const isPrivate = Boolean(targetJwk.d)
    const strippedPub = stripPrivateJwkFields(targetJwk)

    if (isPrivate) {
      const privCands = getImportCandidatesForJwk(targetJwk, true)
      let importedPriv: CryptoKey | null = null
      for (const cand of privCands) {
        try {
          const cleanPriv = { ...targetJwk }
          delete cleanPriv.key_ops
          delete cleanPriv.ext
          delete cleanPriv.alg
          delete cleanPriv.use
          importedPriv = await crypto.subtle.importKey('jwk', cleanPriv, cand.alg, true, cand.usages)
          break
        } catch {
          // continue
        }
      }
      if (!importedPriv) throw new Error(`Could not import private ${targetJwk.kty} JWK via Web Crypto.`)
      privatePem = derToPem(await crypto.subtle.exportKey('pkcs8', importedPriv), 'PRIVATE KEY')
      privateJwk = { ...targetJwk }
      delete privateJwk.ext
      delete privateJwk.key_ops
    }

    const pubCands = getImportCandidatesForJwk(strippedPub, false)
    let importedPub: CryptoKey | null = null
    for (const cand of pubCands) {
      try {
        const cleanPub = { ...strippedPub }
        delete cleanPub.key_ops
        delete cleanPub.ext
        delete cleanPub.alg
        delete cleanPub.use
        importedPub = await crypto.subtle.importKey('jwk', cleanPub, cand.alg, true, cand.usages)
        break
      } catch {
        // continue
      }
    }
    if (!importedPub) throw new Error(`Could not import public ${targetJwk.kty} JWK via Web Crypto.`)
    publicPem = derToPem(await crypto.subtle.exportKey('spki', importedPub), 'PUBLIC KEY')
    publicJwk = { ...strippedPub }
  }

  const canonical = buildRfc7638CanonicalJson(publicJwk)
  const tp = await computeThumbprints(canonical)
  const suggestedAlg = guessAlg(publicJwk)

  const decoratedPublicJwk: ExtendedJwk = { ...publicJwk }
  if (opts.includeUseAlg) {
    if (!decoratedPublicJwk.use) {
      decoratedPublicJwk.use = inferUseFromAlg(decoratedPublicJwk.alg ?? suggestedAlg)
    }
    if (!decoratedPublicJwk.alg) decoratedPublicJwk.alg = suggestedAlg
  }
  if (opts.includeKid && !decoratedPublicJwk.kid) {
    decoratedPublicJwk.kid = tp.sha256
  }

  let decoratedPrivateJwk: ExtendedJwk | undefined
  if (privateJwk) {
    decoratedPrivateJwk = { ...privateJwk }
    if (opts.includeUseAlg) {
      if (!decoratedPrivateJwk.use) {
        decoratedPrivateJwk.use = inferUseFromAlg(decoratedPrivateJwk.alg ?? suggestedAlg)
      }
      if (!decoratedPrivateJwk.alg) decoratedPrivateJwk.alg = suggestedAlg
    }
    if (opts.includeKid && !decoratedPrivateJwk.kid) {
      decoratedPrivateJwk.kid = tp.sha256
    }
  }

  return {
    jwksList,
    result: {
      kty: publicJwk.kty ?? 'Unknown',
      detail: describeKey(publicJwk),
      suggestedAlg,
      isPrivate: Boolean(privatePem),
      publicPem,
      privatePem,
      publicJwk: decoratedPublicJwk,
      privateJwk: decoratedPrivateJwk,
      jwksJson: JSON.stringify({ keys: [decoratedPublicJwk] }, null, 2),
      canonicalThumbprintInput: canonical,
      thumbprintSha256: tp.sha256,
      thumbprintSha384: tp.sha384,
      thumbprintSha512: tp.sha512,
      thumbprintSha256Hex: tp.sha256Hex,
    },
  }
}

interface CopyBundle {
  genTitle: string
  genEyebrow: string
  genLabels: Record<SampleKind, string>
  inputTitle: string
  inputEyebrow: string
  inputPlaceholder: string
  jwksPickLabel: string
  includeKidLabel: string
  includeUseAlgLabel: string
  statKeyType: string
  statVisibility: string
  statAlg: string
  statKid: string
  privateTag: string
  publicTag: string
  pemTitle: string
  pemEyebrow: string
  pubPemLabel: string
  privPemLabel: string
  jwkTitle: string
  jwkEyebrow: string
  pubJwkLabel: string
  privJwkLabel: string
  jwksLabel: string
  thumbTitle: string
  thumbEyebrow: string
  canonicalLabel: string
  downloadBtn: string
  generatingMsg: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    genTitle: 'Generate Sample Keypair Locally (Web Crypto)',
    genEyebrow: 'INSTANT TEST KEYS · 100% CLIENT-SIDE',
    genLabels: {
      'ec-p256': 'EC P-256 (ES256)',
      'ec-p384': 'EC P-384 (ES384)',
      'rsa-2048': 'RSA-2048 (RS256)',
      ed25519: 'Ed25519 (EdDSA)',
    },
    inputTitle: 'Input Key (JWK, JWKS JSON, or PEM SPKI / PKCS#8)',
    inputEyebrow: 'AUTO-DETECTS FORMAT · DERIVES PUBLIC KEY FROM PRIVATE KEY',
    inputPlaceholder:
      'Paste a JWK object, a .well-known/jwks.json document, or a -----BEGIN PUBLIC/PRIVATE KEY----- PEM block...',
    jwksPickLabel: 'Select Key From JWKS',
    includeKidLabel: 'Auto-fill "kid" with RFC 7638 SHA-256 Thumbprint',
    includeUseAlgLabel: 'Include "use": "sig" & "alg"',
    statKeyType: 'Key Type',
    statVisibility: 'Material',
    statAlg: 'Suggested alg',
    statKid: 'RFC 7638 kid (SHA-256)',
    privateTag: 'Private + Public',
    publicTag: 'Public Only',
    pemTitle: 'PEM Output (SPKI & PKCS#8)',
    pemEyebrow: 'READY FOR OPENSSL, NODE.JS, GO, NGINX & KUBERNETES',
    pubPemLabel: 'Public Key (SPKI PEM)',
    privPemLabel: 'Private Key (PKCS#8 PEM)',
    jwkTitle: 'JWK & JWKS Output (RFC 7517)',
    jwkEyebrow: 'READY FOR OIDC, AUTH0, CLERK, FIREBASE & JWT VERIFICATION',
    pubJwkLabel: 'Public JWK',
    privJwkLabel: 'Private JWK',
    jwksLabel: 'JWKS Endpoint Format (.well-known/jwks.json)',
    thumbTitle: 'RFC 7638 JWK Thumbprints',
    thumbEyebrow: 'CANONICAL LEXICOGRAPHIC HASH FOR STABLE KEY IDs (kid)',
    canonicalLabel: 'Canonical RFC 7638 Input JSON',
    downloadBtn: 'Download',
    generatingMsg: 'Generating keypair locally…',
  },
  'zh-CN': {
    genTitle: '本地生成测试密钥对（Web Crypto API）',
    genEyebrow: '一键生成并双向互转 · 私钥永不离开浏览器',
    genLabels: {
      'ec-p256': 'EC P-256 (ES256)',
      'ec-p384': 'EC P-384 (ES384)',
      'rsa-2048': 'RSA-2048 (RS256)',
      ed25519: 'Ed25519 (EdDSA)',
    },
    inputTitle: '输入密钥（JWK、JWKS JSON 或 PEM 公钥 / 私钥）',
    inputEyebrow: '自动识别格式 · 输入私钥时自动派生对应公钥',
    inputPlaceholder:
      '粘贴单个 JWK、.well-known/jwks.json 完整集合，或 -----BEGIN PUBLIC/PRIVATE KEY----- PEM 文本…',
    jwksPickLabel: '选择 JWKS 中的目标密钥',
    includeKidLabel: '自动以 RFC 7638 SHA-256 指纹填充 kid',
    includeUseAlgLabel: '补充 "use": "sig" 与 "alg" 字段',
    statKeyType: '密钥类型',
    statVisibility: '包含内容',
    statAlg: '推荐算法 (alg)',
    statKid: 'RFC 7638 kid 指纹',
    privateTag: '私钥 + 公钥',
    publicTag: '仅公钥',
    pemTitle: 'PEM 输出（SPKI 公钥 / PKCS#8 私钥）',
    pemEyebrow: '可直接用于 OpenSSL、Node.js、Go、Python 与 K8s',
    pubPemLabel: '公钥 (SPKI PEM)',
    privPemLabel: '私钥 (PKCS#8 PEM)',
    jwkTitle: 'JWK 与 JWKS 输出（RFC 7517）',
    jwkEyebrow: '适配 OIDC、Auth0、Cognito、Firebase 与 JWT 验签',
    pubJwkLabel: '公钥 JWK',
    privJwkLabel: '私钥 JWK',
    jwksLabel: '标准 JWKS 端点格式 (.well-known/jwks.json)',
    thumbTitle: 'RFC 7638 JWK 指纹 (Thumbprint)',
    thumbEyebrow: '按规范字典序序列化后计算 SHA-256 / 384 / 512 唯一标识',
    canonicalLabel: 'RFC 7638 规范化 JSON 原文',
    downloadBtn: '下载',
    generatingMsg: '正在本地生成密钥对…',
  },
  ja: {
    genTitle: 'サンプル鍵ペアをローカル生成（Web Crypto）',
    genEyebrow: '100% クライアント完結 · 秘密鍵は外部送信されません',
    genLabels: {
      'ec-p256': 'EC P-256 (ES256)',
      'ec-p384': 'EC P-384 (ES384)',
      'rsa-2048': 'RSA-2048 (RS256)',
      ed25519: 'Ed25519 (EdDSA)',
    },
    inputTitle: '鍵入力（JWK / JWKS JSON または PEM SPKI / PKCS#8）',
    inputEyebrow: '形式を自動判定 · 秘密鍵から公開鍵も自動導出',
    inputPlaceholder:
      'JWK、.well-known/jwks.json、または -----BEGIN PUBLIC/PRIVATE KEY----- PEM を貼り付け…',
    jwksPickLabel: 'JWKS 内の鍵を選択',
    includeKidLabel: 'RFC 7638 SHA-256 サムプリントを kid に自動付与',
    includeUseAlgLabel: '"use": "sig" と "alg" を含める',
    statKeyType: '鍵タイプ',
    statVisibility: '種別',
    statAlg: '推奨 alg',
    statKid: 'RFC 7638 kid (SHA-256)',
    privateTag: '秘密鍵 + 公開鍵',
    publicTag: '公開鍵のみ',
    pemTitle: 'PEM 出力（SPKI / PKCS#8）',
    pemEyebrow: 'OpenSSL・Node.js・Go・Kubernetes で利用可能',
    pubPemLabel: '公開鍵 (SPKI PEM)',
    privPemLabel: '秘密鍵 (PKCS#8 PEM)',
    jwkTitle: 'JWK & JWKS 出力（RFC 7517）',
    jwkEyebrow: 'OIDC・Auth0・Cognito・JWT 検証に対応',
    pubJwkLabel: '公開 JWK',
    privJwkLabel: '秘密 JWK',
    jwksLabel: 'JWKS エンドポイント形式 (.well-known/jwks.json)',
    thumbTitle: 'RFC 7638 JWK サムプリント',
    thumbEyebrow: '正規化 JSON から算出する一意の鍵識別子 (kid)',
    canonicalLabel: 'RFC 7638 正規化 JSON',
    downloadBtn: '保存',
    generatingMsg: '鍵ペアをローカル生成中…',
  },
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function JwkPemKeyConverterTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [includeKid, setIncludeKid] = useState(true)
  const [includeUseAlg, setIncludeUseAlg] = useState(true)
  const [selectedJwksIndex, setSelectedJwksIndex] = useState(0)
  const [jwksList, setJwksList] = useState<Array<{ idx: number; label: string }> | undefined>()
  const [result, setResult] = useState<ConvertedKeyResult | null>(null)
  const [error, setError] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)

  const handleGenerateSample = useCallback(async (kind: SampleKind) => {
    setIsGenerating(true)
    setError('')
    try {
      let keyPair: CryptoKeyPair
      if (kind === 'rsa-2048') {
        keyPair = (await crypto.subtle.generateKey(
          {
            name: 'RSASSA-PKCS1-v1_5',
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: 'SHA-256',
          },
          true,
          ['sign', 'verify'],
        )) as CryptoKeyPair
      } else if (kind === 'ec-p384') {
        keyPair = (await crypto.subtle.generateKey(
          { name: 'ECDSA', namedCurve: 'P-384' },
          true,
          ['sign', 'verify'],
        )) as CryptoKeyPair
      } else if (kind === 'ed25519') {
        keyPair = (await crypto.subtle.generateKey(
          { name: 'Ed25519' },
          true,
          ['sign', 'verify'],
        )) as CryptoKeyPair
      } else {
        keyPair = (await crypto.subtle.generateKey(
          { name: 'ECDSA', namedCurve: 'P-256' },
          true,
          ['sign', 'verify'],
        )) as CryptoKeyPair
      }
      const pkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)
      setSelectedJwksIndex(0)
      setInput(derToPem(pkcs8, 'PRIVATE KEY'))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsGenerating(false)
    }
  }, [])

  // Generate an instant default EC P-256 key on client mount so workspace is immediately live
  useEffect(() => {
    if (typeof window !== 'undefined' && !input) {
      void handleGenerateSample('ec-p256')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!input.trim()) {
      setResult(null)
      setJwksList(undefined)
      setError('')
      return
    }
    let cancelled = false
    void convertAnyKeyInput(input, {
      selectedJwksIndex,
      includeKid,
      includeUseAlg,
    })
      .then((res) => {
        if (cancelled) return
        setResult(res.result)
        setJwksList(res.jwksList)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setResult(null)
        setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [input, includeKid, includeUseAlg, selectedJwksIndex])

  return (
    <div className="space-y-4">
      <ToolPanel title={copy.genTitle} eyebrow={copy.genEyebrow}>
        <div className="flex flex-wrap items-center gap-2">
          {(['ec-p256', 'ec-p384', 'rsa-2048', 'ed25519'] as SampleKind[]).map((kind) => (
            <ToolButton
              key={kind}
              variant="secondary"
              size="sm"
              disabled={isGenerating}
              onClick={() => void handleGenerateSample(kind)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.genLabels[kind]}</span>
            </ToolButton>
          ))}
          {isGenerating && (
            <span className="text-xs text-[var(--pt-accent)]">{copy.generatingMsg}</span>
          )}
        </div>
      </ToolPanel>

      <ToolPanel title={copy.inputTitle} eyebrow={copy.inputEyebrow}>
        <div className="space-y-3">
          <ToolTextarea
            rows={7}
            value={input}
            onChange={(e) => {
              setSelectedJwksIndex(0)
              setInput(e.target.value)
            }}
            placeholder={copy.inputPlaceholder}
            className="pt-mono text-xs"
            spellCheck={false}
          />

          <div className="flex flex-wrap items-center gap-4">
            <ToolToggle checked={includeKid} onChange={setIncludeKid} label={copy.includeKidLabel} />
            <ToolToggle
              checked={includeUseAlg}
              onChange={setIncludeUseAlg}
              label={copy.includeUseAlgLabel}
            />
          </div>

          {jwksList && jwksList.length > 1 && (
            <ToolField label={copy.jwksPickLabel}>
              <ToolSelect
                value={String(selectedJwksIndex)}
                onChange={(e) => setSelectedJwksIndex(Number(e.target.value))}
              >
                {jwksList.map((k) => (
                  <option key={k.idx} value={String(k.idx)}>
                    {k.label}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          )}

          {error && (
            <div className="rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}
        </div>
      </ToolPanel>

      {result && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statKeyType} value={result.detail} sub={`kty: ${result.kty}`} />
            <StatTile
              label={copy.statVisibility}
              value={result.isPrivate ? copy.privateTag : copy.publicTag}
            />
            <StatTile label={copy.statAlg} value={result.suggestedAlg} />
            <StatTile
              label={copy.statKid}
              value={`${result.thumbprintSha256.slice(0, 12)}…`}
              sub="Base64URL"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel title={copy.pemTitle} eyebrow={copy.pemEyebrow}>
              <div className="space-y-4">
                <ToolField
                  label={copy.pubPemLabel}
                  actions={
                    <div className="flex items-center gap-1.5">
                      <ToolBadge tone="success">
                        <Unlock className="h-3 w-3" />
                        SPKI
                      </ToolBadge>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => downloadText('public-key.pem', result.publicPem)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadBtn}</span>
                      </ToolButton>
                    </div>
                  }
                >
                  <CodeOutput value={result.publicPem} />
                </ToolField>

                {result.privatePem && (
                  <ToolField
                    label={copy.privPemLabel}
                    actions={
                      <div className="flex items-center gap-1.5">
                        <ToolBadge tone="danger">
                          <Lock className="h-3 w-3" />
                          PKCS#8
                        </ToolBadge>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => downloadText('private-key.pem', result.privatePem!)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadBtn}</span>
                        </ToolButton>
                      </div>
                    }
                  >
                    <CodeOutput value={result.privatePem} />
                  </ToolField>
                )}
              </div>
            </ToolPanel>

            <ToolPanel title={copy.jwkTitle} eyebrow={copy.jwkEyebrow}>
              <div className="space-y-4">
                <ToolField
                  label={copy.pubJwkLabel}
                  actions={
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        downloadText('public-jwk.json', JSON.stringify(result.publicJwk, null, 2))
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadBtn}</span>
                    </ToolButton>
                  }
                >
                  <CodeOutput value={JSON.stringify(result.publicJwk, null, 2)} />
                </ToolField>

                {result.privateJwk && (
                  <ToolField
                    label={copy.privJwkLabel}
                    actions={
                      <ToolBadge tone="danger">
                        <KeyRound className="h-3 w-3" />
                        PRIVATE
                      </ToolBadge>
                    }
                  >
                    <CodeOutput value={JSON.stringify(result.privateJwk, null, 2)} />
                  </ToolField>
                )}

                <ToolField
                  label={copy.jwksLabel}
                  actions={
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => downloadText('jwks.json', result.jwksJson)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadBtn}</span>
                    </ToolButton>
                  }
                >
                  <CodeOutput value={result.jwksJson} />
                </ToolField>
              </div>
            </ToolPanel>
          </div>

          <ToolPanel title={copy.thumbTitle} eyebrow={copy.thumbEyebrow}>
            <div className="space-y-3">
              {[
                { label: 'SHA-256 (Base64URL · Standard kid)', value: result.thumbprintSha256 },
                { label: 'SHA-256 (Hex)', value: result.thumbprintSha256Hex },
                { label: 'SHA-384 (Base64URL)', value: result.thumbprintSha384 },
                { label: 'SHA-512 (Base64URL)', value: result.thumbprintSha512 },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="pt-label flex items-center gap-1.5">
                      <ShieldCheck className="h-3 w-3 text-[var(--pt-accent)]" />
                      <span>{row.label}</span>
                    </div>
                    <div className="pt-mono mt-0.5 break-all text-xs font-semibold text-[var(--pt-ink)]">
                      {row.value}
                    </div>
                  </div>
                  <CopyButton value={row.value} />
                </div>
              ))}

              <ToolField
                label={copy.canonicalLabel}
                actions={
                  <ToolBadge tone="neutral">
                    <ArrowLeftRight className="h-3 w-3" />
                    RFC 7638
                  </ToolBadge>
                }
              >
                <CodeOutput value={result.canonicalThumbprintInput} />
              </ToolField>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
