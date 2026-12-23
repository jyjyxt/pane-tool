import { useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { stageTextRelay, useRelayedFiles } from '#/tools/omni/payloadRelay'
import {
  type BankParseOptions,
  type BankStatementResult,
  type BankTransactionRow,
  type ColumnSplitsPct,
  type RawPageTokens,
  auditRunningBalances,
  extractPdfStatementTokens,
  generateSampleBankStatementPdf,
  parseBankStatementFromTokens,
  serializeTransactionsToCsv,
  serializeTransactionsToTsv,
} from '#/tools/pdf/bankStatementEngine'
import { renderPdfPageToCanvas } from '#/tools/pdf/pdfScannerEngine'

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

function fmtMoney(v: number | null): string {
  if (v === null) return ''
  return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const DEFAULT_SPLITS: ColumnSplitsPct = {
  dateEnd: 17,
  descEnd: 58,
  debitEnd: 73,
  creditEnd: 85,
}

const COPY: Record<
  LocaleId,
  {
    uploadEyebrow: string
    uploadTitle: string
    dropTitle: string
    dropSub: string
    pickBtn: string
    demoBtn: string
    privacyBadge: string
    privacyProof: string
    parsing: string
    errPdf: string
    scannedWarning: string
    statRows: string
    statInflow: string
    statOutflow: string
    statNet: string
    statAudit: string
    optionsEyebrow: string
    optionsTitle: string
    optMergeDesc: string
    optEuroDecimal: string
    optInvertSign: string
    optCustomSplits: string
    splitDateEnd: string
    splitDescEnd: string
    splitDebitEnd: string
    splitCreditEnd: string
    tableEyebrow: string
    tableTitle: string
    searchPlaceholder: string
    colDate: string
    colDesc: string
    colDebit: string
    colCredit: string
    colBalance: string
    colAudit: string
    colPage: string
    auditOk: string
    auditMismatch: (expected: string) => string
    auditUnknown: string
    exportExcelCsv: string
    exportStdCsv: string
    exportJson: string
    copyTsv: string
    relayLabel: string
    relayCsvEditor: string
    relayPivot: string
    noRowsHint: string
    previewTitle: string
  }
> = {
  en: {
    uploadEyebrow: '100% Browser-Local PDF Parser · Zero Financial Data Uploads',
    uploadTitle: 'Convert Bank Statement & Invoice PDFs to Clean CSV / Excel Locally',
    dropTitle: 'Drop a bank statement or invoice PDF here (verify zero network traffic in DevTools)',
    dropSub:
      'Auto-detects Date, Description, Debit, Credit & Balance columns · Merges wrapped descriptions · Audits running balance continuity · Exports Excel-safe UTF-8 BOM CSV',
    pickBtn: 'Select Statement PDF',
    demoBtn: 'Load 2-Page Sample Bank Statement',
    privacyBadge: 'Zero Cloud Upload · Works Offline',
    privacyProof: 'Tip: Disconnect Wi-Fi or inspect F12 → Network tab — zero bytes leave your browser.',
    parsing: 'Extracting text coordinates & auditing balances locally…',
    errPdf: 'Failed to parse this PDF. Make sure it is unencrypted and contains selectable text.',
    scannedWarning:
      'Almost no digital text layer was found — this looks like a scanned image PDF. Use PaneTool Image OCR first or download the digital PDF from your bank portal.',
    statRows: 'Transactions',
    statInflow: 'Total Credits (+)',
    statOutflow: 'Total Debits (-)',
    statNet: 'Net Cashflow',
    statAudit: 'Balance Audit',
    optionsEyebrow: 'Column & Format Controls',
    optionsTitle: 'Parsing Rules & Visual Column Dividers',
    optMergeDesc: 'Merge multi-line descriptions',
    optEuroDecimal: 'European decimal comma (1.234,56)',
    optInvertSign: 'Swap Debit / Credit signs',
    optCustomSplits: 'Manual visual column dividers (for unusual bank layouts)',
    splitDateEnd: 'Date | Description',
    splitDescEnd: 'Description | Debit',
    splitDebitEnd: 'Debit | Credit',
    splitCreditEnd: 'Credit | Balance',
    tableEyebrow: 'Extracted & Editable Ledger',
    tableTitle: 'Verify Rows Before Exporting to Excel / QuickBooks / Xero',
    searchPlaceholder: 'Filter by merchant, description, or date…',
    colDate: 'Date',
    colDesc: 'Description',
    colDebit: 'Debit',
    colCredit: 'Credit',
    colBalance: 'Balance',
    colAudit: 'Check',
    colPage: 'Pg',
    auditOk: 'Balance verified',
    auditMismatch: (exp) => `Mismatch (expected ${exp})`,
    auditUnknown: 'No prior balance',
    exportExcelCsv: 'Excel CSV (UTF-8 BOM)',
    exportStdCsv: 'Standard CSV',
    exportJson: 'JSON',
    copyTsv: 'Copy for Excel / Sheets',
    relayLabel: 'Continue locally:',
    relayCsvEditor: 'Open in CSV Table Editor (D-18)',
    relayPivot: 'Analyze in Pivot Aggregator (D-28)',
    noRowsHint:
      'No transaction rows matched automatically. Try enabling "Manual visual column dividers" above to align your bank columns visually.',
    previewTitle: 'Page 1 Column Divider Overlay',
  },
  'zh-CN': {
    uploadEyebrow: '100% 浏览器本地解析 · 银行流水绝不上传云端',
    uploadTitle: '银行对账单 / 发票 PDF 本地转干净 CSV / Excel 表格',
    dropTitle: '拖入银行对账单或发票 PDF（可打开 F12 Network 面板验证零流量外发）',
    dropSub:
      '自动识别日期 / 摘要 / 支出 / 收入 / 余额列 · 自动合并换行折行摘要 · 逐行校验余额连续性防错行 · 一键导出 Excel 防乱码 UTF-8 BOM CSV',
    pickBtn: '选择对账单 PDF',
    demoBtn: '加载 2 页企业对账单示例',
    privacyBadge: '纯离线本地 · 绝不上传',
    privacyProof: '隐私自证：加载页面后甚至可断网操作，或按 F12 查看 Network 面板确认零上传。',
    parsing: '正在本地解析文本坐标并校验余额连续性…',
    errPdf: '无法解析该 PDF，请确认文件未设置打开密码且包含可选中文本。',
    scannedWarning:
      '未检测到足够的电子文本层，该文件可能是图片扫描件。建议先从网银下载原版电子对账单，或使用本地 OCR 工具提取文字。',
    statRows: '交易笔数',
    statInflow: '总收入 (+)',
    statOutflow: '总支出 (-)',
    statNet: '净现金流',
    statAudit: '余额连续性核验',
    optionsEyebrow: '列边界与格式微调',
    optionsTitle: '解析规则与可视化列分割线',
    optMergeDesc: '自动合并跨行折行摘要',
    optEuroDecimal: '欧式小数逗号格式 (1.234,56)',
    optInvertSign: '反转借贷 / 支出收入方向',
    optCustomSplits: '开启手动可视化列分割线（适配特殊银行排版）',
    splitDateEnd: '日期 | 摘要',
    splitDescEnd: '摘要 | 支出',
    splitDebitEnd: '支出 | 收入',
    splitCreditEnd: '收入 | 余额',
    tableEyebrow: '可编辑流水核对表',
    tableTitle: '导出到 Excel / 记账软件前可直接修改或删行',
    searchPlaceholder: '按日期、商户或摘要关键字筛选…',
    colDate: '日期',
    colDesc: '交易摘要',
    colDebit: '支出 / 借方',
    colCredit: '收入 / 贷方',
    colBalance: '账户余额',
    colAudit: '核验',
    colPage: '页',
    auditOk: '余额计算一致',
    auditMismatch: (exp) => `余额偏差（推算应为 ${exp}）`,
    auditUnknown: '无前序余额',
    exportExcelCsv: '下载 Excel 防乱码 CSV (UTF-8 BOM)',
    exportStdCsv: '标准 CSV',
    exportJson: 'JSON',
    copyTsv: '复制粘贴到 Excel / 表格',
    relayLabel: '本地无缝接力：',
    relayCsvEditor: '送入 CSV 表格清洗器 (D-18)',
    relayPivot: '送入数据透视分组统计 (D-28)',
    noRowsHint:
      '自动识别未命中交易行，请勾选上方「开启手动可视化列分割线」对照第 1 页 PDF 拖动列边界。',
    previewTitle: '第 1 页列分割线可视化校准',
  },
  ja: {
    uploadEyebrow: '完全ブラウザローカル解析 · 銀行明細の外部送信ゼロ',
    uploadTitle: '銀行明細・請求書 PDF をローカルでクリーンな CSV / Excel へ変換',
    dropTitle: '銀行取引明細または請求書 PDF をドロップ（DevTools で通信ゼロを確認可能）',
    dropSub:
      '日付・摘要・出金・入金・残高列を自動認識 · 折り返し摘要を結合 · 残高整合性を1行ずつ自動検証 · Excel 文字化け防止 UTF-8 BOM CSV 出力',
    pickBtn: '明細 PDF を選択',
    demoBtn: '2ページの銀行明細サンプルを読込',
    privacyBadge: 'オフライン処理 · 外部送信ゼロ',
    privacyProof: 'ヒント：Wi-Fi を切るか F12 の Network タブでデータ送信ゼロを確認できます。',
    parsing: 'テキスト座標を抽出し残高整合性を検証中…',
    errPdf: 'PDF を解析できませんでした。パスワード保護されていないテキスト PDF か確認してください。',
    scannedWarning:
      'テキストレイヤーがほとんど検出されませんでした。画像スキャン PDF の可能性があります。ネットバンキングから電子明細 PDF を取得してください。',
    statRows: '取引件数',
    statInflow: '入金合計 (+)',
    statOutflow: '出金合計 (-)',
    statNet: '純キャッシュフロー',
    statAudit: '残高整合性チェック',
    optionsEyebrow: '列設定・フォーマット',
    optionsTitle: '抽出ルールと列区切りライン',
    optMergeDesc: '複数行の摘要を自動結合',
    optEuroDecimal: '欧州カンマ小数形式 (1.234,56)',
    optInvertSign: '出金・入金の符号を反転',
    optCustomSplits: '手動の列区切りガイドを使用（特殊レイアウト向け）',
    splitDateEnd: '日付 | 摘要',
    splitDescEnd: '摘要 | 出金',
    splitDebitEnd: '出金 | 入金',
    splitCreditEnd: '入金 | 残高',
    tableEyebrow: '抽出・編集可能な取引一覧',
    tableTitle: 'Excel / 会計ソフト取込前にセル修正や不要行の削除が可能',
    searchPlaceholder: '日付・摘要・取引先で絞り込み…',
    colDate: '日付',
    colDesc: '摘要',
    colDebit: '出金',
    colCredit: '入金',
    colBalance: '残高',
    colAudit: '検証',
    colPage: '頁',
    auditOk: '残高一致',
    auditMismatch: (exp) => `不一致（計算値 ${exp}）`,
    auditUnknown: '前残高なし',
    exportExcelCsv: 'Excel用 CSV (UTF-8 BOM)',
    exportStdCsv: '標準 CSV',
    exportJson: 'JSON',
    copyTsv: 'Excel / スプレッドシート用にコピー',
    relayLabel: 'ローカル連携：',
    relayCsvEditor: 'CSV テーブル編集へ送る (D-18)',
    relayPivot: 'ピボット集計へ送る (D-28)',
    noRowsHint:
      '自動で取引行を検出できませんでした。「手動の列区切りガイド」をオンにして列幅を調整してください。',
    previewTitle: '1ページ目の列区切りガイド',
  },
}

export function BankStatementToCsvTool() {
  const c = useLocalizedCopy(COPY)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [fileName, setFileName] = useState('')
  const [rawPages, setRawPages] = useState<RawPageTokens[]>([])
  const [page1PreviewUrl, setPage1PreviewUrl] = useState<string | null>(null)
  const [openingBalance, setOpeningBalance] = useState<number | null>(null)
  const [rows, setRows] = useState<BankTransactionRow[]>([])
  const [isScannedLikely, setIsScannedLikely] = useState(false)

  const [options, setOptions] = useState<BankParseOptions>({
    useCustomSplits: false,
    splits: DEFAULT_SPLITS,
    mergeMultilineDesc: true,
    decimalCommaEuropean: false,
    invertAmountSign: false,
  })

  const [searchQuery, setSearchQuery] = useState('')
  const [editingCell, setEditingCell] = useState<{
    id: string
    field: 'debit' | 'credit' | 'balance'
    draft: string
  } | null>(null)
  const skipBlurCommitRef = useRef(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const applyParsedResult = useCallback((res: BankStatementResult, syncSuggestedSplits: boolean) => {
    setOpeningBalance(res.openingBalance)
    setRows(res.rows)
    setEditingCell(null)
    setIsScannedLikely(res.isScannedLikely)
    if (syncSuggestedSplits && res.detectedColumns.headerFound) {
      setOptions((prev) => ({
        ...prev,
        splits: res.detectedColumns.suggestedSplits,
      }))
    }
  }, [])

  const loadPdfBuffer = useCallback(
    async (bytes: Uint8Array, name: string) => {
      setError(null)
      setIsLoading(true)
      try {
        const [{ rawPages: extracted }, preview] = await Promise.all([
          extractPdfStatementTokens(bytes),
          renderPdfPageToCanvas(bytes, 1, 96),
        ])
        setFileName(name)
        setRawPages(extracted)
        setPage1PreviewUrl(preview.rendered.canvas.toDataURL('image/jpeg', 0.8))

        const res = parseBankStatementFromTokens(name, extracted, options)
        applyParsedResult(res, true)
      } catch {
        setError(c.errPdf)
      } finally {
        setIsLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyParsedResult, c.errPdf],
  )

  // Re-parse locally whenever parsing options change
  useEffect(() => {
    if (!rawPages.length) return
    const res = parseBankStatementFromTokens(fileName, rawPages, options)
    applyParsedResult(res, false)
  }, [rawPages, fileName, options, applyParsedResult])

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const pdf = Array.from(files).find(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
      )
      if (!pdf) return
      const bytes = new Uint8Array(await pdf.arrayBuffer())
      await loadPdfBuffer(bytes, pdf.name)
    },
    [loadPdfBuffer],
  )

  useRelayedFiles('bank-statement-pdf-to-csv', (relayed) => {
    if (relayed.length > 0) void handleFiles(relayed)
  })

  const handleLoadDemo = async () => {
    const bytes = await generateSampleBankStatementPdf()
    await loadPdfBuffer(bytes, 'Northwind-Business-Statement-Dec2026.pdf')
  }

  // Recompute summary & audit live after any inline user edits/deletions
  const auditedSummary = useMemo(
    () => auditRunningBalances(rows, openingBalance),
    [rows, openingBalance],
  )

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return auditedSummary.rows
    return auditedSummary.rows.filter(
      (r) =>
        r.date.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        String(r.debit ?? '').includes(q) ||
        String(r.credit ?? '').includes(q),
    )
  }, [auditedSummary.rows, searchQuery])

  const updateRowCell = (
    id: string,
    field: 'date' | 'description' | 'debit' | 'credit' | 'balance',
    rawVal: string,
  ) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        if (field === 'date' || field === 'description') {
          return { ...r, [field]: rawVal }
        }
        const cleaned = rawVal.replaceAll(',', '').trim()
        const parsed = cleaned === '' ? null : Number(cleaned)
        if (cleaned !== '' && (parsed === null || !Number.isFinite(parsed))) return r
        const num = parsed !== null ? Number(parsed.toFixed(2)) : null
        const next: BankTransactionRow = { ...r, [field]: num }
        if (field === 'debit' || field === 'credit') {
          next.amount =
            next.debit !== null || next.credit !== null
              ? Number(((next.credit ?? 0) - (next.debit ?? 0)).toFixed(2))
              : null
        }
        return next
      }),
    )
  }

  const getNumericCellProps = (
    row: BankTransactionRow,
    field: 'debit' | 'credit' | 'balance',
  ) => {
    const isEditing = editingCell?.id === row.id && editingCell.field === field
    const formatted = row[field] !== null ? row[field].toFixed(2) : ''
    return {
      value: isEditing ? editingCell.draft : formatted,
      onFocus: () => {
        skipBlurCommitRef.current = false
        setEditingCell({ id: row.id, field, draft: formatted })
      },
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        setEditingCell({ id: row.id, field, draft: e.target.value })
      },
      onBlur: (e: FocusEvent<HTMLInputElement>) => {
        if (skipBlurCommitRef.current) {
          skipBlurCommitRef.current = false
          return
        }
        if (editingCell && editingCell.id === row.id && editingCell.field === field) {
          updateRowCell(row.id, field, e.currentTarget.value)
          setEditingCell(null)
        }
      },
      onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          skipBlurCommitRef.current = true
          setEditingCell(null)
          e.currentTarget.blur()
        }
      },
    }
  }

  const deleteRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id))
    setEditingCell((prev) => (prev?.id === id ? null : prev))
  }

  const updateSplit = (key: keyof ColumnSplitsPct, val: number) => {
    setOptions((prev) => ({
      ...prev,
      useCustomSplits: true,
      splits: { ...prev.splits, [key]: val },
    }))
  }

  const stem = useMemo(
    () => (fileName || 'bank-statement').replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9._-]+/g, '-'),
    [fileName],
  )

  const csvBomText = useMemo(
    () => serializeTransactionsToCsv(auditedSummary.rows, true),
    [auditedSummary.rows],
  )
  const csvStdText = useMemo(
    () => serializeTransactionsToCsv(auditedSummary.rows, false),
    [auditedSummary.rows],
  )
  const tsvText = useMemo(
    () => serializeTransactionsToTsv(auditedSummary.rows),
    [auditedSummary.rows],
  )

  const handleRelayCsv = (targetToolId: string) => {
    stageTextRelay({
      text: csvStdText,
      targetToolId,
      fromLabel: 'Bank Statement PDF to CSV',
    })
    void navigate({ to: '/tools/$toolId', params: { toolId: targetToolId } })
  }

  return (
    <div className="space-y-5">
      {/* Upload Panel */}
      <ToolPanel
        eyebrow={c.uploadEyebrow}
        title={c.uploadTitle}
        actions={
          <ToolBadge tone="success">
            <Lock className="h-3 w-3" />
            {c.privacyBadge}
          </ToolBadge>
        }
      >
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files)
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
              : 'border-[var(--pt-border)] hover:border-[var(--pt-accent)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void handleFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
          <div>
            <div className="text-sm font-bold text-[var(--pt-ink)]">
              {isLoading ? c.parsing : fileName || c.dropTitle}
            </div>
            <p className="mt-1 max-w-2xl text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
            >
              <FileText className="h-3.5 w-3.5" />
              {c.pickBtn}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                void handleLoadDemo()
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {c.demoBtn}
            </ToolButton>
          </div>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
          <span>{c.privacyProof}</span>
        </p>

        {error && (
          <div className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            {error}
          </div>
        )}
        {isScannedLikely && (
          <div className="mt-3 flex items-start gap-2 border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <span>{c.scannedWarning}</span>
          </div>
        )}
      </ToolPanel>

      {rawPages.length > 0 && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatTile label={c.statRows} value={auditedSummary.rows.length} />
            <StatTile label={c.statInflow} value={`+${fmtMoney(auditedSummary.totalInflow)}`} />
            <StatTile label={c.statOutflow} value={`-${fmtMoney(auditedSummary.totalOutflow)}`} />
            <StatTile
              label={c.statNet}
              value={`${auditedSummary.netCashflow >= 0 ? '+' : ''}${fmtMoney(auditedSummary.netCashflow)}`}
            />
            <StatTile
              label={c.statAudit}
              value={`${auditedSummary.auditOkCount} OK / ${auditedSummary.auditMismatchCount} !`}
            />
          </div>

          {/* Parsing Controls + Optional Visual Column Divider Overlay */}
          <ToolPanel eyebrow={c.optionsEyebrow} title={c.optionsTitle}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              <ToolToggle
                checked={options.mergeMultilineDesc}
                onChange={(v) => setOptions((p) => ({ ...p, mergeMultilineDesc: v }))}
                label={c.optMergeDesc}
              />
              <ToolToggle
                checked={options.decimalCommaEuropean}
                onChange={(v) => setOptions((p) => ({ ...p, decimalCommaEuropean: v }))}
                label={c.optEuroDecimal}
              />
              <ToolToggle
                checked={options.invertAmountSign}
                onChange={(v) => setOptions((p) => ({ ...p, invertAmountSign: v }))}
                label={c.optInvertSign}
              />
              <ToolToggle
                checked={options.useCustomSplits}
                onChange={(v) => setOptions((p) => ({ ...p, useCustomSplits: v }))}
                label={c.optCustomSplits}
              />
            </div>

            {options.useCustomSplits && (
              <div className="mt-4 grid gap-4 border-t border-[var(--pt-border)] pt-4 lg:grid-cols-[300px_1fr]">
                <div className="space-y-3">
                  {(
                    [
                      ['dateEnd', c.splitDateEnd, '#2563eb'],
                      ['descEnd', c.splitDescEnd, '#059669'],
                      ['debitEnd', c.splitDebitEnd, '#d97706'],
                      ['creditEnd', c.splitCreditEnd, '#dc2626'],
                    ] as const
                  ).map(([key, label, color]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-[var(--pt-ink)]">
                          <span
                            className="inline-block h-2.5 w-2.5"
                            style={{ backgroundColor: color }}
                          />
                          {label}
                        </span>
                        <span className="pt-mono text-[var(--pt-ink-muted)]">
                          {options.splits[key]}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={options.splits[key]}
                        onChange={(e) => updateSplit(key, Number(e.target.value))}
                        className="h-1.5 w-full cursor-pointer accent-[var(--pt-accent)]"
                      />
                    </div>
                  ))}
                </div>

                {page1PreviewUrl && (
                  <div className="overflow-hidden border border-[var(--pt-border)] bg-[#e7e5df] p-2">
                    <div className="mb-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                      {c.previewTitle}
                    </div>
                    <div className="relative mx-auto max-w-[540px] bg-white shadow">
                      <img
                        src={page1PreviewUrl}
                        alt="Statement page 1 with column divider guides"
                        className="block h-auto w-full"
                      />
                      {(
                        [
                          [options.splits.dateEnd, '#2563eb'],
                          [options.splits.descEnd, '#059669'],
                          [options.splits.debitEnd, '#d97706'],
                          [options.splits.creditEnd, '#dc2626'],
                        ] as const
                      ).map(([pct, color], idx) => (
                        <div
                          key={idx}
                          className="pointer-events-none absolute inset-y-0 w-0.5"
                          style={{ left: `${pct}%`, backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </ToolPanel>

          {/* Editable Ledger Table + Exports */}
          <ToolPanel
            eyebrow={c.tableEyebrow}
            title={c.tableTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={auditedSummary.rows.length === 0}
                  onClick={() => {
                    downloadText(csvBomText, `${stem}-excel.csv`, 'text/csv;charset=utf-8')
                    trackToolOutput('download')
                  }}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {c.exportExcelCsv}
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  disabled={auditedSummary.rows.length === 0}
                  onClick={() => {
                    downloadText(csvStdText, `${stem}.csv`, 'text/csv;charset=utf-8')
                    trackToolOutput('download')
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  {c.exportStdCsv}
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  disabled={auditedSummary.rows.length === 0}
                  onClick={() => {
                    downloadText(
                      JSON.stringify(auditedSummary.rows, null, 2),
                      `${stem}.json`,
                      'application/json;charset=utf-8',
                    )
                    trackToolOutput('download')
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  {c.exportJson}
                </ToolButton>
                <CopyButton value={tsvText} label={c.copyTsv} />
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
                <ToolInput
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={c.searchPlaceholder}
                  className="w-full pl-8 text-xs"
                />
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <div className="border border-dashed border-[var(--pt-border)] p-6 text-center text-xs text-[var(--pt-ink-muted)]">
                {c.noRowsHint}
              </div>
            ) : (
              <div className="overflow-x-auto border border-[var(--pt-border)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-[11px] uppercase text-[var(--pt-ink-muted)]">
                      <th className="px-2.5 py-2">{c.colDate}</th>
                      <th className="min-w-[240px] px-2.5 py-2">{c.colDesc}</th>
                      <th className="px-2.5 py-2 text-right">{c.colDebit}</th>
                      <th className="px-2.5 py-2 text-right">{c.colCredit}</th>
                      <th className="px-2.5 py-2 text-right">{c.colBalance}</th>
                      <th className="px-2 py-2 text-center">{c.colAudit}</th>
                      <th className="px-2 py-2 text-center">{c.colPage}</th>
                      <th className="w-8 px-1.5 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pt-border)]">
                    {filteredRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--pt-surface-alt)]/50">
                        <td className="px-2 py-1.5 align-middle">
                          <input
                            value={row.date}
                            onChange={(e) => updateRowCell(row.id, 'date', e.target.value)}
                            className="w-24 bg-transparent pt-mono text-xs text-[var(--pt-ink)] focus:outline-none focus:underline"
                          />
                        </td>
                        <td className="px-2 py-1.5 align-middle">
                          <input
                            value={row.description}
                            onChange={(e) => updateRowCell(row.id, 'description', e.target.value)}
                            className="w-full bg-transparent text-xs text-[var(--pt-ink)] focus:outline-none focus:underline"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right align-middle">
                          <input
                            {...getNumericCellProps(row, 'debit')}
                            placeholder="—"
                            className="w-22 bg-transparent text-right pt-mono text-xs text-[var(--pt-danger)] focus:outline-none focus:underline"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right align-middle">
                          <input
                            {...getNumericCellProps(row, 'credit')}
                            placeholder="—"
                            className="w-22 bg-transparent text-right pt-mono text-xs text-[var(--pt-success)] focus:outline-none focus:underline"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right align-middle">
                          <input
                            {...getNumericCellProps(row, 'balance')}
                            placeholder="—"
                            className="w-24 bg-transparent text-right pt-mono text-xs font-semibold text-[var(--pt-ink)] focus:outline-none focus:underline"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center align-middle">
                          {row.balanceStatus === 'ok' ? (
                            <span title={c.auditOk} className="inline-flex text-[var(--pt-success)]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </span>
                          ) : row.balanceStatus === 'mismatch' ? (
                            <span
                              title={c.auditMismatch(fmtMoney(row.expectedBalance))}
                              className="inline-flex text-amber-500"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                            </span>
                          ) : (
                            <span title={c.auditUnknown} className="pt-mono text-[var(--pt-ink-muted)]">
                              ·
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-center pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                          {row.page}
                        </td>
                        <td className="px-1.5 py-1.5 text-center align-middle">
                          <button
                            type="button"
                            onClick={() => deleteRow(row.id)}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                            aria-label="Delete row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Local Relay Bar */}
            {auditedSummary.rows.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--pt-border)] pt-3 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                <span className="font-semibold text-[var(--pt-ink-muted)]">{c.relayLabel}</span>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRelayCsv('csv-table-editor')}
                >
                  {c.relayCsvEditor}
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRelayCsv('csv-json-pivot-aggregator')}
                >
                  {c.relayPivot}
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            )}
          </ToolPanel>
        </>
      )}
    </div>
  )
}
