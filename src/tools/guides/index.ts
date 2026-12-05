import { useEffect, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import type { ToolCategoryId } from '#/tools/types'
import { EN_GUIDES } from './en'
import type { CategoryGuide, GuideLocaleBundle, ToolGuide } from './types'

export { EN_GUIDES }
export type { CategoryGuide, GuideLocaleBundle, ToolGuide }

const bundleCache = new Map<LocaleId, GuideLocaleBundle>([['en', EN_GUIDES]])

async function loadGuideBundle(locale: LocaleId): Promise<GuideLocaleBundle> {
  const cached = bundleCache.get(locale)
  if (cached) return cached

  let loaded: GuideLocaleBundle
  if (locale === 'zh-CN') {
    const mod = await import('./zh-CN')
    loaded = mod.ZH_CN_GUIDES
  } else if (locale === 'ja') {
    const mod = await import('./ja')
    loaded = mod.JA_GUIDES
  } else {
    loaded = EN_GUIDES
  }

  bundleCache.set(locale, loaded)
  return loaded
}

export function getEnglishToolGuide(toolId: string): ToolGuide | undefined {
  return EN_GUIDES.tools[toolId]
}

export function getEnglishCategoryGuide(
  categoryId: ToolCategoryId,
): CategoryGuide | undefined {
  return EN_GUIDES.categories[categoryId]
}

/**
 * Returns the active locale's guide bundle.
 * Uses English synchronously during SSR and default hydration for zero layout shift,
 * and lazy-loads zh-CN / ja chunks strictly on demand.
 */
export function useGuideBundle(): GuideLocaleBundle {
  const { locale } = useI18n()
  const [bundle, setBundle] = useState<GuideLocaleBundle>(
    () => bundleCache.get(locale) ?? EN_GUIDES,
  )

  useEffect(() => {
    const cached = bundleCache.get(locale)
    if (cached) {
      setBundle(cached)
      return
    }

    let cancelled = false
    void loadGuideBundle(locale).then((next) => {
      if (!cancelled) setBundle(next)
    })
    return () => {
      cancelled = true
    }
  }, [locale])

  return bundle
}
