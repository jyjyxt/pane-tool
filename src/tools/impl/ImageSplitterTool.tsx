import { Download, Grid3X3, Package } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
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
  const [tileW, setTileW] = useState(256)
  const [tileH, setTileH] = useState(256)
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [tiles, setTiles] = useState<SplitTile[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    return () => {
      revokeLoadedImage(image)
      tiles.forEach((t) => URL.revokeObjectURL(t.url))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const effectiveCols = image
    ? mode === 'grid'
      ? Math.max(1, Math.min(12, cols))
      : Math.max(1, Math.min(16, Math.ceil(image.width / Math.max(16, tileW))))
    : cols

  const effectiveRows = image
    ? mode === 'grid'
      ? Math.max(1, Math.min(12, rows))
      : Math.max(1, Math.min(16, Math.ceil(image.height / Math.max(16, tileH))))
    : rows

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

        const xStops: number[] = []
        const yStops: number[] = []

        if (m === 'grid') {
          const safeC = Math.max(1, Math.min(12, cCount))
          const safeR = Math.max(1, Math.min(12, rCount))
          for (let c = 0; c <= safeC; c++) {
            xStops.push(Math.round((targetImg.width * c) / safeC))
          }
          for (let r = 0; r <= safeR; r++) {
            yStops.push(Math.round((targetImg.height * r) / safeR))
          }
        } else {
          const stepX = Math.max(16, tw)
          const stepY = Math.max(16, th)
          for (let x = 0; x < targetImg.width; x += stepX) {
            xStops.push(x)
            if (xStops.length >= 16) break
          }
          xStops.push(targetImg.width)
          for (let y = 0; y < targetImg.height; y += stepY) {
            yStops.push(y)
            if (yStops.length >= 16) break
          }
          yStops.push(targetImg.height)
        }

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

        setTiles((prev) => {
          prev.forEach((t) => URL.revokeObjectURL(t.url))
          return nextTiles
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
    downloadBlob(zip, `${baseName}-grid-${effectiveCols}x${effectiveRows}.zip`)
  }

  const applyPreset = (r: number, c: number) => {
    setMode('grid')
    setRows(r)
    setCols(c)
    if (image) {
      void runSplit(image, 'grid', r, c, tileW, tileH, format)
    }
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(image)}
        currentImage={image}
        onClear={() => {
          revokeLoadedImage(image)
          setImage(null)
          tiles.forEach((t) => URL.revokeObjectURL(t.url))
          setTiles([])
        }}
      />

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && (
        <>
          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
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
                        type="number"
                        min={1}
                        max={12}
                        value={cols}
                        onChange={(e) => setCols(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                      />
                    </ToolField>
                    <ToolField label={copy.rowsLabel}>
                      <ToolInput
                        type="number"
                        min={1}
                        max={12}
                        value={rows}
                        onChange={(e) => setRows(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                      />
                    </ToolField>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.tileWidthLabel}>
                      <ToolInput
                        type="number"
                        min={16}
                        max={4096}
                        value={tileW}
                        onChange={(e) => setTileW(Math.max(16, Number(e.target.value) || 256))}
                      />
                    </ToolField>
                    <ToolField label={copy.tileHeightLabel}>
                      <ToolInput
                        type="number"
                        min={16}
                        max={4096}
                        value={tileH}
                        onChange={(e) => setTileH(Math.max(16, Number(e.target.value) || 256))}
                      />
                    </ToolField>
                  </div>
                )}

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ExportFormat)}
                  >
                    <option value="image/png">PNG (.png)</option>
                    <option value="image/jpeg">JPEG (.jpg)</option>
                    <option value="image/webp">WebP (.webp)</option>
                  </ToolSelect>
                </ToolField>

                <ToolButton
                  variant="secondary"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void runSplit(image, mode, rows, cols, tileW, tileH, format)}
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

            <ToolPanel
              eyebrow={copy.previewEyebrow}
              title={copy.previewTitle(effectiveCols, effectiveRows, effectiveCols * effectiveRows)}
            >
              <CheckerboardStage className="min-h-[300px]">
                <div className="relative inline-block max-w-full">
                  <img
                    src={image.url}
                    alt={image.name}
                    className="block max-h-[520px] max-w-full"
                  />
                  {/* Live dashed grid overlay */}
                  <div
                    className="pointer-events-none absolute inset-0 grid"
                    style={{
                      gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${effectiveRows}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: effectiveCols * effectiveRows }).map((_, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-center border border-dashed border-white/85 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.45)]"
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

          {tiles.length > 0 && (
            <ToolPanel eyebrow={copy.tilesEyebrow} title={copy.tilesTitle(tiles.length)}>
              <div
                className="grid gap-2.5"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(6, effectiveCols)}, minmax(0, 1fr))`,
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
                        className="!px-1.5 !py-1"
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
