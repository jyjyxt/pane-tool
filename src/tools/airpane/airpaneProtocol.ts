export type AirPanePlatform = 'desktop' | 'mobile'

export interface AirPanePeerInfo {
  name: string
  platform: AirPanePlatform
  deviceModel?: string
}

export interface AirPaneNearbyPeer {
  peerId: string
  name: string
  deviceModel: string
  platform: AirPanePlatform
  roomId: string | null
  lastSeen: number
}

export interface AirPaneNearbyInvite {
  roomId: string
  fromPeerId: string
  fromName: string
  fromPlatform: AirPanePlatform
  invitedAt: number
}

export type AirPaneTextIntent = 'none' | 'copy' | 'airlock' | 'magnifier' | 'omni'

export interface AirPaneSignaturePoint {
  /** Normalized 0..1 coordinates relative to pad canvas */
  x: number
  y: number
  /** Pointer pressure 0..1 */
  p?: number
}

export interface AirPaneSignatureStroke {
  id: string
  color: string
  width: number
  points: AirPaneSignaturePoint[]
}

export type AirPaneSignatureEvent =
  | {
      action: 'begin'
      strokeId: string
      color: string
      width: number
      point: AirPaneSignaturePoint
    }
  | {
      action: 'points'
      strokeId: string
      points: AirPaneSignaturePoint[]
    }
  | {
      action: 'end'
      strokeId: string
    }
  | {
      action: 'undo'
    }
  | {
      action: 'clear'
    }

export interface AirPaneBarcodeScan {
  id: string
  value: string
  format: string
  scannedAt: number
}

export type AirPaneRemoteCommand =
  | { command: 'open-tool'; toolId: string }
  | { command: 'magnifier-text'; text: string }
  | { command: 'open-airlock-text'; text: string }
  | { command: 'ping'; sentAt: number }

export const AIRPANE_PROTOCOL_VERSION = 2

export type AirPaneControlMessage =
  | {
      type: 'hello'
      name: string
      platform: AirPanePlatform
      protocolVersion?: number
      capabilities?: {
        resumable?: boolean
      }
    }
  | {
      type: 'bye'
      reason?: 'user-disconnect'
    }
  | {
      type: 'text'
      id: string
      text: string
      createdAt: number
      intent?: AirPaneTextIntent
    }
    | {
      type: 'file-start'
      id: string
      fileKey?: string
      name: string
      relativePath?: string
      mime: string
      size: number
      chunkSize?: number
      totalChunks: number
      targetToolId?: string
      fromScanner?: boolean
    }
  | {
      type: 'file-pending'
      id: string
    }
  | {
      type: 'file-reject'
      id: string
      reason?: 'declined' | 'busy'
    }
  | {
      type: 'file-resume'
      id: string
      fileKey: string
      nextChunkIndex: number
    }
  | {
      type: 'file-ack'
      id: string
      ackedChunkIndex: number
    }
  | {
      type: 'file-pause'
      id: string
    }
  | {
      type: 'file-cancel'
      id: string
    }
  | {
      type: 'file-end'
      id: string
    }
  | {
      type: 'file-complete'
      id: string
      ok: boolean
      error?: string
    }
  | {
      type: 'remote-command'
      action: AirPaneRemoteCommand
    }
  | {
      type: 'signature-event'
      event: AirPaneSignatureEvent
    }
  | {
      type: 'barcode-scan'
      scan: AirPaneBarcodeScan
    }

export interface BinaryChunkHeader {
  id: string
  index: number
}

/** 60 KB chunk size stays comfortably under WebRTC SCTP message size limits on Safari/Chrome/Firefox. */
export const AIRPANE_CHUNK_BYTES = 60 * 1024

/** Flush received chunks to IndexedDB & send ACK every 16 chunks (~960 KB). */
export const AIRPANE_ACK_BATCH_CHUNKS = 16

/** Max un-acked chunks in flight (~3.8 MB) to prevent receiver backpressure OOM. */
export const AIRPANE_MAX_INFLIGHT_CHUNKS = 64

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

/**
 * Pack a binary file chunk into `[4-byte big-endian header length][UTF-8 JSON header][raw chunk bytes]`.
 */
export function encodeBinaryChunk(
  header: BinaryChunkHeader,
  chunkBytes: Uint8Array,
): ArrayBuffer {
  const headerBytes = textEncoder.encode(JSON.stringify(header))
  const buffer = new ArrayBuffer(4 + headerBytes.byteLength + chunkBytes.byteLength)
  const view = new DataView(buffer)
  view.setUint32(0, headerBytes.byteLength, false)
  const out = new Uint8Array(buffer)
  out.set(headerBytes, 4)
  out.set(chunkBytes, 4 + headerBytes.byteLength)
  return buffer
}

export function decodeBinaryChunk(
  buffer: ArrayBuffer,
): { header: BinaryChunkHeader; bytes: Uint8Array } | null {
  if (buffer.byteLength < 6) return null
  const view = new DataView(buffer)
  const headerLen = view.getUint32(0, false)
  if (headerLen <= 0 || 4 + headerLen > buffer.byteLength) return null
  try {
    const headerText = textDecoder.decode(new Uint8Array(buffer, 4, headerLen))
    const parsed = JSON.parse(headerText) as Partial<BinaryChunkHeader>
    if (typeof parsed.id !== 'string' || typeof parsed.index !== 'number') {
      return null
    }
    const bytes = new Uint8Array(buffer, 4 + headerLen)
    return {
      header: { id: parsed.id, index: parsed.index },
      bytes,
    }
  } catch {
    return null
  }
}

export function extractSdpFingerprint(sdp: string | undefined | null): string | null {
  if (!sdp) return null
  const match = sdp.match(/a=fingerprint:\S+\s+([0-9A-Fa-f:]+)/)
  return match ? match[1].toUpperCase() : null
}

/**
 * Derive a deterministic 6-char Short Authentication String (SAS) from both peers' DTLS
 * fingerprints so users can verify end-to-end encryption without a server seeing the data.
 */
export async function computeSasCode(
  localSdp: string | undefined | null,
  remoteSdp: string | undefined | null,
): Promise<string | null> {
  const fpA = extractSdpFingerprint(localSdp)
  const fpB = extractSdpFingerprint(remoteSdp)
  if (!fpA || !fpB) return null
  const sorted = [fpA, fpB].sort().join('|')
  try {
    const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(sorted))
    const hex = Array.from(new Uint8Array(digest).slice(0, 3))
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join('')
    return `${hex.slice(0, 3)}-${hex.slice(3, 6)}`
  } catch {
    return null
  }
}

const DEVICE_ALIAS_STORAGE_KEY = 'panetool:airpane:alias:v1'

const ALIAS_ADJECTIVES = [
  'Amber',
  'Azure',
  'Brisk',
  'Cedar',
  'Coral',
  'Crisp',
  'Ember',
  'Frost',
  'Ivory',
  'Jade',
  'Lunar',
  'Maple',
  'Misty',
  'Noble',
  'Olive',
  'Opal',
  'Pine',
  'Prism',
  'Quartz',
  'River',
  'Sable',
  'Solar',
  'Swift',
  'Velvet',
] as const

const ALIAS_ANIMALS = [
  'Badger',
  'Crane',
  'Dolphin',
  'Falcon',
  'Ferret',
  'Finch',
  'Fox',
  'Gecko',
  'Heron',
  'Ibex',
  'Koala',
  'Lemur',
  'Lynx',
  'Marmot',
  'Newt',
  'Ocelot',
  'Otter',
  'Owl',
  'Panda',
  'Puffin',
  'Quail',
  'Robin',
  'Seal',
  'Swift',
] as const

export function generateRandomDeviceAlias(): string {
  let a = Math.floor(Math.random() * ALIAS_ADJECTIVES.length)
  let b = Math.floor(Math.random() * ALIAS_ANIMALS.length)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2)
    crypto.getRandomValues(buf)
    a = buf[0] % ALIAS_ADJECTIVES.length
    b = buf[1] % ALIAS_ANIMALS.length
  }
  return `${ALIAS_ADJECTIVES[a]} ${ALIAS_ANIMALS[b]}`
}

export function getOrCreateDeviceAlias(): string {
  if (typeof window === 'undefined') return 'Amber Fox'
  try {
    const existing = window.localStorage.getItem(DEVICE_ALIAS_STORAGE_KEY)?.trim()
    if (existing && existing.length >= 2) return existing.slice(0, 32)
    const created = generateRandomDeviceAlias()
    window.localStorage.setItem(DEVICE_ALIAS_STORAGE_KEY, created)
    return created
  } catch {
    return generateRandomDeviceAlias()
  }
}

export function saveDeviceAlias(alias: string): string {
  const cleaned = alias.trim().replace(/\s+/g, ' ').slice(0, 32)
  const finalAlias = cleaned.length >= 2 ? cleaned : generateRandomDeviceAlias()
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DEVICE_ALIAS_STORAGE_KEY, finalAlias)
    } catch {
      // Ignore storage restriction
    }
  }
  return finalAlias
}

export function sanitizeTransferRelativePath(
  raw: string | undefined | null,
  fallbackName: string,
): string {
  if (!raw || typeof raw !== 'string') return fallbackName
  const parts = raw
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => seg && seg !== '.' && seg !== '..')
  return parts.length > 0 ? parts.join('/') : fallbackName
}

export function detectDeviceModel(): { model: string; platform: AirPanePlatform } {
  if (typeof navigator === 'undefined') {
    return { model: 'Desktop · Browser', platform: 'desktop' }
  }
  const ua = navigator.userAgent
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua)
  const os = /iPhone/i.test(ua)
    ? 'iPhone'
    : /iPad/i.test(ua)
      ? 'iPad'
      : /Android/i.test(ua)
        ? 'Android'
        : /Macintosh|Mac OS/i.test(ua)
          ? 'Mac'
          : /Windows/i.test(ua)
            ? 'Windows'
            : /Linux/i.test(ua)
              ? 'Linux'
              : 'Device'
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua)
          ? 'Safari'
          : 'Browser'
  return {
    model: `${os} · ${browser}`,
    platform: isMobile ? 'mobile' : 'desktop',
  }
}

export function detectDeviceIdentity(): AirPanePeerInfo {
  const { model, platform } = detectDeviceModel()
  const alias = getOrCreateDeviceAlias()
  return {
    name: `${alias} (${model})`,
    platform,
    deviceModel: model,
  }
}

export function formatRoomCode(code: string): string {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
}

const FINGERPRINT_SAMPLE_BYTES = 64 * 1024

function fnv1aFallbackHex(data: Uint8Array): string {
  // Dual-seed 32-bit FNV-1a fallback when crypto.subtle is unavailable (e.g. non-HTTPS LAN IP)
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  let h3 = 0x9e3779b9
  let h4 = 0x85ebca6b
  for (let i = 0; i < data.length; i++) {
    const b = data[i]
    h1 = Math.imul(h1 ^ b, 0x01000193)
    h2 = Math.imul(h2 ^ ((b + i) & 0xff), 0x01000193)
    h3 = Math.imul(h3 ^ b, 0x85ebca6b)
    h4 = Math.imul(h4 ^ ((b ^ (i & 0xff)) & 0xff), 0xc2b2ae35)
  }
  return [h1, h2, h3, h4]
    .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
    .join('')
}

/**
 * Compute a deterministic, fast content fingerprint (`v1-<size>-<hash>`) by sampling
 * the head, middle, and tail 64 KB of a file (or full bytes for files <= 256 KB).
 * Takes a few milliseconds even on multi-GB files and stays identical across page reloads.
 */
export async function computeFileFingerprint(
  file: Blob,
  chunkSize = AIRPANE_CHUNK_BYTES,
): Promise<string> {
  const size = file.size
  const metaPrefix = textEncoder.encode(`airpane-fp-v1:${size}:${chunkSize}:`)
  let sampleParts: Uint8Array[]

  if (size <= FINGERPRINT_SAMPLE_BYTES * 4) {
    const full = new Uint8Array(await file.arrayBuffer())
    sampleParts = [metaPrefix, full]
  } else {
    const midOffset = Math.floor((size - FINGERPRINT_SAMPLE_BYTES) / 2)
    const tailOffset = size - FINGERPRINT_SAMPLE_BYTES
    const [headBuf, midBuf, tailBuf] = await Promise.all([
      file.slice(0, FINGERPRINT_SAMPLE_BYTES).arrayBuffer(),
      file.slice(midOffset, midOffset + FINGERPRINT_SAMPLE_BYTES).arrayBuffer(),
      file.slice(tailOffset, size).arrayBuffer(),
    ])
    sampleParts = [
      metaPrefix,
      new Uint8Array(headBuf),
      new Uint8Array(midBuf),
      new Uint8Array(tailBuf),
    ]
  }

  let totalLen = 0
  for (const part of sampleParts) totalLen += part.byteLength
  const combined = new Uint8Array(totalLen)
  let offset = 0
  for (const part of sampleParts) {
    combined.set(part, offset)
    offset += part.byteLength
  }

  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', combined)
      const hex = Array.from(new Uint8Array(digest).slice(0, 16))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
      return `v1-${size}-${hex}`
    } catch {
      // Fallback below
    }
  }

  return `v1-${size}-${fnv1aFallbackHex(combined)}`
}
