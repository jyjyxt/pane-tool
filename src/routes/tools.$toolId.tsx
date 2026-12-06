import { Link, createFileRoute } from '@tanstack/react-router'
import { ToolWorkspace } from '#/components/catalog/ToolWorkspace'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { buildPageHead, getToolMeta } from '#/lib/seo'
import {
  DEFAULT_RELATED_LIMIT,
  catalogRepository,
} from '#/tools/catalog/repository'
import { getCategory } from '#/tools/categories'
import { loadToolGuideEntry } from '#/tools/guides'

export const Route = createFileRoute('/tools/$toolId')({
  loader: async ({ params, preload }) => {
    const tool = await catalogRepository.getToolDetail(params.toolId)
    if (!tool) {
      return { tool: null, relatedTools: [], guideEntry: undefined }
    }

    const [relatedTools, guideEntry] = await Promise.all([
      catalogRepository.getRelatedTools(tool.id, DEFAULT_RELATED_LIMIT),
      loadToolGuideEntry(tool.id, {
        reloadOnChunkError: !preload,
        targetHref: `/tools/${tool.id}`,
      }),
    ])

    return { tool, relatedTools, guideEntry }
  },
  head: ({ params, loaderData }) => {
    const tool = loaderData?.tool ?? null
    const category = tool ? getCategory(tool.category) : undefined
    return buildPageHead(
      getToolMeta(tool, params.toolId, category, loaderData?.guideEntry?.en),
    )
  },
  component: ToolDetailPage,
})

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
