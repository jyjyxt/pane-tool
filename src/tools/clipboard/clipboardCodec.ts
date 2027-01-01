import {
  fromBase64Url,
  isWebCryptoAvailable,
  toBase64Url,
} from '#/tools/drop/dropCrypto'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

const STORAGE_KEY = 'panetool:online-clipboard:v1'
export const MAX_SAVED_CLIPS = 30
const MAX_CLIP_CHARS = 100_000
export const QR_HARD_MAX_BYTES = 2_200
export const URL_HASH_MAX_BYTES = 16_000
const MAX_DECOMPRESSED_BYTES = 512 * 1024
const PBKDF2_ITERATIONS = 120_000

export interface SavedClip {
  id: string
  content: string
  pinned: boolean
  updatedAt: number
}

const ZERO_WIDTH_RX = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g
const BIDI_RX = /[\u202A-\u202E\u2066-\u2069\u200E\u200F]/g
const NBSP_RX = /\u00A0/g

export function createClipId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function countHiddenChars(text: string): number {
  if (!text) return 0
  return (
    (text.match(ZERO_WIDTH_RX)?.length ?? 0) +
    (text.match(BIDI_RX)?.length ?? 0) +
    (text.match(NBSP_RX)?.length ?? 0)
  )
}

export function countCharsAndLines(text: string): {
  chars: number
  lines: number
} {
  if (!text) return { chars: 0, lines: 0 }
  return {
    chars: Array.from(text).length,
    lines: text.replace(/\r\n?/g, '\n').split('\n').length,
  }
}

export function cleanClipboardText(text: string): string {
  return text
    .replace(/\r\n?|\u2028|\u2029/g, '\n')
    .replace(ZERO_WIDTH_RX, '')
    .replace(BIDI_RX, '')
    .replace(NBSP_RX, ' ')
    .replace(/[\u2000-\u200A\u202F\u205F]/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const BLOCK_TAGS = new Set([
  'article',
  'blockquote',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'li',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'tr',
  'ul',
])
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'template', 'head'])

function walkText(node: Node, out: string[]): void {
  if (node.nodeType === 3) {
    out.push(node.textContent ?? '')
    return
  }
  if (node.nodeType !== 1) return
  const el = node as Element
  const tag = el.tagName.toLowerCase()
  if (SKIP_TAGS.has(tag)) return
  if (tag === 'br') {
    out.push('\n')
    return
  }
  const isBlock = BLOCK_TAGS.has(tag)
  if (isBlock && out.length > 0) out.push('\n')
  if (tag === 'li') out.push('• ')
  if (tag === 'td' || tag === 'th') out.push(' ')
  for (const child of Array.from(el.childNodes)) walkText(child, out)
  if (isBlock) out.push('\n')
}

export function extractPlainFromHtml(html: string): string {
  if (!html.trim() || typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const parts: string[] = []
  walkText(doc.body, parts)
  return cleanClipboardText(parts.join(''))
}

export function loadSavedClips(): SavedClip[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const out: SavedClip[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const content =
        typeof item.content === 'string' ? item.content.slice(0, MAX_CLIP_CHARS) : ''
      if (!content.trim()) continue
      out.push({
        id: typeof item.id === 'string' && item.id ? item.id : createClipId(),
        content,
        pinned: Boolean(item.pinned),
        updatedAt:
          typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
            ? item.updatedAt
            : Date.now(),
      })
      if (out.length >= MAX_SAVED_CLIPS) break
    }
    return sortClips(out)
  } catch {
    return []
  }
}

export function persistSavedClips(clips: SavedClip[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(clips.slice(0, MAX_SAVED_CLIPS)),
    )
  } catch {
    // ignore storage quota errors
  }
}

export function sortClips(clips: SavedClip[]): SavedClip[] {
  return [...clips].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.updatedAt - a.updatedAt
  })
}

// =============================================================================
// Zero-Server URL Hash Codec (#clip=v1.<mode>.<payload>)
// =============================================================================

async function compressDeflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const stream = new Blob([copy])
      .stream()
      .pipeThrough(new CompressionStream('deflate-raw'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

async function decompressDeflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DECOMPRESSION_UNSUPPORTED')
  }
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const reader = new Blob([copy])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
    .getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (value) {
      total += value.byteLength
      if (total > MAX_DECOMPRESSED_BYTES) {
        await reader.cancel()
        throw new Error('PAYLOAD_TOO_LARGE')
      }
      chunks.push(value)
    }
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

async function derivePassphraseKey(
  passphrase: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const saltCopy = new Uint8Array(salt.byteLength)
  saltCopy.set(salt)
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encodeClipboardHash(
  text: string,
  passphrase?: string,
): Promise<{ fragment: string; encrypted: boolean; compressed: boolean }> {
  const rawBytes = textEncoder.encode(text)
  if (rawBytes.byteLength > URL_HASH_MAX_BYTES) {
    throw new Error('HASH_TOO_LARGE')
  }

  const deflated = rawBytes.byteLength >= 48 ? await compressDeflateRaw(rawBytes) : null
  const compressed = Boolean(deflated && deflated.byteLength < rawBytes.byteLength)
  const payload = compressed && deflated ? deflated : rawBytes

  const pass = passphrase?.trim() ?? ''
  if (pass) {
    if (!isWebCryptoAvailable()) throw new Error('WEBCRYPTO_UNAVAILABLE')
    const salt = new Uint8Array(12)
    const iv = new Uint8Array(12)
    crypto.getRandomValues(salt)
    crypto.getRandomValues(iv)

    const plain = new Uint8Array(1 + payload.byteLength)
    plain[0] = compressed ? 1 : 0
    plain.set(payload, 1)

    const key = await derivePassphraseKey(pass, salt)
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)
    return {
      fragment: `clip=v1.e.${toBase64Url(salt)}.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(cipherBuf))}`,
      encrypted: true,
      compressed,
    }
  }

  return {
    fragment: `clip=v1.${compressed ? 'z' : 'p'}.${toBase64Url(payload)}`,
    encrypted: false,
    compressed,
  }
}

export type ParsedHashEnvelope =
  | { kind: 'plain'; compressed: boolean; payloadB64: string }
  | { kind: 'encrypted'; saltB64: string; ivB64: string; cipherB64: string }

export function parseClipboardHash(rawHash: string): ParsedHashEnvelope | null {
  const clean = rawHash.replace(/^#/, '').trim()
  if (!clean) return null
  const token = new URLSearchParams(clean).get('clip')?.trim()
  if (!token) return null

  const parts = token.split('.')
  if (parts[0] !== 'v1') return null
  if ((parts[1] === 'p' || parts[1] === 'z') && parts.length === 3 && parts[2]) {
    return { kind: 'plain', compressed: parts[1] === 'z', payloadB64: parts[2] }
  }
  if (parts[1] === 'e' && parts.length === 5 && parts[2] && parts[3] && parts[4]) {
    return {
      kind: 'encrypted',
      saltB64: parts[2],
      ivB64: parts[3],
      cipherB64: parts[4],
    }
  }
  return null
}

export async function decodeClipboardHash(
  envelope: ParsedHashEnvelope,
  passphrase?: string,
): Promise<string> {
  if (envelope.kind === 'plain') {
    let bytes: Uint8Array
    try {
      bytes = fromBase64Url(envelope.payloadB64)
    } catch {
      throw new Error('INVALID_PAYLOAD')
    }
    const finalBytes = envelope.compressed ? await decompressDeflateRaw(bytes) : bytes
    return textDecoder.decode(finalBytes)
  }

  if (!isWebCryptoAvailable()) throw new Error('WEBCRYPTO_UNAVAILABLE')
  const pass = passphrase?.trim() ?? ''
  if (!pass) throw new Error('PASSPHRASE_REQUIRED')

  let salt: Uint8Array
  let iv: Uint8Array
  let cipher: Uint8Array
  try {
    salt = fromBase64Url(envelope.saltB64)
    iv = fromBase64Url(envelope.ivB64)
    cipher = fromBase64Url(envelope.cipherB64)
  } catch {
    throw new Error('INVALID_PAYLOAD')
  }

  const key = await derivePassphraseKey(pass, salt)
  const ivCopy = new Uint8Array(iv.byteLength)
  ivCopy.set(iv)
  const cipherCopy = new Uint8Array(cipher.byteLength)
  cipherCopy.set(cipher)

  let decrypted: ArrayBuffer
  try {
    decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivCopy }, key, cipherCopy)
  } catch {
    throw new Error('WRONG_PASSPHRASE')
  }

  const plainBytes = new Uint8Array(decrypted)
  if (plainBytes.byteLength < 1) throw new Error('INVALID_PAYLOAD')
  const body = plainBytes.subarray(1)
  const finalBytes = plainBytes[0] === 1 ? await decompressDeflateRaw(body) : body
  return textDecoder.decode(finalBytes)
}
