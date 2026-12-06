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
}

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

  const isHashedAsset = pathname.startsWith('/assets/')
  const cacheControl = isHashedAsset
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600'

  res.writeHead(200, {
    'Content-Type': getMimeType(filePath),
    'Content-Length': String(fileStat.size),
    'Cache-Control': cacheControl,
    'Last-Modified': fileStat.mtime.toUTCString(),
  })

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

function toWebRequest(req, signal) {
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

  const url = new URL(req.url || '/', `${proto}://${host}`)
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

async function sendWebResponse(req, res, response) {
  const headers = new Headers(response.headers)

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
    }
  }

  const setCookies =
    typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : []
  const nodeHeaders = {}

  for (const [key, value] of headers.entries()) {
    if (key.toLowerCase() === 'set-cookie') continue
    nodeHeaders[key] = value
  }
  if (setCookies.length > 0) {
    nodeHeaders['set-cookie'] = setCookies
  }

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

  try {
    if (await tryServeStatic(req, res, pathname)) {
      return
    }

    const abortController = new AbortController()
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort()
    })

    const request = toWebRequest(req, abortController.signal)
    const response = await serverEntry.fetch(request)
    await sendWebResponse(req, res, response)
  } catch (error) {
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
