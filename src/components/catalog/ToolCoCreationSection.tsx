import {
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  HeartHandshake,
  Lightbulb,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  getSafeContributorUrl,
  getToolCredits,
  resolveCreditContribution,
  type ContributionKind,
  type ToolContributorCredit,
} from '#/tools/contributors'

type SubmittableKind = Exclude<ContributionKind, 'code'>

const PROFILE_STORAGE_KEY = 'panetool:co-creation-profile:v1'
const TELEGRAM_COMMUNITY_URL = 'https://t.me/+i8FQUwBJl6ZmMzdl'
const COLLAPSE_THRESHOLD = 6

interface SavedContributorProfile {
  creditOptIn: boolean
  creditName: string
  creditUrl: string
  contact: string
}

interface CoCreationCopy {
  inviteTitle: string
  inviteDesc: string
  inviteCta: string
  panelEyebrow: string
  panelTitle: (toolName: string) => string
  panelSubtitle: string
  creditsCount: (count: number) => string
  thanksPrefix: string
  showAll: (count: number) => string
  showLess: string
  kinds: Record<ContributionKind, string>
  modalEyebrow: string
  modalTitle: string
  modalSubtitle: string
  closeAria: string
  kindLabel: string
  messageLabel: string
  messagePlaceholder: string
  creditToggleLabel: string
  creditNameLabel: string
  creditNamePlaceholder: string
  creditUrlLabel: string
  creditUrlPlaceholder: string
  creditUrlHint: string
  contactLabel: string
  contactHint: string
  contactPlaceholder: string
  privacyNote: string
  cancel: string
  submit: string
  submitting: string
  errTooShort: string
  errInvalidUrl: string
  errRateLimit: string
  errNetwork: string
  copyFallback: string
  copiedFallback: string
  successTitle: string
  successBodyWithCredit: (name: string) => string
  successBodyNoCredit: string
  successJoinTg: string
  done: string
  submitAnother: string
}

const CO_CREATION_COPY: Record<LocaleId, CoCreationCopy> = {
  en: {
    inviteTitle: 'Help make this tool better',
    inviteDesc:
      'Missing an option or hit a snag? Tell us in 20s — adopted improvements are credited right here.',
    inviteCta: 'Suggest Improvement',
    panelEyebrow: 'Co-Creation Credits',
    panelTitle: (toolName) => `Improved Together · ${toolName}`,
    panelSubtitle:
      'Real improvements shaped by users. Adopted suggestions, bug reports, and fixes are credited here.',
    creditsCount: (count) => `${count} ${count === 1 ? 'credit' : 'credits'}`,
    thanksPrefix: 'Thanks to',
    showAll: (count) => `Show all ${count} records`,
    showLess: 'Show fewer',
    kinds: {
      idea: 'Idea',
      bug: 'Bug Report',
      ux: 'UX Polish',
      i18n: 'Translation',
      code: 'Code',
    },
    modalEyebrow: 'Co-Creation · No Login Needed',
    modalTitle: 'Improve This Tool',
    modalSubtitle:
      'Share what felt clunky or what feature would save you time. When shipped, we can credit you directly on this tool.',
    closeAria: 'Close improvement dialog',
    kindLabel: 'What kind of improvement?',
    messageLabel: 'What would make this tool better?',
    messagePlaceholder:
      'e.g. Support dropping a whole folder at once / WebP export looks blurry in Safari…',
    creditToggleLabel:
      'Credit my name in this tool’s co-creation list if adopted',
    creditNameLabel: 'Display Name / Handle',
    creditNamePlaceholder: 'e.g. @alex or Alex Chen',
    creditUrlLabel: 'Profile Link (optional)',
    creditUrlPlaceholder: 'https://github.com/you or personal site',
    creditUrlHint: 'Reviewed before publishing (nofollow)',
    contactLabel: 'Notify me when shipped (optional)',
    contactHint: 'Private — never shown publicly',
    contactPlaceholder: 'Email, Telegram @handle, or X',
    privacyNote:
      'Only the text you enter above and this tool ID are sent. Files and data inside the tool never leave your browser.',
    cancel: 'Cancel',
    submit: 'Send Suggestion',
    submitting: 'Sending…',
    errTooShort: 'Please write at least 4 characters so we know how to help.',
    errInvalidUrl: 'Please enter a valid http(s) profile link, or leave it blank.',
    errRateLimit: 'You have sent several suggestions recently. Please try again later.',
    errNetwork:
      'Could not reach the server right now. You can copy your note and send it in Telegram instead.',
    copyFallback: 'Copy Suggestion',
    copiedFallback: 'Copied ✓',
    successTitle: 'Got it — thank you for helping build this!',
    successBodyWithCredit: (name) =>
      `We logged your suggestion. Once adopted and shipped, we’ll credit ${name} right on this tool’s page and notify you if you left a contact.`,
    successBodyNoCredit:
      'We logged your suggestion. If you left a contact, we’ll let you know as soon as the improvement ships.',
    successJoinTg: 'Join Telegram Group',
    done: 'Done',
    submitAnother: 'Send another',
  },
  'zh-CN': {
    inviteTitle: '一起把这个工具打磨得更顺手',
    inviteDesc:
      '用着差一点顺手或遇到问题？20 秒直接说——被采纳落地后，可把你的名字写进本工具共创鸣谢。',
    inviteCta: '参与改进',
    panelEyebrow: 'Co-Creation · 共创鸣谢',
    panelTitle: (toolName) => `共同打磨 · ${toolName}`,
    panelSubtitle:
      '以下改进来自真实用户的建议与捉虫；你的每一次有效反馈落地后，都会被记录在这里。',
    creditsCount: (count) => `${count} 次共创`,
    thanksPrefix: '感谢',
    showAll: (count) => `展开全部 ${count} 条共创记录`,
    showLess: '收起部分记录',
    kinds: {
      idea: '点子',
      bug: '捉虫',
      ux: '体验',
      i18n: '翻译',
      code: '代码',
    },
    modalEyebrow: '免登录 · 20 秒参与改进',
    modalTitle: '一起改进这个工具',
    modalSubtitle:
      '直接告诉我哪里卡手、差什么选项或发现了什么 Bug。被采纳落地后，可以把你的署名放进本工具的共创鸣谢里。',
    closeAria: '关闭改进建议弹窗',
    kindLabel: '反馈类型',
    messageLabel: '你希望这个工具怎么更好用？',
    messagePlaceholder:
      '例如：希望能拖拽整个文件夹批量处理 / Safari 下导出图片略模糊 / 少了一个快捷键…',
    creditToggleLabel: '采纳落地后，把我的名字写进本工具「共创鸣谢」',
    creditNameLabel: '署名昵称 / ID',
    creditNamePlaceholder: '例如：@阿哲 或 小林',
    creditUrlLabel: '主页链接（选填）',
    creditUrlPlaceholder: 'GitHub / X / 个人主页链接',
    creditUrlHint: '审核后展示（nofollow）',
    contactLabel: '改好后通知我（选填）',
    contactHint: '仅作者可见，绝不公开展示',
    contactPlaceholder: '邮箱 / Telegram / 微信 / X',
    privacyNote:
      '仅发送你在此填写的反馈文字与当前工具 ID，绝不会上传你在工具中处理的任何文件或内容。',
    cancel: '取消',
    submit: '提交建议',
    submitting: '提交中…',
    errTooShort: '请至少输入 4 个字，方便我准确理解你的场景。',
    errInvalidUrl: '主页链接格式不正确，请输入有效的网址或留空。',
    errRateLimit: '提交太频繁啦，请稍后再试。',
    errNetwork: '暂时无法连接服务器，你可以一键复制内容发到 Telegram 群里给我。',
    copyFallback: '复制反馈内容',
    copiedFallback: '已复制 ✓',
    successTitle: '已收到，非常感谢你的参与！',
    successBodyWithCredit: (name) =>
      `你的建议已收录。一旦采纳并上线，我会把「${name}」写进这个工具的共创鸣谢里；如果你留了联系方式，改好后会第一时间通知你来验收。`,
    successBodyNoCredit:
      '你的建议已收录。如果你留了联系方式，改进上线后会第一时间通知你来试试。',
    successJoinTg: '进 Telegram 交流群',
    done: '完成',
    submitAnother: '再提一条',
  },
  ja: {
    inviteTitle: 'このツールを一緒に良くしませんか',
    inviteDesc:
      '足りない機能や使いづらい点があれば 20 秒で共有してください。採用された改善はこのツールにクレジット掲載します。',
    inviteCta: '改善を提案',
    panelEyebrow: 'Co-Creation Credits',
    panelTitle: (toolName) => `共創クレジット · ${toolName}`,
    panelSubtitle:
      'ユーザーの提案やバグ報告から生まれた実際の改善履歴です。採用された貢献をここに記録しています。',
    creditsCount: (count) => `${count} 件の共創`,
    thanksPrefix: 'Thanks:',
    showAll: (count) => `全 ${count} 件を表示`,
    showLess: '折りたたむ',
    kinds: {
      idea: 'アイデア',
      bug: 'バグ報告',
      ux: 'UX 改善',
      i18n: '翻訳',
      code: 'コード',
    },
    modalEyebrow: 'ログイン不要 · 20秒で参加',
    modalTitle: 'このツールの改善を提案',
    modalSubtitle:
      '惜しい点や欲しいオプションを教えてください。採用・反映されたらこのツールの共創クレジットに名前を掲載できます。',
    closeAria: '改善提案ダイアログを閉じる',
    kindLabel: '提案の種類',
    messageLabel: 'どう改善するとより使いやすくなりますか？',
    messagePlaceholder:
      '例：フォルダごとドラッグ＆ドロップで一括処理したい / Safari で書き出し画質が荒い…',
    creditToggleLabel: '採用されたらこのツールの共創クレジットに名前を掲載する',
    creditNameLabel: '掲載名 / ハンドル',
    creditNamePlaceholder: '例：@mika または Mika',
    creditUrlLabel: 'プロフィール URL（任意）',
    creditUrlPlaceholder: 'https://github.com/you など',
    creditUrlHint: '確認後に掲載（nofollow）',
    contactLabel: '反映時の連絡先（任意）',
    contactHint: '非公開・作者のみ閲覧',
    contactPlaceholder: 'メール / Telegram / X など',
    privacyNote:
      '送信されるのは上記フォームの内容とツール ID のみです。ツール内で処理中のファイルやデータは一切送信されません。',
    cancel: 'キャンセル',
    submit: '提案を送る',
    submitting: '送信中…',
    errTooShort: '具体的な状況がわかるよう 4 文字以上ご入力ください。',
    errInvalidUrl: '有効な URL を入力するか、空欄にしてください。',
    errRateLimit: '短時間に送信が集中しています。しばらくしてからお試しください。',
    errNetwork:
      'サーバーに接続できませんでした。内容をコピーして Telegram グループから送ることもできます。',
    copyFallback: '内容をコピー',
    copiedFallback: 'コピーしました ✓',
    successTitle: '受け取りました！ご協力ありがとうございます。',
    successBodyWithCredit: (name) =>
      `提案を記録しました。採用・反映されたら「${name}」をこのツールの共創クレジットに掲載し、連絡先があればお知らせします。`,
    successBodyNoCredit:
      '提案を記録しました。連絡先をご記入いただいた場合は、反映時にお知らせします。',
    successJoinTg: 'Telegram グループへ',
    done: '閉じる',
    submitAnother: 'もう1件送る',
  },
}

const SUBMITTABLE_KINDS: readonly SubmittableKind[] = ['idea', 'bug', 'ux', 'i18n']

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
    case 'i18n':
      return <Globe className={className} />
    case 'code':
      return <Code2 className={className} />
  }
}

function loadSavedProfile(): SavedContributorProfile {
  if (typeof window === 'undefined') {
    return { creditOptIn: true, creditName: '', creditUrl: '', contact: '' }
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) {
      return { creditOptIn: true, creditName: '', creditUrl: '', contact: '' }
    }
    const parsed = JSON.parse(raw) as Partial<SavedContributorProfile>
    return {
      creditOptIn: typeof parsed.creditOptIn === 'boolean' ? parsed.creditOptIn : true,
      creditName: typeof parsed.creditName === 'string' ? parsed.creditName.slice(0, 40) : '',
      creditUrl: typeof parsed.creditUrl === 'string' ? parsed.creditUrl.slice(0, 200) : '',
      contact: typeof parsed.contact === 'string' ? parsed.contact.slice(0, 120) : '',
    }
  } catch {
    return { creditOptIn: true, creditName: '', creditUrl: '', contact: '' }
  }
}

function saveProfile(profile: SavedContributorProfile): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile))
  } catch {
    // Ignore storage quota / private mode failures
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
  const description = resolveCreditContribution(credit, locale)

  return (
    <li
      className="flex flex-col gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          className="mt-0.5 inline-flex shrink-0 items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.7rem] font-semibold text-[var(--pt-accent)]"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          <KindIcon kind={credit.kind} className="h-3 w-3" />
          <span>{copy.kinds[credit.kind]}</span>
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
            rel="noopener noreferrer ugc nofollow"
            className="inline-flex items-center gap-1 font-semibold text-[var(--pt-accent)] hover:underline"
          >
            <span>{credit.name}</span>
            <ExternalLink className="h-3 w-3 opacity-75" />
          </a>
        ) : (
          <span className="font-semibold text-[var(--pt-ink)]">{credit.name}</span>
        )}
        <span className="pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
          {credit.date}
        </span>
      </div>
    </li>
  )
}

function ToolFeedbackModal({
  open,
  onClose,
  toolId,
  toolName,
  toolCode,
  copy,
}: {
  open: boolean
  onClose: () => void
  toolId: string
  toolName: string
  toolCode?: string
  copy: CoCreationCopy
}) {
  const { locale } = useI18n()
  const titleId = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [kind, setKind] = useState<SubmittableKind>('idea')
  const [message, setMessage] = useState('')
  const [creditOptIn, setCreditOptIn] = useState(true)
  const [creditName, setCreditName] = useState('')
  const [creditUrl, setCreditUrl] = useState('')
  const [contact, setContact] = useState('')
  const [honeypot, setHoneypot] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [networkFailed, setNetworkFailed] = useState(false)
  const [copiedFallback, setCopiedFallback] = useState(false)
  const [submitted, setSubmitted] = useState<{ creditName: string } | null>(null)

  // Hydrate saved contributor profile and focus textarea when opened
  useEffect(() => {
    if (!open) return
    const saved = loadSavedProfile()
    setCreditOptIn(saved.creditOptIn)
    setCreditName(saved.creditName)
    setCreditUrl(saved.creditUrl)
    setContact(saved.contact)
    setError(null)
    setNetworkFailed(false)
    setCopiedFallback(false)
    setSubmitted(null)

    const timer = window.setTimeout(() => {
      textareaRef.current?.focus()
    }, 60)
    return () => window.clearTimeout(timer)
  }, [open, toolId])

  // Escape to close
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  const trimmedMessage = message.trim()
  const trimmedCreditName = creditName.trim()
  const trimmedCreditUrl = creditUrl.trim()
  const trimmedContact = contact.trim()

  const buildFallbackText = () => {
    const lines = [
      `[PaneTool Co-Creation] ${toolCode ? `${toolCode} ` : ''}${toolName} (${toolId})`,
      `Type: ${kind}`,
      `Suggestion: ${trimmedMessage}`,
    ]
    if (creditOptIn && trimmedCreditName) {
      lines.push(
        `Credit: ${trimmedCreditName}${trimmedCreditUrl ? ` (${trimmedCreditUrl})` : ''}`,
      )
    }
    if (trimmedContact) {
      lines.push(`Contact: ${trimmedContact}`)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return

    setError(null)
    setNetworkFailed(false)

    if (trimmedMessage.length < 4) {
      setError(copy.errTooShort)
      return
    }

    if (creditOptIn && trimmedCreditUrl) {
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

    saveProfile({
      creditOptIn,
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
          toolId,
          toolName,
          kind,
          message: trimmedMessage,
          creditOptIn,
          creditName: creditOptIn ? trimmedCreditName : '',
          creditUrl: creditOptIn ? trimmedCreditUrl : '',
          contact: trimmedContact,
          locale,
          pagePath: window.location.pathname,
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

      setSubmitted({
        creditName: creditOptIn ? trimmedCreditName : '',
      })
      setMessage('')
    } catch {
      setNetworkFailed(true)
      setError(copy.errNetwork)
    } finally {
      setSubmitting(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="pt-command-modal flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden bg-[var(--pt-surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 pt-mono text-[0.7rem] font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
              <HeartHandshake className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.modalEyebrow}</span>
            </div>
            <h2
              id={titleId}
              className="pt-display mt-1 text-lg font-bold leading-snug text-[var(--pt-ink)]"
            >
              {copy.modalTitle}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {toolCode && <ToolBadge tone="accent">{toolCode}</ToolBadge>}
              <ToolBadge tone="neutral">{toolName}</ToolBadge>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="shrink-0 cursor-pointer p-1.5 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-4 sm:px-5">
          {submitted ? (
            <div className="space-y-4 py-3 text-center">
              <div
                className="mx-auto flex h-11 w-11 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <Check className="h-5 w-5" />
              </div>

              <div className="space-y-1.5">
                <h3 className="pt-display text-base font-bold text-[var(--pt-ink)]">
                  {copy.successTitle}
                </h3>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {submitted.creditName
                    ? copy.successBodyWithCredit(submitted.creditName)
                    : copy.successBodyNoCredit}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <a
                  href={TELEGRAM_COMMUNITY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <span>{copy.successJoinTg}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <ToolButton
                  variant="ghost"
                  size="md"
                  onClick={() => setSubmitted(null)}
                >
                  {copy.submitAnother}
                </ToolButton>
                <ToolButton variant="primary" size="md" onClick={onClose}>
                  {copy.done}
                </ToolButton>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.modalSubtitle}
              </p>

              {/* Honeypot field for bots */}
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

              {/* Kind pills */}
              <ToolField label={copy.kindLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {SUBMITTABLE_KINDS.map((option) => {
                    const active = kind === option
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setKind(option)}
                        data-active={active ? 'true' : 'false'}
                        className={cn(
                          'pt-tab inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs transition-colors',
                          active &&
                            '!border-[var(--pt-accent)] !bg-[var(--pt-accent-soft)] !text-[var(--pt-accent)] font-semibold',
                        )}
                      >
                        <KindIcon kind={option} className="h-3.5 w-3.5" />
                        <span>{copy.kinds[option]}</span>
                      </button>
                    )
                  })}
                </div>
              </ToolField>

              {/* Message */}
              <ToolField
                label={copy.messageLabel}
                hint={`${message.length}/1500`}
              >
                <textarea
                  ref={textareaRef}
                  rows={4}
                  maxLength={1500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={copy.messagePlaceholder}
                  required
                  className="pt-textarea w-full resize-y px-3 py-2.5"
                />
              </ToolField>

              {/* Credit Opt-In */}
              <div
                className="space-y-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <ToolToggle
                  checked={creditOptIn}
                  onChange={setCreditOptIn}
                  label={copy.creditToggleLabel}
                />

                {creditOptIn && (
                  <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                    <ToolField label={copy.creditNameLabel}>
                      <ToolInput
                        type="text"
                        maxLength={40}
                        value={creditName}
                        onChange={(e) => setCreditName(e.target.value)}
                        placeholder={copy.creditNamePlaceholder}
                      />
                    </ToolField>
                    <ToolField
                      label={copy.creditUrlLabel}
                      hint={copy.creditUrlHint}
                    >
                      <ToolInput
                        type="text"
                        maxLength={200}
                        value={creditUrl}
                        onChange={(e) => setCreditUrl(e.target.value)}
                        placeholder={copy.creditUrlPlaceholder}
                      />
                    </ToolField>
                  </div>
                )}
              </div>

              {/* Optional private contact */}
              <ToolField label={copy.contactLabel} hint={copy.contactHint}>
                <ToolInput
                  type="text"
                  maxLength={120}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={copy.contactPlaceholder}
                />
              </ToolField>

              {/* Error banner */}
              {error && (
                <div
                  className="space-y-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                  role="alert"
                >
                  <p>{error}</p>
                  {networkFailed && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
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
                      <a
                        href={TELEGRAM_COMMUNITY_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pt-btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                      >
                        <span>{copy.successJoinTg}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Privacy note */}
              <p className="flex items-start gap-2 text-[0.74rem] leading-relaxed text-[var(--pt-ink-muted)]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <span>{copy.privacyNote}</span>
              </p>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                <ToolButton
                  variant="ghost"
                  size="md"
                  onClick={onClose}
                  disabled={submitting}
                >
                  {copy.cancel}
                </ToolButton>
                <ToolButton
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submitting || trimmedMessage.length === 0}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submitting ? copy.submitting : copy.submit}</span>
                </ToolButton>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function ToolCoCreationSection({
  toolId,
  toolName,
  toolCode,
}: {
  toolId: string
  toolName: string
  toolCode?: string
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(CO_CREATION_COPY)
  const [modalOpen, setModalOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const credits = useMemo(() => getToolCredits(toolId), [toolId])
  const hasCredits = credits.length > 0
  const hasOverflow = credits.length > COLLAPSE_THRESHOLD
  const visibleCredits =
    hasOverflow && !expanded ? credits.slice(0, COLLAPSE_THRESHOLD) : credits

  // Reset expand state when switching tools
  useEffect(() => {
    setExpanded(false)
  }, [toolId])

  return (
    <>
      {hasCredits ? (
        <section aria-label={copy.panelTitle(toolName)}>
          <ToolPanel
            eyebrow={copy.panelEyebrow}
            title={copy.panelTitle(toolName)}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{copy.creditsCount(credits.length)}</ToolBadge>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setModalOpen(true)}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>{copy.inviteCta}</span>
                </ToolButton>
              </div>
            }
          >
            <p className="mb-3 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.panelSubtitle}
            </p>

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
              <div className="mt-3 flex justify-center">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpanded((prev) => !prev)}
                >
                  {expanded ? (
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
          </ToolPanel>
        </section>
      ) : (
        <section
          aria-label={copy.inviteTitle}
          className="pt-panel flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <HeartHandshake className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--pt-ink)]">
                {copy.inviteTitle}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.inviteDesc}
              </p>
            </div>
          </div>

          <ToolButton
            variant="secondary"
            size="sm"
            onClick={() => setModalOpen(true)}
            className="shrink-0 self-start sm:self-center"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{copy.inviteCta}</span>
          </ToolButton>
        </section>
      )}

      <ToolFeedbackModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        toolId={toolId}
        toolName={toolName}
        toolCode={toolCode}
        copy={copy}
      />
    </>
  )
}
