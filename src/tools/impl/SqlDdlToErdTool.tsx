import { Code2, Database, Download, GitBranch, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface ParsedColumn {
  name: string
  sqlType: string
  nullable: boolean
  isPk: boolean
  isUnique: boolean
  references?: { table: string; column: string }
}

interface ParsedTable {
  name: string
  columns: ParsedColumn[]
}

interface ParsedRelation {
  fromTable: string
  fromColumn: string
  toTable: string
  toColumn: string
}

const PRESETS: Record<string, { label: Record<LocaleId, string>; sql: string }> = {
  ecommerce: {
    label: { en: 'E-Commerce', 'zh-CN': '电商订单库', ja: 'EC 注文DB' },
    sql: `CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE products (
  id BIGSERIAL PRIMARY KEY,
  sku VARCHAR(64) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  price_cents INTEGER NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE orders (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  total_cents INTEGER NOT NULL,
  ordered_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL,
  product_id BIGINT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
);`,
  },
  saas: {
    label: { en: 'SaaS Multi-Tenant', 'zh-CN': 'SaaS 多租户', ja: 'SaaS マルチテナント' },
    sql: `CREATE TABLE organizations (
  id UUID PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  plan VARCHAR(32) NOT NULL DEFAULT 'free'
);

CREATE TABLE members (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES organizations(id),
  email VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'member',
  joined_at TIMESTAMP NOT NULL
);

CREATE TABLE projects (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES organizations(id),
  name VARCHAR(160) NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE api_keys (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id),
  key_hash VARCHAR(128) NOT NULL UNIQUE,
  last_used_at TIMESTAMP
);`,
  },
  blog: {
    label: { en: 'Blog CMS', 'zh-CN': '内容博客 CMS', ja: 'ブログ CMS' },
    sql: `CREATE TABLE authors (
  id INT PRIMARY KEY AUTO_INCREMENT,
  handle VARCHAR(60) NOT NULL UNIQUE,
  bio TEXT
);

CREATE TABLE posts (
  id INT PRIMARY KEY AUTO_INCREMENT,
  author_id INT NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  published_at DATETIME,
  FOREIGN KEY (author_id) REFERENCES authors(id)
);

CREATE TABLE tags (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(64) NOT NULL UNIQUE
);

CREATE TABLE post_tags (
  post_id INT NOT NULL REFERENCES posts(id),
  tag_id INT NOT NULL REFERENCES tags(id),
  PRIMARY KEY (post_id, tag_id)
);`,
  },
}

function stripIdentifier(raw: string): string {
  const cleaned = raw.trim().replace(/^[`"'[]|[`"'\]]$/g, '')
  const parts = cleaned.split('.')
  return parts[parts.length - 1].replace(/^[`"'[]|[`"'\]]$/g, '')
}

function splitTopLevelCommas(body: string): string[] {
  const result: string[] = []
  let depth = 0
  let inSingle = false
  let inDouble = false
  let current = ''

  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle
      current += ch
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble
      current += ch
    } else if (!inSingle && !inDouble) {
      if (ch === '(') {
        depth += 1
        current += ch
      } else if (ch === ')') {
        depth = Math.max(0, depth - 1)
        current += ch
      } else if (ch === ',' && depth === 0) {
        if (current.trim()) result.push(current.trim())
        current = ''
      } else {
        current += ch
      }
    } else {
      current += ch
    }
  }
  if (current.trim()) result.push(current.trim())
  return result
}

function stripSqlComments(sql: string): string {
  let out = ''
  let inSingle = false
  let inDouble = false
  let inBacktick = false

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]
    const next = sql[i + 1]

    if (inSingle) {
      out += ch
      if (ch === "'" && next === "'") {
        out += next
        i += 1
      } else if (ch === "'") {
        inSingle = false
      }
      continue
    }

    if (inDouble) {
      out += ch
      if (ch === '"' && next === '"') {
        out += next
        i += 1
      } else if (ch === '"') {
        inDouble = false
      }
      continue
    }

    if (inBacktick) {
      out += ch
      if (ch === '`' && next === '`') {
        out += next
        i += 1
      } else if (ch === '`') {
        inBacktick = false
      }
      continue
    }

    if (ch === '/' && next === '*') {
      i += 2
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) {
        i += 1
      }
      i += 1
      out += ' '
    } else if (ch === '-' && next === '-') {
      i += 2
      while (i < sql.length && sql[i] !== '\n') {
        i += 1
      }
      out += i < sql.length ? '\n' : ' '
    } else if (ch === "'") {
      inSingle = true
      out += ch
    } else if (ch === '"') {
      inDouble = true
      out += ch
    } else if (ch === '`') {
      inBacktick = true
      out += ch
    } else {
      out += ch
    }
  }

  return out
}

const PARAMETERIZED_SQL_TYPES = new Set([
  'VARCHAR',
  'NVARCHAR',
  'CHAR',
  'NCHAR',
  'CHARACTER',
  'VARBINARY',
  'BINARY',
  'DECIMAL',
  'NUMERIC',
  'DEC',
  'FIXED',
  'FLOAT',
  'DOUBLE',
  'REAL',
  'INT',
  'INTEGER',
  'BIGINT',
  'SMALLINT',
  'TINYINT',
  'MEDIUMINT',
  'BIT',
  'ENUM',
  'SET',
  'TIME',
  'TIMESTAMP',
  'DATETIME',
  'YEAR',
  'VECTOR',
])

function isTableConstraintOrIndex(item: string): boolean {
  if (/^CONSTRAINT\s+\S+\s+(?:PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|EXCLUDE|INDEX|KEY)\b/i.test(item)) {
    return true
  }
  if (/^UNIQUE\s+(?:KEY|INDEX)\b/i.test(item)) return true
  if (/^UNIQUE\s+(?:NULLS\s+(?:NOT\s+)?DISTINCT\s*)?\(/i.test(item)) return true
  if (/^CHECK\s*\(/i.test(item)) return true
  if (/^(?:FULLTEXT|SPATIAL)\s+(?:INDEX|KEY)\b/i.test(item)) return true
  if (/^(?:INDEX|KEY)\s*\(/i.test(item)) return true
  const namedIdx = item.match(/^(?:INDEX|KEY)\s+([`"'[]?[\w-]+[`"'\]]?)\s*(?:USING\s+\w+\s*)?\(/i)
  if (namedIdx) {
    const token = stripIdentifier(namedIdx[1]).toUpperCase()
    if (!PARAMETERIZED_SQL_TYPES.has(token)) return true
  }
  return false
}

function parseSqlDdl(sql: string): { tables: ParsedTable[]; relations: ParsedRelation[] } {
  const stripped = stripSqlComments(sql)

  const tables: ParsedTable[] = []
  const relations: ParsedRelation[] = []

  const rx = /CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)\s*\(/gi
  let match: RegExpExecArray | null

  while ((match = rx.exec(stripped)) !== null) {
    const tableName = stripIdentifier(match[1])
    let idx = rx.lastIndex
    let depth = 1
    let inSingle = false
    let inDouble = false

    while (idx < stripped.length && depth > 0) {
      const ch = stripped[idx]
      if (ch === "'" && !inDouble) inSingle = !inSingle
      else if (ch === '"' && !inSingle) inDouble = !inDouble
      else if (!inSingle && !inDouble) {
        if (ch === '(') depth += 1
        else if (ch === ')') depth -= 1
      }
      idx += 1
    }

    const body = stripped.slice(rx.lastIndex, idx - 1)
    const items = splitTopLevelCommas(body)
    const columns: ParsedColumn[] = []
    const pkSet = new Set<string>()
    const tableFks: Array<{ col: string; refTable: string; refCol: string }> = []

    for (const rawItem of items) {
      const item = rawItem.replace(/\s+/g, ' ').trim()
      if (!item) continue

      // Table-level PRIMARY KEY
      if (/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(/i.test(item)) {
        const pkMatch = item.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i)
        if (pkMatch) {
          for (const col of pkMatch[1].split(',')) {
            pkSet.add(stripIdentifier(col))
          }
        }
        continue
      }
      // Table-level FOREIGN KEY
      if (/^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(/i.test(item)) {
        const fkMatch = item.match(
          /FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([^\s(]+)\s*\(([^)]+)\)/i,
        )
        if (fkMatch) {
          const fromCol = stripIdentifier(fkMatch[1].split(',')[0])
          const toTable = stripIdentifier(fkMatch[2])
          const toCol = stripIdentifier(fkMatch[3].split(',')[0])
          tableFks.push({ col: fromCol, refTable: toTable, refCol: toCol })
        }
        continue
      }
      // Ignore standalone INDEX / KEY / UNIQUE / CHECK constraints
      if (isTableConstraintOrIndex(item)) {
        continue
      }

      // Column definition
      const colMatch = item.match(
        /^([`"'[]?[\w-]+[`"'\]]?)\s+([A-Za-z][A-Za-z0-9_]*(?:\s*\([^)]*\))?(?:\s+(?:WITHOUT|WITH)\s+TIME\s+ZONE)?(?:\s+UNSIGNED)?)(.*)$/i,
      )
      if (!colMatch) continue

      const colName = stripIdentifier(colMatch[1])
      const sqlType = colMatch[2].trim().toUpperCase()
      const rest = colMatch[3] || ''

      const isPk = /\bPRIMARY\s+KEY\b/i.test(rest)
      const isNotNull = /\bNOT\s+NULL\b/i.test(rest) || isPk
      const isUnique = /\bUNIQUE\b/i.test(rest)
      const inlineRef = rest.match(/REFERENCES\s+([^\s(]+)\s*\(([^)]+)\)/i)

      const colObj: ParsedColumn = {
        name: colName,
        sqlType,
        nullable: !isNotNull,
        isPk,
        isUnique,
      }
      if (inlineRef) {
        colObj.references = {
          table: stripIdentifier(inlineRef[1]),
          column: stripIdentifier(inlineRef[2]),
        }
      }
      columns.push(colObj)
    }

    for (const col of columns) {
      if (pkSet.has(col.name)) {
        col.isPk = true
        col.nullable = false
      }
      const fk = tableFks.find((f) => f.col === col.name)
      if (fk) {
        col.references = { table: fk.refTable, column: fk.refCol }
      }
      if (col.references) {
        relations.push({
          fromTable: tableName,
          fromColumn: col.name,
          toTable: col.references.table,
          toColumn: col.references.column,
        })
      }
    }

    tables.push({ name: tableName, columns })
  }

  return { tables, relations }
}

function toPascalCase(s: string): string {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join('')
}

function toCamelCase(s: string): string {
  const p = toPascalCase(s)
  return p ? p.charAt(0).toLowerCase() + p.slice(1) : s
}

const SQL_INT_RX = /^(?:TINY|SMALL|MEDIUM|BIG)?INT(?:EGER|\d+)?\b|^(?:SMALL|BIG)?SERIAL\b/
const SQL_BIGINT_RX = /^BIG(?:INT|SERIAL)\b|^INT8\b/
const SQL_FLOAT_RX = /^(?:DECIMAL|NUMERIC|DEC|FIXED|FLOAT\d?|DOUBLE(?:\s+PRECISION)?|REAL|MONEY)\b/

function sqlTypeToTs(sqlType: string): string {
  const t = sqlType.toUpperCase()
  if (/BOOL/.test(t)) return 'boolean'
  if (SQL_INT_RX.test(t) || SQL_FLOAT_RX.test(t)) return 'number'
  if (/JSON/.test(t)) return 'Record<string, unknown>'
  if (/DATE|TIME/.test(t)) return 'string'
  if (/BYTEA|BLOB|BINARY/.test(t)) return 'Uint8Array'
  return 'string'
}

function sqlTypeToPrisma(sqlType: string): string {
  const t = sqlType.toUpperCase()
  if (/BOOL/.test(t)) return 'Boolean'
  if (SQL_BIGINT_RX.test(t)) return 'BigInt'
  if (SQL_INT_RX.test(t)) return 'Int'
  if (/^(?:DECIMAL|NUMERIC|DEC|FIXED|MONEY)\b/.test(t)) return 'Decimal'
  if (/^(?:FLOAT\d?|DOUBLE(?:\s+PRECISION)?|REAL)\b/.test(t)) return 'Float'
  if (/JSON/.test(t)) return 'Json'
  if (/DATE|TIME/.test(t)) return 'DateTime'
  if (/BYTEA|BLOB|BINARY/.test(t)) return 'Bytes'
  return 'String'
}

function sqlTypeToZod(sqlType: string): string {
  const t = sqlType.toUpperCase()
  if (/UUID/.test(t)) return 'z.string().uuid()'
  if (/BOOL/.test(t)) return 'z.boolean()'
  if (SQL_INT_RX.test(t)) return 'z.number().int()'
  if (SQL_FLOAT_RX.test(t)) return 'z.number()'
  if (/JSON/.test(t)) return 'z.record(z.string(), z.unknown())'
  if (/^(?:TIMESTAMP|DATETIME)/.test(t)) return 'z.string().datetime()'
  if (/^DATE\b/.test(t)) return 'z.string().date()'
  if (/^TIME(?:TZ)?\b/.test(t)) return 'z.string().time()'
  return 'z.string()'
}

function buildMermaid(tables: ParsedTable[], relations: ParsedRelation[]): string {
  if (tables.length === 0) return ''
  const lines = ['erDiagram']
  for (const t of tables) {
    lines.push(`  ${t.name} {`)
    for (const c of t.columns) {
      const cleanType = c.sqlType.replace(/\([^)]*\)/g, '').replace(/\s+/g, '_')
      const keys = [c.isPk ? 'PK' : '', c.references ? 'FK' : '', c.isUnique ? 'UK' : '']
        .filter(Boolean)
        .join(',')
      lines.push(`    ${cleanType} ${c.name}${keys ? ` ${keys}` : ''}`)
    }
    lines.push('  }')
  }
  for (const r of relations) {
    lines.push(`  ${r.toTable} ||--o{ ${r.fromTable} : "${r.fromColumn}"`)
  }
  return lines.join('\n')
}

function buildTypeScript(tables: ParsedTable[], camelCase: boolean): string {
  return tables
    .map((t) => {
      const name = toPascalCase(t.name)
      const fields = t.columns.map((c) => {
        const fieldName = camelCase ? toCamelCase(c.name) : c.name
        const tsType = sqlTypeToTs(c.sqlType)
        return `  ${fieldName}: ${c.nullable ? `${tsType} | null` : tsType}`
      })
      return `export interface ${name} {\n${fields.join('\n')}\n}`
    })
    .join('\n\n')
}

function buildPrisma(tables: ParsedTable[]): string {
  return tables
    .map((t) => {
      const modelName = toPascalCase(t.name)
      const pkCols = t.columns.filter((c) => c.isPk)
      const isCompositePk = pkCols.length > 1
      const lines = [`model ${modelName} {`]
      for (const c of t.columns) {
        const pType = sqlTypeToPrisma(c.sqlType)
        const attrs = [c.isPk && !isCompositePk ? '@id' : '', c.isUnique ? '@unique' : '']
          .filter(Boolean)
          .join(' ')
        lines.push(
          `  ${c.name.padEnd(18)} ${pType}${c.nullable ? '?' : ''}${attrs ? ` ${attrs}` : ''}`,
        )
      }
      if (isCompositePk) {
        lines.push(`  @@id([${pkCols.map((c) => c.name).join(', ')}])`)
      }
      lines.push(`  @@map("${t.name}")`)
      lines.push('}')
      return lines.join('\n')
    })
    .join('\n\n')
}

function buildZod(tables: ParsedTable[], camelCase: boolean): string {
  if (tables.length === 0) return ''
  const header = `import { z } from 'zod'\n\n`
  const body = tables
    .map((t) => {
      const name = toPascalCase(t.name)
      const fields = t.columns.map((c) => {
        const fieldName = camelCase ? toCamelCase(c.name) : c.name
        const zType = sqlTypeToZod(c.sqlType)
        return `  ${fieldName}: ${c.nullable ? `${zType}.nullable()` : zType},`
      })
      return `export const ${name}Schema = z.object({\n${fields.join('\n')}\n})`
    })
    .join('\n\n')
  return header + body
}

function buildErdSvgString(tables: ParsedTable[], relations: ParsedRelation[]): string {
  const cardW = 240
  const rowH = 24
  const headerH = 34
  const gapX = 56
  const gapY = 44
  const colsPerRow = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(tables.length))))

  const positions = new Map<
    string,
    { x: number; y: number; h: number; colY: Map<string, number> }
  >()
  const rowHeights: number[] = []

  tables.forEach((t, idx) => {
    const r = Math.floor(idx / colsPerRow)
    const h = headerH + Math.max(1, t.columns.length) * rowH + 12
    rowHeights[r] = Math.max(rowHeights[r] ?? 0, h)
  })

  tables.forEach((t, idx) => {
    const r = Math.floor(idx / colsPerRow)
    const c = idx % colsPerRow
    const x = 24 + c * (cardW + gapX)
    const y = 24 + rowHeights.slice(0, r).reduce((a, b) => a + b + gapY, 0)
    const h = headerH + Math.max(1, t.columns.length) * rowH + 12
    const colY = new Map<string, number>()
    t.columns.forEach((col, cIdx) => {
      colY.set(col.name, y + headerH + cIdx * rowH + rowH / 2 + 4)
    })
    positions.set(t.name, { x, y, h, colY })
  })

  const totalW = 48 + colsPerRow * cardW + Math.max(0, colsPerRow - 1) * gapX
  const totalH =
    48 + rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rowHeights.length - 1) * gapY

  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  const paths = relations
    .map((rel) => {
      const from = positions.get(rel.fromTable)
      const to = positions.get(rel.toTable)
      if (!from || !to) return ''
      const y1 = from.colY.get(rel.fromColumn) ?? from.y + headerH / 2
      const y2 = to.colY.get(rel.toColumn) ?? to.y + headerH / 2
      const fromRight = from.x + cardW <= to.x
      const x1 = fromRight ? from.x + cardW : from.x
      const x2 = fromRight ? to.x : to.x + cardW
      const midX = (x1 + x2) / 2
      return `<path d="M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}" fill="none" stroke="#F5326F" stroke-width="1.8" stroke-dasharray="4 3" /><circle cx="${x1}" cy="${y1}" r="3.5" fill="#F5326F" /><circle cx="${x2}" cy="${y2}" r="3.5" fill="#10A8CB" />`
    })
    .join('')

  const cards = tables
    .map((t) => {
      const pos = positions.get(t.name)!
      const rowsSvg = t.columns
        .map((c, idx) => {
          const cy = pos.y + headerH + idx * rowH + 17
          const tag = c.isPk ? 'PK' : c.references ? 'FK' : c.isUnique ? 'UQ' : ''
          const tagColor = c.isPk ? '#F5326F' : c.references ? '#10A8CB' : '#8457EA'
          return `<text x="${pos.x + 12}" y="${cy}" fill="#F5F5F7" font-family="monospace" font-size="11">${escapeXml(c.name)}</text><text x="${pos.x + cardW - 12}" y="${cy}" text-anchor="end" fill="#8F8F94" font-family="monospace" font-size="10">${escapeXml(c.sqlType.slice(0, 14))}</text>${tag ? `<text x="${pos.x + cardW - 96}" y="${cy}" text-anchor="end" fill="${tagColor}" font-family="monospace" font-size="9" font-weight="bold">${tag}</text>` : ''}`
        })
        .join('')
      return `<g><rect x="${pos.x}" y="${pos.y}" width="${cardW}" height="${pos.h}" rx="10" fill="#161619" stroke="#2D2D2E" stroke-width="1.5" /><rect x="${pos.x}" y="${pos.y}" width="${cardW}" height="${headerH}" rx="10" fill="#1F1F22" /><text x="${pos.x + 12}" y="${pos.y + 21}" fill="#F5F5F7" font-family="sans-serif" font-size="13" font-weight="bold">${escapeXml(t.name)}</text>${rowsSvg}</g>`
    })
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${Math.max(160, totalH)}" width="${totalW}" height="${Math.max(160, totalH)}"><rect width="100%" height="100%" fill="#0B0B0C" />${paths}${cards}</svg>`
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    sqlLabel: string
    diagramTitle: string
    downloadSvg: string
    codeTitle: string
    camelToggle: string
    statTables: string
    statColumns: string
    statFks: string
    statPks: string
    noTables: string
    relationsLabel: string
  }
> = {
  en: {
    inputTitle: 'SQL CREATE TABLE DDL Input',
    sqlLabel: 'Paste PostgreSQL, MySQL, or SQLite CREATE TABLE statements',
    diagramTitle: 'Visual Entity-Relationship (ER) Schema',
    downloadSvg: 'Export SVG',
    codeTitle: 'Generated Mermaid, TypeScript, Prisma & Zod',
    camelToggle: 'camelCase fields (TS / Zod)',
    statTables: 'Tables',
    statColumns: 'Columns',
    statFks: 'Foreign Keys',
    statPks: 'Primary Keys',
    noTables: 'No CREATE TABLE statements detected yet.',
    relationsLabel: 'Detected Relationships',
  },
  'zh-CN': {
    inputTitle: 'SQL 建表语句 (DDL) 输入',
    sqlLabel: '粘贴 PostgreSQL、MySQL 或 SQLite 的 CREATE TABLE 语句',
    diagramTitle: '可视化 ER 实体关系图',
    downloadSvg: '导出 SVG 图',
    codeTitle: '自动生成 Mermaid / TypeScript / Prisma / Zod',
    camelToggle: 'TS / Zod 字段转 camelCase',
    statTables: '数据表',
    statColumns: '总字段数',
    statFks: '外键关联',
    statPks: '主键数',
    noTables: '尚未识别到 CREATE TABLE 建表语句。',
    relationsLabel: '识别到的外键关系',
  },
  ja: {
    inputTitle: 'SQL CREATE TABLE DDL 入力',
    sqlLabel: 'PostgreSQL / MySQL / SQLite の CREATE TABLE 文を貼り付け',
    diagramTitle: 'ビジュアル ER 図プレビュー',
    downloadSvg: 'SVG 保存',
    codeTitle: 'Mermaid / TypeScript / Prisma / Zod 生成',
    camelToggle: 'TS / Zod を camelCase に変換',
    statTables: 'テーブル数',
    statColumns: 'カラム数',
    statFks: '外部キー',
    statPks: '主キー',
    noTables: 'CREATE TABLE 文がまだ検出されていません。',
    relationsLabel: '検出されたリレーション',
  },
}

export function SqlDdlToErdTool() {
  const copy = useLocalizedCopy(COPY)
  const [sql, setSql] = useState('')
  const [camelCase, setCamelCase] = useState(true)
  const [codeTab, setCodeTab] = useState<'mermaid' | 'ts' | 'prisma' | 'zod'>('mermaid')

  const parsed = useMemo(() => parseSqlDdl(sql), [sql])
  const totalCols = useMemo(
    () => parsed.tables.reduce((acc, t) => acc + t.columns.length, 0),
    [parsed.tables],
  )
  const totalPks = useMemo(
    () => parsed.tables.reduce((acc, t) => acc + t.columns.filter((c) => c.isPk).length, 0),
    [parsed.tables],
  )

  const outputs = useMemo(
    () => ({
      mermaid: buildMermaid(parsed.tables, parsed.relations),
      ts: buildTypeScript(parsed.tables, camelCase),
      prisma: buildPrisma(parsed.tables),
      zod: buildZod(parsed.tables, camelCase),
    }),
    [parsed, camelCase],
  )

  const svgMarkup = useMemo(
    () => (parsed.tables.length > 0 ? buildErdSvgString(parsed.tables, parsed.relations) : ''),
    [parsed],
  )

  const handleDownloadSvg = () => {
    if (!svgMarkup || typeof window === 'undefined') return
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'panetool-er-diagram.svg'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="SQL DDL PARSER"
        title={copy.inputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(PRESETS).map(([key, p]) => (
              <PresetButton key={key} label={p.label} onClick={() => setSql(p.sql)} />
            ))}
          </div>
        }
      >
        <ToolField label={copy.sqlLabel}>
          <ToolTextarea
            rows={10}
            className="pt-mono text-xs"
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            placeholder={PRESETS.ecommerce.sql}
          />
        </ToolField>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={copy.statTables} value={parsed.tables.length} />
          <StatTile label={copy.statColumns} value={totalCols} />
          <StatTile label={copy.statFks} value={parsed.relations.length} />
          <StatTile label={copy.statPks} value={totalPks} />
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="ER DIAGRAM"
        title={copy.diagramTitle}
        actions={
          <ToolButton
            size="sm"
            variant="secondary"
            disabled={!svgMarkup}
            onClick={handleDownloadSvg}
          >
            <Download className="h-3.5 w-3.5" />
            {copy.downloadSvg}
          </ToolButton>
        }
      >
        {parsed.tables.length === 0 ? (
          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noTables}</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {parsed.tables.map((t) => (
                <div
                  key={t.name}
                  className="overflow-hidden rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55"
                >
                  <div className="flex items-center justify-between border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2">
                    <div className="flex items-center gap-1.5 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                      <Database className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                      {t.name}
                    </div>
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {t.columns.length} cols
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--pt-border)]/50">
                    {t.columns.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          {c.isPk && <ToolBadge tone="accent">PK</ToolBadge>}
                          {c.references && <ToolBadge tone="accent2">FK</ToolBadge>}
                          {!c.isPk && c.isUnique && <ToolBadge tone="neutral">UQ</ToolBadge>}
                          <span className="truncate pt-mono font-medium text-[var(--pt-ink)]">
                            {c.name}
                          </span>
                        </div>
                        <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {c.sqlType}
                          {c.nullable ? '?' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {parsed.relations.length > 0 && (
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-3">
                <div className="pt-label mb-2 flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.relationsLabel} ({parsed.relations.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {parsed.relations.map((r, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 pt-mono text-xs text-[var(--pt-ink)]"
                    >
                      {r.fromTable}.{r.fromColumn}{' '}
                      <span className="text-[var(--pt-accent)]">N → 1</span> {r.toTable}.{r.toColumn}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </ToolPanel>

      <ToolPanel
        eyebrow="CODE GENERATION"
        title={copy.codeTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {(['mermaid', 'ts', 'prisma', 'zod'] as const).map((tab) => (
              <ToolButton
                key={tab}
                size="sm"
                variant={codeTab === tab ? 'primary' : 'ghost'}
                onClick={() => setCodeTab(tab)}
              >
                <Code2 className="h-3 w-3" />
                {tab === 'mermaid'
                  ? 'Mermaid'
                  : tab === 'ts'
                    ? 'TypeScript'
                    : tab === 'prisma'
                      ? 'Prisma'
                      : 'Zod'}
              </ToolButton>
            ))}
            <CopyButton value={outputs[codeTab]} />
          </div>
        }
      >
        {(codeTab === 'ts' || codeTab === 'zod') && (
          <div className="mb-3">
            <ToolToggle
              checked={camelCase}
              onChange={setCamelCase}
              label={copy.camelToggle}
            />
          </div>
        )}
        <CodeOutput value={outputs[codeTab]} copyable={false} />
      </ToolPanel>
    </div>
  )
}

function PresetButton({
  label,
  onClick,
}: {
  label: Record<LocaleId, string>
  onClick: () => void
}) {
  const text = useLocalizedCopy(label)
  return (
    <ToolButton size="sm" variant="ghost" onClick={onClick}>
      <Sparkles className="h-3 w-3" />
      {text}
    </ToolButton>
  )
}
