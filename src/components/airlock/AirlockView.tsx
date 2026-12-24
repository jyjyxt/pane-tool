import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import {
  CodeOutput,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useShortcutLabels } from '#/lib/shortcuts'
import { AirlockImageRedactor } from '#/tools/airlock/AirlockImageRedactor'
import {
  DEFAULT_AIRLOCK_CONFIG,
  parseCustomTerms,
  sanitizeText,
  type AirlockCategoryId,
  type AirlockRuleConfig,
} from '#/tools/airlock/airlockEngine'
import {
  exportAirlockVaultJson,
  importAirlockVaultJson,
  removeAirlockVaultEntry,
  restoreFromActiveVault,
  sanitizeAndStoreInVault,
  setAirlockPersistInSession,
  useAirlockVault,
  wipeAirlockVault,
} from '#/tools/airlock/airlockVault'
import { useRelayedFiles, useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_SENSITIVE_TEXT = `# Production incident debug bundle (Acme Corp)
APP_ENV=production
OPENAI_API_KEY=sk-proj-9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b
DATABASE_URL=postgres://admin:S3cr3tPass!2026@10.24.88.19:5432/prod_billing
AUTH_HEADER="Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzk5IiwiZW1haWwiOiJhbGljZUBhY21lLmlvIn0.signature_payload_token_value"

[2026-12-19 10:15:02] ERROR Checkout failed for customer alice@acme.io
Phone: +86 138-0013-8000 | Client IP: 203.0.113.42 (loopback 127.0.0.1)
Contact backup: ops-lead@acme.io (phone 13912345678)
Support ref ID: 11010519491231002X`

const AIRLOCK_COPY: Record<
  LocaleId,
  {
    backCatalog: string
    eyebrow: string
    title: string
    subtitle: string
    tabText: string
    tabImage: string
    badgeZeroUpload: string
    badgeReversible: string
    loadSample: string
    outboundEyebrow: string
    outboundTitle: string
    inboundEyebrow: string
    inboundTitle: string
    rulesLabel: string
    customTermsLabel: string
    customTermsPlaceholder: string
    keepLoopback: string
    rawInputLabel: string
    rawInputPlaceholder: string
    sanitizedOutputLabel: string
    sanitizedPlaceholder: string
    sealAndCopy: string
    sealedCopied: string
    sealToVault: string
    clearInput: string
    aiReplyLabel: string
    aiReplyPlaceholder: string
    fillSampleReply: string
    restoredOutputLabel: string
    restoredPlaceholder: string
    omniTip: (pasteKey: string) => string
    statDetected: string
    statVaultSize: string
    statRestored: string
    unknownTokensWarn: (tokens: string) => string
    vaultEyebrow: string
    vaultTitle: string
    vaultEmpty: string
    vaultRamOnly: string
    vaultPersistSession: string
    revealOriginals: string
    hideOriginals: string
    exportVault: string
    importVault: string
    wipeVault: string
    importedOk: (count: number) => string
    importedErr: string
    ruleLabels: Record<Exclude<AirlockCategoryId, 'custom'>, string>
    categoryBadges: Record<AirlockCategoryId, string>
  }
> = {
  en: {
    backCatalog: 'Back to Catalog',
    eyebrow: 'Privacy Airlock · AI Safe Relay',
    title: 'AI Privacy Airlock — Reversible Local Redaction',
    subtitle:
      'Sanitize secrets, API keys, PII, and screenshots locally before pasting into ChatGPT or Claude — then paste the AI reply back to restore original values in one click. 0 B uploaded.',
    tabText: 'Text & Logs Airlock',
    tabImage: 'Screenshot Redaction',
    badgeZeroUpload: '100% Local RAM',
    badgeReversible: 'Reversible Vault',
    loadSample: 'Load Sample Log',
    outboundEyebrow: 'Step 1 · Outbound to AI',
    outboundTitle: 'Sanitize Sensitive Input',
    inboundEyebrow: 'Step 2 · Inbound from AI',
    inboundTitle: 'Restore Real Values from AI Reply',
    rulesLabel: 'Active Redaction Rules',
    customTermsLabel: 'Custom Sensitive Terms (company, client, codename)',
    customTermsPlaceholder: 'e.g. Acme Corp, Project Apollo, InternalDB (comma or newline separated)',
    keepLoopback: 'Keep 127.0.0.1 / 0.0.0.0',
    rawInputLabel: 'Raw text, .env, logs, SQL, or contract snippet',
    rawInputPlaceholder:
      'Paste logs, configs, JSON, emails, or contracts containing secrets. Everything stays strictly inside your browser…',
    sanitizedOutputLabel: 'Safe placeholder output (ready for AI)',
    sanitizedPlaceholder: 'Sanitized output with [SECRET_1], [EMAIL_1] placeholders will appear here…',
    sealAndCopy: 'Lock to Vault & Copy for AI',
    sealedCopied: 'Locked & Copied!',
    sealToVault: 'Save Mapping to Vault',
    clearInput: 'Clear',
    aiReplyLabel: 'Paste AI reply containing [TAG_N] placeholders',
    aiReplyPlaceholder:
      'Paste the response from ChatGPT / Claude / Cursor here. Matching tokens like [EMAIL_1] or [SECRET_1] will be restored instantly…',
    fillSampleReply: 'Simulate AI Reply',
    restoredOutputLabel: 'Restored output (original values reinstated)',
    restoredPlaceholder: 'Restored text with original values will appear here…',
    omniTip: (pasteKey) =>
      `Pro tip: Press ${pasteKey} anywhere in PaneTool with an AI reply in your clipboard — Omni automatically detects active Airlock tokens and restores them in place.`,
    statDetected: 'Detected Now',
    statVaultSize: 'Vault Entries',
    statRestored: 'Restored Tokens',
    unknownTokensWarn: (tokens) => `Not in current vault: ${tokens}`,
    vaultEyebrow: 'Local Memory Vault',
    vaultTitle: 'Active Token ↔ Original Dictionary',
    vaultEmpty:
      'Vault is empty. Sanitize any sensitive text above and click "Lock to Vault & Copy for AI" to store reversible mappings strictly in local memory.',
    vaultRamOnly: 'Pure RAM (auto-wipes on tab close)',
    vaultPersistSession: 'Keep across reload (sessionStorage)',
    revealOriginals: 'Reveal Originals',
    hideOriginals: 'Mask Originals',
    exportVault: 'Export JSON',
    importVault: 'Import JSON',
    wipeVault: 'Burn Vault',
    importedOk: (n) => `Imported ${n} vault entries locally.`,
    importedErr: 'Invalid vault JSON file.',
    ruleLabels: {
      secrets: 'API Keys & Secrets',
      jwt: 'JWT Tokens',
      connStr: 'DB / Auth URLs',
      email: 'Emails',
      phone: 'Phone Numbers',
      idCard: 'ID Card / SSN',
      bankCard: 'Bank Cards (Luhn)',
      ip: 'IP Addresses',
    },
    categoryBadges: {
      secrets: 'SECRET',
      jwt: 'JWT',
      connStr: 'CONN',
      email: 'EMAIL',
      phone: 'PHONE',
      idCard: 'ID',
      bankCard: 'CARD',
      ip: 'IP',
      custom: 'CUSTOM',
    },
  },
  'zh-CN': {
    backCatalog: '返回工具目录',
    eyebrow: '隐私气闸舱 · AI 脱敏中转站',
    title: 'AI 隐私气闸舱 —— 本地可逆脱敏与一键还原',
    subtitle:
      '把生产日志、.env 密钥、合同文本或截图发给 AI 前，先在本地一键替换成占位符并记入内存保险箱；拿到 AI 回复后贴回来，秒级还原真实值。全程零上传。',
    tabText: '文本 / 日志双向脱敏',
    tabImage: '截图 / 证件视觉打码',
    badgeZeroUpload: '100% 本地内存',
    badgeReversible: '可逆还原保险箱',
    loadSample: '载入示例日志',
    outboundEyebrow: '第一步 · 发给 AI 前出舱脱敏',
    outboundTitle: '敏感内容自动识别与占位替换',
    inboundEyebrow: '第二步 · 收到 AI 回复后入舱还原',
    inboundTitle: '把 AI 回复里的占位符一键还原真值',
    rulesLabel: '启用脱敏规则',
    customTermsLabel: '自定义专有敏感词（公司名 / 客户名 / 项目代号）',
    customTermsPlaceholder: '例如：Acme Corp, 星辰项目, 内部核心库（用逗号或换行分隔）',
    keepLoopback: '保留 127.0.0.1 / 0.0.0.0',
    rawInputLabel: '粘贴原始日志、.env、JSON、SQL 或合同段落',
    rawInputPlaceholder:
      '在此粘贴含密钥、邮箱、手机号、身份证或内网 IP 的文本，所有计算 100% 在浏览器本地完成…',
    sanitizedOutputLabel: '脱敏安全版（可直接放心贴给 ChatGPT / Claude）',
    sanitizedPlaceholder: '替换成 [SECRET_1]、[EMAIL_1] 等占位符的安全文本将实时显示在这里…',
    sealAndCopy: '锁入保险箱并复制给 AI',
    sealedCopied: '已锁定并复制！',
    sealToVault: '仅存入保险箱',
    clearInput: '清空',
    aiReplyLabel: '粘贴包含 [TAG_N] 占位符的 AI 回复',
    aiReplyPlaceholder:
      '把 AI 生成的修复配置、SQL 或改写文案贴到这里，自动匹配下方保险箱并即时还原真实密钥与信息…',
    fillSampleReply: '模拟一段 AI 回复',
    restoredOutputLabel: '还原真值版（可直接使用）',
    restoredPlaceholder: '还原后的完整文本将实时显示在这里…',
    omniTip: (pasteKey) =>
      `效率秘技：在 PaneTool 任意页面直接按 ${pasteKey} 粘贴 AI 回复，万能入口会自动识别保险箱里的占位符并原地一键还原！`,
    statDetected: '本次命中敏感项',
    statVaultSize: '保险箱词条数',
    statRestored: '已还原占位符',
    unknownTokensWarn: (tokens) => `当前保险箱未找到对应词条：${tokens}`,
    vaultEyebrow: '本地内存保险箱',
    vaultTitle: '占位符 ↔ 原始敏感值映射表',
    vaultEmpty:
      '保险箱为空。先在左侧粘贴敏感内容并点击「锁入保险箱并复制给 AI」，映射仅存放在当前浏览器内存中，关闭标签页自动销毁。',
    vaultRamOnly: '纯内存模式（关页即焚）',
    vaultPersistSession: '刷新保留（仅限当前标签页 sessionStorage）',
    revealOriginals: '显示原文',
    hideOriginals: '遮蔽原文',
    exportVault: '导出 JSON',
    importVault: '导入 JSON',
    wipeVault: '一键焚毁',
    importedOk: (n) => `已在本地导入 ${n} 条映射记录。`,
    importedErr: '无效的保险箱 JSON 文件。',
    ruleLabels: {
      secrets: 'API 密钥 / Token',
      jwt: 'JWT 令牌',
      connStr: '数据库 / 带密链接',
      email: '电子邮箱',
      phone: '手机号 / 电话',
      idCard: '身份证号 / SSN',
      bankCard: '银行卡号（Luhn 校验）',
      ip: 'IP 地址',
    },
    categoryBadges: {
      secrets: '密钥',
      jwt: 'JWT',
      connStr: '连接串',
      email: '邮箱',
      phone: '手机',
      idCard: '证件',
      bankCard: '卡号',
      ip: 'IP',
      custom: '自定义',
    },
  },
  ja: {
    backCatalog: 'カタログへ戻る',
    eyebrow: 'プライバシーエアロック · AI 安全中継',
    title: 'AI プライバシーエアロック — ローカル可逆マスキング',
    subtitle:
      'ChatGPT や Claude に送る前に API キー・個人情報・スクリーンショットをブラウザ内でプレースホルダ置換。AI の返信を戻せばワンクリックで元の値へ復元します。',
    tabText: 'テキスト・ログ双方向マスク',
    tabImage: '画像・スクショ黒塗り',
    badgeZeroUpload: '100% ローカルメモリ',
    badgeReversible: '可逆ボルト',
    loadSample: 'サンプルログ読込',
    outboundEyebrow: 'Step 1 · AI 送信前',
    outboundTitle: '機密情報の自動検出と置換',
    inboundEyebrow: 'Step 2 · AI 返信後',
    inboundTitle: 'プレースホルダを元の値へ復元',
    rulesLabel: 'マスキングルール',
    customTermsLabel: 'カスタム機密語（社名・顧客名・案件コードなど）',
    customTermsPlaceholder: '例：Acme Corp, Project Orion（カンマまたは改行区切り）',
    keepLoopback: '127.0.0.1 / 0.0.0.0 は除外',
    rawInputLabel: '元のログ・.env・JSON・SQL・契約文など',
    rawInputPlaceholder:
      '秘密鍵・メール・電話番号・IP などを含むテキストを貼り付けてください。すべてブラウザ内で処理されます…',
    sanitizedOutputLabel: 'AI 送信用の安全テキスト',
    sanitizedPlaceholder: '[SECRET_1] や [EMAIL_1] に置換されたテキストがここに表示されます…',
    sealAndCopy: 'ボルト保存＆AI用にコピー',
    sealedCopied: '保存してコピー済み',
    sealToVault: 'ボルトに保存のみ',
    clearInput: 'クリア',
    aiReplyLabel: '[TAG_N] を含む AI の返信を貼り付け',
    aiReplyPlaceholder:
      'ChatGPT / Claude の回答を貼り付けると、ローカルボルトと照合して元の値へ即座に復元します…',
    fillSampleReply: 'AI 返信をテスト',
    restoredOutputLabel: '復元結果（元の値に戻したテキスト）',
    restoredPlaceholder: '復元されたテキストがここに表示されます…',
    omniTip: (pasteKey) =>
      `ヒント：PaneTool のどの画面でも AI の返信を ${pasteKey} 貼り付けするだけで、オムニ入口がボルト内のトークンを自動復元します。`,
    statDetected: '検出数',
    statVaultSize: 'ボルト登録数',
    statRestored: '復元トークン',
    unknownTokensWarn: (tokens) => `ボルト未登録のトークン: ${tokens}`,
    vaultEyebrow: 'ローカルメモリボルト',
    vaultTitle: 'プレースホルダ ↔ 元の値マッピング',
    vaultEmpty:
      'ボルトは空です。左側で「ボルト保存＆AI用にコピー」を実行すると、タブ内メモリのみにマッピングが保持されます。',
    vaultRamOnly: '純 RAM モード（タブ終了で消去）',
    vaultPersistSession: 'リロード時も保持 (sessionStorage)',
    revealOriginals: '元の値を表示',
    hideOriginals: '元の値を隠す',
    exportVault: 'JSON 書出',
    importVault: 'JSON 読込',
    wipeVault: '即時消去',
    importedOk: (n) => `${n} 件のエントリをローカルに読み込みました。`,
    importedErr: '無効なボルト JSON です。',
    ruleLabels: {
      secrets: 'API キー・秘密値',
      jwt: 'JWT トークン',
      connStr: 'DB / 認証 URL',
      email: 'メールアドレス',
      phone: '電話番号',
      idCard: 'マイナンバー/ID/SSN',
      bankCard: 'カード番号 (Luhn)',
      ip: 'IP アドレス',
    },
    categoryBadges: {
      secrets: 'SECRET',
      jwt: 'JWT',
      connStr: 'CONN',
      email: 'EMAIL',
      phone: 'PHONE',
      idCard: 'ID',
      bankCard: 'CARD',
      ip: 'IP',
      custom: 'CUSTOM',
    },
  },
}

const RULE_KEYS: Array<Exclude<AirlockCategoryId, 'custom'>> = [
  'secrets',
  'jwt',
  'connStr',
  'email',
  'phone',
  'idCard',
  'bankCard',
  'ip',
]

function maskOriginalPreview(val: string): string {
  if (val.length <= 6) return '••••••'
  return `${val.slice(0, 3)}••••${val.slice(-3)}`
}

export function AirlockView() {
  const copy = useLocalizedCopy(AIRLOCK_COPY)
  const shortcuts = useShortcutLabels()
  const vault = useAirlockVault()

  const [activeTab, setActiveTab] = useState<'text' | 'image'>('text')
  const [config, setConfig] = useState<AirlockRuleConfig>(DEFAULT_AIRLOCK_CONFIG)
  const [customTermsInput, setCustomTermsInput] = useState('')
  const [rawInput, setRawInput] = useState('')
  const [aiReplyInput, setAiReplyInput] = useState('')
  const [copiedSanitized, setCopiedSanitized] = useState(false)
  const [revealVault, setRevealVault] = useState(false)
  const [vaultNotice, setVaultNotice] = useState<string | null>(null)
  const [relayedImages, setRelayedImages] = useState<File[] | null>(null)
  const importInputRef = useRef<HTMLInputElement>(null)

  // Consume relayed text (e.g. from Omni Paste or AirPane)
  useRelayedText('airlock', (text) => {
    setActiveTab('text')
    // If text already matches vault placeholders, route to Restore pane automatically!
    const probe = restoreFromActiveVault(text)
    if (probe.restoredCount > 0) {
      setAiReplyInput(text)
    } else {
      setRawInput(text)
    }
  })

  // Consume relayed image files (e.g. screenshot pasted or beamed from phone camera via AirPane)
  useRelayedFiles('airlock', (files) => {
    const imgs = files.filter(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(f.name),
    )
    if (imgs.length > 0) {
      setRelayedImages(imgs)
      setActiveTab('image')
    }
  })

  const handleConsumedRelayedImages = useCallback(() => {
    setRelayedImages(null)
  }, [])

  const effectiveConfig = useMemo<AirlockRuleConfig>(
    () => ({
      ...config,
      customTerms: parseCustomTerms(customTermsInput),
    }),
    [config, customTermsInput],
  )

  // Live preview of sanitization (uses current vault numbering so preview is 100% consistent)
  const previewResult = useMemo(
    () => sanitizeText(rawInput, effectiveConfig, vault.entries),
    [rawInput, effectiveConfig, vault.entries],
  )

  // Live restoration of AI reply
  const restoreResult = useMemo(
    () => restoreFromActiveVault(aiReplyInput),
    // Re-evaluate whenever vault updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aiReplyInput, vault.updatedAt, vault.entries.length],
  )

  useEffect(() => {
    if (!vaultNotice) return
    const t = window.setTimeout(() => setVaultNotice(null), 3000)
    return () => window.clearTimeout(t)
  }, [vaultNotice])

  const handleLockAndCopy = useCallback(
    async (alsoCopy: boolean) => {
      if (!rawInput.trim()) return
      const committed = sanitizeAndStoreInVault(rawInput, effectiveConfig)
      if (alsoCopy) {
        try {
          await navigator.clipboard.writeText(committed.sanitizedText)
          trackToolOutput('copy', 'airlock')
          setCopiedSanitized(true)
          window.setTimeout(() => setCopiedSanitized(false), 1800)
        } catch {
          // ignore clipboard errors
        }
      } else {
        trackToolOutput('complete', 'airlock')
      }
    },
    [rawInput, effectiveConfig],
  )

  const handleLoadSample = () => {
    setCustomTermsInput('Acme Corp')
    setRawInput(SAMPLE_SENSITIVE_TEXT)
  }

  const handleSimulateAiReply = () => {
    let entries = vault.entries
    if (entries.length === 0 && rawInput.trim()) {
      const committed = sanitizeAndStoreInVault(rawInput, effectiveConfig)
      entries = committed.entries
    } else if (entries.length === 0) {
      const committed = sanitizeAndStoreInVault(SAMPLE_SENSITIVE_TEXT, {
        ...effectiveConfig,
        customTerms: ['Acme Corp'],
      })
      setCustomTermsInput('Acme Corp')
      setRawInput(SAMPLE_SENSITIVE_TEXT)
      entries = committed.entries
    }
    const sampleTokens = entries.slice(0, 4).map((e) => e.token)
    if (sampleTokens.length === 0) return
    const first = sampleTokens[0]
    const second = sampleTokens[1] ?? first
    const third = sampleTokens[2] ?? first
    setAiReplyInput(
      `Here is the fixed configuration & incident summary:\n\n1. Rotate credential ${first} immediately and verify connection ${second}.\n2. Notify ${third} once the retry queue drains.\n3. Keep local healthcheck on 127.0.0.1 untouched.`,
    )
  }

  const handleExportVault = () => {
    const json = exportAirlockVaultJson()
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panetool-airlock-vault-${Date.now()}.json`
    a.click()
    trackToolOutput('download', 'airlock')
    URL.revokeObjectURL(url)
  }

  const handleImportVault = async (file: File) => {
    try {
      const text = await file.text()
      const res = importAirlockVaultJson(text)
      setVaultNotice(res.ok ? copy.importedOk(res.count) : copy.importedErr)
    } catch {
      setVaultNotice(copy.importedErr)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase transition-colors hover:text-[var(--pt-accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{copy.backCatalog}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <ToolBadge tone="accent">
              <ShieldCheck className="h-3 w-3" />
              <span>{copy.eyebrow}</span>
            </ToolBadge>
            <ToolBadge tone="success">{copy.badgeZeroUpload}</ToolBadge>
            <ToolBadge tone="neutral">{copy.badgeReversible}</ToolBadge>
          </div>
          <h1 className="pt-display text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
            {copy.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.subtitle}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={activeTab === 'text' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('text')}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{copy.tabText}</span>
          </ToolButton>
          <ToolButton
            variant={activeTab === 'image' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('image')}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{copy.tabImage}</span>
          </ToolButton>
        </div>
      </div>

      {activeTab === 'image' ? (
        <AirlockImageRedactor
          initialFiles={relayedImages}
          onConsumedInitialFiles={handleConsumedRelayedImages}
        />
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-3 gap-3">
            <StatTile label={copy.statDetected} value={previewResult.totalReplacements} />
            <StatTile label={copy.statVaultSize} value={vault.entries.length} />
            <StatTile label={copy.statRestored} value={restoreResult.restoredCount} />
          </div>

          {/* Two-Column Airlock Chamber */}
          <div className="grid gap-5 xl:grid-cols-2">
            {/* Step 1: Outbound Sanitize */}
            <ToolPanel
              eyebrow={copy.outboundEyebrow}
              title={copy.outboundTitle}
              actions={
                <div className="flex items-center gap-1.5">
                  <ToolButton variant="ghost" size="sm" onClick={handleLoadSample}>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{copy.loadSample}</span>
                  </ToolButton>
                  {rawInput && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setRawInput('')}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{copy.clearInput}</span>
                    </ToolButton>
                  )}
                </div>
              }
            >
              <div className="space-y-4">
                {/* Rule Toggles */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pt-label">{copy.rulesLabel}</span>
                    <ToolToggle
                      checked={config.preserveLoopbackIp}
                      onChange={(preserveLoopbackIp) =>
                        setConfig((prev) => ({ ...prev, preserveLoopbackIp }))
                      }
                      label={copy.keepLoopback}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {RULE_KEYS.map((key) => {
                      const active = config[key]
                      const count = previewResult.countsByCategory[key]
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs font-semibold transition-colors ${
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          <span>{copy.ruleLabels[key]}</span>
                          {count > 0 && (
                            <span className="rounded-full bg-black/20 px-1.5 text-[0.75rem] tabular-nums">
                              {count}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Custom Sensitive Terms */}
                <ToolField label={copy.customTermsLabel}>
                  <ToolInput
                    value={customTermsInput}
                    onChange={(e) => setCustomTermsInput(e.target.value)}
                    placeholder={copy.customTermsPlaceholder}
                  />
                </ToolField>

                {/* Raw Input */}
                <ToolField label={copy.rawInputLabel}>
                  <ToolTextarea
                    rows={7}
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    placeholder={copy.rawInputPlaceholder}
                  />
                </ToolField>

                {/* Commit & Copy CTA */}
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    variant="primary"
                    disabled={!rawInput.trim()}
                    onClick={() => void handleLockAndCopy(true)}
                  >
                    {copiedSanitized ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedSanitized ? copy.sealedCopied : copy.sealAndCopy}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    disabled={!rawInput.trim() || previewResult.totalReplacements === 0}
                    onClick={() => void handleLockAndCopy(false)}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>{copy.sealToVault}</span>
                  </ToolButton>
                </div>

                {/* Sanitized Preview */}
                <ToolField label={copy.sanitizedOutputLabel}>
                  <CodeOutput
                    value={previewResult.sanitizedText}
                    placeholder={copy.sanitizedPlaceholder}
                    className="max-h-56 overflow-y-auto"
                  />
                </ToolField>
              </div>
            </ToolPanel>

            {/* Step 2: Inbound Restore */}
            <ToolPanel
              eyebrow={copy.inboundEyebrow}
              title={copy.inboundTitle}
              actions={
                <ToolButton variant="ghost" size="sm" onClick={handleSimulateAiReply}>
                  <Unlock className="h-3.5 w-3.5" />
                  <span>{copy.fillSampleReply}</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <ToolField label={copy.aiReplyLabel}>
                  <ToolTextarea
                    rows={8}
                    value={aiReplyInput}
                    onChange={(e) => setAiReplyInput(e.target.value)}
                    placeholder={copy.aiReplyPlaceholder}
                  />
                </ToolField>

                {restoreResult.unknownTokens.length > 0 && (
                  <div
                    className="border border-[var(--pt-warning)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs text-[var(--pt-warning)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {copy.unknownTokensWarn(restoreResult.unknownTokens.join(', '))}
                  </div>
                )}

                <ToolField
                  label={copy.restoredOutputLabel}
                  hint={
                    restoreResult.restoredCount > 0
                      ? `${restoreResult.restoredCount} ✓`
                      : undefined
                  }
                >
                  <CodeOutput
                    value={restoreResult.restoredText}
                    placeholder={copy.restoredPlaceholder}
                    className="max-h-72 overflow-y-auto"
                  />
                </ToolField>

                <div
                  className="flex items-start gap-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.omniTip(shortcuts.paste)}</span>
                </div>
              </div>
            </ToolPanel>
          </div>

          {/* Local Ephemeral Vault */}
          <ToolPanel
            eyebrow={copy.vaultEyebrow}
            title={copy.vaultTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setRevealVault((v) => !v)}
                  disabled={vault.entries.length === 0}
                >
                  {revealVault ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{revealVault ? copy.hideOriginals : copy.revealOriginals}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handleExportVault}
                  disabled={vault.entries.length === 0}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportVault}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.importVault}</span>
                </ToolButton>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportVault(f)
                    e.target.value = ''
                  }}
                />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => wipeAirlockVault()}
                  disabled={vault.entries.length === 0}
                >
                  <Flame className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                  <span>{copy.wipeVault}</span>
                </ToolButton>
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <ToolToggle
                checked={vault.persistInSession}
                onChange={(next) => setAirlockPersistInSession(next)}
                label={vault.persistInSession ? copy.vaultPersistSession : copy.vaultRamOnly}
              />
              {vaultNotice && (
                <span className="pt-mono text-xs font-semibold text-[var(--pt-accent)]">
                  {vaultNotice}
                </span>
              )}
            </div>

            {vault.entries.length === 0 ? (
              <div
                className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center text-xs text-[var(--pt-ink-muted)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {copy.vaultEmpty}
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {vault.entries.map((entry) => (
                  <div
                    key={entry.token}
                    className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="pt-mono text-xs font-bold text-[var(--pt-accent)]">
                          {entry.token}
                        </span>
                        <span className="border border-[var(--pt-border)] px-1 py-0.2 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                          {copy.categoryBadges[entry.category]}
                        </span>
                      </div>
                      <div className="truncate pt-mono text-xs text-[var(--pt-ink-soft)]">
                        {revealVault ? entry.original : maskOriginalPreview(entry.original)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAirlockVaultEntry(entry.token)}
                      className="shrink-0 cursor-pointer p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-danger)]"
                      aria-label={`Remove ${entry.token}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </ToolPanel>
        </>
      )}

      <ToolCoCreationSection
        toolId="airlock"
        toolName={copy.title}
        toolCode="SAFE"
        categoryId="airlock"
      />
    </div>
  )
}
