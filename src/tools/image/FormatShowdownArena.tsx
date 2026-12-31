import {
  Check,
  Download,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { AnimatedMetricValue } from '#/tools/pdf/AnimatedMetricValue'
import {
  CONVERTER_FORMAT_META,
  type ConversionOptions,
  type ConversionResult,
  type ConverterOutputFormat,
  type DecodedSourceImage,
  convertDecodedImage,
} from './imageConverterEngine'
import { formatBytes } from './imageUtils'

const CORE_SHOWDOWN_FORMATS: readonly ConverterOutputFormat[] = [
  'image/avif',
  'image/webp',
  'image/jpeg',
  'image/png',
]

interface ShowdownCandidate {
  format: ConverterOutputFormat
  label: string
  status: 'loading' | 'done' | 'error'
  result: ConversionResult | null
  previewUrl: string | null
  error: string | null
}

interface ShowdownCopy {
  eyebrow: (count: number) => string
  title: (name: string) => string
  close: string
  loupeHint: (count: number) => string
  zoomLabel: (z: number) => string
  addJxlBtn: string
  removeJxlBtn: string
  smallestBadge: string
  recommendedBadge: string
  wasmTag: string
  alphaKept: string
  alphaFlattened: string
  encoding: string
  failed: string
  useFormat: string
  activeFormat: string
  saveBtn: (ext: string) => string
  originalMeta: (label: string, size: string, w: number, h: number) => string
}

const SHOWDOWN_COPY: Record<LocaleId, ShowdownCopy> = {
  en: {
    eyebrow: (count) => `${count}-Format Showdown Arena`,
    title: (name) => `Live Format Race: ${name}`,
    close: 'Close Arena',
    loupeHint: (count) =>
      `Move pointer across any preview to inspect the exact same pixels across all ${count} formats simultaneously.`,
    zoomLabel: (z) => `${z}× Loupe`,
    addJxlBtn: '+ Add JXL',
    removeJxlBtn: 'JXL Included',
    smallestBadge: 'Smallest',
    recommendedBadge: 'Best All-Round',
    wasmTag: 'WASM',
    alphaKept: 'Alpha Kept',
    alphaFlattened: 'Opaque Matte',
    encoding: 'Encoding…',
    failed: 'Encode failed',
    useFormat: 'Use Format',
    activeFormat: 'Active',
    saveBtn: (ext) => `Save .${ext}`,
    originalMeta: (label, size, w, h) => `Source: ${label} · ${size} · ${w}×${h}`,
  },
  'zh-CN': {
    eyebrow: (count) => `${count} 格式同屏擂台`,
    title: (name) => `同屏画质与体积赛马：${name}`,
    close: '收起擂台',
    loupeHint: (count) =>
      `在任意画面上移动鼠标，${count} 种格式的局部像素将实时同步放大，肉眼一秒看清压缩细节与透明边缘。`,
    zoomLabel: (z) => `${z}× 放大镜`,
    addJxlBtn: '+ 加入 JXL 参战',
    removeJxlBtn: '已加入 JXL',
    smallestBadge: '最小体积',
    recommendedBadge: '综合推荐',
    wasmTag: 'WASM',
    alphaKept: '保留透明',
    alphaFlattened: '纯色铺底',
    encoding: '编码中…',
    failed: '编码失败',
    useFormat: '设为目标格式',
    activeFormat: '当前已选',
    saveBtn: (ext) => `下载 .${ext}`,
    originalMeta: (label, size, w, h) => `原图：${label} · ${size} · ${w}×${h}`,
  },
  ja: {
    eyebrow: (count) => `${count}形式リアルタイム比較アリーナ`,
    title: (name) => `同画面バトル: ${name}`,
    close: '閉じる',
    loupeHint: (count) =>
      `いずれかのプレビュー上を動かすと、${count}形式すべての同じピクセル領域をリアルタイムで同期拡大できます。`,
    zoomLabel: (z) => `${z}× ルーペ`,
    addJxlBtn: '+ JXL を追加',
    removeJxlBtn: 'JXL 参戦中',
    smallestBadge: '最小容量',
    recommendedBadge: 'バランス最適',
    wasmTag: 'WASM',
    alphaKept: '透過維持',
    alphaFlattened: '背景塗り',
    encoding: 'エンコード中…',
    failed: 'エンコード失敗',
    useFormat: 'この形式を採用',
    activeFormat: '選択中',
    saveBtn: (ext) => `.${ext} 保存`,
    originalMeta: (label, size, w, h) => `元画像: ${label} · ${size} · ${w}×${h}`,
  },
}

export interface FormatShowdownArenaProps {
  source: DecodedSourceImage
  baseOptions: ConversionOptions
  activeFormat: ConverterOutputFormat
  onSelectFormat: (fmt: ConverterOutputFormat) => void
  onDownloadCandidate: (
    fmt: ConverterOutputFormat,
    blob: Blob,
    ext: string,
  ) => void
  onClose: () => void
}

export function FormatShowdownArena({
  source,
  baseOptions,
  activeFormat,
  onSelectFormat,
  onDownloadCandidate,
  onClose,
}: FormatShowdownArenaProps) {
  const copy = useLocalizedCopy(SHOWDOWN_COPY)
  const [loupeZoom, setLoupeZoom] = useState<2 | 4>(4)
  const [includeJxl, setIncludeJxl] = useState(
    () => activeFormat === 'image/jxl',
  )
  const [focal, setFocal] = useState<{ x: number; y: number }>({
    x: 0.36,
    y: 0.34,
  })

  // All 4 core web formats now work in 100% of browsers (native or lazy Magick-WASM)!
  const visibleFormats = useMemo<readonly ConverterOutputFormat[]>(
    () =>
      includeJxl
        ? ['image/avif', 'image/jxl', 'image/webp', 'image/jpeg', 'image/png']
        : CORE_SHOWDOWN_FORMATS,
    [includeJxl],
  )

  const [candidates, setCandidates] = useState<ShowdownCandidate[]>(() =>
    visibleFormats.map((fmt) => ({
      format: fmt,
      label: CONVERTER_FORMAT_META[fmt].label,
      status: 'loading',
      result: null,
      previewUrl: null,
      error: null,
    })),
  )

  const urlsRef = useRef<Set<string>>(new Set())
  const runIdRef = useRef(0)

  const revokeAllUrls = useCallback(() => {
    for (const u of urlsRef.current) {
      URL.revokeObjectURL(u)
    }
    urlsRef.current.clear()
  }, [])

  useEffect(() => {
    return () => {
      runIdRef.current += 1
      revokeAllUrls()
    }
  }, [revokeAllUrls])

  const optionsFingerprint = [
    source.loaded.url,
    includeJxl ? 'jxl' : 'core',
    baseOptions.quality,
    baseOptions.targetMaxKb ?? 0,
    baseOptions.autoDownscaleForTarget === false ? '0' : '1',
    baseOptions.resizeMode,
    baseOptions.scale,
    baseOptions.maxEdge,
    baseOptions.matteColor,
    baseOptions.flattenAlpha ? '1' : '0',
    baseOptions.resampling,
    baseOptions.nativeWebpSupported ? '1' : '0',
    baseOptions.nativeAvifSupported ? '1' : '0',
  ].join('|')

  useEffect(() => {
    const runId = ++runIdRef.current
    revokeAllUrls()

    setCandidates(
      visibleFormats.map((fmt) => ({
        format: fmt,
        label: CONVERTER_FORMAT_META[fmt].label,
        status: 'loading',
        result: null,
        previewUrl: null,
        error: null,
      })),
    )

    let cancelled = false
    const timer = window.setTimeout(() => {
      for (const fmt of visibleFormats) {
        void convertDecodedImage(source, {
          ...baseOptions,
          format: fmt,
          keepOriginalIfSameFormat: false,
        })
          .then((res) => {
            if (cancelled || runIdRef.current !== runId) return
            const displayBlob = res.previewBlob ?? res.blob
            const url = URL.createObjectURL(displayBlob)
            urlsRef.current.add(url)
            setCandidates((prev) =>
              prev.map((c) =>
                c.format === fmt
                  ? {
                      ...c,
                      status: 'done',
                      result: res,
                      previewUrl: url,
                      error: null,
                    }
                  : c,
              ),
            )
          })
          .catch((err) => {
            if (cancelled || runIdRef.current !== runId) return
            setCandidates((prev) =>
              prev.map((c) =>
                c.format === fmt
                  ? {
                      ...c,
                      status: 'error',
                      error:
                        err instanceof Error ? err.message : 'Encode failed',
                    }
                  : c,
              ),
            )
          })
      }
    }, 60)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      runIdRef.current += 1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsFingerprint])

  const { smallestFormat, recommendedFormat } = useMemo(() => {
    const done = candidates.filter(
      (c) => c.status === 'done' && c.result !== null,
    )
    if (done.length === 0) {
      return { smallestFormat: null, recommendedFormat: null }
    }
    let minItem = done[0]
    for (const c of done) {
      if (
        (c.result?.blob.size ?? Infinity) <
        (minItem.result?.blob.size ?? Infinity)
      ) {
        minItem = c
      }
    }
    const webp = done.find((c) => c.format === 'image/webp')
    const rec = webp ? webp.format : minItem.format
    return {
      smallestFormat: minItem.format,
      recommendedFormat: rec,
    }
  }, [candidates])

  const updateFocalFromPointer = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const x = Math.max(
        0.05,
        Math.min(0.95, (e.clientX - rect.left) / rect.width),
      )
      const y = Math.max(
        0.05,
        Math.min(0.95, (e.clientY - rect.top) / rect.height),
      )
      setFocal({ x, y })
    },
    [],
  )

  const handleLoupePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // ignore if pointer capture is unavailable
      }
      updateFocalFromPointer(e)
    },
    [updateFocalFromPointer],
  )

  const gridColsClass =
    visibleFormats.length >= 5
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'

  return (
    <ToolPanel
      eyebrow={copy.eyebrow(visibleFormats.length)}
      title={copy.title(source.loaded.name)}
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolButton
            variant={includeJxl ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setIncludeJxl((v) => !v)}
          >
            {includeJxl ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>{includeJxl ? copy.removeJxlBtn : copy.addJxlBtn}</span>
          </ToolButton>

          <div className="flex gap-1">
            {([2, 4] as const).map((z) => (
              <button
                key={z}
                type="button"
                data-active={loupeZoom === z}
                onClick={() => setLoupeZoom(z)}
                className="pt-tab cursor-pointer px-2.5 py-1 pt-mono text-xs font-semibold"
              >
                {copy.zoomLabel(z)}
              </button>
            ))}
          </div>

          <ToolButton variant="ghost" size="sm" onClick={onClose}>
            <X className="h-3.5 w-3.5" />
            <span>{copy.close}</span>
          </ToolButton>
        </div>
      }
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
          <span className="flex items-center gap-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
            <span>{copy.loupeHint(visibleFormats.length)}</span>
          </span>
          <span className="pt-mono font-semibold text-[var(--pt-ink-soft)]">
            {copy.originalMeta(
              source.sourceFormatLabel,
              formatBytes(source.loaded.size),
              source.loaded.width,
              source.loaded.height,
            )}
          </span>
        </div>

        <div className={`grid gap-3 ${gridColsClass}`}>
          {candidates.map((cand) => {
            const isSmallest = smallestFormat === cand.format
            const isRecommended = recommendedFormat === cand.format
            const isActive = activeFormat === cand.format
            const fmtMeta = CONVERTER_FORMAT_META[cand.format]
            const sizeBytes = cand.result?.blob.size ?? 0
            const deltaPct =
              cand.result && source.loaded.size > 0
                ? ((sizeBytes - source.loaded.size) / source.loaded.size) * 100
                : 0

            return (
              <div
                key={cand.format}
                className={`flex flex-col overflow-hidden border bg-[var(--pt-surface-elevated)] transition-colors ${
                  isActive
                    ? 'border-[var(--pt-accent)]'
                    : isSmallest
                      ? 'border-[var(--pt-success,var(--pt-accent))]'
                      : 'border-[var(--pt-border)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Header Badges */}
                <div className="flex items-center justify-between gap-1.5 border-b border-[var(--pt-border-subtle)] px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="pt-mono text-sm font-extrabold text-[var(--pt-ink)]">
                      {cand.label}
                    </span>
                    {isSmallest && (
                      <ToolBadge tone="success">
                        <Trophy className="h-2.5 w-2.5" />
                        <span>{copy.smallestBadge}</span>
                      </ToolBadge>
                    )}
                    {!isSmallest && isRecommended && (
                      <ToolBadge tone="accent">
                        <Sparkles className="h-2.5 w-2.5" />
                        <span>{copy.recommendedBadge}</span>
                      </ToolBadge>
                    )}
                    {cand.result?.usedWasm && (
                      <span
                        title={copy.wasmTag}
                        className="inline-flex items-center gap-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)]"
                      >
                        <Zap className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    {fmtMeta.supportsAlpha && !baseOptions.flattenAlpha
                      ? copy.alphaKept
                      : copy.alphaFlattened}
                  </span>
                </div>

                {/* Synchronized Pixel Loupe Stage */}
                <div
                  onPointerMove={updateFocalFromPointer}
                  onPointerDown={handleLoupePointerDown}
                  className="relative h-40 w-full cursor-crosshair touch-none overflow-hidden select-none"
                  style={{
                    backgroundColor: 'var(--pt-surface-alt)',
                    backgroundImage:
                      'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
                    backgroundSize: '14px 14px',
                    backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
                  }}
                >
                  {cand.status === 'done' && cand.previewUrl ? (
                    <>
                      <div
                        className="h-full w-full"
                        style={{
                          backgroundImage: `url("${cand.previewUrl}")`,
                          backgroundRepeat: 'no-repeat',
                          backgroundSize: `${loupeZoom * 100}%`,
                          backgroundPosition: `${focal.x * 100}% ${focal.y * 100}%`,
                          imageRendering:
                            loupeZoom >= 4 ? 'pixelated' : 'auto',
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--pt-accent)] shadow"
                      >
                        <span className="absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--pt-accent)]" />
                      </div>
                      <span className="pointer-events-none absolute right-2 bottom-2 bg-black/70 px-1.5 py-0.5 pt-mono text-[0.75rem] font-semibold text-white">
                        {loupeZoom}× · {Math.round(focal.x * 100)}%,
                        {Math.round(focal.y * 100)}%
                      </span>
                    </>
                  ) : cand.status === 'loading' ? (
                    <div className="flex h-full flex-col items-center justify-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--pt-accent)]" />
                      <span className="pt-mono">{copy.encoding}</span>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 px-3 text-center text-xs text-[var(--pt-ink-muted)]">
                      <Layers className="h-4 w-4 opacity-50" />
                      <span className="pt-mono">
                        {cand.error || copy.failed}
                      </span>
                    </div>
                  )}
                </div>

                {/* Metrics & Actions */}
                <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="pt-mono text-base font-extrabold text-[var(--pt-ink)]">
                      {cand.result ? (
                        <AnimatedMetricValue text={formatBytes(sizeBytes)} />
                      ) : (
                        '—'
                      )}
                    </span>
                    {cand.result && (
                      <ToolBadge tone={deltaPct <= 0 ? 'success' : 'neutral'}>
                        {deltaPct <= 0
                          ? `${deltaPct.toFixed(1)}%`
                          : `+${deltaPct.toFixed(1)}%`}
                      </ToolBadge>
                    )}
                  </div>

                  {cand.result && source.loaded.size > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, Math.min(100, (sizeBytes / source.loaded.size) * 100))}%`,
                          backgroundColor:
                            deltaPct <= 0
                              ? 'var(--pt-success, var(--pt-accent))'
                              : 'var(--pt-accent)',
                        }}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 pt-0.5">
                    <ToolButton
                      variant={isActive ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={cand.status !== 'done'}
                      onClick={() => onSelectFormat(cand.format)}
                      className="flex-1"
                    >
                      {isActive && <Check className="h-3 w-3" />}
                      <span>
                        {isActive ? copy.activeFormat : copy.useFormat}
                      </span>
                    </ToolButton>

                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={!cand.result}
                      title={copy.saveBtn(cand.result?.actualExt ?? fmtMeta.ext)}
                      onClick={() =>
                        cand.result &&
                        onDownloadCandidate(
                          cand.format,
                          cand.result.blob,
                          cand.result.actualExt,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </ToolPanel>
  )
}
