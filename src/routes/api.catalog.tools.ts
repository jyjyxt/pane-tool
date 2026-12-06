import { createFileRoute } from '@tanstack/react-router'
import type { LocaleId } from '#/i18n/types'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  type ListToolsParams,
} from '#/tools/catalog/repository'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { findCategory } from '#/tools/categories'
import type { ToolCategoryId } from '#/tools/types'

function parseLocale(raw: string | null | undefined): LocaleId {
  if (raw === 'zh-CN' || raw === 'ja') return raw
  return 'en'
}

function parseCategory(raw: string | null | undefined): ToolCategoryId | 'all' {
  if (!raw || raw === 'all') return 'all'
  const found = findCategory(raw)
  return found ? found.id : 'all'
}

function parseCategoryList(raw: unknown): ToolCategoryId[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string' && raw.trim()
      ? raw.split(',')
      : []
  const out: ToolCategoryId[] = []
  for (const item of list) {
    if (typeof item !== 'string') continue
    const found = findCategory(item.trim())
    if (found) out.push(found.id)
  }
  return out
}

function parseStringList(raw: unknown, maxLen = 500): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string' && raw.trim()
      ? raw.split(',')
      : []
  const out: string[] = []
  for (const item of list) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (trimmed) out.push(trimmed)
    if (out.length >= maxLen) break
  }
  return out
}

function jsonResponse(payload: unknown, cacheControl: string) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  })
}

export const Route = createFileRoute('/api/catalog/tools')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const sp = url.searchParams
        const params: ListToolsParams = {
          category: parseCategory(sp.get('category')),
          page: Math.max(1, Number(sp.get('page')) || 1),
          pageSize: Math.max(
            1,
            Math.min(100, Number(sp.get('pageSize')) || DEFAULT_CATALOG_PAGE_SIZE),
          ),
          query: sp.get('q') || undefined,
          locale: parseLocale(sp.get('locale')),
          hiddenToolIds: parseStringList(sp.get('hiddenTools')),
          hiddenCategoryIds: parseCategoryList(sp.get('hiddenCategories')),
        }

        const result = await sqliteCatalogRepository.listTools(params)
        const isPublicUnfiltered =
          !params.query &&
          (!params.hiddenToolIds || params.hiddenToolIds.length === 0) &&
          (!params.hiddenCategoryIds || params.hiddenCategoryIds.length === 0)

        return jsonResponse(
          result,
          isPublicUnfiltered
            ? 'public, max-age=60, s-maxage=3600'
            : 'private, max-age=15',
        )
      },
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {}
        try {
          body = (await request.json()) as Record<string, unknown>
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          })
        }

        const hasIds = Array.isArray(body.ids)
        const params: ListToolsParams = {
          category: parseCategory(
            typeof body.category === 'string' ? body.category : undefined,
          ),
          ids: hasIds ? parseStringList(body.ids, 500) : undefined,
          page: Math.max(1, Number(body.page) || 1),
          pageSize: Math.max(
            1,
            Math.min(100, Number(body.pageSize) || DEFAULT_CATALOG_PAGE_SIZE),
          ),
          query: typeof body.query === 'string' ? body.query : undefined,
          locale: parseLocale(
            typeof body.locale === 'string' ? body.locale : undefined,
          ),
          hiddenToolIds: parseStringList(body.hiddenToolIds, 1000),
          hiddenCategoryIds: parseCategoryList(body.hiddenCategoryIds),
        }

        const result = await sqliteCatalogRepository.listTools(params)
        return jsonResponse(result, 'no-store')
      },
    },
  },
})
