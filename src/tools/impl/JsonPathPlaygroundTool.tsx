import { Braces, Download, Play, Sparkles } from 'lucide-react'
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
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface MatchEntry {
  path: string
  value: unknown
}

type Segment =
  | { type: 'child'; key: string }
  | { type: 'wildcard' }
  | { type: 'recursive'; key: string | null }
  | { type: 'index'; index: number }
  | { type: 'slice'; start: number | null; end: number | null; step: number }
  | { type: 'union'; items: Array<string | number> }
  | { type: 'filter'; expr: string }

function formatPathSegment(parent: string, key: string | number): string {
  if (typeof key === 'number') return `${parent}[${key}]`
  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) return `${parent}.${key}`
  return `${parent}[${JSON.stringify(key)}]`
}

function parseJsonPath(rawQuery: string): Segment[] {
  const q = rawQuery.trim()
  if (!q) return []
  let i = 0
  if (q[0] === '$') i = 1
  const segments: Segment[] = []

  while (i < q.length) {
    if (q[i] === '.' && q[i + 1] === '.') {
      i += 2
      if (i >= q.length) throw new Error('Unexpected end after ".."')
      if (q[i] === '*') {
        segments.push({ type: 'recursive', key: null }, { type: 'wildcard' })
        i++
      } else if (q[i] === '[') {
        segments.push({ type: 'recursive', key: null })
      } else {
        const start = i
        while (i < q.length && q[i] !== '.' && q[i] !== '[') i++
        const key = q.slice(start, i)
        if (!key) throw new Error(`Expected property name at position ${start}`)
        segments.push({ type: 'recursive', key })
      }
      continue
    }

    if (q[i] === '.') {
      i++
      if (q[i] === '*') {
        segments.push({ type: 'wildcard' })
        i++
      } else {
        const start = i
        while (i < q.length && q[i] !== '.' && q[i] !== '[') i++
        const key = q.slice(start, i)
        if (!key) throw new Error(`Expected property name after "." at position ${start}`)
        segments.push({ type: 'child', key })
      }
      continue
    }

    if (q[i] === '[') {
      i++
      let depth = 1
      let inQuote: string | null = null
      const start = i
      while (i < q.length && depth > 0) {
        const ch = q[i]
        if (inQuote) {
          if (ch === '\\') i++
          else if (ch === inQuote) inQuote = null
        } else {
          if (ch === '"' || ch === "'") inQuote = ch
          else if (ch === '[') depth++
          else if (ch === ']') depth--
        }
        i++
      }
      if (depth !== 0) throw new Error('Unclosed "[" bracket in JSONPath')
      const inner = q.slice(start, i - 1).trim()
      if (!inner) throw new Error('Empty "[]" selector')

      if (inner === '*') {
        segments.push({ type: 'wildcard' })
      } else if (inner.startsWith('?')) {
        const expr = stripOuterParens(inner.slice(1).trim())
        segments.push({ type: 'filter', expr })
      } else if (inner.includes(':') && !/^['"]/.test(inner)) {
        const parts = inner.split(':').map((p) => p.trim())
        if (parts.length > 3) throw new Error(`Invalid slice "[${inner}]"`)
        const startIdx = parts[0] === '' ? null : Number.parseInt(parts[0], 10)
        const endIdx = parts[1] === '' ? null : Number.parseInt(parts[1], 10)
        const step = parts[2] === undefined || parts[2] === '' ? 1 : Number.parseInt(parts[2], 10)
        if (
          (startIdx !== null && Number.isNaN(startIdx)) ||
          (endIdx !== null && Number.isNaN(endIdx)) ||
          Number.isNaN(step) ||
          step === 0
        ) {
          throw new Error(`Invalid slice "[${inner}]"`)
        }
        segments.push({ type: 'slice', start: startIdx, end: endIdx, step })
      } else if (inner.includes(',')) {
        const items: Array<string | number> = []
        const rawItems = splitTopLevel(inner, ',')
        for (const item of rawItems) {
          const t = item.trim()
          if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
            items.push(t.slice(1, -1))
          } else if (/^-?\d+$/.test(t)) {
            items.push(Number.parseInt(t, 10))
          } else {
            throw new Error(`Invalid union item "${t}"`)
          }
        }
        segments.push({ type: 'union', items })
      } else if (
        (inner.startsWith("'") && inner.endsWith("'")) ||
        (inner.startsWith('"') && inner.endsWith('"'))
      ) {
        segments.push({ type: 'child', key: inner.slice(1, -1) })
      } else if (/^-?\d+$/.test(inner)) {
        segments.push({ type: 'index', index: Number.parseInt(inner, 10) })
      } else {
        throw new Error(`Unsupported bracket selector "[${inner}]"`)
      }
      continue
    }

    // Fallback bare property at start (when user omits leading "$")
    const start = i
    while (i < q.length && q[i] !== '.' && q[i] !== '[') i++
    segments.push({ type: 'child', key: q.slice(start, i) })
  }

  return segments
}

function splitTopLevel(str: string, delimiter: string): string[] {
  const out: string[] = []
  let depthParen = 0
  let depthBracket = 0
  let inQuote: string | null = null
  let start = 0
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
    if (inQuote) {
      if (ch === '\\') i++
      else if (ch === inQuote) inQuote = null
      continue
    }
    if (ch === "'" || ch === '"') {
      inQuote = ch
      continue
    }
    if (ch === '(') depthParen++
    else if (ch === ')') depthParen--
    else if (ch === '[') depthBracket++
    else if (ch === ']') depthBracket--
    if (depthParen === 0 && depthBracket === 0 && str.startsWith(delimiter, i)) {
      out.push(str.slice(start, i))
      i += delimiter.length - 1
      start = i + 1
    }
  }
  out.push(str.slice(start))
  return out
}

function stripOuterParens(expr: string): string {
  let s = expr.trim()
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0
    let inQuote: string | null = null
    let wrapsEntire = true
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]
      if (inQuote) {
        if (ch === '\\') i++
        else if (ch === inQuote) inQuote = null
        continue
      }
      if (ch === "'" || ch === '"') {
        inQuote = ch
        continue
      }
      if (ch === '(') depth++
      else if (ch === ')') depth--
      if (depth === 0 && i < s.length - 1) {
        wrapsEntire = false
        break
      }
    }
    if (!wrapsEntire) break
    s = s.slice(1, -1).trim()
  }
  return s
}

function resolveOperand(raw: string, current: unknown, root: unknown): unknown {
  const s = raw.trim()
  if (s === 'true') return true
  if (s === 'false') return false
  if (s === 'null') return null
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s)
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
    return s.slice(1, -1)
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    try {
      return JSON.parse(s.replace(/'/g, '"'))
    } catch {
      return undefined
    }
  }

  const lengthMatch = s.match(/^length\((.+)\)$/)
  if (lengthMatch) {
    const val = resolveOperand(lengthMatch[1], current, root)
    if (typeof val === 'string' || Array.isArray(val)) return val.length
    if (val && typeof val === 'object') return Object.keys(val).length
    return 0
  }

  if (s === '@') return current
  if (s === '$') return root
  if (s.startsWith('@') || s.startsWith('$')) {
    const base = s[0] === '@' ? current : root
    const rest = s.slice(1)
    if (!rest) return base
    const segs = parseJsonPath('$' + rest)
    const found = runSegments([{ path: '$', value: base }], segs, root)
    if (found.length === 0) {
      // Convenience for @.length on strings/arrays
      if (rest === '.length' && (typeof base === 'string' || Array.isArray(base))) {
        return base.length
      }
      return undefined
    }
    return found.length === 1 ? found[0].value : found.map((f) => f.value)
  }
  return s
}

function evalFilterExpr(rawExpr: string, current: unknown, root: unknown): boolean {
  const expr = stripOuterParens(rawExpr)
  if (!expr) return false

  const orParts = splitTopLevel(expr, '||')
  if (orParts.length > 1) {
    return orParts.some((p) => evalFilterExpr(p, current, root))
  }

  const andParts = splitTopLevel(expr, '&&')
  if (andParts.length > 1) {
    return andParts.every((p) => evalFilterExpr(p, current, root))
  }

  if (expr.startsWith('!')) {
    return !evalFilterExpr(expr.slice(1), current, root)
  }

  // Regex match: @.title =~ /pattern/i
  const regexOp = splitTopLevel(expr, '=~')
  if (regexOp.length === 2) {
    const left = resolveOperand(regexOp[0], current, root)
    const rightRaw = regexOp[1].trim()
    const m = rightRaw.match(/^\/(.+)\/([gimsuy]*)$/)
    if (!m) return false
    try {
      const rx = new RegExp(m[1], m[2])
      return typeof left === 'string' && rx.test(left)
    } catch {
      return false
    }
  }

  // " in " operator
  const inParts = splitTopLevel(expr, ' in ')
  if (inParts.length === 2) {
    const left = resolveOperand(inParts[0], current, root)
    const right = resolveOperand(inParts[1], current, root)
    if (Array.isArray(right)) return right.includes(left)
    if (typeof right === 'string' && typeof left === 'string') return right.includes(left)
    return false
  }

  const cmpOps = ['===', '!==', '==', '!=', '<=', '>=', '<', '>'] as const
  for (const op of cmpOps) {
    const parts = splitTopLevel(expr, op)
    if (parts.length === 2) {
      const left = resolveOperand(parts[0], current, root)
      const right = resolveOperand(parts[1], current, root)
      switch (op) {
        case '===':
        case '==':
          return left === right
        case '!==':
        case '!=':
          return left !== right
        case '<':
          if (typeof left === 'number' && typeof right === 'number') return left < right
          if (typeof left === 'string' && typeof right === 'string') return left < right
          return false
        case '<=':
          if (typeof left === 'number' && typeof right === 'number') return left <= right
          if (typeof left === 'string' && typeof right === 'string') return left <= right
          return false
        case '>':
          if (typeof left === 'number' && typeof right === 'number') return left > right
          if (typeof left === 'string' && typeof right === 'string') return left > right
          return false
        case '>=':
          if (typeof left === 'number' && typeof right === 'number') return left >= right
          if (typeof left === 'string' && typeof right === 'string') return left >= right
          return false
      }
    }
  }

  const val = resolveOperand(expr, current, root)
  return Boolean(val)
}

function collectRecursive(entry: MatchEntry, key: string | null, out: MatchEntry[]) {
  const { path, value } = entry
  if (key === null) {
    out.push(entry)
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      collectRecursive({ path: formatPathSegment(path, i), value: value[i] }, key, out)
    }
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const childPath = formatPathSegment(path, k)
      if (key !== null && k === key) {
        out.push({ path: childPath, value: v })
      }
      collectRecursive({ path: childPath, value: v }, key, out)
    }
  }
}

function runSegments(entries: MatchEntry[], segments: Segment[], root: unknown): MatchEntry[] {
  let current = entries
  for (const seg of segments) {
    const next: MatchEntry[] = []
    for (const entry of current) {
      const val = entry.value
      switch (seg.type) {
        case 'child':
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            const obj = val as Record<string, unknown>
            if (Object.prototype.hasOwnProperty.call(obj, seg.key)) {
              next.push({ path: formatPathSegment(entry.path, seg.key), value: obj[seg.key] })
            }
          }
          break
        case 'wildcard':
          if (Array.isArray(val)) {
            val.forEach((item, idx) =>
              next.push({ path: formatPathSegment(entry.path, idx), value: item }),
            )
          } else if (val && typeof val === 'object') {
            for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
              next.push({ path: formatPathSegment(entry.path, k), value: v })
            }
          }
          break
        case 'recursive':
          collectRecursive(entry, seg.key, next)
          break
        case 'index':
          if (Array.isArray(val)) {
            const idx = seg.index < 0 ? val.length + seg.index : seg.index
            if (idx >= 0 && idx < val.length) {
              next.push({ path: formatPathSegment(entry.path, idx), value: val[idx] })
            }
          }
          break
        case 'slice':
          if (Array.isArray(val)) {
            const len = val.length
            const step = seg.step
            const norm = (n: number) => (n < 0 ? Math.max(len + n, 0) : Math.min(n, len))
            if (step > 0) {
              const s = seg.start === null ? 0 : norm(seg.start)
              const e = seg.end === null ? len : norm(seg.end)
              for (let idx = s; idx < e; idx += step) {
                next.push({ path: formatPathSegment(entry.path, idx), value: val[idx] })
              }
            } else {
              const s =
                seg.start === null
                  ? len - 1
                  : seg.start < 0
                    ? Math.max(len + seg.start, -1)
                    : Math.min(seg.start, len - 1)
              const e =
                seg.end === null
                  ? -1
                  : seg.end < 0
                    ? Math.max(len + seg.end, -1)
                    : Math.min(seg.end, len - 1)
              for (let idx = s; idx > e; idx += step) {
                if (idx >= 0 && idx < len) {
                  next.push({ path: formatPathSegment(entry.path, idx), value: val[idx] })
                }
              }
            }
          }
          break
        case 'union':
          for (const item of seg.items) {
            if (typeof item === 'number' && Array.isArray(val)) {
              const idx = item < 0 ? val.length + item : item
              if (idx >= 0 && idx < val.length) {
                next.push({ path: formatPathSegment(entry.path, idx), value: val[idx] })
              }
            } else if (typeof item === 'string' && val && typeof val === 'object' && !Array.isArray(val)) {
              const obj = val as Record<string, unknown>
              if (Object.prototype.hasOwnProperty.call(obj, item)) {
                next.push({ path: formatPathSegment(entry.path, item), value: obj[item] })
              }
            }
          }
          break
        case 'filter':
          if (Array.isArray(val)) {
            val.forEach((item, idx) => {
              if (evalFilterExpr(seg.expr, item, root)) {
                next.push({ path: formatPathSegment(entry.path, idx), value: item })
              }
            })
          } else if (val && typeof val === 'object') {
            for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
              if (evalFilterExpr(seg.expr, v, root)) {
                next.push({ path: formatPathSegment(entry.path, k), value: v })
              }
            }
          }
          break
      }
    }
    current = next
  }
  return current
}

function evaluateJsonPath(data: unknown, query: string): MatchEntry[] {
  const segments = parseJsonPath(query)
  return runSegments([{ path: '$', value: data }], segments, data)
}

function valuesToCsv(values: unknown[]): string {
  if (!values.length) return ''
  const objs = values.filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object' && !Array.isArray(v)))
  const escapeCell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  if (objs.length === values.length) {
    const cols = Array.from(new Set(objs.flatMap((o) => Object.keys(o))))
    return [cols.map(escapeCell).join(','), ...objs.map((o) => cols.map((c) => escapeCell(o[c])).join(','))].join('\n')
  }
  return ['value', ...values.map(escapeCell)].join('\n')
}

interface DatasetPreset {
  id: string
  label: string
  json: string
  queries: Array<{ label: string; expr: string }>
}

const DATASETS: DatasetPreset[] = [
  {
    id: 'store',
    label: 'Bookstore Catalog',
    json: JSON.stringify(
      {
        store: {
          name: 'Panetool Press',
          books: [
            { title: 'Designing Data-Intensive Applications', author: 'Martin Kleppmann', category: 'engineering', price: 42.5, inStock: true, tags: ['distributed', 'storage'] },
            { title: 'The Design of Everyday Things', author: 'Don Norman', category: 'design', price: 18.0, inStock: true, tags: ['ux', 'classic'] },
            { title: 'Crafting Interpreters', author: 'Robert Nystrom', category: 'engineering', price: 36.0, inStock: false, tags: ['compilers', 'languages'] },
            { title: 'Refactoring UI', author: 'Adam Wathan', category: 'design', price: 29.0, inStock: true, tags: ['css', 'ui'] },
          ],
          featured: { discount: 0.15, currency: 'USD' },
        },
      },
      null,
      2,
    ),
    queries: [
      { label: 'In-stock < $35', expr: '$.store.books[?(@.inStock == true && @.price < 35)].title' },
      { label: 'All prices (recursive)', expr: '$..price' },
      { label: 'Engineering books', expr: "$.store.books[?(@.category == 'engineering')]" },
      { label: 'Last 2 titles', expr: '$.store.books[-2:].title' },
      { label: 'Regex title match', expr: '$.store.books[?(@.title =~ /design/i)].author' },
    ],
  },
  {
    id: 'users',
    label: 'API Users & Roles',
    json: JSON.stringify(
      {
        org: 'acme-cloud',
        users: [
          { id: 101, handle: 'alice', role: 'admin', active: true, regions: ['us-east', 'eu-west'] },
          { id: 102, handle: 'kenji', role: 'editor', active: true, regions: ['ap-northeast'] },
          { id: 103, handle: 'mira', role: 'viewer', active: false, regions: ['us-west'] },
          { id: 104, handle: 'sora', role: 'admin', active: true, regions: ['ap-northeast', 'us-west'] },
        ],
      },
      null,
      2,
    ),
    queries: [
      { label: 'Active admins', expr: "$.users[?(@.role == 'admin' && @.active == true)].handle" },
      { label: 'All regions', expr: '$.users[*].regions[*]' },
      { label: 'First & last user', expr: '$.users[0,-1].handle' },
    ],
  },
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    queryLabel: string
    queryPlaceholder: string
    quickQueries: string
    datasets: string
    formatJson: string
    inputJson: string
    outputView: string
    viewJson: string
    viewPaths: string
    viewJsonl: string
    viewCsv: string
    statMatches: string
    statElapsed: string
    statStatus: string
    statExport: string
    statusOk: string
    statusErr: string
    download: string
    noMatches: string
    syntaxRef: string
  }
> = {
  en: {
    eyebrow: 'JSON Query Engine',
    title: 'JSONPath & Filter Query Playground',
    queryLabel: 'JSONPath Expression',
    queryPlaceholder: '$.store.books[?(@.price < 35)].title',
    quickQueries: 'Quick Queries',
    datasets: 'Sample Data',
    formatJson: 'Format JSON',
    inputJson: 'Source JSON Document',
    outputView: 'Matched Output',
    viewJson: 'JSON Values',
    viewPaths: 'Paths + Values',
    viewJsonl: 'JSONL',
    viewCsv: 'CSV',
    statMatches: 'Matches',
    statElapsed: 'Eval Time',
    statStatus: 'Parser Status',
    statExport: 'Output Size',
    statusOk: 'Valid',
    statusErr: 'Error',
    download: 'Download',
    noMatches: 'No nodes matched this JSONPath expression.',
    syntaxRef:
      'Supports: $ root · .prop · ["prop"] · * wildcard · .. recursive · [0,-1] union · [start:end:step] slice · [?(@.a < 10 && @.b =~ /re/i)] filters · length(@.tags)',
  },
  'zh-CN': {
    eyebrow: 'JSON 数据查询引擎',
    title: 'JSONPath 查询与过滤提取器',
    queryLabel: 'JSONPath 查询表达式',
    queryPlaceholder: '$.store.books[?(@.price < 35)].title',
    quickQueries: '快捷示例查询',
    datasets: '测试数据集',
    formatJson: '格式化 JSON',
    inputJson: '输入 JSON 文档',
    outputView: '提取结果',
    viewJson: 'JSON 值列表',
    viewPaths: '精确路径 + 值',
    viewJsonl: 'JSONL',
    viewCsv: 'CSV 表格',
    statMatches: '命中节点',
    statElapsed: '查询耗时',
    statStatus: '语法状态',
    statExport: '输出字节',
    statusOk: '正常',
    statusErr: '错误',
    download: '导出文件',
    noMatches: '当前表达式未匹配到任何节点。',
    syntaxRef:
      '支持语法：$ 根节点 · .属性 · ["属性"] · * 通配符 · .. 递归扫描 · [0,-1] 联合索引 · [起:止:步长] 切片 · [?(@.a < 10 && @.b =~ /正则/i)] 条件过滤 · length(@.tags)',
  },
  ja: {
    eyebrow: 'JSON クエリエンジン',
    title: 'JSONPath 検索 & フィルタ抽出プレイグラウンド',
    queryLabel: 'JSONPath 式',
    queryPlaceholder: '$.store.books[?(@.price < 35)].title',
    quickQueries: 'サンプルクエリ',
    datasets: 'サンプルデータ',
    formatJson: 'JSON 整形',
    inputJson: '入力 JSON ドキュメント',
    outputView: '抽出結果',
    viewJson: 'JSON 値',
    viewPaths: 'パス + 値',
    viewJsonl: 'JSONL',
    viewCsv: 'CSV',
    statMatches: '一致数',
    statElapsed: '実行時間',
    statStatus: '構文状態',
    statExport: '出力サイズ',
    statusOk: '正常',
    statusErr: 'エラー',
    download: 'ダウンロード',
    noMatches: 'この JSONPath 式に一致するノードはありません。',
    syntaxRef:
      '対応構文: $ ルート · .key · ["key"] · * ワイルドカード · .. 再帰検索 · [0,-1] 複数指定 · [開始:終了:間隔] スライス · [?(@.a < 10 && @.b =~ /re/i)] フィルタ',
  },
}

export function JsonPathPlaygroundTool() {
  const c = useLocalizedCopy(COPY)
  const [activeDataset, setActiveDataset] = useState<string>(DATASETS[0].id)
  const [jsonInput, setJsonInput] = useState<string>('')
  const [query, setQuery] = useState<string>('')
  const [view, setView] = useState<'json' | 'paths' | 'jsonl' | 'csv'>('json')

  const currentDataset = DATASETS.find((d) => d.id === activeDataset) ?? DATASETS[0]

  const evalResult = useMemo(() => {
    if (!jsonInput.trim()) {
      return {
        ok: true as const,
        empty: true as const,
        error: null,
        matches: [] as MatchEntry[],
        elapsedMs: 0,
      }
    }
    const t0 = performance.now()
    let parsed: unknown
    try {
      parsed = JSON.parse(jsonInput)
    } catch (err) {
      return {
        ok: false as const,
        empty: false as const,
        error: `JSON Parse Error: ${err instanceof Error ? err.message : String(err)}`,
        matches: [] as MatchEntry[],
        elapsedMs: 0,
      }
    }
    try {
      const matches = evaluateJsonPath(parsed, query)
      const elapsedMs = Number((performance.now() - t0).toFixed(2))
      return { ok: true as const, empty: false as const, error: null, matches, elapsedMs }
    } catch (err) {
      return {
        ok: false as const,
        empty: false as const,
        error: `JSONPath Error: ${err instanceof Error ? err.message : String(err)}`,
        matches: [] as MatchEntry[],
        elapsedMs: 0,
      }
    }
  }, [jsonInput, query])

  const formattedOutput = useMemo(() => {
    if (!evalResult.ok || evalResult.empty) return ''
    const vals = evalResult.matches.map((m) => m.value)
    if (view === 'json') return JSON.stringify(vals, null, 2)
    if (view === 'jsonl') return vals.map((v) => JSON.stringify(v)).join('\n')
    if (view === 'csv') return valuesToCsv(vals)
    return JSON.stringify(evalResult.matches, null, 2)
  }, [evalResult, view])

  const handleFormatInput = () => {
    try {
      setJsonInput(JSON.stringify(JSON.parse(jsonInput), null, 2))
    } catch {
      // ignore invalid JSON
    }
  }

  const handleDownload = () => {
    if (!formattedOutput) return
    const ext = view === 'csv' ? 'csv' : view === 'jsonl' ? 'jsonl' : 'json'
    const blob = new Blob([formattedOutput], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `jsonpath-result.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={c.eyebrow}
        title={c.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {DATASETS.map((d) => (
              <ToolButton
                key={d.id}
                size="sm"
                variant={activeDataset === d.id ? 'primary' : 'ghost'}
                onClick={() => {
                  setActiveDataset(d.id)
                  setJsonInput(d.json)
                  setQuery(d.queries[0].expr)
                }}
              >
                {d.label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <ToolField label={c.queryLabel} actions={<CopyButton value={query} />}>
          <div className="flex items-center gap-2">
            <Play className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <ToolInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={currentDataset.queries[0].expr}
              className="pt-mono w-full text-sm font-semibold"
            />
          </div>
        </ToolField>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="pt-label mr-1">{c.quickQueries}</span>
          {currentDataset.queries.map((q) => (
            <button
              key={q.expr}
              type="button"
              onClick={() => setQuery(q.expr)}
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)]"
            >
              {q.label}
            </button>
          ))}
        </div>

        <p className="mt-3 pt-mono text-xs leading-relaxed text-[var(--pt-ink-muted)]">
          {c.syntaxRef}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={c.statMatches} value={evalResult.matches.length} />
          <StatTile label={c.statElapsed} value={`${evalResult.elapsedMs} ms`} />
          <StatTile
            label={c.statStatus}
            value={evalResult.empty ? '—' : evalResult.ok ? c.statusOk : c.statusErr}
          />
          <StatTile label={c.statExport} value={`${formattedOutput.length} B`} />
        </div>
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-2">
        <ToolPanel
          title={c.inputJson}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={handleFormatInput}>
              <Sparkles className="h-3.5 w-3.5" />
              {c.formatJson}
            </ToolButton>
          }
        >
          <ToolTextarea
            rows={18}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder={currentDataset.json}
            spellCheck={false}
            className="pt-mono w-full text-xs leading-relaxed"
          />
        </ToolPanel>

        <ToolPanel
          title={c.outputView}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton value={formattedOutput} />
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={!formattedOutput}
                onClick={handleDownload}
              >
                <Download className="h-3.5 w-3.5" />
                {c.download}
              </ToolButton>
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ['json', c.viewJson],
                ['paths', c.viewPaths],
                ['jsonl', c.viewJsonl],
                ['csv', c.viewCsv],
              ] as const
            ).map(([id, label]) => (
              <ToolButton
                key={id}
                size="sm"
                variant={view === id ? 'primary' : 'ghost'}
                onClick={() => setView(id)}
              >
                {label}
              </ToolButton>
            ))}
          </div>

          {!evalResult.ok ? (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3 pt-mono text-xs text-[var(--pt-danger)]">
              {evalResult.error}
            </div>
          ) : evalResult.matches.length === 0 ? (
            <div className="flex items-center gap-2 border border-dashed border-[var(--pt-border)] p-6 text-xs text-[var(--pt-ink-muted)]">
              <Braces className="h-4 w-4" />
              {c.noMatches}
            </div>
          ) : view === 'paths' ? (
            <div className="max-h-[420px] space-y-2 overflow-auto">
              {evalResult.matches.map((m, idx) => (
                <div
                  key={`${m.path}-${idx}`}
                  className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/50 p-2.5"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <ToolBadge tone="accent">{m.path}</ToolBadge>
                    <CopyButton
                      value={typeof m.value === 'string' ? m.value : JSON.stringify(m.value)}
                    />
                  </div>
                  <pre className="pt-mono overflow-x-auto text-xs text-[var(--pt-ink)]">
                    {JSON.stringify(m.value, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <CodeOutput
              value={formattedOutput}
              copyable={false}
              className="max-h-[420px] overflow-auto"
            />
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
