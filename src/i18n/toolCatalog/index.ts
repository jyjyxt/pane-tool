import { importWithRetry } from '#/lib/chunkRecovery'
import type { LocaleId, LocalizedTool } from '#/i18n/types'
import enToolCatalog from './en.json'

export type ToolCatalogDictionary = Record<string, LocalizedTool>

const EN_TOOL_CATALOG = enToolCatalog as ToolCatalogDictionary

const catalogCache = new Map<LocaleId, ToolCatalogDictionary>([
  ['en', EN_TOOL_CATALOG],
])
const pendingLoads = new Map<LocaleId, Promise<ToolCatalogDictionary>>()

export function getCachedToolCatalog(locale: LocaleId): ToolCatalogDictionary | undefined {
  return catalogCache.get(locale)
}

export function getEnglishToolCatalog(): ToolCatalogDictionary {
  return EN_TOOL_CATALOG
}

/**
 * Lazy-loads the localized tool catalog dictionary for a locale.
 * In Phase 2, tool copy will be delivered per-page/per-query from D1/R2
 * rather than loading a whole-locale dictionary in the browser.
 */
export async function loadToolCatalog(locale: LocaleId): Promise<ToolCatalogDictionary> {
  const cached = catalogCache.get(locale)
  if (cached) return cached

  const inflight = pendingLoads.get(locale)
  if (inflight) return inflight

  const promise = (async () => {
    let loaded: ToolCatalogDictionary
    if (locale === 'zh-CN') {
      const mod = await importWithRetry(() => import('./zh-CN.json'))
      loaded = mod.default as ToolCatalogDictionary
    } else if (locale === 'ja') {
      const mod = await importWithRetry(() => import('./ja.json'))
      loaded = mod.default as ToolCatalogDictionary
    } else {
      loaded = EN_TOOL_CATALOG
    }
    catalogCache.set(locale, loaded)
    return loaded
  })().finally(() => {
    pendingLoads.delete(locale)
  })

  pendingLoads.set(locale, promise)
  return promise
}
