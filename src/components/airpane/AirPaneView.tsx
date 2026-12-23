import { Link } from '@tanstack/react-router'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Laptop,
  Link2,
  Maximize2,
  Paperclip,
  Pause,
  PenTool,
  Play,
  Radio,
  RefreshCw,
  ScanLine,
  Send,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Trash2,
  Unplug,
  Upload,
  Wifi,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AirPaneBarcodeScanner,
  AirPaneSignaturePad,
} from '#/components/airpane/AirPanePeripherals'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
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
import { useAirPane } from '#/store/AirPaneProvider'
import type {
  AirPaneConnectionState,
  AirPaneNetworkPath,
  AirPaneTransferStatus,
} from '#/tools/airpane/airpaneClient'
import {
  formatRoomCode,
  type AirPaneRemoteCommand,
  type AirPaneTextIntent,
} from '#/tools/airpane/airpaneProtocol'
import { formatBytes } from '#/tools/image/imageUtils'
import { useRelayedFiles, useRelayedText } from '#/tools/omni/payloadRelay'

type TargetRouteId =
  | ''
  | 'image-ocr'
  | 'image-bg-remover'
  | 'airlock'
  | 'pdf-signature'
  | 'image-compressor'
  | 'workflows'

const AIRPANE_COPY: Record<
  LocaleId,
  {
    backCatalog: string
    eyebrow: string
    title: string
    subtitle: string
    badgeP2P: string
    badgeDtls: string
    crossNetworkNoticeTitle: string
    crossNetworkNoticeBody: string
    networkPathLabels: Record<AirPaneNetworkPath, string>
    hostEyebrow: string
    hostTitle: string
    hostHint: string
    startHostBtn: string
    regenerateBtn: string
    waitingPeer: string
    connectingPeer: string
    copyJoinLink: string
    copied: string
    openSelfTest: string
    joinEyebrow: string
    joinTitle: string
    joinHint: string
    codeLabel: string
    codePlaceholder: string
    joinBtn: string
    joinConnecting: string
    cancelJoinBtn: string
    clearCodeAria: string
    connectedWith: string
    reconnectingBanner: string
    reconnectingHint: string
    retryNowBtn: string
    enterNewCodeBtn: string
    sasLabel: string
    disconnect: string
    autoRouteToggle: string
    stagedBanner: (count: number) => string
    beamStagedNow: string
    pauseBtn: string
    resumeBtn: string
    cancelBtn: string
    resumedBadge: (pct: number) => string
    transferStatusLabels: Record<AirPaneTransferStatus, string>
    cachedPartialsTitle: string
    cachedPartialsHint: string
    clearCacheBtn: string
    cachedPctLabel: (pct: number) => string
    scannerEyebrow: string
    scannerTitle: string
    cameraScanBtn: string
    pickFilesBtn: string
    dropHint: string
    targetToolLabel: string
    targetOptions: Record<TargetRouteId, string>
    textEyebrow: string
    textTitle: string
    textPlaceholder: string
    textIntentLabel: string
    intentNone: string
    intentMagnifier: string
    intentAirlock: string
    sendTextBtn: string
    remoteEyebrow: string
    remoteTitle: string
    remoteHint: string
    remoteMagnifier: string
    remotePomodoro: string
    remoteStopwatch: string
    remoteDice: string
    remoteWheel: string
    remotePing: string
    remoteSentToast: (label: string) => string
    transfersEyebrow: string
    transfersTitle: string
    inboxEyebrow: string
    inboxTitle: string
    inboxEmpty: string
    downloadFile: string
    downloadAllFiles: (count: number) => string
    openLink: string
    openInOcr: string
    openInCutout: string
    openInAirlock: string
    openInRecipes: string
    openInOmni: string
    openInMagnifier: string
    copyText: string
    pasteShortcutHint: string
    pastedFilesToast: (count: number) => string
    autoBeamedStagedToast: (count: number) => string
    fromScannerTag: string
    directionSend: string
    directionReceive: string
    statStatus: string
    statFiles: string
    statBytes: string
    statusLabels: Record<AirPaneConnectionState, string>
    errorHints: {
      expired: string
      alreadyPaired: string
      hostNoResponse: string
      natFailed: string
      invalidCode: string
      unreachable: string
      interrupted: string
    }
    rulesEyebrow: string
    rulesTitle: string
    rules: ReadonlyArray<{ title: string; detail: string }>
    faqEyebrow: string
    faqTitle: string
    faqCauseLabel: string
    faqFixLabel: string
    faqs: ReadonlyArray<{ symptom: string; cause: string; fix: string }>
  }
> = {
  en: {
    backCatalog: 'Back to Catalog',
    eyebrow: 'AirPane · Zero-Cloud P2P Wormhole',
    title: 'AirPane — Local WebRTC Device Bridge & Wireless Scanner',
    subtitle:
      'Pair phone & desktop with one QR scan over end-to-end encrypted WebRTC DataChannel. Beam full-resolution photos, PDFs, clipboards, or scan documents directly into Desktop OCR & AI Cutout — 0 file bytes touch any server.',
    badgeP2P: 'WebRTC Direct P2P',
    badgeDtls: '0 B Server Storage',
    crossNetworkNoticeTitle: 'Works across different Wi-Fi & 4G/5G — 0 file bytes touch the server',
    crossNetworkNoticeBody:
      'Only tiny handshake signals pass through the server to pair devices; files always transfer directly P2P. Same Wi-Fi runs at LAN speed, while different networks auto-punch via STUN (only strict corporate firewalls or symmetric NAT require the same Wi-Fi).',
    networkPathLabels: {
      lan: 'LAN Direct',
      'cross-network': 'Cross-Network P2P (0 Relay)',
      relay: 'Encrypted Relay',
      unknown: 'P2P Direct',
    },
    hostEyebrow: 'Option A · Host Device (Desktop)',
    hostTitle: 'Create Wormhole & Scan with Phone',
    hostHint:
      'Generate an ephemeral 6-character pairing room. Once WebRTC connects, signaling shuts down automatically and all transfers flow directly peer-to-peer.',
    startHostBtn: 'Open Wormhole QR',
    regenerateBtn: 'New Code',
    waitingPeer: 'Waiting for peer to scan QR or enter code…',
    connectingPeer: 'Negotiating encrypted P2P tunnel…',
    copyJoinLink: 'Copy Pairing Link',
    copied: 'Copied',
    openSelfTest: 'Try in 2nd Tab',
    joinEyebrow: 'Option B · Companion Device (Phone / 2nd Tab)',
    joinTitle: 'Join Existing Wormhole',
    joinHint:
      'Enter the 6-character code shown on your other device, or simply scan its QR code with your phone camera.',
    codeLabel: '6-Character Pairing Code',
    codePlaceholder: 'e.g. K7M-2P9',
    joinBtn: 'Connect Peer-to-Peer',
    joinConnecting: 'Connecting…',
    cancelJoinBtn: 'Cancel',
    clearCodeAria: 'Clear pairing code',
    connectedWith: 'Paired P2P with',
    reconnectingBanner: 'Reconnecting P2P automatically (no QR needed)…',
    reconnectingHint: 'Unfinished transfers will resume automatically once back online.',
    retryNowBtn: 'Retry Now',
    enterNewCodeBtn: 'Enter New Code',
    sasLabel: 'DTLS Seal',
    disconnect: 'Disconnect',
    autoRouteToggle: 'Auto-open incoming scanner tools on this device',
    stagedBanner: (n) => `${n} staged file(s) ready to beam to your paired device`,
    beamStagedNow: 'Beam Now',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    cancelBtn: 'Cancel',
    resumedBadge: (pct) => `Resumed from ${pct}%`,
    transferStatusLabels: {
      queued: 'Queued',
      negotiating: 'Checking resume…',
      transferring: 'Transferring',
      paused: 'Paused',
      interrupted: 'Waiting reconnect…',
      completed: 'Done',
      cancelled: 'Cancelled',
      failed: 'Failed',
    },
    cachedPartialsTitle: 'Saved Resume Checkpoints',
    cachedPartialsHint: 'Re-sending the same file automatically continues from these saved chunks.',
    clearCacheBtn: 'Clear Cache',
    cachedPctLabel: (pct) => `${pct}% cached`,
    scannerEyebrow: 'Lossless File & Camera Beam',
    scannerTitle: 'Wireless Scanner & Full-Res Transfer',
    cameraScanBtn: 'Snap Document / Photo',
    pickFilesBtn: 'Pick Any Files',
    dropHint: 'Or drag & drop photos, PDFs, videos, or folders anywhere in this box',
    targetToolLabel: 'Route on peer device',
    targetOptions: {
      '': 'Inbox (let peer choose)',
      'image-ocr': 'Local OCR (extract text)',
      'image-bg-remover': 'AI Cutout (remove background)',
      airlock: 'Privacy Airlock (redact screenshot)',
      'pdf-signature': 'PDF Signature',
      'image-compressor': 'Image Compressor',
      workflows: 'Image Recipe Pipeline',
    },
    textEyebrow: 'Instant Clipboard Beam',
    textTitle: 'Send Text, Links, or Code',
    textPlaceholder: 'Type or paste text, URLs, prompts, or code to beam instantly…',
    textIntentLabel: 'Action on peer',
    intentNone: 'Deliver to Inbox',
    intentMagnifier: 'Display on Giant Text Screen (F-31)',
    intentAirlock: 'Open in Privacy Airlock',
    sendTextBtn: 'Beam Text',
    remoteEyebrow: 'Companion Remote Pad',
    remoteTitle: 'Control Paired Device Tools',
    remoteHint:
      'Use your phone like a hardware deck to launch tools or flash text onto your desktop screen.',
    remoteMagnifier: 'Giant Display',
    remotePomodoro: 'Pomodoro',
    remoteStopwatch: 'Stopwatch',
    remoteDice: 'Dice Roller',
    remoteWheel: 'Spin Wheel',
    remotePing: 'Ping P2P',
    remoteSentToast: (label) => `Sent "${label}" to peer`,
    transfersEyebrow: 'Live Transfer Stream',
    transfersTitle: 'Active & Completed Transfers',
    inboxEyebrow: 'Received Feed',
    inboxTitle: 'Files & Clipboard From Peer',
    inboxEmpty:
      'Nothing received yet. Snap a photo on your phone, drop a file, or beam text to see it appear here instantaneously.',
    downloadFile: 'Save',
    downloadAllFiles: (n) => `Save All (${n})`,
    openLink: 'Open Link',
    openInOcr: 'OCR',
    openInCutout: 'Cutout',
    openInAirlock: 'Airlock',
    openInRecipes: 'Recipes',
    openInOmni: 'Omni',
    openInMagnifier: 'Giant Text',
    copyText: 'Copy',
    pasteShortcutHint: 'Tip: Press Cmd/Ctrl+V anywhere to beam screenshots or clipboard; Cmd/Ctrl+Enter sends text.',
    pastedFilesToast: (n) => `Beamed ${n} pasted file(s) ✓`,
    autoBeamedStagedToast: (n) => `Auto-beamed ${n} staged file(s) ✓`,
    fromScannerTag: 'SCAN',
    directionSend: 'SENT',
    directionReceive: 'RECV',
    statStatus: 'Tunnel',
    statFiles: 'Files Transferred',
    statBytes: 'Direct P2P Volume',
    statusLabels: {
      idle: 'Standby',
      creating: 'Opening…',
      'waiting-peer': 'Waiting QR',
      connecting: 'Handshaking',
      connected: 'P2P Direct',
      reconnecting: 'Reconnecting',
      disconnected: 'Closed',
      error: 'Error',
    },
    errorHints: {
      expired: 'Pairing room not found or expired. Click "New Code" to generate a fresh code.',
      alreadyPaired: 'This room is already paired with another device. Generate a new code.',
      hostNoResponse:
        'Host device did not respond (it may have closed or switched to a new code). Click "New Code" on the host device and try again.',
      natFailed:
        'Direct P2P handshake failed (strict NAT / corporate firewall blocked direct UDP, and AirPane never relays your files through a server). Connect both devices to the same Wi-Fi, turn on a phone hotspot, or temporarily pause VPN/proxy and try again.',
      invalidCode: 'Invalid pairing code. Enter the 6-character code shown on the host device.',
      unreachable: 'Unable to reach the signaling service. Please check your network and retry.',
      interrupted: 'P2P DataChannel was interrupted. Please reconnect.',
    },
    rulesEyebrow: 'How AirPane Works',
    rulesTitle: 'Core Rules & Privacy Model',
    rules: [
      {
        title: 'One-time 1-to-1 pairing code (15 min TTL)',
        detail:
          'Each 6-character code pairs exactly two devices. Desktop opens a QR automatically; mobile auto-connects as soon as 6 characters are entered or scanned.',
      },
      {
        title: '0 bytes of files touch any server (DTLS E2E)',
        detail:
          'The server only relays tiny WebRTC handshake metadata (kept briefly for seamless auto-reconnect until you disconnect or expire). Compare the 6-character DTLS Seal on both screens to verify end-to-end encryption.',
      },
      {
        title: 'Auto-reconnect & resumable streaming transfers',
        detail:
          'Navigating across PaneTool keeps your tunnel alive. If Wi-Fi blips, phone locks, or a tab reloads within 15 minutes, AirPane automatically reconnects without re-scanning QR and resumes unfinished files from local checkpoints.',
      },
      {
        title: 'Same Wi-Fi = LAN speed; cross-network = STUN traversal',
        detail:
          'When both devices share one Wi-Fi, traffic stays directly inside your local network at full LAN speed. Across different networks (e.g. Wi-Fi ↔ 5G), WebRTC attempts direct STUN hole-punching.',
      },
      {
        title: 'Shortcuts & streaming large files',
        detail:
          'Press Cmd/Ctrl+V anywhere on this page to beam screenshots, files, or clipboard text; Cmd/Ctrl+Enter sends text. Files stream in 60 KB chunks with IndexedDB checkpoints, supporting pause/resume and large files cleanly.',
      },
    ],
    faqEyebrow: 'Troubleshooting',
    faqTitle: 'Common Issues & Quick Fixes',
    faqCauseLabel: 'Cause: ',
    faqFixLabel: 'Fix: ',
    faqs: [
      {
        symptom: 'Stuck on "Handshaking" or shows "P2P handshake failed (NAT/firewall)"',
        cause:
          'Corporate/campus firewalls, strict symmetric NAT, VPN/proxy rules, or browser privacy extensions that block WebRTC UDP or local ICE candidates.',
        fix: 'Connect both devices to the same Wi-Fi, temporarily pause VPN/proxy or "Disable WebRTC" extensions, then click "New Code" and pair again.',
      },
      {
        symptom: 'Shows "Pairing room not found or expired" or "already paired"',
        cause:
          'The QR code exceeded its 15-minute window, the host tab was refreshed/closed, or another device already claimed that one-time code.',
        fix: 'Click "New Code" on the host device to generate a fresh QR code and scan again.',
      },
      {
        symptom: 'Scanning inside WeChat / Alipay / in-app browsers fails to connect or capture photos',
        cause:
          'In-app WebViews frequently restrict WebRTC DataChannels, camera file capture, or blob downloads.',
        fix: 'Scan with your phone system camera directly, or choose "Open in System Browser (Safari / Chrome)" from the top-right menu.',
      },
      {
        symptom: 'Pauses or reconnects after locking the phone or switching apps',
        cause:
          'iOS and Android suspend background browser tabs and pause WebRTC sockets after ~30–60 seconds to save battery.',
        fix: 'Unlock and return to the browser tab — AirPane automatically reconnects without re-scanning QR and resumes unfinished file transfers from the last checkpoint.',
      },
      {
        symptom: 'Quick "Send Clipboard" button reports blocked or empty',
        cause:
          'Safari and private windows require explicit permission before JavaScript can read the system clipboard.',
        fix: 'Allow clipboard access when prompted, or return to this page and press Cmd/Ctrl+V directly (paste events work without extra permission).',
      },
    ],
  },
  'zh-CN': {
    backCatalog: '返回工具目录',
    eyebrow: 'AirPane · 零云端双屏 P2P 虫洞',
    title: 'AirPane —— 手机 ↔ 电脑点对点直连与无线扫描仪',
    subtitle:
      '手机一扫二维码，基于端到端加密 WebRTC DataChannel 建立点对点直连（同 Wi-Fi 满速，不同 Wi-Fi / 4G·5G 也可直传）：无损互传原图/PDF/剪贴板，或手机拍合同直接飞进电脑「本地 OCR / AI 抠图 / 隐私打码」，文件 0 字节经过服务器。',
    badgeP2P: 'WebRTC 端到端直连',
    badgeDtls: '文件 0 字节过云',
    crossNetworkNoticeTitle: '支持不同 Wi-Fi / 4G·5G 跨网直传 · 仅握手过服务器，文件 0 中转',
    crossNetworkNoticeBody:
      '服务器只负责中转极小的配对信令，所有文件与文字均端到端直传：同 Wi-Fi 自动走局域网满速；不同网络自动通过 STUN 打洞直连（仅当两端同时处于严格公司防火墙或对称 NAT 时，才需切到同一 Wi-Fi 或开手机热点）。',
    networkPathLabels: {
      lan: '局域网直连',
      'cross-network': '跨网 P2P 直连（0 中转）',
      relay: '加密中继',
      unknown: 'P2P 直连',
    },
    hostEyebrow: '方式 A · 主控端（电脑 / 发起方）',
    hostTitle: '生成虫洞二维码 · 手机扫码即连',
    hostHint:
      '生成一次性 6 位配对码。WebRTC 握手成功后立即关闭信令通道，所有文件与文字均在设备间直接传输。',
    startHostBtn: '开启虫洞二维码',
    regenerateBtn: '换一个码',
    waitingPeer: '等待另一台设备扫码或输入配对码…',
    connectingPeer: '正在建立端到端加密隧道…',
    copyJoinLink: '复制配对链接',
    copied: '已复制',
    openSelfTest: '新标签页自测',
    joinEyebrow: '方式 B · 伴侣端（手机 / 另一台设备）',
    joinTitle: '输入配对码加入虫洞',
    joinHint: '手机直接用系统相机扫左侧二维码即可自动连入，也可手动输入 6 位配对码。',
    codeLabel: '6 位配对码',
    codePlaceholder: '例如 K7M-2P9',
    joinBtn: '建立点对点直连',
    joinConnecting: '正在建立直连…',
    cancelJoinBtn: '取消',
    clearCodeAria: '清空配对码',
    connectedWith: '已点对点直连',
    reconnectingBanner: '正在免扫码自动重连…',
    reconnectingHint: '未传完的文件将在连回后自动从断点继续传输，无需重新选择。',
    retryNowBtn: '立即重试',
    enterNewCodeBtn: '输入新配对码',
    sasLabel: 'DTLS 安全指纹',
    disconnect: '断开虫洞',
    autoRouteToggle: '收到手机扫描件时自动跳转至指定工具',
    stagedBanner: (n) => `已就绪 ${n} 个待传送文件，点击一键推给对方设备`,
    beamStagedNow: '立即推给对方',
    pauseBtn: '暂停',
    resumeBtn: '继续',
    cancelBtn: '取消',
    resumedBadge: (pct) => `从 ${pct}% 续传`,
    transferStatusLabels: {
      queued: '排队中',
      negotiating: '核对断点…',
      transferring: '传输中',
      paused: '已暂停',
      interrupted: '等待重连…',
      completed: '已完成',
      cancelled: '已取消',
      failed: '传输失败',
    },
    cachedPartialsTitle: '本地断点缓存（24 小时内有效）',
    cachedPartialsHint: '对方重新发送同一文件时，将自动从已缓存位置接着传。',
    clearCacheBtn: '清空缓存',
    cachedPctLabel: (pct) => `已缓存 ${pct}%`,
    scannerEyebrow: '无线扫描仪 & 原图无损互传',
    scannerTitle: '拍照直达电脑工具 / 批量传文件',
    cameraScanBtn: '拍照扫描发送',
    pickFilesBtn: '选择任意文件',
    dropHint: '也可直接把图片、视频、PDF 拖入此处，原画质零压缩秒传',
    targetToolLabel: '到达对方设备后送入',
    targetOptions: {
      '': '接收箱（由对方手动选择）',
      'image-ocr': '本地 OCR（识别文字）',
      'image-bg-remover': 'AI 智能抠图（去背景）',
      airlock: '隐私气闸舱（截图打码）',
      'pdf-signature': 'PDF 电子签名',
      'image-compressor': '图片压缩器',
      workflows: '图像配方流水线',
    },
    textEyebrow: '剪贴板 / 链接秒传',
    textTitle: '跨设备发送文字与代码',
    textPlaceholder: '输入或粘贴文字、网址、提示词、代码，瞬间出现在另一端…',
    textIntentLabel: '对方收到后',
    intentNone: '留在接收箱',
    intentMagnifier: '直接投到「文字放大器」大屏 (F-31)',
    intentAirlock: '送入「AI 隐私气闸舱」脱敏',
    sendTextBtn: '立即发送文字',
    remoteEyebrow: '实体副屏遥控面板',
    remoteTitle: '用手机遥控电脑工具',
    remoteHint: '把手机当成 Nudge 硬件遥控器，一键唤醒电脑端大字屏、番茄钟、秒表或抽签工具。',
    remoteMagnifier: '大字放大屏',
    remotePomodoro: '番茄钟',
    remoteStopwatch: '精准秒表',
    remoteDice: '多面骰子',
    remoteWheel: '幸运转盘',
    remotePing: '测直连延迟',
    remoteSentToast: (label) => `已向对方发送指令：${label}`,
    transfersEyebrow: '实时传输队列',
    transfersTitle: '文件直传进度',
    inboxEyebrow: '虫洞接收箱',
    inboxTitle: '对方传来的文件与文字',
    inboxEmpty: '暂未收到内容。在另一台设备拍照扫描、拖入文件或发一段文字，这里会毫秒级同步出现。',
    downloadFile: '保存原件',
    downloadAllFiles: (n) => `全部保存 (${n})`,
    openLink: '打开链接',
    openInOcr: '送去 OCR',
    openInCutout: 'AI 抠图',
    openInAirlock: '隐私打码',
    openInRecipes: '配方流水线',
    openInOmni: '万能识别',
    openInMagnifier: '大字展示',
    copyText: '复制',
    pasteShortcutHint: '提示：在本页随时按 Cmd/Ctrl+V 可直接粘贴截图或文件秒传；文本框内按 Cmd/Ctrl+Enter 立即发送。',
    pastedFilesToast: (n) => `已秒传 ${n} 个粘贴文件 ✓`,
    autoBeamedStagedToast: (n) => `连接成功，已自动推送 ${n} 个待传文件 ✓`,
    fromScannerTag: '扫描件',
    directionSend: '发出',
    directionReceive: '收到',
    statStatus: '隧道状态',
    statFiles: '传输文件数',
    statBytes: '直传数据量',
    statusLabels: {
      idle: '待机',
      creating: '开启中…',
      'waiting-peer': '等待扫码',
      connecting: '握手中',
      connected: 'P2P 直连中',
      reconnecting: '自动重连中',
      disconnected: '已断开',
      error: '连接异常',
    },
    errorHints: {
      expired: '配对码不存在或已过期，请点击「换一个码」重新生成。',
      alreadyPaired: '该配对码已被另一台设备占用，请重新生成配对码。',
      hostNoResponse:
        '发起端未响应（电脑页面可能已关闭、息屏或已更换新配对码）。请点击电脑端「换一个码」后重试。',
      natFailed:
        '跨网 P2P 打洞失败（当前网络的防火墙或对称 NAT 拦截了 UDP 直连，且 AirPane 坚持不把文件经服务器中转）。请将两台设备连到同一 Wi-Fi、开启手机热点，或暂时关闭 VPN/代理后重试。',
      invalidCode: '配对码格式无效，请输入完整的 6 位配对码。',
      unreachable: '信令服务暂时无法连接，请检查网络后重试。',
      interrupted: '点对点数据通道意外中断，请重新配对。',
    },
    rulesEyebrow: '基本规则 · 隐私与生命周期',
    rulesTitle: 'AirPane 使用规则说明',
    rules: [
      {
        title: '一次性 1 对 1 配对码（15 分钟有效）',
        detail:
          '每个 6 位配对码仅支持两台设备配对。电脑进入本页自动生成二维码；手机扫码或输入满 6 位后自动建立连接，无需多余点击。',
      },
      {
        title: '文件 0 字节经过服务器（DTLS 端到端加密）',
        detail:
          '服务器仅中转几百字节的 WebRTC 握手信令（仅在会话有效期内保留以便免扫码重连，点「断开」立即销毁）；所有图片、PDF、视频与文字均在设备间直传，可核对「DTLS 安全指纹」确认防窃听。',
      },
      {
        title: '支持免扫码自动重连与断点续传',
        detail:
          '站内切换页面不断连；手机锁屏、切网抖动或意外刷新页面时，15 分钟内回到页面会自动免扫码重连，未传完的文件自动从已落盘断点继续传输，无需重扫重发。',
      },
      {
        title: '同 Wi-Fi 走局域网满速，跨网自动尝试直连',
        detail:
          '手机和电脑连在同一 Wi-Fi 时优先走内网直连，不耗公网流量且速度最快；跨网络（如 Wi-Fi ↔ 4G/5G）时会自动通过 STUN 尝试点对点打洞。',
      },
      {
        title: '快捷操作与流式大文件传输',
        detail:
          '已连接时按 Cmd/Ctrl+V 可秒传截图、文件或剪贴板文字，文本框按 Cmd/Ctrl+Enter 立即发送；文件采用 60 KB 流式切片与本地 IndexedDB 断点落盘，支持暂停/继续与大文件稳定传输。',
      },
    ],
    faqEyebrow: '排查手册 · 快速定位',
    faqTitle: '容易出现的问题与解决方法',
    faqCauseLabel: '常见原因：',
    faqFixLabel: '解决办法：',
    faqs: [
      {
        symptom: '提示「P2P 直连握手失败（NAT / 防火墙拦截）」或一直停在「握手中」',
        cause:
          '两端不在同一网络、公司/校园防火墙或对称 NAT 拦截了 UDP 直连，或开启了 VPN/代理、浏览器「屏蔽 WebRTC / 隐藏本地 IP」插件。',
        fix: '① 将手机和电脑连到同一个 Wi-Fi；② 临时关闭 VPN/全局代理及 WebRTC 屏蔽插件；③ 点击「换一个码」重新配对。',
      },
      {
        symptom: '提示「配对码不存在或已过期」或「已被另一台设备占用」',
        cause:
          '二维码超过 15 分钟未连入、发起端刷新或关闭了页面，或该一次性配对码已被其他设备使用。',
        fix: '发起端点击右上角「换一个码」生成新的二维码，重新扫码或输入新配对码即可。',
      },
      {
        symptom: '用微信 / 支付宝扫码打不开、无法拍照或下载文件没反应',
        cause:
          'App 内置浏览器（WebView）通常会限制 WebRTC 连接、系统相机调用或本地 Blob 文件下载。',
        fix: '请直接用手机「系统自带相机」扫码，或在微信右上角点「···」选择「在默认浏览器（Safari / Chrome）中打开」。',
      },
      {
        symptom: '手机锁屏或切到别的 App 一会儿后传输中断',
        cause:
          'iOS 和 Android 为省电会在网页退入后台约 30～60 秒后自动挂起 WebRTC 连接。',
        fix: '直接解锁切回浏览器页面即可——AirPane 会在 15 分钟内免扫码自动重连，并自动从上次已保存的断点继续传输剩余部分。',
      },
      {
        symptom: '点右下角「一键发送剪贴板」提示未授权或为空',
        cause:
          'Safari 或无痕模式默认禁止网页主动读取系统剪贴板，需要用户明确授权。',
        fix: '在浏览器弹窗中允许剪贴板权限，或切回本页直接按 Cmd/Ctrl+V 粘贴秒传（粘贴触发无需额外权限）。',
      },
    ],
  },
  ja: {
    backCatalog: 'カタログへ戻る',
    eyebrow: 'AirPane · ゼロクラウド P2P ワームホール',
    title: 'AirPane — WebRTC 端末直結ブリッジ＆無線スキャナー',
    subtitle:
      'QR コード 1 回でスマホと PC を暗号化 WebRTC DataChannel 直結。原寸画像・PDF・クリップボード転送や、スマホ撮影から PC の OCR・AI 背景切り抜きへ直行。サーバー保存 0 B。',
    badgeP2P: 'WebRTC P2P 直結',
    badgeDtls: 'サーバー保存 0 B',
    crossNetworkNoticeTitle: '異なる Wi-Fi・4G/5G 間でも直結可能（サーバー経由は握手信号のみ）',
    crossNetworkNoticeBody:
      'サーバーは接続用の小さなシグナリング情報のみ仲介し、ファイル本体は 0 バイト中継の P2P 直結です。同一 Wi-Fi では LAN 最速、別回線間では STUN で自動直結します（厳格な企業ファイアウォールや対称 NAT 環境のみ同一 Wi-Fi をお試しください）。',
    networkPathLabels: {
      lan: 'LAN 直結',
      'cross-network': '別回線 P2P 直結（中継なし）',
      relay: '暗号化リレー',
      unknown: 'P2P 直結',
    },
    hostEyebrow: '方法 A · ホスト端末 (PC)',
    hostTitle: 'ワームホール QR を開いてスマホでスキャン',
    hostHint:
      '一時的な 6 桁ペアリングコードを発行します。P2P 確立後はシグナリングを即終了し、すべて端末間で直接送受信します。',
    startHostBtn: 'QR ワームホールを開く',
    regenerateBtn: 'コード再発行',
    waitingPeer: 'スマホのスキャンまたはコード入力を待機中…',
    connectingPeer: '暗号化 P2P トンネルを確立中…',
    copyJoinLink: '接続リンクをコピー',
    copied: 'コピー済み',
    openSelfTest: '別タブでテスト',
    joinEyebrow: '方法 B · コンパニオン端末 (スマホ / 別タブ)',
    joinTitle: '既存のワームホールに参加',
    joinHint: '相手端末の QR を読み取るか、6 桁のペアリングコードを入力してください。',
    codeLabel: '6 桁ペアリングコード',
    codePlaceholder: '例: K7M-2P9',
    joinBtn: 'P2P 接続を開始',
    joinConnecting: '接続中…',
    cancelJoinBtn: 'キャンセル',
    clearCodeAria: 'コードをクリア',
    connectedWith: 'P2P 直結中:',
    reconnectingBanner: 'QR 再スキャン不要で自動再接続中…',
    reconnectingHint: '接続復帰後、未完了ファイルは前回の続きから自動再開されます。',
    retryNowBtn: '今すぐ再試行',
    enterNewCodeBtn: '新しいコードを入力',
    sasLabel: 'DTLS 指紋',
    disconnect: '切断',
    autoRouteToggle: '受信スキャンを指定ツールで自動的に開く',
    stagedBanner: (n) => `${n} 件のリレーファイルが送信待機中です`,
    beamStagedNow: '今すぐ送信',
    pauseBtn: '一時停止',
    resumeBtn: '再開',
    cancelBtn: 'キャンセル',
    resumedBadge: (pct) => `${pct}% から再開`,
    transferStatusLabels: {
      queued: '待機中',
      negotiating: 'レジューム確認中…',
      transferring: '転送中',
      paused: '一時停止',
      interrupted: '再接続待ち…',
      completed: '完了',
      cancelled: 'キャンセル済',
      failed: '失敗',
    },
    cachedPartialsTitle: 'レジューム用一時キャッシュ',
    cachedPartialsHint: '同じファイルを再送すると、保存済みチャンクの続きから自動再開されます。',
    clearCacheBtn: 'キャッシュ削除',
    cachedPctLabel: (pct) => `${pct}% 保存済`,
    scannerEyebrow: '無線スキャナー＆無劣化転送',
    scannerTitle: '撮影して PC ツールへ直行 / ファイル送信',
    cameraScanBtn: 'カメラで撮影送信',
    pickFilesBtn: 'ファイルを選択',
    dropHint: '画像・動画・PDF をここへドロップしても原寸のまま即時転送できます',
    targetToolLabel: '相手端末での起動先',
    targetOptions: {
      '': '受信箱（相手側で選択）',
      'image-ocr': 'ローカル OCR（文字認識）',
      'image-bg-remover': 'AI 背景切り抜き',
      airlock: 'プライバシーエアロック（黒塗り）',
      'pdf-signature': 'PDF 電子署名',
      'image-compressor': '画像圧縮',
      workflows: '画像レシピ連携',
    },
    textEyebrow: 'クリップボード即送信',
    textTitle: 'テキスト・URL・コードを送信',
    textPlaceholder: 'テキストや URL を入力すると相手端末へ即座に届きます…',
    textIntentLabel: '受信時の動作',
    intentNone: '受信箱に表示',
    intentMagnifier: '文字拡大スクリーンで表示 (F-31)',
    intentAirlock: 'プライバシーエアロックで開く',
    sendTextBtn: 'テキスト送信',
    remoteEyebrow: 'コンパニオン・リモコン',
    remoteTitle: '相手端末のツールを遠隔起動',
    remoteHint: 'スマホをハードウェアリモコンのように使い、PC のタイマーや大文字表示を起動できます。',
    remoteMagnifier: '大文字表示',
    remotePomodoro: 'ポモドーロ',
    remoteStopwatch: 'ストップウォッチ',
    remoteDice: 'サイコロ',
    remoteWheel: 'ルーレット',
    remotePing: 'P2P Ping',
    remoteSentToast: (label) => `相手端末へ送信: ${label}`,
    transfersEyebrow: '転送ストリーム',
    transfersTitle: '送受信プログレス',
    inboxEyebrow: '受信フィード',
    inboxTitle: '相手から届いたファイルとテキスト',
    inboxEmpty: 'まだ受信はありません。相手端末から写真・ファイル・テキストを送ると即座に表示されます。',
    downloadFile: '保存',
    downloadAllFiles: (n) => `すべて保存 (${n})`,
    openLink: 'リンクを開く',
    openInOcr: 'OCR',
    openInCutout: '切り抜き',
    openInAirlock: '黒塗り',
    openInRecipes: 'レシピ',
    openInOmni: 'オムニ',
    openInMagnifier: '拡大表示',
    copyText: 'コピー',
    pasteShortcutHint: 'ヒント: どこでも Cmd/Ctrl+V でスクショ・ファイルを即送信、テキスト欄は Cmd/Ctrl+Enter で送信できます。',
    pastedFilesToast: (n) => `貼り付けた ${n} 件を送信しました ✓`,
    autoBeamedStagedToast: (n) => `接続完了・待機中の ${n} 件を自動送信しました ✓`,
    fromScannerTag: 'SCAN',
    directionSend: '送信',
    directionReceive: '受信',
    statStatus: '状態',
    statFiles: '転送ファイル',
    statBytes: 'P2P 通信量',
    statusLabels: {
      idle: '待機',
      creating: '作成中…',
      'waiting-peer': 'QR 待機',
      connecting: '接続中',
      connected: 'P2P 直結',
      reconnecting: '再接続中',
      disconnected: '切断',
      error: 'エラー',
    },
    errorHints: {
      expired: 'ペアリングコードが見つからないか期限切れです。「コード再発行」をお試しください。',
      alreadyPaired: 'このコードは既に別の端末と接続済みです。新しいコードを発行してください。',
      hostNoResponse:
        'ホスト端末から応答がありません（ページが閉じられたかコードが更新された可能性があります）。ホスト側で「コード再発行」してやり直してください。',
      natFailed:
        'P2P 接続に失敗しました（厳格な NAT や企業ファイアウォールが UDP 直結を遮断しており、AirPane はファイルをサーバー経由で中継しません）。同一 Wi-Fi に接続するか、テザリング利用・VPN 一時オフでお試しください。',
      invalidCode: 'ペアリングコードが無効です。6 桁のコードを入力してください。',
      unreachable: 'シグナリングサービスに接続できません。ネットワークを確認して再試行してください。',
      interrupted: 'P2P データチャネルが中断されました。再接続してください。',
    },
    rulesEyebrow: '基本ルール・プライバシー設計',
    rulesTitle: 'AirPane の仕組みとルール',
    rules: [
      {
        title: '使い捨て 1 対 1 コード（有効期限 15 分）',
        detail:
          '6 桁コードは 2 台の端末専用です。PC で開くと自動で QR を生成し、スマホはスキャンまたは 6 桁入力だけで自動接続されます。',
      },
      {
        title: 'ファイルはサーバー 0 バイト通過（DTLS 暗号化）',
        detail:
          'サーバーは接続・自動再接続用の小さなシグナリング情報のみ仲介し、切断または期限切れで即破棄します。両端末の「DTLS 指紋」で暗号化直結を確認できます。',
      },
      {
        title: '自動再接続＆レジューム（途中再開）対応',
        detail:
          'サイト内移動でも接続を維持。スマホのスリープ・回線切替・リロードが起きても 15 分以内なら QR 再スキャン不要で自動再接続し、未完了ファイルは続きから自動再開します。',
      },
      {
        title: '同一 Wi-Fi なら LAN 最速、異なる回線は STUN 直結',
        detail:
          '同じ Wi-Fi 内ならローカルネットワーク経由で高速転送されます。Wi-Fi と 4G/5G など異なる回線間では STUN で直接接続を試みます。',
      },
      {
        title: 'ショートカットとストリーミング大容量転送',
        detail:
          '接続中に Cmd/Ctrl+V でスクショ・ファイル・テキストを即時送信、テキスト欄は Cmd/Ctrl+Enter で送信可能。60 KB ストリーミング分割と IndexedDB 保存により一時停止・再開や大容量転送に対応します。',
      },
    ],
    faqEyebrow: 'トラブルシューティング',
    faqTitle: 'よくあるトラブルと解決方法',
    faqCauseLabel: '主な原因：',
    faqFixLabel: '解決策：',
    faqs: [
      {
        symptom: '「P2P 接続に失敗」または「接続中」のまま進まない',
        cause:
          '社内・学内ファイアウォール、厳格な NAT、VPN・プロキシ、または WebRTC を遮断するブラウザ拡張機能が UDP 通信をブロックしています。',
        fix: '両端末を同じ Wi-Fi に接続し、VPN・プロキシや WebRTC 遮断拡張機能を一時オフにして「コード再発行」からやり直してください。',
      },
      {
        symptom: '「ペアリングコードが見つからない／期限切れ」または「接続済み」と表示される',
        cause:
          'QR コードの 15 分期限が切れた、ホスト側のタブを更新・閉じた、または既に別端末が使用したコードです。',
        fix: 'ホスト側で「コード再発行」を押して新しい QR コードを作り直してください。',
      },
      {
        symptom: 'LINE / WeChat などのアプリ内ブラウザで接続・撮影・保存ができない',
        cause:
          'アプリ内 WebView は WebRTC やカメラ取得、ファイル保存機能を制限している場合があります。',
        fix: 'スマホ標準カメラでスキャンするか、右上メニューから「Safari / Chrome で開く」を選択してください。',
      },
      {
        symptom: 'スマホをロックまたは別アプリへ切り替えると一時中断される',
        cause:
          'iOS / Android は省電力のため、バックグラウンド移行から数十秒後に WebRTC 通信を一時停止します。',
        fix: '画面を戻すだけで 15 分以内なら QR 再スキャン不要で自動再接続し、未完了ファイルも前回の続きから自動再開されます。',
      },
      {
        symptom: '右下のクリップボード送信ボタンが反応しない／権限エラー',
        cause:
          'Safari やプライベートブラウズではスクリプトからのクリップボード自動読み取りが制限されます。',
        fix: '権限ダイアログを許可するか、このページに戻って Cmd/Ctrl+V で直接貼り付け送信してください。',
      },
    ],
  },
}

const TARGET_KEYS: readonly TargetRouteId[] = [
  '',
  'image-ocr',
  'image-bg-remover',
  'airlock',
  'pdf-signature',
  'image-compressor',
  'workflows',
]

function extractSingleHttpUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  if (!/^https?:\/\//i.test(trimmed)) return null
  try {
    const u = new URL(trimmed)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

function extractJoinCode(raw: string): string {
  const match = raw.match(/[?&]join=([A-Za-z0-9-]+)/i)
  const source = match ? match[1] : raw
  return source.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

function stripJoinParamFromUrl(): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('join')) return
    url.searchParams.delete('join')
    const next = `${url.pathname}${url.search}${url.hash}`
    window.history.replaceState(window.history.state, '', next)
  } catch {
    // Ignore history API restrictions
  }
}

export type AirPaneDeckMode = 'files' | 'sign' | 'scan'

const DECK_MODE_COPY: Record<
  LocaleId,
  {
    files: string
    sign: string
    scan: string
    qrModeHint: string
  }
> = {
  en: {
    files: 'Files & Clipboard',
    sign: 'Live Signature Pad',
    scan: 'Barcode / QR Scanner',
    qrModeHint: 'Phone opens directly into selected mode after scanning QR.',
  },
  'zh-CN': {
    files: '文件与剪贴板',
    sign: '手写签名板',
    scan: '无线扫码枪',
    qrModeHint: '选定模式后手机扫码将自动直达对应外设（支持签字/连续扫码）。',
  },
  ja: {
    files: 'ファイル・クリップボード',
    sign: '手書き署名パッド',
    scan: 'バーコード / QR スキャナー',
    qrModeHint: '選択中のモードでスマホ QR 読み取り直後に自動で開きます。',
  },
}

export function AirPaneView({
  initialJoinCode,
  initialMode,
}: {
  initialJoinCode?: string
  initialMode?: AirPaneDeckMode
}) {
  const copy = useLocalizedCopy(AIRPANE_COPY)
  const modeCopy = useLocalizedCopy(DECK_MODE_COPY)
  const [deckMode, setDeckMode] = useState<AirPaneDeckMode>(initialMode ?? 'files')
  const {
    localInfo,
    connState,
    connError,
    roomId,
    sessionRole,
    peerInfo,
    sasCode,
    networkPath,
    isConnected,
    isReconnecting,
    autoRouteIncoming,
    setAutoRouteIncoming,
    transfers,
    pendingPartials,
    receivedFiles,
    receivedTexts,
    scannedBarcodes,
    remoteToast,
    showToast,
    startHost,
    joinRoom,
    cancelConnecting,
    retryReconnect,
    disconnect,
    sendFiles,
    pauseTransfer,
    resumeTransfer,
    cancelTransfer,
    clearPartialCache,
    sendText,
    sendRemoteCommand,
    routeFileToTarget,
    routeTextToTarget,
  } = useAirPane()

  const isDeckVisible = isConnected || isReconnecting
  const hostRoomId = sessionRole === 'host' ? roomId : null
  const isGuestConnecting = sessionRole === 'guest' && connState === 'connecting'

  const [joinInput, setJoinInput] = useState(initialJoinCode ? formatRoomCode(initialJoinCode) : '')
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const [targetTool, setTargetTool] = useState<TargetRouteId>('')
  const [textDraft, setTextDraft] = useState('')
  const [textIntent, setTextIntent] = useState<AirPaneTextIntent>('none')
  const [stagedFiles, setStagedFiles] = useState<File[]>([])
  const [dropActive, setDropActive] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const joinInputRef = useRef<HTMLInputElement>(null)
  const autoJoinedCodeRef = useRef<string | null>(null)
  const autoTypedCodeRef = useRef<string | null>(null)
  const suppressAutoHostRef = useRef(false)
  const targetToolRef = useRef(targetTool)
  targetToolRef.current = targetTool
  const textIntentRef = useRef(textIntent)
  textIntentRef.current = textIntent

  // Receive relayed files from other tools (e.g. ImageRelayBar "Send to Phone" or Omni Drop)
  useRelayedFiles('airpane', (files) => {
    setStagedFiles((prev) => [...prev, ...files])
  })

  // Receive relayed text from Omni
  useRelayedText('airpane', (text) => {
    setTextDraft(text)
  })

  // Auto-open QR pairing room on desktop so user can scan immediately with zero extra clicks
  useEffect(() => {
    if (initialJoinCode || hostRoomId || connState !== 'idle' || suppressAutoHostRef.current) return
    const isMobileUa =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    if (isMobileUa) return
    const timer = window.setTimeout(() => {
      if (suppressAutoHostRef.current) return
      void startHost()
    }, 0)
    return () => {
      window.clearTimeout(timer)
    }
  }, [initialJoinCode, hostRoomId, connState, startHost])

  // Clear stale ?join= URL parameter and input once connected, and reset auto-type guard on failure/reset
  useEffect(() => {
    if (isConnected) {
      stripJoinParamFromUrl()
      setJoinInput('')
      autoTypedCodeRef.current = null
    } else if (connState === 'error' || connState === 'disconnected' || connState === 'idle') {
      autoTypedCodeRef.current = null
    }
  }, [isConnected, connState])

  // Auto-beam staged relay files the moment P2P connects!
  useEffect(() => {
    if (!isConnected || stagedFiles.length === 0) return
    const batch = [...stagedFiles]
    setStagedFiles([])
    void sendFiles(batch, { targetToolId: targetToolRef.current || undefined }).then(() => {
      showToast(copy.autoBeamedStagedToast(batch.length))
    })
  }, [isConnected, stagedFiles, sendFiles, showToast, copy])

  // Page-wide Cmd/Ctrl+V instant paste-to-beam when connected
  useEffect(() => {
    if (!isConnected) return
    const onPaste = (e: ClipboardEvent) => {
      const cd = e.clipboardData
      if (!cd) return
      const files: File[] = []
      if (cd.files && cd.files.length > 0) {
        files.push(...Array.from(cd.files))
      } else if (cd.items) {
        for (const item of Array.from(cd.items)) {
          if (item.kind === 'file') {
            const f = item.getAsFile()
            if (f) files.push(f)
          }
        }
      }
      if (files.length > 0) {
        e.preventDefault()
        void sendFiles(files, { targetToolId: targetToolRef.current || undefined }).then(() => {
          showToast(copy.pastedFilesToast(files.length))
        })
        return
      }

      const target = e.target
      const isEditing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      if (isEditing) return

      const pastedText = cd.getData('text/plain')
      if (pastedText && pastedText.trim()) {
        e.preventDefault()
        if (sendText(pastedText, textIntentRef.current)) {
          showToast(copy.remoteSentToast(copy.sendTextBtn))
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [isConnected, sendFiles, sendText, showToast, copy])

  // Generate QR code when host roomId is ready (carries selected mode so phone jumps right in!)
  const joinUrl = useMemo(() => {
    if (!hostRoomId || typeof window === 'undefined') return ''
    const modeQuery = deckMode !== 'files' ? `&mode=${deckMode}` : ''
    return `${window.location.origin}/airpane?join=${hostRoomId}${modeQuery}`
  }, [hostRoomId, deckMode])

  useEffect(() => {
    if (!joinUrl) {
      setQrDataUrl(null)
      return
    }
    let cancelled = false
    void QRCode.toDataURL(joinUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#111114', light: '#FFFFFF' },
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url)
    })
    return () => {
      cancelled = true
    }
  }, [joinUrl])

  // Auto-join if URL has ?join=XXXXXX (skip if already connected/connecting to the same room)
  useEffect(() => {
    if (!initialJoinCode) return
    const cleanInit = initialJoinCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (cleanInit.length < 4) return
    if (autoJoinedCodeRef.current === cleanInit) return
    if (
      roomId === cleanInit &&
      (connState === 'connected' || connState === 'connecting' || connState === 'reconnecting')
    ) {
      autoJoinedCodeRef.current = cleanInit
      return
    }
    const timer = window.setTimeout(() => {
      if (autoJoinedCodeRef.current === cleanInit) return
      autoJoinedCodeRef.current = cleanInit
      void joinRoom(cleanInit)
    }, 0)
    return () => {
      window.clearTimeout(timer)
    }
  }, [initialJoinCode, roomId, connState, joinRoom])

  // Preview object URLs for received images
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({})
  useEffect(() => {
    const urls: Record<string, string> = {}
    for (const item of receivedFiles) {
      if (item.file.type.startsWith('image/')) {
        urls[item.id] = URL.createObjectURL(item.file)
      }
    }
    setThumbMap(urls)
    return () => {
      for (const u of Object.values(urls)) URL.revokeObjectURL(u)
    }
  }, [receivedFiles])

  const handleStartHost = () => {
    suppressAutoHostRef.current = false
    void startHost()
  }

  const handleJoinCodeChange = (raw: string) => {
    const clean = extractJoinCode(raw)
    const formatted = clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
    setJoinInput(formatted)
    const alreadyConnectingThisCode = isGuestConnecting && roomId === clean
    if (clean.length === 6 && autoTypedCodeRef.current !== clean && !alreadyConnectingThisCode) {
      autoTypedCodeRef.current = clean
      stripJoinParamFromUrl()
      void joinRoom(clean)
    } else if (clean.length < 6) {
      autoTypedCodeRef.current = null
    }
  }

  const handleClearJoinInput = () => {
    setJoinInput('')
    autoTypedCodeRef.current = null
    if (isGuestConnecting) {
      cancelConnecting()
    }
    joinInputRef.current?.focus()
  }

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = extractJoinCode(joinInput)
    if (clean.length < 4) return
    autoTypedCodeRef.current = clean
    stripJoinParamFromUrl()
    void joinRoom(clean)
  }

  const handleDisconnect = () => {
    suppressAutoHostRef.current = true
    stripJoinParamFromUrl()
    autoTypedCodeRef.current = null
    disconnect()
  }

  const handleSwitchToNewCode = () => {
    suppressAutoHostRef.current = true
    stripJoinParamFromUrl()
    autoTypedCodeRef.current = null
    setJoinInput('')
    disconnect()
    window.setTimeout(() => {
      joinInputRef.current?.focus()
    }, 40)
  }

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value)
      trackToolOutput('copy', 'airpane')
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
    } catch {
      // ignore
    }
  }

  const handleBeamFiles = async (files: File[], fromScanner = false) => {
    if (!isDeckVisible || files.length === 0) return
    await sendFiles(files, {
      targetToolId: targetTool || undefined,
      fromScanner,
    })
    trackToolOutput('p2p', 'airpane')
  }

  const handleBeamStaged = async () => {
    if (stagedFiles.length === 0 || !isConnected) return
    const batch = [...stagedFiles]
    setStagedFiles([])
    await handleBeamFiles(batch, false)
  }

  const handleBeamText = () => {
    if (!textDraft.trim() || !isConnected) return
    const ok = sendText(textDraft, textIntent)
    if (ok) {
      trackToolOutput('p2p', 'airpane')
      setTextDraft('')
      showToast(copy.remoteSentToast(copy.sendTextBtn))
    }
  }

  const handleRemoteAction = (action: AirPaneRemoteCommand, label: string) => {
    if (!isConnected) return
    sendRemoteCommand(action)
    showToast(copy.remoteSentToast(label))
  }

  const handleDownloadReceived = (file: File) => {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    trackToolOutput('download', 'airpane')
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleDownloadAllReceived = () => {
    receivedFiles.forEach((item, index) => {
      window.setTimeout(() => {
        handleDownloadReceived(item.file)
      }, index * 160)
    })
  }

  const orphanPartials = useMemo(() => {
    const activeKeys = new Set(
      transfers.filter((t) => !t.done && t.status !== 'cancelled').map((t) => t.fileKey),
    )
    return pendingPartials.filter((p) => !activeKeys.has(p.fileKey))
  }, [pendingPartials, transfers])

  const totalTransferredBytes = useMemo(
    () => transfers.reduce((sum, t) => sum + t.transferredBytes, 0),
    [transfers],
  )
  const completedFilesCount = useMemo(
    () => transfers.filter((t) => t.done).length,
    [transfers],
  )

  const localizedError = useMemo(() => {
    if (!connError) return null
    const lower = connError.toLowerCase()
    if (lower.includes('expired') || lower.includes('not found')) {
      return copy.errorHints.expired
    }
    if (lower.includes('already paired')) {
      return copy.errorHints.alreadyPaired
    }
    if (lower.includes('did not respond') || lower.includes('not responding')) {
      return copy.errorHints.hostNoResponse
    }
    if (lower.includes('nat') || lower.includes('p2p connection failed')) {
      return copy.errorHints.natFailed
    }
    if (lower.includes('invalid pairing code')) {
      return copy.errorHints.invalidCode
    }
    if (
      lower.includes('unreachable') ||
      lower.includes('failed to create') ||
      lower.includes('unable to join') ||
      lower.includes('failed to fetch')
    ) {
      return copy.errorHints.unreachable
    }
    if (lower.includes('datachannel')) {
      return copy.errorHints.interrupted
    }
    return connError
  }, [connError, copy.errorHints])

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase transition-colors hover:text-[var(--pt-accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{copy.backCatalog}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <ToolBadge tone="accent">
              <Radio className="h-3 w-3" />
              <span>{copy.eyebrow}</span>
            </ToolBadge>
            <ToolBadge tone="success">{copy.badgeP2P}</ToolBadge>
            <ToolBadge tone="neutral">{copy.badgeDtls}</ToolBadge>
          </div>
          <h1 className="pt-display text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
            {copy.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ToolBadge tone="neutral">
            {localInfo.platform === 'mobile' ? (
              <Smartphone className="h-3 w-3" />
            ) : (
              <Laptop className="h-3 w-3" />
            )}
            <span>{localInfo.name}</span>
          </ToolBadge>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <StatTile label={copy.statStatus} value={copy.statusLabels[connState]} />
        <StatTile label={copy.statFiles} value={completedFilesCount} />
        <StatTile label={copy.statBytes} value={formatBytes(totalTransferredBytes)} />
      </div>

      {/* Mode Switcher: Files / Live Signature Pad / Wireless Barcode Scanner */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <ToolButton
            variant={deckMode === 'files' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setDeckMode('files')}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>{modeCopy.files}</span>
          </ToolButton>
          <ToolButton
            variant={deckMode === 'sign' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setDeckMode('sign')}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>{modeCopy.sign}</span>
          </ToolButton>
          <ToolButton
            variant={deckMode === 'scan' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setDeckMode('scan')}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>
              {modeCopy.scan}
              {scannedBarcodes.length > 0 ? ` (${scannedBarcodes.length})` : ''}
            </span>
          </ToolButton>
        </div>
        {!isDeckVisible && (
          <span className="text-xs text-[var(--pt-ink-muted)]">
            {modeCopy.qrModeHint}
          </span>
        )}
      </div>

      {/* Staged Relay Banner (visible even before pairing!) */}
      {stagedFiles.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-3"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
              {copy.stagedBanner(stagedFiles.length)}
            </span>
          </div>
          {isConnected && (
            <ToolButton variant="primary" size="sm" onClick={() => void handleBeamStaged()}>
              <Send className="h-3.5 w-3.5" />
              <span>{copy.beamStagedNow}</span>
            </ToolButton>
          )}
        </div>
      )}

      {localizedError && (
        <div
          className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-4 py-2.5 pt-mono text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {localizedError}
        </div>
      )}

      {/* Stage 1: Pairing Cards (when neither connected nor auto-reconnecting; mobile puts Join first) */}
      {!isDeckVisible && (
        <div className="space-y-4">
          <div
            className="flex items-start gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-3 text-xs leading-relaxed text-[var(--pt-ink-soft)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <div className="space-y-0.5">
              <div className="pt-mono font-bold text-[var(--pt-ink)]">
                {copy.crossNetworkNoticeTitle}
              </div>
              <div>{copy.crossNetworkNoticeBody}</div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
          {/* Host Card */}
          <div className={localInfo.platform === 'mobile' ? 'order-2 lg:order-1' : 'order-1'}>
          <ToolPanel
            eyebrow={copy.hostEyebrow}
            title={copy.hostTitle}
            actions={
              hostRoomId ? (
                <ToolButton variant="ghost" size="sm" onClick={handleStartHost}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{copy.regenerateBtn}</span>
                </ToolButton>
              ) : undefined
            }
          >
            <p className="mb-4 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.hostHint}
            </p>

            {!hostRoomId ? (
              <ToolButton
                variant="primary"
                onClick={handleStartHost}
                disabled={connState === 'creating'}
              >
                <Radio className="h-4 w-4" />
                <span>{copy.startHostBtn}</span>
              </ToolButton>
            ) : (
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                {qrDataUrl && (
                  <div
                    className="shrink-0 border-2 border-[var(--pt-border)] bg-white p-2.5 shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <img
                      src={qrDataUrl}
                      alt={`AirPane pairing QR code ${formatRoomCode(hostRoomId)}`}
                      className="h-40 w-40"
                    />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
                  <div>
                    <div className="pt-label">{copy.codeLabel}</div>
                    <div className="mt-1 pt-mono text-3xl font-bold tracking-[0.18em] text-[var(--pt-accent)]">
                      {formatRoomCode(hostRoomId)}
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        connState === 'error'
                          ? 'bg-[var(--pt-danger)]'
                          : 'animate-pulse bg-[var(--pt-accent)]'
                      }`}
                    />
                    <span className={connState === 'error' ? 'text-[var(--pt-danger)]' : undefined}>
                      {connState === 'error'
                        ? copy.statusLabels.error
                        : connState === 'connecting'
                          ? copy.connectingPeer
                          : copy.waitingPeer}
                    </span>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCopy(joinUrl, 'join-url')}
                    >
                      {copiedKey === 'join-url' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'join-url' ? copy.copied : copy.copyJoinLink}</span>
                    </ToolButton>
                    {joinUrl && (
                      <a
                        href={joinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pt-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{copy.openSelfTest}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </ToolPanel>
          </div>

          {/* Guest Join Card */}
          <div className={localInfo.platform === 'mobile' ? 'order-1 lg:order-2' : 'order-2'}>
          <ToolPanel eyebrow={copy.joinEyebrow} title={copy.joinTitle}>
            <p className="mb-4 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.joinHint}
            </p>
            <form onSubmit={handleJoin} className="space-y-4">
              <ToolField label={copy.codeLabel}>
                <div className="relative">
                  <ToolInput
                    ref={joinInputRef}
                    value={joinInput}
                    onChange={(e) => handleJoinCodeChange(e.target.value)}
                    placeholder={copy.codePlaceholder}
                    maxLength={120}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    enterKeyHint="go"
                    spellCheck={false}
                    className="pr-10 pt-mono text-lg font-bold tracking-[0.16em] uppercase"
                  />
                  {joinInput && (
                    <button
                      type="button"
                      onClick={handleClearJoinInput}
                      aria-label={copy.clearCodeAria}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </ToolField>

              {isGuestConnecting && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[var(--pt-accent)]" />
                    <span>
                      {copy.connectingPeer}
                      {roomId ? ` (${formatRoomCode(roomId)})` : ''}
                    </span>
                  </span>
                  <ToolButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={cancelConnecting}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{copy.cancelJoinBtn}</span>
                  </ToolButton>
                </div>
              )}

              <ToolButton
                type="submit"
                variant="primary"
                disabled={
                  extractJoinCode(joinInput).length < 4 ||
                  (isGuestConnecting && Boolean(roomId && extractJoinCode(joinInput) === roomId))
                }
              >
                <ArrowRight className="h-4 w-4" />
                <span>
                  {isGuestConnecting && roomId && extractJoinCode(joinInput) === roomId
                    ? copy.joinConnecting
                    : copy.joinBtn}
                </span>
              </ToolButton>
            </form>
          </ToolPanel>
          </div>
          </div>

          {deckMode === 'sign' && <AirPaneSignaturePad />}
          {deckMode === 'scan' && <AirPaneBarcodeScanner />}
        </div>
      )}

      {/* Stage 2: Connected / Auto-Reconnecting Live P2P Deck */}
      {isDeckVisible && (
        <div className="space-y-5">
          {/* Active Connection / Auto-Reconnect Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-2 bg-[var(--pt-surface-elevated)] px-4 py-3 ${
              isReconnecting ? 'border-[var(--pt-accent)]' : 'border-[var(--pt-success)]'
            }`}
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  isReconnecting
                    ? 'animate-pulse bg-[var(--pt-accent)]'
                    : 'bg-[var(--pt-success)]'
                }`}
              />
              {isReconnecting ? (
                <div className="space-y-0.5">
                  <div className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    {copy.reconnectingBanner} {peerInfo?.name ? `(${peerInfo.name})` : ''}
                  </div>
                  <div className="text-xs text-[var(--pt-ink-soft)]">
                    {copy.reconnectingHint}
                  </div>
                </div>
              ) : (
                <>
                  <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    {copy.connectedWith} {peerInfo?.name ?? 'Peer'}
                  </span>
                  {sasCode && (
                    <ToolBadge tone="success">
                      <ShieldCheck className="h-3 w-3" />
                      <span>
                        {copy.sasLabel}: {sasCode}
                      </span>
                    </ToolBadge>
                  )}
                  {networkPath && networkPath !== 'unknown' && (
                    <ToolBadge tone={networkPath === 'lan' ? 'success' : 'accent'}>
                      {networkPath === 'lan' ? (
                        <Wifi className="h-3 w-3" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      <span>{copy.networkPathLabels[networkPath]}</span>
                    </ToolBadge>
                  )}
                  {remoteToast && (
                    <span className="pt-mono text-xs font-semibold text-[var(--pt-accent)]">
                      {remoteToast}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isReconnecting ? (
                <>
                  <ToolButton variant="primary" size="sm" onClick={retryReconnect}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{copy.retryNowBtn}</span>
                  </ToolButton>
                  <ToolButton variant="secondary" size="sm" onClick={handleSwitchToNewCode}>
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>{copy.enterNewCodeBtn}</span>
                  </ToolButton>
                </>
              ) : (
                <ToolToggle
                  checked={autoRouteIncoming}
                  onChange={setAutoRouteIncoming}
                  label={copy.autoRouteToggle}
                />
              )}
              <ToolButton variant="secondary" size="sm" onClick={handleDisconnect}>
                <Unplug className="h-3.5 w-3.5" />
                <span>{copy.disconnect}</span>
              </ToolButton>
            </div>
          </div>

          {/* Peripheral Modes (Signature Pad / Wireless Barcode Scanner) */}
          {deckMode === 'sign' && <AirPaneSignaturePad />}
          {deckMode === 'scan' && <AirPaneBarcodeScanner />}

          {/* Main P2P Action Grid */}
          {deckMode === 'files' && (
          <div className="grid gap-5 xl:grid-cols-2">
            {/* Module 1: Wireless Scanner & File Beam */}
            <ToolPanel eyebrow={copy.scannerEyebrow} title={copy.scannerTitle}>
              <div className="space-y-4">
                <ToolField label={copy.targetToolLabel}>
                  <ToolSelect
                    value={targetTool}
                    onChange={(e) => setTargetTool(e.target.value as TargetRouteId)}
                  >
                    {TARGET_KEYS.map((key) => (
                      <option key={key || 'inbox'} value={key}>
                        {copy.targetOptions[key]}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                {/* Dropzone + Camera Capture */}
                <div
                  data-pt-dropzone="airpane"
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDropActive(true)
                  }}
                  onDragLeave={() => setDropActive(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDropActive(false)
                    const files = Array.from(e.dataTransfer.files ?? [])
                    if (files.length > 0) void handleBeamFiles(files, false)
                  }}
                  className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center transition-colors ${
                    dropActive
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  <Upload className="h-6 w-6 text-[var(--pt-accent)]" />
                  <p className="max-w-sm text-xs text-[var(--pt-ink-soft)]">{copy.dropHint}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <ToolButton
                      variant="primary"
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      <Camera className="h-4 w-4" />
                      <span>{copy.cameraScanBtn}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Paperclip className="h-4 w-4" />
                      <span>{copy.pickFilesBtn}</span>
                    </ToolButton>
                  </div>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? [])
                      if (files.length > 0) void handleBeamFiles(files, true)
                      e.target.value = ''
                    }}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? [])
                      if (files.length > 0) void handleBeamFiles(files, false)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>
            </ToolPanel>

            {/* Module 2: Instant Text Beam + Companion Remote */}
            <div className="space-y-5">
              <ToolPanel eyebrow={copy.textEyebrow} title={copy.textTitle}>
                <div className="space-y-3">
                  <ToolTextarea
                    rows={3}
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && textDraft.trim()) {
                        e.preventDefault()
                        handleBeamText()
                      }
                    }}
                    placeholder={copy.textPlaceholder}
                  />
                  <p className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.pasteShortcutHint}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ToolSelect
                      value={textIntent}
                      onChange={(e) => setTextIntent(e.target.value as AirPaneTextIntent)}
                      aria-label={copy.textIntentLabel}
                      className="max-w-xs"
                    >
                      <option value="none">{copy.intentNone}</option>
                      <option value="magnifier">{copy.intentMagnifier}</option>
                      <option value="airlock">{copy.intentAirlock}</option>
                    </ToolSelect>
                    <ToolButton
                      variant="primary"
                      disabled={!textDraft.trim()}
                      onClick={handleBeamText}
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{copy.sendTextBtn}</span>
                    </ToolButton>
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel eyebrow={copy.remoteEyebrow} title={copy.remoteTitle}>
                <p className="mb-3 text-xs text-[var(--pt-ink-soft)]">{copy.remoteHint}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handleRemoteAction(
                        { command: 'open-tool', toolId: 'text-magnifier' },
                        copy.remoteMagnifier,
                      )
                    }
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>{copy.remoteMagnifier}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handleRemoteAction(
                        { command: 'open-tool', toolId: 'pomodoro-timer' },
                        copy.remotePomodoro,
                      )
                    }
                  >
                    <Timer className="h-3.5 w-3.5" />
                    <span>{copy.remotePomodoro}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handleRemoteAction(
                        { command: 'open-tool', toolId: 'stopwatch' },
                        copy.remoteStopwatch,
                      )
                    }
                  >
                    <Timer className="h-3.5 w-3.5" />
                    <span>{copy.remoteStopwatch}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handleRemoteAction(
                        { command: 'open-tool', toolId: 'dice-roller' },
                        copy.remoteDice,
                      )
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{copy.remoteDice}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handleRemoteAction(
                        { command: 'open-tool', toolId: 'spin-wheel' },
                        copy.remoteWheel,
                      )
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{copy.remoteWheel}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      handleRemoteAction(
                        { command: 'ping', sentAt: Date.now() },
                        copy.remotePing,
                      )
                    }
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>{copy.remotePing}</span>
                  </ToolButton>
                </div>
              </ToolPanel>
            </div>
          </div>
          )}

          {/* Live Transfer Bars & Saved Resume Checkpoints */}
          {(transfers.length > 0 || orphanPartials.length > 0) && (
            <ToolPanel
              eyebrow={copy.transfersEyebrow}
              title={copy.transfersTitle}
              actions={
                orphanPartials.length > 0 ? (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => void clearPartialCache()}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.clearCacheBtn}</span>
                  </ToolButton>
                ) : undefined
              }
            >
              <div className="space-y-2">
                {transfers.map((tr) => {
                  const pct =
                    tr.size > 0
                      ? Math.min(100, Math.round((tr.transferredBytes / tr.size) * 100))
                      : tr.done
                        ? 100
                        : 0
                  const resumedPct =
                    tr.resumedFromBytes && tr.size > 0
                      ? Math.min(99, Math.max(1, Math.round((tr.resumedFromBytes / tr.size) * 100)))
                      : 0
                  const isActive =
                    tr.status === 'transferring' ||
                    tr.status === 'negotiating' ||
                    tr.status === 'queued'
                  const canPause = isActive
                  const canResume =
                    tr.direction === 'send' &&
                    (tr.status === 'paused' || tr.status === 'interrupted')
                  const canCancel =
                    tr.status !== 'completed' &&
                    tr.status !== 'cancelled' &&
                    tr.status !== 'failed'

                  const statusTone =
                    tr.status === 'completed'
                      ? 'success'
                      : tr.status === 'failed' || tr.status === 'cancelled'
                        ? 'danger'
                        : tr.status === 'interrupted' || tr.status === 'paused'
                          ? 'accent'
                          : 'neutral'

                  return (
                    <div
                      key={tr.id}
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-mono text-xs">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <ToolBadge tone={tr.direction === 'send' ? 'accent' : 'success'}>
                            {tr.direction === 'send' ? copy.directionSend : copy.directionReceive}
                          </ToolBadge>
                          <span className="truncate font-semibold text-[var(--pt-ink)]">
                            {tr.name}
                          </span>
                          <ToolBadge tone={statusTone}>
                            {copy.transferStatusLabels[tr.status]}
                          </ToolBadge>
                          {resumedPct > 0 && (
                            <ToolBadge tone="neutral">
                              {copy.resumedBadge(resumedPct)}
                            </ToolBadge>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="tabular-nums text-[var(--pt-ink-muted)]">
                            {formatBytes(tr.transferredBytes)} / {formatBytes(tr.size)} ({pct}%)
                            {tr.status === 'transferring' && tr.speedBps && tr.speedBps > 0
                              ? ` · ${formatBytes(tr.speedBps)}/s`
                              : ''}
                          </span>
                          {(canPause || canResume || canCancel) && (
                            <div className="flex items-center gap-1">
                              {canPause && (
                                <ToolButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => pauseTransfer(tr.id)}
                                  title={copy.pauseBtn}
                                >
                                  <Pause className="h-3 w-3" />
                                  <span className="hidden sm:inline">{copy.pauseBtn}</span>
                                </ToolButton>
                              )}
                              {canResume && (
                                <ToolButton
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => resumeTransfer(tr.id)}
                                  title={copy.resumeBtn}
                                >
                                  <Play className="h-3 w-3" />
                                  <span>{copy.resumeBtn}</span>
                                </ToolButton>
                              )}
                              {canCancel && (
                                <ToolButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => cancelTransfer(tr.id)}
                                  title={copy.cancelBtn}
                                >
                                  <X className="h-3 w-3" />
                                </ToolButton>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden bg-[var(--pt-border-subtle)]">
                        <div
                          className={`h-full transition-all ${
                            tr.status === 'completed'
                              ? 'bg-[var(--pt-success)]'
                              : tr.status === 'failed' || tr.status === 'cancelled'
                                ? 'bg-[var(--pt-danger)]'
                                : tr.status === 'interrupted'
                                  ? 'animate-pulse bg-[var(--pt-accent)]'
                                  : 'bg-[var(--pt-accent)]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}

                {orphanPartials.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <div className="flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>
                        {copy.cachedPartialsTitle} — {copy.cachedPartialsHint}
                      </span>
                    </div>
                    {orphanPartials.map((partial) => {
                      const pct =
                        partial.size > 0
                          ? Math.min(99, Math.round((partial.receivedBytes / partial.size) * 100))
                          : 0
                      return (
                        <div
                          key={partial.fileKey}
                          className="flex flex-wrap items-center justify-between gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <ToolBadge tone="neutral">{copy.cachedPctLabel(pct)}</ToolBadge>
                            <span className="truncate text-[var(--pt-ink)]">{partial.name}</span>
                            <span className="shrink-0 text-xs text-[var(--pt-ink-muted)]">
                              {formatBytes(partial.receivedBytes)} / {formatBytes(partial.size)}
                            </span>
                          </div>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            onClick={() => void clearPartialCache(partial.fileKey)}
                            title={copy.clearCacheBtn}
                          >
                            <Trash2 className="h-3 w-3" />
                          </ToolButton>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </ToolPanel>
          )}

          {/* Received Inbox */}
          <ToolPanel
            eyebrow={copy.inboxEyebrow}
            title={copy.inboxTitle}
            actions={
              receivedFiles.length >= 2 ? (
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadAllReceived}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadAllFiles(receivedFiles.length)}</span>
                </ToolButton>
              ) : undefined
            }
          >
            {receivedFiles.length === 0 && receivedTexts.length === 0 ? (
              <div
                className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-7 text-center text-xs text-[var(--pt-ink-muted)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {copy.inboxEmpty}
              </div>
            ) : (
              <div className="space-y-3">
                {receivedFiles.map((item) => {
                  const isImg = item.file.type.startsWith('image/')
                  const thumb = thumbMap[item.id]
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.file.name}
                            className="h-12 w-12 shrink-0 border border-[var(--pt-border)] object-cover"
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          />
                        ) : (
                          <div
                            className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]"
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            <FileText className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {item.fromScanner && (
                              <ToolBadge tone="accent">{copy.fromScannerTag}</ToolBadge>
                            )}
                            <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                              {item.file.name}
                            </span>
                          </div>
                          <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                            {formatBytes(item.file.size)} · {item.file.type || 'binary'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <ToolButton
                          variant="primary"
                          size="sm"
                          onClick={() => handleDownloadReceived(item.file)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadFile}</span>
                        </ToolButton>
                        {isImg && (
                          <>
                            <ToolButton
                              variant="secondary"
                              size="sm"
                              onClick={() => routeFileToTarget(item.file, 'image-ocr')}
                            >
                              <span>{copy.openInOcr}</span>
                            </ToolButton>
                            <ToolButton
                              variant="secondary"
                              size="sm"
                              onClick={() => routeFileToTarget(item.file, 'image-bg-remover')}
                            >
                              <span>{copy.openInCutout}</span>
                            </ToolButton>
                            <ToolButton
                              variant="secondary"
                              size="sm"
                              onClick={() => routeFileToTarget(item.file, 'airlock')}
                            >
                              <Shield className="h-3 w-3" />
                              <span>{copy.openInAirlock}</span>
                            </ToolButton>
                            <ToolButton
                              variant="ghost"
                              size="sm"
                              onClick={() => routeFileToTarget(item.file, 'workflows')}
                            >
                              <span>{copy.openInRecipes}</span>
                            </ToolButton>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}

                {receivedTexts.map((item) => {
                  const linkHref = extractSingleHttpUrl(item.text)
                  return (
                  <div
                    key={item.id}
                    className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all pt-mono text-xs text-[var(--pt-ink)]">
                      {item.text}
                    </pre>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => void handleCopy(item.text, item.id)}
                      >
                        {copiedKey === item.id ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === item.id ? copy.copied : copy.copyText}</span>
                      </ToolButton>
                      {linkHref && (
                        <a
                          href={linkHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pt-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>{copy.openLink}</span>
                        </a>
                      )}
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => routeTextToTarget(item.text, 'omni')}
                      >
                        <span>{copy.openInOmni}</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => routeTextToTarget(item.text, 'airlock')}
                      >
                        <Shield className="h-3 w-3" />
                        <span>{copy.openInAirlock}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => routeTextToTarget(item.text, 'text-magnifier')}
                      >
                        <Maximize2 className="h-3 w-3" />
                        <span>{copy.openInMagnifier}</span>
                      </ToolButton>
                    </div>
                  </div>
                  )
                })}
              </div>
            )}
          </ToolPanel>
        </div>
      )}

      {/* Core Rules & Troubleshooting Guide (always accessible) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <ToolPanel eyebrow={copy.rulesEyebrow} title={copy.rulesTitle}>
          <ol className="space-y-2.5">
            {copy.rules.map((rule, idx) => (
              <li
                key={rule.title}
                className="flex items-start gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <span className="mt-0.5 shrink-0 pt-mono text-xs font-bold text-[var(--pt-accent)]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-[var(--pt-ink)]">{rule.title}</div>
                  <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">{rule.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </ToolPanel>

        <ToolPanel eyebrow={copy.faqEyebrow} title={copy.faqTitle}>
          <div className="space-y-2.5">
            {copy.faqs.map((faq) => (
              <div
                key={faq.symptom}
                className="space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="text-xs font-semibold text-[var(--pt-ink)]">{faq.symptom}</div>
                <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                  <span className="pt-mono font-semibold text-[var(--pt-ink-soft)]">
                    {copy.faqCauseLabel}
                  </span>
                  {faq.cause}
                </p>
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  <span className="pt-mono font-semibold text-[var(--pt-accent)]">
                    {copy.faqFixLabel}
                  </span>
                  {faq.fix}
                </p>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>

      <ToolCoCreationSection
        toolId="airpane"
        toolName={copy.title}
        toolCode="P2P"
        categoryId="airpane"
      />
    </div>
  )
}
