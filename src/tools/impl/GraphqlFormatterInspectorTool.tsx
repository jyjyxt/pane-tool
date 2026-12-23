import {
  AlertTriangle,
  Braces,
  CheckCircle2,
  Minimize2,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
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

type PresetKey = 'query' | 'mutation' | 'sdl' | 'introspection'

type GqlTokenKind =
  | 'punct'
  | 'name'
  | 'int'
  | 'float'
  | 'string'
  | 'blockstring'
  | 'comment'

interface GqlToken {
  kind: GqlTokenKind
  value: string
  line: number
}

function tokenizeGraphql(source: string): GqlToken[] {
  const tokens: GqlToken[] = []
  let i = 0
  let line = 1
  const len = source.length

  while (i < len) {
    const ch = source[i]
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === ',') {
      i++
      continue
    }
    if (ch === '\n') {
      line++
      i++
      continue
    }
    if (ch === '#') {
      const start = i
      while (i < len && source[i] !== '\n') i++
      tokens.push({ kind: 'comment', value: source.slice(start, i).trimEnd(), line })
      continue
    }
    if (source.startsWith('...', i)) {
      tokens.push({ kind: 'punct', value: '...', line })
      i += 3
      continue
    }
    if (source.startsWith('"""', i)) {
      const start = i
      i += 3
      while (i < len) {
        if (source[i] === '\n') line++
        if (source.startsWith('"""', i) && source[i - 1] !== '\\') {
          i += 3
          break
        }
        i++
      }
      tokens.push({ kind: 'blockstring', value: source.slice(start, i), line })
      continue
    }
    if (ch === '"') {
      const start = i
      i++
      while (i < len && source[i] !== '"') {
        if (source[i] === '\\' && i + 1 < len) i += 2
        else i++
      }
      if (i < len) i++
      tokens.push({ kind: 'string', value: source.slice(start, i), line })
      continue
    }
    if ('!$():=@[]{|}&'.includes(ch)) {
      tokens.push({ kind: 'punct', value: ch, line })
      i++
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i
      while (i < len && /[A-Za-z0-9_]/.test(source[i])) i++
      tokens.push({ kind: 'name', value: source.slice(start, i), line })
      continue
    }
    if (ch === '-' || /[0-9]/.test(ch)) {
      const start = i
      if (ch === '-') i++
      while (i < len && /[0-9]/.test(source[i])) i++
      let isFloat = false
      if (source[i] === '.') {
        isFloat = true
        i++
        while (i < len && /[0-9]/.test(source[i])) i++
      }
      if (source[i] === 'e' || source[i] === 'E') {
        isFloat = true
        i++
        if (source[i] === '+' || source[i] === '-') i++
        while (i < len && /[0-9]/.test(source[i])) i++
      }
      tokens.push({ kind: isFloat ? 'float' : 'int', value: source.slice(start, i), line })
      continue
    }
    throw new Error(`Unexpected character "${ch}" at line ${line}.`)
  }
  return tokens
}

function formatGraphql(source: string, indentSize: number, keepComments: boolean): string {
  const tokens = tokenizeGraphql(source).filter((t) => keepComments || t.kind !== 'comment')
  const pad = (lvl: number) => ' '.repeat(Math.max(0, lvl) * indentSize)
  let out = ''
  let indent = 0
  let parenDepth = 0
  let bracketDepth = 0
  const stack: Array<'selection' | 'object' | 'paren' | 'bracket'> = []

  const isTopDecl = (v: string) =>
    [
      'query',
      'mutation',
      'subscription',
      'fragment',
      'type',
      'input',
      'interface',
      'enum',
      'union',
      'scalar',
      'schema',
      'directive',
      'extend',
    ].includes(v)

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    const prev = tokens[i - 1]
    const next = tokens[i + 1]
    const top = stack[stack.length - 1]

    if (tok.kind === 'comment') {
      if (out.length > 0 && !out.endsWith('\n')) out += '\n'
      out += `${pad(indent)}${tok.value}\n`
      continue
    }

    if (tok.kind === 'blockstring') {
      if (out.length > 0 && !out.endsWith('\n')) out += '\n'
      const lines = tok.value.split('\n')
      out += lines.map((l) => `${pad(indent)}${l.trim()}`).join('\n') + '\n'
      continue
    }

    if (tok.value === '{') {
      const isInputObject =
        parenDepth > 0 || bracketDepth > 0 || prev?.value === '=' || top === 'object'
      if (isInputObject) {
        if (top === 'bracket' && prev && prev.value !== '[') {
          out += ', '
        } else if (
          out.length > 0 &&
          !out.endsWith(' ') &&
          !out.endsWith('\n') &&
          !out.endsWith('(') &&
          !out.endsWith('[')
        ) {
          out += ' '
        }
        out += next?.value === '}' ? '{' : '{ '
        stack.push('object')
      } else {
        if (out.length > 0 && !out.endsWith(' ') && !out.endsWith('\n')) out += ' '
        out += '{\n'
        indent++
        stack.push('selection')
      }
      continue
    }

    if (tok.value === '}') {
      if (top === 'object') {
        stack.pop()
        if (prev?.value !== '{') out += ' '
        out += '}'
      } else {
        if (top === 'selection') stack.pop()
        indent = Math.max(0, indent - 1)
        if (!out.endsWith('\n')) out += '\n'
        out += `${pad(indent)}}`
        if (next && next.value !== '}' && next.value !== ')') {
          out += indent === 0 ? '\n\n' : '\n'
        }
      }
      continue
    }

    if (tok.value === '(') {
      parenDepth++
      stack.push('paren')
      out += '('
      continue
    }

    if (tok.value === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
      if (top === 'paren') stack.pop()
      out += ')'
      continue
    }

    if (tok.value === '[') {
      if (top === 'bracket' && prev && prev.value !== '[') {
        out += ', '
      }
      bracketDepth++
      stack.push('bracket')
      out += '['
      continue
    }

    if (tok.value === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1)
      if (top === 'bracket') stack.pop()
      out += ']'
      continue
    }

    if (tok.value === ':') {
      out += ': '
      continue
    }

    if (tok.value === '=') {
      out += ' = '
      continue
    }

    if (tok.value === '|') {
      out += ' | '
      continue
    }

    if (tok.value === '&') {
      out += ' & '
      continue
    }

    if (tok.value === '!') {
      out += '!'
      continue
    }

    if (tok.value === '$' || tok.value === '@' || tok.value === '...') {
      if (tok.value === '...' && parenDepth === 0 && bracketDepth === 0 && top !== 'object') {
        if (out.length > 0 && !out.endsWith('\n')) out += '\n'
        out += `${pad(indent)}...`
        continue
      }
      if (parenDepth === 0 && bracketDepth === 0 && top !== 'object' && out.endsWith('\n')) {
        out += pad(indent)
      } else if (
        prev &&
        !['(', '[', '{', ':', '=', '\n'].includes(prev.value) &&
        !out.endsWith(' ') &&
        !out.endsWith('\n')
      ) {
        if ((top === 'paren' || top === 'bracket') && tok.value === '$') out += ', '
        else out += ' '
      }
      out += tok.value
      continue
    }

    // Comma separators inside parentheses (args), brackets (lists), or input object literals
    const isArgSep =
      top === 'paren' &&
      prev &&
      prev.value !== '(' &&
      prev.value !== ':' &&
      prev.value !== '=' &&
      prev.value !== '$' &&
      prev.value !== '@' &&
      prev.value !== '[' &&
      prev.value !== '{' &&
      tok.kind === 'name' &&
      next?.value === ':'

    const isObjFieldSep =
      top === 'object' &&
      prev &&
      prev.value !== '{' &&
      prev.value !== ':' &&
      tok.kind === 'name' &&
      next?.value === ':'

    const isListSep =
      top === 'bracket' &&
      prev &&
      prev.value !== '[' &&
      prev.value !== '$' &&
      prev.value !== '!'

    if (isArgSep || isObjFieldSep || isListSep) {
      out += `, ${tok.value}`
      continue
    }

    if (parenDepth === 0 && bracketDepth === 0 && top !== 'object') {
      const startsNewLine =
        out.endsWith('\n') ||
        (indent === 0 &&
          tok.kind === 'name' &&
          isTopDecl(tok.value) &&
          prev &&
          prev.value !== 'extend' &&
          prev.value !== 'implements' &&
          prev.kind !== 'blockstring' &&
          prev.kind !== 'comment')

      if (startsNewLine && !out.endsWith('\n') && out.length > 0) {
        out += '\n\n'
      }
      if (out.length === 0 || out.endsWith('\n')) {
        out += `${pad(indent)}${tok.value}`
      } else {
        const prevIsInlineFragmentOn =
          prev?.value === 'on' && tokens[i - 2]?.value === '...'
        const needsNewFieldLine =
          indent > 0 &&
          prev &&
          ![':', '=', '@', '$', '...', '|', '&'].includes(prev.value) &&
          !prevIsInlineFragmentOn

        if (needsNewFieldLine) {
          out += `\n${pad(indent)}${tok.value}`
        } else {
          const tightAfter =
            out.endsWith(' ') ||
            out.endsWith('\n') ||
            Boolean(
              prev &&
                (['$', '@', '(', '['].includes(prev.value) ||
                  (prev.value === '...' && tok.value !== 'on')),
            )
          out += tightAfter ? tok.value : ` ${tok.value}`
        }
      }
    } else {
      const tightAfter =
        out.endsWith(' ') ||
        out.endsWith('\n') ||
        Boolean(prev && ['$', '@', '(', '['].includes(prev.value))
      out += tightAfter ? tok.value : ` ${tok.value}`
    }
  }

  return out.replace(/\n{3,}/g, '\n\n').trim()
}

function minifyGraphql(source: string): string {
  const tokens = tokenizeGraphql(source).filter((t) => t.kind !== 'comment')
  let out = ''
  const isWord = (t?: GqlToken) =>
    Boolean(t && (t.kind === 'name' || t.kind === 'int' || t.kind === 'float'))

  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i]
    const prev = tokens[i - 1]
    if (
      prev &&
      ((isWord(prev) && isWord(cur)) ||
        (prev.value === '...' && isWord(cur)) ||
        (isWord(prev) && cur.value === '...'))
    ) {
      out += ' '
    }
    out += cur.value
  }
  return out.trim()
}

interface GraphqlAudit {
  operations: Array<{ kind: string; name: string }>
  declaredVars: string[]
  usedVars: string[]
  undeclaredVars: string[]
  unusedVars: string[]
  definedFragments: string[]
  usedFragments: string[]
  unusedFragments: string[]
  sdlTypes: string[]
  maxDepth: number
}

function inspectGraphql(source: string): GraphqlAudit {
  const tokens = tokenizeGraphql(source).filter((t) => t.kind !== 'comment')
  const operations: Array<{ kind: string; name: string }> = []
  const declaredVars = new Set<string>()
  const usedVars = new Set<string>()
  const definedFragments = new Set<string>()
  const usedFragments = new Set<string>()
  const sdlTypes: string[] = []

  let depth = 0
  let maxDepth = 0
  let inOpHeader = false
  let opParenDepth = 0

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    const next = tokens[i + 1]
    const prev = tokens[i - 1]

    if (t.value === '{') {
      if (!(inOpHeader && opParenDepth > 0)) {
        depth++
        if (depth > maxDepth) maxDepth = depth
        inOpHeader = false
      }
    } else if (t.value === '}') {
      if (!(inOpHeader && opParenDepth > 0)) {
        depth = Math.max(0, depth - 1)
      }
    }

    if (depth === 0 && !inOpHeader && t.kind === 'name') {
      if (['query', 'mutation', 'subscription'].includes(t.value)) {
        const opName = next?.kind === 'name' ? next.value : '(anonymous)'
        operations.push({ kind: t.value, name: opName })
        inOpHeader = true
        opParenDepth = 0
      } else if (t.value === 'fragment' && next?.kind === 'name') {
        definedFragments.add(next.value)
      } else if (
        ['type', 'input', 'interface', 'enum', 'union', 'scalar'].includes(t.value) &&
        next?.kind === 'name'
      ) {
        sdlTypes.push(`${t.value} ${next.value}`)
      }
    }

    if (inOpHeader) {
      if (t.value === '(') opParenDepth++
      else if (t.value === ')') opParenDepth = Math.max(0, opParenDepth - 1)
    }

    if (t.value === '$' && next?.kind === 'name') {
      if (inOpHeader && opParenDepth > 0 && tokens[i + 2]?.value === ':') {
        declaredVars.add(`$${next.value}`)
      } else {
        usedVars.add(`$${next.value}`)
      }
    }

    if (prev?.value === '...' && t.kind === 'name' && t.value !== 'on') {
      usedFragments.add(t.value)
    }
  }

  return {
    operations,
    declaredVars: Array.from(declaredVars),
    usedVars: Array.from(usedVars),
    undeclaredVars: Array.from(usedVars).filter((v) => !declaredVars.has(v)),
    unusedVars: Array.from(declaredVars).filter((v) => !usedVars.has(v)),
    definedFragments: Array.from(definedFragments),
    usedFragments: Array.from(usedFragments),
    unusedFragments: Array.from(definedFragments).filter((f) => !usedFragments.has(f)),
    sdlTypes,
    maxDepth,
  }
}

const PRESETS: Record<PresetKey, { query: string; vars: string; opName: string }> = {
  query: {
    opName: 'GetStorefrontProducts',
    query: `# Fetch featured storefront products with pagination
query GetStorefrontProducts($category: String!, $limit: Int = 12, $currency: Currency = USD) {
  products(category: $category, first: $limit) {
    totalCount
    edges {
      cursor
      node {
        ...ProductSummary
        inventory { inStock warehouseCode }
      }
    }
  }
}

fragment ProductSummary on Product {
  id
  slug
  title
  price(currency: $currency) { amount formatted }
}`,
    vars: JSON.stringify({ category: 'hardware', limit: 12, currency: 'USD' }, null, 2),
  },
  mutation: {
    opName: 'CreateCheckoutSession',
    query: `mutation CreateCheckoutSession($input: CheckoutInput!) {
  createCheckout(input: $input) {
    checkoutId
    checkoutUrl
    expiresAt
    errors { field message }
  }
}`,
    vars: JSON.stringify(
      { input: { sku: 'PT-PRO-01', quantity: 2, promoCode: 'LOCALFIRST' } },
      null,
      2,
    ),
  },
  sdl: {
    opName: '',
    query: `"""Primary user account entity"""
type User {
  id: ID!
  email: String!
  role: Role!
  posts(limit: Int = 10): [Post!]!
}

enum Role {
  ADMIN
  EDITOR
  VIEWER
}

interface Node {
  id: ID!
}

type Post implements Node {
  id: ID!
  title: String!
  tags: [String!]!
  publishedAt: String
}`,
    vars: '{}',
  },
  introspection: {
    opName: 'IntrospectionTypes',
    query: `query IntrospectionTypes {
  __schema {
    queryType { name }
    mutationType { name }
    types { kind name description }
  }
}`,
    vars: '{}',
  },
}

interface CopyBundle {
  presetsTitle: string
  presetsEyebrow: string
  presetNames: Record<PresetKey, string>
  inputTitle: string
  inputEyebrow: string
  formatBtn: string
  minifyBtn: string
  indentLabel: string
  commentsLabel: string
  statOps: string
  statVars: string
  statDepth: string
  statSaved: string
  formattedTitle: string
  minifiedTitle: string
  auditTitle: string
  auditEyebrow: string
  auditClean: string
  httpTitle: string
  httpEyebrow: string
  endpointLabel: string
  opNameLabel: string
  varsLabel: string
  payloadJsonLabel: string
  curlLabel: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsTitle: 'GraphQL Sample Presets',
    presetsEyebrow: 'TEST QUERIES, MUTATIONS, FRAGMENTS & SDL SCHEMAS',
    presetNames: {
      query: 'Product Query + Fragment',
      mutation: 'Checkout Mutation',
      sdl: 'GraphQL SDL Schema',
      introspection: 'Schema Introspection',
    },
    inputTitle: 'GraphQL Document Input',
    inputEyebrow: 'ZERO-DEPENDENCY LEXER · FORMATTER · MINIFIER · STATIC AUDITOR',
    formatBtn: 'Prettify Input',
    minifyBtn: 'Minify Input',
    indentLabel: 'Indent',
    commentsLabel: 'Preserve # Comments',
    statOps: 'Operations / Types',
    statVars: 'Variables',
    statDepth: 'Max Nesting Depth',
    statSaved: 'Minify Savings',
    formattedTitle: 'Formatted GraphQL',
    minifiedTitle: 'Minified Single-Line Payload',
    auditTitle: 'Static Document & Variable Inspector',
    auditEyebrow: 'DETECTS UNDECLARED VARIABLES, UNUSED FRAGMENTS & DEEP QUERIES',
    auditClean: 'No static variable or fragment issues found.',
    httpTitle: 'HTTP POST Payload & cURL Builder',
    httpEyebrow: 'COMBINE QUERY + VARIABLES JSON INTO READY-TO-RUN REQUESTS',
    endpointLabel: 'GraphQL Endpoint URL',
    opNameLabel: 'operationName (Optional)',
    varsLabel: 'Variables JSON',
    payloadJsonLabel: 'HTTP POST Body (application/json)',
    curlLabel: 'cURL Command',
  },
  'zh-CN': {
    presetsTitle: 'GraphQL 示例预设',
    presetsEyebrow: '一键加载查询、变更、Fragment 与 SDL Schema 模板',
    presetNames: {
      query: '带 Fragment 的商品查询',
      mutation: '下单 Mutation',
      sdl: 'GraphQL SDL 类型定义',
      introspection: 'Schema 内省查询',
    },
    inputTitle: 'GraphQL 文档输入',
    inputEyebrow: '纯本地词法解析 · 格式化美化 · 单行压缩 · 静态变量审计',
    formatBtn: '回填美化代码',
    minifyBtn: '回填压缩代码',
    indentLabel: '缩进空格',
    commentsLabel: '保留 # 注释',
    statOps: '操作 / SDL 类型',
    statVars: '声明变量',
    statDepth: '最大嵌套深度',
    statSaved: '压缩体积节省',
    formattedTitle: '美化格式化结果',
    minifiedTitle: '单行压缩输出',
    auditTitle: '文档结构与变量静态审计',
    auditEyebrow: '自动检查未声明变量、未使用变量、未引用 Fragment 及嵌套深度',
    auditClean: '未发现未声明变量或冗余 Fragment 问题。',
    httpTitle: 'HTTP POST JSON 请求体与 cURL 构建器',
    httpEyebrow: '自动合并压缩查询与 Variables JSON，开箱即用',
    endpointLabel: 'GraphQL 接口地址',
    opNameLabel: 'operationName（可选）',
    varsLabel: 'Variables 变量 JSON',
    payloadJsonLabel: 'HTTP POST 请求体 (application/json)',
    curlLabel: 'cURL 测试命令',
  },
  ja: {
    presetsTitle: 'GraphQL サンプルプリセット',
    presetsEyebrow: 'クエリ・ミューテーション・フラグメント・SDL スキーマに対応',
    presetNames: {
      query: 'Fragment 付きクエリ',
      mutation: 'チェックアウト Mutation',
      sdl: 'GraphQL SDL スキーマ',
      introspection: 'イントロスペクション',
    },
    inputTitle: 'GraphQL ドキュメント入力',
    inputEyebrow: 'ローカル字句解析・整形・圧縮・静的変数チェッカー',
    formatBtn: '整形して反映',
    minifyBtn: '圧縮して反映',
    indentLabel: 'インデント',
    commentsLabel: '# コメントを保持',
    statOps: '操作 / SDL 型',
    statVars: '宣言変数',
    statDepth: '最大ネスト深度',
    statSaved: '圧縮削減率',
    formattedTitle: '整形済み GraphQL',
    minifiedTitle: '1行圧縮 (Minified)',
    auditTitle: 'ドキュメント＆変数静的インスペクタ',
    auditEyebrow: '未宣言変数・未使用変数・未使用フラグメント・ネスト深度を検出',
    auditClean: '変数やフラグメントの静的エラーはありません。',
    httpTitle: 'HTTP POST JSON ペイロード＆cURL ビルダー',
    httpEyebrow: 'クエリと Variables JSON を結合して実行用コマンドを即生成',
    endpointLabel: 'GraphQL エンドポイント URL',
    opNameLabel: 'operationName（任意）',
    varsLabel: 'Variables JSON',
    payloadJsonLabel: 'HTTP POST ボディ (application/json)',
    curlLabel: 'cURL コマンド',
  },
}

export function GraphqlFormatterInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [source, setSource] = useState('')
  const [variablesText, setVariablesText] = useState('')
  const [opName, setOpName] = useState('')
  const [endpoint, setEndpoint] = useState('https://api.example.com/graphql')
  const [indentSize, setIndentSize] = useState(2)
  const [keepComments, setKeepComments] = useState(true)

  const analysis = useMemo(() => {
    if (!source.trim()) {
      return { formatted: '', minified: '', audit: null as GraphqlAudit | null, error: '' }
    }
    try {
      const formatted = formatGraphql(source, indentSize, keepComments)
      const minified = minifyGraphql(source)
      const audit = inspectGraphql(source)
      return { formatted, minified, audit, error: '' }
    } catch (err) {
      return {
        formatted: '',
        minified: '',
        audit: null,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [indentSize, keepComments, source])

  const httpPayload = useMemo(() => {
    let parsedVars: unknown = undefined
    let varsErr = ''
    if (variablesText.trim()) {
      try {
        parsedVars = JSON.parse(variablesText)
      } catch {
        varsErr = 'Invalid Variables JSON'
      }
    }
    const bodyObj: Record<string, unknown> = {
      query: analysis.minified || source.trim(),
    }
    if (opName.trim()) bodyObj.operationName = opName.trim()
    if (parsedVars !== undefined) bodyObj.variables = parsedVars

    const jsonStr = JSON.stringify(bodyObj, null, 2)
    const compactJson = JSON.stringify(bodyObj)
    const curl = `curl -X POST '${endpoint.trim() || 'https://api.example.com/graphql'}' \\\n  -H 'Content-Type: application/json' \\\n  -d '${compactJson.replaceAll("'", "'\\''")}'`
    return { jsonStr, curl, varsErr }
  }, [analysis.minified, endpoint, opName, source, variablesText])

  const savedPct = useMemo(() => {
    const rawLen = new TextEncoder().encode(source).length
    const minLen = new TextEncoder().encode(analysis.minified).length
    if (rawLen === 0 || !analysis.minified) return 0
    return Math.max(0, Math.round(((rawLen - minLen) / rawLen) * 100))
  }, [analysis.minified, source])

  const applyPreset = (key: PresetKey) => {
    const p = PRESETS[key]
    setSource(p.query)
    setVariablesText(p.vars)
    setOpName(p.opName)
  }

  return (
    <div className="space-y-4">
      <ToolPanel title={copy.presetsTitle} eyebrow={copy.presetsEyebrow}>
        <div className="flex flex-wrap gap-2">
          {(['query', 'mutation', 'sdl', 'introspection'] as PresetKey[]).map((key) => (
            <ToolButton
              key={key}
              variant="secondary"
              size="sm"
              onClick={() => applyPreset(key)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.presetNames[key]}</span>
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statOps}
          value={
            analysis.audit
              ? analysis.audit.operations.length + analysis.audit.sdlTypes.length
              : 0
          }
          sub={
            analysis.audit?.sdlTypes.length
              ? `${analysis.audit.sdlTypes.length} SDL types`
              : `${analysis.audit?.definedFragments.length ?? 0} fragments`
          }
        />
        <StatTile label={copy.statVars} value={analysis.audit?.declaredVars.length ?? 0} />
        <StatTile label={copy.statDepth} value={analysis.audit?.maxDepth ?? 0} />
        <StatTile label={copy.statSaved} value={`${savedPct}%`} />
      </div>

      <ToolPanel
        title={copy.inputTitle}
        eyebrow={copy.inputEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="primary"
              size="sm"
              disabled={!analysis.formatted}
              onClick={() => setSource(analysis.formatted)}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{copy.formatBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              disabled={!analysis.minified}
              onClick={() => setSource(analysis.minified)}
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>{copy.minifyBtn}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="pt-label">{copy.indentLabel}</span>
            <ToolSelect
              value={String(indentSize)}
              onChange={(e) => setIndentSize(Number(e.target.value))}
              className="py-1 text-xs"
            >
              <option value="2">2 spaces</option>
              <option value="4">4 spaces</option>
            </ToolSelect>
          </div>
          <ToolToggle
            checked={keepComments}
            onChange={setKeepComments}
            label={copy.commentsLabel}
          />
        </div>

        <ToolTextarea
          rows={11}
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder={PRESETS.query.query}
          className="pt-mono text-xs leading-relaxed"
          spellCheck={false}
        />

        {analysis.error && (
          <div className="mt-3 rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {analysis.error}
          </div>
        )}
      </ToolPanel>

      {analysis.audit && (
        <>
          <ToolPanel title={copy.auditTitle} eyebrow={copy.auditEyebrow}>
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {analysis.audit.operations.map((op, i) => (
                  <ToolBadge key={`op-${i}`} tone="accent">
                    <Braces className="h-3 w-3" />
                    {op.kind} {op.name}
                  </ToolBadge>
                ))}
                {analysis.audit.sdlTypes.map((st, i) => (
                  <ToolBadge key={`sdl-${i}`} tone="accent2">
                    {st}
                  </ToolBadge>
                ))}
                {analysis.audit.declaredVars.map((v) => (
                  <ToolBadge key={v} tone="neutral">
                    {v}
                  </ToolBadge>
                ))}
                {analysis.audit.definedFragments.map((f) => (
                  <ToolBadge key={f} tone="neutral">
                    fragment {f}
                  </ToolBadge>
                ))}
              </div>

              {analysis.audit.undeclaredVars.length === 0 &&
              analysis.audit.unusedVars.length === 0 &&
              analysis.audit.unusedFragments.length === 0 ? (
                <div className="flex items-center gap-2 text-[var(--pt-success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{copy.auditClean}</span>
                </div>
              ) : (
                <ul className="space-y-1">
                  {analysis.audit.undeclaredVars.map((v) => (
                    <li key={v} className="flex items-center gap-2 text-[var(--pt-danger)]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Undeclared variable used: {v}</span>
                    </li>
                  ))}
                  {analysis.audit.unusedVars.map((v) => (
                    <li key={v} className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Declared variable never referenced: {v}</span>
                    </li>
                  ))}
                  {analysis.audit.unusedFragments.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Defined fragment never spread (...{f}): {f}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </ToolPanel>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel title={copy.formattedTitle}>
              <CodeOutput value={analysis.formatted} />
            </ToolPanel>

            <ToolPanel title={copy.minifiedTitle}>
              <CodeOutput value={analysis.minified} />
            </ToolPanel>
          </div>

          <ToolPanel title={copy.httpTitle} eyebrow={copy.httpEyebrow}>
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.endpointLabel}>
                <ToolInput value={endpoint} onChange={(e) => setEndpoint(e.target.value)} />
              </ToolField>
              <ToolField label={copy.opNameLabel}>
                <ToolInput
                  value={opName}
                  onChange={(e) => setOpName(e.target.value)}
                  placeholder={PRESETS.query.opName}
                />
              </ToolField>
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <ToolField label={copy.varsLabel}>
                <ToolTextarea
                  rows={5}
                  value={variablesText}
                  onChange={(e) => setVariablesText(e.target.value)}
                  placeholder={PRESETS.query.vars}
                  className="pt-mono text-xs"
                  spellCheck={false}
                />
                {httpPayload.varsErr && (
                  <p className="text-xs text-[var(--pt-danger)]">{httpPayload.varsErr}</p>
                )}
              </ToolField>

              <ToolField label={copy.payloadJsonLabel}>
                <CodeOutput value={httpPayload.jsonStr} />
              </ToolField>
            </div>

            <div className="mt-3">
              <ToolField label={copy.curlLabel}>
                <CodeOutput value={httpPayload.curl} />
              </ToolField>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
