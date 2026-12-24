import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  Mail,
  MailOpen,
  MessageSquare,
  Paperclip,
  Pencil,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import { dispatchOmniTrigger } from '#/components/ui/OmniGlobalBootstrap'
import {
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
import {
  type DropFileEntry,
  MAX_DROP_FILES,
  MAX_DROP_PAYLOAD_BYTES,
  decryptBurnSecret,
  decryptEnvelopeV2,
  decryptPickupSecret,
  deriveBurnPassVerifier,
  derivePickupLookupId,
  derivePickupPassVerifier,
  encryptEnvelopeV2,
  formatPickupCode,
  generatePickupCode,
  isWebCryptoAvailable,
  normalizePickupCode,
  parseDropPasteInput,
  unwrapKeyWithPickupCode,
  wrapKeyWithPickupCode,
} from '#/tools/drop/dropCrypto'
import { isRasterImageFile, prepareDropImage } from '#/tools/drop/dropImagePrep'
import { downloadBlob, formatBytes } from '#/tools/image/imageUtils'
import { stageTextRelay, useRelayedFiles, useRelayedText } from '#/tools/omni/payloadRelay'

type DropTab = 'send' | 'open'
type SenderLiveState = 'waiting' | 'burned' | 'deleted' | 'expired'
type ActiveRulePanel = 'reads' | 'ttl' | 'pin' | 'extra' | null

interface DraftAttachment {
  uid: string
  originalFile: File
  isImage: boolean
  name: string
  type: string
  originalSize: number
  preparedBlob: Blob
  preparedSize: number
  previewUrl: string | null
  metadataStripped: boolean
  watermarked: boolean
  processing: boolean
}

interface CreatedEnvelopeState {
  id: string
  mode: 'v2' | 'raw'
  keyFragment: string | null
  shareUrl: string
  deleteToken: string
  maxReads: number
  remainingReads: number
  expiresAt: number
  hasPassphrase: boolean
  pickupCode: string | null
  curlCmd: string | null
  summaryText: boolean
  summaryImages: number
  summaryFiles: number
}

interface PeekedDropMeta {
  id: string
  kind: 'burn' | 'pickup' | 'raw'
  payloadFormat?: 'v1' | 'v2' | 'raw'
  salt?: string | null
  hasPassphrase: boolean
  hasPassVerifier?: boolean
  remainingPassAttempts?: number | null
  remainingReads: number
  maxReads: number
  sizeBytes: number
  createdAt: number
  expiresAt: number
  wrappedKey?: string | null
  wrappedIv?: string | null
  pickupSalt?: string | null
  pickupCode?: string
  keyFragment?: string
}

interface RevealedFileItem {
  uid: string
  name: string
  type: string
  size: number
  isImage: boolean
  blob: Blob
  url: string
}

interface RevealedResult {
  text: string
  label?: string
  files: RevealedFileItem[]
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

const READ_OPTIONS = [1, 3, 5, 10]

const DROP_COPY: Record<
  LocaleId,
  {
    backCatalog: string
    badgeLocalLock: string
    badgeAutoBurn: string
    badgeWeChatReady: string
    title: string
    subtitle: string
    tabSend: string
    tabOpen: string
    composePlaceholder: string
    addFileBtn: string
    dropHereHint: string
    capacityLabel: (used: string, limit: string) => string
    maxFilesNotice: (max: number) => string
    photoExifStripped: string
    watermarkToggle: string
    watermarkPlaceholder: string
    watermarkPresets: ReadonlyArray<{ label: string; value: string }>
    policySummaryBurnOnce: string
    policySummaryViews: (n: number) => string
    policySummaryTtl: (ttlLabel: string) => string
    policyPinAdd: string
    policyPinActive: string
    policyCurlActive: string
    moreOptionsShow: string
    moreOptionsHide: string
    ttlLabel: string
    ttlHint: string
    ttlHintCurl: string
    ttlNames: Record<'m5' | 'm10' | 'h1' | 'h24', string>
    readsLabel: string
    readsHint: string
    readsPill: (n: number) => string
    passphraseLabel: string
    passphrasePlaceholder: string
    passphraseHint: string
    clearPinAria: string
    togglePinAria: string
    titleLabel: string
    titlePlaceholder: string
    rawCurlToggle: string
    rawCurlWarn: string
    rawCurlDisabledWithFiles: string
    sealBtn: string
    sealingBtn: string
    preparingImagesBtn: string
    // Result
    resultTitle: string
    statusWaiting: (mins: number, reads: number) => string
    statusBurned: string
    statusDeleted: string
    statusExpired: string
    copyWeChatBtn: string
    copyLinkBtn: string
    copiedMsg: string
    copiedLink: string
    copiedCode: string
    copiedCodeMsg: string
    linkMsgPreviewLabel: string
    pickupMsgPreviewLabel: string
    editMsgBtn: string
    doneEditBtn: string
    resetMsgBtn: string
    customTag: string
    linkMsgPlaceholder: string
    pickupMsgPlaceholder: string
    emptyNoteFallbackLink: string
    emptyNoteFallbackPickup: string
    protectedLinkHint: string
    protectedPickupHint: string
    linkMsgPresets: (
      reads: number,
      hasPin: boolean,
    ) => ReadonlyArray<{ id: string; label: string; text: string }>
    pickupMsgPresets: (
      reads: number,
      hasPin: boolean,
    ) => ReadonlyArray<{ id: string; label: string; text: string }>
    pickupTailLine: (dropPageUrl: string, formattedCode: string) => string
    revokeBtn: string
    newEnvelopeBtn: string
    copied: string
    genPickupPrompt: string
    genPickupBtn: string
    generatingPickupBtn: string
    pickupCodeTitle: string
    copyCodeBtn: string
    copyCodeWeChatBtn: string
    shareQrLabel: string
    copyCurlBtn: string
    zeroKnowledgeNote: string
    // Open / Receiver
    openTitle: string
    openCodeLabel: string
    openCodeHint: string
    openCodePlaceholder: string
    lookupBtn: string
    checkingBtn: string
    envelopeGateTitle: string
    envelopeGatePinTitle: string
    envelopeGateDesc: string
    envelopeGatePinDesc: string
    passphrasePromptLabel: string
    passphrasePromptPlaceholder: string
    unsealBurnBtn: string
    unsealViewsBtn: (n: number) => string
    unsealingBtn: string
    switchCodeBtn: string
    // Revealed
    revealedTitle: string
    revealedBurnedBadge: string
    revealedRemainingBadge: (n: number) => string
    revealedStayNotice: string
    wipeScreenBtn: string
    wipedNotice: string
    copyTextBtn: string
    copyLineBtn: string
    downloadTextBtn: string
    saveImageBtn: string
    wechatLongPressTip: string
    downloadFileBtn: string
    sendToAirlock: string
    sendToOmni: string
    retrieveAnotherBtn: string
    // Errors
    cryptoUnavailableErr: string
    emptyPayloadErr: string
    tooLargeErr: string
    maxFilesErr: string
    imagePrepErr: string
    missingFragmentErr: string
    wrongPassErr: string
    wrongPassRetryErr: (n: number) => string
    wrongPassBurnedErr: string
    notFoundErr: string
    // Plain-language trust explainer
    howHeading: string
    howSteps: ReadonlyArray<{ title: string; desc: string }>
    // Misc
    expiresIn: (m: number) => string
    readsRemaining: (n: number) => string
    processingLabel: string
    exifStrippedShort: string
    watermarkedShort: string
  }
> = {
  'zh-CN': {
    backCatalog: '返回工具目录',
    badgeLocalLock: '发前本地加密',
    badgeAutoBurn: '看完自动销毁',
    badgeWeChatReady: '聊天点开即看',
    title: '无痕闪传',
    subtitle: '不想留在微信、飞书、钉钉、Slack、Discord 等聊天记录里？密码、证件照、截图与文件发前本地加密，对方看完立刻销毁。',
    tabSend: '发无痕件',
    tabOpen: '输取件码',
    composePlaceholder:
      '输入密码、银行卡号、私密话…\n也可以直接 Ctrl+V 粘贴截图，或点下方添加身份证、合同照片与文件',
    addFileBtn: '添加照片 / 文件',
    dropHereHint: '松开鼠标，放入无痕闪传',
    capacityLabel: (used, limit) => `已用 ${used} / ${limit}`,
    maxFilesNotice: (max) => `最多 ${max} 个文件`,
    photoExifStripped: '已自动清除照片 GPS 定位与相机信息',
    watermarkToggle: '给照片加防盗水印',
    watermarkPlaceholder: '仅供本次办理使用，他用无效',
    watermarkPresets: [
      { label: '租房专用', value: '仅供租房办理使用，他用无效' },
      { label: '入职办理', value: '仅供入职办理使用，他用无效' },
      { label: '报销专用', value: '仅供报销审核使用，他用无效' },
    ],
    policySummaryBurnOnce: '看 1 次即焚',
    policySummaryViews: (n) => `最多看 ${n} 次`,
    policySummaryTtl: (ttlLabel) => `${ttlLabel}后销毁`,
    policyPinAdd: '加取件密码',
    policyPinActive: '已设取件密码',
    policyCurlActive: '终端 curl 模式',
    moreOptionsShow: '更多',
    moreOptionsHide: '收起',
    ttlLabel: '无人查看时自动销毁',
    ttlHint: '到期还没人点开，服务器自动物理清除',
    ttlHintCurl: '终端 curl 模式最长暂存 10 分钟',
    ttlNames: {
      m5: '5 分钟',
      m10: '10 分钟',
      h1: '1 小时',
      h24: '24 小时',
    },
    readsLabel: '可查看次数',
    readsHint: '发给单人推荐 1 次即焚；发小群或多设备自取可选多次',
    readsPill: (n) => (n === 1 ? '1 次即焚' : `${n} 次`),
    passphraseLabel: '取件密码（可选）',
    passphrasePlaceholder: '例如 4 位数字或简短口令，留空则点开即看',
    passphraseHint: '防发错群聊：把密码另发给对方，输错 5 次内不会误烧',
    clearPinAria: '清除取件密码',
    togglePinAria: '显示或隐藏取件密码',
    titleLabel: '备注标题（可选，同样加密）',
    titlePlaceholder: '例如：身份证与银行卡',
    rawCurlToggle: '极客模式：终端 curl 直取（纯文本明文暂存，最长 10 分钟）',
    rawCurlWarn: '开启后文本将以明文暂存最多 10 分钟，便于无浏览器 Linux 终端直接 curl 拉取，高敏密码请勿开启。',
    rawCurlDisabledWithFiles: '已添加文件，仅支持端到端加密模式。',
    sealBtn: '生成无痕闪传',
    sealingBtn: '正在本地加密装袋…',
    preparingImagesBtn: '正在处理照片…',
    resultTitle: '已本地加密封装，去微信 / 飞书 / Slack 发给对方吧',
    statusWaiting: (mins, reads) =>
      `等待对方拆开 · 约 ${mins} 分钟后自动过期 · 剩余 ${reads} 次查看`,
    statusBurned: '对方已拆开，服务器上的密文已彻底销毁',
    statusDeleted: '你已撤回并彻底销毁，原链接已立刻失效',
    statusExpired: '已过期并从服务器自动清除',
    copyWeChatBtn: '复制话术发聊天',
    copyLinkBtn: '仅复制链接',
    copiedMsg: '已复制话术',
    copiedLink: '已复制链接',
    copiedCode: '已复制取件码',
    copiedCodeMsg: '已复制链接与话术',
    linkMsgPreviewLabel: '发送话术预览',
    pickupMsgPreviewLabel: '附带话术与链接',
    editMsgBtn: '改话术',
    doneEditBtn: '完成',
    resetMsgBtn: '恢复默认',
    customTag: '已修改',
    linkMsgPlaceholder: '输入附带给对方的一句话（留空则直接发送下方链接）',
    pickupMsgPlaceholder: '输入附带的一句话（下方页面链接与取件码会自动附上）',
    emptyNoteFallbackLink: '未填话术，点击将直接复制下方链接',
    emptyNoteFallbackPickup: '未填附言，将复制页面链接与取件码',
    protectedLinkHint: '加密链接已锁定，防止误删密钥',
    protectedPickupHint: '当前页面链接与取件码会自动附在下方',
    linkMsgPresets: (reads, hasPin) => [
      {
        id: 'standard',
        label: '标准',
        text: `我用无痕闪传发了内容给你（${reads <= 1 ? '仅可看 1 次，看完自动销毁' : `最多可看 ${reads} 次`}，不在聊天记录留底${hasPin ? '，拆开密码我另发你' : ''}）：`,
      },
      {
        id: 'casual',
        label: '口语',
        text: `东西放这了，点开${reads <= 1 ? '看一次就自动销毁' : `最多可看 ${reads} 次`}${hasPin ? '（密码我另发你）' : ''}：`,
      },
      {
        id: 'formal',
        label: '正式',
        text: `已通过端到端加密链接发送内容（${reads <= 1 ? '阅后即焚' : `限看 ${reads} 次`}${hasPin ? '，取件密码另行告知' : ''}）：`,
      },
    ],
    pickupMsgPresets: (reads, hasPin) => [
      {
        id: 'standard',
        label: '标准',
        text: `我用无痕闪传发了内容给你，打开下方页面输入取件码即可查看（${reads <= 1 ? '看完自动销毁' : `最多可看 ${reads} 次`}${hasPin ? '，拆开密码我另发你' : ''}）：`,
      },
      {
        id: 'casual',
        label: '口语',
        text: `发你个取件码，打开下面网址输码就能看${hasPin ? '（密码另发你）' : ''}：`,
      },
      {
        id: 'formal',
        label: '正式',
        text: `内容已加密暂存，请打开下方页面并输入取件码查收（${reads <= 1 ? '阅后即焚' : `限看 ${reads} 次`}${hasPin ? '，密码另行告知' : ''}）：`,
      },
    ],
    pickupTailLine: (dropPageUrl, formattedCode) => `${dropPageUrl}\n取件码：${formattedCode}`,
    revokeBtn: '发错了，立刻撤回',
    newEnvelopeBtn: '再发一个',
    copied: '已复制',
    genPickupPrompt: '对方在公司电脑不想登微信 / 飞书，或想口头报码？',
    genPickupBtn: '同时生成 6 位取件码',
    generatingPickupBtn: '正在生成取件码…',
    pickupCodeTitle: '6 位取件码（免登录直取，同样端到端加密）',
    copyCodeBtn: '仅复制取件码',
    copyCodeWeChatBtn: '复制链接与话术',
    shareQrLabel: '手机扫码直接拆开',
    copyCurlBtn: '复制 curl 命令',
    zeroKnowledgeNote: '密钥只在链接和取件码里，关闭此页后服务器无法帮你找回。',
    openTitle: '输入 6 位取件码，输满即自动拆开',
    openCodeLabel: '6 位取件码（也可直接粘贴无痕闪传链接）',
    openCodeHint: '输满 6 位自动解密，无需点确定',
    openCodePlaceholder: '例如 K7M-2P9',
    lookupBtn: '立即取件',
    checkingBtn: '正在拆封解密…',
    envelopeGateTitle: '收到一份无痕闪传内容',
    envelopeGatePinTitle: '这份无痕闪传加了取件密码',
    envelopeGateDesc:
      '内容已在发件人设备本地加密，聊天平台和服务器都看不见。点击下方按钮才会正式拆开（微信 / 飞书 / Slack 链接预览不会误烧）。',
    envelopeGatePinDesc:
      '输入发件人另行告知的取件密码即可拆开。输错不会误烧（最多可重试 5 次）。',
    passphrasePromptLabel: '请输入取件密码',
    passphrasePromptPlaceholder: '输入发件人告知的密码后回车',
    unsealBurnBtn: '拆开查看（看完即销毁）',
    unsealViewsBtn: (n) => `拆开查看（剩余 ${n} 次）`,
    unsealingBtn: '正在本地解密…',
    switchCodeBtn: '换一个取件码',
    revealedTitle: '内容已解密',
    revealedBurnedBadge: '服务器已彻底销毁',
    revealedRemainingBadge: (n) => `剩余 ${n} 次可看`,
    revealedStayNotice: '内容目前仅保留在你的屏幕上，关闭或刷新页面后将无法再次查看，请先复制或保存。',
    wipeScreenBtn: '看完了，立刻清屏',
    wipedNotice: '已清空当前屏幕痕迹。',
    copyTextBtn: '一键复制全部文字',
    copyLineBtn: '复制',
    downloadTextBtn: '保存文字 .txt',
    saveImageBtn: '保存图片',
    wechatLongPressTip: '手机微信 / 飞书等内置浏览器内，长按图片即可保存到相册',
    downloadFileBtn: '下载文件',
    sendToAirlock: '送去 AI 气闸舱',
    sendToOmni: '万能台解析',
    retrieveAnotherBtn: '再取一个',
    cryptoUnavailableErr: '本地加密需要 HTTPS 或 localhost 环境。',
    emptyPayloadErr: '请先输入文字，或添加至少一张照片 / 文件。',
    tooLargeErr: '总大小超过 5 MB 上限，请删减部分文件或精简内容。',
    maxFilesErr: `单次最多添加 ${MAX_DROP_FILES} 个文件。`,
    imagePrepErr: '部分图片无法解码，已跳过或按原文件处理。',
    missingFragmentErr: '链接缺少解密密钥片段（#k=...），请让发件人重新复制完整链接。',
    wrongPassErr: '解密失败：请检查链接是否完整或密码是否正确。',
    wrongPassRetryErr: (n) => `密码不对，信封尚未焚毁，还可重试 ${n} 次。`,
    wrongPassBurnedErr: '密码连续输错已达上限，为安全起见信封已自动销毁。',
    notFoundErr: '信封不存在、已过期，或已经被对方拆开销毁了。',
    howHeading: '为什么微信、飞书、Slack 和服务器都看不到你的内容？',
    howSteps: [
      {
        title: '离开手机/电脑前就已经锁死',
        desc: '你的文字、照片和文件会在当前浏览器里直接加密成乱码再上传，连文件名都不会明文发给服务器。',
      },
      {
        title: '钥匙只在你的链接或取件码里',
        desc: '解密钥匙藏在网址 # 号后面，按浏览器规则绝不会发给服务器；微信、飞书、Slack、Discord 聊天记录里也只剩一条用完即废的空链接。',
      },
      {
        title: '拆开即物理清除，发错随时撤回',
        desc: '一旦点开查看（或到期、被你撤回），服务器会立刻物理删除密文文件，不留任何备份。',
      },
    ],
    expiresIn: (m) => `约 ${m} 分钟后过期`,
    readsRemaining: (n) => (n <= 1 ? '仅可看 1 次' : `剩余 ${n} 次`),
    processingLabel: '处理中…',
    exifStrippedShort: '已去定位',
    watermarkedShort: '已加水印',
  },
  en: {
    backCatalog: 'Back to Catalog',
    badgeLocalLock: 'Encrypted Locally',
    badgeAutoBurn: 'Burn After Reading',
    badgeWeChatReady: 'No App Needed',
    title: 'GhostDrop',
    subtitle:
      'Keep passwords, ID photos, screenshots, and files out of Slack, Discord, Teams, WhatsApp, Feishu, and WeChat history. Encrypted locally and burned on open.',
    tabSend: 'Send Trace-Free',
    tabOpen: 'Enter Pickup Code',
    composePlaceholder:
      'Type a password, bank info, or private note…\nOr press Ctrl+V to paste a screenshot, or attach ID photos / files below',
    addFileBtn: 'Add Photos / Files',
    dropHereHint: 'Drop files here to encrypt and send',
    capacityLabel: (used, limit) => `${used} / ${limit}`,
    maxFilesNotice: (max) => `Up to ${max} files`,
    photoExifStripped: 'GPS location & camera EXIF stripped automatically',
    watermarkToggle: 'Add anti-misuse watermark',
    watermarkPlaceholder: 'For verification use only',
    watermarkPresets: [
      { label: 'Rental', value: 'For rental application only' },
      { label: 'Onboarding', value: 'For HR onboarding only' },
      { label: 'Reimbursement', value: 'For expense verification only' },
    ],
    policySummaryBurnOnce: '1 view · burn',
    policySummaryViews: (n) => `${n} views max`,
    policySummaryTtl: (ttlLabel) => `expires in ${ttlLabel}`,
    policyPinAdd: 'Add PIN',
    policyPinActive: 'PIN locked',
    policyCurlActive: 'Terminal curl mode',
    moreOptionsShow: 'More',
    moreOptionsHide: 'Less',
    ttlLabel: 'Auto-expire if unopened',
    ttlHint: 'Permanently wiped from server if nobody opens it before expiry',
    ttlHintCurl: 'Plain curl mode is capped at 10 minutes',
    ttlNames: {
      m5: '5 min',
      m10: '10 min',
      h1: '1 hour',
      h24: '24 hours',
    },
    readsLabel: 'View Limit',
    readsHint: '1 view is safest for one person; pick multiple for small groups',
    readsPill: (n) => (n === 1 ? '1 · Burn' : `${n} views`),
    passphraseLabel: 'Extra Passcode / PIN (Optional)',
    passphrasePlaceholder: 'e.g. 4-digit PIN — leave empty for link-only access',
    passphraseHint: 'Share separately so a mis-sent chat cannot open it (5 safe retries)',
    clearPinAria: 'Clear passcode',
    togglePinAria: 'Show or hide passcode',
    titleLabel: 'Optional Label (Encrypted)',
    titlePlaceholder: 'e.g. ID photos & bank details',
    rawCurlToggle: 'Geek mode: plain curl pickup (unencrypted text, max 10 min)',
    rawCurlWarn:
      'Plain curl mode stores text unencrypted for up to 10 minutes so bare SSH terminals can fetch it directly. Do not use for sensitive passwords.',
    rawCurlDisabledWithFiles: 'Files attached — using end-to-end encrypted mode.',
    sealBtn: 'Create GhostDrop Link',
    sealingBtn: 'Encrypting locally…',
    preparingImagesBtn: 'Preparing photos…',
    resultTitle: 'Encrypted & Ready to Share',
    statusWaiting: (mins, reads) =>
      `Waiting to be opened · expires in ~${mins} min · ${reads} view(s) left`,
    statusBurned: 'Opened by recipient — permanently burned from server',
    statusDeleted: 'Revoked and destroyed — link is now dead',
    statusExpired: 'Expired and permanently cleared',
    copyWeChatBtn: 'Copy Message for Chat',
    copyLinkBtn: 'Copy Link Only',
    copiedMsg: 'Message Copied',
    copiedLink: 'Link Copied',
    copiedCode: 'Code Copied',
    copiedCodeMsg: 'Link & Note Copied',
    linkMsgPreviewLabel: 'Chat Message Preview',
    pickupMsgPreviewLabel: 'Pickup Note & Page Link',
    editMsgBtn: 'Edit Note',
    doneEditBtn: 'Done',
    resetMsgBtn: 'Reset',
    customTag: 'Edited',
    linkMsgPlaceholder: 'Add a short note (leave empty to copy the link only)',
    pickupMsgPlaceholder: 'Add an intro note (page link & pickup code stay attached below)',
    emptyNoteFallbackLink: 'No intro note — copies the link below',
    emptyNoteFallbackPickup: 'No intro note — copies the page link and pickup code',
    protectedLinkHint: 'Encrypted link stays locked below',
    protectedPickupHint: 'Page link & pickup code are attached automatically',
    linkMsgPresets: (reads, hasPin) => [
      {
        id: 'standard',
        label: 'Standard',
        text: `I sent you a trace-free GhostDrop (${reads <= 1 ? '1 view, burns after reading' : `up to ${reads} views`}${hasPin ? ', passcode sent separately' : ''}):`,
      },
      {
        id: 'casual',
        label: 'Casual',
        text: `Dropped it here — ${reads <= 1 ? 'burns right after you open it' : `up to ${reads} views`}${hasPin ? ' (sending passcode separately)' : ''}:`,
      },
      {
        id: 'formal',
        label: 'Formal',
        text: `Sensitive details are shared via an encrypted link (${reads <= 1 ? '1-time view' : `up to ${reads} views`}${hasPin ? ', passcode sent separately' : ''}):`,
      },
    ],
    pickupMsgPresets: (reads, hasPin) => [
      {
        id: 'standard',
        label: 'Standard',
        text: `I sent you a trace-free GhostDrop. Open the page below and enter the pickup code (${reads <= 1 ? 'burns after reading' : `up to ${reads} views`}${hasPin ? ', passcode sent separately' : ''}):`,
      },
      {
        id: 'casual',
        label: 'Casual',
        text: `Open the page below and punch in this pickup code${hasPin ? ' (sending passcode separately)' : ''}:`,
      },
      {
        id: 'formal',
        label: 'Formal',
        text: `Encrypted content is ready for pickup. Open the page below and enter the code (${reads <= 1 ? '1-time view' : `up to ${reads} views`}${hasPin ? ', passcode sent separately' : ''}):`,
      },
    ],
    pickupTailLine: (dropPageUrl, formattedCode) => `${dropPageUrl}\nPickup code: ${formattedCode}`,
    revokeBtn: 'Sent by mistake? Revoke now',
    newEnvelopeBtn: 'Send Another',
    copied: 'Copied',
    genPickupPrompt: 'Need to open on another computer without logging into chat?',
    genPickupBtn: 'Generate 6-Char Pickup Code',
    generatingPickupBtn: 'Generating code…',
    pickupCodeTitle: '6-Char Pickup Code (Zero-Knowledge E2EE)',
    copyCodeBtn: 'Copy Code Only',
    copyCodeWeChatBtn: 'Copy Link & Note',
    shareQrLabel: 'Scan on Phone',
    copyCurlBtn: 'Copy curl Command',
    zeroKnowledgeNote: 'The key only lives in this link/code — closing this tab cannot be recovered by the server.',
    openTitle: 'Enter 6-Char Pickup Code — Opens Instantly',
    openCodeLabel: '6-Char Pickup Code (or Paste GhostDrop Link)',
    openCodeHint: 'Auto-decrypts as soon as 6 characters are entered',
    openCodePlaceholder: 'e.g. K7M-2P9',
    lookupBtn: 'Open Now',
    checkingBtn: 'Decrypting…',
    envelopeGateTitle: 'You Received a Trace-Free GhostDrop',
    envelopeGatePinTitle: 'Passcode Required to Open',
    envelopeGateDesc:
      'Encrypted on the sender’s device — neither chat platforms nor our server can see inside. Tap below to open (Slack, Discord, Teams & WeChat link previews will never burn it).',
    envelopeGatePinDesc:
      'Enter the passcode shared by the sender. Mistyping will not burn it (up to 5 tries).',
    passphrasePromptLabel: 'Enter Passcode',
    passphrasePromptPlaceholder: 'Type passcode and press Enter',
    unsealBurnBtn: 'Open & Burn Now',
    unsealViewsBtn: (n) => `Open Now (${n} left)`,
    unsealingBtn: 'Decrypting locally…',
    switchCodeBtn: 'Try Another Code',
    revealedTitle: 'Decrypted Locally',
    revealedBurnedBadge: 'BURNED FROM SERVER',
    revealedRemainingBadge: (n) => `${n} VIEW(S) LEFT`,
    revealedStayNotice:
      'Content now exists only on this screen. Copy or save everything before closing or refreshing.',
    wipeScreenBtn: 'Done — Clear Screen Now',
    wipedNotice: 'Screen cleared.',
    copyTextBtn: 'Copy All Text',
    copyLineBtn: 'Copy',
    downloadTextBtn: 'Save .txt',
    saveImageBtn: 'Save Photo',
    wechatLongPressTip: 'On mobile chat browsers, long-press any photo to save to your album',
    downloadFileBtn: 'Download File',
    sendToAirlock: 'AI Airlock',
    sendToOmni: 'Inspect in Omni',
    retrieveAnotherBtn: 'Open Another',
    cryptoUnavailableErr: 'Local WebCrypto encryption requires HTTPS or localhost.',
    emptyPayloadErr: 'Enter some text or attach at least one photo or file first.',
    tooLargeErr: 'Total size exceeds the 5 MB limit. Remove a file or shorten your text.',
    maxFilesErr: `You can attach up to ${MAX_DROP_FILES} files per envelope.`,
    imagePrepErr: 'Some images could not be re-encoded and were kept as original files.',
    missingFragmentErr: 'Missing decryption key (#k=...) in the link. Ask the sender for the complete link.',
    wrongPassErr: 'Decryption failed — check the complete link or passcode.',
    wrongPassRetryErr: (n) => `Incorrect passcode. Envelope NOT burned (${n} attempt(s) left).`,
    wrongPassBurnedErr: 'Too many wrong passcode attempts — envelope burned for safety.',
    notFoundErr: 'Envelope not found, expired, or already opened and burned.',
    howHeading: 'Why can’t Slack, Discord, WeChat, or our server see your content?',
    howSteps: [
      {
        title: 'Locked Before Leaving Your Device',
        desc: 'Your text, photos, and files are packed and encrypted with AES-256-GCM inside your browser before upload — even filenames stay hidden.',
      },
      {
        title: 'Key Stays in Your Link or Code',
        desc: 'The decryption key sits after # in the URL, which browsers never send to servers. Chat history only keeps a dead link once opened.',
      },
      {
        title: 'Physically Deleted on Open or Revoke',
        desc: 'The moment the recipient opens it — or you hit Revoke — the encrypted blob is permanently unlinked from disk.',
      },
    ],
    expiresIn: (m) => `expires in ~${m} min`,
    readsRemaining: (n) => (n <= 1 ? '1 view only' : `${n} views left`),
    processingLabel: 'Processing…',
    exifStrippedShort: 'EXIF cleared',
    watermarkedShort: 'Watermarked',
  },
  ja: {
    backCatalog: 'ツール一覧へ戻る',
    badgeLocalLock: '端末内で暗号化',
    badgeAutoBurn: '閲覧後に自動消去',
    badgeWeChatReady: 'アプリ不要',
    title: 'ゴースト転送',
    subtitle:
      'パスワード・身分証写真・ファイルを LINE・Slack・Teams・Discord・WeChat のチャット履歴に残さず送信。端末内で暗号化し、相手が開いた瞬間に完全消去されます。',
    tabSend: '痕跡ゼロ送信',
    tabOpen: '受取コード入力',
    composePlaceholder:
      'パスワードや口座番号、メモを入力…\nCtrl+V でスクショを直接貼り付け、または下のボタンから写真・ファイルを追加',
    addFileBtn: '写真・ファイルを追加',
    dropHereHint: 'ここにドロップして暗号化送信',
    capacityLabel: (used, limit) => `${used} / ${limit}`,
    maxFilesNotice: (max) => `最大 ${max} 件`,
    photoExifStripped: '写真の位置情報 (GPS/EXIF) を自動削除',
    watermarkToggle: '不正利用防止の透かしを追加',
    watermarkPlaceholder: '本人確認のみ使用可・転用禁止',
    watermarkPresets: [
      { label: '賃貸手続き', value: '賃貸手続きのみ使用可' },
      { label: '入社手続き', value: '入社手続きのみ使用可' },
      { label: '経費精算', value: '経費精算のみ使用可' },
    ],
    policySummaryBurnOnce: '1回で即消去',
    policySummaryViews: (n) => `最大 ${n} 回`,
    policySummaryTtl: (ttlLabel) => `${ttlLabel}で自動消去`,
    policyPinAdd: '合言葉を追加',
    policyPinActive: '合言葉あり',
    policyCurlActive: 'curl モード',
    moreOptionsShow: 'その他',
    moreOptionsHide: '閉じる',
    ttlLabel: '未開封時の自動消去',
    ttlHint: '期限までに開封されない場合、サーバーから完全削除されます',
    ttlHintCurl: 'curl 平文モードは最大 10 分です',
    ttlNames: {
      m5: '5分',
      m10: '10分',
      h1: '1時間',
      h24: '24時間',
    },
    readsLabel: '閲覧回数',
    readsHint: '個人宛は 1 回消去が最も安全です',
    readsPill: (n) => (n === 1 ? '1回即消去' : `${n}回`),
    passphraseLabel: '合言葉・パスコード（任意）',
    passphrasePlaceholder: '空欄ならリンクのみで開封可能',
    passphraseHint: '誤送信対策：5回までは間違えても消去されません',
    clearPinAria: '合言葉を消去',
    togglePinAria: '合言葉の表示切替',
    titleLabel: 'メモタイトル（任意・暗号化）',
    titlePlaceholder: '例：身分証と口座情報',
    rawCurlToggle: '開発者向け：curl 平文モード（テキストのみ・最大10分）',
    rawCurlWarn: '平文で最大10分間一時保存されます。機密パスワードには使用しないでください。',
    rawCurlDisabledWithFiles: 'ファイル添付時はエンドツーエンド暗号化モードのみ有効です。',
    sealBtn: '暗号化してリンク作成',
    sealingBtn: '端末内で暗号化中…',
    preparingImagesBtn: '写真を処理中…',
    resultTitle: '暗号化が完了しました',
    statusWaiting: (mins, reads) =>
      `相手の開封待ち · あと約 ${mins} 分 · 残り ${reads} 回`,
    statusBurned: '相手が開封し、サーバーから完全消去されました',
    statusDeleted: '取り消して完全消去しました（リンクは無効です）',
    statusExpired: '期限切れにより自動消去されました',
    copyWeChatBtn: 'チャット用メッセージをコピー',
    copyLinkBtn: 'リンクのみコピー',
    copiedMsg: '案内文をコピー済み',
    copiedLink: 'リンクをコピー済み',
    copiedCode: 'コードをコピー済み',
    copiedCodeMsg: 'リンク＋案内文コピー済',
    linkMsgPreviewLabel: '送信メッセージ',
    pickupMsgPreviewLabel: '案内文とページリンク',
    editMsgBtn: '文面を編集',
    doneEditBtn: '完了',
    resetMsgBtn: '初期文に戻す',
    customTag: '編集済',
    linkMsgPlaceholder: '添えるメッセージを入力（空欄なら下のリンクのみコピー）',
    pickupMsgPlaceholder: '添える一言を入力（下のページURLと受取コードは自動付与）',
    emptyNoteFallbackLink: 'メッセージなし（下のリンクのみコピーします）',
    emptyNoteFallbackPickup: '前置きなし（ページURLと受取コードをコピーします）',
    protectedLinkHint: '暗号化リンクは下に自動付与（誤削除防止）',
    protectedPickupHint: 'ページURLと受取コードは下に自動付与されます',
    linkMsgPresets: (reads, hasPin) => [
      {
        id: 'standard',
        label: '標準',
        text: `ゴースト転送で内容を送りました（${reads <= 1 ? '1回のみ閲覧可・閲覧後自動消去' : `最大${reads}回閲覧可`}${hasPin ? '・合言葉は別途連絡します' : ''}）：`,
      },
      {
        id: 'casual',
        label: 'カジュアル',
        text: `こちらに置きました。${reads <= 1 ? '1回開くと自動で消えます' : `最大${reads}回まで開けます`}${hasPin ? '（合言葉は別に送ります）' : ''}：`,
      },
      {
        id: 'formal',
        label: 'フォーマル',
        text: `暗号化リンクにてお送りします（${reads <= 1 ? '閲覧後に自動消去' : `最大${reads}回閲覧可`}${hasPin ? '・合言葉は別途ご連絡します' : ''}）：`,
      },
    ],
    pickupMsgPresets: (reads, hasPin) => [
      {
        id: 'standard',
        label: '標準',
        text: `ゴースト転送で内容を送りました。下のページを開いて受取コードを入力してください（${reads <= 1 ? '閲覧後に自動消去' : `最大${reads}回閲覧可`}${hasPin ? '・合言葉は別途連絡します' : ''}）：`,
      },
      {
        id: 'casual',
        label: 'カジュアル',
        text: `下のページを開いて、この受取コードを入力してね${hasPin ? '（合言葉は別に送ります）' : ''}：`,
      },
      {
        id: 'formal',
        label: 'フォーマル',
        text: `暗号化した内容をお送りしました。下記ページにて受取コードをご入力ください（${reads <= 1 ? '閲覧後に自動消去' : `最大${reads}回閲覧可`}${hasPin ? '・合言葉は別途ご連絡します' : ''}）：`,
      },
    ],
    pickupTailLine: (dropPageUrl, formattedCode) => `${dropPageUrl}\n受取コード：${formattedCode}`,
    revokeBtn: '誤送信？今すぐ取り消す',
    newEnvelopeBtn: '新しく送る',
    copied: 'コピー済み',
    genPickupPrompt: '別PCでログインせずに受け取りたいですか？',
    genPickupBtn: '6桁の受取コードも発行',
    generatingPickupBtn: 'コード生成中…',
    pickupCodeTitle: '6桁受取コード（暗号化）',
    copyCodeBtn: 'コードのみコピー',
    copyCodeWeChatBtn: 'リンク＋案内文をコピー',
    shareQrLabel: 'スマホで読み取り',
    copyCurlBtn: 'curl コマンドをコピー',
    zeroKnowledgeNote: '鍵はこのリンク・コード内にのみ存在します。閉じると復元できません。',
    openTitle: '6桁の受取コードを入力',
    openCodeLabel: '6桁コード（またはリンクを貼り付け）',
    openCodeHint: '6文字入力すると自動で復号します',
    openCodePlaceholder: '例: K7M-2P9',
    lookupBtn: '受け取る',
    checkingBtn: '復号中…',
    envelopeGateTitle: 'ゴースト転送が届いています',
    envelopeGatePinTitle: '開封には合言葉が必要です',
    envelopeGateDesc:
      '送信者の端末で暗号化されています。下のボタンを押すまで消去されません（チャットプレビューによる誤消去も防止）。',
    envelopeGatePinDesc:
      '送信者から共有された合言葉を入力してください（5回まで誤入力しても消去されません）。',
    passphrasePromptLabel: '合言葉を入力',
    passphrasePromptPlaceholder: '合言葉を入力して Enter',
    unsealBurnBtn: '開封する（閲覧後に消去）',
    unsealViewsBtn: (n) => `開封する（残り ${n} 回）`,
    unsealingBtn: '端末内で復号中…',
    switchCodeBtn: '別のコードを入力',
    revealedTitle: '復号が完了しました',
    revealedBurnedBadge: 'サーバーから消去済み',
    revealedRemainingBadge: (n) => `残り ${n} 回`,
    revealedStayNotice:
      '内容はこの画面にのみ表示されています。閉じる前にコピーまたは保存してください。',
    wipeScreenBtn: '確認完了・今すぐ画面消去',
    wipedNotice: '画面を消去しました。',
    copyTextBtn: 'テキストをすべてコピー',
    copyLineBtn: 'コピー',
    downloadTextBtn: '.txt 保存',
    saveImageBtn: '画像を保存',
    wechatLongPressTip: 'スマホブラウザでは画像を長押しして保存できます',
    downloadFileBtn: 'ファイルを保存',
    sendToAirlock: 'AI エアロック',
    sendToOmni: 'Omni で解析',
    retrieveAnotherBtn: 'もう1件受け取る',
    cryptoUnavailableErr: '暗号化には HTTPS または localhost が必要です。',
    emptyPayloadErr: 'テキストを入力するか、写真・ファイルを追加してください。',
    tooLargeErr: '合計サイズが 5 MB を超えています。ファイルを減らしてください。',
    maxFilesErr: `1通につき最大 ${MAX_DROP_FILES} ファイルまでです。`,
    imagePrepErr: '一部画像は変換できなかったため元のファイルを使用しました。',
    missingFragmentErr: 'リンクに復号鍵 (#k=...) がありません。完全なリンクを送信者に確認してください。',
    wrongPassErr: '復号に失敗しました。リンクまたは合言葉を確認してください。',
    wrongPassRetryErr: (n) => `合言葉が違います。まだ消去されていません（残り ${n} 回）。`,
    wrongPassBurnedErr: '試行上限を超えたため、安全のため自動消去されました。',
    notFoundErr: '封筒が見つからないか、期限切れ・すでに開封済みです。',
    howHeading: 'なぜ LINE・Slack・Teams・Discord やサーバーも中身を見られないの？',
    howSteps: [
      {
        title: '送信前に端末内で暗号化',
        desc: 'テキスト・写真・ファイル名まですべてブラウザ内で AES-256-GCM 暗号化してから送信します。',
      },
      {
        title: '鍵は URL の # 以降だけ',
        desc: '復号鍵はサーバーに送信されない # フラグメントにのみ保持され、チャット履歴に平文が残りません。',
      },
      {
        title: '開封・取消と同時に物理削除',
        desc: '開封または取り消しを行った瞬間に暗号化ファイルをディスクから完全削除します。',
      },
    ],
    expiresIn: (m) => `あと約 ${m} 分`,
    readsRemaining: (n) => (n <= 1 ? '1回のみ' : `残り ${n} 回`),
    processingLabel: '処理中…',
    exifStrippedShort: '位置情報削除済',
    watermarkedShort: '透かし済',
  },
}

function parseKeyFromHash(): string {
  if (typeof window === 'undefined') return ''
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return ''
  const params = new URLSearchParams(hash)
  return params.get('k')?.trim() ?? ''
}

function makeUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

interface ParsedQuickLine {
  label: string
  value: string
}

/**
 * Extracts tidy "Label: Value" lines when a short secret contains 2–6 structured rows
 * (e.g. "账号: foo" / "密码: bar"), enabling effortless 1-tap copy on mobile.
 */
function extractQuickCopyLines(text: string): ParsedQuickLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2 || lines.length > 6) return []

  const results: ParsedQuickLine[] = []
  for (const line of lines) {
    const match = line.match(/^([^\s:：=]{1,18})\s*[:：=]\s*(.+)$/)
    if (!match) return []
    const label = match[1].trim()
    const value = match[2].trim()
    if (!value || value.length > 200) return []
    results.push({ label, value })
  }
  return results
}

function detectMobileChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  return /MicroMessenger|QQ\/|DingTalk|Lark|Feishu|WeCom|iPhone|iPad|Android/i.test(
    navigator.userAgent,
  )
}

export function BurnDropView({
  initialId,
  initialCode,
}: {
  initialId?: string
  initialCode?: string
}) {
  const copy = useLocalizedCopy(DROP_COPY)
  const navigate = useNavigate()

  const isDirectLinkArrival = Boolean(initialId || initialCode)
  const [tab, setTab] = useState<DropTab>(isDirectLinkArrival ? 'open' : 'send')

  // Compose state
  const [secretText, setSecretText] = useState('')
  const [attachments, setAttachments] = useState<DraftAttachment[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [watermarkEnabled, setWatermarkEnabled] = useState(false)
  const [watermarkText, setWatermarkText] = useState('')
  const [activeRulePanel, setActiveRulePanel] = useState<ActiveRulePanel>(null)
  const [showComposePin, setShowComposePin] = useState(false)
  const [ttlMs, setTtlMs] = useState<string>(String(60 * 60 * 1000)) // 1h default
  const [maxReads, setMaxReads] = useState<number>(1)
  const [labelText, setLabelText] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [rawCurlMode, setRawCurlMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [composeError, setComposeError] = useState<string | null>(null)

  // Sender result & live receipt state
  const [createdEnvelope, setCreatedEnvelope] = useState<CreatedEnvelopeState | null>(null)
  const [liveStatus, setLiveStatus] = useState<SenderLiveState>('waiting')
  const [attachingPickup, setAttachingPickup] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [customLinkNote, setCustomLinkNote] = useState<string | null>(null)
  const [editingLinkNote, setEditingLinkNote] = useState(false)
  const [customPickupNote, setCustomPickupNote] = useState<string | null>(null)
  const [editingPickupNote, setEditingPickupNote] = useState(false)

  // Open / Retrieve state
  const [lookupCodeInput, setLookupCodeInput] = useState(
    initialCode ? formatPickupCode(initialCode) : '',
  )
  const [openPassphrase, setOpenPassphrase] = useState('')
  const [peekMeta, setPeekMeta] = useState<PeekedDropMeta | null>(null)
  const [revealed, setRevealed] = useState<RevealedResult | null>(null)
  const [wipedScreen, setWipedScreen] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [openBusy, setOpenBusy] = useState(false)
  const [openError, setOpenError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const composePinInputRef = useRef<HTMLInputElement | null>(null)
  const linkNoteInputRef = useRef<HTMLTextAreaElement | null>(null)
  const pickupNoteInputRef = useRef<HTMLTextAreaElement | null>(null)
  const codeInputRef = useRef<HTMLInputElement | null>(null)
  const passphraseInputRef = useRef<HTMLInputElement | null>(null)
  const openRequestSeqRef = useRef(0)
  const lastAutoTriggeredCodeRef = useRef('')
  const watermarkSeqRef = useRef(0)
  const activeDraftUrlsRef = useRef<Set<string>>(new Set())
  const activeRevealedUrlsRef = useRef<Set<string>>(new Set())

  const hasImages = useMemo(() => attachments.some((a) => a.isImage), [attachments])
  const isPreparingImages = useMemo(
    () => attachments.some((a) => a.processing),
    [attachments],
  )
  const isMobileOrChat = useMemo(() => detectMobileChatBrowser(), [])

  // Initialize default watermark text lazily when toggled on
  const effectiveWatermark = watermarkEnabled
    ? (watermarkText.trim() || copy.watermarkPlaceholder)
    : ''

  // Clean up all Object URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of activeDraftUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
      activeDraftUrlsRef.current.clear()
      for (const url of activeRevealedUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
      activeRevealedUrlsRef.current.clear()
    }
  }, [])

  // Receive text or files relayed from Omni, homepage card drop, or other PaneTool tools
  useRelayedText('drop', (text) => {
    setSecretText(text)
    setTab('send')
    setCreatedEnvelope(null)
  })
  const addFilesToDraftRef = useRef<(files: FileList | File[]) => void>(() => {})
  useRelayedFiles('drop', (files) => {
    setTab('send')
    setCreatedEnvelope(null)
    addFilesToDraftRef.current(files)
  })

  // Auto-focus inline PIN input when opened
  useEffect(() => {
    if (activeRulePanel === 'pin') {
      const timer = window.setTimeout(() => composePinInputRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }
  }, [activeRulePanel])

  // Reset per-envelope custom share notes whenever a new envelope is sealed or cleared
  useEffect(() => {
    setCustomLinkNote(null)
    setEditingLinkNote(false)
    setCustomPickupNote(null)
    setEditingPickupNote(false)
  }, [createdEnvelope?.id])

  // Auto-focus inline share note editors when opened
  useEffect(() => {
    if (!editingLinkNote) return
    const timer = window.setTimeout(() => {
      const el = linkNoteInputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [editingLinkNote])

  useEffect(() => {
    if (!editingPickupNote) return
    const timer = window.setTimeout(() => {
      const el = pickupNoteInputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [editingPickupNote])

  // Clamp TTL if rawCurlMode is toggled on
  useEffect(() => {
    if (rawCurlMode && Number(ttlMs) > 10 * 60 * 1000) {
      setTtlMs(String(10 * 60 * 1000))
    }
    if (rawCurlMode && activeRulePanel === 'pin') {
      setActiveRulePanel(null)
    }
  }, [rawCurlMode, ttlMs, activeRulePanel])

  // Auto-disable rawCurlMode if files are attached
  useEffect(() => {
    if (attachments.length > 0 && rawCurlMode) {
      setRawCurlMode(false)
    }
  }, [attachments.length, rawCurlMode])

  // Generate QR code for sealed envelope
  useEffect(() => {
    const targetUrl =
      createdEnvelope && liveStatus === 'waiting' ? createdEnvelope.shareUrl : ''
    if (!targetUrl) {
      setQrDataUrl(null)
      return
    }
    let cancelled = false
    void QRCode.toDataURL(targetUrl, {
      margin: 1,
      width: 196,
      color: { dark: '#111827', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [createdEnvelope, liveStatus])

  // Poll live burn/revoke status for sender while envelope is waiting
  useEffect(() => {
    if (!createdEnvelope || liveStatus !== 'waiting') return
    let stopped = false

    const pollOnce = async () => {
      if (stopped) return
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      try {
        const res = await fetch(
          `/api/drop?id=${encodeURIComponent(createdEnvelope.id)}&status=1&token=${encodeURIComponent(createdEnvelope.deleteToken)}`,
        )
        if (!res.ok || stopped) return
        const data = (await res.json()) as {
          state?: SenderLiveState
          remainingReads?: number
          expiresAt?: number
        }
        if (stopped) return
        if (data.state === 'burned' || data.state === 'deleted' || data.state === 'expired') {
          setLiveStatus(data.state)
        } else if (data.state === 'waiting') {
          setCreatedEnvelope((prev) =>
            prev && prev.id === createdEnvelope.id
              ? {
                  ...prev,
                  remainingReads:
                    typeof data.remainingReads === 'number'
                      ? data.remainingReads
                      : prev.remainingReads,
                  expiresAt:
                    typeof data.expiresAt === 'number' ? data.expiresAt : prev.expiresAt,
                }
              : prev,
          )
        }
      } catch {
        // Ignore transient network hiccups
      }
    }

    const timer = window.setInterval(() => {
      void pollOnce()
    }, 4000)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pollOnce()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [createdEnvelope?.id, createdEnvelope?.deleteToken, liveStatus])

  // Re-prepare attached images when watermark toggle or watermark text changes (debounced)
  const attachmentsCountRef = useRef(0)
  attachmentsCountRef.current = attachments.length
  useEffect(() => {
    if (attachmentsCountRef.current === 0) return
    const seq = ++watermarkSeqRef.current
    const timer = window.setTimeout(() => {
      setAttachments((current) => {
        const targets = current.filter((item) => item.isImage)
        if (targets.length === 0) return current
        void Promise.all(
          targets.map(async (item) => {
            try {
              const prepared = await prepareDropImage(item.originalFile, {
                watermarkText: effectiveWatermark,
              })
              return { uid: item.uid, prepared }
            } catch {
              return { uid: item.uid, prepared: null }
            }
          }),
        ).then((results) => {
          if (seq !== watermarkSeqRef.current) return
          const map = new Map(results.map((r) => [r.uid, r.prepared]))
          setAttachments((prev) =>
            prev.map((item) => {
              if (!map.has(item.uid)) return item
              const prepared = map.get(item.uid)
              if (!prepared) return { ...item, processing: false }
              const nextUrl = URL.createObjectURL(prepared.blob)
              activeDraftUrlsRef.current.add(nextUrl)
              if (item.previewUrl) {
                activeDraftUrlsRef.current.delete(item.previewUrl)
                URL.revokeObjectURL(item.previewUrl)
              }
              return {
                ...item,
                name: prepared.name,
                type: prepared.type,
                preparedBlob: prepared.blob,
                preparedSize: prepared.compressedSize,
                previewUrl: nextUrl,
                metadataStripped: prepared.metadataStripped,
                watermarked: prepared.watermarked,
                processing: false,
              }
            }),
          )
        })
        return current.map((item) =>
          item.isImage ? { ...item, processing: true } : item,
        )
      })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [effectiveWatermark])

  const addFilesToDraft = useCallback(
    (incomingList: FileList | File[]) => {
      setComposeError(null)
      const incoming = Array.from(incomingList)
      if (incoming.length === 0) return

      const currentCount = attachments.length
      const slotsLeft = MAX_DROP_FILES - currentCount
      if (slotsLeft <= 0) {
        setComposeError(copy.maxFilesErr)
        return
      }

      const accepted = incoming.slice(0, slotsLeft)
      if (incoming.length > slotsLeft) {
        setComposeError(copy.maxFilesErr)
      }

      const newItems: DraftAttachment[] = accepted.map((file) => {
        const isImg = isRasterImageFile(file)
        const fallbackUrl = isImg ? URL.createObjectURL(file) : null
        if (fallbackUrl) activeDraftUrlsRef.current.add(fallbackUrl)
        return {
          uid: makeUid(),
          originalFile: file,
          isImage: isImg,
          name: file.name || (isImg ? 'screenshot.png' : 'file'),
          type: file.type || 'application/octet-stream',
          originalSize: file.size,
          preparedBlob: file,
          preparedSize: file.size,
          previewUrl: fallbackUrl,
          metadataStripped: false,
          watermarked: false,
          processing: isImg,
        }
      })

      setAttachments((prev) => [...prev, ...newItems])

      // Process raster images asynchronously (EXIF strip + compress + optional watermark)
      const wm = effectiveWatermark
      for (const item of newItems) {
        if (!item.isImage) continue
        void prepareDropImage(item.originalFile, { watermarkText: wm })
          .then((prepared) => {
            const nextUrl = URL.createObjectURL(prepared.blob)
            activeDraftUrlsRef.current.add(nextUrl)
            setAttachments((prev) => {
              const exists = prev.some((p) => p.uid === item.uid)
              if (!exists) {
                activeDraftUrlsRef.current.delete(nextUrl)
                URL.revokeObjectURL(nextUrl)
                return prev
              }
              return prev.map((p) => {
                if (p.uid !== item.uid) return p
                if (p.previewUrl) {
                  activeDraftUrlsRef.current.delete(p.previewUrl)
                  URL.revokeObjectURL(p.previewUrl)
                }
                return {
                  ...p,
                  name: prepared.name,
                  type: prepared.type,
                  preparedBlob: prepared.blob,
                  preparedSize: prepared.compressedSize,
                  previewUrl: nextUrl,
                  metadataStripped: prepared.metadataStripped,
                  watermarked: prepared.watermarked,
                  processing: false,
                }
              })
            })
          })
          .catch(() => {
            setAttachments((prev) =>
              prev.map((p) => (p.uid === item.uid ? { ...p, processing: false } : p)),
            )
            setComposeError(copy.imagePrepErr)
          })
      }
    },
    [attachments.length, copy.imagePrepErr, copy.maxFilesErr, effectiveWatermark],
  )
  addFilesToDraftRef.current = addFilesToDraft

  const removeDraftAttachment = useCallback((uid: string) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.uid === uid)
      if (target?.previewUrl) {
        activeDraftUrlsRef.current.delete(target.previewUrl)
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((item) => item.uid !== uid)
    })
    setComposeError(null)
  }, [])

  const clearAllDraftAttachments = useCallback(() => {
    setAttachments((prev) => {
      for (const item of prev) {
        if (item.previewUrl) {
          activeDraftUrlsRef.current.delete(item.previewUrl)
          URL.revokeObjectURL(item.previewUrl)
        }
      }
      return []
    })
  }, [])

  // Global paste listener for effortless Ctrl+V screenshots on Send view
  useEffect(() => {
    if (tab !== 'send' || createdEnvelope) return
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      const pastedFiles: File[] = []
      for (let i = 0; i < items.length; i++) {
        const entry = items[i]
        if (entry.kind === 'file') {
          const f = entry.getAsFile()
          if (f) pastedFiles.push(f)
        }
      }
      if (pastedFiles.length > 0) {
        event.preventDefault()
        addFilesToDraft(pastedFiles)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [tab, createdEnvelope, addFilesToDraft])

  const handleCopy = useCallback(async (val: string, key: string) => {
    if (!val) return
    try {
      await navigator.clipboard.writeText(val)
      trackToolOutput('copy')
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
    } catch {
      // Fallback for restricted mobile webviews
      try {
        const ta = document.createElement('textarea')
        ta.value = val
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.focus()
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        trackToolOutput('copy')
        setCopiedKey(key)
        window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
      } catch {
        // ignore
      }
    }
  }, [])

  // Auto-focus inputs on Open tab
  useEffect(() => {
    if (tab !== 'open') return
    if (peekMeta?.hasPassphrase) {
      window.setTimeout(() => passphraseInputRef.current?.focus(), 0)
    } else if (!peekMeta && !revealed && !wipedScreen) {
      window.setTimeout(() => codeInputRef.current?.focus(), 0)
    }
  }, [tab, peekMeta, revealed, wipedScreen])

  const revokeRevealedUrls = useCallback(() => {
    for (const url of activeRevealedUrlsRef.current) {
      URL.revokeObjectURL(url)
    }
    activeRevealedUrlsRef.current.clear()
  }, [])

  const buildRevealedFiles = useCallback(
    (entries: DropFileEntry[]): RevealedFileItem[] => {
      revokeRevealedUrls()
      return entries.map((entry) => {
        const copyBuf = new ArrayBuffer(entry.bytes.byteLength)
        new Uint8Array(copyBuf).set(entry.bytes)
        const blob = new Blob([copyBuf], {
          type: entry.type || 'application/octet-stream',
        })
        const url = URL.createObjectURL(blob)
        activeRevealedUrlsRef.current.add(url)
        const isImg = isRasterImageFile({ name: entry.name, type: entry.type })
        return {
          uid: makeUid(),
          name: entry.name,
          type: entry.type,
          size: entry.size,
          isImage: isImg,
          blob,
          url,
        }
      })
    },
    [revokeRevealedUrls],
  )

  const claimAndDecrypt = useCallback(
    async (meta: PeekedDropMeta, passInput: string, seq?: number): Promise<boolean> => {
      const isStale = () => seq !== undefined && seq !== openRequestSeqRef.current
      let keyFrag = meta.keyFragment || parseKeyFromHash()

      // If opened via 6-char pickup code with a wrapped v2 master key, unwrap locally first
      if (!keyFrag && meta.wrappedKey && meta.wrappedIv && meta.pickupSalt && meta.pickupCode) {
        if (!isWebCryptoAvailable()) {
          if (!isStale()) setOpenError(copy.cryptoUnavailableErr)
          return false
        }
        try {
          keyFrag = await unwrapKeyWithPickupCode({
            code: meta.pickupCode,
            wrappedKey: meta.wrappedKey,
            wrappedIv: meta.wrappedIv,
            pickupSalt: meta.pickupSalt,
          })
        } catch {
          if (!isStale()) setOpenError(copy.notFoundErr)
          return false
        }
      }

      const isV2 = meta.payloadFormat === 'v2'
      const isBurnLike = isV2 || meta.kind === 'burn'

      if (isBurnLike) {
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
        if (isBurnLike) {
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

      // Binary v2 response path
      const formatHeader = res.headers.get('X-Drop-Format')
      if (formatHeader === 'v2') {
        const iv = res.headers.get('X-Drop-Iv') ?? ''
        const salt = res.headers.get('X-Drop-Salt')
        const burned = res.headers.get('X-Drop-Burned') === '1'
        const remainingReads = Number(res.headers.get('X-Drop-Remaining-Reads') ?? '0')
        const buf = await res.arrayBuffer()
        if (isStale()) return false

        try {
          const decrypted = await decryptEnvelopeV2({
            cipherBytes: new Uint8Array(buf),
            iv,
            keyFragment: keyFrag,
            salt,
            passphrase: passInput,
          })
          if (isStale()) return false
          const fileItems = buildRevealedFiles(decrypted.files)
          setRevealed({
            text: decrypted.text,
            label: decrypted.label,
            files: fileItems,
            burned,
            remainingReads,
            kind: 'burn',
          })
          setWipedScreen(false)
          setPeekMeta(null)
          setOpenPassphrase('')
          trackToolOutput('complete', 'drop')
          return true
        } catch {
          if (isStale()) return false
          setOpenError(copy.wrongPassErr)
          if (burned) {
            setPeekMeta(null)
          } else {
            setPeekMeta((prev) => (prev ? { ...prev, remainingReads } : null))
          }
          return false
        }
      }

      // Legacy v1 / raw JSON response path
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
        revokeRevealedUrls()
        setRevealed({
          text: data.ciphertext,
          files: [],
          burned: data.burned,
          remainingReads: data.remainingReads,
          kind: 'raw',
        })
        setWipedScreen(false)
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
          revokeRevealedUrls()
          setRevealed({
            text: envelope.text,
            label: envelope.label,
            files: [],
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
          revokeRevealedUrls()
          setRevealed({
            text: envelope.text,
            label: envelope.label,
            files: [],
            burned: data.burned,
            remainingReads: data.remainingReads,
            kind: 'pickup',
          })
        }
        setWipedScreen(false)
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
      buildRevealedFiles,
      copy.cryptoUnavailableErr,
      copy.missingFragmentErr,
      copy.notFoundErr,
      copy.wrongPassBurnedErr,
      copy.wrongPassErr,
      copy.wrongPassRetryErr,
      lookupCodeInput,
      revokeRevealedUrls,
    ],
  )

  const peekDropById = useCallback(
    async (id: string, pickupCode?: string, keyFragment?: string) => {
      const seq = ++openRequestSeqRef.current
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      setWipedScreen(false)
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
    if (isWebCryptoAvailable()) {
      const e2eeId = await derivePickupLookupId(clean)
      const res = await fetch(`/api/drop?id=${encodeURIComponent(e2eeId)}`)
      if (res.ok) {
        const data = (await res.json()) as PeekedDropMeta
        return { ...data, pickupCode: clean }
      }
    }
    const rawRes = await fetch(`/api/drop?id=${encodeURIComponent(`raw_${clean}`)}`)
    if (rawRes.ok) {
      const data = (await rawRes.json()) as PeekedDropMeta
      return { ...data, pickupCode: clean }
    }
    return null
  }, [])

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
      setWipedScreen(false)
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
      setWipedScreen(false)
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

  const handleResetOpen = useCallback(
    (showWipedBanner = false) => {
      openRequestSeqRef.current++
      lastAutoTriggeredCodeRef.current = ''
      revokeRevealedUrls()
      setLookupCodeInput('')
      setOpenPassphrase('')
      setPeekMeta(null)
      setRevealed(null)
      setLightboxUrl(null)
      setOpenError(null)
      setOpenBusy(false)
      setWipedScreen(showWipedBanner)
      if (
        typeof window !== 'undefined' &&
        (window.location.search || window.location.hash)
      ) {
        void navigate({ to: '/drop', replace: true })
      }
      if (!showWipedBanner) {
        window.setTimeout(() => codeInputRef.current?.focus(), 0)
      }
    },
    [navigate, revokeRevealedUrls],
  )

  const handlePickupInputChange = useCallback(
    (rawValue: string) => {
      setWipedScreen(false)
      const parsedLink = parseDropPasteInput(rawValue)
      if (parsedLink) {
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

  // Auto-peek on ?id=... or ?code=... URL arrival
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

  const textByteCount = useMemo(
    () => new TextEncoder().encode(secretText).byteLength,
    [secretText],
  )
  const filesByteCount = useMemo(
    () => attachments.reduce((sum, item) => sum + item.preparedSize, 0),
    [attachments],
  )
  const totalPayloadBytes = textByteCount + filesByteCount
  const isOverLimit = totalPayloadBytes > MAX_DROP_PAYLOAD_BYTES
  const hasAnyContent = Boolean(secretText.trim() || attachments.length > 0)

  const handleSealEnvelope = async () => {
    setComposeError(null)
    if (!hasAnyContent) {
      setComposeError(copy.emptyPayloadErr)
      return
    }
    if (isOverLimit) {
      setComposeError(copy.tooLargeErr)
      return
    }
    if (isPreparingImages) return

    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'

    setBusy(true)
    setLiveStatus('waiting')
    try {
      // Optional geek raw curl mode (text-only)
      if (rawCurlMode && attachments.length === 0) {
        if (textByteCount > 64 * 1024) {
          setComposeError(copy.tooLargeErr)
          return
        }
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
          setComposeError(data.error || 'Failed to create drop')
          return
        }
        setCreatedEnvelope({
          id: data.id,
          mode: 'raw',
          keyFragment: null,
          shareUrl: `${origin}/drop?code=${data.code}`,
          deleteToken: data.deleteToken,
          maxReads: data.maxReads ?? maxReads,
          remainingReads: data.maxReads ?? maxReads,
          expiresAt: data.expiresAt ?? Date.now() + Math.min(Number(ttlMs), 10 * 60 * 1000),
          hasPassphrase: false,
          pickupCode: data.code,
          curlCmd: `curl -s "${origin}/api/drop?raw=${data.code}"`,
          summaryText: true,
          summaryImages: 0,
          summaryFiles: 0,
        })
        setSecretText('')
        setLabelText('')
        trackToolOutput('complete', 'drop')
        return
      }

      if (!isWebCryptoAvailable()) {
        setComposeError(copy.cryptoUnavailableErr)
        return
      }

      // Pack & encrypt all text + files locally into a single v2 binary blob
      const fileEntries: DropFileEntry[] = await Promise.all(
        attachments.map(async (item) => {
          const buf = await item.preparedBlob.arrayBuffer()
          return {
            name: item.name,
            type: item.type,
            size: buf.byteLength,
            bytes: new Uint8Array(buf),
          }
        }),
      )

      const sealed = await encryptEnvelopeV2({
        text: secretText,
        label: labelText,
        files: fileEntries,
        passphrase,
      })

      const form = new FormData()
      form.append(
        'meta',
        JSON.stringify({
          iv: sealed.iv,
          salt: sealed.salt,
          passVerifier: sealed.passVerifier,
          hasPassphrase: sealed.hasPassphrase,
          sizeBytes: sealed.sizeBytes,
          maxReads,
          ttlMs: Number(ttlMs),
        }),
      )
      const blobBuf = new ArrayBuffer(sealed.cipherBytes.byteLength)
      new Uint8Array(blobBuf).set(sealed.cipherBytes)
      form.append('blob', new Blob([blobBuf], { type: 'application/octet-stream' }), 'drop.bin')

      const res = await fetch('/api/drop', {
        method: 'POST',
        body: form,
      })
      const data = (await res.json()) as {
        id?: string
        deleteToken?: string
        maxReads?: number
        expiresAt?: number
        error?: string
      }
      if (!res.ok || !data.id || !data.deleteToken) {
        setComposeError(data.error || 'Failed to seal envelope')
        return
      }

      const imageCount = attachments.filter((a) => a.isImage).length
      const otherCount = attachments.length - imageCount

      setCreatedEnvelope({
        id: data.id,
        mode: 'v2',
        keyFragment: sealed.keyFragment,
        shareUrl: `${origin}/drop?id=${encodeURIComponent(data.id)}#k=${sealed.keyFragment}`,
        deleteToken: data.deleteToken,
        maxReads: data.maxReads ?? maxReads,
        remainingReads: data.maxReads ?? maxReads,
        expiresAt: data.expiresAt ?? Date.now() + Number(ttlMs),
        hasPassphrase: sealed.hasPassphrase,
        pickupCode: null,
        curlCmd: null,
        summaryText: Boolean(secretText.trim()),
        summaryImages: imageCount,
        summaryFiles: otherCount,
      })
      setSecretText('')
      setPassphrase('')
      setShowComposePin(false)
      setActiveRulePanel(null)
      setLabelText('')
      clearAllDraftAttachments()
      trackToolOutput('complete', 'drop')
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        setComposeError(copy.tooLargeErr)
      } else {
        setComposeError('Failed to encrypt or upload envelope.')
      }
    } finally {
      setBusy(false)
    }
  }

  const handleAttachPickupCode = async () => {
    if (!createdEnvelope || !createdEnvelope.keyFragment || liveStatus !== 'waiting') return
    if (attachingPickup || createdEnvelope.pickupCode) return
    setAttachingPickup(true)
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generatePickupCode()
        const wrapped = await wrapKeyWithPickupCode({
          keyFragment: createdEnvelope.keyFragment,
          code,
        })
        const res = await fetch('/api/drop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'attach_pickup',
            id: createdEnvelope.id,
            deleteToken: createdEnvelope.deleteToken,
            pickupLookupId: wrapped.pickupLookupId,
            wrappedKey: wrapped.wrappedKey,
            wrappedIv: wrapped.wrappedIv,
            pickupSalt: wrapped.pickupSalt,
          }),
        })
        if (res.status === 409) continue
        if (res.ok) {
          setCreatedEnvelope((prev) => (prev ? { ...prev, pickupCode: code } : prev))
          return
        }
        if (res.status === 404) {
          setLiveStatus('burned')
          return
        }
        break
      }
    } catch {
      // ignore
    } finally {
      setAttachingPickup(false)
    }
  }

  const handleRevokeEnvelope = async () => {
    if (!createdEnvelope) return
    try {
      await fetch('/api/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          id: createdEnvelope.id,
          deleteToken: createdEnvelope.deleteToken,
        }),
      })
      setLiveStatus('deleted')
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

  const handleDownloadRevealedText = () => {
    if (!revealed?.text) return
    const safeName = (revealed.label || 'private-drop')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 48)
    const fileName = safeName.includes('.') ? safeName : `${safeName}.txt`
    downloadBlob(new Blob([revealed.text], { type: 'text/plain;charset=utf-8' }), fileName)
  }

  const activeTtlKey =
    TTL_OPTIONS_E2EE.find((o) => o.value === ttlMs)?.key ?? 'h1'
  const quickCopyLines = useMemo(
    () => (revealed?.text ? extractQuickCopyLines(revealed.text) : []),
    [revealed?.text],
  )
  const revealedImages = useMemo(
    () => (revealed?.files ?? []).filter((f) => f.isImage),
    [revealed?.files],
  )
  const revealedOtherFiles = useMemo(
    () => (revealed?.files ?? []).filter((f) => !f.isImage),
    [revealed?.files],
  )

  const originForShare =
    typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'
  const dropPageUrl = `${originForShare}/drop`

  const linkMsgPresets = useMemo(
    () =>
      createdEnvelope
        ? copy.linkMsgPresets(createdEnvelope.maxReads, createdEnvelope.hasPassphrase)
        : [],
    [copy, createdEnvelope?.hasPassphrase, createdEnvelope?.maxReads, createdEnvelope],
  )
  const defaultLinkNote = linkMsgPresets[0]?.text ?? ''
  const activeLinkNote = customLinkNote ?? defaultLinkNote
  const isLinkNoteCustom = customLinkNote !== null && customLinkNote !== defaultLinkNote
  const assembledLinkMessage = useMemo(() => {
    if (!createdEnvelope) return ''
    const note = activeLinkNote.trim()
    return note ? `${note}\n${createdEnvelope.shareUrl}` : createdEnvelope.shareUrl
  }, [activeLinkNote, createdEnvelope])

  const formattedPickupCode = createdEnvelope?.pickupCode
    ? formatPickupCode(createdEnvelope.pickupCode)
    : ''
  const pickupMsgPresets = useMemo(
    () =>
      createdEnvelope
        ? copy.pickupMsgPresets(createdEnvelope.maxReads, createdEnvelope.hasPassphrase)
        : [],
    [copy, createdEnvelope?.hasPassphrase, createdEnvelope?.maxReads, createdEnvelope],
  )
  const defaultPickupNote = pickupMsgPresets[0]?.text ?? ''
  const activePickupNote = customPickupNote ?? defaultPickupNote
  const isPickupNoteCustom = customPickupNote !== null && customPickupNote !== defaultPickupNote
  const pickupTailText = formattedPickupCode
    ? copy.pickupTailLine(dropPageUrl, formattedPickupCode)
    : ''
  const assembledPickupMessage = useMemo(() => {
    if (!formattedPickupCode) return ''
    const note = activePickupNote.trim()
    return note ? `${note}\n${pickupTailText}` : pickupTailText
  }, [activePickupNote, formattedPickupCode, pickupTailText])

  return (
    <div className="space-y-6">
      {/* Top Bar */}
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
            <span>{copy.badgeLocalLock}</span>
          </ToolBadge>
          <ToolBadge tone="success">
            <Flame className="h-3 w-3" />
            <span>{copy.badgeAutoBurn}</span>
          </ToolBadge>
          <ToolBadge tone="neutral">
            <MessageSquare className="h-3 w-3" />
            <span>{copy.badgeWeChatReady}</span>
          </ToolBadge>
        </div>
      </div>

      {/* Calm Human Hero */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="pt-display flex items-center gap-2.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
              <Flame className="h-6 w-6 text-[var(--pt-accent)]" />
              <span>{copy.title}</span>
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.subtitle}
            </p>
          </div>

          {/* Clean 2-way switch */}
          <div
            className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-1"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <button
              type="button"
              onClick={() => {
                setTab('send')
                setComposeError(null)
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'send'
                  ? 'bg-[var(--pt-accent)] text-white'
                  : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
              }`}
              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{copy.tabSend}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('open')
                setOpenError(null)
                setWipedScreen(false)
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'open'
                  ? 'bg-[var(--pt-accent)] text-white'
                  : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
              }`}
              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{copy.tabOpen}</span>
            </button>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TAB 1: SEND ENVELOPE                                                  */}
      {/* ===================================================================== */}
      {tab === 'send' && (
        <>
          {createdEnvelope ? (
            <ToolPanel
              title={copy.resultTitle}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCreatedEnvelope(null)
                    setLiveStatus('waiting')
                    setComposeError(null)
                  }}
                >
                  <span>{copy.newEnvelopeBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-5">
                {/* Live Receipt Status Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border px-4 py-3 text-xs font-semibold ${
                    liveStatus === 'burned'
                      ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                      : liveStatus === 'deleted' || liveStatus === 'expired'
                        ? 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                        : 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center gap-2">
                    {liveStatus === 'burned' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    ) : liveStatus === 'deleted' || liveStatus === 'expired' ? (
                      <Trash2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                    )}
                    <span>
                      {liveStatus === 'burned'
                        ? copy.statusBurned
                        : liveStatus === 'deleted'
                          ? copy.statusDeleted
                          : liveStatus === 'expired'
                            ? copy.statusExpired
                            : copy.statusWaiting(
                                Math.max(
                                  1,
                                  Math.round((createdEnvelope.expiresAt - Date.now()) / 60000),
                                ),
                                createdEnvelope.remainingReads,
                              )}
                    </span>
                  </div>

                  {liveStatus === 'waiting' && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleRevokeEnvelope()}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                      <span className="text-[var(--pt-danger)]">{copy.revokeBtn}</span>
                    </ToolButton>
                  )}
                </div>

                {liveStatus === 'waiting' && (
                  <div className="grid gap-5 md:grid-cols-[1fr_auto]">
                    <div className="min-w-0 space-y-4">
                      {/* Transparent Share Message Preview + Protected Link Card */}
                      <div
                        className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] px-3.5 py-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                            <MessageSquare className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                            <span>{copy.linkMsgPreviewLabel}</span>
                            {isLinkNoteCustom && (
                              <span
                                className="border border-[var(--pt-accent)]/40 bg-[var(--pt-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--pt-accent)]"
                                style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                              >
                                {copy.customTag}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {isLinkNoteCustom && (
                              <button
                                type="button"
                                onClick={() => setCustomLinkNote(null)}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>{copy.resetMsgBtn}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingLinkNote((v) => !v)}
                              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-accent)] transition-opacity hover:opacity-80"
                            >
                              {editingLinkNote ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>{copy.doneEditBtn}</span>
                                </>
                              ) : (
                                <>
                                  <Pencil className="h-3 w-3" />
                                  <span>{copy.editMsgBtn}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="px-3.5 py-2.5">
                          {editingLinkNote ? (
                            <div className="space-y-2">
                              <textarea
                                ref={linkNoteInputRef}
                                rows={2}
                                maxLength={280}
                                value={activeLinkNote}
                                onChange={(e) => setCustomLinkNote(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setEditingLinkNote(false)
                                }}
                                placeholder={copy.linkMsgPlaceholder}
                                className="pt-textarea w-full resize-none px-2.5 py-2 text-xs leading-relaxed"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {linkMsgPresets.map((preset) => {
                                    const active = activeLinkNote === preset.text
                                    return (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() =>
                                          setCustomLinkNote(
                                            preset.id === 'standard' ? null : preset.text,
                                          )
                                        }
                                        className={`cursor-pointer border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                          active
                                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                            : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                                        }`}
                                        style={{
                                          borderRadius: 'calc(var(--pt-radius-input) - 2px)',
                                        }}
                                      >
                                        {preset.label}
                                      </button>
                                    )
                                  })}
                                </div>
                                <span className="text-[11px] text-[var(--pt-ink-muted)]">
                                  {copy.protectedLinkHint}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingLinkNote(true)}
                              className="w-full cursor-text text-left text-xs leading-relaxed transition-opacity hover:opacity-80"
                            >
                              {activeLinkNote.trim() ? (
                                <span className="whitespace-pre-wrap text-[var(--pt-ink)]">
                                  {activeLinkNote}
                                </span>
                              ) : (
                                <span className="italic text-[var(--pt-ink-muted)]">
                                  {copy.emptyNoteFallbackLink}
                                </span>
                              )}
                            </button>
                          )}
                        </div>

                        {/* Locked encrypted URL footer */}
                        <div className="flex items-start gap-2 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3.5 py-2">
                          <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                          <span className="break-all pt-mono text-[11px] text-[var(--pt-ink-soft)]">
                            {createdEnvelope.shareUrl}
                          </span>
                        </div>
                      </div>

                      {/* Primary 1-click actions */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <ToolButton
                          variant="primary"
                          onClick={() => void handleCopy(assembledLinkMessage, 'wechat-msg')}
                        >
                          {copiedKey === 'wechat-msg' ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <MessageSquare className="h-4 w-4" />
                          )}
                          <span>
                            {copiedKey === 'wechat-msg' ? copy.copiedMsg : copy.copyWeChatBtn}
                          </span>
                        </ToolButton>

                        <ToolButton
                          variant="secondary"
                          onClick={() => void handleCopy(createdEnvelope.shareUrl, 'raw-url')}
                        >
                          {copiedKey === 'raw-url' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedKey === 'raw-url' ? copy.copiedLink : copy.copyLinkBtn}
                          </span>
                        </ToolButton>
                      </div>

                      {/* Optional 1-click 6-char pickup code attachment */}
                      {createdEnvelope.mode === 'v2' && (
                        <div
                          className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {createdEnvelope.pickupCode ? (
                            <div className="space-y-3">
                              <div className="text-xs font-semibold text-[var(--pt-ink-soft)]">
                                {copy.pickupCodeTitle}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <span className="pt-mono text-2xl font-extrabold tracking-[0.22em] text-[var(--pt-accent)]">
                                  {formattedPickupCode}
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  <ToolButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                      void handleCopy(formattedPickupCode, 'pickup-code')
                                    }
                                  >
                                    {copiedKey === 'pickup-code' ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      {copiedKey === 'pickup-code'
                                        ? copy.copiedCode
                                        : copy.copyCodeBtn}
                                    </span>
                                  </ToolButton>
                                  <ToolButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                      void handleCopy(assembledPickupMessage, 'pickup-msg')
                                    }
                                  >
                                    {copiedKey === 'pickup-msg' ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <MessageSquare className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      {copiedKey === 'pickup-msg'
                                        ? copy.copiedCodeMsg
                                        : copy.copyCodeWeChatBtn}
                                    </span>
                                  </ToolButton>
                                </div>
                              </div>

                              {/* Compact pickup message preview + on-demand inline edit */}
                              <div
                                className="overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)]"
                                style={{ borderRadius: 'calc(var(--pt-radius-input) - 1px)' }}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] px-3 py-1.5">
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                                    <span>{copy.pickupMsgPreviewLabel}</span>
                                    {isPickupNoteCustom && (
                                      <span
                                        className="border border-[var(--pt-accent)]/40 bg-[var(--pt-surface-alt)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--pt-accent)]"
                                        style={{
                                          borderRadius: 'calc(var(--pt-radius-input) - 2px)',
                                        }}
                                      >
                                        {copy.customTag}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {isPickupNoteCustom && (
                                      <button
                                        type="button"
                                        onClick={() => setCustomPickupNote(null)}
                                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        <span>{copy.resetMsgBtn}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingPickupNote((v) => !v)}
                                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-accent)] transition-opacity hover:opacity-80"
                                    >
                                      {editingPickupNote ? (
                                        <>
                                          <Check className="h-3 w-3" />
                                          <span>{copy.doneEditBtn}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Pencil className="h-3 w-3" />
                                          <span>{copy.editMsgBtn}</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>

                                <div className="px-3 py-2">
                                  {editingPickupNote ? (
                                    <div className="space-y-2">
                                      <textarea
                                        ref={pickupNoteInputRef}
                                        rows={2}
                                        maxLength={280}
                                        value={activePickupNote}
                                        onChange={(e) => setCustomPickupNote(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Escape') setEditingPickupNote(false)
                                        }}
                                        placeholder={copy.pickupMsgPlaceholder}
                                        className="pt-textarea w-full resize-none px-2.5 py-2 text-xs leading-relaxed"
                                      />
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {pickupMsgPresets.map((preset) => {
                                            const active = activePickupNote === preset.text
                                            return (
                                              <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() =>
                                                  setCustomPickupNote(
                                                    preset.id === 'standard'
                                                      ? null
                                                      : preset.text,
                                                  )
                                                }
                                                className={`cursor-pointer border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                                  active
                                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                                                }`}
                                                style={{
                                                  borderRadius:
                                                    'calc(var(--pt-radius-input) - 2px)',
                                                }}
                                              >
                                                {preset.label}
                                              </button>
                                            )
                                          })}
                                        </div>
                                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                                          {copy.protectedPickupHint}
                                        </span>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setEditingPickupNote(true)}
                                      className="w-full cursor-text text-left text-xs leading-relaxed transition-opacity hover:opacity-80"
                                    >
                                      {activePickupNote.trim() ? (
                                        <span className="whitespace-pre-wrap text-[var(--pt-ink-soft)]">
                                          {activePickupNote}
                                        </span>
                                      ) : (
                                        <span className="italic text-[var(--pt-ink-muted)]">
                                          {copy.emptyNoteFallbackPickup}
                                        </span>
                                      )}
                                    </button>
                                  )}
                                </div>

                                {/* Protected current page link + pickup code footer */}
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                                  <span className="inline-flex items-center gap-1 break-all">
                                    <Link2 className="h-3 w-3 shrink-0" />
                                    <span>{dropPageUrl}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--pt-ink-soft)]">
                                    <KeyRound className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                                    <span>{formattedPickupCode}</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <span className="text-xs text-[var(--pt-ink-soft)]">
                                {copy.genPickupPrompt}
                              </span>
                              <ToolButton
                                variant="secondary"
                                size="sm"
                                disabled={attachingPickup}
                                onClick={() => void handleAttachPickupCode()}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>
                                  {attachingPickup
                                    ? copy.generatingPickupBtn
                                    : copy.genPickupBtn}
                                </span>
                              </ToolButton>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Terminal curl box when created in geek raw mode */}
                      {createdEnvelope.curlCmd && (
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
                                void handleCopy(createdEnvelope.curlCmd ?? '', 'curl')
                              }
                            >
                              {copiedKey === 'curl' ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedKey === 'curl' ? copy.copied : copy.copyCurlBtn}
                              </span>
                            </ToolButton>
                          </div>
                          <pre
                            className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 pt-mono text-xs text-[var(--pt-ink)]"
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            {createdEnvelope.curlCmd}
                          </pre>
                        </div>
                      )}

                      <p className="text-xs text-[var(--pt-ink-muted)]">
                        {copy.zeroKnowledgeNote}
                      </p>
                    </div>

                    {qrDataUrl && (
                      <div className="flex flex-col items-center gap-2 self-start">
                        <img
                          src={qrDataUrl}
                          alt={copy.shareQrLabel}
                          className="h-36 w-36 border border-[var(--pt-border)] bg-white p-2"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        />
                        <span className="text-xs text-[var(--pt-ink-muted)]">
                          {copy.shareQrLabel}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </ToolPanel>
          ) : (
            <ToolPanel>
              <div
                className={`space-y-4 transition-colors ${
                  isDragging
                    ? 'ring-2 ring-[var(--pt-accent)] ring-offset-4 ring-offset-[var(--pt-surface)]'
                    : ''
                }`}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (!isDragging) setIsDragging(true)
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                  setIsDragging(false)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                    addFilesToDraft(e.dataTransfer.files)
                  }
                }}
              >
                {/* Unified Envelope Input Box */}
                <div className="relative">
                  <ToolTextarea
                    rows={6}
                    value={secretText}
                    onChange={(e) => {
                      setSecretText(e.target.value)
                      if (composeError) setComposeError(null)
                    }}
                    placeholder={copy.composePlaceholder}
                    className="text-sm leading-relaxed"
                  />
                  {isDragging && (
                    <div
                      className="pointer-events-none absolute inset-0 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/90 text-sm font-semibold text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {copy.dropHereHint}
                    </div>
                  )}
                </div>

                {/* Attachment Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          addFilesToDraft(e.target.files)
                        }
                        e.target.value = ''
                      }}
                    />
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={attachments.length >= MAX_DROP_FILES}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>{copy.addFileBtn}</span>
                    </ToolButton>
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.maxFilesNotice(MAX_DROP_FILES)}
                    </span>
                  </div>

                  <span
                    className={`pt-mono text-xs font-semibold ${
                      isOverLimit ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {copy.capacityLabel(formatBytes(totalPayloadBytes), '5 MB')}
                  </span>
                </div>

                {/* Attached Files Preview Strip (hidden when empty) */}
                {attachments.length > 0 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {attachments.map((item) => (
                        <div
                          key={item.uid}
                          className="flex items-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {item.isImage && item.previewUrl ? (
                            <img
                              src={item.previewUrl}
                              alt={item.name}
                              className="h-12 w-12 shrink-0 border border-[var(--pt-border-subtle)] bg-white object-cover"
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            />
                          ) : (
                            <div
                              className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)]"
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              <FileText className="h-5 w-5" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {item.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pt-ink-muted)]">
                              {item.processing ? (
                                <span>{copy.processingLabel}</span>
                              ) : (
                                <>
                                  <span className="pt-mono">
                                    {item.isImage && item.originalSize > item.preparedSize * 1.15
                                      ? `${formatBytes(item.originalSize)} → ${formatBytes(item.preparedSize)}`
                                      : formatBytes(item.preparedSize)}
                                  </span>
                                  {item.metadataStripped && (
                                    <span className="text-[var(--pt-success)]">
                                      · {copy.exifStrippedShort}
                                    </span>
                                  )}
                                  {item.watermarked && (
                                    <span className="text-[var(--pt-accent)]">
                                      · {copy.watermarkedShort}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeDraftAttachment(item.uid)}
                            className="shrink-0 p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-danger)]"
                            aria-label="Remove file"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Smart Photo Privacy & Anti-Misuse Watermark Bar (only when images attached) */}
                    {hasImages && (
                      <div
                        className="space-y-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <ToolToggle
                            checked={watermarkEnabled}
                            onChange={(checked) => {
                              setWatermarkEnabled(checked)
                              if (checked && !watermarkText.trim()) {
                                setWatermarkText(copy.watermarkPlaceholder)
                              }
                            }}
                            label={copy.watermarkToggle}
                          />
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--pt-success)]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{copy.photoExifStripped}</span>
                          </span>
                        </div>

                        {watermarkEnabled && (
                          <div className="space-y-2 pt-1">
                            <ToolInput
                              value={watermarkText}
                              onChange={(e) => setWatermarkText(e.target.value)}
                              placeholder={copy.watermarkPlaceholder}
                              maxLength={48}
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {copy.watermarkPresets.map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => setWatermarkText(preset.value)}
                                  className="inline-flex items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                                >
                                  <Sparkles className="h-3 w-3" />
                                  <span>{preset.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Direct-Manipulation Rule Chips (Zero Dropdowns!) */}
                <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Chip 1: View Limit */}
                      <button
                        type="button"
                        aria-expanded={activeRulePanel === 'reads'}
                        onClick={() =>
                          setActiveRulePanel((prev) => (prev === 'reads' ? null : 'reads'))
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          activeRulePanel === 'reads'
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                            : maxReads !== 1
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Flame className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {maxReads <= 1
                            ? copy.policySummaryBurnOnce
                            : copy.policySummaryViews(maxReads)}
                        </span>
                      </button>

                      {/* Chip 2: Auto-Expire TTL */}
                      <button
                        type="button"
                        aria-expanded={activeRulePanel === 'ttl'}
                        onClick={() =>
                          setActiveRulePanel((prev) => (prev === 'ttl' ? null : 'ttl'))
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          activeRulePanel === 'ttl'
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                            : ttlMs !== String(60 * 60 * 1000)
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.policySummaryTtl(copy.ttlNames[activeTtlKey])}</span>
                      </button>

                      {/* Chip 3: Optional PIN */}
                      {!rawCurlMode && (
                        <button
                          type="button"
                          aria-expanded={activeRulePanel === 'pin'}
                          onClick={() =>
                            setActiveRulePanel((prev) => (prev === 'pin' ? null : 'pin'))
                          }
                          className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                            activeRulePanel === 'pin'
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                              : passphrase.trim()
                                ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {passphrase.trim() ? copy.policyPinActive : copy.policyPinAdd}
                          </span>
                        </button>
                      )}

                      {rawCurlMode && (
                        <ToolBadge tone="accent">
                          <Terminal className="h-3 w-3" />
                          <span>{copy.policyCurlActive}</span>
                        </ToolBadge>
                      )}
                    </div>

                    {/* Subtle More Options (Title + Geek curl) */}
                    <button
                      type="button"
                      aria-expanded={activeRulePanel === 'extra'}
                      onClick={() =>
                        setActiveRulePanel((prev) => (prev === 'extra' ? null : 'extra'))
                      }
                      className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs font-semibold transition-colors ${
                        activeRulePanel === 'extra' || labelText.trim() || rawCurlMode
                          ? 'text-[var(--pt-accent)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>
                        {activeRulePanel === 'extra'
                          ? copy.moreOptionsHide
                          : copy.moreOptionsShow}
                      </span>
                    </button>
                  </div>

                  {/* Inline Segmented Control: View Limit */}
                  {activeRulePanel === 'reads' && (
                    <div
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="pt-label">{copy.readsLabel}</span>
                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                          {copy.readsHint}
                        </span>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label={copy.readsLabel}
                        className="grid grid-cols-4 gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {READ_OPTIONS.map((n) => {
                          const active = maxReads === n
                          return (
                            <button
                              key={n}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setMaxReads(n)}
                              className={`min-h-[36px] cursor-pointer px-2 py-1.5 text-center text-xs font-semibold transition-all ${
                                active
                                  ? 'bg-[var(--pt-accent)] text-white shadow-sm'
                                  : 'text-[var(--pt-ink-soft)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]'
                              }`}
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              {copy.readsPill(n)}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Segmented Control: Auto-Expire TTL */}
                  {activeRulePanel === 'ttl' && (
                    <div
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="pt-label">{copy.ttlLabel}</span>
                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                          {rawCurlMode ? copy.ttlHintCurl : copy.ttlHint}
                        </span>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label={copy.ttlLabel}
                        className="grid grid-cols-4 gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {TTL_OPTIONS_E2EE.map((opt) => {
                          const active = ttlMs === opt.value
                          const disabled =
                            rawCurlMode && Number(opt.value) > 10 * 60 * 1000
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={disabled}
                              onClick={() => setTtlMs(opt.value)}
                              className={`min-h-[36px] cursor-pointer px-2 py-1.5 text-center text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-35 ${
                                active
                                  ? 'bg-[var(--pt-accent)] text-white shadow-sm'
                                  : 'text-[var(--pt-ink-soft)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]'
                              }`}
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              {copy.ttlNames[opt.key]}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline PIN Input with Peek Toggle */}
                  {activeRulePanel === 'pin' && !rawCurlMode && (
                    <div
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="pt-label">{copy.passphraseLabel}</span>
                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                          {copy.passphraseHint}
                        </span>
                      </div>
                      <div className="relative flex items-center">
                        <ToolInput
                          ref={composePinInputRef}
                          type={showComposePin ? 'text' : 'password'}
                          value={passphrase}
                          onChange={(e) => setPassphrase(e.target.value)}
                          placeholder={copy.passphrasePlaceholder}
                          autoComplete="new-password"
                          className="w-full pr-16"
                        />
                        <div className="absolute right-2 flex items-center gap-1">
                          {passphrase && (
                            <button
                              type="button"
                              onClick={() => setPassphrase('')}
                              aria-label={copy.clearPinAria}
                              className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowComposePin((v) => !v)}
                            aria-label={copy.togglePinAria}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                          >
                            {showComposePin ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Inline Extra Options (Label + Geek curl) */}
                  {activeRulePanel === 'extra' && (
                    <div
                      className="space-y-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {!rawCurlMode && (
                        <ToolField label={copy.titleLabel}>
                          <ToolInput
                            value={labelText}
                            onChange={(e) => setLabelText(e.target.value)}
                            placeholder={copy.titlePlaceholder}
                            maxLength={80}
                          />
                        </ToolField>
                      )}

                      <div className={rawCurlMode ? '' : 'border-t border-[var(--pt-border-subtle)] pt-2.5'}>
                        {attachments.length > 0 ? (
                          <p className="text-xs text-[var(--pt-ink-muted)]">
                            {copy.rawCurlDisabledWithFiles}
                          </p>
                        ) : (
                          <div className="space-y-2">
                            <ToolToggle
                              checked={rawCurlMode}
                              onChange={setRawCurlMode}
                              label={copy.rawCurlToggle}
                            />
                            {rawCurlMode && (
                              <p className="text-xs text-[var(--pt-ink-soft)]">
                                {copy.rawCurlWarn}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {composeError && (
                  <div
                    className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {composeError}
                  </div>
                )}

                {/* One Big Primary Action */}
                <div className="pt-1">
                  <ToolButton
                    variant="primary"
                    disabled={busy || isPreparingImages || !hasAnyContent || isOverLimit}
                    onClick={() => void handleSealEnvelope()}
                    className="w-full justify-center py-2.5 text-sm sm:w-auto sm:px-6"
                  >
                    <Lock className="h-4 w-4" />
                    <span>
                      {isPreparingImages
                        ? copy.preparingImagesBtn
                        : busy
                          ? copy.sealingBtn
                          : copy.sealBtn}
                    </span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: OPEN / RECEIVE ENVELOPE                                        */}
      {/* ===================================================================== */}
      {tab === 'open' && (
        <div className="space-y-5">
          {wipedScreen && (
            <ToolPanel>
              <div className="flex flex-wrap items-center justify-between gap-3 py-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pt-success)]">
                  <EyeOff className="h-4 w-4" />
                  <span>{copy.wipedNotice}</span>
                </div>
                <div className="flex gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setWipedScreen(false)
                      setTab('send')
                    }}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>{copy.tabSend}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => handleResetOpen(false)}
                  >
                    <span>{copy.retrieveAnotherBtn}</span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          )}

          {!peekMeta && !revealed && !wipedScreen && (
            <ToolPanel title={copy.openTitle}>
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

          {/* Sealed Envelope Gate (Link-preview safe!) */}
          {peekMeta && (
            <ToolPanel
              title={
                peekMeta.hasPassphrase ? copy.envelopeGatePinTitle : copy.envelopeGateTitle
              }
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleResetOpen(false)}
                >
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
                    <Flame className="h-3 w-3" />
                    <span>{copy.readsRemaining(peekMeta.remainingReads)}</span>
                  </ToolBadge>
                  <ToolBadge tone="neutral">{formatBytes(peekMeta.sizeBytes)}</ToolBadge>
                  <ToolBadge tone="neutral">
                    {copy.expiresIn(
                      Math.max(1, Math.round((peekMeta.expiresAt - Date.now()) / 60000)),
                    )}
                  </ToolBadge>
                </div>

                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {peekMeta.hasPassphrase && peekMeta.hasPassVerifier
                    ? copy.envelopeGatePinDesc
                    : copy.envelopeGateDesc}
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

                <ToolButton
                  type="submit"
                  variant="primary"
                  disabled={openBusy || (peekMeta.hasPassphrase && !openPassphrase.trim())}
                  className="w-full justify-center py-2.5 text-sm sm:w-auto sm:px-6"
                >
                  <MailOpen className="h-4 w-4" />
                  <span>
                    {openBusy
                      ? copy.unsealingBtn
                      : peekMeta.remainingReads <= 1
                        ? copy.unsealBurnBtn
                        : copy.unsealViewsBtn(peekMeta.remainingReads)}
                  </span>
                </ToolButton>
              </form>
            </ToolPanel>
          )}

          {/* Revealed Content (Optimized for Mobile / WeChat) */}
          {revealed && (
            <ToolPanel
              title={revealed.label || copy.revealedTitle}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ToolBadge tone={revealed.burned ? 'danger' : 'success'}>
                    {revealed.burned
                      ? copy.revealedBurnedBadge
                      : copy.revealedRemainingBadge(revealed.remainingReads)}
                  </ToolBadge>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleResetOpen(true)}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>{copy.wipeScreenBtn}</span>
                  </ToolButton>
                </div>
              }
            >
              <div className="space-y-5">
                {/* Gentle stay-on-screen warning */}
                <div
                  className="flex items-start gap-2 border border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs text-[var(--pt-ink-soft)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.revealedStayNotice}</span>
                </div>

                {/* Revealed Text */}
                {revealed.text && (
                  <div className="space-y-3">
                    <pre
                      className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-sm leading-relaxed text-[var(--pt-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {revealed.text}
                    </pre>

                    {/* Quick 1-tap copy chips when text is structured key:value lines */}
                    {quickCopyLines.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {quickCopyLines.map((row, idx) => {
                          const key = `line-${idx}`
                          return (
                            <div
                              key={`${row.label}-${idx}`}
                              className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2"
                              style={{ borderRadius: 'var(--pt-radius-input)' }}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] text-[var(--pt-ink-muted)]">
                                  {row.label}
                                </div>
                                <div className="truncate pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                                  {row.value}
                                </div>
                              </div>
                              <ToolButton
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleCopy(row.value, key)}
                              >
                                {copiedKey === key ? (
                                  <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {copiedKey === key ? copy.copied : copy.copyLineBtn}
                                </span>
                              </ToolButton>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => void handleCopy(revealed.text, 'revealed-text')}
                      >
                        {copiedKey === 'revealed-text' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedKey === 'revealed-text' ? copy.copied : copy.copyTextBtn}
                        </span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadRevealedText}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadTextBtn}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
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
                        onClick={() =>
                          dispatchOmniTrigger({ kind: 'paste-text', text: revealed.text })
                        }
                      >
                        <span>{copy.sendToOmni}</span>
                      </ToolButton>
                    </div>
                  </div>
                )}

                {/* Revealed Images Gallery (WeChat long-press native friendly!) */}
                {revealedImages.length > 0 && (
                  <div className="space-y-3">
                    {isMobileOrChat && (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--pt-accent)]">
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>{copy.wechatLongPressTip}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {revealedImages.map((img) => (
                        <div
                          key={img.uid}
                          className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <div className="relative bg-black/5">
                            <img
                              src={img.url}
                              alt={img.name}
                              onClick={() => setLightboxUrl(img.url)}
                              className="max-h-80 w-full cursor-zoom-in object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                                {img.name}
                              </div>
                              <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                                {formatBytes(img.size)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <ToolButton
                                variant="ghost"
                                size="sm"
                                onClick={() => setLightboxUrl(img.url)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </ToolButton>
                              <ToolButton
                                variant="secondary"
                                size="sm"
                                onClick={() => downloadBlob(img.blob, img.name)}
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>{copy.saveImageBtn}</span>
                              </ToolButton>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Revealed Other Files */}
                {revealedOtherFiles.length > 0 && (
                  <div className="space-y-2">
                    {revealedOtherFiles.map((file) => (
                      <div
                        key={file.uid}
                        className="flex items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-3"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-5 w-5 shrink-0 text-[var(--pt-accent)]" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {file.name}
                            </div>
                            <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                              {formatBytes(file.size)}
                            </div>
                          </div>
                        </div>
                        <ToolButton
                          variant="primary"
                          size="sm"
                          onClick={() => downloadBlob(file.blob, file.name)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadFileBtn}</span>
                        </ToolButton>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ToolPanel>
          )}
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label="Close preview"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Preview"
            className="max-h-[90vh] max-w-[95vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Always-Visible Plain-Language Trust Explainer */}
      <section
        className="space-y-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-4"
        style={{ borderRadius: 'var(--pt-radius-input)' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pt-ink-soft)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
          <span>{copy.howHeading}</span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {copy.howSteps.map((step, idx) => (
            <div
              key={step.title}
              className="space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="text-xs font-bold text-[var(--pt-accent)]">
                0{idx + 1} · {step.title}
              </div>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <ToolCoCreationSection
        toolId="drop"
        toolName={copy.title}
        toolCode="E2EE"
        categoryId="crypto"
      />
    </div>
  )
}
