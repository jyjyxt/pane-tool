import { loadPdfJs } from './pdfScannerEngine'

export {
  serializeTransactionsToCsv,
  serializeTransactionsToJson,
  serializeTransactionsToTsv,
} from './bankStatementExporters'

export interface RawToken {
  text: string
  x: number
  y: number
  right: number
  top?: number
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

export const MIN_COLUMN_GAP_PCT = 5

export function normalizeColumnSplits(splits: ColumnSplitsPct): ColumnSplitsPct {
  const clamp = (v: number, lo: number, hi: number) =>
    Math.round(Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo)))
  const dateEnd = clamp(splits.dateEnd, 5, 76)
  const descEnd = clamp(splits.descEnd, dateEnd + MIN_COLUMN_GAP_PCT, 82)
  const debitEnd = clamp(splits.debitEnd, descEnd + MIN_COLUMN_GAP_PCT, 89)
  const creditEnd = clamp(splits.creditEnd, debitEnd + MIN_COLUMN_GAP_PCT, 95)
  return { dateEnd, descEnd, debitEnd, creditEnd }
}

export interface BankParseOptions {
  useCustomSplits: boolean
  splits: ColumnSplitsPct
  mergeMultilineDesc: boolean
  decimalCommaEuropean: boolean
  invertAmountSign: boolean
  /** undefined = auto-detect chronological vs newest-first; true = newest-first; false = oldest-first */
  reverseOrder?: boolean
}

export type BalanceAuditStatus = 'ok' | 'mismatch' | 'unknown'

export type RowFieldKind = 'date' | 'desc' | 'debit' | 'credit' | 'balance'

export interface RowFieldSpan {
  kind: RowFieldKind
  leftPct: number
  widthPct: number
}

export interface RowSourceBox {
  topPct: number
  heightPct: number
  leftPct: number
  widthPct: number
  fields: RowFieldSpan[]
}

export interface BankTransactionRow {
  id: string
  sourceId?: string
  sourceFileName?: string
  page: number
  date: string
  description: string
  debit: number | null
  credit: number | null
  amount: number | null // signed: credit positive, debit negative
  balance: number | null
  balanceStatus: BalanceAuditStatus
  expectedBalance: number | null
  sourceBox?: RowSourceBox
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
  detectedReverseOrder: boolean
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
  /^\d{1,2}[\s-](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?(?:[\s-]\d{2,4})?\b/i,
  /^\d{4}年\d{1,2}月\d{1,2}日/,
  /^\d{1,2}月\d{1,2}日/,
  /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\b/,
]

const HEADER_DATE_RE =
  /\b(date|posted|trans\.?\s*date|value\s*date|datum|buchungstag|buchungsdatum|valuta|fecha|f\.\s*operaci[oó]n|f\.\s*valor)\b|日期|交易日|交易时间|记账日期|入账日期|日付|取引日/i
const HEADER_DESC_RE =
  /\b(description|details|particulars|merchant|narrative|memo|payee|transaction|verwendungszweck|buchungstext|empf[aä]nger|libell[eé]|d[eé]signation|concepto|descripci[oó]n)\b|摘要|对方|对方户名|交易对手|附言|备注|用途|交易说明|内容|お取引内容/i
const HEADER_DEBIT_RE =
  /\b(debit|d[eé]bit|withdrawal|withdrawals|money\s*out|paid\s*out|charge|charges|outflow|soll|lastschrift|cargo|debe)\b|支出|借方|借方发生额|付出|出金|お支払金額/i
const HEADER_CREDIT_RE =
  /\b(credit|cr[eé]dit|deposit|deposits|money\s*in|paid\s*in|inflow|haben|gutschrift|abono|haber)\b|收入|贷方|贷方发生额|存入|入金|お預り金額/i
const HEADER_AMOUNT_RE =
  /\b(amount|amt|betrag|umsatz|montant|importe)\b|金额|发生额|交易金额|金額/i
const HEADER_BALANCE_RE =
  /\b(balance|bal|running\s*bal|saldo|solde|kontostand)\b|余额|账户余额|本次余额|联机余额|残高|差引残高/i

const OPENING_BALANCE_RE =
  /\b(opening\s+balance|beginning\s+balance|previous\s+balance|balance\s+brought\s+forward|balance\s+b\/f|anfangssaldo|alter\s+kontostand|solde\s+(?:initial|ant[eé]rieur|pr[eé]c[eé]dent)|saldo\s+(?:inicial|anterior))\b|期初余额|上期结余|上日余额|繰越残高/i

const SUMMARY_NOISE_RE =
  /^(?:page\s+\d+(?:\s+of\s+\d+)?|closing\s+balance|ending\s+balance|total\s+(?:debits?|credits?|withdrawals?|deposits?)|statement\s+period|account\s+summary|continued\s+on\s+next\s+page|zwischensumme|endsaldo|neuer\s+kontostand|solde\s+final|nouveau\s+solde|saldo\s+final|totaux|summe)\b|(?:^|[\s:：])(?:期末余额|期初余额|本页小计|本期合计|当页小计|合计|小计|总计|共\s*\d+\s*页|第\s*\d+\s*页|繰越残高|合計|小計)(?:$|[\s:：])/i

const PREFIX_SIGN_OR_CURRENCY_RE =
  /^(?:[+\-\u2212]|(?:US|CA|AU|HK|NZ|SG)?[$€£¥￥₹₩]|USD|EUR|GBP|CAD|AUD|CNY|RMB|JPY|KRW|CHF|HKD|SGD|NZD|TWD|SEK|NOK|DKK|PLN)[+\-\u2212]?$/i

const SUFFIX_TOKEN_RE =
  /^(?:DR|CR|[+\-\u2212]|[$€£¥￥₹₩元円]|USD|EUR|GBP|CAD|AUD|CNY|RMB|JPY|KRW|CHF|HKD|SGD|NZD|TWD|SEK|NOK|DKK|PLN)$/i

export function isPasswordError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = 'name' in err ? String((err as { name?: unknown }).name) : ''
  const msg = 'message' in err ? String((err as { message?: unknown }).message) : ''
  return /password/i.test(name) || /password/i.test(msg)
}

export function isIncorrectPasswordError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const code = 'code' in err ? Number((err as { code?: unknown }).code) : 0
  const msg = 'message' in err ? String((err as { message?: unknown }).message) : ''
  return code === 2 || /incorrect\s+password/i.test(msg)
}

function matchDateAtStart(trimmed: string): { date: string; rest: string } | null {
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

function matchLeadingDate(text: string): { date: string; rest: string; leadingSeq?: string } | null {
  const trimmed = text.trim()
  const direct = matchDateAtStart(trimmed)
  if (direct) return direct

  // Allow optional leading sequence number before date (e.g. "12 2026-12-01 ..." or "001 01/12/2026 ...")
  const seqMatch = trimmed.match(/^(\d{1,4})\s+(.+)$/)
  if (seqMatch) {
    const afterSeq = matchDateAtStart(seqMatch[2])
    if (afterSeq) {
      return {
        ...afterSeq,
        leadingSeq: seqMatch[1],
      }
    }
  }
  return null
}

export function parseMoneyToken(
  raw: string,
  decimalCommaEuropean = false,
  allowPlainInteger = false,
): { value: number; explicitSign: -1 | 1 | 0; isDrCr?: 'DR' | 'CR' } | null {
  let s = raw.trim().replaceAll('\u2212', '-').replaceAll('\u2019', "'")
  if (!s) return null
  // Reject dates or pure reference codes
  if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(s)) return null
  if (/^\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?$/.test(s)) return null
  if (/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(s)) return null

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
    /(?:US|CA|AU|HK|NZ|SG)?[$€£¥￥₹₩元円]|USD|EUR|GBP|CAD|AUD|CNY|RMB|JPY|KRW|CHF|HKD|SGD|NZD|TWD|SEK|NOK|DKK|PLN/gi,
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
  if (s.startsWith('(') && s.endsWith(')')) {
    explicitSign = -1
    s = s.slice(1, -1).trim()
  }

  // Strip regular spaces, NBSP, and narrow no-break spaces (French/EU thousands grouping)
  const hasSpaceGrouping = /\d[\s\u00a0\u202f]+\d{3}/.test(s)
  s = s.replace(/[\s\u00a0\u202f]+/g, '')
  if (!s) return null

  // Validate numeric shape (1-2 decimal amount, Swiss apostrophe, thousands-grouped integer,
  // currency-tagged integer, or plain integer inside a detected money column)
  let normalized = s
  if (/^\d{1,3}(?:'\d{3})+(?:\.\d{1,2})?$/.test(s)) {
    normalized = s.replaceAll("'", '')
  } else if (/^\d{1,3}(?:'\d{3})+,\d{1,2}$/.test(s)) {
    normalized = s.replaceAll("'", '').replace(',', '.')
  } else if (decimalCommaEuropean) {
    if (/^\d{1,3}(?:\.\d{3})*,\d{1,2}$|^\d+,\d{1,2}$/.test(s)) {
      normalized = s.replaceAll('.', '').replace(',', '.')
    } else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) {
      normalized = s.replaceAll('.', '')
    } else if (/^\d{1,3}(?:,\d{3})+$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if (/^\d{1,3}(?:,\d{3})*\.\d{1,2}$|^\d+\.\d{1,2}$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if ((hasCurrency || allowPlainInteger || hasSpaceGrouping) && /^\d{1,12}$/.test(s)) {
      normalized = s
    } else {
      return null
    }
  } else {
    if (/^\d{1,3}(?:,\d{3})*\.\d{1,2}$|^\d+\.\d{1,2}$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if (/^\d{1,3}(?:\.\d{3})*,\d{1,2}$|^\d+,\d{1,2}$/.test(s)) {
      normalized = s.replaceAll('.', '').replace(',', '.')
    } else if (/^\d{1,3}(?:,\d{3})+$/.test(s)) {
      normalized = s.replaceAll(',', '')
    } else if ((hasCurrency || allowPlainInteger || hasSpaceGrouping) && /^\d{1,12}$/.test(s)) {
      normalized = s
    } else {
      return null
    }
  }

  const num = Number(normalized)
  if (!Number.isFinite(num)) return null
  return { value: num, explicitSign, isDrCr }
}

function mergeTwoTokens(a: RawToken, b: RawToken, joiner: string): RawToken {
  return {
    text: `${a.text}${joiner}${b.text}`,
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    right: Math.max(a.right, b.right),
    top: Math.max(a.top ?? a.y + a.fontSize, b.top ?? b.y + b.fontSize),
    fontSize: Math.max(a.fontSize, b.fontSize),
    page: a.page,
  }
}

/**
 * Merges adjacent split sign/currency/DR-CR/parenthesis/space-grouped tokens on the same visual row
 * before money parsing (e.g. "-" + "184.35", "184.35" + "DR", "1" + "234,56").
 */
function mergeAdjacentMoneyTokens(tokens: readonly RawToken[]): RawToken[] {
  if (tokens.length <= 1) return [...tokens]
  const out: RawToken[] = []
  let i = 0

  while (i < tokens.length) {
    let cur = tokens[i]
    let curIdx = i
    i++

    while (i < tokens.length) {
      const next = tokens[i]
      const gap = next.x - cur.right
      const maxGap = Math.max(10, Math.max(cur.fontSize, next.fontSize) * 1.15)
      if (gap < -4 || gap > maxGap) break

      // 1. Standalone sign or currency prefix + numeric/signed/parenthesized token
      if (
        PREFIX_SIGN_OR_CURRENCY_RE.test(cur.text) &&
        /^[\d(+\-\u2212]/.test(next.text) &&
        /\d/.test(next.text)
      ) {
        const joiner = /^[+\-\u2212$€£¥￥₹₩]$/.test(cur.text) ? '' : ' '
        cur = mergeTwoTokens(cur, next, joiner)
        i++
        continue
      }

      // 2. Currency prefix + standalone sign (chained with step 1 on next iteration)
      if (
        PREFIX_SIGN_OR_CURRENCY_RE.test(cur.text) &&
        /^[+\-\u2212(]$/.test(next.text) &&
        i + 1 < tokens.length &&
        /\d/.test(tokens[i + 1].text)
      ) {
        cur = mergeTwoTokens(cur, next, '')
        i++
        continue
      }

      // 3. Opening "(" + numeric token, or "(123.45" + ")"
      if (cur.text === '(' && /\d/.test(next.text)) {
        cur = mergeTwoTokens(cur, next, '')
        i++
        continue
      }
      if (cur.text.startsWith('(') && !cur.text.endsWith(')') && next.text === ')') {
        cur = mergeTwoTokens(cur, next, '')
        i++
        continue
      }

      // 4. Space-grouped thousands (e.g. "1" + "234,56" or "12" + "345" + "678.90")
      const tightGap = Math.max(7.5, Math.max(cur.fontSize, next.fontSize) * 0.85)
      if (
        gap <= tightGap &&
        /^[+\-\u2212(]?\d{1,3}(?:\s\d{3})*$/.test(cur.text) &&
        /^\d{3}(?:[.,]\d{1,2})?[)\-+]?$/.test(next.text)
      ) {
        const hasDecimal = /[.,]\d{1,2}/.test(next.text)
        // Avoid merging a leading row sequence number at index 0 with a non-decimal number
        if (curIdx > 0 || hasDecimal) {
          cur = mergeTwoTokens(cur, next, ' ')
          i++
          continue
        }
      }

      // 5. Numeric token + trailing DR/CR/sign/currency suffix
      if (/\d[)\d.,']*$/.test(cur.text) && SUFFIX_TOKEN_RE.test(next.text)) {
        const joiner = /^[+\-\u2212]$/.test(next.text) ? '' : ' '
        cur = mergeTwoTokens(cur, next, joiner)
        i++
        continue
      }

      break
    }

    out.push(cur)
  }

  return out
}

function clusterTokensToRows(pageData: RawPageTokens): VisualRow[] {
  // Strict total-order comparator (no non-transitive threshold inside sort)
  const sorted = [...pageData.tokens].sort((a, b) => b.y - a.y || a.x - b.x)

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
  refWidth: number
  dateEndX: number
  descEndX: number
  descCenterX: number | null
  debitCenterX: number | null
  creditCenterX: number | null
  amountCenterX: number | null
  balanceCenterX: number | null
  suggestedSplits: ColumnSplitsPct
}

function detectHeaderColumns(rows: VisualRow[], defaultWidth: number): DetectedColumns {
  const fallback: DetectedColumns = {
    headerFound: false,
    hasSeparateDebitCredit: true,
    refWidth: defaultWidth,
    dateEndX: defaultWidth * 0.17,
    descEndX: defaultWidth * 0.58,
    descCenterX: defaultWidth * 0.35,
    debitCenterX: defaultWidth * 0.68,
    creditCenterX: defaultWidth * 0.79,
    amountCenterX: null,
    balanceCenterX: defaultWidth * 0.9,
    suggestedSplits: { dateEnd: 17, descEnd: 58, debitEnd: 73, creditEnd: 85 },
  }

  for (const row of rows) {
    const pageWidth = row.width > 0 ? row.width : defaultWidth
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
    let descCenter: number | null = null
    let debitCenter: number | null = null
    let creditCenter: number | null = null
    let amountCenter: number | null = null
    let balanceCenter: number | null = null

    for (const g of groups) {
      if (dateX === null && HEADER_DATE_RE.test(g.text)) dateX = g.right
      else if (descX === null && HEADER_DESC_RE.test(g.text)) {
        descX = g.x
        descCenter = g.center
      } else if (debitCenter === null && HEADER_DEBIT_RE.test(g.text)) debitCenter = g.center
      else if (creditCenter === null && HEADER_CREDIT_RE.test(g.text)) creditCenter = g.center
      else if (balanceCenter === null && HEADER_BALANCE_RE.test(g.text)) balanceCenter = g.center
      else if (amountCenter === null && HEADER_AMOUNT_RE.test(g.text)) amountCenter = g.center
    }

    const moneyCenters = [debitCenter, creditCenter, amountCenter, balanceCenter]
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b)

    if (moneyCenters.length === 0) continue

    const firstMoneyX = moneyCenters[0]
    const dateEndX =
      descX !== null && descX < firstMoneyX
        ? Math.max(dateX ?? descX - 10, descX - 6)
        : Math.max(dateX ?? pageWidth * 0.17, Math.min(pageWidth * 0.2, firstMoneyX - 10))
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
      refWidth: pageWidth,
      dateEndX,
      descEndX,
      descCenterX: descCenter,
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

function extractOpeningBalanceFromRow(
  tokens: readonly RawToken[],
  decimalCommaEuropean: boolean,
): number | null {
  const merged = mergeAdjacentMoneyTokens(tokens)
  if (merged.length === 0) return null

  const joined = merged.map((t) => t.text).join(' ')
  const match = joined.match(OPENING_BALANCE_RE)
  const matchStart = match?.index ?? 0
  const matchEnd = match ? matchStart + match[0].length : 0

  // Map each token to its [start, end] character range inside `joined`
  let cursor = 0
  let keywordTokenIdx = 0
  const ranges: Array<{ start: number; end: number }> = []
  for (let i = 0; i < merged.length; i++) {
    const start = cursor
    const end = start + merged[i].text.length
    ranges.push({ start, end })
    if (end <= matchEnd) keywordTokenIdx = i
    cursor = end + 1
  }

  // 1. Check inline suffix on the token covering the keyword end (e.g. "期初余额: 12,450.50")
  for (let i = 0; i < merged.length; i++) {
    const r = ranges[i]
    if (r.start <= matchEnd && r.end > matchEnd) {
      const tail = merged[i].text
        .slice(Math.max(0, matchEnd - r.start))
        .replace(/^[\s:：]+/, '')
        .trim()
      if (tail) {
        const parsedTail = parseMoneyToken(tail, decimalCommaEuropean, true)
        if (parsedTail) {
          return parsedTail.explicitSign === -1 ? -parsedTail.value : parsedTail.value
        }
      }
      keywordTokenIdx = i
      break
    }
  }

  // 2. Scan left-to-right AFTER the opening-balance keyword so a Closing Balance later on
  //    the same line never shadows the Opening Balance.
  for (let i = keywordTokenIdx; i < merged.length; i++) {
    if (ranges[i].end <= matchEnd) continue
    const m = parseMoneyToken(merged[i].text, decimalCommaEuropean)
    if (m) {
      return m.explicitSign === -1 ? -m.value : m.value
    }
  }

  // 3. Fallback: scan closest money token before the keyword (e.g. "12,450.50 Opening Balance")
  for (let i = keywordTokenIdx - 1; i >= 0; i--) {
    const m = parseMoneyToken(merged[i].text, decimalCommaEuropean)
    if (m) {
      return m.explicitSign === -1 ? -m.value : m.value
    }
  }

  return null
}

export async function extractPdfStatementTokens(
  pdfBytes: Uint8Array,
  password?: string,
): Promise<{ rawPages: RawPageTokens[]; pageCount: number }> {
  const pdfjsLib = await loadPdfJs()
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    ...(password ? { password } : {}),
  })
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
        const tx = item.transform as number[]
        const rawScaleX = Math.hypot(tx[0] ?? 0, tx[1] ?? 0)
        const rawScaleY = Math.hypot(tx[2] ?? 0, tx[3] ?? 0)
        const rawFontSize = Math.max(rawScaleY, rawScaleX, Math.abs(item.height || 0), 10)
        const rawWidth =
          typeof item.width === 'number' && Number.isFinite(item.width) && item.width > 0
            ? item.width
            : str.length * rawFontSize * 0.45
        const rawHeight = Math.max(Math.abs(item.height || 0), rawFontSize)

        // Transform through viewport.transform so /Rotate (90/180/270) and non-zero /CropBox
        // origins map 1:1 into upright visual page coordinates matching renderPdfPageToCanvas.
        const vtx = pdfjsLib.Util.transform(viewport.transform, tx)
        const vScaleX = Math.hypot(vtx[0] ?? 0, vtx[1] ?? 0)
        const vScaleY = Math.hypot(vtx[2] ?? 0, vtx[3] ?? 0)
        const fontSize = Math.max(vScaleY, vScaleX, rawFontSize)

        const ax = rawScaleX > 1e-6 ? (vtx[0] ?? 0) * (rawWidth / rawScaleX) : rawWidth
        const ay = rawScaleX > 1e-6 ? (vtx[1] ?? 0) * (rawWidth / rawScaleX) : 0
        const bx = rawScaleY > 1e-6 ? (vtx[2] ?? 0) * (rawHeight / rawScaleY) : 0
        const by = rawScaleY > 1e-6 ? (vtx[3] ?? 0) * (rawHeight / rawScaleY) : -rawHeight

        const ox = vtx[4] ?? 0
        const oy = vtx[5] ?? 0
        const minVpX = Math.min(ox, ox + ax, ox + bx, ox + ax + bx)
        const maxVpX = Math.max(ox, ox + ax, ox + bx, ox + ax + bx)
        const minVpY = Math.min(oy, oy + ay, oy + by, oy + ay + by)
        const maxVpY = Math.max(oy, oy + ay, oy + by, oy + ay + by)

        // Upright visual PDF Y-up coordinates matching [0..viewport.width] × [0..viewport.height]
        const x = minVpX
        const right = Math.max(maxVpX, minVpX + 1)
        const y = viewport.height - maxVpY
        const top = Math.max(viewport.height - minVpY, y + fontSize)

        tokens.push({
          text: str,
          x,
          y,
          right,
          top,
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

/**
 * Renders a single PDF page to a canvas, supporting optional password for encrypted PDFs.
 */
export async function renderPdfPageCanvas(
  pdfBytes: Uint8Array,
  pageNumber: number,
  dpi: number,
  password?: string,
): Promise<{ canvas: HTMLCanvasElement; pageCount: number }> {
  const pdfjsLib = await loadPdfJs()
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    ...(password ? { password } : {}),
  })
  try {
    const doc = await loadingTask.promise
    const clampedPage = Math.max(1, Math.min(pageNumber, doc.numPages))
    const page = await doc.getPage(clampedPage)
    const viewport = page.getViewport({ scale: dpi / 72 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(viewport.width))
    canvas.height = Math.max(1, Math.round(viewport.height))
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport, canvas }).promise
    }
    return { canvas, pageCount: doc.numPages }
  } finally {
    await loadingTask.destroy()
  }
}

export interface BalanceAuditOptions {
  reverseOrder?: boolean | 'auto'
}

export interface BalanceAuditSummary {
  rows: BankTransactionRow[]
  totalInflow: number
  totalOutflow: number
  netCashflow: number
  auditOkCount: number
  auditMismatchCount: number
  resolvedReverseOrder: boolean
}

function runBalanceAuditPass(
  rows: readonly BankTransactionRow[],
  openingBalance: number | null,
  openingBalanceBySource: ReadonlyMap<string, number | null> | undefined,
  reverseWithinSource: boolean,
): Omit<BalanceAuditSummary, 'resolvedReverseOrder'> {
  const audited: BankTransactionRow[] = new Array(rows.length)
  let totalInflow = 0
  let totalOutflow = 0
  let auditOkCount = 0
  let auditMismatchCount = 0

  // Partition into contiguous source groups so each statement audits cleanly in its own order
  const groups: Array<{ sourceId: string | undefined; start: number; end: number }> = []
  for (let i = 0; i < rows.length; i++) {
    const sid = rows[i].sourceId
    const last = groups[groups.length - 1]
    if (!last || last.sourceId !== sid) {
      groups.push({ sourceId: sid, start: i, end: i })
    } else {
      last.end = i
    }
  }

  let carryOverBal: number | null = null

  for (let gIdx = 0; gIdx < groups.length; gIdx++) {
    const g = groups[gIdx]
    let prevBal: number | null = null

    if (g.sourceId && openingBalanceBySource?.has(g.sourceId)) {
      const srcOpening = openingBalanceBySource.get(g.sourceId) ?? null
      if (srcOpening !== null) {
        prevBal = srcOpening
      } else if (gIdx > 0 && carryOverBal !== null) {
        const priorBal: number = carryOverBal
        const firstIdx = reverseWithinSource ? g.end : g.start
        const firstRow = rows[firstIdx]
        const candidateAmt =
          firstRow.amount ??
          (firstRow.credit !== null || firstRow.debit !== null
            ? (firstRow.credit ?? 0) - (firstRow.debit ?? 0)
            : null)
        const reconciles: boolean =
          firstRow.balance !== null &&
          candidateAmt !== null &&
          Math.abs(priorBal + candidateAmt - firstRow.balance) <= 0.02
        prevBal = reconciles ? priorBal : null
      }
    } else if (gIdx === 0) {
      prevBal = openingBalance
    } else {
      prevBal = carryOverBal
    }

    const step = reverseWithinSource ? -1 : 1
    const first = reverseWithinSource ? g.end : g.start
    const stop = reverseWithinSource ? g.start - 1 : g.end + 1

    for (let idx = first; idx !== stop; idx += step) {
      const row = rows[idx]
      let debit = row.debit !== null && Number.isFinite(row.debit) ? Math.abs(row.debit) : null
      let credit = row.credit !== null && Number.isFinite(row.credit) ? Math.abs(row.credit) : null
      let amount = row.amount !== null && Number.isFinite(row.amount) ? row.amount : null
      const rowBalance = row.balance !== null && Number.isFinite(row.balance) ? row.balance : null

      // If only unsigned amount exists & we have prevBal + curBalance, infer debit vs credit from delta
      if (
        debit === null &&
        credit === null &&
        amount !== null &&
        prevBal !== null &&
        rowBalance !== null
      ) {
        const absAmt = Math.abs(amount)
        const diffIfCredit = Math.abs(prevBal + absAmt - rowBalance)
        const diffIfDebit = Math.abs(prevBal - absAmt - rowBalance)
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

      if (prevBal !== null && rowBalance !== null && amount !== null) {
        expectedBalance = Number((prevBal + amount).toFixed(2))
        if (Math.abs(expectedBalance - rowBalance) <= 0.02) {
          balanceStatus = 'ok'
          auditOkCount++
        } else {
          balanceStatus = 'mismatch'
          auditMismatchCount++
        }
      }

      if (rowBalance !== null) {
        prevBal = rowBalance
      }

      audited[idx] = {
        ...row,
        debit: debit !== null ? Number(debit.toFixed(2)) : null,
        credit: credit !== null ? Number(credit.toFixed(2)) : null,
        amount: amount !== null ? Number(amount.toFixed(2)) : null,
        balance: rowBalance !== null ? Number(rowBalance.toFixed(2)) : null,
        balanceStatus,
        expectedBalance,
      }
    }

    carryOverBal = prevBal
  }

  return {
    rows: audited,
    totalInflow: Number(totalInflow.toFixed(2)),
    totalOutflow: Number(totalOutflow.toFixed(2)),
    netCashflow: Number((totalInflow - totalOutflow).toFixed(2)),
    auditOkCount,
    auditMismatchCount,
  }
}

export function auditRunningBalances(
  rows: readonly BankTransactionRow[],
  openingBalance: number | null,
  openingBalanceBySource?: ReadonlyMap<string, number | null>,
  auditOptions?: BalanceAuditOptions,
): BalanceAuditSummary {
  const mode = auditOptions?.reverseOrder ?? 'auto'
  if (mode === true) {
    return {
      ...runBalanceAuditPass(rows, openingBalance, openingBalanceBySource, true),
      resolvedReverseOrder: true,
    }
  }
  if (mode === false) {
    return {
      ...runBalanceAuditPass(rows, openingBalance, openingBalanceBySource, false),
      resolvedReverseOrder: false,
    }
  }

  // Auto-detect chronological vs reverse-chronological (newest-first) order
  const fwd = runBalanceAuditPass(rows, openingBalance, openingBalanceBySource, false)
  if (rows.length < 2) {
    return { ...fwd, resolvedReverseOrder: false }
  }
  const rev = runBalanceAuditPass(rows, openingBalance, openingBalanceBySource, true)
  const useReverse =
    rev.auditOkCount > fwd.auditOkCount &&
    (rev.auditOkCount >= 2 || rev.auditMismatchCount < fwd.auditMismatchCount)

  return useReverse
    ? { ...rev, resolvedReverseOrder: true }
    : { ...fwd, resolvedReverseOrder: false }
}

function clampPct(v: number): number {
  if (!Number.isFinite(v)) return 0
  return Math.max(0, Math.min(100, Math.round(v * 100) / 100))
}

function buildRowSourceBox(
  vRow: VisualRow,
  fieldTokenGroups: Array<{ kind: RowFieldKind; tokens: RawToken[] }>,
): RowSourceBox | undefined {
  if (vRow.tokens.length === 0 || vRow.width <= 0 || vRow.height <= 0) return undefined
  let minX = Infinity
  let maxRight = -Infinity
  let minY = Infinity
  let maxTop = -Infinity
  for (const t of vRow.tokens) {
    if (t.x < minX) minX = t.x
    if (t.right > maxRight) maxRight = t.right
    if (t.y < minY) minY = t.y
    const top = t.top ?? t.y + t.fontSize
    if (top > maxTop) maxTop = top
  }
  if (!Number.isFinite(minX) || !Number.isFinite(maxTop)) return undefined

  const padY = 2.5
  const padX = 4
  const topPct = clampPct(((vRow.height - (maxTop + padY)) / vRow.height) * 100)
  const bottomPct = clampPct(((vRow.height - (minY - padY)) / vRow.height) * 100)
  const leftPct = clampPct(((minX - padX) / vRow.width) * 100)
  const rightPct = clampPct(((maxRight + padX) / vRow.width) * 100)

  const fields: RowFieldSpan[] = []
  for (const g of fieldTokenGroups) {
    if (g.tokens.length === 0) continue
    let fx = Infinity
    let fr = -Infinity
    for (const t of g.tokens) {
      if (t.x < fx) fx = t.x
      if (t.right > fr) fr = t.right
    }
    if (!Number.isFinite(fx)) continue
    const fl = clampPct(((fx - 2) / vRow.width) * 100)
    const fw = clampPct(((fr - fx + 4) / vRow.width) * 100)
    if (fw > 0.2) fields.push({ kind: g.kind, leftPct: fl, widthPct: fw })
  }

  return {
    topPct,
    heightPct: clampPct(Math.max(1.4, bottomPct - topPct)),
    leftPct,
    widthPct: clampPct(Math.max(2, rightPct - leftPct)),
    fields,
  }
}

function expandSourceBoxWithContinuation(
  prevBox: RowSourceBox | undefined,
  vRow: VisualRow,
): RowSourceBox | undefined {
  if (!prevBox || vRow.tokens.length === 0 || vRow.height <= 0) return prevBox
  let minY = Infinity
  for (const t of vRow.tokens) {
    if (t.y < minY) minY = t.y
  }
  if (!Number.isFinite(minY)) return prevBox
  const nextBottomPct = clampPct(((vRow.height - (minY - 2.5)) / vRow.height) * 100)
  const curBottomPct = prevBox.topPct + prevBox.heightPct
  if (nextBottomPct <= curBottomPct) return prevBox
  return {
    ...prevBox,
    heightPct: clampPct(nextBottomPct - prevBox.topPct),
  }
}

export function parseBankStatementFromTokens(
  fileName: string,
  rawPages: RawPageTokens[],
  options: BankParseOptions,
  sourceId = 'stmt-1',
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
  const safeSplits = normalizeColumnSplits(options.splits)
  const safeDetectedSplits = normalizeColumnSplits(detected.suggestedSplits)

  let openingBalance: number | null = null
  const parsedRows: BankTransactionRow[] = []

  const dateSplitX = options.useCustomSplits
    ? (safeSplits.dateEnd / 100) * refWidth
    : detected.dateEndX
  const descSplitX = options.useCustomSplits
    ? (safeSplits.descEnd / 100) * refWidth
    : detected.descEndX
  const debitSplitX = options.useCustomSplits
    ? (safeSplits.debitEnd / 100) * refWidth
    : (safeDetectedSplits.debitEnd / 100) * refWidth
  const creditSplitX = options.useCustomSplits
    ? (safeSplits.creditEnd / 100) * refWidth
    : (safeDetectedSplits.creditEnd / 100) * refWidth

  for (const vRow of allVisualRows) {
    const txt = vRow.fullText
    if (!txt) continue

    // Check opening balance line before SUMMARY_NOISE_RE so 期初余额 / 繰越残高 still extracts once
    if (openingBalance === null && OPENING_BALANCE_RE.test(txt)) {
      const extracted = extractOpeningBalanceFromRow(vRow.tokens, options.decimalCommaEuropean)
      if (extracted !== null) {
        openingBalance = extracted
      }
      continue
    }

    // Skip repeated table header & footer summary lines
    if (SUMMARY_NOISE_RE.test(txt)) continue
    if (HEADER_DATE_RE.test(txt) && (HEADER_DESC_RE.test(txt) || HEADER_BALANCE_RE.test(txt))) {
      continue
    }

    const mergedTokens = mergeAdjacentMoneyTokens(vRow.tokens)

    if (options.useCustomSplits) {
      // Pure coordinate-column slicing mode using user-adjusted vertical dividers
      const scaleX = vRow.width / refWidth
      const dX = dateSplitX * scaleX
      const descX = descSplitX * scaleX
      const debX = debitSplitX * scaleX
      const credX = creditSplitX * scaleX

      const dateTokens: RawToken[] = []
      const descTokens: RawToken[] = []
      const debTokens: RawToken[] = []
      const credTokens: RawToken[] = []
      const balTokens: RawToken[] = []

      for (const t of mergedTokens) {
        const cx = (t.x + t.right) / 2
        if (cx < dX) dateTokens.push(t)
        else if (cx < descX) descTokens.push(t)
        else if (cx < debX) debTokens.push(t)
        else if (cx < credX) credTokens.push(t)
        else balTokens.push(t)
      }

      const rawDateStr = dateTokens.map((t) => t.text).join(' ').trim()
      const descStr = descTokens.map((t) => t.text).join(' ').trim()
      const debParsed = parseMoneyToken(
        debTokens.map((t) => t.text).join(' '),
        options.decimalCommaEuropean,
        true,
      )
      const credParsed = parseMoneyToken(
        credTokens.map((t) => t.text).join(' '),
        options.decimalCommaEuropean,
        true,
      )
      const balParsed = parseMoneyToken(
        balTokens.map((t) => t.text).join(' '),
        options.decimalCommaEuropean,
        true,
      )

      const dateMatched = matchLeadingDate(rawDateStr)
      const hasDate = Boolean(dateMatched)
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
          id: `${sourceId}-p${vRow.page}-${parsedRows.length + 1}`,
          sourceId,
          sourceFileName: fileName,
          page: vRow.page,
          date: dateMatched?.date ?? rawDateStr,
          description: descStr,
          debit: options.invertAmountSign ? credit : debit,
          credit: options.invertAmountSign ? debit : credit,
          amount,
          balance,
          balanceStatus: 'unknown',
          expectedBalance: null,
          sourceBox: buildRowSourceBox(vRow, [
            { kind: 'date', tokens: dateTokens },
            { kind: 'desc', tokens: descTokens },
            { kind: options.invertAmountSign ? 'credit' : 'debit', tokens: debTokens },
            { kind: options.invertAmountSign ? 'debit' : 'credit', tokens: credTokens },
            { kind: 'balance', tokens: balTokens },
          ]),
        })
      } else if (
        options.mergeMultilineDesc &&
        !hasDate &&
        !hasAnyMoney &&
        descStr &&
        parsedRows.length > 0 &&
        parsedRows[parsedRows.length - 1].page === vRow.page
      ) {
        const last = parsedRows[parsedRows.length - 1]
        last.description = `${last.description} ${descStr}`.trim()
        last.sourceBox = expandSourceBoxWithContinuation(last.sourceBox, vRow)
      }
      continue
    }

    // Smart Auto-Detect Mode (supports Western, European, and Chinese/Asian column layouts
    // including mixed portrait/landscape pages and left-of-center amount columns)
    const mergedFullText = mergedTokens
      .map((t) => t.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    const dateMatch = matchLeadingDate(mergedFullText)

    // Scale detected header column X-positions to current page width
    const headerScaleX = detected.refWidth > 0 ? vRow.width / detected.refWidth : 1
    const debitCenterScaled =
      detected.debitCenterX !== null ? detected.debitCenterX * headerScaleX : null
    const creditCenterScaled =
      detected.creditCenterX !== null ? detected.creditCenterX * headerScaleX : null
    const amountCenterScaled =
      detected.amountCenterX !== null ? detected.amountCenterX * headerScaleX : null
    const balanceCenterScaled =
      detected.balanceCenterX !== null ? detected.balanceCenterX * headerScaleX : null
    const descCenterScaled =
      detected.descCenterX !== null ? detected.descCenterX * headerScaleX : null

    const scaledMoneyCenters = [
      debitCenterScaled,
      creditCenterScaled,
      amountCenterScaled,
      balanceCenterScaled,
    ].filter((v): v is number => v !== null)

    // Identify leading sequence + date tokens so they are never treated as money or description
    const dateFieldTokens: RawToken[] = []
    const dateTokenIndices = new Set<number>()
    if (dateMatch) {
      const targetPrefix = dateMatch.leadingSeq
        ? `${dateMatch.leadingSeq} ${dateMatch.date}`
        : dateMatch.date
      let acc = ''
      for (let i = 0; i < mergedTokens.length; i++) {
        const t = mergedTokens[i]
        const nextAcc = acc ? `${acc} ${t.text}` : t.text
        dateTokenIndices.add(i)
        if (!dateMatch.leadingSeq || acc.length >= dateMatch.leadingSeq.length) {
          dateFieldTokens.push(t)
        }
        acc = nextAcc
        if (acc.length >= targetPrefix.length) break
      }
    }

    // Collect money tokens (no hard 42% X cutoff — uses detected headers or formatted-money heuristics)
    const moneyTokens: Array<{
      idx: number
      tok: RawToken
      parsed: NonNullable<ReturnType<typeof parseMoneyToken>>
    }> = []

    const moneyBandTol = Math.max(46, vRow.width * 0.085)

    for (let i = 0; i < mergedTokens.length; i++) {
      if (dateTokenIndices.has(i)) continue
      const tok = mergedTokens[i]
      const cx = (tok.x + tok.right) / 2

      if (detected.headerFound && scaledMoneyCenters.length > 0) {
        let minMoneyDist = Infinity
        for (const mc of scaledMoneyCenters) {
          const d = Math.abs(cx - mc)
          if (d < minMoneyDist) minMoneyDist = d
        }
        const insideMoneyCol =
          minMoneyDist <= moneyBandTol &&
          (descCenterScaled === null || minMoneyDist < Math.abs(cx - descCenterScaled))

        // Try strict formatted money first; allow plain integers (JPY/KRW) only inside detected money columns
        const parsed = parseMoneyToken(tok.text, options.decimalCommaEuropean, insideMoneyCol)
        if (!parsed) continue

        // Skip numbers sitting clearly inside the description column when header positions are known
        if (
          !insideMoneyCol &&
          descCenterScaled !== null &&
          Math.abs(cx - descCenterScaled) < minMoneyDist &&
          minMoneyDist > vRow.width * 0.14
        ) {
          continue
        }
        moneyTokens.push({ idx: i, tok, parsed })
      } else {
        // Headerless mode: accept formatted money anywhere after the leading date column
        const parsed = parseMoneyToken(tok.text, options.decimalCommaEuropean, false)
        if (parsed) moneyTokens.push({ idx: i, tok, parsed })
      }
    }

    if (dateMatch && moneyTokens.length >= 1) {
      const moneyIdxSet = new Set(moneyTokens.map((m) => m.idx))
      const descFieldTokens: RawToken[] = []
      for (let i = 0; i < mergedTokens.length; i++) {
        if (dateTokenIndices.has(i) || moneyIdxSet.has(i)) continue
        descFieldTokens.push(mergedTokens[i])
      }

      // If the date token itself contained extra trailing text (e.g. single PDF run "2026-12-01 AWS"),
      // include that tail in the description as well.
      const dateRawJoined = mergedTokens
        .filter((_, idx) => dateTokenIndices.has(idx))
        .map((t) => t.text)
        .join(' ')
        .trim()
      const dateRemainder = matchLeadingDate(dateRawJoined)?.rest ?? ''
      const descParts = [
        ...(dateRemainder ? [dateRemainder] : []),
        ...descFieldTokens.map((t) => t.text),
      ]
      const description = descParts.join(' ').replace(/\s+/g, ' ').trim()

      let debit: number | null = null
      let credit: number | null = null
      let amount: number | null = null
      let balance: number | null = null
      const debitFieldTokens: RawToken[] = []
      const creditFieldTokens: RawToken[] = []
      const balanceFieldTokens: RawToken[] = []

      if (detected.headerFound) {
        // Assign each money token to closest scaled detected header column center
        for (const mt of moneyTokens) {
          const center = (mt.tok.x + mt.tok.right) / 2
          const candidates: Array<{ kind: 'debit' | 'credit' | 'amount' | 'balance'; dist: number }> =
            []
          if (debitCenterScaled !== null) {
            candidates.push({ kind: 'debit', dist: Math.abs(center - debitCenterScaled) })
          }
          if (creditCenterScaled !== null) {
            candidates.push({ kind: 'credit', dist: Math.abs(center - creditCenterScaled) })
          }
          if (amountCenterScaled !== null) {
            candidates.push({ kind: 'amount', dist: Math.abs(center - amountCenterScaled) })
          }
          if (balanceCenterScaled !== null) {
            candidates.push({ kind: 'balance', dist: Math.abs(center - balanceCenterScaled) })
          }
          candidates.sort((a, b) => a.dist - b.dist)
          const best = candidates[0]?.kind
          const val = mt.parsed.value
          if (best === 'debit') {
            debit = Math.abs(val)
            debitFieldTokens.push(mt.tok)
          } else if (best === 'credit') {
            credit = Math.abs(val)
            creditFieldTokens.push(mt.tok)
          } else if (best === 'balance') {
            balance = mt.parsed.explicitSign === -1 ? -val : val
            balanceFieldTokens.push(mt.tok)
          } else if (best === 'amount') {
            if (mt.parsed.explicitSign === -1) {
              debit = Math.abs(val)
              amount = -Math.abs(val)
              debitFieldTokens.push(mt.tok)
            } else if (mt.parsed.explicitSign === 1) {
              credit = Math.abs(val)
              amount = Math.abs(val)
              creditFieldTokens.push(mt.tok)
            } else {
              amount = val
              debitFieldTokens.push(mt.tok)
            }
          }
        }
      } else {
        // Headerless heuristic fallback based on count of money columns
        if (moneyTokens.length >= 3) {
          debit = Math.abs(moneyTokens[moneyTokens.length - 3].parsed.value)
          credit = Math.abs(moneyTokens[moneyTokens.length - 2].parsed.value)
          const balTok = moneyTokens[moneyTokens.length - 1].parsed
          balance = balTok.explicitSign === -1 ? -balTok.value : balTok.value
          debitFieldTokens.push(moneyTokens[moneyTokens.length - 3].tok)
          creditFieldTokens.push(moneyTokens[moneyTokens.length - 2].tok)
          balanceFieldTokens.push(moneyTokens[moneyTokens.length - 1].tok)
        } else if (moneyTokens.length === 2) {
          const amtTok = moneyTokens[0].parsed
          const balTok = moneyTokens[1].parsed
          balance = balTok.explicitSign === -1 ? -balTok.value : balTok.value
          balanceFieldTokens.push(moneyTokens[1].tok)
          if (amtTok.explicitSign === -1) {
            debit = Math.abs(amtTok.value)
            amount = -Math.abs(amtTok.value)
            debitFieldTokens.push(moneyTokens[0].tok)
          } else if (amtTok.explicitSign === 1) {
            credit = Math.abs(amtTok.value)
            amount = Math.abs(amtTok.value)
            creditFieldTokens.push(moneyTokens[0].tok)
          } else {
            amount = amtTok.value
            debitFieldTokens.push(moneyTokens[0].tok)
          }
        } else {
          const amtTok = moneyTokens[0].parsed
          if (amtTok.explicitSign === -1) {
            debit = Math.abs(amtTok.value)
            amount = -Math.abs(amtTok.value)
            debitFieldTokens.push(moneyTokens[0].tok)
          } else if (amtTok.explicitSign === 1) {
            credit = Math.abs(amtTok.value)
            amount = Math.abs(amtTok.value)
            creditFieldTokens.push(moneyTokens[0].tok)
          } else {
            amount = amtTok.value
            debitFieldTokens.push(moneyTokens[0].tok)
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
        id: `${sourceId}-p${vRow.page}-${parsedRows.length + 1}`,
        sourceId,
        sourceFileName: fileName,
        page: vRow.page,
        date: dateMatch.date,
        description,
        debit,
        credit,
        amount,
        balance,
        balanceStatus: 'unknown',
        expectedBalance: null,
        sourceBox: buildRowSourceBox(vRow, [
          { kind: 'date', tokens: dateFieldTokens },
          { kind: 'desc', tokens: descFieldTokens },
          { kind: options.invertAmountSign ? 'credit' : 'debit', tokens: debitFieldTokens },
          { kind: options.invertAmountSign ? 'debit' : 'credit', tokens: creditFieldTokens },
          { kind: 'balance', tokens: balanceFieldTokens },
        ]),
      })
    } else if (
      options.mergeMultilineDesc &&
      !dateMatch &&
      moneyTokens.length === 0 &&
      parsedRows.length > 0 &&
      parsedRows[parsedRows.length - 1].page === vRow.page
    ) {
      // Append wrapped continuation line inside body band
      const firstX = vRow.tokens[0]?.x ?? 0
      const lastRight = vRow.tokens[vRow.tokens.length - 1]?.right ?? vRow.width
      const inBodyVertical = vRow.y > vRow.height * 0.08 && vRow.y < vRow.height * 0.9
      const inDescBand =
        descCenterScaled !== null && descCenterScaled > vRow.width * 0.5
          ? firstX >= vRow.width * 0.35
          : firstX >= vRow.width * 0.1 && lastRight <= vRow.width * 0.78
      if (inBodyVertical && inDescBand) {
        const last = parsedRows[parsedRows.length - 1]
        last.description = `${last.description} ${txt}`.trim()
        last.sourceBox = expandSourceBoxWithContinuation(last.sourceBox, vRow)
      }
    }
  }

  const audited = auditRunningBalances(parsedRows, openingBalance, undefined, {
    reverseOrder: options.reverseOrder ?? 'auto',
  })

  return {
    fileName,
    pageCount: rawPages.length,
    openingBalance,
    detectedColumns: {
      hasSeparateDebitCredit: detected.hasSeparateDebitCredit,
      headerFound: detected.headerFound,
      suggestedSplits: safeDetectedSplits,
    },
    detectedReverseOrder: audited.resolvedReverseOrder,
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
