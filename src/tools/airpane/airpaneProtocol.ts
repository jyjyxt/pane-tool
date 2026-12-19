export type AirPanePlatform = 'desktop' | 'mobile'

export interface AirPanePeerInfo {
  name: string
  platform: AirPanePlatform
}

export type AirPaneTextIntent = 'none' | 'copy' | 'airlock' | 'magnifier' | 'omni'

export type AirPaneRemoteCommand =
  | { command: 'open-tool'; toolId: string }
  | { command: 'magnifier-text'; text: string }
  | { command: 'open-airlock-text'; text: string }
  | { command: 'ping'; sentAt: number }

export type AirPaneControlMessage =
  | {
      type: 'hello'
      name: string
      platform: AirPanePlatform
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
      name: string
      mime: string
      size: number
      totalChunks: number
      targetToolId?: string
      fromScanner?: boolean
    }
  | {
      type: 'file-end'
      id: string
    }
  | {
      type: 'remote-command'
      action: AirPaneRemoteCommand
    }

export interface BinaryChunkHeader {
  id: string
  index: number
}

/** 60 KB chunk size stays comfortably under WebRTC SCTP message size limits on Safari/Chrome/Firefox. */
export const AIRPANE_CHUNK_BYTES = 60 * 1024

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

export function detectDeviceIdentity(): AirPanePeerInfo {
  if (typeof navigator === 'undefined') {
    return { name: 'PaneTool Desktop', platform: 'desktop' }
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
    name: `${os} · ${browser}`,
    platform: isMobile ? 'mobile' : 'desktop',
  }
}

export function formatRoomCode(code: string): string {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
}
