import { Download, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'

type CompressFormat = 'image/webp' | 'image/jpeg' | 'image/png'

interface CompressedResult {
  blob: Blob
  url: string
  width: number
  height: number
  qualityUsed: number
}

function renderResizedCanvas(
  img: HTMLImageElement,
  maxDim: number,
): HTMLCanvasElement {
  let w = img.naturalWidth
  let h = img.naturalHeight
  if (maxDim > 0 && (w > maxDim || h > maxDim)) {
    const scale = Math.min(maxDim / w, maxDim / h)
    w = Math.max(1, Math.round(w * scale))
    h = Math.max(1, Math.round(h * scale))
  }
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}

export function ImageCompressorTool() {
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [format, setFormat] = useState<CompressFormat>('image/webp')
  const [quality, setQuality] = useState(78)
  const [maxDimension, setMaxDimension] = useState(0)
  const [targetKb, setTargetKb] = useState('')
  const [matteColor, setMatteColor] = useState('#FFFFFF')
  const [result, setResult] = useState<CompressedResult | null>(null)
  const [splitPos, setSplitPos] = useState(50)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    try {
      const loaded = await loadImageFromFile(file)
      setSource((prev) => {
        revokeLoadedImage(prev)
        return loaded
      })
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load image')
    }
  }, [])

  useEffect(() => {
    return () => {
      revokeLoadedImage(source)
    }
  }, [source])

  useEffect(() => {
    if (!source) {
      setResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url)
        return null
      })
      return
    }

    let cancelled = false
    const run = async () => {
      setBusy(true)
      try {
        const canvas = renderResizedCanvas(source.element, maxDimension)
        const targetBytes = Number(targetKb) > 0 ? Number(targetKb) * 1024 : 0
        let chosenQuality = quality / 100
        let blob: Blob

        if (targetBytes > 0 && format !== 'image/png') {
          // Binary search quality to hit target file size
          let lo = 0.05
          let hi = 0.98
          let bestBlob = await canvasToBlob(canvas, format, lo, matteColor)
          let bestQ = lo
          for (let step = 0; step < 7; step++) {
            const mid = (lo + hi) / 2
            const attempt = await canvasToBlob(canvas, format, mid, matteColor)
            if (attempt.size <= targetBytes) {
              bestBlob = attempt
              bestQ = mid
              lo = mid
            } else {
              hi = mid
            }
          }
          blob = bestBlob
          chosenQuality = bestQ
        } else {
          blob = await canvasToBlob(canvas, format, chosenQuality, matteColor)
        }

        if (cancelled) return
        const url = URL.createObjectURL(blob)
        setResult((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url)
          return {
            blob,
            url,
            width: canvas.width,
            height: canvas.height,
            qualityUsed: Math.round(chosenQuality * 100),
          }
        })
        setError(null)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Compression failed')
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }

    const timer = window.setTimeout(run, 80)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [source, format, quality, maxDimension, targetKb, matteColor])

  const savingsBytes = source && result ? source.size - result.blob.size : 0
  const savingsPct =
    source && result && source.size > 0
      ? ((source.size - result.blob.size) / source.size) * 100
      : 0

  const handleDownload = () => {
    if (!source || !result) return
    const ext = FORMAT_META[format as OutputImageFormat].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(result.blob, `${base}-compressed.${ext}`)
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

      {error && (
        <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 pt-mono text-xs text-[var(--pt-danger)]">
          {error}
        </div>
      )}

      {source && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Original Size"
              value={formatBytes(source.size)}
              sub={`${source.width} × ${source.height} px`}
            />
            <StatTile
              label="Compressed Size"
              value={result ? formatBytes(result.blob.size) : '…'}
              sub={
                result
                  ? `${result.width} × ${result.height} px · ${FORMAT_META[format].label}`
                  : 'Calculating'
              }
            />
            <StatTile
              label="Size Delta"
              value={
                result
                  ? `${savingsPct >= 0 ? '-' : '+'}${Math.abs(savingsPct).toFixed(1)}%`
                  : '…'
              }
              sub={
                result
                  ? savingsBytes >= 0
                    ? `Saved ${formatBytes(savingsBytes)}`
                    : `Larger by ${formatBytes(-savingsBytes)}`
                  : ''
              }
            />
            <StatTile
              label="Effective Quality"
              value={
                format === 'image/png'
                  ? 'Lossless'
                  : result
                    ? `${result.qualityUsed}%`
                    : `${quality}%`
              }
              sub={targetKb ? `Target ≤ ${targetKb} KB` : 'Manual slider'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
            <ToolPanel
              eyebrow="Compression"
              title="Encoder Settings"
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!result || busy}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <ToolField label="Output Format">
                  <ToolSelect
                    value={format}
                    onChange={(e) => setFormat(e.target.value as CompressFormat)}
                  >
                    <option value="image/webp">WebP (Best size & alpha)</option>
                    <option value="image/jpeg">JPEG (Photos, universal)</option>
                    <option value="image/png">PNG (Lossless, resize to shrink)</option>
                  </ToolSelect>
                </ToolField>

                {format !== 'image/png' && (
                  <ToolField
                    label={`Quality: ${quality}%`}
                    hint={targetKb ? 'Overridden by target KB' : undefined}
                  >
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={quality}
                      disabled={Boolean(targetKb)}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {[
                        { label: 'Compact (55%)', q: 55 },
                        { label: 'Balanced (78%)', q: 78 },
                        { label: 'High (90%)', q: 90 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setTargetKb('')
                            setQuality(p.q)
                          }}
                          className="pt-chip px-2 py-0.5 text-[11px]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </ToolField>
                )}

                {format !== 'image/png' && (
                  <ToolField
                    label="Target File Size (KB, optional)"
                    hint="Auto-tunes quality"
                  >
                    <div className="flex items-center gap-2">
                      <ToolInput
                        type="number"
                        min={10}
                        placeholder="e.g. 120"
                        value={targetKb}
                        onChange={(e) => setTargetKb(e.target.value)}
                      />
                      {targetKb && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setTargetKb('')}
                        >
                          Clear
                        </ToolButton>
                      )}
                    </div>
                  </ToolField>
                )}

                <ToolField label="Max Width / Height Cap">
                  <ToolSelect
                    value={String(maxDimension)}
                    onChange={(e) => setMaxDimension(Number(e.target.value))}
                  >
                    <option value="0">Original ({source.width} × {source.height})</option>
                    <option value="2560">2560 px (2.5K)</option>
                    <option value="1920">1920 px (Full HD)</option>
                    <option value="1280">1280 px (Web Hero)</option>
                    <option value="800">800 px (Blog / Card)</option>
                    <option value="512">512 px (Thumbnail)</option>
                  </ToolSelect>
                </ToolField>

                {format === 'image/jpeg' && (
                  <ToolField label="Transparency Matte">
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={matteColor}
                        onChange={(e) => setMatteColor(e.target.value)}
                        className="h-9 w-11 cursor-pointer border border-[var(--pt-border)]"
                      />
                      <ToolInput
                        value={matteColor}
                        onChange={(e) => setMatteColor(e.target.value)}
                      />
                    </div>
                  </ToolField>
                )}

                <div className="flex items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-3 text-[11px] text-[var(--pt-ink-muted)]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>
                    Filename: {replaceExtension(source.name, FORMAT_META[format].ext)}
                  </span>
                </div>
              </div>
            </ToolPanel>

            <ToolPanel
              eyebrow="Live Compare"
              title="Original vs. Compressed"
              actions={
                <div className="flex items-center gap-2">
                  <ToolBadge tone={savingsBytes >= 0 ? 'success' : 'neutral'}>
                    {busy
                      ? 'Encoding…'
                      : savingsBytes >= 0
                        ? `Saved ${savingsPct.toFixed(1)}%`
                        : 'No reduction'}
                  </ToolBadge>
                </div>
              }
            >
              <div className="space-y-3">
                <CheckerboardStage className="min-h-[320px]">
                  <div className="relative inline-block max-h-[440px] max-w-full overflow-hidden select-none">
                    {/* Base: Compressed */}
                    <img
                      src={result?.url ?? source.url}
                      alt="Compressed preview"
                      className="block max-h-[440px] max-w-full object-contain"
                    />
                    {/* Overlay: Original clipped to splitPos */}
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                    >
                      <img
                        src={source.url}
                        alt="Original preview"
                        className="block h-full w-full object-contain"
                      />
                    </div>
                    {/* Divider Line */}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                      style={{ left: `${splitPos}%` }}
                    />
                    <span className="pointer-events-none absolute top-2 left-2 bg-black/70 px-2 py-0.5 pt-mono text-[10px] font-bold text-white uppercase">
                      Original · {formatBytes(source.size)}
                    </span>
                    <span className="pointer-events-none absolute top-2 right-2 bg-black/70 px-2 py-0.5 pt-mono text-[10px] font-bold text-white uppercase">
                      Compressed · {result ? formatBytes(result.blob.size) : '…'}
                    </span>
                  </div>
                </CheckerboardStage>

                <div className="flex items-center gap-3">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label shrink-0">Split {splitPos}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </div>
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
