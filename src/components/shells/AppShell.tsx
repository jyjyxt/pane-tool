import { Link, useRouterState } from '@tanstack/react-router'
import {
  Archive,
  Bookmark,
  ChevronDown,
  ClipboardPaste,
  Coffee,
  Columns2,
  Download,
  Flame,
  Home,
  Images,
  LayoutGrid,
  Menu,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Unplug,
  X,
} from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { AirPaneNotifications } from '#/components/airpane/AirPaneNotifications'
import {
  TOPBAR_CAT_CHANGE_EVENT,
  readTopbarCatHidden,
} from '#/components/shells/topbarCatPrefs'
import { BrandCrest, ColophonStampCluster } from '#/components/ui/BrandOrnaments'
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
import { useTheme } from '#/themes/ThemeProvider'
import { TOOL_CATEGORIES } from '#/tools/categories'
import { COFFEE_THANK_YOU_STATUS } from '#/tools/contributors'
import { extractDroppedFilesWithPaths } from '#/tools/omni/dropFiles'
import type { CatalogOverview, ToolCategoryId } from '#/tools/types'

const LazyCommandPalette = lazy(async () => {
  const mod = await importWithRetry(() => import('#/components/ui/CommandPalette'))
  return { default: mod.CommandPalette }
})

const LazyTopbarPixelCat = lazy(() =>
  importWithRetry(() => import('#/components/shells/TopbarPixelCat')),
)

const WORKFLOWS_NAV_COPY: Record<
  LocaleId,
  {
    menuLabel: string
    searchPrompt: (count: number) => string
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
    menuLabel: 'Tools',
    searchPrompt: (count) =>
      count > 0 ? `Search ${count} tools or paste…` : 'Search tools or paste…',
    label: 'Batch Images',
    badge: 'BATCH',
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
    menuLabel: '工具',
    searchPrompt: (count) =>
      count > 0 ? `搜索 ${count} 个工具或粘贴内容…` : '搜索工具或粘贴内容…',
    label: '图片批处理',
    badge: '批量',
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
    menuLabel: 'ツール',
    searchPrompt: (count) =>
      count > 0 ? `${count}件のツールを検索・貼付…` : 'ツールを検索・貼付…',
    label: '画像一括処理',
    badge: '一括',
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
 * Unified Full-Width Sticky Top-Bar Shell.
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
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false)
  const [paletteMounted, setPaletteMounted] = useState(false)
  const [catReady, setCatReady] = useState(false)
  const [catHidden, setCatHidden] = useState(false)
  const [catViewport, setCatViewport] = useState<'desktop' | 'mobile' | 'none'>('none')
  const [logoPlayCount, setLogoPlayCount] = useState(0)
  const desktopNavRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isEmbeddedSidePanel) return

    const syncViewport = () => {
      if (window.innerWidth >= 1024) {
        setCatViewport('desktop')
      } else if (window.innerWidth >= 360) {
        setCatViewport('mobile')
      } else {
        setCatViewport('none')
      }
    }

    setCatHidden(readTopbarCatHidden())
    syncViewport()

    const onCatPrefChange = () => {
      const hidden = readTopbarCatHidden()
      setCatHidden(hidden)
      if (!hidden) setCatReady(true)
    }
    window.addEventListener(TOPBAR_CAT_CHANGE_EVENT, onCatPrefChange)

    const lgMq = window.matchMedia('(min-width: 1024px)')
    const smMq = window.matchMedia('(min-width: 360px)')
    lgMq.addEventListener('change', syncViewport)
    smMq.addEventListener('change', syncViewport)

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    let idleId: number | null = null
    let timerId: number | null = null
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(() => setCatReady(true), { timeout: 1800 })
    } else {
      timerId = window.setTimeout(() => setCatReady(true), 900)
    }

    return () => {
      window.removeEventListener(TOPBAR_CAT_CHANGE_EVENT, onCatPrefChange)
      lgMq.removeEventListener('change', syncViewport)
      smMq.removeEventListener('change', syncViewport)
      if (idleId !== null) win.cancelIdleCallback?.(idleId)
      if (timerId !== null) window.clearTimeout(timerId)
    }
  }, [isEmbeddedSidePanel])

  const handleBrandClick = () => {
    setMobileMenuOpen(false)
    setDesktopMenuOpen(false)
    setLogoPlayCount((count) => count + 1)
  }

  useEffect(() => {
    if (commandOpen) {
      setPaletteMounted(true)
      setMobileMenuOpen(false)
      setDesktopMenuOpen(false)
    }
  }, [commandOpen])

  useEffect(() => {
    setMobileMenuOpen(false)
    setDesktopMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!desktopMenuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (desktopNavRef.current && !desktopNavRef.current.contains(e.target as Node)) {
        setDesktopMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDesktopMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [desktopMenuOpen])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const desktopMq = window.matchMedia('(min-width: 1024px)')
    if (!isEmbeddedSidePanel && desktopMq.matches) {
      setMobileMenuOpen(false)
      return
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (!isEmbeddedSidePanel && e.matches) setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    desktopMq.addEventListener('change', onMediaChange)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
      desktopMq.removeEventListener('change', onMediaChange)
    }
  }, [mobileMenuOpen, isEmbeddedSidePanel])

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

  const activeCategory = useMemo(
    () => visibleCategories.find((cat) => pathname === `/${cat.id}`) ?? null,
    [visibleCategories, pathname],
  )

  const closeMenus = () => {
    setMobileMenuOpen(false)
    setDesktopMenuOpen(false)
  }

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

  const hasFeaturedNav =
    isModuleVisible('airpane') || isModuleVisible('drop') || isModuleVisible('workflows')

  const airpaneIsLiveOrWaiting =
    airpaneState === 'connected' ||
    airpaneState === 'waiting-peer' ||
    airpaneState === 'connecting'

  const airpaneNavBadge =
    airpaneState === 'connected' ? (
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
    )

  const primaryLinks = (
    <>
      <Link
        to="/"
        className="pt-nav-item"
        data-active={isHome}
        onClick={closeMenus}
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
          onClick={closeMenus}
        >
          <Bookmark className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{messages.nav.saved}</span>
          <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-70">
            {visibleFavorites.length}
          </span>
        </Link>
      )}
    </>
  )

  const featuredLinks = (
    <>
      {isModuleVisible('airpane') && (
        <Link
          to="/airpane"
          className="pt-nav-item"
          data-active={isAirpane}
          onClick={closeMenus}
        >
          <Radio className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{workflowsNavCopy.airpaneLabel}</span>
          {airpaneNavBadge}
        </Link>
      )}

      {isModuleVisible('drop') && (
        <Link
          to="/drop"
          className="pt-nav-item"
          data-active={isDrop}
          onClick={closeMenus}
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
          onClick={closeMenus}
        >
          <Images className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{workflowsNavCopy.label}</span>
          <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal opacity-70">
            {workflowsNavCopy.badge}
          </span>
        </Link>
      )}
    </>
  )

  const renderCategoryLinks = () =>
    visibleCategories.map((cat) => {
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
          onClick={closeMenus}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{catCopy.shortName}</span>
          <span className="shrink-0 pt-mono text-[0.75rem] tracking-normal tabular-nums opacity-65">
            {enabledCount === totalCount ? totalCount : `${enabledCount}/${totalCount}`}
          </span>
        </Link>
      )
    })

  const renderMobileNavContent = () => (
    <nav
      aria-label={messages.nav.primaryAria}
      className="space-y-3 px-3 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
    >
      <div className="space-y-1.5">
        <div className={isModuleVisible('saved') ? 'grid grid-cols-2 gap-1.5' : ''}>
          {primaryLinks}
        </div>
        {hasFeaturedNav && (
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
            {featuredLinks}
          </div>
        )}
      </div>

      {visibleCategories.length > 0 && (
        <div className="grid grid-cols-2 gap-1 border-t border-[var(--pt-border-subtle)] pt-2.5 sm:grid-cols-3">
          {renderCategoryLinks()}
        </div>
      )}

      <div className="grid grid-cols-2 gap-1 border-t border-[var(--pt-border-subtle)] pt-2.5 sm:grid-cols-3">
        <button
          type="button"
          className="pt-nav-item"
          data-active={splitOpen}
          onClick={() => {
            closeMenus()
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
            closeMenus()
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
          onClick={closeMenus}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{messages.nav.settings}</span>
        </Link>

        {canInstall && !isInstalled && (
          <button
            type="button"
            className="pt-nav-item"
            onClick={() => {
              closeMenus()
              void promptInstall()
            }}
          >
            <Download className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <span className="flex-1 truncate">{workflowsNavCopy.installApp}</span>
            <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-accent)]">
              PWA
            </span>
          </button>
        )}

        <Link
          to="/feedback"
          className="pt-nav-item"
          data-active={isFeedback}
          onClick={closeMenus}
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
          onClick={closeMenus}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{messages.nav.privacy}</span>
        </Link>
      </div>
    </nav>
  )

  return (
    <div className="pt-paper-grain min-h-screen w-full">
      {/* Unified Sticky Top Bar (Desktop + Mobile) */}
      <header className="pt-topbar sticky top-0 z-40 h-14 w-full border-b-[1.5px]">
        <div
          className={`mx-auto flex h-full w-full items-center justify-between gap-2 px-3 sm:px-6 ${
            splitOpen || isEmbeddedSidePanel ? '' : 'max-w-[1600px] lg:px-10'
          }`}
        >
          {/* Left: Brand + Desktop Tools Menu */}
          <div className="flex min-w-0 items-center gap-2 lg:gap-4">
            <Link
              to="/"
              onClick={handleBrandClick}
              className="pt-brand-link flex shrink-0 items-center gap-2.5"
            >
              <div className="pt-brand-mark flex h-8 w-8 shrink-0 items-center justify-center">
                <BrandCrest key={logoPlayCount} className="h-5 w-5" />
              </div>
              <div className="flex min-w-0 items-baseline gap-1.5">
                <div className="pt-display text-[17px] font-bold leading-none text-[var(--pt-ink)]">
                  <span>Pane</span>
                  <span className="text-[var(--pt-accent)]">Tool</span>
                </div>
                {(visibleToolCount > 0 || totalToolCount > 0) && (
                  <span className="shrink-0 pt-mono text-[0.75rem] font-semibold leading-none tabular-nums text-[var(--pt-ink-muted)]">
                    / {visibleToolCount > 0 ? visibleToolCount : totalToolCount}
                  </span>
                )}
              </div>
            </Link>

            {!isEmbeddedSidePanel &&
              (visibleCategories.length > 0 || hasFeaturedNav) && (
                <div ref={desktopNavRef} className="relative hidden lg:block">
                  <button
                    type="button"
                    className="pt-topbar-btn"
                    data-active={
                      desktopMenuOpen ||
                      Boolean(activeCategory) ||
                      isAirpane ||
                      isDrop ||
                      isWorkflows
                    }
                    aria-expanded={desktopMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setDesktopMenuOpen((prev) => !prev)}
                  >
                    <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {activeCategory
                        ? getCategoryCopy(activeCategory.id).shortName
                        : isAirpane
                          ? workflowsNavCopy.airpaneLabel
                          : isDrop
                            ? workflowsNavCopy.dropLabel
                            : isWorkflows
                              ? workflowsNavCopy.label
                              : workflowsNavCopy.menuLabel}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-150 ${
                        desktopMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {desktopMenuOpen && (
                    <div
                      role="menu"
                      aria-label={workflowsNavCopy.menuLabel}
                      className="pt-topbar-popover absolute top-[calc(100%+8px)] left-0 z-50 max-h-[calc(100svh-5rem)] w-[420px] overflow-y-auto overscroll-contain p-2.5"
                    >
                      <div
                        className={
                          isModuleVisible('saved') ? 'grid grid-cols-2 gap-1' : ''
                        }
                      >
                        {primaryLinks}
                      </div>

                      {hasFeaturedNav && (
                        <div className="mt-2 space-y-0.5 border-t border-[var(--pt-border-subtle)] pt-2">
                          {featuredLinks}
                        </div>
                      )}

                      {visibleCategories.length > 0 && (
                        <div className="mt-2 grid grid-cols-2 gap-1 border-t border-[var(--pt-border-subtle)] pt-2">
                          {renderCategoryLinks()}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* Center (Desktop): Command Palette / Omni Search Trigger + Lazy Pixel Cat */}
          {!isEmbeddedSidePanel && (
            <div className="hidden h-full flex-1 items-center justify-center px-2 lg:flex">
              <div className="relative flex h-full w-full max-w-[340px] items-center">
                <button
                  type="button"
                  onClick={() => {
                    closeMenus()
                    setCommandOpen(true)
                  }}
                  className="flex h-9 w-full cursor-pointer items-center gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                  aria-label={messages.nav.searchToolsAria}
                >
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span className="flex-1 truncate text-left text-xs">
                    {workflowsNavCopy.searchPrompt(visibleToolCount)}
                  </span>
                  <kbd
                    className="shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.75rem] leading-none text-[var(--pt-ink-soft)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {shortcuts.search}
                  </kbd>
                </button>

                {catReady && !catHidden && catViewport === 'desktop' && (
                  <div className="absolute bottom-0 left-[calc(100%+8px)] h-full">
                    <Suspense fallback={null}>
                      <LazyTopbarPixelCat variant="desktop" />
                    </Suspense>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Center (Mobile): Minimal Lazy Pixel Cat Head */}
          {!isEmbeddedSidePanel && (
            <div className="flex flex-1 items-center justify-center lg:hidden">
              {catReady && !catHidden && catViewport === 'mobile' && (
                <Suspense fallback={null}>
                  <LazyTopbarPixelCat variant="mobile" />
                </Suspense>
              )}
            </div>
          )}

          {/* Right: Desktop Utility Actions + Mobile Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!isEmbeddedSidePanel && (
              <div className="hidden items-center gap-1 lg:flex">
                {airpaneIsLiveOrWaiting && !isAirpane && (
                  <Link
                    to="/airpane"
                    className="pt-topbar-btn"
                    title={workflowsNavCopy.airpaneLabel}
                    onClick={closeMenus}
                  >
                    <Radio className="h-3.5 w-3.5 shrink-0" />
                    {airpaneNavBadge}
                  </Link>
                )}

                {isModuleVisible('saved') && (
                  <Link
                    to="/saved"
                    className="pt-topbar-btn"
                    data-active={isSaved}
                    aria-label={messages.nav.saved}
                    title={messages.nav.saved}
                    onClick={closeMenus}
                  >
                    <Bookmark
                      className={`h-4 w-4 shrink-0 ${isSaved ? 'fill-current' : ''}`}
                    />
                    {visibleFavorites.length > 0 && (
                      <span className="pt-mono text-[0.75rem] tabular-nums opacity-80">
                        {visibleFavorites.length}
                      </span>
                    )}
                  </Link>
                )}

                <button
                  type="button"
                  className="pt-topbar-btn"
                  data-active={shelfOpen}
                  aria-label={workflowsNavCopy.shelfLabel}
                  aria-pressed={shelfOpen}
                  title={`${workflowsNavCopy.shelfLabel} (${shortcuts.shelf})`}
                  onClick={() => {
                    closeMenus()
                    setShelfOpen(!shelfOpen)
                  }}
                >
                  <Archive className="h-4 w-4 shrink-0" />
                  {shelfItems.length > 0 && (
                    <span className="pt-mono text-[0.75rem] tabular-nums opacity-85">
                      {shelfItems.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className="pt-topbar-btn"
                  data-active={splitOpen}
                  aria-label={workflowsNavCopy.splitLabel}
                  aria-pressed={splitOpen}
                  title={`${workflowsNavCopy.splitLabel} (${shortcuts.split})`}
                  onClick={() => {
                    closeMenus()
                    toggleSplitPane()
                  }}
                >
                  <Columns2 className="h-4 w-4 shrink-0" />
                </button>

                {canInstall && !isInstalled && (
                  <button
                    type="button"
                    className="pt-topbar-btn text-[var(--pt-accent)]"
                    aria-label={workflowsNavCopy.installApp}
                    title={workflowsNavCopy.installApp}
                    onClick={() => {
                      closeMenus()
                      void promptInstall()
                    }}
                  >
                    <Download className="h-4 w-4 shrink-0" />
                  </button>
                )}

                <Link
                  to="/settings"
                  className="pt-topbar-btn"
                  data-active={isSettings}
                  aria-label={messages.nav.openSettingsAria}
                  title={`${messages.nav.settings} · ${theme.nativeName}`}
                  onClick={closeMenus}
                >
                  <Settings className="h-4 w-4 shrink-0" />
                </Link>
              </div>
            )}

            {/* Mobile & Embedded Side-Panel Controls */}
            <div
              className={`items-center gap-2 ${
                isEmbeddedSidePanel ? 'flex' : 'flex lg:hidden'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  closeMenus()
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
                onClick={closeMenus}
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
          </div>
        </div>
      </header>

      {/* Mobile Top-Fixed Overlay Panel */}
      {mobileMenuOpen && (
        <div
          className={`fixed inset-x-0 top-14 bottom-0 z-40 ${
            isEmbeddedSidePanel ? '' : 'lg:hidden'
          }`}
        >
          <div
            aria-hidden="true"
            onClick={closeMenus}
            className="pt-mobile-nav-backdrop absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div
            id="pt-mobile-nav-panel"
            role="dialog"
            aria-modal="true"
            aria-label={messages.nav.primaryAria}
            className="pt-mobile-nav-sheet relative max-h-full overflow-y-auto overscroll-contain border-b-[1.5px] border-[var(--pt-border)] bg-[var(--pt-sidebar-bg)] shadow-2xl"
          >
            {renderMobileNavContent()}
          </div>
        </div>
      )}

      {/* Full-Width Main Canvas */}
      <div className="pt-main-canvas flex min-h-[calc(100svh-3.5rem)] w-full min-w-0 flex-col">
        <main
          className={`mx-auto w-full min-w-0 flex-1 ${
            isEmbeddedSidePanel
              ? 'px-3 py-3'
              : splitOpen
                ? 'px-3 py-3 sm:px-6 sm:py-5'
                : 'max-w-[1600px] px-3 py-4 sm:px-6 sm:py-5 lg:px-10'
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

        <footer className="mt-6 border-t border-[var(--pt-border-subtle)] px-3 py-5 sm:px-6 lg:px-10">
          <div
            className={`mx-auto flex w-full flex-col gap-3 ${
              splitOpen || isEmbeddedSidePanel ? '' : 'max-w-[1600px]'
            }`}
          >
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
              <div className="space-y-2.5">
                {(() => {
                  const footerFeaturedLinks = [
                    isModuleVisible('airpane') && {
                      to: '/airpane' as const,
                      label: workflowsNavCopy.airpaneLabel,
                    },
                    isModuleVisible('drop') && {
                      to: '/drop' as const,
                      label: workflowsNavCopy.dropLabel,
                    },
                    isModuleVisible('workflows') && {
                      to: '/workflows' as const,
                      label: workflowsNavCopy.label,
                    },
                    isModuleVisible('airlock') && {
                      to: '/airlock' as const,
                      label: workflowsNavCopy.airlockLabel,
                    },
                    isModuleVisible('hookbin') && {
                      to: '/hookbin' as const,
                      label: workflowsNavCopy.hookbinLabel,
                    },
                  ].filter(
                    (
                      item,
                    ): item is {
                      to: '/airpane' | '/drop' | '/workflows' | '/airlock' | '/hookbin'
                      label: string
                    } => Boolean(item),
                  )

                  if (footerFeaturedLinks.length === 0) return null

                  return (
                    <nav
                      aria-label="Featured utilities"
                      className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-mono text-xs text-[var(--pt-ink-soft)]"
                    >
                      {footerFeaturedLinks.map((item) => (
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
              </div>

              <div className="shrink-0">
                <ColophonStampCluster />
              </div>
            </div>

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
                  className="inline-flex items-center gap-1 transition-colors hover:text-[var(--pt-accent)]"
                >
                  <span>{messages.nav.feedback}</span>
                  {COFFEE_THANK_YOU_STATUS.active && (
                    <span className="text-[var(--pt-accent)] opacity-85">
                      ${COFFEE_THANK_YOU_STATUS.poolUsd}
                    </span>
                  )}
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
