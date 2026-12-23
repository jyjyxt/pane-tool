import { Download } from 'lucide-react'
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

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(image)}
        currentImage={image}
        onClear={() => {
          setImage((prev) => {
            revokeLoadedImage(prev)
            return null
          })
        }}
      />

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && histogram && (
        <>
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
                        className="!px-2 !py-1"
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
                    className="max-h-[540px] max-w-full"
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
