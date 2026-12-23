import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type LayoutMode = 'vertical' | 'horizontal' | 'grid'
type GridFit = 'cover' | 'contain'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'

interface CollageItem {
  id: string
  image: LoadedImage
}

interface CollageCopy {
  dropTitle: string
  dropSub: string
  settingsEyebrow: string
  settingsTitle: string
  layoutLabel: string
  layoutVertical: string
  layoutHorizontal: string
  layoutGrid: string
  columnsLabel: string
  cellAspectLabel: string
  fitLabel: string
  fitCover: string
  fitContain: string
  gapLabel: (v: number) => string
  paddingLabel: (v: number) => string
  radiusLabel: (v: number) => string
  bgLabel: string
  transparentBg: string
  formatLabel: string
  exportBtn: string
  clearAll: string
  queueEyebrow: string
  queueTitle: (n: number) => string
  previewEyebrow: string
  previewTitle: (w: number, h: number) => string
}

const COPY: Record<LocaleId, CollageCopy> = {
  en: {
    dropTitle: 'Drop multiple images to stitch into a long image or grid collage',
    dropSub: 'Drag & drop 2+ images, reorder freely, and export locally at full quality',
    settingsEyebrow: 'Layout & Style',
    settingsTitle: 'Stitch & Collage Options',
    layoutLabel: 'Layout Mode',
    layoutVertical: 'Vertical Long Stitch',
    layoutHorizontal: 'Horizontal Strip Stitch',
    layoutGrid: 'Grid Collage (2×2 / 3×3)',
    columnsLabel: 'Grid Columns',
    cellAspectLabel: 'Grid Cell Ratio',
    fitLabel: 'Cell Fit Mode',
    fitCover: 'Cover (Fill & Crop)',
    fitContain: 'Contain (Letterbox)',
    gapLabel: (v) => `Gap Spacing (${v} px)`,
    paddingLabel: (v) => `Outer Padding (${v} px)`,
    radiusLabel: (v) => `Corner Radius (${v} px)`,
    bgLabel: 'Canvas Background',
    transparentBg: 'Transparent (PNG/WebP)',
    formatLabel: 'Output Format',
    exportBtn: 'Download Collage',
    clearAll: 'Clear All',
    queueEyebrow: 'Image Order',
    queueTitle: (n) => `${n} Image(s) Loaded`,
    previewEyebrow: 'Live Result',
    previewTitle: (w, h) => `Output Preview (${w} × ${h} px)`,
  },
  'zh-CN': {
    dropTitle: '拖入多张图片，快速拼接长图或制作网格拼图',
    dropSub: '支持多图自由排序、纵向/横向无缝长图、九宫格拼图与圆角间距自定义',
    settingsEyebrow: '排版与样式',
    settingsTitle: '拼接与拼图设置',
    layoutLabel: '拼接模式',
    layoutVertical: '纵向长图拼接',
    layoutHorizontal: '横向长图拼接',
    layoutGrid: '网格拼图（2×2 / 3×3）',
    columnsLabel: '网格列数',
    cellAspectLabel: '单元格比例',
    fitLabel: '图片适配方式',
    fitCover: '裁切填满（Cover）',
    fitContain: '完整保留（Contain）',
    gapLabel: (v) => `图片间距（${v} px）`,
    paddingLabel: (v) => `外边距留白（${v} px）`,
    radiusLabel: (v) => `图片圆角（${v} px）`,
    bgLabel: '背景底色',
    transparentBg: '透明背景（PNG/WebP）',
    formatLabel: '导出格式',
    exportBtn: '导出拼接成品',
    clearAll: '清空全部',
    queueEyebrow: '图片顺序',
    queueTitle: (n) => `已加载 ${n} 张图片`,
    previewEyebrow: '实时预览',
    previewTitle: (w, h) => `合成画布（${w} × ${h} px）`,
  },
  ja: {
    dropTitle: '複数画像をドロップして縦長連結・グリッドコラージュを作成',
    dropSub: '順番入れ替え・余白・角丸・背景色を自由に調整してローカル出力',
    settingsEyebrow: 'レイアウト設定',
    settingsTitle: '連結・コラージュ設定',
    layoutLabel: '配置モード',
    layoutVertical: '縦方向に連結',
    layoutHorizontal: '横方向に連結',
    layoutGrid: 'グリッドコラージュ',
    columnsLabel: '列数',
    cellAspectLabel: 'セル比率',
    fitLabel: 'フィット方式',
    fitCover: '全面表示（トリミング）',
    fitContain: '全体収容（余白あり）',
    gapLabel: (v) => `画像間隔（${v} px）`,
    paddingLabel: (v) => `外側余白（${v} px）`,
    radiusLabel: (v) => `角丸半径（${v} px）`,
    bgLabel: '背景色',
    transparentBg: '透過背景（PNG/WebP）',
    formatLabel: '出力形式',
    exportBtn: '合成画像を保存',
    clearAll: 'すべて削除',
    queueEyebrow: '画像の並び順',
    queueTitle: (n) => `${n} 枚の画像`,
    previewEyebrow: 'リアルタイムプレビュー',
    previewTitle: (w, h) => `出力プレビュー（${w} × ${h} px）`,
  },
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  img: LoadedImage,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: GridFit,
  radius: number,
) {
  ctx.save()
  if (radius > 0) {
    drawRoundedRectPath(ctx, x, y, w, h, radius)
    ctx.clip()
  } else {
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()
  }

  const scale =
    fit === 'cover'
      ? Math.max(w / Math.max(1, img.width), h / Math.max(1, img.height))
      : Math.min(w / Math.max(1, img.width), h / Math.max(1, img.height))
  const dw = img.width * scale
  const dh = img.height * scale
  ctx.drawImage(img.element, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
  ctx.restore()
}

export function ImageCollageTool() {
  const copy = useLocalizedCopy(COPY)
  const [items, setItems] = useState<CollageItem[]>([])
  const [layout, setLayout] = useState<LayoutMode>('vertical')
  const [columns, setColumns] = useState(2)
  const [cellAspect, setCellAspect] = useState<'1:1' | '4:3' | '16:9' | '3:4'>('1:1')
  const [fit, setFit] = useState<GridFit>('cover')
  const [gap, setGap] = useState(12)
  const [padding, setPadding] = useState(16)
  const [radius, setRadius] = useState(8)
  const [bgColor, setBgColor] = useState('#ffffff')
  const [transparent, setTransparent] = useState(false)
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [outputDims, setOutputDims] = useState({ w: 0, h: 0 })

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const itemsRef = useRef<CollageItem[]>(items)
  itemsRef.current = items

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => revokeLoadedImage(it.image))
    }
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    const loaded: CollageItem[] = []
    for (const f of files) {
      try {
        const img = await loadImageFromFile(f)
        loaded.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, image: img })
      } catch {
        // skip unreadable file
      }
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded])
    }
  }, [])

  const renderToCanvas = useCallback(
    (target: HTMLCanvasElement): { w: number; h: number } => {
      if (items.length === 0) return { w: 0, h: 0 }
      const ctx = target.getContext('2d')
      if (!ctx) return { w: 0, h: 0 }

      let canvasW = 0
      let canvasH = 0
      const rects: Array<{ img: LoadedImage; x: number; y: number; w: number; h: number }> = []

      if (layout === 'vertical') {
        const targetW = Math.min(2400, Math.max(...items.map((i) => i.image.width)))
        let curY = padding
        for (const it of items) {
          const scaledH = Math.round((it.image.height * targetW) / Math.max(1, it.image.width))
          rects.push({ img: it.image, x: padding, y: curY, w: targetW, h: scaledH })
          curY += scaledH + gap
        }
        canvasW = targetW + padding * 2
        canvasH = Math.max(1, curY - gap + padding)
      } else if (layout === 'horizontal') {
        const targetH = Math.min(1800, Math.max(...items.map((i) => i.image.height)))
        let curX = padding
        for (const it of items) {
          const scaledW = Math.round((it.image.width * targetH) / Math.max(1, it.image.height))
          rects.push({ img: it.image, x: curX, y: padding, w: scaledW, h: targetH })
          curX += scaledW + gap
        }
        canvasW = Math.max(1, curX - gap + padding)
        canvasH = targetH + padding * 2
      } else {
        const cols = Math.max(1, Math.min(6, Math.round(Number.isFinite(columns) ? columns : 2)))
        const rows = Math.ceil(items.length / cols)
        const cellW = 600
        const ratioMap = { '1:1': 1, '4:3': 3 / 4, '16:9': 9 / 16, '3:4': 4 / 3 }
        const cellH = Math.round(cellW * ratioMap[cellAspect])
        canvasW = padding * 2 + cols * cellW + (cols - 1) * gap
        canvasH = padding * 2 + rows * cellH + (rows - 1) * gap
        items.forEach((it, idx) => {
          const c = idx % cols
          const r = Math.floor(idx / cols)
          rects.push({
            img: it.image,
            x: padding + c * (cellW + gap),
            y: padding + r * (cellH + gap),
            w: cellW,
            h: cellH,
          })
        })
      }

      // Clamp to reasonable browser canvas limits while maintaining aspect ratio
      const maxDim = 8192
      let scaleDown = 1
      if (canvasW > maxDim || canvasH > maxDim) {
        scaleDown = maxDim / Math.max(canvasW, canvasH)
      }
      const finalW = Math.max(1, Math.round(canvasW * scaleDown))
      const finalH = Math.max(1, Math.round(canvasH * scaleDown))

      target.width = finalW
      target.height = finalH
      ctx.save()
      ctx.scale(scaleDown, scaleDown)
      ctx.clearRect(0, 0, canvasW, canvasH)
      if (!transparent || format === 'image/jpeg') {
        ctx.fillStyle = bgColor
        ctx.fillRect(0, 0, canvasW, canvasH)
      }

      for (const r of rects) {
        drawFittedImage(
          ctx,
          r.img,
          r.x,
          r.y,
          r.w,
          r.h,
          layout === 'grid' ? fit : 'cover',
          radius,
        )
      }
      ctx.restore()
      return { w: finalW, h: finalH }
    },
    [items, layout, columns, cellAspect, fit, gap, padding, radius, bgColor, transparent, format],
  )

  useEffect(() => {
    if (!canvasRef.current || items.length === 0) {
      setOutputDims({ w: 0, h: 0 })
      return
    }
    const dims = renderToCanvas(canvasRef.current)
    setOutputDims(dims)
  }, [items, renderToCanvas])

  const moveItem = (idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const nextIdx = idx + dir
      if (nextIdx < 0 || nextIdx >= prev.length) return prev
      const copyArr = [...prev]
      const [item] = copyArr.splice(idx, 1)
      copyArr.splice(nextIdx, 0, item)
      return copyArr
    })
  }

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) revokeLoadedImage(target.image)
      return prev.filter((i) => i.id !== id)
    })
  }

  const clearAll = () => {
    items.forEach((i) => revokeLoadedImage(i.image))
    setItems([])
  }

  const handleDownload = async () => {
    if (!canvasRef.current || items.length === 0) return
    const blob = await canvasToBlob(canvasRef.current, format, 0.92)
    downloadBlob(blob, `collage-${layout}-${items.length}img.${FORMAT_META[format].ext}`)
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        title={copy.dropTitle}
        subtitle={copy.dropSub}
      />

      {items.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <ToolPanel eyebrow={copy.settingsEyebrow} title={copy.settingsTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.layoutLabel}>
                  <ToolSelect
                    value={layout}
                    onChange={(e) => setLayout(e.target.value as LayoutMode)}
                  >
                    <option value="vertical">{copy.layoutVertical}</option>
                    <option value="horizontal">{copy.layoutHorizontal}</option>
                    <option value="grid">{copy.layoutGrid}</option>
                  </ToolSelect>
                </ToolField>

                {layout === 'grid' && (
                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.columnsLabel}>
                      <ToolInput
                        type="number"
                        min={1}
                        max={6}
                        step={1}
                        value={columns}
                        onChange={(e) =>
                          setColumns(Math.max(1, Math.min(6, Math.round(Number(e.target.value) || 2))))
                        }
                      />
                    </ToolField>
                    <ToolField label={copy.cellAspectLabel}>
                      <ToolSelect
                        value={cellAspect}
                        onChange={(e) => setCellAspect(e.target.value as '1:1' | '4:3' | '16:9' | '3:4')}
                      >
                        <option value="1:1">1:1</option>
                        <option value="4:3">4:3</option>
                        <option value="16:9">16:9</option>
                        <option value="3:4">3:4</option>
                      </ToolSelect>
                    </ToolField>
                  </div>
                )}

                {layout === 'grid' && (
                  <ToolField label={copy.fitLabel}>
                    <ToolSelect
                      value={fit}
                      onChange={(e) => setFit(e.target.value as GridFit)}
                    >
                      <option value="cover">{copy.fitCover}</option>
                      <option value="contain">{copy.fitContain}</option>
                    </ToolSelect>
                  </ToolField>
                )}

                <ToolField label={copy.gapLabel(gap)}>
                  <input
                    type="range"
                    min={0}
                    max={64}
                    value={gap}
                    onChange={(e) => setGap(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.paddingLabel(padding)}>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={padding}
                    onChange={(e) => setPadding(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.radiusLabel(radius)}>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={copy.bgLabel}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={bgColor}
                      disabled={transparent}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5 disabled:opacity-40"
                    />
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--pt-ink)]">
                      <input
                        type="checkbox"
                        checked={transparent}
                        onChange={(e) => setTransparent(e.target.checked)}
                        className="accent-[var(--pt-accent)]"
                      />
                      <span>{copy.transparentBg}</span>
                    </label>
                  </div>
                </ToolField>

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ExportFormat)}
                  >
                    <option value="image/png">PNG (.png)</option>
                    <option value="image/jpeg">JPEG (.jpg)</option>
                    <option value="image/webp">WebP (.webp)</option>
                  </ToolSelect>
                </ToolField>

                <div className="flex gap-2">
                  <ToolButton variant="primary" className="flex-1" onClick={handleDownload}>
                    <Download className="h-4 w-4" />
                    <span>{copy.exportBtn}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>

            <ToolPanel eyebrow={copy.queueEyebrow} title={copy.queueTitle(items.length)}>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-1.5"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <img
                      src={it.image.url}
                      alt={it.image.name}
                      className="h-9 w-9 shrink-0 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                        {idx + 1}. {it.image.name}
                      </div>
                      <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {it.image.width}×{it.image.height}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        className="!px-1.5"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        className="!px-1.5"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => removeItem(it.id)}
                        className="!px-1.5"
                      >
                        <Trash2 className="h-3 w-3" />
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            </ToolPanel>
          </div>

          <ToolPanel
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle(outputDims.w, outputDims.h)}
          >
            <CheckerboardStage className="min-h-[360px]">
              <canvas
                ref={canvasRef}
                className="max-h-[680px] max-w-full shadow-sm"
              />
            </CheckerboardStage>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
