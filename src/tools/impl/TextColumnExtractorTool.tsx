import { Columns2, Download, Sparkles } from 'lucide-react'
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type DelimiterMode = 'whitespace' | 'comma' | 'tab' | 'pipe' | 'colon' | 'regex'
type OutputMode = 'join' | 'template' | 'markdown' | 'sql-in' | 'sql-values' | 'json'

const SAMPLES: Array<{
  id: string
  delimiter: DelimiterMode
  hasHeader: boolean
  label: Record<LocaleId, string>
  text: string
}> = [
  {
    id: 'k8s',
    delimiter: 'whitespace',
    hasHeader: true,
    label: { en: 'kubectl get pods', 'zh-CN': 'K8s Pods 输出', ja: 'kubectl 出力' },
    text: `NAME                            READY   STATUS    RESTARTS   AGE
api-gateway-7d9f8c6b5-xk2p9     1/1     Running   0          14d
auth-service-6c8b7f4d2-m4n8q    1/1     Running   2          9d
worker-queue-5b9a3e1c8-t7v2w    0/1     CrashLoop 12         3h
billing-cron-8a4d2c7e1-p9r5s    1/1     Running   0          21d`,
  },
  {
    id: 'csv',
    delimiter: 'comma',
    hasHeader: true,
    label: { en: 'CSV Users', 'zh-CN': 'CSV 用户表', ja: 'CSV ユーザー一覧' },
    text: `id,name,email,role,city
101,Alice Chen,alice@example.com,admin,Shanghai
102,Kenji Sato,kenji@example.jp,editor,Tokyo
103,David Park,david@example.com,viewer,Seoul
104,Emma Wilson,emma@example.co.uk,admin,London`,
  },
  {
    id: 'nginx',
    delimiter: 'whitespace',
    hasHeader: false,
    label: { en: 'Access Log', 'zh-CN': '访问日志', ja: 'アクセスログ' },
    text: `192.168.1.10 GET /api/v1/tools 200 18ms
192.168.1.24 POST /api/v1/auth 401 42ms
10.0.0.8 GET /images/logo.svg 200 4ms
172.16.0.5 GET /api/v1/search 500 315ms`,
  },
]

function parseCsvRow(line: string, sep: string): string[] {
  const cells: string[] = []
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
    } else if (!inQuotes && ch === sep) {
      cells.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur)
  return cells
}

function splitLine(
  line: string,
  mode: DelimiterMode,
  customRegex: string,
  trimCells: boolean,
): string[] {
  let parts: string[]
  if (mode === 'whitespace') {
    parts = line.trim().split(/\s+/)
  } else if (mode === 'comma') {
    parts = parseCsvRow(line, ',')
  } else if (mode === 'tab') {
    parts = line.split('\t')
  } else if (mode === 'pipe') {
    parts = line.replace(/^\||\|$/g, '').split('|')
  } else if (mode === 'colon') {
    parts = line.split(':')
  } else {
    try {
      const rx = new RegExp(customRegex || '\\s+')
      parts = line.split(rx)
    } catch {
      parts = [line]
    }
  }
  return trimCells ? parts.map((p) => p.trim()) : parts
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    configTitle: string
    columnsTitle: string
    outputTitle: string
    delimiter: string
    delimWhitespace: string
    delimComma: string
    delimTab: string
    delimPipe: string
    delimColon: string
    delimRegex: string
    customRegex: string
    trimCells: string
    skipEmpty: string
    firstRowHeader: string
    dedupeOutput: string
    selectColsHint: string
    selectAll: string
    clearCols: string
    outputMode: string
    modeJoin: string
    modeTemplate: string
    modeMarkdown: string
    modeSqlIn: string
    modeSqlValues: string
    modeJson: string
    joinSeparator: string
    templateLabel: string
    templateHint: string
    statRows: string
    statCols: string
    statOutLines: string
    downloadBtn: string
    sqlTable: string
  }
> = {
  en: {
    inputTitle: 'Raw Multi-Line Text / Log / Table',
    configTitle: 'Split & Output Rules',
    columnsTitle: 'Click Columns to Extract & Order',
    outputTitle: 'Extracted Result',
    delimiter: 'Split Delimiter',
    delimWhitespace: 'Whitespace (spaces / tabs)',
    delimComma: 'Comma (CSV)',
    delimTab: 'Tab (TSV)',
    delimPipe: 'Pipe (|)',
    delimColon: 'Colon (:)',
    delimRegex: 'Custom Regex',
    customRegex: 'Regex Pattern',
    trimCells: 'Trim Whitespace',
    skipEmpty: 'Skip Empty Lines',
    firstRowHeader: '1st Row Is Header',
    dedupeOutput: 'Deduplicate Output',
    selectColsHint: 'Order of selection determines output column order.',
    selectAll: 'All Columns',
    clearCols: 'Reset',
    outputMode: 'Output Format',
    modeJoin: 'Delimited Columns',
    modeTemplate: 'Custom Template ($1, $2, $NF, $NR)',
    modeMarkdown: 'Markdown Table',
    modeSqlIn: 'SQL IN (...) List',
    modeSqlValues: 'SQL INSERT VALUES',
    modeJson: 'JSON Array',
    joinSeparator: 'Join Separator',
    templateLabel: 'Row Template',
    templateHint: 'Use $1..$N for columns, $NF for last column, $NR for row #, $0 for raw line.',
    statRows: 'Parsed Rows',
    statCols: 'Detected Columns',
    statOutLines: 'Output Lines',
    downloadBtn: 'Download',
    sqlTable: 'Table Name',
  },
  'zh-CN': {
    inputTitle: '原始多行文本 / 日志 / 表格',
    configTitle: '分列与重组规则',
    columnsTitle: '点选需要提取的列（按点选顺序排列）',
    outputTitle: '提取与重组结果',
    delimiter: '分列分隔符',
    delimWhitespace: '空白符（空格/制表符，类 awk）',
    delimComma: '逗号 (CSV)',
    delimTab: '制表符 (TSV)',
    delimPipe: '竖线 (|)',
    delimColon: '冒号 (:)',
    delimRegex: '自定义正则',
    customRegex: '分隔正则表达式',
    trimCells: '去除单元格首尾空格',
    skipEmpty: '忽略空行',
    firstRowHeader: '首行作为列名表头',
    dedupeOutput: '结果去重',
    selectColsHint: '点击下方列标签即可勾选/取消并控制输出顺序。',
    selectAll: '全选所有列',
    clearCols: '重置选择',
    outputMode: '输出重组模式',
    modeJoin: '按分隔符拼接列',
    modeTemplate: '自定义模板 ($1, $2, $NF, $NR)',
    modeMarkdown: 'Markdown 表格',
    modeSqlIn: 'SQL IN (...) 列表',
    modeSqlValues: 'SQL INSERT VALUES',
    modeJson: 'JSON 对象数组',
    joinSeparator: '输出连接符',
    templateLabel: '行格式化模板',
    templateHint: '支持 $1..$N 取第 N 列、$NF 取最后一列、$NR 行号、$0 整行原文。',
    statRows: '解析行数',
    statCols: '识别列数',
    statOutLines: '输出行数',
    downloadBtn: '下载结果',
    sqlTable: '目标表名',
  },
  ja: {
    inputTitle: '複数行テキスト / ログ入力',
    configTitle: '分割・出力ルール',
    columnsTitle: '抽出する列をクリック選択（選択順に出力）',
    outputTitle: '抽出・整形結果',
    delimiter: '区切り文字',
    delimWhitespace: '空白文字（スペース・タブ）',
    delimComma: 'カンマ (CSV)',
    delimTab: 'タブ (TSV)',
    delimPipe: 'パイプ (|)',
    delimColon: 'コロン (:)',
    delimRegex: 'カスタム正規表現',
    customRegex: '正規表現パターン',
    trimCells: 'セル前後空白を除去',
    skipEmpty: '空行をスキップ',
    firstRowHeader: '1行目をヘッダー扱い',
    dedupeOutput: '出力行を重複除去',
    selectColsHint: '選択した順序で列が出力されます。',
    selectAll: '全列選択',
    clearCols: 'リセット',
    outputMode: '出力形式',
    modeJoin: '区切り文字で結合',
    modeTemplate: 'カスタムテンプレート ($1, $2, $NF)',
    modeMarkdown: 'Markdown テーブル',
    modeSqlIn: 'SQL IN (...) リスト',
    modeSqlValues: 'SQL INSERT VALUES',
    modeJson: 'JSON 配列',
    joinSeparator: '結合区切り文字',
    templateLabel: 'テンプレート',
    templateHint: '$1..$N で列参照、$NF で最終列、$NR で行番号、$0 で元行全体。',
    statRows: '解析行数',
    statCols: '検出列数',
    statOutLines: '出力行数',
    downloadBtn: '保存',
    sqlTable: 'テーブル名',
  },
}

export function TextColumnExtractorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [input, setInput] = useState('')
  const [delimiter, setDelimiter] = useState<DelimiterMode>(SAMPLES[0].delimiter)
  const [customRegex, setCustomRegex] = useState('[,;\\t]+')
  const [trimCells, setTrimCells] = useState(true)
  const [skipEmpty, setSkipEmpty] = useState(true)
  const [firstRowHeader, setFirstRowHeader] = useState(true)
  const [dedupeOutput, setDedupeOutput] = useState(false)

  const [selectedCols, setSelectedCols] = useState<number[]>([0, 2, 4])
  const [outputMode, setOutputMode] = useState<OutputMode>('join')
  const [joinSep, setJoinSep] = useState('\t')
  const [template, setTemplate] = useState('$1 -> $3 ($5)')
  const [sqlTable, setSqlTable] = useState('records')

  const parsed = useMemo(() => {
    const rawLines = input.split(/\r?\n/)
    const filtered = skipEmpty ? rawLines.filter((l) => l.trim().length > 0) : rawLines
    const rows = filtered.map((line) => ({
      raw: line,
      cells: splitLine(line, delimiter, customRegex, trimCells),
    }))
    const maxCols = rows.reduce((m, r) => Math.max(m, r.cells.length), 0)
    const headerCells = firstRowHeader && rows.length > 0 ? rows[0].cells : []
    const dataRows = firstRowHeader ? rows.slice(1) : rows
    return { rows, headerCells, dataRows, maxCols }
  }, [input, delimiter, customRegex, trimCells, skipEmpty, firstRowHeader])

  const effectiveCols = useMemo(() => {
    const valid = selectedCols.filter((c) => c >= 0 && c < parsed.maxCols)
    if (valid.length > 0) return valid
    return Array.from({ length: parsed.maxCols }, (_, i) => i)
  }, [selectedCols, parsed.maxCols])

  const toggleCol = (idx: number) => {
    setSelectedCols((prev) =>
      prev.includes(idx) ? prev.filter((c) => c !== idx) : [...prev, idx],
    )
  }

  const colHeaderName = (idx: number) => parsed.headerCells[idx] || `col_${idx + 1}`

  const output = useMemo(() => {
    const rows = parsed.dataRows
    if (rows.length === 0) return ''

    const escapeSql = (val: string) => `'${val.replace(/'/g, "''")}'`

    if (outputMode === 'markdown') {
      const headers = effectiveCols.map((c) => colHeaderName(c).replace(/\|/g, '\\|'))
      const sep = effectiveCols.map(() => '---')
      let bodyLines = rows.map((r) =>
        `| ${effectiveCols.map((c) => (r.cells[c] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`,
      )
      if (dedupeOutput) bodyLines = Array.from(new Set(bodyLines))
      return [`| ${headers.join(' | ')} |`, `| ${sep.join(' | ')} |`, ...bodyLines].join('\n')
    }

    if (outputMode === 'sql-in') {
      const targetCol = effectiveCols[0] ?? 0
      let vals = rows.map((r) => r.cells[targetCol] ?? '')
      if (dedupeOutput) vals = Array.from(new Set(vals))
      return `IN (\n  ${vals.map(escapeSql).join(',\n  ')}\n)`
    }

    if (outputMode === 'sql-values') {
      const colNames = effectiveCols.map((c) => colHeaderName(c)).join(', ')
      let tupleLines = rows.map(
        (r) => `  (${effectiveCols.map((c) => escapeSql(r.cells[c] ?? '')).join(', ')})`,
      )
      if (dedupeOutput) tupleLines = Array.from(new Set(tupleLines))
      return `INSERT INTO ${sqlTable || 'records'} (${colNames}) VALUES\n${tupleLines.join(',\n')};`
    }

    if (outputMode === 'json') {
      let objs = rows.map((r) => {
        const obj: Record<string, string> = {}
        for (const c of effectiveCols) {
          obj[colHeaderName(c)] = r.cells[c] ?? ''
        }
        return obj
      })
      if (dedupeOutput) {
        const seen = new Set<string>()
        objs = objs.filter((obj) => {
          const key = JSON.stringify(obj)
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
      }
      return JSON.stringify(objs, null, 2)
    }

    const actualJoin = joinSep === '\\t' ? '\t' : joinSep === '\\n' ? '\n' : joinSep
    let lines = rows.map((r, rowIdx) => {
      if (outputMode === 'template') {
        return template.replace(/\$(NR\b|NF\b|0\b|\d+)/g, (_, token: string) => {
          if (token === 'NR') return String(rowIdx + 1)
          if (token === 'NF') return r.cells[r.cells.length - 1] ?? ''
          if (token === '0') return r.raw
          const idx = Number(token) - 1
          return idx >= 0 ? (r.cells[idx] ?? '') : ''
        })
      }
      return effectiveCols.map((c) => r.cells[c] ?? '').join(actualJoin)
    })

    if (dedupeOutput) lines = Array.from(new Set(lines))
    return lines.join('\n')
  }, [parsed, effectiveCols, outputMode, joinSep, template, sqlTable, dedupeOutput])

  const outLineCount = output ? output.split('\n').length : 0

  const downloadOutput = () => {
    if (!output) return
    const ext = outputMode === 'json' ? 'json' : outputMode === 'markdown' ? 'md' : outputMode.startsWith('sql') ? 'sql' : 'txt'
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panetool-columns.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.statRows} value={parsed.dataRows.length} />
        <StatTile label={copy.statCols} value={parsed.maxCols} />
        <StatTile label={copy.statOutLines} value={outLineCount} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Input + Rules */}
        <div className="flex flex-col gap-5">
          <ToolPanel
            title={copy.inputTitle}
            actions={
              <div className="flex flex-wrap gap-1.5">
                {SAMPLES.map((s) => (
                  <ToolButton
                    key={s.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setInput(s.text)
                      setDelimiter(s.delimiter)
                      setFirstRowHeader(s.hasHeader)
                      setSelectedCols([0, 1, 2])
                    }}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{s.label[locale]}</span>
                  </ToolButton>
                ))}
              </div>
            }
          >
            <ToolTextarea
              rows={9}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLES[0].text}
              className="pt-mono text-xs"
              spellCheck={false}
            />
          </ToolPanel>

          <ToolPanel title={copy.configTitle}>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={copy.delimiter}>
                  <ToolSelect
                    value={delimiter}
                    onChange={(e) => setDelimiter(e.target.value as DelimiterMode)}
                  >
                    <option value="whitespace">{copy.delimWhitespace}</option>
                    <option value="comma">{copy.delimComma}</option>
                    <option value="tab">{copy.delimTab}</option>
                    <option value="pipe">{copy.delimPipe}</option>
                    <option value="colon">{copy.delimColon}</option>
                    <option value="regex">{copy.delimRegex}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.outputMode}>
                  <ToolSelect
                    value={outputMode}
                    onChange={(e) => setOutputMode(e.target.value as OutputMode)}
                  >
                    <option value="join">{copy.modeJoin}</option>
                    <option value="template">{copy.modeTemplate}</option>
                    <option value="markdown">{copy.modeMarkdown}</option>
                    <option value="sql-in">{copy.modeSqlIn}</option>
                    <option value="sql-values">{copy.modeSqlValues}</option>
                    <option value="json">{copy.modeJson}</option>
                  </ToolSelect>
                </ToolField>
              </div>

              {delimiter === 'regex' && (
                <ToolField label={copy.customRegex}>
                  <ToolInput
                    value={customRegex}
                    onChange={(e) => setCustomRegex(e.target.value)}
                    className="pt-mono"
                  />
                </ToolField>
              )}

              {outputMode === 'join' && (
                <ToolField label={copy.joinSeparator}>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolInput
                      value={joinSep === '\t' ? '\\t' : joinSep}
                      onChange={(e) => setJoinSep(e.target.value)}
                      className="pt-mono w-32"
                    />
                    {[
                      { label: 'Tab (\\t)', v: '\\t' },
                      { label: 'Comma (, )', v: ', ' },
                      { label: 'Pipe ( | )', v: ' | ' },
                      { label: 'Space', v: ' ' },
                    ].map((opt) => (
                      <ToolButton
                        key={opt.label}
                        variant="ghost"
                        size="sm"
                        onClick={() => setJoinSep(opt.v)}
                      >
                        {opt.label}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              )}

              {outputMode === 'template' && (
                <ToolField label={copy.templateLabel} hint={copy.templateHint}>
                  <ToolInput
                    value={template}
                    onChange={(e) => setTemplate(e.target.value)}
                    className="pt-mono"
                  />
                </ToolField>
              )}

              {outputMode === 'sql-values' && (
                <ToolField label={copy.sqlTable}>
                  <ToolInput
                    value={sqlTable}
                    onChange={(e) => setSqlTable(e.target.value)}
                    className="pt-mono"
                  />
                </ToolField>
              )}

              <div className="flex flex-wrap gap-x-5 gap-y-2.5 pt-1">
                <ToolToggle checked={firstRowHeader} onChange={setFirstRowHeader} label={copy.firstRowHeader} />
                <ToolToggle checked={trimCells} onChange={setTrimCells} label={copy.trimCells} />
                <ToolToggle checked={skipEmpty} onChange={setSkipEmpty} label={copy.skipEmpty} />
                <ToolToggle checked={dedupeOutput} onChange={setDedupeOutput} label={copy.dedupeOutput} />
              </div>
            </div>
          </ToolPanel>
        </div>

        {/* Right: Column Picker + Output */}
        <div className="flex flex-col gap-5">
          <ToolPanel
            title={copy.columnsTitle}
            actions={
              <div className="flex items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedCols(Array.from({ length: parsed.maxCols }, (_, i) => i))}
                >
                  {copy.selectAll}
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => setSelectedCols([])}>
                  {copy.clearCols}
                </ToolButton>
              </div>
            }
          >
            <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.selectColsHint}</p>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: parsed.maxCols }, (_, idx) => {
                const orderIdx = selectedCols.indexOf(idx)
                const active = orderIdx !== -1
                const preview = parsed.headerCells[idx] || parsed.dataRows[0]?.cells[idx] || '—'
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleCol(idx)}
                    className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors ${
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-ink-muted)]'
                    }`}
                  >
                    <Columns2 className="h-3 w-3 opacity-75" />
                    <span className="pt-mono font-bold">${idx + 1}</span>
                    <span className="max-w-[110px] truncate opacity-90">{preview}</span>
                    {active && (
                      <span className="ml-0.5 rounded bg-black/20 px-1 pt-mono text-[0.75rem]">
                        #{orderIdx + 1}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.outputTitle}
            actions={
              <div className="flex items-center gap-2">
                {effectiveCols.length > 0 && (
                  <ToolBadge>{effectiveCols.map((c) => `$${c + 1}`).join(' → ')}</ToolBadge>
                )}
                <CopyButton value={output} />
                <ToolButton variant="secondary" size="sm" onClick={downloadOutput} disabled={!output}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadBtn}</span>
                </ToolButton>
              </div>
            }
          >
            <CodeOutput value={output} copyable={false} className="min-h-[260px] max-h-[460px] overflow-auto" />
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
