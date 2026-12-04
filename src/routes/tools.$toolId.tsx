import { Link, createFileRoute } from '@tanstack/react-router'
import { ToolWorkspace } from '#/components/catalog/ToolWorkspace'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { getToolById } from '#/tools/registry'

export const Route = createFileRoute('/tools/$toolId')({
  head: ({ params }) => {
    const tool = getToolById(params.toolId)
    return {
      meta: [
        {
          title: tool
            ? `${tool.name} (${tool.code}) — PaneTool`
            : 'Tool Not Found — PaneTool',
        },
      ],
    }
  },
  component: ToolDetailPage,
})

function ToolDetailPage() {
  const { toolId } = Route.useParams()
  const tool = getToolById(toolId)

  if (!tool) {
    return (
      <ToolPanel eyebrow="404" title="Tool Not Found">
        <p className="text-sm text-[var(--pt-ink-soft)]">
          No tool registered under identifier{' '}
          <code className="pt-mono font-bold">{toolId}</code>.
        </p>
        <div className="mt-4">
          <Link to="/">
            <ToolButton variant="primary">Return to Catalog</ToolButton>
          </Link>
        </div>
      </ToolPanel>
    )
  }

  return <ToolWorkspace tool={tool} />
}
