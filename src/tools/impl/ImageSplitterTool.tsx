import { Download, Grid3X3, Package, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageFormatPicker, getImageFormatLabel } from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

type SplitMode = 'grid' | 'pixels'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'

interface SplitTile {
  row: number
  col: number
  width: number
  height: number
  blob: Blob
  url: string
  filename: string
}

interface SplitResult {
  cols: number
  rows: number
  tiles: SplitTile[]
}

function clampGridCount(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.max(1, Math.min(12, Math.round(value)))
}

function clampTileSize(value: number, fallback = 256): number {
  if (!Number.isFinite(value)) return fallback
  return Math.max(16, Math.min(4096, Math.round(value)))
}

function parseTileSizeInput(raw: string, fallback = 256): number {
  const trimmed = raw.trim()
  if (trimmed === '') return fallback
  return clampTileSize(Number(trimmed), fallback)
}

function computeSplitStops(
  width: number,
  height: number,
  mode: SplitMode,
  rows: number,
  cols: number,
  tileW: number,
  tileH: number,
): { xStops: number[]; yStops: number[] } {
  const safeW = Math.max(1, Math.round(width))
  const safeH = Math.max(1, Math.round(height))
  const xStops: number[] = []
  const yStops: number[] = []

  if (mode === 'grid') {
    const safeC = clampGridCount(cols)
    const safeR = clampGridCount(rows)
    for (let c = 0; c <= safeC; c++) {
      xStops.push(Math.round((safeW * c) / safeC))
    }
    for (let r = 0; r <= safeR; r++) {
      yStops.push(Math.round((safeH * r) / safeR))
    }
  } else {
    const stepX = clampTileSize(tileW)
    const stepY = clampTileSize(tileH)
    for (let x = 0; x < safeW; x += stepX) {
      xStops.push(x)
      if (xStops.length >= 16) break
    }
    xStops.push(safeW)
    for (let y = 0; y < safeH; y += stepY) {
      yStops.push(y)
      if (yStops.length >= 16) break
    }
    yStops.push(safeH)
  }

  return { xStops, yStops }
}

interface SplitterCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  presetsLabel: string
  modeLabel: string
  modeGrid: string
  modePixels: string
  rowsLabel: string
  colsLabel: string
  tileWidthLabel: string
  tileHeightLabel: string
  formatLabel: string
  splitNow: string
  downloadZip: (n: number) => string
  previewEyebrow: string
  previewTitle: (cols: number, rows: number, total: number) => string
  tilesEyebrow: string
  tilesTitle: (n: number) => string
}

const COPY: Record<LocaleId, SplitterCopy> = {
  en: {
    loadError: 'Unable to decode image',
    controlsEyebrow: 'Grid & Tile Slicing',
    controlsTitle: 'Split Parameters',
    presetsLabel: 'Quick Presets',
    modeLabel: 'Split Method',
    modeGrid: 'By Rows × Columns',
    modePixels: 'By Fixed Pixel Size',
    rowsLabel: 'Rows',
    colsLabel: 'Columns',
    tileWidthLabel: 'Tile Width (px)',
    tileHeightLabel: 'Tile Height (px)',
    formatLabel: 'Output Format',
    splitNow: 'Generate Tiles',
    downloadZip: (n) => `Download ZIP (${n} tiles)`,
    previewEyebrow: 'Cut Lines Preview',
    previewTitle: (c, r, t) => `${c} × ${r} Grid (${t} tiles)`,
    tilesEyebrow: 'Sliced Output',
    tilesTitle: (n) => `${n} Tile(s) Ready`,
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '切图设置',
    controlsTitle: '九宫格与网格切割',
    presetsLabel: '快捷预设',
    modeLabel: '切割方式',
    modeGrid: '按行数 × 列数均分',
    modePixels: '按固定像素尺寸切分',
    rowsLabel: '行数',
    colsLabel: '列数',
    tileWidthLabel: '单块宽度（px）',
    tileHeightLabel: '单块高度（px）',
    formatLabel: '输出格式',
    splitNow: '生成切片',
    downloadZip: (n) => `打包下载 ZIP（${n} 张）`,
    previewEyebrow: '裁切线预览',
    previewTitle: (c, r, t) => `${c} 列 × ${r} 行（共 ${t} 张）`,
    tilesEyebrow: '切片结果',
    tilesTitle: (n) => `已切出 ${n} 张图片`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: '分割設定',
    controlsTitle: 'グリッド・タイル分割',
    presetsLabel: 'プリセット',
    modeLabel: '分割方式',
    modeGrid: '行 × 列で均等分割',
    modePixels: '指定ピクセルで分割',
    rowsLabel: '行数',
    colsLabel: '列数',
    tileWidthLabel: 'タイル幅 (px)',
    tileHeightLabel: 'タイル高さ (px)',
    formatLabel: '出力形式',
    splitNow: '分割を実行',
    downloadZip: (n) => `ZIPで一括保存（${n} 枚）`,
    previewEyebrow: '分割ラインプレビュー',
    previewTitle: (c, r, t) => `${c} 列 × ${r} 行（合計 ${t} 枚）`,
    tilesEyebrow: '分割結果',
    tilesTitle: (n) => `${n} 枚のタイル`,
  },
}

export function ImageSplitterTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<SplitMode>('grid')
  const [rows, setRows] = useState(3)
  const [cols, setCols] = useState(3)
  const [tileWInput, setTileWInput] = useState('256')
  const [tileHInput, setTileHInput] = useState('256')
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [result, setResult] = useState<SplitResult>({ cols: 0, rows: 0, tiles: [] })
  const [busy, setBusy] = useState(false)

  const tileW = parseTileSizeInput(tileWInput)
  const tileH = parseTileSizeInput(tileHInput)
  const tiles = result.tiles

  const imageRef = useRef<LoadedImage | null>(image)
  const tilesRef = useRef<SplitTile[]>(tiles)
  imageRef.current = image
  tilesRef.current = tiles

  useEffect(() => {
    return () => {
      revokeLoadedImage(imageRef.current)
      tilesRef.current.forEach((t) => URL.revokeObjectURL(t.url))
    }
  }, [])

  const previewStops = image
    ? computeSplitStops(image.width, image.height, mode, rows, cols, tileW, tileH)
    : null

  const effectiveCols = previewStops ? Math.max(1, previewStops.xStops.length - 1) : clampGridCount(cols)
  const effectiveRows = previewStops ? Math.max(1, previewStops.yStops.length - 1) : clampGridCount(rows)

  const previewColTracks = previewStops
    ? previewStops.xStops
        .slice(0, -1)
        .map((start, i) => `minmax(0, ${Math.max(1, previewStops.xStops[i + 1] - start)}fr)`)
        .join(' ')
    : `repeat(${effectiveCols}, minmax(0, 1fr))`

  const previewRowTracks = previewStops
    ? previewStops.yStops
        .slice(0, -1)
        .map((start, i) => `minmax(0, ${Math.max(1, previewStops.yStops[i + 1] - start)}fr)`)
        .join(' ')
    : `repeat(${effectiveRows}, minmax(0, 1fr))`

  const runSplit = useCallback(
    async (
      targetImg: LoadedImage,
      m: SplitMode,
      rCount: number,
      cCount: number,
      tw: number,
      th: number,
      fmt: ExportFormat,
    ) => {
      setBusy(true)
      try {
        const baseName = targetImg.name.replace(/\.[^/.]+$/, '') || 'tile'
        const ext = FORMAT_META[fmt].ext
        const nextTiles: SplitTile[] = []

        const { xStops, yStops } = computeSplitStops(
          targetImg.width,
          targetImg.height,
          m,
          rCount,
          cCount,
          tw,
          th,
        )

        for (let r = 0; r < yStops.length - 1; r++) {
          for (let c = 0; c < xStops.length - 1; c++) {
            const sx = xStops[c]
            const sy = yStops[r]
            const sw = Math.max(1, xStops[c + 1] - sx)
            const sh = Math.max(1, yStops[r + 1] - sy)
            const canvas = document.createElement('canvas')
            canvas.width = sw
            canvas.height = sh
            const ctx = canvas.getContext('2d')
            if (!ctx) continue
            ctx.drawImage(targetImg.element, sx, sy, sw, sh, 0, 0, sw, sh)
            const blob = await canvasToBlob(canvas, fmt, 0.92)
            const url = URL.createObjectURL(blob)
            nextTiles.push({
              row: r + 1,
              col: c + 1,
              width: sw,
              height: sh,
              blob,
              url,
              filename: `${baseName}_r${r + 1}_c${c + 1}.${ext}`,
            })
          }
        }

        const outCols = Math.max(1, xStops.length - 1)
        const outRows = Math.max(1, yStops.length - 1)
        setResult((prev) => {
          prev.tiles.forEach((t) => URL.revokeObjectURL(t.url))
          return { cols: outCols, rows: outRows, tiles: nextTiles }
        })
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        await runSplit(loaded, mode, rows, cols, tileW, tileH, format)
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError, mode, rows, cols, tileW, tileH, format, runSplit],
  )

  const handleDownloadZip = async () => {
    if (tiles.length === 0 || !image) return
    const zip = await createStoreZip(tiles.map((t) => ({ name: t.filename, blob: t.blob })))
    const baseName = image.name.replace(/\.[^/.]+$/, '') || 'split'
    downloadBlob(zip, `${baseName}-grid-${result.cols}x${result.rows}.zip`)
  }

  const applyPreset = (r: number, c: number) => {
    setMode('grid')
    setRows(r)
    setCols(c)
    if (image) {
      void runSplit(image, 'grid', r, c, tileW, tileH, format)
    }
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
    sampleUrl: '/qr-gallery/kyoto-sakura.jpg',
  })

  const previewGridCols = mode === 'grid' ? clampGridCount(cols) : 3
  const previewGridRows = mode === 'grid' ? clampGridCount(rows) : 2
  const previewTileTotal = previewGridCols * previewGridRows

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Grid3X3 className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Grid & Tile Splitter Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Grid Cut-Lines Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Grid3X3 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.previewEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {mode === 'grid'
                    ? `${previewGridCols}×${previewGridRows}`
                    : `${tileW}×${tileH} px`}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#141720] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div
                  className="relative grid h-full w-full max-w-[260px] overflow-hidden rounded border border-white/25"
                  style={{
                    gridTemplateColumns: `repeat(${Math.min(6, previewGridCols)}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${Math.min(6, previewGridRows)}, minmax(0, 1fr))`,
                  }}
                >
                  <img
                    src="/qr-gallery/kyoto-sakura.jpg"
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                  {Array.from({
                    length: Math.min(36, Math.min(6, previewGridCols) * Math.min(6, previewGridRows)),
                  }).map((_, idx) => (
                    <div
                      key={idx}
                      className="relative z-10 flex items-center justify-center border border-dashed border-white/80"
                    >
                      <span className="rounded bg-black/55 px-1 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                        {idx + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{stage.stageCopy.dropOrPasteHint}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Grid3X3 className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {mode === 'grid' ? `${previewTileTotal} TILES` : 'FIXED PX'} · {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Presets & Mode Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.presetsLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: '3×3', r: 3, c: 3 },
                    { label: '2×2', r: 2, c: 2 },
                    { label: '1×3', r: 1, c: 3 },
                    { label: '3×1', r: 3, c: 1 },
                    { label: '2×3', r: 2, c: 3 },
                    { label: '4×4', r: 4, c: 4 },
                  ].map((p) => (
                    <ToolButton
                      key={p.label}
                      variant={
                        mode === 'grid' && rows === p.r && cols === p.c ? 'primary' : 'secondary'
                      }
                      size="sm"
                      onClick={() => applyPreset(p.r, p.c)}
                    >
                      {p.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.modeLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={mode === 'grid' ? 'primary' : 'secondary'}
                    onClick={() => setMode('grid')}
                  >
                    {copy.modeGrid}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={mode === 'pixels' ? 'primary' : 'secondary'}
                    onClick={() => setMode('pixels')}
                  >
                    {copy.modePixels}
                  </ToolButton>
                </div>
              </ToolField>

              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  ariaLabel={copy.formatLabel}
                />
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Grid3X3 className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: '3×3', r: 3, c: 3 },
                { label: '2×2', r: 2, c: 2 },
                { label: '1×3', r: 1, c: 3 },
              ].map((p) => (
                <ToolButton
                  key={p.label}
                  size="sm"
                  variant={mode === 'grid' && rows === p.r && cols === p.c ? 'primary' : 'secondary'}
                  onClick={() => applyPreset(p.r, p.c)}
                >
                  {p.label}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Image Loaded Splitter Workspace */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/qr-gallery/kyoto-sakura.jpg"
            currentImage={image}
            onClear={() => {
              revokeLoadedImage(image)
              setImage(null)
              tiles.forEach((t) => URL.revokeObjectURL(t.url))
              setResult({ cols: 0, rows: 0, tiles: [] })
            }}
          />

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={copy.presetsLabel}>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: '3×3', r: 3, c: 3 },
                        { label: '2×2', r: 2, c: 2 },
                        { label: '1×3', r: 1, c: 3 },
                        { label: '3×1', r: 3, c: 1 },
                        { label: '2×3', r: 2, c: 3 },
                        { label: '4×4', r: 4, c: 4 },
                      ].map((p) => (
                        <ToolButton
                          key={p.label}
                          variant={
                            mode === 'grid' && rows === p.r && cols === p.c
                              ? 'primary'
                              : 'secondary'
                          }
                          size="sm"
                          onClick={() => applyPreset(p.r, p.c)}
                        >
                          {p.label}
                        </ToolButton>
                      ))}
                    </div>
                  </ToolField>

                  <ToolField label={copy.modeLabel}>
                    <ToolSelect
                      size="sm"
                      value={mode}
                      onChange={(e) => setMode(e.target.value as SplitMode)}
                    >
                      <option value="grid">{copy.modeGrid}</option>
                      <option value="pixels">{copy.modePixels}</option>
                    </ToolSelect>
                  </ToolField>

                  {mode === 'grid' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <ToolField label={copy.colsLabel}>
                        <ToolInput
                          size="sm"
                          type="number"
                          min={1}
                          max={12}
                          step={1}
                          value={cols}
                          onChange={(e) => setCols(clampGridCount(Number(e.target.value) || 1))}
                        />
                      </ToolField>
                      <ToolField label={copy.rowsLabel}>
                        <ToolInput
                          size="sm"
                          type="number"
                          min={1}
                          max={12}
                          step={1}
                          value={rows}
                          onChange={(e) => setRows(clampGridCount(Number(e.target.value) || 1))}
                        />
                      </ToolField>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <ToolField label={copy.tileWidthLabel}>
                        <ToolInput
                          size="sm"
                          type="number"
                          min={16}
                          max={4096}
                          step={1}
                          value={tileWInput}
                          onChange={(e) => setTileWInput(e.target.value)}
                          onBlur={() => setTileWInput(String(parseTileSizeInput(tileWInput)))}
                        />
                      </ToolField>
                      <ToolField label={copy.tileHeightLabel}>
                        <ToolInput
                          size="sm"
                          type="number"
                          min={16}
                          max={4096}
                          step={1}
                          value={tileHInput}
                          onChange={(e) => setTileHInput(e.target.value)}
                          onBlur={() => setTileHInput(String(parseTileSizeInput(tileHInput)))}
                        />
                      </ToolField>
                    </div>
                  )}

                  <ToolField label={copy.formatLabel}>
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.formatLabel}
                    />
                  </ToolField>

                  <ToolButton
                    variant="secondary"
                    className="w-full"
                    disabled={busy}
                    onClick={() =>
                      void runSplit(image, mode, rows, cols, tileW, tileH, format)
                    }
                  >
                    <Grid3X3 className="h-4 w-4" />
                    <span>{copy.splitNow}</span>
                  </ToolButton>

                  <ToolButton
                    variant="primary"
                    className="w-full"
                    disabled={tiles.length === 0 || busy}
                    onClick={handleDownloadZip}
                  >
                    <Package className="h-4 w-4" />
                    <span>{copy.downloadZip(tiles.length)}</span>
                  </ToolButton>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                eyebrow={copy.previewEyebrow}
                title={copy.previewTitle(
                  effectiveCols,
                  effectiveRows,
                  effectiveCols * effectiveRows,
                )}
              >
                <CheckerboardStage className="min-h-[300px]">
                  <div className="relative inline-block max-w-full">
                    <img
                      src={image.url}
                      alt={image.name}
                      className="block max-h-[54svh] max-w-full"
                    />
                    {/* Live dashed grid overlay */}
                    <div
                      className="pointer-events-none absolute inset-0 grid"
                      style={{
                        gridTemplateColumns: previewColTracks,
                        gridTemplateRows: previewRowTracks,
                      }}
                    >
                      {Array.from({ length: effectiveCols * effectiveRows }).map((_, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-center overflow-hidden border border-dashed border-white/85 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.45)]"
                        >
                          <span className="rounded bg-black/55 px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                            {idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CheckerboardStage>
              </ToolPanel>
            </div>
          </div>

          {tiles.length > 0 && (
            <ToolPanel eyebrow={copy.tilesEyebrow} title={copy.tilesTitle(tiles.length)}>
              <div
                className="grid gap-2.5"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(6, Math.max(1, result.cols))}, minmax(0, 1fr))`,
                }}
              >
                {tiles.map((t) => (
                  <div
                    key={t.filename}
                    className="flex flex-col gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <img
                      src={t.url}
                      alt={t.filename}
                      className="aspect-square w-full border border-[var(--pt-border)] object-contain bg-[var(--pt-surface-alt)]"
                    />
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        R{t.row}C{t.col} · {formatBytes(t.blob.size)}
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        className="px-1.5 py-1"
                        onClick={() => downloadBlob(t.blob, t.filename)}
                      >
                        <Download className="h-3 w-3" />
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            </ToolPanel>
          )}
        </>
      )}
    </div>
  )
}
