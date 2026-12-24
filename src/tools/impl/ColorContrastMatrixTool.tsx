import { Plus, Sparkles, Trash2 } from 'lucide-react'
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
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type MetricMode = 'wcag' | 'apca' | 'both'
type FilterLevel = 'all' | 'aa-large' | 'aa' | 'aaa'

interface Swatch {
  id: string
  name: string
  hex: string
}

interface PalettePreset {
  id: string
  label: string
  swatches: Array<{ name: string; hex: string }>
}

const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'editorial',
    label: 'Editorial Ink & Paper',
    swatches: [
      { name: 'Paper', hex: '#F8F6F0' },
      { name: 'Cream', hex: '#EAE4D5' },
      { name: 'Slate', hex: '#64748B' },
      { name: 'Ink', hex: '#18181B' },
      { name: 'Cobalt', hex: '#1D4ED8' },
      { name: 'Vermilion', hex: '#DC2626' },
      { name: 'Forest', hex: '#047857' },
    ],
  },
  {
    id: 'saas-dark',
    label: 'SaaS Dark UI',
    swatches: [
      { name: 'Canvas', hex: '#0B1120' },
      { name: 'Surface', hex: '#1E293B' },
      { name: 'Muted', hex: '#94A3B8' },
      { name: 'White', hex: '#F8FAFC' },
      { name: 'Sky', hex: '#38BDF8' },
      { name: 'Violet', hex: '#A78BFA' },
      { name: 'Amber', hex: '#FBBF24' },
    ],
  },
  {
    id: 'brand',
    label: 'Warm Brand System',
    swatches: [
      { name: 'Snow', hex: '#FFFFFF' },
      { name: 'Sand', hex: '#FEF3C7' },
      { name: 'Coral', hex: '#F97316' },
      { name: 'Rose', hex: '#E11D48' },
      { name: 'Plum', hex: '#581C87' },
      { name: 'Charcoal', hex: '#111827' },
    ],
  },
]

function normalizeHex(raw: string): string | null {
  const s = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`.toUpperCase()
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) {
    return `#${s}`.toUpperCase()
  }
  return null
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

// WCAG 2.1 relative luminance & contrast ratio
function wcagLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function wcagContrast(fg: string, bg: string): number {
  const l1 = wcagLuminance(fg)
  const l2 = wcagLuminance(bg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

// APCA W3 0.0.98G-4g simplified perceptual Lc contrast (text on bg)
function apcaContrast(textHex: string, bgHex: string): number {
  const toY = (hex: string) => {
    const [r, g, b] = hexToRgb(hex)
    const y = 0.2126729 * (r / 255) ** 2.4 + 0.7151522 * (g / 255) ** 2.4 + 0.072175 * (b / 255) ** 2.4
    return y > 0.022 ? y : y + (0.022 - y) ** 1.414
  }
  const txtY = toY(textHex)
  const bgY = toY(bgHex)
  if (Math.abs(bgY - txtY) < 0.0005) return 0

  let sapc: number
  if (bgY > txtY) {
    sapc = (bgY ** 0.56 - txtY ** 0.57) * 1.14
    return sapc < 0.1 ? 0 : (sapc - 0.027) * 100
  }
  sapc = (bgY ** 0.65 - txtY ** 0.62) * 1.14
  return sapc > -0.1 ? 0 : (sapc + 0.027) * 100
}

function wcagGrade(ratio: number): 'AAA' | 'AA' | 'AA-L' | 'FAIL' {
  if (ratio >= 7) return 'AAA'
  if (ratio >= 4.5) return 'AA'
  if (ratio >= 3) return 'AA-L'
  return 'FAIL'
}

function normalizePair(
  pair: { fgIdx: number; bgIdx: number },
  length: number,
): { fgIdx: number; bgIdx: number } {
  if (length <= 1) return { fgIdx: 0, bgIdx: 0 }
  const fgIdx = Math.max(0, Math.min(pair.fgIdx, length - 1))
  let bgIdx = Math.max(0, Math.min(pair.bgIdx, length - 1))
  if (fgIdx === bgIdx) {
    bgIdx = fgIdx === 0 ? 1 : 0
  }
  return { fgIdx, bgIdx }
}

function parsePaletteText(raw: string): Swatch[] {
  const lines = raw.split(/\r?\n/)
  const out: Swatch[] = []
  let idx = 1
  for (const line of lines) {
    const matches = line.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)
    if (!matches) continue
    for (const m of matches) {
      const hex = normalizeHex(m)
      if (!hex) continue
      // Try to extract name from CSS var or label before the hex
      const varMatch = line.match(/--([a-zA-Z0-9_-]+)\s*:/)
      const labelMatch = line.match(/^([a-zA-Z0-9_\u4e00-\u9fff -]{1,24})\s*[:=]/)
      const name = varMatch?.[1] || labelMatch?.[1]?.trim() || `Color ${idx}`
      out.push({ id: `p-${idx}-${hex}`, name, hex })
      idx++
    }
  }
  return out.slice(0, 16)
}

const COPY: Record<
  LocaleId,
  {
    paletteTitle: string
    matrixTitle: string
    inspectorTitle: string
    exportTitle: string
    presets: string
    addSwatch: string
    bulkPaste: string
    bulkHint: string
    applyBulk: string
    metricMode: string
    filterLevel: string
    filterAll: string
    filterAALarge: string
    filterAA: string
    filterAAA: string
    rowHint: string
    statPairs: string
    statPassAA: string
    statPassAAA: string
    statApca60: string
    textLabel: string
    bgLabel: string
    sampleHeading: string
    sampleBody: string
    clickCellHint: string
  }
> = {
  en: {
    paletteTitle: 'Design System Palette',
    matrixTitle: 'N × N Contrast Matrix (Row = Text, Column = Background)',
    inspectorTitle: 'Selected Pair Preview',
    exportTitle: 'Accessible Pairings (CSS / JSON)',
    presets: 'Presets',
    addSwatch: 'Add Color',
    bulkPaste: 'Bulk Import Colors (HEX or CSS Variables)',
    bulkHint: 'Paste #hex codes or --token: #hex lines',
    applyBulk: 'Import Palette',
    metricMode: 'Display Metric',
    filterLevel: 'Minimum Level',
    filterAll: 'Show All Pairs',
    filterAALarge: 'AA Large (≥ 3.0:1)',
    filterAA: 'WCAG AA (≥ 4.5:1)',
    filterAAA: 'WCAG AAA (≥ 7.0:1)',
    rowHint: 'Text ↓ / BG →',
    statPairs: 'Total Pairs',
    statPassAA: 'WCAG AA (≥4.5)',
    statPassAAA: 'WCAG AAA (≥7.0)',
    statApca60: 'APCA |Lc| ≥ 60',
    textLabel: 'Foreground (Text)',
    bgLabel: 'Background',
    sampleHeading: 'Accessible Heading — 24px Bold',
    sampleBody: 'The quick brown fox jumps over the lazy dog. Clear visual hierarchy makes everyday interfaces effortless to scan.',
    clickCellHint: 'Click any cell in the matrix above to inspect typography contrast and copy CSS tokens.',
  },
  'zh-CN': {
    paletteTitle: '设计系统色板配置',
    matrixTitle: 'N × N 无障碍对比度矩阵（行 = 文字色，列 = 背景色）',
    inspectorTitle: '选中配色实时排版预览',
    exportTitle: '达标配色清单（JSON）',
    presets: '色板预设',
    addSwatch: '新增颜色',
    bulkPaste: '批量粘贴色值或 CSS 变量',
    bulkHint: '支持直接粘贴 #HEX 列表或 --color-xxx: #HEX',
    applyBulk: '导入色板',
    metricMode: '显示指标',
    filterLevel: '筛选门槛',
    filterAll: '显示全部组合',
    filterAALarge: '大字 AA (≥ 3.0:1)',
    filterAA: '正文 AA (≥ 4.5:1)',
    filterAAA: '增强 AAA (≥ 7.0:1)',
    rowHint: '文字 ↓ / 背景 →',
    statPairs: '总组合数',
    statPassAA: '通过 AA (≥4.5)',
    statPassAAA: '通过 AAA (≥7.0)',
    statApca60: 'APCA |Lc| ≥ 60',
    textLabel: '前景色（文字）',
    bgLabel: '背景色',
    sampleHeading: '无障碍可读性标题预览 — 24px 粗体',
    sampleBody: '清晰的明度对比不仅满足 WCAG 2.1 与 APCA 无障碍规范，也能让长文阅读与强光环境下的界面浏览更轻松。',
    clickCellHint: '点击矩阵中任意色块单元格，即可在此查看大字/正文实际渲染效果并复制 CSS 代码。',
  },
  ja: {
    paletteTitle: 'デザインシステム・カラーパレット',
    matrixTitle: 'N × N コントラストマトリクス（行 = 文字色、列 = 背景色）',
    inspectorTitle: '選択ペアのタイポグラフィ確認',
    exportTitle: '合格ペア一覧 (JSON)',
    presets: 'プリセット',
    addSwatch: '色を追加',
    bulkPaste: 'HEX / CSS 変数の一括読み込み',
    bulkHint: '#HEX や --token: #HEX 形式を貼り付け',
    applyBulk: 'パレット読込',
    metricMode: '表示指標',
    filterLevel: '最小基準フィルタ',
    filterAll: 'すべての組を表示',
    filterAALarge: 'AA 大文字 (≥ 3.0:1)',
    filterAA: 'WCAG AA (≥ 4.5:1)',
    filterAAA: 'WCAG AAA (≥ 7.0:1)',
    rowHint: '文字 ↓ / 背景 →',
    statPairs: '総組み合わせ数',
    statPassAA: 'AA 合格 (≥4.5)',
    statPassAAA: 'AAA 合格 (≥7.0)',
    statApca60: 'APCA |Lc| ≥ 60',
    textLabel: '前景色（文字）',
    bgLabel: '背景色',
    sampleHeading: 'アクセシブル見出しプレビュー — 24px Bold',
    sampleBody: '十分なコントラスト比を確保することで、あらゆる画面環境で読みやすく快適な UI 設計が可能になります。',
    clickCellHint: '上のマトリクスから任意のセルをクリックすると、実際の文字表示と CSS コードを確認できます。',
  },
}

export function ColorContrastMatrixTool() {
  const copy = useLocalizedCopy(COPY)

  const [swatches, setSwatches] = useState<Swatch[]>(() =>
    PALETTE_PRESETS[0].swatches.map((s, idx) => ({ id: `init-${idx}`, ...s })),
  )
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({})
  const [bulkText, setBulkText] = useState('')
  const [metricMode, setMetricMode] = useState<MetricMode>('both')
  const [filterLevel, setFilterLevel] = useState<FilterLevel>('all')
  const [selectedPair, setSelectedPair] = useState<{ fgIdx: number; bgIdx: number }>({
    fgIdx: 3,
    bgIdx: 0,
  })

  const matrix = useMemo(() => {
    return swatches.map((fg) =>
      swatches.map((bg) => {
        const ratio = wcagContrast(fg.hex, bg.hex)
        const apca = apcaContrast(fg.hex, bg.hex)
        return {
          ratio,
          grade: wcagGrade(ratio),
          apca,
          same: fg.hex === bg.hex,
        }
      }),
    )
  }, [swatches])

  const stats = useMemo(() => {
    let total = 0
    let aa = 0
    let aaa = 0
    let apca60 = 0
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (r === c) continue
        total++
        const cell = matrix[r][c]
        if (cell.ratio >= 4.5) aa++
        if (cell.ratio >= 7) aaa++
        if (Math.abs(cell.apca) >= 60) apca60++
      }
    }
    return { total, aa, aaa, apca60 }
  }, [matrix])

  const passingExport = useMemo(() => {
    const threshold =
      filterLevel === 'aaa' ? 7 : filterLevel === 'aa' ? 4.5 : filterLevel === 'aa-large' ? 3 : 4.5
    const pairs: Array<{
      text: string
      textHex: string
      background: string
      backgroundHex: string
      wcagRatio: number
      wcagGrade: string
      apcaLc: number
    }> = []
    for (let r = 0; r < swatches.length; r++) {
      for (let c = 0; c < swatches.length; c++) {
        if (r === c) continue
        const cell = matrix[r][c]
        if (cell.ratio >= threshold) {
          pairs.push({
            text: swatches[r].name,
            textHex: swatches[r].hex,
            background: swatches[c].name,
            backgroundHex: swatches[c].hex,
            wcagRatio: Number(cell.ratio.toFixed(2)),
            wcagGrade: cell.grade,
            apcaLc: Math.round(cell.apca),
          })
        }
      }
    }
    return JSON.stringify(pairs, null, 2)
  }, [swatches, matrix, filterLevel])

  const activePair = normalizePair(selectedPair, swatches.length)
  const fgSwatch = swatches[activePair.fgIdx]
  const bgSwatch = swatches[activePair.bgIdx]

  const removeSwatch = (idx: number) => {
    if (swatches.length <= 2) return
    const nextLen = swatches.length - 1
    const removedId = swatches[idx]?.id
    setSwatches((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== idx)))
    if (removedId) {
      setHexDrafts((prev) => {
        if (!(removedId in prev)) return prev
        const next = { ...prev }
        delete next[removedId]
        return next
      })
    }
    setSelectedPair((prev) => {
      const remap = (i: number) => (i > idx ? i - 1 : Math.min(i, nextLen - 1))
      let fgIdx = remap(prev.fgIdx)
      let bgIdx = remap(prev.bgIdx)
      if (fgIdx === bgIdx && nextLen >= 2) {
        if (prev.fgIdx === idx) {
          fgIdx = bgIdx === 0 ? 1 : 0
        } else {
          bgIdx = fgIdx === 0 ? 1 : 0
        }
      }
      return normalizePair({ fgIdx, bgIdx }, nextLen)
    })
  }
  const inspectedCell =
    fgSwatch && bgSwatch
      ? {
          ratio: wcagContrast(fgSwatch.hex, bgSwatch.hex),
          grade: wcagGrade(wcagContrast(fgSwatch.hex, bgSwatch.hex)),
          apca: apcaContrast(fgSwatch.hex, bgSwatch.hex),
        }
      : null

  const pairCss =
    fgSwatch && bgSwatch
      ? `color: ${fgSwatch.hex}; /* ${fgSwatch.name} */\nbackground-color: ${bgSwatch.hex}; /* ${bgSwatch.name} */`
      : ''

  const cellPassesFilter = (ratio: number): boolean => {
    if (filterLevel === 'all') return true
    if (filterLevel === 'aa-large') return ratio >= 3
    if (filterLevel === 'aa') return ratio >= 4.5
    return ratio >= 7
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statPairs} value={stats.total} />
        <StatTile label={copy.statPassAA} value={stats.aa} />
        <StatTile label={copy.statPassAAA} value={stats.aaa} />
        <StatTile label={copy.statApca60} value={stats.apca60} />
      </div>

      <ToolPanel
        title={copy.paletteTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {PALETTE_PRESETS.map((p) => (
              <ToolButton
                key={p.id}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSwatches(p.swatches.map((s, i) => ({ id: `${p.id}-${i}`, ...s })))
                  setHexDrafts({})
                  setSelectedPair({ fgIdx: Math.min(3, p.swatches.length - 1), bgIdx: 0 })
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{p.label}</span>
              </ToolButton>
            ))}
            <ToolButton
              variant="primary"
              size="sm"
              disabled={swatches.length >= 16}
              onClick={() =>
                setSwatches((prev) => [
                  ...prev,
                  { id: `c-${Date.now()}`, name: `Color ${prev.length + 1}`, hex: '#0EA5E9' },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addSwatch}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="grid gap-2 sm:grid-cols-2 lg:col-span-8">
            {swatches.map((sw, idx) => (
              <div
                key={sw.id}
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-1.5"
              >
                <input
                  type="color"
                  value={sw.hex}
                  onChange={(e) => {
                    const nextHex = e.target.value.toUpperCase()
                    setSwatches((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, hex: nextHex } : item)),
                    )
                    setHexDrafts((prev) => {
                      if (!(sw.id in prev)) return prev
                      const next = { ...prev }
                      delete next[sw.id]
                      return next
                    })
                  }}
                  className="h-7 w-7 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                />
                <ToolInput
                  size="sm"
                  value={sw.name}
                  onChange={(e) =>
                    setSwatches((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                    )
                  }
                  className="min-w-0 flex-1 py-1"
                />
                <ToolInput
                  size="sm"
                  value={hexDrafts[sw.id] ?? sw.hex}
                  onChange={(e) => {
                    const raw = e.target.value
                    setHexDrafts((prev) => ({ ...prev, [sw.id]: raw }))
                    const normalized = normalizeHex(raw)
                    if (normalized) {
                      setSwatches((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, hex: normalized } : item)),
                      )
                    }
                  }}
                  onBlur={() => {
                    setHexDrafts((prev) => {
                      if (!(sw.id in prev)) return prev
                      const next = { ...prev }
                      delete next[sw.id]
                      return next
                    })
                  }}
                  className="w-24 py-1 pt-mono uppercase"
                />
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={swatches.length <= 2}
                  onClick={() => removeSwatch(idx)}
                  className="!px-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            ))}
          </div>

          <div className="space-y-2 lg:col-span-4">
            <ToolField label={copy.bulkPaste} hint={copy.bulkHint}>
              <ToolTextarea
                rows={4}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'--bg: #FFFFFF;\n--ink: #0F172A;\n--brand: #2563EB;'}
                className="pt-mono text-xs"
              />
            </ToolField>
            <ToolButton
              variant="secondary"
              size="sm"
              disabled={!bulkText.trim()}
              onClick={() => {
                const parsed = parsePaletteText(bulkText)
                if (parsed.length >= 2) {
                  setSwatches(parsed)
                  setHexDrafts({})
                  setSelectedPair({ fgIdx: 1, bgIdx: 0 })
                }
              }}
            >
              {copy.applyBulk}
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        title={copy.matrixTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolSelect
              size="sm"
              value={metricMode}
              onChange={(e) => setMetricMode(e.target.value as MetricMode)}
              className="w-auto max-w-full"
            >
              <option value="both">WCAG + APCA</option>
              <option value="wcag">WCAG 2.1</option>
              <option value="apca">APCA Lc</option>
            </ToolSelect>
            <ToolSelect
              size="sm"
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value as FilterLevel)}
              className="w-auto max-w-full"
            >
              <option value="all">{copy.filterAll}</option>
              <option value="aa-large">{copy.filterAALarge}</option>
              <option value="aa">{copy.filterAA}</option>
              <option value="aaa">{copy.filterAAA}</option>
            </ToolSelect>
          </div>
        }
      >
        <div className="overflow-x-auto border border-[var(--pt-border)]">
          <table className="w-full border-collapse text-center text-xs">
            <thead>
              <tr>
                <th className="min-w-[110px] border-b border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-2 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {copy.rowHint}
                </th>
                {swatches.map((bg) => (
                  <th
                    key={`col-${bg.id}`}
                    className="min-w-[92px] border-b border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-2 last:border-r-0"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span
                        className="h-3 w-3 shrink-0 border border-black/25"
                        style={{ background: bg.hex }}
                      />
                      <span className="truncate font-bold text-[var(--pt-ink)]">{bg.name}</span>
                    </div>
                    <div className="pt-mono text-[0.75rem] font-normal text-[var(--pt-ink-muted)]">
                      {bg.hex}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {swatches.map((fg, rIdx) => (
                <tr key={`row-${fg.id}`} className="border-b border-[var(--pt-border)] last:border-b-0">
                  <th className="border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-2 text-left">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 shrink-0 border border-black/25"
                        style={{ background: fg.hex }}
                      />
                      <span className="truncate font-bold text-[var(--pt-ink)]">{fg.name}</span>
                    </div>
                    <div className="pt-mono text-[0.75rem] font-normal text-[var(--pt-ink-muted)]">
                      {fg.hex}
                    </div>
                  </th>
                  {swatches.map((bg, cIdx) => {
                    const cell = matrix[rIdx][cIdx]
                    const isSelf = rIdx === cIdx
                    const passes = !isSelf && cellPassesFilter(cell.ratio)
                    const isSelected = activePair.fgIdx === rIdx && activePair.bgIdx === cIdx

                    if (isSelf) {
                      return (
                        <td
                          key={`cell-${rIdx}-${cIdx}`}
                          className="border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] last:border-r-0"
                        >
                          —
                        </td>
                      )
                    }

                    return (
                      <td
                        key={`cell-${rIdx}-${cIdx}`}
                        className="border-r border-[var(--pt-border)] p-1 last:border-r-0"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedPair({ fgIdx: rIdx, bgIdx: cIdx })}
                          className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-xs px-1.5 py-2 transition ${
                            isSelected ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : ''
                          } ${passes ? 'opacity-100' : 'opacity-20'}`}
                          style={{ background: bg.hex, color: fg.hex }}
                        >
                          <span className="text-sm leading-none font-extrabold">Aa</span>
                          {(metricMode === 'wcag' || metricMode === 'both') && (
                            <span className="mt-1 pt-mono text-[0.75rem] font-bold">
                              {`${cell.ratio.toFixed(1)} · ${cell.grade}`}
                            </span>
                          )}
                          {(metricMode === 'apca' || metricMode === 'both') && (
                            <span className="pt-mono text-[0.75rem] opacity-85">
                              {`Lc ${Math.round(cell.apca)}`}
                            </span>
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.inspectorTitle}
          className="lg:col-span-6"
          actions={pairCss ? <CopyButton value={pairCss} /> : undefined}
        >
          {fgSwatch && bgSwatch && inspectedCell ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone={inspectedCell.ratio >= 4.5 ? 'success' : 'danger'}>
                  {`WCAG ${inspectedCell.ratio.toFixed(2)}:1 (${inspectedCell.grade})`}
                </ToolBadge>
                <ToolBadge tone={Math.abs(inspectedCell.apca) >= 60 ? 'accent' : 'neutral'}>
                  {`APCA Lc ${Math.round(inspectedCell.apca)}`}
                </ToolBadge>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {`${fgSwatch.name} (${fgSwatch.hex}) on ${bgSwatch.name} (${bgSwatch.hex})`}
                </span>
              </div>

              <div
                className="border border-[var(--pt-border)] p-5"
                style={{ background: bgSwatch.hex, color: fgSwatch.hex }}
              >
                <div className="text-xl font-bold leading-snug">{copy.sampleHeading}</div>
                <p className="mt-2 text-sm leading-relaxed">{copy.sampleBody}</p>
                <div className="mt-3 pt-mono text-xs opacity-90">
                  {`color: ${fgSwatch.hex}; background: ${bgSwatch.hex};`}
                </div>
              </div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.clickCellHint}</p>
            </div>
          ) : null}
        </ToolPanel>

        <ToolPanel
          title={copy.exportTitle}
          className="lg:col-span-6"
          actions={<CopyButton value={passingExport} />}
        >
          <CodeOutput value={passingExport} copyable={false} className="max-h-60 overflow-y-auto" />
        </ToolPanel>
      </div>
    </div>
  )
}
