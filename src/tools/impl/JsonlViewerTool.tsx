import { Download, Search, Trash2 } from 'lucide-react'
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
import { useRelayedText } from '#/tools/omni/payloadRelay'

type ExportFormat = 'json' | 'csv' | 'jsonl'

interface ParsedLine {
  lineNo: number
  raw: string
  ok: boolean
  value?: Record<string, unknown> | unknown
  error?: string
}

const SAMPLE_JSONL = `{"ts":"2026-12-09T06:01:12Z","level":"info","service":"edge-ssr","path":"/tools/base64-encoder","ms":14,"status":200}
{"ts":"2026-12-09T06:01:15Z","level":"warn","service":"edge-ssr","path":"/api/catalog/search","ms":182,"status":200}
{"ts":"2026-12-09T06:01:19Z","level":"error","service":"worker-pdf","path":"/jobs/ocr","ms":4210,"status":504,"err":"timeout"}
{"ts":"2026-12-09T06:01:24Z","level":"info","service":"edge-ssr","path":"/tools/toml-converter","ms":9,"status":200}
{"ts":"2026-12-09T06:01:30Z","level":"error","service":"edge-ssr","path":"/api/invalid","ms":3,"status":400,"err":"bad_query"}`

function cellString(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function getOwnField(obj: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    loadSample: string
    clearBtn: string
    searchLabel: string
    searchPlaceholder: string
    fieldLabel: string
    allFields: string
    exportLabel: string
    statTotal: string
    statValid: string
    statInvalid: string
    statMatched: string
    tableTitle: string
    exportTitle: string
    downloadBtn: string
    invalidLinesTitle: string
    noMatches: string
  }
> = {
  en: {
    inputTitle: 'JSONL / NDJSON Stream Input (one JSON object per line)',
    loadSample: 'Load Log Sample',
    clearBtn: 'Clear',
    searchLabel: 'Filter Records',
    searchPlaceholder: 'Search text or key=value (e.g. error, service=edge-ssr)...',
    fieldLabel: 'Filter Field',
    allFields: 'All fields',
    exportLabel: 'Export Filtered As',
    statTotal: 'Total Lines',
    statValid: 'Valid JSON',
    statInvalid: 'Malformed',
    statMatched: 'Matched Rows',
    tableTitle: 'Structured Table Preview',
    exportTitle: 'Filtered Export Output',
    downloadBtn: 'Download',
    invalidLinesTitle: 'Malformed Lines Skipped',
    noMatches: 'No records match the current filter.',
  },
  'zh-CN': {
    inputTitle: 'JSONL / NDJSON 日志流输入（每行一条 JSON）',
    loadSample: '载入日志示例',
    clearBtn: '清空',
    searchLabel: '筛选记录',
    searchPlaceholder: '输入关键词或 key=value（如 error、service=edge-ssr）…',
    fieldLabel: '筛选字段',
    allFields: '全部字段',
    exportLabel: '导出格式',
    statTotal: '总行数',
    statValid: '解析成功',
    statInvalid: '异常坏行',
    statMatched: '命中记录',
    tableTitle: '结构化表格预览',
    exportTitle: '筛选结果导出',
    downloadBtn: '下载文件',
    invalidLinesTitle: '异常跳过行明细',
    noMatches: '当前筛选条件下无匹配记录。',
  },
  ja: {
    inputTitle: 'JSONL / NDJSON ログ入力（1行1 JSON）',
    loadSample: 'ログサンプル',
    clearBtn: 'クリア',
    searchLabel: 'レコード絞り込み',
    searchPlaceholder: 'キーワードまたは key=value（例: error, service=edge-ssr）...',
    fieldLabel: '対象フィールド',
    allFields: '全フィールド',
    exportLabel: 'エクスポート形式',
    statTotal: '総行数',
    statValid: '正常 JSON',
    statInvalid: '構文エラー行',
    statMatched: '一致件数',
    tableTitle: 'テーブルプレビュー',
    exportTitle: '抽出結果エクスポート',
    downloadBtn: '保存',
    invalidLinesTitle: 'スキップされた不正行',
    noMatches: '条件に一致するレコードがありません。',
  },
}

export function JsonlViewerTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  useRelayedText('jsonl-ndjson-viewer', setInput)
  const [query, setQuery] = useState('')
  const [fieldFilter, setFieldFilter] = useState('__all__')
  const [exportFmt, setExportFmt] = useState<ExportFormat>('json')

  const parsed = useMemo(() => {
    const lines = input.split(/\r?\n/)
    const rows: ParsedLine[] = []
    const colSet = new Set<string>()

    lines.forEach((raw, idx) => {
      const trimmed = raw.trim()
      if (!trimmed) return
      try {
        const val = JSON.parse(trimmed)
        rows.push({ lineNo: idx + 1, raw: trimmed, ok: true, value: val })
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          for (const k of Object.keys(val as Record<string, unknown>)) colSet.add(k)
        }
      } catch (e) {
        rows.push({
          lineNo: idx + 1,
          raw: trimmed,
          ok: false,
          error: e instanceof Error ? e.message : String(e),
        })
      }
    })

    const validRows = rows.filter((r) => r.ok)
    const invalidRows = rows.filter((r) => !r.ok)
    const columns = Array.from(colSet)
    return { rows, validRows, invalidRows, columns }
  }, [input])

  const activeFieldFilter =
    fieldFilter === '__all__' || parsed.columns.includes(fieldFilter) ? fieldFilter : '__all__'

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return parsed.validRows

    const eqIdx = q.indexOf('=')
    if (eqIdx > 0 && activeFieldFilter === '__all__') {
      const fk = q.slice(0, eqIdx).trim()
      const fv = q.slice(eqIdx + 1).trim()
      return parsed.validRows.filter((r) => {
        if (!r.value || typeof r.value !== 'object' || Array.isArray(r.value)) return false
        const obj = r.value as Record<string, unknown>
        const actual = Object.entries(obj).find(([k]) => k.toLowerCase() === fk)?.[1]
        return actual !== undefined && cellString(actual).toLowerCase().includes(fv)
      })
    }

    return parsed.validRows.filter((r) => {
      if (activeFieldFilter !== '__all__') {
        if (!r.value || typeof r.value !== 'object' || Array.isArray(r.value)) return false
        const obj = r.value as Record<string, unknown>
        if (!Object.prototype.hasOwnProperty.call(obj, activeFieldFilter)) return false
        return cellString(obj[activeFieldFilter]).toLowerCase().includes(q)
      }
      return r.raw.toLowerCase().includes(q)
    })
  }, [parsed.validRows, query, activeFieldFilter])

  const exportedText = useMemo(() => {
    if (filtered.length === 0) return ''
    const values = filtered.map((r) => r.value)
    if (exportFmt === 'json') return JSON.stringify(values, null, 2)
    if (exportFmt === 'jsonl') return values.map((v) => JSON.stringify(v)).join('\n')
    const cols = parsed.columns
    if (cols.length === 0) return ''
    const header = cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')
    const body = values.map((v) => {
      const obj = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
      return cols
        .map((c) => `"${cellString(getOwnField(obj, c)).replace(/"/g, '""')}"`)
        .join(',')
    })
    return [header, ...body].join('\n')
  }, [filtered, exportFmt, parsed.columns])

  const handleDownload = () => {
    if (!exportedText) return
    const blob = new Blob([exportedText + '\n'], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `filtered.${exportFmt}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="JSONL / NDJSON"
        title={copy.inputTitle}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton size="sm" variant="ghost" onClick={() => setInput(SAMPLE_JSONL)}>
              {copy.loadSample}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              <Trash2 className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <ToolTextarea
          rows={7}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={SAMPLE_JSONL}
          className="pt-mono text-xs"
        />
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statTotal} value={parsed.rows.length} />
        <StatTile label={copy.statValid} value={parsed.validRows.length} />
        <StatTile label={copy.statInvalid} value={parsed.invalidRows.length} />
        <StatTile label={copy.statMatched} value={filtered.length} />
      </div>

      <div className="grid gap-3 rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 sm:grid-cols-12">
        <ToolField label={copy.searchLabel} className="sm:col-span-6">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
            <ToolInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-8 text-xs"
            />
          </div>
        </ToolField>

        <ToolField label={copy.fieldLabel} className="sm:col-span-3">
          <ToolSelect
            value={activeFieldFilter}
            onChange={(e) => setFieldFilter(e.target.value)}
            className="text-xs"
          >
            <option value="__all__">{copy.allFields}</option>
            {parsed.columns.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </ToolSelect>
        </ToolField>

        <ToolField label={copy.exportLabel} className="sm:col-span-3">
          <ToolSelect
            value={exportFmt}
            onChange={(e) => setExportFmt(e.target.value as ExportFormat)}
            className="text-xs"
          >
            <option value="json">JSON Array (.json)</option>
            <option value="csv">CSV Table (.csv)</option>
            <option value="jsonl">Clean JSONL (.jsonl)</option>
          </ToolSelect>
        </ToolField>
      </div>

      {parsed.invalidRows.length > 0 && (
        <ToolPanel eyebrow="ERRORS" title={copy.invalidLinesTitle}>
          <div className="space-y-1.5">
            {parsed.invalidRows.slice(0, 10).map((r) => (
              <div
                key={r.lineNo}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--pt-danger)]/35 bg-[var(--pt-danger)]/10 px-3 py-1.5 text-xs text-[var(--pt-danger)]"
              >
                <ToolBadge tone="danger">L{r.lineNo}</ToolBadge>
                <span className="pt-mono">{r.error}</span>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}

      <ToolPanel eyebrow={`${filtered.length} ROWS`} title={copy.tableTitle}>
        {filtered.length === 0 ? (
          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noMatches}</p>
        ) : parsed.columns.length > 0 ? (
          <div className="max-h-80 overflow-auto rounded-xl border border-[var(--pt-border)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[var(--pt-surface-alt)]">
                <tr>
                  <th className="border-b border-[var(--pt-border)] px-2.5 py-2 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    #
                  </th>
                  {parsed.columns.map((col) => (
                    <th
                      key={col}
                      className="border-b border-[var(--pt-border)] px-2.5 py-2 pt-mono text-xs font-bold text-[var(--pt-ink)]"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 200).map((row) => {
                  const obj =
                    row.value && typeof row.value === 'object' && !Array.isArray(row.value)
                      ? (row.value as Record<string, unknown>)
                      : {}
                  return (
                    <tr
                      key={row.lineNo}
                      className="border-b border-[var(--pt-border-subtle)] hover:bg-[var(--pt-surface-alt)]/50"
                    >
                      <td className="px-2.5 py-1.5 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {row.lineNo}
                      </td>
                      {parsed.columns.map((col) => {
                        const cellVal = cellString(getOwnField(obj, col))
                        return (
                          <td
                            key={col}
                            className="max-w-[260px] truncate px-2.5 py-1.5 pt-mono text-xs text-[var(--pt-ink)]"
                            title={cellVal}
                          >
                            {cellVal || '—'}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <CodeOutput value={exportedText} className="max-h-72 overflow-auto" />
        )}
      </ToolPanel>

      <ToolPanel
        eyebrow={exportFmt.toUpperCase()}
        title={copy.exportTitle}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton size="sm" variant="ghost" onClick={handleDownload} disabled={!exportedText}>
              <Download className="h-3.5 w-3.5" />
              {copy.downloadBtn}
            </ToolButton>
            <CopyButton value={exportedText} />
          </div>
        }
      >
        <CodeOutput value={exportedText} copyable={false} className="max-h-72 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
