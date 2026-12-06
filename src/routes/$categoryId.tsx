import { Link, createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { buildPageHead, getCategoryMeta } from '#/lib/seo'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'
import { findCategory } from '#/tools/categories'

function parsePageParam(raw: unknown): number | undefined {
  const num = Number(raw)
  if (!Number.isFinite(num) || num <= 1) return undefined
  return Math.floor(num)
}

export const Route = createFileRoute('/$categoryId')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = parsePageParam(search.page)
    return page ? { page } : {}
  },
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ params, deps }) => {
    const category = findCategory(params.categoryId)
    const overview = await catalogRepository.getOverview()
    if (!category) {
      return { overview, initialPage: null }
    }
    const initialPage = await catalogRepository.listTools({
      category: category.id,
      page: deps.page,
      pageSize: DEFAULT_CATALOG_PAGE_SIZE,
    })
    return { overview, initialPage }
  },
  head: ({ params, loaderData }) => {
    const category = findCategory(params.categoryId)
    const tools = loaderData?.initialPage?.items ?? []
    return buildPageHead(getCategoryMeta(category, params.categoryId, tools))
  },
  component: CategoryPage,
})

function CategoryPage() {
  const { categoryId } = Route.useParams()
  const { overview, initialPage } = Route.useLoaderData()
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
