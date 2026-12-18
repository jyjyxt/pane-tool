import { useNavigate } from '@tanstack/react-router'
import { Sparkles, Upload, X, Zap } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  OMNI_TRIGGER_EVENT,
  type OmniInitialTrigger,
} from '#/components/ui/OmniGlobalBootstrap'
import { OmniFileResultCard, OmniTextResultCard } from '#/components/ui/OmniResultCard'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useToolboxStore } from '#/store/useToolboxStore'
import {
  sniffFiles,
  sniffText,
  type OmniFileDetection,
  type OmniTextDetection,
  type OmniToolAction,
} from '#/tools/omni/contentSniffer'
import { executeOmniAction } from '#/tools/omni/omniRouter'

const OMNI_OVERLAY_COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSubtitle: string
    dockTitle: string
    dockSubtitle: string
    modalEyebrowPaste: string
    modalEyebrowDrop: string
    closeAria: string
    footerText: string
    footerFile: string
  }
> = {
  en: {
    dropTitle: 'Drop Anywhere to Detect & Launch',
    dropSubtitle:
      'Images, folders, videos, audio, PDFs, JSON, CSV, SQL, Markdown — 100% local in your browser',
    dockTitle: 'Drop here to Smart-Route to another tool',
    dockSubtitle: 'Or drop on the tool area above as usual',
    modalEyebrowPaste: 'Omni Paste · Instant Compute',
    modalEyebrowDrop: 'Omni Drop · Smart Tool Router',
    closeAria: 'Close Omni panel',
    footerText: '↵ COPY RESULT · TAB OPEN IN TOOL · ESC CLOSE',
    footerFile: '↵ LAUNCH TOP TOOL · ESC CLOSE',
  },
  'zh-CN': {
    dropTitle: '拖放到此处 · 智能识别并直达工具',
    dropSubtitle:
      '支持图片、文件夹、视频、音频、PDF、JSON、CSV、SQL、Markdown —— 100% 纯本地，零上传',
    dockTitle: '松开到此处 → 万能识别并切换其他工具',
    dockSubtitle: '也可直接拖入上方当前工具区域',
    modalEyebrowPaste: '万能粘贴 · 即时解析',
    modalEyebrowDrop: '万能拖放 · 智能路由',
    closeAria: '关闭万能识别面板',
    footerText: '↵ 复制结果 · TAB 带入工具 · ESC 关闭',
    footerFile: '↵ 启动首选工具 · ESC 关闭',
  },
  ja: {
    dropTitle: 'ここにドロップして自動判別・起動',
    dropSubtitle:
      '画像・フォルダ・動画・音声・PDF・JSON・CSV・SQL・Markdown — 100% ブラウザ内ローカル処理',
    dockTitle: 'ここにドロップ → 別ツールへスマート振り分け',
    dockSubtitle: '上の現在のツール領域へ直接ドロップも可能です',
    modalEyebrowPaste: 'オムニ貼付 · 即時解析',
    modalEyebrowDrop: 'オムニドロップ · スマート起動',
    closeAria: 'オムニパネルを閉じる',
    footerText: '↵ 結果をコピー · TAB ツールで開く · ESC 閉じる',
    footerFile: '↵ おすすめツールを起動 · ESC 閉じる',
  },
}

const MAX_DROPPED_FILES = 200

type OmniModalState =
  | { kind: 'text'; source: 'paste'; rawText: string; detection: OmniTextDetection }
  | { kind: 'files'; source: 'paste' | 'drop'; detection: OmniFileDetection }

interface WebkitEntryLike {
  isFile: boolean
  isDirectory: boolean
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void
  createReader?: () => {
    readEntries: (cb: (entries: WebkitEntryLike[]) => void, err?: (e: unknown) => void) => void
  }
}

function isEditableElement(el: EventTarget | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (el.isContentEditable) return true
  return Boolean(el.closest('[contenteditable="true"]'))
}

async function readEntryFiles(entry: WebkitEntryLike, out: File[]): Promise<void> {
  if (out.length >= MAX_DROPPED_FILES) return
  if (entry.isFile && entry.file) {
    const file = await new Promise<File | null>((resolve) => {
      entry.file!(
        (f) => resolve(f),
        () => resolve(null),
      )
    })
    if (file && !file.name.startsWith('.')) {
      out.push(file)
    }
    return
  }
  if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader()
    const readBatch = (): Promise<WebkitEntryLike[]> =>
      new Promise((resolve) => {
        reader.readEntries(
          (entries) => resolve(entries),
          () => resolve([]),
        )
      })
    while (out.length < MAX_DROPPED_FILES) {
      const batch = await readBatch()
      if (batch.length === 0) break
      for (const child of batch) {
        if (out.length >= MAX_DROPPED_FILES) break
        await readEntryFiles(child, out)
      }
    }
  }
}

async function extractDroppedFiles(dt: DataTransfer): Promise<File[]> {
  const items = dt.items
  if (items && items.length > 0) {
    const entries: WebkitEntryLike[] = []
    for (const item of Array.from(items)) {
      const withEntry = item as DataTransferItem & {
        webkitGetAsEntry?: () => WebkitEntryLike | null
      }
      const entry = withEntry.webkitGetAsEntry?.()
      if (entry) entries.push(entry)
    }
    if (entries.length > 0) {
      const out: File[] = []
      for (const entry of entries) {
        if (out.length >= MAX_DROPPED_FILES) break
        await readEntryFiles(entry, out)
      }
      if (out.length > 0) return out
    }
  }
  return Array.from(dt.files ?? []).slice(0, MAX_DROPPED_FILES)
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico)$/i.test(file.name)
  )
}

function hasPageFileDropzone(): boolean {
  return Boolean(document.querySelector('[data-pt-dropzone], main input[type="file"]'))
}

export function OmniDropOverlay({
  initialTrigger = null,
}: {
  initialTrigger?: OmniInitialTrigger | null
}) {
  const { commandOpen } = useToolboxStore()
  const { locale } = useI18n()
  const copy = useLocalizedCopy(OMNI_OVERLAY_COPY)
  const navigate = useNavigate()

  const [dragState, setDragState] = useState<'idle' | 'fullscreen' | 'dock'>('idle')
  const dragStateRef = useRef<'idle' | 'fullscreen' | 'dock'>('idle')
  const [dockHovered, setDockHovered] = useState(false)
  const [modal, setModal] = useState<OmniModalState | null>(null)
  const dragDepthRef = useRef(0)
  const handledTriggerIdRef = useRef<number | null>(null)

  const updateDragState = useCallback((next: 'idle' | 'fullscreen' | 'dock') => {
    dragStateRef.current = next
    setDragState(next)
  }, [])

  const closeModal = useCallback(() => setModal(null), [])

  const applyTrigger = useCallback(
    (trigger: OmniInitialTrigger) => {
      if (handledTriggerIdRef.current === trigger.id) return
      handledTriggerIdRef.current = trigger.id

      if (trigger.kind === 'paste-files') {
        setModal({
          kind: 'files',
          source: 'paste',
          detection: sniffFiles(trigger.files, locale),
        })
      } else if (trigger.kind === 'paste-text') {
        const detection = sniffText(trigger.text, locale, { mode: 'paste' })
        if (detection) {
          setModal({
            kind: 'text',
            source: 'paste',
            rawText: trigger.text,
            detection,
          })
        }
      } else if (trigger.kind === 'drag-start') {
        dragDepthRef.current = 1
        updateDragState(trigger.mode)
      }
    },
    [locale, updateDragState],
  )

  // Handle the initial paste/drag trigger that lazily mounted this overlay
  useEffect(() => {
    if (!initialTrigger) return
    applyTrigger(initialTrigger)
  }, [initialTrigger, applyTrigger])

  // Also listen for subsequent programmatic triggers (e.g. homepage Omni try-it chips)
  useEffect(() => {
    const onCustomTrigger = (e: Event) => {
      const detail = (e as CustomEvent<OmniInitialTrigger>).detail
      if (detail) applyTrigger(detail)
    }
    window.addEventListener(OMNI_TRIGGER_EVENT, onCustomTrigger)
    return () => window.removeEventListener(OMNI_TRIGGER_EVENT, onCustomTrigger)
  }, [applyTrigger])

  const handleRunAction = useCallback(
    (action: OmniToolAction) => {
      if (!modal) return
      void executeOmniAction({
        action,
        files: modal.kind === 'files' ? modal.detection.files : undefined,
        rawText: modal.kind === 'text' ? modal.rawText : undefined,
        navigate,
        onComplete: () => setModal(null),
      })
    },
    [modal, navigate],
  )

  // Global paste listener (non-editable context only)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (commandOpen || e.defaultPrevented) return
      if (isEditableElement(document.activeElement) || isEditableElement(e.target)) return
      const cd = e.clipboardData
      if (!cd) return

      // 1. Check pasted files (screenshots, copied files)
      const pastedFiles: File[] = []
      if (cd.items) {
        for (const item of Array.from(cd.items)) {
          if (item.kind === 'file') {
            const f = item.getAsFile()
            if (f) pastedFiles.push(f)
          }
        }
      }
      if (pastedFiles.length > 0) {
        // Yield to mounted ImageDropzone when pasting images directly on an image tool page
        const allImages = pastedFiles.every(isImageFile)
        if (allImages && document.querySelector('[data-pt-dropzone="image"]')) {
          return
        }
        e.preventDefault()
        setModal({
          kind: 'files',
          source: 'paste',
          detection: sniffFiles(pastedFiles, locale),
        })
        return
      }

      // 2. Check structured text
      const text = cd.getData('text/plain')
      if (!text || !text.trim()) return
      const detection = sniffText(text, locale, { mode: 'paste' })
      if (detection) {
        e.preventDefault()
        setModal({
          kind: 'text',
          source: 'paste',
          rawText: text.trim(),
          detection,
        })
      }
    }

    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [commandOpen, locale])

  // Global drag-and-drop listeners (yield cleanly to pages with local dropzones via bottom dock)
  useEffect(() => {
    const hasFilesType = (dt: DataTransfer | null) =>
      Boolean(dt && Array.from(dt.types ?? []).includes('Files'))

    const resetDrag = () => {
      dragDepthRef.current = 0
      updateDragState('idle')
      setDockHovered(false)
    }

    const onDragEnter = (e: DragEvent) => {
      if (!hasFilesType(e.dataTransfer)) return
      dragDepthRef.current += 1
      if (dragDepthRef.current === 1) {
        updateDragState(hasPageFileDropzone() ? 'dock' : 'fullscreen')
      }
    }

    const onDragOver = (e: DragEvent) => {
      if (!hasFilesType(e.dataTransfer)) return
      // Zero DOM queries per frame: read cached mode from dragenter
      if (dragStateRef.current === 'fullscreen') {
        e.preventDefault()
      }
    }

    const onDragLeave = (e: DragEvent) => {
      if (!hasFilesType(e.dataTransfer)) return
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) {
        resetDrag()
      }
    }

    const onWindowDrop = (e: DragEvent) => {
      const wasFullscreen = dragStateRef.current === 'fullscreen'
      const targetEl = e.target instanceof HTMLElement ? e.target : null
      const inLocalDropzone = Boolean(targetEl?.closest('[data-pt-dropzone]'))
      const inOmniDock = Boolean(targetEl?.closest('[data-pt-omni-dock]'))

      resetDrag()

      if (e.defaultPrevented || inLocalDropzone || inOmniDock || !wasFullscreen) return
      if (!hasFilesType(e.dataTransfer) || !e.dataTransfer) return

      e.preventDefault()
      void extractDroppedFiles(e.dataTransfer).then((files) => {
        if (files.length === 0) return
        setModal({
          kind: 'files',
          source: 'drop',
          detection: sniffFiles(files, locale),
        })
      })
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onWindowDrop)
    window.addEventListener('dragend', resetDrag)
    window.addEventListener('blur', resetDrag)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onWindowDrop)
      window.removeEventListener('dragend', resetDrag)
      window.removeEventListener('blur', resetDrag)
    }
  }, [locale])

  // Keyboard navigation while modal is open
  useEffect(() => {
    if (!modal) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setModal(null)
      } else if (e.key === 'Tab' && modal.kind === 'text' && modal.detection.actions.length > 0) {
        e.preventDefault()
        handleRunAction(modal.detection.actions[0])
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (modal.kind === 'files' && modal.detection.actions.length > 0) {
          handleRunAction(modal.detection.actions[0])
        } else if (modal.kind === 'text') {
          void navigator.clipboard.writeText(modal.detection.primaryCopyValue).then(() => {
            setModal(null)
          })
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modal, handleRunAction])

  const handleDockDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    dragDepthRef.current = 0
    updateDragState('idle')
    setDockHovered(false)
    void extractDroppedFiles(e.dataTransfer).then((files) => {
      if (files.length === 0) return
      setModal({
        kind: 'files',
        source: 'drop',
        detection: sniffFiles(files, locale),
      })
    })
  }

  return (
    <>
      {/* Mode A: Fullscreen Drop Backdrop (on pages without a local dropzone) */}
      {dragState === 'fullscreen' && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-6 backdrop-blur-[3px]"
          aria-hidden="true"
        >
          <div
            className="pt-command-modal flex w-full max-w-xl flex-col items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-8 py-12 text-center"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div
              className="mb-4 flex h-14 w-14 items-center justify-center border-2 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-6 w-6" />
            </div>
            <div className="pt-display text-xl font-bold text-[var(--pt-ink)]">
              {copy.dropTitle}
            </div>
            <p className="mt-2 max-w-md pt-mono text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.dropSubtitle}
            </p>
          </div>
        </div>
      )}

      {/* Mode B: Non-blocking Floating Bottom Dock (on pages with a local dropzone) */}
      {dragState === 'dock' && (
        <div
          data-pt-omni-dock="true"
          onDragOver={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (!dockHovered) setDockHovered(true)
          }}
          onDragLeave={() => setDockHovered(false)}
          onDrop={handleDockDrop}
          className={`fixed bottom-6 left-1/2 z-50 flex w-[min(92vw,34rem)] -translate-x-1/2 items-center gap-3 border-2 border-dashed px-5 py-3.5 shadow-2xl transition-all ${
            dockHovered
              ? 'scale-[1.03] border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
              : 'border-[var(--pt-accent)] bg-[var(--pt-surface)] text-[var(--pt-ink)]'
          }`}
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <Sparkles className="h-5 w-5 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{copy.dockTitle}</div>
            <div className="truncate pt-mono text-[11px] opacity-80">{copy.dockSubtitle}</div>
          </div>
        </div>
      )}

      {/* Omni Action / Instant Compute Modal */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[10vh] backdrop-blur-[2px]"
          onClick={closeModal}
        >
          <div
            className="pt-command-modal w-full max-w-2xl overflow-hidden bg-[var(--pt-surface)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3">
              <div className="flex items-center gap-2 pt-mono text-xs font-bold tracking-wider text-[var(--pt-accent)] uppercase">
                <Zap className="h-4 w-4 shrink-0" />
                <span>
                  {modal.source === 'drop' ? copy.modalEyebrowDrop : copy.modalEyebrowPaste}
                </span>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                aria-label={copy.closeAria}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[68vh] overflow-y-auto p-4">
              {modal.kind === 'text' ? (
                <OmniTextResultCard
                  detection={modal.detection}
                  enterCopiesHint
                  onRunAction={handleRunAction}
                />
              ) : (
                <OmniFileResultCard
                  detection={modal.detection}
                  onRunAction={handleRunAction}
                />
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-2 pt-mono text-[10px] text-[var(--pt-ink-muted)]">
              <span>{modal.kind === 'text' ? copy.footerText : copy.footerFile}</span>
              <span>PaneTool · 0 B Uploaded</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
