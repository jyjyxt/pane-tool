import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpDown,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ColAlign = 'left' | 'center' | 'right'
type ExportFormat = 'markdown-pretty' | 'markdown-compact' | 'html' | 'csv' | 'latex'

const INITIAL_HEADERS = ['Tool', 'Category', 'Execution', 'Privacy']
const INITIAL_ALIGNS: ColAlign[] = ['left', 'left', 'center', 'right']
const INITIAL_ROWS = [
  ['Image Compressor', 'Images', '100% Local', 'Zero Upload'],
  ['JWT Signer', 'Crypto', 'Web Crypto', 'Offline'],
  ['Markdown Table', 'Text', 'Browser JS', 'No Account'],
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    addRow: string
    addCol: string
    transpose: string
    importBtn: string
    importPlaceholder: string
    applyImport: string
    cancel: string
    headerPlaceholder: string
    cellPlaceholder: string
    outputEyebrow: string
    outputTitle: string
    previewEyebrow: string
    previewTitle: string
    fmtPretty: string
    fmtCompact: string
    fmtHtml: string
    fmtCsv: string
    fmtLatex: string
    sampleReset: string
  }
> = {
  en: {
    eyebrow: 'Visual Table Studio',
    title: 'Markdown Table Generator & Formatter',
    addRow: 'Add Row',
    addCol: 'Add Column',
    transpose: 'Transpose',
    importBtn: 'Import CSV / TSV / MD / JSON',
    importPlaceholder:
      'Paste Excel/Sheets cells (TSV), CSV lines, Markdown table, or a JSON array of objects…',
    applyImport: 'Parse & Load Table',
    cancel: 'Cancel',
    headerPlaceholder: 'Header',
    cellPlaceholder: 'Cell',
    outputEyebrow: 'Generated Markup',
    outputTitle: 'Aligned Output Code',
    previewEyebrow: 'Rendered Preview',
    previewTitle: 'Live Table Preview',
    fmtPretty: 'Pretty Markdown',
    fmtCompact: 'Compact Markdown',
    fmtHtml: 'HTML Table',
    fmtCsv: 'CSV',
    fmtLatex: 'LaTeX',
    sampleReset: 'Reset Sample',
  },
  'zh-CN': {
    eyebrow: '可视化表格工坊',
    title: 'Markdown 表格可视化生成器与美化器',
    addRow: '新增行',
    addCol: '新增列',
    transpose: '行列转置',
    importBtn: '粘贴导入 Excel / CSV / MD / JSON',
    importPlaceholder: '直接粘贴 Excel/飞书/Notion 表格、CSV、已有 Markdown 表格或 JSON 数组…',
    applyImport: '解析并载入表格',
    cancel: '取消',
    headerPlaceholder: '列标题',
    cellPlaceholder: '内容',
    outputEyebrow: '格式化输出',
    outputTitle: '自动对齐的表格代码',
    previewEyebrow: '实时渲染',
    previewTitle: '表格渲染预览',
    fmtPretty: '美化对齐 Markdown',
    fmtCompact: '紧凑 Markdown',
    fmtHtml: 'HTML 表格',
    fmtCsv: 'CSV',
    fmtLatex: 'LaTeX',
    sampleReset: '重置样例',
  },
  ja: {
    eyebrow: 'テーブル編集スタジオ',
    title: 'Markdown テーブル生成・整形ツール',
    addRow: '行を追加',
    addCol: '列を追加',
    transpose: '行列入替',
    importBtn: 'Excel / CSV / MD / JSON 取込',
    importPlaceholder:
      'Excel / スプレッドシートのコピー(TSV)、CSV、Markdown テーブル、JSON 配列を貼り付け…',
    applyImport: '解析して読み込む',
    cancel: 'キャンセル',
    headerPlaceholder: '見出し',
    cellPlaceholder: '値',
    outputEyebrow: '生成コード',
    outputTitle: '整形済み出力',
    previewEyebrow: 'ライブプレビュー',
    previewTitle: 'テーブル表示確認',
    fmtPretty: '整形 Markdown',
    fmtCompact: 'コンパクト MD',
    fmtHtml: 'HTML テーブル',
    fmtCsv: 'CSV',
    fmtLatex: 'LaTeX',
    sampleReset: 'サンプルに戻す',
  },
}

/** Approximate terminal/monospace visual display width (CJK = 2, ASCII = 1). */
function visualWidth(str: string): number {
  let width = 0
  for (const ch of str) {
    const code = ch.codePointAt(0) ?? 0
    const isWide =
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6) ||
      code >= 0x1f300
    width += isWide ? 2 : 1
  }
  return width
}

function escapeMdCell(cell: string): string {
  return cell.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

function padCell(text: string, targetWidth: number, align: ColAlign): string {
  const diff = Math.max(0, targetWidth - visualWidth(text))
  if (align === 'right') return ' '.repeat(diff) + text
  if (align === 'center') {
    const left = Math.floor(diff / 2)
    return ' '.repeat(left) + text + ' '.repeat(diff - left)
  }
  return text + ' '.repeat(diff)
}

function buildSeparator(width: number, align: ColAlign, compact: boolean): string {
  if (compact) {
    if (align === 'center') return ':---:'
    if (align === 'right') return '---:'
    return '---'
  }
  const len = Math.max(3, width)
  if (align === 'center') return `:${'-'.repeat(Math.max(1, len - 2))}:`
  if (align === 'right') return `${'-'.repeat(Math.max(2, len - 1))}:`
  return '-'.repeat(len)
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"' && cell.trim().length === 0) {
      inQuotes = true
      cell = ''
    } else if (ch === delimiter) {
      row.push(cell.trim())
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell.trim())
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  row.push(cell.trim())
  if (row.some((c) => c !== '')) rows.push(row)
  return rows
}

function parseSmartImport(raw: string): {
  headers: string[]
  rows: string[][]
  aligns: ColAlign[]
} | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  // 1. JSON array of objects or arrays
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) return null
        if (Array.isArray(parsed[0])) {
          const matrix = parsed.map((r) => (Array.isArray(r) ? r.map(String) : [String(r)]))
          const cols = Math.max(0, ...matrix.map((r) => r.length))
          if (cols === 0) return null
          const headers = Array.from({ length: cols }, (_, i) => matrix[0][i] ?? `Col ${i + 1}`)
          const bodyRows = matrix
            .slice(1)
            .map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ''))
          const rows = bodyRows.length > 0 ? bodyRows : [headers.map(() => '')]
          return { headers, rows, aligns: headers.map(() => 'left') }
        }
        if (typeof parsed[0] === 'object' && parsed[0] !== null) {
          const keySet = new Set<string>()
          for (const item of parsed) {
            if (item && typeof item === 'object' && !Array.isArray(item)) {
              for (const k of Object.keys(item as Record<string, unknown>)) keySet.add(k)
            }
          }
          const headers = Array.from(keySet)
          if (headers.length === 0) return null
          const rows = parsed.map((item) =>
            headers.map((k) => {
              const v = (item as Record<string, unknown>)?.[k]
              return v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
            }),
          )
          return { headers, rows, aligns: headers.map(() => 'left') }
        }
      }
    } catch {
      // fall through
    }
  }

  // 2. Markdown pipe table
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length >= 2 && lines[0].includes('|') && /^\|?[\s:|-]+\|?$/.test(lines[1].trim())) {
    const splitPipe = (line: string) => {
      let s = line.trim()
      if (s.startsWith('|')) s = s.slice(1)
      if (s.endsWith('|')) s = s.slice(0, -1)
      return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))
    }
    const headers = splitPipe(lines[0])
    const aligns: ColAlign[] = splitPipe(lines[1]).map((sep) => {
      const s = sep.trim()
      if (s.startsWith(':') && s.endsWith(':')) return 'center'
      if (s.endsWith(':')) return 'right'
      return 'left'
    })
    const rows = lines
      .slice(2)
      .map((l) => {
        const cells = splitPipe(l)
        return headers.map((_, idx) => cells[idx] ?? '')
      })
    return {
      headers,
      rows: rows.length > 0 ? rows : [headers.map(() => '')],
      aligns: headers.map((_, idx) => aligns[idx] ?? 'left'),
    }
  }

  // 3. TSV (Excel/Sheets copy-paste) or CSV
  const delimiter = trimmed.includes('\t') ? '\t' : ','
  const matrix = parseDelimited(trimmed, delimiter)
  if (matrix.length === 0) return null
  const cols = Math.max(0, ...matrix.map((r) => r.length))
  if (cols === 0) return null
  const headers = Array.from({ length: cols }, (_, i) => matrix[0][i] || `Col ${i + 1}`)
  const rows =
    matrix.length > 1
      ? matrix.slice(1).map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ''))
      : [headers.map(() => '')]
  return { headers, rows, aligns: headers.map(() => 'left') }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeLatex(s: string): string {
  return s.replace(/[\\&%$#_{}^~]/g, (ch) => {
    switch (ch) {
      case '\\':
        return '\\textbackslash{}'
      case '^':
        return '\\textasciicircum{}'
      case '~':
        return '\\textasciitilde{}'
      default:
        return `\\${ch}`
    }
  })
}

export function MarkdownTableTool() {
  const copy = useLocalizedCopy(COPY)
  const [headers, setHeaders] = useState<string[]>(INITIAL_HEADERS)
  const [aligns, setAligns] = useState<ColAlign[]>(INITIAL_ALIGNS)
  const [rows, setRows] = useState<string[][]>(INITIAL_ROWS)
  const [format, setFormat] = useState<ExportFormat>('markdown-pretty')
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const [sortState, setSortState] = useState<{ col: number; asc: boolean } | null>(null)

  const updateHeader = (colIdx: number, val: string) => {
    setHeaders((prev) => prev.map((h, i) => (i === colIdx ? val : h)))
  }

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    setRows((prev) =>
      prev.map((r, ri) => (ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? val : c)) : r)),
    )
  }

  const cycleAlign = (colIdx: number) => {
    const order: ColAlign[] = ['left', 'center', 'right']
    setAligns((prev) =>
      prev.map((a, i) => (i === colIdx ? order[(order.indexOf(a) + 1) % order.length] : a)),
    )
  }

  const addRow = () => setRows((prev) => [...prev, headers.map(() => '')])

  const removeRow = (rowIdx: number) => {
    if (rows.length <= 1) return
    setRows((prev) => prev.filter((_, i) => i !== rowIdx))
  }

  const addColumn = () => {
    setHeaders((prev) => [...prev, `Col ${prev.length + 1}`])
    setAligns((prev) => [...prev, 'left'])
    setRows((prev) => prev.map((r) => [...r, '']))
  }

  const removeColumn = (colIdx: number) => {
    if (headers.length <= 1) return
    setHeaders((prev) => prev.filter((_, i) => i !== colIdx))
    setAligns((prev) => prev.filter((_, i) => i !== colIdx))
    setRows((prev) => prev.map((r) => r.filter((_, i) => i !== colIdx)))
  }

  const handleSort = (colIdx: number) => {
    const asc = sortState?.col === colIdx ? !sortState.asc : true
    setSortState({ col: colIdx, asc })
    setRows((prev) =>
      [...prev].sort((a, b) => {
        const av = a[colIdx] ?? ''
        const bv = b[colIdx] ?? ''
        const numA = Number(av)
        const numB = Number(bv)
        if (!Number.isNaN(numA) && !Number.isNaN(numB) && av !== '' && bv !== '') {
          return asc ? numA - numB : numB - numA
        }
        return asc ? av.localeCompare(bv) : bv.localeCompare(av)
      }),
    )
  }

  const handleTranspose = () => {
    const matrix = [headers, ...rows]
    const nextCols = matrix.length
    const nextRowsCount = headers.length
    const transposed: string[][] = Array.from({ length: nextRowsCount }, (_, r) =>
      Array.from({ length: nextCols }, (_, c) => matrix[c]?.[r] ?? ''),
    )
    const nextHeaders = transposed[0] ?? ['Col 1']
    setHeaders(nextHeaders)
    setAligns(nextHeaders.map(() => 'left'))
    setRows(transposed.slice(1).length > 0 ? transposed.slice(1) : [nextHeaders.map(() => '')])
  }

  const handleApplyImport = () => {
    const parsed = parseSmartImport(importText)
    if (!parsed) return
    setHeaders(parsed.headers)
    setAligns(parsed.aligns)
    setRows(parsed.rows)
    setShowImport(false)
    setImportText('')
  }

  const output = useMemo(() => {
    const safeHeaders = headers.map(escapeMdCell)
    const safeRows = rows.map((r) => headers.map((_, ci) => escapeMdCell(r[ci] ?? '')))

    if (format === 'markdown-pretty' || format === 'markdown-compact') {
      const compact = format === 'markdown-compact'
      const widths = headers.map((_, ci) => {
        const all = [safeHeaders[ci], ...safeRows.map((r) => r[ci])]
        return Math.max(3, ...all.map(visualWidth))
      })
      const formatLine = (cells: string[]) =>
        compact
          ? `| ${cells.join(' | ')} |`
          : `| ${cells.map((c, ci) => padCell(c, widths[ci], aligns[ci])).join(' | ')} |`
      const sepLine = `| ${widths.map((w, ci) => buildSeparator(w, aligns[ci], compact)).join(' | ')} |`
      return [formatLine(safeHeaders), sepLine, ...safeRows.map(formatLine)].join('\n')
    }

    if (format === 'html') {
      const ths = headers
        .map((h, i) => `      <th style="text-align:${aligns[i]}">${escapeHtml(h)}</th>`)
        .join('\n')
      const trs = rows
        .map(
          (r) =>
            `    <tr>\n${headers
              .map(
                (_, i) =>
                  `      <td style="text-align:${aligns[i]}">${escapeHtml(r[i] ?? '')}</td>`,
              )
              .join('\n')}\n    </tr>`,
        )
        .join('\n')
      return `<table>\n  <thead>\n    <tr>\n${ths}\n    </tr>\n  </thead>\n  <tbody>\n${trs}\n  </tbody>\n</table>`
    }

    if (format === 'csv') {
      const quoteCsv = (val: string) =>
        /[",\n\r]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val
      return [headers, ...rows].map((r) => r.map(quoteCsv).join(',')).join('\n')
    }

    // LaTeX tabular
    const colSpec = aligns.map((a) => (a === 'center' ? 'c' : a === 'right' ? 'r' : 'l')).join(' | ')
    const headerRow = `${headers.map(escapeLatex).join(' & ')} \\\\`
    const bodyRows = rows.map((r) => `  ${r.map(escapeLatex).join(' & ')} \\\\`).join('\n')
    return `\\begin{tabular}{| ${colSpec} |}\n  \\hline\n  ${headerRow}\n  \\hline\n${bodyRows}\n  \\hline\n\\end{tabular}`
  }, [headers, aligns, rows, format])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="primary" onClick={addRow}>
              <Plus className="h-3.5 w-3.5" />
              {copy.addRow}
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={addColumn}>
              <Plus className="h-3.5 w-3.5" />
              {copy.addCol}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={handleTranspose}>
              {copy.transpose}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setShowImport((v) => !v)}>
              <Upload className="h-3.5 w-3.5" />
              {copy.importBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setHeaders(INITIAL_HEADERS)
                setAligns(INITIAL_ALIGNS)
                setRows(INITIAL_ROWS)
              }}
            >
              {copy.sampleReset}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          {showImport && (
            <div className="space-y-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
              <ToolField label={copy.importBtn}>
                <ToolTextarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={copy.importPlaceholder}
                  className="pt-mono text-xs"
                />
              </ToolField>
              <div className="flex items-center gap-2">
                <ToolButton size="sm" variant="primary" onClick={handleApplyImport}>
                  {copy.applyImport}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => setShowImport(false)}>
                  {copy.cancel}
                </ToolButton>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[var(--pt-border)]">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--pt-surface-alt)]">
                  <th className="w-9 border-b border-r border-[var(--pt-border)] px-2 py-2 text-center text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                    #
                  </th>
                  {headers.map((header, ci) => (
                    <th
                      key={ci}
                      className="min-w-[140px] border-b border-r border-[var(--pt-border)] p-1.5 last:border-r-0"
                    >
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => cycleAlign(ci)}
                            className="rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                            title={`Align: ${aligns[ci]}`}
                          >
                            {aligns[ci] === 'left' && <AlignLeft className="h-3 w-3" />}
                            {aligns[ci] === 'center' && <AlignCenter className="h-3 w-3" />}
                            {aligns[ci] === 'right' && <AlignRight className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSort(ci)}
                            className="rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                            title="Sort column"
                          >
                            <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </div>
                        {headers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeColumn(ci)}
                            className="rounded-md p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                            title="Remove column"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <input
                        value={header}
                        onChange={(e) => updateHeader(ci, e.target.value)}
                        placeholder={copy.headerPlaceholder}
                        style={{ textAlign: aligns[ci] }}
                        className="w-full rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-1.5 font-semibold text-[var(--pt-ink)] outline-none focus:border-[var(--pt-accent)]"
                      />
                    </th>
                  ))}
                  <th className="w-9 border-b border-[var(--pt-border)]" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, ri) => (
                  <tr key={ri} className="border-b border-[var(--pt-border)] last:border-b-0">
                    <td className="border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {ri + 1}
                    </td>
                    {headers.map((_, ci) => (
                      <td
                        key={ci}
                        className="border-r border-[var(--pt-border)] p-1.5 last:border-r-0"
                      >
                        <input
                          value={row[ci] ?? ''}
                          onChange={(e) => updateCell(ri, ci, e.target.value)}
                          placeholder={copy.cellPlaceholder}
                          style={{ textAlign: aligns[ci] }}
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-[var(--pt-ink)] outline-none hover:border-[var(--pt-border)] focus:border-[var(--pt-accent)] focus:bg-[var(--pt-surface-elevated)]"
                        />
                      </td>
                    ))}
                    <td className="p-1 text-center">
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(ri)}
                          className="rounded-md p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                          title="Remove row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow={copy.outputEyebrow}
          title={copy.outputTitle}
          actions={<CopyButton value={output} />}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['markdown-pretty', copy.fmtPretty],
                  ['markdown-compact', copy.fmtCompact],
                  ['html', copy.fmtHtml],
                  ['csv', copy.fmtCsv],
                  ['latex', copy.fmtLatex],
                ] as Array<[ExportFormat, string]>
              ).map(([id, label]) => (
                <ToolButton
                  key={id}
                  size="sm"
                  variant={format === id ? 'primary' : 'secondary'}
                  onClick={() => setFormat(id)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>
            <CodeOutput value={output} copyable={false} className="overflow-x-auto whitespace-pre" />
          </div>
        </ToolPanel>

        <ToolPanel eyebrow={copy.previewEyebrow} title={copy.previewTitle}>
          <div className="overflow-x-auto rounded-xl border border-[var(--pt-border)]">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--pt-surface-alt)]">
                  {headers.map((h, ci) => (
                    <th
                      key={ci}
                      style={{ textAlign: aligns[ci] }}
                      className="border-b border-[var(--pt-border)] px-3 py-2 font-bold text-[var(--pt-ink)]"
                    >
                      {h || '—'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr
                    key={ri}
                    className="border-b border-[var(--pt-border-subtle)] last:border-b-0 odd:bg-[var(--pt-surface)] even:bg-[var(--pt-surface-alt)]/40"
                  >
                    {headers.map((_, ci) => (
                      <td
                        key={ci}
                        style={{ textAlign: aligns[ci] }}
                        className="px-3 py-2 text-[var(--pt-ink-soft)]"
                      >
                        {r[ci] || ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
