import { Check, Eraser, Grid3X3, RotateCcw, Square, Trash2, X } from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import type { DropCopySchema } from '#/components/drop/dropCopy'
import { ToolButton } from '#/components/ui/Primitives'
import {
  type RedactionMode,
  type RedactionStroke,
  applyRedactionStrokes,
  loadBitmapOrImage,
} from '#/tools/drop/dropImagePrep'

const PREVIEW_MAX_DIM = 1080
const BRUSH_SIZES = [
  { key: 'small' as const, value: 0.038 },
  { key: 'medium' as const, value: 0.068 },
  { key: 'large' as const, value: 0.11 },
]

function makeStrokeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function DropImageRedactorModal({
  file,
  fileName,
  initialStrokes,
  copy,
  onCancel,
  onApply,
}: {
  file: File
  fileName: string
  initialStrokes: ReadonlyArray<RedactionStroke>
  copy: DropCopySchema
  onCancel: () => void
  onApply: (strokes: RedactionStroke[]) => void
}) {
  const [strokes, setStrokes] = useState<RedactionStroke[]>(() =>
    initialStrokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) })),
  )
  const [mode, setMode] = useState<RedactionMode>('mosaic')
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].value)
  const [ready, setReady] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const activeStrokeRef = useRef<RedactionStroke | null>(null)
  const activePointerIdRef = useRef<number | null>(null)
  const strokesRef = useRef<RedactionStroke[]>(strokes)
  strokesRef.current = strokes

  const redrawCanvas = useCallback((allStrokes: ReadonlyArray<RedactionStroke>) => {
    const canvas = canvasRef.current
    const baseCanvas = baseCanvasRef.current
    if (!canvas || !baseCanvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(baseCanvas, 0, 0)
    if (allStrokes.length > 0) {
      applyRedactionStrokes(ctx, canvas.width, canvas.height, allStrokes)
    }
  }, [])

  // Decode original image once into a clean offscreen base canvas
  useEffect(() => {
    let cancelled = false
    let cleanupImage: (() => void) | null = null

    void loadBitmapOrImage(file)
      .then((loaded) => {
        cleanupImage = loaded.cleanup
        if (cancelled) {
          loaded.cleanup()
          return
        }
        const scale = Math.min(1, PREVIEW_MAX_DIM / Math.max(loaded.width, loaded.height))
        const w = Math.max(1, Math.round(loaded.width * scale))
        const h = Math.max(1, Math.round(loaded.height * scale))

        const base = document.createElement('canvas')
        base.width = w
        base.height = h
        const baseCtx = base.getContext('2d')
        if (baseCtx) {
          baseCtx.fillStyle = '#ffffff'
          baseCtx.fillRect(0, 0, w, h)
          baseCtx.drawImage(loaded.source, 0, 0, w, h)
        }
        baseCanvasRef.current = base

        const display = canvasRef.current
        if (display) {
          display.width = w
          display.height = h
        }
        setReady(true)
        redrawCanvas(strokesRef.current)
      })
      .catch(() => {
        if (!cancelled) onCancel()
      })

    return () => {
      cancelled = true
      if (cleanupImage) cleanupImage()
    }
  }, [file, onCancel, redrawCanvas])

  // Redraw when committed strokes change (undo / clear / initial load)
  useEffect(() => {
    if (!ready) return
    redrawCanvas(strokes)
  }, [ready, strokes, redrawCanvas])

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onCancel])

  const getNormalizedPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 }
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    return { x, y }
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!ready) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    activePointerIdRef.current = e.pointerId
    const pt = getNormalizedPoint(e)
    const nextStroke: RedactionStroke = {
      id: makeStrokeId(),
      mode,
      size: brushSize,
      points: [pt],
    }
    activeStrokeRef.current = nextStroke
    redrawCanvas([...strokesRef.current, nextStroke])
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return
    e.preventDefault()
    const pt = getNormalizedPoint(e)
    const pts = activeStrokeRef.current.points
    const last = pts[pts.length - 1]
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.004) return
    pts.push(pt)
    redrawCanvas([...strokesRef.current, activeStrokeRef.current])
  }

  const commitActiveStroke = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    activePointerIdRef.current = null
    const finished = activeStrokeRef.current
    activeStrokeRef.current = null
    if (finished && finished.points.length > 0) {
      setStrokes((prev) => [...prev, finished])
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      onClick={onCancel}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] shadow-xl"
        style={{ borderRadius: 'var(--pt-radius-card)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--pt-ink)]">
              {copy.redactModalTitle}
            </h2>
            <p className="truncate text-xs text-[var(--pt-ink-muted)]">{fileName}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            aria-label={copy.redactCancelBtn}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Hint + Controls */}
        <div className="space-y-2.5 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-2.5">
          <p className="text-xs text-[var(--pt-ink-soft)]">{copy.redactModalHint}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* Mosaic vs Solid Black */}
              <div
                className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <button
                  type="button"
                  onClick={() => setMode('mosaic')}
                  className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors ${
                    mode === 'mosaic'
                      ? 'bg-[var(--pt-accent)] text-white'
                      : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
                  }`}
                  style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>{copy.redactModeMosaic}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('solid')}
                  className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors ${
                    mode === 'solid'
                      ? 'bg-[var(--pt-accent)] text-white'
                      : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
                  }`}
                  style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{copy.redactModeSolid}</span>
                </button>
              </div>

              {/* Brush size */}
              <div
                className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {BRUSH_SIZES.map((b) => {
                  const active = brushSize === b.value
                  const label =
                    b.key === 'small'
                      ? copy.redactBrushSmall
                      : b.key === 'medium'
                        ? copy.redactBrushMedium
                        : copy.redactBrushLarge
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setBrushSize(b.value)}
                      className={`min-w-[30px] cursor-pointer px-2 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--pt-accent)] text-white'
                          : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
                      }`}
                      style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={strokes.length === 0}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.redactUndoBtn}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={strokes.length === 0}
                onClick={() => setStrokes([])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.redactClearBtn}</span>
              </ToolButton>
            </div>
          </div>
        </div>

        {/* Canvas Workspace */}
        <div className="flex min-h-[220px] flex-1 items-center justify-center overflow-auto bg-black/15 p-3">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={commitActiveStroke}
            onPointerCancel={commitActiveStroke}
            className="max-h-[56vh] max-w-full cursor-crosshair select-none border border-[var(--pt-border)] bg-white shadow-sm"
            style={{ touchAction: 'none' }}
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
            <Eraser className="h-3.5 w-3.5" />
            <span>{strokes.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <ToolButton variant="ghost" size="sm" onClick={onCancel}>
              <span>{copy.redactCancelBtn}</span>
            </ToolButton>
            <ToolButton variant="primary" size="sm" onClick={() => onApply(strokes)}>
              <Check className="h-3.5 w-3.5" />
              <span>{copy.redactApplyBtn}</span>
            </ToolButton>
          </div>
        </div>
      </div>
    </div>
  )
}
