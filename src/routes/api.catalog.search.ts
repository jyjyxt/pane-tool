import { createFileRoute } from '@tanstack/react-router'
import { parseCategoryList, parseStringList } from '#/tools/catalog/params'
import { DEFAULT_SEARCH_LIMIT } from '#/tools/catalog/repository'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'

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
        const hiddenToolIds = parseStringList(sp.get('hiddenTools'))
        const hiddenCategoryIds = parseCategoryList(sp.get('hiddenCategories'))

        const items = await sqliteCatalogRepository.searchTools({
          query,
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
