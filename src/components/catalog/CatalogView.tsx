import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  Cpu,
  Layers,
  Palette,
  Search,
  Shield,
  X,
} from 'lucide-react'
import { useMemo, useRef } from 'react'
import { ToolButton } from '#/components/ui/Primitives'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import { TOOL_CATEGORIES, getCategory } from '#/tools/categories'
import { TOOLS } from '#/tools/registry'
import type { ToolDefinition } from '#/tools/types'

/**
 * Single Unified Catalog Layout.
 * Identical structure across all visual styles — switching themes only updates
 * CSS variables, fonts, borders, radii, and paper textures.
 */
export function CatalogView() {
  const { theme, cycleTheme } = useTheme()
  const {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    favorites,
    toggleFavorite,
    isFavorite,
    setCommandOpen,
  } = useToolboxStore()
  const catalogRef = useRef<HTMLDivElement>(null)

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return TOOLS.filter((tool) => {
      if (selectedCategory === 'favorites' && !favorites.includes(tool.id)) {
        return false
      }
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'favorites' &&
        tool.category !== selectedCategory
      ) {
        return false
      }
      if (!q) return true
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.shortName.toLowerCase().includes(q) ||
        tool.code.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q)) ||
        getCategory(tool.category).name.toLowerCase().includes(q)
      )
    })
  }, [searchQuery, selectedCategory, favorites])

  const featuredTrio: ToolDefinition[] = useMemo(() => {
    const picks = ['json-formatter', 'jwt-decoder', 'cron-explainer']
    return picks
      .map((id) => TOOLS.find((t) => t.id === id))
      .filter((t): t is ToolDefinition => Boolean(t))
  }, [])

  const showHero = selectedCategory === 'all' && searchQuery.trim() === ''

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
                    {theme.name} · {theme.nativeName}
                  </span>
                  <span className="text-[var(--pt-ink-muted)]">/</span>
                  <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)] uppercase">
                    {TOOLS.length} CLIENT-SIDE UTILITIES
                  </span>
                </div>

                <h1 className="pt-display text-4xl font-bold leading-[1.02] text-[var(--pt-ink)] sm:text-5xl xl:text-[56px]">
                  Craft every byte whole.
                </h1>

                <p className="pt-editorial-copy max-w-2xl text-base leading-relaxed text-[var(--pt-ink-soft)]">
                  A fast, local-first developer toolbox built on TanStack Start—zero
                  telemetry, instant browser execution, and pure CSS/font theme worlds
                  that never shift your layout.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <ToolButton
                    variant="primary"
                    className="px-6 py-2.5"
                    onClick={() =>
                      catalogRef.current?.scrollIntoView({ behavior: 'smooth' })
                    }
                  >
                    <span>Browse Catalog</span>
                    <ChevronRight className="h-4 w-4" />
                  </ToolButton>

                  <ToolButton
                    variant="secondary"
                    className="px-5 py-2.5"
                    onClick={cycleTheme}
                  >
                    <span>Switch Style (Alt+T)</span>
                    <ChevronRight className="h-4 w-4" />
                  </ToolButton>

                  <ToolButton
                    variant="ghost"
                    className="px-4 py-2.5"
                    onClick={() => setCommandOpen(true)}
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>Quick Jump ⌘K</span>
                  </ToolButton>
                </div>
              </div>

              {/* Four Metadata Pillars Grid */}
              <div className="grid grid-cols-2 gap-3 border-t border-[var(--pt-border)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
                {[
                  { icon: Shield, top: '100% LOCAL', sub: 'BROWSER ONLY' },
                  { icon: Layers, top: `${TOOLS.length} TOOLS`, sub: 'SIX CHAPTERS' },
                  { icon: Cpu, top: 'ZERO LATENCY', sub: 'LIVE OUTPUT' },
                  { icon: Palette, top: 'PURE CSS/FONT', sub: 'FIXED LAYOUT' },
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

          {/* Heavy Hairline Divider */}
          <div className="border-t-2 border-[var(--pt-border-strong)]" />

          {/* Current Edition Showcase Strip */}
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-[200px_1fr_250px]">
            {/* Current Edition Meta */}
            <div className="flex flex-col justify-between space-y-4 py-1">
              <div>
                <div className="pt-mono text-[11px] font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
                  Current Edition
                </div>
                <h2 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)]">
                  PaneTool
                  <br />
                  Workbench
                </h2>
              </div>

              <div className="pt-editorial-copy divide-y divide-[var(--pt-border-subtle)] border-t border-[var(--pt-border-subtle)] text-xs text-[var(--pt-ink-soft)]">
                <div className="py-2">{TOOLS.length} handcrafted utilities</div>
                <div className="py-2">6 developer disciplines</div>
                <div className="py-2">{favorites.length} saved bookmarks</div>
              </div>
            </div>

            {/* 3 Featured Cards */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {featuredTrio.map((tool, i) => {
                const Icon = tool.icon
                const cat = getCategory(tool.category)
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
                        {cat.shortName} · {tool.code}
                      </div>
                      <h3 className="pt-display mt-1 text-xl font-bold leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                        {tool.shortName}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                        {tool.description}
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
                  <span>Style World</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
                <h3 className="pt-display mt-3 text-xl font-bold leading-snug text-[var(--pt-surface-dark-ink)]">
                  {theme.name}
                </h3>
                <p className="pt-editorial-copy mt-2 text-xs leading-relaxed text-[var(--pt-surface-dark-muted)]">
                  {theme.tagline}. Same fixed layout, completely distinct ink, paper,
                  and typographic voice.
                </p>
              </div>

              <div className="mt-4 space-y-2 border-t border-white/20 pt-3">
                <button
                  type="button"
                  onClick={cycleTheme}
                  className="flex w-full cursor-pointer items-center justify-between pt-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--pt-surface-dark-ink)] uppercase hover:opacity-80"
                >
                  <span>Switch Style (Alt+T)</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="flex w-full cursor-pointer items-center justify-between pt-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--pt-surface-dark-muted)] uppercase hover:text-[var(--pt-surface-dark-ink)]"
                >
                  <span>Quick Jump (⌘K)</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Full-Width Tool Catalog Directory */}
      <section ref={catalogRef} className="space-y-4 border-t border-[var(--pt-border)] pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="pt-mono text-[11px] font-bold tracking-[0.16em] text-[var(--pt-accent)] uppercase">
              {selectedCategory === 'all'
                ? 'Complete Index'
                : selectedCategory === 'favorites'
                  ? 'Saved Collection'
                  : `Section ${getCategory(selectedCategory).hallZone}`}
            </div>
            <h2 className="pt-display mt-1 text-2xl font-bold text-[var(--pt-ink)] sm:text-3xl">
              {selectedCategory === 'all'
                ? 'All Developer Tools'
                : selectedCategory === 'favorites'
                  ? 'Bookmarked Tools'
                  : getCategory(selectedCategory).name}
            </h2>
          </div>

          {/* Inline Search Input */}
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter tools, keywords, or codes (A-01)…"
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
          {[
            { id: 'all' as const, label: `All (${TOOLS.length})` },
            { id: 'favorites' as const, label: `Saved (${favorites.length})` },
            ...TOOL_CATEGORIES.map((c) => ({
              id: c.id,
              label: `${c.hallZone} · ${c.shortName}`,
            })),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="pt-tab cursor-pointer px-3 py-1.5 transition-colors"
              data-active={selectedCategory === tab.id}
              onClick={() => setSelectedCategory(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Full-Width Responsive Tool Cards Grid */}
        {filteredTools.length === 0 ? (
          <div className="pt-panel p-10 text-center">
            <p className="pt-editorial-copy text-base text-[var(--pt-ink-soft)]">
              No tools match your current filter.
            </p>
            <ToolButton
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('all')
              }}
            >
              Reset Filter
            </ToolButton>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {filteredTools.map((tool) => {
              const Icon = tool.icon
              const cat = getCategory(tool.category)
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
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] transition-colors group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Icon className="h-5 w-5 stroke-[1.6]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
                          <span>{tool.code}</span>
                          <span className="text-[var(--pt-ink-muted)]">·</span>
                          <span className="text-[var(--pt-ink-muted)]">
                            {cat.shortName}
                          </span>
                        </div>
                        <h3 className="pt-display mt-0.5 text-lg font-bold leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                          {tool.name}
                        </h3>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(tool.id)}
                      title={fav ? 'Remove bookmark' : 'Save tool'}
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
                      {tool.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-[10px] font-semibold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase group-hover:text-[var(--pt-ink)]">
                      <span>Open Tool</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
