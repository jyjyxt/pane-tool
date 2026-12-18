import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { WorkspacePackBar } from '#/components/catalog/WorkspacePackBar'
import {
  ToolBadge,
  ToolButton,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { catalogRepository } from '#/tools/catalog/repository'
import { TOOL_CATEGORIES } from '#/tools/categories'
import { ToolIcon } from '#/tools/icons'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolCategoryId,
  ToolSummary,
} from '#/tools/types'

const PANEL_PAGE_SIZE = 16

function ToolSwitchRow({
  tool,
  visible,
  onToggle,
}: {
  tool: ToolSummary
  visible: boolean
  onToggle: () => void
}) {
  const { getToolCopy } = useI18n()
  const toolCopy = getToolCopy(tool)

  return (
    <button
      type="button"
      role="switch"
      aria-checked={visible}
      onClick={onToggle}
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
          name={tool.iconName}
          className={cn(
            'h-4 w-4 shrink-0 stroke-[1.6]',
            visible ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]',
          )}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="pt-mono text-[10px] font-bold text-[var(--pt-ink-muted)]">
              {tool.code}
            </span>
            <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
              {toolCopy.name}
            </span>
          </div>
          <p className="truncate text-[11px] text-[var(--pt-ink-muted)]">
            {toolCopy.description}
          </p>
        </div>
      </div>

      <span
        aria-hidden="true"
        data-checked={visible ? 'true' : 'false'}
        className={cn(
          'pt-toggle-track relative inline-flex h-5 w-9 shrink-0 items-center transition-colors',
          visible ? 'bg-[var(--pt-accent)]' : 'bg-[var(--pt-surface-alt)]',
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
}

/**
 * Scalable Tool Visibility Panel (supports 5,000+ tools).
 *
 * Categories render immediately from `overview.categoryCounts` without fetching any tool rows.
 * Individual tool switches are loaded lazily per expanded category (paginated) or via
 * server-backed full-text search.
 */
export function ToolVisibilityPanel({
  overview,
}: {
  overview: CatalogOverview
}) {
  const { messages, getCategoryCopy } = useI18n()
  const {
    isToolVisible,
    toggleToolVisibility,
    setCategoryVisible,
    showAllTools,
    hideAllCategories,
    getVisibleCountForCategory,
    getTotalVisibleCount,
  } = useToolboxStore()

  const [filterQuery, setFilterQuery] = useState('')
  const [searchPage, setSearchPage] = useState(1)
  const [searchResult, setSearchResult] = useState<CatalogPageResult | null>(null)
  const [searchLoading, setSearchLoading] = useState(false)

  const [expandedCategories, setExpandedCategories] = useState<
    Partial<Record<ToolCategoryId, boolean>>
  >({})
  const [categoryPageMap, setCategoryPageMap] = useState<
    Partial<Record<ToolCategoryId, number>>
  >({})
  const [categoryDataMap, setCategoryDataMap] = useState<
    Partial<Record<ToolCategoryId, CatalogPageResult>>
  >({})
  const [loadingCategoryMap, setLoadingCategoryMap] = useState<
    Partial<Record<ToolCategoryId, boolean>>
  >({})

  const trimmedQuery = filterQuery.trim()

  useEffect(() => {
    setSearchPage(1)
  }, [trimmedQuery])

  useEffect(() => {
    if (!trimmedQuery) {
      setSearchResult(null)
      setSearchLoading(false)
      return
    }

    let cancelled = false
    setSearchLoading(true)
    const timer = window.setTimeout(() => {
      void catalogRepository
        .listTools({
          query: trimmedQuery,
          page: searchPage,
          pageSize: PANEL_PAGE_SIZE,
        })
        .then((res) => {
          if (!cancelled) {
            setSearchResult(res)
            setSearchLoading(false)
          }
        })
        .catch(() => {
          if (!cancelled) setSearchLoading(false)
        })
    }, 140)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmedQuery, searchPage])

  const loadCategoryPage = (categoryId: ToolCategoryId, page: number) => {
    setCategoryPageMap((prev) => ({ ...prev, [categoryId]: page }))
    setLoadingCategoryMap((prev) => ({ ...prev, [categoryId]: true }))
    void catalogRepository
      .listTools({
        category: categoryId,
        page,
        pageSize: PANEL_PAGE_SIZE,
      })
      .then((res) => {
        setCategoryDataMap((prev) => ({ ...prev, [categoryId]: res }))
      })
      .finally(() => {
        setLoadingCategoryMap((prev) => ({ ...prev, [categoryId]: false }))
      })
  }

  const toggleCategoryExpand = (categoryId: ToolCategoryId) => {
    const nextOpen = !expandedCategories[categoryId]
    setExpandedCategories((prev) => ({ ...prev, [categoryId]: nextOpen }))
    if (nextOpen && !categoryDataMap[categoryId]) {
      loadCategoryPage(categoryId, 1)
    }
  }

  const totalCount = overview.totalTools
  const visibleCount = getTotalVisibleCount(overview.categoryCounts)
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
            onClick={hideAllCategories}
            disabled={noneVisible}
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>{messages.settings.hideAllTools}</span>
          </ToolButton>
        </div>
      }
    >
      <WorkspacePackBar totalTools={totalCount} variant="cards" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
          {messages.settings.toolsDescription}
        </p>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={messages.settings.filterToolsPlaceholder}
            className="pt-input py-1.5 pr-8 pl-9 text-xs"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {noneVisible && (
        <div
          className="mb-4 flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <EyeOff className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
          <span>{messages.settings.allToolsHiddenHint}</span>
        </div>
      )}

      {trimmedQuery ? (
        <div className="space-y-3">
          {searchLoading && !searchResult ? (
            <div className="py-6 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
              ...
            </div>
          ) : searchResult && searchResult.items.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {searchResult.items.map((tool) => (
                  <ToolSwitchRow
                    key={tool.id}
                    tool={tool}
                    visible={isToolVisible(tool.id, tool.category)}
                    onToggle={() => toggleToolVisibility(tool.id, tool.category)}
                  />
                ))}
              </div>
              {searchResult.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    {searchResult.page} / {searchResult.totalPages} ({searchResult.total})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={searchResult.page <= 1}
                      onClick={() => setSearchPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={searchResult.page >= searchResult.totalPages}
                      onClick={() =>
                        setSearchPage((p) => Math.min(searchResult.totalPages, p + 1))
                      }
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
              {messages.catalog.noMatchingTools}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {TOOL_CATEGORIES.map((category) => {
            const CategoryIcon = category.icon
            const catCopy = getCategoryCopy(category.id)
            const totalInCategory = overview.categoryCounts[category.id] ?? 0
            const catVisibleCount = getVisibleCountForCategory(
              category.id,
              totalInCategory,
            )
            const catAllVisible = catVisibleCount === totalInCategory
            const isExpanded = !!expandedCategories[category.id]
            const pageData = categoryDataMap[category.id]
            const currentPage = categoryPageMap[category.id] ?? 1
            const isLoading = !!loadingCategoryMap[category.id]

            return (
              <div
                key={category.id}
                className="flex flex-col border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5 sm:p-4"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Category Header */}
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleCategoryExpand(category.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left"
                  >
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
                          {catVisibleCount}/{totalInCategory}
                        </span>
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 text-[var(--pt-ink-muted)] transition-transform',
                            isExpanded ? 'rotate-180' : '',
                          )}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                        {catCopy.description}
                      </p>
                    </div>
                  </button>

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

                {/* Lazily Loaded Paginated Tool Switches */}
                {isExpanded && (
                  <div className="mt-3 space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
                    {isLoading && !pageData ? (
                      <div className="py-3 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
                        ...
                      </div>
                    ) : (
                      <>
                        {(pageData?.items ?? []).map((tool) => (
                          <ToolSwitchRow
                            key={tool.id}
                            tool={tool}
                            visible={isToolVisible(tool.id, category.id)}
                            onToggle={() =>
                              toggleToolVisibility(tool.id, category.id)
                            }
                          />
                        ))}
                        {pageData && pageData.totalPages > 1 && (
                          <div className="flex items-center justify-between pt-2">
                            <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                              {currentPage} / {pageData.totalPages}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <ToolButton
                                variant="ghost"
                                size="sm"
                                disabled={currentPage <= 1 || isLoading}
                                onClick={() =>
                                  loadCategoryPage(category.id, currentPage - 1)
                                }
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </ToolButton>
                              <ToolButton
                                variant="ghost"
                                size="sm"
                                disabled={
                                  currentPage >= pageData.totalPages || isLoading
                                }
                                onClick={() =>
                                  loadCategoryPage(category.id, currentPage + 1)
                                }
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </ToolButton>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </ToolPanel>
  )
}
