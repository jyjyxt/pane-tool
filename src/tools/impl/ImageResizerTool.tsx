import { Download, Link2, Unlink2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import type { ToolEngineProps } from '#/tools/types'

type FitMode = 'stretch' | 'contain' | 'cover'
type ExportFmt = 'image/png' | 'image/jpeg' | 'image/webp'

export interface ImageResizerEngineConfig {
  defaultWidth?: number
  defaultHeight?: number
  lockRatio?: boolean
  defaultFitMode?: FitMode
  defaultFormat?: ExportFmt
  defaultQuality?: number
  preservePresetOnUpload?: boolean
}
type SocialPresetId = 'og' | 'youtube' | 'igSquare' | 'story' | 'fullHd' | 'avatar'

const SOCIAL_PRESETS: readonly { id: SocialPresetId; w: number; h: number }[] = [
  { id: 'og', w: 1200, h: 630 },
  { id: 'youtube', w: 1280, h: 720 },
  { id: 'igSquare', w: 1080, h: 1080 },
  { id: 'story', w: 1080, h: 1920 },
  { id: 'fullHd', w: 1920, h: 1080 },
  { id: 'avatar', w: 512, h: 512 },
]

interface ResizerCopy {
  presets: Record<SocialPresetId, string>
  statOriginal: string
  statTarget: string
  statScaleFactor: string
  aspectLocked: string
  customRatio: string
  statOutputSize: string
  dimensionsEyebrow: string
  resizeControlsTitle: string
  download: string
  widthLabel: string
  heightLabel: string
  toggleAspectLockTitle: string
  scalePercentage: string
  socialPresets: string
  fitModeLabel: string
  fitCover: string
  fitContain: string
  fitStretch: string
  paddingBackground: string
  jpegMatteBackground: string
  loadError: string
  renderError: string
  exportFormat: string
  qualityLabel: (q: number) => string
  pixelArtToggle: string
  outputEyebrow: string
  previewTitle: (w: number, h: number) => string
  resizedPreviewAlt: string
}

const RESIZER_COPY: Record<LocaleId, ResizerCopy> = {
  en: {
    presets: {
      og: 'OG / Link Card',
      youtube: 'YouTube Thumb',
      igSquare: 'Instagram Square',
      story: 'Story / Reels',
      fullHd: 'Full HD 1080p',
      avatar: 'Avatar 512',
    },
    statOriginal: 'Original',
    statTarget: 'Target',
    statScaleFactor: 'Scale Factor',
    aspectLocked: 'Aspect locked',
    customRatio: 'Custom ratio',
    statOutputSize: 'Output Size',
    dimensionsEyebrow: 'Dimensions',
    resizeControlsTitle: 'Resize Controls',
    download: 'Download',
    widthLabel: 'Width (px)',
    heightLabel: 'Height (px)',
    toggleAspectLockTitle: 'Toggle aspect ratio lock',
    scalePercentage: 'Scale Percentage',
    socialPresets: 'Social & Web Presets',
    fitModeLabel: 'Fit Mode (when ratio differs)',
    fitCover: 'Cover (crop excess edges)',
    fitContain: 'Contain (letterbox padding)',
    fitStretch: 'Stretch to exact size',
    paddingBackground: 'Padding Background',
    jpegMatteBackground: 'JPEG Transparency Matte',
    loadError: 'Failed to load image',
    renderError: 'Failed to render resized image',
    exportFormat: 'Export Format',
    qualityLabel: (q) => `Quality (${q}%)`,
    pixelArtToggle: 'Nearest-neighbor (crisp pixel art)',
    outputEyebrow: 'Output',
    previewTitle: (w, h) => `Preview (${w} × ${h})`,
    resizedPreviewAlt: 'Resized preview',
  },
  'zh-CN': {
    presets: {
      og: 'OG / 链接卡片',
      youtube: 'YouTube 封面',
      igSquare: 'Instagram 方形',
      story: '快拍 / Reels',
      fullHd: 'Full HD 1080p',
      avatar: '头像 512',
    },
    statOriginal: '原始尺寸',
    statTarget: '目标尺寸',
    statScaleFactor: '缩放比例',
    aspectLocked: '已锁定宽高比',
    customRatio: '自定义比例',
    statOutputSize: '输出大小',
    dimensionsEyebrow: '尺寸',
    resizeControlsTitle: '缩放设置',
    download: '下载',
    widthLabel: '宽度 (px)',
    heightLabel: '高度 (px)',
    toggleAspectLockTitle: '切换宽高比锁定',
    scalePercentage: '百分比缩放',
    socialPresets: '社媒与网页预设',
    fitModeLabel: '适配模式（宽高比不同时）',
    fitCover: '填充裁切（裁去多余边缘）',
    fitContain: '完整包含（留白补边）',
    fitStretch: '拉伸至目标尺寸',
    paddingBackground: '补边背景色',
    jpegMatteBackground: 'JPEG 透明背景填充色',
    loadError: '图片加载失败',
    renderError: '调整尺寸渲染失败',
    exportFormat: '导出格式',
    qualityLabel: (q) => `质量 (${q}%)`,
    pixelArtToggle: '最近邻插值（清晰像素画）',
    outputEyebrow: '输出',
    previewTitle: (w, h) => `预览 (${w} × ${h})`,
    resizedPreviewAlt: '调整尺寸后的预览',
  },
  ja: {
    presets: {
      og: 'OG / リンクカード',
      youtube: 'YouTube サムネイル',
      igSquare: 'Instagram 正方形',
      story: 'ストーリー / リール',
      fullHd: 'Full HD 1080p',
      avatar: 'アバター 512',
    },
    statOriginal: '元のサイズ',
    statTarget: '出力サイズ',
    statScaleFactor: '拡大縮小率',
    aspectLocked: '縦横比を固定',
    customRatio: 'カスタム比率',
    statOutputSize: 'ファイルサイズ',
    dimensionsEyebrow: 'サイズ設定',
    resizeControlsTitle: 'リサイズ設定',
    download: 'ダウンロード',
    widthLabel: '幅 (px)',
    heightLabel: '高さ (px)',
    toggleAspectLockTitle: '縦横比ロックの切り替え',
    scalePercentage: 'パーセント指定',
    socialPresets: 'SNS・Web プリセット',
    fitModeLabel: 'フィットモード（比率が異なる場合）',
    fitCover: 'カバー（はみ出しを切り抜き）',
    fitContain: '収める（余白で補完）',
    fitStretch: '指定サイズに引き伸ばし',
    paddingBackground: '余白の背景色',
    jpegMatteBackground: 'JPEG 透過背景の塗りつぶし色',
    loadError: '画像の読み込みに失敗しました',
    renderError: 'リサイズ画像の生成に失敗しました',
    exportFormat: '出力形式',
    qualityLabel: (q) => `品質 (${q}%)`,
    pixelArtToggle: 'ニアレストネイバー（ドット絵を鮮明に）',
    outputEyebrow: '出力',
    previewTitle: (w, h) => `プレビュー (${w} × ${h})`,
    resizedPreviewAlt: 'リサイズ後のプレビュー',
  },
}

const MAX_DIM = 8192

function clampDim(value: number): number {
  return Math.max(1, Math.min(MAX_DIM, Math.round(Number.isFinite(value) && value > 0 ? value : 1)))
}

function clampProportional(w: number, h: number): { w: number; h: number } {
  const safeW = Number.isFinite(w) && w > 0 ? w : 1
  const safeH = Number.isFinite(h) && h > 0 ? h : 1
  const maxSide = Math.max(safeW, safeH)
  const scale = maxSide > MAX_DIM ? MAX_DIM / maxSide : 1
  return {
    w: Math.max(1, Math.min(MAX_DIM, Math.round(safeW * scale))),
    h: Math.max(1, Math.min(MAX_DIM, Math.round(safeH * scale))),
  }
}

export function ImageResizerTool({
  config,
}: ToolEngineProps<ImageResizerEngineConfig> = {}) {
  const copy = useLocalizedCopy(RESIZER_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const hasPresetSize =
    typeof config?.defaultWidth === 'number' || typeof config?.defaultHeight === 'number'
  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null
  const [width, setWidth] = useState(() => clampDim(config?.defaultWidth ?? 800))
  const [height, setHeight] = useState(() => clampDim(config?.defaultHeight ?? 600))
  const [lockRatio, setLockRatio] = useState(config?.lockRatio ?? !hasPresetSize)
  const [fitMode, setFitMode] = useState<FitMode>(config?.defaultFitMode ?? 'cover')
  const [bgColor, setBgColor] = useState('#FFFFFF')
  const [pixelArt, setPixelArt] = useState(false)
  const [format, setFormat] = useState<ExportFmt>(config?.defaultFormat ?? 'image/png')
  const [quality, setQuality] = useState(config?.defaultQuality ?? 90)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)

  const batchRef = useRef<LoadedImage[]>([])
  batchRef.current = batch
  const previewUrlRef = useRef<string | null>(null)
  previewUrlRef.current = previewUrl

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return
      const loaded: LoadedImage[] = []
      const errors: string[] = []
      for (const f of files) {
        try {
          loaded.push(await loadImageFromFile(f))
        } catch (err) {
          errors.push(
            err instanceof Error ? err.message : copyRef.current.loadError,
          )
        }
      }
      if (loaded.length > 0) {
        setBatch((prev) => {
          if (prev.length === 0) {
            setActiveIndex(0)
            if (!(config?.preservePresetOnUpload ?? hasPresetSize)) {
              const fitted = clampProportional(loaded[0].width, loaded[0].height)
              setWidth(fitted.w)
              setHeight(fitted.h)
            }
          }
          return [...prev, ...loaded]
        })
      }
      setLoadError(errors.length > 0 ? errors.join('; ') : null)
    },
    [config?.preservePresetOnUpload, hasPresetSize],
  )

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  const handleWidthChange = (nextW: number) => {
    const clampedW = clampDim(nextW)
    if (lockRatio && source && source.width > 0 && source.height > 0) {
      const rawH = (clampedW * source.height) / source.width
      if (rawH > MAX_DIM) {
        const fitted = clampProportional(clampedW, rawH)
        setWidth(fitted.w)
        setHeight(fitted.h)
        return
      }
      setWidth(clampedW)
      setHeight(Math.max(1, Math.min(MAX_DIM, Math.round(rawH))))
    } else {
      setWidth(clampedW)
    }
  }

  const handleHeightChange = (nextH: number) => {
    const clampedH = clampDim(nextH)
    if (lockRatio && source && source.width > 0 && source.height > 0) {
      const rawW = (clampedH * source.width) / source.height
      if (rawW > MAX_DIM) {
        const fitted = clampProportional(rawW, clampedH)
        setWidth(fitted.w)
        setHeight(fitted.h)
        return
      }
      setHeight(clampedH)
      setWidth(Math.max(1, Math.min(MAX_DIM, Math.round(rawW))))
    } else {
      setHeight(clampedH)
    }
  }

  const applyScalePercent = (pct: number) => {
    if (!source) return
    const fitted = clampProportional(
      (source.width * pct) / 100,
      (source.height * pct) / 100,
    )
    setWidth(fitted.w)
    setHeight(fitted.h)
  }

  const renderOne = useCallback(
    async (img: LoadedImage): Promise<Blob> => {
      const w = Math.max(1, Math.min(8192, width))
      const h = Math.max(1, Math.min(8192, height))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingEnabled = !pixelArt
      ctx.imageSmoothingQuality = pixelArt ? 'low' : 'high'

      if (fitMode === 'contain') {
        ctx.fillStyle = bgColor
        ctx.fillRect(0, 0, w, h)
        const scale = Math.min(w / img.width, h / img.height)
        const dw = img.width * scale
        const dh = img.height * scale
        ctx.drawImage(img.element, (w - dw) / 2, (h - dh) / 2, dw, dh)
      } else if (fitMode === 'cover') {
        const scale = Math.max(w / img.width, h / img.height)
        const sw = w / scale
        const sh = h / scale
        const sx = (img.width - sw) / 2
        const sy = (img.height - sh) / 2
        ctx.drawImage(img.element, sx, sy, sw, sh, 0, 0, w, h)
      } else {
        ctx.drawImage(img.element, 0, 0, w, h)
      }

      return canvasToBlob(canvas, format, quality / 100, bgColor)
    },
    [width, height, fitMode, bgColor, pixelArt, format, quality],
  )

  useEffect(() => {
    if (!source) {
      setOutBlob(null)
      setRenderError(null)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }

    let cancelled = false
    const render = async () => {
      try {
        const blob = await renderOne(source)
        if (cancelled) return
        const url = URL.createObjectURL(blob)
        setOutBlob(blob)
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return url
        })
        setRenderError(null)
      } catch (err) {
        if (!cancelled) {
          setOutBlob(null)
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev)
            return null
          })
          setRenderError(
            err instanceof Error ? err.message : copyRef.current.renderError,
          )
        }
      }
    }

    const t = window.setTimeout(render, 60)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [source, renderOne])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = FORMAT_META[format].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-${width}x${height}.${ext}`)
  }

  return (
    <div className="space-y-4">
      {source && (
        <ImageDropzone
          multiple
          onFiles={handleFiles}
          compact
          currentImage={source}
          onClear={() => {
            batch.forEach((b) => revokeLoadedImage(b))
            setBatch([])
            setActiveIndex(0)
            setLoadError(null)
            setRenderError(null)
          }}
        />
      )}

      <BatchQueueBar
        items={batch}
        activeIndex={activeIndex}
        onSelect={setActiveIndex}
        onRemove={(idx) => {
          setBatch((prev) => {
            revokeLoadedImage(prev[idx])
            const next = prev.filter((_, i) => i !== idx)
            setActiveIndex((cur) => Math.max(0, Math.min(cur, next.length - 1)))
            return next
          })
        }}
        onClearAll={() => {
          batch.forEach((b) => revokeLoadedImage(b))
          setBatch([])
          setActiveIndex(0)
          setLoadError(null)
          setRenderError(null)
        }}
        processItem={async (img) => {
          const blob = await renderOne(img)
          const ext = FORMAT_META[format].ext
          const base = img.name.replace(/\.[^/.]+$/, '') || 'image'
          return { name: `${base}-${width}x${height}.${ext}`, blob }
        }}
        zipFilename={`resized-batch-${batch.length}.zip`}
      />

      {(renderError || loadError) && (
        <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 pt-mono text-xs text-[var(--pt-danger)]">
          {renderError || loadError}
        </div>
      )}

      {source && (
        <>
          {outBlob && (
            <ImageRelayBar
              currentToolId="image-resizer"
              getOutputFiles={async () => {
                const ext = FORMAT_META[format].ext
                if (batch.length <= 1) {
                  const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
                  return [
                    new File([outBlob], `${base}-${width}x${height}.${ext}`, {
                      type: outBlob.type || format,
                    }),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const blob = i === activeIndex ? outBlob : await renderOne(img)
                  const base = img.name.replace(/\.[^/.]+$/, '') || 'image'
                  files.push(
                    new File([blob], `${base}-${width}x${height}.${ext}`, {
                      type: blob.type || format,
                    }),
                  )
                }
                return files
              }}
            />
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.statOriginal}
              value={`${source.width} × ${source.height}`}
              sub={formatBytes(source.size)}
            />
            <StatTile
              label={copy.statTarget}
              value={`${width} × ${height}`}
              sub={`${((width * height) / 1_000_000).toFixed(2)} MP`}
            />
            <StatTile
              label={copy.statScaleFactor}
              value={`${Math.round((width / source.width) * 100)}%`}
              sub={lockRatio ? copy.aspectLocked : copy.customRatio}
            />
            <StatTile
              label={copy.statOutputSize}
              value={outBlob ? formatBytes(outBlob.size) : '…'}
              sub={FORMAT_META[format].label}
            />
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
        <div className={source ? '' : 'order-2 lg:order-1'}>
          <ToolPanel
            eyebrow={copy.dimensionsEyebrow}
            title={copy.resizeControlsTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownload}
                disabled={!source || !outBlob}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {copy.download} {getImageFormatLabel(format)}
                </span>
              </ToolButton>
            }
          >
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                  <ToolField label={copy.widthLabel}>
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
                    title={copy.toggleAspectLockTitle}
                    aria-label={copy.toggleAspectLockTitle}
                  >
                    {lockRatio ? (
                      <Link2 className="h-3.5 w-3.5" />
                    ) : (
                      <Unlink2 className="h-3.5 w-3.5" />
                    )}
                  </ToolButton>

                  <ToolField label={copy.heightLabel}>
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
                  <div className="pt-label mb-1.5">{copy.scalePercentage}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[25, 50, 75, 100, 150, 200].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyScalePercent(pct)}
                        className="pt-chip px-2.5 py-1 text-xs"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="pt-label mb-1.5">{copy.socialPresets}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SOCIAL_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setLockRatio(false)
                          setWidth(p.w)
                          setHeight(p.h)
                        }}
                        className="pt-chip flex flex-col items-start px-2.5 py-1.5 text-left"
                      >
                        <span className="text-xs font-bold">
                          {copy.presets[p.id]}
                        </span>
                        <span className="text-[0.75rem] opacity-70">
                          {p.w} × {p.h}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <ToolField label={copy.fitModeLabel}>
                  <ToolSelect
                    value={fitMode}
                    onChange={(e) => setFitMode(e.target.value as FitMode)}
                  >
                    <option value="cover">{copy.fitCover}</option>
                    <option value="contain">{copy.fitContain}</option>
                    <option value="stretch">{copy.fitStretch}</option>
                  </ToolSelect>
                </ToolField>

                {(fitMode === 'contain' || format === 'image/jpeg') && (
                  <ToolField
                    label={
                      fitMode === 'contain'
                        ? copy.paddingBackground
                        : copy.jpegMatteBackground
                    }
                  >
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

                <div className="space-y-3">
                  <ToolField label={copy.exportFormat}>
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.exportFormat}
                    />
                  </ToolField>

                  {format !== 'image/png' && (
                    <ToolField label={copy.qualityLabel(quality)}>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}
                </div>

                <ToolToggle
                  checked={pixelArt}
                  onChange={setPixelArt}
                  label={copy.pixelArtToggle}
                />
              </div>
            </ToolPanel>
        </div>

        <div className={source ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.outputEyebrow}
            title={copy.previewTitle(width, height)}
          >
            {source ? (
              <CheckerboardStage className="min-h-[340px]">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={copy.resizedPreviewAlt}
                    className="max-h-[460px] max-w-full border border-[var(--pt-border)] object-contain"
                    style={{
                      imageRendering: pixelArt ? 'pixelated' : 'auto',
                    }}
                  />
                )}
              </CheckerboardStage>
            ) : (
              <ImageDropzone multiple onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
