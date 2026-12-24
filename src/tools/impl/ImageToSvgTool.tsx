import { Download, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { svgToDataUri, traceCanvasToSvg } from '#/tools/image/svgUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type TracePreset = 'logo' | 'lineart' | 'poster' | 'crisp'

interface TraceCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  presetLabel: string
  presetLogo: string
  presetLineart: string
  presetPoster: string
  presetCrisp: string
  modeLabel: string
  modeColor: string
  modeMono: string
  colorsLabel: (c: number) => string
  thresholdLabel: (t: number) => string
  detailLabel: (px: number) => string
  smoothingLabel: (s: number) => string
  minRegionLabel: (px: number) => string
  ignoreWhite: string
  traceBtn: string
  downloadSvg: string
  statPaths: string
  statSvgSize: string
  statColors: string
  previewTitle: string
}

const COPY: Record<LocaleId, TraceCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Vector Tracer',
    controlsTitle: 'Raster to SVG Settings',
    presetLabel: 'Tracing Preset',
    presetLogo: 'Logo / Flat Graphic',
    presetLineart: 'Black & White Line Art',
    presetPoster: 'Color Posterize',
    presetCrisp: 'Crisp Pixel Vector',
    modeLabel: 'Color Mode',
    modeColor: 'Multi-Color Quantized',
    modeMono: 'Monochrome Silhouette',
    colorsLabel: (c) => `Palette Colors (${c})`,
    thresholdLabel: (t) => `Ink Threshold (${t})`,
    detailLabel: (px) => `Trace Resolution (${px} px)`,
    smoothingLabel: (s) => `Curve Smoothing (Level ${s})`,
    minRegionLabel: (px) => `Speckle Filter (${px} px²)`,
    ignoreWhite: 'Ignore near-white background',
    traceBtn: 'Trace to SVG',
    downloadSvg: 'Download .svg',
    statPaths: 'Color Layers',
    statSvgSize: 'SVG File Size',
    statColors: 'Palette Swatches',
    previewTitle: 'Vectorized SVG Preview',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '位图矢量化',
    controlsTitle: '图片转 SVG 矢量设置',
    presetLabel: '矢量化预设',
    presetLogo: 'Logo / 扁平图标',
    presetLineart: '黑白线稿 / 印章',
    presetPoster: '彩色海报风',
    presetCrisp: '锐利像素矢量',
    modeLabel: '色彩模式',
    modeColor: '多色聚类矢量化',
    modeMono: '单色黑白轮廓',
    colorsLabel: (c) => `矢量色阶数（${c} 色）`,
    thresholdLabel: (t) => `黑白阈值（${t}）`,
    detailLabel: (px) => `追踪采样精度（${px} px）`,
    smoothingLabel: (s) => `路径平滑等级（${s} 级）`,
    minRegionLabel: (px) => `噪点过滤（${px} px²）`,
    ignoreWhite: '自动忽略纯白背景',
    traceBtn: '重新矢量化',
    downloadSvg: '下载矢量 .svg',
    statPaths: '矢量图层数',
    statSvgSize: 'SVG 体积',
    statColors: '提取色数',
    previewTitle: '矢量化结果预览（可无限缩放）',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'ベクター変換',
    controlsTitle: 'ラスタ → SVG トレース設定',
    presetLabel: 'プリセット',
    presetLogo: 'ロゴ・フラット図形',
    presetLineart: '白黒線画・シルエット',
    presetPoster: 'カラーポスター風',
    presetCrisp: 'シャープなドットベクター',
    modeLabel: 'カラーモード',
    modeColor: '多色量子化',
    modeMono: 'モノクロ単色',
    colorsLabel: (c) => `色数（${c} 色）`,
    thresholdLabel: (t) => `しきい値（${t}）`,
    detailLabel: (px) => `トレース解像度（${px} px）`,
    smoothingLabel: (s) => `曲線スムージング（Lv.${s}）`,
    minRegionLabel: (px) => `ノイズ除去（${px} px²）`,
    ignoreWhite: '白い背景を除外',
    traceBtn: 'SVGへトレース',
    downloadSvg: '.svg を保存',
    statPaths: 'パス層数',
    statSvgSize: 'SVGサイズ',
    statColors: '抽出色数',
    previewTitle: 'ベクター化プレビュー',
  },
}

export function ImageToSvgTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'color' | 'monochrome'>('color')
  const [colors, setColors] = useState(6)
  const [threshold, setThreshold] = useState(145)
  const [maxDimension, setMaxDimension] = useState(160)
  const [smoothing, setSmoothing] = useState(2)
  const [minRegion, setMinRegion] = useState(4)
  const [ignoreWhiteBg, setIgnoreWhiteBg] = useState(true)
  const [traced, setTraced] = useState<{
    svg: string
    dataUri: string
    pathCount: number
    palette: string[]
    bytes: number
  } | null>(null)

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const runTrace = useCallback(
    (
      img: LoadedImage,
      opts: {
        mode: 'color' | 'monochrome'
        colors: number
        threshold: number
        maxDimension: number
        smoothing: number
        minRegion: number
        ignoreWhiteBg: boolean
      },
    ) => {
      const res = traceCanvasToSvg(img.element, {
        mode: opts.mode,
        colors: opts.colors,
        threshold: opts.threshold,
        maxDimension: opts.maxDimension,
        smoothing: opts.smoothing,
        minRegionPixels: opts.minRegion,
        ignoreWhiteBg: opts.ignoreWhiteBg,
      })
      const bytes = new TextEncoder().encode(res.svg).byteLength
      setTraced({
        svg: res.svg,
        dataUri: svgToDataUri(res.svg),
        pathCount: res.pathCount,
        palette: res.palette,
        bytes,
      })
    },
    [],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        runTrace(loaded, {
          mode,
          colors,
          threshold,
          maxDimension,
          smoothing,
          minRegion,
          ignoreWhiteBg,
        })
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError, mode, colors, threshold, maxDimension, smoothing, minRegion, ignoreWhiteBg, runTrace],
  )

  const applyPreset = (p: TracePreset) => {
    let next = { mode, colors, threshold, maxDimension, smoothing, minRegion, ignoreWhiteBg }
    if (p === 'logo') {
      next = { mode: 'color', colors: 6, threshold: 145, maxDimension: 160, smoothing: 2, minRegion: 4, ignoreWhiteBg: true }
    } else if (p === 'lineart') {
      next = { mode: 'monochrome', colors: 2, threshold: 145, maxDimension: 200, smoothing: 2, minRegion: 3, ignoreWhiteBg: true }
    } else if (p === 'poster') {
      next = { mode: 'color', colors: 10, threshold: 145, maxDimension: 180, smoothing: 1, minRegion: 6, ignoreWhiteBg: false }
    } else if (p === 'crisp') {
      next = { mode: 'color', colors: 8, threshold: 145, maxDimension: 120, smoothing: 0, minRegion: 1, ignoreWhiteBg: true }
    }
    setMode(next.mode)
    setColors(next.colors)
    setThreshold(next.threshold)
    setMaxDimension(next.maxDimension)
    setSmoothing(next.smoothing)
    setMinRegion(next.minRegion)
    setIgnoreWhiteBg(next.ignoreWhiteBg)
    if (image) runTrace(image, next)
  }

  return (
    <div className="space-y-4">
      {image && (
        <ImageDropzone
          onFiles={handleFiles}
          sampleVariant="emblem"
          compact
          currentImage={image}
          onClear={() => {
            revokeLoadedImage(image)
            setImage(null)
            setTraced(null)
          }}
        />
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && traced && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile label={copy.statPaths} value={String(traced.pathCount)} />
          <StatTile label={copy.statSvgSize} value={formatBytes(traced.bytes)} />
          <StatTile label={copy.statColors} value={String(traced.palette.length)} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.presetLabel}>
                  <div className="grid grid-cols-2 gap-1.5">
                    <ToolButton variant="secondary" size="sm" onClick={() => applyPreset('logo')}>
                      {copy.presetLogo}
                    </ToolButton>
                    <ToolButton variant="secondary" size="sm" onClick={() => applyPreset('lineart')}>
                      {copy.presetLineart}
                    </ToolButton>
                    <ToolButton variant="secondary" size="sm" onClick={() => applyPreset('poster')}>
                      {copy.presetPoster}
                    </ToolButton>
                    <ToolButton variant="secondary" size="sm" onClick={() => applyPreset('crisp')}>
                      {copy.presetCrisp}
                    </ToolButton>
                  </div>
                </ToolField>

                <ToolField label={copy.modeLabel}>
                  <ToolSelect
                    value={mode}
                    onChange={(e) => setMode(e.target.value as 'color' | 'monochrome')}
                  >
                    <option value="color">{copy.modeColor}</option>
                    <option value="monochrome">{copy.modeMono}</option>
                  </ToolSelect>
                </ToolField>

                {mode === 'color' ? (
                  <ToolField label={copy.colorsLabel(colors)}>
                    <input
                      type="range"
                      min={2}
                      max={16}
                      value={colors}
                      onChange={(e) => setColors(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                ) : (
                  <ToolField label={copy.thresholdLabel(threshold)}>
                    <input
                      type="range"
                      min={30}
                      max={235}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                )}

                <ToolField label={copy.detailLabel(maxDimension)}>
                  <input
                    type="range"
                    min={64}
                    max={260}
                    step={8}
                    value={maxDimension}
                    onChange={(e) => setMaxDimension(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.smoothingLabel(smoothing)}>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    value={smoothing}
                    onChange={(e) => setSmoothing(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.minRegionLabel(minRegion)}>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={minRegion}
                    onChange={(e) => setMinRegion(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                {mode === 'color' && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={ignoreWhiteBg}
                      onChange={(e) => setIgnoreWhiteBg(e.target.checked)}
                      className="accent-[var(--pt-accent)]"
                    />
                    <span>{copy.ignoreWhite}</span>
                  </label>
                )}

                <ToolButton
                  variant="secondary"
                  className="w-full"
                  disabled={!image}
                  onClick={() =>
                    image &&
                    runTrace(image, {
                      mode,
                      colors,
                      threshold,
                      maxDimension,
                      smoothing,
                      minRegion,
                      ignoreWhiteBg,
                    })
                  }
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{copy.traceBtn}</span>
                </ToolButton>

                {image && traced && (
                  <div className="flex gap-2">
                    <CopyButton value={traced.svg} />
                    <ToolButton
                      variant="primary"
                      className="flex-1"
                      onClick={() =>
                        downloadBlob(
                          new Blob([traced.svg], { type: 'image/svg+xml' }),
                          replaceExtension(image.name, 'svg'),
                        )
                      }
                    >
                      <Download className="h-4 w-4" />
                      <span>{copy.downloadSvg}</span>
                    </ToolButton>
                  </div>
                )}
              </div>
            </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel title={copy.previewTitle}>
            {image ? (
              <>
                <CheckerboardStage className="min-h-[340px]">
                  {traced && (
                    <img
                      src={traced.dataUri}
                      alt="Traced SVG"
                      className="max-h-[540px] max-w-full object-contain"
                    />
                  )}
                </CheckerboardStage>
                {traced && traced.palette.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {traced.palette.map((hex) => (
                      <span
                        key={hex}
                        className="inline-flex items-center gap-1 border border-[var(--pt-border)] px-2 py-0.5 pt-mono text-xs"
                      >
                        <span
                          className="h-3 w-3 border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                        {hex}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <ImageDropzone onFiles={handleFiles} sampleVariant="emblem" />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
