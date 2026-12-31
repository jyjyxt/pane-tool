import {
  ArrowDown,
  ArrowUp,
  Download,
  FilePlus2,
  FileText,
  GripVertical,
  Layers,
  RotateCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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
import { addTopLevelOutlines } from '#/tools/pdf/pdfOutlineUtils'
import { stripPdfExt } from '#/tools/pdf/pdfSharedUtils'

interface PdfItem {
  uid: string
  name: string
  size: number
  bytes: Uint8Array
  pageCount: number
  rangeInput: string
  rotation: 0 | 90 | 180 | 270
  thumbnailUrl: string | null
  encrypted: boolean
}

interface ParsedRangeResult {
  indices: number[] // 0-based page indices
  error: string | null
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Parses page range expressions like "", "all", "odd", "even", "1-3, 5, 7-end", "4-1" (reverse).
 * Returns 0-based indices.
 */
function parsePageRange(input: string, pageCount: number): ParsedRangeResult {
  const raw = input.trim().toLowerCase()
  if (!raw || raw === 'all' || raw === '*') {
    return {
      indices: Array.from({ length: pageCount }, (_, i) => i),
      error: null,
    }
  }
  if (raw === 'odd') {
    const out: number[] = []
    for (let i = 0; i < pageCount; i += 2) out.push(i)
    return { indices: out, error: null }
  }
  if (raw === 'even') {
    const out: number[] = []
    for (let i = 1; i < pageCount; i += 2) out.push(i)
    if (out.length === 0) return { indices: [], error: 'empty' }
    return { indices: out, error: null }
  }
  if (raw === 'reverse') {
    return {
      indices: Array.from({ length: pageCount }, (_, i) => pageCount - 1 - i),
      error: null,
    }
  }

  const normalized = raw.replace(/\s*-\s*/g, '-')
  const tokens = normalized.split(/[,，\s]+/).filter(Boolean)
  const out: number[] = []
  for (const token of tokens) {
    if (token.includes('-')) {
      const parts = token.split('-')
      if (parts.length !== 2) return { indices: [], error: token }
      if (parts[0] === '' && parts[1] === '') return { indices: [], error: token }
      const start =
        parts[0] === ''
          ? 1
          : /^\d+$/.test(parts[0])
            ? Number.parseInt(parts[0], 10)
            : Number.NaN
      const end =
        parts[1] === '' || parts[1] === 'end' || parts[1] === 'last'
          ? pageCount
          : /^\d+$/.test(parts[1])
            ? Number.parseInt(parts[1], 10)
            : Number.NaN
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 1 ||
        end < 1 ||
        start > pageCount ||
        end > pageCount
      ) {
        return { indices: [], error: token }
      }
      if (start <= end) {
        for (let p = start; p <= end; p++) out.push(p - 1)
      } else {
        for (let p = start; p >= end; p--) out.push(p - 1)
      }
    } else {
      const p =
        token === 'end' || token === 'last'
          ? pageCount
          : /^\d+$/.test(token)
            ? Number.parseInt(token, 10)
            : Number.NaN
      if (!Number.isFinite(p) || p < 1 || p > pageCount) {
        return { indices: [], error: token }
      }
      out.push(p - 1)
    }
  }

  if (out.length === 0) return { indices: [], error: 'empty' }
  return { indices: out, error: null }
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickFiles: string
    loadDemo: string
    clearAll: string
    sortAZ: string
    reverseOrder: string
    queueTitle: string
    queueEyebrow: string
    settingsTitle: string
    settingsEyebrow: string
    outputNameLabel: string
    docTitleLabel: string
    docTitlePlaceholder: string
    mergeBtn: string
    mergingBtn: string
    downloadLast: string
    statFiles: string
    statPages: string
    statInputSize: string
    statOutputSize: string
    pagesLabel: (selected: number, total: number) => string
    rangeLabel: string
    rangePlaceholder: string
    rangeHint: string
    rangeInvalid: (token: string, max: number) => string
    rotateLabel: string
    encryptedBadge: string
    mergedSuccess: (pages: number, size: string) => string
    loadError: (name: string) => string
    mergeError: string
    moveUp: string
    moveDown: string
    remove: string
    dragHint: string
    quickAll: string
    quickOdd: string
    quickEven: string
    quickFirst: string
    autoBookmarksLabel: string
  }
> = {
  en: {
    dropTitle: 'Drop PDF files here to merge',
    dropSub: 'Reorder files, select custom page ranges, and combine PDFs via pdf-lib & PDF.js',
    pickFiles: 'Add PDF Files',
    loadDemo: 'Load Sample PDFs',
    clearAll: 'Clear Queue',
    sortAZ: 'Sort A–Z',
    reverseOrder: 'Reverse',
    queueTitle: 'PDF Queue & Page Selection',
    queueEyebrow: 'DRAG TO REORDER · CUSTOM PAGE RANGES',
    settingsTitle: 'Merge Output',
    settingsEyebrow: 'PDF COMPILER',
    outputNameLabel: 'Output Filename',
    docTitleLabel: 'PDF Document Title (optional)',
    docTitlePlaceholder: 'e.g. Q4 Combined Report',
    mergeBtn: 'Merge & Download PDF',
    mergingBtn: 'Merging PDFs…',
    downloadLast: 'Download Merged PDF Again',
    statFiles: 'Files',
    statPages: 'Output Pages',
    statInputSize: 'Input Size',
    statOutputSize: 'Merged Size',
    pagesLabel: (s, t) => `${s} / ${t} pages`,
    rangeLabel: 'Page Range',
    rangePlaceholder: 'all (e.g. 1-3, 5, 7-end)',
    rangeHint: 'Supports 1-3, 5, odd, even, reverse, end',
    rangeInvalid: (tok, max) => `Invalid range "${tok}" (valid pages: 1–${max})`,
    rotateLabel: 'Rotate',
    encryptedBadge: 'Protected',
    mergedSuccess: (pages, size) => `Merged ${pages} pages successfully (${size}). Download started.`,
    loadError: (name) => `Could not read "${name}". Make sure it is a valid, uncorrupted PDF.`,
    mergeError: 'Merge failed. One of the PDFs may be password-encrypted or corrupted.',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    dragHint: 'Drag rows or use arrows to set final document order',
    quickAll: 'All',
    quickOdd: 'Odd',
    quickEven: 'Even',
    quickFirst: '1st Page',
    autoBookmarksLabel: 'Auto-generate TOC bookmarks per file',
  },
  'zh-CN': {
    dropTitle: '拖入多个 PDF 文件进行合并',
    dropSub: '基于 pdf-lib 与 PDF.js 驱动，支持拖拽排序与自定义页码范围合并',
    pickFiles: '添加 PDF 文件',
    loadDemo: '加载示例 PDF',
    clearAll: '清空列表',
    sortAZ: '按文件名排序',
    reverseOrder: '倒序排列',
    queueTitle: '待合并队列与页码范围',
    queueEyebrow: '拖拽调整顺序 · 支持自定义提取页码',
    settingsTitle: '导出设置',
    settingsEyebrow: 'PDF 合成',
    outputNameLabel: '输出文件名',
    docTitleLabel: 'PDF 文档标题（可选元数据）',
    docTitlePlaceholder: '例如：2026 季度合并报告',
    mergeBtn: '合并并下载 PDF',
    mergingBtn: '正在合并…',
    downloadLast: '重新下载合并结果',
    statFiles: '文件数',
    statPages: '合并后总页数',
    statInputSize: '源文件体积',
    statOutputSize: '输出体积',
    pagesLabel: (s, t) => `选定 ${s} / 共 ${t} 页`,
    rangeLabel: '页码范围',
    rangePlaceholder: '留空全选，如 1-3, 5, 7-end',
    rangeHint: '支持 1-3, 5、odd（奇数页）、even（偶数页）、reverse（倒序）',
    rangeInvalid: (tok, max) => `无效页码范围 "${tok}"（有效范围：1–${max}）`,
    rotateLabel: '旋转角度',
    encryptedBadge: '已加密',
    mergedSuccess: (pages, size) => `合并完成！共 ${pages} 页（${size}），已自动触发下载。`,
    loadError: (name) => `无法解析 “${name}”，请确认它是未损坏的 PDF 文件。`,
    mergeError: '合并失败：部分 PDF 可能带有打开密码保护或结构损坏。',
    moveUp: '上移',
    moveDown: '下移',
    remove: '移除',
    dragHint: '拖拽卡片或点击上下箭头调整最终合并顺序',
    quickAll: '全部',
    quickOdd: '奇数页',
    quickEven: '偶数页',
    quickFirst: '仅首页',
    autoBookmarksLabel: '按原文件名自动生成目录书签 (TOC)',
  },
  ja: {
    dropTitle: 'PDF ファイルをドロップして結合',
    dropSub: 'pdf-lib と PDF.js により、並び替えやページ範囲指定での PDF 結合に対応',
    pickFiles: 'PDF を追加',
    loadDemo: 'サンプル PDF を読込',
    clearAll: 'すべてクリア',
    sortAZ: '名前順',
    reverseOrder: '逆順',
    queueTitle: '結合キューとページ指定',
    queueEyebrow: 'ドラッグで並び替え・ページ範囲抽出対応',
    settingsTitle: '出力設定',
    settingsEyebrow: 'PDF 結合',
    outputNameLabel: '出力ファイル名',
    docTitleLabel: 'PDF タイトルメタデータ（任意）',
    docTitlePlaceholder: '例：統合レポート',
    mergeBtn: '結合して PDF をダウンロード',
    mergingBtn: 'PDF を結合中…',
    downloadLast: '結合済み PDF を再ダウンロード',
    statFiles: 'ファイル数',
    statPages: '合計ページ数',
    statInputSize: '入力サイズ',
    statOutputSize: '結合サイズ',
    pagesLabel: (s, t) => `${s} / ${t} ページ`,
    rangeLabel: 'ページ範囲',
    rangePlaceholder: '空欄ですべて (例: 1-3, 5, 7-end)',
    rangeHint: '1-3, 5, odd（奇数）, even（偶数）, reverse に対応',
    rangeInvalid: (tok, max) => `無効な範囲 "${tok}"（有効範囲: 1〜${max}）`,
    rotateLabel: '回転',
    encryptedBadge: '保護あり',
    mergedSuccess: (pages, size) => `${pages} ページの結合が完了しました（${size}）。ダウンロードを開始しました。`,
    loadError: (name) => `「${name}」を読み込めませんでした。有効な PDF ファイルか確認してください。`,
    mergeError: '結合に失敗しました。パスワード保護または破損した PDF が含まれている可能性があります。',
    moveUp: '上へ',
    moveDown: '下へ',
    remove: '削除',
    dragHint: 'ドラッグまたは矢印ボタンで結合順を変更できます',
    quickAll: '全ページ',
    quickOdd: '奇数',
    quickEven: '偶数',
    quickFirst: '1頁のみ',
    autoBookmarksLabel: 'ファイル名ごとに目次しおりを自動生成',
  },
}

async function renderFirstPageThumbnail(bytes: Uint8Array): Promise<string | null> {
  try {
    const pdfjsLib = await import('pdfjs-dist')
    const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default

    const dataCopy = new Uint8Array(bytes)
    const loadingTask = pdfjsLib.getDocument({ data: dataCopy })
    const pdf = await loadingTask.promise
    const page = await pdf.getPage(1)
    const rawVp = page.getViewport({ scale: 1 })
    const targetWidth = 112
    const scale = Math.min(1.2, targetWidth / Math.max(1, rawVp.width))
    const viewport = page.getViewport({ scale })

    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(viewport.width))
    canvas.height = Math.max(1, Math.round(viewport.height))
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, canvasContext: ctx, viewport }).promise
    const dataUrl = canvas.toDataURL('image/png')
    await loadingTask.destroy()
    return dataUrl
  } catch {
    return null
  }
}

async function buildSamplePdf(
  title: string,
  subtitle: string,
  pages: string[],
  accent: [number, number, number],
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const fontReg = await doc.embedFont(StandardFonts.Helvetica)

  pages.forEach((body, idx) => {
    const page = doc.addPage([595.28, 841.89]) // A4
    const { width, height } = page.getSize()
    page.drawRectangle({
      x: 0,
      y: height - 96,
      width,
      height: 96,
      color: rgb(accent[0], accent[1], accent[2]),
    })
    page.drawText(title, {
      x: 48,
      y: height - 52,
      size: 22,
      font: fontBold,
      color: rgb(1, 1, 1),
    })
    page.drawText(`${subtitle}  •  Page ${idx + 1} of ${pages.length}`, {
      x: 48,
      y: height - 76,
      size: 11,
      font: fontReg,
      color: rgb(0.95, 0.95, 0.98),
    })
    page.drawText(body, {
      x: 48,
      y: height - 150,
      size: 13,
      font: fontReg,
      color: rgb(0.15, 0.16, 0.2),
      maxWidth: width - 96,
      lineHeight: 20,
    })
    page.drawText('Generated in PaneTool PDF Merger', {
      x: 48,
      y: 42,
      size: 9,
      font: fontReg,
      color: rgb(0.45, 0.48, 0.54),
    })
  })

  return doc.save()
}

export function PdfMergerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [items, setItems] = useState<PdfItem[]>([])
  const [outputName, setOutputName] = useState('merged-document.pdf')
  const [docTitle, setDocTitle] = useState('')
  const [autoBookmarks, setAutoBookmarks] = useState(true)
  const [dragging, setDragging] = useState(false)
  const dragDepthRef = useRef(0)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [lastMerged, setLastMerged] = useState<{
    blob: Blob
    filename: string
    pages: number
    size: number
  } | null>(null)

  const parsedMap = useMemo(() => {
    const map = new Map<string, ParsedRangeResult>()
    for (const item of items) {
      map.set(item.uid, parsePageRange(item.rangeInput, item.pageCount))
    }
    return map
  }, [items])

  const totals = useMemo(() => {
    let selectedPages = 0
    let inputBytes = 0
    let hasError = false
    for (const item of items) {
      inputBytes += item.size
      const parsed = parsedMap.get(item.uid)
      if (!parsed || parsed.error) hasError = true
      else selectedPages += parsed.indices.length
    }
    return { selectedPages, inputBytes, hasError }
  }, [items, parsedMap])

  useEffect(() => {
    return () => {
      // Nothing to revoke since thumbnails use data URLs
    }
  }, [])

  const ingestPdfBuffers = async (entries: Array<{ name: string; bytes: Uint8Array }>) => {
    setLoadingFiles(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const added: PdfItem[] = []
      const failedNames: string[] = []

      for (const entry of entries) {
        try {
          const doc = await PDFDocument.load(entry.bytes, { ignoreEncryption: true })
          const pageCount = doc.getPageCount()
          if (pageCount <= 0) {
            failedNames.push(entry.name)
            continue
          }
          const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
          const thumb = await renderFirstPageThumbnail(entry.bytes)
          added.push({
            uid,
            name: entry.name,
            size: entry.bytes.byteLength,
            bytes: entry.bytes,
            pageCount,
            rangeInput: '',
            rotation: 0,
            thumbnailUrl: thumb,
            encrypted: doc.isEncrypted,
          })
        } catch {
          failedNames.push(entry.name)
        }
      }

      if (added.length > 0) {
        setItems((prev) => [...prev, ...added])
      }
      if (failedNames.length > 0) {
        setErrorMsg(copy.loadError(failedNames.join(', ')))
      }
    } finally {
      setLoadingFiles(false)
    }
  }

  const handleFiles = async (fileList: FileList | File[]) => {
    const pdfFiles = Array.from(fileList).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    )
    if (pdfFiles.length === 0) return
    const buffers = await Promise.all(
      pdfFiles.map(async (f) => ({
        name: f.name,
        bytes: new Uint8Array(await f.arrayBuffer()),
      })),
    )
    await ingestPdfBuffers(buffers)
  }

  const handleLoadDemo = async () => {
    setLoadingFiles(true)
    setErrorMsg(null)
    try {
      const [pdfA, pdfB] = await Promise.all([
        buildSamplePdf(
          'Project Proposal Brief',
          'Executive Overview',
          [
            'This is Page 1 of the sample proposal PDF. Try reordering files, rotating pages, or specifying custom ranges such as "1, 2" or "odd".',
            'This is Page 2 of the sample proposal PDF. Everything is processed strictly inside your browser memory using pdf-lib.',
          ],
          [0.95, 0.2, 0.43],
        ),
        buildSamplePdf(
          'Appendix & Schedule',
          'Supporting Materials',
          [
            'Appendix Page 1 — Architecture milestones and local privacy guarantees.',
            'Appendix Page 2 — Budget breakdown and resource allocation summary.',
            'Appendix Page 3 — Sign-off checklist and delivery timetable.',
          ],
          [0.52, 0.34, 0.92],
        ),
      ])
      await ingestPdfBuffers([
        { name: '01-project-proposal.pdf', bytes: pdfA },
        { name: '02-appendix-schedule.pdf', bytes: pdfB },
      ])
    } finally {
      setLoadingFiles(false)
    }
  }

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return
    setItems((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
  }

  const updateItem = (uid: string, patch: Partial<PdfItem>) => {
    setItems((prev) => prev.map((it) => (it.uid === uid ? { ...it, ...patch } : it)))
  }

  const removeItem = (uid: string) => {
    setItems((prev) => prev.filter((it) => it.uid !== uid))
  }

  const buildMergedBytes = async (): Promise<{ bytes: Uint8Array; pages: number; finalName: string } | null> => {
    if (items.length === 0 || totals.selectedPages === 0 || totals.hasError) return null
    const { PDFDocument, degrees } = await import('pdf-lib')
    const merged = await PDFDocument.create()
    if (docTitle.trim()) {
      merged.setTitle(docTitle.trim())
    }
    merged.setProducer('PaneTool PDF Merger')
    merged.setCreator('PaneTool')

    const outlines: Array<{ title: string; pageIndex: number }> = []
    for (const item of items) {
      const parsed = parsedMap.get(item.uid)
      if (!parsed || parsed.indices.length === 0) continue
      const srcDoc = await PDFDocument.load(item.bytes, { ignoreEncryption: true })
      const startPageIndex = merged.getPageCount()
      const copiedPages = await merged.copyPages(srcDoc, parsed.indices)
      for (const page of copiedPages) {
        if (item.rotation !== 0) {
          const current = page.getRotation().angle
          page.setRotation(degrees((current + item.rotation) % 360))
        }
        merged.addPage(page)
      }
      outlines.push({ title: stripPdfExt(item.name), pageIndex: startPageIndex })
    }

    if (autoBookmarks && outlines.length > 0) {
      await addTopLevelOutlines(merged, outlines)
    }

    const outBytes = await merged.save()
    const cleanName = outputName.trim() || 'merged-document.pdf'
    const finalName = cleanName.toLowerCase().endsWith('.pdf') ? cleanName : `${cleanName}.pdf`
    return { bytes: outBytes, pages: merged.getPageCount(), finalName }
  }

  const handleMerge = async () => {
    if (items.length === 0 || totals.selectedPages === 0 || totals.hasError) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const built = await buildMergedBytes()
      if (!built) return
      const blob = new Blob([new Uint8Array(built.bytes)], { type: 'application/pdf' })

      setLastMerged({
        blob,
        filename: built.finalName,
        pages: built.pages,
        size: blob.size,
      })
      downloadBlob(blob, built.finalName)
      setStatusMsg(copy.mergedSuccess(built.pages, formatBytes(blob.size)))
    } catch {
      setErrorMsg(copy.mergeError)
    } finally {
      setBusy(false)
    }
  }

  useRelayedFiles('pdf-merger', (files) => {
    const pdfs = files.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    )
    if (pdfs.length > 0) void handleFiles(pdfs)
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
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(e.dataTransfer.files)
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFiles(e.target.files)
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
            <Layers className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — PDF Merge Deck */}
      {items.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Multi-PDF Stack Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Layers className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  PDF MERGE QUEUE
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  MULTI-FILE
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-3 items-center gap-3">
                  {[
                    { idx: '#1', name: '01-proposal.pdf', pages: '1–2' },
                    { idx: '#2', name: '02-budget.pdf', pages: 'odd' },
                    { idx: '#3', name: '03-appendix.pdf', pages: 'all' },
                  ].map((doc) => (
                    <div
                      key={doc.idx}
                      className="flex h-full max-h-[126px] flex-col justify-between rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5 shadow-sm transition-transform group-hover:-translate-y-0.5"
                    >
                      <div className="flex items-center justify-between pt-mono text-[0.75rem] font-bold">
                        <span className="text-[var(--pt-accent)]">{doc.idx}</span>
                        <span className="rounded bg-[var(--pt-surface-alt)] px-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {doc.pages}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded bg-[var(--pt-border-strong)]" />
                        <div className="h-1.5 w-3/4 rounded bg-[var(--pt-border)]" />
                      </div>
                      <span className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {doc.name}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{copy.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                    {copy.pickFiles} →
                  </span>
                </div>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Layers className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                N → 1 PDF
              </span>
            </div>

            {/* RIGHT CARD — Merge Output Spec Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.settingsEyebrow}
                </span>
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
              </div>

              <ToolField label={copy.outputNameLabel}>
                <ToolInput
                  size="sm"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  placeholder="merged-document.pdf"
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <ToolField label={copy.docTitleLabel}>
                <ToolInput
                  size="sm"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder={copy.docTitlePlaceholder}
                  className="w-full text-xs"
                />
              </ToolField>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{outputName.trim() || 'merged-document.pdf'}</span>
                <span>CUSTOM RANGES · ROTATE</span>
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
              <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              disabled={loadingFiles}
              onClick={() => fileInputRef.current?.click()}
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{copy.pickFiles}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingFiles}
              onClick={() => void handleLoadDemo()}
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

      {/* STATE 2: ACTIVE — Loaded PDF Queue Workspace */}
      {items.length > 0 && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--pt-ink)]">
                  {items.length} PDF · {totals.selectedPages}p
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatBytes(totals.inputBytes)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="primary"
                size="sm"
                disabled={loadingFiles}
                onClick={() => fileInputRef.current?.click()}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>{copy.pickFiles}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={loadingFiles}
                onClick={() => void handleLoadDemo()}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadDemo}</span>
              </ToolButton>
            </div>
          </div>

          {/* Stats Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statFiles} value={items.length} />
            <StatTile label={copy.statPages} value={totals.selectedPages} />
            <StatTile label={copy.statInputSize} value={formatBytes(totals.inputBytes)} />
            <StatTile
              label={copy.statOutputSize}
              value={lastMerged ? formatBytes(lastMerged.size) : '—'}
            />
          </div>

          {/* Main Split */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Queue List */}
            <ToolPanel
              className="lg:col-span-8"
              eyebrow={copy.queueEyebrow}
              title={copy.queueTitle}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setItems((prev) => [...prev].sort((a, b) => a.name.localeCompare(b.name)))
                    }
                  >
                    {copy.sortAZ}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setItems((prev) => [...prev].reverse())}
                  >
                    {copy.reverseOrder}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setItems([])
                      setLastMerged(null)
                      setStatusMsg(null)
                      setErrorMsg(null)
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {copy.clearAll}
                  </ToolButton>
                </div>
              }
            >
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</p>
                {items.map((item, idx) => {
                  const parsed = parsedMap.get(item.uid) ?? { indices: [], error: null }
                  return (
                    <div
                      key={item.uid}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== idx) {
                          moveItem(dragIndex, idx)
                        }
                        setDragIndex(null)
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      className={`flex flex-col gap-3 rounded-[var(--pt-radius-input)] border p-3 transition-colors sm:flex-row sm:items-start ${
                        dragIndex === idx
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                      }`}
                    >
                      {/* Handle + Thumbnail */}
                      <div className="flex items-center gap-2.5">
                        <div className="flex flex-col items-center gap-1 text-[var(--pt-ink-muted)]">
                          <GripVertical className="h-4 w-4 cursor-grab" />
                          <span className="pt-mono text-[0.75rem] font-bold">#{idx + 1}</span>
                        </div>
                        <div className="flex h-20 w-15 shrink-0 items-center justify-center overflow-hidden rounded border border-[var(--pt-border)] bg-white">
                          {item.thumbnailUrl ? (
                            <img
                              src={item.thumbnailUrl}
                              alt={item.name}
                              className="h-full w-full object-contain transition-transform"
                              style={{ transform: `rotate(${item.rotation}deg)` }}
                            />
                          ) : (
                            <FileText className="h-6 w-6 text-slate-400" />
                          )}
                        </div>
                      </div>

                      {/* Info + Range Controls */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[var(--pt-ink)]">
                            {item.name}
                          </span>
                          <ToolBadge tone="neutral">{formatBytes(item.size)}</ToolBadge>
                          <ToolBadge tone={parsed.error ? 'danger' : 'accent2'}>
                            {copy.pagesLabel(parsed.indices.length, item.pageCount)}
                          </ToolBadge>
                          {item.encrypted && (
                            <ToolBadge tone="danger">{copy.encryptedBadge}</ToolBadge>
                          )}
                        </div>

                        <div className="grid gap-2 sm:grid-cols-12">
                          <div className="sm:col-span-8">
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <span className="pt-label">{copy.rangeLabel}</span>
                              <div className="flex items-center gap-1">
                                {[
                                  { label: copy.quickAll, val: '' },
                                  { label: copy.quickFirst, val: '1' },
                                  { label: copy.quickOdd, val: 'odd' },
                                  { label: copy.quickEven, val: 'even' },
                                ].map((q) => (
                                  <button
                                    key={q.label}
                                    type="button"
                                    onClick={() => updateItem(item.uid, { rangeInput: q.val })}
                                    className="cursor-pointer rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1.5 py-0.5 text-[0.75rem] font-medium text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                                  >
                                    {q.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <ToolInput
                              size="sm"
                              value={item.rangeInput}
                              onChange={(e) =>
                                updateItem(item.uid, { rangeInput: e.target.value })
                              }
                              placeholder={copy.rangePlaceholder}
                              className="w-full pt-mono text-xs"
                            />
                            {parsed.error ? (
                              <p className="mt-1 text-xs text-[var(--pt-danger)]">
                                {copy.rangeInvalid(parsed.error, item.pageCount)}
                              </p>
                            ) : (
                              <p className="mt-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                                {copy.rangeHint}
                              </p>
                            )}
                          </div>

                          <div className="sm:col-span-4">
                            <div className="mb-1">
                              <span className="pt-label">{copy.rotateLabel}</span>
                            </div>
                            <ToolButton
                              size="sm"
                              variant="secondary"
                              className="w-full"
                              onClick={() =>
                                updateItem(item.uid, {
                                  rotation: ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                                })
                              }
                            >
                              <RotateCw className="h-3.5 w-3.5" />
                              <span className="pt-mono">{item.rotation}°</span>
                            </ToolButton>
                          </div>
                        </div>
                      </div>

                      {/* Row Actions */}
                      <div className="flex shrink-0 items-center gap-1 sm:flex-col">
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={idx === 0}
                          title={copy.moveUp}
                          onClick={() => moveItem(idx, idx - 1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={idx === items.length - 1}
                          title={copy.moveDown}
                          onClick={() => moveItem(idx, idx + 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          title={copy.remove}
                          onClick={() => removeItem(item.uid)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                        </ToolButton>
                      </div>
                    </div>
                  )
                })}
              </div>
            </ToolPanel>

            {/* Output Controls */}
            <ToolPanel
              className="lg:col-span-4"
              eyebrow={copy.settingsEyebrow}
              title={copy.settingsTitle}
            >
              <div className="space-y-4">
                <ToolField label={copy.outputNameLabel}>
                  <ToolInput
                    size="sm"
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    placeholder="merged-document.pdf"
                    className="w-full pt-mono text-xs"
                  />
                </ToolField>

                <ToolField label={copy.docTitleLabel}>
                  <ToolInput
                    size="sm"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder={copy.docTitlePlaceholder}
                    className="w-full text-xs"
                  />
                </ToolField>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--pt-ink)]">
                  <input
                    type="checkbox"
                    checked={autoBookmarks}
                    onChange={(e) => setAutoBookmarks(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pt-accent)]"
                  />
                  <span>{copy.autoBookmarksLabel}</span>
                </label>

                <div className="space-y-2 pt-1">
                  <ToolButton
                    variant="primary"
                    className="w-full"
                    disabled={busy || totals.selectedPages === 0 || totals.hasError}
                    onClick={() => void handleMerge()}
                  >
                    <Layers className="h-4 w-4" />
                    {busy ? copy.mergingBtn : copy.mergeBtn}
                  </ToolButton>

                  {lastMerged && (
                    <ToolButton
                      variant="secondary"
                      className="w-full"
                      onClick={() => downloadBlob(lastMerged.blob, lastMerged.filename)}
                    >
                      <Download className="h-4 w-4" />
                      {copy.downloadLast}
                    </ToolButton>
                  )}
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
          </div>

          <PdfRelayBar
            currentToolId="pdf-merger"
            getPdfFile={async () => {
              const built = await buildMergedBytes()
              if (!built) return null
              return createPdfFileFromBytes(built.bytes, built.finalName)
            }}
          />
        </>
      )}
    </div>
  )
}
