import { createIsomorphicFn } from '@tanstack/react-start'
import type { LocaleId } from '#/i18n/types'
import type { LocalizedToolGuide } from '#/tools/guides/types'
import type {
  CatalogOverview,
  CatalogPageResult,
  IndexableToolRef,
  ToolCategoryId,
  ToolDetail,
  ToolPageData,
  ToolSummary,
} from '#/tools/types'
import { httpCatalogRepository } from './httpRepository'

export interface ListToolsParams {
  category?: ToolCategoryId | 'all'
  /** Restrict results to a specific ordered list of IDs (e.g. saved bookmarks) */
  ids?: readonly string[]
  page?: number
  pageSize?: number
  query?: string
  locale?: LocaleId
  hiddenToolIds?: readonly string[]
  hiddenCategoryIds?: readonly ToolCategoryId[]
}

export interface SearchToolsParams {
  query: string
  locale?: LocaleId
  limit?: number
  hiddenToolIds?: readonly string[]
  hiddenCategoryIds?: readonly ToolCategoryId[]
}

export interface CategoryToolsGroup {
  categoryId: ToolCategoryId
  tools: ToolSummary[]
}

/**
 * Asynchronous Catalog Repository Contract.
 *
 * Server (SSR & API routes): reads directly from the compiled read-only SQLite
 * database (`dist/data/catalog.db`) with FTS5 full-text search (<1ms).
 * Client (SPA navigation & interactive search): queries `/api/catalog/*` on demand,
 * keeping the browser JS bundle constant regardless of whether the catalog has 64 or 50,000 tools.
 */
export interface CatalogRepository {
  getOverview(): Promise<CatalogOverview>
  getToolDetail(id: string): Promise<ToolDetail | null>
  getToolGuide(id: string): Promise<LocalizedToolGuide | undefined>
  getToolPageData(id: string, relatedLimit?: number): Promise<ToolPageData>
  getToolsByIds(ids: readonly string[]): Promise<ToolSummary[]>
  listTools(params?: ListToolsParams): Promise<CatalogPageResult>
  getRelatedTools(toolId: string, limit?: number): Promise<ToolSummary[]>
  searchTools(params: SearchToolsParams): Promise<ToolSummary[]>
  listFeaturedByCategory(perCategoryLimit?: number): Promise<CategoryToolsGroup[]>
  listIndexableToolRefs(category?: ToolCategoryId): Promise<IndexableToolRef[]>
}

export const DEFAULT_CATALOG_PAGE_SIZE = 24
export const DEFAULT_RELATED_LIMIT = 8
export const DEFAULT_SEARCH_LIMIT = 24

const resolveRepository = createIsomorphicFn()
  .server(async (): Promise<CatalogRepository> => {
    const mod = await import('./sqliteRepository')
    return mod.sqliteCatalogRepository
  })
  .client(async (): Promise<CatalogRepository> => httpCatalogRepository)

export const catalogRepository: CatalogRepository = {
  async getOverview() {
    return (await resolveRepository()).getOverview()
  },
  async getToolDetail(id) {
    return (await resolveRepository()).getToolDetail(id)
  },
  async getToolGuide(id) {
    return (await resolveRepository()).getToolGuide(id)
  },
  async getToolPageData(id, relatedLimit) {
    return (await resolveRepository()).getToolPageData(id, relatedLimit)
  },
  async getToolsByIds(ids) {
    return (await resolveRepository()).getToolsByIds(ids)
  },
  async listTools(params) {
    return (await resolveRepository()).listTools(params)
  },
  async getRelatedTools(toolId, limit) {
    return (await resolveRepository()).getRelatedTools(toolId, limit)
  },
  async searchTools(params) {
    return (await resolveRepository()).searchTools(params)
  },
  async listFeaturedByCategory(perCategoryLimit) {
    return (await resolveRepository()).listFeaturedByCategory(perCategoryLimit)
  },
  async listIndexableToolRefs(category) {
    return (await resolveRepository()).listIndexableToolRefs(category)
  },
}
