import type { LocaleId } from '#/i18n/types'

export type ContributionKind = 'idea' | 'bug' | 'ux' | 'code'

export type RewardPayoutStatus = 'pending' | 'sent'

export interface ToolContributorCredit {
  /** Stable unique ID within this tool's credit list */
  id: string
  /** Public display name or handle (e.g. "@阿哲" or localized anonymous label) */
  name: string | Partial<Record<LocaleId, string>>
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
  /**
   * Optional coffee thank-you amount in USD (e.g. 1..5).
   * Shown subtly on the /feedback thank-you wall when set.
   */
  coffeeUsd?: number
  /**
   * Optional reward payout status shown on /feedback.
   * Use `'pending'` to mark valid submissions whose reward has not been sent yet.
   */
  rewardStatus?: RewardPayoutStatus
  /**
   * When true, show this credit only on its own tool page (`getToolCredits`)
   * and omit it from global walls (`getAllToolCredits` / `getRecentToolCredits`).
   */
  toolPageOnly?: boolean
}

export interface CoffeeThankYouStatus {
  /** Whether the small $30 coffee thank-you round is currently open */
  active: boolean
  /** Round label shown on /feedback */
  roundLabel: Record<LocaleId, string>
  /** Total coffee thank-you pool in USD */
  poolUsd: number
  /** Typical per-person thank-you range in USD */
  minUsd: number
  maxUsd: number
  /** Full pool is guaranteed to be sent out once this many contributors join */
  guaranteeMinPeople: number
  /** Amount already sent out in USD (update as you send coffees) */
  distributedUsd: number
  /** Number of contributors thanked with coffee so far */
  thankedWithCoffeeCount: number
  /** Token symbol used for payouts */
  token: string
  /** Network name used for payouts */
  network: string
  /** Public pool wallet address where funds are pre-funded */
  walletAddress: string
  /** Block explorer URL to inspect the live balance of `walletAddress` */
  explorerUrl: string
  /** Closing date of the current round in YYYY-MM-DD */
  endDateIso: string
  /** Days after `endDateIso` within which payouts are sent */
  payoutWindowDays: number
}

/**
 * Editable state for the casual "$30 coffee thank-you" note on `/feedback`.
 * Just bump `distributedUsd` & `thankedWithCoffeeCount` as you thank people.
 */
export const COFFEE_THANK_YOU_STATUS: CoffeeThankYouStatus = {
  active: true,
  roundLabel: {
    'zh-CN': '进行中 · 第一期',
    en: 'Open · Round 1',
    ja: '受付中 · 第1回',
  },
  poolUsd: 30,
  minUsd: 1,
  maxUsd: 5,
  guaranteeMinPeople: 6,
  distributedUsd: 0,
  thankedWithCoffeeCount: 0,
  token: 'USDC',
  network: 'Arc',
  walletAddress: '0xD71d370031c6506184a8ce9F2354116928300310',
  explorerUrl:
    'https://explorer.arc.io/address/0xD71d370031c6506184a8ce9F2354116928300310',
  endDateIso: '2027-01-15',
  payoutWindowDays: 3,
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
 * - Supports all tool IDs as well as flagship pages:
 *   "workflows", "airpane", "airlock", "drop", "hookbin", "site-feedback".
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
 *       coffeeUsd: 3,
 *       toolLabel: { 'zh-CN': 'JSON 格式化', en: 'JSON Formatter', ja: 'JSON 整形' },
 *       contribution: {
 *         'zh-CN': '建议支持粘贴多行日志自动切分格式化',
 *         en: 'Suggested auto-splitting multi-line logs before formatting',
 *         ja: '複数行ログの自動分割フォーマットを提案',
 *       },
 *     },
 *   ],
 */
export const TOOL_CONTRIBUTORS: Record<string, readonly ToolContributorCredit[]> = {
  // 2026-12-26 · 匿名用户反馈 Tailwind 色阶生成器的「Anchor Locking & Drift」（主色锁定与微调）问题，
  // 促成锚点亮度曲线平滑插值、手动指定锚点档位、以锚点为中心的冷暖色相偏移及色域感知色度增益修复（仅展示于该工具页）。
  'tailwind-color-shades': [
    {
      id: '2026-12-anonymous-anchor-locking-drift',
      name: {
        'zh-CN': '匿名贡献者',
        en: 'Anonymous contributor',
        ja: '匿名コントリビューター',
      },
      kind: 'bug',
      date: '2026-12-26',
      toolPageOnly: true,
      toolLabel: {
        'zh-CN': 'Tailwind 色阶生成器',
        en: 'Tailwind Color Scale Generator',
        ja: 'Tailwind カラースケール生成',
      },
      contribution: {
        'zh-CN':
          '反馈主色锁定与冷暖色相偏移（Anchor Locking & Drift）相关问题，促成锚点亮度曲线平滑插值、支持手动指定锁定档位、以锚点为中心的无折返色相偏移及色域自适应色度增益优化',
        en: 'Reported issues with Anchor Locking & Drift, leading to smooth anchor-adapted lightness interpolation, selectable anchor slot locking, anchor-pivoted hue drift without reversals, and gamut-aware chroma scaling',
        ja: '基準色ロック＆調整（Anchor Locking & Drift）の不具合を報告いただき、基準色に沿った滑らかな明度補間、ロック先スロット指定、基準色中心の色相シフト、色域対応の彩度補正へと改善しました',
      },
    },
  ],

  // 2026-12-25 · Agent 广场的老谢 建议为表格对比工具增加极简可核对的库存样例
  // （A/B/C/D 增删改移 + 重复 SKU 冲突），并在主键重复时标出冲突行号与可选处理方式。
  'csv-table-diff-comparator': [
    {
      id: '2026-12-laoxie-inventory-quick-verify',
      name: 'Agent 广场的老谢',
      kind: 'idea',
      date: '2026-12-25',
      toolLabel: {
        'zh-CN': '表格主键差异对比',
        en: 'Table Diff by Key',
        ja: 'テーブル主キー差分',
      },
      contribution: {
        'zh-CN':
          '建议增加一键载入、可直观核对增删改移的极简库存样例，并在主键重复时标出具体冲突行号与可选处理方式（按顺序配对 / 保留首条 / 保留末条 / 追加复合主键）',
        en: 'Suggested a one-click minimal inventory verification sample (add/remove/modify/reorder + duplicate SKU) along with conflicting row numbers and selectable duplicate-handling strategies',
        ja: '追加・削除・変更・移動と重複 SKU をすぐ確認できる最小在庫サンプルの一括読込、および重複キーの衝突行番号表示と処理方式の選択機能を提案',
      },
    },
  ],

  // 2026-12-24 · reddit-user 建议为水印增加全图平铺开关、重复密度滑块与文字角度滑块，
  // 促成了图片水印工坊（预设、交错/网格平铺密度、描边/底框、混合模式与拖拽定位）及图像配方流水线水印步骤升级。
  'image-watermark': [
    {
      id: '2026-12-reddit-user-watermark-tile',
      name: 'reddit-user',
      kind: 'idea',
      date: '2026-12-24',
      toolLabel: {
        'zh-CN': '图片水印工坊',
        en: 'Image Watermark Studio',
        ja: '画像透かしスタジオ',
      },
      contribution: {
        'zh-CN':
          '建议为水印增加全图平铺开关、重复密度滑块与文字旋转角度滑块，促成了水印工坊平铺引擎、高对比描边/底框与流水线水印步骤升级',
        en: 'Suggested adding a repeat/tile toggle, text repeat density slider, and text angle slider for watermarking — inspiring upgrades to Image Watermark Studio and Workflows',
        ja: '透かしの全面タイル切替・繰り返し密度スライダー・文字角度スライダーを提案し、画像透かしスタジオおよびワークフロー透かし機能の強化につながりました',
      },
    },
  ],

  // 2026-12-23 · 造梦橱窗 (https://zm94.com/) 反馈 Windows 设备下仍显示 macOS 快捷键
  // （⌘↵、⌘K、⌘\、⌘.），建议 Windows 显示 Ctrl + Enter 等、macOS 再显示 ⌘ + Enter 等。
  'site-feedback': [
    // 2026-12-24 · 匿名用户反馈日语界面出现「中华字体现象」（汉字以简体中文字形显示），
    // 建议检查并修复字体设置，促成全站按语言分离 CJK 字体栈并按需加载日语字体。
    {
      id: '2026-12-anonymous-ja-fonts',
      name: {
        'zh-CN': '匿名贡献者',
        en: 'Anonymous contributor',
        ja: '匿名コントリビューター',
      },
      kind: 'bug',
      date: '2026-12-24',
      // 奖励暂未发放（待后续统一结算发放后改为 'sent' 并补充 coffeeUsd）
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '全站字体 · 日语显示',
        en: 'Site-wide Typography · Japanese',
        ja: 'サイト共通フォント・日本語表示',
      },
      contribution: {
        'zh-CN':
          '反馈日语界面出现「中华字体现象」导致汉字字形不自然，促成了按语言分离 CJK 字体栈、全主题移除日语下的中文字体优先顺序并按需加载 Noto Sans JP / Noto Serif JP',
        en: 'Reported the "Chinese font phenomenon" (unnatural glyph shapes in Japanese UI), prompting locale-aware CJK font stacks across all themes and on-demand Noto Sans JP / Noto Serif JP loading',
        ja: '日本語表示で「中華フォント現象」により字形が不自然になる問題を報告し、全テーマでの言語別 CJK フォント分離および Noto Sans JP / Noto Serif JP のオンデマンド読み込み対応につながりました',
      },
    },
    {
      id: '2026-12-zm94-os-shortcuts',
      name: '造梦橱窗',
      url: 'https://zm94.com/',
      kind: 'ux',
      date: '2026-12-23',
      // 奖励暂未发放（待后续统一结算发放后改为 'sent' 并补充 coffeeUsd）
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '全站快捷键 · 反馈页',
        en: 'Site-wide Shortcuts & Feedback',
        ja: 'サイト共通ショートカット・フィードバック',
      },
      contribution: {
        'zh-CN':
          '反馈 Windows 设备仍显示 macOS 快捷键（⌘↵、⌘K、⌘\\、⌘.），建议按系统自适应显示（Windows 显示 Ctrl + Enter / Ctrl+K 等，macOS 显示 ⌘ + Enter 等）',
        en: 'Reported that Windows devices still showed macOS ⌘ shortcuts (⌘↵, ⌘K, ⌘\\, ⌘.) and suggested OS-aware labels (Ctrl + Enter on Windows, ⌘ + Enter on macOS)',
        ja: 'Windows 環境でも macOS 向けの ⌘ ショートカット（⌘↵・⌘K・⌘\\・⌘.）が表示される問題を報告し、OS に合わせた表記切替（Windows は Ctrl + Enter、macOS は ⌘ + Enter）を提案',
      },
    },
  ],
}

export function getToolCredits(toolId: string): readonly ToolContributorCredit[] {
  return TOOL_CONTRIBUTORS[toolId] ?? []
}

export function resolveToolHref(toolId: string): string {
  if (toolId === 'workflows') return '/workflows'
  if (toolId === 'airpane') return '/airpane'
  if (toolId === 'airlock') return '/airlock'
  if (toolId === 'drop') return '/drop'
  if (toolId === 'hookbin') return '/hookbin'
  if (toolId === 'site-feedback' || toolId === 'new-tool-wish') return '/'
  return `/tools/${toolId}`
}

export function getAllToolCredits(): readonly RecentToolCreditItem[] {
  const flattened: RecentToolCreditItem[] = []
  for (const [toolId, credits] of Object.entries(TOOL_CONTRIBUTORS)) {
    const href = resolveToolHref(toolId)
    for (const credit of credits) {
      if (credit.toolPageOnly) continue
      flattened.push({ toolId, href, credit })
    }
  }

  flattened.sort((a, b) => b.credit.date.localeCompare(a.credit.date))
  return flattened
}

export function getRecentToolCredits(limit = 6): readonly RecentToolCreditItem[] {
  return getAllToolCredits().slice(0, Math.max(0, limit))
}

export function resolveCreditName(
  credit: ToolContributorCredit,
  locale: LocaleId,
): string {
  if (typeof credit.name === 'string') {
    return credit.name
  }
  return (
    credit.name[locale] ??
    credit.name['zh-CN'] ??
    credit.name.en ??
    credit.name.ja ??
    ''
  )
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

export function getContributorUrlHost(raw?: string): string | null {
  const safe = getSafeContributorUrl(raw)
  if (!safe) return null
  try {
    const host = new URL(safe).hostname.replace(/^www\./i, '')
    return host || null
  } catch {
    return null
  }
}
