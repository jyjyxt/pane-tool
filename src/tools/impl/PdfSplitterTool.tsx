import {
  CheckSquare,
  Download,
  FileArchive,
  FileText,
  Scissors,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'
import { extractTopLevelOutlines, type PdfOutlineEntry } from '#/tools/pdf/pdfOutlineUtils'
import {
  buildPdfZipArchive,
  formatPdfBytes,
  loadPdfJsLib,
  stripPdfExt,
} from '#/tools/pdf/pdfSharedUtils'

type SplitMode = 'extract' | 'every-n' | 'burst' | 'by-size' | 'by-bookmarks'

interface PageThumb {
  pageNumber: number // 1-based
  thumbUrl: string | null
  width: number
  height: number
}

function parseRangeToSet(expr: string, maxPages: number): Set<number> {
  const out = new Set<number>()
  const tokens = expr
    .trim()
    .toLowerCase()
    .replace(/\s*-\s*/g, '-')
    .split(/[,，\s]+/)
    .filter(Boolean)
  for (const tok of tokens) {
    if (tok === 'all') {
      for (let p = 1; p <= maxPages; p++) out.add(p)
    } else if (tok === 'odd') {
      for (let p = 1; p <= maxPages; p += 2) out.add(p)
    } else if (tok === 'even') {
      for (let p = 2; p <= maxPages; p += 2) out.add(p)
    } else if (tok.includes('-')) {
      const parts = tok.split('-')
      if (parts.length !== 2) continue
      const [aStr, bStr] = parts
      if (aStr === '' && bStr === '') continue
      const a = aStr === '' ? 1 : /^\d+$/.test(aStr) ? Number.parseInt(aStr, 10) : Number.NaN
      const b =
        bStr === '' || bStr === 'end'
          ? maxPages
          : /^\d+$/.test(bStr)
            ? Number.parseInt(bStr, 10)
            : Number.NaN
      if (Number.isFinite(a) && Number.isFinite(b)) {
        const lo = Math.max(1, Math.min(a, b))
        const hi = Math.min(maxPages, Math.max(a, b))
        for (let p = lo; p <= hi; p++) out.add(p)
      }
    } else {
      const n = tok === 'end' ? maxPages : /^\d+$/.test(tok) ? Number.parseInt(tok, 10) : Number.NaN
      if (Number.isFinite(n) && n >= 1 && n <= maxPages) out.add(n)
    }
  }
  return out
}

async function generateDemoPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)

  const chapters = [
    { title: 'Cover & Executive Summary', color: [0.96, 0.2, 0.44] as [number, number, number] },
    { title: 'Chapter 1: Product Vision', color: [0.52, 0.34, 0.92] as [number, number, number] },
    { title: 'Chapter 2: Technical Specs', color: [0.06, 0.66, 0.8] as [number, number, number] },
    { title: 'Chapter 3: Security Audit', color: [0.15, 0.64, 0.42] as [number, number, number] },
    { title: 'Chapter 4: Financial Plan', color: [0.85, 0.52, 0.08] as [number, number, number] },
    { title: 'Appendix & Sign-Off', color: [0.28, 0.33, 0.41] as [number, number, number] },
  ]

  chapters.forEach((ch, idx) => {
    const page = doc.addPage([595.28, 841.89])
    const { width, height } = page.getSize()
    page.drawRectangle({
      x: 0,
      y: height - 120,
      width,
      height: 120,
      color: rgb(ch.color[0], ch.color[1], ch.color[2]),
    })
    page.drawText(`PAGE ${idx + 1}`, {
      x: 48,
      y: height - 52,
      size: 14,
      font: bold,
      color: rgb(1, 1, 1),
    })
    page.drawText(ch.title, {
      x: 48,
      y: height - 86,
      size: 24,
      font: bold,
      color: rgb(1, 1, 1),
    })
    page.drawText(
      `Sample page ${idx + 1} of ${chapters.length}. Click thumbnails to pick pages to extract, or split every N pages into a local ZIP archive.`,
      {
        x: 48,
        y: height - 180,
        size: 13,
        font: reg,
        color: rgb(0.2, 0.22, 0.28),
        maxWidth: width - 96,
        lineHeight: 20,
      },
    )
  })

  return doc.save()
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    modeTitle: string
    modeEyebrow: string
    modeExtract: string
    modeEveryN: string
    modeBurst: string
    modeBySize: string
    modeByBookmarks: string
    everyNLabel: string
    maxSizeMbLabel: string
    noBookmarksHint: string
    bookmarksFoundHint: (n: number) => string
    rangeLabel: string
    rangePlaceholder: string
    applyRange: string
    selectAll: string
    selectNone: string
    selectOdd: string
    selectEven: string
    invertSel: string
    gridTitle: string
    gridEyebrow: string
    statPages: string
    statSelected: string
    statOutputFiles: string
    statSourceSize: string
    actionExtract: string
    actionSplitZip: string
    processing: string
    pageLabel: (n: number) => string
    selectedBadge: string
    outputPreviewLabel: string
    doneMsg: (files: number, pages: number) => string
    errorLoad: string
    renderingNote: (done: number, total: number) => string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF file here to split or extract pages',
    dropSub: 'Visual thumbnail grid powered by pdf-lib & PDF.js with instant PDF or ZIP download',
    pickPdf: 'Choose PDF File',
    loadDemo: 'Load 6-Page Sample PDF',
    modeTitle: 'Split & Extraction Mode',
    modeEyebrow: 'EXTRACT · FIXED CHUNKS · BURST ALL',
    modeExtract: 'Extract Selected → 1 PDF',
    modeEveryN: 'Split Every N Pages → ZIP',
    modeBurst: 'Burst All Pages → ZIP',
    modeBySize: 'Split by Max Size (MB) → ZIP',
    modeByBookmarks: 'Split by Bookmarks (TOC) → ZIP',
    everyNLabel: 'Pages per Output PDF',
    maxSizeMbLabel: 'Max Size per File (MB)',
    noBookmarksHint: 'No top-level bookmarks detected in this PDF.',
    bookmarksFoundHint: (n) => `Detected ${n} top-level bookmark chapter(s).`,
    rangeLabel: 'Quick Range Selector',
    rangePlaceholder: 'e.g. 1-3, 5, 6',
    applyRange: 'Apply Range',
    selectAll: 'All',
    selectNone: 'Clear',
    selectOdd: 'Odd',
    selectEven: 'Even',
    invertSel: 'Invert',
    gridTitle: 'Page Thumbnails Grid',
    gridEyebrow: 'CLICK ANY PAGE TO TOGGLE SELECTION',
    statPages: 'Total Pages',
    statSelected: 'Selected Pages',
    statOutputFiles: 'Output Files',
    statSourceSize: 'Source Size',
    actionExtract: 'Extract Selected Pages (.PDF)',
    actionSplitZip: 'Split & Download Archive (.ZIP)',
    processing: 'Splitting PDF…',
    pageLabel: (n) => `Page ${n}`,
    selectedBadge: 'Selected',
    outputPreviewLabel: 'Planned Output Files',
    doneMsg: (files, pages) => `Created ${files} PDF file(s) covering ${pages} page(s). Download started.`,
    errorLoad: 'Failed to read PDF. Make sure it is a valid, unencrypted PDF document.',
    renderingNote: (d, t) => `Rendering thumbnails (${d}/${t})…`,
  },
  'zh-CN': {
    dropTitle: '拖入 PDF 文件，可视化拆分与提取页面',
    dropSub: '基于 pdf-lib 与 PDF.js 生成逐页缩略图，支持按勾选提取或每 N 页打包 ZIP 导出',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载 6 页示例 PDF',
    modeTitle: '拆分与提取模式',
    modeEyebrow: '自由提取 · 每 N 页切分 · 逐页拆散',
    modeExtract: '提取勾选页面 → 单个 PDF',
    modeEveryN: '按每 N 页拆分 → ZIP 打包',
    modeBurst: '每页拆为独立 PDF → ZIP',
    modeBySize: '按单文件体积上限 (MB) 拆分 → ZIP',
    modeByBookmarks: '按目录书签章节拆分 → ZIP',
    everyNLabel: '每份 PDF 包含页数',
    maxSizeMbLabel: '单份最大体积 (MB)',
    noBookmarksHint: '此 PDF 未检测到一级目录书签。',
    bookmarksFoundHint: (n) => `已检测到 ${n} 个一级书签章节。`,
    rangeLabel: '快捷页码表达式勾选',
    rangePlaceholder: '例如：1-3, 5, 6',
    applyRange: '应用勾选',
    selectAll: '全选',
    selectNone: '清空',
    selectOdd: '奇数页',
    selectEven: '偶数页',
    invertSel: '反选',
    gridTitle: '可视化逐页缩略图网格',
    gridEyebrow: '点击任意页面缩略图即可勾选或取消',
    statPages: '文档总页数',
    statSelected: '当前已选页',
    statOutputFiles: '输出文件数',
    statSourceSize: '源文件体积',
    actionExtract: '提取所选页面 (.PDF)',
    actionSplitZip: '拆分并打包下载 (.ZIP)',
    processing: '正在拆分处理…',
    pageLabel: (n) => `第 ${n} 页`,
    selectedBadge: '已选',
    outputPreviewLabel: '预计生成文件清单',
    doneMsg: (files, pages) => `已完成拆分：共生成 ${files} 个 PDF 文件（${pages} 页），已触发下载。`,
    errorLoad: '无法解析此 PDF，请确认文件完整且未受密码加密。',
    renderingNote: (d, t) => `正在渲染缩略图 (${d}/${t})…`,
  },
  ja: {
    dropTitle: 'PDF をドロップして分割・ページ抽出',
    dropSub: 'pdf-lib と PDF.js によるサムネイル一覧から直感的に選択し、PDF / ZIP で保存できます',
    pickPdf: 'PDF を選択',
    loadDemo: '6頁サンプル PDF を読込',
    modeTitle: '分割・抽出モード',
    modeEyebrow: '選択抽出・Nページ分割・全ページ個別化',
    modeExtract: '選択ページを1つの PDF へ抽出',
    modeEveryN: 'N ページごとに分割 → ZIP',
    modeBurst: '全ページを個別 PDF 化 → ZIP',
    modeBySize: '最大ファイル容量 (MB) で分割 → ZIP',
    modeByBookmarks: 'しおり（目次）単位で分割 → ZIP',
    everyNLabel: '1ファイルあたりのページ数',
    maxSizeMbLabel: '1ファイルあたりの上限 (MB)',
    noBookmarksHint: 'この PDF にはトップレベルのしおりが見つかりませんでした。',
    bookmarksFoundHint: (n) => `${n} 件のしおり章を検出しました。`,
    rangeLabel: '範囲指定で選択',
    rangePlaceholder: '例: 1-3, 5, 6',
    applyRange: '選択を適用',
    selectAll: '全選択',
    selectNone: '解除',
    selectOdd: '奇数',
    selectEven: '偶数',
    invertSel: '反転',
    gridTitle: 'ページサムネイル一覧',
    gridEyebrow: 'ページをクリックして抽出対象を切り替え',
    statPages: '総ページ数',
    statSelected: '選択中',
    statOutputFiles: '出力ファイル数',
    statSourceSize: '元サイズ',
    actionExtract: '選択ページを抽出 (.PDF)',
    actionSplitZip: '分割して ZIP ダウンロード',
    processing: 'PDF を分割中…',
    pageLabel: (n) => `${n} ページ`,
    selectedBadge: '選択済',
    outputPreviewLabel: '出力ファイル予定',
    doneMsg: (files, pages) => `${files} 件の PDF（計 ${pages} ページ）を生成しました。`,
    errorLoad: 'PDF の読み込みに失敗しました。有効な PDF か確認してください。',
    renderingNote: (d, t) => `サムネイル描画中 (${d}/${t})…`,
  },
}

export function PdfSplitterTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [fileName, setFileName] = useState<string>('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [thumbs, setThumbs] = useState<PageThumb[]>([])
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set())
  const [mode, setMode] = useState<SplitMode>('extract')
  const [everyNText, setEveryNText] = useState<string>('2')
  const [maxSizeMbText, setMaxSizeMbText] = useState<string>('5')
  const [outlines, setOutlines] = useState<PdfOutlineEntry[]>([])
  const [rangeExpr, setRangeExpr] = useState<string>('1-3')
  const [dragging, setDragging] = useState<boolean>(false)
  const dragDepthRef = useRef(0)
  const [busy, setBusy] = useState<boolean>(false)
  const [renderProgress, setRenderProgress] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const parsedEveryN = Number.parseInt(everyNText, 10)
  const everyN = Number.isFinite(parsedEveryN) && parsedEveryN >= 1 ? parsedEveryN : 1
  const parsedMaxMb = Number.parseFloat(maxSizeMbText)
  const maxSizeMb = Number.isFinite(parsedMaxMb) && parsedMaxMb >= 0.2 ? Math.min(500, parsedMaxMb) : 5

  const totalPages = thumbs.length

  const loadPdfBuffer = async (name: string, bytes: Uint8Array) => {
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
      const count = doc.getPageCount()
      if (count <= 0) {
        setErrorMsg(copy.errorLoad)
        return
      }

      setFileName(name)
      setPdfBytes(bytes)
      const initialThumbs: PageThumb[] = Array.from({ length: count }, (_, i) => {
        const sz = doc.getPage(i).getSize()
        return {
          pageNumber: i + 1,
          thumbUrl: null,
          width: Math.round(sz.width),
          height: Math.round(sz.height),
        }
      })
      setThumbs(initialThumbs)
      setSelectedPages(new Set(Array.from({ length: count }, (_, i) => i + 1)))
      setOutlines([])

      // Extract outlines + render thumbnails progressively (cap at 60 pages for snappy browser memory)
      try {
        const extractedOutlines = await extractTopLevelOutlines(bytes).catch(() => [])
        setOutlines(extractedOutlines)

        const pdfjsLib = await loadPdfJsLib()
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) })
        const pdf = await loadingTask.promise
        const renderLimit = Math.min(count, 60)
        for (let p = 1; p <= renderLimit; p++) {
          setRenderProgress(copy.renderingNote(p, renderLimit))
          const page = await pdf.getPage(p)
          const rawVp = page.getViewport({ scale: 1 })
          const scale = Math.min(0.65, 160 / Math.max(1, rawVp.width))
          const vp = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(vp.width))
          canvas.height = Math.max(1, Math.round(vp.height))
          const ctx = canvas.getContext('2d')
          if (!ctx) continue
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise
          const url = canvas.toDataURL('image/jpeg', 0.8)
          setThumbs((prev) =>
            prev.map((item) => (item.pageNumber === p ? { ...item, thumbUrl: url } : item)),
          )
        }
        await loadingTask.destroy()
      } catch {
        // Keep placeholder cards if pdfjs fails
      } finally {
        setRenderProgress(null)
      }
    } catch {
      setErrorMsg(copy.errorLoad)
    } finally {
      setBusy(false)
    }
  }

  const plannedGroups = useMemo<Array<{ label: string; pages: number[] }>>(() => {
    if (totalPages === 0) return []
    const base = stripPdfExt(fileName)

    if (mode === 'extract') {
      const sorted = Array.from(selectedPages).sort((a, b) => a - b)
      if (sorted.length === 0) return []
      return [{ label: `${base}-extracted.pdf`, pages: sorted }]
    }

    if (mode === 'burst') {
      return Array.from({ length: totalPages }, (_, i) => ({
        label: `${base}-page-${String(i + 1).padStart(2, '0')}.pdf`,
        pages: [i + 1],
      }))
    }

    if (mode === 'by-size') {
      const totalBytes = pdfBytes?.byteLength ?? 0
      const targetBytes = maxSizeMb * 1024 * 1024
      const avgPerPage = Math.max(1, totalBytes / Math.max(1, totalPages))
      const estPagesPerChunk = Math.max(1, Math.floor((targetBytes * 0.92) / avgPerPage))
      const groups: Array<{ label: string; pages: number[] }> = []
      for (let start = 1; start <= totalPages; start += estPagesPerChunk) {
        const end = Math.min(totalPages, start + estPagesPerChunk - 1)
        const pages: number[] = []
        for (let p = start; p <= end; p++) pages.push(p)
        groups.push({ label: `${base}-part-${String(groups.length + 1).padStart(2, '0')}.pdf`, pages })
      }
      return groups
    }

    if (mode === 'by-bookmarks') {
      if (outlines.length === 0) return []
      const sorted = [...outlines]
        .filter((o) => o.pageIndex >= 0 && o.pageIndex < totalPages)
        .sort((a, b) => a.pageIndex - b.pageIndex)
      const deduped: PdfOutlineEntry[] = []
      for (const item of sorted) {
        if (deduped.length === 0 || deduped[deduped.length - 1].pageIndex !== item.pageIndex) {
          deduped.push(item)
        }
      }
      const groups: Array<{ label: string; pages: number[] }> = []
      if (deduped.length > 0 && deduped[0].pageIndex > 0) {
        const coverPages: number[] = []
        for (let p = 1; p <= deduped[0].pageIndex; p++) coverPages.push(p)
        groups.push({ label: `00-front-matter.pdf`, pages: coverPages })
      }
      for (let i = 0; i < deduped.length; i++) {
        const start1 = deduped[i].pageIndex + 1
        const end1 = i + 1 < deduped.length ? deduped[i + 1].pageIndex : totalPages
        const pages: number[] = []
        for (let p = start1; p <= end1; p++) pages.push(p)
        const safeTitle = deduped[i].title
          .replace(/[<>:"/\\|?*]+/g, '')
          .replace(/\s+/g, '-')
          .slice(0, 48) || `chapter-${i + 1}`
        groups.push({
          label: `${String(i + 1).padStart(2, '0')}-${safeTitle}.pdf`,
          pages,
        })
      }
      return groups
    }

    const step = Number.isFinite(everyN) ? Math.max(1, Math.floor(everyN)) : 1
    const groups: Array<{ label: string; pages: number[] }> = []
    for (let start = 1; start <= totalPages; start += step) {
      const end = Math.min(totalPages, start + step - 1)
      const pages: number[] = []
      for (let p = start; p <= end; p++) pages.push(p)
      groups.push({
        label: `${base}-p${start}-${end}.pdf`,
        pages,
      })
    }
    return groups
  }, [totalPages, fileName, mode, selectedPages, everyN, maxSizeMb, pdfBytes, outlines])

  const handleRunSplit = async () => {
    if (!pdfBytes || plannedGroups.length === 0) return
    setBusy(true)
    setStatusMsg(null)
    setErrorMsg(null)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
      const base = stripPdfExt(fileName)

      if (mode === 'by-size') {
        // Exact greedy packing against real serialized PDF byte sizes
        const limitBytes = Math.max(128 * 1024, Math.round(maxSizeMb * 1024 * 1024))
        const archiveFiles: Array<{ name: string; data: Uint8Array }> = []
        let chunkIndices: number[] = []
        let lastValidBytes: Uint8Array | null = null

        const flushChunk = async () => {
          if (chunkIndices.length === 0) return
          let bytes = lastValidBytes
          if (!bytes) {
            const out = await PDFDocument.create()
            const copied = await out.copyPages(srcDoc, chunkIndices)
            copied.forEach((pg) => out.addPage(pg))
            bytes = await out.save()
          }
          archiveFiles.push({
            name: `${base}-part-${String(archiveFiles.length + 1).padStart(2, '0')}.pdf`,
            data: bytes,
          })
          chunkIndices = []
          lastValidBytes = null
        }

        for (let idx = 0; idx < totalPages; idx++) {
          const candidate = [...chunkIndices, idx]
          const testDoc = await PDFDocument.create()
          const copied = await testDoc.copyPages(srcDoc, candidate)
          copied.forEach((pg) => testDoc.addPage(pg))
          const candidateBytes = await testDoc.save()
          if (candidateBytes.byteLength > limitBytes && chunkIndices.length > 0) {
            await flushChunk()
            chunkIndices = [idx]
            const singleDoc = await PDFDocument.create()
            const [singlePg] = await singleDoc.copyPages(srcDoc, [idx])
            singleDoc.addPage(singlePg)
            lastValidBytes = await singleDoc.save()
          } else {
            chunkIndices = candidate
            lastValidBytes = candidateBytes
          }
        }
        await flushChunk()

        if (archiveFiles.length === 1) {
          downloadBlob(
            new Blob([new Uint8Array(archiveFiles[0].data)], { type: 'application/pdf' }),
            archiveFiles[0].name,
          )
        } else {
          const zip = buildPdfZipArchive(archiveFiles)
          downloadBlob(zip, `${base}-max-${maxSizeMb}MB-${archiveFiles.length}files.zip`)
        }
        setStatusMsg(copy.doneMsg(archiveFiles.length, totalPages))
      } else if (plannedGroups.length === 1) {
        const g = plannedGroups[0]
        const out = await PDFDocument.create()
        const copied = await out.copyPages(
          srcDoc,
          g.pages.map((p) => p - 1),
        )
        copied.forEach((pg) => out.addPage(pg))
        const bytes = await out.save()
        downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), g.label)
        setStatusMsg(copy.doneMsg(1, g.pages.length))
      } else {
        const archiveFiles: Array<{ name: string; data: Uint8Array }> = []
        let totalOutPages = 0
        for (const g of plannedGroups) {
          const out = await PDFDocument.create()
          const copied = await out.copyPages(
            srcDoc,
            g.pages.map((p) => p - 1),
          )
          copied.forEach((pg) => out.addPage(pg))
          const bytes = await out.save()
          archiveFiles.push({ name: g.label, data: bytes })
          totalOutPages += g.pages.length
        }
        const zip = buildPdfZipArchive(archiveFiles)
        downloadBlob(zip, `${base}-split-${archiveFiles.length}files.zip`)
        setStatusMsg(copy.doneMsg(archiveFiles.length, totalOutPages))
      }
    } catch {
      setErrorMsg(copy.errorLoad)
    } finally {
      setBusy(false)
    }
  }

  const togglePage = (p: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev)
      if (next.has(p)) next.delete(p)
      else next.add(p)
      return next
    })
  }

  useRelayedFiles('pdf-splitter', (files) => {
    const file = files.find(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    )
    if (file) {
      void file.arrayBuffer().then((buf) => loadPdfBuffer(file.name, new Uint8Array(buf)))
    }
  })

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pdf"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDragging(false)
        const file = e.dataTransfer.files[0]
        if (file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))) {
          void file.arrayBuffer().then((buf) => loadPdfBuffer(file.name, new Uint8Array(buf)))
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) {
            void f.arrayBuffer().then((buf) => loadPdfBuffer(f.name, new Uint8Array(buf)))
          }
          e.target.value = ''
        }}
      />

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Scissors className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — PDF Split Deck
         ═══════════════════════════════════════════════════════════════ */}
      {!pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          {/* Desktop Dual-Card Split Stage */}
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Page Split Diagram */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md cursor-pointer"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  VISUAL PAGE SPLITTER
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {mode === 'extract'
                    ? '1 PDF'
                    : mode === 'burst'
                      ? '1 PAGE / PDF'
                      : `${everyN}P / PDF`}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* 6 miniature pages reacting live to mode */}
                <div className="grid flex-1 grid-cols-6 items-center gap-2">
                  {[1, 2, 3, 4, 5, 6].map((p) => {
                    const isPicked =
                      mode !== 'extract' || p === 1 || p === 2 || p === 3 || p === 5
                    const groupIdx =
                      mode === 'every-n'
                        ? Math.floor((p - 1) / Math.max(1, everyN))
                        : mode === 'burst'
                          ? p - 1
                          : 0
                    const showCutBefore =
                      p > 1 &&
                      ((mode === 'burst') ||
                        (mode === 'every-n' && (p - 1) % Math.max(1, everyN) === 0))

                    return (
                      <div key={p} className="relative flex flex-col items-center gap-1">
                        {showCutBefore && (
                          <span
                            aria-hidden="true"
                            className="absolute -left-1.5 inset-y-0 border-l-2 border-dashed border-[var(--pt-accent)]"
                          />
                        )}
                        <div
                          className={`flex aspect-[3/4] w-full flex-col justify-between rounded border p-1.5 transition-all ${
                            isPicked
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface)] shadow-sm'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface)]/50 opacity-45'
                          }`}
                        >
                          <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                            P{p}
                          </span>
                          <div className="space-y-1">
                            <div className="h-1 w-full rounded-sm bg-[var(--pt-border-strong)]" />
                            <div className="h-1 w-3/4 rounded-sm bg-[var(--pt-border)]" />
                          </div>
                          {mode !== 'extract' && (
                            <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]">
                              #{groupIdx + 1}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                <Scissors className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {mode === 'extract' ? '→ .PDF' : '→ .ZIP'}
              </span>
            </div>

            {/* RIGHT CARD — Split Mode Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.modeTitle}
                </span>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      { id: 'extract', label: copy.modeExtract },
                      { id: 'every-n', label: copy.modeEveryN },
                      { id: 'burst', label: copy.modeBurst },
                    ] as Array<{ id: SplitMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`cursor-pointer border px-3 py-2 text-left text-xs font-semibold transition-all ${
                        mode === m.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'every-n' && (
                <ToolField label={copy.everyNLabel}>
                  <ToolInput
                    size="sm"
                    type="number"
                    min={1}
                    step={1}
                    value={everyNText}
                    onChange={(e) => setEveryNText(e.target.value)}
                    onBlur={() => setEveryNText(String(everyN))}
                    className="w-full pt-mono text-xs"
                  />
                </ToolField>
              )}

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>
                  {mode === 'extract' ? 'document-extracted.pdf' : 'document-split.zip'}
                </span>
                <span>THUMBNAIL GRID</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Card */}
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
              <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
            </button>

            <div className="flex flex-col gap-1.5">
              {(
                [
                  { id: 'extract', label: copy.modeExtract },
                  { id: 'every-n', label: copy.modeEveryN },
                  { id: 'burst', label: copy.modeBurst },
                ] as Array<{ id: SplitMode; label: string }>
              ).map((m) => (
                <ToolButton
                  key={m.id}
                  size="sm"
                  variant={mode === m.id ? 'primary' : 'secondary'}
                  onClick={() => setMode(m.id)}
                >
                  {m.label}
                </ToolButton>
              ))}
            </div>
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.pickPdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={busy}
              onClick={() =>
                void generateDemoPdf().then((bytes) =>
                  loadPdfBuffer('quarterly-handbook.pdf', bytes),
                )
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadDemo}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 2: ACTIVE — PDF Loaded Split Workspace
         ═══════════════════════════════════════════════════════════════ */}
      {pdfBytes && (
        <>
          {/* Compact Top Source Bar */}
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
                  {formatPdfBytes(pdfBytes.byteLength)} · {totalPages}p
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.pickPdf}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void generateDemoPdf().then((bytes) =>
                    loadPdfBuffer('quarterly-handbook.pdf', bytes),
                  )
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadDemo}</span>
              </ToolButton>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statPages} value={totalPages} />
            <StatTile label={copy.statSelected} value={selectedPages.size} />
            <StatTile label={copy.statOutputFiles} value={plannedGroups.length} />
            <StatTile label={copy.statSourceSize} value={formatPdfBytes(pdfBytes.byteLength)} />
          </div>

          {/* Main Split Controls & Thumbnail Grid */}
          <div className="grid gap-4 lg:grid-cols-12">
            <ToolPanel className="lg:col-span-4" eyebrow={copy.modeEyebrow} title={copy.modeTitle}>
              <div className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      { id: 'extract', label: copy.modeExtract },
                      { id: 'every-n', label: copy.modeEveryN },
                      { id: 'by-size', label: copy.modeBySize },
                      { id: 'by-bookmarks', label: copy.modeByBookmarks },
                      { id: 'burst', label: copy.modeBurst },
                    ] as Array<{ id: SplitMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`cursor-pointer rounded-[var(--pt-radius-input)] border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        mode === m.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {mode === 'every-n' && (
                  <ToolField label={copy.everyNLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={1}
                      max={Math.max(1, totalPages)}
                      step={1}
                      value={everyNText}
                      onChange={(e) => setEveryNText(e.target.value)}
                      onBlur={() => setEveryNText(String(everyN))}
                      className="w-full pt-mono text-xs"
                    />
                  </ToolField>
                )}

                {mode === 'by-size' && (
                  <ToolField label={copy.maxSizeMbLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0.5}
                      max={500}
                      step={0.5}
                      value={maxSizeMbText}
                      onChange={(e) => setMaxSizeMbText(e.target.value)}
                      onBlur={() => setMaxSizeMbText(String(maxSizeMb))}
                      className="w-full pt-mono text-xs"
                    />
                  </ToolField>
                )}

                {mode === 'by-bookmarks' && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-muted)]">
                    {outlines.length > 0
                      ? copy.bookmarksFoundHint(outlines.length)
                      : copy.noBookmarksHint}
                  </div>
                )}

                {mode === 'extract' && totalPages > 0 && (
                  <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                    <ToolField label={copy.rangeLabel}>
                      <div className="flex gap-2">
                        <ToolInput
                          size="sm"
                          value={rangeExpr}
                          onChange={(e) => setRangeExpr(e.target.value)}
                          placeholder={copy.rangePlaceholder}
                          className="flex-1 pt-mono text-xs"
                        />
                        <ToolButton
                          size="sm"
                          variant="secondary"
                          onClick={() => setSelectedPages(parseRangeToSet(rangeExpr, totalPages))}
                        >
                          {copy.applyRange}
                        </ToolButton>
                      </div>
                    </ToolField>

                    <div className="flex flex-wrap gap-1.5">
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setSelectedPages(
                            new Set(Array.from({ length: totalPages }, (_, i) => i + 1)),
                          )
                        }
                      >
                        {copy.selectAll}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedPages(new Set())}
                      >
                        {copy.selectNone}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedPages(parseRangeToSet('odd', totalPages))}
                      >
                        {copy.selectOdd}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedPages(parseRangeToSet('even', totalPages))}
                      >
                        {copy.selectEven}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setSelectedPages((prev) => {
                            const next = new Set<number>()
                            for (let p = 1; p <= totalPages; p++) {
                              if (!prev.has(p)) next.add(p)
                            }
                            return next
                          })
                        }
                      >
                        {copy.invertSel}
                      </ToolButton>
                    </div>
                  </div>
                )}

                {/* Output Preview List */}
                {plannedGroups.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="pt-label">{copy.outputPreviewLabel}</div>
                    <div className="max-h-36 space-y-1 overflow-y-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2 pt-mono text-xs">
                      {plannedGroups.slice(0, 12).map((g) => (
                        <div key={g.label} className="flex items-center justify-between gap-2">
                          <span className="truncate text-[var(--pt-ink)]">{g.label}</span>
                          <span className="shrink-0 text-[var(--pt-ink-muted)]">
                            {g.pages.length}p
                          </span>
                        </div>
                      ))}
                      {plannedGroups.length > 12 && (
                        <div className="text-[var(--pt-ink-muted)]">
                          +{plannedGroups.length - 12} more files…
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <ToolButton
                  variant="primary"
                  className="w-full"
                  disabled={busy || plannedGroups.length === 0}
                  onClick={() => void handleRunSplit()}
                >
                  {plannedGroups.length > 1 ? (
                    <FileArchive className="h-4 w-4" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {busy
                    ? copy.processing
                    : plannedGroups.length > 1
                      ? copy.actionSplitZip
                      : copy.actionExtract}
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

            <ToolPanel
              className="lg:col-span-8"
              eyebrow={copy.gridEyebrow}
              title={fileName ? `${copy.gridTitle} — ${fileName}` : copy.gridTitle}
              actions={renderProgress && <ToolBadge tone="accent2">{renderProgress}</ToolBadge>}
            >
              <div className="grid max-h-[560px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                {thumbs.map((t) => {
                  const isSelected = mode !== 'extract' || selectedPages.has(t.pageNumber)
                  return (
                    <button
                      key={t.pageNumber}
                      type="button"
                      onClick={() => {
                        if (mode !== 'extract') setMode('extract')
                        togglePage(t.pageNumber)
                      }}
                      className={`group flex cursor-pointer flex-col overflow-hidden rounded-[var(--pt-radius-input)] border p-2 text-left transition-all ${
                        isSelected
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] opacity-60 hover:opacity-90'
                      }`}
                    >
                      <div className="relative mb-2 flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded border border-[var(--pt-border-subtle)] bg-white">
                        {t.thumbUrl ? (
                          <img
                            src={t.thumbUrl}
                            alt={copy.pageLabel(t.pageNumber)}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <FileText className="h-8 w-8 text-slate-400" />
                        )}
                        <span className="absolute top-1.5 right-1.5 rounded bg-black/75 p-0.5 text-white">
                          {isSelected ? (
                            <CheckSquare className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          ) : (
                            <Square className="h-3.5 w-3.5 opacity-60" />
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                          {copy.pageLabel(t.pageNumber)}
                        </span>
                        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {t.width}×{t.height}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </ToolPanel>
          </div>

          <PdfRelayBar
            currentToolId="pdf-splitter"
            getPdfFile={async () => {
              if (!pdfBytes) return null
              if (mode === 'extract' && selectedPages.size > 0 && selectedPages.size < totalPages) {
                const { PDFDocument } = await import('pdf-lib')
                const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
                const out = await PDFDocument.create()
                const sorted = Array.from(selectedPages).sort((a, b) => a - b)
                const copied = await out.copyPages(srcDoc, sorted.map((p) => p - 1))
                copied.forEach((pg) => out.addPage(pg))
                const outBytes = await out.save()
                return createPdfFileFromBytes(outBytes, `${stripPdfExt(fileName)}-extracted.pdf`)
              }
              return createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')
            }}
          />
        </>
      )}
    </div>
  )
}
