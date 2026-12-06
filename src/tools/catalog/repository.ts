import type { LocaleId } from '#/i18n/types'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolCategoryId,
  ToolDetail,
  ToolSummary,
} from '#/tools/types'
import { localCatalogRepository } from './localRepository'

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
 * Phase 1 uses `localCatalogRepository` (backed by pure JSON specs).
 * Phase 2 swaps this single binding to `cloudflareCatalogRepository` (D1 + R2 + Edge Cache)
 * without changing any route loader, engine, or UI component.
 */
export interface CatalogRepository {
  getOverview(): Promise<CatalogOverview>
  getToolDetail(id: string): Promise<ToolDetail | null>
  getToolsByIds(ids: readonly string[]): Promise<ToolSummary[]>
  listTools(params?: ListToolsParams): Promise<CatalogPageResult>
  getRelatedTools(toolId: string, limit?: number): Promise<ToolSummary[]>
  searchTools(params: SearchToolsParams): Promise<ToolSummary[]>
  listGroupedByCategory(): Promise<CategoryToolsGroup[]>
  listIndexableTools(): Promise<ToolSummary[]>
}

export const DEFAULT_CATALOG_PAGE_SIZE = 24
export const DEFAULT_RELATED_LIMIT = 8
export const DEFAULT_SEARCH_LIMIT = 24

export const catalogRepository: CatalogRepository = localCatalogRepository
