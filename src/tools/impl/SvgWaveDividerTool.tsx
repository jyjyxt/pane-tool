import { Download, Shuffle } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ShapeKind = 'wave' | 'layered-peaks' | 'arc' | 'tilt'
type ExportTab = 'svg' | 'css' | 'jsx'

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function buildWavePath(
  width: number,
  height: number,
  segments: number,
  amplitude: number,
  baseRatio: number,
  seed: number,
  shape: ShapeKind,
  flipY: boolean,
): string {
  const rand = seededRandom(seed)
  const yBase = height * baseRatio
  const closeY = flipY ? 0 : height

  if (shape === 'tilt') {
    const yLeft = Math.round(height * (0.2 + rand() * 0.45))
    const yRight = Math.round(height * (0.55 + rand() * 0.35))
    return `M 0 ${yLeft} L ${width} ${yRight} L ${width} ${closeY} L 0 ${closeY} Z`
  }

  if (shape === 'arc') {
    const midY = Math.round(
      flipY
        ? Math.min(height - 10, yBase + amplitude * 0.9)
        : Math.max(10, yBase - amplitude * 0.9),
    )
    const edgeY = Math.round(flipY ? height * 0.25 : height * 0.78)
    return `M 0 ${edgeY} Q ${width / 2} ${midY} ${width} ${edgeY} L ${width} ${closeY} L 0 ${closeY} Z`
  }

  const step = width / segments
  const pts: Array<{ x: number; y: number }> = []
  for (let i = 0; i <= segments; i++) {
    const x = Math.round(i * step)
    const offset = (rand() * 2 - 1) * amplitude
    const y = Math.round(Math.min(height - 8, Math.max(8, yBase + offset)))
    pts.push({ x, y })
  }

  if (shape === 'layered-peaks') {
    const segs = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
    return `${segs} L ${width} ${closeY} L 0 ${closeY} Z`
  }

  // Smooth cubic wave via midpoint quadratic chaining
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const curr = pts[i]
    const next = pts[i + 1]
    const cx = Math.round((curr.x + next.x) / 2)
    const cy = Math.round((curr.y + next.y) / 2)
    d += ` Q ${curr.x} ${curr.y}, ${cx} ${cy}`
  }
  const last = pts[pts.length - 1]
  d += ` T ${last.x} ${last.y} L ${width} ${closeY} L 0 ${closeY} Z`
  return d
}

const COLOR_PRESETS = [
  { label: 'Rose → Violet', from: '#F5326F', to: '#8457EA', bg: '#0B0B0C' },
  { label: 'Cyan → Indigo', from: '#10A8CB', to: '#4F46E5', bg: '#0F172A' },
  { label: 'Sunset Coral', from: '#FB7185', to: '#F59E0B', bg: '#1C1917' },
  { label: 'Emerald Mint', from: '#10B981', to: '#06B6D4', bg: '#052E16' },
  { label: 'Paper Light', from: '#18181B', to: '#52525B', bg: '#F4F4F1' },
]

const SHAPE_OPTIONS: readonly ShapeKind[] = ['wave', 'layered-peaks', 'arc', 'tilt']

const COPY: Record<
  LocaleId,
  {
    shapeLabels: Record<ShapeKind, string>
    layersLabel: string
    complexityLabel: string
    amplitudeLabel: string
    heightLabel: string
    colorFrom: string
    colorTo: string
    bgColor: string
    useGradient: string
    flipY: string
    randomize: string
    exportTitle: string
    downloadSvg: string
    copySvg: string
    palettes: string
  }
> = {
  en: {
    shapeLabels: {
      wave: 'Wave',
      'layered-peaks': 'Peaks',
      arc: 'Arc',
      tilt: 'Tilt',
    },
    layersLabel: 'Layers',
    complexityLabel: 'Complexity',
    amplitudeLabel: 'Amplitude',
    heightLabel: 'Height (px)',
    colorFrom: 'Start Color',
    colorTo: 'Gradient End',
    bgColor: 'Backdrop',
    useGradient: 'Linear Gradient',
    flipY: 'Flip Vertically',
    randomize: 'Randomize',
    exportTitle: 'Export SVG / CSS / React JSX',
    downloadSvg: 'Download .svg',
    copySvg: 'Copy SVG',
    palettes: 'Palettes',
  },
  'zh-CN': {
    shapeLabels: {
      wave: '有机波浪',
      'layered-peaks': '多层山峰',
      arc: '柔和弧线',
      tilt: '现代斜切',
    },
    layersLabel: '叠加层数',
    complexityLabel: '波峰密度',
    amplitudeLabel: '波浪振幅',
    heightLabel: '画布高度 (px)',
    colorFrom: '主色 / 起色',
    colorTo: '渐变终色',
    bgColor: '预览背景',
    useGradient: '线性渐变',
    flipY: '垂直翻转',
    randomize: '随机换一组',
    exportTitle: '导出 SVG / CSS 背景 / React JSX',
    downloadSvg: '下载 .svg',
    copySvg: '复制 SVG',
    palettes: '配色',
  },
  ja: {
    shapeLabels: {
      wave: 'ウェーブ',
      'layered-peaks': '山脈ピーク',
      arc: 'アーチ',
      tilt: 'ティルト',
    },
    layersLabel: 'レイヤー数',
    complexityLabel: '波の数',
    amplitudeLabel: '振幅',
    heightLabel: '高さ (px)',
    colorFrom: '開始色',
    colorTo: '終了色',
    bgColor: '背景色',
    useGradient: 'グラデーション',
    flipY: '上下反転',
    randomize: 'ランダム',
    exportTitle: 'SVG / CSS / JSX エクスポート',
    downloadSvg: '.svg 保存',
    copySvg: 'SVG コピー',
    palettes: '配色',
  },
}

export function SvgWaveDividerTool() {
  const copy = useLocalizedCopy(COPY)
  const [shape, setShape] = useState<ShapeKind>('wave')
  const [layers, setLayers] = useState(3)
  const [segments, setSegments] = useState(6)
  const [amplitude, setAmplitude] = useState(46)
  const [height, setHeight] = useState(220)
  const [heightInput, setHeightInput] = useState('220')
  const [seed, setSeed] = useState(42)
  const [colorFrom, setColorFrom] = useState('#F5326F')
  const [colorTo, setColorTo] = useState('#8457EA')
  const [bgColor, setBgColor] = useState('#0B0B0C')
  const [useGradient, setUseGradient] = useState(true)
  const [flipY, setFlipY] = useState(false)
  const [exportTab, setExportTab] = useState<ExportTab>('svg')

  const width = 1440

  const layerPaths = useMemo(() => {
    const out: Array<{ d: string; opacity: number }> = []
    for (let i = 0; i < layers; i++) {
      const ratio = flipY
        ? 0.72 - i * 0.14
        : 0.28 + i * 0.16
      const opacity = i === layers - 1 ? 1 : Math.round((0.28 + (i / Math.max(1, layers - 1)) * 0.35) * 100) / 100
      const d = buildWavePath(
        width,
        height,
        segments,
        amplitude,
        ratio,
        seed + i * 97,
        shape,
        flipY,
      )
      out.push({ d, opacity })
    }
    return out
  }, [layers, segments, amplitude, height, seed, shape, flipY])

  const svgMarkup = useMemo(() => {
    const fillRef = useGradient ? 'url(#pt-wave-grad)' : colorFrom
    const defs = useGradient
      ? `  <defs>\n    <linearGradient id="pt-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">\n      <stop offset="0%" stop-color="${colorFrom}" />\n      <stop offset="100%" stop-color="${colorTo}" />\n    </linearGradient>\n  </defs>\n`
      : ''
    const paths = layerPaths
      .map(
        (p) =>
          `  <path d="${p.d}" fill="${fillRef}"${p.opacity < 1 ? ` fill-opacity="${p.opacity}"` : ''} />`,
      )
      .join('\n')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">\n${defs}${paths}\n</svg>`
  }, [layerPaths, height, useGradient, colorFrom, colorTo])

  const exportCode = useMemo(() => {
    if (exportTab === 'svg') return svgMarkup
    if (exportTab === 'css') {
      const encoded = encodeURIComponent(svgMarkup.replace(/\s+/g, ' ').trim())
      return `.wave-divider {\n  width: 100%;\n  height: ${height}px;\n  background-repeat: no-repeat;\n  background-size: 100% 100%;\n  background-image: url("data:image/svg+xml,${encoded}");\n}`
    }
    return svgMarkup
      .replace(/stop-color=/g, 'stopColor=')
      .replace(/fill-opacity=/g, 'fillOpacity=')
      .replace(/xmlns="[^"]+" /, '')
  }, [exportTab, svgMarkup, height])

  const commitHeight = () => {
    const parsed = Number(heightInput)
    const next =
      heightInput.trim() === '' || !Number.isFinite(parsed)
        ? height
        : Math.min(480, Math.max(80, Math.round(parsed)))
    setHeight(next)
    setHeightInput(String(next))
  }

  const handleDownload = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `wave-divider-${shape}-${seed}.svg`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Unified Primary Wave Divider Studio Stage */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {SHAPE_OPTIONS.map((id) => {
                const active = shape === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setShape(id)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.shapeLabels[id]}
                  </button>
                )
              })}
            </div>

            <ToolBadge tone="neutral" className="pt-mono">
              {width}×{height} · {layers}L
            </ToolBadge>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => setSeed((s) => (s * 31 + 17) % 99991)}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.randomize}</span>
            </ToolButton>
            <CopyButton value={svgMarkup} label={copy.copySvg} />
            <ToolButton size="sm" variant="primary" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadSvg}</span>
            </ToolButton>
          </div>
        </div>

        {/* Centerpiece: Live Divider Preview + Palette Strip + Geometry Controls */}
        <div className="flex flex-col gap-3 lg:my-auto">
          <div
            className="overflow-hidden rounded-xl border border-[var(--pt-border)]"
            style={{ backgroundColor: bgColor }}
          >
            <div className="flex items-center justify-between px-4 py-2 text-[11px] font-semibold tracking-wider text-white/70">
              <span>HERO / SECTION BACKDROP</span>
              <span className="pt-mono">#{seed}</span>
            </div>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              className="block h-[clamp(124px,calc(100svh-33rem),216px)] w-full"
            >
              {useGradient && (
                <defs>
                  <linearGradient id="pt-wave-preview-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={colorFrom} />
                    <stop offset="100%" stopColor={colorTo} />
                  </linearGradient>
                </defs>
              )}
              {layerPaths.map((p, idx) => (
                <path
                  key={idx}
                  d={p.d}
                  fill={useGradient ? 'url(#pt-wave-preview-grad)' : colorFrom}
                  fillOpacity={p.opacity}
                />
              ))}
            </svg>
          </div>

          {/* Palette Presets & Gradient / Flip Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label mr-1 text-[var(--pt-ink-muted)]">{copy.palettes}</span>
              {COLOR_PRESETS.map((p) => (
                <ToolButton
                  key={p.label}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setColorFrom(p.from)
                    setColorTo(p.to)
                    setBgColor(p.bg)
                  }}
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
                  />
                  {p.label}
                </ToolButton>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <ToolToggle checked={useGradient} onChange={setUseGradient} label={copy.useGradient} />
              <ToolToggle checked={flipY} onChange={setFlipY} label={copy.flipY} />
            </div>
          </div>

          {/* Wave Geometry & Color Controls */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={`${copy.layersLabel}: ${layers}`}>
              <input
                type="range"
                min={1}
                max={4}
                value={layers}
                onChange={(e) => setLayers(Number(e.target.value))}
                className="mt-1.5 w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label={`${copy.complexityLabel}: ${segments}`}>
              <input
                type="range"
                min={3}
                max={14}
                value={segments}
                onChange={(e) => setSegments(Number(e.target.value))}
                className="mt-1.5 w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label={`${copy.amplitudeLabel}: ${amplitude}px`}>
              <input
                type="range"
                min={12}
                max={100}
                value={amplitude}
                onChange={(e) => setAmplitude(Number(e.target.value))}
                className="mt-1.5 w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label={copy.heightLabel}>
              <ToolInput
                size="sm"
                type="number"
                min={80}
                max={480}
                value={heightInput}
                onChange={(e) => {
                  const raw = e.target.value
                  setHeightInput(raw)
                  const parsed = Number(raw)
                  if (
                    raw.trim() !== '' &&
                    Number.isFinite(parsed) &&
                    parsed >= 80 &&
                    parsed <= 480
                  ) {
                    setHeight(Math.round(parsed))
                  }
                }}
                onBlur={commitHeight}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHeight()
                }}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <ToolField label={copy.colorFrom}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorFrom}
                  onChange={(e) => setColorFrom(e.target.value)}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent p-0.5"
                />
                <ToolInput
                  size="sm"
                  value={colorFrom}
                  onChange={(e) => setColorFrom(e.target.value)}
                  className="pt-mono text-xs"
                />
              </div>
            </ToolField>

            <ToolField label={copy.colorTo}>
              <div className={cn('flex items-center gap-2', !useGradient && 'opacity-50')}>
                <input
                  type="color"
                  value={colorTo}
                  onChange={(e) => setColorTo(e.target.value)}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent p-0.5"
                />
                <ToolInput
                  size="sm"
                  value={colorTo}
                  onChange={(e) => setColorTo(e.target.value)}
                  className="pt-mono text-xs"
                />
              </div>
            </ToolField>

            <ToolField label={copy.bgColor}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent p-0.5"
                />
                <ToolInput
                  size="sm"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="pt-mono text-xs"
                />
              </div>
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      {/* Below-the-Fold Export Code Panel */}
      <ToolPanel
        eyebrow="CODE"
        title={copy.exportTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {(['svg', 'css', 'jsx'] as const).map((t) => (
              <ToolButton
                key={t}
                size="sm"
                variant={exportTab === t ? 'primary' : 'ghost'}
                onClick={() => setExportTab(t)}
              >
                {t.toUpperCase()}
              </ToolButton>
            ))}
            <ToolButton size="sm" variant="secondary" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              {copy.downloadSvg}
            </ToolButton>
            <CopyButton value={exportCode} />
          </div>
        }
      >
        <CodeOutput value={exportCode} copyable={false} className="max-h-72 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
