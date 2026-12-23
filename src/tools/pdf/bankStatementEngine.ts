import { loadPdfJs } from './pdfScannerEngine'

export interface RawToken {
  text: string
  x: number
  y: number
  right: number
  fontSize: number
  page: number
}

export interface RawPageTokens {
  page: number
  width: number
  height: number
  tokens: RawToken[]
}

export interface ColumnSplitsPct {
  /** 0..100 vertical X-split boundaries for custom mode */
  dateEnd: number
  descEnd: number
  debitEnd: number
  creditEnd: number
}

export interface BankParseOptions {
  useCustomSplits: boolean
  splits: ColumnSplitsPct
  mergeMultilineDesc: boolean
  decimalCommaEuropean: boolean
  invertAmountSign: boolean
}

export type BalanceAuditStatus = 'ok' | 'mismatch' | 'unknown'

export interface BankTransactionRow {
  id: string
  page: number
  date: string
  description: string
  debit: number | null
  credit: number | null
  amount: number | null // signed: credit positive, debit negative
  balance: number | null
  balanceStatus: BalanceAuditStatus
  expectedBalance: number | null
}

export interface BankStatementResult {
  fileName: string
  pageCount: number
  openingBalance: number | null
  detectedColumns: {
    hasSeparateDebitCredit: boolean
    headerFound: boolean
    suggestedSplits: ColumnSplitsPct
  }
  rows: BankTransactionRow[]
  totalInflow: number
  totalOutflow: number
  netCashflow: number
  auditOkCount: number
  auditMismatchCount: number
  isScannedLikely: boolean
  rawPages: RawPageTokens[]
}

interface VisualRow {
  page: number
  y: number
  width: number
  height: number
  tokens: RawToken[]
  fullText: string
}

const DATE_PATTERNS: readonly RegExp[] = [
  /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/,
  /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/,
  /^\d{1,2}[-/.]\d{1,2}\b/,
  /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:,?\s+\d{2,4})?\b/i,
  /^\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?(?:\s+\d{2,4})?\b/i,
  /^\d{4}年\d{1,2}月\d{1,2}日/,
  /^\d{1,2}月\d{1,2}日/,
]

const HEADER_DATE_RE = /\b(date|posted|trans\.?\s*date|value\s*date)\b|日期|交易日|日付/i
const HEADER_DESC_RE = /\b(description|details|particulars|merchant|narrative|memo|payee|transaction)\b|摘要|对方|交易说明|内容/i
const HEADER_DEBIT_RE = /\b(debit|withdrawal|withdrawals|money\s*out|paid\s*out|charge|charges|outflow)\b|支出|借方|出金/i
const HEADER_CREDIT_RE = /\b(credit|deposit|deposits|money\s*in|paid\s*in|inflow)\b|收入|贷方|入金/i
const HEADER_AMOUNT_RE = /\b(amount|amt)\b|金额|金額/i
const HEADER_BALANCE_RE = /\b(balance|bal|running\s*bal)\b|余额|残高/i

const OPENING_BALANCE_RE =
  /\b(opening\s+balance|beginning\s+balance|previous\s+balance|balance\s+brought\s+forward|balance\s+b\/f)\b|期初余额|上期结余|繰越残高/i
const SUMMARY_NOISE_RE =
  /^(?:page\s+\d+(?:\s+of\s+\d+)?|closing\s+balance|ending\s+balance|total\s+(?:debits?|credits?|withdrawals?|deposits?)|statement\s+period|account\s+summary|continued\s+on\s+next\s+page)\b/i

function matchLeadingDate(text: string): { date: string; rest: string } | null {
  const trimmed = text.trim()
  for (const re of DATE_PATTERNS) {
    const m = trimmed.match(re)
    if (m) {
      return {
        date: m[0].trim(),
        rest: trimmed.slice(m[0].length).trim(),
      }
    }
  }
  return null
}

export function parseMoneyToken(
  raw: string,
  decimalCommaEuropean = false,
): { value: number; explicitSign: -1 | 1 | 0; isDrCr?: 'DR' | 'CR' } | null {
  let s = raw.trim().replaceAll('\u2212', '-')
  if (!s) return null
  // Reject dates or pure reference codes
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s)) return null
  if (/^\d{1,2}\/\d{1,2}(?:\/\d{2,4})?$/.test(s)) return null

  let explicitSign: -1 | 1 | 0 = 0
  let isDrCr: 'DR' | 'CR' | undefined

  if (/\bCR$/i.test(s)) {
    isDrCr = 'CR'
    explicitSign = 1
    s = s.replace(/\bCR$/i, '').trim()
  } else if (/\bDR$/i.test(s)) {
    isDrCr = 'DR'
    explicitSign = -1
    s = s.replace(/\bDR$/i, '').trim()
  }

  // Strip currency symbols & ISO codes before sign/parenthesis detection so
  // currency-prefixed/suffixed signs like "$-184.35", "USD -184.35", "$(42.80)" parse cleanly.
  const withoutCurrency = s.replace(
    /(?:US|CA|AU|HK|NZ|SG)?[$€£¥￥₹₩]|USD|EUR|GBP|CAD|AUD|CNY|RMB|JPY|KRW|CHF|HKD|SGD/gi,
    '',
  )
  const hasCurrency = withoutCurrency.length !== s.length
  s = withoutCurrency.trim()
  if (!s) return null

  // Also handle trailing CR/DR that preceded a currency code (e.g. "184.35 DR USD")
  if (!isDrCr) {
    if (/\bCR$/i.test(s)) {
      isDrCr = 'CR'
      explicitSign = 1
      s = s.replace(/\bCR$/i, '').trim()
    } else if (/\bDR$/i.test(s)) {
      isDrCr = 'DR'
      explicitSign = -1
      s = s.replace(/\bDR$/i, '').trim()
    }
  }

  if (s.startsWith('(') && s.endsWith(')')) {
    explicitSign = -1
    s = s.slice(1, -1).trim()
  }
  if (s.endsWith('-')) {
    explicitSign = -1
    s = s.slice(0, -1).trim()
  } else if (s.endsWith('+')) {
    explicitSign = 1
    s = s.slice(0, -1).trim()
  }
  if (s.startsWith('-')) {
    explicitSign = -1
    s = s.slice(1).trim()
  } else if (s.startsWith('+')) {
    explicitSign = 1
    s = s.slice(1).trim()
  }

  s = s.replace(/\s+/g, '')
  if (!s) return null

  // Validate numeric shape (decimal amount, thousands-grouped integer, or currency-tagged integer)
  let normalized = s
  if (decimalCommaEuropean) {
    if (/^\d{1,3}(?:\.\d{3})*,\d{2}$|^\d+,\d{2}$/.test(s)) {
      normalized = s.replaceAll('.', '').replace(',', '.')
    } else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) {
      normalized = s.replaceAll('.', '')
    } else if (/^\d{1,3}(?:,\d{3})+$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if (hasCurrency && /^\d+$/.test(s)) {
      normalized = s
    } else {
      return null
    }
  } else {
    // Accept standard 1,234.56 / 1234.56, auto-fallback comma-decimal 1.234,56,
    // or zero-decimal / thousands-grouped integers (e.g. ¥12,500, ₩50,000, ¥500)
    if (/^\d{1,3}(?:,\d{3})*\.\d{2}$|^\d+\.\d{2}$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if (/^\d{1,3}(?:\.\d{3})*,\d{2}$|^\d+,\d{2}$/.test(s)) {
      normalized = s.replaceAll('.', '').replace(',', '.')
    } else if (/^\d{1,3}(?:,\d{3})+$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if (hasCurrency && /^\d+$/.test(s)) {
      normalized = s
    } else {
      return null
    }
  }

  const num = Number(normalized)
  if (!Number.isFinite(num)) return null
  return { value: num, explicitSign, isDrCr }
}

function clusterTokensToRows(pageData: RawPageTokens): VisualRow[] {
  const sorted = [...pageData.tokens].sort((a, b) => {
    if (Math.abs(a.y - b.y) > 3.2) return b.y - a.y // PDF y grows upward
    return a.x - b.x
  })

  const rows: VisualRow[] = []
  for (const tok of sorted) {
    const tol = Math.max(3.2, tok.fontSize * 0.42)
    let target: VisualRow | undefined
    for (let i = rows.length - 1; i >= Math.max(0, rows.length - 4); i--) {
      if (Math.abs(rows[i].y - tok.y) <= tol) {
        target = rows[i]
        break
      }
    }
    if (!target) {
      target = {
        page: pageData.page,
        y: tok.y,
        width: pageData.width,
        height: pageData.height,
        tokens: [tok],
        fullText: '',
      }
      rows.push(target)
    } else {
      target.tokens.push(tok)
    }
  }

  for (const row of rows) {
    row.tokens.sort((a, b) => a.x - b.x)
    row.fullText = row.tokens
      .map((t) => t.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  }
  return rows
}

interface DetectedColumns {
  headerFound: boolean
  hasSeparateDebitCredit: boolean
  dateEndX: number
  descEndX: number
  debitCenterX: number | null
  creditCenterX: number | null
  amountCenterX: number | null
  balanceCenterX: number | null
  suggestedSplits: ColumnSplitsPct
}

function detectHeaderColumns(rows: VisualRow[], pageWidth: number): DetectedColumns {
  const fallback: DetectedColumns = {
    headerFound: false,
    hasSeparateDebitCredit: true,
    dateEndX: pageWidth * 0.17,
    descEndX: pageWidth * 0.58,
    debitCenterX: pageWidth * 0.68,
    creditCenterX: pageWidth * 0.79,
    amountCenterX: null,
    balanceCenterX: pageWidth * 0.9,
    suggestedSplits: { dateEnd: 17, descEnd: 58, debitEnd: 73, creditEnd: 85 },
  }

  for (const row of rows) {
    const hasDate = HEADER_DATE_RE.test(row.fullText)
    const hasDesc = HEADER_DESC_RE.test(row.fullText)
    const hasMoney =
      HEADER_DEBIT_RE.test(row.fullText) ||
      HEADER_CREDIT_RE.test(row.fullText) ||
      HEADER_AMOUNT_RE.test(row.fullText) ||
      HEADER_BALANCE_RE.test(row.fullText)
    if (!(hasDate && (hasDesc || hasMoney))) continue

    // Group adjacent tokens into header labels
    const groups: Array<{ text: string; x: number; right: number; center: number }> = []
    for (const t of row.tokens) {
      const prev = groups[groups.length - 1]
      if (prev && t.x - prev.right < Math.max(8, t.fontSize * 1.1)) {
        prev.text = `${prev.text} ${t.text}`.trim()
        prev.right = Math.max(prev.right, t.right)
        prev.center = (prev.x + prev.right) / 2
      } else {
        groups.push({ text: t.text, x: t.x, right: t.right, center: (t.x + t.right) / 2 })
      }
    }

    let dateX: number | null = null
    let descX: number | null = null
    let debitCenter: number | null = null
    let creditCenter: number | null = null
    let amountCenter: number | null = null
    let balanceCenter: number | null = null

    for (const g of groups) {
      if (dateX === null && HEADER_DATE_RE.test(g.text)) dateX = g.right
      else if (descX === null && HEADER_DESC_RE.test(g.text)) descX = g.x
      else if (debitCenter === null && HEADER_DEBIT_RE.test(g.text)) debitCenter = g.center
      else if (creditCenter === null && HEADER_CREDIT_RE.test(g.text)) creditCenter = g.center
      else if (balanceCenter === null && HEADER_BALANCE_RE.test(g.text)) balanceCenter = g.center
      else if (amountCenter === null && HEADER_AMOUNT_RE.test(g.text)) amountCenter = g.center
    }

    const moneyCenters = [debitCenter, creditCenter, amountCenter, balanceCenter]
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b)

    if (moneyCenters.length === 0) continue

    const dateEndX = descX !== null ? Math.max(dateX ?? descX - 10, descX - 6) : pageWidth * 0.17
    const firstMoneyX = moneyCenters[0]
    const descEndX = Math.max(dateEndX + 40, firstMoneyX - pageWidth * 0.065)

    const hasSeparateDebitCredit = debitCenter !== null && creditCenter !== null
    const debitEndX =
      debitCenter !== null && creditCenter !== null
        ? (debitCenter + creditCenter) / 2
        : firstMoneyX + pageWidth * 0.08
    const creditEndX =
      creditCenter !== null && balanceCenter !== null
        ? (creditCenter + balanceCenter) / 2
        : amountCenter !== null && balanceCenter !== null
          ? (amountCenter + balanceCenter) / 2
          : pageWidth * 0.85

    return {
      headerFound: true,
      hasSeparateDebitCredit,
      dateEndX,
      descEndX,
      debitCenterX: debitCenter,
      creditCenterX: creditCenter,
      amountCenterX: amountCenter,
      balanceCenterX: balanceCenter,
      suggestedSplits: {
        dateEnd: Math.round((dateEndX / pageWidth) * 100),
        descEnd: Math.round((descEndX / pageWidth) * 100),
        debitEnd: Math.round((debitEndX / pageWidth) * 100),
        creditEnd: Math.round((creditEndX / pageWidth) * 100),
      },
    }
  }

  return fallback
}

export async function extractPdfStatementTokens(
  pdfBytes: Uint8Array,
): Promise<{ rawPages: RawPageTokens[]; pageCount: number }> {
  const pdfjsLib = await loadPdfJs()
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() })
  try {
    const doc = await loadingTask.promise
    const rawPages: RawPageTokens[] = []
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const viewport = page.getViewport({ scale: 1 })
      const textContent = await page.getTextContent()
      const tokens: RawToken[] = []

      for (const item of textContent.items) {
        if (!('str' in item)) continue
        const str = item.str.trim()
        if (!str) continue
        const tx = item.transform
        const x = tx[4]
        const y = tx[5]
        const fontSize = Math.hypot(tx[0], tx[1]) || Math.abs(tx[3]) || 10
        const width = Math.max(item.width || 0, str.length * fontSize * 0.45)
        tokens.push({
          text: str,
          x,
          y,
          right: x + width,
          fontSize,
          page: p,
        })
      }

      rawPages.push({
        page: p,
        width: viewport.width,
        height: viewport.height,
        tokens,
      })
    }
    return { rawPages, pageCount: doc.numPages }
  } finally {
    await loadingTask.destroy()
  }
}

export function auditRunningBalances(
  rows: BankTransactionRow[],
  openingBalance: number | null,
): {
  rows: BankTransactionRow[]
  totalInflow: number
  totalOutflow: number
  netCashflow: number
  auditOkCount: number
  auditMismatchCount: number
} {
  let prevBal = openingBalance
  let totalInflow = 0
  let totalOutflow = 0
  let auditOkCount = 0
  let auditMismatchCount = 0

  const audited = rows.map((row) => {
    let debit = row.debit
    let credit = row.credit
    let amount = row.amount

    // If only unsigned amount exists & we have prevBal + curBalance, infer debit vs credit from delta!
    if (
      debit === null &&
      credit === null &&
      amount !== null &&
      prevBal !== null &&
      row.balance !== null
    ) {
      const absAmt = Math.abs(amount)
      const diffIfCredit = Math.abs(prevBal + absAmt - row.balance)
      const diffIfDebit = Math.abs(prevBal - absAmt - row.balance)
      if (diffIfDebit <= 0.02 && diffIfCredit > 0.02) {
        debit = absAmt
        amount = -absAmt
      } else if (diffIfCredit <= 0.02 && diffIfDebit > 0.02) {
        credit = absAmt
        amount = absAmt
      }
    }

    if (amount === null) {
      if (credit !== null || debit !== null) {
        amount = Number(((credit ?? 0) - (debit ?? 0)).toFixed(2))
      }
    } else if (debit === null && credit === null) {
      if (amount < 0) debit = Math.abs(amount)
      else if (amount > 0) credit = amount
    }

    if (credit !== null && credit > 0) totalInflow += credit
    if (debit !== null && debit > 0) totalOutflow += debit

    let balanceStatus: BalanceAuditStatus = 'unknown'
    let expectedBalance: number | null = null

    if (prevBal !== null && row.balance !== null && amount !== null) {
      expectedBalance = Number((prevBal + amount).toFixed(2))
      if (Math.abs(expectedBalance - row.balance) <= 0.02) {
        balanceStatus = 'ok'
        auditOkCount++
      } else {
        balanceStatus = 'mismatch'
        auditMismatchCount++
      }
    }

    if (row.balance !== null) {
      prevBal = row.balance
    }

    return {
      ...row,
      debit: debit !== null ? Number(debit.toFixed(2)) : null,
      credit: credit !== null ? Number(credit.toFixed(2)) : null,
      amount: amount !== null ? Number(amount.toFixed(2)) : null,
      balance: row.balance !== null ? Number(row.balance.toFixed(2)) : null,
      balanceStatus,
      expectedBalance,
    }
  })

  return {
    rows: audited,
    totalInflow: Number(totalInflow.toFixed(2)),
    totalOutflow: Number(totalOutflow.toFixed(2)),
    netCashflow: Number((totalInflow - totalOutflow).toFixed(2)),
    auditOkCount,
    auditMismatchCount,
  }
}

export function parseBankStatementFromTokens(
  fileName: string,
  rawPages: RawPageTokens[],
  options: BankParseOptions,
): BankStatementResult {
  const totalChars = rawPages.reduce(
    (sum, p) => sum + p.tokens.reduce((s, t) => s + t.text.length, 0),
    0,
  )
  const isScannedLikely = totalChars < 30

  const allVisualRows: VisualRow[] = []
  for (const p of rawPages) {
    allVisualRows.push(...clusterTokensToRows(p))
  }

  const refWidth = rawPages[0]?.width || 612
  const detected = detectHeaderColumns(allVisualRows, refWidth)

  let openingBalance: number | null = null
  const parsedRows: BankTransactionRow[] = []

  const dateSplitX = options.useCustomSplits
    ? (options.splits.dateEnd / 100) * refWidth
    : detected.dateEndX
  const descSplitX = options.useCustomSplits
    ? (options.splits.descEnd / 100) * refWidth
    : detected.descEndX
  const debitSplitX = options.useCustomSplits
    ? (options.splits.debitEnd / 100) * refWidth
    : (detected.suggestedSplits.debitEnd / 100) * refWidth
  const creditSplitX = options.useCustomSplits
    ? (options.splits.creditEnd / 100) * refWidth
    : (detected.suggestedSplits.creditEnd / 100) * refWidth

  for (const vRow of allVisualRows) {
    const txt = vRow.fullText
    if (!txt) continue

    // Check opening balance line
    if (openingBalance === null && OPENING_BALANCE_RE.test(txt)) {
      for (let i = vRow.tokens.length - 1; i >= 0; i--) {
        const m = parseMoneyToken(vRow.tokens[i].text, options.decimalCommaEuropean)
        if (m) {
          openingBalance = m.explicitSign === -1 ? -m.value : m.value
          break
        }
      }
      continue
    }

    // Skip repeated table header & footer summary lines
    if (SUMMARY_NOISE_RE.test(txt)) continue
    if (HEADER_DATE_RE.test(txt) && (HEADER_DESC_RE.test(txt) || HEADER_BALANCE_RE.test(txt))) {
      continue
    }

    if (options.useCustomSplits) {
      // Pure coordinate-column slicing mode using user-adjusted vertical dividers
      const scaleX = vRow.width / refWidth
      const dX = dateSplitX * scaleX
      const descX = descSplitX * scaleX
      const debX = debitSplitX * scaleX
      const credX = creditSplitX * scaleX

      const dateParts: string[] = []
      const descParts: string[] = []
      const debParts: string[] = []
      const credParts: string[] = []
      const balParts: string[] = []

      for (const t of vRow.tokens) {
        const cx = (t.x + t.right) / 2
        if (cx < dX) dateParts.push(t.text)
        else if (cx < descX) descParts.push(t.text)
        else if (cx < debX) debParts.push(t.text)
        else if (cx < credX) credParts.push(t.text)
        else balParts.push(t.text)
      }

      const dateStr = dateParts.join(' ').trim()
      const descStr = descParts.join(' ').trim()
      const debParsed = parseMoneyToken(debParts.join(' '), options.decimalCommaEuropean)
      const credParsed = parseMoneyToken(credParts.join(' '), options.decimalCommaEuropean)
      const balParsed = parseMoneyToken(balParts.join(' '), options.decimalCommaEuropean)

      const hasDate = Boolean(matchLeadingDate(dateStr))
      const hasAnyMoney = Boolean(debParsed || credParsed || balParsed)

      if (hasDate && hasAnyMoney) {
        const debit = debParsed ? Math.abs(debParsed.value) : null
        const credit = credParsed ? Math.abs(credParsed.value) : null
        const balance = balParsed
          ? balParsed.explicitSign === -1
            ? -balParsed.value
            : balParsed.value
          : null
        let amount: number | null =
          debit !== null || credit !== null ? (credit ?? 0) - (debit ?? 0) : null
        if (options.invertAmountSign && amount !== null) amount = -amount

        parsedRows.push({
          id: `tx-${vRow.page}-${parsedRows.length + 1}`,
          page: vRow.page,
          date: dateStr,
          description: descStr,
          debit: options.invertAmountSign ? credit : debit,
          credit: options.invertAmountSign ? debit : credit,
          amount,
          balance,
          balanceStatus: 'unknown',
          expectedBalance: null,
        })
      } else if (
        options.mergeMultilineDesc &&
        !hasDate &&
        !hasAnyMoney &&
        descStr &&
        parsedRows.length > 0 &&
        parsedRows[parsedRows.length - 1].page === vRow.page
      ) {
        parsedRows[parsedRows.length - 1].description =
          `${parsedRows[parsedRows.length - 1].description} ${descStr}`.trim()
      }
      continue
    }

    // Smart Auto-Detect Mode
    const dateMatch = matchLeadingDate(txt)

    // Collect money tokens from right side of row
    const moneyTokens: Array<{
      tok: RawToken
      parsed: NonNullable<ReturnType<typeof parseMoneyToken>>
    }> = []
    for (const tok of vRow.tokens) {
      if (tok.x < vRow.width * 0.42) continue
      const parsed = parseMoneyToken(tok.text, options.decimalCommaEuropean)
      if (parsed) moneyTokens.push({ tok, parsed })
    }

    if (dateMatch && moneyTokens.length >= 1) {
      const firstMoneyX = moneyTokens[0].tok.x
      const descTokens = vRow.tokens.filter((t) => {
        if (t.x >= firstMoneyX - 2) return false
        return true
      })
      const rawLeftText = descTokens
        .map((t) => t.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      const leftDate = matchLeadingDate(rawLeftText)
      const description = leftDate ? leftDate.rest : dateMatch.rest

      let debit: number | null = null
      let credit: number | null = null
      let amount: number | null = null
      let balance: number | null = null

      if (detected.headerFound) {
        // Assign each money token to closest detected header column center
        for (const mt of moneyTokens) {
          const center = (mt.tok.x + mt.tok.right) / 2
          const candidates: Array<{ kind: 'debit' | 'credit' | 'amount' | 'balance'; dist: number }> =
            []
          if (detected.debitCenterX !== null) {
            candidates.push({ kind: 'debit', dist: Math.abs(center - detected.debitCenterX) })
          }
          if (detected.creditCenterX !== null) {
            candidates.push({ kind: 'credit', dist: Math.abs(center - detected.creditCenterX) })
          }
          if (detected.amountCenterX !== null) {
            candidates.push({ kind: 'amount', dist: Math.abs(center - detected.amountCenterX) })
          }
          if (detected.balanceCenterX !== null) {
            candidates.push({ kind: 'balance', dist: Math.abs(center - detected.balanceCenterX) })
          }
          candidates.sort((a, b) => a.dist - b.dist)
          const best = candidates[0]?.kind
          const val = mt.parsed.value
          if (best === 'debit') {
            debit = Math.abs(val)
          } else if (best === 'credit') {
            credit = Math.abs(val)
          } else if (best === 'balance') {
            balance = mt.parsed.explicitSign === -1 ? -val : val
          } else if (best === 'amount') {
            if (mt.parsed.explicitSign === -1) {
              debit = Math.abs(val)
              amount = -Math.abs(val)
            } else if (mt.parsed.explicitSign === 1) {
              credit = Math.abs(val)
              amount = Math.abs(val)
            } else {
              amount = val
            }
          }
        }
      } else {
        // Headerless heuristic fallback based on count of money columns on right
        if (moneyTokens.length >= 3) {
          debit = Math.abs(moneyTokens[moneyTokens.length - 3].parsed.value)
          credit = Math.abs(moneyTokens[moneyTokens.length - 2].parsed.value)
          const balTok = moneyTokens[moneyTokens.length - 1].parsed
          balance = balTok.explicitSign === -1 ? -balTok.value : balTok.value
        } else if (moneyTokens.length === 2) {
          const amtTok = moneyTokens[0].parsed
          const balTok = moneyTokens[1].parsed
          balance = balTok.explicitSign === -1 ? -balTok.value : balTok.value
          if (amtTok.explicitSign === -1) {
            debit = Math.abs(amtTok.value)
            amount = -Math.abs(amtTok.value)
          } else if (amtTok.explicitSign === 1) {
            credit = Math.abs(amtTok.value)
            amount = Math.abs(amtTok.value)
          } else {
            amount = amtTok.value
          }
        } else {
          const amtTok = moneyTokens[0].parsed
          if (amtTok.explicitSign === -1) {
            debit = Math.abs(amtTok.value)
            amount = -Math.abs(amtTok.value)
          } else if (amtTok.explicitSign === 1) {
            credit = Math.abs(amtTok.value)
            amount = Math.abs(amtTok.value)
          } else {
            amount = amtTok.value
          }
        }
      }

      if (options.invertAmountSign) {
        const tmp = debit
        debit = credit
        credit = tmp
        if (amount !== null) amount = -amount
      }

      parsedRows.push({
        id: `tx-${vRow.page}-${parsedRows.length + 1}`,
        page: vRow.page,
        date: dateMatch.date,
        description,
        debit,
        credit,
        amount,
        balance,
        balanceStatus: 'unknown',
        expectedBalance: null,
      })
    } else if (
      options.mergeMultilineDesc &&
      !dateMatch &&
      moneyTokens.length === 0 &&
      parsedRows.length > 0 &&
      parsedRows[parsedRows.length - 1].page === vRow.page
    ) {
      // Append wrapped continuation line inside description band
      const firstX = vRow.tokens[0]?.x ?? 0
      const lastRight = vRow.tokens[vRow.tokens.length - 1]?.right ?? vRow.width
      const inBodyVertical = vRow.y > vRow.height * 0.08 && vRow.y < vRow.height * 0.9
      if (inBodyVertical && firstX >= vRow.width * 0.1 && lastRight <= vRow.width * 0.72) {
        parsedRows[parsedRows.length - 1].description =
          `${parsedRows[parsedRows.length - 1].description} ${txt}`.trim()
      }
    }
  }

  const audited = auditRunningBalances(parsedRows, openingBalance)

  return {
    fileName,
    pageCount: rawPages.length,
    openingBalance,
    detectedColumns: {
      hasSeparateDebitCredit: detected.hasSeparateDebitCredit,
      headerFound: detected.headerFound,
      suggestedSplits: detected.suggestedSplits,
    },
    rows: audited.rows,
    totalInflow: audited.totalInflow,
    totalOutflow: audited.totalOutflow,
    netCashflow: audited.netCashflow,
    auditOkCount: audited.auditOkCount,
    auditMismatchCount: audited.auditMismatchCount,
    isScannedLikely,
    rawPages,
  }
}

function escapeCsvCell(val: string | number | null): string {
  if (val === null || val === undefined) return ''
  const s = String(val)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`
  }
  return s
}

export function serializeTransactionsToCsv(
  rows: readonly BankTransactionRow[],
  includeBom: boolean,
): string {
  const header = ['Date', 'Description', 'Debit', 'Credit', 'Amount', 'Balance', 'Page', 'Audit']
  const lines = [header.join(',')]
  for (const r of rows) {
    lines.push(
      [
        escapeCsvCell(r.date),
        escapeCsvCell(r.description),
        escapeCsvCell(r.debit !== null ? r.debit.toFixed(2) : ''),
        escapeCsvCell(r.credit !== null ? r.credit.toFixed(2) : ''),
        escapeCsvCell(r.amount !== null ? r.amount.toFixed(2) : ''),
        escapeCsvCell(r.balance !== null ? r.balance.toFixed(2) : ''),
        escapeCsvCell(r.page),
        escapeCsvCell(r.balanceStatus),
      ].join(','),
    )
  }
  return (includeBom ? '\uFEFF' : '') + lines.join('\r\n')
}

export function serializeTransactionsToTsv(rows: readonly BankTransactionRow[]): string {
  const header = ['Date', 'Description', 'Debit', 'Credit', 'Amount', 'Balance']
  const lines = [header.join('\t')]
  for (const r of rows) {
    lines.push(
      [
        r.date,
        r.description.replace(/\t+/g, ' '),
        r.debit !== null ? r.debit.toFixed(2) : '',
        r.credit !== null ? r.credit.toFixed(2) : '',
        r.amount !== null ? r.amount.toFixed(2) : '',
        r.balance !== null ? r.balance.toFixed(2) : '',
      ].join('\t'),
    )
  }
  return lines.join('\n')
}

/**
 * Generates a realistic 2-page Checking Account Bank Statement PDF in-memory via pdf-lib
 * with wrapped multi-line descriptions, debits, credits, and running balances.
 */
export async function generateSampleBankStatementPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  const colX = {
    date: 44,
    desc: 118,
    debitRight: 410,
    creditRight: 486,
    balRight: 564,
  }

  const drawRight = (
    page: ReturnType<typeof doc.addPage>,
    text: string,
    rightX: number,
    y: number,
    size = 9.5,
    useBold = false,
  ) => {
    const f = useBold ? bold : font
    const w = f.widthOfTextAtSize(text, size)
    page.drawText(text, { x: rightX - w, y, size, font: f, color: rgb(0.12, 0.14, 0.18) })
  }

  const drawHeader = (page: ReturnType<typeof doc.addPage>, pageNum: number, totalPages: number) => {
    const { width, height } = page.getSize()
    page.drawText('NORTHWIND FIRST NATIONAL BANK', {
      x: 44,
      y: height - 48,
      size: 14,
      font: bold,
      color: rgb(0.08, 0.18, 0.36),
    })
    page.drawText('Business Checking Statement · Account •••• 4829 · Dec 01 – Dec 21, 2026', {
      x: 44,
      y: height - 66,
      size: 9.5,
      font,
      color: rgb(0.35, 0.38, 0.44),
    })
    page.drawText(`Page ${pageNum} of ${totalPages}`, {
      x: width - 98,
      y: height - 48,
      size: 9,
      font,
      color: rgb(0.42, 0.44, 0.5),
    })

    // Table header bar
    const hy = height - 106
    page.drawRectangle({
      x: 40,
      y: hy - 6,
      width: width - 80,
      height: 22,
      color: rgb(0.93, 0.95, 0.98),
    })
    page.drawText('Date', { x: colX.date, y: hy, size: 9.5, font: bold, color: rgb(0.1, 0.14, 0.2) })
    page.drawText('Description', { x: colX.desc, y: hy, size: 9.5, font: bold, color: rgb(0.1, 0.14, 0.2) })
    drawRight(page, 'Debit', colX.debitRight, hy, 9.5, true)
    drawRight(page, 'Credit', colX.creditRight, hy, 9.5, true)
    drawRight(page, 'Balance', colX.balRight, hy, 9.5, true)
    return hy - 26
  }

  interface SampleTx {
    date: string
    descLines: string[]
    debit?: string
    credit?: string
    balance: string
  }

  const page1Tx: SampleTx[] = [
    {
      date: '2026-12-01',
      descLines: ['STRIPE TRANSFER PAYOUT #ST-88412', 'Merchant Settlement Batch USD'],
      credit: '4,280.00',
      balance: '16,730.50',
    },
    {
      date: '2026-12-02',
      descLines: ['AWS CLOUD SERVICES US-WEST-2'],
      debit: '184.35',
      balance: '16,546.15',
    },
    {
      date: '2026-12-04',
      descLines: ['WEWORK STUDIO RENT · SEATTLE', 'Monthly Desk Invoice #WW-2026-12'],
      debit: '1,250.00',
      balance: '15,296.15',
    },
    {
      date: '2026-12-06',
      descLines: ['CLOUDFLARE PRO & R2 STORAGE'],
      debit: '42.80',
      balance: '15,253.35',
    },
    {
      date: '2026-12-08',
      descLines: ['CLIENT WIRE · ACME LABS INC', 'Design Retainer Q4 Milestone'],
      credit: '3,500.00',
      balance: '18,753.35',
    },
    {
      date: '2026-12-10',
      descLines: ['USPS POSTAGE THERMAL LABELS ROLLS'],
      debit: '68.40',
      balance: '18,684.95',
    },
    {
      date: '2026-12-12',
      descLines: ['GITHUB TEAM SUBSCRIPTION'],
      debit: '36.00',
      balance: '18,648.95',
    },
  ]

  const page2Tx: SampleTx[] = [
    {
      date: '2026-12-14',
      descLines: ['WHOLE FOODS MARKET #1042', 'Team Lunch Catering'],
      debit: '112.65',
      balance: '18,536.30',
    },
    {
      date: '2026-12-16',
      descLines: ['GUSTO PAYROLL ACH WITHDRAWAL'],
      debit: '2,800.00',
      balance: '15,736.30',
    },
    {
      date: '2026-12-18',
      descLines: ['STRIPE TRANSFER PAYOUT #ST-90211'],
      credit: '2,145.20',
      balance: '17,881.50',
    },
    {
      date: '2026-12-19',
      descLines: ['FIGMA PROFESSIONAL PLAN ANNUAL'],
      debit: '180.00',
      balance: '17,701.50',
    },
    {
      date: '2026-12-21',
      descLines: ['INTEREST CREDIT · BUSINESS CHECKING'],
      credit: '14.85',
      balance: '17,716.35',
    },
  ]

  // Page 1
  const p1 = doc.addPage([612, 792])
  let y1 = drawHeader(p1, 1, 2)
  p1.drawText('Opening Balance as of 2026-12-01', {
    x: colX.desc,
    y: y1,
    size: 9.5,
    font: bold,
    color: rgb(0.2, 0.25, 0.3),
  })
  drawRight(p1, '12,450.50', colX.balRight, y1, 9.5, true)
  y1 -= 24

  for (const tx of page1Tx) {
    p1.drawText(tx.date, { x: colX.date, y: y1, size: 9.5, font, color: rgb(0.15, 0.15, 0.18) })
    p1.drawText(tx.descLines[0], { x: colX.desc, y: y1, size: 9.5, font, color: rgb(0.12, 0.14, 0.18) })
    if (tx.debit) drawRight(p1, tx.debit, colX.debitRight, y1)
    if (tx.credit) drawRight(p1, tx.credit, colX.creditRight, y1)
    drawRight(p1, tx.balance, colX.balRight, y1)
    y1 -= 14
    for (let k = 1; k < tx.descLines.length; k++) {
      p1.drawText(tx.descLines[k], { x: colX.desc, y: y1, size: 8.5, font, color: rgb(0.4, 0.42, 0.48) })
      y1 -= 13
    }
    y1 -= 8
  }

  // Page 2
  const p2 = doc.addPage([612, 792])
  let y2 = drawHeader(p2, 2, 2)
  for (const tx of page2Tx) {
    p2.drawText(tx.date, { x: colX.date, y: y2, size: 9.5, font, color: rgb(0.15, 0.15, 0.18) })
    p2.drawText(tx.descLines[0], { x: colX.desc, y: y2, size: 9.5, font, color: rgb(0.12, 0.14, 0.18) })
    if (tx.debit) drawRight(p2, tx.debit, colX.debitRight, y2)
    if (tx.credit) drawRight(p2, tx.credit, colX.creditRight, y2)
    drawRight(p2, tx.balance, colX.balRight, y2)
    y2 -= 14
    for (let k = 1; k < tx.descLines.length; k++) {
      p2.drawText(tx.descLines[k], { x: colX.desc, y: y2, size: 8.5, font, color: rgb(0.4, 0.42, 0.48) })
      y2 -= 13
    }
    y2 -= 8
  }

  p2.drawLine({
    start: { x: 40, y: y2 - 4 },
    end: { x: 572, y: y2 - 4 },
    thickness: 1,
    color: rgb(0.75, 0.78, 0.84),
  })
  p2.drawText('Closing Balance as of 2026-12-21', {
    x: colX.desc,
    y: y2 - 22,
    size: 9.5,
    font: bold,
    color: rgb(0.12, 0.14, 0.18),
  })
  drawRight(p2, '17,716.35', colX.balRight, y2 - 22, 9.5, true)

  return doc.save()
}
