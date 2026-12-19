/* eslint-disable no-restricted-globals */
/**
 * PaneTool Service Worker
 * - Intercepts Web Share Target POSTs 100% locally in the browser (zero server upload)
 * - Caches content-hashed static assets for instant reloads & offline use
 * - Uses Network-First for HTML navigations & catalog API so deploys stay fresh
 */

const CACHE_VERSION = 'v1'
const STATIC_CACHE = `panetool-static-${CACHE_VERSION}`
const RUNTIME_CACHE = `panetool-runtime-${CACHE_VERSION}`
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
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('panetool-') && k !== STATIC_CACHE && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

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

  // 2. Content-hashed immutable assets -> Cache-First
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        if (cached) return cached
        const res = await fetch(request)
        if (res.ok) {
          cache.put(request, res.clone()).catch(() => undefined)
        }
        return res
      }),
    )
    return
  }

  // 3. HTML navigations -> Network-First with offline shell fallback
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
          const staticCache = await caches.open(STATIC_CACHE)
          return (await staticCache.match('/')) || Response.error()
        }),
    )
    return
  }

  // 4. Catalog API -> Network-First with offline cache fallback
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
