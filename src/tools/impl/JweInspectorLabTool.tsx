import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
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

type ModeTab = 'inspect' | 'encrypt'
type JweAlg = 'dir' | 'A128KW' | 'A256KW' | 'RSA-OAEP' | 'RSA-OAEP-256' | 'PBES2-HS256+A128KW'
type JweEnc = 'A256GCM' | 'A128GCM'
type SymKeyFormat = 'b64url' | 'hex' | 'jwk'

interface ParsedJwe {
  valid: boolean
  error?: string
  parts: [string, string, string, string, string] | null
  headerRaw: string
  headerObj: Record<string, unknown> | null
  ekBytes: Uint8Array
  ivBytes: Uint8Array
  ctBytes: Uint8Array
  tagBytes: Uint8Array
  warnings: string[]
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(out).set(bytes)
  return out
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i])
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(input: string): Uint8Array {
  if (!input) return new Uint8Array(0)
  if (!/^[A-Za-z0-9_-]*$/.test(input)) {
    throw new Error('Invalid Base64URL characters')
  }
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[\s,:-]|0x/gi, '')
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) {
    throw new Error('Invalid hex key string')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function parseSymmetricKey(raw: string, format: SymKeyFormat): Uint8Array {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Key is required')
  if (format === 'jwk' || trimmed.startsWith('{')) {
    const jwk = JSON.parse(trimmed) as { kty?: string; k?: string }
    if (jwk.kty !== 'oct' || !jwk.k) throw new Error('Expected symmetric JWK with kty="oct" and "k"')
    return base64UrlToBytes(jwk.k)
  }
  if (format === 'hex') return hexToBytes(trimmed)
  return base64UrlToBytes(trimmed)
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '')
  const bin = atob(body)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out.buffer
}

function arrayBufferToPem(buf: ArrayBuffer, label: string): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  const b64 = btoa(bin)
  const lines = b64.match(/.{1,64}/g)?.join('\n') ?? b64
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----`
}

function cekByteLength(enc: string): number {
  if (enc === 'A128GCM') return 16
  if (enc === 'A192GCM') return 24
  if (enc === 'A256GCM') return 32
  throw new Error(`Unsupported content encryption "enc": ${enc}`)
}

async function derivePbes2Kek(
  alg: string,
  passphrase: string,
  p2sBytes: Uint8Array,
  p2c: number,
): Promise<CryptoKey> {
  // RFC 7518 Section 4.8.1.1: Salt Input = UTF8(Alg) || 0x00 || p2s
  const algBytes = new TextEncoder().encode(alg)
  const salt = new Uint8Array(algBytes.length + 1 + p2sBytes.length)
  salt.set(algBytes, 0)
  salt[algBytes.length] = 0x00
  salt.set(p2sBytes, algBytes.length + 1)

  const hash = alg.includes('HS512') ? 'SHA-512' : alg.includes('HS384') ? 'SHA-384' : 'SHA-256'
  const keyBits = alg.endsWith('A256KW') ? 256 : alg.endsWith('A192KW') ? 192 : 128

  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: p2c,
      hash,
    },
    baseKey,
    { name: 'AES-KW', length: keyBits },
    false,
    ['wrapKey', 'unwrapKey'],
  )
}

async function importRsaKey(
  raw: string,
  alg: string,
  kind: 'public' | 'private',
): Promise<CryptoKey> {
  const hash = alg === 'RSA-OAEP' ? 'SHA-1' : 'SHA-256'
  const trimmed = raw.trim()
  const usage: KeyUsage[] = kind === 'public' ? ['encrypt'] : ['decrypt']
  if (trimmed.startsWith('{')) {
    const jwk = JSON.parse(trimmed) as JsonWebKey
    return crypto.subtle.importKey('jwk', jwk, { name: 'RSA-OAEP', hash }, false, usage)
  }
  const fmt = kind === 'public' ? 'spki' : 'pkcs8'
  return crypto.subtle.importKey(fmt, pemToArrayBuffer(trimmed), { name: 'RSA-OAEP', hash }, false, usage)
}

async function encryptCompactJwe(params: {
  alg: JweAlg
  enc: JweEnc
  payload: string
  extraHeaderJson: string
  symKeyRaw: string
  symKeyFormat: SymKeyFormat
  rsaPublicRaw: string
  passphrase: string
  p2c: number
}): Promise<{ compact: string; jsonSerialization: string }> {
  const { alg, enc, payload, extraHeaderJson, symKeyRaw, symKeyFormat, rsaPublicRaw, passphrase, p2c } = params
  let extraHeader: Record<string, unknown> = {}
  if (extraHeaderJson.trim()) {
    const parsed = JSON.parse(extraHeaderJson)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('Extra protected header must be a JSON object')
    }
    extraHeader = parsed as Record<string, unknown>
  }

  const header: Record<string, unknown> = { ...extraHeader, alg, enc }
  const cekLen = cekByteLength(enc)
  let cekBytes: Uint8Array
  let encryptedKeyBytes = new Uint8Array(0)

  if (alg === 'dir') {
    cekBytes = parseSymmetricKey(symKeyRaw, symKeyFormat)
    if (cekBytes.length !== cekLen) {
      throw new Error(`"dir" with ${enc} requires exactly ${cekLen} bytes (${cekLen * 8} bits), got ${cekBytes.length} bytes`)
    }
  } else {
    cekBytes = crypto.getRandomValues(new Uint8Array(cekLen))

    if (alg === 'A128KW' || alg === 'A256KW') {
      const kekBytes = parseSymmetricKey(symKeyRaw, symKeyFormat)
      const expectedKek = alg === 'A128KW' ? 16 : 32
      if (kekBytes.length !== expectedKek) {
        throw new Error(`${alg} requires a ${expectedKek}-byte (${expectedKek * 8}-bit) key, got ${kekBytes.length} bytes`)
      }
      const kek = await crypto.subtle.importKey('raw', toArrayBuffer(kekBytes), 'AES-KW', false, ['wrapKey'])
      const cekKey = await crypto.subtle.importKey('raw', toArrayBuffer(cekBytes), 'AES-GCM', true, ['encrypt'])
      const wrapped = await crypto.subtle.wrapKey('raw', cekKey, kek, 'AES-KW')
      encryptedKeyBytes = new Uint8Array(wrapped)
    } else if (alg === 'RSA-OAEP' || alg === 'RSA-OAEP-256') {
      const pubKey = await importRsaKey(rsaPublicRaw, alg, 'public')
      const encBuf = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pubKey, toArrayBuffer(cekBytes))
      encryptedKeyBytes = new Uint8Array(encBuf)
    } else if (alg === 'PBES2-HS256+A128KW') {
      if (!passphrase) throw new Error('Passphrase is required for PBES2')
      const p2sBytes = crypto.getRandomValues(new Uint8Array(16))
      const safeP2c = Math.max(1000, Math.min(600000, Math.round(p2c || 10000)))
      header.p2s = bytesToBase64Url(p2sBytes)
      header.p2c = safeP2c
      const kek = await derivePbes2Kek(alg, passphrase, p2sBytes, safeP2c)
      const cekKey = await crypto.subtle.importKey('raw', toArrayBuffer(cekBytes), 'AES-GCM', true, ['encrypt'])
      const wrapped = await crypto.subtle.wrapKey('raw', cekKey, kek, 'AES-KW')
      encryptedKeyBytes = new Uint8Array(wrapped)
    }
  }

  const protectedB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(header)))
  const aadBytes = new TextEncoder().encode(protectedB64)
  const ivBytes = crypto.getRandomValues(new Uint8Array(12))
  const plaintextBytes = new TextEncoder().encode(payload)

  const aesKey = await crypto.subtle.importKey('raw', toArrayBuffer(cekBytes), 'AES-GCM', false, ['encrypt'])
  const encryptedBuf = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(ivBytes),
      additionalData: toArrayBuffer(aadBytes),
      tagLength: 128,
    },
    aesKey,
    toArrayBuffer(plaintextBytes),
  )

  const combined = new Uint8Array(encryptedBuf)
  const ctBytes = combined.slice(0, combined.length - 16)
  const tagBytes = combined.slice(combined.length - 16)

  const ekB64 = bytesToBase64Url(encryptedKeyBytes)
  const ivB64 = bytesToBase64Url(ivBytes)
  const ctB64 = bytesToBase64Url(ctBytes)
  const tagB64 = bytesToBase64Url(tagBytes)

  const compact = `${protectedB64}.${ekB64}.${ivB64}.${ctB64}.${tagB64}`
  const jsonSerialization = JSON.stringify(
    {
      protected: protectedB64,
      encrypted_key: ekB64,
      iv: ivB64,
      ciphertext: ctB64,
      tag: tagB64,
    },
    null,
    2,
  )

  return { compact, jsonSerialization }
}

async function decryptCompactJwe(params: {
  parsed: ParsedJwe
  symKeyRaw: string
  symKeyFormat: SymKeyFormat
  rsaPrivateRaw: string
  passphrase: string
}): Promise<string> {
  const { parsed, symKeyRaw, symKeyFormat, rsaPrivateRaw, passphrase } = params
  if (!parsed.valid || !parsed.parts || !parsed.headerObj) {
    throw new Error(parsed.error || 'Invalid JWE structure')
  }

  const alg = String(parsed.headerObj.alg || '')
  const enc = String(parsed.headerObj.enc || '')
  const cekLen = cekByteLength(enc)
  let cekBytes: Uint8Array

  if (alg === 'dir') {
    cekBytes = parseSymmetricKey(symKeyRaw, symKeyFormat)
    if (cekBytes.length !== cekLen) {
      throw new Error(`Expected ${cekLen}-byte key for ${enc}, got ${cekBytes.length} bytes`)
    }
  } else if (alg === 'A128KW' || alg === 'A256KW') {
    const kekBytes = parseSymmetricKey(symKeyRaw, symKeyFormat)
    const kek = await crypto.subtle.importKey('raw', toArrayBuffer(kekBytes), 'AES-KW', false, ['unwrapKey'])
    const unwrappedKey = await crypto.subtle.unwrapKey(
      'raw',
      toArrayBuffer(parsed.ekBytes),
      kek,
      'AES-KW',
      { name: 'AES-GCM', length: cekLen * 8 },
      true,
      ['decrypt'],
    )
    cekBytes = new Uint8Array(await crypto.subtle.exportKey('raw', unwrappedKey))
  } else if (alg === 'RSA-OAEP' || alg === 'RSA-OAEP-256') {
    const privKey = await importRsaKey(rsaPrivateRaw, alg, 'private')
    const rawCek = await crypto.subtle.decrypt(
      { name: 'RSA-OAEP' },
      privKey,
      toArrayBuffer(parsed.ekBytes),
    )
    cekBytes = new Uint8Array(rawCek)
  } else if (alg.startsWith('PBES2-')) {
    const p2s = String(parsed.headerObj.p2s || '')
    const p2c = Number(parsed.headerObj.p2c || 0)
    if (!p2s || !Number.isFinite(p2c) || p2c < 1) {
      throw new Error('Missing or invalid p2s / p2c parameters in PBES2 header')
    }
    const kek = await derivePbes2Kek(alg, passphrase, base64UrlToBytes(p2s), p2c)
    const unwrappedKey = await crypto.subtle.unwrapKey(
      'raw',
      toArrayBuffer(parsed.ekBytes),
      kek,
      'AES-KW',
      { name: 'AES-GCM', length: cekLen * 8 },
      true,
      ['decrypt'],
    )
    cekBytes = new Uint8Array(await crypto.subtle.exportKey('raw', unwrappedKey))
  } else {
    throw new Error(`Algorithm "${alg}" is not supported for local decryption`)
  }

  const combined = new Uint8Array(parsed.ctBytes.length + parsed.tagBytes.length)
  combined.set(parsed.ctBytes, 0)
  combined.set(parsed.tagBytes, parsed.ctBytes.length)

  const aadBytes = new TextEncoder().encode(parsed.parts[0])
  const aesKey = await crypto.subtle.importKey('raw', toArrayBuffer(cekBytes), 'AES-GCM', false, ['decrypt'])
  const plainBuf = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(parsed.ivBytes),
      additionalData: toArrayBuffer(aadBytes),
      tagLength: 128,
    },
    aesKey,
    toArrayBuffer(combined),
  )

  return new TextDecoder().decode(plainBuf)
}

function parseJweCompact(raw: string): ParsedJwe {
  const trimmed = raw.trim()
  const empty: ParsedJwe = {
    valid: false,
    parts: null,
    headerRaw: '',
    headerObj: null,
    ekBytes: new Uint8Array(0),
    ivBytes: new Uint8Array(0),
    ctBytes: new Uint8Array(0),
    tagBytes: new Uint8Array(0),
    warnings: [],
  }
  if (!trimmed) return { ...empty, error: 'Paste a 5-part JWE token to inspect' }

  const segs = trimmed.split('.')
  if (segs.length !== 5) {
    return {
      ...empty,
      error: `Expected 5 dot-separated JWE segments, found ${segs.length} (JWS signed JWTs have 3 segments).`,
    }
  }

  try {
    const headerBytes = base64UrlToBytes(segs[0])
    const headerRaw = new TextDecoder().decode(headerBytes)
    const headerObj = JSON.parse(headerRaw) as Record<string, unknown>
    const ekBytes = base64UrlToBytes(segs[1])
    const ivBytes = base64UrlToBytes(segs[2])
    const ctBytes = base64UrlToBytes(segs[3])
    const tagBytes = base64UrlToBytes(segs[4])

    const warnings: string[] = []
    const alg = String(headerObj.alg || '')
    const enc = String(headerObj.enc || '')

    if (!alg) warnings.push('Missing required "alg" header parameter.')
    if (!enc) warnings.push('Missing required "enc" header parameter.')
    if (alg === 'dir' && ekBytes.length > 0) {
      warnings.push('RFC 7518: "dir" mode requires an empty Encrypted Key segment.')
    }
    if (alg !== 'dir' && ekBytes.length === 0) {
      warnings.push(`Algorithm "${alg}" normally includes a non-empty Encrypted Key.`)
    }
    if (enc.endsWith('GCM') && ivBytes.length !== 12) {
      warnings.push(`AES-GCM expects a 12-byte (96-bit) IV, found ${ivBytes.length} bytes.`)
    }
    if (enc.endsWith('GCM') && tagBytes.length !== 16) {
      warnings.push(`AES-GCM expects a 16-byte (128-bit) Authentication Tag, found ${tagBytes.length} bytes.`)
    }
    if (alg === 'RSA1_5') {
      warnings.push('RSA1_5 is deprecated due to Bleichenbacher padding oracle attacks; prefer RSA-OAEP-256.')
    }

    return {
      valid: true,
      parts: segs as [string, string, string, string, string],
      headerRaw,
      headerObj,
      ekBytes,
      ivBytes,
      ctBytes,
      tagBytes,
      warnings,
    }
  } catch (err) {
    return {
      ...empty,
      error: err instanceof Error ? err.message : 'Failed to parse JWE segments',
    }
  }
}

const COPY: Record<
  LocaleId,
  {
    tabInspect: string
    tabEncrypt: string
    sampleDir: string
    sampleRsa: string
    samplePbes2: string
    jweInputTitle: string
    jweInputHint: string
    anatomyTitle: string
    headerTitle: string
    decryptTitle: string
    decryptBtn: string
    decryptSuccess: string
    plaintextTitle: string
    encryptTitle: string
    algLabel: string
    encLabel: string
    extraHeaderLabel: string
    payloadLabel: string
    symKeyLabel: string
    symFormatLabel: string
    genSymKey: string
    genRsaPair: string
    rsaPublicLabel: string
    rsaPrivateLabel: string
    passphraseLabel: string
    p2cLabel: string
    encryptBtn: string
    compactOutTitle: string
    jsonOutTitle: string
    sendToInspect: string
    statAlg: string
    statEnc: string
    statIvTag: string
    statCiphertext: string
    segProtected: string
    segEk: string
    segIv: string
    segCt: string
    segTag: string
    auditClean: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    tabInspect: 'Inspect & Decrypt JWE',
    tabEncrypt: 'Encrypt & Build JWE',
    sampleDir: 'Load dir + A256GCM Demo',
    sampleRsa: 'Load RSA-OAEP-256 Demo',
    samplePbes2: 'Load PBES2 Passphrase Demo',
    jweInputTitle: 'JWE Compact Serialization (5 Segments)',
    jweInputHint: 'protectedHeader.encryptedKey.iv.ciphertext.authTag',
    anatomyTitle: '5-Segment JWE Anatomy & Audit',
    headerTitle: 'Decoded Protected Header (AAD)',
    decryptTitle: 'Local Web Crypto Decryption',
    decryptBtn: 'Verify Tag & Decrypt',
    decryptSuccess: 'GCM Auth Tag Verified & Decrypted',
    plaintextTitle: 'Decrypted Plaintext / Claims',
    encryptTitle: 'Build & Encrypt JWE Locally',
    algLabel: 'Key Management (alg)',
    encLabel: 'Content Encryption (enc)',
    extraHeaderLabel: 'Extra Protected Header JSON (optional)',
    payloadLabel: 'Payload (JSON or Plaintext)',
    symKeyLabel: 'Symmetric Key',
    symFormatLabel: 'Key Format',
    genSymKey: 'Generate CSPRNG Key',
    genRsaPair: 'Generate RSA-2048 Pair',
    rsaPublicLabel: 'RSA Public Key (JWK or SPKI PEM)',
    rsaPrivateLabel: 'RSA Private Key (JWK or PKCS#8 PEM)',
    passphraseLabel: 'PBES2 Passphrase',
    p2cLabel: 'PBKDF2 Iterations (p2c)',
    encryptBtn: 'Encrypt to Compact JWE',
    compactOutTitle: 'JWE Compact Serialization',
    jsonOutTitle: 'JWE Flattened JSON Serialization',
    sendToInspect: 'Send to Inspector',
    statAlg: 'Key Alg',
    statEnc: 'Content Enc',
    statIvTag: 'IV / Tag Bytes',
    statCiphertext: 'Ciphertext',
    segProtected: '1. Protected Header',
    segEk: '2. Encrypted Key',
    segIv: '3. Init Vector (IV)',
    segCt: '4. Ciphertext',
    segTag: '5. Auth Tag',
    auditClean: 'RFC 7516 structure checks passed',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    tabInspect: '解析与解密 JWE',
    tabEncrypt: '加密生成 JWE',
    sampleDir: '生成 dir + A256GCM 示例',
    sampleRsa: '生成 RSA-OAEP-256 示例',
    samplePbes2: '生成 PBES2 口令示例',
    jweInputTitle: 'JWE Compact 五段密文令牌',
    jweInputHint: '受保护头.加密CEK.初始向量IV.密文.认证标签Tag',
    anatomyTitle: '五段式结构拆解与安全检查',
    headerTitle: '解码后的 Protected Header（同时作为 AAD）',
    decryptTitle: '本地 Web Crypto 验签解密',
    decryptBtn: '校验 Tag 并解密',
    decryptSuccess: 'GCM 认证标签校验通过，解密成功',
    plaintextTitle: '解密明文 / JSON 载荷',
    encryptTitle: '本地构建并加密 JWE',
    algLabel: '密钥管理算法 (alg)',
    encLabel: '内容加密算法 (enc)',
    extraHeaderLabel: '附加受保护头 JSON（可选）',
    payloadLabel: '待加密明文（JSON 或纯文本）',
    symKeyLabel: '对称密钥 (CEK / KEK)',
    symFormatLabel: '密钥编码格式',
    genSymKey: '随机生成安全密钥',
    genRsaPair: '生成 RSA-2048 密钥对',
    rsaPublicLabel: 'RSA 公钥（JWK 或 SPKI PEM）',
    rsaPrivateLabel: 'RSA 私钥（JWK 或 PKCS#8 PEM）',
    passphraseLabel: 'PBES2 加密口令',
    p2cLabel: 'PBKDF2 迭代次数 (p2c)',
    encryptBtn: '生成五段式 JWE',
    compactOutTitle: 'JWE Compact 紧凑格式输出',
    jsonOutTitle: 'JWE Flattened JSON 序列化',
    sendToInspect: '送到解析器验证解密',
    statAlg: '密钥算法',
    statEnc: '内容加密',
    statIvTag: 'IV / Tag 字节',
    statCiphertext: '密文长度',
    segProtected: '1. 受保护头部',
    segEk: '2. 加密密钥 (CEK)',
    segIv: '3. 初始向量 (IV)',
    segCt: '4. 加密密文',
    segTag: '5. 认证标签 (Tag)',
    auditClean: 'RFC 7516 结构与字节长度校验全部通过',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    tabInspect: 'JWE 解析＆復号',
    tabEncrypt: 'JWE 暗号化・生成',
    sampleDir: 'dir + A256GCM サンプル',
    sampleRsa: 'RSA-OAEP-256 サンプル',
    samplePbes2: 'PBES2 パスフレーズ例',
    jweInputTitle: 'JWE Compact 文字列（5 セグメント）',
    jweInputHint: 'protectedHeader.encryptedKey.iv.ciphertext.authTag',
    anatomyTitle: '5 セグメント構造解析＆監査',
    headerTitle: 'デコード済み Protected Header (AAD)',
    decryptTitle: 'ローカル Web Crypto 復号',
    decryptBtn: '認証タグ検証＆復号',
    decryptSuccess: 'GCM 認証タグ検証 OK・復号成功',
    plaintextTitle: '復号されたペイロード',
    encryptTitle: 'ローカルで JWE を暗号化生成',
    algLabel: '鍵管理アルゴリズム (alg)',
    encLabel: 'コンテンツ暗号 (enc)',
    extraHeaderLabel: '追加 Protected Header JSON（任意）',
    payloadLabel: '暗号化するペイロード（JSON / テキスト）',
    symKeyLabel: '共通鍵',
    symFormatLabel: '鍵フォーマット',
    genSymKey: '乱数鍵を生成',
    genRsaPair: 'RSA-2048 鍵ペア生成',
    rsaPublicLabel: 'RSA 公開鍵 (JWK / SPKI PEM)',
    rsaPrivateLabel: 'RSA 秘密鍵 (JWK / PKCS#8 PEM)',
    passphraseLabel: 'PBES2 パスフレーズ',
    p2cLabel: 'PBKDF2 反復回数 (p2c)',
    encryptBtn: 'Compact JWE を生成',
    compactOutTitle: 'JWE Compact シリアライズ',
    jsonOutTitle: 'JWE Flattened JSON シリアライズ',
    sendToInspect: '解析タブで復号テスト',
    statAlg: '鍵アルゴリズム',
    statEnc: '内容暗号',
    statIvTag: 'IV / Tag バイト',
    statCiphertext: '暗号文サイズ',
    segProtected: '1. Protected Header',
    segEk: '2. Encrypted Key',
    segIv: '3. 初期化ベクトル (IV)',
    segCt: '4. 暗号文 (Ciphertext)',
    segTag: '5. 認証タグ (Tag)',
    auditClean: 'RFC 7516 構造チェックに合格しました',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

const SAMPLE_PASSPHRASE = 'correct-horse-battery-staple'
const SAMPLE_EXTRA_HEADER = '{\n  "kid": "demo-key-2026",\n  "cty": "JWT"\n}'

const DEFAULT_PAYLOAD = JSON.stringify(
  {
    sub: 'user_89421',
    role: 'admin',
    scope: ['read:vault', 'write:keys'],
    iat: 1765920000,
    exp: 1765923600,
  },
  null,
  2,
)

export function JweInspectorLabTool() {
  const c = useLocalizedCopy(COPY)

  const [tab, setTab] = useState<ModeTab>('inspect')
  const [jweInput, setJweInput] = useState('')
  const [symKeyRaw, setSymKeyRaw] = useState('')
  const [symKeyFormat, setSymKeyFormat] = useState<SymKeyFormat>('b64url')
  const [rsaPublicRaw, setRsaPublicRaw] = useState('')
  const [rsaPrivateRaw, setRsaPrivateRaw] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [p2c, setP2c] = useState(12000)

  // Decrypt result state
  const [decryptedText, setDecryptedText] = useState('')
  const [decryptError, setDecryptError] = useState<string | null>(null)
  const [decryptOk, setDecryptOk] = useState(false)

  // Encrypt form state
  const [alg, setAlg] = useState<JweAlg>('dir')
  const [enc, setEnc] = useState<JweEnc>('A256GCM')
  const [extraHeaderJson, setExtraHeaderJson] = useState('')
  const [payloadText, setPayloadText] = useState('')
  const [generatedCompact, setGeneratedCompact] = useState('')
  const [generatedJson, setGeneratedJson] = useState('')
  const [encryptError, setEncryptError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const parsed = useMemo(() => parseJweCompact(jweInput), [jweInput])
  const detectedAlg = String(parsed.headerObj?.alg || 'dir')

  const generateSymmetricKey = (targetAlg: JweAlg, targetEnc: JweEnc, fmt: SymKeyFormat) => {
    const byteLen =
      targetAlg === 'A128KW'
        ? 16
        : targetAlg === 'A256KW'
          ? 32
          : cekByteLength(targetEnc)
    const bytes = crypto.getRandomValues(new Uint8Array(byteLen))
    if (fmt === 'hex') return bytesToHex(bytes)
    if (fmt === 'jwk') {
      return JSON.stringify(
        { kty: 'oct', k: bytesToBase64Url(bytes), alg: targetAlg === 'dir' ? targetEnc : targetAlg },
        null,
        2,
      )
    }
    return bytesToBase64Url(bytes)
  }

  const handleGenerateRsaPair = async () => {
    setBusy(true)
    try {
      const pair = await crypto.subtle.generateKey(
        {
          name: 'RSA-OAEP',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256',
        },
        true,
        ['encrypt', 'decrypt'],
      )
      const spki = await crypto.subtle.exportKey('spki', pair.publicKey)
      const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey)
      const pubPem = arrayBufferToPem(spki, 'PUBLIC KEY')
      const privPem = arrayBufferToPem(pkcs8, 'PRIVATE KEY')
      setRsaPublicRaw(pubPem)
      setRsaPrivateRaw(privPem)
      return { pubPem, privPem }
    } finally {
      setBusy(false)
    }
  }

  const loadLiveDemo = async (demoAlg: 'dir' | 'RSA-OAEP-256' | 'PBES2-HS256+A128KW') => {
    setBusy(true)
    setDecryptError(null)
    setDecryptOk(false)
    setDecryptedText('')
    try {
      let nextSym = symKeyRaw
      let nextPub = rsaPublicRaw
      let nextPass = passphrase
      if (demoAlg === 'dir') {
        nextSym = generateSymmetricKey('dir', 'A256GCM', 'b64url')
        setSymKeyFormat('b64url')
        setSymKeyRaw(nextSym)
      } else if (demoAlg === 'RSA-OAEP-256') {
        const pair = await handleGenerateRsaPair()
        nextPub = pair.pubPem
      } else if (demoAlg === 'PBES2-HS256+A128KW') {
        nextPass = passphrase || SAMPLE_PASSPHRASE
        setPassphrase(nextPass)
      }
      const res = await encryptCompactJwe({
        alg: demoAlg,
        enc: 'A256GCM',
        payload: DEFAULT_PAYLOAD,
        extraHeaderJson: '{"kid":"panetool-demo"}',
        symKeyRaw: nextSym,
        symKeyFormat: 'b64url',
        rsaPublicRaw: nextPub,
        passphrase: nextPass,
        p2c: 12000,
      })
      setJweInput(res.compact)
      setGeneratedCompact(res.compact)
      setGeneratedJson(res.jsonSerialization)
      setTab('inspect')
    } catch (err) {
      setDecryptError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const handleDecrypt = async () => {
    setBusy(true)
    setDecryptError(null)
    setDecryptOk(false)
    try {
      const plain = await decryptCompactJwe({
        parsed,
        symKeyRaw,
        symKeyFormat,
        rsaPrivateRaw,
        passphrase,
      })
      let formatted = plain
      try {
        formatted = JSON.stringify(JSON.parse(plain), null, 2)
      } catch {
        // Keep raw UTF-8 text
      }
      setDecryptedText(formatted)
      setDecryptOk(true)
    } catch (err) {
      setDecryptedText('')
      setDecryptError(
        err instanceof Error && err.message
          ? err.message
          : 'Decryption failed (wrong key, tampered AAD, or invalid GCM authentication tag)',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleEncrypt = async () => {
    setBusy(true)
    setEncryptError(null)
    try {
      const res = await encryptCompactJwe({
        alg,
        enc,
        payload: payloadText,
        extraHeaderJson,
        symKeyRaw,
        symKeyFormat,
        rsaPublicRaw,
        passphrase,
        p2c,
      })
      setGeneratedCompact(res.compact)
      setGeneratedJson(res.jsonSerialization)
    } catch (err) {
      setEncryptError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const segmentCards = parsed.parts
    ? [
        { label: c.segProtected, bytes: new TextEncoder().encode(parsed.headerRaw).length, tone: 'accent' as const, preview: parsed.parts[0] },
        { label: c.segEk, bytes: parsed.ekBytes.length, tone: 'accent2' as const, preview: parsed.parts[1] || '(empty)' },
        { label: c.segIv, bytes: parsed.ivBytes.length, tone: 'success' as const, preview: parsed.parts[2] },
        { label: c.segCt, bytes: parsed.ctBytes.length, tone: 'neutral' as const, preview: parsed.parts[3] },
        { label: c.segTag, bytes: parsed.tagBytes.length, tone: 'danger' as const, preview: parsed.parts[4] },
      ]
    : []

  return (
    <div className="space-y-4">
      {/* Mode bar + Live Demo generators */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={tab === 'inspect' ? 'primary' : 'secondary'}
            onClick={() => setTab('inspect')}
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>{c.tabInspect}</span>
          </ToolButton>
          <ToolButton
            variant={tab === 'encrypt' ? 'primary' : 'secondary'}
            onClick={() => setTab('encrypt')}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{c.tabEncrypt}</span>
          </ToolButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <ToolButton size="sm" variant="ghost" disabled={busy} onClick={() => void loadLiveDemo('dir')}>
            {c.sampleDir}
          </ToolButton>
          <ToolButton size="sm" variant="ghost" disabled={busy} onClick={() => void loadLiveDemo('RSA-OAEP-256')}>
            {c.sampleRsa}
          </ToolButton>
          <ToolButton size="sm" variant="ghost" disabled={busy} onClick={() => void loadLiveDemo('PBES2-HS256+A128KW')}>
            {c.samplePbes2}
          </ToolButton>
        </div>
      </div>

      {/* Stat strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile label={c.statAlg} value={parsed.headerObj?.alg ? String(parsed.headerObj.alg) : alg} />
        <StatTile label={c.statEnc} value={parsed.headerObj?.enc ? String(parsed.headerObj.enc) : enc} />
        <StatTile
          label={c.statIvTag}
          value={parsed.valid ? `${parsed.ivBytes.length} B / ${parsed.tagBytes.length} B` : '12 B / 16 B'}
        />
        <StatTile
          label={c.statCiphertext}
          value={parsed.valid ? `${parsed.ctBytes.length} B` : '—'}
        />
      </div>

      {tab === 'inspect' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(310px,1fr)]">
          <div className="space-y-4">
            <ToolPanel
              title={c.jweInputTitle}
              actions={<CopyButton value={jweInput} />}
            >
              <ToolField label={c.jweInputTitle} hint={c.jweInputHint}>
                <ToolTextarea
                  rows={5}
                  value={jweInput}
                  onChange={(e) => {
                    setJweInput(e.target.value)
                    setDecryptOk(false)
                    setDecryptError(null)
                    setDecryptedText('')
                  }}
                  placeholder="eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIn0.. ..."
                  className="pt-mono text-xs"
                />
              </ToolField>

              {parsed.error && jweInput.trim() && (
                <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{parsed.error}</span>
                </div>
              )}
            </ToolPanel>

            {parsed.valid && (
              <>
                <ToolPanel
                  title={c.anatomyTitle}
                  actions={
                    parsed.warnings.length === 0 ? (
                      <ToolBadge tone="success">
                        <CheckCircle2 className="h-3 w-3" />
                        RFC 7516
                      </ToolBadge>
                    ) : (
                      <ToolBadge tone="danger">{parsed.warnings.length} WARN</ToolBadge>
                    )
                  }
                >
                  <div className="space-y-2">
                    {segmentCards.map((seg) => (
                      <div
                        key={seg.label}
                        className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <ToolBadge tone={seg.tone}>{seg.label}</ToolBadge>
                          <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                            {seg.bytes} bytes
                          </span>
                        </div>
                        <div className="pt-mono truncate text-xs text-[var(--pt-ink-soft)]">
                          {seg.preview}
                        </div>
                      </div>
                    ))}
                  </div>

                  {parsed.warnings.length === 0 ? (
                    <div className="mt-3 flex items-center gap-1.5 text-xs text-[var(--pt-success)]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>{c.auditClean}</span>
                    </div>
                  ) : (
                    <ul className="mt-3 space-y-1 text-xs text-[var(--pt-danger)]">
                      {parsed.warnings.map((w) => (
                        <li key={w} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </ToolPanel>

                <ToolPanel title={c.headerTitle}>
                  <CodeOutput
                    value={
                      parsed.headerObj ? JSON.stringify(parsed.headerObj, null, 2) : parsed.headerRaw
                    }
                  />
                </ToolPanel>
              </>
            )}
          </div>

          {/* Right: Decryption Panel */}
          <div className="space-y-4">
            <ToolPanel title={c.decryptTitle} eyebrow={`alg: ${detectedAlg}`}>
              <div className="space-y-3">
                {detectedAlg.startsWith('RSA-') ? (
                  <ToolField label={c.rsaPrivateLabel}>
                    <ToolTextarea
                      rows={7}
                      value={rsaPrivateRaw}
                      onChange={(e) => setRsaPrivateRaw(e.target.value)}
                      placeholder="-----BEGIN PRIVATE KEY----- or JWK JSON"
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                ) : detectedAlg.startsWith('PBES2-') ? (
                  <ToolField label={c.passphraseLabel}>
                    <ToolInput
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      placeholder={SAMPLE_PASSPHRASE}
                    />
                  </ToolField>
                ) : (
                  <>
                    <ToolField label={c.symFormatLabel}>
                      <ToolSelect
                        value={symKeyFormat}
                        onChange={(e) => setSymKeyFormat(e.target.value as SymKeyFormat)}
                      >
                        <option value="b64url">Base64URL (JWK "k")</option>
                        <option value="hex">Hexadecimal</option>
                        <option value="jwk">Symmetric JWK JSON</option>
                      </ToolSelect>
                    </ToolField>
                    <ToolField label={c.symKeyLabel}>
                      <ToolTextarea
                        rows={4}
                        value={symKeyRaw}
                        onChange={(e) => setSymKeyRaw(e.target.value)}
                        className="pt-mono text-xs"
                      />
                    </ToolField>
                  </>
                )}

                <ToolButton
                  variant="primary"
                  className="w-full"
                  disabled={!parsed.valid || busy}
                  onClick={() => void handleDecrypt()}
                >
                  <Unlock className="h-4 w-4" />
                  <span>{c.decryptBtn}</span>
                </ToolButton>

                {decryptError && (
                  <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                    {decryptError}
                  </div>
                )}

                {decryptOk && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-success)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{c.decryptSuccess}</span>
                  </div>
                )}
              </div>
            </ToolPanel>

            <ToolPanel title={c.plaintextTitle}>
              <CodeOutput value={decryptedText} />
            </ToolPanel>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(310px,1fr)]">
          {/* Encrypt Form */}
          <ToolPanel
            title={c.encryptTitle}
            actions={
              <div className="flex items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPayloadText(DEFAULT_PAYLOAD)
                    setExtraHeaderJson(SAMPLE_EXTRA_HEADER)
                    if (alg === 'PBES2-HS256+A128KW' && !passphrase) {
                      setPassphrase(SAMPLE_PASSPHRASE)
                    } else if (!alg.startsWith('RSA-') && alg !== 'PBES2-HS256+A128KW' && !symKeyRaw) {
                      setSymKeyRaw(generateSymmetricKey(alg, enc, symKeyFormat))
                    }
                  }}
                >
                  {c.sampleBtn}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPayloadText('')
                    setExtraHeaderJson('')
                    setPassphrase('')
                    setEncryptError(null)
                  }}
                >
                  {c.clearBtn}
                </ToolButton>
              </div>
            }
          >
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <ToolField label={c.algLabel}>
                  <ToolSelect value={alg} onChange={(e) => setAlg(e.target.value as JweAlg)}>
                    <option value="dir">dir (Direct Shared Key)</option>
                    <option value="A256KW">A256KW (AES-256 Key Wrap)</option>
                    <option value="A128KW">A128KW (AES-128 Key Wrap)</option>
                    <option value="RSA-OAEP-256">RSA-OAEP-256</option>
                    <option value="RSA-OAEP">RSA-OAEP (SHA-1)</option>
                    <option value="PBES2-HS256+A128KW">PBES2-HS256+A128KW</option>
                  </ToolSelect>
                </ToolField>
                <ToolField label={c.encLabel}>
                  <ToolSelect value={enc} onChange={(e) => setEnc(e.target.value as JweEnc)}>
                    <option value="A256GCM">A256GCM (256-bit)</option>
                    <option value="A128GCM">A128GCM (128-bit)</option>
                  </ToolSelect>
                </ToolField>
              </div>

              {alg.startsWith('RSA-') ? (
                <div className="space-y-2.5">
                  <div className="flex justify-end">
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void handleGenerateRsaPair()}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>{c.genRsaPair}</span>
                    </ToolButton>
                  </div>
                  <ToolField label={c.rsaPublicLabel}>
                    <ToolTextarea
                      rows={5}
                      value={rsaPublicRaw}
                      onChange={(e) => setRsaPublicRaw(e.target.value)}
                      placeholder="-----BEGIN PUBLIC KEY----- or JWK"
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                </div>
              ) : alg === 'PBES2-HS256+A128KW' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <ToolField label={c.passphraseLabel}>
                    <ToolInput
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      placeholder={SAMPLE_PASSPHRASE}
                    />
                  </ToolField>
                  <ToolField label={c.p2cLabel}>
                    <ToolInput
                      type="number"
                      min={1000}
                      max={600000}
                      value={p2c}
                      onChange={(e) => setP2c(Number(e.target.value))}
                    />
                  </ToolField>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <ToolField label={c.symFormatLabel} className="w-44">
                      <ToolSelect
                        value={symKeyFormat}
                        onChange={(e) => setSymKeyFormat(e.target.value as SymKeyFormat)}
                      >
                        <option value="b64url">Base64URL</option>
                        <option value="hex">Hex</option>
                        <option value="jwk">JWK JSON</option>
                      </ToolSelect>
                    </ToolField>
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setSymKeyRaw(generateSymmetricKey(alg, enc, symKeyFormat))}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{c.genSymKey}</span>
                    </ToolButton>
                  </div>
                  <ToolField label={c.symKeyLabel}>
                    <ToolTextarea
                      rows={3}
                      value={symKeyRaw}
                      onChange={(e) => setSymKeyRaw(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                </div>
              )}

              <ToolField label={c.extraHeaderLabel}>
                <ToolTextarea
                  rows={3}
                  value={extraHeaderJson}
                  onChange={(e) => setExtraHeaderJson(e.target.value)}
                  placeholder={SAMPLE_EXTRA_HEADER}
                  className="pt-mono text-xs"
                />
              </ToolField>

              <ToolField label={c.payloadLabel}>
                <ToolTextarea
                  rows={6}
                  value={payloadText}
                  onChange={(e) => setPayloadText(e.target.value)}
                  placeholder={DEFAULT_PAYLOAD}
                  className="pt-mono text-xs"
                />
              </ToolField>

              <ToolButton
                variant="primary"
                className="w-full"
                disabled={busy}
                onClick={() => void handleEncrypt()}
              >
                <Lock className="h-4 w-4" />
                <span>{c.encryptBtn}</span>
              </ToolButton>

              {encryptError && (
                <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                  {encryptError}
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Output Column */}
          <div className="space-y-4">
            <ToolPanel
              title={c.compactOutTitle}
              actions={
                generatedCompact ? (
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setJweInput(generatedCompact)
                      setDecryptOk(false)
                      setDecryptError(null)
                      setDecryptedText('')
                      setTab('inspect')
                    }}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>{c.sendToInspect}</span>
                  </ToolButton>
                ) : undefined
              }
            >
              <CodeOutput value={generatedCompact} />
            </ToolPanel>

            <ToolPanel title={c.jsonOutTitle}>
              <CodeOutput value={generatedJson} />
            </ToolPanel>
          </div>
        </div>
      )}
    </div>
  )
}
