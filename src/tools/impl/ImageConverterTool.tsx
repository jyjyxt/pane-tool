import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clipboard,
  ClipboardCheck,
  Download,
  Eye,
  FileWarning,
  FolderOpen,
  FolderSync,
  GripVertical,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  CONVERTER_QUEUE_ITEM_DRAG_MIME,
  ConverterRotaryDial,
} from '#/tools/image/ConverterRotaryDial'
import { FormatShowdownArena } from '#/tools/image/FormatShowdownArena'
import { CheckerboardStage } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import { LocalFolderActionButtons } from '#/tools/image/LocalFolderBatchControls'
import {
  ALL_CONVERTER_FORMATS,
  CONVERTER_ACCEPT_STRING,
  CONVERTER_FORMAT_META,
  DEFAULT_NAMING_OPTIONS,
  DEFAULT_WHEEL_FORMATS,
  ICO_SIZE_CHOICES,
  MAX_CANVAS_EDGE,
  buildBatchFilenames,
  computeTargetDimensions,
  convertDecodedImage,
  copyImageBlobToClipboard,
  decodeConvertibleImage,
  generateConverterDemoFile,
  isConvertibleImageFile,
  normalizeHexColor,
  parseHexColor,
  playDialSound,
  revokeDecodedSourceImage,
} from '#/tools/image/imageConverterEngine'
import type {
  ConversionOptions,
  ConversionResult,
  ConverterDemoKind,
  ConverterOutputFormat,
  DecodedSourceImage,
  IcoFitMode,
  NamingOptions,
  ResamplingQuality,
  ResizeMode,
} from '#/tools/image/imageConverterEngine'
import '#/tools/image/imageConverterMotion.css'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import {
  detectAvifSupport,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
} from '#/tools/image/imageUtils'
import type { OutputImageFormat } from '#/tools/image/imageUtils'
import {
  isFileSystemAccessSupported,
  pickLocalDirectory,
  scanDirectoryImages,
} from '#/tools/image/localFolderFs'
import {
  getMagickStatus,
  subscribeMagickStatus,
  type MagickEngineStatus,
} from '#/tools/image/magickWasmDriver'
import { createStoreZip } from '#/tools/image/zipUtils'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import { AnimatedMetricValue } from '#/tools/pdf/AnimatedMetricValue'
import type { ToolEngineProps } from '#/tools/types'

export interface ImageConverterEngineConfig {
  defaultFormat?: OutputImageFormat | ConverterOutputFormat
  defaultQuality?: number
  defaultScale?: number
}

type WorkbenchMode = 'studio' | 'blitz' | 'hotfolder'
type ItemStatus = 'pending' | 'converting' | 'done' | 'error'
type MaxEdgePreset = '0' | '3840' | '2560' | '1920' | '1280' | '800' | '512' | 'custom'
type PreviewZoom = 'fit' | 'actual'
type ScenarioPresetId =
  | 'web-webp'
  | 'fix-jpg'
  | 'hd-1920'
  | 'vector-png'
  | 'favicon-ico'

interface QueueItem {
  id: string
  source: DecodedSourceImage
  formatOverride: ConverterOutputFormat | null
  status: ItemStatus
  result: ConversionResult | null
  convertedUrl: string | null
  settingsKey: string | null
  error: string | null
}

interface BlitzRecord {
  id: string
  name: string
  outName: string
  sourceFormatLabel: string
  targetFormatLabel: string
  inputBytes: number
  outputBytes: number
  width: number
  height: number
  blob: Blob
  previewBlob: Blob | null
  url: string
  autoCopied: boolean
  timestamp: string
}

interface RejectedNotice {
  name: string
  reason: string
}

const SCALE_PRESETS = [0.5, 1, 2, 3, 4] as const
const QUALITY_PRESETS = [60, 80, 90, 95] as const
const TARGET_KB_PRESETS = [
  { kb: 100, label: '100 KB' },
  { kb: 200, label: '200 KB' },
  { kb: 500, label: '500 KB' },
  { kb: 1024, label: '1 MB' },
] as const
const GIF_COLOR_PRESETS = [64, 128, 256] as const
const MATTE_SWATCHES = ['#FFFFFF', '#000000', '#F3F4F6', '#18181B'] as const
const WHEEL_STORAGE_KEY = 'panetool:image-converter:wheel-formats'

interface ConverterCopy {
  modeStudio: string
  modeBlitz: string
  modeHotFolder: string
  zeroUploadBadge: string
  soundOn: string
  soundOff: string
  openFolderBtn: string
  scanningFolder: string
  emptyFolderHint: string
  showdownBtn: string
  showdownBtnActive: string
  presetsLabel: string
  presets: Record<ScenarioPresetId, { label: string; hint: string }>
  mismatchBannerTitle: (count: number) => string
  mismatchBannerDetail: (sampleName: string, claimed: string, real: string) => string
  mismatchFixJpg: string
  mismatchFixPng: string
  badgeFakeExt: (claimed: string, real: string) => string
  badgeExifStripped: string
  exifBatchPill: (count: number) => string
  decodingBanner: (done: number, total: number) => string
  rejectedBannerTitle: (count: number) => string
  dismiss: string
  unsupportedFileReason: string
  decodeFailedReason: string
  conversionError: string
  alphaMatteWarning: (count: number, hex: string) => string
  statFiles: string
  statFilesSubDone: (converted: number, failed: number) => string
  statFilesSubConverting: (done: number, total: number) => string
  statTotalInput: string
  statInputSub: (count: number) => string
  statTotalOutput: string
  statNetChange: string
  savedBytes: (size: string) => string
  largerBy: (size: string) => string
  calculating: string
  targetEyebrow: string
  targetTitle: string
  reconvert: string
  cancel: string
  downloadSingle: (ext: string) => string
  downloadZip: (count: number) => string
  packagingZip: string
  downloadIndividually: string
  clear: string
  targetFormatLabel: string
  formatHints: Record<ConverterOutputFormat, string>
  qualityLabel: (q: number) => string
  qualityAutoByTarget: (kb: number) => string
  targetCapLabel: string
  targetCapHint: string
  targetCapOff: string
  targetCapPlaceholder: string
  targetCapAutoDownscale: string
  targetCapMetBadge: (kb: number, q: number | null, downscaled: boolean) => string
  targetCapMissedBadge: (kb: number) => string
  qualityLosslessTitle: string
  qualityPngNote: string
  qualityBmpNote: string
  qualityWasmLosslessNote: (label: string) => string
  wasmLoadingBanner: (pct: number) => string
  wasmReadyBadge: string
  toastPinnedWheel: (label: string) => string
  toastAlreadyPinned: (label: string) => string
  icoSizesLabel: string
  icoSizesHint: string
  icoFitLabel: string
  icoFitContain: string
  icoFitCover: string
  gifColorsLabel: string
  gifColorsHint: string
  sizingLabel: string
  sizingModeScale: string
  sizingModeMaxEdge: string
  scaleOption: (s: number) => string
  maxEdgeOriginal: string
  maxEdge3840: string
  maxEdge2560: string
  maxEdge1920: string
  maxEdge1280: string
  maxEdge800: string
  maxEdge512: string
  maxEdgeCustom: string
  customMaxEdgePlaceholder: string
  matteLabel: string
  matteRequiredHint: string
  matteOptionalHint: string
  flattenAlphaToggle: string
  advancedToggle: string
  namingPrefixLabel: string
  namingPrefixPlaceholder: string
  namingSuffixLabel: string
  namingSuffixPlaceholder: string
  namingSequenceToggle: string
  namingPreviewLabel: (example: string) => string
  resamplingLabel: string
  resamplingSmooth: string
  resamplingPixelated: string
  keepOriginalSameFormatToggle: string
  keepOriginalSameFormatHint: string
  exifPrivacyNotice: string
  queueEyebrow: string
  queueTitle: (count: number) => string
  convertingProgress: (done: number, total: number) => string
  retryFailed: (count: number) => string
  dropMoreHint: string
  badgeAlpha: string
  badgeAnimated: (frames: number) => string
  badgeClamped: string
  badgeClampedTitle: string
  badgeKeptOriginal: string
  badgeCustomFormat: string
  statusPending: string
  statusConverting: string
  overrideGlobalOption: (globalLabel: string) => string
  overrideAriaLabel: string
  pkAction: string
  inspectAction: string
  copyAction: string
  copiedAction: string
  copyFailedNotice: string
  saveExt: (ext: string) => string
  retryAction: string
  removeItemAria: string
  inspectorEyebrow: string
  inspectorTitle: (name: string) => string
  inspectorClose: string
  inspectorPrev: string
  inspectorNext: string
  zoomFit: string
  zoomActual: string
  holdOriginal: string
  viewingOriginalBadge: string
  originalBadge: string
  convertedBadge: string
  splitLabel: (pos: number) => string
  dragHint: string
  icoPreviewHeading: string
  icoPreviewHint: string
  // Clipboard Blitz mode
  blitzEyebrow: string
  blitzTitle: string
  blitzSubtitle: string
  blitzPastePrompt: string
  blitzAutoCopyToggle: string
  blitzTrySample: string
  blitzAutoCopiedBadge: string
  blitzManualCopyHint: string
  blitzHistoryTitle: (count: number) => string
  blitzTotalSaved: (size: string) => string
  blitzClearHistory: string
  // Hot Folder Factory mode
  hotFolderEyebrow: string
  hotFolderTitle: string
  hotFolderSubtitle: string
  hotFolderPipelineLabel: (fmt: string, quality: number, targetKb?: number) => string
  hotFolderLiveTag: string
  toastCopied: string
  toastDemoLoaded: (name: string) => string
  toastMismatchFixed: (label: string) => string
}

const CONVERTER_COPY: Record<LocaleId, ConverterCopy> = {
  en: {
    modeStudio: 'Format Studio',
    modeBlitz: 'Clipboard Blitz',
    modeHotFolder: 'Hot Folder Factory',
    zeroUploadBadge: '0 KB Uploaded · Local',
    soundOn: 'Dial Sound On',
    soundOff: 'Dial Sound Off',
    openFolderBtn: 'Import Folder',
    scanningFolder: 'Scanning…',
    emptyFolderHint: 'No supported images found in that folder.',
    showdownBtn: '4-Format PK',
    showdownBtnActive: 'Hide 4-Format PK',
    presetsLabel: 'Quick Recipes:',
    presets: {
      'web-webp': { label: 'Web Fast WebP', hint: 'WebP 85%' },
      'fix-jpg': { label: 'Universal True JPG', hint: 'JPEG 90%' },
      'hd-1920': { label: 'HD Web 1920px', hint: 'WebP ≤1920px' },
      'vector-png': { label: 'Crisp 2× PNG', hint: 'PNG 2× Alpha' },
      'favicon-ico': { label: 'Favicon Multi-ICO', hint: '16–256px ICO' },
    },
    mismatchBannerTitle: (count) =>
      `X-Ray Caught ${count} Disguised File${count > 1 ? 's' : ''}!`,
    mismatchBannerDetail: (sampleName, claimed, real) =>
      `"${sampleName}" claims to be .${claimed}, but its real magic bytes are ${real}. That’s why PPT / Word / legacy apps reject it.`,
    mismatchFixJpg: 'Fix All → True JPG',
    mismatchFixPng: 'Fix All → Lossless PNG',
    badgeFakeExt: (claimed, real) => `Fake .${claimed} → Real ${real}`,
    badgeExifStripped: 'EXIF Stripped',
    exifBatchPill: (count) => `EXIF metadata detected & stripped on ${count} photo(s)`,
    decodingBanner: (done, total) => `Decoding ${done} / ${total} files (HEIC & SVG supported)…`,
    rejectedBannerTitle: (count) => `${count} file(s) could not be loaded:`,
    dismiss: 'Dismiss',
    unsupportedFileReason: 'Unsupported file type',
    decodeFailedReason: 'Unable to decode image',
    conversionError: 'Conversion failed',
    alphaMatteWarning: (count, hex) =>
      `${count} transparent image(s) will have transparent pixels filled with ${hex}. Change the matte color below or switch to WebP/PNG to preserve transparency.`,
    statFiles: 'Queue',
    statFilesSubDone: (converted, failed) =>
      failed > 0 ? `${converted} ready · ${failed} failed` : `${converted} ready to export`,
    statFilesSubConverting: (done, total) => `Converting ${done} / ${total}…`,
    statTotalInput: 'Total Input',
    statInputSub: (count) => (count === 1 ? '1 file' : `${count} files`),
    statTotalOutput: 'Total Output',
    statNetChange: 'Size Delta',
    savedBytes: (size) => `Saved ${size}`,
    largerBy: (size) => `Larger by ${size}`,
    calculating: 'Calculating…',
    targetEyebrow: 'Conversion Settings',
    targetTitle: 'Format, Quality & Sizing',
    reconvert: 'Re-convert',
    cancel: 'Stop',
    downloadSingle: (ext) => `Download .${ext}`,
    downloadZip: (count) => `Download ZIP (${count})`,
    packagingZip: 'Packaging ZIP…',
    downloadIndividually: 'Save Individually',
    clear: 'Clear',
    targetFormatLabel: 'Target Format',
    formatHints: {
      'image/webp':
        'Recommended for web: 25–35% smaller than JPEG/PNG while keeping sharp alpha transparency.',
      'image/png':
        'Lossless compression with full alpha transparency — ideal for screenshots, UI assets, and logos.',
      'image/jpeg':
        'Universal photo compatibility across older apps and upload portals (flattens transparency).',
      'image/avif':
        'Smallest modern file size with alpha support — powered natively or via on-demand Magick WASM.',
      'image/jxl':
        'JPEG XL next-gen format: superb photo compression & alpha support via on-demand Magick WASM.',
      'image/gif':
        '256-color indexed GIF with 1-bit transparency support for legacy portals and badges.',
      'image/tiff':
        'Lossless TIFF standard for print, prepress, scanning, and archival workflows (Magick WASM).',
      'image/vnd.adobe.photoshop':
        'Adobe Photoshop .psd bitmap export preserving transparency (Magick WASM).',
      'image/bmp':
        'Uncompressed 24-bit Windows bitmap (flattens transparency onto matte background).',
      'image/qoi':
        'Quite OK Image (.qoi): modern ultra-fast lossless RGBA format popular in game & engine pipelines.',
      'image/jp2':
        'JPEG 2000 (.jp2): wavelet-based compression used in cinema, medical imaging, and GIS.',
      'image/x-tga':
        'Truevision Targa (.tga): classic uncompressed/RLE RGBA texture format for 3D & game engines.',
      'image/vnd-ms.dds':
        'DirectDraw Surface (.dds): GPU-ready texture format for DirectX / Unity / Unreal workflows.',
      'image/x-pcx':
        'Classic ZSoft PCX raster format for legacy industrial and retro tools.',
      'image/x-icon':
        'Real multi-size .ico container with PNG-compressed frames for favicons and desktop apps.',
      'image/x-win-bitmap':
        'Windows cursor (.cur) container with alpha transparency (auto-sized ≤ 256 px).',
      'image/x-portable-pixmap':
        'Netpbm PPM raw color pixmap used in computer vision, academia, and CLI pipelines.',
      'image/vnd.radiance':
        'Radiance HDR (.hdr) RGBE format for IBL lighting and high-dynamic-range pipelines.',
      'image/x-exr':
        'OpenEXR (.exr): industry-standard 3D, VFX, and Blender HDR format with alpha support.',
      'application/pdf':
        'Portable Document Format (.pdf): wraps the converted image cleanly as a ready-to-share PDF page.',
    },
    qualityLabel: (q) => `Quality: ${q}%`,
    qualityAutoByTarget: (kb) => `Auto-tuned for ≤ ${kb} KB`,
    targetCapLabel: 'Target File Size Cap (Optional)',
    targetCapHint: 'Auto-fits highest quality per image',
    targetCapOff: 'No Cap',
    targetCapPlaceholder: 'Custom KB',
    targetCapAutoDownscale: 'Auto-shrink dimensions if needed',
    targetCapMetBadge: (kb, q, downscaled) =>
      `≤ ${kb} KB${q !== null ? ` · Q${q}` : ''}${downscaled ? ' · Resized' : ''}`,
    targetCapMissedBadge: (kb) => `> ${kb} KB`,
    qualityLosslessTitle: 'Compression Mode',
    qualityPngNote: 'Lossless 32-bit RGBA PNG — pixel-exact output with no quality loss.',
    qualityBmpNote: 'Uncompressed 24-bit RGB BMP — raw pixel bitmap with no lossy artifacts.',
    qualityWasmLosslessNote: (label) =>
      `Encoded locally via on-demand ImageMagick WASM (${label}) with EXIF stripped.`,
    wasmLoadingBanner: (pct) =>
      `Loading on-demand ImageMagick WASM engine (~4.5 MB, cached for future visits)… ${pct}%`,
    wasmReadyBadge: 'WASM Ready',
    toastPinnedWheel: (label) => `Pinned ${label} onto the Format Wheel`,
    toastAlreadyPinned: (label) => `${label} is already on the Format Wheel`,
    icoSizesLabel: 'Embedded ICO Sizes (px)',
    icoSizesHint: 'Keep at least one',
    icoFitLabel: 'Square Fit',
    icoFitContain: 'Contain (keep full image)',
    icoFitCover: 'Cover (fill square)',
    gifColorsLabel: 'Palette Colors',
    gifColorsHint: 'More colors = smoother gradients',
    sizingLabel: 'Output Sizing',
    sizingModeScale: 'Scale ×',
    sizingModeMaxEdge: 'Max Edge',
    scaleOption: (s) =>
      s === 1 ? '1× (Original)' : s < 1 ? `${s}× (Half)` : `${s}× (Vector-sharp SVG)`,
    maxEdgeOriginal: 'Keep original size',
    maxEdge3840: '3840 px (4K UHD)',
    maxEdge2560: '2560 px (High-Res)',
    maxEdge1920: '1920 px (Full HD)',
    maxEdge1280: '1280 px (Web Hero)',
    maxEdge800: '800 px (Blog / Card)',
    maxEdge512: '512 px (Avatar / Icon)',
    maxEdgeCustom: 'Custom max edge (px)…',
    customMaxEdgePlaceholder: 'e.g. 1600',
    matteLabel: 'Background Matte',
    matteRequiredHint: 'Fills transparent pixels',
    matteOptionalHint: 'Alpha preserved by default',
    flattenAlphaToggle: 'Fill transparent background',
    advancedToggle: 'Advanced: Naming, Resampling & Privacy',
    namingPrefixLabel: 'Filename Prefix',
    namingPrefixPlaceholder: 'e.g. web_',
    namingSuffixLabel: 'Filename Suffix',
    namingSuffixPlaceholder: 'e.g. _2x',
    namingSequenceToggle: 'Zero-padded numbering (01_, 02_…)',
    namingPreviewLabel: (example) => `Preview: ${example}`,
    resamplingLabel: 'Scaling Filter',
    resamplingSmooth: 'Smooth (Photos & UI)',
    resamplingPixelated: 'Pixel-Art (Nearest Neighbor)',
    keepOriginalSameFormatToggle: 'Keep original file if already in target format & size',
    keepOriginalSameFormatHint: 'Skips re-encoding unchanged files; uncheck to force EXIF strip',
    exifPrivacyNotice:
      'Local re-encoding automatically strips EXIF GPS coordinates and camera metadata.',
    queueEyebrow: 'Batch Queue',
    queueTitle: (count) => `Files (${count})`,
    convertingProgress: (done, total) => `Converting ${done} / ${total}…`,
    retryFailed: (count) => `Retry Failed (${count})`,
    dropMoreHint:
      'Tip: click any thumbnail to compare, click PK for 4-format loupe, or drag any thumbnail onto a format pill above to override.',
    badgeAlpha: 'Alpha',
    badgeAnimated: (frames) =>
      frames > 1 ? `Animated (${frames}f → Frame 1)` : 'Animated → Frame 1',
    badgeClamped: 'Capped',
    badgeClampedTitle: 'Dimensions were safely capped to stay within browser canvas memory limits',
    badgeKeptOriginal: 'Original Kept',
    badgeCustomFormat: 'Custom',
    statusPending: 'Queued',
    statusConverting: 'Converting…',
    overrideGlobalOption: (globalLabel) => `Auto (${globalLabel})`,
    overrideAriaLabel: 'Per-file target format override',
    pkAction: 'PK',
    inspectAction: 'Compare',
    copyAction: 'Copy',
    copiedAction: 'Copied',
    copyFailedNotice: 'Clipboard image copy is blocked or unsupported in this browser.',
    saveExt: (ext) => `Save .${ext}`,
    retryAction: 'Retry',
    removeItemAria: 'Remove file',
    inspectorEyebrow: 'Visual Inspector',
    inspectorTitle: (name) => `Inspect: ${name}`,
    inspectorClose: 'Close',
    inspectorPrev: 'Prev',
    inspectorNext: 'Next',
    zoomFit: 'Fit',
    zoomActual: '100% Detail',
    holdOriginal: 'Hold Original',
    viewingOriginalBadge: 'Viewing Original',
    originalBadge: 'Original',
    convertedBadge: 'Converted',
    splitLabel: (pos) => `Split ${pos}%`,
    dragHint: 'Drag directly on image to compare',
    icoPreviewHeading: 'Embedded Multi-Size Icon Frames',
    icoPreviewHint: 'Actual pixel dimensions inside the exported .ico container',
    blitzEyebrow: 'Clipboard Lightning Relay',
    blitzTitle: 'Paste (⌘V / Ctrl+V) → Instant Convert & Copy Back',
    blitzSubtitle:
      'Take a screenshot anywhere, press ⌘V / Ctrl+V here — it shoots through the local conversion gate and writes the lightweight result right back to your clipboard.',
    blitzPastePrompt: 'Press ⌘V / Ctrl+V right now to blitz an image',
    blitzAutoCopyToggle: 'Auto-copy converted image back to clipboard',
    blitzTrySample: 'Test Gate with Sample',
    blitzAutoCopiedBadge: 'Copied to Clipboard — Ready to Paste!',
    blitzManualCopyHint: 'Browser required click for clipboard — tap Copy below',
    blitzHistoryTitle: (count) => `Session Blitz Log (${count})`,
    blitzTotalSaved: (size) => `Total saved: ${size}`,
    blitzClearHistory: 'Clear Log',
    hotFolderEyebrow: 'Browser Local Automation',
    hotFolderTitle: 'Hot Folder Auto-Converter',
    hotFolderSubtitle:
      'Turn any local folder on your Mac/PC into an automated zero-upload conversion pipeline. Drop images into it and PaneTool writes converted files directly into the output subfolder every 2s.',
    hotFolderPipelineLabel: (fmt, quality, targetKb) =>
      targetKb && targetKb > 0
        ? `Active Pipeline → ${fmt} (≤ ${targetKb} KB)`
        : `Active Pipeline → ${fmt} (${quality}%)`,
    hotFolderLiveTag: 'LOCAL PIPELINE READY',
    toastCopied: 'Copied converted image to clipboard',
    toastDemoLoaded: (name) => `Loaded sample: ${name}`,
    toastMismatchFixed: (label) => `Switched target to ${label} to fix disguised files`,
  },
  'zh-CN': {
    modeStudio: '格式转盘舞台',
    modeBlitz: '剪贴板闪电中转',
    modeHotFolder: '热文件夹工厂',
    zeroUploadBadge: '0 KB 上传 · 纯本地',
    soundOn: '旋钮音效：开',
    soundOff: '旋钮音效：关',
    openFolderBtn: '导入本地文件夹',
    scanningFolder: '读取中…',
    emptyFolderHint: '该文件夹下未找到支持的图片文件。',
    showdownBtn: '4 格式同屏 PK',
    showdownBtnActive: '收起 4 格式 PK',
    presetsLabel: '一键配方：',
    presets: {
      'web-webp': { label: '网页极速 WebP', hint: 'WebP 85%' },
      'fix-jpg': { label: '通用真 JPG', hint: 'JPEG 90%' },
      'hd-1920': { label: '高清瘦身 1920px', hint: 'WebP ≤1920px' },
      'vector-png': { label: '高清 2× PNG', hint: 'PNG 2× 透明' },
      'favicon-ico': { label: '多尺寸 ICO 图标', hint: '16–256px ICO' },
    },
    mismatchBannerTitle: (count) =>
      `照妖镜识破 ${count} 张「伪装后缀」图片！`,
    mismatchBannerDetail: (sampleName, claimed, real) =>
      `「${sampleName}」名为 .${claimed}，但真实文件头是 ${real}——这就是 PPT / Word / 微信提示“图片格式不支持”的元凶。`,
    mismatchFixJpg: '一键修复为真 JPG',
    mismatchFixPng: '一键转为无损 PNG',
    badgeFakeExt: (claimed, real) => `假 .${claimed} · 实为 ${real}`,
    badgeExifStripped: 'EXIF 已脱敏',
    exifBatchPill: (count) => `已检测到并自动抹除 ${count} 张照片的 EXIF 隐私头`,
    decodingBanner: (done, total) => `正在解析 ${done} / ${total} 个文件（支持 HEIC 与 SVG）…`,
    rejectedBannerTitle: (count) => `${count} 个文件无法读取：`,
    dismiss: '关闭',
    unsupportedFileReason: '不支持的文件格式',
    decodeFailedReason: '图片解码失败',
    conversionError: '转换失败',
    alphaMatteWarning: (count, hex) =>
      `队列中有 ${count} 张带透明通道的图片，导出不透明格式时将使用 ${hex} 填充背景；可在下方更换底色，或改选 WebP / PNG 保留透明。`,
    statFiles: '转换队列',
    statFilesSubDone: (converted, failed) =>
      failed > 0 ? `${converted} 张就绪 · ${failed} 张失败` : `共 ${converted} 张可导出`,
    statFilesSubConverting: (done, total) => `正在转换 ${done} / ${total}…`,
    statTotalInput: '原始总大小',
    statInputSub: (count) => `共 ${count} 个文件`,
    statTotalOutput: '转换后总大小',
    statNetChange: '体积变化',
    savedBytes: (size) => `节省 ${size}`,
    largerBy: (size) => `增加 ${size}`,
    calculating: '计算中…',
    targetEyebrow: '转换设置',
    targetTitle: '目标格式、画质与尺寸',
    reconvert: '重新转换',
    cancel: '停止',
    downloadSingle: (ext) => `下载 .${ext}`,
    downloadZip: (count) => `打包下载 ZIP（${count}）`,
    packagingZip: '正在打包 ZIP…',
    downloadIndividually: '逐张保存',
    clear: '清空',
    targetFormatLabel: '目标格式',
    formatHints: {
      'image/webp': '网页与小程序首选：同画质通常比 JPG/PNG 小 25%–35%，且完整保留透明通道。',
      'image/png': '无损压缩并完整保留透明背景，适合截图、UI 图标、文字图和 Logo。',
      'image/jpeg': '兼容性最广的照片格式，适合各类上传表单与老旧软件（不支持透明背景）。',
      'image/avif': '新一代极致压缩格式，体积最小且支持透明（浏览器不支持时自动启用 Magick WASM 编码）。',
      'image/jxl': 'JPEG XL 新锐格式：摄影师最爱的高保真次世代压缩格式，按需通过 Magick WASM 本地编码。',
      'image/gif': '256 色静态 GIF，支持 1-bit 透明背景，适合兼容旧平台或徽章图标。',
      'image/tiff': '无损印刷/扫描/归档行业标准 TIFF，完整保留透明通道（按需 Magick WASM）。',
      'image/vnd.adobe.photoshop': 'Adobe Photoshop (.psd) 位图导出，兼容 PS 直接打开编辑（按需 Magick WASM）。',
      'image/bmp': '无压缩 24 位 Windows 位图（自动铺底填充透明像素）。',
      'image/qoi': 'Quite OK Image (.qoi)：极速现代无损 RGBA 格式，广泛用于游戏与引擎管线。',
      'image/jp2': 'JPEG 2000 (.jp2)：基于小波变换的高精度压缩格式，常用于影视、医疗与测绘。',
      'image/x-tga': 'Truevision Targa (.tga)：经典 3D/游戏引擎贴图格式，完整保留 Alpha 通道。',
      'image/vnd-ms.dds': 'DirectDraw Surface (.dds)：DirectX / Unity / Unreal 显卡纹理贴图格式。',
      'image/x-pcx': '经典 PCX 位图格式，用于工业设备与怀旧软件兼容。',
      'image/x-icon': '标准多尺寸 .ico 容器（内嵌 PNG 帧），可直接作为网站 Favicon 或桌面应用图标。',
      'image/x-win-bitmap': 'Windows 鼠标指针 (.cur) 格式，支持透明背景（自动适配 ≤ 256 px）。',
      'image/x-portable-pixmap': 'Netpbm PPM 原始像素格式，常用于视觉算法、科研与命令行流水线。',
      'image/vnd.radiance': 'Radiance HDR (.hdr) 高动态光照贴图格式，适合 3D 渲染与环境光管线。',
      'image/x-exr': 'OpenEXR (.exr)：影视后期 / Blender / 3D 渲染工业级高动态格式，支持透明通道。',
      'application/pdf': '单页 PDF 文档导出：把任意图片（含 HEIC / PSD / TIFF）直接转成通用 PDF 分享或打印。',
    },
    qualityLabel: (q) => `导出画质：${q}%`,
    qualityAutoByTarget: (kb) => `已由 ≤ ${kb} KB 自动寻优`,
    targetCapLabel: '目标体积上限（可选）',
    targetCapHint: '逐张自动拟合最高画质',
    targetCapOff: '不限',
    targetCapPlaceholder: '自定义 KB',
    targetCapAutoDownscale: '仅降画质不够时自动缩图达标',
    targetCapMetBadge: (kb, q, downscaled) =>
      `≤ ${kb} KB${q !== null ? ` · Q${q}` : ''}${downscaled ? ' · 已缩图' : ''}`,
    targetCapMissedBadge: (kb) => `> ${kb} KB`,
    qualityLosslessTitle: '编码模式',
    qualityPngNote: '无损 32 位 RGBA PNG —— 逐像素保真，无压缩画质损失。',
    qualityBmpNote: '无压缩 24 位 RGB 位图 —— 原始像素无损保存。',
    qualityWasmLosslessNote: (label) =>
      `按需调用本地 ImageMagick WASM 编码输出 ${label}，自动清除 EXIF 隐私头。`,
    wasmLoadingBanner: (pct) =>
      `正在按需加载 ImageMagick WASM 扩展引擎（约 4.5 MB，缓存后下次秒开）… ${pct}%`,
    wasmReadyBadge: 'WASM 已就绪',
    toastPinnedWheel: (label) => `已将 ${label} 钉选到光学转盘`,
    toastAlreadyPinned: (label) => `${label} 已在光学转盘上`,
    icoSizesLabel: 'ICO 包含尺寸 (px)',
    icoSizesHint: '至少保留一个尺寸',
    icoFitLabel: '正方形适配',
    icoFitContain: '完整留白 (Contain)',
    icoFitCover: '裁切填满 (Cover)',
    gifColorsLabel: '调色板颜色数',
    gifColorsHint: '颜色越多渐变越细腻',
    sizingLabel: '尺寸与栅格化',
    sizingModeScale: '倍率缩放',
    sizingModeMaxEdge: '限制最大边',
    scaleOption: (s) =>
      s === 1 ? '1×（原始尺寸）' : s < 1 ? `${s}×（一半）` : `${s}×（SVG 矢量高清渲染）`,
    maxEdgeOriginal: '保持原始尺寸',
    maxEdge3840: '3840 px（4K 超清）',
    maxEdge2560: '2560 px（高清大图）',
    maxEdge1920: '1920 px（全高清 / 公众号）',
    maxEdge1280: '1280 px（网页横幅）',
    maxEdge800: '800 px（博客 / 商品卡）',
    maxEdge512: '512 px（头像 / 缩略图）',
    maxEdgeCustom: '自定义最大边长 (px)…',
    customMaxEdgePlaceholder: '例如 1600',
    matteLabel: '背景填充色',
    matteRequiredHint: '自动填充透明区域',
    matteOptionalHint: '默认保留透明通道',
    flattenAlphaToggle: '用纯色填充透明背景',
    advancedToggle: '高级选项：批量命名、缩放算法与隐私',
    namingPrefixLabel: '文件名前缀',
    namingPrefixPlaceholder: '例如 web_',
    namingSuffixLabel: '文件名后缀',
    namingSuffixPlaceholder: '例如 _2x',
    namingSequenceToggle: '添加补零序号（01_、02_… 防止排序错乱）',
    namingPreviewLabel: (example) => `命名预览：${example}`,
    resamplingLabel: '缩放采样算法',
    resamplingSmooth: '平滑抗锯齿（照片 / UI）',
    resamplingPixelated: '像素画锐利（临近采样）',
    keepOriginalSameFormatToggle: '源格式与尺寸未变时直接保留原文件',
    keepOriginalSameFormatHint: '避免重复有损压缩；如需强制清除 EXIF 请保持关闭',
    exifPrivacyNotice: '本地重新编码会自动清除 EXIF GPS 定位与相机参数，外发更安心。',
    queueEyebrow: '批量队列',
    queueTitle: (count) => `文件列表（${count}）`,
    convertingProgress: (done, total) => `正在转换 ${done} / ${total}…`,
    retryFailed: (count) => `重试失败项（${count}）`,
    dropMoreHint:
      '提示：点击缩略图展开对比、点「PK」打开 4 格式同步放大镜，或把任意缩略图直接拖到上方格式胶囊上改转。',
    badgeAlpha: '透明',
    badgeAnimated: (frames) =>
      frames > 1 ? `动图（${frames}帧 → 首帧）` : '动图 → 首帧',
    badgeClamped: '已限幅',
    badgeClampedTitle: '目标尺寸超出浏览器画布安全上限，已自动等比限幅以防白图或崩溃',
    badgeKeptOriginal: '已保留原图',
    badgeCustomFormat: '单独指定',
    statusPending: '等待中',
    statusConverting: '转换中…',
    overrideGlobalOption: (globalLabel) => `跟随全局 (${globalLabel})`,
    overrideAriaLabel: '单独指定该文件的输出格式',
    pkAction: 'PK',
    inspectAction: '对比',
    copyAction: '复制',
    copiedAction: '已复制',
    copyFailedNotice: '当前浏览器不支持或拦截了图片剪贴板写入。',
    saveExt: (ext) => `保存 .${ext}`,
    retryAction: '重试',
    removeItemAria: '移除文件',
    inspectorEyebrow: '可视化对比检查',
    inspectorTitle: (name) => `细节对比：${name}`,
    inspectorClose: '收起',
    inspectorPrev: '上一张',
    inspectorNext: '下一张',
    zoomFit: '适应画布',
    zoomActual: '100% 细节',
    holdOriginal: '按住看原图',
    viewingOriginalBadge: '正在查看原图',
    originalBadge: '原图',
    convertedBadge: '转换后',
    splitLabel: (pos) => `对比分割 ${pos}%`,
    dragHint: '可直接拖动图片上的分割线查看画质与透明底填充效果',
    icoPreviewHeading: 'ICO 内嵌多尺寸图标预览',
    icoPreviewHint: '以下按真实像素尺寸展示 .ico 文件中内嵌的每一帧',
    blitzEyebrow: '剪贴板闪电中转站',
    blitzTitle: '按 ⌘V / Ctrl+V 贴图 → 0.2 秒穿过光幕并回写剪贴板',
    blitzSubtitle:
      '截完图切回本页按一下 ⌘V / Ctrl+V，图片自动按下方目标格式与画质转换，直接写回剪贴板，切回文档或聊天框就能直接粘贴！',
    blitzPastePrompt: '现在直接按 ⌘V / Ctrl+V 粘贴任意截图试试',
    blitzAutoCopyToggle: '转换完成后自动写回剪贴板',
    blitzTrySample: '用样图测试穿门效果',
    blitzAutoCopiedBadge: '已自动写回剪贴板 · 直接去粘贴吧！',
    blitzManualCopyHint: '当前浏览器需手动点一次复制按钮完成写入',
    blitzHistoryTitle: (count) => `本次闪电转换记录（${count}）`,
    blitzTotalSaved: (size) => `累计已省 ${size}`,
    blitzClearHistory: '清空记录',
    hotFolderEyebrow: '浏览器本地自动化',
    hotFolderTitle: '热文件夹全自动转图工厂',
    hotFolderSubtitle:
      '不用装桌面客户端！选定电脑上的任意文件夹，保持本页打开，往里丢入新图片每 2 秒自动按下方参数完成转换并直接落盘到输出子目录。',
    hotFolderPipelineLabel: (fmt, quality, targetKb) =>
      targetKb && targetKb > 0
        ? `当前流水线 → ${fmt}（≤ ${targetKb} KB）`
        : `当前流水线 → ${fmt}（画质 ${quality}%）`,
    hotFolderLiveTag: '本地流水线就绪',
    toastCopied: '已复制转换后的图片到剪贴板',
    toastDemoLoaded: (name) => `已加载试玩样图：${name}`,
    toastMismatchFixed: (label) => `已切换为 ${label}，正在批量修复伪装格式`,
  },
  ja: {
    modeStudio: '形式ダイヤル',
    modeBlitz: 'クリップボード高速変換',
    modeHotFolder: 'ホットフォルダ工場',
    zeroUploadBadge: '0 KB 送信 · 完全ローカル',
    soundOn: 'ダイヤル音: ON',
    soundOff: 'ダイヤル音: OFF',
    openFolderBtn: 'フォルダを読込',
    scanningFolder: '読込中…',
    emptyFolderHint: 'このフォルダに対応画像が見つかりませんでした。',
    showdownBtn: '4形式PK比較',
    showdownBtnActive: '4形式PKを閉じる',
    presetsLabel: 'ワンクリック設定:',
    presets: {
      'web-webp': { label: 'Web最適 WebP', hint: 'WebP 85%' },
      'fix-jpg': { label: '汎用リアル JPG', hint: 'JPEG 90%' },
      'hd-1920': { label: 'HD 1920px', hint: 'WebP ≤1920px' },
      'vector-png': { label: '高精細 2× PNG', hint: 'PNG 2× 透過' },
      'favicon-ico': { label: 'マルチICO', hint: '16–256px ICO' },
    },
    mismatchBannerTitle: (count) =>
      `拡張子偽装ファイルを ${count} 件検知しました！`,
    mismatchBannerDetail: (sampleName, claimed, real) =>
      `「${sampleName}」は .${claimed} ですが、実際のバイト列は ${real} です。Office や古いアプリで開けない原因になります。`,
    mismatchFixJpg: '一括でリアル JPG に修復',
    mismatchFixPng: '一括で PNG に修復',
    badgeFakeExt: (claimed, real) => `偽 .${claimed} → 実体 ${real}`,
    badgeExifStripped: 'EXIF 削除済',
    exifBatchPill: (count) => `${count} 枚の写真から EXIF メタデータを検出・自動削除`,
    decodingBanner: (done, total) => `${done} / ${total} 件を読み込み中（HEIC・SVG 対応）…`,
    rejectedBannerTitle: (count) => `${count} 件のファイルを読み込めませんでした:`,
    dismiss: '閉じる',
    unsupportedFileReason: '非対応のファイル形式',
    decodeFailedReason: '画像のデコードに失敗しました',
    conversionError: '変換に失敗しました',
    alphaMatteWarning: (count, hex) =>
      `${count} 枚の透過画像は ${hex} で背景が塗りつぶされます。下で背景色を変更するか、透過維持のため WebP / PNG を選択してください。`,
    statFiles: 'キュー',
    statFilesSubDone: (converted, failed) =>
      failed > 0 ? `${converted} 件完了 · ${failed} 件失敗` : `${converted} 件を書き出し可能`,
    statFilesSubConverting: (done, total) => `変換中 ${done} / ${total}…`,
    statTotalInput: '変換前合計',
    statInputSub: (count) => `${count} 件のファイル`,
    statTotalOutput: '変換後合計',
    statNetChange: '容量変化',
    savedBytes: (size) => `${size} 削減`,
    largerBy: (size) => `${size} 増加`,
    calculating: '計算中…',
    targetEyebrow: '変換設定',
    targetTitle: '形式・画質・サイズ設定',
    reconvert: '再変換',
    cancel: '停止',
    downloadSingle: (ext) => `.${ext} をダウンロード`,
    downloadZip: (count) => `ZIP で一括保存 (${count})`,
    packagingZip: 'ZIP を作成中…',
    downloadIndividually: '個別に保存',
    clear: 'クリア',
    targetFormatLabel: '出力形式',
    formatHints: {
      'image/webp': 'Web に最適：透過を保ったまま JPEG/PNG より 25〜35% 軽量化できます。',
      'image/png': '可逆圧縮・フル透過対応。スクリーンショットやロゴ、UI 素材に最適。',
      'image/jpeg': '最も汎用的な写真形式（透過ピクセルは背景色で塗りつぶされます）。',
      'image/avif': '最小サイズを実現する次世代形式（非対応環境では Magick WASM で自動エンコード）。',
      'image/jxl': 'JPEG XL 次世代写真形式。Magick WASM によりローカルで高画質圧縮。',
      'image/gif': '最大 256 色の静止 GIF（1bit 透過対応）。レガシー環境向け。',
      'image/tiff': '印刷・スキャン・アーカイブ向けの可逆 TIFF 形式（Magick WASM）。',
      'image/vnd.adobe.photoshop': 'Adobe Photoshop (.psd) ビットマップ書き出し（Magick WASM）。',
      'image/bmp': '非圧縮 24-bit ビットマップ（透過は背景色で塗りつぶし）。',
      'image/qoi': 'Quite OK Image (.qoi) — 超高速なモダン可逆 RGBA 形式。',
      'image/jp2': 'JPEG 2000 (.jp2) — ウェーブレット圧縮による高精細画像形式。',
      'image/x-tga': 'Truevision Targa (.tga) — 3D / ゲームエンジン向けテクスチャ形式。',
      'image/vnd-ms.dds': 'DirectDraw Surface (.dds) — GPU テクスチャ向け形式。',
      'image/x-pcx': 'レガシー環境向けのクラシック PCX 形式。',
      'image/x-icon': 'マルチサイズ対応の本格的な .ico コンテナ（Favicon・アプリ用）。',
      'image/x-win-bitmap': 'Windows カーソル (.cur) 形式（最大 256px に自動調整）。',
      'image/x-portable-pixmap': 'Netpbm PPM 形式 — 研究・画像処理パイプライン向け。',
      'image/vnd.radiance': 'Radiance HDR (.hdr) — IBL・高ダイナミックレンジ向け形式。',
      'image/x-exr': 'OpenEXR (.exr) — 3D / VFX / Blender 向けの業界標準 HDR 形式（透過対応）。',
      'application/pdf': 'PDF ドキュメント出力 — HEIC・PSD・TIFF を含む画像をそのまま PDF に変換。',
    },
    qualityLabel: (q) => `品質: ${q}%`,
    qualityAutoByTarget: (kb) => `≤ ${kb} KB に合わせて自動調整中`,
    targetCapLabel: '目標ファイルサイズ上限（任意）',
    targetCapHint: '画像ごとに最高品質を自動探索',
    targetCapOff: '上限なし',
    targetCapPlaceholder: '任意 KB',
    targetCapAutoDownscale: '必要に応じて解像度も自動縮小',
    targetCapMetBadge: (kb, q, downscaled) =>
      `≤ ${kb} KB${q !== null ? ` · Q${q}` : ''}${downscaled ? ' · 縮小済' : ''}`,
    targetCapMissedBadge: (kb) => `> ${kb} KB`,
    qualityLosslessTitle: '圧縮方式',
    qualityPngNote: '可逆 32-bit RGBA PNG — 画質劣化なしで正確に保存します。',
    qualityBmpNote: '非圧縮 24-bit RGB BMP — 生ピクセルをそのまま出力します。',
    qualityWasmLosslessNote: (label) =>
      `ローカル ImageMagick WASM で ${label} を書き出します（EXIF 自動削除）。`,
    wasmLoadingBanner: (pct) =>
      `ImageMagick WASM エンジンをオンデマンド読込中（約4.5MB・次回以降キャッシュ利用）… ${pct}%`,
    wasmReadyBadge: 'WASM 準備完了',
    toastPinnedWheel: (label) => `${label} を形式ダイヤルに固定しました`,
    toastAlreadyPinned: (label) => `${label} はすでにダイヤルにあります`,
    icoSizesLabel: '収録 ICO サイズ (px)',
    icoSizesHint: '1つ以上選択',
    icoFitLabel: '正方形フィット',
    icoFitContain: '全体収容 (Contain)',
    icoFitCover: 'トリミング充填 (Cover)',
    gifColorsLabel: 'パレット色数',
    gifColorsHint: '色数が多いほど滑らか',
    sizingLabel: '出力サイズ',
    sizingModeScale: '倍率',
    sizingModeMaxEdge: '最大辺上限',
    scaleOption: (s) =>
      s === 1 ? '1×（等倍）' : s < 1 ? `${s}×（半分）` : `${s}×（SVG 高精細レンダリング）`,
    maxEdgeOriginal: '元のサイズを維持',
    maxEdge3840: '3840 px (4K UHD)',
    maxEdge2560: '2560 px (高解像度)',
    maxEdge1920: '1920 px (Full HD)',
    maxEdge1280: '1280 px (Web ヒーロー)',
    maxEdge800: '800 px (ブログ / カード)',
    maxEdge512: '512 px (アイコン)',
    maxEdgeCustom: 'カスタム最大辺 (px)…',
    customMaxEdgePlaceholder: '例: 1600',
    matteLabel: '背景の塗りつぶし色',
    matteRequiredHint: '透過部分を塗りつぶします',
    matteOptionalHint: 'デフォルトで透過を保持',
    flattenAlphaToggle: '透過背景を単色で塗りつぶす',
    advancedToggle: '詳細設定：ファイル名・リサンプリング・プライバシー',
    namingPrefixLabel: '接頭辞 (Prefix)',
    namingPrefixPlaceholder: '例: web_',
    namingSuffixLabel: '接尾辞 (Suffix)',
    namingSuffixPlaceholder: '例: _2x',
    namingSequenceToggle: 'ゼロ埋め連番を付与 (01_, 02_…)',
    namingPreviewLabel: (example) => `出力例: ${example}`,
    resamplingLabel: '縮小・拡大フィルタ',
    resamplingSmooth: '滑らか（写真・UI 向け）',
    resamplingPixelated: 'ドット絵（ニアレストネイバー）',
    keepOriginalSameFormatToggle: '同じ形式・同サイズなら元ファイルをそのまま維持',
    keepOriginalSameFormatHint: '再圧縮を防ぎます（EXIF 削除を強制するには OFF）',
    exifPrivacyNotice:
      'ローカル再エンコード時に EXIF の GPS 位置情報やカメラ情報は自動的に削除されます。',
    queueEyebrow: '一括キュー',
    queueTitle: (count) => `ファイル一覧 (${count})`,
    convertingProgress: (done, total) => `変換中 ${done} / ${total}…`,
    retryFailed: (count) => `失敗項目を再試行 (${count})`,
    dropMoreHint:
      'ヒント：サムネイルをクリックして比較、「PK」で4形式ルーペ比較、またはサムネイルを上部の形式ボタンへドラッグして個別変更できます。',
    badgeAlpha: '透過',
    badgeAnimated: (frames) =>
      frames > 1 ? `アニメ (${frames}f → 1フレーム目)` : 'アニメ → 1フレーム目',
    badgeClamped: '上限調整',
    badgeClampedTitle: 'ブラウザのキャンバス安全上限内に収まるよう自動縮小されました',
    badgeKeptOriginal: '元画像維持',
    badgeCustomFormat: '個別指定',
    statusPending: '待機中',
    statusConverting: '変換中…',
    overrideGlobalOption: (globalLabel) => `全体設定 (${globalLabel})`,
    overrideAriaLabel: '個別出力形式の上書き',
    pkAction: 'PK',
    inspectAction: '比較',
    copyAction: 'コピー',
    copiedAction: 'コピー済',
    copyFailedNotice: 'このブラウザでは画像のクリップボードコピーに対応していません。',
    saveExt: (ext) => `.${ext} を保存`,
    retryAction: '再試行',
    removeItemAria: 'ファイルを削除',
    inspectorEyebrow: 'ビジュアル比較',
    inspectorTitle: (name) => `比較プレビュー: ${name}`,
    inspectorClose: '閉じる',
    inspectorPrev: '前へ',
    inspectorNext: '次へ',
    zoomFit: '画面に合わせる',
    zoomActual: '100% 等倍',
    holdOriginal: '長押しで元画像',
    viewingOriginalBadge: '元画像を表示中',
    originalBadge: '元画像',
    convertedBadge: '変換後',
    splitLabel: (pos) => `分割位置 ${pos}%`,
    dragHint: '画像上の分割線を直接ドラッグして比較できます',
    icoPreviewHeading: 'ICO 収録マルチサイズフレーム',
    icoPreviewHint: '書き出される .ico 内の各解像度を実際のサイズで表示',
    blitzEyebrow: 'クリップボード高速リレー',
    blitzTitle: '⌘V / Ctrl+V で貼付 → 即変換してクリップボードへ書き戻し',
    blitzSubtitle:
      'スクショ後にこの画面で ⌘V / Ctrl+V を押すだけ。ローカルゲートを通過して即座に軽量形式へ変換し、そのまま貼り付け可能にします。',
    blitzPastePrompt: '今すぐ ⌘V / Ctrl+V で画像を貼り付けてお試しください',
    blitzAutoCopyToggle: '変換後に自動でクリップボードへ書き戻す',
    blitzTrySample: 'サンプル画像でテスト',
    blitzAutoCopiedBadge: 'クリップボードにコピー済 — そのまま貼付できます！',
    blitzManualCopyHint: 'ブラウザ仕様により下のコピーボタンをクリックしてください',
    blitzHistoryTitle: (count) => `今回の変換ログ (${count})`,
    blitzTotalSaved: (size) => `累計削減: ${size}`,
    blitzClearHistory: 'ログを消去',
    hotFolderEyebrow: 'ブラウザローカル自動化',
    hotFolderTitle: 'ホットフォルダ自動変換工場',
    hotFolderSubtitle:
      'デスクトップアプリ不要。ローカルフォルダを指定してこのページを開いたままにすると、追加された画像を2秒ごとに自動変換して出力します。',
    hotFolderPipelineLabel: (fmt, quality, targetKb) =>
      targetKb && targetKb > 0
        ? `稼働パイプライン → ${fmt} (≤ ${targetKb} KB)`
        : `稼働パイプライン → ${fmt} (品質 ${quality}%)`,
    hotFolderLiveTag: 'ローカルライン待機中',
    toastCopied: '変換済み画像をクリップボードにコピーしました',
    toastDemoLoaded: (name) => `サンプルを読込: ${name}`,
    toastMismatchFixed: (label) => `出力形式を ${label} に切替えて修復を開始しました`,
  },
}

function makeSettingsKey(opts: ConversionOptions): string {
  return [
    opts.format,
    opts.quality,
    opts.targetMaxKb ?? 0,
    opts.autoDownscaleForTarget === false ? '0' : '1',
    opts.resizeMode,
    opts.scale,
    opts.maxEdge,
    opts.matteColor,
    opts.flattenAlpha ? '1' : '0',
    opts.resampling,
    opts.icoSizes.join(','),
    opts.icoFit,
    opts.gifMaxColors,
    opts.keepOriginalIfSameFormat ? '1' : '0',
  ].join('|')
}

function loadInitialWheelFormats(): ConverterOutputFormat[] {
  if (typeof window === 'undefined') return [...DEFAULT_WHEEL_FORMATS]
  try {
    const raw = window.localStorage.getItem(WHEEL_STORAGE_KEY)
    if (!raw) return [...DEFAULT_WHEEL_FORMATS]
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...DEFAULT_WHEEL_FORMATS]
    const valid = parsed.filter(
      (f): f is ConverterOutputFormat =>
        typeof f === 'string' &&
        Object.prototype.hasOwnProperty.call(CONVERTER_FORMAT_META, f),
    )
    const unique = Array.from(new Set(valid))
    if (unique.length >= 5 && unique.length <= 8) return unique
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_WHEEL_FORMATS]
}

export function ImageConverterTool({
  config,
}: ToolEngineProps<ImageConverterEngineConfig>) {
  const copy = useLocalizedCopy(CONVERTER_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  // Top-level studio mode & tactile sound preference
  const [mode, setMode] = useState<WorkbenchMode>('studio')
  const [soundEnabled, setSoundEnabled] = useState(false)
  const soundEnabledRef = useRef(false)
  soundEnabledRef.current = soundEnabled

  const playSound = useCallback(
    (kind: 'tick' | 'lock' | 'complete' | 'alert') => {
      if (soundEnabledRef.current) {
        playDialSound(kind)
      }
    },
    [],
  )

  // Core conversion settings (100% preserved & always directly accessible)
  const [targetFormat, setTargetFormat] = useState<ConverterOutputFormat>(
    config?.defaultFormat ?? 'image/webp',
  )
  const [quality, setQuality] = useState(config?.defaultQuality ?? 88)
  const [targetMaxKbDraft, setTargetMaxKbDraft] = useState('')
  const [autoDownscaleForTarget, setAutoDownscaleForTarget] = useState(true)
  const [resizeMode, setResizeMode] = useState<ResizeMode>('scale')
  const [scale, setScale] = useState(config?.defaultScale ?? 1)
  const [maxEdgePreset, setMaxEdgePreset] = useState<MaxEdgePreset>('0')
  const [customMaxEdgeDraft, setCustomMaxEdgeDraft] = useState('1600')
  const [matteColor, setMatteColor] = useState('#FFFFFF')
  const [matteHexDraft, setMatteHexDraft] = useState('#FFFFFF')
  const [flattenAlpha, setFlattenAlpha] = useState(false)
  const [icoSizes, setIcoSizes] = useState<number[]>([16, 32, 48, 256])
  const [icoFit, setIcoFit] = useState<IcoFitMode>('contain')
  const [gifMaxColors, setGifMaxColors] = useState(256)
  const [resampling, setResampling] = useState<ResamplingQuality>('smooth')
  const [keepOriginalSameFormat, setKeepOriginalSameFormat] = useState(false)
  const [naming, setNaming] = useState<NamingOptions>(DEFAULT_NAMING_OPTIONS)
  const [showAdvanced, setShowAdvanced] = useState(false)

  // Browser capability detection & on-demand Magick-WASM status
  const [webpSupported, setWebpSupported] = useState(true)
  const [avifSupported, setAvifSupported] = useState(false)
  const [fsSupported, setFsSupported] = useState(false)
  const [scanningFolder, setScanningFolder] = useState(false)
  const [magickStatus, setMagickStatus] = useState<MagickEngineStatus>(() =>
    getMagickStatus(),
  )
  const [wheelFormats, setWheelFormats] = useState<ConverterOutputFormat[]>(() =>
    loadInitialWheelFormats(),
  )
  const wheelFormatsRef = useRef<ConverterOutputFormat[]>(wheelFormats)
  wheelFormatsRef.current = wheelFormats

  // Queue, decode & conversion state
  const [items, setItems] = useState<QueueItem[]>([])
  const [decodingProgress, setDecodingProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const [rejectedNotices, setRejectedNotices] = useState<RejectedNotice[]>([])
  const [converting, setConverting] = useState(false)
  const [convertProgress, setConvertProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const [zipping, setZipping] = useState(false)
  const [queueDragging, setQueueDragging] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  // 4-Format Showdown Arena & Visual Inspector state
  const [showdownItemId, setShowdownItemId] = useState<string | null>(null)
  const [inspectedId, setInspectedId] = useState<string | null>(null)
  const [splitPos, setSplitPos] = useState(50)
  const [previewZoom, setPreviewZoom] = useState<PreviewZoom>('fit')
  const [peekingOriginal, setPeekingOriginal] = useState(false)
  const [inspectorSweepKey, setInspectorSweepKey] = useState(0)

  // Clipboard Blitz state
  const [blitzAutoCopy, setBlitzAutoCopy] = useState(true)
  const [blitzBusy, setBlitzBusy] = useState(false)
  const [blitzSweepKey, setBlitzSweepKey] = useState(0)
  const [blitzHistory, setBlitzHistory] = useState<BlitzRecord[]>([])

  // Relay scope (preserves cross-tool relay & Omni-bar routing!)
  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  // Refs for race-safe async lifecycle and airtight Blob URL cleanup
  const itemsRef = useRef<QueueItem[]>([])
  itemsRef.current = items
  const blitzHistoryRef = useRef<BlitzRecord[]>([])
  blitzHistoryRef.current = blitzHistory
  const managedUrlsRef = useRef<Set<string>>(new Set())
  const mountedRef = useRef(true)
  const runIdRef = useRef(0)
  const copiedTimerRef = useRef<number | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const compareStageRef = useRef<HTMLDivElement>(null)
  const draggingSplitRef = useRef(false)
  const modeRef = useRef<WorkbenchMode>(mode)
  modeRef.current = mode

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null)
    }, 2600)
  }, [])

  const registerUrl = useCallback((url: string) => {
    managedUrlsRef.current.add(url)
    return url
  }, [])

  const revokeManagedUrl = useCallback((url: string | null | undefined) => {
    if (!url) return
    managedUrlsRef.current.delete(url)
    URL.revokeObjectURL(url)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    setFsSupported(isFileSystemAccessSupported())
    return () => {
      mountedRef.current = false
      runIdRef.current += 1
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current)
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
      for (const item of itemsRef.current) {
        revokeDecodedSourceImage(item.source)
      }
      for (const url of managedUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
      managedUrlsRef.current.clear()
    }
  }, [])

  useEffect(() => {
    const unsub = subscribeMagickStatus(setMagickStatus)
    let active = true
    void Promise.all([detectWebpSupport(), detectAvifSupport()]).then(
      ([webp, avif]) => {
        if (!active) return
        setWebpSupported(webp)
        setAvifSupported(avif)
      },
    )
    return () => {
      active = false
      unsub()
    }
  }, [])

  const handlePinFormatToWheel = useCallback(
    (fmt: ConverterOutputFormat) => {
      const current = wheelFormatsRef.current
      if (current.includes(fmt)) {
        showToast(
          copyRef.current.toastAlreadyPinned(CONVERTER_FORMAT_META[fmt].label),
        )
        setTargetFormat(fmt)
        return
      }
      const next = [...current.slice(0, current.length - 1), fmt]
      setWheelFormats(next)
      setTargetFormat(fmt)
      try {
        window.localStorage.setItem(WHEEL_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore storage quota errors
      }
      showToast(
        copyRef.current.toastPinnedWheel(CONVERTER_FORMAT_META[fmt].label),
      )
    },
    [showToast],
  )

  const effectiveMaxEdge = useMemo(() => {
    if (maxEdgePreset !== 'custom') return Number(maxEdgePreset)
    const parsed = Number(customMaxEdgeDraft)
    if (!Number.isFinite(parsed) || parsed < 16) return 0
    return Math.min(MAX_CANVAS_EDGE, Math.round(parsed))
  }, [maxEdgePreset, customMaxEdgeDraft])

  const effectiveTargetMaxKb = useMemo(() => {
    const trimmed = targetMaxKbDraft.trim()
    if (!trimmed) return 0
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed) || parsed <= 0) return 0
    return Math.min(50_000, Math.round(parsed))
  }, [targetMaxKbDraft])

  const buildOptionsForFormat = useCallback(
    (fmt: ConverterOutputFormat): ConversionOptions => ({
      format: fmt,
      quality,
      targetMaxKb: effectiveTargetMaxKb > 0 ? effectiveTargetMaxKb : undefined,
      autoDownscaleForTarget,
      resizeMode,
      scale,
      maxEdge: effectiveMaxEdge,
      matteColor: normalizeHexColor(matteColor, '#FFFFFF'),
      flattenAlpha,
      resampling,
      icoSizes,
      icoFit,
      gifMaxColors,
      keepOriginalIfSameFormat: keepOriginalSameFormat,
      nativeWebpSupported: webpSupported,
      nativeAvifSupported: avifSupported,
    }),
    [
      quality,
      effectiveTargetMaxKb,
      autoDownscaleForTarget,
      resizeMode,
      scale,
      effectiveMaxEdge,
      matteColor,
      flattenAlpha,
      resampling,
      icoSizes,
      icoFit,
      gifMaxColors,
      keepOriginalSameFormat,
      webpSupported,
      avifSupported,
    ],
  )

  const getEffectiveFormat = useCallback(
    (item: QueueItem): ConverterOutputFormat =>
      item.formatOverride ?? targetFormat,
    [targetFormat],
  )

  // Incoming files handler (supports HEIC, SVG, standard raster, with optional direct-to-format & showdown trigger)
  const handleFiles = useCallback(
    async (
      files: File[],
      dropTargetFormat?: ConverterOutputFormat,
      openShowdown = false,
    ) => {
      if (files.length === 0) return
      clearRecentFileRelayMeta(relayTargetId)

      if (dropTargetFormat) {
        setTargetFormat(dropTargetFormat)
      }

      const loadedItems: QueueItem[] = []
      const rejected: RejectedNotice[] = []
      setDecodingProgress({ done: 0, total: files.length })

      try {
        for (let i = 0; i < files.length; i++) {
          if (!mountedRef.current) break
          const file = files[i]
          try {
            const decoded = await decodeConvertibleImage(file)
            if (!mountedRef.current) {
              revokeDecodedSourceImage(decoded)
              break
            }
            loadedItems.push({
              id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`,
              source: decoded,
              formatOverride: null,
              status: 'pending',
              result: null,
              convertedUrl: null,
              settingsKey: null,
              error: null,
            })
          } catch (err) {
            rejected.push({
              name: file.name,
              reason:
                err instanceof Error && err.message
                  ? err.message
                  : copyRef.current.decodeFailedReason,
            })
          }
          if (mountedRef.current) {
            setDecodingProgress({ done: i + 1, total: files.length })
          }
          if (i % 3 === 2) {
            await new Promise((r) => window.setTimeout(r, 0))
          }
        }
      } finally {
        if (mountedRef.current) {
          setDecodingProgress(null)
        }
      }

      if (!mountedRef.current) {
        for (const item of loadedItems) {
          revokeDecodedSourceImage(item.source)
        }
        return
      }

      if (rejected.length > 0) {
        setRejectedNotices((prev) => [...prev, ...rejected].slice(-12))
      }
      if (loadedItems.length > 0) {
        setItems((prev) => [...prev, ...loadedItems])
        if (loadedItems.some((it) => it.source.extensionMismatch)) {
          playSound('alert')
        }
        if (openShowdown) {
          setShowdownItemId(loadedItems[0].id)
        }
      }
    },
    [playSound, relayTargetId],
  )

  const handleFilesRef = useRef(handleFiles)
  handleFilesRef.current = handleFiles

  // Consume files relayed from Omni-bar or previous PaneTool tools
  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isConvertibleImageFile)
      if (valid.length > 0) {
        void handleFilesRef.current(valid)
      }
    },
    { disabled: !relayEnabled },
  )

  // Clipboard Blitz instant processor
  const processBlitzFile = useCallback(
    async (file: File) => {
      setBlitzBusy(true)
      setBlitzSweepKey((k) => k + 1)
      playSound('lock')
      try {
        const decoded = await decodeConvertibleImage(file)
        try {
          const opts = buildOptionsForFormat(targetFormat)
          const res = await convertDecodedImage(decoded, opts)
          if (!mountedRef.current) return

          const url = registerUrl(
            URL.createObjectURL(res.previewBlob ?? res.blob),
          )
          const outNameMap = buildBatchFilenames(
            [{ id: 'blitz', sourceName: file.name || 'clipboard.png', ext: res.actualExt }],
            { ...naming, addSequence: false },
          )
          const outName = outNameMap.get('blitz') ?? `converted.${res.actualExt}`

          let autoCopied = false
          if (blitzAutoCopy) {
            try {
              await copyImageBlobToClipboard(res.blob, res.previewBlob)
              autoCopied = true
            } catch {
              autoCopied = false
            }
          }

          const now = new Date()
          const hh = String(now.getHours()).padStart(2, '0')
          const mm = String(now.getMinutes()).padStart(2, '0')
          const ss = String(now.getSeconds()).padStart(2, '0')

          const record: BlitzRecord = {
            id: `blitz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name || 'clipboard.png',
            outName,
            sourceFormatLabel: decoded.sourceFormatLabel,
            targetFormatLabel: res.formatLabel,
            inputBytes: decoded.loaded.size,
            outputBytes: res.blob.size,
            width: res.width,
            height: res.height,
            blob: res.blob,
            previewBlob: res.previewBlob,
            url,
            autoCopied,
            timestamp: `${hh}:${mm}:${ss}`,
          }

          setBlitzHistory((prev) => {
            const next = [record, ...prev]
            if (next.length > 15) {
              const evicted = next.slice(15)
              for (const ev of evicted) {
                revokeManagedUrl(ev.url)
              }
              return next.slice(0, 15)
            }
            return next
          })
          playSound('complete')
          if (autoCopied) {
            showToast(copyRef.current.toastCopied)
          }
        } finally {
          revokeDecodedSourceImage(decoded)
        }
      } catch (err) {
        setCopyError(
          err instanceof Error && err.message
            ? err.message
            : copyRef.current.conversionError,
        )
      } finally {
        if (mountedRef.current) {
          setBlitzBusy(false)
        }
      }
    },
    [
      blitzAutoCopy,
      buildOptionsForFormat,
      naming,
      playSound,
      registerUrl,
      revokeManagedUrl,
      showToast,
      targetFormat,
    ],
  )

  const processBlitzRef = useRef(processBlitzFile)
  processBlitzRef.current = processBlitzFile

  // Global paste listener (Studio -> batch queue, Blitz -> instant conversion gate!)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      const clipItems = e.clipboardData?.items
      if (!clipItems) return
      const pasted: File[] = []
      for (const ci of clipItems) {
        if (ci.type.startsWith('image/')) {
          const f = ci.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length === 0) return
      e.preventDefault()
      if (modeRef.current === 'blitz') {
        void processBlitzRef.current(pasted[0])
      } else {
        void handleFilesRef.current(pasted)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  const handleTriggerDemo = useCallback(
    async (
      kind: ConverterDemoKind,
      dropTargetFormat?: ConverterOutputFormat,
      openShowdown = false,
    ) => {
      try {
        const demoFile = await generateConverterDemoFile(kind)
        if (!mountedRef.current) return
        showToast(copyRef.current.toastDemoLoaded(demoFile.name))
        if (modeRef.current === 'blitz') {
          await processBlitzFile(demoFile)
        } else {
          await handleFiles([demoFile], dropTargetFormat, openShowdown)
        }
      } catch (err) {
        setCopyError(
          err instanceof Error ? err.message : copyRef.current.decodeFailedReason,
        )
      }
    },
    [handleFiles, processBlitzFile, showToast],
  )

  const handleImportLocalFolder = useCallback(async () => {
    setScanningFolder(true)
    try {
      const dir = await pickLocalDirectory({ mode: 'read', id: 'panetool-import' })
      if (!dir) return
      const scanned = await scanDirectoryImages(dir, { includeHeic: true })
      if (scanned.length === 0) {
        showToast(copyRef.current.emptyFolderHint)
        return
      }
      await handleFiles(scanned.map((s) => s.file))
    } finally {
      if (mountedRef.current) setScanningFolder(false)
    }
  }, [handleFiles, showToast])

  const handleRejectedDrop = useCallback((files: File[]) => {
    if (files.length === 0) return
    setRejectedNotices((prev) =>
      [
        ...prev,
        ...files.map((f) => ({
          name: f.name,
          reason: copyRef.current.unsupportedFileReason,
        })),
      ].slice(-12),
    )
  }, [])

  // Stable fingerprint of the queue's item IDs + per-item format overrides
  const queuePlanSignature = useMemo(
    () => items.map((i) => `${i.id}:${i.formatOverride ?? '_'}`).join('|'),
    [items],
  )

  const globalOptionsKey = useMemo(
    () => makeSettingsKey(buildOptionsForFormat(targetFormat)),
    [buildOptionsForFormat, targetFormat],
  )

  // Incremental, sequential, race-safe conversion runner
  const runConversionPass = useCallback(
    async (forceIds?: Set<string>) => {
      const runId = ++runIdRef.current
      const snapshot = itemsRef.current
      if (snapshot.length === 0) {
        setConverting(false)
        setConvertProgress(null)
        return
      }

      const workList: Array<{
        id: string
        source: DecodedSourceImage
        options: ConversionOptions
        key: string
      }> = []

      for (const item of snapshot) {
        const effFmt = getEffectiveFormat(item)
        const opts = buildOptionsForFormat(effFmt)
        const key = makeSettingsKey(opts)
        const needsWork =
          forceIds !== undefined
            ? forceIds.has(item.id)
            : item.status !== 'done' || item.settingsKey !== key || !item.result
        if (needsWork) {
          workList.push({ id: item.id, source: item.source, options: opts, key })
        }
      }

      if (workList.length === 0) {
        setConverting(false)
        setConvertProgress(null)
        return
      }

      setConverting(true)
      setConvertProgress({ done: 0, total: workList.length })

      const workIdSet = new Set(workList.map((w) => w.id))
      setItems((prev) =>
        prev.map((item) =>
          workIdSet.has(item.id)
            ? { ...item, status: 'pending', error: null }
            : item,
        ),
      )

      let succeededAny = false

      try {
        for (let i = 0; i < workList.length; i++) {
          if (runIdRef.current !== runId || !mountedRef.current) return
          const job = workList[i]

          setItems((prev) =>
            prev.map((item) =>
              item.id === job.id ? { ...item, status: 'converting' } : item,
            ),
          )

          try {
            const res = await convertDecodedImage(job.source, job.options)
            if (runIdRef.current !== runId || !mountedRef.current) return

            const newUrl = registerUrl(
              URL.createObjectURL(res.previewBlob ?? res.blob),
            )
            const prevItem = itemsRef.current.find((it) => it.id === job.id)
            const oldUrl = prevItem?.convertedUrl ?? null

            if (!prevItem) {
              revokeManagedUrl(newUrl)
              continue
            }

            succeededAny = true
            setItems((prev) =>
              prev.map((item) =>
                item.id === job.id
                  ? {
                      ...item,
                      status: 'done',
                      result: res,
                      convertedUrl: newUrl,
                      settingsKey: job.key,
                      error: null,
                    }
                  : item,
              ),
            )
            if (oldUrl && oldUrl !== newUrl) {
              revokeManagedUrl(oldUrl)
            }
          } catch (err) {
            if (runIdRef.current !== runId || !mountedRef.current) return
            const message =
              err instanceof Error && err.message
                ? err.message
                : copyRef.current.conversionError
            setItems((prev) =>
              prev.map((item) =>
                item.id === job.id
                  ? {
                      ...item,
                      status: 'error',
                      error: message,
                      settingsKey: null,
                    }
                  : item,
              ),
            )
          }

          if (runIdRef.current === runId && mountedRef.current) {
            setConvertProgress({ done: i + 1, total: workList.length })
          }

          await new Promise((r) => window.setTimeout(r, 0))
        }
      } finally {
        if (runIdRef.current === runId && mountedRef.current) {
          setConverting(false)
          setConvertProgress(null)
          if (succeededAny) {
            setInspectorSweepKey((k) => k + 1)
            playSound('complete')
          }
        }
      }
    },
    [
      buildOptionsForFormat,
      getEffectiveFormat,
      playSound,
      registerUrl,
      revokeManagedUrl,
    ],
  )

  // Auto-convert smoothly whenever queue items or conversion settings change
  useEffect(() => {
    if (itemsRef.current.length === 0) {
      runIdRef.current += 1
      setConverting(false)
      setConvertProgress(null)
      return
    }
    const timer = window.setTimeout(() => {
      void runConversionPass()
    }, 90)
    return () => {
      window.clearTimeout(timer)
      runIdRef.current += 1
    }
  }, [queuePlanSignature, globalOptionsKey, runConversionPass])

  const handleForceReconvertAll = useCallback(() => {
    const allIds = new Set(itemsRef.current.map((i) => i.id))
    void runConversionPass(allIds)
  }, [runConversionPass])

  const handleRetryFailed = useCallback(() => {
    const failedIds = new Set(
      itemsRef.current.filter((i) => i.status === 'error').map((i) => i.id),
    )
    if (failedIds.size > 0) {
      void runConversionPass(failedIds)
    }
  }, [runConversionPass])

  const handleRetrySingle = useCallback(
    (id: string) => {
      void runConversionPass(new Set([id]))
    },
    [runConversionPass],
  )

  const handleCancelConversion = useCallback(() => {
    runIdRef.current += 1
    setConverting(false)
    setConvertProgress(null)
    setItems((prev) =>
      prev.map((item) =>
        item.status === 'converting'
          ? { ...item, status: item.result ? 'done' : 'pending' }
          : item,
      ),
    )
  }, [])

  const removeItem = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id)
      if (target) {
        revokeDecodedSourceImage(target.source)
        revokeManagedUrl(target.convertedUrl)
      }
      setItems((prev) => prev.filter((i) => i.id !== id))
      setInspectedId((prev) => (prev === id ? null : prev))
      setShowdownItemId((prev) => (prev === id ? null : prev))
    },
    [revokeManagedUrl],
  )

  const clearAll = useCallback(() => {
    runIdRef.current += 1
    setConverting(false)
    setConvertProgress(null)
    setInspectedId(null)
    setShowdownItemId(null)
    setPeekingOriginal(false)
    setCopyError(null)
    for (const item of itemsRef.current) {
      revokeDecodedSourceImage(item.source)
      revokeManagedUrl(item.convertedUrl)
    }
    setItems([])
  }, [revokeManagedUrl])

  const clearBlitzHistory = useCallback(() => {
    for (const rec of blitzHistoryRef.current) {
      revokeManagedUrl(rec.url)
    }
    setBlitzHistory([])
  }, [revokeManagedUrl])

  const setItemFormatOverride = useCallback(
    (id: string, next: ConverterOutputFormat | null) => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, formatOverride: next, settingsKey: null }
            : item,
        ),
      )
    },
    [],
  )

  // Quick 1-click scenario presets (always keep manual controls editable!)
  const applyScenarioPreset = useCallback(
    (presetId: ScenarioPresetId) => {
      playSound('tick')
      setTargetMaxKbDraft('')
      if (presetId === 'web-webp') {
        setTargetFormat('image/webp')
        setQuality(85)
        setResizeMode('scale')
        setScale(1)
        setFlattenAlpha(false)
      } else if (presetId === 'fix-jpg') {
        setTargetFormat('image/jpeg')
        setQuality(90)
        setResizeMode('scale')
        setScale(1)
        setMatteColor('#FFFFFF')
        setMatteHexDraft('#FFFFFF')
      } else if (presetId === 'hd-1920') {
        setTargetFormat('image/webp')
        setQuality(86)
        setResizeMode('maxEdge')
        setMaxEdgePreset('1920')
      } else if (presetId === 'vector-png') {
        setTargetFormat('image/png')
        setResizeMode('scale')
        setScale(2)
        setFlattenAlpha(false)
      } else if (presetId === 'favicon-ico') {
        setTargetFormat('image/x-icon')
        setIcoSizes([16, 32, 48, 256])
        setIcoFit('contain')
      }
    },
    [playSound],
  )

  // Deterministic deduplicated output filenames across the whole queue
  const batchFilenames = useMemo(() => {
    const descriptors = items.map((item) => {
      const effFmt = getEffectiveFormat(item)
      const ext = item.result?.actualExt ?? CONVERTER_FORMAT_META[effFmt].ext
      return {
        id: item.id,
        sourceName: item.source.loaded.name,
        ext,
      }
    })
    return buildBatchFilenames(descriptors, naming)
  }, [items, getEffectiveFormat, naming])

  // Summary metrics & X-Ray mismatch / EXIF counts
  const readyItems = useMemo(
    () => items.filter((i) => i.status === 'done' && i.result !== null),
    [items],
  )
  const failedItems = useMemo(
    () => items.filter((i) => i.status === 'error'),
    [items],
  )
  const mismatchedItems = useMemo(
    () => items.filter((i) => i.source.extensionMismatch),
    [items],
  )
  const exifStrippedCount = useMemo(
    () =>
      readyItems.filter(
        (i) => i.source.hasExifMetadata && !i.result?.keptOriginal,
      ).length,
    [readyItems],
  )

  const totalInputBytes = useMemo(
    () => items.reduce((acc, i) => acc + i.source.loaded.size, 0),
    [items],
  )
  const totalReadyInputBytes = useMemo(
    () => readyItems.reduce((acc, i) => acc + i.source.loaded.size, 0),
    [readyItems],
  )
  const totalOutputBytes = useMemo(
    () => readyItems.reduce((acc, i) => acc + (i.result?.blob.size ?? 0), 0),
    [readyItems],
  )
  const netDeltaBytes = totalOutputBytes - totalReadyInputBytes
  const netDeltaPct =
    totalReadyInputBytes > 0 ? (netDeltaBytes / totalReadyInputBytes) * 100 : 0

  const blitzSavedBytes = useMemo(
    () =>
      blitzHistory.reduce(
        (acc, r) => acc + Math.max(0, r.inputBytes - r.outputBytes),
        0,
      ),
    [blitzHistory],
  )

  const { opaqueAlphaCount, hasAnyOpaqueOutput } = useMemo(() => {
    let alphaOpaque = 0
    let anyOpaque = !CONVERTER_FORMAT_META[targetFormat].supportsAlpha
    for (const item of items) {
      const effFmt = getEffectiveFormat(item)
      if (!CONVERTER_FORMAT_META[effFmt].supportsAlpha) {
        anyOpaque = true
        if (item.source.hasAlpha) {
          alphaOpaque++
        }
      }
    }
    return { opaqueAlphaCount: alphaOpaque, hasAnyOpaqueOutput: anyOpaque }
  }, [items, targetFormat, getEffectiveFormat])

  // Export handlers
  const handleDownloadSingleOrZip = useCallback(async () => {
    if (readyItems.length === 0) return
    if (readyItems.length === 1) {
      const only = readyItems[0]
      const outName = batchFilenames.get(only.id) ?? only.source.loaded.name
      downloadBlob(only.result!.blob, outName)
      return
    }
    setZipping(true)
    try {
      const entries = readyItems.map((item) => ({
        name: batchFilenames.get(item.id) ?? item.source.loaded.name,
        blob: item.result!.blob,
      }))
      const zip = await createStoreZip(entries)
      const fmtTag = CONVERTER_FORMAT_META[targetFormat].ext
      downloadBlob(zip, `converted-${fmtTag}-${entries.length}.zip`)
    } finally {
      if (mountedRef.current) {
        setZipping(false)
      }
    }
  }, [readyItems, batchFilenames, targetFormat])

  const handleDownloadIndividually = useCallback(() => {
    readyItems.forEach((item, index) => {
      const outName = batchFilenames.get(item.id) ?? item.source.loaded.name
      const blob = item.result!.blob
      window.setTimeout(() => {
        downloadBlob(blob, outName)
      }, index * 160)
    })
  }, [readyItems, batchFilenames])

  const handleCopyBlob = useCallback(
    async (id: string, blob: Blob, previewBlob?: Blob | null) => {
      setCopyError(null)
      try {
        await copyImageBlobToClipboard(blob, previewBlob)
        setCopiedId(id)
        showToast(copyRef.current.toastCopied)
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current)
        }
        copiedTimerRef.current = window.setTimeout(() => {
          setCopiedId((cur) => (cur === id ? null : cur))
        }, 1800)
      } catch {
        setCopyError(copyRef.current.copyFailedNotice)
      }
    },
    [showToast],
  )

  // Local folder save & watch integration
  const processQueuedForFolder = useCallback(
    async (index: number) => {
      const item = itemsRef.current[index]
      if (!item) return null
      const effFmt = getEffectiveFormat(item)
      const outName = batchFilenames.get(item.id) ?? item.source.loaded.name
      if (item.result && item.status === 'done') {
        return { name: outName, blob: item.result.blob }
      }
      const res = await convertDecodedImage(
        item.source,
        buildOptionsForFormat(effFmt),
      )
      return { name: outName, blob: res.blob }
    },
    [getEffectiveFormat, batchFilenames, buildOptionsForFormat],
  )

  const processRawFileForWatch = useCallback(
    async (file: File) => {
      const decoded = await decodeConvertibleImage(file)
      try {
        const res = await convertDecodedImage(
          decoded,
          buildOptionsForFormat(targetFormat),
        )
        const nameMap = buildBatchFilenames(
          [{ id: 'watch', sourceName: file.name, ext: res.actualExt }],
          { ...naming, addSequence: false },
        )
        return {
          name: nameMap.get('watch') ?? file.name,
          blob: res.blob,
        }
      } finally {
        revokeDecodedSourceImage(decoded)
      }
    },
    [buildOptionsForFormat, targetFormat, naming],
  )

  // Matte hex controlled draft handlers (Guardrail #4)
  const handleMatteDraftChange = (raw: string) => {
    setMatteHexDraft(raw)
    const parsed = parseHexColor(raw)
    if (parsed) {
      setMatteColor(parsed)
    }
  }

  const handleMatteDraftBlur = () => {
    const normalized = normalizeHexColor(matteHexDraft, matteColor)
    setMatteColor(normalized)
    setMatteHexDraft(normalized)
  }

  const applyMatteSwatch = (hex: string) => {
    setMatteColor(hex)
    setMatteHexDraft(hex)
  }

  const toggleIcoSize = (size: number) => {
    setIcoSizes((prev) => {
      if (prev.includes(size)) {
        if (prev.length <= 1) return prev
        return prev.filter((s) => s !== size)
      }
      return [...prev, size].sort((a, b) => a - b)
    })
  }

  // Inspector & Showdown item lookup
  const inspectedIndex = useMemo(
    () => (inspectedId ? items.findIndex((i) => i.id === inspectedId) : -1),
    [items, inspectedId],
  )
  const inspectedItem = inspectedIndex >= 0 ? items[inspectedIndex] : null

  const showdownItem = useMemo(
    () =>
      showdownItemId
        ? items.find((i) => i.id === showdownItemId) ?? items[0] ?? null
        : null,
    [items, showdownItemId],
  )

  useEffect(() => {
    if (!inspectedId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedId(null)
        setPeekingOriginal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [inspectedId])

  const updateSplitFromClientX = (clientX: number) => {
    const el = compareStageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplitPos(Math.max(0, Math.min(100, Math.round(pct))))
  }

  const meta = CONVERTER_FORMAT_META[targetFormat]
  const scaleOptions = useMemo(() => {
    const base: number[] = [...SCALE_PRESETS]
    if (
      config?.defaultScale &&
      Number.isFinite(config.defaultScale) &&
      config.defaultScale > 0 &&
      !base.includes(config.defaultScale)
    ) {
      base.push(config.defaultScale)
      base.sort((a, b) => a - b)
    }
    return base
  }, [config?.defaultScale])

  const showSingleDownload =
    readyItems.length === 1 || (items.length === 1 && readyItems.length === 0)

  const outputFormatSummary = useMemo(() => {
    if (readyItems.length === 0) return copy.calculating
    const labels = Array.from(
      new Set(readyItems.map((i) => i.result?.formatLabel ?? meta.label)),
    )
    return labels.join(' · ')
  }, [readyItems, meta.label, copy.calculating])

  const namingPreviewExample = useMemo(() => {
    const sample = items[0]
    const sampleName = sample?.source.loaded.name ?? 'vacation.photo.png'
    const sampleExt = meta.ext
    return (
      buildBatchFilenames(
        [{ id: 'preview', sourceName: sampleName, ext: sampleExt }],
        naming,
      ).get('preview') ?? `vacation.photo.${sampleExt}`
    )
  }, [items, meta.ext, naming])

  const convertProgressPct =
    converting && convertProgress && convertProgress.total > 0
      ? Math.round((convertProgress.done / convertProgress.total) * 100)
      : 0

  return (
    <div className="space-y-4">
      {/* Top Tactile Console Mode Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-2"
        style={{ borderRadius: 'var(--pt-radius-card)' }}
      >
        <div
          role="tablist"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'studio'}
            data-active={mode === 'studio'}
            onClick={() => {
              playSound('tick')
              setMode('studio')
            }}
            className="pt-tab flex cursor-pointer items-center gap-1.5 px-3 py-1.5 pt-mono text-xs font-semibold"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{copy.modeStudio}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'blitz'}
            data-active={mode === 'blitz'}
            onClick={() => {
              playSound('tick')
              setMode('blitz')
            }}
            className="pt-tab flex cursor-pointer items-center gap-1.5 px-3 py-1.5 pt-mono text-xs font-semibold"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{copy.modeBlitz}</span>
            {blitzHistory.length > 0 && (
              <span className="ml-0.5 opacity-80">({blitzHistory.length})</span>
            )}
          </button>

          {fsSupported && (
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'hotfolder'}
              data-active={mode === 'hotfolder'}
              onClick={() => {
                playSound('tick')
                setMode('hotfolder')
              }}
              className="pt-tab flex cursor-pointer items-center gap-1.5 px-3 py-1.5 pt-mono text-xs font-semibold"
            >
              <FolderSync className="h-3.5 w-3.5" />
              <span>{copy.modeHotFolder}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fsSupported && mode === 'studio' && (
            <ToolButton
              variant="ghost"
              size="sm"
              disabled={scanningFolder}
              onClick={() => void handleImportLocalFolder()}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>
                {scanningFolder ? copy.scanningFolder : copy.openFolderBtn}
              </span>
            </ToolButton>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled
              setSoundEnabled(next)
              if (next) {
                playDialSound('tick')
              }
            }}
            title={soundEnabled ? copy.soundOn : copy.soundOff}
            className="flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-[0.72rem] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled ? copy.soundOn : copy.soundOff}
            </span>
          </button>

          {magickStatus.phase === 'ready' && (
            <ToolBadge tone="accent">
              <Zap className="h-3 w-3" />
              <span>{copy.wasmReadyBadge}</span>
            </ToolBadge>
          )}

          <ToolBadge tone="success">
            <ShieldCheck className="h-3 w-3" />
            <span>{copy.zeroUploadBadge}</span>
          </ToolBadge>
        </div>
      </div>

      {/* On-Demand ImageMagick WASM Loading Progress Strip */}
      {magickStatus.phase === 'loading' && (
        <div
          className="space-y-1.5 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <div className="flex items-center gap-2 pt-mono text-xs font-semibold text-[var(--pt-accent)]">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            <span>{copy.wasmLoadingBanner(magickStatus.progressPct)}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
            <div
              className="h-full bg-[var(--pt-accent)] transition-all duration-150"
              style={{ width: `${magickStatus.progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Mode 1: STUDIO — Signature Rotary Aperture Drop Wheel + Magnetic Format Cloud */}
      {mode === 'studio' && (
        <ConverterRotaryDial
          accept={CONVERTER_ACCEPT_STRING}
          activeFormat={targetFormat}
          wheelFormats={wheelFormats}
          nativeWebpSupported={webpSupported}
          nativeAvifSupported={avifSupported}
          magickStatus={magickStatus}
          hasItems={items.length > 0}
          converting={converting}
          convertProgressPct={convertProgressPct}
          onSelectFormat={(fmt) => setTargetFormat(fmt)}
          onPinFormatToWheel={handlePinFormatToWheel}
          onDropFiles={(files, dropFmt, openPk) =>
            void handleFiles(files, dropFmt, openPk)
          }
          onRejectedFiles={handleRejectedDrop}
          onTriggerDemo={(kind, dropFmt, openPk) =>
            void handleTriggerDemo(kind, dropFmt, openPk)
          }
          onOverrideQueueItem={(itemId, fmt) => {
            setItemFormatOverride(itemId, fmt)
            showToast(`→ ${CONVERTER_FORMAT_META[fmt].label}`)
          }}
          onPlaySound={(k) => playSound(k)}
        />
      )}

      {/* Mode 2: CLIPBOARD BLITZ — Instant Paste -> Conversion Gate -> Auto-Copy */}
      {mode === 'blitz' && (
        <ToolPanel
          eyebrow={copy.blitzEyebrow}
          title={copy.blitzTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={blitzBusy}
                onClick={() => void handleTriggerDemo('photo-detail')}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{copy.blitzTrySample}</span>
              </ToolButton>
              {blitzHistory.length > 0 && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={clearBlitzHistory}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.blitzClearHistory}</span>
                </ToolButton>
              )}
            </div>
          }
        >
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.blitzSubtitle}
            </p>

            {/* Visual Conversion Gate Stage */}
            <div
              className="relative overflow-hidden border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-5 py-7 text-center"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {blitzSweepKey > 0 && (
                <div
                  key={blitzSweepKey}
                  className="pt-conv-gate-beam"
                  aria-hidden="true"
                />
              )}

              <div className="relative z-10 flex flex-col items-center gap-2.5">
                <div className="flex items-center gap-3 pt-mono text-xs font-bold">
                  <span
                    className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 text-[var(--pt-ink-soft)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    ⌘V / Ctrl+V
                  </span>
                  <ArrowRight className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span
                    className="bg-[var(--pt-accent)] px-3 py-1 text-white"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {meta.label} {meta.lossy ? `· ${quality}%` : ''}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span
                    className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 text-[var(--pt-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <ClipboardCheck className="mr-1 inline h-3.5 w-3.5 text-[var(--pt-success,var(--pt-accent))]" />
                    Clipboard
                  </span>
                </div>

                <div className="text-sm font-bold text-[var(--pt-ink)]">
                  {blitzBusy ? (
                    <span className="inline-flex items-center gap-2 text-[var(--pt-accent)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{copy.statusConverting}</span>
                    </span>
                  ) : (
                    copy.blitzPastePrompt
                  )}
                </div>

                <div className="mt-1">
                  <ToolToggle
                    checked={blitzAutoCopy}
                    onChange={setBlitzAutoCopy}
                    label={copy.blitzAutoCopyToggle}
                  />
                </div>
              </div>
            </div>

            {blitzHistory.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="pt-mono font-bold text-[var(--pt-ink)]">
                    {copy.blitzHistoryTitle(blitzHistory.length)}
                  </span>
                  <ToolBadge tone="success">
                    <AnimatedMetricValue
                      text={copy.blitzTotalSaved(formatBytes(blitzSavedBytes))}
                    />
                  </ToolBadge>
                </div>

                <div className="space-y-2">
                  {blitzHistory.map((rec) => {
                    const pct =
                      rec.inputBytes > 0
                        ? ((rec.outputBytes - rec.inputBytes) / rec.inputBytes) *
                          100
                        : 0
                    return (
                      <div
                        key={rec.id}
                        className="pt-conv-row-enter pt-row-card flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={rec.url}
                            alt={rec.outName}
                            className="h-11 w-11 shrink-0 rounded-lg border border-[var(--pt-border)] object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                              <span className="truncate">{rec.outName}</span>
                              <ToolBadge tone={pct <= 0 ? 'success' : 'neutral'}>
                                {pct <= 0
                                  ? `${pct.toFixed(0)}%`
                                  : `+${pct.toFixed(0)}%`}
                              </ToolBadge>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
                              <span>{rec.timestamp}</span>
                              <span>·</span>
                              <span>
                                {rec.sourceFormatLabel} → {rec.targetFormatLabel}
                              </span>
                              <span>·</span>
                              <span>
                                {formatBytes(rec.inputBytes)} →{' '}
                                <strong className="text-[var(--pt-ink)]">
                                  {formatBytes(rec.outputBytes)}
                                </strong>
                              </span>
                            </div>
                            <div className="mt-0.5 text-[0.7rem]">
                              {rec.autoCopied ? (
                                <span className="font-semibold text-[var(--pt-success,var(--pt-accent))]">
                                  ✓ {copy.blitzAutoCopiedBadge}
                                </span>
                              ) : (
                                <span className="text-[var(--pt-ink-muted)]">
                                  {copy.blitzManualCopyHint}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <ToolButton
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              void handleCopyBlob(
                                rec.id,
                                rec.blob,
                                rec.previewBlob,
                              )
                            }
                          >
                            {copiedId === rec.id ? (
                              <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                            ) : (
                              <Clipboard className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {copiedId === rec.id
                                ? copy.copiedAction
                                : copy.copyAction}
                            </span>
                          </ToolButton>
                          <ToolButton
                            variant="primary"
                            size="sm"
                            onClick={() => downloadBlob(rec.blob, rec.outName)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              {copy.saveExt(
                                CONVERTER_FORMAT_META[targetFormat].ext,
                              )}
                            </span>
                          </ToolButton>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </ToolPanel>
      )}

      {/* Mode 3: HOT FOLDER FACTORY — Visual Local Pipeline Console */}
      {mode === 'hotfolder' && (
        <ToolPanel
          eyebrow={copy.hotFolderEyebrow}
          title={copy.hotFolderTitle}
          actions={
            <ToolBadge tone="accent">
              <span className="pt-conv-beacon mr-1 inline-block h-2 w-2 rounded-full bg-[var(--pt-accent)]" />
              <span>{copy.hotFolderLiveTag}</span>
            </ToolBadge>
          }
        >
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.hotFolderSubtitle}
            </p>

            {/* Visual Conveyor Pipeline Preview */}
            <div
              className="relative overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                  <FolderOpen className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span>/input-folder</span>
                </div>

                <div className="relative flex h-8 flex-1 items-center justify-center overflow-hidden rounded-full border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 min-w-[160px]">
                  <span className="pt-conv-conveyor-card absolute flex items-center gap-1 rounded-full bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[0.68rem] font-bold text-white shadow-sm">
                    <span>HEIC / PNG</span>
                    <ArrowRight className="h-3 w-3" />
                    <span>{meta.label}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-accent)]">
                  <FolderSync className="h-4 w-4" />
                  <span>/panetool-output</span>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
                <span>
                  {copy.hotFolderPipelineLabel(
                    meta.label,
                    quality,
                    effectiveTargetMaxKb,
                  )}
                </span>
                <span>{copy.zeroUploadBadge}</span>
              </div>
            </div>

            <LocalFolderActionButtons
              itemCount={items.length}
              processQueuedItem={processQueuedForFolder}
              processRawFile={processRawFileForWatch}
              disabled={converting}
              includeHeic
            />
          </div>
        </ToolPanel>
      )}

      {/* Decoding / Rejected / Error / X-Ray Banners */}
      {decodingProgress && (
        <div
          className="flex items-center gap-2.5 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 pt-mono text-xs font-semibold text-[var(--pt-accent)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span>
            {copy.decodingBanner(decodingProgress.done, decodingProgress.total)}
          </span>
        </div>
      )}

      {/* Fake-Extension X-Ray Alert Sticker Banner */}
      {mismatchedItems.length > 0 && mode === 'studio' && (
        <div
          className="pt-conv-sticker flex flex-wrap items-center justify-between gap-3 border-2 border-[#F59E0B] bg-[var(--pt-surface-elevated)] px-4 py-3 shadow-sm"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[var(--pt-ink)]">
                <span>{copy.mismatchBannerTitle(mismatchedItems.length)}</span>
                <span
                  className="bg-[#F5E648] px-2 py-0.5 pt-mono text-[0.68rem] font-extrabold text-[#0B0B0C]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  X-RAY DETECTED
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.mismatchBannerDetail(
                  mismatchedItems[0].source.loaded.name,
                  mismatchedItems[0].source.claimedExt ?? '?',
                  mismatchedItems[0].source.sourceFormatLabel,
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => {
                playSound('lock')
                setTargetFormat('image/jpeg')
                setKeepOriginalSameFormat(false)
                showToast(copy.toastMismatchFixed('JPEG'))
              }}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{copy.mismatchFixJpg}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => {
                playSound('lock')
                setTargetFormat('image/png')
                setKeepOriginalSameFormat(false)
                showToast(copy.toastMismatchFixed('PNG'))
              }}
            >
              <span>{copy.mismatchFixPng}</span>
            </ToolButton>
          </div>
        </div>
      )}

      {rejectedNotices.length > 0 && (
        <div
          className="flex flex-wrap items-start justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <div className="flex min-w-0 items-start gap-2">
            <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
            <div className="min-w-0 space-y-1">
              <div className="font-semibold text-[var(--pt-danger)]">
                {copy.rejectedBannerTitle(rejectedNotices.length)}
              </div>
              <ul className="space-y-0.5 pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
                {rejectedNotices.map((n, idx) => (
                  <li key={`${n.name}-${idx}`} className="truncate">
                    {n.name} — {n.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() => setRejectedNotices([])}
          >
            <X className="h-3.5 w-3.5" />
            <span>{copy.dismiss}</span>
          </ToolButton>
        </div>
      )}

      {copyError && (
        <div
          className="flex items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <span>{copyError}</span>
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() => setCopyError(null)}
          >
            <X className="h-3.5 w-3.5" />
          </ToolButton>
        </div>
      )}

      {/* Primary Settings Panel — 目标格式、画质与尺寸 + 高级选项 (100% Preserved!) */}
      <ToolPanel
        eyebrow={copy.targetEyebrow}
        title={copy.targetTitle}
        actions={
          items.length > 0 && (
            <>
              <ToolButton
                variant={showdownItem ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => {
                  playSound('tick')
                  setShowdownItemId((cur) => (cur ? null : items[0]?.id ?? null))
                }}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>
                  {showdownItem ? copy.showdownBtnActive : copy.showdownBtn}
                </span>
              </ToolButton>

              {converting ? (
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCancelConversion}
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>{copy.cancel}</span>
                </ToolButton>
              ) : (
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleForceReconvertAll}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{copy.reconvert}</span>
                </ToolButton>
              )}

              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => void handleDownloadSingleOrZip()}
                disabled={converting || zipping || readyItems.length === 0}
              >
                {showSingleDownload ? (
                  <Download className="h-3.5 w-3.5" />
                ) : (
                  <Package className="h-3.5 w-3.5" />
                )}
                <span>
                  {zipping
                    ? copy.packagingZip
                    : showSingleDownload
                      ? copy.downloadSingle(
                          readyItems[0]?.result?.actualExt ??
                            CONVERTER_FORMAT_META[
                              items[0] ? getEffectiveFormat(items[0]) : targetFormat
                            ].ext,
                        )
                      : copy.downloadZip(readyItems.length)}
                </span>
              </ToolButton>

              {readyItems.length >= 2 && (
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadIndividually}
                  disabled={converting || zipping}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadIndividually}</span>
                </ToolButton>
              )}

              <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            </>
          )
        }
      >
        <div className="space-y-4">
          {/* 1-Click Scenario Recipe Chips (single swipeable row on mobile) */}
          <div className="pt-conv-hscroll flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="shrink-0 pt-mono text-[0.72rem] font-semibold text-[var(--pt-ink-muted)]">
              {copy.presetsLabel}
            </span>
            {(
              [
                'web-webp',
                'fix-jpg',
                'hd-1920',
                'vector-png',
                'favicon-ico',
              ] as const
            ).map((pid) => {
              const p = copy.presets[pid]
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => applyScenarioPreset(pid)}
                  className="flex shrink-0 cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>{p.label}</span>
                  <span className="hidden pt-mono text-[0.65rem] text-[var(--pt-ink-muted)] md:inline">
                    · {p.hint}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Target Format Selector: compact pinned tabs + all-20 dropdown (no mobile button wall!) */}
          <ToolField label={copy.targetFormatLabel}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div
                role="radiogroup"
                aria-label={copy.targetFormatLabel}
                className="pt-conv-hscroll flex flex-1 flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
              >
                {wheelFormats.map((fmt) => {
                  const active = targetFormat === fmt
                  const fmtMeta = CONVERTER_FORMAT_META[fmt]
                  const isWasm =
                    fmtMeta.engine === 'wasm' ||
                    (fmt === 'image/avif' && !avifSupported) ||
                    (fmt === 'image/webp' && !webpSupported)
                  return (
                    <button
                      key={fmt}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-active={active}
                      onClick={() => {
                        playSound('tick')
                        setTargetFormat(fmt)
                      }}
                      className="pt-tab inline-flex shrink-0 cursor-pointer items-center gap-1 px-2.5 py-1.5 text-center pt-mono text-xs font-semibold"
                    >
                      <span>{fmtMeta.label}</span>
                      {isWasm && <Zap className="h-2.5 w-2.5 opacity-75" />}
                    </button>
                  )
                })}
              </div>

              <ToolSelect
                size="sm"
                aria-label={copy.targetFormatLabel}
                value={targetFormat}
                onChange={(e) => {
                  playSound('tick')
                  setTargetFormat(e.target.value as ConverterOutputFormat)
                }}
                className="w-full sm:w-auto sm:max-w-full sm:shrink-0"
              >
                {ALL_CONVERTER_FORMATS.map((fmt) => {
                  const fmtMeta = CONVERTER_FORMAT_META[fmt]
                  return (
                    <option key={fmt} value={fmt}>
                      .{fmtMeta.ext.toUpperCase()} ({fmtMeta.label})
                    </option>
                  )
                })}
              </ToolSelect>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.formatHints[targetFormat]}
            </p>
          </ToolField>

          {/* Alpha -> Opaque contextual warning */}
          {opaqueAlphaCount > 0 && (
            <div
              className="flex items-start gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs leading-relaxed text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              <span>{copy.alphaMatteWarning(opaqueAlphaCount, matteColor)}</span>
            </div>
          )}

          {/* Target File Size Cap (e.g. <= 200 KB / 500 KB) */}
          {targetFormat !== 'image/x-icon' && (
            <ToolField
              label={copy.targetCapLabel}
              hint={copy.targetCapHint}
              actions={
                effectiveTargetMaxKb > 0 ? (
                  <ToolBadge tone="success">
                    ≤ {effectiveTargetMaxKb} KB
                  </ToolBadge>
                ) : undefined
              }
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-active={effectiveTargetMaxKb === 0}
                  onClick={() => {
                    playSound('tick')
                    setTargetMaxKbDraft('')
                  }}
                  className="pt-tab cursor-pointer px-2.5 py-1 pt-mono text-xs font-semibold"
                >
                  {copy.targetCapOff}
                </button>
                {TARGET_KB_PRESETS.map((preset) => {
                  const active = effectiveTargetMaxKb === preset.kb
                  return (
                    <button
                      key={preset.kb}
                      type="button"
                      data-active={active}
                      onClick={() => {
                        playSound('tick')
                        setTargetMaxKbDraft(active ? '' : String(preset.kb))
                      }}
                      className="pt-tab cursor-pointer px-2.5 py-1 pt-mono text-xs font-semibold"
                    >
                      ≤ {preset.label}
                    </button>
                  )
                })}

                <div className="flex items-center gap-1.5">
                  <ToolInput
                    size="sm"
                    type="number"
                    min={10}
                    max={50000}
                    inputMode="numeric"
                    aria-label={copy.targetCapLabel}
                    placeholder={copy.targetCapPlaceholder}
                    value={targetMaxKbDraft}
                    onChange={(e) => setTargetMaxKbDraft(e.target.value)}
                    onBlur={() => {
                      const trimmed = targetMaxKbDraft.trim()
                      if (!trimmed) {
                        setTargetMaxKbDraft('')
                        return
                      }
                      const parsed = Number(trimmed)
                      if (!Number.isFinite(parsed) || parsed <= 0) {
                        setTargetMaxKbDraft('')
                      } else {
                        setTargetMaxKbDraft(
                          String(Math.min(50_000, Math.round(parsed))),
                        )
                      }
                    }}
                    className="w-28"
                  />
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    KB
                  </span>
                </div>

                {effectiveTargetMaxKb > 0 && (
                  <div className="ml-auto">
                    <ToolToggle
                      checked={autoDownscaleForTarget}
                      onChange={setAutoDownscaleForTarget}
                      label={copy.targetCapAutoDownscale}
                    />
                  </div>
                )}
              </div>
            </ToolField>
          )}

          {/* Core 3-column Controls */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Column 1: Format-specific encoder controls */}
            {meta.lossy ? (
              <ToolField
                label={copy.qualityLabel(quality)}
                hint={
                  effectiveTargetMaxKb > 0
                    ? copy.qualityAutoByTarget(effectiveTargetMaxKb)
                    : undefined
                }
              >
                <div
                  className={
                    effectiveTargetMaxKb > 0
                      ? 'opacity-55 transition-opacity'
                      : 'transition-opacity'
                  }
                >
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={quality}
                    disabled={effectiveTargetMaxKb > 0}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[var(--pt-accent)]"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {QUALITY_PRESETS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        data-active={quality === q && effectiveTargetMaxKb === 0}
                        onClick={() => {
                          playSound('tick')
                          setTargetMaxKbDraft('')
                          setQuality(q)
                        }}
                        className="pt-tab cursor-pointer px-2 py-0.5 pt-mono text-[0.72rem]"
                      >
                        {q}%
                      </button>
                    ))}
                  </div>
                </div>
              </ToolField>
            ) : targetFormat === 'image/x-icon' ? (
              <ToolField label={copy.icoSizesLabel} hint={copy.icoSizesHint}>
                <div className="flex flex-wrap gap-1.5">
                  {ICO_SIZE_CHOICES.map((sz) => {
                    const active = icoSizes.includes(sz)
                    return (
                      <button
                        key={sz}
                        type="button"
                        data-active={active}
                        onClick={() => toggleIcoSize(sz)}
                        className="pt-tab cursor-pointer px-2 py-1 pt-mono text-[0.72rem] font-semibold"
                      >
                        {sz}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.icoFitLabel}:
                  </span>
                  <ToolSelect
                    size="sm"
                    value={icoFit}
                    onChange={(e) => setIcoFit(e.target.value as IcoFitMode)}
                    className="w-auto max-w-full"
                  >
                    <option value="contain">{copy.icoFitContain}</option>
                    <option value="cover">{copy.icoFitCover}</option>
                  </ToolSelect>
                </div>
              </ToolField>
            ) : targetFormat === 'image/gif' ? (
              <ToolField label={copy.gifColorsLabel} hint={copy.gifColorsHint}>
                <div className="flex gap-1.5">
                  {GIF_COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      data-active={gifMaxColors === c}
                      onClick={() => setGifMaxColors(c)}
                      className="pt-tab flex-1 cursor-pointer px-2 py-1.5 pt-mono text-xs font-semibold"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </ToolField>
            ) : (
              <ToolField label={copy.qualityLosslessTitle}>
                <div
                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs leading-relaxed text-[var(--pt-ink-muted)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {targetFormat === 'image/png'
                    ? copy.qualityPngNote
                    : targetFormat === 'image/bmp'
                      ? copy.qualityBmpNote
                      : copy.qualityWasmLosslessNote(meta.label)}
                </div>
              </ToolField>
            )}

            {/* Column 2: Output Sizing / Rasterization */}
            <ToolField
              label={copy.sizingLabel}
              actions={
                <div className="flex gap-1">
                  <button
                    type="button"
                    data-active={resizeMode === 'scale'}
                    onClick={() => setResizeMode('scale')}
                    className="pt-tab cursor-pointer px-2 py-0.5 pt-mono text-[0.7rem]"
                  >
                    {copy.sizingModeScale}
                  </button>
                  <button
                    type="button"
                    data-active={resizeMode === 'maxEdge'}
                    onClick={() => setResizeMode('maxEdge')}
                    className="pt-tab cursor-pointer px-2 py-0.5 pt-mono text-[0.7rem]"
                  >
                    {copy.sizingModeMaxEdge}
                  </button>
                </div>
              }
            >
              {resizeMode === 'scale' ? (
                <ToolSelect
                  value={String(scale)}
                  disabled={targetFormat === 'image/x-icon'}
                  onChange={(e) => setScale(Number(e.target.value))}
                >
                  {scaleOptions.map((s) => (
                    <option key={s} value={String(s)}>
                      {copy.scaleOption(s)}
                    </option>
                  ))}
                </ToolSelect>
              ) : (
                <div className="space-y-2">
                  <ToolSelect
                    value={maxEdgePreset}
                    disabled={targetFormat === 'image/x-icon'}
                    onChange={(e) =>
                      setMaxEdgePreset(e.target.value as MaxEdgePreset)
                    }
                  >
                    <option value="0">{copy.maxEdgeOriginal}</option>
                    <option value="3840">{copy.maxEdge3840}</option>
                    <option value="2560">{copy.maxEdge2560}</option>
                    <option value="1920">{copy.maxEdge1920}</option>
                    <option value="1280">{copy.maxEdge1280}</option>
                    <option value="800">{copy.maxEdge800}</option>
                    <option value="512">{copy.maxEdge512}</option>
                    <option value="custom">{copy.maxEdgeCustom}</option>
                  </ToolSelect>
                  {maxEdgePreset === 'custom' && (
                    <div className="flex items-center gap-2">
                      <ToolInput
                        size="sm"
                        type="number"
                        min={16}
                        max={MAX_CANVAS_EDGE}
                        placeholder={copy.customMaxEdgePlaceholder}
                        value={customMaxEdgeDraft}
                        onChange={(e) => setCustomMaxEdgeDraft(e.target.value)}
                        onBlur={() => {
                          const n = Number(customMaxEdgeDraft)
                          if (!Number.isFinite(n) || n < 16) {
                            setCustomMaxEdgeDraft('1600')
                          } else {
                            setCustomMaxEdgeDraft(
                              String(Math.min(MAX_CANVAS_EDGE, Math.round(n))),
                            )
                          }
                        }}
                      />
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        px
                      </span>
                    </div>
                  )}
                </div>
              )}
            </ToolField>

            {/* Column 3: Background Matte */}
            <ToolField
              label={copy.matteLabel}
              hint={
                meta.supportsAlpha
                  ? copy.matteOptionalHint
                  : copy.matteRequiredHint
              }
            >
              {meta.supportsAlpha && (
                <div className="mb-1.5">
                  <ToolToggle
                    checked={flattenAlpha}
                    onChange={setFlattenAlpha}
                    label={copy.flattenAlphaToggle}
                  />
                </div>
              )}
              {(!meta.supportsAlpha || flattenAlpha || hasAnyOpaqueOutput) && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={matteColor}
                      onChange={(e) =>
                        applyMatteSwatch(e.target.value.toUpperCase())
                      }
                      aria-label={copy.matteLabel}
                      className="h-9 w-11 shrink-0 cursor-pointer border border-[var(--pt-border)]"
                    />
                    <ToolInput
                      size="sm"
                      value={matteHexDraft}
                      onChange={(e) => handleMatteDraftChange(e.target.value)}
                      onBlur={handleMatteDraftBlur}
                      placeholder="#FFFFFF"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {MATTE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => applyMatteSwatch(hex)}
                        title={hex}
                        className={`flex cursor-pointer items-center gap-1 border px-1.5 py-0.5 pt-mono text-[0.68rem] ${
                          matteColor === hex
                            ? 'border-[var(--pt-accent)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] text-[var(--pt-ink-muted)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--pt-border)]"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{hex}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </ToolField>
          </div>

          {/* Collapsible Advanced Drawer */}
          <div className="border-t border-[var(--pt-border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className="flex w-full cursor-pointer items-center justify-between gap-2 text-left pt-mono text-xs font-semibold text-[var(--pt-ink-soft)] hover:text-[var(--pt-accent)]"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>{copy.advancedToggle}</span>
              </span>
              {showAdvanced ? (
                <ChevronUp className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <ToolField label={copy.namingPrefixLabel}>
                    <ToolInput
                      size="sm"
                      value={naming.prefix}
                      placeholder={copy.namingPrefixPlaceholder}
                      onChange={(e) =>
                        setNaming((prev) => ({
                          ...prev,
                          prefix: e.target.value,
                        }))
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.namingSuffixLabel}>
                    <ToolInput
                      size="sm"
                      value={naming.suffix}
                      placeholder={copy.namingSuffixPlaceholder}
                      onChange={(e) =>
                        setNaming((prev) => ({
                          ...prev,
                          suffix: e.target.value,
                        }))
                      }
                    />
                  </ToolField>
                  <ToolField label={copy.resamplingLabel}>
                    <ToolSelect
                      size="sm"
                      value={resampling}
                      onChange={(e) =>
                        setResampling(e.target.value as ResamplingQuality)
                      }
                    >
                      <option value="smooth">{copy.resamplingSmooth}</option>
                      <option value="pixelated">
                        {copy.resamplingPixelated}
                      </option>
                    </ToolSelect>
                  </ToolField>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <ToolToggle
                      checked={naming.addSequence}
                      onChange={(checked) =>
                        setNaming((prev) => ({ ...prev, addSequence: checked }))
                      }
                      label={copy.namingSequenceToggle}
                    />
                    <ToolToggle
                      checked={keepOriginalSameFormat}
                      onChange={setKeepOriginalSameFormat}
                      label={copy.keepOriginalSameFormatToggle}
                    />
                  </div>
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {copy.namingPreviewLabel(namingPreviewExample)}
                  </span>
                </div>

                {keepOriginalSameFormat && (
                  <p className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.keepOriginalSameFormatHint}
                  </p>
                )}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              <span className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <span>{copy.exifPrivacyNotice}</span>
              </span>
              {exifStrippedCount > 0 && (
                <ToolBadge tone="success">
                  <ShieldCheck className="h-3 w-3" />
                  <span>{copy.exifBatchPill(exifStrippedCount)}</span>
                </ToolBadge>
              )}
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Studio Queue Outputs & Visual Arenas */}
      {mode === 'studio' && items.length > 0 && (
        <>
          {/* Batch Summary Stats with Odometer Roll-Up */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.statFiles}
              value={`${readyItems.length} / ${items.length}`}
              sub={
                converting && convertProgress
                  ? copy.statFilesSubConverting(
                      convertProgress.done,
                      convertProgress.total,
                    )
                  : copy.statFilesSubDone(readyItems.length, failedItems.length)
              }
            />
            <StatTile
              label={copy.statTotalInput}
              value={formatBytes(totalInputBytes)}
              sub={copy.statInputSub(items.length)}
            />
            <StatTile
              label={copy.statTotalOutput}
              value={
                readyItems.length > 0 ? (
                  <AnimatedMetricValue text={formatBytes(totalOutputBytes)} />
                ) : (
                  '…'
                )
              }
              sub={outputFormatSummary}
            />
            <StatTile
              label={copy.statNetChange}
              value={
                readyItems.length > 0 ? (
                  <AnimatedMetricValue
                    text={`${netDeltaPct <= 0 ? '' : '+'}${netDeltaPct.toFixed(1)}%`}
                  />
                ) : (
                  '…'
                )
              }
              sub={
                readyItems.length > 0
                  ? netDeltaBytes <= 0
                    ? copy.savedBytes(formatBytes(-netDeltaBytes))
                    : copy.largerBy(formatBytes(netDeltaBytes))
                  : ''
              }
            />
          </div>

          {/* 4-Format (+ Optional JXL) Showdown Arena with 2x/4x Sync Loupe */}
          {showdownItem && (
            <FormatShowdownArena
              source={showdownItem.source}
              baseOptions={buildOptionsForFormat(targetFormat)}
              activeFormat={targetFormat}
              onSelectFormat={(fmt) => {
                playSound('lock')
                setTargetFormat(fmt)
              }}
              onDownloadCandidate={(_fmt, blob, ext) => {
                const stem =
                  showdownItem.source.loaded.name.replace(/\.[^.]+$/, '') ||
                  'image'
                downloadBlob(blob, `${stem}.${ext}`)
              }}
              onClose={() => setShowdownItemId(null)}
            />
          )}

          {/* Relay Bar */}
          {readyItems.length > 0 && (
            <ImageRelayBar
              currentToolId="image-converter"
              disabled={converting}
              getOutputFiles={() =>
                readyItems.map((i) => {
                  const outName =
                    batchFilenames.get(i.id) ?? i.source.loaded.name
                  return new File([i.result!.blob], outName, {
                    type: i.result!.actualMime || getEffectiveFormat(i),
                  })
                })
              }
            />
          )}

          {/* Visual Split-Compare / ICO Multi-Size Inspector */}
          {inspectedItem && (
            <ToolPanel
              eyebrow={copy.inspectorEyebrow}
              title={copy.inspectorTitle(inspectedItem.source.loaded.name)}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  {items.length > 1 && (
                    <>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={inspectedIndex <= 0}
                        onClick={() => {
                          setPeekingOriginal(false)
                          setInspectedId(items[inspectedIndex - 1]?.id ?? null)
                        }}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>{copy.inspectorPrev}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={inspectedIndex >= items.length - 1}
                        onClick={() => {
                          setPeekingOriginal(false)
                          setInspectedId(items[inspectedIndex + 1]?.id ?? null)
                        }}
                      >
                        <span>{copy.inspectorNext}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </ToolButton>
                    </>
                  )}

                  {inspectedItem.result &&
                    !inspectedItem.result.icoSizesUsed && (
                      <>
                        <ToolButton
                          variant={
                            previewZoom === 'actual' ? 'primary' : 'ghost'
                          }
                          size="sm"
                          onClick={() =>
                            setPreviewZoom((z) =>
                              z === 'fit' ? 'actual' : 'fit',
                            )
                          }
                        >
                          {previewZoom === 'actual' ? (
                            <Minimize2 className="h-3.5 w-3.5" />
                          ) : (
                            <Maximize2 className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {previewZoom === 'actual'
                              ? copy.zoomFit
                              : copy.zoomActual}
                          </span>
                        </ToolButton>

                        <ToolButton
                          variant={peekingOriginal ? 'primary' : 'secondary'}
                          size="sm"
                          onPointerDown={() => setPeekingOriginal(true)}
                          onPointerUp={() => setPeekingOriginal(false)}
                          onPointerLeave={() => setPeekingOriginal(false)}
                          onPointerCancel={() => setPeekingOriginal(false)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{copy.holdOriginal}</span>
                        </ToolButton>
                      </>
                    )}

                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setInspectedId(null)
                      setPeekingOriginal(false)
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{copy.inspectorClose}</span>
                  </ToolButton>
                </div>
              }
            >
              {inspectedItem.result?.icoSizesUsed ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                    <span className="font-semibold text-[var(--pt-ink)]">
                      {copy.icoPreviewHeading}
                    </span>
                    <span>{copy.icoPreviewHint}</span>
                  </div>
                  <CheckerboardStage className="min-h-[180px] flex-wrap gap-6 p-6">
                    {inspectedItem.result.icoSizesUsed.map((sz) => (
                      <div key={sz} className="flex flex-col items-center gap-2">
                        <div
                          className="flex items-center justify-center border border-[var(--pt-border)]"
                          style={{
                            width: Math.min(sz, 128),
                            height: Math.min(sz, 128),
                            backgroundColor: flattenAlpha
                              ? matteColor
                              : 'transparent',
                          }}
                        >
                          <img
                            src={inspectedItem.source.loaded.url}
                            alt={`${sz}×${sz}`}
                            style={{
                              width: Math.min(sz, 128),
                              height: Math.min(sz, 128),
                              objectFit: icoFit,
                              imageRendering:
                                resampling === 'pixelated'
                                  ? 'pixelated'
                                  : 'auto',
                            }}
                          />
                        </div>
                        <span className="pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
                          {sz}×{sz} px
                        </span>
                      </div>
                    ))}
                  </CheckerboardStage>
                </div>
              ) : (
                <div className="space-y-3">
                  <CheckerboardStage
                    className={
                      previewZoom === 'actual'
                        ? 'min-h-[280px] max-h-[480px] items-start justify-start overflow-auto'
                        : 'min-h-[280px]'
                    }
                  >
                    <div
                      ref={compareStageRef}
                      onPointerDown={(e) => {
                        if (peekingOriginal) return
                        draggingSplitRef.current = true
                        e.currentTarget.setPointerCapture(e.pointerId)
                        updateSplitFromClientX(e.clientX)
                      }}
                      onPointerMove={(e) => {
                        if (!draggingSplitRef.current) return
                        updateSplitFromClientX(e.clientX)
                      }}
                      onPointerUp={() => {
                        draggingSplitRef.current = false
                      }}
                      onPointerCancel={() => {
                        draggingSplitRef.current = false
                      }}
                      className={`relative inline-block touch-none overflow-hidden select-none ${
                        peekingOriginal ? 'cursor-default' : 'cursor-ew-resize'
                      } ${
                        previewZoom === 'actual'
                          ? 'max-w-none'
                          : 'max-h-[420px] max-w-full'
                      }`}
                    >
                      <img
                        src={
                          peekingOriginal
                            ? inspectedItem.source.loaded.url
                            : (inspectedItem.convertedUrl ??
                              inspectedItem.source.loaded.url)
                        }
                        alt={inspectedItem.source.loaded.name}
                        draggable={false}
                        className={
                          previewZoom === 'actual'
                            ? 'block max-w-none'
                            : 'block max-h-[420px] max-w-full object-contain'
                        }
                        style={
                          previewZoom === 'actual'
                            ? {
                                width:
                                  inspectedItem.result?.width ??
                                  inspectedItem.source.loaded.width,
                                height:
                                  inspectedItem.result?.height ??
                                  inspectedItem.source.loaded.height,
                              }
                            : undefined
                        }
                      />

                      {/* Subtle conversion-gate sweep whenever converted output refreshes */}
                      {inspectorSweepKey > 0 && !peekingOriginal && (
                        <div
                          key={inspectorSweepKey}
                          className="pt-conv-gate-beam"
                          aria-hidden="true"
                        />
                      )}

                      {!peekingOriginal && inspectedItem.convertedUrl && (
                        <>
                          <div
                            className="pointer-events-none absolute inset-0 overflow-hidden"
                            style={{
                              clipPath: `inset(0 ${100 - splitPos}% 0 0)`,
                            }}
                          >
                            <img
                              src={inspectedItem.source.loaded.url}
                              alt={copy.originalBadge}
                              draggable={false}
                              className="block h-full w-full object-contain"
                            />
                          </div>
                          <div
                            className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                            style={{ left: `${splitPos}%` }}
                          >
                            <span className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)] shadow">
                              <MoveHorizontal className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </>
                      )}

                      {peekingOriginal ? (
                        <span className="pointer-events-none absolute top-2 left-2 bg-black/75 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                          {copy.viewingOriginalBadge} ·{' '}
                          {formatBytes(inspectedItem.source.loaded.size)}
                        </span>
                      ) : (
                        <>
                          <span className="pointer-events-none absolute top-2 left-2 bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                            {copy.originalBadge} ·{' '}
                            {inspectedItem.source.sourceFormatLabel} ·{' '}
                            {formatBytes(inspectedItem.source.loaded.size)}
                          </span>
                          <span className="pointer-events-none absolute top-2 right-2 bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                            {copy.convertedBadge} ·{' '}
                            {inspectedItem.result
                              ? `${inspectedItem.result.formatLabel} · ${formatBytes(inspectedItem.result.blob.size)}`
                              : '…'}
                          </span>
                        </>
                      )}
                    </div>
                  </CheckerboardStage>

                  <div className="flex flex-wrap items-center gap-3">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                    <span className="pt-label shrink-0">
                      {copy.splitLabel(splitPos)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPos}
                      onChange={(e) => setSplitPos(Number(e.target.value))}
                      className="min-w-[140px] flex-1 accent-[var(--pt-accent)]"
                    />
                    <span className="hidden text-xs text-[var(--pt-ink-muted)] sm:inline">
                      {copy.dragHint}
                    </span>
                  </div>
                </div>
              )}
            </ToolPanel>
          )}

          {/* Batch Queue List */}
          <ToolPanel
            eyebrow={copy.queueEyebrow}
            title={copy.queueTitle(items.length)}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {converting && convertProgress && (
                  <ToolBadge tone="accent">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>
                      {copy.convertingProgress(
                        convertProgress.done,
                        convertProgress.total,
                      )}
                    </span>
                  </ToolBadge>
                )}
                {failedItems.length > 0 && !converting && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleRetryFailed}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.retryFailed(failedItems.length)}</span>
                  </ToolButton>
                )}
              </div>
            }
          >
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setQueueDragging(true)
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setQueueDragging(false)
                }
              }}
              onDrop={(e) => {
                e.preventDefault()
                setQueueDragging(false)
                if (e.dataTransfer.files?.length) {
                  const all = Array.from(e.dataTransfer.files)
                  const valid = all.filter(isConvertibleImageFile)
                  const invalid = all.filter((f) => !isConvertibleImageFile(f))
                  if (invalid.length > 0) handleRejectedDrop(invalid)
                  if (valid.length > 0) void handleFiles(valid)
                }
              }}
              className={`space-y-2.5 transition-colors ${
                queueDragging
                  ? 'rounded-lg outline-2 outline-dashed outline-[var(--pt-accent)] outline-offset-4'
                  : ''
              }`}
            >
              {converting && convertProgress && convertProgress.total > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                  <div
                    className="h-full bg-[var(--pt-accent)] transition-all duration-150"
                    style={{ width: `${convertProgressPct}%` }}
                  />
                </div>
              )}

              <p className="text-xs text-[var(--pt-ink-muted)]">
                {copy.dropMoreHint}
              </p>

              {items.map((item, idx) => {
                const effFmt = getEffectiveFormat(item)
                const effMeta = CONVERTER_FORMAT_META[effFmt]
                const outExt = item.result?.actualExt ?? effMeta.ext
                const outName =
                  batchFilenames.get(item.id) ?? item.source.loaded.name
                const isInspected = inspectedId === item.id
                const isShowdown = showdownItem?.id === item.id
                const ratio =
                  item.result && item.source.loaded.size > 0
                    ? ((item.result.blob.size - item.source.loaded.size) /
                        item.source.loaded.size) *
                      100
                    : 0
                const previewDims = computeTargetDimensions(
                  item.source.loaded.width,
                  item.source.loaded.height,
                  resizeMode,
                  scale,
                  effectiveMaxEdge,
                )

                return (
                  <div
                    key={item.id}
                    style={
                      {
                        '--pt-row-delay': `${Math.min(idx * 35, 240)}ms`,
                      } as React.CSSProperties
                    }
                    className={`pt-conv-row-enter pt-row-card flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-colors ${
                      isInspected || isShowdown
                        ? 'border-[var(--pt-accent)]'
                        : ''
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {/* Draggable Thumbnail — flick onto any format pill above! */}
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move'
                          e.dataTransfer.setData(
                            CONVERTER_QUEUE_ITEM_DRAG_MIME,
                            item.id,
                          )
                          playSound('tick')
                        }}
                        className="group relative flex shrink-0 items-center gap-1"
                      >
                        <GripVertical className="hidden h-3.5 w-3.5 cursor-grab text-[var(--pt-ink-muted)] opacity-50 group-hover:opacity-100 sm:block" />
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedId((cur) =>
                              cur === item.id ? null : item.id,
                            )
                          }
                          title={copy.inspectAction}
                          className="relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden border border-[var(--pt-border)] transition-transform hover:scale-105"
                          style={{
                            backgroundColor: 'var(--pt-surface-alt)',
                            backgroundImage:
                              'linear-gradient(45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.16) 75%)',
                            backgroundSize: '10px 10px',
                            backgroundPosition:
                              '0 0, 0 5px, 5px -5px, -5px 0px',
                          }}
                        >
                          <img
                            src={
                              item.convertedUrl && !item.result?.icoSizesUsed
                                ? item.convertedUrl
                                : item.source.loaded.url
                            }
                            alt={item.source.loaded.name}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                          <span className="max-w-[200px] truncate sm:max-w-[260px]">
                            {item.source.loaded.name}
                          </span>
                          <ArrowRight className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                          <span className="max-w-[200px] truncate text-[var(--pt-accent)] sm:max-w-[260px]">
                            {outName}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                          <ToolBadge tone="neutral">
                            {item.source.sourceFormatLabel}
                          </ToolBadge>

                          {item.source.extensionMismatch && (
                            <ToolBadge tone="danger">
                              <ShieldAlert className="h-2.5 w-2.5" />
                              <span>
                                {copy.badgeFakeExt(
                                  item.source.claimedExt ?? '?',
                                  item.source.sourceFormatLabel,
                                )}
                              </span>
                            </ToolBadge>
                          )}

                          {item.source.hasExifMetadata &&
                            item.status === 'done' &&
                            !item.result?.keptOriginal && (
                              <ToolBadge tone="success">
                                <ShieldCheck className="h-2.5 w-2.5" />
                                <span>{copy.badgeExifStripped}</span>
                              </ToolBadge>
                            )}

                          {item.source.hasAlpha && (
                            <ToolBadge tone="accent2">
                              <Layers className="h-2.5 w-2.5" />
                              <span>{copy.badgeAlpha}</span>
                            </ToolBadge>
                          )}

                          {item.source.isAnimated && (
                            <ToolBadge tone="neutral">
                              {copy.badgeAnimated(item.source.frameCount)}
                            </ToolBadge>
                          )}

                          {item.formatOverride && (
                            <ToolBadge tone="accent">
                              {copy.badgeCustomFormat}
                            </ToolBadge>
                          )}

                          {item.result?.clamped && (
                            <span title={copy.badgeClampedTitle}>
                              <ToolBadge tone="danger">
                                {copy.badgeClamped}
                              </ToolBadge>
                            </span>
                          )}

                          {item.result?.keptOriginal && (
                            <ToolBadge tone="neutral">
                              {copy.badgeKeptOriginal}
                            </ToolBadge>
                          )}

                          <span>
                            {item.result?.icoSizesUsed
                              ? `ICO (${item.result.icoSizesUsed.join('/')}px)`
                              : effFmt === 'image/x-icon'
                                ? `ICO (${icoSizes.join('/')}px)`
                                : `${item.result?.width ?? previewDims.width} × ${item.result?.height ?? previewDims.height} px`}
                          </span>

                          <span>·</span>
                          <span>{formatBytes(item.source.loaded.size)}</span>
                          <span>→</span>
                          <span className="font-semibold text-[var(--pt-ink)]">
                            {item.status === 'converting'
                              ? copy.statusConverting
                              : item.status === 'pending'
                                ? copy.statusPending
                                : item.result
                                  ? formatBytes(item.result.blob.size)
                                  : '—'}
                          </span>

                          {item.status === 'done' && item.result && (
                            <ToolBadge tone={ratio <= 0 ? 'success' : 'neutral'}>
                              {ratio <= 0
                                ? `${ratio.toFixed(0)}%`
                                : `+${ratio.toFixed(0)}%`}
                            </ToolBadge>
                          )}

                          {item.status === 'done' &&
                            item.result &&
                            effectiveTargetMaxKb > 0 &&
                            effFmt !== 'image/x-icon' &&
                            (item.result.targetMet ? (
                              <ToolBadge tone="success">
                                <Check className="h-2.5 w-2.5" />
                                <span>
                                  {copy.targetCapMetBadge(
                                    effectiveTargetMaxKb,
                                    item.result.qualityUsed ?? null,
                                    Boolean(item.result.autoDownscaled),
                                  )}
                                </span>
                              </ToolBadge>
                            ) : item.result.targetMissed ? (
                              <ToolBadge tone="danger">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                <span>
                                  {copy.targetCapMissedBadge(
                                    effectiveTargetMaxKb,
                                  )}
                                </span>
                              </ToolBadge>
                            ) : null)}
                        </div>

                        {item.error && (
                          <div className="mt-1 pt-mono text-xs text-[var(--pt-danger)]">
                            {item.error}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Per-item Format Override + Action Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolSelect
                        size="sm"
                        aria-label={copy.overrideAriaLabel}
                        value={item.formatOverride ?? '__global__'}
                        onChange={(e) => {
                          const val = e.target.value
                          setItemFormatOverride(
                            item.id,
                            val === '__global__'
                              ? null
                              : (val as ConverterOutputFormat),
                          )
                        }}
                        className="w-auto max-w-full"
                      >
                        <option value="__global__">
                          {copy.overrideGlobalOption(meta.label)}
                        </option>
                        {ALL_CONVERTER_FORMATS.map((fmt) => (
                          <option key={fmt} value={fmt}>
                            {CONVERTER_FORMAT_META[fmt].label}
                          </option>
                        ))}
                      </ToolSelect>

                      <ToolButton
                        variant={isShowdown ? 'primary' : 'ghost'}
                        size="sm"
                        title={copy.showdownBtn}
                        onClick={() => {
                          playSound('tick')
                          setShowdownItemId((cur) =>
                            cur === item.id ? null : item.id,
                          )
                        }}
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">
                          {copy.pkAction}
                        </span>
                      </ToolButton>

                      <ToolButton
                        variant={isInspected ? 'primary' : 'ghost'}
                        size="sm"
                        disabled={!item.result}
                        title={copy.inspectAction}
                        onClick={() =>
                          setInspectedId((cur) =>
                            cur === item.id ? null : item.id,
                          )
                        }
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">
                          {copy.inspectAction}
                        </span>
                      </ToolButton>

                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={!item.result}
                        title={copy.copyAction}
                        onClick={() =>
                          item.result &&
                          void handleCopyBlob(
                            item.id,
                            item.result.blob,
                            item.result.previewBlob,
                          )
                        }
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                        ) : (
                          <Clipboard className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden md:inline">
                          {copiedId === item.id
                            ? copy.copiedAction
                            : copy.copyAction}
                        </span>
                      </ToolButton>

                      {item.status === 'error' ? (
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRetrySingle(item.id)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{copy.retryAction}</span>
                        </ToolButton>
                      ) : (
                        <ToolButton
                          variant="primary"
                          size="sm"
                          disabled={!item.result}
                          onClick={() =>
                            item.result &&
                            downloadBlob(item.result.blob, outName)
                          }
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.saveExt(outExt)}</span>
                        </ToolButton>
                      )}

                      <ToolButton
                        variant="ghost"
                        size="sm"
                        aria-label={copy.removeItemAria}
                        title={copy.removeItemAria}
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                )
              })}
            </div>
          </ToolPanel>

          {/* Quick Local Folder Direct-Save Bar in Studio mode too */}
          <LocalFolderActionButtons
            itemCount={items.length}
            processQueuedItem={processQueuedForFolder}
            processRawFile={processRawFileForWatch}
            disabled={converting}
            includeHeic
          />
        </>
      )}

      {/* Subtle Floating Toast Feedback */}
      {toastMsg && (
        <div className="pointer-events-none fixed right-4 bottom-4 z-50">
          <div
            className="pt-conv-toast flex items-center gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3.5 py-2 pt-mono text-xs font-semibold text-[var(--pt-ink)] shadow-lg"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}
    </div>
  )
}
