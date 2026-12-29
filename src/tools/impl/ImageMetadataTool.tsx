import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileCode2,
  ImagePlus,
  Layers,
  MapPin,
  MoveHorizontal,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  canvasToBlob,
  createSampleImageFile,
  detectWebpSupport,
  downloadBlob,
  extFromMime,
  formatBytes,
  gcdInt,
  inspectImageMetadata,
  loadImageFromFile,
  revokeLoadedImage,
  stripJpegMetadataLossless,
} from '#/tools/image/imageUtils'
import type { ImageMetadataReport, LoadedImage } from '#/tools/image/imageUtils'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

const AUTO_DATA_URI_LIMIT = 2 * 1024 * 1024 // 2 MB
const MAX_CANVAS_PIXELS = 16_000_000 // Safari / iOS ~16.7 MP safe ceiling
const MAX_CANVAS_DIM = 8192
const DEMO_PHOTO_URL = '/demo/bg-remover/portrait-orig.webp'

const CHECKERBOARD_STYLE = {
  backgroundColor: 'var(--pt-surface-alt)',
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const

type InspectorTab = 'metadata' | 'segments' | 'embed'

type StripMethodId =
  | 'lossless-jpeg'
  | 'lossless-jpeg-icc'
  | 'reencode-jpeg-oriented'
  | 'reencode-webp'
  | 'reencode-png'

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

function buildCleanFilename(name: string, mime: string): string {
  const base = name.replace(/\.[^.]+$/, '') || 'image'
  const ext = extFromMime(mime)
  return `${base}-clean.${ext}`
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function isMetadataSegment(seg: string): boolean {
  if (/^APP([1-9]|1[0-3])\b/.test(seg)) {
    return !seg.includes('ICC_PROFILE')
  }
  return (
    seg.startsWith('COM') ||
    seg === 'tEXt' ||
    seg === 'iTXt' ||
    seg === 'zTXt' ||
    seg === 'eXIf' ||
    seg === 'EXIF' ||
    seg === 'XMP '
  )
}

/**
 * Injects a synthetic, spec-compliant APP1 EXIF + GPS + COM block right after
 * JPEG SOI (`FF D8`) so users clicking "Try with sample photo" can immediately
 * inspect realistic EXIF/GPS tags and verify lossless metadata stripping.
 */
function buildSyntheticExifJpeg(jpegBytes: Uint8Array): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes
  }

  const enc = new TextEncoder()
  const parts: number[] = []
  const pushU16 = (v: number) => {
    parts.push((v >>> 8) & 0xff, v & 0xff)
  }
  const pushU32 = (v: number) => {
    parts.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff)
  }

  // Build Big-Endian ('MM') TIFF buffer
  // Header: 8 bytes ('MM', 0x002A, offset to IFD0 = 8)
  type EntrySpec =
    | { tag: number; type: 2; ascii: string }
    | { tag: number; type: 3; short: number }
    | { tag: number; type: 4; long: number }
    | { tag: number; type: 5; rationals: Array<[number, number]> }

  const ifd0Entries: EntrySpec[] = [
    { tag: 0x010f, type: 2, ascii: 'Apple' },
    { tag: 0x0110, type: 2, ascii: 'iPhone 16 Pro' },
    { tag: 0x0112, type: 3, short: 1 },
    { tag: 0x0131, type: 2, ascii: 'iOS 18.4' },
    { tag: 0x0132, type: 2, ascii: '2026:10:18 16:42:10' },
    // Placeholders for ExifIFD (0x8769) and GPSIFD (0x8825) filled below
  ]

  const exifEntries: EntrySpec[] = [
    { tag: 0x829a, type: 5, rationals: [[1, 250]] }, // Exposure 1/250 s
    { tag: 0x829d, type: 5, rationals: [[18, 10]] }, // f/1.8
    { tag: 0x8827, type: 3, short: 125 }, // ISO 125
    { tag: 0x9003, type: 2, ascii: '2026:10:18 16:42:10' },
    { tag: 0x920a, type: 5, rationals: [[240, 10]] }, // 24.0 mm
    { tag: 0xa434, type: 2, ascii: 'iPhone 16 Pro back camera 24mm f/1.78' },
  ]

  // Tokyo Tower synthetic demo coords: 35° 39' 30.89" N, 139° 44' 43.56" E, 42.5m
  const gpsEntries: EntrySpec[] = [
    { tag: 0x0001, type: 2, ascii: 'N' },
    { tag: 0x0002, type: 5, rationals: [[35, 1], [39, 1], [3089, 100]] },
    { tag: 0x0003, type: 2, ascii: 'E' },
    { tag: 0x0004, type: 5, rationals: [[139, 1], [44, 1], [4356, 100]] },
    { tag: 0x0005, type: 3, short: 0 },
    { tag: 0x0006, type: 5, rationals: [[425, 10]] },
  ]

  const ifdSize = (count: number) => 2 + count * 12 + 4
  const ifd0Offset = 8
  const ifd0TotalCount = ifd0Entries.length + 2
  const exifOffset = ifd0Offset + ifdSize(ifd0TotalCount)
  const gpsOffset = exifOffset + ifdSize(exifEntries.length)
  let dataCursor = gpsOffset + ifdSize(gpsEntries.length)

  const extraData: number[] = []
  const writeIfd = (entries: EntrySpec[]) => {
    pushU16(entries.length)
    for (const e of entries) {
      pushU16(e.tag)
      pushU16(e.type)
      if (e.type === 2) {
        const raw = enc.encode(`${e.ascii}\0`)
        pushU32(raw.length)
        if (raw.length <= 4) {
          for (let i = 0; i < 4; i++) parts.push(raw[i] ?? 0)
        } else {
          pushU32(dataCursor)
          for (const b of raw) extraData.push(b)
          if (raw.length % 2 === 1) extraData.push(0)
          dataCursor += raw.length + (raw.length % 2)
        }
      } else if (e.type === 3) {
        pushU32(1)
        pushU16(e.short)
        pushU16(0)
      } else if (e.type === 4) {
        pushU32(1)
        pushU32(e.long)
      } else {
        pushU32(e.rationals.length)
        pushU32(dataCursor)
        for (const [n, d] of e.rationals) {
          extraData.push((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)
          extraData.push((d >>> 24) & 0xff, (d >>> 16) & 0xff, (d >>> 8) & 0xff, d & 0xff)
          dataCursor += 8
        }
      }
    }
    pushU32(0) // next IFD offset = 0
  }

  // TIFF Header ('MM', 42, 8)
  parts.push(0x4d, 0x4d, 0x00, 0x2a)
  pushU32(ifd0Offset)

  writeIfd([
    ...ifd0Entries,
    { tag: 0x8769, type: 4, long: exifOffset },
    { tag: 0x8825, type: 4, long: gpsOffset },
  ])
  writeIfd(exifEntries)
  writeIfd(gpsEntries)
  for (const b of extraData) parts.push(b)

  const exifHeader = enc.encode('Exif\0\0')
  const app1PayloadLen = exifHeader.length + parts.length
  const app1SegLen = app1PayloadLen + 2

  const commentBytes = enc.encode('Sample photo with synthetic EXIF & GPS for PaneTool demo')
  const comSegLen = commentBytes.length + 2

  const out = new Uint8Array(2 + 2 + app1SegLen + 2 + comSegLen + (jpegBytes.length - 2))
  let p = 0
  // SOI
  out[p++] = 0xff
  out[p++] = 0xd8
  // APP1
  out[p++] = 0xff
  out[p++] = 0xe1
  out[p++] = (app1SegLen >>> 8) & 0xff
  out[p++] = app1SegLen & 0xff
  out.set(exifHeader, p)
  p += exifHeader.length
  out.set(parts, p)
  p += parts.length
  // COM
  out[p++] = 0xff
  out[p++] = 0xfe
  out[p++] = (comSegLen >>> 8) & 0xff
  out[p++] = comSegLen & 0xff
  out.set(commentBytes, p)
  p += commentBytes.length
  // Remainder of original JPEG
  out.set(jpegBytes.subarray(2), p)
  return out
}

interface ImageMetadataCopy {
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  addImages: string
  clearAll: string
  relayedBadge: string
  trySampleBtn: string
  loadingSample: string
  satScrubTitle: string
  satScrubHint: string
  satInspectTitle: string
  satInspectHint: string
  demoRawBadge: string
  demoCleanBadge: string
  demoGpsTag: string
  demoCameraTag: string
  demoDateTag: string
  demoStrippedCallout: string
  tabMetadata: string
  tabSegments: string
  tabEmbed: string
  stripOptionsBtn: string
  stripAllMetadata: string
  cleaning: string
  downloadClean: string
  downloadCleanImage: string
  hasAlpha: string
  opaque: string
  gpsFound: string
  exifFound: string
  privacyClean: string
  metadataFieldCount: (count: number) => string
  privacyDescription: string
  bakeOrientationToggle: string
  bakeOrientationHint: (orientation: number) => string
  bakeOrientationWarning: string
  preserveIccToggle: string
  preserveIccShort: string
  bakeRotationShort: string
  locationExposed: string
  copyCoords: string
  openInMap: string
  altitudeLabel: (m: string) => string
  metadataStripped: string
  stripMethods: Record<StripMethodId, string>
  detectedFieldsHeading: string
  copyMetadataJson: string
  noMetadataFound: string
  expandValue: string
  collapseValue: string
  metadataFieldLabels: Record<string, string>
  colorTypeLabels: Record<string, string>
  binarySegmentsHeading: string
  segmentLegendStripped: string
  segmentLegendKept: string
  moreSegments: (count: number) => string
  showFewerSegments: string
  payloadLengthLabel: string
  charCount: (formatted: string) => string
  largeFileDataUriNote: (size: string) => string
  generateDataUriBtn: string
  generatingDataUri: string
  loadError: (names: string) => string
  stripError: string
  canvasLimitError: string
  dataUriError: string
  previewAlt: string
  demoOriginalAlt: string
  demoCleanAlt: string
  localPrivacyFooter: string
}

const IMAGE_METADATA_COPY: Record<LocaleId, ImageMetadataCopy> = {
  en: {
    uploadCta: 'Upload or Drop Photos',
    dropWhisper: 'Inspect EXIF & GPS · Strip losslessly · Batch JPG/PNG/WebP · ⌘V paste',
    dropOverlayTitle: 'Release to inspect EXIF & metadata',
    addImages: 'Add',
    clearAll: 'Clear',
    relayedBadge: 'Relayed',
    trySampleBtn: 'Try sample photo with EXIF',
    loadingSample: 'Loading…',
    satScrubTitle: 'Lossless Scrub',
    satScrubHint: 'Removes APP1–APP13 & GPS',
    satInspectTitle: 'What It Reads',
    satInspectHint: 'Jump straight to a view',
    demoRawBadge: 'Raw Photo · GPS & EXIF',
    demoCleanBadge: 'Cleaned · 0 Tags',
    demoGpsTag: 'GPS 35.6586° N, 139.7454° E',
    demoCameraTag: 'iPhone 16 Pro · 24mm f/1.8',
    demoDateTag: '2026-10-18 16:42 · APP1 EXIF',
    demoStrippedCallout: 'EXIF & GPS Stripped · Lossless',
    tabMetadata: 'EXIF & Tags',
    tabSegments: 'Chunks',
    tabEmbed: 'Base64',
    stripOptionsBtn: 'Strip Options',
    stripAllMetadata: 'Strip Metadata',
    cleaning: 'Cleaning…',
    downloadClean: 'Download Clean',
    downloadCleanImage: 'Download Clean Image',
    hasAlpha: 'Alpha',
    opaque: 'Opaque',
    gpsFound: 'GPS Exposed',
    exifFound: 'EXIF Found',
    privacyClean: 'Clean',
    metadataFieldCount: (count) => `${count} fields`,
    privacyDescription:
      'Removes hidden camera EXIF tags, GPS coordinates, software tags, and text comments. For upright JPEG files, PaneTool strips APP1–APP13 & COM segments losslessly without re-compressing pixels.',
    bakeOrientationToggle: 'Bake EXIF orientation & strip (recommended)',
    bakeOrientationHint: (orientation) =>
      `Rotated JPEG detected (EXIF Orientation = ${orientation}). Baking applies upright rotation to pixels so portrait photos stay upright after stripping EXIF.`,
    bakeOrientationWarning:
      'Raw lossless strip removes Orientation without rotating pixels — some viewers may display this photo sideways.',
    preserveIccToggle: 'Preserve ICC color profile (Display P3 / AdobeRGB)',
    preserveIccShort: 'Preserve ICC',
    bakeRotationShort: 'Bake Rotation',
    locationExposed: 'Location Exposed',
    copyCoords: 'Copy Coords',
    openInMap: 'Open Map',
    altitudeLabel: (m) => `Alt ${m} m`,
    metadataStripped: 'Metadata Stripped',
    stripMethods: {
      'lossless-jpeg': 'Lossless JPEG segment strip (zero re-encoding)',
      'lossless-jpeg-icc': 'Lossless JPEG segment strip (ICC color profile preserved)',
      'reencode-jpeg-oriented':
        'Orientation baked into upright pixels & all EXIF/GPS removed (JPEG 95%)',
      'reencode-webp': 'Clean WebP re-encode (metadata removed)',
      'reencode-png': 'Clean PNG re-encode (metadata removed)',
    },
    detectedFieldsHeading: 'Detected Metadata',
    copyMetadataJson: 'Copy JSON',
    noMetadataFound: 'No camera EXIF or embedded text metadata found in this file.',
    expandValue: 'Expand',
    collapseValue: 'Collapse',
    metadataFieldLabels: {},
    colorTypeLabels: {},
    binarySegmentsHeading: 'Binary Segments / Chunks',
    segmentLegendStripped: 'Metadata (stripped)',
    segmentLegendKept: 'Image / Color (kept)',
    moreSegments: (count) => `+${count} more`,
    showFewerSegments: 'Show fewer',
    payloadLengthLabel: 'Base64 payload length',
    charCount: (formatted) => `${formatted} chars`,
    largeFileDataUriNote: (size) =>
      `This file is ${size}. Auto-encoding Base64 is deferred for files over 2 MB to keep the page responsive.`,
    generateDataUriBtn: 'Generate Base64 Data URI',
    generatingDataUri: 'Encoding Base64…',
    loadError: (names) => `Could not decode image file(s): ${names}`,
    stripError: 'Failed to strip metadata from this image.',
    canvasLimitError:
      'Image exceeds the browser 16 MP canvas re-encode limit. Resize first or disable orientation baking for lossless JPEG stripping.',
    dataUriError: 'Failed to read file as Base64 Data URI.',
    previewAlt: 'Inspected image preview',
    demoOriginalAlt: 'Sample photo with exposed EXIF and GPS tags',
    demoCleanAlt: 'Sample photo with EXIF and GPS metadata cleanly removed',
    localPrivacyFooter: '100% local in your browser — photos & GPS never leave your device.',
  },
  'zh-CN': {
    uploadCta: '选择或拖入照片（支持批量）',
    dropWhisper: '查看 EXIF 与 GPS 定位 · 无损清除隐私信息 · ⌘V 直接粘贴 · 免费无水印',
    dropOverlayTitle: '松手即可检测 EXIF 与隐私元数据',
    addImages: '添加图片',
    clearAll: '清空',
    relayedBadge: '接力载入',
    trySampleBtn: '用含 EXIF 示例图试一下',
    loadingSample: '载入中…',
    satScrubTitle: '无损隐私清除',
    satScrubHint: '剥离 APP1–APP13 与 GPS',
    satInspectTitle: '解析与导出',
    satInspectHint: '选择默认查看视图',
    demoRawBadge: '原图 · 含 GPS 与 EXIF',
    demoCleanBadge: '已清理 · 0 敏感标签',
    demoGpsTag: 'GPS 35.6586° N, 139.7454° E',
    demoCameraTag: 'iPhone 16 Pro · 24mm f/1.8',
    demoDateTag: '2026-10-18 16:42 · APP1 EXIF',
    demoStrippedCallout: 'EXIF 与 GPS 已无损擦除',
    tabMetadata: 'EXIF 标签',
    tabSegments: '数据段',
    tabEmbed: 'Base64',
    stripOptionsBtn: '清理选项',
    stripAllMetadata: '清除元数据',
    cleaning: '清理中…',
    downloadClean: '下载纯净图',
    downloadCleanImage: '下载纯净图片',
    hasAlpha: '含透明',
    opaque: '不透明',
    gpsFound: '含 GPS 定位',
    exifFound: '含 EXIF',
    privacyClean: '无敏感信息',
    metadataFieldCount: (count) => `${count} 项字段`,
    privacyDescription:
      '移除隐藏的相机 EXIF 标签、GPS 坐标、软件信息与文本注释。对于正向 JPEG 文件，PaneTool 会无损剥离 APP1–APP13 与 COM 数据段，无需重新压缩像素。',
    bakeOrientationToggle: '固化旋转方向并清除元数据（推荐）',
    bakeOrientationHint: (orientation) =>
      `检测到带旋转标记的 JPEG（EXIF Orientation = ${orientation}）。开启固化会将正确朝向写入像素，避免清除 EXIF 后竖拍照片倒转 90°。`,
    bakeOrientationWarning:
      '直接无损剥离会删除方向标记而不旋转像素，部分软件可能将此照片横置显示。',
    preserveIccToggle: '保留 ICC 色彩配置文件（防止 P3 / AdobeRGB 偏色）',
    preserveIccShort: '保留 ICC',
    bakeRotationShort: '固化朝向',
    locationExposed: '位置信息外泄',
    copyCoords: '复制坐标',
    openInMap: '地图查看',
    altitudeLabel: (m) => `海拔 ${m} m`,
    metadataStripped: '已清除元数据',
    stripMethods: {
      'lossless-jpeg': 'JPEG 无损数据段剥离（零重编码）',
      'lossless-jpeg-icc': 'JPEG 无损数据段剥离（已保留 ICC 色彩配置）',
      'reencode-jpeg-oriented':
        '已将照片朝向固化到像素并移除全部 EXIF/GPS（JPEG 95%）',
      'reencode-webp': '纯净 WebP 重新编码（已移除全部元数据）',
      'reencode-png': '纯净 PNG 重新编码（已移除全部元数据）',
    },
    detectedFieldsHeading: '检测到的元数据',
    copyMetadataJson: '复制 JSON',
    noMetadataFound: '未在此文件中检测到相机 EXIF 或内嵌文本元数据。',
    expandValue: '展开',
    collapseValue: '收起',
    metadataFieldLabels: {
      'Camera Make': '相机品牌',
      'Camera Model': '相机型号',
      Orientation: '图像方向',
      'X Resolution': '水平分辨率',
      'Y Resolution': '垂直分辨率',
      Software: '处理软件',
      'Modify Date': '修改时间',
      Artist: '作者',
      Copyright: '版权信息',
      'Exposure Time': '曝光时间',
      'F-Number': '光圈值',
      'ISO Speed': 'ISO 感光度',
      'Date Taken': '拍摄时间',
      'Date Digitized': '数字化时间',
      'Focal Length': '焦距',
      'EXIF Width': 'EXIF 宽度',
      'EXIF Height': 'EXIF 高度',
      'Lens Make': '镜头品牌',
      'Lens Model': '镜头型号',
      'JPEG Comment': 'JPEG 注释',
      'Bit Depth': '位深度',
      'Color Type': '色彩类型',
      DPI: 'DPI',
    },
    colorTypeLabels: {
      Grayscale: '灰度',
      'Indexed Palette': '索引调色板',
      'Grayscale + Alpha': '灰度 + Alpha',
    },
    binarySegmentsHeading: '二进制数据段 / 数据块',
    segmentLegendStripped: '元数据（将被剥离）',
    segmentLegendKept: '图像 / 色彩（保留）',
    moreSegments: (count) => `其余 +${count} 项`,
    showFewerSegments: '收起',
    payloadLengthLabel: 'Base64 载荷长度',
    charCount: (formatted) => `${formatted} 字符`,
    largeFileDataUriNote: (size) =>
      `当前文件大小为 ${size}。超过 2 MB 的图片默认延迟生成 Base64，以免卡顿页面。`,
    generateDataUriBtn: '按需生成 Base64 Data URI',
    generatingDataUri: '正在编码 Base64…',
    loadError: (names) => `无法解码以下图片文件：${names}`,
    stripError: '清除图片元数据失败，请重试。',
    canvasLimitError:
      '图片像素超过浏览器 16 MP Canvas 渲染安全上限，请先缩小分辨率或关闭方向固化以使用无损剥离。',
    dataUriError: '读取文件为 Base64 Data URI 失败。',
    previewAlt: '待检测图片预览',
    demoOriginalAlt: '含 EXIF 与 GPS 定位标签的示例原图',
    demoCleanAlt: '已清除 EXIF 与 GPS 隐私信息的示例图',
    localPrivacyFooter: '全程在本地浏览器处理，照片与 GPS 坐标绝不上传服务器。',
  },
  ja: {
    uploadCta: '写真を選択 / ドロップ（複数可）',
    dropWhisper: 'EXIF・GPS をローカル解析 · 無劣化メタデータ削除 · ⌘V 貼り付け対応',
    dropOverlayTitle: 'ドロップして EXIF・メタデータを解析',
    addImages: '追加',
    clearAll: 'クリア',
    relayedBadge: 'リレー読込',
    trySampleBtn: 'EXIF 付きサンプルで試す',
    loadingSample: '読込中…',
    satScrubTitle: '無劣化削除',
    satScrubHint: 'APP1–APP13・GPS を除去',
    satInspectTitle: '解析・書き出し',
    satInspectHint: '表示タブを選択',
    demoRawBadge: '元画像 · GPS・EXIF あり',
    demoCleanBadge: '削除済み · タグ 0 件',
    demoGpsTag: 'GPS 35.6586° N, 139.7454° E',
    demoCameraTag: 'iPhone 16 Pro · 24mm f/1.8',
    demoDateTag: '2026-10-18 16:42 · APP1 EXIF',
    demoStrippedCallout: 'EXIF・GPS を無劣化削除済み',
    tabMetadata: 'EXIF 情報',
    tabSegments: 'チャンク',
    tabEmbed: 'Base64',
    stripOptionsBtn: '削除オプション',
    stripAllMetadata: 'メタデータ削除',
    cleaning: '削除中…',
    downloadClean: 'クリーン保存',
    downloadCleanImage: 'クリーン画像をダウンロード',
    hasAlpha: '透過あり',
    opaque: '不透明',
    gpsFound: 'GPS 検出',
    exifFound: 'EXIF 検出',
    privacyClean: 'クリーン',
    metadataFieldCount: (count) => `${count} 項目`,
    privacyDescription:
      'カメラの EXIF タグ・GPS 座標・ソフトウェア情報・テキストコメントを除去します。回転不要な JPEG では画素を再圧縮せず APP1〜APP13 および COM セグメントを無劣化で削除します。',
    bakeOrientationToggle: 'EXIF の向きを画素に焼き込んで削除（推奨）',
    bakeOrientationHint: (orientation) =>
      `回転タグ付き JPEG を検出しました（EXIF Orientation = ${orientation}）。向きを焼き込むことで EXIF 削除後も縦写真が横向きにならず正しく表示されます。`,
    bakeOrientationWarning:
      '無劣化削除では Orientation タグのみ消えるため、縦写真が90°回転して表示される場合があります。',
    preserveIccToggle: 'ICC カラープロファイルを保持（Display P3 / AdobeRGB）',
    preserveIccShort: 'ICC 保持',
    bakeRotationShort: '向きを焼き込む',
    locationExposed: '位置情報あり',
    copyCoords: '座標をコピー',
    openInMap: '地図で開く',
    altitudeLabel: (m) => `標高 ${m} m`,
    metadataStripped: 'メタデータ削除完了',
    stripMethods: {
      'lossless-jpeg': 'JPEG セグメント無劣化削除（再エンコードなし）',
      'lossless-jpeg-icc': 'JPEG セグメント無劣化削除（ICC プロファイル保持）',
      'reencode-jpeg-oriented':
        '画像の向きを焼き込み EXIF/GPS を完全削除（JPEG 95%）',
      'reencode-webp': 'クリーン WebP 再エンコード（メタデータ削除済み）',
      'reencode-png': 'クリーン PNG 再エンコード（メタデータ削除済み）',
    },
    detectedFieldsHeading: '検出されたメタデータ',
    copyMetadataJson: 'JSON コピー',
    noMetadataFound:
      'このファイルからカメラ EXIF や埋め込みテキストメタデータは見つかりませんでした。',
    expandValue: '展開',
    collapseValue: '折りたたむ',
    metadataFieldLabels: {
      'Camera Make': 'カメラメーカー',
      'Camera Model': 'カメラ機種',
      Orientation: '画像の向き',
      'X Resolution': 'X 解像度',
      'Y Resolution': 'Y 解像度',
      Software: 'ソフトウェア',
      'Modify Date': '更新日時',
      Artist: '作成者',
      Copyright: '著作権',
      'Exposure Time': '露出時間',
      'F-Number': 'F 値',
      'ISO Speed': 'ISO 感度',
      'Date Taken': '撮影日時',
      'Date Digitized': 'デジタル化日時',
      'Focal Length': '焦点距離',
      'EXIF Width': 'EXIF 幅',
      'EXIF Height': 'EXIF 高さ',
      'Lens Make': 'レンズメーカー',
      'Lens Model': 'レンズ機種',
      'JPEG Comment': 'JPEG コメント',
      'Bit Depth': 'ビット深度',
      'Color Type': 'カラータイプ',
      DPI: 'DPI',
    },
    colorTypeLabels: {
      Grayscale: 'グレースケール',
      'Indexed Palette': 'インデックスカラー',
      'Grayscale + Alpha': 'グレースケール + アルファ',
    },
    binarySegmentsHeading: 'バイナリセグメント / チャンク',
    segmentLegendStripped: 'メタデータ（削除対象）',
    segmentLegendKept: '画像・色情報（保持）',
    moreSegments: (count) => `他 +${count} 件`,
    showFewerSegments: '折りたたむ',
    payloadLengthLabel: 'Base64 ペイロード長',
    charCount: (formatted) => `${formatted} 文字`,
    largeFileDataUriNote: (size) =>
      `ファイルサイズは ${size} です。動作を軽く保つため 2 MB 超の画像は手動生成に切り替えています。`,
    generateDataUriBtn: 'Base64 Data URI を生成',
    generatingDataUri: 'Base64 エンコード中…',
    loadError: (names) => `画像を読み込めませんでした: ${names}`,
    stripError: 'メタデータの削除に失敗しました。',
    canvasLimitError:
      '画像がブラウザの 16 MP Canvas 制限を超えています。リサイズするか向き焼き込みをオフにして無劣化削除をお試しください。',
    dataUriError: 'Base64 Data URI の読み込みに失敗しました。',
    previewAlt: '解析対象の画像プレビュー',
    demoOriginalAlt: 'EXIF・GPS タグ付きのサンプル画像',
    demoCleanAlt: 'EXIF・GPS メタデータを削除したサンプル画像',
    localPrivacyFooter: 'すべてブラウザ内で完結し、写真や位置情報は外部送信されません。',
  },
}

export function ImageMetadataTool() {
  const copy = useLocalizedCopy(IMAGE_METADATA_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [report, setReport] = useState<ImageMetadataReport | null>(null)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('metadata')
  const [dataUri, setDataUri] = useState('')
  const [generatingDataUri, setGeneratingDataUri] = useState(false)
  const [dataUriError, setDataUriError] = useState<string | null>(null)
  const [embedTab, setEmbedTab] = useState<'datauri' | 'html' | 'css'>('datauri')

  const [bakeRotatedJpeg, setBakeRotatedJpeg] = useState(true)
  const [preserveIcc, setPreserveIcc] = useState(true)
  const [optionsOpen, setOptionsOpen] = useState(false)

  const [strippedInfo, setStrippedInfo] = useState<{
    blob: Blob
    method: StripMethodId
    deltaBytes: number
  } | null>(null)
  const [stripping, setStripping] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [demoSplit, setDemoSplit] = useState(52)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })
  const [error, setError] = useState<string | null>(null)
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set())
  const [showAllSegments, setShowAllSegments] = useState(false)

  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch
  const activeIndexRef = useRef(activeIndex)
  activeIndexRef.current = activeIndex
  const loadRunIdRef = useRef(0)
  const stripRunIdRef = useRef(0)
  const dataUriRunIdRef = useRef(0)
  const fileReaderRef = useRef<FileReader | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const demoStageRef = useRef<HTMLDivElement | null>(null)
  const draggingDemoRef = useRef(false)
  const dragDepthRef = useRef(0)

  const abortActiveReader = useCallback(() => {
    if (fileReaderRef.current) {
      try {
        fileReaderRef.current.abort()
      } catch {
        // ignore
      }
      fileReaderRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      loadRunIdRef.current += 1
      stripRunIdRef.current += 1
      dataUriRunIdRef.current += 1
      abortActiveReader()
      batchRef.current.forEach((b) => revokeLoadedImage(b))
    }
  }, [abortActiveReader])

  const startDataUriRead = useCallback(
    (file: File) => {
      abortActiveReader()
      const runId = ++dataUriRunIdRef.current
      setGeneratingDataUri(true)
      setDataUriError(null)
      const reader = new FileReader()
      fileReaderRef.current = reader
      reader.onload = () => {
        if (dataUriRunIdRef.current !== runId) return
        fileReaderRef.current = null
        setGeneratingDataUri(false)
        if (typeof reader.result === 'string') {
          setDataUri(reader.result)
        }
      }
      reader.onerror = () => {
        if (dataUriRunIdRef.current !== runId) return
        fileReaderRef.current = null
        setGeneratingDataUri(false)
        setDataUriError(copyRef.current.dataUriError)
      }
      reader.onabort = () => {
        if (dataUriRunIdRef.current === runId) {
          fileReaderRef.current = null
          setGeneratingDataUri(false)
        }
      }
      reader.readAsDataURL(file)
    },
    [abortActiveReader],
  )

  const handleFiles = useCallback(
    async (files: File[], fromRelay = false) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      if (!fromRelay) {
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedLoaded(false)
      }
      const runId = ++loadRunIdRef.current
      setError(null)
      const loaded: LoadedImage[] = []
      const failedNames: string[] = []

      for (const f of valid) {
        try {
          const img = await loadImageFromFile(f)
          if (loadRunIdRef.current !== runId) {
            revokeLoadedImage(img)
            loaded.forEach((item) => revokeLoadedImage(item))
            return
          }
          loaded.push(img)
        } catch {
          failedNames.push(f.name)
        }
      }

      if (loadRunIdRef.current !== runId) {
        loaded.forEach((item) => revokeLoadedImage(item))
        return
      }

      if (failedNames.length > 0) {
        setError(copyRef.current.loadError(failedNames.join(', ')))
      }

      if (loaded.length > 0) {
        const wasEmpty = batchRef.current.length === 0
        setBatch((prev) => [...prev, ...loaded])
        if (wasEmpty) {
          setActiveIndex(0)
        }
      }
    },
    [relayTargetId],
  )

  const handleFilesRef = useRef(handleFiles)
  handleFilesRef.current = handleFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      setRelayedLoaded(true)
      void handleFilesRef.current(valid, true)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (!relayEnabled) return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        void handleFilesRef.current(pasted, false)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [relayEnabled])

  const handleRemoveItem = useCallback((idx: number) => {
    const prev = batchRef.current
    const removed = prev[idx]
    if (!removed) return
    revokeLoadedImage(removed)
    const next = prev.filter((_, i) => i !== idx)
    const curIdx = activeIndexRef.current
    const nextIdx =
      next.length === 0
        ? 0
        : idx < curIdx
          ? curIdx - 1
          : Math.min(curIdx, next.length - 1)
    setBatch(next)
    setActiveIndex(nextIdx)
  }, [])

  const handleClearAll = useCallback(() => {
    loadRunIdRef.current += 1
    stripRunIdRef.current += 1
    dataUriRunIdRef.current += 1
    abortActiveReader()
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    setBatch([])
    setActiveIndex(0)
    setReport(null)
    setDataUri('')
    setGeneratingDataUri(false)
    setDataUriError(null)
    setStrippedInfo(null)
    setStripping(false)
    setRelayedLoaded(false)
    setError(null)
    setExpandedKeys(new Set())
    setShowAllSegments(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [abortActiveReader])

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setError(null)
    try {
      let srcFile: File
      try {
        const res = await fetch(DEMO_PHOTO_URL)
        if (!res.ok) throw new Error('fetch failed')
        const blob = await res.blob()
        srcFile = new File([blob], 'sample-photo.webp', {
          type: blob.type || 'image/webp',
        })
      } catch {
        srcFile = await createSampleImageFile('scene')
      }

      const loaded = await loadImageFromFile(srcFile)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = loaded.width
        canvas.height = loaded.height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas unavailable')
        ctx.drawImage(loaded.element, 0, 0, canvas.width, canvas.height)
        const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.9)
        const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer())
        const withExif = buildSyntheticExifJpeg(jpegBytes)
        const sampleFile = new File(
          [withExif.buffer.slice(withExif.byteOffset, withExif.byteOffset + withExif.byteLength) as ArrayBuffer],
          'tokyo-portrait-sample.jpg',
          { type: 'image/jpeg' },
        )
        await handleFiles([sampleFile], false)
      } finally {
        revokeLoadedImage(loaded)
      }
    } catch {
      setError(copyRef.current.loadError('sample.jpg'))
    } finally {
      setLoadingSample(false)
    }
  }

  // Re-inspect whenever active image changes
  useEffect(() => {
    stripRunIdRef.current += 1
    dataUriRunIdRef.current += 1
    abortActiveReader()
    setReport(null)
    setDataUri('')
    setGeneratingDataUri(false)
    setDataUriError(null)
    setStrippedInfo(null)
    setStripping(false)
    setExpandedKeys(new Set())
    setShowAllSegments(false)

    if (!source) return

    let cancelled = false
    void inspectImageMetadata(source.file, source.element)
      .then((meta) => {
        if (!cancelled) setReport(meta)
      })
      .catch(() => {
        if (!cancelled) setError(copyRef.current.loadError(source.name))
      })

    if (source.size <= AUTO_DATA_URI_LIMIT) {
      startDataUriRead(source.file)
    }

    return () => {
      cancelled = true
      abortActiveReader()
    }
  }, [source, abortActiveReader, startDataUriRead])

  // Invalidate stripped output when strip options change so user never downloads stale output
  useEffect(() => {
    setStrippedInfo(null)
  }, [bakeRotatedJpeg, preserveIcc])

  const stripOneImage = useCallback(
    async (
      img: LoadedImage,
      existingReport?: ImageMetadataReport | null,
    ): Promise<{ blob: Blob; method: StripMethodId; deltaBytes: number }> => {
      const buffer = await img.file.arrayBuffer()
      const meta = existingReport ?? (await inspectImageMetadata(img.file))
      const isJpeg = meta.format === 'JPEG'
      const isRotated = Boolean(meta.orientation && meta.orientation > 1)

      if (isJpeg && !(bakeRotatedJpeg && isRotated)) {
        const losslessJpeg = stripJpegMetadataLossless(buffer, { preserveIcc })
        if (losslessJpeg) {
          return {
            blob: losslessJpeg,
            method: preserveIcc && meta.hasIcc ? 'lossless-jpeg-icc' : 'lossless-jpeg',
            deltaBytes: losslessJpeg.size - img.size,
          }
        }
      }

      if (
        img.width * img.height > MAX_CANVAS_PIXELS ||
        img.width > MAX_CANVAS_DIM ||
        img.height > MAX_CANVAS_DIM
      ) {
        throw new Error(copyRef.current.canvasLimitError)
      }

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, img.width)
      canvas.height = Math.max(1, img.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error(copyRef.current.stripError)
      }
      ctx.drawImage(img.element, 0, 0, canvas.width, canvas.height)

      if (isJpeg && bakeRotatedJpeg && isRotated) {
        const blob = await canvasToBlob(canvas, 'image/jpeg', 0.95)
        return {
          blob,
          method: 'reencode-jpeg-oriented',
          deltaBytes: blob.size - img.size,
        }
      }

      const wantsWebp = img.type === 'image/webp' && (await detectWebpSupport())
      let blob: Blob
      if (wantsWebp) {
        try {
          blob = await canvasToBlob(canvas, 'image/webp', 0.95)
        } catch {
          blob = await canvasToBlob(canvas, 'image/png', 0.95)
        }
      } else {
        blob = await canvasToBlob(canvas, 'image/png', 0.95)
      }
      return {
        blob,
        method: blob.type === 'image/webp' ? 'reencode-webp' : 'reencode-png',
        deltaBytes: blob.size - img.size,
      }
    },
    [bakeRotatedJpeg, preserveIcc],
  )

  const handleStripMetadata = async () => {
    if (!source) return
    const runId = ++stripRunIdRef.current
    setStripping(true)
    setError(null)
    try {
      const info = await stripOneImage(source, report)
      if (stripRunIdRef.current !== runId) return
      setStrippedInfo(info)
    } catch (err) {
      if (stripRunIdRef.current !== runId) return
      setError(
        err instanceof Error && err.message ? err.message : copyRef.current.stripError,
      )
    } finally {
      if (stripRunIdRef.current === runId) {
        setStripping(false)
      }
    }
  }

  const downloadClean = () => {
    if (!source || !strippedInfo) return
    downloadBlob(
      strippedInfo.blob,
      buildCleanFilename(source.name, strippedInfo.blob.type || 'image/png'),
    )
  }

  const aspectStr = useMemo(() => {
    if (!source) return ''
    const g = gcdInt(source.width, source.height)
    return `${source.width / g}:${source.height / g}`
  }, [source])

  const embedValue = useMemo(() => {
    if (!dataUri || !source) return ''
    if (embedTab === 'html') {
      return `<img src="${dataUri}" width="${source.width}" height="${source.height}" alt="${escapeHtmlAttr(source.name)}" />`
    }
    if (embedTab === 'css') {
      return `background-image: url("${dataUri}");`
    }
    return dataUri
  }, [dataUri, embedTab, source])

  const exifEntries = useMemo(
    () => (report ? Object.entries(report.exif) : []),
    [report],
  )
  const pngTextEntries = useMemo(
    () => (report ? Object.entries(report.pngText) : []),
    [report],
  )

  const metadataJson = useMemo(() => {
    if (!source || !report) return ''
    return JSON.stringify(
      {
        file: {
          name: source.name,
          format: report.format,
          mime: source.type || null,
          width: source.width,
          height: source.height,
          sizeBytes: source.size,
          hasAlpha: report.hasAlpha,
          hasIcc: Boolean(report.hasIcc),
          orientation: report.orientation ?? null,
        },
        gps: report.gps,
        exif: report.exif,
        textChunks: report.pngText,
        segments: report.segments,
      },
      null,
      2,
    )
  }, [source, report])

  const allMetadataRows = useMemo(() => {
    const rows: Array<{ reactKey: string; label: string; value: string }> = []
    for (const [k, v] of exifEntries) {
      const label = Object.hasOwn(copy.metadataFieldLabels, k)
        ? copy.metadataFieldLabels[k]
        : k
      const value =
        k === 'Color Type' && Object.hasOwn(copy.colorTypeLabels, v)
          ? copy.colorTypeLabels[v]
          : v
      rows.push({ reactKey: `exif:${k}`, label, value })
    }
    for (const [k, v] of pngTextEntries) {
      const label = Object.hasOwn(copy.metadataFieldLabels, k)
        ? copy.metadataFieldLabels[k]
        : k
      rows.push({ reactKey: `png:${k}`, label, value: v })
    }
    return rows
  }, [exifEntries, pngTextEntries, copy.metadataFieldLabels, copy.colorTypeLabels])

  const isJpeg = report?.format === 'JPEG'
  const isRotatedJpeg = Boolean(isJpeg && report?.orientation && report.orientation > 1)
  const gpsCoordsText = report?.gps
    ? `${report.gps.lat.toFixed(6)}, ${report.gps.lng.toFixed(6)}`
    : ''
  const osmUrl = report?.gps
    ? `https://www.openstreetmap.org/?mlat=${report.gps.lat.toFixed(6)}&mlon=${report.gps.lng.toFixed(6)}#map=15/${report.gps.lat.toFixed(6)}/${report.gps.lng.toFixed(6)}`
    : ''

  const toggleExpandKey = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const formatDelta = (deltaBytes: number): string => {
    if (deltaBytes < 0) return `-${formatBytes(Math.abs(deltaBytes))}`
    if (deltaBytes > 0) return `+${formatBytes(deltaBytes)}`
    return '0 B'
  }

  const updateDemoSplitFromX = (clientX: number) => {
    const el = demoStageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = Math.min(94, Math.max(6, Math.round(((clientX - rect.left) / rect.width) * 100)))
    setDemoSplit(pct)
  }

  const visibleSegments = report
    ? showAllSegments
      ? report.segments
      : report.segments.slice(0, 20)
    : []
  const hiddenSegmentCount = report ? Math.max(0, report.segments.length - 20) : 0

  const showOptionsDrawer = optionsOpen || isRotatedJpeg
  const cleanOutputExt = strippedInfo
    ? extFromMime(strippedInfo.blob.type || 'image/png').toUpperCase()
    : ''

  return (
    <div
      className="relative space-y-4"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) {
          setDraggingFile(false)
        }
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(Array.from(e.dataTransfer.files), false)
        }
      }}
    >
      {/* Hidden Multi-File Input (always reset after select) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) {
            void handleFiles(Array.from(list), false)
          }
          e.target.value = ''
        }}
      />

      {/* Full-Stage Drag Overlay */}
      {draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-bg)]/85 backdrop-blur-sm"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <p className="pt-display text-base font-bold text-[var(--pt-ink)]">
              {copy.dropOverlayTitle}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-auto flex max-w-2xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== STATE 1: WIDE LAYERED STUDIO COLLAGE ==================== */}
      {!source ? (
        <div className="relative overflow-x-clip py-2 sm:py-4">
          {/* Soft Theme-Harmonized Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[560px] -translate-x-[58%] -translate-y-1/2 rounded-full blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-soft)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[320px] w-[440px] -translate-x-[28%] -translate-y-[42%] rounded-full opacity-12 blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-2)' }}
          />

          <div className="relative mx-auto flex max-w-[1160px] items-center justify-center px-0 sm:px-2">
            {/* LEFT SATELLITE CARD: Lossless Scrub Presets + Sample Photo */}
            <div className="relative z-10 -mr-4 hidden w-[196px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[216px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satScrubTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satScrubHint}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={preserveIcc}
                    onClick={() => setPreserveIcc((v) => !v)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                      preserveIcc
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.preserveIccShort}
                  </button>
                  <button
                    type="button"
                    aria-pressed={bakeRotatedJpeg}
                    onClick={() => setBakeRotatedJpeg((v) => !v)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                      bakeRotatedJpeg
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.bakeRotationShort}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample()}
                  className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>{loadingSample ? copy.loadingSample : copy.trySampleBtn}</span>
                </button>
              </div>
            </div>

            {/* CENTER HERO STAGE: Wide 4:3 Interactive EXIF Scan vs Clean Scrub Split */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 680px, calc(56vh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  ref={demoStageRef}
                  onPointerDown={(e) => {
                    draggingDemoRef.current = true
                    e.currentTarget.setPointerCapture(e.pointerId)
                    updateDemoSplitFromX(e.clientX)
                  }}
                  onPointerMove={(e) => {
                    if (!draggingDemoRef.current) return
                    updateDemoSplitFromX(e.clientX)
                  }}
                  onPointerUp={(e) => {
                    if (!draggingDemoRef.current) return
                    draggingDemoRef.current = false
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                  }}
                  onPointerCancel={() => {
                    draggingDemoRef.current = false
                  }}
                  className="relative aspect-[4/3] w-full cursor-ew-resize touch-none select-none overflow-hidden border border-[var(--pt-border-subtle)]"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  {/* Clean Scrubbed Right Side */}
                  <img
                    src={DEMO_PHOTO_URL}
                    alt={copy.demoCleanAlt}
                    draggable={false}
                    className="block h-full w-full object-cover"
                  />

                  {/* Subtle clean confirmation chip on right side */}
                  <div className="pointer-events-none absolute right-3 bottom-10 hidden items-center gap-1.5 bg-black/65 px-2.5 py-1 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm sm:inline-flex"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{copy.demoStrippedCallout}</span>
                  </div>

                  {/* Raw Left Side (with exposed EXIF & GPS HUD clipped cleanly at demoSplit) */}
                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - demoSplit}% 0 0)` }}
                  >
                    <img
                      src={DEMO_PHOTO_URL}
                      alt={copy.demoOriginalAlt}
                      draggable={false}
                      className="block h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-tr from-black/55 via-black/15 to-transparent" />

                    {/* Exposed Metadata Callout Chips on Left Side */}
                    <div className="absolute bottom-10 left-3 flex max-w-[85%] flex-col items-start gap-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 border border-rose-400/50 bg-rose-600/85 px-2.5 py-1 pt-mono text-[10.5px] font-bold text-white shadow-md backdrop-blur-sm sm:text-[11px]"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span>{copy.demoGpsTag}</span>
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 bg-black/70 px-2.5 py-0.5 pt-mono text-[10.5px] font-semibold text-white/95 backdrop-blur-sm sm:text-[11px]"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <span>{copy.demoCameraTag}</span>
                      </span>
                      <span
                        className="hidden items-center gap-1.5 bg-black/60 px-2.5 py-0.5 pt-mono text-[10.5px] font-medium text-white/85 backdrop-blur-sm sm:inline-flex"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <span>{copy.demoDateTag}</span>
                      </span>
                    </div>
                  </div>

                  {/* Top Corner Status Pills */}
                  <span
                    className="pointer-events-none absolute top-3 left-3 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoRawBadge}
                  </span>
                  <span
                    className="pointer-events-none absolute top-3 right-3 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoCleanBadge}
                  </span>

                  {/* Center split line & tactile knob */}
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_14px_rgba(0,0,0,0.34)]"
                    style={{ left: `${demoSplit}%` }}
                  >
                    <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-lg">
                      <MoveHorizontal className="h-4 w-4" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Overlapping Floating Primary Upload Pill */}
              <div className="relative z-30 -mt-6 flex flex-col items-center">
                <ToolButton
                  variant="primary"
                  className="px-8 py-3.5 text-sm shadow-[0_16px_36px_rgba(0,0,0,0.18)]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{copy.uploadCta}</span>
                </ToolButton>
                <p className="mt-2.5 text-center text-xs text-[var(--pt-ink-muted)]">
                  {copy.dropWhisper}
                </p>
              </div>
            </div>

            {/* RIGHT SATELLITE CARD: Interactive Default View Picker */}
            <div className="relative z-10 -ml-4 hidden w-[200px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[218px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <ScanSearch className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satInspectTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satInspectHint}
                </p>

                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      ['metadata', copy.tabMetadata],
                      ['segments', copy.tabSegments],
                      ['embed', copy.tabEmbed],
                    ] as const
                  ).map(([id, label]) => {
                    const active = inspectorTab === id
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setInspectorTab(id)}
                        className={cn(
                          'cursor-pointer border px-2.5 py-1.5 text-left pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Quick Action Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            <button
              type="button"
              aria-pressed={preserveIcc}
              onClick={() => setPreserveIcc((v) => !v)}
              className={cn(
                'cursor-pointer border px-2.5 py-1 pt-mono text-xs font-semibold',
                preserveIcc
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {copy.preserveIccShort}
            </button>
            <button
              type="button"
              disabled={loadingSample}
              onClick={() => void handleLoadSample()}
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {loadingSample ? copy.loadingSample : copy.trySampleBtn}
            </button>
          </div>
        </div>
      ) : (
        /* ==================== STATE 2: UNIFIED INSPECTOR STAGE + FLOATING DOCK ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Multi-Image Batch Queue Bar (renders automatically when batch.length > 1) */}
          <BatchQueueBar
            items={batch}
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
            onRemove={handleRemoveItem}
            onClearAll={handleClearAll}
            processItem={async (img) => {
              const info = await stripOneImage(img)
              return {
                name: buildCleanFilename(img.name, info.blob.type || 'image/png'),
                blob: info.blob,
              }
            }}
            zipFilename={`exif-stripped-batch-${batch.length}.zip`}
          />

          {/* Compact Single-Row Top Strip */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.addImages}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClearAll}
                aria-label={copy.clearAll}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>

              <div className="flex min-w-0 items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span
                  title={source.name}
                  className="hidden max-w-[140px] truncate md:inline lg:max-w-[220px]"
                >
                  {source.name}
                </span>
                <span className="shrink-0 text-[var(--pt-ink-soft)]">
                  {source.width} × {source.height} · {formatBytes(source.size)}
                </span>
              </div>

              {report && (
                <span
                  className={cn(
                    'shrink-0 px-2 py-0.5 pt-mono text-[11px] font-bold',
                    strippedInfo
                      ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                      : report.hasGps
                        ? 'bg-[var(--pt-danger)]/15 text-[var(--pt-danger)]'
                        : report.hasExif
                          ? 'bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {strippedInfo
                    ? `${copy.metadataStripped} · ${formatDelta(strippedInfo.deltaBytes)}`
                    : report.hasGps
                      ? copy.gpsFound
                      : report.hasExif
                        ? `${copy.exifFound} · ${copy.metadataFieldCount(allMetadataRows.length)}`
                        : copy.privacyClean}
                </span>
              )}

              {relayedLoaded && (
                <span
                  className="hidden shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)] lg:inline-block"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.relayedBadge}
                </span>
              )}
            </div>

            {/* Right Micro Actions */}
            <div className="flex shrink-0 items-center gap-1.5">
              {report && (
                <CopyButton value={metadataJson} label={copy.copyMetadataJson} />
              )}
            </div>
          </div>

          {/* Centerpiece Unified Studio Stage */}
          <div className="relative">
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2 pb-4 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:p-4 sm:pb-8"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
                {/* LEFT: Photo Preview + Technical Readout Pills */}
                <div className="flex flex-col gap-2.5">
                  <div
                    className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden border border-[var(--pt-border-subtle)] p-2 sm:min-h-[380px] sm:p-3"
                    style={{
                      borderRadius: 'calc(var(--pt-radius-card) * 0.68)',
                      ...CHECKERBOARD_STYLE,
                    }}
                  >
                    <img
                      src={source.url}
                      alt={copy.previewAlt}
                      className="block max-h-[min(460px,50vh)] max-w-full object-contain"
                    />

                    {/* Top-Left Format & Resolution Pill */}
                    {report && (
                      <span
                        className="pointer-events-none absolute top-2.5 left-2.5 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {report.format} · {aspectStr} ·{' '}
                        {((source.width * source.height) / 1_000_000).toFixed(1)} MP ·{' '}
                        {report.hasAlpha ? copy.hasAlpha : copy.opaque}
                      </span>
                    )}

                    {/* Top-Right Privacy Status Pill */}
                    {report && (
                      <span
                        className={cn(
                          'pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 pt-mono text-[11px] font-semibold shadow-sm backdrop-blur-sm',
                          strippedInfo
                            ? 'bg-emerald-600 text-white'
                            : report.hasGps
                              ? 'bg-rose-600 text-white'
                              : report.hasExif
                                ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                : 'bg-emerald-600 text-white',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {strippedInfo
                          ? copy.metadataStripped
                          : report.hasGps
                            ? copy.gpsFound
                            : report.hasExif
                              ? copy.exifFound
                              : copy.privacyClean}
                      </span>
                    )}
                  </div>

                  {/* Verified Clean Banner directly beneath photo when stripped */}
                  {strippedInfo && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-success)]/40 bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--pt-ink)]">
                            {copy.stripMethods[strippedInfo.method]}
                          </div>
                          <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                            {formatBytes(source.size)} → {formatBytes(strippedInfo.blob.size)} (
                            {formatDelta(strippedInfo.deltaBytes)})
                          </div>
                        </div>
                      </div>
                      <ToolButton variant="primary" size="sm" onClick={downloadClean}>
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadCleanImage}</span>
                      </ToolButton>
                    </div>
                  )}
                </div>

                {/* RIGHT: Live Inspector Panel (EXIF / Chunks / Base64) */}
                <div
                  className="flex min-h-[320px] flex-col border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]/60 p-3 sm:min-h-[380px] sm:p-3.5"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.68)' }}
                >
                  {inspectorTab === 'metadata' && report && (
                    <div className="flex flex-1 flex-col gap-3">
                      {/* GPS Alert Banner */}
                      {report.gps && (
                        <div
                          className="space-y-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2.5 text-xs"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[var(--pt-danger)]">
                              <MapPin className="h-4 w-4 shrink-0" />
                              <span className="pt-mono font-bold">
                                {gpsCoordsText}
                                {report.gps.alt !== undefined
                                  ? ` · ${copy.altitudeLabel(report.gps.alt.toFixed(1))}`
                                  : ''}
                              </span>
                            </div>
                            <ToolBadge tone="danger">{copy.locationExposed}</ToolBadge>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <CopyButton value={gpsCoordsText} label={copy.copyCoords} />
                            <a
                              href={osmUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-xs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>{copy.openInMap}</span>
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Detected Fields Header */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="pt-label">
                          {copy.detectedFieldsHeading} ({allMetadataRows.length})
                        </span>
                        {report.hasIcc && (
                          <span
                            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)]"
                            style={{ borderRadius: 'var(--pt-radius-pill)' }}
                          >
                            ICC Profile
                          </span>
                        )}
                      </div>

                      {/* Metadata Rows */}
                      {allMetadataRows.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
                          <ShieldCheck className="h-7 w-7 text-[var(--pt-success)] opacity-80" />
                          <p className="max-w-xs text-xs text-[var(--pt-ink-muted)]">
                            {copy.noMetadataFound}
                          </p>
                        </div>
                      ) : (
                        <div className="max-h-[340px] flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                          {allMetadataRows.map((row) => {
                            const isLong = row.value.length > 52
                            const isExpanded = expandedKeys.has(row.reactKey)
                            return (
                              <div
                                key={row.reactKey}
                                className="pt-row-card px-3 py-1.5 text-xs"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <span className="pt-label shrink-0 pt-0.5">
                                    {row.label}
                                  </span>
                                  <div className="flex min-w-0 flex-1 items-start justify-end gap-1.5">
                                    <span
                                      title={row.value}
                                      className={cn(
                                        'pt-mono font-semibold text-[var(--pt-ink)]',
                                        isExpanded
                                          ? 'whitespace-pre-wrap break-all text-left'
                                          : 'truncate text-right',
                                      )}
                                    >
                                      {row.value}
                                    </span>
                                    {isLong && (
                                      <button
                                        type="button"
                                        onClick={() => toggleExpandKey(row.reactKey)}
                                        className="inline-flex shrink-0 cursor-pointer items-center text-[var(--pt-accent)] hover:underline"
                                        aria-label={
                                          isExpanded
                                            ? copy.collapseValue
                                            : copy.expandValue
                                        }
                                        title={
                                          isExpanded
                                            ? copy.collapseValue
                                            : copy.expandValue
                                        }
                                      >
                                        {isExpanded ? (
                                          <ChevronUp className="h-3.5 w-3.5" />
                                        ) : (
                                          <ChevronDown className="h-3.5 w-3.5" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {inspectorTab === 'segments' && report && (
                    <div className="flex flex-1 flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="pt-label">
                          {copy.binarySegmentsHeading} ({report.segments.length})
                        </span>
                        <div className="flex items-center gap-3 text-[11px] text-[var(--pt-ink-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[var(--pt-accent)]" />
                            <span>{copy.segmentLegendStripped}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[var(--pt-border-strong)]" />
                            <span>{copy.segmentLegendKept}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap content-start gap-1.5 overflow-y-auto">
                        {visibleSegments.map((seg, i) => {
                          const highlighted = isMetadataSegment(seg)
                          return (
                            <span
                              key={`${seg}-${i}`}
                              className={cn(
                                'px-2.5 py-1 pt-mono text-[11px] font-semibold',
                                highlighted
                                  ? 'border border-[var(--pt-accent)]/50 bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                                  : 'pt-chip',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-pill)' }}
                            >
                              {seg}
                            </span>
                          )
                        })}
                        {hiddenSegmentCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAllSegments((s) => !s)}
                            className="pt-chip cursor-pointer border-[var(--pt-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--pt-accent)]"
                          >
                            {showAllSegments
                              ? copy.showFewerSegments
                              : copy.moreSegments(hiddenSegmentCount)}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {inspectorTab === 'embed' && (
                    <div className="flex flex-1 flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-1">
                          {(
                            [
                              ['datauri', 'Data URI'],
                              ['html', '<img>'],
                              ['css', 'CSS'],
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              data-active={embedTab === id}
                              onClick={() => setEmbedTab(id)}
                              className="pt-tab cursor-pointer px-2.5 py-0.5 text-xs"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                          {generatingDataUri
                            ? copy.generatingDataUri
                            : dataUri
                              ? copy.charCount(embedValue.length.toLocaleString())
                              : copy.payloadLengthLabel}
                        </span>
                      </div>

                      {!dataUri && source.size > AUTO_DATA_URI_LIMIT ? (
                        <div
                          className="flex flex-1 flex-col items-start justify-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-xs"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <p className="leading-relaxed text-[var(--pt-ink-soft)]">
                            {copy.largeFileDataUriNote(formatBytes(source.size))}
                          </p>
                          <ToolButton
                            variant="secondary"
                            size="sm"
                            disabled={generatingDataUri}
                            onClick={() => startDataUriRead(source.file)}
                          >
                            <FileCode2 className="h-3.5 w-3.5" />
                            <span>
                              {generatingDataUri
                                ? copy.generatingDataUri
                                : copy.generateDataUriBtn}
                            </span>
                          </ToolButton>
                          {dataUriError && (
                            <div className="text-[var(--pt-danger)]">{dataUriError}</div>
                          )}
                        </div>
                      ) : (
                        <>
                          {dataUriError && (
                            <div className="text-xs text-[var(--pt-danger)]">
                              {dataUriError}
                            </div>
                          )}
                          <CodeOutput
                            value={embedValue}
                            className="max-h-[320px] flex-1 overflow-y-auto"
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              <div
                className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Segmented Inspector View Switcher */}
                <div
                  role="tablist"
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {(
                    [
                      ['metadata', copy.tabMetadata, ScanSearch],
                      ['segments', copy.tabSegments, Layers],
                      ['embed', copy.tabEmbed, FileCode2],
                    ] as const
                  ).map(([id, label, Icon]) => {
                    const active = inspectorTab === id
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInspectorTab(id)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span>{label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Expandable Strip Options Drawer Toggle */}
                <ToolButton
                  variant={showOptionsDrawer ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setOptionsOpen((v) => !v)}
                  aria-expanded={showOptionsDrawer}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.stripOptionsBtn}</span>
                  {isJpeg && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Primary Scrub / Download CTA */}
                {strippedInfo ? (
                  <ToolButton variant="primary" size="sm" onClick={downloadClean}>
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {copy.downloadClean} {cleanOutputExt}
                    </span>
                  </ToolButton>
                ) : (
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleStripMetadata()}
                    disabled={stripping || !report}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{stripping ? copy.cleaning : copy.stripAllMetadata}</span>
                  </ToolButton>
                )}
              </div>
            </div>
          </div>

          {/* ==================== COMPACT EXPANDABLE STRIP OPTIONS DRAWER ==================== */}
          {showOptionsDrawer && report && (
            <div
              className="mx-auto max-w-4xl border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-3.5 shadow-sm sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {copy.privacyDescription}
                </p>

                {isJpeg && (
                  <div
                    className="space-y-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {isRotatedJpeg && report.orientation && (
                      <div className="space-y-1.5">
                        <ToolToggle
                          checked={bakeRotatedJpeg}
                          onChange={setBakeRotatedJpeg}
                          label={copy.bakeOrientationToggle}
                        />
                        <p
                          className={cn(
                            'text-xs leading-relaxed',
                            bakeRotatedJpeg
                              ? 'text-[var(--pt-ink-muted)]'
                              : 'text-[var(--pt-danger)]',
                          )}
                        >
                          {bakeRotatedJpeg
                            ? copy.bakeOrientationHint(report.orientation)
                            : copy.bakeOrientationWarning}
                        </p>
                      </div>
                    )}
                    {(!isRotatedJpeg || !bakeRotatedJpeg) && (
                      <ToolToggle
                        checked={preserveIcc}
                        onChange={setPreserveIcc}
                        label={copy.preserveIccToggle}
                      />
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2.5 text-[11.5px] text-[var(--pt-ink-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.localPrivacyFooter}</span>
                </div>
              </div>
            </div>
          )}

          {/* Tool-to-Tool Relay Bar (preserved 100%, supports single & batch) */}
          {strippedInfo && (
            <ImageRelayBar
              currentToolId="image-metadata"
              disabled={stripping}
              getOutputFiles={async () => {
                if (batch.length <= 1) {
                  const mime = strippedInfo.blob.type || 'image/png'
                  return [
                    new File(
                      [strippedInfo.blob],
                      buildCleanFilename(source.name, mime),
                      { type: mime },
                    ),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const itemInfo = i === activeIndex ? strippedInfo : await stripOneImage(img)
                  const mime = itemInfo.blob.type || 'image/png'
                  files.push(
                    new File([itemInfo.blob], buildCleanFilename(img.name, mime), {
                      type: mime,
                    }),
                  )
                }
                return files
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}
