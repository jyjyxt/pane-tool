import { createFileRoute } from '@tanstack/react-router'
import { WorkflowsView } from '#/components/workflows/WorkflowsView'
import { WORKFLOWS_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/workflows')({
  validateSearch: (search: Record<string, unknown>): { recipe?: string } => ({
    recipe: typeof search.recipe === 'string' && search.recipe.trim()
      ? search.recipe.trim()
      : undefined,
  }),
  head: () => buildPageHead(WORKFLOWS_SEO),
  component: WorkflowsPage,
})

function WorkflowsPage() {
  const { recipe } = Route.useSearch()
  return <WorkflowsView initialRecipeParam={recipe} />
}
