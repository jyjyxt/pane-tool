import { useEffect, useState } from 'react'
import {
  buildToolCodeAliases,
  parseToolCodeQuery,
} from '#/tools/catalog/codeQuery'
import type {
  ListToolsParams,
  SearchToolsParams,
} from '#/tools/catalog/repository'
import type { BuiltinWorkspacePackId } from '#/tools/packs'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolPageData,
  ToolSummary,
} from '#/tools/types'

export const PACK_CACHE_NAME = 'panetool-packs-v1'
const STATIC_CACHE_NAME = 'panetool-static-v1'
const MANIFEST_URL = '/offline-packs/manifest.json'
const STORAGE_KEY = 'panetool:offline-packs:v1'
const FETCH_CONCURRENCY = 4

export interface OfflineAssetSize {
  raw: number
  gzip: number
}

export interface OfflinePackEntry {
  id: BuiltinWorkspacePackId
  version: string
  toolIds: string[]
  toolCount: number
  catalogUrl: string
  assets: string[]
  transferBytes: number
  rawBytes: number
  partialOfflineTools: string[]
}

export interface OfflinePackManifest {
  schemaVersion: number
  buildId: string
  generatedAt: string
  shellAssets: string[]
  shellTransferBytes: number
  shellRawBytes: number
  packs: Record<string, OfflinePackEntry>
  assetSizes: Record<string, OfflineAssetSize>
}

export interface InstalledPackRecord {
  packId: BuiltinWorkspacePackId
  version: string
  catalogUrl: string
  installedAt: number
  cachedUrls: string[]
}

export interface PackDownloadProgress {
  completed: number
  total: number
  downloadedBytes: number
  totalBytes: number
}

export interface PackRuntimeStatus {
  id: BuiltinWorkspacePackId
  pack: OfflinePackEntry
  isInstalled: boolean
  hasUpdate: boolean
  /** Exact pack-specific gzipped size (shown on chips/cards before install) */
  packBytes: number
  /** Exact remaining gzipped bytes to download right now (delta over Cache Storage) */
  deltaBytes: number
  /** Number of files still needing download right now */
  missingCount: number
  installedAt?: number
  partialOfflineTools: string[]
}

interface PackCatalogSnapshot {
  packId: string
  overview?: CatalogOverview
  tools: Record<string, ToolPageData>
}

const listeners = new Set<() => void>()
let initialized = false
let manifestState: OfflinePackManifest | null = null
let manifestLoading = false
let installedRecords: Record<string, InstalledPackRecord> = {}
let cachedUrlSet = new Set<string>()
let isOnlineState = true
const activeDownloads = new Map<string, AbortController>()
const progressByPack = new Map<string, PackDownloadProgress>()
const errorByPack = new Map<string, string>()

// In-memory offline catalog index built lazily from installed packs in Cache Storage
let offlineCatalogCache: {
  overview: CatalogOverview | null
  toolsById: Map<string, ToolPageData>
} | null = null

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function isOfflineCacheSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'caches' in window &&
    'serviceWorker' in navigator
  )
}

export function formatPackBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  const mb = kb / 1024
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`
}

function readInstalledStorage(): Record<string, InstalledPackRecord> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, InstalledPackRecord> = Object.create(null)
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue
      const rec = v as Record<string, unknown>
      if (
        typeof rec.packId === 'string' &&
        typeof rec.version === 'string' &&
        typeof rec.catalogUrl === 'string' &&
        Array.isArray(rec.cachedUrls)
      ) {
        out[k] = {
          packId: rec.packId as BuiltinWorkspacePackId,
          version: rec.version,
          catalogUrl: rec.catalogUrl,
          installedAt:
            typeof rec.installedAt === 'number' && Number.isFinite(rec.installedAt)
              ? rec.installedAt
              : Date.now(),
          cachedUrls: rec.cachedUrls.filter((u): u is string => typeof u === 'string'),
        }
      }
    }
    return out
  } catch {
    return {}
  }
}

function writeInstalledStorage(records: Record<string, InstalledPackRecord>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  } catch {
    // ignore quota errors
  }
}

function toPathname(url: string): string {
  try {
    return new URL(url, window.location.origin).pathname
  } catch {
    return url
  }
}

async function refreshCachedUrlSet(): Promise<void> {
  if (!isOfflineCacheSupported()) {
    cachedUrlSet = new Set()
    return
  }
  const next = new Set<string>()
  try {
    for (const cacheName of [PACK_CACHE_NAME, STATIC_CACHE_NAME]) {
      const hasCache = await window.caches.has(cacheName)
      if (!hasCache) continue
      const cache = await window.caches.open(cacheName)
      const keys = await cache.keys()
      for (const req of keys) {
        next.add(toPathname(req.url))
      }
    }
  } catch {
    // ignore Cache Storage errors (e.g. restricted private browsing)
  }
  cachedUrlSet = next
}

async function fetchManifestInternal(): Promise<OfflinePackManifest | null> {
  if (typeof window === 'undefined') return null
  manifestLoading = true
  emit()
  try {
    let data: OfflinePackManifest | null = null
    try {
      const res = await fetch(MANIFEST_URL, { cache: 'no-cache' })
      if (res.ok) {
        const parsed = (await res.json()) as OfflinePackManifest
        if (parsed && parsed.schemaVersion === 1 && parsed.packs) {
          data = parsed
          if ('caches' in window) {
            window.caches
              .open(PACK_CACHE_NAME)
              .then((c) =>
                c.put(
                  MANIFEST_URL,
                  new Response(JSON.stringify(parsed), {
                    headers: { 'Content-Type': 'application/json; charset=utf-8' },
                  }),
                ),
              )
              .catch(() => undefined)
          }
        }
      }
    } catch {
      // Offline fallback: read previously cached manifest
      if ('caches' in window) {
        try {
          const cache = await window.caches.open(PACK_CACHE_NAME)
          const cachedRes = await cache.match(MANIFEST_URL)
          if (cachedRes) {
            const parsed = (await cachedRes.json()) as OfflinePackManifest
            if (parsed && parsed.schemaVersion === 1 && parsed.packs) {
              data = parsed
            }
          }
        } catch {
          // ignore
        }
      }
    }

    if (data) {
      manifestState = data
    }
    await refreshCachedUrlSet()
    return manifestState
  } finally {
    manifestLoading = false
    emit()
  }
}

function ensureInitialized(): void {
  if (typeof window === 'undefined' || initialized) return
  initialized = true
  installedRecords = readInstalledStorage()
  isOnlineState = window.navigator.onLine !== false

  window.addEventListener('online', () => {
    isOnlineState = true
    emit()
    void fetchManifestInternal()
  })
  window.addEventListener('offline', () => {
    isOnlineState = false
    emit()
  })

  void fetchManifestInternal()
}

function getRequiredUrlsForPack(
  manifest: OfflinePackManifest,
  pack: OfflinePackEntry,
): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const url of ['/', ...manifest.shellAssets, ...pack.assets, pack.catalogUrl]) {
    if (!seen.has(url)) {
      seen.add(url)
      out.push(url)
    }
  }
  return out
}

function computeStatusForPack(
  manifest: OfflinePackManifest,
  pack: OfflinePackEntry,
): PackRuntimeStatus {
  const required = getRequiredUrlsForPack(manifest, pack)
  const missingUrls: string[] = []
  let deltaBytes = 0
  for (const url of required) {
    if (!cachedUrlSet.has(url)) {
      missingUrls.push(url)
      deltaBytes += manifest.assetSizes[url]?.gzip ?? 0
    }
  }

  const record = installedRecords[pack.id]
  const currentReady =
    cachedUrlSet.has(pack.catalogUrl) &&
    pack.assets.every((u) => cachedUrlSet.has(u))
  const previousReady = Boolean(record) && cachedUrlSet.has(record.catalogUrl)

  const isInstalled = Boolean(record) && (currentReady || previousReady)
  const hasUpdate = isInstalled && (!currentReady || record.version !== pack.version)

  return {
    id: pack.id,
    pack,
    isInstalled,
    hasUpdate,
    packBytes: pack.transferBytes,
    deltaBytes,
    missingCount: missingUrls.length,
    installedAt: record?.installedAt,
    partialOfflineTools: pack.partialOfflineTools ?? [],
  }
}

async function cleanupOrphanedPackAssets(candidateUrls: readonly string[]): Promise<void> {
  if (!isOfflineCacheSupported() || candidateUrls.length === 0) return
  const keep = new Set<string>([MANIFEST_URL])
  const remaining = Object.values(installedRecords)
  if (remaining.length > 0) {
    keep.add('/')
    for (const rec of remaining) {
      for (const u of rec.cachedUrls) keep.add(u)
    }
  }
  try {
    const cache = await window.caches.open(PACK_CACHE_NAME)
    await Promise.all(
      candidateUrls
        .filter((u) => !keep.has(u))
        .map((u) => cache.delete(u).catch(() => false)),
    )
  } catch {
    // ignore
  }
}

export async function installOrUpdateOfflinePack(
  packId: BuiltinWorkspacePackId,
): Promise<boolean> {
  ensureInitialized()
  if (!isOfflineCacheSupported()) return false
  if (activeDownloads.has(packId)) return false

  const manifest = manifestState ?? (await fetchManifestInternal())
  if (!manifest) return false
  const pack = manifest.packs[packId]
  if (!pack) return false

  await refreshCachedUrlSet()
  const required = getRequiredUrlsForPack(manifest, pack)
  const missing = required.filter((url) => !cachedUrlSet.has(url))

  const totalBytes = missing.reduce(
    (sum, url) => sum + (manifest.assetSizes[url]?.gzip ?? 0),
    0,
  )

  const controller = new AbortController()
  activeDownloads.set(packId, controller)
  errorByPack.delete(packId)
  progressByPack.set(packId, {
    completed: 0,
    total: missing.length,
    downloadedBytes: 0,
    totalBytes,
  })
  emit()

  try {
    const cache = await window.caches.open(PACK_CACHE_NAME)
    let completed = 0
    let downloadedBytes = 0

    // Download missing assets in small batches so mobile links stay responsive
    let cursor = 0
    const worker = async () => {
      while (cursor < missing.length) {
        if (controller.signal.aborted) {
          throw new DOMException('Aborted', 'AbortError')
        }
        const url = missing[cursor++]
        const res = await fetch(url, { signal: controller.signal })
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${url}`)
        }
        await cache.put(url, res)
        cachedUrlSet.add(url)
        completed += 1
        downloadedBytes += manifest.assetSizes[url]?.gzip ?? 0
        progressByPack.set(packId, {
          completed,
          total: missing.length,
          downloadedBytes,
          totalBytes,
        })
        emit()
      }
    }

    const workers = Array.from(
      { length: Math.min(FETCH_CONCURRENCY, Math.max(1, missing.length)) },
      () => worker(),
    )
    await Promise.all(workers)

    const previousUrls = installedRecords[packId]?.cachedUrls ?? []
    installedRecords = {
      ...installedRecords,
      [packId]: {
        packId,
        version: pack.version,
        catalogUrl: pack.catalogUrl,
        installedAt: Date.now(),
        cachedUrls: required,
      },
    }
    writeInstalledStorage(installedRecords)
    offlineCatalogCache = null

    if (previousUrls.length > 0) {
      await cleanupOrphanedPackAssets(previousUrls)
    }
    await refreshCachedUrlSet()
    return true
  } catch (err) {
    if (!(err instanceof DOMException && err.name === 'AbortError')) {
      errorByPack.set(
        packId,
        err instanceof Error ? err.message : 'Download failed',
      )
    }
    return false
  } finally {
    activeDownloads.delete(packId)
    progressByPack.delete(packId)
    emit()
  }
}

export function cancelOfflinePackDownload(packId: BuiltinWorkspacePackId): void {
  const ctrl = activeDownloads.get(packId)
  if (ctrl) {
    ctrl.abort()
  }
}

export async function removeOfflinePack(packId: BuiltinWorkspacePackId): Promise<void> {
  ensureInitialized()
  cancelOfflinePackDownload(packId)
  const existing = installedRecords[packId]
  if (!existing) return

  const next = { ...installedRecords }
  delete next[packId]
  installedRecords = next
  writeInstalledStorage(installedRecords)
  offlineCatalogCache = null
  errorByPack.delete(packId)

  await cleanupOrphanedPackAssets(existing.cachedUrls)
  await refreshCachedUrlSet()
  emit()
}

export async function refreshOfflinePacksManifest(): Promise<void> {
  ensureInitialized()
  await fetchManifestInternal()
}

// ---------------------------------------------------------------------------
// Offline Catalog Fallback (used by httpCatalogRepository when offline)
// ---------------------------------------------------------------------------

async function loadOfflineCatalogIndex(): Promise<{
  overview: CatalogOverview | null
  toolsById: Map<string, ToolPageData>
} | null> {
  if (offlineCatalogCache) return offlineCatalogCache
  if (!isOfflineCacheSupported()) return null

  const records = Object.values(readInstalledStorage())
  if (records.length === 0) return null

  try {
    const cache = await window.caches.open(PACK_CACHE_NAME)
    const toolsById = new Map<string, ToolPageData>()
    let overview: CatalogOverview | null = null

    for (const rec of records) {
      const res = await cache.match(rec.catalogUrl)
      if (!res) continue
      const snap = (await res.json()) as PackCatalogSnapshot
      if (snap.overview && !overview) {
        overview = snap.overview
      }
      if (snap.tools && typeof snap.tools === 'object') {
        for (const [id, pageData] of Object.entries(snap.tools)) {
          if (pageData?.tool) {
            toolsById.set(id, pageData)
          }
        }
      }
    }

    if (toolsById.size === 0) return null
    offlineCatalogCache = { overview, toolsById }
    return offlineCatalogCache
  } catch {
    return null
  }
}

function matchesOfflineQuery(pageData: ToolPageData, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return true
  const tool = pageData.tool
  if (!tool) return false

  const tokens = q.split(/\s+/).filter(Boolean)
  const haystackParts = [
    tool.id,
    ...buildToolCodeAliases(tool.code),
    tool.name,
    tool.shortName,
    tool.description,
    tool.category,
    ...(tool.keywords ?? []),
  ]
  if (tool.i18n) {
    for (const loc of Object.values(tool.i18n)) {
      if (!loc) continue
      haystackParts.push(loc.name, loc.shortName, loc.description)
      if (loc.keywords) haystackParts.push(...loc.keywords)
    }
  }
  const haystack = haystackParts.join(' ').toLowerCase()
  return tokens.every((t) => haystack.includes(t))
}

export async function getOfflineOverview(): Promise<CatalogOverview | null> {
  const index = await loadOfflineCatalogIndex()
  return index?.overview ?? null
}

export async function getOfflineToolPageData(id: string): Promise<ToolPageData | null> {
  const index = await loadOfflineCatalogIndex()
  if (!index) return null
  return index.toolsById.get(id) ?? null
}

export async function listOfflineTools(
  params: ListToolsParams = {},
): Promise<CatalogPageResult | null> {
  const index = await loadOfflineCatalogIndex()
  if (!index) return null

  const hiddenIds = new Set(params.hiddenToolIds ?? [])
  const hiddenCats = new Set(params.hiddenCategoryIds ?? [])

  let matched: ToolSummary[] = []
  if (params.ids && params.ids.length > 0) {
    for (const id of params.ids) {
      const entry = index.toolsById.get(id)
      if (!entry?.tool) continue
      if (hiddenIds.has(entry.tool.id) || hiddenCats.has(entry.tool.category)) continue
      if (params.category && params.category !== 'all' && entry.tool.category !== params.category) {
        continue
      }
      if (params.query && !matchesOfflineQuery(entry, params.query)) continue
      matched.push(entry.tool)
    }

    if (params.query) {
      const codeQuery = parseToolCodeQuery(params.query)
      if (codeQuery && matched.some((t) => t.code === codeQuery.canonical)) {
        const rank = (t: ToolSummary): number => {
          if (codeQuery.isExplicit) {
            return t.code === codeQuery.canonical ? 0 : 1
          }
          if (` ${t.name.toLowerCase()} `.includes(` ${codeQuery.compactLower} `)) {
            return 0
          }
          if (t.code === codeQuery.canonical) return 1
          if (!t.code.toLowerCase().replace(/-/g, '').startsWith(codeQuery.compactLower)) {
            return 2
          }
          return 3
        }
        matched.sort((a, b) => rank(a) - rank(b))
      }
    }
  } else {
    for (const entry of index.toolsById.values()) {
      if (!entry.tool) continue
      if (hiddenIds.has(entry.tool.id) || hiddenCats.has(entry.tool.category)) continue
      if (params.category && params.category !== 'all' && entry.tool.category !== params.category) {
        continue
      }
      if (params.query && !matchesOfflineQuery(entry, params.query)) continue
      matched.push(entry.tool)
    }

    if (params.query) {
      const codeQuery = parseToolCodeQuery(params.query)
      if (codeQuery && matched.some((t) => t.code === codeQuery.canonical)) {
        const rank = (t: ToolSummary): number => {
          if (codeQuery.isExplicit) {
            return t.code === codeQuery.canonical ? 0 : 1
          }
          if (` ${t.name.toLowerCase()} `.includes(` ${codeQuery.compactLower} `)) {
            return 0
          }
          if (t.code === codeQuery.canonical) return 1
          if (!t.code.toLowerCase().replace(/-/g, '').startsWith(codeQuery.compactLower)) {
            return 2
          }
          return 3
        }
        matched.sort((a, b) => rank(a) - rank(b))
      }
    }
  }

  const pageSize = Math.max(1, params.pageSize ?? 24)
  const total = matched.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, Math.max(1, params.page ?? 1))
  const start = (page - 1) * pageSize
  return {
    items: matched.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  }
}

export async function searchOfflineTools(
  params: SearchToolsParams,
): Promise<ToolSummary[] | null> {
  const page = await listOfflineTools({
    ids: params.ids,
    query: params.query,
    page: 1,
    pageSize: params.limit ?? 24,
    hiddenToolIds: params.hiddenToolIds,
    hiddenCategoryIds: params.hiddenCategoryIds,
  })
  return page ? page.items : null
}

// ---------------------------------------------------------------------------
// React Hook
// ---------------------------------------------------------------------------

export function useOfflinePacks() {
  const [, setTick] = useState(0)

  useEffect(() => {
    ensureInitialized()
    const notify = () => setTick((t) => t + 1)
    listeners.add(notify)
    // Sync immediately on mount in case state loaded before subscribe
    notify()
    return () => {
      listeners.delete(notify)
    }
  }, [])

  const statuses: Partial<Record<BuiltinWorkspacePackId, PackRuntimeStatus>> = {}
  const installedUniqueUrls = new Set<string>()
  let installedPackCount = 0

  if (manifestState) {
    for (const pack of Object.values(manifestState.packs)) {
      const status = computeStatusForPack(manifestState, pack)
      statuses[pack.id] = status
      if (status.isInstalled) {
        installedPackCount += 1
        const rec = installedRecords[pack.id]
        if (rec) {
          for (const u of rec.cachedUrls) installedUniqueUrls.add(u)
        }
      }
    }
  }

  let totalCachedBytes = 0
  if (manifestState) {
    for (const url of installedUniqueUrls) {
      totalCachedBytes += manifestState.assetSizes[url]?.gzip ?? 0
    }
  }

  return {
    supported: isOfflineCacheSupported(),
    isOnline: isOnlineState,
    loading: manifestLoading,
    manifest: manifestState,
    statuses,
    progressByPack: Object.fromEntries(progressByPack.entries()) as Partial<
      Record<BuiltinWorkspacePackId, PackDownloadProgress>
    >,
    errorByPack: Object.fromEntries(errorByPack.entries()) as Partial<
      Record<BuiltinWorkspacePackId, string>
    >,
    installedPackCount,
    totalCachedBytes,
    installPack: installOrUpdateOfflinePack,
    cancelDownload: cancelOfflinePackDownload,
    removePack: removeOfflinePack,
    refreshManifest: refreshOfflinePacksManifest,
  }
}
