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
  let quote: '"' | "'" | '"""' | "'''" | null = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote === '"""') {
      if (ch === '\\') {
        i++
        continue
      }
      if (line.startsWith('"""', i)) {
        let extra = 0
        while (extra < 2 && i + 3 + extra < line.length && line[i + 3 + extra] === '"') extra++
        i += 2 + extra
        quote = null
      }
    } else if (quote === "'''") {
      if (line.startsWith("'''", i)) {
        let extra = 0
        while (extra < 2 && i + 3 + extra < line.length && line[i + 3 + extra] === "'") extra++
        i += 2 + extra
        quote = null
      }
    } else if (quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '"') quote = null
    } else if (quote === "'") {
      if (ch === "'") quote = null
    } else {
      if (line.startsWith('"""', i)) {
        quote = '"""'
        i += 2
      } else if (line.startsWith("'''", i)) {
        quote = "'''"
        i += 2
      } else if (ch === '"') {
        quote = '"'
      } else if (ch === "'") {
        quote = "'"
      } else if (ch === '#') {
        return line.slice(0, i)
      }
    }
  }
  return line
}

function findKeyValueSeparator(str: string): number {
  let inSingle = false
  let inDouble = false
  let escaped = false
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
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
    else if (ch === '=' && !inSingle && !inDouble) return i
  }
  return -1
}

function findTripleQuoteEnd(str: string, delim: '"""' | "'''", startIdx: number): number {
  const q = delim[0]
  const allowEscape = delim === '"""'
  let i = startIdx
  while (i < str.length) {
    if (allowEscape && str[i] === '\\') {
      i += 2
      continue
    }
    if (str.startsWith(delim, i)) {
      let end = i + 3
      let extra = 0
      while (extra < 2 && end < str.length && str[end] === q) {
        end++
        extra++
      }
      return end
    }
    i++
  }
  return -1
}

function decodeBasicString(content: string, multiline: boolean): string {
  let out = ''
  let i = 0
  while (i < content.length) {
    const ch = content[i]
    if (ch === '\\') {
      if (i + 1 >= content.length) {
        throw new Error('Unterminated escape sequence in TOML string')
      }
      const next = content[i + 1]
      if (multiline && (next === '\n' || next === '\r' || next === ' ' || next === '\t')) {
        let j = i + 1
        while (j < content.length && (content[j] === ' ' || content[j] === '\t')) j++
        if (content[j] === '\r' || content[j] === '\n') {
          while (
            j < content.length &&
            (content[j] === ' ' || content[j] === '\t' || content[j] === '\r' || content[j] === '\n')
          ) {
            j++
          }
          i = j
          continue
        }
        throw new Error(`Invalid escape sequence "\\${next}" in TOML string`)
      }
      switch (next) {
        case 'b':
          out += '\b'
          i += 2
          break
        case 't':
          out += '\t'
          i += 2
          break
        case 'n':
          out += '\n'
          i += 2
          break
        case 'f':
          out += '\f'
          i += 2
          break
        case 'r':
          out += '\r'
          i += 2
          break
        case '"':
          out += '"'
          i += 2
          break
        case '\\':
          out += '\\'
          i += 2
          break
        case 'u': {
          const hex = content.slice(i + 2, i + 6)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            throw new Error(`Invalid \\u escape: \\u${hex}`)
          }
          out += String.fromCodePoint(parseInt(hex, 16))
          i += 6
          break
        }
        case 'U': {
          const hex = content.slice(i + 2, i + 10)
          if (!/^[0-9a-fA-F]{8}$/.test(hex)) {
            throw new Error(`Invalid \\U escape: \\U${hex}`)
          }
          const cp = parseInt(hex, 16)
          if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
            throw new Error(`Invalid Unicode scalar value: \\U${hex}`)
          }
          out += String.fromCodePoint(cp)
          i += 10
          break
        }
        default:
          throw new Error(`Invalid escape sequence "\\${next}" in TOML string`)
      }
    } else if (!multiline && (ch === '"' || ch === '\n' || ch === '\r')) {
      throw new Error(`Unexpected character ${JSON.stringify(ch)} in TOML basic string`)
    } else {
      out += ch
      i++
    }
  }
  return out
}

function countUnclosedBrackets(str: string): { depth: number; inString: boolean } {
  let depth = 0
  let quote: '"' | "'" | '"""' | "'''" | null = null
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
    if (quote === '"""') {
      if (ch === '\\') {
        i++
        continue
      }
      if (str.startsWith('"""', i)) {
        let extra = 0
        while (extra < 2 && i + 3 + extra < str.length && str[i + 3 + extra] === '"') extra++
        i += 2 + extra
        quote = null
      }
    } else if (quote === "'''") {
      if (str.startsWith("'''", i)) {
        let extra = 0
        while (extra < 2 && i + 3 + extra < str.length && str[i + 3 + extra] === "'") extra++
        i += 2 + extra
        quote = null
      }
    } else if (quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '"') quote = null
    } else if (quote === "'") {
      if (ch === "'") quote = null
    } else {
      if (str.startsWith('"""', i)) {
        quote = '"""'
        i += 2
      } else if (str.startsWith("'''", i)) {
        quote = "'''"
        i += 2
      } else if (ch === '"') {
        quote = '"'
      } else if (ch === "'") {
        quote = "'"
      } else if (ch === '[') {
        depth++
      } else if (ch === ']') {
        depth--
      }
    }
  }
  return { depth, inString: quote !== null }
}

function splitTopLevel(input: string, sep: string): string[] {
  const parts: string[] = []
  let cur = ''
  let depthBracket = 0
  let depthBrace = 0
  let quote: '"' | "'" | '"""' | "'''" | null = null

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (quote === '"""') {
      if (ch === '\\' && i + 1 < input.length) {
        cur += ch + input[i + 1]
        i++
        continue
      }
      if (input.startsWith('"""', i)) {
        let extra = 0
        while (extra < 2 && i + 3 + extra < input.length && input[i + 3 + extra] === '"') extra++
        cur += input.slice(i, i + 3 + extra)
        i += 2 + extra
        quote = null
        continue
      }
      cur += ch
      continue
    }
    if (quote === "'''") {
      if (input.startsWith("'''", i)) {
        let extra = 0
        while (extra < 2 && i + 3 + extra < input.length && input[i + 3 + extra] === "'") extra++
        cur += input.slice(i, i + 3 + extra)
        i += 2 + extra
        quote = null
        continue
      }
      cur += ch
      continue
    }
    if (quote === '"') {
      if (ch === '\\' && i + 1 < input.length) {
        cur += ch + input[i + 1]
        i++
        continue
      }
      if (ch === '"') quote = null
      cur += ch
      continue
    }
    if (quote === "'") {
      if (ch === "'") quote = null
      cur += ch
      continue
    }

    if (input.startsWith('"""', i)) {
      quote = '"""'
      cur += '"""'
      i += 2
      continue
    }
    if (input.startsWith("'''", i)) {
      quote = "'''"
      cur += "'''"
      i += 2
      continue
    }
    if (ch === '"') quote = '"'
    else if (ch === "'") quote = "'"
    else if (ch === '[') depthBracket++
    else if (ch === ']') depthBracket--
    else if (ch === '{') depthBrace++
    else if (ch === '}') depthBrace--
    else if (ch === sep && depthBracket === 0 && depthBrace === 0) {
      parts.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim() !== '') parts.push(cur.trim())
  return parts
}

function parseKeyPath(raw: string): string[] {
  const segments: string[] = []
  let i = 0
  const len = raw.length

  const skipWs = () => {
    while (i < len && (raw[i] === ' ' || raw[i] === '\t')) i++
  }

  skipWs()
  if (i >= len) throw new Error('Empty TOML key')

  while (i < len) {
    skipWs()
    if (i >= len) throw new Error(`Trailing dot in TOML key: ${raw}`)

    const ch = raw[i]
    if (ch === '"') {
      let j = i + 1
      let closed = false
      while (j < len) {
        if (raw[j] === '\\') {
          j += 2
          continue
        }
        if (raw[j] === '"') {
          closed = true
          break
        }
        j++
      }
      if (!closed) throw new Error(`Unterminated double-quoted key: ${raw}`)
      segments.push(decodeBasicString(raw.slice(i + 1, j), false))
      i = j + 1
    } else if (ch === "'") {
      const end = raw.indexOf("'", i + 1)
      if (end === -1) throw new Error(`Unterminated single-quoted key: ${raw}`)
      segments.push(raw.slice(i + 1, end))
      i = end + 1
    } else {
      const start = i
      while (i < len && raw[i] !== '.' && raw[i] !== ' ' && raw[i] !== '\t') {
        if (raw[i] === '"' || raw[i] === "'") {
          throw new Error(`Invalid quote inside bare key: ${raw}`)
        }
        i++
      }
      const bare = raw.slice(start, i)
      if (!bare) throw new Error(`Empty key segment in: ${raw}`)
      segments.push(bare)
    }

    skipWs()
    if (i < len) {
      if (raw[i] !== '.') {
        throw new Error(`Expected "." between key segments in: ${raw}`)
      }
      i++
      skipWs()
      if (i >= len) throw new Error(`Trailing dot in TOML key: ${raw}`)
    }
  }

  return segments
}

function parseTomlValue(raw: string): unknown {
  const v = raw.trim()
  if (v === 'true') return true
  if (v === 'false') return false
  if (v === 'inf' || v === '+inf') return Infinity
  if (v === '-inf') return -Infinity
  if (v === 'nan' || v === '+nan' || v === '-nan') return NaN

  if (v.startsWith('"""')) {
    const endIdx = findTripleQuoteEnd(v, '"""', 3)
    if (endIdx !== v.length) {
      throw new Error(`Invalid multi-line basic string: ${v}`)
    }
    let inner = v.slice(3, -3)
    if (inner.startsWith('\r\n')) inner = inner.slice(2)
    else if (inner.startsWith('\n')) inner = inner.slice(1)
    return decodeBasicString(inner, true)
  }
  if (v.startsWith("'''")) {
    const endIdx = findTripleQuoteEnd(v, "'''", 3)
    if (endIdx !== v.length) {
      throw new Error(`Invalid multi-line literal string: ${v}`)
    }
    let inner = v.slice(3, -3)
    if (inner.startsWith('\r\n')) inner = inner.slice(2)
    else if (inner.startsWith('\n')) inner = inner.slice(1)
    return inner
  }
  if (v.startsWith('"')) {
    if (v.length < 2 || !v.endsWith('"')) {
      throw new Error(`Unterminated double-quoted string: ${v}`)
    }
    return decodeBasicString(v.slice(1, -1), false)
  }
  if (v.startsWith("'")) {
    if (v.length < 2 || !v.endsWith("'") || v.slice(1, -1).includes("'")) {
      throw new Error(`Invalid literal string: ${v}`)
    }
    return v.slice(1, -1)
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
      const eq = findKeyValueSeparator(pair)
      if (eq === -1) throw new Error(`Invalid inline table entry: ${pair}`)
      const segments = parseKeyPath(pair.slice(0, eq).trim())
      let cursor: Record<string, unknown> = obj
      for (let k = 0; k < segments.length - 1; k++) {
        const seg = segments[k]
        if (!Object.prototype.hasOwnProperty.call(cursor, seg) || !isPlainObject(cursor[seg])) {
          cursor[seg] = {}
        }
        cursor = cursor[seg] as Record<string, unknown>
      }
      cursor[segments[segments.length - 1]] = parseTomlValue(pair.slice(eq + 1))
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
    const rawLine = rawLines[i]
    const line = stripInlineComment(rawLine).trim()
    i++
    if (!line) continue

    // Array of tables [[a.b]]
    if (line.startsWith('[[') && line.endsWith(']]')) {
      const keys = parseKeyPath(line.slice(2, -2).trim())
      let cursor: Record<string, unknown> = root
      for (let k = 0; k < keys.length - 1; k++) {
        const seg = keys[k]
        const next = Object.prototype.hasOwnProperty.call(cursor, seg) ? cursor[seg] : undefined
        if (Array.isArray(next)) {
          cursor = next[next.length - 1] as Record<string, unknown>
        } else {
          if (!next || typeof next !== 'object') cursor[seg] = {}
          cursor = cursor[seg] as Record<string, unknown>
        }
      }
      const last = keys[keys.length - 1]
      if (!Object.prototype.hasOwnProperty.call(cursor, last) || !Array.isArray(cursor[last])) {
        cursor[last] = []
      }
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
        const next = Object.prototype.hasOwnProperty.call(cursor, seg) ? cursor[seg] : undefined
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
    const eqIdx = findKeyValueSeparator(line)
    if (eqIdx === -1) {
      throw new Error(`Line ${i}: Expected key = value, got "${line}"`)
    }
    const keyPart = line.slice(0, eqIdx).trim()
    let valPart = line.slice(eqIdx + 1).trim()

    // Multiline triple-quoted string support
    if (valPart.startsWith('"""') || valPart.startsWith("'''")) {
      const delim = valPart.startsWith('"""') ? '"""' : "'''"
      const rawEqIdx = findKeyValueSeparator(rawLine)
      let combined = rawLine.slice(rawEqIdx + 1).trimStart()
      let endIdx = findTripleQuoteEnd(combined, delim, 3)
      while (endIdx === -1 && i < rawLines.length) {
        combined += '\n' + rawLines[i]
        i++
        endIdx = findTripleQuoteEnd(combined, delim, 3)
      }
      if (endIdx === -1) {
        throw new Error(`Line ${i}: Unterminated multi-line string`)
      }
      const trailing = stripInlineComment(combined.slice(endIdx)).trim()
      if (trailing) {
        throw new Error(`Line ${i}: Unexpected trailing content after string: ${trailing}`)
      }
      valPart = combined.slice(0, endIdx)
    } else if (valPart.startsWith('[')) {
      // Multiline array support (quote- and escape-aware bracket counting)
      let state = countUnclosedBrackets(valPart)
      while ((state.depth > 0 || state.inString) && i < rawLines.length) {
        const nextRaw = rawLines[i]
        i++
        if (state.inString) {
          valPart += '\n' + nextRaw
        } else {
          const nextLine = stripInlineComment(nextRaw).trim()
          if (!nextLine) continue
          valPart += ' ' + nextLine
        }
        state = countUnclosedBrackets(valPart)
      }
      if (state.depth > 0 || state.inString) {
        throw new Error(`Line ${i}: Unterminated TOML array`)
      }
    }

    const keys = parseKeyPath(keyPart)
    let cursor = current
    for (let k = 0; k < keys.length - 1; k++) {
      const seg = keys[k]
      if (!Object.prototype.hasOwnProperty.call(cursor, seg) || !isPlainObject(cursor[seg])) {
        cursor[seg] = {}
      }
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
  if (typeof v === 'number') {
    if (Number.isNaN(v)) return 'nan'
    if (v === Infinity) return 'inf'
    if (v === -Infinity) return '-inf'
    return String(v)
  }
  if (typeof v === 'boolean') return String(v)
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
