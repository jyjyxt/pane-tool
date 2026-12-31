import { Download, FileImage, Package, Plus, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { ImageFormatPicker, getImageFormatLabel } from '#/tools/image/ImageFormatPicker'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import {
  FORMAT_META,
  downloadBlob,
  formatBytes,
  replaceExtension,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import type { DragEvent } from 'react'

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
  dropOverlay: string
  chooseFiles: string
  addMore: string
  settingsEyebrow: string
  settingsTitle: string
  formatLabel: string
  qualityLabel: (q: number) => string
  losslessNote: string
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
    dropTitle: 'Drop iPhone HEIC / HEIF photos here',
    dropSub: 'Batch convert .heic / .heif into JPEG, PNG, or WebP via WASM',
    dropOverlay: 'Drop HEIC / HEIF files to convert',
    chooseFiles: 'Choose HEIC / HEIF Files',
    addMore: 'Add HEIC Files',
    settingsEyebrow: 'Conversion Settings',
    settingsTitle: 'Apple HEIC / HEIF Decoder',
    formatLabel: 'Output Format',
    qualityLabel: (q) => `Output Quality (${q}%)`,
    losslessNote: 'Lossless 32-bit RGBA PNG output',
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
    dropTitle: '拖入 iPhone HEIC / HEIF 照片批量转换',
    dropSub: '基于 WASM 解码器，批量转为 JPG / PNG / WebP',
    dropOverlay: '松开即可载入 HEIC / HEIF 文件',
    chooseFiles: '选择 HEIC / HEIF 文件',
    addMore: '继续添加文件',
    settingsEyebrow: '转换参数',
    settingsTitle: '苹果 HEIC / HEIF 批量转换',
    formatLabel: '目标格式',
    qualityLabel: (q) => `画质（${q}%）`,
    losslessNote: '无损 32 位 RGBA PNG 输出',
    reconvertAll: '重新转换全部',
    downloadZip: (n) => `打包下载 ZIP（${n} 张）`,
    clearAll: '清空',
    queueEyebrow: '转换队列',
    queueTitle: (n) => `共 ${n} 张照片`,
    converting: '正在解码 HEIC…',
    errorMsg: '解码失败，请确认是有效的 HEIC/HEIF 文件',
    saveBtn: '下载',
  },
  ja: {
    dropTitle: 'iPhone の HEIC / HEIF 写真をドロップして変換',
    dropSub: 'WASM デコーダで JPEG / PNG / WebP へ一括変換',
    dropOverlay: 'ドロップして HEIC / HEIF を読み込み',
    chooseFiles: 'HEIC / HEIF を選択',
    addMore: 'ファイルを追加',
    settingsEyebrow: '変換設定',
    settingsTitle: 'HEIC / HEIF デコーダー',
    formatLabel: '出力形式',
    qualityLabel: (q) => `画質（${q}%）`,
    losslessNote: '可逆 32-bit RGBA PNG 出力',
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

const QUALITY_PRESETS = [75, 85, 90, 95] as const

export function ImageHeicTool() {
  const copy = useLocalizedCopy(COPY)
  const [format, setFormat] = useState<TargetFmt>('image/jpeg')
  const [quality, setQuality] = useState(90)
  const [items, setItems] = useState<HeicQueueItem[]>([])
  const [dragging, setDragging] = useState(false)
  const dragDepthRef = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const itemsRef = useRef<HeicQueueItem[]>([])
  itemsRef.current = items

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = items.length === 0 && (relayScope ? relayScope.isPrimaryStage : true)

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

  const enqueueFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList)
      if (files.length === 0) return

      clearRecentFileRelayMeta(relayTargetId)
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
    },
    [copy.errorMsg, format, quality, relayTargetId],
  )

  const enqueueRef = useRef(enqueueFiles)
  enqueueRef.current = enqueueFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      if (files.length > 0) void enqueueRef.current(files)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (items.length > 0) return
    const onPaste = (e: ClipboardEvent) => {
      const list = e.clipboardData?.items
      if (!list) return
      const pasted: File[] = []
      for (const item of list) {
        if (item.kind === 'file') {
          const f = item.getAsFile()
          if (f && (f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))) {
            pasted.push(f)
          }
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        void enqueueRef.current(pasted)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [items.length])

  const rootDragProps = {
    onDragEnter: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current += 1
      setDragging(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDragging(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = 0
      setDragging(false)
      if (e.dataTransfer.files.length > 0) {
        void enqueueRef.current(e.dataTransfer.files)
      }
    },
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

  const openFilePicker = () => inputRef.current?.click()
  const clearAll = () => {
    items.forEach((it) => {
      if (it.outUrl) URL.revokeObjectURL(it.outUrl)
    })
    setItems([])
  }

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...rootDragProps}
    >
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

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <FileImage className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — HEIC / HEIF Batch Decoder Deck */}
      {items.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — HEIC Batch Intake Viewfinder */}
            <button
              type="button"
              onClick={openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileImage className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.settingsTitle}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  .HEIC · .HEIF
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-2.5 overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-center"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="relative flex items-center justify-center">
                  <div className="h-14 w-12 -rotate-6 rounded-md border border-[var(--pt-border-strong)] bg-[var(--pt-surface)] shadow-xs" />
                  <div className="absolute flex h-14 w-12 rotate-3 flex-col items-center justify-center rounded-md border border-[var(--pt-accent)] bg-[var(--pt-surface)] shadow-sm">
                    <FileImage className="h-5 w-5 text-[var(--pt-accent)]" />
                    <span className="mt-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                      HEIC
                    </span>
                  </div>
                </div>
                <div className="text-xs font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
                <div className="max-w-[260px] pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {copy.dropSub}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>
                  BATCH · {getImageFormatLabel(format)}
                  {format !== 'image/png' ? ` ${quality}%` : ''}
                </span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {copy.chooseFiles} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <FileImage className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                HEIC → {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Output Cartridge */}
            <div
              className="flex flex-col justify-between gap-4 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  formats={['image/jpeg', 'image/png', 'image/webp']}
                  ariaLabel={copy.formatLabel}
                />
              </ToolField>

              {format !== 'image/png' ? (
                <div className="space-y-2">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.qualityLabel(quality)}
                  </span>
                  <div className="flex gap-1.5">
                    {QUALITY_PRESETS.map((q) => {
                      const active = quality === q
                      return (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setQuality(q)}
                          className={`flex-1 cursor-pointer border py-1.5 text-center pt-mono text-xs font-semibold transition-all ${
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {q}%
                        </button>
                      )
                    })}
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={quality}
                    aria-label={copy.qualityLabel(quality)}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </div>
              ) : (
                <div
                  className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5 pt-mono text-xs text-[var(--pt-ink-muted)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {copy.losslessNote}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <FileImage className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</div>
            </button>
            <ImageFormatPicker
              value={format}
              onChange={setFormat}
              formats={['image/jpeg', 'image/png', 'image/webp']}
              ariaLabel={copy.formatLabel}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.chooseFiles}</span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* STATE 2: ACTIVE — HEIC Batch Queue Loaded */}
      {items.length > 0 && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 py-2.5"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <FileImage className="h-4 w-4 text-[var(--pt-accent)]" />
              <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                {copy.queueTitle(items.length)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton variant="secondary" size="sm" onClick={openFilePicker}>
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addMore}</span>
              </ToolButton>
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
              <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearAll}</span>
              </ToolButton>
            </div>
          </div>

          <ToolPanel eyebrow={copy.settingsEyebrow} title={copy.settingsTitle}>
            <div className="grid gap-4 sm:grid-cols-2">
              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  formats={['image/jpeg', 'image/png', 'image/webp']}
                  ariaLabel={copy.formatLabel}
                />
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
        </>
      )}
    </div>
  )
}
