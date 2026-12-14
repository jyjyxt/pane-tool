import { Link, createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { ToolWorkspace } from '#/components/catalog/ToolWorkspace'
import { ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { buildPageHead, getToolMeta } from '#/lib/seo'
import {
  DEFAULT_RELATED_LIMIT,
  catalogRepository,
} from '#/tools/catalog/repository'
import { getCategory } from '#/tools/categories'
import { preloadToolEngine, preloadToolEngineAsync } from '#/tools/engines'

const LEGACY_TOOL_REDIRECTS: Record<string, string> = {
  base64: 'base64-encoder',
}

export const Route = createFileRoute('/tools/$toolId')({
  loader: async ({ params }) => {
    const redirectToolId = LEGACY_TOOL_REDIRECTS[params.toolId]
    if (redirectToolId) {
      throw redirect({
        to: '/tools/$toolId',
        params: { toolId: redirectToolId },
        statusCode: 301,
        replace: true,
      })
    }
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
      headingLevel="h1"
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        {messages.workspace.notFoundMessage(toolId)}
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

function ToolDetailPage() {
  const { toolId } = Route.useParams()
  const { tool, relatedTools, guideEntry } = Route.useLoaderData()
  const { messages } = useI18n()

  if (!tool) {
    return (
      <ToolPanel
        eyebrow={messages.workspace.notFoundEyebrow}
        title={messages.workspace.notFoundTitle}
        headingLevel="h1"
      >
        <p className="text-sm text-[var(--pt-ink-soft)]">
          {messages.workspace.notFoundMessage(toolId)}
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
    <ToolWorkspace
      tool={tool}
      relatedTools={relatedTools}
      guideEntry={guideEntry}
    />
  )
}
