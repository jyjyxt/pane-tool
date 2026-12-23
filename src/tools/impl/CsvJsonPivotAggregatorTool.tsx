import {
  BarChart3,
  Download,
  Filter,
  Table2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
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

type AggFn = 'sum' | 'count' | 'avg' | 'min' | 'max' | 'median' | 'distinct'
type SortDir = 'desc' | 'asc' | 'alpha'

interface ParsedDataset {
  columns: string[]
  numericColumns: string[]
  rows: Array<Record<string, string>>
  format: 'csv' | 'tsv' | 'json'
  error?: string
}

const SAMPLE_SAAS = `region,plan,channel,mrr,seats
North America,Pro,Organic,12400,42
North America,Enterprise,Outbound,38000,150
North America,Starter,Organic,3200,28
Europe,Pro,Partner,9800,34
Europe,Enterprise,Outbound,26500,110
Europe,Starter,Paid,2100,19
APAC,Pro,Organic,8600,31
APAC,Enterprise,Partner,19400,82
APAC,Starter,Organic,2900,25
LATAM,Pro,Paid,4300,16
LATAM,Starter,Organic,1450,12`

const SAMPLE_ORDERS = `category,warehouse,status,revenue,units
Electronics,East,Shipped,1840,6
Electronics,West,Shipped,2490,8
Electronics,East,Returned,320,1
Home,East,Shipped,940,12
Home,West,Shipped,1120,15
Apparel,West,Shipped,680,19
Apparel,East,Shipped,510,14
Apparel,East,Pending,290,7`

const SAMPLE_API = `[
  {"service": "auth", "region": "us-east", "status": "200", "latency_ms": 42},
  {"service": "auth", "region": "eu-west", "status": "200", "latency_ms": 68},
  {"service": "billing", "region": "us-east", "status": "200", "latency_ms": 115},
  {"service": "billing", "region": "us-east", "status": "500", "latency_ms": 490},
  {"service": "search", "region": "ap-east", "status": "200", "latency_ms": 84},
  {"service": "search", "region": "eu-west", "status": "200", "latency_ms": 96},
  {"service": "search", "region": "us-east", "status": "200", "latency_ms": 58}
]`

const COPY: Record<
  LocaleId,
  {
    eyebrowSource: string
    titleSource: string
    eyebrowConfig: string
    titleConfig: string
    eyebrowResult: string
    titleResult: string
    uploadFile: string
    presetSaas: string
    presetOrders: string
    presetApi: string
    dataLabel: string
    dataHint: string
    rowFieldLabel: string
    colFieldLabel: string
    noPivotCol: string
    valFieldLabel: string
    aggLabel: string
    sortLabel: string
    filterFieldLabel: string
    filterValueLabel: string
    allRowsOption: string
    filterPlaceholder: string
    aggSum: string
    aggCount: string
    aggAvg: string
    aggMin: string
    aggMax: string
    aggMedian: string
    aggDistinct: string
    sortDesc: string
    sortAsc: string
    sortAlpha: string
    statRows: string
    statGroups: string
    statGrand: string
    statTopGroup: string
    colTotal: string
    colShare: string
    rowGrandTotal: string
    exportCsv: string
    copyMd: string
    copyJson: string
    emptyData: string
  }
> = {
  en: {
    eyebrowSource: 'Local Tabular Input',
    titleSource: 'Paste or Upload CSV, TSV, or JSON Array',
    eyebrowConfig: 'Pivot & Aggregation Controls',
    titleConfig: 'Group By, Cross-Tab Column, Metric & Filter',
    eyebrowResult: 'Aggregated Pivot Table',
    titleResult: 'Live Summary Matrix & Visual Share Bars',
    uploadFile: 'Upload CSV/JSON',
    presetSaas: 'SaaS MRR',
    presetOrders: 'Orders CSV',
    presetApi: 'API JSON',
    dataLabel: 'Raw CSV / TSV / JSON array data',
    dataHint: 'Auto-detects comma, tab, semicolon delimiters or JSON array objects',
    rowFieldLabel: 'Row Group By',
    colFieldLabel: 'Column Pivot (optional 2D matrix)',
    noPivotCol: '— None (1D Group By) —',
    valFieldLabel: 'Value Column',
    aggLabel: 'Aggregation',
    sortLabel: 'Sort Rows',
    filterFieldLabel: 'Quick Filter Column',
    filterValueLabel: 'Contains Value',
    allRowsOption: '— No Filter —',
    filterPlaceholder: 'e.g. Shipped or 200',
    aggSum: 'Sum',
    aggCount: 'Count (Rows)',
    aggAvg: 'Average (Mean)',
    aggMin: 'Minimum',
    aggMax: 'Maximum',
    aggMedian: 'Median',
    aggDistinct: 'Distinct Count',
    sortDesc: 'Total High → Low',
    sortAsc: 'Total Low → High',
    sortAlpha: 'Group Name A → Z',
    statRows: 'Matched Rows',
    statGroups: 'Row Groups',
    statGrand: 'Grand Total',
    statTopGroup: 'Top Group',
    colTotal: 'Total',
    colShare: 'Share',
    rowGrandTotal: 'Grand Total',
    exportCsv: 'Export CSV',
    copyMd: 'Copy Markdown',
    copyJson: 'Copy JSON',
    emptyData: 'Paste valid CSV, TSV, or a JSON array of objects to build a pivot table.',
  },
  'zh-CN': {
    eyebrowSource: '本地表格数据源',
    titleSource: '粘贴或上传 CSV / TSV / JSON 数组',
    eyebrowConfig: '透视与聚合维度',
    titleConfig: '分组字段、交叉列透视、统计指标与筛选',
    eyebrowResult: '透视汇总结果',
    titleResult: '实时聚合透视表与占比进度条',
    uploadFile: '上传 CSV/JSON',
    presetSaas: 'SaaS 收入示例',
    presetOrders: '电商订单 CSV',
    presetApi: '接口耗时 JSON',
    dataLabel: '原始 CSV / TSV / JSON 对象数组',
    dataHint: '自动识别逗号、制表符、分号分隔或 JSON 数组，100% 浏览器本地计算',
    rowFieldLabel: '行分组字段 (Group By)',
    colFieldLabel: '列透视字段（可选二维交叉表）',
    noPivotCol: '— 不拆分列（一维分组汇总）—',
    valFieldLabel: '数值统计列',
    aggLabel: '聚合函数',
    sortLabel: '排序方式',
    filterFieldLabel: '快速筛选列',
    filterValueLabel: '包含关键字',
    allRowsOption: '— 全部数据 —',
    filterPlaceholder: '例如 Shipped 或 200',
    aggSum: '求和 (Sum)',
    aggCount: '计数 (Count)',
    aggAvg: '平均值 (Avg)',
    aggMin: '最小值 (Min)',
    aggMax: '最大值 (Max)',
    aggMedian: '中位数 (Median)',
    aggDistinct: '去重计数 (Distinct)',
    sortDesc: '按汇总值降序',
    sortAsc: '按汇总值升序',
    sortAlpha: '按分组名称排序',
    statRows: '匹配行数',
    statGroups: '行分组数',
    statGrand: '全局总计',
    statTopGroup: '最大分组',
    colTotal: '行总计',
    colShare: '占比',
    rowGrandTotal: '总计',
    exportCsv: '导出 CSV',
    copyMd: '复制 Markdown',
    copyJson: '复制 JSON',
    emptyData: '请粘贴有效的 CSV、TSV 或 JSON 对象数组以生成数据透视表。',
  },
  ja: {
    eyebrowSource: 'ローカル表データ入力',
    titleSource: 'CSV・TSV・JSON 配列を貼付または読込',
    eyebrowConfig: 'ピボット＆集計設定',
    titleConfig: '行グループ・列ピボット・集計関数・フィルタ',
    eyebrowResult: '集計結果テーブル',
    titleResult: 'リアルタイムピボット表＆構成比バー',
    uploadFile: 'ファイル読込',
    presetSaas: 'SaaS MRR',
    presetOrders: '注文 CSV',
    presetApi: 'API JSON',
    dataLabel: 'CSV / TSV / JSON オブジェクト配列',
    dataHint: 'カンマ・タブ・セミコロン区切りおよび JSON 配列を自動判別します',
    rowFieldLabel: '行グループ (Group By)',
    colFieldLabel: '列ピボット（任意・2次元クロス集計）',
    noPivotCol: '— なし（1次元グループ集計）—',
    valFieldLabel: '集計対象列',
    aggLabel: '集計関数',
    sortLabel: '並び替え',
    filterFieldLabel: 'クイックフィルタ列',
    filterValueLabel: '含む文字列',
    allRowsOption: '— フィルタなし —',
    filterPlaceholder: '例: Shipped や 200',
    aggSum: '合計 (Sum)',
    aggCount: '件数 (Count)',
    aggAvg: '平均 (Avg)',
    aggMin: '最小 (Min)',
    aggMax: '最大 (Max)',
    aggMedian: '中央値 (Median)',
    aggDistinct: 'ユニーク件数',
    sortDesc: '合計 降順',
    sortAsc: '合計 昇順',
    sortAlpha: 'グループ名順',
    statRows: '対象行数',
    statGroups: 'グループ数',
    statGrand: '総合計',
    statTopGroup: '最大グループ',
    colTotal: '合計',
    colShare: '構成比',
    rowGrandTotal: '総計',
    exportCsv: 'CSV 書き出し',
    copyMd: 'Markdown コピー',
    copyJson: 'JSON コピー',
    emptyData: '有効な CSV・TSV・JSON 配列を入力するとピボット集計が表示されます。',
  },
}

function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delim && !inQuotes) {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

function parseDataset(raw: string): ParsedDataset {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { columns: [], numericColumns: [], rows: [], format: 'csv' }
  }

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return { columns: [], numericColumns: [], rows: [], format: 'json', error: 'Empty JSON array' }
      }
      const colSet = new Set<string>()
      const rows: Array<Record<string, string>> = []
      for (const item of parsed) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const obj = item as Record<string, unknown>
          const row: Record<string, string> = {}
          for (const [k, v] of Object.entries(obj)) {
            colSet.add(k)
            row[k] = v === null || v === undefined ? '' : String(v)
          }
          rows.push(row)
        }
      }
      const columns = [...colSet]
      const numericColumns = detectNumericColumns(columns, rows)
      return { columns, numericColumns, rows, format: 'json' }
    } catch (err) {
      return {
        columns: [],
        numericColumns: [],
        rows: [],
        format: 'json',
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length < 2) {
    return { columns: [], numericColumns: [], rows: [], format: 'csv' }
  }
  const headerLine = lines[0]
  const tabCount = (headerLine.match(/\t/g) || []).length
  const semiCount = (headerLine.match(/;/g) || []).length
  const commaCount = (headerLine.match(/,/g) || []).length
  const delim =
    tabCount >= commaCount && tabCount >= semiCount && tabCount > 0
      ? '\t'
      : semiCount > commaCount
        ? ';'
        : ','

  const columns = splitCsvLine(headerLine, delim).map((c, idx) => c || `col_${idx + 1}`)
  const rows: Array<Record<string, string>> = []
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], delim)
    const row: Record<string, string> = {}
    columns.forEach((col, idx) => {
      row[col] = cells[idx] ?? ''
    })
    rows.push(row)
  }
  const numericColumns = detectNumericColumns(columns, rows)
  return {
    columns,
    numericColumns,
    rows,
    format: delim === '\t' ? 'tsv' : 'csv',
  }
}

function detectNumericColumns(
  columns: string[],
  rows: Array<Record<string, string>>,
): string[] {
  return columns.filter((col) => {
    let validNums = 0
    let nonEmpty = 0
    for (const r of rows.slice(0, 100)) {
      const val = (r[col] ?? '').trim()
      if (!val) continue
      nonEmpty++
      const n = Number(val.replaceAll(',', ''))
      if (Number.isFinite(n)) validNums++
    }
    return nonEmpty > 0 && validNums / nonEmpty >= 0.8
  })
}

function computeAgg(values: string[], fn: AggFn): number {
  if (fn === 'count') return values.length
  if (fn === 'distinct') return new Set(values).size
  const nums: number[] = []
  for (const raw of values) {
    const trimmed = raw.trim()
    if (trimmed.length === 0) continue
    const n = Number(trimmed.replaceAll(',', ''))
    if (Number.isFinite(n)) nums.push(n)
  }
  if (nums.length === 0) return 0
  if (fn === 'sum') return nums.reduce((a, b) => a + b, 0)
  if (fn === 'avg') return nums.reduce((a, b) => a + b, 0) / nums.length
  if (fn === 'min') {
    let m = nums[0]
    for (let i = 1; i < nums.length; i++) {
      if (nums[i] < m) m = nums[i]
    }
    return m
  }
  if (fn === 'max') {
    let m = nums[0]
    for (let i = 1; i < nums.length; i++) {
      if (nums[i] > m) m = nums[i]
    }
    return m
  }
  nums.sort((a, b) => a - b)
  const mid = Math.floor(nums.length / 2)
  return nums.length % 2 === 0
    ? (nums[mid - 1] + nums[mid]) / 2
    : nums[mid]
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0'
  if (Number.isInteger(n)) return n.toLocaleString()
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

export function CsvJsonPivotAggregatorTool() {
  const c = useLocalizedCopy(COPY)
  const [rawData, setRawData] = useState('')
  const [rowField, setRowField] = useState('region')
  const [colField, setColField] = useState('plan')
  const [valField, setValField] = useState('mrr')
  const [aggFn, setAggFn] = useState<AggFn>('sum')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [filterField, setFilterField] = useState('')
  const [filterQuery, setFilterQuery] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const dataset = useMemo(() => parseDataset(rawData), [rawData])

  // Ensure active field selections stay valid when dataset changes
  const activeRowField = dataset.columns.includes(rowField)
    ? rowField
    : (dataset.columns[0] ?? '')
  const activeColField =
    colField && dataset.columns.includes(colField) && colField !== activeRowField
      ? colField
      : ''
  const activeValField = dataset.columns.includes(valField)
    ? valField
    : (dataset.numericColumns[0] ?? dataset.columns[dataset.columns.length - 1] ?? '')

  const filteredRows = useMemo(() => {
    if (!filterField || !filterQuery.trim() || !dataset.columns.includes(filterField)) {
      return dataset.rows
    }
    const q = filterQuery.trim().toLowerCase()
    return dataset.rows.filter((r) => (r[filterField] ?? '').toLowerCase().includes(q))
  }, [dataset, filterField, filterQuery])

  const pivot = useMemo(() => {
    if (!activeRowField || filteredRows.length === 0) {
      return {
        colKeys: [] as string[],
        rows: [] as Array<{
          key: string
          cells: Record<string, number>
          total: number
          share: number
        }>,
        colTotals: {} as Record<string, number>,
        grandTotal: 0,
        topGroup: null as string | null,
      }
    }

    const colKeySet = new Set<string>()
    const groupMap = new Map<string, Array<Record<string, string>>>()

    for (const r of filteredRows) {
      const rk = r[activeRowField] || '(empty)'
      const list = groupMap.get(rk) ?? []
      list.push(r)
      groupMap.set(rk, list)
      if (activeColField) {
        colKeySet.add(r[activeColField] || '(empty)')
      }
    }

    const colKeys = [...colKeySet].sort((a, b) => a.localeCompare(b))
    const builtRows = [...groupMap.entries()].map(([key, items]) => {
      const cells: Record<string, number> = {}
      if (activeColField) {
        for (const ck of colKeys) {
          const matched = items
            .filter((it) => (it[activeColField] || '(empty)') === ck)
            .map((it) => it[activeValField] ?? '')
          cells[ck] = matched.length > 0 ? computeAgg(matched, aggFn) : 0
        }
      }
      const total = computeAgg(
        items.map((it) => it[activeValField] ?? ''),
        aggFn,
      )
      return { key, cells, total, share: 0 }
    })

    const grandTotal = computeAgg(
      filteredRows.map((it) => it[activeValField] ?? ''),
      aggFn,
    )

    const colTotals: Record<string, number> = {}
    if (activeColField) {
      for (const ck of colKeys) {
        const matched = filteredRows
          .filter((it) => (it[activeColField] || '(empty)') === ck)
          .map((it) => it[activeValField] ?? '')
        colTotals[ck] = matched.length > 0 ? computeAgg(matched, aggFn) : 0
      }
    }

    const sumRowTotals = builtRows.reduce((acc, r) => acc + Math.max(0, r.total), 0)
    for (const r of builtRows) {
      r.share = sumRowTotals > 0 ? (Math.max(0, r.total) / sumRowTotals) * 100 : 0
    }

    let topGroup: string | null = null
    let topTotal = Number.NEGATIVE_INFINITY
    for (const r of builtRows) {
      if (r.total > topTotal) {
        topTotal = r.total
        topGroup = r.key
      }
    }

    builtRows.sort((a, b) => {
      if (sortDir === 'alpha') return a.key.localeCompare(b.key)
      if (sortDir === 'asc') return a.total - b.total
      return b.total - a.total
    })

    return { colKeys, rows: builtRows, colTotals, grandTotal, topGroup }
  }, [filteredRows, activeRowField, activeColField, activeValField, aggFn, sortDir])

  const markdownExport = useMemo(() => {
    if (pivot.rows.length === 0) return ''
    const headers = [activeRowField, ...pivot.colKeys, c.colTotal, c.colShare]
    const align = headers.map((_, idx) => (idx === 0 ? ':---' : '---:'))
    const lines = [
      `| ${headers.join(' | ')} |`,
      `| ${align.join(' | ')} |`,
      ...pivot.rows.map((r) => {
        const vals = [
          r.key,
          ...pivot.colKeys.map((ck) => fmtNum(r.cells[ck] ?? 0)),
          fmtNum(r.total),
          `${r.share.toFixed(1)}%`,
        ]
        return `| ${vals.join(' | ')} |`
      }),
    ]
    return lines.join('\n')
  }, [pivot, activeRowField, c])

  const jsonExport = useMemo(() => {
    if (pivot.rows.length === 0) return ''
    return JSON.stringify(
      pivot.rows.map((r) => ({
        [activeRowField]: r.key,
        ...r.cells,
        total: Number(r.total.toFixed(4)),
        sharePct: Number(r.share.toFixed(2)),
      })),
      null,
      2,
    )
  }, [pivot, activeRowField])

  const handleExportCsv = () => {
    if (pivot.rows.length === 0) return
    const headers = [activeRowField, ...pivot.colKeys, 'total', 'share_pct']
    const esc = (s: string | number) => `"${String(s).replaceAll('"', '""')}"`
    const lines = [
      headers.map(esc).join(','),
      ...pivot.rows.map((r) =>
        [
          r.key,
          ...pivot.colKeys.map((ck) => r.cells[ck] ?? 0),
          r.total,
          r.share.toFixed(2),
        ]
          .map(esc)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'pivot-summary.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawData(reader.result)
        setFilterField('')
        setFilterQuery('')
      }
    }
    reader.readAsText(file)
  }

  const applyPreset = (data: string, r: string, col: string, v: string, fn: AggFn) => {
    setRawData(data)
    setRowField(r)
    setColField(col)
    setValField(v)
    setAggFn(fn)
    setFilterField('')
    setFilterQuery('')
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Source Panel */}
        <div className="lg:col-span-6">
          <ToolPanel
            eyebrow={c.eyebrowSource}
            title={c.titleSource}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.tsv,.json,.txt"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{c.uploadFile}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPreset(SAMPLE_SAAS, 'region', 'plan', 'mrr', 'sum')}
                >
                  {c.presetSaas}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    applyPreset(SAMPLE_ORDERS, 'category', 'warehouse', 'revenue', 'sum')
                  }
                >
                  {c.presetOrders}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    applyPreset(SAMPLE_API, 'service', 'region', 'latency_ms', 'avg')
                  }
                >
                  {c.presetApi}
                </ToolButton>
              </div>
            }
          >
            <ToolField label={c.dataLabel} hint={c.dataHint}>
              <ToolTextarea
                rows={8}
                value={rawData}
                onChange={(e) => setRawData(e.target.value)}
                placeholder={SAMPLE_SAAS}
                className="pt-mono text-xs"
              />
            </ToolField>
            {dataset.error && (
              <p className="mt-2 text-xs text-[var(--pt-danger)]">{dataset.error}</p>
            )}
          </ToolPanel>
        </div>

        {/* Config Panel */}
        <div className="lg:col-span-6">
          <ToolPanel
            eyebrow={c.eyebrowConfig}
            title={c.titleConfig}
            actions={
              <ToolBadge tone="accent2">
                {dataset.format.toUpperCase()} · {dataset.columns.length} cols
              </ToolBadge>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={c.rowFieldLabel}>
                <ToolSelect
                  value={activeRowField}
                  onChange={(e) => setRowField(e.target.value)}
                >
                  {dataset.columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={c.colFieldLabel}>
                <ToolSelect
                  value={activeColField}
                  onChange={(e) => setColField(e.target.value)}
                >
                  <option value="">{c.noPivotCol}</option>
                  {dataset.columns
                    .filter((col) => col !== activeRowField)
                    .map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={c.valFieldLabel}>
                <ToolSelect
                  value={activeValField}
                  onChange={(e) => setValField(e.target.value)}
                >
                  {dataset.columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={c.aggLabel}>
                <ToolSelect
                  value={aggFn}
                  onChange={(e) => setAggFn(e.target.value as AggFn)}
                >
                  <option value="sum">{c.aggSum}</option>
                  <option value="count">{c.aggCount}</option>
                  <option value="avg">{c.aggAvg}</option>
                  <option value="min">{c.aggMin}</option>
                  <option value="max">{c.aggMax}</option>
                  <option value="median">{c.aggMedian}</option>
                  <option value="distinct">{c.aggDistinct}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={c.sortLabel}>
                <ToolSelect
                  value={sortDir}
                  onChange={(e) => setSortDir(e.target.value as SortDir)}
                >
                  <option value="desc">{c.sortDesc}</option>
                  <option value="asc">{c.sortAsc}</option>
                  <option value="alpha">{c.sortAlpha}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={c.filterFieldLabel}>
                <ToolSelect
                  value={filterField}
                  onChange={(e) => setFilterField(e.target.value)}
                >
                  <option value="">{c.allRowsOption}</option>
                  {dataset.columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            {filterField && (
              <div className="mt-3">
                <ToolField label={c.filterValueLabel}>
                  <div className="relative">
                    <Filter className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                    <ToolInput
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      placeholder={c.filterPlaceholder}
                      className="w-full pl-8"
                    />
                  </div>
                </ToolField>
              </div>
            )}
          </ToolPanel>
        </div>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={c.statRows} value={filteredRows.length} />
        <StatTile label={c.statGroups} value={pivot.rows.length} />
        <StatTile label={c.statGrand} value={fmtNum(pivot.grandTotal)} />
        <StatTile label={c.statTopGroup} value={pivot.topGroup ?? '—'} />
      </div>

      {/* Pivot Output Table */}
      <ToolPanel
        eyebrow={c.eyebrowResult}
        title={c.titleResult}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={markdownExport} label={c.copyMd} />
            <CopyButton value={jsonExport} label={c.copyJson} />
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              disabled={pivot.rows.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{c.exportCsv}</span>
            </ToolButton>
          </div>
        }
      >
        {pivot.rows.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
            <Table2 className="h-4 w-4" />
            <span>{c.emptyData}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-4 font-semibold text-[var(--pt-ink)]">
                    {activeRowField}
                  </th>
                  {pivot.colKeys.map((ck) => (
                    <th key={ck} className="px-3 py-2 text-right font-semibold">
                      {ck}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-semibold text-[var(--pt-ink)]">
                    {c.colTotal} ({aggFn.toUpperCase()})
                  </th>
                  <th className="min-w-[140px] py-2 pl-4 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <BarChart3 className="h-3.5 w-3.5" />
                      {c.colShare}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pivot.rows.map((row) => (
                  <tr
                    key={row.key}
                    className="border-b border-[var(--pt-border-subtle)] hover:bg-[var(--pt-surface-alt)]"
                  >
                    <td className="py-2 pr-4 font-semibold text-[var(--pt-ink)]">
                      {row.key}
                    </td>
                    {pivot.colKeys.map((ck) => (
                      <td
                        key={ck}
                        className="pt-mono px-3 py-2 text-right text-[var(--pt-ink-soft)]"
                      >
                        {fmtNum(row.cells[ck] ?? 0)}
                      </td>
                    ))}
                    <td className="pt-mono px-3 py-2 text-right font-bold text-[var(--pt-ink)]">
                      {fmtNum(row.total)}
                    </td>
                    <td className="py-2 pl-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                          <div
                            className="h-full rounded-full bg-[var(--pt-accent)]"
                            style={{ width: `${Math.min(100, row.share)}%` }}
                          />
                        </div>
                        <span className="pt-mono w-11 text-right text-xs text-[var(--pt-ink-muted)]">
                          {row.share.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--pt-border)] bg-[var(--pt-surface-alt)] font-bold">
                  <td className="py-2.5 pr-4 text-[var(--pt-ink)]">{c.rowGrandTotal}</td>
                  {pivot.colKeys.map((ck) => (
                    <td
                      key={ck}
                      className="pt-mono px-3 py-2.5 text-right text-[var(--pt-ink)]"
                    >
                      {fmtNum(pivot.colTotals[ck] ?? 0)}
                    </td>
                  ))}
                  <td className="pt-mono px-3 py-2.5 text-right text-[var(--pt-accent)]">
                    {fmtNum(pivot.grandTotal)}
                  </td>
                  <td className="pt-mono py-2.5 pl-4 text-right text-xs text-[var(--pt-ink-muted)]">
                    100.0%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
