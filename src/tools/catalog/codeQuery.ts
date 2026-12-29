export interface ParsedToolCodeQuery {
  /** Canonical padded code, e.g. "V-04" or "V-24" */
  canonical: string
  /** Compact lowercase form as typed without separator, e.g. "v4", "v04", "v24" */
  compactLower: string
  /**
   * True when the user unambiguously typed a code (includes hyphen/space or 2+ digits,
   * e.g. "v-24", "v24", "v-04", "v04", "v-4", "v 24").
   * False for short unpadded forms like "v4" or "a4" that can collide with real words.
   */
  isExplicit: boolean
}

/**
 * Generates searchable code aliases for a canonical tool code.
 * Examples:
 * - "V-24" -> ["V-24", "V24"]
 * - "V-04" -> ["V-04", "V04", "V-4", "V4"]
 */
export function buildToolCodeAliases(code: string): string[] {
  const trimmed = code.trim()
  if (!trimmed) return []
  const aliases = [trimmed]
  const match = trimmed.match(/^([A-Za-z]+)-(\d+)$/)
  if (match) {
    const prefix = match[1]
    const numStr = match[2]
    const compact = `${prefix}${numStr}`
    if (!aliases.includes(compact)) aliases.push(compact)
    const unpadded = numStr.replace(/^0+(?=\d)/, '')
    if (unpadded !== numStr) {
      aliases.push(`${prefix}-${unpadded}`, `${prefix}${unpadded}`)
    }
  } else if (trimmed.includes('-')) {
    aliases.push(trimmed.replace(/-/g, ''))
  }
  return aliases
}

/**
 * Parses a raw search query that looks like a tool code reference.
 * Returns null for multi-word queries or non-code text (e.g. "uuid v4").
 */
export function parseToolCodeQuery(rawQuery: string): ParsedToolCodeQuery | null {
  const trimmed = rawQuery.trim()
  const match = trimmed.match(/^([A-Za-z]+)([-\s]?)(\d{1,4})$/)
  if (!match) return null
  const prefix = match[1].toUpperCase()
  const sep = match[2]
  const numStr = match[3]
  const num = Number(numStr)
  if (!Number.isInteger(num) || num <= 0) return null
  const padded = String(num).padStart(2, '0')
  return {
    canonical: `${prefix}-${padded}`,
    compactLower: `${prefix}${numStr}`.toLowerCase(),
    isExplicit: sep.length > 0 || numStr.length >= 2,
  }
}
