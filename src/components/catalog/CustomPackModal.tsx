import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ToolBadge,
  ToolButton,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useToolboxStore } from '#/store/useToolboxStore'
import { catalogRepository } from '#/tools/catalog/repository'
import { TOOL_CATEGORIES } from '#/tools/categories'
import { ToolIcon } from '#/tools/icons'
import {
  CUSTOM_PACK_ICON_OPTIONS,
  MAX_CUSTOM_PACKS,
  MAX_CUSTOM_PACK_NAME_LENGTH,
  MAX_CUSTOM_PACK_TAGLINE_LENGTH,
  MAX_TOOLS_PER_CUSTOM_PACK,
  WORKSPACE_PACKS,
  type CustomPackIconId,
  type WorkspacePack,
  type WorkspacePackToolRef,
} from '#/tools/packs'
import type {
  CatalogPageResult,
  ToolCategoryId,
  ToolSummary,
} from '#/tools/types'

export type CustomPackModalDraft =
  | { mode: 'create'; seedPack?: WorkspacePack }
  | { mode: 'edit'; pack: WorkspacePack }

const MODAL_PAGE_SIZE = 18

const MODAL_COPY: Record<
  LocaleId,
  {
    createTitle: string
    forkTitle: string
    editTitle: string
    eyebrow: string
    nameLabel: string
    namePlaceholder: string
    taglineLabel: string
    taglinePlaceholder: string
    iconLabel: string
    quickFillLabel: string
    importFavorites: (n: number) => string
    appendBuiltinPlaceholder: string
    clearSelected: string
    catalogHeading: string
    searchPlaceholder: string
    allCategories: string
    selectedHeading: (n: number, max: number) => string
    selectedEmpty: string
    noResults: string
    cancel: string
    saveCreate: string
    saveEdit: string
    deletePack: string
    confirmDelete: string
    validationNeedName: string
    validationNeedTools: string
    validationMaxPacks: (max: number) => string
    forkSuffix: string
    closeAria: string
    moveUp: string
    moveDown: string
    removeTool: string
  }
> = {
  en: {
    createTitle: 'New Custom Pack',
    forkTitle: 'Customize from Pack',
    editTitle: 'Edit Custom Pack',
    eyebrow: 'Custom Workspace Pack',
    nameLabel: 'Pack Name',
    namePlaceholder: 'e.g. Daily Dev Kit',
    taglineLabel: 'Short Note (optional)',
    taglinePlaceholder: 'e.g. JSON, Regex, JWT & image compression',
    iconLabel: 'Icon',
    quickFillLabel: 'Quick Add:',
    importFavorites: (n) => `From Bookmarks (${n})`,
    appendBuiltinPlaceholder: '+ Append Built-in Pack…',
    clearSelected: 'Clear',
    catalogHeading: 'Browse Tools',
    searchPlaceholder: 'Search tools by name, ID, or keyword…',
    allCategories: 'All',
    selectedHeading: (n, max) => `Selected (${n}/${max})`,
    selectedEmpty: 'Click tools on the left to add them to your custom pack.',
    noResults: 'No matching tools found.',
    cancel: 'Cancel',
    saveCreate: 'Save & Activate',
    saveEdit: 'Save Changes',
    deletePack: 'Delete Pack',
    confirmDelete: 'Click again to delete',
    validationNeedName: 'Please enter a pack name.',
    validationNeedTools: 'Select at least 1 tool.',
    validationMaxPacks: (max) => `Maximum ${max} custom packs reached.`,
    forkSuffix: ' (Custom)',
    closeAria: 'Close custom pack editor',
    moveUp: 'Move up',
    moveDown: 'Move down',
    removeTool: 'Remove',
  },
  'zh-CN': {
    createTitle: '新建自定义工具包',
    forkTitle: '复制并自定义工具包',
    editTitle: '编辑自定义工具包',
    eyebrow: '自定义场景工具包',
    nameLabel: '工具包名称',
    namePlaceholder: '例如：我的日常开发 / 运营做图',
    taglineLabel: '简介说明（可选）',
    taglinePlaceholder: '例如：常用 JSON、正则、JWT 与图片压缩',
    iconLabel: '图标',
    quickFillLabel: '快捷导入：',
    importFavorites: (n) => `导入收藏 (${n})`,
    appendBuiltinPlaceholder: '+ 追加内置工具包…',
    clearSelected: '清空已选',
    catalogHeading: '挑选工具',
    searchPlaceholder: '搜索工具名称、ID 或关键词…',
    allCategories: '全部',
    selectedHeading: (n, max) => `已选工具 (${n}/${max})`,
    selectedEmpty: '点击左侧工具即可加入此自定义工具包。',
    noResults: '未找到匹配的工具。',
    cancel: '取消',
    saveCreate: '保存并启用',
    saveEdit: '保存修改',
    deletePack: '删除工具包',
    confirmDelete: '再次点击确认删除',
    validationNeedName: '请填写工具包名称',
    validationNeedTools: '请至少选择 1 款工具',
    validationMaxPacks: (max) => `最多支持创建 ${max} 个自定义工具包`,
    forkSuffix: '（自定义）',
    closeAria: '关闭自定义工具包编辑器',
    moveUp: '上移',
    moveDown: '下移',
    removeTool: '移除',
  },
  ja: {
    createTitle: 'カスタムパックを作成',
    forkTitle: 'パックを複製してカスタマイズ',
    editTitle: 'カスタムパックを編集',
    eyebrow: 'カスタムワークスペースパック',
    nameLabel: 'パック名',
    namePlaceholder: '例：毎日の開発セット',
    taglineLabel: '説明メモ（任意）',
    taglinePlaceholder: '例：JSON・正規表現・画像圧縮など',
    iconLabel: 'アイコン',
    quickFillLabel: 'クイック追加：',
    importFavorites: (n) => `お気に入りから (${n})`,
    appendBuiltinPlaceholder: '+ 標準パックを追加…',
    clearSelected: 'クリア',
    catalogHeading: 'ツールを選択',
    searchPlaceholder: 'ツール名・ID・キーワードで検索…',
    allCategories: 'すべて',
    selectedHeading: (n, max) => `選択済み (${n}/${max})`,
    selectedEmpty: '左側のツールをクリックして追加してください。',
    noResults: '一致するツールがありません。',
    cancel: 'キャンセル',
    saveCreate: '保存して適用',
    saveEdit: '変更を保存',
    deletePack: 'パックを削除',
    confirmDelete: 'もう一度クリックで削除',
    validationNeedName: 'パック名を入力してください',
    validationNeedTools: 'ツールを1つ以上選択してください',
    validationMaxPacks: (max) => `カスタムパックは最大 ${max} 件までです`,
    forkSuffix: '（カスタム）',
    closeAria: 'カスタムパック編集を閉じる',
    moveUp: '上へ',
    moveDown: '下へ',
    removeTool: '削除',
  },
}

export function CustomPackModal({
  draft,
  onClose,
  onSaved,
}: {
  draft: CustomPackModalDraft | null
  onClose: () => void
  onSaved?: (pack: WorkspacePack | null) => void
}) {
  const { locale, getCategoryCopy, getToolCopy } = useI18n()
  const copy = useLocalizedCopy(MODAL_COPY)
  const {
    favorites,
    customPacks,
    createCustomPack,
    updateCustomPack,
    deleteCustomPack,
  } = useToolboxStore()

  const nameInputRef = useRef<HTMLInputElement>(null)
  const requestedIdsRef = useRef<Set<string>>(new Set())
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [icon, setIcon] = useState<CustomPackIconId>('folder')
  const [selectedTools, setSelectedTools] = useState<WorkspacePackToolRef[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [importingFavorites, setImportingFavorites] = useState(false)

  // Catalog picker state
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<ToolCategoryId | 'all'>('all')
  const [page, setPage] = useState(1)
  const [catalogPage, setCatalogPage] = useState<CatalogPageResult | null>(null)
  const [loadingCatalog, setLoadingCatalog] = useState(false)
  const [summaryMap, setSummaryMap] = useState<Record<string, ToolSummary>>({})

  // Initialize form state whenever a new draft opens
  useEffect(() => {
    if (!draft) return
    requestedIdsRef.current.clear()
    setConfirmDelete(false)
    setQuery('')
    setCategoryFilter('all')
    setPage(1)

    if (draft.mode === 'edit') {
      const pack = draft.pack
      setName(pack.copy[locale].name)
      setTagline(pack.rawTagline ?? '')
      setIcon(pack.iconId ?? 'folder')
      setSelectedTools([...pack.tools])
    } else if (draft.seedPack) {
      const seed = draft.seedPack
      const baseName = seed.copy[locale].name
      const nextName = seed.isSharedPreview
        ? baseName
        : `${baseName}${copy.forkSuffix}`.slice(0, MAX_CUSTOM_PACK_NAME_LENGTH)
      setName(nextName)
      setTagline(
        seed.isCustom ? (seed.rawTagline ?? '') : seed.copy[locale].tagline,
      )
      setIcon(seed.iconId ?? 'sparkles')
      setSelectedTools([...seed.tools])
    } else {
      setName('')
      setTagline('')
      setIcon('folder')
      setSelectedTools([])
    }

    window.setTimeout(() => nameInputRef.current?.focus(), 20)
  }, [draft, locale, copy.forkSuffix])

  // Escape to close & prevent background scroll
  useEffect(() => {
    if (!draft) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [draft, onClose])

  // Reset browse page when query or category changes
  useEffect(() => {
    setPage(1)
  }, [query, categoryFilter])

  // Load paginated catalog tools for the left picker
  useEffect(() => {
    if (!draft) return
    let cancelled = false
    setLoadingCatalog(true)
    const delay = query.trim() ? 140 : 0
    const timer = window.setTimeout(() => {
      void catalogRepository
        .listTools({
          category: categoryFilter,
          query,
          page,
          pageSize: MODAL_PAGE_SIZE,
        })
        .then((res) => {
          if (cancelled) return
          setCatalogPage(res)
          setSummaryMap((prev) => {
            let changed = false
            const next = { ...prev }
            for (const item of res.items) {
              if (!next[item.id]) {
                next[item.id] = item
                changed = true
              }
            }
            return changed ? next : prev
          })
        })
        .finally(() => {
          if (!cancelled) setLoadingCatalog(false)
        })
    }, delay)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [draft, categoryFilter, query, page])

  // Ensure all selected tools have their localized metadata loaded
  useEffect(() => {
    if (!draft || selectedTools.length === 0) return
    const missingIds = selectedTools
      .map((t) => t.id)
      .filter((id) => !summaryMap[id] && !requestedIdsRef.current.has(id))
    if (missingIds.length === 0) return

    for (const id of missingIds) {
      requestedIdsRef.current.add(id)
    }

    let cancelled = false
    const loadMissing = async () => {
      const fetched: ToolSummary[] = []
      for (let i = 0; i < missingIds.length; i += 100) {
        const chunk = missingIds.slice(i, i + 100)
        try {
          const res = await catalogRepository.listTools({
            ids: chunk,
            page: 1,
            pageSize: chunk.length,
          })
          fetched.push(...res.items)
        } catch {
          // ignore chunk failure
        }
      }
      if (cancelled || fetched.length === 0) return
      setSummaryMap((prev) => {
        const next = { ...prev }
        for (const item of fetched) {
          next[item.id] = item
        }
        return next
      })
    }
    void loadMissing()
    return () => {
      cancelled = true
    }
  }, [draft, selectedTools, summaryMap])

  const selectedIdSet = useMemo(
    () => new Set(selectedTools.map((t) => t.id)),
    [selectedTools],
  )

  if (!draft) return null

  const atPackLimit =
    draft.mode === 'create' && customPacks.length >= MAX_CUSTOM_PACKS
  const trimmedName = name.trim()
  const canSave =
    trimmedName.length > 0 && selectedTools.length > 0 && !atPackLimit

  const toggleTool = (tool: ToolSummary) => {
    setSelectedTools((prev) => {
      if (prev.some((t) => t.id === tool.id)) {
        return prev.filter((t) => t.id !== tool.id)
      }
      if (prev.length >= MAX_TOOLS_PER_CUSTOM_PACK) return prev
      return [...prev, { id: tool.id, category: tool.category }]
    })
  }

  const removeToolAt = (toolId: string) => {
    setSelectedTools((prev) => prev.filter((t) => t.id !== toolId))
  }

  const moveTool = (index: number, delta: -1 | 1) => {
    setSelectedTools((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const appendToolRefs = (refs: readonly WorkspacePackToolRef[]) => {
    setSelectedTools((prev) => {
      const seen = new Set(prev.map((t) => t.id))
      const next = [...prev]
      for (const ref of refs) {
        if (seen.has(ref.id)) continue
        if (next.length >= MAX_TOOLS_PER_CUSTOM_PACK) break
        seen.add(ref.id)
        next.push(ref)
      }
      return next
    })
  }

  const handleImportFavorites = async () => {
    if (favorites.length === 0 || importingFavorites) return
    setImportingFavorites(true)
    try {
      const limited = favorites.slice(0, MAX_TOOLS_PER_CUSTOM_PACK)
      const fetched: ToolSummary[] = []
      for (let i = 0; i < limited.length; i += 100) {
        const chunk = limited.slice(i, i + 100)
        const res = await catalogRepository.listTools({
          ids: chunk,
          page: 1,
          pageSize: chunk.length,
        })
        fetched.push(...res.items)
      }
      setSummaryMap((prev) => {
        const next = { ...prev }
        for (const item of fetched) next[item.id] = item
        return next
      })
      appendToolRefs(
        fetched.map((item) => ({ id: item.id, category: item.category })),
      )
    } finally {
      setImportingFavorites(false)
    }
  }

  const handleAppendBuiltin = (packId: string) => {
    const pack = WORKSPACE_PACKS.find((p) => p.id === packId)
    if (!pack) return
    appendToolRefs(pack.tools)
  }

  const handleSave = () => {
    if (!canSave) return
    if (draft.mode === 'edit') {
      const updated = updateCustomPack(draft.pack.id, {
        name: trimmedName,
        tagline,
        icon,
        tools: selectedTools,
      })
      if (updated) {
        onSaved?.(updated)
        onClose()
      }
    } else {
      const created = createCustomPack(
        {
          name: trimmedName,
          tagline,
          icon,
          tools: selectedTools,
        },
        true,
      )
      if (created) {
        onSaved?.(created)
        onClose()
      }
    }
  }

  const handleDelete = () => {
    if (draft.mode !== 'edit') return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    deleteCustomPack(draft.pack.id)
    onSaved?.(null)
    onClose()
  }

  const modalTitle =
    draft.mode === 'edit'
      ? copy.editTitle
      : draft.seedPack
        ? copy.forkTitle
        : copy.createTitle

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
    >
      <div
        className="pt-command-modal flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden bg-[var(--pt-surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3 sm:px-5">
          <div>
            <div className="flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
              <Sparkles className="h-3 w-3" />
              <span>{copy.eyebrow}</span>
            </div>
            <h2 className="pt-display mt-0.5 text-lg font-bold text-[var(--pt-ink)]">
              {modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="cursor-pointer p-1.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
          {/* Metadata Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="pt-label">
                {copy.nameLabel}
                <span className="ml-1 text-[var(--pt-danger)]">*</span>
              </span>
              <input
                ref={nameInputRef}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={MAX_CUSTOM_PACK_NAME_LENGTH}
                placeholder={copy.namePlaceholder}
                className="pt-input px-3 py-2 text-xs"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="pt-label">{copy.taglineLabel}</span>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                maxLength={MAX_CUSTOM_PACK_TAGLINE_LENGTH}
                placeholder={copy.taglinePlaceholder}
                className="pt-input px-3 py-2 text-xs"
              />
            </label>
          </div>

          {/* Icon Picker + Quick Import Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pt-border-subtle)] pb-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label mr-1">{copy.iconLabel}</span>
              {CUSTOM_PACK_ICON_OPTIONS.map((opt) => {
                const IconComp = opt.icon
                const active = icon === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIcon(opt.id)}
                    aria-pressed={active}
                    title={opt.id}
                    className={cn(
                      'inline-flex h-7 w-7 cursor-pointer items-center justify-center border transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <IconComp className="h-3.5 w-3.5" />
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                {copy.quickFillLabel}
              </span>
              {favorites.length > 0 && (
                <button
                  type="button"
                  disabled={importingFavorites}
                  onClick={() => void handleImportFavorites()}
                  className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Bookmark className="h-3 w-3" />
                  <span>{copy.importFavorites(favorites.length)}</span>
                </button>
              )}

              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAppendBuiltin(e.target.value)
                }}
                aria-label={copy.appendBuiltinPlaceholder}
                className="pt-select cursor-pointer px-2 py-1 pt-mono text-[0.75rem]"
              >
                <option value="">{copy.appendBuiltinPlaceholder}</option>
                {WORKSPACE_PACKS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.copy[locale].name} ({p.toolIds.length})
                  </option>
                ))}
              </select>

              {selectedTools.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTools([])}
                  className="cursor-pointer px-2 py-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                >
                  {copy.clearSelected}
                </button>
              )}
            </div>
          </div>

          {/* Two-Pane Tool Picker */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
            {/* Left: Browse & Search */}
            <div
              className="flex min-h-[300px] flex-col border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2 border-b border-[var(--pt-border-subtle)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label">{copy.catalogHeading}</span>
                  {catalogPage && (
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {catalogPage.total}
                    </span>
                  )}
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                    className="pt-input py-1.5 pr-7 pl-8 text-xs"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={cn(
                      'cursor-pointer border px-2 py-0.5 pt-mono text-[0.75rem] font-semibold transition-colors',
                      categoryFilter === 'all'
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.allCategories}
                  </button>
                  {TOOL_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={cn(
                        'cursor-pointer border px-2 py-0.5 pt-mono text-[0.75rem] font-semibold transition-colors',
                        categoryFilter === cat.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {getCategoryCopy(cat.id).shortName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[300px] flex-1 space-y-1 overflow-y-auto p-2.5 lg:max-h-[340px]">
                {loadingCatalog && !catalogPage ? (
                  <div className="py-10 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
                    ...
                  </div>
                ) : catalogPage && catalogPage.items.length > 0 ? (
                  catalogPage.items.map((tool) => {
                    const selected = selectedIdSet.has(tool.id)
                    const toolCopy = getToolCopy(tool)
                    const catCopy = getCategoryCopy(tool.category)
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => toggleTool(tool)}
                        aria-pressed={selected}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-2.5 border px-2.5 py-2 text-left transition-all',
                          selected
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <ToolIcon
                            name={tool.iconName}
                            className={cn(
                              'h-4 w-4 shrink-0 stroke-[1.6]',
                              selected
                                ? 'text-[var(--pt-accent)]'
                                : 'text-[var(--pt-ink-muted)]',
                            )}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                                {toolCopy?.name ?? tool.name}
                              </span>
                              <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                                {catCopy.shortName}
                              </span>
                            </div>
                            <p className="truncate text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {toolCopy?.description ?? tool.description}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            'inline-flex h-5 w-5 shrink-0 items-center justify-center border',
                            selected
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-muted)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {selected ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                        </span>
                      </button>
                    )
                  })
                ) : (
                  <div className="py-10 text-center text-xs text-[var(--pt-ink-muted)]">
                    {copy.noResults}
                  </div>
                )}
              </div>

              {catalogPage && catalogPage.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] px-3 py-2">
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    {catalogPage.page} / {catalogPage.totalPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={catalogPage.page <= 1 || loadingCatalog}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={
                        catalogPage.page >= catalogPage.totalPages ||
                        loadingCatalog
                      }
                      onClick={() =>
                        setPage((p) => Math.min(catalogPage.totalPages, p + 1))
                      }
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Selected Tools Order List */}
            <div
              className="flex min-h-[260px] flex-col border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] p-3">
                <span className="pt-label">
                  {copy.selectedHeading(
                    selectedTools.length,
                    MAX_TOOLS_PER_CUSTOM_PACK,
                  )}
                </span>
                <ToolBadge
                  tone={selectedTools.length > 0 ? 'accent' : 'neutral'}
                >
                  {selectedTools.length}
                </ToolBadge>
              </div>

              <div className="max-h-[300px] flex-1 space-y-1 overflow-y-auto p-2.5 lg:max-h-[395px]">
                {selectedTools.length === 0 ? (
                  <div className="flex h-full min-h-[160px] items-center justify-center px-4 text-center text-xs text-[var(--pt-ink-muted)]">
                    {copy.selectedEmpty}
                  </div>
                ) : (
                  selectedTools.map((ref, idx) => {
                    const summary = summaryMap[ref.id]
                    const toolCopy = summary ? getToolCopy(summary) : null
                    const catCopy = getCategoryCopy(ref.category)
                    return (
                      <div
                        key={ref.id}
                        className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="w-4 shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] tabular-nums">
                            {idx + 1}.
                          </span>
                          {summary && (
                            <ToolIcon
                              name={summary.iconName}
                              className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)] stroke-[1.6]"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {toolCopy?.name ?? summary?.name ?? ref.id}
                            </div>
                            <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {catCopy.shortName}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveTool(idx, -1)}
                            title={copy.moveUp}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedTools.length - 1}
                            onClick={() => moveTool(idx, 1)}
                            title={copy.moveDown}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeToolAt(ref.id)}
                            title={copy.removeTool}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            {draft.mode === 'edit' && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className={
                  confirmDelete
                    ? '!border-[var(--pt-danger)] !bg-[var(--pt-danger)] !text-[#f5f2ea]'
                    : 'hover:!border-[var(--pt-danger)] hover:!text-[var(--pt-danger)]'
                }
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {confirmDelete ? copy.confirmDelete : copy.deletePack}
                </span>
              </ToolButton>
            )}

            {atPackLimit ? (
              <span className="text-xs text-[var(--pt-danger)]">
                {copy.validationMaxPacks(MAX_CUSTOM_PACKS)}
              </span>
            ) : !trimmedName ? (
              <span className="text-xs text-[var(--pt-ink-muted)]">
                {copy.validationNeedName}
              </span>
            ) : selectedTools.length === 0 ? (
              <span className="text-xs text-[var(--pt-ink-muted)]">
                {copy.validationNeedTools}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <ToolButton variant="ghost" size="sm" onClick={onClose}>
              {copy.cancel}
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              disabled={!canSave}
              onClick={handleSave}
            >
              <Check className="h-3.5 w-3.5" />
              <span>
                {draft.mode === 'edit' ? copy.saveEdit : copy.saveCreate}
              </span>
            </ToolButton>
          </div>
        </div>
      </div>
    </div>
  )

  if (typeof document === 'undefined') return null
  return createPortal(modalContent, document.body)
}
