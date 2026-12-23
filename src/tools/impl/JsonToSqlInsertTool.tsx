import { Database, Download, Trash2 } from 'lucide-react'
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
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SqlDialect = 'postgres' | 'mysql' | 'sqlite' | 'mssql'
type InputMode = 'auto' | 'json' | 'csv'

interface CsvCell {
  raw: string
  quoted: boolean
}

const BIGINT_MIN = -9223372036854775808n
const BIGINT_MAX = 9223372036854775807n

function parseCsvRows(csv: string): Array<Record<string, unknown>> {
  const lines: CsvCell[][] = []
  let row: CsvCell[] = []
  let field = ''
  let inQuotes = false
  let wasQuoted = false
  let afterQuote = false

  const pushCell = () => {
    row.push({
      raw: wasQuoted ? field : field.trim(),
      quoted: wasQuoted,
    })
    field = ''
    wasQuoted = false
    afterQuote = false
  }

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]
    if (inQuotes) {
      if (ch === '"' && csv[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
        afterQuote = true
      } else {
        field += ch
      }
    } else if (ch === '"' && !wasQuoted && field.trim() === '') {
      inQuotes = true
      wasQuoted = true
      field = ''
    } else if (ch === ',') {
      pushCell()
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csv[i + 1] === '\n') i++
      pushCell()
      if (row.some((cell) => cell.quoted || cell.raw !== '')) lines.push(row)
      row = []
    } else if (afterQuote && (ch === ' ' || ch === '\t')) {
      // ignore trailing unquoted whitespace after closing quote
    } else {
      field += ch
    }
  }
  if (field !== '' || wasQuoted || row.length > 0) {
    pushCell()
    if (row.some((cell) => cell.quoted || cell.raw !== '')) lines.push(row)
  }
  if (lines.length < 2) throw new Error('CSV must include a header row and at least one data row')

  const headers = lines[0].map((cell) => (cell.quoted ? cell.raw : cell.raw.trim()))
  return lines.slice(1).map((cells) => {
    const obj: Record<string, unknown> = {}
    headers.forEach((h, idx) => {
      const cell = cells[idx]
      if (!cell) {
        obj[h] = null
        return
      }
      if (cell.quoted) {
        obj[h] = cell.raw
        return
      }
      const raw = cell.raw
      if (raw === '' || raw.toLowerCase() === 'null') obj[h] = null
      else if (raw.toLowerCase() === 'true') obj[h] = true
      else if (raw.toLowerCase() === 'false') obj[h] = false
      else if (/^-?(?:0|[1-9]\d*)$/.test(raw)) {
        const num = Number(raw)
        if (Number.isSafeInteger(num)) {
          obj[h] = num
        } else {
          const bi = BigInt(raw)
          obj[h] = bi >= BIGINT_MIN && bi <= BIGINT_MAX ? bi : raw
        }
      } else if (/^-?(?:0|[1-9]\d*)\.\d+$/.test(raw)) {
        obj[h] = Number(raw)
      } else {
        obj[h] = raw
      }
    })
    return obj
  })
}

function getOwnValue(row: Record<string, unknown>, col: string): unknown {
  return Object.prototype.hasOwnProperty.call(row, col) ? row[col] : undefined
}

function quoteIdent(name: string, dialect: SqlDialect): string {
  if (dialect === 'mysql') return `\`${name.replace(/`/g, '``')}\``
  if (dialect === 'mssql') return `[${name.replace(/\]/g, ']]')}]`
  return `"${name.replace(/"/g, '""')}"`
}

function inferSqlType(values: unknown[], dialect: SqlDialect): string {
  const nonNull = values.filter((v) => v !== null && v !== undefined)
  if (nonNull.length === 0) return 'TEXT'
  if (nonNull.every((v) => typeof v === 'boolean')) {
    return dialect === 'mssql' ? 'BIT' : dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN'
  }
  if (nonNull.every((v) => typeof v === 'number' || typeof v === 'bigint')) {
    const allInt = nonNull.every((v) => typeof v === 'bigint' || Number.isInteger(v))
    if (allInt) {
      let maxAbs = 0
      for (const v of nonNull) {
        if (typeof v === 'bigint') {
          if (v > 2147483647n || v < -2147483648n) return 'BIGINT'
        } else {
          const abs = Math.abs(v as number)
          if (abs > maxAbs) maxAbs = abs
        }
      }
      return maxAbs > 2147483647 ? 'BIGINT' : 'INTEGER'
    }
    return dialect === 'sqlite' ? 'REAL' : 'DECIMAL(18, 4)'
  }
  if (nonNull.some((v) => typeof v === 'object')) {
    return dialect === 'postgres' ? 'JSONB' : dialect === 'mysql' ? 'JSON' : 'TEXT'
  }
  if (
    nonNull.every(
      (v) =>
        typeof v === 'string' &&
        /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(v),
    )
  ) {
    return dialect === 'postgres' ? 'TIMESTAMPTZ' : dialect === 'sqlite' ? 'TEXT' : 'DATETIME'
  }
  let maxLen = 0
  for (const v of nonNull) {
    const len = String(v).length
    if (len > maxLen) maxLen = len
  }
  if (dialect === 'sqlite') return 'TEXT'
  return maxLen <= 255 ? `VARCHAR(${Math.max(32, Math.ceil(maxLen / 32) * 32)})` : 'TEXT'
}

function formatSqlLiteral(val: unknown, dialect: SqlDialect): string {
  if (val === null || val === undefined) return 'NULL'
  if (typeof val === 'boolean') {
    if (dialect === 'mssql' || dialect === 'sqlite') return val ? '1' : '0'
    return val ? 'TRUE' : 'FALSE'
  }
  if (typeof val === 'bigint') {
    return val.toString()
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : 'NULL'
  }
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val)
  return `'${str.replace(/'/g, "''")}'`
}

const SAMPLE_JSON = `[
  { "id": 101, "username": "aoi_dev", "plan": "pro", "active": true, "score": 98.5, "created_at": "2026-12-01T09:30:00Z" },
  { "id": 102, "username": "ken_ops", "plan": "team", "active": true, "score": 87.2, "created_at": "2026-12-03T14:15:00Z" },
  { "id": 103, "username": "mika_ui", "plan": "free", "active": false, "score": 74.0, "created_at": "2026-12-08T18:45:00Z" }
]`

const COPY: Record<
  LocaleId,
  {
    tableLabel: string
    dialectLabel: string
    inputModeLabel: string
    batchSizeLabel: string
    includeDdl: string
    multiRow: string
    upsert: string
    inputTitle: string
    outputTitle: string
    loadSample: string
    clearBtn: string
    downloadSql: string
    statRows: string
    statCols: string
    statStatements: string
    statDialect: string
  }
> = {
  en: {
    tableLabel: 'Table Name',
    dialectLabel: 'SQL Dialect',
    inputModeLabel: 'Input Format',
    batchSizeLabel: 'Rows per INSERT',
    includeDdl: 'Include CREATE TABLE DDL',
    multiRow: 'Multi-row VALUES batch',
    upsert: 'Generate UPSERT clause',
    inputTitle: 'JSON Array or CSV Input',
    outputTitle: 'Generated SQL Output',
    loadSample: 'Load Sample',
    clearBtn: 'Clear',
    downloadSql: 'Download .sql',
    statRows: 'Parsed Rows',
    statCols: 'Columns',
    statStatements: 'INSERT Batches',
    statDialect: 'Dialect',
  },
  'zh-CN': {
    tableLabel: '目标表名',
    dialectLabel: 'SQL 方言',
    inputModeLabel: '输入格式',
    batchSizeLabel: '每批行数',
    includeDdl: '同时生成 CREATE TABLE 建表语句',
    multiRow: '合并多行 VALUES 批量插入',
    upsert: '附带 UPSERT 冲突更新子句',
    inputTitle: 'JSON 数组或 CSV 数据输入',
    outputTitle: '生成的 SQL 语句',
    loadSample: '载入示例',
    clearBtn: '清空',
    downloadSql: '下载 .sql',
    statRows: '解析行数',
    statCols: '字段列数',
    statStatements: 'INSERT 批次数',
    statDialect: '目标方言',
  },
  ja: {
    tableLabel: 'テーブル名',
    dialectLabel: 'SQL 方言',
    inputModeLabel: '入力形式',
    batchSizeLabel: '1文あたりの行数',
    includeDdl: 'CREATE TABLE 文を含める',
    multiRow: '複数行 VALUES で一括挿入',
    upsert: 'UPSERT 句を付与',
    inputTitle: 'JSON 配列または CSV 入力',
    outputTitle: '生成された SQL',
    loadSample: 'サンプル読込',
    clearBtn: 'クリア',
    downloadSql: '.sql 保存',
    statRows: 'データ行数',
    statCols: 'カラム数',
    statStatements: 'INSERT 文数',
    statDialect: '方言',
  },
}

export function JsonToSqlInsertTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [tableName, setTableName] = useState('users')
  const [dialect, setDialect] = useState<SqlDialect>('postgres')
  const [inputMode, setInputMode] = useState<InputMode>('auto')
  const [batchSize, setBatchSize] = useState(50)
  const [includeDdl, setIncludeDdl] = useState(true)
  const [multiRow, setMultiRow] = useState(true)
  const [upsert, setUpsert] = useState(false)

  const result = useMemo(() => {
    if (!input.trim()) {
      return { sql: '', error: null as string | null, rows: 0, cols: 0, batches: 0 }
    }
    try {
      let rows: Array<Record<string, unknown>>
      const trimmed = input.trim()
      const useJson =
        inputMode === 'json' ||
        (inputMode === 'auto' && (trimmed.startsWith('[') || trimmed.startsWith('{')))

      if (useJson) {
        const parsed = JSON.parse(trimmed)
        const arr = Array.isArray(parsed) ? parsed : [parsed]
        if (arr.length === 0 || !arr.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
          throw new Error('JSON input must be an object or non-empty array of objects')
        }
        rows = arr as Array<Record<string, unknown>>
      } else {
        rows = parseCsvRows(trimmed)
      }

      const colSet = new Set<string>()
      for (const r of rows) {
        for (const k of Object.keys(r)) colSet.add(k)
      }
      const cols = Array.from(colSet)
      if (cols.length === 0) throw new Error('No columns detected')

      const safeTableName = tableName.trim() || 'items'
      const tbl = quoteIdent(safeTableName, dialect)
      const quotedCols = cols.map((c) => quoteIdent(c, dialect))
      const blocks: string[] = []
      const pkCol = cols[0]

      if (includeDdl) {
        const colDefs = cols.map((c, idx) => {
          const colVals = rows.map((r) => getOwnValue(r, c))
          const sqlType = inferSqlType(colVals, dialect)
          const isPk = upsert && idx === 0
          const hasNull = colVals.some((v) => v === null || v === undefined)
          const nullable = hasNull && !isPk ? '' : ' NOT NULL'
          const pkClause = isPk ? ' PRIMARY KEY' : ''
          return `  ${quoteIdent(c, dialect)} ${sqlType}${nullable}${pkClause}`
        })
        if (dialect === 'mssql') {
          const mssqlObjName = tbl.replace(/'/g, "''")
          blocks.push(
            `IF OBJECT_ID(N'${mssqlObjName}', N'U') IS NULL\nCREATE TABLE ${tbl} (\n${colDefs.join(',\n')}\n);`,
          )
        } else {
          blocks.push(`CREATE TABLE IF NOT EXISTS ${tbl} (\n${colDefs.join(',\n')}\n);`)
        }
      }

      const step = multiRow ? Math.max(1, batchSize) : 1
      let batches = 0

      for (let i = 0; i < rows.length; i += step) {
        const slice = rows.slice(i, i + step)
        const tuples = slice.map(
          (r) => `  (${cols.map((c) => formatSqlLiteral(getOwnValue(r, c), dialect)).join(', ')})`,
        )
        let stmt: string
        if (upsert && dialect === 'mssql') {
          const qPk = quoteIdent(pkCol, dialect)
          const updateCols = cols.slice(1)
          const matchedClause =
            updateCols.length > 0
              ? `\nWHEN MATCHED THEN\n  UPDATE SET\n    ${updateCols
                  .map((c) => `target.${quoteIdent(c, dialect)} = source.${quoteIdent(c, dialect)}`)
                  .join(',\n    ')}`
              : ''
          stmt =
            `MERGE INTO ${tbl} AS target\n` +
            `USING (VALUES\n${tuples.join(',\n')}\n) AS source (${quotedCols.join(', ')})\n` +
            `ON target.${qPk} = source.${qPk}` +
            matchedClause +
            `\nWHEN NOT MATCHED THEN\n  INSERT (${quotedCols.join(', ')})\n  VALUES (${quotedCols.map((c) => `source.${c}`).join(', ')});`
        } else {
          stmt = `INSERT INTO ${tbl} (${quotedCols.join(', ')})\nVALUES\n${tuples.join(',\n')}`
          if (upsert && cols.length > 1) {
            const updateCols = cols.slice(1)
            if (dialect === 'mysql') {
              stmt += `\nON DUPLICATE KEY UPDATE\n  ${updateCols
                .map((c) => `${quoteIdent(c, dialect)} = VALUES(${quoteIdent(c, dialect)})`)
                .join(',\n  ')}`
            } else if (dialect === 'postgres' || dialect === 'sqlite') {
              stmt += `\nON CONFLICT (${quoteIdent(pkCol, dialect)}) DO UPDATE SET\n  ${updateCols
                .map((c) => `${quoteIdent(c, dialect)} = EXCLUDED.${quoteIdent(c, dialect)}`)
                .join(',\n  ')}`
            }
          }
          stmt += ';'
        }
        blocks.push(stmt)
        batches++
      }

      return {
        sql: blocks.join('\n\n'),
        error: null as string | null,
        rows: rows.length,
        cols: cols.length,
        batches,
      }
    } catch (e) {
      return {
        sql: '',
        error: e instanceof Error ? e.message : String(e),
        rows: 0,
        cols: 0,
        batches: 0,
      }
    }
  }, [input, tableName, dialect, inputMode, batchSize, includeDdl, multiRow, upsert])

  const handleDownload = () => {
    if (!result.sql) return
    const blob = new Blob([result.sql + '\n'], { type: 'application/sql;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(tableName || 'table').replace(/[^a-zA-Z0-9_-]/g, '_')}.sql`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="SQL OPTIONS" title={copy.tableLabel}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={copy.tableLabel}>
            <ToolInput
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              placeholder="users"
            />
          </ToolField>

          <ToolField label={copy.dialectLabel}>
            <ToolSelect
              value={dialect}
              onChange={(e) => setDialect(e.target.value as SqlDialect)}
            >
              <option value="postgres">PostgreSQL</option>
              <option value="mysql">MySQL / MariaDB</option>
              <option value="sqlite">SQLite</option>
              <option value="mssql">SQL Server (MSSQL)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.inputModeLabel}>
            <ToolSelect
              value={inputMode}
              onChange={(e) => setInputMode(e.target.value as InputMode)}
            >
              <option value="auto">Auto-detect (JSON / CSV)</option>
              <option value="json">JSON Array</option>
              <option value="csv">CSV</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.batchSizeLabel}>
            <ToolInput
              type="number"
              min={1}
              max={1000}
              disabled={!multiRow}
              value={batchSize}
              onChange={(e) => setBatchSize(Math.max(1, Number(e.target.value) || 1))}
            />
          </ToolField>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
          <ToolToggle checked={includeDdl} onChange={setIncludeDdl} label={copy.includeDdl} />
          <ToolToggle checked={multiRow} onChange={setMultiRow} label={copy.multiRow} />
          <ToolToggle checked={upsert} onChange={setUpsert} label={copy.upsert} />
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statRows} value={result.rows} />
        <StatTile label={copy.statCols} value={result.cols} />
        <StatTile label={copy.statStatements} value={result.batches} />
        <StatTile label={copy.statDialect} value={dialect.toUpperCase()} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow="JSON / CSV"
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton size="sm" variant="ghost" onClick={() => setInput(SAMPLE_JSON)}>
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
            rows={15}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={SAMPLE_JSON}
            className="pt-mono text-xs"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow="SQL"
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolBadge tone={result.error ? 'danger' : 'accent'}>
                <Database className="h-3 w-3" />
                {dialect.toUpperCase()}
              </ToolBadge>
              <ToolButton size="sm" variant="ghost" onClick={handleDownload} disabled={!result.sql}>
                <Download className="h-3.5 w-3.5" />
                {copy.downloadSql}
              </ToolButton>
              <CopyButton value={result.sql} />
            </div>
          }
        >
          {result.error ? (
            <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2.5 text-xs text-[var(--pt-danger)]">
              {result.error}
            </div>
          ) : (
            <CodeOutput
              value={result.sql}
              copyable={false}
              className="min-h-[320px] max-h-[500px] overflow-auto"
            />
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
