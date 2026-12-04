import { ImagePlus, Sparkles, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { createSampleImageFile, formatBytes } from './imageUtils'
import type { LoadedImage } from './imageUtils'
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
    generating: '生成中…',
    loadSample: 'サンプル画像を読み込む',
  },
}

export function ImageDropzone({
  onFiles,
  accept = 'image/*',
  multiple = false,
  title,
  subtitle,
  sampleVariant = 'scene',
  compact = false,
  currentImage,
  onClear,
}: {
  onFiles: (files: File[]) => void
  accept?: string
  multiple?: boolean
  title?: string
  subtitle?: string
  sampleVariant?: 'scene' | 'emblem'
  compact?: boolean
  currentImage?: LoadedImage | null
  onClear?: () => void
}) {
  const copy = useLocalizedCopy(DROPZONE_COPY)
  const resolvedTitle = title ?? copy.defaultTitle
  const resolvedSubtitle = subtitle ?? copy.defaultSubtitle
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)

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
        onFiles(multiple ? pasted : [pasted[0]])
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [multiple, onFiles])

  const handleFileList = (list: FileList | null) => {
    if (!list || list.length === 0) return
    const arr = Array.from(list).filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico)$/i.test(f.name),
    )
    if (arr.length > 0) {
      onFiles(multiple ? arr : [arr[0]])
    }
  }

  const handleLoadSample = async () => {
    setLoadingSample(true)
    try {
      const sample = await createSampleImageFile(sampleVariant)
      onFiles([sample])
    } finally {
      setLoadingSample(false)
    }
  }

  if (compact && currentImage) {
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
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
            <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
              {currentImage.width} × {currentImage.height} px · {formatBytes(currentImage.size)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ToolButton
            variant="secondary"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{multiple ? copy.addImages : copy.replace}</span>
          </ToolButton>
          {onClear && (
            <ToolButton variant="ghost" size="sm" onClick={onClear}>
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
    )
  }

  return (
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
        <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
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
