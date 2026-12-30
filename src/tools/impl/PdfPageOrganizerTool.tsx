import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  FileText,
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'

interface PageItem {
  uid: string
  sourceIndex: number // 0-based index in original PDF
  originalNumber: number // 1-based original page label
  rotation: number // 0 | 90 | 180 | 270
  thumbUrl: string | null
  widthPt: number
  heightPt: number
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    toolbarTitle: string
    toolbarEyebrow: string
    rotateAllCw: string
    rotateAllCcw: string
    reverseOrder: string
    deleteOdd: string
    deleteEven: string
    restoreAll: string
    exportBtn: string
    exportingBtn: string
    statOriginal: string
    statCurrent: string
    statRotated: string
    statSize: string
    pageLabel: (n: number) => string
    origBadge: (n: number) => string
    dragHint: string
    moveLeft: string
    moveRight: string
    rotateLeft: string
    rotateRight: string
    duplicate: string
    remove: string
    doneMsg: (pages: number, size: string) => string
    errPdf: string
    errEmpty: string
    renderingThumbs: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF to visually reorder, rotate, duplicate, or delete pages',
    dropSub: 'Drag cards to rearrange, rotate pages 90°/180°/270°, duplicate or delete pages, and export clean PDFs via pdf-lib',
    pickPdf: 'Choose PDF File',
    loadDemo: 'Load 6-Page Demo PDF',
    toolbarTitle: 'Batch Page Operations',
    toolbarEyebrow: 'DRAG & DROP REORDER · ROTATE · DUPLICATE · DELETE',
    rotateAllCw: 'Rotate All +90°',
    rotateAllCcw: 'Rotate All -90°',
    reverseOrder: 'Reverse Order',
    deleteOdd: 'Remove Odd',
    deleteEven: 'Remove Even',
    restoreAll: 'Reset Pages',
    exportBtn: 'Export Organized PDF',
    exportingBtn: 'Building PDF…',
    statOriginal: 'Original Pages',
    statCurrent: 'Output Pages',
    statRotated: 'Rotated Pages',
    statSize: 'Source Size',
    pageLabel: (n) => `Out #${n}`,
    origBadge: (n) => `Orig P${n}`,
    dragHint: 'Drag thumbnails to reorder or use the quick arrow buttons on each page card.',
    moveLeft: 'Move earlier',
    moveRight: 'Move later',
    rotateLeft: 'Rotate -90°',
    rotateRight: 'Rotate +90°',
    duplicate: 'Duplicate page',
    remove: 'Delete page',
    doneMsg: (pages, size) => `Exported ${pages}-page PDF (${size}).`,
    errPdf: 'Could not read PDF. Please make sure the file is valid and not password-encrypted.',
    errEmpty: 'At least one page is required to export a PDF.',
    renderingThumbs: 'Rendering page thumbnails…',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF 文件，可视化排序、旋转、复制与删除页面',
    dropSub: '支持拖拽卡片调换顺序、单页或批量 90° 旋转、复制页面与删页，使用 pdf-lib 无损导出',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载 6 页示例 PDF',
    toolbarTitle: '页面批量操作',
    toolbarEyebrow: '拖拽排序 · 单页/全页旋转 · 复制与删页',
    rotateAllCw: '全部顺时针 +90°',
    rotateAllCcw: '全部逆时针 -90°',
    reverseOrder: '整本倒序',
    deleteOdd: '删除奇数页',
    deleteEven: '删除偶数页',
    restoreAll: '恢复原始页序',
    exportBtn: '导出整理后的 PDF',
    exportingBtn: '正在打包 PDF…',
    statOriginal: '原始总页数',
    statCurrent: '导出页数',
    statRotated: '已旋转页数',
    statSize: '原文件大小',
    pageLabel: (n) => `输出第 ${n} 页`,
    origBadge: (n) => `原 P${n}`,
    dragHint: '支持直接拖动页面缩略图卡片调整顺序，或使用每张卡片下方的快捷按钮。',
    moveLeft: '前移一页',
    moveRight: '后移一页',
    rotateLeft: '逆时针 90°',
    rotateRight: '顺时针 90°',
    duplicate: '复制此页',
    remove: '删除此页',
    doneMsg: (pages, size) => `已导出 ${pages} 页整理后的 PDF（${size}），开始自动下载。`,
    errPdf: '无法读取 PDF，请确认文件未损坏且无密码保护。',
    errEmpty: '至少需要保留 1 个页面才能导出 PDF。',
    renderingThumbs: '正在渲染页面缩略图…',
  },
  ja: {
    dropTitle: 'PDF をドロップしてページ並び替え・回転・複製・削除',
    dropSub: 'サムネイルのドラッグ移動、90°回転、ページ複製・不要ページ削除に対応し、pdf-lib で書き出します',
    pickPdf: 'PDF を選択',
    loadDemo: '6頁サンプル PDF を読込',
    toolbarTitle: '一括ページ操作',
    toolbarEyebrow: 'ドラッグ並び替え · 回転 · 複製 · 削除',
    rotateAllCw: '全頁 +90°回転',
    rotateAllCcw: '全頁 -90°回転',
    reverseOrder: 'ページ順を反転',
    deleteOdd: '奇数頁を削除',
    deleteEven: '偶数頁を削除',
    restoreAll: '元に戻す',
    exportBtn: '整理済み PDF を保存',
    exportingBtn: 'PDF を生成中…',
    statOriginal: '元ページ数',
    statCurrent: '出力ページ数',
    statRotated: '回転済み',
    statSize: '元サイズ',
    pageLabel: (n) => `出力 #${n}`,
    origBadge: (n) => `元 P${n}`,
    dragHint: 'サムネイルをドラッグして順序を変更するか、各カード下のボタンで操作してください。',
    moveLeft: '前へ移動',
    moveRight: '後ろへ移動',
    rotateLeft: '左へ 90°',
    rotateRight: '右へ 90°',
    duplicate: 'ページ複製',
    remove: 'ページ削除',
    doneMsg: (pages, size) => `${pages} ページの PDF（${size}）を書き出しました。`,
    errPdf: 'PDF を読み込めませんでした。有効な PDF かご確認ください。',
    errEmpty: '書き出すには最低 1 ページ残す必要があります。',
    renderingThumbs: 'ページサムネイルを生成中…',
  },
}

export function PdfPageOrganizerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uidCounter = useRef(1)
  const loadTokenRef = useRef(0)

  useEffect(() => {
    return () => {
      loadTokenRef.current += 1
    }
  }, [])

  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [initialPages, setInitialPages] = useState<PageItem[]>([])
  const [pages, setPages] = useState<PageItem[]>([])
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [draggingFile, setDraggingFile] = useState(false)
  const dragDepthRef = useRef(0)
  const [busy, setBusy] = useState(false)
  const [renderingThumbs, setRenderingThumbs] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const rotatedCount = useMemo(
    () => pages.filter((p) => p.rotation !== 0).length,
    [pages],
  )

  const nextUid = () => {
    uidCounter.current += 1
    return `pg-${uidCounter.current}`
  }

  const loadPdf = async (name: string, bytes: Uint8Array) => {
    const token = ++loadTokenRef.current
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)

    let count = 0
    try {
      const { PDFDocument } = await import('pdf-lib')
      const doc = await PDFDocument.load(bytes)
      if (token !== loadTokenRef.current) return
      if (doc.isEncrypted) {
        setErrorMsg(copy.errPdf)
        setRenderingThumbs(false)
        return
      }
      count = doc.getPageCount()
      if (count <= 0) {
        setErrorMsg(copy.errPdf)
        setRenderingThumbs(false)
        return
      }

      const baseItems: PageItem[] = Array.from({ length: count }, (_, idx) => {
        const page = doc.getPage(idx)
        const { width, height } = page.getSize()
        return {
          uid: nextUid(),
          sourceIndex: idx,
          originalNumber: idx + 1,
          rotation: 0,
          thumbUrl: null,
          widthPt: Math.round(width),
          heightPt: Math.round(height),
        }
      })

      setFileName(name)
      setPdfBytes(bytes)
      setInitialPages(baseItems)
      setPages(baseItems)
    } catch {
      if (token === loadTokenRef.current) {
        setErrorMsg(copy.errPdf)
        setRenderingThumbs(false)
      }
      return
    } finally {
      if (token === loadTokenRef.current) {
        setBusy(false)
      }
    }

    if (token !== loadTokenRef.current) return

    // Render thumbnails asynchronously via pdfjs-dist (up to first 80 pages cleanly)
    setRenderingThumbs(true)
    let destroyTask: (() => Promise<void>) | null = null
    try {
      const pdfjsLib = await import('pdfjs-dist')
      const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default
      if (token !== loadTokenRef.current) return

      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) })
      destroyTask = () => loadingTask.destroy()
      const pdf = await loadingTask.promise
      if (token !== loadTokenRef.current) return
      const maxPreview = Math.min(count, 80)
      const thumbMap = new Map<number, string>()

      for (let i = 1; i <= maxPreview; i++) {
        if (token !== loadTokenRef.current) break
        const pg = await pdf.getPage(i)
        if (token !== loadTokenRef.current) break
        const vp0 = pg.getViewport({ scale: 1 })
        const scale = Math.min(0.65, 220 / Math.max(1, vp0.width))
        const vp = pg.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(vp.width))
        canvas.height = Math.max(1, Math.round(vp.height))
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await pg.render({ canvas, canvasContext: ctx, viewport: vp }).promise
          if (token !== loadTokenRef.current) break
          thumbMap.set(i - 1, canvas.toDataURL('image/jpeg', 0.8))
        }
        if (i % 4 === 0 || i === maxPreview) {
          if (token !== loadTokenRef.current) break
          const snapshot = new Map(thumbMap)
          setPages((prev) =>
            token !== loadTokenRef.current
              ? prev
              : prev.map((item) =>
                  snapshot.has(item.sourceIndex)
                    ? { ...item, thumbUrl: snapshot.get(item.sourceIndex) ?? item.thumbUrl }
                    : item,
                ),
          )
          setInitialPages((prev) =>
            token !== loadTokenRef.current
              ? prev
              : prev.map((item) =>
                  snapshot.has(item.sourceIndex)
                    ? { ...item, thumbUrl: snapshot.get(item.sourceIndex) ?? item.thumbUrl }
                    : item,
                ),
          )
        }
      }
    } catch {
      // Keep vector fallback cards if pdfjs worker fails
    } finally {
      if (destroyTask) {
        await destroyTask().catch(() => {})
      }
      if (token === loadTokenRef.current) {
        setRenderingThumbs(false)
      }
    }
  }

  const handleFilePick = async (file: File) => {
    const ab = await file.arrayBuffer()
    await loadPdf(file.name, new Uint8Array(ab))
  }

  const handleFilePickRef = useRef(handleFilePick)
  handleFilePickRef.current = handleFilePick

  useRelayedFiles('pdf-page-organizer', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) void handleFilePickRef.current(f)
  })

  const loadDemoPdf = async () => {
    setErrorMsg(null)
    setBusy(true)
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
      const doc = await PDFDocument.create()
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
      const fontReg = await doc.embedFont(StandardFonts.Helvetica)

      const sections = [
        { title: 'Cover Page', sub: 'Q4 Product Architecture Proposal', accent: rgb(0.92, 0.2, 0.42), landscape: false },
        { title: 'Executive Summary', sub: 'Key milestones, budgets & timeline overview', accent: rgb(0.14, 0.46, 0.84), landscape: false },
        { title: 'System Diagram (Wide)', sub: 'Landscape figure — try rotating or moving this page', accent: rgb(0.47, 0.3, 0.86), landscape: true },
        { title: 'Security & Privacy', sub: '100% browser-local zero-upload architecture', accent: rgb(0.08, 0.62, 0.48), landscape: false },
        { title: 'Appendix: Raw Notes', sub: 'Draft scratchpad — try deleting this page', accent: rgb(0.82, 0.46, 0.1), landscape: false },
        { title: 'Signature & Sign-off', sub: 'Final approval block & date fields', accent: rgb(0.18, 0.22, 0.3), landscape: false },
      ]

      sections.forEach((sec, idx) => {
        const page = doc.addPage(sec.landscape ? [842, 595] : [595, 842])
        const { width, height } = page.getSize()
        page.drawRectangle({ x: 0, y: height - 92, width, height: 92, color: sec.accent })
        page.drawText(`PAGE ${idx + 1} / ${sections.length}`, {
          x: 42,
          y: height - 38,
          size: 12,
          font: fontBold,
          color: rgb(1, 1, 1),
        })
        page.drawText(sec.title, {
          x: 42,
          y: height - 70,
          size: 24,
          font: fontBold,
          color: rgb(1, 1, 1),
        })
        page.drawText(sec.sub, {
          x: 42,
          y: height - 135,
          size: 14,
          font: fontReg,
          color: rgb(0.18, 0.2, 0.24),
        })
        for (let line = 0; line < 7; line++) {
          page.drawRectangle({
            x: 42,
            y: height - 190 - line * 36,
            width: Math.max(180, width - 120 - ((line * 67) % 140)),
            height: 12,
            color: rgb(0.91, 0.92, 0.94),
          })
        }
        page.drawText(`PaneTool Demo Document · Original Page ${idx + 1}`, {
          x: 42,
          y: 34,
          size: 10,
          font: fontReg,
          color: rgb(0.5, 0.52, 0.56),
        })
      })

      const bytes = await doc.save()
      await loadPdf('demo-architecture-6pages.pdf', bytes)
    } catch {
      setErrorMsg(copy.errPdf)
      setBusy(false)
    }
  }

  const movePage = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return
    setPages((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
  }

  const rotatePage = (idx: number, delta: number) => {
    setPages((prev) =>
      prev.map((p, i) =>
        i === idx ? { ...p, rotation: normalizeDeg(p.rotation + delta) } : p,
      ),
    )
  }

  const duplicatePage = (idx: number) => {
    setPages((prev) => {
      const item = prev[idx]
      if (!item) return prev
      const clone: PageItem = { ...item, uid: nextUid() }
      const next = [...prev]
      next.splice(idx + 1, 0, clone)
      return next
    })
  }

  const removePage = (idx: number) => {
    setPages((prev) => prev.filter((_, i) => i !== idx))
  }

  const rotateAll = (delta: number) => {
    setPages((prev) =>
      prev.map((p) => ({ ...p, rotation: normalizeDeg(p.rotation + delta) })),
    )
  }

  const reverseOrder = () => {
    setPages((prev) => [...prev].reverse())
  }

  const removeParity = (parity: 'odd' | 'even') => {
    setPages((prev) =>
      prev.filter((_, i) => (parity === 'odd' ? (i + 1) % 2 === 0 : (i + 1) % 2 === 1)),
    )
  }

  const resetPages = () => {
    setPages(initialPages.map((p) => ({ ...p, rotation: 0, uid: nextUid() })))
    setStatusMsg(null)
    setErrorMsg(null)
  }

  const exportPdf = async () => {
    if (!pdfBytes) return
    if (pages.length === 0) {
      setErrorMsg(copy.errEmpty)
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const { PDFDocument, degrees } = await import('pdf-lib')
      const srcDoc = await PDFDocument.load(pdfBytes)
      if (srcDoc.isEncrypted) {
        setErrorMsg(copy.errPdf)
        return
      }
      const outDoc = await PDFDocument.create()

      const indices = pages.map((p) => p.sourceIndex)
      const copiedPages = await outDoc.copyPages(srcDoc, indices)
      copiedPages.forEach((pg, idx) => {
        const extraRot = pages[idx]?.rotation ?? 0
        if (extraRot !== 0) {
          const existing = pg.getRotation().angle
          pg.setRotation(degrees(normalizeDeg(existing + extraRot)))
        }
        outDoc.addPage(pg)
      })

      const outBytes = await outDoc.save()
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const baseName = fileName.replace(/\.pdf$/i, '') || 'document'
      downloadBlob(blob, `${baseName}-organized.pdf`)
      setStatusMsg(copy.doneMsg(pages.length, formatBytes(outBytes.byteLength)))
    } catch {
      setErrorMsg(copy.errPdf)
    } finally {
      setBusy(false)
    }
  }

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
        if (file) void handleFilePick(file)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleFilePick(file)
          e.currentTarget.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <RotateCw className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — PDF Page Organizer Deck */}
      {!pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Visual Storyboard Grid Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  PAGE STORYBOARD
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)]">
                  DRAG · ROTATE · DELETE
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-3 gap-2.5">
                  {[
                    { out: '#1', orig: 'P1', rot: 0, accent: false },
                    { out: '#2', orig: 'P3', rot: 90, accent: true },
                    { out: '#3', orig: 'P2', rot: 0, accent: false },
                  ].map((card) => (
                    <div
                      key={card.out}
                      className={`flex flex-col justify-between rounded border p-2 ${
                        card.accent
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between pt-mono text-[9px] font-bold">
                        <span className="text-[var(--pt-accent)]">{card.out}</span>
                        <span className="text-[var(--pt-ink-muted)]">{card.orig}</span>
                      </div>
                      <div className="my-auto flex items-center justify-center py-2">
                        <div
                          className="h-10 w-8 rounded-sm border border-[var(--pt-border-strong)] bg-white shadow-xs"
                          style={{ transform: `rotate(${card.rot}deg)` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-mono text-[9px] text-[var(--pt-ink-muted)]">
                        <span>{card.rot ? `${card.rot}°` : '0°'}</span>
                        <span>⇄</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                  <span className="truncate">{copy.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                    {copy.pickPdf} →
                  </span>
                </div>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <RotateCw className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                REORDER · 90°
              </span>
            </div>

            {/* RIGHT CARD — Batch Capabilities Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.toolbarTitle}
                </span>
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: RotateCw, label: copy.rotateAllCw },
                  { icon: FlipHorizontal2, label: copy.reverseOrder },
                  { icon: Copy, label: copy.duplicate },
                  { icon: Trash2, label: `${copy.deleteOdd} / ${copy.deleteEven}` },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-2 text-xs font-medium text-[var(--pt-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>document-organized.pdf</span>
                <span>LOSSLESS PDF-LIB</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <FileText className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.pickPdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => void loadDemoPdf()}
              disabled={busy}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadDemo}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface)] px-4 py-2.5 text-xs font-medium text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — PDF Loaded Page Organizer */}
      {pdfBytes && (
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
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-[var(--pt-ink)]">{fileName}</span>
                  {renderingThumbs && <ToolBadge tone="neutral">{copy.renderingThumbs}</ToolBadge>}
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatBytes(pdfBytes.byteLength)} · {pages.length}p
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
                <span>{copy.pickPdf}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => void loadDemoPdf()}
                disabled={busy}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadDemo}</span>
              </ToolButton>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface)] px-4 py-3 text-xs font-medium text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="rounded-lg border border-[var(--pt-success)] bg-[var(--pt-surface)] px-4 py-3 text-xs font-medium text-[var(--pt-success)]">
              {statusMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statOriginal} value={initialPages.length} />
            <StatTile label={copy.statCurrent} value={pages.length} />
            <StatTile label={copy.statRotated} value={rotatedCount} />
            <StatTile label={copy.statSize} value={formatBytes(pdfBytes.byteLength)} />
          </div>

          <ToolPanel
            title={copy.toolbarTitle}
            eyebrow={copy.toolbarEyebrow}
            actions={
              <ToolButton
                variant="primary"
                onClick={() => void exportPdf()}
                disabled={busy || pages.length === 0}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{busy ? copy.exportingBtn : copy.exportBtn}</span>
              </ToolButton>
            }
          >
            <div className="flex flex-wrap gap-2">
              <ToolButton variant="secondary" size="sm" onClick={() => rotateAll(90)}>
                <RotateCw className="h-3.5 w-3.5" />
                <span>{copy.rotateAllCw}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={() => rotateAll(-90)}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.rotateAllCcw}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={reverseOrder}>
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span>{copy.reverseOrder}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => removeParity('odd')}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.deleteOdd}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => removeParity('even')}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.deleteEven}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={resetPages}>
                <Undo2 className="h-3.5 w-3.5" />
                <span>{copy.restoreAll}</span>
              </ToolButton>
            </div>
            <p className="mt-3 text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</p>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {pages.map((page, idx) => (
                <div
                  key={page.uid}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (dragOverIndex !== idx) setDragOverIndex(idx)
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === idx) setDragOverIndex(null)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (dragIndex !== null && dragIndex !== idx) {
                      movePage(dragIndex, idx)
                    }
                    setDragIndex(null)
                    setDragOverIndex(null)
                  }}
                  onDragEnd={() => {
                    setDragIndex(null)
                    setDragOverIndex(null)
                  }}
                  className={`group flex cursor-grab flex-col rounded-xl border p-2.5 transition-all active:cursor-grabbing ${
                    dragOverIndex === idx
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] ring-2 ring-[var(--pt-accent)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-1">
                    <ToolBadge tone="accent">{copy.pageLabel(idx + 1)}</ToolBadge>
                    <div className="flex items-center gap-1">
                      <ToolBadge tone="neutral">{copy.origBadge(page.originalNumber)}</ToolBadge>
                      {page.rotation !== 0 && (
                        <ToolBadge tone="accent2">{page.rotation}°</ToolBadge>
                      )}
                    </div>
                  </div>

                  <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-2">
                    {page.thumbUrl ? (
                      <img
                        src={page.thumbUrl}
                        alt={`Page ${page.originalNumber}`}
                        draggable={false}
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                        className="max-h-full max-w-full rounded shadow-sm transition-transform duration-200"
                      />
                    ) : (
                      <div
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                        className="flex h-28 w-20 flex-col items-center justify-center rounded border border-[var(--pt-border)] bg-white text-slate-700 shadow-sm transition-transform duration-200"
                      >
                        <FileText className="h-6 w-6 opacity-60" />
                        <span className="pt-mono mt-1 text-xs font-bold">P{page.originalNumber}</span>
                        <span className="pt-mono text-[0.75rem] opacity-60">
                          {page.widthPt}×{page.heightPt}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 grid grid-cols-6 gap-1">
                    <button
                      type="button"
                      title={copy.moveLeft}
                      disabled={idx === 0}
                      onClick={() => movePage(idx, idx - 1)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-35"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 hidden sm:block" />
                      <ArrowUp className="h-3.5 w-3.5 sm:hidden" />
                    </button>
                    <button
                      type="button"
                      title={copy.moveRight}
                      disabled={idx === pages.length - 1}
                      onClick={() => movePage(idx, idx + 1)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-35"
                    >
                      <ArrowRight className="h-3.5 w-3.5 hidden sm:block" />
                      <ArrowDown className="h-3.5 w-3.5 sm:hidden" />
                    </button>
                    <button
                      type="button"
                      title={copy.rotateLeft}
                      onClick={() => rotatePage(idx, -90)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={copy.rotateRight}
                      onClick={() => rotatePage(idx, 90)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={copy.duplicate}
                      onClick={() => duplicatePage(idx)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={copy.remove}
                      onClick={() => removePage(idx)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-danger)] transition hover:border-[var(--pt-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
