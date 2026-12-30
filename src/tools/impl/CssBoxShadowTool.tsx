import { Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface ShadowLayer {
  id: number
  x: number
  y: number
  blur: number
  spread: number
  color: string
  opacity: number
  inset: boolean
  enabled: boolean
}

type CodeTab = 'css' | 'tailwind'

const PRESETS: Array<{ name: string; layers: Omit<ShadowLayer, 'id'>[] }> = [
  {
    name: 'Soft Elevation',
    layers: [
      { x: 0, y: 2, blur: 4, spread: -1, color: '#0f172a', opacity: 0.06, inset: false, enabled: true },
      { x: 0, y: 12, blur: 28, spread: -4, color: '#0f172a', opacity: 0.14, inset: false, enabled: true },
      { x: 0, y: 28, blur: 50, spread: -12, color: '#0f172a', opacity: 0.18, inset: false, enabled: true },
    ],
  },
  {
    name: 'Brutalist Print',
    layers: [
      { x: 6, y: 6, blur: 0, spread: 0, color: '#18181b', opacity: 1, inset: false, enabled: true },
    ],
  },
  {
    name: 'Ambient Glow',
    layers: [
      { x: 0, y: 0, blur: 24, spread: 2, color: '#3b82f6', opacity: 0.45, inset: false, enabled: true },
      { x: 0, y: 8, blur: 32, spread: -4, color: '#8b5cf6', opacity: 0.35, inset: false, enabled: true },
    ],
  },
  {
    name: 'Inset Pressed',
    layers: [
      { x: 0, y: 3, blur: 8, spread: 0, color: '#0f172a', opacity: 0.22, inset: true, enabled: true },
      { x: 0, y: -2, blur: 4, spread: 0, color: '#ffffff', opacity: 0.6, inset: true, enabled: true },
    ],
  },
]

const COPY: Record<
  LocaleId,
  {
    addLayer: string
    previewTitle: string
    cardColor: string
    bgColor: string
    radius: string
    layerTitle: (n: number) => string
    offsetX: string
    offsetY: string
    blur: string
    spread: string
    color: string
    opacity: string
    inset: string
    cssTab: string
    tailwindTab: string
  }
> = {
  en: {
    addLayer: 'Add Layer',
    previewTitle: 'Live Preview',
    cardColor: 'Card',
    bgColor: 'Canvas',
    radius: 'Radius',
    layerTitle: (n) => `Layer ${n}`,
    offsetX: 'Offset X',
    offsetY: 'Offset Y',
    blur: 'Blur',
    spread: 'Spread',
    color: 'Color',
    opacity: 'Opacity',
    inset: 'Inset',
    cssTab: 'CSS',
    tailwindTab: 'Tailwind',
  },
  'zh-CN': {
    addLayer: '添加阴影层',
    previewTitle: '实时效果预览',
    cardColor: '卡片底色',
    bgColor: '画布背景',
    radius: '圆角半径',
    layerTitle: (n) => `第 ${n} 层`,
    offsetX: '水平偏移 X',
    offsetY: '垂直偏移 Y',
    blur: '模糊半径',
    spread: '扩散半径',
    color: '阴影颜色',
    opacity: '不透明度',
    inset: '内阴影',
    cssTab: 'CSS',
    tailwindTab: 'Tailwind',
  },
  ja: {
    addLayer: 'レイヤー追加',
    previewTitle: 'プレビュー',
    cardColor: 'カード色',
    bgColor: '背景色',
    radius: '角丸',
    layerTitle: (n) => `レイヤー ${n}`,
    offsetX: 'X オフセット',
    offsetY: 'Y オフセット',
    blur: 'ぼかし',
    spread: '広がり',
    color: '色',
    opacity: '不透明度',
    inset: '内側',
    cssTab: 'CSS',
    tailwindTab: 'Tailwind',
  },
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const r = Number.parseInt(full.slice(0, 2), 16) || 0
  const g = Number.parseInt(full.slice(2, 4), 16) || 0
  const b = Number.parseInt(full.slice(4, 6), 16) || 0
  const a = Number(opacity.toFixed(2))
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

export function CssBoxShadowTool() {
  const copy = useLocalizedCopy(COPY)
  const [nextId, setNextId] = useState(4)
  const [layers, setLayers] = useState<ShadowLayer[]>(() =>
    PRESETS[0].layers.map((l, idx) => ({ ...l, id: idx + 1 })),
  )
  const [activeLayerId, setActiveLayerId] = useState(1)
  const [codeTab, setCodeTab] = useState<CodeTab>('css')
  const [cardBg, setCardBg] = useState('#ffffff')
  const [stageBg, setStageBg] = useState('#f1f5f9')
  const [radius, setRadius] = useState(16)

  const activeLayerIndex = useMemo(() => {
    const idx = layers.findIndex((l) => l.id === activeLayerId)
    return idx >= 0 ? idx : 0
  }, [layers, activeLayerId])

  const activeLayer = layers[activeLayerIndex] ?? layers[0]

  const shadowValue = useMemo(() => {
    const active = layers.filter((l) => l.enabled)
    if (active.length === 0) return 'none'
    return active
      .map(
        (l) =>
          `${l.inset ? 'inset ' : ''}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${hexToRgba(l.color, l.opacity)}`,
      )
      .join(',\n  ')
  }, [layers])

  const cssCode = `box-shadow: ${shadowValue};`
  const tailwindCode =
    shadowValue === 'none'
      ? 'shadow-none'
      : `shadow-[${shadowValue.replace(/,\n\s*/g, ',').replace(/\s+/g, '_')}]`

  const updateLayer = (id: number, patch: Partial<ShadowLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const addLayer = () => {
    const id = nextId
    setLayers((prev) => [
      ...prev,
      { id, x: 0, y: 10, blur: 20, spread: 0, color: '#0f172a', opacity: 0.12, inset: false, enabled: true },
    ])
    setActiveLayerId(id)
    setNextId((n) => n + 1)
  }

  const removeLayer = (id: number) => {
    if (layers.length <= 1) return
    const next = layers.filter((l) => l.id !== id)
    setLayers(next)
    if (activeLayerId === id && next[0]) {
      setActiveLayerId(next[0].id)
    }
  }

  const activeCode = codeTab === 'css' ? cssCode : tailwindCode

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-row studio top bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => (
              <ToolButton
                key={preset.name}
                size="sm"
                variant="secondary"
                onClick={() => {
                  const next = preset.layers.map((l, idx) => ({ ...l, id: idx + 1 }))
                  setLayers(next)
                  setActiveLayerId(1)
                  setNextId(next.length + 1)
                }}
              >
                {preset.name}
              </ToolButton>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="secondary" onClick={addLayer}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addLayer}</span>
            </ToolButton>
            <CopyButton value={cssCode} label={copy.cssTab} />
          </div>
        </div>

        {/* Main 2-column studio grid */}
        <div className="grid gap-5 lg:my-auto lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,1fr)] lg:items-center">
          {/* Preview Stage + Compact Code Strip */}
          <div className="space-y-3">
            <div
              className="flex h-[clamp(240px,calc(100svh-24rem),420px)] items-center justify-center border border-[var(--pt-border)] p-8"
              style={{ backgroundColor: stageBg, borderRadius: 'var(--pt-radius-card)' }}
            >
              <div
                className="flex h-36 w-56 items-center justify-center border border-black/5 pt-mono text-xs font-bold text-slate-700 transition-all"
                style={{
                  backgroundColor: cardBg,
                  borderRadius: `${radius}px`,
                  boxShadow: shadowValue.replace(/\n\s*/g, ' '),
                }}
              >
                {copy.previewTitle}
              </div>
            </div>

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
                className="max-h-28 overflow-y-auto whitespace-pre"
              />
            </div>
          </div>

          {/* Controls Inspector */}
          <div className="space-y-4">
            {/* Layer selector tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {layers.map((layer, index) => {
                const isSelected = layer.id === activeLayer.id
                return (
                  <ToolButton
                    key={layer.id}
                    size="sm"
                    variant={isSelected ? 'primary' : 'secondary'}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={!layer.enabled ? 'opacity-55' : undefined}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white/60"
                      style={{ backgroundColor: layer.color }}
                    />
                    <span>{copy.layerTitle(index + 1)}</span>
                  </ToolButton>
                )
              })}
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={addLayer}
                aria-label={copy.addLayer}
                className="px-2"
              >
                <Plus className="h-3.5 w-3.5" />
              </ToolButton>
            </div>

            {/* Active layer controls */}
            {activeLayer && (
              <div
                className="space-y-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
                  <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    {copy.layerTitle(activeLayerIndex + 1)}
                  </span>
                  <div className="flex items-center gap-3">
                    <ToolToggle
                      checked={activeLayer.inset}
                      onChange={(v) => updateLayer(activeLayer.id, { inset: v })}
                      label={copy.inset}
                    />
                    <ToolToggle
                      checked={activeLayer.enabled}
                      onChange={(v) => updateLayer(activeLayer.id, { enabled: v })}
                      label="ON"
                    />
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => removeLayer(activeLayer.id)}
                      disabled={layers.length <= 1}
                      className="px-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={`${copy.offsetX}: ${activeLayer.x}px`}>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={activeLayer.x}
                      onChange={(e) => updateLayer(activeLayer.id, { x: Number(e.target.value) })}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.offsetY}: ${activeLayer.y}px`}>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={activeLayer.y}
                      onChange={(e) => updateLayer(activeLayer.id, { y: Number(e.target.value) })}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.blur}: ${activeLayer.blur}px`}>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={activeLayer.blur}
                      onChange={(e) => updateLayer(activeLayer.id, { blur: Number(e.target.value) })}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.spread}: ${activeLayer.spread}px`}>
                    <input
                      type="range"
                      min={-40}
                      max={60}
                      value={activeLayer.spread}
                      onChange={(e) => updateLayer(activeLayer.id, { spread: Number(e.target.value) })}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${copy.opacity}: ${Math.round(activeLayer.opacity * 100)}%`}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(activeLayer.opacity * 100)}
                      onChange={(e) =>
                        updateLayer(activeLayer.id, { opacity: Number(e.target.value) / 100 })
                      }
                      className="mt-1.5 w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={copy.color}>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={activeLayer.color}
                        onChange={(e) => updateLayer(activeLayer.id, { color: e.target.value })}
                        className="h-8 w-10 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                      <ToolInput
                        size="sm"
                        value={activeLayer.color}
                        onChange={(e) => updateLayer(activeLayer.id, { color: e.target.value })}
                        className="w-full pt-mono text-xs"
                      />
                    </div>
                  </ToolField>
                </div>
              </div>
            )}

            {/* Surface controls */}
            <div className="grid grid-cols-2 gap-3 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-3">
              <ToolField label={copy.cardColor}>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={cardBg}
                    onChange={(e) => setCardBg(e.target.value)}
                    className="h-8 w-9 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <ToolInput
                    size="sm"
                    value={cardBg}
                    onChange={(e) => setCardBg(e.target.value)}
                    className="w-full pt-mono text-xs"
                  />
                </div>
              </ToolField>
              <ToolField label={copy.bgColor}>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={stageBg}
                    onChange={(e) => setStageBg(e.target.value)}
                    className="h-8 w-9 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <ToolInput
                    size="sm"
                    value={stageBg}
                    onChange={(e) => setStageBg(e.target.value)}
                    className="w-full pt-mono text-xs"
                  />
                </div>
              </ToolField>
              <ToolField label={`${copy.radius}: ${radius}px`} className="col-span-2 sm:col-span-1">
                <input
                  type="range"
                  min={0}
                  max={64}
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
