import { findCategory } from '#/tools/categories'
import type { ToolCategoryId } from '#/tools/types'

export function parsePageParam(raw: unknown): number | undefined {
  const num = Number(raw)
  if (!Number.isFinite(num) || num <= 1) return undefined
  return Math.floor(num)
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
