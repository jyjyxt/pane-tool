import { Play, RotateCcw, Spline } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BezierTuple = [number, number, number, number]

interface EasingPreset {
  id: string
  name: string
  group: 'standard' | 'expressive' | 'spring'
  points: BezierTuple
}

const PRESETS: readonly EasingPreset[] = [
  { id: 'ease', name: 'CSS ease', group: 'standard', points: [0.25, 0.1, 0.25, 1] },
  { id: 'linear', name: 'linear', group: 'standard', points: [0, 0, 1, 1] },
  { id: 'ease-in-out', name: 'ease-in-out', group: 'standard', points: [0.42, 0, 0.58, 1] },
  { id: 'ease-out-cubic', name: 'easeOutCubic', group: 'standard', points: [0.33, 1, 0.68, 1] },
  { id: 'ease-in-out-cubic', name: 'easeInOutCubic', group: 'standard', points: [0.65, 0, 0.35, 1] },
  { id: 'ease-out-expo', name: 'easeOutExpo', group: 'standard', points: [0.16, 1, 0.3, 1] },
  { id: 'ease-in-out-quart', name: 'easeInOutQuart', group: 'standard', points: [0.76, 0, 0.24, 1] },
  { id: 'material-standard', name: 'Material Standard', group: 'expressive', points: [0.2, 0, 0, 1] },
  { id: 'material-decel', name: 'Material Decel', group: 'expressive', points: [0, 0, 0, 1] },
  { id: 'apple-ease', name: 'Apple Fluid', group: 'expressive', points: [0.25, 0.1, 0.25, 1] },
  { id: 'nudge-tactile', name: 'Tactile Spring', group: 'spring', points: [0.34, 1.56, 0.64, 1] },
  { id: 'back-out', name: 'easeOutBack', group: 'spring', points: [0.34, 1.36, 0.64, 1] },
  { id: 'back-in-out', name: 'easeInOutBack', group: 'spring', points: [0.68, -0.55, 0.27, 1.55] },
  { id: 'anticipate', name: 'Anticipate', group: 'spring', points: [0.36, -0.45, 0.66, 1.3] },
]

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

function sampleBezier(x1: number, y1: number, x2: number, y2: number, t: number): { x: number; y: number } {
  const u = 1 - t
  const tt = t * t
  const uu = u * u
  const ttt = tt * t
  const x = 3 * uu * t * x1 + 3 * u * tt * x2 + ttt
  const y = 3 * uu * t * y1 + 3 * u * tt * y2 + ttt
  return { x, y }
}

const SVG_W = 320
const SVG_H = 400
const PAD_X = 44
const PAD_TOP = 125
const PAD_BOTTOM = 125
const PLOT_W = SVG_W - PAD_X * 2
const PLOT_H = SVG_H - PAD_TOP - PAD_BOTTOM
const HANDLE_VIEWBOX_MARGIN = 34

function toSvgX(nx: number): number {
  return PAD_X + nx * PLOT_W
}

function toSvgY(ny: number): number {
  return PAD_TOP + (1 - ny) * PLOT_H
}

function fromSvgPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  vbTop: number,
  vbHeight: number,
  minY: number,
  maxY: number,
): { x: number; y: number } {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0.5, y: 0.5 }
  const sx = ((clientX - rect.left) / rect.width) * SVG_W
  const sy = vbTop + ((clientY - rect.top) / rect.height) * vbHeight
  const nx = clamp((sx - PAD_X) / PLOT_W, 0, 1)
  const ny = clamp(1 - (sy - PAD_TOP) / PLOT_H, minY, maxY)
  return { x: round2(nx), y: round2(ny) }
}

const COPY: Record<
  LocaleId,
  {
    editorHint: string
    playBtn: string
    resetBtn: string
    copyFnBtn: string
    durationLabel: string
    compareLabel: string
    trackSlide: string
    trackScale: string
    trackRotate: string
    trackOpacity: string
    customCurve: string
    compareCurve: string
    codeTitle: string
    statPeak: string
    statOvershoot: string
    yes: string
    no: string
  }
> = {
  en: {
    editorHint: 'Drag the Rose (P1) and Violet (P2) handles — pull outside the box for spring overshoot.',
    playBtn: 'Replay',
    resetBtn: 'Reset',
    copyFnBtn: 'Copy CSS',
    durationLabel: 'Duration',
    compareLabel: 'Compare',
    trackSlide: 'Translate X',
    trackScale: 'Scale Pulse',
    trackRotate: 'Rotate 180°',
    trackOpacity: 'Fade & Lift',
    customCurve: 'Custom',
    compareCurve: 'Ref',
    codeTitle: 'CSS, Tailwind & Web Animations Snippets',
    statPeak: 'Peak',
    statOvershoot: 'Spring',
    yes: 'Overshoot',
    no: 'Clamped',
  },
  'zh-CN': {
    editorHint: '拖动玫红 (P1) 与紫罗兰 (P2) 控制手柄——拖出方框上下边界可实现回弹过冲效果。',
    playBtn: '播放动画',
    resetBtn: '重置',
    copyFnBtn: '复制曲线',
    durationLabel: '时长',
    compareLabel: '参照曲线',
    trackSlide: '水平位移',
    trackScale: '弹性缩放',
    trackRotate: '180° 旋转',
    trackOpacity: '渐显上浮',
    customCurve: '当前',
    compareCurve: '参照',
    codeTitle: 'CSS / Tailwind / Web Animations 代码导出',
    statPeak: '峰值',
    statOvershoot: '弹性',
    yes: '含回弹',
    no: '平滑收敛',
  },
  ja: {
    editorHint: 'ローズ (P1) とバイオレット (P2) のハンドルをドラッグ（枠外に出すとスプリング跳ね返りになります）。',
    playBtn: '再生',
    resetBtn: 'リセット',
    copyFnBtn: 'コピー',
    durationLabel: '時間',
    compareLabel: '比較',
    trackSlide: '横移動',
    trackScale: 'スケール',
    trackRotate: '180° 回転',
    trackOpacity: 'フェード上昇',
    customCurve: 'カスタム',
    compareCurve: '比較対象',
    codeTitle: 'CSS / Tailwind / JS コード出力',
    statPeak: '最大',
    statOvershoot: 'バネ',
    yes: 'バネ効果',
    no: '通常',
  },
}

export function CssCubicBezierTool() {
  const copy = useLocalizedCopy(COPY)
  const [points, setPoints] = useState<BezierTuple>([0.34, 1.56, 0.64, 1])
  const [durationMs, setDurationMs] = useState(650)
  const [compareId, setCompareId] = useState('linear')
  const [toggled, setToggled] = useState(false)
  const [dragging, setDragging] = useState<null | 'p1' | 'p2'>(null)
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [editingDraft, setEditingDraft] = useState('')
  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragSessionRef = useRef<{
    vbTop: number
    vbBottom: number
    minY: number
    maxY: number
  } | null>(null)

  const [x1, y1, x2, y2] = points
  const cssFn = `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`

  const comparePreset = useMemo(
    () => PRESETS.find((p) => p.id === compareId) ?? PRESETS[1],
    [compareId],
  )
  const compareCssFn = `cubic-bezier(${comparePreset.points.join(', ')})`

  const curveStats = useMemo(() => {
    let minY = 0
    let maxY = 1
    for (let i = 0; i <= 50; i++) {
      const { y } = sampleBezier(x1, y1, x2, y2, i / 50)
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    return {
      maxPct: `${Math.round(maxY * 100)}%`,
      overshoot: maxY > 1.005 || minY < -0.005,
    }
  }, [x1, y1, x2, y2])

  const codeSnippet = useMemo(() => {
    const twBezier = `ease-[cubic-bezier(${x1},${y1},${x2},${y2})]`
    return [
      `/* CSS Transition */`,
      `transition: transform ${durationMs}ms ${cssFn};`,
      ``,
      `/* CSS Custom Property */`,
      `--ease-custom: ${cssFn};`,
      ``,
      `/* Tailwind CSS */`,
      `class="transition-transform duration-[${durationMs}ms] ${twBezier}"`,
      ``,
      `/* Web Animations API */`,
      `element.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(200px)' }], {`,
      `  duration: ${durationMs},`,
      `  easing: '${cssFn}',`,
      `  fill: 'forwards',`,
      `});`,
    ].join('\n')
  }, [cssFn, durationMs, x1, y1, x2, y2])

  const p0x = toSvgX(0)
  const p0y = toSvgY(0)
  const p1x = toSvgX(x1)
  const p1y = toSvgY(y1)
  const p2x = toSvgX(x2)
  const p2y = toSvgY(y2)
  const p3x = toSvgX(1)
  const p3y = toSvgY(1)

  const cp = comparePreset.points
  const cp1y = toSvgY(cp[1])
  const cp2y = toSvgY(cp[3])
  const computedTop = Math.min(0, p1y - HANDLE_VIEWBOX_MARGIN, p2y - HANDLE_VIEWBOX_MARGIN, cp1y - 16, cp2y - 16)
  const computedBottom = Math.max(SVG_H, p1y + HANDLE_VIEWBOX_MARGIN, p2y + HANDLE_VIEWBOX_MARGIN, cp1y + 16, cp2y + 16)
  const vbTop = dragSessionRef.current ? dragSessionRef.current.vbTop : computedTop
  const vbBottom = dragSessionRef.current ? dragSessionRef.current.vbBottom : computedBottom
  const vbHeight = vbBottom - vbTop

  const comparePath = `M ${p0x} ${p0y} C ${toSvgX(cp[0])} ${cp1y}, ${toSvgX(cp[2])} ${cp2y}, ${p3x} ${p3y}`
  const activePath = `M ${p0x} ${p0y} C ${p1x} ${p1y}, ${p2x} ${p2y}, ${p3x} ${p3y}`

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const session = dragSessionRef.current
    const activeTop = session ? session.vbTop : vbTop
    const activeHeight = (session ? session.vbBottom : vbBottom) - activeTop
    const minY = session ? session.minY : -0.6
    const maxY = session ? session.maxY : 1.6
    const pt = fromSvgPoint(e.clientX, e.clientY, rect, activeTop, activeHeight, minY, maxY)
    setPoints((prev) =>
      dragging === 'p1' ? [pt.x, pt.y, prev[2], prev[3]] : [prev[0], prev[1], pt.x, pt.y],
    )
  }

  const endDrag = () => {
    dragSessionRef.current = null
    setDragging(null)
  }

  const updateIndex = (idx: 0 | 1 | 2 | 3, raw: string) => {
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return
    const n = Number(trimmed)
    if (!Number.isFinite(n)) return
    const next: BezierTuple = [...points]
    next[idx] = idx === 0 || idx === 2 ? clamp(round2(n), 0, 1) : clamp(round2(n), -1.5, 2.5)
    setPoints(next)
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Unified Primary Bezier Studio Stage */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="accent" className="pt-mono">
              {cssFn}
            </ToolBadge>
            <span className="pt-mono hidden items-center gap-2.5 text-xs tabular-nums text-[var(--pt-ink-muted)] sm:inline-flex">
              <span>
                {copy.statPeak}{' '}
                <strong className="text-[var(--pt-ink)]">{curveStats.maxPct}</strong>
              </span>
              <span>
                {copy.statOvershoot}{' '}
                <strong className="text-[var(--pt-ink)]">
                  {curveStats.overshoot ? copy.yes : copy.no}
                </strong>
              </span>
              <span>{durationMs}ms</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="primary" onClick={() => setToggled((prev) => !prev)}>
              <Play className="h-3.5 w-3.5" />
              <span>{copy.playBtn}</span>
            </ToolButton>
            <CopyButton value={cssFn} label={copy.copyFnBtn} />
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => setPoints([0.34, 1.56, 0.64, 1])}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Centerpiece: Interactive Bezier Graph + Live Motion Tracks + Presets */}
        <div className="grid items-center gap-4 lg:my-auto lg:grid-cols-12">
          {/* Left: Bezier Curve SVG + 4 Numeric Coordinate Inputs */}
          <div className="flex flex-col items-center gap-3 lg:col-span-5">
            <svg
              ref={svgRef}
              viewBox={`0 ${vbTop} ${SVG_W} ${vbHeight}`}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className="h-[clamp(240px,calc(100svh-24rem),360px)] w-full max-w-[320px] touch-none select-none rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
            >
              {/* Unit Square Grid */}
              <rect
                x={PAD_X}
                y={PAD_TOP}
                width={PLOT_W}
                height={PLOT_H}
                fill="var(--pt-surface)"
                stroke="var(--pt-border)"
                strokeWidth="1.2"
              />
              {[0.25, 0.5, 0.75].map((g) => (
                <g key={g}>
                  <line
                    x1={toSvgX(g)}
                    y1={PAD_TOP}
                    x2={toSvgX(g)}
                    y2={PAD_TOP + PLOT_H}
                    stroke="var(--pt-border-subtle)"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={PAD_X}
                    y1={toSvgY(g)}
                    x2={PAD_X + PLOT_W}
                    y2={toSvgY(g)}
                    stroke="var(--pt-border-subtle)"
                    strokeDasharray="3 3"
                  />
                </g>
              ))}

              {/* Diagonal Linear Baseline */}
              <line
                x1={p0x}
                y1={p0y}
                x2={p3x}
                y2={p3y}
                stroke="var(--pt-border)"
                strokeDasharray="4 4"
                strokeWidth="1.2"
              />

              {/* Comparison Curve */}
              <path
                d={comparePath}
                fill="none"
                stroke="var(--pt-ink-muted)"
                strokeOpacity="0.4"
                strokeWidth="2"
                strokeDasharray="5 4"
              />

              {/* Tangent Handle Lines */}
              <line
                x1={p0x}
                y1={p0y}
                x2={p1x}
                y2={p1y}
                stroke="var(--pt-accent)"
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />
              <line
                x1={p3x}
                y1={p3y}
                x2={p2x}
                y2={p2y}
                stroke="var(--pt-accent-2)"
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />

              {/* Main Cubic Bezier Path */}
              <path
                d={activePath}
                fill="none"
                stroke="var(--pt-ink)"
                strokeWidth="3"
                strokeLinecap="round"
              />

              {/* Anchors */}
              <circle cx={p0x} cy={p0y} r="4.5" fill="var(--pt-ink)" />
              <circle cx={p3x} cy={p3y} r="4.5" fill="var(--pt-ink)" />

              {/* Draggable Handle P1 */}
              <circle
                cx={p1x}
                cy={p1y}
                r={dragging === 'p1' ? 11 : 9}
                fill="var(--pt-accent)"
                stroke="var(--pt-surface)"
                strokeWidth="2.5"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  dragSessionRef.current = {
                    vbTop,
                    vbBottom,
                    minY: Math.max(-1.5, Math.min(-0.6, y1)),
                    maxY: Math.min(2.5, Math.max(1.6, y1)),
                  }
                  setDragging('p1')
                }}
              />

              {/* Draggable Handle P2 */}
              <circle
                cx={p2x}
                cy={p2y}
                r={dragging === 'p2' ? 11 : 9}
                fill="var(--pt-accent-2)"
                stroke="var(--pt-surface)"
                strokeWidth="2.5"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  dragSessionRef.current = {
                    vbTop,
                    vbBottom,
                    minY: Math.max(-1.5, Math.min(-0.6, y2)),
                    maxY: Math.min(2.5, Math.max(1.6, y2)),
                  }
                  setDragging('p2')
                }}
              />

              <text x={PAD_X} y={vbBottom - 8} fontSize="10" fill="var(--pt-ink-muted)">
                TIME (0 → 1)
              </text>
              <text x={PAD_X} y={vbTop + 16} fontSize="10" fill="var(--pt-ink-muted)">
                PROGRESS (OVERSHOOT ZONE)
              </text>
            </svg>

            <div className="grid w-full max-w-[320px] grid-cols-4 gap-2">
              {(['x1', 'y1', 'x2', 'y2'] as const).map((label, idx) => (
                <ToolField key={label} label={label.toUpperCase()}>
                  <ToolInput
                    size="sm"
                    type="number"
                    step="0.01"
                    min={idx === 0 || idx === 2 ? 0 : -1.5}
                    max={idx === 0 || idx === 2 ? 1 : 2.5}
                    value={editingIdx === idx ? editingDraft : String(points[idx])}
                    onFocus={() => {
                      setEditingIdx(idx)
                      setEditingDraft(String(points[idx]))
                    }}
                    onChange={(e) => {
                      const raw = e.target.value
                      setEditingDraft(raw)
                      updateIndex(idx as 0 | 1 | 2 | 3, raw)
                    }}
                    onBlur={(e) => {
                      updateIndex(idx as 0 | 1 | 2 | 3, e.target.value)
                      setEditingIdx(null)
                    }}
                    className="pt-mono px-1.5 text-center text-xs"
                  />
                </ToolField>
              ))}
            </div>
          </div>

          {/* Right: Live Motion Tracks + Timing Controls + Easing Presets */}
          <div className="flex flex-col gap-3 lg:col-span-7">
            {/* Compact Timing & Comparison Controls */}
            <div className="grid items-end gap-3 sm:grid-cols-2">
              <ToolField label={`${copy.durationLabel}: ${durationMs}ms`}>
                <input
                  type="range"
                  min={150}
                  max={2000}
                  step={50}
                  value={durationMs}
                  onChange={(e) => setDurationMs(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.compareLabel}>
                <ToolSelect
                  size="sm"
                  value={compareId}
                  onChange={(e) => setCompareId(e.target.value)}
                  className="w-full"
                >
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            {/* Translate X Racing Track */}
            <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--pt-ink)]">{copy.trackSlide}</span>
                <div className="flex items-center gap-1.5">
                  <ToolBadge tone="accent">{copy.customCurve}</ToolBadge>
                  <ToolBadge tone="neutral">{copy.compareCurve}</ToolBadge>
                </div>
              </div>
              <div className="space-y-2">
                <div className="relative h-8 overflow-hidden rounded-full bg-[var(--pt-surface)] px-5 py-1">
                  <div
                    className="w-full"
                    style={{
                      transform: toggled ? 'translateX(calc(100% - 1.5rem))' : 'translateX(0)',
                      transition: `transform ${durationMs}ms ${cssFn}`,
                    }}
                  >
                    <div className="h-6 w-6 rounded-full bg-[var(--pt-accent)] shadow-sm" />
                  </div>
                </div>
                <div className="relative h-8 overflow-hidden rounded-full bg-[var(--pt-surface)] px-5 py-1">
                  <div
                    className="w-full"
                    style={{
                      transform: toggled ? 'translateX(calc(100% - 1.5rem))' : 'translateX(0)',
                      transition: `transform ${durationMs}ms ${compareCssFn}`,
                    }}
                  >
                    <div className="h-6 w-6 rounded-full bg-[var(--pt-ink-muted)]/70" />
                  </div>
                </div>
              </div>
            </div>

            {/* Scale / Rotate / Lift Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col items-center rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5">
                <span className="mb-2.5 text-xs text-[var(--pt-ink-muted)]">{copy.trackScale}</span>
                <div
                  className="h-9 w-9 rounded-xl bg-[var(--pt-accent)]"
                  style={{
                    transform: toggled ? 'scale(1.26)' : 'scale(0.84)',
                    transition: `transform ${durationMs}ms ${cssFn}`,
                  }}
                />
              </div>
              <div className="flex flex-col items-center rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5">
                <span className="mb-2.5 text-xs text-[var(--pt-ink-muted)]">
                  {copy.trackRotate}
                </span>
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--pt-accent-2)] text-white"
                  style={{
                    transform: toggled ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: `transform ${durationMs}ms ${cssFn}`,
                  }}
                >
                  <Spline className="h-4 w-4" />
                </div>
              </div>
              <div className="flex flex-col items-center rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5">
                <span className="mb-2.5 text-xs text-[var(--pt-ink-muted)]">
                  {copy.trackOpacity}
                </span>
                <div
                  className="h-9 w-9 rounded-xl border-2 border-[var(--pt-accent)] bg-[var(--pt-surface)]"
                  style={{
                    opacity: toggled ? 1 : 0.35,
                    transform: toggled ? 'translateY(-5px)' : 'translateY(5px)',
                    transition: `transform ${durationMs}ms ${cssFn}, opacity ${durationMs}ms ${cssFn}`,
                  }}
                />
              </div>
            </div>

            {/* Compact Easing Presets Strip */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {PRESETS.map((preset) => {
                const active = preset.points.every((v, i) => v === points[i])
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPoints([...preset.points])
                      setToggled((prev) => !prev)
                    }}
                    className={cn(
                      'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                    )}
                  >
                    {preset.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Drag Hint */}
      <p className="px-1 text-xs text-[var(--pt-ink-muted)]">{copy.editorHint}</p>

      {/* Below-the-Fold Export Code Panel */}
      <ToolPanel
        eyebrow="EXPORT"
        title={copy.codeTitle}
        actions={<CopyButton value={cssFn} label="Copy cubic-bezier()" />}
      >
        <CodeOutput value={codeSnippet} />
      </ToolPanel>
    </div>
  )
}
