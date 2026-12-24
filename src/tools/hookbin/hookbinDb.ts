import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export interface HookBinRow {
  bin_id: string
  manage_token: string
  response_status: number
  response_content_type: string
  response_body: string
  total_received: number
  created_at: number
  expires_at: number
}

export interface HookEventRow {
  seq: number
  bin_id: string
  method: string
  path: string
  query_json: string
  headers_json: string
  content_type: string
  body: string
  body_bytes: number
  truncated: number
  source_ip: string
  received_at: number
}

export const HOOKBIN_TTL_MS = 30 * 60 * 1000
export const HOOKBIN_MAX_LIFETIME_MS = 2 * 60 * 60 * 1000
export const HOOKBIN_MAX_BINS = 500
export const HOOKBIN_MAX_EVENTS_PER_BIN = 30
export const HOOKBIN_MAX_BODY_BYTES = 64 * 1024
export const HOOKBIN_MAX_MOCK_BODY_BYTES = 8 * 1024
export const HOOKBIN_MAX_INBOUND_PER_MIN = 60
export const HOOKBIN_MAX_CREATES_PER_MIN = 10

const PURGE_MIN_INTERVAL_MS = 10 * 1000
const RATE_WINDOW_MS = 60 * 1000
const BIN_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

let cachedDb: DatabaseSync | null = null
let lastPurgeAt = 0

function resolveHookBinDbPath(): string {
  if (process.env.PANETOOL_HOOKBIN_DB_PATH?.trim()) {
    return path.resolve(process.env.PANETOOL_HOOKBIN_DB_PATH.trim())
  }
  if (process.env.PANETOOL_DATA_DIR?.trim()) {
    return path.join(path.resolve(process.env.PANETOOL_DATA_DIR.trim()), 'panetool-hookbin.sqlite')
  }
  const cwd = process.cwd()
  for (const rel of ['../shared', '../../shared']) {
    const candidate = path.resolve(cwd, rel)
    if (existsSync(path.join(candidate, 'logs'))) {
      return path.join(candidate, 'panetool-hookbin.sqlite')
    }
  }
  const uid = typeof process.getuid === 'function' ? String(process.getuid()) : 'default'
  return path.join(os.tmpdir(), `panetool-hookbin-${uid}.sqlite`)
}

export function getHookBinDb(): DatabaseSync {
  if (cachedDb) return cachedDb

  const dbPath = resolveHookBinDbPath()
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

    CREATE TABLE IF NOT EXISTS hook_bins (
      bin_id TEXT PRIMARY KEY,
      manage_token TEXT NOT NULL,
      response_status INTEGER NOT NULL DEFAULT 200,
      response_content_type TEXT NOT NULL DEFAULT 'application/json; charset=utf-8',
      response_body TEXT NOT NULL DEFAULT '{"ok":true}',
      total_received INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hook_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      bin_id TEXT NOT NULL,
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      query_json TEXT NOT NULL,
      headers_json TEXT NOT NULL,
      content_type TEXT NOT NULL,
      body TEXT NOT NULL,
      body_bytes INTEGER NOT NULL DEFAULT 0,
      truncated INTEGER NOT NULL DEFAULT 0,
      source_ip TEXT NOT NULL,
      received_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_hook_events_bin_seq
      ON hook_events (bin_id, seq);

    CREATE INDEX IF NOT EXISTS idx_hook_events_bin_time
      ON hook_events (bin_id, received_at);

    CREATE INDEX IF NOT EXISTS idx_hook_bins_expires
      ON hook_bins (expires_at);

    CREATE TABLE IF NOT EXISTS hook_rate_limits (
      ip_hash TEXT NOT NULL,
      bucket INTEGER NOT NULL,
      hits INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (ip_hash, bucket)
    );
  `)

  cachedDb = db
  return db
}

export function hookJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}

export function normalizeBinId(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20)
}

export function generateBinId(): string {
  const bytes = randomBytes(12)
  let out = ''
  for (let i = 0; i < 12; i++) {
    out += BIN_ALPHABET[bytes[i] % BIN_ALPHABET.length]
  }
  return out
}

export function generateManageToken(): string {
  return randomBytes(18).toString('base64url')
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const raw =
    forwarded?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'unknown'
  return raw.slice(0, 64)
}

export function checkBinCreateRateLimit(
  db: DatabaseSync,
  request: Request,
  now: number,
): boolean {
  const ip = extractClientIp(request)
  const daySalt = new Date().toISOString().slice(0, 10)
  const ipHash = createHash('sha256')
    .update(`panetool-hookbin-rl:${daySalt}:${ip}`)
    .digest('hex')
    .slice(0, 24)
  const bucket = Math.floor(now / RATE_WINDOW_MS)
  db.prepare('DELETE FROM hook_rate_limits WHERE bucket < ?').run(bucket - 2)
  db.prepare(
    `INSERT INTO hook_rate_limits (ip_hash, bucket, hits)
     VALUES (?, ?, 1)
     ON CONFLICT(ip_hash, bucket) DO UPDATE SET hits = hits + 1`,
  ).run(ipHash, bucket)
  const row = db
    .prepare('SELECT hits FROM hook_rate_limits WHERE ip_hash = ? AND bucket = ?')
    .get(ipHash, bucket) as { hits: number } | undefined
  return Number(row?.hits ?? 0) <= HOOKBIN_MAX_CREATES_PER_MIN
}

export function deleteBinById(db: DatabaseSync, binId: string): void {
  db.prepare('DELETE FROM hook_events WHERE bin_id = ?').run(binId)
  db.prepare('DELETE FROM hook_bins WHERE bin_id = ?').run(binId)
}

export function purgeExpiredBins(db: DatabaseSync, now = Date.now(), force = false): void {
  if (!force && now - lastPurgeAt < PURGE_MIN_INTERVAL_MS) return
  lastPurgeAt = now

  db.prepare(
    'DELETE FROM hook_events WHERE bin_id IN (SELECT bin_id FROM hook_bins WHERE expires_at <= ?)',
  ).run(now)
  db.prepare('DELETE FROM hook_bins WHERE expires_at <= ?').run(now)

  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM hook_bins')
    .get() as { cnt: number | bigint } | undefined
  const total = Number(countRow?.cnt ?? 0)
  if (total > HOOKBIN_MAX_BINS) {
    const excess = total - HOOKBIN_MAX_BINS
    const oldest = db
      .prepare('SELECT bin_id FROM hook_bins ORDER BY created_at ASC LIMIT ?')
      .all(excess) as Array<{ bin_id: string }>
    for (const row of oldest) {
      deleteBinById(db, row.bin_id)
    }
  }
}

export function getActiveBin(
  db: DatabaseSync,
  binId: string,
  now: number,
): HookBinRow | undefined {
  if (!binId) return undefined
  return db
    .prepare('SELECT * FROM hook_bins WHERE bin_id = ? AND expires_at > ?')
    .get(binId, now) as HookBinRow | undefined
}

export function serializeEventRow(row: HookEventRow) {
  let query: Record<string, string> = {}
  let headers: Record<string, string> = {}
  try {
    query = JSON.parse(row.query_json) as Record<string, string>
  } catch {
    query = {}
  }
  try {
    headers = JSON.parse(row.headers_json) as Record<string, string>
  } catch {
    headers = {}
  }
  return {
    seq: Number(row.seq),
    method: row.method,
    path: row.path,
    query,
    headers,
    contentType: row.content_type,
    body: row.body,
    bodyBytes: Number(row.body_bytes),
    truncated: Boolean(row.truncated),
    sourceIp: row.source_ip,
    receivedAt: Number(row.received_at),
  }
}
