import { Download, Plus, Shuffle, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'

interface ColorStop {
  id: number
  color: string
  pos: number
}

type GradientType = 'linear' | 'radial' | 'conic'

const PRESETS: Array<{ name: string; type: GradientType; angle: number; stops: Array<[string, number]> }> = [
  { name: 'Indigo Sunset', type: 'linear', angle: 135, stops: [['#1e3a8a', 0], ['#7c3aed', 50], ['#f43f5e', 100]] },
  { name: 'Ukiyo-e Wave', type: 'linear', angle: 120, stops: [['#0f172a', 0], ['#1d4ed8', 48], ['#38bdf8', 100]] },
  { name: 'Peach Glow', type: 'radial', angle: 0, stops: [['#fef08a', 0], ['#fb923c', 55], ['#e11d48', 100]] },
  { name: 'Emerald Mint', type: 'linear', angle: 145, stops: [['#064e3b', 0], ['#10b981', 55], ['#a7f3d0', 100]] },
  { name: 'Prism Conic', type: 'conic', angle: 45, stops: [['#f43f5e', 0], ['#f59e0b', 25], ['#10b981', 50], ['#3b82f6', 75], ['#f43f5e', 100]] },
]

const COPY: Record<
  LocaleId,
  {
    typeLabel: string
    typeLinear: string
    typeRadial: string
    typeConic: string
    angleLabel: string
    addStop: string
    randomBtn: string
    downloadPng: string
    stopsTitle: string
    copyCss: string
  }
> = {
  en: {
    typeLabel: 'Gradient Type',
    typeLinear: 'Linear',
    typeRadial: 'Radial',
    typeConic: 'Conic',
    angleLabel: 'Angle',
    addStop: 'Add Stop',
    randomBtn: 'Randomize',
    downloadPng: 'PNG (1920×1080)',
    stopsTitle: 'Color Stops',
    copyCss: 'Copy CSS',
  },
  'zh-CN': {
    typeLabel: '渐变类型',
    typeLinear: '线性 Linear',
    typeRadial: '径向 Radial',
    typeConic: '锥形 Conic',
    angleLabel: '角度',
    addStop: '添加色标',
    randomBtn: '随机灵感',
    downloadPng: '导出 PNG',
    stopsTitle: '颜色节点',
    copyCss: '复制 CSS',
  },
  ja: {
    typeLabel: '種類',
    typeLinear: '線形 Linear',
    typeRadial: '放射 Radial',
    typeConic: '円錐 Conic',
    angleLabel: '角度',
    addStop: '色を追加',
    randomBtn: 'ランダム',
    downloadPng: 'PNG 保存',
    stopsTitle: 'カラーストップ',
    copyCss: 'CSS コピー',
  },
}

function randomHex(): string {
  const n = Math.floor(Math.random() * 0xffffff)
  return `#${n.toString(16).padStart(6, '0')}`
}

function normalizeCanvasColor(raw: string): string {
  const trimmed = raw.trim()
  if (/^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
    return `#${trimmed}`
  }
  return trimmed
}

export function CssGradientTool() {
  const copy = useLocalizedCopy(COPY)
  const [type, setType] = useState<GradientType>('linear')
  const [angle, setAngle] = useState(135)
  const [nextId, setNextId] = useState(4)
  const [stops, setStops] = useState<ColorStop[]>([
    { id: 1, color: '#1e3a8a', pos: 0 },
    { id: 2, color: '#7c3aed', pos: 50 },
    { id: 3, color: '#f43f5e', pos: 100 },
  ])

  const sortedStops = useMemo(() => [...stops].sort((a, b) => a.pos - b.pos), [stops])

  const gradientExpr = useMemo(() => {
    const stopsStr = sortedStops.map((s) => `${s.color} ${s.pos}%`).join(', ')
    if (type === 'radial') return `radial-gradient(circle at center, ${stopsStr})`
    if (type === 'conic') return `conic-gradient(from ${angle}deg at center, ${stopsStr})`
    return `linear-gradient(${angle}deg, ${stopsStr})`
  }, [type, angle, sortedStops])

  const cssCode = `background: ${sortedStops[0]?.color ?? '#000000'};\nbackground: ${gradientExpr};`

  const handleRandom = () => {
    setAngle(Math.floor(Math.random() * 360))
    setStops([
      { id: nextId, color: randomHex(), pos: 0 },
      { id: nextId + 1, color: randomHex(), pos: 50 },
      { id: nextId + 2, color: randomHex(), pos: 100 },
    ])
    setNextId((n) => n + 3)
  }

  const handleDownloadPng = () => {
    const w = 1920
    const h = 1080
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let grad: CanvasGradient
    if (type === 'radial') {
      grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w / 2, h / 2))
    } else if (type === 'conic' && typeof ctx.createConicGradient === 'function') {
      grad = ctx.createConicGradient(((angle - 90) * Math.PI) / 180, w / 2, h / 2)
    } else {
      const rad = ((angle - 90) * Math.PI) / 180
      const len = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))
      const dx = (Math.cos(rad) * len) / 2
      const dy = (Math.sin(rad) * len) / 2
      grad = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy)
    }

    for (const s of sortedStops) {
      const offset = Number.isFinite(s.pos) ? Math.max(0, Math.min(1, s.pos / 100)) : 0
      const color = normalizeCanvasColor(s.color)
      try {
        grad.addColorStop(offset, color || '#000000')
      } catch {
        grad.addColorStop(offset, '#000000')
      }
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `panetool-gradient-${type}.png`)
    }, 'image/png')
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-row studio top bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <ToolButton
                key={p.name}
                size="sm"
                variant="secondary"
                onClick={() => {
                  setType(p.type)
                  setAngle(p.angle)
                  setStops(p.stops.map(([color, pos], idx) => ({ id: idx + 1, color, pos })))
                  setNextId(p.stops.length + 1)
                }}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-white/50"
                  style={{
                    background: `linear-gradient(135deg, ${p.stops[0][0]}, ${p.stops[p.stops.length - 1][0]})`,
                  }}
                />
                <span>{p.name}</span>
              </ToolButton>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="secondary" onClick={handleRandom}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.randomBtn}</span>
            </ToolButton>
            <CopyButton value={cssCode} label={copy.copyCss} />
            <ToolButton size="sm" variant="primary" onClick={handleDownloadPng}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadPng}</span>
            </ToolButton>
          </div>
        </div>

        {/* Main 2-column studio grid */}
        <div className="grid gap-5 lg:my-auto lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,1fr)] lg:items-center">
          {/* Preview Stage + Compact CSS Strip */}
          <div className="space-y-3">
            <div
              className="h-[clamp(240px,calc(100svh-23rem),440px)] w-full border border-[var(--pt-border)]"
              style={{ background: gradientExpr, borderRadius: 'var(--pt-radius-card)' }}
            />
            <CodeOutput value={cssCode} className="max-h-24 overflow-y-auto whitespace-pre" />
          </div>

          {/* Controls Inspector */}
          <div className="space-y-4">
            <ToolField label={copy.typeLabel}>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['linear', copy.typeLinear],
                    ['radial', copy.typeRadial],
                    ['conic', copy.typeConic],
                  ] as Array<[GradientType, string]>
                ).map(([id, label]) => (
                  <ToolButton
                    key={id}
                    size="sm"
                    variant={type === id ? 'primary' : 'secondary'}
                    onClick={() => setType(id)}
                  >
                    {label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={`${copy.angleLabel}: ${angle}°`}>
              <input
                type="range"
                min={0}
                max={360}
                value={angle}
                disabled={type === 'radial'}
                onChange={(e) => setAngle(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)] disabled:opacity-40"
              />
            </ToolField>

            <ToolField
              label={copy.stopsTitle}
              actions={
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStops((prev) => [...prev, { id: nextId, color: randomHex(), pos: 50 }])
                    setNextId((n) => n + 1)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addStop}</span>
                </ToolButton>
              }
            >
              <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                {stops.map((stop) => (
                  <div
                    key={stop.id}
                    className="flex items-center gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <input
                      type="color"
                      value={stop.color}
                      onChange={(e) =>
                        setStops((prev) =>
                          prev.map((s) => (s.id === stop.id ? { ...s, color: e.target.value } : s)),
                        )
                      }
                      className="h-7 w-9 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <ToolInput
                      size="sm"
                      value={stop.color}
                      onChange={(e) =>
                        setStops((prev) =>
                          prev.map((s) => (s.id === stop.id ? { ...s, color: e.target.value } : s)),
                        )
                      }
                      className="w-24 pt-mono text-xs"
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={stop.pos}
                      onChange={(e) =>
                        setStops((prev) =>
                          prev.map((s) =>
                            s.id === stop.id ? { ...s, pos: Number(e.target.value) } : s,
                          ),
                        )
                      }
                      className="min-w-[80px] flex-1 accent-[var(--pt-accent)]"
                    />
                    <span className="w-9 text-right pt-mono text-xs tabular-nums">{stop.pos}%</span>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      disabled={stops.length <= 2}
                      onClick={() => setStops((prev) => prev.filter((s) => s.id !== stop.id))}
                      className="px-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                ))}
              </div>
            </ToolField>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
