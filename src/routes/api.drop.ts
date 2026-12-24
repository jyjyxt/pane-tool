import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createFileRoute } from '@tanstack/react-router'

type DropKind = 'burn' | 'pickup' | 'raw'

interface DropRow {
  id: string
  kind: DropKind
  ciphertext: string
  iv: string
  salt: string | null
  pass_verifier: string | null
  failed_attempts: number
  has_passphrase: number
  remaining_reads: number
  max_reads: number
  size_bytes: number
  delete_token: string
  created_at: number
  expires_at: number
}

const MAX_BODY_BYTES = 96 * 1024 // Covers up to 64 KB plaintext + base64/AES-GCM overhead
const MAX_RAW_TEXT_BYTES = 64 * 1024
const MAX_ITEMS = 2000
const MIN_TTL_MS = 60 * 1000
const MAX_E2EE_TTL_MS = 24 * 60 * 60 * 1000
const MAX_RAW_TTL_MS = 10 * 60 * 1000 // Plaintext curl mode strictly capped at 10 min
const MAX_READS_CAP = 50
const MAX_PASSPHRASE_ATTEMPTS = 5
const PURGE_MIN_INTERVAL_MS = 10 * 1000
const RATE_WINDOW_MS = 60 * 1000
const RATE_LIMIT_CREATES_PER_MIN = 20
const ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

let cachedDb: DatabaseSync | null = null
let lastPurgeAt = 0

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
  } catch {
    db = new DatabaseSync(':memory:')
  }

  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS drop_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      ciphertext TEXT NOT NULL,
      iv TEXT NOT NULL,
      salt TEXT,
      pass_verifier TEXT,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      has_passphrase INTEGER NOT NULL DEFAULT 0,
      remaining_reads INTEGER NOT NULL DEFAULT 1,
      max_reads INTEGER NOT NULL DEFAULT 1,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      delete_token TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_drop_items_expires
      ON drop_items (expires_at);

    CREATE TABLE IF NOT EXISTS drop_rate_limits (
      ip_hash TEXT NOT NULL,
      bucket INTEGER NOT NULL,
      hits INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (ip_hash, bucket)
    );
  `)

  // Safe schema migration for existing SQLite files created before pass_verifier was added
  const cols = db.prepare('PRAGMA table_info(drop_items)').all() as Array<{ name?: string }>
  const colNames = new Set(cols.map((c) => c.name))
  if (!colNames.has('pass_verifier')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN pass_verifier TEXT')
  }
  if (!colNames.has('failed_attempts')) {
    db.exec('ALTER TABLE drop_items ADD COLUMN failed_attempts INTEGER NOT NULL DEFAULT 0')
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
  const forwarded = request.headers.get('x-forwarded-for')
  const ip =
    forwarded?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'local'
  const daySalt = new Date().toISOString().slice(0, 10)
  return createHash('sha256')
    .update(`panetool-drop-rl:${daySalt}:${ip}`)
    .digest('hex')
    .slice(0, 24)
}

function checkWriteRateLimit(db: DatabaseSync, request: Request, now: number): boolean {
  const ipHash = getClientIpHash(request)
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
  return Number(row?.hits ?? 0) <= RATE_LIMIT_CREATES_PER_MIN
}

function purgeExpiredItems(db: DatabaseSync, now = Date.now(), force = false): void {
  if (!force && now - lastPurgeAt < PURGE_MIN_INTERVAL_MS) return
  lastPurgeAt = now

  db.prepare('DELETE FROM drop_items WHERE expires_at <= ? OR remaining_reads <= 0').run(now)

  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM drop_items')
    .get() as { cnt: number | bigint } | undefined
  const total = Number(countRow?.cnt ?? 0)
  if (total > MAX_ITEMS) {
    const excess = total - MAX_ITEMS
    db.prepare(
      `DELETE FROM drop_items
       WHERE id IN (
         SELECT id FROM drop_items ORDER BY created_at ASC LIMIT ?
       )`,
    ).run(excess)
  }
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

function getActiveItem(db: DatabaseSync, id: string, now: number): DropRow | undefined {
  if (!id) return undefined
  return db
    .prepare(
      'SELECT * FROM drop_items WHERE id = ? AND expires_at > ? AND remaining_reads > 0',
    )
    .get(id, now) as DropRow | undefined
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

type ClaimOutcome =
  | { status: 'not_found' }
  | { status: 'wrong_passphrase'; remainingAttempts: number; burned: boolean }
  | { status: 'claimed'; item: DropRow; burned: boolean; remainingReads: number }

function claimItemAtomically(
  db: DatabaseSync,
  id: string,
  now: number,
  passVerifier?: string,
): ClaimOutcome {
  db.exec('BEGIN IMMEDIATE')
  try {
    const row = getActiveItem(db, id, now)
    if (!row) {
      db.exec('ROLLBACK')
      return { status: 'not_found' }
    }

    if (row.pass_verifier) {
      const provided = typeof passVerifier === 'string' ? passVerifier.trim() : ''
      if (!provided || !safeEqualString(provided, row.pass_verifier)) {
        const nextFailed = Number(row.failed_attempts ?? 0) + 1
        const remainingAttempts = Math.max(0, MAX_PASSPHRASE_ATTEMPTS - nextFailed)
        if (remainingAttempts <= 0) {
          db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
        } else {
          db.prepare('UPDATE drop_items SET failed_attempts = ? WHERE id = ?').run(
            nextFailed,
            row.id,
          )
        }
        db.exec('COMMIT')
        return {
          status: 'wrong_passphrase',
          remainingAttempts,
          burned: remainingAttempts <= 0,
        }
      }
    }

    const nextReads = Math.max(0, Number(row.remaining_reads) - 1)
    if (nextReads <= 0) {
      db.prepare('DELETE FROM drop_items WHERE id = ?').run(row.id)
    } else {
      db.prepare('UPDATE drop_items SET remaining_reads = ? WHERE id = ?').run(
        nextReads,
        row.id,
      )
    }
    db.exec('COMMIT')
    return {
      status: 'claimed',
      item: row,
      burned: nextReads <= 0,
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

        // Metadata peek ONLY — never burns or reveals ciphertext so chat link previews are safe!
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
        })
      },

      POST: async ({ request }) => {
        const db = getDropDb()
        const now = Date.now()
        purgeExpiredItems(db, now)

        const contentLength = Number(request.headers.get('content-length') ?? '0')
        if (contentLength > MAX_BODY_BYTES + 4096) {
          return jsonResponse({ error: 'Payload exceeds 64 KB limit' }, 413)
        }

        let rawText: string
        try {
          rawText = await request.text()
        } catch {
          return jsonResponse({ error: 'Invalid request body' }, 400)
        }

        if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES + 4096) {
          return jsonResponse({ error: 'Payload exceeds 64 KB limit' }, 413)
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
                (id, kind, ciphertext, iv, salt, has_passphrase, remaining_reads, max_reads, size_bytes, delete_token, created_at, expires_at)
               VALUES (?, 'raw', ?, '', NULL, 0, ?, ?, ?, ?, ?, ?)`,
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

          // Zero-knowledge E2EE mode ('burn' or 'pickup')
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
              (id, kind, ciphertext, iv, salt, pass_verifier, failed_attempts, has_passphrase, remaining_reads, max_reads, size_bytes, delete_token, created_at, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
          )

          if (kind === 'pickup') {
            // Client provides SHA-256 derived lookupId so server never sees the 6-char pickup code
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

          // Burn-after-reading link ('burn')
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

        if (action === 'claim') {
          const id = normalizeLookupId(body.id)
          if (!id) {
            return jsonResponse({ error: 'Missing drop id' }, 400)
          }
          const passVerifier =
            typeof body.passVerifier === 'string' ? body.passVerifier.trim().slice(0, 96) : undefined
          const claimed = claimItemAtomically(db, id, now, passVerifier)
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

          return jsonResponse({
            id: claimed.item.id,
            kind: claimed.item.kind,
            ciphertext: claimed.item.ciphertext,
            iv: claimed.item.iv,
            salt: claimed.item.salt,
            hasPassphrase: Boolean(claimed.item.has_passphrase),
            burned: claimed.burned,
            remainingReads: claimed.remainingReads,
            maxReads: Number(claimed.item.max_reads),
            createdAt: Number(claimed.item.created_at),
            expiresAt: Number(claimed.item.expires_at),
          })
        }

        if (action === 'delete') {
          const id = normalizeLookupId(body.id)
          const deleteToken = typeof body.deleteToken === 'string' ? body.deleteToken.trim() : ''
          if (!id || !deleteToken) {
            return jsonResponse({ error: 'Missing id or delete token' }, 400)
          }
          const res = db
            .prepare('DELETE FROM drop_items WHERE id = ? AND delete_token = ?')
            .run(id, deleteToken)
          return jsonResponse({ ok: true, deleted: Number(res.changes) > 0 })
        }

        return jsonResponse({ error: 'Unsupported action' }, 400)
      },
    },
  },
})
