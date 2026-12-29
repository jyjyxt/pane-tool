import {
  getOfflineOverview,
  getOfflineToolPageData,
  listOfflineTools,
  searchOfflineTools,
} from '#/lib/offlinePacks'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolPageData,
  ToolSummary,
} from '#/tools/types'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  DEFAULT_RELATED_LIMIT,
  DEFAULT_SEARCH_LIMIT,
} from './repository'
import type {
  CatalogRepository,
  ListToolsParams,
  SearchToolsParams,
} from './repository'

const MAX_CACHE_ENTRIES = 64

class LruCache<T> {
  private map = new Map<string, T>()

  get(key: string): T | undefined {
    const value = this.map.get(key)
    if (value === undefined) return undefined
    this.map.delete(key)
    this.map.set(key, value)
    return value
  }

  set(key: string, value: T): void {
    if (this.map.has(key)) this.map.delete(key)
    this.map.set(key, value)
    if (this.map.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.map.keys().next().value
      if (oldestKey !== undefined) this.map.delete(oldestKey)
    }
  }
}

let cachedOverview: CatalogOverview | null = null
const toolPageCache = new LruCache<ToolPageData>()
const listCache = new LruCache<CatalogPageResult>()
const searchCache = new LruCache<ToolSummary[]>()
const inflightRequests = new Map<string, Promise<unknown>>()

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    throw new Error(`Catalog API error (${res.status}) for ${url}`)
  }
  return (await res.json()) as T
}

function fetchGetDeduped<T>(url: string): Promise<T> {
  const inflight = inflightRequests.get(url)
  if (inflight) return inflight as Promise<T>

  const promise = fetchJson<T>(url).finally(() => {
    inflightRequests.delete(url)
  })
  inflightRequests.set(url, promise)
  return promise
}

export const httpCatalogRepository: CatalogRepository = {
  async getOverview(): Promise<CatalogOverview> {
    if (cachedOverview) return cachedOverview
    try {
      const data = await fetchGetDeduped<CatalogOverview>('/api/catalog/overview')
      cachedOverview = data
      return data
    } catch (err) {
      const offline = await getOfflineOverview()
      if (offline) {
        cachedOverview = offline
        return offline
      }
      throw err
    }
  },

  async getToolPageData(
    id: string,
    relatedLimit = DEFAULT_RELATED_LIMIT,
  ): Promise<ToolPageData> {
    const cacheKey = `${id}:${relatedLimit}`
    const cached = toolPageCache.get(cacheKey)
    if (cached) return cached

    const qs = new URLSearchParams({ relatedLimit: String(relatedLimit) })
    try {
      const data = await fetchGetDeduped<ToolPageData>(
        `/api/catalog/tools/${encodeURIComponent(id)}?${qs.toString()}`,
      )
      toolPageCache.set(cacheKey, data)
      return data
    } catch (err) {
      const offline = await getOfflineToolPageData(id)
      if (offline) {
        toolPageCache.set(cacheKey, offline)
        return offline
      }
      throw err
    }
  },

  async listTools(params: ListToolsParams = {}): Promise<CatalogPageResult> {
    if (params.ids && params.ids.length === 0) {
      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: params.pageSize ?? DEFAULT_CATALOG_PAGE_SIZE,
        totalPages: 1,
      }
    }

    const hasPostPayload =
      (params.ids && params.ids.length > 0) ||
      (params.hiddenToolIds && params.hiddenToolIds.length > 10)

    if (hasPostPayload) {
      try {
        return await fetchJson<CatalogPageResult>('/api/catalog/tools', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: params.category ?? 'all',
            ids: params.ids,
            page: params.page ?? 1,
            pageSize: params.pageSize ?? DEFAULT_CATALOG_PAGE_SIZE,
            query: params.query ?? '',
            hiddenToolIds: params.hiddenToolIds ?? [],
            hiddenCategoryIds: params.hiddenCategoryIds ?? [],
          }),
        })
      } catch (err) {
        const offline = await listOfflineTools(params)
        if (offline) return offline
        throw err
      }
    }

    const qs = new URLSearchParams()
    if (params.category && params.category !== 'all') qs.set('category', params.category)
    if (params.page && params.page > 1) qs.set('page', String(params.page))
    if (params.pageSize && params.pageSize !== DEFAULT_CATALOG_PAGE_SIZE) {
      qs.set('pageSize', String(params.pageSize))
    }
    if (params.query?.trim()) qs.set('q', params.query.trim())
    if (params.hiddenToolIds?.length) qs.set('hiddenTools', params.hiddenToolIds.join(','))
    if (params.hiddenCategoryIds?.length) {
      qs.set('hiddenCategories', params.hiddenCategoryIds.join(','))
    }

    const url = `/api/catalog/tools${qs.size > 0 ? `?${qs.toString()}` : ''}`
    const cached = listCache.get(url)
    if (cached) return cached

    try {
      const data = await fetchGetDeduped<CatalogPageResult>(url)
      listCache.set(url, data)
      return data
    } catch (err) {
      const offline = await listOfflineTools(params)
      if (offline) return offline
      throw err
    }
  },

  async searchTools(params: SearchToolsParams): Promise<ToolSummary[]> {
    if (params.ids && params.ids.length === 0) {
      return []
    }
    const limit = params.limit ?? DEFAULT_SEARCH_LIMIT
    if (
      (params.ids && params.ids.length > 0) ||
      (params.hiddenToolIds && params.hiddenToolIds.length > 10)
    ) {
      const page = await this.listTools({
        query: params.query,
        ids: params.ids,
        page: 1,
        pageSize: limit,
        hiddenToolIds: params.hiddenToolIds,
        hiddenCategoryIds: params.hiddenCategoryIds,
      })
      return page.items
    }

    const qs = new URLSearchParams()
    if (params.query.trim()) qs.set('q', params.query.trim())
    qs.set('limit', String(limit))
    if (params.hiddenToolIds?.length) qs.set('hiddenTools', params.hiddenToolIds.join(','))
    if (params.hiddenCategoryIds?.length) {
      qs.set('hiddenCategories', params.hiddenCategoryIds.join(','))
    }

    const url = `/api/catalog/search?${qs.toString()}`
    const cached = searchCache.get(url)
    if (cached) return cached

    try {
      const data = await fetchGetDeduped<ToolSummary[]>(url)
      searchCache.set(url, data)
      return data
    } catch (err) {
      const offline = await searchOfflineTools(params)
      if (offline) return offline
      throw err
    }
  },
}
