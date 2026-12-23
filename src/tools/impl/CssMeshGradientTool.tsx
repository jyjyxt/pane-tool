import { Download, Plus, Shuffle, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'

interface MeshNode {
  id: string
  x: number // 0..100%
  y: number // 0..100%
  color: string
  radius: number // 25..95%
}

interface MeshPreset {
  id: string
  label: Record<LocaleId, string>
  base: string
  nodes: Omit<MeshNode, 'id'>[]
}

const PRESETS: MeshPreset[] = [
  {
    id: 'aurora',
    label: { en: 'Aurora Mint', 'zh-CN': '极光薄荷', ja: 'オーロラ' },
    base: '#0B1020',
    nodes: [
      { x: 18, y: 24, color: '#00D6A3', radius: 58 },
      { x: 78, y: 20, color: '#583BFF', radius: 64 },
      { x: 74, y: 78, color: '#FF4226', radius: 56 },
      { x: 24, y: 76, color: '#10A8CB', radius: 60 },
    ],
  },
  {
    id: 'peach',
    label: { en: 'Warm Peach', 'zh-CN': '暖桃日落', ja: 'サンセット' },
    base: '#FFF4EC',
    nodes: [
      { x: 20, y: 22, color: '#FF7A59', radius: 62 },
      { x: 82, y: 28, color: '#FFD166', radius: 58 },
      { x: 64, y: 80, color: '#F5326F', radius: 60 },
      { x: 18, y: 78, color: '#A78BFA', radius: 54 },
    ],
  },
  {
    id: 'obsidian',
    label: { en: 'Obsidian Neon', 'zh-CN': '曜石霓虹', ja: 'ネオン黒曜' },
    base: '#0B0B0C',
    nodes: [
      { x: 24, y: 30, color: '#F5326F', radius: 54 },
      { x: 76, y: 26, color: '#8457EA', radius: 60 },
      { x: 52, y: 82, color: '#10A8CB', radius: 58 },
    ],
  },
  {
    id: 'matcha',
    label: { en: 'Matcha Mist', 'zh-CN': '青岚抹茶', ja: '抹茶ミスト' },
    base: '#F2F5EE',
    nodes: [
      { x: 16, y: 20, color: '#84CC16', radius: 62 },
      { x: 82, y: 24, color: '#38BDF8', radius: 58 },
      { x: 68, y: 82, color: '#34D399', radius: 64 },
      { x: 24, y: 78, color: '#FDE047', radius: 52 },
    ],
  },
  {
    id: 'cyber',
    label: { en: 'Cobalt Bloom', 'zh-CN': '钴蓝深海', ja: 'コバルト' },
    base: '#09152B',
    nodes: [
      { x: 14, y: 24, color: '#2563EB', radius: 66 },
      { x: 84, y: 18, color: '#06B6D4', radius: 60 },
      { x: 70, y: 80, color: '#6366F1', radius: 62 },
      { x: 26, y: 84, color: '#EC4899', radius: 52 },
    ],
  },
]

const EXPORT_SIZES = [
  { id: '1920x1080', label: '1920 × 1080 (Full HD)', w: 1920, h: 1080 },
  { id: '2560x1440', label: '2560 × 1440 (2K QHD)', w: 2560, h: 1440 },
  { id: '1200x630', label: '1200 × 630 (OG Card)', w: 1200, h: 630 },
  { id: '1080x1080', label: '1080 × 1080 (Square)', w: 1080, h: 1080 },
  { id: '1080x1920', label: '1080 × 1920 (Portrait)', w: 1080, h: 1920 },
]

interface Copy {
  eyebrow: string
  title: string
  dragHint: string
  randomize: string
  addNode: string
  baseColor: string
  grainLabel: string
  showHandles: string
  exportSize: string
  exportPng: string
  exportSvg: string
  nodesTitle: string
  cssTitle: string
  presetsLabel: string
  radiusLabel: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    eyebrow: 'H-18 · Organic Fluid Mesh',
    title: 'Mesh Gradient Studio',
    dragHint: 'Drag color orbs directly on the canvas to sculpt the gradient flow',
    randomize: 'Randomize',
    addNode: 'Add Orb',
    baseColor: 'Base Color',
    grainLabel: 'Film Grain',
    showHandles: 'Show draggable handles',
    exportSize: 'Export Resolution',
    exportPng: 'Download PNG',
    exportSvg: 'Download SVG',
    nodesTitle: 'Color Stops',
    cssTitle: 'CSS Background Snippet',
    presetsLabel: 'Curated Presets',
    radiusLabel: 'Spread',
  },
  'zh-CN': {
    eyebrow: 'H-18 · 流体弥散背景',
    title: '弥散渐变工坊',
    dragHint: '在画布上直接拖拽光点位置，实时塑形流体渐变光影',
    randomize: '随机灵感',
    addNode: '添加光点',
    baseColor: '画布底色',
    grainLabel: '胶片噪点',
    showHandles: '显示可拖拽控制点',
    exportSize: '导出分辨率',
    exportPng: '导出高清 PNG',
    exportSvg: '导出矢量 SVG',
    nodesTitle: '弥散光点参数',
    cssTitle: 'CSS 背景代码',
    presetsLabel: '精选预设',
    radiusLabel: '扩散半径',
  },
  ja: {
    eyebrow: 'H-18 · メッシュグラデーション',
    title: 'メッシュグラデーション工房',
    dragHint: 'キャンバス上のカラーポイントをドラッグして自在に形を調整できます',
    randomize: 'ランダム生成',
    addNode: 'ポイント追加',
    baseColor: 'ベース色',
    grainLabel: 'ノイズ質感',
    showHandles: '操作ハンドルを表示',
    exportSize: '書き出し解像度',
    exportPng: 'PNG 書き出し',
    exportSvg: 'SVG 書き出し',
    nodesTitle: 'カラーポイント',
    cssTitle: 'CSS コード',
    presetsLabel: 'プリセット',
    radiusLabel: '広がり',
  },
}

function makeNodes(preset: MeshPreset): MeshNode[] {
  return preset.nodes.map((n, i) => ({ ...n, id: `n-${i}-${Date.now()}` }))
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100
  const ln = l / 100
  const a = sn * Math.min(ln, 1 - ln)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const c = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

function buildCssCode(base: string, nodes: MeshNode[]): string {
  const layers = nodes.map(
    (n) => `  radial-gradient(circle at ${Math.round(n.x)}% ${Math.round(n.y)}%, ${n.color} 0%, transparent ${n.radius}%)`,
  )
  return `background-color: ${base};\nbackground-image:\n${layers.join(',\n')};`
}

function buildMeshSvg(base: string, nodes: MeshNode[], w: number, h: number, grain: number): string {
  const blurStd = Math.round(Math.min(w, h) * 0.14)
  const circles = [...nodes]
    .reverse()
    .map((n) => {
      const cx = Math.round((n.x / 100) * w)
      const cy = Math.round((n.y / 100) * h)
      const r = Math.round(((n.radius / 100) * Math.max(w, h)) * 0.56)
      return `    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${n.color}"/>`
    })
    .join('\n')

  const grainFilter =
    grain > 0
      ? `    <filter id="pt-grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/></filter>`
      : ''
  const grainRect =
    grain > 0
      ? `  <rect width="100%" height="100%" filter="url(#pt-grain)" opacity="${(grain / 100 * 0.22).toFixed(3)}"/>`
      : ''

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    '  <defs>',
    `    <filter id="pt-mesh-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${blurStd}"/></filter>`,
    grainFilter,
    '  </defs>',
    `  <rect width="100%" height="100%" fill="${base}"/>`,
    '  <g filter="url(#pt-mesh-blur)">',
    circles,
    '  </g>',
    grainRect,
    '</svg>',
  ]
    .filter(Boolean)
    .join('\n')
}

export function CssMeshGradientTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)

  const [baseColor, setBaseColor] = useState(PRESETS[0].base)
  const [nodes, setNodes] = useState<MeshNode[]>(() => makeNodes(PRESETS[0]))
  const [grain, setGrain] = useState(14)
  const [showHandles, setShowHandles] = useState(true)
  const [sizeId, setSizeId] = useState(EXPORT_SIZES[0].id)

  const exportSize = useMemo(
    () => EXPORT_SIZES.find((s) => s.id === sizeId) ?? EXPORT_SIZES[0],
    [sizeId],
  )

  const cssCode = useMemo(() => buildCssCode(baseColor, nodes), [baseColor, nodes])

  const backgroundImage = useMemo(
    () =>
      nodes
        .map((n) => `radial-gradient(circle at ${n.x.toFixed(1)}% ${n.y.toFixed(1)}%, ${n.color} 0%, transparent ${n.radius}%)`)
        .join(', '),
    [nodes],
  )

  const applyPreset = (preset: MeshPreset) => {
    setBaseColor(preset.base)
    setNodes(makeNodes(preset))
  }

  const handleRandomize = () => {
    const buf = new Uint32Array(12)
    crypto.getRandomValues(buf)
    const rand = (i: number) => buf[i % buf.length] / 0x100000000
    const dark = rand(0) > 0.42
    const baseHue = Math.floor(rand(1) * 360)
    setBaseColor(hslToHex(baseHue, dark ? 35 : 30, dark ? 8 : 95))
    const count = 4
    const next: MeshNode[] = Array.from({ length: count }, (_, idx) => {
      const hue = (baseHue + idx * 58 + Math.floor(rand(idx + 2) * 36)) % 360
      return {
        id: `rnd-${idx}-${Date.now()}`,
        x: Math.round(12 + rand(idx + 4) * 76),
        y: Math.round(12 + rand(idx + 7) * 76),
        color: hslToHex(hue, 76 + Math.floor(rand(idx + 3) * 18), dark ? 54 : 62),
        radius: Math.round(52 + rand(idx + 5) * 20),
      }
    })
    setNodes(next)
  }

  const addNode = () => {
    if (nodes.length >= 7) return
    const buf = new Uint32Array(3)
    crypto.getRandomValues(buf)
    const hue = buf[0] % 360
    setNodes((prev) => [
      ...prev,
      {
        id: `add-${Date.now()}`,
        x: 20 + (buf[1] % 60),
        y: 20 + (buf[2] % 60),
        color: hslToHex(hue, 84, 58),
        radius: 56,
      },
    ])
  }

  const updateNode = (id: string, patch: Partial<MeshNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)))
  }

  const removeNode = (id: string) => {
    setNodes((prev) => (prev.length <= 2 ? prev : prev.filter((n) => n.id !== id)))
  }

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !stageRef.current) return
    const rect = stageRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
    updateNode(draggingId, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })
  }

  const handleExportSvg = () => {
    const svg = buildMeshSvg(baseColor, nodes, exportSize.w, exportSize.h, grain)
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `panetool-mesh-${exportSize.id}.svg`)
  }

  const handleExportPng = () => {
    const canvas = document.createElement('canvas')
    canvas.width = exportSize.w
    canvas.height = exportSize.h
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = baseColor
    ctx.fillRect(0, 0, exportSize.w, exportSize.h)

    for (const n of [...nodes].reverse()) {
      const cx = (n.x / 100) * exportSize.w
      const cy = (n.y / 100) * exportSize.h
      const farthestCorner = Math.hypot(
        Math.max(cx, exportSize.w - cx),
        Math.max(cy, exportSize.h - cy),
      )
      const r = Math.max(1, (n.radius / 100) * farthestCorner)
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      grad.addColorStop(0, n.color)
      grad.addColorStop(1, `${n.color}00`)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, exportSize.w, exportSize.h)
    }

    if (grain > 0) {
      const imgData = ctx.getImageData(0, 0, exportSize.w, exportSize.h)
      const data = imgData.data
      const amp = (grain / 100) * 32
      let seed = 1337
      for (let i = 0; i < data.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0
        const delta = ((seed >>> 24) / 255 - 0.5) * amp
        data[i] = Math.max(0, Math.min(255, data[i] + delta))
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + delta))
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + delta))
      }
      ctx.putImageData(imgData, 0, 0)
    }

    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `panetool-mesh-${exportSize.id}.png`)
    }, 'image/png')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,1fr)]">
        {/* Interactive Mesh Stage */}
        <ToolPanel
          eyebrow={copy.eyebrow}
          title={copy.title}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton variant="secondary" size="sm" onClick={handleRandomize}>
                <Shuffle className="h-3.5 w-3.5" />
                <span>{copy.randomize}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={addNode} disabled={nodes.length >= 7}>
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addNode}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-4">
            <div
              ref={stageRef}
              onPointerMove={handleStagePointerMove}
              onPointerUp={() => setDraggingId(null)}
              onPointerCancel={() => setDraggingId(null)}
              className="relative aspect-[16/10] w-full touch-none overflow-hidden border border-[var(--pt-border)] select-none"
              style={{
                borderRadius: 'var(--pt-radius-card)',
                backgroundColor: baseColor,
                backgroundImage,
              }}
            >
              {grain > 0 && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    opacity: (grain / 100) * 0.24,
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
                  }}
                />
              )}
              {showHandles &&
                nodes.map((node, idx) => (
                  <button
                    key={node.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId)
                      setDraggingId(node.id)
                    }}
                    className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white text-[0.75rem] font-bold text-white shadow-md active:cursor-grabbing"
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      backgroundColor: node.color,
                    }}
                    aria-label={`Orb ${idx + 1}`}
                  >
                    {idx + 1}
                  </button>
                ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
              <span>{copy.dragHint}</span>
              <label className="flex cursor-pointer items-center gap-2 text-[var(--pt-ink-soft)]">
                <input
                  type="checkbox"
                  checked={showHandles}
                  onChange={(e) => setShowHandles(e.target.checked)}
                />
                <span>{copy.showHandles}</span>
              </label>
            </div>

            <ToolField label={copy.presetsLabel}>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="pt-tab inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs"
                  >
                    <span
                      className="inline-block h-3 w-3 rounded-full border border-white/50"
                      style={{
                        background: `linear-gradient(135deg, ${preset.nodes[0].color}, ${preset.nodes[1].color})`,
                      }}
                    />
                    <span>{preset.label[locale]}</span>
                  </button>
                ))}
              </div>
            </ToolField>
          </div>
        </ToolPanel>

        {/* Controls */}
        <div className="space-y-4">
          <ToolPanel title={copy.nodesTitle}>
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.baseColor}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={baseColor}
                      onChange={(e) => setBaseColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <span className="pt-mono text-xs text-[var(--pt-ink-soft)] uppercase">{baseColor}</span>
                  </div>
                </ToolField>
                <ToolField label={`${copy.grainLabel}: ${grain}%`}>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={2}
                    value={grain}
                    onChange={(e) => setGrain(Number(e.target.value))}
                    className="mt-2 w-full"
                  />
                </ToolField>
              </div>

              <div className="space-y-2">
                {nodes.map((node, idx) => (
                  <div
                    key={node.id}
                    className="flex items-center gap-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                      #{idx + 1}
                    </span>
                    <input
                      type="color"
                      value={node.color}
                      onChange={(e) => updateNode(node.id, { color: e.target.value })}
                      className="h-6 w-8 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-[0.75rem] text-[var(--pt-ink-muted)]">
                        <span>{copy.radiusLabel}</span>
                        <span className="pt-mono">
                          {Math.round(node.x)}%, {Math.round(node.y)}% · {node.radius}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={28}
                        max={92}
                        step={1}
                        value={node.radius}
                        onChange={(e) => updateNode(node.id, { radius: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeNode(node.id)}
                      disabled={nodes.length <= 2}
                      className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)] disabled:opacity-35"
                      aria-label="Remove orb"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <ToolField label={copy.exportSize}>
                <ToolSelect value={sizeId} onChange={(e) => setSizeId(e.target.value)}>
                  {EXPORT_SIZES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <div className="grid grid-cols-2 gap-2">
                <ToolButton variant="primary" size="sm" onClick={handleExportPng}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportPng}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleExportSvg}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportSvg}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        </div>
      </div>

      <ToolPanel title={copy.cssTitle} actions={<CopyButton value={cssCode} />}>
        <CodeOutput value={cssCode} />
      </ToolPanel>
    </div>
  )
}
