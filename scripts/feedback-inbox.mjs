#!/usr/bin/env node
/**
 * Inspect and triage PaneTool co-creation feedback stored in SQLite.
 *
 * Usage:
 *   node scripts/feedback-inbox.mjs [--status new|adopted|archived] [--tool <toolId>] [--limit 50]
 *   node scripts/feedback-inbox.mjs --unemailed
 *   node scripts/feedback-inbox.mjs --email-status skipped_limit|failed|sent|disabled
 *   node scripts/feedback-inbox.mjs --mark <id> adopted|archived|new
 *   node scripts/feedback-inbox.mjs --snippet <id>
 *   node scripts/feedback-inbox.mjs --tg-chats
 *   node scripts/feedback-inbox.mjs --tg-test
 *   node scripts/feedback-inbox.mjs --email-test
 *
 * Reads FEEDBACK_DB_PATH / RESEND_* / TELEGRAM_* from environment or optional .env
 * (checks ../shared/.env, ../../shared/.env, ./.env) and key files (../shared/resend, ./data/resend).
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

function loadOptionalEnv() {
  if (typeof process.loadEnvFile !== 'function') return
  const cwd = process.cwd()
  const candidates = []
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
      // Ignore malformed optional .env
    }
  }
}

loadOptionalEnv()

function resolveDbPath() {
  if (process.env.FEEDBACK_DB_PATH?.trim()) {
    return path.resolve(process.env.FEEDBACK_DB_PATH.trim())
  }
  const cwd = process.cwd()
  for (const rel of ['../shared', '../../shared']) {
    const candidate = path.resolve(cwd, rel)
    if (existsSync(path.join(candidate, 'logs'))) {
      return path.join(candidate, 'panetool-feedback.sqlite')
    }
  }
  return path.join(cwd, 'data', 'local-feedback.sqlite')
}

function parseArgs(argv) {
  const opts = {
    status: '',
    tool: '',
    emailStatus: '',
    unemailed: false,
    limit: 50,
    markId: null,
    markStatus: '',
    snippetId: null,
    db: '',
    tgChats: false,
    tgTest: false,
    emailTest: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--status' && argv[i + 1]) {
      opts.status = argv[++i]
    } else if (arg === '--tool' && argv[i + 1]) {
      opts.tool = argv[++i]
    } else if (arg === '--email-status' && argv[i + 1]) {
      opts.emailStatus = argv[++i]
    } else if (arg === '--unemailed') {
      opts.unemailed = true
    } else if (arg === '--limit' && argv[i + 1]) {
      opts.limit = Math.max(1, Math.min(200, Number(argv[++i]) || 50))
    } else if (arg === '--db' && argv[i + 1]) {
      opts.db = path.resolve(argv[++i])
    } else if (arg === '--mark' && argv[i + 1] && argv[i + 2]) {
      opts.markId = Number(argv[++i])
      opts.markStatus = argv[++i]
    } else if (arg === '--snippet' && argv[i + 1]) {
      opts.snippetId = Number(argv[++i])
    } else if (arg === '--tg-chats') {
      opts.tgChats = true
    } else if (arg === '--tg-test') {
      opts.tgTest = true
    } else if (arg === '--email-test') {
      opts.emailTest = true
    } else if (arg === '-h' || arg === '--help') {
      console.log(`PaneTool Feedback Inbox CLI

Usage:
  node scripts/feedback-inbox.mjs [--status new|adopted|archived] [--tool <toolId>] [--limit 50]
  node scripts/feedback-inbox.mjs --unemailed # Only show feedback whose email was skipped due to limit or failed
  node scripts/feedback-inbox.mjs --email-status skipped_limit|failed|sent|disabled
  node scripts/feedback-inbox.mjs --mark <id> adopted|archived|new
  node scripts/feedback-inbox.mjs --snippet <id>
  node scripts/feedback-inbox.mjs --email-test # Send a test email via Resend to RESEND_TO_EMAIL (default hi@panetool.com)
  node scripts/feedback-inbox.mjs --tg-chats   # Discover Telegram chat_id & thread_id
  node scripts/feedback-inbox.mjs --tg-test    # Send a test notification to TELEGRAM_CHAT_ID
`)
      process.exit(0)
    }
  }
  return opts
}

function resolveResendKey() {
  const keyRe = /\bre_[A-Za-z0-9_]{16,}\b/
  const fromEnv = process.env.RESEND_API_KEY?.trim()
  if (fromEnv) {
    const m = fromEnv.match(keyRe)
    return { key: m ? m[0] : fromEnv, source: 'env:RESEND_API_KEY' }
  }
  const candidates = []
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
    const content = readFileSync(filePath, 'utf8')
    const m = content.match(keyRe)
    if (m) return { key: m[0], source: filePath }
  }
  return null
}

async function runEmailTest() {
  const resolved = resolveResendKey()
  if (!resolved) {
    console.error('Missing Resend API key (checked RESEND_API_KEY env, ../shared/resend, data/resend)')
    process.exit(1)
  }
  const to = (process.env.RESEND_TO_EMAIL?.trim() || 'hi@panetool.com')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'PaneTool <hi@panetool.com>'

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resolved.key}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({
      from,
      to,
      subject: '[PaneTool] 共创建议邮件提醒连通测试',
      text: '如果你收到这封邮件，说明 PaneTool 的共创建议邮件提醒已经配置成功！以后只要有用户提交建议或许愿新工具，都会立刻发到这个邮箱。',
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error(`Resend API error (${res.status}) [from=${from} -> to=${to.join(',')}]:`, JSON.stringify(data))
    process.exit(1)
  }
  console.log(`Email sent via Resend (id=${data.id || 'ok'}, from=${from}, to=${to.join(',')}, keySource=${resolved.source})`)
  process.exit(0)
}

async function runTgChats() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  if (!token) {
    console.error('Missing TELEGRAM_BOT_TOKEN in env or .env')
    process.exit(1)
  }
  const apiBase = (
    process.env.TELEGRAM_API_BASE?.trim() || 'https://api.telegram.org'
  ).replace(/\/+$/, '')

  const res = await fetch(`${apiBase}/bot${token}/getUpdates?limit=50`)
  const data = await res.json()
  if (!res.ok || !data.ok) {
    console.error('Telegram API error:', JSON.stringify(data, null, 2))
    process.exit(1)
  }

  const seen = new Map()
  for (const update of data.result || []) {
    const msg =
      update.message ||
      update.channel_post ||
      update.my_chat_member?.chat && { chat: update.my_chat_member.chat }
    if (!msg?.chat) continue
    const chat = msg.chat
    const key = `${chat.id}:${msg.message_thread_id || ''}`
    seen.set(key, {
      id: chat.id,
      type: chat.type,
      title: chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || '-',
      username: chat.username ? `@${chat.username}` : '-',
      threadId: msg.message_thread_id || null,
    })
  }

  if (seen.size === 0) {
    console.log('No recent chats found. Send a message to your bot or mention it in your group, then re-run --tg-chats.')
    process.exit(0)
  }

  console.log('Discovered Telegram chats:\n')
  for (const item of seen.values()) {
    console.log(
      `  chat_id=${item.id}  type=${item.type}  name="${item.title}"  username=${item.username}${item.threadId ? `  thread_id=${item.threadId}` : ''}`,
    )
  }
  console.log('\nNote: Positive chat_id = private DM (shows full contact); Negative chat_id = group (redacts private contact by default).')
  process.exit(0)
}

async function runTgTest() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const rawChatIds = process.env.TELEGRAM_CHAT_ID?.trim()
  if (!token || !rawChatIds) {
    console.error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID in env or .env')
    process.exit(1)
  }
  const apiBase = (
    process.env.TELEGRAM_API_BASE?.trim() || 'https://api.telegram.org'
  ).replace(/\/+$/, '')
  const rawThreadId = process.env.TELEGRAM_THREAD_ID?.trim()
  const threadId =
    rawThreadId && /^\d+$/.test(rawThreadId) ? Number(rawThreadId) : null

  const chatIds = rawChatIds
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  for (const chatId of chatIds) {
    const isGroup = chatId.startsWith('-')
    const override = process.env.TELEGRAM_INCLUDE_CONTACT?.trim().toLowerCase()
    const includeContact =
      override === 'true' || override === '1'
        ? true
        : override === 'false' || override === '0'
          ? false
          : !isGroup

    const text = [
      '💡 <b>PaneTool 共创提醒测试消息</b>',
      '',
      '<b>工具：</b><a href="https://panetool.com/tools/json-formatter">JSON Formatter (json-formatter)</a>',
      '<b>内容：</b>这是一条来自 <code>pnpm feedback:inbox -- --tg-test</code> 的连通性测试。',
      `<b>隐私模式：</b>${includeContact ? '私聊/完整模式（包含用户联系方式）' : '群组保护模式（自动隐藏用户私密联系方式）'}`,
    ].join('\n')

    const body = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(threadId !== null && isGroup ? { message_thread_id: threadId } : {}),
    }

    const res = await fetch(`${apiBase}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      console.error(`Failed for chat_id=${chatId}:`, JSON.stringify(data, null, 2))
      process.exit(1)
    }
    console.log(`Sent test message to chat_id=${chatId} (message_id=${data.result?.message_id})`)
  }
  process.exit(0)
}

function formatDateYm(ms) {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function formatTimestamp(ms) {
  const d = new Date(ms)
  return d.toISOString().replace('T', ' ').slice(0, 16)
}

const opts = parseArgs(process.argv.slice(2))
if (opts.emailTest) {
  await runEmailTest()
}
if (opts.tgChats) {
  await runTgChats()
}
if (opts.tgTest) {
  await runTgTest()
}

const dbPath = opts.db || resolveDbPath()

if (!existsSync(dbPath)) {
  console.log(`No feedback database found yet at: ${dbPath}`)
  console.log('Submit a test suggestion from any tool page to initialize it.')
  process.exit(0)
}

const db = new DatabaseSync(dbPath)
db.exec('PRAGMA busy_timeout = 5000;')

if (opts.markId !== null) {
  if (!['new', 'adopted', 'archived'].includes(opts.markStatus)) {
    console.error('Status must be one of: new, adopted, archived')
    process.exit(1)
  }
  const res = db
    .prepare('UPDATE tool_feedback SET status = ? WHERE id = ?')
    .run(opts.markStatus, opts.markId)
  if (Number(res.changes) === 0) {
    console.error(`No feedback item found with id #${opts.markId}`)
    process.exit(1)
  }
  console.log(`Updated #${opts.markId} -> ${opts.markStatus}`)
  process.exit(0)
}

if (opts.snippetId !== null) {
  const row = db
    .prepare('SELECT * FROM tool_feedback WHERE id = ?')
    .get(opts.snippetId)
  if (!row) {
    console.error(`No feedback item found with id #${opts.snippetId}`)
    process.exit(1)
  }
  const ym = formatDateYm(Number(row.created_at))
  const name = row.credit_name?.trim() || 'Anonymous Contributor'
  const slug = `${ym}-fb-${row.id}`
  const snippet = {
    id: slug,
    name,
    ...(row.credit_url ? { url: row.credit_url } : {}),
    kind: row.kind || 'idea',
    date: ym,
    ...(row.tool_name ? { toolLabel: row.tool_name } : {}),
    contribution: {
      'zh-CN': row.message,
      en: row.message,
      ja: row.message,
    },
  }
  console.log(`// Paste under TOOL_CONTRIBUTORS['${row.tool_id}'] in src/tools/contributors.ts`)
  console.log(`'${row.tool_id}': [`)
  console.log(
    JSON.stringify(snippet, null, 2)
      .split('\n')
      .map((line) => `  ${line}`)
      .join('\n'),
  )
  console.log('],')
  if (row.contact) {
    console.log(`\n// Contact to notify once shipped: ${row.contact}`)
  }
  process.exit(0)
}

function parseLimit(raw, fallback) {
  if (raw === undefined || String(raw).trim() === '') return fallback
  const n = Number(String(raw).trim())
  if (!Number.isFinite(n) || n < 0) return fallback
  return Math.floor(n)
}

const existingCols = new Set(
  db
    .prepare('PRAGMA table_info(tool_feedback)')
    .all()
    .map((c) => String(c.name || '')),
)
const hasEmailTracking = existingCols.has('email_status')
const hasEmailLogTable = Boolean(
  db
    .prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'email_send_log'",
    )
    .get(),
)

const clauses = []
const params = []
if (opts.status) {
  clauses.push('status = ?')
  params.push(opts.status)
}
if (opts.tool) {
  clauses.push('tool_id = ?')
  params.push(opts.tool)
}
if (opts.emailStatus) {
  if (!hasEmailTracking) {
    console.log('This database does not have email tracking columns yet.')
    process.exit(0)
  }
  clauses.push('email_status = ?')
  params.push(opts.emailStatus)
} else if (opts.unemailed) {
  if (!hasEmailTracking) {
    console.log('This database does not have email tracking columns yet.')
    process.exit(0)
  }
  clauses.push("email_status IN ('skipped_limit', 'failed')")
}
const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
params.push(opts.limit)

const rows = db
  .prepare(
    `SELECT * FROM tool_feedback ${where} ORDER BY created_at DESC LIMIT ?`,
  )
  .all(...params)

console.log(`DB: ${dbPath} (${rows.length} item${rows.length === 1 ? '' : 's'})`)

if (hasEmailLogTable || hasEmailTracking) {
  const nowIso = new Date().toISOString()
  const dayKey = nowIso.slice(0, 10)
  const monthKey = nowIso.slice(0, 7)
  const dailyLimit = parseLimit(process.env.RESEND_DAILY_LIMIT, 95)
  const monthlyLimit = parseLimit(process.env.RESEND_MONTHLY_LIMIT, 2900)

  let dailyUsed = 0
  let monthlyUsed = 0
  let blockedNote = ''
  if (hasEmailLogTable) {
    dailyUsed = Number(
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM email_send_log WHERE day_key = ? AND status IN ('reserved', 'sent')",
        )
        .get(dayKey)?.cnt ?? 0,
    )
    monthlyUsed = Number(
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM email_send_log WHERE month_key = ? AND status IN ('reserved', 'sent')",
        )
        .get(monthKey)?.cnt ?? 0,
    )
    const blockRow =
      db
        .prepare(
          "SELECT note FROM email_send_log WHERE month_key = ? AND status = 'quota_blocked_month' ORDER BY id DESC LIMIT 1",
        )
        .get(monthKey) ||
      db
        .prepare(
          "SELECT note FROM email_send_log WHERE day_key = ? AND status = 'quota_blocked_day' ORDER BY id DESC LIMIT 1",
        )
        .get(dayKey)
    if (blockRow?.note) blockedNote = String(blockRow.note)
  }

  let unemailedTotal = 0
  if (hasEmailTracking) {
    unemailedTotal = Number(
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM tool_feedback WHERE email_status IN ('skipped_limit', 'failed')",
        )
        .get()?.cnt ?? 0,
    )
  }

  console.log(
    `Email quota (UTC ${dayKey}): today ${dailyUsed}/${dailyLimit} | month ${monthlyUsed}/${monthlyLimit} | unemailed=${unemailedTotal}${blockedNote ? ` | PAUSED: ${blockedNote}` : ''}`,
  )
}
console.log('')

if (rows.length === 0) {
  console.log('(empty)')
  process.exit(0)
}

for (const row of rows) {
  const creditLabel = row.credit_opt_in
    ? `${row.credit_name || '(no name)'}${row.credit_url ? ` <${row.credit_url}>` : ''}`
    : '(opt-out)'
  const emailTag =
    hasEmailTracking && row.email_status ? ` | email=${row.email_status}` : ''
  console.log(
    `#${row.id} [${row.status}] ${formatTimestamp(Number(row.created_at))} | ${row.tool_id} (${row.tool_name || '-'}) | ${row.kind} | locale=${row.locale}${emailTag}`,
  )
  console.log(`  Message: ${String(row.message).replace(/\n/g, '\n           ')}`)
  console.log(`  Credit : ${creditLabel}`)
  if (row.contact) {
    console.log(`  Contact: ${row.contact}`)
  }
  if (
    hasEmailTracking &&
    row.email_status &&
    row.email_status !== 'sent' &&
    row.email_note
  ) {
    console.log(`  Email  : ${row.email_status} — ${row.email_note}`)
  }
  console.log('')
}
