import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { LocaleId, LocalizedTool } from '#/i18n/types'
import { TOOL_CATEGORIES } from '#/tools/categories'
import type { LocalizedToolGuide } from '#/tools/guides/types'
import type {
  CatalogOverview,
  CatalogPageResult,
  IndexableToolRef,
  ToolCategoryId,
  ToolDetail,
  ToolIconName,
  ToolPageData,
  ToolSeoConfig,
  ToolSummary,
} from '#/tools/types'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  DEFAULT_RELATED_LIMIT,
  DEFAULT_SEARCH_LIMIT,
} from './repository'
import { parseToolCodeQuery } from './codeQuery'
import type {
  CategoryToolsWithGuidesGroup,
  ListToolsParams,
  SearchToolsParams,
  ServerCatalogRepository,
} from './repository'

interface RawToolRow {
  id: string
  seq: number
  code: string
  name: string
  short_name: string
  description: string
  category: string
  family: string | null
  keywords_json?: string
  icon_name: string
  featured: number
  engine_id?: string
  engine_config_json?: string | null
  related_ids_json?: string | null
  seo_json: string | null
  translations_json: string
}

const SUMMARY_COLUMNS = `
  id, seq, code, name, short_name, description, category, family,
  icon_name, featured, seo_json, translations_json
`

const DETAIL_COLUMNS = `
  id, seq, code, name, short_name, description, category, family,
  keywords_json, icon_name, featured, engine_id, engine_config_json,
  related_ids_json, seo_json, translations_json
`

const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/

let cachedDb: DatabaseSync | null = null
let cachedDbPath = ''
let cachedDbMtime = 0
let cachedOverview: CatalogOverview | null = null
let cachedCodeSet: Set<string> | null = null

function resolveCatalogDbPath(): string {
  if (process.env.CATALOG_DB_PATH) {
    return path.resolve(process.env.CATALOG_DB_PATH)
  }
  return path.resolve(process.cwd(), 'dist/data/catalog.db')
}

const IS_PRODUCTION = process.env.NODE_ENV === 'production'

function getDb(): DatabaseSync {
  const dbPath = resolveCatalogDbPath()

  // In production, each release restarts the Node process in a fresh directory,
  // so avoid synchronous fs.existsSync + fs.statSync on every single query.
  if (IS_PRODUCTION && cachedDb && cachedDbPath === dbPath) {
    return cachedDb
  }

  if (!existsSync(dbPath)) {
    throw new Error(
      `Catalog database not found at ${dbPath}. Run "pnpm build:catalog" first.`,
    )
  }

  const mtime = statSync(dbPath).mtimeMs
  if (cachedDb && cachedDbPath === dbPath && cachedDbMtime === mtime) {
    return cachedDb
  }

  if (cachedDb) {
    try {
      cachedDb.close()
    } catch {
      // ignore close errors
    }
  }

  const db = new DatabaseSync(dbPath, { readOnly: true })
  db.exec('PRAGMA mmap_size = 67108864; PRAGMA cache_size = -16000; PRAGMA temp_store = MEMORY;')
  cachedDb = db
  cachedDbPath = dbPath
  cachedDbMtime = mtime
  cachedOverview = null
  cachedCodeSet = null
  return db
}

function getValidCodeSet(db: DatabaseSync): Set<string> {
  if (cachedCodeSet) return cachedCodeSet
  const rows = db.prepare('SELECT code FROM tools').all() as Array<{ code: string }>
  cachedCodeSet = new Set(rows.map((r) => r.code))
  return cachedCodeSet
}

function mapSummaryRow(row: RawToolRow): ToolSummary {
  const seo = row.seo_json ? (JSON.parse(row.seo_json) as ToolSeoConfig) : undefined
  const i18n = JSON.parse(row.translations_json) as Partial<
    Record<LocaleId, LocalizedTool>
  >
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.short_name,
    description: row.description,
    category: row.category as ToolCategoryId,
    ...(row.family ? { family: row.family } : {}),
    iconName: row.icon_name as ToolIconName,
    ...(row.featured ? { featured: true } : {}),
    ...(seo ? { seo } : {}),
    i18n,
  }
}

function mapDetailRow(row: RawToolRow): ToolDetail {
  const summary = mapSummaryRow(row)
  const keywords = row.keywords_json ? (JSON.parse(row.keywords_json) as string[]) : []
  const engineConfig = row.engine_config_json
    ? (JSON.parse(row.engine_config_json) as Record<string, unknown>)
    : undefined
  const relatedIds = row.related_ids_json
    ? (JSON.parse(row.related_ids_json) as string[])
    : undefined

  return {
    ...summary,
    keywords,
    engineId: row.engine_id || row.id,
    ...(engineConfig ? { engineConfig } : {}),
    ...(relatedIds ? { relatedIds } : {}),
  }
}

function buildFtsMatchQuery(rawQuery: string): string | null {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .replace(/["'*():^]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 0)

  if (tokens.length === 0) return null
  return tokens.map((token) => `"${token}"*`).join(' AND ')
}

function buildLikeClauses(rawQuery: string, column: string): {
  sql: string[]
  params: string[]
} {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0)
  const sql: string[] = []
  const params: string[] = []
  for (const token of tokens) {
    sql.push(`${column} LIKE ?`)
    params.push(`%${token.replace(/[%_]/g, '')}%`)
  }
  return { sql, params }
}

function appendVisibilityClauses(
  clauses: string[],
  params: Array<string | number>,
  alias: string,
  hiddenCategoryIds?: readonly ToolCategoryId[],
  hiddenToolIds?: readonly string[],
) {
  if (hiddenCategoryIds && hiddenCategoryIds.length > 0) {
    const placeholders = hiddenCategoryIds.map(() => '?').join(', ')
    clauses.push(`${alias}category NOT IN (${placeholders})`)
    params.push(...hiddenCategoryIds)
  }
  if (hiddenToolIds && hiddenToolIds.length > 0) {
    const placeholders = hiddenToolIds.map(() => '?').join(', ')
    clauses.push(`${alias}id NOT IN (${placeholders})`)
    params.push(...hiddenToolIds)
  }
}

function getOverviewSync(): CatalogOverview {
  const db = getDb()
  if (cachedOverview) return cachedOverview
  const row = db
    .prepare('SELECT value FROM meta WHERE key = ?')
    .get('overview_json') as { value: string } | undefined
  if (!row) {
    throw new Error('Catalog database missing precomputed overview_json')
  }
  cachedOverview = JSON.parse(row.value) as CatalogOverview
  return cachedOverview
}

function getToolsByIdsSync(ids: readonly string[]): ToolSummary[] {
  if (ids.length === 0) return []
  const db = getDb()
  const uniqueIds = Array.from(new Set(ids))
  const placeholders = uniqueIds.map(() => '?').join(', ')
  const rows = db
    .prepare(`SELECT ${SUMMARY_COLUMNS} FROM tools WHERE id IN (${placeholders})`)
    .all(...uniqueIds) as unknown as RawToolRow[]

  const byId = new Map<string, ToolSummary>()
  for (const row of rows) {
    byId.set(row.id, mapSummaryRow(row))
  }

  const ordered: ToolSummary[] = []
  for (const id of ids) {
    const item = byId.get(id)
    if (item) ordered.push(item)
  }
  return ordered
}

function getRelatedToolsSync(
  toolId: string,
  limit = DEFAULT_RELATED_LIMIT,
): ToolSummary[] {
  const db = getDb()
  const current = db
    .prepare(
      'SELECT id, seq, category, family, related_ids_json FROM tools WHERE id = ?',
    )
    .get(toolId) as
    | {
        id: string
        seq: number
        category: string
        family: string | null
        related_ids_json: string | null
      }
    | undefined

  if (!current) return []

  const results: ToolSummary[] = []
  const seen = new Set<string>([toolId])

  const pushSummary = (summary: ToolSummary) => {
    if (seen.has(summary.id) || results.length >= limit) return
    seen.add(summary.id)
    results.push(summary)
  }

  // 1. Explicit curated related IDs
  if (current.related_ids_json) {
    const explicitIds = JSON.parse(current.related_ids_json) as string[]
    for (const item of getToolsByIdsSync(explicitIds)) {
      pushSummary(item)
    }
  }

  // 2. Same family variants
  if (results.length < limit && current.family) {
    const familyRows = db
      .prepare(
        `SELECT ${SUMMARY_COLUMNS} FROM tools
         WHERE family = ? AND id != ?
         ORDER BY ABS(seq - ?), seq
         LIMIT ?`,
      )
      .all(current.family, toolId, current.seq, limit) as unknown as RawToolRow[]
    for (const row of familyRows) {
      pushSummary(mapSummaryRow(row))
    }
  }

  // 3. Bidirectional circular category neighbors so flagship tools at the start
  //    of each category receive just as many incoming links as middle/end tools.
  if (results.length < limit) {
    const needed = limit - results.length
    const afterTarget = Math.ceil(needed / 2)
    const beforeTarget = needed - afterTarget
    const fetchSlack = seen.size + 4

    const afterRows = db
      .prepare(
        `SELECT ${SUMMARY_COLUMNS} FROM tools
         WHERE category = ? AND seq > ?
         ORDER BY seq ASC
         LIMIT ?`,
      )
      .all(current.category, current.seq, afterTarget + fetchSlack) as unknown as RawToolRow[]
    let afterAdded = 0
    for (const row of afterRows) {
      if (afterAdded >= afterTarget) break
      const summary = mapSummaryRow(row)
      if (!seen.has(summary.id) && results.length < limit) {
        pushSummary(summary)
        afterAdded++
      }
    }
    if (afterAdded < afterTarget && results.length < limit) {
      const wrapAfterRows = db
        .prepare(
          `SELECT ${SUMMARY_COLUMNS} FROM tools
           WHERE category = ? AND seq < ?
           ORDER BY seq ASC
           LIMIT ?`,
        )
        .all(current.category, current.seq, afterTarget - afterAdded + fetchSlack) as unknown as RawToolRow[]
      for (const row of wrapAfterRows) {
        if (afterAdded >= afterTarget) break
        const summary = mapSummaryRow(row)
        if (!seen.has(summary.id) && results.length < limit) {
          pushSummary(summary)
          afterAdded++
        }
      }
    }

    const beforeRows = db
      .prepare(
        `SELECT ${SUMMARY_COLUMNS} FROM tools
         WHERE category = ? AND seq < ?
         ORDER BY seq DESC
         LIMIT ?`,
      )
      .all(current.category, current.seq, beforeTarget + fetchSlack) as unknown as RawToolRow[]
    let beforeAdded = 0
    for (const row of beforeRows) {
      if (beforeAdded >= beforeTarget) break
      const summary = mapSummaryRow(row)
      if (!seen.has(summary.id) && results.length < limit) {
        pushSummary(summary)
        beforeAdded++
      }
    }
    if (beforeAdded < beforeTarget && results.length < limit) {
      const wrapBeforeRows = db
        .prepare(
          `SELECT ${SUMMARY_COLUMNS} FROM tools
           WHERE category = ? AND seq > ?
           ORDER BY seq DESC
           LIMIT ?`,
        )
        .all(current.category, current.seq, beforeTarget - beforeAdded + fetchSlack) as unknown as RawToolRow[]
      for (const row of wrapBeforeRows) {
        if (beforeAdded >= beforeTarget) break
        const summary = mapSummaryRow(row)
        if (!seen.has(summary.id) && results.length < limit) {
          pushSummary(summary)
          beforeAdded++
        }
      }
    }
  }

  return results
}

function listToolsSync(params: ListToolsParams = {}): CatalogPageResult {
  const db = getDb()
  const rawPageSize = Number(params.pageSize)
  const pageSize = Number.isFinite(rawPageSize)
    ? Math.max(1, Math.min(100, Math.floor(rawPageSize)))
    : DEFAULT_CATALOG_PAGE_SIZE
  const rawPage = Number(params.page)
  const requestedPage =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
  const rawQuery = params.query?.trim() || ''

  // Saved / explicit ID subset mode (preserves exact requested ID order)
  if (params.ids) {
    if (params.ids.length === 0) {
      return { items: [], total: 0, page: 1, pageSize, totalPages: 1 }
    }
    const uniqueIds = Array.from(new Set(params.ids))
    const placeholders = uniqueIds.map(() => '?').join(', ')
    const clauses: string[] = [`id IN (${placeholders})`]
    const sqlParams: Array<string | number> = [...uniqueIds]

    if (params.category && params.category !== 'all') {
      clauses.push('category = ?')
      sqlParams.push(params.category)
    }
    appendVisibilityClauses(
      clauses,
      sqlParams,
      '',
      params.hiddenCategoryIds,
      params.hiddenToolIds,
    )
    if (rawQuery) {
      const like = buildLikeClauses(rawQuery, 'search_blob')
      clauses.push(...like.sql)
      sqlParams.push(...like.params)
    }

    const rows = db
      .prepare(`SELECT ${SUMMARY_COLUMNS} FROM tools WHERE ${clauses.join(' AND ')}`)
      .all(...sqlParams) as unknown as RawToolRow[]

    const byId = new Map<string, ToolSummary>()
    for (const row of rows) {
      byId.set(row.id, mapSummaryRow(row))
    }

    const items: ToolSummary[] = []
    for (const id of params.ids) {
      const item = byId.get(id)
      if (item) items.push(item)
    }

    const total = items.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(requestedPage, totalPages)
    const start = (page - 1) * pageSize
    return {
      items: items.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    }
  }

  // Query mode: FTS5 for Latin queries, LIKE on search_blob for CJK or FTS fallback
  if (rawQuery) {
    const rawCodeQuery = parseToolCodeQuery(rawQuery)
    const matchedCodeQuery =
      rawCodeQuery && getValidCodeSet(db).has(rawCodeQuery.canonical)
        ? rawCodeQuery
        : null

    const useFtsFirst = !CJK_REGEX.test(rawQuery)
    if (useFtsFirst) {
      const ftsQuery = buildFtsMatchQuery(rawQuery)
      if (ftsQuery) {
        const clauses = ['tools_fts MATCH ?']
        const sqlParams: Array<string | number> = [ftsQuery]

        if (params.category && params.category !== 'all') {
          clauses.push('t.category = ?')
          sqlParams.push(params.category)
        }
        appendVisibilityClauses(
          clauses,
          sqlParams,
          't.',
          params.hiddenCategoryIds,
          params.hiddenToolIds,
        )

        const whereSql = clauses.join(' AND ')
        const countRow = db
          .prepare(
            `SELECT COUNT(*) AS cnt
             FROM tools_fts
             JOIN tools t ON t.id = tools_fts.tool_id
             WHERE ${whereSql}`,
          )
          .get(...sqlParams) as { cnt: number }

        if (countRow.cnt > 0) {
          const total = countRow.cnt
          const totalPages = Math.max(1, Math.ceil(total / pageSize))
          const page = Math.min(requestedPage, totalPages)
          const offset = (page - 1) * pageSize

          let orderByPrefix = ''
          const orderParams: Array<string | number> = []
          if (matchedCodeQuery) {
            if (matchedCodeQuery.isExplicit) {
              orderByPrefix = 'CASE WHEN t.code = ? THEN 0 ELSE 1 END, '
              orderParams.push(matchedCodeQuery.canonical)
            } else {
              orderByPrefix = `CASE
                WHEN ' ' || lower(t.name) || ' ' LIKE ? THEN 0
                WHEN t.code = ? THEN 1
                WHEN replace(lower(t.code), '-', '') NOT LIKE ? THEN 2
                ELSE 3
              END, `
              orderParams.push(
                `% ${matchedCodeQuery.compactLower} %`,
                matchedCodeQuery.canonical,
                `${matchedCodeQuery.compactLower}%`,
              )
            }
          }

          const rows = db
            .prepare(
              `SELECT t.id, t.seq, t.code, t.name, t.short_name, t.description,
                      t.category, t.family, t.icon_name,
                      t.featured, t.seo_json, t.translations_json
               FROM tools_fts
               JOIN tools t ON t.id = tools_fts.tool_id
               WHERE ${whereSql}
               ORDER BY ${orderByPrefix}bm25(tools_fts, 0, 0, 5.0, 8.0, 6.0, 2.0, 4.0, 8.0, 6.0, 2.0, 4.0, 8.0, 6.0, 2.0, 4.0), t.featured DESC, t.seq ASC
               LIMIT ? OFFSET ?`,
            )
            .all(...sqlParams, ...orderParams, pageSize, offset) as unknown as RawToolRow[]

          return {
            items: rows.map(mapSummaryRow),
            total,
            page,
            pageSize,
            totalPages,
          }
        }
      }
    }

    // CJK or substring fallback via search_blob
    const clauses: string[] = []
    const sqlParams: Array<string | number> = []

    if (params.category && params.category !== 'all') {
      clauses.push('category = ?')
      sqlParams.push(params.category)
    }
    appendVisibilityClauses(
      clauses,
      sqlParams,
      '',
      params.hiddenCategoryIds,
      params.hiddenToolIds,
    )

    const like = buildLikeClauses(rawQuery, 'search_blob')
    clauses.push(...like.sql)
    sqlParams.push(...like.params)

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
    const countRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM tools ${whereSql}`)
      .get(...sqlParams) as { cnt: number }
    const total = countRow.cnt
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(requestedPage, totalPages)
    const offset = (page - 1) * pageSize

    const lowerQ = rawQuery.toLowerCase()
    const canonicalCode = matchedCodeQuery?.canonical ?? ''
    const rows = db
      .prepare(
        `SELECT ${SUMMARY_COLUMNS} FROM tools ${whereSql}
         ORDER BY
           CASE
             WHEN lower(id) = ? OR lower(code) = ? OR code = ? THEN 0
             WHEN lower(name) LIKE ? THEN 1
             ELSE 2
           END,
           featured DESC,
           seq ASC
         LIMIT ? OFFSET ?`,
      )
      .all(
        ...sqlParams,
        lowerQ,
        lowerQ,
        canonicalCode,
        `%${lowerQ}%`,
        pageSize,
        offset,
      ) as unknown as RawToolRow[]

    return {
      items: rows.map(mapSummaryRow),
      total,
      page,
      pageSize,
      totalPages,
    }
  }

  // Standard indexed browse mode (O(log N) via idx_tools_category_seq / PRIMARY)
  const clauses: string[] = []
  const sqlParams: Array<string | number> = []

  if (params.category && params.category !== 'all') {
    clauses.push('category = ?')
    sqlParams.push(params.category)
  }
  appendVisibilityClauses(
    clauses,
    sqlParams,
    '',
    params.hiddenCategoryIds,
    params.hiddenToolIds,
  )

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM tools ${whereSql}`)
    .get(...sqlParams) as { cnt: number }
  const total = countRow.cnt
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(requestedPage, totalPages)
  const offset = (page - 1) * pageSize

  const rows = db
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM tools ${whereSql}
       ORDER BY seq ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...sqlParams, pageSize, offset) as unknown as RawToolRow[]

  return {
    items: rows.map(mapSummaryRow),
    total,
    page,
    pageSize,
    totalPages,
  }
}

export const sqliteCatalogRepository: ServerCatalogRepository = {
  async getOverview(): Promise<CatalogOverview> {
    return getOverviewSync()
  },

  async getToolPageData(
    id: string,
    relatedLimit = DEFAULT_RELATED_LIMIT,
  ): Promise<ToolPageData> {
    const db = getDb()
    const row = db
      .prepare(`SELECT ${DETAIL_COLUMNS} FROM tools WHERE id = ?`)
      .get(id) as unknown as RawToolRow | undefined

    if (!row) {
      return { tool: null, relatedTools: [], guideEntry: undefined }
    }

    const tool = mapDetailRow(row)
    const relatedTools = getRelatedToolsSync(tool.id, relatedLimit)
    const guideRow = db
      .prepare('SELECT guide_json FROM tool_guides WHERE tool_id = ?')
      .get(tool.id) as { guide_json: string } | undefined
    const guideEntry = guideRow
      ? (JSON.parse(guideRow.guide_json) as LocalizedToolGuide)
      : undefined

    return { tool, relatedTools, guideEntry }
  },

  async listTools(params: ListToolsParams = {}): Promise<CatalogPageResult> {
    return listToolsSync(params)
  },

  async searchTools(params: SearchToolsParams): Promise<ToolSummary[]> {
    const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? DEFAULT_SEARCH_LIMIT)))
    const page = listToolsSync({
      query: params.query,
      ids: params.ids,
      page: 1,
      pageSize: limit,
      hiddenToolIds: params.hiddenToolIds,
      hiddenCategoryIds: params.hiddenCategoryIds,
    })
    return page.items
  },

  async listAllIndexableToolsWithGuides(): Promise<CategoryToolsWithGuidesGroup[]> {
    const db = getDb()
    const rows = db
      .prepare(
        `SELECT t.id, t.seq, t.code, t.name, t.short_name, t.description, t.category,
                t.family, t.icon_name, t.featured, t.seo_json, t.translations_json,
                g.guide_json
         FROM tools t
         LEFT JOIN tool_guides g ON g.tool_id = t.id
         WHERE t.indexable = 1
         ORDER BY t.featured DESC, t.seq ASC`,
      )
      .all() as unknown as Array<RawToolRow & { guide_json: string | null }>

    const byCategory = new Map<ToolCategoryId, CategoryToolsWithGuidesGroup['tools']>()
    for (const category of TOOL_CATEGORIES) {
      byCategory.set(category.id, [])
    }

    for (const row of rows) {
      const summary = mapSummaryRow(row)
      const parsedGuide = row.guide_json
        ? (JSON.parse(row.guide_json) as LocalizedToolGuide).en
        : undefined
      byCategory.get(summary.category)?.push({
        ...summary,
        guide: parsedGuide,
      })
    }

    return TOOL_CATEGORIES.map((category) => ({
      categoryId: category.id,
      tools: byCategory.get(category.id) ?? [],
    }))
  },

  async getCatalogLastModified(): Promise<string> {
    const db = getDb()
    const row = db
      .prepare('SELECT value FROM meta WHERE key = ?')
      .get('catalog_lastmod') as { value: string } | undefined
    if (row?.value && /^\d{4}-\d{2}-\d{2}$/.test(row.value)) {
      return row.value
    }
    const timestamp = cachedDbMtime > 0 ? cachedDbMtime : Date.now()
    return new Date(timestamp).toISOString().slice(0, 10)
  },

  async listIndexableToolRefs(
    category?: ToolCategoryId,
  ): Promise<IndexableToolRef[]> {
    const db = getDb()
    if (category) {
      return db
        .prepare(
          'SELECT id, category, lastmod FROM tools WHERE indexable = 1 AND category = ? ORDER BY seq ASC',
        )
        .all(category) as unknown as IndexableToolRef[]
    }
    return db
      .prepare(
        'SELECT id, category, lastmod FROM tools WHERE indexable = 1 ORDER BY seq ASC',
      )
      .all() as unknown as IndexableToolRef[]
  },

  async getCategoryLastModifiedMap(): Promise<Partial<Record<ToolCategoryId, string>>> {
    const db = getDb()
    const rows = db
      .prepare(
        'SELECT category, MAX(lastmod) AS lastmod FROM tools WHERE indexable = 1 AND lastmod IS NOT NULL GROUP BY category',
      )
      .all() as unknown as Array<{ category: ToolCategoryId; lastmod: string | null }>
    const map: Partial<Record<ToolCategoryId, string>> = {}
    for (const row of rows) {
      if (row.lastmod && /^\d{4}-\d{2}-\d{2}$/.test(row.lastmod)) {
        map[row.category] = row.lastmod
      }
    }
    return map
  },
}
