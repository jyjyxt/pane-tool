import { randomBytes } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'

type PeerRole = 'host' | 'guest'
type SignalKind = 'offer' | 'answer' | 'ice' | 'bye'

interface PeerInfo {
  name: string
  platform: 'desktop' | 'mobile'
}

interface QueuedSignal {
  seq: number
  kind: SignalKind
  payload: unknown
}

interface SignalRoom {
  roomId: string
  hostToken: string
  guestToken: string | null
  hostInfo: PeerInfo
  guestInfo: PeerInfo | null
  forHost: QueuedSignal[]
  forGuest: QueuedSignal[]
  nextHostSeq: number
  nextGuestSeq: number
  createdAt: number
  expiresAt: number
}

const ROOM_TTL_MS = 15 * 60 * 1000
const MAX_ROOMS = 500
const MAX_QUEUE_LEN = 128
const MAX_BODY_BYTES = 32 * 1024
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const rooms = new Map<string, SignalRoom>()

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}

function purgeExpiredRooms(now = Date.now()): void {
  for (const [id, room] of rooms) {
    if (room.expiresAt <= now) {
      rooms.delete(id)
    }
  }
  if (rooms.size > MAX_ROOMS) {
    const sorted = Array.from(rooms.values()).sort((a, b) => a.createdAt - b.createdAt)
    const excess = rooms.size - MAX_ROOMS
    for (let i = 0; i < excess; i++) {
      rooms.delete(sorted[i].roomId)
    }
  }
}

function generateRoomId(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = randomBytes(6)
    let id = ''
    for (let i = 0; i < 6; i++) {
      id += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length]
    }
    if (!rooms.has(id)) return id
  }
  return randomBytes(4).toString('hex').toUpperCase().slice(0, 6)
}

function generateToken(): string {
  return randomBytes(18).toString('base64url')
}

function normalizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

function normalizePeerInfo(rawName: unknown, rawPlatform: unknown): PeerInfo {
  const name =
    typeof rawName === 'string' && rawName.trim()
      ? rawName.trim().slice(0, 40)
      : 'PaneTool Device'
  const platform = rawPlatform === 'mobile' ? 'mobile' : 'desktop'
  return { name, platform }
}

function resolvePeerRole(room: SignalRoom, token: string): PeerRole | null {
  if (!token) return null
  if (token === room.hostToken) return 'host'
  if (room.guestToken && token === room.guestToken) return 'guest'
  return null
}

function isValidSignalKind(kind: unknown): kind is SignalKind {
  return kind === 'offer' || kind === 'answer' || kind === 'ice' || kind === 'bye'
}

export const Route = createFileRoute('/api/airpane/signal')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        purgeExpiredRooms()
        const url = new URL(request.url)
        const roomId = normalizeRoomId(url.searchParams.get('roomId'))
        const token = url.searchParams.get('token')?.trim() ?? ''
        const since = Math.max(0, Number(url.searchParams.get('since') ?? '0') || 0)

        const room = rooms.get(roomId)
        if (!room) {
          return jsonResponse({ error: 'Room not found or expired' }, 404)
        }
        const role = resolvePeerRole(room, token)
        if (!role) {
          return jsonResponse({ error: 'Unauthorized peer token' }, 403)
        }

        const queue = role === 'host' ? room.forHost : room.forGuest
        const messages = queue.filter((m) => m.seq > since)
        const nextSeq =
          messages.length > 0 ? messages[messages.length - 1].seq : since

        return jsonResponse({
          roomId: room.roomId,
          role,
          peerJoined: role === 'host' ? Boolean(room.guestToken) : true,
          peerInfo: role === 'host' ? room.guestInfo : room.hostInfo,
          messages,
          nextSeq,
          expiresAt: room.expiresAt,
        })
      },
      POST: async ({ request }) => {
        purgeExpiredRooms()

        const contentLength = Number(request.headers.get('content-length') ?? '0')
        if (contentLength > MAX_BODY_BYTES) {
          return jsonResponse({ error: 'Signaling payload too large' }, 413)
        }

        let rawText: string
        try {
          rawText = await request.text()
        } catch {
          return jsonResponse({ error: 'Invalid request body' }, 400)
        }

        if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
          return jsonResponse({ error: 'Signaling payload too large' }, 413)
        }

        let body: Record<string, unknown>
        try {
          const parsed = JSON.parse(rawText) as unknown
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return jsonResponse({ error: 'Expected JSON object' }, 400)
          }
          body = parsed as Record<string, unknown>
        } catch {
          return jsonResponse({ error: 'Malformed JSON' }, 400)
        }

        const action = typeof body.action === 'string' ? body.action : ''
        const now = Date.now()

        if (action === 'create') {
          const roomId = generateRoomId()
          const hostToken = generateToken()
          const hostInfo = normalizePeerInfo(body.deviceName, body.platform)
          const room: SignalRoom = {
            roomId,
            hostToken,
            guestToken: null,
            hostInfo,
            guestInfo: null,
            forHost: [],
            forGuest: [],
            nextHostSeq: 1,
            nextGuestSeq: 1,
            createdAt: now,
            expiresAt: now + ROOM_TTL_MS,
          }
          rooms.set(roomId, room)
          return jsonResponse({
            roomId,
            role: 'host',
            token: hostToken,
            expiresAt: room.expiresAt,
          })
        }

        if (action === 'join') {
          const roomId = normalizeRoomId(body.roomId)
          const room = rooms.get(roomId)
          if (!room) {
            return jsonResponse({ error: 'Pairing code not found or expired' }, 404)
          }
          if (room.guestToken) {
            return jsonResponse({ error: 'Room already paired with another device' }, 409)
          }
          room.guestToken = generateToken()
          room.guestInfo = normalizePeerInfo(body.deviceName, body.platform)
          room.expiresAt = now + ROOM_TTL_MS
          return jsonResponse({
            roomId: room.roomId,
            role: 'guest',
            token: room.guestToken,
            peerInfo: room.hostInfo,
            expiresAt: room.expiresAt,
          })
        }

        if (action === 'signal') {
          const roomId = normalizeRoomId(body.roomId)
          const token = typeof body.token === 'string' ? body.token.trim() : ''
          const kind = body.kind
          const room = rooms.get(roomId)
          if (!room) {
            return jsonResponse({ error: 'Room not found or expired' }, 404)
          }
          const role = resolvePeerRole(room, token)
          if (!role) {
            return jsonResponse({ error: 'Unauthorized peer token' }, 403)
          }
          if (!isValidSignalKind(kind)) {
            return jsonResponse({ error: 'Unsupported signal kind' }, 400)
          }

          // Deliver to the opposite peer's inbox
          if (role === 'host') {
            const seq = room.nextGuestSeq++
            room.forGuest.push({ seq, kind, payload: body.payload ?? null })
            if (room.forGuest.length > MAX_QUEUE_LEN) room.forGuest.shift()
          } else {
            const seq = room.nextHostSeq++
            room.forHost.push({ seq, kind, payload: body.payload ?? null })
            if (room.forHost.length > MAX_QUEUE_LEN) room.forHost.shift()
          }
          room.expiresAt = now + ROOM_TTL_MS
          return jsonResponse({ ok: true })
        }

        if (action === 'close') {
          const roomId = normalizeRoomId(body.roomId)
          const token = typeof body.token === 'string' ? body.token.trim() : ''
          const room = rooms.get(roomId)
          if (room && resolvePeerRole(room, token)) {
            rooms.delete(roomId)
          }
          return jsonResponse({ ok: true })
        }

        return jsonResponse({ error: 'Unsupported action' }, 400)
      },
    },
  },
})
