import { Download, Eye, EyeOff, Redo2, RotateCcw, Sparkles, Undo2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { renderBlurredCanvas } from '#/tools/image/canvasBlur'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

type RedactEffect = 'mosaic' | 'blur' | 'solid'
type RedactShape = 'rect' | 'brush'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'

interface RedactOp {
  shape: RedactShape
  effect: RedactEffect
  intensity: number // block size for mosaic, blur px for blur
  color: string
  // rect coords in image px
  x?: number
  y?: number
  w?: number
  h?: number
  // brush points in image px
  points?: Array<{ x: number; y: number }>
  brushSize?: number
}

interface RedactCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  shapeLabel: string
  shapeRect: string
  shapeBrush: string
  effectLabel: string
  effectMosaic: string
  effectBlur: string
  effectSolid: string
  intensityMosaic: (v: number) => string
  intensityBlur: (v: number) => string
  brushSizeLabel: (v: number) => string
  solidColorLabel: string
  formatLabel: string
  undo: string
  redo: string
  clearMarks: string
  holdOriginal: string
  download: string
  previewEyebrow: string
  previewTitle: string
  dragHint: string
  marksCount: (n: number) => string
}

const COPY: Record<LocaleId, RedactCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Privacy Redaction',
    controlsTitle: 'Mosaic, Blur & Blackout',
    shapeLabel: 'Tool Mode',
    shapeRect: 'Rectangle Box',
    shapeBrush: 'Freehand Brush',
    effectLabel: 'Mask Effect',
    effectMosaic: 'Pixelate Mosaic',
    effectBlur: 'Gaussian Blur',
    effectSolid: 'Solid Redact Bar',
    intensityMosaic: (v) => `Mosaic Block (${v} px)`,
    intensityBlur: (v) => `Blur Radius (${v} px)`,
    brushSizeLabel: (v) => `Brush Diameter (${v} px)`,
    solidColorLabel: 'Bar Color',
    formatLabel: 'Export Format',
    undo: 'Undo',
    redo: 'Redo',
    clearMarks: 'Reset Marks',
    holdOriginal: 'Hold Original',
    download: 'Export Redacted',
    previewEyebrow: 'Interactive Stage',
    previewTitle: 'Drag on Image to Mask Sensitive Areas',
    dragHint: 'Click and drag to cover faces, phone numbers, IDs, or chat names.',
    marksCount: (n) => `${n} mask(s)`,
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '隐私脱敏',
    controlsTitle: '局部打码、模糊与涂黑',
    shapeLabel: '涂抹方式',
    shapeRect: '矩形框选',
    shapeBrush: '画笔涂抹',
    effectLabel: '打码效果',
    effectMosaic: '像素马赛克',
    effectBlur: '局部高斯模糊',
    effectSolid: '纯色遮挡条',
    intensityMosaic: (v) => `马赛克颗粒（${v} px）`,
    intensityBlur: (v) => `模糊强度（${v} px）`,
    brushSizeLabel: (v) => `画笔粗细（${v} px）`,
    solidColorLabel: '遮挡颜色',
    formatLabel: '导出格式',
    undo: '撤销',
    redo: '重做',
    clearMarks: '清空打码',
    holdOriginal: '按住看原图',
    download: '导出脱敏图片',
    previewEyebrow: '交互画布',
    previewTitle: '在图片上拖拽或涂抹敏感区域',
    dragHint: '支持框选或涂抹人脸、手机号、身份证号、车牌与聊天昵称。',
    marksCount: (n) => `${n} 处打码`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'プライバシー保護',
    controlsTitle: 'モザイク・ぼかし・黒塗り',
    shapeLabel: 'ツール形状',
    shapeRect: '矩形選択',
    shapeBrush: 'フリーハンドブラシ',
    effectLabel: 'マスク効果',
    effectMosaic: 'モザイク処理',
    effectBlur: 'ガウスぼかし',
    effectSolid: '塗りつぶし',
    intensityMosaic: (v) => `モザイク粒度（${v} px）`,
    intensityBlur: (v) => `ぼかし半径（${v} px）`,
    brushSizeLabel: (v) => `ブラシサイズ（${v} px）`,
    solidColorLabel: '塗りつぶし色',
    formatLabel: '出力形式',
    undo: '戻す',
    redo: 'やり直し',
    clearMarks: 'マスク消去',
    holdOriginal: '長押しで元画像',
    download: '加工画像を保存',
    previewEyebrow: '編集キャンバス',
    previewTitle: '隠したい箇所をドラッグで指定',
    dragHint: '顔・電話番号・ナンバープレート・名前などをドラッグして保護します。',
    marksCount: (n) => `${n} 箇所`,
  },
}

function renderEffectLayer(
  baseImg: HTMLImageElement,
  w: number,
  h: number,
  effect: RedactEffect,
  intensity: number,
  color: string,
): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return c

  if (effect === 'solid') {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
    return c
  }

  if (effect === 'blur') {
    return renderBlurredCanvas(baseImg, w, h, Math.max(2, intensity))
  }

  // Pixelate mosaic
  const block = Math.max(4, Math.round(intensity))
  const sw = Math.max(1, Math.ceil(w / block))
  const sh = Math.max(1, Math.ceil(h / block))
  const small = document.createElement('canvas')
  small.width = sw
  small.height = sh
  const sCtx = small.getContext('2d')
  if (sCtx) {
    sCtx.drawImage(baseImg, 0, 0, sw, sh)
  }
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(small, 0, 0, sw, sh, 0, 0, w, h)
  return c
}

function drawRedactedCanvas(
  target: HTMLCanvasElement,
  img: LoadedImage,
  ops: RedactOp[],
  activeOp: RedactOp | null,
  showOriginal: boolean,
) {
  const w = img.width
  const h = img.height
  if (target.width !== w || target.height !== h) {
    target.width = w
    target.height = h
  }
  const ctx = target.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(img.element, 0, 0, w, h)
  if (showOriginal) return

  const allOps = activeOp ? [...ops, activeOp] : ops
  if (allOps.length === 0) return

  // Cache rendered effect canvases per unique effect+intensity+color
  const cache = new Map<string, HTMLCanvasElement>()

  for (const op of allOps) {
    const key = `${op.effect}:${op.intensity}:${op.color}`
    let layer = cache.get(key)
    if (!layer) {
      layer = renderEffectLayer(img.element, w, h, op.effect, op.intensity, op.color)
      cache.set(key, layer)
    }

    ctx.save()
    ctx.beginPath()
    if (op.shape === 'rect' && op.x !== undefined && op.y !== undefined && op.w !== undefined && op.h !== undefined) {
      const rx = op.w >= 0 ? op.x : op.x + op.w
      const ry = op.h >= 0 ? op.y : op.y + op.h
      const rw = Math.abs(op.w)
      const rh = Math.abs(op.h)
      if (rw > 1 && rh > 1) {
        ctx.rect(rx, ry, rw, rh)
        ctx.clip()
        ctx.clearRect(rx, ry, rw, rh)
        ctx.drawImage(layer, 0, 0)
      }
    } else if (op.shape === 'brush' && op.points && op.points.length > 0) {
      const r = (op.brushSize ?? 36) / 2
      // Build brush stroke mask on temp canvas for smooth strokes
      const maskC = document.createElement('canvas')
      maskC.width = w
      maskC.height = h
      const mCtx = maskC.getContext('2d')
      if (mCtx) {
        mCtx.lineCap = 'round'
        mCtx.lineJoin = 'round'
        mCtx.lineWidth = r * 2
        mCtx.strokeStyle = '#000'
        mCtx.fillStyle = '#000'
        if (op.points.length === 1) {
          mCtx.beginPath()
          mCtx.arc(op.points[0].x, op.points[0].y, r, 0, Math.PI * 2)
          mCtx.fill()
        } else {
          mCtx.beginPath()
          mCtx.moveTo(op.points[0].x, op.points[0].y)
          for (let i = 1; i < op.points.length; i++) {
            mCtx.lineTo(op.points[i].x, op.points[i].y)
          }
          mCtx.stroke()
        }
        // Erase original pixels under the stroke before compositing the redacted layer
        ctx.globalCompositeOperation = 'destination-out'
        ctx.drawImage(maskC, 0, 0)
        ctx.globalCompositeOperation = 'source-over'

        mCtx.globalCompositeOperation = 'source-in'
        mCtx.drawImage(layer, 0, 0)
        ctx.drawImage(maskC, 0, 0)
      }
    }
    ctx.restore()
  }

  // Draw dashed guide box while dragging rectangle
  if (activeOp && activeOp.shape === 'rect' && activeOp.x !== undefined && activeOp.y !== undefined && activeOp.w !== undefined && activeOp.h !== undefined) {
    ctx.save()
    ctx.strokeStyle = '#ef4444'
    ctx.lineWidth = Math.max(2, Math.round(Math.max(w, h) / 400))
    ctx.setLineDash([8, 6])
    ctx.strokeRect(activeOp.x, activeOp.y, activeOp.w, activeOp.h)
    ctx.restore()
  }
}

export function ImageRedactTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shape, setShape] = useState<RedactShape>('rect')
  const [effect, setEffect] = useState<RedactEffect>('mosaic')
  const [intensity, setIntensity] = useState(18)
  const [brushSize, setBrushSize] = useState(44)
  const [solidColor, setSolidColor] = useState('#111827')
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [history, setHistory] = useState<{ ops: RedactOp[]; redoStack: RedactOp[] }>({
    ops: [],
    redoStack: [],
  })
  const { ops, redoStack } = history
  const [activeOp, setActiveOp] = useState<RedactOp | null>(null)
  const [showOriginal, setShowOriginal] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const isDrawingRef = useRef(false)
  const activeOpRef = useRef<RedactOp | null>(null)

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        isDrawingRef.current = false
        activeOpRef.current = null
        setHistory({ ops: [], redoStack: [] })
        setActiveOp(null)
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  useEffect(() => {
    if (!image || !canvasRef.current) return
    drawRedactedCanvas(canvasRef.current, image, ops, activeOp, showOriginal)
  }, [image, ops, activeOp, showOriginal])

  const getImageCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !image) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const scaleX = image.width / Math.max(1, rect.width)
    const scaleY = image.height / Math.max(1, rect.height)
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!image) return
    e.currentTarget.setPointerCapture(e.pointerId)
    isDrawingRef.current = true
    const pt = getImageCoords(e)
    const nextOp: RedactOp =
      shape === 'rect'
        ? {
            shape: 'rect',
            effect,
            intensity,
            color: solidColor,
            x: pt.x,
            y: pt.y,
            w: 0,
            h: 0,
          }
        : {
            shape: 'brush',
            effect,
            intensity,
            color: solidColor,
            brushSize,
            points: [pt],
          }
    activeOpRef.current = nextOp
    setActiveOp(nextOp)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return
    const prev = activeOpRef.current
    if (!prev) return
    const pt = getImageCoords(e)
    const nextOp: RedactOp =
      prev.shape === 'rect'
        ? { ...prev, w: pt.x - (prev.x ?? 0), h: pt.y - (prev.y ?? 0) }
        : { ...prev, points: [...(prev.points ?? []), pt] }
    activeOpRef.current = nextOp
    setActiveOp(nextOp)
  }

  const onPointerUp = () => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false
    const finished = activeOpRef.current
    activeOpRef.current = null
    setActiveOp(null)
    if (finished) {
      const valid =
        finished.shape === 'brush'
          ? (finished.points?.length ?? 0) > 0
          : Math.abs(finished.w ?? 0) > 2 && Math.abs(finished.h ?? 0) > 2
      if (valid) {
        setHistory((prev) => ({
          ops: [...prev.ops, finished],
          redoStack: [],
        }))
      }
    }
  }

  const onPointerCancel = () => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false
    activeOpRef.current = null
    setActiveOp(null)
  }

  const handleUndo = () => {
    setHistory((prev) => {
      if (prev.ops.length === 0) return prev
      const last = prev.ops[prev.ops.length - 1]
      return {
        ops: prev.ops.slice(0, -1),
        redoStack: [...prev.redoStack, last],
      }
    })
  }

  const handleRedo = () => {
    setHistory((prev) => {
      if (prev.redoStack.length === 0) return prev
      const last = prev.redoStack[prev.redoStack.length - 1]
      return {
        ops: [...prev.ops, last],
        redoStack: prev.redoStack.slice(0, -1),
      }
    })
  }

  const handleDownload = async () => {
    if (!image) return
    try {
      setError(null)
      const out = document.createElement('canvas')
      drawRedactedCanvas(out, image, ops, null, false)
      const blob = await canvasToBlob(out, format, 0.92)
      const base = image.name.replace(/\.[^/.]+$/, '') || 'image'
      downloadBlob(blob, `${base}-redacted.${FORMAT_META[format].ext}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.loadError)
    }
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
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
            <EyeOff className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Privacy Redact Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Mask Effect Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <EyeOff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.controlsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {shape === 'rect' ? copy.shapeRect : copy.shapeBrush}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#151821] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Stylized sensitive card with live mask bar */}
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-sky-400/70 to-indigo-600/80">
                    {effect === 'mosaic' && (
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage:
                            'repeating-conic-gradient(rgba(255,255,255,0.28) 0% 25%, rgba(15,23,42,0.45) 0% 50%)',
                          backgroundSize: `${Math.max(6, Math.round(intensity / 2))}px ${Math.max(6, Math.round(intensity / 2))}px`,
                        }}
                      />
                    )}
                    {effect === 'blur' && (
                      <div className="absolute inset-0 bg-white/25 backdrop-blur-md" />
                    )}
                    {effect === 'solid' && (
                      <div className="absolute inset-0" style={{ backgroundColor: solidColor }} />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="relative h-4 w-3/4 overflow-hidden rounded bg-white/15 px-2 pt-mono text-[0.75rem] leading-4 text-white/75">
                      <span>+1 (415) 890-4421</span>
                      <div
                        className="absolute inset-0 transition-all"
                        style={
                          effect === 'solid'
                            ? { backgroundColor: solidColor }
                            : effect === 'blur'
                              ? {
                                  backdropFilter: `blur(${Math.max(3, Math.round(intensity / 3))}px)`,
                                  backgroundColor: 'rgba(255,255,255,0.18)',
                                }
                              : {
                                  backgroundImage:
                                    'repeating-conic-gradient(rgba(226,232,240,0.65) 0% 25%, rgba(30,41,59,0.78) 0% 50%)',
                                  backgroundSize: `${Math.max(6, Math.round(intensity / 2.2))}px ${Math.max(6, Math.round(intensity / 2.2))}px`,
                                }
                        }
                      />
                    </div>
                    <div className="h-2.5 w-1/2 rounded bg-white/15" />
                  </div>
                </div>

                {/* Live masked stripe */}
                <div className="relative flex h-9 items-center justify-center rounded border border-dashed border-[var(--pt-accent)]/70 bg-white/5 px-3">
                  <span className="pt-mono text-xs font-semibold text-white/85">
                    {stage.stageCopy.dropOrPasteHint}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/50">
                  <span>{copy.dragHint}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>PNG · JPEG · WEBP</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <EyeOff className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {effect} · {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Redaction Controls */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.shapeLabel}>
                <div className="grid grid-cols-2 gap-2">
                  <ToolButton
                    variant={shape === 'rect' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setShape('rect')}
                  >
                    {copy.shapeRect}
                  </ToolButton>
                  <ToolButton
                    variant={shape === 'brush' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setShape('brush')}
                  >
                    {copy.shapeBrush}
                  </ToolButton>
                </div>
              </ToolField>

              <ToolField label={copy.effectLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['mosaic', copy.effectMosaic],
                      ['blur', copy.effectBlur],
                      ['solid', copy.effectSolid],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setEffect(id)}
                      className={`cursor-pointer border px-2 py-2 text-center text-xs font-semibold transition-all ${
                        effect === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </ToolField>

              {effect !== 'solid' ? (
                <ToolField
                  label={
                    effect === 'mosaic'
                      ? copy.intensityMosaic(intensity)
                      : copy.intensityBlur(intensity)
                  }
                >
                  <input
                    type="range"
                    min={effect === 'mosaic' ? 6 : 4}
                    max={effect === 'mosaic' ? 64 : 40}
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              ) : (
                <ToolField label={copy.solidColorLabel}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={solidColor}
                      onChange={(e) => setSolidColor(e.target.value)}
                      className="h-8 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {solidColor}
                    </span>
                  </div>
                </ToolField>
              )}

              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  ariaLabel={copy.formatLabel}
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
              <EyeOff className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</p>
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['mosaic', copy.effectMosaic],
                  ['blur', copy.effectBlur],
                  ['solid', copy.effectSolid],
                ] as const
              ).map(([id, label]) => (
                <ToolButton
                  key={id}
                  size="sm"
                  variant={effect === id ? 'primary' : 'secondary'}
                  onClick={() => setEffect(id)}
                >
                  {label}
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

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Image Redaction Studio */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            currentImage={image}
            onClear={() => {
              revokeLoadedImage(image)
              setImage(null)
              isDrawingRef.current = false
              activeOpRef.current = null
              setActiveOp(null)
              setHistory({ ops: [], redoStack: [] })
            }}
          />

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-4">
                  <ToolField label={copy.shapeLabel}>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ToolButton
                        variant={shape === 'rect' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setShape('rect')}
                      >
                        {copy.shapeRect}
                      </ToolButton>
                      <ToolButton
                        variant={shape === 'brush' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setShape('brush')}
                      >
                        {copy.shapeBrush}
                      </ToolButton>
                    </div>
                  </ToolField>

                  <ToolField label={copy.effectLabel}>
                    <ToolSelect
                      size="sm"
                      value={effect}
                      onChange={(e) => setEffect(e.target.value as RedactEffect)}
                    >
                      <option value="mosaic">{copy.effectMosaic}</option>
                      <option value="blur">{copy.effectBlur}</option>
                      <option value="solid">{copy.effectSolid}</option>
                    </ToolSelect>
                  </ToolField>

                  {effect !== 'solid' ? (
                    <ToolField
                      label={
                        effect === 'mosaic'
                          ? copy.intensityMosaic(intensity)
                          : copy.intensityBlur(intensity)
                      }
                    >
                      <input
                        type="range"
                        min={effect === 'mosaic' ? 6 : 4}
                        max={effect === 'mosaic' ? 64 : 40}
                        value={intensity}
                        onChange={(e) => setIntensity(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  ) : (
                    <ToolField label={copy.solidColorLabel}>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={solidColor}
                          onChange={(e) => setSolidColor(e.target.value)}
                          className="h-9 w-12 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                        />
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {solidColor}
                        </span>
                      </div>
                    </ToolField>
                  )}

                  {shape === 'brush' && (
                    <ToolField label={copy.brushSizeLabel(brushSize)}>
                      <input
                        type="range"
                        min={12}
                        max={140}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  <ToolField label={copy.formatLabel}>
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.formatLabel}
                    />
                  </ToolField>

                  <div className="grid grid-cols-2 gap-2">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleUndo}
                      disabled={ops.length === 0}
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>{copy.undo}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleRedo}
                      disabled={redoStack.length === 0}
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                      <span>{copy.redo}</span>
                    </ToolButton>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onPointerDown={() => setShowOriginal(true)}
                      onPointerUp={() => setShowOriginal(false)}
                      onPointerLeave={() => setShowOriginal(false)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{copy.holdOriginal}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setHistory({ ops: [], redoStack: [] })
                      }}
                      disabled={ops.length === 0}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{copy.clearMarks}</span>
                    </ToolButton>
                  </div>

                  <ToolButton
                    variant="primary"
                    className="w-full"
                    onClick={handleDownload}
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {copy.download} {getImageFormatLabel(format)}
                    </span>
                  </ToolButton>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                eyebrow={copy.previewEyebrow}
                title={copy.previewTitle}
                actions={
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {copy.marksCount(ops.length)}
                  </span>
                }
              >
                <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</p>
                <CheckerboardStage className="min-h-[320px]">
                  <canvas
                    ref={canvasRef}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerCancel}
                    className="max-h-[62svh] max-w-full cursor-crosshair touch-none shadow-sm"
                  />
                </CheckerboardStage>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
