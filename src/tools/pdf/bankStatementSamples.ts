interface SampleTx {
  date: string
  descLines: string[]
  debit?: string
  credit?: string
  balance: string
}

interface SampleStatementSpec {
  bankName: string
  subtitle: string
  openingLabel: string
  openingBalance: string
  closingLabel: string
  closingBalance: string
  pages: SampleTx[][]
}

const COL_X = {
  date: 44,
  desc: 118,
  debitRight: 410,
  creditRight: 486,
  balRight: 564,
} as const

async function buildSampleStatementPdf(spec: SampleStatementSpec): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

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

  const drawHeader = (
    page: ReturnType<typeof doc.addPage>,
    pageNum: number,
    totalPages: number,
  ) => {
    const { width, height } = page.getSize()
    page.drawText(spec.bankName, {
      x: 44,
      y: height - 48,
      size: 14,
      font: bold,
      color: rgb(0.08, 0.18, 0.36),
    })
    page.drawText(spec.subtitle, {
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

    const hy = height - 106
    page.drawRectangle({
      x: 40,
      y: hy - 6,
      width: width - 80,
      height: 22,
      color: rgb(0.93, 0.95, 0.98),
    })
    page.drawText('Date', {
      x: COL_X.date,
      y: hy,
      size: 9.5,
      font: bold,
      color: rgb(0.1, 0.14, 0.2),
    })
    page.drawText('Description', {
      x: COL_X.desc,
      y: hy,
      size: 9.5,
      font: bold,
      color: rgb(0.1, 0.14, 0.2),
    })
    drawRight(page, 'Debit', COL_X.debitRight, hy, 9.5, true)
    drawRight(page, 'Credit', COL_X.creditRight, hy, 9.5, true)
    drawRight(page, 'Balance', COL_X.balRight, hy, 9.5, true)
    return hy - 26
  }

  const totalPages = spec.pages.length
  spec.pages.forEach((txs, pageIdx) => {
    const page = doc.addPage([612, 792])
    let y = drawHeader(page, pageIdx + 1, totalPages)

    if (pageIdx === 0) {
      page.drawText(spec.openingLabel, {
        x: COL_X.desc,
        y,
        size: 9.5,
        font: bold,
        color: rgb(0.2, 0.25, 0.3),
      })
      drawRight(page, spec.openingBalance, COL_X.balRight, y, 9.5, true)
      y -= 24
    }

    for (const tx of txs) {
      page.drawText(tx.date, {
        x: COL_X.date,
        y,
        size: 9.5,
        font,
        color: rgb(0.15, 0.15, 0.18),
      })
      page.drawText(tx.descLines[0] ?? '', {
        x: COL_X.desc,
        y,
        size: 9.5,
        font,
        color: rgb(0.12, 0.14, 0.18),
      })
      if (tx.debit) drawRight(page, tx.debit, COL_X.debitRight, y)
      if (tx.credit) drawRight(page, tx.credit, COL_X.creditRight, y)
      drawRight(page, tx.balance, COL_X.balRight, y)
      y -= 14
      for (let k = 1; k < tx.descLines.length; k++) {
        page.drawText(tx.descLines[k], {
          x: COL_X.desc,
          y,
          size: 8.5,
          font,
          color: rgb(0.4, 0.42, 0.48),
        })
        y -= 13
      }
      y -= 8
    }

    if (pageIdx === totalPages - 1) {
      page.drawLine({
        start: { x: 40, y: y - 4 },
        end: { x: 572, y: y - 4 },
        thickness: 1,
        color: rgb(0.75, 0.78, 0.84),
      })
      page.drawText(spec.closingLabel, {
        x: COL_X.desc,
        y: y - 22,
        size: 9.5,
        font: bold,
        color: rgb(0.12, 0.14, 0.18),
      })
      drawRight(page, spec.closingBalance, COL_X.balRight, y - 22, 9.5, true)
    }
  })

  return doc.save()
}

/**
 * Generates a realistic 2-page Checking Account Bank Statement PDF in-memory via pdf-lib
 * with wrapped multi-line descriptions, debits, credits, and running balances.
 */
export async function generateSampleBankStatementPdf(): Promise<Uint8Array> {
  return buildSampleStatementPdf({
    bankName: 'NORTHWIND FIRST NATIONAL BANK',
    subtitle: 'Business Checking Statement · Account •••• 4829 · Dec 01 – Dec 21, 2026',
    openingLabel: 'Opening Balance as of 2026-12-01',
    openingBalance: '12,450.50',
    closingLabel: 'Closing Balance as of 2026-12-21',
    closingBalance: '17,716.35',
    pages: [
      [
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
      ],
      [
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
      ],
    ],
  })
}

/**
 * Generates a realistic 1-page Jan 2027 continuation statement (Opening Balance 17,716.35)
 * for demonstrating & testing seamless multi-month PDF appending with running balance continuity.
 */
export async function generateSampleNextMonthPdf(): Promise<Uint8Array> {
  return buildSampleStatementPdf({
    bankName: 'NORTHWIND FIRST NATIONAL BANK',
    subtitle: 'Business Checking Statement · Account •••• 4829 · Jan 01 – Jan 15, 2027',
    openingLabel: 'Opening Balance as of 2027-01-01',
    openingBalance: '17,716.35',
    closingLabel: 'Closing Balance as of 2027-01-15',
    closingBalance: '22,072.16',
    pages: [
      [
        {
          date: '2027-01-03',
          descLines: ['VERCEL PRO HOSTING', 'Production Edge Bandwidth'],
          debit: '120.00',
          balance: '17,596.35',
        },
        {
          date: '2027-01-06',
          descLines: ['CLIENT WIRE · LINEAR STUDIO LLC', 'Q1 Engineering Sprint Deposit'],
          credit: '4,800.00',
          balance: '22,396.35',
        },
        {
          date: '2027-01-09',
          descLines: ['AU CHEVAL CORTLANDT ALLEY', 'Team Offsite Dinner'],
          debit: '109.39',
          balance: '22,286.96',
        },
        {
          date: '2027-01-12',
          descLines: ['AWS CLOUD SERVICES US-WEST-2'],
          debit: '214.80',
          balance: '22,072.16',
        },
      ],
    ],
  })
}
