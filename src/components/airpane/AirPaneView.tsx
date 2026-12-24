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
  Folder,
  FolderDown,
  FolderOpen,
  Gamepad2,
  Globe,
  HardDrive,
  Link2,
  Maximize2,
  Package,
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
  SlidersHorizontal,
  Sparkles,
  Star,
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
import { AirPaneGuideShowcase } from '#/components/airpane/AirPaneGuideShowcase'
import {
  AirPaneIdentityBar,
  AirPaneIncomingInviteBanner,
  AirPaneIncomingOffersCard,
  AirPaneNearbyRadar,
} from '#/components/airpane/AirPaneRadar'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useAirPane, type AirPaneFileInput } from '#/store/AirPaneProvider'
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
import { createStoreZip } from '#/tools/image/zipUtils'
import {
  extractDroppedFilesWithPaths,
  hasDroppedFiles,
  isTextLikeFile,
} from '#/tools/omni/dropFiles'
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
    networkMatrixEyebrow: string
    networkMatrixTitle: string
    networkMatrixColPair: string
    networkMatrixColRate: string
    networkMatrixColWhy: string
    networkMatrixRows: ReadonlyArray<{
      pair: string
      rate: string
      tone: 'success' | 'accent' | 'neutral' | 'danger'
      why: string
    }>
    networkMatrixFooter: string
    quickFaqEyebrow: string
    quickFaqTitle: string
    dropLinkBtn: string
    quickFaqs: ReadonlyArray<{ q: string; a: string }>
  }
> = {
  en: {
    backCatalog: 'Back to Catalog',
    eyebrow: 'AirPane · Zero-Install P2P Bridge (LAN + Cross-Net)',
    title: 'AirPane — Same-Wi-Fi Radar, Folder Stream & Phone-to-PC Bridge',
    subtitle:
      'Zero-install alternative to LocalSend & PairDrop: auto-discover devices on the same Wi-Fi (tap or drag files straight onto an avatar), or scan a QR across 4G/5G. Stream full folders directly to disk, download ZIP bundles, or beam phone scans straight into Desktop OCR & AI Cutout — 0 file bytes touch any server.',
    badgeP2P: 'Same-Wi-Fi Radar + Cross-Net P2P',
    badgeDtls: '0 B Cloud · Direct Disk Stream',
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
      'awaiting-accept': 'Waiting peer accept…',
      transferring: 'Transferring',
      paused: 'Paused',
      interrupted: 'Waiting reconnect…',
      completed: 'Done',
      declined: 'Declined',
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
        title: 'Same-Wi-Fi Auto-Discovery Radar + Cross-Network 6-Char Code',
        detail:
          'Devices on the same Wi-Fi automatically see each other via a daily salted IP hash (raw IPs are never stored) — click to connect or drop files directly onto a peer avatar. Across different networks (e.g. Wi-Fi ↔ 5G), use the 15-min QR or 6-character code.',
      },
      {
        title: '0 bytes of files touch any server (DTLS E2E + Accept Gate)',
        detail:
          'The server only relays tiny WebRTC handshake metadata. Receivers preview incoming file names & sizes before accepting, or trust frequent devices for instant auto-accept. Compare the 6-character DTLS Seal to verify end-to-end encryption.',
      },
      {
        title: 'Folder Trees, Direct-to-Disk Streaming & 1-Click ZIP',
        detail:
          'Drag or pick entire nested folders with relative paths intact. On Chrome/Edge desktop, pick a Direct Save Folder to stream multi-GB files straight to disk with near-zero RAM; multi-file batches also pack into a structured .zip in one click.',
      },
      {
        title: '15-Min Auto-Reconnect & 24-Hour Resumable Checkpoints',
        detail:
          'Navigating across PaneTool keeps your tunnel alive in the floating corner pill. If Wi-Fi blips, phone locks, or a tab reloads within 15 minutes, AirPane reconnects automatically without re-scanning QR and resumes unfinished files from local checkpoints.',
      },
      {
        title: '100× Efficiency: Cmd/Ctrl+V, Auto-Copy & Tool Pipelines',
        detail:
          'Press Cmd/Ctrl+V anywhere to beam screenshots or files; enable Auto-Copy Text for universal clipboard behavior; or choose a 1-tap target lane (OCR, AI Cutout, Privacy Airlock, PDF Signer) to process phone captures automatically.',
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
    networkMatrixEyebrow: 'Network Compatibility · Zero Cloud Relay',
    networkMatrixTitle: 'Which Network Combinations Can Connect Directly?',
    networkMatrixColPair: 'Network Pair',
    networkMatrixColRate: 'Direct P2P Rate',
    networkMatrixColWhy: 'How It Connects',
    networkMatrixRows: [
      {
        pair: 'Same Wi-Fi / Phone Hotspot',
        rate: 'Almost 100%',
        tone: 'success',
        why: 'Direct LAN connection at full local router speed — never leaves your local network.',
      },
      {
        pair: 'Home Wi-Fi ↔ Home Wi-Fi',
        rate: 'High (~90%+)',
        tone: 'success',
        why: 'Standard home routers use predictable NAT mappings, so STUN UDP hole-punching succeeds reliably.',
      },
      {
        pair: 'Home Wi-Fi ↔ 4G / 5G Cellular',
        rate: 'Good (~70–85%)',
        tone: 'accent',
        why: 'As long as the home Wi-Fi side keeps a stable port mapping, it can usually pair with cellular networks.',
      },
      {
        pair: '4G / 5G ↔ 4G / 5G Cellular',
        rate: 'Varies',
        tone: 'neutral',
        why: 'Many mobile carriers use symmetric CGNAT with randomized ports; when both sides randomize ports, UDP hole-punching cannot match them.',
      },
      {
        pair: 'Strict Office / Campus Firewall or Full VPN',
        rate: 'Often Blocked',
        tone: 'danger',
        why: 'Firewalls often block outbound UDP, or VPN/proxy tunnels only forward TCP and drop WebRTC UDP.',
      },
    ],
    networkMatrixFooter:
      'Why no cloud fallback relay? AirPane intentionally omits TURN relay servers so 0 bytes of your files ever pass through a third-party server. If a restricted network blocks direct UDP, simply join the same Wi-Fi, enable a phone hotspot, or briefly pause VPN.',
    quickFaqEyebrow: 'FAQ · Cross-Platform Transfer',
    quickFaqTitle: 'Common Questions About AirPane',
    dropLinkBtn: 'Need async one-time sharing? Open GhostDrop',
    quickFaqs: [
      {
        q: 'Can I use AirPane as a free AirDrop alternative between iPhone, Android, Windows, and Mac?',
        a: 'Yes. Open panetool.com/airpane in any modern browser on iOS, Android, Windows, macOS, or Linux—no app install or account required. Devices on the same Wi-Fi appear automatically in Nearby Radar, and devices on different networks pair via QR code or a 6-character code.',
      },
      {
        q: 'Does AirPane compress photos or videos, or upload files to a cloud server?',
        a: 'Never. Photos, videos, PDFs, and nested folders transfer byte-for-byte at original quality directly between your devices over DTLS-encrypted WebRTC P2P. Only tiny pairing signals touch the server—0 bytes of your files are ever uploaded or stored.',
      },
      {
        q: 'Is there a file size limit for P2P transfers?',
        a: 'There is no server-side file size cap because files stream directly peer-to-peer. On desktop Chrome or Edge, pick a Direct Save Folder to stream multi-GB videos and entire project folders straight to disk without browser RAM spikes.',
      },
      {
        q: 'When should I use AirPane vs GhostDrop (/drop)?',
        a: 'Use AirPane when both devices are online and you want instant, lossless P2P transfer of photos, large files, or whole folders. Use GhostDrop (/drop) when you want to send a password, API key, ID photo, or small file (up to 5 MB) asynchronously via a self-destructing one-time link.',
      },
    ],
  },
  'zh-CN': {
    backCatalog: '返回工具目录',
    eyebrow: 'AirPane · 零安装双屏 P2P 虫洞（同网免扫码 + 跨网直连）',
    title: 'AirPane —— 同网免扫码快传、整文件夹流式落盘与无线工具桥',
    subtitle:
      '无需安装客户端的局域网/跨网快传：同 Wi-Fi 自动发现附近设备（点头像秒连，或把文件/文件夹直接拖到头像即传），跨网扫码也能端到端直传。支持整文件夹结构保留、桌面流式直写硬盘不爆内存、一键打包 ZIP，更能把手机照片直通电脑 OCR / AI 抠图，文件 0 字节过云。',
    badgeP2P: '同网雷达 + 跨网直连',
    badgeDtls: '0 字节过云 · 流式落盘',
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
      'awaiting-accept': '等待对方确认…',
      transferring: '传输中',
      paused: '已暂停',
      interrupted: '等待重连…',
      completed: '已完成',
      declined: '对方已拒收',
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
        title: '同 Wi-Fi 免扫码自动发现 + 跨网 6 位配对码',
        detail:
          '同一 Wi-Fi 下的设备通过每日轮换的匿名 IP 哈希自动互见（绝不保存原始 IP），点头像秒连或拖文件到头像一步直传；跨不同网络（如 Wi-Fi ↔ 4G/5G）用 15 分钟有效二维码或 6 位码即可直连。',
      },
      {
        title: '文件 0 字节经过服务器（DTLS 加密 + 接收前确认）',
        detail:
          '服务器只中转极小信令。接收方在传文件前可先核对清单与体积选择接收/拒收，也可将常用设备设为「信任」实现免确认直收，并核对 6 位 DTLS 安全指纹防窃听。',
      },
      {
        title: '整文件夹结构保留 · 桌面流式直写硬盘 & 一键 ZIP',
        detail:
          '拖放或选择整个嵌套文件夹均可保留相对路径。桌面 Chrome/Edge 授权「直写本地文件夹」后，多 GB 大文件按块直接写盘、几乎不占内存；多文件/文件夹也支持一键打包 .zip 下载。',
      },
      {
        title: '15 分钟免扫码自动重连 & 24 小时断点续传',
        detail:
          '站内切换任意工具不断连，右下角悬浮胶囊随时接收拖放；手机锁屏、切网或刷新页面在 15 分钟内会自动免扫码重连，未传完文件自动从本地断点续传。',
      },
      {
        title: '100× 效率快捷键：Cmd/Ctrl+V · 自动复制 · 工具直达',
        detail:
          '任意位置按 Cmd/Ctrl+V 秒传截图/文件；开启「收到文字自动复制」直接 Cmd/Ctrl+V 粘贴；点选「本地 OCR / AI 抠图 / 隐私打码 / PDF 签名」捷径，手机拍照直接送进桌面工具。',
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
    networkMatrixEyebrow: '跨网直连参考 · 坚持 0 中转',
    networkMatrixTitle: '哪些网络组合可以跨网直连？',
    networkMatrixColPair: '两端网络组合',
    networkMatrixColRate: '直连成功率',
    networkMatrixColWhy: '原因说明',
    networkMatrixRows: [
      {
        pair: '同一 Wi-Fi / 手机热点',
        rate: '几乎 100%',
        tone: 'success',
        why: '走局域网内网直连，跑满路由器局域网带宽，不需要公网打洞。',
      },
      {
        pair: '家用 Wi-Fi ↔ 家用 Wi-Fi',
        rate: '很高（~90%+）',
        tone: 'success',
        why: '普通家用路由器端口映射较稳定（圆锥型 NAT），STUN 跨网打洞成功率很高。',
      },
      {
        pair: '家用 Wi-Fi ↔ 手机 4G/5G',
        rate: '较高（~70–85%）',
        tone: 'accent',
        why: '只要家宽这一端端口映射固定，通常就能配合手机蜂窝网络完成跨网直连。',
      },
      {
        pair: '手机 4G/5G ↔ 手机 4G/5G',
        rate: '不稳定',
        tone: 'neutral',
        why: '不少运营商蜂窝网络采用对称型 NAT（端口随目标随机变化），两端同时如此时难以猜中端口打通。',
      },
      {
        pair: '严格公司网 / 校园网 / 全局 VPN',
        rate: '容易被拦截',
        tone: 'danger',
        why: '企业/校园防火墙常直接拦截 UDP 出站，或代理只转发 TCP、丢弃 WebRTC UDP 流量。',
      },
    ],
    networkMatrixFooter:
      '为什么不加服务器中转兜底？为了确保文件绝对 0 字节经过服务器、保护隐私，AirPane 刻意不走 TURN 中转。如果遇到受限网络拦截了 UDP，只需连同一 Wi-Fi、开一方手机热点或暂时关闭 VPN 即可满速直连。',
    quickFaqEyebrow: '常见问题 · 跨平台传输',
    quickFaqTitle: '关于 AirPane 的高频问题',
    dropLinkBtn: '需要异步阅后即焚？前往无痕闪传 (/drop)',
    quickFaqs: [
      {
        q: '可以在 iPhone、Android、Windows 和 Mac 之间当免费隔空投送（AirDrop）平替吗？',
        a: '可以。在任意设备的浏览器打开 panetool.com/airpane 即可使用，无需安装 App 或注册账号。同一 Wi-Fi 下自动出现在附近雷达，跨网络用二维码或 6 位配对码直连。',
      },
      {
        q: '传照片和视频会被压缩吗？文件会上传到服务器吗？',
        a: '不会压缩，也不会上传。所有照片、视频、PDF 和嵌套文件夹均按原文件字节通过 DTLS 加密的 WebRTC P2P 直传，0 字节文件经过服务器。',
      },
      {
        q: 'P2P 直传有文件大小限制吗？',
        a: '没有服务端体积限制。在电脑端 Chrome / Edge 选择「直写本地文件夹」后，数 GB 视频或整个项目文件夹可直接流式写入硬盘，避免浏览器内存溢出。',
      },
      {
        q: '什么时候用 AirPane，什么时候用无痕闪传（/drop）？',
        a: '双方设备同时在线、需要无损互传原图、大视频或整个文件夹时用 AirPane；需要异步给别人发密码、API 密钥、证件照或 5 MB 以内敏感文件并阅后即焚时，用无痕闪传（/drop）。',
      },
    ],
  },
  ja: {
    backCatalog: 'カタログへ戻る',
    eyebrow: 'AirPane · インストール不要 P2P ブリッジ（同一 Wi-Fi 自動検出＋越境直結）',
    title: 'AirPane — 同一 Wi-Fi レーダー・フォルダ直接書込＆端末連携ブリッジ',
    subtitle:
      'アプリ不要の LocalSend / PairDrop 代替：同じ Wi-Fi なら QR 不要で自動検出（アバターへドロップして即送信）、別回線でも QR で直結。フォルダ階層保持・大容量直接ディスク書込・ZIP 一括保存に加え、スマホ撮影から PC の OCR・AI 背景切り抜きへ直行します。',
    badgeP2P: '同一 Wi-Fi レーダー＋越境 P2P',
    badgeDtls: 'サーバー保存 0 B · 直接書込対応',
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
      'awaiting-accept': '相手の承認待ち…',
      transferring: '転送中',
      paused: '一時停止',
      interrupted: '再接続待ち…',
      completed: '完了',
      declined: '拒否されました',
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
        title: '同一 Wi-Fi 自動検出レーダー ＋ 別回線 6 桁コード',
        detail:
          '同じ Wi-Fi の端末は日次ハッシュ IP で自動検出（生 IP は非保存）。クリックまたはアバターへのドロップで即接続・送信でき、4G/5G 越境は 15 分有効の QR / 6 桁コードで直結します。',
      },
      {
        title: 'サーバー保存 0 バイト（DTLS 暗号化＋受信前承認）',
        detail:
          'サーバーは小さな接続信号のみ仲介。受信前にファイル名とサイズを確認して承認／拒否でき、信頼登録した端末は自動承認も可能です。6 桁の DTLS 指紋で暗号化を検証できます。',
      },
      {
        title: 'フォルダ階層保持・直接ディスク書込＆一括 ZIP',
        detail:
          'サブフォルダ構造ごとドラッグ／選択して転送可能。PC 版 Chrome/Edge は「直接保存フォルダ」指定で大容量ファイルを低メモリ直書込でき、複数ファイルは .zip 一括保存にも対応します。',
      },
      {
        title: '15 分自動再接続＆ 24 時間レジューム保存',
        detail:
          'サイト内移動でも右下のピルで接続を維持。スリープや回線切替が起きても 15 分以内なら QR 再スキャン不要で自動再接続し、未完了ファイルは途中から自動再開します。',
      },
      {
        title: '100× 時短機能：Cmd/Ctrl+V・自動コピー・ツール直行',
        detail:
          '画面どこでも Cmd/Ctrl+V でスクショ・ファイルを即送信。テキスト自動コピーや、OCR・AI 切抜・黒塗り・PDF 署名へのワンタップ直行レーンを活用できます。',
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
    networkMatrixEyebrow: 'ネットワーク互換性 · サーバー中継なし',
    networkMatrixTitle: 'どの回線組み合わせで直接接続できる？',
    networkMatrixColPair: '両端末の回線',
    networkMatrixColRate: 'P2P 直結率',
    networkMatrixColWhy: '仕組みと理由',
    networkMatrixRows: [
      {
        pair: '同一 Wi-Fi / テザリング',
        rate: 'ほぼ 100%',
        tone: 'success',
        why: 'LAN 内直結のため最速で安定し、外部ネットワークを経由しません。',
      },
      {
        pair: '自宅 Wi-Fi ↔ 自宅 Wi-Fi',
        rate: '高い（〜90%+）',
        tone: 'success',
        why: '一般的な家庭用ルーターはポート割当が予測しやすく、STUN ホールパンチングが安定します。',
      },
      {
        pair: '自宅 Wi-Fi ↔ 4G / 5G 回線',
        rate: '高め（〜70–85%）',
        tone: 'accent',
        why: '自宅 Wi-Fi 側のポートが安定していれば、多くの場合モバイル回線側とも直結できます。',
      },
      {
        pair: '4G / 5G ↔ 4G / 5G 回線',
        rate: '環境依存',
        tone: 'neutral',
        why: 'キャリア回線の対称型 NAT が双方でポートをランダム化すると、UDP 直結が成立しにくくなります。',
      },
      {
        pair: '厳格な社内・学内網 / VPN 常時オン',
        rate: '遮断されやすい',
        tone: 'danger',
        why: 'ファイアウォールが UDP を遮断しているか、VPN・プロキシが TCP のみ転送している場合があります。',
      },
    ],
    networkMatrixFooter:
      '中継サーバーを使わない理由：ファイル本体を 0 バイトも第三者サーバーに通さないため、AirPane は TURN 中継を行いません。UDP が遮断される環境では、同一 Wi-Fi・テザリング接続または VPN の一時オフをお試しください。',
    quickFaqEyebrow: 'よくある質問',
    quickFaqTitle: 'AirPane に関するよくある質問',
    dropLinkBtn: '非同期の閲覧後消去リンクはゴースト転送 (/drop) へ',
    quickFaqs: [
      {
        q: 'iPhone・Android・Windows・Mac 間で AirDrop 代替として使えますか？',
        a: 'はい。アプリ不要・アカウント不要でどのブラウザからでも利用できます。同一 Wi-Fi ならレーダーに自動表示され、別回線でも QR または 6 桁コードで直結できます。',
      },
      {
        q: '写真や動画は圧縮されますか？サーバーに保存されますか？',
        a: 'いいえ。写真・動画・フォルダは劣化なしで端末間 P2P（DTLS 暗号化）で直接転送され、ファイル本体は 0 バイトもサーバーに保存されません。',
      },
      {
        q: '転送ファイルサイズの上限はありますか？',
        a: 'サーバー側の上限はありません。PC 版 Chrome / Edge で「直接保存フォルダ」を選ぶと、数 GB の動画やフォルダもメモリ圧迫なしで直接ディスクへ書き込めます。',
      },
      {
        q: 'AirPane とゴースト転送（/drop）はどう使い分けますか？',
        a: '両端末がオンラインで原寸写真・大容量ファイル・フォルダを直接送るなら AirPane。パスワード・API キー・身分証写真など 5 MB 以下の機密を非同期・閲覧後消去リンクで送るならゴースト転送（/drop）が最適です。',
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
type AirPaneWorkspaceTab = AirPaneDeckMode | 'remote'

const DECK_MODE_COPY: Record<
  LocaleId,
  {
    heroTitle: string
    shortSubtitle: string
    pairEyebrow: string
    pairTitle: string
    pairHostSub: string
    pairGuestSub: string
    pairFooter: string
    copyCodeTitle: string
    files: string
    sign: string
    scan: string
    remote: string
    prefsBtn: string
    statsInline: (files: number, bytes: string) => string
    sendPanelTitle: string
    sendPanelEyebrow: string
    routeOnPeerInline: string
    dropStripHint: string
    dropOverlayPrompt: (name: string) => string
    textShortcutShort: string
  }
> = {
  en: {
    heroTitle: 'AirPane — Send Files Between Phone & PC',
    shortSubtitle:
      'Free AirDrop alternative for iPhone, Android, Windows & Mac — transfer full-quality photos, folders & clipboard P2P with zero uploads.',
    pairEyebrow: 'Cross-Network · Different Wi-Fi or 4G/5G',
    pairTitle: 'Pair with QR or 6-Character Code',
    pairHostSub: 'Scan with your phone camera or share the link',
    pairGuestSub: 'Have a code on another device? Type or paste it here',
    pairFooter:
      'Only tiny handshake signals use the server — files always transfer directly P2P across Wi-Fi & 4G/5G.',
    copyCodeTitle: 'Click to copy pairing code',
    files: 'Files & Text',
    sign: 'Signature Pad',
    scan: 'Barcode Scanner',
    remote: 'Remote Control',
    prefsBtn: 'Preferences',
    statsInline: (files, bytes) => `${files} sent · ${bytes}`,
    sendPanelEyebrow: 'Send to Peer',
    sendPanelTitle: 'Files, Folders, or Text',
    routeOnPeerInline: 'Open files on peer',
    dropStripHint: 'Drop files/folders anywhere in this box, or press Cmd/Ctrl+V',
    dropOverlayPrompt: (name) => `Drop to send straight to ${name}`,
    textShortcutShort: 'Cmd/Ctrl+Enter to send',
  },
  'zh-CN': {
    heroTitle: 'AirPane — 跨设备浏览器直传',
    shortSubtitle: '同 Wi-Fi 免扫码 · 跨网直连 · 手机电脑原图/文件夹零压缩互传，文件 0 字节经过服务器',
    pairEyebrow: '跨网配对 · 不同 Wi-Fi / 4G·5G 均可用',
    pairTitle: '扫码或输入 6 位码连接',
    pairHostSub: '手机相机扫码，或复制链接发给另一台设备',
    pairGuestSub: '已有配对码？直接输入 6 位码或粘贴链接即可直连',
    pairFooter:
      '支持不同 Wi-Fi / 4G·5G 跨网直传：服务器仅转发极小握手信号，文件全程点对点 0 中转。',
    copyCodeTitle: '点击复制 6 位配对码',
    files: '文件与文字',
    sign: '手写签名板',
    scan: '无线扫码枪',
    remote: '遥控电脑',
    prefsBtn: '偏好',
    statsInline: (files, bytes) => `${files} 个文件 · ${bytes}`,
    sendPanelEyebrow: '发送给对方',
    sendPanelTitle: '文件、文件夹或文字',
    routeOnPeerInline: '文件送入',
    dropStripHint: '拖放文件或文件夹到卡片任意位置，或随时按 Cmd/Ctrl+V 秒传',
    dropOverlayPrompt: (name) => `松手立即发给 ${name}`,
    textShortcutShort: 'Cmd/Ctrl+Enter 发送',
  },
  ja: {
    heroTitle: 'AirPane — ブラウザ P2P ファイル転送',
    shortSubtitle:
      'iPhone・Android・Windows・Mac 対応の無料ブラウザ転送 — 同一 Wi-Fi QR 不要・別回線 P2P 直結で無劣化送信',
    pairEyebrow: '別回線ペアリング · 別 Wi-Fi / 4G・5G 対応',
    pairTitle: 'QR スキャンまたは 6 桁コードで接続',
    pairHostSub: 'スマホカメラでスキャン、またはリンクを共有',
    pairGuestSub: '相手端末の 6 桁コードを入力または貼り付け',
    pairFooter:
      'サーバー経由は小さな接続信号のみ。ファイル本体は常に端末間 P2P で直接転送されます。',
    copyCodeTitle: 'クリックしてコードをコピー',
    files: 'ファイル・文字',
    sign: '手書き署名',
    scan: 'バーコード読取',
    remote: 'リモコン',
    prefsBtn: '設定',
    statsInline: (files, bytes) => `${files} 件 · ${bytes}`,
    sendPanelEyebrow: '相手端末へ送信',
    sendPanelTitle: 'ファイル・フォルダ・テキスト',
    routeOnPeerInline: '受信後の起動先',
    dropStripHint: 'このカードへドロップ、または Cmd/Ctrl+V で即送信',
    dropOverlayPrompt: (name) => `ドロップして ${name} へ送信`,
    textShortcutShort: 'Cmd/Ctrl+Enter で送信',
  },
}

const PRO_CONTROLS_COPY: Record<
  LocaleId,
  {
    trustPeerBtn: string
    trustedBadge: string
    untrustPeerTitle: string
    directSaveBtn: string
    directSaveActive: (dirName: string) => string
    directSaveClearAria: string
    directDiskTag: string
    savedToDiskBadge: string
    toggleAutoAccept: string
    toggleQuickSave: string
    toggleAutoCopy: string
    pickFolderBtn: string
    downloadZipBtn: (count: number) => string
    zippingBtn: string
    openInPdfSign: string
    openInPdfMd: string
    openInPdfMerge: string
    openInCompress: string
    jumpToInbox: (count: number) => string
    newArrivalTag: string
    quickLaneLabel: string
    quickLanes: Record<TargetRouteId, string>
  }
> = {
  en: {
    trustPeerBtn: 'Trust Device',
    trustedBadge: 'TRUSTED',
    untrustPeerTitle: 'Click to remove trust',
    directSaveBtn: 'Direct Save Folder',
    directSaveActive: (dir) => `Streaming to: ${dir}`,
    directSaveClearAria: 'Clear direct save folder',
    directDiskTag: 'DISK STREAM',
    savedToDiskBadge: 'Saved to Disk ✓',
    toggleAutoAccept: 'Auto-accept files',
    toggleQuickSave: 'Quick Save (auto-download)',
    toggleAutoCopy: 'Auto-copy text',
    pickFolderBtn: 'Pick Folder',
    downloadZipBtn: (n) => `Download ZIP (${n})`,
    zippingBtn: 'Packing ZIP…',
    openInPdfSign: 'Sign PDF',
    openInPdfMd: 'PDF → MD',
    openInPdfMerge: 'Merge PDF',
    openInCompress: 'Compress',
    jumpToInbox: (n) => `Inbox (${n})`,
    newArrivalTag: 'NEW',
    quickLaneLabel: '1-Tap Instant Pipeline on Peer',
    quickLanes: {
      '': 'Inbox',
      'image-ocr': 'OCR',
      'image-bg-remover': 'AI Cutout',
      airlock: 'Privacy Mask',
      'pdf-signature': 'PDF Sign',
      'image-compressor': 'Compress',
      workflows: 'Batch Recipe',
    },
  },
  'zh-CN': {
    trustPeerBtn: '信任此设备',
    trustedBadge: '已信任',
    untrustPeerTitle: '点击取消信任',
    directSaveBtn: '直写本地文件夹',
    directSaveActive: (dir) => `直写落盘：${dir}`,
    directSaveClearAria: '取消直写文件夹',
    directDiskTag: '流式落盘',
    savedToDiskBadge: '已直写到硬盘 ✓',
    toggleAutoAccept: '免确认直收',
    toggleQuickSave: 'Quick Save（收完自动下载）',
    toggleAutoCopy: '收到文字自动复制',
    pickFolderBtn: '选择整个文件夹',
    downloadZipBtn: (n) => `打包下载 ZIP (${n})`,
    zippingBtn: '打包 ZIP 中…',
    openInPdfSign: 'PDF 签名',
    openInPdfMd: 'PDF 转 MD',
    openInPdfMerge: '合并 PDF',
    openInCompress: '压缩图片',
    jumpToInbox: (n) => `接收箱 (${n})`,
    newArrivalTag: '新收到',
    quickLaneLabel: '100x 捷径：直达对方工具流水线',
    quickLanes: {
      '': '接收箱',
      'image-ocr': '本地 OCR',
      'image-bg-remover': 'AI 抠图',
      airlock: '隐私打码',
      'pdf-signature': 'PDF 签名',
      'image-compressor': '图片压缩',
      workflows: '批量配方',
    },
  },
  ja: {
    trustPeerBtn: 'この端末を信頼',
    trustedBadge: '信頼済',
    untrustPeerTitle: '信頼を解除',
    directSaveBtn: '直接保存フォルダ',
    directSaveActive: (dir) => `直接書込先: ${dir}`,
    directSaveClearAria: '保存フォルダを解除',
    directDiskTag: '直接書込',
    savedToDiskBadge: 'ディスク保存済 ✓',
    toggleAutoAccept: '自動承認',
    toggleQuickSave: 'Quick Save（自動保存）',
    toggleAutoCopy: 'テキスト自動コピー',
    pickFolderBtn: 'フォルダ選択',
    downloadZipBtn: (n) => `ZIP で一括保存 (${n})`,
    zippingBtn: 'ZIP 作成中…',
    openInPdfSign: 'PDF 署名',
    openInPdfMd: 'PDF→MD',
    openInPdfMerge: 'PDF 結合',
    openInCompress: '画像圧縮',
    jumpToInbox: (n) => `受信箱 (${n})`,
    newArrivalTag: '新着',
    quickLaneLabel: 'ワンタップ直行パイプライン',
    quickLanes: {
      '': '受信箱',
      'image-ocr': 'OCR',
      'image-bg-remover': 'AI 切抜',
      airlock: '黒塗り',
      'pdf-signature': 'PDF 署名',
      'image-compressor': '圧縮',
      workflows: '一括レシピ',
    },
  },
}

function formatEta(remainingBytes: number, speedBps: number | undefined): string {
  if (!speedBps || speedBps <= 0 || remainingBytes <= 0) return ''
  const secs = Math.ceil(remainingBytes / speedBps)
  if (!Number.isFinite(secs) || secs <= 0) return ''
  if (secs < 60) return `~${secs}s`
  const mins = Math.floor(secs / 60)
  const rem = secs % 60
  return `~${mins}m ${rem}s`
}

function dedupeZipEntryPath(rawPath: string, used: Set<string>): string {
  const clean = rawPath.replace(/^\/+/, '') || 'file.bin'
  if (!used.has(clean)) {
    used.add(clean)
    return clean
  }
  const slashIdx = clean.lastIndexOf('/')
  const dir = slashIdx >= 0 ? clean.slice(0, slashIdx + 1) : ''
  const base = slashIdx >= 0 ? clean.slice(slashIdx + 1) : clean
  const dotIdx = base.lastIndexOf('.')
  const stem = dotIdx > 0 ? base.slice(0, dotIdx) : base
  const ext = dotIdx > 0 ? base.slice(dotIdx) : ''
  for (let i = 1; i < 500; i++) {
    const candidate = `${dir}${stem} (${i})${ext}`
    if (!used.has(candidate)) {
      used.add(candidate)
      return candidate
    }
  }
  const fallback = `${dir}${stem}-${Date.now()}${ext}`
  used.add(fallback)
  return fallback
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
  const proCopy = useLocalizedCopy(PRO_CONTROLS_COPY)
  const [deckMode, setDeckMode] = useState<AirPaneWorkspaceTab>(initialMode ?? 'files')
  const [prefsOpen, setPrefsOpen] = useState(false)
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
    isCurrentPeerTrusted,
    trustCurrentPeer,
    untrustDevice,
    autoAcceptFiles,
    setAutoAcceptFiles,
    autoSaveFiles,
    setAutoSaveFiles,
    autoCopyText,
    setAutoCopyText,
    directSaveDirName,
    canPickDirectSaveDir,
    pickDirectSaveDir,
    clearDirectSaveDir,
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
  const [zippingInbox, setZippingInbox] = useState(false)

  const [targetTool, setTargetTool] = useState<TargetRouteId>('')
  const [textDraft, setTextDraft] = useState('')
  const [textIntent, setTextIntent] = useState<AirPaneTextIntent>('none')
  const [stagedFiles, setStagedFiles] = useState<File[]>([])
  const [dropActive, setDropActive] = useState(false)
  const [highlightTick, setHighlightTick] = useState(0)

  const totalReceivedCount = receivedFiles.length + receivedTexts.length
  const latestReceivedAt = Math.max(
    receivedFiles[0]?.receivedAt ?? 0,
    receivedTexts[0]?.receivedAt ?? 0,
  )

  useEffect(() => {
    if (!latestReceivedAt) return
    setHighlightTick(Date.now())
    const timer = window.setTimeout(() => setHighlightTick(Date.now()), 12_500)
    return () => window.clearTimeout(timer)
  }, [latestReceivedAt])

  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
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

  // Generate QR code when host roomId is ready (carries selected peripheral mode if active)
  const joinUrl = useMemo(() => {
    if (!hostRoomId || typeof window === 'undefined') return ''
    const modeQuery = deckMode === 'sign' || deckMode === 'scan' ? `&mode=${deckMode}` : ''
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

  const handleBeamFiles = async (files: readonly AirPaneFileInput[], fromScanner = false) => {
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

  const handleDownloadZipReceived = async () => {
    if (receivedFiles.length === 0 || zippingInbox) return
    setZippingInbox(true)
    try {
      const usedPaths = new Set<string>()
      const entries = receivedFiles.map((item) => ({
        name: dedupeZipEntryPath(item.relativePath || item.file.name, usedPaths),
        blob: item.file,
      }))
      const zipBlob = await createStoreZip(entries)
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `airpane-bundle-${receivedFiles.length}-files.zip`
      a.click()
      trackToolOutput('download', 'airpane')
      window.setTimeout(() => URL.revokeObjectURL(url), 1200)
    } finally {
      setZippingInbox(false)
    }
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

  const activePrefsCount = useMemo(() => {
    let n = 0
    if (autoAcceptFiles || isCurrentPeerTrusted) n++
    if (!directSaveDirName && autoSaveFiles) n++
    if (autoCopyText) n++
    if (autoRouteIncoming) n++
    return n
  }, [
    autoAcceptFiles,
    isCurrentPeerTrusted,
    directSaveDirName,
    autoSaveFiles,
    autoCopyText,
    autoRouteIncoming,
  ])

  const renderTransfersPanel = () => {
    if (transfers.length === 0 && orphanPartials.length === 0) return null
    return (
      <ToolPanel
        eyebrow={copy.transfersEyebrow}
        title={copy.transfersTitle}
        actions={
          orphanPartials.length > 0 ? (
            <ToolButton variant="ghost" size="sm" onClick={() => void clearPartialCache()}>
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
              tr.status !== 'declined' &&
              tr.status !== 'failed'

            const statusTone =
              tr.status === 'completed'
                ? 'success'
                : tr.status === 'failed' ||
                    tr.status === 'cancelled' ||
                    tr.status === 'declined'
                  ? 'danger'
                  : tr.status === 'interrupted' ||
                      tr.status === 'paused' ||
                      tr.status === 'awaiting-accept'
                    ? 'accent'
                    : 'neutral'
            const etaLabel =
              tr.status === 'transferring'
                ? formatEta(tr.size - tr.transferredBytes, tr.speedBps)
                : ''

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
                    {tr.relativePath && (
                      <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                    )}
                    <span className="truncate font-semibold text-[var(--pt-ink)]">
                      {tr.relativePath || tr.name}
                    </span>
                    <ToolBadge tone={statusTone}>{copy.transferStatusLabels[tr.status]}</ToolBadge>
                    {tr.savedToDisk && (
                      <ToolBadge tone="success">{proCopy.directDiskTag}</ToolBadge>
                    )}
                    {resumedPct > 0 && (
                      <ToolBadge tone="neutral">{copy.resumedBadge(resumedPct)}</ToolBadge>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-[var(--pt-ink-muted)]">
                      {formatBytes(tr.transferredBytes)} / {formatBytes(tr.size)} ({pct}%)
                      {tr.status === 'transferring' && tr.speedBps && tr.speedBps > 0
                        ? ` · ${formatBytes(tr.speedBps)}/s${etaLabel ? ` · ${etaLabel}` : ''}`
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
    )
  }

  const renderInboxPanel = () => (
    <div id="airpane-inbox" className="scroll-mt-6">
      <ToolPanel
        eyebrow={copy.inboxEyebrow}
        title={
          totalReceivedCount > 0 ? `${copy.inboxTitle} (${totalReceivedCount})` : copy.inboxTitle
        }
        actions={
          receivedFiles.length >= 2 ||
          receivedFiles.some((item) => Boolean(item.relativePath)) ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant="primary"
                size="sm"
                disabled={zippingInbox}
                onClick={() => void handleDownloadZipReceived()}
              >
                <Package className="h-3.5 w-3.5" />
                <span>
                  {zippingInbox ? proCopy.zippingBtn : proCopy.downloadZipBtn(receivedFiles.length)}
                </span>
              </ToolButton>
              {receivedFiles.length >= 2 && (
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadAllReceived}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadAllFiles(receivedFiles.length)}</span>
                </ToolButton>
              )}
            </div>
          ) : undefined
        }
      >
        {receivedFiles.length === 0 && receivedTexts.length === 0 ? (
          <div
            className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-8 text-center text-xs text-[var(--pt-ink-muted)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            {copy.inboxEmpty}
          </div>
        ) : (
          <div className="space-y-3">
            {receivedFiles.map((item) => {
              const isImg = item.file.type.startsWith('image/')
              const isPdf =
                item.file.type === 'application/pdf' || /\.pdf$/i.test(item.file.name)
              const isTextFile = !isImg && !isPdf && isTextLikeFile(item.file)
              const thumb = thumbMap[item.id]
              const isFresh = highlightTick > 0 && highlightTick - item.receivedAt < 12_000
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 border p-3 transition-colors ${
                    isFresh
                      ? 'border-2 border-[var(--pt-success)] bg-[var(--pt-surface-elevated)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                  }`}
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
                        {item.relativePath ? (
                          <Folder className="h-5 w-5" />
                        ) : (
                          <FileText className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isFresh && <ToolBadge tone="success">{proCopy.newArrivalTag}</ToolBadge>}
                        {item.fromScanner && (
                          <ToolBadge tone="accent">{copy.fromScannerTag}</ToolBadge>
                        )}
                        {item.savedToDisk && (
                          <ToolBadge tone="success">{proCopy.savedToDiskBadge}</ToolBadge>
                        )}
                        <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                          {item.relativePath || item.file.name}
                        </span>
                      </div>
                      <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {formatBytes(item.file.size)} · {item.file.type || 'binary'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!item.savedToDisk && (
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => handleDownloadReceived(item.file)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadFile}</span>
                      </ToolButton>
                    )}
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
                          onClick={() => routeFileToTarget(item.file, 'image-compressor')}
                        >
                          <span>{proCopy.openInCompress}</span>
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
                    {isPdf && (
                      <>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => routeFileToTarget(item.file, 'pdf-signature')}
                        >
                          <span>{proCopy.openInPdfSign}</span>
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => routeFileToTarget(item.file, 'pdf-to-markdown')}
                        >
                          <span>{proCopy.openInPdfMd}</span>
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => routeFileToTarget(item.file, 'pdf-merger')}
                        >
                          <span>{proCopy.openInPdfMerge}</span>
                        </ToolButton>
                      </>
                    )}
                    {isTextFile && (
                      <>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            void item.file.text().then((t) => routeTextToTarget(t, 'airlock'))
                          }}
                        >
                          <Shield className="h-3 w-3" />
                          <span>{copy.openInAirlock}</span>
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            void item.file.text().then((t) => routeTextToTarget(t, 'omni'))
                          }}
                        >
                          <span>{copy.openInOmni}</span>
                        </ToolButton>
                      </>
                    )}
                  </div>
                </div>
              )
            })}

            {receivedTexts.map((item) => {
              const linkHref = extractSingleHttpUrl(item.text)
              const isFresh = highlightTick > 0 && highlightTick - item.receivedAt < 12_000
              return (
                <div
                  key={item.id}
                  className={`space-y-2 border p-3 transition-colors ${
                    isFresh
                      ? 'border-2 border-[var(--pt-success)] bg-[var(--pt-surface-elevated)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {isFresh && (
                    <div className="flex items-center gap-1.5">
                      <ToolBadge tone="success">{proCopy.newArrivalTag}</ToolBadge>
                    </div>
                  )}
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
  )

  return (
    <div className="space-y-5">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      {/* Compact Header: Top Nav + Identity on one clean row, crisp Title + 1-line subtitle */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase transition-colors hover:text-[var(--pt-accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{copy.backCatalog}</span>
          </Link>
          <AirPaneIdentityBar />
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="pt-display text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
              {modeCopy.heroTitle}
            </h1>
            <span className="text-sm text-[var(--pt-ink-soft)]">{modeCopy.shortSubtitle}</span>
          </div>
        </div>
      </div>

      {/* Staged Relay Banner (visible even before pairing!) */}
      {stagedFiles.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-3"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <div className="min-w-0">
              <div className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                {copy.stagedBanner(stagedFiles.length)}
              </div>
              <div className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                {stagedFiles
                  .slice(0, 3)
                  .map((f) => f.name)
                  .join(', ')}
                {stagedFiles.length > 3 ? ` +${stagedFiles.length - 3}` : ''}
              </div>
            </div>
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

      {/* Top-Priority Incoming Pairing Request Banner — ALWAYS visible, never hidden by reconnecting state */}
      <AirPaneIncomingInviteBanner />

      {/* Stage 1: Clean 2-Zone Pairing (Primary Nearby Radar + Unified Cross-Network QR/Code Card) */}
      {!isDeckVisible && (
        <div className="space-y-4">
          <AirPaneNearbyRadar hideInviteBanner />

          {/* Unified Cross-Network Pairing Panel (QR + 6-Char Code side-by-side in one cohesive card) */}
          <ToolPanel
            eyebrow={modeCopy.pairEyebrow}
            title={modeCopy.pairTitle}
            actions={
              hostRoomId ? (
                <ToolButton variant="ghost" size="sm" onClick={handleStartHost}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{copy.regenerateBtn}</span>
                </ToolButton>
              ) : undefined
            }
          >
            <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
              {/* Host QR Side */}
              <div
                className={
                  localInfo.platform === 'mobile'
                    ? 'order-2 border-t border-[var(--pt-border-subtle)] pt-5 lg:order-1 lg:border-t-0 lg:pt-0'
                    : 'order-1'
                }
              >
                {!hostRoomId ? (
                  <div className="space-y-3">
                    <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                      {modeCopy.pairHostSub}
                    </p>
                    <ToolButton
                      variant="primary"
                      onClick={handleStartHost}
                      disabled={connState === 'creating'}
                    >
                      <Radio className="h-4 w-4" />
                      <span>{copy.startHostBtn}</span>
                    </ToolButton>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
                    {qrDataUrl && (
                      <div
                        className="shrink-0 border-2 border-[var(--pt-border)] bg-white p-2 shadow-sm"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <img
                          src={qrDataUrl}
                          alt={`AirPane pairing QR code ${formatRoomCode(hostRoomId)}`}
                          className="h-36 w-36"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
                      <div>
                        <div className="text-xs text-[var(--pt-ink-muted)]">
                          {modeCopy.pairHostSub}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy(formatRoomCode(hostRoomId), 'room-code')}
                          title={modeCopy.copyCodeTitle}
                          className="mt-1 inline-flex cursor-pointer items-center gap-2 pt-mono text-3xl font-bold tracking-[0.18em] text-[var(--pt-accent)] transition-opacity hover:opacity-80"
                        >
                          <span>{formatRoomCode(hostRoomId)}</span>
                          {copiedKey === 'room-code' ? (
                            <Check className="h-4 w-4 text-[var(--pt-success)]" />
                          ) : (
                            <Copy className="h-4 w-4 opacity-50" />
                          )}
                        </button>
                      </div>

                      <div className="inline-flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            connState === 'error'
                              ? 'bg-[var(--pt-danger)]'
                              : 'animate-pulse bg-[var(--pt-accent)]'
                          }`}
                        />
                        <span
                          className={
                            connState === 'error' ? 'text-[var(--pt-danger)]' : undefined
                          }
                        >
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
                            className="pt-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{copy.openSelfTest}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Guest 6-Char Code Input Side */}
              <div
                className={
                  localInfo.platform === 'mobile'
                    ? 'order-1 lg:order-2 lg:border-l lg:border-[var(--pt-border-subtle)] lg:pl-6'
                    : 'order-2 border-t border-[var(--pt-border-subtle)] pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6'
                }
              >
                <form onSubmit={handleJoin} className="space-y-3">
                  <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                    {modeCopy.pairGuestSub}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[200px] flex-1">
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
                        aria-label={copy.codeLabel}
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
                    <ToolButton
                      type="submit"
                      variant="primary"
                      disabled={
                        extractJoinCode(joinInput).length < 4 ||
                        (isGuestConnecting &&
                          Boolean(roomId && extractJoinCode(joinInput) === roomId))
                      }
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>
                        {isGuestConnecting && roomId && extractJoinCode(joinInput) === roomId
                          ? copy.joinConnecting
                          : copy.joinBtn}
                      </span>
                    </ToolButton>
                  </div>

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
                </form>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <span>{modeCopy.pairFooter}</span>
              </span>

              {/* Quiet peripheral pre-selector (opens phone QR directly into Sign / Scan mode) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={deckMode === 'files' || deckMode === 'remote' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setDeckMode('files')}
                >
                  <Radio className="h-3 w-3" />
                  <span>{modeCopy.files}</span>
                </ToolButton>
                <ToolButton
                  variant={deckMode === 'sign' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setDeckMode('sign')}
                >
                  <PenTool className="h-3 w-3" />
                  <span>{modeCopy.sign}</span>
                </ToolButton>
                <ToolButton
                  variant={deckMode === 'scan' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setDeckMode('scan')}
                >
                  <ScanLine className="h-3 w-3" />
                  <span>
                    {modeCopy.scan}
                    {scannedBarcodes.length > 0 ? ` (${scannedBarcodes.length})` : ''}
                  </span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>

          {deckMode === 'sign' && <AirPaneSignaturePad />}
          {deckMode === 'scan' && <AirPaneBarcodeScanner />}
        </div>
      )}

      {/* Stage 2: Connected / Auto-Reconnecting Live P2P Deck */}
      {isDeckVisible && (
        <div className="space-y-4">
          {/* Sleek Single-Row Connection / Auto-Reconnect Strip */}
          <div
            className={`space-y-3 border-2 bg-[var(--pt-surface-elevated)] px-4 py-3 ${
              isReconnecting ? 'border-[var(--pt-accent)]' : 'border-[var(--pt-success)]'
            }`}
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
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
                      {peerInfo?.name ?? 'Peer'}
                    </span>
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
                    {sasCode && (
                      <ToolBadge tone="neutral">
                        <ShieldCheck className="h-3 w-3" />
                        <span>{sasCode}</span>
                      </ToolBadge>
                    )}
                    {completedFilesCount > 0 && (
                      <span className="hidden pt-mono text-xs text-[var(--pt-ink-muted)] sm:inline">
                        · {modeCopy.statsInline(completedFilesCount, formatBytes(totalTransferredBytes))}
                      </span>
                    )}
                    {remoteToast && (
                      <span className="pt-mono text-xs font-semibold text-[var(--pt-accent)]">
                        · {remoteToast}
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                  <>
                    {canPickDirectSaveDir &&
                      (directSaveDirName ? (
                        <div
                          className="inline-flex items-center gap-1.5 border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-success)]"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          <HardDrive className="h-3.5 w-3.5" />
                          <span>{proCopy.directSaveActive(directSaveDirName)}</span>
                          <button
                            type="button"
                            onClick={clearDirectSaveDir}
                            aria-label={proCopy.directSaveClearAria}
                            className="cursor-pointer pl-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => void pickDirectSaveDir()}
                        >
                          <FolderDown className="h-3.5 w-3.5" />
                          <span>{proCopy.directSaveBtn}</span>
                        </ToolButton>
                      ))}

                    <ToolButton
                      variant={prefsOpen ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setPrefsOpen((v) => !v)}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>
                        {modeCopy.prefsBtn}
                        {activePrefsCount > 0 ? ` (${activePrefsCount})` : ''}
                      </span>
                    </ToolButton>
                  </>
                )}
                <ToolButton variant="secondary" size="sm" onClick={handleDisconnect}>
                  <Unplug className="h-3.5 w-3.5" />
                  <span>{copy.disconnect}</span>
                </ToolButton>
              </div>
            </div>

            {/* Collapsible Preferences Tray (keeps all 5 automation controls 1-click accessible without cluttering the bar) */}
            {!isReconnecting && prefsOpen && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                {peerInfo?.name &&
                  (isCurrentPeerTrusted ? (
                    <button
                      type="button"
                      onClick={() => untrustDevice(peerInfo.name)}
                      title={proCopy.untrustPeerTitle}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs font-bold text-[var(--pt-success)] transition-opacity hover:opacity-80"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Star className="h-3.5 w-3.5 fill-current" />
                      <span>{proCopy.trustedBadge}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={trustCurrentPeer}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Star className="h-3.5 w-3.5" />
                      <span>{proCopy.trustPeerBtn}</span>
                    </button>
                  ))}
                <ToolToggle
                  checked={autoAcceptFiles || isCurrentPeerTrusted}
                  onChange={(next) => {
                    if (isCurrentPeerTrusted && !next && peerInfo?.name) {
                      untrustDevice(peerInfo.name)
                    }
                    setAutoAcceptFiles(next)
                  }}
                  label={proCopy.toggleAutoAccept}
                />
                {!directSaveDirName && (
                  <ToolToggle
                    checked={autoSaveFiles}
                    onChange={setAutoSaveFiles}
                    label={proCopy.toggleQuickSave}
                  />
                )}
                <ToolToggle
                  checked={autoCopyText}
                  onChange={setAutoCopyText}
                  label={proCopy.toggleAutoCopy}
                />
                <ToolToggle
                  checked={autoRouteIncoming}
                  onChange={setAutoRouteIncoming}
                  label={copy.autoRouteToggle}
                />
              </div>
            )}
          </div>

          {/* While reconnecting to an old device, keep Nearby Radar visible so the user can immediately connect to a device on the new network without being blocked */}
          {isReconnecting && (
            <div className="space-y-4">
              <AirPaneNearbyRadar hideInviteBanner />
              {renderTransfersPanel()}
              {(receivedFiles.length > 0 || receivedTexts.length > 0) && renderInboxPanel()}
            </div>
          )}

          {/* Connected Workspace Tabs: Files & Text | Signature Pad | Barcode Scanner | Remote Pad */}
          {isConnected && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant={deckMode === 'files' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setDeckMode('files')}
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>
                    {modeCopy.files}
                    {deckMode !== 'files' && totalReceivedCount > 0
                      ? ` (${totalReceivedCount})`
                      : ''}
                  </span>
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
                <ToolButton
                  variant={deckMode === 'remote' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setDeckMode('remote')}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  <span>{modeCopy.remote}</span>
                </ToolButton>
              </div>

              {/* Peripheral & Remote Modes */}
              {deckMode === 'sign' && <AirPaneSignaturePad />}
              {deckMode === 'scan' && <AirPaneBarcodeScanner />}
              {deckMode === 'remote' && (
                <ToolPanel eyebrow={copy.remoteEyebrow} title={copy.remoteTitle}>
                  <p className="mb-3 text-xs text-[var(--pt-ink-soft)]">{copy.remoteHint}</p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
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
              )}

              {/* Primary Workspace: Send Left · Live Transfers & Inbox Right */}
              {deckMode === 'files' && (
                <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:items-start">
                  {/* LEFT COLUMN: Single Unified Omni-Composer (Files + Folders + Camera + Text) */}
                  <div
                    data-pt-dropzone="airpane"
                    onDragOver={(e) => {
                      if (!hasDroppedFiles(e.dataTransfer)) return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = 'copy'
                      if (!dropActive) setDropActive(true)
                    }}
                    onDragLeave={(e) => {
                      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                      setDropActive(false)
                    }}
                    onDrop={(e) => {
                      if (!hasDroppedFiles(e.dataTransfer)) return
                      e.preventDefault()
                      setDropActive(false)
                      void extractDroppedFilesWithPaths(e.dataTransfer).then((entries) => {
                        if (entries.length > 0) void handleBeamFiles(entries, false)
                      })
                    }}
                    className="relative"
                  >
                    {dropActive && (
                      <div
                        className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]/95 px-6 text-center backdrop-blur-[1px]"
                        style={{ borderRadius: 'var(--pt-radius-card)' }}
                      >
                        <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
                        <div className="pt-mono text-sm font-bold text-[var(--pt-accent)]">
                          {modeCopy.dropOverlayPrompt(peerInfo?.name ?? 'Peer')}
                        </div>
                      </div>
                    )}

                    <ToolPanel
                      eyebrow={modeCopy.sendPanelEyebrow}
                      title={modeCopy.sendPanelTitle}
                      actions={
                        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                          <span className="shrink-0 whitespace-nowrap pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
                            {modeCopy.routeOnPeerInline}
                          </span>
                          <ToolSelect
                            size="sm"
                            value={targetTool}
                            onChange={(e) => setTargetTool(e.target.value as TargetRouteId)}
                            aria-label={copy.targetToolLabel}
                            className="w-auto min-w-0 max-w-full"
                          >
                            {TARGET_KEYS.map((key) => (
                              <option key={key || 'inbox'} value={key}>
                                {copy.targetOptions[key]}
                              </option>
                            ))}
                          </ToolSelect>
                        </div>
                      }
                    >
                      <div className="space-y-4">
                        {/* Compact File / Folder / Camera Drop Strip */}
                        <div
                          className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-3.5"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
                            <Upload className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                            <span className="text-xs leading-snug text-[var(--pt-ink-soft)]">
                              {modeCopy.dropStripHint}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ToolButton
                              variant="primary"
                              size="sm"
                              onClick={() => fileInputRef.current?.click()}
                            >
                              <Paperclip className="h-3.5 w-3.5" />
                              <span>{copy.pickFilesBtn}</span>
                            </ToolButton>
                            <ToolButton
                              variant="secondary"
                              size="sm"
                              onClick={() => folderInputRef.current?.click()}
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              <span>{proCopy.pickFolderBtn}</span>
                            </ToolButton>
                            <ToolButton
                              variant="secondary"
                              size="sm"
                              onClick={() => cameraInputRef.current?.click()}
                            >
                              <Camera className="h-3.5 w-3.5" />
                              <span>{copy.cameraScanBtn}</span>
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
                          <input
                            ref={folderInputRef}
                            type="file"
                            multiple
                            {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                            className="hidden"
                            onChange={(e) => {
                              const files = Array.from(e.target.files ?? [])
                              if (files.length > 0) {
                                const entries = files.map((file) => ({
                                  file,
                                  relativePath:
                                    (file as File & { webkitRelativePath?: string })
                                      .webkitRelativePath || file.name,
                                }))
                                void handleBeamFiles(entries, false)
                              }
                              e.target.value = ''
                            }}
                          />
                        </div>

                        {/* Unified Text / Link / Code Composer right inside the same card */}
                        <div className="space-y-2.5">
                          <ToolTextarea
                            rows={4}
                            value={textDraft}
                            onChange={(e) => setTextDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (
                                (e.metaKey || e.ctrlKey) &&
                                e.key === 'Enter' &&
                                textDraft.trim()
                              ) {
                                e.preventDefault()
                                handleBeamText()
                              }
                            }}
                            placeholder={copy.textPlaceholder}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <ToolSelect
                              size="sm"
                              value={textIntent}
                              onChange={(e) =>
                                setTextIntent(e.target.value as AirPaneTextIntent)
                              }
                              aria-label={copy.textIntentLabel}
                              className="w-auto min-w-0 max-w-full"
                            >
                              <option value="none">{copy.intentNone}</option>
                              <option value="magnifier">{copy.intentMagnifier}</option>
                              <option value="airlock">{copy.intentAirlock}</option>
                            </ToolSelect>
                            <div className="ml-auto flex shrink-0 items-center gap-2.5">
                              <span className="hidden pt-mono text-[0.72rem] text-[var(--pt-ink-muted)] sm:inline">
                                {modeCopy.textShortcutShort}
                              </span>
                              <ToolButton
                                variant="primary"
                                size="sm"
                                disabled={!textDraft.trim()}
                                onClick={handleBeamText}
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>{copy.sendTextBtn}</span>
                              </ToolButton>
                            </div>
                          </div>
                        </div>
                      </div>
                    </ToolPanel>
                  </div>

                  {/* RIGHT COLUMN: Live Incoming Offers, Active Transfers & Inbox (right at eye level!) */}
                  <div className="space-y-4">
                    <AirPaneIncomingOffersCard />
                    {renderTransfersPanel()}
                    {renderInboxPanel()}
                  </div>
                </div>
              )}

              {/* When user is in Sign/Scan/Remote tab, still surface any incoming offers or active transfers cleanly */}
              {deckMode !== 'files' && (
                <div className="space-y-4">
                  <AirPaneIncomingOffersCard />
                  {renderTransfersPanel()}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Strengths, 3-Step Quick Start & Power-User Recipes */}
      <AirPaneGuideShowcase />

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

      {/* Network Compatibility Reference (below-the-fold, zero-relay transparency) */}
      <ToolPanel
        eyebrow={copy.networkMatrixEyebrow}
        title={copy.networkMatrixTitle}
      >
        {/* Mobile stacked cards: avoids squeezing the explanation column on narrow screens */}
        <div className="space-y-2.5 md:hidden">
          {copy.networkMatrixRows.map((row) => (
            <div
              key={row.pair}
              className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5">
                <div className="min-w-0 text-xs font-semibold leading-snug text-[var(--pt-ink)]">
                  {row.pair}
                </div>
                <ToolBadge tone={row.tone} className="shrink-0 whitespace-nowrap">
                  {row.rate}
                </ToolBadge>
              </div>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {row.why}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop / tablet table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] uppercase">
                <th className="w-[30%] py-2 pr-4 font-semibold">
                  {copy.networkMatrixColPair}
                </th>
                <th className="w-[1%] whitespace-nowrap py-2 pr-4 font-semibold">
                  {copy.networkMatrixColRate}
                </th>
                <th className="py-2 font-semibold">{copy.networkMatrixColWhy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pt-border-subtle)]">
              {copy.networkMatrixRows.map((row) => (
                <tr key={row.pair} className="align-top">
                  <td className="py-2.5 pr-4 font-semibold leading-snug text-[var(--pt-ink)]">
                    {row.pair}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-4">
                    <ToolBadge tone={row.tone} className="whitespace-nowrap">
                      {row.rate}
                    </ToolBadge>
                  </td>
                  <td className="py-2.5 leading-relaxed text-[var(--pt-ink-soft)]">
                    {row.why}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 border-t border-[var(--pt-border-subtle)] pt-2.5 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
          {copy.networkMatrixFooter}
        </p>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.quickFaqEyebrow}
        title={copy.quickFaqTitle}
        actions={
          <Link
            to="/drop"
            className="inline-flex items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[0.72rem] font-semibold text-[var(--pt-accent)] transition-colors hover:border-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <span>{copy.dropLinkBtn}</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
          </Link>
        }
      >
        <dl className="grid gap-3 md:grid-cols-2">
          {copy.quickFaqs.map((item) => (
            <div
              key={item.q}
              className="space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <dt className="text-xs font-bold leading-snug text-[var(--pt-ink)]">{item.q}</dt>
              <dd className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">{item.a}</dd>
            </div>
          ))}
        </dl>
      </ToolPanel>

      <ToolCoCreationSection
        toolId="airpane"
        toolName={copy.title}
        toolCode="P2P"
        categoryId="airpane"
      />
    </div>
  )
}
