import { createFileRoute } from '@tanstack/react-router'
import { DEFAULT_RELATED_LIMIT } from '#/tools/catalog/repository'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'

export const Route = createFileRoute('/api/catalog/tools/$toolId')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const url = new URL(request.url)
        const relatedLimit = Math.max(
          0,
          Math.min(24, Number(url.searchParams.get('relatedLimit')) || DEFAULT_RELATED_LIMIT),
        )
        const data = await sqliteCatalogRepository.getToolPageData(
          params.toolId,
          relatedLimit,
        )
        return new Response(JSON.stringify(data), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': data.tool
              ? 'public, max-age=60, s-maxage=3600'
              : 'public, max-age=15',
          },
        })
      },
    },
  },
})
