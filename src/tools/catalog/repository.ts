import { createIsomorphicFn } from '@tanstack/react-start'
import type { ToolGuide } from '#/tools/guides/types'
import type {
  CatalogOverview,
  CatalogPageResult,
  IndexableToolRef,
  ToolCategoryId,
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
  hiddenToolIds?: readonly string[]
  hiddenCategoryIds?: readonly ToolCategoryId[]
}

export interface SearchToolsParams {
  query: string
  limit?: number
  hiddenToolIds?: readonly string[]
  hiddenCategoryIds?: readonly ToolCategoryId[]
}

export interface CategoryToolsGroup {
  categoryId: ToolCategoryId
  tools: ToolSummary[]
}

export interface ToolWithGuide extends ToolSummary {
  guide?: ToolGuide
}

export interface CategoryToolsWithGuidesGroup {
  categoryId: ToolCategoryId
  tools: ToolWithGuide[]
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
  getToolPageData(id: string, relatedLimit?: number): Promise<ToolPageData>
  listTools(params?: ListToolsParams): Promise<CatalogPageResult>
  searchTools(params: SearchToolsParams): Promise<ToolSummary[]>
}

export interface ServerCatalogRepository extends CatalogRepository {
  listFeaturedByCategory(perCategoryLimit?: number): Promise<CategoryToolsGroup[]>
  listAllIndexableToolsWithGuides(): Promise<CategoryToolsWithGuidesGroup[]>
  listIndexableToolRefs(category?: ToolCategoryId): Promise<IndexableToolRef[]>
  getCatalogLastModified(): Promise<string>
}

export const DEFAULT_CATALOG_PAGE_SIZE = 24
export const CATEGORY_CATALOG_PAGE_SIZE = 48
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
  async getToolPageData(id, relatedLimit) {
    return (await resolveRepository()).getToolPageData(id, relatedLimit)
  },
  async listTools(params) {
    return (await resolveRepository()).listTools(params)
  },
  async searchTools(params) {
    return (await resolveRepository()).searchTools(params)
  },
}
