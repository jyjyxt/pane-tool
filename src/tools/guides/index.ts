import { useEffect, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { importWithRetry } from '#/lib/chunkRecovery'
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
  guideEntry?: LocalizedToolGuide,
): ToolGuide | undefined {
  const { locale } = useI18n()
  return guideEntry?.[locale] ?? guideEntry?.en
}
