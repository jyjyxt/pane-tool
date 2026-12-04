import { Link, createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { findCategory } from '#/tools/categories'

export const Route = createFileRoute('/$categoryId')({
  head: ({ params }) => {
    const category = findCategory(params.categoryId)
    return {
      meta: [
        {
          title: category
            ? `${category.name} — PaneTool`
            : 'Category Not Found — PaneTool',
        },
        ...(category
          ? [
              {
                name: 'description',
                content: category.description,
              },
            ]
          : []),
      ],
    }
  },
  component: CategoryPage,
})

function CategoryPage() {
  const { categoryId } = Route.useParams()
  const { messages } = useI18n()
  const category = findCategory(categoryId)

  if (!category) {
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

  return <CatalogView activeCategory={category.id} />
}
