import { useEffect, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { importWithRetry } from '#/lib/chunkRecovery'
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

const toolGuideModules = import.meta.glob<{ default: LocalizedToolGuide }>(
  './tools/*.ts',
)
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

export async function loadToolGuideEntry(
  toolId: string,
  options?: { reloadOnChunkError?: boolean; targetHref?: string },
): Promise<LocalizedToolGuide | undefined> {
  const cached = toolGuideCache.get(toolId)
  if (cached) return cached

  const inflight = pendingToolGuideLoads.get(toolId)
  if (inflight) return inflight

  const loader = toolGuideModules[`./tools/${toolId}.ts`]
  if (!loader) return undefined

  const promise = importWithRetry(loader, options)
    .then((mod) => {
      const entry = mod.default
      toolGuideCache.set(toolId, entry)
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

/**
 * Returns the active locale's guide labels & category summaries.
 * Uses English synchronously during SSR and initial hydration for zero layout shift,
 * and lazy-loads zh-CN / ja metadata strictly on demand.
 */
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

/**
 * Returns the localized guide for a single tool.
 * When `initialEntry` is supplied by the route loader, SSR and hydration are synchronous
 * and switching languages is instant without fetching any other tool's guide.
 */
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
