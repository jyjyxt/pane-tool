export type PublishTarget = 'x' | 'wechat' | 'rich'

export type WechatThemeId =
  | 'minimal'
  | 'editorial'
  | 'tech'
  | 'business'
  | 'wired'
  | 'paper'

interface WechatThemeMeta {
  id: WechatThemeId
  accent: string
  bg: string
  text: string
  muted: string
  headingColor: string
  quoteBg: string
  quoteBorder: string
  quoteText: string
  codeBg: string
  codeText: string
  inlineCodeBg: string
  inlineCodeColor: string
  borderColor: string
  fontFamily: string
  headingFontFamily: string
  h2Style: 'bar' | 'underline' | 'pill' | 'editorial' | 'band'
  fontSize: number
  lineHeight: number
}

export const WECHAT_THEMES: readonly WechatThemeMeta[] = [
  {
    id: 'minimal',
    accent: '#111111',
    bg: '#ffffff',
    text: '#2b2b2b',
    muted: '#6b7280',
    headingColor: '#111111',
    quoteBg: '#f6f6f6',
    quoteBorder: '#111111',
    quoteText: '#3f3f46',
    codeBg: '#f5f5f7',
    codeText: '#1f2937',
    inlineCodeBg: '#f3f4f6',
    inlineCodeColor: '#111111',
    borderColor: '#e5e7eb',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
    headingFontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
    h2Style: 'bar',
    fontSize: 16,
    lineHeight: 1.82,
  },
  {
    id: 'editorial',
    accent: '#1f2937',
    bg: '#ffffff',
    text: '#292524',
    muted: '#78716c',
    headingColor: '#1c1917',
    quoteBg: '#fafaf9',
    quoteBorder: '#44403c',
    quoteText: '#44403c',
    codeBg: '#f5f5f4',
    codeText: '#292524',
    inlineCodeBg: '#f5f5f4',
    inlineCodeColor: '#1c1917',
    borderColor: '#e7e5e4',
    fontFamily:
      "'Songti SC', 'Noto Serif SC', Georgia, 'PingFang SC', serif",
    headingFontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif",
    h2Style: 'editorial',
    fontSize: 16,
    lineHeight: 1.9,
  },
  {
    id: 'tech',
    accent: '#4f46e5',
    bg: '#ffffff',
    text: '#1f2937',
    muted: '#64748b',
    headingColor: '#0f172a',
    quoteBg: '#f5f7ff',
    quoteBorder: '#4f46e5',
    quoteText: '#334155',
    codeBg: '#1e2430',
    codeText: '#e5e9f0',
    inlineCodeBg: '#eef2ff',
    inlineCodeColor: '#3730a3',
    borderColor: '#e2e8f0',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', 'Microsoft YaHei', sans-serif",
    headingFontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', sans-serif",
    h2Style: 'underline',
    fontSize: 15,
    lineHeight: 1.8,
  },
  {
    id: 'business',
    accent: '#990f3d',
    bg: '#ffffff',
    text: '#262a33',
    muted: '#66605c',
    headingColor: '#1a1817',
    quoteBg: '#fdf6ef',
    quoteBorder: '#990f3d',
    quoteText: '#4a3f3a',
    codeBg: '#f7f3ee',
    codeText: '#262a33',
    inlineCodeBg: '#f7ece8',
    inlineCodeColor: '#7c0c31',
    borderColor: '#e6dfd5',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
    headingFontFamily:
      "'Songti SC', 'Noto Serif SC', Georgia, 'PingFang SC', serif",
    h2Style: 'bar',
    fontSize: 16,
    lineHeight: 1.85,
  },
  {
    id: 'wired',
    accent: '#e11d48',
    bg: '#ffffff',
    text: '#18181b',
    muted: '#52525b',
    headingColor: '#09090b',
    quoteBg: '#fff1f2',
    quoteBorder: '#e11d48',
    quoteText: '#27272a',
    codeBg: '#18181b',
    codeText: '#f4f4f5',
    inlineCodeBg: '#ffe4e6',
    inlineCodeColor: '#be123c',
    borderColor: '#e4e4e7',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', 'Microsoft YaHei', sans-serif",
    headingFontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif",
    h2Style: 'band',
    fontSize: 16,
    lineHeight: 1.8,
  },
  {
    id: 'paper',
    accent: '#9a5b13',
    bg: '#ffffff',
    text: '#2c2a26',
    muted: '#736d63',
    headingColor: '#1f1d1a',
    quoteBg: '#f8f5ee',
    quoteBorder: '#9a5b13',
    quoteText: '#49443b',
    codeBg: '#f4f0e6',
    codeText: '#2c2a26',
    inlineCodeBg: '#f3ede0',
    inlineCodeColor: '#7c470b',
    borderColor: '#e4decb',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
    headingFontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', sans-serif",
    h2Style: 'pill',
    fontSize: 16,
    lineHeight: 1.86,
  },
] as const

export const WECHAT_ACCENT_SWATCHES = [
  '#111111',
  '#4f46e5',
  '#0f766e',
  '#990f3d',
  '#e11d48',
  '#b45309',
] as const

interface PublishOptions {
  target: PublishTarget
  stripFirstH1: boolean
  tableAsList: boolean
  wechatTheme: WechatThemeId
  wechatAccentOverride: string | null
  wechatFootnotes: boolean
  footnotesTitle: string
  imagePlaceholderPrefix: string
  colonSeparator: string
  /** Uses host CSS variables for on-screen preview harmony; keep 'export' (default) for clipboard/download. */
  surfaceMode?: 'export' | 'preview'
}

interface PublishResult {
  html: string
  plainText: string
  extractedTitle: string | null
}

// ---------- AST Types ----------

type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'del'; children: InlineNode[] }
  | { type: 'link'; label: InlineNode[]; href: string }
  | { type: 'image'; alt: string; src: string }
  | { type: 'br' }

type BlockNode =
  | { type: 'heading'; level: number; children: InlineNode[]; rawText: string }
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'blockquote'; paragraphs: InlineNode[][] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'hr' }
  | { type: 'list'; ordered: boolean; items: ListItemNode[] }
  | {
      type: 'table'
      headers: InlineNode[][]
      alignments: Array<'left' | 'center' | 'right'>
      rows: InlineNode[][][]
    }

interface ListItemNode {
  checked?: boolean
  children: InlineNode[]
}

// ---------- Safe Helpers ----------

const MONO_FONT =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace"

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim()
  if (/^(https?:|mailto:|#|\/)/i.test(trimmed)) return trimmed
  return ''
}

function stripFrontmatter(md: string): { body: string; fmTitle: string | null } {
  const normalized = md.replace(/\r\n?|\u2028|\u2029/g, '\n')
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/)
  if (!match) return { body: normalized, fmTitle: null }
  const fmBody = match[1]
  const titleMatch = fmBody.match(/^\s*title\s*:\s*['"]?(.+?)['"]?\s*$/m)
  return {
    body: normalized.slice(match[0].length),
    fmTitle: titleMatch ? titleMatch[1].trim() : null,
  }
}

// ---------- Inline Parser ----------

function parseInline(text: string): InlineNode[] {
  const nodes: InlineNode[] = []
  let i = 0
  const len = text.length

  const pushText = (chunk: string) => {
    if (!chunk) return
    const prev = nodes[nodes.length - 1]
    if (prev && prev.type === 'text') {
      prev.value += chunk
    } else {
      nodes.push({ type: 'text', value: chunk })
    }
  }

  while (i < len) {
    // Hard line break marker inserted by paragraph parser
    if (text[i] === '\n') {
      nodes.push({ type: 'br' })
      i++
      continue
    }

    // Backslash escape for ASCII punctuation
    if (text[i] === '\\' && i + 1 < len && /[\\`*_{}[\]()#+\-.!~|>]/.test(text[i + 1])) {
      pushText(text[i + 1])
      i += 2
      continue
    }

    // Inline code (`...`)
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1)
      if (end !== -1) {
        nodes.push({ type: 'code', value: text.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }

    // Image ![alt](src)
    if (text[i] === '!' && text[i + 1] === '[') {
      const closeBracket = text.indexOf(']', i + 2)
      if (closeBracket !== -1 && text[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(text, closeBracket + 2)
        if (closeParen !== -1) {
          const alt = text.slice(i + 2, closeBracket)
          const src = text.slice(closeBracket + 2, closeParen).trim()
          nodes.push({ type: 'image', alt, src })
          i = closeParen + 1
          continue
        }
      }
    }

    // Link [label](href)
    if (text[i] === '[') {
      const closeBracket = findMatchingBracket(text, i)
      if (closeBracket !== -1 && text[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(text, closeBracket + 2)
        if (closeParen !== -1) {
          const labelRaw = text.slice(i + 1, closeBracket)
          const href = text.slice(closeBracket + 2, closeParen).trim()
          nodes.push({ type: 'link', label: parseInline(labelRaw), href })
          i = closeParen + 1
          continue
        }
      }
    }

    // Bold+Italic ***...***
    if (text.startsWith('***', i)) {
      const end = text.indexOf('***', i + 3)
      if (end !== -1 && end > i + 3) {
        nodes.push({
          type: 'strong',
          children: [{ type: 'em', children: parseInline(text.slice(i + 3, end)) }],
        })
        i = end + 3
        continue
      }
    }

    // Bold **...**
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2)
      if (end !== -1 && end > i + 2) {
        nodes.push({ type: 'strong', children: parseInline(text.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }

    // Bold __...__ (word-boundary guarded so snake_case_identifiers stay intact)
    if (
      text.startsWith('__', i) &&
      (i === 0 || !/\w/.test(text[i - 1]))
    ) {
      const end = text.indexOf('__', i + 2)
      if (end !== -1 && end > i + 2 && (end + 2 >= len || !/\w/.test(text[end + 2]))) {
        nodes.push({ type: 'strong', children: parseInline(text.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }

    // Strikethrough ~~...~~
    if (text.startsWith('~~', i)) {
      const end = text.indexOf('~~', i + 2)
      if (end !== -1 && end > i + 2) {
        nodes.push({ type: 'del', children: parseInline(text.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }

    // Italic *...*
    if (text[i] === '*' && text[i + 1] !== ' ' && text[i + 1] !== '*') {
      const end = text.indexOf('*', i + 1)
      if (end !== -1 && end > i + 1 && text[end - 1] !== ' ') {
        nodes.push({ type: 'em', children: parseInline(text.slice(i + 1, end)) })
        i = end + 1
        continue
      }
    }

    // Italic _..._ (word-boundary guarded)
    if (
      text[i] === '_' &&
      text[i + 1] !== ' ' &&
      text[i + 1] !== '_' &&
      (i === 0 || !/\w/.test(text[i - 1]))
    ) {
      const end = text.indexOf('_', i + 1)
      if (
        end !== -1 &&
        end > i + 1 &&
        text[end - 1] !== ' ' &&
        (end + 1 >= len || !/\w/.test(text[end + 1]))
      ) {
        nodes.push({ type: 'em', children: parseInline(text.slice(i + 1, end)) })
        i = end + 1
        continue
      }
    }

    pushText(text[i])
    i++
  }

  return nodes
}

function findMatchingBracket(text: string, start: number): number {
  let depth = 0
  for (let i = start; i < text.length; i++) {
    if (text[i] === '\\') {
      i++
      continue
    }
    if (text[i] === '[') depth++
    else if (text[i] === ']') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function findClosingParen(text: string, start: number): number {
  let depth = 1
  for (let i = start; i < text.length; i++) {
    if (text[i] === '\\') {
      i++
      continue
    }
    if (text[i] === '(') depth++
    else if (text[i] === ')') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function inlineToPlain(nodes: InlineNode[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
        case 'code':
          return n.value
        case 'strong':
        case 'em':
        case 'del':
          return inlineToPlain(n.children)
        case 'link':
          return inlineToPlain(n.label)
        case 'image':
          return n.alt ? `[${n.alt}]` : ''
        case 'br':
          return '\n'
      }
    })
    .join('')
}

// ---------- Block Parser ----------

const TABLE_SEP_RE = /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/
const HR_RE = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/
const UL_RE = /^\s*[-*+]\s+(.*)$/
const OL_RE = /^\s*\d+[.)]\s+(.*)$/

function parseTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  const cells: string[] = []
  let cur = ''
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|'
      i++
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim())
      cur = ''
    } else {
      cur += trimmed[i]
    }
  }
  cells.push(cur.trim())
  return cells
}

function parseTableAlignments(sepRow: string): Array<'left' | 'center' | 'right'> {
  return parseTableRow(sepRow).map((cell) => {
    const left = cell.startsWith(':')
    const right = cell.endsWith(':')
    if (left && right) return 'center'
    if (right) return 'right'
    return 'left'
  })
}

function isBlockStart(line: string, nextLine?: string): boolean {
  if (!line.trim()) return true
  if (/^(#{1,6})\s+/.test(line)) return true
  if (/^(`{3,}|~{3,})/.test(line)) return true
  if (HR_RE.test(line)) return true
  if (/^\s*>/.test(line)) return true
  if (UL_RE.test(line) || OL_RE.test(line)) return true
  if (line.includes('|') && nextLine !== undefined && TABLE_SEP_RE.test(nextLine)) {
    return true
  }
  return false
}

function parseMarkdownBlocks(md: string): { blocks: BlockNode[]; fmTitle: string | null } {
  const { body, fmTitle } = stripFrontmatter(md)
  const lines = body.split('\n')
  const blocks: BlockNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }

    // Fenced code block
    const fenceMatch = line.match(/^(`{3,}|~{3,})\s*([^\s`~]*)/)
    if (fenceMatch) {
      const marker = fenceMatch[1][0]
      const minLen = fenceMatch[1].length
      const lang = fenceMatch[2] || ''
      const codeLines: string[] = []
      i++
      while (i < lines.length) {
        const closeMatch = lines[i].match(
          marker === '`' ? /^(`{3,})\s*$/ : /^(~{3,})\s*$/,
        )
        if (closeMatch && closeMatch[1].length >= minLen) {
          i++
          break
        }
        codeLines.push(lines[i])
        i++
      }
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') })
      continue
    }

    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+([\s\S]*?)(?:\s+#+\s*)?$/)
    if (headingMatch) {
      const raw = headingMatch[2].trim()
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        children: parseInline(raw),
        rawText: inlineToPlain(parseInline(raw)),
      })
      i++
      continue
    }

    // Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    // Blockquote
    if (/^\s*>/.test(line)) {
      const quoteGroups: string[][] = [[]]
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        const inner = lines[i].replace(/^\s*>\s?/, '')
        if (!inner.trim()) {
          if (quoteGroups[quoteGroups.length - 1].length > 0) {
            quoteGroups.push([])
          }
        } else {
          quoteGroups[quoteGroups.length - 1].push(inner)
        }
        i++
      }
      const paragraphs = quoteGroups
        .filter((g) => g.length > 0)
        .map((g) => parseInline(g.join('\n')))
      if (paragraphs.length > 0) {
        blocks.push({ type: 'blockquote', paragraphs })
      }
      continue
    }

    // GFM Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      TABLE_SEP_RE.test(lines[i + 1])
    ) {
      const headers = parseTableRow(line).map((c) => parseInline(c))
      const alignments = parseTableAlignments(lines[i + 1])
      i += 2
      const rows: InlineNode[][][] = []
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(parseTableRow(lines[i]).map((c) => parseInline(c)))
        i++
      }
      blocks.push({ type: 'table', headers, alignments, rows })
      continue
    }

    // Unordered list
    if (UL_RE.test(line)) {
      const items: ListItemNode[] = []
      while (i < lines.length) {
        const m = lines[i].match(UL_RE)
        if (!m) break
        const content = m[1]
        const task = content.match(/^\[([ xX])\]\s+(.*)$/)
        if (task) {
          items.push({
            checked: task[1].toLowerCase() === 'x',
            children: parseInline(task[2]),
          })
        } else {
          items.push({ children: parseInline(content) })
        }
        i++
      }
      blocks.push({ type: 'list', ordered: false, items })
      continue
    }

    // Ordered list
    if (OL_RE.test(line)) {
      const items: ListItemNode[] = []
      while (i < lines.length) {
        const m = lines[i].match(OL_RE)
        if (!m) break
        items.push({ children: parseInline(m[1]) })
        i++
      }
      blocks.push({ type: 'list', ordered: true, items })
      continue
    }

    // Paragraph (join soft wraps cleanly, preserve explicit trailing two-space hard breaks)
    const paraLines: string[] = []
    while (i < lines.length && !isBlockStart(lines[i], lines[i + 1])) {
      paraLines.push(lines[i])
      i++
    }
    if (paraLines.length === 0) {
      paraLines.push(lines[i])
      i++
    }
    let joined = ''
    for (let k = 0; k < paraLines.length; k++) {
      const cur = paraLines[k]
      if (k === 0) {
        joined = cur.replace(/ {2,}$/, '')
      } else {
        const prevHadHardBreak = / {2,}$/.test(paraLines[k - 1])
        joined += (prevHadHardBreak ? '\n' : ' ') + cur.trimStart().replace(/ {2,}$/, '')
      }
    }
    blocks.push({ type: 'paragraph', children: parseInline(joined) })
  }

  return { blocks, fmTitle }
}

// ---------- Lightweight Inline Syntax Highlighter (for WeChat code blocks) ----------

const CODE_TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|import|from|export|default|async|await|type|interface|class|new|try|catch|throw|true|false|null|undefined|def|elif|pass|with|as|in|not|and|or|struct|fn|pub|impl|match|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|JOIN|ON)\b|\b\d+(?:\.\d+)?\b)/g

function highlightCodeInline(code: string, dark: boolean): string {
  const palette = dark
    ? {
        comment: '#7f8ea3',
        string: '#a3be8c',
        keyword: '#c792ea',
        number: '#f78c6c',
      }
    : {
        comment: '#6b7280',
        string: '#047857',
        keyword: '#4f46e5',
        number: '#b45309',
      }

  let out = ''
  let lastIndex = 0
  CODE_TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = CODE_TOKEN_RE.exec(code)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(code.slice(lastIndex, match.index))
    }
    const token = match[0]
    let color = ''
    if (token.startsWith('//') || token.startsWith('/*') || token.startsWith('#')) {
      color = palette.comment
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`')
    ) {
      color = palette.string
    } else if (/^\d/.test(token)) {
      color = palette.number
    } else {
      color = palette.keyword
    }
    out += `<span style="color:${color};">${escapeHtml(token)}</span>`
    lastIndex = match.index + token.length
  }
  if (lastIndex < code.length) {
    out += escapeHtml(code.slice(lastIndex))
  }
  return out
}

// ---------- Footnote Tracker ----------

interface FootnoteEntry {
  index: number
  label: string
  url: string
}

class FootnoteCollector {
  private map = new Map<string, FootnoteEntry>()
  readonly entries: FootnoteEntry[] = []

  add(label: string, url: string): number {
    const existing = this.map.get(url)
    if (existing) return existing.index
    const entry: FootnoteEntry = {
      index: this.entries.length + 1,
      label: label.trim() || url,
      url,
    }
    this.map.set(url, entry)
    this.entries.push(entry)
    return entry.index
  }
}

// ---------- Renderers ----------

function getWechatTheme(
  id: WechatThemeId,
  accentOverride: string | null,
  surfaceMode: 'export' | 'preview' = 'export',
): WechatThemeMeta {
  const base = WECHAT_THEMES.find((t) => t.id === id) ?? WECHAT_THEMES[0]
  const hasOverride = Boolean(accentOverride && /^#[0-9a-f]{6}$/i.test(accentOverride))
  const resolvedBase: WechatThemeMeta = hasOverride
    ? {
        ...base,
        accent: accentOverride!,
        quoteBorder: accentOverride!,
        inlineCodeColor: accentOverride!,
      }
    : base

  if (surfaceMode !== 'preview') return resolvedBase

  const neutralAccent = !hasOverride && (id === 'minimal' || id === 'editorial')
  const previewAccent = neutralAccent ? 'var(--pt-ink)' : resolvedBase.accent

  return {
    ...resolvedBase,
    accent: previewAccent,
    bg: 'var(--pt-surface-elevated)',
    text: 'var(--pt-ink)',
    muted: 'var(--pt-ink-muted)',
    headingColor: 'var(--pt-ink)',
    quoteBg: 'var(--pt-surface-alt)',
    quoteBorder: previewAccent,
    quoteText: 'var(--pt-ink-muted)',
    codeBg: 'var(--pt-surface-alt)',
    codeText: 'var(--pt-ink)',
    inlineCodeBg: 'var(--pt-surface-alt)',
    inlineCodeColor: previewAccent,
    borderColor: 'var(--pt-border)',
  }
}

function renderInlineSemantic(
  nodes: InlineNode[],
  options: PublishOptions,
): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return escapeHtml(n.value)
        case 'code':
          return `<code>${escapeHtml(n.value)}</code>`
        case 'strong':
          return `<strong>${renderInlineSemantic(n.children, options)}</strong>`
        case 'em':
          return `<em>${renderInlineSemantic(n.children, options)}</em>`
        case 'del':
          return `<s>${renderInlineSemantic(n.children, options)}</s>`
        case 'br':
          return '<br />'
        case 'image': {
          const safeSrc = sanitizeUrl(n.src)
          if (options.target === 'x') {
            return escapeHtml(
              `[${options.imagePlaceholderPrefix}${n.alt || safeSrc || 'image'}]`,
            )
          }
          if (!safeSrc) {
            return escapeHtml(`[${options.imagePlaceholderPrefix}${n.alt || 'image'}]`)
          }
          return `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(n.alt)}" />`
        }
        case 'link': {
          const inner = renderInlineSemantic(n.label, options)
          const safeHref = sanitizeUrl(n.href)
          if (!safeHref) return inner
          return `<a href="${escapeHtml(safeHref)}">${inner}</a>`
        }
      }
    })
    .join('')
}

function renderInlineWechat(
  nodes: InlineNode[],
  theme: WechatThemeMeta,
  footnotes: FootnoteCollector | null,
  options: PublishOptions,
): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return escapeHtml(n.value)
        case 'code':
          return `<code style="font-family:${MONO_FONT};font-size:0.88em;color:${theme.inlineCodeColor};background-color:${theme.inlineCodeBg};padding:2px 6px;border-radius:4px;">${escapeHtml(n.value)}</code>`
        case 'strong':
          return `<strong style="font-weight:700;color:${theme.headingColor};">${renderInlineWechat(n.children, theme, footnotes, options)}</strong>`
        case 'em':
          return `<em style="font-style:italic;">${renderInlineWechat(n.children, theme, footnotes, options)}</em>`
        case 'del':
          return `<span style="text-decoration:line-through;color:${theme.muted};">${renderInlineWechat(n.children, theme, footnotes, options)}</span>`
        case 'br':
          return '<br />'
        case 'image':
          return `<span style="color:${theme.muted};font-size:14px;">[${escapeHtml(options.imagePlaceholderPrefix)}${escapeHtml(n.alt || n.src || 'image')}]</span>`
        case 'link': {
          const inner = renderInlineWechat(n.label, theme, footnotes, options)
          const safeHref = sanitizeUrl(n.href)
          if (!safeHref) return inner
          if (footnotes && /^https?:\/\//i.test(safeHref)) {
            const idx = footnotes.add(inlineToPlain(n.label), safeHref)
            return `<span style="color:${theme.accent};border-bottom:1px solid ${theme.accent};padding-bottom:1px;">${inner}</span><sup style="color:${theme.accent};font-size:12px;font-weight:700;margin-left:2px;">[${idx}]</sup>`
          }
          return `<a href="${escapeHtml(safeHref)}" style="color:${theme.accent};text-decoration:underline;">${inner}</a>`
        }
      }
    })
    .join('')
}

function tableBlockToListItems(
  headers: InlineNode[][],
  rows: InlineNode[][][],
  colonSeparator: string,
): ListItemNode[] {
  return rows.map((row) => {
    const parts: InlineNode[] = []
    row.forEach((cell, idx) => {
      if (idx > 0) parts.push({ type: 'text', value: ' · ' })
      const hdr = headers[idx]
      const hdrText = hdr ? inlineToPlain(hdr).trim() : ''
      if (idx === 0) {
        parts.push({ type: 'strong', children: cell })
      } else if (hdrText) {
        parts.push({ type: 'text', value: `${hdrText}${colonSeparator}` })
        parts.push(...cell)
      } else {
        parts.push(...cell)
      }
    })
    return { children: parts }
  })
}

function renderWechatH2(
  content: string,
  theme: WechatThemeMeta,
  surfaceMode: 'export' | 'preview',
): string {
  const base = `font-family:${theme.headingFontFamily};font-weight:700;line-height:1.4;letter-spacing:-0.01em;`
  switch (theme.h2Style) {
    case 'underline':
      return `<h2 style="${base}font-size:20px;color:${theme.headingColor};margin:32px 0 14px 0;padding-bottom:8px;border-bottom:2px solid ${theme.accent};">${content}</h2>`
    case 'editorial':
      return `<h2 style="${base}font-size:21px;color:${theme.headingColor};margin:34px 0 14px 0;padding-top:14px;border-top:1px solid ${theme.borderColor};">${content}</h2>`
    case 'band':
      return `<h2 style="${base}font-size:19px;color:${surfaceMode === 'preview' ? 'var(--pt-surface-elevated)' : '#ffffff'};background-color:${theme.headingColor};margin:32px 0 16px 0;padding:8px 14px;border-left:4px solid ${theme.accent};">${content}</h2>`
    case 'pill':
      return `<h2 style="${base}font-size:19px;color:${theme.accent};background-color:${theme.quoteBg};margin:30px 0 14px 0;padding:7px 14px;border-radius:6px;border-left:3px solid ${theme.accent};">${content}</h2>`
    case 'bar':
    default:
      return `<h2 style="${base}font-size:20px;color:${theme.headingColor};margin:32px 0 14px 0;padding-left:12px;border-left:4px solid ${theme.accent};">${content}</h2>`
  }
}

function renderBlocksToPlain(blocks: BlockNode[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'heading':
          return b.rawText
        case 'paragraph':
          return inlineToPlain(b.children)
        case 'blockquote':
          return b.paragraphs.map((p) => inlineToPlain(p)).join('\n')
        case 'code':
          return b.code
        case 'hr':
          return '---'
        case 'list':
          return b.items
            .map((item, idx) => {
              const prefix =
                item.checked !== undefined
                  ? item.checked
                    ? '[x] '
                    : '[ ] '
                  : b.ordered
                    ? `${idx + 1}. `
                    : '• '
              return prefix + inlineToPlain(item.children)
            })
            .join('\n')
        case 'table':
          return [
            b.headers.map(inlineToPlain).join(' | '),
            ...b.rows.map((r) => r.map(inlineToPlain).join(' | ')),
          ].join('\n')
      }
    })
    .join('\n\n')
}

export function renderMarkdownForPublish(
  md: string,
  options: PublishOptions,
): PublishResult {
  const { blocks: rawBlocks, fmTitle } = parseMarkdownBlocks(md)

  let extractedTitle: string | null = fmTitle
  let firstH1Idx = -1

  for (let i = 0; i < rawBlocks.length; i++) {
    const b = rawBlocks[i]
    if (b.type === 'heading' && b.level === 1 && firstH1Idx === -1) {
      firstH1Idx = i
      extractedTitle = b.rawText
      break
    }
  }

  // Strip first H1 if requested (for X Articles / WeChat where Title has its own input field)
  const blocks: BlockNode[] = []
  for (let i = 0; i < rawBlocks.length; i++) {
    const b = rawBlocks[i]
    if (i === firstH1Idx && options.stripFirstH1) continue
    if (b.type === 'heading' && b.level === 1 && options.stripFirstH1) {
      // Demote any secondary H1 inside the body to H2
      blocks.push({ ...b, level: 2 })
    } else {
      blocks.push(b)
    }
  }

  // ----- WECHAT MP INLINE RENDERER -----
  if (options.target === 'wechat') {
    const surfaceMode = options.surfaceMode ?? 'export'
    const theme = getWechatTheme(
      options.wechatTheme,
      options.wechatAccentOverride,
      surfaceMode,
    )
    const footnotes = options.wechatFootnotes ? new FootnoteCollector() : null
    const pStyle = `margin:0 0 16px 0;font-family:${theme.fontFamily};font-size:${theme.fontSize}px;line-height:${theme.lineHeight};color:${theme.text};letter-spacing:0.015em;word-break:break-word;`
    const isDarkCode =
      surfaceMode === 'export' &&
      (theme.codeBg.toLowerCase().startsWith('#1') ||
        theme.codeBg.toLowerCase().startsWith('#0') ||
        theme.codeBg.toLowerCase().startsWith('#2'))

    const parts: string[] = []
    for (const block of blocks) {
      switch (block.type) {
        case 'heading': {
          const inner = renderInlineWechat(block.children, theme, footnotes, options)
          if (block.level === 1) {
            parts.push(
              `<h1 style="margin:8px 0 20px 0;font-family:${theme.headingFontFamily};font-size:24px;font-weight:700;line-height:1.35;color:${theme.headingColor};">${inner}</h1>`,
            )
          } else if (block.level === 2) {
            parts.push(renderWechatH2(inner, theme, surfaceMode))
          } else {
            parts.push(
              `<h3 style="margin:24px 0 10px 0;font-family:${theme.headingFontFamily};font-size:17px;font-weight:700;line-height:1.45;color:${theme.headingColor};">${inner}</h3>`,
            )
          }
          break
        }
        case 'paragraph': {
          const inner = renderInlineWechat(block.children, theme, footnotes, options)
          parts.push(`<p style="${pStyle}">${inner}</p>`)
          break
        }
        case 'blockquote': {
          const quoteParas = block.paragraphs
            .map(
              (p, idx) =>
                `<p style="margin:${idx === block.paragraphs.length - 1 ? '0' : '0 0 10px 0'};font-family:${theme.fontFamily};font-size:${theme.fontSize - 1}px;line-height:1.75;color:${theme.quoteText};">${renderInlineWechat(p, theme, footnotes, options)}</p>`,
            )
            .join('')
          parts.push(
            `<blockquote style="margin:20px 0;padding:14px 16px;border-left:3px solid ${theme.quoteBorder};background-color:${theme.quoteBg};color:${theme.quoteText};border-radius:0 6px 6px 0;">${quoteParas}</blockquote>`,
          )
          break
        }
        case 'code': {
          const highlighted = highlightCodeInline(block.code, isDarkCode)
          const langBar = block.lang
            ? `<p style="margin:0 0 8px 0;font-family:${MONO_FONT};font-size:12px;line-height:1.2;color:${isDarkCode ? '#94a3b8' : theme.muted};text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(block.lang)}</p>`
            : ''
          parts.push(
            `<pre style="margin:20px 0;padding:14px 16px;background-color:${theme.codeBg};color:${theme.codeText};border-radius:8px;border:1px solid ${isDarkCode ? '#2d3548' : theme.borderColor};overflow-x:auto;white-space:pre;word-wrap:normal;font-family:${MONO_FONT};font-size:13px;line-height:1.65;">${langBar}<code style="font-family:${MONO_FONT};font-size:13px;line-height:1.65;color:${theme.codeText};background-color:transparent;white-space:pre;">${highlighted}</code></pre>`,
          )
          break
        }
        case 'hr':
          parts.push(
            `<hr style="margin:26px 0;border:none;border-top:1px solid ${theme.borderColor};height:1px;" />`,
          )
          break
        case 'list': {
          const tag = block.ordered ? 'ol' : 'ul'
          const listType = block.ordered ? 'decimal' : 'disc'
          const itemsHtml = block.items
            .map((item) => {
              const checkPrefix =
                item.checked !== undefined
                  ? `<span style="font-family:${MONO_FONT};color:${item.checked ? theme.accent : theme.muted};margin-right:6px;">${item.checked ? '☑' : '☐'}</span>`
                  : ''
              return `<li style="margin:6px 0;font-family:${theme.fontFamily};font-size:${theme.fontSize}px;line-height:${theme.lineHeight};color:${theme.text};">${checkPrefix}${renderInlineWechat(item.children, theme, footnotes, options)}</li>`
            })
            .join('')
          parts.push(
            `<${tag} style="margin:0 0 18px 0;padding:0 0 0 22px;list-style-type:${listType};color:${theme.text};">${itemsHtml}</${tag}>`,
          )
          break
        }
        case 'table': {
          if (options.tableAsList) {
            const listItems = tableBlockToListItems(
              block.headers,
              block.rows,
              options.colonSeparator,
            )
            const itemsHtml = listItems
              .map(
                (item) =>
                  `<li style="margin:8px 0;font-family:${theme.fontFamily};font-size:${theme.fontSize - 1}px;line-height:1.75;color:${theme.text};">${renderInlineWechat(item.children, theme, footnotes, options)}</li>`,
              )
              .join('')
            parts.push(
              `<ul style="margin:16px 0 20px 0;padding:12px 16px 12px 28px;background-color:${theme.quoteBg};border-radius:8px;list-style-type:disc;color:${theme.text};">${itemsHtml}</ul>`,
            )
          } else {
            const thead = block.headers
              .map(
                (h, idx) =>
                  `<th style="padding:9px 10px;border:1px solid ${theme.borderColor};background-color:${theme.quoteBg};color:${theme.headingColor};font-family:${theme.fontFamily};font-size:14px;font-weight:700;text-align:${block.alignments[idx] ?? 'left'};">${renderInlineWechat(h, theme, footnotes, options)}</th>`,
              )
              .join('')
            const tbody = block.rows
              .map(
                (row) =>
                  `<tr>${row
                    .map(
                      (cell, idx) =>
                        `<td style="padding:8px 10px;border:1px solid ${theme.borderColor};background-color:${theme.bg};color:${theme.text};font-family:${theme.fontFamily};font-size:14px;line-height:1.6;text-align:${block.alignments[idx] ?? 'left'};">${renderInlineWechat(cell, theme, footnotes, options)}</td>`,
                    )
                    .join('')}</tr>`,
              )
              .join('')
            parts.push(
              `<table style="width:100%;border-collapse:collapse;margin:20px 0;font-family:${theme.fontFamily};font-size:14px;color:${theme.text};"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`,
            )
          }
          break
        }
      }
    }

    if (footnotes && footnotes.entries.length > 0) {
      parts.push(
        `<hr style="margin:28px 0 18px 0;border:none;border-top:1px solid ${theme.borderColor};height:1px;" />`,
      )
      parts.push(
        `<p style="margin:0 0 10px 0;font-family:${theme.headingFontFamily};font-size:14px;font-weight:700;color:${theme.headingColor};">${escapeHtml(options.footnotesTitle)}</p>`,
      )
      for (const entry of footnotes.entries) {
        parts.push(
          `<p style="margin:0 0 6px 0;font-family:${theme.fontFamily};font-size:13px;line-height:1.65;color:${theme.muted};word-break:break-all;"><strong style="color:${theme.accent};">[${entry.index}]</strong> ${escapeHtml(entry.label)}${escapeHtml(options.colonSeparator)}${escapeHtml(entry.url)}</p>`,
        )
      }
    }

    return {
      html: parts.join('\n'),
      plainText: renderBlocksToPlain(blocks),
      extractedTitle,
    }
  }

  // ----- X ARTICLES / GENERAL RICH TEXT / SEMANTIC HTML -----
  const parts: string[] = []
  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        // X Articles natively supports H2 (Section heading) and H3 (Subheading) cleanest
        const lvl =
          options.target === 'x'
            ? Math.min(3, Math.max(2, block.level))
            : Math.min(6, Math.max(1, block.level))
        parts.push(
          `<h${lvl}>${renderInlineSemantic(block.children, options)}</h${lvl}>`,
        )
        break
      }
      case 'paragraph':
        parts.push(`<p>${renderInlineSemantic(block.children, options)}</p>`)
        break
      case 'blockquote':
        parts.push(
          `<blockquote>${block.paragraphs
            .map((p) => `<p>${renderInlineSemantic(p, options)}</p>`)
            .join('')}</blockquote>`,
        )
        break
      case 'code': {
        const langAttr =
          block.lang && options.target !== 'x'
            ? ` class="language-${escapeHtml(block.lang)}"`
            : ''
        parts.push(`<pre><code${langAttr}>${escapeHtml(block.code)}</code></pre>`)
        break
      }
      case 'hr':
        parts.push('<hr />')
        break
      case 'list': {
        const tag = block.ordered ? 'ol' : 'ul'
        const itemsHtml = block.items
          .map((item) => {
            const prefix =
              item.checked !== undefined ? (item.checked ? '☑ ' : '☐ ') : ''
            return `<li>${prefix}${renderInlineSemantic(item.children, options)}</li>`
          })
          .join('')
        parts.push(`<${tag}>${itemsHtml}</${tag}>`)
        break
      }
      case 'table': {
        if (options.tableAsList) {
          const listItems = tableBlockToListItems(
            block.headers,
            block.rows,
            options.colonSeparator,
          )
          const itemsHtml = listItems
            .map((item) => `<li>${renderInlineSemantic(item.children, options)}</li>`)
            .join('')
          parts.push(`<ul>${itemsHtml}</ul>`)
        } else {
          const thead = block.headers
            .map(
              (h, idx) =>
                `<th style="text-align:${block.alignments[idx] ?? 'left'};">${renderInlineSemantic(h, options)}</th>`,
            )
            .join('')
          const tbody = block.rows
            .map(
              (row) =>
                `<tr>${row
                  .map(
                    (cell, idx) =>
                      `<td style="text-align:${block.alignments[idx] ?? 'left'};">${renderInlineSemantic(cell, options)}</td>`,
                  )
                  .join('')}</tr>`,
            )
            .join('')
          parts.push(`<table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`)
        }
        break
      }
    }
  }

  return {
    html: parts.join('\n'),
    plainText: renderBlocksToPlain(blocks),
    extractedTitle,
  }
}

export function buildStandaloneHtmlDocument(
  html: string,
  title: string,
  isWechatInline: boolean,
): string {
  const safeTitle = escapeHtml(title || 'Markdown Export')
  if (isWechatInline) {
    // WeChat-ready standalone file: zero <style>, zero class/id; body only centers local preview
    return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="max-width:680px;margin:0 auto;padding:28px 20px;background-color:#ffffff;">
${html}
</body>
</html>`
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    body { max-width: 720px; margin: 2.5rem auto; padding: 0 1.25rem; font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', sans-serif; line-height: 1.75; color: #18181b; }
    h1, h2, h3 { line-height: 1.35; margin-top: 1.8em; }
    blockquote { margin: 1.25em 0; padding: 0.75em 1em; border-left: 3px solid #18181b; background: #f4f4f5; color: #3f3f46; }
    pre { background: #18181b; color: #f4f4f5; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    code { font-family: ${MONO_FONT}; font-size: 0.9em; }
    table { border-collapse: collapse; width: 100%; margin: 1.25em 0; }
    th, td { border: 1px solid #d4d4d8; padding: 0.5rem 0.75rem; }
    th { background: #f4f4f5; }
  </style>
</head>
<body>
${html}
</body>
</html>`
}

/**
 * Writes rich HTML + plain text fallback to the system clipboard so X Articles,
 * WeChat MP, Notion, Feishu, and Gmail paste formatted headings, bold text,
 * blockquotes, lists, and inline styles directly.
 */
export async function copyRichHtmlToClipboard(
  html: string,
  plainText: string,
): Promise<'clipboard-item' | 'exec-command'> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      const wrappedHtml = `<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>`
      const item = new ClipboardItem({
        'text/html': new Blob([wrappedHtml], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      })
      await navigator.clipboard.write([item])
      return 'clipboard-item'
    } catch {
      // Fall through to DOM selection copy (e.g. Safari strict gesture / HTTP localhost)
    }
  }

  if (typeof document === 'undefined') {
    throw new Error('Clipboard unavailable')
  }

  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.position = 'fixed'
  host.style.left = '-99999px'
  host.style.top = '0'
  host.style.opacity = '0'
  host.style.pointerEvents = 'none'
  host.style.backgroundColor = '#ffffff'
  host.innerHTML = html
  document.body.appendChild(host)

  try {
    const selection = window.getSelection()
    if (!selection) throw new Error('Selection unavailable')
    const range = document.createRange()
    range.selectNodeContents(host)
    selection.removeAllRanges()
    selection.addRange(range)
    const ok = document.execCommand('copy')
    selection.removeAllRanges()
    if (!ok) throw new Error('execCommand copy failed')
    return 'exec-command'
  } finally {
    document.body.removeChild(host)
  }
}
