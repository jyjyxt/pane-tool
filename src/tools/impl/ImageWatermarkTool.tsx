import { Download, Stamp, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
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
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'

type AnchorPos =
  | 'tl'
  | 'tc'
  | 'tr'
  | 'ml'
  | 'c'
  | 'mr'
  | 'bl'
  | 'bc'
  | 'br'

const ANCHORS: Array<{ id: AnchorPos; label: string }> = [
  { id: 'tl', label: '↖' },
  { id: 'tc', label: '↑' },
  { id: 'tr', label: '↗' },
  { id: 'ml', label: '←' },
  { id: 'c', label: '•' },
  { id: 'mr', label: '→' },
  { id: 'bl', label: '↙' },
  { id: 'bc', label: '↓' },
  { id: 'br', label: '↘' },
]

interface ImageWatermarkCopy {
  settingsEyebrow: string
  settingsTitle: string
  download: string
  textStampTab: string
  logoTab: string
  watermarkTextLabel: string
  watermarkTextPlaceholder: string
  sizeLabel: (size: number) => string
  textColorLabel: string
  uploadLogo: string
  logoWidthLabel: (pct: number) => string
  tiledLabel: string
  tileSpacingLabel: (px: number) => string
  anchorLabel: string
  anchorNames: Record<AnchorPos, string>
  edgeMarginLabel: (margin: number) => string
  opacityLabel: (opacity: number) => string
  angleLabel: (angle: number) => string
  dropShadowLabel: string
  outputFormatAria: string
  webpUnsupported: string
  outputEyebrow: string
  outputTitle: string
  previewAlt: string
}

const IMAGE_WATERMARK_COPY: Record<LocaleId, ImageWatermarkCopy> = {
  en: {
    settingsEyebrow: 'Stamp Studio',
    settingsTitle: 'Watermark Settings',
    download: 'Download',
    textStampTab: 'Text Stamp',
    logoTab: 'Image / Logo',
    watermarkTextLabel: 'Watermark Text',
    watermarkTextPlaceholder: '© Your Brand',
    sizeLabel: (size) => `Size: ${size}`,
    textColorLabel: 'Text Color',
    uploadLogo: 'Upload PNG / SVG logo',
    logoWidthLabel: (pct) => `Logo Width: ${pct}% of image`,
    tiledLabel: 'Repeat tiled diagonal pattern',
    tileSpacingLabel: (px) => `Tile Spacing: ${px} px`,
    anchorLabel: 'Anchor',
    anchorNames: {
      tl: 'Top Left',
      tc: 'Top Center',
      tr: 'Top Right',
      ml: 'Middle Left',
      c: 'Center',
      mr: 'Middle Right',
      bl: 'Bottom Left',
      bc: 'Bottom Center',
      br: 'Bottom Right',
    },
    edgeMarginLabel: (margin) => `Edge Margin: ${margin}`,
    opacityLabel: (opacity) => `Opacity: ${opacity}%`,
    angleLabel: (angle) => `Angle: ${angle}°`,
    dropShadowLabel: 'Drop shadow',
    outputFormatAria: 'Output Format',
    webpUnsupported: 'WebP (Unsupported)',
    outputEyebrow: 'Output',
    outputTitle: 'Watermarked Preview',
    previewAlt: 'Watermarked result',
  },
  'zh-CN': {
    settingsEyebrow: '水印工坊',
    settingsTitle: '水印设置',
    download: '下载',
    textStampTab: '文字水印',
    logoTab: '图片 / Logo',
    watermarkTextLabel: '水印文字',
    watermarkTextPlaceholder: '© 你的品牌名',
    sizeLabel: (size) => `字号：${size}`,
    textColorLabel: '文字颜色',
    uploadLogo: '上传 PNG / SVG Logo',
    logoWidthLabel: (pct) => `Logo 宽度：占图片 ${pct}%`,
    tiledLabel: '全图斜向平铺重复水印',
    tileSpacingLabel: (px) => `平铺间距：${px} px`,
    anchorLabel: '定位点',
    anchorNames: {
      tl: '左上',
      tc: '上中',
      tr: '右上',
      ml: '左中',
      c: '正中',
      mr: '右中',
      bl: '左下',
      bc: '下中',
      br: '右下',
    },
    edgeMarginLabel: (margin) => `边缘间距：${margin}`,
    opacityLabel: (opacity) => `不透明度：${opacity}%`,
    angleLabel: (angle) => `旋转角度：${angle}°`,
    dropShadowLabel: '投影效果',
    outputFormatAria: '输出格式',
    webpUnsupported: 'WebP（不支持）',
    outputEyebrow: '输出结果',
    outputTitle: '水印效果预览',
    previewAlt: '水印合成预览',
  },
  ja: {
    settingsEyebrow: 'スタンプスタジオ',
    settingsTitle: '透かし設定',
    download: 'ダウンロード',
    textStampTab: 'テキスト透かし',
    logoTab: '画像 / ロゴ',
    watermarkTextLabel: '透かしテキスト',
    watermarkTextPlaceholder: '© ブランド名',
    sizeLabel: (size) => `サイズ：${size}`,
    textColorLabel: '文字色',
    uploadLogo: 'PNG / SVG ロゴをアップロード',
    logoWidthLabel: (pct) => `ロゴ幅：画像の ${pct}%`,
    tiledLabel: '斜めタイル全面配置を繰り返す',
    tileSpacingLabel: (px) => `タイル間隔：${px} px`,
    anchorLabel: '配置位置',
    anchorNames: {
      tl: '左上',
      tc: '上中央',
      tr: '右上',
      ml: '左中央',
      c: '中央',
      mr: '右中央',
      bl: '左下',
      bc: '下中央',
      br: '右下',
    },
    edgeMarginLabel: (margin) => `余白マージン：${margin}`,
    opacityLabel: (opacity) => `不透明度：${opacity}%`,
    angleLabel: (angle) => `角度：${angle}°`,
    dropShadowLabel: 'ドロップシャドウ',
    outputFormatAria: '出力形式',
    webpUnsupported: 'WebP（非対応）',
    outputEyebrow: '出力',
    outputTitle: '透かしプレビュー',
    previewAlt: '透かし合成プレビュー',
  },
}

let cachedWebpSupport: boolean | null = null

async function detectWebpSupport(): Promise<boolean> {
  if (cachedWebpSupport !== null) return cachedWebpSupport
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.8),
    )
    cachedWebpSupport = Boolean(blob && blob.type === 'image/webp')
  } catch {
    cachedWebpSupport = false
  }
  return cachedWebpSupport
}

function resolveBlobExt(blob: Blob, fallback: OutputImageFormat): string {
  const mime = blob.type as OutputImageFormat
  if (mime && mime in FORMAT_META) {
    return FORMAT_META[mime].ext
  }
  return FORMAT_META[fallback].ext
}

export function ImageWatermarkTool() {
  const copy = useLocalizedCopy(IMAGE_WATERMARK_COPY)
  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null
  const [mode, setMode] = useState<'text' | 'logo'>('text')
  const [text, setText] = useState('© PaneTool Studio')
  const [logo, setLogo] = useState<LoadedImage | null>(null)
  const [tiled, setTiled] = useState(false)
  const [anchor, setAnchor] = useState<AnchorPos>('br')
  const [fontSize, setFontSize] = useState(36)
  const [logoScale, setLogoScale] = useState(22)
  const [color, setColor] = useState('#FFFFFF')
  const [opacity, setOpacity] = useState(55)
  const [angle, setAngle] = useState(-24)
  const [tileGap, setTileGap] = useState(180)
  const [margin, setMargin] = useState(32)
  const [shadow, setShadow] = useState(true)
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png')
  const [webpSupported, setWebpSupported] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)

  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch
  const logoRef = useRef<LoadedImage | null>(logo)
  logoRef.current = logo
  const previewUrlRef = useRef<string | null>(previewUrl)
  previewUrlRef.current = previewUrl

  useEffect(() => {
    let active = true
    detectWebpSupport().then((supported) => {
      if (!active) return
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
    return () => {
      active = false
    }
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    const loaded: LoadedImage[] = []
    for (const f of files) {
      loaded.push(await loadImageFromFile(f))
    }
    setBatch((prev) => {
      if (prev.length === 0) setActiveIndex(0)
      return [...prev, ...loaded]
    })
  }, [])

  const handleLogoFile = async (file: File | undefined) => {
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setLogo((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
  }

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      revokeLoadedImage(logoRef.current)
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  const renderWatermarked = useCallback(
    async (img: LoadedImage): Promise<Blob> => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img.element, 0, 0)

      const drawStampAt = (cx: number, cy: number, rotDeg: number) => {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate((rotDeg * Math.PI) / 180)
        ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity / 100))

        if (shadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.45)'
          ctx.shadowBlur = 8
          ctx.shadowOffsetX = 2
          ctx.shadowOffsetY = 2
        }

        if (mode === 'text' && text.trim()) {
          const scaledFont = Math.max(10, Math.round((fontSize * img.width) / 1000))
          ctx.font = `700 ${scaledFont}px ui-sans-serif, system-ui, -apple-system, sans-serif`
          ctx.fillStyle = color
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(text, 0, 0)
        } else if (mode === 'logo' && logo) {
          const targetW = Math.max(16, (img.width * logoScale) / 100)
          const targetH = (targetW * logo.height) / Math.max(1, logo.width)
          ctx.drawImage(logo.element, -targetW / 2, -targetH / 2, targetW, targetH)
        }
        ctx.restore()
      }

      if (tiled) {
        const stepX = Math.max(80, Math.round((tileGap * img.width) / 800))
        const stepY = Math.max(60, Math.round(stepX * 0.75))
        for (let y = -stepY; y <= img.height + stepY; y += stepY) {
          for (let x = -stepX; x <= img.width + stepX; x += stepX) {
            const offsetX = (Math.floor(y / stepY) % 2) * (stepX / 2)
            drawStampAt(x + offsetX, y, angle)
          }
        }
      } else {
        let stampW = 120
        let stampH = 40
        if (mode === 'text' && text.trim()) {
          const scaledFont = Math.max(10, Math.round((fontSize * img.width) / 1000))
          ctx.font = `700 ${scaledFont}px ui-sans-serif, system-ui, -apple-system, sans-serif`
          const metrics = ctx.measureText(text)
          stampW = metrics.width
          const measuredH =
            (metrics.actualBoundingBoxAscent || 0) +
            (metrics.actualBoundingBoxDescent || 0)
          stampH = Math.max(scaledFont, measuredH)
        } else if (mode === 'logo' && logo) {
          stampW = Math.max(16, (img.width * logoScale) / 100)
          stampH = (stampW * logo.height) / Math.max(1, logo.width)
        }

        const rad = (angle * Math.PI) / 180
        const absCos = Math.abs(Math.cos(rad))
        const absSin = Math.abs(Math.sin(rad))
        const rotW = stampW * absCos + stampH * absSin
        const rotH = stampW * absSin + stampH * absCos

        const m = Math.max(0, Math.round((margin * img.width) / 1000))
        const row = anchor[0]

        let cx = img.width / 2
        let cy = img.height / 2

        if (anchor === 'tl' || anchor === 'ml' || anchor === 'bl') {
          cx = Math.min(m + rotW / 2, img.width / 2)
        }
        if (anchor === 'tr' || anchor === 'mr' || anchor === 'br') {
          cx = Math.max(img.width - m - rotW / 2, img.width / 2)
        }
        if (row === 't') {
          cy = Math.min(m + rotH / 2, img.height / 2)
        }
        if (row === 'b') {
          cy = Math.max(img.height - m - rotH / 2, img.height / 2)
        }

        drawStampAt(cx, cy, angle)
      }

      return canvasToBlob(canvas, format, 0.92)
    },
    [mode, text, logo, tiled, anchor, fontSize, logoScale, color, opacity, angle, tileGap, margin, shadow, format],
  )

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
      const blob = await renderWatermarked(source)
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
  }, [source, renderWatermarked])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = resolveBlobExt(outBlob, format)
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-watermarked.${ext}`)
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        onClear={() => {
          batch.forEach((b) => revokeLoadedImage(b))
          setBatch([])
          setActiveIndex(0)
        }}
      />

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
        }}
        processItem={async (img) => {
          const blob = await renderWatermarked(img)
          const ext = resolveBlobExt(blob, format)
          const base = img.name.replace(/\.[^/.]+$/, '') || 'image'
          return { name: `${base}-watermarked.${ext}`, blob }
        }}
        zipFilename={`watermarked-batch-${batch.length}.zip`}
      />

      {source && (
        <>
          {outBlob && (
            <ImageRelayBar
              currentToolId="image-watermark"
              getOutputFiles={() => {
                const ext = resolveBlobExt(outBlob, format)
                const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
                return [
                  new File([outBlob], `${base}-watermarked.${ext}`, {
                    type: outBlob.type || format,
                  }),
                ]
              }}
            />
          )}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
          <ToolPanel
            eyebrow={copy.settingsEyebrow}
            title={copy.settingsTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownload}
                disabled={!outBlob}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.download}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-active={mode === 'text'}
                  onClick={() => setMode('text')}
                  className="pt-tab flex-1 cursor-pointer px-3 py-1.5 text-xs"
                >
                  {copy.textStampTab}
                </button>
                <button
                  type="button"
                  data-active={mode === 'logo'}
                  onClick={() => setMode('logo')}
                  className="pt-tab flex-1 cursor-pointer px-3 py-1.5 text-xs"
                >
                  {copy.logoTab}
                </button>
              </div>

              {mode === 'text' ? (
                <>
                  <ToolField label={copy.watermarkTextLabel}>
                    <ToolInput
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={copy.watermarkTextPlaceholder}
                    />
                  </ToolField>

                  <div className="grid grid-cols-2 gap-3">
                    <ToolField label={copy.sizeLabel(fontSize)}>
                      <input
                        type="range"
                        min={14}
                        max={120}
                        value={fontSize}
                        aria-label={copy.sizeLabel(fontSize)}
                        onChange={(e) => setFontSize(Number(e.target.value))}
                        className="mt-2 w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.textColorLabel}>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={color}
                          aria-label={copy.textColorLabel}
                          onChange={(e) => setColor(e.target.value)}
                          className="h-9 w-10 cursor-pointer border border-[var(--pt-border)]"
                        />
                        <ToolInput
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                        />
                      </div>
                    </ToolField>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <label
                    className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-4 text-xs font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <Upload className="h-4 w-4 text-[var(--pt-accent)]" />
                    <span className="truncate">
                      {logo ? logo.name : copy.uploadLogo}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleLogoFile(e.target.files?.[0])}
                    />
                  </label>

                  <ToolField label={copy.logoWidthLabel(logoScale)}>
                    <input
                      type="range"
                      min={5}
                      max={70}
                      value={logoScale}
                      aria-label={copy.logoWidthLabel(logoScale)}
                      onChange={(e) => setLogoScale(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                </div>
              )}

              <ToolToggle
                checked={tiled}
                onChange={setTiled}
                label={copy.tiledLabel}
              />

              {tiled ? (
                <ToolField label={copy.tileSpacingLabel(tileGap)}>
                  <input
                    type="range"
                    min={80}
                    max={420}
                    value={tileGap}
                    aria-label={copy.tileSpacingLabel(tileGap)}
                    onChange={(e) => setTileGap(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              ) : (
                <div className="grid grid-cols-[120px_1fr] items-start gap-3">
                  <ToolField label={copy.anchorLabel}>
                    <div className="grid grid-cols-3 gap-1">
                      {ANCHORS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setAnchor(a.id)}
                          data-active={anchor === a.id}
                          title={copy.anchorNames[a.id]}
                          aria-label={copy.anchorNames[a.id]}
                          className="pt-tab flex h-8 w-8 cursor-pointer items-center justify-center text-xs"
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </ToolField>

                  <ToolField label={copy.edgeMarginLabel(margin)}>
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={margin}
                      aria-label={copy.edgeMarginLabel(margin)}
                      onChange={(e) => setMargin(Number(e.target.value))}
                      className="mt-2 w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.opacityLabel(opacity)}>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={opacity}
                    aria-label={copy.opacityLabel(opacity)}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.angleLabel(angle)}>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={angle}
                    aria-label={copy.angleLabel(angle)}
                    onChange={(e) => setAngle(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <ToolToggle
                  checked={shadow}
                  onChange={setShadow}
                  label={copy.dropShadowLabel}
                />
                <div className="w-32">
                  <ToolSelect
                    value={format}
                    aria-label={copy.outputFormatAria}
                    onChange={(e) =>
                      setFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')
                    }
                  >
                    <option value="image/png">PNG</option>
                    <option value="image/webp" disabled={!webpSupported}>
                      {webpSupported ? 'WebP' : copy.webpUnsupported}
                    </option>
                    <option value="image/jpeg">JPEG</option>
                  </ToolSelect>
                </div>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.outputEyebrow}
            title={copy.outputTitle}
            actions={
              outBlob && (
                <span className="inline-flex items-center gap-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <Stamp className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {formatBytes(outBlob.size)}
                </span>
              )
            }
          >
            <CheckerboardStage className="min-h-[380px]">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt={copy.previewAlt}
                  className="max-h-[500px] max-w-full object-contain"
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
