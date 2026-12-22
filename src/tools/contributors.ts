import type { LocaleId } from '#/i18n/types'

export type ContributionKind = 'idea' | 'bug' | 'ux' | 'i18n' | 'code'

export interface ToolContributorCredit {
  /** Stable unique ID within this tool's credit list */
  id: string
  /** Public display name or handle (e.g. "@阿哲" or "Mika") */
  name: string
  /** Optional public profile / homepage link (https:// or http:// only) */
  url?: string
  /** Type of contribution that led to a real improvement */
  kind: ContributionKind
  /** Shipped date label, e.g. "2026-12" or "2026-12-22" */
  date: string
  /**
   * Concrete description of what was improved thanks to this contributor.
   * Accepts either a plain string or localized copy per locale.
   */
  contribution: string | Partial<Record<LocaleId, string>>
}

/**
 * Curated per-tool co-creation credits.
 *
 * Design principle:
 * - Only list real, verified contributions that resulted in a concrete improvement.
 * - Tools with no entries yet do NOT render an empty "thanks list"; they only show
 *   a subtle invite to suggest improvements.
 * - Supports all 324 tool IDs as well as flagship pages: "workflows", "airpane", "airlock".
 *
 * Example entry (you can also generate snippets via `node scripts/feedback-inbox.mjs --snippet <id>`):
 *
 *   'json-formatter': [
 *     {
 *       id: '2026-12-azhe-multiline',
 *       name: '@阿哲',
 *       url: 'https://github.com/example',
 *       kind: 'idea',
 *       date: '2026-12',
 *       contribution: {
 *         'zh-CN': '建议支持粘贴多行日志自动切分格式化',
 *         en: 'Suggested auto-splitting multi-line logs before formatting',
 *         ja: '複数行ログの自動分割フォーマットを提案',
 *       },
 *     },
 *   ],
 */
export const TOOL_CONTRIBUTORS: Record<string, readonly ToolContributorCredit[]> = {}

export function getToolCredits(toolId: string): readonly ToolContributorCredit[] {
  return TOOL_CONTRIBUTORS[toolId] ?? []
}

export function resolveCreditContribution(
  credit: ToolContributorCredit,
  locale: LocaleId,
): string {
  if (typeof credit.contribution === 'string') {
    return credit.contribution
  }
  return (
    credit.contribution[locale] ??
    credit.contribution['zh-CN'] ??
    credit.contribution.en ??
    credit.contribution.ja ??
    ''
  )
}

export function getSafeContributorUrl(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}
