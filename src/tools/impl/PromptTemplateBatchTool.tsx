import { Braces, Download, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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

type DataFormat = 'csv' | 'json'

function parseCsvRows(input: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  const text = input.replace(/\r\n?/g, '\n').trim()
  if (!text) return []

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field.trim())
      field = ''
    } else if (ch === '\n') {
      row.push(field.trim())
      if (row.some((cell) => cell.length > 0)) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  row.push(field.trim())
  if (row.some((cell) => cell.length > 0)) rows.push(row)
  if (rows.length < 2) return []

  const headers = rows[0]
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = Object.create(null)
    headers.forEach((h, idx) => {
      if (h) obj[h] = r[idx] ?? ''
    })
    return obj
  })
}

function extractVariables(template: string): Array<{ name: string; fallback?: string }> {
  const found = new Map<string, string | undefined>()
  const rx = /\{\{\s*([\p{L}\p{M}\p{N}_.-]+)(?:\s*\|\s*([^}]+))?\s*\}\}/gu
  let m: RegExpExecArray | null
  while ((m = rx.exec(template)) !== null) {
    const name = m[1]
    if (!found.has(name)) found.set(name, m[2]?.trim())
  }
  return Array.from(found.entries()).map(([name, fallback]) => ({ name, fallback }))
}

function renderTemplate(
  template: string,
  row: Record<string, string>,
): { text: string; missing: string[] } {
  const missing: string[] = []
  const text = template.replace(
    /\{\{\s*([\p{L}\p{M}\p{N}_.-]+)(?:\s*\|\s*([^}]+))?\s*\}\}/gu,
    (_, key: string, fallback?: string) => {
      const val = Object.prototype.hasOwnProperty.call(row, key) ? row[key] : undefined
      if (val !== undefined && val !== '') return String(val)
      if (fallback !== undefined) return fallback.trim()
      if (!missing.includes(key)) missing.push(key)
      return `{{${key}}}`
    },
  )
  return { text, missing }
}

function downloadFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const SAMPLES = {
  marketing: {
    label: 'Product Copy Batch (CSV)',
    format: 'csv' as DataFormat,
    template: `Write a crisp 2-sentence launch tagline for "{{product}}" targeting {{audience}}.
Highlight the primary benefit: {{benefit}}.
Tone: {{tone|confident and concise}}. Output language: {{lang|English}}.`,
    data: `product,audience,benefit,tone,lang
PaneTool,developers and designers,200+ local browser tools with zero uploads,clean technical,English
FocusPulse,remote engineers,distraction-free ambient soundscapes & Pomodoro,calm minimal,简体中文
SnapInvoice,freelancers,instant client-ready PDF invoices in 10 seconds,friendly direct,日本語`,
  },
  codeEval: {
    label: 'LLM Eval Cases (JSON)',
    format: 'json' as DataFormat,
    template: `You are a senior {{language}} reviewer.
Audit the following function for {{focus|security and edge cases}} and return a JSON list of issues:

\`\`\`{{language}}
{{snippet}}
\`\`\``,
    data: JSON.stringify(
      [
        {
          language: 'typescript',
          focus: 'null safety',
          snippet: 'export const first = (arr: any[]) => arr[0].id;',
        },
        {
          language: 'sql',
          focus: 'SQL injection',
          snippet: "SELECT * FROM users WHERE email = '\" + input + \"';",
        },
        {
          language: 'python',
          focus: 'time complexity',
          snippet: 'def has_dup(xs): return any(xs.count(x) > 1 for x in xs)',
        },
      ],
      null,
      2,
    ),
  },
}

const COPY: Record<
  LocaleId,
  {
    templateTitle: string
    templateEyebrow: string
    dataTitle: string
    dataEyebrow: string
    outputTitle: string
    outputEyebrow: string
    formatLabel: string
    detectedVars: string
    noVars: string
    parseError: string
    statRows: string
    statVars: string
    statMissing: string
    statTotalChars: string
    copyAll: string
    exportJsonl: string
    exportMd: string
    missingBadge: (vars: string[]) => string
    promptCard: (n: number) => string
    syntaxHint: string
  }
> = {
  en: {
    templateTitle: 'Prompt Template ({{variable}})',
    templateEyebrow: 'SUPPORTS FALLBACKS: {{VAR|DEFAULT}}',
    dataTitle: 'Batch Variables Data (CSV or JSON)',
    dataEyebrow: 'EACH ROW EXPANDS INTO ONE RENDERED PROMPT',
    outputTitle: 'Expanded Prompts Preview & Export',
    outputEyebrow: 'COPY INDIVIDUALLY OR EXPORT JSONL / MARKDOWN',
    formatLabel: 'Input Data Format',
    detectedVars: 'Detected Placeholders',
    noVars: 'No {{variable}} placeholders detected yet',
    parseError: 'Could not parse data. Check CSV headers or JSON array syntax.',
    statRows: 'Expanded Prompts',
    statVars: 'Variables',
    statMissing: 'Missing Fields',
    statTotalChars: 'Total Characters',
    copyAll: 'Copy All',
    exportJsonl: 'Download .JSONL',
    exportMd: 'Download .MD',
    missingBadge: (v) => `Missing: ${v.join(', ')}`,
    promptCard: (n) => `Prompt #${n}`,
    syntaxHint: 'Click any variable chip to insert it into your template.',
  },
  'zh-CN': {
    templateTitle: 'Prompt 提示词模板（支持 {{variable}}）',
    templateEyebrow: '支持默认值语法：{{变量名|默认值}}',
    dataTitle: '批量变量数据表（CSV / JSON 数组）',
    dataEyebrow: '每一行数据自动展开为一条完整提示词',
    outputTitle: '批量渲染结果预览与导出',
    outputEyebrow: '支持逐条复制 · 一键导出 JSONL / Markdown',
    formatLabel: '数据源格式',
    detectedVars: '识别到的变量占位符',
    noVars: '模板中暂未包含 {{variable}} 占位符',
    parseError: '数据解析失败，请检查 CSV 表头或 JSON 数组格式。',
    statRows: '生成提示词条数',
    statVars: '模板变量数',
    statMissing: '缺失变量告警',
    statTotalChars: '总字符数',
    copyAll: '全部复制',
    exportJsonl: '导出 .JSONL',
    exportMd: '导出 .MD',
    missingBadge: (v) => `缺字段: ${v.join(', ')}`,
    promptCard: (n) => `提示词 #${n}`,
    syntaxHint: '点击变量标签可快速插入模板末尾；支持 {{var|默认值}} 兜底。',
  },
  ja: {
    templateTitle: 'プロンプトテンプレート ({{variable}})',
    templateEyebrow: 'デフォルト値対応：{{VAR|既定値}}',
    dataTitle: '変数バッチデータ（CSV / JSON 配列）',
    dataEyebrow: '各行データから完全なプロンプトを一括展開',
    outputTitle: '展開済みプロンプト一覧＆書き出し',
    outputEyebrow: '個別コピー・JSONL / Markdown エクスポート対応',
    formatLabel: 'データ形式',
    detectedVars: '検出された変数',
    noVars: '{{variable}} プレースホルダーがまだありません',
    parseError: 'データの解析に失敗しました。CSV ヘッダーまたは JSON 配列構文を確認してください。',
    statRows: '生成プロンプト数',
    statVars: '変数数',
    statMissing: '未設定フィールド',
    statTotalChars: '総文字数',
    copyAll: 'すべてコピー',
    exportJsonl: '.JSONL 保存',
    exportMd: '.MD 保存',
    missingBadge: (v) => `不足: ${v.join(', ')}`,
    promptCard: (n) => `プロンプト #${n}`,
    syntaxHint: '変数チップをクリックしてテンプレートへ追記できます。',
  },
}

export function PromptTemplateBatchTool() {
  const copy = useLocalizedCopy(COPY)
  const [template, setTemplate] = useState<string>('')
  const [format, setFormat] = useState<DataFormat>(SAMPLES.marketing.format)
  const [rawData, setRawData] = useState<string>('')

  const vars = useMemo(() => extractVariables(template), [template])

  const parsed = useMemo<{ rows: Record<string, string>[]; error: boolean }>(() => {
    if (!rawData.trim()) return { rows: [], error: false }
    if (format === 'csv') {
      const rows = parseCsvRows(rawData)
      return { rows, error: rawData.trim().length > 0 && rows.length === 0 }
    }
    try {
      const obj = JSON.parse(rawData)
      if (!Array.isArray(obj)) return { rows: [], error: true }
      const rows = obj.map((item) => {
        const out: Record<string, string> = Object.create(null)
        if (item && typeof item === 'object') {
          for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
            out[k] =
              v === null || v === undefined
                ? ''
                : typeof v === 'object'
                  ? JSON.stringify(v)
                  : String(v)
          }
        }
        return out
      })
      return { rows, error: false }
    } catch {
      return { rows: [], error: true }
    }
  }, [format, rawData])

  const expanded = useMemo(
    () =>
      parsed.rows.map((row, idx) => ({
        index: idx + 1,
        row,
        ...renderTemplate(template, row),
      })),
    [parsed.rows, template],
  )

  const totalMissing = useMemo(
    () => expanded.reduce((s, item) => s + item.missing.length, 0),
    [expanded],
  )
  const totalChars = useMemo(
    () => expanded.reduce((s, item) => s + item.text.length, 0),
    [expanded],
  )

  const allCombined = useMemo(
    () => expanded.map((e) => `### #${e.index}\n${e.text}`).join('\n\n---\n\n'),
    [expanded],
  )

  const jsonlContent = useMemo(
    () =>
      expanded
        .map((e) =>
          JSON.stringify({
            id: e.index,
            variables: e.row,
            prompt: e.text,
          }),
        )
        .join('\n'),
    [expanded],
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statRows} value={expanded.length} />
        <StatTile label={copy.statVars} value={vars.length} />
        <StatTile label={copy.statMissing} value={totalMissing} />
        <StatTile label={copy.statTotalChars} value={totalChars.toLocaleString()} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Template Editor */}
        <ToolPanel
          className="lg:col-span-6"
          eyebrow={copy.templateEyebrow}
          title={copy.templateTitle}
          actions={
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(SAMPLES).map(([k, s]) => (
                <ToolButton
                  key={k}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setTemplate(s.template)
                    setFormat(s.format)
                    setRawData(s.data)
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {s.label}
                </ToolButton>
              ))}
            </div>
          }
        >
          <div className="space-y-3">
            <ToolTextarea
              rows={8}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder={SAMPLES.marketing.template}
              className="w-full pt-mono text-xs leading-relaxed"
            />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="pt-label">{copy.detectedVars}</span>
                <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">{copy.syntaxHint}</span>
              </div>
              {vars.length === 0 ? (
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noVars}</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {vars.map((v) => (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => setTemplate((t) => `${t} {{${v.name}}}`)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-xs font-semibold text-[var(--pt-accent)] hover:border-[var(--pt-accent)]"
                    >
                      <Braces className="h-3 w-3" />
                      {v.name}
                      {v.fallback && (
                        <span className="text-[var(--pt-ink-muted)]">| {v.fallback}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ToolPanel>

        {/* Data Input */}
        <ToolPanel
          className="lg:col-span-6"
          eyebrow={copy.dataEyebrow}
          title={copy.dataTitle}
          actions={
            <ToolField label="" className="w-32">
              <ToolSelect
                value={format}
                aria-label={copy.formatLabel}
                onChange={(e) => setFormat(e.target.value as DataFormat)}
              >
                <option value="csv">CSV</option>
                <option value="json">JSON Array</option>
              </ToolSelect>
            </ToolField>
          }
        >
          <div className="space-y-2">
            <ToolTextarea
              rows={10}
              value={rawData}
              onChange={(e) => setRawData(e.target.value)}
              placeholder={format === 'csv' ? SAMPLES.marketing.data : SAMPLES.codeEval.data}
              className="w-full pt-mono text-xs leading-relaxed"
            />
            {parsed.error && (
              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {copy.parseError}
              </div>
            )}
          </div>
        </ToolPanel>
      </div>

      {/* Rendered Output */}
      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <CopyButton value={allCombined} label={copy.copyAll} />
            <ToolButton
              size="sm"
              variant="secondary"
              disabled={expanded.length === 0}
              onClick={() => downloadFile(jsonlContent, 'expanded-prompts.jsonl', 'application/x-ndjson')}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.exportJsonl}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              disabled={expanded.length === 0}
              onClick={() => downloadFile(allCombined, 'expanded-prompts.md', 'text/markdown')}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.exportMd}
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {expanded.map((item) => (
            <div
              key={item.index}
              className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    {copy.promptCard(item.index)}
                  </span>
                  <ToolBadge tone="neutral">{item.text.length} chars</ToolBadge>
                  {item.missing.length > 0 && (
                    <ToolBadge tone="danger">{copy.missingBadge(item.missing)}</ToolBadge>
                  )}
                </div>
                <CopyButton value={item.text} />
              </div>
              <pre className="max-h-52 overflow-auto rounded border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-2.5 pt-mono text-xs leading-relaxed whitespace-pre-wrap text-[var(--pt-ink-soft)]">
                {item.text}
              </pre>
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
