import { Link, createFileRoute, getRouteApi, notFound } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { SITE_NAME, buildPageHead, getHomeMeta, getNotFoundMeta } from '#/lib/seo'
import { parsePageParam } from '#/tools/catalog/params'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'

const rootRoute = getRouteApi('__root__')

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => ({
    page: parsePageParam(search.page),
  }),
  loaderDeps: ({ search }) => ({ page: parsePageParam(search.page) ?? 1 }),
  loader: async ({ deps }) => {
    const initialPage = await catalogRepository.listTools({
      category: 'all',
      page: deps.page,
      pageSize: DEFAULT_CATALOG_PAGE_SIZE,
    })
    if (deps.page > 1 && deps.page > initialPage.totalPages) {
      throw notFound({
        data: { page: deps.page, totalPages: initialPage.totalPages },
      })
    }
    return { initialPage }
  },
  head: ({ loaderData }) => {
    const initialPage = loaderData?.initialPage
    if (!initialPage) {
      return buildPageHead(
        getNotFoundMeta(
          `Page Not Found | ${SITE_NAME}`,
          `The requested catalog page does not exist on ${SITE_NAME}. Browse all local-first browser tools from page 1.`,
        ),
      )
    }
    return buildPageHead(
      getHomeMeta(
        initialPage.total,
        initialPage.page,
        initialPage.items,
        initialPage.pageSize,
      ),
    )
  },
  notFoundComponent: CatalogPageNotFound,
  component: CatalogPage,
})

function CatalogPageNotFound() {
  const { messages } = useI18n()

  return (
    <ToolPanel
      eyebrow={messages.workspace.notFoundEyebrow}
      title="Page Not Found"
      headingLevel="h1"
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        The requested catalog page number is out of range. Return to page 1 to browse all
        tools.
      </p>
      <div className="mt-4">
        <Link
          to="/"
          className="pt-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs"
        >
          {messages.common.backToCatalog}
        </Link>
      </div>
    </ToolPanel>
  )
}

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
