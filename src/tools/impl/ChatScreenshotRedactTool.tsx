import {
  Check,
  Columns2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Loader2,
  MousePointerClick,
  PenTool,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react'
import {
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  type AvatarMaskStyle,
  type ChatPlatform,
  type ChatRegion,
  EMOJI_CHOICES,
  type RedactRenderOptions,
  type RegionKind,
  type ResolvedPlatform,
  SPEAKER_PALETTE,
  type SpeakerProfile,
  type TextMaskStyle,
  analyzeChatScreenshotStructure,
  boxesOverlap,
  classifySensitiveChatText,
  generateDemoChatScreenshot,
  renderRedactedChatCanvas,
  sampleSurroundingColor,
} from '#/tools/image/chatRedactEngine'
import '#/tools/image/chatRedactMotion.css'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  type LoadedImage,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { AnimatedMetricValue } from '#/tools/pdf/AnimatedMetricValue'

type OcrLang = 'chi_sim+eng' | 'eng' | 'jpn+eng'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'
type StageMode = 'select' | 'draw' | 'compare'
type InspectorTab = 'style' | 'speakers' | 'ocr'

interface UndoSnapshot {
  label: string
  regions: ChatRegion[]
  speakers: SpeakerProfile[]
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<
    Array<{
      format: string
      rawValue: string
      boundingBox?: DOMRectReadOnly
      cornerPoints?: Array<{ x: number; y: number }>
    }>
  >
}

const DEMO_DRAG_MIME = 'application/x-panetool-chat-demo'

const SOLID_SWATCHES = ['#111827', '#334155', '#E2E8F0', '#F5326F', '#2563EB'] as const
const MARKER_SWATCHES = ['#18181B', '#FACC15', '#F5326F', '#22C55E', '#38BDF8'] as const

const COPY: Record<
  LocaleId,
  {
    heroEyebrow: string
    heroTitle: string
    heroSub: string
    dropTitle: string
    dropSub: string
    browseBtn: string
    pasteHint: string
    demoSectionTitle: string
    demoDragHint: string
    demoWechatTitle: string
    demoWechatSub: string
    demoLineTitle: string
    demoLineSub: string
    demoTgTitle: string
    demoTgSub: string
    platformAuto: string
    platformWechat: string
    platformLine: string
    platformTelegram: string
    themeLight: string
    themeDark: string
    wallpaperWarn: string
    replaceBtn: string
    undoBtn: string
    copyBtn: string
    copiedBtn: string
    exportBtn: string
    layerAvatars: string
    layerHeader: string
    layerNicknames: string
    layerStatusbar: string
    layerSensitive: string
    deepScanBtn: string
    deepScanning: (pct: number) => string
    deepScanDone: (count: number) => string
    modeSelect: string
    modeDraw: string
    modeCompare: string
    holdPeek: string
    showGuides: string
    splitOriginal: string
    splitMasked: string
    stageHintSelect: string
    stageHintDraw: string
    stageHintCompare: string
    tabStyle: string
    tabSpeakers: string
    tabOcr: string
    avatarStyleLabel: string
    avRoleBadge: string
    avEmoji: string
    avFrosted: string
    avMosaic: string
    avSolid: string
    textStyleLabel: string
    txSeamless: string
    txFrosted: string
    txMosaic: string
    txMarker: string
    txSolid: string
    strengthLabel: string
    paddingLabel: string
    colorLabel: string
    watermarkToggle: string
    watermarkPlaceholder: string
    watermarkOpacity: string
    speakersTitle: string
    speakersSub: string
    speakersEmpty: string
    cycleStickerHint: string
    messagesUnit: (n: number) => string
    ocrLangLabel: string
    langZhEng: string
    langEng: string
    langJaEng: string
    customWordsLabel: string
    customWordsPlaceholder: string
    ocrListTitle: string
    ocrEmptyHint: string
    deleteManual: string
    formatLabel: string
    exifStripped: string
    maskedCounter: string
    localBadge: string
    toastUndid: (label: string) => string
    toastCopied: string
    toastCopyFailed: string
    toastExported: string
    toastManualAdded: string
    toastPlatformRescanned: (name: string) => string
    errorLoad: string
    errorOcr: string
    kindLabels: Record<RegionKind, string>
  }
> = {
  en: {
    heroEyebrow: 'Chat Privacy Studio · Zero Uploads',
    heroTitle: 'Auto-Redact WeChat, LINE & Telegram Screenshots',
    heroSub:
      'Instantly detects avatars, group nicknames, top contact headers, and sensitive messages 100% locally — replace avatars with consistent anonymous role badges or Emoji stickers.',
    dropTitle: 'Drop, browse, or paste (⌘V / Ctrl+V) a chat screenshot',
    dropSub: 'Supports single chats, group chats, light/dark themes, and long scrolling screenshots',
    browseBtn: 'Choose Screenshot',
    pasteHint: 'Or drag any sample phone card below straight into the drop zone',
    demoSectionTitle: 'Try Instant Sample Chats (Click or Drag into Stage)',
    demoDragHint: 'Zero setup · Runs live structure scan',
    demoWechatTitle: 'WeChat Group',
    demoWechatSub: 'Light · 3 Speakers · Phone & Amount',
    demoLineTitle: 'LINE Group',
    demoLineSub: 'Classic Sky · Circles · Order & Email',
    demoTgTitle: 'Telegram Dark',
    demoTgSub: 'Dark Navy · Colored Names · @Handle',
    platformAuto: 'Auto',
    platformWechat: 'WeChat',
    platformLine: 'LINE',
    platformTelegram: 'Telegram',
    themeLight: 'Light',
    themeDark: 'Dark',
    wallpaperWarn:
      'Custom chat wallpaper detected — click any missed box or use Draw Mode to fine-tune.',
    replaceBtn: 'New Image',
    undoBtn: 'Undo',
    copyBtn: 'Copy Image',
    copiedBtn: 'Copied!',
    exportBtn: 'Export Clean Image',
    layerAvatars: 'Avatars',
    layerHeader: 'Top Name',
    layerNicknames: 'Nicknames',
    layerStatusbar: 'Status Bar',
    layerSensitive: 'Sensitive / QR',
    deepScanBtn: 'Deep OCR & QR Scan',
    deepScanning: (pct) => `Scanning text (${pct}%)…`,
    deepScanDone: (count) => `${count} sensitive hit${count === 1 ? '' : 's'}`,
    modeSelect: 'Click & Adjust',
    modeDraw: 'Draw Box',
    modeCompare: 'Split Compare',
    holdPeek: 'Hold to Peek',
    showGuides: 'Guides',
    splitOriginal: 'ORIGINAL',
    splitMasked: 'REDACTED',
    stageHintSelect: 'Click any box to toggle · Drag selected box to move or resize corner',
    stageHintDraw: 'Drag anywhere on the screenshot to add a custom privacy box',
    stageHintCompare: 'Drag the center handle left or right to verify every masked area',
    tabStyle: 'Styles',
    tabSpeakers: 'Speakers',
    tabOcr: 'OCR & Words',
    avatarStyleLabel: 'Avatar Anonymizer Style',
    avRoleBadge: 'Role Badge',
    avEmoji: 'Emoji',
    avFrosted: 'Frosted',
    avMosaic: 'Mosaic',
    avSolid: 'Solid',
    textStyleLabel: 'Names & Sensitive Text Style',
    txSeamless: 'Seamless Erase',
    txFrosted: 'Frosted',
    txMosaic: 'Mosaic',
    txMarker: 'Marker',
    txSolid: 'Solid Bar',
    strengthLabel: 'Blur / Mosaic Strength',
    paddingLabel: 'Box Margin',
    colorLabel: 'Mask Accent Color',
    watermarkToggle: 'Diagonal Security Watermark',
    watermarkPlaceholder: 'CONFIDENTIAL · DO NOT FORWARD',
    watermarkOpacity: 'Opacity',
    speakersTitle: 'Clustered Chat Participants',
    speakersSub:
      'Same avatars are automatically grouped so readers can still follow who is talking.',
    speakersEmpty: 'No avatar columns detected yet. Switch platform or draw manual boxes.',
    cycleStickerHint: 'Click avatar badge to cycle Emoji / color',
    messagesUnit: (n) => `${n} msg${n === 1 ? '' : 's'}`,
    ocrLangLabel: 'OCR Language Pack',
    langZhEng: 'Chinese + English',
    langEng: 'English (Fastest)',
    langJaEng: 'Japanese + English',
    customWordsLabel: 'Extra Blocklist Words (comma-separated)',
    customWordsPlaceholder: 'e.g. Alex, Acme Corp, wxid_1234',
    ocrListTitle: 'Detected Regions',
    ocrEmptyHint: 'Run Deep OCR & QR Scan to also catch phones, @handles, amounts, emails & QR codes.',
    deleteManual: 'Remove box',
    formatLabel: 'Export Format',
    exifStripped: 'EXIF Stripped',
    maskedCounter: 'Masked',
    localBadge: '100% Local',
    toastUndid: (label) => `Undid: ${label}`,
    toastCopied: 'Clean image copied to clipboard',
    toastCopyFailed: 'Clipboard copy not permitted here — use Export instead',
    toastExported: 'Clean screenshot exported (EXIF stripped)',
    toastManualAdded: 'Added custom privacy box',
    toastPlatformRescanned: (name) => `Scanned with ${name} layout`,
    errorLoad: 'Unable to load this image file.',
    errorOcr: 'Local OCR failed to initialize. Check network for first-time language caching.',
    kindLabels: {
      avatar: 'Avatar',
      header: 'Header',
      nickname: 'Nickname',
      statusbar: 'Status Bar',
      sensitive: 'Sensitive',
      qr: 'QR Code',
      manual: 'Manual',
    },
  },
  'zh-CN': {
    heroEyebrow: '聊天截图隐私工作室 · 纯本地零上传',
    heroTitle: '微信 · LINE · Telegram 聊天截图智能打码',
    heroSub:
      '毫秒级自动识别头像、群昵称与顶部联系人栏，同一人自动归类为统一匿名角色标徽或 Emoji 贴纸，分享聊天记录既保隐私又看得清对话脉络。',
    dropTitle: '拖入、选择或直接粘贴（⌘V / Ctrl+V）聊天截图',
    dropSub: '支持单聊、群聊、浅色/深色主题及超长滚动聊天记录截图',
    browseBtn: '选择聊天截图',
    pasteHint: '也可以直接点击或拖拽下方示例手机卡片到虚线区体验',
    demoSectionTitle: '一键体验仿真聊天示例（点击或直接拖入上方区域）',
    demoDragHint: '零准备 · 实时演示结构扫描与角色打码',
    demoWechatTitle: '微信群聊',
    demoWechatSub: '浅色主题 · 3位成员 · 含手机与金额',
    demoLineTitle: 'LINE 群聊',
    demoLineSub: '经典天蓝 · 圆形头像 · 含单号与邮箱',
    demoTgTitle: 'Telegram 暗黑',
    demoTgSub: '深海暗色 · 彩色昵称 · 含 @账号与IP',
    platformAuto: '自动识别',
    platformWechat: '微信',
    platformLine: 'LINE',
    platformTelegram: 'Telegram',
    themeLight: '浅色',
    themeDark: '暗黑',
    wallpaperWarn: '检测到自定义聊天壁纸，如个别头像漏检，可点击补选或切换到「自由框选」微调。',
    replaceBtn: '换一张图',
    undoBtn: '撤销',
    copyBtn: '复制图片',
    copiedBtn: '已复制!',
    exportBtn: '导出无痕图片',
    layerAvatars: '头像',
    layerHeader: '顶部名称',
    layerNicknames: '群昵称',
    layerStatusbar: '状态栏',
    layerSensitive: '敏感字/码',
    deepScanBtn: '深度扫描文字与二维码',
    deepScanning: (pct) => `本地文字扫描中 (${pct}%)…`,
    deepScanDone: (count) => `捕获 ${count} 处敏感信息`,
    modeSelect: '点选微调',
    modeDraw: '自由框选',
    modeCompare: '拉帘对比',
    holdPeek: '按住看原图',
    showGuides: '显示框线',
    splitOriginal: '原图',
    splitMasked: '打码后',
    stageHintSelect: '轻点任意框开关打码 · 拖动选中框可移动，拖右下角可调大小',
    stageHintDraw: '在截图任意位置按住拖动，自由补充遮挡框（如表情包、聊天内图片）',
    stageHintCompare: '左右拖动中间拉帘，逐行核对打码效果是否无遗漏',
    tabStyle: '打码风格',
    tabSpeakers: '角色分组',
    tabOcr: '文字与敏感词',
    avatarStyleLabel: '头像匿名替换风格',
    avRoleBadge: '角色字母',
    avEmoji: 'Emoji贴纸',
    avFrosted: '毛玻璃',
    avMosaic: '马赛克',
    avSolid: '纯色遮挡',
    textStyleLabel: '昵称 / 顶栏 / 敏感文字风格',
    txSeamless: '无痕吸色隐去',
    txFrosted: '毛玻璃',
    txMosaic: '马赛克',
    txMarker: '马克笔',
    txSolid: '纯色条',
    strengthLabel: '模糊 / 马赛克强度',
    paddingLabel: '遮挡外扩边距',
    colorLabel: '遮挡主色调',
    watermarkToggle: '添加斜向防转发水印',
    watermarkPlaceholder: '仅供内部沟通 · 禁止外传',
    watermarkOpacity: '透明度',
    speakersTitle: '自动归类的群聊角色',
    speakersSub: '自动识别相同头像归为同一人，打码后发小红书/群里依然能分清谁在说话。',
    speakersEmpty: '暂未检测到明显头像列，可切换上方平台预设或用「自由框选」补充。',
    cycleStickerHint: '点击左侧头像徽标可切换该角色的 Emoji / 配色',
    messagesUnit: (n) => `${n} 条发言`,
    ocrLangLabel: '本地 OCR 语言包',
    langZhEng: '中文 + 英文',
    langEng: '仅英文（最快）',
    langJaEng: '日文 + 英文',
    customWordsLabel: '自定义必打码关键词（逗号分隔）',
    customWordsPlaceholder: '例如：张三, 某公司, wxid_888',
    ocrListTitle: '已识别区域列表',
    ocrEmptyHint: '点击「深度扫描文字与二维码」可继续自动捕获手机号、@账号、转账金额、邮箱与二维码。',
    deleteManual: '删除此框',
    formatLabel: '导出格式',
    exifStripped: '已剥离 EXIF',
    maskedCounter: '已遮挡',
    localBadge: '100% 本地',
    toastUndid: (label) => `已撤销：${label}`,
    toastCopied: '已复制打码后的高清图片到剪贴板',
    toastCopyFailed: '当前浏览器限制剪贴板写入，请点击导出图片',
    toastExported: '已导出无痕图片（自动剥离 EXIF 元数据）',
    toastManualAdded: '已添加自定义遮挡框',
    toastPlatformRescanned: (name) => `已按 ${name} 布局重新扫描`,
    errorLoad: '无法读取该图片文件，请换一张常见格式图片。',
    errorOcr: '本地 OCR 引擎初始化失败（首次使用需联网缓存语言包）。',
    kindLabels: {
      avatar: '头像',
      header: '顶栏名称',
      nickname: '群昵称',
      statusbar: '状态栏',
      sensitive: '敏感文字',
      qr: '二维码',
      manual: '手动框',
    },
  },
  ja: {
    heroEyebrow: 'チャットプライバシー保護 · 完全ローカル処理',
    heroTitle: 'LINE・WeChat・Telegram スクショ自動モザイク',
    heroSub:
      'アイコン・グループ名・送信者名をローカルで瞬時に自動検出し、同一人物ごとに統一ロールバッジや絵文字スタンプへ差し替えられます。',
    dropTitle: 'チャット画面のスクショをドロップ・選択、または貼り付け（⌘V / Ctrl+V）',
    dropSub: '1対1・グループチャット・ライト/ダークモード・縦長スクショに対応',
    browseBtn: 'スクショを選択',
    pasteHint: '下のサンプルスマホカードを直接ドラッグしても試せます',
    demoSectionTitle: 'サンプルチャットで今すぐ体験（クリックまたはドラッグ）',
    demoDragHint: '準備不要 · リアルタイム構造スキャン',
    demoWechatTitle: 'WeChat グループ',
    demoWechatSub: 'ライト · 3名 · 電話と金額入り',
    demoLineTitle: 'LINE グループ',
    demoLineSub: '定番ブルー · 丸アイコン · 予約番号入り',
    demoTgTitle: 'Telegram ダーク',
    demoTgSub: 'ダークテーマ · カラー名 · @ID入り',
    platformAuto: '自動判定',
    platformWechat: 'WeChat',
    platformLine: 'LINE',
    platformTelegram: 'Telegram',
    themeLight: 'ライト',
    themeDark: 'ダーク',
    wallpaperWarn: '背景壁紙を検出しました。漏れがある場合はクリックまたは「枠を追加」で微調整してください。',
    replaceBtn: '別の画像',
    undoBtn: '戻す',
    copyBtn: '画像をコピー',
    copiedBtn: 'コピー完了!',
    exportBtn: '安全に書き出す',
    layerAvatars: 'アイコン',
    layerHeader: '上部タイトル',
    layerNicknames: '送信者名',
    layerStatusbar: 'ステータスバー',
    layerSensitive: '機密文字/QR',
    deepScanBtn: '文字＆QR詳細スキャン',
    deepScanning: (pct) => `ローカルOCR解析中 (${pct}%)…`,
    deepScanDone: (count) => `${count} 件の機密を検出`,
    modeSelect: '選択・調整',
    modeDraw: '枠を追加',
    modeCompare: '分割比較',
    holdPeek: '長押しで原本',
    showGuides: '枠線表示',
    splitOriginal: '元画像',
    splitMasked: '加工後',
    stageHintSelect: '枠をクリックでON/OFF · 選択枠は移動やリサイズが可能',
    stageHintDraw: '画像上をドラッグして任意のプライバシー枠を追加',
    stageHintCompare: '中央のハンドルを左右に動かして漏れを確認',
    tabStyle: 'マスク形式',
    tabSpeakers: '発言者',
    tabOcr: 'OCR・語句',
    avatarStyleLabel: 'アイコン匿名化スタイル',
    avRoleBadge: 'ロール記号',
    avEmoji: '絵文字',
    avFrosted: 'すりガラス',
    avMosaic: 'モザイク',
    avSolid: '塗りつぶし',
    textStyleLabel: '名前・機密文字スタイル',
    txSeamless: '背景色で自然に消す',
    txFrosted: 'すりガラス',
    txMosaic: 'モザイク',
    txMarker: 'マーカー',
    txSolid: '黒塗りバー',
    strengthLabel: 'ぼかし / モザイク強度',
    paddingLabel: '余白マージン',
    colorLabel: 'マスクカラー',
    watermarkToggle: '斜め透かしを追加',
    watermarkPlaceholder: '社外秘 · 転載禁止',
    watermarkOpacity: '不透明度',
    speakersTitle: '自動グループ化された参加者',
    speakersSub: '同じアイコンを自動判別するため、匿名化しても会話の流れが分かりやすいままです。',
    speakersEmpty: 'アイコン列が検出されていません。アプリ切替か「枠を追加」をご利用ください。',
    cycleStickerHint: 'バッジをクリックすると絵文字・色を変更できます',
    messagesUnit: (n) => `${n} 件の発言`,
    ocrLangLabel: 'ローカルOCR言語',
    langZhEng: '中国語 + 英語',
    langEng: '英語のみ（最速）',
    langJaEng: '日本語 + 英語',
    customWordsLabel: '追加NGワード（カンマ区切り）',
    customWordsPlaceholder: '例：田中, 株式会社〇〇, @handle',
    ocrListTitle: '検出されたエリア',
    ocrEmptyHint: '「文字＆QR詳細スキャン」を実行すると電話番号・@ID・金額・メール・QRも自動検出します。',
    deleteManual: '枠を削除',
    formatLabel: '書き出し形式',
    exifStripped: 'EXIF自動削除',
    maskedCounter: 'マスク済',
    localBadge: '100% ローカル',
    toastUndid: (label) => `元に戻しました：${label}`,
    toastCopied: '加工済み画像をクリップボードにコピーしました',
    toastCopyFailed: 'クリップボードへの書き込みが制限されています。書き出しをご利用ください',
    toastExported: 'EXIFを除去して画像を書き出しました',
    toastManualAdded: 'カスタム枠を追加しました',
    toastPlatformRescanned: (name) => `${name} レイアウトで再スキャンしました`,
    errorLoad: '画像を読み込めませんでした。',
    errorOcr: 'ローカルOCRの初期化に失敗しました。初回は言語パック取得に通信が必要です。',
    kindLabels: {
      avatar: 'アイコン',
      header: 'タイトル',
      nickname: '送信者名',
      statusbar: '上部バー',
      sensitive: '機密文字',
      qr: 'QRコード',
      manual: '手動枠',
    },
  },
}

function getKindRingClass(kind: RegionKind, redacted: boolean): string {
  if (!redacted) {
    return 'border-dashed border-slate-400/80 bg-slate-500/5 hover:bg-slate-500/15'
  }
  switch (kind) {
    case 'avatar':
      return 'border-sky-400/90 bg-sky-400/10 hover:bg-sky-400/20'
    case 'header':
      return 'border-violet-400/90 bg-violet-400/10 hover:bg-violet-400/20'
    case 'nickname':
      return 'border-amber-400/90 bg-amber-400/10 hover:bg-amber-400/20'
    case 'statusbar':
      return 'border-slate-400/85 bg-slate-400/10'
    case 'sensitive':
    case 'qr':
      return 'border-rose-500/95 bg-rose-500/12 hover:bg-rose-500/20'
    case 'manual':
      return 'border-emerald-400/90 bg-emerald-400/10 hover:bg-emerald-400/20'
  }
}

export function ChatScreenshotRedactTool() {
  const t = useLocalizedCopy(COPY)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const runIdRef = useRef(0)
  const ocrRunIdRef = useRef(0)
  const manualSeqRef = useRef(1)
  const toastTimerRef = useRef<number | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const laserTimerRef = useRef<number | null>(null)
  const dragDepthRef = useRef(0)

  const [image, setImage] = useState<LoadedImage | null>(null)
  const [platformHint, setPlatformHint] = useState<ChatPlatform>('auto')
  const [detectedPlatform, setDetectedPlatform] = useState<ResolvedPlatform>('wechat')
  const [isDarkTheme, setIsDarkTheme] = useState(false)
  const [isWallpaperLikely, setIsWallpaperLikely] = useState(false)

  const [regions, setRegions] = useState<ChatRegion[]>([])
  const [speakers, setSpeakers] = useState<SpeakerProfile[]>([])
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([])

  // Visual redaction options
  const [avatarStyle, setAvatarStyle] = useState<AvatarMaskStyle>('role-badge')
  const [textStyle, setTextStyle] = useState<TextMaskStyle>('seamless')
  const [strength, setStrength] = useState<number>(14)
  const [paddingPx, setPaddingPx] = useState<number>(3)
  const [solidColor, setSolidColor] = useState<string>('#111827')
  const [markerColor, setMarkerColor] = useState<string>('#18181B')
  const [addWatermark, setAddWatermark] = useState<boolean>(false)
  const [watermarkText, setWatermarkText] = useState<string>('')
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.12)

  // OCR & Custom words
  const [ocrLang, setOcrLang] = useState<OcrLang>('chi_sim+eng')
  const [customWords, setCustomWords] = useState<string>('')
  const [ocrBusy, setOcrBusy] = useState<boolean>(false)
  const [ocrPct, setOcrPct] = useState<number>(0)
  const [ocrCompleted, setOcrCompleted] = useState<boolean>(false)

  // Interactive Stage State
  const [stageMode, setStageMode] = useState<StageMode>('select')
  const [showGuides, setShowGuides] = useState<boolean>(true)
  const [peekingOriginal, setPeekingOriginal] = useState<boolean>(false)
  const [splitPct, setSplitPct] = useState<number>(48)
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false)
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null)
  const [hoveredSpeakerId, setHoveredSpeakerId] = useState<string | null>(null)
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('style')

  // Choreography & Feedback
  const [scanAnimKey, setScanAnimKey] = useState<number>(0)
  const [isLaserSweeping, setIsLaserSweeping] = useState<boolean>(false)
  const [isDropActive, setIsDropActive] = useState<boolean>(false)
  const [draggingDemo, setDraggingDemo] = useState<ResolvedPlatform | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [copiedJustNow, setCopiedJustNow] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  // Export state
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [webpSupported, setWebpSupported] = useState<boolean>(true)

  // Draft box for Draw mode & Direct move/resize state
  const [draftBox, setDraftBox] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )
  const pointerOpRef = useRef<
    | { type: 'draw'; startX: number; startY: number }
    | {
        type: 'move' | 'resize'
        regionId: string
        startX: number
        startY: number
        origX: number
        origY: number
        origW: number
        origH: number
        moved: boolean
      }
    | null
  >(null)

  const regionsRef = useRef(regions)
  regionsRef.current = regions
  const speakersRef = useRef(speakers)
  speakersRef.current = speakers
  const undoStackRef = useRef(undoStack)
  undoStackRef.current = undoStack

  // Feature detect WebP
  useEffect(() => {
    void detectWebpSupport().then((supported) => {
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      if (laserTimerRef.current !== null) window.clearTimeout(laserTimerRef.current)
    }
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 3400)
  }, [])

  const triggerLaserSweep = useCallback(() => {
    setScanAnimKey((k) => k + 1)
    setIsLaserSweeping(true)
    if (laserTimerRef.current !== null) window.clearTimeout(laserTimerRef.current)
    laserTimerRef.current = window.setTimeout(() => {
      setIsLaserSweeping(false)
    }, 820)
  }, [])

  const pushUndo = useCallback((label: string) => {
    setUndoStack((prev) => [
      ...prev.slice(-24),
      {
        label,
        regions: regionsRef.current.map((r) => ({ ...r })),
        speakers: speakersRef.current.map((s) => ({ ...s })),
      },
    ])
  }, [])

  const performUndo = useCallback(() => {
    const stack = undoStackRef.current
    if (stack.length === 0) return
    const top = stack[stack.length - 1]
    setUndoStack(stack.slice(0, -1))
    setRegions(top.regions)
    setSpeakers(top.speakers)
    setSelectedRegionId(null)
    showToast(t.toastUndid(top.label))
  }, [showToast, t])

  const runStructureScan = useCallback(
    (loaded: LoadedImage, hint: ChatPlatform) => {
      const scan = analyzeChatScreenshotStructure(
        loaded.element,
        loaded.width,
        loaded.height,
        hint,
      )
      setDetectedPlatform(scan.detectedPlatform)
      setIsDarkTheme(scan.isDarkTheme)
      setIsWallpaperLikely(scan.isWallpaperLikely)
      setRegions(scan.regions)
      setSpeakers(scan.speakers)
      setSelectedRegionId(null)
      setOcrCompleted(false)
      setOcrBusy(false)
      setOcrPct(0)
      triggerLaserSweep()
    },
    [triggerLaserSweep],
  )

  const ingestFile = useCallback(
    async (file: File, forcedPlatform?: ChatPlatform) => {
      const myRun = ++runIdRef.current
      ocrRunIdRef.current++ // cancel any in-flight OCR
      setError(null)
      setPeekingOriginal(false)
      setUndoStack([])

      try {
        const loaded = await loadImageFromFile(file)
        if (runIdRef.current !== myRun) {
          revokeLoadedImage(loaded)
          return
        }
        const nextHint = forcedPlatform ?? platformHint
        if (forcedPlatform) setPlatformHint(forcedPlatform)

        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        runStructureScan(loaded, nextHint)
      } catch {
        if (runIdRef.current === myRun) {
          setError(t.errorLoad)
        }
      }
    },
    [platformHint, runStructureScan, t.errorLoad],
  )

  const handleLoadDemo = useCallback(
    async (platform: ResolvedPlatform) => {
      const myRun = ++runIdRef.current
      setError(null)
      try {
        const file = await generateDemoChatScreenshot(platform)
        if (runIdRef.current !== myRun) return
        // Reset runId so ingestFile owns the load cleanly
        await ingestFile(file, platform)
      } catch {
        if (runIdRef.current === myRun) {
          setError(t.errorLoad)
        }
      }
    },
    [ingestFile, t.errorLoad],
  )

  const handlePlatformChange = useCallback(
    (next: ChatPlatform) => {
      setPlatformHint(next)
      if (!image) return
      ocrRunIdRef.current++
      pushUndo('Switch platform')
      runStructureScan(image, next)
      const labelMap: Record<ChatPlatform, string> = {
        auto: t.platformAuto,
        wechat: t.platformWechat,
        line: t.platformLine,
        telegram: t.platformTelegram,
      }
      showToast(t.toastPlatformRescanned(labelMap[next]))
    },
    [image, pushUndo, runStructureScan, showToast, t],
  )

  // Global clipboard paste (Cmd/Ctrl+V) + Keyboard shortcuts (Cmd/Ctrl+Z, Delete)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const active = document.activeElement
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          (active as HTMLElement).isContentEditable)
      ) {
        return
      }
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            void ingestFile(file)
            return
          }
        }
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement
      const isTyping =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          (active as HTMLElement).isContentEditable)
      if (isTyping) return

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (undoStackRef.current.length > 0) {
          e.preventDefault()
          performUndo()
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedRegionId) {
        const found = regionsRef.current.find((r) => r.id === selectedRegionId)
        if (found) {
          e.preventDefault()
          pushUndo(`Remove ${found.label}`)
          setRegions((prev) => prev.filter((r) => r.id !== selectedRegionId))
          setSelectedRegionId(null)
        }
      }
    }

    window.addEventListener('paste', onPaste)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [ingestFile, performUndo, pushUndo, selectedRegionId])

  const customTermList = useMemo(
    () =>
      customWords
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2),
    [customWords],
  )

  // Deep Local OCR + QR Scan (non-blocking progressive enhancement)
  const runDeepOcrAndQr = useCallback(async () => {
    if (!image || ocrBusy) return
    const myOcrRun = ++ocrRunIdRef.current
    const startImageRun = runIdRef.current
    setOcrBusy(true)
    setOcrPct(6)
    setError(null)

    const hits: ChatRegion[] = []
    let seq = 1

    try {
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = image.width
      tempCanvas.height = image.height
      const tCtx = tempCanvas.getContext('2d', { willReadFrequently: true })!
      tCtx.drawImage(image.element, 0, 0, image.width, image.height)
      const imgData = tCtx.getImageData(0, 0, image.width, image.height)

      // 1. QR / Barcode detection
      let qrFound = false
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const DetectorCtor = (
            window as unknown as { BarcodeDetector: new () => NativeBarcodeDetector }
          ).BarcodeDetector
          const detector = new DetectorCtor()
          const detectedCodes = await detector.detect(tempCanvas)
          if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return
          for (const code of detectedCodes) {
            let x = 0
            let y = 0
            let w = 0
            let h = 0
            if (code.boundingBox) {
              x = code.boundingBox.x
              y = code.boundingBox.y
              w = code.boundingBox.width
              h = code.boundingBox.height
            } else if (code.cornerPoints && code.cornerPoints.length >= 3) {
              const xs = code.cornerPoints.map((p) => p.x)
              const ys = code.cornerPoints.map((p) => p.y)
              x = Math.min(...xs)
              y = Math.min(...ys)
              w = Math.max(...xs) - x
              h = Math.max(...ys) - y
            }
            if (w > 12 && h > 12) {
              qrFound = true
              hits.push({
                id: `qr-${Date.now()}-${seq++}`,
                kind: 'qr',
                x,
                y,
                w,
                h,
                shape: 'rounded',
                redacted: true,
                label: code.rawValue ? `QR: ${code.rawValue.slice(0, 24)}` : 'QR Code',
                confidence: 0.96,
                source: 'qr',
              })
            }
          }
        } catch {
          // fallback to jsQR
        }
      }

      if (!qrFound) {
        try {
          const { default: jsQR } = await import('jsqr')
          if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return
          const qr = jsQR(imgData.data, imgData.width, imgData.height)
          if (qr?.location) {
            const pts = [
              qr.location.topLeftCorner,
              qr.location.topRightCorner,
              qr.location.bottomLeftCorner,
              qr.location.bottomRightCorner,
            ]
            const minX = Math.min(...pts.map((p) => p.x))
            const minY = Math.min(...pts.map((p) => p.y))
            const maxX = Math.max(...pts.map((p) => p.x))
            const maxY = Math.max(...pts.map((p) => p.y))
            hits.push({
              id: `qr-${Date.now()}-${seq++}`,
              kind: 'qr',
              x: minX,
              y: minY,
              w: maxX - minX,
              h: maxY - minY,
              shape: 'rounded',
              redacted: true,
              label: qr.data ? `QR: ${qr.data.slice(0, 24)}` : 'QR Code',
              confidence: 0.95,
              source: 'qr',
            })
          }
        } catch {
          // ignore jsQR failures
        }
      }

      if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return
      setOcrPct(18)

      // 2. Local Tesseract.js OCR
      const { createWorker } = await import('tesseract.js')
      if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return

      const worker = await createWorker(ocrLang, undefined, {
        logger: (m: { status: string; progress: number }) => {
          if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return
          const mapped = Math.min(96, Math.max(18, Math.round(18 + (m.progress ?? 0) * 78)))
          setOcrPct(mapped)
        },
      })

      try {
        if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return
        const res = await worker.recognize(tempCanvas, {}, { blocks: true, text: true })
        if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return

        const existingStruct = regionsRef.current.filter((r) => r.source === 'structure')
        const blocks = res.data.blocks ?? []
        for (const block of blocks) {
          for (const para of block.paragraphs ?? []) {
            for (const line of para.lines ?? []) {
              const lineText = (line.text || '').trim()
              if (!lineText) continue
              const words = (line.words ?? []).filter((w) => (w.text || '').trim().length > 0)

              let matchedWordHit = false
              for (const wd of words) {
                const wt = wd.text.trim()
                const tag = classifySensitiveChatText(wt, customTermList)
                if (!tag) continue
                const bx = wd.bbox.x0
                const by = wd.bbox.y0
                const bw = wd.bbox.x1 - wd.bbox.x0
                const bh = wd.bbox.y1 - wd.bbox.y0
                if (bw < 6 || bh < 6) continue
                const candidate = { x: bx, y: by, w: bw, h: bh }
                if (existingStruct.some((r) => boxesOverlap(r, candidate))) continue
                matchedWordHit = true
                hits.push({
                  id: `ocr-${Date.now()}-${seq++}`,
                  kind: 'sensitive',
                  x: bx,
                  y: by,
                  w: bw,
                  h: bh,
                  shape: 'rounded',
                  redacted: true,
                  label: wt.slice(0, 36),
                  bgColor: sampleSurroundingColor(
                    imgData.data,
                    image.width,
                    image.height,
                    bx,
                    by,
                    bw,
                    bh,
                  ),
                  confidence: 0.9,
                  source: 'ocr',
                  sensitiveTag: tag,
                })
              }

              // Check multi-word spans on the line (e.g. "6222 0210 0118 4920" or "+86 138-0013-8000" or custom phrase)
              if (!matchedWordHit) {
                const lineTag = classifySensitiveChatText(lineText, customTermList)
                if (lineTag) {
                  const bx = line.bbox.x0
                  const by = line.bbox.y0
                  const bw = line.bbox.x1 - line.bbox.x0
                  const bh = line.bbox.y1 - line.bbox.y0
                  const candidate = { x: bx, y: by, w: bw, h: bh }
                  if (bw >= 8 && bh >= 6 && !existingStruct.some((r) => boxesOverlap(r, candidate))) {
                    hits.push({
                      id: `ocr-${Date.now()}-${seq++}`,
                      kind: 'sensitive',
                      x: bx,
                      y: by,
                      w: bw,
                      h: bh,
                      shape: 'rounded',
                      redacted: true,
                      label: lineText.slice(0, 42),
                      bgColor: sampleSurroundingColor(
                        imgData.data,
                        image.width,
                        image.height,
                        bx,
                        by,
                        bw,
                        bh,
                      ),
                      confidence: 0.88,
                      source: 'ocr',
                      sensitiveTag: lineTag,
                    })
                  }
                }
              }
            }
          }
        }
      } finally {
        await worker.terminate().catch(() => {})
      }

      if (ocrRunIdRef.current !== myOcrRun || runIdRef.current !== startImageRun) return

      pushUndo('Deep OCR Scan')
      setRegions((prev) => {
        const kept = prev.filter((r) => r.source !== 'ocr' && r.source !== 'qr')
        return [...kept, ...hits]
      })
      setOcrCompleted(true)
      setOcrPct(100)
      triggerLaserSweep()
      showToast(t.deepScanDone(hits.length))
    } catch {
      if (ocrRunIdRef.current === myOcrRun && runIdRef.current === startImageRun) {
        setError(t.errorOcr)
      }
    } finally {
      if (ocrRunIdRef.current === myOcrRun && runIdRef.current === startImageRun) {
        setOcrBusy(false)
      }
    }
  }, [customTermList, image, ocrBusy, ocrLang, pushUndo, showToast, t, triggerLaserSweep])

  // Render live redacted preview canvas whenever image, regions, or style options change
  const renderOptions: RedactRenderOptions = useMemo(
    () => ({
      avatarStyle,
      textStyle,
      blurStrength: strength,
      mosaicSize: Math.max(6, Math.round(strength * 0.85)),
      paddingPx,
      solidColor,
      markerColor,
      addWatermark,
      watermarkText: watermarkText || t.watermarkPlaceholder,
      watermarkOpacity,
      speakers,
    }),
    [
      addWatermark,
      avatarStyle,
      markerColor,
      paddingPx,
      solidColor,
      speakers,
      strength,
      t.watermarkPlaceholder,
      textStyle,
      watermarkOpacity,
      watermarkText,
    ],
  )

  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !image) return
    renderRedactedChatCanvas(image.element, image.width, image.height, regions, renderOptions, canvas)
  }, [image, regions, renderOptions])

  // Layer stats & master toggles
  const layerCounts = useMemo(() => {
    const counts = {
      avatar: { total: 0, active: 0 },
      header: { total: 0, active: 0 },
      nickname: { total: 0, active: 0 },
      statusbar: { total: 0, active: 0 },
      sensitive: { total: 0, active: 0 },
      totalActive: 0,
    }
    for (const r of regions) {
      if (r.redacted) counts.totalActive++
      if (r.kind === 'avatar') {
        counts.avatar.total++
        if (r.redacted) counts.avatar.active++
      } else if (r.kind === 'header') {
        counts.header.total++
        if (r.redacted) counts.header.active++
      } else if (r.kind === 'nickname') {
        counts.nickname.total++
        if (r.redacted) counts.nickname.active++
      } else if (r.kind === 'statusbar') {
        counts.statusbar.total++
        if (r.redacted) counts.statusbar.active++
      } else if (r.kind === 'sensitive' || r.kind === 'qr') {
        counts.sensitive.total++
        if (r.redacted) counts.sensitive.active++
      }
    }
    return counts
  }, [regions])

  const toggleLayerKind = useCallback(
    (kinds: readonly RegionKind[]) => {
      const matching = regionsRef.current.filter((r) => kinds.includes(r.kind))
      if (matching.length === 0) return
      const anyOff = matching.some((r) => !r.redacted)
      pushUndo(`Toggle ${kinds[0]}`)
      setRegions((prev) =>
        prev.map((r) => (kinds.includes(r.kind) ? { ...r, redacted: anyOff } : r)),
      )
    },
    [pushUndo],
  )

  const toggleSingleRegion = useCallback(
    (id: string) => {
      pushUndo('Toggle region')
      setRegions((prev) => prev.map((r) => (r.id === id ? { ...r, redacted: !r.redacted } : r)))
    },
    [pushUndo],
  )

  const toggleSpeakerRegions = useCallback(
    (speakerId: string) => {
      const matching = regionsRef.current.filter((r) => r.speakerId === speakerId)
      if (matching.length === 0) return
      const anyOff = matching.some((r) => !r.redacted)
      pushUndo('Toggle speaker')
      setRegions((prev) =>
        prev.map((r) => (r.speakerId === speakerId ? { ...r, redacted: anyOff } : r)),
      )
    },
    [pushUndo],
  )

  const cycleSpeakerPersona = useCallback(
    (speakerId: string) => {
      pushUndo('Change speaker avatar')
      setSpeakers((prev) =>
        prev.map((sp) => {
          if (sp.id !== speakerId) return sp
          const curEmojiIdx = EMOJI_CHOICES.indexOf(sp.emoji as (typeof EMOJI_CHOICES)[number])
          const nextEmoji = EMOJI_CHOICES[(curEmojiIdx + 1) % EMOJI_CHOICES.length]
          const curPalIdx = SPEAKER_PALETTE.findIndex((p) => p.bgHex === sp.bgHex)
          const nextPal = SPEAKER_PALETTE[(curPalIdx + 1) % SPEAKER_PALETTE.length]
          return {
            ...sp,
            emoji: nextEmoji,
            bgHex: nextPal.bgHex,
            fgHex: nextPal.fgHex,
          }
        }),
      )
    },
    [pushUndo],
  )

  // Convert client pointer coordinates to original image pixel space
  const clientToImagePoint = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const stage = stageRef.current
      if (!stage || !image) return null
      const rect = stage.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const x = Math.max(0, Math.min(image.width, ((clientX - rect.left) / rect.width) * image.width))
      const y = Math.max(0, Math.min(image.height, ((clientY - rect.top) / rect.height) * image.height))
      return { x, y }
    },
    [image],
  )

  // Stage pointer handlers for Draw Mode & Split Compare Curtain
  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!image) return
    if (stageMode === 'compare') {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      setIsDraggingSplit(true)
      const pct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100))
      setSplitPct(pct)
      return
    }
    if (stageMode === 'draw') {
      const pt = clientToImagePoint(e.clientX, e.clientY)
      if (!pt) return
      e.currentTarget.setPointerCapture(e.pointerId)
      pointerOpRef.current = { type: 'draw', startX: pt.x, startY: pt.y }
      setDraftBox({ x: pt.x, y: pt.y, w: 0, h: 0 })
      setSelectedRegionId(null)
    } else {
      setSelectedRegionId(null)
    }
  }

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!image) return
    if (stageMode === 'compare' && isDraggingSplit) {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return
      const pct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100))
      setSplitPct(pct)
      return
    }
    const op = pointerOpRef.current
    if (!op) return
    const pt = clientToImagePoint(e.clientX, e.clientY)
    if (!pt) return

    if (op.type === 'draw') {
      const x = Math.min(op.startX, pt.x)
      const y = Math.min(op.startY, pt.y)
      const w = Math.abs(pt.x - op.startX)
      const h = Math.abs(pt.y - op.startY)
      setDraftBox({ x, y, w, h })
    } else if (op.type === 'move') {
      const dx = pt.x - op.startX
      const dy = pt.y - op.startY
      if (!op.moved && Math.hypot(dx, dy) > 4) {
        op.moved = true
        pushUndo('Move box')
      }
      if (op.moved) {
        const nx = Math.max(0, Math.min(image.width - op.origW, op.origX + dx))
        const ny = Math.max(0, Math.min(image.height - op.origH, op.origY + dy))
        setRegions((prev) =>
          prev.map((r) => (r.id === op.regionId ? { ...r, x: Math.round(nx), y: Math.round(ny) } : r)),
        )
      }
    } else if (op.type === 'resize') {
      const dx = pt.x - op.startX
      const dy = pt.y - op.startY
      if (!op.moved && Math.hypot(dx, dy) > 2) {
        op.moved = true
        pushUndo('Resize box')
      }
      if (op.moved) {
        const nw = Math.max(16, Math.min(image.width - op.origX, op.origW + dx))
        const nh = Math.max(12, Math.min(image.height - op.origY, op.origH + dy))
        setRegions((prev) =>
          prev.map((r) => (r.id === op.regionId ? { ...r, w: Math.round(nw), h: Math.round(nh) } : r)),
        )
      }
    }
  }

  const handleStagePointerUp = () => {
    if (isDraggingSplit) {
      setIsDraggingSplit(false)
      return
    }
    const op = pointerOpRef.current
    pointerOpRef.current = null
    if (!op) return

    if (op.type === 'draw') {
      if (draftBox && draftBox.w >= 12 && draftBox.h >= 10) {
        const id = `manual-${Date.now()}-${manualSeqRef.current++}`
        pushUndo('Add manual box')
        setRegions((prev) => [
          ...prev,
          {
            id,
            kind: 'manual',
            x: Math.round(draftBox.x),
            y: Math.round(draftBox.y),
            w: Math.round(draftBox.w),
            h: Math.round(draftBox.h),
            shape: 'rounded',
            redacted: true,
            label: `${t.kindLabels.manual} #${manualSeqRef.current - 1}`,
            confidence: 1,
            source: 'manual',
          },
        ])
        setSelectedRegionId(id)
        showToast(t.toastManualAdded)
      }
      setDraftBox(null)
    } else if (op.type === 'move' && !op.moved) {
      // Pure click -> toggle redaction & select
      toggleSingleRegion(op.regionId)
      setSelectedRegionId(op.regionId)
    }
  }

  const startRegionPointerOp = (
    e: ReactPointerEvent<HTMLDivElement>,
    region: ChatRegion,
    opType: 'move' | 'resize',
  ) => {
    if (stageMode !== 'select') return
    e.stopPropagation()
    const pt = clientToImagePoint(e.clientX, e.clientY)
    if (!pt) return
    stageRef.current?.setPointerCapture(e.pointerId)
    setSelectedRegionId(region.id)
    pointerOpRef.current = {
      type: opType,
      regionId: region.id,
      startX: pt.x,
      startY: pt.y,
      origX: region.x,
      origY: region.y,
      origW: region.w,
      origH: region.h,
      moved: false,
    }
  }

  // Clean Export (never reads UI preview/compare state; always renders fresh full-res offscreen canvas)
  const buildCleanExportBlob = useCallback(
    async (mime: ExportFormat): Promise<Blob> => {
      if (!image) throw new Error('No image')
      const out = document.createElement('canvas')
      out.width = image.width
      out.height = image.height
      renderRedactedChatCanvas(image.element, image.width, image.height, regions, renderOptions, out)
      return canvasToBlob(out, mime, mime === 'image/png' ? 1 : 0.92)
    },
    [image, regions, renderOptions],
  )

  const handleExport = async () => {
    if (!image) return
    try {
      const targetMime = format === 'image/webp' && !webpSupported ? 'image/png' : format
      const blob = await buildCleanExportBlob(targetMime)
      const actualMime = (blob.type || targetMime) as ExportFormat
      const ext = FORMAT_META[actualMime]?.ext ?? 'png'
      const base = image.name.replace(/\.[^/.]+$/, '') || 'chat-screenshot'
      downloadBlob(blob, `${base}-redacted.${ext}`)
      showToast(t.toastExported)
    } catch {
      setError(t.errorLoad)
    }
  }

  // Safari-safe Clipboard Copy (pass Blob Promise synchronously into ClipboardItem within click gesture!)
  const handleCopyToClipboard = () => {
    if (!image) return
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      showToast(t.toastCopyFailed)
      return
    }
    try {
      const pngPromise = buildCleanExportBlob('image/png')
      const item = new ClipboardItem({ 'image/png': pngPromise })
      void navigator.clipboard
        .write([item])
        .then(() => {
          setCopiedJustNow(true)
          showToast(t.toastCopied)
          if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
          copyTimerRef.current = window.setTimeout(() => setCopiedJustNow(false), 2000)
        })
        .catch(() => {
          showToast(t.toastCopyFailed)
        })
    } catch {
      showToast(t.toastCopyFailed)
    }
  }

  // Dropzone drag handlers (supports real files AND dragging the 3 demo phone cards!)
  const handleDropDragEnter = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current++
    setIsDropActive(true)
  }

  const handleDropDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  const handleDropDragLeave = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setIsDropActive(false)
  }

  const handleDropFileOrDemo = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current = 0
    setIsDropActive(false)
    setDraggingDemo(null)

    const demoPlatform = e.dataTransfer.getData(DEMO_DRAG_MIME) as ResolvedPlatform | ''
    if (demoPlatform === 'wechat' || demoPlatform === 'line' || demoPlatform === 'telegram') {
      void handleLoadDemo(demoPlatform)
      return
    }
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) {
      void ingestFile(file)
    }
  }

  const platformBadgeText = useMemo(() => {
    const name =
      detectedPlatform === 'wechat'
        ? t.platformWechat
        : detectedPlatform === 'line'
          ? t.platformLine
          : t.platformTelegram
    return `${name} · ${isDarkTheme ? t.themeDark : t.themeLight}`
  }, [detectedPlatform, isDarkTheme, t])

  const selectedRegion = useMemo(
    () => regions.find((r) => r.id === selectedRegionId) ?? null,
    [regions, selectedRegionId],
  )

  return (
    <div className="space-y-4">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void ingestFile(f)
        }}
      />

      {/* ================================================================
          EMPTY STATE: Hero Drop Stage + 3 Tactile Demo Phone Cards
          ================================================================ */}
      {!image ? (
        <div className="space-y-5">
          <div
            onDragEnter={handleDropDragEnter}
            onDragOver={handleDropDragOver}
            onDragLeave={handleDropDragLeave}
            onDrop={handleDropFileOrDemo}
            className={cn(
              'pt-panel relative overflow-hidden rounded-2xl p-6 transition-all sm:p-8',
              isDropActive && 'pt-chat-drop-active border-[var(--pt-accent)]',
            )}
          >
            <div className="mx-auto max-w-2xl text-center">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>{t.heroEyebrow}</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-[var(--pt-ink)] sm:text-2xl">
                {t.heroTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--pt-ink-muted)]">
                {t.heroSub}
              </p>

              {/* Drop Invitation Box */}
              <div
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                className={cn(
                  'mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 transition-all',
                  isDropActive
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                    : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/60 hover:border-[var(--pt-accent)] hover:bg-[var(--pt-surface-elevated)]',
                )}
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]">
                  <Upload className="h-6 w-6" />
                </div>
                <div className="text-sm font-semibold text-[var(--pt-ink)] sm:text-base">
                  {t.dropTitle}
                </div>
                <div className="mt-1 text-xs text-[var(--pt-ink-muted)]">{t.dropSub}</div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      fileInputRef.current?.click()
                    }}
                  >
                    <Upload className="h-4 w-4" />
                    {t.browseBtn}
                  </ToolButton>
                </div>
                <div className="mt-3 text-[11px] text-[var(--pt-ink-muted)]">{t.pasteHint}</div>
              </div>
            </div>
          </div>

          {/* 3 Tactile Draggable/Clickable Sample Phone Cards */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--pt-ink-soft)] uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>{t.demoSectionTitle}</span>
              </div>
              <span className="text-xs text-[var(--pt-ink-muted)]">{t.demoDragHint}</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  {
                    platform: 'wechat' as const,
                    tilt: 'left' as const,
                    title: t.demoWechatTitle,
                    sub: t.demoWechatSub,
                    shellBg: '#EDEDED',
                    headerBg: '#E5E5E5',
                    headerInk: '#111111',
                    leftBubble: '#FFFFFF',
                    rightBubble: '#95EC69',
                    avatarRadius: 'rounded-[4px]',
                    accentDot: '#07C160',
                  },
                  {
                    platform: 'line' as const,
                    tilt: 'center' as const,
                    title: t.demoLineTitle,
                    sub: t.demoLineSub,
                    shellBg: '#8CABD9',
                    headerBg: '#7E9ECA',
                    headerInk: '#111827',
                    leftBubble: '#FFFFFF',
                    rightBubble: '#8DE055',
                    avatarRadius: 'rounded-full',
                    accentDot: '#06C755',
                  },
                  {
                    platform: 'telegram' as const,
                    tilt: 'right' as const,
                    title: t.demoTgTitle,
                    sub: t.demoTgSub,
                    shellBg: '#0E1621',
                    headerBg: '#17212B',
                    headerInk: '#F8FAFC',
                    leftBubble: '#182533',
                    rightBubble: '#2B5278',
                    avatarRadius: 'rounded-full',
                    accentDot: '#2AABEE',
                  },
                ] as const
              ).map((card) => (
                <button
                  key={card.platform}
                  type="button"
                  draggable
                  data-tilt={card.tilt}
                  data-dragging={draggingDemo === card.platform ? 'true' : 'false'}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DEMO_DRAG_MIME, card.platform)
                    e.dataTransfer.effectAllowed = 'copy'
                    setDraggingDemo(card.platform)
                  }}
                  onDragEnd={() => setDraggingDemo(null)}
                  onClick={() => void handleLoadDemo(card.platform)}
                  className="pt-chat-phone-card group flex flex-col overflow-hidden rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3 text-left shadow-sm hover:border-[var(--pt-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
                >
                  {/* Miniature Phone Chat Mockup */}
                  <div
                    className="w-full overflow-hidden rounded-xl border border-black/10 shadow-inner"
                    style={{ backgroundColor: card.shellBg }}
                  >
                    <div
                      className="flex items-center justify-between px-2.5 py-1.5 text-[10px] font-semibold"
                      style={{ backgroundColor: card.headerBg, color: card.headerInk }}
                    >
                      <span className="opacity-70">‹</span>
                      <span className="truncate">{card.title}</span>
                      <span className="opacity-60">•••</span>
                    </div>
                    <div className="space-y-2 p-2.5">
                      {/* Left bubble row */}
                      <div className="flex items-start gap-1.5">
                        <div
                          className={cn(
                            'h-5 w-5 shrink-0 bg-gradient-to-br from-sky-400 to-blue-600',
                            card.avatarRadius,
                          )}
                        />
                        <div className="space-y-1">
                          <div className="h-1.5 w-10 rounded-full bg-current opacity-20" />
                          <div
                            className="h-5 w-24 rounded-lg px-2 py-1"
                            style={{ backgroundColor: card.leftBubble }}
                          >
                            <div className="h-1.5 w-16 rounded-full bg-slate-400/50" />
                          </div>
                        </div>
                      </div>
                      {/* Right bubble row */}
                      <div className="flex items-start justify-end gap-1.5">
                        <div
                          className="h-5 w-20 rounded-lg px-2 py-1"
                          style={{ backgroundColor: card.rightBubble }}
                        >
                          <div className="h-1.5 w-12 rounded-full bg-black/20" />
                        </div>
                        {card.platform === 'wechat' && (
                          <div className="h-5 w-5 shrink-0 rounded-[4px] bg-slate-700" />
                        )}
                      </div>
                      {/* Second left bubble row */}
                      <div className="flex items-start gap-1.5">
                        <div
                          className={cn(
                            'h-5 w-5 shrink-0 bg-gradient-to-br from-pink-400 to-rose-600',
                            card.avatarRadius,
                          )}
                        />
                        <div
                          className="h-4 w-28 rounded-lg px-2 py-1"
                          style={{ backgroundColor: card.leftBubble }}
                        >
                          <div className="h-1.5 w-20 rounded-full bg-slate-400/50" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-3 flex items-center justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--pt-ink)]">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: card.accentDot }}
                        />
                        <span className="truncate">{card.title}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--pt-ink-muted)]">
                        {card.sub}
                      </div>
                    </div>
                    <Wand2 className="h-4 w-4 shrink-0 text-[var(--pt-ink-muted)] transition-colors group-hover:text-[var(--pt-accent)]" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================
           ACTIVE STUDIO WORKSPACE
           ================================================================ */
        <div
          onDragEnter={handleDropDragEnter}
          onDragOver={handleDropDragOver}
          onDragLeave={handleDropDragLeave}
          onDrop={handleDropFileOrDemo}
          className={cn('space-y-4', isDropActive && 'rounded-2xl ring-2 ring-[var(--pt-accent)]')}
        >
          {/* Top Compact Command Bar */}
          <div className="pt-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
            {/* Platform Switcher Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                {(
                  [
                    ['auto', t.platformAuto],
                    ['wechat', t.platformWechat],
                    ['line', t.platformLine],
                    ['telegram', t.platformTelegram],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handlePlatformChange(id)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                      platformHint === id
                        ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)] shadow-sm'
                        : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <ToolBadge tone="accent">{platformBadgeText}</ToolBadge>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink-soft)]">
                <span>{t.maskedCounter}:</span>
                <AnimatedMetricValue
                  text={String(layerCounts.totalActive)}
                  className="font-mono font-bold text-[var(--pt-ink)]"
                />
              </span>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={undoStack.length === 0}
                onClick={performUndo}
                title="Cmd/Ctrl + Z"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>{t.undoBtn}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.replaceBtn}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={handleCopyToClipboard}>
                {copiedJustNow ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedJustNow ? t.copiedBtn : t.copyBtn}</span>
              </ToolButton>
              <ToolButton variant="primary" size="sm" onClick={() => void handleExport()}>
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportBtn}</span>
              </ToolButton>
            </div>
          </div>

          {isWallpaperLikely && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300">
              {t.wallpaperWarn}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Quick Layer Master Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  key: 'avatar',
                  label: t.layerAvatars,
                  kinds: ['avatar'] as RegionKind[],
                  stat: layerCounts.avatar,
                  dot: 'bg-sky-400',
                },
                {
                  key: 'header',
                  label: t.layerHeader,
                  kinds: ['header'] as RegionKind[],
                  stat: layerCounts.header,
                  dot: 'bg-violet-400',
                },
                {
                  key: 'nickname',
                  label: t.layerNicknames,
                  kinds: ['nickname'] as RegionKind[],
                  stat: layerCounts.nickname,
                  dot: 'bg-amber-400',
                },
                {
                  key: 'statusbar',
                  label: t.layerStatusbar,
                  kinds: ['statusbar'] as RegionKind[],
                  stat: layerCounts.statusbar,
                  dot: 'bg-slate-400',
                },
              ] as const
            ).map((pill) => {
              const allOn = pill.stat.total > 0 && pill.stat.active === pill.stat.total
              const someOn = pill.stat.active > 0
              return (
                <button
                  key={pill.key}
                  type="button"
                  disabled={pill.stat.total === 0}
                  onClick={() => toggleLayerKind(pill.kinds)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45',
                    allOn
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                      : someOn
                        ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  <span className={cn('h-2 w-2 rounded-full', pill.dot)} />
                  <span>{pill.label}</span>
                  <span className="font-mono text-[11px] opacity-75">
                    {pill.stat.active}/{pill.stat.total}
                  </span>
                </button>
              )
            })}

            {/* Deep OCR & QR Scan Pill */}
            <button
              type="button"
              onClick={() => {
                if (ocrCompleted && layerCounts.sensitive.total > 0) {
                  toggleLayerKind(['sensitive', 'qr'])
                } else {
                  void runDeepOcrAndQr()
                }
              }}
              disabled={ocrBusy}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all',
                ocrCompleted && layerCounts.sensitive.active > 0
                  ? 'border-rose-500/70 bg-rose-500/12 text-[var(--pt-ink)]'
                  : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
              )}
            >
              {ocrBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--pt-accent)]" />
              ) : (
                <ScanSearch className="h-3.5 w-3.5 text-rose-500" />
              )}
              <span>
                {ocrBusy
                  ? t.deepScanning(ocrPct)
                  : ocrCompleted
                    ? `${t.layerSensitive} ${layerCounts.sensitive.active}/${layerCounts.sensitive.total}`
                    : t.deepScanBtn}
              </span>
            </button>
          </div>

          {/* Main 2-Column Studio Grid */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.28fr)_minmax(310px,0.72fr)] lg:items-start">
            {/* LEFT: Interactive Screenshot Stage */}
            <ToolPanel
              eyebrow={t.localBadge}
              title={image.name}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['select', t.modeSelect, MousePointerClick],
                      ['draw', t.modeDraw, PenTool],
                      ['compare', t.modeCompare, Columns2],
                    ] as const
                  ).map(([m, label, Icon]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setStageMode(m)
                        if (m === 'compare') setSelectedRegionId(null)
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-all',
                        stageMode === m
                          ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                          : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              }
            >
              {/* Sub-toolbar for Peek / Guides / Selected Box Action */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                <span>
                  {stageMode === 'select'
                    ? t.stageHintSelect
                    : stageMode === 'draw'
                      ? t.stageHintDraw
                      : t.stageHintCompare}
                </span>
                <div className="flex items-center gap-2">
                  {selectedRegion && stageMode === 'select' && (
                    <button
                      type="button"
                      onClick={() => {
                        pushUndo(`Remove ${selectedRegion.label}`)
                        setRegions((prev) => prev.filter((r) => r.id !== selectedRegion.id))
                        setSelectedRegionId(null)
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/20 dark:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{t.deleteManual}</span>
                    </button>
                  )}
                  {stageMode !== 'compare' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowGuides((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
                      >
                        {showGuides ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        <span>{t.showGuides}</span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => setPeekingOriginal(true)}
                        onPointerUp={() => setPeekingOriginal(false)}
                        onPointerLeave={() => setPeekingOriginal(false)}
                        onPointerCancel={() => setPeekingOriginal(false)}
                        className={cn(
                          'inline-flex select-none items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all',
                          peekingOriginal
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        <Eye className="h-3 w-3" />
                        <span>{t.holdPeek}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Phone Stage Container */}
              <div className="flex justify-center rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/75 p-3 sm:p-5">
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  style={{ aspectRatio: `${image.width} / ${image.height}` }}
                  className={cn(
                    'relative w-full max-w-[440px] select-none overflow-hidden rounded-xl border border-black/15 shadow-lg touch-none',
                    stageMode === 'draw' && 'cursor-crosshair',
                    stageMode === 'compare' && 'cursor-ew-resize',
                  )}
                >
                  {/* Base Redacted Canvas */}
                  <canvas
                    ref={previewCanvasRef}
                    className="block h-full w-full"
                  />

                  {/* Hold-to-Peek Original Layer */}
                  {peekingOriginal && stageMode !== 'compare' && (
                    <img
                      src={image.url}
                      alt="Original"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    />
                  )}

                  {/* Interactive Before/After Split Curtain Layer */}
                  {stageMode === 'compare' && (
                    <>
                      <img
                        src={image.url}
                        alt="Original comparison"
                        draggable={false}
                        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                      />
                      {/* Split Labels */}
                      <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white backdrop-blur-sm">
                        {t.splitOriginal}
                      </span>
                      <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-[var(--pt-accent)] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white shadow">
                        {t.splitMasked}
                      </span>
                      {/* Glowing Curtain Divider + Tactile Handle */}
                      <div
                        style={{ left: `${splitPct}%` }}
                        className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.65)]"
                      >
                        <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-accent)] text-white shadow-lg">
                          <Columns2 className="h-4 w-4" />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Laser Scan Choreography Overlay */}
                  {isLaserSweeping && (
                    <div key={scanAnimKey} className="pt-chat-laser-beam" />
                  )}

                  {/* Interactive Detected Region Bounding Boxes */}
                  {showGuides && !peekingOriginal && stageMode !== 'compare' && (
                    <div className="pointer-events-none absolute inset-0">
                      {regions.map((r, idx) => {
                        const leftPct = (r.x / image.width) * 100
                        const topPct = (r.y / image.height) * 100
                        const widthPct = (r.w / image.width) * 100
                        const heightPct = (r.h / image.height) * 100
                        const isSelected = selectedRegionId === r.id
                        const isHighlighted =
                          hoveredRegionId === r.id ||
                          (hoveredSpeakerId !== null && r.speakerId === hoveredSpeakerId)

                        return (
                          <div
                            key={`${scanAnimKey}-${r.id}`}
                            onPointerDown={(e) => startRegionPointerOp(e, r, 'move')}
                            onPointerEnter={() => setHoveredRegionId(r.id)}
                            onPointerLeave={() =>
                              setHoveredRegionId((cur) => (cur === r.id ? null : cur))
                            }
                            style={{
                              left: `${leftPct}%`,
                              top: `${topPct}%`,
                              width: `${widthPct}%`,
                              height: `${heightPct}%`,
                              ['--pt-lock-delay' as string]: `${Math.min(idx * 42, 420)}ms`,
                            }}
                            className={cn(
                              'pt-chat-lock-enter absolute border transition-colors',
                              stageMode === 'select' ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none',
                              r.shape === 'circle' ? 'rounded-full' : 'rounded-md',
                              getKindRingClass(r.kind, r.redacted),
                              isSelected && 'ring-2 ring-[var(--pt-accent)] ring-offset-1',
                              isHighlighted && 'pt-chat-box-highlighted z-20',
                            )}
                            title={`${t.kindLabels[r.kind]}: ${r.label}`}
                          >
                            {/* Corner Resize Grip when selected */}
                            {isSelected && stageMode === 'select' && (
                              <div
                                onPointerDown={(e) => startRegionPointerOp(e, r, 'resize')}
                                className="absolute -right-1.5 -bottom-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-white bg-[var(--pt-accent)] shadow"
                              />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Draft Box while Drawing */}
                  {draftBox && draftBox.w > 2 && draftBox.h > 2 && (
                    <div
                      style={{
                        left: `${(draftBox.x / image.width) * 100}%`,
                        top: `${(draftBox.y / image.height) * 100}%`,
                        width: `${(draftBox.w / image.width) * 100}%`,
                        height: `${(draftBox.h / image.height) * 100}%`,
                      }}
                      className="pointer-events-none absolute rounded-md border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]"
                    />
                  )}
                </div>
              </div>
            </ToolPanel>

            {/* RIGHT: Inspector & Style Studio Dock */}
            <div className="space-y-4 lg:sticky lg:top-4">
              <div className="pt-panel overflow-hidden rounded-2xl">
                {/* Inspector Tabs */}
                <div className="grid grid-cols-3 border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-1">
                  {(
                    [
                      ['style', t.tabStyle, Wand2],
                      ['speakers', `${t.tabSpeakers} (${speakers.length})`, Users],
                      ['ocr', t.tabOcr, ScanSearch],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setInspectorTab(id)}
                      className={cn(
                        'inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-all',
                        inspectorTab === id
                          ? 'bg-[var(--pt-surface)] text-[var(--pt-ink)] shadow-sm'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>

                {/* TAB 1: Styles & Watermark */}
                {inspectorTab === 'style' && (
                  <div className="space-y-4 p-4">
                    {/* Avatar Style Grid */}
                    <ToolField label={t.avatarStyleLabel}>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            ['role-badge', t.avRoleBadge, 'A'],
                            ['emoji', t.avEmoji, '🦊'],
                            ['frosted', t.avFrosted, '◌'],
                            ['mosaic', t.avMosaic, '▦'],
                            ['solid', t.avSolid, '■'],
                          ] as const
                        ).map(([id, label, glyph]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setAvatarStyle(id)}
                            className={cn(
                              'flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-all',
                              avatarStyle === id
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                            )}
                          >
                            <span className="text-sm leading-none">{glyph}</span>
                            <span className="truncate text-[11px]">{label}</span>
                          </button>
                        ))}
                      </div>
                    </ToolField>

                    {/* Text / Header / Nickname Style Grid */}
                    <ToolField label={t.textStyleLabel}>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            ['seamless', t.txSeamless],
                            ['frosted', t.txFrosted],
                            ['mosaic', t.txMosaic],
                            ['marker', t.txMarker],
                            ['solid', t.txSolid],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setTextStyle(id)}
                            className={cn(
                              'rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all',
                              textStyle === id
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </ToolField>

                    {/* Sliders */}
                    {(avatarStyle === 'frosted' ||
                      avatarStyle === 'mosaic' ||
                      textStyle === 'frosted' ||
                      textStyle === 'mosaic') && (
                      <ToolField label={`${t.strengthLabel}: ${strength}`}>
                        <input
                          type="range"
                          min={6}
                          max={28}
                          value={strength}
                          onChange={(e) => setStrength(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    )}

                    <ToolField label={`${t.paddingLabel}: ${paddingPx}px`}>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        value={paddingPx}
                        onChange={(e) => setPaddingPx(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    {/* Swatches when Solid or Marker is active */}
                    {(avatarStyle === 'solid' || textStyle === 'solid' || textStyle === 'marker') && (
                      <ToolField label={t.colorLabel}>
                        <div className="flex flex-wrap items-center gap-2">
                          {(textStyle === 'marker' ? MARKER_SWATCHES : SOLID_SWATCHES).map((hex) => {
                            const activeHex = textStyle === 'marker' ? markerColor : solidColor
                            return (
                              <button
                                key={hex}
                                type="button"
                                onClick={() =>
                                  textStyle === 'marker' ? setMarkerColor(hex) : setSolidColor(hex)
                                }
                                style={{ backgroundColor: hex }}
                                className={cn(
                                  'h-7 w-7 rounded-full border-2 transition-transform hover:scale-110',
                                  activeHex === hex
                                    ? 'border-[var(--pt-accent)] scale-110'
                                    : 'border-white/60 dark:border-black/40',
                                )}
                                aria-label={hex}
                              />
                            )
                          })}
                        </div>
                      </ToolField>
                    )}

                    {/* Diagonal Watermark */}
                    <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                      <ToolToggle
                        checked={addWatermark}
                        onChange={setAddWatermark}
                        label={t.watermarkToggle}
                      />
                      {addWatermark && (
                        <div className="space-y-2">
                          <ToolInput
                            size="sm"
                            value={watermarkText}
                            onChange={(e) => setWatermarkText(e.target.value)}
                            placeholder={t.watermarkPlaceholder}
                            className="text-base sm:text-xs"
                          />
                          <div className="flex items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
                            <span>{t.watermarkOpacity}</span>
                            <input
                              type="range"
                              min={4}
                              max={28}
                              value={Math.round(watermarkOpacity * 100)}
                              onChange={(e) => setWatermarkOpacity(Number(e.target.value) / 100)}
                              className="flex-1 accent-[var(--pt-accent)]"
                            />
                            <span className="font-mono">{Math.round(watermarkOpacity * 100)}%</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Clustered Speakers */}
                {inspectorTab === 'speakers' && (
                  <div className="space-y-3 p-4">
                    <div>
                      <div className="text-xs font-semibold text-[var(--pt-ink)]">
                        {t.speakersTitle}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                        {t.speakersSub}
                      </p>
                    </div>

                    {speakers.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--pt-border)] p-4 text-center text-xs text-[var(--pt-ink-muted)]">
                        {t.speakersEmpty}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {speakers.map((sp) => {
                          const linked = regions.filter((r) => r.speakerId === sp.id)
                          const activeCnt = linked.filter((r) => r.redacted).length
                          const allMasked = linked.length > 0 && activeCnt === linked.length
                          return (
                            <div
                              key={sp.id}
                              onPointerEnter={() => setHoveredSpeakerId(sp.id)}
                              onPointerLeave={() =>
                                setHoveredSpeakerId((cur) => (cur === sp.id ? null : cur))
                              }
                              className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 p-2.5 transition-colors hover:border-[var(--pt-accent)]"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => cycleSpeakerPersona(sp.id)}
                                  title={t.cycleStickerHint}
                                  style={{ backgroundColor: sp.bgHex, color: sp.fgHex }}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-sm transition-transform hover:scale-105 active:scale-95"
                                >
                                  {avatarStyle === 'emoji' ? sp.emoji : sp.shortBadge}
                                </button>
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                                    {sp.label}
                                  </div>
                                  <div className="text-[11px] text-[var(--pt-ink-muted)]">
                                    {t.messagesUnit(sp.count)}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleSpeakerRegions(sp.id)}
                                className={cn(
                                  'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors',
                                  allMasked
                                    ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                                    : 'bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
                                )}
                              >
                                {allMasked ? t.maskedCounter : 'Off'}
                              </button>
                            </div>
                          )
                        })}
                        <div className="text-[11px] text-[var(--pt-ink-muted)]">
                          💡 {t.cycleStickerHint}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Deep OCR & Custom Words */}
                {inspectorTab === 'ocr' && (
                  <div className="space-y-3 p-4">
                    <ToolField label={t.ocrLangLabel}>
                      <ToolSelect
                        size="sm"
                        value={ocrLang}
                        onChange={(e) => setOcrLang(e.target.value as OcrLang)}
                        className="w-auto max-w-full"
                      >
                        <option value="chi_sim+eng">{t.langZhEng}</option>
                        <option value="eng">{t.langEng}</option>
                        <option value="jpn+eng">{t.langJaEng}</option>
                      </ToolSelect>
                    </ToolField>

                    <ToolField label={t.customWordsLabel}>
                      <ToolInput
                        size="sm"
                        value={customWords}
                        onChange={(e) => setCustomWords(e.target.value)}
                        placeholder={t.customWordsPlaceholder}
                        className="text-base sm:text-xs"
                      />
                    </ToolField>

                    <ToolButton
                      variant="primary"
                      size="sm"
                      disabled={ocrBusy}
                      onClick={() => void runDeepOcrAndQr()}
                      className="w-full justify-center"
                    >
                      {ocrBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ScanSearch className="h-4 w-4" />
                      )}
                      <span>{ocrBusy ? t.deepScanning(ocrPct) : t.deepScanBtn}</span>
                    </ToolButton>

                    <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--pt-ink)]">
                        <span>{t.ocrListTitle}</span>
                        <span className="font-mono text-[11px] text-[var(--pt-ink-muted)]">
                          {regions.length}
                        </span>
                      </div>

                      {regions.length === 0 ? (
                        <div className="text-xs text-[var(--pt-ink-muted)]">{t.ocrEmptyHint}</div>
                      ) : (
                        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                          {regions.map((r) => (
                            <div
                              key={r.id}
                              onPointerEnter={() => setHoveredRegionId(r.id)}
                              onPointerLeave={() =>
                                setHoveredRegionId((cur) => (cur === r.id ? null : cur))
                              }
                              onClick={() => toggleSingleRegion(r.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  toggleSingleRegion(r.id)
                                }
                              }}
                              className={cn(
                                'flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
                                r.redacted
                                  ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/75 text-[var(--pt-ink)]'
                                  : 'border-[var(--pt-border)] bg-transparent text-[var(--pt-ink-muted)] opacity-70',
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 rounded bg-[var(--pt-surface)] px-1.5 py-0.5 text-[10px] font-semibold">
                                  {t.kindLabels[r.kind]}
                                </span>
                                <span className="truncate">{r.label}</span>
                              </div>
                              <span
                                className={cn(
                                  'shrink-0 text-[10px] font-bold uppercase',
                                  r.redacted ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]',
                                )}
                              >
                                {r.redacted ? 'ON' : 'OFF'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {!ocrCompleted && (
                        <p className="mt-2 text-[11px] text-[var(--pt-ink-muted)]">
                          {t.ocrEmptyHint}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Export Panel */}
              <div className="pt-panel space-y-3 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--pt-ink)]">
                    {t.formatLabel}
                  </span>
                  <ToolBadge tone="accent">{t.exifStripped}</ToolBadge>
                </div>

                <ImageFormatPicker
                  value={format}
                  onChange={(v) => setFormat(v as ExportFormat)}
                  webpSupported={webpSupported}
                />

                <div className="grid grid-cols-2 gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyToClipboard}
                    className="justify-center"
                  >
                    {copiedJustNow ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedJustNow ? t.copiedBtn : t.copyBtn}</span>
                  </ToolButton>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleExport()}
                    className="justify-center"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t.exportBtn}</span>
                  </ToolButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Feedback Toast */}
      {toast && (
        <div className="pt-chat-toast fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border border-[var(--pt-border-strong)] bg-[var(--pt-surface-dark)] px-4 py-2 text-xs font-semibold text-white shadow-xl">
          <ShieldCheck className="h-4 w-4 text-[var(--pt-accent)]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
