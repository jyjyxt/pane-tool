import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, Palette, Search, Star, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import { TOOLS } from '#/tools/registry'
import { getCategory } from '#/tools/categories'

export function CommandPalette() {
  const { commandOpen, setCommandOpen, isFavorite } = useToolboxStore()
  const { themeId, themes, setThemeId } = useTheme()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (commandOpen) {
      setQuery('')
      setSelectedIdx(0)
      window.setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [commandOpen])

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return TOOLS
    return TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q)) ||
        getCategory(t.category).name.toLowerCase().includes(q),
    )
  }, [query])

  useEffect(() => {
    setSelectedIdx(0)
  }, [query])

  if (!commandOpen) return null

  const openTool = (toolId: string) => {
    setCommandOpen(false)
    navigate({ to: '/tools/$toolId', params: { toolId } })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[10vh] backdrop-blur-[2px]"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden border-2 border-[var(--pt-border-strong)] bg-[var(--pt-surface)] shadow-2xl"
        style={{ borderRadius: 'var(--pt-radius-card)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSelectedIdx((i) => Math.min(i + 1, Math.max(0, filteredTools.length - 1)))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSelectedIdx((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter' && filteredTools[selectedIdx]) {
                e.preventDefault()
                openTool(filteredTools[selectedIdx].id)
              }
            }}
            placeholder="Jump to tool, booth code (A-01), or keyword…"
            className="w-full bg-transparent pt-mono text-sm text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            aria-label="Close quick jump"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Theme Switch Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-2">
          <span className="pt-label flex items-center gap-1.5">
            <Palette className="h-3 w-3" />
            Switch Visual Style
          </span>
          <div className="flex items-center gap-1.5">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors ${
                  t.id === themeId
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <span
                  className="h-2.5 w-2.5 border border-black/30"
                  style={{ backgroundColor: t.preview.paper }}
                />
                <span>
                  {t.name} ({t.nativeName})
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Tool Results */}
        <div className="max-h-[54vh] overflow-y-auto divide-y divide-[var(--pt-border-subtle)]">
          {filteredTools.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[var(--pt-ink-muted)]">
              No matching developer tools found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredTools.map((tool, idx) => {
              const Icon = tool.icon
              const cat = getCategory(tool.category)
              const active = idx === selectedIdx
              const fav = isFavorite(tool.id)
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => openTool(tool.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'bg-transparent text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center border ${
                        active
                          ? 'border-white/40 bg-black/15'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="pt-mono text-[11px] font-bold opacity-80">
                          {tool.code}
                        </span>
                        <span className="truncate text-sm font-semibold">{tool.name}</span>
                        {fav && <Star className="h-3 w-3 shrink-0 fill-current" />}
                      </div>
                      <p className="truncate text-xs opacity-75">{tool.description}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden pt-mono text-[10px] uppercase opacity-70 sm:inline">
                      {cat.shortName}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 opacity-75" />
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-2 pt-mono text-[10px] text-[var(--pt-ink-muted)]">
          <span>↑↓ NAVIGATE · ↵ OPEN TOOL · ESC CLOSE</span>
          <span>ALT+T SWITCH STYLE</span>
        </div>
      </div>
    </div>
  )
}
