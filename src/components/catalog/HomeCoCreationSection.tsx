import { Link } from '@tanstack/react-router'
import {
  ArrowUpRight,
  Award,
  Check,
  Copy,
  ExternalLink,
  HeartHandshake,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  loadSavedContributorProfile,
  saveContributorProfile,
} from '#/components/catalog/ToolCoCreationSection'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import {
  COFFEE_THANK_YOU_STATUS,
  getContributorLinkRel,
  getContributorUrlHost,
  getRecentToolCredits,
  getSafeContributorUrl,
  resolveCreditContribution,
  resolveCreditName,
  resolveCreditToolLabel,
} from '#/tools/contributors'

const TELEGRAM_COMMUNITY_URL = 'https://t.me/+i8FQUwBJl6ZmMzdl'
export const HOME_WISH_SECTION_ID = 'pt-home-wish'
const HOME_WISH_INPUT_ID = 'pt-home-wish-input'

/**
 * Scrolls to the homepage new-tool wish composer and optionally prefills text.
 */
export function focusHomeWishComposer(prefill?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  if (prefill) {
    window.dispatchEvent(
      new CustomEvent('pt:prefill-tool-wish', { detail: { text: prefill } }),
    )
  }
  const section = document.getElementById(HOME_WISH_SECTION_ID)
  const input = document.getElementById(
    HOME_WISH_INPUT_ID,
  ) as HTMLTextAreaElement | null
  section?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  window.setTimeout(() => {
    input?.focus()
  }, 220)
}

interface HomeCoCreationCopy {
  recentEyebrow: string
  recentTitle: string
  recentBadge: (n: number) => string
  thanksPrefix: string
  wishEyebrow: string
  wishTitle: string
  wishSubtitle: string
  rewardInlinePrefix: (minUsd: number, maxUsd: number) => string
  rewardDetailsLink: string
  rewardInlineSuffix: string
  founderBadge: string
  founderDesc: string
  founderName: string
  placeholder: string
  creditNamePlaceholder: string
  creditUrlPlaceholder: string
  contactPlaceholder: string
  optionalHint: string
  shortcutHint: (shortcut: string) => string
  submit: string
  submitting: string
  joinTg: string
  errTooShort: string
  errInvalidUrl: string
  errRateLimit: string
  errNetwork: string
  copyFallback: string
  copiedFallback: string
  successTitle: string
  successWithName: (name: string) => string
  successAnonymous: string
  sendAnother: string
}

const HOME_CO_CREATION_COPY: Record<LocaleId, HomeCoCreationCopy> = {
  en: {
    recentEyebrow: 'Built With Users · Recently Shipped',
    recentTitle: 'Recently Improved From User Ideas',
    recentBadge: (n) => `${n} SHIPPED`,
    thanksPrefix: 'Thanks to',
    wishEyebrow: 'Wish a New Tool · 001 Co-Creator',
    wishTitle: 'Didn’t find the tool you need? Wish for one and I’ll build it',
    wishSubtitle:
      'Tell me any handy browser tool you wish existed. Once built, your name and homepage link go right at the top of that tool’s thank-you credits.',
    rewardInlinePrefix: (minUsd, maxUsd) =>
      ` There’s also a small $${minUsd}–$${maxUsd} coffee thank-you for helpful feedback right now (`,
    rewardDetailsLink: 'details',
    rewardInlineSuffix: ').',
    founderBadge: '#001 Initiator Spot',
    founderDesc: 'Your wished tool shipped locally — free & no signup',
    founderName: 'Your Name + Link',
    placeholder:
      'e.g. A local PDF booklet imposer / subtitle timestamp shifter / SVG sprite packer…',
    creditNamePlaceholder: 'Your name for credits (optional)',
    creditUrlPlaceholder: 'Homepage / GitHub / X (optional)',
    contactPlaceholder: 'How to notify you when shipped (optional)',
    optionalHint:
      'All fields below are optional — leave your name & link to be credited as the tool’s #001 co-creator',
    shortcutHint: (shortcut) => `${shortcut} to send`,
    submit: 'Send Wish',
    submitting: 'Sending…',
    joinTg: 'Telegram Group',
    errTooShort: 'Tell me briefly what tool you have in mind.',
    errInvalidUrl: 'That link doesn’t look like a valid URL — fix it or leave blank.',
    errRateLimit: 'Lots of wishes in a row! Take a short breather and try again in a bit.',
    errNetwork: 'Couldn’t reach the server right now — copy your wish and drop it in Telegram.',
    copyFallback: 'Copy wish',
    copiedFallback: 'Copied ✓',
    successTitle: 'Wish received — thank you!',
    successWithName: (name) =>
      `Sent straight to the maker. When this tool ships, I’ll credit ${name} right on its page!`,
    successAnonymous:
      'Sent straight to the maker. Thanks for the new tool idea!',
    sendAnother: 'Wish another tool',
  },
  'zh-CN': {
    recentEyebrow: '听劝更新 · 真实用户推动',
    recentTitle: '最近刚根据用户建议改好的',
    recentBadge: (n) => `已落地 ${n} 条`,
    thanksPrefix: '感谢',
    wishEyebrow: '许愿新工具 · 成为 001 号发起人',
    wishTitle: '没找到想要的工具？许愿一个，我来做',
    wishSubtitle:
      '平时总得装软件、开付费会员或怕上传隐私的小需求，一句话告诉我；做完上线后，第一个把你的名字和主页放进这个工具的感谢名单。',
    rewardInlinePrefix: (minUsd, maxUsd) =>
      `另外最近对有帮助的反馈也有 $${minUsd}–$${maxUsd} 美元的小额感谢（`,
    rewardDetailsLink: '查看说明',
    rewardInlineSuffix: '）。',
    founderBadge: '001 号发起人席位',
    founderDesc: '你许愿的新工具上线后，这里会展示你的发起记录与署名',
    founderName: '你的名字 · 主页链接',
    placeholder:
      '比如：想要一个本地 PDF 小册子拼版 / 字幕时间轴批量平移 / SVG 雪碧图打包工具…',
    creditNamePlaceholder: '你的署名（作为 001 号发起人，选填）',
    creditUrlPlaceholder: '个人主页 / GitHub / X（选填）',
    contactPlaceholder: '做完后怎么通知你（邮箱 / TG / 微信，选填）',
    optionalHint:
      '下面三项都是选填——填了署名和主页，新工具上线后就会把你放进感谢名单第一位',
    shortcutHint: (shortcut) => `${shortcut} 直接发送`,
    submit: '许愿这个工具',
    submitting: '发送中…',
    joinTg: '来 TG 群聊',
    errTooShort: '简单说说你想要什么工具吧～',
    errInvalidUrl: '主页链接格式看起来不太对，改一下或者先留空都可以。',
    errRateLimit: '刚才一下子许了好多愿，歇一会再继续吧～',
    errNetwork: '刚才网络没连上，你可以一键复制发到 Telegram 群里直接告诉我。',
    copyFallback: '复制许愿内容',
    copiedFallback: '已复制 ✓',
    successTitle: '许愿收到啦，谢谢你！',
    successWithName: (name) =>
      `已经直接发给作者。等这个新工具做完上线，第一个把「${name}」写进它的感谢名单！`,
    successAnonymous:
      '已经直接发给作者，谢谢你贡献的新工具点子！',
    sendAnother: '再许愿一个',
  },
  ja: {
    recentEyebrow: 'ユーザーの声で進化 · 最近の改善',
    recentTitle: 'ユーザー提案から最近反映した改善',
    recentBadge: (n) => `${n} 件反映`,
    thanksPrefix: 'Thanks:',
    wishEyebrow: '新ツールリクエスト · 発起人 #001',
    wishTitle: '探しているツールがありませんか？一言リクエストで制作します',
    wishSubtitle:
      'ブラウザだけで完結したら嬉しいツールがあれば一言どうぞ。完成したら、そのツールの感謝リスト先頭にあなたのお名前とリンクを掲載します。',
    rewardInlinePrefix: (minUsd, maxUsd) =>
      `現在、役立ったフィードバックには $${minUsd}–$${maxUsd} ほどのささやかなお礼も用意しています（`,
    rewardDetailsLink: '詳細',
    rewardInlineSuffix: '）。',
    founderBadge: '#001 発起人スポット',
    founderDesc: 'リクエストしたツールが完成したら、ここにクレジットを掲載',
    founderName: 'あなたの名前 + URL',
    placeholder:
      '例：ローカル PDF 小冊子面付け / 字幕タイムスタンプ一括調整 / SVG スプライト生成…',
    creditNamePlaceholder: '感謝リストに載せる名前（任意）',
    creditUrlPlaceholder: 'GitHub / X / サイト URL（任意）',
    contactPlaceholder: '完成時の連絡先（メール / TG 等・任意）',
    optionalHint:
      '以下はすべて任意です。名前と URL を入れると完成時に発起人 #001 として掲載します',
    shortcutHint: (shortcut) => `${shortcut} で送信`,
    submit: 'リクエストを送る',
    submitting: '送信中…',
    joinTg: 'Telegram へ',
    errTooShort: '欲しいツールの内容をひとこと入力してください。',
    errInvalidUrl: 'URL の形式が正しくないようです。修正するか空欄にしてください。',
    errRateLimit: 'たくさんのリクエストありがとうございます！少し時間を置いてまた送ってください。',
    errNetwork: '接続できませんでした。内容をコピーして Telegram で送ることもできます。',
    copyFallback: '内容をコピー',
    copiedFallback: 'コピーしました ✓',
    successTitle: 'リクエストを受け取りました！',
    successWithName: (name) =>
      `作者に直接届きました。ツールが完成したら「${name}」さんを感謝リストに掲載します！`,
    successAnonymous:
      '作者に直接届きました。素敵なアイデアをありがとうございます！',
    sendAnother: 'もう1つリクエスト',
  },
}

export function HomeCoCreationSection() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(HOME_CO_CREATION_COPY)
  const shortcuts = useShortcutLabels()
  const submitShortcutHint = copy.shortcutHint(shortcuts.submit)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const recentCredits = useMemo(() => getRecentToolCredits(6), [])

  const [expanded, setExpanded] = useState(false)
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

  useEffect(() => {
    const saved = loadSavedContributorProfile()
    setCreditName(saved.creditName)
    setCreditUrl(saved.creditUrl)
    setContact(saved.contact)
  }, [])

  useEffect(() => {
    const onPrefill = (e: Event) => {
      const detail = (e as CustomEvent<{ text?: string }>).detail
      if (detail?.text) {
        setMessage(detail.text)
        setExpanded(true)
        setSubmitted(null)
        setError(null)
      }
    }
    window.addEventListener('pt:prefill-tool-wish', onPrefill)
    return () => window.removeEventListener('pt:prefill-tool-wish', onPrefill)
  }, [])

  const trimmedMessage = message.trim()
  const trimmedCreditName = creditName.trim()
  const trimmedCreditUrl = creditUrl.trim()
  const trimmedContact = contact.trim()

  const buildFallbackText = () => {
    const lines = ['[PaneTool 新工具许愿]', trimmedMessage]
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

  const submitWish = async () => {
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

    setSubmitting(true)
    try {
      const res = await fetch('/api/tool-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId: 'new-tool-wish',
          toolName: 'New Tool Wish',
          kind: 'idea',
          message: trimmedMessage,
          creditOptIn: Boolean(trimmedCreditName || trimmedCreditUrl),
          creditName: trimmedCreditName,
          creditUrl: trimmedCreditUrl,
          contact: trimmedContact,
          locale,
          pagePath: '/',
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

  const showOptionalFields =
    expanded ||
    trimmedMessage.length > 0 ||
    trimmedCreditName.length > 0 ||
    trimmedCreditUrl.length > 0 ||
    trimmedContact.length > 0

  return (
    <div id={HOME_WISH_SECTION_ID} className="space-y-5">
      {/* Live site-wide strip of recent user-driven improvements (auto-appears once credits exist) */}
      {recentCredits.length > 0 && (
        <section aria-label={copy.recentTitle}>
          <ToolPanel
            eyebrow={copy.recentEyebrow}
            title={copy.recentTitle}
            actions={
              <ToolBadge tone="accent">
                {copy.recentBadge(recentCredits.length)}
              </ToolBadge>
            }
          >
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {recentCredits.map(({ toolId, href, credit }) => {
                const toolLabel = resolveCreditToolLabel(toolId, credit, locale)
                const desc = resolveCreditContribution(credit, locale)
                const displayName = resolveCreditName(credit, locale)
                const safeUrl = getSafeContributorUrl(credit.url)
                const hostLabel = getContributorUrlHost(credit.url)

                return (
                  <div
                    key={`${toolId}:${credit.id}`}
                    className="flex flex-col justify-between gap-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3.5"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={href}
                          className="inline-flex min-w-0 items-center gap-1 pt-mono text-xs font-bold text-[var(--pt-accent)] hover:underline"
                        >
                          <Sparkles className="h-3 w-3 shrink-0" />
                          <span className="truncate">{toolLabel}</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0" />
                        </a>
                        <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {credit.date}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--pt-ink)]">
                        {desc}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2 text-xs">
                      <span className="text-[var(--pt-ink-muted)]">
                        {copy.thanksPrefix}
                      </span>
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
                        <span className="font-semibold text-[var(--pt-ink)]">
                          {displayName}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </ToolPanel>
        </section>
      )}

      {/* Homepage inline "Wish a New Tool" composer */}
      <section aria-label={copy.wishTitle}>
        <ToolPanel
          eyebrow={copy.wishEyebrow}
          title={copy.wishTitle}
          actions={
            <a
              href={TELEGRAM_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pt-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-xs"
            >
              <span>{copy.joinTg}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          }
        >
          <p className="mb-3.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.wishSubtitle}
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

          <button
            type="button"
            onClick={() => {
              setExpanded(true)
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
                <span>{copy.founderBadge}</span>
              </span>
              <span className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.founderDesc}
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 pl-6 text-xs font-semibold text-[var(--pt-accent)] sm:pl-0">
              <span>{copy.founderName}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </span>
          </button>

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
                    setExpanded(true)
                    window.setTimeout(() => inputRef.current?.focus(), 20)
                  }}
                >
                  {copy.sendAnother}
                </ToolButton>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void submitWish()
              }}
              className="space-y-3"
            >
              {/* Honeypot */}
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

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <textarea
                  id={HOME_WISH_INPUT_ID}
                  ref={inputRef}
                  rows={showOptionalFields ? 2 : 1}
                  maxLength={1500}
                  value={message}
                  onFocus={() => setExpanded(true)}
                  onChange={(e) => {
                    setMessage(e.target.value)
                    if (error) setError(null)
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault()
                      void submitWish()
                    }
                  }}
                  placeholder={copy.placeholder}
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
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>{submitting ? copy.submitting : copy.submit}</span>
                </ToolButton>
              </div>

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

              {error && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-danger)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                  role="alert"
                >
                  <span>{error}</span>
                  {networkFailed && (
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
                  )}
                </div>
              )}
            </form>
          )}
        </ToolPanel>
      </section>
    </div>
  )
}
