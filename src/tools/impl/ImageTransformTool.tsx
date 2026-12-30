import {
  Download,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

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

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(source),
  })

  const hasTransform =
    angle !== 0 || flipH || flipV || radiusPct !== 0 || padding !== 0 || !transparentBg

  const busSummary = [
    `${angle}°`,
    flipH ? 'H' : null,
    flipV ? 'V' : null,
    radiusPct > 0 ? `R${radiusPct}%` : null,
  ]
    .filter(Boolean)
    .join(' · ')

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
            <RotateCw className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Geometry Transform Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Live Geometry Viewfinder */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <RotateCw className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.geometryEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {busSummary}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)]"
                style={{
                  borderRadius: 'var(--pt-radius-input)',
                  backgroundColor:
                    !transparentBg || format === 'image/jpeg'
                      ? bgColor
                      : 'var(--pt-surface-alt)',
                  backgroundImage:
                    !transparentBg || format === 'image/jpeg'
                      ? undefined
                      : 'linear-gradient(45deg, rgba(128,128,128,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.12) 75%)',
                  backgroundSize: '14px 14px',
                  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
                }}
              >
                <div
                  className="relative h-[68%] w-[64%] overflow-hidden border border-black/15 shadow-sm transition-all duration-200"
                  style={{
                    borderRadius: `${radiusPct}%`,
                    transform: `scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1}) rotate(${angle}deg)`,
                    background:
                      'linear-gradient(135deg, #1d3557 0%, #457b9d 50%, #e07a5f 100%)',
                  }}
                >
                  <div className="absolute top-3 left-3 h-5 w-5 rounded-full bg-[#fef3c7]/95" />
                  <div
                    className="absolute right-0 bottom-0 left-0 h-1/2 bg-[#1b2838]/75"
                    style={{ clipPath: 'polygon(0 100%, 30% 28%, 58% 76%, 82% 18%, 100% 100%)' }}
                  />
                  <span className="absolute right-2.5 bottom-2 pt-mono text-[9px] font-bold tracking-widest text-white/85">
                    TOP→
                  </span>
                </div>
                <span className="pointer-events-none absolute bottom-2.5 rounded-full bg-black/55 px-3 py-1 pt-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>{copy.geometryTitle}</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <RotateCw className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {angle}° → {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Geometry Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.geometryTitle}
                  </span>
                  {hasTransform && (
                    <button
                      type="button"
                      onClick={resetAll}
                      className="cursor-pointer pt-mono text-[10px] font-semibold text-[var(--pt-accent)] hover:underline"
                    >
                      {copy.reset}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => rotateBy(-90)}
                    className="flex cursor-pointer items-center justify-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-xs font-semibold text-[var(--pt-ink)] transition-all hover:border-[var(--pt-border-strong)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.rotateLeft90}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateBy(90)}
                    className="flex cursor-pointer items-center justify-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-xs font-semibold text-[var(--pt-ink)] transition-all hover:border-[var(--pt-border-strong)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>{copy.rotateRight90}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipH((v) => !v)}
                    className={`flex cursor-pointer items-center justify-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                      flipH
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                    <span>{copy.flipHorizontal}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipV((v) => !v)}
                    className={`flex cursor-pointer items-center justify-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                      flipV
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <FlipVertical2 className="h-3.5 w-3.5" />
                    <span>{copy.flipVertical}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.cornerRadiusLabel(radiusPct)}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[0, 8, 16, 28, 50].map((r) => {
                    const active = radiusPct === r
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRadiusPct(r)}
                        className={`flex-1 cursor-pointer border px-2 py-1 text-center pt-mono text-[11px] font-semibold transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {r === 50 ? copy.circleRadius : `${r}%`}
                      </button>
                    )
                  })}
                </div>
              </div>

              <ToolField label={copy.exportFormatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  ariaLabel={copy.exportFormatLabel}
                />
              </ToolField>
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
              <RotateCw className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <ToolButton variant="secondary" size="sm" onClick={() => rotateBy(-90)}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.rotateLeft90}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={() => rotateBy(90)}>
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

      {/* STATE 2: ACTIVE — Image Loaded Transform Studio */}
      {source && (
        <>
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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[350px_1fr]">
            <div>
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
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.exportFormatLabel}
                    />
                  </ToolField>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                eyebrow={copy.outputEyebrow}
                title={copy.previewTitle(outSize.w, outSize.h)}
                actions={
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
                      <span>
                        {copy.download} {getImageFormatLabel(format)}
                      </span>
                    </ToolButton>
                  </div>
                }
              >
                <CheckerboardStage className="min-h-[360px]">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={copy.transformedPreviewAlt}
                      className="max-h-[54svh] max-w-full object-contain"
                    />
                  )}
                </CheckerboardStage>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
