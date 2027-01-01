import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FilePlus2,
  FileText,
  GripVertical,
  Image as ImageIcon,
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
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import {
  DocxEngineError,
  type DocxSeparatorMode,
  type ParsedDocxFile,
  buildSampleDocxFiles,
  mergeDocxDocuments,
  parseDocxFile,
} from '#/tools/office/docxMergeEngine'
import {
  ensureExtension,
  formatOfficeBytes,
  makeDefaultOfficeFilename,
} from '#/tools/office/officeShared'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'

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
    selectAll: string
    queueTitle: string
    queueEyebrow: string
    settingsTitle: string
    settingsEyebrow: string
    separatorLabel: string
    sepPageBreak: string
    sepBlankLine: string
    sepNone: string
    sepPageBreakHint: string
    sepBlankLineHint: string
    sepNoneHint: string
    outputNameLabel: string
    docTitleLabel: string
    docTitlePlaceholder: string
    mergeBtn: string
    mergingBtn: string
    downloadLast: string
    statDocs: string
    statWords: string
    statParas: string
    statOutputSize: string
    wordsLabel: (n: number) => string
    parasLabel: (n: number) => string
    imagesLabel: (n: number) => string
    mergedSuccess: (docs: number, size: string) => string
    legacyDocError: (name: string) => string
    loadError: (name: string) => string
    mergeError: string
    moveUp: string
    moveDown: string
    remove: string
    dragHint: string
    deckBadge: string
    busBadge: string
  }
> = {
  en: {
    dropTitle: 'Drop Word (.docx) documents here to merge',
    dropSub: 'Combine multiple Word files in order while preserving styles, bullet lists, hyperlinks, and embedded images',
    pickFiles: 'Add DOCX Files',
    loadDemo: 'Load Sample DOCX',
    clearAll: 'Clear Queue',
    sortAZ: 'Sort A–Z',
    reverseOrder: 'Reverse',
    selectAll: 'Select All',
    queueTitle: 'Document Merge Queue',
    queueEyebrow: 'DRAG TO REORDER · PRESERVES STYLES, LISTS & IMAGES',
    settingsTitle: 'Merge Output',
    settingsEyebrow: 'DOCX COMPILER',
    separatorLabel: 'Between Documents',
    sepPageBreak: 'Page Break',
    sepBlankLine: 'Blank Line',
    sepNone: 'Continuous',
    sepPageBreakHint: 'Starts each merged document on a fresh page.',
    sepBlankLineHint: 'Inserts a single empty paragraph between documents.',
    sepNoneHint: 'Appends paragraphs directly without extra breaks.',
    outputNameLabel: 'Output Filename',
    docTitleLabel: 'Document Title (optional)',
    docTitlePlaceholder: 'e.g. Combined Project Report',
    mergeBtn: 'Merge & Download DOCX',
    mergingBtn: 'Merging DOCX…',
    downloadLast: 'Download Merged DOCX Again',
    statDocs: 'Selected Docs',
    statWords: 'Total Words',
    statParas: 'Paragraphs',
    statOutputSize: 'Merged Size',
    wordsLabel: (n) => `${n.toLocaleString()} words`,
    parasLabel: (n) => `${n} para`,
    imagesLabel: (n) => `${n} img`,
    mergedSuccess: (docs, size) => `Merged ${docs} documents successfully (${size}). Download started.`,
    legacyDocError: (name) =>
      `"${name}" is a legacy binary .doc file. Open it in Word / Pages / WPS and Save As .docx first.`,
    loadError: (name) => `Could not read "${name}". Make sure it is a valid, uncorrupted .docx document.`,
    mergeError: 'Merge failed. One of the .docx documents may be corrupted or unsupported.',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    dragHint: 'Drag rows or use arrows to set final order; uncheck any document to skip it',
    deckBadge: 'DOCX MERGE QUEUE',
    busBadge: 'N → 1 DOCX',
  },
  'zh-CN': {
    dropTitle: '拖入多个 Word (.docx) 文档进行合并',
    dropSub: '按顺序拼接多个 Word 文档，自动重映射样式、编号列表、超链接与内嵌图片，支持自定义文档分隔符',
    pickFiles: '添加 DOCX 文件',
    loadDemo: '加载示例 DOCX',
    clearAll: '清空列表',
    sortAZ: '按文件名排序',
    reverseOrder: '倒序排列',
    selectAll: '全部勾选',
    queueTitle: '待合并 Word 文档队列',
    queueEyebrow: '拖拽调整顺序 · 保留样式、列表与图片',
    settingsTitle: '导出设置',
    settingsEyebrow: 'DOCX 合成',
    separatorLabel: '文档衔接方式',
    sepPageBreak: '分页符',
    sepBlankLine: '空行分隔',
    sepNone: '无缝衔接',
    sepPageBreakHint: '在每份文档之间插入换页符，各自从新页开始。',
    sepBlankLineHint: '在每份文档之间插入一个空白段落。',
    sepNoneHint: '直接紧接着上一份文档末尾继续拼接内容。',
    outputNameLabel: '输出文件名',
    docTitleLabel: '文档标题（可选元数据）',
    docTitlePlaceholder: '例如：年度项目汇总报告',
    mergeBtn: '合并并下载 DOCX',
    mergingBtn: '正在合并…',
    downloadLast: '重新下载合并结果',
    statDocs: '已选文档',
    statWords: '总字数',
    statParas: '段落数',
    statOutputSize: '输出体积',
    wordsLabel: (n) => `${n.toLocaleString()} 字`,
    parasLabel: (n) => `${n} 段`,
    imagesLabel: (n) => `${n} 图`,
    mergedSuccess: (docs, size) => `合并完成！共 ${docs} 份文档（${size}），已开始下载。`,
    legacyDocError: (name) =>
      `“${name}” 是旧版二进制 .doc 格式。请先在 Word 或 WPS 中另存为 .docx 后再合并。`,
    loadError: (name) => `无法解析 “${name}”，请确认它是未损坏的 .docx 文档。`,
    mergeError: '合并失败：部分 .docx 文件可能结构异常或已损坏。',
    moveUp: '上移',
    moveDown: '下移',
    remove: '移除',
    dragHint: '拖拽卡片或点击上下箭头调整顺序，取消勾选可临时跳过该文档',
    deckBadge: 'DOCX 合并队列',
    busBadge: 'N → 1 DOCX',
  },
  ja: {
    dropTitle: 'Word (.docx) ファイルをドロップして結合',
    dropSub: 'スタイル・箇条書き・リンク・埋め込み画像を保持したまま複数の Word 文書を1つに結合',
    pickFiles: 'DOCX を追加',
    loadDemo: 'サンプル DOCX を読込',
    clearAll: 'すべてクリア',
    sortAZ: '名前順',
    reverseOrder: '逆順',
    selectAll: 'すべて選択',
    queueTitle: '文書結合キュー',
    queueEyebrow: 'ドラッグで並び替え・書式と画像を保持',
    settingsTitle: '出力設定',
    settingsEyebrow: 'DOCX 結合',
    separatorLabel: '文書間の区切り',
    sepPageBreak: '改ページ',
    sepBlankLine: '空行',
    sepNone: '連続結合',
    sepPageBreakHint: '各文書を新しいページから開始します。',
    sepBlankLineHint: '文書間に空の段落を1行挿入します。',
    sepNoneHint: '区切りを入れずに本文を連続結合します。',
    outputNameLabel: '出力ファイル名',
    docTitleLabel: '文書タイトル（任意）',
    docTitlePlaceholder: '例：統合プロジェクト報告書',
    mergeBtn: '結合して DOCX をダウンロード',
    mergingBtn: 'DOCX を結合中…',
    downloadLast: '結合済み DOCX を再ダウンロード',
    statDocs: '選択文書数',
    statWords: '合計文字/語数',
    statParas: '段落数',
    statOutputSize: '結合サイズ',
    wordsLabel: (n) => `${n.toLocaleString()} 語`,
    parasLabel: (n) => `${n} 段落`,
    imagesLabel: (n) => `画像 ${n}`,
    mergedSuccess: (docs, size) => `${docs} 件の文書を結合しました（${size}）。ダウンロードを開始しました。`,
    legacyDocError: (name) =>
      `「${name}」は旧形式のバイナリ .doc ファイルです。Word 等で .docx に保存し直してください。`,
    loadError: (name) => `「${name}」を読み込めませんでした。有効な .docx ファイルか確認してください。`,
    mergeError: '結合に失敗しました。破損した .docx ファイルが含まれている可能性があります。',
    moveUp: '上へ',
    moveDown: '下へ',
    remove: '削除',
    dragHint: 'ドラッグまたは矢印で結合順を変更、チェックで対象を切替できます',
    deckBadge: 'DOCX 結合キュー',
    busBadge: 'N → 1 DOCX',
  },
}

export function WordMergerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const colorCounterRef = useRef(0)
  const loadRunIdRef = useRef(0)
  const dragDepthRef = useRef(0)

  const [docs, setDocs] = useState<ParsedDocxFile[]>([])
  const [separator, setSeparator] = useState<DocxSeparatorMode>('page-break')
  const [outputName, setOutputName] = useState('word-panetool.docx')
  const outputNameEditedRef = useRef(false)
  const [docTitle, setDocTitle] = useState('')

  useEffect(() => {
    if (!outputNameEditedRef.current) {
      setOutputName(makeDefaultOfficeFilename('word', '.docx'))
    }
  }, [])
  const [draggingFiles, setDraggingFiles] = useState(false)
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [lastMerged, setLastMerged] = useState<{
    blob: Blob
    filename: string
    docs: number
    size: number
  } | null>(null)

  const selectedDocs = useMemo(() => docs.filter((d) => d.selected), [docs])

  const totals = useMemo(() => {
    let words = 0
    let paras = 0
    let inputBytes = 0
    for (const d of selectedDocs) {
      words += d.wordCount
      paras += d.paragraphCount
      inputBytes += d.size
    }
    return { words, paras, inputBytes }
  }, [selectedDocs])

  const invalidateOutput = () => {
    setLastMerged(null)
    setStatusMsg(null)
  }

  const ingestBuffers = async (entries: Array<{ name: string; buffer: ArrayBuffer }>) => {
    const runId = ++loadRunIdRef.current
    setLoadingFiles(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const added: ParsedDocxFile[] = []
      const errors: string[] = []

      for (const entry of entries) {
        try {
          const parsed = await parseDocxFile(entry.name, entry.buffer, colorCounterRef.current++)
          added.push(parsed)
        } catch (err) {
          if (err instanceof DocxEngineError && err.code === 'LEGACY_DOC') {
            errors.push(copy.legacyDocError(entry.name))
          } else {
            errors.push(copy.loadError(entry.name))
          }
        }
      }

      if (runId !== loadRunIdRef.current) return
      if (added.length > 0) {
        setDocs((prev) => [...prev, ...added])
        invalidateOutput()
      }
      if (errors.length > 0) {
        setErrorMsg(errors[0])
      }
    } finally {
      if (runId === loadRunIdRef.current) setLoadingFiles(false)
    }
  }

  const handleFiles = async (fileList: FileList | File[]) => {
    const list = Array.from(fileList).filter(
      (f) => /\.(docx|doc)$/i.test(f.name) || f.type.includes('wordprocessingml') || f.type === 'application/msword',
    )
    if (list.length === 0) return
    const buffers = await Promise.all(
      list.map(async (f) => ({ name: f.name, buffer: await f.arrayBuffer() })),
    )
    await ingestBuffers(buffers)
  }

  const handleLoadDemo = async () => {
    setLoadingFiles(true)
    setErrorMsg(null)
    try {
      const samples = await buildSampleDocxFiles()
      await ingestBuffers(samples)
    } finally {
      setLoadingFiles(false)
    }
  }

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= docs.length || from === to) return
    setDocs((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
    invalidateOutput()
  }

  const toggleDoc = (id: string) => {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, selected: !d.selected } : d)))
    invalidateOutput()
  }

  const removeDoc = (id: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== id))
    invalidateOutput()
  }

  const handleMerge = async () => {
    if (selectedDocs.length === 0 || busy) return
    setBusy(true)
    setProgress(8)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const blob = await mergeDocxDocuments(selectedDocs, {
        separator,
        title: docTitle.trim() || undefined,
        onProgress: setProgress,
      })
      const finalName = ensureExtension(
        outputName,
        '.docx',
        makeDefaultOfficeFilename('word', '.docx'),
      )
      setLastMerged({
        blob,
        filename: finalName,
        docs: selectedDocs.length,
        size: blob.size,
      })
      downloadBlob(blob, finalName, { unique: false })
      setStatusMsg(copy.mergedSuccess(selectedDocs.length, formatOfficeBytes(blob.size)))
    } catch {
      setErrorMsg(copy.mergeError)
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }

  useRelayedFiles('word-merger', (relayed) => {
    const wordFiles = relayed.filter(
      (f) => /\.(docx|doc)$/i.test(f.name) || f.type.includes('wordprocessingml'),
    )
    if (wordFiles.length > 0) void handleFiles(wordFiles)
  })

  const renderSeparatorPills = () => (
    <div className="grid grid-cols-3 gap-1.5">
      {(
        [
          { id: 'page-break' as const, label: copy.sepPageBreak },
          { id: 'blank-line' as const, label: copy.sepBlankLine },
          { id: 'none' as const, label: copy.sepNone },
        ]
      ).map((opt) => {
        const active = separator === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setSeparator(opt.id)
              invalidateOutput()
            }}
            className={cn(
              'cursor-pointer rounded-[var(--pt-radius-input)] border px-2 py-2 text-xs font-semibold transition-all',
              active
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )

  const sepHint =
    separator === 'page-break'
      ? copy.sepPageBreakHint
      : separator === 'blank-line'
        ? copy.sepBlankLineHint
        : copy.sepNoneHint

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="docx"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFiles(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDraggingFiles(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFiles(false)
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(e.dataTransfer.files)
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFiles(e.target.files)
          }
          e.target.value = ''
        }}
      />

      {draggingFiles && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <FileText className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — DOCX Merge Deck */}
      {docs.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Multi-DOCX Stack Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.deckBadge}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  MULTI-DOCX
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex flex-1 items-center justify-between gap-2">
                  {[
                    {
                      idx: '#1',
                      name: '01-summary.docx',
                      accent: '#F5326F',
                      kind: 'prose' as const,
                    },
                    {
                      idx: '#2',
                      name: '02-plan.docx',
                      accent: '#8457EA',
                      kind: 'list' as const,
                    },
                    {
                      idx: '#3',
                      name: '03-annex.docx',
                      accent: '#10A8CB',
                      kind: 'media' as const,
                    },
                  ].map((doc, i) => (
                    <div key={doc.idx} className="flex min-w-0 flex-1 items-center gap-2">
                      <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                        {/* A4-proportioned miniature page with folded corner */}
                        <div className="relative flex aspect-[210/250] w-full max-w-[126px] flex-col overflow-hidden rounded-md border border-[var(--pt-border-strong)] bg-[var(--pt-surface)] shadow-sm transition-transform group-hover:-translate-y-0.5">
                          {/* Dog-ear corner fold */}
                          <div
                            className="pointer-events-none absolute top-0 right-0 h-4 w-4 border-b border-l border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                            style={{ clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }}
                            aria-hidden="true"
                          />
                          <div className="flex flex-1 p-2.5">
                            {doc.kind === 'prose' && (
                              <svg viewBox="0 0 92 108" className="h-full w-full" aria-hidden="true">
                                <rect x="2" y="4" width="24" height="4" rx="1.5" fill={doc.accent} />
                                <rect x="2" y="13" width="66" height="6.5" rx="1.5" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.82" />
                                <rect x="2" y="25" width="84" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                <rect x="2" y="32" width="88" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                <rect x="2" y="39" width="72" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                {/* Callout quote block */}
                                <rect x="2" y="50" width="3" height="22" rx="1.5" fill={doc.accent} />
                                <rect x="9" y="52" width="74" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.62" />
                                <rect x="9" y="59" width="64" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                <rect x="9" y="66" width="52" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                <rect x="2" y="81" width="84" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.38" />
                                <rect x="2" y="88" width="76" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.38" />
                                <rect x="2" y="95" width="48" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.38" />
                              </svg>
                            )}
                            {doc.kind === 'list' && (
                              <svg viewBox="0 0 92 108" className="h-full w-full" aria-hidden="true">
                                <rect x="2" y="4" width="52" height="6" rx="1.5" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.82" />
                                {/* Bulleted list */}
                                <circle cx="6" cy="21" r="2.3" fill={doc.accent} />
                                <rect x="13" y="19" width="68" height="3.4" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.55" />
                                <circle cx="6" cy="31" r="2.3" fill={doc.accent} />
                                <rect x="13" y="29" width="58" height="3.4" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.55" />
                                <circle cx="6" cy="41" r="2.3" fill={doc.accent} />
                                <rect x="13" y="39" width="72" height="3.4" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.55" />
                                {/* Embedded table wireframe */}
                                <rect x="2" y="53" width="88" height="10" rx="1.5" fill={doc.accent} opacity="0.22" />
                                <rect x="2" y="53" width="88" height="44" rx="2" fill="none" stroke="currentColor" strokeWidth="1" className="text-[var(--pt-border-strong)]" />
                                <line x1="2" y1="63" x2="90" y2="63" stroke="currentColor" strokeWidth="1" className="text-[var(--pt-border-strong)]" />
                                <line x1="2" y1="75" x2="90" y2="75" stroke="currentColor" strokeWidth="0.8" className="text-[var(--pt-border)]" />
                                <line x1="2" y1="86" x2="90" y2="86" stroke="currentColor" strokeWidth="0.8" className="text-[var(--pt-border)]" />
                                <line x1="42" y1="53" x2="42" y2="97" stroke="currentColor" strokeWidth="0.8" className="text-[var(--pt-border)]" />
                              </svg>
                            )}
                            {doc.kind === 'media' && (
                              <svg viewBox="0 0 92 108" className="h-full w-full" aria-hidden="true">
                                <rect x="2" y="4" width="58" height="6" rx="1.5" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.82" />
                                {/* Embedded figure box */}
                                <rect x="2" y="16" width="88" height="42" rx="3" fill={doc.accent} opacity="0.15" stroke={doc.accent} strokeWidth="1" strokeOpacity="0.45" />
                                <circle cx="22" cy="30" r="5" fill={doc.accent} opacity="0.65" />
                                <path d="M10 53 L34 35 L52 46 L67 36 L84 53 Z" fill={doc.accent} opacity="0.42" />
                                <rect x="2" y="65" width="44" height="3.2" rx="1" fill={doc.accent} opacity="0.65" />
                                <rect x="2" y="74" width="86" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                <rect x="2" y="81" width="80" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                                <rect x="2" y="88" width="66" height="3.2" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.48" />
                              </svg>
                            )}
                          </div>
                        </div>
                        <span className="max-w-full truncate pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)]">
                          {doc.name}
                        </span>
                      </div>

                      {/* Live join indicator reflecting chosen separator mode */}
                      {i < 2 && (
                        <div className="flex shrink-0 flex-col items-center justify-center gap-1 pb-5">
                          {separator === 'page-break' && (
                            <div className="flex h-16 flex-col items-center justify-between">
                              <div className="h-4 border-l border-dashed border-[var(--pt-accent)]" />
                              <span className="rounded bg-[var(--pt-accent-soft)] px-1 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]">
                                ⏎
                              </span>
                              <div className="h-4 border-l border-dashed border-[var(--pt-accent)]" />
                            </div>
                          )}
                          {separator === 'blank-line' && (
                            <span className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                              ¶
                            </span>
                          )}
                          {separator === 'none' && (
                            <span className="pt-mono text-xs font-bold text-[var(--pt-accent)]">
                              +
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                <FileText className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {copy.busBadge}
              </span>
            </div>

            {/* RIGHT CARD — Pre-load Output Spec Cartridge */}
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

              <ToolField label={copy.separatorLabel}>{renderSeparatorPills()}</ToolField>

              <ToolField label={copy.outputNameLabel}>
                <ToolInput
                  size="sm"
                  value={outputName}
                  onChange={(e) => {
                    outputNameEditedRef.current = true
                    setOutputName(e.target.value)
                  }}
                  placeholder="word-panetool-4x9p.docx"
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{outputName.trim() || 'word-panetool.docx'}</span>
                <span>
                  {separator === 'page-break'
                    ? copy.sepPageBreak
                    : separator === 'blank-line'
                      ? copy.sepBlankLine
                      : copy.sepNone}
                </span>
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
            {renderSeparatorPills()}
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

      {/* STATE 2: ACTIVE — Loaded DOCX Queue Workspace */}
      {docs.length > 0 && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--pt-ink)]">
                  {selectedDocs.length}/{docs.length} DOCX · {copy.wordsLabel(totals.words)}
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatOfficeBytes(totals.inputBytes)}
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statDocs} value={`${selectedDocs.length}/${docs.length}`} />
            <StatTile label={copy.statWords} value={totals.words.toLocaleString()} />
            <StatTile label={copy.statParas} value={totals.paras} />
            <StatTile
              label={copy.statOutputSize}
              value={lastMerged ? formatOfficeBytes(lastMerged.size) : '—'}
            />
          </div>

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
                    onClick={() => {
                      setDocs((prev) => prev.map((d) => ({ ...d, selected: true })))
                      invalidateOutput()
                    }}
                  >
                    {copy.selectAll}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDocs((prev) => [...prev].sort((a, b) => a.name.localeCompare(b.name)))
                      invalidateOutput()
                    }}
                  >
                    {copy.sortAZ}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDocs((prev) => [...prev].reverse())
                      invalidateOutput()
                    }}
                  >
                    {copy.reverseOrder}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDocs([])
                      outputNameEditedRef.current = false
                      setOutputName(makeDefaultOfficeFilename('word', '.docx'))
                      invalidateOutput()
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
                {docs.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null && dragIdx !== idx) moveItem(dragIdx, idx)
                      setDragIdx(null)
                    }}
                    onDragEnd={() => setDragIdx(null)}
                    className={cn(
                      'flex flex-col gap-3 rounded-[var(--pt-radius-input)] border p-3 transition-colors sm:flex-row sm:items-start',
                      dragIdx === idx
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                      !item.selected && 'opacity-55',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex flex-col items-center gap-1 text-[var(--pt-ink-muted)]">
                        <GripVertical className="h-4 w-4 cursor-grab" />
                        <span className="pt-mono text-[0.75rem] font-bold">#{idx + 1}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleDoc(item.id)}
                        aria-pressed={item.selected}
                        className={cn(
                          'flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors',
                          item.selected
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface)]',
                        )}
                      >
                        {item.selected && <Check className="h-3.5 w-3.5" />}
                      </button>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-sm font-semibold text-[var(--pt-ink)]">
                          {item.name}
                        </span>
                        <ToolBadge tone="neutral">{formatOfficeBytes(item.size)}</ToolBadge>
                        <ToolBadge tone="accent2">{copy.wordsLabel(item.wordCount)}</ToolBadge>
                        <ToolBadge tone="neutral">{copy.parasLabel(item.paragraphCount)}</ToolBadge>
                        {item.imageCount > 0 && (
                          <ToolBadge tone="neutral">
                            <ImageIcon className="h-3 w-3" />
                            {copy.imagesLabel(item.imageCount)}
                          </ToolBadge>
                        )}
                      </div>
                      <div className="rounded border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5">
                        <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                          {item.previewTitle}
                        </div>
                        {item.previewSnippet && (
                          <div className="mt-0.5 line-clamp-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {item.previewSnippet}
                          </div>
                        )}
                      </div>
                    </div>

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
                        disabled={idx === docs.length - 1}
                        title={copy.moveDown}
                        onClick={() => moveItem(idx, idx + 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        title={copy.remove}
                        onClick={() => removeDoc(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            </ToolPanel>

            {/* Output Controls */}
            <ToolPanel
              className="lg:col-span-4"
              eyebrow={copy.settingsEyebrow}
              title={copy.settingsTitle}
            >
              <div className="space-y-4">
                <ToolField label={copy.separatorLabel}>
                  {renderSeparatorPills()}
                  <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">{sepHint}</p>
                </ToolField>

                <ToolField label={copy.outputNameLabel}>
                  <ToolInput
                    size="sm"
                    value={outputName}
                    onChange={(e) => {
                      outputNameEditedRef.current = true
                      setOutputName(e.target.value)
                    }}
                    placeholder="word-panetool-4x9p.docx"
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

                {busy && progress > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                    <div
                      className="h-full bg-[var(--pt-accent)] transition-all duration-150"
                      style={{ width: `${Math.min(100, progress)}%` }}
                    />
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <ToolButton
                    variant="primary"
                    className="w-full"
                    disabled={busy || selectedDocs.length === 0}
                    onClick={() => void handleMerge()}
                  >
                    <FileText className="h-4 w-4" />
                    {busy ? copy.mergingBtn : copy.mergeBtn}
                  </ToolButton>

                  {lastMerged && (
                    <ToolButton
                      variant="secondary"
                      className="w-full"
                      onClick={() =>
                        downloadBlob(lastMerged.blob, lastMerged.filename, { unique: false })
                      }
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
        </>
      )}
    </div>
  )
}
