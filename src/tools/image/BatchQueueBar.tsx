import { Package, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob, formatBytes } from './imageUtils'
import { createStoreZip } from './zipUtils'
import type { LoadedImage } from './imageUtils'

const BATCH_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: (n: number) => string
    exportZip: (n: number) => string
    exporting: (cur: number, total: number) => string
    clearQueue: string
    previewHint: string
  }
> = {
  en: {
    eyebrow: 'Batch Mode Active',
    title: (n) => `${n} Images Queued — Current Settings Apply to All`,
    exportZip: (n) => `Batch Export ZIP (${n})`,
    exporting: (cur, tot) => `Processing ${cur} / ${tot}…`,
    clearQueue: 'Clear Queue',
    previewHint: 'Click any thumbnail to preview it below.',
  },
  'zh-CN': {
    eyebrow: '批量处理队列',
    title: (n) => `已载入 ${n} 张图片 — 当前参数将一键应用于全部图片`,
    exportZip: (n) => `批量导出 ZIP（${n} 张）`,
    exporting: (cur, tot) => `正在处理 ${cur} / ${tot}…`,
    clearQueue: '清空队列',
    previewHint: '点击任意缩略图可在下方实时预览当前参数效果。',
  },
  ja: {
    eyebrow: '一括処理キュー',
    title: (n) => `${n} 枚を待機中 — 現在の設定を全画像へ一括適用`,
    exportZip: (n) => `ZIPで一括書き出し（${n} 枚）`,
    exporting: (cur, tot) => `処理中 ${cur} / ${tot}…`,
    clearQueue: 'キューを空にする',
    previewHint: 'サムネイルをクリックすると下でプレビューできます。',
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
  const [progress, setProgress] = useState<{ cur: number; total: number } | null>(null)

  if (items.length <= 1) return null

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
      <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">{copy.previewHint}</p>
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
                <div className="truncate pt-mono text-[10px] font-bold">{img.name}</div>
                <div className="pt-mono text-[9px] text-[var(--pt-ink-muted)]">
                  {img.width}×{img.height} · {formatBytes(img.size)}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove(idx)
                }}
                className="absolute right-1 top-1 hidden rounded bg-black/60 p-0.5 text-white group-hover:block"
                aria-label="Remove"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToolPanel>
  )
}
