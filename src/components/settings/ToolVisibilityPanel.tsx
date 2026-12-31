import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Images,
  Lock,
  Radio,
  Search,
  Webhook,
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
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  FEATURED_MODULE_IDS,
  useToolboxStore,
  type FeaturedModuleId,
} from '#/store/useToolboxStore'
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

const FEATURED_MODULES_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    description: string
    items: Record<
      FeaturedModuleId,
      { badge: string; name: string; description: string }
    >
  }
> = {
  en: {
    eyebrow: 'Sidebar & Home Deck',
    title: 'Signature Workflow Modules',
    description:
      'Toggle standalone workflow entries shown in the sidebar and home deck. Direct URLs stay accessible anytime.',
    items: {
      saved: {
        badge: 'SAVED',
        name: 'Saved',
        description: 'Show your bookmarked tools shortcut in the sidebar.',
      },
      workflows: {
        badge: 'BATCH',
        name: 'Batch Image Processor',
        description: 'Batch resize, crop, filter, watermark, strip EXIF & compress photos in one pass.',
      },
      airlock: {
        badge: 'SAFE',
        name: 'AI Privacy Airlock',
        description: 'Mask secrets & screenshots before pasting to AI, restore in 1 click.',
      },
      airpane: {
        badge: 'P2P',
        name: 'AirPane P2P',
        description: 'Local WebRTC phone-to-desktop file beam, live signature & scanner.',
      },
      drop: {
        badge: 'BURN',
        name: 'GhostDrop',
        description: 'Trace-free burn-after-reading sharing for text, photos & files up to 5 MB.',
      },
      hookbin: {
        badge: 'HOOK',
        name: 'HookBin Catcher',
        description: 'Instant public webhook catcher, mock replies & cURL replay.',
      },
    },
  },
  'zh-CN': {
    eyebrow: '侧边栏与首页入口',
    title: '高阶工作流模块',
    description:
      '自由开启或隐藏侧边栏和首页展示的独立工作流模块；关闭后仍可通过网址直接访问。',
    items: {
      saved: {
        badge: 'SAVED',
        name: '已收藏',
        description: '在侧边栏显示已收藏工具的快捷入口。',
      },
      workflows: {
        badge: '批量',
        name: '图片批处理',
        description: '一次把多张图片统一改尺寸、裁切、调色、加水印、去 EXIF 并压缩导出。',
      },
      airlock: {
        badge: 'SAFE',
        name: 'AI 隐私气闸舱',
        description: '发给 AI 前一键脱敏密钥与截图，收到回复秒还原。',
      },
      airpane: {
        badge: 'P2P',
        name: '双屏虫洞 P2P',
        description: '手机电脑点对点直传文件、手写签名板与无线扫码枪。',
      },
      drop: {
        badge: '即焚',
        name: '无痕闪传',
        description: '密码、证件照与文件发前本地加密，看完即焚，支持防盗水印与取件码。',
      },
      hookbin: {
        badge: 'HOOK',
        name: 'Webhook 捕获箱',
        description: '免登录临时公网回调抓包、Mock 响应与 cURL 回放。',
      },
    },
  },
  ja: {
    eyebrow: 'サイドバー＆ホーム',
    title: 'ワークフロー機能モジュール',
    description:
      'サイドバーやホームに表示される独立ワークフロー機能の表示・非表示を切り替えます。URL からの直接アクセスは維持されます。',
    items: {
      saved: {
        badge: 'SAVED',
        name: 'お気に入り',
        description: 'サイドバーにお気に入りツールの入口を表示します。',
      },
      workflows: {
        badge: '一括',
        name: '画像一括処理',
        description: 'リサイズ・切り抜き・透かし・圧縮をまとめて一括処理。',
      },
      airlock: {
        badge: 'SAFE',
        name: 'AI エアロック',
        description: 'AI 送信前に機密情報やスクショをマスクし、返信をワンクリック復元。',
      },
      airpane: {
        badge: 'P2P',
        name: 'AirPane P2P',
        description: 'スマホ・PC 間の WebRTC 直結転送、手書き署名、無線スキャナー。',
      },
      drop: {
        badge: '焼却',
        name: 'ゴースト転送',
        description: 'パスワード・写真・ファイルを端末内暗号化（最大5MB）。閲覧後即消去・透かし対応。',
      },
      hookbin: {
        badge: 'HOOK',
        name: 'HookBin 受信箱',
        description: '登録不要の一時公開 Webhook 受信、Mock 応答、cURL リプレイ。',
      },
    },
  },
}

const FEATURED_MODULE_ICONS: Record<FeaturedModuleId, typeof Images> = {
  saved: Bookmark,
  workflows: Images,
  airlock: Lock,
  airpane: Radio,
  drop: Flame,
  hookbin: Webhook,
}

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
            <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
              {tool.code}
            </span>
            <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
              {toolCopy.name}
            </span>
          </div>
          <p className="truncate text-xs text-[var(--pt-ink-muted)]">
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
  const featuredCopy = useLocalizedCopy(FEATURED_MODULES_COPY)
  const {
    hiddenModuleIds,
    isToolVisible,
    isModuleVisible,
    toggleToolVisibility,
    toggleModuleVisibility,
    setAllModulesVisible,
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
  const totalModulesCount = FEATURED_MODULE_IDS.length
  const visibleModulesCount = totalModulesCount - hiddenModuleIds.length
  const allModulesVisible = visibleModulesCount === totalModulesCount
  const allVisible = visibleCount === totalCount && allModulesVisible
  const noneVisible = visibleCount === 0 && visibleModulesCount === 0

  const matchingModules = trimmedQuery
    ? FEATURED_MODULE_IDS.filter((id) => {
        const q = trimmedQuery.toLowerCase()
        const item = featuredCopy.items[id]
        return (
          id.includes(q) ||
          item.badge.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        )
      })
    : FEATURED_MODULE_IDS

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
        <div className="space-y-4">
          {matchingModules.length > 0 && (
            <div className="space-y-2">
              <div className="pt-mono text-xs font-bold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
                {featuredCopy.title}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {matchingModules.map((moduleId) => {
                  const Icon = FEATURED_MODULE_ICONS[moduleId]
                  const item = featuredCopy.items[moduleId]
                  const visible = isModuleVisible(moduleId)
                  return (
                    <button
                      key={moduleId}
                      type="button"
                      role="switch"
                      aria-checked={visible}
                      onClick={() => toggleModuleVisibility(moduleId)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-3 border px-3 py-2 text-left transition-all',
                        visible
                          ? 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] opacity-65 hover:border-[var(--pt-border)] hover:opacity-85',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0 stroke-[1.6]',
                            visible
                              ? 'text-[var(--pt-accent)]'
                              : 'text-[var(--pt-ink-muted)]',
                          )}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                              {item.badge}
                            </span>
                            <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {item.name}
                            </span>
                          </div>
                          <p className="truncate text-xs text-[var(--pt-ink-muted)]">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        data-checked={visible ? 'true' : 'false'}
                        className={cn(
                          'pt-toggle-track relative inline-flex h-5 w-9 shrink-0 items-center transition-colors',
                          visible
                            ? 'bg-[var(--pt-accent)]'
                            : 'bg-[var(--pt-surface-alt)]',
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
                })}
              </div>
            </div>
          )}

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
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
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
          ) : matchingModules.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
              {messages.catalog.noMatchingTools}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Signature Workflow Modules (FLOW / SAFE / P2P / E2EE / HOOK) */}
          <div
            className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5 sm:p-4"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
                    {featuredCopy.eyebrow}
                  </span>
                  <h4 className="pt-display text-base font-bold leading-tight text-[var(--pt-ink)]">
                    {featuredCopy.title}
                  </h4>
                  <span className="pt-mono text-xs font-semibold text-[var(--pt-ink-muted)]">
                    {visibleModulesCount}/{totalModulesCount}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-[var(--pt-ink-muted)]">
                  {featuredCopy.description}
                </p>
              </div>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0 px-2.5 py-1 text-xs"
                onClick={() => setAllModulesVisible(!allModulesVisible)}
              >
                {allModulesVisible ? (
                  <EyeOff className="h-3 w-3" />
                ) : (
                  <Eye className="h-3 w-3" />
                )}
                <span>
                  {allModulesVisible
                    ? messages.settings.categoryHideAll
                    : messages.settings.categoryShowAll}
                </span>
              </ToolButton>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURED_MODULE_IDS.map((moduleId) => {
                const Icon = FEATURED_MODULE_ICONS[moduleId]
                const item = featuredCopy.items[moduleId]
                const visible = isModuleVisible(moduleId)
                return (
                  <button
                    key={moduleId}
                    type="button"
                    role="switch"
                    aria-checked={visible}
                    onClick={() => toggleModuleVisibility(moduleId)}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-3 border px-3 py-2 text-left transition-all',
                      visible
                        ? 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] opacity-65 hover:border-[var(--pt-border)] hover:opacity-85',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0 stroke-[1.6]',
                          visible
                            ? 'text-[var(--pt-accent)]'
                            : 'text-[var(--pt-ink-muted)]',
                        )}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                            {item.badge}
                          </span>
                          <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                            {item.name}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[var(--pt-ink-muted)]">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      data-checked={visible ? 'true' : 'false'}
                      className={cn(
                        'pt-toggle-track relative inline-flex h-5 w-9 shrink-0 items-center transition-colors',
                        visible
                          ? 'bg-[var(--pt-accent)]'
                          : 'bg-[var(--pt-surface-alt)]',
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
              })}
            </div>
          </div>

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
                        <span className="pt-mono text-[0.75rem] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
                          {category.hallZone}
                        </span>
                        <h4 className="pt-display text-base font-bold leading-tight text-[var(--pt-ink)]">
                          {catCopy.name}
                        </h4>
                        <span className="pt-mono text-xs font-semibold text-[var(--pt-ink-muted)]">
                          {catVisibleCount}/{totalInCategory}
                        </span>
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 text-[var(--pt-ink-muted)] transition-transform',
                            isExpanded ? 'rotate-180' : '',
                          )}
                        />
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-[var(--pt-ink-muted)]">
                        {catCopy.description}
                      </p>
                    </div>
                  </button>

                  <ToolButton
                    variant="ghost"
                    size="sm"
                    className="shrink-0 px-2.5 py-1 text-xs"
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
                            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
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
        </div>
      )}
    </ToolPanel>
  )
}
