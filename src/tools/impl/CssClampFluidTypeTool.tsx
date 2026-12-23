import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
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

type OutputUnit = 'rem' | 'px'

interface ClampSpec {
  clampCss: string
  slopeVw: number
  interceptRem: number
  interceptPx: number
  atViewportPx: (vw: number) => number
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000
}

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

function parseClampedRootPx(raw: string): number {
  const trimmed = raw.trim()
  if (!trimmed) return 16
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return 16
  return Math.min(32, Math.max(8, n))
}

function computeClamp(
  minSizePx: number,
  maxSizePx: number,
  minVw: number,
  maxVw: number,
  rootPx: number,
  unit: OutputUnit,
): ClampSpec {
  const safeMinVw = Math.max(100, minVw)
  const safeMaxVw = Math.max(safeMinVw + 1, maxVw)
  const safeRoot = Math.min(32, Math.max(8, Number.isFinite(rootPx) ? rootPx : 16))

  const slope = (maxSizePx - minSizePx) / (safeMaxVw - safeMinVw)
  const interceptPx = minSizePx - slope * safeMinVw
  const slopeVw = round4(slope * 100)
  const interceptRem = round4(interceptPx / safeRoot)

  const lowPx = Math.min(minSizePx, maxSizePx)
  const highPx = Math.max(minSizePx, maxSizePx)

  let clampCss: string
  if (unit === 'rem') {
    const minVal = `${round4(lowPx / safeRoot)}rem`
    const maxVal = `${round4(highPx / safeRoot)}rem`
    const sign = slopeVw >= 0 ? '+' : '-'
    const preferred = `${interceptRem}rem ${sign} ${Math.abs(slopeVw)}vw`
    clampCss = `clamp(${minVal}, ${preferred}, ${maxVal})`
  } else {
    const minVal = `${round2(lowPx)}px`
    const maxVal = `${round2(highPx)}px`
    const sign = slopeVw >= 0 ? '+' : '-'
    const preferred = `${round2(interceptPx)}px ${sign} ${Math.abs(slopeVw)}vw`
    clampCss = `clamp(${minVal}, ${preferred}, ${maxVal})`
  }

  return {
    clampCss,
    slopeVw,
    interceptRem,
    interceptPx: round2(interceptPx),
    atViewportPx: (vw: number) => {
      const linear = interceptPx + slope * vw
      return round2(Math.min(highPx, Math.max(lowPx, linear)))
    },
  }
}

const PRESETS = [
  { id: 'hero', label: 'Hero H1 (32 → 64px)', minSize: 32, maxSize: 64, minVw: 375, maxVw: 1440 },
  { id: 'h2', label: 'Section H2 (24 → 40px)', minSize: 24, maxSize: 40, minVw: 375, maxVw: 1440 },
  { id: 'body', label: 'Body Copy (15 → 18px)', minSize: 15, maxSize: 18, minVw: 375, maxVw: 1280 },
  { id: 'gap', label: 'Section Pad (24 → 96px)', minSize: 24, maxSize: 96, minVw: 375, maxVw: 1440 },
]

const SCALE_STEPS = [
  { token: '--text-xs', multMin: 0.78, multMax: 0.78 },
  { token: '--text-sm', multMin: 0.88, multMax: 0.9 },
  { token: '--text-base', multMin: 1, multMax: 1 },
  { token: '--text-lg', multMin: 1.15, multMax: 1.25 },
  { token: '--text-xl', multMin: 1.35, multMax: 1.6 },
  { token: '--text-2xl', multMin: 1.65, multMax: 2.25 },
  { token: '--text-3xl', multMin: 2.0, multMax: 3.1 },
]

const COPY: Record<
  LocaleId,
  {
    presets: string
    paramsTitle: string
    minSize: string
    maxSize: string
    minVw: string
    maxVw: string
    rootPx: string
    unitLabel: string
    includeScale: string
    reset: string
    simTitle: string
    simVw: string
    previewSample: string
    statComputed: string
    statSlope: string
    statMinRem: string
    statMaxRem: string
    outputTitle: string
    scaleTitle: string
  }
> = {
  en: {
    presets: 'Quick Presets',
    paramsTitle: 'Viewport & Size Bounds',
    minSize: 'Min Size (px)',
    maxSize: 'Max Size (px)',
    minVw: 'Min Viewport (px)',
    maxVw: 'Max Viewport (px)',
    rootPx: 'Root 1rem (px)',
    unitLabel: 'Output Unit',
    includeScale: 'Generate modular --text-* scale',
    reset: 'Reset',
    simTitle: 'Interactive Viewport Preview',
    simVw: 'Simulated Viewport Width',
    previewSample: 'Fluid typography adapts seamlessly across every screen.',
    statComputed: 'Size at Simulated VW',
    statSlope: 'Fluid Slope',
    statMinRem: 'Min (rem)',
    statMaxRem: 'Max (rem)',
    outputTitle: 'Generated CSS clamp()',
    scaleTitle: 'Modular Type Scale Tokens',
  },
  'zh-CN': {
    presets: '常用字号预设',
    paramsTitle: '视口与尺寸范围参数',
    minSize: '最小尺寸 (px)',
    maxSize: '最大尺寸 (px)',
    minVw: '最小视口宽 (px)',
    maxVw: '最大视口宽 (px)',
    rootPx: '根字体 1rem (px)',
    unitLabel: '输出单位',
    includeScale: '附带生成 --text-* 响应式字号阶梯',
    reset: '重置',
    simTitle: '交互式视口宽度实时预览',
    simVw: '当前模拟视口宽度',
    previewSample: '流体响应式排版：从手机到桌面屏幕丝滑缩放。',
    statComputed: '当前视口计算字号',
    statSlope: '视口变化斜率',
    statMinRem: '最小值 (rem)',
    statMaxRem: '最大值 (rem)',
    outputTitle: 'CSS clamp() 代码导出',
    scaleTitle: '配套模块化字号阶梯变量',
  },
  ja: {
    presets: 'プリセット',
    paramsTitle: 'ビューポート＆サイズ設定',
    minSize: '最小サイズ (px)',
    maxSize: '最大サイズ (px)',
    minVw: '最小画面幅 (px)',
    maxVw: '最大画面幅 (px)',
    rootPx: '基準 1rem (px)',
    unitLabel: '出力単位',
    includeScale: '--text-* スケール一式を生成',
    reset: 'リセット',
    simTitle: 'ビューポート幅シミュレーター',
    simVw: 'シミュレート画面幅',
    previewSample: '流体タイポグラフィが画面幅に合わせて滑らかに変化します。',
    statComputed: '計算サイズ',
    statSlope: '傾き (vw)',
    statMinRem: '最小 (rem)',
    statMaxRem: '最大 (rem)',
    outputTitle: '生成された CSS clamp()',
    scaleTitle: 'モジュラーフォントスケール変数',
  },
}

export function CssClampFluidTypeTool() {
  const copy = useLocalizedCopy(COPY)
  const [minSize, setMinSize] = useState(20)
  const [maxSize, setMaxSize] = useState(44)
  const [minVw, setMinVw] = useState(375)
  const [maxVw, setMaxVw] = useState(1440)
  const [rootPxInput, setRootPxInput] = useState('16')
  const [unit, setUnit] = useState<OutputUnit>('rem')
  const [simVw, setSimVw] = useState(768)
  const [includeScale, setIncludeScale] = useState(true)

  const rootPx = parseClampedRootPx(rootPxInput)

  const spec = useMemo(
    () => computeClamp(minSize, maxSize, minVw, maxVw, rootPx, unit),
    [minSize, maxSize, minVw, maxVw, rootPx, unit],
  )

  const computedNow = spec.atViewportPx(simVw)

  const scaleCss = useMemo(() => {
    const baseMin = 15
    const baseMax = 18
    const lines = [':root {']
    for (const s of SCALE_STEPS) {
      const c = computeClamp(
        round2(baseMin * s.multMin),
        round2(baseMax * s.multMax),
        minVw,
        maxVw,
        rootPx,
        unit,
      )
      lines.push(`  ${s.token}: ${c.clampCss};`)
    }
    lines.push('}')
    return lines.join('\n')
  }, [minVw, maxVw, rootPx, unit])

  const cssOutput = useMemo(() => {
    const snippet = [
      `/* Single Fluid Value */`,
      `font-size: ${spec.clampCss};`,
      ``,
      `/* Tailwind Arbitrary Class */`,
      `text-[${spec.clampCss.replace(/\s+/g, '')}]`,
    ]
    if (includeScale) {
      snippet.push('', `/* Complete Fluid Type Scale */`, scaleCss)
    }
    return snippet.join('\n')
  }, [spec.clampCss, includeScale, scaleCss])

  const breakpoints = [375, 640, 768, 1024, 1280, 1440]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="pt-label mr-1">{copy.presets}</span>
        {PRESETS.map((p) => (
          <ToolButton
            key={p.id}
            size="sm"
            variant="secondary"
            onClick={() => {
              setMinSize(p.minSize)
              setMaxSize(p.maxSize)
              setMinVw(p.minVw)
              setMaxVw(p.maxVw)
            }}
          >
            {p.label}
          </ToolButton>
        ))}
      </div>

      <ToolPanel
        eyebrow="FLUID CLAMP"
        title={copy.paramsTitle}
        actions={
          <ToolButton
            size="sm"
            variant="ghost"
            onClick={() => {
              setMinSize(20)
              setMaxSize(44)
              setMinVw(375)
              setMaxVw(1440)
              setRootPxInput('16')
              setUnit('rem')
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {copy.reset}
          </ToolButton>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <ToolField label={copy.minSize}>
            <ToolInput
              type="number"
              value={minSize}
              onChange={(e) => setMinSize(Number(e.target.value) || 1)}
            />
          </ToolField>
          <ToolField label={copy.maxSize}>
            <ToolInput
              type="number"
              value={maxSize}
              onChange={(e) => setMaxSize(Number(e.target.value) || 1)}
            />
          </ToolField>
          <ToolField label={copy.minVw}>
            <ToolInput
              type="number"
              value={minVw}
              onChange={(e) => setMinVw(Number(e.target.value) || 320)}
            />
          </ToolField>
          <ToolField label={copy.maxVw}>
            <ToolInput
              type="number"
              value={maxVw}
              onChange={(e) => setMaxVw(Number(e.target.value) || 1440)}
            />
          </ToolField>
          <ToolField label={copy.rootPx}>
            <ToolInput
              type="number"
              min={8}
              max={32}
              value={rootPxInput}
              onChange={(e) => setRootPxInput(e.target.value)}
              onBlur={() => setRootPxInput(String(parseClampedRootPx(rootPxInput)))}
            />
          </ToolField>
          <ToolField label={copy.unitLabel}>
            <ToolSelect
              value={unit}
              onChange={(e) => setUnit(e.target.value as OutputUnit)}
            >
              <option value="rem">rem + vw (a11y)</option>
              <option value="px">px + vw</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
          <ToolToggle
            checked={includeScale}
            onChange={setIncludeScale}
            label={copy.includeScale}
          />
          <div className="flex items-center gap-2">
            <ToolBadge tone="accent">
              <SlidersHorizontal className="h-3 w-3" />
              {spec.clampCss}
            </ToolBadge>
            <CopyButton value={spec.clampCss} />
          </div>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statComputed} value={`${computedNow} px`} sub={`@ ${simVw}px vw`} />
        <StatTile label={copy.statSlope} value={`${spec.slopeVw} vw`} />
        <StatTile label={copy.statMinRem} value={`${round4(minSize / rootPx)} rem`} />
        <StatTile label={copy.statMaxRem} value={`${round4(maxSize / rootPx)} rem`} />
      </div>

      <ToolPanel eyebrow="VIEWPORT SIMULATOR" title={copy.simTitle}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pt-label">
              {copy.simVw}: <strong className="pt-mono text-[var(--pt-ink)]">{simVw}px</strong>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {breakpoints.map((bp) => (
                <ToolButton
                  key={bp}
                  size="sm"
                  variant={simVw === bp ? 'primary' : 'ghost'}
                  onClick={() => setSimVw(bp)}
                >
                  {bp}px ({spec.atViewportPx(bp)}px)
                </ToolButton>
              ))}
            </div>
          </div>

          <input
            type="range"
            min={320}
            max={1920}
            step={1}
            value={simVw}
            onChange={(e) => setSimVw(Number(e.target.value))}
            className="w-full accent-[var(--pt-accent)]"
          />

          <div className="overflow-hidden rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-6">
            <p
              className="pt-display font-bold leading-tight text-[var(--pt-ink)] transition-[font-size] duration-100"
              style={{ fontSize: `${computedNow}px` }}
            >
              {copy.previewSample}
            </p>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="CSS EXPORT"
        title={copy.outputTitle}
        actions={<CopyButton value={cssOutput} />}
      >
        <CodeOutput value={cssOutput} copyable={false} className="max-h-96 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
