import { dump as yamlDump, load as yamlLoad } from 'js-yaml'
import { ArrowLeftRight, FileCode2, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type DataFormat = 'toml' | 'json' | 'yaml'

function stripInlineComment(line: string): string {
  let inSingle = false
  let inDouble = false
  let escaped = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (inDouble && ch === '\\') {
      escaped = true
      continue
    }
    if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i)
  }
  return line
}

function splitTopLevel(input: string, sep: string): string[] {
  const parts: string[] = []
  let cur = ''
  let depthBracket = 0
  let depthBrace = 0
  let inSingle = false
  let inDouble = false
  let escaped = false

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (escaped) {
      cur += ch
      escaped = false
      continue
    }
    if (inDouble && ch === '\\') {
      cur += ch
      escaped = true
      continue
    }
    if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (!inSingle && !inDouble) {
      if (ch === '[') depthBracket++
      else if (ch === ']') depthBracket--
      else if (ch === '{') depthBrace++
      else if (ch === '}') depthBrace--
      else if (ch === sep && depthBracket === 0 && depthBrace === 0) {
        parts.push(cur.trim())
        cur = ''
        continue
      }
    }
    cur += ch
  }
  if (cur.trim() !== '') parts.push(cur.trim())
  return parts
}

function parseKeyPath(raw: string): string[] {
  const segments: string[] = []
  let cur = ''
  let quote: '"' | "'" | null = null
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (quote) {
      if (ch === quote) quote = null
      else cur += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '.') {
      segments.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.trim() !== '') segments.push(cur.trim())
  return segments
}

function parseTomlValue(raw: string): unknown {
  const v = raw.trim()
  if (v === 'true') return true
  if (v === 'false') return false
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    if (v.startsWith("'")) return v.slice(1, -1)
    try {
      return JSON.parse(v)
    } catch {
      return v.slice(1, -1)
    }
  }
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1).trim()
    if (!inner) return []
    return splitTopLevel(inner, ',').map(parseTomlValue)
  }
  if (v.startsWith('{') && v.endsWith('}')) {
    const inner = v.slice(1, -1).trim()
    const obj: Record<string, unknown> = {}
    if (!inner) return obj
    for (const pair of splitTopLevel(inner, ',')) {
      const eq = pair.indexOf('=')
      if (eq === -1) throw new Error(`Invalid inline table entry: ${pair}`)
      const key = parseKeyPath(pair.slice(0, eq).trim()).join('.')
      obj[key] = parseTomlValue(pair.slice(eq + 1))
    }
    return obj
  }
  if (/^[+-]?\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d[\d_]*)?$/.test(v)) {
    return Number(v.replace(/_/g, ''))
  }
  if (/^0x[0-9a-fA-F_]+$/.test(v)) return parseInt(v.replace(/_/g, ''), 16)
  if (/^0o[0-7_]+$/.test(v)) return parseInt(v.slice(2).replace(/_/g, ''), 8)
  if (/^0b[01_]+$/.test(v)) return parseInt(v.slice(2).replace(/_/g, ''), 2)
  // ISO Date/Time strings preserved cleanly as string
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v
  throw new Error(`Unsupported TOML value: ${v}`)
}

function parseToml(source: string): Record<string, unknown> {
  const root: Record<string, unknown> = {}
  let current: Record<string, unknown> = root
  const rawLines = source.split(/\r?\n/)

  let i = 0
  while (i < rawLines.length) {
    let line = stripInlineComment(rawLines[i]).trim()
    i++
    if (!line) continue

    // Array of tables [[a.b]]
    if (line.startsWith('[[') && line.endsWith(']]')) {
      const keys = parseKeyPath(line.slice(2, -2).trim())
      let cursor: Record<string, unknown> = root
      for (let k = 0; k < keys.length - 1; k++) {
        const seg = keys[k]
        const next = cursor[seg]
        if (Array.isArray(next)) {
          cursor = next[next.length - 1] as Record<string, unknown>
        } else {
          if (!next || typeof next !== 'object') cursor[seg] = {}
          cursor = cursor[seg] as Record<string, unknown>
        }
      }
      const last = keys[keys.length - 1]
      if (!Array.isArray(cursor[last])) cursor[last] = []
      const item: Record<string, unknown> = {}
      ;(cursor[last] as unknown[]).push(item)
      current = item
      continue
    }

    // Table header [a.b]
    if (line.startsWith('[') && line.endsWith(']')) {
      const keys = parseKeyPath(line.slice(1, -1).trim())
      let cursor: Record<string, unknown> = root
      for (const seg of keys) {
        const next = cursor[seg]
        if (Array.isArray(next)) {
          cursor = next[next.length - 1] as Record<string, unknown>
        } else {
          if (!next || typeof next !== 'object') cursor[seg] = {}
          cursor = cursor[seg] as Record<string, unknown>
        }
      }
      current = cursor
      continue
    }

    // Key = value (join multi-line arrays / triple-quoted strings)
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) {
      throw new Error(`Line ${i}: Expected key = value, got "${line}"`)
    }
    const keyPart = line.slice(0, eqIdx).trim()
    let valPart = line.slice(eqIdx + 1).trim()

    // Multiline array support
    if (valPart.startsWith('[') && !valPart.endsWith(']')) {
      let depth = (valPart.match(/\[/g) || []).length - (valPart.match(/\]/g) || []).length
      while (depth > 0 && i < rawLines.length) {
        const nextLine = stripInlineComment(rawLines[i]).trim()
        i++
        if (!nextLine) continue
        valPart += ' ' + nextLine
        depth += (nextLine.match(/\[/g) || []).length - (nextLine.match(/\]/g) || []).length
      }
    }

    const keys = parseKeyPath(keyPart)
    let cursor = current
    for (let k = 0; k < keys.length - 1; k++) {
      const seg = keys[k]
      if (!cursor[seg] || typeof cursor[seg] !== 'object') cursor[seg] = {}
      cursor = cursor[seg] as Record<string, unknown>
    }
    cursor[keys[keys.length - 1]] = parseTomlValue(valPart)
  }

  return root
}

function formatTomlKey(key: string): string {
  return /^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(key)
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function formatTomlPrimitive(v: unknown): string {
  if (typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (v === null || v === undefined) return '""'
  if (Array.isArray(v)) {
    return `[${v.map(formatTomlPrimitive).join(', ')}]`
  }
  if (isPlainObject(v)) {
    const entries = Object.entries(v).map(
      ([k, val]) => `${formatTomlKey(k)} = ${formatTomlPrimitive(val)}`,
    )
    return `{ ${entries.join(', ')} }`
  }
  return JSON.stringify(String(v))
}

function stringifyToml(obj: Record<string, unknown>, prefix: string[] = []): string {
  const scalars: string[] = []
  const sections: string[] = []

  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v) && v.length > 0 && v.every(isPlainObject)) {
      const fullPath = [...prefix, k].map(formatTomlKey).join('.')
      for (const item of v) {
        sections.push(`[[${fullPath}]]\n${stringifyToml(item, [...prefix, k])}`)
      }
    } else if (isPlainObject(v)) {
      const fullPath = [...prefix, k].map(formatTomlKey).join('.')
      sections.push(`[${fullPath}]\n${stringifyToml(v, [...prefix, k])}`)
    } else {
      scalars.push(`${formatTomlKey(k)} = ${formatTomlPrimitive(v)}`)
    }
  }

  const out: string[] = []
  if (scalars.length > 0) out.push(scalars.join('\n'))
  if (sections.length > 0) out.push(sections.join('\n\n'))
  return out.join('\n\n')
}

function countKeys(v: unknown): number {
  if (Array.isArray(v)) return v.reduce((acc, item) => acc + countKeys(item), 0)
  if (isPlainObject(v)) {
    return Object.values(v).reduce<number>((acc, item) => acc + 1 + countKeys(item), 0)
  }
  return 0
}

const SAMPLE_TOML = `# Cargo / App Configuration Example
[package]
name = "panetool-cli"
version = "1.8.0"
edition = "2024"
publish = true

[server]
host = "127.0.0.1"
port = 5541
http2 = true
allowed_origins = ["https://panetool.com", "http://localhost:5539"]

[[plugins]]
name = "compression"
enabled = true
level = 6

[[plugins]]
name = "rate-limit"
enabled = true
requests_per_sec = 120`

const SAMPLE_PARSED = parseToml(SAMPLE_TOML)
const SAMPLE_BY_FORMAT: Record<DataFormat, string> = {
  toml: SAMPLE_TOML,
  json: JSON.stringify(SAMPLE_PARSED, null, 2),
  yaml: yamlDump(SAMPLE_PARSED, { indent: 2, lineWidth: 100 }),
}

const COPY: Record<
  LocaleId,
  {
    sourceFormat: string
    targetFormat: string
    swapBtn: string
    sampleBtn: string
    clearBtn: string
    inputTitle: string
    outputTitle: string
    statStatus: string
    statKeys: string
    statInLines: string
    statOutLines: string
    valid: string
    invalid: string
  }
> = {
  en: {
    sourceFormat: 'Input Format',
    targetFormat: 'Output Format',
    swapBtn: 'Swap Input ↔ Output',
    sampleBtn: 'Load Cargo.toml Sample',
    clearBtn: 'Clear',
    inputTitle: 'Source Config',
    outputTitle: 'Converted Output',
    statStatus: 'Parser Status',
    statKeys: 'Total Keys',
    statInLines: 'Input Lines',
    statOutLines: 'Output Lines',
    valid: 'Valid',
    invalid: 'Syntax Error',
  },
  'zh-CN': {
    sourceFormat: '输入格式',
    targetFormat: '输出格式',
    swapBtn: '互换输入与输出',
    sampleBtn: '载入 Cargo.toml 示例',
    clearBtn: '清空',
    inputTitle: '源配置文件',
    outputTitle: '转换结果输出',
    statStatus: '解析状态',
    statKeys: '配置键总数',
    statInLines: '输入行数',
    statOutLines: '输出行数',
    valid: '语法有效',
    invalid: '解析失败',
  },
  ja: {
    sourceFormat: '入力形式',
    targetFormat: '出力形式',
    swapBtn: '入出力を入れ替え',
    sampleBtn: 'Cargo.toml サンプル',
    clearBtn: 'クリア',
    inputTitle: '入力設定',
    outputTitle: '変換出力',
    statStatus: '構文チェック',
    statKeys: 'キー総数',
    statInLines: '入力行数',
    statOutLines: '出力行数',
    valid: '正常',
    invalid: '構文エラー',
  },
}

export function TomlConverterTool() {
  const copy = useLocalizedCopy(COPY)
  const [fromFmt, setFromFmt] = useState<DataFormat>('toml')
  const [toFmt, setToFmt] = useState<DataFormat>('json')
  const [input, setInput] = useState('')

  const result = useMemo(() => {
    if (!input.trim()) {
      return { output: '', error: null as string | null, keys: 0 }
    }
    try {
      let parsed: unknown
      if (fromFmt === 'toml') parsed = parseToml(input)
      else if (fromFmt === 'json') parsed = JSON.parse(input)
      else parsed = yamlLoad(input)

      let output = ''
      if (toFmt === 'json') {
        output = JSON.stringify(parsed, null, 2)
      } else if (toFmt === 'yaml') {
        output = yamlDump(parsed, { indent: 2, lineWidth: 100 })
      } else {
        if (!isPlainObject(parsed)) {
          throw new Error('Top-level TOML document must be a key-value table object')
        }
        output = stringifyToml(parsed)
      }

      return { output, error: null as string | null, keys: countKeys(parsed) }
    } catch (e) {
      return {
        output: '',
        error: e instanceof Error ? e.message : String(e),
        keys: 0,
      }
    }
  }, [input, fromFmt, toFmt])

  const handleSwap = () => {
    if (!result.output) return
    setInput(result.output)
    setFromFmt(toFmt)
    setToFmt(fromFmt)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <ToolField label={copy.sourceFormat} className="w-32">
            <ToolSelect
              value={fromFmt}
              onChange={(e) => setFromFmt(e.target.value as DataFormat)}
              className="py-1.5 text-xs uppercase"
            >
              <option value="toml">TOML</option>
              <option value="json">JSON</option>
              <option value="yaml">YAML</option>
            </ToolSelect>
          </ToolField>

          <ToolButton variant="secondary" size="sm" onClick={handleSwap} disabled={!result.output}>
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {copy.swapBtn}
          </ToolButton>

          <ToolField label={copy.targetFormat} className="w-32">
            <ToolSelect
              value={toFmt}
              onChange={(e) => setToFmt(e.target.value as DataFormat)}
              className="py-1.5 text-xs uppercase"
            >
              <option value="json">JSON</option>
              <option value="yaml">YAML</option>
              <option value="toml">TOML</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="flex items-center gap-2">
          <ToolButton
            size="sm"
            variant="ghost"
            onClick={() => {
              setFromFmt('toml')
              setToFmt('json')
              setInput(SAMPLE_TOML)
            }}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            {copy.sampleBtn}
          </ToolButton>
          <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
            <Trash2 className="h-3.5 w-3.5" />
            {copy.clearBtn}
          </ToolButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statStatus}
          value={!input.trim() ? '—' : result.error ? copy.invalid : copy.valid}
        />
        <StatTile label={copy.statKeys} value={result.keys} />
        <StatTile label={copy.statInLines} value={input ? input.split('\n').length : 0} />
        <StatTile
          label={copy.statOutLines}
          value={result.output ? result.output.split('\n').length : 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel eyebrow={fromFmt.toUpperCase()} title={copy.inputTitle}>
          <ToolTextarea
            rows={16}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={SAMPLE_BY_FORMAT[fromFmt]}
            className="pt-mono text-xs"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow={toFmt.toUpperCase()}
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolBadge tone={result.error ? 'danger' : 'success'}>
                {result.error ? copy.invalid : toFmt.toUpperCase()}
              </ToolBadge>
              <CopyButton value={result.output} />
            </div>
          }
        >
          {result.error ? (
            <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2.5 text-xs text-[var(--pt-danger)]">
              {result.error}
            </div>
          ) : (
            <CodeOutput
              value={result.output}
              copyable={false}
              className="min-h-[340px] max-h-[520px] overflow-auto"
            />
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
