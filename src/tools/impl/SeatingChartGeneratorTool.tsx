import {
  ArrowLeftRight,
  Download,
  Lock,
  Shuffle,
  Sparkles,
  Unlock,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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

type LayoutMode = 'classroom' | 'tables'

interface PairRule {
  a: string
  b: string
}

const DEMO_NAMES_EN = [
  'Alice', 'Ben', 'Chloe', 'Daniel', 'Elena', 'Frank',
  'Grace', 'Henry', 'Iris', 'Jack', 'Kelly', 'Leo',
  'Maya', 'Noah', 'Olivia', 'Paul', 'Quinn', 'Ruby',
].join('\n')

const DEMO_NAMES_ZH = [
  '林晓明', '陈思涵', '张宇航', '王语嫣', '李泽楷', '赵一诺',
  '周子墨', '吴嘉怡', '郑博文', '孙梦琪', '刘浩然', '黄诗涵',
  '徐梓轩', '朱若曦', '高俊杰', '胡婉清', '郭星辰', '何雨桐',
].join('\n')

const DEMO_NAMES_JA = [
  '佐藤 蓮', '鈴木 陽菜', '高橋 湊', '田中 結衣', '伊藤 蒼', '渡辺 芽依',
  '山本 樹', '中村 葵', '小林 悠真', '加藤 凛', '吉田 律', '山田 詩',
  '佐々木 朝陽', '山口 紬', '松本 碧', '井上 さくら', '木村 陽翔', '林 莉子',
].join('\n')

function parseNames(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const token of raw.split(/[\n,，;；]+/)) {
    const clean = token.trim()
    if (clean && !seen.has(clean)) {
      seen.add(clean)
      out.push(clean)
    }
  }
  return out
}

function parsePairs(raw: string): PairRule[] {
  const rules: PairRule[] = []
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const parts = trimmed.split(/\s*(?:&|\+|,|,|，|\/|-|×|vs)\s*/i).filter(Boolean)
    if (parts.length >= 2) {
      rules.push({ a: parts[0].trim(), b: parts[1].trim() })
    }
  }
  return rules
}

function areAdjacent(
  idxA: number,
  idxB: number,
  mode: LayoutMode,
  cols: number,
  seatsPerTable: number,
): boolean {
  if (mode === 'tables') {
    return Math.floor(idxA / seatsPerTable) === Math.floor(idxB / seatsPerTable)
  }
  const rA = Math.floor(idxA / cols)
  const cA = idxA % cols
  const rB = Math.floor(idxB / cols)
  const cB = idxB % cols
  return Math.abs(rA - rB) + Math.abs(cA - cB) === 1
}

function scoreArrangement(
  seats: Array<string | null>,
  apartRules: PairRule[],
  togetherRules: PairRule[],
  mode: LayoutMode,
  cols: number,
  seatsPerTable: number,
): { violations: number; apartBroken: number; togetherBroken: number } {
  const pos = new Map<string, number>()
  seats.forEach((name, idx) => {
    if (name) pos.set(name, idx)
  })

  let apartBroken = 0
  for (const r of apartRules) {
    const ia = pos.get(r.a)
    const ib = pos.get(r.b)
    if (ia !== undefined && ib !== undefined && areAdjacent(ia, ib, mode, cols, seatsPerTable)) {
      apartBroken += 1
    }
  }

  let togetherBroken = 0
  for (const r of togetherRules) {
    const ia = pos.get(r.a)
    const ib = pos.get(r.b)
    if (ia !== undefined && ib !== undefined && !areAdjacent(ia, ib, mode, cols, seatsPerTable)) {
      togetherBroken += 1
    }
  }

  return {
    violations: apartBroken + togetherBroken,
    apartBroken,
    togetherBroken,
  }
}

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function solveSeating(
  names: string[],
  totalSeats: number,
  lockedMap: Record<number, string>,
  apartRules: PairRule[],
  togetherRules: PairRule[],
  mode: LayoutMode,
  cols: number,
  seatsPerTable: number,
): { seats: Array<string | null>; violations: number; attempts: number } {
  const lockedNames = new Set(Object.values(lockedMap))
  const freeNames = names.filter((n) => !lockedNames.has(n))
  const freeSlotIndices: number[] = []
  for (let i = 0; i < totalSeats; i++) {
    if (!(i in lockedMap)) freeSlotIndices.push(i)
  }

  let bestSeats: Array<string | null> = Array(totalSeats).fill(null)
  let bestScore = Number.POSITIVE_INFINITY
  const maxAttempts = apartRules.length + togetherRules.length > 0 ? 450 : 1
  let attempts = 0

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attempts = attempt
    const candidate: Array<string | null> = Array(totalSeats).fill(null)
    for (const [slotStr, person] of Object.entries(lockedMap)) {
      const slot = Number(slotStr)
      if (slot >= 0 && slot < totalSeats) candidate[slot] = person
    }
    const shuffled = fisherYates(freeNames)
    freeSlotIndices.forEach((slotIdx, i) => {
      candidate[slotIdx] = shuffled[i] ?? null
    })

    const { violations } = scoreArrangement(
      candidate,
      apartRules,
      togetherRules,
      mode,
      cols,
      seatsPerTable,
    )
    if (violations < bestScore) {
      bestScore = violations
      bestSeats = candidate
      if (bestScore === 0) break
    }
  }

  return { seats: bestSeats, violations: bestScore, attempts }
}

const COPY: Record<
  LocaleId,
  {
    setupTitle: string
    setupEyebrow: string
    namesLabel: string
    namesHint: string
    layoutLabel: string
    layoutClassroom: string
    layoutTables: string
    rowsLabel: string
    colsLabel: string
    tableCountLabel: string
    seatsPerTableLabel: string
    apartLabel: string
    apartPlaceholder: string
    togetherLabel: string
    togetherPlaceholder: string
    shuffleBtn: string
    loadDemoBtn: string
    clearLocksBtn: string
    chartTitle: string
    chartEyebrow: string
    stageLabel: string
    tableTitle: (n: number) => string
    emptySeat: string
    swapHint: string
    exportCsv: string
    copyMarkdown: string
    statPeople: string
    statSeats: string
    statLocked: string
    statRules: string
    rulesOk: string
    rulesConflict: (n: number) => string
    lockSeatTitle: string
    unlockSeatTitle: string
  }
> = {
  en: {
    setupTitle: 'Roster, Layout & Constraint Rules',
    setupEyebrow: 'CLASSROOM GRID OR ROUND TABLES · KEEP-APART / KEEP-TOGETHER SOLVER',
    namesLabel: 'Participants (one per line or comma-separated)',
    namesHint: 'Duplicates automatically removed',
    layoutLabel: 'Seating Layout',
    layoutClassroom: 'Classroom / Exam Grid (Rows × Columns)',
    layoutTables: 'Round Banquet / Workshop Tables',
    rowsLabel: 'Rows',
    colsLabel: 'Columns',
    tableCountLabel: 'Number of Tables',
    seatsPerTableLabel: 'Seats per Table',
    apartLabel: 'Keep Apart (one pair per line, e.g. Alice & Ben)',
    apartPlaceholder: 'Alice & Ben\nJack / Leo',
    togetherLabel: 'Keep Together (one pair per line, e.g. Chloe & Maya)',
    togetherPlaceholder: 'Chloe & Maya',
    shuffleBtn: 'Shuffle Seating Chart',
    loadDemoBtn: 'Load 18-Person Demo',
    clearLocksBtn: 'Unlock All',
    chartTitle: 'Interactive Seating Chart',
    chartEyebrow: 'CLICK TWO SEATS TO SWAP · CLICK LOCK TO PIN VIP SEATS',
    stageLabel: 'FRONT / PODIUM / SCREEN',
    tableTitle: (n) => `Table ${n}`,
    emptySeat: 'Empty',
    swapHint: 'Click any seat to select, then click another seat to swap. Pin seats with the lock icon before re-shuffling.',
    exportCsv: 'Export CSV',
    copyMarkdown: 'Copy Markdown',
    statPeople: 'Participants',
    statSeats: 'Total Seats',
    statLocked: 'Pinned Seats',
    statRules: 'Constraint Check',
    rulesOk: 'All Satisfied',
    rulesConflict: (n) => `${n} Conflict(s)`,
    lockSeatTitle: 'Pin seat for next shuffle',
    unlockSeatTitle: 'Unpin seat',
  },
  'zh-CN': {
    setupTitle: '名单、布局与排座约束',
    setupEyebrow: '教室行列 / 圆桌分组 · 支持「避开相邻」与「尽量同组」约束求解',
    namesLabel: '人员名单（每行一人，或逗号分隔）',
    namesHint: '自动去除重复姓名',
    layoutLabel: '场地排布模式',
    layoutClassroom: '教室 / 考场网格（行 × 列）',
    layoutTables: '宴会圆桌 / 工作坊分组桌',
    rowsLabel: '排数（行）',
    colsLabel: '列数',
    tableCountLabel: '圆桌数量',
    seatsPerTableLabel: '每桌座位数',
    apartLabel: '避开相邻 / 不同桌（每行一对，如：林晓明 & 张宇航）',
    apartPlaceholder: '林晓明 & 张宇航\n李泽楷 / 周子墨',
    togetherLabel: '安排相邻 / 同桌（每行一对，如：陈思涵 & 王语嫣）',
    togetherPlaceholder: '陈思涵 & 王语嫣',
    shuffleBtn: '智能随机排座',
    loadDemoBtn: '载入 18 人示例',
    clearLocksBtn: '全部解锁',
    chartTitle: '可视化座位图',
    chartEyebrow: '点击两个座位即可互换 · 点击锁图标固定指定座位',
    stageLabel: '讲台 / 舞台 / 屏幕方向',
    tableTitle: (n) => `第 ${n} 桌`,
    emptySeat: '空座',
    swapHint: '点击任意两个座位可手动互换；点击卡片右上角小锁可将人物固定在该座位，再次随机时保持不动。',
    exportCsv: '导出 CSV',
    copyMarkdown: '复制 Markdown 表格',
    statPeople: '参与人数',
    statSeats: '总座位数',
    statLocked: '已固定座位',
    statRules: '约束满足状态',
    rulesOk: '全部满足',
    rulesConflict: (n) => `${n} 条冲突`,
    lockSeatTitle: '锁定此座位（下次随机不移动）',
    unlockSeatTitle: '取消锁定',
  },
  ja: {
    setupTitle: 'メンバー・レイアウト・制約ルール',
    setupEyebrow: '教室グリッド／円卓グループ · 離す・隣にする制約ソルバー搭載',
    namesLabel: '参加者リスト（1行1名またはカンマ区切り）',
    namesHint: '重複は自動除外',
    layoutLabel: '座席レイアウト',
    layoutClassroom: '教室・試験グリッド（行 × 列）',
    layoutTables: '円卓・ワークショップテーブル',
    rowsLabel: '行数',
    colsLabel: '列数',
    tableCountLabel: 'テーブル数',
    seatsPerTableLabel: '1卓あたり席数',
    apartLabel: '離すペア（1行1組、例: 佐藤 蓮 & 高橋 湊）',
    apartPlaceholder: '佐藤 蓮 & 高橋 湊',
    togetherLabel: '隣・同卓にするペア（1行1組）',
    togetherPlaceholder: '鈴木 陽菜 & 田中 結衣',
    shuffleBtn: '制約付きで席替え実行',
    loadDemoBtn: '18名デモを読込',
    clearLocksBtn: '固定を全解除',
    chartTitle: 'インタラクティブ座席表',
    chartEyebrow: '2席クリックで入れ替え · 鍵アイコンで指定席固定',
    stageLabel: '前方 / 黒板 / スクリーン',
    tableTitle: (n) => `テーブル ${n}`,
    emptySeat: '空席',
    swapHint: '任意の2つの席をクリックして手動交換できます。鍵アイコンで固定した席は再シャッフル時も維持されます。',
    exportCsv: 'CSV 書き出し',
    copyMarkdown: 'Markdown コピー',
    statPeople: '参加人数',
    statSeats: '総座席数',
    statLocked: '固定席数',
    statRules: '制約チェック',
    rulesOk: 'すべて達成',
    rulesConflict: (n) => `${n} 件の競合`,
    lockSeatTitle: 'この席を固定',
    unlockSeatTitle: '固定を解除',
  },
}

export function SeatingChartGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [namesText, setNamesText] = useState(DEMO_NAMES_EN)
  const [layout, setLayout] = useState<LayoutMode>('classroom')
  const [rows, setRows] = useState(4)
  const [cols, setCols] = useState(5)
  const [tableCount, setTableCount] = useState(4)
  const [seatsPerTable, setSeatsPerTable] = useState(5)
  const [apartText, setApartText] = useState('Alice & Ben\nJack & Leo')
  const [togetherText, setTogetherText] = useState('Chloe & Maya')

  const [lockedMap, setLockedMap] = useState<Record<number, string>>({})
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

  const names = useMemo(() => parseNames(namesText), [namesText])
  const apartRules = useMemo(() => parsePairs(apartText), [apartText])
  const togetherRules = useMemo(() => parsePairs(togetherText), [togetherText])

  const totalSeats = layout === 'classroom' ? rows * cols : tableCount * seatsPerTable

  const [seats, setSeats] = useState<Array<string | null>>(() => {
    const initial = parseNames(DEMO_NAMES_EN)
    return Array.from({ length: 20 }, (_, i) => initial[i] ?? null)
  })

  const activeSeats = useMemo(() => {
    if (seats.length === totalSeats) return seats
    const resized: Array<string | null> = Array(totalSeats).fill(null)
    for (let i = 0; i < Math.min(seats.length, totalSeats); i++) resized[i] = seats[i]
    return resized
  }, [seats, totalSeats])

  const evaluation = useMemo(
    () => scoreArrangement(activeSeats, apartRules, togetherRules, layout, cols, seatsPerTable),
    [activeSeats, apartRules, togetherRules, layout, cols, seatsPerTable],
  )

  const runShuffle = (
    overrideNames?: string[],
    overrideApart?: PairRule[],
    overrideTogether?: PairRule[],
    overrideLocks?: Record<number, string>,
  ) => {
    const useNames = overrideNames ?? names
    const useApart = overrideApart ?? apartRules
    const useTogether = overrideTogether ?? togetherRules
    const useLocks = overrideLocks ?? lockedMap

    // Clean locks that point to removed people or out-of-bounds slots
    const nameSet = new Set(useNames)
    const validLocks: Record<number, string> = {}
    for (const [k, v] of Object.entries(useLocks)) {
      const idx = Number(k)
      if (idx >= 0 && idx < totalSeats && nameSet.has(v)) {
        validLocks[idx] = v
      }
    }
    setLockedMap(validLocks)

    const result = solveSeating(
      useNames,
      totalSeats,
      validLocks,
      useApart,
      useTogether,
      layout,
      cols,
      seatsPerTable,
    )
    setSeats(result.seats)
    setSelectedIdx(null)
  }

  const handleSeatClick = (idx: number) => {
    if (selectedIdx === null) {
      setSelectedIdx(idx)
      return
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null)
      return
    }
    setSeats(() => {
      const next = [...activeSeats]
      ;[next[selectedIdx], next[idx]] = [next[idx], next[selectedIdx]]
      return next
    })
    setLockedMap((prev) => {
      const next = { ...prev }
      const aVal = activeSeats[selectedIdx]
      const bVal = activeSeats[idx]
      const aLocked = selectedIdx in next
      const bLocked = idx in next
      delete next[selectedIdx]
      delete next[idx]
      if (aLocked && bVal) next[selectedIdx] = bVal
      if (bLocked && aVal) next[idx] = aVal
      return next
    })
    setSelectedIdx(null)
  }

  const toggleLock = (idx: number, person: string | null) => {
    if (!person) return
    setLockedMap((prev) => {
      const next = { ...prev }
      if (idx in next) {
        delete next[idx]
      } else {
        next[idx] = person
      }
      return next
    })
  }

  const loadLocaleDemo = () => {
    const isZh = copy.shuffleBtn.includes('排座')
    const isJa = copy.shuffleBtn.includes('席替え')
    const sample = isZh ? DEMO_NAMES_ZH : isJa ? DEMO_NAMES_JA : DEMO_NAMES_EN
    const apart = isZh
      ? '林晓明 & 张宇航\n李泽楷 & 周子墨'
      : isJa
        ? '佐藤 蓮 & 高橋 湊'
        : 'Alice & Ben\nJack & Leo'
    const together = isZh
      ? '陈思涵 & 王语嫣'
      : isJa
        ? '鈴木 陽菜 & 田中 結衣'
        : 'Chloe & Maya'
    setNamesText(sample)
    setApartText(apart)
    setTogetherText(together)
    setLockedMap({})
    runShuffle(parseNames(sample), parsePairs(apart), parsePairs(together), {})
  }

  const markdownTable = useMemo(() => {
    if (layout === 'classroom') {
      const header = `| Row | ${Array.from({ length: cols }, (_, c) => `Col ${c + 1}`).join(' | ')} |`
      const sep = `| --- | ${Array.from({ length: cols }, () => '---').join(' | ')} |`
      const body = Array.from({ length: rows }, (_, r) => {
        const cells = Array.from({ length: cols }, (_, c) => activeSeats[r * cols + c] || '—')
        return `| R${r + 1} | ${cells.join(' | ')} |`
      })
      return [header, sep, ...body].join('\n')
    }
    const lines = ['| Table | Seats |', '| --- | --- |']
    for (let t = 0; t < tableCount; t++) {
      const members = activeSeats
        .slice(t * seatsPerTable, (t + 1) * seatsPerTable)
        .filter(Boolean)
        .join(', ')
      lines.push(`| Table ${t + 1} | ${members || '—'} |`)
    }
    return lines.join('\n')
  }, [activeSeats, layout, rows, cols, tableCount, seatsPerTable])

  const exportCsv = () => {
    const lines: string[] = []
    if (layout === 'classroom') {
      lines.push('Row,Column,SeatIndex,Participant,Locked')
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c
          const p = activeSeats[idx] || ''
          lines.push(`${r + 1},${c + 1},${idx + 1},"${p.replace(/"/g, '""')}",${idx in lockedMap ? 'Yes' : 'No'}`)
        }
      }
    } else {
      lines.push('Table,Seat,Participant,Locked')
      for (let t = 0; t < tableCount; t++) {
        for (let s = 0; s < seatsPerTable; s++) {
          const idx = t * seatsPerTable + s
          const p = activeSeats[idx] || ''
          lines.push(`${t + 1},${s + 1},"${p.replace(/"/g, '""')}",${idx in lockedMap ? 'Yes' : 'No'}`)
        }
      }
    }
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `seating-chart-${layout}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statPeople} value={names.length} />
        <StatTile label={copy.statSeats} value={totalSeats} />
        <StatTile label={copy.statLocked} value={Object.keys(lockedMap).length} />
        <StatTile
          label={copy.statRules}
          value={
            evaluation.violations === 0
              ? copy.rulesOk
              : copy.rulesConflict(evaluation.violations)
          }
        />
      </div>

      <ToolPanel
        title={copy.setupTitle}
        eyebrow={copy.setupEyebrow}
        actions={
          <div className="flex flex-wrap gap-2">
            <ToolButton variant="secondary" size="sm" onClick={loadLocaleDemo}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.loadDemoBtn}</span>
            </ToolButton>
            <ToolButton variant="primary" size="sm" onClick={() => runShuffle()}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.shuffleBtn}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ToolField label={copy.namesLabel} hint={copy.namesHint}>
              <ToolTextarea
                rows={7}
                value={namesText}
                onChange={(e) => setNamesText(e.target.value)}
              />
            </ToolField>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label={copy.layoutLabel} className="sm:col-span-3">
                <ToolSelect
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as LayoutMode)}
                >
                  <option value="classroom">{copy.layoutClassroom}</option>
                  <option value="tables">{copy.layoutTables}</option>
                </ToolSelect>
              </ToolField>

              {layout === 'classroom' ? (
                <>
                  <ToolField label={copy.rowsLabel}>
                    <ToolInput
                      type="number"
                      min={1}
                      max={12}
                      value={rows}
                      onChange={(e) => setRows(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    />
                  </ToolField>
                  <ToolField label={copy.colsLabel}>
                    <ToolInput
                      type="number"
                      min={1}
                      max={12}
                      value={cols}
                      onChange={(e) => setCols(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    />
                  </ToolField>
                </>
              ) : (
                <>
                  <ToolField label={copy.tableCountLabel}>
                    <ToolInput
                      type="number"
                      min={1}
                      max={20}
                      value={tableCount}
                      onChange={(e) => setTableCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                    />
                  </ToolField>
                  <ToolField label={copy.seatsPerTableLabel}>
                    <ToolInput
                      type="number"
                      min={2}
                      max={12}
                      value={seatsPerTable}
                      onChange={(e) => setSeatsPerTable(Math.max(2, Math.min(12, Number(e.target.value) || 2)))}
                    />
                  </ToolField>
                </>
              )}

              <div className="flex items-end">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => setLockedMap({})}
                  disabled={Object.keys(lockedMap).length === 0}
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>{copy.clearLocksBtn}</span>
                </ToolButton>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.apartLabel}>
                <ToolTextarea
                  rows={3}
                  value={apartText}
                  placeholder={copy.apartPlaceholder}
                  onChange={(e) => setApartText(e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.togetherLabel}>
                <ToolTextarea
                  rows={3}
                  value={togetherText}
                  placeholder={copy.togetherPlaceholder}
                  onChange={(e) => setTogetherText(e.target.value)}
                />
              </ToolField>
            </div>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        title={copy.chartTitle}
        eyebrow={copy.chartEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={markdownTable} label={copy.copyMarkdown} />
            <ToolButton variant="secondary" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.exportCsv}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--pt-ink-muted)]">{copy.swapHint}</span>
          <ToolBadge tone={evaluation.violations === 0 ? 'success' : 'danger'}>
            {evaluation.violations === 0
              ? copy.rulesOk
              : copy.rulesConflict(evaluation.violations)}
          </ToolBadge>
        </div>

        {layout === 'classroom' ? (
          <div className="space-y-3">
            <div className="mx-auto max-w-md rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-dark)] py-2 text-center pt-mono text-xs font-bold tracking-widest text-[var(--pt-surface-dark-ink,#f5f5f7)]">
              {copy.stageLabel}
            </div>
            <div
              className="grid gap-2.5"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {activeSeats.map((person, idx) => {
                const isSelected = selectedIdx === idx
                const isLocked = idx in lockedMap
                return (
                  <div
                    key={idx}
                    onClick={() => handleSeatClick(idx)}
                    className={`relative flex min-h-[72px] cursor-pointer flex-col justify-between rounded-xl border p-2.5 transition-all ${
                      isSelected
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] ring-2 ring-[var(--pt-accent)]'
                        : person
                          ? 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                          : 'border-dashed border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                        R{Math.floor(idx / cols) + 1}·C{(idx % cols) + 1}
                      </span>
                      {person && (
                        <button
                          type="button"
                          title={isLocked ? copy.unlockSeatTitle : copy.lockSeatTitle}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleLock(idx, person)
                          }}
                          className={`rounded p-0.5 transition ${
                            isLocked
                              ? 'text-[var(--pt-accent)]'
                              : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                          }`}
                        >
                          {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        </button>
                      )}
                    </div>
                    <div className="mt-1 truncate text-xs font-bold text-[var(--pt-ink)]">
                      {person || <span className="font-normal text-[var(--pt-ink-muted)]">{copy.emptySeat}</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: tableCount }, (_, t) => {
              const startIdx = t * seatsPerTable
              const members = activeSeats.slice(startIdx, startIdx + seatsPerTable)
              return (
                <div
                  key={t}
                  className="rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                      <Users className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                      <span>{copy.tableTitle(t + 1)}</span>
                    </div>
                    <ToolBadge tone="neutral">
                      {members.filter(Boolean).length}/{seatsPerTable}
                    </ToolBadge>
                  </div>
                  <div className="space-y-1.5">
                    {members.map((person, s) => {
                      const idx = startIdx + s
                      const isSelected = selectedIdx === idx
                      const isLocked = idx in lockedMap
                      return (
                        <div
                          key={idx}
                          onClick={() => handleSeatClick(idx)}
                          className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition ${
                            isSelected
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] ring-1 ring-[var(--pt-accent)]'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] hover:border-[var(--pt-border-strong)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">#{s + 1}</span>
                            <span className={person ? 'font-semibold text-[var(--pt-ink)]' : 'text-[var(--pt-ink-muted)]'}>
                              {person || copy.emptySeat}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {isSelected && <ArrowLeftRight className="h-3 w-3 text-[var(--pt-accent)]" />}
                            {person && (
                              <button
                                type="button"
                                title={isLocked ? copy.unlockSeatTitle : copy.lockSeatTitle}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleLock(idx, person)
                                }}
                                className={`rounded p-0.5 ${
                                  isLocked
                                    ? 'text-[var(--pt-accent)]'
                                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                                }`}
                              >
                                {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
