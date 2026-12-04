import { Palette } from 'lucide-react'
import { useI18n } from '#/i18n/I18nProvider'
import { useTheme } from '#/themes/ThemeProvider'
import { cn } from './Primitives'

export function ThemeSwitcher({
  variant = 'compact',
  className,
}: {
  variant?: 'compact' | 'stacked'
  className?: string
}) {
  const { themeId, themes, setThemeId, resolvedColorMode } = useTheme()
  const { messages, getThemeCopy } = useI18n()

  if (variant === 'stacked') {
    return (
      <div className={cn('space-y-2', className)}>
        <div className="flex items-center justify-between">
          <span className="pt-label flex items-center gap-1.5">
            <Palette className="h-3 w-3" />
            {messages.catalog.styleWorld}
          </span>
          <span className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">ALT+T</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {themes.map((t) => {
            const active = t.id === themeId
            const swatch = resolvedColorMode === 'dark' ? t.darkPreview : t.preview
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={cn(
                  'group flex w-full cursor-pointer items-center justify-between border px-2.5 py-2 text-left transition-colors',
                  active
                    ? 'border-[var(--pt-border-strong)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:bg-[var(--pt-surface-alt)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-btn)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
                    <span className="truncate">{t.shortLabel}</span>
                    <span className="text-[11px] font-normal opacity-80">
                      {t.nativeName}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span
                    className="h-3 w-3 border border-black/40"
                    style={{ backgroundColor: swatch.paper }}
                  />
                  <span
                    className="h-3 w-3 border border-black/40"
                    style={{ backgroundColor: swatch.accent }}
                  />
                  <span
                    className="h-3 w-3 border border-black/40"
                    style={{ backgroundColor: swatch.accentSecondary }}
                  />
                </div>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'inline-flex items-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-0.5',
        className,
      )}
      style={{ borderRadius: 'var(--pt-radius-btn)' }}
      role="group"
      aria-label={messages.catalog.styleWorld}
    >
      {themes.map((t) => {
        const active = t.id === themeId
        const swatch = resolvedColorMode === 'dark' ? t.darkPreview : t.preview
        const copy = getThemeCopy(t.id)
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setThemeId(t.id)}
            title={`${copy.name} (${t.nativeName}) — Alt+T`}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold tracking-wider uppercase transition-colors',
              active
                ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
            )}
            style={{ borderRadius: 'calc(var(--pt-radius-btn) - 2px)' }}
          >
            <span
              className="h-2.5 w-2.5 border border-black/35"
              style={{ backgroundColor: swatch.accent }}
            />
            <span>{t.nativeName}</span>
          </button>
        )
      })}
    </div>
  )
}
