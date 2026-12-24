import { Download, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'

type CompressFormat = 'image/webp' | 'image/jpeg' | 'image/png'

interface CompressorCopy {
  loadError: string
  compressionError: string
  originalSize: string
  compressedSize: string
  calculating: string
  sizeDelta: string
  savedBytes: (size: string) => string
  largerBy: (size: string) => string
  effectiveQuality: string
  lossless: string
  targetCap: (kb: string) => string
  manualSlider: string
  compressionEyebrow: string
  encoderSettingsTitle: string
  download: string
  outputFormat: string
  formatWebp: string
  formatJpeg: string
  formatPng: string
  unsupportedSuffix: string
  qualityLabel: (q: number) => string
  overriddenByTarget: string
  presetCompact: string
  presetBalanced: string
  presetHigh: string
  targetSizeLabel: string
  targetSizeHint: string
  targetSizePlaceholder: string
  clear: string
  maxDimensionLabel: string
  dimOriginal: (w: number, h: number) => string
  dim2560: string
  dim1920: string
  dim1280: string
  dim800: string
  dim512: string
  transparencyMatte: string
  filenameLabel: (name: string) => string
  liveCompareEyebrow: string
  liveCompareTitle: string
  encoding: string
  savedPercent: (pct: string) => string
  noReduction: string
  compressedPreviewAlt: string
  originalPreviewAlt: string
  originalBadge: string
  compressedBadge: string
  splitLabel: (pos: number) => string
}

const COMPRESSOR_COPY: Record<LocaleId, CompressorCopy> = {
  en: {
    loadError: 'Failed to load image',
    compressionError: 'Compression failed',
    originalSize: 'Original Size',
    compressedSize: 'Compressed Size',
    calculating: 'Calculating',
    sizeDelta: 'Size Delta',
    savedBytes: (size) => `Saved ${size}`,
    largerBy: (size) => `Larger by ${size}`,
    effectiveQuality: 'Effective Quality',
    lossless: 'Lossless',
    targetCap: (kb) => `Target ≤ ${kb} KB`,
    manualSlider: 'Manual slider',
    compressionEyebrow: 'Compression',
    encoderSettingsTitle: 'Encoder Settings',
    download: 'Download',
    outputFormat: 'Output Format',
    formatWebp: 'WebP (Best size & alpha)',
    formatJpeg: 'JPEG (Photos, universal)',
    formatPng: 'PNG (Lossless, resize to shrink)',
    unsupportedSuffix: ' — unsupported in browser',
    qualityLabel: (q) => `Quality: ${q}%`,
    overriddenByTarget: 'Overridden by target KB',
    presetCompact: 'Compact (55%)',
    presetBalanced: 'Balanced (78%)',
    presetHigh: 'High (90%)',
    targetSizeLabel: 'Target File Size (KB, optional)',
    targetSizeHint: 'Auto-tunes quality',
    targetSizePlaceholder: 'e.g. 120',
    clear: 'Clear',
    maxDimensionLabel: 'Max Width / Height Cap',
    dimOriginal: (w, h) => `Original (${w} × ${h})`,
    dim2560: '2560 px (2.5K)',
    dim1920: '1920 px (Full HD)',
    dim1280: '1280 px (Web Hero)',
    dim800: '800 px (Blog / Card)',
    dim512: '512 px (Thumbnail)',
    transparencyMatte: 'Transparency Matte',
    filenameLabel: (name) => `Filename: ${name}`,
    liveCompareEyebrow: 'Live Compare',
    liveCompareTitle: 'Original vs. Compressed',
    encoding: 'Encoding…',
    savedPercent: (pct) => `Saved ${pct}%`,
    noReduction: 'No reduction',
    compressedPreviewAlt: 'Compressed preview',
    originalPreviewAlt: 'Original preview',
    originalBadge: 'Original',
    compressedBadge: 'Compressed',
    splitLabel: (pos) => `Split ${pos}%`,
  },
  'zh-CN': {
    loadError: '图片加载失败',
    compressionError: '压缩失败',
    originalSize: '原始大小',
    compressedSize: '压缩后大小',
    calculating: '计算中',
    sizeDelta: '体积变化',
    savedBytes: (size) => `节省 ${size}`,
    largerBy: (size) => `增加 ${size}`,
    effectiveQuality: '实际质量',
    lossless: '无损',
    targetCap: (kb) => `目标 ≤ ${kb} KB`,
    manualSlider: '手动滑块',
    compressionEyebrow: '压缩参数',
    encoderSettingsTitle: '编码设置',
    download: '下载',
    outputFormat: '输出格式',
    formatWebp: 'WebP（体积最小且支持透明）',
    formatJpeg: 'JPEG（照片通用格式）',
    formatPng: 'PNG（无损，可通过限宽缩小体积）',
    unsupportedSuffix: ' —— 当前浏览器不支持',
    qualityLabel: (q) => `压缩质量：${q}%`,
    overriddenByTarget: '已由目标 KB 覆盖',
    presetCompact: '紧凑 (55%)',
    presetBalanced: '均衡 (78%)',
    presetHigh: '高画质 (90%)',
    targetSizeLabel: '目标文件大小（KB，可选）',
    targetSizeHint: '自动调节质量',
    targetSizePlaceholder: '例如 120',
    clear: '清除',
    maxDimensionLabel: '最大宽 / 高限制',
    dimOriginal: (w, h) => `保持原尺寸 (${w} × ${h})`,
    dim2560: '2560 px (2.5K)',
    dim1920: '1920 px (Full HD)',
    dim1280: '1280 px（网页头图）',
    dim800: '800 px（博客 / 卡片）',
    dim512: '512 px（缩略图）',
    transparencyMatte: '透明背景填充色',
    filenameLabel: (name) => `文件名：${name}`,
    liveCompareEyebrow: '实时对比',
    liveCompareTitle: '原图 vs. 压缩后',
    encoding: '编码中…',
    savedPercent: (pct) => `节省 ${pct}%`,
    noReduction: '体积未减小',
    compressedPreviewAlt: '压缩后预览',
    originalPreviewAlt: '原图预览',
    originalBadge: '原图',
    compressedBadge: '压缩后',
    splitLabel: (pos) => `对比分割 ${pos}%`,
  },
  ja: {
    loadError: '画像の読み込みに失敗しました',
    compressionError: '圧縮に失敗しました',
    originalSize: '元のサイズ',
    compressedSize: '圧縮後サイズ',
    calculating: '計算中',
    sizeDelta: 'サイズ増減',
    savedBytes: (size) => `${size} 削減`,
    largerBy: (size) => `${size} 増加`,
    effectiveQuality: '適用品質',
    lossless: '可逆圧縮',
    targetCap: (kb) => `目標 ≤ ${kb} KB`,
    manualSlider: '手動スライダー',
    compressionEyebrow: '圧縮',
    encoderSettingsTitle: 'エンコード設定',
    download: 'ダウンロード',
    outputFormat: '出力形式',
    formatWebp: 'WebP（最小サイズ・透過対応）',
    formatJpeg: 'JPEG（写真向け・汎用）',
    formatPng: 'PNG（可逆圧縮・リサイズで軽量化）',
    unsupportedSuffix: ' — このブラウザでは非対応',
    qualityLabel: (q) => `品質: ${q}%`,
    overriddenByTarget: '目標 KB 設定により自動調整中',
    presetCompact: '軽量 (55%)',
    presetBalanced: 'バランス (78%)',
    presetHigh: '高画質 (90%)',
    targetSizeLabel: '目標ファイルサイズ（KB・任意）',
    targetSizeHint: '品質を自動調整',
    targetSizePlaceholder: '例: 120',
    clear: 'クリア',
    maxDimensionLabel: '最大幅 / 高さの上限',
    dimOriginal: (w, h) => `元のサイズ (${w} × ${h})`,
    dim2560: '2560 px (2.5K)',
    dim1920: '1920 px (Full HD)',
    dim1280: '1280 px（Web ヒーロー）',
    dim800: '800 px（ブログ / カード）',
    dim512: '512 px（サムネイル）',
    transparencyMatte: '透過背景の塗りつぶし色',
    filenameLabel: (name) => `ファイル名: ${name}`,
    liveCompareEyebrow: 'リアルタイム比較',
    liveCompareTitle: '元画像 vs. 圧縮後',
    encoding: 'エンコード中…',
    savedPercent: (pct) => `${pct}% 削減`,
    noReduction: '削減なし',
    compressedPreviewAlt: '圧縮後のプレビュー',
    originalPreviewAlt: '元画像のプレビュー',
    originalBadge: '元画像',
    compressedBadge: '圧縮後',
    splitLabel: (pos) => `分割位置 ${pos}%`,
  },
}

interface CompressedResult {
  blob: Blob
  url: string
  width: number
  height: number
  qualityUsed: number
}

function renderResizedCanvas(
  img: LoadedImage,
  maxDim: number,
): HTMLCanvasElement {
  let w = Math.max(1, Math.round(img.width || img.element.naturalWidth || 1))
  let h = Math.max(1, Math.round(img.height || img.element.naturalHeight || 1))
  if (maxDim > 0 && (w > maxDim || h > maxDim)) {
    const scale = Math.min(maxDim / w, maxDim / h)
    w = Math.max(1, Math.round(w * scale))
    h = Math.max(1, Math.round(h * scale))
  }
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img.element, 0, 0, w, h)
  return canvas
}

export function ImageCompressorTool() {
  const copy = useLocalizedCopy(COMPRESSOR_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null
  const [format, setFormat] = useState<CompressFormat>('image/webp')
  const [webpSupported, setWebpSupported] = useState(true)
  const [quality, setQuality] = useState(78)
  const [maxDimension, setMaxDimension] = useState(0)
  const [targetKb, setTargetKb] = useState('')
  const [matteColor, setMatteColor] = useState('#FFFFFF')
  const [result, setResult] = useState<CompressedResult | null>(null)
  const [splitPos, setSplitPos] = useState(50)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const batchRef = useRef<LoadedImage[]>([])
  batchRef.current = batch
  const resultUrlRef = useRef<string | null>(null)
  resultUrlRef.current = result?.url ?? null

  useEffect(() => {
    let active = true
    detectWebpSupport().then((supported) => {
      if (!active) return
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/jpeg' : prev))
      }
    })
    return () => {
      active = false
    }
  }, [])

  const parsedTargetKb = Number(targetKb)
  const hasValidTargetKb =
    format !== 'image/png' &&
    targetKb.trim() !== '' &&
    Number.isFinite(parsedTargetKb) &&
    parsedTargetKb > 0

  const compressOne = useCallback(
    async (
      img: LoadedImage,
    ): Promise<{ blob: Blob; width: number; height: number; qualityUsed: number }> => {
      const canvas = renderResizedCanvas(img, maxDimension)
      const targetBytes = hasValidTargetKb ? parsedTargetKb * 1024 : 0
      let chosenQuality = quality / 100
      let blob: Blob

      if (hasValidTargetKb) {
        let lo = 0.05
        let hi = 0.98
        let bestBlob = await canvasToBlob(canvas, format, lo, matteColor)
        let bestQ = lo
        for (let step = 0; step < 7; step++) {
          const mid = (lo + hi) / 2
          const attempt = await canvasToBlob(canvas, format, mid, matteColor)
          if (attempt.size <= targetBytes) {
            bestBlob = attempt
            bestQ = mid
            lo = mid
          } else {
            hi = mid
          }
        }
        blob = bestBlob
        chosenQuality = bestQ
      } else {
        blob = await canvasToBlob(canvas, format, chosenQuality, matteColor)
      }
      return {
        blob,
        width: canvas.width,
        height: canvas.height,
        qualityUsed: Math.round(chosenQuality * 100),
      }
    },
    [format, quality, maxDimension, hasValidTargetKb, parsedTargetKb, matteColor],
  )

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    const loaded: LoadedImage[] = []
    try {
      for (const f of files) {
        loaded.push(await loadImageFromFile(f))
      }
      setBatch((prev) => {
        if (prev.length === 0) setActiveIndex(0)
        return [...prev, ...loaded]
      })
      setError(null)
    } catch (err) {
      loaded.forEach((b) => revokeLoadedImage(b))
      setError(err instanceof Error ? err.message : copyRef.current.loadError)
    }
  }, [])

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
    }
  }, [])

  useEffect(() => {
    if (!source) {
      setResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url)
        return null
      })
      return
    }

    let cancelled = false
    const run = async () => {
      setBusy(true)
      try {
        const res = await compressOne(source)
        if (cancelled) return
        const url = URL.createObjectURL(res.blob)
        setResult((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url)
          return { ...res, url }
        })
        setError(null)
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : copyRef.current.compressionError,
          )
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }

    const timer = window.setTimeout(run, 80)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [source, compressOne])

  const savingsBytes = source && result ? source.size - result.blob.size : 0
  const savingsPct =
    source && result && source.size > 0
      ? ((source.size - result.blob.size) / source.size) * 100
      : 0

  const handleDownload = () => {
    if (!source || !result) return
    const ext = FORMAT_META[format as OutputImageFormat].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(result.blob, `${base}-compressed.${ext}`)
  }

  return (
    <div className="space-y-4">
      {source && (
        <ImageDropzone
          multiple
          onFiles={handleFiles}
          compact
          currentImage={source}
          onClear={() => {
            batch.forEach((b) => revokeLoadedImage(b))
            setBatch([])
            setActiveIndex(0)
          }}
        />
      )}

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
          const res = await compressOne(img)
          const ext = FORMAT_META[format as OutputImageFormat].ext
          const base = img.name.replace(/\.[^/.]+$/, '') || 'image'
          return { name: `${base}-compressed.${ext}`, blob: res.blob }
        }}
        zipFilename={`compressed-batch-${batch.length}.zip`}
      />

      {error && (
        <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 pt-mono text-xs text-[var(--pt-danger)]">
          {error}
        </div>
      )}

      {source && (
        <>
          {result && (
            <ImageRelayBar
              currentToolId="image-compressor"
              disabled={busy}
              getOutputFiles={async () => {
                const ext = FORMAT_META[format as OutputImageFormat].ext
                if (batch.length <= 1) {
                  const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
                  return [
                    new File([result.blob], `${base}-compressed.${ext}`, {
                      type: result.blob.type || format,
                    }),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const blob =
                    i === activeIndex ? result.blob : (await compressOne(img)).blob
                  const base = img.name.replace(/\.[^/.]+$/, '') || 'image'
                  files.push(
                    new File([blob], `${base}-compressed.${ext}`, {
                      type: blob.type || format,
                    }),
                  )
                }
                return files
              }}
            />
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.originalSize}
              value={formatBytes(source.size)}
              sub={`${source.width} × ${source.height} px`}
            />
            <StatTile
              label={copy.compressedSize}
              value={result ? formatBytes(result.blob.size) : '…'}
              sub={
                result
                  ? `${result.width} × ${result.height} px · ${FORMAT_META[format].label}`
                  : copy.calculating
              }
            />
            <StatTile
              label={copy.sizeDelta}
              value={
                result
                  ? `${savingsPct >= 0 ? '-' : '+'}${Math.abs(savingsPct).toFixed(1)}%`
                  : '…'
              }
              sub={
                result
                  ? savingsBytes >= 0
                    ? copy.savedBytes(formatBytes(savingsBytes))
                    : copy.largerBy(formatBytes(-savingsBytes))
                  : ''
              }
            />
            <StatTile
              label={copy.effectiveQuality}
              value={
                format === 'image/png'
                  ? copy.lossless
                  : result
                    ? `${result.qualityUsed}%`
                    : `${quality}%`
              }
              sub={
                format === 'image/png'
                  ? FORMAT_META[format].label
                  : hasValidTargetKb
                    ? copy.targetCap(String(parsedTargetKb))
                    : copy.manualSlider
              }
            />
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <div className={source ? '' : 'order-2 lg:order-1'}>
          <ToolPanel
            eyebrow={copy.compressionEyebrow}
            title={copy.encoderSettingsTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownload}
                disabled={!source || !result || busy}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {copy.download} {getImageFormatLabel(format)}
                </span>
              </ToolButton>
            }
          >
              <div className="space-y-4">
                <ToolField label={copy.outputFormat}>
                  <ImageFormatPicker
                    value={format}
                    onChange={setFormat}
                    formats={['image/webp', 'image/jpeg', 'image/png']}
                    webpSupported={webpSupported}
                    ariaLabel={copy.outputFormat}
                  />
                </ToolField>

                {format !== 'image/png' && (
                  <ToolField
                    label={copy.qualityLabel(quality)}
                    hint={hasValidTargetKb ? copy.overriddenByTarget : undefined}
                  >
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={quality}
                      disabled={hasValidTargetKb}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {[
                        { label: copy.presetCompact, q: 55 },
                        { label: copy.presetBalanced, q: 78 },
                        { label: copy.presetHigh, q: 90 },
                      ].map((p) => (
                        <button
                          key={p.q}
                          type="button"
                          onClick={() => {
                            setTargetKb('')
                            setQuality(p.q)
                          }}
                          className="pt-chip px-2 py-0.5 text-xs"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </ToolField>
                )}

                {format !== 'image/png' && (
                  <ToolField
                    label={copy.targetSizeLabel}
                    hint={copy.targetSizeHint}
                  >
                    <div className="flex items-center gap-2">
                      <ToolInput
                        type="number"
                        min={10}
                        placeholder={copy.targetSizePlaceholder}
                        value={targetKb}
                        onChange={(e) => setTargetKb(e.target.value)}
                      />
                      {targetKb && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setTargetKb('')}
                        >
                          {copy.clear}
                        </ToolButton>
                      )}
                    </div>
                  </ToolField>
                )}

                <ToolField label={copy.maxDimensionLabel}>
                  <ToolSelect
                    value={String(maxDimension)}
                    onChange={(e) => setMaxDimension(Number(e.target.value))}
                  >
                    <option value="0">
                      {source
                        ? copy.dimOriginal(source.width, source.height)
                        : copy.originalBadge}
                    </option>
                    <option value="2560">{copy.dim2560}</option>
                    <option value="1920">{copy.dim1920}</option>
                    <option value="1280">{copy.dim1280}</option>
                    <option value="800">{copy.dim800}</option>
                    <option value="512">{copy.dim512}</option>
                  </ToolSelect>
                </ToolField>

                {format === 'image/jpeg' && (
                  <ToolField label={copy.transparencyMatte}>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={matteColor}
                        onChange={(e) => setMatteColor(e.target.value)}
                        className="h-9 w-11 cursor-pointer border border-[var(--pt-border)]"
                      />
                      <ToolInput
                        value={matteColor}
                        onChange={(e) => setMatteColor(e.target.value)}
                      />
                    </div>
                  </ToolField>
                )}

                {source && (
                  <div className="flex items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-3 text-xs text-[var(--pt-ink-muted)]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                    <span>
                      {copy.filenameLabel(
                        replaceExtension(source.name, FORMAT_META[format].ext),
                      )}
                    </span>
                  </div>
                )}
              </div>
            </ToolPanel>
        </div>

        <div className={source ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.liveCompareEyebrow}
            title={copy.liveCompareTitle}
            actions={
              source && (
                <div className="flex items-center gap-2">
                  <ToolBadge tone={savingsBytes >= 0 ? 'success' : 'neutral'}>
                    {busy
                      ? copy.encoding
                      : savingsBytes >= 0
                        ? copy.savedPercent(savingsPct.toFixed(1))
                        : copy.noReduction}
                  </ToolBadge>
                </div>
              )
            }
          >
            {source ? (
              <div className="space-y-3">
                <CheckerboardStage className="min-h-[320px]">
                  <div className="relative inline-block max-h-[440px] max-w-full overflow-hidden select-none">
                    {/* Base: Compressed */}
                    <img
                      src={result?.url ?? source.url}
                      alt={copy.compressedPreviewAlt}
                      className="block max-h-[440px] max-w-full object-contain"
                    />
                    {/* Overlay: Original clipped to splitPos */}
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                    >
                      <img
                        src={source.url}
                        alt={copy.originalPreviewAlt}
                        className="block h-full w-full object-contain"
                      />
                    </div>
                    {/* Divider Line */}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                      style={{ left: `${splitPos}%` }}
                    />
                    <span className="pointer-events-none absolute top-2 left-2 bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                      {copy.originalBadge} · {formatBytes(source.size)}
                    </span>
                    <span className="pointer-events-none absolute top-2 right-2 bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white uppercase">
                      {copy.compressedBadge} · {result ? formatBytes(result.blob.size) : '…'}
                    </span>
                  </div>
                </CheckerboardStage>

                <div className="flex items-center gap-3">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label shrink-0">{copy.splitLabel(splitPos)}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </div>
              </div>
            ) : (
              <ImageDropzone multiple onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
