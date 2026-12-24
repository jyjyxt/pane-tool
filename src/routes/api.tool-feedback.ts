import { createHash, timingSafeEqual } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createFileRoute } from '@tanstack/react-router'

type FeedbackKind = 'idea' | 'bug' | 'ux'
type FeedbackStatus = 'new' | 'adopted' | 'archived'
type EmailDeliveryStatus =
  | ''
  | 'sent'
  | 'skipped_limit'
  | 'failed'
  | 'disabled'

interface FeedbackRow {
  id: number
  tool_id: string
  tool_name: string
  kind: string
  message: string
  credit_opt_in: number
  credit_name: string
  credit_url: string
  contact: string
  locale: string
  page_path: string
  status: string
  email_status: string
  email_note: string
  email_updated_at: number
  created_at: number
}

const MAX_BODY_BYTES = 16 * 1024
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000
const RATE_LIMIT_MAX_PER_WINDOW = 30
const DUPLICATE_COOLDOWN_MS = 10 * 60 * 1000
const TOOL_ID_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/i

// Resend free tier is 100/day and 3,000/month (UTC). Leave a small safety buffer
// so we stop calling Resend locally before hitting the hard cap.
const DEFAULT_RESEND_DAILY_LIMIT = 95
const DEFAULT_RESEND_MONTHLY_LIMIT = 2900

let cachedDb: DatabaseSync | null = null
let envLoaded = false
let cachedResendKey: string | null | undefined

const RESEND_KEY_RE = /\bre_[A-Za-z0-9_]{16,}\b/
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function resolveResendApiKey(): string | null {
  ensureOptionalEnvLoaded()

  const envKey = process.env.RESEND_API_KEY?.trim()
  if (envKey) {
    const match = envKey.match(RESEND_KEY_RE)
    return match ? match[0] : envKey
  }

  if (cachedResendKey !== undefined) return cachedResendKey

  const candidates: string[] = []
  if (process.env.RESEND_KEY_FILE?.trim()) {
    candidates.push(path.resolve(process.env.RESEND_KEY_FILE.trim()))
  }

  const cwd = process.cwd()
  for (const rel of ['../shared', '../../shared']) {
    const dir = path.resolve(cwd, rel)
    if (existsSync(path.join(dir, 'logs'))) {
      candidates.push(path.join(dir, 'resend'))
    }
  }
  candidates.push(path.join(cwd, 'data', 'resend'))

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue
    try {
      const content = readFileSync(filePath, 'utf8')
      const match = content.match(RESEND_KEY_RE)
      if (match) {
        cachedResendKey = match[0]
        return cachedResendKey
      }
    } catch {
      // Ignore unreadable key file
    }
  }

  cachedResendKey = null
  return null
}

function ensureOptionalEnvLoaded(): void {
  if (envLoaded) return
  envLoaded = true
  if (typeof process.loadEnvFile !== 'function') return

  const cwd = process.cwd()
  const candidates: string[] = []
  for (const rel of ['../shared', '../../shared']) {
    const dir = path.resolve(cwd, rel)
    if (existsSync(path.join(dir, 'logs'))) {
      candidates.push(path.join(dir, '.env'))
    }
  }
  candidates.push(path.join(cwd, '.env'))

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue
    try {
      process.loadEnvFile(filePath)
    } catch {
      // Ignore unreadable or malformed optional .env file
    }
  }
}

export function resolveFeedbackDbPath(): string {
  if (process.env.FEEDBACK_DB_PATH?.trim()) {
    return path.resolve(process.env.FEEDBACK_DB_PATH.trim())
  }
  if (process.env.PANETOOL_DATA_DIR?.trim()) {
    return path.join(
      path.resolve(process.env.PANETOOL_DATA_DIR.trim()),
      'panetool-feedback.sqlite',
    )
  }

  // Match AirPane's PM2 production layout (/home/web/panetool/current -> ../shared)
  // so feedback persists across zero-downtime deploys and cluster workers.
  const cwd = process.cwd()
  for (const rel of ['../shared', '../../shared']) {
    const candidate = path.resolve(cwd, rel)
    if (existsSync(path.join(candidate, 'logs'))) {
      return path.join(candidate, 'panetool-feedback.sqlite')
    }
  }

  return path.join(cwd, 'data', 'local-feedback.sqlite')
}

function getFeedbackDb(): DatabaseSync {
  if (cachedDb) return cachedDb

  const dbPath = resolveFeedbackDbPath()
  let db: DatabaseSync
  try {
    mkdirSync(path.dirname(dbPath), { recursive: true })
    db = new DatabaseSync(dbPath)
    try {
      chmodSync(dbPath, 0o600)
    } catch {
      // Ignore chmod errors on platforms without POSIX permissions
    }
  } catch {
    db = new DatabaseSync(':memory:')
  }

  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS tool_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id TEXT NOT NULL,
      tool_name TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'idea',
      message TEXT NOT NULL,
      credit_opt_in INTEGER NOT NULL DEFAULT 1,
      credit_name TEXT NOT NULL DEFAULT '',
      credit_url TEXT NOT NULL DEFAULT '',
      contact TEXT NOT NULL DEFAULT '',
      locale TEXT NOT NULL DEFAULT 'en',
      page_path TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      email_status TEXT NOT NULL DEFAULT '',
      email_note TEXT NOT NULL DEFAULT '',
      email_updated_at INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tool_feedback_tool_created
      ON tool_feedback (tool_id, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_tool_feedback_status_created
      ON tool_feedback (status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_tool_feedback_ip_created
      ON tool_feedback (ip_hash, created_at DESC);

    CREATE TABLE IF NOT EXISTS email_send_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feedback_id INTEGER NOT NULL DEFAULT 0,
      day_key TEXT NOT NULL,
      month_key TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_email_send_log_day_status
      ON email_send_log (day_key, status);

    CREATE INDEX IF NOT EXISTS idx_email_send_log_month_status
      ON email_send_log (month_key, status);
  `)

  // Smoothly migrate existing databases created before email delivery tracking
  const existingCols = new Set(
    (
      db.prepare('PRAGMA table_info(tool_feedback)').all() as Array<{
        name?: string
      }>
    ).map((col) => String(col.name ?? '')),
  )
  if (!existingCols.has('email_status')) {
    db.exec(
      "ALTER TABLE tool_feedback ADD COLUMN email_status TEXT NOT NULL DEFAULT ''",
    )
  }
  if (!existingCols.has('email_note')) {
    db.exec(
      "ALTER TABLE tool_feedback ADD COLUMN email_note TEXT NOT NULL DEFAULT ''",
    )
  }
  if (!existingCols.has('email_updated_at')) {
    db.exec(
      'ALTER TABLE tool_feedback ADD COLUMN email_updated_at INTEGER NOT NULL DEFAULT 0',
    )
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_tool_feedback_email_status_created
      ON tool_feedback (email_status, created_at DESC);
  `)

  cachedDb = db
  return db
}

function getUtcDateKeys(nowMs = Date.now()): {
  dayKey: string
  monthKey: string
} {
  const iso = new Date(nowMs).toISOString()
  return {
    dayKey: iso.slice(0, 10),
    monthKey: iso.slice(0, 7),
  }
}

function parseNonNegativeLimit(
  raw: string | undefined,
  fallback: number,
): number {
  if (raw === undefined || raw.trim() === '') return fallback
  const n = Number(raw.trim())
  if (!Number.isFinite(n) || n < 0) return fallback
  return Math.floor(n)
}

function resolveResendLimits(): { dailyLimit: number; monthlyLimit: number } {
  ensureOptionalEnvLoaded()
  return {
    dailyLimit: parseNonNegativeLimit(
      process.env.RESEND_DAILY_LIMIT,
      DEFAULT_RESEND_DAILY_LIMIT,
    ),
    monthlyLimit: parseNonNegativeLimit(
      process.env.RESEND_MONTHLY_LIMIT,
      DEFAULT_RESEND_MONTHLY_LIMIT,
    ),
  }
}

interface EmailQuotaSnapshot {
  dayKey: string
  monthKey: string
  dailyUsed: number
  dailyLimit: number
  monthlyUsed: number
  monthlyLimit: number
  blockedReason: string | null
  unemailedCount: number
}

function getEmailQuotaSnapshot(
  db: DatabaseSync,
  nowMs = Date.now(),
): EmailQuotaSnapshot {
  const { dayKey, monthKey } = getUtcDateKeys(nowMs)
  const { dailyLimit, monthlyLimit } = resolveResendLimits()

  const dayCountRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM email_send_log
       WHERE day_key = ? AND status IN ('reserved', 'sent')`,
    )
    .get(dayKey) as { cnt: number | bigint } | undefined
  const monthCountRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM email_send_log
       WHERE month_key = ? AND status IN ('reserved', 'sent')`,
    )
    .get(monthKey) as { cnt: number | bigint } | undefined
  const monthBlockRow = db
    .prepare(
      `SELECT note
       FROM email_send_log
       WHERE month_key = ? AND status = 'quota_blocked_month'
       ORDER BY id DESC
       LIMIT 1`,
    )
    .get(monthKey) as { note: string } | undefined
  const dayBlockRow = db
    .prepare(
      `SELECT note
       FROM email_send_log
       WHERE day_key = ? AND status = 'quota_blocked_day'
       ORDER BY id DESC
       LIMIT 1`,
    )
    .get(dayKey) as { note: string } | undefined
  const unemailedRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM tool_feedback
       WHERE email_status IN ('skipped_limit', 'failed')`,
    )
    .get() as { cnt: number | bigint } | undefined

  const dailyUsed = Number(dayCountRow?.cnt ?? 0)
  const monthlyUsed = Number(monthCountRow?.cnt ?? 0)
  let blockedReason: string | null = null
  if (monthBlockRow) {
    blockedReason = monthBlockRow.note || `Resend monthly quota reached (${monthKey})`
  } else if (monthlyUsed >= monthlyLimit) {
    blockedReason = `Monthly email limit reached (${monthlyUsed}/${monthlyLimit})`
  } else if (dayBlockRow) {
    blockedReason = dayBlockRow.note || `Resend daily quota reached (${dayKey})`
  } else if (dailyUsed >= dailyLimit) {
    blockedReason = `Daily email limit reached (${dailyUsed}/${dailyLimit})`
  }

  return {
    dayKey,
    monthKey,
    dailyUsed,
    dailyLimit,
    monthlyUsed,
    monthlyLimit,
    blockedReason,
    unemailedCount: Number(unemailedRow?.cnt ?? 0),
  }
}

function updateFeedbackEmailStatus(
  db: DatabaseSync,
  feedbackId: number,
  status: EmailDeliveryStatus,
  note: string,
  nowMs = Date.now(),
): void {
  try {
    db.prepare(
      `UPDATE tool_feedback
       SET email_status = ?, email_note = ?, email_updated_at = ?
       WHERE id = ?`,
    ).run(status, note.slice(0, 240), nowMs, feedbackId)
  } catch {
    // Ignore DB update errors on async email status tracking
  }
}

function tryReserveResendSlot(
  db: DatabaseSync,
  feedbackId: number,
  nowMs = Date.now(),
): { allowed: true; logId: number } | { allowed: false; reason: string } {
  const { dayKey, monthKey } = getUtcDateKeys(nowMs)
  const { dailyLimit, monthlyLimit } = resolveResendLimits()

  db.exec('BEGIN IMMEDIATE')
  try {
    const monthBlockRow = db
      .prepare(
        `SELECT note
         FROM email_send_log
         WHERE month_key = ? AND status = 'quota_blocked_month'
         ORDER BY id DESC
         LIMIT 1`,
      )
      .get(monthKey) as { note: string } | undefined
    const dayBlockRow = db
      .prepare(
        `SELECT note
         FROM email_send_log
         WHERE day_key = ? AND status = 'quota_blocked_day'
         ORDER BY id DESC
         LIMIT 1`,
      )
      .get(dayKey) as { note: string } | undefined

    const dayCountRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM email_send_log
         WHERE day_key = ? AND status IN ('reserved', 'sent')`,
      )
      .get(dayKey) as { cnt: number | bigint } | undefined
    const monthCountRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM email_send_log
         WHERE month_key = ? AND status IN ('reserved', 'sent')`,
      )
      .get(monthKey) as { cnt: number | bigint } | undefined

    const dailyUsed = Number(dayCountRow?.cnt ?? 0)
    const monthlyUsed = Number(monthCountRow?.cnt ?? 0)

    let skipReason: string | null = null
    if (monthBlockRow) {
      skipReason =
        monthBlockRow.note || `Resend monthly quota reached (${monthKey})`
    } else if (monthlyUsed >= monthlyLimit) {
      skipReason = `Monthly email limit reached (${monthlyUsed}/${monthlyLimit})`
    } else if (dayBlockRow) {
      skipReason = dayBlockRow.note || `Resend daily quota reached (${dayKey})`
    } else if (dailyUsed >= dailyLimit) {
      skipReason = `Daily email limit reached (${dailyUsed}/${dailyLimit})`
    }

    if (skipReason) {
      db.prepare(
        `INSERT INTO email_send_log (feedback_id, day_key, month_key, status, note, created_at)
         VALUES (?, ?, ?, 'skipped_limit', ?, ?)`,
      ).run(feedbackId, dayKey, monthKey, skipReason.slice(0, 240), nowMs)
      db.prepare(
        `UPDATE tool_feedback
         SET email_status = 'skipped_limit', email_note = ?, email_updated_at = ?
         WHERE id = ?`,
      ).run(skipReason.slice(0, 240), nowMs, feedbackId)
      db.exec('COMMIT')
      return { allowed: false, reason: skipReason }
    }

    const res = db
      .prepare(
        `INSERT INTO email_send_log (feedback_id, day_key, month_key, status, note, created_at)
         VALUES (?, ?, ?, 'reserved', '', ?)`,
      )
      .run(feedbackId, dayKey, monthKey, nowMs)
    db.exec('COMMIT')
    return { allowed: true, logId: Number(res.lastInsertRowid) }
  } catch (err) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // Ignore rollback errors
    }
    throw err
  }
}

function finalizeResendSlot(
  db: DatabaseSync,
  params: {
    logId: number
    feedbackId: number
    logStatus: 'sent' | 'failed' | 'quota_blocked_day' | 'quota_blocked_month'
    feedbackEmailStatus: EmailDeliveryStatus
    note: string
  },
): void {
  const nowMs = Date.now()
  const trimmedNote = params.note.slice(0, 240)
  try {
    db.prepare(
      `UPDATE email_send_log
       SET status = ?, note = ?
       WHERE id = ?`,
    ).run(params.logStatus, trimmedNote, params.logId)
    db.prepare(
      `UPDATE tool_feedback
       SET email_status = ?, email_note = ?, email_updated_at = ?
       WHERE id = ?`,
    ).run(params.feedbackEmailStatus, trimmedNote, nowMs, params.feedbackId)
  } catch {
    // Ignore DB update errors on async email callback
  }
}

function classifyResendQuotaError(
  httpStatus: number,
  detail: string,
): 'month' | 'day' | null {
  if (httpStatus !== 429 && httpStatus !== 403) return null
  const lower = detail.toLowerCase()
  // Ignore transient per-second rate limiting ("rate_limit_exceeded" / "too many requests")
  if (
    lower.includes('monthly_quota_exceeded') ||
    (lower.includes('monthly') && (lower.includes('quota') || lower.includes('limit')))
  ) {
    return 'month'
  }
  if (
    lower.includes('daily_quota_exceeded') ||
    (lower.includes('daily') && (lower.includes('quota') || lower.includes('limit'))) ||
    lower.includes('quota_exceeded')
  ) {
    return 'day'
  }
  return null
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

function normalizeString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen)
}

function normalizeKind(raw: unknown): FeedbackKind {
  if (raw === 'bug' || raw === 'ux' || raw === 'idea') {
    return raw
  }
  return 'idea'
}

function normalizeStatus(raw: unknown): FeedbackStatus | null {
  if (raw === 'new' || raw === 'adopted' || raw === 'archived') {
    return raw
  }
  return null
}

function normalizeEmailStatus(raw: unknown): EmailDeliveryStatus | null {
  if (
    raw === 'sent' ||
    raw === 'skipped_limit' ||
    raw === 'failed' ||
    raw === 'disabled'
  ) {
    return raw
  }
  return null
}

function normalizeLocale(raw: unknown): string {
  if (raw === 'zh-CN' || raw === 'ja' || raw === 'en') {
    return raw
  }
  return 'en'
}

function normalizeCreditUrl(raw: unknown): { value: string; valid: boolean } {
  const trimmed = normalizeString(raw, 200)
  if (!trimmed) return { value: '', valid: true }

  const candidate =
    /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { value: '', valid: false }
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { value: '', valid: false }
    }
    return { value: parsed.toString().slice(0, 200), valid: true }
  } catch {
    return { value: '', valid: false }
  }
}

function getClientIpHash(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')
  const forwarded = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  const rawIp =
    cfIp?.trim() ||
    forwarded?.split(',')[0]?.trim() ||
    realIp?.trim() ||
    'unknown'
  const salt = process.env.FEEDBACK_IP_SALT || 'panetool-feedback-v1'
  return createHash('sha256')
    .update(`${salt}:${rawIp}`)
    .digest('hex')
    .slice(0, 24)
}

function isAuthorizedAdmin(request: Request): boolean {
  ensureOptionalEnvLoaded()
  const configured = process.env.FEEDBACK_ADMIN_TOKEN?.trim()
  if (!configured) return false
  const header = request.headers.get('authorization') || ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  if (!match) return false
  const provided = match[1].trim()
  const a = Buffer.from(configured)
  const b = Buffer.from(provided)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

interface FeedbackNotifyPayload {
  id: number
  toolId: string
  toolName: string
  kind: FeedbackKind
  message: string
  creditOptIn: boolean
  creditName: string
  creditUrl: string
  contact: string
  locale: string
  pagePath: string
}

const KIND_TELEGRAM_LABEL: Record<FeedbackKind, string> = {
  idea: '💡 功能建议',
  bug: '🐛 发现问题',
  ux: '✨ 体验优化',
}

function escapeTelegramHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function shouldIncludeContactForChat(chatId: string): boolean {
  const override = process.env.TELEGRAM_INCLUDE_CONTACT?.trim().toLowerCase()
  if (override === 'true' || override === '1') return true
  if (override === 'false' || override === '0') return false
  // Telegram group/supergroup chat IDs are negative; private DM chat IDs are positive.
  // Default to redacting private contact info when posting into groups.
  return !chatId.startsWith('-')
}

function buildTelegramMessageHtml(
  payload: FeedbackNotifyPayload,
  includeContact: boolean,
): string {
  const siteBase = (
    process.env.PUBLIC_SITE_URL?.trim() || 'https://panetool.com'
  ).replace(/\/+$/, '')
  const isNewToolWish = payload.toolId === 'new-tool-wish'
  const normalizedPath = payload.pagePath.startsWith('/')
    ? payload.pagePath
    : isNewToolWish
      ? '/'
      : `/tools/${payload.toolId}`
  const toolUrl = `${siteBase}${normalizedPath}`

  const kindLabel = isNewToolWish
    ? '🌟 新工具许愿'
    : KIND_TELEGRAM_LABEL[payload.kind] || payload.kind
  const toolDisplay = isNewToolWish
    ? '首页新工具许愿'
    : payload.toolName
      ? `${payload.toolName} (${payload.toolId})`
      : payload.toolId

  const creditText = payload.creditOptIn
    ? payload.creditName
      ? `${escapeTelegramHtml(payload.creditName)}${
          payload.creditUrl
            ? ` · ${escapeTelegramHtml(payload.creditUrl)}`
            : ''
        }`
      : '愿意署名（未填昵称）'
    : '匿名 / 不署名'

  let contactLine = ''
  if (payload.contact) {
    contactLine = includeContact
      ? `<b>联系：</b>${escapeTelegramHtml(payload.contact)}`
      : '<b>联系：</b>已留联系方式（群内已自动隐藏，请运行 <code>pnpm feedback:inbox</code> 查看）'
  }

  const snippetMessage =
    payload.message.length > 1200
      ? `${payload.message.slice(0, 1200)}…`
      : payload.message

  const lines = [
    `${kindLabel} <b>PaneTool 新共创建议 #${payload.id}</b>`,
    '',
    `<b>工具：</b><a href="${escapeTelegramHtml(toolUrl)}">${escapeTelegramHtml(toolDisplay)}</a>`,
    `<b>语言：</b><code>${escapeTelegramHtml(payload.locale)}</code>`,
    '',
    `<b>内容：</b>\n${escapeTelegramHtml(snippetMessage)}`,
    '',
    `<b>署名：</b>${creditText}`,
  ]
  if (contactLine) {
    lines.push(contactLine)
  }

  return lines.join('\n')
}

function notifyTelegramAsync(payload: FeedbackNotifyPayload): void {
  ensureOptionalEnvLoaded()
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const rawChatIds = process.env.TELEGRAM_CHAT_ID?.trim()
  if (!botToken || !rawChatIds) return

  const chatIds = rawChatIds
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  if (chatIds.length === 0) return

  const apiBase = (
    process.env.TELEGRAM_API_BASE?.trim() || 'https://api.telegram.org'
  ).replace(/\/+$/, '')
  const rawThreadId = process.env.TELEGRAM_THREAD_ID?.trim()
  const threadId =
    rawThreadId && /^\d+$/.test(rawThreadId) ? Number(rawThreadId) : null

  const endpoint = `${apiBase}/bot${botToken}/sendMessage`

  for (const chatId of chatIds) {
    const includeContact = shouldIncludeContactForChat(chatId)
    const text = buildTelegramMessageHtml(payload, includeContact)
    const body: Record<string, unknown> = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }
    if (threadId !== null && chatId.startsWith('-')) {
      body.message_thread_id = threadId
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    timer.unref?.()

    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const detail = await res.text().catch(() => '')
          console.warn(
            `[panetool] telegram notify failed (${res.status}) for chat ${chatId}: ${detail.slice(0, 200)}`,
          )
        }
      })
      .catch((err) => {
        console.warn(
          `[panetool] telegram notify error for chat ${chatId}:`,
          err instanceof Error ? err.message : String(err),
        )
      })
      .finally(() => {
        clearTimeout(timer)
      })
  }
}

function notifyResendEmailAsync(payload: FeedbackNotifyPayload): void {
  const db = getFeedbackDb()
  const apiKey = resolveResendApiKey()
  if (!apiKey) {
    updateFeedbackEmailStatus(db, payload.id, 'disabled', 'Resend API key not configured')
    return
  }

  const rawTo = process.env.RESEND_TO_EMAIL?.trim() || 'hi@panetool.com'
  const to = rawTo
    .split(',')
    .map((addr) => addr.trim())
    .filter(Boolean)
  if (to.length === 0) {
    updateFeedbackEmailStatus(db, payload.id, 'disabled', 'RESEND_TO_EMAIL is empty')
    return
  }

  let reservation:
    | { allowed: true; logId: number }
    | { allowed: false; reason: string }
  try {
    reservation = tryReserveResendSlot(db, payload.id)
  } catch (err) {
    console.warn(
      `[panetool] resend quota check failed for feedback #${payload.id}, skipping email:`,
      err instanceof Error ? err.message : String(err),
    )
    updateFeedbackEmailStatus(
      db,
      payload.id,
      'failed',
      `Quota check error: ${err instanceof Error ? err.message : String(err)}`,
    )
    return
  }

  if (!reservation.allowed) {
    console.warn(
      `[panetool] resend email skipped for feedback #${payload.id}: ${reservation.reason}`,
    )
    return
  }

  const { logId } = reservation

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || 'PaneTool <hi@panetool.com>'

  const siteBase = (
    process.env.PUBLIC_SITE_URL?.trim() || 'https://panetool.com'
  ).replace(/\/+$/, '')
  const isNewToolWish = payload.toolId === 'new-tool-wish'
  const normalizedPath = payload.pagePath.startsWith('/')
    ? payload.pagePath
    : isNewToolWish
      ? '/'
      : `/tools/${payload.toolId}`
  const toolUrl = `${siteBase}${normalizedPath}`

  const kindLabel = isNewToolWish
    ? '🌟 新工具许愿'
    : KIND_TELEGRAM_LABEL[payload.kind] || payload.kind
  const toolDisplay = isNewToolWish
    ? '首页新工具许愿'
    : payload.toolName
      ? `${payload.toolName} (${payload.toolId})`
      : payload.toolId

  const preview = payload.message.replace(/\s+/g, ' ').trim().slice(0, 48)
  const subjectPrefix = isNewToolWish
    ? `[PaneTool 新工具许愿 #${payload.id}]`
    : `[PaneTool 共创建议 #${payload.id}] ${payload.toolName || payload.toolId}`
  const subject = `${subjectPrefix} — ${preview}${payload.message.length > 48 ? '…' : ''}`

  const creditText = payload.creditOptIn
    ? payload.creditName
      ? `${payload.creditName}${payload.creditUrl ? ` (${payload.creditUrl})` : ''}`
      : '愿意署名（未填昵称）'
    : '匿名 / 不署名'

  const textLines = [
    `${kindLabel} #${payload.id}`,
    `工具：${toolDisplay}`,
    `链接：${toolUrl}`,
    `语言：${payload.locale}`,
    '',
    '内容：',
    payload.message,
    '',
    `署名：${creditText}`,
    `联系：${payload.contact || '（未填）'}`,
    '',
    `快速生成鸣谢代码：pnpm feedback:inbox -- --snippet ${payload.id}`,
  ]

  const safeUrl = escapeTelegramHtml(toolUrl)
  const safeCreditUrl = payload.creditUrl ? escapeTelegramHtml(payload.creditUrl) : ''
  const html = `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;color:#18181b;line-height:1.6;">
  <div style="padding:16px 20px;border:1px solid #e4e4e7;border-radius:10px;background:#ffffff;">
    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#e11d48;">
      ${escapeTelegramHtml(kindLabel)} · #${payload.id}
    </div>
    <h2 style="margin:6px 0 12px;font-size:18px;line-height:1.35;">
      <a href="${safeUrl}" style="color:#18181b;text-decoration:none;">${escapeTelegramHtml(toolDisplay)}</a>
    </h2>
    <div style="padding:14px 16px;border-radius:8px;background:#f4f4f5;border:1px solid #e4e4e7;white-space:pre-wrap;font-size:14px;color:#09090b;">${escapeTelegramHtml(payload.message)}</div>
    <table style="width:100%;margin-top:14px;border-collapse:collapse;font-size:13px;color:#3f3f46;">
      <tr>
        <td style="padding:4px 8px 4px 0;color:#71717a;width:72px;">工具页</td>
        <td style="padding:4px 0;"><a href="${safeUrl}" style="color:#e11d48;">${safeUrl}</a></td>
      </tr>
      <tr>
        <td style="padding:4px 8px 4px 0;color:#71717a;">署名</td>
        <td style="padding:4px 0;">${
          payload.creditOptIn && payload.creditName
            ? safeCreditUrl
              ? `${escapeTelegramHtml(payload.creditName)} · <a href="${safeCreditUrl}" style="color:#e11d48;">${safeCreditUrl}</a>`
              : escapeTelegramHtml(payload.creditName)
            : escapeTelegramHtml(creditText)
        }</td>
      </tr>
      <tr>
        <td style="padding:4px 8px 4px 0;color:#71717a;">联系方式</td>
        <td style="padding:4px 0;">${escapeTelegramHtml(payload.contact || '（未填）')}</td>
      </tr>
      <tr>
        <td style="padding:4px 8px 4px 0;color:#71717a;">语言</td>
        <td style="padding:4px 0;"><code>${escapeTelegramHtml(payload.locale)}</code></td>
      </tr>
    </table>
    <div style="margin-top:16px;padding-top:12px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;">
      生成鸣谢代码：<code>pnpm feedback:inbox -- --snippet ${payload.id}</code>
    </div>
  </div>
</div>`.trim()

  const emailBody: Record<string, unknown> = {
    from,
    to,
    subject,
    text: textLines.join('\n'),
    html,
  }
  if (payload.contact && SIMPLE_EMAIL_RE.test(payload.contact)) {
    emailBody.reply_to = payload.contact
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  timer.unref?.()

  void fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify(emailBody),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as {
          id?: string
        } | null
        finalizeResendSlot(db, {
          logId,
          feedbackId: payload.id,
          logStatus: 'sent',
          feedbackEmailStatus: 'sent',
          note: data?.id ? `resend:${data.id}` : 'sent',
        })
        return
      }

      const detail = await res.text().catch(() => '')
      const quotaKind = classifyResendQuotaError(res.status, detail)
      if (quotaKind === 'month') {
        const reason = `Resend monthly quota exceeded (${res.status}): ${detail.slice(0, 140)}`
        finalizeResendSlot(db, {
          logId,
          feedbackId: payload.id,
          logStatus: 'quota_blocked_month',
          feedbackEmailStatus: 'skipped_limit',
          note: reason,
        })
        console.warn(
          `[panetool] ${reason} — pausing email notifications for this UTC month`,
        )
        return
      }
      if (quotaKind === 'day') {
        const reason = `Resend daily quota exceeded (${res.status}): ${detail.slice(0, 140)}`
        finalizeResendSlot(db, {
          logId,
          feedbackId: payload.id,
          logStatus: 'quota_blocked_day',
          feedbackEmailStatus: 'skipped_limit',
          note: reason,
        })
        console.warn(
          `[panetool] ${reason} — pausing email notifications for today (UTC)`,
        )
        return
      }

      const errNote = `Resend HTTP ${res.status}: ${detail.slice(0, 180)}`
      finalizeResendSlot(db, {
        logId,
        feedbackId: payload.id,
        logStatus: 'failed',
        feedbackEmailStatus: 'failed',
        note: errNote,
      })
      console.warn(`[panetool] resend email notify failed (${res.status}): ${detail.slice(0, 200)}`)
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : String(err)
      finalizeResendSlot(db, {
        logId,
        feedbackId: payload.id,
        logStatus: 'failed',
        feedbackEmailStatus: 'failed',
        note: `Network error: ${msg}`,
      })
      console.warn('[panetool] resend email notify error:', msg)
    })
    .finally(() => {
      clearTimeout(timer)
    })
}

function notifyWebhookAsync(payload: FeedbackNotifyPayload): void {
  ensureOptionalEnvLoaded()
  const webhookUrl = process.env.FEEDBACK_WEBHOOK_URL?.trim()
  if (!webhookUrl) return

  const title = `[PaneTool 共创建议 #${payload.id}] ${payload.toolName || payload.toolId} (${payload.kind})`
  const lines = [
    `Tool: ${payload.toolId}${payload.toolName ? ` (${payload.toolName})` : ''}`,
    `Type: ${payload.kind} | Locale: ${payload.locale}`,
    `Message:\n${payload.message}`,
    payload.creditOptIn
      ? `Credit: ${payload.creditName || '(not provided)'}${payload.creditUrl ? ` <${payload.creditUrl}>` : ''}`
      : 'Credit: opt-out',
    payload.contact ? `Contact: ${payload.contact}` : 'Contact: (none)',
  ]
  const text = `${title}\n${lines.join('\n')}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3500)
  timer.unref?.()

  void fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      text,
      content: text,
      title,
      body: lines.join('\n'),
      feedback: payload,
    }),
    signal: controller.signal,
  })
    .catch(() => {
      // Never block or fail user submission if external webhook fails
    })
    .finally(() => {
      clearTimeout(timer)
    })
}

export const Route = createFileRoute('/api/tool-feedback')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const contentLength = Number(request.headers.get('content-length') || '0')
        if (contentLength > MAX_BODY_BYTES) {
          return jsonResponse({ error: 'Payload too large' }, 413)
        }

        let rawText = ''
        try {
          rawText = await request.text()
        } catch {
          return jsonResponse({ error: 'Invalid request body' }, 400)
        }
        if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
          return jsonResponse({ error: 'Payload too large' }, 413)
        }

        let body: Record<string, unknown>
        try {
          const parsed = JSON.parse(rawText)
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return jsonResponse({ error: 'Invalid JSON body' }, 400)
          }
          body = parsed as Record<string, unknown>
        } catch {
          return jsonResponse({ error: 'Invalid JSON body' }, 400)
        }

        // Silent honeypot for naive spam bots
        if (typeof body.website === 'string' && body.website.trim().length > 0) {
          return jsonResponse({ ok: true, id: 0 }, 200)
        }

        const toolId = normalizeString(body.toolId, 80)
        if (!toolId || !TOOL_ID_RE.test(toolId)) {
          return jsonResponse({ error: 'Invalid toolId' }, 400)
        }

        const message = normalizeString(body.message, 1500)
        if (message.length < 2) {
          return jsonResponse({ error: 'Message is too short' }, 400)
        }

        const toolName = normalizeString(body.toolName, 120)
        const kind = normalizeKind(body.kind)
        const rawCreditName = normalizeString(body.creditName, 40)
        const rawCreditUrl = normalizeCreditUrl(body.creditUrl)
        const creditOptIn =
          Boolean(body.creditOptIn) ||
          Boolean(rawCreditName) ||
          Boolean(rawCreditUrl.value)
        const creditName = creditOptIn ? rawCreditName : ''
        const creditUrlResult = creditOptIn
          ? rawCreditUrl
          : { value: '', valid: true }
        if (!creditUrlResult.valid) {
          return jsonResponse({ error: 'Invalid creditUrl' }, 400)
        }
        const contact = normalizeString(body.contact, 120)
        const locale = normalizeLocale(body.locale)
        const pagePath = normalizeString(body.pagePath, 200)
        const userAgent = normalizeString(request.headers.get('user-agent'), 240)
        const ipHash = getClientIpHash(request)
        const now = Date.now()

        const db = getFeedbackDb()

        // Rate limit per hashed IP
        const recentRow = db
          .prepare(
            `SELECT COUNT(*) AS cnt
             FROM tool_feedback
             WHERE ip_hash = ? AND created_at > ?`,
          )
          .get(ipHash, now - RATE_LIMIT_WINDOW_MS) as
          | { cnt: number | bigint }
          | undefined

        if (Number(recentRow?.cnt ?? 0) >= RATE_LIMIT_MAX_PER_WINDOW) {
          return jsonResponse(
            { error: 'Too many submissions. Please try again later.' },
            429,
          )
        }

        // Deduplicate accidental double-clicks within 10 minutes
        const dupRow = db
          .prepare(
            `SELECT id
             FROM tool_feedback
             WHERE ip_hash = ? AND tool_id = ? AND message = ? AND created_at > ?
             LIMIT 1`,
          )
          .get(ipHash, toolId, message, now - DUPLICATE_COOLDOWN_MS) as
          | { id: number | bigint }
          | undefined

        if (dupRow) {
          return jsonResponse({ ok: true, id: Number(dupRow.id), duplicate: true })
        }

        const result = db
          .prepare(
            `INSERT INTO tool_feedback (
              tool_id, tool_name, kind, message,
              credit_opt_in, credit_name, credit_url, contact,
              locale, page_path, ip_hash, user_agent, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`,
          )
          .run(
            toolId,
            toolName,
            kind,
            message,
            creditOptIn ? 1 : 0,
            creditName,
            creditUrlResult.value,
            contact,
            locale,
            pagePath,
            ipHash,
            userAgent,
            now,
          )

        const id = Number(result.lastInsertRowid)

        const notifyPayload: FeedbackNotifyPayload = {
          id,
          toolId,
          toolName,
          kind,
          message,
          creditOptIn,
          creditName,
          creditUrl: creditUrlResult.value,
          contact,
          locale,
          pagePath,
        }

        notifyResendEmailAsync(notifyPayload)
        notifyTelegramAsync(notifyPayload)
        notifyWebhookAsync(notifyPayload)

        return jsonResponse({ ok: true, id }, 201)
      },

      GET: async ({ request }) => {
        ensureOptionalEnvLoaded()
        if (!process.env.FEEDBACK_ADMIN_TOKEN?.trim()) {
          return jsonResponse({ error: 'Not found' }, 404)
        }
        if (!isAuthorizedAdmin(request)) {
          return jsonResponse({ error: 'Unauthorized' }, 401)
        }

        const db = getFeedbackDb()
        const url = new URL(request.url)
        const status = normalizeStatus(url.searchParams.get('status'))
        const toolId = normalizeString(url.searchParams.get('toolId'), 80)
        const emailStatus = normalizeEmailStatus(
          url.searchParams.get('emailStatus'),
        )
        const unemailed =
          url.searchParams.get('unemailed') === '1' ||
          url.searchParams.get('unemailed') === 'true'
        const limit = Math.max(
          1,
          Math.min(200, Number(url.searchParams.get('limit') || '50') || 50),
        )

        const clauses: string[] = []
        const params: Array<string | number> = []

        if (status) {
          clauses.push('status = ?')
          params.push(status)
        }
        if (toolId) {
          clauses.push('tool_id = ?')
          params.push(toolId)
        }
        if (emailStatus) {
          clauses.push('email_status = ?')
          params.push(emailStatus)
        } else if (unemailed) {
          clauses.push("email_status IN ('skipped_limit', 'failed')")
        }

        const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
        params.push(limit)

        const rows = db
          .prepare(
            `SELECT id, tool_id, tool_name, kind, message,
                    credit_opt_in, credit_name, credit_url, contact,
                    locale, page_path, status,
                    email_status, email_note, email_updated_at,
                    created_at
             FROM tool_feedback
             ${where}
             ORDER BY created_at DESC
             LIMIT ?`,
          )
          .all(...params) as unknown as FeedbackRow[]

        return jsonResponse({
          ok: true,
          count: rows.length,
          emailQuota: getEmailQuotaSnapshot(db),
          items: rows.map((row) => ({
            id: Number(row.id),
            toolId: row.tool_id,
            toolName: row.tool_name,
            kind: row.kind,
            message: row.message,
            creditOptIn: Boolean(row.credit_opt_in),
            creditName: row.credit_name,
            creditUrl: row.credit_url,
            contact: row.contact,
            locale: row.locale,
            pagePath: row.page_path,
            status: row.status,
            emailStatus: row.email_status || '',
            emailNote: row.email_note || '',
            emailUpdatedAt: Number(row.email_updated_at || 0),
            createdAt: Number(row.created_at),
          })),
        })
      },

      PATCH: async ({ request }) => {
        ensureOptionalEnvLoaded()
        if (!process.env.FEEDBACK_ADMIN_TOKEN?.trim()) {
          return jsonResponse({ error: 'Not found' }, 404)
        }
        if (!isAuthorizedAdmin(request)) {
          return jsonResponse({ error: 'Unauthorized' }, 401)
        }

        let body: Record<string, unknown>
        try {
          body = (await request.json()) as Record<string, unknown>
        } catch {
          return jsonResponse({ error: 'Invalid JSON body' }, 400)
        }

        const id = Number(body.id)
        const status = normalizeStatus(body.status)
        if (!Number.isSafeInteger(id) || id <= 0 || !status) {
          return jsonResponse({ error: 'Invalid id or status' }, 400)
        }

        const db = getFeedbackDb()
        const info = db
          .prepare('UPDATE tool_feedback SET status = ? WHERE id = ?')
          .run(status, id)

        if (Number(info.changes) === 0) {
          return jsonResponse({ error: 'Feedback item not found' }, 404)
        }

        return jsonResponse({ ok: true, id, status })
      },
    },
  },
})
