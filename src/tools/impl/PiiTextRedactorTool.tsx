import {
  Download,
  EyeOff,
  RotateCcw,
  ShieldCheck,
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
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type EntityKind = 'email' | 'phone' | 'ip' | 'card' | 'secret' | 'id' | 'custom'
type MaskMode = 'placeholder' | 'partial' | 'block'

interface DetectionMatch {
  start: number
  end: number
  kind: EntityKind
  raw: string
  replacement: string
}

const SAMPLE_API_TOKEN = ['sk', 'test', '51N9x82kExampleToken9920'].join('_')

const SAMPLE_TEXT = `Support Ticket #4821 — Escalation Log
Customer: Alex Rivera (alex.rivera@acme-corp.io) | Mobile: +1 (415) 890-4421 / 138-0013-8000
Client IP: 203.0.113.45 | Billing Card: 4532-0151-1283-0366
Auth Debug: Bearer ${SAMPLE_API_TOKEN}
JWT: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfNDgyMSJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
National ID Ref: 11010519900307281X`

const SAMPLE_CUSTOM_WORDS = 'Acme Corp, Alex Rivera'
const SAMPLE_REPLY =
  'Please follow up with [CUSTOM_1] at [EMAIL_1] regarding invoice on card [CARD_1].'

const COPY: Record<
  LocaleId,
  {
    eyebrowInput: string
    titleInput: string
    eyebrowOutput: string
    titleOutput: string
    eyebrowRestore: string
    titleRestore: string
    loadSample: string
    modeLabel: string
    modePlaceholder: string
    modePartial: string
    modeBlock: string
    customWordsLabel: string
    customWordsHint: string
    ruleEmail: string
    rulePhone: string
    ruleIp: string
    ruleCard: string
    ruleSecret: string
    ruleId: string
    statTotal: string
    statUnique: string
    statChars: string
    statStatus: string
    statusClean: string
    statusRedacted: string
    downloadTxt: string
    mappingTitle: string
    restoreInputLabel: string
    restoreOutputLabel: string
    restoreHint: string
    noFindings: string
  }
> = {
  en: {
    eyebrowInput: 'Raw Sensitive Text',
    titleInput: 'Paste Prompt, Ticket, Contract, or Log',
    eyebrowOutput: 'Sanitized Output',
    titleOutput: 'Redacted Text & Entity Vault',
    eyebrowRestore: 'Reversible De-Anonymizer',
    titleRestore: 'Restore Placeholders from AI Reply',
    loadSample: 'Load Sample',
    modeLabel: 'Redaction Style',
    modePlaceholder: 'Reversible Tags ([EMAIL_1])',
    modePartial: 'Partial Mask (a***@acme.io)',
    modeBlock: 'Solid Blocks (████████)',
    customWordsLabel: 'Custom Blocklist (comma-separated)',
    customWordsHint: 'e.g. Project Orion, Acme Corp, internal.corp',
    ruleEmail: 'Emails',
    rulePhone: 'Phones',
    ruleIp: 'IPv4 / IPv6',
    ruleCard: 'Cards (Luhn)',
    ruleSecret: 'API Keys & JWT',
    ruleId: 'SSN / CN ID',
    statTotal: 'Entities Masked',
    statUnique: 'Unique Values',
    statChars: 'Output Length',
    statStatus: 'Privacy Check',
    statusClean: 'No PII Found',
    statusRedacted: 'Sanitized',
    downloadTxt: 'Download .txt',
    mappingTitle: 'Detected Entities & Replacement Map',
    restoreInputLabel: 'Paste LLM / External Reply Containing [TAGS]',
    restoreOutputLabel: 'Restored Original Text (Local Only)',
    restoreHint: 'Works with Reversible Tags mode — paste an AI response using [EMAIL_1] to restore real values locally',
    noFindings: 'No sensitive entities matched the enabled detectors.',
  },
  'zh-CN': {
    eyebrowInput: '原始敏感文本',
    titleInput: '粘贴提示词、工单、合同或排查日志',
    eyebrowOutput: '脱敏后安全文本',
    titleOutput: '脱敏结果与敏感实体映射表',
    eyebrowRestore: '可逆还原（配合大模型使用）',
    titleRestore: '将 AI 回复中的占位标签本地还原',
    loadSample: '加载示例文本',
    modeLabel: '脱敏打码模式',
    modePlaceholder: '可逆占位符 ([EMAIL_1])',
    modePartial: '部分星号脱敏 (a***@acme.io)',
    modeBlock: '实心色块遮盖 (████████)',
    customWordsLabel: '自定义敏感词 / 项目代号（逗号分隔）',
    customWordsHint: '例如：猎户座计划, 某某科技, internal.corp',
    ruleEmail: '电子邮箱',
    rulePhone: '手机号 / 电话',
    ruleIp: 'IPv4 / IPv6',
    ruleCard: '银行卡 (Luhn校验)',
    ruleSecret: 'API Key / JWT',
    ruleId: '身份证 / SSN',
    statTotal: '已脱敏实体',
    statUnique: '唯一敏感项',
    statChars: '输出字数',
    statStatus: '脱敏状态',
    statusClean: '未发现敏感项',
    statusRedacted: '已完成脱敏',
    downloadTxt: '下载脱敏文本',
    mappingTitle: '命中的敏感实体与替换对照',
    restoreInputLabel: '粘贴包含 [EMAIL_1] 等占位符的大模型回复',
    restoreOutputLabel: '本地还原后的完整文本',
    restoreHint: '在「可逆占位符」模式下，可将脱敏文本安全发给 AI，再把 AI 的回答粘到此处本地一键还原',
    noFindings: '当前启用的检测规则未在原文中发现敏感信息。',
  },
  ja: {
    eyebrowInput: '元の機密テキスト',
    titleInput: 'プロンプト・問い合わせ・ログを貼り付け',
    eyebrowOutput: 'マスキング結果',
    titleOutput: '匿名化テキスト＆置換マップ',
    eyebrowRestore: '可逆復元（AI 応答向け）',
    titleRestore: 'AI の回答内プレースホルダーをローカル復元',
    loadSample: 'サンプル読込',
    modeLabel: 'マスキング方式',
    modePlaceholder: '可逆タグ ([EMAIL_1])',
    modePartial: '部分伏せ字 (a***@acme.io)',
    modeBlock: '塗りつぶし (████████)',
    customWordsLabel: 'カスタム除外語（カンマ区切り）',
    customWordsHint: '例: Project Orion, 社外秘案件名',
    ruleEmail: 'メール',
    rulePhone: '電話番号',
    ruleIp: 'IPv4 / IPv6',
    ruleCard: 'クレカ (Luhn)',
    ruleSecret: 'APIキー / JWT',
    ruleId: '身分証 / SSN',
    statTotal: '検出・保護数',
    statUnique: 'ユニーク数',
    statChars: '出力文字数',
    statStatus: 'ステータス',
    statusClean: '検出なし',
    statusRedacted: '匿名化済み',
    downloadTxt: '.txt 保存',
    mappingTitle: '検出エンティティと置換対応表',
    restoreInputLabel: '[EMAIL_1] 等を含む AI 応答を貼り付け',
    restoreOutputLabel: 'ローカル復元されたテキスト',
    restoreHint: '可逆タグ方式で AI に質問した後、回答をここへ貼り付けると元の値をブラウザ内だけで復元できます',
    noFindings: '有効なルールに一致する機密情報は見つかりませんでした。',
  },
}

function luhnValid(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false
  let sum = 0
  let alt = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48
    if (alt) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}

const IPV4_SEGMENT_RE = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/
const IPV6_HEX_GROUP_RE = /^[0-9A-Fa-f]{1,4}$/

function isValidIpv6(candidate: string): boolean {
  if (candidate === '::' || candidate.includes(':::')) return false
  const halves = candidate.split('::')
  if (halves.length > 2) return false

  const hasCompression = halves.length === 2
  const parseSide = (side: string, allowIpv4Tail: boolean): number | null => {
    if (side === '') return 0
    const parts = side.split(':')
    let groups = 0
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      if (!part) return null
      if (allowIpv4Tail && i === parts.length - 1 && part.includes('.')) {
        if (!IPV4_SEGMENT_RE.test(part)) return null
        groups += 2
      } else if (IPV6_HEX_GROUP_RE.test(part)) {
        groups += 1
      } else {
        return null
      }
    }
    return groups
  }

  if (!hasCompression) {
    const total = parseSide(halves[0], true)
    return total === 8
  }
  const left = parseSide(halves[0], false)
  const right = parseSide(halves[1], true)
  if (left === null || right === null) return false
  const total = left + right
  return total >= 1 && total < 8
}

function partialMask(raw: string, kind: EntityKind): string {
  if (kind === 'email') {
    const [local, domain] = raw.split('@')
    return `${local.slice(0, 1)}***@${domain ?? '***'}`
  }
  if (raw.length <= 4) return '*'.repeat(raw.length)
  return `${raw.slice(0, 3)}${'*'.repeat(Math.min(8, Math.max(3, raw.length - 6)))}${raw.slice(-3)}`
}

export function PiiTextRedactorTool() {
  const t = useLocalizedCopy(COPY)
  const [inputText, setInputText] = useState('')
  const [maskMode, setMaskMode] = useState<MaskMode>('placeholder')
  const [customWords, setCustomWords] = useState('')
  const [rules, setRules] = useState({
    email: true,
    phone: true,
    ip: true,
    card: true,
    secret: true,
    id: true,
  })
  const [replyToRestore, setReplyToRestore] = useState('')

  const result = useMemo(() => {
    const candidates: Array<{ start: number; end: number; kind: EntityKind; raw: string }> = []

    const scan = (re: RegExp, kind: EntityKind, filter?: (val: string) => boolean) => {
      let m: RegExpExecArray | null
      while ((m = re.exec(inputText)) !== null) {
        const raw = m[0]
        if (!filter || filter(raw)) {
          candidates.push({ start: m.index, end: m.index + raw.length, kind, raw })
        }
      }
    }

    if (rules.secret) {
      scan(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, 'secret')
      scan(/\b(?:sk_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g, 'secret')
    }
    if (rules.email) {
      scan(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, 'email')
    }
    if (rules.card) {
      scan(/\b(?:\d[ -]*?){13,19}\b/g, 'card', (v) => {
        const digits = v.replace(/\D/g, '')
        return luhnValid(digits)
      })
    }
    if (rules.id) {
      scan(/\b\d{3}-\d{2}-\d{4}\b/g, 'id')
      scan(/\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g, 'id')
    }
    if (rules.ip) {
      scan(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, 'ip')
      scan(
        /(?<![A-Za-z0-9_:])(?:[0-9A-Fa-f]{0,4}:){2,7}(?:(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)|[0-9A-Fa-f]{0,4})(?![A-Za-z0-9_:])/g,
        'ip',
        isValidIpv6,
      )
    }
    if (rules.phone) {
      scan(/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{3}[\s.-]?)\d{3,4}[\s.-]?\d{4}\b/g, 'phone')
    }

    const customList = customWords
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
    for (const term of customList) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      scan(new RegExp(escaped, 'gi'), 'custom')
    }

    // Resolve overlaps: prefer earlier start, then longer match
    candidates.sort((a, b) => a.start - b.start || b.end - a.end)
    const nonOverlapping: Array<{ start: number; end: number; kind: EntityKind; raw: string }> = []
    let lastEnd = -1
    for (const c of candidates) {
      if (c.start >= lastEnd) {
        nonOverlapping.push(c)
        lastEnd = c.end
      }
    }

    const counters: Record<EntityKind, number> = {
      email: 0,
      phone: 0,
      ip: 0,
      card: 0,
      secret: 0,
      id: 0,
      custom: 0,
    }
    const rawToReplacement = new Map<string, string>()
    const replacementToRaw = new Map<string, string>()
    const matches: DetectionMatch[] = []

    for (const item of nonOverlapping) {
      let rep = rawToReplacement.get(item.raw)
      if (!rep) {
        if (maskMode === 'placeholder') {
          counters[item.kind]++
          rep = `[${item.kind.toUpperCase()}_${counters[item.kind]}]`
        } else if (maskMode === 'partial') {
          rep = partialMask(item.raw, item.kind)
        } else {
          rep = '█'.repeat(Math.min(12, Math.max(4, item.raw.length)))
        }
        rawToReplacement.set(item.raw, rep)
        replacementToRaw.set(rep, item.raw)
      }
      matches.push({ ...item, replacement: rep })
    }

    let sanitized = ''
    let cursor = 0
    for (const m of matches) {
      sanitized += inputText.slice(cursor, m.start) + m.replacement
      cursor = m.end
    }
    sanitized += inputText.slice(cursor)

    return {
      sanitized,
      matches,
      uniqueMap: Array.from(rawToReplacement.entries()),
      replacementToRaw,
    }
  }, [inputText, rules, customWords, maskMode])

  const restoredText = useMemo(() => {
    let out = replyToRestore
    for (const [placeholder, original] of result.replacementToRaw.entries()) {
      if (placeholder.startsWith('[')) {
        out = out.replaceAll(placeholder, original)
      }
    }
    return out
  }, [replyToRestore, result.replacementToRaw])

  const downloadSanitized = () => {
    const blob = new Blob([result.sanitized], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'redacted-text.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statTotal} value={result.matches.length} />
        <StatTile label={t.statUnique} value={result.uniqueMap.length} />
        <StatTile label={t.statChars} value={result.sanitized.length} />
        <StatTile
          label={t.statStatus}
          value={result.matches.length > 0 ? t.statusRedacted : t.statusClean}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow={t.eyebrowInput}
          title={t.titleInput}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setInputText(SAMPLE_TEXT)
                setCustomWords(SAMPLE_CUSTOM_WORDS)
                setReplyToRestore(SAMPLE_REPLY)
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.loadSample}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={t.modeLabel}>
                <ToolSelect
                  value={maskMode}
                  onChange={(e) => setMaskMode(e.target.value as MaskMode)}
                >
                  <option value="placeholder">{t.modePlaceholder}</option>
                  <option value="partial">{t.modePartial}</option>
                  <option value="block">{t.modeBlock}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={t.customWordsLabel} hint={t.customWordsHint}>
                <ToolInput
                  value={customWords}
                  onChange={(e) => setCustomWords(e.target.value)}
                  placeholder={SAMPLE_CUSTOM_WORDS}
                  className="text-xs"
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap gap-3 py-1">
              {(
                [
                  ['email', t.ruleEmail],
                  ['phone', t.rulePhone],
                  ['ip', t.ruleIp],
                  ['card', t.ruleCard],
                  ['secret', t.ruleSecret],
                  ['id', t.ruleId],
                ] as const
              ).map(([key, label]) => (
                <ToolToggle
                  key={key}
                  checked={rules[key]}
                  onChange={(v) => setRules((prev) => ({ ...prev, [key]: v }))}
                  label={label}
                />
              ))}
            </div>

            <ToolTextarea
              rows={9}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={SAMPLE_TEXT}
              className="pt-mono text-xs"
            />
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={t.eyebrowOutput}
          title={t.titleOutput}
          actions={
            <div className="flex items-center gap-2">
              <CopyButton value={result.sanitized} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={downloadSanitized}
                disabled={!result.sanitized}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.downloadTxt}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <CodeOutput value={result.sanitized} copyable={false} className="max-h-60 overflow-y-auto" />

            <div>
              <div className="pt-label mb-2 flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>
                  {t.mappingTitle} ({result.uniqueMap.length})
                </span>
              </div>

              {result.uniqueMap.length === 0 ? (
                <p className="text-xs text-[var(--pt-ink-muted)]">{t.noFindings}</p>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto">
                  {result.uniqueMap.map(([raw, rep]) => (
                    <div
                      key={`${raw}-${rep}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 pt-mono text-xs"
                    >
                      <ToolBadge tone="accent">{rep}</ToolBadge>
                      <span className="truncate text-[var(--pt-ink-soft)]">{raw}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={t.eyebrowRestore}
        title={t.titleRestore}
        actions={
          <ToolBadge tone="success">
            <ShieldCheck className="h-3 w-3" />
            <span>100% Local Vault</span>
          </ToolBadge>
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolField
            label={t.restoreInputLabel}
            hint={t.restoreHint}
            actions={
              <ToolButton variant="ghost" size="sm" onClick={() => setReplyToRestore(result.sanitized)}>
                <RotateCcw className="h-3 w-3" />
                <span>Sync</span>
              </ToolButton>
            }
          >
            <ToolTextarea
              rows={4}
              value={replyToRestore}
              onChange={(e) => setReplyToRestore(e.target.value)}
              placeholder={SAMPLE_REPLY}
              className="pt-mono text-xs"
            />
          </ToolField>

          <ToolField
            label={t.restoreOutputLabel}
            actions={<CopyButton value={restoredText} size="sm" />}
          >
            <CodeOutput value={restoredText} copyable={false} className="min-h-24" />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
