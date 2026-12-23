import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Flame,
  KeyRound,
  Lock,
  RotateCcw,
  Shield,
  ShieldCheck,
  Terminal,
  Trash2,
  Unlock,
} from 'lucide-react'
import QRCode from 'qrcode'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import { dispatchOmniTrigger } from '#/components/ui/OmniGlobalBootstrap'
import {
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
import { trackToolOutput } from '#/lib/analytics'
import {
  decryptBurnSecret,
  decryptPickupSecret,
  deriveBurnPassVerifier,
  derivePickupLookupId,
  derivePickupPassVerifier,
  encryptBurnSecret,
  encryptPickupSecret,
  formatPickupCode,
  generatePickupCode,
  isWebCryptoAvailable,
  normalizePickupCode,
  parseDropPasteInput,
} from '#/tools/drop/dropCrypto'
import { formatBytes } from '#/tools/image/imageUtils'
import { stageTextRelay, useRelayedText } from '#/tools/omni/payloadRelay'

type DropTab = 'burn' | 'pickup' | 'open'

interface CreatedBurnState {
  id: string
  shareUrl: string
  deleteToken: string
  maxReads: number
  expiresAt: number
  hasPassphrase: boolean
}

interface CreatedPickupState {
  id: string
  code: string
  mode: 'pickup' | 'raw'
  shareUrl: string
  curlCmd: string | null
  deleteToken: string
  maxReads: number
  expiresAt: number
  hasPassphrase: boolean
}

interface PeekedDropMeta {
  id: string
  kind: 'burn' | 'pickup' | 'raw'
  salt?: string | null
  hasPassphrase: boolean
  hasPassVerifier?: boolean
  remainingPassAttempts?: number | null
  remainingReads: number
  maxReads: number
  sizeBytes: number
  createdAt: number
  expiresAt: number
  pickupCode?: string
  keyFragment?: string
}

interface RevealedResult {
  text: string
  label?: string
  burned: boolean
  remainingReads: number
  kind: 'burn' | 'pickup' | 'raw'
}

const TTL_OPTIONS_E2EE = [
  { value: String(5 * 60 * 1000), key: 'm5' as const },
  { value: String(10 * 60 * 1000), key: 'm10' as const },
  { value: String(60 * 60 * 1000), key: 'h1' as const },
  { value: String(24 * 60 * 60 * 1000), key: 'h24' as const },
]

const TTL_OPTIONS_RAW = [
  { value: String(5 * 60 * 1000), key: 'm5' as const },
  { value: String(10 * 60 * 1000), key: 'm10' as const },
]

const READ_OPTIONS = [1, 3, 5, 10]

const DROP_COPY: Record<
  LocaleId,
  {
    backCatalog: string
    eyebrow: string
    title: string
    subtitle: string
    badgeE2ee: string
    badgeZeroLog: string
    badgePreviewSafe: string
    tabBurn: string
    tabPickup: string
    tabOpen: string
    statLimitLabel: string
    statLimitValue: string
    statCryptoLabel: string
    statCryptoValue: string
    statServerLabel: string
    statServerValue: string
    burnPanelEyebrow: string
    burnPanelTitle: string
    burnHint: string
    pickupPanelEyebrow: string
    pickupPanelTitle: string
    pickupHint: string
    secretLabel: string
    secretPlaceholder: string
    titleLabel: string
    titlePlaceholder: string
    ttlLabel: string
    ttlNames: Record<'m5' | 'm10' | 'h1' | 'h24', string>
    readsLabel: string
    readsOption: (n: number) => string
    passphraseLabel: string
    passphrasePlaceholder: string
    rawCurlToggle: string
    rawCurlWarn: string
    createBurnBtn: string
    createPickupBtn: string
    creatingBtn: string
    resultEyebrow: string
    burnReadyTitle: string
    pickupReadyTitle: string
    copyLinkBtn: string
    copyCodeBtn: string
    copyCurlBtn: string
    copied: string
    destroyNowBtn: string
    destroyedNotice: string
    createAnotherBtn: string
    shareQrLabel: string
    expiresIn: (mins: number) => string
    readsRemaining: (n: number) => string
    zeroKnowledgeNote: string
    openEyebrow: string
    openTitle: string
    openCodeLabel: string
    openCodeHint: string
    openCodePlaceholder: string
    quickPickupPlaceholder: string
    lookupBtn: string
    checkingBtn: string
    previewCardTitle: string
    previewCardWarn: string
    passphraseCardTitle: string
    passphraseCardWarn: string
    passphrasePromptLabel: string
    passphrasePromptPlaceholder: string
    revealBurnBtn: string
    revealOnceBtn: (remaining: number) => string
    decryptingBtn: string
    missingFragmentErr: string
    wrongPassErr: string
    wrongPassRetryErr: (remaining: number) => string
    wrongPassBurnedErr: string
    notFoundErr: string
    retrieveAnotherBtn: string
    switchCodeBtn: string
    revealedEyebrow: string
    revealedBurnedBadge: string
    revealedRemainingBadge: (n: number) => string
    copyPlainBtn: string
    downloadBtn: string
    sendToAirlock: string
    sendToOmni: string
    cryptoUnavailableErr: string
    emptyTextErr: string
    tooLargeErr: string
    howEyebrow: string
    howTitle: string
    howSteps: ReadonlyArray<{ title: string; desc: string }>
  }
> = {
  en: {
    backCatalog: 'Back to Catalog',
    eyebrow: 'BurnDrop · Zero-Knowledge Secret & Async Pickup Clipboard',
    title: 'BurnDrop — Burn-After-Reading Secrets & 6-Char Pickup Clipboard',
    subtitle:
      'Share .env files, passwords, API keys, or cross-device text snippets safely without leaving traces in chat history. Encrypted locally with AES-256-GCM before upload — the key stays in the URL #fragment or your 6-char code and never reaches our server.',
    badgeE2ee: 'AES-256-GCM E2EE',
    badgeZeroLog: '0 Plaintext Stored',
    badgePreviewSafe: 'Link-Preview Safe',
    tabBurn: 'Burn Link',
    tabPickup: '6-Char Pickup',
    tabOpen: 'Open / Retrieve',
    statLimitLabel: 'Payload Cap',
    statLimitValue: '64 KB Text',
    statCryptoLabel: 'Encryption',
    statCryptoValue: 'AES-256-GCM',
    statServerLabel: 'Server Sees',
    statServerValue: 'Ciphertext Only',
    burnPanelEyebrow: 'Mode 01 · Burn-After-Reading Link',
    burnPanelTitle: 'Seal a Secret into a Self-Destructing Link',
    burnHint:
      'The decryption key lives strictly inside #k=... after the hash, which browsers never send to the server. Chat preview bots cannot burn the secret either.',
    pickupPanelEyebrow: 'Mode 02 · Async Cross-Device Pickup Code',
    pickupPanelTitle: 'Drop Text to Retrieve on Another Device with a 6-Char Code',
    pickupHint:
      'Unlike live P2P, both devices do NOT need to be online at the same time. The 6-char code is generated locally and never sent in plaintext in E2EE mode.',
    secretLabel: 'Secret / Text / .env / Code (max 64 KB)',
    secretPlaceholder: 'Paste API keys, database URL, .env snippet, SSH key, or cross-device text…',
    titleLabel: 'Optional Label (Encrypted)',
    titlePlaceholder: 'e.g. prod-db-password or staging.env',
    ttlLabel: 'Auto-Expire After',
    ttlNames: {
      m5: '5 minutes',
      m10: '10 minutes',
      h1: '1 hour',
      h24: '24 hours',
    },
    readsLabel: 'Burn Policy',
    readsOption: (n) => (n === 1 ? '1 view (Burn immediately)' : `${n} views max`),
    passphraseLabel: 'Optional Extra Passphrase / PIN',
    passphrasePlaceholder: 'Leave empty for link/code only',
    rawCurlToggle: 'Plaintext curl mode (unencrypted, max 10 min — lets SSH terminals fetch via curl)',
    rawCurlWarn:
      'Plaintext curl mode stores text unencrypted for up to 10 minutes so bare terminals can run curl directly without browser JS. Avoid using this for high-sensitivity passwords.',
    createBurnBtn: 'Encrypt & Create Burn Link',
    createPickupBtn: 'Seal & Get 6-Char Pickup Code',
    creatingBtn: 'Encrypting locally…',
    resultEyebrow: 'Sealed & Ready',
    burnReadyTitle: 'Share This Self-Destructing Link',
    pickupReadyTitle: 'Retrieve Using This 6-Char Pickup Code',
    copyLinkBtn: 'Copy Share Link',
    copyCodeBtn: 'Copy Code',
    copyCurlBtn: 'Copy curl Command',
    copied: 'Copied',
    destroyNowBtn: 'Burn Immediately',
    destroyedNotice: 'Destroyed from server.',
    createAnotherBtn: 'New Secret',
    shareQrLabel: 'Scan on Phone',
    expiresIn: (m) => `Expires in ~${m} min`,
    readsRemaining: (n) => `${n} read(s) remaining`,
    zeroKnowledgeNote:
      'Keep this link/code safe — the server cannot recover the key once you close this tab.',
    openEyebrow: 'Retrieve & Decrypt Locally',
    openTitle: 'Enter a 6-Char Pickup Code — Instant Decrypt',
    openCodeLabel: '6-Char Pickup Code (or Paste Share Link)',
    openCodeHint: 'Auto-decrypts immediately once all 6 characters are entered',
    openCodePlaceholder: 'e.g. K7M-2P9',
    quickPickupPlaceholder: '6-char code to pick up…',
    lookupBtn: 'Retrieve Now',
    checkingBtn: 'Decrypting…',
    previewCardTitle: 'Encrypted Drop Ready to Claim',
    previewCardWarn:
      'Clicking reveal will consume 1 view on the server and decrypt locally in your browser.',
    passphraseCardTitle: 'Passphrase Required to Decrypt',
    passphraseCardWarn:
      'Mistyping the passphrase will NOT burn the secret (up to 5 tries) — it only burns once verified.',
    passphrasePromptLabel: 'Extra Passphrase Required',
    passphrasePromptPlaceholder: 'Enter the passphrase set by the sender',
    revealBurnBtn: 'Decrypt & Burn Now',
    revealOnceBtn: (n) => `Decrypt & Reveal (${n} left)`,
    decryptingBtn: 'Decrypting…',
    missingFragmentErr:
      'Missing decryption key (#k=...) in the URL fragment. Ask the sender for the complete link.',
    wrongPassErr:
      'Decryption failed — check the passphrase or complete URL fragment. (Note: if views were 1, the ciphertext was already burned.)',
    wrongPassRetryErr: (n) =>
      `Incorrect passphrase. The secret has NOT been burned (${n} attempt(s) remaining).`,
    wrongPassBurnedErr:
      'Too many incorrect passphrase attempts — the secret has been burned for safety.',
    notFoundErr: 'Drop not found, expired, or already burned.',
    retrieveAnotherBtn: 'Retrieve Another',
    switchCodeBtn: 'Try Another Code',
    revealedEyebrow: 'Decrypted Locally in Browser',
    revealedBurnedBadge: 'BURNED FROM SERVER',
    revealedRemainingBadge: (n) => `${n} VIEW(S) LEFT`,
    copyPlainBtn: 'Copy Text',
    downloadBtn: 'Save .txt',
    sendToAirlock: 'AI Airlock',
    sendToOmni: 'Inspect in Omni',
    cryptoUnavailableErr:
      'WebCrypto requires HTTPS or localhost to encrypt secrets locally.',
    emptyTextErr: 'Please enter some text or a secret first.',
    tooLargeErr: 'Content exceeds the 64 KB limit.',
    howEyebrow: 'Why It Is Safe',
    howTitle: 'Zero-Knowledge Architecture',
    howSteps: [
      {
        title: 'Key Never Leaves Your Browser',
        desc: 'In Burn Link mode, the 256-bit key stays after # in the URL fragment, which HTTP never sends to servers or proxy logs.',
      },
      {
        title: 'Pickup Code Never Sent in Plaintext',
        desc: 'In E2EE Pickup mode, the server only sees a SHA-256 lookup hash of your 6-char code and AES-GCM ciphertext.',
      },
      {
        title: 'Link-Preview Bot Safe, Manual Code Instant',
        desc: 'Opening a shared URL only peeks metadata so chat preview bots never burn it; typing a 6-char pickup code here decrypts directly in one step.',
      },
    ],
  },
  'zh-CN': {
    backCatalog: '返回工具目录',
    eyebrow: 'BurnDrop · 零知识阅后即焚密信 & 异步取件码剪贴板',
    title: 'BurnDrop — 阅后即焚加密密信与 6 位取件码剪贴板',
    subtitle:
      '安全发送 .env、数据库密码、API Key 或跨设备暂存长文本，绝不在微信/飞书/Slack 聊天记录里留明文。发送前在浏览器本地 AES-256-GCM 加密，密钥只留在 URL #片段 或 6 位取件码中，服务端全程看不见明文。',
    badgeE2ee: 'AES-256-GCM 端到端加密',
    badgeZeroLog: '服务端零明文',
    badgePreviewSafe: '防聊天预览误焚',
    tabBurn: '阅后即焚密信',
    tabPickup: '6 位取件码',
    tabOpen: '取件 / 解密',
    statLimitLabel: '单条上限',
    statLimitValue: '64 KB 文本',
    statCryptoLabel: '加密方式',
    statCryptoValue: 'AES-256-GCM',
    statServerLabel: '服务端可见',
    statServerValue: '仅密文与倒计时',
    burnPanelEyebrow: '模式 01 · 阅后即焚分享链接',
    burnPanelTitle: '把密码 / .env / 密钥封成一条阅后即焚链接',
    burnHint:
      '解密密钥只保存在 URL 的 #k=... 片段中，浏览器绝不会把它发给服务器；同时支持“先预览再点开焚毁”，微信/飞书/Telegram 链接预览爬虫不会误烧密信。',
    pickupPanelEyebrow: '模式 02 · 跨设备异步 6 位取件码',
    pickupPanelTitle: '无需两台设备同时在线，用 6 位取件码随时取走文本',
    pickupHint:
      '适合公共电脑/公司电脑不想登微信时暂存文本或代码。默认端到端加密，连 6 位取件码本身都不传明文给服务器；也可开启纯文本 curl 模式供服务器终端直取。',
    secretLabel: '密信 / .env / 密码 / 代码片段（上限 64 KB）',
    secretPlaceholder: '粘贴 API Key、数据库连接串、.env 配置、SSH 公钥或需要跨设备传输的文本…',
    titleLabel: '可选备注标题（同样加密）',
    titlePlaceholder: '例如：测试库密码 或 prod.env',
    ttlLabel: '自动销毁时间',
    ttlNames: {
      m5: '5 分钟后销毁',
      m10: '10 分钟后销毁',
      h1: '1 小时后销毁',
      h24: '24 小时后销毁',
    },
    readsLabel: '焚毁策略',
    readsOption: (n) => (n === 1 ? '仅看 1 次（阅后立即焚毁）' : `最多查看 ${n} 次`),
    passphraseLabel: '可选二次口令 / PIN 码',
    passphrasePlaceholder: '留空则仅凭链接或取件码即可解密',
    rawCurlToggle: '终端 curl 直取模式（明文暂存，最长 10 分钟 —— 方便 Linux 终端直接 curl 拉取）',
    rawCurlWarn:
      '注意：开启「终端 curl 直取模式」后，文本将以明文暂存最多 10 分钟以便无浏览器环境直接 curl 读取。高敏感密码请关闭此项使用默认端到端加密。',
    createBurnBtn: '本地加密并生成阅后即焚链接',
    createPickupBtn: '封存并生成 6 位取件码',
    creatingBtn: '正在本地加密…',
    resultEyebrow: '已安全封存',
    burnReadyTitle: '复制这条阅后即焚链接发给对方',
    pickupReadyTitle: '在另一台设备输入此 6 位取件码即可领取',
    copyLinkBtn: '复制分享链接',
    copyCodeBtn: '复制取件码',
    copyCurlBtn: '复制 curl 命令',
    copied: '已复制',
    destroyNowBtn: '立即撤回并销毁',
    destroyedNotice: '已从服务端彻底删除。',
    createAnotherBtn: '再写一条',
    shareQrLabel: '手机扫码直达',
    expiresIn: (m) => `约 ${m} 分钟后自动过期`,
    readsRemaining: (n) => `剩余可查看 ${n} 次`,
    zeroKnowledgeNote:
      '提示：服务端没有密钥，关闭本页后无法找回链接或取件码。',
    openEyebrow: '取件与本地解密',
    openTitle: '输入 6 位取件码，输满即自动解密',
    openCodeLabel: '6 位取件码（也支持直接粘贴密信链接）',
    openCodeHint: '输满 6 位自动取件解密，无需二次点击',
    openCodePlaceholder: '例如 K7M-2P9',
    quickPickupPlaceholder: '输 6 位取件码直取…',
    lookupBtn: '立即取件',
    checkingBtn: '正在取件解密…',
    previewCardTitle: '发现待领取的加密内容',
    previewCardWarn:
      '点击下方按钮才会正式消耗 1 次查看次数并在本地浏览器解密（打开链接预览不会触发焚毁）。',
    passphraseCardTitle: '需要输入二次口令解密',
    passphraseCardWarn:
      '口令输错不会误烧密文（最多可重试 5 次），口令验证通过后才会原子扣减次数。',
    passphrasePromptLabel: '发件人设置了二次口令',
    passphrasePromptPlaceholder: '输入发件人提供的口令 / PIN 后回车',
    revealBurnBtn: '立即解密并焚毁',
    revealOnceBtn: (n) => `立即解密查看（剩余 ${n} 次）`,
    decryptingBtn: '正在本地解密…',
    missingFragmentErr:
      '当前链接缺少 #k=... 解密密钥片段，请向发送者索要完整链接。',
    wrongPassErr:
      '解密失败：请检查二次口令或链接是否完整。（若原本仅限查看 1 次，服务端密文已按约定焚毁。）',
    wrongPassRetryErr: (n) => `口令错误，密文尚未焚毁，还可重试 ${n} 次。`,
    wrongPassBurnedErr: '口令连续输错已达上限，为安全起见密文已自动焚毁。',
    notFoundErr: '未找到对应内容，可能已过期、被撤回或已被阅后即焚。',
    retrieveAnotherBtn: '再取一条',
    switchCodeBtn: '换一个取件码',
    revealedEyebrow: '已在本地浏览器解密完成',
    revealedBurnedBadge: '服务端已焚毁',
    revealedRemainingBadge: (n) => `剩余 ${n} 次可看`,
    copyPlainBtn: '复制内容',
    downloadBtn: '保存为 .txt',
    sendToAirlock: '送去 AI 气闸舱',
    sendToOmni: '万能台解析',
    cryptoUnavailableErr: '本地 WebCrypto 加密需要 HTTPS 或 localhost 环境。',
    emptyTextErr: '请先输入需要加密发送的内容。',
    tooLargeErr: '内容超过 64 KB 限制，请精简后再发送。',
    howEyebrow: '安全原理',
    howTitle: '为什么服务端绝对看不见你的内容？',
    howSteps: [
      {
        title: '密钥只放在 # 片段里',
        desc: '阅后即焚链接的 256 位密钥位于 URL 的 #k=... 之后，按 HTTP 协议浏览器绝不会将其发给服务器或写入访问日志。',
      },
      {
        title: '取件码也不明文上传',
        desc: '端到端取件码模式下，6 位码在本地生成，服务端只收到它的 SHA-256 索引哈希与 AES-GCM 密文。',
      },
      {
        title: '链接防爬虫误烧，手输取件码一步直达',
        desc: '通过链接打开时只拉取元信息，防微信/飞书预览误焚；手动输入 6 位取件码则无需二次确认，输满即在本地完成解密。',
      },
    ],
  },
  ja: {
    backCatalog: 'ツール一覧へ戻る',
    eyebrow: 'BurnDrop · ゼロ知識 閲覧後焼却シークレット & 6桁受取クリップボード',
    title: 'BurnDrop — 閲覧後焼却リンク & 6桁コード一時クリップボード',
    subtitle:
      '.env・パスワード・API キーをチャット履歴に残さず安全に共有。送信前にブラウザ内で AES-256-GCM 暗号化され、鍵は URL の #フラグメント や 6桁コードにのみ存在しサーバーへ届きません。',
    badgeE2ee: 'AES-256-GCM E2EE',
    badgeZeroLog: 'サーバー平文ゼロ',
    badgePreviewSafe: 'プレビュー誤焼却防止',
    tabBurn: '焼却リンク',
    tabPickup: '6桁受取コード',
    tabOpen: '受取 / 復号',
    statLimitLabel: '上限サイズ',
    statLimitValue: '64 KB テキスト',
    statCryptoLabel: '暗号方式',
    statCryptoValue: 'AES-256-GCM',
    statServerLabel: 'サーバー保持',
    statServerValue: '暗号文のみ',
    burnPanelEyebrow: 'モード 01 · 閲覧後焼却リンク',
    burnPanelTitle: '秘密情報を自己消滅リンクに封印',
    burnHint:
      '復号鍵は URL の #k=... 以降にのみ含まれサーバーへ送信されません。チャットアプリの URL プレビューによる誤焼却も防止します。',
    pickupPanelEyebrow: 'モード 02 · 非同期 6桁受取クリップボード',
    pickupPanelTitle: '別端末で後から受け取れる 6桁コードを発行',
    pickupHint:
      '両端末が同時にオンラインである必要はありません。既定の E2EE モードでは 6桁コード自体も平文でサーバーへ送りません。',
    secretLabel: '秘密テキスト / .env / コード（最大 64 KB）',
    secretPlaceholder: 'API キー、DB 接続文字列、.env、または別端末へ渡したいテキストを貼り付け…',
    titleLabel: '任意ラベル（暗号化されます）',
    titlePlaceholder: '例: staging.env',
    ttlLabel: '自動期限切れ',
    ttlNames: {
      m5: '5分後',
      m10: '10分後',
      h1: '1時間後',
      h24: '24時間後',
    },
    readsLabel: '閲覧回数制限',
    readsOption: (n) => (n === 1 ? '1回のみ（閲覧後すぐ焼却）' : `最大 ${n} 回まで`),
    passphraseLabel: '任意の追加パスフレーズ / PIN',
    passphrasePlaceholder: '空欄ならリンク/コードのみで復号',
    rawCurlToggle: 'curl 平文モード（非暗号・最大10分 — SSH 端末から curl で直接取得可能）',
    rawCurlWarn:
      '注意: curl 平文モードでは端末から直接取得できるよう最大10分間平文で一時保存されます。機密パスワードには既定の E2EE モードをご利用ください。',
    createBurnBtn: 'ローカル暗号化して焼却リンクを作成',
    createPickupBtn: '封印して 6桁受取コードを発行',
    creatingBtn: 'ローカル暗号化中…',
    resultEyebrow: '封印完了',
    burnReadyTitle: 'この閲覧後焼却リンクを共有してください',
    pickupReadyTitle: '別端末でこの 6桁コードを入力してください',
    copyLinkBtn: 'リンクをコピー',
    copyCodeBtn: 'コードをコピー',
    copyCurlBtn: 'curl コマンドをコピー',
    copied: 'コピー済み',
    destroyNowBtn: '今すぐ取り消して削除',
    destroyedNotice: 'サーバーから完全に削除しました。',
    createAnotherBtn: '新しく作成',
    shareQrLabel: 'スマホでスキャン',
    expiresIn: (m) => `約 ${m} 分後に期限切れ`,
    readsRemaining: (n) => `残り ${n} 回`,
    zeroKnowledgeNote: '鍵はサーバーにないため、このタブを閉じると復元できません。',
    openEyebrow: '受取とローカル復号',
    openTitle: '6桁受取コードを入力すると自動で復号します',
    openCodeLabel: '6桁受取コード（共有リンクの貼付にも対応）',
    openCodeHint: '6文字入力するとワンステップで自動受取・復号します',
    openCodePlaceholder: '例: K7M-2P9',
    quickPickupPlaceholder: '6桁コードで即受取…',
    lookupBtn: '今すぐ受け取る',
    checkingBtn: '受取・復号中…',
    previewCardTitle: '暗号化ドロップの受取準備完了',
    previewCardWarn: '下のボタンを押すとサーバーの閲覧回数を1消費し、ブラウザ内で復号します。',
    passphraseCardTitle: '復号には追加パスフレーズが必要です',
    passphraseCardWarn:
      'パスフレーズを誤入力しても即焼却されません（最大5回まで再試行可能）。一致時のみ焼却します。',
    passphrasePromptLabel: '追加パスフレーズが必要です',
    passphrasePromptPlaceholder: '送信者から共有されたパスフレーズを入力',
    revealBurnBtn: '復号して今すぐ焼却',
    revealOnceBtn: (n) => `復号して表示（残り ${n} 回）`,
    decryptingBtn: 'ローカル復号中…',
    missingFragmentErr: 'URL に #k=... 復号鍵フラグメントがありません。完全なリンクを確認してください。',
    wrongPassErr: '復号に失敗しました。パスフレーズまたは完全な URL を確認してください。',
    wrongPassRetryErr: (n) =>
      `パスフレーズが違います。暗号文は未焼却です（残り ${n} 回試行可能）。`,
    wrongPassBurnedErr:
      'パスフレーズの誤入力が上限に達したため、安全のため暗号文を焼却しました。',
    notFoundErr: '該当データが見つかりません。期限切れまたは焼却済みの可能性があります。',
    retrieveAnotherBtn: '別のデータを受け取る',
    switchCodeBtn: '別のコードを入力',
    revealedEyebrow: 'ブラウザ内で復号完了',
    revealedBurnedBadge: 'サーバーから焼却済み',
    revealedRemainingBadge: (n) => `残り ${n} 回`,
    copyPlainBtn: 'コピー',
    downloadBtn: '.txt 保存',
    sendToAirlock: 'AI エアロックへ',
    sendToOmni: 'オムニ解析へ',
    cryptoUnavailableErr: 'ローカル暗号化には HTTPS または localhost が必要です。',
    emptyTextErr: 'テキストまたは秘密情報を入力してください。',
    tooLargeErr: '64 KB の上限を超えています。',
    howEyebrow: 'セキュリティ設計',
    howTitle: 'ゼロ知識の仕組み',
    howSteps: [
      {
        title: '鍵は # フラグメント内のみ',
        desc: '256bit 復号鍵は URL の #k=... 以降にのみ置かれ、HTTP 仕様上サーバーやログには送信されません。',
      },
      {
        title: '6桁コードも平文非送信',
        desc: 'E2EE 受取モードではコードの SHA-256 ハッシュと AES-GCM 暗号文のみをサーバーが一時保持します。',
      },
      {
        title: 'リンク誤焼却防止と手入力ワンステップ受取',
        desc: '共有URLを開いただけではプレビューボット対策としてメタ情報のみ取得し、6桁コードを手入力した場合は確認なしで即復号します。',
      },
    ],
  },
}

function parseKeyFromHash(): string {
  if (typeof window === 'undefined') return ''
  const rawHash = window.location.hash.replace(/^#/, '')
  if (!rawHash) return ''
  const params = new URLSearchParams(rawHash)
  return params.get('k')?.trim() ?? ''
}

export function BurnDropView({
  initialId,
  initialCode,
}: {
  initialId?: string
  initialCode?: string
}) {
  const navigate = useNavigate()
  const copy = useLocalizedCopy(DROP_COPY)

  const [tab, setTab] = useState<DropTab>(() =>
    initialId || initialCode ? 'open' : 'burn',
  )

  // Compose state
  const [secretText, setSecretText] = useState('')
  const [labelText, setLabelText] = useState('')
  const [ttlMs, setTtlMs] = useState(String(60 * 60 * 1000))
  const [maxReads, setMaxReads] = useState(1)
  const [passphrase, setPassphrase] = useState('')
  const [rawCurlMode, setRawCurlMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [composeError, setComposeError] = useState<string | null>(null)

  // Created results
  const [createdBurn, setCreatedBurn] = useState<CreatedBurnState | null>(null)
  const [createdPickup, setCreatedPickup] = useState<CreatedPickupState | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [destroyed, setDestroyed] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Open / Retrieve state
  const [lookupCodeInput, setLookupCodeInput] = useState(
    initialCode ? formatPickupCode(initialCode) : '',
  )
  const [quickCodeInput, setQuickCodeInput] = useState('')
  const [openPassphrase, setOpenPassphrase] = useState('')
  const [peekMeta, setPeekMeta] = useState<PeekedDropMeta | null>(null)
  const [revealed, setRevealed] = useState<RevealedResult | null>(null)
  const [openBusy, setOpenBusy] = useState(false)
  const [openError, setOpenError] = useState<string | null>(null)

  const codeInputRef = useRef<HTMLInputElement | null>(null)
  const passphraseInputRef = useRef<HTMLInputElement | null>(null)
  const lastAutoTriggeredCodeRef = useRef<string>('')
  const openRequestSeqRef = useRef(0)

  // Support relayed text from Omni / Workbench / HookBin
  useRelayedText('drop', (text) => {
    setSecretText(text)
    setTab('burn')
    setCreatedBurn(null)
    setCreatedPickup(null)
  })

  // Clamp TTL when toggling rawCurlMode
  useEffect(() => {
    if (rawCurlMode && Number(ttlMs) > 10 * 60 * 1000) {
      setTtlMs(String(10 * 60 * 1000))
    }
  }, [rawCurlMode, ttlMs])

  // Generate QR for created burn link or pickup link
  useEffect(() => {
    const url = createdBurn?.shareUrl ?? createdPickup?.shareUrl
    if (!url || destroyed) {
      setQrDataUrl(null)
      return
    }
    let cancelled = false
    void QRCode.toDataURL(url, {
      margin: 1,
      width: 220,
      color: { dark: '#111111', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [createdBurn?.shareUrl, createdPickup?.shareUrl, destroyed])

  const handleCopy = useCallback(async (val: string, key: string) => {
    if (!val) return
    try {
      await navigator.clipboard.writeText(val)
      trackToolOutput('copy')
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
    } catch {
      // ignore
    }
  }, [])

  // Auto-focus pickup code input when switching to Open tab, or passphrase input when required
  useEffect(() => {
    if (tab !== 'open') return
    if (peekMeta?.hasPassphrase) {
      window.setTimeout(() => passphraseInputRef.current?.focus(), 0)
    } else if (!peekMeta && !revealed) {
      window.setTimeout(() => codeInputRef.current?.focus(), 0)
    }
  }, [tab, peekMeta, revealed])

  const claimAndDecrypt = useCallback(
    async (meta: PeekedDropMeta, passInput: string, seq?: number): Promise<boolean> => {
      const isStale = () => seq !== undefined && seq !== openRequestSeqRef.current
      const keyFrag = meta.keyFragment || parseKeyFromHash()

      if (meta.kind === 'burn') {
        if (!keyFrag) {
          if (!isStale()) setOpenError(copy.missingFragmentErr)
          return false
        }
        if (!isWebCryptoAvailable()) {
          if (!isStale()) setOpenError(copy.cryptoUnavailableErr)
          return false
        }
      }

      if (meta.kind === 'pickup' && !isWebCryptoAvailable()) {
        if (!isStale()) setOpenError(copy.cryptoUnavailableErr)
        return false
      }

      let passVerifier: string | undefined
      if (meta.hasPassphrase && meta.hasPassVerifier && meta.salt) {
        if (meta.kind === 'burn') {
          passVerifier = await deriveBurnPassVerifier({
            keyFragment: keyFrag,
            salt: meta.salt,
            passphrase: passInput,
          })
        } else if (meta.kind === 'pickup') {
          passVerifier = await derivePickupPassVerifier({
            code: meta.pickupCode ?? lookupCodeInput,
            salt: meta.salt,
            passphrase: passInput,
          })
        }
      }

      const res = await fetch('/api/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'claim',
          id: meta.id,
          passVerifier,
        }),
      })
      if (isStale()) return false

      if (res.status === 403) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string
          remainingAttempts?: number
          burned?: boolean
        }
        if (errData.error === 'WRONG_PASSPHRASE') {
          if (errData.burned || Number(errData.remainingAttempts ?? 0) <= 0) {
            setOpenError(copy.wrongPassBurnedErr)
            setPeekMeta(null)
          } else {
            const left = Number(errData.remainingAttempts ?? 1)
            setOpenError(copy.wrongPassRetryErr(left))
            setOpenPassphrase('')
            setPeekMeta((prev) =>
              prev ? { ...prev, remainingPassAttempts: left } : null,
            )
            window.setTimeout(() => passphraseInputRef.current?.focus(), 0)
          }
          return false
        }
      }

      if (!res.ok) {
        setOpenError(copy.notFoundErr)
        setPeekMeta(null)
        return false
      }

      const data = (await res.json()) as {
        kind: 'burn' | 'pickup' | 'raw'
        ciphertext: string
        iv: string
        salt?: string | null
        burned: boolean
        remainingReads: number
      }
      if (isStale()) return false

      if (data.kind === 'raw') {
        setRevealed({
          text: data.ciphertext,
          burned: data.burned,
          remainingReads: data.remainingReads,
          kind: 'raw',
        })
        setPeekMeta(null)
        trackToolOutput('complete', 'drop')
        return true
      }

      try {
        if (data.kind === 'burn') {
          const envelope = await decryptBurnSecret({
            ciphertext: data.ciphertext,
            iv: data.iv,
            keyFragment: keyFrag,
            salt: data.salt,
            passphrase: passInput,
          })
          if (isStale()) return false
          setRevealed({
            text: envelope.text,
            label: envelope.label,
            burned: data.burned,
            remainingReads: data.remainingReads,
            kind: 'burn',
          })
        } else {
          const envelope = await decryptPickupSecret({
            code: meta.pickupCode ?? lookupCodeInput,
            ciphertext: data.ciphertext,
            iv: data.iv,
            salt: data.salt ?? '',
            passphrase: passInput,
          })
          if (isStale()) return false
          setRevealed({
            text: envelope.text,
            label: envelope.label,
            burned: data.burned,
            remainingReads: data.remainingReads,
            kind: 'pickup',
          })
        }
        setPeekMeta(null)
        setOpenPassphrase('')
        trackToolOutput('complete', 'drop')
        return true
      } catch {
        if (isStale()) return false
        setOpenError(copy.wrongPassErr)
        if (data.burned) {
          setPeekMeta(null)
        } else {
          setPeekMeta((prev) =>
            prev ? { ...prev, remainingReads: data.remainingReads } : null,
          )
        }
        return false
      }
    },
    [
      copy.cryptoUnavailableErr,
      copy.missingFragmentErr,
      copy.notFoundErr,
      copy.wrongPassBurnedErr,
      copy.wrongPassErr,
      copy.wrongPassRetryErr,
      lookupCodeInput,
    ],
  )

  const peekDropById = useCallback(
    async (id: string, pickupCode?: string, keyFragment?: string) => {
      const seq = ++openRequestSeqRef.current
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      try {
        const res = await fetch(`/api/drop?id=${encodeURIComponent(id)}`)
        if (seq !== openRequestSeqRef.current) return
        if (!res.ok) {
          setOpenError(copy.notFoundErr)
          return
        }
        const data = (await res.json()) as PeekedDropMeta
        if (seq !== openRequestSeqRef.current) return
        setPeekMeta({ ...data, pickupCode, keyFragment })
      } catch {
        if (seq === openRequestSeqRef.current) setOpenError(copy.notFoundErr)
      } finally {
        if (seq === openRequestSeqRef.current) setOpenBusy(false)
      }
    },
    [copy.notFoundErr],
  )

  const fetchPickupMeta = useCallback(async (clean: string): Promise<PeekedDropMeta | null> => {
    // First try zero-knowledge E2EE lookup hash
    if (isWebCryptoAvailable()) {
      const e2eeId = await derivePickupLookupId(clean)
      const res = await fetch(`/api/drop?id=${encodeURIComponent(e2eeId)}`)
      if (res.ok) {
        const data = (await res.json()) as PeekedDropMeta
        return { ...data, pickupCode: clean }
      }
    }
    // Fallback: check opt-in raw curl drop
    const rawRes = await fetch(`/api/drop?id=${encodeURIComponent(`raw_${clean}`)}`)
    if (rawRes.ok) {
      const data = (await rawRes.json()) as PeekedDropMeta
      return { ...data, pickupCode: clean }
    }
    return null
  }, [])

  // URL arrival (?code=...) stays peek-only to protect against link preview bots / accidental taps
  const peekPickupCode = useCallback(
    async (rawCode: string) => {
      const clean = normalizePickupCode(rawCode)
      if (clean.length < 6) {
        setOpenError(copy.notFoundErr)
        return
      }
      const seq = ++openRequestSeqRef.current
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      try {
        const meta = await fetchPickupMeta(clean)
        if (seq !== openRequestSeqRef.current) return
        if (!meta) {
          setOpenError(copy.notFoundErr)
          return
        }
        setPeekMeta(meta)
      } catch {
        if (seq === openRequestSeqRef.current) setOpenError(copy.notFoundErr)
      } finally {
        if (seq === openRequestSeqRef.current) setOpenBusy(false)
      }
    },
    [copy.notFoundErr, fetchPickupMeta],
  )

  // Manual 6-char pickup code input -> 1-step instant decrypt (only pauses if extra passphrase is set)
  const retrievePickupCodeDirect = useCallback(
    async (rawCode: string) => {
      const clean = normalizePickupCode(rawCode)
      if (clean.length < 6) {
        setOpenError(copy.notFoundErr)
        return
      }
      const seq = ++openRequestSeqRef.current
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      try {
        const meta = await fetchPickupMeta(clean)
        if (seq !== openRequestSeqRef.current) return
        if (!meta) {
          setOpenError(copy.notFoundErr)
          return
        }
        if (meta.hasPassphrase) {
          setPeekMeta(meta)
          return
        }
        await claimAndDecrypt(meta, '', seq)
      } catch {
        if (seq === openRequestSeqRef.current) setOpenError(copy.notFoundErr)
      } finally {
        if (seq === openRequestSeqRef.current) setOpenBusy(false)
      }
    },
    [claimAndDecrypt, copy.notFoundErr, fetchPickupMeta],
  )

  const handleResetOpen = useCallback(() => {
    openRequestSeqRef.current++
    lastAutoTriggeredCodeRef.current = ''
    setLookupCodeInput('')
    setOpenPassphrase('')
    setPeekMeta(null)
    setRevealed(null)
    setOpenError(null)
    setOpenBusy(false)
    if (
      typeof window !== 'undefined' &&
      (window.location.search || window.location.hash)
    ) {
      void navigate({ to: '/drop', replace: true })
    }
    window.setTimeout(() => codeInputRef.current?.focus(), 0)
  }, [navigate])

  const handlePickupInputChange = useCallback(
    (rawValue: string, options?: { fromQuickBar?: boolean }) => {
      const parsedLink = parseDropPasteInput(rawValue)
      if (parsedLink) {
        setQuickCodeInput('')
        setTab('open')
        if (parsedLink.type === 'pickup') {
          setLookupCodeInput(formatPickupCode(parsedLink.code))
          lastAutoTriggeredCodeRef.current = parsedLink.code
          void retrievePickupCodeDirect(parsedLink.code)
        } else {
          setLookupCodeInput('')
          lastAutoTriggeredCodeRef.current = ''
          void peekDropById(parsedLink.id, undefined, parsedLink.keyFragment)
        }
        return
      }

      const clean = normalizePickupCode(rawValue)
      const formatted = formatPickupCode(clean)

      if (options?.fromQuickBar) {
        setQuickCodeInput(formatted)
        if (clean.length === 6) {
          setQuickCodeInput('')
          setTab('open')
          setLookupCodeInput(formatted)
          lastAutoTriggeredCodeRef.current = clean
          void retrievePickupCodeDirect(clean)
        }
        return
      }

      setLookupCodeInput(formatted)
      if (clean.length < 6) {
        lastAutoTriggeredCodeRef.current = ''
        setOpenError(null)
      } else if (clean.length === 6 && lastAutoTriggeredCodeRef.current !== clean) {
        lastAutoTriggeredCodeRef.current = clean
        void retrievePickupCodeDirect(clean)
      }
    },
    [peekDropById, retrievePickupCodeDirect],
  )

  // Auto-peek when arriving with ?id=... or ?code=...
  useEffect(() => {
    if (initialId) {
      setTab('open')
      void peekDropById(initialId)
    } else if (initialCode) {
      setTab('open')
      setLookupCodeInput(formatPickupCode(initialCode))
      lastAutoTriggeredCodeRef.current = normalizePickupCode(initialCode)
      void peekPickupCode(initialCode)
    }
  }, [initialId, initialCode, peekDropById, peekPickupCode])

  const handleCreateBurn = async () => {
    setComposeError(null)
    if (!secretText.trim()) {
      setComposeError(copy.emptyTextErr)
      return
    }
    const byteLen = new TextEncoder().encode(secretText).byteLength
    if (byteLen > 64 * 1024) {
      setComposeError(copy.tooLargeErr)
      return
    }
    if (!isWebCryptoAvailable()) {
      setComposeError(copy.cryptoUnavailableErr)
      return
    }

    setBusy(true)
    setDestroyed(false)
    try {
      const sealed = await encryptBurnSecret({
        text: secretText,
        label: labelText,
        passphrase,
      })
      const res = await fetch('/api/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          kind: 'burn',
          ciphertext: sealed.ciphertext,
          iv: sealed.iv,
          salt: sealed.salt,
          passVerifier: sealed.passVerifier,
          hasPassphrase: sealed.hasPassphrase,
          sizeBytes: sealed.sizeBytes,
          maxReads,
          ttlMs: Number(ttlMs),
        }),
      })
      const data = (await res.json()) as {
        id?: string
        deleteToken?: string
        maxReads?: number
        expiresAt?: number
        error?: string
      }
      if (!res.ok || !data.id || !data.deleteToken) {
        setComposeError(data.error || 'Failed to create secret link')
        return
      }
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'
      const shareUrl = `${origin}/drop?id=${encodeURIComponent(data.id)}#k=${sealed.keyFragment}`
      setCreatedBurn({
        id: data.id,
        shareUrl,
        deleteToken: data.deleteToken,
        maxReads: data.maxReads ?? maxReads,
        expiresAt: data.expiresAt ?? Date.now() + Number(ttlMs),
        hasPassphrase: sealed.hasPassphrase,
      })
      setSecretText('')
      setPassphrase('')
      trackToolOutput('complete', 'drop')
    } catch {
      setComposeError('Failed to encrypt or store secret.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreatePickup = async () => {
    setComposeError(null)
    if (!secretText.trim()) {
      setComposeError(copy.emptyTextErr)
      return
    }
    const byteLen = new TextEncoder().encode(secretText).byteLength
    if (byteLen > 64 * 1024) {
      setComposeError(copy.tooLargeErr)
      return
    }

    setBusy(true)
    setDestroyed(false)
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'
      if (rawCurlMode) {
        const res = await fetch('/api/drop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create',
            kind: 'raw',
            text: secretText,
            maxReads,
            ttlMs: Math.min(Number(ttlMs), 10 * 60 * 1000),
          }),
        })
        const data = (await res.json()) as {
          id?: string
          code?: string
          deleteToken?: string
          maxReads?: number
          expiresAt?: number
          error?: string
        }
        if (!res.ok || !data.id || !data.code || !data.deleteToken) {
          setComposeError(data.error || 'Failed to create pickup drop')
          return
        }
        setCreatedPickup({
          id: data.id,
          code: data.code,
          mode: 'raw',
          shareUrl: `${origin}/drop?code=${data.code}`,
          curlCmd: `curl -s "${origin}/api/drop?raw=${data.code}"`,
          deleteToken: data.deleteToken,
          maxReads: data.maxReads ?? maxReads,
          expiresAt: data.expiresAt ?? Date.now() + Math.min(Number(ttlMs), 10 * 60 * 1000),
          hasPassphrase: false,
        })
        setSecretText('')
        trackToolOutput('complete', 'drop')
        return
      }

      if (!isWebCryptoAvailable()) {
        setComposeError(copy.cryptoUnavailableErr)
        return
      }

      // Retry automatically in the extremely rare case of 6-char hash collision
      for (let attempt = 0; attempt < 4; attempt++) {
        const code = generatePickupCode()
        const sealed = await encryptPickupSecret({
          code,
          text: secretText,
          label: labelText,
          passphrase,
        })
        const res = await fetch('/api/drop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create',
            kind: 'pickup',
            lookupId: sealed.lookupId,
            ciphertext: sealed.ciphertext,
            iv: sealed.iv,
            salt: sealed.salt,
            passVerifier: sealed.passVerifier,
            hasPassphrase: sealed.hasPassphrase,
            sizeBytes: sealed.sizeBytes,
            maxReads,
            ttlMs: Number(ttlMs),
          }),
        })
        if (res.status === 409) continue
        const data = (await res.json()) as {
          id?: string
          deleteToken?: string
          maxReads?: number
          expiresAt?: number
          error?: string
        }
        if (!res.ok || !data.id || !data.deleteToken) {
          setComposeError(data.error || 'Failed to create pickup code')
          return
        }
        setCreatedPickup({
          id: data.id,
          code,
          mode: 'pickup',
          shareUrl: `${origin}/drop?code=${code}`,
          curlCmd: null,
          deleteToken: data.deleteToken,
          maxReads: data.maxReads ?? maxReads,
          expiresAt: data.expiresAt ?? Date.now() + Number(ttlMs),
          hasPassphrase: sealed.hasPassphrase,
        })
        setSecretText('')
        setPassphrase('')
        trackToolOutput('complete', 'drop')
        return
      }
      setComposeError('Failed to allocate unique pickup code, please retry.')
    } catch {
      setComposeError('Failed to seal pickup clipboard.')
    } finally {
      setBusy(false)
    }
  }

  const handleDestroyCreated = async (id: string, deleteToken: string) => {
    try {
      await fetch('/api/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id, deleteToken }),
      })
      setDestroyed(true)
    } catch {
      // ignore
    }
  }

  const handleRevealClaim = async () => {
    if (!peekMeta) return
    setOpenError(null)
    setOpenBusy(true)
    try {
      await claimAndDecrypt(peekMeta, openPassphrase)
    } catch {
      setOpenError(copy.notFoundErr)
    } finally {
      setOpenBusy(false)
    }
  }

  const handleDownloadRevealed = () => {
    if (!revealed) return
    const safeName = (revealed.label || 'burndrop-secret')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 48)
    const fileName = safeName.includes('.') ? safeName : `${safeName}.txt`
    const blob = new Blob([revealed.text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const secretByteCount = new TextEncoder().encode(secretText).byteLength
  const ttlOptions = tab === 'pickup' && rawCurlMode ? TTL_OPTIONS_RAW : TTL_OPTIONS_E2EE

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{copy.backCatalog}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <ToolBadge tone="accent">
            <Lock className="h-3 w-3" />
            <span>{copy.badgeE2ee}</span>
          </ToolBadge>
          <ToolBadge tone="success">
            <ShieldCheck className="h-3 w-3" />
            <span>{copy.badgeZeroLog}</span>
          </ToolBadge>
          <ToolBadge tone="neutral">
            <Flame className="h-3 w-3" />
            <span>{copy.badgePreviewSafe}</span>
          </ToolBadge>
        </div>
      </div>

      {/* Hero */}
      <header className="space-y-2.5">
        <div className="pt-mono text-xs font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
          {copy.eyebrow}
        </div>
        <h1 className="pt-display text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
          {copy.title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
          {copy.subtitle}
        </p>
      </header>

      {/* Stat Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label={copy.statLimitLabel} value={copy.statLimitValue} />
        <StatTile label={copy.statCryptoLabel} value={copy.statCryptoValue} />
        <StatTile label={copy.statServerLabel} value={copy.statServerValue} />
      </div>

      {/* Mode Tabs + Inline Quick Pickup */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2">
          <ToolButton
            variant={tab === 'burn' ? 'primary' : 'secondary'}
            onClick={() => {
              setTab('burn')
              setComposeError(null)
            }}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>{copy.tabBurn}</span>
          </ToolButton>
          <ToolButton
            variant={tab === 'pickup' ? 'primary' : 'secondary'}
            onClick={() => {
              setTab('pickup')
              setComposeError(null)
            }}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{copy.tabPickup}</span>
          </ToolButton>
          <ToolButton
            variant={tab === 'open' ? 'primary' : 'secondary'}
            onClick={() => {
              if (quickCodeInput) {
                setLookupCodeInput(quickCodeInput)
                setQuickCodeInput('')
              }
              setTab('open')
              setOpenError(null)
            }}
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>{copy.tabOpen}</span>
          </ToolButton>
        </div>

        {tab !== 'open' && (
          <div className="relative w-full sm:w-56">
            <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
            <ToolInput
              value={quickCodeInput}
              onChange={(e) =>
                handlePickupInputChange(e.target.value, { fromQuickBar: true })
              }
              placeholder={copy.quickPickupPlaceholder}
              aria-label={copy.quickPickupPlaceholder}
              className="w-full py-1.5 pl-8 pr-3 pt-mono text-xs font-semibold tracking-[0.14em]"
            />
          </div>
        )}
      </div>

      {/* Mode 1 & 2: Compose / Created */}
      {(tab === 'burn' || tab === 'pickup') && (
        <>
          {((tab === 'burn' && createdBurn) || (tab === 'pickup' && createdPickup)) ? (
            <ToolPanel
              eyebrow={copy.resultEyebrow}
              title={tab === 'burn' ? copy.burnReadyTitle : copy.pickupReadyTitle}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCreatedBurn(null)
                    setCreatedPickup(null)
                    setDestroyed(false)
                    setComposeError(null)
                  }}
                >
                  <span>{copy.createAnotherBtn}</span>
                </ToolButton>
              }
            >
              {destroyed ? (
                <div
                  className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-4 pt-mono text-xs font-semibold text-[var(--pt-success)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Check className="h-4 w-4" />
                  <span>{copy.destroyedNotice}</span>
                </div>
              ) : tab === 'burn' && createdBurn ? (
                <div className="grid gap-5 md:grid-cols-[1fr_auto]">
                  <div className="space-y-4">
                    <div
                      className="break-all border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] p-3.5 pt-mono text-xs font-semibold text-[var(--pt-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {createdBurn.shareUrl}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ToolButton
                        variant="primary"
                        onClick={() => void handleCopy(createdBurn.shareUrl, 'burn-url')}
                      >
                        {copiedKey === 'burn-url' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedKey === 'burn-url' ? copy.copied : copy.copyLinkBtn}
                        </span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        onClick={() =>
                          void handleDestroyCreated(createdBurn.id, createdBurn.deleteToken)
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{copy.destroyNowBtn}</span>
                      </ToolButton>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ToolBadge tone="accent">
                        {copy.readsRemaining(createdBurn.maxReads)}
                      </ToolBadge>
                      <ToolBadge tone="neutral">
                        {copy.expiresIn(
                          Math.max(1, Math.round((createdBurn.expiresAt - Date.now()) / 60000)),
                        )}
                      </ToolBadge>
                      {createdBurn.hasPassphrase && (
                        <ToolBadge tone="success">
                          <Lock className="h-3 w-3" />
                          <span>PIN</span>
                        </ToolBadge>
                      )}
                    </div>
                    <p className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.zeroKnowledgeNote}
                    </p>
                  </div>
                  {qrDataUrl && (
                    <div className="flex flex-col items-center gap-2">
                      <img
                        src={qrDataUrl}
                        alt={copy.shareQrLabel}
                        className="h-40 w-40 border border-[var(--pt-border)] bg-white p-2"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      />
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {copy.shareQrLabel}
                      </span>
                    </div>
                  )}
                </div>
              ) : createdPickup ? (
                <div className="grid gap-5 md:grid-cols-[1fr_auto]">
                  <div className="space-y-4">
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-5 py-4"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <span className="pt-mono text-3xl font-extrabold tracking-[0.22em] text-[var(--pt-accent)]">
                        {formatPickupCode(createdPickup.code)}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <ToolButton
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            void handleCopy(formatPickupCode(createdPickup.code), 'pickup-code')
                          }
                        >
                          {copiedKey === 'pickup-code' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedKey === 'pickup-code' ? copy.copied : copy.copyCodeBtn}
                          </span>
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            void handleCopy(createdPickup.shareUrl, 'pickup-link')
                          }
                        >
                          {copiedKey === 'pickup-link' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedKey === 'pickup-link' ? copy.copied : copy.copyLinkBtn}
                          </span>
                        </ToolButton>
                      </div>
                    </div>

                    {createdPickup.curlCmd && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="pt-label flex items-center gap-1.5">
                            <Terminal className="h-3 w-3" />
                            <span>Terminal curl</span>
                          </span>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void handleCopy(createdPickup.curlCmd ?? '', 'pickup-curl')
                            }
                          >
                            {copiedKey === 'pickup-curl' ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {copiedKey === 'pickup-curl' ? copy.copied : copy.copyCurlBtn}
                            </span>
                          </ToolButton>
                        </div>
                        <pre
                          className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2.5 pt-mono text-xs text-[var(--pt-ink)]"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {createdPickup.curlCmd}
                        </pre>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <ToolBadge tone={createdPickup.mode === 'raw' ? 'neutral' : 'success'}>
                        {createdPickup.mode === 'raw' ? 'PLAIN CURL' : copy.badgeE2ee}
                      </ToolBadge>
                      <ToolBadge tone="accent">
                        {copy.readsRemaining(createdPickup.maxReads)}
                      </ToolBadge>
                      <ToolBadge tone="neutral">
                        {copy.expiresIn(
                          Math.max(1, Math.round((createdPickup.expiresAt - Date.now()) / 60000)),
                        )}
                      </ToolBadge>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          void handleDestroyCreated(createdPickup.id, createdPickup.deleteToken)
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{copy.destroyNowBtn}</span>
                      </ToolButton>
                    </div>
                  </div>
                  {qrDataUrl && (
                    <div className="flex flex-col items-center gap-2">
                      <img
                        src={qrDataUrl}
                        alt={copy.shareQrLabel}
                        className="h-40 w-40 border border-[var(--pt-border)] bg-white p-2"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      />
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {copy.shareQrLabel}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
            </ToolPanel>
          ) : (
            <ToolPanel
              eyebrow={tab === 'burn' ? copy.burnPanelEyebrow : copy.pickupPanelEyebrow}
              title={tab === 'burn' ? copy.burnPanelTitle : copy.pickupPanelTitle}
            >
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {tab === 'burn' ? copy.burnHint : copy.pickupHint}
                </p>

                <ToolField
                  label={copy.secretLabel}
                  hint={`${formatBytes(secretByteCount)} / 64 KB`}
                >
                  <ToolTextarea
                    rows={7}
                    value={secretText}
                    onChange={(e) => setSecretText(e.target.value)}
                    placeholder={copy.secretPlaceholder}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <ToolField label={copy.ttlLabel}>
                    <ToolSelect value={ttlMs} onChange={(e) => setTtlMs(e.target.value)}>
                      {ttlOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {copy.ttlNames[opt.key]}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.readsLabel}>
                    <ToolSelect
                      value={String(maxReads)}
                      onChange={(e) => setMaxReads(Number(e.target.value))}
                    >
                      {READ_OPTIONS.map((n) => (
                        <option key={n} value={String(n)}>
                          {copy.readsOption(n)}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  {!(tab === 'pickup' && rawCurlMode) && (
                    <>
                      <ToolField label={copy.titleLabel}>
                        <ToolInput
                          value={labelText}
                          onChange={(e) => setLabelText(e.target.value)}
                          placeholder={copy.titlePlaceholder}
                          maxLength={80}
                        />
                      </ToolField>
                      <ToolField label={copy.passphraseLabel}>
                        <ToolInput
                          type="password"
                          value={passphrase}
                          onChange={(e) => setPassphrase(e.target.value)}
                          placeholder={copy.passphrasePlaceholder}
                          autoComplete="new-password"
                        />
                      </ToolField>
                    </>
                  )}
                </div>

                {tab === 'pickup' && (
                  <div className="space-y-2">
                    <ToolToggle
                      checked={rawCurlMode}
                      onChange={setRawCurlMode}
                      label={copy.rawCurlToggle}
                    />
                    {rawCurlMode && (
                      <p
                        className="border border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-soft)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {copy.rawCurlWarn}
                      </p>
                    )}
                  </div>
                )}

                {composeError && (
                  <div
                    className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {composeError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <ToolButton
                    variant="primary"
                    disabled={busy || !secretText.trim()}
                    onClick={() =>
                      void (tab === 'burn' ? handleCreateBurn() : handleCreatePickup())
                    }
                  >
                    {tab === 'burn' ? (
                      <Flame className="h-4 w-4" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                    <span>
                      {busy
                        ? copy.creatingBtn
                        : tab === 'burn'
                          ? copy.createBurnBtn
                          : copy.createPickupBtn}
                    </span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          )}
        </>
      )}

      {/* Mode 3: Open / Retrieve */}
      {tab === 'open' && (
        <div className="space-y-5">
          {!peekMeta && !revealed && (
            <ToolPanel eyebrow={copy.openEyebrow} title={copy.openTitle}>
              <form
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault()
                  const clean = normalizePickupCode(lookupCodeInput)
                  if (clean.length === 6) {
                    lastAutoTriggeredCodeRef.current = clean
                    void retrievePickupCodeDirect(clean)
                  }
                }}
              >
                <ToolField
                  label={copy.openCodeLabel}
                  hint={copy.openCodeHint}
                  className="flex-1"
                >
                  <ToolInput
                    ref={codeInputRef}
                    value={lookupCodeInput}
                    onChange={(e) => handlePickupInputChange(e.target.value)}
                    placeholder={copy.openCodePlaceholder}
                    className="pt-mono text-base font-bold tracking-[0.2em] uppercase"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </ToolField>
                <ToolButton
                  type="submit"
                  variant="primary"
                  disabled={openBusy || normalizePickupCode(lookupCodeInput).length < 6}
                >
                  <Unlock className="h-4 w-4" />
                  <span>{openBusy ? copy.checkingBtn : copy.lookupBtn}</span>
                </ToolButton>
              </form>
              {openError && (
                <div
                  className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {openError}
                </div>
              )}
            </ToolPanel>
          )}

          {peekMeta && (
            <ToolPanel
              eyebrow={copy.openEyebrow}
              title={
                peekMeta.hasPassphrase ? copy.passphraseCardTitle : copy.previewCardTitle
              }
              actions={
                <ToolButton variant="ghost" size="sm" onClick={handleResetOpen}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.switchCodeBtn}</span>
                </ToolButton>
              }
            >
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!openBusy && (!peekMeta.hasPassphrase || openPassphrase.trim())) {
                    void handleRevealClaim()
                  }
                }}
              >
                <div className="flex flex-wrap gap-2">
                  <ToolBadge tone="accent">
                    {copy.readsRemaining(peekMeta.remainingReads)}
                  </ToolBadge>
                  <ToolBadge tone="neutral">
                    {formatBytes(peekMeta.sizeBytes)}
                  </ToolBadge>
                  <ToolBadge tone="neutral">
                    {copy.expiresIn(
                      Math.max(1, Math.round((peekMeta.expiresAt - Date.now()) / 60000)),
                    )}
                  </ToolBadge>
                </div>

                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {peekMeta.hasPassphrase && peekMeta.hasPassVerifier
                    ? copy.passphraseCardWarn
                    : copy.previewCardWarn}
                </p>

                {peekMeta.hasPassphrase && (
                  <ToolField label={copy.passphrasePromptLabel}>
                    <ToolInput
                      ref={passphraseInputRef}
                      type="password"
                      value={openPassphrase}
                      onChange={(e) => setOpenPassphrase(e.target.value)}
                      placeholder={copy.passphrasePromptPlaceholder}
                      autoComplete="off"
                    />
                  </ToolField>
                )}

                {openError && (
                  <div
                    className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {openError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    type="submit"
                    variant="primary"
                    disabled={openBusy || (peekMeta.hasPassphrase && !openPassphrase.trim())}
                  >
                    <Flame className="h-4 w-4" />
                    <span>
                      {openBusy
                        ? copy.decryptingBtn
                        : peekMeta.remainingReads <= 1
                          ? copy.revealBurnBtn
                          : copy.revealOnceBtn(peekMeta.remainingReads)}
                    </span>
                  </ToolButton>
                </div>
              </form>
            </ToolPanel>
          )}

          {revealed && (
            <ToolPanel
              eyebrow={copy.revealedEyebrow}
              title={revealed.label || copy.revealedEyebrow}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ToolBadge tone={revealed.burned ? 'danger' : 'success'}>
                    {revealed.burned
                      ? copy.revealedBurnedBadge
                      : copy.revealedRemainingBadge(revealed.remainingReads)}
                  </ToolBadge>
                  <ToolButton variant="ghost" size="sm" onClick={handleResetOpen}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.retrieveAnotherBtn}</span>
                  </ToolButton>
                </div>
              }
            >
              <div className="space-y-4">
                <pre
                  className="max-h-[420px] overflow-auto whitespace-pre-wrap break-all border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 pt-mono text-xs text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {revealed.text}
                </pre>

                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleCopy(revealed.text, 'revealed')}
                  >
                    {copiedKey === 'revealed' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'revealed' ? copy.copied : copy.copyPlainBtn}</span>
                  </ToolButton>
                  <ToolButton variant="secondary" size="sm" onClick={handleDownloadRevealed}>
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadBtn}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      stageTextRelay({
                        text: revealed.text,
                        targetToolId: 'airlock',
                        fromLabel: 'drop',
                      })
                      void navigate({ to: '/airlock' })
                    }}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>{copy.sendToAirlock}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => dispatchOmniTrigger({ kind: 'paste-text', text: revealed.text })}
                  >
                    <span>{copy.sendToOmni}</span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          )}
        </div>
      )}

      {/* How Zero-Knowledge Works */}
      <ToolPanel eyebrow={copy.howEyebrow} title={copy.howTitle}>
        <div className="grid gap-3 md:grid-cols-3">
          {copy.howSteps.map((step, idx) => (
            <div
              key={step.title}
              className="space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="pt-mono text-xs font-bold text-[var(--pt-accent)]">
                0{idx + 1} · {step.title}
              </div>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">{step.desc}</p>
            </div>
          ))}
        </div>
      </ToolPanel>

      <ToolCoCreationSection
        toolId="drop"
        toolName={copy.title}
        toolCode="E2EE"
        categoryId="crypto"
      />
    </div>
  )
}
