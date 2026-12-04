import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Bookmark, Home, Menu, Search, Settings, X } from 'lucide-react'
import { useState } from 'react'
import { CommandPalette } from '#/components/ui/CommandPalette'
import { BrandCrest, SidebarStampCluster } from '#/components/ui/UkiyoeOrnaments'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import type { ToolCategoryId } from '#/tools/types'

/**
 * Unified Full-Screen Fixed-Sidebar Shell.
 * Shared identically by all themes — visual worlds switch purely via CSS & fonts.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { messages, getCategoryCopy } = useI18n()
  const { theme } = useTheme()
  const {
    selectedCategory,
    setSelectedCategory,
    visibleFavorites,
    visibleTools,
    visibleCategories,
    setCommandOpen,
  } = useToolboxStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const isHome = pathname === '/'
  const isSettings = pathname === '/settings'

  const goToCategory = (cat: ToolCategoryId | 'all' | 'favorites') => {
    setSelectedCategory(cat)
    setMobileMenuOpen(false)
    if (!isHome) {
      navigate({ to: '/' })
    }
  }

  const goToSettings = () => {
    setMobileMenuOpen(false)
    if (!isSettings) {
      navigate({ to: '/settings' })
    }
  }

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between">
      <div>
        {/* Brand Masthead */}
        <Link
          to="/"
          onClick={() => {
            setSelectedCategory('all')
            setMobileMenuOpen(false)
          }}
          className="pt-brand-header group block transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="pt-brand-mark flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-[1.04]">
              <BrandCrest className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              <div className="pt-display text-[20px] font-bold leading-none text-[var(--pt-ink)]">
                <span>Pane</span>
                <span className="text-[var(--pt-accent)]">Tool</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 shrink-0 bg-[var(--pt-accent)]" />
                <span className="truncate pt-mono text-[9.5px] font-semibold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {messages.brand.subtitle}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-brand-meta mt-3 flex items-center justify-between pt-2 pt-mono text-[9.5px] font-semibold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
            <span>NO.{String(visibleTools.length).padStart(2, '0')}</span>
            <span className="text-[var(--pt-ink-soft)]">{theme.nativeName}</span>
          </div>
        </Link>

        {/* Clean Grouped Navigation */}
        <nav aria-label={messages.nav.primaryAria} className="space-y-4 px-2.5 py-3.5">
          <div className="space-y-0.5">
            <button
              type="button"
              className="pt-nav-item"
              data-active={isHome && selectedCategory === 'all'}
              onClick={() => goToCategory('all')}
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>{messages.nav.catalog}</span>
            </button>

            <button
              type="button"
              className="pt-nav-item"
              data-active={isHome && selectedCategory === 'favorites'}
              onClick={() => goToCategory('favorites')}
            >
              <Bookmark className="h-4 w-4 shrink-0" />
              <span className="flex-1">{messages.nav.saved}</span>
              <span className="pt-mono text-[10px] opacity-70">{visibleFavorites.length}</span>
            </button>
          </div>

          {visibleCategories.length > 0 && (
            <div className="space-y-0.5">
              {visibleCategories.map((cat) => {
                const Icon = cat.icon
                const active = isHome && selectedCategory === cat.id
                const catCopy = getCategoryCopy(cat.id)
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className="pt-nav-item"
                    data-active={active}
                    onClick={() => goToCategory(cat.id)}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate">{catCopy.shortName}</span>
                    <span className="pt-mono text-[10px] opacity-60">{cat.hallZone}</span>
                  </button>
                )
              })}
            </div>
          )}

          <div className="space-y-0.5 border-t border-[var(--pt-border-subtle)] pt-3">
            <button
              type="button"
              className="pt-nav-item"
              onClick={() => {
                setMobileMenuOpen(false)
                setCommandOpen(true)
              }}
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="flex-1">{messages.nav.search}</span>
              <span className="pt-mono text-[10px] opacity-65">⌘K</span>
            </button>

            <button
              type="button"
              className="pt-nav-item"
              data-active={isSettings}
              onClick={goToSettings}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.settings}</span>
              <span className="pt-mono text-[10px] opacity-65">{theme.nativeName}</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Bottom Stamp Cluster */}
      <div className="p-4">
        <SidebarStampCluster />
      </div>
    </div>
  )

  return (
    <div className="pt-paper-grain min-h-screen w-full">
      {/* Mobile Header Bar */}
      <header className="pt-sidebar sticky top-0 z-30 flex items-center justify-between border-b-[1.5px] px-4 py-3 lg:hidden">
        <Link
          to="/"
          onClick={() => setSelectedCategory('all')}
          className="flex items-center gap-2.5"
        >
          <div className="pt-brand-mark flex h-8 w-8 shrink-0 items-center justify-center">
            <BrandCrest className="h-5 w-5" />
          </div>
          <div>
            <div className="pt-display text-base font-bold leading-none text-[var(--pt-ink)]">
              <span>Pane</span>
              <span className="text-[var(--pt-accent)]">Tool</span>
            </div>
            <div className="mt-0.5 pt-mono text-[9px] tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
              {messages.brand.subtitle}
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="cursor-pointer border border-[var(--pt-border)] p-2 text-[var(--pt-ink)]"
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
            aria-label={messages.nav.searchToolsAria}
          >
            <Search className="h-4 w-4" />
          </button>
          <Link
            to="/settings"
            onClick={() => setMobileMenuOpen(false)}
            className={`cursor-pointer border p-2 transition-colors ${
              isSettings
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                : 'border-[var(--pt-border)] text-[var(--pt-ink)]'
            }`}
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
            aria-label={messages.nav.openSettingsAria}
          >
            <Settings className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="cursor-pointer border border-[var(--pt-border)] p-2 text-[var(--pt-ink)]"
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
            aria-label={messages.nav.toggleNavAria}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="pt-sidebar border-b-2 lg:hidden">{sidebarContent}</div>
      )}

      {/* Desktop Fixed Left Sidebar */}
      <aside className="pt-sidebar fixed inset-y-0 left-0 z-30 hidden w-[228px] overflow-y-auto border-r-[1.5px] lg:block">
        {sidebarContent}
      </aside>

      {/* Full-Screen Main Canvas */}
      <div className="pt-main-canvas min-h-screen w-full lg:pl-[228px]">
        <main className="w-full px-5 py-5 sm:px-8 sm:py-7 lg:px-10">{children}</main>
      </div>

      <CommandPalette />
    </div>
  )
}
