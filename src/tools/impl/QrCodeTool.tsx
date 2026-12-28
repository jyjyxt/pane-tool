import {
  AlertTriangle,
  Brush,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Download,
  Eraser,
  Eye,
  Focus,
  Frame,
  Grid2x2,
  Heart,
  Image as ImageIcon,
  Layers,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Move,
  Music,
  Palette,
  Phone,
  Pipette,
  QrCode,
  RefreshCw,
  ScanLine,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Shuffle,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Type,
  Undo2,
  Upload,
  UserRound,
  Wand2,
  Wifi,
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
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  DEFAULT_QR_CONFIG,
  type DetectedQrKind,
  type ExtractedPhotoPalette,
  type GalleryArtId,
  QR_GALLERY_ARTWORKS,
  QR_STYLE_PRESETS,
  type QrDesignConfig,
  type QrDotStyle,
  type QrErrorLevel,
  type QrEyeStyle,
  type QrFrameStyle,
  type QrGradientType,
  type QrLogoShape,
  type QrPayloadTab,
  type QrPictureMode,
  type QrStylePreset,
  type QuickBadgeId,
  type SubjectProtectMode,
  buildFramedLogoDataUrl,
  buildQrMatrix,
  buildQrSvgMarkup,
  classifyQrPayload,
  clearSubjectMask,
  composeStructuredPayload,
  computeQrSafetyMetrics,
  computeSubjectCoveragePct,
  createPresetSubjectMask,
  createSubjectMask,
  decodeQrFromImageElement,
  extractPaletteFromImage,
  generateQuickBadgeFile,
  getFrameGeometry,
  paintSubjectBrush,
  renderStyledQrToCanvas,
  sanitizeHexColor,
} from '#/tools/image/qrStudioEngine'
import '#/tools/image/qrStudioMotion.css'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import {
  peekPendingFileRelay,
  useRelayedFiles,
  useRelayedText,
} from '#/tools/omni/payloadRelay'
import {
  FORMAT_META,
  type LoadedImage,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'

type StudioTab = 'content' | 'picture' | 'style'
type StageScene = 'card' | 'phone' | 'poster' | 'checker'
type StageTool = 'tilt' | 'brush' | 'pan'
type ExportResolution = 512 | 1024 | 2048 | 4096
type RasterFormat = 'image/png' | 'image/jpeg' | 'image/webp'
type ScanStatus = 'idle' | 'scanning' | 'verified' | 'warn' | 'failed'

const DEMO_PAYLOAD_DEFAULT = 'https://panetool.com'
const EXPORT_SIZES: readonly ExportResolution[] = [512, 1024, 2048, 4096]

const SURPRISE_COMBOS: ReadonlyArray<{
  galleryArt?: GalleryArtId
  patch: Partial<QrDesignConfig>
}> = [
  {
    galleryArt: 'ukiyoe-wave',
    patch: {
      pictureMode: 'halo',
      eyeStyle: 'extra-rounded',
      fgColor: '#162D4C',
      fgColor2: '#0F4C81',
      customEyeColors: true,
      eyeOuterColor: '#162D4C',
      eyeInnerColor: '#9A3412',
      frameStyle: 'none',
    },
  },
  {
    galleryArt: 'starry-swirl',
    patch: {
      pictureMode: 'liquid-art',
      eyeStyle: 'dot',
      fgColor: '#0B1938',
      fgColor2: '#1D4ED8',
      customEyeColors: true,
      eyeOuterColor: '#172554',
      eyeInnerColor: '#92400E',
      frameStyle: 'none',
    },
  },
  {
    galleryArt: 'cyber-cat',
    patch: {
      pictureMode: 'halo',
      eyeStyle: 'dot',
      fgColor: '#1E1B4B',
      fgColor2: '#9D174D',
      customEyeColors: true,
      eyeOuterColor: '#312E81',
      eyeInnerColor: '#9D174D',
      frameStyle: 'none',
    },
  },
  {
    galleryArt: 'kyoto-sakura',
    patch: {
      pictureMode: 'halftone',
      dotStyle: 'hearts',
      eyeStyle: 'leaf',
      fgColor: '#881337',
      fgColor2: '#E11D48',
      customEyeColors: true,
      eyeOuterColor: '#9F1239',
      eyeInnerColor: '#BE123C',
      frameStyle: 'none',
    },
  },
  {
    galleryArt: 'latte-art',
    patch: {
      pictureMode: 'cross-stitch',
      eyeStyle: 'rounded',
      fgColor: '#451A03',
      fgColor2: '#92400E',
      customEyeColors: true,
      eyeOuterColor: '#451A03',
      eyeInnerColor: '#78350F',
      frameStyle: 'none',
    },
  },
  {
    galleryArt: 'botanical-gold',
    patch: {
      pictureMode: 'blend',
      dotStyle: 'sparkle',
      eyeStyle: 'leaf',
      fgColor: '#064E3B',
      fgColor2: '#0F766E',
      customEyeColors: true,
      eyeOuterColor: '#064E3B',
      eyeInnerColor: '#854D0E',
      frameStyle: 'none',
    },
  },
]

const COPY: Record<
  LocaleId,
  {
    presetsEyebrow: string
    surpriseBtn: string
    resetBtn: string
    tabContent: string
    tabPicture: string
    tabStyle: string
    tabFrame: string
    payloadUrl: string
    payloadWechat: string
    payloadText: string
    payloadWifi: string
    payloadVcard: string
    payloadEmail: string
    payloadPhone: string
    urlLabel: string
    urlPlaceholder: string
    textLabel: string
    textPlaceholder: string
    wifiSsid: string
    wifiPassword: string
    wifiEnc: string
    wifiHidden: string
    vcardName: string
    vcardPhone: string
    vcardEmail: string
    vcardOrg: string
    vcardUrl: string
    emailTo: string
    emailSubject: string
    emailBody: string
    phoneNum: string
    smsBody: string
    pictureModeLabel: string
    picHalo: string
    picHaloSub: string
    picHalftone: string
    picHalftoneSub: string
    picLiquidArt: string
    picLiquidArtSub: string
    picStitch: string
    picStitchSub: string
    picBlend: string
    picBlendSub: string
    picLogo: string
    picLogoSub: string
    picNone: string
    picNoneSub: string
    galleryWallLabel: string
    galleryWallHint: string
    uploadPictureTitle: string
    uploadPictureSub: string
    uploadBtn: string
    removePicture: string
    matchPaletteBtn: string
    quickBadgeLabel: string
    subjectSectionLabel: string
    subjectSectionHint: string
    subjectPaintBtn: string
    subjectEraseBtn: string
    subjectCenterBtn: string
    subjectUndoBtn: string
    subjectClearBtn: string
    subjectModeClear: string
    subjectModeSoft: string
    subjectBrushSize: string
    subjectCoverage: (pct: number) => string
    picOpacityLabel: string
    picDotScaleLabel: string
    picHarmonizeLabel: string
    picZoomLabel: string
    picBrightLabel: string
    picSatLabel: string
    resetCropBtn: string
    logoSizeLabel: string
    logoPadLabel: string
    logoShapeLabel: string
    shapeRounded: string
    shapeCircle: string
    shapeSquare: string
    logoCutoutLabel: string
    dotStyleLabel: string
    dotStyleArtworkHint: string
    eyeStyleLabel: string
    fillModeLabel: string
    fillSolid: string
    fillLinear: string
    fillRadial: string
    fgColorLabel: string
    fgColor2Label: string
    bgColorLabel: string
    angleLabel: string
    transparentBgLabel: string
    transparentDisabledHint: string
    jpegNoAlphaHint: string
    customEyesLabel: string
    eyeOuterLabel: string
    eyeInnerLabel: string
    ecLabel: string
    marginLabel: string
    marginZeroWarn: string
    ecL: string
    ecM: string
    ecQ: string
    ecH: string
    wifiEncOpen: string
    quickContentLabel: string
    editContentBtn: string
    bytesCapacity: (used: number, max: number) => string
    payloadTooLong: (used: number, max: number) => string
    lowerEcBtn: (ec: QrErrorLevel) => string
    frameStyleLabel: string
    frameTextLabel: string
    frameColorLabel: string
    frameTextColorLabel: string
    sceneCard: string
    scenePhone: string
    scenePoster: string
    sceneChecker: string
    demoPreviewBadge: string
    dropPicOverlay: string
    toolBrushBtn: string
    toolBrushHint: string
    toolPanBtn: string
    toolPanHint: string
    peekPhotoBtn: string
    xrayBtn: string
    xrayLegend: string
    testScanBtn: string
    scanVerified: string
    scanWarn: string
    scanFailed: string
    scanChecking: string
    contrastLabel: string
    ecBudgetLabel: (ec: number, used: number, left: number) => string
    autoFixBtn: string
    resolutionLabel: string
    formatLabel: string
    copyImageBtn: string
    copiedBtn: string
    exportingBtn: string
    downloadRaster: (ext: string) => string
    downloadSvg: string
    copySvgBtn: string
    iosTapToOpen: string
    toastCopiedImg: string
    toastCopiedSvg: string
    toastCopiedSvgRaster: string
    toastCopyFail: string
    toastExportRaster: (ext: string) => string
    toastExportSvg: string
    toastExportSvgRaster: string
    toastExportFail: string
    toastImageError: string
    toastPictureLoaded: string
    toastPaletteMatched: string
    toastAutoFixed: string
    toastSurprise: string
    toastPresetApplied: (name: string) => string
    quickImportQrBtn: string
    quickSocialLabel: string
    wechatDropTitle: string
    wechatDropSub: string
    wechatUploadBtn: string
    wechatDecoding: string
    wechatDecodedLabel: string
    wechatDecodedPlaceholder: string
    wechatScanTip: string
    wechatNotFound: string
    toastQrImported: (kindLabel: string) => string
    qrKindLabels: Record<DetectedQrKind, string>
    dotNames: Record<QrDotStyle, string>
    eyeNames: Record<QrEyeStyle, string>
    frameNames: Record<QrFrameStyle, string>
  }
> = {
  en: {
    presetsEyebrow: 'Curated QR Art Presets',
    surpriseBtn: 'Surprise Me',
    resetBtn: 'Reset',
    tabContent: 'Content',
    tabPicture: 'Art & Subject',
    tabStyle: 'Shapes & Color',
    tabFrame: 'Frame',
    payloadUrl: 'URL',
    payloadWechat: 'Import QR',
    payloadText: 'Text',
    payloadWifi: 'Wi-Fi',
    payloadVcard: 'vCard',
    payloadEmail: 'Email',
    payloadPhone: 'Phone/SMS',
    urlLabel: 'Website URL',
    urlPlaceholder: 'https://example.com',
    textLabel: 'Plain Text or Memo',
    textPlaceholder: 'Enter any message, note, or code…',
    wifiSsid: 'Network Name (SSID)',
    wifiPassword: 'Password',
    wifiEnc: 'Security',
    wifiHidden: 'Hidden Network',
    vcardName: 'Full Name',
    vcardPhone: 'Mobile / Phone',
    vcardEmail: 'Email Address',
    vcardOrg: 'Company / Title',
    vcardUrl: 'Website',
    emailTo: 'Recipient Email',
    emailSubject: 'Subject',
    emailBody: 'Message',
    phoneNum: 'Phone Number',
    smsBody: 'Optional SMS Text',
    pictureModeLabel: 'Artistic QR Style',
    picHalo: 'Halo Art',
    picHaloSub: 'Luminous gallery rings',
    picHalftone: 'Halftone',
    picHalftoneSub: 'Adaptive micro-dots',
    picLiquidArt: 'Liquid Art',
    picLiquidArtSub: 'Flowing ink blobs',
    picStitch: 'Cross-Stitch',
    picStitchSub: 'Woven embroidery',
    picBlend: 'Mosaic',
    picBlendSub: 'Photo-tinted cells',
    picLogo: 'Center Badge',
    picLogoSub: 'Logo / avatar plate',
    picNone: 'Pure Vector',
    picNoneSub: 'Crisp graphic QR',
    galleryWallLabel: 'Built-In Artwork Gallery (Click Any to Fuse)',
    galleryWallHint: '6 curated paintings & photos · 100% local',
    uploadPictureTitle: 'Upload your own photo / logo — or paste (Ctrl/Cmd+V) / drag onto the QR card',
    uploadPictureSub: 'PNG, JPG, WebP, SVG · Auto-extracts brand palette',
    uploadBtn: 'Upload',
    removePicture: 'Remove',
    matchPaletteBtn: 'Match Photo Colors',
    quickBadgeLabel: 'Instant Vector Center Badges',
    subjectSectionLabel: 'Subject Highlight Brush (Keep Faces & Focal Art Clear)',
    subjectSectionHint:
      'Paint directly on the QR preview card to protect eyes, faces, or logos while staying scannable.',
    subjectPaintBtn: 'Paint Subject',
    subjectEraseBtn: 'Eraser',
    subjectCenterBtn: 'Auto Center',
    subjectUndoBtn: 'Undo',
    subjectClearBtn: 'Clear Mask',
    subjectModeClear: 'Clear Dots',
    subjectModeSoft: 'Soft Fade',
    subjectBrushSize: 'Brush Size',
    subjectCoverage: (pct) => `Protected: ${pct}%`,
    picOpacityLabel: 'Image Vibrance',
    picDotScaleLabel: 'Dot Crispness',
    picHarmonizeLabel: 'Photo-Harmonized Ink (More Natural)',
    picZoomLabel: 'Zoom',
    picBrightLabel: 'Brightness',
    picSatLabel: 'Saturation',
    resetCropBtn: 'Reset Crop',
    logoSizeLabel: 'Badge Size',
    logoPadLabel: 'Plate Padding',
    logoShapeLabel: 'Badge Shape',
    shapeRounded: 'Rounded',
    shapeCircle: 'Circle',
    shapeSquare: 'Square',
    logoCutoutLabel: 'Clear Modules Behind Logo',
    dotStyleLabel: 'Data Module Pattern (10 Styles)',
    dotStyleArtworkHint:
      'Current artwork style uses its signature module geometry. Switch to Halftone, Mosaic, Center Badge, or Pure Vector to customize dot shapes.',
    eyeStyleLabel: 'Corner Eye Style (6 Styles)',
    fillModeLabel: 'Color Fill',
    fillSolid: 'Solid',
    fillLinear: 'Linear Gradient',
    fillRadial: 'Radial Gradient',
    fgColorLabel: 'Primary Color',
    fgColor2Label: 'Gradient End',
    bgColorLabel: 'Background',
    angleLabel: 'Gradient Angle',
    transparentBgLabel: 'Transparent Background',
    transparentDisabledHint: 'Available in Pure Vector & Center Badge modes',
    jpegNoAlphaHint: 'JPEG does not support transparency — use PNG or WebP',
    customEyesLabel: 'Custom Corner Eye Colors',
    eyeOuterLabel: 'Eye Frame',
    eyeInnerLabel: 'Eye Pupil',
    ecLabel: 'Error Correction',
    marginLabel: 'Quiet Zone',
    marginZeroWarn: '0-module margin may fail on dark backgrounds',
    ecL: 'L · 7%',
    ecM: 'M · 15%',
    ecQ: 'Q · 25%',
    ecH: 'H · 30% (Best for Art)',
    wifiEncOpen: 'Open (No Password)',
    quickContentLabel: 'QR Link / Content',
    editContentBtn: 'Edit Content',
    bytesCapacity: (used, max) => `${used} / ${max} B`,
    payloadTooLong: (used, max) =>
      `Content (${used} bytes) exceeds QR capacity (${max} bytes) at current error correction.`,
    lowerEcBtn: (ec) => `Switch to EC ${ec}`,
    frameStyleLabel: 'Designer Frame & Banner',
    frameTextLabel: 'Call-to-Action Label',
    frameColorLabel: 'Frame Accent',
    frameTextColorLabel: 'Label Color',
    sceneCard: '3D Card',
    scenePhone: 'iPhone Scan',
    scenePoster: 'Print Card',
    sceneChecker: 'Checker',
    demoPreviewBadge: 'Sample',
    dropPicOverlay: 'Drop photo to fuse into QR',
    toolBrushBtn: 'Mark Subject',
    toolBrushHint: 'Paint over faces or focal art on the QR card to keep them crystal clear (Cmd/Ctrl+Z to undo)',
    toolPanBtn: 'Pan Photo',
    toolPanHint: 'Drag directly on the QR card to reframe your photo',
    peekPhotoBtn: 'Hold Original',
    xrayBtn: 'X-Ray',
    xrayLegend: 'Green = Finders · Amber = Timing · Cyan = Quiet Zone',
    testScanBtn: 'Test Scan',
    scanVerified: 'Verified Scannable',
    scanWarn: 'Scannable · Check Margin / Contrast',
    scanFailed: 'Hard to Scan',
    scanChecking: 'Verifying…',
    contrastLabel: 'Contrast',
    ecBudgetLabel: (ec, used, left) => `EC ${ec}% · Used ~${used}% · Margin +${left}%`,
    autoFixBtn: 'Auto-Fix',
    resolutionLabel: 'Resolution (Up to 8×)',
    formatLabel: 'Raster Format',
    copyImageBtn: 'Copy Image',
    copiedBtn: 'Copied!',
    exportingBtn: 'Exporting…',
    downloadRaster: (ext) => `Save ${ext}`,
    downloadSvg: 'Save SVG',
    copySvgBtn: 'Copy SVG',
    iosTapToOpen: 'Open in Browser',
    toastCopiedImg: 'High-res QR image copied to clipboard',
    toastCopiedSvg: 'Vector SVG markup copied',
    toastCopiedSvgRaster: 'Art-embedded SVG markup copied',
    toastCopyFail: 'Clipboard blocked — use Save instead',
    toastExportRaster: (ext) => `Exported high-resolution ${ext}`,
    toastExportSvg: 'Exported lossless vector SVG',
    toastExportSvgRaster: 'Exported SVG (with embedded high-res artwork)',
    toastExportFail: 'Export failed — reduce resolution or check content',
    toastImageError: 'Unable to load image — try PNG, JPG, WebP, or SVG',
    toastPictureLoaded: 'Artwork fused into QR — palette extracted',
    toastPaletteMatched: 'Synchronized QR palette with artwork',
    toastAutoFixed: 'Optimized contrast & subject headroom for instant scanning',
    toastSurprise: 'Loaded a fresh gallery artwork combination',
    toastPresetApplied: (name) => `Applied "${name}" art preset`,
    quickImportQrBtn: 'Import QR',
    quickSocialLabel: 'Quick link',
    wechatDropTitle: 'Drop or upload any QR image',
    wechatDropSub: 'WeChat · Telegram · WhatsApp · X · 100% local',
    wechatUploadBtn: 'Upload QR',
    wechatDecoding: 'Decoding locally…',
    wechatDecodedLabel: 'QR Content',
    wechatDecodedPlaceholder: 'https://t.me/username or drop a QR image above',
    wechatScanTip:
      'Original payload preserved with High (H) error correction — test with your target app before sharing.',
    wechatNotFound:
      'No QR code found in this image. Try a clearer photo or a tighter crop around the QR code.',
    toastQrImported: (kindLabel) =>
      `Imported ${kindLabel} — ready to restyle into an artistic QR`,
    qrKindLabels: {
      'wechat-friend': 'WeChat Friend Card',
      'wechat-group': 'WeChat Group QR',
      'wechat-official': 'WeChat Official Account',
      'wechat-pay': 'WeChat Pay QR',
      'wechat-other': 'WeChat QR',
      telegram: 'Telegram QR',
      whatsapp: 'WhatsApp QR',
      line: 'LINE QR',
      x: 'X (Twitter) QR',
      discord: 'Discord Invite QR',
      instagram: 'Instagram QR',
      alipay: 'Alipay QR',
      xiaohongshu: 'RedNote (Xiaohongshu) QR',
      tiktok: 'TikTok / Douyin QR',
      generic: 'Existing QR Code',
    },
    dotNames: {
      square: 'Square',
      rounded: 'Rounded',
      dots: 'Dots',
      classy: 'Classy',
      'classy-rounded': 'Fluid',
      'extra-rounded': 'Liquid',
      diamond: 'Diamond',
      hearts: 'Hearts',
      circuit: 'Circuit',
      sparkle: 'Sparkle',
    },
    eyeNames: {
      square: 'Square',
      rounded: 'Rounded',
      'extra-rounded': 'Squircle',
      dot: 'Circle',
      leaf: 'Leaf',
      shield: 'Shield',
    },
    frameNames: {
      none: 'None',
      card: 'Card Pill',
      banner: 'Banner',
      ribbon: 'Top Ribbon',
      polaroid: 'Polaroid',
      viewfinder: 'Viewfinder',
    },
  },
  'zh-CN': {
    presetsEyebrow: '画廊级 QR 艺术模板',
    surpriseBtn: '灵感盲盒',
    resetBtn: '重置',
    tabContent: '二维码内容',
    tabPicture: '画廊融图 / 主体',
    tabStyle: '码点与配色',
    tabFrame: '外框与引导',
    payloadUrl: '网址',
    payloadWechat: '导入旧码',
    payloadText: '文本',
    payloadWifi: 'Wi-Fi',
    payloadVcard: '名片',
    payloadEmail: '邮件',
    payloadPhone: '电话/短信',
    urlLabel: '目标网址 URL',
    urlPlaceholder: 'https://example.com',
    textLabel: '纯文本 / 备注信息',
    textPlaceholder: '输入任意文本、口令或说明…',
    wifiSsid: 'Wi-Fi 名称 (SSID)',
    wifiPassword: '连接密码',
    wifiEnc: '加密方式',
    wifiHidden: '隐藏网络',
    vcardName: '姓名',
    vcardPhone: '手机号 / 电话',
    vcardEmail: '电子邮箱',
    vcardOrg: '公司 / 头衔',
    vcardUrl: '个人主页',
    emailTo: '收件人邮箱',
    emailSubject: '邮件主题',
    emailBody: '邮件正文',
    phoneNum: '电话号码',
    smsBody: '可选短信预设内容',
    pictureModeLabel: '融图艺术风格（参考 Qurio & CodexQR）',
    picHalo: '光环融图 Halo',
    picHaloSub: '柔光微环 · 画廊质感',
    picHalftone: '自适应半色调',
    picHalftoneSub: '随图染色 · 自然细腻',
    picLiquidArt: '液态油画 Liquid',
    picLiquidArtSub: '流动墨滴 · 呼吸透图',
    picStitch: '织布十字绣',
    picStitchSub: '立体绣线纹理',
    picBlend: '彩绘马赛克',
    picBlendSub: '码点吸色重组',
    picLogo: '中心 Logo 徽章',
    picLogoSub: '品牌标 / 头像',
    picNone: '纯矢量码',
    picNoneSub: '极简锐利图形',
    galleryWallLabel: '内置精选画廊图片（点选即刻融图）',
    galleryWallHint: '6 张内置艺术画作 · 100% 本地秒切',
    uploadPictureTitle: '上传照片 / Logo，支持 Ctrl/Cmd+V 粘贴或直接拖到右侧二维码上',
    uploadPictureSub: '支持 PNG / JPG / WebP / SVG · 自动提取图片主题色板',
    uploadBtn: '上传图片',
    removePicture: '移除',
    matchPaletteBtn: '一键吸取图色',
    quickBadgeLabel: '内置矢量中心徽章（自动同步配色）',
    subjectSectionLabel: '主体保护笔刷（涂抹人脸/宠物眼睛保持清晰）',
    subjectSectionHint:
      '开启笔刷后直接在右侧二维码上涂抹主体区域，自动让开或淡化码点，同时实时校验可扫性。',
    subjectPaintBtn: '涂抹保护',
    subjectEraseBtn: '橡皮擦',
    subjectCenterBtn: '一键保护中心',
    subjectUndoBtn: '撤销',
    subjectClearBtn: '清空涂抹',
    subjectModeClear: '彻底净空码点',
    subjectModeSoft: '轻柔淡化码点',
    subjectBrushSize: '笔刷大小',
    subjectCoverage: (pct) => `主体占比：${pct}%`,
    picOpacityLabel: '画面通透度',
    picDotScaleLabel: '码点清晰度',
    picHarmonizeLabel: '智能随图染色码点（画面更融合）',
    picZoomLabel: '缩放',
    picBrightLabel: '亮度',
    picSatLabel: '饱和度',
    resetCropBtn: '重置构图',
    logoSizeLabel: '徽章大小',
    logoPadLabel: '底板留白',
    logoShapeLabel: '徽章形状',
    shapeRounded: '圆角',
    shapeCircle: '正圆',
    shapeSquare: '方形',
    logoCutoutLabel: '镂空中心码点（边缘更干净）',
    dotStyleLabel: '码点艺术形态（10 种）',
    dotStyleArtworkHint:
      '当前融图风格自带专属码点形态；切换为「半色调 / 彩绘马赛克 / 中心徽章 / 纯矢量」即可自由换码点形状。',
    eyeStyleLabel: '定位角眼风格（6 种）',
    fillModeLabel: '填充色彩模式',
    fillSolid: '纯色',
    fillLinear: '线性渐变',
    fillRadial: '径向渐变',
    fgColorLabel: '主色',
    fgColor2Label: '渐变尾色',
    bgColorLabel: '背景色',
    angleLabel: '渐变角度',
    transparentBgLabel: '透明背景（适合贴海报）',
    transparentDisabledHint: '仅纯矢量码与中心徽章模式支持透明背景',
    jpegNoAlphaHint: 'JPEG 不支持透明通道，请使用 PNG 或 WebP',
    customEyesLabel: '单独定制三个定位角颜色',
    eyeOuterLabel: '角眼外框',
    eyeInnerLabel: '角眼瞳心',
    ecLabel: '纠错等级',
    marginLabel: '留白静区',
    marginZeroWarn: '0 静区在深色背景或部分扫码器上可能识别困难',
    ecL: 'L · 7%',
    ecM: 'M · 15%',
    ecQ: 'Q · 25%',
    ecH: 'H · 30%（艺术融图推荐）',
    wifiEncOpen: '无密码（开放网络）',
    quickContentLabel: '二维码链接 / 内容',
    editContentBtn: '编辑内容',
    bytesCapacity: (used, max) => `${used} / ${max} 字节`,
    payloadTooLong: (used, max) =>
      `内容长度（${used} 字节）超出当前纠错等级的二维码容量上限（${max} 字节）。`,
    lowerEcBtn: (ec) => `切换至 ${ec} 级纠错`,
    frameStyleLabel: '卡片外框与扫码引导',
    frameTextLabel: '扫码引导文案',
    frameColorLabel: '外框强调色',
    frameTextColorLabel: '文案颜色',
    sceneCard: '3D 卡片',
    scenePhone: '真机扫码',
    scenePoster: '实体印刷',
    sceneChecker: '透明校验',
    demoPreviewBadge: '示例',
    dropPicOverlay: '松开鼠标，立即融合进二维码',
    toolBrushBtn: '涂抹主体',
    toolBrushHint: '直接在右侧二维码上涂抹人脸/主体，码点自动避让（支持 Cmd/Ctrl+Z 撤销）',
    toolPanBtn: '拖动构图',
    toolPanHint: '直接在右侧二维码上按住拖动调整照片位置',
    peekPhotoBtn: '按住看原图',
    xrayBtn: '结构透视',
    xrayLegend: '绿=定位眼 · 橙=校准线 · 蓝=安全静区',
    testScanBtn: '实测扫码',
    scanVerified: '实测秒扫通过',
    scanWarn: '可扫 · 建议检查静区或对比度',
    scanFailed: '扫码识别困难',
    scanChecking: '正在解码校验…',
    contrastLabel: '对比度',
    ecBudgetLabel: (ec, used, left) => `容错 ${ec}% · 占用 ~${used}% · 余量 +${left}%`,
    autoFixBtn: '一键修复',
    resolutionLabel: '导出清晰度（最高 8×）',
    formatLabel: '位图格式',
    copyImageBtn: '复制图片',
    copiedBtn: '已复制!',
    exportingBtn: '导出中…',
    downloadRaster: (ext) => `导出 ${ext}`,
    downloadSvg: '导出 SVG',
    copySvgBtn: '复制 SVG',
    iosTapToOpen: '轻点在浏览器打开',
    toastCopiedImg: '高清二维码图片已复制到剪贴板',
    toastCopiedSvg: '矢量 SVG 代码已复制',
    toastCopiedSvgRaster: '已复制内嵌高清融图的 SVG 代码',
    toastCopyFail: '当前环境限制剪贴板写入，请点击导出按钮',
    toastExportRaster: (ext) => `已导出高清 ${ext} 二维码`,
    toastExportSvg: '已导出无损 SVG 矢量二维码',
    toastExportSvgRaster: '已导出 SVG（内嵌高清艺术融图）',
    toastExportFail: '导出失败，请降低分辨率或缩短内容后重试',
    toastImageError: '无法读取该图片，请换用 PNG / JPG / WebP / SVG',
    toastPictureLoaded: '画作已融入二维码，并提取了专属主题色板',
    toastPaletteMatched: '已同步画作主题色到二维码配色',
    toastAutoFixed: '已自动优化对比度与主体保护余量，确保秒扫',
    toastSurprise: '已为你随机切换一套画廊艺术方案',
    toastPresetApplied: (name) => `已切换「${name}」艺术模板`,
    quickImportQrBtn: '导入旧码',
    quickSocialLabel: '社交快捷',
    wechatDropTitle: '拖入或上传任意二维码图片',
    wechatDropSub: '微信 · Telegram · WhatsApp · 收款码 · 纯本地解码',
    wechatUploadBtn: '上传旧码',
    wechatDecoding: '正在本地识别…',
    wechatDecodedLabel: '二维码内容',
    wechatDecodedPlaceholder: 'https://t.me/username 或上传二维码自动提取',
    wechatScanTip:
      '已原样保留内容并开启高容错（H），导出后建议用对应 App 扫一扫确认。',
    wechatNotFound:
      '未在图片中识别到二维码，请换一张更清晰或裁切更紧凑的二维码原图再试。',
    toastQrImported: (kindLabel) =>
      `已识别「${kindLabel}」，可直接切换艺术模板美化`,
    qrKindLabels: {
      'wechat-friend': '微信好友名片',
      'wechat-group': '微信群聊二维码',
      'wechat-official': '微信公众号/视频号',
      'wechat-pay': '微信收款码',
      'wechat-other': '微信二维码',
      telegram: 'Telegram 二维码',
      whatsapp: 'WhatsApp 二维码',
      line: 'LINE 二维码',
      x: 'X (Twitter) 二维码',
      discord: 'Discord 邀请码',
      instagram: 'Instagram 二维码',
      alipay: '支付宝二维码',
      xiaohongshu: '小红书二维码',
      tiktok: '抖音 / TikTok 二维码',
      generic: '已有二维码',
    },
    dotNames: {
      square: '经典方块',
      rounded: '柔和圆角',
      dots: '波点圆珠',
      classy: '典雅叶瓣',
      'classy-rounded': '圆润连笔',
      'extra-rounded': '液态融合',
      diamond: '菱形晶格',
      hearts: '心动爱心',
      circuit: '电路走线',
      sparkle: '星芒闪烁',
    },
    eyeNames: {
      square: '直角方框',
      rounded: '圆角方框',
      'extra-rounded': '超椭圆',
      dot: '正圆环眼',
      leaf: '花瓣叶眼',
      shield: '盾牌切角',
    },
    frameNames: {
      none: '无外框',
      card: '胶囊卡片',
      banner: '底部横幅',
      ribbon: '顶部彩带',
      polaroid: '拍立得',
      viewfinder: '取景框',
    },
  },
  ja: {
    presetsEyebrow: 'ギャラリー級 QR アートプリセット',
    surpriseBtn: 'おまかせ',
    resetBtn: 'リセット',
    tabContent: '内容',
    tabPicture: '画廊アート・被写体',
    tabStyle: '形とカラー',
    tabFrame: 'フレーム',
    payloadUrl: 'URL',
    payloadWechat: '既存QR',
    payloadText: 'テキスト',
    payloadWifi: 'Wi-Fi',
    payloadVcard: '連絡先',
    payloadEmail: 'メール',
    payloadPhone: '電話/SMS',
    urlLabel: 'Web サイト URL',
    urlPlaceholder: 'https://example.com',
    textLabel: 'テキスト・メモ',
    textPlaceholder: 'メッセージやテキストを入力…',
    wifiSsid: 'ネットワーク名 (SSID)',
    wifiPassword: 'パスワード',
    wifiEnc: '暗号化方式',
    wifiHidden: 'ステルス SSID',
    vcardName: '氏名',
    vcardPhone: '電話番号',
    vcardEmail: 'メールアドレス',
    vcardOrg: '会社・役職',
    vcardUrl: 'Web サイト',
    emailTo: '宛先メール',
    emailSubject: '件名',
    emailBody: '本文',
    phoneNum: '電話番号',
    smsBody: 'SMS 本文（任意）',
    pictureModeLabel: 'アート融合スタイル',
    picHalo: 'ハローアート',
    picHaloSub: '光輪ドット・絵画調',
    picHalftone: 'ハーフトーン',
    picHalftoneSub: '写真色連動ドット',
    picLiquidArt: 'リキッド絵画',
    picLiquidArtSub: '流体インク融合',
    picStitch: 'クロスステッチ',
    picStitchSub: '立体刺繍アート',
    picBlend: 'モザイク',
    picBlendSub: '写真色タイル',
    picLogo: '中央ロゴバッジ',
    picLogoSub: 'ロゴ・アイコン',
    picNone: 'ベクターのみ',
    picNoneSub: '鮮明な標準QR',
    galleryWallLabel: '内蔵アートギャラリー（クリックで即融合）',
    galleryWallHint: '厳選6作品内蔵 · 完全ローカル処理',
    uploadPictureTitle: '写真をアップロード、Ctrl/Cmd+V 貼り付け、または右のQRカードへドロップ',
    uploadPictureSub: 'PNG / JPG / WebP / SVG · 配色パレット自動抽出',
    uploadBtn: 'アップロード',
    removePicture: '削除',
    matchPaletteBtn: '写真の色に合わせる',
    quickBadgeLabel: '内蔵ベクター中央バッジ',
    subjectSectionLabel: '被写体保護ブラシ（顔・主役をくっきり残す）',
    subjectSectionHint:
      'QRプレビュー上をなぞって顔や主役を保護できます。読取精度もリアルタイム検証。',
    subjectPaintBtn: '被写体を塗る',
    subjectEraseBtn: '消しゴム',
    subjectCenterBtn: '中央を自動保護',
    subjectUndoBtn: '元に戻す',
    subjectClearBtn: '塗りをクリア',
    subjectModeClear: 'ドットを消去',
    subjectModeSoft: 'やさしく薄める',
    subjectBrushSize: 'ブラシサイズ',
    subjectCoverage: (pct) => `保護エリア: ${pct}%`,
    picOpacityLabel: '画像の鮮やかさ',
    picDotScaleLabel: 'ドット視認性',
    picHarmonizeLabel: '写真色連動インク（より自然な仕上がり）',
    picZoomLabel: 'ズーム',
    picBrightLabel: '明るさ',
    picSatLabel: '彩度',
    resetCropBtn: '構図リセット',
    logoSizeLabel: 'バッジサイズ',
    logoPadLabel: '余白パディング',
    logoShapeLabel: 'バッジ形状',
    shapeRounded: '角丸',
    shapeCircle: '円形',
    shapeSquare: '四角',
    logoCutoutLabel: 'ロゴ背面ドットをくり抜く',
    dotStyleLabel: 'ドットパターン（10種）',
    dotStyleArtworkHint:
      '現在のアートモードは専用ドット形状を使用します。ハーフトーン・モザイク・中央バッジ・ベクターで変更できます。',
    eyeStyleLabel: 'コーナー形状（6種）',
    fillModeLabel: 'カラーモード',
    fillSolid: '単色',
    fillLinear: '線形グラデ',
    fillRadial: '円形グラデ',
    fgColorLabel: 'メイン色',
    fgColor2Label: 'グラデ終色',
    bgColorLabel: '背景色',
    angleLabel: '角度',
    transparentBgLabel: '背景を透過する',
    transparentDisabledHint: 'ベクターのみ・中央ロゴバッジ時に利用可能',
    jpegNoAlphaHint: 'JPEGは透過非対応です（PNG / WebPをご利用ください）',
    customEyesLabel: 'コーナー色を個別指定',
    eyeOuterLabel: '外枠カラー',
    eyeInnerLabel: '中心カラー',
    ecLabel: '誤り訂正',
    marginLabel: '余白マージン',
    marginZeroWarn: '余白0は暗い背景で読み取りにくくなる場合があります',
    ecL: 'L · 7%',
    ecM: 'M · 15%',
    ecQ: 'Q · 25%',
    ecH: 'H · 30%（アート向け）',
    wifiEncOpen: 'オープン（パスワードなし）',
    quickContentLabel: 'QR リンク / 内容',
    editContentBtn: '内容を編集',
    bytesCapacity: (used, max) => `${used} / ${max} B`,
    payloadTooLong: (used, max) =>
      `データ量（${used} バイト）が現在の誤り訂正レベルの上限（${max} バイト）を超えています。`,
    lowerEcBtn: (ec) => `訂正 ${ec} に切替`,
    frameStyleLabel: 'フレーム＆バナー',
    frameTextLabel: '案内テキスト',
    frameColorLabel: 'フレーム色',
    frameTextColorLabel: '文字色',
    sceneCard: '3D カード',
    scenePhone: 'スマホ読取',
    scenePoster: '印刷カード',
    sceneChecker: '透過確認',
    demoPreviewBadge: 'サンプル',
    dropPicOverlay: 'ドロップしてQRに合成',
    toolBrushBtn: '被写体保護',
    toolBrushHint: 'QRカード上の顔や主役をなぞるとドットを避けます（Cmd/Ctrl+Z で元に戻す）',
    toolPanBtn: '構図移動',
    toolPanHint: 'QRカード上をドラッグして写真位置を調整できます',
    peekPhotoBtn: '長押しで原本',
    xrayBtn: '構造透視',
    xrayLegend: '緑=ファインダー · 橙=タイミング · 青=余白',
    testScanBtn: 'スキャン検証',
    scanVerified: 'スキャン検証 OK',
    scanWarn: '読取可 · 余白/コントラスト確認',
    scanFailed: '読取困難',
    scanChecking: 'デコード検証中…',
    contrastLabel: 'コントラスト',
    ecBudgetLabel: (ec, used, left) => `訂正 ${ec}% · 使用 ~${used}% · 余裕 +${left}%`,
    autoFixBtn: '自動修正',
    resolutionLabel: '解像度（最大 8×）',
    formatLabel: '画像形式',
    copyImageBtn: '画像をコピー',
    copiedBtn: 'コピー済!',
    exportingBtn: '書き出し中…',
    downloadRaster: (ext) => `${ext} 保存`,
    downloadSvg: 'SVG 保存',
    copySvgBtn: 'SVGコピー',
    iosTapToOpen: 'ブラウザで開く',
    toastCopiedImg: '高解像度QR画像をコピーしました',
    toastCopiedSvg: 'ベクターSVGをコピーしました',
    toastCopiedSvgRaster: '高解像度アート埋込SVGをコピーしました',
    toastCopyFail: 'クリップボード書込不可のため保存をご利用ください',
    toastExportRaster: (ext) => `高解像度 ${ext} を保存しました`,
    toastExportSvg: 'ベクターSVGを保存しました',
    toastExportSvgRaster: 'SVG（高解像度アート埋込）を保存しました',
    toastExportFail: '書き出しに失敗しました。解像度を下げるか内容をご確認ください',
    toastImageError: '画像を読み込めませんでした（PNG / JPG / WebP / SVG対応）',
    toastPictureLoaded: 'アートをQRに融合し、配色を抽出しました',
    toastPaletteMatched: 'アートの配色をQRデザインに同期しました',
    toastAutoFixed: '読取精度とコントラストを最適化しました',
    toastSurprise: '新しいギャラリーアート組み合わせを適用しました',
    toastPresetApplied: (name) => `「${name}」プリセットを適用しました`,
    quickImportQrBtn: '既存QR読込',
    quickSocialLabel: 'SNS',
    wechatDropTitle: '既存の QR 画像をドロップまたは選択',
    wechatDropSub: 'LINE · Telegram · WeChat · X · ローカル解析',
    wechatUploadBtn: 'QR を選択',
    wechatDecoding: '読み取り中…',
    wechatDecodedLabel: 'QR 内容',
    wechatDecodedPlaceholder: 'https://t.me/username または画像読込で自動入力',
    wechatScanTip:
      '元の内容を保持し高誤り訂正（H）で生成。書き出し後に対象アプリで確認してください。',
    wechatNotFound:
      '画像から QR コードを検出できませんでした。鮮明な画像または QR 部分を拡大して再試行してください。',
    toastQrImported: (kindLabel) =>
      `「${kindLabel}」を読み込みました — アートスタイルを適用できます`,
    qrKindLabels: {
      'wechat-friend': 'WeChat 友だち追加名刺',
      'wechat-group': 'WeChat グループ QR',
      'wechat-official': 'WeChat 公式アカウント',
      'wechat-pay': 'WeChat Pay QR',
      'wechat-other': 'WeChat QR',
      telegram: 'Telegram QR',
      whatsapp: 'WhatsApp QR',
      line: 'LINE QR',
      x: 'X (Twitter) QR',
      discord: 'Discord 招待 QR',
      instagram: 'Instagram QR',
      alipay: 'Alipay QR',
      xiaohongshu: 'RED (小紅書) QR',
      tiktok: 'TikTok / Douyin QR',
      generic: '既存 QR コード',
    },
    dotNames: {
      square: 'スクエア',
      rounded: '角丸',
      dots: 'ドット',
      classy: 'クラッシー',
      'classy-rounded': 'フルード',
      'extra-rounded': 'リキッド',
      diamond: 'ダイヤ',
      hearts: 'ハート',
      circuit: '回路',
      sparkle: 'スター',
    },
    eyeNames: {
      square: 'スクエア',
      rounded: '角丸',
      'extra-rounded': 'スーパー楕円',
      dot: 'サークル',
      leaf: 'リーフ',
      shield: 'シールド',
    },
    frameNames: {
      none: 'なし',
      card: 'カード',
      banner: 'バナー',
      ribbon: 'リボン',
      polaroid: 'ポラロイド',
      viewfinder: 'ファインダー',
    },
  },
}

function pickerHex(val: string, fallback: string): string {
  const clean = val.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`
  }
  return fallback
}

function formatDecodedBanner(payload: string): string {
  const qrKind = classifyQrPayload(payload)
  if (qrKind === 'wechat-friend') return 'WeChat · Add Friend'
  if (qrKind === 'wechat-group') return 'WeChat · Group QR'
  if (qrKind === 'wechat-official') return 'WeChat · Official'
  if (qrKind === 'wechat-pay') return 'WeChat Pay'
  if (payload.startsWith('WIFI:')) {
    const m = payload.match(/S:((?:\\.|[^;])+)/)
    return m ? `Wi-Fi "${m[1].replace(/\\(.)/g, '$1')}"` : 'Join Wi-Fi Network'
  }
  if (payload.startsWith('BEGIN:VCARD')) {
    const m = payload.match(/FN:([^\n]+)/)
    return m ? `Add Contact: ${m[1].trim().replace(/\\([,;\\])/g, '$1')}` : 'Add Contact Card'
  }
  if (payload.startsWith('mailto:')) return payload.replace(/^mailto:/, '').split('?')[0]
  if (payload.startsWith('tel:')) return payload.replace(/^tel:/, '')
  if (payload.startsWith('SMSTO:')) return `SMS ${payload.split(':')[1] ?? ''}`
  try {
    const u = new URL(payload)
    return u.hostname + (u.pathname !== '/' ? u.pathname.slice(0, 18) : '')
  } catch {
    return payload.slice(0, 28)
  }
}

function DotGlyph({ style }: { style: QrDotStyle }) {
  return (
    <svg viewBox="0 0 28 28" className="h-5 w-5 fill-current" aria-hidden="true">
      {style === 'square' && (
        <>
          <rect x="2" y="2" width="7" height="7" />
          <rect x="10.5" y="2" width="7" height="7" />
          <rect x="19" y="10.5" width="7" height="7" />
          <rect x="2" y="19" width="7" height="7" />
          <rect x="10.5" y="19" width="7" height="7" />
        </>
      )}
      {style === 'rounded' && (
        <>
          <rect x="2" y="2" width="7" height="7" rx="2.2" />
          <rect x="10.5" y="2" width="7" height="7" rx="2.2" />
          <rect x="19" y="10.5" width="7" height="7" rx="2.2" />
          <rect x="2" y="19" width="7" height="7" rx="2.2" />
          <rect x="10.5" y="19" width="7" height="7" rx="2.2" />
        </>
      )}
      {style === 'dots' && (
        <>
          <circle cx="5.5" cy="5.5" r="3.4" />
          <circle cx="14" cy="5.5" r="3.4" />
          <circle cx="22.5" cy="14" r="3.4" />
          <circle cx="5.5" cy="22.5" r="3.4" />
          <circle cx="14" cy="22.5" r="3.4" />
        </>
      )}
      {style === 'classy' && (
        <>
          <path d="M2,5.5 A3.5,3.5 0 0 1 5.5,2 H9 V5.5 A3.5,3.5 0 0 1 5.5,9 H2 Z" />
          <path d="M11,5.5 A3.5,3.5 0 0 1 14.5,2 H18 V5.5 A3.5,3.5 0 0 1 14.5,9 H11 Z" />
          <path d="M19,14.5 A3.5,3.5 0 0 1 22.5,11 H26 V14.5 A3.5,3.5 0 0 1 22.5,18 H19 Z" />
          <path d="M2,22.5 A3.5,3.5 0 0 1 5.5,19 H17 V22.5 A3.5,3.5 0 0 1 13.5,26 H2 Z" />
        </>
      )}
      {(style === 'classy-rounded' || style === 'extra-rounded') && (
        <>
          <rect x="2" y="2" width="16" height="7.5" rx={style === 'extra-rounded' ? 3.75 : 2.5} />
          <rect x="18.5" y="10.5" width="7.5" height="7.5" rx={style === 'extra-rounded' ? 3.75 : 2.5} />
          <rect x="2" y="18.5" width="16" height="7.5" rx={style === 'extra-rounded' ? 3.75 : 2.5} />
        </>
      )}
      {style === 'diamond' && (
        <>
          <polygon points="6,1.5 10.5,6 6,10.5 1.5,6" />
          <polygon points="15,1.5 19.5,6 15,10.5 10.5,6" />
          <polygon points="22,14 26.5,18.5 22,23 17.5,18.5" />
          <polygon points="6,18 10.5,22.5 6,27 1.5,22.5" />
        </>
      )}
      {style === 'hearts' && (
        <>
          <path d="M8.5,12.5 C4,9.5 3.5,5.5 6,4.2 C7.4,3.5 8.5,4.6 8.5,5.6 C8.5,4.6 9.6,3.5 11,4.2 C13.5,5.5 13,9.5 8.5,12.5 Z" />
          <path d="M20,16.5 C15.5,13.5 15,9.5 17.5,8.2 C18.9,7.5 20,8.6 20,9.6 C20,8.6 21.1,7.5 22.5,8.2 C25,9.5 24.5,13.5 20,16.5 Z" />
          <path d="M10.5,25 C6,22 5.5,18 8,16.7 C9.4,16 10.5,17.1 10.5,18.1 C10.5,17.1 11.6,16 13,16.7 C15.5,18 15,22 10.5,25 Z" />
        </>
      )}
      {style === 'circuit' && (
        <>
          <rect x="5" y="4.5" width="11" height="2.8" />
          <rect x="4.5" y="5" width="2.8" height="17" />
          <rect x="5" y="20.5" width="17" height="2.8" />
          <circle cx="6" cy="6" r="3.2" />
          <circle cx="17" cy="6" r="3.2" />
          <circle cx="6" cy="22" r="3.2" />
          <circle cx="22" cy="22" r="3.2" />
          <circle cx="20" cy="14" r="3" />
        </>
      )}
      {style === 'sparkle' && (
        <>
          <path d="M9,2 Q10.5,7.5 16,9 Q10.5,10.5 9,16 Q7.5,10.5 2,9 Q7.5,7.5 9,2 Z" />
          <path d="M21,12 Q22,16.5 26.5,17.5 Q22,18.5 21,23 Q20,18.5 15.5,17.5 Q20,16.5 21,12 Z" />
          <path d="M8,18 Q9,21 12,22 Q9,23 8,26 Q7,23 4,22 Q7,21 8,18 Z" />
        </>
      )}
    </svg>
  )
}

function EyeGlyph({ style }: { style: QrEyeStyle }) {
  const outerRx =
    style === 'square'
      ? 0
      : style === 'rounded'
        ? 4
        : style === 'extra-rounded'
          ? 7
          : style === 'dot'
            ? 12
            : 5
  const innerRx =
    style === 'square' ? 0 : style === 'rounded' ? 2 : style === 'dot' || style === 'extra-rounded' ? 5 : 3
  return (
    <svg viewBox="0 0 28 28" className="h-5 w-5" aria-hidden="true">
      {style === 'leaf' ? (
        <>
          <path
            d="M4,11 A7,7 0 0 1 11,4 H24 V17 A7,7 0 0 1 17,24 H4 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
          <rect x="10" y="10" width="8" height="8" rx="3" fill="currentColor" />
        </>
      ) : style === 'shield' ? (
        <>
          <path
            d="M4,5.5 Q4,4 5.5,4 H18 A6,6 0 0 1 24,10 V18 A6,6 0 0 1 18,24 H10 A6,6 0 0 1 4,18 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
          <rect x="10" y="10" width="8" height="8" rx="2.5" fill="currentColor" />
        </>
      ) : (
        <>
          <rect
            x="3.5"
            y="3.5"
            width="21"
            height="21"
            rx={outerRx}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
          <rect x="9.5" y="9.5" width="9" height="9" rx={innerRx} fill="currentColor" />
        </>
      )}
    </svg>
  )
}

export function QrCodeTool() {
  const { locale } = useI18n()
  const t = useLocalizedCopy(COPY)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const qrImportInputRef = useRef<HTMLInputElement | null>(null)
  const tiltCardRef = useRef<HTMLDivElement | null>(null)
  const pictureRef = useRef<LoadedImage | null>(null)
  const configRef = useRef<QrDesignConfig>(DEFAULT_QR_CONFIG)
  const scanRunIdRef = useRef(0)
  const picRunIdRef = useRef(0)
  const qrImportRunIdRef = useRef(0)
  const surpriseIdxRef = useRef(1)
  const panStartRef = useRef<{
    clientX: number
    clientY: number
    panX: number
    panY: number
    zoom: number
    moved: boolean
  } | null>(null)
  const isBrushingRef = useRef(false)
  const toastTimerRef = useRef<number | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const beamTimerRef = useRef<number | null>(null)

  const [studioTab, setStudioTab] = useState<StudioTab>('picture')
  const [payloadTab, setPayloadTab] = useState<QrPayloadTab>('url')
  const [stageScene, setStageScene] = useState<StageScene>('card')
  const [stageTool, setStageTool] = useState<StageTool>('tilt')
  const [config, setConfig] = useState<QrDesignConfig>(DEFAULT_QR_CONFIG)
  const [activePresetId, setActivePresetId] = useState<string>('qurio-halo-wave')
  configRef.current = config

  // Structured payload inputs (start empty with placeholders)
  const [urlInput, setUrlInput] = useState('')
  const [wechatInput, setWechatInput] = useState('')
  const wechatInputRef = useRef<HTMLInputElement | null>(null)
  const [isDecodingImportQr, setIsDecodingImportQr] = useState(false)
  const [qrImportError, setQrImportError] = useState<string | null>(null)
  const [isDropOverImportQr, setIsDropOverImportQr] = useState(false)
  const [textInput, setTextInput] = useState('')
  const [wifiSsid, setWifiSsid] = useState('')
  const [wifiPassword, setWifiPassword] = useState('')
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA')
  const [wifiHidden, setWifiHidden] = useState(false)
  const [vcardName, setVcardName] = useState('')
  const [vcardPhone, setVcardPhone] = useState('')
  const [vcardEmail, setVcardEmail] = useState('')
  const [vcardOrg, setVcardOrg] = useState('')
  const [vcardUrl, setVcardUrl] = useState('')
  const [emailTo, setEmailTo] = useState('')
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [phoneNum, setPhoneNum] = useState('')
  const [smsBody, setSmsBody] = useState('')

  // Picture / Gallery / Subject Protection Mask state
  const [picture, setPicture] = useState<LoadedImage | null>(null)
  const [pictureDataUrl, setPictureDataUrl] = useState<string | null>(null)
  const [photoPalette, setPhotoPalette] = useState<ExtractedPhotoPalette | null>(null)
  const [activeGalleryArt, setActiveGalleryArt] = useState<GalleryArtId | null>('ukiyoe-wave')
  const [activeQuickBadge, setActiveQuickBadge] = useState<QuickBadgeId | null>(null)
  const [isDropOverCard, setIsDropOverCard] = useState(false)

  const [subjectMask, setSubjectMask] = useState<Float32Array>(() => createSubjectMask())
  const [subjectUndoStack, setSubjectUndoStack] = useState<Float32Array[]>([])
  const [brushRadius, setBrushRadius] = useState<number>(0.13)
  const [brushErase, setBrushErase] = useState<boolean>(false)
  const [brushCursor, setBrushCursor] = useState<{ xPct: number; yPct: number } | null>(null)

  // Interactive Stage Modes
  const [peekingPhoto, setPeekingPhoto] = useState(false)
  const [showXRay, setShowXRay] = useState(false)

  // Live Verification & Choreography
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle')
  const [isScanBeamActive, setIsScanBeamActive] = useState(false)
  const [beamKey, setBeamKey] = useState(0)
  const [renderPopKey, setRenderPopKey] = useState(0)
  const [exportRes, setExportRes] = useState<ExportResolution>(2048)
  const [rasterFormat, setRasterFormat] = useState<RasterFormat>('image/png')
  const [webpSupported, setWebpSupported] = useState(true)
  const [isExporting, setIsExporting] = useState(false)
  const [copiedKey, setCopiedKey] = useState<'img' | 'svg' | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)

  const replacePicture = useCallback((next: LoadedImage | null) => {
    const prev = pictureRef.current
    if (prev && prev !== next) {
      revokeLoadedImage(prev)
    }
    pictureRef.current = next
    setPicture(next)
  }, [])

  useEffect(() => {
    void detectWebpSupport().then((supported) => {
      setWebpSupported(supported)
      if (!supported) {
        setRasterFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
  }, [])

  useEffect(() => {
    return () => {
      picRunIdRef.current++
      scanRunIdRef.current++
      qrImportRunIdRef.current++
      revokeLoadedImage(pictureRef.current)
      pictureRef.current = null
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      if (beamTimerRef.current !== null) window.clearTimeout(beamTimerRef.current)
    }
  }, [])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const triggerScanBeam = useCallback(() => {
    setBeamKey((k) => k + 1)
    setIsScanBeamActive(true)
    if (beamTimerRef.current !== null) window.clearTimeout(beamTimerRef.current)
    beamTimerRef.current = window.setTimeout(() => setIsScanBeamActive(false), 740)
  }, [])

  const userPayload = useMemo(
    () =>
      composeStructuredPayload(payloadTab, {
        url: urlInput,
        wechat: wechatInput,
        text: textInput,
        wifiSsid,
        wifiPassword,
        wifiEnc,
        wifiHidden,
        vcardName,
        vcardPhone,
        vcardEmail,
        vcardOrg,
        vcardUrl,
        emailTo,
        emailSubject,
        emailBody,
        phoneNum,
        smsBody,
      }),
    [
      emailBody,
      emailSubject,
      emailTo,
      payloadTab,
      phoneNum,
      smsBody,
      textInput,
      urlInput,
      vcardEmail,
      vcardName,
      vcardOrg,
      vcardPhone,
      vcardUrl,
      wechatInput,
      wifiEnc,
      wifiHidden,
      wifiPassword,
      wifiSsid,
    ],
  )

  const detectedWechatKind = useMemo(
    () => (wechatInput.trim() ? classifyQrPayload(wechatInput) : null),
    [wechatInput],
  )

  const isDemoPayload = userPayload.length === 0
  const effectivePayload = isDemoPayload ? DEMO_PAYLOAD_DEFAULT : userPayload
  const subjectCoveragePct = useMemo(() => computeSubjectCoveragePct(subjectMask), [subjectMask])

  const safety = useMemo(
    () => computeQrSafetyMetrics(effectivePayload, config, Boolean(picture), subjectMask),
    [config, effectivePayload, picture, subjectMask],
  )

  const isFullArtworkMode = Boolean(
    picture &&
      (config.pictureMode === 'halo' ||
        config.pictureMode === 'halftone' ||
        config.pictureMode === 'liquid-art' ||
        config.pictureMode === 'cross-stitch' ||
        config.pictureMode === 'blend'),
  )

  // Keep JPEG disabled when exporting transparent vector/logo QR codes
  useEffect(() => {
    if (config.transparentBg && !isFullArtworkMode && rasterFormat === 'image/jpeg') {
      setRasterFormat('image/png')
    }
  }, [config.transparentBg, isFullArtworkMode, rasterFormat])

  const updateConfig = useCallback((patch: Partial<QrDesignConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }))
  }, [])

  const pushSubjectUndo = useCallback((snapshot: Float32Array) => {
    setSubjectUndoStack((prev) => [...prev.slice(-19), new Float32Array(snapshot)])
  }, [])

  const handleUndoSubject = useCallback(() => {
    setSubjectUndoStack((prev) => {
      if (prev.length === 0) return prev
      const last = prev[prev.length - 1]
      setSubjectMask(last)
      return prev.slice(0, -1)
    })
  }, [])

  // Keyboard shortcut: Cmd/Ctrl+Z to undo subject brush strokes while Brush tool is active
  useEffect(() => {
    if (stageTool !== 'brush') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (subjectUndoStack.length > 0) {
          e.preventDefault()
          handleUndoSubject()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndoSubject, stageTool, subjectUndoStack.length])

  const ingestLoadedImage = useCallback(
    (
      loaded: LoadedImage,
      autoMode: QrPictureMode | undefined,
      galleryTag: GalleryArtId | null,
      badgeTag: QuickBadgeId | null,
      initialSubject?: { cx: number; cy: number; r: number },
      silent = false,
    ) => {
      const maxSide = 640
      const scale = Math.min(1, maxSide / Math.max(loaded.width, loaded.height, 1))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(loaded.width * scale))
      c.height = Math.max(1, Math.round(loaded.height * scale))
      let dataUrl: string | null = null
      try {
        c.getContext('2d')?.drawImage(loaded.element, 0, 0, c.width, c.height)
        // Use PNG for badges/transparent-capable files so SVG Center Badge never gets black alpha fills
        const preferPng =
          Boolean(badgeTag) ||
          loaded.type === 'image/png' ||
          loaded.type === 'image/svg+xml' ||
          loaded.type === 'image/webp' ||
          loaded.type === 'image/gif'
        dataUrl = preferPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9)
      } catch {
        dataUrl = null
      }
      const extracted = extractPaletteFromImage(loaded.element)

      replacePicture(loaded)
      setPictureDataUrl(dataUrl)
      setPhotoPalette(extracted)
      setActiveGalleryArt(galleryTag)
      setActiveQuickBadge(badgeTag)
      setSubjectUndoStack([])
      setSubjectMask(
        initialSubject
          ? createPresetSubjectMask(initialSubject.cx, initialSubject.cy, initialSubject.r)
          : createSubjectMask(),
      )
      setConfig((prev) => ({
        ...prev,
        errorLevel: 'H',
        pictureZoom: 1,
        picturePanX: 0,
        picturePanY: 0,
        pictureMode: autoMode ?? (prev.pictureMode === 'none' ? 'halo' : prev.pictureMode),
      }))
      setRenderPopKey((k) => k + 1)
      if (!silent) showToast(t.toastPictureLoaded)
    },
    [replacePicture, showToast, t.toastPictureLoaded],
  )

  const loadPictureFile = useCallback(
    async (
      file: File,
      autoMode?: QrPictureMode,
      galleryTag: GalleryArtId | null = null,
      badgeTag: QuickBadgeId | null = null,
      silent = false,
    ) => {
      const myRun = ++picRunIdRef.current
      try {
        const loaded = await loadImageFromFile(file)
        if (picRunIdRef.current !== myRun) {
          revokeLoadedImage(loaded)
          return
        }
        ingestLoadedImage(loaded, autoMode, galleryTag, badgeTag, undefined, silent)
      } catch {
        if (picRunIdRef.current === myRun && !silent) {
          showToast(t.toastImageError)
        }
      }
    },
    [ingestLoadedImage, showToast, t.toastImageError],
  )

  const importQrImageFile = useCallback(
    async (file: File) => {
      const myRun = ++qrImportRunIdRef.current
      setIsDecodingImportQr(true)
      setQrImportError(null)
      let loaded: LoadedImage | null = null
      try {
        loaded = await loadImageFromFile(file)
        if (qrImportRunIdRef.current !== myRun) return
        const decoded = await decodeQrFromImageElement(
          loaded.element,
          loaded.width,
          loaded.height,
        )
        if (qrImportRunIdRef.current !== myRun) return
        if (!decoded) {
          setQrImportError(t.wechatNotFound)
          showToast(t.wechatNotFound)
          return
        }
        const kind = classifyQrPayload(decoded)
        setPayloadTab('wechat')
        setWechatInput(decoded)
        setConfig((prev) => ({ ...prev, errorLevel: 'H' }))
        triggerScanBeam()
        showToast(t.toastQrImported(t.qrKindLabels[kind]))
      } catch {
        if (qrImportRunIdRef.current === myRun) {
          setQrImportError(t.toastImageError)
          showToast(t.toastImageError)
        }
      } finally {
        revokeLoadedImage(loaded)
        if (qrImportRunIdRef.current === myRun) {
          setIsDecodingImportQr(false)
        }
      }
    },
    [showToast, t, triggerScanBeam],
  )

  // Global Cmd/Ctrl+V image paste support (decodes QR when on WeChat/Import QR tab; otherwise loads artwork)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            if (studioTab === 'content' && payloadTab === 'wechat') {
              void importQrImageFile(file)
            } else {
              const mode =
                configRef.current.pictureMode === 'none'
                  ? 'halo'
                  : configRef.current.pictureMode
              void loadPictureFile(file, mode)
            }
            return
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [importQrImageFile, loadPictureFile, payloadTab, studioTab])

  const loadGalleryArtwork = useCallback(
    async (artId: GalleryArtId, forcedMode?: QrPictureMode, silent = false) => {
      const art = QR_GALLERY_ARTWORKS.find((a) => a.id === artId)
      if (!art) return
      const myRun = ++picRunIdRef.current
      try {
        const resp = await fetch(art.url)
        if (!resp.ok) {
          if (picRunIdRef.current === myRun && !silent) showToast(t.toastImageError)
          return
        }
        const blob = await resp.blob()
        if (picRunIdRef.current !== myRun) return
        const file = new File([blob], `${art.id}.jpg`, { type: blob.type || 'image/jpeg' })
        const loaded = await loadImageFromFile(file)
        if (picRunIdRef.current !== myRun) {
          revokeLoadedImage(loaded)
          return
        }
        const curMode = configRef.current.pictureMode
        const nextMode =
          forcedMode ?? (curMode === 'none' || curMode === 'logo' ? art.recommendedMode : curMode)
        ingestLoadedImage(loaded, nextMode, art.id, null, art.defaultSubject, silent)
      } catch {
        if (picRunIdRef.current === myRun && !silent) showToast(t.toastImageError)
      }
    },
    [ingestLoadedImage, showToast, t.toastImageError],
  )

  // Auto-load the iconic Great Wave gallery artwork on initial launch for an instant "WOW" hero,
  // unless an image file was just relayed to QR Studio (e.g. dropped onto the homepage card).
  useEffect(() => {
    const pending = peekPendingFileRelay('qr-code')
    const hasPendingImage = pending?.files.some(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico)$/i.test(f.name),
    )
    if (hasPendingImage) return
    void loadGalleryArtwork('ukiyoe-wave', 'halo', true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Accept relayed image files (e.g. dropped on homepage QR Studio card or Omni Desk)
  useRelayedFiles('qr-code', (files) => {
    const imgFile = files.find(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico)$/i.test(f.name),
    )
    if (!imgFile) return
    setStudioTab('picture')
    const mode = configRef.current.pictureMode === 'none' ? 'halo' : configRef.current.pictureMode
    void loadPictureFile(imgFile, mode)
  })

  // Accept relayed URLs or text (e.g. from Omni Desk or dropped text file)
  useRelayedText('qr-code', (text) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setStudioTab('content')
    if (/^https?:\/\//i.test(trimmed)) {
      setPayloadTab('url')
      setUrlInput(trimmed)
    } else {
      setPayloadTab('text')
      setTextInput(trimmed)
    }
  })

  const handleLoadQuickBadge = useCallback(
    async (badgeId: QuickBadgeId, colorA?: string, colorB?: string) => {
      const myRun = ++picRunIdRef.current
      try {
        const cur = configRef.current
        const file = await generateQuickBadgeFile(
          badgeId,
          colorA ?? cur.fgColor,
          colorB ?? (cur.gradientType !== 'none' ? cur.fgColor2 : cur.fgColor),
        )
        if (picRunIdRef.current !== myRun) return
        const loaded = await loadImageFromFile(file)
        if (picRunIdRef.current !== myRun) {
          revokeLoadedImage(loaded)
          return
        }
        ingestLoadedImage(loaded, 'logo', null, badgeId, undefined, true)
      } catch {
        if (picRunIdRef.current === myRun) showToast(t.toastImageError)
      }
    },
    [ingestLoadedImage, showToast, t.toastImageError],
  )

  const handleRemovePicture = useCallback(() => {
    picRunIdRef.current++
    replacePicture(null)
    setPictureDataUrl(null)
    setPhotoPalette(null)
    setActiveGalleryArt(null)
    setActiveQuickBadge(null)
    setSubjectUndoStack([])
    setSubjectMask(createSubjectMask())
    setStageTool('tilt')
    setBrushCursor(null)
    setConfig((prev) => ({ ...prev, pictureMode: 'none' }))
  }, [replacePicture])

  const applyPhotoPalette = () => {
    if (!photoPalette) return
    setConfig((prev) => ({
      ...prev,
      fgColor: photoPalette.primary,
      fgColor2: photoPalette.secondary,
      gradientType: 'linear',
      bgColor: photoPalette.lightBg,
      transparentBg: false,
      customEyeColors: true,
      eyeOuterColor: photoPalette.primary,
      eyeInnerColor: photoPalette.accent,
      frameColor: photoPalette.primary,
    }))
    setRenderPopKey((k) => k + 1)
    showToast(t.toastPaletteMatched)
  }

  const applyPreset = useCallback(
    async (preset: QrStylePreset) => {
      setActivePresetId(preset.id)
      setRenderPopKey((k) => k + 1)
      setConfig((prev) => ({ ...prev, ...preset.patch }))
      if (preset.galleryArt) {
        await loadGalleryArtwork(preset.galleryArt, preset.patch.pictureMode ?? 'halo', true)
      } else if (preset.quickBadge) {
        await handleLoadQuickBadge(
          preset.quickBadge,
          preset.patch.fgColor ?? preset.swatchA,
          preset.patch.eyeInnerColor ?? preset.swatchB,
        )
      } else {
        // Cancel any in-flight gallery/badge fetch so pure-vector presets are never overwritten!
        picRunIdRef.current++
        setStageTool('tilt')
        setBrushCursor(null)
      }
      showToast(t.toastPresetApplied(preset.name[locale]))
    },
    [handleLoadQuickBadge, loadGalleryArtwork, locale, showToast, t],
  )

  const handleSurpriseMe = async () => {
    const idx = surpriseIdxRef.current % SURPRISE_COMBOS.length
    surpriseIdxRef.current++
    const combo = SURPRISE_COMBOS[idx]
    setActivePresetId('')
    setConfig((prev) => ({ ...prev, ...combo.patch }))
    if (combo.galleryArt) {
      await loadGalleryArtwork(combo.galleryArt, combo.patch.pictureMode ?? 'halo', true)
    } else {
      picRunIdRef.current++
    }
    triggerScanBeam()
    showToast(t.toastSurprise)
  }

  // Real `jsQR` Live Pixel Scannability Verifier
  const verifyCanvasScannability = useCallback(
    async (expectedPayload: string, showBeam: boolean) => {
      const myScan = ++scanRunIdRef.current
      if (showBeam) triggerScanBeam()
      if (safety.overflow) {
        setScanStatus('failed')
        return
      }
      setScanStatus('scanning')

      try {
        const { default: jsQR } = await import('jsqr')
        if (scanRunIdRef.current !== myScan) return

        const probe = document.createElement('canvas')
        renderStyledQrToCanvas(expectedPayload, config, picture?.element ?? null, probe, 560, {
          showXRay: false,
          subjectMask,
          showSubjectBrushOverlay: false,
        })

        const w = probe.width
        const h = probe.height
        // Avoid masking margin=0 quiet-zone issues with fake wide padding
        const camPad = config.margin === 0 ? 4 : 24
        const flat = document.createElement('canvas')
        flat.width = w + camPad * 2
        flat.height = h + camPad * 2
        const fCtx = flat.getContext('2d', { willReadFrequently: true })
        if (!fCtx) {
          if (scanRunIdRef.current === myScan) setScanStatus('failed')
          return
        }
        fCtx.fillStyle = config.transparentBg ? '#FFFFFF' : sanitizeHexColor(config.bgColor, '#FFFFFF')
        fCtx.fillRect(0, 0, flat.width, flat.height)
        fCtx.drawImage(probe, camPad, camPad)

        const imgData = fCtx.getImageData(0, 0, flat.width, flat.height)
        const decoded = jsQR(imgData.data, flat.width, flat.height, {
          inversionAttempts: 'attemptBoth',
        })
        if (scanRunIdRef.current !== myScan) return

        if (decoded && decoded.data === expectedPayload) {
          setScanStatus(safety.contrastLevel === 'low' || config.margin === 0 ? 'warn' : 'verified')
        } else {
          setScanStatus('failed')
        }
      } catch {
        if (scanRunIdRef.current === myScan) {
          setScanStatus('failed')
        }
      }
    },
    [config, picture, safety.contrastLevel, safety.overflow, subjectMask, triggerScanBeam],
  )

  // Preview Canvas Render (fast visual update, including X-Ray / Brush tint overlay)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    try {
      renderStyledQrToCanvas(effectivePayload, config, picture?.element ?? null, canvas, 780, {
        showXRay,
        subjectMask,
        showSubjectBrushOverlay: stageTool === 'brush',
      })
      setRenderError(null)
    } catch {
      scanRunIdRef.current++
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
      setRenderError(t.payloadTooLong(safety.byteLength, safety.maxBytes))
      setScanStatus('failed')
    }
  }, [config, effectivePayload, picture, safety.byteLength, safety.maxBytes, showXRay, stageTool, subjectMask, t])

  // Debounced `jsQR` Verification (decoupled from UI-only toggles like X-Ray or Brush hover!)
  useEffect(() => {
    if (safety.overflow) {
      scanRunIdRef.current++
      setScanStatus('failed')
      return
    }
    const timer = window.setTimeout(() => {
      void verifyCanvasScannability(effectivePayload, false)
    }, 240)
    return () => window.clearTimeout(timer)
  }, [config, effectivePayload, picture, safety.overflow, subjectMask, verifyCanvasScannability])

  const suggestedLowerEc = useMemo<QrErrorLevel | null>(() => {
    if (!safety.overflow) return null
    const order: readonly QrErrorLevel[] = ['Q', 'M', 'L']
    const idx = order.indexOf(config.errorLevel)
    const candidates = idx >= 0 ? order.slice(idx + 1) : order
    return (
      candidates.find((lv) => {
        try {
          buildQrMatrix(effectivePayload, lv)
          return true
        } catch {
          return false
        }
      }) ?? null
    )
  }, [config.errorLevel, effectivePayload, safety.overflow])

  const handleAutoFixScan = () => {
    if (safety.overflow) {
      if (suggestedLowerEc) {
        updateConfig({ errorLevel: suggestedLowerEc })
        setRenderPopKey((k) => k + 1)
        triggerScanBeam()
        showToast(t.toastAutoFixed)
      }
      return
    }
    const needsContrastFix = safety.contrastLevel !== 'good' || scanStatus === 'failed'
    setConfig((prev) => ({
      ...prev,
      errorLevel: 'H',
      margin: Math.max(2, prev.margin),
      pictureDotScale:
        prev.pictureMode === 'halo' || prev.pictureMode === 'halftone'
          ? Math.max(0.52, prev.pictureDotScale)
          : prev.pictureDotScale,
      subjectProtectMode: subjectCoveragePct > 18 ? 'soft' : prev.subjectProtectMode,
      logoSizeRatio: prev.pictureMode === 'logo' ? Math.min(0.22, prev.logoSizeRatio) : prev.logoSizeRatio,
      fgColor: needsContrastFix ? '#0F172A' : prev.fgColor,
      fgColor2: needsContrastFix ? '#1E3A8A' : prev.fgColor2,
      eyeOuterColor: needsContrastFix && prev.customEyeColors ? '#0F172A' : prev.eyeOuterColor,
      eyeInnerColor: needsContrastFix && prev.customEyeColors ? '#1E3A8A' : prev.eyeInnerColor,
      bgColor: needsContrastFix && !prev.transparentBg ? '#FFFFFF' : prev.bgColor,
    }))
    setRenderPopKey((k) => k + 1)
    triggerScanBeam()
    showToast(t.toastAutoFixed)
  }

  // Maps client pointer coordinates into the inner QR matrix space (0..1, 0..1) for Subject Brush!
  const paintSubjectAtPointer = useCallback(
    (clientX: number, clientY: number) => {
      const card = tiltCardRef.current
      if (!card) return
      const rect = card.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      const geo = getFrameGeometry(780, config.frameStyle)
      const canvasX = ((clientX - rect.left) / rect.width) * geo.canvasW
      const canvasY = ((clientY - rect.top) / rect.height) * geo.canvasH
      const totalMods = safety.matrixSize + config.margin * 2
      const cell = geo.qrBox / totalMods
      const innerOriginX = geo.qrX + config.margin * cell
      const innerOriginY = geo.qrY + config.margin * cell
      const innerSize = safety.matrixSize * cell

      const normX = (canvasX - innerOriginX) / Math.max(1, innerSize)
      const normY = (canvasY - innerOriginY) / Math.max(1, innerSize)
      if (normX < -0.1 || normX > 1.1 || normY < -0.1 || normY > 1.1) return

      setSubjectMask((prev) => paintSubjectBrush(prev, normX, normY, brushRadius, brushErase))
    },
    [brushErase, brushRadius, config.frameStyle, config.margin, safety.matrixSize],
  )

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!picture || config.pictureMode === 'none') return
    if (stageTool === 'brush') {
      e.currentTarget.setPointerCapture(e.pointerId)
      isBrushingRef.current = true
      pushSubjectUndo(subjectMask)
      paintSubjectAtPointer(e.clientX, e.clientY)
      return
    }
    if (stageTool === 'pan') {
      e.currentTarget.setPointerCapture(e.pointerId)
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: config.picturePanX,
        panY: config.picturePanY,
        zoom: config.pictureZoom,
        moved: false,
      }
    }
  }

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = tiltCardRef.current
    if (stageTool === 'brush' && el) {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setBrushCursor({
          xPct: ((e.clientX - rect.left) / rect.width) * 100,
          yPct: ((e.clientY - rect.top) / rect.height) * 100,
        })
      }
      if (isBrushingRef.current) {
        paintSubjectAtPointer(e.clientX, e.clientY)
      }
      return
    }
    if (stageTool === 'pan' && panStartRef.current) {
      const start = panStartRef.current
      const dist = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY)
      if (!start.moved && dist < 3) return
      start.moved = true
      const rect = el?.getBoundingClientRect()
      const span = Math.max(120, rect?.width ?? 280)
      const dx = ((e.clientX - start.clientX) / span) * 2.2
      const dy = ((e.clientY - start.clientY) / span) * 2.2
      updateConfig({
        pictureZoom: Math.max(1.15, start.zoom),
        picturePanX: Math.max(-1, Math.min(1, start.panX + dx)),
        picturePanY: Math.max(-1, Math.min(1, start.panY + dy)),
      })
      return
    }

    if (stageScene !== 'card' || stageTool !== 'tilt' || !el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = (e.clientX - rect.left) / rect.width
    const ny = (e.clientY - rect.top) / rect.height
    const rx = ((0.5 - ny) * 11).toFixed(2)
    const ry = ((nx - 0.5) * 11).toFixed(2)
    el.style.setProperty('--pt-qr-rx', `${rx}deg`)
    el.style.setProperty('--pt-qr-ry', `${ry}deg`)
    el.style.setProperty('--pt-qr-mx', `${(nx * 100).toFixed(1)}%`)
    el.style.setProperty('--pt-qr-my', `${(ny * 100).toFixed(1)}%`)
    el.style.setProperty('--pt-qr-sheen', '1')
  }

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    panStartRef.current = null
    isBrushingRef.current = false
  }

  const handleStagePointerLeave = () => {
    setBrushCursor(null)
    // Never abort active pointer-captured brush strokes or photo pan drags on leave!
    if (isBrushingRef.current || panStartRef.current) return
    const el = tiltCardRef.current
    if (!el) return
    el.style.setProperty('--pt-qr-rx', '0deg')
    el.style.setProperty('--pt-qr-ry', '0deg')
    el.style.setProperty('--pt-qr-sheen', '0')
  }

  const handleCardDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setIsDropOverCard(true)
  }

  const handleCardDragLeave = () => setIsDropOverCard(false)

  const handleCardDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDropOverCard(false)
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) {
      void loadPictureFile(file, config.pictureMode === 'none' ? 'halo' : config.pictureMode)
    } else if (file) {
      showToast(t.toastImageError)
    }
  }

  // Clean Full-Res Export: strictly pure QR square (frameStyle: 'none', zero outer border/text/overlays!)
  const exportConfig = useMemo<QrDesignConfig>(
    () => ({ ...config, frameStyle: 'none', frameText: '' }),
    [config],
  )

  const buildCleanRasterBlob = useCallback(
    async (mime: RasterFormat): Promise<Blob> => {
      const offscreen = document.createElement('canvas')
      renderStyledQrToCanvas(
        effectivePayload,
        exportConfig,
        picture?.element ?? null,
        offscreen,
        exportRes,
        {
          showXRay: false,
          subjectMask,
          showSubjectBrushOverlay: false,
        },
      )
      return canvasToBlob(offscreen, mime, mime === 'image/png' ? 1 : 0.94)
    },
    [effectivePayload, exportConfig, exportRes, picture, subjectMask],
  )

  const handleDownloadRaster = async () => {
    if (isExporting || safety.overflow || renderError) return
    setIsExporting(true)
    try {
      const safeFormat =
        rasterFormat === 'image/webp' && !webpSupported
          ? 'image/png'
          : rasterFormat === 'image/jpeg' && exportConfig.transparentBg && !isFullArtworkMode
            ? 'image/png'
            : rasterFormat
      const blob = await buildCleanRasterBlob(safeFormat)
      const actualMime = (blob.type || safeFormat) as RasterFormat
      const meta = FORMAT_META[actualMime] ?? FORMAT_META['image/png']
      downloadBlob(blob, `panetool-qr-${exportRes}px.${meta.ext}`)
      showToast(t.toastExportRaster(meta.label))
    } catch {
      showToast(t.toastExportFail)
    } finally {
      setIsExporting(false)
    }
  }

  const buildCurrentSvg = useCallback((): { svg: string; isRasterEmbedded: boolean } => {
    let fallbackDataUrl: string | null = null
    let logoSvgDataUrl = pictureDataUrl
    const artPx = Math.min(exportRes, 1600)
    const isArtworkEmbed = Boolean(
      picture &&
        (exportConfig.pictureMode === 'halo' ||
          exportConfig.pictureMode === 'halftone' ||
          exportConfig.pictureMode === 'liquid-art' ||
          exportConfig.pictureMode === 'cross-stitch' ||
          exportConfig.pictureMode === 'blend'),
    )
    if (picture && isArtworkEmbed) {
      const hi = document.createElement('canvas')
      renderStyledQrToCanvas(
        effectivePayload,
        exportConfig,
        picture.element,
        hi,
        artPx,
        { showXRay: false, subjectMask, showSubjectBrushOverlay: false },
      )
      fallbackDataUrl = hi.toDataURL('image/png')
    } else if (picture && exportConfig.pictureMode === 'logo') {
      // Preserve PNG/SVG alpha transparency AND exact zoom/pan crop inside Center Badge SVG exports
      logoSvgDataUrl =
        buildFramedLogoDataUrl(
          picture.element,
          exportConfig.pictureZoom,
          exportConfig.picturePanX,
          exportConfig.picturePanY,
          512,
        ) ?? pictureDataUrl
    }
    return {
      svg: buildQrSvgMarkup(
        effectivePayload,
        exportConfig,
        logoSvgDataUrl,
        fallbackDataUrl,
        isArtworkEmbed ? artPx : undefined,
      ),
      isRasterEmbedded: isArtworkEmbed,
    }
  }, [effectivePayload, exportConfig, exportRes, picture, pictureDataUrl, subjectMask])

  const handleDownloadSvg = () => {
    if (isExporting || safety.overflow || renderError) return
    try {
      const { svg, isRasterEmbedded } = buildCurrentSvg()
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
      downloadBlob(blob, 'panetool-qr.svg')
      showToast(isRasterEmbedded ? t.toastExportSvgRaster : t.toastExportSvg)
    } catch {
      showToast(t.toastExportFail)
    }
  }

  const handleCopyImage = () => {
    if (isExporting || safety.overflow || renderError) return
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      showToast(t.toastCopyFail)
      return
    }
    try {
      const blobPromise = buildCleanRasterBlob('image/png')
      const item = new ClipboardItem({ 'image/png': blobPromise })
      void navigator.clipboard
        .write([item])
        .then(() => {
          setCopiedKey('img')
          showToast(t.toastCopiedImg)
          if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
          copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2000)
        })
        .catch(() => showToast(t.toastCopyFail))
    } catch {
      showToast(t.toastCopyFail)
    }
  }

  const handleCopySvg = async () => {
    if (isExporting || safety.overflow || renderError) return
    try {
      const { svg, isRasterEmbedded } = buildCurrentSvg()
      await navigator.clipboard.writeText(svg)
      setCopiedKey('svg')
      showToast(isRasterEmbedded ? t.toastCopiedSvgRaster : t.toastCopiedSvg)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2000)
    } catch {
      showToast(t.toastCopyFail)
    }
  }

  const handleResetAll = () => {
    picRunIdRef.current++
    setConfig(DEFAULT_QR_CONFIG)
    setActivePresetId('qurio-halo-wave')
    setShowXRay(false)
    setStageTool('tilt')
    setBrushCursor(null)
    setSubjectUndoStack([])
    setSubjectMask(createSubjectMask())
    setRenderError(null)
    replacePicture(null)
    setPictureDataUrl(null)
    setPhotoPalette(null)
    setActiveGalleryArt(null)
    setActiveQuickBadge(null)
    void loadGalleryArtwork('ukiyoe-wave', 'halo', true)
  }

  const DOT_STYLES: readonly QrDotStyle[] = [
    'square',
    'rounded',
    'dots',
    'classy',
    'classy-rounded',
    'extra-rounded',
    'diamond',
    'hearts',
    'circuit',
    'sparkle',
  ]
  const EYE_STYLES: readonly QrEyeStyle[] = [
    'square',
    'rounded',
    'extra-rounded',
    'dot',
    'leaf',
    'shield',
  ]
  const QUICK_BADGES: ReadonlyArray<{ id: QuickBadgeId; icon: typeof Wifi }> = [
    { id: 'wifi', icon: Wifi },
    { id: 'link', icon: Link2 },
    { id: 'heart', icon: Heart },
    { id: 'star', icon: Star },
    { id: 'coffee', icon: Coffee },
    { id: 'shop', icon: ShoppingBag },
    { id: 'music', icon: Music },
    { id: 'mail', icon: Mail },
    { id: 'phone', icon: Phone },
    { id: 'pin', icon: MapPin },
    { id: 'sparkle', icon: Sparkles },
    { id: 'shield', icon: Shield },
  ]

  const hasActivePicture = Boolean(picture && config.pictureMode !== 'none')
  const supportsSubjectBrush = Boolean(
    picture &&
      (config.pictureMode === 'halo' ||
        config.pictureMode === 'halftone' ||
        config.pictureMode === 'liquid-art' ||
        config.pictureMode === 'cross-stitch' ||
        config.pictureMode === 'blend'),
  )
  const isExportBlocked = isExporting || safety.overflow || Boolean(renderError)
  const dotStyleOverriddenByArt = Boolean(
    picture &&
      (config.pictureMode === 'halo' ||
        config.pictureMode === 'liquid-art' ||
        config.pictureMode === 'cross-stitch'),
  )
  const peekOriginX = `${((1 - config.picturePanX) * 50).toFixed(1)}%`
  const peekOriginY = `${((1 - config.picturePanY) * 50).toFixed(1)}%`
  const rasterLabel = FORMAT_META[rasterFormat]?.label ?? 'PNG'

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void loadPictureFile(f)
        }}
      />
      <input
        ref={qrImportInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void importQrImageFile(f)
        }}
      />

      {/* Top Curated QR Art Presets + Surprise Me Ribbon */}
      <div className="pt-panel rounded-2xl px-4 py-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--pt-ink-soft)] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span>{t.presetsEyebrow}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ToolButton variant="secondary" size="sm" onClick={() => void handleSurpriseMe()}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{t.surpriseBtn}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={handleResetAll}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.resetBtn}</span>
            </ToolButton>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {QR_STYLE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id
            const art = preset.galleryArt
              ? QR_GALLERY_ARTWORKS.find((a) => a.id === preset.galleryArt)
              : undefined
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void applyPreset(preset)}
                className={cn(
                  'pt-qr-swatch-btn flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1.5 text-xs font-semibold',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)] shadow-sm'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/70 text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                )}
              >
                {art ? (
                  <img
                    src={art.url}
                    alt={preset.name[locale]}
                    className="h-5 w-5 rounded-full border border-black/15 object-cover"
                  />
                ) : (
                  <span
                    className="h-5 w-5 rounded-full border border-black/15 shadow-inner"
                    style={{
                      background: `linear-gradient(135deg, ${preset.swatchA}, ${preset.swatchB})`,
                    }}
                  />
                )}
                <span>{preset.name[locale]}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main 2-Column Interactive Studio */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(350px,0.88fr)] lg:items-start">
        {/* LEFT: Always-Visible Quick Content Bar + 3-Tab Designer Console */}
        <div className="pt-panel overflow-hidden rounded-2xl">
          {/* Quick Content / Link Bar (supports direct QR image drop or 1-click import) */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDropOverImportQr(true)
            }}
            onDragLeave={() => setIsDropOverImportQr(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDropOverImportQr(false)
              const f = e.dataTransfer.files?.[0]
              if (f) void importQrImageFile(f)
            }}
            className={cn(
              'border-b border-[var(--pt-border)] px-4 py-3 transition-colors sm:px-5',
              isDropOverImportQr
                ? 'bg-[var(--pt-accent-soft)]'
                : 'bg-[var(--pt-surface)]',
            )}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <span className="truncate text-xs font-bold text-[var(--pt-ink)]">
                  {t.quickContentLabel}
                </span>
                {payloadTab === 'wechat' && detectedWechatKind && (
                  <ToolBadge
                    tone={detectedWechatKind === 'generic' ? 'neutral' : 'success'}
                  >
                    {t.qrKindLabels[detectedWechatKind]}
                  </ToolBadge>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={cn(
                    'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold',
                    safety.overflow
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      : !safety.overflow && safety.version >= 32
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                  )}
                >
                  {t.bytesCapacity(safety.byteLength, safety.maxBytes)}
                </span>
                {safety.overflow && suggestedLowerEc && (
                  <button
                    type="button"
                    onClick={() => updateConfig({ errorLevel: suggestedLowerEc })}
                    className="rounded-full bg-[var(--pt-accent)] px-2 py-0.5 text-[10px] font-bold text-[var(--pt-accent-ink,#fff)] hover:opacity-90"
                  >
                    {t.lowerEcBtn(suggestedLowerEc)}
                  </button>
                )}
              </div>
            </div>

            {payloadTab === 'url' ? (
              <div className="flex items-center gap-2">
                <ToolInput
                  size="sm"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={t.urlPlaceholder}
                  className="min-w-0 flex-1 text-base sm:text-xs"
                />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  disabled={isDecodingImportQr}
                  onClick={() => qrImportInputRef.current?.click()}
                  className="shrink-0"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>{isDecodingImportQr ? t.wechatDecoding : t.quickImportQrBtn}</span>
                </ToolButton>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 px-3 py-1.5">
                <span className="truncate font-mono text-xs text-[var(--pt-ink-soft)]">
                  {isDemoPayload ? DEMO_PAYLOAD_DEFAULT : formatDecodedBanner(effectivePayload)}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={isDecodingImportQr}
                    onClick={() => qrImportInputRef.current?.click()}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{t.quickImportQrBtn}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setStudioTab('content')}
                  >
                    <span>{t.editContentBtn}</span>
                  </ToolButton>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-1.5">
            {(
              [
                ['picture', t.tabPicture, ImageIcon],
                ['content', t.tabContent, Link2],
                ['style', t.tabStyle, Palette],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStudioTab(id)}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all',
                  studioTab === id
                    ? 'bg-[var(--pt-surface)] text-[var(--pt-ink)] shadow-sm'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5">
            {/* ============================================================
                TAB 1: ART GALLERY, PICTURE MODES & SUBJECT BRUSH (Hero Tab!)
                ============================================================ */}
            {studioTab === 'picture' && (
              <div className="space-y-4">
                {/* Visual 6-Artwork Built-In Gallery Wall */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pt-label">{t.galleryWallLabel}</span>
                    <span className="text-[11px] text-[var(--pt-ink-muted)]">
                      {t.galleryWallHint}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {QR_GALLERY_ARTWORKS.map((art) => {
                      const active = activeGalleryArt === art.id
                      return (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => void loadGalleryArtwork(art.id)}
                          className={cn(
                            'pt-qr-swatch-btn group relative overflow-hidden rounded-xl border text-left',
                            active
                              ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]'
                              : 'border-[var(--pt-border)] hover:border-[var(--pt-border-strong)]',
                          )}
                        >
                          <div className="aspect-square w-full overflow-hidden bg-slate-900/10">
                            <img
                              src={art.url}
                              alt={art.name[locale]}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-108"
                            />
                          </div>
                          <div className="bg-[var(--pt-surface)] px-1.5 py-1">
                            <div className="truncate text-[10px] font-bold text-[var(--pt-ink)]">
                              {art.name[locale]}
                            </div>
                            <div className="truncate text-[9px] text-[var(--pt-ink-muted)]">
                              {art.tag[locale]}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Upload Custom Photo + Auto-Extracted Palette Bar */}
                <div className="space-y-2.5 rounded-xl border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/45 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {picture ? (
                        <img
                          src={picture.url}
                          alt="Current QR artwork"
                          className="h-11 w-11 shrink-0 rounded-lg border border-[var(--pt-border)] object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]">
                          <Upload className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                          {picture ? picture.name : t.uploadPictureTitle}
                        </div>
                        <div className="text-[11px] text-[var(--pt-ink-muted)]">
                          {t.uploadPictureSub}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{t.uploadBtn}</span>
                      </ToolButton>
                      {picture && (
                        <ToolButton variant="ghost" size="sm" onClick={handleRemovePicture}>
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t.removePicture}</span>
                        </ToolButton>
                      )}
                    </div>
                  </div>

                  {photoPalette && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5">
                      <div className="flex items-center gap-1.5">
                        {[photoPalette.primary, photoPalette.secondary, photoPalette.accent].map(
                          (hex, i) => (
                            <span
                              key={`${hex}-${i}`}
                              style={{ backgroundColor: hex }}
                              className="h-5 w-5 rounded-full border border-white/60 shadow-sm"
                              title={hex}
                            />
                          ),
                        )}
                      </div>
                      <ToolButton variant="primary" size="sm" onClick={applyPhotoPalette}>
                        <Pipette className="h-3.5 w-3.5" />
                        <span>{t.matchPaletteBtn}</span>
                      </ToolButton>
                    </div>
                  )}
                </div>

                {/* 7 Artistic QR Styles (Qurio Halo / Liquid Art / Halftone / Cross-Stitch / Mosaic / Logo / Vector) */}
                <ToolField label={t.pictureModeLabel}>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {(
                      [
                        ['halo', t.picHalo, t.picHaloSub],
                        ['halftone', t.picHalftone, t.picHalftoneSub],
                        ['liquid-art', t.picLiquidArt, t.picLiquidArtSub],
                        ['cross-stitch', t.picStitch, t.picStitchSub],
                        ['blend', t.picBlend, t.picBlendSub],
                        ['logo', t.picLogo, t.picLogoSub],
                        ['none', t.picNone, t.picNoneSub],
                      ] as const
                    ).map(([mode, title, sub]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          if (mode !== 'none' && !picture) {
                            void loadGalleryArtwork('ukiyoe-wave', mode)
                          } else {
                            updateConfig({
                              pictureMode: mode,
                              errorLevel: mode !== 'none' ? 'H' : config.errorLevel,
                            })
                          }
                        }}
                        className={cn(
                          'pt-qr-swatch-btn flex flex-col items-start rounded-xl border px-3 py-2 text-left',
                          config.pictureMode === mode
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                        )}
                      >
                        <span className="text-xs font-bold">{title}</span>
                        <span className="mt-0.5 text-[10px] opacity-75">{sub}</span>
                      </button>
                    ))}
                  </div>
                </ToolField>

                {/* Qurio Signature Subject Protection Brush Panel */}
                {supportsSubjectBrush && (
                  <div className="space-y-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                        <Brush className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                        <span>{t.subjectSectionLabel}</span>
                      </div>
                      <ToolBadge tone={subjectCoveragePct > 22 ? 'danger' : 'accent'}>
                        {t.subjectCoverage(subjectCoveragePct)}
                      </ToolBadge>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                      {t.subjectSectionHint}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolButton
                        variant={stageTool === 'brush' && !brushErase ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => {
                          setStageTool('brush')
                          setBrushErase(false)
                        }}
                      >
                        <Brush className="h-3.5 w-3.5" />
                        <span>{t.subjectPaintBtn}</span>
                      </ToolButton>
                      <ToolButton
                        variant={stageTool === 'brush' && brushErase ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => {
                          setStageTool('brush')
                          setBrushErase(true)
                        }}
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>{t.subjectEraseBtn}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          pushSubjectUndo(subjectMask)
                          setSubjectMask(createPresetSubjectMask(0.5, 0.48, 0.21))
                          setRenderPopKey((k) => k + 1)
                        }}
                      >
                        <Focus className="h-3.5 w-3.5" />
                        <span>{t.subjectCenterBtn}</span>
                      </ToolButton>
                      {subjectUndoStack.length > 0 && (
                        <ToolButton variant="ghost" size="sm" onClick={handleUndoSubject}>
                          <Undo2 className="h-3.5 w-3.5" />
                          <span>{t.subjectUndoBtn}</span>
                        </ToolButton>
                      )}
                      {subjectCoveragePct > 0 && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            pushSubjectUndo(subjectMask)
                            setSubjectMask((prev) => clearSubjectMask(prev))
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t.subjectClearBtn}</span>
                        </ToolButton>
                      )}
                    </div>

                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            ['clear', t.subjectModeClear],
                            ['soft', t.subjectModeSoft],
                          ] as const
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              updateConfig({ subjectProtectMode: mode as SubjectProtectMode })
                            }
                            className={cn(
                              'flex-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all',
                              config.subjectProtectMode === mode
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                                : 'border-[var(--pt-border)] text-[var(--pt-ink-soft)]',
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--pt-ink-muted)]">
                        <span className="shrink-0">{t.subjectBrushSize}</span>
                        <input
                          type="range"
                          min={6}
                          max={24}
                          value={Math.round(brushRadius * 100)}
                          onChange={(e) => setBrushRadius(Number(e.target.value) / 100)}
                          className="flex-1 accent-[var(--pt-accent)]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 12 Built-In Vector Center Badges */}
                <ToolField label={t.quickBadgeLabel}>
                  <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                    {QUICK_BADGES.map(({ id, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => void handleLoadQuickBadge(id)}
                        title={id}
                        className={cn(
                          'pt-qr-swatch-btn flex aspect-square items-center justify-center rounded-xl border',
                          activeQuickBadge === id
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)] shadow-sm'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                </ToolField>

                {/* Photo Framing & Tuning Controls */}
                {hasActivePicture && (
                  <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ToolField label={`${t.picZoomLabel}: ${config.pictureZoom.toFixed(2)}×`}>
                        <input
                          type="range"
                          min={100}
                          max={260}
                          value={Math.round(config.pictureZoom * 100)}
                          onChange={(e) =>
                            updateConfig({ pictureZoom: Number(e.target.value) / 100 })
                          }
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                      {config.pictureMode !== 'logo' && (
                        <ToolField
                          label={`${t.picOpacityLabel}: ${Math.round(config.pictureOpacity * 100)}%`}
                        >
                          <input
                            type="range"
                            min={40}
                            max={100}
                            value={Math.round(config.pictureOpacity * 100)}
                            onChange={(e) =>
                              updateConfig({ pictureOpacity: Number(e.target.value) / 100 })
                            }
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>
                      )}
                    </div>

                    {(config.pictureMode === 'halo' || config.pictureMode === 'halftone') && (
                      <div className="space-y-2.5">
                        <ToolField
                          label={`${t.picDotScaleLabel}: ${Math.round(config.pictureDotScale * 100)}%`}
                        >
                          <input
                            type="range"
                            min={32}
                            max={66}
                            value={Math.round(config.pictureDotScale * 100)}
                            onChange={(e) =>
                              updateConfig({ pictureDotScale: Number(e.target.value) / 100 })
                            }
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>
                        <ToolToggle
                          checked={config.pictureHarmonize}
                          onChange={(v) => updateConfig({ pictureHarmonize: v })}
                          label={t.picHarmonizeLabel}
                        />
                      </div>
                    )}

                    {config.pictureMode !== 'logo' && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <ToolField
                          label={`${t.picBrightLabel}: ${Math.round(config.pictureBrightness * 100)}%`}
                        >
                          <input
                            type="range"
                            min={70}
                            max={135}
                            value={Math.round(config.pictureBrightness * 100)}
                            onChange={(e) =>
                              updateConfig({ pictureBrightness: Number(e.target.value) / 100 })
                            }
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>
                        <ToolField
                          label={`${t.picSatLabel}: ${Math.round(config.pictureSaturation * 100)}%`}
                        >
                          <input
                            type="range"
                            min={50}
                            max={160}
                            value={Math.round(config.pictureSaturation * 100)}
                            onChange={(e) =>
                              updateConfig({ pictureSaturation: Number(e.target.value) / 100 })
                            }
                            className="w-full accent-[var(--pt-accent)]"
                          />
                        </ToolField>
                      </div>
                    )}

                    {config.pictureMode === 'logo' && (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <ToolField
                            label={`${t.logoSizeLabel}: ${Math.round(config.logoSizeRatio * 100)}%`}
                          >
                            <input
                              type="range"
                              min={14}
                              max={30}
                              value={Math.round(config.logoSizeRatio * 100)}
                              onChange={(e) =>
                                updateConfig({ logoSizeRatio: Number(e.target.value) / 100 })
                              }
                              className="w-full accent-[var(--pt-accent)]"
                            />
                          </ToolField>
                          <ToolField label={`${t.logoPadLabel}: ${config.logoPadding}`}>
                            <input
                              type="range"
                              min={0}
                              max={18}
                              value={config.logoPadding}
                              onChange={(e) => updateConfig({ logoPadding: Number(e.target.value) })}
                              className="w-full accent-[var(--pt-accent)]"
                            />
                          </ToolField>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {(
                              [
                                ['rounded', t.shapeRounded],
                                ['circle', t.shapeCircle],
                                ['square', t.shapeSquare],
                              ] as const
                            ).map(([s, label]) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => updateConfig({ logoShape: s as QrLogoShape })}
                                className={cn(
                                  'rounded-full border px-3 py-1 text-xs font-semibold',
                                  config.logoShape === s
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                                    : 'border-[var(--pt-border)] text-[var(--pt-ink-soft)]',
                                )}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <ToolToggle
                            checked={config.logoCutout}
                            onChange={(v) => updateConfig({ logoCutout: v })}
                            label={t.logoCutoutLabel}
                          />
                        </div>
                      </div>
                    )}

                    {(config.pictureZoom !== 1 ||
                      config.picturePanX !== 0 ||
                      config.picturePanY !== 0) && (
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          updateConfig({ pictureZoom: 1, picturePanX: 0, picturePanY: 0 })
                        }
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{t.resetCropBtn}</span>
                      </ToolButton>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ============================================================
                TAB 2: CONTENT PAYLOAD BUILDER
                ============================================================ */}
            {studioTab === 'content' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['url', t.payloadUrl, Link2],
                      ['wechat', t.payloadWechat, MessageCircle],
                      ['text', t.payloadText, Type],
                      ['wifi', t.payloadWifi, Wifi],
                      ['vcard', t.payloadVcard, UserRound],
                      ['email', t.payloadEmail, Mail],
                      ['phone', t.payloadPhone, Phone],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPayloadTab(id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all',
                        payloadTab === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/70 text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {payloadTab === 'url' && (
                  <ToolField label={t.urlLabel}>
                    <ToolInput
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder={t.urlPlaceholder}
                      className="text-base sm:text-sm"
                    />
                  </ToolField>
                )}

                {payloadTab === 'wechat' && (
                  <div className="space-y-3">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault()
                        setIsDropOverImportQr(true)
                      }}
                      onDragLeave={() => setIsDropOverImportQr(false)}
                      onDrop={(e) => {
                        e.preventDefault()
                        setIsDropOverImportQr(false)
                        const f = e.dataTransfer.files?.[0]
                        if (f) void importQrImageFile(f)
                      }}
                      className={cn(
                        'flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed p-3.5 transition-colors sm:flex-row sm:items-center',
                        isDropOverImportQr
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/60',
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pt-accent)]" />
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-semibold text-[var(--pt-ink)]">
                            {isDecodingImportQr ? t.wechatDecoding : t.wechatDropTitle}
                          </div>
                          <div className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                            {t.wechatDropSub}
                          </div>
                        </div>
                      </div>
                      <ToolButton
                        variant="primary"
                        size="sm"
                        disabled={isDecodingImportQr}
                        onClick={() => qrImportInputRef.current?.click()}
                        className="shrink-0"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{t.wechatUploadBtn}</span>
                      </ToolButton>
                    </div>

                    {qrImportError && (
                      <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{qrImportError}</span>
                      </div>
                    )}

                    <ToolField
                      label={t.wechatDecodedLabel}
                      actions={
                        detectedWechatKind ? (
                          <ToolBadge
                            tone={
                              detectedWechatKind === 'generic' ? 'neutral' : 'success'
                            }
                          >
                            {t.qrKindLabels[detectedWechatKind]}
                          </ToolBadge>
                        ) : null
                      }
                    >
                      <ToolInput
                        ref={wechatInputRef}
                        value={wechatInput}
                        onChange={(e) => {
                          setWechatInput(e.target.value)
                          if (qrImportError) setQrImportError(null)
                        }}
                        placeholder={t.wechatDecodedPlaceholder}
                        spellCheck={false}
                        className="font-mono text-base sm:text-xs"
                      />
                    </ToolField>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[var(--pt-ink-muted)]">
                        {t.quickSocialLabel}
                      </span>
                      {(
                        [
                          { label: 'Telegram', prefix: 'https://t.me/' },
                          { label: 'WhatsApp', prefix: 'https://wa.me/' },
                          { label: 'X', prefix: 'https://x.com/' },
                          { label: 'Instagram', prefix: 'https://instagram.com/' },
                          { label: 'LINE', prefix: 'https://line.me/ti/p/' },
                        ] as const
                      ).map(({ label, prefix }) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            const raw = wechatInput.trim()
                            const bareHandle =
                              raw && !/^https?:\/\//i.test(raw) && !raw.includes('://')
                                ? raw.replace(/^@+/, '')
                                : ''
                            setWechatInput(`${prefix}${bareHandle}`)
                            setConfig((prev) => ({ ...prev, errorLevel: 'H' }))
                            if (qrImportError) setQrImportError(null)
                            window.requestAnimationFrame(() => {
                              const input = wechatInputRef.current
                              if (!input) return
                              input.focus()
                              const end = input.value.length
                              input.setSelectionRange(end, end)
                            })
                          }}
                          className="rounded-full border border-[var(--pt-border)] px-2 py-0.5 text-[11px] text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <p className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                      {t.wechatScanTip}
                    </p>
                  </div>
                )}

                {payloadTab === 'text' && (
                  <ToolField label={t.textLabel}>
                    <ToolTextarea
                      rows={4}
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={t.textPlaceholder}
                      className="text-base sm:text-sm"
                    />
                  </ToolField>
                )}

                {payloadTab === 'wifi' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToolField label={t.wifiSsid}>
                      <ToolInput
                        size="sm"
                        value={wifiSsid}
                        onChange={(e) => setWifiSsid(e.target.value)}
                        placeholder="Studio-5G"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <ToolField label={t.wifiPassword}>
                      <ToolInput
                        size="sm"
                        disabled={wifiEnc === 'nopass'}
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        placeholder={wifiEnc === 'nopass' ? t.wifiEncOpen : '••••••••'}
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <ToolField label={t.wifiEnc}>
                      <ToolSelect
                        size="sm"
                        value={wifiEnc}
                        onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                        className="w-auto max-w-full"
                      >
                        <option value="WPA">WPA / WPA2 / WPA3</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">{t.wifiEncOpen}</option>
                      </ToolSelect>
                    </ToolField>
                    <div className="flex items-end pb-1.5">
                      <ToolToggle
                        checked={wifiHidden}
                        onChange={setWifiHidden}
                        label={t.wifiHidden}
                      />
                    </div>
                  </div>
                )}

                {payloadTab === 'vcard' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToolField label={t.vcardName}>
                      <ToolInput
                        size="sm"
                        value={vcardName}
                        onChange={(e) => setVcardName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <ToolField label={t.vcardOrg}>
                      <ToolInput
                        size="sm"
                        value={vcardOrg}
                        onChange={(e) => setVcardOrg(e.target.value)}
                        placeholder="Design Studio"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <ToolField label={t.vcardPhone}>
                      <ToolInput
                        size="sm"
                        value={vcardPhone}
                        onChange={(e) => setVcardPhone(e.target.value)}
                        placeholder="+1 415 555 0199"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <ToolField label={t.vcardEmail}>
                      <ToolInput
                        size="sm"
                        value={vcardEmail}
                        onChange={(e) => setVcardEmail(e.target.value)}
                        placeholder="alex@studio.io"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <div className="sm:col-span-2">
                      <ToolField label={t.vcardUrl}>
                        <ToolInput
                          size="sm"
                          value={vcardUrl}
                          onChange={(e) => setVcardUrl(e.target.value)}
                          placeholder="https://studio.io"
                          className="text-base sm:text-xs"
                        />
                      </ToolField>
                    </div>
                  </div>
                )}

                {payloadTab === 'email' && (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ToolField label={t.emailTo}>
                        <ToolInput
                          size="sm"
                          type="email"
                          value={emailTo}
                          onChange={(e) => setEmailTo(e.target.value)}
                          placeholder="hello@example.com"
                          className="text-base sm:text-xs"
                        />
                      </ToolField>
                      <ToolField label={t.emailSubject}>
                        <ToolInput
                          size="sm"
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          placeholder="Quick Inquiry"
                          className="text-base sm:text-xs"
                        />
                      </ToolField>
                    </div>
                    <ToolField label={t.emailBody}>
                      <ToolTextarea
                        rows={3}
                        value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)}
                        placeholder="Hi there…"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                  </div>
                )}

                {payloadTab === 'phone' && (
                  <div className="space-y-3">
                    <ToolField label={t.phoneNum}>
                      <ToolInput
                        size="sm"
                        type="tel"
                        value={phoneNum}
                        onChange={(e) => setPhoneNum(e.target.value)}
                        placeholder="+86 138 0013 8000"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                    <ToolField label={t.smsBody}>
                      <ToolInput
                        size="sm"
                        value={smsBody}
                        onChange={(e) => setSmsBody(e.target.value)}
                        placeholder="Leave empty for direct call"
                        className="text-base sm:text-xs"
                      />
                    </ToolField>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs text-[var(--pt-ink-soft)]">
                    <Wand2 className="h-4 w-4 text-[var(--pt-accent)]" />
                    <span>{t.uploadPictureTitle}</span>
                  </div>
                  <ToolButton variant="secondary" size="sm" onClick={() => setStudioTab('picture')}>
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>{t.tabPicture}</span>
                  </ToolButton>
                </div>
              </div>
            )}

            {/* ============================================================
                TAB 3: SHAPES, EYES & COLORS
                ============================================================ */}
            {studioTab === 'style' && (
              <div className="space-y-4">
                <ToolField label={t.dotStyleLabel}>
                  {dotStyleOverriddenByArt && (
                    <p className="mb-1.5 text-[11px] text-[var(--pt-ink-muted)]">
                      {t.dotStyleArtworkHint}
                    </p>
                  )}
                  <div
                    className={cn(
                      'grid grid-cols-2 gap-1.5 sm:grid-cols-5',
                      dotStyleOverriddenByArt && 'opacity-55',
                    )}
                  >
                    {DOT_STYLES.map((ds) => (
                      <button
                        key={ds}
                        type="button"
                        onClick={() => updateConfig({ dotStyle: ds })}
                        className={cn(
                          'pt-qr-swatch-btn flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold',
                          config.dotStyle === ds
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        <DotGlyph style={ds} />
                        <span className="truncate">{t.dotNames[ds]}</span>
                      </button>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={t.eyeStyleLabel}>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {EYE_STYLES.map((es) => (
                      <button
                        key={es}
                        type="button"
                        onClick={() => updateConfig({ eyeStyle: es })}
                        className={cn(
                          'pt-qr-swatch-btn flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold',
                          config.eyeStyle === es
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        <EyeGlyph style={es} />
                        <span className="truncate">{t.eyeNames[es]}</span>
                      </button>
                    ))}
                  </div>
                </ToolField>

                <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pt-label">{t.fillModeLabel}</span>
                    <div className="inline-flex rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                      {(
                        [
                          ['none', t.fillSolid],
                          ['linear', t.fillLinear],
                          ['radial', t.fillRadial],
                        ] as const
                      ).map(([gt, label]) => (
                        <button
                          key={gt}
                          type="button"
                          onClick={() => updateConfig({ gradientType: gt as QrGradientType })}
                          className={cn(
                            'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all',
                            config.gradientType === gt
                              ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                              : 'text-[var(--pt-ink-soft)]',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <ToolField label={t.fgColorLabel}>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={pickerHex(config.fgColor, '#0F172A')}
                          onChange={(e) => updateConfig({ fgColor: e.target.value })}
                          className="h-8 w-9 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)]"
                        />
                        <ToolInput
                          size="sm"
                          value={config.fgColor}
                          onChange={(e) => updateConfig({ fgColor: e.target.value })}
                          className="font-mono text-base sm:text-xs"
                        />
                      </div>
                    </ToolField>

                    {config.gradientType !== 'none' && (
                      <ToolField label={t.fgColor2Label}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={pickerHex(config.fgColor2, '#2563EB')}
                            onChange={(e) => updateConfig({ fgColor2: e.target.value })}
                            className="h-8 w-9 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)]"
                          />
                          <ToolInput
                            size="sm"
                            value={config.fgColor2}
                            onChange={(e) => updateConfig({ fgColor2: e.target.value })}
                            className="font-mono text-base sm:text-xs"
                          />
                        </div>
                      </ToolField>
                    )}

                    <ToolField label={t.bgColorLabel}>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          disabled={config.transparentBg && !isFullArtworkMode}
                          value={pickerHex(config.bgColor, '#FFFFFF')}
                          onChange={(e) => updateConfig({ bgColor: e.target.value })}
                          className="h-8 w-9 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)] disabled:opacity-40"
                        />
                        <ToolInput
                          size="sm"
                          disabled={config.transparentBg && !isFullArtworkMode}
                          value={config.bgColor}
                          onChange={(e) => updateConfig({ bgColor: e.target.value })}
                          className="font-mono text-base sm:text-xs"
                        />
                      </div>
                    </ToolField>
                  </div>

                  {config.gradientType === 'linear' && (
                    <ToolField label={`${t.angleLabel}: ${config.gradientAngle}°`}>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={config.gradientAngle}
                        onChange={(e) => updateConfig({ gradientAngle: Number(e.target.value) })}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  <div className="flex flex-wrap items-center gap-4">
                    <div
                      className={cn(isFullArtworkMode && 'opacity-55')}
                      title={isFullArtworkMode ? t.transparentDisabledHint : undefined}
                    >
                      <ToolToggle
                        checked={isFullArtworkMode ? false : config.transparentBg}
                        onChange={(v) => {
                          if (!isFullArtworkMode) updateConfig({ transparentBg: v })
                        }}
                        label={
                          isFullArtworkMode
                            ? `${t.transparentBgLabel} (${t.transparentDisabledHint})`
                            : t.transparentBgLabel
                        }
                      />
                    </div>
                    <ToolToggle
                      checked={config.customEyeColors}
                      onChange={(v) => updateConfig({ customEyeColors: v })}
                      label={t.customEyesLabel}
                    />
                  </div>

                  {config.customEyeColors && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ToolField label={t.eyeOuterLabel}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={pickerHex(config.eyeOuterColor, '#0F172A')}
                            onChange={(e) => updateConfig({ eyeOuterColor: e.target.value })}
                            className="h-8 w-9 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)]"
                          />
                          <ToolInput
                            size="sm"
                            value={config.eyeOuterColor}
                            onChange={(e) => updateConfig({ eyeOuterColor: e.target.value })}
                            className="font-mono text-base sm:text-xs"
                          />
                        </div>
                      </ToolField>
                      <ToolField label={t.eyeInnerLabel}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={pickerHex(config.eyeInnerColor, '#2563EB')}
                            onChange={(e) => updateConfig({ eyeInnerColor: e.target.value })}
                            className="h-8 w-9 shrink-0 cursor-pointer rounded-lg border border-[var(--pt-border)]"
                          />
                          <ToolInput
                            size="sm"
                            value={config.eyeInnerColor}
                            onChange={(e) => updateConfig({ eyeInnerColor: e.target.value })}
                            className="font-mono text-base sm:text-xs"
                          />
                        </div>
                      </ToolField>
                    </div>
                  )}

                  <div className="grid gap-3 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2">
                    <ToolField label={t.ecLabel}>
                      <ToolSelect
                        size="sm"
                        value={config.errorLevel}
                        onChange={(e) =>
                          updateConfig({ errorLevel: e.target.value as QrErrorLevel })
                        }
                        className="w-auto max-w-full"
                      >
                        <option value="L">{t.ecL}</option>
                        <option value="M">{t.ecM}</option>
                        <option value="Q">{t.ecQ}</option>
                        <option value="H">{t.ecH}</option>
                      </ToolSelect>
                    </ToolField>
                    <ToolField label={`${t.marginLabel}: ${config.margin}`}>
                      <input
                        type="range"
                        min={0}
                        max={4}
                        value={config.margin}
                        onChange={(e) => updateConfig({ margin: Number(e.target.value) })}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                      {config.margin === 0 && (
                        <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                          {t.marginZeroWarn}
                        </p>
                      )}
                    </ToolField>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Sticky Multi-Scene Interactive Stage + Subject Brush + Live Scannability + Export */}
        <div className="space-y-4 lg:sticky lg:top-4">
          <ToolPanel
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                {isDemoPayload && <ToolBadge tone="neutral">{t.demoPreviewBadge}</ToolBadge>}
                <button
                  type="button"
                  onClick={() => setShowXRay((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all',
                    showXRay
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  <Layers className="h-3 w-3" />
                  <span>{t.xrayBtn}</span>
                </button>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => void verifyCanvasScannability(effectivePayload, true)}
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  <span>{t.testScanBtn}</span>
                </ToolButton>
              </div>
            }
          >
            {/* 4-Scene Mockup Switcher + Interactive Stage Tool Pills */}
            <div className="mb-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5 sm:rounded-full">
                  {(
                    [
                      ['card', t.sceneCard, Sparkles],
                      ['phone', t.scenePhone, Smartphone],
                      ['poster', t.scenePoster, Frame],
                      ['checker', t.sceneChecker, Grid2x2],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStageScene(id)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all',
                        stageScene === id
                          ? 'bg-[var(--pt-surface)] text-[var(--pt-ink)] shadow-sm'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {hasActivePicture && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {supportsSubjectBrush && (
                    <button
                      type="button"
                      onClick={() =>
                        setStageTool((cur) => (cur === 'brush' ? 'tilt' : 'brush'))
                      }
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all',
                        stageTool === 'brush'
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)] shadow-sm'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Brush className="h-3 w-3" />
                      <span>{t.toolBrushBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setStageTool((cur) => (cur === 'pan' ? 'tilt' : 'pan'))}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all',
                      stageTool === 'pan'
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)] shadow-sm'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <Move className="h-3 w-3" />
                    <span>{t.toolPanBtn}</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setPeekingPhoto(true)}
                    onPointerUp={() => setPeekingPhoto(false)}
                    onPointerLeave={() => setPeekingPhoto(false)}
                    onPointerCancel={() => setPeekingPhoto(false)}
                    className={cn(
                      'inline-flex select-none items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                      peekingPhoto
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <Eye className="h-3 w-3" />
                    <span>{t.peekPhotoBtn}</span>
                  </button>
                </div>
              )}

              {stageTool === 'brush' && supportsSubjectBrush && (
                <div className="text-[11px] font-medium text-[var(--pt-accent)]">
                  🖌️ {t.toolBrushHint}
                </div>
              )}
              {stageTool === 'pan' && hasActivePicture && (
                <div className="text-[11px] font-medium text-[var(--pt-accent)]">
                  ✋ {t.toolPanHint}
                </div>
              )}
            </div>

            {/* Interactive Multi-Scene Stage */}
            <div
              onDragOver={handleCardDragOver}
              onDragLeave={handleCardDragLeave}
              onDrop={handleCardDrop}
              className={cn(
                'relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border p-5 transition-all',
                stageScene === 'checker' || (config.transparentBg && !isFullArtworkMode)
                  ? 'border-[var(--pt-border)] bg-[repeating-conic-gradient(#d4d4d8_0%_25%,#f4f4f5_0%_50%)] bg-[length:16px_16px]'
                  : stageScene === 'phone'
                    ? 'border-slate-800 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 py-7'
                    : stageScene === 'poster'
                      ? 'border-stone-300 bg-gradient-to-br from-[#F3EFE6] via-[#EAE3D2] to-[#DDD5C3] py-7 dark:border-stone-700 dark:from-[#26231F] dark:via-[#1E1B18] dark:to-[#171512]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/75',
                isDropOverCard && 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]',
              )}
            >
              {stageScene === 'phone' && scanStatus === 'verified' && (
                <div
                  key={effectivePayload}
                  className="pt-qr-ios-banner mb-3 flex max-w-[270px] items-center gap-2 rounded-full bg-amber-300 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg"
                >
                  <ScanLine className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{formatDecodedBanner(effectivePayload)}</span>
                </div>
              )}

              <div
                ref={tiltCardRef}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                onPointerCancel={handleStagePointerUp}
                onPointerLeave={handleStagePointerLeave}
                className={cn(
                  'relative w-full max-w-[292px] overflow-hidden rounded-2xl',
                  (stageTool === 'brush' || stageTool === 'pan') && 'touch-none',
                  stageScene === 'card' && stageTool === 'tilt' && 'pt-qr-stage-tilt shadow-xl',
                  stageScene === 'poster' &&
                    stageTool === 'tilt' &&
                    'pt-qr-poster-shadow -rotate-1 transition-transform hover:rotate-0',
                  stageScene === 'phone' && 'shadow-2xl ring-1 ring-white/15',
                  stageTool === 'brush' && 'cursor-none ring-2 ring-[var(--pt-accent)]',
                  stageTool === 'pan' && 'cursor-grab active:cursor-grabbing ring-2 ring-[var(--pt-accent)]',
                )}
              >
                <div key={renderPopKey} className="pt-qr-pop relative">
                  <canvas ref={canvasRef} className="block h-auto w-full" />
                </div>

                {peekingPhoto && picture && (
                  <img
                    src={picture.url}
                    alt="Original artwork"
                    draggable={false}
                    style={{
                      objectPosition: `${peekOriginX} ${peekOriginY}`,
                      transformOrigin: `${peekOriginX} ${peekOriginY}`,
                      transform: `scale(${config.pictureZoom})`,
                    }}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                )}

                {stageTool === 'brush' && supportsSubjectBrush && brushCursor && (
                  <div
                    aria-hidden="true"
                    style={{
                      left: `${brushCursor.xPct}%`,
                      top: `${brushCursor.yPct}%`,
                      width: `${(brushRadius * 200).toFixed(1)}%`,
                      height: `${(brushRadius * 200).toFixed(1)}%`,
                    }}
                    className={cn(
                      'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm',
                      brushErase
                        ? 'border-sky-400 bg-sky-400/15'
                        : 'border-rose-500 bg-rose-500/15',
                    )}
                  />
                )}

                {stageScene === 'card' && stageTool === 'tilt' && (
                  <div className="pt-qr-stage-sheen pointer-events-none absolute inset-0" />
                )}

                {stageScene === 'phone' && (
                  <div className="pt-qr-reticle pointer-events-none absolute inset-3">
                    <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-lg border-t-[3px] border-l-[3px] border-amber-300" />
                    <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-lg border-t-[3px] border-r-[3px] border-amber-300" />
                    <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-lg border-b-[3px] border-l-[3px] border-amber-300" />
                    <span className="absolute right-0 bottom-0 h-6 w-6 rounded-br-lg border-r-[3px] border-b-[3px] border-amber-300" />
                  </div>
                )}

                {isScanBeamActive && <div key={beamKey} className="pt-qr-scan-beam" />}
              </div>

              {stageScene === 'phone' && (
                <div className="mt-3 text-[11px] font-medium text-slate-400">
                  {t.iosTapToOpen} · V{safety.version} ({safety.matrixSize}×{safety.matrixSize})
                </div>
              )}

              {showXRay && (
                <div className="mt-2.5 rounded-full bg-black/75 px-3 py-1 text-[10px] font-medium text-white backdrop-blur-xs">
                  {t.xrayLegend}
                </div>
              )}

              {isDropOverCard && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-[var(--pt-accent)]/90 text-sm font-bold text-[var(--pt-accent-ink,#fff)] backdrop-blur-xs">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5" />
                    <span>{t.dropPicOverlay}</span>
                  </div>
                </div>
              )}

              {renderError && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-center text-xs font-medium text-rose-500">
                  <span>{renderError}</span>
                  {suggestedLowerEc && (
                    <button
                      type="button"
                      onClick={() => updateConfig({ errorLevel: suggestedLowerEc })}
                      className="rounded-full bg-[var(--pt-accent)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--pt-accent-ink,#fff)] hover:opacity-90"
                    >
                      {t.lowerEcBtn(suggestedLowerEc)}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Live Scannability & EC Safety Budget HUD */}
            <div className="mt-3 space-y-1.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/65 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {scanStatus === 'verified' ? (
                    <>
                      <span className="pt-qr-verified-dot inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {t.scanVerified}
                      </span>
                    </>
                  ) : scanStatus === 'warn' ? (
                    <>
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {t.scanWarn}
                      </span>
                    </>
                  ) : scanStatus === 'failed' ? (
                    <>
                      <AlertTriangle className="h-4 w-4 text-rose-500" />
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        {t.scanFailed}
                      </span>
                    </>
                  ) : (
                    <span className="text-[var(--pt-ink-muted)]">{t.scanChecking}</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[var(--pt-ink-muted)]">
                    {t.contrastLabel} {safety.contrastRatio}:1
                  </span>
                  {(scanStatus === 'warn' || scanStatus === 'failed') &&
                    (!safety.overflow || suggestedLowerEc) && (
                      <button
                        type="button"
                        onClick={handleAutoFixScan}
                        className="rounded-full bg-[var(--pt-accent)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--pt-accent-ink,#fff)] shadow-sm hover:opacity-90"
                      >
                        {safety.overflow && suggestedLowerEc
                          ? t.lowerEcBtn(suggestedLowerEc)
                          : t.autoFixBtn}
                      </button>
                    )}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--pt-ink-muted)]">
                <span className="font-mono">
                  V{safety.version} · {safety.matrixSize}×{safety.matrixSize}
                </span>
                <span className="font-mono">
                  {t.ecBudgetLabel(safety.ecMaxPct, safety.occludedPct, safety.safetyHeadroomPct)}
                </span>
              </div>
            </div>

            {/* Export Resolution (Up to 8x / 4096px), Format & Actions */}
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="pt-label">{t.resolutionLabel}</span>
                <div className="inline-flex rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {EXPORT_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setExportRes(sz)}
                      className={cn(
                        'rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold transition-all',
                        exportRes === sz
                          ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink,#fff)]'
                          : 'text-[var(--pt-ink-soft)]',
                      )}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>

              <ImageFormatPicker
                value={rasterFormat}
                onChange={(v) => setRasterFormat(v as RasterFormat)}
                webpSupported={webpSupported}
                disabledFormats={
                  config.transparentBg && !isFullArtworkMode
                    ? { 'image/jpeg': t.jpegNoAlphaHint }
                    : undefined
                }
                ariaLabel={t.formatLabel}
              />

              <div className="grid grid-cols-2 gap-2">
                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={isExportBlocked}
                  onClick={() => void handleDownloadRaster()}
                  className="justify-center"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isExporting ? t.exportingBtn : t.downloadRaster(rasterLabel)}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  disabled={isExportBlocked}
                  onClick={handleDownloadSvg}
                  className="justify-center"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.downloadSvg}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={isExportBlocked}
                  onClick={handleCopyImage}
                  className="justify-center"
                >
                  {copiedKey === 'img' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === 'img' ? t.copiedBtn : t.copyImageBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={isExportBlocked}
                  onClick={() => void handleCopySvg()}
                  className="justify-center"
                >
                  {copiedKey === 'svg' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === 'svg' ? t.copiedBtn : t.copySvgBtn}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* Floating Feedback Toast */}
      {toast && (
        <div className="pt-qr-toast fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border border-[var(--pt-border-strong)] bg-[var(--pt-surface-dark)] px-4 py-2 text-xs font-semibold text-[var(--pt-surface-dark-ink,#fff)] shadow-xl">
          <ShieldCheck className="h-4 w-4 text-[var(--pt-accent)]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
