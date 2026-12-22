import { createFileRoute } from '@tanstack/react-router'
import {
  HOOKBIN_MAX_EVENTS_PER_BIN,
  HOOKBIN_MAX_LIFETIME_MS,
  HOOKBIN_MAX_MOCK_BODY_BYTES,
  HOOKBIN_TTL_MS,
  checkBinCreateRateLimit,
  deleteBinById,
  generateBinId,
  generateManageToken,
  getActiveBin,
  getHookBinDb,
  hookJsonResponse,
  normalizeBinId,
  purgeExpiredBins,
  serializeEventRow,
  type HookEventRow,
} from '#/tools/hookbin/hookbinDb'

const MAX_MGMT_BODY_BYTES = 16 * 1024

function clampMockStatus(raw: unknown): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 200
  return Math.max(200, Math.min(599, n))
}

function sanitizeContentType(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return 'application/json; charset=utf-8'
  }
  return raw.replace(/[\r\n]/g, '').trim().slice(0, 120)
}

export const Route = createFileRoute('/api/hookbin')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const db = getHookBinDb()
        const now = Date.now()
        purgeExpiredBins(db, now)

        const url = new URL(request.url)
        const binId = normalizeBinId(url.searchParams.get('binId'))
        const token = url.searchParams.get('token')?.trim() ?? ''
        const since = Math.max(0, Number(url.searchParams.get('since') ?? '0') || 0)

        const bin = getActiveBin(db, binId, now)
        if (!bin) {
          return hookJsonResponse({ error: 'Webhook bin not found or expired' }, 404)
        }
        if (!token || token !== bin.manage_token) {
          return hookJsonResponse({ error: 'Unauthorized bin token' }, 403)
        }

        const rows = db
          .prepare(
            `SELECT * FROM hook_events
             WHERE bin_id = ? AND seq > ?
             ORDER BY seq ASC
             LIMIT ?`,
          )
          .all(bin.bin_id, since, HOOKBIN_MAX_EVENTS_PER_BIN) as unknown as HookEventRow[]

        const events = rows.map(serializeEventRow)
        const nextSeq = events.length > 0 ? events[events.length - 1].seq : since

        return hookJsonResponse({
          bin: {
            binId: bin.bin_id,
            responseStatus: Number(bin.response_status),
            responseContentType: bin.response_content_type,
            responseBody: bin.response_body,
            totalReceived: Number(bin.total_received),
            createdAt: Number(bin.created_at),
            expiresAt: Number(bin.expires_at),
          },
          events,
          nextSeq,
        })
      },

      POST: async ({ request }) => {
        const db = getHookBinDb()
        const now = Date.now()
        purgeExpiredBins(db, now)

        const contentLength = Number(request.headers.get('content-length') ?? '0')
        if (contentLength > MAX_MGMT_BODY_BYTES) {
          return hookJsonResponse({ error: 'Payload too large' }, 413)
        }

        let rawText: string
        try {
          rawText = await request.text()
        } catch {
          return hookJsonResponse({ error: 'Invalid request body' }, 400)
        }

        if (Buffer.byteLength(rawText, 'utf8') > MAX_MGMT_BODY_BYTES) {
          return hookJsonResponse({ error: 'Payload too large' }, 413)
        }

        let body: Record<string, unknown>
        try {
          const parsed = JSON.parse(rawText) as unknown
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return hookJsonResponse({ error: 'Expected JSON object' }, 400)
          }
          body = parsed as Record<string, unknown>
        } catch {
          return hookJsonResponse({ error: 'Malformed JSON' }, 400)
        }

        const action = typeof body.action === 'string' ? body.action : ''

        if (action === 'create') {
          if (!checkBinCreateRateLimit(db, request, now)) {
            return hookJsonResponse(
              { error: 'Rate limit exceeded. Please wait a minute before creating another bin.' },
              429,
            )
          }
          purgeExpiredBins(db, now, true)

          const manageToken = generateManageToken()
          const responseStatus = clampMockStatus(body.responseStatus)
          const responseContentType = sanitizeContentType(body.responseContentType)
          const responseBody =
            typeof body.responseBody === 'string'
              ? body.responseBody.slice(0, HOOKBIN_MAX_MOCK_BODY_BYTES)
              : '{"ok":true,"received":true}'
          const expiresAt = now + HOOKBIN_TTL_MS

          const insertStmt = db.prepare(
            `INSERT OR IGNORE INTO hook_bins
              (bin_id, manage_token, response_status, response_content_type, response_body, total_received, created_at, expires_at)
             VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
          )

          let createdId = ''
          for (let attempt = 0; attempt < 20; attempt++) {
            const candidate = generateBinId()
            const res = insertStmt.run(
              candidate,
              manageToken,
              responseStatus,
              responseContentType,
              responseBody,
              now,
              expiresAt,
            )
            if (Number(res.changes) === 1) {
              createdId = candidate
              break
            }
          }

          if (!createdId) {
            return hookJsonResponse({ error: 'Failed to allocate webhook bin' }, 503)
          }

          return hookJsonResponse({
            binId: createdId,
            token: manageToken,
            responseStatus,
            responseContentType,
            responseBody,
            createdAt: now,
            expiresAt,
          })
        }

        const binId = normalizeBinId(body.binId)
        const token = typeof body.token === 'string' ? body.token.trim() : ''
        const bin = getActiveBin(db, binId, now)
        if (!bin) {
          return hookJsonResponse({ error: 'Webhook bin not found or expired' }, 404)
        }
        if (!token || token !== bin.manage_token) {
          return hookJsonResponse({ error: 'Unauthorized bin token' }, 403)
        }

        if (action === 'update-response') {
          const responseStatus = clampMockStatus(body.responseStatus)
          const responseContentType = sanitizeContentType(body.responseContentType)
          const responseBody =
            typeof body.responseBody === 'string'
              ? body.responseBody.slice(0, HOOKBIN_MAX_MOCK_BODY_BYTES)
              : ''
          if (Buffer.byteLength(responseBody, 'utf8') > HOOKBIN_MAX_MOCK_BODY_BYTES) {
            return hookJsonResponse({ error: 'Mock response body exceeds 8 KB limit' }, 413)
          }
          const cappedExpiresAt = Math.min(
            Number(bin.created_at) + HOOKBIN_MAX_LIFETIME_MS,
            now + HOOKBIN_TTL_MS,
          )
          db.prepare(
            `UPDATE hook_bins
             SET response_status = ?, response_content_type = ?, response_body = ?, expires_at = ?
             WHERE bin_id = ?`,
          ).run(responseStatus, responseContentType, responseBody, cappedExpiresAt, bin.bin_id)

          return hookJsonResponse({
            ok: true,
            responseStatus,
            responseContentType,
            responseBody,
            expiresAt: cappedExpiresAt,
          })
        }

        if (action === 'clear') {
          db.prepare('DELETE FROM hook_events WHERE bin_id = ?').run(bin.bin_id)
          return hookJsonResponse({ ok: true })
        }

        if (action === 'delete') {
          deleteBinById(db, bin.bin_id)
          return hookJsonResponse({ ok: true })
        }

        return hookJsonResponse({ error: 'Unsupported action' }, 400)
      },
    },
  },
})
