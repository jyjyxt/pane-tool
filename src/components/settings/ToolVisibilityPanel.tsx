import { Eye, EyeOff } from 'lucide-react'
import { useMemo } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { TOOL_CATEGORIES } from '#/tools/categories'
import { TOOLS, getToolsByCategory } from '#/tools/registry'
import type { ToolCategory, ToolDefinition } from '#/tools/types'

interface CategoryGroup {
  category: ToolCategory
  tools: readonly ToolDefinition[]
}

export function ToolVisibilityPanel() {
  const { messages, getCategoryCopy, getToolCopy } = useI18n()
  const {
    visibleTools,
    isToolVisible,
    toggleToolVisibility,
    setCategoryVisible,
    showAllTools,
    hideAllTools,
  } = useToolboxStore()

  const groupedTools = useMemo<CategoryGroup[]>(() => {
    return TOOL_CATEGORIES.map((category) => ({
      category,
      tools: getToolsByCategory(category.id),
    }))
  }, [])

  const totalCount = TOOLS.length
  const visibleCount = visibleTools.length
  const allVisible = visibleCount === totalCount
  const noneVisible = visibleCount === 0

  return (
    <ToolPanel
      eyebrow={messages.settings.toolsEyebrow}
      title={messages.settings.toolsTitle}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <ToolBadge
            tone={noneVisible ? 'danger' : allVisible ? 'accent' : 'accent2'}
          >
            {messages.settings.toolsCountBadge(visibleCount, totalCount)}
          </ToolBadge>

          <ToolButton
            variant="primary"
            size="sm"
            onClick={showAllTools}
            disabled={allVisible}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{messages.settings.showAllTools}</span>
          </ToolButton>

          <ToolButton
            variant="ghost"
            size="sm"
            onClick={hideAllTools}
            disabled={noneVisible}
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>{messages.settings.hideAllTools}</span>
          </ToolButton>
        </div>
      }
    >
      <p className="mb-4 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
        {messages.settings.toolsDescription}
      </p>

      {noneVisible && (
        <div
          className="mb-4 flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <EyeOff className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
          <span>{messages.settings.allToolsHiddenHint}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {groupedTools.map(({ category, tools }) => {
          const CategoryIcon = category.icon
          const catCopy = getCategoryCopy(category.id)
          const catVisibleCount = tools.filter((t) => isToolVisible(t.id)).length
          const catAllVisible = catVisibleCount === tools.length

          return (
            <div
              key={category.id}
              className="flex flex-col border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5 sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {/* Category Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="pt-icon-box flex h-8 w-8 shrink-0 items-center justify-center">
                    <CategoryIcon className="h-4 w-4 stroke-[1.7]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="pt-mono text-[10px] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
                        {category.hallZone}
                      </span>
                      <h4 className="pt-display text-base font-bold leading-tight text-[var(--pt-ink)]">
                        {catCopy.name}
                      </h4>
                      <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                        {catVisibleCount}/{tools.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                      {catCopy.description}
                    </p>
                  </div>
                </div>

                <ToolButton
                  variant="ghost"
                  size="sm"
                  className="shrink-0 px-2.5 py-1 text-[11px]"
                  onClick={() => setCategoryVisible(category.id, !catAllVisible)}
                >
                  {catAllVisible ? (
                    <EyeOff className="h-3 w-3" />
                  ) : (
                    <Eye className="h-3 w-3" />
                  )}
                  <span>
                    {catAllVisible
                      ? messages.settings.categoryHideAll
                      : messages.settings.categoryShowAll}
                  </span>
                </ToolButton>
              </div>

              {/* Tool Switches */}
              <div className="mt-3 space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
                {tools.map((tool) => {
                  const ToolIcon = tool.icon
                  const toolCopy = getToolCopy(tool.id)
                  const visible = isToolVisible(tool.id)

                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="switch"
                      aria-checked={visible}
                      onClick={() => toggleToolVisibility(tool.id)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-3 border px-3 py-2 text-left transition-all',
                        visible
                          ? 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] opacity-65 hover:border-[var(--pt-border)] hover:opacity-85',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ToolIcon
                          className={cn(
                            'h-4 w-4 shrink-0 stroke-[1.6]',
                            visible
                              ? 'text-[var(--pt-accent)]'
                              : 'text-[var(--pt-ink-muted)]',
                          )}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="pt-mono text-[10px] font-bold text-[var(--pt-ink-muted)]">
                              {tool.code}
                            </span>
                            <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {toolCopy?.name ?? tool.name}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[var(--pt-ink-muted)]">
                            {toolCopy?.description ?? tool.description}
                          </p>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        data-checked={visible ? 'true' : 'false'}
                        className={cn(
                          'pt-toggle-track relative inline-flex h-5 w-9 shrink-0 items-center transition-colors',
                          visible
                            ? 'bg-[var(--pt-accent)]'
                            : 'bg-[var(--pt-surface-alt)]',
                        )}
                      >
                        <span
                          className={cn(
                            'pt-toggle-thumb inline-block h-3.5 w-3.5 bg-[var(--pt-surface-elevated)] transition-transform',
                            visible ? 'translate-x-4' : 'translate-x-0.5',
                          )}
                        />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </ToolPanel>
  )
}
