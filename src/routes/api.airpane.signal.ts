import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createFileRoute } from '@tanstack/react-router'

type PeerRole = 'host' | 'guest'
type SignalKind = 'offer' | 'answer' | 'ice' | 'bye' | 'reconnect'

interface PeerInfo {
  name: string
  platform: 'desktop' | 'mobile'
}

interface QueuedSignal {
  seq: number
  epoch: number
  kind: SignalKind
  payload: unknown
}

interface RoomRow {
  room_id: string
  host_token: string
  guest_token: string | null
  guest_client_id: string | null
  host_name: string
  host_platform: string
  guest_name: string | null
  guest_platform: string | null
  host_connected: number
  guest_connected: number
  epoch: number
  last_reconnect_at: number
  created_at: number
  expires_at: number
}

interface SignalRow {
  seq: number
  epoch: number
  kind: string
  payload_json: string
}

const ROOM_TTL_MS = 15 * 60 * 1000
const RECONNECT_COALESCE_MS = 5000
const PURGE_MIN_INTERVAL_MS = 10 * 1000
const PRESENCE_TTL_MS = 12 * 1000
const SAME_DEVICE_STALE_MS = 4500
const INVITE_TTL_MS = 45 * 1000
const MAX_ROOMS = 500
const MAX_PRESENCE_PEERS = 2000
const MAX_QUEUE_LEN = 128
const MAX_BODY_BYTES = 32 * 1024
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

interface PresenceRow {
  peer_id: string
  device_id: string | null
  network_hash: string
  display_name: string
  device_model: string
  platform: string
  room_id: string | null
  invite_room_id: string | null
  invite_from_peer_id: string | null
  invite_from_name: string | null
  invite_from_platform: string | null
  invite_at: number
  last_seen: number
}

let cachedDb: DatabaseSync | null = null
let lastPurgeAt = 0

function resolveSignalDbPath(): string {
  if (process.env.AIRPANE_SIGNAL_DB_PATH?.trim()) {
    return path.resolve(process.env.AIRPANE_SIGNAL_DB_PATH.trim())
  }
  if (process.env.PANETOOL_DATA_DIR?.trim()) {
    return path.join(path.resolve(process.env.PANETOOL_DATA_DIR.trim()), 'airpane-signal.sqlite')
  }

  // In production PM2 cluster layout (/home/web/panetool/current -> releases/<id>),
  // store the ephemeral SQLite WAL file in the shared directory so all cluster workers
  // and zero-downtime reloads share signaling state without systemd-tmpfiles cleanup risk.
  const cwd = process.cwd()
  for (const rel of ['../shared', '../../shared']) {
    const candidate = path.resolve(cwd, rel)
    if (existsSync(path.join(candidate, 'logs'))) {
      return path.join(candidate, 'airpane-signal.sqlite')
    }
  }

  const uid = typeof process.getuid === 'function' ? String(process.getuid()) : 'default'
  return path.join(os.tmpdir(), `panetool-airpane-signal-${uid}.sqlite`)
}

function getSignalDb(): DatabaseSync {
  if (cachedDb) return cachedDb

  const dbPath = resolveSignalDbPath()
  let db: DatabaseSync
  try {
    mkdirSync(path.dirname(dbPath), { recursive: true })
    db = new DatabaseSync(dbPath)
    try {
      chmodSync(dbPath, 0o600)
    } catch {
      // Ignore chmod failures on platforms that do not support POSIX modes
    }
  } catch {
    db = new DatabaseSync(':memory:')
  }

  // Always configure busy_timeout BEFORE WAL/DDL so concurrent PM2 worker boots wait cleanly.
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS airpane_rooms (
      room_id TEXT PRIMARY KEY,
      host_token TEXT NOT NULL,
      guest_token TEXT,
      guest_client_id TEXT,
      host_name TEXT NOT NULL,
      host_platform TEXT NOT NULL,
      guest_name TEXT,
      guest_platform TEXT,
      host_connected INTEGER NOT NULL DEFAULT 0,
      guest_connected INTEGER NOT NULL DEFAULT 0,
      epoch INTEGER NOT NULL DEFAULT 1,
      last_reconnect_at INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS airpane_signals (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id TEXT NOT NULL,
      target_role TEXT NOT NULL,
      epoch INTEGER NOT NULL DEFAULT 1,
      kind TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_airpane_signals_lookup
      ON airpane_signals (room_id, target_role, seq);

    CREATE INDEX IF NOT EXISTS idx_airpane_rooms_expires
      ON airpane_rooms (expires_at);

    CREATE TABLE IF NOT EXISTS airpane_presence (
      peer_id TEXT PRIMARY KEY,
      device_id TEXT,
      network_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      device_model TEXT NOT NULL,
      platform TEXT NOT NULL,
      room_id TEXT,
      invite_room_id TEXT,
      invite_from_peer_id TEXT,
      invite_from_name TEXT,
      invite_from_platform TEXT,
      invite_at INTEGER NOT NULL DEFAULT 0,
      last_seen INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_airpane_presence_net
      ON airpane_presence (network_hash, last_seen);

    CREATE TABLE IF NOT EXISTS airpane_presence_keys (
      peer_id TEXT NOT NULL,
      match_key TEXT NOT NULL,
      key_kind TEXT NOT NULL,
      last_seen INTEGER NOT NULL,
      PRIMARY KEY (peer_id, match_key)
    );

    CREATE INDEX IF NOT EXISTS idx_airpane_presence_keys_lookup
      ON airpane_presence_keys (match_key, last_seen);
  `)

  // Safe schema migration for existing SQLite files from older releases
  const migrations = [
    'ALTER TABLE airpane_rooms ADD COLUMN epoch INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE airpane_rooms ADD COLUMN last_reconnect_at INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE airpane_signals ADD COLUMN epoch INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE airpane_rooms ADD COLUMN guest_client_id TEXT',
    'ALTER TABLE airpane_presence ADD COLUMN device_id TEXT',
  ]
  for (const sql of migrations) {
    try {
      db.exec(sql)
    } catch {
      // Column already exists
    }
  }
  try {
    db.exec(
      'CREATE INDEX IF NOT EXISTS idx_airpane_presence_device ON airpane_presence (device_id, last_seen)',
    )
  } catch {
    // Ignore if index creation fails
  }

  cachedDb = db
  return db
}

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

function deleteRoomById(db: DatabaseSync, roomId: string): void {
  db.prepare('DELETE FROM airpane_signals WHERE room_id = ?').run(roomId)
  db.prepare('DELETE FROM airpane_rooms WHERE room_id = ?').run(roomId)
}

function purgeExpiredRooms(db: DatabaseSync, now = Date.now(), force = false): void {
  if (!force && now - lastPurgeAt < PURGE_MIN_INTERVAL_MS) return
  lastPurgeAt = now

  db.prepare(
    'DELETE FROM airpane_signals WHERE room_id IN (SELECT room_id FROM airpane_rooms WHERE expires_at <= ?)',
  ).run(now)
  db.prepare('DELETE FROM airpane_rooms WHERE expires_at <= ?').run(now)

  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM airpane_rooms')
    .get() as { cnt: number | bigint } | undefined
  const totalRooms = Number(countRow?.cnt ?? 0)
  if (totalRooms > MAX_ROOMS) {
    const excess = totalRooms - MAX_ROOMS
    const oldestRows = db
      .prepare('SELECT room_id FROM airpane_rooms ORDER BY created_at ASC LIMIT ?')
      .all(excess) as Array<{ room_id: string }>
    for (const row of oldestRows) {
      deleteRoomById(db, row.room_id)
    }
  }
}

function getActiveRoom(db: DatabaseSync, roomId: string, now: number): RoomRow | undefined {
  if (!roomId) return undefined
  return db
    .prepare('SELECT * FROM airpane_rooms WHERE room_id = ? AND expires_at > ?')
    .get(roomId, now) as RoomRow | undefined
}

function getOpenWaitingRoom(db: DatabaseSync, roomId: string, now: number): RoomRow | undefined {
  const room = getActiveRoom(db, roomId, now)
  if (!room || room.guest_token) return undefined
  return room
}

function isPresenceInviteValid(
  db: DatabaseSync,
  row: PresenceRow | undefined,
  cutoff: number,
  now: number,
): boolean {
  if (!row?.invite_room_id) return false
  if (now - Number(row.invite_at ?? 0) >= INVITE_TTL_MS) return false
  if (!getOpenWaitingRoom(db, row.invite_room_id, now)) return false
  if (row.invite_from_peer_id) {
    const senderAlive = db
      .prepare('SELECT 1 AS ok FROM airpane_presence WHERE peer_id = ? AND last_seen > ? LIMIT 1')
      .get(row.invite_from_peer_id, cutoff) as { ok?: number } | undefined
    if (!senderAlive) return false
  }
  return true
}

function generateCandidateRoomId(): string {
  const bytes = randomBytes(6)
  let id = ''
  for (let i = 0; i < 6; i++) {
    id += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length]
  }
  return id
}

function generateToken(): string {
  return randomBytes(18).toString('base64url')
}

function normalizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

function normalizeClientId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64)
  return cleaned.length >= 8 ? cleaned : null
}

function normalizePeerInfo(rawName: unknown, rawPlatform: unknown): PeerInfo {
  const name =
    typeof rawName === 'string' && rawName.trim()
      ? rawName.trim().slice(0, 40)
      : 'PaneTool Device'
  const platform = rawPlatform === 'mobile' ? 'mobile' : 'desktop'
  return { name, platform }
}

function toPeerInfo(name: string | null, platform: string | null): PeerInfo | null {
  if (!name) return null
  return {
    name,
    platform: platform === 'mobile' ? 'mobile' : 'desktop',
  }
}

function parseIpv4Octets(raw: string): [number, number, number, number] | null {
  const parts = raw.split('.')
  if (parts.length !== 4) return null
  const out: number[] = []
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const num = Number(part)
    if (num < 0 || num > 255) return null
    out.push(num)
  }
  return [out[0], out[1], out[2], out[3]]
}

function isPrivateOrLoopbackIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets
  return (
    a === 127 || // 127.0.0.0/8 loopback
    a === 10 || // 10.0.0.0/8 private
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12 private
    (a === 192 && b === 168) || // 192.168.0.0/16 private
    (a === 169 && b === 254) // 169.254.0.0/16 link-local
  )
}

function expandIpv6Groups(raw: string): number[] | null {
  if (!raw || !raw.includes(':')) return null
  let work = raw
  const lastColon = work.lastIndexOf(':')
  const tail = work.slice(lastColon + 1)
  if (tail.includes('.')) {
    const octets = parseIpv4Octets(tail)
    if (!octets) return null
    const hi = ((octets[0] << 8) | octets[1]).toString(16)
    const lo = ((octets[2] << 8) | octets[3]).toString(16)
    work = `${work.slice(0, lastColon + 1)}${hi}:${lo}`
  }

  const doubleColonParts = work.split('::')
  if (doubleColonParts.length > 2) return null

  const parseSegment = (seg: string): number[] | null => {
    if (!seg) return []
    const pieces = seg.split(':')
    const nums: number[] = []
    for (const piece of pieces) {
      if (!/^[0-9a-f]{1,4}$/.test(piece)) return null
      nums.push(parseInt(piece, 16))
    }
    return nums
  }

  if (doubleColonParts.length === 1) {
    const groups = parseSegment(doubleColonParts[0])
    return groups && groups.length === 8 ? groups : null
  }

  const head = parseSegment(doubleColonParts[0])
  const tailGroups = parseSegment(doubleColonParts[1])
  if (!head || !tailGroups) return null
  const missing = 8 - (head.length + tailGroups.length)
  if (missing < 1) return null
  return [...head, ...new Array<number>(missing).fill(0), ...tailGroups]
}

function stripIpDecorations(raw: string): string {
  let ip = raw.trim().replace(/^["']+|["']+$/g, '').trim()
  if (!ip) return ''
  // Bracketed IPv6 with optional :port, e.g. "[2409:8900::1]:443"
  if (ip.startsWith('[')) {
    const closeIdx = ip.indexOf(']')
    if (closeIdx !== -1) {
      ip = ip.slice(1, closeIdx)
    }
  } else if (ip.includes('.')) {
    // IPv4 with optional :port (leave IPv4-mapped IPv6 like "::ffff:1.2.3.4" intact)
    const firstColon = ip.indexOf(':')
    if (firstColon !== -1 && firstColon === ip.lastIndexOf(':')) {
      ip = ip.slice(0, firstColon)
    }
  }
  const zoneIdx = ip.indexOf('%')
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx)
  }
  return ip.trim().toLowerCase()
}

function normalizeClientNetworkKey(raw: string): string {
  const ip = stripIpDecorations(raw)
  if (!ip || ip === 'localhost' || ip === 'local-loopback') {
    return 'local-lan'
  }

  const ipv4 = parseIpv4Octets(ip)
  if (ipv4) {
    return isPrivateOrLoopbackIpv4(ipv4)
      ? 'local-lan'
      : `v4:${ipv4[0]}.${ipv4[1]}.${ipv4[2]}.${ipv4[3]}`
  }

  const ipv6 = expandIpv6Groups(ip)
  if (ipv6) {
    // IPv4-mapped IPv6 (::ffff:0:0/96) -> unwrap to canonical IPv4
    const isIpv4Mapped =
      ipv6[0] === 0 &&
      ipv6[1] === 0 &&
      ipv6[2] === 0 &&
      ipv6[3] === 0 &&
      ipv6[4] === 0 &&
      ipv6[5] === 0xffff
    if (isIpv4Mapped) {
      const mapped: [number, number, number, number] = [
        ipv6[6] >> 8,
        ipv6[6] & 0xff,
        ipv6[7] >> 8,
        ipv6[7] & 0xff,
      ]
      return isPrivateOrLoopbackIpv4(mapped)
        ? 'local-lan'
        : `v4:${mapped[0]}.${mapped[1]}.${mapped[2]}.${mapped[3]}`
    }

    // Loopback (::1), unspecified (::), link-local (fe80::/10), or ULA (fc00::/7)
    const isLoopbackOrUnspecified =
      ipv6[0] === 0 &&
      ipv6[1] === 0 &&
      ipv6[2] === 0 &&
      ipv6[3] === 0 &&
      ipv6[4] === 0 &&
      ipv6[5] === 0 &&
      ipv6[6] === 0 &&
      (ipv6[7] === 0 || ipv6[7] === 1)
    const isLinkLocal = (ipv6[0] & 0xffc0) === 0xfe80
    const isUniqueLocal = (ipv6[0] & 0xfe00) === 0xfc00
    if (isLoopbackOrUnspecified || isLinkLocal || isUniqueLocal) {
      return 'local-lan'
    }

    // Public IPv6: normalize to /64 subnet prefix so devices on the same Wi-Fi LAN or
    // 4G/5G mobile hotspot (which share a /64 prefix with distinct random /128 IIDs) match.
    const prefix64 = ipv6
      .slice(0, 4)
      .map((g) => g.toString(16).padStart(4, '0'))
      .join(':')
    return `v6:${prefix64}::/64`
  }

  return `raw:${ip}`
}

function hashDailyScopedKey(scope: string, rawKey: string, now: number): string {
  const dayKey = new Date(now).toISOString().slice(0, 10)
  return createHash('sha256')
    .update(`airpane-${scope}-v1:${dayKey}:${rawKey}`)
    .digest('hex')
    .slice(0, 24)
}

function normalizePublicNetworkKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 64) return null
  const key = normalizeClientNetworkKey(trimmed)
  // Strictly allow only canonical public IPv4 or public IPv6 /64 keys (never private/loopback/raw)
  if (!key.startsWith('v4:') && !key.startsWith('v6:')) return null
  // Also reject CGNAT 100.64.0.0/10 and multicast/reserved IPv4 ranges
  if (key.startsWith('v4:')) {
    const octets = parseIpv4Octets(key.slice(3))
    if (!octets) return null
    const [a, b] = octets
    if (a === 0 || (a === 100 && b >= 64 && b <= 127) || a >= 224) return null
  }
  return key
}

function normalizePairToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim().toLowerCase()
  if (!/^[a-z0-9_-]{16,64}$/.test(cleaned)) return null
  return cleaned
}

function extractClientNetworkHash(request: Request, now: number): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim()
  const realIp = request.headers.get('x-real-ip')?.trim()
  const fwdIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const networkKey = normalizeClientNetworkKey(cfIp || realIp || fwdIp || 'local-loopback')
  // Daily rotating hash so raw client IPs are never persisted on disk
  return hashDailyScopedKey('lan', networkKey, now)
}

function purgeExpiredPresence(db: DatabaseSync, now: number): void {
  const cutoff = now - PRESENCE_TTL_MS
  db.prepare('DELETE FROM airpane_presence WHERE last_seen <= ?').run(cutoff)
  db.prepare('DELETE FROM airpane_presence_keys WHERE last_seen <= ?').run(cutoff)
  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM airpane_presence')
    .get() as { cnt: number | bigint } | undefined
  const total = Number(countRow?.cnt ?? 0)
  if (total > MAX_PRESENCE_PEERS) {
    const excess = total - MAX_PRESENCE_PEERS
    const stalePeers = db
      .prepare('SELECT peer_id FROM airpane_presence ORDER BY last_seen ASC LIMIT ?')
      .all(excess) as Array<{ peer_id: string }>
    const delPresence = db.prepare('DELETE FROM airpane_presence WHERE peer_id = ?')
    const delKeys = db.prepare('DELETE FROM airpane_presence_keys WHERE peer_id = ?')
    for (const row of stalePeers) {
      delPresence.run(row.peer_id)
      delKeys.run(row.peer_id)
    }
  }
}

function normalizePeerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64)
  return cleaned.length >= 6 ? cleaned : null
}

function normalizeTextField(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  return trimmed ? trimmed.slice(0, maxLen) : fallback
}

function resolvePeerRole(room: RoomRow, token: string): PeerRole | null {
  if (!token) return null
  if (token === room.host_token) return 'host'
  if (room.guest_token && token === room.guest_token) return 'guest'
  return null
}

function isValidSignalKind(kind: unknown): kind is SignalKind {
  return (
    kind === 'offer' ||
    kind === 'answer' ||
    kind === 'ice' ||
    kind === 'bye' ||
    kind === 'reconnect'
  )
}

export const Route = createFileRoute('/api/airpane/signal')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const db = getSignalDb()
        const now = Date.now()
        const url = new URL(request.url)
        const roomId = normalizeRoomId(url.searchParams.get('roomId'))
        const token = url.searchParams.get('token')?.trim() ?? ''
        const since = Math.max(0, Number(url.searchParams.get('since') ?? '0') || 0)

        const room = getActiveRoom(db, roomId, now)
        if (!room) {
          return jsonResponse({ error: 'Room not found or expired' }, 404)
        }
        const role = resolvePeerRole(room, token)
        if (!role) {
          return jsonResponse({ error: 'Unauthorized peer token' }, 403)
        }

        const currentEpoch = Math.max(1, Number(room.epoch ?? 1))
        const rows = db
          .prepare(
            `SELECT seq, epoch, kind, payload_json
             FROM airpane_signals
             WHERE room_id = ? AND target_role = ? AND seq > ? AND epoch = ?
             ORDER BY seq ASC`,
          )
          .all(room.room_id, role, since, currentEpoch) as unknown as SignalRow[]

        const messages: QueuedSignal[] = []
        for (const row of rows) {
          if (!isValidSignalKind(row.kind)) continue
          let payload: unknown = null
          try {
            payload = JSON.parse(row.payload_json)
          } catch {
            payload = null
          }
          messages.push({
            seq: Number(row.seq),
            epoch: Math.max(1, Number(row.epoch ?? currentEpoch)),
            kind: row.kind,
            payload,
          })
        }

        const nextSeq =
          messages.length > 0 ? messages[messages.length - 1].seq : since

        return jsonResponse({
          roomId: room.room_id,
          role,
          epoch: currentEpoch,
          peerJoined: role === 'host' ? Boolean(room.guest_token) : true,
          peerInfo:
            role === 'host'
              ? toPeerInfo(room.guest_name, room.guest_platform)
              : toPeerInfo(room.host_name, room.host_platform),
          messages,
          nextSeq,
          expiresAt: Number(room.expires_at),
        })
      },
      POST: async ({ request }) => {
        const db = getSignalDb()
        const now = Date.now()
        purgeExpiredRooms(db, now)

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

        if (action === 'create') {
          purgeExpiredRooms(db, now, true)
          const hostToken = generateToken()
          const hostInfo = normalizePeerInfo(body.deviceName, body.platform)
          const expiresAt = now + ROOM_TTL_MS
          const insertStmt = db.prepare(
            `INSERT OR IGNORE INTO airpane_rooms
              (room_id, host_token, guest_token, host_name, host_platform, guest_name, guest_platform, host_connected, guest_connected, epoch, last_reconnect_at, created_at, expires_at)
             VALUES (?, ?, NULL, ?, ?, NULL, NULL, 0, 0, 1, 0, ?, ?)`,
          )

          let createdRoomId = ''
          for (let attempt = 0; attempt < 24; attempt++) {
            const candidate =
              attempt < 20
                ? generateCandidateRoomId()
                : randomBytes(4).toString('hex').toUpperCase().slice(0, 6)
            const res = insertStmt.run(
              candidate,
              hostToken,
              hostInfo.name,
              hostInfo.platform,
              now,
              expiresAt,
            )
            if (Number(res.changes) === 1) {
              createdRoomId = candidate
              break
            }
          }

          if (!createdRoomId) {
            return jsonResponse({ error: 'Failed to allocate pairing room' }, 503)
          }

          return jsonResponse({
            roomId: createdRoomId,
            role: 'host',
            token: hostToken,
            epoch: 1,
            expiresAt,
          })
        }

        if (action === 'join') {
          const roomId = normalizeRoomId(body.roomId)
          const room = getActiveRoom(db, roomId, now)
          if (!room) {
            return jsonResponse({ error: 'Pairing code not found or expired' }, 404)
          }

          const guestToken = generateToken()
          const guestInfo = normalizePeerInfo(body.deviceName, body.platform)
          const clientId = normalizeClientId(body.clientId)
          const previousToken =
            typeof body.previousToken === 'string' ? body.previousToken.trim() : ''
          const expiresAt = now + ROOM_TTL_MS

          if (!room.guest_token) {
            const updateRes = db
              .prepare(
                `UPDATE airpane_rooms
                 SET guest_token = ?, guest_client_id = ?, guest_name = ?, guest_platform = ?, expires_at = ?
                 WHERE room_id = ? AND guest_token IS NULL AND expires_at > ?`,
              )
              .run(
                guestToken,
                clientId,
                guestInfo.name,
                guestInfo.platform,
                expiresAt,
                room.room_id,
                now,
              )

            if (Number(updateRes.changes) === 1) {
              return jsonResponse({
                roomId: room.room_id,
                role: 'guest',
                token: guestToken,
                epoch: Math.max(1, Number(room.epoch ?? 1)),
                peerInfo: toPeerInfo(room.host_name, room.host_platform),
                expiresAt,
                rejoined: false,
              })
            }
          }

          // Re-fetch latest room state in case of concurrent join or re-entry
          const latest = getActiveRoom(db, roomId, now)
          if (!latest) {
            return jsonResponse({ error: 'Pairing code not found or expired' }, 404)
          }

          const isSameToken = Boolean(
            previousToken && latest.guest_token && previousToken === latest.guest_token,
          )
          const isSameClient = Boolean(
            clientId && latest.guest_client_id && clientId === latest.guest_client_id,
          )
          const isIdleOrDisconnected =
            Number(latest.host_connected) === 0 && Number(latest.guest_connected) === 0

          if (!isSameToken && !isSameClient && !isIdleOrDisconnected) {
            return jsonResponse({ error: 'Room already paired with another device' }, 409)
          }

          // Allow the same mobile device (or a fresh peer when no active tunnel exists) to re-pair seamlessly.
          // Bump epoch, clear stale signals, rotate guest token so any stale tab is invalidated, and nudge host.
          const nextEpoch = Math.max(1, Number(latest.epoch ?? 1)) + 1
          const resolvedClientId = clientId ?? latest.guest_client_id ?? null

          db.prepare('DELETE FROM airpane_signals WHERE room_id = ?').run(latest.room_id)
          const rejoinRes = db
            .prepare(
              `UPDATE airpane_rooms
               SET guest_token = ?, guest_client_id = ?, guest_name = ?, guest_platform = ?,
                   host_connected = 0, guest_connected = 0,
                   epoch = ?, last_reconnect_at = ?, expires_at = ?
               WHERE room_id = ? AND expires_at > ?`,
            )
            .run(
              guestToken,
              resolvedClientId,
              guestInfo.name,
              guestInfo.platform,
              nextEpoch,
              now,
              expiresAt,
              latest.room_id,
              now,
            )

          if (Number(rejoinRes.changes) === 0) {
            return jsonResponse({ error: 'Pairing code not found or expired' }, 404)
          }

          db.prepare(
            `INSERT INTO airpane_signals (room_id, target_role, epoch, kind, payload_json, created_at)
             VALUES (?, 'host', ?, 'reconnect', ?, ?)`,
          ).run(
            latest.room_id,
            nextEpoch,
            JSON.stringify({ epoch: nextEpoch, initiator: 'guest' }),
            now,
          )

          return jsonResponse({
            roomId: latest.room_id,
            role: 'guest',
            token: guestToken,
            epoch: nextEpoch,
            peerInfo: toPeerInfo(latest.host_name, latest.host_platform),
            expiresAt,
            rejoined: true,
          })
        }

        if (action === 'signal') {
          const roomId = normalizeRoomId(body.roomId)
          const token = typeof body.token === 'string' ? body.token.trim() : ''
          const kind = body.kind
          const room = getActiveRoom(db, roomId, now)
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

          const currentEpoch = Math.max(1, Number(room.epoch ?? 1))
          const requestedEpoch =
            typeof body.epoch === 'number' && Number.isFinite(body.epoch)
              ? Math.floor(body.epoch)
              : currentEpoch
          if (requestedEpoch < currentEpoch) {
            return jsonResponse({ ok: false, stale: true, epoch: currentEpoch })
          }

          const targetRole: PeerRole = role === 'host' ? 'guest' : 'host'
          const payloadJson = JSON.stringify(body.payload ?? null)
          db.prepare(
            `INSERT INTO airpane_signals (room_id, target_role, epoch, kind, payload_json, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          ).run(room.room_id, targetRole, currentEpoch, kind, payloadJson, now)

          db.prepare(
            `DELETE FROM airpane_signals
             WHERE room_id = ? AND target_role = ?
               AND seq NOT IN (
                 SELECT seq FROM airpane_signals
                 WHERE room_id = ? AND target_role = ?
                 ORDER BY seq DESC LIMIT ?
               )`,
          ).run(room.room_id, targetRole, room.room_id, targetRole, MAX_QUEUE_LEN)

          const nextExpiresAt = now + ROOM_TTL_MS
          db.prepare('UPDATE airpane_rooms SET expires_at = ? WHERE room_id = ?').run(
            nextExpiresAt,
            room.room_id,
          )

          return jsonResponse({ ok: true, epoch: currentEpoch })
        }

        if (action === 'reconnect') {
          const roomId = normalizeRoomId(body.roomId)
          const token = typeof body.token === 'string' ? body.token.trim() : ''
          const room = getActiveRoom(db, roomId, now)
          if (!room) {
            return jsonResponse({ error: 'Room not found or expired' }, 404)
          }
          const role = resolvePeerRole(room, token)
          if (!role) {
            return jsonResponse({ error: 'Unauthorized peer token' }, 403)
          }

          const currentEpoch = Math.max(1, Number(room.epoch ?? 1))
          const clientEpoch =
            typeof body.epoch === 'number' && Number.isFinite(body.epoch)
              ? Math.floor(body.epoch)
              : 0
          const lastReconnectAt = Number(room.last_reconnect_at ?? 0)
          // Do NOT slide expires_at during reconnect retries; only live connected/keepalive
          // heartbeats extend room lifetime so abandoned rooms expire cleanly instead of looping forever.
          const currentExpiresAt = Number(room.expires_at)

          // Coalesce near-simultaneous reconnect requests from both peers into the same epoch
          const shouldCoalesce =
            currentEpoch > 1 &&
            now - lastReconnectAt < RECONNECT_COALESCE_MS &&
            clientEpoch < currentEpoch

          let nextEpoch = currentEpoch
          if (!shouldCoalesce) {
            nextEpoch = currentEpoch + 1
            db.prepare('DELETE FROM airpane_signals WHERE room_id = ?').run(room.room_id)
            db.prepare(
              `UPDATE airpane_rooms
               SET epoch = ?, last_reconnect_at = ?, host_connected = 0, guest_connected = 0
               WHERE room_id = ?`,
            ).run(nextEpoch, now, room.room_id)

            const targetRole: PeerRole = role === 'host' ? 'guest' : 'host'
            db.prepare(
              `INSERT INTO airpane_signals (room_id, target_role, epoch, kind, payload_json, created_at)
               VALUES (?, ?, ?, 'reconnect', ?, ?)`,
            ).run(
              room.room_id,
              targetRole,
              nextEpoch,
              JSON.stringify({ epoch: nextEpoch, initiator: role }),
              now,
            )
          }

          return jsonResponse({
            ok: true,
            roomId: room.room_id,
            role,
            epoch: nextEpoch,
            peerJoined: role === 'host' ? Boolean(room.guest_token) : true,
            peerInfo:
              role === 'host'
                ? toPeerInfo(room.guest_name, room.guest_platform)
                : toPeerInfo(room.host_name, room.host_platform),
            expiresAt: currentExpiresAt,
          })
        }

        if (action === 'connected' || action === 'keepalive') {
          const roomId = normalizeRoomId(body.roomId)
          const token = typeof body.token === 'string' ? body.token.trim() : ''
          const room = getActiveRoom(db, roomId, now)
          if (!room) {
            return jsonResponse({ ok: false, expired: true }, 404)
          }
          const role = resolvePeerRole(room, token)
          if (!role) {
            return jsonResponse({ error: 'Unauthorized peer token' }, 403)
          }

          const hostConnected = role === 'host' ? 1 : Number(room.host_connected)
          const guestConnected = role === 'guest' ? 1 : Number(room.guest_connected)
          const nextExpiresAt = now + ROOM_TTL_MS

          // Keep room token alive (15 min sliding TTL) so mobile lock/network drop can auto-reconnect without re-scanning QR.
          // Discard old handshake signals once both peers are connected to keep zero unnecessary metadata.
          if (action === 'connected' && hostConnected === 1 && guestConnected === 1) {
            db.prepare('DELETE FROM airpane_signals WHERE room_id = ?').run(room.room_id)
          }
          db.prepare(
            `UPDATE airpane_rooms
             SET host_connected = ?, guest_connected = ?, expires_at = ?
             WHERE room_id = ?`,
          ).run(hostConnected, guestConnected, nextExpiresAt, room.room_id)

          return jsonResponse({
            ok: true,
            epoch: Math.max(1, Number(room.epoch ?? 1)),
            expiresAt: nextExpiresAt,
          })
        }

        if (action === 'close') {
          const roomId = normalizeRoomId(body.roomId)
          const token = typeof body.token === 'string' ? body.token.trim() : ''
          const room = getActiveRoom(db, roomId, now)
          if (room && resolvePeerRole(room, token)) {
            deleteRoomById(db, room.room_id)
          }
          return jsonResponse({ ok: true })
        }

        if (action === 'nearby_heartbeat') {
          const peerId = normalizePeerId(body.peerId)
          if (!peerId) {
            return jsonResponse({ error: 'Invalid peerId' }, 400)
          }
          const deviceId = normalizeClientId(body.deviceId)
          purgeExpiredPresence(db, now)
          const cutoff = now - PRESENCE_TTL_MS
          const networkHash = extractClientNetworkHash(request, now)
          const discoverable = body.discoverable !== false

          if (!discoverable) {
            db.prepare('DELETE FROM airpane_presence WHERE peer_id = ?').run(peerId)
            db.prepare('DELETE FROM airpane_presence_keys WHERE peer_id = ?').run(peerId)
            if (deviceId) {
              const siblings = db
                .prepare('SELECT peer_id FROM airpane_presence WHERE device_id = ?')
                .all(deviceId) as Array<{ peer_id: string }>
              const delP = db.prepare('DELETE FROM airpane_presence WHERE peer_id = ?')
              const delK = db.prepare('DELETE FROM airpane_presence_keys WHERE peer_id = ?')
              for (const sib of siblings) {
                delP.run(sib.peer_id)
                delK.run(sib.peer_id)
              }
            }
            return jsonResponse({ ok: true, peers: [], invite: null })
          }

          const displayName = normalizeTextField(body.displayName, 'PaneTool Device', 40)
          const deviceModel = normalizeTextField(body.deviceModel, 'Browser', 32)
          const platform = body.platform === 'mobile' ? 'mobile' : 'desktop'
          const candidateRoomId = normalizeRoomId(body.roomId)
          // Only advertise open, unpaired host rooms so remote devices never click into an already-paired room
          const activeRoom =
            candidateRoomId.length >= 4 && getOpenWaitingRoom(db, candidateRoomId, now)
              ? candidateRoomId
              : null

          const existing = db
            .prepare('SELECT * FROM airpane_presence WHERE peer_id = ?')
            .get(peerId) as PresenceRow | undefined

          let inviteSource: PresenceRow | undefined = isPresenceInviteValid(
            db,
            existing,
            cutoff,
            now,
          )
            ? existing
            : undefined

          // If this device reloaded into a fresh tab peerId right as an invite arrived, inherit the freshest valid invite
          if (!inviteSource && deviceId) {
            const siblingInvites = db
              .prepare(
                `SELECT * FROM airpane_presence
                 WHERE device_id = ? AND peer_id != ? AND invite_room_id IS NOT NULL
                 ORDER BY invite_at DESC
                 LIMIT 5`,
              )
              .all(deviceId, peerId) as unknown as PresenceRow[]
            for (const sib of siblingInvites) {
              if (isPresenceInviteValid(db, sib, cutoff, now)) {
                inviteSource = sib
                break
              }
            }
          }

          // Clean up stale ghost tabs belonging to the same device (e.g. after reload, tab kill, or network switch)
          if (deviceId) {
            const staleSiblings = db
              .prepare(
                `SELECT peer_id FROM airpane_presence
                 WHERE device_id = ? AND peer_id != ? AND last_seen <= ?`,
              )
              .all(deviceId, peerId, now - SAME_DEVICE_STALE_MS) as Array<{ peer_id: string }>
            if (staleSiblings.length > 0) {
              const delP = db.prepare('DELETE FROM airpane_presence WHERE peer_id = ?')
              const delK = db.prepare('DELETE FROM airpane_presence_keys WHERE peer_id = ?')
              for (const sib of staleSiblings) {
                delP.run(sib.peer_id)
                delK.run(sib.peer_id)
              }
            }
          }

          const keepInvite = Boolean(inviteSource?.invite_room_id)

          db.prepare(
            `INSERT INTO airpane_presence
              (peer_id, device_id, network_hash, display_name, device_model, platform, room_id, invite_room_id, invite_from_peer_id, invite_from_name, invite_from_platform, invite_at, last_seen)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(peer_id) DO UPDATE SET
               device_id = COALESCE(excluded.device_id, airpane_presence.device_id),
               network_hash = excluded.network_hash,
               display_name = excluded.display_name,
               device_model = excluded.device_model,
               platform = excluded.platform,
               room_id = excluded.room_id,
               invite_room_id = excluded.invite_room_id,
               invite_from_peer_id = excluded.invite_from_peer_id,
               invite_from_name = excluded.invite_from_name,
               invite_from_platform = excluded.invite_from_platform,
               invite_at = excluded.invite_at,
               last_seen = excluded.last_seen`,
          ).run(
            peerId,
            deviceId,
            networkHash,
            displayName,
            deviceModel,
            platform,
            activeRoom,
            keepInvite ? (inviteSource?.invite_room_id ?? null) : null,
            keepInvite ? (inviteSource?.invite_from_peer_id ?? null) : null,
            keepInvite ? (inviteSource?.invite_from_name ?? null) : null,
            keepInvite ? (inviteSource?.invite_from_platform ?? null) : null,
            keepInvite ? Number(inviteSource?.invite_at ?? 0) : 0,
            now,
          )

          // Build multi-key discovery set:
          // 1. primary HTTP network hash (server-verified)
          // 2. alt STUN-discovered public IPv4 / IPv6 /64 hashes (bridges hotspot dual-stack splits & HTTP proxies)
          // 3. pair tokens from previously DTLS-paired devices (works across any CGNAT / hotspot / VPN)
          const keyEntries = new Map<string, 'primary' | 'alt' | 'pair'>()
          keyEntries.set(`net:${networkHash}`, 'primary')

          if (Array.isArray(body.altIps)) {
            let addedAlt = 0
            for (const rawIp of body.altIps) {
              if (addedAlt >= 4) break
              const pubKey = normalizePublicNetworkKey(rawIp)
              if (!pubKey) continue
              const matchKey = `net:${hashDailyScopedKey('lan', pubKey, now)}`
              if (!keyEntries.has(matchKey)) {
                keyEntries.set(matchKey, 'alt')
                addedAlt++
              }
            }
          }

          if (Array.isArray(body.pairTokens)) {
            let addedPair = 0
            for (const rawTok of body.pairTokens) {
              if (addedPair >= 20) break
              const tok = normalizePairToken(rawTok)
              if (!tok) continue
              const matchKey = `pair:${hashDailyScopedKey('pair', tok, now)}`
              if (!keyEntries.has(matchKey)) {
                keyEntries.set(matchKey, 'pair')
                addedPair++
              }
            }
          }

          db.prepare('DELETE FROM airpane_presence_keys WHERE peer_id = ?').run(peerId)
          const insertKeyStmt = db.prepare(
            `INSERT OR REPLACE INTO airpane_presence_keys (peer_id, match_key, key_kind, last_seen)
             VALUES (?, ?, ?, ?)`,
          )
          for (const [matchKey, keyKind] of keyEntries.entries()) {
            insertKeyStmt.run(peerId, matchKey, keyKind, now)
          }

          const peerRows = (
            deviceId
              ? db
                  .prepare(
                    `SELECT p.peer_id, p.device_id, p.network_hash, p.display_name, p.device_model, p.platform, p.room_id, p.last_seen,
                            MAX(CASE
                              WHEN k_other.key_kind = 'pair' AND k_self.key_kind = 'pair' THEN 3
                              WHEN k_other.key_kind = 'primary' AND k_self.key_kind = 'primary' THEN 2
                              ELSE 1
                            END) AS match_trust
                     FROM airpane_presence_keys k_self
                     JOIN airpane_presence_keys k_other
                       ON k_other.match_key = k_self.match_key
                      AND k_other.peer_id != k_self.peer_id
                      AND k_other.last_seen > ?
                     JOIN airpane_presence p
                       ON p.peer_id = k_other.peer_id
                      AND p.last_seen > ?
                      AND (p.device_id IS NULL OR p.device_id != ?)
                     WHERE k_self.peer_id = ?
                     GROUP BY p.peer_id
                     ORDER BY p.last_seen DESC, match_trust DESC
                     LIMIT 64`,
                  )
                  .all(cutoff, cutoff, deviceId, peerId)
              : db
                  .prepare(
                    `SELECT p.peer_id, p.device_id, p.network_hash, p.display_name, p.device_model, p.platform, p.room_id, p.last_seen,
                            MAX(CASE
                              WHEN k_other.key_kind = 'pair' AND k_self.key_kind = 'pair' THEN 3
                              WHEN k_other.key_kind = 'primary' AND k_self.key_kind = 'primary' THEN 2
                              ELSE 1
                            END) AS match_trust
                     FROM airpane_presence_keys k_self
                     JOIN airpane_presence_keys k_other
                       ON k_other.match_key = k_self.match_key
                      AND k_other.peer_id != k_self.peer_id
                      AND k_other.last_seen > ?
                     JOIN airpane_presence p
                       ON p.peer_id = k_other.peer_id
                      AND p.last_seen > ?
                     WHERE k_self.peer_id = ?
                     GROUP BY p.peer_id
                     ORDER BY p.last_seen DESC, match_trust DESC
                     LIMIT 64`,
                  )
                  .all(cutoff, cutoff, peerId)
          ) as unknown as Array<{
            peer_id: string
            device_id: string | null
            network_hash: string
            display_name: string
            device_model: string
            platform: string
            room_id: string | null
            last_seen: number
            match_trust: number
          }>

          // Deduplicate peers so the same physical device never renders multiple duplicate cards
          // after network switches, tab reloads, or multi-tab usage.
          const dedupedByDevice = new Map<
            string,
            {
              peer_id: string
              device_id: string | null
              network_hash: string
              display_name: string
              device_model: string
              platform: string
              room_id: string | null
              last_seen: number
              match_trust: number
            }
          >()
          const knownDeviceSignatures = new Set<string>()
          const legacyBySignature = new Map<string, (typeof peerRows)[number]>()

          for (const row of peerRows) {
            const sig = `${row.display_name}\0${row.device_model}\0${row.platform}`
            if (row.device_id) {
              knownDeviceSignatures.add(sig)
              const prev = dedupedByDevice.get(row.device_id)
              if (!prev) {
                dedupedByDevice.set(row.device_id, row)
              } else {
                // Rows are ordered by last_seen DESC; keep freshest tab, upgrading match_trust if sibling had stronger key
                if (Number(row.match_trust) > Number(prev.match_trust)) {
                  prev.match_trust = row.match_trust
                }
              }
            } else {
              // Legacy client without device_id: keep freshest per signature if not already covered by a device_id row
              if (!legacyBySignature.has(sig)) {
                legacyBySignature.set(sig, row)
              }
            }
          }

          const mergedRows: Array<(typeof peerRows)[number]> = Array.from(dedupedByDevice.values())
          for (const [sig, row] of legacyBySignature.entries()) {
            if (!knownDeviceSignatures.has(sig)) {
              mergedRows.push(row)
            }
          }
          mergedRows.sort(
            (a, b) =>
              Number(b.match_trust ?? 1) - Number(a.match_trust ?? 1) ||
              Number(b.last_seen ?? 0) - Number(a.last_seen ?? 0),
          )

          const peers = mergedRows.slice(0, 32).map((row) => {
            const trust = Number(row.match_trust ?? 1)
            const matchKind: 'lan' | 'hotspot' | 'paired' =
              trust >= 3 ? 'paired' : trust === 2 ? 'lan' : 'hotspot'
            // Only expose an open, unpaired host roomId for server-verified primary-IP matches or mutually paired devices;
            // STUN alt-IP matches use the safe Ring/Invite confirmation flow so target always accepts explicitly.
            const exposedRoomId =
              trust >= 2 && row.room_id && getOpenWaitingRoom(db, row.room_id, now)
                ? row.room_id
                : null
            return {
              peerId: row.peer_id,
              name: row.display_name,
              deviceModel: row.device_model,
              platform: row.platform === 'mobile' ? 'mobile' : 'desktop',
              roomId: exposedRoomId,
              matchKind,
              lastSeen: Number(row.last_seen),
            }
          })

          const invite =
            keepInvite && inviteSource?.invite_room_id
              ? {
                  roomId: inviteSource.invite_room_id,
                  fromPeerId: inviteSource.invite_from_peer_id ?? '',
                  fromName: inviteSource.invite_from_name ?? 'Nearby Device',
                  fromPlatform:
                    inviteSource.invite_from_platform === 'mobile' ? 'mobile' : 'desktop',
                  invitedAt: Number(inviteSource.invite_at),
                }
              : null

          return jsonResponse({ ok: true, peers, invite })
        }

        if (action === 'nearby_invite') {
          const peerId = normalizePeerId(body.peerId)
          const targetPeerId = normalizePeerId(body.targetPeerId)
          const roomId = normalizeRoomId(body.roomId)
          if (!peerId || !targetPeerId || roomId.length < 4) {
            return jsonResponse({ error: 'Invalid invite parameters' }, 400)
          }
          const activeRoom = getOpenWaitingRoom(db, roomId, now)
          if (!activeRoom) {
            return jsonResponse({ error: 'Room not found or already paired' }, 404)
          }
          const networkHash = extractClientNetworkHash(request, now)
          const fromName = normalizeTextField(body.fromName, 'Nearby Device', 40)
          const fromPlatform = body.fromPlatform === 'mobile' ? 'mobile' : 'desktop'
          const cutoff = now - PRESENCE_TTL_MS

          const targetRow = db
            .prepare(
              'SELECT peer_id, device_id, network_hash FROM airpane_presence WHERE peer_id = ? AND last_seen > ?',
            )
            .get(targetPeerId, cutoff) as
            | { peer_id: string; device_id: string | null; network_hash: string }
            | undefined

          if (!targetRow || targetRow.peer_id === peerId) {
            return jsonResponse({ error: 'Nearby device offline' }, 404)
          }

          const senderRow = db
            .prepare('SELECT device_id FROM airpane_presence WHERE peer_id = ?')
            .get(peerId) as { device_id: string | null } | undefined
          if (senderRow?.device_id && targetRow.device_id && senderRow.device_id === targetRow.device_id) {
            return jsonResponse({ error: 'Cannot invite same device' }, 400)
          }

          // Authorize invite if peers share the same HTTP network_hash OR any active discovery key (STUN alt IP / paired token)
          const sharedKeyRow = db
            .prepare(
              `SELECT 1 AS ok
               FROM airpane_presence_keys k_self
               JOIN airpane_presence_keys k_target
                 ON k_target.match_key = k_self.match_key
               WHERE k_self.peer_id = ?
                 AND k_target.peer_id = ?
                 AND k_self.last_seen > ?
                 AND k_target.last_seen > ?
               LIMIT 1`,
            )
            .get(peerId, targetPeerId, cutoff, cutoff) as { ok?: number } | undefined

          if (!sharedKeyRow && targetRow.network_hash !== networkHash) {
            return jsonResponse({ error: 'Nearby device offline' }, 404)
          }

          // Deliver invite to the freshest active tab for that physical device (if it has a device_id)
          let deliveryPeerId = targetRow.peer_id
          if (targetRow.device_id) {
            const freshest = db
              .prepare(
                `SELECT peer_id FROM airpane_presence
                 WHERE device_id = ? AND last_seen > ?
                 ORDER BY last_seen DESC
                 LIMIT 1`,
              )
              .get(targetRow.device_id, cutoff) as { peer_id: string } | undefined
            if (freshest?.peer_id) {
              deliveryPeerId = freshest.peer_id
            }
          }

          const res = db
            .prepare(
              `UPDATE airpane_presence
               SET invite_room_id = ?, invite_from_peer_id = ?, invite_from_name = ?, invite_from_platform = ?, invite_at = ?
               WHERE peer_id = ? AND last_seen > ?`,
            )
            .run(
              activeRoom.room_id,
              peerId,
              fromName,
              fromPlatform,
              now,
              deliveryPeerId,
              cutoff,
            )

          if (Number(res.changes) === 0) {
            return jsonResponse({ error: 'Nearby device offline' }, 404)
          }
          return jsonResponse({ ok: true })
        }

        if (action === 'nearby_clear_invite') {
          const peerId = normalizePeerId(body.peerId)
          const deviceId = normalizeClientId(body.deviceId)
          if (peerId) {
            db.prepare(
              `UPDATE airpane_presence
               SET invite_room_id = NULL, invite_from_peer_id = NULL, invite_from_name = NULL, invite_from_platform = NULL, invite_at = 0
               WHERE peer_id = ?`,
            ).run(peerId)
          }
          if (deviceId) {
            db.prepare(
              `UPDATE airpane_presence
               SET invite_room_id = NULL, invite_from_peer_id = NULL, invite_from_name = NULL, invite_from_platform = NULL, invite_at = 0
               WHERE device_id = ?`,
            ).run(deviceId)
          }
          return jsonResponse({ ok: true })
        }

        if (action === 'nearby_leave') {
          const peerId = normalizePeerId(body.peerId)
          if (peerId) {
            db.prepare('DELETE FROM airpane_presence WHERE peer_id = ?').run(peerId)
            db.prepare('DELETE FROM airpane_presence_keys WHERE peer_id = ?').run(peerId)
          }
          return jsonResponse({ ok: true })
        }

        return jsonResponse({ error: 'Unsupported action' }, 400)
      },
    },
  },
})
