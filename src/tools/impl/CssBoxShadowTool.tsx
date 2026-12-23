import { Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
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
    eyebrow: string
    title: string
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
    cssTitle: string
    tailwindTitle: string
  }
> = {
  en: {
    eyebrow: 'CSS Shadow Studio',
    title: 'Layered CSS Box Shadow Generator',
    addLayer: 'Add Layer',
    previewTitle: 'Live Preview',
    cardColor: 'Card Color',
    bgColor: 'Canvas Color',
    radius: 'Border Radius',
    layerTitle: (n) => `Layer ${n}`,
    offsetX: 'Offset X',
    offsetY: 'Offset Y',
    blur: 'Blur',
    spread: 'Spread',
    color: 'Color',
    opacity: 'Opacity',
    inset: 'Inset',
    cssTitle: 'CSS Rule',
    tailwindTitle: 'Tailwind Arbitrary Utility',
  },
  'zh-CN': {
    eyebrow: 'CSS 阴影工坊',
    title: 'CSS 多层阴影可视化生成器',
    addLayer: '添加阴影层',
    previewTitle: '实时效果预览',
    cardColor: '卡片底色',
    bgColor: '画布背景',
    radius: '圆角半径',
    layerTitle: (n) => `第 ${n} 层阴影`,
    offsetX: '水平偏移 X',
    offsetY: '垂直偏移 Y',
    blur: '模糊半径',
    spread: '扩散半径',
    color: '阴影颜色',
    opacity: '不透明度',
    inset: '内阴影 (inset)',
    cssTitle: 'CSS 代码',
    tailwindTitle: 'Tailwind CSS 写法',
  },
  ja: {
    eyebrow: 'CSS シャドウ工房',
    title: 'CSS マルチレイヤー Box Shadow 生成',
    addLayer: 'レイヤー追加',
    previewTitle: 'リアルタイムプレビュー',
    cardColor: 'カード色',
    bgColor: '背景色',
    radius: '角丸半径',
    layerTitle: (n) => `レイヤー ${n}`,
    offsetX: 'X オフセット',
    offsetY: 'Y オフセット',
    blur: 'ぼかし',
    spread: '広がり',
    color: '色',
    opacity: '不透明度',
    inset: '内側 (inset)',
    cssTitle: 'CSS コード',
    tailwindTitle: 'Tailwind クラス',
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
  const [cardBg, setCardBg] = useState('#ffffff')
  const [stageBg, setStageBg] = useState('#f1f5f9')
  const [radius, setRadius] = useState(16)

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
    setLayers((prev) => [
      ...prev,
      { id: nextId, x: 0, y: 10, blur: 20, spread: 0, color: '#0f172a', opacity: 0.12, inset: false, enabled: true },
    ])
    setNextId((n) => n + 1)
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => (
              <ToolButton
                key={preset.name}
                size="sm"
                variant="ghost"
                onClick={() => {
                  setLayers(preset.layers.map((l, idx) => ({ ...l, id: idx + 1 })))
                  setNextId(preset.layers.length + 1)
                }}
              >
                {preset.name}
              </ToolButton>
            ))}
            <ToolButton size="sm" variant="primary" onClick={addLayer}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addLayer}</span>
            </ToolButton>
          </div>
        }
      >
        <div
          className="flex min-h-[260px] items-center justify-center border border-[var(--pt-border)] p-8"
          style={{ backgroundColor: stageBg, borderRadius: 'var(--pt-radius-input)' }}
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

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToolField label={copy.cardColor}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={cardBg}
                onChange={(e) => setCardBg(e.target.value)}
                className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
              />
              <ToolInput value={cardBg} onChange={(e) => setCardBg(e.target.value)} className="pt-mono text-xs" />
            </div>
          </ToolField>
          <ToolField label={copy.bgColor}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={stageBg}
                onChange={(e) => setStageBg(e.target.value)}
                className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
              />
              <ToolInput value={stageBg} onChange={(e) => setStageBg(e.target.value)} className="pt-mono text-xs" />
            </div>
          </ToolField>
          <ToolField label={`${copy.radius} (${radius}px)`}>
            <input
              type="range"
              min={0}
              max={64}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>
      </ToolPanel>

      <div className="space-y-3">
        {layers.map((layer, index) => (
          <ToolPanel
            key={layer.id}
            title={copy.layerTitle(index + 1)}
            headingLevel="h3"
            actions={
              <div className="flex items-center gap-3">
                <ToolToggle
                  checked={layer.inset}
                  onChange={(v) => updateLayer(layer.id, { inset: v })}
                  label={copy.inset}
                />
                <ToolToggle
                  checked={layer.enabled}
                  onChange={(v) => updateLayer(layer.id, { enabled: v })}
                  label="ON"
                />
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setLayers((prev) => prev.filter((l) => l.id !== layer.id))}
                  disabled={layers.length <= 1}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            }
          >
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <ToolField label={`${copy.offsetX}: ${layer.x}px`}>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  value={layer.x}
                  onChange={(e) => updateLayer(layer.id, { x: Number(e.target.value) })}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={`${copy.offsetY}: ${layer.y}px`}>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  value={layer.y}
                  onChange={(e) => updateLayer(layer.id, { y: Number(e.target.value) })}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={`${copy.blur}: ${layer.blur}px`}>
                <input
                  type="range"
                  min={0}
                  max={120}
                  value={layer.blur}
                  onChange={(e) => updateLayer(layer.id, { blur: Number(e.target.value) })}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={`${copy.spread}: ${layer.spread}px`}>
                <input
                  type="range"
                  min={-40}
                  max={60}
                  value={layer.spread}
                  onChange={(e) => updateLayer(layer.id, { spread: Number(e.target.value) })}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={`${copy.opacity}: ${Math.round(layer.opacity * 100)}%`}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(layer.opacity * 100)}
                  onChange={(e) => updateLayer(layer.id, { opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={copy.color}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={layer.color}
                    onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                    className="h-8 w-10 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <span className="pt-mono text-xs">{layer.color}</span>
                </div>
              </ToolField>
            </div>
          </ToolPanel>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel eyebrow="CSS" title={copy.cssTitle}>
          <CodeOutput value={cssCode} />
        </ToolPanel>
        <ToolPanel eyebrow="Tailwind" title={copy.tailwindTitle}>
          <CodeOutput value={tailwindCode} />
        </ToolPanel>
      </div>
    </div>
  )
}
