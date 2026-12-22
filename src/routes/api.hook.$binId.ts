import { createFileRoute } from '@tanstack/react-router'
import {
  HOOKBIN_MAX_BODY_BYTES,
  HOOKBIN_MAX_EVENTS_PER_BIN,
  HOOKBIN_MAX_INBOUND_PER_MIN,
  HOOKBIN_MAX_LIFETIME_MS,
  HOOKBIN_TTL_MS,
  extractClientIp,
  getActiveBin,
  getHookBinDb,
  normalizeBinId,
  purgeExpiredBins,
} from '#/tools/hookbin/hookbinDb'

const MAX_READ_BYTES_HARD_STOP = 256 * 1024

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Robots-Tag': 'noindex, nofollow',
}

async function readBoundedBody(request: Request): Promise<{
  text: string
  totalBytes: number
  truncated: boolean
}> {
  if (request.method === 'GET' || request.method === 'HEAD' || !request.body) {
    return { text: '', totalBytes: 0, truncated: false }
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let keptBytes = 0
  let totalBytes = 0
  let truncated = false

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue
      totalBytes += value.byteLength

      if (keptBytes < HOOKBIN_MAX_BODY_BYTES) {
        const remaining = HOOKBIN_MAX_BODY_BYTES - keptBytes
        if (value.byteLength <= remaining) {
          chunks.push(value)
          keptBytes += value.byteLength
        } else {
          chunks.push(value.subarray(0, remaining))
          keptBytes += remaining
          truncated = true
        }
      } else {
        truncated = true
      }

      if (totalBytes >= MAX_READ_BYTES_HARD_STOP) {
        truncated = true
        await reader.cancel().catch(() => {})
        break
      }
    }
  } finally {
    reader.releaseLock()
  }

  if (keptBytes === 0) {
    return { text: '', totalBytes, truncated }
  }

  const combined = new Uint8Array(keptBytes)
  let offset = 0
  for (const chunk of chunks) {
    combined.set(chunk, offset)
    offset += chunk.byteLength
  }

  const text = new TextDecoder('utf-8', { fatal: false }).decode(combined)
  return { text, totalBytes, truncated }
}

async function handleInboundWebhook({
  request,
  params,
}: {
  request: Request
  params: { binId: string }
}): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS,
    })
  }

  const db = getHookBinDb()
  const now = Date.now()
  purgeExpiredBins(db, now)

  const binId = normalizeBinId(params.binId)
  const bin = getActiveBin(db, binId, now)
  if (!bin) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Webhook bin not found or expired' }),
      {
        status: 404,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json; charset=utf-8',
        },
      },
    )
  }

  // Per-bin inbound rate limit (shared across PM2 cluster workers via SQLite)
  const recentRow = db
    .prepare(
      'SELECT COUNT(*) AS cnt FROM hook_events WHERE bin_id = ? AND received_at > ?',
    )
    .get(bin.bin_id, now - 60_000) as { cnt: number | bigint } | undefined
  if (Number(recentRow?.cnt ?? 0) >= HOOKBIN_MAX_INBOUND_PER_MIN) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Bin rate limit exceeded (60 req/min)' }),
      {
        status: 429,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json; charset=utf-8',
        },
      },
    )
  }

  const url = new URL(request.url)
  const queryObj: Record<string, string> = {}
  for (const [k, v] of url.searchParams.entries()) {
    queryObj[k.slice(0, 128)] = v.slice(0, 1024)
  }

  const headersObj: Record<string, string> = {}
  let headerCount = 0
  for (const [k, v] of request.headers.entries()) {
    if (headerCount >= 64) break
    headersObj[k.slice(0, 128)] = v.slice(0, 2048)
    headerCount++
  }

  const { text: bodyText, totalBytes, truncated } = await readBoundedBody(request)
  const contentType = (request.headers.get('content-type') ?? '').slice(0, 180)
  const sourceIp = extractClientIp(request)

  db.prepare(
    `INSERT INTO hook_events
      (bin_id, method, path, query_json, headers_json, content_type, body, body_bytes, truncated, source_ip, received_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    bin.bin_id,
    request.method.toUpperCase(),
    url.pathname,
    JSON.stringify(queryObj),
    JSON.stringify(headersObj),
    contentType,
    bodyText,
    totalBytes,
    truncated ? 1 : 0,
    sourceIp,
    now,
  )

  // Keep only the latest HOOKBIN_MAX_EVENTS_PER_BIN requests per bin (ring buffer)
  db.prepare(
    `DELETE FROM hook_events
     WHERE bin_id = ?
       AND seq NOT IN (
         SELECT seq FROM hook_events
         WHERE bin_id = ?
         ORDER BY seq DESC
         LIMIT ?
       )`,
  ).run(bin.bin_id, bin.bin_id, HOOKBIN_MAX_EVENTS_PER_BIN)

  const cappedExpiresAt = Math.min(
    Number(bin.created_at) + HOOKBIN_MAX_LIFETIME_MS,
    now + HOOKBIN_TTL_MS,
  )
  db.prepare(
    `UPDATE hook_bins
     SET total_received = total_received + 1, expires_at = ?
     WHERE bin_id = ?`,
  ).run(cappedExpiresAt, bin.bin_id)

  const status = Math.max(200, Math.min(599, Number(bin.response_status || 200)))
  const noBodyStatus = status === 204 || status === 304 || request.method === 'HEAD'

  return new Response(noBodyStatus ? null : bin.response_body, {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': bin.response_content_type || 'application/json; charset=utf-8',
      'X-PaneTool-HookBin': bin.bin_id,
    },
  })
}

export const Route = createFileRoute('/api/hook/$binId')({
  server: {
    handlers: {
      GET: handleInboundWebhook,
      POST: handleInboundWebhook,
      PUT: handleInboundWebhook,
      PATCH: handleInboundWebhook,
      DELETE: handleInboundWebhook,
      HEAD: handleInboundWebhook,
      OPTIONS: handleInboundWebhook,
    },
  },
})
