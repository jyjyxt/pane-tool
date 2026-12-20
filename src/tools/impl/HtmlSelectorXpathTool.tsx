import { Code2, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type QueryMode = 'css' | 'xpath'
type ExtractMode = 'text' | 'innerHTML' | 'outerHTML' | 'attr'
type ExportFormat = 'lines' | 'json' | 'csv'

interface SamplePreset {
  id: string
  label: Record<LocaleId, string>
  cssQuery: string
  xpathQuery: string
  extractMode: ExtractMode
  attrName: string
  html: string
}

const PRESETS: SamplePreset[] = [
  {
    id: 'ecommerce',
    label: { en: 'Product Cards', 'zh-CN': '商品卡片', ja: '商品カード' },
    cssQuery: 'article.product[data-stock="in"] .price',
    xpathQuery: '//article[@data-stock="in"]//span[contains(@class, "price")]',
    extractMode: 'text',
    attrName: 'href',
    html: `<section class="catalog">
  <article class="product" data-sku="KB-87" data-stock="in">
    <h3 class="title"><a href="/p/kb-87">Mechanical Keyboard 87</a></h3>
    <span class="price">$129.00</span>
    <span class="tag">Hot-Swap</span>
  </article>
  <article class="product" data-sku="MS-02" data-stock="out">
    <h3 class="title"><a href="/p/ms-02">Ergonomic Wireless Mouse</a></h3>
    <span class="price">$69.00</span>
    <span class="tag">Sold Out</span>
  </article>
  <article class="product" data-sku="MN-27" data-stock="in">
    <h3 class="title"><a href="/p/mn-27">4K IPS Studio Monitor</a></h3>
    <span class="price">$449.00</span>
    <span class="tag">USB-C</span>
  </article>
</section>`,
  },
  {
    id: 'links',
    label: { en: 'Article Feed', 'zh-CN': '文章列表', ja: '記事一覧' },
    cssQuery: 'ul.feed li a[href^="https://"]',
    xpathQuery: '//ul[@class="feed"]/li/a/@href',
    extractMode: 'attr',
    attrName: 'href',
    html: `<main>
  <ul class="feed">
    <li data-cat="web"><a href="https://example.com/css-flexbox" target="_blank">Modern CSS Flexbox Guide</a> <time>2026-12-01</time></li>
    <li data-cat="data"><a href="https://example.com/xpath-basics" target="_blank">XPath 1.0 Query Cheatsheet</a> <time>2026-12-05</time></li>
    <li data-cat="local"><a href="/docs/local-first">Local-First Architecture</a> <time>2026-12-08</time></li>
  </ul>
</main>`,
  },
  {
    id: 'table',
    label: { en: 'Pricing Table', 'zh-CN': '数据表格', ja: '料金テーブル' },
    cssQuery: 'table tbody tr td:nth-child(2)',
    xpathQuery: '//table//tbody/tr[number(translate(td[2], "$", "")) > 10]/td[1]',
    extractMode: 'text',
    attrName: 'data-tier',
    html: `<table id="plans">
  <thead><tr><th>Plan</th><th>Price</th><th>Storage</th></tr></thead>
  <tbody>
    <tr data-tier="free"><td>Starter</td><td>$0</td><td>5 GB</td></tr>
    <tr data-tier="pro"><td>Pro</td><td>$19</td><td>100 GB</td></tr>
    <tr data-tier="team"><td>Team</td><td>$49</td><td>1 TB</td></tr>
  </tbody>
</table>`,
  },
]

const CHEAT_SHEET: Array<{ mode: QueryMode; expr: string; note: Record<LocaleId, string> }> = [
  { mode: 'css', expr: 'a[href^="https://"]', note: { en: 'Attribute starts with', 'zh-CN': '属性前缀匹配', ja: '属性前方一致' } },
  { mode: 'css', expr: 'li:nth-child(odd)', note: { en: 'Odd list items', 'zh-CN': '奇数行元素', ja: '奇数番目の要素' } },
  { mode: 'css', expr: '.card:not(.disabled)', note: { en: 'Exclude class', 'zh-CN': '排除指定类名', ja: '特定クラスを除外' } },
  { mode: 'xpath', expr: '//a[contains(text(), "Guide")]', note: { en: 'Text contains', 'zh-CN': '文本包含关键词', ja: 'テキスト部分一致' } },
  { mode: 'xpath', expr: '//article[@data-stock="in"]//a/@href', note: { en: 'Extract href attribute', 'zh-CN': '直接提取 href 属性', ja: 'href 属性を抽出' } },
  { mode: 'xpath', expr: 'count(//article)', note: { en: 'Count matching nodes', 'zh-CN': '统计节点数量', ja: 'ノード数をカウント' } },
]

interface MatchedItem {
  index: number
  nodeType: string
  tag: string
  id: string
  classes: string[]
  attrs: Array<[string, string]>
  extracted: string
  outerPreview: string
}

interface EvalResult {
  matches: MatchedItem[]
  scalarResult: string | null
  error: string | null
  elapsedMs: number
}

function evaluateQuery(
  html: string,
  mode: QueryMode,
  query: string,
  extractMode: ExtractMode,
  attrName: string,
): EvalResult {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return { matches: [], scalarResult: null, error: null, elapsedMs: 0 }
  }
  const trimmed = query.trim()
  if (!trimmed) {
    return { matches: [], scalarResult: null, error: null, elapsedMs: 0 }
  }

  const t0 = performance.now()
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')

    const toItem = (node: Node, idx: number): MatchedItem => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element
        const attrs = Array.from(el.attributes).map((a): [string, string] => [a.name, a.value])
        let extracted = ''
        if (extractMode === 'text') extracted = (el.textContent ?? '').trim()
        else if (extractMode === 'innerHTML') extracted = el.innerHTML.trim()
        else if (extractMode === 'outerHTML') extracted = el.outerHTML.trim()
        else extracted = el.getAttribute(attrName.trim()) ?? ''
        return {
          index: idx + 1,
          nodeType: 'Element',
          tag: el.tagName.toLowerCase(),
          id: el.id || '',
          classes: Array.from(el.classList),
          attrs,
          extracted,
          outerPreview: el.outerHTML.trim(),
        }
      }
      const val = (node.nodeValue ?? node.textContent ?? '').trim()
      return {
        index: idx + 1,
        nodeType: node.nodeType === Node.ATTRIBUTE_NODE ? 'Attribute' : 'Text',
        tag: node.nodeName,
        id: '',
        classes: [],
        attrs: [],
        extracted: val,
        outerPreview: val,
      }
    }

    if (mode === 'css') {
      const nodes = Array.from(doc.querySelectorAll(trimmed))
      return {
        matches: nodes.map((n, i) => toItem(n, i)),
        scalarResult: null,
        error: null,
        elapsedMs: Math.max(0.01, performance.now() - t0),
      }
    }

    const res = doc.evaluate(trimmed, doc, null, XPathResult.ANY_TYPE, null)
    if (res.resultType === XPathResult.NUMBER_TYPE) {
      return {
        matches: [],
        scalarResult: String(res.numberValue),
        error: null,
        elapsedMs: Math.max(0.01, performance.now() - t0),
      }
    }
    if (res.resultType === XPathResult.STRING_TYPE) {
      return {
        matches: [],
        scalarResult: res.stringValue,
        error: null,
        elapsedMs: Math.max(0.01, performance.now() - t0),
      }
    }
    if (res.resultType === XPathResult.BOOLEAN_TYPE) {
      return {
        matches: [],
        scalarResult: String(res.booleanValue),
        error: null,
        elapsedMs: Math.max(0.01, performance.now() - t0),
      }
    }

    const matches: MatchedItem[] = []
    let node = res.iterateNext()
    let i = 0
    while (node && i < 500) {
      matches.push(toItem(node, i))
      node = res.iterateNext()
      i++
    }
    return {
      matches,
      scalarResult: null,
      error: null,
      elapsedMs: Math.max(0.01, performance.now() - t0),
    }
  } catch (err) {
    return {
      matches: [],
      scalarResult: null,
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: Math.max(0.01, performance.now() - t0),
    }
  }
}

function formatExport(items: MatchedItem[], format: ExportFormat): string {
  const values = items.map((m) => m.extracted)
  if (format === 'json') return JSON.stringify(values, null, 2)
  if (format === 'csv') {
    const header = 'index,tag,value'
    const rows = items.map((m) => {
      const escaped = `"${m.extracted.replace(/"/g, '""')}"`
      return `${m.index},${m.tag},${escaped}`
    })
    return [header, ...rows].join('\n')
  }
  return values.join('\n')
}

interface Copy {
  queryEyebrow: string
  queryTitle: string
  modeCss: string
  modeXpath: string
  exprLabel: string
  extractLabel: string
  extractText: string
  extractInner: string
  extractOuter: string
  extractAttr: string
  attrNameLabel: string
  htmlEyebrow: string
  htmlTitle: string
  presetsLabel: string
  clear: string
  matchesStat: string
  modeStat: string
  timeStat: string
  nonEmptyStat: string
  resultsEyebrow: string
  resultsTitle: string
  scalarLabel: string
  noMatches: string
  exportEyebrow: string
  exportTitle: string
  exportLines: string
  exportJson: string
  exportCsv: string
  cheatEyebrow: string
  cheatTitle: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    queryEyebrow: 'LIVE QUERY ENGINE',
    queryTitle: 'CSS Selector & XPath Expression',
    modeCss: 'CSS Selector',
    modeXpath: 'XPath 1.0',
    exprLabel: 'Expression',
    extractLabel: 'Extract Field',
    extractText: 'textContent',
    extractInner: 'innerHTML',
    extractOuter: 'outerHTML',
    extractAttr: 'Attribute (@attr)',
    attrNameLabel: 'Attribute Name',
    htmlEyebrow: 'SOURCE MARKUP',
    htmlTitle: 'HTML Input',
    presetsLabel: 'Samples',
    clear: 'Clear',
    matchesStat: 'Matched Nodes',
    modeStat: 'Engine',
    timeStat: 'Eval Time',
    nonEmptyStat: 'Non-Empty Values',
    resultsEyebrow: 'MATCH INSPECTOR',
    resultsTitle: 'Matched Elements & Attributes',
    scalarLabel: 'XPath Scalar Result',
    noMatches: 'No nodes matched this expression.',
    exportEyebrow: 'BULK EXTRACT',
    exportTitle: 'Extracted Values List',
    exportLines: 'Plain Lines',
    exportJson: 'JSON Array',
    exportCsv: 'CSV Table',
    cheatEyebrow: 'QUICK EXAMPLES',
    cheatTitle: 'Click to Try',
  },
  'zh-CN': {
    queryEyebrow: '实时抓取引擎',
    queryTitle: 'CSS 选择器与 XPath 表达式',
    modeCss: 'CSS 选择器',
    modeXpath: 'XPath 1.0',
    exprLabel: '查询表达式',
    extractLabel: '提取内容',
    extractText: '纯文本 (textContent)',
    extractInner: '内部 HTML (innerHTML)',
    extractOuter: '完整标签 (outerHTML)',
    extractAttr: '指定属性 (@attr)',
    attrNameLabel: '属性名',
    htmlEyebrow: '待解析源码',
    htmlTitle: 'HTML 片段输入',
    presetsLabel: '示例模板',
    clear: '清空',
    matchesStat: '命中节点数',
    modeStat: '解析模式',
    timeStat: '解析耗时',
    nonEmptyStat: '有效提取值',
    resultsEyebrow: '命中详情',
    resultsTitle: '匹配节点与属性列表',
    scalarLabel: 'XPath 标量返回值',
    noMatches: '当前表达式未匹配到任何节点。',
    exportEyebrow: '批量提取结果',
    exportTitle: '提取数据导出',
    exportLines: '逐行文本',
    exportJson: 'JSON 数组',
    exportCsv: 'CSV 表格',
    cheatEyebrow: '常用语法速查',
    cheatTitle: '点击填入测试',
  },
  ja: {
    queryEyebrow: 'リアルタイム評価エンジン',
    queryTitle: 'CSS セレクタ & XPath 式',
    modeCss: 'CSS セレクタ',
    modeXpath: 'XPath 1.0',
    exprLabel: 'クエリ式',
    extractLabel: '抽出対象',
    extractText: 'テキスト (textContent)',
    extractInner: 'innerHTML',
    extractOuter: 'outerHTML',
    extractAttr: '属性値 (@attr)',
    attrNameLabel: '属性名',
    htmlEyebrow: '入力 HTML',
    htmlTitle: 'HTML ソース',
    presetsLabel: 'サンプル',
    clear: 'クリア',
    matchesStat: '一致ノード',
    modeStat: 'エンジン',
    timeStat: '評価時間',
    nonEmptyStat: '抽出件数',
    resultsEyebrow: '一致詳細',
    resultsTitle: 'マッチした要素と属性',
    scalarLabel: 'XPath スカラー結果',
    noMatches: '一致するノードがありません。',
    exportEyebrow: '一括抽出',
    exportTitle: '抽出結果リスト',
    exportLines: '改行区切り',
    exportJson: 'JSON 配列',
    exportCsv: 'CSV 形式',
    cheatEyebrow: 'クイックチートシート',
    cheatTitle: 'クリックして試す',
  },
}

export function HtmlSelectorXpathTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<QueryMode>('css')
  const [html, setHtml] = useState<string>('')
  const [query, setQuery] = useState<string>('')
  const [extractMode, setExtractMode] = useState<ExtractMode>(PRESETS[0].extractMode)
  const [attrName, setAttrName] = useState<string>(PRESETS[0].attrName)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('lines')

  const result = useMemo(
    () => evaluateQuery(html, mode, query, extractMode, attrName),
    [html, mode, query, extractMode, attrName],
  )

  const exported = useMemo(() => {
    if (result.scalarResult !== null) return result.scalarResult
    return formatExport(result.matches, exportFormat)
  }, [result.matches, result.scalarResult, exportFormat])

  const nonEmptyCount = useMemo(
    () => result.matches.filter((m) => m.extracted.length > 0).length,
    [result.matches],
  )

  const applyPreset = (preset: SamplePreset) => {
    setHtml(preset.html)
    setQuery(mode === 'css' ? preset.cssQuery : preset.xpathQuery)
    setExtractMode(preset.extractMode)
    setAttrName(preset.attrName)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={copy.matchesStat}
          value={result.scalarResult !== null ? '1 (Scalar)' : result.matches.length}
        />
        <StatTile label={copy.modeStat} value={mode === 'css' ? 'CSS' : 'XPath 1.0'} />
        <StatTile label={copy.nonEmptyStat} value={result.scalarResult !== null ? 1 : nonEmptyCount} />
        <StatTile label={copy.timeStat} value={`${result.elapsedMs.toFixed(2)} ms`} />
      </div>

      <ToolPanel
        eyebrow={copy.queryEyebrow}
        title={copy.queryTitle}
        actions={
          <div className="flex gap-1.5">
            <ToolButton
              variant={mode === 'css' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMode('css')}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{copy.modeCss}</span>
            </ToolButton>
            <ToolButton
              variant={mode === 'xpath' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMode('xpath')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.modeXpath}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-3 lg:grid-cols-12">
          <ToolField label={copy.exprLabel} className="lg:col-span-6">
            <ToolInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'css' ? PRESETS[0].cssQuery : PRESETS[0].xpathQuery}
              className="pt-mono text-xs"
            />
          </ToolField>

          <ToolField label={copy.extractLabel} className="lg:col-span-3">
            <ToolSelect
              value={extractMode}
              onChange={(e) => setExtractMode(e.target.value as ExtractMode)}
            >
              <option value="text">{copy.extractText}</option>
              <option value="innerHTML">{copy.extractInner}</option>
              <option value="outerHTML">{copy.extractOuter}</option>
              <option value="attr">{copy.extractAttr}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.attrNameLabel} className="lg:col-span-3">
            <ToolInput
              value={attrName}
              disabled={extractMode !== 'attr'}
              onChange={(e) => setAttrName(e.target.value)}
              placeholder="href / src / data-sku"
              className="pt-mono text-xs"
            />
          </ToolField>
        </div>

        {result.error && (
          <div className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs text-[var(--pt-danger)]">
            {result.error}
          </div>
        )}
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.htmlEyebrow}
          title={copy.htmlTitle}
          className="lg:col-span-6"
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setHtml('')
                setQuery('')
              }}
              disabled={!html && !query}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clear}</span>
            </ToolButton>
          }
        >
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label">{copy.presetsLabel}:</span>
              {PRESETS.map((p) => (
                <ToolButton key={p.id} variant="ghost" size="sm" onClick={() => applyPreset(p)}>
                  {p.label[locale]}
                </ToolButton>
              ))}
            </div>
            <ToolTextarea
              rows={13}
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              placeholder={PRESETS[0].html}
              className="pt-mono text-xs leading-relaxed"
            />
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.exportEyebrow}
          title={copy.exportTitle}
          className="lg:col-span-6"
          actions={
            <div className="flex items-center gap-1.5">
              <ToolSelect
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                className="py-1 text-xs"
              >
                <option value="lines">{copy.exportLines}</option>
                <option value="json">{copy.exportJson}</option>
                <option value="csv">{copy.exportCsv}</option>
              </ToolSelect>
              <CopyButton value={exported} />
            </div>
          }
        >
          <CodeOutput value={exported} copyable={false} className="min-h-[260px] max-h-[340px] overflow-auto" />
        </ToolPanel>
      </div>

      <ToolPanel eyebrow={copy.resultsEyebrow} title={copy.resultsTitle}>
        {result.scalarResult !== null ? (
          <div className="flex items-center justify-between gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] p-3">
            <div>
              <div className="pt-label">{copy.scalarLabel}</div>
              <div className="pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
                {result.scalarResult}
              </div>
            </div>
            <CopyButton value={result.scalarResult} />
          </div>
        ) : result.matches.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">{copy.noMatches}</p>
        ) : (
          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {result.matches.map((item) => (
              <div
                key={item.index}
                className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolBadge tone="accent">#{item.index}</ToolBadge>
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                      &lt;{item.tag}&gt;
                    </span>
                    {item.id && <ToolBadge tone="neutral">#{item.id}</ToolBadge>}
                    {item.classes.slice(0, 4).map((cls) => (
                      <ToolBadge key={cls} tone="neutral">
                        .{cls}
                      </ToolBadge>
                    ))}
                  </div>
                  <CopyButton value={item.extracted} />
                </div>
                <div className="pt-mono mt-1.5 break-all text-xs text-[var(--pt-ink)]">
                  {item.extracted || <span className="italic text-[var(--pt-ink-muted)]">(empty)</span>}
                </div>
                {item.attrs.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {item.attrs.slice(0, 6).map(([k, v]) => (
                      <span key={k} className="border border-[var(--pt-border)] px-1.5 py-0.5">
                        {k}="{v}"
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ToolPanel>

      <ToolPanel eyebrow={copy.cheatEyebrow} title={copy.cheatTitle}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CHEAT_SHEET.map((item) => (
            <button
              key={item.expr}
              type="button"
              onClick={() => {
                setMode(item.mode)
                setQuery(item.expr)
              }}
              className="flex cursor-pointer flex-col items-start gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-left transition-colors hover:border-[var(--pt-accent)]"
            >
              <div className="flex items-center gap-1.5">
                <ToolBadge tone={item.mode === 'css' ? 'accent' : 'accent2'}>
                  {item.mode.toUpperCase()}
                </ToolBadge>
                <span className="text-xs text-[var(--pt-ink-muted)]">{item.note[locale]}</span>
              </div>
              <code className="pt-mono text-xs text-[var(--pt-ink)]">{item.expr}</code>
            </button>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
