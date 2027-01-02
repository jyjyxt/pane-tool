import {
  BookOpen,
  Crop,
  Download,
  FileText,
  Grid2X2,
  Maximize2,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { PdfPasswordGate } from '#/tools/pdf/PdfPasswordGate'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'
import {
  PAPER_SIZES_PT,
  buildNupPdf,
  cropPdfPages,
  generateLayoutDemoPdf,
  resizePdfPages,
  type CropInsetsPct,
  type CropLayoutMode,
  type NupGridId,
  type OrientationMode,
  type PaperSizeId,
} from '#/tools/pdf/pdfCropLayoutEngine'
import { formatPdfBytes, loadPdfJsLib, stripPdfExt } from '#/tools/pdf/pdfSharedUtils'

const VALID_MODES = new Set<CropLayoutMode>(['crop', 'resize', 'nup'])

function readInitialMode(): CropLayoutMode {
  if (typeof window === 'undefined') return 'crop'
  const m = new URLSearchParams(window.location.search).get('m') as CropLayoutMode | null
  return m && VALID_MODES.has(m) ? m : 'crop'
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    tabCrop: string
    tabResize: string
    tabNup: string
    cropTop: string
    cropBottom: string
    cropLeft: string
    cropRight: string
    cropReset: string
    cropPresetEven: string
    paperSize: string
    orientation: string
    portrait: string
    landscape: string
    marginLabel: string
    nupLayout: string
    nup2: string
    nup4: string
    nup6: string
    nupBooklet: string
    borderToggle: string
    exportBtn: string
    exporting: string
    doneMsg: (size: string) => string
    errPdf: string
    previewLabel: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF to crop margins, standardize paper size, or build N-Up / Booklet layouts',
    dropSub: 'Lossless vector PDF geometry: trim margins visually, unify mixed pages to A4/Letter, or arrange 2-Up / 4-Up / Booklet handouts.',
    pickPdf: 'Choose PDF File',
    loadDemo: 'Load Mixed-Size Demo',
    tabCrop: 'Crop Margins',
    tabResize: 'Standardize Size',
    tabNup: 'N-Up & Booklet',
    cropTop: 'Top Trim',
    cropBottom: 'Bottom Trim',
    cropLeft: 'Left Trim',
    cropRight: 'Right Trim',
    cropReset: 'Reset Trim',
    cropPresetEven: '8% All Edges',
    paperSize: 'Target Paper Size',
    orientation: 'Orientation',
    portrait: 'Portrait',
    landscape: 'Landscape',
    marginLabel: 'Outer Margin',
    nupLayout: 'Sheet Arrangement',
    nup2: '2-Up (2 per sheet)',
    nup4: '4-Up (2×2 Grid)',
    nup6: '6-Up (2×3 Grid)',
    nupBooklet: 'Booklet (Saddle-Stitch)',
    borderToggle: 'Draw hairline frame around each page',
    exportBtn: 'Export Vector PDF',
    exporting: 'Building PDF…',
    doneMsg: (sz) => `Exported lossless vector PDF (${sz}).`,
    errPdf: 'Could not read or process this PDF.',
    previewLabel: 'Page 1 Live Frame Preview',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF，无损裁白边、统一纸张尺寸或 N合1 / 小册子拼版',
    dropSub: '纯矢量无损排版：可视化裁剪页边距、把混合尺寸页面统一为 A4/Letter，或一键排成 2/4/6 合 1 讲义与折页小册子。',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载混合尺寸示例',
    tabCrop: '裁剪页边距',
    tabResize: '统一纸张尺寸',
    tabNup: 'N合1 / 小册子',
    cropTop: '顶部裁切',
    cropBottom: '底部裁切',
    cropLeft: '左侧裁切',
    cropRight: '右侧裁切',
    cropReset: '重置裁切',
    cropPresetEven: '四边各裁 8%',
    paperSize: '目标纸张规格',
    orientation: '纸张方向',
    portrait: '纵向 (Portrait)',
    landscape: '横向 (Landscape)',
    marginLabel: '页边距留白',
    nupLayout: '每张纸排布方式',
    nup2: '2 合 1（双页并排）',
    nup4: '4 合 1（2×2 讲义）',
    nup6: '6 合 1（2×3 浓缩）',
    nupBooklet: '小册子折页拼版 (Booklet)',
    borderToggle: '为每个子页绘制细边框线',
    exportBtn: '导出无损矢量 PDF',
    exporting: '正在排版生成…',
    doneMsg: (sz) => `已导出无损矢量 PDF（${sz}）。`,
    errPdf: '无法读取或处理此 PDF。',
    previewLabel: '首页裁切/版式实时预览',
  },
  ja: {
    dropTitle: 'PDF をドロップして余白トリミング・用紙統一・N-Up / 小冊子割付',
    dropSub: 'ベクター品質のまま余白カット、A4/Letter へのサイズ統一、2/4/6面付け・中綴じ小冊子レイアウトを作成します。',
    pickPdf: 'PDF を選択',
    loadDemo: '混在サイズサンプル読込',
    tabCrop: '余白トリミング',
    tabResize: '用紙サイズ統一',
    tabNup: 'N-Up / 小冊子',
    cropTop: '上カット',
    cropBottom: '下カット',
    cropLeft: '左カット',
    cropRight: '右カット',
    cropReset: 'リセット',
    cropPresetEven: '四辺 8% カット',
    paperSize: '出力用紙サイズ',
    orientation: '用紙の向き',
    portrait: '縦向き',
    landscape: '横向き',
    marginLabel: '余白マージン',
    nupLayout: '割付レイアウト',
    nup2: '2-Up（2ページ/枚）',
    nup4: '4-Up（2×2）',
    nup6: '6-Up（2×3）',
    nupBooklet: '小冊子（中綴じ面付け）',
    borderToggle: '各ページに細い枠線を描画',
    exportBtn: 'ベクター PDF を書き出す',
    exporting: '生成中…',
    doneMsg: (sz) => `ベクター PDF（${sz}）を書き出しました。`,
    errPdf: 'PDF の読み込みまたは処理に失敗しました。',
    previewLabel: '1ページ目プレビュー',
  },
}

export function PdfCropLayoutTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const dragDepthRef = useRef(0)

  const [mode, setMode] = useState<CropLayoutMode>(readInitialMode)
  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [page1Size, setPage1Size] = useState<{ w: number; h: number } | null>(null)
  const [lockedPending, setLockedPending] = useState<{ name: string; bytes: Uint8Array } | null>(
    null,
  )

  const [crop, setCrop] = useState<CropInsetsPct>({ top: 0.06, right: 0.06, bottom: 0.06, left: 0.06 })
  const [paper, setPaper] = useState<PaperSizeId>('a4')
  const [orientation, setOrientation] = useState<OrientationMode>('portrait')
  const [marginPt, setMarginPt] = useState(18)
  const [nupLayout, setNupLayout] = useState<NupGridId>('2up')
  const [drawBorder, setDrawBorder] = useState(true)

  const [busy, setBusy] = useState(false)
  const [lastOutputBytes, setLastOutputBytes] = useState<Uint8Array | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [draggingFile, setDraggingFile] = useState(false)

  const switchMode = (next: CropLayoutMode) => {
    setMode(next)
    setLastOutputBytes(null)
    if (next === 'nup' && (nupLayout === '2up' || nupLayout === 'booklet')) {
      setOrientation('landscape')
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('m', next)
      window.history.replaceState(null, '', url.toString())
    }
  }

  const loadPdfBuffer = async (name: string, bytes: Uint8Array) => {
    setErrorMsg(null)
    setStatusMsg(null)
    setLastOutputBytes(null)
    setLockedPending(null)
    try {
      const { PDFDocument } = await import('@cantoo/pdf-lib')
      let doc
      try {
        doc = await PDFDocument.load(bytes, { ignoreEncryption: false })
      } catch (err) {
        if (err instanceof Error && /encrypted/i.test(err.message)) {
          setLockedPending({ name, bytes })
          return
        }
        throw err
      }
      const count = doc.getPageCount()
      if (count <= 0) {
        setErrorMsg(c.errPdf)
        return
      }
      const sz = doc.getPage(0).getSize()
      setFileName(name)
      setPdfBytes(bytes)
      setPageCount(count)
      setPage1Size({ w: Math.round(sz.width), h: Math.round(sz.height) })
    } catch {
      setErrorMsg(c.errPdf)
    }
  }

  const handleFile = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    await loadPdfBuffer(file.name, bytes)
  }

  const handleFileRef = useRef(handleFile)
  handleFileRef.current = handleFile

  useRelayedFiles('pdf-crop-layout', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) void handleFileRef.current(f)
  })

  // Render Page 1 into preview canvas
  useEffect(() => {
    if (!pdfBytes) return
    let cancelled = false
    let destroyTask: (() => Promise<void>) | null = null

    const render = async () => {
      try {
        const pdfjs = await loadPdfJsLib()
        if (cancelled) return
        const task = pdfjs.getDocument({ data: pdfBytes.slice() })
        destroyTask = () => task.destroy()
        const pdf = await task.promise
        if (cancelled) return
        const pg = await pdf.getPage(1)
        if (cancelled) return
        const vp1 = pg.getViewport({ scale: 1 })
        const scale = Math.min(1.8, 560 / Math.max(1, vp1.width))
        const vp = pg.getViewport({ scale })
        const canvas = previewCanvasRef.current
        if (!canvas) return
        canvas.width = Math.max(1, Math.round(vp.width))
        canvas.height = Math.max(1, Math.round(vp.height))
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await pg.render({ canvas, canvasContext: ctx, viewport: vp }).promise
      } catch {
        // Fallback silently
      } finally {
        if (destroyTask) await destroyTask().catch(() => {})
      }
    }

    void render()
    return () => {
      cancelled = true
    }
  }, [pdfBytes])

  const buildOutput = async (): Promise<Uint8Array | null> => {
    if (!pdfBytes) return null
    if (mode === 'crop') return cropPdfPages(pdfBytes, crop)
    if (mode === 'resize') return resizePdfPages(pdfBytes, { paper, orientation, marginPt })
    return buildNupPdf(pdfBytes, {
      layout: nupLayout,
      paper,
      orientation,
      marginPt,
      gapPt: 10,
      drawBorder,
    })
  }

  const handleExport = async () => {
    if (!pdfBytes || busy) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const out = await buildOutput()
      if (!out) return
      setLastOutputBytes(out)
      const suffix = mode === 'crop' ? 'cropped' : mode === 'resize' ? paper : nupLayout
      const outName = `${stripPdfExt(fileName)}-${suffix}.pdf`
      downloadBlob(new Blob([new Uint8Array(out)], { type: 'application/pdf' }), outName)
      setStatusMsg(c.doneMsg(formatPdfBytes(out.byteLength)))
    } catch {
      setErrorMsg(c.errPdf)
    } finally {
      setBusy(false)
    }
  }

  const tabs: Array<{ id: CropLayoutMode; label: string; icon: typeof Crop }> = [
    { id: 'crop', label: c.tabCrop, icon: Crop },
    { id: 'resize', label: c.tabResize, icon: Maximize2 },
    { id: 'nup', label: c.tabNup, icon: Grid2X2 },
  ]

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pdf"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDraggingFile(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        const file = e.dataTransfer.files?.[0]
        if (file) void handleFile(file)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleFile(f)
          e.currentTarget.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Crop className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold text-[var(--pt-ink)]">{c.dropTitle}</div>
        </div>
      )}

      {lockedPending && (
        <div className="py-6 lg:my-auto">
          <PdfPasswordGate
            fileName={lockedPending.name}
            encryptedBytes={lockedPending.bytes}
            onUnlocked={(unlockedBytes) => {
              const name = lockedPending.name
              setLockedPending(null)
              void loadPdfBuffer(name, unlockedBytes)
            }}
            onCancel={() => setLockedPending(null)}
          />
        </div>
      )}

      {/* EMPTY LANDING DECK */}
      {!lockedPending && !pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Crop className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  VECTOR PAGE GEOMETRY
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  CROP · A4 · N-UP · BOOKLET
                </span>
              </div>
              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="my-auto grid grid-cols-2 gap-2.5 px-6">
                  <div className="flex aspect-[3/4] items-center justify-center rounded border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] pt-mono text-xs font-bold text-[var(--pt-accent)]">
                    P1
                  </div>
                  <div className="flex aspect-[3/4] items-center justify-center rounded border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] pt-mono text-xs font-bold text-[var(--pt-accent)]">
                    P2
                  </div>
                </div>
                <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{c.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">{c.pickPdf} →</span>
                </div>
              </div>
            </button>

            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <BookOpen className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold uppercase text-[var(--pt-ink-soft)]">
                {mode}
              </span>
            </div>

            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
              <div className="flex flex-col gap-2">
                {tabs.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchMode(id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-[var(--pt-radius-input)] border px-3 py-2 text-xs font-semibold transition-colors ${
                      mode === id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Crop className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{c.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{c.pickPdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() =>
                void generateLayoutDemoPdf().then((b) => loadPdfBuffer('mixed-pages-demo.pdf', b))
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>{c.loadDemo}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface)] px-4 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE WORKSPACE */}
      {!lockedPending && pdfBytes && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[var(--pt-ink)]">{fileName}</div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatPdfBytes(pdfBytes.byteLength)} · {pageCount}p
                  {page1Size ? ` · ${page1Size.w}×${page1Size.h}pt` : ''}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {tabs.map(({ id, label, icon: Icon }) => (
                <ToolButton
                  key={id}
                  size="sm"
                  variant={mode === id ? 'primary' : 'secondary'}
                  onClick={() => switchMode(id)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </ToolButton>
              ))}
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* CONTROLS */}
            <ToolPanel className="lg:col-span-5">
              <div className="space-y-4">
                {mode === 'crop' && (
                  <>
                    {(
                      [
                        { key: 'top', label: c.cropTop },
                        { key: 'bottom', label: c.cropBottom },
                        { key: 'left', label: c.cropLeft },
                        { key: 'right', label: c.cropRight },
                      ] as Array<{ key: keyof CropInsetsPct; label: string }>
                    ).map((item) => (
                      <ToolField
                        key={item.key}
                        label={`${item.label}: ${Math.round(crop[item.key] * 100)}%`}
                      >
                        <input
                          type="range"
                          min={0}
                          max={40}
                          step={1}
                          value={Math.round(crop[item.key] * 100)}
                          onChange={(e) => {
                            const val = Number(e.target.value) / 100
                            setCrop((prev) => ({ ...prev, [item.key]: val }))
                            setLastOutputBytes(null)
                          }}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <ToolButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setCrop({ top: 0.08, right: 0.08, bottom: 0.08, left: 0.08 })}
                      >
                        {c.cropPresetEven}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setCrop({ top: 0, right: 0, bottom: 0, left: 0 })}
                      >
                        {c.cropReset}
                      </ToolButton>
                    </div>
                  </>
                )}

                {(mode === 'resize' || mode === 'nup') && (
                  <>
                    {mode === 'nup' && (
                      <ToolField label={c.nupLayout}>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: '2up', label: c.nup2 },
                              { id: '4up', label: c.nup4 },
                              { id: '6up', label: c.nup6 },
                              { id: 'booklet', label: c.nupBooklet },
                            ] as Array<{ id: NupGridId; label: string }>
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setNupLayout(item.id)
                                if (item.id === 'booklet' || item.id === '2up') {
                                  setOrientation('landscape')
                                }
                                setLastOutputBytes(null)
                              }}
                              className={`cursor-pointer rounded-[var(--pt-radius-input)] border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                                nupLayout === item.id
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </ToolField>
                    )}

                    <ToolField label={c.paperSize}>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(Object.keys(PAPER_SIZES_PT) as PaperSizeId[]).map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => {
                              setPaper(pid)
                              setLastOutputBytes(null)
                            }}
                            className={`cursor-pointer rounded-[var(--pt-radius-input)] border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                              paper === pid
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)]'
                            }`}
                          >
                            {PAPER_SIZES_PT[pid].label}
                          </button>
                        ))}
                      </div>
                    </ToolField>

                    <ToolField label={c.orientation}>
                      <div className="flex gap-2">
                        {(
                          [
                            { id: 'portrait', label: c.portrait },
                            { id: 'landscape', label: c.landscape },
                          ] as Array<{ id: OrientationMode; label: string }>
                        ).map((o) => (
                          <ToolButton
                            key={o.id}
                            size="sm"
                            variant={orientation === o.id ? 'primary' : 'secondary'}
                            onClick={() => {
                              setOrientation(o.id)
                              setLastOutputBytes(null)
                            }}
                          >
                            {o.label}
                          </ToolButton>
                        ))}
                      </div>
                    </ToolField>

                    <ToolField label={`${c.marginLabel}: ${marginPt} pt`}>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        step={4}
                        value={marginPt}
                        onChange={(e) => {
                          setMarginPt(Number(e.target.value))
                          setLastOutputBytes(null)
                        }}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    {mode === 'nup' && (
                      <ToolToggle
                        checked={drawBorder}
                        onChange={(v) => {
                          setDrawBorder(v)
                          setLastOutputBytes(null)
                        }}
                        label={c.borderToggle}
                      />
                    )}
                  </>
                )}

                <ToolButton
                  variant="primary"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void handleExport()}
                >
                  <Download className="h-4 w-4" />
                  <span>{busy ? c.exporting : c.exportBtn}</span>
                </ToolButton>

                {statusMsg && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                    {statusMsg}
                  </div>
                )}
                {errorMsg && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                    {errorMsg}
                  </div>
                )}
              </div>
            </ToolPanel>

            {/* LIVE PREVIEW */}
            <ToolPanel
              className="lg:col-span-7"
              title={c.previewLabel}
              actions={<ToolBadge tone="accent">{mode.toUpperCase()}</ToolBadge>}
            >
              <div className="flex items-center justify-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
                <div className="relative inline-block overflow-hidden rounded bg-white shadow-md ring-1 ring-black/10">
                  <canvas
                    ref={previewCanvasRef}
                    className="block max-h-[520px] w-auto max-w-full"
                  />
                  {mode === 'crop' && (
                    <>
                      {/* Shaded trim overlays */}
                      <div
                        className="pointer-events-none absolute top-0 left-0 right-0 bg-black/40"
                        style={{ height: `${crop.top * 100}%` }}
                      />
                      <div
                        className="pointer-events-none absolute bottom-0 left-0 right-0 bg-black/40"
                        style={{ height: `${crop.bottom * 100}%` }}
                      />
                      <div
                        className="pointer-events-none absolute left-0 bg-black/40"
                        style={{
                          top: `${crop.top * 100}%`,
                          bottom: `${crop.bottom * 100}%`,
                          width: `${crop.left * 100}%`,
                        }}
                      />
                      <div
                        className="pointer-events-none absolute right-0 bg-black/40"
                        style={{
                          top: `${crop.top * 100}%`,
                          bottom: `${crop.bottom * 100}%`,
                          width: `${crop.right * 100}%`,
                        }}
                      />
                      {/* Active crop frame */}
                      <div
                        className="pointer-events-none absolute border-2 border-dashed border-[var(--pt-accent)]"
                        style={{
                          top: `${crop.top * 100}%`,
                          right: `${crop.right * 100}%`,
                          bottom: `${crop.bottom * 100}%`,
                          left: `${crop.left * 100}%`,
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            </ToolPanel>
          </div>

          <PdfRelayBar
            currentToolId="pdf-crop-layout"
            getPdfFile={async () => {
              if (lastOutputBytes) {
                return createPdfFileFromBytes(lastOutputBytes, `${stripPdfExt(fileName)}-${mode}.pdf`)
              }
              const built = await buildOutput()
              return built
                ? createPdfFileFromBytes(built, `${stripPdfExt(fileName)}-${mode}.pdf`)
                : createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')
            }}
          />
        </>
      )}
    </div>
  )
}
