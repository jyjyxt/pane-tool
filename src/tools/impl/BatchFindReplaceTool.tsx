import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface ReplaceRule {
  id: string
  find: string
  replace: string
  isRegex: boolean
  caseSensitive: boolean
  enabled: boolean
}

const RULE_PRESETS: Array<{ label: string; rules: ReplaceRule[] }> = [
  {
    label: 'Redact Secrets & PII',
    rules: [
      { id: 'p1', find: '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b', replace: '[EMAIL]', isRegex: true, caseSensitive: false, enabled: true },
      { id: 'p2', find: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', replace: '[IP]', isRegex: true, caseSensitive: false, enabled: true },
      { id: 'p3', find: 'sk-[A-Za-z0-9]{16,}', replace: '[API_KEY]', isRegex: true, caseSensitive: true, enabled: true },
    ],
  },
  {
    label: 'Clean Whitespace & Quotes',
    rules: [
      { id: 'w1', find: '[“”]', replace: '"', isRegex: true, caseSensitive: false, enabled: true },
      { id: 'w2', find: '[‘’]', replace: "'", isRegex: true, caseSensitive: false, enabled: true },
      { id: 'w3', find: '[ \\t]+$', replace: '', isRegex: true, caseSensitive: false, enabled: true },
      { id: 'w4', find: '\\n{3,}', replace: '\\n\\n', isRegex: true, caseSensitive: false, enabled: true },
    ],
  },
  {
    label: 'Env Placeholder Swap',
    rules: [
      { id: 'e1', find: 'http://localhost:3000', replace: 'https://api.example.com', isRegex: false, caseSensitive: true, enabled: true },
      { id: 'e2', find: 'DEV_MODE=true', replace: 'DEV_MODE=false', isRegex: false, caseSensitive: true, enabled: true },
    ],
  },
]

const SAMPLE_TEXT = `Deploy note from alice@panetool.com:
Server 192.168.1.42 pointed at http://localhost:3000 with key sk-AbCdEf1234567890XyZ.
“Smart quotes” and trailing spaces   should be cleaned automatically.
DEV_MODE=true`

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const COPY: Record<
  LocaleId,
  {
    presets: string
    rulesTitle: string
    addRule: string
    findPh: string
    replacePh: string
    regexLabel: string
    caseLabel: string
    inputTitle: string
    outputTitle: string
    sampleBtn: string
    clearBtn: string
    statRules: string
    statReplacements: string
    statDiffChars: string
    statErrors: string
  }
> = {
  en: {
    presets: 'Rule Presets',
    rulesTitle: 'Ordered Find & Replace Pipeline',
    addRule: 'Add Rule',
    findPh: 'Find text or regex...',
    replacePh: 'Replace with ($1 supported)...',
    regexLabel: 'Regex',
    caseLabel: 'Case',
    inputTitle: 'Original Text',
    outputTitle: 'Transformed Output',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    statRules: 'Active Rules',
    statReplacements: 'Total Replacements',
    statDiffChars: 'Char Delta',
    statErrors: 'Regex Errors',
  },
  'zh-CN': {
    presets: '常用规则集预设',
    rulesTitle: '多规则顺序替换流水线',
    addRule: '添加规则',
    findPh: '查找内容或正则表达式…',
    replacePh: '替换为（支持 $1 捕获组）…',
    regexLabel: '正则',
    caseLabel: '区分大小写',
    inputTitle: '原始文本输入',
    outputTitle: '批量替换结果',
    sampleBtn: '示例',
    clearBtn: '清空',
    statRules: '启用规则数',
    statReplacements: '总替换次数',
    statDiffChars: '字符数变化',
    statErrors: '正则错误数',
  },
  ja: {
    presets: 'ルールプリセット',
    rulesTitle: '順次検索・置換パイプライン',
    addRule: 'ルール追加',
    findPh: '検索文字列または正規表現...',
    replacePh: '置換後（$1 参照可）...',
    regexLabel: '正規表現',
    caseLabel: '大小区別',
    inputTitle: '元のテキスト',
    outputTitle: '一括置換結果',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    statRules: '有効ルール',
    statReplacements: '総置換回数',
    statDiffChars: '文字数増減',
    statErrors: '正規表現エラー',
  },
}

export function BatchFindReplaceTool() {
  const copy = useLocalizedCopy(COPY)
  const [text, setText] = useState('')
  const [rules, setRules] = useState<ReplaceRule[]>(RULE_PRESETS[0].rules)

  const pipeline = useMemo(() => {
    let current = text
    let totalMatches = 0
    let errorCount = 0
    const perRule: Record<string, { matches: number; error?: string }> = {}

    for (const rule of rules) {
      if (!rule.enabled || !rule.find) {
        perRule[rule.id] = { matches: 0 }
        continue
      }
      try {
        const pattern = rule.isRegex ? rule.find : escapeRegExp(rule.find)
        const flags = `gm${rule.caseSensitive ? '' : 'i'}`
        const rx = new RegExp(pattern, flags)
        const hits = current.match(rx)?.length ?? 0
        const replacement = rule.isRegex
          ? rule.replace.replace(/\\n/g, '\n').replace(/\\t/g, '\t')
          : rule.replace
        current = rule.isRegex
          ? current.replace(rx, replacement)
          : current.replace(rx, () => replacement)
        perRule[rule.id] = { matches: hits }
        totalMatches += hits
      } catch (e) {
        errorCount++
        perRule[rule.id] = {
          matches: 0,
          error: e instanceof Error ? e.message : String(e),
        }
      }
    }

    return { output: current, totalMatches, errorCount, perRule }
  }, [text, rules])

  const updateRule = <K extends keyof ReplaceRule>(id: string, key: K, val: ReplaceRule[K]) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: val } : r)))
  }

  const moveRule = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= rules.length) return
    const next = [...rules]
    ;[next[index], next[target]] = [next[target], next[index]]
    setRules(next)
  }

  const charDelta = pipeline.output.length - text.length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="pt-label mr-1">{copy.presets}</span>
        {RULE_PRESETS.map((p) => (
          <ToolButton
            key={p.label}
            size="sm"
            variant="secondary"
            onClick={() => setRules(p.rules.map((r) => ({ ...r })))}
          >
            {p.label}
          </ToolButton>
        ))}
      </div>

      <ToolPanel
        eyebrow="PIPELINE"
        title={copy.rulesTitle}
        actions={
          <ToolButton
            size="sm"
            onClick={() =>
              setRules((prev) => [
                ...prev,
                {
                  id: `r-${Date.now()}`,
                  find: '',
                  replace: '',
                  isRegex: false,
                  caseSensitive: false,
                  enabled: true,
                },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" />
            {copy.addRule}
          </ToolButton>
        }
      >
        <div className="space-y-2.5">
          {rules.map((rule, idx) => {
            const meta = pipeline.perRule[rule.id]
            return (
              <div
                key={rule.id}
                className="space-y-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-3"
              >
                <div className="grid gap-2 md:grid-cols-12 md:items-center">
                  <div className="flex items-center gap-1.5 md:col-span-1">
                    <ToolToggle
                      checked={rule.enabled}
                      onChange={(v) => updateRule(rule.id, 'enabled', v)}
                      label=""
                    />
                  </div>
                  <div className="md:col-span-4">
                    <ToolInput
                      value={rule.find}
                      onChange={(e) => updateRule(rule.id, 'find', e.target.value)}
                      placeholder={copy.findPh}
                      className="w-full pt-mono py-1.5 text-xs"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <ToolInput
                      value={rule.replace}
                      onChange={(e) => updateRule(rule.id, 'replace', e.target.value)}
                      placeholder={copy.replacePh}
                      className="w-full pt-mono py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-3 md:justify-end">
                    <ToolBadge tone={meta?.error ? 'danger' : meta?.matches ? 'accent' : 'neutral'}>
                      {meta?.error ? 'ERR' : `${meta?.matches ?? 0}×`}
                    </ToolBadge>
                    <button
                      type="button"
                      onClick={() => moveRule(idx, -1)}
                      disabled={idx === 0}
                      className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                      aria-label="Move rule up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRule(idx, 1)}
                      disabled={idx === rules.length - 1}
                      className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                      aria-label="Move rule down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRules((prev) => prev.filter((r) => r.id !== rule.id))}
                      className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <ToolToggle
                    checked={rule.isRegex}
                    onChange={(v) => updateRule(rule.id, 'isRegex', v)}
                    label={copy.regexLabel}
                  />
                  <ToolToggle
                    checked={rule.caseSensitive}
                    onChange={(v) => updateRule(rule.id, 'caseSensitive', v)}
                    label={copy.caseLabel}
                  />
                  {meta?.error && (
                    <span className="text-xs text-[var(--pt-danger)]">{meta.error}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statRules} value={rules.filter((r) => r.enabled).length} />
        <StatTile label={copy.statReplacements} value={pipeline.totalMatches} />
        <StatTile
          label={copy.statDiffChars}
          value={`${charDelta >= 0 ? '+' : ''}${charDelta}`}
        />
        <StatTile label={copy.statErrors} value={pipeline.errorCount} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow="BEFORE"
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton size="sm" variant="ghost" onClick={() => setText(SAMPLE_TEXT)}>
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={() => setText('')}>
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={SAMPLE_TEXT}
            className="pt-mono text-xs"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow="AFTER"
          title={copy.outputTitle}
          actions={<CopyButton value={pipeline.output} />}
        >
          <CodeOutput
            value={pipeline.output}
            copyable={false}
            className="min-h-[260px] max-h-[460px] overflow-auto"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
