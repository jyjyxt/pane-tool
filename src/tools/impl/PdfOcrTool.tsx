import {
  Check,
  Copy,
  Download,
  FileText,
  ScanText,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { PdfPasswordGate } from '#/tools/pdf/PdfPasswordGate'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'
import {
  generateScannedDemoPdf,
  runPdfOcr,
  type OcrLanguageId,
  type OcrProgress,
  type PdfOcrResult,
} from '#/tools/pdf/pdfOcrEngine'
import { formatPdfBytes, stripPdfExt } from '#/tools/pdf/pdfSharedUtils'

const LANG_OPTIONS: Array<{ id: OcrLanguageId; label: string }> = [
  { id: 'eng', label: 'English (eng)' },
  { id: 'chi_sim', label: '简体中文 (chi_sim)' },
  { id: 'chi_tra', label: '繁體中文 (chi_tra)' },
  { id: 'jpn', label: '日本語 (jpn)' },
  { id: 'kor', label: '한국어 (kor)' },
  { id: 'deu', label: 'Deutsch (deu)' },
  { id: 'fra', label: 'Français (fra)' },
  { id: 'spa', label: 'Español (spa)' },
]

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    langLabel: string
    runBtn: string
    cancelBtn: string
    downloadPdfBtn: string
    copyTextBtn: string
    copiedBtn: string
    statPages: string
    statConfidence: string
    statChars: string
    statOutput: string
    progressLoading: string
    progressRender: (p: number, t: number) => string
    progressRecognize: (p: number, t: number, pct: number) => string
    progressMerge: string
    extractedTitle: string
    doneMsg: (pages: number, size: string) => string
    errPdf: string
  }
> = {
  en: {
    dropTitle: 'Drop a scanned PDF to make it searchable with OCR',
    dropSub: 'Recognizes text on image-only PDF pages via Tesseract.js and embeds a selectable, searchable text layer into the output PDF.',
    pickPdf: 'Choose Scanned PDF',
    loadDemo: 'Load Scanned Invoice Demo',
    langLabel: 'OCR Language',
    runBtn: 'Run OCR & Build Searchable PDF',
    cancelBtn: 'Stop',
    downloadPdfBtn: 'Download Searchable PDF',
    copyTextBtn: 'Copy Extracted Text',
    copiedBtn: 'Copied',
    statPages: 'Pages',
    statConfidence: 'Avg Confidence',
    statChars: 'Recognized Chars',
    statOutput: 'Output Size',
    progressLoading: 'Loading OCR language model…',
    progressRender: (p, t) => `Rendering page ${p}/${t}…`,
    progressRecognize: (p, t, pct) => `Recognizing page ${p}/${t} (${pct}%)…`,
    progressMerge: 'Assembling searchable PDF…',
    extractedTitle: 'Recognized Text Preview',
    doneMsg: (pages, sz) => `Searchable PDF ready (${pages} page(s), ${sz}).`,
    errPdf: 'Could not read or run OCR on this PDF.',
  },
  'zh-CN': {
    dropTitle: '拖入扫描版 PDF，OCR 识别并生成可搜索、可复制文字的 PDF',
    dropSub: '基于 Tesseract.js 识别纯图扫描页文字，自动写入透明文字层生成双层可搜索 PDF，并支持提取全文。',
    pickPdf: '选择扫描版 PDF',
    loadDemo: '加载扫描发票示例',
    langLabel: '识别语言',
    runBtn: '开始 OCR 识别并生成可搜索 PDF',
    cancelBtn: '停止',
    downloadPdfBtn: '下载可搜索 PDF',
    copyTextBtn: '复制识别全文',
    copiedBtn: '已复制',
    statPages: '总页数',
    statConfidence: '平均置信度',
    statChars: '识别字数',
    statOutput: '输出体积',
    progressLoading: '正在加载 OCR 语言模型…',
    progressRender: (p, t) => `正在渲染第 ${p}/${t} 页…`,
    progressRecognize: (p, t, pct) => `正在识别第 ${p}/${t} 页 (${pct}%)…`,
    progressMerge: '正在合成双层可搜索 PDF…',
    extractedTitle: '识别文本预览',
    doneMsg: (pages, sz) => `已生成双层可搜索 PDF（共 ${pages} 页，${sz}）。`,
    errPdf: '无法读取或识别此 PDF 文件。',
  },
  ja: {
    dropTitle: 'スキャン PDF をドロップして検索可能なテキスト付き PDF に変換',
    dropSub: 'Tesseract.js で画像ページを OCR 認識し、透明テキスト層を埋め込んだ検索・コピー可能な PDF を生成します。',
    pickPdf: 'スキャン PDF を選択',
    loadDemo: 'サンプル請求書を読込',
    langLabel: 'OCR 言語',
    runBtn: 'OCR を実行して検索可能 PDF を作成',
    cancelBtn: '停止',
    downloadPdfBtn: '検索可能 PDF を保存',
    copyTextBtn: '抽出テキストをコピー',
    copiedBtn: 'コピー済',
    statPages: 'ページ数',
    statConfidence: '平均信頼度',
    statChars: '認識文字数',
    statOutput: '出力サイズ',
    progressLoading: 'OCR 言語モデルを読み込み中…',
    progressRender: (p, t) => `${p}/${t} ページを描画中…`,
    progressRecognize: (p, t, pct) => `${p}/${t} ページを認識中 (${pct}%)…`,
    progressMerge: '検索可能 PDF を結合中…',
    extractedTitle: '認識テキストプレビュー',
    doneMsg: (pages, sz) => `検索可能 PDF（${pages} ページ、${sz}）を生成しました。`,
    errPdf: 'PDF の読み込みまたは OCR 処理に失敗しました。',
  },
}

export function PdfOcrTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const dragDepthRef = useRef(0)

  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [lockedPending, setLockedPending] = useState<{ name: string; bytes: Uint8Array } | null>(
    null,
  )

  const [language, setLanguage] = useState<OcrLanguageId>('eng')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<OcrProgress | null>(null)
  const [result, setResult] = useState<PdfOcrResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const loadBuffer = async (name: string, bytes: Uint8Array) => {
    abortRef.current?.abort()
    setErrorMsg(null)
    setResult(null)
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
    } catch {
      setErrorMsg(c.errPdf)
    }
  }

  const handleFile = async (file: File) => {
    await loadBuffer(file.name, new Uint8Array(await file.arrayBuffer()))
  }

  const handleFileRef = useRef(handleFile)
  handleFileRef.current = handleFile

  useRelayedFiles('pdf-ocr', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) void handleFileRef.current(f)
  })

  const startOcr = async () => {
    if (!pdfBytes || busy) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setBusy(true)
    setErrorMsg(null)
    setResult(null)
    try {
      const out = await runPdfOcr(
        pdfBytes,
        language,
        { dpi: 180, pdfTitle: stripPdfExt(fileName) },
        (p) => setProgress(p),
        controller.signal,
      )
      if (controller.signal.aborted) return
      setResult(out)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setErrorMsg(c.errPdf)
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false)
        setProgress(null)
      }
    }
  }

  const stopOcr = () => {
    abortRef.current?.abort()
    setBusy(false)
    setProgress(null)
  }

  const progressText = progress
    ? progress.stage === 'loading-engine'
      ? c.progressLoading
      : progress.stage === 'rendering'
        ? c.progressRender(progress.pageIndex, progress.totalPages)
        : progress.stage === 'recognizing'
          ? c.progressRecognize(progress.pageIndex, progress.totalPages, progress.pagePct)
          : c.progressMerge
    : null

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

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <ScanText className="h-8 w-8" />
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
              void loadBuffer(name, unlockedBytes)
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
                  <ScanText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  SEARCHABLE PDF OCR
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  TESSERACT · TEXT LAYER
                </span>
              </div>
              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="my-auto rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 font-mono text-xs text-[var(--pt-ink-muted)]">
                  <div className="text-[var(--pt-accent)] font-bold">INVOICE #INV-2026-8841</div>
                  <div className="mt-1">Bitmap Scan → Selectable Text PDF</div>
                </div>
                <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{c.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">{c.pickPdf} →</span>
                </div>
              </div>
            </button>

            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ScanText className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold uppercase text-[var(--pt-ink-soft)]">
                {language}
              </span>
            </div>

            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
              <ToolField label={c.langLabel}>
                <ToolSelect
                  size="sm"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as OcrLanguageId)}
                  className="w-full"
                >
                  {LANG_OPTIONS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
              <div className="border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                8 LANGUAGES · PDF + TXT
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
              <ScanText className="h-7 w-7 text-[var(--pt-accent)]" />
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
                void generateScannedDemoPdf().then((b) => loadBuffer('scanned-invoice-demo.pdf', b))
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>{c.loadDemo}</span>
            </ToolButton>
          </div>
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
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolSelect
                size="sm"
                value={language}
                disabled={busy}
                onChange={(e) => setLanguage(e.target.value as OcrLanguageId)}
                className="w-auto max-w-full"
              >
                {LANG_OPTIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </ToolSelect>
              <ToolButton
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statPages} value={pageCount} />
            <StatTile
              label={c.statConfidence}
              value={result ? `${result.avgConfidence.toFixed(1)}%` : '—'}
            />
            <StatTile
              label={c.statChars}
              value={result ? result.fullText.replace(/\s+/g, '').length : '—'}
            />
            <StatTile
              label={c.statOutput}
              value={result ? formatPdfBytes(result.searchablePdfBytes.byteLength) : '—'}
            />
          </div>

          <ToolPanel>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <ToolButton
                  variant="primary"
                  disabled={busy}
                  onClick={() => void startOcr()}
                >
                  <ScanText className="h-4 w-4" />
                  <span>{c.runBtn}</span>
                </ToolButton>

                {busy && (
                  <ToolButton variant="secondary" onClick={stopOcr}>
                    <Square className="h-3.5 w-3.5" />
                    <span>{c.cancelBtn}</span>
                  </ToolButton>
                )}

                {result && (
                  <>
                    <ToolButton
                      variant="secondary"
                      onClick={() => {
                        const outName = `${stripPdfExt(fileName)}-searchable.pdf`
                        downloadBlob(
                          new Blob([new Uint8Array(result.searchablePdfBytes)], {
                            type: 'application/pdf',
                          }),
                          outName,
                        )
                      }}
                    >
                      <Download className="h-4 w-4" />
                      <span>{c.downloadPdfBtn}</span>
                    </ToolButton>

                    <ToolButton
                      variant="ghost"
                      onClick={() => {
                        void navigator.clipboard?.writeText(result.fullText)
                        setCopied(true)
                        window.setTimeout(() => setCopied(false), 1800)
                      }}
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      <span>{copied ? c.copiedBtn : c.copyTextBtn}</span>
                    </ToolButton>
                  </>
                )}
              </div>

              {progressText && (
                <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs text-[var(--pt-ink)]">
                  <ToolBadge tone="accent">OCR</ToolBadge>
                  <span>{progressText}</span>
                </div>
              )}

              {result && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="pt-label">{c.extractedTitle}</span>
                    <span className="text-xs text-[var(--pt-success)]">
                      {c.doneMsg(result.pages.length, formatPdfBytes(result.searchablePdfBytes.byteLength))}
                    </span>
                  </div>
                  <ToolTextarea
                    readOnly
                    value={result.fullText}
                    rows={10}
                    className="w-full pt-mono text-xs"
                  />
                </div>
              )}

              {errorMsg && (
                <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
                  {errorMsg}
                </div>
              )}
            </div>
          </ToolPanel>

          <PdfRelayBar
            currentToolId="pdf-ocr"
            getPdfFile={() => {
              if (result) {
                return createPdfFileFromBytes(
                  result.searchablePdfBytes,
                  `${stripPdfExt(fileName)}-searchable.pdf`,
                )
              }
              return createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')
            }}
          />
        </>
      )}
    </div>
  )
}
