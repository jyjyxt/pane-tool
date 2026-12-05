import { Link } from '@tanstack/react-router'
import { ArrowLeft, Bookmark } from 'lucide-react'
import { Suspense, useEffect, useMemo } from 'react'
import { ToolGuideSection } from '#/components/catalog/ToolGuideSection'
import { ToolBadge, ToolButton } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import type { LocalizedToolGuide } from '#/tools/guides/types'
import { getToolsByCategory } from '#/tools/registry'
import type { ToolDefinition } from '#/tools/types'

export function ToolWorkspace({
  tool,
  guideEntry,
}: {
  tool: ToolDefinition
  guideEntry?: LocalizedToolGuide
}) {
  const { isFavorite, toggleFavorite, isToolVisible, recordVisit } = useToolboxStore()
  const { messages, getCategoryCopy, getToolCopy } = useI18n()

  useEffect(() => {
    recordVisit(tool.id)
  }, [tool.id, recordVisit])

  const fav = isFavorite(tool.id)
  const categoryCopy = getCategoryCopy(tool.category)
  const toolCopy = getToolCopy(tool.id)
  const Icon = tool.icon
  const ToolComponent = tool.component

  const siblingTools = useMemo(
    () =>
      getToolsByCategory(tool.category).filter(
        (t) => isToolVisible(t.id) || t.id === tool.id,
      ),
    [tool.category, tool.id, isToolVisible],
  )

  return (
    <div className="space-y-5">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      <header className="pt-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
              <Icon className="h-6 w-6 stroke-[1.6]" />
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

        {/* Sibling Tools Quick Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
          <span className="pt-label mr-1">
            {messages.workspace.inCategory(categoryCopy.shortName)}
          </span>
          {siblingTools.map((sib) => {
            const active = sib.id === tool.id
            const sibCopy = getToolCopy(sib.id)
            return (
              <Link
                key={sib.id}
                to="/tools/$toolId"
                params={{ toolId: sib.id }}
                data-active={active ? 'true' : 'false'}
                className="pt-tab px-2.5 py-1 transition-colors"
              >
                {sib.code} {sibCopy?.shortName ?? sib.shortName}
              </Link>
            )
          })}
        </div>
      </header>

      {/* Active Tool Implementation (code-split per tool) */}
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
        <ToolComponent />
      </Suspense>

      {/* Capabilities & Workflow Reference (SSR-rendered immediately) */}
      <ToolGuideSection toolId={tool.id} guideEntry={guideEntry} />
    </div>
  )
}
