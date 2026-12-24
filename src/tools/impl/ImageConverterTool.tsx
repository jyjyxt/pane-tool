import { ArrowRight, Download, RefreshCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import { LocalFolderActionButtons } from '#/tools/image/LocalFolderBatchControls'
import {
  FORMAT_META,
  canvasToBlob,
  detectAvifSupport,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'
import type { ToolEngineProps } from '#/tools/types'

export interface ImageConverterEngineConfig {
  defaultFormat?: OutputImageFormat
  defaultQuality?: number
  defaultScale?: number
}

interface QueueItem {
  id: string
  image: LoadedImage
  convertedBlob: Blob | null
  convertedUrl: string | null
  error: string | null
}

interface ConverterCopy {
  conversionError: string
  dropzoneTitle: string
  dropzoneSubtitle: string
  targetEyebrow: string
  targetTitle: string
  reconvert: string
  downloadAll: (count: number) => string
  clear: string
  targetFormatLabel: string
  formatWebp: string
  unsupportedSuffix: string
  formatPng: string
  formatJpeg: string
  formatAvif: (supported: boolean) => string
  formatBmp: string
  formatIco: string
  qualityLabel: (q: number) => string
  qualityLossless: string
  scaleLabel: string
  scaleHalf: string
  scaleNative: string
  scaleRetina: string
  scaleUltraHd: string
  matteLabel: string
  matteHintAlpha: string
  matteHintOpaque: string
  queueEyebrow: string
  queueTitle: (count: number) => string
  saveExt: (ext: string) => string
  removeItemAria: string
}

const CONVERTER_COPY: Record<LocaleId, ConverterCopy> = {
  en: {
    conversionError: 'Conversion failed',
    dropzoneTitle: 'Drop one or more images (including SVG) to batch convert',
    dropzoneSubtitle:
      'Convert between PNG, JPEG, WebP, AVIF, BMP, and multi-size ICO — zero uploads',
    targetEyebrow: 'Conversion Target',
    targetTitle: 'Format & Rasterization',
    reconvert: 'Re-convert',
    downloadAll: (count) => `Download All (${count})`,
    clear: 'Clear',
    targetFormatLabel: 'Target Format',
    formatWebp: 'WebP (.webp)',
    unsupportedSuffix: ' — unsupported in browser',
    formatPng: 'PNG (.png)',
    formatJpeg: 'JPEG (.jpg)',
    formatAvif: (supported) =>
      `AVIF (.avif)${supported ? '' : ' — unsupported in browser'}`,
    formatBmp: 'BMP (.bmp, 24-bit)',
    formatIco: 'ICO (.ico, 16/32/48px)',
    qualityLabel: (q) => `Quality: ${q}%`,
    qualityLossless: 'Quality (Lossless)',
    scaleLabel: 'Scale (Great for SVG)',
    scaleHalf: '0.5× (Half)',
    scaleNative: '1× (Native)',
    scaleRetina: '2× (Retina)',
    scaleUltraHd: '4× (Ultra HD)',
    matteLabel: 'Background Matte',
    matteHintAlpha: 'Optional (alpha preserved)',
    matteHintOpaque: 'Fills transparent pixels',
    queueEyebrow: 'Batch Queue',
    queueTitle: (count) => `Converted Files (${count})`,
    saveExt: (ext) => `Save .${ext}`,
    removeItemAria: 'Remove file',
  },
  'zh-CN': {
    conversionError: '转换失败',
    dropzoneTitle: '拖放一张或多张图片（支持 SVG）进行批量转换',
    dropzoneSubtitle:
      '支持 PNG、JPEG、WebP、AVIF、BMP 及多尺寸 ICO 互转 —— 全程本地零上传',
    targetEyebrow: '转换目标',
    targetTitle: '格式与栅格化设置',
    reconvert: '重新转换',
    downloadAll: (count) => `全部下载 (${count})`,
    clear: '清空',
    targetFormatLabel: '目标格式',
    formatWebp: 'WebP (.webp)',
    unsupportedSuffix: ' —— 当前浏览器不支持',
    formatPng: 'PNG (.png)',
    formatJpeg: 'JPEG (.jpg)',
    formatAvif: (supported) =>
      `AVIF (.avif)${supported ? '' : ' —— 当前浏览器不支持'}`,
    formatBmp: 'BMP (.bmp，24 位)',
    formatIco: 'ICO (.ico，16/32/48px)',
    qualityLabel: (q) => `质量：${q}%`,
    qualityLossless: '质量（无损）',
    scaleLabel: '缩放倍率（适合 SVG）',
    scaleHalf: '0.5×（一半）',
    scaleNative: '1×（原始尺寸）',
    scaleRetina: '2×（Retina 高清）',
    scaleUltraHd: '4×（超高清）',
    matteLabel: '背景填充色',
    matteHintAlpha: '可选（保留透明通道）',
    matteHintOpaque: '用于填充透明像素',
    queueEyebrow: '批量队列',
    queueTitle: (count) => `已转换文件 (${count})`,
    saveExt: (ext) => `保存 .${ext}`,
    removeItemAria: '移除文件',
  },
  ja: {
    conversionError: '変換に失敗しました',
    dropzoneTitle: '1枚以上の画像（SVG対応）をドロップして一括変換',
    dropzoneSubtitle:
      'PNG・JPEG・WebP・AVIF・BMP・マルチサイズ ICO に対応 — アップロード不要',
    targetEyebrow: '変換先',
    targetTitle: '形式とラスタライズ設定',
    reconvert: '再変換',
    downloadAll: (count) => `すべてダウンロード (${count})`,
    clear: 'クリア',
    targetFormatLabel: '変換後の形式',
    formatWebp: 'WebP (.webp)',
    unsupportedSuffix: ' — このブラウザでは非対応',
    formatPng: 'PNG (.png)',
    formatJpeg: 'JPEG (.jpg)',
    formatAvif: (supported) =>
      `AVIF (.avif)${supported ? '' : ' — このブラウザでは非対応'}`,
    formatBmp: 'BMP (.bmp, 24-bit)',
    formatIco: 'ICO (.ico, 16/32/48px)',
    qualityLabel: (q) => `品質: ${q}%`,
    qualityLossless: '品質（可逆圧縮）',
    scaleLabel: '倍率（SVG に最適）',
    scaleHalf: '0.5×（半分）',
    scaleNative: '1×（等倍）',
    scaleRetina: '2×（Retina）',
    scaleUltraHd: '4×（Ultra HD）',
    matteLabel: '背景の塗りつぶし色',
    matteHintAlpha: '任意（透過を保持）',
    matteHintOpaque: '透過ピクセルを塗りつぶします',
    queueEyebrow: '一括キュー',
    queueTitle: (count) => `変換済みファイル (${count})`,
    saveExt: (ext) => `.${ext} を保存`,
    removeItemAria: 'ファイルを削除',
  },
}

export function ImageConverterTool({
  config,
}: ToolEngineProps<ImageConverterEngineConfig>) {
  const copy = useLocalizedCopy(CONVERTER_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const [items, setItems] = useState<QueueItem[]>([])
  const [targetFormat, setTargetFormat] = useState<OutputImageFormat>(
    config?.defaultFormat ?? 'image/webp',
  )
  const [quality, setQuality] = useState(config?.defaultQuality ?? 88)
  const [scale, setScale] = useState(config?.defaultScale ?? 1)
  const [matteColor, setMatteColor] = useState('#FFFFFF')
  const [webpSupported, setWebpSupported] = useState(true)
  const [avifSupported, setAvifSupported] = useState(false)
  const [converting, setConverting] = useState(false)

  const itemsRef = useRef<QueueItem[]>([])
  itemsRef.current = items
  const runIdRef = useRef(0)

  useEffect(() => {
    let active = true
    Promise.all([detectWebpSupport(), detectAvifSupport()]).then(
      ([webp, avif]) => {
        if (!active) return
        setWebpSupported(webp)
        setAvifSupported(avif)
        setTargetFormat((prev) => {
          if (prev === 'image/webp' && !webp) return 'image/png'
          if (prev === 'image/avif' && !avif) return webp ? 'image/webp' : 'image/png'
          return prev
        })
      },
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      runIdRef.current += 1
      for (const item of itemsRef.current) {
        revokeLoadedImage(item.image)
        if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
      }
    }
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    const loaded: QueueItem[] = []
    for (const file of files) {
      try {
        const img = await loadImageFromFile(file)
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          image: img,
          convertedBlob: null,
          convertedUrl: null,
          error: null,
        })
      } catch {
        // skip unreadable file
      }
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded])
    }
  }, [])

  const runConversion = useCallback(
    async (snapshot: QueueItem[]) => {
      const runId = ++runIdRef.current
      if (snapshot.length === 0) {
        setConverting(false)
        return
      }
      setConverting(true)
      try {
        const updated = await Promise.all(
          snapshot.map(async (item) => {
            try {
              const w = Math.max(1, Math.round(item.image.width * scale))
              const h = Math.max(1, Math.round(item.image.height * scale))
              const canvas = document.createElement('canvas')
              canvas.width = w
              canvas.height = h
              const ctx = canvas.getContext('2d')!
              ctx.imageSmoothingEnabled = true
              ctx.imageSmoothingQuality = 'high'
              ctx.drawImage(item.image.element, 0, 0, w, h)
              const blob = await canvasToBlob(
                canvas,
                targetFormat,
                quality / 100,
                matteColor,
              )
              return { id: item.id, blob, error: null as string | null }
            } catch (err) {
              return {
                id: item.id,
                blob: null as Blob | null,
                error:
                  err instanceof Error
                    ? err.message
                    : copyRef.current.conversionError,
              }
            }
          }),
        )
        if (runIdRef.current !== runId) return
        const updatedMap = new Map(updated.map((u) => [u.id, u]))
        setItems((prev) =>
          prev.map((item) => {
            const match = updatedMap.get(item.id)
            if (!match) return item
            if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
            return {
              ...item,
              convertedBlob: match.blob,
              convertedUrl: match.blob ? URL.createObjectURL(match.blob) : null,
              error: match.error,
            }
          }),
        )
      } finally {
        if (runIdRef.current === runId) {
          setConverting(false)
        }
      }
    },
    [targetFormat, quality, scale, matteColor],
  )

  const convertAll = useCallback(() => {
    void runConversion(itemsRef.current)
  }, [runConversion])

  // Auto-convert whenever target settings or queue length changes
  const queueSignature = items.map((i) => i.id).join('|')
  useEffect(() => {
    if (itemsRef.current.length === 0) {
      runIdRef.current += 1
      setConverting(false)
      return
    }
    const snapshot = itemsRef.current
    const t = window.setTimeout(() => {
      void runConversion(snapshot)
    }, 60)
    return () => {
      window.clearTimeout(t)
      runIdRef.current += 1
    }
  }, [queueSignature, runConversion])

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) {
        revokeLoadedImage(target.image)
        if (target.convertedUrl) URL.revokeObjectURL(target.convertedUrl)
      }
      return prev.filter((i) => i.id !== id)
    })
  }

  const clearAll = () => {
    runIdRef.current += 1
    setConverting(false)
    for (const item of itemsRef.current) {
      revokeLoadedImage(item.image)
      if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
    }
    setItems([])
  }

  const downloadAll = () => {
    const ext = FORMAT_META[targetFormat].ext
    items.forEach((item, index) => {
      if (!item.convertedBlob) return
      window.setTimeout(() => {
        downloadBlob(
          item.convertedBlob!,
          replaceExtension(item.image.name, ext),
        )
      }, index * 140)
    })
  }

  const meta = FORMAT_META[targetFormat]

  const convertLoadedImage = useCallback(
    async (image: LoadedImage) => {
      const w = Math.max(1, Math.round(image.width * scale))
      const h = Math.max(1, Math.round(image.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image.element, 0, 0, w, h)
      const blob = await canvasToBlob(
        canvas,
        targetFormat,
        quality / 100,
        matteColor,
      )
      return {
        name: replaceExtension(image.name, FORMAT_META[targetFormat].ext),
        blob,
      }
    },
    [targetFormat, quality, scale, matteColor],
  )

  const processQueuedForFolder = useCallback(
    async (index: number) => {
      const item = items[index]
      if (!item) return null
      if (item.convertedBlob) {
        return {
          name: replaceExtension(item.image.name, FORMAT_META[targetFormat].ext),
          blob: item.convertedBlob,
        }
      }
      return convertLoadedImage(item.image)
    },
    [items, targetFormat, convertLoadedImage],
  )

  const processRawFileForWatch = useCallback(
    async (file: File) => {
      const loaded = await loadImageFromFile(file)
      try {
        return await convertLoadedImage(loaded)
      } finally {
        revokeLoadedImage(loaded)
      }
    },
    [convertLoadedImage],
  )

  return (
    <div className="space-y-4">
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        compact={items.length > 0}
        currentImage={items[0]?.image ?? null}
        onClear={clearAll}
        title={copy.dropzoneTitle}
        subtitle={copy.dropzoneSubtitle}
      />

      {items.some((i) => i.convertedBlob) && (
        <ImageRelayBar
          currentToolId="image-converter"
          disabled={converting}
          getOutputFiles={() => {
            const ext = FORMAT_META[targetFormat].ext
            return items
              .filter((i) => i.convertedBlob)
              .map(
                (i) =>
                  new File(
                    [i.convertedBlob!],
                    replaceExtension(i.image.name, ext),
                    { type: i.convertedBlob!.type || targetFormat },
                  ),
              )
          }}
        />
      )}

      {items.length > 0 && (
        <ToolPanel
          eyebrow={copy.queueEyebrow}
          title={copy.queueTitle(items.length)}
        >
          <div className="space-y-2.5">
            {items.map((item) => {
              const outName = replaceExtension(item.image.name, meta.ext)
              const ratio =
                item.convertedBlob && item.image.size > 0
                  ? ((item.convertedBlob.size - item.image.size) / item.image.size) * 100
                  : 0
              return (
                <div
                  key={item.id}
                  className="pt-row-card flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={item.convertedUrl ?? item.image.url}
                      alt={item.image.name}
                      className="h-12 w-12 shrink-0 border border-[var(--pt-border)] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        <span className="truncate">{item.image.name}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                        <span className="truncate text-[var(--pt-accent)]">{outName}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                        <span>
                          {Math.round(item.image.width * scale)} ×{' '}
                          {Math.round(item.image.height * scale)} px
                        </span>
                        <span>·</span>
                        <span>{formatBytes(item.image.size)}</span>
                        <span>→</span>
                        <span className="font-semibold text-[var(--pt-ink)]">
                          {item.convertedBlob ? formatBytes(item.convertedBlob.size) : '…'}
                        </span>
                        {item.convertedBlob && (
                          <ToolBadge tone={ratio <= 0 ? 'success' : 'neutral'}>
                            {ratio <= 0
                              ? `${ratio.toFixed(0)}%`
                              : `+${ratio.toFixed(0)}%`}
                          </ToolBadge>
                        )}
                      </div>
                      {item.error && (
                        <div className="mt-1 pt-mono text-xs text-[var(--pt-danger)]">
                          {item.error}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <ToolButton
                      variant="primary"
                      size="sm"
                      disabled={!item.convertedBlob}
                      onClick={() =>
                        item.convertedBlob && downloadBlob(item.convertedBlob, outName)
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.saveExt(meta.ext)}</span>
                    </ToolButton>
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
      )}

      <ToolPanel
        eyebrow={copy.targetEyebrow}
        title={copy.targetTitle}
        actions={
          items.length > 0 && (
            <>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={convertAll}
                disabled={converting}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${converting ? 'animate-spin' : ''}`} />
                <span>{copy.reconvert}</span>
              </ToolButton>
              <ToolButton
                variant="primary"
                size="sm"
                onClick={downloadAll}
                disabled={converting || !items.some((i) => i.convertedBlob)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadAll(items.length)}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            </>
          )
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={copy.targetFormatLabel}>
            <ToolSelect
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as OutputImageFormat)}
            >
              <option value="image/webp" disabled={!webpSupported}>
                {copy.formatWebp}
                {webpSupported ? '' : copy.unsupportedSuffix}
              </option>
              <option value="image/png">{copy.formatPng}</option>
              <option value="image/jpeg">{copy.formatJpeg}</option>
              <option value="image/avif" disabled={!avifSupported}>
                {copy.formatAvif(avifSupported)}
              </option>
              <option value="image/bmp">{copy.formatBmp}</option>
              <option value="image/x-icon">{copy.formatIco}</option>
            </ToolSelect>
          </ToolField>

          <ToolField
            label={meta.lossy ? copy.qualityLabel(quality) : copy.qualityLossless}
          >
            <input
              type="range"
              min={10}
              max={100}
              disabled={!meta.lossy}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)] disabled:opacity-40"
            />
          </ToolField>

          <ToolField label={copy.scaleLabel}>
            <ToolSelect
              value={String(scale)}
              onChange={(e) => setScale(Number(e.target.value))}
            >
              <option value="0.5">{copy.scaleHalf}</option>
              <option value="1">{copy.scaleNative}</option>
              <option value="2">{copy.scaleRetina}</option>
              <option value="4">{copy.scaleUltraHd}</option>
            </ToolSelect>
          </ToolField>

          <ToolField
            label={copy.matteLabel}
            hint={meta.supportsAlpha ? copy.matteHintAlpha : copy.matteHintOpaque}
          >
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={matteColor}
                disabled={meta.supportsAlpha}
                onChange={(e) => setMatteColor(e.target.value)}
                className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] disabled:opacity-40"
              />
              <ToolInput
                value={matteColor}
                disabled={meta.supportsAlpha}
                onChange={(e) => setMatteColor(e.target.value)}
              />
            </div>
          </ToolField>
        </div>
      </ToolPanel>

      <LocalFolderActionButtons
        itemCount={items.length}
        processQueuedItem={processQueuedForFolder}
        processRawFile={processRawFileForWatch}
        disabled={converting}
      />
    </div>
  )
}
