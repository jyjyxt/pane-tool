import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Bookmark } from 'lucide-react'
import { Suspense, useEffect, useMemo } from 'react'
import { ToolGuideSection } from '#/components/catalog/ToolGuideSection'
import { RelayedPayloadBar } from '#/components/ui/RelayedPayloadBar'
import { ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { resolveToolEngine } from '#/tools/engines'
import type { LocalizedToolGuide } from '#/tools/guides/types'
import { ToolIcon } from '#/tools/icons'
import type { ToolDetail, ToolSummary } from '#/tools/types'

export function ToolWorkspace({
  tool,
  relatedTools,
  guideEntry,
}: {
  tool: ToolDetail
  relatedTools: readonly ToolSummary[]
  guideEntry?: LocalizedToolGuide
}) {
  const { isFavorite, toggleFavorite, isToolVisible, recordVisit } = useToolboxStore()
  const { messages, getCategoryCopy, getToolCopy } = useI18n()

  useEffect(() => {
    recordVisit(tool.id)
  }, [tool.id, recordVisit])

  const fav = isFavorite(tool.id)
  const categoryCopy = getCategoryCopy(tool.category)
  const toolCopy = getToolCopy(tool)
  const ToolEngine = resolveToolEngine(tool.engineId)

  const visibleRelatedTools = useMemo(
    () => relatedTools.filter((t) => isToolVisible(t.id, t.category)),
    [relatedTools, isToolVisible],
  )

  return (
    <div className="space-y-5">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      <header className="pt-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
              <ToolIcon name={tool.iconName} className="h-6 w-6 stroke-[1.6]" />
            </div>

            <div>
              <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-2">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>{messages.nav.catalog}</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-[var(--pt-ink-muted)]">
                    /
                  </li>
                  <li>
                    <ToolBadge tone="accent">{tool.code}</ToolBadge>
                  </li>
                  <li>
                    <Link
                      to="/$categoryId"
                      params={{ categoryId: tool.category }}
                      className="transition-opacity hover:opacity-80"
                    >
                      <ToolBadge tone="neutral">{categoryCopy.name}</ToolBadge>
                    </Link>
                  </li>
                </ol>
              </nav>

              <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                {toolCopy?.name ?? tool.name}
              </h1>
              <p className="mt-1 text-sm text-[var(--pt-ink-soft)]">
                {toolCopy?.description ?? tool.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ToolButton
              variant={fav ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => toggleFavorite(tool.id)}
            >
              <Bookmark className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
              <span>{fav ? messages.common.saved : messages.common.saveTool}</span>
            </ToolButton>
          </div>
        </div>

        {/* Bounded Related Tools Quick Strip (scalable to 10k tools) */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
          <span className="pt-label mr-1">{messages.workspace.relatedTools}</span>
          {visibleRelatedTools.map((rel) => {
            const relCopy = getToolCopy(rel)
            return (
              <Link
                key={rel.id}
                to="/tools/$toolId"
                params={{ toolId: rel.id }}
                className="pt-tab px-2.5 py-1 transition-colors"
              >
                {rel.code} {relCopy?.shortName ?? rel.shortName}
              </Link>
            )
          })}
          <Link
            to="/$categoryId"
            params={{ categoryId: tool.category }}
            className="pt-tab inline-flex items-center gap-1 px-2.5 py-1 transition-colors"
          >
            <span>{messages.workspace.viewAllInCategory(categoryCopy.shortName)}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </header>

      {/* Zero-config fallback bar for relayed Omni payloads on tools without native auto-fill */}
      <RelayedPayloadBar toolId={tool.id} />

      {/* Active Tool Engine (code-split per engine, parameterized by spec.engineConfig) */}
      {ToolEngine ? (
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="pt-panel flex min-h-[240px] items-center justify-center p-6"
            >
              <div className="h-2.5 w-40 animate-pulse bg-[var(--pt-border-subtle)]" />
            </div>
          }
        >
          <ToolEngine key={tool.id} toolId={tool.id} config={tool.engineConfig} />
        </Suspense>
      ) : (
        <ToolPanel
          eyebrow={messages.workspace.notFoundEyebrow}
          title={messages.workspace.notFoundTitle}
        >
          <p className="text-sm text-[var(--pt-ink-soft)]">
            {messages.workspace.notFoundMessage(tool.engineId)}
          </p>
        </ToolPanel>
      )}

      {/* Capabilities & Workflow Reference (SSR-rendered immediately) */}
      <ToolGuideSection
        guideEntry={guideEntry}
        toolName={toolCopy?.name ?? tool.name}
      />
    </div>
  )
}
