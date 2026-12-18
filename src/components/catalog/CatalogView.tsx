import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  Eye,
  Layers,
  Palette,
  Search,
  Settings,
  Shield,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { HeroClock } from '#/components/catalog/HeroClock'
import { OmniEntryBanner } from '#/components/catalog/OmniEntryBanner'
import { CategoryGuideSection } from '#/components/catalog/ToolGuideSection'
import { WorkspacePackBar } from '#/components/catalog/WorkspacePackBar'
import { ToolButton } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  catalogRepository,
} from '#/tools/catalog/repository'
import { getCategory } from '#/tools/categories'
import { ToolIcon } from '#/tools/icons'
import { getWorkspacePack } from '#/tools/packs'
import type {
  CatalogOverview,
  CatalogPageResult,
  ToolCategoryId,
  ToolSummary,
} from '#/tools/types'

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
  const { messages, getCategoryCopy, getToolCopy, getThemeCopy } = useI18n()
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
    isToolVisible,
    getVisibleCountForCategory,
    getTotalVisibleCount,
    showAllTools,
    setCommandOpen,
  } = useToolboxStore()
  const catalogRef = useRef<HTMLDivElement>(null)

  const selectedCategory = activeCategory
  const themeCopy = getThemeCopy(themeId)

  const effectivePageSize =
    initialPage?.pageSize ??
    (selectedCategory === 'all' || selectedCategory === 'favorites'
      ? DEFAULT_CATALOG_PAGE_SIZE
      : 48)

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
  const hasClientFilter =
    selectedCategory === 'favorites' ||
    searchQuery.trim() !== '' ||
    hiddenToolIds.length > 0 ||
    hiddenCategoryIds.length > 0 ||
    activePack !== null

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

  const featuredTrio: ToolSummary[] = useMemo(() => {
    const picked = overview.featuredTools
      .filter((t) => isToolVisible(t.id, t.category))
      .slice(0, 3)

    if (picked.length < 3) {
      const pickedIds = new Set(picked.map((t) => t.id))
      for (const tool of pageData.items) {
        if (picked.length >= 3) break
        if (!pickedIds.has(tool.id) && isToolVisible(tool.id, tool.category)) {
          picked.push(tool)
          pickedIds.add(tool.id)
        }
      }
    }

    return picked
  }, [overview.featuredTools, pageData.items, isToolVisible])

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
          {/* Compact Editorial Header Band */}
          <section className="space-y-6">
            <div className="grid grid-cols-1 items-end gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.9fr)]">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="pt-mono text-[11px] font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
                    {themeCopy.name} · {theme.nativeName}
                  </span>
                  <span className="text-[var(--pt-ink-muted)]">/</span>
                  <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)] uppercase">
                    {messages.catalog.clientSideUtilities(visibleToolCount)}
                  </span>
                  <span className="text-[var(--pt-ink-muted)]">/</span>
                  <a
                    href="https://github.com/jyjyxt/pane-tool"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pt-mono inline-flex items-center gap-1 text-[11px] font-bold tracking-[0.12em] text-[var(--pt-ink-soft)] uppercase transition-colors hover:text-[var(--pt-accent)]"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{messages.catalog.openSourceBadge}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>

                <h1 className="pt-display text-4xl font-bold leading-[1.02] text-[var(--pt-ink)] sm:text-5xl xl:text-[56px]">
                  {messages.catalog.heroHeadline}
                </h1>

                <p className="pt-editorial-copy max-w-2xl text-base leading-relaxed text-[var(--pt-ink-soft)]">
                  {messages.catalog.heroDescription}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <ToolButton
                    variant="primary"
                    className="px-6 py-2.5"
                    onClick={() =>
                      catalogRef.current?.scrollIntoView({ behavior: 'smooth' })
                    }
                  >
                    <span>{messages.catalog.browseCatalog}</span>
                    <ChevronRight className="h-4 w-4" />
                  </ToolButton>

                  <Link
                    to="/settings"
                    className="pt-btn-secondary inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-5 py-2.5 text-xs"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>{messages.catalog.appearanceSettings}</span>
                    <ChevronRight className="h-4 w-4" />
                  </Link>

                  <ToolButton
                    variant="ghost"
                    className="px-4 py-2.5"
                    onClick={() => setCommandOpen(true)}
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{messages.catalog.quickJump}</span>
                  </ToolButton>

                  <a
                    href="https://github.com/jyjyxt/pane-tool"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pt-btn-ghost inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-4 py-2.5 text-xs"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{messages.catalog.openSourceButton}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Right Column: PC-only Live Chronometer + Four Metadata Pillars */}
              <div className="flex flex-col gap-3 border-t border-[var(--pt-border)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
                <HeroClock />
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      icon: Shield,
                      top: messages.catalog.pillars.localTop,
                      sub: messages.catalog.pillars.localSub,
                    },
                    {
                      icon: Layers,
                      top: messages.catalog.pillars.toolsTop(visibleToolCount),
                      sub: messages.catalog.pillars.toolsSub,
                    },
                    {
                      icon: Cpu,
                      top: messages.catalog.pillars.latencyTop,
                      sub: messages.catalog.pillars.latencySub,
                    },
                    {
                      icon: Palette,
                      top: messages.catalog.pillars.cssTop,
                      sub: messages.catalog.pillars.cssSub,
                    },
                  ].map((pillar) => {
                    const Icon = pillar.icon
                    return (
                      <div
                        key={pillar.top}
                        className="pt-panel flex items-center gap-3 px-3.5 py-3"
                      >
                        <Icon className="h-5 w-5 shrink-0 stroke-[1.6] text-[var(--pt-accent)]" />
                        <div className="min-w-0 leading-tight">
                          <div className="pt-mono text-[11px] font-bold tracking-[0.1em] text-[var(--pt-ink)] uppercase">
                            {pillar.top}
                          </div>
                          <div className="mt-0.5 text-[10px] tracking-[0.08em] text-[var(--pt-ink-muted)] uppercase">
                            {pillar.sub}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Omni Paste / Drop & Instant Compute Strip */}
          <OmniEntryBanner />

          {featuredTrio.length > 0 && (
            <>
              {/* Theme-styled Section Divider */}
              <div className="pt-divider" />

              {/* Current Edition Showcase Strip */}
              <section className="grid grid-cols-1 gap-4 xl:grid-cols-[200px_1fr_250px]">
                {/* Current Edition Meta */}
                <div className="flex flex-col justify-between space-y-4 py-1">
                  <div>
                    <div className="pt-mono text-[11px] font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
                      {messages.catalog.currentEdition}
                    </div>
                    <h2 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)]">
                      {messages.catalog.workbenchLine1}
                      <br />
                      {messages.catalog.workbenchLine2}
                    </h2>
                  </div>

                  <div className="pt-editorial-copy divide-y divide-[var(--pt-border-subtle)] border-t border-[var(--pt-border-subtle)] text-xs text-[var(--pt-ink-soft)]">
                    <div className="py-2">
                      {messages.catalog.handcraftedUtilities(visibleToolCount)}
                    </div>
                    <div className="py-2">
                      {messages.catalog.developerDisciplines(
                        activeVisibleCategories.length,
                      )}
                    </div>
                    <div className="py-2">
                      {messages.catalog.savedBookmarks(visibleFavorites.length)}
                    </div>
                  </div>
                </div>

                {/* 3 Featured Cards */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {featuredTrio.map((tool, i) => {
                    const catCopy = getCategoryCopy(tool.category)
                    const toolCopy = getToolCopy(tool)
                    const fav = isFavorite(tool.id)
                    return (
                      <Link
                        key={tool.id}
                        to="/tools/$toolId"
                        params={{ toolId: tool.id }}
                        data-saved={fav ? 'true' : 'false'}
                        className="pt-tool-card group flex flex-col justify-between p-4"
                      >
                        <div>
                          <div className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                            {catCopy.shortName} · {tool.code}
                          </div>
                          <h3 className="pt-display mt-1 text-xl font-bold leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                            {toolCopy?.shortName ?? tool.shortName}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                            {toolCopy?.description ?? tool.description}
                          </p>
                        </div>

                        <div
                          className={`mt-4 flex h-20 items-center justify-center border border-[var(--pt-border)] ${
                            i === 1
                              ? 'bg-[var(--pt-surface-dark)] text-[var(--pt-surface-dark-ink)]'
                              : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <ToolIcon
                            name={tool.iconName}
                            className="h-8 w-8 stroke-[1.45] transition-transform duration-200 group-hover:scale-110"
                          />
                        </div>
                      </Link>
                    )
                  })}
                </div>

                {/* Dark Contrast Style Card */}
                <div className="pt-panel-dark flex flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between border-b border-white/20 pb-2 pt-mono text-[10px] font-semibold tracking-[0.16em] text-[var(--pt-surface-dark-muted)] uppercase">
                      <span>{messages.catalog.styleWorld}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                    <h3 className="pt-display mt-3 text-xl font-bold leading-snug text-[var(--pt-surface-dark-ink)]">
                      {themeCopy.name}
                    </h3>
                    <p className="pt-editorial-copy mt-2 text-xs leading-relaxed text-[var(--pt-surface-dark-muted)]">
                      {themeCopy.tagline}. {messages.catalog.styleCardNote}
                    </p>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-white/20 pt-3">
                    <Link
                      to="/settings"
                      className="flex w-full cursor-pointer items-center justify-between pt-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--pt-surface-dark-ink)] uppercase hover:opacity-80"
                    >
                      <span>{messages.catalog.openStyleSettings}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCommandOpen(true)}
                      className="flex w-full cursor-pointer items-center justify-between pt-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--pt-surface-dark-muted)] uppercase hover:text-[var(--pt-surface-dark-ink)]"
                    >
                      <span>{messages.catalog.quickJump}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </>
      )}

      {/* Full-Width Tool Catalog Directory */}
      <section ref={catalogRef} className="space-y-4">
        {showHero && <div className="pt-divider mb-6" />}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="pt-mono text-[11px] font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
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
            {selectedCategory !== 'all' && selectedCategory !== 'favorites' && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--pt-ink-soft)] sm:text-sm">
                {getCategoryCopy(selectedCategory).description}
              </p>
            )}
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
          onPackChange={(nextPackId) => {
            if (
              nextPackId &&
              selectedCategory !== 'all' &&
              selectedCategory !== 'favorites'
            ) {
              const nextPack = getWorkspacePack(nextPackId)
              if (nextPack && !(nextPack.categoryCounts[selectedCategory] ?? 0)) {
                void navigate({ to: '/' })
              }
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
            <ToolButton
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => {
                setSearchQuery('')
                if (selectedCategory !== 'all') {
                  void navigate({ to: '/' })
                }
              }}
            >
              {messages.common.resetFilter}
            </ToolButton>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {pageData.items.map((tool) => {
                const catCopy = getCategoryCopy(tool.category)
                const toolCopy = getToolCopy(tool)
                const fav = isFavorite(tool.id)
                return (
                  <div
                    key={tool.id}
                    data-saved={fav ? 'true' : 'false'}
                    className="pt-tool-card group relative flex flex-col justify-between p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        to="/tools/$toolId"
                        params={{ toolId: tool.id }}
                        className="flex min-w-0 flex-1 items-start gap-3"
                      >
                        <div className="pt-icon-box flex h-10 w-10 shrink-0 items-center justify-center transition-colors group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                          <ToolIcon
                            name={tool.iconName}
                            className="h-5 w-5 stroke-[1.6]"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
                            <span>{tool.code}</span>
                            <span className="text-[var(--pt-ink-muted)]">·</span>
                            <span className="text-[var(--pt-ink-muted)]">
                              {catCopy.shortName}
                            </span>
                          </div>
                          <CardHeading className="pt-display mt-0.5 text-lg font-bold leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                            {toolCopy?.name ?? tool.name}
                          </CardHeading>
                        </div>
                      </Link>

                      <button
                        type="button"
                        onClick={() => toggleFavorite(tool.id)}
                        title={
                          fav
                            ? messages.common.removeBookmark
                            : messages.common.saveTool
                        }
                        className={`pt-bookmark-btn cursor-pointer p-1.5 transition-colors ${
                          fav
                            ? 'text-[var(--pt-accent)]'
                            : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                        }`}
                      >
                        <Bookmark className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <Link
                      to="/tools/$toolId"
                      params={{ toolId: tool.id }}
                      className="mt-3 block"
                    >
                      <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                        {toolCopy?.description ?? tool.description}
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-[10px] font-semibold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase group-hover:text-[var(--pt-ink)]">
                        <span>{messages.common.openTool}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </Link>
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
                <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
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
        <CategoryGuideSection categoryId={selectedCategory} />
      )}
    </div>
  )
}
