import { ClipboardPaste, Download, FileCode2, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type HeadingStyle = 'atx' | 'setext'
type BulletMarker = '-' | '*' | '+'

interface ConvertOptions {
  headingStyle: HeadingStyle
  bulletMarker: BulletMarker
  keepImages: boolean
  keepLinks: boolean
  gfmTables: boolean
  codeFence: '```' | '~~~'
  stripEmptyLines: boolean
}

function collapseInlineSpaces(text: string): string {
  return text.replace(/[ \t\r\n]+/g, ' ')
}

function escapeMdInline(text: string): string {
  return text.replace(/([\\`*_[\]])/g, '\\$1')
}

function detectCodeLanguage(el: Element): string {
  const cls = `${el.getAttribute('class') ?? ''} ${el.parentElement?.getAttribute('class') ?? ''}`
  const m = cls.match(/(?:language-|lang-)([a-zA-Z0-9_+-]+)/)
  return m ? m[1].toLowerCase() : ''
}

const HARD_BREAK = '\uE000__PT_BR__\uE000'

function tableToMarkdown(table: Element, opts: ConvertOptions): string {
  const rows: string[][] = []
  const trList = Array.from(table.querySelectorAll('tr')).filter(
    (tr) => tr.closest('table') === table,
  )
  for (const tr of trList) {
    const cells = Array.from(tr.children).filter(
      (c) => c.tagName === 'TH' || c.tagName === 'TD',
    )
    if (cells.length === 0) continue
    rows.push(
      cells.map((cell) =>
        convertChildren(cell, opts, 0)
          .replaceAll(HARD_BREAK, '')
          .replace(/\r?\n+/g, ' ')
          .replace(/\|/g, '\\|')
          .trim(),
      ),
    )
  }
  if (rows.length === 0) return ''
  const colCount = Math.max(...rows.map((r) => r.length))
  const padRow = (r: string[]) => {
    const copy = [...r]
    while (copy.length < colCount) copy.push('')
    return `| ${copy.join(' | ')} |`
  }
  const header = padRow(rows[0])
  const sep = `| ${Array(colCount).fill('---').join(' | ')} |`
  const body = rows.slice(1).map(padRow)
  return `\n\n${[header, sep, ...body].join('\n')}\n\n`
}

function convertNode(node: Node, opts: ConvertOptions, listDepth: number): string {
  if (node.nodeType === 3) {
    const raw = node.textContent ?? ''
    if (!raw.trim()) {
      return /\s/.test(raw) ? ' ' : ''
    }
    return collapseInlineSpaces(raw)
  }
  if (node.nodeType !== 1) return ''

  const el = node as Element
  const tag = el.tagName.toLowerCase()

  if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg' || tag === 'head') {
    return ''
  }

  if (tag === 'br') return `${HARD_BREAK}\n`
  if (tag === 'hr') return '\n\n---\n\n'

  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag[1])
    const content = convertChildren(el, opts, listDepth).trim()
    if (!content) return ''
    if (opts.headingStyle === 'setext' && (level === 1 || level === 2)) {
      const bar = (level === 1 ? '=' : '-').repeat(Math.max(3, Math.min(40, content.length)))
      return `\n\n${content}\n${bar}\n\n`
    }
    return `\n\n${'#'.repeat(level)} ${content}\n\n`
  }

  if (tag === 'p') {
    const content = convertChildren(el, opts, listDepth).trim()
    return content ? `\n\n${content}\n\n` : ''
  }

  if (tag === 'strong' || tag === 'b') {
    const content = convertChildren(el, opts, listDepth).trim()
    return content ? `**${content}**` : ''
  }

  if (tag === 'em' || tag === 'i') {
    const content = convertChildren(el, opts, listDepth).trim()
    return content ? `*${content}*` : ''
  }

  if (tag === 'del' || tag === 's' || tag === 'strike') {
    const content = convertChildren(el, opts, listDepth).trim()
    return content ? `~~${content}~~` : ''
  }

  if (tag === 'code') {
    if (el.parentElement?.tagName.toLowerCase() === 'pre') {
      return el.textContent ?? ''
    }
    const text = (el.textContent ?? '').replace(/\r?\n/g, ' ')
    if (!text) return ''
    const backtickRuns = text.match(/`+/g)
    const maxRun = backtickRuns ? Math.max(...backtickRuns.map((r) => r.length)) : 0
    const fence = '`'.repeat(maxRun + 1)
    const needsPad =
      text.startsWith('`') ||
      text.endsWith('`') ||
      (text.startsWith(' ') && text.endsWith(' ') && text.trim().length > 0)
    return needsPad ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`
  }

  if (tag === 'pre') {
    const codeChildren = el.querySelectorAll('code')
    const lang = detectCodeLanguage(codeChildren.length === 1 ? codeChildren[0] : el)
    const rawCode = el.textContent ?? ''
    const trimmed = rawCode.replace(/^\n+|\n+$/g, '')
    const fenceChar = opts.codeFence[0]
    const fenceRx = fenceChar === '`' ? /`+/g : /~+/g
    const runs = trimmed.match(fenceRx)
    const maxRun = runs ? Math.max(...runs.map((r) => r.length)) : 0
    const fence = fenceChar.repeat(Math.max(opts.codeFence.length, maxRun + 1))
    return `\n\n${fence}${lang}\n${trimmed}\n${fence}\n\n`
  }

  if (tag === 'blockquote') {
    const inner = convertChildren(el, opts, listDepth).trim()
    if (!inner) return ''
    const quoted = inner
      .split('\n')
      .map((line) => (line.trim() ? `> ${line}` : '>'))
      .join('\n')
    return `\n\n${quoted}\n\n`
  }

  if (tag === 'a') {
    const label = convertChildren(el, opts, listDepth).trim()
    const href = (el.getAttribute('href') ?? '').trim()
    if (!opts.keepLinks || !href || href.startsWith('javascript:')) {
      return label
    }
    const title = (el.getAttribute('title') ?? '').trim()
    const titlePart = title ? ` "${title.replace(/"/g, '\\"')}"` : ''
    return `[${label || href}](${href}${titlePart})`
  }

  if (tag === 'img') {
    if (!opts.keepImages) return ''
    const src = (el.getAttribute('src') ?? '').trim()
    if (!src) return ''
    const alt = escapeMdInline((el.getAttribute('alt') ?? '').trim())
    return `![${alt}](${src})`
  }

  if (tag === 'ul' || tag === 'ol') {
    const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'li')
    const rawStart = el.getAttribute('start')
    const parsedStart = rawStart !== null ? Number.parseInt(rawStart, 10) : Number.NaN
    const startNum = Number.isNaN(parsedStart) ? 1 : parsedStart
    const lines = items.map((li, idx) => {
      const checkbox = li.querySelector(':scope > input[type="checkbox"]') as HTMLInputElement | null
      const marker = tag === 'ol' ? `${startNum + idx}. ` : `${opts.bulletMarker} `
      const prefix = checkbox
        ? `${opts.bulletMarker} [${checkbox.checked ? 'x' : ' '}] `
        : marker
      const contIndent = ' '.repeat(checkbox ? `${opts.bulletMarker} `.length : marker.length)
      let text = ''
      for (const child of Array.from(li.childNodes)) {
        if (
          child.nodeType === 1 &&
          (child as Element).tagName.toLowerCase() === 'input' &&
          (child as Element).getAttribute('type') === 'checkbox'
        ) {
          continue
        }
        const part = convertNode(child, opts, listDepth + 1)
        if (!part) continue
        if (!text) {
          const cleanedStart = part.replace(/^[ \t\n]+/, '')
          if (cleanedStart) text = cleanedStart
          continue
        }
        if (/^[ \t]+$/.test(part) && text.endsWith('\n')) {
          continue
        }
        if (part.startsWith('\n')) {
          text = text.replace(/[ \t]+$/, '')
          const trailingNl = text.match(/\n+$/)?.[0].length ?? 0
          const leadingNl = part.match(/^\n+/)?.[0].length ?? 0
          const totalNl = Math.min(2, trailingNl + leadingNl)
          text = text.replace(/\n+$/, '') + '\n'.repeat(totalNl) + part.replace(/^\n+/, '')
        } else {
          text += part
        }
      }
      text = text.replace(/\n+$/, '').replace(/[ \t]+$/, '')
      return text
        .split('\n')
        .map((line, lineIdx) => {
          if (lineIdx === 0) return `${prefix}${line}`
          return line ? `${contIndent}${line}` : ''
        })
        .join('\n')
    })
    return listDepth === 0 ? `\n\n${lines.join('\n')}\n\n` : `\n${lines.join('\n')}`
  }

  if (tag === 'table') {
    if (opts.gfmTables) return tableToMarkdown(el, opts)
    return `\n\n${convertChildren(el, opts, listDepth).trim()}\n\n`
  }

  if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main' || tag === 'header' || tag === 'footer') {
    const inner = convertChildren(el, opts, listDepth).trim()
    return inner ? `\n\n${inner}\n\n` : ''
  }

  return convertChildren(el, opts, listDepth)
}

function convertChildren(parent: Element, opts: ConvertOptions, listDepth: number): string {
  return Array.from(parent.childNodes)
    .map((child) => convertNode(child, opts, listDepth))
    .join('')
}

function cleanupMarkdown(raw: string): string {
  const rawLines = raw.split('\n')
  const out: string[] = []
  let inFence: { char: string; len: number } | null = null
  let prevBlank = false

  for (const line of rawLines) {
    if (inFence) {
      out.push(line)
      prevBlank = false
      const closeMatch = line.match(/^(?:[ \t>]*)(`{3,}|~{3,})[ \t]*$/)
      if (
        closeMatch &&
        closeMatch[1][0] === inFence.char &&
        closeMatch[1].length >= inFence.len
      ) {
        inFence = null
      }
      continue
    }

    const openMatch = line.match(/^(?:[ \t>]*)((`{3,})([^`]*)|(~{3,})(.*))$/)
    if (openMatch) {
      const fenceSeq = openMatch[2] ?? openMatch[4]
      inFence = { char: fenceSeq[0], len: fenceSeq.length }
      out.push(line)
      prevBlank = false
      continue
    }

    const hasHardBreak = line.endsWith(HARD_BREAK)
    let cleanedLine = (
      hasHardBreak
        ? `${line.slice(0, -HARD_BREAK.length).replace(/[ \t]+$/, '')}  `
        : line.replace(/[ \t]+$/, '')
    ).replaceAll(HARD_BREAK, '')
    if (out.length === 0 && !hasHardBreak) {
      cleanedLine = cleanedLine.replace(/^[ \t]+/, '')
    }

    const isBlank = !hasHardBreak && cleanedLine === ''
    if (isBlank) {
      if (out.length === 0 || prevBlank) continue
      out.push('')
      prevBlank = true
    } else {
      out.push(cleanedLine)
      prevBlank = false
    }
  }

  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop()
  }
  return out.join('\n')
}

function htmlToMarkdown(html: string, opts: ConvertOptions): string {
  if (!html.trim()) return ''
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '').trim()
  }
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  const raw = convertChildren(doc.body, opts, 0)
  return cleanupMarkdown(raw)
}

const SAMPLE_HTML = `<article>
  <h1>PaneTool Release Notes</h1>
  <p>Convert <strong>rich text</strong>, <em>documentation</em>, or messy <code>HTML</code> into clean <a href="https://panetool.com">Markdown</a> locally.</p>
  <h2>Key Highlights</h2>
  <ul>
    <li><input type="checkbox" checked /> Zero server upload — 100% browser DOM parsing</li>
    <li><input type="checkbox" checked /> Preserves <strong>GFM tables</strong>, nested lists, and fenced code blocks</li>
    <li><input type="checkbox" /> Supports direct rich-text clipboard paste (Notion / Docs / Web)</li>
  </ul>
  <blockquote>
    <p>Tip: Paste copied webpage content into the Rich Text box to capture underlying HTML automatically.</p>
  </blockquote>
  <table>
    <thead>
      <tr><th>Feature</th><th>Status</th><th>Notes</th></tr>
    </thead>
    <tbody>
      <tr><td>Tables</td><td>GFM</td><td>Pipe-escaped automatically</td></tr>
      <tr><td>Code</td><td>Fenced</td><td>Detects <code>language-*</code> classes</td></tr>
    </tbody>
  </table>
  <pre><code class="language-ts">export const greeting = (name: string) =&gt; \`Hello, \${name}!\`</code></pre>
</article>`

const COPY: Record<
  LocaleId,
  {
    richPasteHint: string
    richPastePlaceholder: string
    htmlTitle: string
    mdTitle: string
    headingStyle: string
    bulletStyle: string
    codeFence: string
    keepLinks: string
    keepImages: string
    gfmTables: string
    loadSample: string
    clearBtn: string
    downloadMd: string
    statHtmlChars: string
    statMdChars: string
    statRatio: string
    statLines: string
    pastedBadge: string
  }
> = {
  en: {
    richPasteHint: 'Paste formatted web pages, Notion, or Google Docs here to capture HTML automatically',
    richPastePlaceholder: 'Click here and press Cmd/Ctrl+V to paste rich text from any webpage...',
    htmlTitle: 'HTML Source Input',
    mdTitle: 'Clean Markdown Output',
    headingStyle: 'Headings',
    bulletStyle: 'List Bullet',
    codeFence: 'Code Fence',
    keepLinks: 'Keep links',
    keepImages: 'Keep images',
    gfmTables: 'GFM tables',
    loadSample: 'Load Sample',
    clearBtn: 'Clear',
    downloadMd: 'Download .md',
    statHtmlChars: 'HTML Size',
    statMdChars: 'Markdown Size',
    statRatio: 'Reduction',
    statLines: 'MD Lines',
    pastedBadge: 'Rich HTML Captured',
  },
  'zh-CN': {
    richPasteHint: '直接从网页、公众号、Notion 或飞书复制内容粘贴到此处，自动提取底层 HTML 转 Markdown',
    richPastePlaceholder: '点击这里按 Cmd/Ctrl+V 直接粘贴富文本网页内容…',
    htmlTitle: 'HTML 源码输入',
    mdTitle: '干净 Markdown 输出',
    headingStyle: '标题风格',
    bulletStyle: '列表符号',
    codeFence: '代码围栏',
    keepLinks: '保留超链接',
    keepImages: '保留图片',
    gfmTables: '转为 GFM 表格',
    loadSample: '载入示例',
    clearBtn: '清空',
    downloadMd: '下载 .md',
    statHtmlChars: 'HTML 字符数',
    statMdChars: 'Markdown 字符数',
    statRatio: '体积精简',
    statLines: '输出行数',
    pastedBadge: '已捕获富文本 HTML',
  },
  ja: {
    richPasteHint: 'Webページ・Notion・Googleドキュメントからコピーしたリッチテキストを貼り付けると自動でHTMLを取得します',
    richPastePlaceholder: 'ここをクリックして Cmd/Ctrl+V でリッチテキストを貼り付け...',
    htmlTitle: 'HTML ソース入力',
    mdTitle: 'Markdown 出力',
    headingStyle: '見出し形式',
    bulletStyle: '箇条書き記号',
    codeFence: 'コードフェンス',
    keepLinks: 'リンクを保持',
    keepImages: '画像を保持',
    gfmTables: 'GFM テーブル変換',
    loadSample: 'サンプル読込',
    clearBtn: 'クリア',
    downloadMd: '.md 保存',
    statHtmlChars: 'HTML 文字数',
    statMdChars: 'Markdown 文字数',
    statRatio: '削減率',
    statLines: '出力行数',
    pastedBadge: 'リッチ HTML 取得済',
  },
}

export function HtmlToMarkdownTool() {
  const copy = useLocalizedCopy(COPY)
  const [mounted, setMounted] = useState(false)
  const [html, setHtml] = useState('')
  const [pastedNotice, setPastedNotice] = useState(false)
  const [richHasContent, setRichHasContent] = useState(false)
  const richBoxRef = useRef<HTMLDivElement>(null)
  const [opts, setOpts] = useState<ConvertOptions>({
    headingStyle: 'atx',
    bulletMarker: '-',
    keepImages: true,
    keepLinks: true,
    gfmTables: true,
    codeFence: '```',
    stripEmptyLines: true,
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  const markdown = useMemo(() => {
    if (!mounted) return ''
    return htmlToMarkdown(html, opts)
  }, [html, opts, mounted])

  const reductionPct =
    html.length > 0 ? Math.max(0, Math.round(((html.length - markdown.length) / html.length) * 100)) : 0

  const handleRichPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const pastedHtml = e.clipboardData.getData('text/html')
    const pastedPlain = e.clipboardData.getData('text/plain')
    if (pastedHtml) {
      e.preventDefault()
      setHtml(pastedHtml)
      e.currentTarget.innerHTML = ''
      setRichHasContent(false)
      setPastedNotice(true)
      window.setTimeout(() => setPastedNotice(false), 2500)
    } else if (pastedPlain) {
      e.preventDefault()
      setHtml(pastedPlain)
      e.currentTarget.innerHTML = ''
      setRichHasContent(false)
    }
  }

  const handleDownload = () => {
    if (!markdown) return
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'converted.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="CLIPBOARD RICH TEXT" title={copy.richPasteHint}>
        <div className="relative">
          <div
            ref={richBoxRef}
            contentEditable
            suppressContentEditableWarning
            aria-label={copy.richPastePlaceholder}
            onPaste={handleRichPaste}
            onInput={(e) => {
              const target = e.currentTarget
              const hasRealContent =
                (target.textContent ?? '').length > 0 ||
                target.querySelector('img,table,hr,pre,blockquote') !== null
              if (hasRealContent) {
                setHtml(target.innerHTML)
                setRichHasContent(true)
              } else {
                target.innerHTML = ''
                setHtml('')
                setRichHasContent(false)
              }
            }}
            className="min-h-[60px] cursor-text rounded-xl border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/70 px-4 py-3 text-xs text-[var(--pt-ink)] outline-none focus:border-[var(--pt-accent)]"
          />
          <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-between gap-2 px-4 py-3 text-xs text-[var(--pt-ink-muted)]">
            {!richHasContent ? (
              <span className="inline-flex items-center gap-2">
                <ClipboardPaste className="h-4 w-4 text-[var(--pt-accent)]" />
                {copy.richPastePlaceholder}
              </span>
            ) : (
              <span />
            )}
            {pastedNotice && <ToolBadge tone="success">{copy.pastedBadge}</ToolBadge>}
          </div>
        </div>
      </ToolPanel>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <ToolField label={copy.headingStyle} className="w-32">
            <ToolSelect
              value={opts.headingStyle}
              onChange={(e) =>
                setOpts((p) => ({ ...p, headingStyle: e.target.value as HeadingStyle }))
              }
              className="py-1.5 text-xs"
            >
              <option value="atx">ATX (# H1)</option>
              <option value="setext">Setext (===)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.bulletStyle} className="w-24">
            <ToolSelect
              value={opts.bulletMarker}
              onChange={(e) =>
                setOpts((p) => ({ ...p, bulletMarker: e.target.value as BulletMarker }))
              }
              className="py-1.5 text-xs"
            >
              <option value="-">- dash</option>
              <option value="*">* star</option>
              <option value="+">+ plus</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.codeFence} className="w-28">
            <ToolSelect
              value={opts.codeFence}
              onChange={(e) =>
                setOpts((p) => ({ ...p, codeFence: e.target.value as '```' | '~~~' }))
              }
              className="py-1.5 text-xs"
            >
              <option value="```">``` backtick</option>
              <option value="~~~">~~~ tilde</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ToolToggle
            checked={opts.keepLinks}
            onChange={(v) => setOpts((p) => ({ ...p, keepLinks: v }))}
            label={copy.keepLinks}
          />
          <ToolToggle
            checked={opts.keepImages}
            onChange={(v) => setOpts((p) => ({ ...p, keepImages: v }))}
            label={copy.keepImages}
          />
          <ToolToggle
            checked={opts.gfmTables}
            onChange={(v) => setOpts((p) => ({ ...p, gfmTables: v }))}
            label={copy.gfmTables}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statHtmlChars} value={html.length.toLocaleString()} />
        <StatTile label={copy.statMdChars} value={markdown.length.toLocaleString()} />
        <StatTile label={copy.statRatio} value={`${reductionPct}%`} />
        <StatTile label={copy.statLines} value={markdown ? markdown.split('\n').length : 0} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow="HTML"
          title={copy.htmlTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton size="sm" variant="ghost" onClick={() => setHtml(SAMPLE_HTML)}>
                <FileCode2 className="h-3.5 w-3.5" />
                {copy.loadSample}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setHtml('')
                  if (richBoxRef.current) richBoxRef.current.innerHTML = ''
                  setRichHasContent(false)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={16}
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            placeholder={SAMPLE_HTML}
            className="pt-mono text-xs"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow="MARKDOWN"
          title={copy.mdTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton size="sm" variant="ghost" onClick={handleDownload} disabled={!markdown}>
                <Download className="h-3.5 w-3.5" />
                {copy.downloadMd}
              </ToolButton>
              <CopyButton value={markdown} />
            </div>
          }
        >
          <CodeOutput
            value={markdown}
            copyable={false}
            className="min-h-[340px] max-h-[520px] overflow-auto"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
