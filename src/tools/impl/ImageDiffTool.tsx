import { Download } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type DiffViewMode = 'split' | 'diff' | 'onion' | 'side'

interface DiffCopy {
  loadError: string
  imageALabel: string
  imageBLabel: string
  modeSplit: string
  modeDiff: string
  modeOnion: string
  modeSide: string
  splitLabel: (v: number) => string
  opacityLabel: (v: number) => string
  thresholdLabel: (v: number) => string
  statSimilarity: string
  statChangedPx: string
  statDimMatch: string
  yes: string
  resized: string
  exportDiff: string
  stageEyebrow: string
  stageTitle: string
  loadBothHint: string
}

const COPY: Record<LocaleId, DiffCopy> = {
  en: {
    loadError: 'Unable to load image',
    imageALabel: 'Image A (Before / Baseline)',
    imageBLabel: 'Image B (After / Candidate)',
    modeSplit: 'Split Slider',
    modeDiff: 'Pixel Diff Map',
    modeOnion: 'Onion Overlay',
    modeSide: 'Side by Side',
    splitLabel: (v) => `Curtain Position (${v}%)`,
    opacityLabel: (v) => `Image B Opacity (${v}%)`,
    thresholdLabel: (v) => `Diff Sensitivity Threshold (${v})`,
    statSimilarity: 'Similarity',
    statChangedPx: 'Changed Pixels',
    statDimMatch: 'Dimensions',
    yes: 'Exact Match',
    resized: 'Scaled to A',
    exportDiff: 'Download Diff Map PNG',
    stageEyebrow: 'Visual Inspection',
    stageTitle: 'Image Comparison Stage',
    loadBothHint: 'Load both Image A and Image B above to inspect pixel differences.',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    imageALabel: '图片 A（原图 / 基准图）',
    imageBLabel: '图片 B（修改后 / 对比图）',
    modeSplit: '卷帘滑块对比',
    modeDiff: '像素差异高亮图',
    modeOnion: '叠影透明度对比',
    modeSide: '并排对比',
    splitLabel: (v) => `滑块分界线（${v}%）`,
    opacityLabel: (v) => `图片 B 透明度（${v}%）`,
    thresholdLabel: (v) => `差异判定阈值（${v}）`,
    statSimilarity: '像素相似度',
    statChangedPx: '差异像素数',
    statDimMatch: '尺寸一致性',
    yes: '尺寸完全一致',
    resized: '已按图 A 对齐',
    exportDiff: '导出差异高亮图 PNG',
    stageEyebrow: '视觉走查',
    stageTitle: '双图对比工作台',
    loadBothHint: '请分别上传图片 A 与图片 B，即可开启卷帘对比与像素级差异分析。',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    imageALabel: '画像 A（比較元 / Before）',
    imageBLabel: '画像 B（比較先 / After）',
    modeSplit: 'スプリット比較',
    modeDiff: 'ピクセル差分マップ',
    modeOnion: 'オニオン重ね合わせ',
    modeSide: '左右並列',
    splitLabel: (v) => `分割位置（${v}%）`,
    opacityLabel: (v) => `画像B 不透明度（${v}%）`,
    thresholdLabel: (v) => `差分しきい値（${v}）`,
    statSimilarity: '一致率',
    statChangedPx: '差分ピクセル',
    statDimMatch: 'サイズ一致',
    yes: '完全一致',
    resized: '画像Aに整合',
    exportDiff: '差分マップPNGを保存',
    stageEyebrow: 'ビジュアル検証',
    stageTitle: '画像比較ステージ',
    loadBothHint: '画像 A と画像 B の両方を読み込むと差分解析を開始します。',
  },
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

export function ImageDiffTool() {
  const copy = useLocalizedCopy(COPY)
  const [imgA, setImgA] = useState<LoadedImage | null>(null)
  const [imgB, setImgB] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<DiffViewMode>('split')
  const [splitPos, setSplitPos] = useState(50)
  const [opacity, setOpacity] = useState(50)
  const [threshold, setThreshold] = useState(16)
  const [stats, setStats] = useState({ similarity: 100, changedPx: 0, totalPx: 0 })

  const diffCanvasRef = useRef<HTMLCanvasElement>(null)
  const imgARef = useRef<LoadedImage | null>(null)
  const imgBRef = useRef<LoadedImage | null>(null)
  const panelARef = useRef<HTMLDivElement>(null)
  const panelBRef = useRef<HTMLDivElement>(null)
  imgARef.current = imgA
  imgBRef.current = imgB

  useEffect(() => {
    return () => {
      revokeLoadedImage(imgARef.current)
      revokeLoadedImage(imgBRef.current)
    }
  }, [])

  const onFilesA = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      try {
        setError(null)
        const loaded = await loadImageFromFile(file)
        setImgA((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  const onFilesB = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      try {
        setError(null)
        const loaded = await loadImageFromFile(file)
        setImgB((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  const onFilesARef = useRef(onFilesA)
  const onFilesBRef = useRef(onFilesB)
  onFilesARef.current = onFilesA
  onFilesBRef.current = onFilesB

  // Intercept window paste in capture phase (registered before child ImageDropzone effects)
  // so pasting an image routes to a single slot instead of overwriting both Image A and Image B.
  useIsomorphicLayoutEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const pasted: File[] = []
      const items = e.clipboardData?.items
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const f = item.getAsFile()
            if (f) pasted.push(f)
          }
        }
      }
      if (pasted.length === 0 && e.clipboardData?.files) {
        for (const f of Array.from(e.clipboardData.files)) {
          if (f.type.startsWith('image/')) {
            pasted.push(f)
          }
        }
      }
      if (pasted.length === 0) return

      e.preventDefault()
      e.stopImmediatePropagation()

      if (pasted.length >= 2 && !imgARef.current && !imgBRef.current) {
        void onFilesARef.current([pasted[0]])
        void onFilesBRef.current([pasted[1]])
        return
      }

      const activeEl = document.activeElement
      const focusInA = Boolean(activeEl && panelARef.current?.contains(activeEl))
      const focusInB = Boolean(activeEl && panelBRef.current?.contains(activeEl))

      if (!imgARef.current && !imgBRef.current) {
        if (focusInB) {
          void onFilesBRef.current([pasted[0]])
        } else {
          void onFilesARef.current([pasted[0]])
        }
      } else if (!imgARef.current) {
        void onFilesARef.current([pasted[0]])
      } else if (!imgBRef.current) {
        void onFilesBRef.current([pasted[0]])
      } else if (focusInA) {
        void onFilesARef.current([pasted[0]])
      } else {
        void onFilesBRef.current([pasted[0]])
      }
    }

    window.addEventListener('paste', handlePaste, { capture: true })
    return () => window.removeEventListener('paste', handlePaste, { capture: true })
  }, [])

  useEffect(() => {
    if (!imgA || !imgB) return
    const w = imgA.width
    const h = imgA.height
    const cA = document.createElement('canvas')
    cA.width = w
    cA.height = h
    const ctxA = cA.getContext('2d', { willReadFrequently: true })
    const cB = document.createElement('canvas')
    cB.width = w
    cB.height = h
    const ctxB = cB.getContext('2d', { willReadFrequently: true })
    if (!ctxA || !ctxB) return

    ctxA.drawImage(imgA.element, 0, 0, w, h)
    ctxB.drawImage(imgB.element, 0, 0, w, h)

    const dA = ctxA.getImageData(0, 0, w, h).data
    const dB = ctxB.getImageData(0, 0, w, h).data
    const out = new Uint8ClampedArray(dA.length)

    let changed = 0
    const total = w * h
    for (let i = 0; i < dA.length; i += 4) {
      const dr = Math.abs(dA[i] - dB[i])
      const dg = Math.abs(dA[i + 1] - dB[i + 1])
      const db = Math.abs(dA[i + 2] - dB[i + 2])
      const da = Math.abs(dA[i + 3] - dB[i + 3])
      const maxDiff = Math.max(dr, dg, db, da)
      if (maxDiff > threshold) {
        changed++
        out[i] = 239
        out[i + 1] = 48
        out[i + 2] = 68
        out[i + 3] = 255
      } else {
        const lum = Math.round(0.299 * dA[i] + 0.587 * dA[i + 1] + 0.114 * dA[i + 2])
        out[i] = Math.round(lum * 0.35 + 165)
        out[i + 1] = Math.round(lum * 0.35 + 165)
        out[i + 2] = Math.round(lum * 0.35 + 165)
        out[i + 3] = 255
      }
    }

    setStats({
      similarity: total > 0 ? ((total - changed) / total) * 100 : 100,
      changedPx: changed,
      totalPx: total,
    })

    const diffCanvas = diffCanvasRef.current
    if (diffCanvas) {
      diffCanvas.width = w
      diffCanvas.height = h
      diffCanvas.getContext('2d')?.putImageData(new ImageData(out, w, h), 0, 0)
    }
  }, [imgA, imgB, threshold, mode])

  const handleExportDiff = async () => {
    if (!diffCanvasRef.current) return
    const blob = await canvasToBlob(diffCanvasRef.current, 'image/png', 1)
    downloadBlob(blob, 'image-diff-map.png')
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div ref={panelARef}>
          <ToolPanel title={copy.imageALabel}>
            <ImageDropzone
              onFiles={onFilesA}
              compact={Boolean(imgA)}
              currentImage={imgA}
              onClear={() => {
                revokeLoadedImage(imgA)
                setImgA(null)
                setError(null)
              }}
            />
          </ToolPanel>
        </div>
        <div ref={panelBRef}>
          <ToolPanel title={copy.imageBLabel}>
            <ImageDropzone
              onFiles={onFilesB}
              sampleVariant="emblem"
              compact={Boolean(imgB)}
              currentImage={imgB}
              onClear={() => {
                revokeLoadedImage(imgB)
                setImgB(null)
                setError(null)
              }}
            />
          </ToolPanel>
        </div>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {imgA && imgB ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              label={copy.statSimilarity}
              value={`${stats.similarity.toFixed(2)}%`}
            />
            <StatTile
              label={copy.statChangedPx}
              value={`${stats.changedPx.toLocaleString()} / ${stats.totalPx.toLocaleString()}`}
            />
            <StatTile
              label={copy.statDimMatch}
              value={
                imgA.width === imgB.width && imgA.height === imgB.height
                  ? `${imgA.width}×${imgA.height} (${copy.yes})`
                  : `${imgA.width}×${imgA.height} (${copy.resized})`
              }
            />
          </div>

          <ToolPanel
            eyebrow={copy.stageEyebrow}
            title={copy.stageTitle}
            actions={
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['split', copy.modeSplit],
                    ['diff', copy.modeDiff],
                    ['onion', copy.modeOnion],
                    ['side', copy.modeSide],
                  ] as const
                ).map(([id, label]) => (
                  <ToolButton
                    key={id}
                    variant={mode === id ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setMode(id)}
                  >
                    {label}
                  </ToolButton>
                ))}
              </div>
            }
          >
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              {mode === 'split' && (
                <ToolField label={copy.splitLabel(splitPos)} className="min-w-[240px] flex-1">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}
              {mode === 'onion' && (
                <ToolField label={copy.opacityLabel(opacity)} className="min-w-[240px] flex-1">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}
              <ToolField label={copy.thresholdLabel(threshold)} className="min-w-[220px] flex-1">
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              {mode === 'diff' && (
                <ToolButton variant="primary" size="sm" onClick={handleExportDiff}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportDiff}</span>
                </ToolButton>
              )}
            </div>

            <CheckerboardStage className="min-h-[340px]">
              {mode === 'split' && (
                <div className="relative inline-block max-w-full overflow-hidden">
                  <img
                    src={imgB.url}
                    alt="B"
                    className="block max-h-[560px] max-w-full"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  >
                    <img
                      src={imgA.url}
                      alt="A"
                      className="h-full w-full object-fill"
                    />
                  </div>
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500 shadow"
                    style={{ left: `${splitPos}%` }}
                  />
                </div>
              )}

              {mode === 'onion' && (
                <div className="relative inline-block max-w-full">
                  <img src={imgA.url} alt="A" className="block max-h-[560px] max-w-full" />
                  <img
                    src={imgB.url}
                    alt="B"
                    className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                    style={{ opacity: opacity / 100 }}
                  />
                </div>
              )}

              {mode === 'side' && (
                <div className="grid w-full gap-3 md:grid-cols-2">
                  <div className="flex flex-col items-center gap-1">
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">A</span>
                    <img src={imgA.url} alt="A" className="max-h-[480px] max-w-full border border-[var(--pt-border)]" />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">B</span>
                    <img src={imgB.url} alt="B" className="max-h-[480px] max-w-full border border-[var(--pt-border)]" />
                  </div>
                </div>
              )}

              <canvas
                ref={diffCanvasRef}
                className={mode === 'diff' ? 'max-h-[560px] max-w-full shadow-sm' : 'hidden'}
              />
            </CheckerboardStage>
          </ToolPanel>
        </>
      ) : (
        <div className="border border-dashed border-[var(--pt-border)] p-6 text-center text-xs text-[var(--pt-ink-muted)]">
          {copy.loadBothHint}
        </div>
      )}
    </div>
  )
}
