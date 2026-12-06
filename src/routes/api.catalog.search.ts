import { createFileRoute } from '@tanstack/react-router'
import type { LocaleId } from '#/i18n/types'
import { DEFAULT_SEARCH_LIMIT } from '#/tools/catalog/repository'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { findCategory } from '#/tools/categories'
import type { ToolCategoryId } from '#/tools/types'

function parseLocale(raw: string | null): LocaleId {
  if (raw === 'zh-CN' || raw === 'ja') return raw
  return 'en'
}

export const Route = createFileRoute('/api/catalog/search')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const sp = url.searchParams
        const query = sp.get('q') || ''
        const limit = Math.max(
          1,
          Math.min(50, Number(sp.get('limit')) || DEFAULT_SEARCH_LIMIT),
        )
        const hiddenToolIds = (sp.get('hiddenTools') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
        const hiddenCategoryIds: ToolCategoryId[] = []
        for (const rawCat of (sp.get('hiddenCategories') || '').split(',')) {
          const found = findCategory(rawCat.trim())
          if (found) hiddenCategoryIds.push(found.id)
        }

        const items = await sqliteCatalogRepository.searchTools({
          query,
          locale: parseLocale(sp.get('locale')),
          limit,
          hiddenToolIds,
          hiddenCategoryIds,
        })

        return new Response(JSON.stringify(items), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=15',
          },
        })
      },
    },
  },
})
