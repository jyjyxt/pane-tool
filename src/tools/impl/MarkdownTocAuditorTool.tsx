import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  Link2,
  ListTree,
  Sparkles,
} from 'lucide-react'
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SlugStyle = 'github' | 'gitlab' | 'obsidian'
type ListStyle = 'bullet' | 'numbered'

interface HeadingItem {
  level: number
  text: string
  cleanText: string
  slug: string
  line: number
}

interface AuditIssue {
  severity: 'warn' | 'error'
  line: number
  code:
    | 'multiple-h1'
    | 'skipped-level'
    | 'duplicate-slug'
    | 'broken-anchor'
    | 'missing-img-alt'
  detail: string
}

const SAMPLE_MARKDOWN = `# PaneTool Architecture Guide

Welcome to the local-first browser toolbox documentation. See [Deployment](#deployment-checklist) or [Broken Anchor](#non-existent-section) for details.

## Quick Start

Install dependencies and launch the dev server.

#### Skipped Level Example

Notice this jumped directly from H2 to H4!

\`\`\`markdown
# Heading inside a fenced code block (ignored!)
## Also ignored
\`\`\`

## Core Design Principles

![](https://example.com/diagram.png)

### Zero-Upload Local Processing

All transforms run inside the browser.

### Zero-Upload Local Processing

Duplicate heading titles automatically receive \`-1\` suffixes in GitHub & GitLab slugs.

## Deployment Checklist

1. Run \`pnpm validate:catalog\`
2. Run \`pnpm build\`
3. Verify [SEO Checks](https://panetool.com)
`

function stripInlineMarkdown(raw: string): string {
  const codeSpans: string[] = []
  let text = raw.replace(/(`+)([\s\S]+?)\1/g, (_m, _ticks, code: string) => {
    const idx = codeSpans.length
    codeSpans.push(code)
    return `\uE000${idx}\uE001`
  })

  text = text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, '')

  for (let pass = 0; pass < 3; pass++) {
    const next = text
      .replace(/~~([^\s~](?:[\s\S]*?[^\s~])?)~~/g, '$1')
      .replace(/\*\*([^\s*](?:[\s\S]*?[^\s*])?)\*\*/g, '$1')
      .replace(/(?<![\p{L}\p{N}_])__([^\s_](?:[\s\S]*?[^\s_])?)__(?![\p{L}\p{N}_])/gu, '$1')
      .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g, '$1')
      .replace(/(?<![\p{L}\p{N}_])_([^\s_](?:[\s\S]*?[^\s_])?)_(?![\p{L}\p{N}_])/gu, '$1')
    if (next === text) break
    text = next
  }

  return text
    .replace(/\uE000(\d+)\uE001/g, (_m, idx) => codeSpans[Number(idx)] ?? '')
    .trim()
}

function makeSlug(text: string, style: SlugStyle): string {
  if (style === 'obsidian') {
    return text.trim()
  }
  const lower = text.trim().toLowerCase()
  if (style === 'gitlab') {
    return lower
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
  }
  // GitHub flavor: keeps Unicode letters/numbers, spaces -> '-', keeps existing hyphens
  return lower
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}

function analyzeMarkdown(
  src: string,
  slugStyle: SlugStyle,
): {
  headings: HeadingItem[]
  issues: AuditIssue[]
  internalLinks: number
  externalLinks: number
  imageCount: number
} {
  const lines = src.split(/\r?\n/)
  const headings: HeadingItem[] = []
  const issues: AuditIssue[] = []
  const slugCounts = new Map<string, number>()

  let inFence = false
  let fenceChar = ''
  let h1Count = 0
  let prevLevel = 0

  const anchorRefs: Array<{ line: number; target: string }> = []
  let internalLinks = 0
  let externalLinks = 0
  let imageCount = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNum = i + 1

    // Track fenced code blocks (``` or ~~~)
    const fenceMatch = line.match(/^\s*(```+|~~~+)/)
    if (fenceMatch) {
      const ch = fenceMatch[1][0]
      if (!inFence) {
        inFence = true
        fenceChar = ch
      } else if (ch === fenceChar) {
        inFence = false
        fenceChar = ''
      }
      continue
    }
    if (inFence) continue

    // ATX headings (# .. ######)
    const hMatch = line.match(/^\s{0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/)
    if (hMatch) {
      const level = hMatch[1].length
      const rawText = hMatch[2]
      const cleanText = stripInlineMarkdown(rawText)
      const baseSlug = makeSlug(cleanText, slugStyle) || `section-${lineNum}`
      const seen = slugCounts.get(baseSlug) ?? 0
      slugCounts.set(baseSlug, seen + 1)
      const finalSlug = seen === 0 ? baseSlug : `${baseSlug}-${seen}`

      if (level === 1) {
        h1Count += 1
        if (h1Count > 1) {
          issues.push({
            severity: 'warn',
            line: lineNum,
            code: 'multiple-h1',
            detail: `H1 "${cleanText}" (#${h1Count})`,
          })
        }
      }

      if (prevLevel > 0 && level > prevLevel + 1) {
        issues.push({
          severity: 'warn',
          line: lineNum,
          code: 'skipped-level',
          detail: `H${prevLevel} → H${level} ("${cleanText}")`,
        })
      }

      if (seen > 0) {
        issues.push({
          severity: 'warn',
          line: lineNum,
          code: 'duplicate-slug',
          detail: `"${cleanText}" → #${finalSlug}`,
        })
      }

      prevLevel = level
      headings.push({
        level,
        text: rawText,
        cleanText,
        slug: finalSlug,
        line: lineNum,
      })
    }

    // Images ![alt](url)
    for (const imgM of line.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)) {
      imageCount += 1
      if (!imgM[1].trim()) {
        issues.push({
          severity: 'error',
          line: lineNum,
          code: 'missing-img-alt',
          detail: imgM[2].trim(),
        })
      }
    }

    // Links [text](url) excluding images
    const withoutImgs = line.replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    for (const linkM of withoutImgs.matchAll(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const target = linkM[2].trim()
      if (target.startsWith('#')) {
        internalLinks += 1
        anchorRefs.push({ line: lineNum, target: target.slice(1) })
      } else if (/^https?:\/\//i.test(target)) {
        externalLinks += 1
      }
    }
  }

  // Verify internal #anchor links against generated slugs
  const validSlugs = new Set(headings.map((h) => h.slug.toLowerCase()))
  for (const ref of anchorRefs) {
    const decoded = (() => {
      try {
        return decodeURIComponent(ref.target).toLowerCase()
      } catch {
        return ref.target.toLowerCase()
      }
    })()
    if (!validSlugs.has(decoded)) {
      issues.push({
        severity: 'error',
        line: ref.line,
        code: 'broken-anchor',
        detail: `#${ref.target}`,
      })
    }
  }

  return { headings, issues, internalLinks, externalLinks, imageCount }
}

const COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    loadDemo: string
    clearBtn: string
    optionsEyebrow: string
    optionsTitle: string
    slugStyleLabel: string
    listStyleLabel: string
    minDepthLabel: string
    maxDepthLabel: string
    wrapDetailsToggle: string
    injectMarkersToggle: string
    statHeadings: string
    statIssues: string
    statLinks: string
    statImages: string
    tocEyebrow: string
    tocTitle: string
    tabTocOnly: string
    tabFullDoc: string
    auditEyebrow: string
    auditTitle: string
    auditClean: string
    outlineEyebrow: string
    outlineTitle: string
    issueNames: Record<AuditIssue['code'], string>
  }
> = {
  en: {
    inputEyebrow: 'Markdown Document',
    inputTitle: 'Paste README, Docs, or Article Markdown',
    loadDemo: 'Load Sample Doc',
    clearBtn: 'Clear',
    optionsEyebrow: 'TOC Formatting',
    optionsTitle: 'Slug Rules & Depth Controls',
    slugStyleLabel: 'Anchor Slug Style',
    listStyleLabel: 'List Style',
    minDepthLabel: 'Min Heading Level',
    maxDepthLabel: 'Max Heading Level',
    wrapDetailsToggle: 'Wrap TOC inside collapsible <details> block',
    injectMarkersToggle: 'Wrap with <!-- toc --> / <!-- /toc --> markers',
    statHeadings: 'Headings',
    statIssues: 'Audit Findings',
    statLinks: 'Links (Int / Ext)',
    statImages: 'Images',
    tocEyebrow: 'Generated Table of Contents',
    tocTitle: 'Copy Ready-to-Paste TOC',
    tabTocOnly: 'TOC Snippet',
    tabFullDoc: 'Document + Updated TOC',
    auditEyebrow: 'Structure & Link Auditor',
    auditTitle: 'Heading Hierarchy & Broken Anchor Check',
    auditClean: 'Zero structural issues found — headings, anchors, and image alt text look clean!',
    outlineEyebrow: 'Interactive Outline',
    outlineTitle: 'Resolved Anchor Slugs',
    issueNames: {
      'multiple-h1': 'Multiple H1 headings',
      'skipped-level': 'Skipped heading level',
      'duplicate-slug': 'Duplicate heading title',
      'broken-anchor': 'Broken internal #anchor link',
      'missing-img-alt': 'Image missing alt text',
    },
  },
  'zh-CN': {
    inputEyebrow: 'Markdown 源文档',
    inputTitle: '粘贴 README、技术文档或博客正文',
    loadDemo: '加载示例文档',
    clearBtn: '清空',
    optionsEyebrow: '目录生成配置',
    optionsTitle: '锚点 Slug 规则与层级范围',
    slugStyleLabel: '平台锚点 Slug 规范',
    listStyleLabel: '列表风格',
    minDepthLabel: '起始标题级别',
    maxDepthLabel: '最大标题级别',
    wrapDetailsToggle: '使用可折叠 <details> 标签包裹目录',
    injectMarkersToggle: '附带 <!-- toc --> / <!-- /toc --> 自动更新标记',
    statHeadings: '标题总数',
    statIssues: '体检问题',
    statLinks: '链接（锚点 / 外链）',
    statImages: '图片数量',
    tocEyebrow: '生成的 Markdown 目录',
    tocTitle: '一键复制目录或回写全文',
    tabTocOnly: '仅目录片段',
    tabFullDoc: '自动注入后的完整文档',
    auditEyebrow: '结构与链接体检',
    auditTitle: '标题跳级、失效锚点与图片 Alt 巡检',
    auditClean: '未发现结构性问题：标题层级连续、页内锚点均有效、图片 Alt 完整！',
    outlineEyebrow: '大纲与锚点映射',
    outlineTitle: '标题层级与解析后的 Slug',
    issueNames: {
      'multiple-h1': '存在多个一级标题 (H1)',
      'skipped-level': '标题层级跳跃',
      'duplicate-slug': '重名标题（已自动加后缀）',
      'broken-anchor': '失效的页内 #锚点 链接',
      'missing-img-alt': '图片缺少 Alt 替代文本',
    },
  },
  ja: {
    inputEyebrow: 'Markdown ドキュメント',
    inputTitle: 'README や技術ドキュメントを貼り付け',
    loadDemo: 'サンプルを読み込む',
    clearBtn: 'クリア',
    optionsEyebrow: '目次生成オプション',
    optionsTitle: 'スラッグ規則・見出し階層',
    slugStyleLabel: 'アンカースラッグ方式',
    listStyleLabel: 'リスト形式',
    minDepthLabel: '最小見出しレベル',
    maxDepthLabel: '最大見出しレベル',
    wrapDetailsToggle: '<details> で折りたたみ可能な目次に包む',
    injectMarkersToggle: '<!-- toc --> / <!-- /toc --> マーカーを付与',
    statHeadings: '見出し数',
    statIssues: '監査アラート',
    statLinks: 'リンク（内部 / 外部）',
    statImages: '画像数',
    tocEyebrow: '生成された目次 (TOC)',
    tocTitle: 'コピー＆自動挿入出力',
    tabTocOnly: '目次スニペットのみ',
    tabFullDoc: '目次挿入済みドキュメント',
    auditEyebrow: '構造＆リンク監査',
    auditTitle: '見出し飛び級・リンク切れ・Alt チェック',
    auditClean: '問題は見つかりませんでした。見出し階層・内部リンク・画像 Alt は正常です。',
    outlineEyebrow: '見出しアウトライン',
    outlineTitle: '生成アンカースラッグ一覧',
    issueNames: {
      'multiple-h1': 'H1 見出しが複数存在',
      'skipped-level': '見出しレベルの飛び級',
      'duplicate-slug': '重複見出し（連番を自動付与）',
      'broken-anchor': '無効な内部 #アンカーリンク',
      'missing-img-alt': '画像の alt 属性が空',
    },
  },
}

export function MarkdownTocAuditorTool() {
  const copy = useLocalizedCopy(COPY)
  const [markdown, setMarkdown] = useState('')
  const [slugStyle, setSlugStyle] = useState<SlugStyle>('github')
  const [listStyle, setListStyle] = useState<ListStyle>('bullet')
  const [minDepth, setMinDepth] = useState(2)
  const [maxDepth, setMaxDepth] = useState(4)
  const [wrapDetails, setWrapDetails] = useState(false)
  const [withMarkers, setWithMarkers] = useState(true)
  const [outTab, setOutTab] = useState<'toc' | 'doc'>('toc')

  const analysis = useMemo(
    () => analyzeMarkdown(markdown, slugStyle),
    [markdown, slugStyle],
  )

  const filteredHeadings = useMemo(
    () =>
      analysis.headings.filter(
        (h) => h.level >= Math.min(minDepth, maxDepth) && h.level <= Math.max(minDepth, maxDepth),
      ),
    [analysis.headings, minDepth, maxDepth],
  )

  const tocSnippet = useMemo(() => {
    if (filteredHeadings.length === 0) return ''
    const baseLevel = Math.min(...filteredHeadings.map((h) => h.level))
    const lines = filteredHeadings.map((h, i) => {
      const indent = '  '.repeat(Math.max(0, h.level - baseLevel))
      const marker = listStyle === 'numbered' ? `${i + 1}.` : '-'
      const link =
        slugStyle === 'obsidian'
          ? `[[#${h.slug}]]`
          : `[${h.cleanText}](#${h.slug})`
      return `${indent}${marker} ${link}`
    })

    let body = lines.join('\n')
    if (wrapDetails) {
      body = `<details>\n<summary>Table of Contents</summary>\n\n${body}\n\n</details>`
    }
    if (withMarkers) {
      body = `<!-- toc -->\n${body}\n<!-- /toc -->`
    }
    return body
  }, [filteredHeadings, listStyle, slugStyle, wrapDetails, withMarkers])

  const fullDocWithToc = useMemo(() => {
    if (!tocSnippet) return markdown
    const markerRe = /<!--\s*toc\s*-->[\s\S]*?<!--\s*\/toc\s*-->/i
    if (markerRe.test(markdown)) {
      return markdown.replace(markerRe, () => tocSnippet)
    }
    // Insert right after first H1 if present, else prepend
    const firstH1 = analysis.headings.find((h) => h.level === 1)
    if (firstH1) {
      const lines = markdown.split(/\r?\n/)
      lines.splice(firstH1.line, 0, '', tocSnippet)
      return lines.join('\n')
    }
    return `${tocSnippet}\n\n${markdown}`
  }, [markdown, tocSnippet, analysis.headings])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statHeadings} value={analysis.headings.length} />
        <StatTile label={copy.statIssues} value={analysis.issues.length} />
        <StatTile
          label={copy.statLinks}
          value={`${analysis.internalLinks} / ${analysis.externalLinks}`}
        />
        <StatTile label={copy.statImages} value={analysis.imageCount} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.inputEyebrow}
          title={copy.inputTitle}
          className="lg:col-span-6"
          actions={
            <div className="flex gap-1.5">
              <ToolButton size="sm" variant="secondary" onClick={() => setMarkdown(SAMPLE_MARKDOWN)}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadDemo}</span>
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={() => setMarkdown('')}>
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={15}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            className="pt-mono text-xs"
            placeholder={SAMPLE_MARKDOWN}
          />
        </ToolPanel>

        <div className="space-y-4 lg:col-span-6">
          <ToolPanel eyebrow={copy.optionsEyebrow} title={copy.optionsTitle}>
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.slugStyleLabel}>
                <ToolSelect
                  value={slugStyle}
                  onChange={(e) => setSlugStyle(e.target.value as SlugStyle)}
                >
                  <option value="github">GitHub (GFM)</option>
                  <option value="gitlab">GitLab</option>
                  <option value="obsidian">Obsidian [[#Heading]]</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.listStyleLabel}>
                <ToolSelect
                  value={listStyle}
                  onChange={(e) => setListStyle(e.target.value as ListStyle)}
                >
                  <option value="bullet">Bulleted (- )</option>
                  <option value="numbered">Numbered (1. )</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.minDepthLabel}>
                <ToolSelect
                  value={String(minDepth)}
                  onChange={(e) => setMinDepth(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      H{n}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.maxDepthLabel}>
                <ToolSelect
                  value={String(maxDepth)}
                  onChange={(e) => setMaxDepth(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      H{n}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <ToolToggle
                checked={wrapDetails}
                onChange={setWrapDetails}
                label={copy.wrapDetailsToggle}
              />
              <ToolToggle
                checked={withMarkers}
                onChange={setWithMarkers}
                label={copy.injectMarkersToggle}
              />
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.tocEyebrow}
            title={copy.tocTitle}
            actions={
              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  size="sm"
                  variant={outTab === 'toc' ? 'primary' : 'ghost'}
                  onClick={() => setOutTab('toc')}
                >
                  <ListTree className="h-3.5 w-3.5" />
                  <span>{copy.tabTocOnly}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={outTab === 'doc' ? 'primary' : 'ghost'}
                  onClick={() => setOutTab('doc')}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>{copy.tabFullDoc}</span>
                </ToolButton>
              </div>
            }
          >
            <CodeOutput
              value={outTab === 'toc' ? tocSnippet : fullDocWithToc}
              className="max-h-56 overflow-auto"
            />
          </ToolPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.auditEyebrow}
          title={copy.auditTitle}
          className="lg:col-span-6"
        >
          {!markdown.trim() ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">—</p>
          ) : analysis.issues.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-3.5 py-3 text-xs font-medium text-[var(--pt-success)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{copy.auditClean}</span>
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-auto pr-1">
              {analysis.issues.map((issue, idx) => (
                <div
                  key={`${issue.code}-${issue.line}-${idx}`}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        issue.severity === 'error'
                          ? 'text-[var(--pt-danger)]'
                          : 'text-[var(--pt-accent)]'
                      }`}
                    />
                    <div>
                      <div className="font-semibold text-[var(--pt-ink)]">
                        {copy.issueNames[issue.code]}
                      </div>
                      <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {issue.detail}
                      </div>
                    </div>
                  </div>
                  <ToolBadge tone={issue.severity === 'error' ? 'danger' : 'accent'}>
                    L{issue.line}
                  </ToolBadge>
                </div>
              ))}
            </div>
          )}
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.outlineEyebrow}
          title={copy.outlineTitle}
          className="lg:col-span-6"
        >
          <div className="max-h-72 space-y-1.5 overflow-auto pr-1">
            {analysis.headings.map((h) => (
              <div
                key={`${h.line}-${h.slug}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] px-2.5 py-1.5 text-xs"
                style={{ paddingLeft: `${10 + (h.level - 1) * 14}px` }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ToolBadge tone="neutral">H{h.level}</ToolBadge>
                  <span className="truncate font-medium text-[var(--pt-ink)]">
                    {h.cleanText}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="hidden items-center gap-1 pt-mono text-xs text-[var(--pt-ink-muted)] sm:inline-flex">
                    <Link2 className="h-3 w-3" />#{h.slug}
                  </span>
                  <CopyButton value={`#${h.slug}`} label="" />
                </div>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
