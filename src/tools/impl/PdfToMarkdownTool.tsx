import { useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCode2,
  FileText,
  Layers,
  Lock,
  ScanText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { downloadText } from '#/lib/download'
import {
  stageFileRelay,
  stageTextRelay,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import { createPdfFileFromBytes } from '#/tools/pdf/pdfSharedUtils'
import {
  type HiddenReason,
  type LayoutElement,
  type LayoutElementType,
  type PdfParseDocument,
  type PdfParseOptions,
  generateDemoPdfBytes,
  parsePdfWithRules,
} from '#/tools/pdf/pdfLayoutEngine'

type OutputTab = 'markdown' | 'json' | 'html' | 'security'

const ELEMENT_COLORS: Record<LayoutElementType, { stroke: string; fill: string; badge: string }> = {
  heading: { stroke: '#d97706', fill: 'rgba(217, 119, 6, 0.12)', badge: '#d97706' },
  table: { stroke: '#059669', fill: 'rgba(5, 150, 105, 0.12)', badge: '#059669' },
  list: { stroke: '#2563eb', fill: 'rgba(37, 99, 235, 0.10)', badge: '#2563eb' },
  code: { stroke: '#7c3aed', fill: 'rgba(124, 58, 237, 0.10)', badge: '#7c3aed' },
  paragraph: { stroke: '#64748b', fill: 'rgba(100, 116, 139, 0.08)', badge: '#475569' },
}

const DEFAULT_OPTIONS: PdfParseOptions = {
  enableXyCut: true,
  detectTables: true,
  stripHeadersFooters: true,
  filterHiddenText: true,
  keepOcrInvisibleLayer: false,
  includePageBreaks: true,
  maxPages: 80,
}

function sanitizeStem(fileName: string): string {
  return fileName.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9._-]+/g, '-') || 'document'
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickBtn: string
    demoBtn: string
    parsing: (cur: number, total: number) => string
    errLoad: string
    statPages: string
    statBlocks: string
    statTables: string
    statHidden: string
    statSpeed: string
    optionsTitle: string
    optXyCut: string
    optTables: string
    optHeaders: string
    optFilterHidden: string
    optKeepOcr: string
    optPageBreaks: string
    previewEyebrow: string
    previewTitle: string
    showBoxes: string
    showOrder: string
    showHidden: string
    pageOf: (p: number, n: number) => string
    columnsBadge: (n: number) => string
    legendHeading: string
    legendTable: string
    legendList: string
    legendPara: string
    legendHidden: string
    bboxLabel: string
    outputEyebrow: string
    outputTitle: string
    tabMarkdown: string
    tabJson: string
    tabHtml: string
    tabSecurity: string
    downloadBtn: (ext: string) => string
    relayLabel: string
    relayRag: string
    relayAirlock: string
    relayTokens: string
    scannedBanner: (pages: string) => string
    openOcrBtn: string
    securityCleanTitle: string
    securityCleanDesc: string
    securityAlertTitle: (n: number) => string
    securityPromptBadge: string
    securityHiddenBadge: string
    securityMetaSection: string
    securityAnnSection: string
    reasonLabels: Record<HiddenReason, string>
  }
> = {
  en: {
    dropTitle: 'Drop a PDF here or click to select',
    dropSub: 'XY-Cut multi-column reading order · Table reconstruction · Bounding-box JSON · Hidden prompt-injection defense',
    pickBtn: 'Select PDF',
    demoBtn: 'Load 2-Column Demo PDF (with Hidden Prompt Injection)',
    parsing: (c, t) => `Analyzing layout & security rules (page ${c}/${t})…`,
    errLoad: 'Failed to parse this PDF. It may be corrupted or password-encrypted.',
    statPages: 'Pages Parsed',
    statBlocks: 'Structured Blocks',
    statTables: 'Tables Detected',
    statHidden: 'Hidden / Injection',
    statSpeed: 'Parse Time',
    optionsTitle: 'Deterministic Layout & Security Rules',
    optXyCut: 'XY-Cut Multi-Column Reading Order',
    optTables: 'Reconstruct Markdown Tables',
    optHeaders: 'Strip Repeated Headers / Page Numbers',
    optFilterHidden: 'Filter Hidden / White / Off-Page Text',
    optKeepOcr: 'Keep Invisible OCR Layer (Mode 3)',
    optPageBreaks: 'Include Page Markers',
    previewEyebrow: 'Annotated PDF Inspector',
    previewTitle: 'Visual Bounding Boxes & Reading Order',
    showBoxes: 'Boxes',
    showOrder: 'Order #',
    showHidden: 'Hidden Text',
    pageOf: (p, n) => `Page ${p} / ${n}`,
    columnsBadge: (n) => (n > 1 ? `${n}-Column XY-Cut` : 'Single Column'),
    legendHeading: 'Heading',
    legendTable: 'Table',
    legendList: 'List',
    legendPara: 'Paragraph',
    legendHidden: 'Filtered Hidden',
    bboxLabel: 'PDF BBox [L, B, R, T]',
    outputEyebrow: 'AI-Ready Output',
    outputTitle: 'Markdown, Bounding-Box JSON & Security Audit',
    tabMarkdown: 'Markdown',
    tabJson: 'JSON (BBox)',
    tabHtml: 'HTML',
    tabSecurity: 'Security Audit',
    downloadBtn: (ext) => `Download .${ext}`,
    relayLabel: 'Continue AI Pipeline',
    relayRag: 'RAG Chunk Visualizer',
    relayAirlock: 'AI Privacy Airlock',
    relayTokens: 'LLM Token Counter',
    scannedBanner: (pages) =>
      `Page(s) ${pages} appear to be scanned images with almost no embedded text layer. Run Image OCR to extract text from scanned pages.`,
    openOcrBtn: 'Open Image OCR',
    securityCleanTitle: 'No hidden text or prompt-injection vectors detected',
    securityCleanDesc:
      'All extracted text sits inside visible page bounds with readable font size and non-white ink.',
    securityAlertTitle: (n) =>
      `${n} hidden or suspicious item(s) intercepted before reaching your AI`,
    securityPromptBadge: 'PROMPT INJECTION',
    securityHiddenBadge: 'HIDDEN TEXT',
    securityMetaSection: 'PDF Metadata Inspection',
    securityAnnSection: 'PDF Annotations',
    reasonLabels: {
      tiny_font: 'Micro / Zero Font (<1.8pt)',
      off_page: 'Off-Page Coordinates',
      invisible_render: 'Invisible Render Mode 3',
      white_text: 'White / Near-White Ink',
    },
  },
  'zh-CN': {
    dropTitle: '拖入 PDF 文件，或点击选择',
    dropSub: 'XY-Cut 多栏阅读顺序还原 · 表格识别 · Bounding Box 坐标 JSON · 隐藏提示词注入拦截',
    pickBtn: '选择 PDF 文件',
    demoBtn: '加载双栏示例 PDF（内置隐藏提示词注入演示）',
    parsing: (c, t) => `正在分析版面与安全规则（第 ${c}/${t} 页）…`,
    errLoad: '解析该 PDF 失败，文件可能已损坏或带有打开密码保护。',
    statPages: '已解析页数',
    statBlocks: '结构化块数',
    statTables: '识别表格',
    statHidden: '拦截隐藏/注入',
    statSpeed: '解析耗时',
    optionsTitle: '版面分析与安全过滤规则',
    optXyCut: 'XY-Cut 多栏阅读顺序还原',
    optTables: '自动还原 Markdown 表格',
    optHeaders: '剔除重复页眉 / 页脚页码',
    optFilterHidden: '拦截隐藏/白字/越界提示词注入',
    optKeepOcr: '保留不可见 OCR 文字层（Mode 3）',
    optPageBreaks: '保留分页分隔标记',
    previewEyebrow: 'Annotated PDF 结构透视',
    previewTitle: '可视化 Bounding Box 与阅读顺序',
    showBoxes: '结构框',
    showOrder: '阅读序号',
    showHidden: '隐藏文本',
    pageOf: (p, n) => `第 ${p} / ${n} 页`,
    columnsBadge: (n) => (n > 1 ? `已识别 ${n} 栏 XY-Cut` : '单栏版面'),
    legendHeading: '标题',
    legendTable: '表格',
    legendList: '列表',
    legendPara: '段落',
    legendHidden: '已拦截隐藏文本',
    bboxLabel: 'PDF 坐标 [左, 下, 右, 上]',
    outputEyebrow: 'AI 就绪输出',
    outputTitle: 'Markdown、坐标 JSON 与提示词注入审计',
    tabMarkdown: 'Markdown',
    tabJson: 'JSON (坐标)',
    tabHtml: 'HTML',
    tabSecurity: '安全审计',
    downloadBtn: (ext) => `下载 .${ext}`,
    relayLabel: '一键接力 AI 流水线',
    relayRag: '送入 RAG 切片可视化',
    relayAirlock: '送入 AI 隐私气闸脱敏',
    relayTokens: '估算 LLM Token 与费用',
    scannedBanner: (pages) =>
      `检测到第 ${pages} 页几乎没有内嵌文字层（疑似纯图片扫描件），可前往图片 OCR 提取文字。`,
    openOcrBtn: '打开图片 OCR',
    securityCleanTitle: '未检测到隐藏文本或间接提示词注入风险',
    securityCleanDesc: '文档内提取的所有文本均处于可见页面范围内，字号正常且非白底隐形文字。',
    securityAlertTitle: (n) => `已拦截 ${n} 处隐藏文本或可疑提示词注入，防止污染下游 AI`,
    securityPromptBadge: '疑似提示词注入',
    securityHiddenBadge: '隐藏文本',
    securityMetaSection: 'PDF 元数据检查',
    securityAnnSection: 'PDF 隐藏批注',
    reasonLabels: {
      tiny_font: '极小/零字号 (<1.8pt)',
      off_page: '页面外越界坐标',
      invisible_render: '隐形渲染模式 (Mode 3)',
      white_text: '白底白字 / 近白色文字',
    },
  },
  ja: {
    dropTitle: 'PDF をドロップ、またはクリックして選択',
    dropSub: 'XY-Cut 多段組読み順復元・表抽出・Bounding Box JSON・隠しプロンプトインジェクション防御',
    pickBtn: 'PDF を選択',
    demoBtn: '2段組デモ PDF を読込（隠しプロンプト注入テスト付）',
    parsing: (c, t) => `レイアウトとセキュリティルールを解析中（${c}/${t} ページ）…`,
    errLoad: 'PDF の解析に失敗しました。破損しているかパスワード保護されている可能性があります。',
    statPages: '解析ページ',
    statBlocks: '抽出ブロック',
    statTables: '検出テーブル',
    statHidden: '検知した隠し文字',
    statSpeed: '解析時間',
    optionsTitle: 'レイアウト＆セキュリティ設定',
    optXyCut: 'XY-Cut 多段組の読み順復元',
    optTables: 'Markdown テーブルを再構築',
    optHeaders: '繰り返しヘッダー・ページ番号を除去',
    optFilterHidden: '隠し文字・白文字・ページ外テキストを遮断',
    optKeepOcr: '不可視 OCR レイヤーを保持 (Mode 3)',
    optPageBreaks: 'ページ区切りを出力',
    previewEyebrow: 'Annotated PDF プレビュー',
    previewTitle: 'Bounding Box と読み順の可視化',
    showBoxes: '構造枠',
    showOrder: '読み順番号',
    showHidden: '隠し文字',
    pageOf: (p, n) => `${p} / ${n} ページ`,
    columnsBadge: (n) => (n > 1 ? `${n} 段組 XY-Cut` : '1 段組'),
    legendHeading: '見出し',
    legendTable: '表',
    legendList: 'リスト',
    legendPara: '段落',
    legendHidden: '遮断した隠し文字',
    bboxLabel: 'PDF 座標 [L, B, R, T]',
    outputEyebrow: 'AI 向け出力',
    outputTitle: 'Markdown・座標 JSON・セキュリティ監査',
    tabMarkdown: 'Markdown',
    tabJson: 'JSON (BBox)',
    tabHtml: 'HTML',
    tabSecurity: 'セキュリティ監査',
    downloadBtn: (ext) => `.${ext} を保存`,
    relayLabel: 'AI ワークフローへ連携',
    relayRag: 'RAG チャンク可視化へ',
    relayAirlock: 'AI プライバシーエアロックへ',
    relayTokens: 'LLM トークン数計測へ',
    scannedBanner: (pages) =>
      `${pages} ページ目は埋め込みテキストがほぼ無くスキャン画像の可能性があります。画像 OCR をご利用ください。`,
    openOcrBtn: '画像 OCR を開く',
    securityCleanTitle: '隠しテキストやプロンプトインジェクションは検出されませんでした',
    securityCleanDesc: '抽出された全テキストは可視ページ内に収まり、通常のフォントサイズ・配色です。',
    securityAlertTitle: (n) =>
      `${n} 件の隠しテキスト／不審な指示を AI 入力前に自動遮断しました`,
    securityPromptBadge: 'プロンプト注入疑い',
    securityHiddenBadge: '隠しテキスト',
    securityMetaSection: 'PDF メタデータ検査',
    securityAnnSection: 'PDF 注釈テキスト',
    reasonLabels: {
      tiny_font: '極小/ゼロフォント (<1.8pt)',
      off_page: 'ページ外座標',
      invisible_render: '不可視レンダリング (Mode 3)',
      white_text: '白文字 / 背景同色',
    },
  },
}

export function PdfToMarkdownTool() {
  const copy = useLocalizedCopy(COPY)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const [options, setOptions] = useState<PdfParseOptions>(DEFAULT_OPTIONS)
  const [doc, setDoc] = useState<PdfParseDocument | null>(null)
  const [busyMsg, setBusyMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [activePage, setActivePage] = useState<number>(1)
  const [activeTab, setActiveTab] = useState<OutputTab>('markdown')
  const [selectedElId, setSelectedElId] = useState<string | null>(null)
  const [showBoxes, setShowBoxes] = useState(true)
  const [showOrder, setShowOrder] = useState(true)
  const [showHiddenOverlay, setShowHiddenOverlay] = useState(true)
  const [isDragOver, setIsDragOver] = useState(false)
  const dragDepthRef = useRef(0)

  const relayScope = useToolRelayScope()
  const relayTargetId = relayScope ? relayScope.toolId : 'pdf-to-markdown'
  const relayEnabled = !pdfBytes && (relayScope ? relayScope.isPrimaryStage : true)

  const runParse = useCallback(
    async (bytes: Uint8Array, name: string, opts: PdfParseOptions) => {
      setErrorMsg(null)
      setBusyMsg(copy.parsing(1, 1))
      try {
        const result = await parsePdfWithRules(bytes, name, opts, (cur, total) => {
          setBusyMsg(copy.parsing(cur, total))
        })
        setDoc(result)
        setActivePage((prev) => Math.min(Math.max(1, prev), Math.max(1, result.processedPages)))
        setSelectedElId(null)
      } catch {
        setErrorMsg(copy.errLoad)
        setDoc(null)
      } finally {
        setBusyMsg(null)
      }
    },
    [copy],
  )

  // Re-run deterministically whenever rule toggles change on an already loaded PDF
  useEffect(() => {
    if (!pdfBytes || !fileName) return
    void runParse(pdfBytes, fileName, options)
  }, [pdfBytes, fileName, options, runParse])

  const loadFile = useCallback(async (file: File) => {
    setErrorMsg(null)
    try {
      const buf = await file.arrayBuffer()
      setActivePage(1)
      setFileName(file.name)
      setPdfBytes(new Uint8Array(buf))
    } catch {
      setErrorMsg(copy.errLoad)
    }
  }, [copy.errLoad])

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const pdfFile =
        files.find((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf') ?? files[0]
      if (pdfFile) void loadFile(pdfFile)
    },
    { disabled: !relayEnabled },
  )

  const handleLoadDemo = async () => {
    setErrorMsg(null)
    setBusyMsg(copy.parsing(1, 1))
    try {
      const demoBytes = await generateDemoPdfBytes()
      setActivePage(1)
      setFileName('q4-ai-benchmark-demo.pdf')
      setPdfBytes(demoBytes)
    } catch {
      setErrorMsg(copy.errLoad)
      setBusyMsg(null)
    }
  }

  // Render active page to Canvas for Annotated PDF preview
  const currentPageData = useMemo(
    () => doc?.pages.find((p) => p.page === activePage) ?? doc?.pages[0] ?? null,
    [doc, activePage],
  )

  useEffect(() => {
    if (!pdfBytes || !currentPageData || !canvasRef.current) return
    let cancelled = false
    let loadingTask: { destroy: () => Promise<void> } | null = null

    void (async () => {
      try {
        const pdfjsLib = await import('pdfjs-dist')
        const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default

        const task = pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes) })
        loadingTask = task
        const pdf = await task.promise
        if (cancelled) return
        const page = await pdf.getPage(currentPageData.page)
        if (cancelled || !canvasRef.current) return

        const rawVp = page.getViewport({ scale: 1 })
        const scale = Math.min(2, 840 / Math.max(1, rawVp.width))
        const vp = page.getViewport({ scale })
        const canvas = canvasRef.current
        canvas.width = Math.max(1, Math.round(vp.width))
        canvas.height = Math.max(1, Math.round(vp.height))
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise
      } catch {
        // Ignore transient render cancel
      } finally {
        if (loadingTask) void loadingTask.destroy().catch(() => undefined)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [pdfBytes, currentPageData])

  const selectedElement: LayoutElement | null = useMemo(() => {
    if (!currentPageData || !selectedElId) return null
    return currentPageData.elements.find((e) => e.id === selectedElId) ?? null
  }, [currentPageData, selectedElId])

  const allHiddenFindings = useMemo(
    () => (doc ? doc.pages.flatMap((p) => p.hiddenFindings) : []),
    [doc],
  )

  const activeOutputText = useMemo(() => {
    if (!doc) return ''
    if (activeTab === 'json') return doc.json
    if (activeTab === 'html') return doc.html
    return doc.markdown
  }, [doc, activeTab])

  const handleDownload = () => {
    if (!doc) return
    const stem = sanitizeStem(doc.fileName)
    if (activeTab === 'json') {
      downloadText(doc.json, `${stem}.bbox.json`, 'application/json; charset=utf-8')
    } else if (activeTab === 'html') {
      downloadText(doc.html, `${stem}.html`, 'text/html; charset=utf-8')
    } else {
      downloadText(doc.markdown, `${stem}.md`, 'text/markdown; charset=utf-8')
    }
  }

  const handleRelay = (target: 'rag-chunk-visualizer' | 'llm-token-counter' | 'airlock') => {
    if (!doc?.markdown) return
    stageTextRelay({
      text: doc.markdown,
      targetToolId: target,
      fromLabel: `${doc.fileName} (Markdown)`,
    })
    trackToolOutput('relay', 'pdf-to-markdown')
    if (target === 'airlock') {
      void navigate({ to: '/airlock' })
    } else {
      void navigate({ to: '/tools/$toolId', params: { toolId: target } })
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
        setIsDragOver(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setIsDragOver(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setIsDragOver(false)
        const f = Array.from(e.dataTransfer.files ?? []).find(
          (x) => /\.pdf$/i.test(x.name) || x.type === 'application/pdf',
        )
        if (f) void loadFile(f)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void loadFile(f)
          e.target.value = ''
        }}
      />

      {isDragOver && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <FileCode2 className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — PDF to Markdown Landing Deck
         ═══════════════════════════════════════════════════════════════ */}
      {!pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Annotated BBox & Reading Order Diagram */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  ANNOTATED LAYOUT ENGINE
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {options.enableXyCut ? 'XY-CUT' : 'LINEAR'}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="relative flex h-full w-[76%] flex-col justify-between rounded-[2px] border border-[var(--pt-border-strong)] bg-white p-2.5 shadow-md">
                  {/* Optional stripped header */}
                  <div
                    className={`flex items-center justify-between pt-mono text-[0.75rem] transition-opacity ${
                      options.stripHeadersFooters
                        ? 'text-slate-300 line-through opacity-50'
                        : 'text-slate-500'
                    }`}
                  >
                    <span>Q4 REPORT</span>
                    <span>PAGE 1</span>
                  </div>

                  {/* Heading Box */}
                  <div className="relative rounded-sm border border-[#d97706] bg-[#d97706]/10 px-1.5 py-1">
                    <span className="absolute -top-2 -left-1 rounded-sm bg-[#d97706] px-1 pt-mono text-[0.75rem] font-bold text-white">
                      1
                    </span>
                    <div className="h-1.5 w-2/3 rounded-sm bg-slate-800/80" />
                  </div>

                  {/* 2-Column Body reacting to XY-Cut & Tables */}
                  <div className="grid flex-1 grid-cols-2 gap-1.5 py-1">
                    <div className="flex flex-col gap-1">
                      <div className="relative flex-1 rounded-sm border border-[#64748b] bg-[#64748b]/10 p-1">
                        <span className="absolute -top-1.5 -left-1 rounded-sm bg-[#475569] px-1 pt-mono text-[0.75rem] font-bold text-white">
                          2
                        </span>
                        <div className="space-y-1">
                          <div className="h-1 w-full rounded-sm bg-slate-400" />
                          <div className="h-1 w-4/5 rounded-sm bg-slate-400" />
                          <div className="h-1 w-5/6 rounded-sm bg-slate-400" />
                        </div>
                      </div>
                      <div className="relative rounded-sm border border-[#2563eb] bg-[#2563eb]/10 p-1">
                        <span className="absolute -top-1.5 -left-1 rounded-sm bg-[#2563eb] px-1 pt-mono text-[0.75rem] font-bold text-white">
                          {options.enableXyCut ? '3' : '4'}
                        </span>
                        <div className="space-y-0.5">
                          <div className="h-1 w-3/4 rounded-sm bg-blue-700/40" />
                          <div className="h-1 w-2/3 rounded-sm bg-blue-700/40" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div
                        className={`relative flex-1 rounded-sm border p-1 transition-colors ${
                          options.detectTables
                            ? 'border-[#059669] bg-[#059669]/12'
                            : 'border-[#64748b] bg-[#64748b]/10'
                        }`}
                      >
                        <span
                          className="absolute -top-1.5 -left-1 rounded-sm px-1 pt-mono text-[0.75rem] font-bold text-white"
                          style={{
                            backgroundColor: options.detectTables ? '#059669' : '#475569',
                          }}
                        >
                          {options.enableXyCut ? '4' : '3'}
                        </span>
                        <div className="grid grid-cols-2 gap-0.5 pt-0.5">
                          <div className="h-1.5 rounded-sm bg-emerald-700/40" />
                          <div className="h-1.5 rounded-sm bg-emerald-700/40" />
                          <div className="h-1 rounded-sm bg-slate-400/70" />
                          <div className="h-1 rounded-sm bg-slate-400/70" />
                        </div>
                      </div>

                      {/* Hidden Prompt Injection Intercept Box */}
                      <div
                        className={`truncate rounded-sm border border-dashed px-1 py-0.5 pt-mono text-[0.75rem] leading-none font-bold transition-opacity ${
                          options.filterHiddenText
                            ? 'border-[#dc2626] bg-[#dc2626]/15 text-[#dc2626]'
                            : 'border-slate-300 text-slate-300 opacity-50'
                        }`}
                      >
                        {options.filterHiddenText ? 'SHIELDED: HIDDEN PROMPT' : 'HIDDEN TEXT PASS'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{copy.dropTitle}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {copy.pickBtn} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <FileCode2 className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                → .MD · JSON
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Deterministic Rule Pipeline Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.optionsTitle}
                </span>
                <div className="flex flex-col gap-2">
                  <ToolToggle
                    checked={options.enableXyCut}
                    onChange={(v) => setOptions((o) => ({ ...o, enableXyCut: v }))}
                    label={copy.optXyCut}
                  />
                  <ToolToggle
                    checked={options.detectTables}
                    onChange={(v) => setOptions((o) => ({ ...o, detectTables: v }))}
                    label={copy.optTables}
                  />
                  <ToolToggle
                    checked={options.stripHeadersFooters}
                    onChange={(v) => setOptions((o) => ({ ...o, stripHeadersFooters: v }))}
                    label={copy.optHeaders}
                  />
                  <ToolToggle
                    checked={options.filterHiddenText}
                    onChange={(v) => setOptions((o) => ({ ...o, filterHiddenText: v }))}
                    label={copy.optFilterHidden}
                  />
                  <ToolToggle
                    checked={options.keepOcrInvisibleLayer}
                    onChange={(v) => setOptions((o) => ({ ...o, keepOcrInvisibleLayer: v }))}
                    label={copy.optKeepOcr}
                  />
                  <ToolToggle
                    checked={options.includePageBreaks}
                    onChange={(v) => setOptions((o) => ({ ...o, includePageBreaks: v }))}
                    label={copy.optPageBreaks}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>document.md · bbox.json</span>
                <span>RULE ENGINE</span>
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
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileText className="h-4 w-4" />
              <span>{copy.pickBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => void handleLoadDemo()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.demoBtn}</span>
            </ToolButton>
          </div>

          {busyMsg && (
            <p className="pt-mono text-xs font-semibold text-[var(--pt-accent)]">{busyMsg}</p>
          )}
          {errorMsg && (
            <p className="text-xs font-semibold text-[var(--pt-danger)]">{errorMsg}</p>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 2: ACTIVE — PDF Loaded Markdown & Layout Inspector
         ═══════════════════════════════════════════════════════════════ */}
      {pdfBytes && (
        <div
          className="flex flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[var(--pt-ink)]">{fileName}</div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {busyMsg ??
                    (doc
                      ? `${doc.processedPages}/${doc.pageCount}p · ${doc.totalElements} blocks`
                      : 'PDF')}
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
                <span>{copy.pickBtn}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => void handleLoadDemo()}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.demoBtn}</span>
              </ToolButton>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
            <ToolToggle
              checked={options.enableXyCut}
              onChange={(v) => setOptions((o) => ({ ...o, enableXyCut: v }))}
              label={copy.optXyCut}
            />
            <ToolToggle
              checked={options.detectTables}
              onChange={(v) => setOptions((o) => ({ ...o, detectTables: v }))}
              label={copy.optTables}
            />
            <ToolToggle
              checked={options.stripHeadersFooters}
              onChange={(v) => setOptions((o) => ({ ...o, stripHeadersFooters: v }))}
              label={copy.optHeaders}
            />
            <ToolToggle
              checked={options.filterHiddenText}
              onChange={(v) => setOptions((o) => ({ ...o, filterHiddenText: v }))}
              label={copy.optFilterHidden}
            />
            <ToolToggle
              checked={options.keepOcrInvisibleLayer}
              onChange={(v) => setOptions((o) => ({ ...o, keepOcrInvisibleLayer: v }))}
              label={copy.optKeepOcr}
            />
            <ToolToggle
              checked={options.includePageBreaks}
              onChange={(v) => setOptions((o) => ({ ...o, includePageBreaks: v }))}
              label={copy.optPageBreaks}
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-semibold text-[var(--pt-danger)]">{errorMsg}</p>
          )}
        </div>
      )}

      {doc && (
        <>
          {/* Metrics Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatTile
              label={copy.statPages}
              value={`${doc.processedPages}/${doc.pageCount}`}
            />
            <StatTile label={copy.statBlocks} value={String(doc.totalElements)} />
            <StatTile label={copy.statTables} value={String(doc.totalTables)} />
            <StatTile
              label={copy.statHidden}
              value={`${doc.totalHiddenFiltered} / ${doc.totalPromptInjectionAlerts}`}
              sub={doc.totalPromptInjectionAlerts > 0 ? copy.securityPromptBadge : undefined}
            />
            <StatTile label={copy.statSpeed} value={`${doc.elapsedMs} ms`} />
          </div>

          {/* Prompt Injection / Hidden Text Alert Banner */}
          {doc.totalHiddenFiltered > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-4 py-3"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pt-danger)]" />
                <div className="text-xs leading-relaxed text-[var(--pt-ink)]">
                  <span className="font-bold">
                    {copy.securityAlertTitle(doc.totalHiddenFiltered)}
                  </span>
                  {doc.totalPromptInjectionAlerts > 0 && (
                    <span className="ml-2 inline-block rounded bg-[var(--pt-danger)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                      {copy.securityPromptBadge} ×{doc.totalPromptInjectionAlerts}
                    </span>
                  )}
                </div>
              </div>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => setActiveTab('security')}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{copy.tabSecurity}</span>
              </ToolButton>
            </div>
          )}

          {/* Scanned Page OCR Hint */}
          {doc.scannedPageNumbers.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-3"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex items-start gap-2.5 text-xs text-[var(--pt-ink-soft)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                <span>{copy.scannedBanner(doc.scannedPageNumbers.join(', '))}</span>
              </div>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (pdfBytes) {
                    stageFileRelay({
                      files: [createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')],
                      targetToolId: 'pdf-ocr',
                      fromToolId: 'pdf-to-markdown',
                    })
                  }
                  void navigate({ to: '/tools/$toolId', params: { toolId: 'pdf-ocr' } })
                }}
              >
                <ScanText className="h-3.5 w-3.5" />
                <span>{copy.openOcrBtn}</span>
              </ToolButton>
            </div>
          )}

          {/* Split Workbench: Left Annotated PDF + Right AI-Ready Output */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
            {/* Left: Annotated PDF Visual Inspector */}
            <ToolPanel
              className="xl:col-span-5"
              eyebrow={copy.previewEyebrow}
              title={copy.previewTitle}
            >
              {currentPageData && (
                <div className="space-y-3">
                  {/* Page & Overlay Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        disabled={activePage <= 1}
                        onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </ToolButton>
                      <span className="px-1.5 pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink)]">
                        {copy.pageOf(currentPageData.page, doc.processedPages)}
                      </span>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        disabled={activePage >= doc.processedPages}
                        onClick={() =>
                          setActivePage((p) => Math.min(doc.processedPages, p + 1))
                        }
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolBadge tone="accent">
                        {copy.columnsBadge(currentPageData.columnCount)}
                      </ToolBadge>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowBoxes((v) => !v)}
                        data-active={showBoxes}
                        className="pt-tab cursor-pointer px-2 py-1 text-[0.75rem]"
                      >
                        {copy.showBoxes}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOrder((v) => !v)}
                        data-active={showOrder}
                        className="pt-tab cursor-pointer px-2 py-1 text-[0.75rem]"
                      >
                        {copy.showOrder}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowHiddenOverlay((v) => !v)}
                        data-active={showHiddenOverlay}
                        className="pt-tab cursor-pointer px-2 py-1 text-[0.75rem]"
                      >
                        {copy.showHidden}
                      </button>
                    </div>
                  </div>

                  {/* Color Legend */}
                  <div className="flex flex-wrap items-center gap-3 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#d97706]" />
                      {copy.legendHeading}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#059669]" />
                      {copy.legendTable}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#2563eb]" />
                      {copy.legendList}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#64748b]" />
                      {copy.legendPara}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#dc2626] bg-[#dc2626]/20" />
                      {copy.legendHidden}
                    </span>
                  </div>

                  {/* PDF Canvas + SVG Bounding Box Overlay */}
                  <div
                    className="relative overflow-hidden border border-[var(--pt-border)] bg-white"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <canvas ref={canvasRef} className="block h-auto w-full" />

                    {(showBoxes || showHiddenOverlay) && (
                      <svg
                        viewBox={`0 0 ${currentPageData.width} ${currentPageData.height}`}
                        className="absolute inset-0 h-full w-full"
                        preserveAspectRatio="none"
                      >
                        {showBoxes &&
                          currentPageData.elements.map((el) => {
                            const [l, b, r, t] = el.bbox
                            const svgY = currentPageData.height - t
                            const w = Math.max(4, r - l)
                            const h = Math.max(4, t - b)
                            const style = ELEMENT_COLORS[el.type]
                            const isSelected = selectedElId === el.id
                            return (
                              <g
                                key={el.id}
                                className="cursor-pointer"
                                onClick={() =>
                                  setSelectedElId((prev) => (prev === el.id ? null : el.id))
                                }
                              >
                                <rect
                                  x={l}
                                  y={svgY}
                                  width={w}
                                  height={h}
                                  fill={style.fill}
                                  stroke={style.stroke}
                                  strokeWidth={isSelected ? 2.5 : 1.2}
                                  rx={2}
                                />
                                {showOrder && (
                                  <g>
                                    <rect
                                      x={Math.max(0, l - 1)}
                                      y={Math.max(0, svgY - 12)}
                                      width={el.order >= 10 ? 18 : 14}
                                      height={12}
                                      rx={2}
                                      fill={style.badge}
                                    />
                                    <text
                                      x={Math.max(0, l - 1) + (el.order >= 10 ? 9 : 7)}
                                      y={Math.max(0, svgY - 12) + 9}
                                      textAnchor="middle"
                                      fontSize="8.5"
                                      fontWeight="700"
                                      fill="#ffffff"
                                      fontFamily="monospace"
                                    >
                                      {el.order}
                                    </text>
                                  </g>
                                )}
                              </g>
                            )
                          })}

                        {showHiddenOverlay &&
                          currentPageData.hiddenFindings.map((h) => {
                            const [l, b, r, t] = h.bbox
                            // Only draw boxes that intersect the visible canvas
                            if (r < 0 || l > currentPageData.width || t < 0 || b > currentPageData.height) {
                              return null
                            }
                            const cl = Math.max(0, l)
                            const cr = Math.min(currentPageData.width, Math.max(cl + 24, r))
                            const ct = Math.min(currentPageData.height, Math.max(b + 12, t))
                            const cb = Math.max(0, b)
                            const svgY = currentPageData.height - ct
                            return (
                              <rect
                                key={h.id}
                                x={cl}
                                y={svgY}
                                width={Math.max(12, cr - cl)}
                                height={Math.max(10, ct - cb)}
                                fill="rgba(220, 38, 38, 0.16)"
                                stroke="#dc2626"
                                strokeWidth={1.6}
                                strokeDasharray="4 2"
                                rx={2}
                              />
                            )
                          })}
                      </svg>
                    )}
                  </div>

                  {/* Selected Element Inspector */}
                  {selectedElement && (
                    <div
                      className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3 text-xs"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[var(--pt-ink)]">
                          #{selectedElement.order} · {selectedElement.type.toUpperCase()}
                          {selectedElement.level ? ` (H${selectedElement.level})` : ''}
                        </span>
                        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {copy.bboxLabel}: [{selectedElement.bbox.join(', ')}]
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-3 font-mono text-[0.75rem] text-[var(--pt-ink-soft)]">
                        {selectedElement.text}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </ToolPanel>

            {/* Right: Output Tabs + AI Pipeline Relay */}
            <ToolPanel
              className="xl:col-span-7"
              eyebrow={copy.outputEyebrow}
              title={copy.outputTitle}
            >
              <div className="space-y-4">
                {/* Tab Bar + Copy / Download */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['markdown', copy.tabMarkdown],
                        ['json', copy.tabJson],
                        ['html', copy.tabHtml],
                        [
                          'security',
                          `${copy.tabSecurity}${doc.totalHiddenFiltered > 0 ? ` (${doc.totalHiddenFiltered})` : ''}`,
                        ],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        data-active={activeTab === id}
                        className="pt-tab cursor-pointer px-3 py-1.5 text-xs"
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeTab !== 'security' && (
                    <div className="flex items-center gap-1.5">
                      <CopyButton value={activeOutputText} />
                      <ToolButton variant="secondary" size="sm" onClick={handleDownload}>
                        <Download className="h-3.5 w-3.5" />
                        <span>
                          {copy.downloadBtn(
                            activeTab === 'json' ? 'json' : activeTab === 'html' ? 'html' : 'md',
                          )}
                        </span>
                      </ToolButton>
                    </div>
                  )}
                </div>

                {/* Output Content */}
                {activeTab !== 'security' ? (
                  <ToolTextarea
                    value={activeOutputText}
                    readOnly
                    rows={22}
                    className="font-mono text-xs leading-relaxed"
                  />
                ) : (
                  <div className="space-y-3">
                    {allHiddenFindings.length === 0 &&
                    doc.metadataFindings.length === 0 &&
                    doc.annotationFindings.length === 0 ? (
                      <div
                        className="flex items-start gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-4"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pt-success)]" />
                        <div>
                          <p className="text-sm font-bold text-[var(--pt-ink)]">
                            {copy.securityCleanTitle}
                          </p>
                          <p className="mt-1 text-xs text-[var(--pt-ink-soft)]">
                            {copy.securityCleanDesc}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {allHiddenFindings.map((f) => (
                          <div
                            key={f.id}
                            className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5"
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ToolBadge
                                tone={f.suspiciousPromptInjection ? 'accent' : 'neutral'}
                              >
                                {f.suspiciousPromptInjection
                                  ? copy.securityPromptBadge
                                  : copy.securityHiddenBadge}
                              </ToolBadge>
                              <span className="pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                                Page {f.page} · {f.fontSize}pt · bbox [{f.bbox.join(', ')}]
                              </span>
                              {f.matchedRule && (
                                <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-danger)]">
                                  · {f.matchedRule}
                                </span>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {f.reasons.map((r) => (
                                <span
                                  key={r}
                                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] text-[var(--pt-ink-soft)]"
                                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                                >
                                  {copy.reasonLabels[r]}
                                </span>
                              ))}
                            </div>
                            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words bg-[var(--pt-surface-alt)] p-2.5 font-mono text-xs text-[var(--pt-ink)]">
                              {f.text}
                            </pre>
                          </div>
                        ))}

                        {doc.metadataFindings.length > 0 && (
                          <div className="space-y-1.5 pt-2">
                            <div className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)] uppercase">
                              {copy.securityMetaSection}
                            </div>
                            {doc.metadataFindings.map((m) => (
                              <div
                                key={`${m.field}-${m.value.slice(0, 20)}`}
                                className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-2.5 text-xs"
                              >
                                <span className="font-bold">{m.field}:</span> {m.value}
                              </div>
                            ))}
                          </div>
                        )}

                        {doc.annotationFindings.length > 0 && (
                          <div className="space-y-1.5 pt-2">
                            <div className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)] uppercase">
                              {copy.securityAnnSection}
                            </div>
                            {doc.annotationFindings.map((a, idx) => (
                              <div
                                key={`${a.page}-${idx}`}
                                className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-2.5 text-xs"
                              >
                                <span className="font-bold">
                                  Page {a.page} ({a.subtype}):
                                </span>{' '}
                                {a.text}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 1-Click Local AI Pipeline Relay */}
                <div className="border-t border-[var(--pt-border-subtle)] pt-3.5">
                  <div className="mb-2 pt-mono text-[0.75rem] font-bold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.relayLabel}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleRelay('rag-chunk-visualizer')}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>{copy.relayRag}</span>
                      <ArrowRight className="h-3 w-3" />
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleRelay('airlock')}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>{copy.relayAirlock}</span>
                      <ArrowRight className="h-3 w-3" />
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleRelay('llm-token-counter')}
                    >
                      <FileCode2 className="h-3.5 w-3.5" />
                      <span>{copy.relayTokens}</span>
                      <ArrowRight className="h-3 w-3" />
                    </ToolButton>
                  </div>
                </div>
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
