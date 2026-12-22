import type { LocaleId } from '#/i18n/types'

export type ContributionKind = 'idea' | 'bug' | 'ux' | 'code'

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
   * Optional friendly tool name for homepage "recently improved" highlights.
   * Falls back to `toolId` if omitted.
   */
  toolLabel?: string | Partial<Record<LocaleId, string>>
  /**
   * Concrete description of what was improved thanks to this contributor.
   * Accepts either a plain string or localized copy per locale.
   */
  contribution: string | Partial<Record<LocaleId, string>>
}

export interface RecentToolCreditItem {
  toolId: string
  href: string
  credit: ToolContributorCredit
}

/**
 * Curated per-tool co-creation credits.
 *
 * Design principle:
 * - Only list real, verified contributions that resulted in a concrete improvement.
 * - Supports all tool IDs as well as flagship pages: "workflows", "airpane", "airlock".
 *
 * Example entry (you can also generate snippets via `pnpm feedback:inbox -- --snippet <id>`):
 *
 *   'json-formatter': [
 *     {
 *       id: '2026-12-azhe-multiline',
 *       name: '@阿哲',
 *       url: 'https://github.com/example',
 *       kind: 'idea',
 *       date: '2026-12',
 *       toolLabel: { 'zh-CN': 'JSON 格式化', en: 'JSON Formatter', ja: 'JSON 整形' },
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

export function resolveToolHref(toolId: string): string {
  if (toolId === 'workflows') return '/workflows'
  if (toolId === 'airpane') return '/airpane'
  if (toolId === 'airlock') return '/airlock'
  return `/tools/${toolId}`
}

export function getRecentToolCredits(limit = 6): readonly RecentToolCreditItem[] {
  const flattened: RecentToolCreditItem[] = []
  for (const [toolId, credits] of Object.entries(TOOL_CONTRIBUTORS)) {
    const href = resolveToolHref(toolId)
    for (const credit of credits) {
      flattened.push({ toolId, href, credit })
    }
  }

  flattened.sort((a, b) => b.credit.date.localeCompare(a.credit.date))
  return flattened.slice(0, Math.max(0, limit))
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

export function resolveCreditToolLabel(
  toolId: string,
  credit: ToolContributorCredit,
  locale: LocaleId,
): string {
  if (!credit.toolLabel) return toolId
  if (typeof credit.toolLabel === 'string') return credit.toolLabel
  return (
    credit.toolLabel[locale] ??
    credit.toolLabel['zh-CN'] ??
    credit.toolLabel.en ??
    credit.toolLabel.ja ??
    toolId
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
