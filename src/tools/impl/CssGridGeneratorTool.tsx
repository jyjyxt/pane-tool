import { Code2, LayoutGrid, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface GridArea {
  id: string
  name: string
  rowStart: number // 1-based inclusive
  rowEnd: number // 1-based inclusive
  colStart: number // 1-based inclusive
  colEnd: number // 1-based inclusive
  colorIdx: number
}

interface GridPreset {
  id: string
  label: Record<LocaleId, string>
  cols: string[]
  rows: string[]
  colGap: number
  rowGap: number
  areas: GridArea[]
}

const AREA_PALETTE = [
  { bg: 'rgba(245, 50, 111, 0.22)', border: 'rgba(245, 50, 111, 0.72)' },
  { bg: 'rgba(132, 87, 234, 0.22)', border: 'rgba(132, 87, 234, 0.72)' },
  { bg: 'rgba(16, 168, 203, 0.22)', border: 'rgba(16, 168, 203, 0.72)' },
  { bg: 'rgba(184, 230, 45, 0.22)', border: 'rgba(130, 175, 16, 0.78)' },
  { bg: 'rgba(245, 158, 11, 0.22)', border: 'rgba(245, 158, 11, 0.75)' },
  { bg: 'rgba(236, 72, 153, 0.22)', border: 'rgba(236, 72, 153, 0.75)' },
  { bg: 'rgba(20, 184, 166, 0.22)', border: 'rgba(20, 184, 166, 0.75)' },
  { bg: 'rgba(99, 102, 241, 0.22)', border: 'rgba(99, 102, 241, 0.75)' },
]

const PRESETS: GridPreset[] = [
  {
    id: 'bento',
    label: { en: 'Bento Dashboard', 'zh-CN': 'Bento 仪表盘', ja: 'Bento ダッシュボード' },
    cols: ['1fr', '1fr', '1fr', '1fr'],
    rows: ['120px', '120px', '120px'],
    colGap: 16,
    rowGap: 16,
    areas: [
      { id: 'a1', name: 'hero', rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 2, colorIdx: 0 },
      { id: 'a2', name: 'metric-a', rowStart: 1, rowEnd: 1, colStart: 3, colEnd: 3, colorIdx: 1 },
      { id: 'a3', name: 'metric-b', rowStart: 1, rowEnd: 1, colStart: 4, colEnd: 4, colorIdx: 2 },
      { id: 'a4', name: 'chart', rowStart: 2, rowEnd: 3, colStart: 3, colEnd: 4, colorIdx: 3 },
      { id: 'a5', name: 'activity', rowStart: 3, rowEnd: 3, colStart: 1, colEnd: 2, colorIdx: 4 },
    ],
  },
  {
    id: 'holy-grail',
    label: { en: 'Holy Grail App', 'zh-CN': '经典圣杯布局', ja: 'ホーリー・グレイル' },
    cols: ['220px', '1fr', '240px'],
    rows: ['64px', '1fr', '56px'],
    colGap: 14,
    rowGap: 14,
    areas: [
      { id: 'h1', name: 'header', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 3, colorIdx: 0 },
      { id: 'h2', name: 'sidebar', rowStart: 2, rowEnd: 2, colStart: 1, colEnd: 1, colorIdx: 1 },
      { id: 'h3', name: 'main', rowStart: 2, rowEnd: 2, colStart: 2, colEnd: 2, colorIdx: 2 },
      { id: 'h4', name: 'aside', rowStart: 2, rowEnd: 2, colStart: 3, colEnd: 3, colorIdx: 4 },
      { id: 'h5', name: 'footer', rowStart: 3, rowEnd: 3, colStart: 1, colEnd: 3, colorIdx: 3 },
    ],
  },
  {
    id: 'magazine',
    label: { en: 'Editorial Magazine', 'zh-CN': '杂志专题排版', ja: 'マガジンレイアウト' },
    cols: ['1fr', '1fr', '1fr', '1fr'],
    rows: ['140px', '120px', '100px'],
    colGap: 18,
    rowGap: 18,
    areas: [
      { id: 'm1', name: 'lead-story', rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 3, colorIdx: 0 },
      { id: 'm2', name: 'rail-top', rowStart: 1, rowEnd: 1, colStart: 4, colEnd: 4, colorIdx: 1 },
      { id: 'm3', name: 'rail-mid', rowStart: 2, rowEnd: 2, colStart: 4, colEnd: 4, colorIdx: 2 },
      { id: 'm4', name: 'card-1', rowStart: 3, rowEnd: 3, colStart: 1, colEnd: 2, colorIdx: 3 },
      { id: 'm5', name: 'card-2', rowStart: 3, rowEnd: 3, colStart: 3, colEnd: 4, colorIdx: 4 },
    ],
  },
  {
    id: 'sidebar-cards',
    label: { en: 'Admin Sidebar', 'zh-CN': '后台侧栏 + 卡片', ja: '管理画面サイドバー' },
    cols: ['240px', '1fr', '1fr'],
    rows: ['64px', '140px', '180px'],
    colGap: 16,
    rowGap: 16,
    areas: [
      { id: 's1', name: 'nav', rowStart: 1, rowEnd: 3, colStart: 1, colEnd: 1, colorIdx: 1 },
      { id: 's2', name: 'topbar', rowStart: 1, rowEnd: 1, colStart: 2, colEnd: 3, colorIdx: 0 },
      { id: 's3', name: 'kpi-left', rowStart: 2, rowEnd: 2, colStart: 2, colEnd: 2, colorIdx: 2 },
      { id: 's4', name: 'kpi-right', rowStart: 2, rowEnd: 2, colStart: 3, colEnd: 3, colorIdx: 4 },
      { id: 's5', name: 'table', rowStart: 3, rowEnd: 3, colStart: 2, colEnd: 3, colorIdx: 3 },
    ],
  },
]

function sanitizeAreaName(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[^a-z]+/, '')
  return cleaned || fallback
}

function areasOverlap(a: Omit<GridArea, 'id' | 'name' | 'colorIdx'>, b: GridArea): boolean {
  return !(
    a.colEnd < b.colStart ||
    a.colStart > b.colEnd ||
    a.rowEnd < b.rowStart ||
    a.rowStart > b.rowEnd
  )
}

const COPY: Record<
  LocaleId,
  {
    controlsTitle: string
    presetsLabel: string
    columnsLabel: string
    rowsLabel: string
    colGapLabel: string
    rowGapLabel: string
    addCol: string
    addRow: string
    resetAreas: string
    canvasTitle: string
    canvasHint: string
    anchorHint: string
    areasTitle: string
    noAreas: string
    areaNameLabel: string
    deleteArea: string
    codeTitle: string
    tabCss: string
    tabTailwind: string
    tabHtml: string
    statGrid: string
    statAreas: string
    statGap: string
    statCoverage: string
    overlapWarn: string
    cancelSelect: string
  }
> = {
  en: {
    controlsTitle: 'Grid Tracks & Gap Controls',
    presetsLabel: 'Layout Presets',
    columnsLabel: 'Columns',
    rowsLabel: 'Rows',
    colGapLabel: 'Column Gap (px)',
    rowGapLabel: 'Row Gap (px)',
    addCol: 'Add Column',
    addRow: 'Add Row',
    resetAreas: 'Clear Areas',
    canvasTitle: 'Interactive Visual Grid Canvas',
    canvasHint:
      'Click any empty cell as the start corner, then click another empty cell to merge a named grid area. Click an existing area to rename or delete it.',
    anchorHint: 'Start cell selected — click an end cell to create a merged area.',
    areasTitle: 'Named Grid Areas',
    noAreas: 'No named areas yet. Click two cells on the grid above to draw your first area.',
    areaNameLabel: 'Area Name',
    deleteArea: 'Delete',
    codeTitle: 'Generated Code',
    tabCss: 'Pure CSS',
    tabTailwind: 'Tailwind CSS',
    tabHtml: 'HTML + CSS',
    statGrid: 'Grid Matrix',
    statAreas: 'Named Areas',
    statGap: 'Gap (Row × Col)',
    statCoverage: 'Cell Coverage',
    overlapWarn: 'Selection overlaps an existing area. Clear or pick non-overlapping cells.',
    cancelSelect: 'Cancel Selection',
  },
  'zh-CN': {
    controlsTitle: '网格轨道与间距配置',
    presetsLabel: '经典布局模板',
    columnsLabel: '列轨道 (Columns)',
    rowsLabel: '行轨道 (Rows)',
    colGapLabel: '列间距 (px)',
    rowGapLabel: '行间距 (px)',
    addCol: '添加列',
    addRow: '添加行',
    resetAreas: '清空区域',
    canvasTitle: '可视化网格画布',
    canvasHint:
      '点击任意空格作为起点，再点击另一空格即可合并生成命名区域；点击已有区域可重命名或删除。',
    anchorHint: '已选中起点单元格 — 请点击终点单元格完成区域合并。',
    areasTitle: '已命名网格区域 (grid-area)',
    noAreas: '暂无命名区域，请在上方画布中点击两个单元格绘制首个区域。',
    areaNameLabel: '区域名称',
    deleteArea: '删除',
    codeTitle: '生成代码',
    tabCss: '原生 CSS',
    tabTailwind: 'Tailwind CSS',
    tabHtml: '完整 HTML',
    statGrid: '网格维度',
    statAreas: '命名区域',
    statGap: '行列间距',
    statCoverage: '单元格覆盖率',
    overlapWarn: '所选范围与已有区域重叠，请重新选择空白单元格。',
    cancelSelect: '取消选择',
  },
  ja: {
    controlsTitle: 'グリッドトラック＆ギャップ設定',
    presetsLabel: 'プリセット',
    columnsLabel: '列トラック (Columns)',
    rowsLabel: '行トラック (Rows)',
    colGapLabel: '列ギャップ (px)',
    rowGapLabel: '行ギャップ (px)',
    addCol: '列を追加',
    addRow: '行を追加',
    resetAreas: 'エリア全消去',
    canvasTitle: 'インタラクティブ・グリッドキャンバス',
    canvasHint:
      '空きセルをクリックして始点を選び、別のセルをクリックしてエリアを結合します。既存エリアをクリックすると名前変更・削除できます。',
    anchorHint: '始点セルを選択中 — 終点セルをクリックしてエリアを作成してください。',
    areasTitle: '名前付きグリッドエリア',
    noAreas: 'エリアがまだありません。上のグリッドで2セルを選択して作成してください。',
    areaNameLabel: 'エリア名',
    deleteArea: '削除',
    codeTitle: '生成コード',
    tabCss: 'Pure CSS',
    tabTailwind: 'Tailwind CSS',
    tabHtml: 'HTML + CSS',
    statGrid: 'グリッド構成',
    statAreas: 'エリア数',
    statGap: 'ギャップ (行×列)',
    statCoverage: 'セル占有率',
    overlapWarn: '既存のエリアと重なっています。空いているセルを選んでください。',
    cancelSelect: '選択解除',
  },
}

export function CssGridGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const initial = PRESETS[0]

  const [cols, setCols] = useState<string[]>(initial.cols)
  const [rows, setRows] = useState<string[]>(initial.rows)
  const [colGap, setColGap] = useState<number>(initial.colGap)
  const [rowGap, setRowGap] = useState<number>(initial.rowGap)
  const [areas, setAreas] = useState<GridArea[]>(initial.areas)
  const [anchor, setAnchor] = useState<{ r: number; c: number } | null>(null)
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(null)
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(initial.areas[0]?.id ?? null)
  const [overlapMsg, setOverlapMsg] = useState<string>('')
  const [codeTab, setCodeTab] = useState<'css' | 'tailwind' | 'html'>('css')

  const applyPreset = (preset: GridPreset) => {
    setCols([...preset.cols])
    setRows([...preset.rows])
    setColGap(preset.colGap)
    setRowGap(preset.rowGap)
    setAreas(preset.areas.map((a) => ({ ...a })))
    setAnchor(null)
    setOverlapMsg('')
    setSelectedAreaId(preset.areas[0]?.id ?? null)
  }

  const updateColCount = (delta: number) => {
    setCols((prev) => {
      const nextCount = Math.min(8, Math.max(1, prev.length + delta))
      if (nextCount === prev.length) return prev
      const next =
        nextCount > prev.length
          ? [...prev, ...Array(nextCount - prev.length).fill('1fr')]
          : prev.slice(0, nextCount)
      setAreas((curr) =>
        curr
          .filter((a) => a.colStart <= nextCount)
          .map((a) => ({ ...a, colEnd: Math.min(a.colEnd, nextCount) })),
      )
      setAnchor(null)
      return next
    })
  }

  const updateRowCount = (delta: number) => {
    setRows((prev) => {
      const nextCount = Math.min(6, Math.max(1, prev.length + delta))
      if (nextCount === prev.length) return prev
      const next =
        nextCount > prev.length
          ? [...prev, ...Array(nextCount - prev.length).fill('120px')]
          : prev.slice(0, nextCount)
      setAreas((curr) =>
        curr
          .filter((a) => a.rowStart <= nextCount)
          .map((a) => ({ ...a, rowEnd: Math.min(a.rowEnd, nextCount) })),
      )
      setAnchor(null)
      return next
    })
  }

  const cellOwnerMap = useMemo(() => {
    const map = new Map<string, GridArea>()
    for (const area of areas) {
      for (let r = area.rowStart; r <= area.rowEnd; r++) {
        for (let c = area.colStart; c <= area.colEnd; c++) {
          map.set(`${r}-${c}`, area)
        }
      }
    }
    return map
  }, [areas])

  const handleCellClick = (r: number, c: number) => {
    setOverlapMsg('')
    const existing = cellOwnerMap.get(`${r}-${c}`)
    if (existing) {
      setSelectedAreaId(existing.id)
      setAnchor(null)
      return
    }
    if (!anchor) {
      setAnchor({ r, c })
      setSelectedAreaId(null)
      return
    }
    const rect = {
      rowStart: Math.min(anchor.r, r),
      rowEnd: Math.max(anchor.r, r),
      colStart: Math.min(anchor.c, c),
      colEnd: Math.max(anchor.c, c),
    }
    const collides = areas.some((a) => areasOverlap(rect, a))
    if (collides) {
      setOverlapMsg(copy.overlapWarn)
      setAnchor(null)
      return
    }
    const nextIdx = areas.length + 1
    const newArea: GridArea = {
      id: `area-${Date.now()}-${nextIdx}`,
      name: `area-${nextIdx}`,
      ...rect,
      colorIdx: areas.length % AREA_PALETTE.length,
    }
    setAreas((prev) => [...prev, newArea])
    setSelectedAreaId(newArea.id)
    setAnchor(null)
  }

  const previewRect = useMemo(() => {
    if (!anchor) return null
    const target = hoverCell ?? anchor
    return {
      rowStart: Math.min(anchor.r, target.r),
      rowEnd: Math.max(anchor.r, target.r),
      colStart: Math.min(anchor.c, target.c),
      colEnd: Math.max(anchor.c, target.c),
    }
  }, [anchor, hoverCell])

  const selectedArea = useMemo(
    () => areas.find((a) => a.id === selectedAreaId) ?? null,
    [areas, selectedAreaId],
  )

  const totalCells = cols.length * rows.length
  const coveredCells = cellOwnerMap.size
  const coveragePct = totalCells > 0 ? Math.round((coveredCells / totalCells) * 100) : 0

  const normCols = useMemo(() => cols.map((c) => c.trim() || '1fr'), [cols])
  const normRows = useMemo(() => rows.map((r) => r.trim() || '100px'), [rows])

  const generated = useMemo(() => {
    const safeNames = areas.map((a, idx) => sanitizeAreaName(a.name, `area-${idx + 1}`))
    // Ensure unique names without colliding with existing suffixed names
    const allocated = new Set<string>()
    const uniqueNames = safeNames.map((n) => {
      let candidate = n
      let suffix = 2
      while (allocated.has(candidate)) {
        candidate = `${n}-${suffix}`
        suffix += 1
      }
      allocated.add(candidate)
      return candidate
    })

    const matrix: string[][] = Array.from({ length: normRows.length }, () =>
      Array.from({ length: normCols.length }, () => '.'),
    )
    areas.forEach((a, idx) => {
      const name = uniqueNames[idx]
      for (let r = a.rowStart - 1; r <= a.rowEnd - 1; r++) {
        for (let c = a.colStart - 1; c <= a.colEnd - 1; c++) {
          if (matrix[r]?.[c] !== undefined) matrix[r][c] = name
        }
      }
    })

    const gapDecl =
      rowGap === colGap ? `  gap: ${rowGap}px;` : `  row-gap: ${rowGap}px;\n  column-gap: ${colGap}px;`
    const templateAreasBlock =
      areas.length > 0
        ? `  grid-template-areas:\n${matrix.map((row) => `    "${row.join(' ')}"`).join('\n')};\n`
        : ''

    const cssContainer = `.grid-layout {\n  display: grid;\n  grid-template-columns: ${normCols.join(' ')};\n  grid-template-rows: ${normRows.join(' ')};\n${gapDecl}\n${templateAreasBlock}}`
    const cssChildren = areas
      .map((a, idx) => {
        const name = uniqueNames[idx]
        return `.${name} {\n  grid-area: ${name}; /* row ${a.rowStart}/${a.rowEnd + 1}, col ${a.colStart}/${a.colEnd + 1} */\n}`
      })
      .join('\n\n')
    const pureCss = cssChildren ? `${cssContainer}\n\n${cssChildren}` : cssContainer

    // Tailwind snippet
    const encodeTwTrack = (track: string) => track.replace(/\s+/g, '_')
    const uniformCols = normCols.every((c) => c === '1fr')
    const twCols = uniformCols
      ? `grid-cols-${normCols.length}`
      : `grid-cols-[${normCols.map(encodeTwTrack).join('_')}]`
    const twRows = `grid-rows-[${normRows.map(encodeTwTrack).join('_')}]`
    const twGap =
      rowGap === colGap
        ? `gap-[${rowGap}px]`
        : `gap-y-[${rowGap}px] gap-x-[${colGap}px]`

    const twItems = areas
      .map((a, idx) => {
        const name = uniqueNames[idx]
        const colSpan = a.colEnd - a.colStart + 1
        const rowSpan = a.rowEnd - a.rowStart + 1
        const classes = [
          `col-start-${a.colStart}`,
          colSpan > 1 ? `col-span-${colSpan}` : '',
          `row-start-${a.rowStart}`,
          rowSpan > 1 ? `row-span-${rowSpan}` : '',
          'rounded-xl border p-4',
        ]
          .filter(Boolean)
          .join(' ')
        return `  <div class="${classes}">${name}</div>`
      })
      .join('\n')

    const tailwindHtml = `<div class="grid ${twCols} ${twRows} ${twGap}">\n${twItems || '  <!-- Add grid areas -->'}\n</div>`

    const htmlItems = areas
      .map((_, idx) => `  <section class="${uniqueNames[idx]}">${uniqueNames[idx]}</section>`)
      .join('\n')
    const fullHtml = `<div class="grid-layout">\n${htmlItems || '  <div>Item</div>'}\n</div>\n\n<style>\n${pureCss}\n</style>`

    return { pureCss, tailwindHtml, fullHtml }
  }, [areas, normCols, normRows, colGap, rowGap])

  const activeCode =
    codeTab === 'css'
      ? generated.pureCss
      : codeTab === 'tailwind'
        ? generated.tailwindHtml
        : generated.fullHtml

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="CSS GRID STUDIO"
        title={copy.controlsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <GridPresetButton key={p.id} preset={p} onClick={() => applyPreset(p)} />
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={copy.statGrid} value={`${cols.length} × ${rows.length}`} />
          <StatTile label={copy.statAreas} value={areas.length} />
          <StatTile label={copy.statGap} value={`${rowGap}px × ${colGap}px`} />
          <StatTile
            label={copy.statCoverage}
            value={`${coveragePct}%`}
            sub={`${coveredCells}/${totalCells}`}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="pt-label">
                {copy.columnsLabel} ({cols.length})
              </span>
              <div className="flex items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="ghost"
                  disabled={cols.length <= 1}
                  onClick={() => updateColCount(-1)}
                >
                  −
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="secondary"
                  disabled={cols.length >= 8}
                  onClick={() => updateColCount(1)}
                >
                  <Plus className="h-3 w-3" />
                  {copy.addCol}
                </ToolButton>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {cols.map((val, idx) => (
                <div key={idx} className="flex flex-col gap-1">
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    C{idx + 1}
                  </span>
                  <ToolInput
                    value={val}
                    className="pt-mono text-xs"
                    onChange={(e) => {
                      const v = e.target.value
                      setCols((prev) => prev.map((c, i) => (i === idx ? v : c)))
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="pt-label">
                {copy.rowsLabel} ({rows.length})
              </span>
              <div className="flex items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="ghost"
                  disabled={rows.length <= 1}
                  onClick={() => updateRowCount(-1)}
                >
                  −
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="secondary"
                  disabled={rows.length >= 6}
                  onClick={() => updateRowCount(1)}
                >
                  <Plus className="h-3 w-3" />
                  {copy.addRow}
                </ToolButton>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {rows.map((val, idx) => (
                <div key={idx} className="flex flex-col gap-1">
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    R{idx + 1}
                  </span>
                  <ToolInput
                    value={val}
                    className="pt-mono text-xs"
                    onChange={(e) => {
                      const v = e.target.value
                      setRows((prev) => prev.map((r, i) => (i === idx ? v : r)))
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ToolField label={copy.colGapLabel} hint={`${colGap}px`}>
            <input
              type="range"
              min={0}
              max={48}
              value={colGap}
              onChange={(e) => setColGap(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
          <ToolField label={copy.rowGapLabel} hint={`${rowGap}px`}>
            <input
              type="range"
              min={0}
              max={48}
              value={rowGap}
              onChange={(e) => setRowGap(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="VISUAL BUILDER"
        title={copy.canvasTitle}
        actions={
          <div className="flex items-center gap-1.5">
            {anchor && (
              <ToolButton size="sm" variant="secondary" onClick={() => setAnchor(null)}>
                {copy.cancelSelect}
              </ToolButton>
            )}
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setAreas([])
                setAnchor(null)
                setSelectedAreaId(null)
                setOverlapMsg('')
              }}
            >
              <RotateCcw className="h-3 w-3" />
              {copy.resetAreas}
            </ToolButton>
          </div>
        }
      >
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">
          {anchor ? copy.anchorHint : copy.canvasHint}
        </p>
        {overlapMsg && (
          <div className="mb-3 rounded-lg border border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {overlapMsg}
          </div>
        )}

        <div
          className="relative overflow-x-auto rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 p-4"
          onMouseLeave={() => setHoverCell(null)}
        >
          <div
            className="grid min-h-[260px] min-w-[420px]"
            style={{
              gridTemplateColumns: normCols.join(' '),
              gridTemplateRows: normRows.join(' '),
              columnGap: `${colGap}px`,
              rowGap: `${rowGap}px`,
            }}
          >
            {/* Empty background cells */}
            {Array.from({ length: rows.length }, (_, rIdx) =>
              Array.from({ length: cols.length }, (_, cIdx) => {
                const r = rIdx + 1
                const c = cIdx + 1
                const owner = cellOwnerMap.get(`${r}-${c}`)
                if (owner) return null
                const inPreview =
                  previewRect &&
                  r >= previewRect.rowStart &&
                  r <= previewRect.rowEnd &&
                  c >= previewRect.colStart &&
                  c <= previewRect.colEnd
                const isAnchor = anchor?.r === r && anchor?.c === c
                return (
                  <button
                    key={`cell-${r}-${c}`}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    onMouseEnter={() => setHoverCell({ r, c })}
                    style={{ gridRow: `${r} / ${r + 1}`, gridColumn: `${c} / ${c + 1}` }}
                    className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed text-xs transition-colors ${
                      isAnchor
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/25 text-[var(--pt-ink)]'
                        : inPreview
                          ? 'border-[var(--pt-accent)]/80 bg-[var(--pt-accent)]/15 text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)]/50 text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)]/60 hover:bg-[var(--pt-surface-elevated)]'
                    }`}
                  >
                    <span className="pt-mono text-xs font-semibold">
                      {r},{c}
                    </span>
                  </button>
                )
              }),
            )}

            {/* Named merged areas */}
            {areas.map((area) => {
              const palette = AREA_PALETTE[area.colorIdx % AREA_PALETTE.length]
              const isSelected = area.id === selectedAreaId
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    setSelectedAreaId(area.id)
                    setAnchor(null)
                    setOverlapMsg('')
                  }}
                  style={{
                    gridRow: `${area.rowStart} / ${area.rowEnd + 1}`,
                    gridColumn: `${area.colStart} / ${area.colEnd + 1}`,
                    backgroundColor: palette.bg,
                    borderColor: isSelected ? 'var(--pt-accent)' : palette.border,
                  }}
                  className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 p-2 text-center transition-transform ${
                    isSelected ? 'ring-2 ring-[var(--pt-accent)]/40' : ''
                  }`}
                >
                  <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    .{sanitizeAreaName(area.name, 'area')}
                  </span>
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-soft)]">
                    {area.rowStart}/{area.colStart} → {area.rowEnd + 1}/{area.colEnd + 1}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Selected area editor + chips */}
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {areas.length === 0 ? (
              <span className="text-xs text-[var(--pt-ink-muted)]">{copy.noAreas}</span>
            ) : (
              areas.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedAreaId(area.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 pt-mono text-xs font-semibold transition-colors ${
                    area.id === selectedAreaId
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                  }`}
                >
                  <LayoutGrid className="h-3 w-3" />
                  {area.name}
                </button>
              ))
            )}
          </div>

          {selectedArea && (
            <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-3">
              <ToolField label={copy.areaNameLabel} className="min-w-[180px] flex-1">
                <ToolInput
                  value={selectedArea.name}
                  className="pt-mono text-xs"
                  onChange={(e) => {
                    const nextName = e.target.value
                    setAreas((prev) =>
                      prev.map((a) => (a.id === selectedArea.id ? { ...a, name: nextName } : a)),
                    )
                  }}
                />
              </ToolField>
              <ToolBadge tone="neutral">
                grid-row: {selectedArea.rowStart} / {selectedArea.rowEnd + 1}
              </ToolBadge>
              <ToolBadge tone="neutral">
                grid-column: {selectedArea.colStart} / {selectedArea.colEnd + 1}
              </ToolBadge>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setAreas((prev) => prev.filter((a) => a.id !== selectedArea.id))
                  setSelectedAreaId(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.deleteArea}
              </ToolButton>
            </div>
          )}
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="EXPORT"
        title={copy.codeTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={codeTab === 'css' ? 'primary' : 'ghost'}
              onClick={() => setCodeTab('css')}
            >
              <Code2 className="h-3 w-3" />
              {copy.tabCss}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={codeTab === 'tailwind' ? 'primary' : 'ghost'}
              onClick={() => setCodeTab('tailwind')}
            >
              {copy.tabTailwind}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={codeTab === 'html' ? 'primary' : 'ghost'}
              onClick={() => setCodeTab('html')}
            >
              {copy.tabHtml}
            </ToolButton>
            <CopyButton value={activeCode} />
          </div>
        }
      >
        <CodeOutput value={activeCode} copyable={false} />
      </ToolPanel>
    </div>
  )
}

function GridPresetButton({
  preset,
  onClick,
}: {
  preset: GridPreset
  onClick: () => void
}) {
  const label = useLocalizedCopy(preset.label)
  return (
    <ToolButton size="sm" variant="ghost" onClick={onClick}>
      <Sparkles className="h-3 w-3" />
      <span>{label}</span>
    </ToolButton>
  )
}
