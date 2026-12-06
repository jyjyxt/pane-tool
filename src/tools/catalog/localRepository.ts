import { getEnglishToolCatalog, loadToolCatalog } from '#/i18n/toolCatalog'
import type { ToolCatalogDictionary } from '#/i18n/toolCatalog'
import type { LocaleId } from '#/i18n/types'
import { TOOL_CATEGORIES, getCategory } from '#/tools/categories'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolCategoryId,
  ToolDetail,
  ToolSpec,
  ToolSummary,
} from '#/tools/types'
import type {
  CatalogRepository,
  CategoryToolsGroup,
  ListToolsParams,
  SearchToolsParams,
} from './repository'
import rawSpecs from './specs.json'

const SPECS = rawSpecs as readonly ToolSpec[]

function toSummary(spec: ToolSpec): ToolSummary {
  return {
    id: spec.id,
    code: spec.code,
    name: spec.name,
    shortName: spec.shortName,
    description: spec.description,
    category: spec.category,
    ...(spec.family ? { family: spec.family } : {}),
    keywords: spec.keywords,
    iconName: spec.iconName,
    ...(spec.featured ? { featured: true } : {}),
    ...(spec.seo ? { seo: spec.seo } : {}),
  }
}

function toDetail(spec: ToolSpec): ToolDetail {
  return {
    ...toSummary(spec),
    engineId: spec.engineId,
    ...(spec.engineConfig ? { engineConfig: spec.engineConfig } : {}),
    ...(spec.relatedIds ? { relatedIds: spec.relatedIds } : {}),
  }
}

const SPEC_BY_ID = new Map<string, ToolSpec>(SPECS.map((spec) => [spec.id, spec]))
const SUMMARY_BY_ID = new Map<string, ToolSummary>(
  SPECS.map((spec) => [spec.id, toSummary(spec)]),
)
const ALL_SUMMARIES: readonly ToolSummary[] = SPECS.map(toSummary)

const SUMMARIES_BY_CATEGORY = new Map<ToolCategoryId, ToolSummary[]>()
const CATEGORY_COUNTS = {} as Record<ToolCategoryId, number>

for (const cat of TOOL_CATEGORIES) {
  SUMMARIES_BY_CATEGORY.set(cat.id, [])
  CATEGORY_COUNTS[cat.id] = 0
}

for (const summary of ALL_SUMMARIES) {
  const bucket = SUMMARIES_BY_CATEGORY.get(summary.category)
  if (bucket) {
    bucket.push(summary)
  }
  CATEGORY_COUNTS[summary.category] = (CATEGORY_COUNTS[summary.category] ?? 0) + 1
}

const PREFERRED_FEATURED_IDS = ['image-compressor', 'image-converter', 'json-formatter']

const FEATURED_SUMMARIES: readonly ToolSummary[] = (() => {
  const picked: ToolSummary[] = []
  const pickedIds = new Set<string>()

  for (const id of PREFERRED_FEATURED_IDS) {
    const match = SUMMARY_BY_ID.get(id)
    if (match) {
      picked.push(match)
      pickedIds.add(match.id)
    }
  }
  for (const summary of ALL_SUMMARIES) {
    if (summary.featured && !pickedIds.has(summary.id)) {
      picked.push(summary)
      pickedIds.add(summary.id)
    }
  }
  return picked
})()

function matchesQuery(
  summary: ToolSummary,
  normalizedQuery: string,
  localizedCatalog: ToolCatalogDictionary,
): boolean {
  const cat = getCategory(summary.category)
  const localized = localizedCatalog[summary.id]

  return (
    summary.name.toLowerCase().includes(normalizedQuery) ||
    summary.shortName.toLowerCase().includes(normalizedQuery) ||
    summary.code.toLowerCase().includes(normalizedQuery) ||
    summary.id.toLowerCase().includes(normalizedQuery) ||
    summary.description.toLowerCase().includes(normalizedQuery) ||
    summary.keywords.some((k) => k.toLowerCase().includes(normalizedQuery)) ||
    cat.name.toLowerCase().includes(normalizedQuery) ||
    cat.shortName.toLowerCase().includes(normalizedQuery) ||
    (localized?.name.toLowerCase().includes(normalizedQuery) ?? false) ||
    (localized?.shortName.toLowerCase().includes(normalizedQuery) ?? false) ||
    (localized?.description.toLowerCase().includes(normalizedQuery) ?? false) ||
    (localized?.keywords?.some((k) => k.toLowerCase().includes(normalizedQuery)) ?? false)
  )
}

function scoreMatch(
  summary: ToolSummary,
  normalizedQuery: string,
  localizedCatalog: ToolCatalogDictionary,
): number {
  const localized = localizedCatalog[summary.id]
  const idLower = summary.id.toLowerCase()
  const codeLower = summary.code.toLowerCase()
  const nameLower = summary.name.toLowerCase()
  const locNameLower = localized?.name.toLowerCase() ?? ''

  if (codeLower === normalizedQuery || idLower === normalizedQuery) return 100
  if (nameLower.startsWith(normalizedQuery) || locNameLower.startsWith(normalizedQuery)) return 80
  if (nameLower.includes(normalizedQuery) || locNameLower.includes(normalizedQuery)) return 60
  if (
    summary.keywords.some((k) => k.toLowerCase().includes(normalizedQuery)) ||
    (localized?.keywords?.some((k) => k.toLowerCase().includes(normalizedQuery)) ?? false)
  ) {
    return 40
  }
  return 20
}

async function resolveCatalogForLocale(locale?: LocaleId): Promise<ToolCatalogDictionary> {
  if (!locale || locale === 'en') {
    return getEnglishToolCatalog()
  }
  return loadToolCatalog(locale)
}

export const localCatalogRepository: CatalogRepository = {
  async getOverview(): Promise<CatalogOverview> {
    return {
      totalTools: ALL_SUMMARIES.length,
      categoryCounts: { ...CATEGORY_COUNTS },
      featuredTools: [...FEATURED_SUMMARIES],
    }
  },

  async getToolDetail(id: string): Promise<ToolDetail | null> {
    const spec = SPEC_BY_ID.get(id)
    return spec ? toDetail(spec) : null
  },

  async getToolsByIds(ids: readonly string[]): Promise<ToolSummary[]> {
    const results: ToolSummary[] = []
    for (const id of ids) {
      const summary = SUMMARY_BY_ID.get(id)
      if (summary) results.push(summary)
    }
    return results
  },

  async listTools(params: ListToolsParams = {}): Promise<CatalogPageResult> {
    const pageSize = Math.max(1, params.pageSize ?? 24)
    const hiddenTools =
      params.hiddenToolIds && params.hiddenToolIds.length > 0
        ? new Set(params.hiddenToolIds)
        : null
    const hiddenCategories =
      params.hiddenCategoryIds && params.hiddenCategoryIds.length > 0
        ? new Set(params.hiddenCategoryIds)
        : null

    let pool: ToolSummary[]
    if (params.ids) {
      pool = []
      for (const id of params.ids) {
        const summary = SUMMARY_BY_ID.get(id)
        if (summary) pool.push(summary)
      }
    } else if (params.category && params.category !== 'all') {
      pool = [...(SUMMARIES_BY_CATEGORY.get(params.category) ?? [])]
    } else {
      pool = [...ALL_SUMMARIES]
    }

    if (hiddenTools || hiddenCategories) {
      pool = pool.filter(
        (tool) =>
          !(hiddenTools && hiddenTools.has(tool.id)) &&
          !(hiddenCategories && hiddenCategories.has(tool.category)),
      )
    }

    const q = params.query?.trim().toLowerCase() ?? ''
    if (q) {
      const localizedCatalog = await resolveCatalogForLocale(params.locale)
      pool = pool.filter((tool) => matchesQuery(tool, q, localizedCatalog))
    }

    const total = pool.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(Math.max(1, Math.floor(params.page ?? 1)), totalPages)
    const start = (page - 1) * pageSize
    const items = pool.slice(start, start + pageSize)

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
    }
  },

  async getRelatedTools(toolId: string, limit = 8): Promise<ToolSummary[]> {
    const spec = SPEC_BY_ID.get(toolId)
    if (!spec || limit <= 0) return []

    const picked: ToolSummary[] = []
    const seen = new Set<string>([toolId])

    // 1. Explicit curated / graph-computed related IDs
    if (spec.relatedIds) {
      for (const relatedId of spec.relatedIds) {
        if (picked.length >= limit) break
        if (seen.has(relatedId)) continue
        const match = SUMMARY_BY_ID.get(relatedId)
        if (match) {
          picked.push(match)
          seen.add(relatedId)
        }
      }
    }

    // 2. Same tool family (for parameterized tool families)
    if (spec.family && picked.length < limit) {
      for (const summary of ALL_SUMMARIES) {
        if (picked.length >= limit) break
        if (seen.has(summary.id)) continue
        if (summary.family === spec.family) {
          picked.push(summary)
          seen.add(summary.id)
        }
      }
    }

    // 3. Rotating neighbors within the same category so large categories cross-link evenly
    if (picked.length < limit) {
      const siblings = SUMMARIES_BY_CATEGORY.get(spec.category) ?? []
      const selfIdx = siblings.findIndex((s) => s.id === toolId)
      const count = siblings.length
      if (count > 1) {
        for (let offset = 1; offset < count && picked.length < limit; offset++) {
          const candidate = siblings[(selfIdx + offset) % count]
          if (!seen.has(candidate.id)) {
            picked.push(candidate)
            seen.add(candidate.id)
          }
        }
      }
    }

    return picked
  },

  async searchTools(params: SearchToolsParams): Promise<ToolSummary[]> {
    const limit = Math.max(1, params.limit ?? 24)
    const hiddenTools =
      params.hiddenToolIds && params.hiddenToolIds.length > 0
        ? new Set(params.hiddenToolIds)
        : null
    const hiddenCategories =
      params.hiddenCategoryIds && params.hiddenCategoryIds.length > 0
        ? new Set(params.hiddenCategoryIds)
        : null

    const isVisible = (tool: ToolSummary) =>
      !(hiddenTools && hiddenTools.has(tool.id)) &&
      !(hiddenCategories && hiddenCategories.has(tool.category))

    const q = params.query.trim().toLowerCase()
    if (!q) {
      return ALL_SUMMARIES.filter(isVisible).slice(0, limit)
    }

    const localizedCatalog = await resolveCatalogForLocale(params.locale)
    return ALL_SUMMARIES.filter(
      (tool) => isVisible(tool) && matchesQuery(tool, q, localizedCatalog),
    )
      .sort(
        (a, b) =>
          scoreMatch(b, q, localizedCatalog) - scoreMatch(a, q, localizedCatalog),
      )
      .slice(0, limit)
  },

  async listGroupedByCategory(): Promise<CategoryToolsGroup[]> {
    return TOOL_CATEGORIES.map((category) => ({
      categoryId: category.id,
      tools: [...(SUMMARIES_BY_CATEGORY.get(category.id) ?? [])],
    }))
  },

  async listIndexableTools(): Promise<ToolSummary[]> {
    return ALL_SUMMARIES.filter((tool) => tool.seo?.indexable !== false)
  },
}
