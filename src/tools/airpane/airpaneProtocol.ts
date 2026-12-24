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
  matchKind?: 'lan' | 'hotspot' | 'paired'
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
  | {
      type: 'pair-remember'
      pairKey: string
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

export function generatePairKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}${Math.random().toString(16).slice(2)}`.slice(
    0,
    32,
  )
}

/**
 * Derive a one-way token from a locally persisted pairKey so the raw key never leaves the browser.
 */
export async function computePairToken(pairKey: string): Promise<string> {
  const input = textEncoder.encode(`airpane-pair-token-v1:${pairKey}`)
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', input)
      return Array.from(new Uint8Array(digest).slice(0, 16))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    } catch {
      // Fallback below
    }
  }
  return fnv1aFallbackHex(input)
}

function isPublicCandidateIp(raw: string): boolean {
  const ip = raw.trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase()
  if (!ip || ip.endsWith('.local')) return false

  // IPv4 check
  const v4Parts = ip.split('.')
  if (v4Parts.length === 4) {
    const nums = v4Parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1))
    if (nums.some((n) => n < 0 || n > 255)) return false
    const [a, b] = nums
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64.0.0/10
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return false
    }
    return true
  }

  // Public global IPv6 check (2000::/3 covers global unicast 2xxx: and 3xxx:)
  if (ip.includes(':')) {
    if (
      ip === '::' ||
      ip === '::1' ||
      ip.startsWith('fe80:') ||
      ip.startsWith('fc') ||
      ip.startsWith('fd') ||
      ip.startsWith('ff') ||
      ip.startsWith('::ffff:')
    ) {
      return false
    }
    return /^[23][0-9a-f]{0,3}:/i.test(ip)
  }

  return false
}

function extractIpFromIceCandidate(candidate: RTCIceCandidate): { ip: string; type: string } | null {
  const raw = candidate.candidate || ''
  // Standard SDP candidate format:
  // candidate:<foundation> <component> <protocol> <priority> <ip> <port> typ <type> ...
  const parts = raw.trim().split(/\s+/)
  const typIdx = parts.indexOf('typ')
  const candType =
    (candidate as RTCIceCandidate & { type?: string | null }).type ||
    (typIdx !== -1 && parts[typIdx + 1] ? parts[typIdx + 1] : '')
  const address =
    (candidate as RTCIceCandidate & { address?: string | null }).address ||
    (parts.length >= 6 ? parts[4] : '')
  if (!address) return null
  return { ip: address.trim(), type: candType.toLowerCase() }
}

const NEARBY_STUN_PROBE_SERVERS: RTCIceServer[] = [
  // IPv4 STUN servers first so dual-stack/IPv6-preferring phones still uncover their carrier IPv4
  { urls: ['stun:stun.miwifi.com:3478', 'stun:stun.qq.com:3478'] },
  // Dual-stack STUN servers so IPv4-preferring laptops can also uncover any shared IPv6 /64
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
]

/**
 * Lightweight local-only WebRTC STUN probe to discover public IPv4 & IPv6 addresses
 * so devices on the same mobile hotspot (which often split IPv4 vs IPv6 across HTTPS)
 * can still auto-discover each other on the Nearby Radar.
 */
export function probeLocalPublicIps(options?: {
  timeoutMs?: number
  onUpdate?: (ips: string[]) => void
  signal?: AbortSignal
}): Promise<string[]> {
  if (typeof window === 'undefined' || typeof RTCPeerConnection === 'undefined') {
    return Promise.resolve([])
  }
  const timeoutMs = options?.timeoutMs ?? 2600
  const found = new Set<string>()
  let settled = false
  let pc: RTCPeerConnection | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  return new Promise<string[]>((resolve) => {
    const cleanup = () => {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      if (options?.signal) {
        options.signal.removeEventListener('abort', finish)
      }
      if (pc) {
        try {
          pc.onicecandidate = null
          pc.onicegatheringstatechange = null
          pc.close()
        } catch {
          // ignore
        }
        pc = null
      }
    }

    const finish = () => {
      if (settled) return
      settled = true
      cleanup()
      resolve(Array.from(found).slice(0, 4))
    }

    if (options?.signal?.aborted) {
      finish()
      return
    }
    options?.signal?.addEventListener('abort', finish, { once: true })

    try {
      pc = new RTCPeerConnection({ iceServers: NEARBY_STUN_PROBE_SERVERS })
      pc.createDataChannel('airpane-probe')

      pc.onicecandidate = (event) => {
        if (settled) return
        if (!event.candidate) {
          finish()
          return
        }
        const parsed = extractIpFromIceCandidate(event.candidate)
        if (!parsed) return
        // Collect public reflexive IPs (srflx/prflx) and global IPv6 host addresses
        const allowHostIpv6 = parsed.type === 'host' && parsed.ip.includes(':')
        if (
          (parsed.type === 'srflx' || parsed.type === 'prflx' || allowHostIpv6) &&
          isPublicCandidateIp(parsed.ip)
        ) {
          const prevSize = found.size
          found.add(parsed.ip)
          if (found.size > prevSize) {
            options?.onUpdate?.(Array.from(found).slice(0, 4))
          }
          // Stop early once we have both a public IPv4 and a public IPv6
          const hasV4 = Array.from(found).some((ip) => ip.includes('.'))
          const hasV6 = Array.from(found).some((ip) => ip.includes(':'))
          if (hasV4 && hasV6) {
            finish()
          }
        }
      }

      pc.onicegatheringstatechange = () => {
        if (pc?.iceGatheringState === 'complete') {
          finish()
        }
      }

      timer = setTimeout(finish, timeoutMs)

      void pc
        .createOffer()
        .then((offer) => pc?.setLocalDescription(offer))
        .catch(() => {
          finish()
        })
    } catch {
      finish()
    }
  })
}
