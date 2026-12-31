import {
  Columns2,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type DiffViewMode = 'split' | 'diff' | 'onion' | 'side'

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT_RE.test(file.name)
}

async function createSampleDiffPair(): Promise<[File, File]> {
  const renderCard = async (variant: 'before' | 'after'): Promise<File> => {
    const w = 960
    const h = 600
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!

    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#0f172a')
    grad.addColorStop(1, '#1e293b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'
    ctx.lineWidth = 1
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 0; y < h; y += 48) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }

    // Card frame
    ctx.fillStyle = '#182234'
    ctx.strokeStyle = variant === 'before' ? '#334155' : '#38bdf8'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(80, 72, 800, 456, 20)
    ctx.fill()
    ctx.stroke()

    // Status pill
    ctx.fillStyle = variant === 'before' ? '#475569' : '#0ea5e9'
    ctx.beginPath()
    ctx.roundRect(128, 120, 180, 36, 18)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 15px ui-monospace, SFMono-Regular, monospace'
    ctx.textBaseline = 'middle'
    ctx.fillText(variant === 'before' ? 'BUILD v2.1' : 'BUILD v2.2', 158, 138)

    // Headline
    ctx.fillStyle = '#f8fafc'
    ctx.font = '800 44px system-ui, -apple-system, sans-serif'
    ctx.fillText('Visual Diff Benchmark', 128, 212)

    ctx.fillStyle = '#94a3b8'
    ctx.font = '500 22px system-ui, -apple-system, sans-serif'
    ctx.fillText(
      variant === 'before'
        ? 'Baseline layout before accent & metric refresh'
        : 'Updated CTA contrast, chart bar & border tint',
      128,
      260,
    )

    // Mini bar chart
    const bars = variant === 'before' ? [90, 140, 115, 170, 130] : [90, 140, 165, 170, 195]
    bars.forEach((bh, i) => {
      ctx.fillStyle = i === 2 || i === 4 ? (variant === 'before' ? '#64748b' : '#f43f5e') : '#38bdf8'
      ctx.beginPath()
      ctx.roundRect(128 + i * 76, 468 - bh, 50, bh, 8)
      ctx.fill()
    })

    // Right-side CTA button
    ctx.fillStyle = variant === 'before' ? '#3b82f6' : '#10b981'
    ctx.beginPath()
    ctx.roundRect(584, 392, 236, 68, 14)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 22px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(variant === 'before' ? 'Deploy Build' : 'Ship v2.2 →', 702, 427)
    ctx.textAlign = 'start'

    const blob = await canvasToBlob(canvas, 'image/png', 1)
    return new File([blob], `sample-${variant}.png`, { type: 'image/png' })
  }

  return Promise.all([renderCard('before'), renderCard('after')])
}

interface DiffCopy {
  loadError: string
  imageALabel: string
  imageBLabel: string
  uploadA: string
  uploadB: string
  loadSamplePair: string
  generating: string
  dropOverlay: string
  dropSlotHint: string
  replace: string
  clear: string
  settingsBtn: string
  modeSplit: string
  modeDiff: string
  modeOnion: string
  modeSide: string
  splitLabel: (v: number) => string
  opacityLabel: (v: number) => string
  thresholdLabel: (v: number) => string
  yes: string
  resized: string
  exportDiff: string
  curtainHint: string
}

const COPY: Record<LocaleId, DiffCopy> = {
  en: {
    loadError: 'Unable to load image',
    imageALabel: 'Image A · Baseline',
    imageBLabel: 'Image B · Candidate',
    uploadA: 'Upload Image A',
    uploadB: 'Upload Image B',
    loadSamplePair: 'Sample A/B',
    generating: 'Generating…',
    dropOverlay: 'Drop 1 or 2 images to compare A / B',
    dropSlotHint: 'Drop, click, or paste (⌘V / Ctrl+V)',
    replace: 'Replace',
    clear: 'Clear',
    settingsBtn: 'Threshold',
    modeSplit: 'Split',
    modeDiff: 'Diff Map',
    modeOnion: 'Onion',
    modeSide: 'Side by Side',
    splitLabel: (v) => `Curtain (${v}%)`,
    opacityLabel: (v) => `Image B Opacity (${v}%)`,
    thresholdLabel: (v) => `Diff Sensitivity Threshold (${v})`,
    yes: 'Exact Match',
    resized: 'Scaled to A',
    exportDiff: 'Diff PNG',
    curtainHint: 'Drag horizontally on the preview to wipe between Image A and Image B.',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    imageALabel: '图片 A · 原图基准',
    imageBLabel: '图片 B · 对比候选',
    uploadA: '上传图片 A',
    uploadB: '上传图片 B',
    loadSamplePair: '示例 A/B',
    generating: '生成中…',
    dropOverlay: '松开即可载入对比图片 A / B',
    dropSlotHint: '拖放、点击选择或直接粘贴 (⌘V / Ctrl+V)',
    replace: '更换',
    clear: '清空',
    settingsBtn: '阈值',
    modeSplit: '卷帘',
    modeDiff: '差异图',
    modeOnion: '叠影',
    modeSide: '并排',
    splitLabel: (v) => `分界线（${v}%）`,
    opacityLabel: (v) => `图片 B 透明度（${v}%）`,
    thresholdLabel: (v) => `差异判定阈值（${v}）`,
    yes: '尺寸一致',
    resized: '已按图 A 对齐',
    exportDiff: '导出差异 PNG',
    curtainHint: '可在画布上左右拖动卷帘线对比图片 A 与图片 B。',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    imageALabel: '画像 A · 基準',
    imageBLabel: '画像 B · 比較先',
    uploadA: '画像 A を選択',
    uploadB: '画像 B を選択',
    loadSamplePair: 'サンプル A/B',
    generating: '生成中…',
    dropOverlay: '画像をドロップして A / B を比較',
    dropSlotHint: 'ドロップ・クリック・貼り付け (⌘V / Ctrl+V)',
    replace: '差替',
    clear: 'クリア',
    settingsBtn: 'しきい値',
    modeSplit: 'スプリット',
    modeDiff: '差分マップ',
    modeOnion: 'オニオン',
    modeSide: '左右並列',
    splitLabel: (v) => `分割位置（${v}%）`,
    opacityLabel: (v) => `画像B 不透明度（${v}%）`,
    thresholdLabel: (v) => `差分しきい値（${v}）`,
    yes: '完全一致',
    resized: '画像Aに整合',
    exportDiff: '差分 PNG',
    curtainHint: 'プレビュー上を左右にドラッグして画像 A と B の境界を動かせます。',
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
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)

  const diffCanvasRef = useRef<HTMLCanvasElement>(null)
  const splitBoxRef = useRef<HTMLDivElement>(null)
  const isDraggingCurtainRef = useRef(false)
  const fileAInputRef = useRef<HTMLInputElement>(null)
  const fileBInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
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
    downloadBlob(blob, 'image-diff-map.png', { brand: true })
  }

  const handleLoadSamplePair = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    try {
      const [fileA, fileB] = await createSampleDiffPair()
      await Promise.all([onFilesA([fileA]), onFilesB([fileB])])
    } finally {
      setLoadingSample(false)
    }
  }

  const handleClearAll = () => {
    revokeLoadedImage(imgA)
    revokeLoadedImage(imgB)
    setImgA(null)
    setImgB(null)
    setError(null)
  }

  const handleStageDragEnter = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current += 1
    setDraggingFile(true)
  }

  const handleStageDragOver = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
  }

  const handleStageDragLeave = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDraggingFile(false)
  }

  const handleStageDrop = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = 0
    setDraggingFile(false)
    const files = Array.from(e.dataTransfer.files).filter(isImageFile)
    if (files.length >= 2) {
      void onFilesA([files[0]])
      void onFilesB([files[1]])
    } else if (files.length === 1) {
      if (!imgARef.current) {
        void onFilesA([files[0]])
      } else {
        void onFilesB([files[0]])
      }
    }
  }

  const updateSplitFromPointer = (clientX: number) => {
    const box = splitBoxRef.current
    if (!box) return
    const rect = box.getBoundingClientRect()
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100
    setSplitPos(Math.round(Math.max(0, Math.min(100, pct))))
  }

  const modeItems: ReadonlyArray<readonly [DiffViewMode, string]> = [
    ['split', copy.modeSplit],
    ['diff', copy.modeDiff],
    ['onion', copy.modeOnion],
    ['side', copy.modeSide],
  ]

  const hasBoth = Boolean(imgA && imgB)
  const exactMatch = imgA && imgB ? imgA.width === imgB.width && imgA.height === imgB.height : true

  const renderSlotCard = (
    slot: 'a' | 'b',
    img: LoadedImage | null,
    label: string,
    openPicker: () => void,
    onClearSlot: () => void,
    refObj: React.RefObject<HTMLDivElement | null>,
  ) => (
    <div
      ref={refObj}
      className="flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)]"
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
          <span
            className={`h-2 w-2 rounded-full ${slot === 'a' ? 'bg-[var(--pt-accent)]' : 'bg-[var(--pt-accent-2)]'}`}
          />
          {label}
        </span>
        {img && (
          <button
            type="button"
            onClick={onClearSlot}
            className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
          >
            <X className="h-3 w-3" />
            <span>{copy.clear}</span>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={openPicker}
        className="group relative flex aspect-[16/10] w-full cursor-pointer flex-col items-center justify-center overflow-hidden border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-center transition-colors hover:border-[var(--pt-accent)]"
        style={{ borderRadius: 'var(--pt-radius-input)' }}
      >
        {img ? (
          <img
            src={img.url}
            alt={label}
            className="max-h-full max-w-full object-contain shadow-sm"
          />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
            <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
              {slot === 'a' ? copy.uploadA : copy.uploadB}
            </span>
            <span className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSlotHint}</span>
          </div>
        )}
      </button>

      <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span className="truncate">
          {img ? `${img.width}×${img.height} · ${img.name}` : 'PNG · JPEG · WEBP'}
        </span>
        <button
          type="button"
          onClick={openPicker}
          className="shrink-0 cursor-pointer font-semibold text-[var(--pt-accent)]"
        >
          {img ? copy.replace : `${slot === 'a' ? 'A' : 'B'} →`}
        </button>
      </div>
    </div>
  )

  return (
    <div
      className="relative flex flex-1 flex-col gap-3"
      onDragEnter={handleStageDragEnter}
      onDragOver={handleStageDragOver}
      onDragLeave={handleStageDragLeave}
      onDrop={handleStageDrop}
    >
      <input
        ref={fileAInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void onFilesA([file])
          e.target.value = ''
        }}
      />
      <input
        ref={fileBInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void onFilesB([file])
          e.target.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Columns2 className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY OR PARTIAL — Dual-Image A/B Landing Deck */}
      {!hasBoth && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {renderSlotCard(
              'a',
              imgA,
              copy.imageALabel,
              () => fileAInputRef.current?.click(),
              () => {
                revokeLoadedImage(imgA)
                setImgA(null)
                setError(null)
              },
              panelARef,
            )}

            {/* CENTER BUS — Mode Pre-Selector */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Columns2 className="h-4 w-4" />
              </div>
              <div className="flex flex-col gap-1">
                {modeItems.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`cursor-pointer border px-2.5 py-1 text-center pt-mono text-[0.75rem] font-bold tracking-wider uppercase transition-all ${
                      mode === id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {renderSlotCard(
              'b',
              imgB,
              copy.imageBLabel,
              () => fileBInputRef.current?.click(),
              () => {
                revokeLoadedImage(imgB)
                setImgB(null)
                setError(null)
              },
              panelBRef,
            )}
          </div>

          {/* Mobile Compact Dual Deck */}
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:hidden">
            {renderSlotCard(
              'a',
              imgA,
              copy.imageALabel,
              () => fileAInputRef.current?.click(),
              () => {
                revokeLoadedImage(imgA)
                setImgA(null)
                setError(null)
              },
              panelARef,
            )}
            {renderSlotCard(
              'b',
              imgB,
              copy.imageBLabel,
              () => fileBInputRef.current?.click(),
              () => {
                revokeLoadedImage(imgB)
                setImgB(null)
                setError(null)
              },
              panelBRef,
            )}
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton variant="secondary" size="md" onClick={() => fileAInputRef.current?.click()}>
              <Upload className="h-4 w-4" />
              <span>{copy.uploadA}</span>
            </ToolButton>
            <ToolButton variant="secondary" size="md" onClick={() => fileBInputRef.current?.click()}>
              <Upload className="h-4 w-4" />
              <span>{copy.uploadB}</span>
            </ToolButton>
            <ToolButton
              variant="primary"
              size="md"
              onClick={() => void handleLoadSamplePair()}
              disabled={loadingSample}
            >
              <Sparkles className="h-4 w-4" />
              <span>{loadingSample ? copy.generating : copy.loadSamplePair}</span>
            </ToolButton>
          </div>

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Unified Comparison Studio */}
      {imgA && imgB && (
        <>
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Single-Row Studio Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {modeItems.map(([id, label]) => (
                  <ToolButton
                    key={id}
                    variant={mode === id ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setMode(id)}
                  >
                    {label}
                  </ToolButton>
                ))}

                <span className="hidden items-center gap-1.5 pl-1 pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums xl:inline-flex">
                  <span className="font-semibold text-[var(--pt-ink)]">
                    {stats.similarity.toFixed(2)}%
                  </span>
                  <span>·</span>
                  <span>Δ {stats.changedPx.toLocaleString()} px</span>
                  <span>·</span>
                  <span>
                    {imgA.width}×{imgA.height}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => fileAInputRef.current?.click()}
                  title={`${copy.imageALabel}: ${imgA.name}`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>A</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => fileBInputRef.current?.click()}
                  title={`${copy.imageBLabel}: ${imgB.name}`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>B</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleLoadSamplePair()}
                  disabled={loadingSample}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadSamplePair}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={settingsOpen ? 'primary' : 'secondary'}
                  onClick={() => setSettingsOpen((v) => !v)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.settingsBtn}</span>
                </ToolButton>
                <ToolButton size="sm" variant="primary" onClick={handleExportDiff}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportDiff}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={handleClearAll}
                  title={copy.clear}
                  aria-label={copy.clear}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            </div>

            {/* Collapsible Sensitivity & Metadata Drawer */}
            {settingsOpen && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--pt-border-subtle)] pb-3.5">
                <ToolField label={copy.thresholdLabel(threshold)} className="min-w-[220px] max-w-sm flex-1">
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <div className="flex flex-wrap items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <ToolBadge tone={exactMatch ? 'success' : 'accent'}>
                    {exactMatch ? copy.yes : copy.resized}
                  </ToolBadge>
                  <span>
                    A: {imgA.width}×{imgA.height}
                  </span>
                  <span>·</span>
                  <span>
                    B: {imgB.width}×{imgB.height}
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className="mt-3 border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
                {error}
              </div>
            )}

            {/* Centered Comparison Stage */}
            <div className="flex flex-1 flex-col items-center justify-center gap-3 pt-3 lg:my-auto">
              <CheckerboardStage className="min-h-[260px] w-full">
                {mode === 'split' && (
                  <div
                    ref={splitBoxRef}
                    className="relative inline-block max-w-full cursor-ew-resize overflow-hidden select-none"
                    onPointerDown={(e) => {
                      isDraggingCurtainRef.current = true
                      e.currentTarget.setPointerCapture(e.pointerId)
                      updateSplitFromPointer(e.clientX)
                    }}
                    onPointerMove={(e) => {
                      if (!isDraggingCurtainRef.current) return
                      updateSplitFromPointer(e.clientX)
                    }}
                    onPointerUp={() => {
                      isDraggingCurtainRef.current = false
                    }}
                  >
                    <img
                      src={imgB.url}
                      alt="B"
                      draggable={false}
                      className="block max-h-[clamp(260px,calc(100svh-21rem),560px)] max-w-full"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                    >
                      <img
                        src={imgA.url}
                        alt="A"
                        draggable={false}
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
                    <img
                      src={imgA.url}
                      alt="A"
                      className="block max-h-[clamp(260px,calc(100svh-21rem),560px)] max-w-full"
                    />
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
                      <img
                        src={imgA.url}
                        alt="A"
                        className="max-h-[clamp(240px,calc(100svh-21rem),500px)] max-w-full border border-[var(--pt-border)]"
                      />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">B</span>
                      <img
                        src={imgB.url}
                        alt="B"
                        className="max-h-[clamp(240px,calc(100svh-21rem),500px)] max-w-full border border-[var(--pt-border)]"
                      />
                    </div>
                  </div>
                )}

                <canvas
                  ref={diffCanvasRef}
                  className={
                    mode === 'diff'
                      ? 'max-h-[clamp(260px,calc(100svh-21rem),560px)] max-w-full shadow-sm'
                      : 'hidden'
                  }
                />
              </CheckerboardStage>

              {/* Inline Mode Slider Strip */}
              {(mode === 'split' || mode === 'onion' || mode === 'diff') && (
                <div className="flex w-full max-w-xl flex-wrap items-center gap-4">
                  {mode === 'split' && (
                    <ToolField label={copy.splitLabel(splitPos)} className="min-w-[220px] flex-1">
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
                    <ToolField label={copy.opacityLabel(opacity)} className="min-w-[220px] flex-1">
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
                  {mode === 'diff' && (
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
                  )}
                </div>
              )}
            </div>
          </ToolPanel>

          {mode === 'split' && (
            <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.curtainHint}
            </p>
          )}
        </>
      )}
    </div>
  )
}
