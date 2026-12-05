import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  Cpu,
  Eye,
  Layers,
  Palette,
  Search,
  Settings,
  Shield,
  X,
} from 'lucide-react'
import { useMemo, useRef } from 'react'
import { CategoryGuideSection } from '#/components/catalog/ToolGuideSection'
import { ToolButton } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import { getCategory } from '#/tools/categories'
import { getToolById, getToolsByCategory } from '#/tools/registry'
import type { ToolCategoryId, ToolDefinition } from '#/tools/types'

/**
 * Single Unified Catalog Layout.
 * Identical structure across all visual styles — switching themes only updates
 * CSS variables, fonts, borders, radii, and paper textures.
 */
export function CatalogView({
  activeCategory = 'all',
}: {
  activeCategory?: ToolCategoryId | 'all' | 'favorites'
}) {
  const navigate = useNavigate()
  const { theme, themeId } = useTheme()
  const { messages, getCategoryCopy, getToolCopy, getThemeCopy } = useI18n()
  const {
    searchQuery,
    setSearchQuery,
    visibleFavorites,
    visibleTools,
    visibleCategories,
    toggleFavorite,
    isFavorite,
    isToolVisible,
    showAllTools,
    setCommandOpen,
  } = useToolboxStore()
  const catalogRef = useRef<HTMLDivElement>(null)

  const selectedCategory = activeCategory

  const themeCopy = getThemeCopy(themeId)

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const baseTools =
      selectedCategory === 'all'
        ? visibleTools
        : selectedCategory === 'favorites'
          ? visibleFavorites
              .map((id) => getToolById(id))
              .filter((t): t is ToolDefinition => t !== undefined)
          : getToolsByCategory(selectedCategory).filter((t) => isToolVisible(t.id))

    if (!q) return baseTools

    return baseTools.filter((tool) => {
      const toolCopy = getToolCopy(tool.id)
      const cat = getCategory(tool.category)
      const catCopy = getCategoryCopy(tool.category)
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.shortName.toLowerCase().includes(q) ||
        tool.code.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q)) ||
        cat.name.toLowerCase().includes(q) ||
        (toolCopy?.name.toLowerCase().includes(q) ?? false) ||
        (toolCopy?.shortName.toLowerCase().includes(q) ?? false) ||
        (toolCopy?.description.toLowerCase().includes(q) ?? false) ||
        (toolCopy?.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false) ||
        catCopy.name.toLowerCase().includes(q) ||
        catCopy.shortName.toLowerCase().includes(q)
      )
    })
  }, [
    searchQuery,
    selectedCategory,
    visibleFavorites,
    visibleTools,
    isToolVisible,
    getToolCopy,
    getCategoryCopy,
  ])

  const featuredTrio: ToolDefinition[] = useMemo(() => {
    const preferredIds = ['image-compressor', 'image-converter', 'json-formatter']
    const picked: ToolDefinition[] = []
    const pickedIds = new Set<string>()

    for (const id of preferredIds) {
      const match = getToolById(id)
      if (match && isToolVisible(match.id)) {
        picked.push(match)
        pickedIds.add(match.id)
      }
    }

    if (picked.length < 3) {
      for (const t of visibleTools) {
        if (picked.length >= 3) break
        if (t.featured && !pickedIds.has(t.id)) {
          picked.push(t)
          pickedIds.add(t.id)
        }
      }
    }

    if (picked.length < 3) {
      for (const t of visibleTools) {
        if (picked.length >= 3) break
        if (!pickedIds.has(t.id)) {
          picked.push(t)
          pickedIds.add(t.id)
        }
      }
    }

    return picked
  }, [visibleTools, isToolVisible])

  const showHero = selectedCategory === 'all' && searchQuery.trim() === ''
  const DirectoryHeading = showHero ? 'h2' : 'h1'
  const CardHeading = showHero ? 'h3' : 'h2'

  return (
    <div className="space-y-7">
      {/* Theme-styled Top Rule (Kento registration mark in Ukiyo-e / Crimson rule in Doujin) */}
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
                    {messages.catalog.clientSideUtilities(visibleTools.length)}
                  </span>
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

                  <Link to="/settings">
                    <ToolButton variant="secondary" className="px-5 py-2.5">
                      <Settings className="h-3.5 w-3.5" />
                      <span>{messages.catalog.appearanceSettings}</span>
                      <ChevronRight className="h-4 w-4" />
                    </ToolButton>
                  </Link>

                  <ToolButton
                    variant="ghost"
                    className="px-4 py-2.5"
                    onClick={() => setCommandOpen(true)}
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{messages.catalog.quickJump}</span>
                  </ToolButton>
                </div>
              </div>

              {/* Four Metadata Pillars Grid */}
              <div className="grid grid-cols-2 gap-3 border-t border-[var(--pt-border)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
                {[
                  {
                    icon: Shield,
                    top: messages.catalog.pillars.localTop,
                    sub: messages.catalog.pillars.localSub,
                  },
                  {
                    icon: Layers,
                    top: messages.catalog.pillars.toolsTop(visibleTools.length),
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
          </section>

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
                      {messages.catalog.handcraftedUtilities(visibleTools.length)}
                    </div>
                    <div className="py-2">
                      {messages.catalog.developerDisciplines(visibleCategories.length)}
                    </div>
                    <div className="py-2">
                      {messages.catalog.savedBookmarks(visibleFavorites.length)}
                    </div>
                  </div>
                </div>

                {/* 3 Featured Cards */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {featuredTrio.map((tool, i) => {
                    const Icon = tool.icon
                    const catCopy = getCategoryCopy(tool.category)
                    const toolCopy = getToolCopy(tool.id)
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
                          <Icon className="h-8 w-8 stroke-[1.45] transition-transform duration-200 group-hover:scale-110" />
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

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/"
            className="pt-tab cursor-pointer px-3 py-1.5 transition-colors"
            data-active={selectedCategory === 'all'}
          >
            {messages.catalog.tabAll(visibleTools.length)}
          </Link>
          <Link
            to="/saved"
            className="pt-tab cursor-pointer px-3 py-1.5 transition-colors"
            data-active={selectedCategory === 'favorites'}
          >
            {messages.catalog.tabSaved(visibleFavorites.length)}
          </Link>
          {visibleCategories.map((c) => (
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
        {visibleTools.length === 0 ? (
          <div className="pt-panel p-10 text-center">
            <p className="pt-editorial-copy text-base text-[var(--pt-ink-soft)]">
              {messages.catalog.allToolsHidden}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <ToolButton variant="primary" size="sm" onClick={showAllTools}>
                <Eye className="h-3.5 w-3.5" />
                <span>{messages.settings.showAllTools}</span>
              </ToolButton>
              <Link to="/settings">
                <ToolButton variant="secondary" size="sm">
                  <Settings className="h-3.5 w-3.5" />
                  <span>{messages.catalog.manageToolsInSettings}</span>
                </ToolButton>
              </Link>
            </div>
          </div>
        ) : filteredTools.length === 0 ? (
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
                  navigate({ to: '/' })
                }
              }}
            >
              {messages.common.resetFilter}
            </ToolButton>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {filteredTools.map((tool) => {
              const Icon = tool.icon
              const catCopy = getCategoryCopy(tool.category)
              const toolCopy = getToolCopy(tool.id)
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
                        <Icon className="h-5 w-5 stroke-[1.6]" />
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
        )}
      </section>

      {selectedCategory !== 'all' && selectedCategory !== 'favorites' && (
        <CategoryGuideSection categoryId={selectedCategory} />
      )}
    </div>
  )
}
