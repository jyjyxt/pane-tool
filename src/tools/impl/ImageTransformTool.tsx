import {
  Download,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

interface TransformCopy {
  geometryEyebrow: string
  geometryTitle: string
  reset: string
  rotateLeft90: string
  rotateRight90: string
  flipHorizontal: string
  flipVertical: string
  freeAngleLabel: (angle: number) => string
  cornerRadiusLabel: (pct: number) => string
  circleRadius: string
  outerPaddingLabel: (px: number) => string
  transparentBgToggle: string
  backgroundFillLabel: string
  exportFormatLabel: string
  formatPng: string
  formatWebp: string
  formatJpeg: string
  outputEyebrow: string
  previewTitle: (w: number, h: number) => string
  download: string
  transformedPreviewAlt: string
}

const TRANSFORM_COPY: Record<LocaleId, TransformCopy> = {
  en: {
    geometryEyebrow: 'Geometry',
    geometryTitle: 'Rotate, Flip & Frame',
    reset: 'Reset',
    rotateLeft90: 'Rotate -90°',
    rotateRight90: 'Rotate +90°',
    flipHorizontal: 'Flip Horizontal',
    flipVertical: 'Flip Vertical',
    freeAngleLabel: (angle) => `Free Angle: ${angle}°`,
    cornerRadiusLabel: (pct) => `Corner Radius: ${pct}%`,
    circleRadius: 'Circle (50%)',
    outerPaddingLabel: (px) => `Outer Padding: ${px} px`,
    transparentBgToggle: 'Transparent canvas background',
    backgroundFillLabel: 'Background Fill',
    exportFormatLabel: 'Export Format',
    formatPng: 'PNG (Alpha supported)',
    formatWebp: 'WebP (Alpha supported)',
    formatJpeg: 'JPEG (Opaque)',
    outputEyebrow: 'Output',
    previewTitle: (w, h) => `Preview (${w} × ${h})`,
    download: 'Download',
    transformedPreviewAlt: 'Transformed preview',
  },
  'zh-CN': {
    geometryEyebrow: '几何变换',
    geometryTitle: '旋转、翻转与边框',
    reset: '重置',
    rotateLeft90: '逆时针 90°',
    rotateRight90: '顺时针 90°',
    flipHorizontal: '水平翻转',
    flipVertical: '垂直翻转',
    freeAngleLabel: (angle) => `自由旋转角度：${angle}°`,
    cornerRadiusLabel: (pct) => `圆角半径：${pct}%`,
    circleRadius: '圆形 (50%)',
    outerPaddingLabel: (px) => `外边距留白：${px} px`,
    transparentBgToggle: '透明画布背景',
    backgroundFillLabel: '背景填充色',
    exportFormatLabel: '导出格式',
    formatPng: 'PNG（支持透明）',
    formatWebp: 'WebP（支持透明）',
    formatJpeg: 'JPEG（不透明）',
    outputEyebrow: '输出',
    previewTitle: (w, h) => `预览 (${w} × ${h})`,
    download: '下载',
    transformedPreviewAlt: '变换后的预览',
  },
  ja: {
    geometryEyebrow: 'ジオメトリ',
    geometryTitle: '回転・反転・フレーム',
    reset: 'リセット',
    rotateLeft90: '-90° 回転',
    rotateRight90: '+90° 回転',
    flipHorizontal: '左右反転',
    flipVertical: '上下反転',
    freeAngleLabel: (angle) => `自由角度: ${angle}°`,
    cornerRadiusLabel: (pct) => `角丸半径: ${pct}%`,
    circleRadius: '円形 (50%)',
    outerPaddingLabel: (px) => `外側の余白: ${px} px`,
    transparentBgToggle: '透過キャンバス背景',
    backgroundFillLabel: '背景の塗りつぶし色',
    exportFormatLabel: '出力形式',
    formatPng: 'PNG（透過対応）',
    formatWebp: 'WebP（透過対応）',
    formatJpeg: 'JPEG（不透明）',
    outputEyebrow: '出力',
    previewTitle: (w, h) => `プレビュー (${w} × ${h})`,
    download: 'ダウンロード',
    transformedPreviewAlt: '変換後のプレビュー',
  },
}

export function ImageTransformTool() {
  const copy = useLocalizedCopy(TRANSFORM_COPY)

  const [source, setSource] = useState<LoadedImage | null>(null)
  const [angle, setAngle] = useState(0)
  const [flipH, setFlipH] = useState(false)
  const [flipV, setFlipV] = useState(false)
  const [radiusPct, setRadiusPct] = useState(0)
  const [padding, setPadding] = useState(0)
  const [transparentBg, setTransparentBg] = useState(true)
  const [bgColor, setBgColor] = useState('#F2EAD8')
  const [format, setFormat] = useState<'image/png' | 'image/webp' | 'image/jpeg'>('image/png')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [outSize, setOutSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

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

  const resetAll = () => {
    setAngle(0)
    setFlipH(false)
    setFlipV(false)
    setRadiusPct(0)
    setPadding(0)
    setTransparentBg(true)
  }

  const rotateBy = (delta: number) => {
    const effectiveDelta = flipH !== flipV ? -delta : delta
    setAngle((a) => ((a + effectiveDelta + 540) % 360) - 180)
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
      const rad = (angle * Math.PI) / 180
      const absCos = Math.abs(Math.cos(rad))
      const absSin = Math.abs(Math.sin(rad))
      const rotW = Math.max(1, Math.round(source.width * absCos + source.height * absSin))
      const rotH = Math.max(1, Math.round(source.width * absSin + source.height * absCos))

      const pad = Math.max(0, Math.min(400, padding))
      const totalW = rotW + pad * 2
      const totalH = rotH + pad * 2

      const canvas = document.createElement('canvas')
      canvas.width = totalW
      canvas.height = totalH
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'

      if (!transparentBg || format === 'image/jpeg') {
        ctx.fillStyle = bgColor
        ctx.fillRect(0, 0, totalW, totalH)
      }

      // First render rotated/flipped image onto inner canvas so rounded corners clip cleanly
      const inner = document.createElement('canvas')
      inner.width = rotW
      inner.height = rotH
      const ictx = inner.getContext('2d')!
      ictx.imageSmoothingEnabled = true
      ictx.imageSmoothingQuality = 'high'
      ictx.translate(rotW / 2, rotH / 2)
      ictx.scale(flipH ? -1 : 1, flipV ? -1 : 1)
      ictx.rotate(rad)
      ictx.drawImage(
        source.element,
        -source.width / 2,
        -source.height / 2,
        source.width,
        source.height,
      )

      ctx.save()
      if (radiusPct > 0) {
        const radiusPx = (Math.min(rotW, rotH) * radiusPct) / 100
        drawRoundedRectPath(ctx, pad, pad, rotW, rotH, radiusPx)
        ctx.clip()
      }
      ctx.drawImage(inner, pad, pad)
      ctx.restore()

      const blob = await canvasToBlob(canvas, format, 0.92, bgColor)
      if (cancelled) return
      const url = URL.createObjectURL(blob)
      setOutBlob(blob)
      setOutSize({ w: totalW, h: totalH })
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
    }

    const t = window.setTimeout(render, 50)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [source, angle, flipH, flipV, radiusPct, padding, transparentBg, bgColor, format])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = FORMAT_META[format].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-transformed.${ext}`)
  }

  return (
    <div className="space-y-4">
      {source && (
        <ImageDropzone
          onFiles={handleFiles}
          compact
          currentImage={source}
          onClear={() => {
            setSource((prev) => {
              revokeLoadedImage(prev)
              return null
            })
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[350px_1fr]">
        <div className={source ? '' : 'order-2 lg:order-1'}>
          <ToolPanel
            eyebrow={copy.geometryEyebrow}
            title={copy.geometryTitle}
            actions={
              <ToolButton variant="ghost" size="sm" onClick={resetAll}>
                {copy.reset}
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => rotateBy(-90)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.rotateLeft90}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => rotateBy(90)}
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{copy.rotateRight90}</span>
                </ToolButton>
                <ToolButton
                  variant={flipH ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setFlipH((v) => !v)}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  <span>{copy.flipHorizontal}</span>
                </ToolButton>
                <ToolButton
                  variant={flipV ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setFlipV((v) => !v)}
                >
                  <FlipVertical2 className="h-3.5 w-3.5" />
                  <span>{copy.flipVertical}</span>
                </ToolButton>
              </div>

              <ToolField label={copy.freeAngleLabel(angle)}>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={angle}
                  onChange={(e) => setAngle(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.cornerRadiusLabel(radiusPct)}>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={radiusPct}
                  onChange={(e) => setRadiusPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {[0, 8, 16, 28, 50].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRadiusPct(r)}
                      className="pt-chip px-2 py-0.5 text-xs"
                    >
                      {r === 50 ? copy.circleRadius : `${r}%`}
                    </button>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.outerPaddingLabel(padding)}>
                <input
                  type="range"
                  min={0}
                  max={160}
                  value={padding}
                  onChange={(e) => setPadding(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolToggle
                checked={transparentBg}
                onChange={setTransparentBg}
                label={copy.transparentBgToggle}
              />

              {(!transparentBg || format === 'image/jpeg') && (
                <ToolField label={copy.backgroundFillLabel}>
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

              <ToolField label={copy.exportFormatLabel}>
                <ToolSelect
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as 'image/png' | 'image/webp' | 'image/jpeg')
                  }
                >
                  <option value="image/png">{copy.formatPng}</option>
                  <option value="image/webp">{copy.formatWebp}</option>
                  <option value="image/jpeg">{copy.formatJpeg}</option>
                </ToolSelect>
              </ToolField>
            </div>
          </ToolPanel>
        </div>

        <div className={source ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.outputEyebrow}
            title={source ? copy.previewTitle(outSize.w, outSize.h) : copy.outputEyebrow}
            actions={
              source && (
                <div className="flex items-center gap-2">
                  {outBlob && (
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {formatBytes(outBlob.size)}
                    </span>
                  )}
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={handleDownload}
                    disabled={!outBlob}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.download}</span>
                  </ToolButton>
                </div>
              )
            }
          >
            {source ? (
              <CheckerboardStage className="min-h-[360px]">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={copy.transformedPreviewAlt}
                    className="max-h-[460px] max-w-full object-contain"
                  />
                )}
              </CheckerboardStage>
            ) : (
              <ImageDropzone onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
