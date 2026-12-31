import { Download, PenTool, Redo2, RotateCcw, Sparkles, Undo2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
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
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

type AnnotateTool = 'arrow' | 'rect' | 'ellipse' | 'step' | 'pen' | 'highlight' | 'text'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'

interface AnnotationItem {
  tool: AnnotateTool
  color: string
  strokeWidth: number
  x1: number
  y1: number
  x2: number
  y2: number
  points?: Array<{ x: number; y: number }>
  stepNum?: number
  text?: string
  fontSize?: number
}

interface HistoryState {
  items: AnnotationItem[]
  redoStack: AnnotationItem[]
}

function isCommittableAnnotation(item: AnnotationItem): boolean {
  if (item.tool === 'pen' || item.tool === 'highlight') {
    return Boolean(item.points && item.points.length > 0)
  }
  const dx = item.x2 - item.x1
  const dy = item.y2 - item.y1
  const dist = Math.hypot(dx, dy)
  if (item.tool === 'ellipse') {
    return Math.abs(dx) > 2 && Math.abs(dy) > 2 && dist > 4
  }
  if (item.tool === 'arrow' || item.tool === 'rect') {
    return dist > 4
  }
  return true
}

interface AnnotatorCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  toolLabel: string
  toolArrow: string
  toolRect: string
  toolEllipse: string
  toolStep: string
  toolPen: string
  toolHighlight: string
  toolText: string
  textInputLabel: string
  textPlaceholder: string
  colorLabel: string
  strokeLabel: (v: number) => string
  fontSizeLabel: (v: number) => string
  formatLabel: string
  undo: string
  redo: string
  clearAll: string
  download: string
  stageEyebrow: string
  stageTitle: string
  stageHint: string
  countLabel: (n: number) => string
}

const COPY: Record<LocaleId, AnnotatorCopy> = {
  en: {
    loadError: 'Unable to decode image',
    controlsEyebrow: 'Markup Tools',
    controlsTitle: 'Annotate & Callouts',
    toolLabel: 'Annotation Tool',
    toolArrow: 'Arrow',
    toolRect: 'Rectangle',
    toolEllipse: 'Circle / Oval',
    toolStep: 'Step Badge ①②③',
    toolPen: 'Freehand Pen',
    toolHighlight: 'Highlighter',
    toolText: 'Text Label',
    textInputLabel: 'Label Text',
    textPlaceholder: 'Click image to place text…',
    colorLabel: 'Ink Color',
    strokeLabel: (v) => `Stroke Width (${v} px)`,
    fontSizeLabel: (v) => `Text / Badge Size (${v} px)`,
    formatLabel: 'Export Format',
    undo: 'Undo',
    redo: 'Redo',
    clearAll: 'Clear All',
    download: 'Export Annotated',
    stageEyebrow: 'Markup Canvas',
    stageTitle: 'Draw Callouts, Steps & Notes',
    stageHint: 'Drag to draw arrows/shapes/strokes, or click to place step badges and text labels.',
    countLabel: (n) => `${n} item(s)`,
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '标注工具',
    controlsTitle: '截图批注与画板',
    toolLabel: '选择工具',
    toolArrow: '箭头',
    toolRect: '矩形框',
    toolEllipse: '圆/椭圆',
    toolStep: '步骤序号 ①②③',
    toolPen: '画笔',
    toolHighlight: '荧光高亮笔',
    toolText: '文字标注',
    textInputLabel: '标注文字内容',
    textPlaceholder: '输入文字后点击画布放置…',
    colorLabel: '颜色',
    strokeLabel: (v) => `线条粗细（${v} px）`,
    fontSizeLabel: (v) => `字号 / 序号大小（${v} px）`,
    formatLabel: '导出格式',
    undo: '撤销',
    redo: '重做',
    clearAll: '清空标注',
    download: '导出标注图片',
    stageEyebrow: '交互画板',
    stageTitle: '拖拽绘制标注或点击添加序号与文字',
    stageHint: '拖拽绘制箭头、矩形、画笔，或点击画布放置步骤序号与文字标注。',
    countLabel: (n) => `${n} 项标注`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: '注釈ツール',
    controlsTitle: 'マークアップ＆描画',
    toolLabel: 'ツール選択',
    toolArrow: '矢印',
    toolRect: '四角枠',
    toolEllipse: '楕円・丸枠',
    toolStep: '連番バッジ ①②③',
    toolPen: 'フリーハンドペン',
    toolHighlight: 'マーカー',
    toolText: 'テキスト注釈',
    textInputLabel: 'テキスト内容',
    textPlaceholder: '入力して画像をクリック…',
    colorLabel: 'カラー',
    strokeLabel: (v) => `線の太さ（${v} px）`,
    fontSizeLabel: (v) => `文字・バッジサイズ（${v} px）`,
    formatLabel: '出力形式',
    undo: '戻す',
    redo: 'やり直し',
    clearAll: '全消去',
    download: '注釈画像を保存',
    stageEyebrow: 'キャンバス',
    stageTitle: '矢印・枠・連番・テキストを追加',
    stageHint: 'ドラッグで矢印や枠を描画、クリックで連番バッジや文字を配置します。',
    countLabel: (n) => `${n} 件`,
  },
}

const SWATCHES = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#2563eb', '#a855f7', '#111827', '#ffffff']

function drawAnnotation(ctx: CanvasRenderingContext2D, item: AnnotationItem) {
  ctx.save()
  ctx.strokeStyle = item.color
  ctx.fillStyle = item.color
  ctx.lineWidth = item.strokeWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (item.tool === 'rect') {
    ctx.strokeRect(item.x1, item.y1, item.x2 - item.x1, item.y2 - item.y1)
  } else if (item.tool === 'ellipse') {
    const cx = (item.x1 + item.x2) / 2
    const cy = (item.y1 + item.y2) / 2
    const rx = Math.abs(item.x2 - item.x1) / 2
    const ry = Math.abs(item.y2 - item.y1) / 2
    if (rx > 1 && ry > 1) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  } else if (item.tool === 'arrow') {
    const dx = item.x2 - item.x1
    const dy = item.y2 - item.y1
    const len = Math.hypot(dx, dy)
    if (len > 4) {
      const headLen = Math.min(len * 0.85, Math.max(14, item.strokeWidth * 3.8))
      const angle = Math.atan2(dy, dx)
      if (len > headLen * 0.65) {
        ctx.beginPath()
        ctx.moveTo(item.x1, item.y1)
        ctx.lineTo(item.x2 - Math.cos(angle) * headLen * 0.65, item.y2 - Math.sin(angle) * headLen * 0.65)
        ctx.stroke()
      }

      ctx.beginPath()
      ctx.moveTo(item.x2, item.y2)
      ctx.lineTo(
        item.x2 - headLen * Math.cos(angle - Math.PI / 6),
        item.y2 - headLen * Math.sin(angle - Math.PI / 6),
      )
      ctx.lineTo(
        item.x2 - headLen * Math.cos(angle + Math.PI / 6),
        item.y2 - headLen * Math.sin(angle + Math.PI / 6),
      )
      ctx.closePath()
      ctx.fill()
    }
  } else if ((item.tool === 'pen' || item.tool === 'highlight') && item.points && item.points.length > 0) {
    const strokeW = item.tool === 'highlight' ? item.strokeWidth * 3.5 : item.strokeWidth
    if (item.tool === 'highlight') {
      ctx.globalAlpha = 0.35
      ctx.lineWidth = strokeW
    }
    const first = item.points[0]
    const hasMovement = item.points.some((p) => p.x !== first.x || p.y !== first.y)
    if (!hasMovement) {
      ctx.beginPath()
      ctx.arc(first.x, first.y, strokeW / 2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.moveTo(first.x, first.y)
      for (let i = 1; i < item.points.length; i++) {
        ctx.lineTo(item.points[i].x, item.points[i].y)
      }
      ctx.stroke()
    }
  } else if (item.tool === 'step') {
    const r = (item.fontSize ?? 32) * 0.65
    ctx.beginPath()
    ctx.arc(item.x1, item.y1, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = Math.max(2, r * 0.14)
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
    ctx.fillStyle = item.color === '#ffffff' ? '#111827' : '#ffffff'
    ctx.font = `700 ${Math.round(r * 1.15)}px ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(item.stepNum ?? 1), item.x1, item.y1 + 1)
  } else if (item.tool === 'text' && item.text) {
    const size = item.fontSize ?? 28
    ctx.font = `700 ${size}px ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.lineWidth = Math.max(3, size * 0.14)
    ctx.strokeStyle = item.color === '#ffffff' ? '#111827' : '#ffffff'
    ctx.strokeText(item.text, item.x1, item.y1)
    ctx.fillStyle = item.color
    ctx.fillText(item.text, item.x1, item.y1)
  }
  ctx.restore()
}

export function ImageAnnotatorTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tool, setTool] = useState<AnnotateTool>('arrow')
  const [color, setColor] = useState('#ef4444')
  const [strokeWidth, setStrokeWidth] = useState(5)
  const [fontSize, setFontSize] = useState(30)
  const [labelText, setLabelText] = useState('')
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [history, setHistory] = useState<HistoryState>({ items: [], redoStack: [] })
  const { items, redoStack } = history
  const [draft, setDraft] = useState<AnnotationItem | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const draftRef = useRef<AnnotationItem | null>(null)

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
        drawingRef.current = false
        draftRef.current = null
        setHistory({ items: [], redoStack: [] })
        setDraft(null)
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, image.width, image.height)
    ctx.drawImage(image.element, 0, 0, image.width, image.height)
    for (const it of items) drawAnnotation(ctx, it)
    if (draft) drawAnnotation(ctx, draft)
  }, [image, items, draft])

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !image) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * image.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * image.height) / Math.max(1, rect.height),
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!image) return
    const pt = getCoords(e)

    if (tool === 'step') {
      setHistory((prev) => ({
        items: [
          ...prev.items,
          {
            tool: 'step',
            color,
            strokeWidth,
            fontSize,
            x1: pt.x,
            y1: pt.y,
            x2: pt.x,
            y2: pt.y,
            stepNum: prev.items.filter((i) => i.tool === 'step').length + 1,
          },
        ],
        redoStack: [],
      }))
      return
    }

    if (tool === 'text') {
      const trimmed = labelText.trim()
      if (!trimmed) return
      const next: AnnotationItem = {
        tool: 'text',
        color,
        strokeWidth,
        fontSize,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        text: trimmed,
      }
      setHistory((prev) => ({
        items: [...prev.items, next],
        redoStack: [],
      }))
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = true
    const initialDraft: AnnotationItem = {
      tool,
      color,
      strokeWidth,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      points: tool === 'pen' || tool === 'highlight' ? [pt] : undefined,
    }
    draftRef.current = initialDraft
    setDraft(initialDraft)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !draftRef.current) return
    const pt = getCoords(e)
    const prev = draftRef.current
    const updated: AnnotationItem =
      prev.tool === 'pen' || prev.tool === 'highlight'
        ? { ...prev, points: [...(prev.points ?? []), pt] }
        : { ...prev, x2: pt.x, y2: pt.y }
    draftRef.current = updated
    setDraft(updated)
  }

  const onPointerUp = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const finished = draftRef.current
    draftRef.current = null
    setDraft(null)
    if (finished && isCommittableAnnotation(finished)) {
      setHistory((prev) => ({
        items: [...prev.items, finished],
        redoStack: [],
      }))
    }
  }

  const onPointerCancel = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    draftRef.current = null
    setDraft(null)
  }

  const handleDownload = async () => {
    if (!canvasRef.current || !image) return
    const blob = await canvasToBlob(canvasRef.current, format, 0.92)
    const base = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${base}-annotated.${FORMAT_META[format].ext}`)
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
  })

  const toolItems: ReadonlyArray<readonly [AnnotateTool, string]> = [
    ['arrow', copy.toolArrow],
    ['rect', copy.toolRect],
    ['ellipse', copy.toolEllipse],
    ['step', copy.toolStep],
    ['pen', copy.toolPen],
    ['highlight', copy.toolHighlight],
    ['text', copy.toolText],
  ]

  const activeToolLabel = toolItems.find(([id]) => id === tool)?.[1] ?? copy.toolArrow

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
            <PenTool className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Centered Markup Landing Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Markup Preview & Drop Target */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <PenTool className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.controlsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {activeToolLabel}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#151821] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Stylized UI card with live colored callout box + step badge */}
                <div className="relative flex items-center justify-between gap-3">
                  <div className="space-y-2">
                    <div className="h-3 w-28 rounded bg-white/20" />
                    <div className="h-2.5 w-40 rounded bg-white/12" />
                  </div>
                  <div
                    className="relative rounded px-3 py-1.5 pt-mono text-xs font-bold text-white/90"
                    style={{
                      border: `2px solid ${color}`,
                      backgroundColor: 'rgba(255,255,255,0.06)',
                    }}
                  >
                    ACTION
                    <span
                      className="absolute -top-2.5 -right-2.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white text-[0.75rem] font-extrabold"
                      style={{
                        backgroundColor: color,
                        color: color === '#ffffff' ? '#111827' : '#ffffff',
                      }}
                    >
                      1
                    </span>
                  </div>
                </div>

                <div className="relative flex h-9 items-center justify-center rounded border border-dashed border-[var(--pt-accent)]/70 bg-white/5 px-3">
                  <span className="pt-mono text-xs font-semibold text-white/85">
                    {stage.stageCopy.dropOrPasteHint}
                  </span>
                </div>

                <div className="truncate pt-mono text-[0.75rem] text-white/55">
                  {copy.stageHint}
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
                <PenTool className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {tool} · {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Markup Controls */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.toolLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  {toolItems.map(([id, label]) => (
                    <ToolButton
                      key={id}
                      variant={tool === id ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setTool(id)}
                    >
                      {label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.colorLabel}>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SWATCHES.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => setColor(sw)}
                      className={`h-6 w-6 cursor-pointer border ${color === sw ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : 'border-[var(--pt-border)]'}`}
                      style={{ backgroundColor: sw, borderRadius: 'var(--pt-radius-input)' }}
                      aria-label={sw}
                    />
                  ))}
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer border border-[var(--pt-border)] bg-transparent"
                  />
                </div>
              </ToolField>

              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  ariaLabel={copy.formatLabel}
                />
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Drop Deck */}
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
              <PenTool className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.stageHint}</p>
            </button>
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton variant="primary" size="md" onClick={stage.openFilePicker}>
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="md"
              onClick={() => void stage.loadSample()}
              disabled={stage.loadingSample}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample ? stage.stageCopy.generating : stage.stageCopy.loadSample}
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

      {/* STATE 2: ACTIVE — Full Markup Canvas & Inspector */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            currentImage={image}
            onClear={() => {
              revokeLoadedImage(image)
              setImage(null)
              drawingRef.current = false
              draftRef.current = null
              setDraft(null)
              setHistory({ items: [], redoStack: [] })
            }}
          />

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
            <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.toolLabel}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {toolItems.map(([id, label]) => (
                      <ToolButton
                        key={id}
                        variant={tool === id ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setTool(id)}
                      >
                        {label}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                {tool === 'text' && (
                  <ToolField label={copy.textInputLabel}>
                    <ToolInput
                      size="sm"
                      value={labelText}
                      onChange={(e) => setLabelText(e.target.value)}
                      placeholder={copy.textPlaceholder}
                    />
                  </ToolField>
                )}

                <ToolField label={copy.colorLabel}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SWATCHES.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => setColor(sw)}
                        className={`h-6 w-6 cursor-pointer border ${color === sw ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : 'border-[var(--pt-border)]'}`}
                        style={{ backgroundColor: sw, borderRadius: 'var(--pt-radius-input)' }}
                        aria-label={sw}
                      />
                    ))}
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border border-[var(--pt-border)] bg-transparent"
                    />
                  </div>
                </ToolField>

                {tool !== 'step' && tool !== 'text' ? (
                  <ToolField label={copy.strokeLabel(strokeWidth)}>
                    <input
                      type="range"
                      min={2}
                      max={24}
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                ) : (
                  <ToolField label={copy.fontSizeLabel(fontSize)}>
                    <input
                      type="range"
                      min={16}
                      max={96}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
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

                <div className="grid grid-cols-3 gap-1.5">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={items.length === 0}
                    onClick={() => {
                      setHistory((prev) => {
                        if (prev.items.length === 0) return prev
                        const last = prev.items[prev.items.length - 1]
                        return {
                          items: prev.items.slice(0, -1),
                          redoStack: [...prev.redoStack, last],
                        }
                      })
                    }}
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>{copy.undo}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={redoStack.length === 0}
                    onClick={() => {
                      setHistory((prev) => {
                        if (prev.redoStack.length === 0) return prev
                        const restored = prev.redoStack[prev.redoStack.length - 1]
                        return {
                          items: [...prev.items, restored],
                          redoStack: prev.redoStack.slice(0, -1),
                        }
                      })
                    }}
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    <span>{copy.redo}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={items.length === 0}
                    title={copy.clearAll}
                    onClick={() => {
                      setHistory({ items: [], redoStack: [] })
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </ToolButton>
                </div>

                <ToolButton variant="primary" className="w-full" onClick={handleDownload}>
                  <Download className="h-4 w-4" />
                  <span>
                    {copy.download} {getImageFormatLabel(format)}
                  </span>
                </ToolButton>
              </div>
            </ToolPanel>

            <ToolPanel
              eyebrow={copy.stageEyebrow}
              title={copy.stageTitle}
              actions={
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {copy.countLabel(items.length)}
                </span>
              }
            >
              <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.stageHint}</p>
              <CheckerboardStage className="min-h-[340px]">
                <canvas
                  ref={canvasRef}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                  className="max-h-[clamp(300px,calc(100svh-18rem),660px)] max-w-full cursor-crosshair touch-none shadow-sm"
                />
              </CheckerboardStage>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
