import { Download, MapPin, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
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
  formatBytes,
  inspectImageMetadata,
  loadImageFromFile,
  revokeLoadedImage,
  stripJpegMetadataLossless,
} from '#/tools/image/imageUtils'
import type { ImageMetadataReport, LoadedImage } from '#/tools/image/imageUtils'

function gcd(a: number, b: number): number {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

type StripMethodId = 'lossless-jpeg' | 'reencode-webp' | 'reencode-png'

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
  locationExposed: string
  metadataStripped: string
  stripMethods: Record<StripMethodId, string>
  downloadCleanImage: string
  detectedFieldsHeading: string
  noMetadataFound: string
  metadataFieldLabels: Record<string, string>
  colorTypeLabels: Record<string, string>
  binarySegmentsHeading: string
  embedEyebrow: string
  embedTitle: string
  payloadLengthLabel: string
  charCount: (formatted: string) => string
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
      'Removes hidden camera EXIF tags, GPS coordinates, software tags, and text comments. For JPEG files, PaneTool strips APP1–APP13 & COM segments losslessly without re-compressing pixels.',
    locationExposed: 'Location Exposed',
    metadataStripped: 'Metadata Stripped',
    stripMethods: {
      'lossless-jpeg': 'Lossless JPEG segment strip (zero re-encoding)',
      'reencode-webp': 'Clean WebP re-encode (metadata removed)',
      'reencode-png': 'Clean PNG re-encode (metadata removed)',
    },
    downloadCleanImage: 'Download Clean Image',
    detectedFieldsHeading: 'Detected Metadata Fields',
    noMetadataFound: 'No camera EXIF or embedded text metadata found in this file.',
    metadataFieldLabels: {},
    colorTypeLabels: {},
    binarySegmentsHeading: 'Binary Segments / Chunks',
    embedEyebrow: 'Base64 & Embed',
    embedTitle: 'Image → Data URI / Code',
    payloadLengthLabel: 'Base64 payload length',
    charCount: (formatted) => `${formatted} chars`,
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
      '移除隐藏的相机 EXIF 标签、GPS 坐标、软件信息与文本注释。对于 JPEG 文件，PaneTool 会无损剥离 APP1–APP13 与 COM 数据段，无需重新压缩像素。',
    locationExposed: '包含位置信息',
    metadataStripped: '已清除元数据',
    stripMethods: {
      'lossless-jpeg': 'JPEG 无损数据段剥离（零重编码）',
      'reencode-webp': '纯净 WebP 重新编码（已移除全部元数据）',
      'reencode-png': '纯净 PNG 重新编码（已移除全部元数据）',
    },
    downloadCleanImage: '下载纯净图片',
    detectedFieldsHeading: '检测到的元数据字段',
    noMetadataFound: '未在此文件中检测到相机 EXIF 或内嵌文本元数据。',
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
    embedEyebrow: 'Base64 与嵌入代码',
    embedTitle: '图片 → Data URI / 代码',
    payloadLengthLabel: 'Base64 载荷长度',
    charCount: (formatted) => `${formatted} 字符`,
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
      'カメラの EXIF タグ・GPS 座標・ソフトウェア情報・テキストコメントを除去します。JPEG ファイルでは画素を再圧縮せず、APP1〜APP13 および COM セグメントを無劣化で削除します。',
    locationExposed: '位置情報あり',
    metadataStripped: 'メタデータ削除完了',
    stripMethods: {
      'lossless-jpeg': 'JPEG セグメント無劣化削除（再エンコードなし）',
      'reencode-webp': 'クリーン WebP 再エンコード（メタデータ削除済み）',
      'reencode-png': 'クリーン PNG 再エンコード（メタデータ削除済み）',
    },
    downloadCleanImage: 'クリーン画像をダウンロード',
    detectedFieldsHeading: '検出されたメタデータ項目',
    noMetadataFound:
      'このファイルからカメラ EXIF や埋め込みテキストメタデータは見つかりませんでした。',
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
    embedEyebrow: 'Base64・埋め込み',
    embedTitle: '画像 → Data URI / コード',
    payloadLengthLabel: 'Base64 ペイロード長',
    charCount: (formatted) => `${formatted} 文字`,
  },
}

export function ImageMetadataTool() {
  const copy = useLocalizedCopy(IMAGE_METADATA_COPY)
  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null
  const [report, setReport] = useState<ImageMetadataReport | null>(null)
  const [dataUri, setDataUri] = useState('')
  const [embedTab, setEmbedTab] = useState<'datauri' | 'html' | 'css'>('datauri')
  const [strippedInfo, setStrippedInfo] = useState<{
    blob: Blob
    method: StripMethodId
    savedBytes: number
  } | null>(null)
  const [stripping, setStripping] = useState(false)

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    const loaded: LoadedImage[] = []
    for (const f of files) {
      loaded.push(await loadImageFromFile(f))
    }
    setBatch((prev) => {
      if (prev.length === 0) setActiveIndex(0)
      return [...prev, ...loaded]
    })
  }, [])

  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
    }
  }, [])

  useEffect(() => {
    if (!source) {
      setReport(null)
      setDataUri('')
      setStrippedInfo(null)
      return
    }
    let cancelled = false
    setStrippedInfo(null)
    void inspectImageMetadata(source.file, source.element).then((meta) => {
      if (!cancelled) setReport(meta)
    })
    const reader = new FileReader()
    reader.onload = () => {
      if (!cancelled && typeof reader.result === 'string') setDataUri(reader.result)
    }
    reader.readAsDataURL(source.file)
    return () => {
      cancelled = true
    }
  }, [source])

  const stripOneImage = useCallback(
    async (
      img: LoadedImage,
    ): Promise<{ blob: Blob; method: StripMethodId; savedBytes: number }> => {
      const buffer = await img.file.arrayBuffer()
      const losslessJpeg = stripJpegMetadataLossless(buffer)
      if (losslessJpeg) {
        return {
          blob: losslessJpeg,
          method: 'lossless-jpeg',
          savedBytes: Math.max(0, img.size - losslessJpeg.size),
        }
      }
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img.element, 0, 0)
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
        savedBytes: Math.max(0, img.size - blob.size),
      }
    },
    [],
  )

  const handleStripMetadata = async () => {
    if (!source) return
    setStripping(true)
    try {
      const info = await stripOneImage(source)
      setStrippedInfo(info)
    } finally {
      setStripping(false)
    }
  }

  const downloadClean = () => {
    if (!source || !strippedInfo) return
    const ext =
      strippedInfo.blob.type === 'image/jpeg'
        ? 'jpg'
        : strippedInfo.blob.type === 'image/webp'
          ? 'webp'
          : 'png'
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(strippedInfo.blob, `${base}-clean.${ext}`)
  }

  const aspectStr = useMemo(() => {
    if (!source) return ''
    const g = gcd(source.width, source.height)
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

  const exifEntries = report ? Object.entries(report.exif) : []
  const pngTextEntries = report ? Object.entries(report.pngText) : []

  return (
    <div className="space-y-4">
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        title={copy.dropzoneTitle}
        subtitle={copy.dropzoneSubtitle}
        onClear={() => {
          batch.forEach((b) => revokeLoadedImage(b))
          setBatch([])
          setActiveIndex(0)
          setReport(null)
          setDataUri('')
          setStrippedInfo(null)
        }}
      />

      <BatchQueueBar
        items={batch}
        activeIndex={activeIndex}
        onSelect={setActiveIndex}
        onRemove={(idx) => {
          setBatch((prev) => {
            revokeLoadedImage(prev[idx])
            const next = prev.filter((_, i) => i !== idx)
            setActiveIndex((cur) => Math.max(0, Math.min(cur, next.length - 1)))
            return next
          })
        }}
        onClearAll={() => {
          batch.forEach((b) => revokeLoadedImage(b))
          setBatch([])
          setActiveIndex(0)
        }}
        processItem={async (img) => {
          const info = await stripOneImage(img)
          const ext =
            info.blob.type === 'image/jpeg'
              ? 'jpg'
              : info.blob.type === 'image/webp'
                ? 'webp'
                : 'png'
          const base = img.name.replace(/\.[^/.]+$/, '') || 'image'
          return { name: `${base}-clean.${ext}`, blob: info.blob }
        }}
        zipFilename={`exif-stripped-batch-${batch.length}.zip`}
      />

      {source && report && (
        <>
          {strippedInfo && (
            <ImageRelayBar
              currentToolId="image-metadata"
              getOutputFiles={() => {
                const ext =
                  strippedInfo.blob.type === 'image/jpeg'
                    ? 'jpg'
                    : strippedInfo.blob.type === 'image/webp'
                      ? 'webp'
                      : 'png'
                const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
                return [
                  new File([strippedInfo.blob], `${base}-clean.${ext}`, {
                    type: strippedInfo.blob.type || 'image/png',
                  }),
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
              sub={copy.metadataFieldCount(exifEntries.length + pngTextEntries.length)}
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

                {report.gps && (
                  <div className="flex items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 text-[var(--pt-danger)]">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span className="pt-mono font-bold">
                        GPS: {report.gps.lat.toFixed(6)}, {report.gps.lng.toFixed(6)}
                      </span>
                    </div>
                    <ToolBadge tone="danger">{copy.locationExposed}</ToolBadge>
                  </div>
                )}

                {strippedInfo && (
                  <div className="pt-row-card space-y-2.5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ToolBadge tone="success">{copy.metadataStripped}</ToolBadge>
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {formatBytes(source.size)} → {formatBytes(strippedInfo.blob.size)}
                        {strippedInfo.savedBytes > 0
                          ? ` (-${formatBytes(strippedInfo.savedBytes)})`
                          : ''}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.stripMethods[strippedInfo.method]}
                    </div>
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={downloadClean}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadCleanImage}</span>
                    </ToolButton>
                  </div>
                )}

                <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="pt-label mb-2">{copy.detectedFieldsHeading}</div>
                  {exifEntries.length === 0 && pngTextEntries.length === 0 ? (
                    <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {copy.noMetadataFound}
                    </div>
                  ) : (
                    <div className="max-h-64 space-y-1.5 overflow-y-auto">
                      {[...exifEntries, ...pngTextEntries].map(([k, v]) => (
                        <div
                          key={k}
                          className="pt-row-card flex items-center justify-between gap-3 px-3 py-1.5 text-xs"
                        >
                          <span className="pt-label shrink-0">
                            {copy.metadataFieldLabels[k] ?? k}
                          </span>
                          <span className="truncate pt-mono font-semibold text-[var(--pt-ink)]">
                            {k === 'Color Type' ? (copy.colorTypeLabels[v] ?? v) : v}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {report.segments.length > 0 && (
                  <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="pt-label mb-1.5">{copy.binarySegmentsHeading}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {report.segments.slice(0, 20).map((seg, i) => (
                        <span key={`${seg}-${i}`} className="pt-chip px-2 py-0.5 text-[0.75rem]">
                          {seg}
                        </span>
                      ))}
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
                <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span>{copy.payloadLengthLabel}</span>
                  <span>{copy.charCount(embedValue.length.toLocaleString())}</span>
                </div>
                <CodeOutput
                  value={embedValue}
                  className="max-h-[380px] overflow-y-auto"
                />
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
