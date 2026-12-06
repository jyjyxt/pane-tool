import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { buildPageHead, getHomeMeta } from '#/lib/seo'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'

function parsePageParam(raw: unknown): number | undefined {
  const num = Number(raw)
  if (!Number.isFinite(num) || num <= 1) return undefined
  return Math.floor(num)
}

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = parsePageParam(search.page)
    return page ? { page } : {}
  },
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ deps }) => {
    const [overview, initialPage] = await Promise.all([
      catalogRepository.getOverview(),
      catalogRepository.listTools({
        category: 'all',
        page: deps.page,
        pageSize: DEFAULT_CATALOG_PAGE_SIZE,
      }),
    ])
    return { overview, initialPage }
  },
  head: () => buildPageHead(getHomeMeta()),
  component: CatalogPage,
})

function CatalogPage() {
  const { overview, initialPage } = Route.useLoaderData()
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
