import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Bookmark, Sparkles, Upload } from 'lucide-react'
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

const MAX_DESKTOP_NEW_RELEASES = 8
const MAX_MOBILE_NEW_RELEASES = 3

const NEW_RELEASES_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    badgeCount: (n: number) => string
    newTag: string
    dropToOpen: string
    tryNow: string
  }
> = {
  en: {
    eyebrow: 'Fresh Off the Bench · Latest Local Tools',
    title: 'Just Shipped',
    badgeCount: (n) => `${n} NEW`,
    newTag: 'NEW',
    dropToOpen: 'Drop to open here',
    tryNow: 'Try Now',
  },
  'zh-CN': {
    eyebrow: '近期上新 · 最新发布的纯本地工具',
    title: '新上工具精选',
    badgeCount: (n) => `最新 ${n} 款`,
    newTag: 'NEW',
    dropToOpen: '松手直接用此工具打开',
    tryNow: '立即试用',
  },
  ja: {
    eyebrow: '新着リリース · 最新のローカルツール',
    title: '新着ツール',
    badgeCount: (n) => `新着 ${n} 件`,
    newTag: 'NEW',
    dropToOpen: 'ドロップしてすぐ開く',
    tryNow: '今すぐ試す',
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
        .slice(0, MAX_DESKTOP_NEW_RELEASES),
    [tools, isToolVisible],
  )

  if (displayedTools.length === 0) return null

  const mobileCount = Math.min(displayedTools.length, MAX_MOBILE_NEW_RELEASES)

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
              <span className="sm:hidden">{copy.badgeCount(mobileCount)}</span>
              <span className="hidden sm:inline">
                {copy.badgeCount(displayedTools.length)}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Responsive Spotlight Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {displayedTools.map((tool, index) => {
          const catCopy = getCategoryCopy(tool.category)
          const cat = getCategory(tool.category)
          const toolCopy = getToolCopy(tool)
          const fav = isFavorite(tool.id)
          const isDragOver = hoveredId === tool.id
          const hideOnMobile = index >= MAX_MOBILE_NEW_RELEASES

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
              className={`pt-tool-card group relative ${
                hideOnMobile ? 'hidden sm:flex' : 'flex'
              } flex-col justify-between overflow-hidden p-3.5 transition-all sm:p-4 ${
                isDragOver
                  ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]'
                  : ''
              }`}
            >
              {isDragOver && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--pt-surface-elevated)]/92 backdrop-blur-[1px]">
                  <div
                    className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-3 py-1.5 pt-mono text-xs font-bold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{copy.dropToOpen}</span>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to="/tools/$toolId"
                    params={{ toolId: tool.id }}
                    className="flex min-w-0 flex-1 items-start gap-2.5"
                  >
                    <div className="pt-icon-box flex h-9 w-9 shrink-0 items-center justify-center transition-colors group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                      <ToolIcon
                        name={tool.iconName}
                        className="h-4.5 w-4.5 stroke-[1.7]"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 pt-mono text-[0.7rem] font-bold tracking-[0.1em] uppercase">
                        <span
                          className="inline-flex items-center bg-[var(--pt-accent)] px-1.5 py-0.25 text-[0.65rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)]"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          {copy.newTag}
                        </span>
                        <span className="text-[var(--pt-accent)]">{tool.code}</span>
                        <span className="text-[var(--pt-ink-muted)]">·</span>
                        <span className="truncate text-[var(--pt-ink-muted)]">
                          {catCopy.shortName || cat.shortName}
                        </span>
                      </div>
                      <h3 className="pt-display mt-1 text-base font-bold leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                        {toolCopy?.name ?? tool.name}
                      </h3>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(tool.id)}
                    title={
                      fav
                        ? messages.common.removeBookmark
                        : messages.common.saveTool
                    }
                    className={`pt-bookmark-btn cursor-pointer p-1 transition-colors ${
                      fav
                        ? 'text-[var(--pt-accent)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <Link
                  to="/tools/$toolId"
                  params={{ toolId: tool.id }}
                  className="mt-2.5 block"
                >
                  <p className="line-clamp-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                    {toolCopy?.description ?? tool.description}
                  </p>
                </Link>
              </div>

              <Link
                to="/tools/$toolId"
                params={{ toolId: tool.id }}
                className="mt-3 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-[0.72rem] font-semibold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase group-hover:text-[var(--pt-accent)]"
              >
                <span>{copy.tryNow}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          )
        })}
      </div>
    </section>
  )
}
