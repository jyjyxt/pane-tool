import { Link, createFileRoute, getRouteApi, notFound } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { buildPageHead, getCategoryMeta } from '#/lib/seo'
import { parsePageParam } from '#/tools/catalog/params'
import {
  CATEGORY_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'
import { findCategory } from '#/tools/categories'

const rootRoute = getRouteApi('__root__')

export const Route = createFileRoute('/$categoryId')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = parsePageParam(search.page)
    return page ? { page } : {}
  },
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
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
    return { initialPage }
  },
  head: ({ params, loaderData }) => {
    const category = findCategory(params.categoryId)
    const tools = loaderData?.initialPage?.items ?? []
    const page = loaderData?.initialPage?.page ?? 1
    return buildPageHead(getCategoryMeta(category, params.categoryId, tools, page))
  },
  notFoundComponent: CategoryNotFound,
  component: CategoryPage,
})

function CategoryNotFound({ data }: { data?: unknown }) {
  const { messages } = useI18n()
  const categoryId =
    data &&
    typeof data === 'object' &&
    'categoryId' in data &&
    typeof data.categoryId === 'string'
      ? data.categoryId
      : ''

  return (
    <ToolPanel
      eyebrow={messages.workspace.notFoundEyebrow}
      title={messages.workspace.categoryNotFoundTitle}
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        {messages.workspace.categoryNotFoundMessage(categoryId)}
      </p>
      <div className="mt-4">
        <Link to="/">
          <ToolButton variant="primary">{messages.common.backToCatalog}</ToolButton>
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
      >
        <p className="text-sm text-[var(--pt-ink-soft)]">
          {messages.workspace.categoryNotFoundMessage(categoryId)}
        </p>
        <div className="mt-4">
          <Link to="/">
            <ToolButton variant="primary">{messages.common.backToCatalog}</ToolButton>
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
