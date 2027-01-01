/**
 * Pure-browser Excel (.xlsx) & CSV / TSV spreadsheet parser, merger, and OOXML XLSX writer.
 * Zero external dependencies — supports multi-sheet workbooks, sharedStrings, inlineStr,
 * booleans, numbers, Excel serial date detection, auto-fit columns, and CSV/XLSX output.
 */

import {
  OFFICE_ACCENT_COLORS,
  escapeXml,
  isOle2Magic,
  isZipMagic,
  makeUid,
  parseXml,
  resolveOoxmlTarget,
  stripOfficeExt,
} from './officeShared'
import { ZipArchive } from './zipCodec'

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const CSV_MIME = 'text/csv;charset=utf-8'

type ExcelErrorCode = 'LEGACY_XLS' | 'INVALID_SPREADSHEET' | 'EMPTY_SPREADSHEET'
export type ExcelMergeMode = 'separate' | 'rows' | 'columns'
export type ExcelOutputFormat = 'xlsx' | 'csv'

export class ExcelEngineError extends Error {
  readonly code: ExcelErrorCode
  constructor(code: ExcelErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

type CellValue = string | number | boolean | Date | null

interface ParsedSheet {
  name: string
  rows: CellValue[][]
  rowCount: number
  colCount: number
  headers: string[]
}

export interface ParsedSpreadsheetFile {
  id: string
  name: string
  size: number
  format: 'xlsx' | 'csv' | 'tsv'
  color: string
  sheets: ParsedSheet[]
  selectedSheets: string[]
}

/** Convert Excel column letters (e.g. "A", "AA", "XFD") to 0-based index. */
function colLettersToIndex(letters: string): number {
  let idx = 0
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64)
  }
  return Math.max(0, idx - 1)
}

/** Convert 0-based column index to Excel column letters (0 -> "A", 26 -> "AA"). */
function indexToColLetters(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

const BUILTIN_DATE_FMT_IDS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51,
  52, 53, 54, 55, 56, 57, 58,
])

function isCustomDateFormatCode(code: string): boolean {
  const cleaned = code
    .replace(/"[^"]*"/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\\./g, '')
  return /[ymdhis]/i.test(cleaned) && !/[#0?]/.test(cleaned)
}

function excelSerialToDate(serial: number, use1904: boolean): Date | null {
  if (!Number.isFinite(serial)) return null
  // Excel 1900 epoch has the famous Lotus 1-2-3 leap-year bug (1900-02-29 = serial 60)
  const epochMs = use1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  const adjusted = !use1904 && serial > 0 && serial < 60 ? serial + 1 : serial
  const ms = Math.round(epochMs + adjusted * 86400000)
  const d = new Date(ms)
  return Number.isNaN(d.getTime()) ? null : d
}

function dateToExcelSerial(date: Date): number {
  const epochMs = Date.UTC(1899, 11, 30)
  return (date.getTime() - epochMs) / 86400000
}

function parseDateStyleIndices(stylesXml: string | null): Set<number> {
  const dateStyleIndexes = new Set<number>()
  if (!stylesXml) return dateStyleIndexes
  try {
    const doc = parseXml(stylesXml)
    const customDateFmtIds = new Set<number>()
    for (const nf of Array.from(doc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'numFmt',
    )) {
      const id = Number.parseInt(nf.getAttribute('numFmtId') ?? '', 10)
      const code = nf.getAttribute('formatCode') ?? ''
      if (Number.isFinite(id) && isCustomDateFormatCode(code)) {
        customDateFmtIds.add(id)
      }
    }

    const cellXfs = Array.from(doc.getElementsByTagName('*')).find(
      (el) => el.localName === 'cellXfs',
    )
    if (!cellXfs) return dateStyleIndexes
    let xfIdx = 0
    for (const child of Array.from(cellXfs.childNodes)) {
      if (child.nodeType !== 1 || (child as Element).localName !== 'xf') continue
      const xf = child as Element
      const numFmtId = Number.parseInt(xf.getAttribute('numFmtId') ?? '-1', 10)
      if (BUILTIN_DATE_FMT_IDS.has(numFmtId) || customDateFmtIds.has(numFmtId)) {
        dateStyleIndexes.add(xfIdx)
      }
      xfIdx++
    }
  } catch {
    // Non-fatal; treat numeric cells as numbers
  }
  return dateStyleIndexes
}

function parseSharedStrings(ssXml: string | null): string[] {
  if (!ssXml) return []
  try {
    const doc = parseXml(ssXml)
    const out: string[] = []
    for (const si of Array.from(doc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'si',
    )) {
      const texts = Array.from(si.getElementsByTagName('*'))
        .filter((el) => el.localName === 't')
        .map((el) => el.textContent ?? '')
      out.push(texts.join(''))
    }
    return out
  } catch {
    return []
  }
}

function sanitizeCellValue(val: CellValue): CellValue {
  if (val === null || val === undefined) return null
  if (typeof val === 'number') return Number.isFinite(val) ? val : null
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val
  if (typeof val === 'string') {
    return val.length > 32767 ? val.slice(0, 32767) : val
  }
  return val
}

function buildParsedSheet(name: string, rawRows: CellValue[][]): ParsedSheet {
  const rows: CellValue[][] = []
  let maxCols = 0
  for (const row of rawRows) {
    let lastNonEmpty = -1
    const cleanRow: CellValue[] = new Array(row.length)
    for (let c = 0; c < row.length; c++) {
      const v = sanitizeCellValue(row[c])
      cleanRow[c] = v
      if (v !== null && v !== '') lastNonEmpty = c
    }
    if (lastNonEmpty >= 0) {
      const trimmed = cleanRow.slice(0, lastNonEmpty + 1)
      rows.push(trimmed)
      if (trimmed.length > maxCols) maxCols = trimmed.length
    }
  }
  const headers = (rows[0] ?? []).slice(0, 12).map((v) => formatCellDisplay(v))
  return {
    name,
    rows,
    rowCount: rows.length,
    colCount: maxCols,
    headers,
  }
}

function parseWorksheetXml(
  wsXml: string,
  sharedStrings: readonly string[],
  dateStyleIndexes: ReadonlySet<number>,
  use1904: boolean,
): CellValue[][] {
  const doc = parseXml(wsXml)
  const sheetData = Array.from(doc.getElementsByTagName('*')).find(
    (el) => el.localName === 'sheetData',
  )
  if (!sheetData) return []

  const rowMap = new Map<number, CellValue[]>()
  let maxRowIdx = -1
  let implicitRowIdx = 0

  for (const rNode of Array.from(sheetData.childNodes)) {
    if (rNode.nodeType !== 1 || (rNode as Element).localName !== 'row') continue
    const rEl = rNode as Element
    const rAttr = Number.parseInt(rEl.getAttribute('r') ?? '', 10)
    const rowIdx = Number.isFinite(rAttr) && rAttr > 0 ? rAttr - 1 : implicitRowIdx
    implicitRowIdx = rowIdx + 1

    const rowArr: CellValue[] = rowMap.get(rowIdx) ?? []
    let implicitColIdx = 0

    for (const cNode of Array.from(rEl.childNodes)) {
      if (cNode.nodeType !== 1 || (cNode as Element).localName !== 'c') continue
      const cEl = cNode as Element
      const ref = cEl.getAttribute('r') ?? ''
      const colMatch = ref.match(/^([A-Z]+)/i)
      const colIdx = colMatch ? colLettersToIndex(colMatch[1].toUpperCase()) : implicitColIdx
      implicitColIdx = colIdx + 1

      // Guard extreme sparse columns
      if (colIdx > 16383) continue

      const cellType = cEl.getAttribute('t') ?? 'n'
      const styleIdx = Number.parseInt(cEl.getAttribute('s') ?? '-1', 10)

      let value: CellValue = null
      if (cellType === 'inlineStr') {
        const texts = Array.from(cEl.getElementsByTagName('*'))
          .filter((el) => el.localName === 't')
          .map((el) => el.textContent ?? '')
        value = texts.join('')
      } else {
        const vEl = Array.from(cEl.childNodes).find(
          (n) => n.nodeType === 1 && (n as Element).localName === 'v',
        ) as Element | undefined
        const raw = vEl?.textContent ?? null
        if (raw !== null) {
          if (cellType === 's') {
            const idx = Number.parseInt(raw, 10)
            value = Number.isFinite(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : ''
          } else if (cellType === 'b') {
            value = raw === '1' || raw.toLowerCase() === 'true'
          } else if (cellType === 'str' || cellType === 'e') {
            value = raw
          } else if (cellType === 'd') {
            const parsed = new Date(raw)
            value = Number.isNaN(parsed.getTime()) ? raw : parsed
          } else {
            const num = Number(raw)
            if (Number.isFinite(num)) {
              value = dateStyleIndexes.has(styleIdx)
                ? (excelSerialToDate(num, use1904) ?? num)
                : num
            } else {
              value = raw
            }
          }
        }
      }

      while (rowArr.length < colIdx) rowArr.push(null)
      rowArr[colIdx] = value
    }

    if (rowArr.length > 0) {
      rowMap.set(rowIdx, rowArr)
      if (rowIdx > maxRowIdx) maxRowIdx = rowIdx
    }
  }

  if (maxRowIdx < 0) return []
  const out: CellValue[][] = []
  // Keep compact dense array (preserve intentional gaps up to a reasonable cap)
  const cap = Math.min(maxRowIdx + 1, 200000)
  for (let r = 0; r < cap; r++) {
    const existing = rowMap.get(r)
    if (existing) out.push(existing)
  }
  return out
}

function detectDelimiter(sample: string, isTsv: boolean): string {
  if (isTsv) return '\t'
  const firstLine = sample.split(/\r?\n/)[0] ?? ''
  const counts: Array<[string, number]> = [
    [',', (firstLine.match(/,/g) ?? []).length],
    [';', (firstLine.match(/;/g) ?? []).length],
    ['\t', (firstLine.match(/\t/g) ?? []).length],
  ]
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? counts[0][0] : ','
}

function parseDelimitedText(text: string, delimiter: string): CellValue[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const rows: CellValue[][] = []
  let row: CellValue[] = []
  let field = ''
  let inQuotes = false

  const pushField = (wasQuoted: boolean) => {
    if (wasQuoted || field === '') {
      row.push(field === '' ? null : field)
    } else {
      const trimmed = field.trim()
      if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed) && !/^0\d+/.test(trimmed)) {
        const num = Number(trimmed)
        row.push(Number.isFinite(num) ? num : field)
      } else if (trimmed.toLowerCase() === 'true') {
        row.push(true)
      } else if (trimmed.toLowerCase() === 'false') {
        row.push(false)
      } else {
        row.push(field)
      }
    }
    field = ''
  }

  let fieldWasQuoted = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"' && field.length === 0) {
      inQuotes = true
      fieldWasQuoted = true
    } else if (ch === delimiter) {
      pushField(fieldWasQuoted)
      fieldWasQuoted = false
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      pushField(fieldWasQuoted)
      fieldWasQuoted = false
      rows.push(row)
      row = []
    } else {
      field += ch
    }
  }
  if (field.length > 0 || row.length > 0 || fieldWasQuoted) {
    pushField(fieldWasQuoted)
    rows.push(row)
  }

  return rows
}

export async function parseSpreadsheetFile(
  name: string,
  buffer: ArrayBuffer,
  colorIndex: number,
): Promise<ParsedSpreadsheetFile> {
  const lower = name.toLowerCase()
  const head = new Uint8Array(buffer.slice(0, 8))
  const color = OFFICE_ACCENT_COLORS[colorIndex % OFFICE_ACCENT_COLORS.length]

  if (isOle2Magic(head)) {
    throw new ExcelEngineError(
      'LEGACY_XLS',
      `"${name}" is a legacy binary .xls workbook. Save it as .xlsx or .csv first.`,
    )
  }

  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || (!isZipMagic(head) && !lower.endsWith('.xlsx'))) {
    const text = new TextDecoder('utf-8').decode(new Uint8Array(buffer))
    const isTsv = lower.endsWith('.tsv')
    const delim = detectDelimiter(text, isTsv)
    const rawRows = parseDelimitedText(text, delim)
    const sheet = buildParsedSheet(stripOfficeExt(name), rawRows)
    if (sheet.rowCount === 0) {
      throw new ExcelEngineError('EMPTY_SPREADSHEET', `"${name}" contains no readable rows.`)
    }
    return {
      id: makeUid('xls'),
      name,
      size: buffer.byteLength,
      format: isTsv ? 'tsv' : 'csv',
      color,
      sheets: [sheet],
      selectedSheets: [sheet.name],
    }
  }

  // Parse OOXML .xlsx
  let archive: ZipArchive
  try {
    archive = await ZipArchive.fromBuffer(buffer)
  } catch {
    throw new ExcelEngineError('INVALID_SPREADSHEET', `"${name}" could not be unpacked as a .xlsx workbook.`)
  }

  const wbXml = archive.getText('xl/workbook.xml')
  const relsXml = archive.getText('xl/_rels/workbook.xml.rels')
  if (!wbXml || !relsXml) {
    throw new ExcelEngineError('INVALID_SPREADSHEET', `"${name}" is missing Excel workbook parts.`)
  }

  const wbDoc = parseXml(wbXml)
  const relsDoc = parseXml(relsXml)

  const wbPr = Array.from(wbDoc.getElementsByTagName('*')).find((el) => el.localName === 'workbookPr')
  const use1904 = wbPr?.getAttribute('date1904') === '1' || wbPr?.getAttribute('date1904') === 'true'

  const relMap = new Map<string, string>()
  for (const rel of Array.from(relsDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'Relationship',
  )) {
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    if (id && target) {
      relMap.set(id, resolveOoxmlTarget('xl', target))
    }
  }

  const sharedStrings = parseSharedStrings(archive.getText('xl/sharedStrings.xml'))
  const dateStyleIndexes = parseDateStyleIndices(archive.getText('xl/styles.xml'))

  const sheets: ParsedSheet[] = []
  for (const sEl of Array.from(wbDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'sheet',
  )) {
    const sheetName = sEl.getAttribute('name') ?? `Sheet${sheets.length + 1}`
    let rId: string | null = null
    for (let i = 0; i < sEl.attributes.length; i++) {
      const a = sEl.attributes[i]
      if (a.name === 'r:id' || a.localName === 'id') {
        rId = a.value
        break
      }
    }
    const target = rId ? relMap.get(rId) : null
    if (!target) continue
    const wsXml = archive.getText(target)
    if (!wsXml) continue
    const rawRows = parseWorksheetXml(wsXml, sharedStrings, dateStyleIndexes, use1904)
    sheets.push(buildParsedSheet(sheetName, rawRows))
  }

  if (sheets.length === 0) {
    throw new ExcelEngineError('EMPTY_SPREADSHEET', `"${name}" contains no readable worksheets.`)
  }

  return {
    id: makeUid('xls'),
    name,
    size: buffer.byteLength,
    format: 'xlsx',
    color,
    sheets,
    selectedSheets: sheets.map((s) => s.name),
  }
}

function formatCellDisplay(val: CellValue): string {
  if (val === null || val === undefined) return ''
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return ''
    const y = val.getUTCFullYear()
    const m = String(val.getUTCMonth() + 1).padStart(2, '0')
    const d = String(val.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  return String(val)
}

function getUniqueSheetName(rawName: string, usedLower: Set<string>): string {
  let clean = rawName
    .replace(/[:\\/?*[\]]/g, '_')
    .replace(/^'+|'+$/g, '')
    .trim()
  if (!clean) clean = 'Sheet'
  if (clean.length > 31) clean = clean.slice(0, 31).replace(/'+$/g, '').trim() || 'Sheet'

  let candidate = clean
  let counter = 2
  while (usedLower.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`
    const maxBase = Math.max(1, 31 - suffix.length)
    candidate = `${clean.slice(0, maxBase).replace(/'+$/g, '').trim() || 'S'}${suffix}`
    counter++
  }
  usedLower.add(candidate.toLowerCase())
  return candidate
}

function rowsLookLikeSameHeader(headerA: readonly CellValue[], headerB: readonly CellValue[]): boolean {
  if (headerA.length === 0 || headerA.length !== headerB.length) return false
  for (let i = 0; i < headerA.length; i++) {
    const a = formatCellDisplay(headerA[i]).trim().toLowerCase()
    const b = formatCellDisplay(headerB[i]).trim().toLowerCase()
    if (a !== b) return false
  }
  return true
}

function sanitizeXmlControlChars(text: string): string {
  // Strip XML 1.0 illegal control characters (0x00–0x08, 0x0B, 0x0C, 0x0E–0x1F)
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
}

interface OutputWorksheetSpec {
  name: string
  rows: CellValue[][]
}

async function buildXlsxArchive(
  sheets: readonly OutputWorksheetSpec[],
  options: { boldHeader: boolean; freezeHeader: boolean },
): Promise<ZipArchive> {
  const zip = new ZipArchive()
  const safeSheets: OutputWorksheetSpec[] =
    sheets.length > 0 ? [...sheets] : [{ name: 'Sheet1', rows: [['']] }]

  // Shared string table for compact, Excel-native string encoding
  const sstMap = new Map<string, number>()
  const sstList: string[] = []
  const internString = (str: string): number => {
    const clean = sanitizeXmlControlChars(str.length > 32767 ? str.slice(0, 32767) : str)
    const existing = sstMap.get(clean)
    if (existing !== undefined) return existing
    const idx = sstList.length
    sstMap.set(clean, idx)
    sstList.push(clean)
    return idx
  }

  const sheetOverrides: string[] = []
  const wbSheetsXml: string[] = []
  const wbRelsXml: string[] = []

  safeSheets.forEach((sheet, idx) => {
    const num = idx + 1
    const rId = `rId${num + 2}`
    sheetOverrides.push(
      `<Override PartName="/xl/worksheets/sheet${num}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    wbSheetsXml.push(`<sheet name="${escapeXml(sheet.name)}" sheetId="${num}" r:id="${rId}"/>`)
    wbRelsXml.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${num}.xml"/>`,
    )

    // Auto-fit column widths (sampled up to 250 rows, capped at 120 columns)
    const colWidths: number[] = []
    const sampleRows = Math.min(sheet.rows.length, 250)
    for (let r = 0; r < sampleRows; r++) {
      const row = sheet.rows[r]
      const limit = Math.min(row.length, 120)
      for (let c = 0; c < limit; c++) {
        const display = formatCellDisplay(row[c])
        // Count CJK characters as double-width
        let w = 0
        for (let chIdx = 0; chIdx < display.length; chIdx++) {
          w += display.charCodeAt(chIdx) > 255 ? 2 : 1
        }
        colWidths[c] = Math.min(46, Math.max(colWidths[c] ?? 10, w + 3))
      }
    }

    const colsXml =
      colWidths.length > 0
        ? `<cols>${colWidths
            .map(
              (w, c) =>
                `<col min="${c + 1}" max="${c + 1}" width="${w.toFixed(1)}" customWidth="1"/>`,
            )
            .join('')}</cols>`
        : ''

    const sheetViewsXml = options.freezeHeader
      ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`

    const rowChunks: string[] = []
    for (let r = 0; r < sheet.rows.length; r++) {
      const row = sheet.rows[r]
      const rowNum = r + 1
      const isHeader = options.boldHeader && r === 0
      const cellChunks: string[] = []

      for (let c = 0; c < row.length; c++) {
        const val = row[c]
        if (val === null || val === undefined || val === '') continue
        const ref = `${indexToColLetters(c)}${rowNum}`
        if (typeof val === 'number' && Number.isFinite(val)) {
          cellChunks.push(isHeader ? `<c r="${ref}" s="1"><v>${val}</v></c>` : `<c r="${ref}"><v>${val}</v></c>`)
        } else if (typeof val === 'boolean') {
          cellChunks.push(
            isHeader
              ? `<c r="${ref}" t="b" s="1"><v>${val ? 1 : 0}</v></c>`
              : `<c r="${ref}" t="b"><v>${val ? 1 : 0}</v></c>`,
          )
        } else if (val instanceof Date && !Number.isNaN(val.getTime())) {
          const serial = dateToExcelSerial(val)
          cellChunks.push(`<c r="${ref}" s="2"><v>${serial}</v></c>`)
        } else {
          const sIdx = internString(String(val))
          cellChunks.push(
            isHeader
              ? `<c r="${ref}" t="s" s="1"><v>${sIdx}</v></c>`
              : `<c r="${ref}" t="s"><v>${sIdx}</v></c>`,
          )
        }
      }

      if (cellChunks.length > 0) {
        rowChunks.push(`<row r="${rowNum}">${cellChunks.join('')}</row>`)
      }
    }

    zip.setText(
      `xl/worksheets/sheet${num}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sheetViewsXml}
  ${colsXml}
  <sheetData>${rowChunks.join('')}</sheetData>
</worksheet>`,
    )
  })

  // Shared strings XML
  const sstItems = sstList
    .map((s) => `<si><t xml:space="preserve">${escapeXml(s)}</t></si>`)
    .join('')
  zip.setText(
    'xl/sharedStrings.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sstList.length}" uniqueCount="${sstList.length}">${sstItems}</sst>`,
  )

  // Styles XML: s=0 default, s=1 bold header with subtle fill, s=2 yyyy-mm-dd date
  zip.setText(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`,
  )

  zip.setText(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${wbSheetsXml.join('')}</sheets>
</workbook>`,
  )

  zip.setText(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
  ${wbRelsXml.join('')}
</Relationships>`,
  )

  zip.setText(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  )

  zip.setText(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  ${sheetOverrides.join('')}
</Types>`,
  )

  return zip
}

function serializeCsvBlob(rows: readonly CellValue[][]): Blob {
  const escapeCsvCell = (val: CellValue): string => {
    const str = formatCellDisplay(val)
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const body = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
  // UTF-8 BOM so Microsoft Excel opens CJK CSV files without mojibake
  return new Blob(['\uFEFF', body], { type: CSV_MIME })
}

interface ExcelMergeOptions {
  mode: ExcelMergeMode
  outputFormat: ExcelOutputFormat
  skipDuplicateHeaders: boolean
  addSourceColumn: boolean
  prefixSheetWithFileName: boolean
  boldHeader: boolean
  freezeHeader: boolean
  sourceColumnHeader?: string
}

interface ExcelMergeResult {
  blob: Blob
  sheetCount: number
  rowCount: number
  colCount: number
  actualFormat: ExcelOutputFormat
}

export async function mergeSpreadsheets(
  files: readonly ParsedSpreadsheetFile[],
  options: ExcelMergeOptions,
): Promise<ExcelMergeResult> {
  const activeEntries: Array<{ file: ParsedSpreadsheetFile; sheet: ParsedSheet }> = []
  for (const f of files) {
    const selectedSet = new Set(f.selectedSheets)
    for (const sheet of f.sheets) {
      if (selectedSet.has(sheet.name)) {
        activeEntries.push({ file: f, sheet })
      }
    }
  }

  if (activeEntries.length === 0) {
    throw new ExcelEngineError('EMPTY_SPREADSHEET', 'No worksheets selected to merge.')
  }

  let outputSheets: OutputWorksheetSpec[] = []

  if (options.mode === 'separate') {
    const usedNames = new Set<string>()
    for (const { file, sheet } of activeEntries) {
      const basePrefix = stripOfficeExt(file.name)
      const desired = options.prefixSheetWithFileName
        ? `${basePrefix}_${sheet.name}`
        : file.sheets.length === 1 && files.length > 1 && /^sheet1$/i.test(sheet.name)
          ? basePrefix
          : sheet.name
      outputSheets.push({
        name: getUniqueSheetName(desired, usedNames),
        rows: sheet.rows,
      })
    }
  } else if (options.mode === 'rows') {
    const stacked: CellValue[][] = []
    let referenceHeader: CellValue[] | null = null
    const srcHeaderLabel = options.sourceColumnHeader?.trim() || 'Source'

    for (const { file, sheet } of activeEntries) {
      if (sheet.rows.length === 0) continue
      const sourceTag =
        file.sheets.length > 1 ? `${stripOfficeExt(file.name)} / ${sheet.name}` : file.name

      let startIdx = 0
      if (!referenceHeader) {
        referenceHeader = sheet.rows[0]
        if (options.addSourceColumn) {
          stacked.push([srcHeaderLabel, ...sheet.rows[0]])
          startIdx = 1
        }
      } else if (
        options.skipDuplicateHeaders &&
        rowsLookLikeSameHeader(referenceHeader, sheet.rows[0])
      ) {
        startIdx = 1
      }

      for (let r = startIdx; r < sheet.rows.length; r++) {
        stacked.push(options.addSourceColumn ? [sourceTag, ...sheet.rows[r]] : sheet.rows[r])
      }
    }

    outputSheets = [{ name: 'Merged Rows', rows: stacked.length > 0 ? stacked : [['']] }]
  } else {
    // Side-by-side columns
    const grids = activeEntries.map(({ sheet }) => ({
      rows: sheet.rows,
      maxCols: Math.max(1, sheet.colCount),
    }))
    const maxRows = grids.reduce((acc, g) => Math.max(acc, g.rows.length), 0)
    const combined: CellValue[][] = []
    for (let r = 0; r < maxRows; r++) {
      const outRow: CellValue[] = []
      for (const grid of grids) {
        const srcRow = grid.rows[r] ?? []
        for (let c = 0; c < grid.maxCols; c++) {
          outRow.push(srcRow[c] !== undefined ? srcRow[c] : null)
        }
      }
      combined.push(outRow)
    }
    outputSheets = [{ name: 'Merged Columns', rows: combined.length > 0 ? combined : [['']] }]
  }

  const totalRows = outputSheets.reduce((sum, s) => sum + s.rows.length, 0)
  const maxCols = outputSheets.reduce(
    (max, s) => Math.max(max, s.rows.reduce((rm, r) => Math.max(rm, r.length), 0)),
    0,
  )

  const actualFormat: ExcelOutputFormat =
    options.outputFormat === 'csv' && options.mode !== 'separate' ? 'csv' : 'xlsx'

  if (actualFormat === 'csv') {
    return {
      blob: serializeCsvBlob(outputSheets[0].rows),
      sheetCount: 1,
      rowCount: totalRows,
      colCount: maxCols,
      actualFormat: 'csv',
    }
  }

  const archive = await buildXlsxArchive(outputSheets, {
    boldHeader: options.boldHeader,
    freezeHeader: options.freezeHeader,
  })
  const blob = await archive.toBlob(XLSX_MIME)
  return {
    blob,
    sheetCount: outputSheets.length,
    rowCount: totalRows,
    colCount: maxCols,
    actualFormat: 'xlsx',
  }
}

export async function buildSampleWorkbooks(): Promise<Array<{ name: string; buffer: ArrayBuffer }>> {
  const [wbA, wbB] = await Promise.all([
    buildXlsxArchive(
      [
        {
          name: 'Q1 Sales',
          rows: [
            ['Region', 'Product', 'Units', 'Revenue', 'Closed'],
            ['North America', 'Pro Suite', 142, 28400, true],
            ['Europe', 'Pro Suite', 98, 19600, true],
            ['APAC', 'Starter Pack', 215, 15050, true],
          ],
        },
        {
          name: 'Q1 Notes',
          rows: [
            ['Metric', 'Value'],
            ['Quarter', 'Q1 2027'],
            ['Currency', 'USD'],
          ],
        },
      ],
      { boldHeader: true, freezeHeader: true },
    ),
    buildXlsxArchive(
      [
        {
          name: 'Q2 Sales',
          rows: [
            ['Region', 'Product', 'Units', 'Revenue', 'Closed'],
            ['North America', 'Pro Suite', 168, 33600, true],
            ['Europe', 'Enterprise', 54, 27000, true],
            ['APAC', 'Pro Suite', 130, 26000, false],
          ],
        },
      ],
      { boldHeader: true, freezeHeader: true },
    ),
  ])

  const [bufferA, bufferB] = await Promise.all([wbA.toArrayBuffer(), wbB.toArrayBuffer()])
  return [
    { name: '01-q1-regional-sales.xlsx', buffer: bufferA },
    { name: '02-q2-regional-sales.xlsx', buffer: bufferB },
  ]
}
