import { useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CornerLeftUp,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  GripVertical,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Wrench,
  X,
} from 'lucide-react'
import {
  type CSSProperties,
  type ChangeEvent,
  type DragEvent,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { stageTextRelay, useRelayedFiles } from '#/tools/omni/payloadRelay'
import { AnimatedMetricValue } from '#/tools/pdf/AnimatedMetricValue'
import {
  type BankParseOptions,
  type BankTransactionRow,
  type ColumnSplitsPct,
  auditRunningBalances,
  extractPdfStatementTokens,
  isIncorrectPasswordError,
  isPasswordError,
  normalizeColumnSplits,
  parseBankStatementFromTokens,
  renderPdfPageCanvas,
} from '#/tools/pdf/bankStatementEngine'
import {
  serializeTransactionsToCsv,
  serializeTransactionsToJson,
  serializeTransactionsToTsv,
} from '#/tools/pdf/bankStatementExporters'
import {
  type LoadedStatementSource,
  type SourceViewerCopy,
  StatementSourceViewer,
} from '#/tools/pdf/StatementSourceViewer'
import '#/tools/pdf/bankStatementMotion.css'

const DEMO_DRAG_MIME = 'application/x-panetool-demo-statement'

const DEFAULT_SPLITS: ColumnSplitsPct = {
  dateEnd: 17,
  descEnd: 58,
  debitEnd: 73,
  creditEnd: 85,
}

type FilterMode = 'all' | 'mismatch' | 'debit' | 'credit'

interface UndoSnapshot {
  label: string
  rows: BankTransactionRow[]
  sources: LoadedStatementSource[]
}

interface PendingEncryptedBatch {
  items: Array<{ bytes: Uint8Array; name: string }>
  mode: 'replace' | 'append'
  lockedFileName: string
  passwordDraft: string
  wrongPassword: boolean
}

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function fmtMoney(v: number | null, decimalCommaEuropean = false): string {
  if (v === null || !Number.isFinite(v)) return ''
  return v.toLocaleString(decimalCommaEuropean ? 'de-DE' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatEditableNumber(v: number | null, decimalCommaEuropean: boolean): string {
  if (v === null || !Number.isFinite(v)) return ''
  const fixed = v.toFixed(2)
  return decimalCommaEuropean ? fixed.replace('.', ',') : fixed
}

function parseUserNumberInput(
  raw: string,
  decimalCommaEuropean: boolean,
): { valid: boolean; value: number | null } {
  const s = raw.trim().replaceAll('\u2212', '-').replace(/[\s\u00a0\u202f]+/g, '')
  if (!s) return { valid: true, value: null }

  let normalized = s
  if (decimalCommaEuropean) {
    if (s.includes(',') && s.includes('.')) {
      normalized = s.replaceAll('.', '').replace(',', '.')
    } else if (s.includes(',')) {
      normalized = s.replace(',', '.')
    } else if (/^[+-]?\d{1,3}(?:\.\d{3})+$/.test(s)) {
      normalized = s.replaceAll('.', '')
    }
  } else {
    normalized = s.replaceAll(',', '')
  }

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) return { valid: false, value: null }
  return { valid: true, value: Number(parsed.toFixed(2)) }
}

function sanitizeStem(fileName: string): string {
  return (
    fileName
      .replace(/\.[^.]+$/, '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '') || 'bank-statement'
  )
}

function createThumbBlobUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(URL.createObjectURL(blob))
          else resolve(canvas.toDataURL('image/jpeg', 0.72))
        },
        'image/jpeg',
        0.72,
      )
    } else {
      resolve(canvas.toDataURL('image/jpeg', 0.72))
    }
  })
}

interface CopyBundle {
  uploadEyebrow: string
  uploadTitle: string
  privacyBadge: string
  privacyProof: string
  pickBtn: string
  demoBtn: string
  emptyDropPrompt: string
  emptyDropActive: string
  emptySampleCaptionDesktop: string
  emptySampleCaptionMobile: string
  emptySampleHintDrag: string
  emptySampleHintTap: string
  demoCardBank: string
  demoCardMeta: string
  demoCardRow1Desc: string
  demoCardRow2Desc: string
  demoCardRow3Desc: string
  readingLabel: (name: string) => string
  readingMultiLabel: (count: number) => string
  errPdf: string
  errEncrypted: string
  errNotPdf: string
  passwordPromptTitle: string
  passwordPromptHint: string
  passwordPlaceholder: string
  passwordWrongHint: string
  passwordUnlockBtn: string
  passwordCancelBtn: string
  scannedWarning: string
  appendPdfBtn: string
  appendJanDemoBtn: string
  replaceBtn: string
  clearBtn: string
  inspectPdfShow: string
  inspectPdfHide: string
  rulesBtn: string
  rulesTitle: string
  optMergeDesc: string
  optEuroDecimal: string
  optInvertSign: string
  optReverseOrder: string
  optReverseOrderAutoTag: string
  optCustomSplits: string
  openingBalanceLabel: string
  openingBalancePlaceholder: string
  openingBalanceReset: string
  statRows: string
  statInflow: string
  statOutflow: string
  statNet: string
  statAudit: string
  auditAllOk: (ok: number) => string
  auditHasMismatch: (bad: number) => string
  auditNone: string
  tableEyebrow: string
  tableTitle: string
  searchPlaceholder: string
  clearSearchAria: string
  dismissErrorAria: string
  dismissToastAria: string
  removeFileAria: (name: string) => string
  filterAll: string
  filterMismatch: (n: number) => string
  filterDebit: string
  filterCredit: string
  colDate: string
  colDesc: string
  colDebit: string
  colCredit: string
  colBalance: string
  colAudit: string
  colPage: string
  auditOk: string
  auditMismatch: (exp: string) => string
  auditMismatchDetail: (exp: string, diff: string) => string
  auditUnknown: string
  fixBalanceBtn: string
  verifyOnPdfBtn: string
  addRowBtn: string
  mergeUpBtn: string
  deleteRowBtn: string
  dropAppendSlot: string
  dropReplaceHint: string
  exportExcelCsv: string
  exportStdCsv: string
  exportJson: string
  copyTsv: string
  mobilePdfBtn: string
  relayLabel: string
  relayCsvEditor: string
  relayPivot: string
  noRowsHint: string
  noFilterMatch: string
  resetFiltersBtn: string
  undoBtn: string
  undoDeletedRow: string
  undoMergedRow: string
  undoEditedCell: string
  undoEditedOpening: string
  undoRemovedFile: (name: string) => string
  undoCleared: string
  undoReparsed: string
  undoFixedBalance: string
  undoAddedRow: string
  pagesUnit: (n: number) => string
  manualRowLabel: string
  mobileTapToEdit: string
  mobileDoneEdit: string
  sourceViewer: SourceViewerCopy
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    uploadEyebrow: '100% Browser-Local PDF Parser · Zero Financial Data Uploads',
    uploadTitle: 'Bank Statement & Invoice PDF → Clean CSV / Excel',
    privacyBadge: 'Local Only · Zero Uploads',
    privacyProof: 'Disconnect Wi-Fi or inspect F12 → Network — zero bytes leave your browser.',
    pickBtn: 'Select Statement PDF(s)',
    demoBtn: 'Try 2-Page Sample',
    emptyDropPrompt: 'Drop one or multiple bank statement PDFs here to extract rows',
    emptyDropActive: 'Release to parse locally & extract transaction rows…',
    emptySampleCaptionDesktop: 'Drag this sample statement into the ledger above — or click to load',
    emptySampleCaptionMobile: 'Tap to try with a 2-page sample statement',
    emptySampleHintDrag: 'Drag into ledger',
    emptySampleHintTap: 'Tap to load',
    demoCardBank: 'Northwind Bank · •••• 4829',
    demoCardMeta: 'Dec 01 – Dec 21, 2026 · 2 Pages',
    demoCardRow1Desc: 'STRIPE TRANSFER PAYOUT',
    demoCardRow2Desc: 'AWS CLOUD SERVICES',
    demoCardRow3Desc: 'WEWORK STUDIO RENT',
    readingLabel: (name) => `Reading ${name}…`,
    readingMultiLabel: (n) => `Reading ${n} statements locally…`,
    errPdf: 'Unable to parse this PDF. Please ensure it is a valid PDF with selectable text.',
    errEncrypted: 'This PDF is password-protected.',
    errNotPdf: 'Please drop or select a .pdf bank statement file.',
    passwordPromptTitle: 'Password-Protected Statement PDF',
    passwordPromptHint:
      'Enter PDF password to unlock locally — never leaves your browser.',
    passwordPlaceholder: 'Enter PDF password…',
    passwordWrongHint: 'Incorrect password. Please try again.',
    passwordUnlockBtn: 'Unlock & Parse',
    passwordCancelBtn: 'Cancel',
    scannedWarning:
      'Almost no digital text layer was detected — this appears to be a scanned image PDF. Download the digital PDF from your bank portal or run local Image OCR first.',
    appendPdfBtn: 'Append PDF',
    appendJanDemoBtn: '+ Append Jan Demo',
    replaceBtn: 'Replace',
    clearBtn: 'Clear',
    inspectPdfShow: 'Inspect PDF',
    inspectPdfHide: 'Hide PDF',
    rulesBtn: 'Rules',
    rulesTitle: 'Parsing Rules',
    optMergeDesc: 'Merge multi-line descriptions',
    optEuroDecimal: 'European decimal comma (1.234,56)',
    optInvertSign: 'Swap Debit / Credit signs',
    optReverseOrder: 'Newest-first (reverse chronological)',
    optReverseOrderAutoTag: 'Auto',
    optCustomSplits: 'Draggable column dividers on PDF',
    openingBalanceLabel: 'Opening Balance',
    openingBalancePlaceholder: 'Not detected (type to reconcile)',
    openingBalanceReset: 'Reset',
    statRows: 'Rows',
    statInflow: 'Credits (+)',
    statOutflow: 'Debits (-)',
    statNet: 'Net Cashflow',
    statAudit: 'Balance Audit',
    auditAllOk: (ok) => `${ok} Verified`,
    auditHasMismatch: (bad) => `${bad} Mismatch`,
    auditNone: 'No Balance Col',
    tableEyebrow: 'Extracted & Editable Ledger',
    tableTitle: 'Click any row to trace on PDF · Edit inline before exporting',
    searchPlaceholder: 'Search merchant, date, or amount…',
    clearSearchAria: 'Clear search',
    dismissErrorAria: 'Dismiss error',
    dismissToastAria: 'Dismiss notification',
    removeFileAria: (name) => `Remove ${name}`,
    filterAll: 'All',
    filterMismatch: (n) => `Mismatches (${n})`,
    filterDebit: 'Debits',
    filterCredit: 'Credits',
    colDate: 'Date',
    colDesc: 'Description',
    colDebit: 'Debit',
    colCredit: 'Credit',
    colBalance: 'Balance',
    colAudit: 'Audit',
    colPage: 'Pg',
    auditOk: 'Running balance verified',
    auditMismatch: (exp) => `Expected ${exp}`,
    auditMismatchDetail: (exp, diff) => `Expected balance ${exp} (diff ${diff})`,
    auditUnknown: 'Opening / no prior balance',
    fixBalanceBtn: 'Snap to Expected',
    verifyOnPdfBtn: 'Verify on PDF',
    addRowBtn: 'Add Row',
    mergeUpBtn: 'Merge into row above',
    deleteRowBtn: 'Delete',
    dropAppendSlot: 'Drop PDF here to append rows to this ledger',
    dropReplaceHint: 'Appends below existing rows with continuous balance audit',
    exportExcelCsv: 'Excel CSV',
    exportStdCsv: 'CSV',
    exportJson: 'JSON',
    copyTsv: 'Copy for Excel',
    mobilePdfBtn: 'PDF',
    relayLabel: 'Continue locally:',
    relayCsvEditor: 'CSV Table Editor',
    relayPivot: 'Pivot Aggregator',
    noRowsHint:
      'No transaction rows matched automatically. Open "Inspect PDF" and turn on draggable column dividers to align your bank layout.',
    noFilterMatch: 'No rows match the current filter.',
    resetFiltersBtn: 'Reset Filters',
    undoBtn: 'Undo',
    undoDeletedRow: 'Row deleted',
    undoMergedRow: 'Merged row into row above',
    undoEditedCell: 'Cell edited',
    undoEditedOpening: 'Opening balance updated',
    undoRemovedFile: (name) => `Removed ${name}`,
    undoCleared: 'Ledger cleared',
    undoReparsed: 'Re-parsed with updated rules',
    undoFixedBalance: 'Balance snapped to expected value',
    undoAddedRow: 'Manual row added',
    pagesUnit: (n) => `${n}p`,
    manualRowLabel: 'Manual',
    mobileTapToEdit: 'Tap to edit',
    mobileDoneEdit: 'Done',
    sourceViewer: {
      title: 'Original PDF Proof',
      pageOf: (cur, total) => `${cur} / ${total}`,
      prevPage: 'Previous page',
      nextPage: 'Next page',
      zoomLabel: 'PDF zoom level',
      dividersToggle: 'Column Dividers',
      resetDividers: 'Reset Auto',
      dragHint: 'Drag colored pills left or right directly over the statement (Arrow keys supported)',
      clickBandHint: 'Click any highlighted line on the PDF to jump to its ledger row',
      loadingPage: 'Rendering PDF page locally…',
      closeViewer: 'Close PDF viewer',
      locateRow: (date, desc) => `Locate ${date} ${desc}`,
      dividerLabels: {
        dateEnd: 'Date / Description divider',
        descEnd: 'Description / Debit divider',
        debitEnd: 'Debit / Credit divider',
        creditEnd: 'Credit / Balance divider',
      },
      colDate: 'Date',
      colDesc: 'Desc',
      colDebit: 'Debit',
      colCredit: 'Credit',
      colBalance: 'Bal',
    },
  },
  'zh-CN': {
    uploadEyebrow: '100% 浏览器本地解析 · 银行流水绝不上传云端',
    uploadTitle: '银行对账单 / 发票 PDF → 干净 CSV / Excel',
    privacyBadge: '纯本地 · 零上传',
    privacyProof: '可断网操作，或按 F12 查看 Network 面板验证零字节外发。',
    pickBtn: '选择对账单 PDF（支持多选）',
    demoBtn: '加载 2 页示例账单',
    emptyDropPrompt: '拖入一份或多份银行对账单 PDF，本地直接提取为表格行',
    emptyDropActive: '松手即可本地解析并写入下方流水表…',
    emptySampleCaptionDesktop: '把这张示例对账单直接拖进上方表格，或点击立即体验',
    emptySampleCaptionMobile: '轻点直接加载 2 页企业对账单示例',
    emptySampleHintDrag: '拖入表格体验',
    emptySampleHintTap: '点击加载',
    demoCardBank: 'Northwind 银行 · •••• 4829',
    demoCardMeta: '2026年12月01日 – 12月21日 · 共 2 页',
    demoCardRow1Desc: 'STRIPE 商户回款结算',
    demoCardRow2Desc: 'AWS 云服务账单扣款',
    demoCardRow3Desc: 'WEWORK 办公场地月租',
    readingLabel: (name) => `正在解析 ${name}…`,
    readingMultiLabel: (n) => `正在本地解析 ${n} 份对账单…`,
    errPdf: '无法解析该 PDF，请确认文件有效且包含可选中文本层。',
    errEncrypted: '该 PDF 设有打开密码。',
    errNotPdf: '请拖入或选择 .pdf 格式的银行对账单文件。',
    passwordPromptTitle: '需要密码才能解锁该对账单 PDF',
    passwordPromptHint: '请输入 PDF 打开密码在浏览器本地解锁——密码与文件均不会上传。',
    passwordPlaceholder: '输入 PDF 打开密码…',
    passwordWrongHint: '密码不正确，请核对后重试。',
    passwordUnlockBtn: '本地解锁并解析',
    passwordCancelBtn: '取消',
    scannedWarning:
      '未检测到足够的电子文本层，该文件可能是图片扫描件。建议从网银下载原版电子对账单，或先用本地 OCR 提取文字。',
    appendPdfBtn: '追加月份 PDF',
    appendJanDemoBtn: '+ 追加次月示例',
    replaceBtn: '替换文件',
    clearBtn: '清空',
    inspectPdfShow: '原件对照',
    inspectPdfHide: '收起原件',
    rulesBtn: '解析规则',
    rulesTitle: '解析规则微调',
    optMergeDesc: '自动合并跨行折行摘要',
    optEuroDecimal: '欧式小数逗号格式 (1.234,56)',
    optInvertSign: '反转借贷 / 支出收入方向',
    optReverseOrder: '按时间倒序核验（最新交易在顶部）',
    optReverseOrderAutoTag: '自动识别',
    optCustomSplits: '在 PDF 上直接拖拽列分割线',
    openingBalanceLabel: '期初余额',
    openingBalancePlaceholder: '未识别（可手动填入核验）',
    openingBalanceReset: '重置',
    statRows: '交易笔数',
    statInflow: '总收入 (+)',
    statOutflow: '总支出 (-)',
    statNet: '净现金流',
    statAudit: '余额核验',
    auditAllOk: (ok) => `${ok} 笔一致`,
    auditHasMismatch: (bad) => `${bad} 笔偏差`,
    auditNone: '无余额列',
    tableEyebrow: '可编辑流水核对表',
    tableTitle: '点选任意行即可在原 PDF 高亮溯源 · 导出前支持直接修改',
    searchPlaceholder: '搜索商户、摘要、日期或金额…',
    clearSearchAria: '清除搜索',
    dismissErrorAria: '关闭错误提示',
    dismissToastAria: '关闭提示',
    removeFileAria: (name) => `移除 ${name}`,
    filterAll: '全部',
    filterMismatch: (n) => `仅看偏差 (${n})`,
    filterDebit: '支出',
    filterCredit: '收入',
    colDate: '日期',
    colDesc: '交易摘要',
    colDebit: '支出',
    colCredit: '收入',
    colBalance: '账户余额',
    colAudit: '核验',
    colPage: '页',
    auditOk: '余额连续性核验一致',
    auditMismatch: (exp) => `应为 ${exp}`,
    auditMismatchDetail: (exp, diff) => `按上期余额推算应为 ${exp}（偏差 ${diff}）`,
    auditUnknown: '期初 / 无前序余额',
    fixBalanceBtn: '修正为推算余额',
    verifyOnPdfBtn: '对照原 PDF',
    addRowBtn: '补录一行',
    mergeUpBtn: '合并到上一行',
    deleteRowBtn: '删除',
    dropAppendSlot: '松手将新账单行追加到当前流水表底部',
    dropReplaceHint: '自动衔接余额连续性核验，适合合并多月对账单',
    exportExcelCsv: 'Excel 防乱码 CSV',
    exportStdCsv: '标准 CSV',
    exportJson: 'JSON',
    copyTsv: '复制给 Excel',
    mobilePdfBtn: '原件',
    relayLabel: '本地无缝接力：',
    relayCsvEditor: 'CSV 表格清洗器',
    relayPivot: '数据透视分组统计',
    noRowsHint:
      '自动识别未命中交易行，请点开「原件对照」并开启列分割线，直接在 PDF 上拖拽对齐列边界。',
    noFilterMatch: '当前筛选条件下没有匹配的交易记录。',
    resetFiltersBtn: '重置筛选',
    undoBtn: '撤销',
    undoDeletedRow: '已删除该笔交易',
    undoMergedRow: '已合并到上一行',
    undoEditedCell: '已修改单元格',
    undoEditedOpening: '已更新期初余额',
    undoRemovedFile: (name) => `已移除 ${name}`,
    undoCleared: '已清空账单流水',
    undoReparsed: '已按新规则重新解析',
    undoFixedBalance: '已按推算值修正余额',
    undoAddedRow: '已补录一行交易',
    pagesUnit: (n) => `${n}页`,
    manualRowLabel: '手动',
    mobileTapToEdit: '点击编辑',
    mobileDoneEdit: '完成',
    sourceViewer: {
      title: 'PDF 原件溯源对照',
      pageOf: (cur, total) => `${cur} / ${total} 页`,
      prevPage: '上一页',
      nextPage: '下一页',
      zoomLabel: 'PDF 缩放比例',
      dividersToggle: '拖拽列分割线',
      resetDividers: '恢复自动检测',
      dragHint: '直接在 PDF 顶部左右拖动彩色标尺（也支持键盘方向键微调）',
      clickBandHint: '点击原 PDF 中的高亮交易行，可定位到左侧表格',
      loadingPage: '正在本地渲染 PDF 页面…',
      closeViewer: '关闭 PDF 原件对照',
      locateRow: (date, desc) => `定位到 ${date} ${desc}`,
      dividerLabels: {
        dateEnd: '日期与摘要列分割线',
        descEnd: '摘要与支出列分割线',
        debitEnd: '支出与收入列分割线',
        creditEnd: '收入与余额列分割线',
      },
      colDate: '日期',
      colDesc: '摘要',
      colDebit: '支出',
      colCredit: '收入',
      colBalance: '余额',
    },
  },
  ja: {
    uploadEyebrow: '完全ブラウザローカル解析 · 銀行明細の外部送信ゼロ',
    uploadTitle: '銀行明細・請求書 PDF → クリーンな CSV / Excel',
    privacyBadge: '完全ローカル · 送信ゼロ',
    privacyProof: 'Wi-Fi オフや F12 の Network タブでデータ送信ゼロを確認できます。',
    pickBtn: '明細 PDF を選択（複数可）',
    demoBtn: '2ページ明細サンプル',
    emptyDropPrompt: '銀行明細 PDF を 1 つ以上ドロップして取引行をローカル抽出',
    emptyDropActive: 'ドロップしてローカル解析・取引行を抽出…',
    emptySampleCaptionDesktop: 'このサンプル明細を上部のテーブルへドラッグ、またはクリックで読込',
    emptySampleCaptionMobile: 'タップして2ページの明細サンプルを読み込む',
    emptySampleHintDrag: 'テーブルへドラッグ',
    emptySampleHintTap: 'タップで読込',
    demoCardBank: 'Northwind 銀行 · •••• 4829',
    demoCardMeta: '2026年12月01日 – 12月21日 · 全 2 ページ',
    demoCardRow1Desc: 'STRIPE 売上振込',
    demoCardRow2Desc: 'AWS クラウド利用料',
    demoCardRow3Desc: 'WEWORK オフィス賃料',
    readingLabel: (name) => `${name} を解析中…`,
    readingMultiLabel: (n) => `${n} 件の明細をローカル解析中…`,
    errPdf: 'PDF を解析できませんでした。テキスト層を含む有効な PDF か確認してください。',
    errEncrypted: 'この PDF はパスワードで保護されています。',
    errNotPdf: '.pdf 形式の銀行明細ファイルを選択またはドロップしてください。',
    passwordPromptTitle: 'パスワード保護された明細 PDF',
    passwordPromptHint:
      'PDF パスワードを入力してブラウザ内でローカル解除（外部送信なし）。',
    passwordPlaceholder: 'PDF パスワードを入力…',
    passwordWrongHint: 'パスワードが正しくありません。もう一度お試しください。',
    passwordUnlockBtn: '解除して解析',
    passwordCancelBtn: 'キャンセル',
    scannedWarning:
      'テキスト層がほとんど検出されませんでした。画像スキャン PDF の可能性があります。ネットバンキングから電子明細 PDF を取得してください。',
    appendPdfBtn: 'PDF を追加',
    appendJanDemoBtn: '+ 翌月サンプル追加',
    replaceBtn: '差替',
    clearBtn: 'クリア',
    inspectPdfShow: 'PDF 照合',
    inspectPdfHide: 'PDF を隠す',
    rulesBtn: 'ルール',
    rulesTitle: '抽出ルール設定',
    optMergeDesc: '複数行の摘要を自動結合',
    optEuroDecimal: '欧州カンマ小数形式 (1.234,56)',
    optInvertSign: '出金・入金の符号を反転',
    optReverseOrder: '降順明細（最新取引が上）として検証',
    optReverseOrderAutoTag: '自動',
    optCustomSplits: 'PDF 上で列区切り線を直接ドラッグ',
    openingBalanceLabel: '期首残高',
    openingBalancePlaceholder: '未検出（手入力で残高検証）',
    openingBalanceReset: 'リセット',
    statRows: '取引件数',
    statInflow: '入金 (+)',
    statOutflow: '出金 (-)',
    statNet: '純増減',
    statAudit: '残高検証',
    auditAllOk: (ok) => `${ok} 件一致`,
    auditHasMismatch: (bad) => `${bad} 件不一致`,
    auditNone: '残高列なし',
    tableEyebrow: '抽出・編集可能な取引明細',
    tableTitle: '行クリックで PDF 原紙をハイライト照合 · 出力前に直接編集可能',
    searchPlaceholder: '取引先・摘要・日付・金額で検索…',
    clearSearchAria: '検索をクリア',
    dismissErrorAria: 'エラーを閉じる',
    dismissToastAria: '通知を閉じる',
    removeFileAria: (name) => `${name} を削除`,
    filterAll: 'すべて',
    filterMismatch: (n) => `不一致のみ (${n})`,
    filterDebit: '出金',
    filterCredit: '入金',
    colDate: '日付',
    colDesc: '摘要',
    colDebit: '出金',
    colCredit: '入金',
    colBalance: '残高',
    colAudit: '検証',
    colPage: '頁',
    auditOk: '残高整合性 OK',
    auditMismatch: (exp) => `計算値 ${exp}`,
    auditMismatchDetail: (exp, diff) => `前残高からの計算値 ${exp}（差額 ${diff}）`,
    auditUnknown: '期首 / 前残高なし',
    fixBalanceBtn: '計算値に合わせる',
    verifyOnPdfBtn: 'PDF で確認',
    addRowBtn: '行を追加',
    mergeUpBtn: '上の行と結合',
    deleteRowBtn: '削除',
    dropAppendSlot: 'ここに PDF をドロップして取引行を末尾に追加',
    dropReplaceHint: '複数月の明細を連続残高チェック付きで結合できます',
    exportExcelCsv: 'Excel用 CSV',
    exportStdCsv: '標準 CSV',
    exportJson: 'JSON',
    copyTsv: 'Excel 用コピー',
    mobilePdfBtn: '原紙',
    relayLabel: 'ローカル連携：',
    relayCsvEditor: 'CSV テーブル編集',
    relayPivot: 'ピボット集計',
    noRowsHint:
      '自動で取引行を検出できませんでした。「PDF 照合」から列区切り線をオンにし、PDF 上で境界をドラッグ調整してください。',
    noFilterMatch: '現在の絞り込み条件に一致する行がありません。',
    resetFiltersBtn: '絞り込み解除',
    undoBtn: '元に戻す',
    undoDeletedRow: '行を削除しました',
    undoMergedRow: '上の行と結合しました',
    undoEditedCell: 'セルを編集しました',
    undoEditedOpening: '期首残高を更新しました',
    undoRemovedFile: (name) => `${name} を除外しました`,
    undoCleared: '明細をクリアしました',
    undoReparsed: 'ルール変更で再抽出しました',
    undoFixedBalance: '残高を計算値に修正しました',
    undoAddedRow: '手動行を追加しました',
    pagesUnit: (n) => `${n}頁`,
    manualRowLabel: '手動',
    mobileTapToEdit: 'タップして編集',
    mobileDoneEdit: '完了',
    sourceViewer: {
      title: 'PDF 原紙ハイライト照合',
      pageOf: (cur, total) => `${cur} / ${total}`,
      prevPage: '前のページ',
      nextPage: '次のページ',
      zoomLabel: 'PDF 拡大率',
      dividersToggle: '列区切り線',
      resetDividers: '自動検出に戻す',
      dragHint: '上部のカラーハンドルを左右にドラッグ（矢印キーでも微調整可）',
      clickBandHint: 'PDF 上の取引行をクリックすると対応する明細行へ移動します',
      loadingPage: 'PDF ページをローカル描画中…',
      closeViewer: 'PDF 照合を閉じる',
      locateRow: (date, desc) => `${date} ${desc} を表示`,
      dividerLabels: {
        dateEnd: '日付と摘要の区切り線',
        descEnd: '摘要と出金の区切り線',
        debitEnd: '出金と入金の区切り線',
        creditEnd: '入金と残高の区切り線',
      },
      colDate: '日付',
      colDesc: '摘要',
      colDebit: '出金',
      colCredit: '入金',
      colBalance: '残高',
    },
  },
}

function useIsDesktopLg(): boolean {
  const [isLg, setIsLg] = useState(true)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(min-width: 1024px)')
    const sync = () => setIsLg(mq.matches)
    sync()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync)
      return () => mq.removeEventListener('change', sync)
    }
    return undefined
  }, [])
  return isLg
}

function LazyCopyTsvButton({
  getText,
  disabled,
  label,
}: {
  getText: () => string
  disabled: boolean
  label: string
}) {
  const { messages } = useI18n()
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    if (disabled) return
    const text = getText()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      trackToolOutput('copy')
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <ToolButton
      variant={copied ? 'primary' : 'ghost'}
      size="sm"
      onClick={handleCopy}
      disabled={disabled}
      title={messages.common.copyTitle}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? messages.common.copied : label}</span>
    </ToolButton>
  )
}

function PasswordUnlockPrompt({
  pending,
  busy,
  onChangeDraft,
  onSubmit,
  onCancel,
  copy,
}: {
  pending: PendingEncryptedBatch
  busy: boolean
  onChangeDraft: (val: string) => void
  onSubmit: () => void
  onCancel: () => void
  copy: CopyBundle
}) {
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy && pending.passwordDraft.length > 0) {
      onSubmit()
    }
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="space-y-2.5 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] p-3.5 text-xs shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
          <div>
            <div className="font-bold text-[var(--pt-ink)]">
              {copy.passwordPromptTitle}{' '}
              <span className="pt-mono font-normal text-[var(--pt-ink-muted)]">
                · {pending.lockedFileName}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--pt-ink-muted)]">
              {copy.passwordPromptHint}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
          aria-label={copy.passwordCancelBtn}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToolInput
          size="sm"
          type="password"
          autoFocus
          autoComplete="off"
          value={pending.passwordDraft}
          onChange={(e) => onChangeDraft(e.target.value)}
          placeholder={copy.passwordPlaceholder}
          className="min-w-[200px] flex-1"
        />
        <ToolButton
          type="submit"
          variant="primary"
          size="sm"
          disabled={busy || pending.passwordDraft.length === 0}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
          {copy.passwordUnlockBtn}
        </ToolButton>
        <ToolButton type="button" variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          {copy.passwordCancelBtn}
        </ToolButton>
      </div>

      {pending.wrongPassword && (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--pt-danger)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{copy.passwordWrongHint}</span>
        </div>
      )}
    </form>
  )
}

export function BankStatementToCsvTool() {
  const c = useLocalizedCopy(COPY)
  const navigate = useNavigate()
  const isDesktopLg = useIsDesktopLg()

  const replaceInputRef = useRef<HTMLInputElement>(null)
  const appendInputRef = useRef<HTMLInputElement>(null)
  const runIdRef = useRef(0)
  const sourceSeqRef = useRef(0)
  const manualRowSeqRef = useRef(0)
  const dragDepthRef = useRef(0)
  const isDraggingDemoRef = useRef(false)
  const allThumbBlobUrlsRef = useRef<Set<string>>(new Set())
  const recentRowsTimerRef = useRef<number | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const reparseTimerRef = useRef<number | null>(null)
  const rowDomMapRef = useRef<Map<string, HTMLElement>>(new Map())
  const textEditUndoKeyRef = useRef<string | null>(null)

  const [sources, setSources] = useState<LoadedStatementSource[]>([])
  const [rows, setRows] = useState<BankTransactionRow[]>([])
  const [options, setOptions] = useState<BankParseOptions>({
    useCustomSplits: false,
    splits: DEFAULT_SPLITS,
    mergeMultilineDesc: true,
    decimalCommaEuropean: false,
    invertAmountSign: false,
    reverseOrder: undefined,
  })

  // Keep refs synced for race-safe async handlers
  const sourcesRef = useRef(sources)
  sourcesRef.current = sources
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [isRulesOpen, setIsRulesOpen] = useState(false)
  const [isProofOpen, setIsProofOpen] = useState(false)
  const [activeSourceId, setActiveSourceId] = useState<string>('')
  const [activePage, setActivePage] = useState<number>(1)
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null)
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null)
  const [mobileExpandedRowId, setMobileExpandedRowId] = useState<string | null>(null)

  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [isDraggingDemo, setIsDraggingDemo] = useState(false)
  const [ingesting, setIngesting] = useState<{
    mode: 'replace' | 'append'
    fileName: string
    count: number
  } | null>(null)
  const ingestingRef = useRef(ingesting)
  ingestingRef.current = ingesting

  const [pendingEncrypted, setPendingEncrypted] = useState<PendingEncryptedBatch | null>(null)
  const [recentRowIds, setRecentRowIds] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)

  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([])
  const undoStackRef = useRef(undoStack)
  undoStackRef.current = undoStack
  const [toastLabel, setToastLabel] = useState<string | null>(null)

  const [editingCell, setEditingCell] = useState<{
    id: string
    field: 'debit' | 'credit' | 'balance'
    draft: string
  } | null>(null)
  const skipBlurCommitRef = useRef(false)

  const [editingOpening, setEditingOpening] = useState<string | null>(null)
  const skipOpeningBlurRef = useRef(false)

  // Cleanup blob URLs and timers on unmount
  useEffect(() => {
    const thumbUrls = allThumbBlobUrlsRef.current
    return () => {
      if (recentRowsTimerRef.current !== null) window.clearTimeout(recentRowsTimerRef.current)
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (reparseTimerRef.current !== null) window.clearTimeout(reparseTimerRef.current)
      for (const u of thumbUrls) {
        if (u.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(u)
          } catch {
            // ignore
          }
        }
      }
      thumbUrls.clear()
    }
  }, [])

  const showUndoToast = useCallback((label: string) => {
    setToastLabel(label)
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => {
      setToastLabel(null)
    }, 5200)
  }, [])

  const pushUndoSnapshot = useCallback(
    (label: string, snapRows: BankTransactionRow[], snapSources: LoadedStatementSource[]) => {
      setUndoStack((prev) => [...prev.slice(-24), { label, rows: snapRows, sources: snapSources }])
      showUndoToast(label)
    },
    [showUndoToast],
  )

  const performUndo = useCallback(() => {
    const cur = undoStackRef.current
    if (cur.length === 0) return
    const top = cur[cur.length - 1]
    setUndoStack(cur.slice(0, -1))
    setRows(top.rows)
    setSources(top.sources)
    setEditingCell(null)
    setEditingOpening(null)
    setToastLabel(null)
    if (top.sources.length > 0 && !top.sources.some((s) => s.id === activeSourceId)) {
      setActiveSourceId(top.sources[0].id)
      setActivePage(1)
    }
  }, [activeSourceId])

  // Lock background scroll while mobile PDF bottom sheet is open
  useEffect(() => {
    if (!isProofOpen || isDesktopLg || typeof document === 'undefined') return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isProofOpen, isDesktopLg])

  // Global keyboard shortcuts: Cmd/Ctrl+Z for undo (outside active text inputs) and Escape to close mobile sheet
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isProofOpen && !isDesktopLg) {
        setIsProofOpen(false)
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return
        if (undoStack.length > 0) {
          e.preventDefault()
          performUndo()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isProofOpen, isDesktopLg, undoStack.length, performUndo])

  const markRecentRows = useCallback((ids: string[]) => {
    if (ids.length === 0) return
    setRecentRowIds(new Set(ids))
    if (recentRowsTimerRef.current !== null) window.clearTimeout(recentRowsTimerRef.current)
    recentRowsTimerRef.current = window.setTimeout(() => {
      setRecentRowIds(new Set())
    }, 1150)
  }, [])

  // Core ingestion pipeline (supports 1 or multiple PDFs, replace or append, password unlock, race-guarded)
  const ingestPdfBuffers = useCallback(
    async (
      items: Array<{ bytes: Uint8Array; name: string }>,
      mode: 'replace' | 'append',
      password?: string,
      existingRunId?: number,
    ) => {
      if (items.length === 0) return
      const runId = existingRunId ?? ++runIdRef.current
      setError(null)
      setIngesting({
        mode,
        fileName: items[0].name,
        count: items.length,
      })

      let currentFileName = items[0].name

      try {
        const baseOptions: BankParseOptions =
          mode === 'replace'
            ? { ...optionsRef.current, reverseOrder: undefined }
            : optionsRef.current
        const builtSources: LoadedStatementSource[] = []
        const extractedNewRows: BankTransactionRow[] = []
        let firstDetectedSplits: ColumnSplitsPct | null = null

        for (const item of items) {
          currentFileName = item.name
          const sourceId = `stmt-${++sourceSeqRef.current}`
          const [{ rawPages, pageCount }, preview] = await Promise.all([
            extractPdfStatementTokens(item.bytes, password),
            renderPdfPageCanvas(item.bytes, 1, 72, password),
          ])
          if (runIdRef.current !== runId) return

          const thumbUrl = await createThumbBlobUrl(preview.canvas)
          if (runIdRef.current !== runId) {
            if (thumbUrl.startsWith('blob:')) URL.revokeObjectURL(thumbUrl)
            return
          }
          allThumbBlobUrlsRef.current.add(thumbUrl)

          const parsed = parseBankStatementFromTokens(item.name, rawPages, baseOptions, sourceId)
          if (!firstDetectedSplits && parsed.detectedColumns.headerFound) {
            firstDetectedSplits = parsed.detectedColumns.suggestedSplits
          }

          builtSources.push({
            id: sourceId,
            fileName: item.name,
            bytes: item.bytes,
            ...(password ? { password } : {}),
            pageCount,
            openingBalance: parsed.openingBalance,
            detectedOpeningBalance: parsed.openingBalance,
            suggestedSplits: parsed.detectedColumns.suggestedSplits,
            headerFound: parsed.detectedColumns.headerFound,
            isScannedLikely: parsed.isScannedLikely,
            thumbUrl,
            rawPages,
          })
          extractedNewRows.push(...parsed.rows)
        }

        if (runIdRef.current !== runId) return

        // If auto-parse found 0 rows on a non-scanned PDF, immediately re-parse with custom splits
        // enabled AND open the PDF viewer so rows appear right away without waiting for a drag.
        let finalRows = extractedNewRows
        let nextOptions = baseOptions
        let autoOpenedCustomSplits = false

        if (mode === 'replace' && firstDetectedSplits && !baseOptions.useCustomSplits) {
          nextOptions = { ...nextOptions, splits: firstDetectedSplits }
        }

        if (
          mode === 'replace' &&
          extractedNewRows.length === 0 &&
          builtSources.some((s) => !s.isScannedLikely)
        ) {
          const customOpts: BankParseOptions = {
            ...nextOptions,
            useCustomSplits: true,
          }
          nextOptions = customOpts
          autoOpenedCustomSplits = true
          const reparsedRows: BankTransactionRow[] = []
          for (const src of builtSources) {
            const reparsed = parseBankStatementFromTokens(
              src.fileName,
              src.rawPages,
              customOpts,
              src.id,
            )
            src.openingBalance = reparsed.openingBalance
            src.detectedOpeningBalance = reparsed.openingBalance
            reparsedRows.push(...reparsed.rows)
          }
          finalRows = reparsedRows
        }

        const nextSources =
          mode === 'append' ? [...sourcesRef.current, ...builtSources] : builtSources
        const nextRows =
          mode === 'append' ? [...rowsRef.current, ...finalRows] : finalRows

        setPendingEncrypted(null)
        setSources(nextSources)
        setRows(nextRows)
        setEditingCell(null)
        setEditingOpening(null)
        setFilterMode('all')

        if (mode === 'replace') {
          setUndoStack([])
          setToastLabel(null)
          setSearchQuery('')
          setSelectedRowId(null)
          setMobileExpandedRowId(null)
          setOptions(nextOptions)
        }

        const focusSource = builtSources[builtSources.length - 1]
        if (focusSource) {
          setActiveSourceId(focusSource.id)
          setActivePage(1)
        }

        markRecentRows(finalRows.map((r) => r.id))

        if (autoOpenedCustomSplits) {
          setIsProofOpen(true)
        }
      } catch (err) {
        if (runIdRef.current !== runId) return
        if (isPasswordError(err)) {
          setError(null)
          setPendingEncrypted({
            items,
            mode,
            lockedFileName: currentFileName,
            passwordDraft: '',
            wrongPassword: isIncorrectPasswordError(err) || Boolean(password),
          })
        } else {
          setPendingEncrypted(null)
          setError(c.errPdf)
        }
      } finally {
        if (runIdRef.current === runId) {
          setIngesting(null)
        }
      }
    },
    [c.errPdf, markRecentRows],
  )

  const handleFiles = useCallback(
    async (files: FileList | File[], mode: 'replace' | 'append') => {
      const pdfs = Array.from(files).filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
      )
      if (pdfs.length === 0) {
        setError(c.errNotPdf)
        return
      }
      const runId = ++runIdRef.current
      setError(null)
      setPendingEncrypted(null)
      setIngesting({
        mode,
        fileName: pdfs[0].name,
        count: pdfs.length,
      })
      try {
        const buffers = await Promise.all(
          pdfs.map(async (f) => ({
            bytes: new Uint8Array(await f.arrayBuffer()),
            name: f.name,
          })),
        )
        if (runIdRef.current !== runId) return
        await ingestPdfBuffers(buffers, mode, undefined, runId)
      } catch {
        if (runIdRef.current !== runId) return
        setError(c.errPdf)
        setIngesting(null)
      }
    },
    [c.errNotPdf, c.errPdf, ingestPdfBuffers],
  )

  useRelayedFiles('bank-statement-pdf-to-csv', (relayed) => {
    if (relayed.length > 0) void handleFiles(relayed, 'replace')
  })

  const handleLoadDemo = useCallback(
    async (mode: 'replace' | 'append' = 'replace') => {
      // Prevent rapid double-clicks from appending the demo statement twice
      if (ingestingRef.current) return
      const runId = ++runIdRef.current
      const name =
        mode === 'append'
          ? 'Northwind-Business-Statement-Jan2027.pdf'
          : 'Northwind-Business-Statement-Dec2026.pdf'
      setError(null)
      setPendingEncrypted(null)
      setIngesting({ mode, fileName: name, count: 1 })
      try {
        const samples = await import('#/tools/pdf/bankStatementSamples')
        const bytes =
          mode === 'append'
            ? await samples.generateSampleNextMonthPdf()
            : await samples.generateSampleBankStatementPdf()
        if (runIdRef.current !== runId) return
        await ingestPdfBuffers([{ bytes, name }], mode, undefined, runId)
      } catch {
        if (runIdRef.current !== runId) return
        setError(c.errPdf)
        setIngesting(null)
      }
    },
    [c.errPdf, ingestPdfBuffers],
  )

  const handleUnlockPendingEncrypted = useCallback(() => {
    if (!pendingEncrypted || ingestingRef.current) return
    void ingestPdfBuffers(
      pendingEncrypted.items,
      pendingEncrypted.mode,
      pendingEncrypted.passwordDraft,
    )
  }, [pendingEncrypted, ingestPdfBuffers])

  // Pure re-parse helper shared by immediate rule toggles and debounced divider drags
  const reparseSourcesWithOptions = useCallback((nextOpts: BankParseOptions) => {
    const curSources = sourcesRef.current
    if (curSources.length === 0) return

    const rebuiltRows: BankTransactionRow[] = []
    const updatedSources: LoadedStatementSource[] = []
    for (const src of curSources) {
      const parsed = parseBankStatementFromTokens(src.fileName, src.rawPages, nextOpts, src.id)
      const userOverrodeOpening =
        src.detectedOpeningBalance !== undefined &&
        src.openingBalance !== src.detectedOpeningBalance
      updatedSources.push({
        ...src,
        openingBalance: userOverrodeOpening ? src.openingBalance : parsed.openingBalance,
        detectedOpeningBalance: parsed.openingBalance,
      })
      rebuiltRows.push(...parsed.rows)
    }
    setSources(updatedSources)
    setRows(rebuiltRows)
    setEditingCell(null)
  }, [])

  // Explicit re-parse when user changes parsing options
  const applyOptionsAndReparse = useCallback(
    (updater: (prev: BankParseOptions) => BankParseOptions, recordUndo = true) => {
      if (reparseTimerRef.current !== null) {
        window.clearTimeout(reparseTimerRef.current)
        reparseTimerRef.current = null
      }
      const nextOpts = updater(optionsRef.current)
      setOptions(nextOpts)
      const curSources = sourcesRef.current
      if (curSources.length === 0) return

      if (recordUndo && rowsRef.current.length > 0) {
        pushUndoSnapshot(c.undoReparsed, rowsRef.current, curSources)
      }

      reparseSourcesWithOptions(nextOpts)
    },
    [c.undoReparsed, pushUndoSnapshot, reparseSourcesWithOptions],
  )

  // Multi-source opening balance lookup map for accurate cross-statement balance audit
  const openingBalanceBySource = useMemo(() => {
    const map = new Map<string, number | null>()
    for (const s of sources) {
      map.set(s.id, s.openingBalance)
    }
    return map
  }, [sources])

  const auditedSummary = useMemo(
    () =>
      auditRunningBalances(
        rows,
        sources[0]?.openingBalance ?? null,
        openingBalanceBySource,
        { reverseOrder: options.reverseOrder ?? 'auto' },
      ),
    [rows, sources, openingBalanceBySource, options.reverseOrder],
  )

  const activeOpeningSource = useMemo(
    () => sources.find((s) => s.id === activeSourceId) ?? sources[0] ?? null,
    [sources, activeSourceId],
  )

  const hasAnyScannedWarning = useMemo(
    () => sources.some((s) => s.isScannedLikely),
    [sources],
  )

  const canShowAppendJanDemo = useMemo(() => {
    const hasDec = sources.some((s) => s.fileName === 'Northwind-Business-Statement-Dec2026.pdf')
    const hasJan = sources.some((s) => s.fileName === 'Northwind-Business-Statement-Jan2027.pdf')
    return hasDec && !hasJan
  }, [sources])

  const rowIndexMap = useMemo(() => {
    const map = new Map<string, number>()
    rows.forEach((r, idx) => map.set(r.id, idx))
    return map
  }, [rows])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return auditedSummary.rows.filter((r) => {
      if (filterMode === 'mismatch' && r.balanceStatus !== 'mismatch') return false
      if (filterMode === 'debit' && (r.debit === null || r.debit <= 0)) return false
      if (filterMode === 'credit' && (r.credit === null || r.credit <= 0)) return false
      if (!q) return true
      return (
        r.date.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        (r.sourceFileName?.toLowerCase().includes(q) ?? false) ||
        String(r.debit ?? '').includes(q) ||
        String(r.credit ?? '').includes(q) ||
        String(r.balance ?? '').includes(q)
      )
    })
  }, [auditedSummary.rows, searchQuery, filterMode])

  const updateRowCell = useCallback(
    (
      id: string,
      field: 'date' | 'description' | 'debit' | 'credit' | 'balance',
      rawVal: string,
    ) => {
      const curRows = rowsRef.current
      const target = curRows.find((r) => r.id === id)
      if (!target) return

      if (field === 'date' || field === 'description') {
        if (target[field] === rawVal) return
        const editKey = `${id}::${field}`
        if (textEditUndoKeyRef.current !== editKey) {
          textEditUndoKeyRef.current = editKey
          pushUndoSnapshot(c.undoEditedCell, curRows, sourcesRef.current)
        }
        setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: rawVal } : r)))
        return
      }

      const { valid, value } = parseUserNumberInput(rawVal, optionsRef.current.decimalCommaEuropean)
      if (!valid) return

      // Enforce non-negative magnitude for Debit & Credit; keep Balance signed
      const num =
        value !== null
          ? field === 'debit' || field === 'credit'
            ? Math.abs(value)
            : value
          : null

      if (target[field] === num) return

      pushUndoSnapshot(c.undoEditedCell, curRows, sourcesRef.current)
      setRows((prev) =>
        prev.map((r) => {
          if (r.id !== id) return r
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
    },
    [c.undoEditedCell, pushUndoSnapshot],
  )

  const handleTextCellFocus = useCallback(() => {
    textEditUndoKeyRef.current = null
  }, [])

  const handleTextCellBlur = useCallback(() => {
    textEditUndoKeyRef.current = null
  }, [])

  const getNumericCellProps = (
    row: BankTransactionRow,
    field: 'debit' | 'credit' | 'balance',
  ) => {
    const isEditing = editingCell?.id === row.id && editingCell.field === field
    const formatted = formatEditableNumber(row[field], options.decimalCommaEuropean)
    return {
      inputMode: 'decimal' as const,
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

  const commitOpeningBalance = useCallback(
    (sourceId: string, rawVal: string) => {
      const { valid, value } = parseUserNumberInput(rawVal, optionsRef.current.decimalCommaEuropean)
      if (!valid) return
      const curSources = sourcesRef.current
      const target = curSources.find((s) => s.id === sourceId)
      if (!target || target.openingBalance === value) return
      pushUndoSnapshot(c.undoEditedOpening, rowsRef.current, curSources)
      setSources((prev) =>
        prev.map((s) => (s.id === sourceId ? { ...s, openingBalance: value } : s)),
      )
    },
    [c.undoEditedOpening, pushUndoSnapshot],
  )

  const resetOpeningBalance = useCallback(
    (sourceId: string) => {
      const curSources = sourcesRef.current
      const target = curSources.find((s) => s.id === sourceId)
      if (!target) return
      const detected = target.detectedOpeningBalance ?? null
      if (target.openingBalance === detected) return
      pushUndoSnapshot(c.undoEditedOpening, rowsRef.current, curSources)
      setSources((prev) =>
        prev.map((s) => (s.id === sourceId ? { ...s, openingBalance: detected } : s)),
      )
      setEditingOpening(null)
    },
    [c.undoEditedOpening, pushUndoSnapshot],
  )

  const deleteRow = useCallback(
    (id: string) => {
      pushUndoSnapshot(c.undoDeletedRow, rowsRef.current, sourcesRef.current)
      setRows((prev) => prev.filter((r) => r.id !== id))
      setEditingCell((prev) => (prev?.id === id ? null : prev))
      setSelectedRowId((prev) => (prev === id ? null : prev))
      setMobileExpandedRowId((prev) => (prev === id ? null : prev))
    },
    [c.undoDeletedRow, pushUndoSnapshot],
  )

  const mergeRowUp = useCallback(
    (id: string) => {
      const cur = rowsRef.current
      const idx = cur.findIndex((r) => r.id === id)
      if (idx <= 0) return
      const prevRow = cur[idx - 1]
      const curRow = cur[idx]

      pushUndoSnapshot(c.undoMergedRow, cur, sourcesRef.current)

      const mergedDesc = [prevRow.description, curRow.description]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ')

      const mergedDebit = prevRow.debit ?? curRow.debit
      const mergedCredit = prevRow.credit ?? curRow.credit
      const mergedBalance = prevRow.balance ?? curRow.balance
      const mergedAmount =
        mergedDebit !== null || mergedCredit !== null
          ? Number(((mergedCredit ?? 0) - (mergedDebit ?? 0)).toFixed(2))
          : (prevRow.amount ?? curRow.amount)

      let mergedSourceBox = prevRow.sourceBox
      if (
        prevRow.sourceBox &&
        curRow.sourceBox &&
        prevRow.page === curRow.page &&
        prevRow.sourceId === curRow.sourceId
      ) {
        const topPct = Math.min(prevRow.sourceBox.topPct, curRow.sourceBox.topPct)
        const bottomPct = Math.max(
          prevRow.sourceBox.topPct + prevRow.sourceBox.heightPct,
          curRow.sourceBox.topPct + curRow.sourceBox.heightPct,
        )
        const leftPct = Math.min(prevRow.sourceBox.leftPct, curRow.sourceBox.leftPct)
        const rightPct = Math.max(
          prevRow.sourceBox.leftPct + prevRow.sourceBox.widthPct,
          curRow.sourceBox.leftPct + curRow.sourceBox.widthPct,
        )
        mergedSourceBox = {
          ...prevRow.sourceBox,
          topPct,
          heightPct: Math.max(1.4, Math.round((bottomPct - topPct) * 100) / 100),
          leftPct,
          widthPct: Math.max(2, Math.round((rightPct - leftPct) * 100) / 100),
        }
      }

      const mergedRow: BankTransactionRow = {
        ...prevRow,
        description: mergedDesc,
        debit: mergedDebit,
        credit: mergedCredit,
        amount: mergedAmount,
        balance: mergedBalance,
        sourceBox: mergedSourceBox,
      }

      const nextRows = [...cur.slice(0, idx - 1), mergedRow, ...cur.slice(idx + 1)]
      setRows(nextRows)
      setEditingCell((prev) => (prev?.id === id ? null : prev))
      setSelectedRowId(prevRow.id)
      setMobileExpandedRowId((prev) => (prev === id ? prevRow.id : prev))
    },
    [c.undoMergedRow, pushUndoSnapshot],
  )

  const fixMismatchBalance = useCallback(
    (row: BankTransactionRow) => {
      if (row.expectedBalance === null || !Number.isFinite(row.expectedBalance)) return
      pushUndoSnapshot(c.undoFixedBalance, rowsRef.current, sourcesRef.current)
      const targetBal = Number(row.expectedBalance.toFixed(2))
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, balance: targetBal } : r)),
      )
    },
    [c.undoFixedBalance, pushUndoSnapshot],
  )

  const addManualRow = useCallback(() => {
    pushUndoSnapshot(c.undoAddedRow, rowsRef.current, sourcesRef.current)
    const lastRow = rowsRef.current[rowsRef.current.length - 1]
    const id = `manual-${++manualRowSeqRef.current}`
    const newRow: BankTransactionRow = {
      id,
      sourceId: lastRow?.sourceId ?? sourcesRef.current[0]?.id,
      sourceFileName: lastRow?.sourceFileName ?? sourcesRef.current[0]?.fileName,
      page: lastRow?.page ?? 1,
      date: lastRow?.date ?? new Date().toISOString().slice(0, 10),
      description: '',
      debit: null,
      credit: null,
      amount: null,
      balance: lastRow?.balance ?? null,
      balanceStatus: 'unknown',
      expectedBalance: null,
    }
    setRows((prev) => [...prev, newRow])
    setFilterMode('all')
    setSelectedRowId(id)
    setMobileExpandedRowId(id)
    markRecentRows([id])
  }, [c.undoAddedRow, markRecentRows, pushUndoSnapshot])

  const removeSource = useCallback(
    (sourceId: string) => {
      const target = sourcesRef.current.find((s) => s.id === sourceId)
      if (!target) return
      pushUndoSnapshot(c.undoRemovedFile(target.fileName), rowsRef.current, sourcesRef.current)
      const remainingSources = sourcesRef.current.filter((s) => s.id !== sourceId)
      const remainingRows = rowsRef.current.filter((r) => r.sourceId !== sourceId)
      setSources(remainingSources)
      setRows(remainingRows)
      setEditingCell(null)
      setEditingOpening(null)
      if (activeSourceId === sourceId) {
        setActiveSourceId(remainingSources[0]?.id ?? '')
        setActivePage(1)
      }
      if (remainingSources.length === 0) {
        setIsProofOpen(false)
      }
    },
    [activeSourceId, c, pushUndoSnapshot],
  )

  const clearAll = useCallback(() => {
    if (sourcesRef.current.length === 0) return
    pushUndoSnapshot(c.undoCleared, rowsRef.current, sourcesRef.current)
    setSources([])
    setRows([])
    setEditingCell(null)
    setEditingOpening(null)
    setSelectedRowId(null)
    setHoveredRowId(null)
    setMobileExpandedRowId(null)
    setIsProofOpen(false)
    setPendingEncrypted(null)
    setError(null)
  }, [c.undoCleared, pushUndoSnapshot])

  // Inspect a specific row on the PDF viewer (opens viewer + jumps to source & page)
  const inspectRowOnPdf = useCallback((row: BankTransactionRow) => {
    setSelectedRowId(row.id)
    if (row.sourceId) setActiveSourceId(row.sourceId)
    setActivePage(row.page || 1)
    setIsProofOpen(true)
  }, [])

  // Reverse jump: clicking a highlighted band on the PDF focuses & scrolls to the ledger row
  const handleSelectRowFromPdf = useCallback(
    (rowId: string) => {
      setSelectedRowId(rowId)
      setMobileExpandedRowId(rowId)
      if (!isDesktopLg) {
        setIsProofOpen(false)
      }
      window.requestAnimationFrame(() => {
        const el = rowDomMapRef.current.get(rowId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      })
    },
    [isDesktopLg],
  )

  // Flicker-free drag-and-drop handlers for the whole workbench
  const handleWorkspaceDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current += 1
    setIsDraggingOver(true)
  }

  const handleWorkspaceDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = isDraggingDemoRef.current ? 'move' : 'copy'
  }

  const handleWorkspaceDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDraggingOver(false)
    }
  }

  const handleWorkspaceDrop = (
    e: DragEvent<HTMLDivElement>,
    forceMode?: 'replace' | 'append',
  ) => {
    e.preventDefault()
    e.stopPropagation()
    dragDepthRef.current = 0
    setIsDraggingOver(false)

    const isDemoDrop =
      isDraggingDemoRef.current || e.dataTransfer.types.includes(DEMO_DRAG_MIME)
    isDraggingDemoRef.current = false
    setIsDraggingDemo(false)

    if (isDemoDrop) {
      void handleLoadDemo(sourcesRef.current.length > 0 ? 'append' : 'replace')
      return
    }

    if (e.dataTransfer.files?.length) {
      const targetMode =
        forceMode ?? (sourcesRef.current.length > 0 ? 'append' : 'replace')
      void handleFiles(e.dataTransfer.files, targetMode)
    }
  }

  const handleDividerDragStart = useCallback(() => {
    if (rowsRef.current.length > 0) {
      pushUndoSnapshot(c.undoReparsed, rowsRef.current, sourcesRef.current)
    }
  }, [c.undoReparsed, pushUndoSnapshot])

  // Visual splits update at 60fps; heavy token re-parse is debounced during drag and flushed on pointerup
  const handleDividerChange = useCallback(
    (nextSplits: ColumnSplitsPct) => {
      const normalized = normalizeColumnSplits(nextSplits)
      const nextOpts: BankParseOptions = {
        ...optionsRef.current,
        useCustomSplits: true,
        splits: normalized,
      }
      setOptions(nextOpts)
      if (reparseTimerRef.current !== null) {
        window.clearTimeout(reparseTimerRef.current)
      }
      reparseTimerRef.current = window.setTimeout(() => {
        reparseTimerRef.current = null
        reparseSourcesWithOptions(optionsRef.current)
      }, 110)
    },
    [reparseSourcesWithOptions],
  )

  const handleDividerDragEnd = useCallback(
    (finalSplits: ColumnSplitsPct) => {
      if (reparseTimerRef.current !== null) {
        window.clearTimeout(reparseTimerRef.current)
        reparseTimerRef.current = null
      }
      const normalized = normalizeColumnSplits(finalSplits)
      const nextOpts: BankParseOptions = {
        ...optionsRef.current,
        useCustomSplits: true,
        splits: normalized,
      }
      setOptions(nextOpts)
      reparseSourcesWithOptions(nextOpts)
    },
    [reparseSourcesWithOptions],
  )

  const handleResetDividers = useCallback(() => {
    const active = sourcesRef.current.find((s) => s.id === activeSourceId) ?? sourcesRef.current[0]
    const suggested = active?.suggestedSplits ?? DEFAULT_SPLITS
    applyOptionsAndReparse(
      (prev) => ({
        ...prev,
        useCustomSplits: false,
        splits: normalizeColumnSplits(suggested),
      }),
      true,
    )
  }, [activeSourceId, applyOptionsAndReparse])

  const stem = useMemo(() => {
    if (sources.length === 0) return 'bank-statement'
    if (sources.length === 1) return sanitizeStem(sources[0].fileName)
    return `${sanitizeStem(sources[0].fileName)}-plus-${sources.length - 1}`
  }, [sources])

  const handleDownloadCsv = useCallback(
    (includeBom: boolean) => {
      const csv = serializeTransactionsToCsv(auditedSummary.rows, includeBom)
      downloadText(
        csv,
        includeBom ? `${stem}-excel.csv` : `${stem}.csv`,
        'text/csv;charset=utf-8',
      )
      trackToolOutput('download')
    },
    [auditedSummary.rows, stem],
  )

  const handleDownloadJson = useCallback(() => {
    const json = serializeTransactionsToJson(auditedSummary.rows)
    downloadText(json, `${stem}.json`, 'application/json;charset=utf-8')
    trackToolOutput('download')
  }, [auditedSummary.rows, stem])

  const getLazyTsvText = useCallback(
    () => serializeTransactionsToTsv(auditedSummary.rows),
    [auditedSummary.rows],
  )

  const handleRelayCsv = (targetToolId: string) => {
    const csvStd = serializeTransactionsToCsv(auditedSummary.rows, false)
    stageTextRelay({
      text: csvStd,
      targetToolId,
      fromLabel: 'Bank Statement PDF to CSV',
    })
    void navigate({ to: '/tools/$toolId', params: { toolId: targetToolId } })
  }

  const effectiveReverseOrder = options.reverseOrder ?? auditedSummary.resolvedReverseOrder
  const isAutoReverseDetected =
    options.reverseOrder === undefined && auditedSummary.resolvedReverseOrder

  const hasNonDefaultRules =
    options.decimalCommaEuropean ||
    options.invertAmountSign ||
    options.useCustomSplits ||
    options.reverseOrder !== undefined ||
    !options.mergeMultilineDesc

  const totalPages = useMemo(
    () => sources.reduce((sum, s) => sum + s.pageCount, 0),
    [sources],
  )

  const isEmpty = sources.length === 0
  const euro = options.decimalCommaEuropean

  return (
    <div
      className="relative space-y-4 pb-24 md:pb-4"
      onDragEnter={handleWorkspaceDragEnter}
      onDragOver={handleWorkspaceDragOver}
      onDragLeave={handleWorkspaceDragLeave}
      onDrop={(e) => handleWorkspaceDrop(e)}
    >
      {/* Hidden File Inputs (Replace & Append) */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files, 'replace')
          e.target.value = ''
        }}
      />
      <input
        ref={appendInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files, 'append')
          e.target.value = ''
        }}
      />

      {/* ====================================================================
          EMPTY STATE: "Statement to Row" Tactile Stage (Desktop Drag / Mobile Tap)
         ==================================================================== */}
      {isEmpty ? (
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
          <div className="space-y-4">
            {/* Target Ledger Drop Zone */}
            <div
              onClick={() => replaceInputRef.current?.click()}
              className={`group relative cursor-pointer overflow-hidden border-2 transition-all duration-200 ${
                isDraggingOver || isDraggingDemo
                  ? 'pt-bs-drop-slot border-solid border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                  : 'border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 hover:border-[var(--pt-accent)]'
              }`}
            >
              {/* Miniature Ledger Chrome Preview */}
              <div className="flex items-center justify-between border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3.5 py-2 pt-mono text-[11px]">
                <div className="flex items-center gap-3 text-[var(--pt-ink-muted)]">
                  <span>{c.colDate}</span>
                  <span>{c.colDesc}</span>
                  <span className="hidden sm:inline">{c.colDebit}</span>
                  <span className="hidden sm:inline">{c.colCredit}</span>
                  <span>{c.colBalance}</span>
                </div>
                <span className="font-semibold text-[var(--pt-ink)]">
                  {ingesting ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--pt-accent)]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {ingesting.count > 1
                        ? c.readingMultiLabel(ingesting.count)
                        : c.readingLabel(ingesting.fileName)}
                    </span>
                  ) : (
                    'CSV / Excel'
                  )}
                </span>
              </div>

              {/* Drop Invitation Body */}
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-6 text-center sm:py-8">
                <div
                  className={`flex h-11 w-11 items-center justify-center border transition-transform duration-200 ${
                    isDraggingOver || isDraggingDemo
                      ? 'scale-110 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)] group-hover:scale-105'
                  }`}
                >
                  {ingesting ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>

                <div>
                  <div className="text-sm font-bold text-[var(--pt-ink)]">
                    {ingesting
                      ? ingesting.count > 1
                        ? c.readingMultiLabel(ingesting.count)
                        : c.readingLabel(ingesting.fileName)
                      : isDraggingOver || isDraggingDemo
                        ? c.emptyDropActive
                        : c.emptyDropPrompt}
                  </div>
                  <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
                    <Lock className="h-3 w-3 shrink-0 text-[var(--pt-success)]" />
                    <span>{c.privacyProof}</span>
                  </p>
                </div>

                <div className="flex w-full flex-col items-stretch justify-center gap-2 pt-1 sm:w-auto sm:flex-row sm:items-center">
                  <ToolButton
                    variant="primary"
                    size="md"
                    disabled={Boolean(ingesting)}
                    onClick={(e) => {
                      e.stopPropagation()
                      replaceInputRef.current?.click()
                    }}
                  >
                    <FileText className="h-4 w-4" />
                    {c.pickBtn}
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="md"
                    disabled={Boolean(ingesting)}
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleLoadDemo('replace')
                    }}
                  >
                    <Sparkles className="h-4 w-4" />
                    {c.demoBtn}
                  </ToolButton>
                </div>
              </div>
            </div>

            {pendingEncrypted && (
              <PasswordUnlockPrompt
                pending={pendingEncrypted}
                busy={Boolean(ingesting)}
                onChangeDraft={(val) =>
                  setPendingEncrypted((prev) =>
                    prev ? { ...prev, passwordDraft: val, wrongPassword: false } : null,
                  )
                }
                onSubmit={handleUnlockPendingEncrypted}
                onCancel={() => setPendingEncrypted(null)}
                copy={c}
              />
            )}

            {/* Tactile Draggable Sample Statement Paper Card (Desktop: Drag or Click; Mobile: Clean Tap Card) */}
            <div className="flex flex-col items-center gap-2 pt-1">
              <div
                role="button"
                tabIndex={0}
                draggable={!ingesting}
                data-dragging={isDraggingDemo ? 'true' : 'false'}
                onDragStart={(e) => {
                  isDraggingDemoRef.current = true
                  setIsDraggingDemo(true)
                  e.dataTransfer.setData(DEMO_DRAG_MIME, 'sample-dec-2026')
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => {
                  isDraggingDemoRef.current = false
                  setIsDraggingDemo(false)
                  dragDepthRef.current = 0
                  setIsDraggingOver(false)
                }}
                onClick={() => {
                  if (!ingesting) void handleLoadDemo('replace')
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !ingesting) {
                    e.preventDefault()
                    void handleLoadDemo('replace')
                  }
                }}
                className="pt-bs-paper-card relative w-full max-w-[340px] cursor-grab overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3 text-left shadow-md active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
              >
                {ingesting && (
                  <div className="pt-bs-scan-beam pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-[var(--pt-accent-soft)] to-transparent" />
                )}

                <div className="flex items-start justify-between gap-2 border-b border-dashed border-[var(--pt-border-subtle)] pb-2">
                  <div>
                    <div className="pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink)] uppercase">
                      {c.demoCardBank}
                    </div>
                    <div className="text-[11px] text-[var(--pt-ink-muted)]">
                      {c.demoCardMeta}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)]">
                    <GripVertical className="hidden h-3 w-3 sm:inline" />
                    <span className="hidden sm:inline">{c.emptySampleHintDrag}</span>
                    <span className="sm:hidden">{c.emptySampleHintTap}</span>
                  </span>
                </div>

                {/* Mini statement preview lines with subtle field highlight hints */}
                <div className="mt-2 space-y-1 pt-mono text-[10px] leading-snug text-[var(--pt-ink-soft)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-[2px] bg-[var(--pt-accent-soft)] px-1 text-[var(--pt-ink)]">
                      12/01
                    </span>
                    <span className="min-w-0 flex-1 truncate">{c.demoCardRow1Desc}</span>
                    <span className="rounded-[2px] bg-[var(--pt-diff-add-bg)] px-1 font-semibold text-[var(--pt-success)]">
                      +{fmtMoney(4280, euro)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-1 text-[var(--pt-ink-muted)]">12/02</span>
                    <span className="min-w-0 flex-1 truncate">{c.demoCardRow2Desc}</span>
                    <span className="px-1 text-[var(--pt-danger)]">-{fmtMoney(184.35, euro)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-1 text-[var(--pt-ink-muted)]">12/04</span>
                    <span className="min-w-0 flex-1 truncate">{c.demoCardRow3Desc}</span>
                    <span className="px-1 text-[var(--pt-danger)]">-{fmtMoney(1250, euro)}</span>
                  </div>
                </div>
              </div>

              <span className="text-center text-[11px] text-[var(--pt-ink-muted)]">
                <span className="hidden sm:inline">{c.emptySampleCaptionDesktop}</span>
                <span className="sm:hidden">{c.emptySampleCaptionMobile}</span>
              </span>
            </div>

            {error && (
              <div className="flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </ToolPanel>
      ) : (
        <>
          {/* ====================================================================
              LOADED WORKSPACE: Compact Collapsed File Bar + Actions
             ==================================================================== */}
          <div className="pt-panel p-3 sm:px-4 sm:py-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Collapsed Statement Chips */}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {sources.map((src) => {
                  const isActiveSrc = src.id === (activeSourceId || sources[0]?.id)
                  return (
                    <div
                      key={src.id}
                      className={`group flex max-w-full items-center gap-2 border px-2 py-1 text-xs transition-colors ${
                        isActiveSrc && isProofOpen
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSourceId(src.id)
                          setActivePage(1)
                          setIsProofOpen(true)
                        }}
                        className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
                        title={c.inspectPdfShow}
                      >
                        {src.thumbUrl ? (
                          <img
                            src={src.thumbUrl}
                            alt=""
                            className="h-7 w-5 shrink-0 border border-[var(--pt-border-subtle)] bg-white object-cover shadow-xs"
                          />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                        )}
                        <div className="min-w-0">
                          <div className="max-w-[150px] truncate font-semibold text-[var(--pt-ink)] sm:max-w-[220px]">
                            {src.fileName}
                          </div>
                          <div className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">
                            {c.pagesUnit(src.pageCount)}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => removeSource(src.id)}
                        className="cursor-pointer p-0.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        aria-label={c.removeFileAria(src.fileName)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                })}

                <ToolBadge tone="success" className="hidden sm:inline-flex">
                  <Lock className="h-3 w-3" />
                  {c.privacyBadge}
                </ToolBadge>
              </div>

              {/* Compact Workspace Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  disabled={Boolean(ingesting)}
                  onClick={() => appendInputRef.current?.click()}
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  {c.appendPdfBtn}
                </ToolButton>

                {canShowAppendJanDemo && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={Boolean(ingesting)}
                    onClick={() => void handleLoadDemo('append')}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    {c.appendJanDemoBtn}
                  </ToolButton>
                )}

                <ToolButton
                  variant={isProofOpen ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setIsProofOpen((v) => !v)}
                >
                  {isProofOpen ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  {isProofOpen ? c.inspectPdfHide : c.inspectPdfShow}
                </ToolButton>

                <ToolButton
                  variant={isRulesOpen ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setIsRulesOpen((v) => !v)}
                  className="relative"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {c.rulesBtn}
                  {hasNonDefaultRules && !isRulesOpen && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(ingesting)}
                  onClick={() => replaceInputRef.current?.click()}
                >
                  {c.replaceBtn}
                </ToolButton>

                <ToolButton variant="ghost" size="sm" onClick={clearAll}>
                  {c.clearBtn}
                </ToolButton>
              </div>
            </div>

            {/* Inline Password Unlock when appending an encrypted PDF */}
            {pendingEncrypted && (
              <div className="mt-3">
                <PasswordUnlockPrompt
                  pending={pendingEncrypted}
                  busy={Boolean(ingesting)}
                  onChangeDraft={(val) =>
                    setPendingEncrypted((prev) =>
                      prev ? { ...prev, passwordDraft: val, wrongPassword: false } : null,
                    )
                  }
                  onSubmit={handleUnlockPendingEncrypted}
                  onCancel={() => setPendingEncrypted(null)}
                  copy={c}
                />
              </div>
            )}

            {/* Collapsible Parsing Rules Drawer */}
            {isRulesOpen && (
              <div className="mt-3 space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
                  <ToolToggle
                    checked={options.mergeMultilineDesc}
                    onChange={(v) =>
                      applyOptionsAndReparse((p) => ({ ...p, mergeMultilineDesc: v }))
                    }
                    label={c.optMergeDesc}
                  />
                  <ToolToggle
                    checked={options.decimalCommaEuropean}
                    onChange={(v) =>
                      applyOptionsAndReparse((p) => ({ ...p, decimalCommaEuropean: v }))
                    }
                    label={c.optEuroDecimal}
                  />
                  <ToolToggle
                    checked={options.invertAmountSign}
                    onChange={(v) =>
                      applyOptionsAndReparse((p) => ({ ...p, invertAmountSign: v }))
                    }
                    label={c.optInvertSign}
                  />
                  <div className="inline-flex items-center gap-1.5">
                    <ToolToggle
                      checked={effectiveReverseOrder}
                      onChange={(v) => setOptions((p) => ({ ...p, reverseOrder: v }))}
                      label={c.optReverseOrder}
                    />
                    {isAutoReverseDetected && (
                      <ToolBadge tone="accent">{c.optReverseOrderAutoTag}</ToolBadge>
                    )}
                  </div>
                  <ToolToggle
                    checked={options.useCustomSplits}
                    onChange={(v) => {
                      applyOptionsAndReparse((p) => ({ ...p, useCustomSplits: v }))
                      if (v) setIsProofOpen(true)
                    }}
                    label={c.optCustomSplits}
                  />
                </div>

                {/* Editable Opening Balance override for running-balance reconciliation */}
                {activeOpeningSource && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5 text-xs">
                    <label className="inline-flex flex-wrap items-center gap-2">
                      <span className="pt-label">
                        {c.openingBalanceLabel}
                        {sources.length > 1 ? ` (${activeOpeningSource.fileName})` : ''}
                      </span>
                      <ToolInput
                        size="sm"
                        inputMode="decimal"
                        value={
                          editingOpening !== null
                            ? editingOpening
                            : formatEditableNumber(activeOpeningSource.openingBalance, euro)
                        }
                        placeholder={c.openingBalancePlaceholder}
                        onFocus={() => {
                          skipOpeningBlurRef.current = false
                          setEditingOpening(
                            formatEditableNumber(activeOpeningSource.openingBalance, euro),
                          )
                        }}
                        onChange={(e) => setEditingOpening(e.target.value)}
                        onBlur={(e) => {
                          if (skipOpeningBlurRef.current) {
                            skipOpeningBlurRef.current = false
                            return
                          }
                          if (editingOpening !== null) {
                            commitOpeningBalance(activeOpeningSource.id, e.currentTarget.value)
                            setEditingOpening(null)
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.currentTarget.blur()
                          } else if (e.key === 'Escape') {
                            skipOpeningBlurRef.current = true
                            setEditingOpening(null)
                            e.currentTarget.blur()
                          }
                        }}
                        className="w-48 pt-mono text-right"
                      />
                    </label>
                    {activeOpeningSource.detectedOpeningBalance !== undefined &&
                      activeOpeningSource.openingBalance !==
                        activeOpeningSource.detectedOpeningBalance && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => resetOpeningBalance(activeOpeningSource.id)}
                        >
                          <RotateCcw className="h-3 w-3" />
                          {c.openingBalanceReset}
                        </ToolButton>
                      )}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-2.5 flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">{error}</span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="cursor-pointer opacity-75 hover:opacity-100"
                  aria-label={c.dismissErrorAria}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {hasAnyScannedWarning && (
              <div className="mt-2.5 flex items-start gap-2 border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span>{c.scannedWarning}</span>
              </div>
            )}
          </div>

          {/* ====================================================================
              ODOMETER SUMMARY STATS (2-col Bento on Mobile, 5-col Strip on Desktop)
             ==================================================================== */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <div className="pt-stat-tile px-3 py-2.5">
              <div className="pt-label">{c.statRows}</div>
              <div className="pt-stat-value pt-mono mt-1 flex items-baseline gap-1.5 text-base font-bold text-[var(--pt-ink)]">
                <AnimatedMetricValue text={String(auditedSummary.rows.length)} />
                <span className="text-[11px] font-normal text-[var(--pt-ink-muted)]">
                  · {c.pagesUnit(totalPages)}
                </span>
              </div>
            </div>

            <div className="pt-stat-tile px-3 py-2.5">
              <div className="pt-label">{c.statInflow}</div>
              <div className="pt-stat-value pt-mono mt-1 text-base font-bold text-[var(--pt-success)]">
                <AnimatedMetricValue text={`+${fmtMoney(auditedSummary.totalInflow, euro)}`} />
              </div>
            </div>

            <div className="pt-stat-tile px-3 py-2.5">
              <div className="pt-label">{c.statOutflow}</div>
              <div className="pt-stat-value pt-mono mt-1 text-base font-bold text-[var(--pt-danger)]">
                <AnimatedMetricValue text={`-${fmtMoney(auditedSummary.totalOutflow, euro)}`} />
              </div>
            </div>

            <div className="pt-stat-tile px-3 py-2.5">
              <div className="pt-label">{c.statNet}</div>
              <div className="pt-stat-value pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
                <AnimatedMetricValue
                  text={`${auditedSummary.netCashflow >= 0 ? '+' : ''}${fmtMoney(auditedSummary.netCashflow, euro)}`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (auditedSummary.auditMismatchCount > 0) {
                  setFilterMode((m) => (m === 'mismatch' ? 'all' : 'mismatch'))
                }
              }}
              className={`pt-stat-tile col-span-2 px-3 py-2.5 text-left transition-colors sm:col-span-2 lg:col-span-1 ${
                auditedSummary.auditMismatchCount > 0
                  ? 'cursor-pointer border-amber-500/70 hover:bg-amber-500/10'
                  : 'cursor-default'
              }`}
            >
              <div className="pt-label flex items-center justify-between gap-1">
                <span>{c.statAudit}</span>
                {auditedSummary.auditMismatchCount > 0 ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                ) : auditedSummary.auditOkCount > 0 ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                ) : null}
              </div>
              <div
                className={`pt-stat-value pt-mono mt-1 text-base font-bold ${
                  auditedSummary.auditMismatchCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : auditedSummary.auditOkCount > 0
                      ? 'text-[var(--pt-success)]'
                      : 'text-[var(--pt-ink-muted)]'
                }`}
              >
                {auditedSummary.auditMismatchCount > 0 ? (
                  <AnimatedMetricValue
                    text={c.auditHasMismatch(auditedSummary.auditMismatchCount)}
                  />
                ) : auditedSummary.auditOkCount > 0 ? (
                  <AnimatedMetricValue text={c.auditAllOk(auditedSummary.auditOkCount)} />
                ) : (
                  c.auditNone
                )}
              </div>
            </button>
          </div>

          {/* ====================================================================
              MAIN WORKSPACE: Split Ledger + Sticky PDF Source Proof on Desktop
             ==================================================================== */}
          <div
            className={`grid gap-4 ${
              isProofOpen && isDesktopLg ? 'lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start' : ''
            }`}
          >
            {/* Editable Ledger Panel */}
            <ToolPanel
              eyebrow={c.tableEyebrow}
              title={c.tableTitle}
              actions={
                <div className="hidden flex-wrap items-center gap-1.5 md:flex">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    disabled={auditedSummary.rows.length === 0}
                    onClick={() => handleDownloadCsv(true)}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    {c.exportExcelCsv}
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={auditedSummary.rows.length === 0}
                    onClick={() => handleDownloadCsv(false)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {c.exportStdCsv}
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={auditedSummary.rows.length === 0}
                    onClick={handleDownloadJson}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {c.exportJson}
                  </ToolButton>
                  <LazyCopyTsvButton
                    getText={getLazyTsvText}
                    disabled={auditedSummary.rows.length === 0}
                    label={c.copyTsv}
                  />
                </div>
              }
            >
              {/* Search & Quick Filter Bar */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
                  <ToolInput
                    size="sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={c.searchPlaceholder}
                    className="w-full pl-8"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                      aria-label={c.clearSearchAria}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Quick Filter Pills + Opening Balance Pill + Undo */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', c.filterAll],
                      ['debit', c.filterDebit],
                      ['credit', c.filterCredit],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilterMode(mode)}
                      className={`cursor-pointer border px-2.5 py-1 pt-mono text-[11px] font-medium transition-colors ${
                        filterMode === mode
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}

                  {auditedSummary.auditMismatchCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setFilterMode((m) => (m === 'mismatch' ? 'all' : 'mismatch'))
                      }
                      className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors ${
                        filterMode === 'mismatch'
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-amber-500/70 bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {c.filterMismatch(auditedSummary.auditMismatchCount)}
                    </button>
                  )}

                  {activeOpeningSource && (
                    <button
                      type="button"
                      onClick={() => setIsRulesOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-1 pt-mono text-[11px] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                      title={c.openingBalanceLabel}
                    >
                      <span>{c.openingBalanceLabel}:</span>
                      <span className="font-semibold text-[var(--pt-ink)]">
                        {activeOpeningSource.openingBalance !== null
                          ? fmtMoney(activeOpeningSource.openingBalance, euro)
                          : '—'}
                      </span>
                    </button>
                  )}

                  {undoStack.length > 0 && (
                    <button
                      type="button"
                      onClick={performUndo}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-1 pt-mono text-[11px] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
                      title="Cmd/Ctrl + Z"
                    >
                      <Undo2 className="h-3 w-3" />
                      {c.undoBtn}
                    </button>
                  )}
                </div>
              </div>

              {/* Empty Filter / No Rows State */}
              {filteredRows.length === 0 ? (
                <div className="space-y-2.5 border border-dashed border-[var(--pt-border)] p-6 text-center text-xs text-[var(--pt-ink-muted)]">
                  <div>
                    {auditedSummary.rows.length === 0 ? c.noRowsHint : c.noFilterMatch}
                  </div>
                  {auditedSummary.rows.length > 0 ? (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSearchQuery('')
                        setFilterMode('all')
                      }}
                    >
                      <RotateCcw className="h-3 w-3" />
                      {c.resetFiltersBtn}
                    </ToolButton>
                  ) : (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        applyOptionsAndReparse((p) => ({ ...p, useCustomSplits: true }), false)
                        setIsProofOpen(true)
                      }}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      {c.sourceViewer.dividersToggle}
                    </ToolButton>
                  )}
                </div>
              ) : (
                <>
                  {/* ==========================================================
                      DESKTOP TABLE (md and up)
                     ========================================================== */}
                  <div className="hidden overflow-x-auto border border-[var(--pt-border)] md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-[11px] uppercase text-[var(--pt-ink-muted)]">
                          <th className="px-2.5 py-2">{c.colDate}</th>
                          <th className="min-w-[200px] px-2.5 py-2">{c.colDesc}</th>
                          <th className="px-2.5 py-2 text-right">{c.colDebit}</th>
                          <th className="px-2.5 py-2 text-right">{c.colCredit}</th>
                          <th className="px-2.5 py-2 text-right">{c.colBalance}</th>
                          <th className="px-2 py-2 text-center">{c.colAudit}</th>
                          <th className="px-2 py-2 text-center">{c.colPage}</th>
                          <th className="w-14 px-1.5 py-2" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                        {filteredRows.map((row, idx) => {
                          const isRecent = recentRowIds.has(row.id)
                          const isSelected = selectedRowId === row.id
                          const isMismatch = row.balanceStatus === 'mismatch'
                          const canMergeUp = (rowIndexMap.get(row.id) ?? 0) > 0
                          const diff =
                            isMismatch && row.balance !== null && row.expectedBalance !== null
                              ? row.balance - row.expectedBalance
                              : null
                          return (
                            <FragmentRow
                              key={row.id}
                              row={row}
                              idx={idx}
                              canMergeUp={canMergeUp}
                              decimalCommaEuropean={euro}
                              isRecent={isRecent}
                              isSelected={isSelected}
                              isMismatch={isMismatch}
                              diff={diff}
                              showMismatchBanner={
                                isMismatch && (isSelected || filterMode === 'mismatch')
                              }
                              onRegisterDom={(el) => {
                                if (el) rowDomMapRef.current.set(row.id, el)
                                else rowDomMapRef.current.delete(row.id)
                              }}
                              onMouseEnter={() => setHoveredRowId(row.id)}
                              onMouseLeave={() =>
                                setHoveredRowId((cur) => (cur === row.id ? null : cur))
                              }
                              onSelect={() => {
                                setSelectedRowId(row.id)
                                if (isProofOpen) {
                                  if (row.sourceId) setActiveSourceId(row.sourceId)
                                  setActivePage(row.page || 1)
                                }
                              }}
                              onInspectPdf={() => inspectRowOnPdf(row)}
                              onUpdateCell={updateRowCell}
                              onTextFocus={handleTextCellFocus}
                              onTextBlur={handleTextCellBlur}
                              getNumericCellProps={getNumericCellProps}
                              onFixBalance={() => fixMismatchBalance(row)}
                              onMergeUp={() => mergeRowUp(row.id)}
                              onDelete={() => deleteRow(row.id)}
                              copy={c}
                            />
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* ==========================================================
                      MOBILE CARD LIST (< md — Zero Horizontal Table Scroll!)
                     ========================================================== */}
                  <div className="space-y-2 md:hidden">
                    {filteredRows.map((row, idx) => {
                      const isExpanded = mobileExpandedRowId === row.id
                      const isRecent = recentRowIds.has(row.id)
                      const isMismatch = row.balanceStatus === 'mismatch'
                      const canMergeUp = (rowIndexMap.get(row.id) ?? 0) > 0
                      const diff =
                        isMismatch && row.balance !== null && row.expectedBalance !== null
                          ? row.balance - row.expectedBalance
                          : null

                      return (
                        <div
                          key={row.id}
                          ref={(el) => {
                            if (el) rowDomMapRef.current.set(row.id, el)
                            else rowDomMapRef.current.delete(row.id)
                          }}
                          style={
                            isRecent
                              ? ({
                                  '--pt-bs-delay': `${Math.min(idx, 10) * 35}ms`,
                                } as CSSProperties)
                              : undefined
                          }
                          className={`border transition-colors ${
                            isRecent ? 'pt-bs-row-enter' : ''
                          } ${
                            isMismatch
                              ? 'border-amber-500/70 bg-amber-500/5'
                              : isExpanded
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface)]'
                          }`}
                        >
                          {/* Tappable Summary Header */}
                          <button
                            type="button"
                            onClick={() =>
                              setMobileExpandedRowId((cur) => (cur === row.id ? null : row.id))
                            }
                            className="flex w-full cursor-pointer flex-col gap-1.5 px-3 py-2.5 text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                                <span className="font-semibold text-[var(--pt-ink)]">
                                  {row.date || '—'}
                                </span>
                                <span className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1 py-0.5 text-[10px]">
                                  {row.sourceBox ? `P${row.page}` : c.manualRowLabel}
                                </span>
                                {row.balanceStatus === 'ok' ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                                ) : isMismatch ? (
                                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                                ) : null}
                              </div>

                              <div className="flex items-center gap-1.5 pt-mono text-sm font-bold">
                                {row.credit !== null && row.credit > 0 ? (
                                  <span className="text-[var(--pt-success)]">
                                    +{fmtMoney(row.credit, euro)}
                                  </span>
                                ) : row.debit !== null && row.debit > 0 ? (
                                  <span className="text-[var(--pt-danger)]">
                                    -{fmtMoney(row.debit, euro)}
                                  </span>
                                ) : (
                                  <span className="text-[var(--pt-ink-muted)]">—</span>
                                )}
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                                )}
                              </div>
                            </div>

                            <div className="flex items-baseline justify-between gap-3">
                              <span className="line-clamp-2 text-xs text-[var(--pt-ink-soft)]">
                                {row.description || c.mobileTapToEdit}
                              </span>
                              {row.balance !== null && (
                                <span className="shrink-0 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                                  {c.colBalance} {fmtMoney(row.balance, euro)}
                                </span>
                              )}
                            </div>
                          </button>

                          {/* Mismatch Quick-Action Bar on Mobile */}
                          {isMismatch && row.expectedBalance !== null && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                              <span className="pt-mono">
                                {c.auditMismatchDetail(
                                  fmtMoney(row.expectedBalance, euro),
                                  diff !== null
                                    ? `${diff >= 0 ? '+' : ''}${fmtMoney(diff, euro)}`
                                    : '',
                                )}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => fixMismatchBalance(row)}
                                  className="cursor-pointer border border-amber-600/50 bg-[var(--pt-surface)] px-2 py-0.5 font-semibold text-[var(--pt-ink)]"
                                >
                                  {c.fixBalanceBtn}
                                </button>
                                {row.sourceBox && (
                                  <button
                                    type="button"
                                    onClick={() => inspectRowOnPdf(row)}
                                    className="cursor-pointer border border-amber-600/50 bg-[var(--pt-surface)] px-2 py-0.5 font-semibold text-[var(--pt-ink)]"
                                  >
                                    {c.verifyOnPdfBtn}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Inline Mobile Editor Drawer (16px inputs prevent iOS Safari auto-zoom) */}
                          {isExpanded && (
                            <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]/50 p-3">
                              <div className="grid grid-cols-2 gap-2">
                                <label className="space-y-1">
                                  <span className="pt-label block">{c.colDate}</span>
                                  <input
                                    value={row.date}
                                    onFocus={handleTextCellFocus}
                                    onBlur={handleTextCellBlur}
                                    onChange={(e) => updateRowCell(row.id, 'date', e.target.value)}
                                    className="pt-input w-full px-2.5 py-1.5 pt-mono text-base sm:text-xs"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="pt-label block">{c.colBalance}</span>
                                  <input
                                    {...getNumericCellProps(row, 'balance')}
                                    placeholder="—"
                                    className="pt-input w-full px-2.5 py-1.5 text-right pt-mono text-base sm:text-xs"
                                  />
                                </label>
                              </div>

                              <label className="block space-y-1">
                                <span className="pt-label block">{c.colDesc}</span>
                                <input
                                  value={row.description}
                                  onFocus={handleTextCellFocus}
                                  onBlur={handleTextCellBlur}
                                  onChange={(e) =>
                                    updateRowCell(row.id, 'description', e.target.value)
                                  }
                                  className="pt-input w-full px-2.5 py-1.5 text-base sm:text-xs"
                                />
                              </label>

                              <div className="grid grid-cols-2 gap-2">
                                <label className="space-y-1">
                                  <span className="pt-label block">{c.colDebit}</span>
                                  <input
                                    {...getNumericCellProps(row, 'debit')}
                                    placeholder="—"
                                    className="pt-input w-full px-2.5 py-1.5 text-right pt-mono text-base text-[var(--pt-danger)] sm:text-xs"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="pt-label block">{c.colCredit}</span>
                                  <input
                                    {...getNumericCellProps(row, 'credit')}
                                    placeholder="—"
                                    className="pt-input w-full px-2.5 py-1.5 text-right pt-mono text-base text-[var(--pt-success)] sm:text-xs"
                                  />
                                </label>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {row.sourceBox && (
                                    <ToolButton
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => inspectRowOnPdf(row)}
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      {c.verifyOnPdfBtn}
                                    </ToolButton>
                                  )}
                                  {canMergeUp && (
                                    <ToolButton
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => mergeRowUp(row.id)}
                                    >
                                      <CornerLeftUp className="h-3.5 w-3.5" />
                                      {c.mergeUpBtn}
                                    </ToolButton>
                                  )}
                                  <ToolButton
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => deleteRow(row.id)}
                                    className="text-[var(--pt-danger)]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    {c.deleteRowBtn}
                                  </ToolButton>
                                </div>

                                <ToolButton
                                  variant="primary"
                                  size="sm"
                                  onClick={() => setMobileExpandedRowId(null)}
                                >
                                  {c.mobileDoneEdit}
                                </ToolButton>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              )}

              {/* ================================================================
                  BOTTOM APPEND SLOT (insertion row during drag or reading)
                 ================================================================ */}
              {(isDraggingOver || ingesting?.mode === 'append') && (
                <div className="pt-bs-drop-slot mt-2.5 flex items-center justify-between gap-3 border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3.5 py-3 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[var(--pt-accent)]">
                    {ingesting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FilePlus2 className="h-4 w-4" />
                    )}
                    <span>
                      {ingesting
                        ? ingesting.count > 1
                          ? c.readingMultiLabel(ingesting.count)
                          : c.readingLabel(ingesting.fileName)
                        : c.dropAppendSlot}
                    </span>
                  </div>
                  <span className="hidden text-[11px] text-[var(--pt-ink-muted)] sm:inline">
                    {c.dropReplaceHint}
                  </span>
                </div>
              )}

              {/* Ledger Footer: Add Row + Mobile Extra Exports + Local Relay */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton variant="ghost" size="sm" onClick={addManualRow}>
                    <Plus className="h-3.5 w-3.5" />
                    {c.addRowBtn}
                  </ToolButton>

                  <div className="flex items-center gap-1.5 md:hidden">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      disabled={auditedSummary.rows.length === 0}
                      onClick={handleDownloadJson}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {c.exportJson}
                    </ToolButton>
                  </div>
                </div>

                {auditedSummary.rows.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[var(--pt-ink-muted)]">
                      {c.relayLabel}
                    </span>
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
              </div>
            </ToolPanel>

            {/* ================================================================
                DESKTOP STICKY PDF SOURCE PROOF PANEL (lg and up)
               ================================================================ */}
            {isProofOpen && isDesktopLg && (
              <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-hidden">
                <StatementSourceViewer
                  sources={sources}
                  activeSourceId={activeSourceId || sources[0]?.id || ''}
                  activePage={activePage}
                  onSelectSource={setActiveSourceId}
                  onSelectPage={setActivePage}
                  rows={auditedSummary.rows}
                  highlightedRowId={hoveredRowId}
                  selectedRowId={selectedRowId}
                  onSelectRow={handleSelectRowFromPdf}
                  showDividers={options.useCustomSplits}
                  onToggleDividers={(next) =>
                    applyOptionsAndReparse((p) => ({ ...p, useCustomSplits: next }))
                  }
                  splits={options.splits}
                  onDividerDragStart={handleDividerDragStart}
                  onChangeSplits={handleDividerChange}
                  onDividerDragEnd={handleDividerDragEnd}
                  onResetSplits={handleResetDividers}
                  copy={c.sourceViewer}
                  onClose={() => setIsProofOpen(false)}
                />
              </div>
            )}
          </div>

          {/* ====================================================================
              MOBILE BOTTOM-SHEET PDF SOURCE PROOF MODAL (< lg)
             ==================================================================== */}
          {isProofOpen && !isDesktopLg && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={c.sourceViewer.title}
              className="fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-[2px]"
              onClick={() => setIsProofOpen(false)}
            >
              <div
                className="pt-bs-sheet-in flex h-[86dvh] w-full flex-col overflow-hidden bg-[var(--pt-surface)] shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <StatementSourceViewer
                  sources={sources}
                  activeSourceId={activeSourceId || sources[0]?.id || ''}
                  activePage={activePage}
                  onSelectSource={setActiveSourceId}
                  onSelectPage={setActivePage}
                  rows={auditedSummary.rows}
                  highlightedRowId={hoveredRowId}
                  selectedRowId={selectedRowId}
                  onSelectRow={handleSelectRowFromPdf}
                  showDividers={options.useCustomSplits}
                  onToggleDividers={(next) =>
                    applyOptionsAndReparse((p) => ({ ...p, useCustomSplits: next }))
                  }
                  splits={options.splits}
                  onDividerDragStart={handleDividerDragStart}
                  onChangeSplits={handleDividerChange}
                  onDividerDragEnd={handleDividerDragEnd}
                  onResetSplits={handleResetDividers}
                  copy={c.sourceViewer}
                  onClose={() => setIsProofOpen(false)}
                  isMobileSheet
                />
              </div>
            </div>
          )}

          {/* ====================================================================
              MOBILE STICKY THUMB-ZONE EXPORT BAR (< md, iOS safe-area padded)
             ==================================================================== */}
          <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 border-t border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
            <ToolButton
              variant="primary"
              size="sm"
              className="flex-1"
              disabled={auditedSummary.rows.length === 0}
              onClick={() => handleDownloadCsv(true)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {c.exportExcelCsv}
            </ToolButton>
            <LazyCopyTsvButton
              getText={getLazyTsvText}
              disabled={auditedSummary.rows.length === 0}
              label={c.copyTsv}
            />
            <ToolButton variant="secondary" size="sm" onClick={() => setIsProofOpen(true)}>
              <Eye className="h-3.5 w-3.5" />
              {c.mobilePdfBtn}
            </ToolButton>
          </div>
        </>
      )}

      {/* ====================================================================
          FLOATING UNDO TOAST (offset above mobile safe-area export bar)
         ==================================================================== */}
      {toastLabel && undoStack.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-3 border border-[var(--pt-border-strong)] bg-[var(--pt-surface-dark)] px-3.5 py-2 text-xs text-[var(--pt-surface-dark-ink)] shadow-lg md:bottom-5"
        >
          <span>{toastLabel}</span>
          <button
            type="button"
            onClick={performUndo}
            className="inline-flex cursor-pointer items-center gap-1 font-bold text-[var(--pt-accent)] underline underline-offset-2"
          >
            <Undo2 className="h-3.5 w-3.5" />
            {c.undoBtn}
          </button>
          <button
            type="button"
            onClick={() => setToastLabel(null)}
            className="cursor-pointer opacity-70 hover:opacity-100"
            aria-label={c.dismissToastAria}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Desktop table row + optional inline mismatch quick-fix bar.
 */
function FragmentRow({
  row,
  idx,
  canMergeUp,
  decimalCommaEuropean,
  isRecent,
  isSelected,
  isMismatch,
  diff,
  showMismatchBanner,
  onRegisterDom,
  onMouseEnter,
  onMouseLeave,
  onSelect,
  onInspectPdf,
  onUpdateCell,
  onTextFocus,
  onTextBlur,
  getNumericCellProps,
  onFixBalance,
  onMergeUp,
  onDelete,
  copy,
}: {
  row: BankTransactionRow
  idx: number
  canMergeUp: boolean
  decimalCommaEuropean: boolean
  isRecent: boolean
  isSelected: boolean
  isMismatch: boolean
  diff: number | null
  showMismatchBanner: boolean
  onRegisterDom: (el: HTMLElement | null) => void
  onMouseEnter: () => void
  onMouseLeave: () => void
  onSelect: () => void
  onInspectPdf: () => void
  onUpdateCell: (
    id: string,
    field: 'date' | 'description' | 'debit' | 'credit' | 'balance',
    rawVal: string,
  ) => void
  onTextFocus: () => void
  onTextBlur: () => void
  getNumericCellProps: (
    row: BankTransactionRow,
    field: 'debit' | 'credit' | 'balance',
  ) => {
    inputMode: 'decimal'
    value: string
    onFocus: () => void
    onChange: (e: ChangeEvent<HTMLInputElement>) => void
    onBlur: (e: FocusEvent<HTMLInputElement>) => void
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void
  }
  onFixBalance: () => void
  onMergeUp: () => void
  onDelete: () => void
  copy: CopyBundle
}) {
  return (
    <>
      <tr
        ref={onRegisterDom}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onClick={onSelect}
        style={
          isRecent
            ? ({ '--pt-bs-delay': `${Math.min(idx, 12) * 35}ms` } as CSSProperties)
            : undefined
        }
        className={`transition-colors ${isRecent ? 'pt-bs-row-enter' : ''} ${
          isSelected
            ? 'bg-[var(--pt-accent-soft)]'
            : isMismatch
              ? 'bg-amber-500/8 hover:bg-amber-500/14'
              : 'hover:bg-[var(--pt-surface-alt)]/60'
        }`}
      >
        <td className="px-2 py-1.5 align-middle">
          <input
            value={row.date}
            onFocus={onTextFocus}
            onBlur={onTextBlur}
            onChange={(e) => onUpdateCell(row.id, 'date', e.target.value)}
            aria-label={copy.colDate}
            className="w-24 bg-transparent pt-mono text-xs text-[var(--pt-ink)] focus:underline focus:outline-none"
          />
        </td>
        <td className="px-2 py-1.5 align-middle">
          <input
            value={row.description}
            onFocus={onTextFocus}
            onBlur={onTextBlur}
            onChange={(e) => onUpdateCell(row.id, 'description', e.target.value)}
            aria-label={copy.colDesc}
            className="w-full bg-transparent text-xs text-[var(--pt-ink)] focus:underline focus:outline-none"
          />
        </td>
        <td className="px-2 py-1.5 text-right align-middle">
          <input
            {...getNumericCellProps(row, 'debit')}
            placeholder="—"
            aria-label={copy.colDebit}
            className="w-20 bg-transparent text-right pt-mono text-xs text-[var(--pt-danger)] focus:underline focus:outline-none"
          />
        </td>
        <td className="px-2 py-1.5 text-right align-middle">
          <input
            {...getNumericCellProps(row, 'credit')}
            placeholder="—"
            aria-label={copy.colCredit}
            className="w-20 bg-transparent text-right pt-mono text-xs text-[var(--pt-success)] focus:underline focus:outline-none"
          />
        </td>
        <td className="px-2 py-1.5 text-right align-middle">
          <input
            {...getNumericCellProps(row, 'balance')}
            placeholder="—"
            aria-label={copy.colBalance}
            className="w-24 bg-transparent text-right pt-mono text-xs font-semibold text-[var(--pt-ink)] focus:underline focus:outline-none"
          />
        </td>
        <td className="px-2 py-1.5 text-center align-middle">
          {row.balanceStatus === 'ok' ? (
            <span title={copy.auditOk} className="inline-flex text-[var(--pt-success)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          ) : isMismatch ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onInspectPdf()
              }}
              title={copy.auditMismatch(fmtMoney(row.expectedBalance, decimalCommaEuropean))}
              className="inline-flex cursor-pointer text-amber-500 transition-transform hover:scale-110"
              aria-label={copy.auditMismatch(fmtMoney(row.expectedBalance, decimalCommaEuropean))}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span title={copy.auditUnknown} className="pt-mono text-[var(--pt-ink-muted)]">
              ·
            </span>
          )}
        </td>
        <td className="px-2 py-1.5 text-center align-middle">
          {row.sourceBox ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onInspectPdf()
              }}
              title={copy.verifyOnPdfBtn}
              className="inline-flex cursor-pointer items-center gap-0.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[10px] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
            >
              P{row.page}
            </button>
          ) : (
            <span className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">
              {copy.manualRowLabel}
            </span>
          )}
        </td>
        <td className="px-1.5 py-1.5 text-center align-middle">
          <div className="inline-flex items-center gap-0.5">
            {canMergeUp && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onMergeUp()
                }}
                title={copy.mergeUpBtn}
                className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)]"
                aria-label={copy.mergeUpBtn}
              >
                <CornerLeftUp className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              title={copy.deleteRowBtn}
              className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
              aria-label={copy.deleteRowBtn}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </td>
      </tr>

      {showMismatchBanner && row.expectedBalance !== null && (
        <tr className="bg-amber-500/12">
          <td colSpan={8} className="px-3 py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-200">
              <span className="inline-flex items-center gap-1.5 pt-mono">
                <Wrench className="h-3 w-3 shrink-0" />
                {copy.auditMismatchDetail(
                  fmtMoney(row.expectedBalance, decimalCommaEuropean),
                  diff !== null
                    ? `${diff >= 0 ? '+' : ''}${fmtMoney(diff, decimalCommaEuropean)}`
                    : '',
                )}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onFixBalance()
                  }}
                  className="cursor-pointer border border-amber-600/50 bg-[var(--pt-surface)] px-2 py-0.5 font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
                >
                  {copy.fixBalanceBtn}
                </button>
                {row.sourceBox && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onInspectPdf()
                    }}
                    className="cursor-pointer border border-amber-600/50 bg-[var(--pt-surface)] px-2 py-0.5 font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
                  >
                    {copy.verifyOnPdfBtn}
                  </button>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
