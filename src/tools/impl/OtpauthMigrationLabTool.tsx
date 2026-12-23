import {
  ArrowRightLeft,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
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
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type OtpAlgorithm = 'SHA1' | 'SHA256' | 'SHA512' | 'MD5'
type OtpType = 'TOTP' | 'HOTP'
type OtpDigits = 6 | 8
type LabTab = 'decode' | 'build'

interface OtpAccount {
  id: string
  issuer: string
  name: string
  secretBase32: string
  algorithm: OtpAlgorithm
  digits: OtpDigits
  type: OtpType
  counter: number
}

interface MigrationPayloadData {
  accounts: OtpAccount[]
  version: number
  batchSize: number
  batchIndex: number
  batchId: number
  payloadBytes: number
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

const ALG_TO_ENUM: Record<OtpAlgorithm, number> = {
  SHA1: 1,
  SHA256: 2,
  SHA512: 3,
  MD5: 4,
}
const ENUM_TO_ALG: Record<number, OtpAlgorithm> = {
  0: 'SHA1',
  1: 'SHA1',
  2: 'SHA256',
  3: 'SHA512',
  4: 'MD5',
}
const DIGITS_TO_ENUM: Record<OtpDigits, number> = { 6: 1, 8: 2 }
const ENUM_TO_DIGITS: Record<number, OtpDigits> = { 0: 6, 1: 6, 2: 8 }
const TYPE_TO_ENUM: Record<OtpType, number> = { HOTP: 1, TOTP: 2 }
const ENUM_TO_TYPE: Record<number, OtpType> = { 0: 'TOTP', 1: 'HOTP', 2: 'TOTP' }

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

function bytesToBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let output = ''
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i]
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }
  return output
}

function base32ToBytes(input: string): Uint8Array {
  const cleaned = input.toUpperCase().replace(/[\s=-]+/g, '')
  if (!cleaned) return new Uint8Array(0)
  const out: number[] = []
  let bits = 0
  let value = 0
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i])
    if (idx === -1) {
      throw new Error(`Invalid Base32 character: "${cleaned[i]}"`)
    }
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

function bytesToBase64(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0
    const triplet = (b0 << 16) | (b1 << 8) | b2
    out += BASE64_ALPHABET[(triplet >>> 18) & 63]
    out += BASE64_ALPHABET[(triplet >>> 12) & 63]
    out += i + 1 < bytes.length ? BASE64_ALPHABET[(triplet >>> 6) & 63] : '='
    out += i + 2 < bytes.length ? BASE64_ALPHABET[triplet & 63] : '='
  }
  return out
}

function base64ToBytes(raw: string): Uint8Array {
  const normalized = raw
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/=+$/, '')
  if (!normalized) return new Uint8Array(0)
  const out: number[] = []
  let buffer = 0
  let bits = 0
  for (let i = 0; i < normalized.length; i++) {
    const idx = BASE64_ALPHABET.indexOf(normalized[i])
    if (idx === -1) {
      throw new Error('Invalid Base64 data in migration payload')
    }
    buffer = (buffer << 6) | idx
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out.push((buffer >>> bits) & 0xff)
    }
  }
  return new Uint8Array(out)
}

function readVarint(
  bytes: Uint8Array,
  offset: number,
): { value: bigint; nextOffset: number } {
  let result = 0n
  let shift = 0n
  let pos = offset
  while (pos < bytes.length) {
    const byte = bytes[pos++]
    result |= BigInt(byte & 0x7f) << shift
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: pos }
    }
    shift += 7n
    if (shift > 63n) throw new Error('Malformed protobuf varint')
  }
  throw new Error('Unexpected end of protobuf stream')
}

function writeVarint(out: number[], value: number | bigint): void {
  let v = typeof value === 'bigint' ? value : BigInt(Math.trunc(value))
  if (v < 0n) {
    v = BigInt.asUintN(64, v)
  }
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n))
    v >>= 7n
  }
  out.push(Number(v))
}

function writeVarintField(
  out: number[],
  fieldNumber: number,
  value: number | bigint,
): void {
  writeVarint(out, (fieldNumber << 3) | 0)
  writeVarint(out, value)
}

function writeBytesField(
  out: number[],
  fieldNumber: number,
  data: Uint8Array,
): void {
  writeVarint(out, (fieldNumber << 3) | 2)
  writeVarint(out, data.length)
  for (let i = 0; i < data.length; i++) {
    out.push(data[i])
  }
}

function skipUnknownField(
  bytes: Uint8Array,
  offset: number,
  wireType: number,
): number {
  switch (wireType) {
    case 0:
      return readVarint(bytes, offset).nextOffset
    case 1:
      if (offset + 8 > bytes.length) throw new Error('Truncated 64-bit field')
      return offset + 8
    case 2: {
      const { value: len, nextOffset } = readVarint(bytes, offset)
      const end = nextOffset + Number(len)
      if (end > bytes.length) throw new Error('Truncated length-delimited field')
      return end
    }
    case 5:
      if (offset + 4 > bytes.length) throw new Error('Truncated 32-bit field')
      return offset + 4
    default:
      throw new Error(`Unsupported protobuf wire type: ${wireType}`)
  }
}

function decodeOtpParameters(bytes: Uint8Array, index: number): OtpAccount {
  let pos = 0
  let secretBytes = new Uint8Array(0)
  let name = ''
  let issuer = ''
  let algorithm: OtpAlgorithm = 'SHA1'
  let digits: OtpDigits = 6
  let type: OtpType = 'TOTP'
  let counter = 0

  while (pos < bytes.length) {
    const tagRes = readVarint(bytes, pos)
    pos = tagRes.nextOffset
    const fieldNumber = Number(tagRes.value >> 3n)
    const wireType = Number(tagRes.value & 7n)

    if (fieldNumber === 1 && wireType === 2) {
      const lenRes = readVarint(bytes, pos)
      const end = lenRes.nextOffset + Number(lenRes.value)
      if (end > bytes.length) throw new Error('Truncated secret bytes')
      secretBytes = bytes.slice(lenRes.nextOffset, end)
      pos = end
    } else if (fieldNumber === 2 && wireType === 2) {
      const lenRes = readVarint(bytes, pos)
      const end = lenRes.nextOffset + Number(lenRes.value)
      if (end > bytes.length) throw new Error('Truncated account name')
      name = textDecoder.decode(bytes.subarray(lenRes.nextOffset, end))
      pos = end
    } else if (fieldNumber === 3 && wireType === 2) {
      const lenRes = readVarint(bytes, pos)
      const end = lenRes.nextOffset + Number(lenRes.value)
      if (end > bytes.length) throw new Error('Truncated issuer')
      issuer = textDecoder.decode(bytes.subarray(lenRes.nextOffset, end))
      pos = end
    } else if (fieldNumber === 4 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      algorithm = ENUM_TO_ALG[Number(valRes.value)] ?? 'SHA1'
      pos = valRes.nextOffset
    } else if (fieldNumber === 5 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      digits = ENUM_TO_DIGITS[Number(valRes.value)] ?? 6
      pos = valRes.nextOffset
    } else if (fieldNumber === 6 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      type = ENUM_TO_TYPE[Number(valRes.value)] ?? 'TOTP'
      pos = valRes.nextOffset
    } else if (fieldNumber === 7 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      counter = Number(BigInt.asIntN(64, valRes.value))
      pos = valRes.nextOffset
    } else {
      pos = skipUnknownField(bytes, pos, wireType)
    }
  }

  return {
    id: `decoded-${index}-${name}-${issuer}`,
    issuer,
    name,
    secretBase32: bytesToBase32(secretBytes),
    algorithm,
    digits,
    type,
    counter,
  }
}

function decodeMigrationPayloadBytes(bytes: Uint8Array): MigrationPayloadData {
  let pos = 0
  const accounts: OtpAccount[] = []
  let version = 1
  let batchSize = 1
  let batchIndex = 0
  let batchId = 0

  while (pos < bytes.length) {
    const tagRes = readVarint(bytes, pos)
    pos = tagRes.nextOffset
    const fieldNumber = Number(tagRes.value >> 3n)
    const wireType = Number(tagRes.value & 7n)

    if (fieldNumber === 1 && wireType === 2) {
      const lenRes = readVarint(bytes, pos)
      const end = lenRes.nextOffset + Number(lenRes.value)
      if (end > bytes.length) throw new Error('Truncated OtpParameters entry')
      accounts.push(
        decodeOtpParameters(
          bytes.subarray(lenRes.nextOffset, end),
          accounts.length,
        ),
      )
      pos = end
    } else if (fieldNumber === 2 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      version = Number(BigInt.asIntN(32, valRes.value))
      pos = valRes.nextOffset
    } else if (fieldNumber === 3 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      batchSize = Math.max(1, Number(BigInt.asIntN(32, valRes.value)))
      pos = valRes.nextOffset
    } else if (fieldNumber === 4 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      batchIndex = Math.max(0, Number(BigInt.asIntN(32, valRes.value)))
      pos = valRes.nextOffset
    } else if (fieldNumber === 5 && wireType === 0) {
      const valRes = readVarint(bytes, pos)
      batchId = Number(BigInt.asIntN(32, valRes.value))
      pos = valRes.nextOffset
    } else {
      pos = skipUnknownField(bytes, pos, wireType)
    }
  }

  return {
    accounts,
    version,
    batchSize,
    batchIndex,
    batchId,
    payloadBytes: bytes.length,
  }
}

function decodeMigrationInput(rawInput: string): MigrationPayloadData {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    throw new Error('Empty input')
  }

  let base64Data = trimmed
  if (trimmed.toLowerCase().startsWith('otpauth-migration://')) {
    const qIdx = trimmed.indexOf('?')
    if (qIdx === -1) {
      throw new Error('Missing ?data= query parameter in migration URI')
    }
    const query = trimmed.slice(qIdx + 1)
    const params = new URLSearchParams(query)
    const dataParam = params.get('data')
    if (!dataParam) {
      throw new Error('Missing "data" parameter in otpauth-migration URI')
    }
    base64Data = dataParam.replace(/ /g, '+')
  } else if (trimmed.toLowerCase().startsWith('otpauth://')) {
    throw new Error('OTPAUTH_SINGLE_URI')
  } else if (trimmed.includes('data=')) {
    const params = new URLSearchParams(trimmed.replace(/^\?/, ''))
    const dataParam = params.get('data')
    if (dataParam) base64Data = dataParam.replace(/ /g, '+')
  }

  const bytes = base64ToBytes(base64Data)
  if (bytes.length === 0) {
    throw new Error('Decoded payload is empty')
  }
  const decoded = decodeMigrationPayloadBytes(bytes)
  if (decoded.accounts.length === 0) {
    throw new Error('No OTP accounts found in protobuf payload')
  }
  return decoded
}

function encodeMigrationPayload(
  accounts: OtpAccount[],
  meta: { version: number; batchSize: number; batchIndex: number; batchId: number },
): { uri: string; bytesLength: number } {
  const out: number[] = []
  for (const acc of accounts) {
    const entry: number[] = []
    const secretBytes = base32ToBytes(acc.secretBase32)
    if (secretBytes.length > 0) {
      writeBytesField(entry, 1, secretBytes)
    }
    if (acc.name.trim()) {
      writeBytesField(entry, 2, textEncoder.encode(acc.name.trim()))
    }
    if (acc.issuer.trim()) {
      writeBytesField(entry, 3, textEncoder.encode(acc.issuer.trim()))
    }
    writeVarintField(entry, 4, ALG_TO_ENUM[acc.algorithm])
    writeVarintField(entry, 5, DIGITS_TO_ENUM[acc.digits])
    writeVarintField(entry, 6, TYPE_TO_ENUM[acc.type])
    if (acc.type === 'HOTP') {
      writeVarintField(entry, 7, Math.max(0, Math.trunc(acc.counter)))
    }
    writeBytesField(out, 1, new Uint8Array(entry))
  }

  writeVarintField(out, 2, meta.version)
  writeVarintField(out, 3, Math.max(1, meta.batchSize))
  if (meta.batchIndex !== 0) {
    writeVarintField(out, 4, Math.max(0, meta.batchIndex))
  }
  if (meta.batchId !== 0) {
    writeVarintField(out, 5, meta.batchId)
  }

  const payload = new Uint8Array(out)
  const b64 = bytesToBase64(payload)
  const uri = `otpauth-migration://offline?data=${encodeURIComponent(b64)}`
  return { uri, bytesLength: payload.length }
}

function buildOtpauthUri(account: OtpAccount): string {
  const typeSegment = account.type.toLowerCase()
  const cleanIssuer = account.issuer.trim()
  const cleanName = account.name.trim() || 'account'
  const label =
    cleanIssuer && !cleanName.startsWith(`${cleanIssuer}:`)
      ? `${encodeURIComponent(cleanIssuer)}:${encodeURIComponent(cleanName)}`
      : encodeURIComponent(cleanName)
  const secret = account.secretBase32.toUpperCase().replace(/[\s=-]+/g, '')
  const params = new URLSearchParams()
  params.set('secret', secret)
  if (cleanIssuer) params.set('issuer', cleanIssuer)
  params.set('algorithm', account.algorithm)
  params.set('digits', String(account.digits))
  if (account.type === 'HOTP') {
    params.set('counter', String(Math.max(0, Math.trunc(account.counter))))
  } else {
    params.set('period', '30')
  }
  return `otpauth://${typeSegment}/${label}?${params.toString()}`
}

function buildDemoAccounts(): OtpAccount[] {
  const s1 = bytesToBase32(textEncoder.encode('DemoGitHubTotp01'))
  const s2 = bytesToBase32(textEncoder.encode('DemoCloudAuth02!'))
  const s3 = bytesToBase32(textEncoder.encode('DemoVaultHotp03#'))
  return [
    {
      id: 'demo-1',
      issuer: 'AcmeGit',
      name: 'alex.dev@example.com',
      secretBase32: s1,
      algorithm: 'SHA1',
      digits: 6,
      type: 'TOTP',
      counter: 0,
    },
    {
      id: 'demo-2',
      issuer: 'CloudConsole',
      name: 'ops-admin@example.org',
      secretBase32: s2,
      algorithm: 'SHA256',
      digits: 8,
      type: 'TOTP',
      counter: 0,
    },
    {
      id: 'demo-3',
      issuer: 'HardwareVault',
      name: 'backup-key-01',
      secretBase32: s3,
      algorithm: 'SHA1',
      digits: 6,
      type: 'HOTP',
      counter: 42,
    },
  ]
}

function generateRandomBase32(byteLength = 20): string {
  const buf = new Uint8Array(byteLength)
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf)
  } else {
    for (let i = 0; i < byteLength; i++) {
      buf[i] = Math.floor(Math.random() * 256)
    }
  }
  return bytesToBase32(buf)
}

function maskSecret(secret: string): string {
  if (secret.length <= 6) return '••••••'
  return `${secret.slice(0, 4)}••••••••${secret.slice(-4)}`
}

function formatOtpCode(code: string): string {
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`
  if (code.length === 8) return `${code.slice(0, 4)} ${code.slice(4)}`
  return code
}

async function computeOtpCode(
  account: OtpAccount,
  epochSeconds: number,
): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null
  const hashName =
    account.algorithm === 'SHA1'
      ? 'SHA-1'
      : account.algorithm === 'SHA256'
        ? 'SHA-256'
        : account.algorithm === 'SHA512'
          ? 'SHA-512'
          : null
  if (!hashName) return null

  const rawKey = base32ToBytes(account.secretBase32)
  if (rawKey.length === 0) return null

  const counterValue =
    account.type === 'HOTP'
      ? Math.max(0, Math.trunc(account.counter))
      : Math.floor(epochSeconds / 30)

  const counterBytes = new Uint8Array(8)
  const view = new DataView(counterBytes.buffer)
  view.setUint32(0, Math.floor(counterValue / 0x100000000), false)
  view.setUint32(4, counterValue >>> 0, false)

  const keyCopy = new Uint8Array(rawKey)
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyCopy,
    { name: 'HMAC', hash: hashName },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, counterBytes)
  const hmac = new Uint8Array(sig)
  const offset = hmac[hmac.length - 1] & 0x0f
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  const mod = account.digits === 8 ? 100_000_000 : 1_000_000
  return String(binary % mod).padStart(account.digits, '0')
}

async function scanQrFromImageFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Failed to load image'))
      el.src = url
    })
    const maxDim = 1600
    const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const { default: jsQR } = await import('jsqr')
    const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
      inversionAttempts: 'attemptBoth',
    })
    if (!decoded?.data) {
      throw new Error('NO_QR_FOUND')
    }
    return decoded.data
  } finally {
    URL.revokeObjectURL(url)
  }
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.click()
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

interface LabCopy {
  tabDecode: string
  tabBuild: string
  statAccounts: string
  statBatch: string
  statBytes: string
  statPrivacy: string
  privacyBadge: string
  privacySub: string
  decodeEyebrow: string
  decodeTitle: string
  uriLabel: string
  uriHint: string
  uriPlaceholder: string
  loadDemoBtn: string
  clearBtn: string
  dropLabel: string
  dropHint: string
  scanning: string
  noQrFound: string
  singleUriHint: string
  resultsEyebrow: string
  resultsTitle: (n: number) => string
  revealAll: string
  copyAllUris: string
  exportJson: string
  exportCsv: string
  sendToBuilder: string
  secretLabel: string
  otpauthLabel: string
  liveCodeLabel: string
  hotpCodeLabel: string
  md5Unsupported: string
  expiresIn: (s: number) => string
  downloadQr: string
  showSecret: string
  hideSecret: string
  emptyDecodedHint: string
  buildEyebrow: string
  buildTitle: string
  addAccountBtn: string
  importDecodedBtn: string
  loadDemoAccountsBtn: string
  issuerLabel: string
  nameLabel: string
  base32Label: string
  randomBtn: string
  typeLabel: string
  algLabel: string
  digitsLabel: string
  counterLabel: string
  batchIndexLabel: string
  batchSizeLabel: string
  batchIdLabel: string
  packedEyebrow: string
  packedTitle: string
  migrationUriLabel: string
  migrationQrTitle: string
  migrationQrHint: string
  migrationQrError: string
  qrDensityWarning: string
  removeAccount: string
  builderEmptyHint: string
}

const COPY: Record<LocaleId, LabCopy> = {
  en: {
    tabDecode: 'Decode & Extract Migration',
    tabBuild: 'Build & Pack Backup',
    statAccounts: 'Accounts',
    statBatch: 'Batch Info',
    statBytes: 'Payload Bytes',
    statPrivacy: 'Privacy Mode',
    privacyBadge: '100% Local',
    privacySub: 'Zero network calls',
    decodeEyebrow: 'Google Authenticator Export Input',
    decodeTitle: 'Paste Migration URI or Scan Export QR Screenshot',
    uriLabel: 'otpauth-migration:// URI or Base64 Data',
    uriHint: 'Supports full otpauth-migration://offline?data=... or raw protobuf Base64',
    uriPlaceholder: 'otpauth-migration://offline?data=...',
    loadDemoBtn: 'Load Demo Migration Payload',
    clearBtn: 'Clear',
    dropLabel: 'Drop or choose a Google Authenticator Export QR screenshot (PNG / JPG)',
    dropHint: 'Scanned locally in your browser via Canvas + jsQR — never uploaded',
    scanning: 'Scanning QR image locally...',
    noQrFound: 'No QR code detected in this image. Try cropping tightly around the QR code.',
    singleUriHint: 'This looks like a standard single-account otpauth:// URI rather than a Google Authenticator otpauth-migration:// batch export.',
    resultsEyebrow: 'Extracted Credentials',
    resultsTitle: (n) => `${n} Extracted Account${n === 1 ? '' : 's'}`,
    revealAll: 'Reveal all secrets',
    copyAllUris: 'Copy all otpauth:// URIs',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    sendToBuilder: 'Edit in Builder',
    secretLabel: 'Base32 Secret',
    otpauthLabel: 'Standard otpauth:// URI',
    liveCodeLabel: 'Live TOTP Preview',
    hotpCodeLabel: 'HOTP Code',
    md5Unsupported: 'Live preview unavailable for MD5',
    expiresIn: (s) => `${s}s left`,
    downloadQr: 'Download PNG',
    showSecret: 'Show secret',
    hideSecret: 'Hide secret',
    emptyDecodedHint: 'Paste an otpauth-migration:// URI, drop an export QR screenshot, or click "Load Demo Migration Payload" to inspect individual accounts.',
    buildEyebrow: 'Migration Backup Builder',
    buildTitle: 'Compose Accounts & Pack otpauth-migration:// Export',
    addAccountBtn: 'Add Account',
    importDecodedBtn: 'Import Decoded',
    loadDemoAccountsBtn: 'Load Demo Accounts',
    issuerLabel: 'Issuer',
    nameLabel: 'Account Name',
    base32Label: 'Base32 Secret',
    randomBtn: 'Random',
    typeLabel: 'Type',
    algLabel: 'Algorithm',
    digitsLabel: 'Digits',
    counterLabel: 'Counter',
    batchIndexLabel: 'Batch Index (0-based)',
    batchSizeLabel: 'Batch Size',
    batchIdLabel: 'Batch ID',
    packedEyebrow: 'Encoded Protobuf Output',
    packedTitle: 'Scannable Google Authenticator Migration QR',
    migrationUriLabel: 'Encoded otpauth-migration:// URI',
    migrationQrTitle: 'Google Authenticator Import QR',
    migrationQrHint: 'Scan with Google Authenticator (Transfer accounts -> Import accounts) or keep as an offline backup.',
    migrationQrError: 'Unable to encode payload. Check that all Base32 secrets use valid A-Z and 2-7 characters.',
    qrDensityWarning: 'Large payload: Google Authenticator recommends keeping <= 10 accounts per QR batch for reliable scanning.',
    removeAccount: 'Remove',
    builderEmptyHint: 'Add at least one account to generate a valid otpauth-migration:// URI and QR code.',
  },
  'zh-CN': {
    tabDecode: '解码提取迁移导出',
    tabBuild: '构建打包迁移备份',
    statAccounts: '账号数量',
    statBatch: '分批信息',
    statBytes: 'Protobuf 字节',
    statPrivacy: '隐私保障',
    privacyBadge: '100% 本地运行',
    privacySub: '零网络请求，密钥不出浏览器',
    decodeEyebrow: 'Google Authenticator 迁移输入',
    decodeTitle: '粘贴迁移链接或拖入导出二维码截图',
    uriLabel: 'otpauth-migration:// 链接或 Base64 数据',
    uriHint: '支持完整 otpauth-migration://offline?data=... 或纯 Base64 Protobuf 载荷',
    uriPlaceholder: 'otpauth-migration://offline?data=...',
    loadDemoBtn: '加载示例迁移数据',
    clearBtn: '清空',
    dropLabel: '拖入或点击上传 Google 身份验证器导出二维码截图（PNG / JPG）',
    dropHint: '通过浏览器 Canvas + jsQR 纯本地识别，图片绝不上传服务器',
    scanning: '正在本地识别二维码...',
    noQrFound: '未在图片中识别到二维码，请裁剪放大二维码区域后重试。',
    singleUriHint: '检测到这是单个账号的标准 otpauth:// 链接，而非 Google Authenticator 的 otpauth-migration:// 批量迁移导出。',
    resultsEyebrow: '已提取的 2FA 凭据',
    resultsTitle: (n) => `已解析 ${n} 个验证器账号`,
    revealAll: '全部显示密钥',
    copyAllUris: '复制全部 otpauth://',
    exportJson: '导出 JSON',
    exportCsv: '导出 CSV',
    sendToBuilder: '导入到构建器',
    secretLabel: 'Base32 密钥',
    otpauthLabel: '标准 otpauth:// 链接',
    liveCodeLabel: '实时 TOTP 验证码',
    hotpCodeLabel: 'HOTP 验证码',
    md5Unsupported: '浏览器 WebCrypto 不支持 MD5 实时预览',
    expiresIn: (s) => `剩余 ${s} 秒`,
    downloadQr: '下载 PNG',
    showSecret: '显示密钥',
    hideSecret: '隐藏密钥',
    emptyDecodedHint: '粘贴 otpauth-migration:// 链接、拖入导出二维码截图，或点击“加载示例迁移数据”立即体验逐个账号拆解与迁移。',
    buildEyebrow: '迁移备份打包器',
    buildTitle: '编辑账号并打包为 otpauth-migration:// 备份',
    addAccountBtn: '新增账号',
    importDecodedBtn: '导入已解析账号',
    loadDemoAccountsBtn: '加载示例账号',
    issuerLabel: '服务商 (Issuer)',
    nameLabel: '账号名 (Name)',
    base32Label: 'Base32 密钥',
    randomBtn: '随机生成',
    typeLabel: '类型',
    algLabel: '哈希算法',
    digitsLabel: '位数',
    counterLabel: '计数器',
    batchIndexLabel: '分批序号 (从 0 开始)',
    batchSizeLabel: '总批次数',
    batchIdLabel: '批次 ID',
    packedEyebrow: 'Protobuf 编码结果',
    packedTitle: '可扫描的 Google Authenticator 迁移二维码',
    migrationUriLabel: '生成的 otpauth-migration:// 链接',
    migrationQrTitle: 'Google Authenticator 导入二维码',
    migrationQrHint: '可在 Google 身份验证器（转移账号 -> 导入账号）中直接扫码导入，或下载 PNG 离线归档。',
    migrationQrError: '无法编码载荷，请检查所有 Base32 密钥仅包含 A-Z 与 2-7 合法字符。',
    qrDensityWarning: '数据量较大：Google Authenticator 建议单张迁移二维码不超过 10 个账号以保证扫码成功率。',
    removeAccount: '删除',
    builderEmptyHint: '请至少添加一个有效账号以生成 otpauth-migration:// 链接与二维码。',
  },
  ja: {
    tabDecode: '移行エクスポート解析・抽出',
    tabBuild: '移行バックアップ生成',
    statAccounts: 'アカウント数',
    statBatch: 'バッチ情報',
    statBytes: 'ペイロード長',
    statPrivacy: 'プライバシー',
    privacyBadge: '完全ローカル',
    privacySub: '外部送信ゼロ',
    decodeEyebrow: 'Google Authenticator 移行データ入力',
    decodeTitle: '移行 URI の貼り付け または エクスポート QR 画像をスキャン',
    uriLabel: 'otpauth-migration:// URI または Base64 データ',
    uriHint: '完全な otpauth-migration://offline?data=... または Base64 ペイロードに対応',
    uriPlaceholder: 'otpauth-migration://offline?data=...',
    loadDemoBtn: 'デモ移行データを読み込む',
    clearBtn: 'クリア',
    dropLabel: 'Google Authenticator のエクスポート QR スクリーンショット (PNG / JPG) をドロップまたは選択',
    dropHint: 'Canvas + jsQR でブラウザ内ローカル解析（サーバー送信なし）',
    scanning: 'QR 画像をローカル解析中...',
    noQrFound: '画像から QR コードを検出できませんでした。QR 部分をトリミングして再試行してください。',
    singleUriHint: '単一アカウント用の標準 otpauth:// URI のようです。Google Authenticator の一括移行形式 (otpauth-migration://) を入力してください。',
    resultsEyebrow: '抽出された認証情報',
    resultsTitle: (n) => `${n} 件のアカウントを抽出`,
    revealAll: 'すべてのシークレットを表示',
    copyAllUris: '全 otpauth:// をコピー',
    exportJson: 'JSON 出力',
    exportCsv: 'CSV 出力',
    sendToBuilder: 'ビルダーで編集',
    secretLabel: 'Base32 シークレット',
    otpauthLabel: '標準 otpauth:// URI',
    liveCodeLabel: 'リアルタイム TOTP',
    hotpCodeLabel: 'HOTP コード',
    md5Unsupported: 'MD5 のライブプレビューは非対応です',
    expiresIn: (s) => `残り ${s}秒`,
    downloadQr: 'PNG 保存',
    showSecret: '表示',
    hideSecret: '隠す',
    emptyDecodedHint: 'otpauth-migration:// URI を貼り付けるか、エクスポート QR 画像をドロップ、または「デモ移行データを読み込む」でアカウント抽出を試せます。',
    buildEyebrow: '移行バックアップビルダー',
    buildTitle: 'アカウントを編集して otpauth-migration:// を生成',
    addAccountBtn: 'アカウント追加',
    importDecodedBtn: '解析済みを取り込む',
    loadDemoAccountsBtn: 'デモアカウント読込',
    issuerLabel: '発行元 (Issuer)',
    nameLabel: 'アカウント名',
    base32Label: 'Base32 シークレット',
    randomBtn: 'ランダム',
    typeLabel: '種別',
    algLabel: 'アルゴリズム',
    digitsLabel: '桁数',
    counterLabel: 'カウンター',
    batchIndexLabel: 'バッチ番号 (0始まり)',
    batchSizeLabel: '総バッチ数',
    batchIdLabel: 'バッチ ID',
    packedEyebrow: 'Protobuf エンコード結果',
    packedTitle: 'スキャン可能な Google Authenticator 移行 QR',
    migrationUriLabel: '生成された otpauth-migration:// URI',
    migrationQrTitle: 'Google Authenticator インポート用 QR',
    migrationQrHint: 'Google Authenticator の「アカウントを移行 → インポート」でスキャン、またはオフラインバックアップとして保存できます。',
    migrationQrError: 'エンコードに失敗しました。Base32 シークレットが A-Z と 2-7 のみで構成されているか確認してください。',
    qrDensityWarning: 'ペイロードが大きくなっています。読み取り安定性のため 1 バッチ 10 件以内を推奨します。',
    removeAccount: '削除',
    builderEmptyHint: 'otpauth-migration:// URI と QR コードを生成するには 1 件以上アカウントを追加してください。',
  },
}

export function OtpauthMigrationLabTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<LabTab>('decode')

  // Decode tab state
  const [rawInput, setRawInput] = useState('')
  const [scanError, setScanError] = useState<string | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [revealAll, setRevealAll] = useState(false)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})
  const [accountQrMap, setAccountQrMap] = useState<Record<string, string>>({})
  const [otpCodes, setOtpCodes] = useState<Record<string, string | null>>({})
  const [nowSeconds, setNowSeconds] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Builder tab state
  const [builderAccounts, setBuilderAccounts] = useState<OtpAccount[]>(() =>
    buildDemoAccounts(),
  )
  const [batchSize, setBatchSize] = useState(1)
  const [batchIndex, setBatchIndex] = useState(0)
  const [batchId, setBatchId] = useState(1048576)
  const [builderQrUrl, setBuilderQrUrl] = useState<string | null>(null)

  const decodedResult = useMemo<{
    payload: MigrationPayloadData | null
    error: string | null
  }>(() => {
    if (!rawInput.trim()) return { payload: null, error: null }
    try {
      const payload = decodeMigrationInput(rawInput)
      return { payload, error: null }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Decode failed'
      return {
        payload: null,
        error: msg === 'OTPAUTH_SINGLE_URI' ? copy.singleUriHint : msg,
      }
    }
  }, [rawInput, copy.singleUriHint])

  const builtResult = useMemo<{
    uri: string
    bytesLength: number
    error: string | null
  }>(() => {
    if (builderAccounts.length === 0) {
      return { uri: '', bytesLength: 0, error: null }
    }
    try {
      const encoded = encodeMigrationPayload(builderAccounts, {
        version: 1,
        batchSize,
        batchIndex,
        batchId,
      })
      return { uri: encoded.uri, bytesLength: encoded.bytesLength, error: null }
    } catch {
      return { uri: '', bytesLength: 0, error: copy.migrationQrError }
    }
  }, [builderAccounts, batchSize, batchIndex, batchId, copy.migrationQrError])

  // Client-only 1-second timer for TOTP countdown
  useEffect(() => {
    setNowSeconds(Math.floor(Date.now() / 1000))
    const timer = window.setInterval(() => {
      setNowSeconds(Math.floor(Date.now() / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const currentTimeStep = nowSeconds === null ? null : Math.floor(nowSeconds / 30)
  const remainingSeconds = nowSeconds === null ? 30 : 30 - (nowSeconds % 30)

  // Client-only Web Crypto TOTP/HOTP computation
  useEffect(() => {
    const accounts = decodedResult.payload?.accounts
    if (!accounts || accounts.length === 0 || currentTimeStep === null) {
      setOtpCodes({})
      return
    }
    let cancelled = false
    const epoch = currentTimeStep * 30
    void Promise.all(
      accounts.map(async (acc) => {
        try {
          const code = await computeOtpCode(acc, epoch)
          return [acc.id, code] as const
        } catch {
          return [acc.id, null] as const
        }
      }),
    ).then((entries) => {
      if (cancelled) return
      const next: Record<string, string | null> = {}
      for (const [id, code] of entries) {
        next[id] = code
      }
      setOtpCodes(next)
    })
    return () => {
      cancelled = true
    }
  }, [decodedResult.payload, currentTimeStep])

  // Client-only individual QR generation for decoded accounts
  useEffect(() => {
    const accounts = decodedResult.payload?.accounts
    if (!accounts || accounts.length === 0) {
      setAccountQrMap({})
      return
    }
    let cancelled = false
    void import('qrcode').then(async (QRCode) => {
      const next: Record<string, string> = {}
      for (const acc of accounts) {
        if (cancelled) return
        try {
          next[acc.id] = await QRCode.toDataURL(buildOtpauthUri(acc), {
            width: 196,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: { dark: '#111827', light: '#ffffff' },
          })
        } catch {
          // ignore per-card QR error
        }
      }
      if (!cancelled) setAccountQrMap(next)
    })
    return () => {
      cancelled = true
    }
  }, [decodedResult.payload])

  // Client-only migration QR generation for Builder tab
  useEffect(() => {
    if (!builtResult.uri) {
      setBuilderQrUrl(null)
      return
    }
    let cancelled = false
    void import('qrcode').then(async (QRCode) => {
      try {
        const url = await QRCode.toDataURL(builtResult.uri, {
          width: 320,
          margin: 3,
          errorCorrectionLevel: 'L',
          color: { dark: '#111827', light: '#ffffff' },
        })
        if (!cancelled) setBuilderQrUrl(url)
      } catch {
        if (!cancelled) setBuilderQrUrl(null)
      }
    })
    return () => {
      cancelled = true
    }
  }, [builtResult.uri])

  const handleLoadDemoPayload = useCallback(() => {
    const demo = buildDemoAccounts()
    const { uri } = encodeMigrationPayload(demo, {
      version: 1,
      batchSize: 1,
      batchIndex: 0,
      batchId: 20260416,
    })
    setScanError(null)
    setRawInput(uri)
  }, [])

  const handleQrFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return
      setIsScanning(true)
      setScanError(null)
      try {
        const decodedText = await scanQrFromImageFile(file)
        setRawInput(decodedText)
      } catch (err) {
        const msg = err instanceof Error ? err.message : ''
        setScanError(msg === 'NO_QR_FOUND' ? copy.noQrFound : msg || copy.noQrFound)
      } finally {
        setIsScanning(false)
      }
    },
    [copy.noQrFound],
  )

  const decodedAccounts = decodedResult.payload?.accounts ?? []

  const allOtpauthLines = useMemo(
    () => decodedAccounts.map((acc) => buildOtpauthUri(acc)).join('\n'),
    [decodedAccounts],
  )

  const handleExportJson = useCallback(() => {
    if (!decodedResult.payload) return
    const data = decodedResult.payload.accounts.map((acc) => ({
      issuer: acc.issuer,
      name: acc.name,
      type: acc.type,
      algorithm: acc.algorithm,
      digits: acc.digits,
      counter: acc.type === 'HOTP' ? acc.counter : undefined,
      secret: acc.secretBase32,
      otpauthUri: buildOtpauthUri(acc),
    }))
    downloadBlob(
      JSON.stringify(data, null, 2),
      'otpauth-migration-export.json',
      'application/json;charset=utf-8',
    )
  }, [decodedResult.payload])

  const handleExportCsv = useCallback(() => {
    if (!decodedResult.payload) return
    const header = [
      'issuer',
      'name',
      'type',
      'algorithm',
      'digits',
      'counter',
      'secret_base32',
      'otpauth_uri',
    ].join(',')
    const rows = decodedResult.payload.accounts.map((acc) =>
      [
        acc.issuer,
        acc.name,
        acc.type,
        acc.algorithm,
        String(acc.digits),
        acc.type === 'HOTP' ? String(acc.counter) : '',
        acc.secretBase32,
        buildOtpauthUri(acc),
      ]
        .map(escapeCsvCell)
        .join(','),
    )
    downloadBlob(
      [header, ...rows].join('\n'),
      'otpauth-migration-export.csv',
      'text/csv;charset=utf-8',
    )
  }, [decodedResult.payload])

  const handleSendToBuilder = useCallback(() => {
    if (decodedAccounts.length === 0) return
    setBuilderAccounts(
      decodedAccounts.map((acc, idx) => ({
        ...acc,
        id: `imported-${idx}-${Date.now()}`,
      })),
    )
    if (decodedResult.payload) {
      setBatchSize(decodedResult.payload.batchSize)
      setBatchIndex(decodedResult.payload.batchIndex)
      setBatchId(decodedResult.payload.batchId)
    }
    setTab('build')
  }, [decodedAccounts, decodedResult.payload])

  const handleAddBuilderAccount = useCallback(() => {
    setBuilderAccounts((prev) => [
      ...prev,
      {
        id: `acc-${Date.now()}-${prev.length}`,
        issuer: 'NewService',
        name: `user${prev.length + 1}@example.com`,
        secretBase32: generateRandomBase32(20),
        algorithm: 'SHA1',
        digits: 6,
        type: 'TOTP',
        counter: 0,
      },
    ])
  }, [])

  const updateBuilderAccount = useCallback(
    (id: string, patch: Partial<OtpAccount>) => {
      setBuilderAccounts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      )
    },
    [],
  )

  const removeBuilderAccount = useCallback((id: string) => {
    setBuilderAccounts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const activeAccountCount =
    tab === 'decode' ? decodedAccounts.length : builderAccounts.length
  const activeBatchText =
    tab === 'decode'
      ? decodedResult.payload
        ? `${decodedResult.payload.batchIndex + 1} / ${decodedResult.payload.batchSize}`
        : '—'
      : `${batchIndex + 1} / ${Math.max(1, batchSize)}`
  const activePayloadBytes =
    tab === 'decode'
      ? (decodedResult.payload?.payloadBytes ?? 0)
      : builtResult.bytesLength

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statAccounts} value={activeAccountCount} />
        <StatTile label={copy.statBatch} value={activeBatchText} />
        <StatTile
          label={copy.statBytes}
          value={activePayloadBytes > 0 ? `${activePayloadBytes} B` : '0 B'}
        />
        <StatTile
          label={copy.statPrivacy}
          value={copy.privacyBadge}
          sub={copy.privacySub}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={tab === 'decode' ? 'primary' : 'secondary'}
            onClick={() => setTab('decode')}
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{copy.tabDecode}</span>
          </ToolButton>
          <ToolButton
            variant={tab === 'build' ? 'primary' : 'secondary'}
            onClick={() => setTab('build')}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{copy.tabBuild}</span>
          </ToolButton>
        </div>
        <ToolBadge tone="success">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{copy.privacyBadge}</span>
        </ToolBadge>
      </div>

      {tab === 'decode' ? (
        <>
          <ToolPanel
            eyebrow={copy.decodeEyebrow}
            title={copy.decodeTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="secondary" size="sm" onClick={handleLoadDemoPayload}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadDemoBtn}</span>
                </ToolButton>
                {rawInput && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRawInput('')
                      setScanError(null)
                    }}
                  >
                    {copy.clearBtn}
                  </ToolButton>
                )}
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <ToolField label={copy.uriLabel} hint={copy.uriHint}>
                  <ToolTextarea
                    rows={4}
                    value={rawInput}
                    onChange={(e) => {
                      setScanError(null)
                      setRawInput(e.target.value)
                    }}
                    placeholder={copy.uriPlaceholder}
                    className="pt-mono text-xs"
                  />
                </ToolField>
              </div>
              <div className="lg:col-span-5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    void handleQrFile(file)
                    e.target.value = ''
                  }}
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      fileInputRef.current?.click()
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                    void handleQrFile(e.dataTransfer.files?.[0])
                  }}
                  className={cn(
                    'flex h-full min-h-[126px] cursor-pointer flex-col items-center justify-center gap-2 border border-dashed p-4 text-center transition-colors',
                    isDragging
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/50 hover:border-[var(--pt-accent)]',
                  )}
                >
                  <Upload className="h-5 w-5 text-[var(--pt-accent)]" />
                  <div className="text-xs font-semibold text-[var(--pt-ink)]">
                    {isScanning ? copy.scanning : copy.dropLabel}
                  </div>
                  <div className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.dropHint}
                  </div>
                </div>
              </div>
            </div>

            {(scanError || decodedResult.error) && (
              <div className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {scanError || decodedResult.error}
              </div>
            )}
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.resultsEyebrow}
            title={copy.resultsTitle(decodedAccounts.length)}
            actions={
              decodedAccounts.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <ToolToggle
                    checked={revealAll}
                    onChange={setRevealAll}
                    label={copy.revealAll}
                  />
                  <CopyButton value={allOtpauthLines} label={copy.copyAllUris} />
                  <ToolButton variant="secondary" size="sm" onClick={handleExportJson}>
                    <FileJson className="h-3.5 w-3.5" />
                    <span>{copy.exportJson}</span>
                  </ToolButton>
                  <ToolButton variant="secondary" size="sm" onClick={handleExportCsv}>
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>{copy.exportCsv}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={handleSendToBuilder}>
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>{copy.sendToBuilder}</span>
                  </ToolButton>
                </div>
              ) : undefined
            }
          >
            {decodedAccounts.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.emptyDecodedHint}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {decodedAccounts.map((acc) => {
                  const isRevealed = revealAll || Boolean(revealedIds[acc.id])
                  const otpauthUri = buildOtpauthUri(acc)
                  const qrDataUrl = accountQrMap[acc.id]
                  const liveCode = otpCodes[acc.id]
                  const progressPct = Math.round((remainingSeconds / 30) * 100)
                  const displayTitle = acc.issuer || acc.name || 'OTP Account'

                  return (
                    <div
                      key={acc.id}
                      className="flex flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[var(--pt-ink)]">
                            {acc.issuer || '—'}
                          </div>
                          <div className="truncate pt-mono text-xs text-[var(--pt-ink-muted)]">
                            {acc.name || '—'}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ToolBadge tone={acc.type === 'TOTP' ? 'accent' : 'accent2'}>
                            {acc.type}
                          </ToolBadge>
                          <ToolBadge tone="neutral">{acc.algorithm}</ToolBadge>
                          <ToolBadge tone="neutral">{acc.digits}d</ToolBadge>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                          <div className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5">
                            <div className="flex items-center justify-between text-xs text-[var(--pt-ink-muted)]">
                              <span className="pt-label">
                                {acc.type === 'TOTP'
                                  ? copy.liveCodeLabel
                                  : `${copy.hotpCodeLabel} (#${acc.counter})`}
                              </span>
                              {acc.type === 'TOTP' && nowSeconds !== null && (
                                <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                                  {copy.expiresIn(remainingSeconds)}
                                </span>
                              )}
                            </div>
                            <div className="pt-mono mt-1 text-xl font-bold tracking-widest text-[var(--pt-ink)]">
                              {acc.algorithm === 'MD5' ? (
                                <span className="text-xs font-normal tracking-normal text-[var(--pt-ink-muted)]">
                                  {copy.md5Unsupported}
                                </span>
                              ) : liveCode ? (
                                formatOtpCode(liveCode)
                              ) : (
                                '••• •••'
                              )}
                            </div>
                            {acc.type === 'TOTP' && acc.algorithm !== 'MD5' && (
                              <div className="mt-2 h-1.5 w-full overflow-hidden bg-[var(--pt-surface-alt)]">
                                <div
                                  className="h-full bg-[var(--pt-accent)] transition-all duration-300"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="pt-label">{copy.secretLabel}</span>
                              <div className="flex items-center gap-1">
                                <ToolButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setRevealedIds((prev) => ({
                                      ...prev,
                                      [acc.id]: !prev[acc.id],
                                    }))
                                  }
                                  title={isRevealed ? copy.hideSecret : copy.showSecret}
                                >
                                  {isRevealed ? (
                                    <EyeOff className="h-3.5 w-3.5" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5" />
                                  )}
                                </ToolButton>
                                <CopyButton value={acc.secretBase32} />
                              </div>
                            </div>
                            <div className="pt-code-output px-2.5 py-1.5 pt-mono text-xs break-all">
                              {isRevealed
                                ? acc.secretBase32
                                : maskSecret(acc.secretBase32)}
                            </div>
                          </div>

                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="pt-label">{copy.otpauthLabel}</span>
                              <CopyButton value={otpauthUri} />
                            </div>
                            <div className="pt-code-output max-h-16 overflow-auto px-2.5 py-1.5 pt-mono text-xs break-all text-[var(--pt-ink-muted)]">
                              {isRevealed
                                ? otpauthUri
                                : otpauthUri.replace(
                                    /secret=[^&]+/,
                                    `secret=${maskSecret(acc.secretBase32)}`,
                                  )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-center gap-2 border border-[var(--pt-border)] bg-white p-2.5">
                          {qrDataUrl ? (
                            <img
                              src={qrDataUrl}
                              alt={`OTP QR code for ${displayTitle}`}
                              className="h-36 w-36 object-contain"
                            />
                          ) : (
                            <div className="flex h-36 w-36 items-center justify-center bg-[var(--pt-surface-alt)] text-xs text-[var(--pt-ink-muted)]">
                              QR
                            </div>
                          )}
                          <ToolButton
                            variant="secondary"
                            size="sm"
                            disabled={!qrDataUrl}
                            onClick={() => {
                              if (!qrDataUrl) return
                              const safeName = `${acc.issuer || 'otp'}-${acc.name || 'account'}`
                                .toLowerCase()
                                .replace(/[^a-z0-9-_]+/g, '-')
                                .slice(0, 48)
                              downloadDataUrl(qrDataUrl, `otp-${safeName}.png`)
                            }}
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{copy.downloadQr}</span>
                          </ToolButton>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </ToolPanel>
        </>
      ) : (
        <>
          <ToolPanel
            eyebrow={copy.buildEyebrow}
            title={copy.buildTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="sm" onClick={handleAddBuilderAccount}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addAccountBtn}</span>
                </ToolButton>
                {decodedAccounts.length > 0 && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleSendToBuilder}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>{copy.importDecodedBtn}</span>
                  </ToolButton>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setBuilderAccounts(buildDemoAccounts())}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadDemoAccountsBtn}</span>
                </ToolButton>
              </div>
            }
          >
            {builderAccounts.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.builderEmptyHint}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {builderAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="grid grid-cols-1 gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/35 p-3 sm:grid-cols-12"
                  >
                    <ToolField label={copy.issuerLabel} className="sm:col-span-3">
                      <ToolInput
                        value={acc.issuer}
                        onChange={(e) =>
                          updateBuilderAccount(acc.id, { issuer: e.target.value })
                        }
                        placeholder="GitHub"
                      />
                    </ToolField>

                    <ToolField label={copy.nameLabel} className="sm:col-span-3">
                      <ToolInput
                        value={acc.name}
                        onChange={(e) =>
                          updateBuilderAccount(acc.id, { name: e.target.value })
                        }
                        placeholder="user@example.com"
                      />
                    </ToolField>

                    <ToolField
                      label={copy.base32Label}
                      className="sm:col-span-6"
                      actions={
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            updateBuilderAccount(acc.id, {
                              secretBase32: generateRandomBase32(20),
                            })
                          }
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>{copy.randomBtn}</span>
                        </ToolButton>
                      }
                    >
                      <ToolInput
                        value={acc.secretBase32}
                        onChange={(e) =>
                          updateBuilderAccount(acc.id, {
                            secretBase32: e.target.value.toUpperCase(),
                          })
                        }
                        className="pt-mono text-xs"
                        placeholder="JBSWY3DPEHPK3PXP"
                      />
                    </ToolField>

                    <ToolField label={copy.typeLabel} className="sm:col-span-2">
                      <ToolSelect
                        value={acc.type}
                        onChange={(e) =>
                          updateBuilderAccount(acc.id, {
                            type: e.target.value as OtpType,
                          })
                        }
                      >
                        <option value="TOTP">TOTP</option>
                        <option value="HOTP">HOTP</option>
                      </ToolSelect>
                    </ToolField>

                    <ToolField label={copy.algLabel} className="sm:col-span-3">
                      <ToolSelect
                        value={acc.algorithm}
                        onChange={(e) =>
                          updateBuilderAccount(acc.id, {
                            algorithm: e.target.value as OtpAlgorithm,
                          })
                        }
                      >
                        <option value="SHA1">SHA1</option>
                        <option value="SHA256">SHA256</option>
                        <option value="SHA512">SHA512</option>
                        <option value="MD5">MD5</option>
                      </ToolSelect>
                    </ToolField>

                    <ToolField label={copy.digitsLabel} className="sm:col-span-2">
                      <ToolSelect
                        value={String(acc.digits)}
                        onChange={(e) =>
                          updateBuilderAccount(acc.id, {
                            digits: Number(e.target.value) === 8 ? 8 : 6,
                          })
                        }
                      >
                        <option value="6">6</option>
                        <option value="8">8</option>
                      </ToolSelect>
                    </ToolField>

                    <div className="sm:col-span-3">
                      {acc.type === 'HOTP' && (
                        <ToolField label={copy.counterLabel}>
                          <ToolInput
                            type="number"
                            min={0}
                            value={acc.counter}
                            onChange={(e) =>
                              updateBuilderAccount(acc.id, {
                                counter: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                          />
                        </ToolField>
                      )}
                    </div>

                    <div className="flex items-end justify-end sm:col-span-2">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => removeBuilderAccount(acc.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                        <span>{copy.removeAccount}</span>
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--pt-border)] pt-3 sm:grid-cols-3">
              <ToolField label={copy.batchIndexLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  value={batchIndex}
                  onChange={(e) =>
                    setBatchIndex(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </ToolField>
              <ToolField label={copy.batchSizeLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  value={batchSize}
                  onChange={(e) =>
                    setBatchSize(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </ToolField>
              <ToolField label={copy.batchIdLabel}>
                <ToolInput
                  type="number"
                  value={batchId}
                  onChange={(e) => setBatchId(Number(e.target.value) || 0)}
                />
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel eyebrow={copy.packedEyebrow} title={copy.packedTitle}>
            {builtResult.error && (
              <div className="mb-3 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {builtResult.error}
              </div>
            )}
            {builderAccounts.length > 10 && (
              <div className="mb-3 border border-[var(--pt-accent)] bg-[var(--pt-accent)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                {copy.qrDensityWarning}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="flex flex-col gap-3 lg:col-span-7">
                <ToolField label={copy.migrationUriLabel}>
                  <CodeOutput value={builtResult.uri} />
                </ToolField>
                <div className="text-xs text-[var(--pt-ink-muted)]">
                  {copy.migrationQrHint}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-4 lg:col-span-5">
                <div className="pt-label">{copy.migrationQrTitle}</div>
                <div className="border border-[var(--pt-border)] bg-white p-3">
                  {builderQrUrl ? (
                    <img
                      src={builderQrUrl}
                      alt="Google Authenticator migration backup QR code"
                      className="h-56 w-56 object-contain"
                    />
                  ) : (
                    <div className="flex h-56 w-56 items-center justify-center text-xs text-[var(--pt-ink-muted)]">
                      QR
                    </div>
                  )}
                </div>
                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={!builderQrUrl}
                  onClick={() => {
                    if (!builderQrUrl) return
                    downloadDataUrl(builderQrUrl, 'google-authenticator-migration.png')
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadQr}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
