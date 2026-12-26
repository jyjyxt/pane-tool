import {
  ChevronLeft,
  ChevronRight,
  FileText,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ToolButton, ToolSelect } from '#/components/ui/Primitives'
import {
  type BankTransactionRow,
  type ColumnSplitsPct,
  MIN_COLUMN_GAP_PCT,
  normalizeColumnSplits,
} from './bankStatementEngine'
import { loadPdfJs } from './pdfScannerEngine'

export interface LoadedStatementSource {
  id: string
  fileName: string
  bytes: Uint8Array
  password?: string
  pageCount: number
  openingBalance: number | null
  detectedOpeningBalance?: number | null
  suggestedSplits: ColumnSplitsPct
  headerFound: boolean
  isScannedLikely: boolean
  thumbUrl: string | null
  rawPages: import('./bankStatementEngine').RawPageTokens[]
}

export interface SourceViewerCopy {
  title: string
  pageOf: (cur: number, total: number) => string
  prevPage: string
  nextPage: string
  zoomLabel: string
  dividersToggle: string
  resetDividers: string
  dragHint: string
  clickBandHint: string
  loadingPage: string
  closeViewer: string
  locateRow: (date: string, desc: string) => string
  dividerLabels: Record<keyof ColumnSplitsPct, string>
  colDate: string
  colDesc: string
  colDebit: string
  colCredit: string
  colBalance: string
}

const DIVIDER_DEFS: ReadonlyArray<{
  key: keyof ColumnSplitsPct
  color: string
}> = [
  { key: 'dateEnd', color: '#2563eb' },
  { key: 'descEnd', color: '#059669' },
  { key: 'debitEnd', color: '#d97706' },
  { key: 'creditEnd', color: '#dc2626' },
]

const ZOOM_LEVELS = [100, 150, 200] as const
type ZoomLevel = (typeof ZOOM_LEVELS)[number]

const MAX_CACHED_PAGES = 14

type PdfJsModule = Awaited<ReturnType<typeof loadPdfJs>>
type PdfLoadingTask = ReturnType<PdfJsModule['getDocument']>
type PdfDocumentProxy = Awaited<PdfLoadingTask['promise']>

interface CachedPdfEntry {
  loadingTask: PdfLoadingTask
  docPromise: Promise<PdfDocumentProxy>
}

function clampDividerValue(
  key: keyof ColumnSplitsPct,
  rawValue: number,
  splits: ColumnSplitsPct,
): number {
  const cur = normalizeColumnSplits(splits)
  if (key === 'dateEnd') {
    return Math.max(5, Math.min(cur.descEnd - MIN_COLUMN_GAP_PCT, rawValue))
  }
  if (key === 'descEnd') {
    return Math.max(
      cur.dateEnd + MIN_COLUMN_GAP_PCT,
      Math.min(cur.debitEnd - MIN_COLUMN_GAP_PCT, rawValue),
    )
  }
  if (key === 'debitEnd') {
    return Math.max(
      cur.descEnd + MIN_COLUMN_GAP_PCT,
      Math.min(cur.creditEnd - MIN_COLUMN_GAP_PCT, rawValue),
    )
  }
  return Math.max(cur.debitEnd + MIN_COLUMN_GAP_PCT, Math.min(95, rawValue))
}

function canvasToObjectUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(URL.createObjectURL(blob))
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.84))
          }
        },
        'image/jpeg',
        0.84,
      )
    } else {
      resolve(canvas.toDataURL('image/jpeg', 0.84))
    }
  })
}

function revokeIfBlobUrl(url: string) {
  if (url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(url)
    } catch {
      // ignore
    }
  }
}

export function StatementSourceViewer({
  sources,
  activeSourceId,
  activePage,
  onSelectSource,
  onSelectPage,
  rows,
  highlightedRowId,
  selectedRowId,
  onSelectRow,
  showDividers,
  onToggleDividers,
  splits,
  onChangeSplits,
  onDividerDragStart,
  onDividerDragEnd,
  onResetSplits,
  copy,
  onClose,
  isMobileSheet = false,
}: {
  sources: readonly LoadedStatementSource[]
  activeSourceId: string
  activePage: number
  onSelectSource: (sourceId: string) => void
  onSelectPage: (page: number) => void
  rows: readonly BankTransactionRow[]
  highlightedRowId: string | null
  selectedRowId: string | null
  onSelectRow: (rowId: string) => void
  showDividers: boolean
  onToggleDividers: (next: boolean) => void
  splits: ColumnSplitsPct
  onChangeSplits: (next: ColumnSplitsPct) => void
  onDividerDragStart?: () => void
  onDividerDragEnd?: (finalSplits: ColumnSplitsPct) => void
  onResetSplits: () => void
  copy: SourceViewerCopy
  onClose?: () => void
  isMobileSheet?: boolean
}) {
  const activeSource = useMemo(
    () => sources.find((s) => s.id === activeSourceId) ?? sources[0] ?? null,
    [sources, activeSourceId],
  )

  const clampedPage = activeSource
    ? Math.max(1, Math.min(activePage, activeSource.pageCount))
    : 1

  const [zoom, setZoom] = useState<ZoomLevel>(100)
  const cacheRef = useRef<Map<string, string>>(new Map())
  const docCacheRef = useRef<Map<string, CachedPdfEntry>>(new Map())
  const renderSeqRef = useRef(0)
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null)
  const [isRendering, setIsRendering] = useState(false)

  // Clean up all cached Blob URLs and PDFDocumentProxy instances on unmount
  useEffect(() => {
    const cache = cacheRef.current
    const docCache = docCacheRef.current
    return () => {
      for (const url of cache.values()) revokeIfBlobUrl(url)
      cache.clear()
      for (const entry of docCache.values()) {
        void entry.loadingTask.destroy().catch(() => {})
      }
      docCache.clear()
    }
  }, [])

  // Evict page image cache and PDFDocumentProxy entries belonging to removed sources
  useEffect(() => {
    const validIds = new Set(sources.map((s) => s.id))
    const cache = cacheRef.current
    for (const [key, url] of cache.entries()) {
      const srcId = key.split('::')[0]
      if (!validIds.has(srcId)) {
        revokeIfBlobUrl(url)
        cache.delete(key)
      }
    }
    const docCache = docCacheRef.current
    for (const [srcId, entry] of docCache.entries()) {
      if (!validIds.has(srcId)) {
        void entry.loadingTask.destroy().catch(() => {})
        docCache.delete(srcId)
      }
    }
  }, [sources])

  const getOrOpenPdfDoc = useCallback(async (source: LoadedStatementSource) => {
    const docCache = docCacheRef.current
    const existing = docCache.get(source.id)
    if (existing) {
      return existing.docPromise
    }
    const pdfjsLib = await loadPdfJs()
    // Re-check after async loadPdfJs in case another render opened it first
    const raced = docCache.get(source.id)
    if (raced) {
      return raced.docPromise
    }
    const loadingTask = pdfjsLib.getDocument({
      data: source.bytes.slice(),
      ...(source.password ? { password: source.password } : {}),
    })
    const docPromise = loadingTask.promise
    docCache.set(source.id, { loadingTask, docPromise })
    try {
      return await docPromise
    } catch (err) {
      docCache.delete(source.id)
      void loadingTask.destroy().catch(() => {})
      throw err
    }
  }, [])

  // Render active page on demand using cached PDFDocumentProxy + LRU image cache
  useEffect(() => {
    if (!activeSource) {
      setRenderedUrl(null)
      return
    }
    const cacheKey = `${activeSource.id}::${clampedPage}::${zoom}`
    const cached = cacheRef.current.get(cacheKey)
    if (cached) {
      // Refresh LRU position
      cacheRef.current.delete(cacheKey)
      cacheRef.current.set(cacheKey, cached)
      setRenderedUrl(cached)
      setIsRendering(false)
      return
    }

    const seq = ++renderSeqRef.current
    setIsRendering(true)
    const baseDpi = isMobileSheet ? 108 : 124
    const dpi = Math.min(240, Math.round(baseDpi * (zoom / 100)))

    void (async () => {
      try {
        const doc = await getOrOpenPdfDoc(activeSource)
        if (renderSeqRef.current !== seq) return
        const page = await doc.getPage(clampedPage)
        if (renderSeqRef.current !== seq) return

        const viewport = page.getViewport({ scale: dpi / 72 })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(viewport.width))
        canvas.height = Math.max(1, Math.round(viewport.height))
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas 2D context unavailable')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        await page.render({ canvasContext: ctx, viewport, canvas }).promise
        if (renderSeqRef.current !== seq) return

        const url = await canvasToObjectUrl(canvas)
        if (renderSeqRef.current !== seq) {
          revokeIfBlobUrl(url)
          return
        }
        const cache = cacheRef.current
        cache.set(cacheKey, url)
        while (cache.size > MAX_CACHED_PAGES) {
          const oldestKey = cache.keys().next().value
          if (oldestKey === undefined || oldestKey === cacheKey) break
          const oldUrl = cache.get(oldestKey)
          if (oldUrl) revokeIfBlobUrl(oldUrl)
          cache.delete(oldestKey)
        }
        setRenderedUrl(url)
        setIsRendering(false)
      } catch {
        if (renderSeqRef.current !== seq) return
        setIsRendering(false)
      }
    })()
  }, [activeSource, clampedPage, isMobileSheet, zoom, getOrOpenPdfDoc])

  // Rows belonging to currently visible source + page
  const pageRows = useMemo(() => {
    if (!activeSource) return []
    return rows.filter(
      (r) =>
        (r.sourceId ? r.sourceId === activeSource.id : true) &&
        r.page === clampedPage &&
        r.sourceBox,
    )
  }, [rows, activeSource, clampedPage])

  // Direct-manipulation vertical column dividers via Pointer Events
  const stageRef = useRef<HTMLDivElement>(null)
  const [draggingKey, setDraggingKey] = useState<keyof ColumnSplitsPct | null>(null)
  const safeSplits = useMemo(() => normalizeColumnSplits(splits), [splits])
  const latestSplitsRef = useRef(safeSplits)
  latestSplitsRef.current = safeSplits

  const updateDividerFromClientX = useCallback(
    (key: keyof ColumnSplitsPct, clientX: number) => {
      const el = stageRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0) return
      const rawPct = Math.round(((clientX - rect.left) / rect.width) * 100)
      const cur = normalizeColumnSplits(latestSplitsRef.current)
      const clamped = clampDividerValue(key, rawPct, cur)

      if (clamped !== cur[key]) {
        const next = { ...cur, [key]: clamped }
        latestSplitsRef.current = next
        onChangeSplits(next)
      }
    },
    [onChangeSplits],
  )

  const handleDividerPointerDown = (
    key: keyof ColumnSplitsPct,
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    onDividerDragStart?.()
    setDraggingKey(key)
    updateDividerFromClientX(key, e.clientX)
  }

  const handleDividerPointerMove = (
    key: keyof ColumnSplitsPct,
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (draggingKey !== key) return
    e.preventDefault()
    updateDividerFromClientX(key, e.clientX)
  }

  const handleDividerPointerUp = (
    key: keyof ColumnSplitsPct,
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (draggingKey !== key) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    setDraggingKey(null)
    onDividerDragEnd?.(latestSplitsRef.current)
  }

  const handleDividerKeyDown = (
    key: keyof ColumnSplitsPct,
    e: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const step = e.shiftKey ? 5 : 1
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const delta = e.key === 'ArrowRight' ? step : -step
    const cur = normalizeColumnSplits(splits)
    const clamped = clampDividerValue(key, cur[key] + delta, cur)

    if (clamped !== cur[key]) {
      onDividerDragStart?.()
      const next = { ...cur, [key]: clamped }
      latestSplitsRef.current = next
      onChangeSplits(next)
      onDividerDragEnd?.(next)
    }
  }

  if (!activeSource) return null

  const activeFocusId = highlightedRowId ?? selectedRowId

  const stageWidthClass =
    zoom === 100
      ? 'w-full max-w-[560px]'
      : zoom === 150
        ? 'w-[150%] min-w-[540px] max-w-[840px]'
        : 'w-[200%] min-w-[720px] max-w-[1120px]'

  return (
    <div className="flex h-full min-w-0 flex-col border border-[var(--pt-border)] bg-[var(--pt-surface)]">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
          {sources.length > 1 ? (
            <ToolSelect
              size="sm"
              value={activeSource.id}
              onChange={(e) => {
                onSelectSource(e.target.value)
                onSelectPage(1)
              }}
              className="w-auto max-w-full"
              aria-label={copy.title}
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fileName}
                </option>
              ))}
            </ToolSelect>
          ) : (
            <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
              {copy.title}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom Toggle (100% / 150% / 200%) */}
          <div
            role="group"
            aria-label={copy.zoomLabel}
            className="inline-flex items-center border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5 pt-mono text-[10px]"
          >
            {ZOOM_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setZoom(lvl)}
                aria-pressed={zoom === lvl}
                className={`cursor-pointer px-1.5 py-0.5 transition-colors ${
                  zoom === lvl
                    ? 'bg-[var(--pt-accent)] font-bold text-[var(--pt-accent-ink)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                }`}
              >
                {lvl}%
              </button>
            ))}
          </div>

          {/* Page Stepper */}
          {activeSource.pageCount > 1 && (
            <div className="inline-flex items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1 py-0.5 pt-mono text-[11px]">
              <button
                type="button"
                disabled={clampedPage <= 1}
                onClick={() => onSelectPage(clampedPage - 1)}
                className="cursor-pointer p-0.5 text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-35"
                aria-label={copy.prevPage}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 text-[var(--pt-ink-muted)]">
                {copy.pageOf(clampedPage, activeSource.pageCount)}
              </span>
              <button
                type="button"
                disabled={clampedPage >= activeSource.pageCount}
                onClick={() => onSelectPage(clampedPage + 1)}
                className="cursor-pointer p-0.5 text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-35"
                aria-label={copy.nextPage}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              aria-label={copy.closeViewer}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Column Divider Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] px-3 py-2 text-[11px]">
        <ToolButton
          variant={showDividers ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => onToggleDividers(!showDividers)}
        >
          <SlidersHorizontal className="h-3 w-3" />
          {copy.dividersToggle}
        </ToolButton>

        {showDividers ? (
          <button
            type="button"
            onClick={onResetSplits}
            className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[11px] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
          >
            <RotateCcw className="h-3 w-3" />
            {copy.resetDividers}
          </button>
        ) : (
          <span className="text-[var(--pt-ink-muted)]">{copy.clickBandHint}</span>
        )}
      </div>

      {/* Column Zone Legend (visible when manual dividers are active) */}
      {showDividers && (
        <div className="border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]/60 px-3 py-1.5">
          <div className="relative h-5 w-full overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] pt-mono text-[10px] font-semibold">
            <span
              className="absolute inset-y-0 flex items-center justify-center truncate bg-blue-500/15 px-1 text-blue-600 dark:text-blue-300"
              style={{ left: '0%', width: `${safeSplits.dateEnd}%` }}
            >
              {copy.colDate}
            </span>
            <span
              className="absolute inset-y-0 flex items-center justify-center truncate bg-emerald-500/15 px-1 text-emerald-700 dark:text-emerald-300"
              style={{
                left: `${safeSplits.dateEnd}%`,
                width: `${safeSplits.descEnd - safeSplits.dateEnd}%`,
              }}
            >
              {copy.colDesc}
            </span>
            <span
              className="absolute inset-y-0 flex items-center justify-center truncate bg-amber-500/15 px-1 text-amber-700 dark:text-amber-300"
              style={{
                left: `${safeSplits.descEnd}%`,
                width: `${safeSplits.debitEnd - safeSplits.descEnd}%`,
              }}
            >
              {copy.colDebit}
            </span>
            <span
              className="absolute inset-y-0 flex items-center justify-center truncate bg-rose-500/15 px-1 text-rose-700 dark:text-rose-300"
              style={{
                left: `${safeSplits.debitEnd}%`,
                width: `${safeSplits.creditEnd - safeSplits.debitEnd}%`,
              }}
            >
              {copy.colCredit}
            </span>
            <span
              className="absolute inset-y-0 flex items-center justify-center truncate bg-purple-500/15 px-1 text-purple-700 dark:text-purple-300"
              style={{
                left: `${safeSplits.creditEnd}%`,
                width: `${100 - safeSplits.creditEnd}%`,
              }}
            >
              {copy.colBalance}
            </span>
          </div>
          <div className="mt-1 text-[10px] text-[var(--pt-ink-muted)]">{copy.dragHint}</div>
        </div>
      )}

      {/* Rendered PDF Page Canvas + Overlays */}
      <div className="relative flex-1 overflow-auto bg-[var(--pt-surface-alt)] p-2.5 sm:p-3">
        <div
          ref={stageRef}
          className={`relative mx-auto select-none bg-white shadow-md ring-1 ring-black/10 ${stageWidthClass}`}
        >
          {renderedUrl ? (
            <img
              src={renderedUrl}
              alt={`${activeSource.fileName} ${copy.pageOf(clampedPage, activeSource.pageCount)}`}
              draggable={false}
              className="block h-auto w-full"
            />
          ) : (
            <div className="flex aspect-[612/792] items-center justify-center bg-white text-xs text-neutral-500">
              {copy.loadingPage}
            </div>
          )}

          {isRendering && renderedUrl && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/50">
              <span className="border border-neutral-300 bg-white px-2.5 py-1 pt-mono text-[11px] text-neutral-700 shadow-sm">
                {copy.loadingPage}
              </span>
            </div>
          )}

          {/* Interactive Transaction Highlight Bands */}
          {renderedUrl &&
            pageRows.map((row) => {
              const box = row.sourceBox
              if (!box) return null
              const isFocused = activeFocusId === row.id
              const isMismatch = row.balanceStatus === 'mismatch'
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onSelectRow(row.id)}
                  title={`${row.date} · ${row.description}`}
                  className={`absolute cursor-pointer transition-all duration-150 ${
                    isFocused
                      ? isMismatch
                        ? 'z-10 rounded-[3px] bg-amber-500/20 ring-2 ring-amber-500'
                        : 'z-10 rounded-[3px] bg-blue-500/14 ring-2 ring-blue-500'
                      : isMismatch
                        ? 'z-[5] rounded-[2px] bg-amber-400/14 ring-1 ring-amber-500/60 hover:bg-amber-400/24'
                        : 'z-[4] rounded-[2px] hover:bg-blue-500/10'
                  }`}
                  style={{
                    top: `${box.topPct}%`,
                    height: `${box.heightPct}%`,
                    left: `${box.leftPct}%`,
                    width: `${box.widthPct}%`,
                  }}
                  aria-label={copy.locateRow(row.date, row.description)}
                >
                  {/* Individual field pills light up on the focused row (receipt-to-row style) */}
                  {isFocused &&
                    box.fields.map((f, idx) => {
                      const relLeft =
                        box.widthPct > 0 ? ((f.leftPct - box.leftPct) / box.widthPct) * 100 : 0
                      const relWidth =
                        box.widthPct > 0 ? (f.widthPct / box.widthPct) * 100 : 0
                      const fieldTint =
                        f.kind === 'date'
                          ? 'bg-blue-500/22'
                          : f.kind === 'debit'
                            ? 'bg-rose-500/22'
                            : f.kind === 'credit'
                              ? 'bg-emerald-500/22'
                              : f.kind === 'balance'
                                ? 'bg-indigo-500/22'
                                : 'bg-blue-400/14'
                      return (
                        <span
                          key={`${f.kind}-${idx}`}
                          className={`pointer-events-none absolute inset-y-0 rounded-[2px] ${fieldTint}`}
                          style={{
                            left: `${Math.max(0, relLeft)}%`,
                            width: `${Math.max(2, Math.min(100, relWidth))}%`,
                          }}
                        />
                      )
                    })}
                </button>
              )
            })}

          {/* Direct-Manipulation Draggable Column Dividers */}
          {showDividers &&
            renderedUrl &&
            DIVIDER_DEFS.map((div) => {
              const pct = safeSplits[div.key]
              const isDraggingThis = draggingKey === div.key
              return (
                <div
                  key={div.key}
                  role="slider"
                  tabIndex={0}
                  aria-label={copy.dividerLabels[div.key]}
                  aria-valuemin={5}
                  aria-valuemax={95}
                  aria-valuenow={pct}
                  onPointerDown={(e) => handleDividerPointerDown(div.key, e)}
                  onPointerMove={(e) => handleDividerPointerMove(div.key, e)}
                  onPointerUp={(e) => handleDividerPointerUp(div.key, e)}
                  onPointerCancel={(e) => handleDividerPointerUp(div.key, e)}
                  onKeyDown={(e) => handleDividerKeyDown(div.key, e)}
                  style={{
                    left: `${pct}%`,
                    touchAction: 'none',
                  }}
                  className="group absolute inset-y-0 z-20 -ml-3.5 flex w-7 cursor-col-resize justify-center focus:outline-none"
                >
                  {/* Visible hairline */}
                  <div
                    className={`h-full transition-all ${isDraggingThis ? 'w-[2.5px]' : 'w-[1.5px] group-hover:w-[2.5px]'}`}
                    style={{ backgroundColor: div.color }}
                  />
                  {/* Tactile grab handle at top */}
                  <div
                    className={`absolute top-1.5 flex items-center justify-center rounded-full px-1.5 py-0.5 pt-mono text-[10px] font-bold text-white shadow-md transition-transform ${
                      isDraggingThis
                        ? 'scale-110 ring-2 ring-white'
                        : 'group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-white'
                    }`}
                    style={{ backgroundColor: div.color }}
                  >
                    {pct}%
                  </div>
                </div>
              )
            })}
        </div>
      </div>
    </div>
  )
}
