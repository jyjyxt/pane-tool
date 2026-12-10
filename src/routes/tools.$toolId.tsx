import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ToolWorkspace } from '#/components/catalog/ToolWorkspace'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { buildPageHead, getToolMeta } from '#/lib/seo'
import {
  DEFAULT_RELATED_LIMIT,
  catalogRepository,
} from '#/tools/catalog/repository'
import { getCategory } from '#/tools/categories'
import { preloadToolEngine, preloadToolEngineAsync } from '#/tools/engines'

export const Route = createFileRoute('/tools/$toolId')({
  loader: async ({ params }) => {
    const data = await catalogRepository.getToolPageData(
      params.toolId,
      DEFAULT_RELATED_LIMIT,
    )
    if (!data.tool) {
      throw notFound({ data: { toolId: params.toolId } })
    }
    if (typeof window === 'undefined') {
      await preloadToolEngineAsync(data.tool.engineId)
    } else {
      preloadToolEngine(data.tool.engineId)
    }
    return data
  },
  head: ({ params, loaderData }) => {
    const tool = loaderData?.tool ?? null
    const category = tool ? getCategory(tool.category) : undefined
    return buildPageHead(
      getToolMeta(tool, params.toolId, category, loaderData?.guideEntry?.en),
    )
  },
  notFoundComponent: ToolNotFound,
  component: ToolDetailPage,
})

function ToolNotFound({ data }: { data?: unknown }) {
  const { messages } = useI18n()
  const toolId =
    data && typeof data === 'object' && 'toolId' in data && typeof data.toolId === 'string'
      ? data.toolId
      : ''

  return (
    <ToolPanel
      eyebrow={messages.workspace.notFoundEyebrow}
      title={messages.workspace.notFoundTitle}
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        {messages.workspace.notFoundMessage(toolId)}
      </p>
      <div className="mt-4">
        <Link to="/">
          <ToolButton variant="primary">{messages.common.backToCatalog}</ToolButton>
        </Link>
      </div>
    </ToolPanel>
  )
}

function ToolDetailPage() {
  const { toolId } = Route.useParams()
  const { tool, relatedTools, guideEntry } = Route.useLoaderData()
  const { messages } = useI18n()

  if (!tool) {
    return (
      <ToolPanel
        eyebrow={messages.workspace.notFoundEyebrow}
        title={messages.workspace.notFoundTitle}
      >
        <p className="text-sm text-[var(--pt-ink-soft)]">
          {messages.workspace.notFoundMessage(toolId)}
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
    <ToolWorkspace
      tool={tool}
      relatedTools={relatedTools}
      guideEntry={guideEntry}
    />
  )
}
