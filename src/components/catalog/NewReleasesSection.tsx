import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, Bookmark, Sparkles, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useToolboxStore } from '#/store/useToolboxStore'
import { catalogRepository } from '#/tools/catalog/repository'
import { getCategory } from '#/tools/categories'
import { ToolIcon } from '#/tools/icons'
import { hasDroppedFiles } from '#/tools/omni/dropFiles'
import { relayDropToTool } from '#/tools/omni/dropToTool'
import type { ToolSummary } from '#/tools/types'

const MAX_NEW_RELEASES = 8

const NEW_RELEASES_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    badgeCount: (n: number) => string
    newTag: string
    dropToOpen: string
  }
> = {
  en: {
    eyebrow: 'Fresh Off the Bench · Latest Local Tools',
    title: 'Just Shipped',
    badgeCount: (n) => `${n} NEW`,
    newTag: 'NEW',
    dropToOpen: 'Drop to open here',
  },
  'zh-CN': {
    eyebrow: '近期上新 · 最新发布的纯本地工具',
    title: '新上工具精选',
    badgeCount: (n) => `最新 ${n} 款`,
    newTag: 'NEW',
    dropToOpen: '松手直接用此工具打开',
  },
  ja: {
    eyebrow: '新着リリース · 最新のローカルツール',
    title: '新着ツール',
    badgeCount: (n) => `新着 ${n} 件`,
    newTag: 'NEW',
    dropToOpen: 'ドロップしてすぐ開く',
  },
}

export function NewReleasesSection({
  initialTools,
}: {
  initialTools: readonly ToolSummary[]
}) {
  const navigate = useNavigate()
  const { locale, messages, getCategoryCopy, getToolCopy } = useI18n()
  const copy = useLocalizedCopy(NEW_RELEASES_COPY)
  const { isToolVisible, isFavorite, toggleFavorite } = useToolboxStore()
  const [tools, setTools] = useState<readonly ToolSummary[]>(initialTools)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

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
              className="inline-flex items-center bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[0.7rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)] uppercase"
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
          const cat = getCategory(tool.category)
          const toolCopy = getToolCopy(tool)
          const fav = isFavorite(tool.id)
          const isDragOver = hoveredId === tool.id

          return (
            <div
              key={tool.id}
              data-saved={fav ? 'true' : 'false'}
              data-pt-dropzone="tool-card"
              onDragOver={(e) => {
                if (!hasDroppedFiles(e.dataTransfer)) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'copy'
                if (hoveredId !== tool.id) setHoveredId(tool.id)
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                setHoveredId((prev) => (prev === tool.id ? null : prev))
              }}
              onDrop={(e) => {
                if (!hasDroppedFiles(e.dataTransfer)) return
                e.preventDefault()
                setHoveredId(null)
                void relayDropToTool({
                  dataTransfer: e.dataTransfer,
                  toolId: tool.id,
                  category: tool.category,
                  navigate,
                })
              }}
              className={`pt-tool-card group relative flex w-[280px] shrink-0 snap-start flex-col overflow-hidden p-3.5 transition-all sm:w-auto sm:shrink sm:p-4 ${
                isDragOver
                  ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]'
                  : ''
              }`}
            >
              {isDragOver && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[var(--pt-surface-elevated)]/92 backdrop-blur-[1px]">
                  <div
                    className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-3 py-1.5 pt-mono text-xs font-bold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{copy.dropToOpen}</span>
                  </div>
                </div>
              )}

              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <div className="pt-icon-box flex h-9 w-9 shrink-0 items-center justify-center transition-all duration-200 group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                    <ToolIcon
                      name={tool.iconName}
                      className="h-4.5 w-4.5 stroke-[1.7] transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 pt-mono text-[0.7rem] font-bold tracking-[0.1em] uppercase">
                      <span
                        className="inline-flex items-center bg-[var(--pt-accent)] px-1.5 py-0.25 text-[0.625rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)]"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {copy.newTag}
                      </span>
                      <span className="truncate text-[var(--pt-ink-muted)]">
                        {catCopy.shortName || cat.shortName}
                      </span>
                    </div>
                    <h3 className="pt-display mt-0.5 text-base font-bold leading-snug text-[var(--pt-ink)] transition-colors group-hover:text-[var(--pt-accent)]">
                      <Link
                        to="/tools/$toolId"
                        params={{ toolId: tool.id }}
                        className="pt-card-link after:absolute after:inset-0 after:z-[1] after:content-[''] focus:outline-none"
                      >
                        {toolCopy?.name ?? tool.name}
                      </Link>
                    </h3>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="pt-card-code-flip pt-mono text-[0.7rem] font-bold tracking-[0.08em] uppercase"
                  >
                    <span className="pt-card-code-face">{tool.code}</span>
                    <span className="pt-card-launch-face">
                      <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.2]" />
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(tool.id)}
                    aria-label={
                      fav
                        ? messages.common.removeBookmark
                        : messages.common.saveTool
                    }
                    aria-pressed={fav}
                    title={
                      fav
                        ? messages.common.removeBookmark
                        : messages.common.saveTool
                    }
                    className={`pt-bookmark-btn relative z-10 flex h-7 w-7 cursor-pointer items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)] ${
                      fav
                        ? 'text-[var(--pt-accent)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-btn)' }}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {toolCopy?.description ?? tool.description}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
