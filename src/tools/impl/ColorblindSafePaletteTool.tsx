import { Download, Eye, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type VisionMode = 'normal' | 'deuteranopia' | 'protanopia' | 'tritanopia' | 'achromatopsia'
type ExportFormat = 'css' | 'tailwind' | 'json' | 'python'

interface PalettePreset {
  id: string
  name: string
  kind: 'categorical' | 'sequential' | 'diverging'
  colors: string[]
}

const PRESETS: PalettePreset[] = [
  {
    id: 'okabe-ito',
    name: 'Okabe-Ito (Universal 8)',
    kind: 'categorical',
    colors: ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#333333'],
  },
  {
    id: 'tol-bright',
    name: 'Paul Tol Bright (7)',
    kind: 'categorical',
    colors: ['#4477AA', '#EE6677', '#228833', '#CCBB44', '#66CCEE', '#AA3377', '#BBBBBB'],
  },
  {
    id: 'ibm-safe',
    name: 'IBM Colorblind Safe (5)',
    kind: 'categorical',
    colors: ['#648FFF', '#785EF0', '#DC267F', '#FE6100', '#FFB000'],
  },
  {
    id: 'tol-high-contrast',
    name: 'Paul Tol High-Contrast (3)',
    kind: 'categorical',
    colors: ['#004488', '#DDAA33', '#BB5566'],
  },
  {
    id: 'viridis',
    name: 'Viridis (Sequential)',
    kind: 'sequential',
    colors: ['#440154', '#414487', '#2A788E', '#22A884', '#7AD151', '#FDE725'],
  },
  {
    id: 'cividis',
    name: 'Cividis (CVD-Optimal Seq)',
    kind: 'sequential',
    colors: ['#00224E', '#31446B', '#666970', '#958F78', '#CBB969', '#FEE838'],
  },
  {
    id: 'puor',
    name: 'PuOr (Diverging)',
    kind: 'diverging',
    colors: ['#542788', '#998EC3', '#D8DAEB', '#FEE0B6', '#F1A340', '#B35806'],
  },
]

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n)) return [128, 128, 128]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex(r: number, g: number, b: number): string {
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${cl(r)}${cl(g)}${cl(b)}`.toUpperCase()
}

function srgbToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(v: number): number {
  const cl = Math.max(0, Math.min(1, v))
  const s = cl <= 0.0031308 ? cl * 12.92 : 1.055 * cl ** (1 / 2.4) - 0.055
  return Math.round(s * 255)
}

// Viénot / Machado linear-RGB CVD simulation matrices
const CVD_MATRICES: Record<Exclude<VisionMode, 'normal'>, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
  achromatopsia: [
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
  ],
}

function simulateVision(hex: string, mode: VisionMode): string {
  if (mode === 'normal') return hex.toUpperCase()
  const [r, g, b] = hexToRgb(hex)
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)
  const m = CVD_MATRICES[mode]
  const nr = m[0][0] * lr + m[0][1] * lg + m[0][2] * lb
  const ng = m[1][0] * lr + m[1][1] * lg + m[1][2] * lb
  const nb = m[2][0] * lr + m[2][1] * lg + m[2][2] * lb
  return rgbToHex(linearToSrgb(nr), linearToSrgb(ng), linearToSrgb(nb))
}

function hexToLab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)

  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

function deltaE(hexA: string, hexB: string): number {
  const a = hexToLab(hexA)
  const b = hexToLab(hexB)
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
}

function resampleStops(stops: string[], count: number): string[] {
  if (count <= 1) return [stops[0]]
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const pos = t * (stops.length - 1)
    const idx = Math.min(stops.length - 2, Math.floor(pos))
    const frac = pos - idx
    const a = hexToRgb(stops[idx])
    const b = hexToRgb(stops[idx + 1])
    out.push(
      rgbToHex(
        a[0] + (b[0] - a[0]) * frac,
        a[1] + (b[1] - a[1]) * frac,
        a[2] + (b[2] - a[2]) * frac,
      ),
    )
  }
  return out
}

function downloadSvg(colors: string[], name: string) {
  const w = colors.length * 100
  const rects = colors
    .map(
      (c, i) =>
        `<rect x="${i * 100}" y="0" width="100" height="120" fill="${c}"/><text x="${i * 100 + 50}" y="142" text-anchor="middle" font-family="monospace" font-size="12" fill="#222">${c}</text>`,
    )
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="156" viewBox="0 0 ${w} 156"><rect width="${w}" height="156" fill="#fff"/>${rects}</svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.svg`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const COPY: Record<
  LocaleId,
  {
    presetsTitle: string
    presetsEyebrow: string
    editorTitle: string
    editorEyebrow: string
    previewTitle: string
    previewEyebrow: string
    exportTitle: string
    exportEyebrow: string
    visionLabel: string
    stepsLabel: string
    addColor: string
    downloadSvgBtn: string
    statCount: string
    statMinDeNormal: string
    statMinDeDeut: string
    statSafety: string
    safePass: string
    safeCaution: string
    safeRisk: string
    formatLabel: string
    simMatrixTitle: string
    visions: Record<VisionMode, string>
  }
> = {
  en: {
    presetsTitle: 'Scientifically Validated CVD-Safe Palettes',
    presetsEyebrow: 'OKABE-ITO · PAUL TOL · IBM · VIRIDIS · CIVIDIS',
    editorTitle: 'Active Palette & Live CVD Matrix',
    editorEyebrow: 'EDIT SWATCHES · INSPECT ALL 4 DEFICIENCY TYPES',
    previewTitle: 'Interactive Chart Preview Under Selected Vision',
    previewEyebrow: 'TEST BAR & LINE READABILITY IN REAL TIME',
    exportTitle: 'Export Palette Code',
    exportEyebrow: 'CSS VARIABLES · TAILWIND · JSON · MATPLOTLIB',
    visionLabel: 'Simulated Vision',
    stepsLabel: 'Interpolated Steps',
    addColor: 'Add Swatch',
    downloadSvgBtn: 'Download SVG Strip',
    statCount: 'Colors',
    statMinDeNormal: 'Min ΔE (Normal)',
    statMinDeDeut: 'Min ΔE (Deuteranopia)',
    statSafety: 'CVD Safety Rating',
    safePass: 'Pass (Clear)',
    safeCaution: 'Fair (Watch Pairs)',
    safeRisk: 'Collision Risk',
    formatLabel: 'Code Format',
    simMatrixTitle: 'Vision Comparison Strip',
    visions: {
      normal: 'Normal Vision',
      deuteranopia: 'Deuteranopia (Green-Blind)',
      protanopia: 'Protanopia (Red-Blind)',
      tritanopia: 'Tritanopia (Blue-Blind)',
      achromatopsia: 'Achromatopsia (Grayscale)',
    },
  },
  'zh-CN': {
    presetsTitle: '科学验证的色盲友好配色方案',
    presetsEyebrow: 'OKABE-ITO · PAUL TOL · IBM · VIRIDIS · CIVIDIS',
    editorTitle: '当前色板编辑与全色觉模拟对照',
    editorEyebrow: '自定义微调任意色块 · 同步检视红/绿/蓝/全色盲效果',
    previewTitle: '所选色觉视角下的统计图表实时预览',
    previewEyebrow: '直接检验柱状图与折线图在色盲视角中的可区分度',
    exportTitle: '一键导出色板代码',
    exportEyebrow: 'CSS 变量 · TAILWIND · JSON · PYTHON MATPLOTLIB',
    visionLabel: '模拟色觉视角',
    stepsLabel: '连续色阶数量',
    addColor: '添加色块',
    downloadSvgBtn: '下载 SVG 色卡',
    statCount: '颜色数',
    statMinDeNormal: '正常最小色差 ΔE',
    statMinDeDeut: '绿色盲最小色差 ΔE',
    statSafety: '色盲友好评级',
    safePass: '优秀（高区分度）',
    safeCaution: '良好（留意相近色）',
    safeRisk: '存在混淆风险',
    formatLabel: '导出格式',
    simMatrixTitle: '五种色觉对比色带',
    visions: {
      normal: '正常色觉 (Normal)',
      deuteranopia: '绿色盲 (Deuteranopia)',
      protanopia: '红色盲 (Protanopia)',
      tritanopia: '蓝黄色盲 (Tritanopia)',
      achromatopsia: '全色盲 (灰度)',
    },
  },
  ja: {
    presetsTitle: '科学的に検証された色覚バリアフリー配色',
    presetsEyebrow: 'OKABE-ITO · PAUL TOL · IBM · VIRIDIS · CIVIDIS',
    editorTitle: 'パレット編集＆全色覚シミュレーション',
    editorEyebrow: 'カラー編集と1型/2型/3型/モノクロ同時チェック',
    previewTitle: '選択色覚でのグラフ実視認プレビュー',
    previewEyebrow: '棒グラフ・折れ線グラフの識別性をリアルタイム検証',
    exportTitle: 'パレットコード書き出し',
    exportEyebrow: 'CSS 変数 · TAILWIND · JSON · MATPLOTLIB',
    visionLabel: 'シミュレーション視覚',
    stepsLabel: '連続ステップ数',
    addColor: '色を追加',
    downloadSvgBtn: 'SVG スウォッチ保存',
    statCount: '色数',
    statMinDeNormal: '最小 ΔE（一般）',
    statMinDeDeut: '最小 ΔE（D型）',
    statSafety: '識別性評価',
    safePass: '優秀（識別良好）',
    safeCaution: '注意（近似色あり）',
    safeRisk: '混同リスクあり',
    formatLabel: '出力形式',
    simMatrixTitle: '色覚タイプ別カラーバー比較',
    visions: {
      normal: '一般色覚 (Normal)',
      deuteranopia: '2型色覚 (Deuteranopia)',
      protanopia: '1型色覚 (Protanopia)',
      tritanopia: '3型色覚 (Tritanopia)',
      achromatopsia: '全色盲 (グレースケール)',
    },
  },
}

const CHART_VALUES = [78, 54, 92, 63, 44, 85, 70, 58]

export function ColorblindSafePaletteTool() {
  const copy = useLocalizedCopy(COPY)
  const [presetId, setPresetId] = useState<string>('okabe-ito')
  const nextSwatchIdRef = useRef<number>(PRESETS[0].colors.length)
  const [swatches, setSwatches] = useState<Array<{ id: number; hex: string }>>(() =>
    PRESETS[0].colors.slice(0, 6).map((hex, i) => ({ id: i, hex })),
  )
  const colors = useMemo(() => swatches.map((s) => s.hex), [swatches])
  const [vision, setVision] = useState<VisionMode>('deuteranopia')
  const [seqSteps, setSeqSteps] = useState<number>(6)
  const [exportFmt, setExportFmt] = useState<ExportFormat>('css')

  const applyPreset = (p: PalettePreset, stepsOverride?: number) => {
    setPresetId(p.id)
    const nextColors =
      p.kind === 'categorical' ? [...p.colors] : resampleStops(p.colors, stepsOverride ?? seqSteps)
    setSwatches(nextColors.map((hex) => ({ id: nextSwatchIdRef.current++, hex })))
  }

  const simulatedColors = useMemo(
    () => colors.map((c) => simulateVision(c, vision)),
    [colors, vision],
  )

  const metrics = useMemo(() => {
    const minPairDe = (list: string[]) => {
      if (list.length < 2) return 100
      let minVal = Infinity
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          minVal = Math.min(minVal, deltaE(list[i], list[j]))
        }
      }
      return minVal
    }
    const minNormal = minPairDe(colors)
    const minDeut = minPairDe(colors.map((c) => simulateVision(c, 'deuteranopia')))
    const safety =
      minDeut >= 15 ? copy.safePass : minDeut >= 10 ? copy.safeCaution : copy.safeRisk
    return { minNormal, minDeut, safety }
  }, [colors, copy.safePass, copy.safeCaution, copy.safeRisk])

  const exportCode = useMemo(() => {
    if (exportFmt === 'css') {
      return `:root {\n${colors.map((c, i) => `  --viz-${i + 1}: ${c};`).join('\n')}\n}`
    }
    if (exportFmt === 'tailwind') {
      const entries = colors.map((c, i) => `  "viz-${i + 1}": "${c}",`).join('\n')
      return `// tailwind.config.js -> theme.extend.colors\n{\n${entries}\n}`
    }
    if (exportFmt === 'python') {
      return `PALETTE = [${colors.map((c) => `"${c}"`).join(', ')}]`
    }
    return JSON.stringify(colors, null, 2)
  }, [colors, exportFmt])

  const activePresetObj = PRESETS.find((p) => p.id === presetId)

  return (
    <div className="space-y-4">
      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statCount} value={colors.length} />
        <StatTile label={copy.statMinDeNormal} value={metrics.minNormal.toFixed(1)} />
        <StatTile label={copy.statMinDeDeut} value={metrics.minDeut.toFixed(1)} />
        <StatTile label={copy.statSafety} value={metrics.safety} />
      </div>

      {/* Presets */}
      <ToolPanel
        eyebrow={copy.presetsEyebrow}
        title={copy.presetsTitle}
        actions={
          <ToolButton
            size="sm"
            variant="secondary"
            onClick={() => downloadSvg(colors, `cvd-palette-${presetId}`)}
          >
            <Download className="h-3.5 w-3.5" />
            {copy.downloadSvgBtn}
          </ToolButton>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <ToolButton
                key={p.id}
                size="sm"
                variant={presetId === p.id ? 'primary' : 'secondary'}
                onClick={() => applyPreset(p)}
              >
                <Sparkles className="h-3 w-3" />
                {p.name}
              </ToolButton>
            ))}
          </div>

          {activePresetObj && activePresetObj.kind !== 'categorical' && (
            <ToolField label={copy.stepsLabel} hint={`${seqSteps}`}>
              <input
                type="range"
                min={3}
                max={10}
                value={seqSteps}
                onChange={(e) => {
                  const s = Number(e.target.value)
                  setSeqSteps(s)
                  applyPreset(activePresetObj, s)
                }}
                className="max-w-xs accent-[var(--pt-accent)]"
              />
            </ToolField>
          )}
        </div>
      </ToolPanel>

      {/* Swatches + Vision Matrix */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-6"
          eyebrow={copy.editorEyebrow}
          title={copy.editorTitle}
          actions={
            colors.length < 10 && (
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPresetId('custom')
                  setSwatches((prev) => [...prev, { id: nextSwatchIdRef.current++, hex: '#0072B2' }])
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {copy.addColor}
              </ToolButton>
            )
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {swatches.map((swatch) => (
                <div
                  key={swatch.id}
                  className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2"
                >
                  <input
                    type="color"
                    value={swatch.hex}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase()
                      setPresetId('custom')
                      setSwatches((prev) =>
                        prev.map((item) => (item.id === swatch.id ? { ...item, hex: val } : item)),
                      )
                    }}
                    className="h-7 w-7 shrink-0 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                  />
                  <span className="min-w-0 flex-1 truncate pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                    {swatch.hex}
                  </span>
                  {swatches.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPresetId('custom')
                        setSwatches((prev) => prev.filter((item) => item.id !== swatch.id))
                      }}
                      className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* 5 Vision Comparison Strips */}
            <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
              <span className="pt-label">{copy.simMatrixTitle}</span>
              {(Object.keys(copy.visions) as VisionMode[]).map((vm) => (
                <button
                  key={vm}
                  type="button"
                  onClick={() => setVision(vm)}
                  className={`flex w-full cursor-pointer flex-col gap-1 rounded-[var(--pt-radius-input)] border p-2 text-left transition-colors ${
                    vision === vm
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--pt-ink)]">{copy.visions[vm]}</span>
                    {vision === vm && <ToolBadge tone="accent">Active</ToolBadge>}
                  </div>
                  <div className="flex h-6 w-full overflow-hidden rounded">
                    {colors.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex-1"
                        style={{ backgroundColor: simulateVision(c, vm) }}
                        title={`${c} → ${simulateVision(c, vm)}`}
                      />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </ToolPanel>

        {/* Chart Preview + Code Export */}
        <div className="space-y-4 lg:col-span-6">
          <ToolPanel
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle}
            actions={
              <div className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <ToolBadge tone="accent2">{copy.visions[vision]}</ToolBadge>
              </div>
            }
          >
            <div className="space-y-3">
              {/* Bar + Line Dual Preview SVG */}
              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-white p-4 text-slate-800">
                <svg viewBox="0 0 420 180" className="h-44 w-full">
                  {[0, 1, 2, 3].map((g) => (
                    <line
                      key={g}
                      x1={24}
                      y1={20 + g * 42}
                      x2={406}
                      y2={20 + g * 42}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                  ))}
                  {simulatedColors.map((col, idx) => {
                    const count = simulatedColors.length
                    const slotW = 368 / Math.max(1, count)
                    const barW = Math.min(38, slotW * 0.68)
                    const val = CHART_VALUES[idx % CHART_VALUES.length]
                    const barH = (val / 100) * 130
                    const x = 32 + idx * slotW + (slotW - barW) / 2
                    const y = 152 - barH
                    return (
                      <g key={idx}>
                        <rect x={x} y={y} width={barW} height={barH} rx={4} fill={col} />
                        <text
                          x={x + barW / 2}
                          y={168}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#475569"
                        >
                          S{idx + 1}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {simulatedColors.map((col, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-xs text-[var(--pt-ink)]"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: col }}
                    />
                    S{idx + 1}: {colors[idx]}
                  </span>
                ))}
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.exportEyebrow}
            title={copy.exportTitle}
            actions={<CopyButton value={exportCode} />}
          >
            <div className="space-y-3">
              <ToolField label={copy.formatLabel}>
                <ToolSelect
                  value={exportFmt}
                  onChange={(e) => setExportFmt(e.target.value as ExportFormat)}
                >
                  <option value="css">CSS Custom Properties</option>
                  <option value="tailwind">Tailwind Config Colors</option>
                  <option value="json">JSON Hex Array</option>
                  <option value="python">Python Matplotlib / Plotly List</option>
                </ToolSelect>
              </ToolField>
              <CodeOutput value={exportCode} />
            </div>
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
