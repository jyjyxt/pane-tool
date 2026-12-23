import { Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_MD = `## PaneTool Markdown Studio

Write **clean** *Markdown* with \`inline code\`, [links](https://panetool.com), and live HTML preview.

### Key Features
- [x] 100% browser-local rendering
- [x] GFM tables, checklists, and fenced code blocks
- [ ] Zero telemetry or cloud uploads

> Good tools stay quiet until you need them.

| Format | Speed | Privacy |
| :--- | :---: | ---: |
| Markdown | Instant | 100% Local |
| HTML Export | Instant | 100% Local |

\`\`\`ts
export const greet = (name: string) => \`Hello, \${name}!\`
\`\`\`
`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    previewTab: string
    htmlTab: string
    downloadMd: string
    downloadHtml: string
    sampleBtn: string
    clearBtn: string
    editorLabel: string
    previewLabel: string
    htmlLabel: string
    wordsStat: string
    charsStat: string
    readStat: string
    minUnit: string
  }
> = {
  en: {
    eyebrow: 'Markdown Studio',
    title: 'Live Markdown Editor & HTML Exporter',
    previewTab: 'Rendered Preview',
    htmlTab: 'Raw HTML',
    downloadMd: 'Download .md',
    downloadHtml: 'Download .html',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    editorLabel: 'Markdown Source',
    previewLabel: 'Live Preview',
    htmlLabel: 'Generated HTML',
    wordsStat: 'Words / CJK',
    charsStat: 'Characters',
    readStat: 'Est. Reading Time',
    minUnit: 'min',
  },
  'zh-CN': {
    eyebrow: 'Markdown 写作台',
    title: 'Markdown 实时双栏预览与 HTML 导出',
    previewTab: '实时渲染预览',
    htmlTab: 'HTML 源码',
    downloadMd: '下载 .md',
    downloadHtml: '下载 .html',
    sampleBtn: '示例',
    clearBtn: '清空',
    editorLabel: 'Markdown 原文',
    previewLabel: '实时排版预览',
    htmlLabel: '生成的 HTML 代码',
    wordsStat: '词数 / 汉字',
    charsStat: '总字符数',
    readStat: '预计阅读时间',
    minUnit: '分钟',
  },
  ja: {
    eyebrow: 'Markdown エディタ',
    title: 'Markdown リアルタイムプレビュー & HTML 出力',
    previewTab: 'プレビュー',
    htmlTab: 'HTML ソース',
    downloadMd: '.md 保存',
    downloadHtml: '.html 保存',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    editorLabel: 'Markdown 入力',
    previewLabel: 'リアルタイムプレビュー',
    htmlLabel: '生成された HTML',
    wordsStat: '単語・文字',
    charsStat: '総文字数',
    readStat: '読了目安',
    minUnit: '分',
  },
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim()
  if (/^(https?:|mailto:|#|\/)/i.test(trimmed)) return escapeHtml(trimmed)
  return '#'
}

function formatEmphasis(escaped: string): string {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w])__([^_]+)__(?!\w)/g, '$1<strong>$2</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/(^|[^\w])_([^_]+)_(?!\w)/g, '$1<em>$2</em>')
}

function renderInline(text: string): string {
  const codeSlots: string[] = []
  const withCodeSlots = text.replace(/`([^`]+)`/g, (_, code: string) => {
    const idx = codeSlots.length
    codeSlots.push(`<code>${escapeHtml(code)}</code>`)
    return `\u0000CODE${idx}\u0000`
  })

  const restoreCode = (s: string) =>
    s.replace(/\u0000CODE(\d+)\u0000/g, (_, i: string) => codeSlots[Number(i)] ?? '')

  const linkSlots: string[] = []
  const withLinkSlots = withCodeSlots.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_, label: string, href: string) => {
      const idx = linkSlots.length
      const renderedLabel = restoreCode(formatEmphasis(escapeHtml(label)))
      const cleanHref = href.replace(/\u0000CODE(\d+)\u0000/g, '')
      linkSlots.push(
        `<a href="${sanitizeUrl(cleanHref)}" target="_blank" rel="noopener noreferrer">${renderedLabel}</a>`,
      )
      return `\u0000LINK${idx}\u0000`
    },
  )

  const out = restoreCode(formatEmphasis(escapeHtml(withLinkSlots)))
  return out.replace(/\u0000LINK(\d+)\u0000/g, (_, i: string) => linkSlots[Number(i)] ?? '')
}

function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n?|\u2028|\u2029/g, '\n').split('\n')
  const html: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (!line.trim()) {
      i++
      continue
    }

    // Fenced code block
    const fence = line.match(/^```(\w*)/)
    if (fence) {
      const lang = fence[1] ? ` class="language-${escapeHtml(fence[1])}"` : ''
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(escapeHtml(lines[i]))
        i++
      }
      i++
      html.push(`<pre><code${lang}>${codeLines.join('\n')}</code></pre>`)
      continue
    }

    // Headings
    const hMatch = line.match(/^(#{1,6})\s+([\s\S]*)$/)
    if (hMatch) {
      const lvl = hMatch[1].length
      html.push(`<h${lvl}>${renderInline(hMatch[2])}</h${lvl}>`)
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      html.push('<hr />')
      i++
      continue
    }

    // Blockquote
    if (line.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''))
        i++
      }
      html.push(`<blockquote><p>${quoteLines.map(renderInline).join('<br />')}</p></blockquote>`)
      continue
    }

    // GFM Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
      const headers = parseRow(line)
      i += 2
      const bodyRows: string[][] = []
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        bodyRows.push(parseRow(lines[i]))
        i++
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`
      const tbody = `<tbody>${bodyRows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`
      html.push(`<table>${thead}${tbody}</table>`)
      continue
    }

    // Unordered list / checklist
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\s*[-*+]\s+/, '')
        const task = content.match(/^\[([ xX])\]\s+(.*)$/)
        if (task) {
          const checked = task[1].toLowerCase() === 'x'
          items.push(
            `<li><input type="checkbox" disabled ${checked ? 'checked' : ''} /> ${renderInline(task[2])}</li>`,
          )
        } else {
          items.push(`<li>${renderInline(content)}</li>`)
        }
        i++
      }
      html.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`)
        i++
      }
      html.push(`<ol>${items.join('')}</ol>`)
      continue
    }

    // Paragraph
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|```|>|\s*[-*+]\s|\s*\d+\.\s)/.test(lines[i])
    ) {
      para.push(lines[i])
      i++
    }
    if (para.length === 0) {
      para.push(lines[i])
      i++
    }
    html.push(`<p>${renderInline(para.join(' '))}</p>`)
  }

  return html.join('\n')
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function MarkdownEditorTool() {
  const copy = useLocalizedCopy(COPY)
  const [markdown, setMarkdown] = useState('')
  useRelayedText('markdown-live-editor', setMarkdown)
  const [view, setView] = useState<'preview' | 'html'>('preview')

  const renderedHtml = useMemo(() => markdownToHtml(markdown), [markdown])

  const stats = useMemo(() => {
    const cjk = (markdown.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) ?? []).length
    const latinWords = (markdown.replace(/[\u4e00-\u9fff\u3040-\u30ff]/g, ' ').match(/[a-zA-Z0-9_]+/g) ?? []).length
    const totalWords = cjk + latinWords
    const mins = totalWords === 0 ? 0 : Math.max(1, Math.ceil(totalWords / 250))
    return { totalWords, chars: markdown.length, mins }
  }, [markdown])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={view === 'preview' ? 'primary' : 'ghost'}
              onClick={() => setView('preview')}
            >
              {copy.previewTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={view === 'html' ? 'primary' : 'ghost'}
              onClick={() => setView('html')}
            >
              {copy.htmlTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => downloadTextFile('document.md', markdown, 'text/markdown;charset=utf-8')}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadMd}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() =>
                downloadTextFile(
                  'document.html',
                  `<!doctype html><html><head><meta charset="utf-8"><title>Markdown Export</title><style>body{max-width:760px;margin:2rem auto;padding:0 1rem;font-family:system-ui,sans-serif;line-height:1.7}pre{background:#f4f4f5;padding:1rem;overflow:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d4d4d8;padding:.4rem .6rem}</style></head><body>${renderedHtml}</body></html>`,
                  'text/html;charset=utf-8',
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadHtml}</span>
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setMarkdown(SAMPLE_MD)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setMarkdown('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label={copy.wordsStat} value={String(stats.totalWords)} />
          <StatTile label={copy.charsStat} value={String(stats.chars)} />
          <StatTile label={copy.readStat} value={`~${stats.mins} ${copy.minUnit}`} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.editorLabel}>
            <ToolTextarea
              rows={18}
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              placeholder={SAMPLE_MD}
              className="pt-mono text-xs"
            />
          </ToolField>

          {view === 'preview' ? (
            <ToolField label={copy.previewLabel}>
              <div
                className="min-h-[410px] overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-5 text-sm leading-relaxed text-[var(--pt-ink)] [&_a]:text-[var(--pt-accent)] [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--pt-accent)] [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-[var(--pt-surface-alt)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:font-bold [&_hr]:my-4 [&_hr]:border-[var(--pt-border)] [&_li]:my-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2.5 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:bg-[var(--pt-surface-alt)] [&_pre]:p-3 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[var(--pt-border)] [&_td]:px-2.5 [&_td]:py-1.5 [&_th]:border [&_th]:border-[var(--pt-border)] [&_th]:bg-[var(--pt-surface-alt)] [&_th]:px-2.5 [&_th]:py-1.5 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
            </ToolField>
          ) : (
            <ToolField label={copy.htmlLabel}>
              <CodeOutput value={renderedHtml} className="min-h-[410px]" />
            </ToolField>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
