import { Link, createFileRoute } from '@tanstack/react-router'
import { ToolWorkspace } from '#/components/catalog/ToolWorkspace'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { buildPageHead, getToolMeta } from '#/lib/seo'
import { getCategory } from '#/tools/categories'
import { loadToolGuideEntry } from '#/tools/guides'
import { getToolById } from '#/tools/registry'

export const Route = createFileRoute('/tools/$toolId')({
  loader: async ({ params, preload }) => {
    const tool = getToolById(params.toolId)
    if (!tool) return { guideEntry: undefined }
    const guideEntry = await loadToolGuideEntry(tool.id, {
      reloadOnChunkError: !preload,
      targetHref: `/tools/${tool.id}`,
    })
    return { guideEntry }
  },
  head: ({ params, loaderData }) => {
    const tool = getToolById(params.toolId)
    const category = tool ? getCategory(tool.category) : undefined
    return buildPageHead(
      getToolMeta(tool, params.toolId, category, loaderData?.guideEntry?.en),
    )
  },
  component: ToolDetailPage,
})

function ToolDetailPage() {
  const { toolId } = Route.useParams()
  const { guideEntry } = Route.useLoaderData()
  const { messages } = useI18n()
  const tool = getToolById(toolId)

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

  return <ToolWorkspace tool={tool} guideEntry={guideEntry} />
}
