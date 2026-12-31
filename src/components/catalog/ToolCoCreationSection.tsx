import { Link } from '@tanstack/react-router'
import {
  Award,
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  HeartHandshake,
  Lightbulb,
  Send,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import {
  COFFEE_THANK_YOU_STATUS,
  getContributorLinkRel,
  getContributorUrlHost,
  getSafeContributorUrl,
  getToolCredits,
  resolveCreditContribution,
  resolveCreditName,
  type ContributionKind,
  type ToolContributorCredit,
} from '#/tools/contributors'
import type { ToolCategoryId } from '#/tools/types'

export type CoCreationCategory =
  | ToolCategoryId
  | 'workflows'
  | 'airpane'
  | 'airlock'

type SubmittableKind = Exclude<ContributionKind, 'code'>

const PROFILE_STORAGE_KEY = 'panetool:co-creation-profile:v1'
const TELEGRAM_COMMUNITY_URL = 'https://t.me/+i8FQUwBJl6ZmMzdl'
const COLLAPSE_THRESHOLD = 6
export const CO_CREATION_SECTION_ID = 'pt-co-creation'
const CO_CREATION_INPUT_ID = 'pt-co-creation-input'

/**
 * Smoothly scrolls to the inline co-creation composer and focuses the input.
 */
export function focusToolCoCreationInput(): void {
  if (typeof document === 'undefined') return
  const section = document.getElementById(CO_CREATION_SECTION_ID)
  const input = document.getElementById(
    CO_CREATION_INPUT_ID,
  ) as HTMLTextAreaElement | null
  section?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  window.setTimeout(() => {
    input?.focus()
  }, 220)
}

interface SavedContributorProfile {
  creditName: string
  creditUrl: string
  contact: string
}

const CATEGORY_IDEA_PLACEHOLDERS: Record<
  CoCreationCategory,
  Record<LocaleId, string>
> = {
  images: {
    'zh-CN': '比如：支持一次拖多张图批量导出 / 增加 AVIF 格式 / 记住上次的压缩画质…',
    en: 'e.g. Support dropping multiple images at once / add AVIF export / remember quality…',
    ja: '例：複数画像をまとめて処理したい / AVIF 書き出しを追加 / 画質設定を記憶…',
  },
  videos: {
    'zh-CN': '比如：导出保留原帧率 / 支持单独静音或裁切音轨 / 显示预计剩余时间…',
    en: 'e.g. Keep original frame rate / mute audio track / show remaining export time…',
    ja: '例：元のフレームレートを維持したい / 音声トラックのミュート / 残り時間表示…',
  },
  random: {
    'zh-CN': '比如：给选项加权重比例 / 导出中奖名单 / 加一个静音开关或全屏模式…',
    en: 'e.g. Add weighted odds per item / export winners list / add mute or fullscreen…',
    ja: '例：項目ごとの重み付け / 当選リストの書き出し / ミュートや全画面モード…',
  },
  generators: {
    'zh-CN': '比如：一次批量生成 50 条 / 一键导出 CSV 或 JSON / 支持自定义前缀格式…',
    en: 'e.g. Generate 50 items at once / export as CSV or JSON / custom prefix template…',
    ja: '例：50 件まとめて生成したい / CSV・JSON 出力 / カスタム接頭辞テンプレート…',
  },
  crypto: {
    'zh-CN': '比如：支持拖入文件直接算哈希 / 自动识别常见编码 / 一键复制大写结果…',
    en: 'e.g. Drop a file to hash directly / auto-detect format / uppercase copy toggle…',
    ja: '例：ファイルドロップでハッシュ計算 / 形式の自動判別 / 大文字コピー切替…',
  },
  encoders: {
    'zh-CN': '比如：粘贴自动去首尾引号和换行 / 支持 URL-Safe 模式 / 显示字节长度…',
    en: 'e.g. Auto-trim quotes & newlines on paste / URL-safe mode / show byte length…',
    ja: '例：貼り付け時の改行・引用符を自動除去 / URL-Safe 対応 / バイト数表示…',
  },
  data: {
    'zh-CN': '比如：支持粘贴多行日志自动切分 / 一键转 TypeScript 类型 / 记住缩进空格数…',
    en: 'e.g. Split multi-line logs on paste / convert to TypeScript types / remember indent…',
    ja: '例：複数行ログの自動分割 / TypeScript 型への変換 / インデント幅を記憶…',
  },
  web: {
    'zh-CN': '比如：支持直接贴 cURL 自动解析 / 一键导出代码片段 / 高亮关键字段…',
    en: 'e.g. Parse pasted cURL directly / export code snippet / highlight key fields…',
    ja: '例：cURL をそのまま貼り付けて解析 / コード断片を出力 / 重要フィールド強調…',
  },
  text: {
    'zh-CN': '比如：增加忽略大小写选项 / 一键导出对比结果 / 保留或去除空行开关…',
    en: 'e.g. Add case-insensitive toggle / export diff report / keep or strip blank lines…',
    ja: '例：大文字小文字を区別しないオプション / 比較結果を書き出し / 空行の保持切替…',
  },
  time: {
    'zh-CN': '比如：自动识别秒和毫秒 / 常用时区一键切换 / 倒计时结束加个提醒音…',
    en: 'e.g. Auto-detect seconds vs ms / quick timezone presets / custom alarm sound…',
    ja: '例：秒とミリ秒の自動判別 / よく使うタイムゾーン切替 / タイマー終了音…',
  },
  workflows: {
    'zh-CN': '比如：新增圆角/边框步骤 / 保存多套常用配方 / 导出沿用原文件名…',
    en: 'e.g. Add rounded-corner step / save multiple preset recipes / keep original filenames…',
    ja: '例：角丸・枠線ステップを追加 / 複数レシピを保存 / 元ファイル名を維持…',
  },
  airpane: {
    'zh-CN': '比如：支持选整个文件夹直传 / 收到文字一键弹窗复制 / 显示实时传输速度…',
    en: 'e.g. Send whole folders directly / quick-copy popup for text / show live transfer speed…',
    ja: '例：フォルダ丸ごと送信 / テキスト受信時の即コピー / 転送速度の表示…',
  },
  airlock: {
    'zh-CN': '比如：自定义脱敏词库 / 识别更多证件号格式 / 还原后自动复制到剪贴板…',
    en: 'e.g. Custom redaction dictionary / more ID patterns / auto-copy after restoring…',
    ja: '例：カスタム伏せ字辞書 / 追加のIDパターン認識 / 復元後に自動コピー…',
  },
}

interface CoCreationCopy {
  eyebrow: string
  titleWithoutCredits: string
  titleWithCredits: (toolName: string) => string
  subtitleWithoutCredits: string
  subtitleWithCredits: string
  rewardInlinePrefix: (minUsd: number, maxUsd: number) => string
  rewardDetailsLink: string
  rewardInlineSuffix: string
  creditsCount: (count: number) => string
  thanksPrefix: string
  firstSeatBadge: string
  firstSeatDesc: string
  firstSeatName: string
  showAll: (count: number) => string
  showLess: string
  quickTags: Record<SubmittableKind, string>
  creditKinds: Record<ContributionKind, string>
  inputPlaceholder: Record<SubmittableKind, string>
  creditNamePlaceholder: string
  creditUrlPlaceholder: string
  contactPlaceholder: string
  optionalHint: string
  shortcutHint: (shortcut: string) => string
  submit: string
  submitting: string
  errTooShort: string
  errInvalidUrl: string
  errRateLimit: string
  errNetwork: string
  copyFallback: string
  copiedFallback: string
  successTitle: string
  successWithName: (name: string) => string
  successAnonymous: string
  joinTg: string
  sendAnother: string
}

const CO_CREATION_COPY: Record<LocaleId, CoCreationCopy> = {
  en: {
    eyebrow: 'Build Together · Credits',
    titleWithoutCredits: 'Missing a step here? Say the word and I’ll build it',
    titleWithCredits: (toolName) => `Thank You · ${toolName}`,
    subtitleWithoutCredits:
      'Tell me any option you wish this tool had, a snag, or a bug. Once added, your name and homepage link go right into this tool’s credits.',
    subtitleWithCredits:
      'These improvements came from real users. Have an idea too? Drop a quick note below and join the credits.',
    rewardInlinePrefix: (minUsd, maxUsd) =>
      ` There’s also a small $${minUsd}–$${maxUsd} coffee thank-you for helpful feedback right now (`,
    rewardDetailsLink: 'details',
    rewardInlineSuffix: ').',
    creditsCount: (count) => `${count} ${count === 1 ? 'contributor' : 'contributors'}`,
    thanksPrefix: 'Thanks to',
    firstSeatBadge: '1st Co-Creator Spot',
    firstSeatDesc: 'Your idea & improvement shipped here',
    firstSeatName: 'Your Name + Link',
    showAll: (count) => `Show all ${count}`,
    showLess: 'Show fewer',
    quickTags: {
      idea: 'Want a feature',
      bug: 'Found a bug',
      ux: 'Feels clunky',
    },
    creditKinds: {
      idea: 'Idea',
      bug: 'Bug',
      ux: 'UX',
      code: 'Code',
    },
    inputPlaceholder: {
      idea: 'e.g. Would love batch folder drop or a shortcut for…',
      bug: 'e.g. Exported output looks wrong on Safari when…',
      ux: 'e.g. The output panel is a bit hard to copy because…',
    },
    creditNamePlaceholder: 'Your name for credits (optional)',
    creditUrlPlaceholder: 'Homepage / GitHub / X (optional)',
    contactPlaceholder: 'How to reach you when done (optional)',
    optionalHint:
      'All fields below are optional — leave your name & link to be added to this tool’s thank-you list',
    shortcutHint: (shortcut) => `${shortcut} to send`,
    submit: 'Send',
    submitting: 'Sending…',
    errTooShort: 'Write a quick word or two so I know what to improve.',
    errInvalidUrl:
      'That link doesn’t look like a valid URL — you can fix it or leave it blank.',
    errRateLimit:
      'Whoa, lots of messages in a row! Take a short breather and try again in a bit.',
    errNetwork:
      'Couldn’t reach the server just now — you can copy your note and drop it in Telegram.',
    copyFallback: 'Copy note',
    copiedFallback: 'Copied ✓',
    successTitle: 'Got it — thank you!',
    successWithName: (name) =>
      `Sent straight to the maker. Once this improvement lands, I’ll put ${name} into this tool’s thank-you list.`,
    successAnonymous:
      'Sent straight to the maker. Thanks for helping make this tool better!',
    joinTg: 'Chat in Telegram',
    sendAnother: 'Add another note',
  },
  'zh-CN': {
    eyebrow: '一起打磨 · 感谢名单',
    titleWithoutCredits: '这个工具差哪一步？直接说，我来帮你加上',
    titleWithCredits: (toolName) => `感谢一起打磨 · ${toolName}`,
    subtitleWithoutCredits:
      '少了一个顺手选项、遇到小 Bug、或者哪里用着别扭，一句话告诉我；改好后会把你的名字和主页永久放进这里，成为本工具的首位共创者。',
    subtitleWithCredits:
      '下面这些改进都来自真实用户的建议。你也觉得哪里还能更好用？直接在下面说一句，一起上榜。',
    rewardInlinePrefix: (minUsd, maxUsd) =>
      `另外最近对有帮助的反馈也有 $${minUsd}–$${maxUsd} 美元的小额感谢（`,
    rewardDetailsLink: '查看说明',
    rewardInlineSuffix: '）。',
    creditsCount: (count) => `${count} 位共创者`,
    thanksPrefix: '感谢',
    firstSeatBadge: '首位共创席位',
    firstSeatDesc: '你的建议帮这个工具变好用后，这里会展示你推动的改进',
    firstSeatName: '你的名字 · 主页链接',
    showAll: (count) => `展开全部 ${count} 条`,
    showLess: '收起',
    quickTags: {
      idea: '想要新功能',
      bug: '遇到 Bug',
      ux: '用着不顺手',
    },
    creditKinds: {
      idea: '点子',
      bug: '捉虫',
      ux: '体验',
      code: '代码',
    },
    inputPlaceholder: {
      idea: '比如：希望能一次拖整个文件夹处理、加个某某格式导出…',
      bug: '比如：我在 Safari 下导出结果异常 / 粘贴某段内容没反应…',
      ux: '比如：按钮藏得太深了 / 希望能记住我上次选的参数…',
    },
    creditNamePlaceholder: '你的署名（放进感谢名单，选填）',
    creditUrlPlaceholder: '个人主页 / GitHub / X（选填）',
    contactPlaceholder: '改好后怎么通知你（邮箱 / TG / 微信，选填）',
    optionalHint:
      '下面三项都是选填——填了署名和主页，改好后就会直接展示在本工具的感谢名单里',
    shortcutHint: (shortcut) => `${shortcut} 直接发送`,
    submit: '发给作者',
    submitting: '发送中…',
    errTooShort: '随便写几个字告诉我哪里可以改得更好吧。',
    errInvalidUrl: '主页链接格式看起来不太对，改一下或者先留空都可以。',
    errRateLimit: '刚才一下子发了好多条，歇一会再继续提吧～',
    errNetwork: '刚才网络没连上，你可以一键复制发到 Telegram 群里直接找我。',
    copyFallback: '复制这句话',
    copiedFallback: '已复制 ✓',
    successTitle: '收到啦，非常感谢！',
    successWithName: (name) =>
      `已经直接发给作者。改好上线后，会把「${name}」放进这个工具的感谢名单里！`,
    successAnonymous:
      '已经直接发给作者，感谢你帮忙把这个工具变得更好用！',
    joinTg: '来 TG 群直接聊',
    sendAnother: '再提一条',
  },
  ja: {
    eyebrow: '一緒に育てる · 感謝リスト',
    titleWithoutCredits: 'あと一歩足りない機能は？一言くれれば追加します',
    titleWithCredits: (toolName) => `感謝リスト · ${toolName}`,
    subtitleWithoutCredits:
      '欲しいオプションや気になる点があれば一言どうぞ。あなたの提案で改善できたら、お名前とリンクをこのツールの感謝リストに掲載します。',
    subtitleWithCredits:
      'ユーザーの声から生まれた改善です。気づいたことがあれば下から気軽に送ってください。',
    rewardInlinePrefix: (minUsd, maxUsd) =>
      `現在、役立ったフィードバックには $${minUsd}–$${maxUsd} ほどのささやかなお礼も用意しています（`,
    rewardDetailsLink: '詳細',
    rewardInlineSuffix: '）。',
    creditsCount: (count) => `${count} 名が参加`,
    thanksPrefix: 'Thanks:',
    firstSeatBadge: '最初の共創スポット',
    firstSeatDesc: 'あなたの提案で改善できたら、ここに改善内容とクレジットを掲載',
    firstSeatName: 'あなたの名前 + URL',
    showAll: (count) => `すべて表示 (${count})`,
    showLess: '折りたたむ',
    quickTags: {
      idea: '欲しい機能',
      bug: '不具合を見つけた',
      ux: 'ちょっと使いづらい',
    },
    creditKinds: {
      idea: 'アイデア',
      bug: 'バグ',
      ux: 'UX',
      code: 'コード',
    },
    inputPlaceholder: {
      idea: '例：フォルダごとまとめてドロップできるようにしてほしい…',
      bug: '例：Safari で書き出すと結果が少しおかしくなる…',
      ux: '例：前回の設定を自動で覚えてくれると嬉しい…',
    },
    creditNamePlaceholder: '感謝リストに載せる名前（任意）',
    creditUrlPlaceholder: 'GitHub / X / サイト URL（任意）',
    contactPlaceholder: '反映時の連絡先（メール / TG 等・任意）',
    optionalHint:
      '以下はすべて任意です。名前と URL を入れると改善後にこのツールの感謝リストへ掲載します',
    shortcutHint: (shortcut) => `${shortcut} で送信`,
    submit: '作者に送る',
    submitting: '送信中…',
    errTooShort: '改善したいポイントをひとこと入力してください。',
    errInvalidUrl:
      'URL の形式が正しくないようです。修正するか空欄にしてください。',
    errRateLimit:
      'たくさんのご提案ありがとうございます！少し時間を置いてからまた送ってください。',
    errNetwork:
      '接続できませんでした。内容をコピーして Telegram グループで送ることもできます。',
    copyFallback: '内容をコピー',
    copiedFallback: 'コピーしました ✓',
    successTitle: '受け取りました！ありがとうございます！',
    successWithName: (name) =>
      `作者に直接届きました。改善を反映したら「${name}」さんをこのツールの感謝リストに掲載します。`,
    successAnonymous:
      '作者に直接届きました。ツールをより良くするご協力ありがとうございます！',
    joinTg: 'Telegram で話す',
    sendAnother: 'もう一言送る',
  },
}

const SUBMITTABLE_KINDS: readonly SubmittableKind[] = ['idea', 'bug', 'ux']

function KindIcon({
  kind,
  className = 'h-3 w-3',
}: {
  kind: ContributionKind
  className?: string
}) {
  switch (kind) {
    case 'idea':
      return <Lightbulb className={className} />
    case 'bug':
      return <Bug className={className} />
    case 'ux':
      return <Sparkles className={className} />
    case 'code':
      return <Code2 className={className} />
  }
}

export function loadSavedContributorProfile(): SavedContributorProfile {
  if (typeof window === 'undefined') {
    return { creditName: '', creditUrl: '', contact: '' }
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return { creditName: '', creditUrl: '', contact: '' }
    const parsed = JSON.parse(raw) as Partial<SavedContributorProfile>
    return {
      creditName:
        typeof parsed.creditName === 'string'
          ? parsed.creditName.slice(0, 40)
          : '',
      creditUrl:
        typeof parsed.creditUrl === 'string'
          ? parsed.creditUrl.slice(0, 200)
          : '',
      contact:
        typeof parsed.contact === 'string' ? parsed.contact.slice(0, 120) : '',
    }
  } catch {
    return { creditName: '', creditUrl: '', contact: '' }
  }
}

export function saveContributorProfile(profile: SavedContributorProfile): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile))
  } catch {
    // Ignore private mode / quota errors
  }
}

function CreditRow({
  credit,
  locale,
  copy,
}: {
  credit: ToolContributorCredit
  locale: LocaleId
  copy: CoCreationCopy
}) {
  const safeUrl = getSafeContributorUrl(credit.url)
  const hostLabel = getContributorUrlHost(credit.url)
  const description = resolveCreditContribution(credit, locale)
  const displayName = resolveCreditName(credit, locale)

  return (
    <li
      className="flex flex-col gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          className="mt-0.5 inline-flex shrink-0 items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)]"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          <KindIcon kind={credit.kind} className="h-3 w-3" />
          <span>{copy.creditKinds[credit.kind]}</span>
        </span>
        <p className="min-w-0 text-xs leading-relaxed text-[var(--pt-ink)]">
          {description}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2 pl-6 text-xs sm:pl-0">
        <span className="text-[var(--pt-ink-muted)]">{copy.thanksPrefix}</span>
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel={getContributorLinkRel(safeUrl)}
            className="inline-flex min-w-0 items-center gap-1 font-semibold text-[var(--pt-accent)] hover:underline"
          >
            <span className="truncate">{displayName}</span>
            {hostLabel && (
              <span className="shrink-0 pt-mono text-[0.75rem] font-normal text-[var(--pt-ink-muted)]">
                · {hostLabel}
              </span>
            )}
            <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
          </a>
        ) : (
          <span className="font-semibold text-[var(--pt-ink)]">{displayName}</span>
        )}
        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
          {credit.date}
        </span>
      </div>
    </li>
  )
}

export function ToolCoCreationSection({
  toolId,
  toolName,
  toolCode,
  categoryId,
}: {
  toolId: string
  toolName: string
  toolCode?: string
  categoryId?: CoCreationCategory
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(CO_CREATION_COPY)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const [creditsExpanded, setCreditsExpanded] = useState(false)
  const [composerExpanded, setComposerExpanded] = useState(false)
  const [kind, setKind] = useState<SubmittableKind>('idea')
  const [message, setMessage] = useState('')
  const [creditName, setCreditName] = useState('')
  const [creditUrl, setCreditUrl] = useState('')
  const [contact, setContact] = useState('')
  const [honeypot, setHoneypot] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [networkFailed, setNetworkFailed] = useState(false)
  const [copiedFallback, setCopiedFallback] = useState(false)
  const [submitted, setSubmitted] = useState<{ creditName: string } | null>(null)
  const shortcuts = useShortcutLabels()
  const submitShortcutHint = copy.shortcutHint(shortcuts.submit)

  const credits = useMemo(() => getToolCredits(toolId), [toolId])
  const hasCredits = credits.length > 0
  const hasOverflow = credits.length > COLLAPSE_THRESHOLD
  const visibleCredits =
    hasOverflow && !creditsExpanded ? credits.slice(0, COLLAPSE_THRESHOLD) : credits

  // Hydrate saved contributor profile once on client and reset per-tool transient state
  useEffect(() => {
    const saved = loadSavedContributorProfile()
    setCreditName(saved.creditName)
    setCreditUrl(saved.creditUrl)
    setContact(saved.contact)
    setCreditsExpanded(false)
    setComposerExpanded(false)
    setMessage('')
    setError(null)
    setNetworkFailed(false)
    setCopiedFallback(false)
    setSubmitted(null)
  }, [toolId])

  const trimmedMessage = message.trim()
  const trimmedCreditName = creditName.trim()
  const trimmedCreditUrl = creditUrl.trim()
  const trimmedContact = contact.trim()

  const resolvedPlaceholder =
    kind === 'idea' && categoryId && CATEGORY_IDEA_PLACEHOLDERS[categoryId]
      ? CATEGORY_IDEA_PLACEHOLDERS[categoryId][locale]
      : copy.inputPlaceholder[kind]

  const buildFallbackText = () => {
    const lines = [
      `[PaneTool] ${toolCode ? `${toolCode} ` : ''}${toolName} (${toolId})`,
      trimmedMessage,
    ]
    if (trimmedCreditName) {
      lines.push(
        `署名: ${trimmedCreditName}${trimmedCreditUrl ? ` (${trimmedCreditUrl})` : ''}`,
      )
    }
    if (trimmedContact) {
      lines.push(`联系: ${trimmedContact}`)
    }
    return lines.join('\n')
  }

  const handleCopyFallback = async () => {
    try {
      await navigator.clipboard.writeText(buildFallbackText())
      setCopiedFallback(true)
      window.setTimeout(() => setCopiedFallback(false), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  const submitFeedback = async () => {
    if (submitting) return
    setError(null)
    setNetworkFailed(false)

    if (trimmedMessage.length < 2) {
      setError(copy.errTooShort)
      inputRef.current?.focus()
      return
    }

    if (trimmedCreditUrl) {
      const candidate = /^https?:\/\//i.test(trimmedCreditUrl)
        ? trimmedCreditUrl
        : `https://${trimmedCreditUrl}`
      try {
        const parsed = new URL(candidate)
        if (
          (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
          !parsed.hostname.includes('.')
        ) {
          setError(copy.errInvalidUrl)
          return
        }
      } catch {
        setError(copy.errInvalidUrl)
        return
      }
    }

    saveContributorProfile({
      creditName: trimmedCreditName,
      creditUrl: trimmedCreditUrl,
      contact: trimmedContact,
    })

    const creditOptIn = Boolean(trimmedCreditName || trimmedCreditUrl)

    setSubmitting(true)
    try {
      const res = await fetch('/api/tool-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId,
          toolName,
          kind,
          message: trimmedMessage,
          creditOptIn,
          creditName: trimmedCreditName,
          creditUrl: trimmedCreditUrl,
          contact: trimmedContact,
          locale,
          pagePath: typeof window !== 'undefined' ? window.location.pathname : '',
          website: honeypot,
        }),
      })

      if (res.status === 429) {
        setError(copy.errRateLimit)
        return
      }

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null
        if (data?.error === 'Invalid creditUrl') {
          setError(copy.errInvalidUrl)
        } else if (data?.error === 'Message is too short') {
          setError(copy.errTooShort)
        } else {
          setNetworkFailed(true)
          setError(copy.errNetwork)
        }
        return
      }

      setSubmitted({ creditName: trimmedCreditName })
      setMessage('')
    } catch {
      setNetworkFailed(true)
      setError(copy.errNetwork)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void submitFeedback()
  }

  const handleQuickTagClick = (option: SubmittableKind) => {
    setKind(option)
    setComposerExpanded(true)
    setSubmitted(null)
    window.setTimeout(() => inputRef.current?.focus(), 20)
  }

  const showOptionalFields =
    composerExpanded ||
    trimmedMessage.length > 0 ||
    trimmedCreditName.length > 0 ||
    trimmedCreditUrl.length > 0 ||
    trimmedContact.length > 0

  return (
    <section
      id={CO_CREATION_SECTION_ID}
      aria-label={
        hasCredits ? copy.titleWithCredits(toolName) : copy.titleWithoutCredits
      }
    >
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={
          hasCredits ? copy.titleWithCredits(toolName) : copy.titleWithoutCredits
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasCredits && (
              <ToolBadge tone="accent">
                {copy.creditsCount(credits.length)}
              </ToolBadge>
            )}
            <a
              href={TELEGRAM_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pt-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-xs"
            >
              <span>{copy.joinTg}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          </div>
        }
      >
        <p className="mb-3.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
          {hasCredits ? copy.subtitleWithCredits : copy.subtitleWithoutCredits}
          {COFFEE_THANK_YOU_STATUS.active && (
            <>
              {copy.rewardInlinePrefix(
                COFFEE_THANK_YOU_STATUS.minUsd,
                COFFEE_THANK_YOU_STATUS.maxUsd,
              )}
              <Link
                to="/feedback"
                className="underline decoration-[var(--pt-border)] underline-offset-2 transition-colors hover:text-[var(--pt-accent)] hover:decoration-[var(--pt-accent)]"
              >
                {copy.rewardDetailsLink}
              </Link>
              {copy.rewardInlineSuffix}
            </>
          )}
        </p>

        {/* Real credits wall OR inviting "1st Co-Creator Spot" preview */}
        {hasCredits ? (
          <div className="mb-4">
            <ul className="space-y-2">
              {visibleCredits.map((credit) => (
                <CreditRow
                  key={credit.id}
                  credit={credit}
                  locale={locale}
                  copy={copy}
                />
              ))}
            </ul>

            {hasOverflow && (
              <div className="mt-2.5 flex justify-center">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setCreditsExpanded((prev) => !prev)}
                >
                  {creditsExpanded ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>{copy.showLess}</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>{copy.showAll(credits.length)}</span>
                    </>
                  )}
                </ToolButton>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setComposerExpanded(true)
              setSubmitted(null)
              window.setTimeout(() => inputRef.current?.focus(), 20)
            }}
            className="mb-3.5 flex w-full cursor-pointer flex-col gap-1.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--pt-accent)] sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
              <span
                className="inline-flex shrink-0 items-center gap-1 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <Award className="h-3 w-3" />
                <span>{copy.firstSeatBadge}</span>
              </span>
              <span className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.firstSeatDesc}
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 pl-6 text-xs font-semibold text-[var(--pt-accent)] sm:pl-0">
              <span>{copy.firstSeatName}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </span>
          </button>
        )}

        {/* Inline zero-friction composer */}
        {submitted ? (
          <div
            className="flex flex-col gap-3 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex items-start gap-2.5">
              <span
                className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center bg-[var(--pt-accent)] text-[var(--pt-accent-ink,white)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <Check className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="text-xs font-bold text-[var(--pt-ink)]">
                  {copy.successTitle}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {submitted.creditName
                    ? copy.successWithName(submitted.creditName)
                    : copy.successAnonymous}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSubmitted(null)
                  setComposerExpanded(true)
                  window.setTimeout(() => inputRef.current?.focus(), 20)
                }}
              >
                {copy.sendAnother}
              </ToolButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Honeypot (invisible to humans) */}
            <div className="sr-only" aria-hidden="true">
              <label>
                Website
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>

            {/* Quick topic pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {SUBMITTABLE_KINDS.map((option) => {
                const active = kind === option
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleQuickTagClick(option)}
                    data-active={active ? 'true' : 'false'}
                    className={cn(
                      'pt-tab inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-xs transition-colors',
                      active &&
                        '!border-[var(--pt-accent)] !bg-[var(--pt-accent-soft)] !text-[var(--pt-accent)] font-semibold',
                    )}
                  >
                    <KindIcon kind={option} className="h-3.5 w-3.5" />
                    <span>{copy.quickTags[option]}</span>
                  </button>
                )
              })}
            </div>

            {/* Direct inline message input + primary submit */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <textarea
                id={CO_CREATION_INPUT_ID}
                ref={inputRef}
                rows={showOptionalFields ? 2 : 1}
                maxLength={1500}
                value={message}
                onFocus={() => setComposerExpanded(true)}
                onChange={(e) => {
                  setMessage(e.target.value)
                  if (error) setError(null)
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault()
                    void submitFeedback()
                  }
                }}
                placeholder={resolvedPlaceholder}
                className="pt-textarea min-h-[40px] flex-1 resize-y px-3 py-2 text-xs leading-relaxed"
              />

              <ToolButton
                type="submit"
                variant="primary"
                size="md"
                disabled={submitting || trimmedMessage.length === 0}
                title={submitShortcutHint}
                className="shrink-0 self-end sm:h-[40px]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? copy.submitting : copy.submit}</span>
              </ToolButton>
            </div>

            {/* Progressive disclosure: optional credit & contact fields appear once user engages */}
            {showOptionalFields && (
              <div className="space-y-2 pt-0.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <ToolInput
                    type="text"
                    maxLength={40}
                    value={creditName}
                    onChange={(e) => setCreditName(e.target.value)}
                    placeholder={copy.creditNamePlaceholder}
                    className="text-xs"
                  />
                  <ToolInput
                    type="text"
                    maxLength={200}
                    value={creditUrl}
                    onChange={(e) => setCreditUrl(e.target.value)}
                    placeholder={copy.creditUrlPlaceholder}
                    className="text-xs"
                  />
                  <ToolInput
                    type="text"
                    maxLength={120}
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={copy.contactPlaceholder}
                    className="text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[0.75rem] text-[var(--pt-ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <HeartHandshake className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                    <span>{copy.optionalHint}</span>
                  </span>
                  <span className="pt-mono hidden sm:inline">
                    {submitShortcutHint}
                  </span>
                </div>
              </div>
            )}

            {/* Friendly error / offline fallback */}
            {error && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-danger)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
                role="alert"
              >
                <span>{error}</span>
                {networkFailed && (
                  <div className="flex items-center gap-2">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCopyFallback()}
                    >
                      {copiedFallback ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedFallback ? copy.copiedFallback : copy.copyFallback}
                      </span>
                    </ToolButton>
                  </div>
                )}
              </div>
            )}
          </form>
        )}
      </ToolPanel>
    </section>
  )
}
