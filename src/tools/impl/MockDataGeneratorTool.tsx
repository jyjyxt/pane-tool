import { Database, Download, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  exportTextFile,
  pickOne,
  randomBool,
  randomInt,
} from '#/tools/random/randomEngine'

type FieldType =
  | 'uuid'
  | 'fullName'
  | 'email'
  | 'phone'
  | 'username'
  | 'int'
  | 'price'
  | 'boolean'
  | 'date'
  | 'ipv4'
  | 'city'
  | 'company'
  | 'color'

type OutputFormat = 'json' | 'csv' | 'sql' | 'markdown'

interface SchemaField {
  id: number
  name: string
  type: FieldType
}

const FIRST_NAMES = [
  'Alex', 'Maya', 'Kenji', 'Sofia', 'Liam', 'Priya', 'Noah', 'Hana',
  'Lucas', 'Mei', 'Ethan', 'Elena', 'Ren', 'Chloe', 'Mateo', 'Yuki',
  'Aria', 'Daniel', 'Sora', 'Nora',
] as const

const LAST_NAMES = [
  'Chen', 'Tanaka', 'Miller', 'Garcia', 'Patel', 'Kim', 'Nguyen', 'Silva',
  'Rossi', 'Sato', 'Walker', 'Lin', 'Suzuki', 'Brooks', 'Yamamoto', 'Clark',
  'Park', 'Lopez', 'Wang', 'Bennett',
] as const

const DOMAINS = ['example.com', 'acme.dev', 'mail.test', 'studio.io', 'panetool.test'] as const
const CITIES = [
  'Tokyo', 'Shanghai', 'San Francisco', 'London', 'Berlin', 'Singapore',
  'Seoul', 'Toronto', 'Sydney', 'Amsterdam', 'Osaka', 'Seattle', 'Taipei', 'Zurich',
] as const
const COMPANIES = [
  'Kanso Labs', 'Northstar Systems', 'Aether Works', 'Cedar & Ink', 'Helios Cloud',
  'Mori Studio', 'Vanguard Data', 'Solstice Craft', 'Atlas Foundry', 'Cobalt Grid',
] as const

function makeUuidV4(): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }
  const hex = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-'
    else if (i === 14) out += '4'
    else if (i === 19) out += hex[(randomInt(0, 15) & 0x3) | 0x8]
    else out += hex[randomInt(0, 15)]
  }
  return out
}

function generateValue(type: FieldType): string | number | boolean {
  const first = pickOne(FIRST_NAMES) ?? 'Alex'
  const last = pickOne(LAST_NAMES) ?? 'Chen'
  switch (type) {
    case 'uuid':
      return makeUuidV4()
    case 'fullName':
      return `${first} ${last}`
    case 'email':
      return `${first.toLowerCase()}.${last.toLowerCase()}${randomInt(10, 99)}@${pickOne(DOMAINS) ?? 'example.com'}`
    case 'phone':
      return `+1-${randomInt(201, 989)}-${randomInt(100, 999)}-${randomInt(1000, 9999)}`
    case 'username':
      return `${first.toLowerCase()}_${last.toLowerCase()}${randomInt(1, 999)}`
    case 'int':
      return randomInt(1, 10000)
    case 'price':
      return Number((randomInt(500, 99999) / 100).toFixed(2))
    case 'boolean':
      return randomBool(0.5)
    case 'date': {
      const year = randomInt(2021, 2026)
      const month = String(randomInt(1, 12)).padStart(2, '0')
      const day = String(randomInt(1, 28)).padStart(2, '0')
      return `${year}-${month}-${day}`
    }
    case 'ipv4':
      return `${randomInt(10, 223)}.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(1, 254)}`
    case 'city':
      return pickOne(CITIES) ?? 'Tokyo'
    case 'company':
      return pickOne(COMPANIES) ?? 'Kanso Labs'
    case 'color':
      return `#${randomInt(0, 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`
  }
}

function escapeCsvCell(val: string | number | boolean): string {
  const str = String(val)
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`
  }
  return str
}

function escapeSqlIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`
}

function escapeSqlValue(val: string | number | boolean): string {
  if (typeof val === 'number') return String(val)
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE'
  return `'${val.replaceAll("'", "''")}'`
}

function escapeMarkdownCell(val: string | number | boolean): string {
  return String(val).replaceAll('|', '\\|').replace(/\r?\n/g, ' ')
}

const DEFAULT_SCHEMA: SchemaField[] = [
  { id: 1, name: 'id', type: 'uuid' },
  { id: 2, name: 'name', type: 'fullName' },
  { id: 3, name: 'email', type: 'email' },
  { id: 4, name: 'city', type: 'city' },
  { id: 5, name: 'joined_at', type: 'date' },
  { id: 6, name: 'active', type: 'boolean' },
]

const COPY: Record<
  LocaleId,
  {
    schemaEyebrow: string
    schemaTitle: string
    outputEyebrow: string
    outputTitle: string
    addField: string
    rowCountLabel: string
    tableNameLabel: string
    formatLabel: string
    generateBtn: string
    downloadBtn: string
    copyBtn: string
    fieldTypes: Record<FieldType, string>
  }
> = {
  en: {
    schemaEyebrow: 'Dataset Schema',
    schemaTitle: 'Mock Data Fields',
    outputEyebrow: 'Synthetic Records',
    outputTitle: 'Generated Output',
    addField: 'Add Field',
    rowCountLabel: 'Rows (1–500)',
    tableNameLabel: 'SQL Table Name',
    formatLabel: 'Format',
    generateBtn: 'Generate Dataset',
    downloadBtn: 'Download',
    copyBtn: 'Copy Output',
    fieldTypes: {
      uuid: 'UUID v4',
      fullName: 'Full Name',
      email: 'Email',
      phone: 'Phone Number',
      username: 'Username',
      int: 'Integer (1–10k)',
      price: 'Price (Decimal)',
      boolean: 'Boolean',
      date: 'Date (YYYY-MM-DD)',
      ipv4: 'IPv4 Address',
      city: 'City',
      company: 'Company',
      color: 'HEX Color',
    },
  },
  'zh-CN': {
    schemaEyebrow: '数据结构配置',
    schemaTitle: '模拟测试字段',
    outputEyebrow: '生成预览与导出',
    outputTitle: '测试数据输出',
    addField: '添加字段',
    rowCountLabel: '生成行数 (1–500)',
    tableNameLabel: 'SQL 表名',
    formatLabel: '导出格式',
    generateBtn: '生成测试数据',
    downloadBtn: '下载文件',
    copyBtn: '复制输出',
    fieldTypes: {
      uuid: 'UUID v4',
      fullName: '姓名',
      email: '电子邮箱',
      phone: '电话号码',
      username: '用户名',
      int: '随机整数 (1–10k)',
      price: '金额小数',
      boolean: '布尔值',
      date: '日期 (YYYY-MM-DD)',
      ipv4: 'IPv4 地址',
      city: '城市',
      company: '公司名',
      color: 'HEX 色值',
    },
  },
  ja: {
    schemaEyebrow: 'スキーマ定義',
    schemaTitle: 'モックデータ項目',
    outputEyebrow: '生成データ出力',
    outputTitle: 'プレビュー・出力',
    addField: '項目を追加',
    rowCountLabel: '生成行数 (1–500)',
    tableNameLabel: 'SQL テーブル名',
    formatLabel: '出力形式',
    generateBtn: 'データを生成',
    downloadBtn: 'ダウンロード',
    copyBtn: '出力をコピー',
    fieldTypes: {
      uuid: 'UUID v4',
      fullName: '氏名',
      email: 'メールアドレス',
      phone: '電話番号',
      username: 'ユーザー名',
      int: '整数 (1–10k)',
      price: '金額（小数）',
      boolean: '真偽値',
      date: '日付 (YYYY-MM-DD)',
      ipv4: 'IPv4 アドレス',
      city: '都市名',
      company: '会社名',
      color: 'HEX カラー',
    },
  },
}

export function MockDataGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [fields, setFields] = useState<SchemaField[]>(DEFAULT_SCHEMA)
  const [rowCount, setRowCount] = useState(10)
  const [format, setFormat] = useState<OutputFormat>('json')
  const [tableName, setTableName] = useState('users')
  const [rows, setRows] = useState<Array<Record<string, string | number | boolean>>>([])
  const nextIdRef = useRef(20)

  const generate = useCallback(() => {
    const qty = Math.max(1, Math.min(500, Math.floor(rowCount) || 10))
    const rawValidFields = fields.filter((f) => f.name.trim())
    if (rawValidFields.length === 0) {
      setRows([])
      return
    }
    const allBaseNames = new Set(rawValidFields.map((f) => f.name.trim()))
    const usedNames = new Set<string>()
    const validFields = rawValidFields.map((field) => {
      const base = field.name.trim()
      let uniqueName = base
      if (usedNames.has(uniqueName)) {
        let suffix = 2
        while (usedNames.has(`${base}_${suffix}`) || allBaseNames.has(`${base}_${suffix}`)) {
          suffix++
        }
        uniqueName = `${base}_${suffix}`
      }
      usedNames.add(uniqueName)
      return { name: uniqueName, type: field.type }
    })
    const built: Array<Record<string, string | number | boolean>> = []
    for (let i = 0; i < qty; i++) {
      const record: Record<string, string | number | boolean> = {}
      for (const field of validFields) {
        record[field.name] = generateValue(field.type)
      }
      built.push(record)
    }
    setRows(built)
  }, [fields, rowCount])

  const formattedOutput = useMemo(() => {
    if (rows.length === 0) return ''
    const cols = Object.keys(rows[0])
    if (cols.length === 0) return ''
    if (format === 'json') {
      return JSON.stringify(rows, null, 2)
    }
    if (format === 'csv') {
      const header = cols.map(escapeCsvCell).join(',')
      const body = rows.map((r) => cols.map((c) => escapeCsvCell(r[c])).join(',')).join('\n')
      return `${header}\n${body}`
    }
    if (format === 'sql') {
      const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '') || 'mock_data'
      const colList = cols.map(escapeSqlIdentifier).join(', ')
      return rows
        .map(
          (r) =>
            `INSERT INTO ${safeTable} (${colList}) VALUES (${cols.map((c) => escapeSqlValue(r[c])).join(', ')});`,
        )
        .join('\n')
    }
    // Markdown table
    const header = `| ${cols.map(escapeMarkdownCell).join(' | ')} |`
    const divider = `| ${cols.map(() => '---').join(' | ')} |`
    const body = rows
      .map((r) => `| ${cols.map((c) => escapeMarkdownCell(r[c])).join(' | ')} |`)
      .join('\n')
    return `${header}\n${divider}\n${body}`
  }, [format, rows, tableName])

  const extMap: Record<OutputFormat, { ext: string; mime: string }> = {
    json: { ext: 'json', mime: 'application/json;charset=utf-8' },
    csv: { ext: 'csv', mime: 'text/csv;charset=utf-8' },
    sql: { ext: 'sql', mime: 'text/sql;charset=utf-8' },
    markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <ToolPanel
        eyebrow={copy.schemaEyebrow}
        title={copy.schemaTitle}
        actions={
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() =>
              setFields((prev) => {
                const existing = new Set(prev.map((f) => f.name.trim()))
                let idx = prev.length + 1
                while (existing.has(`field_${idx}`)) {
                  idx++
                }
                return [
                  ...prev,
                  { id: nextIdRef.current++, name: `field_${idx}`, type: 'fullName' },
                ]
              })
            }
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{copy.addField}</span>
          </ToolButton>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {fields.map((field) => (
              <div
                key={field.id}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_32px] items-center gap-2"
              >
                <ToolInput
                  value={field.name}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((f) => (f.id === field.id ? { ...f, name: e.target.value } : f)),
                    )
                  }
                  className="pt-mono text-xs"
                />
                <ToolSelect
                  value={field.type}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((f) =>
                        f.id === field.id ? { ...f, type: e.target.value as FieldType } : f,
                      ),
                    )
                  }
                >
                  {(Object.keys(copy.fieldTypes) as FieldType[]).map((t) => (
                    <option key={t} value={t}>
                      {copy.fieldTypes[t]}
                    </option>
                  ))}
                </ToolSelect>
                <button
                  type="button"
                  disabled={fields.length <= 1}
                  onClick={() => setFields((prev) => prev.filter((f) => f.id !== field.id))}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[var(--pt-border-subtle)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)] disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ToolField label={copy.rowCountLabel}>
              <ToolInput
                type="number"
                min={1}
                max={500}
                value={rowCount}
                onChange={(e) => setRowCount(Number(e.target.value))}
              />
            </ToolField>
            <ToolField label={copy.formatLabel}>
              <ToolSelect
                value={format}
                onChange={(e) => setFormat(e.target.value as OutputFormat)}
              >
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
                <option value="sql">SQL INSERT</option>
                <option value="markdown">Markdown Table</option>
              </ToolSelect>
            </ToolField>
          </div>

          {format === 'sql' && (
            <ToolField label={copy.tableNameLabel}>
              <ToolInput
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                className="pt-mono"
              />
            </ToolField>
          )}

          <ToolButton variant="primary" className="w-full" onClick={generate}>
            <Sparkles className="h-4 w-4" />
            <span>{copy.generateBtn}</span>
          </ToolButton>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={
          formattedOutput && (
            <div className="flex items-center gap-2">
              <CopyButton value={formattedOutput} label={copy.copyBtn} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const meta = extMap[format]
                  exportTextFile(`mock-data.${meta.ext}`, formattedOutput, meta.mime)
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadBtn}</span>
              </ToolButton>
            </div>
          )
        }
      >
        {formattedOutput ? (
          <CodeOutput
            value={formattedOutput}
            copyable={false}
            className="max-h-[460px] overflow-auto break-normal whitespace-pre"
          />
        ) : (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-6 text-center text-xs text-[var(--pt-ink-muted)]">
            <Database className="h-9 w-9 opacity-60" />
            <span>{copy.generateBtn}</span>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
