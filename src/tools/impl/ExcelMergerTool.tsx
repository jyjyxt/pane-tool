import {
  ArrowDown,
  ArrowUp,
  Columns3,
  Download,
  FilePlus2,
  FileSpreadsheet,
  GripVertical,
  Layers,
  Rows3,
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
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import {
  ExcelEngineError,
  type ExcelMergeMode,
  type ExcelOutputFormat,
  type ParsedSpreadsheetFile,
  buildSampleWorkbooks,
  mergeSpreadsheets,
  parseSpreadsheetFile,
} from '#/tools/office/excelMergeEngine'
import {
  ensureExtension,
  formatOfficeBytes,
  makeDefaultOfficeFilename,
  stripOfficeExt,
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
    queueTitle: string
    queueEyebrow: string
    settingsTitle: string
    settingsEyebrow: string
    modeLabel: string
    modeSeparate: string
    modeRows: string
    modeColumns: string
    modeSeparateHint: string
    modeRowsHint: string
    modeColumnsHint: string
    formatLabel: string
    csvSeparateNote: string
    skipDupHeaders: string
    addSourceCol: string
    sourceColHeader: string
    prefixSheetName: string
    boldHeader: string
    freezeHeader: string
    outputNameLabel: string
    mergeBtn: (fmt: string) => string
    mergingBtn: string
    downloadLast: string
    statFiles: string
    statSheets: string
    statRows: string
    statOutputSize: string
    sheetsCount: (selected: number, total: number) => string
    rowsColsLabel: (r: number, c: number) => string
    headersPreview: string
    mergedSuccess: (sheets: number, rows: number, size: string) => string
    legacyXlsError: (name: string) => string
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
    dropTitle: 'Drop Excel (.xlsx) or CSV / TSV files here to merge',
    dropSub: 'Combine workbooks as separate sheets, append rows vertically with smart header deduplication, or join columns side by side',
    pickFiles: 'Add Excel / CSV',
    loadDemo: 'Load Sample XLSX',
    clearAll: 'Clear Queue',
    sortAZ: 'Sort A–Z',
    reverseOrder: 'Reverse',
    queueTitle: 'Workbook Queue & Sheet Selection',
    queueEyebrow: 'DRAG TO REORDER · CLICK SHEET TABS TO INCLUDE OR SKIP',
    settingsTitle: 'Merge Output',
    settingsEyebrow: 'XLSX / CSV COMPILER',
    modeLabel: 'Merge Mode',
    modeSeparate: 'Separate Sheets',
    modeRows: 'Append Rows',
    modeColumns: 'Side-by-Side',
    modeSeparateHint: 'Keeps every selected worksheet as its own tab in one .xlsx workbook.',
    modeRowsHint: 'Stacks rows vertically into one consolidated table.',
    modeColumnsHint: 'Places selected worksheets side by side horizontally.',
    formatLabel: 'Output Format',
    csvSeparateNote: 'CSV supports single-table modes (Append Rows / Side-by-Side).',
    skipDupHeaders: 'Auto-skip matching header rows',
    addSourceCol: 'Add source filename column',
    sourceColHeader: 'Source',
    prefixSheetName: 'Prefix tab names with filename',
    boldHeader: 'Style first row as bold header',
    freezeHeader: 'Freeze top header row',
    outputNameLabel: 'Output Filename',
    mergeBtn: (fmt) => `Merge & Download ${fmt}`,
    mergingBtn: 'Merging Spreadsheets…',
    downloadLast: 'Download Merged File Again',
    statFiles: 'Files',
    statSheets: 'Selected Sheets',
    statRows: 'Input Rows',
    statOutputSize: 'Merged Size',
    sheetsCount: (sel, tot) => `${sel}/${tot} ${tot === 1 ? 'sheet' : 'sheets'}`,
    rowsColsLabel: (r, c) => `${r}×${c}`,
    headersPreview: 'Columns:',
    mergedSuccess: (sheets, rows, size) =>
      `Merged ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} (${rows.toLocaleString()} rows · ${size}). Download started.`,
    legacyXlsError: (name) =>
      `"${name}" is a legacy binary .xls file. Save it as .xlsx or .csv in Excel / LibreOffice / WPS first.`,
    loadError: (name) => `Could not read "${name}". Make sure it is a valid .xlsx, .csv, or .tsv file.`,
    mergeError: 'Merge failed. One of the spreadsheets may be corrupted or empty.',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    dragHint: 'Drag files to reorder; click individual worksheet badges to toggle them',
    deckBadge: 'SPREADSHEET MERGE QUEUE',
    busBadge: 'N → 1 XLSX',
  },
  'zh-CN': {
    dropTitle: '拖入多个 Excel (.xlsx) 或 CSV / TSV 表格进行合并',
    dropSub: '支持多工作表保留合并、纵向追加行（自动跳过重复表头与追加来源列）或横向并排拼列，支持导出 XLSX / CSV',
    pickFiles: '添加表格文件',
    loadDemo: '加载示例 XLSX',
    clearAll: '清空列表',
    sortAZ: '按文件名排序',
    reverseOrder: '倒序排列',
    queueTitle: '待合并工作簿与工作表筛选',
    queueEyebrow: '拖拽调整顺序 · 点击工作表标签单独开关',
    settingsTitle: '导出设置',
    settingsEyebrow: 'XLSX / CSV 合成',
    modeLabel: '合并模式',
    modeSeparate: '保留多工作表',
    modeRows: '纵向追加行',
    modeColumns: '横向拼列',
    modeSeparateHint: '将选中的所有工作表保留为独立标签页并汇入同一个 .xlsx 工作簿。',
    modeRowsHint: '将多张表的数据按行纵向堆叠到同一张汇总表。',
    modeColumnsHint: '将多张表按列水平并排拼接到同一张工作表。',
    formatLabel: '输出格式',
    csvSeparateNote: 'CSV 仅支持单表模式（纵向追加行 / 横向拼列）。',
    skipDupHeaders: '自动跳过相同表头行',
    addSourceCol: '首列追加来源文件名',
    sourceColHeader: '来源文件',
    prefixSheetName: '工作表名添加文件名前缀',
    boldHeader: '首行加粗表头样式',
    freezeHeader: '冻结首行表头',
    outputNameLabel: '输出文件名',
    mergeBtn: (fmt) => `合并并下载 ${fmt}`,
    mergingBtn: '正在合并…',
    downloadLast: '重新下载合并结果',
    statFiles: '文件数',
    statSheets: '已选工作表',
    statRows: '合计行数',
    statOutputSize: '输出体积',
    sheetsCount: (sel, tot) => `${sel}/${tot} 表`,
    rowsColsLabel: (r, c) => `${r}行×${c}列`,
    headersPreview: '表头：',
    mergedSuccess: (sheets, rows, size) =>
      `合并完成！共 ${sheets} 个工作表、${rows.toLocaleString()} 行（${size}），已开始下载。`,
    legacyXlsError: (name) =>
      `“${name}” 是旧版二进制 .xls 格式。请先在 Excel 或 WPS 中另存为 .xlsx 或 .csv 后再合并。`,
    loadError: (name) => `无法解析 “${name}”，请确认它是有效的 .xlsx / .csv / .tsv 表格文件。`,
    mergeError: '合并失败：部分表格可能内容为空或结构损坏。',
    moveUp: '上移',
    moveDown: '下移',
    remove: '移除',
    dragHint: '拖拽卡片调整文件顺序，点击工作表标签可单独勾选或排除',
    deckBadge: 'EXCEL / CSV 合并队列',
    busBadge: 'N → 1 XLSX',
  },
  ja: {
    dropTitle: 'Excel (.xlsx) / CSV / TSV をドロップして結合',
    dropSub: 'シート分割保持・縦方向の行追加（重複ヘッダー自動スキップ）・横方向の列結合に対応',
    pickFiles: 'Excel / CSV を追加',
    loadDemo: 'サンプル XLSX を読込',
    clearAll: 'すべてクリア',
    sortAZ: '名前順',
    reverseOrder: '逆順',
    queueTitle: 'ブック結合キュー＆シート選択',
    queueEyebrow: 'ドラッグで並び替え・シート単位で対象切替',
    settingsTitle: '出力設定',
    settingsEyebrow: 'XLSX / CSV 結合',
    modeLabel: '結合モード',
    modeSeparate: '別シート保持',
    modeRows: '行を縦に結合',
    modeColumns: '列を横に結合',
    modeSeparateHint: '選択した各シートをそのまま別タブとして1つの .xlsx にまとめます。',
    modeRowsHint: 'すべての行を縦方向に連結し、1枚のシートに統合します。',
    modeColumnsHint: '選択したシートを横並びに列結合します。',
    formatLabel: '出力形式',
    csvSeparateNote: 'CSV は単一シートモード（行結合 / 列結合）でのみ選択できます。',
    skipDupHeaders: '一致するヘッダー行を自動スキップ',
    addSourceCol: '元ファイル名列を先頭に追加',
    sourceColHeader: '元ファイル',
    prefixSheetName: 'シート名にファイル名を付与',
    boldHeader: '1行目を太字ヘッダー装飾',
    freezeHeader: '先頭行を固定表示',
    outputNameLabel: '出力ファイル名',
    mergeBtn: (fmt) => `結合して ${fmt} をダウンロード`,
    mergingBtn: 'スプレッドシートを結合中…',
    downloadLast: '結合済みファイルを再ダウンロード',
    statFiles: 'ファイル数',
    statSheets: '選択シート数',
    statRows: '合計行数',
    statOutputSize: '結合サイズ',
    sheetsCount: (sel, tot) => `${sel}/${tot} シート`,
    rowsColsLabel: (r, c) => `${r}行×${c}列`,
    headersPreview: '列見出し:',
    mergedSuccess: (sheets, rows, size) =>
      `${sheets} シート・${rows.toLocaleString()} 行の結合が完了しました（${size}）。ダウンロードを開始しました。`,
    legacyXlsError: (name) =>
      `「${name}」は旧形式のバイナリ .xls ファイルです。Excel 等で .xlsx または .csv に保存し直してください。`,
    loadError: (name) => `「${name}」を読み込めませんでした。有効な .xlsx / .csv / .tsv ファイルか確認してください。`,
    mergeError: '結合に失敗しました。破損または空のファイルが含まれている可能性があります。',
    moveUp: '上へ',
    moveDown: '下へ',
    remove: '削除',
    dragHint: 'ドラッグで並び替え、各シートタブをクリックして対象を切り替えられます',
    deckBadge: 'EXCEL / CSV 結合キュー',
    busBadge: 'N → 1 XLSX',
  },
}

export function ExcelMergerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const colorCounterRef = useRef(0)
  const loadRunIdRef = useRef(0)
  const dragDepthRef = useRef(0)

  const [files, setFiles] = useState<ParsedSpreadsheetFile[]>([])
  const [mode, setMode] = useState<ExcelMergeMode>('separate')
  const [outputFormat, setOutputFormat] = useState<ExcelOutputFormat>('xlsx')
  const [skipDuplicateHeaders, setSkipDuplicateHeaders] = useState(true)
  const [addSourceColumn, setAddSourceColumn] = useState(false)
  const [prefixSheetWithFileName, setPrefixSheetWithFileName] = useState(false)
  const [boldHeader, setBoldHeader] = useState(true)
  const [freezeHeader, setFreezeHeader] = useState(true)
  const [outputName, setOutputName] = useState('excel-panetool.xlsx')
  const outputNameEditedRef = useRef(false)
  const [draggingFiles, setDraggingFiles] = useState(false)

  useEffect(() => {
    if (!outputNameEditedRef.current) {
      setOutputName(makeDefaultOfficeFilename('excel', '.xlsx'))
    }
  }, [])
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [lastMerged, setLastMerged] = useState<{
    blob: Blob
    filename: string
    size: number
  } | null>(null)

  const effectiveFormat: ExcelOutputFormat = mode === 'separate' ? 'xlsx' : outputFormat

  const totals = useMemo(() => {
    let selectedSheets = 0
    let totalRows = 0
    let inputBytes = 0
    for (const f of files) {
      inputBytes += f.size
      const set = new Set(f.selectedSheets)
      for (const s of f.sheets) {
        if (set.has(s.name)) {
          selectedSheets++
          totalRows += s.rowCount
        }
      }
    }
    return { selectedSheets, totalRows, inputBytes }
  }, [files])

  const invalidateOutput = () => {
    setLastMerged(null)
    setStatusMsg(null)
  }

  const switchOutputFormat = (next: ExcelOutputFormat) => {
    setOutputFormat(next)
    setOutputName((prev) => {
      const base = stripOfficeExt(prev || makeDefaultOfficeFilename('excel', `.${next}`))
      return `${base}.${next}`
    })
    invalidateOutput()
  }

  const switchMode = (next: ExcelMergeMode) => {
    setMode(next)
    if (next === 'separate' && outputFormat === 'csv') {
      setOutputFormat('xlsx')
      setOutputName((prev) => `${stripOfficeExt(prev || 'excel-panetool')}.xlsx`)
    }
    invalidateOutput()
  }

  const ingestBuffers = async (entries: Array<{ name: string; buffer: ArrayBuffer }>) => {
    const runId = ++loadRunIdRef.current
    setLoadingFiles(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const added: ParsedSpreadsheetFile[] = []
      const errors: string[] = []

      for (const entry of entries) {
        try {
          const parsed = await parseSpreadsheetFile(
            entry.name,
            entry.buffer,
            colorCounterRef.current++,
          )
          added.push(parsed)
        } catch (err) {
          if (err instanceof ExcelEngineError && err.code === 'LEGACY_XLS') {
            errors.push(copy.legacyXlsError(entry.name))
          } else {
            errors.push(copy.loadError(entry.name))
          }
        }
      }

      if (runId !== loadRunIdRef.current) return
      if (added.length > 0) {
        setFiles((prev) => [...prev, ...added])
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
      (f) =>
        /\.(xlsx|xls|csv|tsv)$/i.test(f.name) ||
        f.type.includes('spreadsheet') ||
        f.type === 'text/csv' ||
        f.type === 'text/tab-separated-values',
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
      const samples = await buildSampleWorkbooks()
      await ingestBuffers(samples)
    } finally {
      setLoadingFiles(false)
    }
  }

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return
    setFiles((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
    invalidateOutput()
  }

  const toggleSheet = (fileId: string, sheetName: string) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.id !== fileId) return f
        const exists = f.selectedSheets.includes(sheetName)
        const nextSheets = exists
          ? f.selectedSheets.filter((s) => s !== sheetName)
          : [...f.selectedSheets, sheetName]
        return { ...f, selectedSheets: nextSheets }
      }),
    )
    invalidateOutput()
  }

  const removeFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId))
    invalidateOutput()
  }

  const handleMerge = async () => {
    if (files.length === 0 || totals.selectedSheets === 0 || busy) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const res = await mergeSpreadsheets(files, {
        mode,
        outputFormat: effectiveFormat,
        skipDuplicateHeaders,
        addSourceColumn,
        prefixSheetWithFileName,
        boldHeader,
        freezeHeader,
        sourceColumnHeader: copy.sourceColHeader,
      })
      const ext = res.actualFormat === 'csv' ? '.csv' : '.xlsx'
      const fallback = makeDefaultOfficeFilename('excel', ext)
      const finalName = ensureExtension(outputName, ext, fallback)
      setLastMerged({ blob: res.blob, filename: finalName, size: res.blob.size })
      downloadBlob(res.blob, finalName, { unique: false })
      setStatusMsg(copy.mergedSuccess(res.sheetCount, res.rowCount, formatOfficeBytes(res.blob.size)))
    } catch {
      setErrorMsg(copy.mergeError)
    } finally {
      setBusy(false)
    }
  }

  useRelayedFiles('excel-merger', (relayed) => {
    const spreadsheets = relayed.filter(
      (f) =>
        /\.(xlsx|xls|csv|tsv)$/i.test(f.name) ||
        f.type.includes('spreadsheet') ||
        f.type === 'text/csv',
    )
    if (spreadsheets.length > 0) void handleFiles(spreadsheets)
  })

  const renderModePills = () => (
    <div className="grid grid-cols-3 gap-1.5">
      {(
        [
          { id: 'separate' as const, label: copy.modeSeparate, icon: Layers },
          { id: 'rows' as const, label: copy.modeRows, icon: Rows3 },
          { id: 'columns' as const, label: copy.modeColumns, icon: Columns3 },
        ]
      ).map(({ id, label, icon: Icon }) => {
        const active = mode === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => switchMode(id)}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[var(--pt-radius-input)] border px-2 py-2 text-center text-xs font-semibold transition-all',
              active
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="leading-tight">{label}</span>
          </button>
        )
      })}
    </div>
  )

  const modeHint =
    mode === 'separate'
      ? copy.modeSeparateHint
      : mode === 'rows'
        ? copy.modeRowsHint
        : copy.modeColumnsHint

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="xlsx"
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
        accept=".xlsx,.xls,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/tab-separated-values"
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
            <FileSpreadsheet className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Spreadsheet Merge Deck */}
      {files.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Multi-Workbook Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.deckBadge}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  XLSX · CSV · TSV
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-3 items-center gap-3.5">
                  {[
                    {
                      idx: 0,
                      name: 'q1-sales.xlsx',
                      accent: '#059669',
                      tabs: ['Q1', 'Notes'],
                      bars: [
                        [0.82, 0.55, 0.9],
                        [0.64, 0.78, 0.52],
                        [0.92, 0.44, 0.74],
                      ],
                    },
                    {
                      idx: 1,
                      name: 'q2-sales.xlsx',
                      accent: '#8457EA',
                      tabs: ['Q2'],
                      bars: [
                        [0.7, 0.85, 0.6],
                        [0.88, 0.5, 0.76],
                        [0.58, 0.68, 0.84],
                      ],
                    },
                    {
                      idx: 2,
                      name: 'targets.csv',
                      accent: '#10A8CB',
                      tabs: ['CSV'],
                      bars: [
                        [0.76, 0.62, 0.8],
                        [0.52, 0.9, 0.66],
                        [0.84, 0.56, 0.7],
                      ],
                    },
                  ].map((wb) => {
                    const skipHeaderPreview = mode === 'rows' && wb.idx > 0
                    return (
                      <div key={wb.name} className="flex flex-col gap-1.5">
                        {/* Authentic miniature spreadsheet window */}
                        <div className="flex flex-col overflow-hidden rounded-md border border-[var(--pt-border-strong)] bg-[var(--pt-surface)] shadow-sm transition-transform group-hover:-translate-y-0.5">
                          {/* Column letters bar */}
                          <div className="grid grid-cols-[18px_1fr_1fr_1fr] border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-center pt-mono text-[0.75rem] leading-4 text-[var(--pt-ink-muted)]">
                            <span className="border-r border-[var(--pt-border)]" />
                            <span className="border-r border-[var(--pt-border)] font-semibold">
                              {mode === 'columns' ? String.fromCharCode(65 + wb.idx * 3) : 'A'}
                            </span>
                            <span className="border-r border-[var(--pt-border)] font-semibold">
                              {mode === 'columns' ? String.fromCharCode(66 + wb.idx * 3) : 'B'}
                            </span>
                            <span className="font-semibold">
                              {mode === 'columns' ? String.fromCharCode(67 + wb.idx * 3) : 'C'}
                            </span>
                          </div>

                          {/* Header row (row 1) — visually dims on files #2/#3 in Append Rows mode to illustrate header dedup */}
                          <div
                            className={cn(
                              'grid grid-cols-[18px_1fr_1fr_1fr] items-center border-b border-[var(--pt-border)]',
                              skipHeaderPreview && 'opacity-35',
                            )}
                            style={{ backgroundColor: `${wb.accent}1f` }}
                          >
                            <span className="border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)] py-1 text-center pt-mono text-[0.75rem] leading-3 text-[var(--pt-ink-muted)]">
                              1
                            </span>
                            <span className="px-1.5 py-1">
                              <span
                                className="block h-1.5 w-4/5 rounded-xs"
                                style={{ backgroundColor: wb.accent }}
                              />
                            </span>
                            <span className="border-l border-[var(--pt-border-subtle)] px-1.5 py-1">
                              <span
                                className="block h-1.5 w-3/4 rounded-xs"
                                style={{ backgroundColor: wb.accent }}
                              />
                            </span>
                            <span className="border-l border-[var(--pt-border-subtle)] px-1.5 py-1">
                              <span
                                className="block h-1.5 w-2/3 rounded-xs"
                                style={{ backgroundColor: wb.accent }}
                              />
                            </span>
                          </div>

                          {/* Data rows 2..4 */}
                          {wb.bars.map((rowRatios, rIdx) => (
                            <div
                              key={rIdx}
                              className="grid grid-cols-[18px_1fr_1fr_1fr] items-center border-b border-[var(--pt-border-subtle)] last:border-b-0"
                            >
                              <span className="border-r border-[var(--pt-border)] bg-[var(--pt-surface-alt)] py-1 text-center pt-mono text-[0.75rem] leading-3 text-[var(--pt-ink-muted)]">
                                {rIdx + 2}
                              </span>
                              {rowRatios.map((ratio, cIdx) => (
                                <span
                                  key={cIdx}
                                  className={cn(
                                    'px-1.5 py-1',
                                    cIdx > 0 && 'border-l border-[var(--pt-border-subtle)]',
                                  )}
                                >
                                  <span
                                    className="block h-1.5 rounded-xs bg-[var(--pt-border-strong)]"
                                    style={{
                                      width: `${Math.round(ratio * 100)}%`,
                                      opacity: cIdx === 2 ? 0.85 : 0.55,
                                    }}
                                  />
                                </span>
                              ))}
                            </div>
                          ))}

                          {/* Bottom Excel worksheet tabs strip */}
                          <div className="flex items-center gap-1 border-t border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-1">
                            {wb.tabs.map((tab, tIdx) => (
                              <span
                                key={tab}
                                className={cn(
                                  'rounded-sm px-1.5 py-0.5 pt-mono text-[0.75rem] leading-none font-bold',
                                  tIdx === 0 && mode === 'separate'
                                    ? 'bg-[var(--pt-surface)] shadow-xs'
                                    : 'text-[var(--pt-ink-muted)]',
                                )}
                                style={
                                  tIdx === 0 && mode === 'separate'
                                    ? {
                                        color: wb.accent,
                                        borderBottom: `2px solid ${wb.accent}`,
                                      }
                                    : undefined
                                }
                              >
                                {tab}
                              </span>
                            ))}
                          </div>
                        </div>

                        <span className="truncate px-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-soft)]">
                          {wb.name}
                        </span>
                      </div>
                    )
                  })}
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
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {effectiveFormat === 'csv' ? 'N → 1 CSV' : copy.busBadge}
              </span>
            </div>

            {/* RIGHT CARD — Pre-load Settings Cartridge */}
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

              <ToolField label={copy.modeLabel}>{renderModePills()}</ToolField>

              <ToolField label={copy.outputNameLabel}>
                <ToolInput
                  size="sm"
                  value={outputName}
                  onChange={(e) => {
                    outputNameEditedRef.current = true
                    setOutputName(e.target.value)
                  }}
                  placeholder="excel-panetool-4m8q.xlsx"
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{outputName.trim() || 'excel-panetool.xlsx'}</span>
                <span>{effectiveFormat.toUpperCase()}</span>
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
            {renderModePills()}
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

      {/* STATE 2: ACTIVE — Loaded Workbook Queue Workspace */}
      {files.length > 0 && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--pt-ink)]">
                  {files.length} · {totals.selectedSheets} sheets · {totals.totalRows.toLocaleString()} rows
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
            <StatTile label={copy.statFiles} value={files.length} />
            <StatTile label={copy.statSheets} value={totals.selectedSheets} />
            <StatTile label={copy.statRows} value={totals.totalRows.toLocaleString()} />
            <StatTile
              label={copy.statOutputSize}
              value={lastMerged ? formatOfficeBytes(lastMerged.size) : '—'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Workbook Queue */}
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
                      setFiles((prev) => [...prev].sort((a, b) => a.name.localeCompare(b.name)))
                      invalidateOutput()
                    }}
                  >
                    {copy.sortAZ}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFiles((prev) => [...prev].reverse())
                      invalidateOutput()
                    }}
                  >
                    {copy.reverseOrder}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFiles([])
                      outputNameEditedRef.current = false
                      setOutputName(makeDefaultOfficeFilename('excel', `.${effectiveFormat}`))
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
                {files.map((item, idx) => {
                  const firstSelectedSheet =
                    item.sheets.find((s) => item.selectedSheets.includes(s.name)) ?? item.sheets[0]
                  return (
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
                      )}
                    >
                      <div className="flex flex-col items-center gap-1 pt-0.5 text-[var(--pt-ink-muted)]">
                        <GripVertical className="h-4 w-4 cursor-grab" />
                        <span className="pt-mono text-[0.75rem] font-bold">#{idx + 1}</span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate text-sm font-semibold text-[var(--pt-ink)]">
                            {item.name}
                          </span>
                          <ToolBadge tone="neutral">{item.format.toUpperCase()}</ToolBadge>
                          <ToolBadge tone="neutral">{formatOfficeBytes(item.size)}</ToolBadge>
                          <ToolBadge tone={item.selectedSheets.length > 0 ? 'accent2' : 'danger'}>
                            {copy.sheetsCount(item.selectedSheets.length, item.sheets.length)}
                          </ToolBadge>
                        </div>

                        {/* Clickable Sheet Tab Chips */}
                        <div className="flex flex-wrap gap-1.5">
                          {item.sheets.map((sheet) => {
                            const active = item.selectedSheets.includes(sheet.name)
                            return (
                              <button
                                key={sheet.name}
                                type="button"
                                onClick={() => toggleSheet(item.id, sheet.name)}
                                className={cn(
                                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.75rem] font-semibold transition-all',
                                  active
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface)] text-[var(--pt-ink)]'
                                    : 'border-[var(--pt-border)] bg-transparent text-[var(--pt-ink-muted)] line-through opacity-60 hover:opacity-90',
                                )}
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor: active ? item.color : 'var(--pt-border-strong)',
                                  }}
                                />
                                <span>{sheet.name}</span>
                                <span className="pt-mono text-[var(--pt-ink-muted)]">
                                  {copy.rowsColsLabel(sheet.rowCount, sheet.colCount)}
                                </span>
                              </button>
                            )
                          })}
                        </div>

                        {firstSelectedSheet && firstSelectedSheet.headers.length > 0 && (
                          <div className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            <span className="font-semibold text-[var(--pt-ink-soft)]">
                              {copy.headersPreview}{' '}
                            </span>
                            {firstSelectedSheet.headers.filter(Boolean).join(' · ')}
                          </div>
                        )}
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
                          disabled={idx === files.length - 1}
                          title={copy.moveDown}
                          onClick={() => moveItem(idx, idx + 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          title={copy.remove}
                          onClick={() => removeFile(item.id)}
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
                <ToolField label={copy.modeLabel}>
                  {renderModePills()}
                  <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">{modeHint}</p>
                </ToolField>

                {/* Contextual Mode Toggles */}
                <div className="space-y-2.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
                  {mode === 'separate' && (
                    <ToolToggle
                      checked={prefixSheetWithFileName}
                      onChange={(next) => {
                        setPrefixSheetWithFileName(next)
                        invalidateOutput()
                      }}
                      label={copy.prefixSheetName}
                    />
                  )}
                  {mode === 'rows' && (
                    <>
                      <ToolToggle
                        checked={skipDuplicateHeaders}
                        onChange={(next) => {
                          setSkipDuplicateHeaders(next)
                          invalidateOutput()
                        }}
                        label={copy.skipDupHeaders}
                      />
                      <ToolToggle
                        checked={addSourceColumn}
                        onChange={(next) => {
                          setAddSourceColumn(next)
                          invalidateOutput()
                        }}
                        label={copy.addSourceCol}
                      />
                    </>
                  )}
                  {effectiveFormat === 'xlsx' && (
                    <>
                      <ToolToggle
                        checked={boldHeader}
                        onChange={(next) => {
                          setBoldHeader(next)
                          invalidateOutput()
                        }}
                        label={copy.boldHeader}
                      />
                      <ToolToggle
                        checked={freezeHeader}
                        onChange={(next) => {
                          setFreezeHeader(next)
                          invalidateOutput()
                        }}
                        label={copy.freezeHeader}
                      />
                    </>
                  )}
                </div>

                {/* Output Format Keycaps */}
                <ToolField label={copy.formatLabel}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['xlsx', 'csv'] as const).map((fmt) => {
                      const disabled = fmt === 'csv' && mode === 'separate'
                      const active = effectiveFormat === fmt
                      return (
                        <button
                          key={fmt}
                          type="button"
                          disabled={disabled}
                          onClick={() => switchOutputFormat(fmt)}
                          className={cn(
                            'cursor-pointer rounded-[var(--pt-radius-input)] border px-2.5 py-2 pt-mono text-xs font-bold uppercase transition-all disabled:cursor-not-allowed disabled:opacity-40',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                          )}
                        >
                          .{fmt}
                        </button>
                      )
                    })}
                  </div>
                  {mode === 'separate' && (
                    <p className="mt-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {copy.csvSeparateNote}
                    </p>
                  )}
                </ToolField>

                <ToolField label={copy.outputNameLabel}>
                  <ToolInput
                    size="sm"
                    value={outputName}
                    onChange={(e) => {
                      outputNameEditedRef.current = true
                      setOutputName(e.target.value)
                    }}
                    placeholder={
                      effectiveFormat === 'csv'
                        ? 'excel-panetool-4m8q.csv'
                        : 'excel-panetool-4m8q.xlsx'
                    }
                    className="w-full pt-mono text-xs"
                  />
                </ToolField>

                <div className="space-y-2 pt-1">
                  <ToolButton
                    variant="primary"
                    className="w-full"
                    disabled={busy || totals.selectedSheets === 0}
                    onClick={() => void handleMerge()}
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    {busy ? copy.mergingBtn : copy.mergeBtn(effectiveFormat.toUpperCase())}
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
