import { createFileRoute, getRouteApi } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { buildPageHead, getHomeMeta } from '#/lib/seo'
import { parsePageParam } from '#/tools/catalog/params'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'

const rootRoute = getRouteApi('__root__')

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = parsePageParam(search.page)
    return page ? { page } : {}
  },
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ deps }) => ({
    initialPage: await catalogRepository.listTools({
      category: 'all',
      page: deps.page,
      pageSize: DEFAULT_CATALOG_PAGE_SIZE,
    }),
  }),
  head: ({ loaderData }) =>
    buildPageHead(
      getHomeMeta(
        loaderData?.initialPage?.total,
        loaderData?.initialPage?.page ?? 1,
      ),
    ),
  component: CatalogPage,
})

function CatalogPage() {
  const { overview } = rootRoute.useLoaderData()
  const { initialPage } = Route.useLoaderData()
  const { page } = Route.useSearch()
  return (
    <CatalogView
      activeCategory="all"
      overview={overview}
      initialPage={initialPage}
      currentPage={page ?? 1}
    />
  )
}
