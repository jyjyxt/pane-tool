import { ImagePlus, Sparkles, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { createSampleImageFile, formatBytes } from './imageUtils'
import type { LoadedImage } from './imageUtils'
import type { ReactNode } from 'react'

export function ImageDropzone({
  onFiles,
  accept = 'image/*',
  multiple = false,
  title = 'Drop an image here, click to browse, or paste (⌘V / Ctrl+V)',
  subtitle = 'PNG, JPEG, WebP, AVIF, SVG, BMP, GIF — 100% local in your browser',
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
            <span>{multiple ? 'Add Images' : 'Replace'}</span>
          </ToolButton>
          {onClear && (
            <ToolButton variant="ghost" size="sm" onClick={onClear}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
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
          {title}
        </div>
        <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
          {subtitle}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
        <ToolButton
          variant="primary"
          size="sm"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{multiple ? 'Choose Images' : 'Choose Image'}</span>
        </ToolButton>

        <ToolButton
          variant="secondary"
          size="sm"
          onClick={handleLoadSample}
          disabled={loadingSample}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{loadingSample ? 'Generating…' : 'Load Sample Image'}</span>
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
