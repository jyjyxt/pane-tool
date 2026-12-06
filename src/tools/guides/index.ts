import { useEffect, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { importWithRetry } from '#/lib/chunkRecovery'
import { catalogRepository } from '#/tools/catalog/repository'
import type { ToolCategoryId } from '#/tools/types'
import { EN_GUIDE_META } from './meta/en'
import type {
  CategoryGuide,
  GuideMetaBundle,
  LocalizedToolGuide,
  ToolGuide,
} from './types'

export { EN_GUIDE_META }
export type { CategoryGuide, GuideMetaBundle, LocalizedToolGuide, ToolGuide }

const metaBundleCache = new Map<LocaleId, GuideMetaBundle>([['en', EN_GUIDE_META]])
const pendingMetaLoads = new Map<LocaleId, Promise<GuideMetaBundle>>()

const toolGuideCache = new Map<string, LocalizedToolGuide>()
const pendingToolGuideLoads = new Map<
  string,
  Promise<LocalizedToolGuide | undefined>
>()

async function loadGuideMetaBundle(locale: LocaleId): Promise<GuideMetaBundle> {
  const cached = metaBundleCache.get(locale)
  if (cached) return cached

  const inflight = pendingMetaLoads.get(locale)
  if (inflight) return inflight

  const promise = (async () => {
    let loaded: GuideMetaBundle
    if (locale === 'zh-CN') {
      const mod = await importWithRetry(() => import('./meta/zh-CN'))
      loaded = mod.ZH_CN_GUIDE_META
    } else if (locale === 'ja') {
      const mod = await importWithRetry(() => import('./meta/ja'))
      loaded = mod.JA_GUIDE_META
    } else {
      loaded = EN_GUIDE_META
    }
    metaBundleCache.set(locale, loaded)
    return loaded
  })().finally(() => {
    pendingMetaLoads.delete(locale)
  })

  pendingMetaLoads.set(locale, promise)
  return promise
}

export function getCachedToolGuideEntry(
  toolId: string,
): LocalizedToolGuide | undefined {
  return toolGuideCache.get(toolId)
}

/**
 * Loads a single tool's localized guide from the catalog repository
 * (SQLite on server, `/api/catalog/tools/$toolId` on client).
 * Zero per-tool guide chunks are bundled by Vite, allowing seamless scaling to 5k+ tools.
 */
export async function loadToolGuideEntry(
  toolId: string,
): Promise<LocalizedToolGuide | undefined> {
  const cached = toolGuideCache.get(toolId)
  if (cached) return cached

  const inflight = pendingToolGuideLoads.get(toolId)
  if (inflight) return inflight

  const promise = catalogRepository
    .getToolGuide(toolId)
    .then((entry) => {
      if (entry) toolGuideCache.set(toolId, entry)
      return entry
    })
    .finally(() => {
      pendingToolGuideLoads.delete(toolId)
    })

  pendingToolGuideLoads.set(toolId, promise)
  return promise
}

export function getEnglishCategoryGuide(
  categoryId: ToolCategoryId,
): CategoryGuide | undefined {
  return EN_GUIDE_META.categories[categoryId]
}

export function useGuideMeta(): GuideMetaBundle {
  const { locale } = useI18n()
  const [bundle, setBundle] = useState<GuideMetaBundle>(
    () => metaBundleCache.get(locale) ?? EN_GUIDE_META,
  )

  useEffect(() => {
    const cached = metaBundleCache.get(locale)
    if (cached) {
      setBundle(cached)
      return
    }

    let cancelled = false
    void loadGuideMetaBundle(locale).then((next) => {
      if (!cancelled) setBundle(next)
    })
    return () => {
      cancelled = true
    }
  }, [locale])

  return bundle
}

export function useToolGuide(
  toolId: string,
  initialEntry?: LocalizedToolGuide,
): ToolGuide | undefined {
  const { locale } = useI18n()
  const [loadedState, setLoadedState] = useState<{
    toolId: string
    entry: LocalizedToolGuide | undefined
  }>(() => {
    const seed = initialEntry ?? toolGuideCache.get(toolId)
    if (seed) {
      toolGuideCache.set(toolId, seed)
    }
    return { toolId, entry: seed }
  })

  const resolvedEntry =
    initialEntry ??
    (loadedState.toolId === toolId ? loadedState.entry : toolGuideCache.get(toolId))

  useEffect(() => {
    if (initialEntry) {
      toolGuideCache.set(toolId, initialEntry)
      setLoadedState({ toolId, entry: initialEntry })
      return
    }

    const cached = toolGuideCache.get(toolId)
    if (cached) {
      setLoadedState({ toolId, entry: cached })
      return
    }

    let cancelled = false
    void loadToolGuideEntry(toolId).then((entry) => {
      if (!cancelled) {
        setLoadedState({ toolId, entry })
      }
    })
    return () => {
      cancelled = true
    }
  }, [toolId, initialEntry])

  return resolvedEntry?.[locale] ?? resolvedEntry?.en
}
