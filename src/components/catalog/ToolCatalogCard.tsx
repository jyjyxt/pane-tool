import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, Bookmark, Upload } from 'lucide-react'
import { useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { ToolIcon } from '#/tools/icons'
import { hasDroppedFiles } from '#/tools/omni/dropFiles'
import { relayDropToTool } from '#/tools/omni/dropToTool'
import type { ToolSummary } from '#/tools/types'

interface ToolCatalogCardProps {
  tool: ToolSummary
  name: string
  description: string
  categoryLabel: string
  showCategoryMeta: boolean
  isNew: boolean
  isFavorite: boolean
  onToggleFavorite: (toolId: string) => void
  bookmarkLabel: string
  dropToOpenLabel: string
  headingAs?: 'h2' | 'h3'
  compact?: boolean
  className?: string
}

export function ToolCatalogCard({
  tool,
  name,
  description,
  categoryLabel,
  showCategoryMeta,
  isNew,
  isFavorite,
  onToggleFavorite,
  bookmarkLabel,
  dropToOpenLabel,
  headingAs = 'h3',
  compact = false,
  className,
}: ToolCatalogCardProps) {
  const navigate = useNavigate()
  const [isDragOver, setIsDragOver] = useState(false)
  const Heading = headingAs

  return (
    <div
      data-saved={isFavorite ? 'true' : 'false'}
      data-pt-dropzone="tool-card"
      onDragOver={(e) => {
        if (!hasDroppedFiles(e.dataTransfer)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        if (!isDragOver) setIsDragOver(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setIsDragOver(false)
      }}
      onDrop={(e) => {
        if (!hasDroppedFiles(e.dataTransfer)) return
        // Intentionally do not stopPropagation so OmniDropOverlay resets its dock cleanly
        e.preventDefault()
        setIsDragOver(false)
        void relayDropToTool({
          dataTransfer: e.dataTransfer,
          toolId: tool.id,
          category: tool.category,
          navigate,
        })
      }}
      className={cn(
        'pt-tool-card group relative flex flex-col overflow-hidden p-3.5 transition-all sm:p-4',
        isDragOver && 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]',
        className,
      )}
    >
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[var(--pt-surface-elevated)]/92 backdrop-blur-[1px]">
          <div
            className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-3 py-1.5 pt-mono text-xs font-bold text-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{dropToOpenLabel}</span>
          </div>
        </div>
      )}

      <div className={cn('flex items-start justify-between', compact ? 'gap-2' : 'gap-2.5')}>
        <div className={cn('flex min-w-0 flex-1 items-start', compact ? 'gap-2.5' : 'gap-3')}>
          <div
            className={cn(
              'pt-icon-box flex shrink-0 items-center justify-center transition-all duration-200 group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]',
              compact ? 'h-9 w-9' : 'h-10 w-10',
            )}
          >
            <ToolIcon
              name={tool.iconName}
              className={cn(
                'transition-transform duration-200 group-hover:scale-105',
                compact ? 'h-4.5 w-4.5 stroke-[1.7]' : 'h-5 w-5 stroke-[1.6]',
              )}
            />
          </div>

          <div
            className={cn(
              'flex min-w-0 flex-1 flex-col justify-center',
              !compact && 'min-h-10',
            )}
          >
            {showCategoryMeta && (
              <div className="mb-0.5 flex flex-wrap items-center gap-1.5 pt-mono text-[0.7rem] font-bold tracking-[0.1em] uppercase">
                {isNew && (
                  <span
                    className="inline-flex items-center bg-[var(--pt-accent)] px-1.5 py-0.25 text-[0.625rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    NEW
                  </span>
                )}
                <span className="truncate text-[var(--pt-ink-muted)]">
                  {categoryLabel}
                </span>
              </div>
            )}

            <Heading
              className={cn(
                'pt-display font-bold leading-snug text-[var(--pt-ink)] transition-colors group-hover:text-[var(--pt-accent)]',
                compact ? 'text-base' : 'text-[1.03rem] sm:text-[1.06rem]',
              )}
            >
              <Link
                to="/tools/$toolId"
                params={{ toolId: tool.id }}
                className="pt-card-link after:absolute after:inset-0 after:z-[1] after:content-[''] focus:outline-none"
              >
                {name}
              </Link>
              {!showCategoryMeta && isNew && (
                <span
                  className="ml-1.5 inline-flex items-center align-middle bg-[var(--pt-accent)] px-1.5 py-0.25 pt-mono text-[0.625rem] font-extrabold tracking-[0.14em] text-[var(--pt-accent-ink)] uppercase"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  NEW
                </span>
              )}
            </Heading>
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
            onClick={() => onToggleFavorite(tool.id)}
            aria-label={bookmarkLabel}
            aria-pressed={isFavorite}
            title={bookmarkLabel}
            className={cn(
              'pt-bookmark-btn relative z-10 flex h-7 w-7 cursor-pointer items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]',
              isFavorite
                ? 'text-[var(--pt-accent)]'
                : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
            )}
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
          >
            <Bookmark
              className={cn(
                compact ? 'h-3.5 w-3.5' : 'h-4 w-4',
                isFavorite && 'fill-current',
              )}
            />
          </button>
        </div>
      </div>

      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
        {description}
      </p>
    </div>
  )
}
