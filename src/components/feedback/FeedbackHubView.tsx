import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Bug,
  Check,
  Clock,
  Code2,
  Coffee,
  Copy,
  ExternalLink,
  HeartHandshake,
  Lightbulb,
  MessageSquareHeart,
  Send,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  loadSavedContributorProfile,
  saveContributorProfile,
} from '#/components/catalog/ToolCoCreationSection'
import {
  CopyButton,
  StatTile,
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
  formatShortHex,
  getAllToolCredits,
  getContributorLinkRel,
  getContributorUrlHost,
  getSafeContributorUrl,
  resolveCreditContribution,
  resolveCreditName,
  resolveCreditPayoutInfo,
  resolveCreditToolLabel,
  type ContributionKind,
} from '#/tools/contributors'

const GITHUB_ISSUES_URL = 'https://github.com/jyjyxt/pane-tool/issues'
const TELEGRAM_COMMUNITY_URL = 'https://t.me/+i8FQUwBJl6ZmMzdl'
const FORM_SECTION_ID = 'pt-feedback-composer'
const MESSAGE_INPUT_ID = 'pt-feedback-message'

type SubmittableKind = Exclude<ContributionKind, 'code'>

interface FeedbackHubCopy {
  eyebrow: string
  title: string
  description: string
  poolBadge: (usd: number) => string
  endDateBadge: (dateIso: string) => string
  stats: {
    poolLabel: string
    poolValue: (usd: number) => string
    poolSub: string
    rangeLabel: string
    rangeValue: (min: number, max: number) => string
    rangeSub: string
    progressLabel: string
    progressValue: (distributed: number, pool: number) => string
    progressSub: (count: number, endDateIso: string, days: number) => string
    wallLabel: string
    wallValue: (count: number) => string
    wallSub: string
  }
  note: {
    eyebrow: string
    title: string
    points: Array<{ label: string; text: string }>
    walletBox: {
      title: string
      disclaimer: string
      addressLabel: string
      checkBalanceButton: string
      whyTitle: string
      reasons: Array<{ label: string; text: string }>
      noWalletHint: string
    }
  }
  form: {
    eyebrow: string
    title: string
    subtitle: string
    kindLabel: string
    kinds: Record<SubmittableKind, string>
    targetLabel: string
    targetPlaceholder: string
    messageLabel: string
    placeholders: Record<SubmittableKind, string>
    optionalLabel: string
    creditNamePlaceholder: string
    creditUrlPlaceholder: string
    arcAddressPlaceholder: string
    arcAddressPrivacyHint: string
    shortcutHint: (shortcut: string) => string
    submit: string
    submitting: string
    orUse: string
    githubButton: string
    telegramButton: string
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
  wall: {
    eyebrow: string
    title: string
    countBadge: (n: number) => string
    intro: string
    kindLabels: Record<ContributionKind, string>
    coffeeBadge: (usd: number) => string
    rewardPendingBadge: string
    payoutAddressLabel: string
    payoutTxLabel: string
    emptyTitle: string
    emptyDesc: string
    emptySampleBadge: string
    emptySampleName: string
    emptySampleDesc: string
    emptyAction: string
  }
}

const FEEDBACK_HUB_COPY: Record<LocaleId, FeedbackHubCopy> = {
  'zh-CN': {
    eyebrow: '反馈与致谢',
    title: 'Bug 反馈与功能建议',
    description:
      'PaneTool 由个人开发维护，目前有 300 多个工具。欢迎提 Bug 或建议。这里准备了 $30 USDC 作为小额感谢，对参与者表达谢意。',
    poolBadge: (usd) => `奖池 $${usd} USDC`,
    endDateBadge: (dateIso) => `截止 ${dateIso}`,
    stats: {
      poolLabel: '感谢总额',
      poolValue: (usd) => `$${usd} USDC`,
      poolSub: '已存在 Arc 链上',
      rangeLabel: '单人区间',
      rangeValue: (min, max) => `$${min} – $${max}`,
      rangeSub: '大致是一杯咖啡的钱',
      progressLabel: '已发放',
      progressValue: (done, total) => `$${done} / $${total}`,
      progressSub: (count, dateIso, days) =>
        count > 0
          ? `已发放 ${count} 人`
          : `截止 ${dateIso}，结束后 ${days} 天内发放`,
      wallLabel: '致谢名单',
      wallValue: (count) => (count > 0 ? `${count} 人` : '暂无'),
      wallSub: '有效反馈都会列在下方名单',
    },
    note: {
      eyebrow: '01 · 说明',
      title: '基本规则',
      points: [
        {
          label: '首先',
          text: '个人开发，时间和精力有限。这不算是正式的赏金计划，钱也不多，主要用来感谢帮忙发现问题和提建议的人。',
        },
        {
          label: '奖励发放规则',
          text: '金额不大，不设复杂门槛。单人 $1–$5（最多 5 美元，最少 1 美元），达到 6 人参与时 30 美元会全部发完；超出预算则优先发给帮助较大的提交。',
        },
        {
          label: '时间安排',
          text: `本期截止日期为 ${COFFEE_THANK_YOU_STATUS.endDateIso}，结束后 ${COFFEE_THANK_YOU_STATUS.payoutWindowDays} 天内统一通过 Arc 网络发放 USDC。`,
        },
        {
          label: '致谢',
          text: '无论是否涉及奖励，有效反馈都会尽快写进下方的致谢名单。',
        },
      ],
      walletBox: {
        title: '发放方式：USDC（Arc 网络，已准备好）',
        disclaimer: '开发者个人发起，与 Arc 官方无任何关系。',
        addressLabel: '奖池地址（点击查看余额）',
        checkBalanceButton: '查看余额',
        whyTitle: '通过 Arc 网络发放 USDC 的原因',
        reasons: [
          {
            label: '价值相对稳定',
            text: 'USDC 锚定美元，价格波动小。',
          },
          {
            label: '到手可直接转账，无需另买 Gas',
            text: 'Arc 原生使用 USDC 支付 Gas，收到后可以直接转出。',
          },
          {
            label: '传统跨境渠道手续费太高',
            text: 'PayPal 这些传统跨境渠道有 $1–$5 的小额转账手续费，我感觉不划算。',
          },
          {
            label: '个人精力有限',
            text: '无法兼容多种收款方式，统一走一个链上网络最简单，也方便直接查看余额。',
          },
        ],
        noWalletHint:
          '暂时没有链上钱包或不方便收款也没关系，后续有条件也会考虑增加其他方式，依然欢迎直接反馈。',
      },
    },
    form: {
      eyebrow: '02 · 提交反馈',
      title: '直接提交（无需登录）',
      subtitle:
        '简要说明即可，不要求固定格式；也可以直接去 GitHub Issues 或 Telegram 群反馈。',
      kindLabel: '类型',
      kinds: {
        bug: 'Bug',
        idea: '功能建议',
        ux: '体验改进',
      },
      targetLabel: '涉及的工具或页面（选填）',
      targetPlaceholder: '例如：首页、AirPane、PDF 合并…',
      messageLabel: '反馈内容',
      placeholders: {
        bug: '说明问题和复现方式，可附浏览器或设备信息…',
        idea: '描述需要的功能或工具…',
        ux: '说明哪里不够顺手或可以改进…',
      },
      optionalLabel: '署名与 Arc 收款地址（选填）',
      creditNamePlaceholder: '署名（选填）',
      creditUrlPlaceholder: '主页 / GitHub / X（选填）',
      arcAddressPlaceholder: 'Arc 收款地址（0x…，选填）',
      arcAddressPrivacyHint:
        '注意链上转账记录在 Arc 浏览器上是公开可见的。如果未填署名，致谢名单会记为匿名贡献者。',
      shortcutHint: (shortcut) => `${shortcut} 发送`,
      submit: '提交',
      submitting: '提交中…',
      orUse: '其他入口：',
      githubButton: 'GitHub Issues',
      telegramButton: 'Telegram 群',
      errTooShort: '内容太短，请补充具体信息。',
      errInvalidUrl: '链接格式无效，请检查或留空。',
      errRateLimit: '提交过于频繁，请稍后再试。',
      errNetwork: '提交失败，可复制内容后发到 GitHub 或 Telegram。',
      copyFallback: '复制内容',
      copiedFallback: '已复制',
      successTitle: '已收到，谢谢反馈。',
      successWithName: (name) =>
        `反馈已提交。确认后会把「${name}」加入下方致谢名单。`,
      successAnonymous: '反馈已提交，感谢。',
      sendAnother: '继续提交',
    },
    wall: {
      eyebrow: '03 · 致谢名单',
      title: '贡献者致谢',
      countBadge: (n) => `${n} 条`,
      intro: '记录提出有效 Bug 与功能建议的贡献者，链接经人工核对。',
      kindLabels: {
        bug: 'Bug',
        idea: '建议',
        ux: '优化',
        code: '代码',
      },
      coffeeBadge: (usd) => `$${usd} USDC`,
      rewardPendingBadge: '奖励暂未发放',
      payoutAddressLabel: '待发放地址',
      payoutTxLabel: '已发放交易',
      emptyTitle: '暂无记录',
      emptyDesc: '页面刚上线，目前还没有收录记录。提交有效 Bug 或建议即可列在这里。',
      emptySampleBadge: '展示样式',
      emptySampleName: '署名 · 主页链接',
      emptySampleDesc: '记录对应的 Bug 修复或功能建议',
      emptyAction: '提交反馈',
    },
  },
  en: {
    eyebrow: 'Feedback & Credits',
    title: 'Bug Reports & Feature Suggestions',
    description:
      'PaneTool is built and maintained solo, with 300+ tools so far. Bug reports and suggestions are welcome. $30 USDC is set aside as a small thank-you for participants.',
    poolBadge: (usd) => `$${usd} USDC Pool`,
    endDateBadge: (dateIso) => `Ends ${dateIso}`,
    stats: {
      poolLabel: 'Total Pool',
      poolValue: (usd) => `$${usd} USDC`,
      poolSub: 'Funded on Arc',
      rangeLabel: 'Per Person',
      rangeValue: (min, max) => `$${min} – $${max}`,
      rangeSub: 'Roughly a cup of coffee',
      progressLabel: 'Distributed',
      progressValue: (done, total) => `$${done} / $${total}`,
      progressSub: (count, dateIso, days) =>
        count > 0
          ? `Sent to ${count} ${count === 1 ? 'person' : 'people'}`
          : `Closes ${dateIso} · paid within ${days} days`,
      wallLabel: 'Credits',
      wallValue: (count) => (count > 0 ? `${count}` : '0'),
      wallSub: 'Every valid submission is listed below',
    },
    note: {
      eyebrow: '01 · Overview',
      title: 'How It Works',
      points: [
        {
          label: 'Upfront',
          text: 'Built solo with limited time and energy. This is not a formal bug bounty and the budget is small — it is mainly to thank people who help spot issues or share ideas.',
        },
        {
          label: 'Payout rules',
          text: 'The budget is small, so there are no strict requirements. $1–$5 per person (max $5, min $1); once 6 people participate, the full $30 will be paid out. If submissions exceed the budget, priority goes to the most helpful ones.',
        },
        {
          label: 'Schedule',
          text: `Closes on ${COFFEE_THANK_YOU_STATUS.endDateIso}. USDC payouts are sent on Arc within ${COFFEE_THANK_YOU_STATUS.payoutWindowDays} days after closing.`,
        },
        {
          label: 'Credits',
          text: 'With or without a reward, valid feedback will be added to the Credits list below as soon as possible.',
        },
      ],
      walletBox: {
        title: 'Payout: USDC on Arc (Pre-funded)',
        disclaimer: 'Independent personal initiative — not affiliated with or sponsored by Arc.',
        addressLabel: 'Pool Address (click to check balance)',
        checkBalanceButton: 'View Balance',
        whyTitle: 'Why USDC on Arc',
        reasons: [
          {
            label: 'Stable value',
            text: 'USDC tracks the US dollar with minimal price volatility.',
          },
          {
            label: 'Usable right away, no extra gas token',
            text: 'Arc uses USDC natively for gas, so you can transfer it immediately after receiving it.',
          },
          {
            label: 'High fees on traditional channels',
            text: 'On $1–$5 cross-border payouts, services like PayPal take too much in fees to make sense.',
          },
          {
            label: 'Limited solo bandwidth',
            text: 'Supporting multiple payout rails is too much overhead; sticking to one on-chain network keeps it simple and easy to verify.',
          },
        ],
        noWalletHint:
          'No on-chain wallet yet or prefer not to receive crypto? No problem — other options may be added later as time allows, and your feedback is still very welcome.',
      },
    },
    form: {
      eyebrow: '02 · Submit',
      title: 'Send Feedback (No Login)',
      subtitle:
        'Keep it brief — no fixed template needed. You can also use GitHub Issues or Telegram.',
      kindLabel: 'Type',
      kinds: {
        bug: 'Bug',
        idea: 'Feature',
        ux: 'UX',
      },
      targetLabel: 'Tool or page (optional)',
      targetPlaceholder: 'e.g. Homepage, AirPane, PDF Merge…',
      messageLabel: 'Details',
      placeholders: {
        bug: 'What happened and how to reproduce it (browser/device helps)…',
        idea: 'Describe the feature or tool you want…',
        ux: 'What feels rough or could be simplified…',
      },
      optionalLabel: 'Credit & Arc address (optional)',
      creditNamePlaceholder: 'Name for credits (optional)',
      creditUrlPlaceholder: 'Homepage / GitHub / X (optional)',
      arcAddressPlaceholder: 'Arc address (0x…, optional)',
      arcAddressPrivacyHint:
        'Note that on-chain transfers are publicly visible on the Arc explorer. If no name is provided, you will be listed as an anonymous contributor.',
      shortcutHint: (shortcut) => `${shortcut} to submit`,
      submit: 'Submit',
      submitting: 'Submitting…',
      orUse: 'Other channels:',
      githubButton: 'GitHub Issues',
      telegramButton: 'Telegram',
      errTooShort: 'Please add a bit more detail.',
      errInvalidUrl: 'Invalid URL format. Fix it or leave it blank.',
      errRateLimit: 'Too many submissions. Please try again later.',
      errNetwork: 'Submission failed. Copy your note and post it on GitHub or Telegram.',
      copyFallback: 'Copy',
      copiedFallback: 'Copied',
      successTitle: 'Submitted. Thanks for the feedback.',
      successWithName: (name) =>
        `Received. Once confirmed, ${name} will be added to the Credits list below.`,
      successAnonymous: 'Received. Thank you.',
      sendAnother: 'Submit another',
    },
    wall: {
      eyebrow: '03 · Credits',
      title: 'Contributors',
      countBadge: (n) => `${n}`,
      intro: 'Contributors who reported valid bugs or suggested improvements. Links are manually reviewed.',
      kindLabels: {
        bug: 'Bug',
        idea: 'Idea',
        ux: 'UX',
        code: 'Code',
      },
      coffeeBadge: (usd) => `$${usd} USDC`,
      rewardPendingBadge: 'Reward not sent yet',
      payoutAddressLabel: 'Payout address',
      payoutTxLabel: 'Payout tx',
      emptyTitle: 'No entries yet',
      emptyDesc: 'This page just launched. Valid bug reports and suggestions will be listed here.',
      emptySampleBadge: 'Example',
      emptySampleName: 'Name · Link',
      emptySampleDesc: 'Summary of the reported bug or suggested improvement',
      emptyAction: 'Submit feedback',
    },
  },
  ja: {
    eyebrow: 'フィードバック・謝辞',
    title: '不具合報告と機能提案',
    description:
      'PaneTool は個人で開発・保守しており、現在 300 以上のツールがあります。不具合報告や提案を歓迎します。参加してくださった方へのお礼として $30 USDC を用意しています。',
    poolBadge: (usd) => `枠 $${usd} USDC`,
    endDateBadge: (dateIso) => `締切 ${dateIso}`,
    stats: {
      poolLabel: '総額',
      poolValue: (usd) => `$${usd} USDC`,
      poolSub: 'Arc チェーンに用意済み',
      rangeLabel: '1人あたり',
      rangeValue: (min, max) => `$${min} – $${max}`,
      rangeSub: 'コーヒー1杯程度',
      progressLabel: '配布済み',
      progressValue: (done, total) => `$${done} / $${total}`,
      progressSub: (count, dateIso, days) =>
        count > 0
          ? `${count} 名に送付済み`
          : `締切 ${dateIso}・終了後 ${days} 日以内に送付`,
      wallLabel: '謝辞リスト',
      wallValue: (count) => (count > 0 ? `${count} 名` : '0'),
      wallSub: '有効な報告はすべて下に掲載',
    },
    note: {
      eyebrow: '01 · 概要',
      title: '基本ルール',
      points: [
        {
          label: 'はじめに',
          text: '個人開発のため時間と体力に限りがあります。本格的な報奨金制度ではなく金額も小さいですが、不具合を見つけてくれた方や提案してくれた方へのお礼が目的です。',
        },
        {
          label: '配布ルール',
          text: '少額のため複雑な条件はありません。1人 $1–$5（最大 $5・最小 $1）で、6 名の参加が集まれば $30 を全額配布します。予算を超える場合は貢献度の高い報告を優先します。',
        },
        {
          label: '日程',
          text: `締切は ${COFFEE_THANK_YOU_STATUS.endDateIso} です。終了後 ${COFFEE_THANK_YOU_STATUS.payoutWindowDays} 日以内に Arc ネットワークで USDC を送付します。`,
        },
        {
          label: '謝辞',
          text: '報酬の有無にかかわらず、有効なフィードバックはできる限り早く下の謝辞リストへ追記します。',
        },
      ],
      walletBox: {
        title: '送付方法：USDC（Arc ネットワーク・準備済み）',
        disclaimer: '個人による企画であり、Arc 公式とは一切関係ありません。',
        addressLabel: 'プールアドレス（クリックで残高確認）',
        checkBalanceButton: '残高を見る',
        whyTitle: 'Arc ネットワークで USDC を送付する理由',
        reasons: [
          {
            label: '価値が比較的安定している',
            text: '米ドル連動の USDC のため価格変動が小さいです。',
          },
          {
            label: '受け取り後すぐ送金でき、別途ガス通貨が不要',
            text: 'Arc は USDC 自体でガス代を支払えるため、受け取ってすぐそのまま送金できます。',
          },
          {
            label: '従来の海外送金は手数料が高すぎる',
            text: 'PayPal などの従来チャネルは $1–$5 の少額送金でも手数料がかかり、割に合いません。',
          },
          {
            label: '個人で管理できる範囲のため',
            text: '複数の送金手段を維持する余力がないため、残高確認もしやすい Arc に統一しています。',
          },
        ],
        noWalletHint:
          '今はオンチェーンウォレットをお持ちでない場合や受け取りが難しい場合でも問題ありません。今後余裕ができれば他の手段も検討しますので、ぜひ直接フィードバックをお送りください。',
      },
    },
    form: {
      eyebrow: '02 · 送信',
      title: 'フィードバックを送る（ログイン不要）',
      subtitle:
        '書式は自由です。GitHub Issues や Telegram グループからでも構いません。',
      kindLabel: '種別',
      kinds: {
        bug: '不具合',
        idea: '機能提案',
        ux: 'UX 改善',
      },
      targetLabel: '対象のツールまたはページ（任意）',
      targetPlaceholder: '例：トップページ、AirPane、PDF 結合…',
      messageLabel: '内容',
      placeholders: {
        bug: '起きた現象と再現手順（ブラウザや端末情報があると助かります）…',
        idea: '欲しい機能やツールの概要…',
        ux: '使いにくい点や改善案…',
      },
      optionalLabel: '掲載名・Arc アドレス（任意）',
      creditNamePlaceholder: '掲載名（任意）',
      creditUrlPlaceholder: 'サイト / GitHub / X（任意）',
      arcAddressPlaceholder: 'Arc アドレス（0x…・任意）',
      arcAddressPrivacyHint:
        'オンチェーン送金履歴は Arc エクスプローラー上で公開されます。掲載名の記入がない場合は「匿名コントリビューター」として掲載します。',
      shortcutHint: (shortcut) => `${shortcut} で送信`,
      submit: '送信',
      submitting: '送信中…',
      orUse: 'その他の窓口：',
      githubButton: 'GitHub Issues',
      telegramButton: 'Telegram',
      errTooShort: '内容をもう少し具体的に入力してください。',
      errInvalidUrl: 'URL の形式が正しくありません。修正するか空欄にしてください。',
      errRateLimit: '送信回数制限に達しました。時間をおいて再試行してください。',
      errNetwork: '送信に失敗しました。内容をコピーして GitHub か Telegram へ送ってください。',
      copyFallback: 'コピー',
      copiedFallback: 'コピー済み',
      successTitle: '送信しました。ありがとうございます。',
      successWithName: (name) =>
        `受け付けました。確認後「${name}」を下の謝辞リストに掲載します。`,
      successAnonymous: '受け付けました。ありがとうございます。',
      sendAnother: '続けて送信',
    },
    wall: {
      eyebrow: '03 · 謝辞',
      title: '協力者一覧',
      countBadge: (n) => `${n} 件`,
      intro: '有効な不具合報告や機能提案をいただいた方の一覧です。リンクは手動で確認しています。',
      kindLabels: {
        bug: '不具合',
        idea: '提案',
        ux: '改善',
        code: 'コード',
      },
      coffeeBadge: (usd) => `$${usd} USDC`,
      rewardPendingBadge: '報酬未送付',
      payoutAddressLabel: '送付予定アドレス',
      payoutTxLabel: '送付トランザクション',
      emptyTitle: 'まだ記録がありません',
      emptyDesc: '公開直後のため未登録です。有効な報告・提案をここに掲載します。',
      emptySampleBadge: '表示例',
      emptySampleName: '掲載名 · リンク',
      emptySampleDesc: '報告された不具合や提案の概要',
      emptyAction: 'フィードバックを送る',
    },
  },
}

const KIND_ICONS: Record<ContributionKind, typeof Bug> = {
  bug: Bug,
  idea: Lightbulb,
  ux: Sparkles,
  code: Code2,
}

export function FeedbackHubView({
  initialKind,
  initialTarget,
  initialMessage,
}: {
  initialKind?: SubmittableKind
  initialTarget?: string
  initialMessage?: string
} = {}) {
  const { locale, messages } = useI18n()
  const copy = useLocalizedCopy(FEEDBACK_HUB_COPY)
  // OS-aware shortcut label (Ctrl + Enter on Windows/Linux, ⌘ + Enter on macOS) — suggested by 造梦橱窗 (https://zm94.com/)
  const shortcuts = useShortcutLabels()
  const messageRef = useRef<HTMLTextAreaElement>(null)

  const allCredits = useMemo(() => getAllToolCredits(), [])
  const status = COFFEE_THANK_YOU_STATUS

  const [kind, setKind] = useState<SubmittableKind>(initialKind ?? 'bug')
  const [targetTool, setTargetTool] = useState(initialTarget ?? '')
  const [message, setMessage] = useState(initialMessage ?? '')
  const [creditName, setCreditName] = useState('')
  const [creditUrl, setCreditUrl] = useState('')
  const [arcAddress, setArcAddress] = useState('')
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
  }, [])

  useEffect(() => {
    if (initialKind) setKind(initialKind)
    if (initialTarget) setTargetTool(initialTarget)
    if (initialMessage) setMessage(initialMessage)
    if (initialTarget || initialMessage) {
      const section = document.getElementById(FORM_SECTION_ID)
      section?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => {
        messageRef.current?.focus()
      }, 240)
    }
  }, [initialKind, initialTarget, initialMessage])

  const trimmedTarget = targetTool.trim()
  const trimmedMessage = message.trim()
  const trimmedCreditName = creditName.trim()
  const trimmedCreditUrl = creditUrl.trim()
  const trimmedArcAddress = arcAddress.trim()

  const scrollToComposer = () => {
    const section = document.getElementById(FORM_SECTION_ID)
    section?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => {
      messageRef.current?.focus()
    }, 220)
  }

  const buildFallbackText = () => {
    const lines = [`[PaneTool ${copy.form.kinds[kind]}]`]
    if (trimmedTarget) lines.push(`Tool/Page: ${trimmedTarget}`)
    lines.push(trimmedMessage)
    if (trimmedCreditName) {
      lines.push(
        `Credit: ${trimmedCreditName}${trimmedCreditUrl ? ` (${trimmedCreditUrl})` : ''}`,
      )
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

  const handleSubmit = async () => {
    if (submitting) return
    setError(null)
    setNetworkFailed(false)

    if (trimmedMessage.length < 4) {
      setError(copy.form.errTooShort)
      messageRef.current?.focus()
      return
    }

    if (trimmedCreditUrl) {
      const candidate = /^https?:\/\//i.test(trimmedCreditUrl)
        ? trimmedCreditUrl
        : `https://${trimmedCreditUrl}`
      try {
        const parsed = new URL(candidate)
        if (!parsed.hostname || !parsed.hostname.includes('.')) {
          setError(copy.form.errInvalidUrl)
          return
        }
      } catch {
        setError(copy.form.errInvalidUrl)
        return
      }
    }

    setSubmitting(true)
    try {
      const payloadToolName = trimmedTarget
        ? `Feedback Hub · ${trimmedTarget}`
        : 'Feedback & Coffee Thank-You Page'

      const res = await fetch('/api/tool-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId: 'site-feedback',
          toolName: payloadToolName.slice(0, 120),
          kind,
          message: trimmedTarget
            ? `[${trimmedTarget}]\n${trimmedMessage}`.slice(0, 1500)
            : trimmedMessage,
          creditOptIn: Boolean(trimmedCreditName || trimmedCreditUrl),
          creditName: trimmedCreditName,
          creditUrl: trimmedCreditUrl,
          contact: trimmedArcAddress,
          locale,
          pagePath: '/feedback',
          website: honeypot,
        }),
      })

      if (res.status === 429) {
        setError(copy.form.errRateLimit)
        return
      }

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string
        } | null
        if (data?.error?.toLowerCase().includes('crediturl')) {
          setError(copy.form.errInvalidUrl)
        } else {
          setError(copy.form.errNetwork)
          setNetworkFailed(true)
        }
        return
      }

      const existingProfile = loadSavedContributorProfile()
      saveContributorProfile({
        creditName: trimmedCreditName,
        creditUrl: trimmedCreditUrl,
        contact: existingProfile.contact,
      })
      setSubmitted({ creditName: trimmedCreditName })
      setMessage('')
      setTargetTool('')
    } catch {
      setError(copy.form.errNetwork)
      setNetworkFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      {/* Header Banner */}
      <header data-pt-tool-panel="true" className="pt-panel px-3 py-3.5 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
              <Coffee className="h-6 w-6 stroke-[1.6]" />
            </div>

            <div>
              <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-2">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>{messages.nav.catalog}</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-[var(--pt-ink-muted)]">
                    /
                  </li>
                  <li>
                    <ToolBadge tone="accent">{copy.eyebrow}</ToolBadge>
                  </li>
                </ol>
              </nav>

              <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                {copy.title}
              </h1>
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {status.active && (
              <ToolBadge tone="accent2">{status.roundLabel[locale]}</ToolBadge>
            )}
            <ToolBadge tone="neutral">
              <time dateTime={status.endDateIso}>
                {copy.endDateBadge(status.endDateIso)}
              </time>
            </ToolBadge>
            <ToolBadge tone="neutral">{copy.poolBadge(status.poolUsd)}</ToolBadge>
          </div>
        </div>
      </header>

      {/* At-a-Glance Summary Tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={copy.stats.poolLabel}
          value={copy.stats.poolValue(status.poolUsd)}
          sub={copy.stats.poolSub}
        />
        <StatTile
          label={copy.stats.rangeLabel}
          value={copy.stats.rangeValue(status.minUsd, status.maxUsd)}
          sub={copy.stats.rangeSub}
        />
        <StatTile
          label={copy.stats.progressLabel}
          value={copy.stats.progressValue(status.distributedUsd, status.poolUsd)}
          sub={copy.stats.progressSub(
            status.thankedWithCoffeeCount,
            status.endDateIso,
            status.payoutWindowDays,
          )}
        />
        <StatTile
          label={copy.stats.wallLabel}
          value={copy.stats.wallValue(allCredits.length)}
          sub={copy.stats.wallSub}
        />
      </div>

      {/* 01. Overview & On-Chain Pool */}
      <ToolPanel
        eyebrow={copy.note.eyebrow}
        title={copy.note.title}
        actions={<HeartHandshake className="h-4 w-4 text-[var(--pt-accent)]" />}
      >
        <div className="space-y-4 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
          <ul className="space-y-2.5">
            {copy.note.points.map((point) => (
              <li key={point.label} className="flex items-start gap-2.5">
                <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 bg-[var(--pt-accent)]" />
                <span>
                  <strong className="font-semibold text-[var(--pt-ink)]">
                    {point.label}
                    {locale === 'en' ? ': ' : '：'}
                  </strong>
                  {point.text}
                </span>
              </li>
            ))}
          </ul>

          <div
            className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5 sm:p-4"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pt-ink)]">
                  <Wallet className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.note.walletBox.title}</span>
                </div>
                <p className="text-xs text-[var(--pt-ink-muted)]">
                  {copy.note.walletBox.disclaimer}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolBadge tone="accent">{status.token}</ToolBadge>
                <ToolBadge tone="accent2">{status.network}</ToolBadge>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-btn)' }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs text-[var(--pt-ink-muted)]">
                  {copy.note.walletBox.addressLabel}
                </div>
                <a
                  href={status.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex max-w-full items-center gap-1.5 pt-mono text-xs font-semibold break-all text-[var(--pt-ink)] transition-colors hover:text-[var(--pt-accent)]"
                >
                  <span>{status.walletAddress}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                </a>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <CopyButton value={status.walletAddress} size="sm" />
                <a
                  href={status.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <span>{copy.note.walletBox.checkBalanceButton}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-[var(--pt-ink)]">
                {copy.note.walletBox.whyTitle}
              </div>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {copy.note.walletBox.reasons.map((reason) => (
                  <li
                    key={reason.label}
                    className="flex items-start gap-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]"
                  >
                    <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 bg-[var(--pt-accent-2)]" />
                    <span>
                      <strong className="font-semibold text-[var(--pt-ink)]">
                        {reason.label}
                        {locale === 'en' ? ': ' : '：'}
                      </strong>
                      {reason.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="border-t border-[var(--pt-border-subtle)] pt-2.5 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.note.walletBox.noWalletHint}
            </p>
          </div>
        </div>
      </ToolPanel>

      {/* 02. Low-Friction Feedback Composer */}
      <div id={FORM_SECTION_ID}>
        <ToolPanel
          eyebrow={copy.form.eyebrow}
          title={copy.form.title}
          actions={<MessageSquareHeart className="h-4 w-4 text-[var(--pt-accent-2)]" />}
        >
          {submitted ? (
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pt-ink)]">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>{copy.form.successTitle}</span>
              </div>
              <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
                {submitted.creditName
                  ? copy.form.successWithName(submitted.creditName)
                  : copy.form.successAnonymous}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSubmitted(null)
                    window.setTimeout(() => messageRef.current?.focus(), 60)
                  }}
                >
                  {copy.form.sendAnother}
                </ToolButton>
                <a
                  href={TELEGRAM_COMMUNITY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <span>{copy.form.telegramButton}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.form.subtitle}
              </p>

              {/* Honeypot field for naive bots */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* Kind selector + optional tool/page field */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="pt-label">{copy.form.kindLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['bug', 'idea', 'ux'] as const).map((k) => {
                      const Icon = KIND_ICONS[k]
                      const active = kind === k
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setKind(k)}
                          className={cn(
                            'inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition-colors',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-btn)' }}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{copy.form.kinds[k]}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="pt-label">{copy.form.targetLabel}</span>
                  <ToolInput
                    value={targetTool}
                    onChange={(e) => setTargetTool(e.target.value)}
                    placeholder={copy.form.targetPlaceholder}
                    maxLength={80}
                  />
                </label>
              </div>

              {/* Message */}
              <label className="flex flex-col gap-1.5">
                <span className="pt-label">{copy.form.messageLabel}</span>
                <textarea
                  id={MESSAGE_INPUT_ID}
                  ref={messageRef}
                  rows={4}
                  className="pt-textarea resize-y px-3 py-2.5"
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value)
                    if (error) setError(null)
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault()
                      void handleSubmit()
                    }
                  }}
                  placeholder={copy.form.placeholders[kind]}
                  maxLength={1400}
                />
              </label>

              {/* Optional credits & private Arc address */}
              <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="pt-label">{copy.form.optionalLabel}</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <ToolInput
                    value={creditName}
                    onChange={(e) => setCreditName(e.target.value)}
                    placeholder={copy.form.creditNamePlaceholder}
                    maxLength={40}
                  />
                  <ToolInput
                    value={creditUrl}
                    onChange={(e) => {
                      setCreditUrl(e.target.value)
                      if (error) setError(null)
                    }}
                    placeholder={copy.form.creditUrlPlaceholder}
                    maxLength={200}
                  />
                  <ToolInput
                    value={arcAddress}
                    onChange={(e) => setArcAddress(e.target.value)}
                    placeholder={copy.form.arcAddressPlaceholder}
                    maxLength={120}
                  />
                </div>
                <p className="text-xs text-[var(--pt-ink-muted)]">
                  {copy.form.arcAddressPrivacyHint}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-danger)]"
                  style={{ borderRadius: 'var(--pt-radius-btn)' }}
                >
                  <span>{error}</span>
                  {networkFailed && trimmedMessage && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleCopyFallback()}
                    >
                      {copiedFallback ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedFallback
                          ? copy.form.copiedFallback
                          : copy.form.copyFallback}
                      </span>
                    </ToolButton>
                  )}
                </div>
              )}

              {/* Actions bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    variant="primary"
                    onClick={() => void handleSubmit()}
                    disabled={submitting}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{submitting ? copy.form.submitting : copy.form.submit}</span>
                  </ToolButton>
                  <span className="hidden pt-mono text-xs text-[var(--pt-ink-muted)] sm:inline">
                    {copy.form.shortcutHint(shortcuts.submit)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
                  <span>{copy.form.orUse}</span>
                  <a
                    href={GITHUB_ISSUES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pt-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                  >
                    <span>{copy.form.githubButton}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={TELEGRAM_COMMUNITY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pt-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                  >
                    <span>{copy.form.telegramButton}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </ToolPanel>
      </div>

      {/* 03. Permanent Thank-You / Credits Wall */}
      <ToolPanel
        eyebrow={copy.wall.eyebrow}
        title={copy.wall.title}
        actions={
          <ToolBadge tone={allCredits.length > 0 ? 'accent' : 'neutral'}>
            {copy.wall.countBadge(allCredits.length)}
          </ToolBadge>
        }
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.wall.intro}
          </p>

          {allCredits.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {allCredits.map(({ toolId, href, credit }) => {
                const safeUrl = getSafeContributorUrl(credit.url)
                const hostLabel = getContributorUrlHost(credit.url)
                const KindIcon = KIND_ICONS[credit.kind]
                const toolLabel = resolveCreditToolLabel(toolId, credit, locale)
                const contributionText = resolveCreditContribution(credit, locale)
                const displayName = resolveCreditName(credit, locale)
                const payout = resolveCreditPayoutInfo(credit)

                return (
                  <article
                    key={`${toolId}:${credit.id}`}
                    className="flex flex-col justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5"
                    style={{ borderRadius: 'var(--pt-radius-card)' }}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <Award className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel={getContributorLinkRel(safeUrl)}
                              className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[var(--pt-ink)] transition-colors hover:text-[var(--pt-accent)]"
                            >
                              <span className="truncate">{displayName}</span>
                              {hostLabel && (
                                <span className="shrink-0 pt-mono text-xs font-normal text-[var(--pt-ink-muted)]">
                                  · {hostLabel}
                                </span>
                              )}
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                            </a>
                          ) : (
                            <span className="truncate font-semibold text-[var(--pt-ink)]">
                              {displayName}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <ToolBadge tone="neutral">
                            <span className="inline-flex items-center gap-1">
                              <KindIcon className="h-3 w-3" />
                              {copy.wall.kindLabels[credit.kind]}
                            </span>
                          </ToolBadge>
                          {payout.status === 'pending' ? (
                            <ToolBadge tone="neutral">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {copy.wall.rewardPendingBadge}
                              </span>
                            </ToolBadge>
                          ) : (
                            typeof credit.coffeeUsd === 'number' &&
                            credit.coffeeUsd > 0 && (
                              <ToolBadge tone="accent2">
                                <span className="inline-flex items-center gap-1">
                                  <Coffee className="h-3 w-3" />
                                  {copy.wall.coffeeBadge(credit.coffeeUsd)}
                                </span>
                              </ToolBadge>
                            )
                          )}
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
                        {contributionText}
                      </p>

                      {payout.txHash && payout.txUrl ? (
                        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          <a
                            href={payout.txUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={payout.txHash}
                            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--pt-accent)]"
                          >
                            <Wallet className="h-3 w-3 shrink-0" />
                            <span>{copy.wall.payoutTxLabel}:</span>
                            <span>{formatShortHex(payout.txHash)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                          </a>
                        </div>
                      ) : (
                        payout.address &&
                        payout.addressUrl && (
                          <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                            <a
                              href={payout.addressUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={payout.address}
                              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--pt-accent)]"
                            >
                              <Wallet className="h-3 w-3 shrink-0" />
                              <span>{copy.wall.payoutAddressLabel}:</span>
                              <span>{formatShortHex(payout.address)}</span>
                              <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                            </a>
                          </div>
                        )
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <Link
                        to={href}
                        className="inline-flex items-center gap-1 transition-colors hover:text-[var(--pt-accent)]"
                      >
                        <span>{toolLabel}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                      <span>{credit.date}</span>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div
              className="grid grid-cols-1 gap-4 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4 sm:p-5 md:grid-cols-[1.2fr_1fr] md:items-center"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pt-ink)]">
                  <Award className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span>{copy.wall.emptyTitle}</span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {copy.wall.emptyDesc}
                </p>
                <div className="pt-1">
                  <ToolButton variant="secondary" size="sm" onClick={scrollToComposer}>
                    <MessageSquareHeart className="h-3.5 w-3.5" />
                    <span>{copy.wall.emptyAction}</span>
                  </ToolButton>
                </div>
              </div>

              <div
                className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5 opacity-85"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <ToolBadge tone="accent">{copy.wall.emptySampleBadge}</ToolBadge>
                  <ToolBadge tone="accent2">
                    <span className="inline-flex items-center gap-1">
                      <Coffee className="h-3 w-3" />
                      $1–$5
                    </span>
                  </ToolBadge>
                </div>
                <div className="text-sm font-semibold text-[var(--pt-ink)]">
                  {copy.wall.emptySampleName}
                </div>
                <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                  {copy.wall.emptySampleDesc}
                </p>
              </div>
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
