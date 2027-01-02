import { Check, Copy, Download, SlidersHorizontal, Upload, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ToolButton, ToolPanel, cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { downloadText } from '#/lib/download'
import {
  WECHAT_ACCENT_SWATCHES,
  WECHAT_THEMES,
  buildStandaloneHtmlDocument,
  copyRichHtmlToClipboard,
  renderMarkdownForPublish,
  type PublishTarget,
  type WechatThemeId,
} from '#/tools/markdown/publishRenderer'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_MD: Record<LocaleId, string> = {
  en: `# Why AI-Generated UIs Look Generic

Most AI-built interfaces share the same giveaway traits: purple gradients, bloated helper copy, and nested form cards.

> Don't prompt with vague adjectives—constrain the layout with explicit design-engineering rules.

## 1. Cut 75% of the Noise
- Remove taglines, helper text, and secondary badges
- Replace generic form stacks with one focused action
- Align live numbers with \`tabular-nums\`

## 2. Platform Compatibility

| Platform | Paste Strategy | Tables |
| :--- | :--- | :--- |
| X Articles | Clean semantic HTML | Auto-converted to list |
| WeChat MP | Per-element inline CSS | Styled table or list |
| Notion / Email | Clean rich HTML | Native table |

More references at [PaneTool](https://panetool.com).

\`\`\`ts
export const formatMetric = (ms: number) => \`\${Math.round(ms)} ms\`
\`\`\`
`,
  'zh-CN': `# 为什么 AI 写的界面一眼廉价？

打开最近的新工具，十个里有八个长一模一样：紫蓝渐变按钮、大圆角磨砂卡片，标题底下还垫着一行没人看的废话副标题。

> 不要用形容词向 AI 祈祷，要用精准的设计工程约束下刀。

## 一、先砍掉 75% 冗余
- 删掉多余标语、辅助文案、次级徽章和紫蓝渐变
- 用单焦点核心交互替代“上传框 + 下拉菜单 + 大蓝按钮”套壳表单
- 动态数字一律加上 \`tabular-nums\`，防止左右跳动

## 二、多平台粘贴适配

| 平台 | 粘贴策略 | 表格与外链 |
| :--- | :--- | :--- |
| X Articles | 干净语义 HTML | 表格自动转列表、首行标题拆出 |
| 微信公众号 | 逐元素内联样式 | 外链自动转脚注、代码块横滑 |
| 通用富文本 | 标准富文本剪贴板 | 兼容飞书、Notion、邮件 |

更多示例见 [PaneTool](https://panetool.com)。

\`\`\`ts
export const formatReadTime = (words: number) => \`约 \${Math.max(1, Math.ceil(words / 250))} 分钟\`
\`\`\`
`,
  ja: `# AI生成UIが安っぽく見える理由

多くのAI生成ページは、紫グラデーション・冗長な補助文・画一的なフォーム構成になりがちです。

> 曖昧な形容詞ではなく、明確なデザイン制約で構造を固定する。

## 1. 余分なノイズを75%削る
- 冗長なタグラインと装飾グラデーションを削除する
- 汎用フォームではなく主要アクションに集中する
- 動的数値は \`tabular-nums\` で揃える

## 2. 配信先ごとのペースト対策

| 配信先 | 出力形式 | テーブル・リンク |
| :--- | :--- | :--- |
| X Articles | 軽量セマンティックHTML | テーブルを自動でリスト化 |
| WeChat公式 | 全要素インラインCSS | 外部リンクを末尾脚注化 |
| 汎用リッチテキスト | 標準リッチHTML | Notion・メールにそのまま貼付 |

詳細は [PaneTool](https://panetool.com) を参照してください。

\`\`\`ts
export const estimateMinutes = (chars: number) => Math.max(1, Math.ceil(chars / 400))
\`\`\`
`,
}

interface CopyBundle {
  tabs: Record<PublishTarget, string>
  themes: Record<WechatThemeId, string>
  copyPrimary: Record<PublishTarget, string>
  copiedPrimary: string
  copyFailed: string
  copyTitle: string
  copiedTitle: string
  placeholder: string
  loadSample: string
  clear: string
  settingsTitle: string
  stripH1: string
  tableAsList: string
  footnotes: string
  accentColor: string
  accentDefault: string
  importMd: string
  exportMd: string
  exportHtml: string
  copyHtmlSource: string
  copiedHtmlSource: string
  wordsUnit: string
  minUnit: string
  footnotesTitle: string
  imagePlaceholderPrefix: string
  colonSeparator: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    tabs: { x: 'X Articles', wechat: 'WeChat', rich: 'Rich Text' },
    themes: {
      minimal: 'Minimal',
      editorial: 'Editorial',
      tech: 'Tech',
      business: 'Business',
      wired: 'Feature',
      paper: 'Paper',
    },
    copyPrimary: {
      x: 'Copy for X',
      wechat: 'Copy for WeChat',
      rich: 'Copy Rich Text',
    },
    copiedPrimary: 'Copied',
    copyFailed: 'Copy failed',
    copyTitle: 'Copy title',
    copiedTitle: 'Copied',
    placeholder: 'Paste or write Markdown here… (or drop a .md file)',
    loadSample: 'Sample',
    clear: 'Clear',
    settingsTitle: 'Options & Export',
    stripH1: 'Split 1st H1 title',
    tableAsList: 'Convert tables to lists',
    footnotes: 'Links as end footnotes',
    accentColor: 'Accent',
    accentDefault: 'Auto',
    importMd: 'Import .md',
    exportMd: 'Download .md',
    exportHtml: 'Download .html',
    copyHtmlSource: 'Copy raw HTML',
    copiedHtmlSource: 'HTML copied',
    wordsUnit: 'words',
    minUnit: 'min',
    footnotesTitle: 'References',
    imagePlaceholderPrefix: 'Image: ',
    colonSeparator: ': ',
  },
  'zh-CN': {
    tabs: { x: 'X Articles', wechat: '微信公众号', rich: '通用富文本' },
    themes: {
      minimal: '极简',
      editorial: '专栏',
      tech: '技术',
      business: '商业',
      wired: '专题',
      paper: '暖纸',
    },
    copyPrimary: {
      x: '复制 X 富文本',
      wechat: '复制公众号排版',
      rich: '复制富文本',
    },
    copiedPrimary: '已复制',
    copyFailed: '复制受限',
    copyTitle: '复制标题',
    copiedTitle: '已复制',
    placeholder: '粘贴或输入 Markdown（支持直接拖入 .md 文件）…',
    loadSample: '示例',
    clear: '清空',
    settingsTitle: '排版选项与导出',
    stripH1: '抽离首行 H1 标题',
    tableAsList: '表格转列表',
    footnotes: '外链转文末脚注',
    accentColor: '强调色',
    accentDefault: '默认',
    importMd: '导入 .md',
    exportMd: '下载 .md',
    exportHtml: '下载 .html',
    copyHtmlSource: '复制 HTML 源码',
    copiedHtmlSource: '已复制 HTML',
    wordsUnit: '字',
    minUnit: '分钟',
    footnotesTitle: '参考链接',
    imagePlaceholderPrefix: '图片：',
    colonSeparator: '：',
  },
  ja: {
    tabs: { x: 'X Articles', wechat: 'WeChat', rich: 'リッチテキスト' },
    themes: {
      minimal: 'ミニマル',
      editorial: 'コラム',
      tech: '技術',
      business: 'ビジネス',
      wired: '特集',
      paper: '紙',
    },
    copyPrimary: {
      x: 'X 用にコピー',
      wechat: 'WeChat 用にコピー',
      rich: 'リッチテキストをコピー',
    },
    copiedPrimary: 'コピー済み',
    copyFailed: 'コピー失敗',
    copyTitle: 'タイトルコピー',
    copiedTitle: 'コピー済み',
    placeholder: 'Markdown を貼り付けまたは入力（.md ドロップ対応）…',
    loadSample: 'サンプル',
    clear: 'クリア',
    settingsTitle: 'オプション・出力',
    stripH1: '先頭 H1 をタイトル分離',
    tableAsList: '表をリスト変換',
    footnotes: '外部リンクを脚注化',
    accentColor: 'アクセント',
    accentDefault: '標準',
    importMd: '.md 読込',
    exportMd: '.md 保存',
    exportHtml: '.html 保存',
    copyHtmlSource: 'HTML をコピー',
    copiedHtmlSource: 'コピー済み',
    wordsUnit: '字',
    minUnit: '分',
    footnotesTitle: '参考リンク',
    imagePlaceholderPrefix: '画像：',
    colonSeparator: '：',
  },
}

const VALID_TARGETS = new Set<PublishTarget>(['x', 'wechat', 'rich'])

function readInitialTarget(locale: LocaleId): PublishTarget {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const raw = (params.get('s') || params.get('style') || '').toLowerCase()
    if (VALID_TARGETS.has(raw as PublishTarget)) {
      return raw as PublishTarget
    }
  }
  return locale === 'zh-CN' ? 'wechat' : 'x'
}

export function MarkdownEditorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [target, setTarget] = useState<PublishTarget>(() => readInitialTarget(locale))
  const [markdown, setMarkdown] = useState('')
  useRelayedText('markdown-live-editor', setMarkdown)
  const deferredMarkdown = useDeferredValue(markdown)

  const [stripFirstH1, setStripFirstH1] = useState(true)
  const [xTableAsList, setXTableAsList] = useState(true)
  const [wechatTableAsList, setWechatTableAsList] = useState(false)
  const [wechatTheme, setWechatTheme] = useState<WechatThemeId>('minimal')
  const [wechatAccent, setWechatAccent] = useState<string | null>(null)
  const [wechatFootnotes, setWechatFootnotes] = useState(true)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'error'>('idle')
  const [titleCopied, setTitleCopied] = useState(false)
  const [htmlCopied, setHtmlCopied] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const copyTimerRef = useRef<number | null>(null)
  const titleTimerRef = useRef<number | null>(null)
  const htmlTimerRef = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const settingsRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
      if (titleTimerRef.current) window.clearTimeout(titleTimerRef.current)
      if (htmlTimerRef.current) window.clearTimeout(htmlTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!settingsOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [settingsOpen])

  const handleSelectTarget = (next: PublishTarget) => {
    setTarget(next)
    setCopyStatus('idle')
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('s', next)
      url.searchParams.delete('style')
      window.history.replaceState(null, '', url.toString())
    }
  }

  const activeStripFirstH1 =
    target === 'x' || target === 'wechat' ? stripFirstH1 : false
  const activeTableAsList =
    target === 'x' ? xTableAsList : target === 'wechat' ? wechatTableAsList : false

  const publishBaseOptions = useMemo(
    () => ({
      target,
      stripFirstH1: activeStripFirstH1,
      tableAsList: activeTableAsList,
      wechatTheme,
      wechatAccentOverride: wechatAccent,
      wechatFootnotes,
      footnotesTitle: copy.footnotesTitle,
      imagePlaceholderPrefix: copy.imagePlaceholderPrefix,
      colonSeparator: copy.colonSeparator,
    }),
    [
      target,
      activeStripFirstH1,
      activeTableAsList,
      wechatTheme,
      wechatAccent,
      wechatFootnotes,
      copy.footnotesTitle,
      copy.imagePlaceholderPrefix,
      copy.colonSeparator,
    ],
  )

  const rendered = useMemo(
    () =>
      renderMarkdownForPublish(deferredMarkdown, {
        ...publishBaseOptions,
        surfaceMode: 'export',
      }),
    [deferredMarkdown, publishBaseOptions],
  )

  const previewHtml = useMemo(
    () =>
      target === 'wechat'
        ? renderMarkdownForPublish(deferredMarkdown, {
            ...publishBaseOptions,
            surfaceMode: 'preview',
          }).html
        : rendered.html,
    [deferredMarkdown, publishBaseOptions, target, rendered.html],
  )

  const stats = useMemo(() => {
    const cjk = (deferredMarkdown.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) ?? []).length
    const latin = (
      deferredMarkdown.replace(/[\u4e00-\u9fff\u3040-\u30ff]/g, ' ').match(/[a-zA-Z0-9_]+/g) ??
      []
    ).length
    const total = cjk + latin
    const mins = total === 0 ? 0 : Math.max(1, Math.ceil(total / 250))
    return { total, mins }
  }, [deferredMarkdown])

  const hasContent = deferredMarkdown.trim().length > 0

  const handlePrimaryCopy = async () => {
    if (!rendered.html) return
    try {
      await copyRichHtmlToClipboard(rendered.html, rendered.plainText)
      trackToolOutput('copy')
      setCopyStatus('ok')
    } catch {
      setCopyStatus('error')
    }
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 1800)
  }

  const handleCopyTitle = async () => {
    if (!rendered.extractedTitle) return
    try {
      await navigator.clipboard.writeText(rendered.extractedTitle)
      trackToolOutput('copy')
      setTitleCopied(true)
      if (titleTimerRef.current) window.clearTimeout(titleTimerRef.current)
      titleTimerRef.current = window.setTimeout(() => setTitleCopied(false), 1600)
    } catch {
      // ignore
    }
  }

  const handleCopyRawHtml = async () => {
    if (!rendered.html) return
    try {
      await navigator.clipboard.writeText(rendered.html)
      trackToolOutput('copy')
      setHtmlCopied(true)
      if (htmlTimerRef.current) window.clearTimeout(htmlTimerRef.current)
      htmlTimerRef.current = window.setTimeout(() => setHtmlCopied(false), 1600)
    } catch {
      // ignore
    }
  }

  const handleFileLoad = async (file: File | null | undefined) => {
    if (!file) return
    try {
      setMarkdown(await file.text())
    } catch {
      // ignore
    }
  }

  const handleDownloadHtml = () => {
    if (!rendered.html) return
    const doc = buildStandaloneHtmlDocument(
      rendered.html,
      rendered.extractedTitle || 'article',
      target === 'wechat',
    )
    const slug = target === 'wechat' ? `wechat-${wechatTheme}` : 'article'
    downloadText(doc, `${slug}.html`, 'text/html;charset=utf-8', { brand: true })
  }

  const showSplitTitle =
    Boolean(rendered.extractedTitle) && activeStripFirstH1

  return (
    <ToolPanel className="flex flex-1 flex-col gap-3">
      {/* Single slim top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)] pb-3">
        <div
          className="inline-flex items-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5"
          role="tablist"
          aria-label="Target platform"
        >
          {(['x', 'wechat', 'rich'] as const).map((tabId) => {
            const active = target === tabId
            return (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTarget(tabId)}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                {copy.tabs[tabId]}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <ToolButton
            size="sm"
            variant="primary"
            disabled={!hasContent}
            onClick={handlePrimaryCopy}
          >
            {copyStatus === 'ok' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>
              {copyStatus === 'ok'
                ? copy.copiedPrimary
                : copyStatus === 'error'
                  ? copy.copyFailed
                  : copy.copyPrimary[target]}
            </span>
          </ToolButton>

          <div ref={settingsRef} className="relative">
            <ToolButton
              size="sm"
              variant={settingsOpen ? 'secondary' : 'ghost'}
              aria-label={copy.settingsTitle}
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen((v) => !v)}
              className="px-2.5"
            >
              {settingsOpen ? (
                <X className="h-3.5 w-3.5" />
              ) : (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              )}
            </ToolButton>

            {settingsOpen && (
              <div className="absolute right-0 z-30 mt-2 w-64 space-y-3 rounded-xl border border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] p-3.5 text-xs shadow-lg">
                <div className="space-y-2">
                  {(target === 'x' || target === 'wechat') && (
                    <label className="flex cursor-pointer items-center justify-between gap-2 text-[var(--pt-ink)]">
                      <span>{copy.stripH1}</span>
                      <input
                        type="checkbox"
                        checked={stripFirstH1}
                        onChange={(e) => setStripFirstH1(e.target.checked)}
                        className="accent-[var(--pt-accent)]"
                      />
                    </label>
                  )}

                  {target === 'x' && (
                    <label className="flex cursor-pointer items-center justify-between gap-2 text-[var(--pt-ink)]">
                      <span>{copy.tableAsList}</span>
                      <input
                        type="checkbox"
                        checked={xTableAsList}
                        onChange={(e) => setXTableAsList(e.target.checked)}
                        className="accent-[var(--pt-accent)]"
                      />
                    </label>
                  )}

                  {target === 'wechat' && (
                    <>
                      <label className="flex cursor-pointer items-center justify-between gap-2 text-[var(--pt-ink)]">
                        <span>{copy.footnotes}</span>
                        <input
                          type="checkbox"
                          checked={wechatFootnotes}
                          onChange={(e) => setWechatFootnotes(e.target.checked)}
                          className="accent-[var(--pt-accent)]"
                        />
                      </label>

                      <label className="flex cursor-pointer items-center justify-between gap-2 text-[var(--pt-ink)]">
                        <span>{copy.tableAsList}</span>
                        <input
                          type="checkbox"
                          checked={wechatTableAsList}
                          onChange={(e) => setWechatTableAsList(e.target.checked)}
                          className="accent-[var(--pt-accent)]"
                        />
                      </label>

                      <div className="pt-1">
                        <div className="mb-1.5 flex items-center justify-between text-[var(--pt-ink-muted)]">
                          <span>{copy.accentColor}</span>
                          {wechatAccent && (
                            <button
                              type="button"
                              onClick={() => setWechatAccent(null)}
                              className="cursor-pointer text-[0.75rem] underline hover:text-[var(--pt-ink)]"
                            >
                              {copy.accentDefault}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {WECHAT_ACCENT_SWATCHES.map((swatch) => {
                            const selected = wechatAccent === swatch
                            return (
                              <button
                                key={swatch}
                                type="button"
                                aria-label={swatch}
                                onClick={() => setWechatAccent(selected ? null : swatch)}
                                className={cn(
                                  'h-5 w-5 cursor-pointer rounded-full border-2 transition-transform',
                                  selected
                                    ? 'scale-110 border-[var(--pt-ink)]'
                                    : 'border-black/15 hover:scale-105',
                                )}
                                style={{ backgroundColor: swatch }}
                              />
                            )
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-1 border-t border-[var(--pt-border)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click()
                      setSettingsOpen(false)
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                    <span>{copy.importMd}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasContent}
                    onClick={() => void handleCopyRawHtml()}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {htmlCopied ? (
                      <Check className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                    )}
                    <span>{htmlCopied ? copy.copiedHtmlSource : copy.copyHtmlSource}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasContent}
                    onClick={() => {
                      downloadText(markdown, 'article.md', 'text/markdown;charset=utf-8', {
                        brand: true,
                      })
                      setSettingsOpen(false)
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                    <span>{copy.exportMd}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasContent}
                    onClick={() => {
                      handleDownloadHtml()
                      setSettingsOpen(false)
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                    <span>{copy.exportHtml}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="hidden"
          onChange={(e) => {
            void handleFileLoad(e.target.files?.[0])
            e.currentTarget.value = ''
          }}
        />
      </div>

      {/* Dual-pane writing & WYSIWYG stage */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:min-h-0 lg:grid-cols-2">
        {/* Left: Distraction-free Markdown editor */}
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault()
              setDragOver(true)
            }
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault()
              setDragOver(false)
              void handleFileLoad(e.dataTransfer.files?.[0])
            }
          }}
          className={cn(
            'flex min-h-[300px] flex-col overflow-hidden rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] transition-colors sm:min-h-[420px] lg:h-[calc(100svh-17.5rem)] lg:min-h-[560px]',
            dragOver && 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/25',
          )}
        >
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder={copy.placeholder}
            spellCheck={false}
            className="pt-mono w-full flex-1 resize-none bg-transparent p-3.5 text-sm leading-7 text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-muted)] focus:outline-none sm:p-5"
          />

          <div className="flex items-center justify-between border-t border-[var(--pt-border)] px-3.5 py-2 text-[0.75rem] text-[var(--pt-ink-muted)]">
            <span className="pt-mono tabular-nums">
              {stats.total > 0 ? `${stats.total} ${copy.wordsUnit} · ${stats.mins} ${copy.minUnit}` : 'Markdown'}
            </span>
            <div className="flex items-center gap-3">
              {hasContent && (
                <button
                  type="button"
                  onClick={() => {
                    setMarkdown('')
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  className="cursor-pointer hover:text-[var(--pt-ink)]"
                >
                  {copy.clear}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Clean destination preview sheet (borderless on mobile to avoid double padding) */}
        <div
          className="flex min-h-[340px] flex-col overflow-hidden border-t border-[var(--pt-border)] pt-3 text-[var(--pt-ink)] sm:min-h-[420px] sm:rounded-[var(--pt-radius-input)] sm:border sm:bg-[var(--pt-surface-elevated)] sm:pt-0 lg:h-[calc(100svh-17.5rem)] lg:min-h-[560px]"
        >
          {target === 'wechat' && (
            <div className="flex items-center gap-1 overflow-x-auto pb-2 sm:border-b sm:border-[var(--pt-border)] sm:bg-[var(--pt-surface-alt)] sm:px-3 sm:py-1.5">
              {WECHAT_THEMES.map((t) => {
                const active = wechatTheme === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWechatTheme(t.id)}
                    className={cn(
                      'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                        : 'border-transparent text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full ring-1 ring-current/20"
                      style={{ backgroundColor: t.accent }}
                    />
                    <span>{copy.themes[t.id]}</span>
                  </button>
                )
              })}
            </div>
          )}

          <div
            className={cn(
              'flex-1 overflow-auto',
              target === 'wechat'
                ? 'py-2 sm:bg-[var(--pt-surface-alt)] sm:p-5'
                : 'py-2 sm:p-6',
            )}
          >
            {!hasContent ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-center sm:min-h-[420px]">
                <button
                  type="button"
                  onClick={() => setMarkdown(SAMPLE_MD[locale])}
                  className="cursor-pointer rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-border-strong)]"
                >
                  {copy.loadSample}
                </button>
              </div>
            ) : target === 'wechat' ? (
              <article className="sm:mx-auto sm:max-w-[440px] sm:rounded-xl sm:border sm:border-[var(--pt-border)] sm:bg-[var(--pt-surface-elevated)] sm:px-6 sm:py-7">
                {showSplitTitle && rendered.extractedTitle && (
                  <header className="mb-5 flex items-start justify-between gap-2 border-b border-[var(--pt-border)] pb-4">
                    <div className="text-[20px] font-bold leading-snug text-[var(--pt-ink)]">
                      {rendered.extractedTitle}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyTitle}
                      className="mt-0.5 shrink-0 cursor-pointer rounded-md border border-[var(--pt-border)] px-2 py-1 text-[0.75rem] font-medium text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]"
                    >
                      {titleCopied ? copy.copiedTitle : copy.copyTitle}
                    </button>
                  </header>
                )}
                <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
              </article>
            ) : (
              <article className="mx-auto max-w-[680px]">
                {showSplitTitle && rendered.extractedTitle && (
                  <header className="mb-5 flex items-start justify-between gap-3 border-b border-[var(--pt-border)] pb-4">
                    <div className="text-2xl font-bold leading-tight text-[var(--pt-ink)]">
                      {rendered.extractedTitle}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyTitle}
                      className="mt-1 shrink-0 cursor-pointer rounded-md border border-[var(--pt-border)] px-2.5 py-1 text-[0.75rem] font-medium text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]"
                    >
                      {titleCopied ? copy.copiedTitle : copy.copyTitle}
                    </button>
                  </header>
                )}
                <div
                  className="text-[15px] leading-[1.8] text-[var(--pt-ink)] [&_a]:text-[var(--pt-accent)] [&_a]:underline [&_blockquote]:my-4 [&_blockquote]:border-l-[3px] [&_blockquote]:border-[var(--pt-accent)] [&_blockquote]:pl-4 [&_blockquote]:text-[var(--pt-ink-muted)] [&_code]:rounded [&_code]:bg-[var(--pt-surface-alt)] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_h1]:mb-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mt-6 [&_h2]:mb-2.5 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_hr]:my-6 [&_hr]:border-[var(--pt-border)] [&_li]:my-1.5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-3 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-[var(--pt-border)] [&_pre]:bg-[var(--pt-surface-alt)] [&_pre]:p-4 [&_pre]:text-[var(--pt-ink)] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[var(--pt-border)] [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-[var(--pt-border)] [&_th]:bg-[var(--pt-surface-alt)] [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </article>
            )}
          </div>
        </div>
      </div>
    </ToolPanel>
  )
}
