import {
  ChevronLeft,
  ChevronRight,
  Download,
  EyeOff,
  FileText,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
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
  exportRedactedPdf,
  findAutoRedactionBoxes,
  generateRedactDemoPdf,
  type PiiPresetId,
  type RedactBox,
} from '#/tools/pdf/pdfRedactEngine'
import { formatPdfBytes, loadPdfJsLib, stripPdfExt } from '#/tools/pdf/pdfSharedUtils'

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    autoFindTitle: string
    keywordLabel: string
    keywordPlaceholder: string
    piiLabel: string
    piiEmail: string
    piiPhone: string
    piiId: string
    piiIp: string
    scanBtn: string
    scanning: string
    clearPageBoxes: string
    clearAllBoxes: string
    undoBox: string
    flattenAllToggle: string
    stripMetaToggle: string
    exportBtn: string
    exporting: (done: number, total: number) => string
    drawHint: string
    pageOf: (p: number, t: number) => string
    boxesCount: (pageN: number, totalN: number) => string
    foundMatches: (n: number) => string
    noMatches: string
    doneMsg: (boxes: number, size: string) => string
    errPdf: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF to permanently redact sensitive content',
    dropSub: 'Drag boxes directly on pages or auto-locate emails, phones, IDs & keywords — burns pixels so underlying text is destroyed.',
    pickPdf: 'Choose PDF File',
    loadDemo: 'Load Sample Contract',
    autoFindTitle: 'Auto-Find & Mask',
    keywordLabel: 'Keywords (comma-separated)',
    keywordPlaceholder: 'e.g. Jordan Rivera, $14,500, Orion',
    piiLabel: 'Quick PII Patterns',
    piiEmail: 'Emails',
    piiPhone: 'Phones',
    piiId: 'SSN / ID / Cards',
    piiIp: 'IPv4',
    scanBtn: 'Find & Mark Matches',
    scanning: 'Scanning text…',
    clearPageBoxes: 'Clear Page',
    clearAllBoxes: 'Clear All',
    undoBox: 'Undo',
    flattenAllToggle: 'Flatten all pages (not only redacted pages)',
    stripMetaToggle: 'Strip hidden metadata & XMP streams',
    exportBtn: 'Burn & Export Redacted PDF',
    exporting: (d, t) => `Burning (${d}/${t})…`,
    drawHint: 'Drag on the page to draw a redaction mask. Click any mask to remove it.',
    pageOf: (p, t) => `Page ${p} / ${t}`,
    boxesCount: (pn, tn) => `${pn} on page · ${tn} total`,
    foundMatches: (n) => `Added ${n} redaction mask(s) across the document.`,
    noMatches: 'No matching text found in selectable text layer.',
    doneMsg: (n, sz) => `Exported permanently redacted PDF with ${n} burned mask(s) (${sz}).`,
    errPdf: 'Could not read or redact this PDF.',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF，永久涂黑并销毁敏感内容',
    dropSub: '支持页面手动框选与邮箱/手机号/身份证/关键词自动定位，导出时将命中页栅格化烧录，底层文字不可复制还原。',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载示例合同 PDF',
    autoFindTitle: '自动检索敏感词 / PII',
    keywordLabel: '自定义关键词（逗号分隔）',
    keywordPlaceholder: '例如：Jordan Rivera, $14,500, Orion',
    piiLabel: '一键敏感信息规则',
    piiEmail: '邮箱',
    piiPhone: '手机号',
    piiId: '身份证 / 银行卡 / SSN',
    piiIp: 'IPv4 地址',
    scanBtn: '检索并标记涂黑区',
    scanning: '正在扫描文本层…',
    clearPageBoxes: '清空本页',
    clearAllBoxes: '清空全部',
    undoBox: '撤销',
    flattenAllToggle: '全部页面统一栅格化扁平导出（最高隐私等级）',
    stripMetaToggle: '同步清理作者/标题/XMP 隐藏元数据',
    exportBtn: '永久烧录并导出脱敏 PDF',
    exporting: (d, t) => `正在烧录 (${d}/${t})…`,
    drawHint: '在下方页面按住拖动即可画出涂黑区域；点击任意黑框可单独移除。',
    pageOf: (p, t) => `第 ${p} / ${t} 页`,
    boxesCount: (pn, tn) => `本页 ${pn} 处 · 全文 ${tn} 处`,
    foundMatches: (n) => `已在全文自动标记 ${n} 处待涂黑区域，可逐一核对。`,
    noMatches: '未在可选文本层中检索到匹配内容。',
    doneMsg: (n, sz) => `已导出永久脱敏 PDF：共烧录 ${n} 处涂黑区域（${sz}）。`,
    errPdf: '无法读取或处理此 PDF。',
  },
  ja: {
    dropTitle: 'PDF をドロップして機密情報を完全に墨消し',
    dropSub: 'ページ上のドラッグ指定とメール・電話・ID・キーワード自動検出に対応。対象ページをラスタライズして文字データを完全消去します。',
    pickPdf: 'PDF を選択',
    loadDemo: 'サンプル契約書を読込',
    autoFindTitle: '自動検索・マスク',
    keywordLabel: 'キーワード（カンマ区切り）',
    keywordPlaceholder: '例: Jordan Rivera, $14,500',
    piiLabel: '個人情報パターン',
    piiEmail: 'メール',
    piiPhone: '電話番号',
    piiId: 'ID / カード番号',
    piiIp: 'IPv4',
    scanBtn: '一致箇所を検出してマーク',
    scanning: 'テキスト層をスキャン中…',
    clearPageBoxes: 'この頁をクリア',
    clearAllBoxes: 'すべてクリア',
    undoBox: '元に戻す',
    flattenAllToggle: '全ページをラスタライズして平坦化',
    stripMetaToggle: 'メタデータと XMP ストリームを削除',
    exportBtn: '墨消しを焼き付けて書き出す',
    exporting: (d, t) => `焼き付け中 (${d}/${t})…`,
    drawHint: 'ページ上をドラッグして墨消し枠を作成。枠をクリックすると削除できます。',
    pageOf: (p, t) => `${p} / ${t} ページ`,
    boxesCount: (pn, tn) => `この頁 ${pn} 件 · 合計 ${tn} 件`,
    foundMatches: (n) => `文書全体で ${n} 件の墨消し候補を追加しました。`,
    noMatches: 'テキスト層に一致する文字列が見つかりませんでした。',
    doneMsg: (n, sz) => `${n} 箇所を完全に墨消しした PDF（${sz}）を書き出しました。`,
    errPdf: 'PDF の読み込みまたは処理に失敗しました。',
  },
}

export function PdfRedactTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageBoxRef = useRef<HTMLDivElement | null>(null)
  const dragDepthRef = useRef(0)
  const renderTokenRef = useRef(0)
  const boxIdRef = useRef(1)

  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(0) // 0-based
  const [lockedPending, setLockedPending] = useState<{ name: string; bytes: Uint8Array } | null>(
    null,
  )

  const [boxes, setBoxes] = useState<RedactBox[]>([])
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )
  const dragStartRef = useRef<{ x: number; y: number } | null>(null)

  const [keywordsInput, setKeywordsInput] = useState('')
  const [selectedPii, setSelectedPii] = useState<Set<PiiPresetId>>(new Set(['email', 'phone']))
  const [flattenAll, setFlattenAll] = useState(false)
  const [stripMeta, setStripMeta] = useState(true)

  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [lastOutputBytes, setLastOutputBytes] = useState<Uint8Array | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [draggingFile, setDraggingFile] = useState(false)

  const pageBoxes = useMemo(
    () => boxes.filter((b) => b.pageIndex === currentPage),
    [boxes, currentPage],
  )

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
      setFileName(name)
      setPdfBytes(bytes)
      setPageCount(count)
      setCurrentPage(0)
      setBoxes([])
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

  useRelayedFiles('pdf-redact', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) void handleFileRef.current(f)
  })

  // Render active page to canvas via PDF.js
  useEffect(() => {
    if (!pdfBytes || pageCount === 0) return
    const token = ++renderTokenRef.current
    let destroyTask: (() => Promise<void>) | null = null

    const render = async () => {
      try {
        const pdfjs = await loadPdfJsLib()
        if (token !== renderTokenRef.current) return
        const task = pdfjs.getDocument({ data: pdfBytes.slice() })
        destroyTask = () => task.destroy()
        const pdf = await task.promise
        if (token !== renderTokenRef.current) return
        const page = await pdf.getPage(currentPage + 1)
        if (token !== renderTokenRef.current) return

        const vp1 = page.getViewport({ scale: 1 })
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const targetW = Math.min(920, Math.max(480, vp1.width * 1.25))
        const scale = (targetW / Math.max(1, vp1.width)) * dpr
        const vp = page.getViewport({ scale })

        const canvas = canvasRef.current
        if (!canvas) return
        canvas.width = Math.max(1, Math.round(vp.width))
        canvas.height = Math.max(1, Math.round(vp.height))
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise
      } catch {
        // Ignore transient render errors
      } finally {
        if (destroyTask) await destroyTask().catch(() => {})
      }
    }

    void render()
    return () => {
      renderTokenRef.current += 1
    }
  }, [pdfBytes, pageCount, currentPage])

  const getNormalizedPoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageBoxRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const pt = getNormalizedPoint(e)
    if (!pt) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStartRef.current = pt
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 })
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return
    const pt = getNormalizedPoint(e)
    if (!pt) return
    const s = dragStartRef.current
    setDraftRect({
      x: Math.min(s.x, pt.x),
      y: Math.min(s.y, pt.y),
      w: Math.abs(pt.x - s.x),
      h: Math.abs(pt.y - s.y),
    })
  }

  const handlePointerUp = () => {
    if (!dragStartRef.current) return
    dragStartRef.current = null
    if (draftRect && draftRect.w >= 0.01 && draftRect.h >= 0.008) {
      const id = `manual-${boxIdRef.current++}`
      setBoxes((prev) => [
        ...prev,
        { id, pageIndex: currentPage, ...draftRect, source: 'manual' },
      ])
      setLastOutputBytes(null)
    }
    setDraftRect(null)
  }

  const togglePii = (id: PiiPresetId) => {
    setSelectedPii((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleAutoScan = async () => {
    if (!pdfBytes || scanning) return
    setScanning(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const kws = keywordsInput
        .split(/[,，\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
      const found = await findAutoRedactionBoxes(pdfBytes, kws, Array.from(selectedPii))
      if (found.length === 0) {
        setStatusMsg(c.noMatches)
      } else {
        setBoxes((prev) => [...prev, ...found])
        setLastOutputBytes(null)
        setStatusMsg(c.foundMatches(found.length))
      }
    } catch {
      setErrorMsg(c.errPdf)
    } finally {
      setScanning(false)
    }
  }

  const handleExport = async () => {
    if (!pdfBytes || busy) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    setProgress({ done: 0, total: pageCount })
    try {
      const outBytes = await exportRedactedPdf(
        pdfBytes,
        boxes,
        {
          fillColor: '#000000',
          dpi: 200,
          flattenAllPages: flattenAll,
          stripMetadata: stripMeta,
        },
        (done, total) => setProgress({ done, total }),
      )
      setLastOutputBytes(outBytes)
      const outName = `${stripPdfExt(fileName)}-redacted.pdf`
      downloadBlob(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), outName)
      setStatusMsg(c.doneMsg(boxes.length, formatPdfBytes(outBytes.byteLength)))
    } catch {
      setErrorMsg(c.errPdf)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const piiButtons: Array<{ id: PiiPresetId; label: string }> = [
    { id: 'email', label: c.piiEmail },
    { id: 'phone', label: c.piiPhone },
    { id: 'idcard', label: c.piiId },
    { id: 'ip', label: c.piiIp },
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
            <EyeOff className="h-8 w-8" />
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
                  <EyeOff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  TRUE PIXEL REDACTION
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  AUTO-PII · BURN-IN
                </span>
              </div>
              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="space-y-2.5 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--pt-ink-muted)]">
                    <span>Email:</span>
                    <span className="inline-block h-4 w-36 rounded-xs bg-[var(--pt-ink)]" />
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--pt-ink-muted)]">
                    <span>SSN:</span>
                    <span className="inline-block h-4 w-24 rounded-xs bg-[var(--pt-ink)]" />
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--pt-ink-muted)]">
                    <span>Rate:</span>
                    <span className="inline-block h-4 w-28 rounded-xs bg-[var(--pt-ink)]" />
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
                <EyeOff className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold uppercase text-[var(--pt-ink-soft)]">
                DESTRUCTIVE
              </span>
            </div>

            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {c.autoFindTitle}
                </span>
                <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {piiButtons.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePii(p.id)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      selectedPii.has(p.id)
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                RASTER BURN-IN · XMP STRIP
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
              <EyeOff className="h-7 w-7 text-[var(--pt-accent)]" />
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
                void generateRedactDemoPdf().then((b) => loadPdfBuffer('vendor-agreement-demo.pdf', b))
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
                  {formatPdfBytes(pdfBytes.byteLength)} · {c.boxesCount(pageBoxes.length, boxes.length)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{c.pickPdf}</span>
              </ToolButton>
              <ToolButton
                variant="primary"
                size="sm"
                disabled={busy || (boxes.length === 0 && !flattenAll)}
                onClick={() => void handleExport()}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {busy && progress
                    ? c.exporting(progress.done, progress.total)
                    : c.exportBtn}
                </span>
              </ToolButton>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* LEFT CONTROLS */}
            <ToolPanel className="lg:col-span-4" title={c.autoFindTitle}>
              <div className="space-y-4">
                <ToolField label={c.keywordLabel}>
                  <ToolInput
                    size="sm"
                    value={keywordsInput}
                    onChange={(e) => setKeywordsInput(e.target.value)}
                    placeholder={c.keywordPlaceholder}
                    className="w-full text-xs"
                  />
                </ToolField>

                <div className="space-y-1.5">
                  <div className="pt-label">{c.piiLabel}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {piiButtons.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePii(p.id)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          selectedPii.has(p.id)
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <ToolButton
                  variant="secondary"
                  className="w-full"
                  disabled={scanning || (selectedPii.size === 0 && !keywordsInput.trim())}
                  onClick={() => void handleAutoScan()}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{scanning ? c.scanning : c.scanBtn}</span>
                </ToolButton>

                <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolToggle
                    checked={flattenAll}
                    onChange={setFlattenAll}
                    label={c.flattenAllToggle}
                  />
                  <ToolToggle
                    checked={stripMeta}
                    onChange={setStripMeta}
                    label={c.stripMetaToggle}
                  />
                </div>

                <div className="flex flex-wrap gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={boxes.length === 0}
                    onClick={() => setBoxes((prev) => prev.slice(0, -1))}
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>{c.undoBox}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={pageBoxes.length === 0}
                    onClick={() =>
                      setBoxes((prev) => prev.filter((b) => b.pageIndex !== currentPage))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{c.clearPageBoxes}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={boxes.length === 0}
                    onClick={() => setBoxes([])}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                    <span>{c.clearAllBoxes}</span>
                  </ToolButton>
                </div>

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

            {/* RIGHT INTERACTIVE PAGE CANVAS */}
            <ToolPanel
              className="lg:col-span-8"
              actions={
                <div className="flex items-center gap-2">
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    disabled={currentPage <= 0}
                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </ToolButton>
                  <ToolBadge tone="neutral">{c.pageOf(currentPage + 1, pageCount)}</ToolBadge>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    disabled={currentPage >= pageCount - 1}
                    onClick={() => setCurrentPage((p) => Math.min(pageCount - 1, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </ToolButton>
                </div>
              }
            >
              <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{c.drawHint}</p>
              <div className="flex items-center justify-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div
                  ref={stageBoxRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="relative inline-block cursor-crosshair select-none touch-none overflow-hidden rounded bg-white shadow-md ring-1 ring-black/10"
                >
                  <canvas
                    ref={canvasRef}
                    className="block max-h-[620px] w-auto max-w-full"
                  />

                  {pageBoxes.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        setBoxes((prev) => prev.filter((item) => item.id !== b.id))
                        setLastOutputBytes(null)
                      }}
                      title={b.label ? `${b.label} (click to remove)` : 'Click to remove'}
                      style={{
                        left: `${b.x * 100}%`,
                        top: `${b.y * 100}%`,
                        width: `${b.w * 100}%`,
                        height: `${b.h * 100}%`,
                      }}
                      className="group absolute border border-[var(--pt-accent)] bg-black/92 transition-opacity hover:bg-black/75"
                    />
                  ))}

                  {draftRect && (
                    <div
                      style={{
                        left: `${draftRect.x * 100}%`,
                        top: `${draftRect.y * 100}%`,
                        width: `${draftRect.w * 100}%`,
                        height: `${draftRect.h * 100}%`,
                      }}
                      className="pointer-events-none absolute border-2 border-dashed border-[var(--pt-accent)] bg-black/60"
                    />
                  )}
                </div>
              </div>
            </ToolPanel>
          </div>

          <PdfRelayBar
            currentToolId="pdf-redact"
            getPdfFile={() => {
              if (lastOutputBytes) {
                return createPdfFileFromBytes(lastOutputBytes, `${stripPdfExt(fileName)}-redacted.pdf`)
              }
              return createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')
            }}
          />
        </>
      )}
    </div>
  )
}
