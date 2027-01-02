import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_SQL = `with active_orders as (select o.id, o.user_id, o.total_cents, o.created_at from orders o where o.status = 'paid' and o.created_at >= '2026-01-01') select u.id, u.email, count(a.id) as order_count, sum(a.total_cents) / 100.0 as revenue from users u left join active_orders a on a.user_id = u.id where u.deleted_at is null group by u.id, u.email having count(a.id) > 0 order by revenue desc limit 25;`

const MAJOR_CLAUSES = [
  'SELECT',
  'FROM',
  'WHERE',
  'GROUP BY',
  'ORDER BY',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'UNION ALL',
  'UNION',
  'INTERSECT',
  'EXCEPT',
  'LEFT OUTER JOIN',
  'RIGHT OUTER JOIN',
  'FULL OUTER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'INNER JOIN',
  'CROSS JOIN',
  'JOIN',
  'ON',
  'SET',
  'VALUES',
  'INSERT INTO',
  'UPDATE',
  'DELETE FROM',
  'RETURNING',
  'WITH',
]

const SUB_CLAUSES = ['AND', 'OR', 'WHEN', 'ELSE', 'END']

const SQL_KEYWORDS = new Set([
  'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS', 'ON',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'GROUP', 'BY', 'ORDER', 'ASC',
  'DESC', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'ALL', 'INTERSECT', 'EXCEPT', 'INSERT', 'INTO',
  'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'VIEW',
  'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'DEFAULT', 'UNIQUE', 'CHECK', 'CASE', 'WHEN',
  'THEN', 'ELSE', 'END', 'WITH', 'RECURSIVE', 'RETURNING', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE',
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'CAST', 'TRUE', 'FALSE',
])

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    modeLabel: string
    modePretty: string
    modeMinify: string
    caseLabel: string
    caseUpper: string
    caseLower: string
    caseKeep: string
    indentLabel: string
    sampleBtn: string
    clearBtn: string
    inputLabel: string
    outputLabel: string
    origBytes: string
    outBytes: string
    linesStat: string
  }
> = {
  en: {
    eyebrow: 'SQL Beautifier',
    title: 'SQL Formatter & Minifier',
    modeLabel: 'Mode',
    modePretty: 'Format (Pretty)',
    modeMinify: 'Minify (Single Line)',
    caseLabel: 'Keyword Case',
    caseUpper: 'UPPERCASE',
    caseLower: 'lowercase',
    caseKeep: 'Preserve Original',
    indentLabel: 'Indent',
    sampleBtn: 'Sample Query',
    clearBtn: 'Clear',
    inputLabel: 'Raw SQL Input',
    outputLabel: 'Formatted SQL Output',
    origBytes: 'Input Size',
    outBytes: 'Output Size',
    linesStat: 'Output Lines',
  },
  'zh-CN': {
    eyebrow: 'SQL 格式化',
    title: 'SQL 美化与压缩工具',
    modeLabel: '处理模式',
    modePretty: '美化排版',
    modeMinify: '单行压缩',
    caseLabel: '关键字大小写',
    caseUpper: '全部大写 (SELECT)',
    caseLower: '全部小写 (select)',
    caseKeep: '保留原样',
    indentLabel: '缩进空格',
    sampleBtn: '示例查询',
    clearBtn: '清空',
    inputLabel: '原始 SQL',
    outputLabel: '格式化结果',
    origBytes: '输入体积',
    outBytes: '输出体积',
    linesStat: '输出行数',
  },
  ja: {
    eyebrow: 'SQL 整形',
    title: 'SQL フォーマッタ・圧縮',
    modeLabel: 'モード',
    modePretty: '整形（プリティ）',
    modeMinify: '圧縮（1行）',
    caseLabel: 'キーワード表記',
    caseUpper: '大文字 (SELECT)',
    caseLower: '小文字 (select)',
    caseKeep: 'そのまま維持',
    indentLabel: 'インデント',
    sampleBtn: 'サンプルSQL',
    clearBtn: 'クリア',
    inputLabel: 'SQL 入力',
    outputLabel: '整形後の SQL',
    origBytes: '入力サイズ',
    outBytes: '出力サイズ',
    linesStat: '出力行数',
  },
}

const SQL_FUNCTIONS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'CAST'])

const THREE_CHAR_OPS = new Set(['->>', '<=>', '#>>', '!~*'])
const TWO_CHAR_OPS = new Set([
  '>=', '<=', '<>', '!=', '||', '::', '->', '@>', '<@', '#>', ':=', '&&', '~*', '!~', '?&', '?|',
])

const SCI_NUM_RE = /(?:\d+(?:\.\d*)?|\.\d+)[eE][+-]?\d+(?![\p{L}\p{N}_])/yu
const WORD_RE = /[\p{L}\p{M}\p{N}_.$]+/yu

function isFunctionNameToken(tok: SqlToken | null): boolean {
  if (!tok || tok.type !== 'word') return false
  const upper = tok.value.toUpperCase()
  return !SQL_KEYWORDS.has(upper) || SQL_FUNCTIONS.has(upper)
}

interface SqlToken {
  type: 'word' | 'string' | 'comment' | 'symbol' | 'paren' | 'comma' | 'semicolon'
  value: string
}

function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = []
  let i = 0
  while (i < sql.length) {
    const ch = sql[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    if (ch === '-' && sql[i + 1] === '-') {
      let j = i + 2
      while (j < sql.length && sql[j] !== '\n') j++
      tokens.push({ type: 'comment', value: sql.slice(i, j) })
      i = j
      continue
    }
    if (ch === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2)
      const j = end === -1 ? sql.length : end + 2
      tokens.push({ type: 'comment', value: sql.slice(i, j) })
      i = j
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      let j = i + 1
      while (j < sql.length) {
        if (sql[j] === quote) {
          if (sql[j + 1] === quote) {
            j += 2
            continue
          }
          j++
          break
        }
        j++
      }
      tokens.push({ type: 'string', value: sql.slice(i, j) })
      i = j
      continue
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch })
      i++
      continue
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' })
      i++
      continue
    }
    if (ch === ';') {
      tokens.push({ type: 'semicolon', value: ';' })
      i++
      continue
    }
    SCI_NUM_RE.lastIndex = i
    const numMatch = SCI_NUM_RE.exec(sql)
    if (numMatch) {
      tokens.push({ type: 'word', value: numMatch[0] })
      i = SCI_NUM_RE.lastIndex
      continue
    }
    WORD_RE.lastIndex = i
    const wordMatch = WORD_RE.exec(sql)
    if (wordMatch) {
      tokens.push({ type: 'word', value: wordMatch[0] })
      i = WORD_RE.lastIndex
      continue
    }
    const three = sql.slice(i, i + 3)
    if (THREE_CHAR_OPS.has(three)) {
      tokens.push({ type: 'symbol', value: three })
      i += 3
      continue
    }
    const two = sql.slice(i, i + 2)
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'symbol', value: two })
      i += 2
      continue
    }
    const cp = String.fromCodePoint(sql.codePointAt(i)!)
    tokens.push({ type: 'symbol', value: cp })
    i += cp.length
  }
  return tokens
}

function formatSql(
  sql: string,
  mode: 'pretty' | 'minify',
  kwCase: 'upper' | 'lower' | 'keep',
  indentSize: number,
): string {
  const rawTokens = tokenizeSql(sql)
  if (rawTokens.length === 0) return ''

  const formatWord = (w: string) => {
    const up = w.toUpperCase()
    if (!SQL_KEYWORDS.has(up)) return w
    if (kwCase === 'upper') return up
    if (kwCase === 'lower') return up.toLowerCase()
    return w
  }

  if (mode === 'minify') {
    const parts: string[] = []
    let prevTok: SqlToken | null = null
    for (const tok of rawTokens) {
      if (tok.type === 'comment') continue
      const val = tok.type === 'word' ? formatWord(tok.value) : tok.value
      const noSpace =
        !prevTok ||
        tok.type === 'comma' ||
        tok.type === 'semicolon' ||
        (tok.type === 'paren' && tok.value === ')') ||
        (prevTok.type === 'paren' && prevTok.value === '(') ||
        (tok.type === 'paren' && tok.value === '(' && isFunctionNameToken(prevTok))
      parts.push(noSpace ? val : ' ' + val)
      prevTok = tok
    }
    return parts.join('').trim()
  }

  const indentUnit = ' '.repeat(indentSize)
  let out = ''
  let depth = 0
  let inSelectList = false
  const parenStack: Array<{ isSubquery: boolean; prevInSelectList: boolean }> = []
  let prevNonCommentTok: SqlToken | null = null

  const nl = (extra = 0) => '\n' + indentUnit.repeat(Math.max(0, depth + extra))

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i]
    if (tok.type === 'comment') {
      out += (out ? nl() : '') + tok.value + nl()
      continue
    }

    if (tok.type === 'word') {
      const upper1 = tok.value.toUpperCase()
      const upper2 =
        rawTokens[i + 1]?.type === 'word'
          ? `${upper1} ${rawTokens[i + 1].value.toUpperCase()}`
          : ''
      const upper3 =
        rawTokens[i + 1]?.type === 'word' && rawTokens[i + 2]?.type === 'word'
          ? `${upper2} ${rawTokens[i + 2].value.toUpperCase()}`
          : ''

      const matched3 = MAJOR_CLAUSES.includes(upper3)
      const matched2 = !matched3 && MAJOR_CLAUSES.includes(upper2)
      const matched1 = !matched3 && !matched2 && MAJOR_CLAUSES.includes(upper1)

      if (matched3 || matched2 || matched1) {
        const count = matched3 ? 3 : matched2 ? 2 : 1
        const phrase = rawTokens
          .slice(i, i + count)
          .map((t) => formatWord(t.value))
          .join(' ')
        const phraseUpper = matched3 ? upper3 : matched2 ? upper2 : upper1
        if (phraseUpper === 'SELECT') inSelectList = true
        else inSelectList = false

        if (out.trim().length > 0 && !out.endsWith('(') && !out.endsWith('\n')) {
          out = out.trimEnd() + nl()
        }
        out += phrase
        if (phraseUpper === 'SELECT') {
          out += nl(1)
        } else {
          out += ' '
        }
        i += count - 1
        prevNonCommentTok = rawTokens[i]
        continue
      }

      if (SUB_CLAUSES.includes(upper1)) {
        out = out.trimEnd() + nl(1) + formatWord(tok.value) + ' '
        prevNonCommentTok = tok
        continue
      }

      const w = formatWord(tok.value)
      if (out.length > 0 && !/[\s(]$/.test(out)) out += ' '
      out += w
      prevNonCommentTok = tok
      continue
    }

    if (tok.type === 'comma') {
      const inNonSubqueryParen =
        parenStack.length > 0 && !parenStack[parenStack.length - 1].isSubquery
      if (inSelectList && !inNonSubqueryParen) {
        out = out.trimEnd() + ',' + nl(1)
      } else {
        out = out.trimEnd() + ', '
      }
      prevNonCommentTok = tok
      continue
    }

    if (tok.type === 'paren') {
      if (tok.value === '(') {
        const nextWord = rawTokens[i + 1]?.type === 'word' ? rawTokens[i + 1].value.toUpperCase() : ''
        const isSubquery = nextWord === 'SELECT' || nextWord === 'WITH'
        const isFuncCall = !isSubquery && isFunctionNameToken(prevNonCommentTok)
        if (!isFuncCall && out.length > 0 && !/[\s(]$/.test(out)) {
          out += ' '
        }
        parenStack.push({ isSubquery, prevInSelectList: inSelectList })
        if (isSubquery) {
          depth++
          out += '(' + nl()
        } else {
          out += '('
        }
      } else {
        const frame = parenStack.pop()
        if (frame) {
          inSelectList = frame.prevInSelectList
        }
        if (frame?.isSubquery) {
          depth = Math.max(0, depth - 1)
          out = out.trimEnd() + nl() + ')'
        } else {
          out = out.trimEnd() + ')'
        }
      }
      prevNonCommentTok = tok
      continue
    }

    if (tok.type === 'semicolon') {
      inSelectList = false
      out = out.trimEnd() + ';\n\n'
      prevNonCommentTok = tok
      continue
    }

    if (tok.type === 'string' || tok.type === 'symbol') {
      if (out.length > 0 && !/[\s(]$/.test(out)) out += ' '
      out += tok.value
      prevNonCommentTok = tok
    }
  }

  return out.replace(/[ \t]+\n/g, '\n').trim()
}

export function SqlFormatterTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  useRelayedText('sql-formatter-dialect', setInput)
  const [mode, setMode] = useState<'pretty' | 'minify'>('pretty')
  const [kwCase, setKwCase] = useState<'upper' | 'lower' | 'keep'>('upper')
  const [indent, setIndent] = useState(2)

  const output = useMemo(() => formatSql(input, mode, kwCase, indent), [input, mode, kwCase, indent])

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton size="sm" variant="secondary" onClick={() => setInput(SAMPLE_SQL)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToolField label={copy.modeLabel}>
            <ToolSelect value={mode} onChange={(e) => setMode(e.target.value as 'pretty' | 'minify')}>
              <option value="pretty">{copy.modePretty}</option>
              <option value="minify">{copy.modeMinify}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.caseLabel}>
            <ToolSelect
              value={kwCase}
              onChange={(e) => setKwCase(e.target.value as 'upper' | 'lower' | 'keep')}
            >
              <option value="upper">{copy.caseUpper}</option>
              <option value="lower">{copy.caseLower}</option>
              <option value="keep">{copy.caseKeep}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.indentLabel}>
            <ToolSelect
              value={indent}
              disabled={mode === 'minify'}
              onChange={(e) => setIndent(Number(e.target.value))}
            >
              <option value={2}>2 Spaces</option>
              <option value={4}>4 Spaces</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label={copy.origBytes} value={`${new TextEncoder().encode(input).length} B`} />
          <StatTile label={copy.outBytes} value={`${new TextEncoder().encode(output).length} B`} />
          <StatTile label={copy.linesStat} value={output ? String(output.split('\n').length) : '0'} />
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel} className="lg:min-h-0">
            <ToolTextarea
              rows={12}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_SQL}
              className="lg:flex-1 lg:min-h-[340px] lg:resize-none"
            />
          </ToolField>
          <ToolField label={copy.outputLabel} className="lg:min-h-0">
            <CodeOutput
              value={output}
              className="min-h-[280px] overflow-y-auto lg:flex-1 lg:min-h-[340px] lg:max-h-[calc(100svh-24rem)]"
            />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
