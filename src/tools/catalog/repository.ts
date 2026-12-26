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
  ids?: readonly string[]
  hiddenToolIds?: readonly string[]
  hiddenCategoryIds?: readonly ToolCategoryId[]
}

interface ToolWithGuide extends ToolSummary {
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
  listAllIndexableToolsWithGuides(): Promise<CategoryToolsWithGuidesGroup[]>
  listIndexableToolRefs(category?: ToolCategoryId): Promise<IndexableToolRef[]>
  getCatalogLastModified(): Promise<string>
  getCategoryLastModifiedMap(): Promise<Partial<Record<ToolCategoryId, string>>>
}

export const DEFAULT_CATALOG_PAGE_SIZE = 24
export const CATEGORY_CATALOG_PAGE_SIZE = 100
export const DEFAULT_RELATED_LIMIT = 6
export const DEFAULT_SEARCH_LIMIT = 24

function stripNonEnglishSummary<T extends ToolSummary>(tool: T): T {
  if (!tool.i18n) return tool
  if (tool.i18n.en) {
    return { ...tool, i18n: { en: tool.i18n.en } }
  }
  const { i18n: _dropped, ...rest } = tool
  return rest as T
}

function createSsrSlimRepository(repo: ServerCatalogRepository): CatalogRepository {
  return {
    async getOverview() {
      const overview = await repo.getOverview()
      return {
        ...overview,
        featuredTools: overview.featuredTools.map(stripNonEnglishSummary),
        ...(overview.newTools
          ? { newTools: overview.newTools.map(stripNonEnglishSummary) }
          : {}),
      }
    },
    async getToolPageData(id, relatedLimit) {
      const data = await repo.getToolPageData(id, relatedLimit)
      return {
        tool: data.tool ? stripNonEnglishSummary(data.tool) : null,
        relatedTools: data.relatedTools.map(stripNonEnglishSummary),
        guideEntry: data.guideEntry?.en
          ? ({ en: data.guideEntry.en } as ToolPageData['guideEntry'])
          : undefined,
      }
    },
    async listTools(params) {
      const page = await repo.listTools(params)
      return {
        ...page,
        items: page.items.map(stripNonEnglishSummary),
      }
    },
    async searchTools(params) {
      const items = await repo.searchTools(params)
      return items.map(stripNonEnglishSummary)
    },
  }
}

const resolveRepository = createIsomorphicFn()
  .server(async (): Promise<CatalogRepository> => {
    const mod = await import('./sqliteRepository')
    return createSsrSlimRepository(mod.sqliteCatalogRepository)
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
