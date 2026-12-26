import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileCode2,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  canvasToBlob,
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

const AUTO_DATA_URI_LIMIT = 2 * 1024 * 1024 // 2 MB
const MAX_CANVAS_PIXELS = 16_000_000 // Safari / iOS ~16.7 MP safe ceiling
const MAX_CANVAS_DIM = 8192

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

type StripMethodId =
  | 'lossless-jpeg'
  | 'lossless-jpeg-icc'
  | 'reencode-jpeg-oriented'
  | 'reencode-webp'
  | 'reencode-png'

interface ImageMetadataCopy {
  dropzoneTitle: string
  dropzoneSubtitle: string
  dimensionsLabel: string
  dimensionsSub: (aspect: string, mp: string) => string
  fileSizeLabel: string
  transparencyLabel: string
  hasAlpha: string
  opaque: string
  unknownType: string
  privacyStatusLabel: string
  gpsFound: string
  exifFound: string
  privacyClean: string
  metadataFieldCount: (count: number) => string
  privacyEyebrow: string
  privacyTitle: string
  cleaning: string
  stripAllMetadata: string
  privacyDescription: string
  bakeOrientationToggle: string
  bakeOrientationHint: (orientation: number) => string
  bakeOrientationWarning: string
  preserveIccToggle: string
  locationExposed: string
  copyCoords: string
  openInMap: string
  altitudeLabel: (m: string) => string
  metadataStripped: string
  stripMethods: Record<StripMethodId, string>
  downloadCleanImage: string
  detectedFieldsHeading: string
  copyMetadataJson: string
  noMetadataFound: string
  expandValue: string
  collapseValue: string
  metadataFieldLabels: Record<string, string>
  colorTypeLabels: Record<string, string>
  binarySegmentsHeading: string
  moreSegments: (count: number) => string
  showFewerSegments: string
  embedEyebrow: string
  embedTitle: string
  payloadLengthLabel: string
  charCount: (formatted: string) => string
  largeFileDataUriNote: (size: string) => string
  generateDataUriBtn: string
  generatingDataUri: string
  loadError: (names: string) => string
  stripError: string
  canvasLimitError: string
  dataUriError: string
}

const IMAGE_METADATA_COPY: Record<LocaleId, ImageMetadataCopy> = {
  en: {
    dropzoneTitle: 'Drop an image to inspect EXIF, GPS, chunks, or strip metadata',
    dropzoneSubtitle:
      'Reads JPEG EXIF/GPS & PNG/WebP headers locally — also generates Base64 Data URIs',
    dimensionsLabel: 'Dimensions',
    dimensionsSub: (aspect, mp) => `Aspect ${aspect} · ${mp} MP`,
    fileSizeLabel: 'File Size',
    transparencyLabel: 'Transparency',
    hasAlpha: 'Has Alpha',
    opaque: 'Opaque',
    unknownType: 'unknown',
    privacyStatusLabel: 'Privacy Status',
    gpsFound: 'GPS Found',
    exifFound: 'EXIF Found',
    privacyClean: 'Clean',
    metadataFieldCount: (count) => `${count} metadata fields`,
    privacyEyebrow: 'Privacy Scrub',
    privacyTitle: 'EXIF & Metadata Stripper',
    cleaning: 'Cleaning…',
    stripAllMetadata: 'Strip All Metadata',
    privacyDescription:
      'Removes hidden camera EXIF tags, GPS coordinates, software tags, and text comments. For upright JPEG files, PaneTool strips APP1–APP13 & COM segments losslessly without re-compressing pixels.',
    bakeOrientationToggle: 'Bake EXIF orientation & strip (recommended)',
    bakeOrientationHint: (orientation) =>
      `Rotated JPEG detected (EXIF Orientation = ${orientation}). Baking applies the upright rotation to pixels so portrait photos stay upright after stripping EXIF.`,
    bakeOrientationWarning:
      'Raw lossless strip removes the Orientation tag without rotating pixels — some viewers may display this photo sideways.',
    preserveIccToggle: 'Preserve ICC color profile (Display P3 / AdobeRGB)',
    locationExposed: 'Location Exposed',
    copyCoords: 'Copy Coords',
    openInMap: 'Open in OSM',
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
    downloadCleanImage: 'Download Clean Image',
    detectedFieldsHeading: 'Detected Metadata Fields',
    copyMetadataJson: 'Copy JSON',
    noMetadataFound: 'No camera EXIF or embedded text metadata found in this file.',
    expandValue: 'Expand',
    collapseValue: 'Collapse',
    metadataFieldLabels: {},
    colorTypeLabels: {},
    binarySegmentsHeading: 'Binary Segments / Chunks',
    moreSegments: (count) => `+${count} more`,
    showFewerSegments: 'Show fewer',
    embedEyebrow: 'Base64 & Embed',
    embedTitle: 'Image → Data URI / Code',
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
  },
  'zh-CN': {
    dropzoneTitle: '拖放图片以检查 EXIF、GPS、数据块或清除元数据',
    dropzoneSubtitle:
      '本地解析 JPEG EXIF/GPS 与 PNG/WebP 文件头 —— 同时生成 Base64 Data URI',
    dimensionsLabel: '图片尺寸',
    dimensionsSub: (aspect, mp) => `比例 ${aspect} · ${mp} MP`,
    fileSizeLabel: '文件大小',
    transparencyLabel: '透明通道',
    hasAlpha: '含透明通道',
    opaque: '不透明',
    unknownType: '未知类型',
    privacyStatusLabel: '隐私状态',
    gpsFound: '发现 GPS 定位',
    exifFound: '发现 EXIF 信息',
    privacyClean: '无敏感信息',
    metadataFieldCount: (count) => `${count} 项元数据字段`,
    privacyEyebrow: '隐私清理',
    privacyTitle: 'EXIF 与元数据清除',
    cleaning: '清理中…',
    stripAllMetadata: '清除全部元数据',
    privacyDescription:
      '移除隐藏的相机 EXIF 标签、GPS 坐标、软件信息与文本注释。对于正向 JPEG 文件，PaneTool 会无损剥离 APP1–APP13 与 COM 数据段，无需重新压缩像素。',
    bakeOrientationToggle: '固化旋转方向并清除元数据（推荐）',
    bakeOrientationHint: (orientation) =>
      `检测到带旋转标记的 JPEG（EXIF Orientation = ${orientation}）。开启固化会将正确朝向写入像素，避免清除 EXIF 后竖拍照片倒转 90°。`,
    bakeOrientationWarning:
      '直接无损剥离会删除方向标记而不旋转像素，部分软件可能将此照片横置显示。',
    preserveIccToggle: '保留 ICC 色彩配置文件（防止 P3 / AdobeRGB 偏色）',
    locationExposed: '包含位置信息',
    copyCoords: '复制坐标',
    openInMap: '在地图查看',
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
    downloadCleanImage: '下载纯净图片',
    detectedFieldsHeading: '检测到的元数据字段',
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
    moreSegments: (count) => `其余 +${count} 项`,
    showFewerSegments: '收起',
    embedEyebrow: 'Base64 与嵌入代码',
    embedTitle: '图片 → Data URI / 代码',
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
  },
  ja: {
    dropzoneTitle: '画像をドロップして EXIF・GPS・チャンク検査やメタデータ削除を実行',
    dropzoneSubtitle:
      'JPEG の EXIF/GPS や PNG/WebP ヘッダーをローカル解析 — Base64 Data URI も生成',
    dimensionsLabel: '解像度',
    dimensionsSub: (aspect, mp) => `比率 ${aspect} · ${mp} MP`,
    fileSizeLabel: 'ファイルサイズ',
    transparencyLabel: '透過チャンネル',
    hasAlpha: 'アルファあり',
    opaque: '不透明',
    unknownType: '不明',
    privacyStatusLabel: 'プライバシー状態',
    gpsFound: 'GPS 情報を検出',
    exifFound: 'EXIF 情報を検出',
    privacyClean: 'クリーン',
    metadataFieldCount: (count) => `${count} 件のメタデータ項目`,
    privacyEyebrow: 'プライバシー保護',
    privacyTitle: 'EXIF・メタデータ削除',
    cleaning: '削除中…',
    stripAllMetadata: 'すべてのメタデータを削除',
    privacyDescription:
      'カメラの EXIF タグ・GPS 座標・ソフトウェア情報・テキストコメントを除去します。回転不要な JPEG では画素を再圧縮せず APP1〜APP13 および COM セグメントを無劣化で削除します。',
    bakeOrientationToggle: 'EXIF の向きを画素に焼き込んで削除（推奨）',
    bakeOrientationHint: (orientation) =>
      `回転タグ付き JPEG を検出しました（EXIF Orientation = ${orientation}）。向きを焼き込むことで EXIF 削除後も縦写真が横向きにならず正しく表示されます。`,
    bakeOrientationWarning:
      '無劣化削除では Orientation タグのみ消えるため、縦写真が90°回転して表示される場合があります。',
    preserveIccToggle: 'ICC カラープロファイルを保持（Display P3 / AdobeRGB）',
    locationExposed: '位置情報あり',
    copyCoords: '座標をコピー',
    openInMap: 'OSM で開く',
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
    downloadCleanImage: 'クリーン画像をダウンロード',
    detectedFieldsHeading: '検出されたメタデータ項目',
    copyMetadataJson: 'JSON をコピー',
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
    moreSegments: (count) => `他 +${count} 件`,
    showFewerSegments: '折りたたむ',
    embedEyebrow: 'Base64・埋め込み',
    embedTitle: '画像 → Data URI / コード',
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
  },
}

export function ImageMetadataTool() {
  const copy = useLocalizedCopy(IMAGE_METADATA_COPY)
  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null
  const [report, setReport] = useState<ImageMetadataReport | null>(null)
  const [dataUri, setDataUri] = useState('')
  const [generatingDataUri, setGeneratingDataUri] = useState(false)
  const [dataUriError, setDataUriError] = useState<string | null>(null)
  const [embedTab, setEmbedTab] = useState<'datauri' | 'html' | 'css'>('datauri')
  const [bakeRotatedJpeg, setBakeRotatedJpeg] = useState(true)
  const [preserveIcc, setPreserveIcc] = useState(true)
  const [strippedInfo, setStrippedInfo] = useState<{
    blob: Blob
    method: StripMethodId
    deltaBytes: number
  } | null>(null)
  const [stripping, setStripping] = useState(false)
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
        setDataUriError(copy.dataUriError)
      }
      reader.onabort = () => {
        if (dataUriRunIdRef.current === runId) {
          fileReaderRef.current = null
          setGeneratingDataUri(false)
        }
      }
      reader.readAsDataURL(file)
    },
    [abortActiveReader, copy.dataUriError],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return
      const runId = ++loadRunIdRef.current
      setError(null)
      const loaded: LoadedImage[] = []
      const failedNames: string[] = []

      for (const f of files) {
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
        setError(copy.loadError(failedNames.join(', ')))
      }

      if (loaded.length > 0) {
        const prev = batchRef.current
        const next = [...prev, ...loaded]
        setBatch(next)
        if (prev.length === 0) {
          setActiveIndex(0)
        }
      }
    },
    [copy],
  )

  const handleRemoveItem = useCallback(
    (idx: number) => {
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
    },
    [],
  )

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
    setError(null)
    setExpandedKeys(new Set())
    setShowAllSegments(false)
  }, [abortActiveReader])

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
        if (!cancelled) setError(copy.loadError(source.name))
      })

    if (source.size <= AUTO_DATA_URI_LIMIT) {
      startDataUriRead(source.file)
    }

    return () => {
      cancelled = true
      abortActiveReader()
    }
  }, [source, abortActiveReader, startDataUriRead, copy])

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
        throw new Error(copy.canvasLimitError)
      }

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, img.width)
      canvas.height = Math.max(1, img.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error(copy.stripError)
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
    [bakeRotatedJpeg, preserveIcc, copy.canvasLimitError, copy.stripError],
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
      setError(err instanceof Error && err.message ? err.message : copy.stripError)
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
    if (deltaBytes < 0) return ` (-${formatBytes(Math.abs(deltaBytes))})`
    if (deltaBytes > 0) return ` (+${formatBytes(deltaBytes)})`
    return ' (0 B)'
  }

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

  const visibleSegments = report
    ? showAllSegments
      ? report.segments
      : report.segments.slice(0, 20)
    : []
  const hiddenSegmentCount = report ? Math.max(0, report.segments.length - 20) : 0

  return (
    <div className="space-y-4">
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        title={copy.dropzoneTitle}
        subtitle={copy.dropzoneSubtitle}
        onClear={handleClearAll}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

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

      {source && report && (
        <>
          {strippedInfo && (
            <ImageRelayBar
              currentToolId="image-metadata"
              getOutputFiles={() => {
                const mime = strippedInfo.blob.type || 'image/png'
                return [
                  new File(
                    [strippedInfo.blob],
                    buildCleanFilename(source.name, mime),
                    { type: mime },
                  ),
                ]
              }}
            />
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.dimensionsLabel}
              value={`${source.width} × ${source.height}`}
              sub={copy.dimensionsSub(
                aspectStr,
                ((source.width * source.height) / 1_000_000).toFixed(2),
              )}
            />
            <StatTile
              label={copy.fileSizeLabel}
              value={formatBytes(source.size)}
              sub={report.format}
            />
            <StatTile
              label={copy.transparencyLabel}
              value={report.hasAlpha ? copy.hasAlpha : copy.opaque}
              sub={source.type || copy.unknownType}
            />
            <StatTile
              label={copy.privacyStatusLabel}
              value={
                report.hasGps
                  ? copy.gpsFound
                  : report.hasExif
                    ? copy.exifFound
                    : copy.privacyClean
              }
              sub={copy.metadataFieldCount(allMetadataRows.length)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolPanel
              eyebrow={copy.privacyEyebrow}
              title={copy.privacyTitle}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleStripMetadata}
                  disabled={stripping}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{stripping ? copy.cleaning : copy.stripAllMetadata}</span>
                </ToolButton>
              }
            >
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {copy.privacyDescription}
                </p>

                {isJpeg && (
                  <div className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5">
                    {isRotatedJpeg && report.orientation && (
                      <div className="space-y-1.5">
                        <ToolToggle
                          checked={bakeRotatedJpeg}
                          onChange={setBakeRotatedJpeg}
                          label={copy.bakeOrientationToggle}
                        />
                        <p
                          className={`text-xs leading-relaxed ${
                            bakeRotatedJpeg
                              ? 'text-[var(--pt-ink-muted)]'
                              : 'text-[var(--pt-danger)]'
                          }`}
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

                {report.gps && (
                  <div className="space-y-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[var(--pt-danger)]">
                        <MapPin className="h-4 w-4 shrink-0" />
                        <span className="pt-mono font-bold">
                          GPS: {gpsCoordsText}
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
                        className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{copy.openInMap}</span>
                      </a>
                    </div>
                  </div>
                )}

                {strippedInfo && (
                  <div className="pt-row-card space-y-2.5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ToolBadge tone="success">{copy.metadataStripped}</ToolBadge>
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {formatBytes(source.size)} → {formatBytes(strippedInfo.blob.size)}
                        {formatDelta(strippedInfo.deltaBytes)}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.stripMethods[strippedInfo.method]}
                    </div>
                    <ToolButton variant="primary" size="sm" onClick={downloadClean}>
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadCleanImage}</span>
                    </ToolButton>
                  </div>
                )}

                <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="pt-label">{copy.detectedFieldsHeading}</div>
                    <CopyButton value={metadataJson} label={copy.copyMetadataJson} />
                  </div>
                  {allMetadataRows.length === 0 ? (
                    <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {copy.noMetadataFound}
                    </div>
                  ) : (
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {allMetadataRows.map((row) => {
                        const isLong = row.value.length > 60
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
                                  className={`pt-mono font-semibold text-[var(--pt-ink)] ${
                                    isExpanded
                                      ? 'whitespace-pre-wrap break-all text-left'
                                      : 'truncate text-right'
                                  }`}
                                >
                                  {row.value}
                                </span>
                                {isLong && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpandKey(row.reactKey)}
                                    className="inline-flex shrink-0 cursor-pointer items-center text-[var(--pt-accent)] hover:underline"
                                    aria-label={
                                      isExpanded ? copy.collapseValue : copy.expandValue
                                    }
                                    title={
                                      isExpanded ? copy.collapseValue : copy.expandValue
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

                {report.segments.length > 0 && (
                  <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="pt-label mb-1.5">{copy.binarySegmentsHeading}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {visibleSegments.map((seg, i) => (
                        <span
                          key={`${seg}-${i}`}
                          className="pt-chip px-2 py-0.5 text-[0.75rem]"
                        >
                          {seg}
                        </span>
                      ))}
                      {hiddenSegmentCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAllSegments((s) => !s)}
                          className="pt-chip cursor-pointer border-[var(--pt-accent)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--pt-accent)]"
                        >
                          {showAllSegments
                            ? copy.showFewerSegments
                            : copy.moreSegments(hiddenSegmentCount)}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </ToolPanel>

            <ToolPanel
              eyebrow={copy.embedEyebrow}
              title={copy.embedTitle}
              actions={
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
                      className="pt-tab cursor-pointer px-2 py-0.5 text-xs"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="space-y-2.5">
                {!dataUri && source.size > AUTO_DATA_URI_LIMIT ? (
                  <div className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-xs">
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
                    <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>{copy.payloadLengthLabel}</span>
                      <span>
                        {generatingDataUri
                          ? copy.generatingDataUri
                          : copy.charCount(embedValue.length.toLocaleString())}
                      </span>
                    </div>
                    {dataUriError && (
                      <div className="text-xs text-[var(--pt-danger)]">
                        {dataUriError}
                      </div>
                    )}
                    <CodeOutput
                      value={embedValue}
                      className="max-h-[380px] overflow-y-auto"
                    />
                  </>
                )}
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
