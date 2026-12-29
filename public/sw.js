/* eslint-disable no-restricted-globals */
/**
 * PaneTool Service Worker
 * - Intercepts Web Share Target POSTs 100% locally in the browser (zero server upload)
 * - Caches content-hashed static assets & user-installed offline category packs
 * - Uses Network-First for HTML navigations, pack manifest, and catalog API so deploys stay fresh
 */

const CACHE_VERSION = 'v1'
const STATIC_CACHE = `panetool-static-${CACHE_VERSION}`
const RUNTIME_CACHE = `panetool-runtime-${CACHE_VERSION}`
const PACK_CACHE = 'panetool-packs-v1'
const SHARE_DB_NAME = 'panetool-share-inbox'
const SHARE_STORE_NAME = 'pending'

const PRECACHE_URLS = ['/', '/manifest.webmanifest', '/favicon.svg', '/pwa-192.png']

function openShareDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function saveSharedPayload(payload) {
  const db = await openShareDb()
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readwrite')
      tx.objectStore(SHARE_STORE_NAME).put(payload, 'latest')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

async function handleShareTarget(request) {
  try {
    const formData = await request.formData()
    const files = []
    for (const entry of formData.getAll('files')) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry)
      }
    }
    const title = String(formData.get('title') || '').trim()
    const text = String(formData.get('text') || '').trim()
    const url = String(formData.get('url') || '').trim()

    const combinedText = [text, url && !text.includes(url) ? url : '', !text && !url ? title : '']
      .filter(Boolean)
      .join('\n')
      .trim()

    await saveSharedPayload({
      files,
      text: combinedText,
      createdAt: Date.now(),
    })
  } catch {
    // Redirect gracefully even if payload parsing fails
  }
  return Response.redirect('/?launch=share', 303)
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  const keep = new Set([STATIC_CACHE, RUNTIME_CACHE, PACK_CACHE])
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('panetool-') && !keep.has(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

async function matchStaticOrPack(request) {
  const packCache = await caches.open(PACK_CACHE)
  const fromPack = await packCache.match(request)
  if (fromPack) return fromPack
  const staticCache = await caches.open(STATIC_CACHE)
  return staticCache.match(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return

  // 1. Local Web Share Target interception (zero bytes uploaded to server)
  if (request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(handleShareTarget(request))
    return
  }

  if (request.method !== 'GET') return

  // Never intercept sw.js itself
  if (url.pathname === '/sw.js') return

  // 2. Offline pack manifest -> Network-First with PACK_CACHE fallback so delta updates stay fresh
  if (url.pathname === '/offline-packs/manifest.json') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches
              .open(PACK_CACHE)
              .then((c) => c.put(request, copy))
              .catch(() => undefined)
          }
          return res
        })
        .catch(async () => {
          const packCache = await caches.open(PACK_CACHE)
          return (await packCache.match(request)) || Response.error()
        }),
    )
    return
  }

  // 3. Content-hashed immutable assets & pack catalog snapshots -> Cache-First (checks PACK_CACHE + STATIC_CACHE)
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/offline-packs/catalog-')
  ) {
    event.respondWith(
      matchStaticOrPack(request).then(async (cached) => {
        if (cached) return cached
        const res = await fetch(request)
        if (res.ok) {
          const targetCache = url.pathname.startsWith('/offline-packs/')
            ? PACK_CACHE
            : STATIC_CACHE
          caches
            .open(targetCache)
            .then((cache) => cache.put(request, res.clone()))
            .catch(() => undefined)
        }
        return res
      }),
    )
    return
  }

  // 4. HTML navigations -> Network-First with offline shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches
              .open(RUNTIME_CACHE)
              .then((c) => c.put(request, copy))
              .catch(() => undefined)
          }
          return res
        })
        .catch(async () => {
          const runtime = await caches.open(RUNTIME_CACHE)
          const cachedPage = await runtime.match(request)
          if (cachedPage) return cachedPage
          const packCache = await caches.open(PACK_CACHE)
          const packShell = await packCache.match('/')
          if (packShell) return packShell
          const staticCache = await caches.open(STATIC_CACHE)
          return (await staticCache.match('/')) || Response.error()
        }),
    )
    return
  }

  // 5. Catalog API -> Network-First with offline cache fallback
  if (url.pathname.startsWith('/api/catalog/')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches
              .open(RUNTIME_CACHE)
              .then((c) => c.put(request, copy))
              .catch(() => undefined)
          }
          return res
        })
        .catch(async () => {
          const runtime = await caches.open(RUNTIME_CACHE)
          const cached = await runtime.match(request)
          return cached || Response.error()
        }),
    )
  }
})
