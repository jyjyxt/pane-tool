import type {
  CatalogOverview,
  CatalogPageResult,
  IndexableToolRef,
  ToolDetail,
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
  CategoryToolsGroup,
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

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    throw new Error(`Catalog API error (${res.status}) for ${url}`)
  }
  return (await res.json()) as T
}

export const httpCatalogRepository: CatalogRepository = {
  async getOverview(): Promise<CatalogOverview> {
    if (cachedOverview) return cachedOverview
    const data = await fetchJson<CatalogOverview>('/api/catalog/overview')
    cachedOverview = data
    return data
  },

  async getToolPageData(
    id: string,
    relatedLimit = DEFAULT_RELATED_LIMIT,
  ): Promise<ToolPageData> {
    const cacheKey = `${id}:${relatedLimit}`
    const cached = toolPageCache.get(cacheKey)
    if (cached) return cached

    const qs = new URLSearchParams({ relatedLimit: String(relatedLimit) })
    const data = await fetchJson<ToolPageData>(
      `/api/catalog/tools/${encodeURIComponent(id)}?${qs.toString()}`,
    )
    toolPageCache.set(cacheKey, data)
    return data
  },

  async getToolDetail(id: string): Promise<ToolDetail | null> {
    const data = await this.getToolPageData(id)
    return data.tool
  },

  async getToolGuide(id: string) {
    const data = await this.getToolPageData(id)
    return data.guideEntry
  },

  async getRelatedTools(
    toolId: string,
    limit = DEFAULT_RELATED_LIMIT,
  ): Promise<ToolSummary[]> {
    const data = await this.getToolPageData(toolId, limit)
    return data.relatedTools
  },

  async getToolsByIds(ids: readonly string[]): Promise<ToolSummary[]> {
    if (ids.length === 0) return []
    const page = await this.listTools({
      ids,
      page: 1,
      pageSize: Math.min(100, ids.length),
    })
    return page.items
  },

  async listTools(params: ListToolsParams = {}): Promise<CatalogPageResult> {
    const hasPostPayload =
      (params.ids && params.ids.length > 0) ||
      (params.hiddenToolIds && params.hiddenToolIds.length > 10)

    if (hasPostPayload) {
      return fetchJson<CatalogPageResult>('/api/catalog/tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: params.category ?? 'all',
          ids: params.ids,
          page: params.page ?? 1,
          pageSize: params.pageSize ?? DEFAULT_CATALOG_PAGE_SIZE,
          query: params.query ?? '',
          locale: params.locale ?? 'en',
          hiddenToolIds: params.hiddenToolIds ?? [],
          hiddenCategoryIds: params.hiddenCategoryIds ?? [],
        }),
      })
    }

    const qs = new URLSearchParams()
    if (params.category && params.category !== 'all') qs.set('category', params.category)
    if (params.page && params.page > 1) qs.set('page', String(params.page))
    if (params.pageSize && params.pageSize !== DEFAULT_CATALOG_PAGE_SIZE) {
      qs.set('pageSize', String(params.pageSize))
    }
    if (params.query?.trim()) qs.set('q', params.query.trim())
    if (params.locale) qs.set('locale', params.locale)
    if (params.hiddenToolIds?.length) qs.set('hiddenTools', params.hiddenToolIds.join(','))
    if (params.hiddenCategoryIds?.length) {
      qs.set('hiddenCategories', params.hiddenCategoryIds.join(','))
    }

    const url = `/api/catalog/tools${qs.size > 0 ? `?${qs.toString()}` : ''}`
    const cached = listCache.get(url)
    if (cached) return cached

    const data = await fetchJson<CatalogPageResult>(url)
    listCache.set(url, data)
    return data
  },

  async searchTools(params: SearchToolsParams): Promise<ToolSummary[]> {
    const limit = params.limit ?? DEFAULT_SEARCH_LIMIT
    if (params.hiddenToolIds && params.hiddenToolIds.length > 10) {
      const page = await this.listTools({
        query: params.query,
        locale: params.locale,
        page: 1,
        pageSize: limit,
        hiddenToolIds: params.hiddenToolIds,
        hiddenCategoryIds: params.hiddenCategoryIds,
      })
      return page.items
    }

    const qs = new URLSearchParams()
    if (params.query.trim()) qs.set('q', params.query.trim())
    if (params.locale) qs.set('locale', params.locale)
    qs.set('limit', String(limit))
    if (params.hiddenToolIds?.length) qs.set('hiddenTools', params.hiddenToolIds.join(','))
    if (params.hiddenCategoryIds?.length) {
      qs.set('hiddenCategories', params.hiddenCategoryIds.join(','))
    }

    return fetchJson<ToolSummary[]>(`/api/catalog/search?${qs.toString()}`)
  },

  async listFeaturedByCategory(): Promise<CategoryToolsGroup[]> {
    throw new Error('listFeaturedByCategory is server-only')
  },

  async listIndexableToolRefs(): Promise<IndexableToolRef[]> {
    throw new Error('listIndexableToolRefs is server-only')
  },
}
