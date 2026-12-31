import { Download, Eye, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import {
  computeImageHistogram,
  simulateColorBlindCanvas,
} from '#/tools/image/pixelLabUtils'
import type { ColorBlindType } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

interface ColorblindCopy {
  loadError: string
  viewSingle: string
  viewGrid: string
  normal: string
  protanopia: string
  deuteranopia: string
  tritanopia: string
  achromatopsia: string
  downloadSim: string
  histogramTitle: string
  statBrightness: string
  statContrast: string
  statHighlights: string
  statShadows: string
  simTitle: string
}

const COPY: Record<LocaleId, ColorblindCopy> = {
  en: {
    loadError: 'Unable to load image',
    viewSingle: 'Focused Simulation',
    viewGrid: '4-Up Accessibility Grid',
    normal: 'Original (Trichromacy)',
    protanopia: 'Protanopia (Red-Blind)',
    deuteranopia: 'Deuteranopia (Green-Blind)',
    tritanopia: 'Tritanopia (Blue-Blind)',
    achromatopsia: 'Achromatopsia (Monochrome)',
    downloadSim: 'Download Simulated PNG',
    histogramTitle: 'RGB & Luminance Histogram',
    statBrightness: 'Mean Luminance',
    statContrast: 'Contrast (Std Dev)',
    statHighlights: 'Clipped Highlights',
    statShadows: 'Clipped Shadows',
    simTitle: 'Color-Vision Accessibility Simulator',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    viewSingle: '单图细看模式',
    viewGrid: '四联无障碍总览',
    normal: '原始视觉（正常色觉）',
    protanopia: '红色盲（Protanopia）',
    deuteranopia: '绿色盲（Deuteranopia）',
    tritanopia: '蓝黄色盲（Tritanopia）',
    achromatopsia: '全色盲（单色灰度）',
    downloadSim: '导出模拟图 PNG',
    histogramTitle: 'RGB 与亮度直方图分析',
    statBrightness: '平均亮度 (0–255)',
    statContrast: '对比度离散度',
    statHighlights: '高光溢出占比',
    statShadows: '暗部死黑占比',
    simTitle: '色盲视觉无障碍模拟',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    viewSingle: '単体プレビュー',
    viewGrid: '4画面比較グリッド',
    normal: 'オリジナル（一般色覚）',
    protanopia: 'P型（1型2色覚・赤）',
    deuteranopia: 'D型（2型2色覚・緑）',
    tritanopia: 'T型（3型2色覚・青黄）',
    achromatopsia: '全色盲（モノクロ）',
    downloadSim: 'シミュレーションPNGを保存',
    histogramTitle: 'RGB＆輝度ヒストグラム',
    statBrightness: '平均輝度',
    statContrast: 'コントラスト標準偏差',
    statHighlights: '白飛び率',
    statShadows: '黒つぶれ率',
    simTitle: '色覚多様性シミュレーター',
  },
}

const SIM_TYPES: readonly ColorBlindType[] = [
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
]

const SWATCH_PALETTES: Record<ColorBlindType, readonly string[]> = {
  normal: ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'],
  protanopia: ['#8f7b3b', '#c6aa34', '#d8be3f', '#2b67c8', '#5c6ab4'],
  deuteranopia: ['#a97e2f', '#d5ad28', '#c6ae49', '#2b6bc4', '#6d6db1'],
  tritanopia: ['#ec4555', '#f1646d', '#3db5b5', '#127d8b', '#935c6a'],
  achromatopsia: ['#5a5a5a', '#a6a6a6', '#9a9a9a', '#636363', '#757575'],
}

const SHORT_CODES: Record<ColorBlindType, string> = {
  normal: 'NORMAL',
  protanopia: 'PROTAN',
  deuteranopia: 'DEUTAN',
  tritanopia: 'TRITAN',
  achromatopsia: 'MONO',
}

export function ImageColorblindTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'single'>('grid')
  const [selectedType, setSelectedType] = useState<ColorBlindType>('deuteranopia')
  const [previews, setPreviews] = useState<Partial<Record<ColorBlindType, string>>>({})
  const imageRef = useRef<LoadedImage | null>(null)
  const previewsRef = useRef<Partial<Record<ColorBlindType, string>>>({})
  const mountedRef = useRef(true)

  useEffect(() => {
    imageRef.current = image
  }, [image])

  useEffect(() => {
    previewsRef.current = previews
  }, [previews])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      revokeLoadedImage(imageRef.current)
      Object.values(previewsRef.current).forEach((u) => {
        if (u) URL.revokeObjectURL(u)
      })
    }
  }, [])

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        if (!mountedRef.current) {
          revokeLoadedImage(loaded)
          return
        }
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  const histogram = useMemo(() => {
    if (!image) return null
    return computeImageHistogram(image.element)
  }, [image])

  useEffect(() => {
    if (!image) {
      setPreviews((prev) => {
        Object.values(prev).forEach((u) => {
          if (u) URL.revokeObjectURL(u)
        })
        return {}
      })
      return
    }
    let cancelled = false
    const run = async () => {
      const next: Partial<Record<ColorBlindType, string>> = {}
      for (const t of SIM_TYPES) {
        const c = simulateColorBlindCanvas(image.element, t, 900)
        const blob = await canvasToBlob(c, 'image/png', 1)
        if (cancelled) {
          Object.values(next).forEach((u) => {
            if (u) URL.revokeObjectURL(u)
          })
          return
        }
        next[t] = URL.createObjectURL(blob)
      }
      if (cancelled) {
        Object.values(next).forEach((u) => {
          if (u) URL.revokeObjectURL(u)
        })
        return
      }
      setPreviews((prev) => {
        Object.values(prev).forEach((u) => {
          if (u) URL.revokeObjectURL(u)
        })
        return next
      })
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [image])

  const buildHistPath = (bins: number[], maxVal: number) => {
    const w = 512
    const h = 120
    const pts = bins.map((v, i) => {
      const x = (i / 255) * w
      const y = h - (v / Math.max(1, maxVal)) * (h - 6)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    return `M0,${h} L${pts.join(' L')} L${w},${h} Z`
  }

  const histMax = histogram
    ? Math.max(1, ...histogram.r, ...histogram.g, ...histogram.b, ...histogram.luma)
    : 1

  const labelFor = (t: ColorBlindType) => copy[t]

  const buildDownloadName = (name: string, suffix: string) =>
    `${name.replace(/\.[^/.]+$/, '') || 'image'}-${suffix}.png`

  const handleDownloadSelected = async () => {
    if (!image) return
    const c = simulateColorBlindCanvas(image.element, selectedType, 2400)
    const blob = await canvasToBlob(c, 'image/png', 1)
    downloadBlob(blob, buildDownloadName(image.name, selectedType))
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
    sampleUrl: '/demo/tools/upscaler-kingfisher.webp',
  })

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Eye className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {/* STATE 1: EMPTY — Color-Vision Accessibility Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Color-Vision Spectrum Viewfinder */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Eye className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.simTitle}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {viewMode === 'grid' ? '4-UP' : SHORT_CODES[selectedType]}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {viewMode === 'grid' ? (
                  <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-1.5">
                    {SIM_TYPES.map((t) => (
                      <div
                        key={t}
                        className="flex flex-col justify-between overflow-hidden rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5"
                      >
                        <div className="flex flex-1 gap-0.5 overflow-hidden rounded-xs">
                          {SWATCH_PALETTES[t].map((hex) => (
                            <div
                              key={hex}
                              className="flex-1"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <span className="mt-1 pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                          {SHORT_CODES[t]}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-full w-full flex-col justify-between gap-2 rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5">
                    <div className="flex flex-1 gap-1 overflow-hidden rounded">
                      {SWATCH_PALETTES[selectedType].map((hex) => (
                        <div
                          key={hex}
                          className="flex-1 transition-colors duration-200"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                      <span>{labelFor(selectedType)}</span>
                      <span>RGB + LUMA</span>
                    </div>
                  </div>
                )}
                <span className="pointer-events-none absolute bottom-2.5 rounded-full bg-black/60 px-3 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>4 CVD PROFILES · HISTOGRAM</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Eye className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {viewMode === 'grid' ? '4-UP GRID' : SHORT_CODES[selectedType]}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Vision & View Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.simTitle}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['grid', copy.viewGrid],
                      ['single', copy.viewSingle],
                    ] as const
                  ).map(([val, label]) => {
                    const active = viewMode === val
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setViewMode(val)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-center text-xs font-semibold transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.histogramTitle}
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {SIM_TYPES.map((t) => {
                    const active = viewMode === 'single' && selectedType === t
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSelectedType(t)
                          setViewMode('single')
                        }}
                        className={`flex cursor-pointer items-center justify-between border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <span>{labelFor(t)}</span>
                        <span className="flex gap-0.5">
                          {SWATCH_PALETTES[t].slice(0, 4).map((hex) => (
                            <span
                              key={hex}
                              className="h-2.5 w-2.5 rounded-xs border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Eye className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <ToolButton
                size="sm"
                variant={viewMode === 'grid' ? 'primary' : 'secondary'}
                onClick={() => setViewMode('grid')}
              >
                {copy.viewGrid}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={viewMode === 'single' ? 'primary' : 'secondary'}
                onClick={() => setViewMode('single')}
              >
                {copy.viewSingle}
              </ToolButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* STATE 2: ACTIVE — Image Loaded Colorblind Simulator */}
      {image && histogram && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/demo/tools/upscaler-kingfisher.webp"
            currentImage={image}
            onClear={() => {
              setImage((prev) => {
                revokeLoadedImage(prev)
                return null
              })
            }}
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <StatTile label={copy.statBrightness} value={`${histogram.meanLuma.toFixed(1)} / 255`} />
            <StatTile label={copy.statContrast} value={histogram.contrastStd.toFixed(1)} />
            <StatTile label={copy.statHighlights} value={`${histogram.clippedHighlightsPct.toFixed(2)}%`} />
            <StatTile label={copy.statShadows} value={`${histogram.clippedShadowsPct.toFixed(2)}%`} />
          </div>

          <ToolPanel
            title={copy.simTitle}
            actions={
              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  variant={viewMode === 'grid' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                >
                  {copy.viewGrid}
                </ToolButton>
                <ToolButton
                  variant={viewMode === 'single' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setViewMode('single')}
                >
                  {copy.viewSingle}
                </ToolButton>
              </div>
            }
          >
            {viewMode === 'grid' ? (
              <div className="grid gap-3 md:grid-cols-2">
                {SIM_TYPES.map((t) => (
                  <div
                    key={t}
                    className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="pt-mono text-xs font-bold">{labelFor(t)}</span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        className="px-2 py-1"
                        onClick={async () => {
                          const c = simulateColorBlindCanvas(image.element, t, 2400)
                          const blob = await canvasToBlob(c, 'image/png', 1)
                          downloadBlob(blob, buildDownloadName(image.name, t))
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                    <CheckerboardStage className="min-h-[180px]">
                      {previews[t] && (
                        <img
                          src={previews[t]}
                          alt={labelFor(t)}
                          className="max-h-[280px] max-w-full"
                        />
                      )}
                    </CheckerboardStage>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(['normal', ...SIM_TYPES] as const).map((t) => (
                      <ToolButton
                        key={t}
                        variant={selectedType === t ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setSelectedType(t)}
                      >
                        {labelFor(t)}
                      </ToolButton>
                    ))}
                  </div>
                  <ToolButton variant="primary" size="sm" onClick={handleDownloadSelected}>
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadSim}</span>
                  </ToolButton>
                </div>
                <CheckerboardStage className="min-h-[320px]">
                  <img
                    src={selectedType === 'normal' ? image.url : previews[selectedType] || image.url}
                    alt={labelFor(selectedType)}
                    className="max-h-[54svh] max-w-full"
                  />
                </CheckerboardStage>
              </div>
            )}
          </ToolPanel>

          <ToolPanel title={copy.histogramTitle}>
            <ToolField label="R / G / B / Luma (0 → 255)">
              <div className="overflow-hidden border border-[var(--pt-border)] bg-[#0f172a] p-2">
                <svg
                  viewBox="0 0 512 120"
                  className="h-36 w-full"
                  preserveAspectRatio="none"
                >
                  <path d={buildHistPath(histogram.luma, histMax)} fill="rgba(255,255,255,0.22)" />
                  <path d={buildHistPath(histogram.r, histMax)} fill="rgba(239,68,68,0.42)" />
                  <path d={buildHistPath(histogram.g, histMax)} fill="rgba(34,197,94,0.42)" />
                  <path d={buildHistPath(histogram.b, histMax)} fill="rgba(59,130,246,0.45)" />
                </svg>
              </div>
            </ToolField>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
