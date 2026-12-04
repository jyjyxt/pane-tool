import { Download, Link2, Unlink2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type FitMode = 'stretch' | 'contain' | 'cover'
type ExportFmt = 'image/png' | 'image/jpeg' | 'image/webp'

const SOCIAL_PRESETS = [
  { label: 'OG / Link Card', w: 1200, h: 630 },
  { label: 'YouTube Thumb', w: 1280, h: 720 },
  { label: 'Instagram Square', w: 1080, h: 1080 },
  { label: 'Story / Reels', w: 1080, h: 1920 },
  { label: 'Full HD 1080p', w: 1920, h: 1080 },
  { label: 'Avatar 512', w: 512, h: 512 },
]

export function ImageResizerTool() {
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [width, setWidth] = useState(800)
  const [height, setHeight] = useState(600)
  const [lockRatio, setLockRatio] = useState(true)
  const [fitMode, setFitMode] = useState<FitMode>('cover')
  const [bgColor, setBgColor] = useState('#F2EAD8')
  const [pixelArt, setPixelArt] = useState(false)
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [quality, setQuality] = useState(90)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
    setWidth(loaded.width)
    setHeight(loaded.height)
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  const handleWidthChange = (nextW: number) => {
    const clamped = Math.max(1, Math.min(8192, Math.round(nextW || 1)))
    setWidth(clamped)
    if (lockRatio && source && source.width > 0) {
      setHeight(Math.max(1, Math.round((clamped * source.height) / source.width)))
    }
  }

  const handleHeightChange = (nextH: number) => {
    const clamped = Math.max(1, Math.min(8192, Math.round(nextH || 1)))
    setHeight(clamped)
    if (lockRatio && source && source.height > 0) {
      setWidth(Math.max(1, Math.round((clamped * source.width) / source.height)))
    }
  }

  const applyScalePercent = (pct: number) => {
    if (!source) return
    setWidth(Math.max(1, Math.round((source.width * pct) / 100)))
    setHeight(Math.max(1, Math.round((source.height * pct) / 100)))
  }

  useEffect(() => {
    if (!source) {
      setOutBlob(null)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }

    let cancelled = false
    const render = async () => {
      const w = Math.max(1, Math.min(8192, width))
      const h = Math.max(1, Math.min(8192, height))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingEnabled = !pixelArt
      ctx.imageSmoothingQuality = pixelArt ? 'low' : 'high'

      if (fitMode === 'contain') {
        if (format === 'image/jpeg') {
          ctx.fillStyle = bgColor
          ctx.fillRect(0, 0, w, h)
        } else {
          ctx.fillStyle = bgColor
          ctx.fillRect(0, 0, w, h)
        }
        const scale = Math.min(w / source.width, h / source.height)
        const dw = source.width * scale
        const dh = source.height * scale
        ctx.drawImage(source.element, (w - dw) / 2, (h - dh) / 2, dw, dh)
      } else if (fitMode === 'cover') {
        const scale = Math.max(w / source.width, h / source.height)
        const sw = w / scale
        const sh = h / scale
        const sx = (source.width - sw) / 2
        const sy = (source.height - sh) / 2
        ctx.drawImage(source.element, sx, sy, sw, sh, 0, 0, w, h)
      } else {
        ctx.drawImage(source.element, 0, 0, w, h)
      }

      const blob = await canvasToBlob(canvas, format, quality / 100, bgColor)
      if (cancelled) return
      const url = URL.createObjectURL(blob)
      setOutBlob(blob)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
    }

    const t = window.setTimeout(render, 60)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [source, width, height, fitMode, bgColor, pixelArt, format, quality])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = FORMAT_META[format].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-${width}x${height}.${ext}`)
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        onClear={() => {
          setSource((prev) => {
            revokeLoadedImage(prev)
            return null
          })
        }}
      />

      {source && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Original"
              value={`${source.width} × ${source.height}`}
              sub={formatBytes(source.size)}
            />
            <StatTile
              label="Target"
              value={`${width} × ${height}`}
              sub={`${((width * height) / 1_000_000).toFixed(2)} MP`}
            />
            <StatTile
              label="Scale Factor"
              value={`${Math.round((width / source.width) * 100)}%`}
              sub={lockRatio ? 'Aspect locked' : 'Custom ratio'}
            />
            <StatTile
              label="Output Size"
              value={outBlob ? formatBytes(outBlob.size) : '…'}
              sub={FORMAT_META[format].label}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
            <ToolPanel
              eyebrow="Dimensions"
              title="Resize Controls"
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!outBlob}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                  <ToolField label="Width (px)">
                    <ToolInput
                      type="number"
                      min={1}
                      max={8192}
                      value={width}
                      onChange={(e) => handleWidthChange(Number(e.target.value))}
                    />
                  </ToolField>

                  <ToolButton
                    variant={lockRatio ? 'primary' : 'ghost'}
                    size="sm"
                    className="mb-0.5 h-9 px-2.5"
                    onClick={() => setLockRatio((v) => !v)}
                    title="Toggle aspect ratio lock"
                  >
                    {lockRatio ? (
                      <Link2 className="h-3.5 w-3.5" />
                    ) : (
                      <Unlink2 className="h-3.5 w-3.5" />
                    )}
                  </ToolButton>

                  <ToolField label="Height (px)">
                    <ToolInput
                      type="number"
                      min={1}
                      max={8192}
                      value={height}
                      onChange={(e) => handleHeightChange(Number(e.target.value))}
                    />
                  </ToolField>
                </div>

                <div>
                  <div className="pt-label mb-1.5">Scale Percentage</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[25, 50, 75, 100, 150, 200].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyScalePercent(pct)}
                        className="pt-chip px-2.5 py-1 text-[11px]"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="pt-label mb-1.5">Social & Web Presets</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SOCIAL_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setLockRatio(false)
                          setWidth(p.w)
                          setHeight(p.h)
                        }}
                        className="pt-chip flex flex-col items-start px-2.5 py-1.5 text-left"
                      >
                        <span className="text-[11px] font-bold">{p.label}</span>
                        <span className="text-[10px] opacity-70">
                          {p.w} × {p.h}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <ToolField label="Fit Mode (when ratio differs)">
                  <ToolSelect
                    value={fitMode}
                    onChange={(e) => setFitMode(e.target.value as FitMode)}
                  >
                    <option value="cover">Cover (crop excess edges)</option>
                    <option value="contain">Contain (letterbox padding)</option>
                    <option value="stretch">Stretch to exact size</option>
                  </ToolSelect>
                </ToolField>

                {fitMode === 'contain' && (
                  <ToolField label="Padding Background">
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                        className="h-9 w-11 cursor-pointer border border-[var(--pt-border)]"
                      />
                      <ToolInput
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                      />
                    </div>
                  </ToolField>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <ToolField label="Export Format">
                    <ToolSelect
                      value={format}
                      onChange={(e) => setFormat(e.target.value as ExportFmt)}
                    >
                      <option value="image/png">PNG</option>
                      <option value="image/webp">WebP</option>
                      <option value="image/jpeg">JPEG</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={`Quality (${quality}%)`}>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      disabled={format === 'image/png'}
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[var(--pt-accent)] disabled:opacity-40"
                    />
                  </ToolField>
                </div>

                <ToolToggle
                  checked={pixelArt}
                  onChange={setPixelArt}
                  label="Nearest-neighbor (crisp pixel art)"
                />
              </div>
            </ToolPanel>

            <ToolPanel eyebrow="Output" title={`Preview (${width} × ${height})`}>
              <CheckerboardStage className="min-h-[340px]">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Resized preview"
                    className="max-h-[460px] max-w-full border border-[var(--pt-border)] object-contain"
                    style={{
                      imageRendering: pixelArt ? 'pixelated' : 'auto',
                    }}
                  />
                )}
              </CheckerboardStage>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
