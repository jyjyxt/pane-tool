import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { SAVED_SEO, buildPageHead } from '#/lib/seo'
import { catalogRepository } from '#/tools/catalog/repository'

function parsePageParam(raw: unknown): number | undefined {
  const num = Number(raw)
  if (!Number.isFinite(num) || num <= 1) return undefined
  return Math.floor(num)
}

export const Route = createFileRoute('/saved')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = parsePageParam(search.page)
    return page ? { page } : {}
  },
  loader: async () => ({
    overview: await catalogRepository.getOverview(),
  }),
  head: () => buildPageHead(SAVED_SEO),
  component: SavedPage,
})

function SavedPage() {
  const { overview } = Route.useLoaderData()
  const { page } = Route.useSearch()
  return (
    <CatalogView
      activeCategory="favorites"
      overview={overview}
      currentPage={page ?? 1}
    />
  )
}
