import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  FilePlus2,
  FileText,
  FlipHorizontal2,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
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
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { PdfPasswordGate } from '#/tools/pdf/PdfPasswordGate'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'
import { addTopLevelOutlines } from '#/tools/pdf/pdfOutlineUtils'
import {
  buildPdfZipArchive,
  formatPdfBytes,
  isPageCanvasBlank,
  loadPdfJsLib,
  stripPdfExt,
} from '#/tools/pdf/pdfSharedUtils'

interface SourceDoc {
  docId: string
  fileName: string
  bytes: Uint8Array
  pageCount: number
}

interface PageItem {
  uid: string
  sourceDocId: string | null // null => inserted blank page
  sourceFileName: string
  sourceIndex: number // 0-based index in sourceDoc (-1 for blank)
  originalNumber: number // 1-based original page label (0 for blank)
  rotation: number // 0 | 90 | 180 | 270
  thumbUrl: string | null
  widthPt: number
  heightPt: number
  isBlank: boolean
  detectedBlank: boolean
  /** When true, starts a new output PDF segment AFTER this page */
  splitAfter: boolean
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360
}

const MAX_HISTORY = 30

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    addMorePdfs: string
    loadDemo: string
    toolbarTitle: string
    toolbarEyebrow: string
    rotateAllCw: string
    rotateAllCcw: string
    reverseOrder: string
    addBlank: string
    removeBlanks: (n: number) => string
    deleteOdd: string
    deleteEven: string
    undo: string
    redo: string
    restoreAll: string
    exportBtn: string
    exportSplitBtn: (parts: number) => string
    exportingBtn: string
    statSources: string
    statCurrent: string
    statRotated: string
    statSegments: string
    pageLabel: (n: number) => string
    origBadge: (n: number) => string
    blankBadge: string
    detectedBlankBadge: string
    dragHint: string
    moveLeft: string
    moveRight: string
    rotateLeft: string
    rotateRight: string
    duplicate: string
    toggleSplit: string
    splitMarkerLabel: (part: number) => string
    remove: string
    doneMsg: (pages: number, size: string) => string
    doneSplitMsg: (parts: number, pages: number, size: string) => string
    errPdf: string
    errEmpty: string
    renderingThumbs: string
  }
> = {
  en: {
    dropTitle: 'Drop one or more PDFs to organize, mix, rotate, insert blanks, or split',
    dropSub: 'Multi-file visual storyboard: drag to reorder across PDFs, rotate 90°, remove blank pages, toggle split points, and undo/redo.',
    pickPdf: 'Choose PDF(s)',
    addMorePdfs: 'Add PDF',
    loadDemo: 'Load Demo PDF',
    toolbarTitle: 'Multi-Tool Page Workbench',
    toolbarEyebrow: 'MULTI-FILE REORDER · ROTATE · BLANK PAGES · SPLIT CUTS · UNDO/REDO',
    rotateAllCw: 'All +90°',
    rotateAllCcw: 'All -90°',
    reverseOrder: 'Reverse',
    addBlank: '+ Blank Page',
    removeBlanks: (n) => `Remove Blanks (${n})`,
    deleteOdd: 'Remove Odd',
    deleteEven: 'Remove Even',
    undo: 'Undo',
    redo: 'Redo',
    restoreAll: 'Reset',
    exportBtn: 'Export PDF',
    exportSplitBtn: (parts) => `Export ${parts} PDFs (.ZIP)`,
    exportingBtn: 'Building…',
    statSources: 'Source Files',
    statCurrent: 'Output Pages',
    statRotated: 'Rotated',
    statSegments: 'Output Files',
    pageLabel: (n) => `#${n}`,
    origBadge: (n) => `P${n}`,
    blankBadge: 'Blank',
    detectedBlankBadge: 'Blank?',
    dragHint: 'Drag thumbnails to reorder across files, click the scissors icon on any card to insert a split cut, or add more PDFs anytime.',
    moveLeft: 'Move earlier',
    moveRight: 'Move later',
    rotateLeft: 'Rotate -90°',
    rotateRight: 'Rotate +90°',
    duplicate: 'Duplicate page',
    toggleSplit: 'Toggle split cut after this page',
    splitMarkerLabel: (part) => `Split → File #${part}`,
    remove: 'Delete page',
    doneMsg: (pages, size) => `Exported ${pages}-page PDF (${size}).`,
    doneSplitMsg: (parts, pages, size) => `Exported ${parts} split PDFs (${pages} total pages, ${size} ZIP).`,
    errPdf: 'Could not read PDF. Please check that the file is valid.',
    errEmpty: 'At least one page is required to export.',
    renderingThumbs: 'Rendering thumbnails…',
  },
  'zh-CN': {
    dropTitle: '拖入一个或多个 PDF，可视化混排、旋转、插/删空白页与切分',
    dropSub: '多文件页面工作台：跨文件拖拽排序、单页/批量旋转、自动识别空白页、点选切分线与撤销/重做。',
    pickPdf: '选择 PDF 文件',
    addMorePdfs: '追加 PDF',
    loadDemo: '加载示例 PDF',
    toolbarTitle: 'Multi-Tool 页面工作台',
    toolbarEyebrow: '多文件混排 · 旋转 · 空白页检测 · 切分线 · 撤销/重做',
    rotateAllCw: '全部 +90°',
    rotateAllCcw: '全部 -90°',
    reverseOrder: '整本倒序',
    addBlank: '+ 空白页',
    removeBlanks: (n) => `剔除空白页 (${n})`,
    deleteOdd: '删奇数页',
    deleteEven: '删偶数页',
    undo: '撤销',
    redo: '重做',
    restoreAll: '重置',
    exportBtn: '导出 PDF',
    exportSplitBtn: (parts) => `切分导出 ${parts} 份 (.ZIP)`,
    exportingBtn: '正在生成…',
    statSources: '源文件数',
    statCurrent: '输出页数',
    statRotated: '已旋转页',
    statSegments: '输出份数',
    pageLabel: (n) => `第 ${n} 页`,
    origBadge: (n) => `原 P${n}`,
    blankBadge: '空白页',
    detectedBlankBadge: '疑似空白',
    dragHint: '可直接跨文件拖动卡片调序，点卡片上的剪刀图标设置切分点，或随时追加更多 PDF 混排。',
    moveLeft: '前移一页',
    moveRight: '后移一页',
    rotateLeft: '逆时针 90°',
    rotateRight: '顺时针 90°',
    duplicate: '复制此页',
    toggleSplit: '在此页后设置/取消切分线',
    splitMarkerLabel: (part) => `切分 → 第 ${part} 份`,
    remove: '删除此页',
    doneMsg: (pages, size) => `已导出 ${pages} 页 PDF（${size}）。`,
    doneSplitMsg: (parts, pages, size) => `已切分导出 ${parts} 份 PDF（共 ${pages} 页，${size} ZIP）。`,
    errPdf: '无法读取 PDF，请确认文件未损坏。',
    errEmpty: '至少保留 1 页才能导出。',
    renderingThumbs: '正在渲染缩略图…',
  },
  ja: {
    dropTitle: '複数の PDF をドロップして並び替え・回転・白紙挿入・分割',
    dropSub: 'マルチファイル対応ワークベンチ：ファイル間ドラッグ並び替え、90°回転、白紙検出削除、分割ライン、元に戻す/やり直し。',
    pickPdf: 'PDF を選択',
    addMorePdfs: 'PDF を追加',
    loadDemo: 'サンプル PDF 読込',
    toolbarTitle: 'マルチツール・ページ整理',
    toolbarEyebrow: '複数ファイル混在 · 回転 · 白紙検出 · 分割ライン · Undo/Redo',
    rotateAllCw: '全頁 +90°',
    rotateAllCcw: '全頁 -90°',
    reverseOrder: '逆順にする',
    addBlank: '+ 白紙ページ',
    removeBlanks: (n) => `白紙を削除 (${n})`,
    deleteOdd: '奇数頁削除',
    deleteEven: '偶数頁削除',
    undo: '元に戻す',
    redo: 'やり直し',
    restoreAll: 'リセット',
    exportBtn: 'PDF を書き出す',
    exportSplitBtn: (parts) => `${parts} 件に分割出力 (.ZIP)`,
    exportingBtn: '生成中…',
    statSources: '入力ファイル',
    statCurrent: '出力ページ',
    statRotated: '回転済み',
    statSegments: '出力ファイル数',
    pageLabel: (n) => `#${n}`,
    origBadge: (n) => `元 P${n}`,
    blankBadge: '白紙',
    detectedBlankBadge: '白紙候補',
    dragHint: 'サムネイルをドラッグして順序を変更し、ハサミボタンで分割位置を指定できます。PDF の追加も随時可能です。',
    moveLeft: '前へ移動',
    moveRight: '後ろへ移動',
    rotateLeft: '左へ 90°',
    rotateRight: '右へ 90°',
    duplicate: 'ページ複製',
    toggleSplit: 'このページの後ろで分割',
    splitMarkerLabel: (part) => `分割 → ファイル #${part}`,
    remove: 'ページ削除',
    doneMsg: (pages, size) => `${pages} ページの PDF（${size}）を書き出しました。`,
    doneSplitMsg: (parts, pages, size) => `${parts} 件の PDF（計 ${pages} ページ、${size} ZIP）を出力しました。`,
    errPdf: 'PDF を読み込めませんでした。有効な PDF かご確認ください。',
    errEmpty: '書き出すには最低 1 ページ必要です。',
    renderingThumbs: 'サムネイル描画中…',
  },
}

export function PdfPageOrganizerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const addInputRef = useRef<HTMLInputElement | null>(null)
  const uidCounter = useRef(1)
  const docCounter = useRef(1)
  const loadTokenRef = useRef(0)

  useEffect(() => {
    return () => {
      loadTokenRef.current += 1
    }
  }, [])

  const [sources, setSources] = useState<SourceDoc[]>([])
  const [initialPages, setInitialPages] = useState<PageItem[]>([])
  const [pages, setPages] = useState<PageItem[]>([])
  const [historyPast, setHistoryPast] = useState<PageItem[][]>([])
  const [historyFuture, setHistoryFuture] = useState<PageItem[][]>([])
  const [lockedPending, setLockedPending] = useState<{
    name: string
    bytes: Uint8Array
    append: boolean
  } | null>(null)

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
  const blankCount = useMemo(
    () => pages.filter((p) => p.isBlank || p.detectedBlank).length,
    [pages],
  )

  const segments = useMemo<PageItem[][]>(() => {
    if (pages.length === 0) return []
    const groups: PageItem[][] = []
    let current: PageItem[] = []
    for (let i = 0; i < pages.length; i++) {
      current.push(pages[i])
      if (pages[i].splitAfter && i < pages.length - 1) {
        groups.push(current)
        current = []
      }
    }
    if (current.length > 0) groups.push(current)
    return groups
  }, [pages])

  const nextUid = () => {
    uidCounter.current += 1
    return `pg-${uidCounter.current}`
  }

  const nextDocId = () => {
    docCounter.current += 1
    return `doc-${docCounter.current}`
  }

  const commitPages = (updater: (prev: PageItem[]) => PageItem[]) => {
    setPages((prev) => {
      const next = updater(prev)
      if (next === prev) return prev
      setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), prev])
      setHistoryFuture([])
      return next
    })
  }

  const handleUndo = () => {
    if (historyPast.length === 0) return
    const previous = historyPast[historyPast.length - 1]
    setHistoryPast((past) => past.slice(0, -1))
    setHistoryFuture((future) => [pages, ...future.slice(0, MAX_HISTORY - 1)])
    setPages(previous)
  }

  const handleRedo = () => {
    if (historyFuture.length === 0) return
    const next = historyFuture[0]
    setHistoryFuture((future) => future.slice(1))
    setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), pages])
    setPages(next)
  }

  const renderThumbsForSource = async (
    docId: string,
    bytes: Uint8Array,
    count: number,
    token: number,
  ) => {
    setRenderingThumbs(true)
    let destroyTask: (() => Promise<void>) | null = null
    try {
      const pdfjsLib = await loadPdfJsLib()
      if (token !== loadTokenRef.current) return
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) })
      destroyTask = () => loadingTask.destroy()
      const pdf = await loadingTask.promise
      if (token !== loadTokenRef.current) return

      const maxPreview = Math.min(count, 80)
      const thumbMap = new Map<number, { url: string; blank: boolean }>()

      for (let i = 1; i <= maxPreview; i++) {
        if (token !== loadTokenRef.current) break
        const pg = await pdf.getPage(i)
        if (token !== loadTokenRef.current) break
        const vp0 = pg.getViewport({ scale: 1 })
        const scale = Math.min(0.6, 200 / Math.max(1, vp0.width))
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
          const detectedBlank = isPageCanvasBlank(canvas)
          thumbMap.set(i - 1, {
            url: canvas.toDataURL('image/jpeg', 0.78),
            blank: detectedBlank,
          })
        }
        if (i % 4 === 0 || i === maxPreview) {
          if (token !== loadTokenRef.current) break
          const snap = new Map(thumbMap)
          const patch = (list: PageItem[]) =>
            list.map((item) => {
              if (item.sourceDocId !== docId) return item
              const hit = snap.get(item.sourceIndex)
              return hit
                ? { ...item, thumbUrl: hit.url, detectedBlank: hit.blank }
                : item
            })
          setPages((prev) => (token !== loadTokenRef.current ? prev : patch(prev)))
          setInitialPages((prev) => (token !== loadTokenRef.current ? prev : patch(prev)))
        }
      }
    } catch {
      // Keep placeholder cards if pdfjs fails
    } finally {
      if (destroyTask) await destroyTask().catch(() => {})
      if (token === loadTokenRef.current) setRenderingThumbs(false)
    }
  }

  const ingestBuffers = async (
    entries: Array<{ name: string; bytes: Uint8Array }>,
    append: boolean,
  ) => {
    const token = ++loadTokenRef.current
    setErrorMsg(null)
    setStatusMsg(null)
    setLockedPending(null)
    setBusy(true)

    const addedSources: SourceDoc[] = []
    const addedPages: PageItem[] = []

    try {
      const { PDFDocument } = await import('pdf-lib')
      for (const entry of entries) {
        let doc
        try {
          doc = await PDFDocument.load(entry.bytes, { ignoreEncryption: false })
        } catch (err) {
          const msg = err instanceof Error ? err.message : ''
          if (/encrypted/i.test(msg)) {
            setLockedPending({ name: entry.name, bytes: entry.bytes, append })
            setBusy(false)
            return
          }
          setErrorMsg(copy.errPdf)
          continue
        }
        if (token !== loadTokenRef.current) return
        const count = doc.getPageCount()
        if (count <= 0) continue

        const docId = nextDocId()
        addedSources.push({
          docId,
          fileName: entry.name,
          bytes: entry.bytes,
          pageCount: count,
        })

        for (let idx = 0; idx < count; idx++) {
          const { width, height } = doc.getPage(idx).getSize()
          addedPages.push({
            uid: nextUid(),
            sourceDocId: docId,
            sourceFileName: entry.name,
            sourceIndex: idx,
            originalNumber: idx + 1,
            rotation: 0,
            thumbUrl: null,
            widthPt: Math.round(width),
            heightPt: Math.round(height),
            isBlank: false,
            detectedBlank: false,
            splitAfter: false,
          })
        }
      }

      if (addedSources.length === 0) {
        setBusy(false)
        return
      }

      if (append) {
        setSources((prev) => [...prev, ...addedSources])
        setInitialPages((prev) => [...prev, ...addedPages])
        commitPages((prev) => [...prev, ...addedPages])
      } else {
        setSources(addedSources)
        setInitialPages(addedPages)
        setPages(addedPages)
        setHistoryPast([])
        setHistoryFuture([])
      }
    } finally {
      if (token === loadTokenRef.current) setBusy(false)
    }

    for (const src of addedSources) {
      if (token !== loadTokenRef.current) break
      await renderThumbsForSource(src.docId, src.bytes, src.pageCount, token)
    }
  }

  const handleFilesPick = async (files: FileList | File[], append: boolean) => {
    const pdfs = Array.from(files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    )
    if (pdfs.length === 0) return
    const buffers = await Promise.all(
      pdfs.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })),
    )
    await ingestBuffers(buffers, append)
  }

  const handleFilesPickRef = useRef(handleFilesPick)
  handleFilesPickRef.current = handleFilesPick

  useRelayedFiles('pdf-page-organizer', (files) => {
    const pdfs = files.filter(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (pdfs.length > 0) void handleFilesPickRef.current(pdfs, false)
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
        { title: 'Cover Page', sub: 'Q4 Product Architecture Proposal', accent: rgb(0.92, 0.2, 0.42), landscape: false, blank: false },
        { title: 'Executive Summary', sub: 'Key milestones, budgets & timeline overview', accent: rgb(0.14, 0.46, 0.84), landscape: false, blank: false },
        { title: 'System Diagram (Wide)', sub: 'Landscape figure — try rotating or moving this page', accent: rgb(0.47, 0.3, 0.86), landscape: true, blank: false },
        { title: '', sub: '', accent: rgb(1, 1, 1), landscape: false, blank: true },
        { title: 'Appendix: Raw Notes', sub: 'Draft scratchpad — try splitting or deleting', accent: rgb(0.82, 0.46, 0.1), landscape: false, blank: false },
        { title: 'Signature & Sign-off', sub: 'Final approval block & date fields', accent: rgb(0.18, 0.22, 0.3), landscape: false, blank: false },
      ]

      sections.forEach((sec, idx) => {
        const page = doc.addPage(sec.landscape ? [842, 595] : [595, 842])
        if (sec.blank) return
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
        for (let line = 0; line < 6; line++) {
          page.drawRectangle({
            x: 42,
            y: height - 190 - line * 36,
            width: Math.max(180, width - 120 - ((line * 67) % 140)),
            height: 12,
            color: rgb(0.91, 0.92, 0.94),
          })
        }
      })

      const bytes = await doc.save()
      await ingestBuffers([{ name: 'demo-architecture-6pages.pdf', bytes }], false)
    } catch {
      setErrorMsg(copy.errPdf)
      setBusy(false)
    }
  }

  const movePage = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return
    commitPages((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
  }

  const rotatePage = (idx: number, delta: number) => {
    commitPages((prev) =>
      prev.map((p, i) =>
        i === idx ? { ...p, rotation: normalizeDeg(p.rotation + delta) } : p,
      ),
    )
  }

  const duplicatePage = (idx: number) => {
    commitPages((prev) => {
      const item = prev[idx]
      if (!item) return prev
      const clone: PageItem = { ...item, uid: nextUid(), splitAfter: false }
      const next = [...prev]
      next.splice(idx + 1, 0, clone)
      return next
    })
  }

  const insertBlankPage = (afterIdx?: number) => {
    commitPages((prev) => {
      const refPage =
        afterIdx !== undefined && prev[afterIdx]
          ? prev[afterIdx]
          : prev[prev.length - 1]
      const blank: PageItem = {
        uid: nextUid(),
        sourceDocId: null,
        sourceFileName: 'Blank',
        sourceIndex: -1,
        originalNumber: 0,
        rotation: 0,
        thumbUrl: null,
        widthPt: refPage?.widthPt ?? 595,
        heightPt: refPage?.heightPt ?? 842,
        isBlank: true,
        detectedBlank: false,
        splitAfter: false,
      }
      const next = [...prev]
      if (afterIdx === undefined) next.push(blank)
      else next.splice(afterIdx + 1, 0, blank)
      return next
    })
  }

  const toggleSplitAfter = (idx: number) => {
    commitPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, splitAfter: !p.splitAfter } : p)),
    )
  }

  const removePage = (idx: number) => {
    commitPages((prev) => prev.filter((_, i) => i !== idx))
  }

  const removeBlankPages = () => {
    commitPages((prev) => prev.filter((p) => !p.isBlank && !p.detectedBlank))
  }

  const rotateAll = (delta: number) => {
    commitPages((prev) =>
      prev.map((p) => ({ ...p, rotation: normalizeDeg(p.rotation + delta) })),
    )
  }

  const reverseOrder = () => {
    commitPages((prev) => [...prev].reverse().map((p) => ({ ...p, splitAfter: false })))
  }

  const removeParity = (parity: 'odd' | 'even') => {
    commitPages((prev) =>
      prev.filter((_, i) => (parity === 'odd' ? (i + 1) % 2 === 0 : (i + 1) % 2 === 1)),
    )
  }

  const resetPages = () => {
    commitPages(() =>
      initialPages.map((p) => ({ ...p, rotation: 0, splitAfter: false, uid: nextUid() })),
    )
    setStatusMsg(null)
    setErrorMsg(null)
  }

  const buildPdfForPages = async (targetPages: PageItem[]): Promise<Uint8Array> => {
    const { PDFDocument, degrees } = await import('pdf-lib')
    const outDoc = await PDFDocument.create()
    const loadedDocs = new Map<string, Awaited<ReturnType<typeof PDFDocument.load>>>()

    for (const src of sources) {
      if (targetPages.some((p) => p.sourceDocId === src.docId)) {
        loadedDocs.set(src.docId, await PDFDocument.load(src.bytes))
      }
    }

    const outlineEntries: Array<{ title: string; pageIndex: number }> = []
    let lastDocId: string | null = null

    for (let i = 0; i < targetPages.length; i++) {
      const item = targetPages[i]
      if (item.isBlank || !item.sourceDocId) {
        outDoc.addPage([item.widthPt || 595.28, item.heightPt || 841.89])
        continue
      }
      const srcDoc = loadedDocs.get(item.sourceDocId)
      if (!srcDoc) continue
      if (sources.length > 1 && item.sourceDocId !== lastDocId) {
        outlineEntries.push({ title: stripPdfExt(item.sourceFileName), pageIndex: outDoc.getPageCount() })
        lastDocId = item.sourceDocId
      }
      const [copied] = await outDoc.copyPages(srcDoc, [item.sourceIndex])
      if (item.rotation !== 0) {
        const existing = copied.getRotation().angle
        copied.setRotation(degrees(normalizeDeg(existing + item.rotation)))
      }
      outDoc.addPage(copied)
    }

    if (outlineEntries.length > 1) {
      await addTopLevelOutlines(outDoc, outlineEntries)
    }
    return outDoc.save()
  }

  const exportPdf = async () => {
    if (sources.length === 0 || pages.length === 0) {
      setErrorMsg(copy.errEmpty)
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const baseName = stripPdfExt(sources[0].fileName)
      if (segments.length <= 1) {
        const outBytes = await buildPdfForPages(pages)
        const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
        downloadBlob(blob, `${baseName}-organized.pdf`)
        setStatusMsg(copy.doneMsg(pages.length, formatPdfBytes(outBytes.byteLength)))
      } else {
        const archiveFiles: Array<{ name: string; data: Uint8Array }> = []
        for (let i = 0; i < segments.length; i++) {
          const segBytes = await buildPdfForPages(segments[i])
          archiveFiles.push({
            name: `${baseName}-part-${String(i + 1).padStart(2, '0')}.pdf`,
            data: segBytes,
          })
        }
        const zip = buildPdfZipArchive(archiveFiles)
        downloadBlob(zip, `${baseName}-split-${segments.length}parts.zip`)
        setStatusMsg(copy.doneSplitMsg(segments.length, pages.length, formatPdfBytes(zip.size)))
      }
    } catch {
      setErrorMsg(copy.errPdf)
    } finally {
      setBusy(false)
    }
  }

  const primaryName = sources[0]?.fileName ?? 'document.pdf'
  const totalSourceBytes = sources.reduce((s, d) => s + d.bytes.byteLength, 0)

  // Compute segment index for visual split badges
  const segmentIndices = useMemo(() => {
    const out: number[] = []
    let seg = 1
    for (let i = 0; i < pages.length; i++) {
      out.push(seg)
      if (pages[i].splitAfter && i < pages.length - 1) seg += 1
    }
    return out
  }, [pages])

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
        if (e.dataTransfer.files.length > 0) {
          void handleFilesPick(e.dataTransfer.files, sources.length > 0)
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesPick(e.target.files, false)
          }
          e.currentTarget.value = ''
        }}
      />
      <input
        ref={addInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesPick(e.target.files, true)
          }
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
            {sources.length > 0 ? copy.addMorePdfs : copy.dropTitle}
          </div>
        </div>
      )}

      {lockedPending && (
        <div className="py-6 lg:my-auto">
          <PdfPasswordGate
            fileName={lockedPending.name}
            encryptedBytes={lockedPending.bytes}
            onUnlocked={(unlockedBytes) => {
              const { name, append } = lockedPending
              setLockedPending(null)
              void ingestBuffers([{ name, bytes: unlockedBytes }], append)
            }}
            onCancel={() => setLockedPending(null)}
          />
        </div>
      )}

      {/* STATE 1: EMPTY — PDF Multi-Tool Workbench Deck */}
      {!lockedPending && sources.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  MULTI-FILE WORKBENCH
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  MIX · SPLIT · BLANKS
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-3 gap-2.5">
                  {[
                    { out: '#1', orig: 'A·P1', rot: 0, accent: false },
                    { out: '#2', orig: 'B·P1', rot: 90, accent: true },
                    { out: '#3', orig: '✂ CUT', rot: 0, accent: false },
                  ].map((card) => (
                    <div
                      key={card.out}
                      className={`flex flex-col justify-between rounded border p-2 ${
                        card.accent
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between pt-mono text-[0.75rem] font-bold">
                        <span className="text-[var(--pt-accent)]">{card.out}</span>
                        <span className="text-[var(--pt-ink-muted)]">{card.orig}</span>
                      </div>
                      <div className="my-auto flex items-center justify-center py-2">
                        <div
                          className="h-10 w-8 rounded-sm border border-[var(--pt-border-strong)] bg-white shadow-xs"
                          style={{ transform: `rotate(${card.rot}deg)` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        <span>{card.rot ? `${card.rot}°` : '0°'}</span>
                        <span>⇄</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{copy.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                    {copy.pickPdf} →
                  </span>
                </div>
              </div>
            </button>

            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <RotateCw className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                MULTI-TOOL
              </span>
            </div>

            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.toolbarTitle}
                </span>
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: FilePlus2, label: copy.addMorePdfs },
                  { icon: Plus, label: copy.addBlank },
                  { icon: Scissors, label: copy.toggleSplit },
                  { icon: Undo2, label: `${copy.undo} / ${copy.redo}` },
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

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>PDF / ZIP</span>
                <span>UNDO · REDO</span>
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

      {/* STATE 2: ACTIVE — Multi-Tool Page Workbench */}
      {!lockedPending && sources.length > 0 && (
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
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-bold text-[var(--pt-ink)]">
                    {sources.length === 1
                      ? primaryName
                      : `${primaryName} + ${sources.length - 1}`}
                  </span>
                  {renderingThumbs && <ToolBadge tone="neutral">{copy.renderingThumbs}</ToolBadge>}
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatPdfBytes(totalSourceBytes)} · {pages.length}p
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => addInputRef.current?.click()}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>{copy.addMorePdfs}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.pickPdf}</span>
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
            <StatTile label={copy.statSources} value={sources.length} />
            <StatTile label={copy.statCurrent} value={pages.length} />
            <StatTile label={copy.statRotated} value={rotatedCount} />
            <StatTile label={copy.statSegments} value={Math.max(1, segments.length)} />
          </div>

          <ToolPanel
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handleUndo}
                  disabled={historyPast.length === 0}
                  title={copy.undo}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.undo}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handleRedo}
                  disabled={historyFuture.length === 0}
                  title={copy.redo}
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.redo}</span>
                </ToolButton>
                <ToolButton
                  variant="primary"
                  onClick={() => void exportPdf()}
                  disabled={busy || pages.length === 0}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {busy
                      ? copy.exportingBtn
                      : segments.length > 1
                        ? copy.exportSplitBtn(segments.length)
                        : copy.exportBtn}
                  </span>
                </ToolButton>
              </div>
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
              <ToolButton variant="secondary" size="sm" onClick={() => insertBlankPage()}>
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addBlank}</span>
              </ToolButton>
              {blankCount > 0 && (
                <ToolButton variant="secondary" size="sm" onClick={removeBlankPages}>
                  <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                  <span>{copy.removeBlanks(blankCount)}</span>
                </ToolButton>
              )}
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
                    if (e.dataTransfer.types.includes('Files')) return
                    e.preventDefault()
                    if (dragOverIndex !== idx) setDragOverIndex(idx)
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === idx) setDragOverIndex(null)
                  }}
                  onDrop={(e) => {
                    if (e.dataTransfer.types.includes('Files')) return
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
                  className={`group relative flex cursor-grab flex-col rounded-xl border p-2.5 transition-all active:cursor-grabbing ${
                    dragOverIndex === idx
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] ring-2 ring-[var(--pt-accent)]'
                      : page.splitAfter && idx < pages.length - 1
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <ToolBadge tone="accent">{copy.pageLabel(idx + 1)}</ToolBadge>
                      {segments.length > 1 && (
                        <ToolBadge tone="accent2">F{segmentIndices[idx]}</ToolBadge>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {page.isBlank ? (
                        <ToolBadge tone="neutral">{copy.blankBadge}</ToolBadge>
                      ) : page.detectedBlank ? (
                        <ToolBadge tone="neutral">{copy.detectedBlankBadge}</ToolBadge>
                      ) : (
                        <ToolBadge tone="neutral">{copy.origBadge(page.originalNumber)}</ToolBadge>
                      )}
                      {page.rotation !== 0 && (
                        <ToolBadge tone="accent2">{page.rotation}°</ToolBadge>
                      )}
                    </div>
                  </div>

                  <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-2">
                    {page.isBlank ? (
                      <div className="flex h-28 w-20 flex-col items-center justify-center rounded border border-dashed border-[var(--pt-border-strong)] bg-white text-slate-500">
                        <Plus className="h-5 w-5 opacity-40" />
                        <span className="pt-mono mt-1 text-[0.75rem] font-semibold">
                          {copy.blankBadge}
                        </span>
                      </div>
                    ) : page.thumbUrl ? (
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
                        <span className="pt-mono mt-1 text-xs font-bold">
                          P{page.originalNumber}
                        </span>
                        <span className="pt-mono text-[0.75rem] opacity-60">
                          {page.widthPt}×{page.heightPt}
                        </span>
                      </div>
                    )}
                  </div>

                  {sources.length > 1 && !page.isBlank && (
                    <div className="mt-1.5 truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {page.sourceFileName}
                    </div>
                  )}

                  {page.splitAfter && idx < pages.length - 1 && (
                    <div className="mt-1.5 flex items-center justify-center gap-1 rounded-md bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]">
                      <Scissors className="h-3 w-3" />
                      <span>{copy.splitMarkerLabel(segmentIndices[idx] + 1)}</span>
                    </div>
                  )}

                  <div className="mt-2 grid grid-cols-7 gap-1">
                    <button
                      type="button"
                      title={copy.moveLeft}
                      disabled={idx === 0}
                      onClick={() => movePage(idx, idx - 1)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-35"
                    >
                      <ArrowLeft className="hidden h-3 w-3 sm:block" />
                      <ArrowUp className="h-3 w-3 sm:hidden" />
                    </button>
                    <button
                      type="button"
                      title={copy.moveRight}
                      disabled={idx === pages.length - 1}
                      onClick={() => movePage(idx, idx + 1)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-35"
                    >
                      <ArrowRight className="hidden h-3 w-3 sm:block" />
                      <ArrowDown className="h-3 w-3 sm:hidden" />
                    </button>
                    <button
                      type="button"
                      title={copy.rotateLeft}
                      onClick={() => rotatePage(idx, -90)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={copy.rotateRight}
                      onClick={() => rotatePage(idx, 90)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={copy.duplicate}
                      onClick={() => duplicatePage(idx)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-ink)] transition hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={copy.toggleSplit}
                      disabled={idx === pages.length - 1}
                      onClick={() => toggleSplitAfter(idx)}
                      className={`flex items-center justify-center rounded-md border py-1.5 transition disabled:opacity-35 ${
                        page.splitAfter
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                      }`}
                    >
                      <Scissors className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={copy.remove}
                      onClick={() => removePage(idx)}
                      className="flex items-center justify-center rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] py-1.5 text-[var(--pt-danger)] transition hover:border-[var(--pt-danger)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>

          <PdfRelayBar
            currentToolId="pdf-page-organizer"
            getPdfFile={async () => {
              if (pages.length === 0) return null
              const out = await buildPdfForPages(pages)
              return createPdfFileFromBytes(out, `${stripPdfExt(primaryName)}-organized.pdf`)
            }}
          />
        </>
      )}
    </div>
  )
}
