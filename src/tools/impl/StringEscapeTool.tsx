import { ArrowLeftRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type EscapeLang = 'json' | 'js' | 'sql' | 'regex' | 'csv' | 'shell' | 'xml'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    escapeTab: string
    unescapeTab: string
    swap: string
    langLabel: string
    inputLabel: string
    outputLabel: string
    sampleBtn: string
    clearBtn: string
    langs: Record<EscapeLang, string>
  }
> = {
  en: {
    eyebrow: 'String Escaper',
    title: 'Multi-Language String Escape & Unescape',
    escapeTab: 'Escape',
    unescapeTab: 'Unescape',
    swap: 'Swap',
    langLabel: 'Target Syntax',
    inputLabel: 'Source Text',
    outputLabel: 'Transformed Output',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    langs: {
      json: 'JSON String',
      js: 'JavaScript / TypeScript',
      sql: 'SQL Single-Quoted Literal',
      regex: 'Regular Expression Literal',
      csv: 'CSV Cell (RFC 4180)',
      shell: 'POSIX Shell / Bash Single-Quote',
      xml: 'XML Attribute / Text',
    },
  },
  'zh-CN': {
    eyebrow: '字符串转义',
    title: '多语言字符串转义与反转义',
    escapeTab: '转义 (Escape)',
    unescapeTab: '反转义 (Unescape)',
    swap: '互换方向',
    langLabel: '目标语法',
    inputLabel: '输入内容',
    outputLabel: '转换结果',
    sampleBtn: '示例',
    clearBtn: '清空',
    langs: {
      json: 'JSON 字符串',
      js: 'JavaScript / TypeScript',
      sql: 'SQL 单引号字符串',
      regex: '正则表达式 (RegExp)',
      csv: 'CSV 单元格 (RFC 4180)',
      shell: 'Bash / POSIX Shell 引号安全转义',
      xml: 'XML 文本与属性',
    },
  },
  ja: {
    eyebrow: '文字列エスケープ',
    title: '多言語 文字列エスケープ / アンエスケープ',
    escapeTab: 'エスケープ',
    unescapeTab: 'アンエスケープ',
    swap: '入替',
    langLabel: '対象構文',
    inputLabel: '入力',
    outputLabel: '出力',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    langs: {
      json: 'JSON 文字列',
      js: 'JavaScript / TypeScript',
      sql: 'SQL シングルクォート文字列',
      regex: '正規表現リテラル (RegExp)',
      csv: 'CSV セル (RFC 4180)',
      shell: 'Bash / POSIX Shell クォート',
      xml: 'XML テキスト・属性',
    },
  },
}

function escapeString(input: string, lang: EscapeLang): string {
  switch (lang) {
    case 'json':
      return JSON.stringify(input).slice(1, -1)
    case 'js':
      return input
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '\\"')
        .replace(/`/g, '\\`')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\t/g, '\\t')
    case 'sql':
      return `'${input.replace(/'/g, "''")}'`
    case 'regex':
      return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    case 'csv':
      return /[",\r\n]/.test(input) ? `"${input.replace(/"/g, '""')}"` : input
    case 'shell':
      return `'${input.replace(/'/g, "'\\''")}'`
    case 'xml':
      return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
  }
}

function hasUnescapedClosingQuote(s: string, quote: string): boolean {
  if (s.length < 2 || !s.startsWith(quote) || !s.endsWith(quote)) return false
  let backslashes = 0
  for (let i = s.length - 2; i >= 1 && s[i] === '\\'; i--) backslashes++
  return backslashes % 2 === 0
}

function unescapeString(input: string, lang: EscapeLang): string {
  switch (lang) {
    case 'json':
    case 'js': {
      const trimmed =
        hasUnescapedClosingQuote(input, '"') ||
        hasUnescapedClosingQuote(input, "'") ||
        (lang === 'js' && hasUnescapedClosingQuote(input, '`'))
          ? input.slice(1, -1)
          : input
      return trimmed.replace(
        /\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[nrtbfv'"`\\/])/g,
        (match, seq: string) => {
          switch (seq) {
            case 'n':
              return '\n'
            case 'r':
              return '\r'
            case 't':
              return '\t'
            case 'b':
              return '\b'
            case 'f':
              return '\f'
            case 'v':
              return '\v'
            case "'":
              return "'"
            case '"':
              return '"'
            case '`':
              return '`'
            case '\\':
              return '\\'
            case '/':
              return '/'
            default:
              if (seq.startsWith('u{')) {
                const cp = parseInt(seq.slice(2, -1), 16)
                return cp <= 0x10ffff ? String.fromCodePoint(cp) : match
              }
              return String.fromCharCode(parseInt(seq.slice(1), 16))
          }
        },
      )
    }
    case 'sql': {
      const inner = input.startsWith("'") && input.endsWith("'") ? input.slice(1, -1) : input
      return inner.replace(/''/g, "'")
    }
    case 'regex':
      return input.replace(/\\([.*+?^${}()|[\]\\])/g, '$1')
    case 'csv': {
      const inner = input.startsWith('"') && input.endsWith('"') ? input.slice(1, -1) : input
      return inner.replace(/""/g, '"')
    }
    case 'shell': {
      const inner = input.startsWith("'") && input.endsWith("'") ? input.slice(1, -1) : input
      return inner.replace(/'\\''/g, "'")
    }
    case 'xml':
      return input
        .replace(/&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&gt;/g, '>')
        .replace(/&lt;/g, '<')
        .replace(/&amp;/g, '&')
  }
}

const SAMPLE_TEXT = `Line 1: Hello "PaneTool" & O'Reilly
Path: C:\\Users\\demo\\file (v1.2).json
Price: $19.99 * 2`

export function StringEscapeTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<'escape' | 'unescape'>('escape')
  const [lang, setLang] = useState<EscapeLang>('json')
  const [input, setInput] = useState('')

  const output = useMemo(
    () =>
      !input ? '' : mode === 'escape' ? escapeString(input, lang) : unescapeString(input, lang),
    [input, lang, mode],
  )

  const handleSwap = () => {
    setInput(output)
    setMode((m) => (m === 'escape' ? 'unescape' : 'escape'))
  }

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={mode === 'escape' ? 'primary' : 'ghost'}
              onClick={() => setMode('escape')}
            >
              {copy.escapeTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={mode === 'unescape' ? 'primary' : 'ghost'}
              onClick={() => setMode('unescape')}
            >
              {copy.unescapeTab}
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{copy.swap}</span>
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput(SAMPLE_TEXT)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 max-w-sm">
          <ToolField label={copy.langLabel}>
            <ToolSelect value={lang} onChange={(e) => setLang(e.target.value as EscapeLang)}>
              {(Object.keys(copy.langs) as EscapeLang[]).map((k) => (
                <option key={k} value={k}>
                  {copy.langs[k]}
                </option>
              ))}
            </ToolSelect>
          </ToolField>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel} className="lg:min-h-0">
            <ToolTextarea
              rows={9}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_TEXT}
              className="lg:flex-1 lg:min-h-[360px] lg:resize-none"
            />
          </ToolField>
          <ToolField label={copy.outputLabel} className="lg:min-h-0">
            <CodeOutput
              value={output}
              className="min-h-[212px] lg:flex-1 lg:min-h-[360px] lg:max-h-[calc(100svh-22rem)] lg:overflow-y-auto"
            />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
