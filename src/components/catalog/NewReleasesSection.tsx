import { Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ToolCatalogCard } from '#/components/catalog/ToolCatalogCard'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useToolboxStore } from '#/store/useToolboxStore'
import { catalogRepository } from '#/tools/catalog/repository'
import type { ToolSummary } from '#/tools/types'

const MAX_NEW_RELEASES = 8

const NEW_RELEASES_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    badgeCount: (n: number) => string
    dropToOpen: string
  }
> = {
  en: {
    eyebrow: 'Fresh Off the Bench · Latest Local Tools',
    title: 'Just Shipped',
    badgeCount: (n) => `${n} NEW`,
    dropToOpen: 'Drop to open here',
  },
  'zh-CN': {
    eyebrow: '近期上新 · 最新发布的纯本地工具',
    title: '新上工具精选',
    badgeCount: (n) => `最新 ${n} 款`,
    dropToOpen: '松手直接用此工具打开',
  },
  ja: {
    eyebrow: '新着リリース · 最新のローカルツール',
    title: '新着ツール',
    badgeCount: (n) => `新着 ${n} 件`,
    dropToOpen: 'ドロップしてすぐ開く',
  },
}

export function NewReleasesSection({
  initialTools,
}: {
  initialTools: readonly ToolSummary[]
}) {
  const { locale, messages, getCategoryCopy, getToolCopy } = useI18n()
  const copy = useLocalizedCopy(NEW_RELEASES_COPY)
  const { isToolVisible, isFavorite, toggleFavorite } = useToolboxStore()
  const [tools, setTools] = useState<readonly ToolSummary[]>(initialTools)

  useEffect(() => {
    setTools(initialTools)
  }, [initialTools])

  // Hydrate localized tool metadata for non-English locales (SSR strips non-English i18n)
  useEffect(() => {
    if (locale === 'en') return
    if (!tools.some((t) => !t.i18n?.[locale])) return
    let cancelled = false
    void catalogRepository
      .getOverview()
      .then((ov) => {
        if (!cancelled && ov.newTools && ov.newTools.length > 0) {
          setTools(ov.newTools)
        }
      })
      .catch(() => {
        // keep English fallback on error
      })
    return () => {
      cancelled = true
    }
  }, [locale, tools])

  const displayedTools = useMemo(
    () =>
      tools
        .filter((t) => isToolVisible(t.id, t.category))
        .slice(0, MAX_NEW_RELEASES),
    [tools, isToolVisible],
  )

  if (displayedTools.length === 0) return null

  return (
    <section className="space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="pt-mono inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {copy.eyebrow}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2.5">
            <h2 className="pt-display text-xl font-bold text-[var(--pt-ink)] sm:text-2xl">
              {copy.title}
            </h2>
            <span
              className="inline-flex items-center bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[0.75rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)] uppercase"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {copy.badgeCount(displayedTools.length)}
            </span>
          </div>
        </div>
      </div>

      {/* Responsive Spotlight Cards: swipe strip on mobile, grid on sm+ (all links stay visible) */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 sm:grid sm:grid-cols-2 sm:gap-3.5 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
        {displayedTools.map((tool) => {
          const catCopy = getCategoryCopy(tool.category)
          const toolCopy = getToolCopy(tool)
          const fav = isFavorite(tool.id)

          return (
            <ToolCatalogCard
              key={tool.id}
              tool={tool}
              name={toolCopy?.name ?? tool.name}
              description={toolCopy?.description ?? tool.description}
              categoryLabel={catCopy.shortName}
              showCategoryMeta
              isNew
              isFavorite={fav}
              onToggleFavorite={toggleFavorite}
              bookmarkLabel={
                fav ? messages.common.removeBookmark : messages.common.saveTool
              }
              dropToOpenLabel={copy.dropToOpen}
              headingAs="h3"
              compact
              className="w-[280px] shrink-0 snap-start sm:w-auto sm:shrink"
            />
          )
        })}
      </div>
    </section>
  )
}
