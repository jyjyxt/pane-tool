import type { LocaleId } from '#/i18n/types'
import { MAX_DROP_FILES } from '#/tools/drop/dropCrypto'

export const TTL_OPTIONS_E2EE = [
  { value: String(5 * 60 * 1000), key: 'm5' as const },
  { value: String(10 * 60 * 1000), key: 'm10' as const },
  { value: String(60 * 60 * 1000), key: 'h1' as const },
  { value: String(24 * 60 * 60 * 1000), key: 'h24' as const },
]

export const READ_OPTIONS = [1, 3, 5, 10]

export interface DropCopySchema {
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
  watermarkDateToggle: string
  watermarkPlaceholder: string
  watermarkPresets: ReadonlyArray<{ label: string; value: string }>
  redactBtn: string
  redactedShort: string
  redactModalTitle: string
  redactModalHint: string
  redactModeMosaic: string
  redactModeSolid: string
  redactBrushSmall: string
  redactBrushMedium: string
  redactBrushLarge: string
  redactUndoBtn: string
  redactClearBtn: string
  redactCancelBtn: string
  redactApplyBtn: string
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
  statusClaiming: string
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
  pickupSecurityTipNoPin: string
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
  retryDownloadBtn: string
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
  networkRetryErr: string
  rateLimitErr: string
  notFoundErr: string
  // Plain-language trust explainer
  howHeading: string
  howSteps: ReadonlyArray<{ title: string; desc: string }>
  specsEyebrow: string
  specsTitle: string
  specs: ReadonlyArray<{ label: string; value: string }>
  faqEyebrow: string
  faqTitle: string
  airpaneLinkBtn: string
  faqs: ReadonlyArray<{ q: string; a: string }>
  // Misc
  expiresIn: (m: number) => string
  readsRemaining: (n: number) => string
  processingLabel: string
  exifStrippedShort: string
  watermarkedShort: string
}

export const DROP_COPY: Record<LocaleId, DropCopySchema> = {
  'zh-CN': {
    backCatalog: '返回工具目录',
    badgeLocalLock: '发前本地加密',
    badgeAutoBurn: '看完自动销毁',
    badgeWeChatReady: '聊天点开即看',
    title: '无痕闪传 — 密码与文件阅后即焚',
    subtitle:
      '不想留在微信、飞书、钉钉、Slack、Discord 等聊天记录里？密码、证件照、截图与文件发前本地加密，对方看完立刻销毁。',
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
    watermarkDateToggle: '自动带今日日期',
    watermarkPlaceholder: '仅供本次办理使用，他用无效',
    watermarkPresets: [
      { label: '租房专用', value: '仅供租房办理使用，他用无效' },
      { label: '入职办理', value: '仅供入职办理使用，他用无效' },
      { label: '报销专用', value: '仅供报销审核使用，他用无效' },
    ],
    redactBtn: '打码',
    redactedShort: '已打码',
    redactModalTitle: '涂抹打码（永久像素覆盖）',
    redactModalHint: '用手指或鼠标涂抹身份证号、住址、卡号等敏感区域，打码后将不可逆写入加密图。',
    redactModeMosaic: '马赛克',
    redactModeSolid: '黑条涂黑',
    redactBrushSmall: '细',
    redactBrushMedium: '中',
    redactBrushLarge: '粗',
    redactUndoBtn: '撤销',
    redactClearBtn: '清空',
    redactCancelBtn: '取消',
    redactApplyBtn: '完成打码',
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
    rawCurlWarn:
      '开启后文本将以明文暂存最多 10 分钟，便于无浏览器 Linux 终端直接 curl 拉取，高敏密码请勿开启。',
    rawCurlDisabledWithFiles: '已添加文件，仅支持端到端加密模式。',
    sealBtn: '生成无痕闪传',
    sealingBtn: '正在本地加密装袋…',
    preparingImagesBtn: '正在处理照片…',
    resultTitle: '已本地加密封装，去微信 / 飞书 / Slack 发给对方吧',
    statusWaiting: (mins, reads) =>
      `等待对方拆开 · 约 ${mins} 分钟后自动过期 · 剩余 ${reads} 次查看`,
    statusClaiming: '对方正在下载拆封中，完成后将立刻物理销毁…',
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
    pickupCodeTitle: '6 位取件码（免登录跨设备取件）',
    pickupSecurityTipNoPin: '短码主打方便手输与口头报码；如传极高敏密钥，建议搭配取件密码或直接发上方完整链接。',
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
    retryDownloadBtn: '重新下载并拆开',
    switchCodeBtn: '换一个取件码',
    revealedTitle: '内容已解密',
    revealedBurnedBadge: '服务器已彻底销毁',
    revealedRemainingBadge: (n) => `剩余 ${n} 次可看`,
    revealedStayNotice:
      '内容目前仅保留在你的屏幕上，关闭或刷新页面后将无法再次查看，请先复制或保存。',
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
    networkRetryErr: '网络波动导致下载中断，信封已为你临时锁定 60 秒，点击下方重试不会误烧。',
    rateLimitErr: '操作过于频繁，请稍等一分钟再试。',
    notFoundErr: '信封不存在、已过期，或已经被对方拆开销毁了。',
    howHeading: '为什么微信、飞书、Slack 和服务器都看不到你的内容？',
    howSteps: [
      {
        title: '离开手机/电脑前就已经锁死',
        desc: '你的文字、照片和文件会在当前浏览器里直接加密成乱码再上传，连文件名都不会明文发给服务器。',
      },
      {
        title: '钥匙只在你的链接或取件码里',
        desc: '解密钥匙藏在网址 # 号后面，按浏览器规则绝不会发给服务器；打开瞬间自动清除地址栏痕迹，聊天记录也只剩空链接。',
      },
      {
        title: '下载确认后物理清除，弱网不误烧',
        desc: '单次查看在下载中途断网会自动短锁 60 秒供当前设备重试；一旦解密完成或被你撤回，服务器立刻物理删除不留备份。',
      },
    ],
    specsEyebrow: '规格与安全保障',
    specsTitle: '常见问题与使用边界',
    specs: [
      { label: '本地加密', value: 'AES-256-GCM · 密钥仅在 # 链接片段' },
      { label: '单次上限', value: '文字 + 最多 5 个文件 · 合计 5 MB' },
      { label: '自动销毁', value: '5 分钟 / 10 分钟 / 1 小时 / 24 小时 · 支持撤回' },
      { label: '证件照防护', value: '自动去 GPS/EXIF · 防盗水印 · 永久像素打码' },
    ],
    faqEyebrow: '常见疑问 · 零知识分享',
    faqTitle: '关于无痕闪传的 5 个核心问题',
    airpaneLinkBtn: '要传原图或大文件夹？前往 AirPane (/airpane)',
    faqs: [
      {
        q: '链接发到微信、飞书、Slack、Telegram 后，聊天软件自动抓取预览会不会把「阅后即焚」提前烧掉？',
        a: '不会。打开链接只会先展示一个不消耗次数的确认门页，只有真人点击「拆开查看」（如有取件密码还需输入密码）才会解密并销毁。即使手机弱网下载中断，系统也会为当前浏览器独占锁定 60 秒供重试，不会误烧。',
      },
      {
        q: '文件大小上限是多少？没人打开的话多久自动销毁？',
        a: '单份无痕闪传支持文字加最多 5 个文件、总计 5 MB 以内。无人查看的过期时间可选 5 分钟、10 分钟、1 小时（默认）或 24 小时——达到查看次数、到期或你主动点击「撤回」时，服务器都会立刻物理清除密文。',
      },
      {
        q: '零知识加密和直接发聊天记录，或者 OneTimeSecret / Privnote 相比差在哪？',
        a: '聊天软件会在服务器和多端设备长期保留可检索的明文记录。与只传纯文本的 OneTimeSecret / Privnote 不同，无痕闪传在浏览器本地用 AES-256-GCM 同时加密密码、.env 密钥、证件照和文件（密钥仅留在 URL # 片段不发服务器），并自带自动去 GPS/EXIF、防盗水印和永久打码。',
      },
      {
        q: '取件密码输错了，或者链接发错群聊了怎么办？',
        a: '如果设置了可选取件密码，对方最多可重试 5 次，手抖输错不会直接烧毁；如果发错人或群聊，在发件结果页点「发错了，立刻撤回」，密文会在对方拆开前立刻销毁失效。',
      },
      {
        q: '什么时候用无痕闪传（/drop），什么时候用 AirPane（/airpane）？',
        a: '需要异步给对方发密码、API 密钥、证件照或 5 MB 以内敏感文件并阅后即焚时，用无痕闪传（/drop）；双方设备同时在线、要无损传原图、大视频或整个文件夹且不限大小时，用 AirPane（/airpane）。',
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
    title: 'GhostDrop — Share Passwords & Files Once',
    subtitle:
      'Free zero-knowledge alternative to OneTimeSecret & Privnote — send self-destructing passwords, .env keys, ID photos & files (up to 5 MB) out of Slack, Discord, Teams & WeChat history.',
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
    watermarkDateToggle: 'Include today’s date',
    watermarkPlaceholder: 'For verification use only',
    watermarkPresets: [
      { label: 'Rental', value: 'For rental application only' },
      { label: 'Onboarding', value: 'For HR onboarding only' },
      { label: 'Reimbursement', value: 'For expense verification only' },
    ],
    redactBtn: 'Redact',
    redactedShort: 'Redacted',
    redactModalTitle: 'Brush to Redact (Permanent Pixels)',
    redactModalHint:
      'Drag over ID numbers, addresses, or card digits. Strokes are burned irreversibly into pixels before encryption.',
    redactModeMosaic: 'Mosaic',
    redactModeSolid: 'Black Bar',
    redactBrushSmall: 'S',
    redactBrushMedium: 'M',
    redactBrushLarge: 'L',
    redactUndoBtn: 'Undo',
    redactClearBtn: 'Clear',
    redactCancelBtn: 'Cancel',
    redactApplyBtn: 'Apply Redaction',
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
    statusClaiming: 'Recipient is downloading & decrypting — will burn on completion…',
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
    pickupCodeTitle: '6-Char Pickup Code (Cross-Device Shortcut)',
    pickupSecurityTipNoPin:
      'Short codes prioritize fast verbal/cross-device entry; for ultra-sensitive secrets, add an extra passcode or share the full link above.',
    copyCodeBtn: 'Copy Code Only',
    copyCodeWeChatBtn: 'Copy Link & Note',
    shareQrLabel: 'Scan on Phone',
    copyCurlBtn: 'Copy curl Command',
    zeroKnowledgeNote:
      'The key only lives in this link/code — closing this tab cannot be recovered by the server.',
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
    retryDownloadBtn: 'Retry Download',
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
    missingFragmentErr:
      'Missing decryption key (#k=...) in the link. Ask the sender for the complete link.',
    wrongPassErr: 'Decryption failed — check the complete link or passcode.',
    wrongPassRetryErr: (n) => `Incorrect passcode. Envelope NOT burned (${n} attempt(s) left).`,
    wrongPassBurnedErr: 'Too many wrong passcode attempts — envelope burned for safety.',
    networkRetryErr:
      'Network hiccup interrupted the download. The envelope is locked exclusively to your browser for 60s — tap retry safely without losing it.',
    rateLimitErr: 'Too many requests. Please wait a minute and try again.',
    notFoundErr: 'Envelope not found, expired, or already opened and burned.',
    howHeading: 'Why can’t Slack, Discord, WeChat, or our server see your content?',
    howSteps: [
      {
        title: 'Locked Before Leaving Your Device',
        desc: 'Your text, photos, and files are packed and encrypted with AES-256-GCM inside your browser before upload — even filenames stay hidden.',
      },
      {
        title: 'Key Stays in Your Link or Code',
        desc: 'The decryption key sits after # in the URL, never sent to servers, and is scrubbed from your address bar as soon as you open the page.',
      },
      {
        title: 'Ack-Burned on Delivery, Safe on Flaky 4G',
        desc: 'Final downloads hold a 60s single-session retry lock against mobile drops, then permanently unlink the encrypted blob the instant decryption completes.',
      },
    ],
    specsEyebrow: 'Specs & Limits',
    specsTitle: 'Zero-Knowledge Sharing at a Glance',
    specs: [
      { label: 'Encryption', value: 'AES-256-GCM · Key stays in URL #fragment' },
      { label: 'Payload Limit', value: 'Text + up to 5 files · 5 MB max' },
      { label: 'Auto-Expire', value: '5m / 10m / 1h / 24h · Instant revoke' },
      { label: 'ID Photo Guard', value: 'Auto EXIF strip · Watermark · Pixel redact' },
    ],
    faqEyebrow: 'FAQ · Trust & Practical Limits',
    faqTitle: 'Common Questions About GhostDrop',
    airpaneLinkBtn: 'Need large P2P file/folder transfer? Open AirPane',
    faqs: [
      {
        q: 'Will Slack, Discord, Teams, Telegram, or WeChat link previews accidentally burn a one-time link?',
        a: 'No. Opening the URL only shows a non-destructive preview gate—nothing is decrypted or burned until a human clicks "Open & Burn Now" (and enters the optional passcode if set). On flaky mobile networks, a 60-second single-session retry lock also prevents losing the secret mid-download.',
      },
      {
        q: 'What is the file size limit, and how long do unopened links stay available?',
        a: 'Each GhostDrop envelope holds text plus up to 5 files totaling up to 5 MB. You can set auto-expiration to 5 minutes, 10 minutes, 1 hour (default), or 24 hours. Reaching the view limit, expiring, or clicking Revoke permanently deletes the encrypted blob from the server.',
      },
      {
        q: 'How is zero-knowledge sharing different from pasting passwords in chat or using OneTimeSecret / Privnote?',
        a: 'Chat apps store searchable plaintext logs across servers and synced devices. Unlike text-only tools such as OneTimeSecret or Privnote, GhostDrop encrypts both secrets (.env files, API keys, passwords) and sensitive photos or documents locally with AES-256-GCM (key stays in the URL #fragment, never sent to servers), while also stripping photo GPS/EXIF metadata and supporting anti-misuse watermarks and permanent redaction.',
      },
      {
        q: 'What if I enter the wrong passcode or paste the link into the wrong chat?',
        a: 'Optional passcodes allow up to 5 retries before burning, so a typo will not destroy the drop. If you sent a link to the wrong person or group chat, click "Revoke now" on your sender screen to wipe it immediately before it is opened.',
      },
      {
        q: 'When should I use GhostDrop vs AirPane (/airpane)?',
        a: 'Use GhostDrop (/drop) for asynchronous sharing of passwords, API keys, ID photos, or small files under 5 MB that must self-destruct after reading. Use AirPane (/airpane) when both devices are online and you want to transfer full-quality photos, large videos, or whole folders directly peer-to-peer with no size cap.',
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
    title: 'ゴースト転送 — 閲覧後に消える暗号化共有',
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
    watermarkDateToggle: '今日の日付を自動追加',
    watermarkPlaceholder: '本人確認のみ使用可・転用禁止',
    watermarkPresets: [
      { label: '賃貸手続き', value: '賃貸手続きのみ使用可' },
      { label: '入社手続き', value: '入社手続きのみ使用可' },
      { label: '経費精算', value: '経費精算のみ使用可' },
    ],
    redactBtn: '黒塗り',
    redactedShort: 'マスキング済',
    redactModalTitle: 'なぞってモザイク・黒塗り（復元不可）',
    redactModalHint: '住所や番号などをなぞって隠せます。暗号化前にピクセルへ永久書き込みされます。',
    redactModeMosaic: 'モザイク',
    redactModeSolid: '黒塗り',
    redactBrushSmall: '細',
    redactBrushMedium: '中',
    redactBrushLarge: '太',
    redactUndoBtn: '元に戻す',
    redactClearBtn: 'すべて消去',
    redactCancelBtn: 'キャンセル',
    redactApplyBtn: '適用する',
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
    statusClaiming: '相手がダウンロード・復号中（完了後に完全消去されます）…',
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
    pickupCodeTitle: '6桁受取コード（別端末ショートカット）',
    pickupSecurityTipNoPin:
      '短いコードは手入力・口頭共有向けです。極めて機密性の高い情報は合言葉を設定するか、上の完全リンクをご利用ください。',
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
    retryDownloadBtn: '再ダウンロードして開封',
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
    missingFragmentErr:
      'リンクに復号鍵 (#k=...) がありません。完全なリンクを送信者に確認してください。',
    wrongPassErr: '復号に失敗しました。リンクまたは合言葉を確認してください。',
    wrongPassRetryErr: (n) => `合言葉が違います。まだ消去されていません（残り ${n} 回）。`,
    wrongPassBurnedErr: '試行上限を超えたため、安全のため自動消去されました。',
    networkRetryErr:
      '通信エラーで中断されました。このブラウザ専用に 60 秒ロックされているため、安全に再試行できます。',
    rateLimitErr: '操作回数が上限に達しました。1分ほど待ってから再試行してください。',
    notFoundErr: '封筒が見つからないか、期限切れ・すでに開封済みです。',
    howHeading: 'なぜ LINE・Slack・Teams・Discord やサーバーも中身を見られないの？',
    howSteps: [
      {
        title: '送信前に端末内で暗号化',
        desc: 'テキスト・写真・ファイル名まですべてブラウザ内で AES-256-GCM 暗号化してから送信します。',
      },
      {
        title: '鍵は URL の # 以降だけ',
        desc: '復号鍵はサーバーに送信されない # フラグメントに保持され、開いた瞬間にアドレスバーからも自動消去されます。',
      },
      {
        title: '受信確認後に物理削除・不安定回線でも安心',
        desc: '1回限定でもダウンロード中断時は60秒間この端末専用で再試行でき、復号完了と同時にディスクから完全削除されます。',
      },
    ],
    specsEyebrow: '仕様と上限',
    specsTitle: 'ゼロ知識共有の主な仕様',
    specs: [
      { label: 'ローカル暗号化', value: 'AES-256-GCM · 鍵は URL # 以降のみ' },
      { label: '容量上限', value: 'テキスト＋最大 5 ファイル · 合計 5 MB' },
      { label: '自動消去', value: '5分 / 10分 / 1時間 / 24時間 · 即時取消可' },
      { label: '身分証保護', value: 'EXIF 自動削除 · 透かし · 永久マスキング' },
    ],
    faqEyebrow: 'よくある質問',
    faqTitle: 'ゴースト転送に関する 5 つの質問',
    airpaneLinkBtn: '大容量ファイル・フォルダ直結転送は AirPane (/airpane) へ',
    faqs: [
      {
        q: 'Slack・LINE・Teams・Discord・WeChat のリンクプレビューで「1回限り」が誤消去されませんか？',
        a: 'いいえ。URL を開くだけでは確認画面が表示されるだけで、人が「開封する」ボタンを押すまで復号も消去も行われません。回線断でも 60 秒間は同一ブラウザ専用にロックされ安全に再試行できます。',
      },
      {
        q: 'ファイルサイズ上限と未開封時の保管期限は？',
        a: 'テキストと最大 5 ファイル・合計 5 MB まで送れます。未開封時の自動消去は 5 分・10 分・1 時間（初期値）・24 時間から選択でき、回数到達・期限切れ・取り消しのいずれかでサーバーから完全削除されます。',
      },
      {
        q: 'チャット直貼りや OneTimeSecret / Privnote と何が違いますか？',
        a: 'チャット履歴はサーバーや複数端末に平文で残ります。テキスト専用の OneTimeSecret / Privnote と違い、ゴースト転送はパスワードや .env だけでなく身分証写真やファイルもブラウザ内で AES-256-GCM 暗号化し、GPS/EXIF 削除・透かし・黒塗りにも対応します。',
      },
      {
        q: '合言葉を間違えたり、別のチャットに誤送信したら？',
        a: '合言葉は 5 回までやり直せるため入力ミスで即消去されません。誤送信した場合は送信完了画面の「今すぐ取り消す」で開封前に即座に無効化できます。',
      },
      {
        q: 'ゴースト転送（/drop）と AirPane（/airpane）の使い分けは？',
        a: 'パスワード・API キー・身分証写真など 5 MB 以下の機密を非同期で安全に送るならゴースト転送（/drop）。両端末がオンラインで原寸写真・大容量動画・フォルダをサイズ上限なしで直接送るなら AirPane（/airpane）をご利用ください。',
      },
    ],
    expiresIn: (m) => `あと約 ${m} 分`,
    readsRemaining: (n) => (n <= 1 ? '1回のみ' : `残り ${n} 回`),
    processingLabel: '処理中…',
    exifStrippedShort: '位置情報削除済',
    watermarkedShort: '透かし済',
  },
}
