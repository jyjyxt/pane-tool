import { Link } from '@tanstack/react-router'
import { ArrowLeft, Bookmark } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { ToolBadge, ToolButton } from '#/components/ui/Primitives'
import { useToolboxStore } from '#/store/useToolboxStore'
import { getCategory } from '#/tools/categories'
import { TOOLS } from '#/tools/registry'
import type { ToolDefinition } from '#/tools/types'

export function ToolWorkspace({ tool }: { tool: ToolDefinition }) {
  const { isFavorite, toggleFavorite, recordVisit } = useToolboxStore()

  useEffect(() => {
    recordVisit(tool.id)
  }, [tool.id, recordVisit])

  const fav = isFavorite(tool.id)
  const category = getCategory(tool.category)
  const Icon = tool.icon
  const ToolComponent = tool.component

  const siblingTools = useMemo(
    () => TOOLS.filter((t) => t.category === tool.category),
    [tool.category],
  )

  return (
    <div className="space-y-5">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      <header className="pt-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Icon className="h-6 w-6 stroke-[1.6]" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Catalog</span>
                </Link>
                <span className="text-[var(--pt-ink-muted)]">/</span>
                <ToolBadge tone="accent">{tool.code}</ToolBadge>
                <ToolBadge tone="neutral">{category.name}</ToolBadge>
              </div>

              <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                {tool.name}
              </h1>
              <p className="mt-1 text-sm text-[var(--pt-ink-soft)]">
                {tool.description}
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
              <span>{fav ? 'Saved' : 'Save Tool'}</span>
            </ToolButton>
          </div>
        </div>

        {/* Sibling Tools Quick Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
          <span className="pt-label mr-1">In {category.shortName}:</span>
          {siblingTools.map((sib) => {
            const active = sib.id === tool.id
            return (
              <Link
                key={sib.id}
                to="/tools/$toolId"
                params={{ toolId: sib.id }}
                className={`border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {sib.code} {sib.shortName}
              </Link>
            )
          })}
        </div>
      </header>

      {/* Active Tool Implementation */}
      <ToolComponent />
    </div>
  )
}
