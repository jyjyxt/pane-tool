import { randomBytes } from 'node:crypto'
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
const RECONNECT_COALESCE_MS = 3000
const PURGE_MIN_INTERVAL_MS = 10 * 1000
const MAX_ROOMS = 500
const MAX_QUEUE_LEN = 128
const MAX_BODY_BYTES = 32 * 1024
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

let cachedDb: DatabaseSync | null = null
let lastPurgeAt = 0

function resolveSignalDbPath(): string {
  if (process.env.AIRPANE_SIGNAL_DB_PATH?.trim()) {
    return path.resolve(process.env.AIRPANE_SIGNAL_DB_PATH.trim())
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
  `)

  // Safe schema migration for existing SQLite files from older releases
  const migrations = [
    'ALTER TABLE airpane_rooms ADD COLUMN epoch INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE airpane_rooms ADD COLUMN last_reconnect_at INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE airpane_signals ADD COLUMN epoch INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE airpane_rooms ADD COLUMN guest_client_id TEXT',
  ]
  for (const sql of migrations) {
    try {
      db.exec(sql)
    } catch {
      // Column already exists
    }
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
          const nextExpiresAt = now + ROOM_TTL_MS

          // Coalesce near-simultaneous reconnect requests from both peers into the same epoch
          const shouldCoalesce =
            currentEpoch > 1 &&
            now - lastReconnectAt < RECONNECT_COALESCE_MS &&
            clientEpoch < currentEpoch

          let nextEpoch = currentEpoch
          if (shouldCoalesce) {
            db.prepare('UPDATE airpane_rooms SET expires_at = ? WHERE room_id = ?').run(
              nextExpiresAt,
              room.room_id,
            )
          } else {
            nextEpoch = currentEpoch + 1
            db.prepare('DELETE FROM airpane_signals WHERE room_id = ?').run(room.room_id)
            db.prepare(
              `UPDATE airpane_rooms
               SET epoch = ?, last_reconnect_at = ?, host_connected = 0, guest_connected = 0, expires_at = ?
               WHERE room_id = ?`,
            ).run(nextEpoch, now, nextExpiresAt, room.room_id)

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
            expiresAt: nextExpiresAt,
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

        return jsonResponse({ error: 'Unsupported action' }, 400)
      },
    },
  },
})
