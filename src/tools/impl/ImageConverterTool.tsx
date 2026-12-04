import { ArrowRight, Download, RefreshCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  detectAvifSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'

interface QueueItem {
  id: string
  image: LoadedImage
  convertedBlob: Blob | null
  convertedUrl: string | null
  error: string | null
}

export function ImageConverterTool() {
  const [items, setItems] = useState<QueueItem[]>([])
  const [targetFormat, setTargetFormat] = useState<OutputImageFormat>('image/webp')
  const [quality, setQuality] = useState(88)
  const [scale, setScale] = useState(1)
  const [matteColor, setMatteColor] = useState('#FFFFFF')
  const [avifSupported, setAvifSupported] = useState(false)
  const [converting, setConverting] = useState(false)

  useEffect(() => {
    detectAvifSupport().then(setAvifSupported)
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    const loaded: QueueItem[] = []
    for (const file of files) {
      try {
        const img = await loadImageFromFile(file)
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          image: img,
          convertedBlob: null,
          convertedUrl: null,
          error: null,
        })
      } catch {
        // skip unreadable file
      }
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded])
    }
  }, [])

  const convertAll = useCallback(async () => {
    if (items.length === 0) return
    setConverting(true)
    const next: QueueItem[] = []
    for (const item of items) {
      if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
      try {
        const w = Math.max(1, Math.round(item.image.width * scale))
        const h = Math.max(1, Math.round(item.image.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')!
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(item.image.element, 0, 0, w, h)
        const blob = await canvasToBlob(
          canvas,
          targetFormat,
          quality / 100,
          matteColor,
        )
        const url = URL.createObjectURL(blob)
        next.push({
          ...item,
          convertedBlob: blob,
          convertedUrl: url,
          error: null,
        })
      } catch (err) {
        next.push({
          ...item,
          convertedBlob: null,
          convertedUrl: null,
          error: err instanceof Error ? err.message : 'Conversion failed',
        })
      }
    }
    setItems(next)
    setConverting(false)
  }, [items, targetFormat, quality, scale, matteColor])

  // Auto-convert whenever target settings or queue length changes
  const queueSignature = items.map((i) => i.id).join('|')
  useEffect(() => {
    if (items.length === 0) return
    let cancelled = false
    const run = async () => {
      setConverting(true)
      const updated = await Promise.all(
        items.map(async (item) => {
          try {
            const w = Math.max(1, Math.round(item.image.width * scale))
            const h = Math.max(1, Math.round(item.image.height * scale))
            const canvas = document.createElement('canvas')
            canvas.width = w
            canvas.height = h
            const ctx = canvas.getContext('2d')!
            ctx.imageSmoothingEnabled = true
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(item.image.element, 0, 0, w, h)
            const blob = await canvasToBlob(
              canvas,
              targetFormat,
              quality / 100,
              matteColor,
            )
            return { id: item.id, blob, error: null as string | null }
          } catch (err) {
            return {
              id: item.id,
              blob: null as Blob | null,
              error: err instanceof Error ? err.message : 'Conversion failed',
            }
          }
        }),
      )
      if (cancelled) return
      setItems((prev) =>
        prev.map((item) => {
          const match = updated.find((u) => u.id === item.id)
          if (!match) return item
          if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
          return {
            ...item,
            convertedBlob: match.blob,
            convertedUrl: match.blob ? URL.createObjectURL(match.blob) : null,
            error: match.error,
          }
        }),
      )
      setConverting(false)
    }
    const t = window.setTimeout(run, 60)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queueSignature, targetFormat, quality, scale, matteColor])

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) {
        revokeLoadedImage(target.image)
        if (target.convertedUrl) URL.revokeObjectURL(target.convertedUrl)
      }
      return prev.filter((i) => i.id !== id)
    })
  }

  const clearAll = () => {
    for (const item of items) {
      revokeLoadedImage(item.image)
      if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
    }
    setItems([])
  }

  const downloadAll = () => {
    const ext = FORMAT_META[targetFormat].ext
    items.forEach((item, index) => {
      if (!item.convertedBlob) return
      window.setTimeout(() => {
        downloadBlob(
          item.convertedBlob!,
          replaceExtension(item.image.name, ext),
        )
      }, index * 140)
    })
  }

  const meta = FORMAT_META[targetFormat]

  return (
    <div className="space-y-4">
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        title="Drop one or more images (including SVG) to batch convert"
        subtitle="Convert between PNG, JPEG, WebP, AVIF, BMP, and multi-size ICO — zero uploads"
      />

      <ToolPanel
        eyebrow="Conversion Target"
        title="Format & Rasterization"
        actions={
          items.length > 0 && (
            <>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={convertAll}
                disabled={converting}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${converting ? 'animate-spin' : ''}`} />
                <span>Re-convert</span>
              </ToolButton>
              <ToolButton
                variant="primary"
                size="sm"
                onClick={downloadAll}
                disabled={converting || !items.some((i) => i.convertedBlob)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download All ({items.length})</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </ToolButton>
            </>
          )
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label="Target Format">
            <ToolSelect
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as OutputImageFormat)}
            >
              <option value="image/webp">WebP (.webp)</option>
              <option value="image/png">PNG (.png)</option>
              <option value="image/jpeg">JPEG (.jpg)</option>
              <option value="image/avif" disabled={!avifSupported}>
                AVIF (.avif){avifSupported ? '' : ' — unsupported in browser'}
              </option>
              <option value="image/bmp">BMP (.bmp, 24-bit)</option>
              <option value="image/x-icon">ICO (.ico, 16/32/48px)</option>
            </ToolSelect>
          </ToolField>

          <ToolField
            label={meta.lossy ? `Quality: ${quality}%` : 'Quality (Lossless)'}
          >
            <input
              type="range"
              min={10}
              max={100}
              disabled={!meta.lossy}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)] disabled:opacity-40"
            />
          </ToolField>

          <ToolField label="Scale (Great for SVG)">
            <ToolSelect
              value={String(scale)}
              onChange={(e) => setScale(Number(e.target.value))}
            >
              <option value="0.5">0.5× (Half)</option>
              <option value="1">1× (Native)</option>
              <option value="2">2× (Retina)</option>
              <option value="4">4× (Ultra HD)</option>
            </ToolSelect>
          </ToolField>

          <ToolField
            label="Background Matte"
            hint={meta.supportsAlpha ? 'Optional (alpha preserved)' : 'Fills transparent pixels'}
          >
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={matteColor}
                disabled={meta.supportsAlpha}
                onChange={(e) => setMatteColor(e.target.value)}
                className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] disabled:opacity-40"
              />
              <ToolInput
                value={matteColor}
                disabled={meta.supportsAlpha}
                onChange={(e) => setMatteColor(e.target.value)}
              />
            </div>
          </ToolField>
        </div>
      </ToolPanel>

      {items.length > 0 && (
        <ToolPanel
          eyebrow="Batch Queue"
          title={`Converted Files (${items.length})`}
        >
          <div className="space-y-2.5">
            {items.map((item) => {
              const outName = replaceExtension(item.image.name, meta.ext)
              const ratio =
                item.convertedBlob && item.image.size > 0
                  ? ((item.convertedBlob.size - item.image.size) / item.image.size) * 100
                  : 0
              return (
                <div
                  key={item.id}
                  className="pt-row-card flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={item.convertedUrl ?? item.image.url}
                      alt={item.image.name}
                      className="h-12 w-12 shrink-0 border border-[var(--pt-border)] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        <span className="truncate">{item.image.name}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                        <span className="truncate text-[var(--pt-accent)]">{outName}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                        <span>
                          {Math.round(item.image.width * scale)} ×{' '}
                          {Math.round(item.image.height * scale)} px
                        </span>
                        <span>·</span>
                        <span>{formatBytes(item.image.size)}</span>
                        <span>→</span>
                        <span className="font-semibold text-[var(--pt-ink)]">
                          {item.convertedBlob ? formatBytes(item.convertedBlob.size) : '…'}
                        </span>
                        {item.convertedBlob && (
                          <ToolBadge tone={ratio <= 0 ? 'success' : 'neutral'}>
                            {ratio <= 0
                              ? `${ratio.toFixed(0)}%`
                              : `+${ratio.toFixed(0)}%`}
                          </ToolBadge>
                        )}
                      </div>
                      {item.error && (
                        <div className="mt-1 pt-mono text-[11px] text-[var(--pt-danger)]">
                          {item.error}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <ToolButton
                      variant="primary"
                      size="sm"
                      disabled={!item.convertedBlob}
                      onClick={() =>
                        item.convertedBlob && downloadBlob(item.convertedBlob, outName)
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Save .{meta.ext}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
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
