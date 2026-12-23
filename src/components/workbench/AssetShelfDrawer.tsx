import {
  Archive,
  ArrowDownToLine,
  Check,
  ClipboardPaste,
  Columns2,
  Copy,
  FileText,
  Inbox,
  Plus,
  Radio,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useAirPane } from '#/store/AirPaneProvider'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { extractDroppedFiles } from '#/tools/omni/dropFiles'
import {
  resolveCurrentToolRouteId,
  stageFileRelay,
  stageTextRelay,
} from '#/tools/omni/payloadRelay'
import { formatByteSize } from '#/tools/omni/utils'
import {
  injectFilesIntoToolStage,
  injectTextIntoToolStage,
} from '#/tools/workbench/domFormBridge'
import {
  shelfFileItemToFile,
  type ShelfItem,
} from '#/tools/workbench/shelfStore'

const SHELF_COPY: Record<
  LocaleId,
  {
    tabLabel: string
    title: string
    subtitle: string
    dropPrompt: string
    emptyTitle: string
    emptyDesc: string
    pasteFromClipboard: string
    addFile: string
    clearAll: string
    useHere: string
    sendRight: string
    copy: string
    copied: string
    download: string
    beamP2P: string
    remove: string
    addedFiles: (n: number) => string
    addedText: string
    injectedLeft: string
    injectedRight: string
    beamedP2P: string
    clipboardEmpty: string
  }
> = {
  en: {
    tabLabel: 'Shelf',
    title: 'Temp Asset Shelf',
    subtitle: 'Drop files or snippets here to carry across tools without downloading.',
    dropPrompt: 'Drop files or text to stash on shelf',
    emptyTitle: 'Shelf is empty',
    emptyDesc: 'Drag any file onto this tab, paste from clipboard, or click "Stash" in any tool.',
    pasteFromClipboard: 'Stash Clipboard',
    addFile: 'Add Files',
    clearAll: 'Clear',
    useHere: 'Use Here',
    sendRight: '→ Right Pane',
    copy: 'Copy',
    copied: 'Copied',
    download: 'Save',
    beamP2P: 'P2P',
    remove: 'Remove',
    addedFiles: (n) => `Stashed ${n} file(s) on Shelf`,
    addedText: 'Stashed text snippet on Shelf',
    injectedLeft: 'Loaded into current tool',
    injectedRight: 'Loaded into right split pane',
    beamedP2P: 'Sent via AirPane P2P ✓',
    clipboardEmpty: 'Clipboard is empty or blocked',
  },
  'zh-CN': {
    tabLabel: '货架',
    title: '临时素材货架',
    subtitle: '跨工具暂存图片、PDF、代码片段，免去反复下载再上传。',
    dropPrompt: '松手即可存入临时货架',
    emptyTitle: '货架空空如也',
    emptyDesc: '把文件直接拖到右侧「货架」标签上、点下方存入剪贴板，或在任意工具输出区点「存货架」。',
    pasteFromClipboard: '存入剪贴板',
    addFile: '添加文件',
    clearAll: '清空',
    useHere: '塞入当前工具',
    sendRight: '→ 右分屏',
    copy: '复制',
    copied: '已复制',
    download: '下载',
    beamP2P: '直传',
    remove: '删除',
    addedFiles: (n) => `已将 ${n} 个文件存入货架`,
    addedText: '已将文本片段存入货架',
    injectedLeft: '已直接填入当前工具',
    injectedRight: '已直接填入右侧分屏',
    beamedP2P: '已通过双屏虫洞发送 ✓',
    clipboardEmpty: '剪贴板为空或未授权读取',
  },
  ja: {
    tabLabel: 'シェルフ',
    title: '一時アセットシェルフ',
    subtitle: '画像・PDF・テキストをツール間で一時保管。再アップロード不要。',
    dropPrompt: 'ドロップしてシェルフに保管',
    emptyTitle: 'シェルフは空です',
    emptyDesc: 'ファイルをここへドロップするか、各ツールの「保管」ボタンで追加できます。',
    pasteFromClipboard: 'クリップボード保管',
    addFile: 'ファイル追加',
    clearAll: '全消去',
    useHere: '現在のツールへ',
    sendRight: '→ 右ペイン',
    copy: 'コピー',
    copied: 'コピー済',
    download: '保存',
    beamP2P: 'P2P',
    remove: '削除',
    addedFiles: (n) => `${n} 件のファイルをシェルフに保管しました`,
    addedText: 'テキストをシェルフに保管しました',
    injectedLeft: '現在のツールへ流し込みました',
    injectedRight: '右ペインへ流し込みました',
    beamedP2P: 'AirPane P2P で送信しました ✓',
    clipboardEmpty: 'クリップボードが空または読取不可です',
  },
}

export function AssetShelfDrawer() {
  const copy = useLocalizedCopy(SHELF_COPY)
  const shortcuts = useShortcutLabels()
  const {
    shelfOpen,
    setShelfOpen,
    shelfItems,
    addTextToShelf,
    addFilesToShelf,
    removeShelfItem,
    clearShelf,
    splitOpen,
    splitToolId,
    isEmbeddedSidePanel,
    showWorkbenchToast,
  } = useWorkbench()
  const {
    isConnected: airpaneConnected,
    sendFiles: sendAirpaneFiles,
    sendText: sendAirpaneText,
  } = useAirPane()

  const [dragOver, setDragOver] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleDropData = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    const files = await extractDroppedFiles(e.dataTransfer)
    if (files.length > 0) {
      await addFilesToShelf(files)
      showWorkbenchToast(copy.addedFiles(files.length))
      setShelfOpen(true)
      return
    }
    const text = e.dataTransfer.getData('text/plain')
    if (text?.trim()) {
      await addTextToShelf(text)
      showWorkbenchToast(copy.addedText)
      setShelfOpen(true)
    }
  }

  const handleStashClipboard = async () => {
    try {
      if (typeof navigator.clipboard?.read === 'function') {
        const items = await navigator.clipboard.read()
        const imageFiles: File[] = []
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'))
          if (imgType) {
            const blob = await item.getType(imgType)
            const ext = imgType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'png'
            imageFiles.push(
              new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imgType }),
            )
          }
        }
        if (imageFiles.length > 0) {
          await addFilesToShelf(imageFiles)
          showWorkbenchToast(copy.addedFiles(imageFiles.length))
          return
        }
      }
      const text = await navigator.clipboard.readText()
      if (text?.trim()) {
        await addTextToShelf(text)
        showWorkbenchToast(copy.addedText)
        return
      }
      showWorkbenchToast(copy.clipboardEmpty)
    } catch {
      showWorkbenchToast(copy.clipboardEmpty)
    }
  }

  const injectIntoTarget = (item: ShelfItem, pane: 'primary' | 'split') => {
    const stageSelector =
      pane === 'split'
        ? '[data-pt-split-stage="true"]'
        : '[data-pt-primary-stage="true"]'
    const targetToolId =
      pane === 'split'
        ? (splitToolId ?? '*')
        : (resolveCurrentToolRouteId() ?? '*')

    const stageEl = document.querySelector<HTMLElement>(stageSelector)

    if (item.kind === 'text') {
      if (pane === 'primary') {
        stageTextRelay({
          text: item.text,
          targetToolId,
          fromLabel: 'Shelf',
        })
      }
      // Also directly fill the stage if tool doesn't natively subscribe to relay
      if (stageEl) {
        window.setTimeout(() => {
          injectTextIntoToolStage(stageEl, item.text)
        }, pane === 'primary' ? 60 : 0)
      }
      showWorkbenchToast(pane === 'split' ? copy.injectedRight : copy.injectedLeft)
    } else {
      const file = shelfFileItemToFile(item)
      if (pane === 'primary') {
        stageFileRelay({
          files: [file],
          targetToolId,
          fromToolId: 'shelf',
        })
      }
      if (stageEl) {
        window.setTimeout(() => {
          injectFilesIntoToolStage(stageEl, [file])
        }, pane === 'primary' ? 60 : 0)
      }
      showWorkbenchToast(pane === 'split' ? copy.injectedRight : copy.injectedLeft)
    }
  }

  const handleCopyText = async (item: ShelfItem) => {
    if (item.kind !== 'text') return
    try {
      await navigator.clipboard.writeText(item.text)
      setCopiedId(item.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // ignore
    }
  }

  const handleDownloadFile = (item: ShelfItem) => {
    if (item.kind !== 'file') return
    const url = URL.createObjectURL(item.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = item.fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleBeamP2P = async (item: ShelfItem) => {
    if (!airpaneConnected) return
    if (item.kind === 'text') {
      sendAirpaneText(item.text)
    } else {
      await sendAirpaneFiles([shelfFileItemToFile(item)])
    }
    showWorkbenchToast(copy.beamedP2P)
  }

  return (
    <>
      {/* Edge floating pull-tab (supports direct file/text drop!) */}
      {!shelfOpen && (
        <button
          type="button"
          onClick={() => setShelfOpen(true)}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => void handleDropData(e)}
          title={`${copy.title} (${shortcuts.shelf})`}
          className={cn(
            'fixed right-0 top-1/2 z-40 flex -translate-y-1/2 cursor-pointer flex-col items-center gap-1.5 border border-r-0 px-2 py-3 shadow-md transition-all',
            dragOver
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] scale-105'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]',
            isEmbeddedSidePanel && 'px-1.5 py-2',
          )}
          style={{
            borderTopLeftRadius: 'var(--pt-radius-panel)',
            borderBottomLeftRadius: 'var(--pt-radius-panel)',
          }}
        >
          <Archive className="h-4 w-4 shrink-0" />
          <span
            className="pt-mono text-[0.75rem] font-bold tracking-wider uppercase"
            style={{ writingMode: 'vertical-rl' }}
          >
            {copy.tabLabel}
          </span>
          {shelfItems.length > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--pt-accent)] px-1 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent-ink)]">
              {shelfItems.length}
            </span>
          )}
        </button>
      )}

      {/* Slide-out Shelf Drawer */}
      {shelfOpen && (
        <aside
          data-pt-workbench-chrome="true"
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setDragOver(false)
            }
          }}
          onDrop={(e) => void handleDropData(e)}
          className={cn(
            'fixed right-0 top-0 bottom-0 z-50 flex w-[320px] max-w-[92vw] flex-col border-l bg-[var(--pt-surface)] shadow-2xl transition-colors',
            dragOver ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]' : 'border-[var(--pt-border)]',
          )}
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-2 border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Archive className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                <h2 className="pt-display text-sm font-bold text-[var(--pt-ink)]">
                  {copy.title}
                </h2>
                <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {shortcuts.shelf}
                </span>
              </div>
              <p className="mt-1 text-xs leading-snug text-[var(--pt-ink-soft)]">
                {copy.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShelfOpen(false)}
              className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              aria-label="Close shelf"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Action Bar */}
          <div className="flex items-center gap-1.5 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2">
            <button
              type="button"
              onClick={() => void handleStashClipboard()}
              className="pt-btn-secondary inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>{copy.pasteFromClipboard}</span>
            </button>

            <label className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addFile}</span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : []
                  if (list.length > 0) {
                    void addFilesToShelf(list).then(() =>
                      showWorkbenchToast(copy.addedFiles(list.length)),
                    )
                  }
                  e.target.value = ''
                }}
              />
            </label>

            {shelfItems.length > 0 && (
              <button
                type="button"
                onClick={() => void clearShelf()}
                title={copy.clearAll}
                className="cursor-pointer p-1.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Drag Drop Banner */}
          {dragOver && (
            <div className="mx-3 mt-3 flex items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3 py-4 pt-mono text-xs font-semibold text-[var(--pt-accent)]">
              <Upload className="h-4 w-4" />
              <span>{copy.dropPrompt}</span>
            </div>
          )}

          {/* Items List */}
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {shelfItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Inbox className="mb-2.5 h-8 w-8 text-[var(--pt-ink-muted)] opacity-50" />
                <div className="text-xs font-semibold text-[var(--pt-ink)]">
                  {copy.emptyTitle}
                </div>
                <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                  {copy.emptyDesc}
                </p>
              </div>
            ) : (
              shelfItems.map((item) => (
                <div
                  key={item.id}
                  className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-start gap-2.5">
                    {item.kind === 'file' && item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.fileName}
                        className="h-11 w-11 shrink-0 border border-[var(--pt-border-subtle)] object-cover"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      />
                    ) : (
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <FileText className="h-4 w-4" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                          {item.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeShelfItem(item.id)}
                          title={copy.remove}
                          className="shrink-0 cursor-pointer p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {item.kind === 'text' ? (
                        <p className="mt-0.5 line-clamp-2 pt-mono text-[0.75rem] text-[var(--pt-ink-soft)]">
                          {item.text.slice(0, 140)}
                        </p>
                      ) : (
                        <div className="mt-0.5 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {formatByteSize(item.size)} · {item.mimeType.split('/')[1] || 'file'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Item actions */}
                  <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-[var(--pt-border-subtle)] pt-2">
                    <button
                      type="button"
                      onClick={() => injectIntoTarget(item, 'primary')}
                      className="pt-btn-primary inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[0.75rem]"
                    >
                      <span>{copy.useHere}</span>
                    </button>

                    {splitOpen && (
                      <button
                        type="button"
                        onClick={() => injectIntoTarget(item, 'split')}
                        className="pt-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[0.75rem]"
                      >
                        <Columns2 className="h-3 w-3" />
                        <span>{copy.sendRight}</span>
                      </button>
                    )}

                    {item.kind === 'text' ? (
                      <button
                        type="button"
                        onClick={() => void handleCopyText(item)}
                        className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[0.75rem]"
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3 w-3 text-[var(--pt-success)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedId === item.id ? copy.copied : copy.copy}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(item)}
                        className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[0.75rem]"
                      >
                        <ArrowDownToLine className="h-3 w-3" />
                        <span>{copy.download}</span>
                      </button>
                    )}

                    {airpaneConnected && (
                      <button
                        type="button"
                        onClick={() => void handleBeamP2P(item)}
                        className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[0.75rem] text-[var(--pt-success)]"
                      >
                        <Radio className="h-3 w-3" />
                        <span>{copy.beamP2P}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}
    </>
  )
}
