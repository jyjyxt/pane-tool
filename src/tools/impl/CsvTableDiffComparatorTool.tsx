import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Columns3,
  Download,
  EyeOff,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Filter,
  KeyRound,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/* ============================================================================
   TYPES
   ============================================================================ */

type FormatOverride = 'auto' | 'csv' | 'tsv' | 'semicolon' | 'pipe' | 'json'
type DetectedFormat = 'csv' | 'tsv' | 'semicolon' | 'pipe' | 'json' | 'empty'
type KeyMode = 'key' | 'index'
type DuplicateStrategy = 'pair-order' | 'keep-first' | 'keep-last'
type RowStatus = 'added' | 'removed' | 'modified' | 'same'
type FilterMode = 'all' | 'changes' | 'modified' | 'added' | 'removed' | 'same'
type ColumnViewMode = 'all' | 'changed'
type ExportFormat = 'markdown' | 'csv' | 'json'
type PresetId = 'quick-verify' | 'inventory' | 'payroll' | 'feature-flags'
type ToleranceMode = 'off' | '0' | '0.001' | '0.01' | '0.1' | 'custom'

interface NumericParse {
  value: number
  prefix: string
  suffix: string
  decimals: number
}

interface NumericDelta {
  diff: number
  pct: number | null
  formattedDiff: string
  formattedPct: string | null
  direction: 'up' | 'down' | 'flat'
}

interface ParsedTable {
  format: DetectedFormat
  delimiter: string | null
  columns: string[]
  rows: Record<string, string>[]
  parseError: string | null
}

interface KeySuggestion {
  column: string
  score: number
  leftUniqueRatio: number
  rightUniqueRatio: number
  isUniqueBoth: boolean
}

interface DuplicateKeyInfo {
  key: string
  count: number
  rowIndices: number[]
}

interface CellDiff {
  column: string
  leftValue: string
  rightValue: string
  changed: boolean
  isAddedCol: boolean
  isRemovedCol: boolean
  isIgnored: boolean
  numericDelta: NumericDelta | null
}

interface DiffRow {
  id: string
  status: RowStatus
  baseKey: string
  displayKey: string
  occurrence: number
  isDuplicateOccurrence: boolean
  keyValues: Record<string, string>
  leftRowIndex: number | null
  rightRowIndex: number | null
  reordered: boolean
  cells: Record<string, CellDiff>
  changedColumns: string[]
}

interface DiffSchema {
  leftColumns: string[]
  rightColumns: string[]
  commonColumns: string[]
  addedColumns: string[]
  removedColumns: string[]
  allColumns: string[]
  ignoredColumns: string[]
}

interface DiffStats {
  totalRows: number
  addedRows: number
  removedRows: number
  modifiedRows: number
  unchangedRows: number
  changedCells: number
  reorderedRows: number
}

interface DiffResult {
  schema: DiffSchema
  effectiveKeyMode: KeyMode
  activeKeyColumns: string[]
  duplicateStrategy: DuplicateStrategy
  leftDuplicates: DuplicateKeyInfo[]
  rightDuplicates: DuplicateKeyInfo[]
  skippedLeftDuplicateRows: number
  skippedRightDuplicateRows: number
  suggestedDisambiguatingColumn: string | null
  rows: DiffRow[]
  stats: DiffStats
  columnsWithChanges: string[]
}

interface PresetData {
  id: PresetId
  left: string
  right: string
  recommendedKeys: string[]
  defaultTolerance: ToleranceMode
  defaultDuplicateStrategy?: DuplicateStrategy
}

/* ============================================================================
   PURE PARSERS & DIFF ENGINE (100% deterministic, SSR-safe, zero DOM access)
   ============================================================================ */

const KEY_SEP = '\u001F'
const PREVIEW_CHAR_LIMIT = 40_000
const PAGE_SIZE = 100

const DELIMITER_MAP: Record<Exclude<FormatOverride, 'auto' | 'json'>, string> = {
  csv: ',',
  tsv: '\t',
  semicolon: ';',
  pipe: '|',
}

const FORMAT_FROM_DELIMITER: Record<string, Exclude<DetectedFormat, 'json' | 'empty'>> = {
  ',': 'csv',
  '\t': 'tsv',
  ';': 'semicolon',
  '|': 'pipe',
}

/**
 * Robust RFC 4180 delimited text parser.
 * Handles UTF-8 BOM, CRLF/LF/CR, quoted fields, escaped `""`,
 * embedded delimiters, and embedded newlines inside quoted fields.
 */
function parseDelimitedRows(rawText: string, delimiter: string): string[][] {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ''
  let inQuotes = false
  let i = 0
  const len = text.length

  while (i < len) {
    const ch = text[i]

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && text[i + 1] === '"') {
          currentField += '"'
          i += 2
        } else {
          inQuotes = false
          i += 1
        }
      } else {
        currentField += ch
        i += 1
      }
    } else if (ch === '"' && currentField.length === 0) {
      inQuotes = true
      i += 1
    } else if (ch === delimiter) {
      currentRow.push(currentField)
      currentField = ''
      i += 1
    } else if (ch === '\r') {
      currentRow.push(currentField)
      currentField = ''
      rows.push(currentRow)
      currentRow = []
      if (i + 1 < len && text[i + 1] === '\n') {
        i += 2
      } else {
        i += 1
      }
    } else if (ch === '\n') {
      currentRow.push(currentField)
      currentField = ''
      rows.push(currentRow)
      currentRow = []
      i += 1
    } else {
      currentField += ch
      i += 1
    }
  }

  // Push final field/row if there is trailing content
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField)
    rows.push(currentRow)
  }

  // Filter trailing or stray completely empty lines
  return rows.filter((row) => !(row.length === 1 && row[0].trim() === ''))
}

function detectDelimiter(rawText: string): string {
  const sample = rawText.slice(0, 12_000)
  const candidates = [',', '\t', ';', '|'] as const
  let bestDelim: string = ','
  let bestScore = -1

  for (let cIdx = 0; cIdx < candidates.length; cIdx += 1) {
    const delim = candidates[cIdx]
    const parsed = parseDelimitedRows(sample, delim).slice(0, 25)
    if (parsed.length === 0) continue

    const headerLen = parsed[0].length
    if (headerLen <= 1) {
      const fallbackScore = 0.1 - cIdx * 0.01
      if (fallbackScore > bestScore) {
        bestScore = fallbackScore
        bestDelim = delim
      }
      continue
    }

    const dataRows = parsed.slice(1)
    let consistent = 0
    for (const r of dataRows) {
      if (r.length === headerLen) consistent += 1
    }
    const consistencyRatio = dataRows.length > 0 ? consistent / dataRows.length : 1
    // Favor high consistency and reasonable column count
    const score =
      consistencyRatio * 100 +
      Math.min(headerLen, 20) * 2.5 +
      (dataRows.length > 0 && consistent === dataRows.length ? 20 : 0) -
      cIdx * 0.2

    if (score > bestScore) {
      bestScore = score
      bestDelim = delim
    }
  }

  return bestDelim
}

function canonicalStringify(value: unknown): string {
  if (value === null) return 'null'
  if (value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    return `[${value.map((item) => JSON.stringify(sortKeysDeep(item))).join(', ')}]`
  }
  return JSON.stringify(sortKeysDeep(value))
}

function createNullRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>
}

function getOwnValue<T>(
  record: Record<string, T> | null | undefined,
  key: string,
): T | undefined {
  if (!record) return undefined
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined
}

function sortKeysDeep(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(sortKeysDeep)
  const sorted = createNullRecord<unknown>()
  const keys = Object.keys(value as Record<string, unknown>).sort()
  for (const key of keys) {
    sorted[key] = sortKeysDeep((value as Record<string, unknown>)[key])
  }
  return sorted
}

function flattenObject(
  obj: Record<string, unknown>,
  flattenNested: boolean,
  prefix = '',
  depth = 0,
  out: Record<string, string> = createNullRecord<string>(),
): Record<string, string> {
  for (const [key, val] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (
      flattenNested &&
      depth < 4 &&
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      Object.keys(val as Record<string, unknown>).length > 0
    ) {
      flattenObject(val as Record<string, unknown>, true, fullKey, depth + 1, out)
    } else {
      out[fullKey] = canonicalStringify(val)
    }
  }
  return out
}

function parseJsonDataset(rawText: string, flattenNested: boolean): ParsedTable {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch (err) {
    return {
      format: 'json',
      delimiter: null,
      columns: [],
      rows: [],
      parseError: err instanceof Error ? err.message : 'Invalid JSON syntax',
    }
  }

  let items: unknown[] | null = null
  if (Array.isArray(parsed)) {
    items = parsed
  } else if (parsed && typeof parsed === 'object') {
    const entries = Object.entries(parsed as Record<string, unknown>).filter(([, v]) =>
      Array.isArray(v),
    )
    if (entries.length === 1) {
      items = entries[0][1] as unknown[]
    }
  }

  if (!items) {
    return {
      format: 'json',
      delimiter: null,
      columns: [],
      rows: [],
      parseError: 'Expected a JSON array of objects (e.g. [{"id": 1, ...}])',
    }
  }

  const columns: string[] = []
  const columnSet = new Set<string>()
  const rows: Record<string, string>[] = []

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]
    let flat: Record<string, string>
    if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
      flat = flattenObject(item as Record<string, unknown>, flattenNested)
    } else {
      flat = createNullRecord<string>()
      flat.value = canonicalStringify(item)
    }
    for (const key of Object.keys(flat)) {
      if (!columnSet.has(key)) {
        columnSet.add(key)
        columns.push(key)
      }
    }
    rows.push(flat)
  }

  // Ensure every row has all discovered keys
  const normalizedRows = rows.map((row) => {
    const normalized = createNullRecord<string>()
    for (const col of columns) {
      normalized[col] = getOwnValue(row, col) ?? ''
    }
    return normalized
  })

  return {
    format: 'json',
    delimiter: null,
    columns,
    rows: normalizedRows,
    parseError: null,
  }
}

function parseDataset(
  rawText: string,
  override: FormatOverride,
  flattenNested: boolean,
): ParsedTable {
  const trimmed = rawText.trim()
  if (!trimmed) {
    return { format: 'empty', delimiter: null, columns: [], rows: [], parseError: null }
  }

  const looksLikeJson =
    override === 'json' ||
    (override === 'auto' &&
      ((trimmed.startsWith('[') && trimmed.endsWith(']')) ||
        (trimmed.startsWith('{') && trimmed.endsWith('}'))))

  if (looksLikeJson) {
    const jsonResult = parseJsonDataset(trimmed, flattenNested)
    if (override === 'json' || !jsonResult.parseError) {
      return jsonResult
    }
  }

  const delimiter =
    override === 'auto' ? detectDelimiter(rawText) : DELIMITER_MAP[override]

  const matrix = parseDelimitedRows(rawText, delimiter)
  if (matrix.length === 0) {
    return {
      format: FORMAT_FROM_DELIMITER[delimiter] ?? 'csv',
      delimiter,
      columns: [],
      rows: [],
      parseError: null,
    }
  }

  // Determine maximum column count across all rows
  let maxCols = matrix[0].length
  for (let r = 1; r < matrix.length; r += 1) {
    if (matrix[r].length > maxCols) maxCols = matrix[r].length
  }

  // Build unique column headers
  const headerRaw = matrix[0]
  const columns: string[] = []
  const usedCounts = new Map<string, number>()

  for (let c = 0; c < maxCols; c += 1) {
    const base = (headerRaw[c] ?? '').trim() || `col_${c + 1}`
    const prev = usedCounts.get(base) ?? 0
    usedCounts.set(base, prev + 1)
    columns.push(prev === 0 ? base : `${base} (${prev + 1})`)
  }

  const rows: Record<string, string>[] = []
  for (let r = 1; r < matrix.length; r += 1) {
    const rawRow = matrix[r]
    const record = createNullRecord<string>()
    for (let c = 0; c < columns.length; c += 1) {
      record[columns[c]] = rawRow[c] ?? ''
    }
    rows.push(record)
  }

  return {
    format: FORMAT_FROM_DELIMITER[delimiter] ?? 'csv',
    delimiter,
    columns,
    rows,
    parseError: null,
  }
}

/**
 * Strict finite numeric parser.
 * Rejects ID-like leading zero strings (e.g. "00123") and dates ("2025-01-01").
 * Preserves optional currency prefix ($, €, £, ¥) or trailing % for unit-safe comparisons.
 */
function parseNumericValue(raw: string): NumericParse | null {
  const s = raw.trim()
  if (!s) return null

  let prefix = ''
  let suffix = ''
  let core = s

  // Optional leading sign before currency or currency before sign
  if (/^[+-]?[$€£¥]/.test(core)) {
    const signMatch = core.match(/^([+-]?)([$€£¥])(.*)$/)
    if (signMatch) {
      prefix = signMatch[2]
      core = `${signMatch[1]}${signMatch[3].trim()}`
    }
  }

  if (core.endsWith('%')) {
    suffix = '%'
    core = core.slice(0, -1).trim()
  }

  if (!core) return null

  // Support clean thousands separators (e.g., 1,250.50)
  let unformatted = core
  if (core.includes(',')) {
    if (!/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(core)) {
      return null
    }
    unformatted = core.replaceAll(',', '')
  }

  // Reject ambiguous leading zeros like 007 or 00123, while allowing 0, -0, 0.5, .5
  if (!/^[+-]?(?:0(?:\.\d*)?|[1-9]\d*(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(unformatted)) {
    return null
  }

  const value = Number(unformatted)
  if (!Number.isFinite(value)) return null

  const dotIdx = unformatted.indexOf('.')
  const expIdx = unformatted.search(/[eE]/)
  const decimals =
    dotIdx >= 0 && expIdx < 0 ? unformatted.length - dotIdx - 1 : 0

  return { value, prefix, suffix, decimals }
}

function formatCompactNumber(val: number, maxDecimals = 4): string {
  if (Object.is(val, -0) || Math.abs(val) < 1e-12) return '0'
  const rounded = Number(val.toFixed(maxDecimals))
  if (Math.abs(rounded) >= 1000) {
    return rounded.toLocaleString('en-US', {
      maximumFractionDigits: Math.min(maxDecimals, 2),
    })
  }
  return String(rounded)
}

function computeNumericDelta(leftRaw: string, rightRaw: string): NumericDelta | null {
  const left = parseNumericValue(leftRaw)
  const right = parseNumericValue(rightRaw)
  if (!left || !right) return null
  if (left.prefix !== right.prefix || left.suffix !== right.suffix) return null

  const diff = right.value - left.value
  const direction: NumericDelta['direction'] =
    Math.abs(diff) < 1e-12 ? 'flat' : diff > 0 ? 'up' : 'down'

  const maxDec = Math.min(Math.max(left.decimals, right.decimals, diff % 1 === 0 ? 0 : 2), 4)
  const sign = diff > 0 ? '+' : diff < 0 ? '-' : ''
  const absFormatted = formatCompactNumber(Math.abs(diff), maxDec)
  const formattedDiff = `${sign}${left.prefix}${absFormatted}${left.suffix}`

  let pct: number | null = null
  let formattedPct: string | null = null
  if (Math.abs(left.value) > 1e-12) {
    pct = (diff / Math.abs(left.value)) * 100
    const pctSign = pct > 0 ? '+' : pct < 0 ? '-' : ''
    formattedPct = `${pctSign}${Math.abs(pct).toFixed(1)}%`
  }

  return {
    diff,
    pct,
    formattedDiff,
    formattedPct,
    direction,
  }
}

const EXACT_KEY_NAMES = new Set([
  'id',
  'sku',
  'key',
  'code',
  'email',
  'uuid',
  'guid',
  'slug',
  'flagkey',
  'flag_key',
  'emp_id',
  'employee_id',
  'user_id',
  'product_id',
  'item_id',
  'order_id',
  'account_id',
  'record_id',
])

const NON_KEY_HINTS = new Set([
  'price',
  'cost',
  'salary',
  'amount',
  'total',
  'stock',
  'qty',
  'quantity',
  'count',
  'enabled',
  'active',
  'status',
  'notes',
  'description',
  'tier',
  'region',
  'warehouse',
  'department',
])

function suggestPrimaryKeys(left: ParsedTable, right: ParsedTable): KeySuggestion[] {
  const rightSet = new Set(right.columns)
  const common = left.columns.filter((c) => rightSet.has(c))
  if (common.length === 0) return []

  const suggestions: KeySuggestion[] = common.map((col, idx) => {
    const leftVals = left.rows.map((r) => (getOwnValue(r, col) ?? '').trim())
    const rightVals = right.rows.map((r) => (getOwnValue(r, col) ?? '').trim())

    const leftNonEmpty = leftVals.filter(Boolean)
    const rightNonEmpty = rightVals.filter(Boolean)
    const leftUnique = new Set(leftNonEmpty).size
    const rightUnique = new Set(rightNonEmpty).size

    const leftUniqueRatio = left.rows.length > 0 ? leftUnique / left.rows.length : 1
    const rightUniqueRatio = right.rows.length > 0 ? rightUnique / right.rows.length : 1
    const isUniqueBoth =
      left.rows.length > 0 &&
      right.rows.length > 0 &&
      leftUnique === left.rows.length &&
      rightUnique === right.rows.length

    let score = (leftUniqueRatio + rightUniqueRatio) * 35
    if (isUniqueBoth) score += 35

    const lower = col.toLowerCase().trim()
    if (EXACT_KEY_NAMES.has(lower)) {
      score += 32
    } else if (
      lower.endsWith('_id') ||
      lower.endsWith('_key') ||
      lower.endsWith('_code') ||
      lower.endsWith('_sku') ||
      lower.endsWith('id') ||
      lower.endsWith('key')
    ) {
      score += 18
    } else if (NON_KEY_HINTS.has(lower)) {
      score -= 14
    }

    // Prefer earlier columns slightly as tie-breaker
    score += Math.max(0, 6 - idx * 0.6)

    return {
      column: col,
      score,
      leftUniqueRatio,
      rightUniqueRatio,
      isUniqueBoth,
    }
  })

  return suggestions.sort((a, b) => b.score - a.score)
}

function areValuesEqual(
  leftRaw: string,
  rightRaw: string,
  options: {
    trimWhitespace: boolean
    caseInsensitive: boolean
    numericTolerance: number | null
  },
): boolean {
  let a = options.trimWhitespace ? leftRaw.trim() : leftRaw
  let b = options.trimWhitespace ? rightRaw.trim() : rightRaw

  if (options.caseInsensitive) {
    a = a.toLowerCase()
    b = b.toLowerCase()
  }

  if (a === b) return true

  if (options.numericTolerance !== null) {
    const numA = parseNumericValue(leftRaw)
    const numB = parseNumericValue(rightRaw)
    if (numA && numB && numA.prefix === numB.prefix && numA.suffix === numB.suffix) {
      if (Math.abs(numA.value - numB.value) <= options.numericTolerance + 1e-12) {
        return true
      }
    }
  }

  return false
}

function buildRowKeyParts(
  row: Record<string, string>,
  keyColumns: string[],
  options: { trimWhitespace: boolean; caseInsensitive: boolean },
): { normalizedKey: string; displayKey: string; keyValues: Record<string, string> } {
  const normParts: string[] = []
  const displayParts: string[] = []
  const keyValues = createNullRecord<string>()

  for (const col of keyColumns) {
    const raw = getOwnValue(row, col) ?? ''
    const display = options.trimWhitespace ? raw.trim() : raw
    const norm = options.caseInsensitive ? display.toLowerCase() : display
    normParts.push(norm)
    displayParts.push(display || '∅')
    keyValues[col] = raw
  }

  return {
    normalizedKey: normParts.join(KEY_SEP),
    displayKey: displayParts.join(' · '),
    keyValues,
  }
}

function computeTableDiff(
  left: ParsedTable,
  right: ParsedTable,
  config: {
    keyMode: KeyMode
    keyColumns: string[]
    duplicateStrategy: DuplicateStrategy
    trimWhitespace: boolean
    caseInsensitive: boolean
    numericTolerance: number | null
    ignoredColumns: string[]
  },
): DiffResult {
  const leftColSet = new Set(left.columns)
  const rightColSet = new Set(right.columns)

  const commonColumns = left.columns.filter((c) => rightColSet.has(c))
  const removedColumns = left.columns.filter((c) => !rightColSet.has(c))
  const addedColumns = right.columns.filter((c) => !leftColSet.has(c))
  const allColumns = [...left.columns, ...addedColumns]

  const validKeyColumns = config.keyColumns.filter((c) => commonColumns.includes(c))
  const effectiveKeyMode: KeyMode =
    config.keyMode === 'index' || validKeyColumns.length === 0 ? 'index' : 'key'
  const activeKeyColumns = effectiveKeyMode === 'key' ? validKeyColumns : []
  const activeKeySet = new Set(activeKeyColumns)

  const ignoredSet = new Set(
    config.ignoredColumns.filter((c) => allColumns.includes(c) && !activeKeySet.has(c)),
  )

  const schema: DiffSchema = {
    leftColumns: left.columns,
    rightColumns: right.columns,
    commonColumns,
    addedColumns,
    removedColumns,
    allColumns,
    ignoredColumns: Array.from(ignoredSet),
  }

  const leftDuplicates: DuplicateKeyInfo[] = []
  const rightDuplicates: DuplicateKeyInfo[] = []
  let skippedLeftDuplicateRows = 0
  let skippedRightDuplicateRows = 0
  let suggestedDisambiguatingColumn: string | null = null
  const diffRows: DiffRow[] = []
  const columnsWithChangesSet = new Set<string>()
  let changedCellsTotal = 0
  let reorderedRowsTotal = 0

  const compareOptions = {
    trimWhitespace: config.trimWhitespace,
    caseInsensitive: config.caseInsensitive,
    numericTolerance: config.numericTolerance,
  }

  const buildMatchedRow = (
    id: string,
    baseKey: string,
    displayKey: string,
    occurrence: number,
    isDuplicateOccurrence: boolean,
    keyValues: Record<string, string>,
    leftRow: Record<string, string> | null,
    rightRow: Record<string, string> | null,
    leftRowIndex: number | null,
    rightRowIndex: number | null,
  ): DiffRow => {
    const cells = createNullRecord<CellDiff>()
    const changedColumns: string[] = []

    for (const col of allColumns) {
      const isAddedCol = !leftColSet.has(col)
      const isRemovedCol = !rightColSet.has(col)
      const isIgnored = ignoredSet.has(col)
      const leftVal = getOwnValue(leftRow, col) ?? ''
      const rightVal = getOwnValue(rightRow, col) ?? ''

      let changed = false
      let numericDelta: NumericDelta | null = null

      if (leftRow && rightRow) {
        if (!isAddedCol && !isRemovedCol && !isIgnored) {
          changed = !areValuesEqual(leftVal, rightVal, compareOptions)
          if (changed) {
            numericDelta = computeNumericDelta(leftVal, rightVal)
            changedColumns.push(col)
            columnsWithChangesSet.add(col)
            changedCellsTotal += 1
          }
        } else if (isAddedCol && !isIgnored && rightVal !== '') {
          columnsWithChangesSet.add(col)
        } else if (isRemovedCol && !isIgnored && leftVal !== '') {
          columnsWithChangesSet.add(col)
        }
      } else if (rightRow && !leftRow) {
        if (!isIgnored && rightVal !== '') {
          columnsWithChangesSet.add(col)
        }
      } else if (leftRow && !rightRow) {
        if (!isIgnored && leftVal !== '') {
          columnsWithChangesSet.add(col)
        }
      }

      cells[col] = {
        column: col,
        leftValue: leftVal,
        rightValue: rightVal,
        changed,
        isAddedCol,
        isRemovedCol,
        isIgnored,
        numericDelta,
      }
    }

    let status: RowStatus
    if (!leftRow && rightRow) {
      status = 'added'
    } else if (leftRow && !rightRow) {
      status = 'removed'
    } else if (changedColumns.length > 0) {
      status = 'modified'
    } else {
      status = 'same'
    }

    const reordered =
      leftRowIndex !== null && rightRowIndex !== null && leftRowIndex !== rightRowIndex
    if (reordered) reorderedRowsTotal += 1

    return {
      id,
      status,
      baseKey,
      displayKey,
      occurrence,
      isDuplicateOccurrence,
      keyValues,
      leftRowIndex,
      rightRowIndex,
      reordered,
      cells,
      changedColumns,
    }
  }

  if (effectiveKeyMode === 'index') {
    const maxLen = Math.max(left.rows.length, right.rows.length)
    for (let i = 0; i < maxLen; i += 1) {
      const lRow = i < left.rows.length ? left.rows[i] : null
      const rRow = i < right.rows.length ? right.rows[i] : null
      const rowNum = i + 1
      diffRows.push(
        buildMatchedRow(
          `idx:${rowNum}`,
          String(rowNum),
          `#${rowNum}`,
          1,
          false,
          { _row_index: String(rowNum) },
          lRow,
          rRow,
          lRow ? rowNum : null,
          rRow ? rowNum : null,
        ),
      )
    }
  } else {
    // Index Left & Right with duplicate occurrence metadata & exact row numbers
    interface IndexedEntry {
      compositeId: string
      baseKey: string
      displayKey: string
      occurrence: number
      keyValues: Record<string, string>
      row: Record<string, string>
      rowIndex: number
    }

    const leftMeta = new Map<string, { display: string; rowIndices: number[] }>()
    const rawLeftEntries: IndexedEntry[] = []

    for (let i = 0; i < left.rows.length; i += 1) {
      const row = left.rows[i]
      const { normalizedKey, displayKey, keyValues } = buildRowKeyParts(
        row,
        activeKeyColumns,
        compareOptions,
      )
      let meta = leftMeta.get(normalizedKey)
      if (!meta) {
        meta = { display: displayKey, rowIndices: [] }
        leftMeta.set(normalizedKey, meta)
      }
      const rowIndex = i + 1
      meta.rowIndices.push(rowIndex)
      const occurrence = meta.rowIndices.length
      rawLeftEntries.push({
        compositeId: `${normalizedKey}${KEY_SEP}#${occurrence}`,
        baseKey: normalizedKey,
        displayKey,
        occurrence,
        keyValues,
        row,
        rowIndex,
      })
    }

    const rightMeta = new Map<string, { display: string; rowIndices: number[] }>()
    const rawRightEntries: IndexedEntry[] = []

    for (let i = 0; i < right.rows.length; i += 1) {
      const row = right.rows[i]
      const { normalizedKey, displayKey, keyValues } = buildRowKeyParts(
        row,
        activeKeyColumns,
        compareOptions,
      )
      let meta = rightMeta.get(normalizedKey)
      if (!meta) {
        meta = { display: displayKey, rowIndices: [] }
        rightMeta.set(normalizedKey, meta)
      }
      const rowIndex = i + 1
      meta.rowIndices.push(rowIndex)
      const occurrence = meta.rowIndices.length
      rawRightEntries.push({
        compositeId: `${normalizedKey}${KEY_SEP}#${occurrence}`,
        baseKey: normalizedKey,
        displayKey,
        occurrence,
        keyValues,
        row,
        rowIndex,
      })
    }

    for (const info of leftMeta.values()) {
      if (info.rowIndices.length > 1) {
        leftDuplicates.push({
          key: info.display,
          count: info.rowIndices.length,
          rowIndices: info.rowIndices,
        })
      }
    }
    for (const info of rightMeta.values()) {
      if (info.rowIndices.length > 1) {
        rightDuplicates.push({
          key: info.display,
          count: info.rowIndices.length,
          rowIndices: info.rowIndices,
        })
      }
    }

    // If duplicates exist and at least one non-key column would remain for value comparison,
    // check whether appending one additional common column makes keys unique on both sides.
    if (
      (leftDuplicates.length > 0 || rightDuplicates.length > 0) &&
      commonColumns.length > activeKeyColumns.length + 1 &&
      left.rows.length + right.rows.length <= 20_000
    ) {
      const candidates = commonColumns
        .filter((c) => !activeKeySet.has(c))
        .slice(0, 24)
        .sort((a, b) => {
          const idPattern = /(^|_|-)(id|key|code|sku|warehouse|store|branch|batch|lot|dept|region|env|date|type|name)($|_|-)/i
          const aScore = idPattern.test(a) ? 1 : 0
          const bScore = idPattern.test(b) ? 1 : 0
          return bScore - aScore
        })
      for (const candidate of candidates) {
        const testKeys = [...activeKeyColumns, candidate]
        let unique = true

        const seenLeft = new Set<string>()
        for (let i = 0; i < left.rows.length; i += 1) {
          const { normalizedKey } = buildRowKeyParts(left.rows[i], testKeys, compareOptions)
          if (seenLeft.has(normalizedKey)) {
            unique = false
            break
          }
          seenLeft.add(normalizedKey)
        }

        if (!unique) continue

        const seenRight = new Set<string>()
        for (let i = 0; i < right.rows.length; i += 1) {
          const { normalizedKey } = buildRowKeyParts(right.rows[i], testKeys, compareOptions)
          if (seenRight.has(normalizedKey)) {
            unique = false
            break
          }
          seenRight.add(normalizedKey)
        }

        if (unique) {
          suggestedDisambiguatingColumn = candidate
          break
        }
      }
    }

    // Apply duplicate handling strategy
    const applyDuplicateStrategy = (
      entries: IndexedEntry[],
      metaMap: Map<string, { display: string; rowIndices: number[] }>,
    ): { kept: IndexedEntry[]; skipped: number } => {
      if (config.duplicateStrategy === 'pair-order') {
        return { kept: entries, skipped: 0 }
      }
      const kept: IndexedEntry[] = []
      let skipped = 0
      for (const entry of entries) {
        const totalForKey = metaMap.get(entry.baseKey)?.rowIndices.length ?? 1
        const shouldKeep =
          config.duplicateStrategy === 'keep-first'
            ? entry.occurrence === 1
            : entry.occurrence === totalForKey
        if (shouldKeep) {
          kept.push({
            ...entry,
            compositeId: `${entry.baseKey}${KEY_SEP}#1`,
            occurrence: 1,
          })
        } else {
          skipped += 1
        }
      }
      return { kept, skipped }
    }

    const leftResolved = applyDuplicateStrategy(rawLeftEntries, leftMeta)
    const rightResolved = applyDuplicateStrategy(rawRightEntries, rightMeta)
    skippedLeftDuplicateRows = leftResolved.skipped
    skippedRightDuplicateRows = rightResolved.skipped

    const leftEntries = leftResolved.kept
    const rightEntries = rightResolved.kept
    const rightMap = new Map<string, IndexedEntry>()
    for (const entry of rightEntries) {
      rightMap.set(entry.compositeId, entry)
    }

    const matchedRightIds = new Set<string>()

    for (const lEntry of leftEntries) {
      const rEntry = rightMap.get(lEntry.compositeId) ?? null
      if (rEntry) matchedRightIds.add(rEntry.compositeId)

      const maxOcc =
        config.duplicateStrategy === 'pair-order'
          ? Math.max(
              leftMeta.get(lEntry.baseKey)?.rowIndices.length ?? 0,
              rightMeta.get(lEntry.baseKey)?.rowIndices.length ?? 0,
            )
          : 1

      diffRows.push(
        buildMatchedRow(
          lEntry.compositeId,
          lEntry.baseKey,
          lEntry.displayKey,
          lEntry.occurrence,
          maxOcc > 1,
          lEntry.keyValues,
          lEntry.row,
          rEntry ? rEntry.row : null,
          lEntry.rowIndex,
          rEntry ? rEntry.rowIndex : null,
        ),
      )
    }

    for (const rEntry of rightEntries) {
      if (matchedRightIds.has(rEntry.compositeId)) continue
      const maxOcc =
        config.duplicateStrategy === 'pair-order'
          ? Math.max(
              leftMeta.get(rEntry.baseKey)?.rowIndices.length ?? 0,
              rightMeta.get(rEntry.baseKey)?.rowIndices.length ?? 0,
            )
          : 1

      diffRows.push(
        buildMatchedRow(
          rEntry.compositeId,
          rEntry.baseKey,
          rEntry.displayKey,
          rEntry.occurrence,
          maxOcc > 1,
          rEntry.keyValues,
          null,
          rEntry.row,
          null,
          rEntry.rowIndex,
        ),
      )
    }
  }

  let addedRows = 0
  let removedRows = 0
  let modifiedRows = 0
  let unchangedRows = 0
  for (const r of diffRows) {
    if (r.status === 'added') addedRows += 1
    else if (r.status === 'removed') removedRows += 1
    else if (r.status === 'modified') modifiedRows += 1
    else unchangedRows += 1
  }

  return {
    schema,
    effectiveKeyMode,
    activeKeyColumns,
    duplicateStrategy: config.duplicateStrategy,
    leftDuplicates,
    rightDuplicates,
    skippedLeftDuplicateRows,
    skippedRightDuplicateRows,
    suggestedDisambiguatingColumn,
    rows: diffRows,
    stats: {
      totalRows: diffRows.length,
      addedRows,
      removedRows,
      modifiedRows,
      unchangedRows,
      changedCells: changedCellsTotal,
      reorderedRows: reorderedRowsTotal,
    },
    columnsWithChanges: allColumns.filter((c) => columnsWithChangesSet.has(c)),
  }
}

/* ============================================================================
   EXPORT BUILDERS (Markdown Report, Delta-Only CSV, JSON Reconciliation Patch)
   ============================================================================ */

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}

function escapeMdCell(value: string): string {
  return value
    .replaceAll('|', '\\|')
    .replaceAll('\r\n', '<br/>')
    .replaceAll('\n', '<br/>')
}

function buildMarkdownReport(
  diff: DiffResult,
  options: {
    trimWhitespace: boolean
    caseInsensitive: boolean
    numericTolerance: number | null
  },
): string {
  const lines: string[] = []
  lines.push('# Table Diff Audit Report')
  lines.push('')
  lines.push('## Summary')
  lines.push('')
  lines.push('| Metric | Value |')
  lines.push('| --- | ---: |')
  lines.push(`| Total Compared Rows | ${diff.stats.totalRows} |`)
  lines.push(`| Added Rows | +${diff.stats.addedRows} |`)
  lines.push(`| Removed Rows | -${diff.stats.removedRows} |`)
  lines.push(`| Modified Rows | ~${diff.stats.modifiedRows} |`)
  lines.push(`| Changed Cells | ${diff.stats.changedCells} |`)
  lines.push(`| Unchanged Rows | ${diff.stats.unchangedRows} |`)
  lines.push(`| Reordered Rows | ${diff.stats.reorderedRows} |`)
  lines.push('')

  const keyLabel =
    diff.effectiveKeyMode === 'key'
      ? diff.activeKeyColumns.join(' + ')
      : 'Row Index (#1, #2, ...)'
  const tolLabel =
    options.numericTolerance === null ? 'Off (exact string)' : `ε = ${options.numericTolerance}`

  lines.push('## Comparison Configuration')
  lines.push('')
  lines.push(`- **Matching Mode:** ${keyLabel}`)
  lines.push(`- **Trim Whitespace:** ${options.trimWhitespace ? 'On' : 'Off'}`)
  lines.push(`- **Case-Insensitive:** ${options.caseInsensitive ? 'On' : 'Off'}`)
  lines.push(`- **Numeric Tolerance:** ${tolLabel}`)
  if (diff.schema.ignoredColumns.length > 0) {
    lines.push(`- **Ignored Columns:** ${diff.schema.ignoredColumns.join(', ')}`)
  }
  lines.push('')

  lines.push('## Schema Diff')
  lines.push('')
  lines.push(
    `- **Added Columns (${diff.schema.addedColumns.length}):** ${
      diff.schema.addedColumns.length > 0 ? diff.schema.addedColumns.join(', ') : 'None'
    }`,
  )
  lines.push(
    `- **Removed Columns (${diff.schema.removedColumns.length}):** ${
      diff.schema.removedColumns.length > 0 ? diff.schema.removedColumns.join(', ') : 'None'
    }`,
  )
  lines.push(
    `- **Common Columns (${diff.schema.commonColumns.length}):** ${
      diff.schema.commonColumns.length > 0 ? diff.schema.commonColumns.join(', ') : 'None'
    }`,
  )
  lines.push('')

  if (diff.leftDuplicates.length > 0 || diff.rightDuplicates.length > 0) {
    const strategyLabel =
      diff.duplicateStrategy === 'keep-first'
        ? 'Keep First Row'
        : diff.duplicateStrategy === 'keep-last'
          ? 'Keep Last Row'
          : 'Pair by Occurrence (#1, #2, …)'
    lines.push('## Duplicate Key Warnings')
    lines.push('')
    lines.push(`- **Duplicate Handling Strategy:** ${strategyLabel}`)
    if (diff.skippedLeftDuplicateRows > 0 || diff.skippedRightDuplicateRows > 0) {
      lines.push(
        `- **Skipped Duplicate Rows:** Before = ${diff.skippedLeftDuplicateRows}, After = ${diff.skippedRightDuplicateRows}`,
      )
    }
    if (diff.leftDuplicates.length > 0) {
      lines.push(
        `- **Before / Base:** ${diff.leftDuplicates
          .map((d) => `\`${d.key}\` (×${d.count}, rows ${d.rowIndices.map((n) => `#${n}`).join(', ')})`)
          .join(', ')}`,
      )
    }
    if (diff.rightDuplicates.length > 0) {
      lines.push(
        `- **After / Target:** ${diff.rightDuplicates
          .map((d) => `\`${d.key}\` (×${d.count}, rows ${d.rowIndices.map((n) => `#${n}`).join(', ')})`)
          .join(', ')}`,
      )
    }
    lines.push('')
  }

  const changedRows = diff.rows.filter((r) => r.status !== 'same')
  lines.push(`## Row Changes (${changedRows.length})`)
  lines.push('')

  if (changedRows.length === 0) {
    lines.push('_No row-level differences detected under the current comparison rules._')
    return lines.join('\n')
  }

  const keyCols = diff.effectiveKeyMode === 'key' ? diff.activeKeyColumns : ['_row_index']
  const detailCols = diff.columnsWithChanges.filter((c) => !keyCols.includes(c))
  const headers = ['Status', ...keyCols, ...detailCols]

  lines.push(`| ${headers.map(escapeMdCell).join(' | ')} |`)
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`)

  for (const row of changedRows) {
    const statusLabel = row.status.toUpperCase()
    const keyCells =
      diff.effectiveKeyMode === 'key'
        ? diff.activeKeyColumns.map((col, idx) => {
            const val = getOwnValue(row.keyValues, col) ?? ''
            return idx === 0 && row.isDuplicateOccurrence ? `${val} (#${row.occurrence})` : val
          })
        : [`#${row.leftRowIndex ?? row.rightRowIndex ?? ''}`]

    const valueCells = detailCols.map((col) => {
      const cell = getOwnValue(row.cells, col)
      if (!cell) return ''
      if (row.status === 'added') return cell.rightValue
      if (row.status === 'removed') return cell.leftValue
      if (cell.changed) {
        const deltaStr = cell.numericDelta
          ? ` (${cell.numericDelta.formattedDiff}${
              cell.numericDelta.formattedPct ? `, ${cell.numericDelta.formattedPct}` : ''
            })`
          : ''
        return `~~${cell.leftValue || '∅'}~~ → **${cell.rightValue || '∅'}**${deltaStr}`
      }
      return cell.isAddedCol ? cell.rightValue : cell.leftValue
    })

    lines.push(`| ${[statusLabel, ...keyCells, ...valueCells].map(escapeMdCell).join(' | ')} |`)
  }

  return lines.join('\n')
}

function buildDeltaCsv(diff: DiffResult): string {
  const changedRows = diff.rows.filter((r) => r.status !== 'same')
  const keyCols = diff.effectiveKeyMode === 'key' ? diff.activeKeyColumns : ['_row_index']
  const dataCols = diff.columnsWithChanges.filter((c) => !keyCols.includes(c))
  const headers = ['_status', ...keyCols, '_changed_columns', ...dataCols]

  const lines: string[] = [headers.map(escapeCsvCell).join(',')]

  for (const row of changedRows) {
    const keyCells =
      diff.effectiveKeyMode === 'key'
        ? diff.activeKeyColumns.map((col, idx) => {
            const val = getOwnValue(row.keyValues, col) ?? ''
            return idx === 0 && row.isDuplicateOccurrence ? `${val} #${row.occurrence}` : val
          })
        : [String(row.leftRowIndex ?? row.rightRowIndex ?? '')]

    const changedList =
      row.status === 'modified'
        ? row.changedColumns.join('; ')
        : row.status === 'added'
          ? 'ALL (added)'
          : 'ALL (removed)'

    const valueCells = dataCols.map((col) => {
      const cell = getOwnValue(row.cells, col)
      if (!cell) return ''
      if (row.status === 'added') return cell.rightValue
      if (row.status === 'removed') return cell.leftValue
      if (cell.changed) return `${cell.leftValue} → ${cell.rightValue}`
      return cell.isAddedCol ? cell.rightValue : cell.leftValue
    })

    lines.push([row.status.toUpperCase(), ...keyCells, changedList, ...valueCells].map(escapeCsvCell).join(','))
  }

  return lines.join('\n')
}

function buildJsonPatch(
  diff: DiffResult,
  options: {
    trimWhitespace: boolean
    caseInsensitive: boolean
    numericTolerance: number | null
  },
): string {
  const added = diff.rows
    .filter((r) => r.status === 'added')
    .map((r) => {
      const values = createNullRecord<string>()
      for (const col of diff.schema.rightColumns) {
        values[col] = getOwnValue(r.cells, col)?.rightValue ?? ''
      }
      return {
        key: r.isDuplicateOccurrence ? `${r.displayKey} #${r.occurrence}` : r.displayKey,
        rightRowIndex: r.rightRowIndex,
        values,
      }
    })

  const removed = diff.rows
    .filter((r) => r.status === 'removed')
    .map((r) => {
      const values = createNullRecord<string>()
      for (const col of diff.schema.leftColumns) {
        values[col] = getOwnValue(r.cells, col)?.leftValue ?? ''
      }
      return {
        key: r.isDuplicateOccurrence ? `${r.displayKey} #${r.occurrence}` : r.displayKey,
        leftRowIndex: r.leftRowIndex,
        values,
      }
    })

  const modified = diff.rows
    .filter((r) => r.status === 'modified')
    .map((r) => {
      const changes = createNullRecord<{
        before: string
        after: string
        delta?: number
        deltaPercent?: number | null
      }>()

      for (const col of r.changedColumns) {
        const cell = getOwnValue(r.cells, col)
        if (!cell) continue
        changes[col] = {
          before: cell.leftValue,
          after: cell.rightValue,
          ...(cell.numericDelta
            ? {
                delta: Number(cell.numericDelta.diff.toFixed(6)),
                deltaPercent:
                  cell.numericDelta.pct !== null
                    ? Number(cell.numericDelta.pct.toFixed(2))
                    : null,
              }
            : {}),
        }
      }

      return {
        key: r.isDuplicateOccurrence ? `${r.displayKey} #${r.occurrence}` : r.displayKey,
        leftRowIndex: r.leftRowIndex,
        rightRowIndex: r.rightRowIndex,
        reordered: r.reordered,
        changes,
      }
    })

  const payload = {
    summary: {
      ...diff.stats,
      keyMode: diff.effectiveKeyMode,
      keyColumns: diff.activeKeyColumns,
      options,
    },
    schema: {
      leftColumns: diff.schema.leftColumns,
      rightColumns: diff.schema.rightColumns,
      commonColumns: diff.schema.commonColumns,
      addedColumns: diff.schema.addedColumns,
      removedColumns: diff.schema.removedColumns,
      ignoredColumns: diff.schema.ignoredColumns,
    },
    ...(diff.leftDuplicates.length > 0 || diff.rightDuplicates.length > 0
      ? {
          duplicates: {
            strategy: diff.duplicateStrategy,
            skippedLeftRows: diff.skippedLeftDuplicateRows,
            skippedRightRows: diff.skippedRightDuplicateRows,
            left: diff.leftDuplicates,
            right: diff.rightDuplicates,
          },
        }
      : {}),
    added,
    removed,
    modified,
  }

  return JSON.stringify(payload, null, 2)
}

/* ============================================================================
   LOCALIZED PRESETS (EN / ZH-CN / JA)
   ============================================================================ */

const PRESETS_BY_LOCALE: Record<LocaleId, Record<PresetId, PresetData>> = {
  en: {
    'quick-verify': {
      id: 'quick-verify',
      recommendedKeys: ['sku'],
      defaultTolerance: '0',
      defaultDuplicateStrategy: 'keep-first',
      left: `sku,qty
A,1
B,2
C,4`,
      right: `sku,qty
B,3
A,1
D,5
B,6`,
    },
    inventory: {
      id: 'inventory',
      recommendedKeys: ['sku'],
      defaultTolerance: '0.01',
      left: `sku,product_name,category,unit_price,stock_qty,status
SKU-101,"Pour-Over Kettle, Matte Black",Brewing,68.000,42,active
SKU-102,"Ceramic Dripper ""V60"" Size 02",Brewing,24.50,115,active
SKU-103,"Precision Scale, 0.1g USB-C",Accessories,45.004,30,active
SKU-104,"Paper Filters (100-Pack)",Consumables,8.99,310,active
SKU-105,"Hand Grinder, Steel Burr",Grinders,129.00,18,active
SKU-106,"Glass Server 600ml",Brewing,19.990,64,active
SKU-107,"Travel Espresso Press",Brewing,54.00,9,low_stock`,
      right: `sku,product_name,category,unit_price,stock_qty,status,warehouse
SKU-102,"Ceramic Dripper ""V60"" Size 02",Brewing,24.50,115,active,US-WEST
SKU-101,"Pour-Over Kettle, Matte Black",Brewing,74.50,35,active,US-WEST
SKU-103,"Precision Scale, 0.1g USB-C",Accessories,45.00,30,active,US-EAST
SKU-104,"Paper Filters (100-Pack)",Consumables,9.49,480,active,US-EAST
SKU-105,"Hand Grinder, Steel Burr",Grinders,119.00,26,promo,US-WEST
SKU-106,"Glass Server 600ml",Brewing,19.99,64,active,EU-CENTRAL
SKU-108,"Gooseneck Thermometer Lid",Accessories,32.00,85,active,US-EAST`,
    },
    payroll: {
      id: 'payroll',
      recommendedKeys: ['dept_code', 'emp_id'],
      defaultTolerance: '0',
      left: `dept_code\temp_id\tfull_name\trole\tbase_salary\tbonus_pct\tlegacy_band
ENG\tE-101\tMaya Lin\tSenior Engineer\t142000\t12%\tL5
ENG\tE-102\tDavid Park\tFrontend Engineer\t118000\t10%\tL4
DES\tE-201\tClaire Moreau\tProduct Designer\t124000\t10%\tL4
OPS\tE-301\tKenji Sato\tSite Reliability Lead\t148000\t15%\tL5
FIN\tE-401\tRachel Kim\tFP&A Analyst\t96000\t8%\tL3
OPS\tE-302\tOmar Hassan\tSupport Specialist\t74000\t5%\tL2`,
      right: `dept_code\temp_id\tfull_name\trole\tbase_salary\tbonus_pct\twork_mode
ENG\tE-101\tMaya Lin\tStaff Engineer\t162000\t15%\tHybrid
ENG\tE-102\tDavid Park\tFrontend Engineer\t118000\t10%\tRemote
DES\tE-201\tClaire Moreau\tSenior Product Designer\t134500\t12%\tHybrid
OPS\tE-301\tKenji Sato\tSite Reliability Lead\t154000\t15%\tRemote
FIN\tE-401\tRachel Kim\tFP&A Analyst\t96000\t8%\tOnsite
ENG\tE-103\tSofia Alvarez\tML Engineer\t158000\t12%\tRemote`,
    },
    'feature-flags': {
      id: 'feature-flags',
      recommendedKeys: ['flagKey'],
      defaultTolerance: '0',
      left: JSON.stringify(
        [
          {
            flagKey: 'checkout_one_click',
            enabled: false,
            owner: 'payments',
            tier: 'beta',
            maxLatencyMs: 250,
            rollout: { percent: 15, regions: ['US', 'CA'] },
          },
          {
            flagKey: 'search_semantic_v2',
            enabled: true,
            owner: 'discovery',
            tier: 'ga',
            maxLatencyMs: 180,
            rollout: { percent: 100, regions: ['US', 'EU', 'JP'] },
          },
          {
            flagKey: 'export_pdf_worker',
            enabled: true,
            owner: 'platform',
            tier: 'beta',
            maxLatencyMs: 1200,
            rollout: { percent: 40, regions: ['US'] },
          },
          {
            flagKey: 'legacy_oauth_v1',
            enabled: true,
            owner: 'security',
            tier: 'deprecated',
            maxLatencyMs: 400,
            rollout: { percent: 100, regions: ['US', 'EU'] },
          },
        ],
        null,
        2,
      ),
      right: JSON.stringify(
        [
          {
            flagKey: 'search_semantic_v2',
            enabled: true,
            owner: 'discovery',
            tier: 'ga',
            maxLatencyMs: 180,
            rollout: { percent: 100, regions: ['US', 'EU', 'JP'] },
          },
          {
            flagKey: 'checkout_one_click',
            enabled: true,
            owner: 'payments',
            tier: 'ga',
            maxLatencyMs: 190,
            rollout: { percent: 100, regions: ['US', 'CA', 'EU'] },
          },
          {
            flagKey: 'export_pdf_worker',
            enabled: true,
            owner: 'platform',
            tier: 'beta',
            maxLatencyMs: 850,
            rollout: { percent: 75, regions: ['US', 'JP'] },
          },
          {
            flagKey: 'realtime_collab_cursors',
            enabled: true,
            owner: 'workspace',
            tier: 'canary',
            maxLatencyMs: 90,
            rollout: { percent: 10, regions: ['US'] },
          },
        ],
        null,
        2,
      ),
    },
  },
  'zh-CN': {
    'quick-verify': {
      id: 'quick-verify',
      recommendedKeys: ['sku'],
      defaultTolerance: '0',
      defaultDuplicateStrategy: 'keep-first',
      left: `sku,qty
A,1
B,2
C,4`,
      right: `sku,qty
B,3
A,1
D,5
B,6`,
    },
    inventory: {
      id: 'inventory',
      recommendedKeys: ['sku'],
      defaultTolerance: '0.01',
      left: `sku,product_name,category,unit_price,stock_qty,status
SKU-101,"手冲细口壶, 哑光黑",冲煮器具,268.000,42,在售
SKU-102,"陶瓷滤杯 ""V60"" 02号",冲煮器具,89.50,115,在售
SKU-103,"高精度电子秤, 0.1g USB-C",配件,158.004,30,在售
SKU-104,"原木浆滤纸 (100张装)",耗材,29.90,310,在售
SKU-105,"手摇磨豆机, 精钢磨芯",磨豆机,499.00,18,在售
SKU-106,"耐热玻璃分享壶 600ml",冲煮器具,79.990,64,在售
SKU-107,"便携意式手压壶",冲煮器具,219.00,9,低库存`,
      right: `sku,product_name,category,unit_price,stock_qty,status,warehouse
SKU-102,"陶瓷滤杯 ""V60"" 02号",冲煮器具,89.50,115,在售,华东仓
SKU-101,"手冲细口壶, 哑光黑",冲煮器具,289.00,35,在售,华东仓
SKU-103,"高精度电子秤, 0.1g USB-C",配件,158.00,30,在售,华南仓
SKU-104,"原木浆滤纸 (100张装)",耗材,32.90,480,在售,华南仓
SKU-105,"手摇磨豆机, 精钢磨芯",磨豆机,459.00,26,促销中,华东仓
SKU-106,"耐热玻璃分享壶 600ml",冲煮器具,79.99,64,在售,华北仓
SKU-108,"温控鹅颈壶盖",配件,118.00,85,在售,华东仓`,
    },
    payroll: {
      id: 'payroll',
      recommendedKeys: ['dept_code', 'emp_id'],
      defaultTolerance: '0',
      left: `dept_code\temp_id\tfull_name\trole\tbase_salary\tbonus_pct\tlegacy_band
ENG\tE-101\t林默\t高级研发工程师\t38000\t12%\tP7
ENG\tE-102\t周航\t前端工程师\t29000\t10%\tP6
DES\tE-201\t陈思琪\t产品设计师\t31000\t10%\tP6
OPS\tE-301\t张维\tSRE 负责人\t41000\t15%\tP7
FIN\tE-401\t李悦\t财务分析专员\t22000\t8%\tP5
OPS\tE-302\t赵明\t技术支持专员\t16500\t5%\tP4`,
      right: `dept_code\temp_id\tfull_name\trole\tbase_salary\tbonus_pct\twork_mode
ENG\tE-101\t林默\t资深架构师\t43500\t15%\t混合办公
ENG\tE-102\t周航\t前端工程师\t29000\t10%\t远程办公
DES\tE-201\t陈思琪\t高级产品设计师\t34500\t12%\t混合办公
OPS\tE-301\t张维\tSRE 负责人\t43000\t15%\t远程办公
FIN\tE-401\t李悦\t财务分析专员\t22000\t8%\t坐班
ENG\tE-103\t许清扬\t算法工程师\t42000\t12%\t远程办公`,
    },
    'feature-flags': {
      id: 'feature-flags',
      recommendedKeys: ['flagKey'],
      defaultTolerance: '0',
      left: JSON.stringify(
        [
          {
            flagKey: 'checkout_one_click',
            enabled: false,
            owner: '支付团队',
            tier: 'beta',
            maxLatencyMs: 250,
            rollout: { percent: 15, regions: ['CN-EAST', 'SG'] },
          },
          {
            flagKey: 'search_semantic_v2',
            enabled: true,
            owner: '搜索推荐',
            tier: 'ga',
            maxLatencyMs: 180,
            rollout: { percent: 100, regions: ['CN-EAST', 'CN-NORTH', 'SG'] },
          },
          {
            flagKey: 'export_pdf_worker',
            enabled: true,
            owner: '基础平台',
            tier: 'beta',
            maxLatencyMs: 1200,
            rollout: { percent: 40, regions: ['CN-EAST'] },
          },
          {
            flagKey: 'legacy_oauth_v1',
            enabled: true,
            owner: '安全风控',
            tier: 'deprecated',
            maxLatencyMs: 400,
            rollout: { percent: 100, regions: ['CN-EAST', 'CN-SOUTH'] },
          },
        ],
        null,
        2,
      ),
      right: JSON.stringify(
        [
          {
            flagKey: 'search_semantic_v2',
            enabled: true,
            owner: '搜索推荐',
            tier: 'ga',
            maxLatencyMs: 180,
            rollout: { percent: 100, regions: ['CN-EAST', 'CN-NORTH', 'SG'] },
          },
          {
            flagKey: 'checkout_one_click',
            enabled: true,
            owner: '支付团队',
            tier: 'ga',
            maxLatencyMs: 190,
            rollout: { percent: 100, regions: ['CN-EAST', 'SG', 'HK'] },
          },
          {
            flagKey: 'export_pdf_worker',
            enabled: true,
            owner: '基础平台',
            tier: 'beta',
            maxLatencyMs: 850,
            rollout: { percent: 75, regions: ['CN-EAST', 'CN-SOUTH'] },
          },
          {
            flagKey: 'realtime_collab_cursors',
            enabled: true,
            owner: '协作工作台',
            tier: 'canary',
            maxLatencyMs: 90,
            rollout: { percent: 10, regions: ['CN-EAST'] },
          },
        ],
        null,
        2,
      ),
    },
  },
  ja: {
    'quick-verify': {
      id: 'quick-verify',
      recommendedKeys: ['sku'],
      defaultTolerance: '0',
      defaultDuplicateStrategy: 'keep-first',
      left: `sku,qty
A,1
B,2
C,4`,
      right: `sku,qty
B,3
A,1
D,5
B,6`,
    },
    inventory: {
      id: 'inventory',
      recommendedKeys: ['sku'],
      defaultTolerance: '0.01',
      left: `sku,product_name,category,unit_price,stock_qty,status
SKU-101,"ドリップケトル, マットブラック",抽出器具,7800.000,42,販売中
SKU-102,"セラミックドリッパー ""V60"" 02",抽出器具,2640.00,115,販売中
SKU-103,"コーヒースケール, 0.1g USB-C",アクセサリ,5400.004,30,販売中
SKU-104,"ペーパーフィルター (100枚入)",消耗品,580.00,310,販売中
SKU-105,"手挽きミル, ステンレス刃",グラインダー,14800.00,18,販売中
SKU-106,"耐熱ガラスサーバー 600ml",抽出器具,2200.000,64,販売中
SKU-107,"トラベルエスプレッソプレス",抽出器具,6900.00,9,在庫少`,
      right: `sku,product_name,category,unit_price,stock_qty,status,warehouse
SKU-102,"セラミックドリッパー ""V60"" 02",抽出器具,2640.00,115,販売中,東京倉庫
SKU-101,"ドリップケトル, マットブラック",抽出器具,8400.00,35,販売中,東京倉庫
SKU-103,"コーヒースケール, 0.1g USB-C",アクセサリ,5400.00,30,販売中,大阪倉庫
SKU-104,"ペーパーフィルター (100枚入)",消耗品,620.00,480,販売中,大阪倉庫
SKU-105,"手挽きミル, ステンレス刃",グラインダー,13500.00,26,セール中,東京倉庫
SKU-106,"耐熱ガラスサーバー 600ml",抽出器具,2200.00,64,販売中,福岡倉庫
SKU-108,"温度計付きケトルリッド",アクセサリ,3600.00,85,販売中,東京倉庫`,
    },
    payroll: {
      id: 'payroll',
      recommendedKeys: ['dept_code', 'emp_id'],
      defaultTolerance: '0',
      left: `dept_code\temp_id\tfull_name\trole\tbase_salary\tbonus_pct\tlegacy_band
ENG\tE-101\t佐藤 健太\tシニアエンジニア\t8200000\t12%\tG5
ENG\tE-102\t高橋 美咲\tフロントエンドエンジニア\t6800000\t10%\tG4
DES\tE-201\t鈴木 彩香\tプロダクトデザイナー\t7100000\t10%\tG4
OPS\tE-301\t田中 翔太\tSRE リード\t8600000\t15%\tG5
FIN\tE-401\t伊藤 遥\t財務アナリスト\t5600000\t8%\tG3
OPS\tE-302\t渡辺 大輔\tサポート担当\t4500000\t5%\tG2`,
      right: `dept_code\temp_id\tfull_name\trole\tbase_salary\tbonus_pct\twork_mode
ENG\tE-101\t佐藤 健太\tスタッフエンジニア\t9300000\t15%\tハイブリッド
ENG\tE-102\t高橋 美咲\tフロントエンドエンジニア\t6800000\t10%\tフルリモート
DES\tE-201\t鈴木 彩香\tシニアデザイナー\t7750000\t12%\tハイブリッド
OPS\tE-301\t田中 翔太\tSRE リード\t9050000\t15%\tフルリモート
FIN\tE-401\t伊藤 遥\t財務アナリスト\t5600000\t8%\t出社
ENG\tE-103\t中村 陸\tML エンジニア\t8900000\t12%\tフルリモート`,
    },
    'feature-flags': {
      id: 'feature-flags',
      recommendedKeys: ['flagKey'],
      defaultTolerance: '0',
      left: JSON.stringify(
        [
          {
            flagKey: 'checkout_one_click',
            enabled: false,
            owner: '決済チーム',
            tier: 'beta',
            maxLatencyMs: 250,
            rollout: { percent: 15, regions: ['JP', 'SG'] },
          },
          {
            flagKey: 'search_semantic_v2',
            enabled: true,
            owner: '検索基盤',
            tier: 'ga',
            maxLatencyMs: 180,
            rollout: { percent: 100, regions: ['JP', 'US', 'EU'] },
          },
          {
            flagKey: 'export_pdf_worker',
            enabled: true,
            owner: 'プラットフォーム',
            tier: 'beta',
            maxLatencyMs: 1200,
            rollout: { percent: 40, regions: ['JP'] },
          },
          {
            flagKey: 'legacy_oauth_v1',
            enabled: true,
            owner: 'セキュリティ',
            tier: 'deprecated',
            maxLatencyMs: 400,
            rollout: { percent: 100, regions: ['JP', 'US'] },
          },
        ],
        null,
        2,
      ),
      right: JSON.stringify(
        [
          {
            flagKey: 'search_semantic_v2',
            enabled: true,
            owner: '検索基盤',
            tier: 'ga',
            maxLatencyMs: 180,
            rollout: { percent: 100, regions: ['JP', 'US', 'EU'] },
          },
          {
            flagKey: 'checkout_one_click',
            enabled: true,
            owner: '決済チーム',
            tier: 'ga',
            maxLatencyMs: 190,
            rollout: { percent: 100, regions: ['JP', 'SG', 'EU'] },
          },
          {
            flagKey: 'export_pdf_worker',
            enabled: true,
            owner: 'プラットフォーム',
            tier: 'beta',
            maxLatencyMs: 850,
            rollout: { percent: 75, regions: ['JP', 'US'] },
          },
          {
            flagKey: 'realtime_collab_cursors',
            enabled: true,
            owner: 'ワークスペース',
            tier: 'canary',
            maxLatencyMs: 90,
            rollout: { percent: 10, regions: ['JP'] },
          },
        ],
        null,
        2,
      ),
    },
  },
}

/* ============================================================================
   TRILINGUAL UI COPY
   ============================================================================ */

interface Copy {
  presetsEyebrow: string
  presetsTitle: string
  presets: Record<PresetId, { label: string; desc: string }>
  swapBtn: string
  resetBtn: string
  leftEyebrow: string
  leftTitle: string
  rightEyebrow: string
  rightTitle: string
  uploadBtn: string
  clearBtn: string
  dropHint: string
  formatAuto: string
  formatCsv: string
  formatTsv: string
  formatSemicolon: string
  formatPipe: string
  formatJson: string
  rowsCols: (rows: number, cols: number) => string
  emptyDataset: string
  parseErrorPrefix: string
  inputPlaceholderLeft: string
  inputPlaceholderRight: string
  rulesEyebrow: string
  rulesTitle: string
  keyModeLabel: string
  keyModePrimary: string
  keyModeIndex: string
  autoSuggestKey: string
  compositeKeyHint: string
  suggestedBadge: string
  noCommonCols: string
  rowIndexFallbackNotice: string
  dupWarningTitle: string
  dupWarningDescPair: string
  dupWarningDescFirst: string
  dupWarningDescLast: string
  dupStrategyLabel: string
  dupStrategyPair: string
  dupStrategyKeepFirst: string
  dupStrategyKeepLast: string
  dupRowsLabel: (rows: string) => string
  dupSkippedNotice: (leftSkipped: number, rightSkipped: number) => string
  dupAddCompositeBtn: (col: string) => string
  dupSwitchIndexBtn: string
  dupClickFilterTitle: (key: string) => string
  dupLeftLabel: string
  dupRightLabel: string
  quickVerifyEmptyBtn: string
  moreCount: (n: number) => string
  trimWhitespace: string
  caseInsensitive: string
  flattenJson: string
  toleranceLabel: string
  toleranceOff: string
  toleranceCustom: string
  toleranceHint: string
  ignoreColsLabel: string
  ignoreColsReset: string
  ignoreColsEmpty: string
  summaryEyebrow: string
  summaryTitle: string
  schemaAdded: string
  schemaRemoved: string
  schemaCommon: string
  schemaIgnored: string
  schemaNone: string
  statTotal: string
  statAdded: string
  statRemoved: string
  statModified: string
  statCells: string
  statUnchanged: string
  statReorderedSub: (n: number) => string
  diffTableEyebrow: string
  diffTableTitle: string
  filterAll: string
  filterChanges: string
  filterModified: string
  filterAdded: string
  filterRemoved: string
  filterSame: string
  searchPlaceholder: string
  colsAll: string
  colsChangedOnly: string
  colStatus: string
  colRowIdx: string
  colBadgeKey: string
  colBadgeNew: string
  colBadgeDel: string
  colBadgeIgnored: string
  statusAdded: string
  statusRemoved: string
  statusModified: string
  statusSame: string
  reorderedTitle: (l: number, r: number) => string
  emptyCell: string
  noRowsTitle: string
  noRowsDesc: string
  noFilterMatches: string
  clearFilters: string
  showingRows: (start: number, end: number, total: number) => string
  prevPage: string
  nextPage: string
  exportEyebrow: string
  exportTitle: string
  exportMarkdown: string
  exportCsv: string
  exportJson: string
  downloadBtn: string
  previewTruncated: (totalChars: number) => string
  identicalNotice: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    presetsEyebrow: 'Datasets & Scenarios',
    presetsTitle: 'Load a Preset or Drop Local Files',
    presets: {
      'quick-verify': {
        label: 'Quick-Verify Inventory',
        desc: 'CSV · Minimal A/B/C/D check + duplicate SKU conflict',
      },
      inventory: {
        label: 'Inventory & Pricing Sync',
        desc: 'CSV · Reordered SKUs, price noise, new column',
      },
      payroll: {
        label: 'Employee Roster / Payroll',
        desc: 'TSV · Composite key, raises & schema shift',
      },
      'feature-flags': {
        label: 'Feature Flags JSON',
        desc: 'JSON · Nested rollout objects & booleans',
      },
    },
    swapBtn: 'Swap Left ↔ Right',
    resetBtn: 'Reset Preset',
    leftEyebrow: 'Before / Base',
    leftTitle: 'Left Dataset',
    rightEyebrow: 'After / Target',
    rightTitle: 'Right Dataset',
    uploadBtn: 'Upload File',
    clearBtn: 'Clear',
    dropHint: 'Drop .csv, .tsv, or .json file here',
    formatAuto: 'Auto Detect',
    formatCsv: 'CSV (,)',
    formatTsv: 'TSV (Tab)',
    formatSemicolon: 'CSV (;)',
    formatPipe: 'Pipe (|)',
    formatJson: 'JSON Array',
    rowsCols: (r, c) => `${r} rows × ${c} cols`,
    emptyDataset: 'Empty',
    parseErrorPrefix: 'Parse error:',
    inputPlaceholderLeft: 'Paste CSV, TSV, or JSON array for Before / Base — or upload a local file…',
    inputPlaceholderRight: 'Paste CSV, TSV, or JSON array for After / Target — or upload a local file…',
    rulesEyebrow: 'Matching & Tolerance',
    rulesTitle: 'Primary Key & Comparison Rules',
    keyModeLabel: 'Row Matching Mode',
    keyModePrimary: 'Primary / Composite Key',
    keyModeIndex: 'Row Index (#1, #2…)',
    autoSuggestKey: 'Auto-Pick Key',
    compositeKeyHint: 'Select 1 or more common columns to form a composite primary key',
    suggestedBadge: 'Best',
    noCommonCols: 'No common columns found between Left and Right; using Row Index mode.',
    rowIndexFallbackNotice: 'No primary key column selected — currently comparing by Row Index.',
    dupWarningTitle: 'Duplicate Primary Keys Detected',
    dupWarningDescPair:
      'Pairing duplicate rows in occurrence order (#1, #2, …) without dropping data. Click any key badge to filter its rows, or choose another strategy below.',
    dupWarningDescFirst:
      'Keeping the first row per duplicate key and skipping later duplicates. Switch strategy below to compare all occurrences or keep the latest row instead.',
    dupWarningDescLast:
      'Keeping the last row per duplicate key and skipping earlier duplicates. Switch strategy below to compare all occurrences or keep the first row instead.',
    dupStrategyLabel: 'Duplicate Handling',
    dupStrategyPair: 'Pair by Order (#1/#2)',
    dupStrategyKeepFirst: 'Keep First Row',
    dupStrategyKeepLast: 'Keep Last Row',
    dupRowsLabel: (rows) => `rows ${rows}`,
    dupSkippedNotice: (l, r) =>
      `Skipped duplicate rows — Left: ${l}, Right: ${r}`,
    dupAddCompositeBtn: (col) => `+ Add "${col}" to make key unique`,
    dupSwitchIndexBtn: 'Compare by Row Index',
    dupClickFilterTitle: (key) => `Filter diff table by "${key}"`,
    dupLeftLabel: 'Before / Base:',
    dupRightLabel: 'After / Target:',
    quickVerifyEmptyBtn: 'Load Quick-Verify Inventory Sample',
    moreCount: (n) => `+${n} more`,
    trimWhitespace: 'Trim whitespace',
    caseInsensitive: 'Case-insensitive',
    flattenJson: 'Flatten nested JSON',
    toleranceLabel: 'Numeric Tolerance (ε)',
    toleranceOff: 'Off (Exact)',
    toleranceCustom: 'Custom ε',
    toleranceHint: 'Ignores numeric deltas within |a − b| ≤ ε (e.g. 19.990 vs 19.99)',
    ignoreColsLabel: 'Ignore Columns',
    ignoreColsReset: 'Restore All',
    ignoreColsEmpty: 'Click any non-key column below to exclude it from diff calculation',
    summaryEyebrow: 'Structural Analysis',
    summaryTitle: 'Schema Diff & Summary',
    schemaAdded: 'Added Columns',
    schemaRemoved: 'Removed Columns',
    schemaCommon: 'Common Columns',
    schemaIgnored: 'Ignored',
    schemaNone: 'None',
    statTotal: 'Total Rows',
    statAdded: 'Added Rows',
    statRemoved: 'Removed Rows',
    statModified: 'Modified Rows',
    statCells: 'Changed Cells',
    statUnchanged: 'Unchanged',
    statReorderedSub: (n) => `${n} reordered`,
    diffTableEyebrow: 'Cell-Level Audit',
    diffTableTitle: 'Structural Diff Table',
    filterAll: 'All',
    filterChanges: 'Changes Only',
    filterModified: 'Modified',
    filterAdded: 'Added',
    filterRemoved: 'Removed',
    filterSame: 'Unchanged',
    searchPlaceholder: 'Filter by key or cell value…',
    colsAll: 'All Columns',
    colsChangedOnly: 'Key + Changed Only',
    colStatus: 'Status',
    colRowIdx: 'Row #',
    colBadgeKey: 'KEY',
    colBadgeNew: '+NEW',
    colBadgeDel: '-DEL',
    colBadgeIgnored: 'IGN',
    statusAdded: 'ADDED',
    statusRemoved: 'REMOVED',
    statusModified: 'MODIFIED',
    statusSame: 'SAME',
    reorderedTitle: (l, r) => `Moved from row #${l} to #${r}`,
    emptyCell: '∅',
    noRowsTitle: 'Ready to Compare Tables',
    noRowsDesc: 'Paste or upload datasets on both sides (or pick a preset above) to inspect row and cell diffs.',
    noFilterMatches: 'No rows match the current filter or search keyword.',
    clearFilters: 'Clear Filters',
    showingRows: (s, e, t) => `Showing ${s}–${e} of ${t} rows`,
    prevPage: 'Prev',
    nextPage: 'Next',
    exportEyebrow: 'Audit Deliverables',
    exportTitle: 'Exportable Audit Reports',
    exportMarkdown: 'Markdown Report',
    exportCsv: 'Delta-Only CSV',
    exportJson: 'JSON Reconciliation Patch',
    downloadBtn: 'Download',
    previewTruncated: (n) =>
      `Preview truncated at 40,000 chars (${n.toLocaleString()} total). Copy and Download export the full file.`,
    identicalNotice: 'Datasets match identically under the active comparison rules.',
  },
  'zh-CN': {
    presetsEyebrow: '样例场景与数据输入',
    presetsTitle: '加载内置样例或拖入本地表格',
    presets: {
      'quick-verify': {
        label: '极简库存核对（含重复键）',
        desc: 'CSV · A/B/C/D 一眼核对增删改移 + 重复 SKU 冲突',
      },
      inventory: {
        label: '库存与价格同步',
        desc: 'CSV · 行乱序、价格浮点尾差、新增仓库列',
      },
      payroll: {
        label: '员工花名册 / 薪资审计',
        desc: 'TSV · 复合主键、调薪涨幅与列结构变更',
      },
      'feature-flags': {
        label: 'Feature Flags JSON 配置',
        desc: 'JSON · 嵌套灰度对象与布尔开关对比',
      },
    },
    swapBtn: '左右互换 ↔',
    resetBtn: '重置样例',
    leftEyebrow: '变更前 / 基准 (Before)',
    leftTitle: '左侧数据表',
    rightEyebrow: '变更后 / 目标 (After)',
    rightTitle: '右侧数据表',
    uploadBtn: '上传文件',
    clearBtn: '清空',
    dropHint: '拖放 .csv、.tsv 或 .json 文件至此',
    formatAuto: '自动识别',
    formatCsv: 'CSV (,)',
    formatTsv: 'TSV (制表符)',
    formatSemicolon: 'CSV (;)',
    formatPipe: '竖线 (|)',
    formatJson: 'JSON 数组',
    rowsCols: (r, c) => `${r} 行 × ${c} 列`,
    emptyDataset: '空',
    parseErrorPrefix: '解析错误：',
    inputPlaceholderLeft: '粘贴或上传变更前（基准）的 CSV / TSV / JSON 数组…',
    inputPlaceholderRight: '粘贴或上传变更后（目标）的 CSV / TSV / JSON 数组…',
    rulesEyebrow: '主键匹配与容差规则',
    rulesTitle: '主键选择与对比选项',
    keyModeLabel: '行匹配模式',
    keyModePrimary: '主键 / 复合主键',
    keyModeIndex: '按行号对齐 (#1, #2…)',
    autoSuggestKey: '自动推荐主键',
    compositeKeyHint: '点击 1 个或多个共有列作为主键 / 复合主键',
    suggestedBadge: '推荐',
    noCommonCols: '左右表没有共有列，已自动切换为按行号对齐模式。',
    rowIndexFallbackNotice: '未选择主键列，当前按行号顺序逐行比对。',
    dupWarningTitle: '检测到重复主键值',
    dupWarningDescPair:
      '当前按出现顺序（#1、#2…）配对且不丢弃任何行。点击下方冲突键可筛选对应明细，或切换处理方式。',
    dupWarningDescFirst:
      '当前对重复主键仅保留首次出现的行，已跳过后续重复行。可随时切换为保留末条或按顺序全部配对。',
    dupWarningDescLast:
      '当前对重复主键仅保留最后出现的行，已跳过先前重复行。可随时切换为保留首条或按顺序全部配对。',
    dupStrategyLabel: '重复键处理方式',
    dupStrategyPair: '按出现顺序配对 (#1/#2)',
    dupStrategyKeepFirst: '仅保留首条',
    dupStrategyKeepLast: '仅保留末条',
    dupRowsLabel: (rows) => `第 ${rows} 行`,
    dupSkippedNotice: (l, r) => `已跳过重复行 — 左侧：${l} 行，右侧：${r} 行`,
    dupAddCompositeBtn: (col) => `+ 追加「${col}」组成唯一复合主键`,
    dupSwitchIndexBtn: '改用按行号对比',
    dupClickFilterTitle: (key) => `点击筛选「${key}」相关行`,
    dupLeftLabel: '左侧基准表：',
    dupRightLabel: '右侧目标表：',
    quickVerifyEmptyBtn: '一键载入极简库存核对样例',
    moreCount: (n) => `等 +${n} 项`,
    trimWhitespace: '忽略首尾空白',
    caseInsensitive: '忽略大小写',
    flattenJson: '展开嵌套 JSON 字段',
    toleranceLabel: '数值容差 (ε)',
    toleranceOff: '关闭（严格文本）',
    toleranceCustom: '自定义 ε',
    toleranceHint: '当两侧为合法数值且 |a − b| ≤ ε 时视为一致（如 19.990 与 19.99）',
    ignoreColsLabel: '忽略指定列',
    ignoreColsReset: '全部恢复',
    ignoreColsEmpty: '点击下方非主键列即可将其排除出差异计算',
    summaryEyebrow: '结构化分析',
    summaryTitle: '表结构差异与统计概览',
    schemaAdded: '新增列',
    schemaRemoved: '删除列',
    schemaCommon: '共有列',
    schemaIgnored: '已忽略列',
    schemaNone: '无',
    statTotal: '总比对行数',
    statAdded: '新增行',
    statRemoved: '删除行',
    statModified: '修改行',
    statCells: '变更单元格',
    statUnchanged: '无变更行',
    statReorderedSub: (n) => `其中 ${n} 行位置移动`,
    diffTableEyebrow: '单元格级差异视图',
    diffTableTitle: '结构化表格差异明细',
    filterAll: '全部',
    filterChanges: '仅看变更',
    filterModified: '已修改',
    filterAdded: '新增',
    filterRemoved: '删除',
    filterSame: '无变更',
    searchPlaceholder: '搜索主键值或任意单元格内容…',
    colsAll: '显示全部列',
    colsChangedOnly: '仅显示主键 + 变更列',
    colStatus: '状态',
    colRowIdx: '行号',
    colBadgeKey: '主键',
    colBadgeNew: '+新增',
    colBadgeDel: '-删除',
    colBadgeIgnored: '忽略',
    statusAdded: '新增',
    statusRemoved: '删除',
    statusModified: '修改',
    statusSame: '一致',
    reorderedTitle: (l, r) => `行位置从第 #${l} 行移动至第 #${r} 行`,
    emptyCell: '∅',
    noRowsTitle: '准备就绪，开始比对',
    noRowsDesc: '在左右两侧粘贴或上传 CSV / TSV / JSON 数据（或点击上方内置样例）即可生成结构化差异。',
    noFilterMatches: '当前筛选条件或搜索关键词下没有匹配的行。',
    clearFilters: '清除筛选',
    showingRows: (s, e, t) => `当前显示第 ${s}–${e} 行，共 ${t} 行`,
    prevPage: '上一页',
    nextPage: '下一页',
    exportEyebrow: '审计交付物',
    exportTitle: '可导出差异审计报告',
    exportMarkdown: 'Markdown 差异报告',
    exportCsv: '仅差异 CSV',
    exportJson: 'JSON 对账补丁',
    downloadBtn: '下载文件',
    previewTruncated: (n) =>
      `预览区已截断至前 40,000 字符（总计 ${n.toLocaleString()} 字符），复制和下载均为完整内容。`,
    identicalNotice: '在当前比对规则下，两份数据表完全一致。',
  },
  ja: {
    presetsEyebrow: 'サンプル＆データ入力',
    presetsTitle: 'プリセット読込またはローカルファイル比較',
    presets: {
      'quick-verify': {
        label: '最小在庫チェック（重複キー付）',
        desc: 'CSV · A/B/C/D の追加・削除・変更・移動と重複 SKU',
      },
      inventory: {
        label: '在庫・価格マスタ同期',
        desc: 'CSV · 行順入替、丸め誤差、列追加の検証',
      },
      payroll: {
        label: '社員名簿・給与監査',
        desc: 'TSV · 複合主キー、昇給差分、スキーマ変更',
      },
      'feature-flags': {
        label: 'Feature Flags JSON 設定',
        desc: 'JSON · ネスト構造＆ブール値の比較',
      },
    },
    swapBtn: '左右を入替 ↔',
    resetBtn: 'プリセット復元',
    leftEyebrow: '変更前 / ベース (Before)',
    leftTitle: '左側データセット',
    rightEyebrow: '変更後 / ターゲット (After)',
    rightTitle: '右側データセット',
    uploadBtn: 'ファイル読込',
    clearBtn: 'クリア',
    dropHint: '.csv / .tsv / .json ファイルをドロップ',
    formatAuto: '自動判定',
    formatCsv: 'CSV (,)',
    formatTsv: 'TSV (タブ)',
    formatSemicolon: 'CSV (;)',
    formatPipe: 'パイプ (|)',
    formatJson: 'JSON 配列',
    rowsCols: (r, c) => `${r} 行 × ${c} 列`,
    emptyDataset: '空',
    parseErrorPrefix: '解析エラー:',
    inputPlaceholderLeft: '変更前（ベース）の CSV / TSV / JSON 配列を貼り付けるかファイルを読み込み…',
    inputPlaceholderRight: '変更後（ターゲット）の CSV / TSV / JSON 配列を貼り付けるかファイルを読み込み…',
    rulesEyebrow: 'キー照合＆許容誤差',
    rulesTitle: '主キー設定と比較ルール',
    keyModeLabel: '行マッチング方式',
    keyModePrimary: '主キー / 複合主キー',
    keyModeIndex: '行番号順 (#1, #2…)',
    autoSuggestKey: '主キー自動提案',
    compositeKeyHint: '共通列を1つ以上選択して単一・複合主キーを構成できます',
    suggestedBadge: '推奨',
    noCommonCols: '左右に共通列がないため、行番号順モードで比較しています。',
    rowIndexFallbackNotice: '主キー列が未選択のため、行番号順モードで比較しています。',
    dupWarningTitle: '重複した主キーを検出しました',
    dupWarningDescPair:
      '重複行は破棄せず出現順（#1, #2…）でペアリングしています。キーをクリックして絞り込むか、下の処理方式を選択できます。',
    dupWarningDescFirst:
      '重複キーの先頭行のみを採用し、後続の重複行をスキップしています。下のボタンで全件ペアリングや末尾行採用に切替できます。',
    dupWarningDescLast:
      '重複キーの末尾行のみを採用し、先行の重複行をスキップしています。下のボタンで全件ペアリングや先頭行採用に切替できます。',
    dupStrategyLabel: '重複キーの処理方式',
    dupStrategyPair: '出現順でペア (#1/#2)',
    dupStrategyKeepFirst: '先頭行を採用',
    dupStrategyKeepLast: '末尾行を採用',
    dupRowsLabel: (rows) => `${rows} 行目`,
    dupSkippedNotice: (l, r) => `スキップした重複行 — 左: ${l} 行 / 右: ${r} 行`,
    dupAddCompositeBtn: (col) => `+ 「${col}」を追加して一意キー化`,
    dupSwitchIndexBtn: '行番号順に切替',
    dupClickFilterTitle: (key) => `「${key}」の行で絞り込む`,
    dupLeftLabel: '変更前（左）：',
    dupRightLabel: '変更後（右）：',
    quickVerifyEmptyBtn: '最小在庫チェック用サンプルを読み込む',
    moreCount: (n) => `ほか +${n} 件`,
    trimWhitespace: '前後空白をトリム',
    caseInsensitive: '大文字・小文字を区別しない',
    flattenJson: 'ネスト JSON をフラット化',
    toleranceLabel: '数値許容誤差 (ε)',
    toleranceOff: '無効（厳密一致）',
    toleranceCustom: 'カスタム ε',
    toleranceHint: '双方の数値差が |a − b| ≤ ε 以内なら同一扱い（例: 19.990 と 19.99）',
    ignoreColsLabel: '除外する列',
    ignoreColsReset: 'すべて戻す',
    ignoreColsEmpty: '非キー列をクリックすると差分比較から除外できます',
    summaryEyebrow: '構造解析サマリー',
    summaryTitle: 'スキーマ差分と集計',
    schemaAdded: '追加された列',
    schemaRemoved: '削除された列',
    schemaCommon: '共通列',
    schemaIgnored: '除外中',
    schemaNone: 'なし',
    statTotal: '総比較行数',
    statAdded: '追加行',
    statRemoved: '削除行',
    statModified: '変更行',
    statCells: '変更セル数',
    statUnchanged: '変更なし',
    statReorderedSub: (n) => `${n} 行が順序移動`,
    diffTableEyebrow: 'セル単位の監査ビュー',
    diffTableTitle: '構造化テーブル差分',
    filterAll: 'すべて',
    filterChanges: '差分のみ',
    filterModified: '変更',
    filterAdded: '追加',
    filterRemoved: '削除',
    filterSame: '一致',
    searchPlaceholder: 'キーやセル値で検索…',
    colsAll: '全列を表示',
    colsChangedOnly: 'キー＋変更列のみ',
    colStatus: '状態',
    colRowIdx: '行 #',
    colBadgeKey: 'KEY',
    colBadgeNew: '+追加',
    colBadgeDel: '-削除',
    colBadgeIgnored: '除外',
    statusAdded: '追加',
    statusRemoved: '削除',
    statusModified: '変更',
    statusSame: '一致',
    reorderedTitle: (l, r) => `行番号 #${l} → #${r} に移動`,
    emptyCell: '∅',
    noRowsTitle: '比較するテーブルを入力してください',
    noRowsDesc: '左右に CSV / TSV / JSON データを貼り付けるか、プリセットを選択して差分を確認できます。',
    noFilterMatches: '現在のフィルターまたは検索条件に一致する行はありません。',
    clearFilters: 'フィルター解除',
    showingRows: (s, e, t) => `${t} 行中 ${s}–${e} 行を表示`,
    prevPage: '前へ',
    nextPage: '次へ',
    exportEyebrow: '監査レポート出力',
    exportTitle: 'エクスポート可能な差分レポート',
    exportMarkdown: 'Markdown レポート',
    exportCsv: '差分のみ CSV',
    exportJson: 'JSON 照合パッチ',
    downloadBtn: 'ダウンロード',
    previewTruncated: (n) =>
      `プレビューは先頭 40,000 文字まで表示しています（全 ${n.toLocaleString()} 文字）。コピー／ダウンロードは全文を出力します。`,
    identicalNotice: '現在の比較ルールでは、両データセットは完全に一致しています。',
  },
}

function formatBadgeText(format: DetectedFormat, copy: Copy): string {
  switch (format) {
    case 'csv':
      return copy.formatCsv
    case 'tsv':
      return copy.formatTsv
    case 'semicolon':
      return copy.formatSemicolon
    case 'pipe':
      return copy.formatPipe
    case 'json':
      return copy.formatJson
    case 'empty':
      return copy.emptyDataset
  }
}

function formatDuplicateRowIndices(rowIndices: number[], copy: Copy): string {
  const MAX_SHOW = 6
  const shown = rowIndices
    .slice(0, MAX_SHOW)
    .map((n) => `#${n}`)
    .join(', ')
  if (rowIndices.length > MAX_SHOW) {
    return `${copy.dupRowsLabel(shown)} (${copy.moreCount(rowIndices.length - MAX_SHOW)})`
  }
  return copy.dupRowsLabel(shown)
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */

export function CsvTableDiffComparatorTool() {
  const copy = useLocalizedCopy(COPY)
  const localizedPresets = useLocalizedCopy(PRESETS_BY_LOCALE)

  const [activePreset, setActivePreset] = useState<PresetId>('quick-verify')
  const [loadedPreset, setLoadedPreset] = useState<PresetId | null>(null)
  const [leftText, setLeftText] = useState<string>('')
  const [rightText, setRightText] = useState<string>('')
  const [hasUserEdited, setHasUserEdited] = useState(false)

  const [leftFormatOverride, setLeftFormatOverride] = useState<FormatOverride>('auto')
  const [rightFormatOverride, setRightFormatOverride] = useState<FormatOverride>('auto')
  const [leftFileName, setLeftFileName] = useState<string | null>(null)
  const [rightFileName, setRightFileName] = useState<string | null>(null)
  const [dragSide, setDragSide] = useState<'left' | 'right' | null>(null)

  const [keyMode, setKeyMode] = useState<KeyMode>('key')
  const [selectedKeyCols, setSelectedKeyCols] = useState<string[]>(['sku'])
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('pair-order')
  const [trimWhitespace, setTrimWhitespace] = useState(true)
  const [caseInsensitive, setCaseInsensitive] = useState(false)
  const [flattenJson, setFlattenJson] = useState(true)
  const [toleranceMode, setToleranceMode] = useState<ToleranceMode>('0.01')
  const [customTolerance, setCustomTolerance] = useState('0.005')
  const [ignoredColumns, setIgnoredColumns] = useState<string[]>([])

  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [columnView, setColumnView] = useState<ColumnViewMode>('all')
  const [page, setPage] = useState(1)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('markdown')

  const leftFileInputRef = useRef<HTMLInputElement | null>(null)
  const rightFileInputRef = useRef<HTMLInputElement | null>(null)
  const leftLoadRunRef = useRef(0)
  const rightLoadRunRef = useRef(0)

  // Keep loaded preset text localized if the user has not edited it yet
  useEffect(() => {
    if (!loadedPreset || hasUserEdited) return
    const preset = localizedPresets[loadedPreset]
    setLeftText(preset.left)
    setRightText(preset.right)
    setSelectedKeyCols(preset.recommendedKeys)
    setToleranceMode(preset.defaultTolerance)
    setDuplicateStrategy(preset.defaultDuplicateStrategy ?? 'pair-order')
  }, [localizedPresets, loadedPreset, hasUserEdited])

  const leftTable = useMemo(
    () => parseDataset(leftText, leftFormatOverride, flattenJson),
    [leftText, leftFormatOverride, flattenJson],
  )

  const rightTable = useMemo(
    () => parseDataset(rightText, rightFormatOverride, flattenJson),
    [rightText, rightFormatOverride, flattenJson],
  )

  const keySuggestions = useMemo(
    () => suggestPrimaryKeys(leftTable, rightTable),
    [leftTable, rightTable],
  )

  const suggestionMap = useMemo(() => {
    const map = new Map<string, KeySuggestion>()
    for (const s of keySuggestions) map.set(s.column, s)
    return map
  }, [keySuggestions])

  const topSuggestedKey = keySuggestions[0]?.column ?? null

  const resolvedTolerance = useMemo<number | null>(() => {
    if (toleranceMode === 'off') return null
    if (toleranceMode === 'custom') {
      const parsed = Number(customTolerance)
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    }
    return Number(toleranceMode)
  }, [toleranceMode, customTolerance])

  // Auto-heal selected key columns if schema changes completely (e.g. user uploads new files)
  const effectiveSelectedKeys = useMemo(() => {
    const rightSet = new Set(rightTable.columns)
    const commonSet = new Set(leftTable.columns.filter((c) => rightSet.has(c)))
    const valid = selectedKeyCols.filter((c) => commonSet.has(c))
    if (valid.length > 0) return valid
    if (selectedKeyCols.length > 0 && topSuggestedKey) return [topSuggestedKey]
    return []
  }, [leftTable.columns, rightTable.columns, selectedKeyCols, topSuggestedKey])

  const diff = useMemo(
    () =>
      computeTableDiff(leftTable, rightTable, {
        keyMode,
        keyColumns: effectiveSelectedKeys,
        duplicateStrategy,
        trimWhitespace,
        caseInsensitive,
        numericTolerance: resolvedTolerance,
        ignoredColumns,
      }),
    [
      leftTable,
      rightTable,
      keyMode,
      effectiveSelectedKeys,
      duplicateStrategy,
      trimWhitespace,
      caseInsensitive,
      resolvedTolerance,
      ignoredColumns,
    ],
  )

  // Reset pagination when filter/search/datasets change
  useEffect(() => {
    setPage(1)
  }, [
    filterMode,
    searchQuery,
    leftText,
    rightText,
    effectiveSelectedKeys,
    keyMode,
    duplicateStrategy,
  ])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return diff.rows.filter((row) => {
      if (filterMode === 'changes' && row.status === 'same') return false
      if (filterMode === 'modified' && row.status !== 'modified') return false
      if (filterMode === 'added' && row.status !== 'added') return false
      if (filterMode === 'removed' && row.status !== 'removed') return false
      if (filterMode === 'same' && row.status !== 'same') return false

      if (!q) return true
      if (row.displayKey.toLowerCase().includes(q)) return true
      for (const col of diff.schema.allColumns) {
        const cell = getOwnValue(row.cells, col)
        if (!cell) continue
        if (cell.leftValue.toLowerCase().includes(q) || cell.rightValue.toLowerCase().includes(q)) {
          return true
        }
      }
      return false
    })
  }, [diff.rows, diff.schema.allColumns, filterMode, searchQuery])

  const visibleColumns = useMemo(() => {
    if (columnView === 'all') return diff.schema.allColumns
    const keySet = new Set(diff.activeKeyColumns)
    const changedSet = new Set(diff.columnsWithChanges)
    const subset = diff.schema.allColumns.filter((col) => keySet.has(col) || changedSet.has(col))
    return subset.length > 0 ? subset : diff.schema.allColumns
  }, [columnView, diff.schema.allColumns, diff.activeKeyColumns, diff.columnsWithChanges])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredRows.slice(start, start + PAGE_SIZE)
  }, [filteredRows, safePage])

  const compareOptions = useMemo(
    () => ({
      trimWhitespace,
      caseInsensitive,
      numericTolerance: resolvedTolerance,
    }),
    [trimWhitespace, caseInsensitive, resolvedTolerance],
  )

  const exportContent = useMemo(() => {
    if (diff.rows.length === 0 && diff.schema.allColumns.length === 0) return ''
    if (exportFormat === 'markdown') return buildMarkdownReport(diff, compareOptions)
    if (exportFormat === 'csv') return buildDeltaCsv(diff)
    return buildJsonPatch(diff, compareOptions)
  }, [diff, exportFormat, compareOptions])

  const previewContent = useMemo(() => {
    if (exportContent.length <= PREVIEW_CHAR_LIMIT) return exportContent
    return `${exportContent.slice(0, PREVIEW_CHAR_LIMIT)}\n\n…`
  }, [exportContent])

  /* ---- Handlers ---- */

  const loadPreset = useCallback(
    (id: PresetId) => {
      const preset = localizedPresets[id]
      leftLoadRunRef.current += 1
      rightLoadRunRef.current += 1
      setActivePreset(id)
      setLoadedPreset(id)
      setHasUserEdited(false)
      setLeftText(preset.left)
      setRightText(preset.right)
      setLeftFormatOverride('auto')
      setRightFormatOverride('auto')
      setLeftFileName(null)
      setRightFileName(null)
      setKeyMode('key')
      setSelectedKeyCols(preset.recommendedKeys)
      setDuplicateStrategy(preset.defaultDuplicateStrategy ?? 'pair-order')
      setToleranceMode(preset.defaultTolerance)
      setIgnoredColumns([])
      setFilterMode('all')
      setSearchQuery('')
      setPage(1)
    },
    [localizedPresets],
  )

  const handleSwap = useCallback(() => {
    leftLoadRunRef.current += 1
    rightLoadRunRef.current += 1
    setHasUserEdited(true)
    setLeftText(rightText)
    setRightText(leftText)
    setLeftFormatOverride(rightFormatOverride)
    setRightFormatOverride(leftFormatOverride)
    setLeftFileName(rightFileName)
    setRightFileName(leftFileName)
  }, [leftText, rightText, leftFormatOverride, rightFormatOverride, leftFileName, rightFileName])

  const loadLocalFile = useCallback(async (file: File, side: 'left' | 'right') => {
    const runRef = side === 'left' ? leftLoadRunRef : rightLoadRunRef
    const runId = ++runRef.current
    const text = await file.text()
    if (runRef.current !== runId) return
    setHasUserEdited(true)
    const lowerName = file.name.toLowerCase()
    const inferredOverride: FormatOverride = lowerName.endsWith('.json')
      ? 'json'
      : lowerName.endsWith('.tsv')
        ? 'tsv'
        : 'auto'

    if (side === 'left') {
      setLeftText(text)
      setLeftFileName(file.name)
      setLeftFormatOverride(inferredOverride)
    } else {
      setRightText(text)
      setRightFileName(file.name)
      setRightFormatOverride(inferredOverride)
    }
  }, [])

  const handleFileChange = useCallback(
    (side: 'left' | 'right') => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        void loadLocalFile(file, side)
      }
      e.target.value = ''
    },
    [loadLocalFile],
  )

  const handleDrop = useCallback(
    (side: 'left' | 'right') => (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      setDragSide(null)
      const file = e.dataTransfer.files?.[0]
      if (file) {
        void loadLocalFile(file, side)
      }
    },
    [loadLocalFile],
  )

  const toggleKeyColumn = useCallback(
    (col: string) => {
      setKeyMode('key')
      setSelectedKeyCols((prev) => {
        const base =
          prev.filter((c) => diff.schema.commonColumns.includes(c)).length > 0
            ? prev.filter((c) => diff.schema.commonColumns.includes(c))
            : effectiveSelectedKeys
        if (base.includes(col)) {
          return base.filter((c) => c !== col)
        }
        return [...base, col]
      })
      // Un-ignore if selected as key
      setIgnoredColumns((prev) => prev.filter((c) => c !== col))
    },
    [diff.schema.commonColumns, effectiveSelectedKeys],
  )

  const handleAutoPickKey = useCallback(() => {
    if (!topSuggestedKey) return
    setKeyMode('key')
    setSelectedKeyCols([topSuggestedKey])
    setIgnoredColumns((prev) => prev.filter((c) => c !== topSuggestedKey))
  }, [topSuggestedKey])

  const toggleIgnoreColumn = useCallback((col: string) => {
    setIgnoredColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col],
    )
  }, [])

  const handleDownloadExport = useCallback(() => {
    if (!exportContent) return
    const meta = {
      markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8', name: 'table-diff-report.md' },
      csv: { ext: 'csv', mime: 'text/csv;charset=utf-8', name: 'table-diff-delta.csv' },
      json: {
        ext: 'json',
        mime: 'application/json;charset=utf-8',
        name: 'table-diff-patch.json',
      },
    }[exportFormat]

    const blob = new Blob([exportContent], { type: meta.mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = meta.name
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [exportContent, exportFormat])

  const hasData = leftTable.columns.length > 0 || rightTable.columns.length > 0
  const hasJsonDataset = leftTable.format === 'json' || rightTable.format === 'json'
  const ignorableColumns = useMemo(() => {
    const keySet = new Set(diff.activeKeyColumns)
    return diff.schema.allColumns.filter((c) => !keySet.has(c))
  }, [diff.schema.allColumns, diff.activeKeyColumns])

  const hasDuplicates = diff.leftDuplicates.length > 0 || diff.rightDuplicates.length > 0

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Preset & Quick Actions Bar */}
      <ToolPanel
        eyebrow={copy.presetsEyebrow}
        title={copy.presetsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="secondary" size="sm" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{copy.swapBtn}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => loadPreset(activePreset)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetBtn}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
          {(['quick-verify', 'inventory', 'payroll', 'feature-flags'] as const).map((id) => {
            const isActive = loadedPreset === id && !hasUserEdited
            const info = copy.presets[id]
            return (
              <button
                key={id}
                type="button"
                onClick={() => loadPreset(id)}
                className={cn(
                  'flex cursor-pointer flex-col items-start gap-1 border p-3 text-left transition-colors',
                  isActive
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-border)]',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--pt-ink)]">{info.label}</span>
                  {id === 'feature-flags' ? (
                    <FileJson className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  ) : id === 'quick-verify' ? (
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  ) : (
                    <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  )}
                </div>
                <span className="text-xs text-[var(--pt-ink-muted)]">{info.desc}</span>
              </button>
            )
          })}
        </div>
      </ToolPanel>

      {/* 2. Dual Dataset Input Panels */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* LEFT PANEL */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragSide('left')
          }}
          onDragLeave={() => setDragSide((prev) => (prev === 'left' ? null : prev))}
          onDrop={handleDrop('left')}
          className={cn(
            'transition-shadow',
            dragSide === 'left' && 'ring-2 ring-[var(--pt-accent)]',
          )}
        >
          <ToolPanel
            eyebrow={copy.leftEyebrow}
            title={leftFileName ? `${copy.leftTitle} · ${leftFileName}` : copy.leftTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolBadge tone={leftTable.parseError ? 'danger' : 'neutral'}>
                  {formatBadgeText(leftTable.format, copy)}
                </ToolBadge>
                {leftTable.columns.length > 0 && (
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {copy.rowsCols(leftTable.rows.length, leftTable.columns.length)}
                  </span>
                )}
              </div>
            }
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolSelect
                  aria-label={`${copy.leftTitle} format`}
                  size="sm"
                  value={leftFormatOverride}
                  onChange={(e) => setLeftFormatOverride(e.target.value as FormatOverride)}
                  className="w-auto max-w-full text-xs"
                >
                  <option value="auto">{copy.formatAuto}</option>
                  <option value="csv">{copy.formatCsv}</option>
                  <option value="tsv">{copy.formatTsv}</option>
                  <option value="semicolon">{copy.formatSemicolon}</option>
                  <option value="pipe">{copy.formatPipe}</option>
                  <option value="json">{copy.formatJson}</option>
                </ToolSelect>
                <input
                  ref={leftFileInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json"
                  onChange={handleFileChange('left')}
                  className="hidden"
                />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => leftFileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.uploadBtn}</span>
                </ToolButton>
              </div>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  leftLoadRunRef.current += 1
                  setHasUserEdited(true)
                  setLeftText('')
                  setLeftFileName(null)
                  if (leftFileInputRef.current) leftFileInputRef.current.value = ''
                }}
                disabled={!leftText}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearBtn}</span>
              </ToolButton>
            </div>

            <ToolTextarea
              value={leftText}
              onChange={(e) => {
                leftLoadRunRef.current += 1
                setHasUserEdited(true)
                setLeftText(e.target.value)
              }}
              placeholder={localizedPresets[activePreset].left}
              rows={9}
              spellCheck={false}
              className="pt-mono w-full text-xs leading-relaxed"
            />

            <div className="mt-1.5 flex items-center justify-between text-xs text-[var(--pt-ink-muted)]">
              <span>{copy.dropHint}</span>
              {leftTable.parseError && (
                <span className="font-semibold text-[var(--pt-danger)]">
                  {copy.parseErrorPrefix} {leftTable.parseError}
                </span>
              )}
            </div>
          </ToolPanel>
        </div>

        {/* RIGHT PANEL */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragSide('right')
          }}
          onDragLeave={() => setDragSide((prev) => (prev === 'right' ? null : prev))}
          onDrop={handleDrop('right')}
          className={cn(
            'transition-shadow',
            dragSide === 'right' && 'ring-2 ring-[var(--pt-accent)]',
          )}
        >
          <ToolPanel
            eyebrow={copy.rightEyebrow}
            title={rightFileName ? `${copy.rightTitle} · ${rightFileName}` : copy.rightTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolBadge tone={rightTable.parseError ? 'danger' : 'neutral'}>
                  {formatBadgeText(rightTable.format, copy)}
                </ToolBadge>
                {rightTable.columns.length > 0 && (
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {copy.rowsCols(rightTable.rows.length, rightTable.columns.length)}
                  </span>
                )}
              </div>
            }
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolSelect
                  aria-label={`${copy.rightTitle} format`}
                  size="sm"
                  value={rightFormatOverride}
                  onChange={(e) => setRightFormatOverride(e.target.value as FormatOverride)}
                  className="w-auto max-w-full text-xs"
                >
                  <option value="auto">{copy.formatAuto}</option>
                  <option value="csv">{copy.formatCsv}</option>
                  <option value="tsv">{copy.formatTsv}</option>
                  <option value="semicolon">{copy.formatSemicolon}</option>
                  <option value="pipe">{copy.formatPipe}</option>
                  <option value="json">{copy.formatJson}</option>
                </ToolSelect>
                <input
                  ref={rightFileInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json"
                  onChange={handleFileChange('right')}
                  className="hidden"
                />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => rightFileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.uploadBtn}</span>
                </ToolButton>
              </div>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  rightLoadRunRef.current += 1
                  setHasUserEdited(true)
                  setRightText('')
                  setRightFileName(null)
                  if (rightFileInputRef.current) rightFileInputRef.current.value = ''
                }}
                disabled={!rightText}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearBtn}</span>
              </ToolButton>
            </div>

            <ToolTextarea
              value={rightText}
              onChange={(e) => {
                rightLoadRunRef.current += 1
                setHasUserEdited(true)
                setRightText(e.target.value)
              }}
              placeholder={localizedPresets[activePreset].right}
              rows={9}
              spellCheck={false}
              className="pt-mono w-full text-xs leading-relaxed"
            />

            <div className="mt-1.5 flex items-center justify-between text-xs text-[var(--pt-ink-muted)]">
              <span>{copy.dropHint}</span>
              {rightTable.parseError && (
                <span className="font-semibold text-[var(--pt-danger)]">
                  {copy.parseErrorPrefix} {rightTable.parseError}
                </span>
              )}
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* 3. Primary Key & Comparison Rules */}
      <ToolPanel
        eyebrow={copy.rulesEyebrow}
        title={copy.rulesTitle}
        actions={
          topSuggestedKey && (
            <ToolButton variant="ghost" size="sm" onClick={handleAutoPickKey}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {copy.autoSuggestKey}: {topSuggestedKey}
              </span>
            </ToolButton>
          )
        }
      >
        <div className="flex flex-col gap-4">
          {/* Matching Mode + Composite Key Chips */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span className="pt-label">{copy.keyModeLabel}</span>
              </div>
              <div className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                <button
                  type="button"
                  onClick={() => setKeyMode('key')}
                  className={cn(
                    'cursor-pointer px-3 py-1 text-xs font-semibold transition-colors',
                    keyMode === 'key'
                      ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.keyModePrimary}
                </button>
                <button
                  type="button"
                  onClick={() => setKeyMode('index')}
                  className={cn(
                    'cursor-pointer px-3 py-1 text-xs font-semibold transition-colors',
                    keyMode === 'index'
                      ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.keyModeIndex}
                </button>
              </div>
            </div>

            {keyMode === 'key' && (
              <div className="flex flex-col gap-2">
                {diff.schema.commonColumns.length > 0 ? (
                  <>
                    <div className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.compositeKeyHint}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {diff.schema.commonColumns.map((col) => {
                        const keyOrder = effectiveSelectedKeys.indexOf(col)
                        const isSelected = keyOrder >= 0
                        const suggestion = suggestionMap.get(col)
                        const isTop = col === topSuggestedKey
                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() => toggleKeyColumn(col)}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs transition-colors',
                              isSelected
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] font-semibold'
                                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]',
                            )}
                          >
                            {isSelected && (
                              <span className="inline-flex h-4 min-w-4 items-center justify-center bg-black/20 px-1 text-[0.75rem] font-bold">
                                {keyOrder + 1}
                              </span>
                            )}
                            <span>{col}</span>
                            {isTop && !isSelected && (
                              <span className="bg-[var(--pt-accent-soft)] px-1 text-[0.75rem] font-semibold text-[var(--pt-accent)]">
                                ★ {copy.suggestedBadge}
                              </span>
                            )}
                            {suggestion?.isUniqueBoth && !isSelected && !isTop && (
                              <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">100%</span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                    {effectiveSelectedKeys.length === 0 && (
                      <div className="text-xs text-[var(--pt-warning)]">
                        {copy.rowIndexFallbackNotice}
                      </div>
                    )}
                  </>
                ) : (
                  hasData && (
                    <div className="text-xs text-[var(--pt-warning)]">{copy.noCommonCols}</div>
                  )
                )}
              </div>
            )}

            {/* Duplicate Key Warning Banner */}
            {hasDuplicates && diff.effectiveKeyMode === 'key' && (
              <div
                role="alert"
                className="flex flex-col gap-2.5 border border-[var(--pt-warning)] bg-[var(--pt-accent-soft)] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-[var(--pt-warning)]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{copy.dupWarningTitle}</span>
                  </div>
                  {(diff.skippedLeftDuplicateRows > 0 || diff.skippedRightDuplicateRows > 0) && (
                    <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                      {copy.dupSkippedNotice(
                        diff.skippedLeftDuplicateRows,
                        diff.skippedRightDuplicateRows,
                      )}
                    </span>
                  )}
                </div>

                <p className="text-[var(--pt-ink-soft)]">
                  {duplicateStrategy === 'keep-first'
                    ? copy.dupWarningDescFirst
                    : duplicateStrategy === 'keep-last'
                      ? copy.dupWarningDescLast
                      : copy.dupWarningDescPair}
                </p>

                {/* Conflicting keys with exact 1-indexed row numbers (click to filter) */}
                <div className="flex flex-col gap-1.5 pt-mono text-xs">
                  {diff.leftDuplicates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--pt-ink)]">
                        {copy.dupLeftLabel}
                      </span>
                      {diff.leftDuplicates.slice(0, 6).map((d) => (
                        <button
                          key={`left:${d.key}`}
                          type="button"
                          title={copy.dupClickFilterTitle(d.key)}
                          onClick={() => {
                            setFilterMode('all')
                            setSearchQuery(d.key)
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-warning)] bg-[var(--pt-surface-elevated)] px-1.5 py-0.5 text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)]"
                        >
                          <span className="font-bold">
                            {d.key} ×{d.count}
                          </span>
                          <span className="text-[var(--pt-ink-muted)]">
                            ({formatDuplicateRowIndices(d.rowIndices, copy)})
                          </span>
                        </button>
                      ))}
                      {diff.leftDuplicates.length > 6 && (
                        <span className="text-[var(--pt-ink-muted)]">
                          {copy.moreCount(diff.leftDuplicates.length - 6)}
                        </span>
                      )}
                    </div>
                  )}
                  {diff.rightDuplicates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--pt-ink)]">
                        {copy.dupRightLabel}
                      </span>
                      {diff.rightDuplicates.slice(0, 6).map((d) => (
                        <button
                          key={`right:${d.key}`}
                          type="button"
                          title={copy.dupClickFilterTitle(d.key)}
                          onClick={() => {
                            setFilterMode('all')
                            setSearchQuery(d.key)
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-warning)] bg-[var(--pt-surface-elevated)] px-1.5 py-0.5 text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)]"
                        >
                          <span className="font-bold">
                            {d.key} ×{d.count}
                          </span>
                          <span className="text-[var(--pt-ink-muted)]">
                            ({formatDuplicateRowIndices(d.rowIndices, copy)})
                          </span>
                        </button>
                      ))}
                      {diff.rightDuplicates.length > 6 && (
                        <span className="text-[var(--pt-ink-muted)]">
                          {copy.moreCount(diff.rightDuplicates.length - 6)}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Duplicate Strategy Switcher & Quick Remedies */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
                  <span className="pt-label">{copy.dupStrategyLabel}</span>
                  <div className="inline-flex flex-wrap border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                    {(
                      [
                        { id: 'pair-order', label: copy.dupStrategyPair },
                        { id: 'keep-first', label: copy.dupStrategyKeepFirst },
                        { id: 'keep-last', label: copy.dupStrategyKeepLast },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDuplicateStrategy(item.id)}
                        className={cn(
                          'cursor-pointer px-2.5 py-1 text-xs font-semibold transition-colors',
                          duplicateStrategy === item.id
                            ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {diff.suggestedDisambiguatingColumn && (
                    <button
                      type="button"
                      onClick={() => toggleKeyColumn(diff.suggestedDisambiguatingColumn!)}
                      className="cursor-pointer border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-accent)] transition-colors hover:bg-[var(--pt-accent)] hover:text-[var(--pt-accent-ink)]"
                    >
                      {copy.dupAddCompositeBtn(diff.suggestedDisambiguatingColumn)}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setKeyMode('index')}
                    className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                  >
                    {copy.dupSwitchIndexBtn}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Toggles & Numeric Tolerance */}
          <div className="grid grid-cols-1 gap-4 border-t border-[var(--pt-border-subtle)] pt-3.5 md:grid-cols-2">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              <ToolToggle
                checked={trimWhitespace}
                onChange={setTrimWhitespace}
                label={copy.trimWhitespace}
              />
              <ToolToggle
                checked={caseInsensitive}
                onChange={setCaseInsensitive}
                label={copy.caseInsensitive}
              />
              {hasJsonDataset && (
                <ToolToggle
                  checked={flattenJson}
                  onChange={setFlattenJson}
                  label={copy.flattenJson}
                />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="pt-label">{copy.toleranceLabel}</span>
                <span className="text-xs text-[var(--pt-ink-muted)]">
                  {copy.toleranceHint}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'off', label: copy.toleranceOff },
                    { id: '0', label: '0' },
                    { id: '0.001', label: '0.001' },
                    { id: '0.01', label: '0.01' },
                    { id: '0.1', label: '0.1' },
                    { id: 'custom', label: copy.toleranceCustom },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setToleranceMode(item.id)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-xs font-semibold transition-colors',
                      toleranceMode === item.id
                        ? 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
                {toleranceMode === 'custom' && (
                  <ToolInput
                    type="number"
                    min="0"
                    step="any"
                    value={customTolerance}
                    onChange={(e) => setCustomTolerance(e.target.value)}
                    aria-label={copy.toleranceCustom}
                    className="pt-mono w-24 px-2 py-1 text-xs"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Ignore Specific Columns */}
          {ignorableColumns.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-[var(--pt-border-subtle)] pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <EyeOff className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label">{copy.ignoreColsLabel}</span>
                  <span className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.ignoreColsEmpty}
                  </span>
                </div>
                {ignoredColumns.length > 0 && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setIgnoredColumns([])}
                  >
                    {copy.ignoreColsReset} ({ignoredColumns.length})
                  </ToolButton>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ignorableColumns.map((col) => {
                  const isIgnored = ignoredColumns.includes(col)
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => toggleIgnoreColumn(col)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 border px-2 py-0.5 pt-mono text-xs transition-colors',
                        isIgnored
                          ? 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] line-through opacity-75'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]',
                      )}
                    >
                      {isIgnored && <EyeOff className="h-3 w-3 shrink-0" />}
                      <span>{col}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      {/* 4. Schema Diff Banner & Summary StatTiles */}
      {hasData && (
        <ToolPanel eyebrow={copy.summaryEyebrow} title={copy.summaryTitle}>
          {/* Schema Diff Banner */}
          <div className="mb-4 grid grid-cols-1 gap-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3 md:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <span className="pt-label text-[var(--pt-success)]">
                {copy.schemaAdded} ({diff.schema.addedColumns.length})
              </span>
              <div className="flex flex-wrap gap-1">
                {diff.schema.addedColumns.length > 0 ? (
                  diff.schema.addedColumns.map((col) => (
                    <ToolBadge key={col} tone="success">
                      +{col}
                    </ToolBadge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--pt-ink-muted)]">{copy.schemaNone}</span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="pt-label text-[var(--pt-danger)]">
                {copy.schemaRemoved} ({diff.schema.removedColumns.length})
              </span>
              <div className="flex flex-wrap gap-1">
                {diff.schema.removedColumns.length > 0 ? (
                  diff.schema.removedColumns.map((col) => (
                    <ToolBadge key={col} tone="danger">
                      -{col}
                    </ToolBadge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--pt-ink-muted)]">{copy.schemaNone}</span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="pt-label">
                {copy.schemaCommon} ({diff.schema.commonColumns.length})
                {diff.schema.ignoredColumns.length > 0
                  ? ` · ${copy.schemaIgnored} (${diff.schema.ignoredColumns.length})`
                  : ''}
              </span>
              <div className="flex flex-wrap gap-1">
                {diff.schema.commonColumns.length > 0 ? (
                  diff.schema.commonColumns.map((col) => (
                    <ToolBadge key={col} tone="neutral">
                      {col}
                    </ToolBadge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--pt-ink-muted)]">{copy.schemaNone}</span>
                )}
              </div>
            </div>
          </div>

          {/* 6 Summary StatTiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="cursor-pointer text-left transition-opacity hover:opacity-90"
            >
              <StatTile
                label={copy.statTotal}
                value={diff.stats.totalRows}
                sub={
                  diff.stats.reorderedRows > 0
                    ? copy.statReorderedSub(diff.stats.reorderedRows)
                    : undefined
                }
              />
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('added')}
              className="cursor-pointer text-left transition-opacity hover:opacity-90"
            >
              <StatTile label={copy.statAdded} value={`+${diff.stats.addedRows}`} />
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('removed')}
              className="cursor-pointer text-left transition-opacity hover:opacity-90"
            >
              <StatTile label={copy.statRemoved} value={`-${diff.stats.removedRows}`} />
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('modified')}
              className="cursor-pointer text-left transition-opacity hover:opacity-90"
            >
              <StatTile label={copy.statModified} value={`~${diff.stats.modifiedRows}`} />
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('changes')}
              className="cursor-pointer text-left transition-opacity hover:opacity-90"
            >
              <StatTile label={copy.statCells} value={diff.stats.changedCells} />
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('same')}
              className="cursor-pointer text-left transition-opacity hover:opacity-90"
            >
              <StatTile label={copy.statUnchanged} value={diff.stats.unchangedRows} />
            </button>
          </div>

          {diff.stats.addedRows === 0 &&
            diff.stats.removedRows === 0 &&
            diff.stats.modifiedRows === 0 &&
            diff.schema.addedColumns.length === 0 &&
            diff.schema.removedColumns.length === 0 && (
              <div className="mt-3 flex items-center gap-2 border border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] px-3 py-2 text-xs font-medium text-[var(--pt-diff-add-ink)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{copy.identicalNotice}</span>
              </div>
            )}
        </ToolPanel>
      )}

      {/* 5. Interactive Structural Diff Table */}
      <ToolPanel
        eyebrow={copy.diffTableEyebrow}
        title={copy.diffTableTitle}
        actions={
          hasData && (
            <div className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              <button
                type="button"
                onClick={() => setColumnView('all')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors',
                  columnView === 'all'
                    ? 'bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]'
                    : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>{copy.colsAll}</span>
              </button>
              <button
                type="button"
                onClick={() => setColumnView('changed')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors',
                  columnView === 'changed'
                    ? 'bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]'
                    : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{copy.colsChangedOnly}</span>
              </button>
            </div>
          )
        }
      >
        {!hasData ? (
          <div className="flex flex-col items-center justify-center gap-3 border border-dashed border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-6 py-12 text-center">
            <FileSpreadsheet className="h-8 w-8 text-[var(--pt-ink-muted)]" />
            <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.noRowsTitle}</div>
            <p className="max-w-md text-xs text-[var(--pt-ink-muted)]">{copy.noRowsDesc}</p>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => loadPreset('quick-verify')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.quickVerifyEmptyBtn}</span>
            </ToolButton>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Filter Pills & Search Bar */}
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="mr-0.5 h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                {(
                  [
                    { id: 'all', label: copy.filterAll, count: diff.stats.totalRows },
                    {
                      id: 'changes',
                      label: copy.filterChanges,
                      count:
                        diff.stats.addedRows + diff.stats.removedRows + diff.stats.modifiedRows,
                    },
                    { id: 'modified', label: copy.filterModified, count: diff.stats.modifiedRows },
                    { id: 'added', label: copy.filterAdded, count: diff.stats.addedRows },
                    { id: 'removed', label: copy.filterRemoved, count: diff.stats.removedRows },
                    { id: 'same', label: copy.filterSame, count: diff.stats.unchangedRows },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilterMode(item.id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold transition-colors',
                      filterMode === item.id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]',
                    )}
                  >
                    <span>{item.label}</span>
                    <span
                      className={cn(
                        'pt-mono text-[0.75rem]',
                        filterMode === item.id ? 'opacity-85' : 'text-[var(--pt-ink-muted)]',
                      )}
                    >
                      {item.count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
                <ToolInput
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full py-1.5 pr-8 pl-8 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={copy.clearFilters}
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Table Container */}
            {filteredRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-6 py-10 text-center">
                <span className="text-xs text-[var(--pt-ink-muted)]">{copy.noFilterMatches}</span>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFilterMode('all')
                    setSearchQuery('')
                  }}
                >
                  {copy.clearFilters}
                </ToolButton>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                      <tr>
                        <th className="sticky left-0 z-10 border-r border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs font-bold uppercase tracking-wider text-[var(--pt-ink)]">
                          {copy.colStatus}
                        </th>
                        {diff.effectiveKeyMode === 'index' && (
                          <th className="border-r border-[var(--pt-border-subtle)] px-3 py-2 pt-mono text-xs font-bold uppercase tracking-wider text-[var(--pt-ink)]">
                            {copy.colRowIdx}
                          </th>
                        )}
                        {visibleColumns.map((col) => {
                          const isKey = diff.activeKeyColumns.includes(col)
                          const isAdded = diff.schema.addedColumns.includes(col)
                          const isRemoved = diff.schema.removedColumns.includes(col)
                          const isIgnored = diff.schema.ignoredColumns.includes(col)
                          return (
                            <th
                              key={col}
                              className={cn(
                                'whitespace-nowrap border-r border-[var(--pt-border-subtle)] px-3 py-2 pt-mono text-xs font-bold text-[var(--pt-ink)] last:border-r-0',
                                isIgnored && 'opacity-55',
                              )}
                            >
                              <div className="flex items-center gap-1.5">
                                <span>{col}</span>
                                {isKey && (
                                  <span className="bg-[var(--pt-accent)] px-1 py-0.5 text-[0.75rem] font-bold text-[var(--pt-accent-ink)]">
                                    {copy.colBadgeKey}
                                  </span>
                                )}
                                {isAdded && (
                                  <span className="bg-[var(--pt-success)] px-1 py-0.5 text-[0.75rem] font-bold text-[#f5f2ea]">
                                    {copy.colBadgeNew}
                                  </span>
                                )}
                                {isRemoved && (
                                  <span className="bg-[var(--pt-danger)] px-1 py-0.5 text-[0.75rem] font-bold text-[#f5f2ea]">
                                    {copy.colBadgeDel}
                                  </span>
                                )}
                                {isIgnored && (
                                  <span className="border border-[var(--pt-border-subtle)] px-1 py-0.5 text-[0.75rem] text-[var(--pt-ink-muted)]">
                                    {copy.colBadgeIgnored}
                                  </span>
                                )}
                              </div>
                            </th>
                          )
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                      {paginatedRows.map((row) => {
                        const rowBg =
                          row.status === 'added'
                            ? 'bg-[var(--pt-diff-add-bg)]'
                            : row.status === 'removed'
                              ? 'bg-[var(--pt-diff-del-bg)]'
                              : row.status === 'modified'
                                ? 'bg-[var(--pt-surface-elevated)]'
                                : 'bg-[var(--pt-surface)]'

                        const statusTone =
                          row.status === 'added'
                            ? 'success'
                            : row.status === 'removed'
                              ? 'danger'
                              : row.status === 'modified'
                                ? 'accent'
                                : 'neutral'

                        const statusText =
                          row.status === 'added'
                            ? copy.statusAdded
                            : row.status === 'removed'
                              ? copy.statusRemoved
                              : row.status === 'modified'
                                ? copy.statusModified
                                : copy.statusSame

                        return (
                          <tr key={row.id} className={cn(rowBg, 'align-top')}>
                            <td className="sticky left-0 z-10 whitespace-nowrap border-r border-[var(--pt-border-subtle)] bg-inherit px-3 py-2">
                              <div className="flex flex-col items-start gap-1">
                                <ToolBadge tone={statusTone}>{statusText}</ToolBadge>
                                <div className="flex items-center gap-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                                  {row.reordered &&
                                  row.leftRowIndex !== null &&
                                  row.rightRowIndex !== null ? (
                                    <span
                                      title={copy.reorderedTitle(
                                        row.leftRowIndex,
                                        row.rightRowIndex,
                                      )}
                                      className="font-semibold text-[var(--pt-accent)]"
                                    >
                                      #{row.leftRowIndex}→#{row.rightRowIndex}
                                    </span>
                                  ) : (
                                    <span>
                                      #{row.leftRowIndex ?? row.rightRowIndex ?? '-'}
                                    </span>
                                  )}
                                  {row.isDuplicateOccurrence && (
                                    <span className="border border-[var(--pt-warning)] px-1 text-[0.75rem] font-bold text-[var(--pt-warning)]">
                                      dup #{row.occurrence}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {diff.effectiveKeyMode === 'index' && (
                              <td className="whitespace-nowrap border-r border-[var(--pt-border-subtle)] px-3 py-2 pt-mono font-bold text-[var(--pt-ink)]">
                                {row.displayKey}
                              </td>
                            )}

                            {visibleColumns.map((col) => {
                              const cell = getOwnValue(row.cells, col)
                              if (!cell) {
                                return (
                                  <td
                                    key={col}
                                    className="border-r border-[var(--pt-border-subtle)] px-3 py-2 last:border-r-0"
                                  />
                                )
                              }
                              const isKey = diff.activeKeyColumns.includes(col)

                              // Modified cell: inline oldValue → newValue + numeric delta badge
                              if (row.status === 'modified' && cell.changed) {
                                return (
                                  <td
                                    key={col}
                                    className="min-w-[160px] border-r border-[var(--pt-border-subtle)] bg-[var(--pt-accent-soft)] px-3 py-2 pt-mono last:border-r-0"
                                  >
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="inline-block bg-[var(--pt-diff-del-bg)] px-1.5 py-0.5 text-[var(--pt-diff-del-ink)] line-through whitespace-pre-wrap break-words">
                                        {cell.leftValue || copy.emptyCell}
                                      </span>
                                      <ArrowRight className="h-3 w-3 shrink-0 text-[var(--pt-ink-muted)]" />
                                      <span className="inline-block bg-[var(--pt-diff-add-bg)] px-1.5 py-0.5 font-semibold text-[var(--pt-diff-add-ink)] whitespace-pre-wrap break-words">
                                        {cell.rightValue || copy.emptyCell}
                                      </span>
                                    </div>
                                    {cell.numericDelta && (
                                      <div className="mt-1">
                                        <span
                                          className={cn(
                                            'inline-flex items-center gap-1 border px-1.5 py-0.5 text-[0.75rem] font-bold',
                                            cell.numericDelta.direction === 'up'
                                              ? 'border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] text-[var(--pt-diff-add-ink)]'
                                              : cell.numericDelta.direction === 'down'
                                                ? 'border-[var(--pt-danger)] bg-[var(--pt-diff-del-bg)] text-[var(--pt-diff-del-ink)]'
                                                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                                          )}
                                        >
                                          <span>{cell.numericDelta.formattedDiff}</span>
                                          {cell.numericDelta.formattedPct && (
                                            <span>({cell.numericDelta.formattedPct})</span>
                                          )}
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                )
                              }

                              // Added row cell
                              if (row.status === 'added') {
                                return (
                                  <td
                                    key={col}
                                    className={cn(
                                      'border-r border-[var(--pt-border-subtle)] px-3 py-2 pt-mono whitespace-pre-wrap break-words last:border-r-0',
                                      isKey
                                        ? 'font-bold text-[var(--pt-diff-add-ink)]'
                                        : 'text-[var(--pt-diff-add-ink)]',
                                      cell.isIgnored && 'opacity-50',
                                    )}
                                  >
                                    {cell.isRemovedCol ? (
                                      <span className="italic text-[var(--pt-ink-muted)]">
                                        {copy.emptyCell}
                                      </span>
                                    ) : (
                                      cell.rightValue || (
                                        <span className="italic opacity-60">{copy.emptyCell}</span>
                                      )
                                    )}
                                  </td>
                                )
                              }

                              // Removed row cell
                              if (row.status === 'removed') {
                                return (
                                  <td
                                    key={col}
                                    className={cn(
                                      'border-r border-[var(--pt-border-subtle)] px-3 py-2 pt-mono whitespace-pre-wrap break-words last:border-r-0',
                                      isKey
                                        ? 'font-bold text-[var(--pt-diff-del-ink)]'
                                        : 'text-[var(--pt-diff-del-ink)] line-through',
                                      cell.isIgnored && 'opacity-50',
                                    )}
                                  >
                                    {cell.isAddedCol ? (
                                      <span className="italic text-[var(--pt-ink-muted)] no-underline">
                                        {copy.emptyCell}
                                      </span>
                                    ) : (
                                      cell.leftValue || (
                                        <span className="italic opacity-60">{copy.emptyCell}</span>
                                      )
                                    )}
                                  </td>
                                )
                              }

                              // Matched row, added column
                              if (cell.isAddedCol) {
                                return (
                                  <td
                                    key={col}
                                    className={cn(
                                      'border-r border-[var(--pt-border-subtle)] bg-[var(--pt-diff-add-bg)] px-3 py-2 pt-mono text-[var(--pt-diff-add-ink)] whitespace-pre-wrap break-words last:border-r-0',
                                      cell.isIgnored && 'opacity-50',
                                    )}
                                  >
                                    {cell.rightValue || (
                                      <span className="italic opacity-60">{copy.emptyCell}</span>
                                    )}
                                  </td>
                                )
                              }

                              // Matched row, removed column
                              if (cell.isRemovedCol) {
                                return (
                                  <td
                                    key={col}
                                    className={cn(
                                      'border-r border-[var(--pt-border-subtle)] bg-[var(--pt-diff-del-bg)] px-3 py-2 pt-mono text-[var(--pt-diff-del-ink)] line-through whitespace-pre-wrap break-words last:border-r-0',
                                      cell.isIgnored && 'opacity-50',
                                    )}
                                  >
                                    {cell.leftValue || (
                                      <span className="italic opacity-60">{copy.emptyCell}</span>
                                    )}
                                  </td>
                                )
                              }

                              // Unchanged cell
                              return (
                                <td
                                  key={col}
                                  className={cn(
                                    'border-r border-[var(--pt-border-subtle)] px-3 py-2 pt-mono whitespace-pre-wrap break-words last:border-r-0',
                                    isKey
                                      ? 'font-bold text-[var(--pt-ink)]'
                                      : 'text-[var(--pt-ink-soft)]',
                                    cell.isIgnored && 'opacity-45',
                                  )}
                                >
                                  {cell.rightValue || (
                                    <span className="italic text-[var(--pt-ink-muted)]">
                                      {copy.emptyCell}
                                    </span>
                                  )}
                                </td>
                              )
                            })}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                {filteredRows.length > PAGE_SIZE && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                    <span className="pt-mono">
                      {copy.showingRows(
                        (safePage - 1) * PAGE_SIZE + 1,
                        Math.min(safePage * PAGE_SIZE, filteredRows.length),
                        filteredRows.length,
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        {copy.prevPage}
                      </ToolButton>
                      <span className="pt-mono">
                        {safePage} / {totalPages}
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        {copy.nextPage}
                      </ToolButton>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </ToolPanel>

      {/* 6. Exportable Audit Reports */}
      {hasData && (
        <ToolPanel
          eyebrow={copy.exportEyebrow}
          title={copy.exportTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={exportContent} size="sm" />
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDownloadExport}
                disabled={!exportContent}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadBtn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'markdown', label: copy.exportMarkdown, icon: FileText },
                { id: 'csv', label: copy.exportCsv, icon: FileSpreadsheet },
                { id: 'json', label: copy.exportJson, icon: FileCode2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const isActive = exportFormat === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setExportFormat(tab.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {exportContent.length > PREVIEW_CHAR_LIMIT && (
            <div className="mb-2 text-xs text-[var(--pt-warning)]">
              {copy.previewTruncated(exportContent.length)}
            </div>
          )}

          <CodeOutput
            value={previewContent}
            copyable={false}
            className="max-h-96 overflow-auto"
          />
        </ToolPanel>
      )}
    </div>
  )
}
