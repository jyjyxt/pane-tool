export interface JsonObjectEntry {
  key: string
  value: JsonNode
}

export type JsonNode =
  | { type: 'object'; entries: JsonObjectEntry[] }
  | { type: 'array'; items: JsonNode[] }
  | { type: 'string'; value: string }
  | { type: 'number'; raw: string }
  | { type: 'boolean'; value: boolean }
  | { type: 'null' }

export interface JsonInspection {
  keys: number
  depth: number
  unsafeNumbers: number
  duplicateKeys: number
}

export interface ParseJsonOptions {
  /** Maximum container nesting depth allowed (defaults to 2048). */
  maxDepth?: number
}

export interface FormatJsonOptions {
  /** Number of spaces (0..10) or indent string (e.g. `'\t'`, max 10 chars). */
  indent?: number | string
  /** Sort object keys in strict UTF-16 code-unit alphabetical order. */
  sortKeys?: boolean
}

export interface JsonErrorExcerpt {
  before: string
  at: string
  after: string
  line: number
  column: number
}

export class JsonSyntaxError extends SyntaxError {
  readonly position: number
  readonly line: number
  readonly column: number

  constructor(message: string, position: number, line: number, column: number) {
    super(`${message} (line ${line}, column ${column})`)
    this.name = 'JsonSyntaxError'
    this.position = position
    this.line = line
    this.column = column
  }
}

const DEFAULT_MAX_DEPTH = 2048

const CH_TAB = 0x09
const CH_LF = 0x0a
const CH_CR = 0x0d
const CH_SPACE = 0x20
const CH_QUOTE = 0x22
const CH_PLUS = 0x2b
const CH_COMMA = 0x2c
const CH_MINUS = 0x2d
const CH_DOT = 0x2e
const CH_0 = 0x30
const CH_1 = 0x31
const CH_9 = 0x39
const CH_COLON = 0x3a
const CH_UPPER_E = 0x45
const CH_LBRACKET = 0x5b
const CH_BACKSLASH = 0x5c
const CH_RBRACKET = 0x5d
const CH_LOWER_E = 0x65
const CH_LOWER_F = 0x66
const CH_LOWER_N = 0x6e
const CH_LOWER_T = 0x74
const CH_LOWER_U = 0x75
const CH_LBRACE = 0x7b
const CH_RBRACE = 0x7d

const SIMPLE_ESCAPES: Record<number, string> = {
  0x22: '"',
  0x5c: '\\',
  0x2f: '/',
  0x62: '\b',
  0x66: '\f',
  0x6e: '\n',
  0x72: '\r',
  0x74: '\t',
}

type ParserState =
  | 'root'
  | 'array_first'
  | 'array_next'
  | 'array_value'
  | 'object_first'
  | 'object_next'
  | 'object_key'
  | 'object_colon'
  | 'object_value'
  | 'done'

type ParseFrame =
  | { type: 'array'; node: { type: 'array'; items: JsonNode[] } }
  | {
      type: 'object'
      node: { type: 'object'; entries: JsonObjectEntry[] }
      pendingKey: string | null
    }

type EmitFrame =
  | { kind: 'array'; items: JsonNode[]; index: number; depth: number }
  | { kind: 'object'; entries: JsonObjectEntry[]; index: number; depth: number }

function isWhitespace(code: number): boolean {
  return code === CH_SPACE || code === CH_TAB || code === CH_LF || code === CH_CR
}

function isDigit(code: number): boolean {
  return code >= CH_0 && code <= CH_9
}

function isIdentChar(code: number): boolean {
  return (
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    (code >= CH_0 && code <= CH_9) ||
    code === 0x5f ||
    code === 0x24
  )
}

function hexValue(code: number): number {
  if (code >= CH_0 && code <= CH_9) return code - CH_0
  if (code >= 0x41 && code <= 0x46) return code - 0x37
  if (code >= 0x61 && code <= 0x66) return code - 0x57
  return -1
}

function formatCodePoint(code: number): string {
  return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`
}

function getLineCol(input: string, pos: number): { line: number; column: number } {
  let line = 1
  let column = 1
  const limit = Math.max(0, Math.min(pos, input.length))

  for (let i = 0; i < limit; i++) {
    const ch = input.charCodeAt(i)
    if (ch === CH_LF) {
      line++
      column = 1
    } else if (ch === CH_CR) {
      line++
      column = 1
      if (i + 1 < limit && input.charCodeAt(i + 1) === CH_LF) {
        i++
      }
    } else {
      if (ch >= 0xd800 && ch <= 0xdbff && i + 1 < limit) {
        const next = input.charCodeAt(i + 1)
        if (next >= 0xdc00 && next <= 0xdfff) {
          i++
        }
      }
      column++
    }
  }

  return { line, column }
}

function describeCharAt(input: string, pos: number): string {
  if (pos >= input.length) return 'end of input'
  const cp = input.codePointAt(pos) ?? input.charCodeAt(pos)
  if (cp === 0xfeff) return 'U+FEFF (BOM)'
  if (cp === 0x00a0) return 'U+00A0 (non-breaking space)'
  if (cp === 0x200b) return 'U+200B (zero-width space)'
  if (cp === 0x201c || cp === 0x201d) return `'${String.fromCodePoint(cp)}' (smart quote)`
  if (cp === 0x2018 || cp === 0x2019) return `'${String.fromCodePoint(cp)}' (smart quote)`
  if (cp === CH_LF) return "'\\n'"
  if (cp === CH_CR) return "'\\r'"
  if (cp === CH_TAB) return "'\\t'"
  if (cp < 0x20 || cp === 0x7f) return formatCodePoint(cp)
  return `'${String.fromCodePoint(cp)}'`
}

function describeTokenAt(input: string, pos: number): string {
  if (pos >= input.length) return 'end of input'
  const code = input.charCodeAt(pos)
  if (
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    code === 0x5f ||
    code === 0x24
  ) {
    let end = pos + 1
    const maxEnd = Math.min(input.length, pos + 24)
    while (end < maxEnd && isIdentChar(input.charCodeAt(end))) {
      end++
    }
    return `'${input.slice(pos, end)}'`
  }
  return describeCharAt(input, pos)
}

function compareEntriesByKey(a: JsonObjectEntry, b: JsonObjectEntry): number {
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
}

function resolveIndentUnit(indent: number | string | undefined): string {
  if (typeof indent === 'string') {
    return indent.slice(0, 10)
  }
  if (typeof indent === 'number' && Number.isFinite(indent) && indent > 0) {
    return ' '.repeat(Math.min(10, Math.floor(indent)))
  }
  return ''
}

interface NormalizedDecimal {
  neg: boolean
  digits: string
  exp: number
}

function normalizeFiniteNonZeroDecimal(raw: string): NormalizedDecimal {
  let start = 0
  const neg = raw.charCodeAt(0) === CH_MINUS
  if (neg) start = 1

  let eIdx = raw.indexOf('e', start)
  if (eIdx < 0) eIdx = raw.indexOf('E', start)

  const mantissa = eIdx >= 0 ? raw.slice(start, eIdx) : raw.slice(start)
  let exp = eIdx >= 0 ? Number(raw.slice(eIdx + 1)) : 0

  const dotIdx = mantissa.indexOf('.')
  let digits: string
  if (dotIdx >= 0) {
    const fracLen = mantissa.length - dotIdx - 1
    digits = mantissa.slice(0, dotIdx) + mantissa.slice(dotIdx + 1)
    exp -= fracLen
  } else {
    digits = mantissa
  }

  let lead = 0
  while (lead < digits.length && digits.charCodeAt(lead) === CH_0) {
    lead++
  }
  let trail = digits.length
  while (trail > lead && digits.charCodeAt(trail - 1) === CH_0) {
    trail--
    exp++
  }

  return { neg, digits: digits.slice(lead, trail), exp }
}

/**
 * Returns `true` when a valid RFC 8259 JSON number lexeme cannot survive a
 * standard JS `JSON.parse` + `JSON.stringify` round-trip intact (overflow to
 * `Infinity`/`null`, underflow to `0`, negative zero `-0`, integers outside
 * `±Number.MAX_SAFE_INTEGER`, or decimals whose precision is rounded in float64).
 */
export function isIeee754LossyNumber(raw: string): boolean {
  const num = Number(raw)
  if (!Number.isFinite(num)) return true
  if (Object.is(num, -0)) return true

  if (num === 0) {
    // Non-zero mantissa that underflowed to 0 (e.g. 1e-400)
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i)
      if (c === CH_LOWER_E || c === CH_UPPER_E) break
      if (c >= CH_1 && c <= CH_9) return true
    }
    return false
  }

  // Flag any pure integer outside IEEE-754 safe integer range (±(2^53 - 1))
  if (
    raw.indexOf('.') < 0 &&
    raw.indexOf('e') < 0 &&
    raw.indexOf('E') < 0 &&
    Math.abs(num) > Number.MAX_SAFE_INTEGER
  ) {
    return true
  }

  // Exact mathematical comparison between raw decimal and JS Number representation
  const a = normalizeFiniteNonZeroDecimal(raw)
  const b = normalizeFiniteNonZeroDecimal(String(num))
  return a.neg !== b.neg || a.exp !== b.exp || a.digits !== b.digits
}

/**
 * Builds a single-line source excerpt split around `pos` (`before`, `at`, `after`),
 * keeping UTF-16 surrogate pairs intact and normalizing tabs/invisible chars.
 */
export function getErrorExcerpt(
  input: string,
  pos: number,
  maxWidth = 72,
): JsonErrorExcerpt {
  const safePos = Math.max(0, Math.min(pos, input.length))
  const { line, column } = getLineCol(input, safePos)

  let lineStart = safePos
  while (lineStart > 0) {
    const prev = input.charCodeAt(lineStart - 1)
    if (prev === CH_LF || prev === CH_CR) break
    lineStart--
  }

  let lineEnd = safePos
  while (lineEnd < input.length) {
    const cur = input.charCodeAt(lineEnd)
    if (cur === CH_LF || cur === CH_CR) break
    lineEnd++
  }

  // Convert line into display tokens (1 token per Unicode code point) so we
  // never split surrogate pairs and control/invisible chars stay visible.
  const displayChars: string[] = []
  let caretTokenIdx = -1
  let i = lineStart
  while (i < lineEnd) {
    const cp = input.codePointAt(i) ?? input.charCodeAt(i)
    const step = cp > 0xffff ? 2 : 1
    if (i <= safePos && safePos < i + step) {
      caretTokenIdx = displayChars.length
    }
    if (cp === CH_TAB) {
      displayChars.push(' ')
    } else if (cp < 0x20 || cp === 0x7f || cp === 0xfeff || cp === 0x200b) {
      displayChars.push('·')
    } else {
      displayChars.push(String.fromCodePoint(cp))
    }
    i += step
  }
  if (caretTokenIdx < 0) {
    caretTokenIdx = displayChars.length
  }

  const width = Math.max(16, maxWidth)
  let winStart = 0
  let winEnd = displayChars.length
  if (displayChars.length > width) {
    const half = Math.floor(width / 2)
    winStart = Math.max(0, caretTokenIdx - half)
    winEnd = Math.min(displayChars.length, winStart + width)
    if (winEnd - winStart < width) {
      winStart = Math.max(0, winEnd - width)
    }
  }

  const prefix = winStart > 0 ? '…' : ''
  const suffix = winEnd < displayChars.length ? '…' : ''
  const before = prefix + displayChars.slice(winStart, caretTokenIdx).join('')
  const at = caretTokenIdx < winEnd ? displayChars[caretTokenIdx] : ''
  const after =
    (caretTokenIdx + 1 < winEnd
      ? displayChars.slice(caretTokenIdx + 1, winEnd).join('')
      : '') + suffix

  return { before, at, after, line, column }
}

/**
 * Strictly parses RFC 8259 JSON into a lossless AST.
 *
 * Unlike `JSON.parse`, this preserves exact raw numeric lexemes (such as 64-bit
 * Snowflake IDs, arbitrary-precision decimals, `-0`, and values beyond IEEE-754
 * float range like `1e400`), keeps object entries in an array (avoiding JS
 * numeric-index key reordering, prototype collisions, and silent duplicate-key
 * drops), and runs iteratively so deeply nested JSON cannot overflow the call stack.
 */
export function parseLosslessJson(
  input: string,
  options: ParseJsonOptions = {},
): JsonNode {
  const maxDepth =
    typeof options.maxDepth === 'number' &&
    Number.isFinite(options.maxDepth) &&
    options.maxDepth >= 1
      ? Math.floor(options.maxDepth)
      : DEFAULT_MAX_DEPTH

  const len = input.length
  let pos = 0

  const fail = (message: string, at: number = pos): never => {
    const { line, column } = getLineCol(input, at)
    throw new JsonSyntaxError(message, at, line, column)
  }

  const skipWhitespace = () => {
    while (pos < len && isWhitespace(input.charCodeAt(pos))) {
      pos++
    }
  }

  const readString = (): string => {
    pos++ // skip opening '"'
    let result = ''
    let chunkStart = pos

    while (pos < len) {
      const c = input.charCodeAt(pos)
      if (c === CH_QUOTE) {
        result += input.slice(chunkStart, pos)
        pos++
        return result
      }
      if (c === CH_BACKSLASH) {
        result += input.slice(chunkStart, pos)
        pos++
        if (pos >= len) {
          fail('Unterminated escape sequence in string', pos)
        }
        const esc = input.charCodeAt(pos)
        if (Object.hasOwn(SIMPLE_ESCAPES, esc)) {
          result += SIMPLE_ESCAPES[esc]
          pos++
        } else if (esc === CH_LOWER_U) {
          if (pos + 4 >= len) {
            fail('Incomplete Unicode escape sequence in string', pos - 1)
          }
          const h1 = hexValue(input.charCodeAt(pos + 1))
          const h2 = hexValue(input.charCodeAt(pos + 2))
          const h3 = hexValue(input.charCodeAt(pos + 3))
          const h4 = hexValue(input.charCodeAt(pos + 4))
          if (h1 < 0 || h2 < 0 || h3 < 0 || h4 < 0) {
            fail('Invalid Unicode escape sequence in string', pos - 1)
          }
          result += String.fromCharCode((h1 << 12) | (h2 << 8) | (h3 << 4) | h4)
          pos += 5
        } else {
          fail(`Bad escaped character ${describeCharAt(input, pos)} in string`, pos - 1)
        }
        chunkStart = pos
      } else if (c < 0x20) {
        fail(`Unescaped control character (${formatCodePoint(c)}) in string`, pos)
      } else {
        pos++
      }
    }

    return fail('Unterminated string', len)
  }

  const readNumber = (): string => {
    const start = pos
    if (pos < len && input.charCodeAt(pos) === CH_MINUS) {
      pos++
    }
    if (pos >= len) {
      fail('Unexpected end of number', pos)
    }

    const firstDigit = input.charCodeAt(pos)
    if (firstDigit === CH_0) {
      pos++
      if (pos < len && isDigit(input.charCodeAt(pos))) {
        fail('Leading zeros are not allowed in JSON numbers', start)
      }
    } else if (firstDigit >= CH_1 && firstDigit <= CH_9) {
      pos++
      while (pos < len && isDigit(input.charCodeAt(pos))) {
        pos++
      }
    } else {
      fail(`Invalid number starting with ${describeCharAt(input, pos)}`, pos)
    }

    if (pos < len && input.charCodeAt(pos) === CH_DOT) {
      pos++
      const fracStart = pos
      while (pos < len && isDigit(input.charCodeAt(pos))) {
        pos++
      }
      if (pos === fracStart) {
        fail('Unterminated fractional number', pos)
      }
    }

    if (pos < len) {
      const e = input.charCodeAt(pos)
      if (e === CH_LOWER_E || e === CH_UPPER_E) {
        pos++
        if (pos < len) {
          const sign = input.charCodeAt(pos)
          if (sign === CH_PLUS || sign === CH_MINUS) {
            pos++
          }
        }
        const expStart = pos
        while (pos < len && isDigit(input.charCodeAt(pos))) {
          pos++
        }
        if (pos === expStart) {
          fail('Exponent part is missing digits', pos)
        }
      }
    }

    return input.slice(start, pos)
  }

  const readLiteral = (keyword: 'true' | 'false' | 'null') => {
    if (!input.startsWith(keyword, pos)) {
      fail(`Unexpected token ${describeTokenAt(input, pos)}`, pos)
    }
    pos += keyword.length
  }

  const stack: ParseFrame[] = []
  const ctx: { state: ParserState; root: JsonNode | null } = {
    state: 'root',
    root: null,
  }

  const attachValue = (val: JsonNode) => {
    const top = stack[stack.length - 1]
    if (!top) {
      ctx.root = val
      ctx.state = 'done'
      return
    }
    if (top.type === 'array') {
      top.node.items.push(val)
      ctx.state = 'array_next'
    } else {
      top.node.entries.push({ key: top.pendingKey ?? '', value: val })
      top.pendingKey = null
      ctx.state = 'object_next'
    }
  }

  const closeContainer = () => {
    const closed = stack.pop()
    if (!closed) {
      return fail(`Unexpected token ${describeCharAt(input, pos)}`, pos)
    }
    pos++
    attachValue(closed.node)
  }

  const enterObjectKey = () => {
    const key = readString()
    const top = stack[stack.length - 1]
    if (top && top.type === 'object') {
      top.pendingKey = key
    }
    ctx.state = 'object_colon'
  }

  const pushContainer = (kind: 'object' | 'array') => {
    if (stack.length >= maxDepth) {
      fail(`Maximum nesting depth (${maxDepth}) exceeded`, pos)
    }
    pos++
    if (kind === 'object') {
      stack.push({
        type: 'object',
        node: { type: 'object', entries: [] },
        pendingKey: null,
      })
      ctx.state = 'object_first'
    } else {
      stack.push({ type: 'array', node: { type: 'array', items: [] } })
      ctx.state = 'array_first'
    }
  }

  const readValue = () => {
    const c = input.charCodeAt(pos)
    if (c === CH_LBRACE) {
      pushContainer('object')
    } else if (c === CH_LBRACKET) {
      pushContainer('array')
    } else if (c === CH_QUOTE) {
      attachValue({ type: 'string', value: readString() })
    } else if (c === CH_MINUS || isDigit(c)) {
      attachValue({ type: 'number', raw: readNumber() })
    } else if (c === CH_LOWER_T) {
      readLiteral('true')
      attachValue({ type: 'boolean', value: true })
    } else if (c === CH_LOWER_F) {
      readLiteral('false')
      attachValue({ type: 'boolean', value: false })
    } else if (c === CH_LOWER_N) {
      readLiteral('null')
      attachValue({ type: 'null' })
    } else {
      fail(`Unexpected token ${describeTokenAt(input, pos)}`, pos)
    }
  }

  while (ctx.state !== 'done') {
    skipWhitespace()
    if (pos >= len) {
      fail('Unexpected end of JSON input', pos)
    }
    const c = input.charCodeAt(pos)

    switch (ctx.state) {
      case 'root':
      case 'array_value':
      case 'object_value':
        readValue()
        break

      case 'array_first':
        if (c === CH_RBRACKET) {
          closeContainer()
        } else {
          readValue()
        }
        break

      case 'array_next':
        if (c === CH_COMMA) {
          pos++
          ctx.state = 'array_value'
        } else if (c === CH_RBRACKET) {
          closeContainer()
        } else {
          fail(`Expected ',' or ']' in array, found ${describeTokenAt(input, pos)}`, pos)
        }
        break

      case 'object_first':
        if (c === CH_RBRACE) {
          closeContainer()
        } else if (c === CH_QUOTE) {
          enterObjectKey()
        } else {
          fail(
            `Expected property name or '}' in object, found ${describeTokenAt(input, pos)}`,
            pos,
          )
        }
        break

      case 'object_key':
        if (c === CH_QUOTE) {
          enterObjectKey()
        } else {
          fail(
            `Expected double-quoted property name in object, found ${describeTokenAt(input, pos)}`,
            pos,
          )
        }
        break

      case 'object_colon':
        if (c === CH_COLON) {
          pos++
          ctx.state = 'object_value'
        } else {
          fail(
            `Expected ':' after property name in object, found ${describeTokenAt(input, pos)}`,
            pos,
          )
        }
        break

      case 'object_next':
        if (c === CH_COMMA) {
          pos++
          ctx.state = 'object_key'
        } else if (c === CH_RBRACE) {
          closeContainer()
        } else {
          fail(
            `Expected ',' or '}' in object, found ${describeTokenAt(input, pos)}`,
            pos,
          )
        }
        break
    }
  }

  skipWhitespace()
  if (pos < len) {
    fail(`Unexpected token ${describeTokenAt(input, pos)} after JSON value`, pos)
  }

  if (ctx.root === null) {
    return fail('Unexpected end of JSON input', pos)
  }

  return ctx.root
}

/**
 * Serializes a lossless JSON AST with exact number preservation and true
 * UTF-16 code-unit alphabetical key sorting (without JS numeric-index key reordering).
 */
export function stringifyLosslessJson(
  root: JsonNode,
  options: FormatJsonOptions = {},
): string {
  const unit = resolveIndentUnit(options.indent)
  const pretty = unit.length > 0
  const sortKeys = Boolean(options.sortKeys)
  const indentCache: string[] = ['']
  const getIndent = (depth: number): string => {
    while (indentCache.length <= depth) {
      indentCache.push(indentCache[indentCache.length - 1] + unit)
    }
    return indentCache[depth]
  }

  const parts: string[] = []
  const stack: EmitFrame[] = []

  const emitNode = (node: JsonNode, depth: number) => {
    switch (node.type) {
      case 'string':
        parts.push(JSON.stringify(node.value))
        break
      case 'number':
        parts.push(node.raw)
        break
      case 'boolean':
        parts.push(node.value ? 'true' : 'false')
        break
      case 'null':
        parts.push('null')
        break
      case 'array':
        if (node.items.length === 0) {
          parts.push('[]')
        } else {
          parts.push('[')
          stack.push({ kind: 'array', items: node.items, index: 0, depth })
        }
        break
      case 'object':
        if (node.entries.length === 0) {
          parts.push('{}')
        } else {
          const entries = sortKeys
            ? [...node.entries].sort(compareEntriesByKey)
            : node.entries
          parts.push('{')
          stack.push({ kind: 'object', entries, index: 0, depth })
        }
        break
    }
  }

  emitNode(root, 0)

  while (stack.length > 0) {
    const frame = stack[stack.length - 1]
    if (frame.kind === 'array') {
      if (frame.index >= frame.items.length) {
        stack.pop()
        if (pretty) {
          parts.push('\n', getIndent(frame.depth), ']')
        } else {
          parts.push(']')
        }
        continue
      }
      if (frame.index > 0) {
        parts.push(',')
      }
      if (pretty) {
        parts.push('\n', getIndent(frame.depth + 1))
      }
      const item = frame.items[frame.index]
      frame.index++
      emitNode(item, frame.depth + 1)
    } else {
      if (frame.index >= frame.entries.length) {
        stack.pop()
        if (pretty) {
          parts.push('\n', getIndent(frame.depth), '}')
        } else {
          parts.push('}')
        }
        continue
      }
      if (frame.index > 0) {
        parts.push(',')
      }
      if (pretty) {
        parts.push('\n', getIndent(frame.depth + 1))
      }
      const entry = frame.entries[frame.index]
      frame.index++
      parts.push(JSON.stringify(entry.key), pretty ? ': ' : ':')
      emitNode(entry.value, frame.depth + 1)
    }
  }

  return parts.join('')
}

/**
 * Inspects a lossless JSON AST iteratively in a single pass, returning total
 * keys, maximum nesting depth, count of IEEE-754 lossy/unsafe numbers, and
 * count of duplicate keys within objects.
 */
export function inspectJsonNode(root: JsonNode): JsonInspection {
  let keys = 0
  let maxDepth = 0
  let unsafeNumbers = 0
  let duplicateKeys = 0

  const stack: Array<{ node: JsonNode; depth: number }> = [{ node: root, depth: 0 }]

  while (stack.length > 0) {
    const current = stack.pop()
    if (!current) break
    const { node, depth } = current

    if (node.type === 'number') {
      if (isIeee754LossyNumber(node.raw)) {
        unsafeNumbers++
      }
    } else if (node.type === 'array') {
      const nextDepth = depth + 1
      if (nextDepth > maxDepth) maxDepth = nextDepth
      for (let i = 0; i < node.items.length; i++) {
        stack.push({ node: node.items[i], depth: nextDepth })
      }
    } else if (node.type === 'object') {
      const nextDepth = depth + 1
      if (nextDepth > maxDepth) maxDepth = nextDepth
      keys += node.entries.length
      if (node.entries.length > 1) {
        const seen = new Set<string>()
        for (let i = 0; i < node.entries.length; i++) {
          const k = node.entries[i].key
          if (seen.has(k)) duplicateKeys++
          else seen.add(k)
        }
      }
      for (let i = 0; i < node.entries.length; i++) {
        stack.push({ node: node.entries[i].value, depth: nextDepth })
      }
    }
  }

  return { keys, depth: maxDepth, unsafeNumbers, duplicateKeys }
}
