import { createFileRoute, getRouteApi } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { SAVED_SEO, buildPageHead } from '#/lib/seo'
import { parsePageParam } from '#/tools/catalog/params'

const rootRoute = getRouteApi('__root__')

export const Route = createFileRoute('/saved')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = parsePageParam(search.page)
    return page ? { page } : {}
  },
  head: () => buildPageHead(SAVED_SEO),
  component: SavedPage,
})

function SavedPage() {
  const { overview } = rootRoute.useLoaderData()
  const { page } = Route.useSearch()
  return (
    <CatalogView
      activeCategory="favorites"
      overview={overview}
      currentPage={page ?? 1}
    />
  )
}
