import { Link, createFileRoute, getRouteApi, notFound } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { SITE_NAME, buildPageHead, getCategoryMeta, getNotFoundMeta } from '#/lib/seo'
import { parsePageParam } from '#/tools/catalog/params'
import {
  CATEGORY_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'
import { findCategory } from '#/tools/categories'

const rootRoute = getRouteApi('__root__')

export const Route = createFileRoute('/$categoryId')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => ({
    page: parsePageParam(search.page),
  }),
  loaderDeps: ({ search }) => ({ page: parsePageParam(search.page) ?? 1 }),
  loader: async ({ params, deps }) => {
    const category = findCategory(params.categoryId)
    if (!category) {
      throw notFound({ data: { categoryId: params.categoryId } })
    }
    const initialPage = await catalogRepository.listTools({
      category: category.id,
      page: deps.page,
      pageSize: CATEGORY_CATALOG_PAGE_SIZE,
    })
    if (deps.page > 1 && deps.page > initialPage.totalPages) {
      throw notFound({
        data: {
          categoryId: params.categoryId,
          page: deps.page,
          totalPages: initialPage.totalPages,
        },
      })
    }
    return { initialPage }
  },
  head: ({ params, loaderData }) => {
    const category = findCategory(params.categoryId)
    if (!category) {
      return buildPageHead(getCategoryMeta(undefined, params.categoryId))
    }
    const initialPage = loaderData?.initialPage
    if (!initialPage) {
      return buildPageHead(
        getNotFoundMeta(
          `Page Not Found | ${SITE_NAME}`,
          `The requested page for ${category.name} does not exist on ${SITE_NAME}.`,
        ),
      )
    }
    return buildPageHead(
      getCategoryMeta(
        category,
        params.categoryId,
        initialPage.items,
        initialPage.page,
        initialPage.pageSize,
      ),
    )
  },
  notFoundComponent: CategoryNotFound,
  component: CategoryPage,
})

function CategoryNotFound({ data }: { data?: unknown }) {
  const { messages } = useI18n()
  const record =
    data && typeof data === 'object' ? (data as Record<string, unknown>) : null
  const categoryId = typeof record?.categoryId === 'string' ? record.categoryId : ''
  const isOutOfRangePage = typeof record?.page === 'number'

  return (
    <ToolPanel
      eyebrow={messages.workspace.notFoundEyebrow}
      title={isOutOfRangePage ? 'Page Not Found' : messages.workspace.categoryNotFoundTitle}
      headingLevel="h1"
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        {isOutOfRangePage
          ? `The requested page number for /${categoryId} is out of range.`
          : messages.workspace.categoryNotFoundMessage(categoryId)}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isOutOfRangePage && categoryId ? (
          <Link
            to="/$categoryId"
            params={{ categoryId }}
            className="pt-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs"
          >
            Back to Page 1
          </Link>
        ) : null}
        <Link
          to="/"
          className={`${isOutOfRangePage ? 'pt-btn-secondary' : 'pt-btn-primary'} inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs`}
        >
          {messages.common.backToCatalog}
        </Link>
      </div>
    </ToolPanel>
  )
}

function CategoryPage() {
  const { categoryId } = Route.useParams()
  const { overview } = rootRoute.useLoaderData()
  const { initialPage } = Route.useLoaderData()
  const { page } = Route.useSearch()
  const { messages } = useI18n()
  const category = findCategory(categoryId)

  if (!category || !initialPage) {
    return (
      <ToolPanel
        eyebrow={messages.workspace.notFoundEyebrow}
        title={messages.workspace.categoryNotFoundTitle}
        headingLevel="h1"
      >
        <p className="text-sm text-[var(--pt-ink-soft)]">
          {messages.workspace.categoryNotFoundMessage(categoryId)}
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

  return (
    <CatalogView
      activeCategory={category.id}
      overview={overview}
      initialPage={initialPage}
      currentPage={page ?? 1}
    />
  )
}
