import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

import serverEntry from './dist/server/server.js'

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url))
const CLIENT_DIR = path.resolve(ROOT_DIR, 'dist/client')
const HOST = process.env.HOST || '127.0.0.1'
const PORT = Number(process.env.PORT || 5541)

const MAX_CACHE_ENTRIES = 2000
const MAX_CACHE_BYTES = 128 * 1024 * 1024
const MAX_SINGLE_ENTRY_BYTES = 2 * 1024 * 1024
const MAX_CACHEABLE_URL_LENGTH = 512

const PAGINATED_PATH_NON_CATEGORIES = new Set([
  '/privacy',
  '/saved',
  '/settings',
  '/workflows',
  '/airlock',
  '/airpane',
  '/drop',
  '/hookbin',
  '/sitemap.xml',
  '/llms.txt',
  '/llms-full.txt',
  '/robots.txt',
  '/share-target',
  '/tools',
])

const LEGACY_TOOL_REDIRECTS = new Map([
  ['/tools/base64', '/tools/base64-encoder'],
])

const POSITIVE_INT_RE = /^[1-9]\d*$/

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.zip': 'application/zip',
}

/**
 * Bounded process-local LRU cache for public SSR HTML, sitemaps, llms.txt,
 * and public catalog API responses. Automatically cleared on PM2 reload/deploy.
 */
class ResponseLruCache {
  constructor(maxEntries, maxBytes) {
    this.maxEntries = maxEntries
    this.maxBytes = maxBytes
    this.totalBytes = 0
    this.map = new Map()
  }

  get(key) {
    const entry = this.map.get(key)
    if (!entry) return undefined
    this.map.delete(key)
    this.map.set(key, entry)
    return entry
  }

  set(key, entry) {
    if (entry.body.length > MAX_SINGLE_ENTRY_BYTES) return

    const existing = this.map.get(key)
    if (existing) {
      this.totalBytes -= existing.body.length
      this.map.delete(key)
    }

    this.map.set(key, entry)
    this.totalBytes += entry.body.length

    while (this.map.size > this.maxEntries || this.totalBytes > this.maxBytes) {
      const oldestKey = this.map.keys().next().value
      if (oldestKey === undefined) break
      const oldest = this.map.get(oldestKey)
      this.map.delete(oldestKey)
      if (oldest) this.totalBytes -= oldest.body.length
    }
  }
}

const responseCache = new ResponseLruCache(MAX_CACHE_ENTRIES, MAX_CACHE_BYTES)

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_TYPES[ext] || 'application/octet-stream'
}

function resolveStaticPath(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }

  if (decoded.includes('\0')) return null

  const relative = decoded.replace(/^\/+/, '')
  if (!relative) return null

  const segments = relative.split('/')
  if (segments.some((seg) => !seg || seg.startsWith('.') || seg === '_headers')) {
    return null
  }

  const resolved = path.resolve(CLIENT_DIR, relative)
  if (!resolved.startsWith(CLIENT_DIR + path.sep)) return null
  return resolved
}

async function tryServeStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false

  const filePath = resolveStaticPath(pathname)
  if (!filePath) return false

  let fileStat
  try {
    fileStat = await stat(filePath)
  } catch {
    return false
  }

  if (!fileStat.isFile()) return false

  const isHashedAsset =
    pathname.startsWith('/assets/') || pathname.startsWith('/offline-packs/catalog-')
  const isGalleryAsset = pathname.startsWith('/qr-gallery/')
  const isServiceWorker = pathname === '/sw.js'
  const isNoCacheManifest = pathname === '/offline-packs/manifest.json'
  const cacheControl = isHashedAsset
    ? 'public, max-age=31536000, immutable'
    : isGalleryAsset
      ? 'public, max-age=604800, stale-while-revalidate=604800'
      : isServiceWorker || isNoCacheManifest
        ? 'no-cache'
        : 'public, max-age=3600'

  const contentType =
    pathname === '/opensearch.xml'
      ? 'application/opensearchdescription+xml; charset=utf-8'
      : getMimeType(filePath)

  const headers = {
    'Content-Type': contentType,
    'Content-Length': String(fileStat.size),
    'Cache-Control': cacheControl,
    'Last-Modified': fileStat.mtime.toUTCString(),
  }
  if (isServiceWorker) {
    headers['Service-Worker-Allowed'] = '/'
  }

  res.writeHead(200, headers)

  if (req.method === 'HEAD') {
    res.end()
    return true
  }

  const stream = createReadStream(filePath)
  stream.on('error', (error) => {
    console.error('[panetool] static stream error:', error)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    }
    res.end()
  })
  stream.pipe(res)
  return true
}

function supportsPageQuery(pathname) {
  if (pathname === '/') return true
  if (PAGINATED_PATH_NON_CATEGORIES.has(pathname)) return false
  return /^\/[a-z0-9-]+$/.test(pathname)
}

function buildCacheKey(rawUrl, pathname) {
  if (rawUrl.length > MAX_CACHEABLE_URL_LENGTH) return null
  if (
    pathname.startsWith('/api/airpane/') ||
    pathname === '/api/drop' ||
    pathname.startsWith('/api/drop/') ||
    pathname === '/api/hookbin' ||
    pathname.startsWith('/api/hook/')
  ) {
    return null
  }
  const qIndex = rawUrl.indexOf('?')
  if (qIndex === -1) return pathname

  const search = new URLSearchParams(rawUrl.slice(qIndex + 1))
  if (pathname.startsWith('/api/')) {
    const entries = Array.from(search.entries())
    if (entries.length === 0) return pathname
    entries.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])))
    const canonical = new URLSearchParams(entries).toString()
    return `${pathname}?${canonical}`
  }

  // Whitelist query params for public HTML/XML/TXT SSR responses so arbitrary
  // tracking or junk query strings (?foo=bar, ?lang=, ?theme=, ?utm_=) can
  // never pollute or evict the bounded LRU cache.
  if (supportsPageQuery(pathname)) {
    const rawPage = search.get('page')?.trim() || ''
    if (POSITIVE_INT_RE.test(rawPage)) {
      const pageNum = Number(rawPage)
      if (Number.isSafeInteger(pageNum) && pageNum >= 2 && pageNum <= 10_000) {
        return `${pathname}?page=${pageNum}`
      }
    }
  }

  return pathname
}

function computeEtag(buffer) {
  const digest = createHash('sha1').update(buffer).digest('base64url').slice(0, 16)
  return `"pt-${digest}"`
}

function etagMatches(ifNoneMatchHeader, etag) {
  if (!ifNoneMatchHeader) return false
  const raw = Array.isArray(ifNoneMatchHeader) ? ifNoneMatchHeader.join(',') : ifNoneMatchHeader
  if (raw.trim() === '*') return true
  return raw
    .split(',')
    .map((part) => part.trim().replace(/^W\//, ''))
    .includes(etag)
}

function sendCachedEntry(req, res, entry, cacheStatus, durationMs) {
  const timingMetric = cacheStatus === 'HIT' ? 'cache' : 'ssr'
  const timingHeader = `${timingMetric};dur=${durationMs.toFixed(1)}`

  if (etagMatches(req.headers['if-none-match'], entry.etag)) {
    res.writeHead(304, {
      etag: entry.etag,
      'cache-control': entry.cacheControl,
      'x-ssr-cache': cacheStatus,
      'server-timing': timingHeader,
    })
    res.end()
    return
  }

  res.writeHead(200, {
    ...entry.headers,
    etag: entry.etag,
    'content-length': String(entry.body.length),
    'x-ssr-cache': cacheStatus,
    'server-timing': timingHeader,
  })

  if (req.method === 'HEAD') {
    res.end()
    return
  }
  res.end(entry.body)
}

class BadRequestError extends Error {
  constructor(message = 'Bad Request') {
    super(message)
    this.name = 'BadRequestError'
  }
}

function toWebRequest(req, signal) {
  const rawUrl = req.url || '/'
  // Reject non-origin-form or protocol-relative paths like "//" or "//evil.com"
  // which otherwise throw ERR_INVALID_URL or override the request origin.
  if (!rawUrl.startsWith('/') || rawUrl.startsWith('//')) {
    throw new BadRequestError('Invalid request URL')
  }

  const forwardedProto = req.headers['x-forwarded-proto']
  const proto =
    (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto)
      ?.split(',')[0]
      ?.trim() || 'http'

  const forwardedHost = req.headers['x-forwarded-host']
  const host =
    (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost)
      ?.split(',')[0]
      ?.trim() ||
    req.headers.host ||
    `${HOST}:${PORT}`

  let url
  try {
    url = new URL(rawUrl, `${proto}://${host}`)
  } catch {
    throw new BadRequestError('Invalid request URL')
  }
  const headers = new Headers()

  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item)
    } else {
      headers.set(key, value)
    }
  }

  const method = req.method || 'GET'
  const init = { method, headers, signal }

  if (method !== 'GET' && method !== 'HEAD') {
    init.body = Readable.toWeb(req)
    init.duplex = 'half'
  }

  return new Request(url, init)
}

async function sendWebResponse(req, res, response, cacheKey, startedAt) {
  const headers = new Headers(response.headers)

  const pathname = (req.url || '/').split('?')[0] || '/'
  if ((pathname.startsWith('/api/') || response.status >= 400) && !headers.has('x-robots-tag')) {
    headers.set('x-robots-tag', 'noindex, nofollow')
  }

  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    response.status === 200 &&
    !headers.has('cache-control') &&
    !headers.has('set-cookie')
  ) {
    const contentType = headers.get('content-type') || ''
    if (contentType.includes('text/html')) {
      headers.set(
        'cache-control',
        'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
      )
      headers.set(
        'cdn-cache-control',
        'public, max-age=3600, stale-while-revalidate=86400',
      )
    }
  } else if (response.status >= 400 && !headers.has('cache-control')) {
    headers.set('cache-control', 'no-store')
  }

  const cacheControl = headers.get('cache-control') || ''
  const isCacheable =
    Boolean(cacheKey) &&
    req.method === 'GET' &&
    response.status === 200 &&
    !headers.has('set-cookie') &&
    cacheControl.includes('public') &&
    !cacheControl.includes('no-store') &&
    !cacheControl.includes('private')

  const setCookies = headers.getSetCookie()
  const nodeHeaders = {}

  for (const [key, value] of headers.entries()) {
    const lower = key.toLowerCase()
    if (lower === 'set-cookie' || lower === 'content-length') continue
    nodeHeaders[key] = value
  }
  if (setCookies.length > 0) {
    nodeHeaders['set-cookie'] = setCookies
  }

  if (isCacheable && response.body) {
    const body = Buffer.from(await response.arrayBuffer())
    const etag = computeEtag(body)
    const entry = {
      body,
      etag,
      cacheControl,
      headers: nodeHeaders,
    }
    responseCache.set(cacheKey, entry)
    sendCachedEntry(req, res, entry, 'MISS', performance.now() - startedAt)
    return
  }

  nodeHeaders['server-timing'] = `ssr;dur=${(performance.now() - startedAt).toFixed(1)}`
  res.writeHead(response.status, response.statusText, nodeHeaders)

  if (req.method === 'HEAD' || !response.body) {
    res.end()
    return
  }

  const nodeStream = Readable.fromWeb(response.body)
  nodeStream.on('error', (error) => {
    console.error('[panetool] ssr stream error:', error)
    res.destroy(error)
  })
  nodeStream.pipe(res)
}

const server = http.createServer(async (req, res) => {
  const startedAt = performance.now()
  const rawUrl = req.url || '/'
  const pathname = rawUrl.split('?')[0] || '/'

  if (pathname === '/healthz') {
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(req.method === 'HEAD' ? undefined : 'ok\n')
    return
  }

  if (!rawUrl.startsWith('/') || rawUrl.startsWith('//')) {
    res.writeHead(400, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(req.method === 'HEAD' ? undefined : 'Bad Request\n')
    return
  }

  if (pathname === '/share-target') {
    // Web Share Target is intercepted 100% locally in /sw.js; fallback safely to home.
    req.resume()
    res.writeHead(303, {
      Location: '/',
      'Cache-Control': 'no-store',
    })
    res.end()
    return
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && (pathname === '/tools' || pathname === '/tools/')) {
    res.writeHead(301, {
      Location: '/',
      'Cache-Control': 'public, max-age=86400',
    })
    res.end()
    return
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    const normalizedForRedirect =
      pathname.length > 1 && pathname.endsWith('/') ? pathname.replace(/\/+$/, '') : pathname
    const legacyTarget = LEGACY_TOOL_REDIRECTS.get(normalizedForRedirect)
    if (legacyTarget) {
      const qIndex = rawUrl.indexOf('?')
      const query = qIndex === -1 ? '' : rawUrl.slice(qIndex)
      res.writeHead(301, {
        Location: `${legacyTarget}${query}`,
        'Cache-Control': 'public, max-age=86400',
      })
      res.end()
      return
    }
  }

  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    pathname.length > 1 &&
    pathname.endsWith('/')
  ) {
    const normalizedPath = pathname.replace(/\/+$/, '') || '/'
    const qIndex = rawUrl.indexOf('?')
    const query = qIndex === -1 ? '' : rawUrl.slice(qIndex)
    res.writeHead(301, {
      Location: `${normalizedPath}${query}`,
      'Cache-Control': 'public, max-age=86400',
    })
    res.end()
    return
  }

  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    (pathname === '/saved' || supportsPageQuery(pathname))
  ) {
    const qIndex = rawUrl.indexOf('?')
    if (qIndex !== -1) {
      const search = new URLSearchParams(rawUrl.slice(qIndex + 1))
      if (search.has('page')) {
        const rawPage = search.get('page')?.trim() || ''
        const pageNum = POSITIVE_INT_RE.test(rawPage) ? Number(rawPage) : NaN
        const isValidPage =
          Number.isSafeInteger(pageNum) && pageNum >= 2 && pageNum <= 10_000
        if (!isValidPage) {
          search.delete('page')
          const remaining = search.toString()
          const location = remaining ? `${pathname}?${remaining}` : pathname
          res.writeHead(301, {
            Location: location,
            'Cache-Control': 'public, max-age=86400',
          })
          res.end()
          return
        }
      }
    }
  }

  try {
    if (await tryServeStatic(req, res, pathname)) {
      return
    }

    const canLookupCache = req.method === 'GET' || req.method === 'HEAD'
    const cacheKey = canLookupCache ? buildCacheKey(rawUrl, pathname) : null
    if (cacheKey) {
      const cached = responseCache.get(cacheKey)
      if (cached) {
        sendCachedEntry(req, res, cached, 'HIT', performance.now() - startedAt)
        return
      }
    }

    const abortController = new AbortController()
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort()
    })

    const request = toWebRequest(req, abortController.signal)
    const response = await serverEntry.fetch(request)
    await sendWebResponse(req, res, response, cacheKey, startedAt)
  } catch (error) {
    if (error instanceof BadRequestError || error?.code === 'ERR_INVALID_URL') {
      if (!res.headersSent) {
        res.writeHead(400, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        res.end('Bad Request\n')
      } else if (!res.writableEnded) {
        res.end()
      }
      return
    }
    console.error('[panetool] request error:', error)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Internal Server Error\n')
    } else if (!res.writableEnded) {
      res.end()
    }
  }
})

server.listen(PORT, HOST, () => {
  console.log(`[panetool] listening on http://${HOST}:${PORT}`)
  if (typeof process.send === 'function') {
    process.send('ready')
  }
})

function shutdown(signal) {
  console.log(`[panetool] received ${signal}, shutting down...`)
  server.close(() => {
    process.exit(0)
  })
  setTimeout(() => {
    process.exit(1)
  }, 10000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
