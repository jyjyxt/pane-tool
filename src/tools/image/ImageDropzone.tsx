import { FolderOpen, GitBranch, ImagePlus, Sparkles, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { resolveCurrentRelayTargetId } from './imageRelay'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import { createSampleImageFile, formatBytes } from './imageUtils'
import type { LoadedImage } from './imageUtils'
import {
  isFileSystemAccessSupported,
  pickLocalDirectory,
  scanDirectoryImages,
} from './localFolderFs'
import type { ReactNode } from 'react'

const DROPZONE_COPY: Record<
  LocaleId,
  {
    defaultTitle: string
    defaultSubtitle: string
    addImages: string
    replace: string
    clear: string
    chooseImages: string
    chooseImage: string
    openFolder: string
    scanningFolder: string
    emptyFolderHint: string
    relayedBanner: (count: number) => string
    generating: string
    loadSample: string
  }
> = {
  en: {
    defaultTitle: 'Drop an image here, click to browse, or paste (⌘V / Ctrl+V)',
    defaultSubtitle:
      'PNG, JPEG, WebP, AVIF, SVG, BMP, GIF — 100% local in your browser',
    addImages: 'Add Images',
    replace: 'Replace',
    clear: 'Clear',
    chooseImages: 'Choose Images',
    chooseImage: 'Choose Image',
    openFolder: 'Open Local Folder',
    scanningFolder: 'Scanning…',
    emptyFolderHint: 'No supported images found in that folder.',
    relayedBanner: (count) =>
      `Loaded ${count} image(s) relayed from previous tool`,
    generating: 'Generating…',
    loadSample: 'Load Sample Image',
  },
  'zh-CN': {
    defaultTitle: '将图片拖放到此处、点击选择，或直接粘贴 (⌘V / Ctrl+V)',
    defaultSubtitle:
      '支持 PNG、JPEG、WebP、AVIF、SVG、BMP、GIF —— 100% 在浏览器本地处理',
    addImages: '添加图片',
    replace: '更换图片',
    clear: '清空',
    chooseImages: '选择图片',
    chooseImage: '选择图片',
    openFolder: '打开本地文件夹',
    scanningFolder: '读取文件夹…',
    emptyFolderHint: '该文件夹下未找到支持的图片文件。',
    relayedBanner: (count) => `已通过工具接力自动载入 ${count} 张图片`,
    generating: '生成中…',
    loadSample: '加载示例图片',
  },
  ja: {
    defaultTitle:
      '画像をここにドロップ、クリックして選択、または貼り付け (⌘V / Ctrl+V)',
    defaultSubtitle:
      'PNG・JPEG・WebP・AVIF・SVG・BMP・GIF 対応 — すべてブラウザ内でローカル処理',
    addImages: '画像を追加',
    replace: '差し替え',
    clear: 'クリア',
    chooseImages: '画像を選択',
    chooseImage: '画像を選択',
    openFolder: 'ローカルフォルダを開く',
    scanningFolder: '読み込み中…',
    emptyFolderHint: 'このフォルダ内に対応画像が見つかりませんでした。',
    relayedBanner: (count) => `前のツールから ${count} 枚の画像をリレー読込しました`,
    generating: '生成中…',
    loadSample: 'サンプル画像を読み込む',
  },
}

export function ImageDropzone({
  onFiles,
  onRejectedFiles,
  accept = 'image/*',
  multiple = false,
  title,
  subtitle,
  sampleVariant = 'scene',
  compact = false,
  currentImage,
  onClear,
  consumeRelay = true,
  includeHeic = false,
}: {
  onFiles: (files: File[]) => void
  onRejectedFiles?: (files: File[]) => void
  accept?: string
  multiple?: boolean
  title?: string
  subtitle?: string
  sampleVariant?: 'scene' | 'emblem'
  compact?: boolean
  currentImage?: LoadedImage | null
  onClear?: () => void
  consumeRelay?: boolean
  includeHeic?: boolean
}) {
  const copy = useLocalizedCopy(DROPZONE_COPY)
  const resolvedTitle = title ?? copy.defaultTitle
  const resolvedSubtitle = subtitle ?? copy.defaultSubtitle
  const inputRef = useRef<HTMLInputElement>(null)
  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = consumeRelay && (relayScope ? relayScope.isPrimaryStage : true)

  const [dragging, setDragging] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [fsSupported, setFsSupported] = useState(false)
  const [scanningFolder, setScanningFolder] = useState(false)
  const [folderNotice, setFolderNotice] = useState<string | null>(null)
  const [relayedCount, setRelayedCount] = useState<number | null>(() => {
    if (!relayEnabled) return null
    const recent = getRecentFileRelayMeta(relayTargetId)
    return recent ? recent.count : null
  })
  const onFilesRef = useRef(onFiles)
  onFilesRef.current = onFiles

  useEffect(() => {
    setFsSupported(isFileSystemAccessSupported())
  }, [])

  // Auto-consume pending relayed images sent from a previous tool or Omni Drop/Paste.
  // Target ID is bound to ToolRelayScope (or locked on mount) so outgoing pages never
  // steal relays meant for the next tool while TanStack Router is transitioning.
  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(
        (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(f.name),
      )
      if (valid.length === 0) return
      const nextFiles = multiple ? valid : [valid[0]]
      setRelayedCount(nextFiles.length)
      onFilesRef.current(nextFiles)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedCount(null)
        onFiles(multiple ? pasted : [pasted[0]])
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [multiple, onFiles, relayTargetId])

  const handleFileList = (list: FileList | null) => {
    if (!list || list.length === 0) return
    const all = Array.from(list)
    const isImageLike = (f: File) =>
      f.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(f.name)
    const arr = all.filter(isImageLike)
    const rejected = all.filter((f) => !isImageLike(f))
    if (rejected.length > 0) {
      onRejectedFiles?.(rejected)
    }
    if (arr.length > 0) {
      clearRecentFileRelayMeta(relayTargetId)
      setRelayedCount(null)
      onFiles(multiple ? arr : [arr[0]])
    }
  }

  const handleLoadSample = async () => {
    setLoadingSample(true)
    try {
      clearRecentFileRelayMeta(relayTargetId)
      setRelayedCount(null)
      const sample = await createSampleImageFile(sampleVariant)
      onFiles([sample])
    } finally {
      setLoadingSample(false)
    }
  }

  const handleOpenFolder = async () => {
    setFolderNotice(null)
    setScanningFolder(true)
    try {
      const dir = await pickLocalDirectory({ mode: 'read', id: 'panetool-import' })
      if (!dir) return
      const scanned = await scanDirectoryImages(dir, { includeHeic })
      if (scanned.length === 0) {
        setFolderNotice(copy.emptyFolderHint)
        return
      }
      clearRecentFileRelayMeta(relayTargetId)
      setRelayedCount(null)
      onFiles(multiple ? scanned.map((s) => s.file) : [scanned[0].file])
    } catch {
      // ignore picker errors
    } finally {
      setScanningFolder(false)
    }
  }

  const handleClear = () => {
    clearRecentFileRelayMeta(relayTargetId)
    setRelayedCount(null)
    onClear?.()
  }

  if (compact && currentImage) {
    return (
      <div className="space-y-2" data-pt-dropzone="image">
        {relayedCount !== null && (
          <div
            className="flex items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <GitBranch className="h-3.5 w-3.5 shrink-0" />
            <span>{copy.relayedBanner(relayedCount)}</span>
          </div>
        )}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDragging(false)
            }
          }}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            handleFileList(e.dataTransfer.files)
          }}
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 border bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 transition-colors',
            dragging
              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
              : 'border-[var(--pt-border)]',
          )}
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={currentImage.url}
            alt={currentImage.name}
            className="h-10 w-10 shrink-0 border border-[var(--pt-border)] object-cover"
          />
          <div className="min-w-0">
            <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
              {currentImage.name}
            </div>
            <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {currentImage.width} × {currentImage.height} px · {formatBytes(currentImage.size)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant="secondary"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{multiple ? copy.addImages : copy.replace}</span>
          </ToolButton>
          {multiple && fsSupported && (
            <ToolButton
              variant="secondary"
              size="sm"
              disabled={scanningFolder}
              onClick={() => void handleOpenFolder()}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>{scanningFolder ? copy.scanningFolder : copy.openFolder}</span>
            </ToolButton>
          )}
          {onClear && (
            <ToolButton variant="ghost" size="sm" onClick={handleClear}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clear}</span>
            </ToolButton>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleFileList(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      </div>
    )
  }

  return (
    <div className="space-y-2" data-pt-dropzone="image">
      {relayedCount !== null && (
        <div
          className="flex items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-accent)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <GitBranch className="h-3.5 w-3.5 shrink-0" />
          <span>{copy.relayedBanner(relayedCount)}</span>
        </div>
      )}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFileList(e.dataTransfer.files)
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-3 border-2 border-dashed px-6 py-10 text-center transition-colors',
          dragging
            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
            : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
        )}
        style={{ borderRadius: 'var(--pt-radius-card)' }}
      >
      <div className="pt-icon-box flex h-12 w-12 items-center justify-center">
        <ImagePlus className="h-6 w-6 text-[var(--pt-accent)]" />
      </div>
      <div className="space-y-1">
        <div className="pt-display text-base font-bold text-[var(--pt-ink)]">
          {resolvedTitle}
        </div>
        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
          {resolvedSubtitle}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
        <ToolButton
          variant="primary"
          size="sm"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{multiple ? copy.chooseImages : copy.chooseImage}</span>
        </ToolButton>

        {multiple && fsSupported && (
          <ToolButton
            variant="secondary"
            size="sm"
            disabled={scanningFolder}
            onClick={() => void handleOpenFolder()}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>{scanningFolder ? copy.scanningFolder : copy.openFolder}</span>
          </ToolButton>
        )}

        <ToolButton
          variant="secondary"
          size="sm"
          onClick={handleLoadSample}
          disabled={loadingSample}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{loadingSample ? copy.generating : copy.loadSample}</span>
        </ToolButton>
      </div>

      {folderNotice && (
        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
          {folderNotice}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files)
          e.target.value = ''
        }}
      />
      </div>
    </div>
  )
}

export function CheckerboardStage({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden border border-[var(--pt-border)] p-3',
        className,
      )}
      style={{
        borderRadius: 'var(--pt-radius-input)',
        backgroundColor: 'var(--pt-surface-alt)',
        backgroundImage:
          'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
      }}
    >
      {children}
    </div>
  )
}
