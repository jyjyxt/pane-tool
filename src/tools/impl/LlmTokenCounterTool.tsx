import { Calculator, Cpu, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface TokenChunk {
  text: string
  tokens: number
  kind: 'latin' | 'cjk' | 'num' | 'code' | 'space'
}

interface ModelSpec {
  id: string
  provider: string
  name: string
  contextWindow: number
  inputPer1M: number
  outputPer1M: number
}

const MODELS: ModelSpec[] = [
  { id: 'gpt-4o', provider: 'OpenAI', name: 'GPT-4o', contextWindow: 128_000, inputPer1M: 2.5, outputPer1M: 10.0 },
  { id: 'gpt-4o-mini', provider: 'OpenAI', name: 'GPT-4o mini', contextWindow: 128_000, inputPer1M: 0.15, outputPer1M: 0.6 },
  { id: 'claude-sonnet', provider: 'Anthropic', name: 'Claude Sonnet', contextWindow: 200_000, inputPer1M: 3.0, outputPer1M: 15.0 },
  { id: 'claude-haiku', provider: 'Anthropic', name: 'Claude Haiku', contextWindow: 200_000, inputPer1M: 0.8, outputPer1M: 4.0 },
  { id: 'gemini-pro', provider: 'Google', name: 'Gemini 2.5 Pro', contextWindow: 1_000_000, inputPer1M: 1.25, outputPer1M: 10.0 },
  { id: 'gemini-flash', provider: 'Google', name: 'Gemini 2.5 Flash', contextWindow: 1_000_000, inputPer1M: 0.15, outputPer1M: 0.6 },
  { id: 'deepseek-v3', provider: 'DeepSeek', name: 'DeepSeek-V3', contextWindow: 128_000, inputPer1M: 0.27, outputPer1M: 1.1 },
  { id: 'deepseek-r1', provider: 'DeepSeek', name: 'DeepSeek-R1', contextWindow: 128_000, inputPer1M: 0.55, outputPer1M: 2.19 },
]

// BPE-calibrated local heuristic tokenizer (approximates cl100k_base / o200k_base)
function tokenizeApprox(text: string): {
  totalTokens: number
  chunks: TokenChunk[]
  cjkChars: number
  words: number
  lines: number
  utf8Bytes: number
} {
  const chunks: TokenChunk[] = []
  let cjkChars = 0
  let totalFloat = 0

  const rx =
    /([\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+)|([A-Za-z]+(?:'[A-Za-z]+)?)|(\d+(?:\.\d+)?)|(\s+)|([^\sA-Za-z0-9\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+)/g
  let m: RegExpExecArray | null
  while ((m = rx.exec(text)) !== null) {
    if (m[1]) {
      const seg = m[1]
      cjkChars += seg.length
      // Modern o200k/cl100k BPE averages ~0.65-0.85 tokens per common Hanzi, ~1.0 for rare/kana
      const est = Math.max(1, Math.round(seg.length * 0.78))
      totalFloat += est
      chunks.push({ text: seg, tokens: est, kind: 'cjk' })
    } else if (m[2]) {
      const seg = m[2]
      const est = seg.length <= 4 ? 1 : Math.ceil(seg.length / 4.2)
      totalFloat += est
      chunks.push({ text: seg, tokens: est, kind: 'latin' })
    } else if (m[3]) {
      const seg = m[3]
      const est = Math.ceil(seg.length / 3)
      totalFloat += est
      chunks.push({ text: seg, tokens: est, kind: 'num' })
    } else if (m[4]) {
      const seg = m[4]
      const newlines = (seg.match(/\n/g) || []).length
      const est = newlines > 0 ? newlines : seg.length > 2 ? Math.ceil(seg.length / 4) : 0
      totalFloat += est
      chunks.push({ text: seg, tokens: est, kind: 'space' })
    } else if (m[5]) {
      const seg = m[5]
      const est = Math.ceil(seg.length / 1.8)
      totalFloat += est
      chunks.push({ text: seg, tokens: est, kind: 'code' })
    }
  }

  const trimmed = text.trim()
  const words = trimmed ? trimmed.split(/\s+/).length : 0
  const lines = text ? text.split('\n').length : 0
  const utf8Bytes = new TextEncoder().encode(text).length

  return {
    totalTokens: Math.round(totalFloat),
    chunks,
    cjkChars,
    words,
    lines,
    utf8Bytes,
  }
}

function formatUsd(usd: number): string {
  if (usd === 0) return '$0.00'
  if (usd < 0.0001) return `<$0.0001`
  if (usd < 0.01) return `$${usd.toFixed(4)}`
  return `$${usd.toFixed(4)}`
}

const SAMPLE_PROMPT = `You are a senior systems engineer reviewing a TypeScript API design.
请帮我审查以下接口设计，指出潜在的并发竞争与幂等性问题，并给出改进后的 Schema 示例：

interface CreateOrderRequest {
  idempotencyKey: string;
  userId: string;
  items: Array<{ sku: string; quantity: number; unitPriceCents: number }>;
  couponCode?: string;
}

Requirements:
1. Ensure idempotency keys expire after 24 hours.
2. Return structured error codes for insufficient inventory.
3. Keep response latency under 120ms p99.`

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    promptLabel: string
    approxBadge: string
    estTokens: string
    chars: string
    utf8Bytes: string
    charsPerTok: string
    pricingTitle: string
    expectedOutLabel: string
    requestsLabel: string
    customInLabel: string
    customOutLabel: string
    modelCol: string
    ctxCol: string
    inCostCol: string
    totalCostCol: string
    customResult: string
    vizTitle: string
    vizHint: string
    clearBtn: string
    sampleBtn: string
  }
> = {
  en: {
    inputTitle: 'Prompt / Document Input',
    promptLabel: 'Paste text, prompt, JSON, or source code',
    approxBadge: 'Local BPE-Calibrated Estimate (~o200k/cl100k)',
    estTokens: 'Est. Tokens',
    chars: 'Characters',
    utf8Bytes: 'UTF-8 Bytes',
    charsPerTok: 'Chars / Token',
    pricingTitle: 'Model Context Utilization & API Cost Matrix',
    expectedOutLabel: 'Est. Output Tokens / Call',
    requestsLabel: 'Number of Requests',
    customInLabel: 'Custom Input ($ / 1M)',
    customOutLabel: 'Custom Output ($ / 1M)',
    modelCol: 'Model',
    ctxCol: 'Context Window',
    inCostCol: 'Input / Call',
    totalCostCol: 'Total Batch Cost',
    customResult: 'Custom Rate Total',
    vizTitle: 'Token Segment Preview (First 120 Segments)',
    vizHint: 'Color-coded by Latin words, CJK runs, numbers, and code symbols.',
    clearBtn: 'Clear',
    sampleBtn: 'Load Sample',
  },
  'zh-CN': {
    inputTitle: 'Prompt 与文档内容输入',
    promptLabel: '粘贴提示词、中英文文章、JSON 或代码片段',
    approxBadge: '本地 BPE 校准估算（贴近 o200k / cl100k）',
    estTokens: '估算 Token 数',
    chars: '总字符数',
    utf8Bytes: 'UTF-8 字节数',
    charsPerTok: '字符 / Token 比',
    pricingTitle: '主流大模型上下文占比与 API 费用对照表',
    expectedOutLabel: '单次预期输出 Token',
    requestsLabel: '批量调用次数',
    customInLabel: '自定义输入单价 ($/1M)',
    customOutLabel: '自定义输出单价 ($/1M)',
    modelCol: '模型',
    ctxCol: '上下文窗口占比',
    inCostCol: '单次输入成本',
    totalCostCol: '批量总成本',
    customResult: '自定义费率总价',
    vizTitle: '分词切块预览（前 120 个片段）',
    vizHint: '按英文词、中日韩汉字、数字与代码符号着色展示。',
    clearBtn: '清空',
    sampleBtn: '载入示例',
  },
  ja: {
    inputTitle: 'プロンプト・テキスト入力',
    promptLabel: 'プロンプト・記事・JSON・ソースコードを貼り付け',
    approxBadge: 'ローカル BPE 推定（o200k / cl100k 近似）',
    estTokens: '推定トークン数',
    chars: '文字数',
    utf8Bytes: 'UTF-8 バイト',
    charsPerTok: '文字 / Token',
    pricingTitle: 'モデル別コンテキスト使用率＆API コスト試算',
    expectedOutLabel: '想定出力トークン / 回',
    requestsLabel: 'リクエスト回数',
    customInLabel: 'カスタム入力 ($/1M)',
    customOutLabel: 'カスタム出力 ($/1M)',
    modelCol: 'モデル',
    ctxCol: 'コンテキスト窓',
    inCostCol: '入力コスト / 回',
    totalCostCol: '合計コスト',
    customResult: 'カスタム試算合計',
    vizTitle: 'セグメント可視化（先頭 120 ブロック）',
    vizHint: '英単語・CJK 文字・数値・記号ごとにハイライト表示。',
    clearBtn: 'クリア',
    sampleBtn: 'サンプル読込',
  },
}

export function LlmTokenCounterTool() {
  const copy = useLocalizedCopy(COPY)
  const [text, setText] = useState('')
  const [outputTokens, setOutputTokens] = useState(500)
  const [requests, setRequests] = useState(100)
  const [customInRate, setCustomInRate] = useState(1.0)
  const [customOutRate, setCustomOutRate] = useState(4.0)

  const stats = useMemo(() => tokenizeApprox(text), [text])
  const ratio = stats.totalTokens > 0 ? (text.length / stats.totalTokens).toFixed(2) : '—'

  const customTotalUsd =
    ((stats.totalTokens * customInRate + outputTokens * customOutRate) / 1_000_000) *
    Math.max(1, requests)

  const summaryStr = `Tokens: ~${stats.totalTokens} | Chars: ${text.length} | Words: ${stats.words} | UTF-8: ${stats.utf8Bytes} B`

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="LLM TOKENIZER"
        title={copy.inputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="neutral">{copy.approxBadge}</ToolBadge>
            <CopyButton value={summaryStr} />
          </div>
        }
      >
        <div className="space-y-4">
          <ToolField
            label={copy.promptLabel}
            actions={
              <div className="flex items-center gap-1.5">
                <ToolButton size="sm" variant="ghost" onClick={() => setText(SAMPLE_PROMPT)}>
                  <Sparkles className="h-3 w-3" />
                  {copy.sampleBtn}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => setText('')}>
                  {copy.clearBtn}
                </ToolButton>
              </div>
            }
          >
            <ToolTextarea
              rows={9}
              className="pt-mono text-xs"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={SAMPLE_PROMPT}
            />
          </ToolField>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.estTokens}
              value={stats.totalTokens.toLocaleString()}
              sub={`${stats.lines} lines · ${stats.words} words`}
            />
            <StatTile
              label={copy.chars}
              value={text.length.toLocaleString()}
              sub={`CJK: ${stats.cjkChars}`}
            />
            <StatTile label={copy.utf8Bytes} value={stats.utf8Bytes.toLocaleString()} />
            <StatTile label={copy.charsPerTok} value={ratio} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="COST & CONTEXT"
        title={copy.pricingTitle}
        actions={
          <ToolBadge tone="accent">
            <Calculator className="h-3 w-3" />
            {copy.customResult}: {formatUsd(customTotalUsd)}
          </ToolBadge>
        }
      >
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <ToolField label={copy.expectedOutLabel}>
            <ToolInput
              type="number"
              min={0}
              value={outputTokens}
              onChange={(e) => setOutputTokens(Math.max(0, Number(e.target.value) || 0))}
            />
          </ToolField>
          <ToolField label={copy.requestsLabel}>
            <ToolInput
              type="number"
              min={1}
              value={requests}
              onChange={(e) => setRequests(Math.max(1, Number(e.target.value) || 1))}
            />
          </ToolField>
          <ToolField label={copy.customInLabel}>
            <ToolInput
              type="number"
              min={0}
              step={0.05}
              value={customInRate}
              onChange={(e) => setCustomInRate(Math.max(0, Number(e.target.value) || 0))}
            />
          </ToolField>
          <ToolField label={copy.customOutLabel}>
            <ToolInput
              type="number"
              min={0}
              step={0.05}
              value={customOutRate}
              onChange={(e) => setCustomOutRate(Math.max(0, Number(e.target.value) || 0))}
            />
          </ToolField>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-xs text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3">{copy.modelCol}</th>
                <th className="py-2 pr-3">{copy.ctxCol}</th>
                <th className="py-2 pr-3">{copy.inCostCol}</th>
                <th className="py-2 text-right">{copy.totalCostCol} (×{requests})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pt-border)]/60">
              {MODELS.map((m) => {
                const rawCtxPct = ((stats.totalTokens + outputTokens) / m.contextWindow) * 100
                const barCtxPct = Math.min(100, Math.max(0, rawCtxPct))
                const isOverflow = rawCtxPct > 100
                const inSingle = (stats.totalTokens * m.inputPer1M) / 1_000_000
                const totalBatch =
                  ((stats.totalTokens * m.inputPer1M + outputTokens * m.outputPer1M) / 1_000_000) *
                  requests
                return (
                  <tr key={m.id}>
                    <td className="py-2 pr-3">
                      <div className="font-bold text-[var(--pt-ink)]">{m.name}</div>
                      <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {m.provider} · ${m.inputPer1M} / ${m.outputPer1M} per 1M
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                          <div
                            className={`h-full ${isOverflow ? 'bg-[var(--pt-danger)]' : 'bg-[var(--pt-accent)]'}`}
                            style={{ width: `${Math.max(barCtxPct, rawCtxPct > 0 ? 2 : 0)}%` }}
                          />
                        </div>
                        <span
                          className={`pt-mono text-xs ${isOverflow ? 'font-semibold text-[var(--pt-danger)]' : 'text-[var(--pt-ink-muted)]'}`}
                        >
                          {rawCtxPct.toFixed(2)}% ({(m.contextWindow / 1000).toLocaleString()}k)
                        </span>
                      </div>
                    </td>
                    <td className="pt-mono py-2 pr-3 text-[var(--pt-ink)]">
                      {formatUsd(inSingle)}
                    </td>
                    <td className="pt-mono py-2 text-right font-bold text-[var(--pt-ink)]">
                      {formatUsd(totalBatch)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="SEGMENTS"
        title={copy.vizTitle}
        actions={
          <ToolBadge tone="neutral">
            <Cpu className="h-3 w-3" />
            {stats.chunks.length} segments
          </ToolBadge>
        }
      >
        <p className="mb-2.5 text-xs text-[var(--pt-ink-muted)]">{copy.vizHint}</p>
        <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/50 p-3 pt-mono text-xs leading-relaxed">
          {stats.chunks.slice(0, 120).map((c, idx) => {
            if (c.kind === 'space') {
              return c.text.includes('\n') ? <span key={idx} className="w-full" /> : null
            }
            const badgeClass =
              c.kind === 'cjk'
                ? 'bg-[var(--pt-accent)]/20 border-[var(--pt-accent)]/40'
                : c.kind === 'num'
                  ? 'bg-[var(--pt-success)]/20 border-[var(--pt-success)]/40'
                  : c.kind === 'code'
                    ? 'bg-[var(--pt-danger)]/15 border-[var(--pt-danger)]/35'
                    : 'bg-[var(--pt-accent-2)]/18 border-[var(--pt-accent-2)]/35'
            return (
              <span
                key={idx}
                title={`~${c.tokens} token(s)`}
                className={`rounded border px-1.5 py-0.5 text-[var(--pt-ink)] ${badgeClass}`}
              >
                {c.text}
              </span>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
