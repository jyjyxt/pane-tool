import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eraser,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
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
import { useRelayedText } from '#/tools/omni/payloadRelay'

type DelimiterOption = 'auto' | ',' | '\t' | ';' | '|'
type ExportFormat = 'csv' | 'tsv' | 'json' | 'markdown'

interface TableData {
  headers: string[]
  rows: string[][]
}

const SAMPLE_CSV = `id,name,department,city,salary,status
101,Alice Chen,Engineering,Shanghai,28000,Active
102,  Bob Tanaka ,Design,Tokyo,24500,Active
103,Carol Lin,Engineering,Taipei,31000,Active
102,Bob Tanaka,Design,Tokyo,24500,Active
104,David Park,Product,Seoul,,Onboarding
105,Eva Rossi,Engineering,Milan,29500,Active
106,Frank Wu,Marketing,Singapore,21000,Paused
,,,,,
107,Grace Li,Product,Shanghai,26800,Active`

function detectDelimiter(text: string): ',' | '\t' | ';' | '|' {
  const sampleLines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => /\S/.test(l))
    .slice(0, 8)
  if (sampleLines.length === 0) return ','
  const candidates: Array<',' | '\t' | ';' | '|'> = [',', '\t', ';', '|']
  let best: ',' | '\t' | ';' | '|' = ','
  let bestScore = -1
  for (const delim of candidates) {
    const counts = sampleLines.map((line) => line.split(delim).length - 1)
    const total = counts.reduce((a, b) => a + b, 0)
    const consistent = counts.every((c) => c === counts[0] && c > 0)
    const score = total + (consistent ? 50 : 0)
    if (score > bestScore) {
      bestScore = score
      best = delim
    }
  }
  return best
}

function parseDelimited(text: string, delimiter: string): TableData {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  const len = text.length

  for (let i = 0; i < len; i++) {
    const ch = text[i]
    const next = text[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
      continue
    }

    if (ch === '"' && cell.length === 0) {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\r' && next === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i++
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }

  // Drop trailing purely empty row caused by final newline
  while (rows.length > 0 && rows[rows.length - 1].every((c) => c === '')) {
    rows.pop()
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] }
  }

  let maxCols = 1
  for (const r of rows) {
    if (r.length > maxCols) maxCols = r.length
  }
  const rawHeaders = rows[0]
  const headers = Array.from({ length: maxCols }, (_, idx) => {
    const h = (rawHeaders[idx] ?? '').trim()
    return h || `col_${idx + 1}`
  })

  const body = rows.slice(1).map((r) =>
    Array.from({ length: maxCols }, (_, idx) => r[idx] ?? ''),
  )

  return { headers, rows: body }
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function serializeDelimited(table: TableData, delimiter: string): string {
  if (table.headers.length === 0 && table.rows.length === 0) return ''
  const lines = [
    table.headers.map((h) => escapeCsvCell(h, delimiter)).join(delimiter),
    ...table.rows.map((r) => r.map((c) => escapeCsvCell(c, delimiter)).join(delimiter)),
  ]
  return lines.join('\n')
}

function serializeJson(table: TableData): string {
  if (table.headers.length === 0 && table.rows.length === 0) return ''
  const objs = table.rows.map((r) => {
    const item: Record<string, string | number | null> = {}
    table.headers.forEach((h, idx) => {
      const val = r[idx] ?? ''
      const trimmed = val.trim()
      if (val === '') {
        item[h] = null
      } else if (/^-?\d+(?:\.\d+)?$/.test(trimmed) && !/^-?0\d/.test(trimmed)) {
        const n = Number(trimmed)
        const isInt = !trimmed.includes('.')
        if (Number.isFinite(n) && (!isInt || Number.isSafeInteger(n))) {
          item[h] = n
        } else {
          item[h] = val
        }
      } else {
        item[h] = val
      }
    })
    return item
  })
  return JSON.stringify(objs, null, 2)
}

function serializeMarkdown(table: TableData): string {
  if (table.headers.length === 0) return ''
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
  const headerLine = `| ${table.headers.map(esc).join(' | ')} |`
  const sepLine = `| ${table.headers.map(() => '---').join(' | ')} |`
  const bodyLines = table.rows.map((r) => `| ${r.map(esc).join(' | ')} |`)
  return [headerLine, sepLine, ...bodyLines].join('\n')
}

const COPY: Record<
  LocaleId,
  {
    importTitle: string
    delimiter: string
    autoDetect: string
    comma: string
    tab: string
    semicolon: string
    pipe: string
    uploadFile: string
    loadSample: string
    parseApply: string
    cleanTitle: string
    trimAll: string
    removeEmpty: string
    dedupeExact: string
    dedupeByCol: string
    fillEmpty: string
    fillPlaceholder: string
    addRow: string
    addCol: string
    tableTitle: string
    searchPlaceholder: string
    filterCol: string
    allCols: string
    rowsStat: string
    colsStat: string
    emptyStat: string
    dupesStat: string
    colStatsTitle: string
    uniqueCount: string
    nonEmpty: string
    numericRange: string
    exportTitle: string
    format: string
    download: string
    noRows: string
    showingRows: string
    reset: string
    cleanedMsg: string
  }
> = {
  en: {
    importTitle: 'Import CSV / TSV Data',
    delimiter: 'Delimiter',
    autoDetect: 'Auto Detect',
    comma: 'Comma (,)',
    tab: 'Tab (TSV)',
    semicolon: 'Semicolon (;)',
    pipe: 'Pipe (|)',
    uploadFile: 'Upload File',
    loadSample: 'Sample Data',
    parseApply: 'Load into Table',
    cleanTitle: 'One-Click Cleaning & Transform',
    trimAll: 'Trim Whitespace',
    removeEmpty: 'Drop Empty Rows',
    dedupeExact: 'Dedupe Exact Rows',
    dedupeByCol: 'Dedupe by Column',
    fillEmpty: 'Fill Empty Cells',
    fillPlaceholder: 'Replacement (e.g. N/A or 0)',
    addRow: 'Add Row',
    addCol: 'Add Column',
    tableTitle: 'Interactive Table Editor',
    searchPlaceholder: 'Search rows across table…',
    filterCol: 'Column Scope',
    allCols: 'All Columns',
    rowsStat: 'Rows',
    colsStat: 'Columns',
    emptyStat: 'Empty Cells',
    dupesStat: 'Duplicate Rows',
    colStatsTitle: 'Column Profile',
    uniqueCount: 'Unique',
    nonEmpty: 'Filled',
    numericRange: 'Min / Avg / Max',
    exportTitle: 'Export Cleaned Data',
    format: 'Output Format',
    download: 'Download',
    noRows: 'No rows match your current filter.',
    showingRows: 'Showing',
    reset: 'Reset',
    cleanedMsg: 'Cleaning applied',
  },
  'zh-CN': {
    importTitle: '导入 CSV / TSV 数据',
    delimiter: '分隔符',
    autoDetect: '自动识别',
    comma: '逗号 (,)',
    tab: '制表符 (TSV)',
    semicolon: '分号 (;)',
    pipe: '竖线 (|)',
    uploadFile: '上传本地文件',
    loadSample: '载入示例',
    parseApply: '解析到表格',
    cleanTitle: '一键清洗与去重工具箱',
    trimAll: '去除首尾空格',
    removeEmpty: '删除全空行',
    dedupeExact: '整行去重',
    dedupeByCol: '按指定列去重',
    fillEmpty: '填充空单元格',
    fillPlaceholder: '空值填充内容（如 N/A 或 0）',
    addRow: '新增行',
    addCol: '新增列',
    tableTitle: '交互式表格编辑与排序',
    searchPlaceholder: '输入关键词实时筛选数据行…',
    filterCol: '筛选列范围',
    allCols: '全部列',
    rowsStat: '总行数',
    colsStat: '总列数',
    emptyStat: '空单元格',
    dupesStat: '重复行',
    colStatsTitle: '各列数据概览',
    uniqueCount: '唯一值',
    nonEmpty: '非空',
    numericRange: '最小 / 均值 / 最大',
    exportTitle: '导出清洗后的数据',
    format: '导出格式',
    download: '下载文件',
    noRows: '没有符合当前筛选条件的数据行。',
    showingRows: '当前显示',
    reset: '重置',
    cleanedMsg: '已执行清洗操作',
  },
  ja: {
    importTitle: 'CSV / TSV データの読み込み',
    delimiter: '区切り文字',
    autoDetect: '自動判定',
    comma: 'カンマ (,)',
    tab: 'タブ (TSV)',
    semicolon: 'セミコロン (;)',
    pipe: 'パイプ (|)',
    uploadFile: 'ファイル選択',
    loadSample: 'サンプル読込',
    parseApply: 'テーブルに反映',
    cleanTitle: 'ワンクリック整形・重複削除',
    trimAll: '前後空白をトリム',
    removeEmpty: '空行を削除',
    dedupeExact: '完全重複行を削除',
    dedupeByCol: '指定列で重複削除',
    fillEmpty: '空セルを埋める',
    fillPlaceholder: '補完値（例: N/A や 0）',
    addRow: '行を追加',
    addCol: '列を追加',
    tableTitle: 'インタラクティブ表エディタ',
    searchPlaceholder: 'テーブル内を検索…',
    filterCol: '検索対象列',
    allCols: 'すべての列',
    rowsStat: '行数',
    colsStat: '列数',
    emptyStat: '空セル数',
    dupesStat: '重複行',
    colStatsTitle: '列プロファイル',
    uniqueCount: 'ユニーク',
    nonEmpty: '入力済み',
    numericRange: '最小 / 平均 / 最大',
    exportTitle: '整形済みデータのエクスポート',
    format: '出力形式',
    download: 'ダウンロード',
    noRows: '条件に一致する行がありません。',
    showingRows: '表示中',
    reset: 'リセット',
    cleanedMsg: '整形を適用しました',
  },
}

export function CsvTableEditorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [rawInput, setRawInput] = useState('')
  const [delimiterOpt, setDelimiterOpt] = useState<DelimiterOption>('auto')
  const [table, setTable] = useState<TableData>({ headers: [], rows: [] })

  useRelayedText('csv-table-editor', (text) => {
    setRawInput(text)
    setTable(parseDelimited(text, ','))
  })

  const [search, setSearch] = useState('')
  const [filterColIdx, setFilterColIdx] = useState<number>(-1)
  const [sortCol, setSortCol] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const [dedupeColIdx, setDedupeColIdx] = useState<number>(0)
  const [fillValue, setFillValue] = useState('N/A')
  const [exportFormat, setExportFormat] = useState<ExportFormat>('csv')
  const [notice, setNotice] = useState<string>('')

  const flashNotice = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(''), 2200)
  }

  const activeDelimiter = useMemo(
    () => (delimiterOpt === 'auto' ? detectDelimiter(rawInput) : delimiterOpt),
    [delimiterOpt, rawInput],
  )

  const handleLoadRaw = (text = rawInput, delimOpt = delimiterOpt) => {
    const delim = delimOpt === 'auto' ? detectDelimiter(text) : delimOpt
    const parsed = parseDelimited(text, delim)
    setTable(parsed)
    setSortCol(null)
    setDedupeColIdx(0)
    setFilterColIdx(-1)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawInput(reader.result)
        handleLoadRaw(reader.result, delimiterOpt)
      }
    }
    reader.readAsText(file)
  }

  // Stats
  const stats = useMemo(() => {
    let emptyCells = 0
    const seen = new Set<string>()
    let duplicateRows = 0
    for (const r of table.rows) {
      for (const c of r) {
        if (!c.trim()) emptyCells++
      }
      const key = JSON.stringify(r.map((c) => c.trim()))
      if (seen.has(key)) duplicateRows++
      else seen.add(key)
    }
    return {
      rows: table.rows.length,
      cols: table.headers.length,
      emptyCells,
      duplicateRows,
    }
  }, [table])

  // Column profiling
  const colProfiles = useMemo(() => {
    return table.headers.map((header, idx) => {
      const vals = table.rows.map((r) => (r[idx] ?? '').trim())
      const nonEmpty = vals.filter(Boolean)
      const unique = new Set(nonEmpty).size
      const nums = nonEmpty
        .filter((v) => /^-?\d+(?:\.\d+)?$/.test(v))
        .map((v) => Number(v))
        .filter(Number.isFinite)
      const isNumeric = nonEmpty.length > 0 && nums.length === nonEmpty.length
      let numSummary: string | null = null
      if (isNumeric) {
        let min = nums[0]
        let max = nums[0]
        let sum = 0
        for (const n of nums) {
          if (n < min) min = n
          if (n > max) max = n
          sum += n
        }
        const avg = sum / nums.length
        numSummary = `${min} / ${avg.toFixed(1)} / ${max}`
      }
      return { header, nonEmpty: nonEmpty.length, unique, numSummary }
    })
  }, [table])

  // Filtered & sorted rows (preserving original index for inline edits)
  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const indexed = table.rows.map((row, rowIndex) => ({ row, rowIndex }))
    const filtered = q
      ? indexed.filter(({ row }) => {
          if (filterColIdx >= 0) {
            return (row[filterColIdx] ?? '').toLowerCase().includes(q)
          }
          return row.some((c) => c.toLowerCase().includes(q))
        })
      : indexed

    if (sortCol === null) return filtered
    return [...filtered].sort((a, b) => {
      const va = (a.row[sortCol] ?? '').trim()
      const vb = (b.row[sortCol] ?? '').trim()
      const na = Number(va)
      const nb = Number(vb)
      let cmp: number
      if (va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) {
        cmp = na - nb
      } else {
        cmp = va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' })
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [table.rows, search, filterColIdx, sortCol, sortDir])

  const toggleSort = (colIdx: number) => {
    if (sortCol === colIdx) {
      if (sortDir === 'asc') setSortDir('desc')
      else setSortCol(null)
    } else {
      setSortCol(colIdx)
      setSortDir('asc')
    }
  }

  // Cleaning operations
  const cleanTrim = () => {
    setTable((prev) => ({
      headers: prev.headers.map((h) => h.trim()),
      rows: prev.rows.map((r) => r.map((c) => c.trim())),
    }))
    flashNotice(`${copy.cleanedMsg}: ${copy.trimAll}`)
  }

  const cleanEmptyRows = () => {
    setTable((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.some((c) => c.trim() !== '')),
    }))
    flashNotice(`${copy.cleanedMsg}: ${copy.removeEmpty}`)
  }

  const cleanDedupeExact = () => {
    setTable((prev) => {
      const seen = new Set<string>()
      const nextRows: string[][] = []
      for (const r of prev.rows) {
        const key = JSON.stringify(r.map((c) => c.trim()))
        if (!seen.has(key)) {
          seen.add(key)
          nextRows.push(r)
        }
      }
      return { ...prev, rows: nextRows }
    })
    flashNotice(`${copy.cleanedMsg}: ${copy.dedupeExact}`)
  }

  const cleanDedupeByCol = () => {
    if (table.headers.length === 0) return
    const idx = Math.max(0, Math.min(dedupeColIdx, table.headers.length - 1))
    setTable((prev) => {
      const seen = new Set<string>()
      const nextRows: string[][] = []
      for (const r of prev.rows) {
        const key = (r[idx] ?? '').trim().toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          nextRows.push(r)
        }
      }
      return { ...prev, rows: nextRows }
    })
    flashNotice(`${copy.cleanedMsg}: ${copy.dedupeByCol} (${table.headers[idx]})`)
  }

  const cleanFillEmpty = () => {
    setTable((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => r.map((c) => (c.trim() === '' ? fillValue : c))),
    }))
    flashNotice(`${copy.cleanedMsg}: ${copy.fillEmpty}`)
  }

  // Structural edits
  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    setTable((prev) => ({
      ...prev,
      rows: prev.rows.map((r, ri) =>
        ri === rowIndex ? r.map((c, ci) => (ci === colIndex ? value : c)) : r,
      ),
    }))
  }

  const updateHeader = (colIndex: number, value: string) => {
    setTable((prev) => ({
      ...prev,
      headers: prev.headers.map((h, ci) => (ci === colIndex ? value : h)),
    }))
  }

  const deleteRow = (rowIndex: number) => {
    setTable((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, ri) => ri !== rowIndex),
    }))
  }

  const deleteColumn = (colIndex: number) => {
    if (table.headers.length <= 1) return
    setTable((prev) => ({
      headers: prev.headers.filter((_, ci) => ci !== colIndex),
      rows: prev.rows.map((r) => r.filter((_, ci) => ci !== colIndex)),
    }))
    setSortCol((prev) =>
      prev === null ? null : prev === colIndex ? null : prev > colIndex ? prev - 1 : prev,
    )
    setFilterColIdx((prev) => (prev === colIndex ? -1 : prev > colIndex ? prev - 1 : prev))
    setDedupeColIdx((prev) => (prev === colIndex ? 0 : prev > colIndex ? prev - 1 : prev))
  }

  const addRow = () => {
    setTable((prev) => {
      if (prev.headers.length === 0) {
        return { headers: ['col_1'], rows: [['']] }
      }
      return {
        ...prev,
        rows: [...prev.rows, Array(prev.headers.length).fill('')],
      }
    })
  }

  const addColumn = () => {
    setTable((prev) => ({
      headers: [...prev.headers, `col_${prev.headers.length + 1}`],
      rows: prev.rows.map((r) => [...r, '']),
    }))
  }

  const exportedOutput = useMemo(() => {
    if (exportFormat === 'csv') return serializeDelimited(table, ',')
    if (exportFormat === 'tsv') return serializeDelimited(table, '\t')
    if (exportFormat === 'json') return serializeJson(table)
    return serializeMarkdown(table)
  }, [table, exportFormat])

  const handleDownload = () => {
    if (!exportedOutput) return
    const extMap: Record<ExportFormat, { ext: string; mime: string }> = {
      csv: { ext: 'csv', mime: 'text/csv;charset=utf-8' },
      tsv: { ext: 'tsv', mime: 'text/tab-separated-values;charset=utf-8' },
      json: { ext: 'json', mime: 'application/json;charset=utf-8' },
      markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
    }
    const { ext, mime } = extMap[exportFormat]
    const blob = new Blob([exportedOutput], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cleaned-table.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.rowsStat} value={stats.rows} />
        <StatTile label={copy.colsStat} value={stats.cols} />
        <StatTile label={copy.emptyStat} value={stats.emptyCells} />
        <StatTile label={copy.dupesStat} value={stats.duplicateRows} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.importTitle}
          className="lg:col-span-6"
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt"
                className="hidden"
                onChange={handleFileUpload}
              />
              <ToolButton variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.uploadFile}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRawInput(SAMPLE_CSV)
                  handleLoadRaw(SAMPLE_CSV, 'auto')
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadSample}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <ToolTextarea
              rows={6}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={SAMPLE_CSV}
              spellCheck={false}
              className="pt-mono text-xs"
            />
            <div className="flex flex-wrap items-end justify-between gap-2">
              <ToolField label={copy.delimiter} className="w-44">
                <ToolSelect
                  value={delimiterOpt}
                  onChange={(e) => setDelimiterOpt(e.target.value as DelimiterOption)}
                >
                  <option value="auto">{`${copy.autoDetect} (${activeDelimiter === '\t' ? 'TAB' : activeDelimiter})`}</option>
                  <option value=",">{copy.comma}</option>
                  <option value={'\t'}>{copy.tab}</option>
                  <option value=";">{copy.semicolon}</option>
                  <option value="|">{copy.pipe}</option>
                </ToolSelect>
              </ToolField>
              <ToolButton variant="primary" size="sm" onClick={() => handleLoadRaw()}>
                {copy.parseApply}
              </ToolButton>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title={copy.cleanTitle}
          className="lg:col-span-6"
          actions={notice ? <ToolBadge tone="success">{notice}</ToolBadge> : undefined}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <ToolButton variant="secondary" size="sm" onClick={cleanTrim}>
                <Eraser className="h-3.5 w-3.5" />
                <span>{copy.trimAll}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={cleanEmptyRows}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.removeEmpty}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={cleanDedupeExact}>
                <span>{copy.dedupeExact}</span>
              </ToolButton>
            </div>

            <div className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <ToolSelect
                  value={String(dedupeColIdx)}
                  onChange={(e) => setDedupeColIdx(Number(e.target.value))}
                >
                  {table.headers.map((h, idx) => (
                    <option key={idx} value={String(idx)}>
                      {h}
                    </option>
                  ))}
                </ToolSelect>
              </div>
              <div className="sm:col-span-5">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={cleanDedupeByCol}
                  className="h-full w-full"
                >
                  {copy.dedupeByCol}
                </ToolButton>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <ToolInput
                  value={fillValue}
                  onChange={(e) => setFillValue(e.target.value)}
                  placeholder={copy.fillPlaceholder}
                />
              </div>
              <div className="sm:col-span-5">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={cleanFillEmpty}
                  className="h-full w-full"
                >
                  {copy.fillEmpty}
                </ToolButton>
              </div>
            </div>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.tableTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="neutral">
              {`${copy.showingRows} ${visibleRows.length} / ${table.rows.length}`}
            </ToolBadge>
            <ToolButton variant="secondary" size="sm" onClick={addRow}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addRow}</span>
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={addColumn}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addCol}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('')
                setFilterColIdx(-1)
                setSortCol(null)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.reset}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <ToolInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
            />
          </div>
          <div className="sm:col-span-4">
            <ToolSelect
              value={String(filterColIdx)}
              onChange={(e) => setFilterColIdx(Number(e.target.value))}
            >
              <option value="-1">{copy.allCols}</option>
              {table.headers.map((h, idx) => (
                <option key={idx} value={String(idx)}>
                  {h}
                </option>
              ))}
            </ToolSelect>
          </div>
        </div>

        <div className="max-h-[420px] overflow-auto border border-[var(--pt-border)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[var(--pt-surface-alt)]">
              <tr>
                <th className="w-10 border-b border-r border-[var(--pt-border)] px-2 py-2 text-center pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  #
                </th>
                {table.headers.map((header, ci) => (
                  <th
                    key={ci}
                    className="min-w-[130px] border-b border-r border-[var(--pt-border)] p-1.5"
                  >
                    <div className="flex items-center gap-1">
                      <input
                        value={header}
                        onChange={(e) => updateHeader(ci, e.target.value)}
                        className="w-full min-w-0 bg-transparent font-bold text-[var(--pt-ink)] outline-none focus:underline"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSort(ci)}
                        className="shrink-0 cursor-pointer p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                        title="Sort"
                      >
                        {sortCol === ci ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {table.headers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteColumn(ci)}
                          className="shrink-0 cursor-pointer p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                          title="Delete column"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
                <th className="w-10 border-b border-[var(--pt-border)] px-1 py-2" />
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={table.headers.length + 2}
                    className="px-4 py-8 text-center text-[var(--pt-ink-muted)]"
                  >
                    {copy.noRows}
                  </td>
                </tr>
              ) : (
                visibleRows.slice(0, 500).map(({ row, rowIndex }) => (
                  <tr
                    key={rowIndex}
                    className="border-b border-[var(--pt-border)] hover:bg-[var(--pt-surface-alt)]/50"
                  >
                    <td className="border-r border-[var(--pt-border)] px-2 py-1 text-center pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {rowIndex + 1}
                    </td>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`border-r border-[var(--pt-border)] p-0 ${
                          cell.trim() === '' ? 'bg-[var(--pt-danger)]/5' : ''
                        }`}
                      >
                        <input
                          value={cell}
                          onChange={(e) => updateCell(rowIndex, ci, e.target.value)}
                          className="w-full bg-transparent px-2 py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none focus:bg-[var(--pt-surface-elevated)]"
                        />
                      </td>
                    ))}
                    <td className="px-1 text-center">
                      <button
                        type="button"
                        onClick={() => deleteRow(rowIndex)}
                        className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        title="Delete row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {colProfiles.length > 0 && (
          <div className="mt-3">
            <div className="pt-label mb-2">{copy.colStatsTitle}</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {colProfiles.map((p, idx) => (
                <div
                  key={idx}
                  className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                >
                  <div className="font-bold text-[var(--pt-ink)]">{p.header}</div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                    <span>{`${copy.nonEmpty}: ${p.nonEmpty}/${table.rows.length}`}</span>
                    <span>{`${copy.uniqueCount}: ${p.unique}`}</span>
                  </div>
                  {p.numSummary && (
                    <div className="mt-0.5 pt-mono text-xs text-[var(--pt-accent)]">
                      {`${copy.numericRange}: ${p.numSummary}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </ToolPanel>

      <ToolPanel
        title={copy.exportTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolSelect
              size="sm"
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              className="w-auto max-w-full"
            >
              <option value="csv">CSV (.csv)</option>
              <option value="tsv">TSV (.tsv)</option>
              <option value="json">JSON (.json)</option>
              <option value="markdown">Markdown Table (.md)</option>
            </ToolSelect>
            <CopyButton value={exportedOutput} />
            <ToolButton variant="primary" size="sm" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.download}</span>
            </ToolButton>
          </div>
        }
      >
        <CodeOutput value={exportedOutput} copyable={false} className="max-h-72 overflow-y-auto" />
      </ToolPanel>
    </div>
  )
}
