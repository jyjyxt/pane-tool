/**
 * Client-side Zero-Knowledge WebCrypto helpers for PaneTool Private Drop (/drop).
 *
 * Security model:
 * - Envelope v2 (default): random 256-bit AES-GCM master key lives ONLY in URL `#k=...`
 *   fragment (never sent to server). Packs text + up to 5 encrypted files (<= 5 MB total)
 *   into a single opaque binary ciphertext blob so filenames, MIME types, and counts stay hidden.
 * - Optional extra passphrase derives both the AES-GCM key and an anti-burn verifier via
 *   PBKDF2-SHA256 so mistyping does not prematurely burn the drop.
 * - Optional 6-char pickup code attachment: wraps the 256-bit master key locally with
 *   PBKDF2-SHA256(code, pickupSalt) and indexes by SHA-256(code) without re-uploading payload.
 * - Legacy v1 links and v1 pickup drops remain fully decryptable for backward compatibility.
 */

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

const PICKUP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const PBKDF2_ITERATIONS = 120_000
const V2_MAGIC = [0x50, 0x54, 0x44, 0x32] as const // "PTD2"

export const MAX_DROP_PAYLOAD_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_DROP_FILES = 5

export interface DropPayloadEnvelope {
  v: 1
  text: string
  label?: string
  createdAt: number
}

export interface DropFileEntry {
  name: string
  type: string
  size: number
  bytes: Uint8Array
}

export interface DecryptedDropContent {
  version: 1 | 2
  text: string
  label?: string
  files: DropFileEntry[]
  createdAt: number
}

interface V2HeaderMeta {
  v: 2
  text: string
  label?: string
  createdAt: number
  files: Array<{
    name: string
    type: string
    size: number
  }>
}

export function isWebCryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && Boolean(crypto.subtle)
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function fromBase64Url(input: string): Uint8Array {
  const clean = input.trim().replace(/-/g, '+').replace(/_/g, '/')
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

export function generatePickupCode(): string {
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += PICKUP_ALPHABET[bytes[i] % PICKUP_ALPHABET.length]
  }
  return out
}

export function normalizePickupCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export function formatPickupCode(code: string): string {
  const clean = normalizePickupCode(code)
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
}

export type ParsedDropInput =
  | { type: 'burn'; id: string; keyFragment: string }
  | { type: 'pickup'; code: string }

export function parseDropPasteInput(raw: string): ParsedDropInput | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  // Match full URL, relative /drop URL, or curl command containing /api/drop?raw=...
  const urlMatch = trimmed.match(/https?:\/\/[^\s"'<>]+|\/(?:api\/)?drop\?[^\s"'<>]+/i)
  if (urlMatch) {
    try {
      const parsed = new URL(urlMatch[0], 'https://panetool.local')
      const rawCode = parsed.searchParams.get('raw')
      if (rawCode) {
        const clean = normalizePickupCode(rawCode)
        if (clean.length === 6) return { type: 'pickup', code: clean }
      }
      const code = parsed.searchParams.get('code')
      if (code) {
        const clean = normalizePickupCode(code)
        if (clean.length === 6) return { type: 'pickup', code: clean }
      }
      const id = parsed.searchParams.get('id')?.trim()
      if (id) {
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''))
        const keyFragment = hashParams.get('k')?.trim() ?? ''
        return { type: 'burn', id: id.slice(0, 48), keyFragment }
      }
    } catch {
      // fall through
    }
  }

  return null
}

export async function derivePickupLookupId(code: string): Promise<string> {
  const clean = normalizePickupCode(code)
  const digest = await crypto.subtle.digest(
    'SHA-256',
    textEncoder.encode(`panetool:pickup:id:v1:${clean}`),
  )
  const hex = Array.from(new Uint8Array(digest).slice(0, 12))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `pk_${hex}`
}

async function deriveAesKeyFromMaterial(
  material: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(material),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function derivePassphraseVerifier(
  material: string,
  salt: Uint8Array,
): Promise<string> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(`panetool:verify:v1:${material}`),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  )
  const digest = await crypto.subtle.digest('SHA-256', bits)
  return toBase64Url(new Uint8Array(digest))
}

export async function deriveBurnPassVerifier(params: {
  keyFragment: string
  salt: string
  passphrase: string
}): Promise<string> {
  const saltBytes = fromBase64Url(params.salt)
  const pass = params.passphrase.trim()
  return derivePassphraseVerifier(`${params.keyFragment}::${pass}`, saltBytes)
}

export async function derivePickupPassVerifier(params: {
  code: string
  salt: string
  passphrase: string
}): Promise<string> {
  const cleanCode = normalizePickupCode(params.code)
  const saltBytes = fromBase64Url(params.salt)
  const pass = params.passphrase.trim()
  return derivePassphraseVerifier(
    `panetool:pickup:key:v1:${cleanCode}::${pass}`,
    saltBytes,
  )
}

async function importRawAesKey(rawKeyBytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    rawKeyBytes as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  )
}

/**
 * Packs text + binary files into a single opaque v2 Uint8Array:
 * [4B magic "PTD2"][4B uint32 BE headerLen][UTF-8 JSON header][concatenated file bytes]
 */
export function packEnvelopeV2(params: {
  text: string
  label?: string
  files: DropFileEntry[]
}): Uint8Array {
  const header: V2HeaderMeta = {
    v: 2,
    text: params.text,
    label: params.label?.trim() ? params.label.trim().slice(0, 80) : undefined,
    createdAt: Date.now(),
    files: params.files.map((f) => ({
      name: (f.name || 'file').slice(0, 180),
      type: (f.type || 'application/octet-stream').slice(0, 120),
      size: f.bytes.byteLength,
    })),
  }

  const headerBytes = textEncoder.encode(JSON.stringify(header))
  let totalFilesBytes = 0
  for (const file of params.files) {
    totalFilesBytes += file.bytes.byteLength
  }

  const totalSize = 8 + headerBytes.byteLength + totalFilesBytes
  const out = new Uint8Array(totalSize)
  out[0] = V2_MAGIC[0]
  out[1] = V2_MAGIC[1]
  out[2] = V2_MAGIC[2]
  out[3] = V2_MAGIC[3]

  const view = new DataView(out.buffer, out.byteOffset, out.byteLength)
  view.setUint32(4, headerBytes.byteLength, false)
  out.set(headerBytes, 8)

  let offset = 8 + headerBytes.byteLength
  for (const file of params.files) {
    out.set(file.bytes, offset)
    offset += file.bytes.byteLength
  }
  return out
}

export function unpackEnvelopeV2(packed: Uint8Array): DecryptedDropContent {
  if (
    packed.byteLength < 10 ||
    packed[0] !== V2_MAGIC[0] ||
    packed[1] !== V2_MAGIC[1] ||
    packed[2] !== V2_MAGIC[2] ||
    packed[3] !== V2_MAGIC[3]
  ) {
    throw new Error('Invalid v2 envelope magic')
  }

  const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength)
  const headerLen = view.getUint32(4, false)
  if (headerLen <= 0 || 8 + headerLen > packed.byteLength) {
    throw new Error('Invalid v2 envelope header length')
  }

  const headerSlice = packed.subarray(8, 8 + headerLen)
  const parsed = JSON.parse(textDecoder.decode(headerSlice)) as Partial<V2HeaderMeta>
  if (parsed.v !== 2 || typeof parsed.text !== 'string' || !Array.isArray(parsed.files)) {
    throw new Error('Invalid v2 envelope metadata')
  }

  const files: DropFileEntry[] = []
  let offset = 8 + headerLen
  for (const meta of parsed.files) {
    const size = Number(meta?.size ?? 0)
    if (!Number.isFinite(size) || size < 0 || offset + size > packed.byteLength) {
      throw new Error('Corrupted v2 file slice')
    }
    const bytes = packed.slice(offset, offset + size)
    offset += size
    files.push({
      name: typeof meta?.name === 'string' && meta.name ? meta.name : 'file',
      type:
        typeof meta?.type === 'string' && meta.type
          ? meta.type
          : 'application/octet-stream',
      size,
      bytes,
    })
  }

  return {
    version: 2,
    text: parsed.text,
    label: typeof parsed.label === 'string' ? parsed.label : undefined,
    files,
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
  }
}

export async function encryptEnvelopeV2(params: {
  text: string
  label?: string
  files: DropFileEntry[]
  passphrase?: string
}): Promise<{
  keyFragment: string
  cipherBytes: Uint8Array
  iv: string
  salt: string | null
  passVerifier: string | null
  hasPassphrase: boolean
  sizeBytes: number
}> {
  const plaintextBytes = packEnvelopeV2({
    text: params.text,
    label: params.label,
    files: params.files,
  })

  if (plaintextBytes.byteLength > MAX_DROP_PAYLOAD_BYTES) {
    throw new Error('PAYLOAD_TOO_LARGE')
  }

  const rawKey = new Uint8Array(32)
  crypto.getRandomValues(rawKey)
  const keyFragment = toBase64Url(rawKey)
  const ivBytes = new Uint8Array(12)
  crypto.getRandomValues(ivBytes)

  const pass = params.passphrase?.trim() ?? ''
  let aesKey: CryptoKey
  let saltStr: string | null = null
  let passVerifier: string | null = null

  if (pass) {
    const saltBytes = new Uint8Array(16)
    crypto.getRandomValues(saltBytes)
    saltStr = toBase64Url(saltBytes)
    const material = `${keyFragment}::${pass}`
    ;[aesKey, passVerifier] = await Promise.all([
      deriveAesKeyFromMaterial(material, saltBytes),
      derivePassphraseVerifier(material, saltBytes),
    ])
  } else {
    aesKey = await importRawAesKey(rawKey)
  }

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    aesKey,
    plaintextBytes as BufferSource,
  )

  return {
    keyFragment,
    cipherBytes: new Uint8Array(encrypted),
    iv: toBase64Url(ivBytes),
    salt: saltStr,
    passVerifier,
    hasPassphrase: Boolean(pass),
    sizeBytes: plaintextBytes.byteLength,
  }
}

export async function decryptEnvelopeV2(params: {
  cipherBytes: Uint8Array
  iv: string
  keyFragment: string
  salt?: string | null
  passphrase?: string
}): Promise<DecryptedDropContent> {
  const ivBytes = fromBase64Url(params.iv)
  const pass = params.passphrase?.trim() ?? ''

  let aesKey: CryptoKey
  if (params.salt) {
    const saltBytes = fromBase64Url(params.salt)
    aesKey = await deriveAesKeyFromMaterial(`${params.keyFragment}::${pass}`, saltBytes)
  } else {
    const rawKey = fromBase64Url(params.keyFragment)
    aesKey = await importRawAesKey(rawKey)
  }

  // Pass exact view slice (never raw .buffer if offset > 0)
  const cipherSlice =
    params.cipherBytes.byteOffset === 0 &&
    params.cipherBytes.byteLength === params.cipherBytes.buffer.byteLength
      ? params.cipherBytes
      : params.cipherBytes.slice()

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    aesKey,
    cipherSlice as BufferSource,
  )
  return unpackEnvelopeV2(new Uint8Array(decrypted))
}

/**
 * Wraps an existing 256-bit keyFragment under a locally generated 6-char pickup code
 * so the same envelope can also be retrieved by code without re-uploading payload bytes.
 */
export async function wrapKeyWithPickupCode(params: {
  keyFragment: string
  code: string
}): Promise<{
  pickupLookupId: string
  wrappedKey: string
  wrappedIv: string
  pickupSalt: string
}> {
  const cleanCode = normalizePickupCode(params.code)
  const rawKeyBytes = fromBase64Url(params.keyFragment)
  const pickupSaltBytes = new Uint8Array(16)
  crypto.getRandomValues(pickupSaltBytes)
  const wrappedIvBytes = new Uint8Array(12)
  crypto.getRandomValues(wrappedIvBytes)

  const [pickupLookupId, kek] = await Promise.all([
    derivePickupLookupId(cleanCode),
    deriveAesKeyFromMaterial(`panetool:pickup:wrap:v2:${cleanCode}`, pickupSaltBytes),
  ])

  const wrapped = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: wrappedIvBytes as BufferSource },
    kek,
    rawKeyBytes as BufferSource,
  )

  return {
    pickupLookupId,
    wrappedKey: toBase64Url(new Uint8Array(wrapped)),
    wrappedIv: toBase64Url(wrappedIvBytes),
    pickupSalt: toBase64Url(pickupSaltBytes),
  }
}

export async function unwrapKeyWithPickupCode(params: {
  code: string
  wrappedKey: string
  wrappedIv: string
  pickupSalt: string
}): Promise<string> {
  const cleanCode = normalizePickupCode(params.code)
  const wrappedBytes = fromBase64Url(params.wrappedKey)
  const ivBytes = fromBase64Url(params.wrappedIv)
  const saltBytes = fromBase64Url(params.pickupSalt)

  const kek = await deriveAesKeyFromMaterial(
    `panetool:pickup:wrap:v2:${cleanCode}`,
    saltBytes,
  )
  const rawKey = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    kek,
    wrappedBytes as BufferSource,
  )
  return toBase64Url(new Uint8Array(rawKey))
}

// =============================================================================
// Legacy v1 helpers (preserved for backward compatibility with existing links)
// =============================================================================

export async function encryptBurnSecret(params: {
  text: string
  label?: string
  passphrase?: string
}): Promise<{
  keyFragment: string
  ciphertext: string
  iv: string
  salt: string | null
  passVerifier: string | null
  hasPassphrase: boolean
  sizeBytes: number
}> {
  const envelope: DropPayloadEnvelope = {
    v: 1,
    text: params.text,
    label: params.label?.trim() ? params.label.trim().slice(0, 80) : undefined,
    createdAt: Date.now(),
  }
  const plaintextBytes = textEncoder.encode(JSON.stringify(envelope))
  const rawKey = new Uint8Array(32)
  crypto.getRandomValues(rawKey)
  const keyFragment = toBase64Url(rawKey)
  const ivBytes = new Uint8Array(12)
  crypto.getRandomValues(ivBytes)

  const pass = params.passphrase?.trim() ?? ''
  let aesKey: CryptoKey
  let saltStr: string | null = null
  let passVerifier: string | null = null

  if (pass) {
    const saltBytes = new Uint8Array(16)
    crypto.getRandomValues(saltBytes)
    saltStr = toBase64Url(saltBytes)
    const material = `${keyFragment}::${pass}`
    ;[aesKey, passVerifier] = await Promise.all([
      deriveAesKeyFromMaterial(material, saltBytes),
      derivePassphraseVerifier(material, saltBytes),
    ])
  } else {
    aesKey = await importRawAesKey(rawKey)
  }

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    aesKey,
    plaintextBytes,
  )
  const ciphertext = toBase64Url(new Uint8Array(encrypted))

  return {
    keyFragment,
    ciphertext,
    iv: toBase64Url(ivBytes),
    salt: saltStr,
    passVerifier,
    hasPassphrase: Boolean(pass),
    sizeBytes: plaintextBytes.byteLength,
  }
}

export async function decryptBurnSecret(params: {
  ciphertext: string
  iv: string
  keyFragment: string
  salt?: string | null
  passphrase?: string
}): Promise<DropPayloadEnvelope> {
  const ivBytes = fromBase64Url(params.iv)
  const cipherBytes = fromBase64Url(params.ciphertext)
  const pass = params.passphrase?.trim() ?? ''

  let aesKey: CryptoKey
  if (params.salt) {
    const saltBytes = fromBase64Url(params.salt)
    aesKey = await deriveAesKeyFromMaterial(`${params.keyFragment}::${pass}`, saltBytes)
  } else {
    const rawKey = fromBase64Url(params.keyFragment)
    aesKey = await importRawAesKey(rawKey)
  }

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    aesKey,
    cipherBytes as BufferSource,
  )
  const parsed = JSON.parse(textDecoder.decode(decrypted)) as Partial<DropPayloadEnvelope>
  if (typeof parsed.text !== 'string') {
    throw new Error('Invalid decrypted secret payload')
  }
  return {
    v: 1,
    text: parsed.text,
    label: typeof parsed.label === 'string' ? parsed.label : undefined,
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
  }
}

export async function encryptPickupSecret(params: {
  code: string
  text: string
  label?: string
  passphrase?: string
}): Promise<{
  lookupId: string
  ciphertext: string
  iv: string
  salt: string
  passVerifier: string | null
  hasPassphrase: boolean
  sizeBytes: number
}> {
  const cleanCode = normalizePickupCode(params.code)
  const lookupId = await derivePickupLookupId(cleanCode)
  const envelope: DropPayloadEnvelope = {
    v: 1,
    text: params.text,
    label: params.label?.trim() ? params.label.trim().slice(0, 80) : undefined,
    createdAt: Date.now(),
  }
  const plaintextBytes = textEncoder.encode(JSON.stringify(envelope))
  const ivBytes = new Uint8Array(12)
  crypto.getRandomValues(ivBytes)
  const saltBytes = new Uint8Array(16)
  crypto.getRandomValues(saltBytes)
  const pass = params.passphrase?.trim() ?? ''

  const material = `panetool:pickup:key:v1:${cleanCode}::${pass}`
  const [aesKey, passVerifier] = await Promise.all([
    deriveAesKeyFromMaterial(material, saltBytes),
    pass ? derivePassphraseVerifier(material, saltBytes) : Promise.resolve(null),
  ])
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    aesKey,
    plaintextBytes,
  )

  return {
    lookupId,
    ciphertext: toBase64Url(new Uint8Array(encrypted)),
    iv: toBase64Url(ivBytes),
    salt: toBase64Url(saltBytes),
    passVerifier,
    hasPassphrase: Boolean(pass),
    sizeBytes: plaintextBytes.byteLength,
  }
}

export async function decryptPickupSecret(params: {
  code: string
  ciphertext: string
  iv: string
  salt: string
  passphrase?: string
}): Promise<DropPayloadEnvelope> {
  const cleanCode = normalizePickupCode(params.code)
  const ivBytes = fromBase64Url(params.iv)
  const saltBytes = fromBase64Url(params.salt)
  const cipherBytes = fromBase64Url(params.ciphertext)
  const pass = params.passphrase?.trim() ?? ''

  const aesKey = await deriveAesKeyFromMaterial(
    `panetool:pickup:key:v1:${cleanCode}::${pass}`,
    saltBytes,
  )
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    aesKey,
    cipherBytes as BufferSource,
  )
  const parsed = JSON.parse(textDecoder.decode(decrypted)) as Partial<DropPayloadEnvelope>
  if (typeof parsed.text !== 'string') {
    throw new Error('Invalid decrypted pickup payload')
  }
  return {
    v: 1,
    text: parsed.text,
    label: typeof parsed.label === 'string' ? parsed.label : undefined,
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
  }
}
