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
  ToolSelect,
  ToolToggle,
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

const COPY: Record<
  LocaleId,
  {
    controlsTitle: string
    shapeLabel: string
    shapeWave: string
    shapePeaks: string
    shapeArc: string
    shapeTilt: string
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
    previewTitle: string
    exportTitle: string
    downloadSvg: string
    palettes: string
  }
> = {
  en: {
    controlsTitle: 'Wave Geometry & Palette',
    shapeLabel: 'Divider Style',
    shapeWave: 'Smooth Organic Wave',
    shapePeaks: 'Layered Mountain Peaks',
    shapeArc: 'Clean Curve / Arc',
    shapeTilt: 'Diagonal Tilt',
    layersLabel: 'Wave Layers',
    complexityLabel: 'Wave Complexity',
    amplitudeLabel: 'Amplitude',
    heightLabel: 'SVG Height (px)',
    colorFrom: 'Fill / Start Color',
    colorTo: 'Gradient End',
    bgColor: 'Backdrop Preview',
    useGradient: 'Linear Gradient Fill',
    flipY: 'Flip Vertically (Top Divider)',
    randomize: 'Randomize Seed',
    previewTitle: 'Live Section Divider Preview',
    exportTitle: 'Export SVG / CSS / React JSX',
    downloadSvg: 'Download .svg',
    palettes: 'Color Presets',
  },
  'zh-CN': {
    controlsTitle: '波浪几何形态与配色',
    shapeLabel: '分割线样式',
    shapeWave: '平滑有机波浪 (Wave)',
    shapePeaks: '多层折线山峰 (Peaks)',
    shapeArc: '柔和拱形弧线 (Arc)',
    shapeTilt: '现代斜切边 (Tilt)',
    layersLabel: '叠加层数',
    complexityLabel: '波峰密度',
    amplitudeLabel: '波浪振幅',
    heightLabel: '画布高度 (px)',
    colorFrom: '主色 / 渐变起色',
    colorTo: '渐变终色',
    bgColor: '预览背景色',
    useGradient: '启用线性渐变填充',
    flipY: '垂直翻转（顶部过渡）',
    randomize: '随机换一组波纹',
    previewTitle: '页面分区过渡实时预览',
    exportTitle: '导出 SVG / CSS 背景 / React JSX',
    downloadSvg: '下载 .svg',
    palettes: '精选配色',
  },
  ja: {
    controlsTitle: '波形パラメータ＆配色',
    shapeLabel: '区切りスタイル',
    shapeWave: 'なめらかウェーブ',
    shapePeaks: 'レイヤー山脈ピーク',
    shapeArc: 'カーブ / アーチ',
    shapeTilt: '斜めティルト',
    layersLabel: 'レイヤー数',
    complexityLabel: '波の数',
    amplitudeLabel: '振幅',
    heightLabel: '高さ (px)',
    colorFrom: '開始カラー',
    colorTo: '終了カラー',
    bgColor: 'プレビュー背景',
    useGradient: '線形グラデーション',
    flipY: '上下反転',
    randomize: 'ランダム生成',
    previewTitle: 'セクション区切りプレビュー',
    exportTitle: 'SVG / CSS / JSX エクスポート',
    downloadSvg: '.svg 保存',
    palettes: 'カラープリセット',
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
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="pt-label mr-1">{copy.palettes}</span>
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

        <ToolButton size="sm" onClick={() => setSeed((s) => (s * 31 + 17) % 99991)}>
          <Shuffle className="h-3.5 w-3.5" />
          {copy.randomize}
        </ToolButton>
      </div>

      <ToolPanel eyebrow="LIVE PREVIEW" title={copy.previewTitle}>
        <div
          className="overflow-hidden rounded-2xl border border-[var(--pt-border)]"
          style={{ backgroundColor: bgColor }}
        >
          <div className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-white/70">
            <span>HERO / SECTION BACKDROP</span>
            <ToolBadge tone="neutral">
              {width} × {height}
            </ToolBadge>
          </div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="block w-full"
            style={{ height: `${Math.min(260, Math.max(100, height))}px` }}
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
      </ToolPanel>

      <ToolPanel eyebrow="PARAMETERS" title={copy.controlsTitle}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={copy.shapeLabel}>
            <ToolSelect
              value={shape}
              onChange={(e) => setShape(e.target.value as ShapeKind)}
            >
              <option value="wave">{copy.shapeWave}</option>
              <option value="layered-peaks">{copy.shapePeaks}</option>
              <option value="arc">{copy.shapeArc}</option>
              <option value="tilt">{copy.shapeTilt}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={`${copy.layersLabel}: ${layers}`}>
            <input
              type="range"
              min={1}
              max={4}
              value={layers}
              onChange={(e) => setLayers(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={`${copy.complexityLabel}: ${segments}`}>
            <input
              type="range"
              min={3}
              max={14}
              value={segments}
              onChange={(e) => setSegments(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={`${copy.amplitudeLabel}: ${amplitude}px`}>
            <input
              type="range"
              min={12}
              max={100}
              value={amplitude}
              onChange={(e) => setAmplitude(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>

        <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={copy.heightLabel}>
            <ToolInput
              type="number"
              min={80}
              max={480}
              value={heightInput}
              onChange={(e) => {
                const raw = e.target.value
                setHeightInput(raw)
                const parsed = Number(raw)
                if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 80 && parsed <= 480) {
                  setHeight(Math.round(parsed))
                }
              }}
              onBlur={commitHeight}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitHeight()
              }}
            />
          </ToolField>

          <ToolField label={copy.colorFrom}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={colorFrom}
                onChange={(e) => setColorFrom(e.target.value)}
                className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent"
              />
              <ToolInput value={colorFrom} onChange={(e) => setColorFrom(e.target.value)} className="pt-mono text-xs" />
            </div>
          </ToolField>

          <ToolField label={copy.colorTo}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={colorTo}
                onChange={(e) => setColorTo(e.target.value)}
                className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent"
              />
              <ToolInput value={colorTo} onChange={(e) => setColorTo(e.target.value)} className="pt-mono text-xs" />
            </div>
          </ToolField>

          <ToolField label={copy.bgColor}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent"
              />
              <ToolInput value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="pt-mono text-xs" />
            </div>
          </ToolField>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
          <ToolToggle checked={useGradient} onChange={setUseGradient} label={copy.useGradient} />
          <ToolToggle checked={flipY} onChange={setFlipY} label={copy.flipY} />
        </div>
      </ToolPanel>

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
