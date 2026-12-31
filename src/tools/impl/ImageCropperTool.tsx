import { Crop, Download, RotateCcw, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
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
import { useImageStageInput } from '#/tools/image/useImageStageInput'
import type { PointerEvent as ReactPointerEvent } from 'react'

interface CropRect {
  x: number
  y: number
  w: number
  h: number
}

type AspectPreset = 'free' | '1:1' | '4:3' | '16:9' | '3:2' | '9:16'
type DragKind = 'move' | 'nw' | 'ne' | 'sw' | 'se'

const ASPECT_MAP: Record<AspectPreset, number | null> = {
  free: null,
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '3:2': 3 / 2,
  '9:16': 9 / 16,
}

interface CropperCopy {
  frameEyebrow: string
  frameTitle: string
  fullImage: string
  aspectFree: string
  cropSourceAlt: string
  selectionEyebrow: string
  selectionTitle: string
  save: string
  xLabel: string
  yLabel: string
  widthLabel: string
  heightLabel: string
  circleMaskToggle: string
  outputFormatLabel: string
  formatPng: string
  formatWebp: string
  formatJpeg: (circleMask: boolean) => string
  croppedResultAlt: string
}

const CROPPER_COPY: Record<LocaleId, CropperCopy> = {
  en: {
    frameEyebrow: 'Interactive Frame',
    frameTitle: 'Drag Frame or Corner Handles',
    fullImage: 'Full Image',
    aspectFree: 'Free',
    cropSourceAlt: 'Crop source',
    selectionEyebrow: 'Selection',
    selectionTitle: 'Crop Coordinates & Export',
    save: 'Save',
    xLabel: 'X (px)',
    yLabel: 'Y (px)',
    widthLabel: 'Width (px)',
    heightLabel: 'Height (px)',
    circleMaskToggle: 'Circular avatar mask (PNG/WebP)',
    outputFormatLabel: 'Output Format',
    formatPng: 'PNG (Lossless + Alpha)',
    formatWebp: 'WebP (Compact + Alpha)',
    formatJpeg: (circleMask) =>
      `JPEG${circleMask ? ' (disabled for circle mask)' : ''}`,
    croppedResultAlt: 'Cropped result',
  },
  'zh-CN': {
    frameEyebrow: '交互选框',
    frameTitle: '拖动选框或四角控制点',
    fullImage: '全图范围',
    aspectFree: '自由',
    cropSourceAlt: '裁剪原图',
    selectionEyebrow: '选区参数',
    selectionTitle: '裁剪坐标与导出',
    save: '保存',
    xLabel: 'X (px)',
    yLabel: 'Y (px)',
    widthLabel: '宽度 (px)',
    heightLabel: '高度 (px)',
    circleMaskToggle: '圆形头像遮罩（PNG/WebP）',
    outputFormatLabel: '输出格式',
    formatPng: 'PNG（无损 + 透明通道）',
    formatWebp: 'WebP（小体积 + 透明通道）',
    formatJpeg: (circleMask) =>
      `JPEG${circleMask ? '（圆形遮罩不可用）' : ''}`,
    croppedResultAlt: '裁剪预览',
  },
  ja: {
    frameEyebrow: 'インタラクティブ枠',
    frameTitle: '枠や四隅のハンドルをドラッグ',
    fullImage: '画像全体',
    aspectFree: 'フリー',
    cropSourceAlt: '切り抜き元画像',
    selectionEyebrow: '選択範囲',
    selectionTitle: '切り抜き座標と出力',
    save: '保存',
    xLabel: 'X (px)',
    yLabel: 'Y (px)',
    widthLabel: '幅 (px)',
    heightLabel: '高さ (px)',
    circleMaskToggle: '円形アバターマスク（PNG/WebP）',
    outputFormatLabel: '出力形式',
    formatPng: 'PNG（可逆圧縮 + 透過）',
    formatWebp: 'WebP（軽量 + 透過）',
    formatJpeg: (circleMask) =>
      `JPEG${circleMask ? '（円形マスク時は選択不可）' : ''}`,
    croppedResultAlt: '切り抜き結果',
  },
}

export function ImageCropperTool() {
  const copy = useLocalizedCopy(CROPPER_COPY)

  const [source, setSource] = useState<LoadedImage | null>(null)
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 300, h: 300 })
  const [aspect, setAspect] = useState<AspectPreset>('free')
  const aspectRef = useRef<AspectPreset>(aspect)
  aspectRef.current = aspect
  const [circleMask, setCircleMask] = useState(false)
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png')
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    kind: DragKind
    startX: number
    startY: number
    init: CropRect
    scaleX: number
    scaleY: number
  } | null>(null)

  const computeAspectCrop = useCallback((maxW: number, maxH: number, preset: AspectPreset): CropRect => {
    const ratio = ASPECT_MAP[preset]
    if (!ratio) {
      const insetX = maxW >= 20 ? Math.round(maxW * 0.1) : 0
      const insetY = maxH >= 20 ? Math.round(maxH * 0.1) : 0
      return {
        x: insetX,
        y: insetY,
        w: Math.max(1, maxW - insetX * 2),
        h: Math.max(1, maxH - insetY * 2),
      }
    }
    const fillW = maxW < 20 || maxH < 20 ? maxW : maxW * 0.8
    const fillH = maxW < 20 || maxH < 20 ? maxH : maxH * 0.85
    let w = Math.round(fillW)
    let h = Math.round(w / ratio)
    if (h > fillH) {
      h = Math.round(fillH)
      w = Math.round(h * ratio)
    }
    w = Math.min(maxW, Math.max(1, w))
    h = Math.min(maxH, Math.max(1, h))
    return {
      x: Math.max(0, Math.min(maxW - w, Math.round((maxW - w) / 2))),
      y: Math.max(0, Math.min(maxH - h, Math.round((maxH - h) / 2))),
      w,
      h,
    }
  }, [])

  const handleFiles = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      const loaded = await loadImageFromFile(file)
      setSource((prev) => {
        revokeLoadedImage(prev)
        return loaded
      })
      setCrop(computeAspectCrop(loaded.width, loaded.height, aspectRef.current))
    },
    [computeAspectCrop],
  )

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  const applyAspectPreset = (next: AspectPreset) => {
    setAspect(next)
    if (!source) return
    if (!ASPECT_MAP[next]) return
    setCrop(computeAspectCrop(Math.max(1, source.width), Math.max(1, source.height), next))
  }

  const startDrag = (kind: DragKind, e: ReactPointerEvent) => {
    if (!source || !stageRef.current) return
    e.preventDefault()
    e.stopPropagation()
    const rect = stageRef.current.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    dragRef.current = {
      kind,
      startX: e.clientX,
      startY: e.clientY,
      init: { ...crop },
      scaleX: source.width / rect.width,
      scaleY: source.height / rect.height,
    }
  }

  useEffect(() => {
    if (!source) return
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const dx = (e.clientX - drag.startX) * drag.scaleX
      const dy = (e.clientY - drag.startY) * drag.scaleY
      const ratio = ASPECT_MAP[aspect]
      let { x, y, w, h } = drag.init

      if (drag.kind === 'move') {
        x = Math.max(0, Math.min(Math.max(0, source.width - w), Math.round(x + dx)))
        y = Math.max(0, Math.min(Math.max(0, source.height - h), Math.round(y + dy)))
      } else {
        const isWest = drag.kind.includes('w')
        const isNorth = drag.kind.includes('n')
        const anchorX = isWest ? drag.init.x + drag.init.w : drag.init.x
        const anchorY = isNorth ? drag.init.y + drag.init.h : drag.init.y
        const availW = Math.max(1, isWest ? anchorX : source.width - anchorX)
        const availH = Math.max(1, isNorth ? anchorY : source.height - anchorY)
        const rawW = isWest ? drag.init.w - dx : drag.init.w + dx
        const rawH = isNorth ? drag.init.h - dy : drag.init.h + dy
        const baseMin = Math.min(
          20,
          Math.max(1, Math.floor(Math.min(source.width, source.height) / 2)),
        )

        if (ratio) {
          const maxW = Math.min(availW, availH * ratio)
          const minW = Math.min(
            maxW,
            Math.max(1, Math.min(baseMin, availW), Math.min(baseMin, availH) * ratio),
          )
          const targetW =
            Math.abs(dx) >= Math.abs(dy) * ratio ? rawW : rawH * ratio
          const clampedW = Math.max(minW, Math.min(maxW, targetW))
          w = Math.max(1, Math.min(availW, Math.round(clampedW)))
          const roundedH = Math.round(w / ratio)
          if (roundedH > availH) {
            h = availH
            w = Math.max(1, Math.min(availW, Math.floor(h * ratio)))
          } else {
            h = Math.max(1, Math.min(availH, roundedH))
          }
        } else {
          const minW = Math.min(baseMin, availW)
          const minH = Math.min(baseMin, availH)
          w = Math.max(minW, Math.min(availW, Math.round(rawW)))
          h = Math.max(minH, Math.min(availH, Math.round(rawH)))
        }

        x = isWest ? anchorX - w : anchorX
        y = isNorth ? anchorY - h : anchorY
      }

      setCrop({ x, y, w, h })
    }

    const onUp = () => {
      dragRef.current = null
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [source, aspect])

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
      const cw = Math.max(1, Math.round(crop.w))
      const ch = Math.max(1, Math.round(crop.h))
      const canvas = document.createElement('canvas')
      canvas.width = cw
      canvas.height = ch
      const ctx = canvas.getContext('2d')!
      if (circleMask) {
        ctx.beginPath()
        ctx.ellipse(cw / 2, ch / 2, cw / 2, ch / 2, 0, 0, Math.PI * 2)
        ctx.closePath()
        ctx.clip()
      }
      ctx.drawImage(source.element, crop.x, crop.y, cw, ch, 0, 0, cw, ch)
      const exportFmt = circleMask && format === 'image/jpeg' ? 'image/png' : format
      const blob = await canvasToBlob(canvas, exportFmt, 0.92)
      if (cancelled) return
      const url = URL.createObjectURL(blob)
      setOutBlob(blob)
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
  }, [source, crop, circleMask, format])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const exportFmt = circleMask && format === 'image/jpeg' ? 'image/png' : format
    const ext = FORMAT_META[exportFmt].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-cropped-${crop.w}x${crop.h}.${ext}`)
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(source),
    sampleUrl: '/demo/tools/resizer-studio.webp',
  })

  const previewAspectRatio = ASPECT_MAP[aspect] ?? 4 / 3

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
            <Crop className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Precision Crop Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Aspect & Rule-of-Thirds Viewfinder */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Crop className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.frameEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {aspect === 'free' ? copy.aspectFree : aspect}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-white/10 bg-[#141720] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <img
                  src="/demo/tools/resizer-studio.webp"
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                />
                {/* Live morphing rule-of-thirds frame */}
                <div
                  className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden border-2 border-[var(--pt-accent)] shadow-[0_0_0_9999px_rgba(12,15,22,0.42)] transition-all duration-200"
                  style={{
                    aspectRatio: `${previewAspectRatio}`,
                    height: previewAspectRatio >= 1 ? '76%' : '88%',
                    borderRadius: circleMask ? '9999px' : '2px',
                  }}
                >
                  <img
                    src="/demo/tools/resizer-studio.webp"
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-45">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/50" />
                    ))}
                  </div>
                  <span className="z-10 rounded bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                    {circleMask ? '1:1 ●' : aspect === 'free' ? copy.aspectFree : aspect}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{stage.stageCopy.dropOrPasteHint}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Crop className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {circleMask ? 'CIRCLE' : aspect} · {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Aspect Ratio & Mask Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.selectionEyebrow}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['free', '1:1', '4:3', '16:9', '3:2', '9:16'] as AspectPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setAspect(p)
                        if (p !== '1:1') setCircleMask(false)
                      }}
                      className={`cursor-pointer border py-2 pt-mono text-xs font-bold uppercase transition-all ${
                        aspect === p
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {p === 'free' ? copy.aspectFree : p}
                    </button>
                  ))}
                </div>
              </div>

              <ToolToggle
                checked={circleMask}
                onChange={(v) => {
                  setCircleMask(v)
                  if (v) {
                    setAspect('1:1')
                    if (format === 'image/jpeg') setFormat('image/png')
                  }
                }}
                label={copy.circleMaskToggle}
              />

              <ToolField label={copy.outputFormatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  disabledFormats={
                    circleMask ? { 'image/jpeg': copy.formatJpeg(true) } : undefined
                  }
                  ariaLabel={copy.outputFormatLabel}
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
              <Crop className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              {(['free', '1:1', '4:3', '16:9', '3:2', '9:16'] as AspectPreset[]).map((p) => (
                <ToolButton
                  key={p}
                  size="sm"
                  variant={aspect === p ? 'primary' : 'secondary'}
                  onClick={() => setAspect(p)}
                >
                  {p === 'free' ? copy.aspectFree : p}
                </ToolButton>
              ))}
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

      {/* STATE 2: ACTIVE — Image Loaded Cropper Studio */}
      {source && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/demo/tools/resizer-studio.webp"
            currentImage={source}
            onClear={() => {
              setSource((prev) => {
                revokeLoadedImage(prev)
                return null
              })
            }}
          />

          {outBlob && (
            <ImageRelayBar
              currentToolId="image-cropper"
              getOutputFiles={() => {
                const exportFmt = circleMask && format === 'image/jpeg' ? 'image/png' : format
                const ext = FORMAT_META[exportFmt].ext
                const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
                return [
                  new File([outBlob], `${base}-cropped-${crop.w}x${crop.h}.${ext}`, {
                    type: outBlob.type || exportFmt,
                  }),
                ]
              }}
            />
          )}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
            <ToolPanel
              eyebrow={copy.frameEyebrow}
              title={copy.frameTitle}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAspect('free')
                    setCrop({ x: 0, y: 0, w: source.width, h: source.height })
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.fullImage}</span>
                </ToolButton>
              }
            >
              <div className="mb-3 flex flex-wrap gap-1.5">
                {(['free', '1:1', '4:3', '16:9', '3:2', '9:16'] as AspectPreset[]).map(
                  (p) => (
                    <button
                      key={p}
                      type="button"
                      data-active={aspect === p}
                      onClick={() => applyAspectPreset(p)}
                      className="pt-tab cursor-pointer px-2.5 py-1 text-xs uppercase"
                    >
                      {p === 'free' ? copy.aspectFree : p}
                    </button>
                  ),
                )}
              </div>

              <CheckerboardStage className="min-h-[340px]">
                <div
                  ref={stageRef}
                  className="relative inline-block max-h-[54svh] max-w-full select-none touch-none"
                >
                  <img
                    src={source.url}
                    alt={copy.cropSourceAlt}
                    draggable={false}
                    className="block max-h-[54svh] max-w-full object-contain opacity-45"
                  />

                  {/* Active crop box */}
                  <div
                    onPointerDown={(e) => startDrag('move', e)}
                    className="absolute cursor-move border-2 border-[var(--pt-accent)] shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]"
                    style={{
                      left: `${(crop.x / source.width) * 100}%`,
                      top: `${(crop.y / source.height) * 100}%`,
                      width: `${(crop.w / source.width) * 100}%`,
                      height: `${(crop.h / source.height) * 100}%`,
                      borderRadius: circleMask ? '9999px' : '0px',
                      backgroundImage: `url(${source.url})`,
                      backgroundSize: `${(source.width / Math.max(1, crop.w)) * 100}% ${(source.height / Math.max(1, crop.h)) * 100}%`,
                      backgroundPosition: `${crop.w < source.width ? (crop.x / (source.width - crop.w)) * 100 : 0}% ${crop.h < source.height ? (crop.y / (source.height - crop.h)) * 100 : 0}%`,
                    }}
                  >
                    {/* Rule-of-thirds grid */}
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-40">
                      {Array.from({ length: 9 }).map((_, idx) => (
                        <div key={idx} className="border border-white/50" />
                      ))}
                    </div>

                    {/* 4 Corner Handles */}
                    {(
                      [
                        ['nw', '-top-1.5 -left-1.5 cursor-nwse-resize'],
                        ['ne', '-top-1.5 -right-1.5 cursor-nesw-resize'],
                        ['sw', '-bottom-1.5 -left-1.5 cursor-nesw-resize'],
                        ['se', '-bottom-1.5 -right-1.5 cursor-nwse-resize'],
                      ] as const
                    ).map(([corner, posClass]) => (
                      <div
                        key={corner}
                        onPointerDown={(e) => startDrag(corner, e)}
                        className={`absolute h-3.5 w-3.5 border border-white bg-[var(--pt-accent)] ${posClass}`}
                      />
                    ))}
                  </div>
                </div>
              </CheckerboardStage>
            </ToolPanel>

            <ToolPanel
              eyebrow={copy.selectionEyebrow}
              title={copy.selectionTitle}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!outBlob}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {copy.save} {getImageFormatLabel(format)}
                  </span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <ToolField label={copy.xLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0}
                      max={Math.max(0, source.width - crop.w)}
                      value={crop.x}
                      onChange={(e) =>
                        setCrop((c) => ({
                          ...c,
                          x: Math.max(0, Math.min(source.width - c.w, Number(e.target.value) || 0)),
                        }))
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.yLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0}
                      max={Math.max(0, source.height - crop.h)}
                      value={crop.y}
                      onChange={(e) =>
                        setCrop((c) => ({
                          ...c,
                          y: Math.max(0, Math.min(source.height - c.h, Number(e.target.value) || 0)),
                        }))
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.widthLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={1}
                      max={source.width - crop.x}
                      value={crop.w}
                      onChange={(e) =>
                        setCrop((c) => ({
                          ...c,
                          w: Math.max(1, Math.min(source.width - c.x, Number(e.target.value) || 1)),
                        }))
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.heightLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={1}
                      max={source.height - crop.y}
                      value={crop.h}
                      onChange={(e) =>
                        setCrop((c) => ({
                          ...c,
                          h: Math.max(1, Math.min(source.height - c.y, Number(e.target.value) || 1)),
                        }))
                      }
                    />
                  </ToolField>
                </div>

                <ToolToggle
                  checked={circleMask}
                  onChange={(v) => {
                    setCircleMask(v)
                    if (v) {
                      applyAspectPreset('1:1')
                      if (format === 'image/jpeg') setFormat('image/png')
                    }
                  }}
                  label={copy.circleMaskToggle}
                />

                <ToolField label={copy.outputFormatLabel}>
                  <ImageFormatPicker
                    value={format}
                    onChange={setFormat}
                    disabledFormats={
                      circleMask
                        ? { 'image/jpeg': copy.formatJpeg(true) }
                        : undefined
                    }
                    ariaLabel={copy.outputFormatLabel}
                  />
                </ToolField>

                <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Crop className="h-3 w-3" />
                      {crop.w} × {crop.h} px
                    </span>
                    <span>{outBlob ? formatBytes(outBlob.size) : '…'}</span>
                  </div>
                  <CheckerboardStage className="h-44">
                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt={copy.croppedResultAlt}
                        className="max-h-36 max-w-full object-contain"
                      />
                    )}
                  </CheckerboardStage>
                </div>
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
