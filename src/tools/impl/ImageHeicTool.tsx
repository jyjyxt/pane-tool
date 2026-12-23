import { Download, FileImage, Package, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  FORMAT_META,
  downloadBlob,
  formatBytes,
  replaceExtension,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'

type TargetFmt = 'image/jpeg' | 'image/png' | 'image/webp'

interface HeicQueueItem {
  id: string
  file: File
  status: 'converting' | 'done' | 'error'
  outBlob: Blob | null
  outUrl: string | null
  outFormat: TargetFmt | null
  error: string | null
}

function resolveOutputFormat(blob: Blob, fallback: TargetFmt): TargetFmt {
  const mime = blob.type.toLowerCase()
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'image/jpeg'
  if (mime === 'image/png') return 'image/png'
  if (mime === 'image/webp') return 'image/webp'
  return fallback
}

interface HeicCopy {
  dropTitle: string
  dropSub: string
  chooseFiles: string
  settingsEyebrow: string
  settingsTitle: string
  formatLabel: string
  qualityLabel: (q: number) => string
  reconvertAll: string
  downloadZip: (n: number) => string
  clearAll: string
  queueEyebrow: string
  queueTitle: (n: number) => string
  converting: string
  errorMsg: string
  saveBtn: string
}

const COPY: Record<LocaleId, HeicCopy> = {
  en: {
    dropTitle: 'Drop iPhone HEIC / HEIF photos here for instant local conversion',
    dropSub: 'Batch convert .heic / .heif into universal JPEG, PNG, or WebP via local WASM — zero uploads',
    chooseFiles: 'Choose HEIC / HEIF Files',
    settingsEyebrow: 'Conversion Settings',
    settingsTitle: 'Apple HEIC / HEIF Decoder',
    formatLabel: 'Output Format',
    qualityLabel: (q) => `Output Quality (${q}%)`,
    reconvertAll: 'Re-convert All',
    downloadZip: (n) => `Download ZIP (${n})`,
    clearAll: 'Clear',
    queueEyebrow: 'Batch Queue',
    queueTitle: (n) => `${n} Photo(s)`,
    converting: 'Decoding HEIC…',
    errorMsg: 'Unable to decode as HEIC/HEIF',
    saveBtn: 'Save',
  },
  'zh-CN': {
    dropTitle: '拖入 iPhone 拍摄的 HEIC / HEIF 照片，纯本地批量转换',
    dropSub: '基于本地 WASM 解码器，无需上传隐私照片即可一键转 JPG / PNG / WebP',
    chooseFiles: '选择 HEIC / HEIF 文件',
    settingsEyebrow: '转换参数',
    settingsTitle: '苹果 HEIC / HEIF 批量转换',
    formatLabel: '目标格式',
    qualityLabel: (q) => `画质（${q}%）`,
    reconvertAll: '重新转换全部',
    downloadZip: (n) => `打包下载 ZIP（${n} 张）`,
    clearAll: '清空',
    queueEyebrow: '转换队列',
    queueTitle: (n) => `共 ${n} 张照片`,
    converting: '正在本地解码 HEIC…',
    errorMsg: '解码失败，请确认是有效的 HEIC/HEIF 文件',
    saveBtn: '下载',
  },
  ja: {
    dropTitle: 'iPhone の HEIC / HEIF 写真をドロップしてローカル一括変換',
    dropSub: 'ローカル WASM デコーダで JPEG / PNG / WebP へ変換（アップロード不要）',
    chooseFiles: 'HEIC / HEIF を選択',
    settingsEyebrow: '変換設定',
    settingsTitle: 'HEIC / HEIF デコーダー',
    formatLabel: '出力形式',
    qualityLabel: (q) => `画質（${q}%）`,
    reconvertAll: 'すべて再変換',
    downloadZip: (n) => `ZIPで一括保存（${n} 枚）`,
    clearAll: 'クリア',
    queueEyebrow: '変換キュー',
    queueTitle: (n) => `${n} 枚の写真`,
    converting: 'HEICデコード中…',
    errorMsg: 'HEIC/HEIF の解析に失敗しました',
    saveBtn: '保存',
  },
}

export function ImageHeicTool() {
  const copy = useLocalizedCopy(COPY)
  const [format, setFormat] = useState<TargetFmt>('image/jpeg')
  const [quality, setQuality] = useState(90)
  const [items, setItems] = useState<HeicQueueItem[]>([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const itemsRef = useRef<HeicQueueItem[]>([])
  itemsRef.current = items

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => {
        if (it.outUrl) URL.revokeObjectURL(it.outUrl)
      })
    }
  }, [])

  const convertSingle = async (
    file: File,
    targetFmt: TargetFmt,
    q: number,
  ): Promise<{ blob: Blob; url: string; outFormat: TargetFmt }> => {
    const { heicTo, isHeic } = await import('heic-to')
    const looksHeic =
      /\.(heic|heif)$/i.test(file.name) ||
      file.type.includes('heic') ||
      file.type.includes('heif') ||
      (await isHeic(file))

    if (looksHeic) {
      const blob = await heicTo({
        blob: file,
        type: targetFmt,
        quality: targetFmt === 'image/png' ? undefined : q / 100,
      })
      return {
        blob,
        url: URL.createObjectURL(blob),
        outFormat: resolveOutputFormat(blob, targetFmt),
      }
    }

    // Graceful fallback: if user drops standard PNG/JPG, still convert via canvas
    const url = URL.createObjectURL(file)
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const el = new Image()
        el.onload = () => res(el)
        el.onerror = rej
        el.src = url
      })
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      c.getContext('2d')?.drawImage(img, 0, 0)
      const blob = await new Promise<Blob>((res, rej) =>
        c.toBlob(
          (b) => (b ? res(b) : rej(new Error('Encode failed'))),
          targetFmt,
          q / 100,
        ),
      )
      return {
        blob,
        url: URL.createObjectURL(blob),
        outFormat: resolveOutputFormat(blob, targetFmt),
      }
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  const enqueueFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList)
    if (files.length === 0) return

    const targetFmt = format
    const targetQ = quality
    const newEntries: HeicQueueItem[] = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      status: 'converting',
      outBlob: null,
      outUrl: null,
      outFormat: null,
      error: null,
    }))
    setItems((prev) => [...prev, ...newEntries])

    for (const entry of newEntries) {
      try {
        const { blob, url, outFormat } = await convertSingle(entry.file, targetFmt, targetQ)
        setItems((prev) =>
          prev.map((it) =>
            it.id === entry.id
              ? { ...it, status: 'done', outBlob: blob, outUrl: url, outFormat }
              : it,
          ),
        )
      } catch {
        setItems((prev) =>
          prev.map((it) =>
            it.id === entry.id ? { ...it, status: 'error', error: copy.errorMsg } : it,
          ),
        )
      }
    }
  }

  const reconvertAll = async () => {
    const targetFmt = format
    const targetQ = quality
    for (const it of items) {
      setItems((prev) =>
        prev.map((row) => (row.id === it.id ? { ...row, status: 'converting', error: null } : row)),
      )
      try {
        const { blob, url, outFormat } = await convertSingle(it.file, targetFmt, targetQ)
        setItems((prev) =>
          prev.map((row) => {
            if (row.id !== it.id) return row
            if (row.outUrl) URL.revokeObjectURL(row.outUrl)
            return { ...row, status: 'done', outBlob: blob, outUrl: url, outFormat }
          }),
        )
      } catch {
        setItems((prev) =>
          prev.map((row) =>
            row.id === it.id ? { ...row, status: 'error', error: copy.errorMsg } : row,
          ),
        )
      }
    }
  }

  const doneItems = items.filter((i) => i.status === 'done' && i.outBlob)
  const getItemExt = (it: HeicQueueItem) => FORMAT_META[it.outFormat ?? format].ext

  const handleDownloadZip = async () => {
    if (doneItems.length === 0) return
    const zip = await createStoreZip(
      doneItems.map((it) => ({
        name: replaceExtension(it.file.name, getItemExt(it)),
        blob: it.outBlob!,
      })),
    )
    downloadBlob(zip, `heic-converted-${doneItems.length}.zip`)
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void enqueueFiles(e.dataTransfer.files)
        }}
        className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
            : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]'
        }`}
        style={{ borderRadius: 'var(--pt-radius-card)' }}
      >
        <div className="pt-icon-box flex h-12 w-12 items-center justify-center">
          <FileImage className="h-6 w-6 text-[var(--pt-accent)]" />
        </div>
        <div className="pt-display text-base font-bold">{copy.dropTitle}</div>
        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</div>
        <ToolButton variant="primary" size="sm" onClick={() => inputRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" />
          <span>{copy.chooseFiles}</span>
        </ToolButton>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".heic,.heif,image/heic,image/heif,image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void enqueueFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      <ToolPanel
        eyebrow={copy.settingsEyebrow}
        title={copy.settingsTitle}
        actions={
          items.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <ToolButton variant="secondary" size="sm" onClick={reconvertAll}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{copy.reconvertAll}</span>
              </ToolButton>
              {doneItems.length > 0 && (
                <ToolButton variant="primary" size="sm" onClick={handleDownloadZip}>
                  <Package className="h-3.5 w-3.5" />
                  <span>{copy.downloadZip(doneItems.length)}</span>
                </ToolButton>
              )}
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  items.forEach((it) => {
                    if (it.outUrl) URL.revokeObjectURL(it.outUrl)
                  })
                  setItems([])
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearAll}</span>
              </ToolButton>
            </div>
          )
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <ToolField label={copy.formatLabel}>
            <ToolSelect
              value={format}
              onChange={(e) => setFormat(e.target.value as TargetFmt)}
            >
              <option value="image/jpeg">JPEG (.jpg — Best Compatibility)</option>
              <option value="image/png">PNG (.png — Lossless)</option>
              <option value="image/webp">WebP (.webp — Smallest)</option>
            </ToolSelect>
          </ToolField>

          {format !== 'image/png' && (
            <ToolField label={copy.qualityLabel(quality)}>
              <input
                type="range"
                min={40}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
          )}
        </div>
      </ToolPanel>

      {items.length > 0 && (
        <ToolPanel eyebrow={copy.queueEyebrow} title={copy.queueTitle(items.length)}>
          <div className="space-y-2">
            {items.map((it) => {
              const itemExt = getItemExt(it)
              return (
                <div
                  key={it.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {it.outUrl ? (
                      <img
                        src={it.outUrl}
                        alt={it.file.name}
                        className="h-11 w-11 shrink-0 border border-[var(--pt-border)] object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                        <FileImage className="h-5 w-5 text-[var(--pt-ink-muted)]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate pt-mono text-xs font-bold">{it.file.name}</div>
                      <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {formatBytes(it.file.size)}
                        {it.outBlob ? ` → ${formatBytes(it.outBlob.size)}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {it.status === 'converting' && <ToolBadge>{copy.converting}</ToolBadge>}
                    {it.status === 'error' && (
                      <span className="text-xs text-red-600">{it.error}</span>
                    )}
                    {it.status === 'done' && it.outBlob && (
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          downloadBlob(it.outBlob!, replaceExtension(it.file.name, itemExt))
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>
                          {copy.saveBtn} .{itemExt}
                        </span>
                      </ToolButton>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
