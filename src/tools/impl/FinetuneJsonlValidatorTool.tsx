import { AlertCircle, CheckCircle2, Download, Sparkles, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type DatasetFormat = 'openai' | 'sharegpt' | 'alpaca'

interface CanonicalTurn {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface RowAudit {
  lineNumber: number
  detectedFormat: DatasetFormat | 'unknown'
  turns: CanonicalTurn[]
  estTokens: number
  errors: string[]
  warnings: string[]
  valid: boolean
}

function estimateTokens(text: string): number {
  let cjk = 0
  let other = 0
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (
      (c >= 0x4e00 && c <= 0x9fff) ||
      (c >= 0x3040 && c <= 0x30ff) ||
      (c >= 0xac00 && c <= 0xd7af)
    ) {
      cjk++
    } else {
      other++
    }
  }
  return Math.max(1, Math.round(cjk * 0.85 + other / 4))
}

function auditJsonl(raw: string, maxTokens: number): RowAudit[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const seenHashes = new Set<string>()
  const audits: RowAudit[] = []

  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (!trimmed) return
    const lineNumber = idx + 1
    const errors: string[] = []
    const warnings: string[] = []

    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      audits.push({
        lineNumber,
        detectedFormat: 'unknown',
        turns: [],
        estTokens: 0,
        errors: ['Invalid JSON syntax'],
        warnings: [],
        valid: false,
      })
      return
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      audits.push({
        lineNumber,
        detectedFormat: 'unknown',
        turns: [],
        estTokens: 0,
        errors: ['Line must be a JSON object'],
        warnings: [],
        valid: false,
      })
      return
    }

    const obj = parsed as Record<string, unknown>
    let detectedFormat: DatasetFormat | 'unknown' = 'unknown'
    const turns: CanonicalTurn[] = []

    if (Array.isArray(obj.messages)) {
      detectedFormat = 'openai'
      for (const m of obj.messages) {
        if (!m || typeof m !== 'object') {
          errors.push('Malformed message item')
          continue
        }
        const msg = m as Record<string, unknown>
        const role = String(msg.role ?? '').toLowerCase()
        const content = typeof msg.content === 'string' ? msg.content : ''
        if (role !== 'system' && role !== 'user' && role !== 'assistant') {
          errors.push(`Unsupported role "${role}"`)
          continue
        }
        turns.push({ role, content })
      }
    } else if (Array.isArray(obj.conversations)) {
      detectedFormat = 'sharegpt'
      if (typeof obj.system === 'string' && obj.system.trim()) {
        turns.push({ role: 'system', content: obj.system })
      }
      for (const c of obj.conversations) {
        if (!c || typeof c !== 'object') {
          errors.push('Malformed conversation turn')
          continue
        }
        const turn = c as Record<string, unknown>
        const from = String(turn.from ?? '').toLowerCase()
        const val = typeof turn.value === 'string' ? turn.value : ''
        if (from === 'system') turns.push({ role: 'system', content: val })
        else if (from === 'human' || from === 'user') turns.push({ role: 'user', content: val })
        else if (from === 'gpt' || from === 'assistant') turns.push({ role: 'assistant', content: val })
        else errors.push(`Unknown ShareGPT sender "${from}"`)
      }
    } else if (typeof obj.instruction === 'string' || typeof obj.output === 'string') {
      detectedFormat = 'alpaca'
      if (typeof obj.system === 'string' && obj.system.trim()) {
        turns.push({ role: 'system', content: obj.system })
      }
      const userPrompt = [obj.instruction, obj.input]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join('\n\n')
      turns.push({ role: 'user', content: userPrompt })
      turns.push({
        role: 'assistant',
        content: typeof obj.output === 'string' ? obj.output : '',
      })
    } else {
      errors.push('Unrecognized schema (expected messages, conversations, or instruction/output)')
    }

    // Semantic validation rules
    const nonSystem = turns.filter((t) => t.role !== 'system')
    if (detectedFormat !== 'unknown') {
      if (nonSystem.length < 2) {
        errors.push('Needs at least 1 user turn and 1 assistant reply')
      }
      const hasAssistant = nonSystem.some((t) => t.role === 'assistant' && t.content.trim().length > 0)
      if (!hasAssistant) {
        errors.push('Empty or missing assistant output')
      }
      if (nonSystem.length > 0 && nonSystem[nonSystem.length - 1].role !== 'assistant') {
        warnings.push('Conversation does not end with an assistant turn')
      }
      for (let i = 0; i < nonSystem.length; i++) {
        if (!nonSystem[i].content.trim()) {
          errors.push(`Empty ${nonSystem[i].role} content at turn ${i + 1}`)
        }
        if (i > 0 && nonSystem[i].role === nonSystem[i - 1].role) {
          errors.push(`Broken role alternation: consecutive "${nonSystem[i].role}" turns`)
        }
      }
    }

    const totalText = turns.map((t) => t.content).join('\n')
    const estTokens = turns.length > 0 ? estimateTokens(totalText) + turns.length * 4 : 0
    if (estTokens > maxTokens) {
      warnings.push(`Exceeds max token limit (${estTokens} > ${maxTokens})`)
    }

    const fingerprint = turns.map((t) => `${t.role}:${t.content.trim()}`).join('|')
    if (fingerprint && seenHashes.has(fingerprint)) {
      warnings.push('Duplicate training sample detected')
    } else if (fingerprint) {
      seenHashes.add(fingerprint)
    }

    audits.push({
      lineNumber,
      detectedFormat,
      turns,
      estTokens,
      errors,
      warnings,
      valid: errors.length === 0,
    })
  })

  return audits
}

function serializeCanonical(turns: CanonicalTurn[], target: DatasetFormat): string {
  if (target === 'openai') {
    return JSON.stringify({ messages: turns })
  }
  if (target === 'sharegpt') {
    const conversations = turns.map((t) => ({
      from: t.role === 'user' ? 'human' : t.role === 'assistant' ? 'gpt' : 'system',
      value: t.content,
    }))
    return JSON.stringify({ conversations })
  }
  // Alpaca (single-turn flattener: first system + first user + first assistant)
  const sys = turns.find((t) => t.role === 'system')?.content
  const firstUser = turns.find((t) => t.role === 'user')?.content ?? ''
  const firstAssistant = turns.find((t) => t.role === 'assistant')?.content ?? ''
  const out: Record<string, string> = {
    instruction: firstUser,
    input: '',
    output: firstAssistant,
  }
  if (sys) out.system = sys
  return JSON.stringify(out)
}

function downloadText(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/x-ndjson;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const SAMPLE_OPENAI = [
  JSON.stringify({
    messages: [
      { role: 'system', content: 'You are a concise SQL expert.' },
      { role: 'user', content: 'How do I count distinct active users per day?' },
      {
        role: 'assistant',
        content: 'SELECT DATE(created_at) AS day, COUNT(DISTINCT user_id) FROM events GROUP BY 1;',
      },
    ],
  }),
  JSON.stringify({
    messages: [
      { role: 'user', content: 'Explain HTTP 429 in one sentence.' },
      {
        role: 'assistant',
        content: 'HTTP 429 Too Many Requests indicates the client has exceeded its rate limit and should retry after backing off.',
      },
    ],
  }),
  JSON.stringify({
    messages: [
      { role: 'user', content: 'Broken sample with empty assistant reply' },
      { role: 'assistant', content: '' },
    ],
  }),
  JSON.stringify({
    conversations: [
      { from: 'human', value: 'Convert ShareGPT format cleanly!' },
      { from: 'gpt', value: 'Mixed ShareGPT rows are automatically normalized and converted.' },
    ],
  }),
].join('\n')

const SAMPLE_ALPACA = [
  JSON.stringify({
    instruction: 'Translate the following technical note into Japanese.',
    input: 'All files are processed strictly inside your browser.',
    output: 'すべてのファイルはブラウザ内のみで安全に処理されます。',
  }),
  JSON.stringify({
    instruction: 'Summarize the benefits of LoRA fine-tuning in 2 bullets.',
    input: '',
    output: '- Updates only low-rank adapter matrices, cutting VRAM usage dramatically.\n- Allows swapping task-specific adapters over one shared frozen base model.',
  }),
].join('\n')

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    inputEyebrow: string
    auditTitle: string
    auditEyebrow: string
    convertTitle: string
    convertEyebrow: string
    uploadBtn: string
    sampleOpenai: string
    sampleAlpaca: string
    maxTokensLabel: string
    targetFormatLabel: string
    validOnlyLabel: string
    statLines: string
    statValid: string
    statErrors: string
    statAvgTokens: string
    downloadBtn: string
    validBadge: string
    invalidBadge: string
    warnBadge: string
    linePrefix: (n: number) => string
  }
> = {
  en: {
    inputTitle: 'Fine-Tuning Dataset Input (.JSONL)',
    inputEyebrow: 'AUTO-DETECTS OPENAI MESSAGES · SHAREGPT · ALPACA',
    auditTitle: 'Line-by-Line Quality & Schema Audit',
    auditEyebrow: 'SYNTAX · ROLE ALTERNATION · EMPTY REPLIES · DUPLICATES · TOKENS',
    convertTitle: 'Converted Clean JSONL Output',
    convertEyebrow: 'CONVERT BETWEEN OPENAI ↔ SHAREGPT ↔ ALPACA',
    uploadBtn: 'Load .JSONL File',
    sampleOpenai: 'Mixed Sample (with Error)',
    sampleAlpaca: 'Alpaca Sample',
    maxTokensLabel: 'Max Token Warning Limit',
    targetFormatLabel: 'Target Export Format',
    validOnlyLabel: 'Export valid rows only (drop broken lines)',
    statLines: 'Total Samples',
    statValid: 'Valid Rows',
    statErrors: 'Failed Rows',
    statAvgTokens: 'Avg Est. Tokens',
    downloadBtn: 'Download .JSONL',
    validBadge: 'Valid',
    invalidBadge: 'Error',
    warnBadge: 'Warn',
    linePrefix: (n) => `Line ${n}`,
  },
  'zh-CN': {
    inputTitle: '微调数据集输入（JSONL）',
    inputEyebrow: '自动识别 OPENAI MESSAGES · SHAREGPT · ALPACA 格式',
    auditTitle: '逐行格式校验与质量审计报告',
    auditEyebrow: '检测 JSON 语法 · 角色交替 · 空回复 · 重复样本 · 超长 Token',
    convertTitle: '格式互转与清洗导出（JSONL）',
    convertEyebrow: 'OPENAI MESSAGES ↔ SHAREGPT ↔ ALPACA 一键互转',
    uploadBtn: '载入本地 .JSONL',
    sampleOpenai: '混合示例（含报错行）',
    sampleAlpaca: 'Alpaca 示例',
    maxTokensLabel: '单条最大 Token 告警阈值',
    targetFormatLabel: '目标导出格式',
    validOnlyLabel: '仅导出通过校验的干净样本（剔除错误行）',
    statLines: '样本总行数',
    statValid: '校验通过',
    statErrors: '错误行数',
    statAvgTokens: '平均估算 Token',
    downloadBtn: '下载清洗后 .JSONL',
    validBadge: '通过',
    invalidBadge: '报错',
    warnBadge: '告警',
    linePrefix: (n) => `第 ${n} 行`,
  },
  ja: {
    inputTitle: 'ファインチューニングデータ入力 (.JSONL)',
    inputEyebrow: 'OPENAI MESSAGES · SHAREGPT · ALPACA 自動判定',
    auditTitle: '行ごとのスキーマ＆品質チェック',
    auditEyebrow: '構文・ロール交互・空応答・重複サンプル・トークン超過検査',
    convertTitle: 'フォーマット変換＆クレンジング出力',
    convertEyebrow: 'OPENAI ↔ SHAREGPT ↔ ALPACA 相互変換',
    uploadBtn: '.JSONL を読込',
    sampleOpenai: '混合サンプル（エラー含む）',
    sampleAlpaca: 'Alpaca サンプル',
    maxTokensLabel: '最大トークン警告上限',
    targetFormatLabel: '出力フォーマット',
    validOnlyLabel: '正常な行のみ書き出す（エラー行を除外）',
    statLines: '総サンプル数',
    statValid: '正常行',
    statErrors: 'エラー行',
    statAvgTokens: '平均推定トークン',
    downloadBtn: '.JSONL を保存',
    validBadge: 'OK',
    invalidBadge: 'エラー',
    warnBadge: '警告',
    linePrefix: (n) => `${n} 行目`,
  },
}

export function FinetuneJsonlValidatorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [source, setSource] = useState<string>('')
  const [maxTokens, setMaxTokens] = useState<number>(4096)
  const [targetFormat, setTargetFormat] = useState<DatasetFormat>('openai')
  const [validOnly, setValidOnly] = useState<boolean>(true)

  const audits = useMemo(() => auditJsonl(source, maxTokens), [source, maxTokens])

  const summary = useMemo(() => {
    const validCount = audits.filter((a) => a.valid).length
    const errorCount = audits.length - validCount
    const totalTok = audits.reduce((s, a) => s + a.estTokens, 0)
    return {
      validCount,
      errorCount,
      avgTokens: audits.length > 0 ? Math.round(totalTok / audits.length) : 0,
    }
  }, [audits])

  const convertedJsonl = useMemo(() => {
    const rows = validOnly ? audits.filter((a) => a.valid) : audits.filter((a) => a.turns.length > 0)
    return rows.map((r) => serializeCanonical(r.turns, targetFormat)).join('\n')
  }, [audits, validOnly, targetFormat])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statLines} value={audits.length} />
        <StatTile label={copy.statValid} value={summary.validCount} />
        <StatTile label={copy.statErrors} value={summary.errorCount} />
        <StatTile label={copy.statAvgTokens} value={`~${summary.avgTokens}`} />
      </div>

      {/* Input */}
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept=".jsonl,.ndjson,.json,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void f.text().then((t) => setSource(t))
                e.target.value = ''
              }}
            />
            <ToolButton size="sm" variant="primary" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.uploadBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setSource(SAMPLE_OPENAI)}>
              <Sparkles className="h-3 w-3" />
              {copy.sampleOpenai}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setSource(SAMPLE_ALPACA)}>
              <Sparkles className="h-3 w-3" />
              {copy.sampleAlpaca}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <ToolTextarea
            rows={8}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder={SAMPLE_OPENAI}
            className="w-full pt-mono text-xs leading-relaxed"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <ToolField label={copy.maxTokensLabel}>
              <ToolInput
                type="number"
                min={128}
                max={200000}
                step={256}
                value={maxTokens}
                onChange={(e) => setMaxTokens(Math.max(128, Number(e.target.value) || 4096))}
                className="w-full pt-mono text-xs"
              />
            </ToolField>
            <ToolField label={copy.targetFormatLabel}>
              <ToolSelect
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value as DatasetFormat)}
              >
                <option value="openai">OpenAI Messages (messages[])</option>
                <option value="sharegpt">ShareGPT (conversations[])</option>
                <option value="alpaca">Alpaca (instruction / output)</option>
              </ToolSelect>
            </ToolField>
            <div className="flex items-end pb-1.5">
              <ToolToggle checked={validOnly} onChange={setValidOnly} label={copy.validOnlyLabel} />
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Audit + Converted Output */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel className="lg:col-span-6" eyebrow={copy.auditEyebrow} title={copy.auditTitle}>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {audits.map((row) => (
              <div
                key={row.lineNumber}
                className={`rounded-[var(--pt-radius-input)] border p-2.5 text-xs ${
                  !row.valid
                    ? 'border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/10'
                    : row.warnings.length > 0
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.valid ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                    )}
                    <span className="pt-mono font-bold text-[var(--pt-ink)]">
                      {copy.linePrefix(row.lineNumber)}
                    </span>
                    <ToolBadge tone="accent2">{row.detectedFormat}</ToolBadge>
                    <ToolBadge tone="neutral">~{row.estTokens} tok</ToolBadge>
                  </div>
                  <ToolBadge tone={row.valid ? 'success' : 'danger'}>
                    {row.valid ? copy.validBadge : copy.invalidBadge}
                  </ToolBadge>
                </div>

                {row.errors.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-[var(--pt-danger)]">
                    {row.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                )}
                {row.warnings.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-amber-500">
                    {row.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </ToolPanel>

        <ToolPanel
          className="lg:col-span-6"
          eyebrow={copy.convertEyebrow}
          title={copy.convertTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={convertedJsonl} />
              <ToolButton
                size="sm"
                variant="secondary"
                disabled={!convertedJsonl}
                onClick={() => downloadText(convertedJsonl, `finetune-${targetFormat}.jsonl`)}
              >
                <Download className="h-3.5 w-3.5" />
                {copy.downloadBtn}
              </ToolButton>
            </div>
          }
        >
          <div className="max-h-96 overflow-y-auto">
            <CodeOutput value={convertedJsonl} />
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
