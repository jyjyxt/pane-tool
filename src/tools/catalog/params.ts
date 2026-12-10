import { findCategory } from '#/tools/categories'
import type { ToolCategoryId } from '#/tools/types'

const MAX_PAGE_PARAM = 10_000
const POSITIVE_INT_RE = /^[1-9]\d*$/

export function parsePageParam(raw: unknown): number | undefined {
  let num: number
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw)) return undefined
    num = raw
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!POSITIVE_INT_RE.test(trimmed)) return undefined
    num = Number(trimmed)
  } else {
    return undefined
  }
  if (!Number.isSafeInteger(num) || num < 2 || num > MAX_PAGE_PARAM) {
    return undefined
  }
  return num
}

export function parseCategory(raw: string | null | undefined): ToolCategoryId | 'all' {
  if (!raw || raw === 'all') return 'all'
  const found = findCategory(raw)
  return found ? found.id : 'all'
}

export function parseCategoryList(raw: unknown): ToolCategoryId[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string' && raw.trim()
      ? raw.split(',')
      : []
  const out: ToolCategoryId[] = []
  for (const item of list) {
    if (typeof item !== 'string') continue
    const found = findCategory(item.trim())
    if (found) out.push(found.id)
  }
  return out
}

export function parseStringList(raw: unknown, maxLen = 500): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string' && raw.trim()
      ? raw.split(',')
      : []
  const out: string[] = []
  for (const item of list) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (trimmed) out.push(trimmed)
    if (out.length >= maxLen) break
  }
  return out
}
