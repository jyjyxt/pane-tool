import {
  BookmarkPlus,
  Check,
  History,
  Link2,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  peekPendingFileRelay,
  peekPendingTextRelay,
  wasRelayRecentlyConsumed,
} from '#/tools/omni/payloadRelay'
import {
  applyToolFormSnapshot,
  captureToolFormSnapshot,
} from '#/tools/workbench/domFormBridge'
import {
  WORKBENCH_PRESETS_EVENT,
  clearToolDraft,
  consumePendingPresetApply,
  decodePresetFromHash,
  deleteToolPreset,
  encodePresetToHash,
  getDefaultToolPreset,
  isDraftAutoSaveEnabled,
  listToolPresets,
  loadToolDraft,
  saveToolDraft,
  saveToolPreset,
  setDefaultToolPreset,
  setDraftAutoSaveEnabled,
  type ToolPresetRecord,
} from '#/tools/workbench/draftPresetStore'

const PRESET_BAR_COPY: Record<
  LocaleId,
  {
    presets: string
    presetsShort: string
    savePreset: string
    saveTitle: string
    namePlaceholder: string
    includeInputs: string
    setAsDefault: string
    saveConfirm: string
    cancel: string
    draftRestored: string
    presetApplied: (name: string) => string
    sharedPresetLoaded: (name: string) => string
    resetDraft: string
    autoDraftOn: string
    autoDraftOff: string
    copyLink: string
    linkCopied: string
    defaultBadge: string
    makeDefault: string
    deletePreset: string
    noPresets: string
    savedToast: (name: string) => string
  }
> = {
  en: {
    presets: 'Presets',
    presetsShort: 'Presets',
    savePreset: 'Save Preset',
    saveTitle: 'Save current tool parameters as a reusable preset',
    namePlaceholder: 'e.g. WebP 1200px, Pretty 2-space…',
    includeInputs: 'Also save current text input',
    setAsDefault: 'Auto-apply as default',
    saveConfirm: 'Save',
    cancel: 'Cancel',
    draftRestored: 'Restored last session',
    presetApplied: (name) => `Applied "${name}"`,
    sharedPresetLoaded: (name) => `Loaded shared preset "${name}"`,
    resetDraft: 'Reset',
    autoDraftOn: 'Auto-save ON',
    autoDraftOff: 'Auto-save OFF',
    copyLink: 'Copy share link',
    linkCopied: 'Link copied',
    defaultBadge: 'DEFAULT',
    makeDefault: 'Set as default',
    deletePreset: 'Delete preset',
    noPresets: 'No presets saved for this tool yet.',
    savedToast: (name) => `Saved preset "${name}"`,
  },
  'zh-CN': {
    presets: '参数模板',
    presetsShort: '模板',
    savePreset: '存为模板',
    saveTitle: '将当前工具参数保存为一键复用的模板',
    namePlaceholder: '如：小红书出图、2空格排序…',
    includeInputs: '同时保存当前输入内容',
    setAsDefault: '设为本工具默认模板',
    saveConfirm: '保存',
    cancel: '取消',
    draftRestored: '已恢复上次工作现场',
    presetApplied: (name) => `已套用模板「${name}」`,
    sharedPresetLoaded: (name) => `已加载分享模板「${name}」`,
    resetDraft: '重置',
    autoDraftOn: '自动记住现场',
    autoDraftOff: '未开启记忆',
    copyLink: '复制模板分享链接',
    linkCopied: '已复制链接',
    defaultBadge: '默认',
    makeDefault: '设为默认',
    deletePreset: '删除模板',
    noPresets: '该工具还没有保存的模板。',
    savedToast: (name) => `已保存模板「${name}」`,
  },
  ja: {
    presets: 'プリセット',
    presetsShort: 'プリセット',
    savePreset: '保存',
    saveTitle: '現在のツール設定を再利用可能なプリセットとして保存',
    namePlaceholder: '例: WebP 1200px、整形2スペース…',
    includeInputs: '現在の入力テキストも保存',
    setAsDefault: 'このツールのデフォルトにする',
    saveConfirm: '保存',
    cancel: 'キャンセル',
    draftRestored: '前回の作業を復元しました',
    presetApplied: (name) => `「${name}」を適用しました`,
    sharedPresetLoaded: (name) => `共有プリセット「${name}」を読み込みました`,
    resetDraft: 'リセット',
    autoDraftOn: '自動保存 ON',
    autoDraftOff: '自動保存 OFF',
    copyLink: '共有リンクをコピー',
    linkCopied: 'コピー済み',
    defaultBadge: '既定',
    makeDefault: '既定に設定',
    deletePreset: '削除',
    noPresets: 'このツールのプリセットはまだありません。',
    savedToast: (name) => `「${name}」を保存しました`,
  },
}

export function ToolDraftPresetBar({
  toolId,
  toolName,
  stageRef,
  onResetEngine,
  compact = false,
  align = 'left',
  onNotice,
}: {
  toolId: string
  toolName: string
  stageRef: React.RefObject<HTMLDivElement | null>
  onResetEngine: () => void
  compact?: boolean
  align?: 'left' | 'right'
  onNotice?: (message: string) => void
}) {
  const copy = useLocalizedCopy(PRESET_BAR_COPY)
  const [presets, setPresets] = useState<ToolPresetRecord[]>([])
  const [autoSave, setAutoSave] = useState(true)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [hasDraft, setHasDraft] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [includeInputs, setIncludeInputs] = useState(false)
  const [asDefault, setAsDefault] = useState(false)
  const [copiedPresetId, setCopiedPresetId] = useState<string | null>(null)

  const menuRef = useRef<HTMLDivElement>(null)
  const isApplyingRef = useRef(false)
  const restoredForToolRef = useRef<string | null>(null)
  const noticeTimerRef = useRef<number | null>(null)

  const emitNotice = useCallback(
    (msg: string) => {
      setStatusNotice(msg)
      onNotice?.(msg)
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
      noticeTimerRef.current = window.setTimeout(() => {
        setStatusNotice(null)
        noticeTimerRef.current = null
      }, 3500)
    },
    [onNotice],
  )

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  const refreshPresets = useCallback(() => {
    setPresets(listToolPresets(toolId))
  }, [toolId])

  useEffect(() => {
    setAutoSave(isDraftAutoSaveEnabled())
    refreshPresets()
    setHasDraft(Boolean(loadToolDraft(toolId)))
    setStatusNotice(null)
    setMenuOpen(false)
    setSaveDialogOpen(false)
    restoredForToolRef.current = null
  }, [toolId, refreshPresets])

  useEffect(() => {
    const onChanged = () => refreshPresets()
    window.addEventListener(WORKBENCH_PRESETS_EVENT, onChanged)
    return () => window.removeEventListener(WORKBENCH_PRESETS_EVENT, onChanged)
  }, [refreshPresets])

  useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
        setSaveDialogOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setSaveDialogOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const applyWithGuard = useCallback(
    (
      fn: (stage: HTMLElement) => number,
      notice?: string,
    ): boolean => {
      const stage = stageRef.current
      if (!stage) return false
      isApplyingRef.current = true
      try {
        const count = fn(stage)
        if (notice && count > 0) {
          emitNotice(notice)
        }
        return count > 0
      } finally {
        window.setTimeout(() => {
          isApplyingRef.current = false
        }, 260)
      }
    },
    [stageRef, emitNotice],
  )

  // Auto-restore shared URL preset, pending CommandPalette preset, last draft, or default preset
  useEffect(() => {
    if (restoredForToolRef.current === toolId) return

    let attempts = 0
    const maxAttempts = 12
    let timer: number | null = null

    const tryRestore = () => {
      const stage = stageRef.current
      if (!stage) return
      const hasControls = Boolean(
        stage.querySelector('textarea, input:not([type="file"]), select, button[role="switch"]'),
      )
      if (!hasControls && attempts < maxAttempts) {
        attempts++
        timer = window.setTimeout(tryRestore, 140)
        return
      }
      if (!hasControls) return

      restoredForToolRef.current = toolId

      // 1. Shared URL `#preset=...`
      const shared = decodePresetFromHash(window.location.hash)
      if (shared) {
        const cleanUrl = `${window.location.pathname}${window.location.search}`
        window.history.replaceState(window.history.state, '', cleanUrl)
        applyWithGuard(
          (el) =>
            applyToolFormSnapshot(el, shared.snapshot, {
              applyParams: true,
              applyInputs: shared.includeInputs,
            }),
          copy.sharedPresetLoaded(shared.name),
        )
        return
      }

      // 2. Pending preset selected via CommandPalette (`⌘K`)
      const pendingPreset = consumePendingPresetApply(toolId)
      if (pendingPreset) {
        applyWithGuard(
          (el) =>
            applyToolFormSnapshot(el, pendingPreset.snapshot, {
              applyParams: true,
              applyInputs: pendingPreset.includeInputs,
            }),
          copy.presetApplied(pendingPreset.name),
        )
        return
      }

      // Check if an Omni/tool relay is carrying or just delivered fresh content right now
      const hasPendingRelay = Boolean(
        peekPendingTextRelay(toolId) ||
          peekPendingFileRelay(toolId) ||
          wasRelayRecentlyConsumed(toolId),
      )

      // 3. Last saved draft (params always; inputs only when no incoming Omni payload)
      if (isDraftAutoSaveEnabled()) {
        const draft = loadToolDraft(toolId)
        if (draft) {
          const applied = applyWithGuard(
            (el) =>
              applyToolFormSnapshot(el, draft, {
                applyParams: true,
                applyInputs: !hasPendingRelay,
              }),
            hasPendingRelay ? undefined : copy.draftRestored,
          )
          if (applied) {
            setHasDraft(true)
            return
          }
        }
      }

      // 4. Default preset if configured
      const defPreset = getDefaultToolPreset(toolId)
      if (defPreset) {
        applyWithGuard(
          (el) =>
            applyToolFormSnapshot(el, defPreset.snapshot, {
              applyParams: true,
              applyInputs: !hasPendingRelay && defPreset.includeInputs,
            }),
          copy.presetApplied(defPreset.name),
        )
      }
    }

    timer = window.setTimeout(tryRestore, 180)
    return () => {
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [toolId, stageRef, applyWithGuard, copy])

  // Debounced auto-save draft on any user interaction inside the tool stage
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    let saveTimer: number | null = null

    const scheduleSave = () => {
      if (!isDraftAutoSaveEnabled() || isApplyingRef.current) return
      if (saveTimer !== null) window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        const el = stageRef.current
        if (!el || isApplyingRef.current) return
        const snap = captureToolFormSnapshot(el)
        if (snap.params.length > 0 || snap.inputs.length > 0) {
          saveToolDraft(toolId, snap)
          setHasDraft(true)
        }
      }, 650)
    }

    const onClick = (e: Event) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('button[role="switch"], input[type="checkbox"], input[type="radio"]')) {
        scheduleSave()
      }
    }

    stage.addEventListener('input', scheduleSave, true)
    stage.addEventListener('change', scheduleSave, true)
    stage.addEventListener('click', onClick, true)

    return () => {
      if (saveTimer !== null) window.clearTimeout(saveTimer)
      stage.removeEventListener('input', scheduleSave, true)
      stage.removeEventListener('change', scheduleSave, true)
      stage.removeEventListener('click', onClick, true)
    }
  }, [toolId, stageRef])

  const handleSavePreset = () => {
    const stage = stageRef.current
    if (!stage) return
    const snap = captureToolFormSnapshot(stage)
    const saved = saveToolPreset({
      toolId,
      toolName,
      name: presetName.trim() || `${toolName} #${presets.length + 1}`,
      includeInputs,
      isDefault: asDefault,
      snapshot: snap,
    })
    refreshPresets()
    setPresetName('')
    setIncludeInputs(false)
    setAsDefault(false)
    setSaveDialogOpen(false)
    emitNotice(copy.savedToast(saved.name))
  }

  const handleApplyPreset = (preset: ToolPresetRecord) => {
    applyWithGuard(
      (el) =>
        applyToolFormSnapshot(el, preset.snapshot, {
          applyParams: true,
          applyInputs: preset.includeInputs,
        }),
      copy.presetApplied(preset.name),
    )
    setMenuOpen(false)
  }

  const handleCopyPresetLink = async (preset: ToolPresetRecord) => {
    const hash = encodePresetToHash(preset)
    const url = `${window.location.origin}/tools/${encodeURIComponent(toolId)}${hash}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedPresetId(preset.id)
      window.setTimeout(() => setCopiedPresetId(null), 1600)
    } catch {
      // ignore
    }
  }

  const handleResetDraft = () => {
    clearToolDraft(toolId)
    setHasDraft(false)
    setStatusNotice(null)
    setMenuOpen(false)
    setSaveDialogOpen(false)
    onResetEngine()
  }

  const toggleAutoSave = () => {
    const next = !autoSave
    setAutoSave(next)
    setDraftAutoSaveEnabled(next)
  }

  const popoverAlignClass =
    align === 'right' ? 'left-0 sm:right-0 sm:left-auto' : 'left-0'

  return (
    <div
      data-pt-workbench-chrome="true"
      className="relative inline-flex items-center gap-1"
      ref={menuRef}
    >
      {/* Unified Presets & Draft Popover Trigger */}
      <button
        type="button"
        onClick={() => {
          setMenuOpen((o) => {
            if (o) setSaveDialogOpen(false)
            return !o
          })
        }}
        data-active={menuOpen ? 'true' : 'false'}
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        className={cn(
          'pt-tab inline-flex min-h-[30px] cursor-pointer items-center justify-center gap-1 px-2 py-1 text-xs leading-tight font-semibold transition-colors',
          !menuOpen && presets.length > 0 && 'border-[var(--pt-accent)]',
        )}
        title={copy.presets}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : undefined}>
          {copy.presetsShort}
        </span>
        {presets.length > 0 && (
          <span className="pt-mono text-[0.75rem] opacity-80">({presets.length})</span>
        )}
      </button>

      {/* Subtle 1-click Reset icon when a restored/saved draft exists */}
      {hasDraft && (
        <button
          type="button"
          onClick={handleResetDraft}
          aria-label={copy.resetDraft}
          title={copy.resetDraft}
          className="pt-tab inline-flex min-h-[30px] min-w-[30px] cursor-pointer items-center justify-center px-1.5 py-1 text-xs leading-tight text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-danger)] hover:text-[var(--pt-danger)]"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        </button>
      )}

      {/* Unified Presets, Save & Auto-Draft Popover */}
      {menuOpen && (
        <div
          role="dialog"
          aria-label={copy.presets}
          className={cn(
            'absolute top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-2rem)] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5 shadow-lg sm:w-80',
            popoverAlignClass,
          )}
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          {/* Popover Header */}
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-1.5">
            <span className="pt-label">{copy.presets}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSaveDialogOpen((o) => !o)}
                data-active={saveDialogOpen ? 'true' : 'false'}
                className="pt-tab inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 text-xs font-semibold transition-colors"
                title={copy.saveTitle}
              >
                <BookmarkPlus className="h-3 w-3 shrink-0" />
                <span>{copy.savePreset}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  setSaveDialogOpen(false)
                }}
                aria-label={copy.cancel}
                className="cursor-pointer p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Inline Save Preset Form (toggled from header or empty state) */}
          {saveDialogOpen && (
            <div
              className="mb-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSavePreset()
                  }
                }}
                placeholder={copy.namePlaceholder}
                autoFocus
                className="pt-input mb-2 w-full px-2.5 py-1.5 text-xs"
              />
              <label className="mb-1 flex cursor-pointer items-center gap-2 text-xs text-[var(--pt-ink-soft)]">
                <input
                  type="checkbox"
                  checked={includeInputs}
                  onChange={(e) => setIncludeInputs(e.target.checked)}
                />
                <span>{copy.includeInputs}</span>
              </label>
              <label className="mb-2.5 flex cursor-pointer items-center gap-2 text-xs text-[var(--pt-ink-soft)]">
                <input
                  type="checkbox"
                  checked={asDefault}
                  onChange={(e) => setAsDefault(e.target.checked)}
                />
                <span>{copy.setAsDefault}</span>
              </label>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setSaveDialogOpen(false)}
                  className="pt-btn-ghost cursor-pointer px-2.5 py-1 text-xs"
                >
                  {copy.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="pt-btn-primary cursor-pointer px-3 py-1 text-xs"
                >
                  {copy.saveConfirm}
                </button>
              </div>
            </div>
          )}

          {/* Presets List */}
          {presets.length === 0 ? (
            !saveDialogOpen && (
              <div className="py-3 text-center">
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noPresets}</p>
                <button
                  type="button"
                  onClick={() => setSaveDialogOpen(true)}
                  className="pt-btn-secondary mt-2 inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>{copy.savePreset}</span>
                </button>
              </div>
            )
          ) : (
            <ul className="max-h-56 space-y-1 overflow-y-auto">
              {presets.map((preset) => (
                <li
                  key={preset.id}
                  className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <button
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--pt-ink)] hover:text-[var(--pt-accent)]">
                        {preset.name}
                      </span>
                      {preset.isDefault && (
                        <span className="shrink-0 bg-[var(--pt-accent)] px-1 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent-ink)]">
                          {copy.defaultBadge}
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyPresetLink(preset)}
                      title={copiedPresetId === preset.id ? copy.linkCopied : copy.copyLink}
                      className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)]"
                    >
                      {copiedPresetId === preset.id ? (
                        <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDefaultToolPreset(toolId, preset.isDefault ? null : preset.id)
                        refreshPresets()
                      }}
                      title={copy.makeDefault}
                      className={cn(
                        'cursor-pointer p-1',
                        preset.isDefault
                          ? 'text-[var(--pt-accent)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)]',
                      )}
                    >
                      <Star className={cn('h-3.5 w-3.5', preset.isDefault && 'fill-current')} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteToolPreset(preset.id)
                        refreshPresets()
                      }}
                      title={copy.deletePreset}
                      className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Footer: Auto-Save Draft Toggle + Reset */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
            <button
              type="button"
              onClick={toggleAutoSave}
              aria-pressed={autoSave}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 text-xs transition-colors',
                autoSave ? 'font-semibold text-[var(--pt-ink)]' : 'text-[var(--pt-ink-muted)]',
              )}
              title={autoSave ? copy.autoDraftOn : copy.autoDraftOff}
            >
              <History
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  autoSave ? 'text-[var(--pt-accent)]' : 'opacity-60',
                )}
              />
              <span>{autoSave ? copy.autoDraftOn : copy.autoDraftOff}</span>
            </button>

            {hasDraft && (
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-danger)]"
                title={copy.resetDraft}
              >
                <RotateCcw className="h-3 w-3" />
                <span>{copy.resetDraft}</span>
              </button>
            )}
          </div>

          {statusNotice && (
            <div className="mt-1.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)]">
              {statusNotice}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
