import { Crop, Download, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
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

export function ImageCropperTool() {
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 300, h: 300 })
  const [aspect, setAspect] = useState<AspectPreset>('free')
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

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
    const insetX = Math.round(loaded.width * 0.1)
    const insetY = Math.round(loaded.height * 0.1)
    setCrop({
      x: insetX,
      y: insetY,
      w: Math.max(16, loaded.width - insetX * 2),
      h: Math.max(16, loaded.height - insetY * 2),
    })
    setAspect('free')
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  const applyAspectPreset = (next: AspectPreset) => {
    setAspect(next)
    if (!source) return
    const ratio = ASPECT_MAP[next]
    if (!ratio) return
    const maxW = source.width
    const maxH = source.height
    let w = Math.round(maxW * 0.8)
    let h = Math.round(w / ratio)
    if (h > maxH * 0.85) {
      h = Math.round(maxH * 0.85)
      w = Math.round(h * ratio)
    }
    w = Math.max(16, Math.min(maxW, w))
    h = Math.max(16, Math.min(maxH, h))
    setCrop({
      x: Math.round((maxW - w) / 2),
      y: Math.round((maxH - h) / 2),
      w,
      h,
    })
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
      const minSize = 20
      let { x, y, w, h } = drag.init

      if (drag.kind === 'move') {
        x = Math.max(0, Math.min(source.width - w, Math.round(x + dx)))
        y = Math.max(0, Math.min(source.height - h, Math.round(y + dy)))
      } else {
        if (drag.kind.includes('e')) {
          w = Math.max(minSize, Math.min(source.width - x, Math.round(drag.init.w + dx)))
        }
        if (drag.kind.includes('s')) {
          h = Math.max(minSize, Math.min(source.height - y, Math.round(drag.init.h + dy)))
        }
        if (drag.kind.includes('w')) {
          const nextX = Math.max(0, Math.min(drag.init.x + drag.init.w - minSize, Math.round(drag.init.x + dx)))
          w = drag.init.x + drag.init.w - nextX
          x = nextX
        }
        if (drag.kind.includes('n')) {
          const nextY = Math.max(0, Math.min(drag.init.y + drag.init.h - minSize, Math.round(drag.init.y + dy)))
          h = drag.init.y + drag.init.h - nextY
          y = nextY
        }

        if (ratio) {
          h = Math.max(minSize, Math.round(w / ratio))
          if (y + h > source.height) {
            h = source.height - y
            w = Math.max(minSize, Math.round(h * ratio))
          }
        }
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

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        onClear={() => {
          setSource((prev) => {
            revokeLoadedImage(prev)
            return null
          })
        }}
      />

      {source && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
          <ToolPanel
            eyebrow="Interactive Frame"
            title="Drag Frame or Corner Handles"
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
                <span>Full Image</span>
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
                    className="pt-tab cursor-pointer px-2.5 py-1 text-[11px] uppercase"
                  >
                    {p}
                  </button>
                ),
              )}
            </div>

            <CheckerboardStage className="min-h-[340px]">
              <div
                ref={stageRef}
                className="relative inline-block max-h-[460px] max-w-full select-none touch-none"
              >
                <img
                  src={source.url}
                  alt="Crop source"
                  draggable={false}
                  className="block max-h-[460px] max-w-full object-contain opacity-45"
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
            eyebrow="Selection"
            title="Crop Coordinates & Export"
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownload}
                disabled={!outBlob}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <ToolField label="X (px)">
                  <ToolInput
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
                <ToolField label="Y (px)">
                  <ToolInput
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
                <ToolField label="Width (px)">
                  <ToolInput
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
                <ToolField label="Height (px)">
                  <ToolInput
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
                  if (v) applyAspectPreset('1:1')
                }}
                label="Circular avatar mask (PNG/WebP)"
              />

              <ToolField label="Output Format">
                <ToolSelect
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')
                  }
                >
                  <option value="image/png">PNG (Lossless + Alpha)</option>
                  <option value="image/webp">WebP (Compact + Alpha)</option>
                  <option value="image/jpeg" disabled={circleMask}>
                    JPEG{circleMask ? ' (disabled for circle mask)' : ''}
                  </option>
                </ToolSelect>
              </ToolField>

              <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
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
                      alt="Cropped result"
                      className="max-h-36 max-w-full object-contain"
                    />
                  )}
                </CheckerboardStage>
              </div>
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
