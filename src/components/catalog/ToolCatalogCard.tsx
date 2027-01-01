import { Link, useNavigate } from '@tanstack/react-router'
import { Bookmark, Upload } from 'lucide-react'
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
  isFavorite: boolean
  onToggleFavorite: (toolId: string) => void
  bookmarkLabel: string
  dropToOpenLabel: string
  headingAs?: 'h2' | 'h3'
  className?: string
}

export function ToolCatalogCard({
  tool,
  name,
  description,
  isFavorite,
  onToggleFavorite,
  bookmarkLabel,
  dropToOpenLabel,
  headingAs = 'h3',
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
        'pt-tool-card group relative flex min-w-0 flex-col gap-1.5 overflow-hidden p-3.5 sm:p-4',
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

      <div className="flex items-start gap-2">
        <ToolIcon
          name={tool.iconName}
          className="mt-0.5 size-5 shrink-0 stroke-[1.6] text-[var(--pt-ink)] transition-colors group-hover:text-[var(--pt-accent)]"
        />
        <Heading className="pt-display line-clamp-2 min-w-0 flex-1 text-base leading-snug font-semibold text-[var(--pt-ink)] transition-colors group-hover:text-[var(--pt-accent)]">
          <Link
            to="/tools/$toolId"
            params={{ toolId: tool.id }}
            className="pt-card-link after:absolute after:inset-0 after:z-[1] after:content-[''] focus:outline-none"
          >
            {name}
          </Link>
        </Heading>

        <span
          aria-hidden="true"
          className="pt-mono mt-0.5 shrink-0 text-[0.75rem] tabular-nums text-[var(--pt-ink-muted)]"
        >
          {tool.code}
        </span>
        <button
          type="button"
          onClick={() => onToggleFavorite(tool.id)}
          aria-label={bookmarkLabel}
          aria-pressed={isFavorite}
          title={bookmarkLabel}
          className={cn(
            'pt-bookmark-btn relative z-10 -my-1 -mr-1.5 flex size-8 shrink-0 cursor-pointer items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]',
            isFavorite
              ? 'text-[var(--pt-accent)]'
              : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
          )}
          style={{ borderRadius: 'var(--pt-radius-btn)' }}
        >
          <Bookmark className={cn('size-4 stroke-[1.6]', isFavorite && 'fill-current')} />
        </button>
      </div>

      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
        {description}
      </p>
    </div>
  )
}
