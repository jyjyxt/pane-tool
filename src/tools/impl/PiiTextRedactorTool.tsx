import {
  AlertTriangle,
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
import {
  DEFAULT_DETECTOR_RULES,
  redactPiiText,
  restoreRedactedReply,
  type DetectorId,
  type DetectorRules,
  type MaskMode,
} from '#/tools/text/piiRedactorEngine'

const SAMPLE_API_TOKEN = ['sk', 'test', '51N9x82kExampleToken9920'].join('_')

const SAMPLE_TEXT = `Support Ticket #4821 — Escalation Log
Customer: Alex Rivera (alex.rivera@acme-corp.io) | US: +1 (415) 890-4421
NG Mobile: +234 801 234 5678 (alt: 0801 234 5678)
NIN: 12345678901 | Ref #: 12345678901 | BVN: 22123456789
GTBank: 0123456789 | Billing Card: 4532-0151-1283-0366
Client IP: 203.0.113.45 | EVM: 0x71C7656EC7ab88b098defB751B7401B5f6d8976F
Solana: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
Auth Debug: Bearer ${SAMPLE_API_TOKEN}
JWT: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfNDgyMSJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
National ID Ref: 11010519900307281X`

const SAMPLE_CUSTOM_WORDS = 'Acme Corp, Alex Rivera'
const SAMPLE_REPLY =
  'Please follow up with [CUSTOM_1] at [EMAIL_1] or [PHONE_2] regarding [NG_BANK_1] and wallet [EVM_ADDR_1].'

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
    groupCore: string
    groupRegionalCrypto: string
    ruleEmail: string
    rulePhone: string
    ruleIp: string
    ruleCard: string
    ruleSecret: string
    ruleId: string
    ruleNgId: string
    ruleNgBank: string
    ruleEvm: string
    ruleSolana: string
    rulePrivateKey: string
    privKeyAlertTitle: string
    privKeyAlertBody: string
    statTotal: string
    statUnique: string
    statChars: string
    statStatus: string
    statusClean: string
    statusRedacted: string
    statusHighRisk: string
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
    groupCore: 'Core PII & Secrets',
    groupRegionalCrypto: 'Nigerian IDs & Wallet Secrets',
    ruleEmail: 'Emails',
    rulePhone: 'Phones (+234 / 0xxx)',
    ruleIp: 'IPv4 / IPv6',
    ruleCard: 'Cards (Luhn)',
    ruleSecret: 'API Keys & JWT',
    ruleId: 'SSN / CN ID',
    ruleNgId: 'NIN / BVN (labelled)',
    ruleNgBank: 'NG Bank / NUBAN',
    ruleEvm: 'EVM 0x Address',
    ruleSolana: 'Solana Base58',
    rulePrivateKey: '64-Hex Private Key',
    privKeyAlertTitle: 'Potential 64-hex private key detected',
    privKeyAlertBody:
      'Never paste raw wallet private keys into AI prompts, tickets, or screenshots. Keep this redacted — if it was already exposed elsewhere, rotate the wallet and move funds immediately.',
    statTotal: 'Entities Masked',
    statUnique: 'Unique Values',
    statChars: 'Output Length',
    statStatus: 'Privacy Check',
    statusClean: 'No PII Found',
    statusRedacted: 'Sanitized',
    statusHighRisk: 'Private Key Masked',
    downloadTxt: 'Download .txt',
    mappingTitle: 'Detected Entities & Replacement Map',
    restoreInputLabel: 'Paste LLM / External Reply Containing [TAGS]',
    restoreOutputLabel: 'Restored Original Text (Local Only)',
    restoreHint:
      'Works with Reversible Tags mode — paste an AI response using [EMAIL_1] to restore real values locally',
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
    groupCore: '通用隐私与密钥',
    groupRegionalCrypto: '尼日利亚证件与钱包密钥',
    ruleEmail: '电子邮箱',
    rulePhone: '手机号 (+234 / 0xxx)',
    ruleIp: 'IPv4 / IPv6',
    ruleCard: '银行卡 (Luhn校验)',
    ruleSecret: 'API Key / JWT',
    ruleId: '身份证 / SSN',
    ruleNgId: 'NIN / BVN（带标签）',
    ruleNgBank: '尼日利亚银行账号',
    ruleEvm: 'EVM 0x 地址',
    ruleSolana: 'Solana Base58 地址',
    rulePrivateKey: '64 位十六进制私钥',
    privKeyAlertTitle: '检测到疑似 64 位私钥',
    privKeyAlertBody:
      '切勿将原始钱包私钥发送给任何 AI 模型、工单或截图。请仅复制脱敏文本；若私钥此前已外泄，请立即转移资产并更换新钱包。',
    statTotal: '已脱敏实体',
    statUnique: '唯一敏感项',
    statChars: '输出字数',
    statStatus: '脱敏状态',
    statusClean: '未发现敏感项',
    statusRedacted: '已完成脱敏',
    statusHighRisk: '已拦截疑似私钥',
    downloadTxt: '下载脱敏文本',
    mappingTitle: '命中的敏感实体与替换对照',
    restoreInputLabel: '粘贴包含 [EMAIL_1] 等占位符的大模型回复',
    restoreOutputLabel: '本地还原后的完整文本',
    restoreHint:
      '在「可逆占位符」模式下，可将脱敏文本安全发给 AI，再把 AI 的回答粘到此处本地一键还原',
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
    groupCore: '基本 PII・シークレット',
    groupRegionalCrypto: 'ナイジェリア ID・ウォレット秘密鍵',
    ruleEmail: 'メール',
    rulePhone: '電話番号 (+234 / 0xxx)',
    ruleIp: 'IPv4 / IPv6',
    ruleCard: 'クレカ (Luhn)',
    ruleSecret: 'APIキー / JWT',
    ruleId: '身分証 / SSN',
    ruleNgId: 'NIN / BVN（ラベル付き）',
    ruleNgBank: 'NG 銀行口座 (NUBAN)',
    ruleEvm: 'EVM 0x アドレス',
    ruleSolana: 'Solana Base58',
    rulePrivateKey: '64桁 16進 秘密鍵',
    privKeyAlertTitle: '64 桁の秘密鍵の可能性がある文字列を検出',
    privKeyAlertBody:
      '生のウォレット秘密鍵は AI プロンプト・チケット・スクショに絶対に貼らないでください。すでに外部へ露出した場合は直ちに資産を新ウォレットへ移行してください。',
    statTotal: '検出・保護数',
    statUnique: 'ユニーク数',
    statChars: '出力文字数',
    statStatus: 'ステータス',
    statusClean: '検出なし',
    statusRedacted: '匿名化済み',
    statusHighRisk: '秘密鍵を保護',
    downloadTxt: '.txt 保存',
    mappingTitle: '検出エンティティと置換対応表',
    restoreInputLabel: '[EMAIL_1] 等を含む AI 応答を貼り付け',
    restoreOutputLabel: 'ローカル復元されたテキスト',
    restoreHint:
      '可逆タグ方式で AI に質問した後、回答をここへ貼り付けると元の値をブラウザ内だけで復元できます',
    noFindings: '有効なルールに一致する機密情報は見つかりませんでした。',
  },
}

export function PiiTextRedactorTool() {
  const t = useLocalizedCopy(COPY)
  const [inputText, setInputText] = useState('')
  const [maskMode, setMaskMode] = useState<MaskMode>('placeholder')
  const [customWords, setCustomWords] = useState('')
  const [rules, setRules] = useState<DetectorRules>(() => ({ ...DEFAULT_DETECTOR_RULES }))
  const [replyToRestore, setReplyToRestore] = useState('')

  const result = useMemo(
    () => redactPiiText(inputText, rules, customWords, maskMode),
    [inputText, rules, customWords, maskMode],
  )

  const restoredText = useMemo(
    () => restoreRedactedReply(replyToRestore, result.replacementToRaw),
    [replyToRestore, result.replacementToRaw],
  )

  const downloadSanitized = () => {
    const blob = new Blob([result.sanitized], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'redacted-text.txt'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const coreDetectors: ReadonlyArray<readonly [DetectorId, string]> = [
    ['email', t.ruleEmail],
    ['phone', t.rulePhone],
    ['ip', t.ruleIp],
    ['card', t.ruleCard],
    ['secret', t.ruleSecret],
    ['id', t.ruleId],
  ]

  const regionalCryptoDetectors: ReadonlyArray<readonly [DetectorId, string]> = [
    ['ngId', t.ruleNgId],
    ['ngBank', t.ruleNgBank],
    ['evmAddress', t.ruleEvm],
    ['solanaAddress', t.ruleSolana],
    ['privateKey', t.rulePrivateKey],
  ]

  const renderDetectorToggle = ([key, label]: readonly [DetectorId, string]) => {
    const count = result.detectorCounts[key]
    return (
      <div key={key} className="inline-flex items-center gap-1.5">
        <ToolToggle
          checked={rules[key]}
          onChange={(v) => setRules((prev) => ({ ...prev, [key]: v }))}
          label={label}
        />
        {count > 0 && (
          <span
            className={
              key === 'privateKey'
                ? 'rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)] px-1.5 py-0.5 pt-mono text-[10px] font-semibold leading-none text-[#f5f2ea]'
                : 'rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[10px] font-semibold leading-none text-[var(--pt-accent)]'
            }
          >
            {count}
          </span>
        )}
      </div>
    )
  }

  const statusText =
    result.detectorCounts.privateKey > 0
      ? t.statusHighRisk
      : result.matches.length > 0
        ? t.statusRedacted
        : t.statusClean

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statTotal} value={result.matches.length} />
        <StatTile label={t.statUnique} value={result.uniqueCount} />
        <StatTile label={t.statChars} value={result.sanitized.length} />
        <StatTile label={t.statStatus} value={statusText} />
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

              <ToolField
                label={t.customWordsLabel}
                hint={t.customWordsHint}
                actions={
                  result.detectorCounts.custom > 0 ? (
                    <ToolBadge tone="neutral">{result.detectorCounts.custom}</ToolBadge>
                  ) : undefined
                }
              >
                <ToolInput
                  size="sm"
                  value={customWords}
                  onChange={(e) => setCustomWords(e.target.value)}
                  placeholder={SAMPLE_CUSTOM_WORDS}
                />
              </ToolField>
            </div>

            <div className="space-y-2.5 rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-2.5">
              <div className="space-y-1.5">
                <div className="pt-label text-[11px] text-[var(--pt-ink-muted)]">
                  {t.groupCore}
                </div>
                <div className="flex flex-wrap gap-x-3.5 gap-y-2">
                  {coreDetectors.map(renderDetectorToggle)}
                </div>
              </div>

              <div className="border-t border-[var(--pt-border-subtle)] pt-2 space-y-1.5">
                <div className="pt-label text-[11px] text-[var(--pt-ink-muted)]">
                  {t.groupRegionalCrypto}
                </div>
                <div className="flex flex-wrap gap-x-3.5 gap-y-2">
                  {regionalCryptoDetectors.map(renderDetectorToggle)}
                </div>
              </div>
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
            {result.detectorCounts.privateKey > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[var(--pt-danger)] bg-[color-mix(in_srgb,var(--pt-danger)_10%,var(--pt-surface))] px-3 py-2.5 text-xs text-[var(--pt-ink)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-[var(--pt-danger)]">
                    {t.privKeyAlertTitle} ({result.detectorCounts.privateKey})
                  </div>
                  <p className="leading-relaxed text-[var(--pt-ink-soft)]">
                    {t.privKeyAlertBody}
                  </p>
                </div>
              </div>
            )}

            <CodeOutput
              value={result.sanitized}
              copyable={false}
              className="max-h-60 overflow-y-auto"
            />

            <div>
              <div className="pt-label mb-2 flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>
                  {t.mappingTitle} ({result.vault.length})
                </span>
              </div>

              {result.vault.length === 0 ? (
                <p className="text-xs text-[var(--pt-ink-muted)]">{t.noFindings}</p>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto">
                  {result.vault.map((entry) => (
                    <div
                      key={`${entry.replacement}-${entry.primaryRaw}`}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 pt-mono text-xs"
                    >
                      <div className="flex shrink-0 items-center gap-1.5">
                        <ToolBadge tone={entry.kind === 'privateKey' ? 'danger' : 'accent'}>
                          {entry.replacement}
                        </ToolBadge>
                        {entry.count > 1 && (
                          <span className="text-[10px] text-[var(--pt-ink-muted)]">
                            ×{entry.count}
                          </span>
                        )}
                      </div>
                      <span className="min-w-0 flex-1 truncate text-right text-[var(--pt-ink-soft)]">
                        {entry.variants.join(' / ')}
                      </span>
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
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setReplyToRestore(result.sanitized)}
              >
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
