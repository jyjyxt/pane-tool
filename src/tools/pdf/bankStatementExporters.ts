import type { BankTransactionRow } from './bankStatementEngine'

const FORMULA_PREFIX_RE = /^[\t\r ]*[=+\-@]/

/**
 * Neutralizes spreadsheet formula injection on text cells (date, description, filename, etc.)
 * without touching numeric columns (so negative numbers like -184.35 remain numeric).
 */
export function neutralizeFormulaCell(val: string): string {
  return FORMULA_PREFIX_RE.test(val) ? `'${val}` : val
}

function escapeCsvCell(val: string | number | null, isTextCell = false): string {
  if (val === null || val === undefined) return ''
  let s = String(val)
  if (isTextCell) s = neutralizeFormulaCell(s)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`
  }
  return s
}

function escapeTsvTextCell(val: string): string {
  const flat = neutralizeFormulaCell(val.replace(/[\t\r\n]+/g, ' '))
  if (flat.includes('"')) {
    return `"${flat.replaceAll('"', '""')}"`
  }
  return flat
}

function fmtFixedSafe(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return ''
  return n.toFixed(2)
}

export function serializeTransactionsToCsv(
  rows: readonly BankTransactionRow[],
  includeBom: boolean,
): string {
  const distinctSources = new Set(rows.map((r) => r.sourceFileName).filter(Boolean))
  const includeSource = distinctSources.size > 1
  const header = includeSource
    ? ['Date', 'Description', 'Debit', 'Credit', 'Amount', 'Balance', 'Page', 'Audit', 'Source']
    : ['Date', 'Description', 'Debit', 'Credit', 'Amount', 'Balance', 'Page', 'Audit']
  const lines = [header.join(',')]
  for (const r of rows) {
    const cells = [
      escapeCsvCell(r.date, true),
      escapeCsvCell(r.description, true),
      escapeCsvCell(fmtFixedSafe(r.debit), false),
      escapeCsvCell(fmtFixedSafe(r.credit), false),
      escapeCsvCell(fmtFixedSafe(r.amount), false),
      escapeCsvCell(fmtFixedSafe(r.balance), false),
      escapeCsvCell(r.page, false),
      escapeCsvCell(r.balanceStatus, true),
    ]
    if (includeSource) cells.push(escapeCsvCell(r.sourceFileName ?? '', true))
    lines.push(cells.join(','))
  }
  return (includeBom ? '\uFEFF' : '') + lines.join('\r\n')
}

export function serializeTransactionsToTsv(rows: readonly BankTransactionRow[]): string {
  const header = ['Date', 'Description', 'Debit', 'Credit', 'Amount', 'Balance']
  const lines = [header.join('\t')]
  for (const r of rows) {
    lines.push(
      [
        escapeTsvTextCell(r.date),
        escapeTsvTextCell(r.description),
        fmtFixedSafe(r.debit),
        fmtFixedSafe(r.credit),
        fmtFixedSafe(r.amount),
        fmtFixedSafe(r.balance),
      ].join('\t'),
    )
  }
  return lines.join('\n')
}

export function serializeTransactionsToJson(rows: readonly BankTransactionRow[]): string {
  return JSON.stringify(
    rows.map(({ sourceBox: _sb, ...rest }) => rest),
    null,
    2,
  )
}
