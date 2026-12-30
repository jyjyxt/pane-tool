import { FlipHorizontal2, FlipVertical2, ImagePlus, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ShapeMode = 'polygon' | 'circle' | 'ellipse' | 'inset'
type CodeTab = 'css' | 'tailwind'

interface Point {
  x: number
  y: number
}

interface PolygonPreset {
  id: string
  label: Record<LocaleId, string>
  points: Point[]
}

const POLYGON_PRESETS: PolygonPreset[] = [
  {
    id: 'hexagon',
    label: { en: 'Hexagon', 'zh-CN': '正六边形', ja: '六角形' },
    points: [
      { x: 50, y: 3 },
      { x: 93, y: 26 },
      { x: 93, y: 74 },
      { x: 50, y: 97 },
      { x: 7, y: 74 },
      { x: 7, y: 26 },
    ],
  },
  {
    id: 'triangle',
    label: { en: 'Triangle', 'zh-CN': '三角形', ja: '三角形' },
    points: [
      { x: 50, y: 6 },
      { x: 94, y: 92 },
      { x: 6, y: 92 },
    ],
  },
  {
    id: 'trapezoid',
    label: { en: 'Trapezoid', 'zh-CN': '梯形', ja: '台形' },
    points: [
      { x: 20, y: 8 },
      { x: 80, y: 8 },
      { x: 98, y: 92 },
      { x: 2, y: 92 },
    ],
  },
  {
    id: 'parallelogram',
    label: { en: 'Parallelogram', 'zh-CN': '平行四边形', ja: '平行四辺形' },
    points: [
      { x: 22, y: 10 },
      { x: 96, y: 10 },
      { x: 78, y: 90 },
      { x: 4, y: 90 },
    ],
  },
  {
    id: 'rhombus',
    label: { en: 'Diamond', 'zh-CN': '菱形', ja: 'ひし形' },
    points: [
      { x: 50, y: 4 },
      { x: 96, y: 50 },
      { x: 50, y: 96 },
      { x: 4, y: 50 },
    ],
  },
  {
    id: 'pentagon',
    label: { en: 'Pentagon', 'zh-CN': '五边形', ja: '五角形' },
    points: [
      { x: 50, y: 5 },
      { x: 95, y: 38 },
      { x: 78, y: 94 },
      { x: 22, y: 94 },
      { x: 5, y: 38 },
    ],
  },
  {
    id: 'octagon',
    label: { en: 'Octagon', 'zh-CN': '八边形', ja: '八角形' },
    points: [
      { x: 30, y: 5 },
      { x: 70, y: 5 },
      { x: 95, y: 30 },
      { x: 95, y: 70 },
      { x: 70, y: 95 },
      { x: 30, y: 95 },
      { x: 5, y: 70 },
      { x: 5, y: 30 },
    ],
  },
  {
    id: 'star',
    label: { en: '5-Point Star', 'zh-CN': '五角星', ja: '星形' },
    points: [
      { x: 50, y: 4 },
      { x: 62, y: 36 },
      { x: 96, y: 36 },
      { x: 69, y: 58 },
      { x: 79, y: 94 },
      { x: 50, y: 72 },
      { x: 21, y: 94 },
      { x: 31, y: 58 },
      { x: 4, y: 36 },
      { x: 38, y: 36 },
    ],
  },
  {
    id: 'arrow-right',
    label: { en: 'Right Arrow', 'zh-CN': '右箭头', ja: '右矢印' },
    points: [
      { x: 4, y: 26 },
      { x: 60, y: 26 },
      { x: 60, y: 8 },
      { x: 96, y: 50 },
      { x: 60, y: 92 },
      { x: 60, y: 74 },
      { x: 4, y: 74 },
    ],
  },
  {
    id: 'chevron',
    label: { en: 'Chevron', 'zh-CN': '斜切箭头', ja: 'シェブロン' },
    points: [
      { x: 74, y: 8 },
      { x: 96, y: 50 },
      { x: 74, y: 92 },
      { x: 6, y: 92 },
      { x: 26, y: 50 },
      { x: 6, y: 8 },
    ],
  },
  {
    id: 'message',
    label: { en: 'Speech Bubble', 'zh-CN': '对话框气泡', ja: '吹き出し' },
    points: [
      { x: 6, y: 8 },
      { x: 94, y: 8 },
      { x: 94, y: 72 },
      { x: 72, y: 72 },
      { x: 72, y: 94 },
      { x: 48, y: 72 },
      { x: 6, y: 72 },
    ],
  },
  {
    id: 'bevel',
    label: { en: 'Bevel Card', 'zh-CN': '切角卡片', ja: 'ベベル' },
    points: [
      { x: 16, y: 4 },
      { x: 84, y: 4 },
      { x: 96, y: 16 },
      { x: 96, y: 84 },
      { x: 84, y: 96 },
      { x: 16, y: 96 },
      { x: 4, y: 84 },
      { x: 4, y: 16 },
    ],
  },
  {
    id: 'rabbet',
    label: { en: 'Notched Frame', 'zh-CN': '内凹缺角', ja: 'ノッチ枠' },
    points: [
      { x: 0, y: 16 },
      { x: 16, y: 16 },
      { x: 16, y: 0 },
      { x: 84, y: 0 },
      { x: 84, y: 16 },
      { x: 100, y: 16 },
      { x: 100, y: 84 },
      { x: 84, y: 84 },
      { x: 84, y: 100 },
      { x: 16, y: 100 },
      { x: 16, y: 84 },
      { x: 0, y: 84 },
    ],
  },
  {
    id: 'diagonal',
    label: { en: 'Diagonal Hero', 'zh-CN': '斜切 Banner', ja: '斜めカット' },
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 82 },
      { x: 0, y: 100 },
    ],
  },
]

const STAGE_BACKGROUNDS = [
  { id: 'aurora', css: 'linear-gradient(135deg, #2563eb 0%, #7c3aed 52%, #ec4899 100%)' },
  { id: 'citrus', css: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 55%, #db2777 100%)' },
  { id: 'teal', css: 'linear-gradient(135deg, #06b6d4 0%, #10b981 55%, #0f766e 100%)' },
  { id: 'mono', css: 'linear-gradient(135deg, #111827 0%, #374151 55%, #6b7280 100%)' },
]

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, n))
}

function snapValue(n: number, step: number): number {
  const clamped = clampPct(n)
  if (step <= 0) return Math.round(clamped * 10) / 10
  return Math.round(clamped / step) * step
}

function formatPct(n: number): string {
  const rounded = Math.round(n * 10) / 10
  return `${rounded}%`
}

const COPY: Record<
  LocaleId,
  {
    stageHint: string
    modePolygon: string
    modeCircle: string
    modeEllipse: string
    modeInset: string
    presets: string
    snapGrid: string
    snapOff: string
    flipH: string
    flipV: string
    uploadImg: string
    clearImg: string
    vertices: string
    addVertex: string
    reset: string
    radius: string
    radiusX: string
    radiusY: string
    centerX: string
    centerY: string
    top: string
    right: string
    bottom: string
    left: string
    roundRadius: string
    cssTab: string
    tailwindTab: string
    backdrop: string
  }
> = {
  en: {
    stageHint: 'Drag numbered handles to reshape. Click faint edge midpoints (+) to insert a vertex.',
    modePolygon: 'polygon()',
    modeCircle: 'circle()',
    modeEllipse: 'ellipse()',
    modeInset: 'inset()',
    presets: 'Polygon Presets',
    snapGrid: 'Snap Grid',
    snapOff: 'Free',
    flipH: 'Flip H',
    flipV: 'Flip V',
    uploadImg: 'Image',
    clearImg: 'Clear',
    vertices: 'Vertices',
    addVertex: 'Add',
    reset: 'Reset',
    radius: 'Radius',
    radiusX: 'Radius X',
    radiusY: 'Radius Y',
    centerX: 'Center X',
    centerY: 'Center Y',
    top: 'Top Inset',
    right: 'Right Inset',
    bottom: 'Bottom Inset',
    left: 'Left Inset',
    roundRadius: 'Border Radius',
    cssTab: 'CSS',
    tailwindTab: 'Tailwind',
    backdrop: 'Fill',
  },
  'zh-CN': {
    stageHint: '拖拽顶点手柄实时变形；点击边线上的白色中点（+）可在该边插入新顶点。',
    modePolygon: 'polygon()',
    modeCircle: 'circle()',
    modeEllipse: 'ellipse()',
    modeInset: 'inset()',
    presets: '多边形预设',
    snapGrid: '网格吸附',
    snapOff: '自由',
    flipH: '水平翻转',
    flipV: '垂直翻转',
    uploadImg: '预览图',
    clearImg: '移除',
    vertices: '顶点坐标',
    addVertex: '新增',
    reset: '重置',
    radius: '半径',
    radiusX: '水平半径 X',
    radiusY: '垂直半径 Y',
    centerX: '中心点 X',
    centerY: '中心点 Y',
    top: '上边距 Top',
    right: '右边距 Right',
    bottom: '下边距 Bottom',
    left: '左边距 Left',
    roundRadius: '圆角半径 round',
    cssTab: 'CSS',
    tailwindTab: 'Tailwind',
    backdrop: '填充',
  },
  ja: {
    stageHint: '頂点ハンドルをドラッグして変形。辺の中点（+）をクリックすると新しい頂点を追加できます。',
    modePolygon: 'polygon()',
    modeCircle: 'circle()',
    modeEllipse: 'ellipse()',
    modeInset: 'inset()',
    presets: 'ポリゴンプリセット',
    snapGrid: 'スナップ',
    snapOff: '自由',
    flipH: '左右反転',
    flipV: '上下反転',
    uploadImg: '画像',
    clearImg: 'クリア',
    vertices: '頂点リスト',
    addVertex: '追加',
    reset: 'リセット',
    radius: '半径',
    radiusX: '横半径 X',
    radiusY: '縦半径 Y',
    centerX: '中心 X',
    centerY: '中心 Y',
    top: '上余白 Top',
    right: '右余白 Right',
    bottom: '下余白 Bottom',
    left: '左余白 Left',
    roundRadius: '角丸 round',
    cssTab: 'CSS',
    tailwindTab: 'Tailwind',
    backdrop: '背景',
  },
}

export function CssClipPathTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [mode, setMode] = useState<ShapeMode>('polygon')
  const [codeTab, setCodeTab] = useState<CodeTab>('css')
  const [points, setPoints] = useState<Point[]>(POLYGON_PRESETS[0].points)
  const [selectedIdx, setSelectedIdx] = useState<number>(0)
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null)
  const [snapStep, setSnapStep] = useState<number>(1)

  const [circleR, setCircleR] = useState(42)
  const [circleCx, setCircleCx] = useState(50)
  const [circleCy, setCircleCy] = useState(50)

  const [ellipseRx, setEllipseRx] = useState(46)
  const [ellipseRy, setEllipseRy] = useState(32)
  const [ellipseCx, setEllipseCx] = useState(50)
  const [ellipseCy, setEllipseCy] = useState(50)

  const [insetTop, setInsetTop] = useState(10)
  const [insetRight, setInsetRight] = useState(12)
  const [insetBottom, setInsetBottom] = useState(10)
  const [insetLeft, setInsetLeft] = useState(12)
  const [insetRound, setInsetRound] = useState(16)

  const [bgId, setBgId] = useState('aurora')
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null)

  const clipPathValue = useMemo(() => {
    if (mode === 'polygon') {
      const coords = points.map((p) => `${formatPct(p.x)} ${formatPct(p.y)}`).join(', ')
      return `polygon(${coords})`
    }
    if (mode === 'circle') {
      return `circle(${circleR}% at ${circleCx}% ${circleCy}%)`
    }
    if (mode === 'ellipse') {
      return `ellipse(${ellipseRx}% ${ellipseRy}% at ${ellipseCx}% ${ellipseCy}%)`
    }
    const roundPart = insetRound > 0 ? ` round ${insetRound}px` : ''
    return `inset(${insetTop}% ${insetRight}% ${insetBottom}% ${insetLeft}%${roundPart})`
  }, [
    mode,
    points,
    circleR,
    circleCx,
    circleCy,
    ellipseRx,
    ellipseRy,
    ellipseCx,
    ellipseCy,
    insetTop,
    insetRight,
    insetBottom,
    insetLeft,
    insetRound,
  ])

  const cssOutput = useMemo(
    () => `clip-path: ${clipPathValue};\n-webkit-clip-path: ${clipPathValue};`,
    [clipPathValue],
  )

  const tailwindOutput = useMemo(
    () => `[clip-path:${clipPathValue.replace(/\s+/g, '_')}]`,
    [clipPathValue],
  )

  const updatePointFromClient = useCallback(
    (idx: number, clientX: number, clientY: number) => {
      const el = stageRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const x = snapValue(((clientX - rect.left) / rect.width) * 100, snapStep)
      const y = snapValue(((clientY - rect.top) / rect.height) * 100, snapStep)
      setPoints((prev) => prev.map((pt, i) => (i === idx ? { x, y } : pt)))
    },
    [snapStep],
  )

  const handlePointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setSelectedIdx(idx)
    setDraggingIdx(idx)
  }

  const handlePointerMove = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (draggingIdx !== idx) return
    updatePointFromClient(idx, e.clientX, e.clientY)
  }

  const handlePointerUp = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (draggingIdx === idx) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      setDraggingIdx(null)
    }
  }

  const insertVertexAtEdge = (edgeIdx: number) => {
    const a = points[edgeIdx]
    const b = points[(edgeIdx + 1) % points.length]
    const mid: Point = {
      x: snapValue((a.x + b.x) / 2, snapStep),
      y: snapValue((a.y + b.y) / 2, snapStep),
    }
    const next = [...points]
    next.splice(edgeIdx + 1, 0, mid)
    setPoints(next)
    setSelectedIdx(edgeIdx + 1)
  }

  const removeVertex = (idx: number) => {
    if (points.length <= 3) return
    setPoints((prev) => prev.filter((_, i) => i !== idx))
    setSelectedIdx((prev) => Math.max(0, Math.min(prev, points.length - 2)))
  }

  const flipHorizontal = () => {
    setPoints((prev) => prev.map((p) => ({ x: snapValue(100 - p.x, snapStep), y: p.y })))
  }

  const flipVertical = () => {
    setPoints((prev) => prev.map((p) => ({ x: p.x, y: snapValue(100 - p.y, snapStep) })))
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const clearCustomImage = () => {
    setCustomImageUrl(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const activeBg = STAGE_BACKGROUNDS.find((b) => b.id === bgId) ?? STAGE_BACKGROUNDS[0]

  const stageFillStyle: React.CSSProperties = customImageUrl
    ? {
        backgroundImage: `url(${customImageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : { background: activeBg.css }

  const activeCode = codeTab === 'css' ? cssOutput : tailwindOutput

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-row studio top bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['polygon', copy.modePolygon],
                ['circle', copy.modeCircle],
                ['ellipse', copy.modeEllipse],
                ['inset', copy.modeInset],
              ] as Array<[ShapeMode, string]>
            ).map(([id, label]) => (
              <ToolButton
                key={id}
                size="sm"
                variant={mode === id ? 'primary' : 'secondary'}
                onClick={() => setMode(id)}
              >
                <span className="pt-mono">{label}</span>
              </ToolButton>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {mode === 'polygon' && (
              <>
                <ToolButton variant="ghost" size="sm" onClick={flipHorizontal} title={copy.flipH}>
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.flipH}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={flipVertical} title={copy.flipV}>
                  <FlipVertical2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.flipV}</span>
                </ToolButton>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{copy.uploadImg}</span>
            </ToolButton>
            {customImageUrl && (
              <ToolButton variant="ghost" size="sm" onClick={clearCustomImage}>
                {copy.clearImg}
              </ToolButton>
            )}
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setMode('polygon')
                setPoints(POLYGON_PRESETS[0].points)
                setSelectedIdx(0)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.reset}</span>
            </ToolButton>
            <CopyButton value={cssOutput} label={copy.cssTab} />
          </div>
        </div>

        {/* Main 2-column studio grid */}
        <div className="grid gap-5 lg:my-auto lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,1fr)] lg:items-center">
          {/* Interactive Clip-Path Canvas + Compact Code Strip */}
          <div className="space-y-3">
            <div className="mx-auto w-full max-w-[clamp(230px,calc(100svh-25rem),400px)]">
              <div
                ref={stageRef}
                className="relative aspect-square w-full select-none border border-[var(--pt-border)]"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, var(--pt-surface-alt) 25%, transparent 25%), linear-gradient(-45deg, var(--pt-surface-alt) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--pt-surface-alt) 75%), linear-gradient(-45deg, transparent 75%, var(--pt-surface-alt) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
                }}
              >
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={stageFillStyle}
                />

                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    ...stageFillStyle,
                    clipPath: clipPathValue,
                    WebkitClipPath: clipPathValue,
                  }}
                />

                {mode === 'polygon' && (
                  <>
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <polygon
                        points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="0.6"
                        strokeDasharray="2 1.5"
                      />
                    </svg>

                    {points.map((p, idx) => {
                      const nextPt = points[(idx + 1) % points.length]
                      const mx = (p.x + nextPt.x) / 2
                      const my = (p.y + nextPt.y) / 2
                      return (
                        <button
                          key={`mid-${idx}`}
                          type="button"
                          onClick={() => insertVertexAtEdge(idx)}
                          title={copy.addVertex}
                          className="absolute flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/90 bg-black/55 text-[0.75rem] font-bold text-white opacity-60 transition hover:scale-125 hover:opacity-100"
                          style={{ left: `${mx}%`, top: `${my}%` }}
                        >
                          +
                        </button>
                      )
                    })}

                    {points.map((p, idx) => {
                      const isSelected = idx === selectedIdx
                      return (
                        <button
                          key={`pt-${idx}`}
                          type="button"
                          onPointerDown={(e) => handlePointerDown(idx, e)}
                          onPointerMove={(e) => handlePointerMove(idx, e)}
                          onPointerUp={(e) => handlePointerUp(idx, e)}
                          onPointerCancel={(e) => handlePointerUp(idx, e)}
                          style={{ left: `${p.x}%`, top: `${p.y}%`, touchAction: 'none' }}
                          className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 pt-mono text-[0.75rem] font-bold shadow-md transition-transform active:cursor-grabbing ${
                            isSelected
                              ? 'z-20 scale-115 border-white bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'z-10 border-white bg-slate-900/90 text-white hover:scale-110'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      )
                    })}
                  </>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="pt-label">{copy.backdrop}</span>
                  {STAGE_BACKGROUNDS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        clearCustomImage()
                        setBgId(b.id)
                      }}
                      className={`h-5 w-5 cursor-pointer border ${
                        !customImageUrl && bgId === b.id
                          ? 'border-2 border-[var(--pt-accent)]'
                          : 'border-[var(--pt-border)]'
                      }`}
                      style={{ background: b.css }}
                    />
                  ))}
                </div>
                {mode === 'polygon' && (
                  <ToolBadge tone="neutral">{`${points.length} ${copy.vertices}`}</ToolBadge>
                )}
              </div>
            </div>

            {/* Compact CSS / Tailwind snippet strip */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={codeTab === 'css' ? 'primary' : 'secondary'}
                    onClick={() => setCodeTab('css')}
                  >
                    {copy.cssTab}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={codeTab === 'tailwind' ? 'primary' : 'secondary'}
                    onClick={() => setCodeTab('tailwind')}
                  >
                    {copy.tailwindTab}
                  </ToolButton>
                </div>
                <CopyButton value={activeCode} />
              </div>
              <CodeOutput
                value={activeCode}
                copyable={false}
                className="max-h-24 overflow-y-auto"
              />
            </div>
          </div>

          {/* Controls Inspector */}
          <div className="space-y-3.5">
            {mode === 'polygon' && (
              <>
                <ToolField label={copy.snapGrid}>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        [0, copy.snapOff],
                        [1, '1%'],
                        [5, '5%'],
                        [10, '10%'],
                      ] as Array<[number, string]>
                    ).map(([step, label]) => (
                      <ToolButton
                        key={step}
                        size="sm"
                        variant={snapStep === step ? 'primary' : 'secondary'}
                        onClick={() => setSnapStep(step)}
                      >
                        {label}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={copy.presets}>
                  <div className="flex flex-wrap gap-1.5">
                    {POLYGON_PRESETS.map((preset) => (
                      <ToolButton
                        key={preset.id}
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setPoints(preset.points.map((p) => ({ ...p })))
                          setSelectedIdx(0)
                        }}
                        className="px-2.5 py-1"
                      >
                        {preset.label[locale] ?? preset.label.en}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolField
                  label={copy.vertices}
                  actions={
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => insertVertexAtEdge(points.length - 1)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{copy.addVertex}</span>
                    </ToolButton>
                  }
                >
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {points.map((pt, idx) => (
                      <div
                        key={idx}
                        onClick={() => setSelectedIdx(idx)}
                        className={`flex items-center gap-2 border px-2 py-1 text-xs ${
                          idx === selectedIdx
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                        }`}
                      >
                        <span className="pt-mono w-6 text-center font-bold text-[var(--pt-ink-muted)]">
                          #{idx + 1}
                        </span>
                        <label className="flex flex-1 items-center gap-1">
                          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">X</span>
                          <ToolInput
                            size="sm"
                            type="number"
                            min={0}
                            max={100}
                            step={snapStep || 0.5}
                            value={pt.x}
                            onChange={(e) => {
                              const val = clampPct(Number(e.target.value) || 0)
                              setPoints((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, x: val } : p)),
                              )
                            }}
                            className="w-full py-1 pt-mono"
                          />
                        </label>
                        <label className="flex flex-1 items-center gap-1">
                          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">Y</span>
                          <ToolInput
                            size="sm"
                            type="number"
                            min={0}
                            max={100}
                            step={snapStep || 0.5}
                            value={pt.y}
                            onChange={(e) => {
                              const val = clampPct(Number(e.target.value) || 0)
                              setPoints((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, y: val } : p)),
                              )
                            }}
                            className="w-full py-1 pt-mono"
                          />
                        </label>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          disabled={points.length <= 3}
                          onClick={(e) => {
                            e.stopPropagation()
                            removeVertex(idx)
                          }}
                          className="px-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    ))}
                  </div>
                </ToolField>
              </>
            )}

            {mode === 'circle' && (
              <div className="space-y-3">
                <ToolField label={`${copy.radius} (${circleR}%)`}>
                  <input
                    type="range"
                    min={5}
                    max={75}
                    value={circleR}
                    onChange={(e) => setCircleR(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.centerX} (${circleCx}%)`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={circleCx}
                    onChange={(e) => setCircleCx(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.centerY} (${circleCy}%)`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={circleCy}
                    onChange={(e) => setCircleCy(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              </div>
            )}

            {mode === 'ellipse' && (
              <div className="space-y-3">
                <ToolField label={`${copy.radiusX} (${ellipseRx}%)`}>
                  <input
                    type="range"
                    min={5}
                    max={75}
                    value={ellipseRx}
                    onChange={(e) => setEllipseRx(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.radiusY} (${ellipseRy}%)`}>
                  <input
                    type="range"
                    min={5}
                    max={75}
                    value={ellipseRy}
                    onChange={(e) => setEllipseRy(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.centerX} (${ellipseCx}%)`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ellipseCx}
                    onChange={(e) => setEllipseCx(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.centerY} (${ellipseCy}%)`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ellipseCy}
                    onChange={(e) => setEllipseCy(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              </div>
            )}

            {mode === 'inset' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={`${copy.top} (${insetTop}%)`}>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={insetTop}
                      onChange={(e) => setInsetTop(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.right} (${insetRight}%)`}>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={insetRight}
                      onChange={(e) => setInsetRight(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.bottom} (${insetBottom}%)`}>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={insetBottom}
                      onChange={(e) => setInsetBottom(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.left} (${insetLeft}%)`}>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={insetLeft}
                      onChange={(e) => setInsetLeft(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                </div>
                <ToolField label={`${copy.roundRadius} (${insetRound}px)`}>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={insetRound}
                    onChange={(e) => setInsetRound(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              </div>
            )}
          </div>
        </div>
      </ToolPanel>

      <p className="text-center text-xs text-[var(--pt-ink-muted)]">{copy.stageHint}</p>
    </div>
  )
}
