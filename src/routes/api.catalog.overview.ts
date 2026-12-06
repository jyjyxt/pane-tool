import { createFileRoute } from '@tanstack/react-router'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'

export const Route = createFileRoute('/api/catalog/overview')({
  server: {
    handlers: {
      GET: async () => {
        const overview = await sqliteCatalogRepository.getOverview()
        return new Response(JSON.stringify(overview), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=60, s-maxage=3600',
          },
        })
      },
    },
  },
})
