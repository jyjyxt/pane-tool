import { Link, useRouterState } from '@tanstack/react-router'
import {
  Bookmark,
  Download,
  GitBranch,
  Home,
  Lock,
  Menu,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { BrandCrest, SidebarStampCluster } from '#/components/ui/BrandOrnaments'
import { OmniGlobalBootstrap } from '#/components/ui/OmniGlobalBootstrap'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { importWithRetry } from '#/lib/chunkRecovery'
import { usePwaInstall } from '#/lib/pwa'
import { useToolboxStore } from '#/store/useToolboxStore'

const LazyCommandPalette = lazy(async () => {
  const mod = await importWithRetry(() => import('#/components/ui/CommandPalette'))
  return { default: mod.CommandPalette }
})
import { useTheme } from '#/themes/ThemeProvider'
import { TOOL_CATEGORIES } from '#/tools/categories'
import type { CatalogOverview, ToolCategoryId } from '#/tools/types'

const WORKFLOWS_NAV_COPY: Record<
  LocaleId,
  {
    label: string
    badge: string
    airlockLabel: string
    airlockBadge: string
    airpaneLabel: string
    airpaneBadge: string
    installApp: string
  }
> = {
  en: {
    label: 'Image Recipes',
    badge: 'FLOW',
    airlockLabel: 'AI Privacy Airlock',
    airlockBadge: 'SAFE',
    airpaneLabel: 'AirPane P2P',
    airpaneBadge: 'P2P',
    installApp: 'Install App',
  },
  'zh-CN': {
    label: '配方流水线',
    badge: 'FLOW',
    airlockLabel: 'AI 隐私气闸舱',
    airlockBadge: 'SAFE',
    airpaneLabel: '双屏虫洞 P2P',
    airpaneBadge: 'P2P',
    installApp: '安装桌面应用',
  },
  ja: {
    label: '画像レシピ',
    badge: 'FLOW',
    airlockLabel: 'AI エアロック',
    airlockBadge: 'SAFE',
    airpaneLabel: 'AirPane P2P',
    airpaneBadge: 'P2P',
    installApp: 'アプリをインストール',
  },
}

const EMPTY_CATEGORY_COUNTS = Object.fromEntries(
  TOOL_CATEGORIES.map((cat) => [cat.id, 0]),
) as Record<ToolCategoryId, number>

/**
 * Unified Full-Screen Fixed-Sidebar Shell.
 * Shared identically by all themes — visual worlds switch purely via CSS & fonts.
 */
export function AppShell({
  children,
  overview,
}: {
  children: React.ReactNode
  overview?: CatalogOverview
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { messages, getCategoryCopy } = useI18n()
  const workflowsNavCopy = useLocalizedCopy(WORKFLOWS_NAV_COPY)
  const { theme } = useTheme()
  const { canInstall, isInstalled, promptInstall } = usePwaInstall()
  const {
    commandOpen,
    visibleFavorites,
    visibleCategories,
    getVisibleCountForCategory,
    getTotalVisibleCount,
    setCommandOpen,
  } = useToolboxStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [paletteMounted, setPaletteMounted] = useState(false)
  const [logoPlayCount, setLogoPlayCount] = useState(0)

  const handleBrandClick = () => {
    setMobileMenuOpen(false)
    setLogoPlayCount((count) => count + 1)
  }

  useEffect(() => {
    if (commandOpen) setPaletteMounted(true)
  }, [commandOpen])

  const categoryCounts = overview?.categoryCounts ?? EMPTY_CATEGORY_COUNTS
  const totalToolCount = overview?.totalTools ?? 0
  const visibleToolCount = useMemo(
    () => getTotalVisibleCount(categoryCounts),
    [getTotalVisibleCount, categoryCounts],
  )

  const isHome = pathname === '/'
  const isSaved = pathname === '/saved'
  const isWorkflows = pathname === '/workflows'
  const isAirlock = pathname === '/airlock'
  const isAirpane = pathname === '/airpane'
  const isSettings = pathname === '/settings'
  const isPrivacy = pathname === '/privacy'

  const closeMobile = () => setMobileMenuOpen(false)

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between">
      <div>
        {/* Brand Masthead */}
        <Link
          to="/"
          onClick={handleBrandClick}
          className="pt-brand-header group block transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="pt-brand-mark flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-[1.04]">
              <BrandCrest key={logoPlayCount} className="h-7 w-7" />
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
            <span>NO.{String(visibleToolCount).padStart(2, '0')}</span>
            <span className="text-[var(--pt-ink-soft)]">{theme.nativeName}</span>
          </div>
        </Link>

        {/* Clean Grouped Navigation */}
        <nav aria-label={messages.nav.primaryAria} className="space-y-4 px-2.5 py-3.5">
          <div className="space-y-0.5">
            <Link
              to="/"
              className="pt-nav-item"
              data-active={isHome}
              onClick={closeMobile}
            >
              <Home className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.catalog}</span>
              <span className="shrink-0 pt-mono text-[10px] tracking-normal tabular-nums opacity-70">
                {visibleToolCount}/{totalToolCount}
              </span>
            </Link>

            <Link
              to="/saved"
              className="pt-nav-item"
              data-active={isSaved}
              onClick={closeMobile}
            >
              <Bookmark className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.saved}</span>
              <span className="shrink-0 pt-mono text-[10px] tracking-normal tabular-nums opacity-70">
                {visibleFavorites.length}
              </span>
            </Link>

            <Link
              to="/workflows"
              className="pt-nav-item"
              data-active={isWorkflows}
              onClick={closeMobile}
            >
              <GitBranch className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{workflowsNavCopy.label}</span>
              <span className="shrink-0 pt-mono text-[10px] tracking-normal opacity-70">
                {workflowsNavCopy.badge}
              </span>
            </Link>

            <Link
              to="/airlock"
              className="pt-nav-item"
              data-active={isAirlock}
              onClick={closeMobile}
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{workflowsNavCopy.airlockLabel}</span>
              <span className="shrink-0 pt-mono text-[10px] tracking-normal opacity-70">
                {workflowsNavCopy.airlockBadge}
              </span>
            </Link>

            <Link
              to="/airpane"
              className="pt-nav-item"
              data-active={isAirpane}
              onClick={closeMobile}
            >
              <Radio className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{workflowsNavCopy.airpaneLabel}</span>
              <span className="shrink-0 pt-mono text-[10px] tracking-normal opacity-70">
                {workflowsNavCopy.airpaneBadge}
              </span>
            </Link>
          </div>

          {visibleCategories.length > 0 && (
            <div className="space-y-0.5">
              {visibleCategories.map((cat) => {
                const Icon = cat.icon
                const active = pathname === `/${cat.id}`
                const catCopy = getCategoryCopy(cat.id)
                const totalCount = categoryCounts[cat.id] ?? 0
                const enabledCount = getVisibleCountForCategory(cat.id, totalCount)
                if (enabledCount === 0) return null
                return (
                  <Link
                    key={cat.id}
                    to="/$categoryId"
                    params={{ categoryId: cat.id }}
                    className="pt-nav-item"
                    data-active={active}
                    onClick={closeMobile}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate">{catCopy.shortName}</span>
                    <span className="shrink-0 pt-mono text-[10px] tracking-normal tabular-nums opacity-65">
                      {enabledCount}/{totalCount}
                    </span>
                  </Link>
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

            <Link
              to="/settings"
              className="pt-nav-item"
              data-active={isSettings}
              onClick={closeMobile}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.settings}</span>
              <span className="pt-mono text-[10px] opacity-65">{theme.nativeName}</span>
            </Link>

            {canInstall && !isInstalled && (
              <button
                type="button"
                className="pt-nav-item"
                onClick={() => {
                  setMobileMenuOpen(false)
                  void promptInstall()
                }}
              >
                <Download className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                <span className="flex-1 truncate">{workflowsNavCopy.installApp}</span>
                <span className="pt-mono text-[10px] text-[var(--pt-accent)]">PWA</span>
              </button>
            )}

            <Link
              to="/privacy"
              className="pt-nav-item"
              data-active={isPrivacy}
              onClick={closeMobile}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.privacy}</span>
            </Link>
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
          onClick={handleBrandClick}
          className="pt-brand-link flex items-center gap-2.5"
        >
          <div className="pt-brand-mark flex h-8 w-8 shrink-0 items-center justify-center">
            <BrandCrest key={logoPlayCount} className="h-5 w-5" />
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
      <div className="pt-main-canvas flex min-h-screen w-full flex-col lg:pl-[228px]">
        <main className="w-full flex-1 px-5 py-5 sm:px-8 sm:py-7 lg:px-10">{children}</main>
        <footer className="mt-6 border-t border-[var(--pt-border-subtle)] px-5 py-4 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
            <span>
              PaneTool · {messages.brand.localBadge}
            </span>
            <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
              <Link
                to="/settings"
                className="transition-colors hover:text-[var(--pt-accent)]"
              >
                {messages.nav.settings}
              </Link>
              <Link
                to="/privacy"
                className="transition-colors hover:text-[var(--pt-accent)]"
              >
                {messages.nav.privacy}
              </Link>
            </nav>
          </div>
        </footer>
      </div>

      <OmniGlobalBootstrap />

      {paletteMounted && (
        <Suspense fallback={null}>
          <LazyCommandPalette />
        </Suspense>
      )}
    </div>
  )
}
