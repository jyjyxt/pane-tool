import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Bookmark, Home, Menu, Search, X } from 'lucide-react'
import { useState } from 'react'
import { CommandPalette } from '#/components/ui/CommandPalette'
import { ThemeSwitcher } from '#/components/ui/ThemeSwitcher'
import { BrandCrest, SidebarStampCluster } from '#/components/ui/UkiyoeOrnaments'
import { useToolboxStore } from '#/store/useToolboxStore'
import { TOOL_CATEGORIES } from '#/tools/categories'
import type { ToolCategoryId } from '#/tools/types'

/**
 * Unified Full-Screen Fixed-Sidebar Shell.
 * Shared identically by all themes — visual worlds switch purely via CSS & fonts.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const {
    selectedCategory,
    setSelectedCategory,
    favorites,
    setCommandOpen,
  } = useToolboxStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const isHome = pathname === '/'

  const goToCategory = (cat: ToolCategoryId | 'all' | 'favorites') => {
    setSelectedCategory(cat)
    setMobileMenuOpen(false)
    if (!isHome) {
      navigate({ to: '/' })
    }
  }

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between">
      <div>
        {/* Brand Header */}
        <Link
          to="/"
          onClick={() => {
            setSelectedCategory('all')
            setMobileMenuOpen(false)
          }}
          className="flex flex-col items-center gap-2 border-b border-[var(--pt-border)] px-4 py-5 text-center transition-colors hover:bg-black/5"
        >
          <BrandCrest className="h-11 w-11" />
          <div>
            <div className="pt-display text-lg font-bold leading-none tracking-[0.18em] text-[var(--pt-ink)]">
              PANETOOL
            </div>
            <div className="mt-1 pt-mono text-[10px] font-semibold tracking-[0.22em] text-[var(--pt-ink-muted)] uppercase">
              DEV TOOLBOX
            </div>
          </div>
        </Link>

        {/* Ruled Navigation List */}
        <nav aria-label="Primary navigation">
          <button
            type="button"
            className="pt-nav-item"
            data-active={isHome && selectedCategory === 'all'}
            onClick={() => goToCategory('all')}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>Catalog</span>
          </button>

          <button
            type="button"
            className="pt-nav-item"
            data-active={isHome && selectedCategory === 'favorites'}
            onClick={() => goToCategory('favorites')}
          >
            <Bookmark className="h-4 w-4 shrink-0" />
            <span className="flex-1">Saved</span>
            <span className="pt-mono text-[10px] opacity-80">({favorites.length})</span>
          </button>

          {TOOL_CATEGORIES.map((cat) => {
            const Icon = cat.icon
            const active = isHome && selectedCategory === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                className="pt-nav-item"
                data-active={active}
                onClick={() => goToCategory(cat.id)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{cat.shortName}</span>
                <span className="pt-mono text-[11px] opacity-75">{cat.hallZone}</span>
              </button>
            )
          })}

          <button
            type="button"
            className="pt-nav-item"
            onClick={() => {
              setMobileMenuOpen(false)
              setCommandOpen(true)
            }}
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1">Search</span>
            <span className="pt-mono text-[10px] opacity-75">⌘K</span>
          </button>
        </nav>

        {/* Style Switcher */}
        <div className="border-b border-[var(--pt-border)] p-3.5">
          <ThemeSwitcher variant="stacked" />
        </div>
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
          <BrandCrest className="h-8 w-8" />
          <div>
            <div className="pt-display text-base font-bold leading-none tracking-[0.14em]">
              PANETOOL
            </div>
            <div className="mt-0.5 pt-mono text-[9px] tracking-[0.18em] text-[var(--pt-ink-muted)] uppercase">
              DEV TOOLBOX
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeSwitcher variant="compact" />
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="cursor-pointer border border-[var(--pt-border)] p-2 text-[var(--pt-ink)]"
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
            aria-label="Search tools"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="cursor-pointer border border-[var(--pt-border)] p-2 text-[var(--pt-ink)]"
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
            aria-label="Toggle navigation"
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
