import type { LocaleId } from '#/i18n/types'
import {
  DEFAULT_AIRLOCK_CONFIG,
  findVaultMatchesInText,
  sanitizeText,
} from '#/tools/airlock/airlockEngine'
import {
  getAirlockVaultSnapshot,
  restoreFromActiveVault,
  sanitizeAndStoreInVault,
} from '#/tools/airlock/airlockVault'
import { registerTextDetector } from '../registry'
import type { OmniField, OmniTextDetector } from '../types'
import { resolveLocalizedText } from '../utils'

const MAX_SNIFF_CHARS = 60_000

const AIRLOCK_RESTORE_DETECTOR: OmniTextDetector = {
  id: 'airlock-restore',
  priority: 110,
  modes: ['paste', 'search'],
  quickCheck: (trimmed) => trimmed.includes('[') && trimmed.includes('_') && trimmed.includes(']'),
  detect: ({ raw, locale }) => {
    if (raw.length > MAX_SNIFF_CHARS) return null
    const vault = getAirlockVaultSnapshot()
    if (vault.entries.length === 0) return null
    const matched = findVaultMatchesInText(raw, vault.entries)
    if (matched.length === 0) return null

    const restored = restoreFromActiveVault(raw)
    if (restored.restoredCount === 0) return null

    const preview =
      restored.restoredText.length > 480
        ? `${restored.restoredText.slice(0, 480)}…`
        : restored.restoredText

    const fields: OmniField[] = [
      {
        label: resolveLocalizedText(
          { en: 'Restored Tokens', 'zh-CN': '已还原占位符', ja: '復元トークン' },
          locale,
        ),
        value: `${restored.restoredCount} (${matched.slice(0, 4).join(', ')}${matched.length > 4 ? '…' : ''})`,
        tone: 'good',
      },
      {
        label: resolveLocalizedText(
          { en: 'Local Vault', 'zh-CN': '本地内存保险箱', ja: 'ローカルボルト' },
          locale,
        ),
        value: resolveLocalizedText(
          {
            en: `${vault.entries.length} active entries · 0 B uploaded`,
            'zh-CN': `${vault.entries.length} 条映射 · 零上传`,
            ja: `${vault.entries.length} 件登録 · 送信ゼロ`,
          },
          locale,
        ),
      },
    ]

    return {
      kind: 'airlock-restore',
      badge: resolveLocalizedText(
        { en: 'AIRLOCK RESTORE', 'zh-CN': '气闸一键还原', ja: 'エアロック復元' },
        locale,
      ),
      title: resolveLocalizedText(
        {
          en: `Matched ${restored.restoredCount} Vault Placeholder(s)`,
          'zh-CN': `命中 ${restored.restoredCount} 处本地保险箱占位符`,
          ja: `${restored.restoredCount} 件のボルトトークンを復元`,
        },
        locale,
      ),
      summary: resolveLocalizedText(
        {
          en: 'Original values reinstated locally in RAM.',
          'zh-CN': '已用本地内存保险箱即时还原真实敏感值。',
          ja: 'ローカルメモリボルトから元の値を復元しました。',
        },
        locale,
      ),
      statusBadge: {
        label: resolveLocalizedText(
          { en: 'REINSTATED', 'zh-CN': '已还原真值', ja: '復元完了' },
          locale,
        ),
        tone: 'good',
      },
      fields,
      previewCode: preview,
      primaryCopyLabel: resolveLocalizedText(
        { en: 'Copy Restored', 'zh-CN': '复制还原结果', ja: '復元結果をコピー' },
        locale,
      ),
      primaryCopyValue: restored.restoredText,
      actions: [
        {
          toolId: 'airlock',
          route: 'airlock',
          label: resolveLocalizedText(
            { en: 'Open in Airlock', 'zh-CN': '在隐私气闸舱打开', ja: 'エアロックで開く' },
            locale,
          ),
          relayKind: 'text',
          relayText: raw,
        },
      ],
    }
  },
}

const AIRLOCK_SANITIZE_DETECTOR: OmniTextDetector = {
  id: 'airlock-sanitize',
  priority: 76,
  modes: ['paste'],
  detect: ({ raw, locale }) => {
    if (raw.length < 10 || raw.length > MAX_SNIFF_CHARS) return null

    // Probe without mutating vault first
    const vault = getAirlockVaultSnapshot()
    const probe = sanitizeText(raw, DEFAULT_AIRLOCK_CONFIG, vault.entries)
    if (probe.totalReplacements === 0) return null

    const hasHighRiskSecret =
      probe.countsByCategory.secrets > 0 ||
      probe.countsByCategory.connStr > 0 ||
      probe.countsByCategory.idCard > 0 ||
      probe.countsByCategory.bankCard > 0

    // Avoid hijacking benign single-value pastes (e.g. a lone email or single IP)
    if (!hasHighRiskSecret && probe.totalReplacements < 2) {
      return null
    }

    // Commit to local RAM vault on paste so user can press Enter to copy safe text
    // and later paste the AI reply back for automatic restoration!
    const committed = sanitizeAndStoreInVault(raw, DEFAULT_AIRLOCK_CONFIG)

    const summaryParts: string[] = []
    const labelMap: Record<string, Record<LocaleId, string>> = {
      secrets: { en: 'Secrets', 'zh-CN': '密钥', ja: '秘密鍵' },
      jwt: { en: 'JWT', 'zh-CN': 'JWT', ja: 'JWT' },
      connStr: { en: 'DB URL', 'zh-CN': '连接串', ja: 'DB URL' },
      email: { en: 'Email', 'zh-CN': '邮箱', ja: 'メール' },
      phone: { en: 'Phone', 'zh-CN': '手机号', ja: '電話' },
      idCard: { en: 'ID/SSN', 'zh-CN': '证件号', ja: 'ID' },
      bankCard: { en: 'Card', 'zh-CN': '卡号', ja: 'カード' },
      ip: { en: 'IP', 'zh-CN': 'IP', ja: 'IP' },
    }
    for (const [k, count] of Object.entries(committed.countsByCategory)) {
      if (count > 0 && labelMap[k]) {
        summaryParts.push(`${resolveLocalizedText(labelMap[k], locale)} ×${count}`)
      }
    }

    const preview =
      committed.sanitizedText.length > 480
        ? `${committed.sanitizedText.slice(0, 480)}…`
        : committed.sanitizedText

    const fields: OmniField[] = [
      {
        label: resolveLocalizedText(
          { en: 'Masked Entities', 'zh-CN': '已拦截敏感项', ja: '検出した機密' },
          locale,
        ),
        value: summaryParts.join(' · '),
        tone: 'warn',
      },
      {
        label: resolveLocalizedText(
          { en: 'Reversible Vault', 'zh-CN': '可逆还原状态', ja: '復元ボルト' },
          locale,
        ),
        value: resolveLocalizedText(
          {
            en: 'Saved in RAM — paste AI reply later to auto-restore',
            'zh-CN': '已锁入内存保险箱，稍后 ⌘V 粘贴 AI 回复自动还原',
            ja: 'RAM 保存済み — AI 返信を ⌘V で自動復元',
          },
          locale,
        ),
        tone: 'good',
      },
    ]

    return {
      kind: 'airlock-sanitize',
      badge: resolveLocalizedText(
        { en: 'PRIVACY AIRLOCK', 'zh-CN': 'AI 隐私气闸舱', ja: 'AI エアロック' },
        locale,
      ),
      title: resolveLocalizedText(
        {
          en: `Redacted ${committed.totalReplacements} Secret(s) for AI`,
          'zh-CN': `已原地脱敏 ${committed.totalReplacements} 处敏感信息`,
          ja: `${committed.totalReplacements} 件の機密をローカル置換`,
        },
        locale,
      ),
      summary: summaryParts.join(', '),
      statusBadge: {
        label: resolveLocalizedText(
          { en: 'SAFE FOR AI', 'zh-CN': '可放心发 AI', ja: 'AI 送信可' },
          locale,
        ),
        tone: 'good',
      },
      fields,
      previewCode: preview,
      primaryCopyLabel: resolveLocalizedText(
        { en: 'Copy Safe Text', 'zh-CN': '复制脱敏版给 AI', ja: '安全版をコピー' },
        locale,
      ),
      primaryCopyValue: committed.sanitizedText,
      actions: [
        {
          toolId: 'airlock',
          route: 'airlock',
          label: resolveLocalizedText(
            { en: 'Refine in Airlock', 'zh-CN': '进入隐私气闸舱精修', ja: 'エアロックで調整' },
            locale,
          ),
          relayKind: 'text',
          relayText: raw,
        },
        {
          toolId: 'airpane',
          route: 'airpane',
          label: resolveLocalizedText(
            { en: 'Beam via AirPane', 'zh-CN': '通过虫洞传到手机', ja: 'AirPane で転送' },
            locale,
          ),
          relayKind: 'text',
          relayText: committed.sanitizedText,
        },
      ],
    }
  },
}

export function registerAirlockDetectors(): void {
  registerTextDetector(AIRLOCK_RESTORE_DETECTOR)
  registerTextDetector(AIRLOCK_SANITIZE_DETECTOR)
}
