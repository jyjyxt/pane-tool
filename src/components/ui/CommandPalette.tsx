import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Flame,
  GitBranch,
  Lock,
  Moon,
  Radio,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Sun,
  Webhook,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { OmniFileResultCard, OmniTextResultCard } from '#/components/ui/OmniResultCard'
import { useI18n } from '#/i18n/I18nProvider'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import {
  DEFAULT_SEARCH_LIMIT,
  catalogRepository,
} from '#/tools/catalog/repository'
import {
  searchStandaloneModules,
  type StandaloneModuleSearchEntry,
} from '#/tools/catalog/standaloneModules'
import { ToolIcon } from '#/tools/icons'
import {
  sniffFiles,
  sniffText,
  type OmniFileDetection,
  type OmniToolAction,
} from '#/tools/omni/contentSniffer'
import { executeOmniAction } from '#/tools/omni/omniRouter'
import type { ToolSummary } from '#/tools/types'
import {
  listAllPresets,
  stagePresetApply,
  type ToolPresetRecord,
} from '#/tools/workbench/draftPresetStore'

const MODULE_ICONS: Record<StandaloneModuleSearchEntry['id'], typeof Radio> = {
  airpane: Radio,
  workflows: GitBranch,
  airlock: Lock,
  drop: Flame,
  hookbin: Webhook,
}

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    isFavorite,
    isModuleVisible,
    hiddenToolIds,
    hiddenCategoryIds,
    activePack,
    setActivePackId,
  } = useToolboxStore()
  const { resolvedColorMode, toggleDarkMode } = useTheme()
  const { locale, messages, getCategoryCopy, getToolCopy } = useI18n()
  const shortcuts = useShortcutLabels()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [pastedFiles, setPastedFiles] = useState<File[]>([])
  const [results, setResults] = useState<ToolSummary[]>([])
  const [savedPresets, setSavedPresets] = useState<ToolPresetRecord[]>([])
  const [hasAnyVisibleTools, setHasAnyVisibleTools] = useState(true)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const matchingPresets = useMemo(() => {
    if (savedPresets.length === 0) return []
    const q = query.trim().toLowerCase()
    if (!q) return savedPresets.slice(0, 4)
    return savedPresets
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.toolName ?? '').toLowerCase().includes(q) ||
          p.toolId.toLowerCase().includes(q),
      )
      .slice(0, 5)
  }, [savedPresets, query])

  const instantText = useMemo(
    () => (pastedFiles.length === 0 ? sniffText(query, locale, { mode: 'search' }) : null),
    [query, locale, pastedFiles.length],
  )

  const instantFiles: OmniFileDetection | null = useMemo(
    () => (pastedFiles.length > 0 ? sniffFiles(pastedFiles, locale) : null),
    [pastedFiles, locale],
  )

  const matchingModules = useMemo(
    () => searchStandaloneModules(query, locale, isModuleVisible),
    [query, locale, isModuleVisible],
  )

  const totalNavigableCount = matchingModules.length + results.length

  useEffect(() => {
    if (commandOpen) {
      setQuery('')
      setPastedFiles([])
      setSelectedIdx(0)
      setSavedPresets(listAllPresets())
      window.setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [commandOpen])

  useEffect(() => {
    if (!commandOpen) return
    let cancelled = false

    const timer = window.setTimeout(() => {
      void catalogRepository
        .searchTools({
          query,
          limit: DEFAULT_SEARCH_LIMIT,
          ids: activePack?.toolIds,
          hiddenToolIds,
          hiddenCategoryIds,
        })
        .then((items) => {
          if (cancelled) return
          setResults(items)
          if (!query.trim()) {
            setHasAnyVisibleTools(items.length > 0)
          }
        })
    }, query.trim() ? 120 : 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [commandOpen, query, activePack, hiddenToolIds, hiddenCategoryIds])

  useEffect(() => {
    setSelectedIdx(0)
  }, [query])

  if (!commandOpen) return null

  const openTool = (toolId: string) => {
    setCommandOpen(false)
    navigate({ to: '/tools/$toolId', params: { toolId } })
  }

  const openModule = (entry: StandaloneModuleSearchEntry) => {
    setCommandOpen(false)
    navigate({ to: entry.to })
  }

  const openPreset = (preset: ToolPresetRecord) => {
    stagePresetApply(preset.toolId, preset.id)
    setCommandOpen(false)
    navigate({ to: '/tools/$toolId', params: { toolId: preset.toolId } })
  }

  const openSettings = () => {
    setCommandOpen(false)
    navigate({ to: '/settings' })
  }

  const handleOmniAction = (action: OmniToolAction) => {
    void executeOmniAction({
      action,
      files: pastedFiles.length > 0 ? pastedFiles : undefined,
      rawText: query.trim() || undefined,
      navigate,
      onComplete: () => setCommandOpen(false),
    })
  }

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items
    if (!items) return
    const files: File[] = []
    for (const item of items) {
      if (item.kind === 'file') {
        const f = item.getAsFile()
        if (f) files.push(f)
      }
    }
    if (files.length > 0) {
      e.preventDefault()
      setPastedFiles(files)
      setQuery('')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[10vh] backdrop-blur-[2px]"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="pt-command-modal w-full max-w-2xl overflow-hidden bg-[var(--pt-surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              if (pastedFiles.length > 0) setPastedFiles([])
            }}
            onPaste={handleInputPaste}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSelectedIdx((i) => Math.min(i + 1, Math.max(0, totalNavigableCount - 1)))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSelectedIdx((i) => Math.max(0, i - 1))
              } else if (e.key === 'Tab' && instantText && instantText.actions.length > 0) {
                e.preventDefault()
                handleOmniAction(instantText.actions[0])
              } else if (e.key === 'Enter') {
                if (instantFiles && instantFiles.actions.length > 0) {
                  e.preventDefault()
                  handleOmniAction(instantFiles.actions[0])
                } else if (instantText && totalNavigableCount === 0) {
                  e.preventDefault()
                  void navigator.clipboard.writeText(instantText.primaryCopyValue).then(() => {
                    setCommandOpen(false)
                  })
                } else if (selectedIdx < matchingModules.length && matchingModules[selectedIdx]) {
                  e.preventDefault()
                  openModule(matchingModules[selectedIdx])
                } else {
                  const toolItem = results[selectedIdx - matchingModules.length]
                  if (toolItem) {
                    e.preventDefault()
                    openTool(toolItem.id)
                  }
                }
              }
            }}
            placeholder={messages.commandPalette.placeholder}
            className="w-full bg-transparent pt-mono text-sm text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            aria-label={messages.commandPalette.closeAria}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instant Compute / Pasted File Panel */}
        {instantFiles && (
          <div className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3.5">
            <OmniFileResultCard
              detection={instantFiles}
              onRunAction={handleOmniAction}
            />
          </div>
        )}

        {instantText && (
          <OmniTextResultCard
            detection={instantText}
            compact
            enterCopiesHint={results.length === 0}
            onRunAction={handleOmniAction}
          />
        )}

        {/* Preferences Quick Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-2">
          <span className="pt-label flex items-center gap-1.5">
            <Settings className="h-3 w-3" />
            {messages.commandPalette.quickPreferences}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {activePack && (
              <button
                type="button"
                onClick={() => setActivePackId(null)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-accent)] transition-colors hover:bg-[var(--pt-accent)] hover:text-[var(--pt-accent-ink)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <span>{activePack.copy[locale].shortName}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {resolvedColorMode === 'dark' ? (
                <Sun className="h-3 w-3 text-[var(--pt-accent)]" />
              ) : (
                <Moon className="h-3 w-3 text-[var(--pt-accent)]" />
              )}
              <span>
                {resolvedColorMode === 'dark'
                  ? messages.common.light
                  : messages.common.dark}
              </span>
            </button>
            <button
              type="button"
              onClick={openSettings}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-accent-ink)] transition-colors hover:opacity-90"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Settings className="h-3 w-3" />
              <span>{messages.commandPalette.openSettings}</span>
            </button>
          </div>
        </div>

        {/* Saved Presets Quick Strip */}
        {matchingPresets.length > 0 && (
          <div className="border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-4 py-2">
            <div className="mb-1.5 flex items-center gap-1.5">
              <SlidersHorizontal className="h-3 w-3 text-[var(--pt-accent)]" />
              <span className="pt-label">
                {locale === 'zh-CN' ? '我的参数模板' : locale === 'ja' ? '保存済みプリセット' : 'My Presets'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matchingPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => openPreset(preset)}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span className="truncate max-w-[160px]">{preset.name}</span>
                  {preset.toolName && (
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      · {preset.toolName}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tool Results */}
        <div className="max-h-[54vh] overflow-y-auto divide-y divide-[var(--pt-border-subtle)]">
          {!hasAnyVisibleTools && !query.trim() ? (
            <div className="px-4 py-10 text-center text-sm text-[var(--pt-ink-muted)]">
              {messages.commandPalette.allToolsHidden}
            </div>
          ) : totalNavigableCount === 0 ? (
            instantText || instantFiles ? null : (
              <div className="px-4 py-10 text-center text-sm text-[var(--pt-ink-muted)]">
                {messages.commandPalette.noResults(query)}
              </div>
            )
          ) : (
            <>
              {matchingModules.map((mod, idx) => {
                const Icon = MODULE_ICONS[mod.id]
                const modCopy = mod.copy[locale] ?? mod.copy.en
                const active = idx === selectedIdx
                return (
                  <button
                    key={`module-${mod.id}`}
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => openModule(mod)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'bg-transparent text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center border ${
                          active
                            ? 'border-white/40 bg-black/15'
                            : 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="pt-mono text-xs font-bold opacity-85">
                            {mod.badge}
                          </span>
                          <span className="truncate text-sm font-semibold">
                            {modCopy.name}
                          </span>
                        </div>
                        <p className="truncate text-xs opacity-75">
                          {modCopy.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  </button>
                )
              })}

              {results.map((tool, rawIdx) => {
                const idx = rawIdx + matchingModules.length
                const catCopy = getCategoryCopy(tool.category)
                const toolCopy = getToolCopy(tool)
                const active = idx === selectedIdx
                const fav = isFavorite(tool.id)
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => openTool(tool.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'bg-transparent text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center border ${
                          active
                            ? 'border-white/40 bg-black/15'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <ToolIcon name={tool.iconName} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="pt-mono text-xs font-bold opacity-80">
                            {tool.code}
                          </span>
                          <span className="truncate text-sm font-semibold">
                            {toolCopy?.name ?? tool.name}
                          </span>
                          {fav && <Star className="h-3 w-3 shrink-0 fill-current" />}
                        </div>
                        <p className="truncate text-xs opacity-75">
                          {toolCopy?.description ?? tool.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden pt-mono text-[0.75rem] uppercase opacity-70 sm:inline">
                        {catCopy.shortName}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 opacity-75" />
                    </div>
                  </button>
                )
              })}
            </>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-2 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
          <span>{messages.commandPalette.footerNavigate}</span>
          <span>
            {messages.commandPalette.footerShortcuts(
              shortcuts.isApple ? shortcuts.paste : shortcuts.paste.toUpperCase(),
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
