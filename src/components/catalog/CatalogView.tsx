import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Code2,
  Eye,
  Search,
  Settings,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { HeroClock } from '#/components/catalog/HeroClock'
import {
  HomeCoCreationSection,
  focusHomeWishComposer,
} from '#/components/catalog/HomeCoCreationSection'
import { NewReleasesSection } from '#/components/catalog/NewReleasesSection'
import { OmniEntryBanner } from '#/components/catalog/OmniEntryBanner'
import { StyleDeckSwitcher } from '#/components/catalog/StyleDeckSwitcher'
import { CategoryGuideSection } from '#/components/catalog/ToolGuideSection'
import { WorkbenchDeck } from '#/components/catalog/WorkbenchDeck'
import { WorkspacePackBar } from '#/components/catalog/WorkspacePackBar'
import { ToolButton } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import {
  CATEGORY_CATALOG_PAGE_SIZE,
  DEFAULT_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'
import { getCategory } from '#/tools/categories'
import {
  COFFEE_THANK_YOU_STATUS,
} from '#/tools/contributors'
import { ToolIcon } from '#/tools/icons'
import { isNewReleaseTool } from '#/tools/newReleases'
import { hasDroppedFiles } from '#/tools/omni/dropFiles'
import { relayDropToTool } from '#/tools/omni/dropToTool'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolCategoryId,
} from '#/tools/types'

const CATALOG_CARD_DROP_COPY: Record<
  LocaleId,
  {
    dropToOpen: string
    wishMissingTool: string
    wishPrefill: (query: string) => string
    emptyFeedbackHint: string
    emptyFeedbackHintWithCoffee: (minUsd: number, maxUsd: number) => string
    emptyFeedbackLink: string
  }
> = {
  en: {
    dropToOpen: 'Drop to open here',
    wishMissingTool: 'Wish for this tool →',
    wishPrefill: (q) => `Would love a tool for "${q}"`,
    emptyFeedbackHint: 'Need something specific? Suggest it and get listed on',
    emptyFeedbackHintWithCoffee: (minUsd, maxUsd) =>
      `Need something specific? Helpful ideas get credited (plus a small $${minUsd}–$${maxUsd} coffee thank-you right now) on`,
    emptyFeedbackLink: 'Feedback & Credits',
  },
  'zh-CN': {
    dropToOpen: '松手直接用此工具打开',
    wishMissingTool: '没找到？许愿加上这个工具 →',
    wishPrefill: (q) => `希望能新增一个「${q}」工具`,
    emptyFeedbackHint: '缺某个顺手工具？可以直接提建议并进入',
    emptyFeedbackHintWithCoffee: (minUsd, maxUsd) =>
      `缺某个顺手工具？有帮助的建议会写入致谢名单，本期还有 $${minUsd}–$${maxUsd} 小额咖啡感谢，详见`,
    emptyFeedbackLink: '反馈与致谢',
  },
  ja: {
    dropToOpen: 'ドロップしてすぐ開く',
    wishMissingTool: '見つからない？このツールをリクエスト →',
    wishPrefill: (q) => `「${q}」のツールを追加してほしい`,
    emptyFeedbackHint: '欲しいツールがあれば提案できます：',
    emptyFeedbackHintWithCoffee: (minUsd, maxUsd) =>
      `欲しいツールがあればぜひ提案してください（現在 $${minUsd}–$${maxUsd} ほどのお礼も用意しています）：`,
    emptyFeedbackLink: 'フィードバック・謝辞',
  },
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: Array<number | 'ellipsis'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < total - 1) pages.push('ellipsis')
  pages.push(total)
  return pages
}

/**
 * Single Unified Catalog Layout.
 * Identical structure across all visual styles — switching themes only updates
 * CSS variables, fonts, borders, radii, and paper textures.
 */
export function CatalogView({
  activeCategory = 'all',
  overview,
  initialPage,
  currentPage = 1,
}: {
  activeCategory?: ToolCategoryId | 'all' | 'favorites'
  overview: CatalogOverview
  initialPage?: CatalogPageResult
  currentPage?: number
}) {
  const navigate = useNavigate()
  const { theme, themeId } = useTheme()
  const { locale, messages, getCategoryCopy, getToolCopy, getThemeCopy } = useI18n()
  const cardDropCopy = useLocalizedCopy(CATALOG_CARD_DROP_COPY)
  const {
    searchQuery,
    setSearchQuery,
    visibleFavorites,
    visibleCategories,
    hiddenToolIds,
    hiddenCategoryIds,
    activePack,
    toggleFavorite,
    isFavorite,
    getVisibleCountForCategory,
    getTotalVisibleCount,
    showAllTools,
    setCommandOpen,
  } = useToolboxStore()
  const catalogRef = useRef<HTMLDivElement>(null)
  const shortcuts = useShortcutLabels()
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null)

  const selectedCategory = activeCategory
  const themeCopy = getThemeCopy(themeId)

  const effectivePageSize =
    initialPage?.pageSize ??
    (selectedCategory === 'all' || selectedCategory === 'favorites'
      ? DEFAULT_CATALOG_PAGE_SIZE
      : CATEGORY_CATALOG_PAGE_SIZE)

  const [pageData, setPageData] = useState<CatalogPageResult>(
    () =>
      initialPage ?? {
        items: [],
        total: 0,
        page: currentPage,
        pageSize: effectivePageSize,
        totalPages: 1,
      },
  )

  // Keep state synced synchronously when route loader delivers a fresh initialPage
  // and no client-only filter (search / visibility overrides / favorites / pack) is active.
  const needsLocaleHydration =
    locale !== 'en' &&
    Boolean(initialPage?.items.some((item) => !item.i18n?.[locale]))

  const hasClientFilter =
    selectedCategory === 'favorites' ||
    searchQuery.trim() !== '' ||
    hiddenToolIds.length > 0 ||
    hiddenCategoryIds.length > 0 ||
    activePack !== null ||
    needsLocaleHydration

  useEffect(() => {
    if (!hasClientFilter && initialPage) {
      setPageData(initialPage)
      return
    }

    let cancelled = false
    const delay = searchQuery.trim() ? 120 : 0
    const timer = window.setTimeout(() => {
      const targetPage = searchQuery.trim() ? 1 : currentPage
      const subsetIds =
        selectedCategory === 'favorites'
          ? visibleFavorites
          : activePack
            ? activePack.toolIds
            : undefined
      void catalogRepository
        .listTools({
          category:
            selectedCategory === 'favorites' ? undefined : selectedCategory,
          ids: subsetIds,
          page: targetPage,
          pageSize: effectivePageSize,
          query: searchQuery,
          hiddenToolIds,
          hiddenCategoryIds,
        })
        .then((next) => {
          if (!cancelled) setPageData(next)
        })
    }, delay)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [
    hasClientFilter,
    initialPage,
    selectedCategory,
    visibleFavorites,
    activePack,
    currentPage,
    effectivePageSize,
    searchQuery,
    hiddenToolIds,
    hiddenCategoryIds,
  ])

  const visibleToolCount = useMemo(
    () => getTotalVisibleCount(overview.categoryCounts),
    [getTotalVisibleCount, overview.categoryCounts],
  )

  const activeVisibleCategories = useMemo(
    () =>
      visibleCategories.filter(
        (cat) => getVisibleCountForCategory(cat.id, overview.categoryCounts[cat.id] ?? 0) > 0,
      ),
    [visibleCategories, getVisibleCountForCategory, overview.categoryCounts],
  )

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const getPageLinkProps = (nextPage: number) => {
    const normalized = nextPage <= 1 ? undefined : nextPage
    const search = normalized ? { page: normalized } : {}
    if (selectedCategory === 'all') {
      return { to: '/' as const, search }
    }
    if (selectedCategory === 'favorites') {
      return { to: '/saved' as const, search }
    }
    return {
      to: '/$categoryId' as const,
      params: { categoryId: selectedCategory },
      search,
    }
  }

  const showHero =
    selectedCategory === 'all' && searchQuery.trim() === '' && currentPage <= 1
  const DirectoryHeading = showHero ? 'h2' : 'h1'
  const CardHeading = showHero ? 'h3' : 'h2'

  const rangeStart =
    pageData.total === 0 ? 0 : (pageData.page - 1) * pageData.pageSize + 1
  const rangeEnd = Math.min(pageData.total, pageData.page * pageData.pageSize)
  const pageNumbers = useMemo(
    () => buildPageNumbers(pageData.page, pageData.totalPages),
    [pageData.page, pageData.totalPages],
  )

  return (
    <div className="space-y-7">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      {showHero && (
        <>
          {/* Live Workbench Hero Band */}
          <section className="space-y-5">
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.9fr)]">
              {/* Left Column: Compact Title + Interactive Omni Desk Centerpiece */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pt-mono text-xs font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
                      {themeCopy.name} · {theme.nativeName}
                    </span>
                    <span className="text-[var(--pt-ink-muted)]">/</span>
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)] uppercase">
                      {messages.catalog.clientSideUtilities(visibleToolCount)}
                    </span>
                    <span className="text-[var(--pt-ink-muted)]">/</span>
                    <a
                      href="https://github.com/jyjyxt/pane-tool"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pt-mono inline-flex items-center gap-1 text-xs font-bold tracking-[0.12em] text-[var(--pt-ink-soft)] uppercase transition-colors hover:text-[var(--pt-accent)]"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      <span>{messages.catalog.openSourceBadge}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    className="hidden cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] sm:inline-flex"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <Search className="h-3 w-3" />
                    <span>{messages.catalog.quickJump(shortcuts.search)}</span>
                  </button>
                </div>

                <h1 className="pt-display text-3xl font-bold leading-[1.06] text-[var(--pt-ink)] sm:text-4xl xl:text-[46px]">
                  {messages.catalog.heroHeadline}
                </h1>

                {/* Primary Interactive Omni Desk */}
                <OmniEntryBanner />
              </div>

              {/* Right Column: Live Precision Clock + Tactile 5-World Visual Style Deck */}
              <div className="flex flex-col gap-3 border-t border-[var(--pt-border)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
                <HeroClock />
                <StyleDeckSwitcher />
              </div>
            </div>
          </section>

          <div className="pt-divider" />

          {/* Signature Workflows (Drop-Enabled) + Quick Resume Rail */}
          <WorkbenchDeck fallbackTools={overview.featuredTools} />

          {/* Recently Shipped Tools Spotlight with NEW Badges */}
          {overview.newTools && overview.newTools.length > 0 && (
            <>
              <div className="pt-divider" />
              <NewReleasesSection initialTools={overview.newTools} />
            </>
          )}
        </>
      )}

      {/* Full-Width Tool Catalog Directory */}
      <section ref={catalogRef} className="space-y-4">
        {showHero && <div className="pt-divider mb-6" />}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="pt-mono text-xs font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
              {selectedCategory === 'all'
                ? messages.catalog.completeIndex
                : selectedCategory === 'favorites'
                  ? messages.catalog.savedCollection
                  : messages.catalog.sectionZone(getCategory(selectedCategory).hallZone)}
            </div>
            <DirectoryHeading className="pt-display mt-1 text-2xl font-bold text-[var(--pt-ink)] sm:text-3xl">
              {selectedCategory === 'all'
                ? messages.catalog.allDeveloperTools
                : selectedCategory === 'favorites'
                  ? messages.catalog.bookmarkedTools
                  : getCategoryCopy(selectedCategory).name}
              {!showHero && pageData.page > 1
                ? ` · ${messages.catalog.pageIndicator(pageData.page, pageData.totalPages)}`
                : ''}
            </DirectoryHeading>
          </div>

          {/* Inline Search Input */}
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={messages.catalog.searchPlaceholder}
              className="pt-input py-2 pr-8 pl-9 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Workspace Scene Pack Switcher */}
        <WorkspacePackBar
          totalTools={overview.totalTools}
          onPackChange={(nextPack) => {
            if (
              nextPack &&
              selectedCategory !== 'all' &&
              selectedCategory !== 'favorites' &&
              !(nextPack.categoryCounts[selectedCategory] ?? 0)
            ) {
              void navigate({ to: '/' })
            }
          }}
        />

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/"
            className="pt-tab cursor-pointer px-3 py-1.5 transition-colors"
            data-active={selectedCategory === 'all'}
          >
            {messages.catalog.tabAll(visibleToolCount)}
          </Link>
          <Link
            to="/saved"
            className="pt-tab cursor-pointer px-3 py-1.5 transition-colors"
            data-active={selectedCategory === 'favorites'}
          >
            {messages.catalog.tabSaved(visibleFavorites.length)}
          </Link>
          {activeVisibleCategories.map((c) => (
            <Link
              key={c.id}
              to="/$categoryId"
              params={{ categoryId: c.id }}
              className="pt-tab cursor-pointer px-3 py-1.5 transition-colors"
              data-active={selectedCategory === c.id}
            >
              {`${c.hallZone} · ${getCategoryCopy(c.id).shortName}`}
            </Link>
          ))}
        </div>

        {/* Full-Width Responsive Tool Cards Grid */}
        {visibleToolCount === 0 ? (
          <div className="pt-panel p-10 text-center">
            <p className="pt-editorial-copy text-base text-[var(--pt-ink-soft)]">
              {messages.catalog.allToolsHidden}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <ToolButton variant="primary" size="sm" onClick={showAllTools}>
                <Eye className="h-3.5 w-3.5" />
                <span>{messages.settings.showAllTools}</span>
              </ToolButton>
              <Link
                to="/settings"
                className="pt-btn-secondary inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>{messages.catalog.manageToolsInSettings}</span>
              </Link>
            </div>
          </div>
        ) : pageData.items.length === 0 ? (
          <div className="pt-panel p-10 text-center">
            <p className="pt-editorial-copy text-base text-[var(--pt-ink-soft)]">
              {messages.catalog.noMatchingTools}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery('')
                  if (selectedCategory !== 'all') {
                    void navigate({ to: '/' })
                  }
                }}
              >
                {messages.common.resetFilter}
              </ToolButton>
              {searchQuery.trim() && (
                selectedCategory === 'favorites' ? (
                  <Link
                    to="/feedback"
                    search={{
                      kind: 'idea',
                      msg: cardDropCopy.wishPrefill(searchQuery.trim()),
                    }}
                    className="pt-btn-primary inline-flex cursor-pointer items-center justify-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    {cardDropCopy.wishMissingTool}
                  </Link>
                ) : (
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      focusHomeWishComposer(
                        cardDropCopy.wishPrefill(searchQuery.trim()),
                      )
                    }
                  >
                    {cardDropCopy.wishMissingTool}
                  </ToolButton>
                )
              )}
            </div>
            {searchQuery.trim() && (
              <p className="mt-3 text-xs text-[var(--pt-ink-muted)]">
                {COFFEE_THANK_YOU_STATUS.active
                  ? cardDropCopy.emptyFeedbackHintWithCoffee(
                      COFFEE_THANK_YOU_STATUS.minUsd,
                      COFFEE_THANK_YOU_STATUS.maxUsd,
                    )
                  : cardDropCopy.emptyFeedbackHint}{' '}
                <Link
                  to="/feedback"
                  search={{
                    kind: 'idea',
                    msg: cardDropCopy.wishPrefill(searchQuery.trim()),
                  }}
                  className="underline decoration-[var(--pt-border)] underline-offset-2 transition-colors hover:text-[var(--pt-accent)] hover:decoration-[var(--pt-accent)]"
                >
                  {cardDropCopy.emptyFeedbackLink}
                </Link>
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {pageData.items.map((tool) => {
                const catCopy = getCategoryCopy(tool.category)
                const toolCopy = getToolCopy(tool)
                const fav = isFavorite(tool.id)
                const isDragOver = hoveredCardId === tool.id
                const showCategoryMeta =
                  selectedCategory === 'all' || selectedCategory === 'favorites'
                const isNew = isNewReleaseTool(tool.id)

                return (
                  <div
                    key={tool.id}
                    data-saved={fav ? 'true' : 'false'}
                    data-pt-dropzone="tool-card"
                    onDragOver={(e) => {
                      if (!hasDroppedFiles(e.dataTransfer)) return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = 'copy'
                      if (hoveredCardId !== tool.id) setHoveredCardId(tool.id)
                    }}
                    onDragLeave={(e) => {
                      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                      setHoveredCardId((prev) => (prev === tool.id ? null : prev))
                    }}
                    onDrop={(e) => {
                      if (!hasDroppedFiles(e.dataTransfer)) return
                      // Intentionally do not stopPropagation so OmniDropOverlay resets its dock cleanly
                      e.preventDefault()
                      setHoveredCardId(null)
                      void relayDropToTool({
                        dataTransfer: e.dataTransfer,
                        toolId: tool.id,
                        category: tool.category,
                        navigate,
                      })
                    }}
                    className={`pt-tool-card group relative flex flex-col overflow-hidden p-3.5 transition-all sm:p-4 ${
                      isDragOver
                        ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]'
                        : ''
                    }`}
                  >
                    {isDragOver && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[var(--pt-surface-elevated)]/92 backdrop-blur-[1px]">
                        <div
                          className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-3 py-1.5 pt-mono text-xs font-bold text-[var(--pt-accent)]"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>{cardDropCopy.dropToOpen}</span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="pt-icon-box flex h-10 w-10 shrink-0 items-center justify-center transition-all duration-200 group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                          <ToolIcon
                            name={tool.iconName}
                            className="h-5 w-5 stroke-[1.6] transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>

                        <div className="flex min-h-10 min-w-0 flex-1 flex-col justify-center">
                          {showCategoryMeta && (
                            <div className="mb-0.5 flex flex-wrap items-center gap-1.5 pt-mono text-[0.7rem] font-bold tracking-[0.1em] uppercase">
                              {isNew && (
                                <span
                                  className="inline-flex items-center bg-[var(--pt-accent)] px-1.5 py-0.25 text-[0.625rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)]"
                                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                                >
                                  NEW
                                </span>
                              )}
                              <span className="truncate text-[var(--pt-ink-muted)]">
                                {catCopy.shortName}
                              </span>
                            </div>
                          )}

                          <CardHeading className="pt-display text-[1.03rem] font-bold leading-snug text-[var(--pt-ink)] transition-colors group-hover:text-[var(--pt-accent)] sm:text-[1.06rem]">
                            <Link
                              to="/tools/$toolId"
                              params={{ toolId: tool.id }}
                              className="pt-card-link after:absolute after:inset-0 after:z-[1] after:content-[''] focus:outline-none"
                            >
                              {toolCopy?.name ?? tool.name}
                            </Link>
                            {!showCategoryMeta && isNew && (
                              <span
                                className="ml-1.5 inline-flex items-center align-middle bg-[var(--pt-accent)] px-1.5 py-0.25 pt-mono text-[0.625rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)] uppercase"
                                style={{ borderRadius: 'var(--pt-radius-pill)' }}
                              >
                                NEW
                              </span>
                            )}
                          </CardHeading>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          aria-hidden="true"
                          className="pt-card-code-flip pt-mono text-[0.7rem] font-bold tracking-[0.08em] uppercase"
                        >
                          <span className="pt-card-code-face">{tool.code}</span>
                          <span className="pt-card-launch-face">
                            <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.2]" />
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleFavorite(tool.id)}
                          aria-label={
                            fav
                              ? messages.common.removeBookmark
                              : messages.common.saveTool
                          }
                          aria-pressed={fav}
                          title={
                            fav
                              ? messages.common.removeBookmark
                              : messages.common.saveTool
                          }
                          className={`pt-bookmark-btn relative z-10 flex h-7 w-7 cursor-pointer items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] ${
                            fav
                              ? 'text-[var(--pt-accent)]'
                              : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-btn)' }}
                        >
                          <Bookmark className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                      {toolCopy?.description ?? tool.description}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* Pagination Bar (scales cleanly to thousands of tools) */}
            {pageData.totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-4"
              >
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {messages.catalog.showingRange(rangeStart, rangeEnd, pageData.total)}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  {pageData.page <= 1 ? (
                    <ToolButton variant="secondary" size="sm" disabled>
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>{messages.catalog.prevPage}</span>
                    </ToolButton>
                  ) : (
                    <Link
                      {...getPageLinkProps(pageData.page - 1)}
                      rel="prev"
                      onClick={scrollToCatalog}
                      className="pt-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>{messages.catalog.prevPage}</span>
                    </Link>
                  )}

                  {pageNumbers.map((entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-2 pt-mono text-xs text-[var(--pt-ink-muted)]"
                      >
                        …
                      </span>
                    ) : (
                      <Link
                        key={entry}
                        {...getPageLinkProps(entry)}
                        onClick={scrollToCatalog}
                        data-active={entry === pageData.page}
                        aria-current={entry === pageData.page ? 'page' : undefined}
                        className="pt-tab min-w-[32px] cursor-pointer px-2.5 py-1 text-center pt-mono text-xs tabular-nums transition-colors"
                      >
                        {entry}
                      </Link>
                    ),
                  )}

                  {pageData.page >= pageData.totalPages ? (
                    <ToolButton variant="secondary" size="sm" disabled>
                      <span>{messages.catalog.nextPage}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </ToolButton>
                  ) : (
                    <Link
                      {...getPageLinkProps(pageData.page + 1)}
                      rel="next"
                      onClick={scrollToCatalog}
                      className="pt-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs"
                    >
                      <span>{messages.catalog.nextPage}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      {selectedCategory !== 'all' && selectedCategory !== 'favorites' && (
        <CategoryGuideSection
          categoryId={selectedCategory}
          categoryDescription={getCategoryCopy(selectedCategory).description}
        />
      )}

      {selectedCategory !== 'favorites' && (
        <>
          <div className="pt-divider" />
          <HomeCoCreationSection />
        </>
      )}
    </div>
  )
}
