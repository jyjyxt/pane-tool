import { Download, Eye, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ToolButton,
  ToolField,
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
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

interface FilterState {
  brightness: number
  contrast: number
  saturate: number
  hue: number
  grayscale: number
  sepia: number
  invert: number
  blur: number
  vignette: number
}

const DEFAULT_FILTERS: FilterState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  blur: 0,
  vignette: 0,
}

const PRESETS: Array<{ name: string; values: Partial<FilterState> }> = [
  { name: 'Original', values: {} },
  {
    name: 'Ukiyo Warm',
    values: { contrast: 108, saturate: 118, sepia: 22, vignette: 25 },
  },
  {
    name: 'Noir B&W',
    values: { grayscale: 100, contrast: 132, brightness: 96, vignette: 35 },
  },
  {
    name: 'Vintage Film',
    values: { contrast: 92, saturate: 82, sepia: 38, brightness: 105, vignette: 30 },
  },
  {
    name: 'Crisp Punch',
    values: { contrast: 122, saturate: 128, brightness: 102 },
  },
  {
    name: 'Cool Matte',
    values: { hue: 190, saturate: 75, contrast: 95, brightness: 104 },
  },
  {
    name: 'Negative',
    values: { invert: 100 },
  },
]

function buildCssFilter(f: FilterState): string {
  return [
    `brightness(${f.brightness}%)`,
    `contrast(${f.contrast}%)`,
    `saturate(${f.saturate}%)`,
    `hue-rotate(${f.hue}deg)`,
    `grayscale(${f.grayscale}%)`,
    `sepia(${f.sepia}%)`,
    `invert(${f.invert}%)`,
    `blur(${f.blur}px)`,
  ].join(' ')
}

export function ImageFiltersTool() {
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [showOriginal, setShowOriginal] = useState(false)
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png')
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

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
      const canvas = document.createElement('canvas')
      canvas.width = source.width
      canvas.height = source.height
      const ctx = canvas.getContext('2d')!
      ctx.filter = buildCssFilter(filters)
      ctx.drawImage(source.element, 0, 0, source.width, source.height)
      ctx.filter = 'none'

      if (filters.vignette > 0) {
        const cx = source.width / 2
        const cy = source.height / 2
        const r = Math.hypot(cx, cy)
        const grad = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r)
        grad.addColorStop(0, 'rgba(0,0,0,0)')
        grad.addColorStop(1, `rgba(0,0,0,${(filters.vignette / 100) * 0.85})`)
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, source.width, source.height)
      }

      const blob = await canvasToBlob(canvas, format, 0.92)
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
  }, [source, filters, format])

  const update = (key: keyof FilterState, value: number) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = FORMAT_META[format].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-filtered.${ext}`)
  }

  const sliders: Array<{
    key: keyof FilterState
    label: string
    min: number
    max: number
    unit: string
  }> = [
    { key: 'brightness', label: 'Brightness', min: 20, max: 200, unit: '%' },
    { key: 'contrast', label: 'Contrast', min: 20, max: 200, unit: '%' },
    { key: 'saturate', label: 'Saturation', min: 0, max: 250, unit: '%' },
    { key: 'hue', label: 'Hue Rotate', min: -180, max: 180, unit: '°' },
    { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%' },
    { key: 'sepia', label: 'Sepia', min: 0, max: 100, unit: '%' },
    { key: 'invert', label: 'Invert', min: 0, max: 100, unit: '%' },
    { key: 'blur', label: 'Blur', min: 0, max: 20, unit: 'px' },
    { key: 'vignette', label: 'Vignette', min: 0, max: 100, unit: '%' },
  ]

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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
          <ToolPanel
            eyebrow="Tone & Color"
            title="Adjustments & Presets"
            actions={
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setFilters(DEFAULT_FILTERS)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div>
                <div className="pt-label mb-1.5">Quick Presets</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setFilters({ ...DEFAULT_FILTERS, ...p.values })}
                      className="pt-chip px-2.5 py-1 text-[11px]"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {sliders.map((s) => (
                  <div key={s.key} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="pt-label">{s.label}</span>
                      <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink)]">
                        {filters[s.key]}
                        {s.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      value={filters[s.key]}
                      onChange={(e) => update(s.key, Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                ))}
              </div>

              <ToolField label="Output Format">
                <ToolSelect
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')
                  }
                >
                  <option value="image/png">PNG (Lossless)</option>
                  <option value="image/webp">WebP (92%)</option>
                  <option value="image/jpeg">JPEG (92%)</option>
                </ToolSelect>
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow="Canvas Preview"
            title={showOriginal ? 'Original Image' : 'Filtered Result'}
            actions={
              <div className="flex items-center gap-2">
                <ToolButton
                  variant={showOriginal ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setShowOriginal((v) => !v)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{showOriginal ? 'Viewing Original' : 'Compare Original'}</span>
                </ToolButton>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!outBlob}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{outBlob ? `Save (${formatBytes(outBlob.size)})` : 'Save'}</span>
                </ToolButton>
              </div>
            }
          >
            <CheckerboardStage className="min-h-[380px]">
              <img
                src={showOriginal ? source.url : (previewUrl ?? source.url)}
                alt="Filtered preview"
                className="max-h-[500px] max-w-full object-contain"
              />
            </CheckerboardStage>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
