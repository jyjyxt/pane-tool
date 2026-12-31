import {
  Check,
  CheckCircle2,
  CopyPlus,
  Download,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  CustomPackModal,
  type CustomPackModalDraft,
} from '#/components/catalog/CustomPackModal'
import { ToolBadge, ToolButton, cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { formatPackBytes, useOfflinePacks } from '#/lib/offlinePacks'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import {
  ALL_PACK_ICON,
  MAX_CUSTOM_PACKS,
  WORKSPACE_PACKS,
  buildWorkspacePackShareUrl,
  isBuiltinWorkspacePackId,
  type BuiltinWorkspacePackId,
  type WorkspacePack,
  type WorkspacePackId,
} from '#/tools/packs'

const PACK_BAR_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    label: string
    allTools: string
    allToolsTagline: (total: number) => string
    toolsCount: (n: number) => string
    copyLink: string
    copyShareLink: string
    linkCopied: string
    resetAll: string
    activeHint: (name: string, count: number, searchKey: string) => string
    sharedPreviewHint: (name: string, count: number) => string
    cardsSubtitle: string
    newCustomPack: string
    newCustomPackShort: string
    customBadge: string
    sharedBadge: string
    editPack: string
    forkPack: string
    saveSharedPack: string
    editAndSave: string
    customSectionLabel: string
    offlineReady: string
    saveOffline: (size: string) => string
    updateOffline: (delta: string) => string
    removeOffline: string
    cachingProgress: (done: number, total: number) => string
    cancelCache: string
    offlineReadyTitle: string
  }
> = {
  en: {
    eyebrow: 'Workspace Packs',
    label: 'Scene Packs',
    allTools: 'All Tools',
    allToolsTagline: (total) => `Complete catalog (${total} utilities)`,
    toolsCount: (n) => `${n} tools`,
    copyLink: 'Copy Pack Link',
    copyShareLink: 'Share Link',
    linkCopied: 'Link Copied',
    resetAll: 'Show All',
    activeHint: (name, count, searchKey) =>
      `${name} active (${count} tools) — sidebar & ${searchKey} search filtered`,
    sharedPreviewHint: (name, count) =>
      `Previewing shared pack "${name}" (${count} tools) — save locally to keep it`,
    cardsSubtitle:
      'Switch to a built-in role pack or create your own custom packs in one click (without losing manual toggles), and share via URL.',
    newCustomPack: 'New Custom Pack',
    newCustomPackShort: 'Custom',
    customBadge: 'Custom',
    sharedBadge: 'Shared',
    editPack: 'Edit',
    forkPack: 'Customize Copy',
    saveSharedPack: 'Save to My Packs',
    editAndSave: 'Edit & Save',
    customSectionLabel: 'Custom',
    offlineReady: 'Offline Ready',
    saveOffline: (size) => `Cache Offline (${size})`,
    updateOffline: (delta) => `Update (+${delta})`,
    removeOffline: 'Remove Cache',
    cachingProgress: (done, total) => `Caching ${done}/${total}`,
    cancelCache: 'Cancel',
    offlineReadyTitle: 'Cached for offline use',
  },
  'zh-CN': {
    eyebrow: '职业 / 自定义工具包',
    label: '场景工具包',
    allTools: '全部工具',
    allToolsTagline: (total) => `显示全部 ${total} 款完整工具目录`,
    toolsCount: (n) => `${n} 款`,
    copyLink: '复制工具包链接',
    copyShareLink: '复制分享链接',
    linkCopied: '已复制链接',
    resetAll: '切回全部',
    activeHint: (name, count, searchKey) =>
      `当前为「${name}」（${count} 款工具）— 首页、侧边栏与 ${searchKey} 搜索已同步过滤`,
    sharedPreviewHint: (name, count) =>
      `正在预览分享的自定义工具包「${name}」（${count} 款）— 保存后可随时切换`,
    cardsSubtitle:
      '一键切换内置职业场景包，或自由创建、编辑多套专属自定义工具包（不覆盖手动开关），并支持生成分享链接。',
    newCustomPack: '新建自定义工具包',
    newCustomPackShort: '自定义',
    customBadge: '自定义',
    sharedBadge: '分享预览',
    editPack: '编辑',
    forkPack: '复制为自定义',
    saveSharedPack: '保存到我的工具包',
    editAndSave: '编辑后保存',
    customSectionLabel: '自定义',
    offlineReady: '离线就绪',
    saveOffline: (size) => `离线下载 (${size})`,
    updateOffline: (delta) => `增量更新 (+${delta})`,
    removeOffline: '清理离线缓存',
    cachingProgress: (done, total) => `缓存中 ${done}/${total}`,
    cancelCache: '取消',
    offlineReadyTitle: '已缓存，断网可用',
  },
  ja: {
    eyebrow: 'ワークスペース・カスタムパック',
    label: 'シーンパック',
    allTools: 'すべて表示',
    allToolsTagline: (total) => `全 ${total} 種類のツールを表示`,
    toolsCount: (n) => `${n} 件`,
    copyLink: 'パックURLをコピー',
    copyShareLink: '共有URL',
    linkCopied: 'コピー済み',
    resetAll: 'すべてに戻す',
    activeHint: (name, count, searchKey) =>
      `「${name}」適用中（${count} 件）— サイドバー・${searchKey} 検索も同期`,
    sharedPreviewHint: (name, count) =>
      `共有パック「${name}」（${count} 件）をプレビュー中 — ローカルに保存できます`,
    cardsSubtitle:
      '標準のシーンパック切替や、自分専用のカスタムパック作成・編集・URL共有ができます。',
    newCustomPack: 'カスタムパック作成',
    newCustomPackShort: 'カスタム',
    customBadge: 'カスタム',
    sharedBadge: '共有中',
    editPack: '編集',
    forkPack: '複製して編集',
    saveSharedPack: 'マイパックに保存',
    editAndSave: '編集して保存',
    customSectionLabel: 'カスタム',
    offlineReady: 'オフライン済',
    saveOffline: (size) => `オフライン保存 (${size})`,
    updateOffline: (delta) => `差分更新 (+${delta})`,
    removeOffline: 'キャッシュ削除',
    cachingProgress: (done, total) => `保存中 ${done}/${total}`,
    cancelCache: '中止',
    offlineReadyTitle: 'オフラインキャッシュ済み',
  },
}

export function WorkspacePackBar({
  totalTools,
  variant = 'compact',
  onPackChange,
}: {
  totalTools: number
  variant?: 'compact' | 'cards'
  onPackChange?: (pack: WorkspacePack | null) => void
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(PACK_BAR_COPY)
  const shortcuts = useShortcutLabels()
  const {
    activePackId,
    activePack,
    customPacks,
    sharedPreviewPack,
    setActivePackId,
    getPackById,
    saveSharedPack,
  } = useToolboxStore()
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [modalDraft, setModalDraft] = useState<CustomPackModalDraft | null>(null)
  const {
    supported: offlineSupported,
    isOnline,
    statuses: offlineStatuses,
    progressByPack: offlineProgress,
    installPack,
    cancelDownload,
    removePack,
  } = useOfflinePacks()

  const handleSelect = (packId: WorkspacePackId | null) => {
    setActivePackId(packId)
    onPackChange?.(getPackById(packId))
  }

  const handleCopyShareLink = async (pack: WorkspacePack) => {
    const url = buildWorkspacePackShareUrl(pack)
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(pack.id)
      window.setTimeout(
        () => setCopiedId((cur) => (cur === pack.id ? null : cur)),
        1800,
      )
    } catch {
      // ignore clipboard errors
    }
  }

  const handleSaveSharedPack = () => {
    const saved = saveSharedPack()
    if (saved) {
      onPackChange?.(saved)
    }
  }

  const AllIcon = ALL_PACK_ICON
  const canCreateMore = customPacks.length < MAX_CUSTOM_PACKS
  const renderedPacks: WorkspacePack[] = [
    ...WORKSPACE_PACKS,
    ...customPacks,
    ...(sharedPreviewPack ? [sharedPreviewPack] : []),
  ]

  if (variant === 'cards') {
    return (
      <>
        <div className="mb-5 space-y-3 border-b border-[var(--pt-border-subtle)] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 pt-mono text-xs font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.eyebrow}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.cardsSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={!canCreateMore}
                onClick={() => setModalDraft({ mode: 'create' })}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.newCustomPack}</span>
              </ToolButton>
              {activePack && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleSelect(null)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetAll}</span>
                </ToolButton>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {/* All tools reset card */}
            <button
              type="button"
              onClick={() => handleSelect(null)}
              aria-pressed={activePackId === null}
              className={cn(
                'flex cursor-pointer flex-col justify-between border p-3 text-left transition-all',
                activePackId === null
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <AllIcon className="h-4 w-4 shrink-0" />
                <span className="pt-mono text-[0.75rem] font-bold opacity-85">
                  {copy.toolsCount(totalTools)}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-xs font-bold">{copy.allTools}</div>
                <p
                  className={cn(
                    'mt-0.5 text-xs leading-snug',
                    activePackId === null
                      ? 'opacity-90'
                      : 'text-[var(--pt-ink-muted)]',
                  )}
                >
                  {copy.allToolsTagline(totalTools)}
                </p>
              </div>
            </button>

            {renderedPacks.map((pack) => {
              const Icon = pack.icon
              const active = activePackId === pack.id
              const localized = pack.copy[locale]
              const copied = copiedId === pack.id
              const isCustom = Boolean(pack.isCustom)
              const isShared = Boolean(pack.isSharedPreview)
              const builtinId =
                !isCustom && !isShared && isBuiltinWorkspacePackId(pack.id)
                  ? (pack.id as BuiltinWorkspacePackId)
                  : null
              const offlineStatus = builtinId ? offlineStatuses[builtinId] : undefined
              const dlProgress = builtinId ? offlineProgress[builtinId] : undefined
              return (
                <div
                  key={pack.id}
                  className={cn(
                    'flex flex-col justify-between border p-3 transition-all',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(active ? null : pack.id)}
                    aria-pressed={active}
                    className="cursor-pointer text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'inline-flex h-6 w-6 items-center justify-center border',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {offlineStatus?.isInstalled && !offlineStatus.hasUpdate && (
                          <ToolBadge tone="success" className="normal-case tracking-normal">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{copy.offlineReady}</span>
                          </ToolBadge>
                        )}
                        {isShared ? (
                          <ToolBadge tone="accent2">
                            {copy.sharedBadge}
                          </ToolBadge>
                        ) : isCustom ? (
                          <ToolBadge tone="neutral">
                            {copy.customBadge}
                          </ToolBadge>
                        ) : null}
                        <ToolBadge tone={active ? 'accent' : 'neutral'}>
                          {copy.toolsCount(pack.toolIds.length)}
                          {offlineStatus ? ` · ${formatPackBytes(offlineStatus.packBytes)}` : ''}
                        </ToolBadge>
                      </div>
                    </div>
                    <div className="mt-2.5">
                      <div className="truncate text-xs font-bold text-[var(--pt-ink)]">
                        {localized.name}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-[var(--pt-ink-muted)]">
                        {localized.tagline}
                      </p>
                    </div>
                  </button>

                  {builtinId && offlineSupported && offlineStatus && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2">
                      {dlProgress ? (
                        <>
                          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-soft)]">
                            {copy.cachingProgress(dlProgress.completed, dlProgress.total)}
                          </span>
                          <button
                            type="button"
                            onClick={() => cancelDownload(builtinId)}
                            className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                          >
                            <X className="h-3 w-3" />
                            <span>{copy.cancelCache}</span>
                          </button>
                        </>
                      ) : !offlineStatus.isInstalled ? (
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => void installPack(builtinId)}
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Download className="h-3 w-3" />
                          <span>
                            {copy.saveOffline(
                              formatPackBytes(
                                offlineStatus.deltaBytes > 0
                                  ? offlineStatus.deltaBytes
                                  : offlineStatus.packBytes,
                              ),
                            )}
                          </span>
                        </button>
                      ) : (
                        <>
                          {offlineStatus.hasUpdate ? (
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => void installPack(builtinId)}
                              className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>
                                {copy.updateOffline(formatPackBytes(offlineStatus.deltaBytes))}
                              </span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-success)]">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{copy.offlineReady}</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void removePack(builtinId)}
                            className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>{copy.removeOffline}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
                    {isShared ? (
                      <>
                        <button
                          type="button"
                          onClick={handleSaveSharedPack}
                          disabled={!canCreateMore}
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline disabled:opacity-45"
                        >
                          <Save className="h-3 w-3" />
                          <span>{copy.saveSharedPack}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!canCreateMore}
                          onClick={() =>
                            setModalDraft({ mode: 'create', seedPack: pack })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)] disabled:opacity-45"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{copy.editAndSave}</span>
                        </button>
                      </>
                    ) : isCustom ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setModalDraft({ mode: 'edit', pack })}
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{copy.editPack}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink(pack)}
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>{copy.linkCopied}</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="h-3 w-3" />
                              <span>{copy.copyShareLink}</span>
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!canCreateMore}
                          onClick={() =>
                            setModalDraft({ mode: 'create', seedPack: pack })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)] disabled:opacity-45"
                        >
                          <CopyPlus className="h-3 w-3" />
                          <span>{copy.forkPack}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink(pack)}
                          className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>{copy.linkCopied}</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="h-3 w-3" />
                              <span>{copy.copyLink}</span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <CustomPackModal
          draft={modalDraft}
          onClose={() => setModalDraft(null)}
          onSaved={(pack) => onPackChange?.(pack)}
        />
      </>
    )
  }

  return (
    <>
      <div
        className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
        style={{ borderRadius: 'var(--pt-radius-card)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 pr-1 pt-mono text-[0.75rem] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{copy.label}</span>
          </span>

          <button
            type="button"
            onClick={() => handleSelect(null)}
            aria-pressed={activePackId === null}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs font-semibold transition-all',
              activePackId === null
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
            )}
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <AllIcon className="h-3 w-3" />
            <span>{copy.allTools}</span>
            <span className="opacity-70">{totalTools}</span>
          </button>

          {WORKSPACE_PACKS.map((pack) => {
            const Icon = pack.icon
            const active = activePackId === pack.id
            const localized = pack.copy[locale]
            const builtinId = pack.id as BuiltinWorkspacePackId
            const offlineStatus = offlineStatuses[builtinId]
            return (
              <button
                key={pack.id}
                type="button"
                title={
                  offlineStatus?.isInstalled
                    ? `${localized.tagline} · ${copy.offlineReadyTitle}`
                    : localized.tagline
                }
                onClick={() => handleSelect(active ? null : pack.id)}
                aria-pressed={active}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs font-semibold transition-all',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <Icon className="h-3 w-3" />
                <span>{localized.shortName}</span>
                <span className="opacity-70">{pack.toolIds.length}</span>
                {offlineStatus && (
                  <span className="opacity-70">
                    · {formatPackBytes(offlineStatus.packBytes)}
                  </span>
                )}
                {offlineStatus?.isInstalled && (
                  <CheckCircle2
                    className={cn(
                      'h-3 w-3 shrink-0',
                      active ? 'text-[var(--pt-accent-ink)]' : 'text-[var(--pt-success)]',
                    )}
                    aria-label={copy.offlineReady}
                  />
                )}
              </button>
            )
          })}

          {customPacks.map((pack) => {
            const Icon = pack.icon
            const active = activePackId === pack.id
            const localized = pack.copy[locale]
            return (
              <button
                key={pack.id}
                type="button"
                title={localized.tagline}
                onClick={() => handleSelect(active ? null : pack.id)}
                aria-pressed={active}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs font-semibold transition-all',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-accent)]/45 bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <Icon className="h-3 w-3" />
                <span className="max-w-[130px] truncate">
                  {localized.shortName}
                </span>
                <span className="opacity-70">{pack.toolIds.length}</span>
              </button>
            )
          })}

          {sharedPreviewPack && (
            <button
              type="button"
              title={sharedPreviewPack.copy[locale].tagline}
              onClick={() =>
                handleSelect(
                  activePackId === sharedPreviewPack.id
                    ? null
                    : sharedPreviewPack.id,
                )
              }
              aria-pressed={activePackId === sharedPreviewPack.id}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs font-semibold transition-all',
                activePackId === sharedPreviewPack.id
                  ? 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]'
                  : 'border-[var(--pt-accent-2)] bg-[var(--pt-surface)] text-[var(--pt-ink)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <sharedPreviewPack.icon className="h-3 w-3" />
              <span className="max-w-[130px] truncate">
                {sharedPreviewPack.copy[locale].shortName}
              </span>
              <span className="opacity-75">
                {sharedPreviewPack.toolIds.length}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={!canCreateMore}
            onClick={() => setModalDraft({ mode: 'create' })}
            className="inline-flex cursor-pointer items-center gap-1 border border-dashed border-[var(--pt-border)] bg-transparent px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-accent)] transition-all hover:border-[var(--pt-accent)] hover:bg-[var(--pt-surface)] disabled:cursor-not-allowed disabled:opacity-45"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Plus className="h-3 w-3" />
            <span>{copy.newCustomPackShort}</span>
          </button>
        </div>

        {activePack && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2 text-xs">
            <span className="text-[var(--pt-ink-soft)]">
              {activePack.isSharedPreview
                ? copy.sharedPreviewHint(
                    activePack.copy[locale].name,
                    activePack.toolIds.length,
                  )
                : copy.activeHint(
                    activePack.copy[locale].name,
                    activePack.toolIds.length,
                    shortcuts.search,
                  )}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {activePack.isSharedPreview ? (
                <>
                  <button
                    type="button"
                    disabled={!canCreateMore}
                    onClick={handleSaveSharedPack}
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline disabled:opacity-45"
                  >
                    <Save className="h-3 w-3" />
                    <span>{copy.saveSharedPack}</span>
                  </button>
                  <span className="text-[var(--pt-border)]">|</span>
                  <button
                    type="button"
                    disabled={!canCreateMore}
                    onClick={() =>
                      setModalDraft({ mode: 'create', seedPack: activePack })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)] disabled:opacity-45"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{copy.editAndSave}</span>
                  </button>
                </>
              ) : activePack.isCustom ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setModalDraft({ mode: 'edit', pack: activePack })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{copy.editPack}</span>
                  </button>
                  <span className="text-[var(--pt-border)]">|</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(activePack)}
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline"
                  >
                    {copiedId === activePack.id ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>{copy.linkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3 w-3" />
                        <span>{copy.copyShareLink}</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <>
                  {offlineSupported &&
                    isBuiltinWorkspacePackId(activePack.id) &&
                    (() => {
                      const bId = activePack.id as BuiltinWorkspacePackId
                      const st = offlineStatuses[bId]
                      const prog = offlineProgress[bId]
                      if (!st) return null
                      return (
                        <>
                          {prog ? (
                            <button
                              type="button"
                              onClick={() => cancelDownload(bId)}
                              className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
                            >
                              <X className="h-3 w-3" />
                              <span>
                                {copy.cachingProgress(prog.completed, prog.total)} ({copy.cancelCache})
                              </span>
                            </button>
                          ) : !st.isInstalled ? (
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => void installPack(bId)}
                              className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Download className="h-3 w-3" />
                              <span>
                                {copy.saveOffline(
                                  formatPackBytes(
                                    st.deltaBytes > 0 ? st.deltaBytes : st.packBytes,
                                  ),
                                )}
                              </span>
                            </button>
                          ) : (
                            <>
                              {st.hasUpdate ? (
                                <button
                                  type="button"
                                  disabled={!isOnline}
                                  onClick={() => void installPack(bId)}
                                  className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  <span>
                                    {copy.updateOffline(formatPackBytes(st.deltaBytes))}
                                  </span>
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-success)]">
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>{copy.offlineReady}</span>
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => void removePack(bId)}
                                className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>{copy.removeOffline}</span>
                              </button>
                            </>
                          )}
                          <span className="text-[var(--pt-border)]">|</span>
                        </>
                      )
                    })()}
                  <button
                    type="button"
                    disabled={!canCreateMore}
                    onClick={() =>
                      setModalDraft({ mode: 'create', seedPack: activePack })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)] disabled:opacity-45"
                  >
                    <CopyPlus className="h-3 w-3" />
                    <span>{copy.forkPack}</span>
                  </button>
                  <span className="text-[var(--pt-border)]">|</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(activePack)}
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:underline"
                  >
                    {copiedId === activePack.id ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>{copy.linkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3 w-3" />
                        <span>{copy.copyLink}</span>
                      </>
                    )}
                  </button>
                </>
              )}
              <span className="text-[var(--pt-border)]">|</span>
              <button
                type="button"
                onClick={() => handleSelect(null)}
                className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{copy.resetAll}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <CustomPackModal
        draft={modalDraft}
        onClose={() => setModalDraft(null)}
        onSaved={(pack) => onPackChange?.(pack)}
      />
    </>
  )
}
