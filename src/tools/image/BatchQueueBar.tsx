import { FolderSync, Package, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from './imageUtils'
import type { LoadedImage } from './imageUtils'
import {
  LocalFolderActionButtons,
  useLocalFolderSupport,
} from './LocalFolderBatchControls'
import { createStoreZip } from './zipUtils'

const BATCH_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: (n: number) => string
    exportZip: (n: number) => string
    exporting: (cur: number, total: number) => string
    clearQueue: string
    previewHint: string
    folderModeLabel: string
    folderModeHint: string
  }
> = {
  en: {
    eyebrow: 'Batch Mode Active',
    title: (n) => `${n} Images Queued — Current Settings Apply to All`,
    exportZip: (n) => `Batch Export ZIP (${n})`,
    exporting: (cur, tot) => `Processing ${cur} / ${tot}…`,
    clearQueue: 'Clear Queue',
    previewHint: 'Click any thumbnail to preview it below.',
    folderModeLabel: 'Local Folder Automation',
    folderModeHint: 'Watch a local folder to auto-process images into panetool-output/ without ZIP downloads.',
  },
  'zh-CN': {
    eyebrow: '批量处理队列',
    title: (n) => `已载入 ${n} 张图片 — 当前参数将一键应用于全部图片`,
    exportZip: (n) => `批量导出 ZIP（${n} 张）`,
    exporting: (cur, tot) => `正在处理 ${cur} / ${tot}…`,
    clearQueue: '清空队列',
    previewHint: '点击任意缩略图可在下方实时预览当前参数效果。',
    folderModeLabel: '本地目录自动化',
    folderModeHint: '直接写入本地文件夹，或开启监听模式自动处理新图片至 panetool-output/（无需下载解压）。',
  },
  ja: {
    eyebrow: '一括処理キュー',
    title: (n) => `${n} 枚を待機中 — 現在の設定を全画像へ一括適用`,
    exportZip: (n) => `ZIPで一括書き出し（${n} 枚）`,
    exporting: (cur, tot) => `処理中 ${cur} / ${tot}…`,
    clearQueue: 'キューを空にする',
    previewHint: 'サムネイルをクリックすると下でプレビューできます。',
    folderModeLabel: 'ローカルフォルダ自動化',
    folderModeHint: 'ZIP 解凍なしでフォルダへ直接保存、またはフォルダ監視で自動処理できます。',
  },
}

export function BatchQueueBar({
  items,
  activeIndex,
  onSelect,
  onRemove,
  onClearAll,
  processItem,
  zipFilename,
}: {
  items: LoadedImage[]
  activeIndex: number
  onSelect: (index: number) => void
  onRemove: (index: number) => void
  onClearAll: () => void
  processItem: (img: LoadedImage, index: number) => Promise<{ name: string; blob: Blob }>
  zipFilename: string
}) {
  const copy = useLocalizedCopy(BATCH_COPY)
  const fsSupported = useLocalFolderSupport()
  const [progress, setProgress] = useState<{ cur: number; total: number } | null>(null)

  const processQueuedItem = useCallback(
    async (index: number) => {
      const target = items[index]
      if (!target) return null
      return processItem(target, index)
    },
    [items, processItem],
  )

  const processRawFile = useCallback(
    async (file: File) => {
      const loaded = await loadImageFromFile(file)
      try {
        return await processItem(loaded, 0)
      } finally {
        revokeLoadedImage(loaded)
      }
    },
    [processItem],
  )

  const handleBatchZip = async () => {
    setProgress({ cur: 0, total: items.length })
    try {
      const entries: Array<{ name: string; blob: Blob }> = []
      const usedNames = new Map<string, number>()
      for (let i = 0; i < items.length; i++) {
        setProgress({ cur: i + 1, total: items.length })
        const res = await processItem(items[i], i)
        const count = (usedNames.get(res.name) ?? 0) + 1
        usedNames.set(res.name, count)
        const uniqueName =
          count === 1
            ? res.name
            : res.name.replace(/(\.[^/.]+)$/, `_${count}$1`)
        entries.push({ name: uniqueName, blob: res.blob })
      }
      const zip = await createStoreZip(entries)
      downloadBlob(zip, zipFilename)
    } finally {
      setProgress(null)
    }
  }

  // When 0 or 1 image is loaded, still expose lightweight local-folder Watch/Save bar on Chromium browsers
  if (items.length <= 1) {
    if (!fsSupported) return null
    return (
      <div
        className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
        style={{ borderRadius: 'var(--pt-radius-input)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <FolderSync className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
            <span className="pt-mono text-xs font-bold text-[var(--pt-ink)] uppercase">
              {copy.folderModeLabel}
            </span>
            <span className="hidden text-xs text-[var(--pt-ink-muted)] sm:inline">
              — {copy.folderModeHint}
            </span>
          </div>
        </div>
        <LocalFolderActionButtons
          itemCount={items.length}
          processQueuedItem={processQueuedItem}
          processRawFile={processRawFile}
        />
      </div>
    )
  }

  return (
    <ToolPanel
      eyebrow={copy.eyebrow}
      title={copy.title(items.length)}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant="primary"
            size="sm"
            disabled={progress !== null}
            onClick={handleBatchZip}
          >
            <Package className="h-3.5 w-3.5" />
            <span>
              {progress
                ? copy.exporting(progress.cur, progress.total)
                : copy.exportZip(items.length)}
            </span>
          </ToolButton>
          <ToolButton variant="ghost" size="sm" onClick={onClearAll}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>{copy.clearQueue}</span>
          </ToolButton>
        </div>
      }
    >
      <div className="space-y-3">
        {fsSupported && (
          <div className="border-b border-[var(--pt-border-subtle)] pb-3">
            <LocalFolderActionButtons
              itemCount={items.length}
              processQueuedItem={processQueuedItem}
              processRawFile={processRawFile}
              disabled={progress !== null}
            />
          </div>
        )}

        <div>
          <p className="mb-2.5 text-xs text-[var(--pt-ink-muted)]">{copy.previewHint}</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {items.map((img, idx) => {
              const active = idx === activeIndex
              return (
                <div
                  key={`${img.name}-${idx}`}
                  onClick={() => onSelect(idx)}
                  className={`group relative flex w-36 shrink-0 cursor-pointer items-center gap-2 border p-1.5 transition-colors ${
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <img
                    src={img.url}
                    alt={img.name}
                    className="h-9 w-9 shrink-0 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate pt-mono text-[0.75rem] font-bold">{img.name}</div>
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {img.width}×{img.height} · {formatBytes(img.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemove(idx)
                    }}
                    className="absolute right-1 top-1 cursor-pointer rounded bg-black/60 p-0.5 text-white opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    aria-label="Remove"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </ToolPanel>
  )
}
