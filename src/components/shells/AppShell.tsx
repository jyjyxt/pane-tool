import { Link, useRouterState } from '@tanstack/react-router'
import {
  Archive,
  Bookmark,
  ClipboardPaste,
  Coffee,
  Columns2,
  Download,
  Flame,
  GitBranch,
  Home,
  Menu,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Unplug,
  X,
} from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { AirPaneNotifications } from '#/components/airpane/AirPaneNotifications'
import { BrandCrest, SidebarStampCluster } from '#/components/ui/BrandOrnaments'
import { OmniGlobalBootstrap } from '#/components/ui/OmniGlobalBootstrap'
import { AssetShelfDrawer } from '#/components/workbench/AssetShelfDrawer'
import { SplitPaneStage } from '#/components/workbench/SplitPaneStage'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { importWithRetry } from '#/lib/chunkRecovery'
import { usePwaInstall } from '#/lib/pwa'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useAirPane } from '#/store/AirPaneProvider'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { useToolboxStore } from '#/store/useToolboxStore'

const LazyCommandPalette = lazy(async () => {
  const mod = await importWithRetry(() => import('#/components/ui/CommandPalette'))
  return { default: mod.CommandPalette }
})
import { useTheme } from '#/themes/ThemeProvider'
import { TOOL_CATEGORIES } from '#/tools/categories'
import { COFFEE_THANK_YOU_STATUS } from '#/tools/contributors'
import { extractDroppedFilesWithPaths } from '#/tools/omni/dropFiles'
import type { CatalogOverview, ToolCategoryId } from '#/tools/types'

const WORKFLOWS_NAV_COPY: Record<
  LocaleId,
  {
    label: string
    badge: string
    airlockLabel: string
    airpaneLabel: string
    airpaneBadge: string
    dropLabel: string
    dropBadge: string
    hookbinLabel: string
    airpaneLive: string
    airpaneReconnecting: string
    airpaneWaiting: string
    airpaneDisconnectAria: string
    airpaneSendClipboardAria: string
    airpaneDropPrompt: string
    airpaneClipboardSent: string
    airpaneClipboardEmpty: string
    airpaneFilesBeamed: (count: number) => string
    installApp: string
    splitLabel: string
    shelfLabel: string
  }
> = {
  en: {
    label: 'Image Recipes',
    badge: 'FLOW',
    airlockLabel: 'AI Privacy Airlock',
    airpaneLabel: 'AirPane P2P',
    airpaneBadge: 'P2P',
    dropLabel: 'GhostDrop',
    dropBadge: 'BURN',
    hookbinLabel: 'HookBin Catcher',
    airpaneLive: 'LIVE',
    airpaneReconnecting: 'RECONNECTING',
    airpaneWaiting: 'WAIT',
    airpaneDisconnectAria: 'Disconnect AirPane P2P',
    airpaneSendClipboardAria: 'Send clipboard via AirPane',
    airpaneDropPrompt: 'Drop to beam P2P',
    airpaneClipboardSent: 'Clipboard sent P2P ✓',
    airpaneClipboardEmpty: 'Clipboard empty or blocked',
    airpaneFilesBeamed: (n) => `Beamed ${n} file(s) P2P ✓`,
    installApp: 'Install App',
    splitLabel: 'Split Pane',
    shelfLabel: 'Asset Shelf',
  },
  'zh-CN': {
    label: '配方流水线',
    badge: 'FLOW',
    airlockLabel: 'AI 隐私气闸舱',
    airpaneLabel: '双屏虫洞 P2P',
    airpaneBadge: 'P2P',
    dropLabel: '无痕闪传',
    dropBadge: '即焚',
    hookbinLabel: 'Webhook 捕获箱',
    airpaneLive: '已连',
    airpaneReconnecting: '自动重连中',
    airpaneWaiting: '待连',
    airpaneDisconnectAria: '断开双屏虫洞 P2P',
    airpaneSendClipboardAria: '一键发送剪贴板给对方',
    airpaneDropPrompt: '松手即刻传给对方',
    airpaneClipboardSent: '已将剪贴板发给对方 ✓',
    airpaneClipboardEmpty: '剪贴板为空或未授权读取',
    airpaneFilesBeamed: (n) => `已直传 ${n} 个文件 ✓`,
    installApp: '安装桌面应用',
    splitLabel: '双栏分屏',
    shelfLabel: '临时货架',
  },
  ja: {
    label: '画像レシピ',
    badge: 'FLOW',
    airlockLabel: 'AI エアロック',
    airpaneLabel: 'AirPane P2P',
    airpaneBadge: 'P2P',
    dropLabel: 'ゴースト転送',
    dropBadge: '焼却',
    hookbinLabel: 'HookBin 受信箱',
    airpaneLive: '接続中',
    airpaneReconnecting: '再接続中',
    airpaneWaiting: '待機',
    airpaneDisconnectAria: 'AirPane P2P を切断',
    airpaneSendClipboardAria: 'クリップボードを P2P 送信',
    airpaneDropPrompt: 'ドロップして即時送信',
    airpaneClipboardSent: 'クリップボードを送信しました ✓',
    airpaneClipboardEmpty: 'クリップボードが空または読取不可',
    airpaneFilesBeamed: (n) => `${n} 件のファイルを送信しました ✓`,
    installApp: 'アプリをインストール',
    splitLabel: '2画面分割',
    shelfLabel: '一時シェルフ',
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
  const shortcuts = useShortcutLabels()
  const { theme } = useTheme()
  const { canInstall, isInstalled, promptInstall } = usePwaInstall()
  const {
    connState: airpaneState,
    peerInfo: airpanePeer,
    unreadCount: airpaneUnread,
    remoteToast: airpaneToast,
    sendFiles: sendAirpaneFiles,
    sendText: sendAirpaneText,
    showToast: showAirpaneToast,
    disconnect: disconnectAirpane,
  } = useAirPane()
  const [airpanePillDrop, setAirpanePillDrop] = useState(false)
  const {
    commandOpen,
    visibleFavorites,
    visibleCategories,
    isModuleVisible,
    getVisibleCountForCategory,
    getTotalVisibleCount,
    setCommandOpen,
  } = useToolboxStore()
  const {
    splitOpen,
    toggleSplitPane,
    shelfOpen,
    setShelfOpen,
    shelfItems,
    isEmbeddedSidePanel,
  } = useWorkbench()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [paletteMounted, setPaletteMounted] = useState(false)
  const [logoPlayCount, setLogoPlayCount] = useState(0)

  const handleBrandClick = () => {
    setMobileMenuOpen(false)
    setLogoPlayCount((count) => count + 1)
  }

  useEffect(() => {
    if (commandOpen) {
      setPaletteMounted(true)
      setMobileMenuOpen(false)
    }
  }, [commandOpen])

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const desktopMq = window.matchMedia('(min-width: 1024px)')
    if (desktopMq.matches) {
      setMobileMenuOpen(false)
      return
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    desktopMq.addEventListener('change', onMediaChange)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
      desktopMq.removeEventListener('change', onMediaChange)
    }
  }, [mobileMenuOpen])

  const categoryCounts = overview?.categoryCounts ?? EMPTY_CATEGORY_COUNTS
  const totalToolCount = overview?.totalTools ?? 0
  const visibleToolCount = useMemo(
    () => getTotalVisibleCount(categoryCounts),
    [getTotalVisibleCount, categoryCounts],
  )

  const isHome = pathname === '/'
  const isSaved = pathname === '/saved'
  const isWorkflows = pathname === '/workflows'
  const isAirpane = pathname === '/airpane'
  const isDrop = pathname === '/drop'
  const isSettings = pathname === '/settings'
  const isFeedback = pathname === '/feedback'
  const isPrivacy = pathname === '/privacy'

  const closeMobile = () => setMobileMenuOpen(false)

  const handleQuickClipboardBeam = async () => {
    try {
      // Try reading image from clipboard first if supported
      if (typeof navigator.clipboard?.read === 'function') {
        const items = await navigator.clipboard.read()
        const imageFiles: File[] = []
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'))
          if (imgType) {
            const blob = await item.getType(imgType)
            const ext = imgType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'png'
            imageFiles.push(new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imgType }))
          }
        }
        if (imageFiles.length > 0) {
          await sendAirpaneFiles(imageFiles)
          showAirpaneToast(workflowsNavCopy.airpaneFilesBeamed(imageFiles.length))
          return
        }
      }
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        if (sendAirpaneText(text)) {
          showAirpaneToast(workflowsNavCopy.airpaneClipboardSent)
          return
        }
      }
      showAirpaneToast(workflowsNavCopy.airpaneClipboardEmpty)
    } catch {
      showAirpaneToast(workflowsNavCopy.airpaneClipboardEmpty)
    }
  }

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
                <span className="truncate pt-mono text-[0.75rem] font-semibold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {messages.brand.subtitle}
                </span>
              </div>
            </div>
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
              <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-70">
                {visibleToolCount === totalToolCount
                  ? totalToolCount
                  : `${visibleToolCount}/${totalToolCount}`}
              </span>
            </Link>

            {isModuleVisible('saved') && (
              <Link
                to="/saved"
                className="pt-nav-item"
                data-active={isSaved}
                onClick={closeMobile}
              >
                <Bookmark className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{messages.nav.saved}</span>
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-70">
                  {visibleFavorites.length}
                </span>
              </Link>
            )}

            {isModuleVisible('airpane') && (
              <Link
                to="/airpane"
                className="pt-nav-item"
                data-active={isAirpane}
                onClick={closeMobile}
              >
                <Radio className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{workflowsNavCopy.airpaneLabel}</span>
                {airpaneState === 'connected' ? (
                  <span className="inline-flex shrink-0 items-center gap-1 pt-mono text-[0.75rem] font-semibold tracking-normal text-[var(--pt-success)]">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--pt-success)]" />
                    <span>{airpaneUnread > 0 ? airpaneUnread : workflowsNavCopy.airpaneLive}</span>
                  </span>
                ) : airpaneState === 'waiting-peer' || airpaneState === 'connecting' ? (
                  <span className="inline-flex shrink-0 items-center gap-1 pt-mono text-[0.75rem] tracking-normal text-[var(--pt-accent)]">
                    <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pt-accent)]" />
                    <span>{workflowsNavCopy.airpaneWaiting}</span>
                  </span>
                ) : (
                  <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
                    {workflowsNavCopy.airpaneBadge}
                  </span>
                )}
              </Link>
            )}

            {isModuleVisible('drop') && (
              <Link
                to="/drop"
                className="pt-nav-item"
                data-active={isDrop}
                onClick={closeMobile}
              >
                <Flame className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{workflowsNavCopy.dropLabel}</span>
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
                  {workflowsNavCopy.dropBadge}
                </span>
              </Link>
            )}

            {isModuleVisible('workflows') && (
              <Link
                to="/workflows"
                className="pt-nav-item"
                data-active={isWorkflows}
                onClick={closeMobile}
              >
                <GitBranch className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{workflowsNavCopy.label}</span>
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
                  {workflowsNavCopy.badge}
                </span>
              </Link>
            )}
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
                    <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-65">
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
              <span className="shrink-0 pt-mono text-[0.75rem] opacity-65">
                {shortcuts.search}
              </span>
            </button>

            <button
              type="button"
              className="pt-nav-item"
              data-active={splitOpen}
              onClick={() => {
                setMobileMenuOpen(false)
                toggleSplitPane()
              }}
            >
              <Columns2 className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{workflowsNavCopy.splitLabel}</span>
              <span className="shrink-0 pt-mono text-[0.75rem] opacity-65">
                {shortcuts.split}
              </span>
            </button>

            <button
              type="button"
              className="pt-nav-item"
              data-active={shelfOpen}
              onClick={() => {
                setMobileMenuOpen(false)
                setShelfOpen(!shelfOpen)
              }}
            >
              <Archive className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{workflowsNavCopy.shelfLabel}</span>
              <span className="shrink-0 pt-mono text-[0.75rem] tabular-nums opacity-65">
                {shelfItems.length > 0 ? shelfItems.length : shortcuts.shelf}
              </span>
            </button>

            <Link
              to="/settings"
              className="pt-nav-item"
              data-active={isSettings}
              onClick={closeMobile}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.settings}</span>
              <span className="pt-mono text-[0.75rem] opacity-65">{theme.nativeName}</span>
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
                <span className="pt-mono text-[0.75rem] text-[var(--pt-accent)]">PWA</span>
              </button>
            )}

            <Link
              to="/feedback"
              className="pt-nav-item"
              data-active={isFeedback}
              onClick={closeMobile}
            >
              <Coffee className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
              <span className="flex-1 truncate">{messages.nav.feedback}</span>
              {COFFEE_THANK_YOU_STATUS.active && (
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums text-[var(--pt-accent)] opacity-85">
                  ${COFFEE_THANK_YOU_STATUS.poolUsd}
                </span>
              )}
            </Link>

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

  const hasFeaturedNav =
    isModuleVisible('airpane') || isModuleVisible('drop') || isModuleVisible('workflows')

  const mobileNavContent = (
    <nav
      aria-label={messages.nav.primaryAria}
      className="space-y-3 px-3 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
    >
      {/* Primary & Featured */}
      <div className="space-y-1.5">
        <div className={isModuleVisible('saved') ? 'grid grid-cols-2 gap-1.5' : ''}>
          <Link
            to="/"
            className="pt-nav-item"
            data-active={isHome}
            onClick={closeMobile}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate">{messages.nav.catalog}</span>
            <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-70">
              {visibleToolCount === totalToolCount
                ? totalToolCount
                : `${visibleToolCount}/${totalToolCount}`}
            </span>
          </Link>

          {isModuleVisible('saved') && (
            <Link
              to="/saved"
              className="pt-nav-item"
              data-active={isSaved}
              onClick={closeMobile}
            >
              <Bookmark className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{messages.nav.saved}</span>
              <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-70">
                {visibleFavorites.length}
              </span>
            </Link>
          )}
        </div>

        {hasFeaturedNav && (
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
            {isModuleVisible('airpane') && (
              <Link
                to="/airpane"
                className="pt-nav-item"
                data-active={isAirpane}
                onClick={closeMobile}
              >
                <Radio className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{workflowsNavCopy.airpaneLabel}</span>
                {airpaneState === 'connected' ? (
                  <span className="inline-flex shrink-0 items-center gap-1 pt-mono text-[0.75rem] font-semibold tracking-normal text-[var(--pt-success)]">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--pt-success)]" />
                    <span>{airpaneUnread > 0 ? airpaneUnread : workflowsNavCopy.airpaneLive}</span>
                  </span>
                ) : airpaneState === 'waiting-peer' || airpaneState === 'connecting' ? (
                  <span className="inline-flex shrink-0 items-center gap-1 pt-mono text-[0.75rem] tracking-normal text-[var(--pt-accent)]">
                    <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pt-accent)]" />
                    <span>{workflowsNavCopy.airpaneWaiting}</span>
                  </span>
                ) : (
                  <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
                    {workflowsNavCopy.airpaneBadge}
                  </span>
                )}
              </Link>
            )}

            {isModuleVisible('drop') && (
              <Link
                to="/drop"
                className="pt-nav-item"
                data-active={isDrop}
                onClick={closeMobile}
              >
                <Flame className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{workflowsNavCopy.dropLabel}</span>
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
                  {workflowsNavCopy.dropBadge}
                </span>
              </Link>
            )}

            {isModuleVisible('workflows') && (
              <Link
                to="/workflows"
                className="pt-nav-item"
                data-active={isWorkflows}
                onClick={closeMobile}
              >
                <GitBranch className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{workflowsNavCopy.label}</span>
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
                  {workflowsNavCopy.badge}
                </span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Categories — Compact 2-Column Grid */}
      {visibleCategories.length > 0 && (
        <div className="grid grid-cols-2 gap-1 border-t border-[var(--pt-border-subtle)] pt-2.5 sm:grid-cols-3">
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
                <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-65">
                  {enabledCount === totalCount
                    ? totalCount
                    : `${enabledCount}/${totalCount}`}
                </span>
              </Link>
            )
          })}
        </div>
      )}

      {/* Workbench & Utility Actions */}
      <div className="grid grid-cols-2 gap-1 border-t border-[var(--pt-border-subtle)] pt-2.5 sm:grid-cols-3">
        <button
          type="button"
          className="pt-nav-item"
          data-active={splitOpen}
          onClick={() => {
            setMobileMenuOpen(false)
            toggleSplitPane()
          }}
        >
          <Columns2 className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{workflowsNavCopy.splitLabel}</span>
        </button>

        <button
          type="button"
          className="pt-nav-item"
          data-active={shelfOpen}
          onClick={() => {
            setMobileMenuOpen(false)
            setShelfOpen(!shelfOpen)
          }}
        >
          <Archive className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{workflowsNavCopy.shelfLabel}</span>
          {shelfItems.length > 0 && (
            <span className="shrink-0 pt-mono text-[0.75rem] tabular-nums opacity-70">
              {shelfItems.length}
            </span>
          )}
        </button>

        <Link
          to="/settings"
          className="pt-nav-item"
          data-active={isSettings}
          onClick={closeMobile}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{messages.nav.settings}</span>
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
            <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-accent)]">PWA</span>
          </button>
        )}

        <Link
          to="/feedback"
          className="pt-nav-item"
          data-active={isFeedback}
          onClick={closeMobile}
        >
          <Coffee className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
          <span className="flex-1 truncate">{messages.nav.feedback}</span>
          {COFFEE_THANK_YOU_STATUS.active && (
            <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums text-[var(--pt-accent)] opacity-85">
              ${COFFEE_THANK_YOU_STATUS.poolUsd}
            </span>
          )}
        </Link>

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
  )

  return (
    <div className="pt-paper-grain min-h-screen w-full">
      {/* Mobile Header Bar */}
      <header className="pt-sidebar sticky top-0 z-40 flex h-14 items-center justify-between border-b-[1.5px] px-3 lg:hidden">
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
            <div className="mt-0.5 pt-mono text-[0.75rem] tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
              {messages.brand.subtitle}
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false)
              setCommandOpen(true)
            }}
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
            className={`cursor-pointer border p-2 transition-colors ${
              mobileMenuOpen
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                : 'border-[var(--pt-border)] text-[var(--pt-ink)]'
            }`}
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
            aria-label={messages.nav.toggleNavAria}
            aria-expanded={mobileMenuOpen}
            aria-controls="pt-mobile-nav-panel"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Top-Fixed Overlay Panel */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-14 bottom-0 z-40 lg:hidden">
          <div
            aria-hidden="true"
            onClick={closeMobile}
            className="pt-mobile-nav-backdrop absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div
            id="pt-mobile-nav-panel"
            role="dialog"
            aria-modal="true"
            aria-label={messages.nav.primaryAria}
            className="pt-mobile-nav-sheet relative max-h-full overflow-y-auto overscroll-contain border-b-[1.5px] border-[var(--pt-border)] bg-[var(--pt-sidebar-bg)] shadow-2xl"
          >
            {mobileNavContent}
          </div>
        </div>
      )}

      {/* Desktop Fixed Left Sidebar (hidden in compact Chrome Side Panel mode) */}
      {!isEmbeddedSidePanel && (
        <aside className="pt-sidebar fixed inset-y-0 left-0 z-30 hidden w-[252px] overflow-y-auto border-r-[1.5px] lg:block">
          {sidebarContent}
        </aside>
      )}

      {/* Full-Screen Main Canvas */}
      <div
        className={`pt-main-canvas flex min-h-screen w-full min-w-0 flex-col ${
          isEmbeddedSidePanel ? '' : 'lg:pl-[252px]'
        }`}
      >
        <main
          className={`w-full min-w-0 flex-1 ${
            isEmbeddedSidePanel
              ? 'px-3 py-3'
              : splitOpen
                ? 'px-3 py-3 sm:px-6 sm:py-6'
                : 'px-3 py-4 sm:px-6 sm:py-7 lg:px-10'
          }`}
        >
          {splitOpen && !pathname.startsWith('/tools/') ? (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start">
              <div
                className="min-w-0"
                data-pt-primary-stage="true"
                data-pt-split-pane="true"
              >
                {children}
              </div>
              <SplitPaneStage />
            </div>
          ) : (
            children
          )}
        </main>
        <footer className="mt-6 border-t border-[var(--pt-border-subtle)] px-3 py-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-3">
            {(() => {
              const featuredLinks = [
                isModuleVisible('airpane') && { to: '/airpane' as const, label: workflowsNavCopy.airpaneLabel },
                isModuleVisible('drop') && { to: '/drop' as const, label: workflowsNavCopy.dropLabel },
                isModuleVisible('workflows') && { to: '/workflows' as const, label: workflowsNavCopy.label },
                isModuleVisible('airlock') && { to: '/airlock' as const, label: workflowsNavCopy.airlockLabel },
                isModuleVisible('hookbin') && { to: '/hookbin' as const, label: workflowsNavCopy.hookbinLabel },
              ].filter((item): item is { to: '/airpane' | '/drop' | '/workflows' | '/airlock' | '/hookbin'; label: string } => Boolean(item))

              if (featuredLinks.length === 0) return null

              return (
                <nav
                  aria-label="Featured utilities"
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-mono text-xs text-[var(--pt-ink-soft)]"
                >
                  {featuredLinks.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="transition-colors hover:text-[var(--pt-accent)]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              )
            })()}
            <nav
              aria-label="Tool categories"
              className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]"
            >
              {TOOL_CATEGORIES.map((cat) => (
                <Link
                  key={cat.id}
                  to="/$categoryId"
                  params={{ categoryId: cat.id }}
                  className="transition-colors hover:text-[var(--pt-accent)]"
                >
                  {getCategoryCopy(cat.id).shortName}
                </Link>
              ))}
            </nav>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3 pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                  to="/feedback"
                  className="transition-colors hover:text-[var(--pt-accent)]"
                >
                  {messages.nav.feedback}
                </Link>
                <Link
                  to="/privacy"
                  className="transition-colors hover:text-[var(--pt-accent)]"
                >
                  {messages.nav.privacy}
                </Link>
              </nav>
            </div>
          </div>
        </footer>
      </div>

      {(airpaneState === 'connected' || airpaneState === 'reconnecting') && !isAirpane && (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setAirpanePillDrop(true)
          }}
          onDragLeave={(e) => {
            e.stopPropagation()
            setAirpanePillDrop(false)
          }}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setAirpanePillDrop(false)
            void extractDroppedFilesWithPaths(e.dataTransfer).then((entries) => {
              if (entries.length > 0) {
                void sendAirpaneFiles(entries).then(() => {
                  showAirpaneToast(workflowsNavCopy.airpaneFilesBeamed(entries.length))
                })
              }
            })
          }}
          className={`fixed right-4 bottom-4 z-40 flex items-center gap-2 border-2 px-3 py-2 shadow-lg transition-colors ${
            airpanePillDrop || airpaneState === 'reconnecting'
              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
              : 'border-[var(--pt-success)] bg-[var(--pt-surface-elevated)]'
          }`}
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <Link
            to="/airpane"
            className="flex items-center gap-2 pt-mono text-xs font-semibold text-[var(--pt-ink)] transition-colors hover:text-[var(--pt-accent)]"
          >
            <span
              className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                airpanePillDrop || airpaneState === 'reconnecting'
                  ? 'animate-pulse bg-[var(--pt-accent)]'
                  : 'bg-[var(--pt-success)]'
              }`}
            />
            <span className="max-w-[190px] truncate">
              {airpanePillDrop
                ? workflowsNavCopy.airpaneDropPrompt
                : airpaneState === 'reconnecting'
                  ? `${workflowsNavCopy.airpaneReconnecting} · ${airpanePeer?.name ?? 'P2P'}`
                  : airpaneToast || `${workflowsNavCopy.airpaneLive} · ${airpanePeer?.name ?? 'P2P'}`}
            </span>
            {airpaneUnread > 0 && !airpanePillDrop && (
              <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--pt-accent)] px-1.5 py-0.5 text-[0.75rem] font-bold text-[var(--pt-accent-ink)]">
                {airpaneUnread}
              </span>
            )}
          </Link>
          {airpaneState === 'connected' && (
            <button
              type="button"
              onClick={() => void handleQuickClipboardBeam()}
              aria-label={workflowsNavCopy.airpaneSendClipboardAria}
              title={workflowsNavCopy.airpaneSendClipboardAria}
              className="cursor-pointer border-l border-[var(--pt-border-subtle)] pl-2 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={disconnectAirpane}
            aria-label={workflowsNavCopy.airpaneDisconnectAria}
            title={workflowsNavCopy.airpaneDisconnectAria}
            className="cursor-pointer border-l border-[var(--pt-border-subtle)] pl-2 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-danger)]"
          >
            <Unplug className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <AirPaneNotifications />

      <AssetShelfDrawer />

      <OmniGlobalBootstrap />

      {paletteMounted && (
        <Suspense fallback={null}>
          <LazyCommandPalette />
        </Suspense>
      )}
    </div>
  )
}
