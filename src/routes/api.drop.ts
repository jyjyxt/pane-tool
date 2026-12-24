import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createFileRoute } from '@tanstack/react-router'

type DropKind = 'burn' | 'pickup' | 'raw'
type PayloadFormat = 'v1' | 'v2' | 'raw'

interface DropRow {
  id: string
  kind: DropKind
  payload_format: PayloadFormat
  ciphertext: string
  blob_name: string | null
  iv: string
  salt: string | null
  pass_verifier: string | null
  failed_attempts: number
  has_passphrase: number
  remaining_reads: number
  max_reads: number
  size_bytes: number
  delete_token: string
  pickup_lookup_id: string | null
  wrapped_key: string | null
  wrapped_iv: string | null
  pickup_salt: string | null
  pending_claim_token: string | null
  pending_claim_expires_at: number | null
  created_at: number
  expires_at: number
}

interface ReceiptRow {
  id: string
  delete_token_hash: string
  status: 'burned' | 'deleted'
  updated_at: number
  expires_at: number
}

const MAX_BODY_BYTES = 96 * 1024 // Legacy v1 JSON text cap
const MAX_RAW_TEXT_BYTES = 64 * 1024
const MAX_V2_CIPHERTEXT_BYTES = Math.floor(5.5 * 1024 * 1024) // Covers 5 MB payload + metadata + GCM tag
const MAX_TOTAL_BLOB_BYTES = 200 * 1024 * 1024 // 200 MB active encrypted blob budget
const MAX_ITEMS = 2000
const MIN_TTL_MS = 60 * 1000
const MAX_E2EE_TTL_MS = 24 * 60 * 60 * 1000
const MAX_RAW_TTL_MS = 10 * 60 * 1000 // Plaintext curl mode strictly capped at 10 min
const RECEIPT_TTL_MS = 15 * 60 * 1000 // Keep empty burn/delete status receipt for 15 min
const MAX_READS_CAP = 50
const MAX_PASSPHRASE_ATTEMPTS = 5
const PENDING_CLAIM_GRACE_MS = 60 * 1000 // 60s single-session retry window for flaky networks
const PURGE_MIN_INTERVAL_MS = 10 * 1000
const RATE_WINDOW_MS = 60 * 1000
const RATE_LIMIT_CREATES_PER_MIN = 20
const RATE_LIMIT_PEEK_PER_MIN = 60
const RATE_LIMIT_CLAIM_PER_MIN = 25
const RATE_LIMIT_ATTACH_PER_MIN = 30
const ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const SAFE_BLOB_NAME_RE = /^[a-f0-9]{24}\.bin$/

let cachedDb: DatabaseSync | null = null
let cachedBlobDir: string | null = null
let lastPurgeAt = 0
const memoryBlobs = new Map<string, Uint8Array>()

function resolveDropDbPath(): string {
  if (process.env.PANETOOL_DROP_DB_PATH?.trim()) {
    return path.resolve(process.env.PANETOOL_DROP_DB_PATH.trim())
  }
  if (process.env.PANETOOL_DATA_DIR?.trim()) {
    return path.join(path.resolve(process.env.PANETOOL_DATA_DIR.trim()), 'panetool-drop.sqlite')
  }
  const cwd = process.cwd()
  for (const rel of ['../shared', '../../shared']) {
    const candidate = path.resolve(cwd, rel)
    if (existsSync(path.join(candidate, 'logs'))) {
      return path.join(candidate, 'panetool-drop.sqlite')
    }
  }
  const uid = typeof process.getuid === 'function' ? String(process.getuid()) : 'default'
  return path.join(os.tmpdir(), `panetool-drop-${uid}.sqlite`)
}

function getDropDb(): DatabaseSync {
  if (cachedDb) return cachedDb

  const dbPath = resolveDropDbPath()
  let db: DatabaseSync
  try {
    mkdirSync(path.dirname(dbPath), { recursive: true })
    db = new DatabaseSync(dbPath)
    try {
      chmodSync(dbPath, 0o600)
    } catch {
      // Ignore chmod failures on non-POSIX filesystems
    }
    const blobDir = path.join(path.dirname(dbPath), 'panetool-drop-blobs')
    mkdirSync(blobDir, { recursive: true })
    try {
      chmodSync(blobDir, 0o700)
    } catch {
      // Ignore chmod failures
    }
    cachedBlobDir = blobDir
  } catch (err) {
    console.warn(
      '[panetool/drop] SQLite disk storage unavailable, falling back to in-memory database:',
      err instanceof Error ? err.message : String(err),
    )
    db = new DatabaseSync(':memory:')
    cachedBlobDir = null
  }

  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS drop_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      payload_format TEXT NOT NULL DEFAULT 'v1',
      ciphertext TEXT NOT NULL,
      blob_name TEXT,
      iv TEXT NOT NULL,
      salt TEXT,
      pass_verifier TEXT,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      has_passphrase INTEGER NOT NULL DEFAULT 0,
      remaining_reads INTEGER NOT NULL DEFAULT 1,
      max_reads INTEGER NOT NULL DEFAULT 1,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      delete_token TEXT NOT NULL,
      pickup_lookup_id TEXT,
      wrapped_key TEXT,
      wrapped_iv TEXT,
      pickup_salt TEXT,
      pending_claim_token TEXT,
      pending_claim_expires_at INTEGER,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_drop_items_expires
      ON drop_items (expires_at);

    CREATE TABLE IF NOT EXISTS drop_receipts (
      id TEXT PRIMARY KEY,
      delete_token_hash TEXT NOT NULL,
      status TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_drop_receipts_expires
      ON drop_receipts (expires_at);

    CREATE TABLE IF NOT EXISTS drop_rate_limits (
      ip_hash TEXT NOT NULL,
      bucket INTEGER NOT NULL,
      hits INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (ip_hash, bucket)
    );
  `)

  // Safe schema migration for existing SQLite files
  const cols = db.prepare('PRAGMA table_info(drop_items)').all() as Array<{ name?: string }>
  const colNames = new Set(cols.map((c) => c.name))
  if (!colNames.has('pass_verifier')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN pass_verifier TEXT')
  }
  if (!colNames.has('failed_attempts')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN failed_attempts INTEGER NOT NULL DEFAULT 0')
  }
  if (!colNames.has('payload_format')) {
    db.exec("ALTER TABLE drop_items ADD COLUMN payload_format TEXT NOT NULL DEFAULT 'v1'")
  }
  if (!colNames.has('blob_name')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN blob_name TEXT')
  }
  if (!colNames.has('pickup_lookup_id')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN pickup_lookup_id TEXT')
  }
  if (!colNames.has('wrapped_key')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN wrapped_key TEXT')
  }
  if (!colNames.has('wrapped_iv')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN wrapped_iv TEXT')
  }
  if (!colNames.has('pickup_salt')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN pickup_salt TEXT')
  }
  if (!colNames.has('pending_claim_token')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN pending_claim_token TEXT')
  }
  if (!colNames.has('pending_claim_expires_at')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN pending_claim_expires_at INTEGER')
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_drop_items_pickup
      ON drop_items (pickup_lookup_id)
      WHERE pickup_lookup_id IS NOT NULL;
  `)

  cachedDb = db
  return db
}

function writeBlob(bytes: Uint8Array): string {
  const blobName = `${randomBytes(12).toString('hex')}.bin`
  if (cachedBlobDir) {
    const filePath = path.join(cachedBlobDir, blobName)
    writeFileSync(filePath, bytes, { mode: 0o600 })
    return blobName
  }
  memoryBlobs.set(blobName, bytes)
  return blobName
}

function readBlob(blobName: string | null): Uint8Array | null {
  if (!blobName || !SAFE_BLOB_NAME_RE.test(blobName)) return null
  if (cachedBlobDir) {
    try {
      const buf = readFileSync(path.join(cachedBlobDir, blobName))
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    } catch {
      return null
    }
  }
  return memoryBlobs.get(blobName) ?? null
}

function deleteBlob(blobName: string | null): void {
  if (!blobName || !SAFE_BLOB_NAME_RE.test(blobName)) return
  if (cachedBlobDir) {
    try {
      unlinkSync(path.join(cachedBlobDir, blobName))
    } catch {
      // Ignore already-deleted blob files
    }
    return
  }
  memoryBlobs.delete(blobName)
}

function hashDeleteToken(token: string): string {
  return createHash('sha256').update(`panetool-drop-token:${token}`).digest('hex')
}

function recordReceipt(
  db: DatabaseSync,
  id: string,
  deleteToken: string,
  status: 'burned' | 'deleted',
  now: number,
): void {
  db.prepare(
    `INSERT OR REPLACE INTO drop_receipts (id, delete_token_hash, status, updated_at, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, hashDeleteToken(deleteToken), status, now, now + RECEIPT_TTL_MS)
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

function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function getClientIpHash(request: Request): string {
  const trustProxyRaw = (process.env.PANETOOL_TRUST_PROXY ?? '').trim().toLowerCase()
  const trustProxy = trustProxyRaw !== '0' && trustProxyRaw !== 'false'

  let ip = 'local'
  if (trustProxy) {
    const cfIp = request.headers.get('cf-connecting-ip')?.trim()
    const realIp = request.headers.get('x-real-ip')?.trim()
    const forwarded = request.headers.get('x-forwarded-for')
    // Prefer the right-most X-Forwarded-For hop appended by our trusted reverse proxy
    // rather than the client-spoofable left-most entry.
    const fwdParts = forwarded
      ? forwarded
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
      : []
    const lastFwdIp = fwdParts.length > 0 ? fwdParts[fwdParts.length - 1] : ''
    ip = cfIp || realIp || lastFwdIp || 'local'
  }

  const daySalt = new Date().toISOString().slice(0, 10)
  return createHash('sha256')
    .update(`panetool-drop-rl:${daySalt}:${ip}`)
    .digest('hex')
    .slice(0, 24)
}

function checkRateLimit(
  db: DatabaseSync,
  request: Request,
  scope: 'write' | 'peek' | 'claim' | 'attach',
  limit: number,
  now: number,
): boolean {
  const ipHash = `${scope}:${getClientIpHash(request)}`
  const bucket = Math.floor(now / RATE_WINDOW_MS)
  db.prepare('DELETE FROM drop_rate_limits WHERE bucket < ?').run(bucket - 2)
  db.prepare(
    `INSERT INTO drop_rate_limits (ip_hash, bucket, hits)
     VALUES (?, ?, 1)
     ON CONFLICT(ip_hash, bucket) DO UPDATE SET hits = hits + 1`,
  ).run(ipHash, bucket)
  const row = db
    .prepare('SELECT hits FROM drop_rate_limits WHERE ip_hash = ? AND bucket = ?')
    .get(ipHash, bucket) as { hits: number } | undefined
  return Number(row?.hits ?? 0) <= limit
}

function checkWriteRateLimit(db: DatabaseSync, request: Request, now: number): boolean {
  return checkRateLimit(db, request, 'write', RATE_LIMIT_CREATES_PER_MIN, now)
}

function purgeExpiredItems(db: DatabaseSync, now = Date.now(), force = false): void {
  if (!force && now - lastPurgeAt < PURGE_MIN_INTERVAL_MS) return
  lastPurgeAt = now

  // Finalize any expired pending-claim grace locks as burned
  const expiredPending = db
    .prepare(
      `SELECT id, blob_name, delete_token
       FROM drop_items
       WHERE remaining_reads <= 0
         AND (pending_claim_expires_at IS NULL OR pending_claim_expires_at <= ?)`,
    )
    .all(now) as Array<{ id: string; blob_name: string | null; delete_token: string }>

  if (expiredPending.length > 0) {
    const delStmt = db.prepare('DELETE FROM drop_items WHERE id = ?')
    for (const row of expiredPending) {
      delStmt.run(row.id)
      recordReceipt(db, row.id, row.delete_token, 'burned', now)
      deleteBlob(row.blob_name)
    }
  }

  // Purge naturally expired items
  const expiredRows = db
    .prepare('SELECT id, blob_name FROM drop_items WHERE expires_at <= ?')
    .all(now) as Array<{ id: string; blob_name: string | null }>

  if (expiredRows.length > 0) {
    db.prepare('DELETE FROM drop_items WHERE expires_at <= ?').run(now)
    for (const row of expiredRows) {
      deleteBlob(row.blob_name)
    }
  }

  db.prepare('DELETE FROM drop_receipts WHERE expires_at <= ?').run(now)
}

function hasStorageCapacity(db: DatabaseSync, incomingBlobBytes: number): boolean {
  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM drop_items')
    .get() as { cnt: number | bigint } | undefined
  if (Number(countRow?.cnt ?? 0) >= MAX_ITEMS) {
    return false
  }
  if (incomingBlobBytes > 0) {
    const sumRow = db
      .prepare(
        "SELECT COALESCE(SUM(size_bytes), 0) AS total FROM drop_items WHERE payload_format = 'v2'",
      )
      .get() as { total: number | bigint } | undefined
    const currentTotal = Number(sumRow?.total ?? 0)
    if (currentTotal + incomingBlobBytes > MAX_TOTAL_BLOB_BYTES) {
      return false
    }
  }
  return true
}

function generateRandomId(length = 10, alphabet = ID_ALPHABET): string {
  const bytes = randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length]
  }
  return out
}

function generateDeleteToken(): string {
  return randomBytes(18).toString('base64url')
}

function normalizeLookupId(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
}

function normalizeRawCode(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

function getActiveItem(db: DatabaseSync, lookup: string, now: number): DropRow | undefined {
  if (!lookup) return undefined
  return db
    .prepare(
      'SELECT * FROM drop_items WHERE (id = ? OR pickup_lookup_id = ?) AND expires_at > ? AND remaining_reads > 0',
    )
    .get(lookup, lookup, now) as DropRow | undefined
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

function normalizeClaimToken(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '')
  return cleaned.length >= 16 && cleaned.length <= 64 ? cleaned : ''
}

type ClaimOutcome =
  | { status: 'not_found' }
  | { status: 'wrong_passphrase'; remainingAttempts: number; burned: boolean }
  | {
      status: 'claimed'
      item: DropRow
      blobBytes: Uint8Array | null
      burned: boolean
      ackRequired: boolean
      remainingReads: number
    }

function claimItemAtomically(
  db: DatabaseSync,
  lookup: string,
  now: number,
  passVerifier?: string,
  claimToken?: string,
): ClaimOutcome {
  let blobToDelete: string | null = null
  const validClaimToken = normalizeClaimToken(claimToken)

  db.exec('BEGIN IMMEDIATE')
  try {
    const row = db
      .prepare(
        'SELECT * FROM drop_items WHERE (id = ? OR pickup_lookup_id = ?) AND expires_at > ?',
      )
      .get(lookup, lookup, now) as DropRow | undefined

    if (!row) {
      db.exec('ROLLBACK')
      return { status: 'not_found' }
    }

    // Handle active 60s single-session grace window for flaky-network retries
    if (Number(row.remaining_reads) <= 0) {
      const lockExpiresAt = Number(row.pending_claim_expires_at ?? 0)
      if (
        row.pending_claim_token &&
        lockExpiresAt > now &&
        validClaimToken &&
        safeEqualString(row.pending_claim_token, validClaimToken)
      ) {
        let blobBytes: Uint8Array | null = null
        if (row.payload_format === 'v2') {
          blobBytes = readBlob(row.blob_name)
          if (!blobBytes) {
            db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
            recordReceipt(db, row.id, row.delete_token, 'burned', now)
            db.exec('COMMIT')
            return { status: 'not_found' }
          }
        }
        db.exec('COMMIT')
        return {
          status: 'claimed',
          item: row,
          blobBytes,
          burned: true,
          ackRequired: true,
          remainingReads: 0,
        }
      }

      // Expired grace lock: finalize burn right now
      if (lockExpiresAt <= now) {
        db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
        recordReceipt(db, row.id, row.delete_token, 'burned', now)
        blobToDelete = row.blob_name
        db.exec('COMMIT')
        if (blobToDelete) deleteBlob(blobToDelete)
      } else {
        db.exec('ROLLBACK')
      }
      return { status: 'not_found' }
    }

    if (row.pass_verifier) {
      const provided = typeof passVerifier === 'string' ? passVerifier.trim() : ''
      if (!provided || !safeEqualString(provided, row.pass_verifier)) {
        const nextFailed = Number(row.failed_attempts ?? 0) + 1
        const remainingAttempts = Math.max(0, MAX_PASSPHRASE_ATTEMPTS - nextFailed)
        if (remainingAttempts <= 0) {
          db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
          recordReceipt(db, row.id, row.delete_token, 'burned', now)
          blobToDelete = row.blob_name
        } else {
          db.prepare('UPDATE drop_items SET failed_attempts = ? WHERE id = ?').run(
            nextFailed,
            row.id,
          )
        }
        db.exec('COMMIT')
        if (blobToDelete) deleteBlob(blobToDelete)
        return {
          status: 'wrong_passphrase',
          remainingAttempts,
          burned: remainingAttempts <= 0,
        }
      }
    }

    let blobBytes: Uint8Array | null = null
    if (row.payload_format === 'v2') {
      blobBytes = readBlob(row.blob_name)
      if (!blobBytes) {
        db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
        db.exec('COMMIT')
        return { status: 'not_found' }
      }
    }

    const nextReads = Math.max(0, Number(row.remaining_reads) - 1)
    let ackRequired = false
    if (nextReads <= 0) {
      if (validClaimToken && row.kind !== 'raw') {
        // Two-phase ack-burn: lock immediately to this claimToken for 60s so nobody else
        // can read it, while allowing the same device to retry if mobile 4G drops mid-download.
        ackRequired = true
        db.prepare(
          `UPDATE drop_items
           SET remaining_reads = 0, pending_claim_token = ?, pending_claim_expires_at = ?
           WHERE id = ?`,
        ).run(validClaimToken, now + PENDING_CLAIM_GRACE_MS, row.id)
      } else {
        db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
        recordReceipt(db, row.id, row.delete_token, 'burned', now)
        blobToDelete = row.blob_name
      }
    } else {
      db.prepare('UPDATE drop_items SET remaining_reads = ? WHERE id = ?').run(
        nextReads,
        row.id,
      )
    }
    db.exec('COMMIT')
    if (blobToDelete) deleteBlob(blobToDelete)

    return {
      status: 'claimed',
      item: row,
      blobBytes,
      burned: nextReads <= 0,
      ackRequired,
      remainingReads: nextReads,
    }
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // ignore rollback error
    }
    throw error
  }
}

function finalizePendingClaimAck(
  db: DatabaseSync,
  lookup: string,
  claimToken: string,
  now: number,
): boolean {
  const validToken = normalizeClaimToken(claimToken)
  if (!lookup || !validToken) return false
  let blobToDelete: string | null = null

  db.exec('BEGIN IMMEDIATE')
  try {
    const row = db
      .prepare(
        `SELECT id, blob_name, delete_token, pending_claim_token
         FROM drop_items
         WHERE (id = ? OR pickup_lookup_id = ?) AND remaining_reads <= 0`,
      )
      .get(lookup, lookup) as
      | {
          id: string
          blob_name: string | null
          delete_token: string
          pending_claim_token: string | null
        }
      | undefined

    if (!row || !row.pending_claim_token || !safeEqualString(row.pending_claim_token, validToken)) {
      db.exec('ROLLBACK')
      return false
    }

    db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
    recordReceipt(db, row.id, row.delete_token, 'burned', now)
    blobToDelete = row.blob_name
    db.exec('COMMIT')
    if (blobToDelete) deleteBlob(blobToDelete)
    return true
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // ignore rollback error
    }
    throw error
  }
}

export const Route = createFileRoute('/api/drop')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const db = getDropDb()
        const now = Date.now()
        purgeExpiredItems(db, now)

        const url = new URL(request.url)

        // Terminal convenience: GET /api/drop?raw=K7M2P9 returns raw text/plain for opt-in curl drops
        const rawCodeParam = url.searchParams.get('raw')
        if (rawCodeParam !== null) {
          if (!checkRateLimit(db, request, 'claim', RATE_LIMIT_CLAIM_PER_MIN, now)) {
            return textResponse('Rate limit exceeded. Please wait a minute and try again.\n', 429)
          }
          const code = normalizeRawCode(rawCodeParam)
          if (!code || code.length < 6) {
            return textResponse('Invalid pickup code.\n', 400)
          }
          const lookupId = `raw_${code}`
          const claimed = claimItemAtomically(db, lookupId, now)
          if (claimed.status !== 'claimed' || claimed.item.kind !== 'raw') {
            return textResponse('Drop not found, expired, or already burned.\n', 404)
          }
          return textResponse(claimed.item.ciphertext, 200)
        }

        // Sender live receipt status check: GET /api/drop?id=ID&status=1&token=DELETE_TOKEN
        if (url.searchParams.get('status') === '1') {
          const id = normalizeLookupId(url.searchParams.get('id'))
          const token = (url.searchParams.get('token') ?? '').trim()
          if (!id || !token) {
            return jsonResponse({ error: 'Missing id or token' }, 400)
          }

          const active = db
            .prepare('SELECT * FROM drop_items WHERE id = ? AND expires_at > ?')
            .get(id, now) as DropRow | undefined
          if (active && safeEqualString(active.delete_token, token)) {
            if (Number(active.remaining_reads) > 0) {
              return jsonResponse({
                state: 'waiting',
                remainingReads: Number(active.remaining_reads),
                maxReads: Number(active.max_reads),
                expiresAt: Number(active.expires_at),
                hasPickupCode: Boolean(active.pickup_lookup_id),
              })
            }
            if (Number(active.pending_claim_expires_at ?? 0) > now) {
              return jsonResponse({
                state: 'claiming',
                remainingReads: 0,
                maxReads: Number(active.max_reads),
                expiresAt: Number(active.expires_at),
                hasPickupCode: Boolean(active.pickup_lookup_id),
              })
            }
          }

          const receipt = db
            .prepare('SELECT * FROM drop_receipts WHERE id = ? AND expires_at > ?')
            .get(id, now) as ReceiptRow | undefined
          if (receipt && safeEqualString(receipt.delete_token_hash, hashDeleteToken(token))) {
            return jsonResponse({
              state: receipt.status,
              updatedAt: Number(receipt.updated_at),
            })
          }

          return jsonResponse({ state: 'expired' })
        }

        // Metadata peek ONLY — never burns or reveals ciphertext so chat link previews are safe!
        if (!checkRateLimit(db, request, 'peek', RATE_LIMIT_PEEK_PER_MIN, now)) {
          return jsonResponse(
            { error: 'Too many lookup requests. Please wait a minute and try again.' },
            429,
          )
        }
        const id = normalizeLookupId(url.searchParams.get('id'))
        if (!id) {
          return jsonResponse({ error: 'Missing drop id' }, 400)
        }
        const item = getActiveItem(db, id, now)
        if (!item) {
          return jsonResponse({ error: 'Secret not found, expired, or already burned' }, 404)
        }

        return jsonResponse({
          id: item.id,
          kind: item.kind,
          payloadFormat: item.payload_format || 'v1',
          salt: item.salt,
          hasPassphrase: Boolean(item.has_passphrase),
          hasPassVerifier: Boolean(item.pass_verifier),
          remainingPassAttempts: item.pass_verifier
            ? Math.max(0, MAX_PASSPHRASE_ATTEMPTS - Number(item.failed_attempts ?? 0))
            : null,
          remainingReads: Number(item.remaining_reads),
          maxReads: Number(item.max_reads),
          sizeBytes: Number(item.size_bytes),
          createdAt: Number(item.created_at),
          expiresAt: Number(item.expires_at),
          wrappedKey: item.wrapped_key,
          wrappedIv: item.wrapped_iv,
          pickupSalt: item.pickup_salt,
        })
      },

      POST: async ({ request }) => {
        const db = getDropDb()
        const now = Date.now()
        purgeExpiredItems(db, now)

        const contentType = (request.headers.get('content-type') ?? '').toLowerCase()

        // Binary v2 encrypted envelope upload (up to 5 MB payload + overhead)
        if (contentType.includes('multipart/form-data')) {
          if (!checkWriteRateLimit(db, request, now)) {
            return jsonResponse(
              { error: 'Rate limit exceeded. Please wait a minute before creating more drops.' },
              429,
            )
          }
          purgeExpiredItems(db, now, true)

          const contentLength = Number(request.headers.get('content-length') ?? '0')
          if (contentLength > MAX_V2_CIPHERTEXT_BYTES + 64 * 1024) {
            return jsonResponse({ error: 'Payload exceeds 5 MB limit' }, 413)
          }

          let form: FormData
          try {
            form = await request.formData()
          } catch {
            return jsonResponse({ error: 'Invalid multipart upload' }, 400)
          }

          const metaRaw = form.get('meta')
          const blobField = form.get('blob')
          if (typeof metaRaw !== 'string' || !(blobField instanceof Blob)) {
            return jsonResponse({ error: 'Missing envelope metadata or encrypted blob' }, 400)
          }

          let meta: Record<string, unknown>
          try {
            const parsed = JSON.parse(metaRaw) as unknown
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              return jsonResponse({ error: 'Invalid metadata JSON' }, 400)
            }
            meta = parsed as Record<string, unknown>
          } catch {
            return jsonResponse({ error: 'Malformed metadata JSON' }, 400)
          }

          const iv = typeof meta.iv === 'string' ? meta.iv.trim() : ''
          const salt = typeof meta.salt === 'string' ? meta.salt.trim().slice(0, 96) : null
          const hasPassphrase = meta.hasPassphrase ? 1 : 0
          const passVerifier =
            hasPassphrase && typeof meta.passVerifier === 'string' && meta.passVerifier.trim()
              ? meta.passVerifier.trim().slice(0, 96)
              : null

          if (!iv || iv.length > 64) {
            return jsonResponse({ error: 'Missing or invalid IV' }, 400)
          }

          const arrayBuf = await blobField.arrayBuffer()
          const cipherBytes = new Uint8Array(arrayBuf)
          if (cipherBytes.byteLength < 16) {
            return jsonResponse({ error: 'Encrypted payload is empty' }, 400)
          }
          if (cipherBytes.byteLength > MAX_V2_CIPHERTEXT_BYTES) {
            return jsonResponse({ error: 'Payload exceeds 5 MB limit' }, 413)
          }

          const requestedReads =
            typeof meta.maxReads === 'number' && Number.isFinite(meta.maxReads)
              ? Math.floor(meta.maxReads)
              : 1
          const maxReads = Math.max(1, Math.min(MAX_READS_CAP, requestedReads))

          const requestedTtlMs =
            typeof meta.ttlMs === 'number' && Number.isFinite(meta.ttlMs)
              ? Math.floor(meta.ttlMs)
              : 60 * 60 * 1000
          const ttlMs = Math.max(MIN_TTL_MS, Math.min(MAX_E2EE_TTL_MS, requestedTtlMs))
          const expiresAt = now + ttlMs
          const deleteToken = generateDeleteToken()

          const sizeBytes =
            typeof meta.sizeBytes === 'number' && Number.isFinite(meta.sizeBytes)
              ? Math.max(0, Math.min(MAX_V2_CIPHERTEXT_BYTES, Math.floor(meta.sizeBytes)))
              : cipherBytes.byteLength

          if (!hasStorageCapacity(db, cipherBytes.byteLength)) {
            return jsonResponse(
              { error: 'Drop storage is temporarily at capacity. Please try again in a minute.' },
              503,
            )
          }
          const blobName = writeBlob(cipherBytes)

          const insertStmt = db.prepare(
            `INSERT OR IGNORE INTO drop_items
              (id, kind, payload_format, ciphertext, blob_name, iv, salt, pass_verifier, failed_attempts, has_passphrase, remaining_reads, max_reads, size_bytes, delete_token, created_at, expires_at)
             VALUES (?, 'burn', 'v2', '', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
          )

          let createdId = ''
          for (let attempt = 0; attempt < 20; attempt++) {
            const candidate = generateRandomId(10, ID_ALPHABET)
            const res = insertStmt.run(
              candidate,
              blobName,
              iv,
              salt,
              passVerifier,
              hasPassphrase,
              maxReads,
              maxReads,
              sizeBytes,
              deleteToken,
              now,
              expiresAt,
            )
            if (Number(res.changes) === 1) {
              createdId = candidate
              break
            }
          }

          if (!createdId) {
            deleteBlob(blobName)
            return jsonResponse({ error: 'Failed to allocate envelope link' }, 503)
          }

          return jsonResponse({
            id: createdId,
            kind: 'burn',
            payloadFormat: 'v2',
            maxReads,
            remainingReads: maxReads,
            expiresAt,
            deleteToken,
          })
        }

        // Standard JSON actions: create (v1 / raw), attach_pickup, claim, delete
        const contentLength = Number(request.headers.get('content-length') ?? '0')
        if (contentLength > MAX_BODY_BYTES + 4096) {
          return jsonResponse({ error: 'Payload exceeds limit' }, 413)
        }

        let rawText: string
        try {
          rawText = await request.text()
        } catch {
          return jsonResponse({ error: 'Invalid request body' }, 400)
        }

        if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES + 4096) {
          return jsonResponse({ error: 'Payload exceeds limit' }, 413)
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
          if (!checkWriteRateLimit(db, request, now)) {
            return jsonResponse(
              { error: 'Rate limit exceeded. Please wait a minute before creating more drops.' },
              429,
            )
          }
          purgeExpiredItems(db, now, true)
          if (!hasStorageCapacity(db, 0)) {
            return jsonResponse(
              { error: 'Drop storage is temporarily at capacity. Please try again in a minute.' },
              503,
            )
          }

          const kindRaw = body.kind
          const kind: DropKind =
            kindRaw === 'pickup' ? 'pickup' : kindRaw === 'raw' ? 'raw' : 'burn'

          const requestedReads =
            typeof body.maxReads === 'number' && Number.isFinite(body.maxReads)
              ? Math.floor(body.maxReads)
              : 1
          const maxReads = Math.max(1, Math.min(MAX_READS_CAP, requestedReads))

          const requestedTtlMs =
            typeof body.ttlMs === 'number' && Number.isFinite(body.ttlMs)
              ? Math.floor(body.ttlMs)
              : 10 * 60 * 1000
          const maxTtl = kind === 'raw' ? MAX_RAW_TTL_MS : MAX_E2EE_TTL_MS
          const ttlMs = Math.max(MIN_TTL_MS, Math.min(maxTtl, requestedTtlMs))
          const expiresAt = now + ttlMs
          const deleteToken = generateDeleteToken()

          if (kind === 'raw') {
            const plainText = typeof body.text === 'string' ? body.text : ''
            const plainBytes = Buffer.byteLength(plainText, 'utf8')
            if (!plainText.trim()) {
              return jsonResponse({ error: 'Text content is required' }, 400)
            }
            if (plainBytes > MAX_RAW_TEXT_BYTES) {
              return jsonResponse({ error: 'Plaintext exceeds 64 KB limit' }, 413)
            }

            const insertStmt = db.prepare(
              `INSERT OR IGNORE INTO drop_items
                (id, kind, payload_format, ciphertext, iv, salt, has_passphrase, remaining_reads, max_reads, size_bytes, delete_token, created_at, expires_at)
               VALUES (?, 'raw', 'raw', ?, '', NULL, 0, ?, ?, ?, ?, ?, ?)`,
            )

            let rawCode = ''
            let storedId = ''
            for (let attempt = 0; attempt < 20; attempt++) {
              const candidate = generateRandomId(6, CODE_ALPHABET)
              const id = `raw_${candidate}`
              const res = insertStmt.run(
                id,
                plainText,
                maxReads,
                maxReads,
                plainBytes,
                deleteToken,
                now,
                expiresAt,
              )
              if (Number(res.changes) === 1) {
                rawCode = candidate
                storedId = id
                break
              }
            }

            if (!rawCode) {
              return jsonResponse({ error: 'Failed to allocate pickup code' }, 503)
            }

            return jsonResponse({
              id: storedId,
              code: rawCode,
              kind: 'raw',
              maxReads,
              remainingReads: maxReads,
              expiresAt,
              deleteToken,
            })
          }

          // Legacy v1 JSON E2EE mode ('burn' or 'pickup')
          const ciphertext = typeof body.ciphertext === 'string' ? body.ciphertext.trim() : ''
          const iv = typeof body.iv === 'string' ? body.iv.trim() : ''
          const salt = typeof body.salt === 'string' ? body.salt.trim().slice(0, 96) : null
          const hasPassphrase = body.hasPassphrase ? 1 : 0
          const passVerifier =
            hasPassphrase && typeof body.passVerifier === 'string' && body.passVerifier.trim()
              ? body.passVerifier.trim().slice(0, 96)
              : null
          const sizeBytes =
            typeof body.sizeBytes === 'number' && Number.isFinite(body.sizeBytes)
              ? Math.max(0, Math.min(MAX_BODY_BYTES, Math.floor(body.sizeBytes)))
              : Buffer.byteLength(ciphertext, 'utf8')

          if (!ciphertext || !iv || iv.length > 64) {
            return jsonResponse({ error: 'Missing encrypted payload or IV' }, 400)
          }
          if (Buffer.byteLength(ciphertext, 'utf8') > MAX_BODY_BYTES) {
            return jsonResponse({ error: 'Encrypted payload exceeds limit' }, 413)
          }

          const insertStmt = db.prepare(
            `INSERT OR IGNORE INTO drop_items
              (id, kind, payload_format, ciphertext, iv, salt, pass_verifier, failed_attempts, has_passphrase, remaining_reads, max_reads, size_bytes, delete_token, created_at, expires_at)
             VALUES (?, ?, 'v1', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
          )

          if (kind === 'pickup') {
            const clientLookupId = normalizeLookupId(body.lookupId)
            if (!clientLookupId || clientLookupId.length < 12) {
              return jsonResponse({ error: 'Invalid pickup lookup identifier' }, 400)
            }
            const res = insertStmt.run(
              clientLookupId,
              'pickup',
              ciphertext,
              iv,
              salt,
              passVerifier,
              hasPassphrase,
              maxReads,
              maxReads,
              sizeBytes,
              deleteToken,
              now,
              expiresAt,
            )
            if (Number(res.changes) === 0) {
              return jsonResponse({ error: 'Pickup code collision, please retry' }, 409)
            }
            return jsonResponse({
              id: clientLookupId,
              kind: 'pickup',
              maxReads,
              remainingReads: maxReads,
              expiresAt,
              deleteToken,
            })
          }

          let createdId = ''
          for (let attempt = 0; attempt < 20; attempt++) {
            const candidate = generateRandomId(10, ID_ALPHABET)
            const res = insertStmt.run(
              candidate,
              'burn',
              ciphertext,
              iv,
              salt,
              passVerifier,
              hasPassphrase,
              maxReads,
              maxReads,
              sizeBytes,
              deleteToken,
              now,
              expiresAt,
            )
            if (Number(res.changes) === 1) {
              createdId = candidate
              break
            }
          }

          if (!createdId) {
            return jsonResponse({ error: 'Failed to allocate secret link' }, 503)
          }

          return jsonResponse({
            id: createdId,
            kind: 'burn',
            maxReads,
            remainingReads: maxReads,
            expiresAt,
            deleteToken,
          })
        }

        if (action === 'attach_pickup') {
          if (!checkRateLimit(db, request, 'attach', RATE_LIMIT_ATTACH_PER_MIN, now)) {
            return jsonResponse(
              { error: 'Too many pickup code requests. Please wait a minute.' },
              429,
            )
          }
          const id = normalizeLookupId(body.id)
          const deleteToken = typeof body.deleteToken === 'string' ? body.deleteToken.trim() : ''
          const pickupLookupId = normalizeLookupId(body.pickupLookupId)
          const wrappedKey = typeof body.wrappedKey === 'string' ? body.wrappedKey.trim() : ''
          const wrappedIv = typeof body.wrappedIv === 'string' ? body.wrappedIv.trim() : ''
          const pickupSalt = typeof body.pickupSalt === 'string' ? body.pickupSalt.trim() : ''

          if (
            !id ||
            !deleteToken ||
            !pickupLookupId ||
            pickupLookupId.length < 12 ||
            !wrappedKey ||
            wrappedKey.length > 256 ||
            !wrappedIv ||
            wrappedIv.length > 64 ||
            !pickupSalt ||
            pickupSalt.length > 96
          ) {
            return jsonResponse({ error: 'Invalid pickup attachment parameters' }, 400)
          }

          const row = db
            .prepare('SELECT * FROM drop_items WHERE id = ? AND expires_at > ? AND remaining_reads > 0')
            .get(id, now) as DropRow | undefined
          if (!row || !safeEqualString(row.delete_token, deleteToken)) {
            return jsonResponse({ error: 'Envelope not found or already burned' }, 404)
          }

          try {
            db.prepare(
              `UPDATE drop_items
               SET pickup_lookup_id = ?, wrapped_key = ?, wrapped_iv = ?, pickup_salt = ?
               WHERE id = ?`,
            ).run(pickupLookupId, wrappedKey, wrappedIv, pickupSalt, row.id)
          } catch {
            return jsonResponse({ error: 'Pickup code collision, please retry' }, 409)
          }

          return jsonResponse({ ok: true, id: row.id })
        }

        if (action === 'claim') {
          if (!checkRateLimit(db, request, 'claim', RATE_LIMIT_CLAIM_PER_MIN, now)) {
            return jsonResponse(
              { error: 'Too many unlock attempts. Please wait a minute and try again.' },
              429,
            )
          }
          const id = normalizeLookupId(body.id)
          if (!id) {
            return jsonResponse({ error: 'Missing drop id' }, 400)
          }
          const passVerifier =
            typeof body.passVerifier === 'string' ? body.passVerifier.trim().slice(0, 96) : undefined
          const claimToken =
            typeof body.claimToken === 'string' ? body.claimToken.trim().slice(0, 64) : undefined
          const claimed = claimItemAtomically(db, id, now, passVerifier, claimToken)
          if (claimed.status === 'not_found') {
            return jsonResponse(
              { error: 'Secret not found, expired, or already burned' },
              404,
            )
          }
          if (claimed.status === 'wrong_passphrase') {
            return jsonResponse(
              {
                error: 'WRONG_PASSPHRASE',
                remainingAttempts: claimed.remainingAttempts,
                burned: claimed.burned,
              },
              403,
            )
          }

          if (claimed.item.payload_format === 'v2' && claimed.blobBytes) {
            const headers = new Headers({
              'Content-Type': 'application/octet-stream',
              'Cache-Control': 'no-store, no-cache, must-revalidate',
              'X-Robots-Tag': 'noindex, nofollow',
              'X-Drop-Id': claimed.item.id,
              'X-Drop-Kind': claimed.item.kind,
              'X-Drop-Format': 'v2',
              'X-Drop-Iv': claimed.item.iv,
              'X-Drop-Burned': claimed.burned ? '1' : '0',
              'X-Drop-Ack-Required': claimed.ackRequired ? '1' : '0',
              'X-Drop-Remaining-Reads': String(claimed.remainingReads),
              'X-Drop-Max-Reads': String(Number(claimed.item.max_reads)),
              'X-Drop-Created-At': String(Number(claimed.item.created_at)),
              'X-Drop-Expires-At': String(Number(claimed.item.expires_at)),
            })
            if (claimed.item.salt) {
              headers.set('X-Drop-Salt', claimed.item.salt)
            }
            const copyBuf = new ArrayBuffer(claimed.blobBytes.byteLength)
            new Uint8Array(copyBuf).set(claimed.blobBytes)
            return new Response(copyBuf, { status: 200, headers })
          }

          return jsonResponse({
            id: claimed.item.id,
            kind: claimed.item.kind,
            payloadFormat: claimed.item.payload_format || 'v1',
            ciphertext: claimed.item.ciphertext,
            iv: claimed.item.iv,
            salt: claimed.item.salt,
            hasPassphrase: Boolean(claimed.item.has_passphrase),
            burned: claimed.burned,
            ackRequired: claimed.ackRequired,
            remainingReads: claimed.remainingReads,
            maxReads: Number(claimed.item.max_reads),
            createdAt: Number(claimed.item.created_at),
            expiresAt: Number(claimed.item.expires_at),
          })
        }

        if (action === 'ack') {
          const id = normalizeLookupId(body.id)
          const claimToken = typeof body.claimToken === 'string' ? body.claimToken.trim() : ''
          if (!id || !claimToken) {
            return jsonResponse({ error: 'Missing id or claim token' }, 400)
          }
          const burned = finalizePendingClaimAck(db, id, claimToken, now)
          return jsonResponse({ ok: true, burned })
        }

        if (action === 'delete') {
          const id = normalizeLookupId(body.id)
          const deleteToken = typeof body.deleteToken === 'string' ? body.deleteToken.trim() : ''
          if (!id || !deleteToken) {
            return jsonResponse({ error: 'Missing id or delete token' }, 400)
          }
          const row = db
            .prepare('SELECT id, blob_name, delete_token FROM drop_items WHERE id = ?')
            .get(id) as { id: string; blob_name: string | null; delete_token: string } | undefined

          if (!row || !safeEqualString(row.delete_token, deleteToken)) {
            return jsonResponse({ ok: true, deleted: false })
          }

          db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
          recordReceipt(db, row.id, row.delete_token, 'deleted', now)
          deleteBlob(row.blob_name)
          return jsonResponse({ ok: true, deleted: true })
        }

        return jsonResponse({ error: 'Unsupported action' }, 400)
      },
    },
  },
})
