import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  Check,
  Keyboard,
  Languages,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import { COLOR_MODES } from '#/themes/registry'
import type { ColorMode } from '#/themes/types'

const COLOR_MODE_ICONS: Record<ColorMode, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
}

export function SettingsView() {
  const {
    themeId,
    theme,
    themes,
    setThemeId,
    colorMode,
    resolvedColorMode,
    systemColorMode,
    setColorMode,
    resetAppearance,
  } = useTheme()
  const { locale, locales, setLocale, messages, getThemeCopy } = useI18n()
  const { favorites, recentIds, clearRecent } = useToolboxStore()

  const [sampleInput, setSampleInput] = useState('panetool --mode=local --zero-telemetry')
  const [clearedNotice, setClearedNotice] = useState(false)
  const [resetNotice, setResetNotice] = useState(false)

  const activeThemeCopy = getThemeCopy(themeId)
  const activeLocaleDef = locales.find((l) => l.id === locale) ?? locales[0]

  const handleClearRecent = () => {
    clearRecent()
    setClearedNotice(true)
    window.setTimeout(() => setClearedNotice(false), 1800)
  }

  const handleResetDefaults = () => {
    resetAppearance()
    setResetNotice(true)
    window.setTimeout(() => setResetNotice(false), 1800)
  }

  return (
    <div className="space-y-6">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      {/* Header Banner */}
      <header className="pt-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Settings className="h-6 w-6 stroke-[1.6]" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>{messages.nav.catalog}</span>
                </Link>
                <span className="text-[var(--pt-ink-muted)]">/</span>
                <ToolBadge tone="accent">{messages.settings.eyebrow}</ToolBadge>
              </div>

              <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                {messages.settings.title}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--pt-ink-soft)]">
                {messages.settings.description}
              </p>
            </div>
          </div>

          {/* Active Config Summary Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="accent2">
              {activeThemeCopy.name} · {theme.nativeName}
            </ToolBadge>
            <ToolBadge tone="neutral">
              {resolvedColorMode === 'dark'
                ? messages.common.dark
                : messages.common.light}
            </ToolBadge>
            <ToolBadge tone="neutral">{activeLocaleDef.nativeName}</ToolBadge>
          </div>
        </div>
      </header>

      {/* 1. Dedicated Visual Style Switcher */}
      <ToolPanel
        eyebrow={messages.settings.styleEyebrow}
        title={messages.settings.styleTitle}
        actions={
          <span className="inline-flex items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
            <Palette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span>ALT+T</span>
          </span>
        }
      >
        <p className="mb-4 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
          {messages.settings.styleDescription}
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {themes.map((t) => {
            const active = t.id === themeId
            const copy = getThemeCopy(t.id)
            const swatch =
              resolvedColorMode === 'dark' ? t.darkPreview : t.preview
            const cardRadius = t.id === 'doujin' ? '8px' : '0px'

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                aria-pressed={active}
                className={cn(
                  'group flex cursor-pointer flex-col justify-between border p-4 text-left transition-all',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] ring-2 ring-[var(--pt-accent-soft)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)] hover:bg-[var(--pt-surface-elevated)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="space-y-3.5">
                  {/* Miniature Paper & Ink Preview Frame */}
                  <div
                    className="overflow-hidden border p-3"
                    style={{
                      backgroundColor: swatch.paper,
                      borderColor: swatch.ink,
                      borderRadius: cardRadius,
                    }}
                  >
                    <div
                      className="mb-2.5 h-[2px] w-full"
                      style={{
                        backgroundColor:
                          t.id === 'doujin' ? swatch.accent : swatch.ink,
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div
                          className="text-sm font-bold leading-none"
                          style={{
                            color: swatch.ink,
                            fontFamily:
                              t.id === 'ukiyoe'
                                ? "'Playfair Display', 'Noto Serif SC', Georgia, serif"
                                : "'Oswald', 'Noto Sans SC', sans-serif",
                            letterSpacing: t.id === 'doujin' ? '0.04em' : '-0.01em',
                          }}
                        >
                          {t.shortLabel} · {t.nativeName}
                        </div>
                        <div
                          className="h-1.5 w-24 opacity-45"
                          style={{ backgroundColor: swatch.ink }}
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-5 w-5 border"
                          style={{
                            backgroundColor: swatch.surface,
                            borderColor: swatch.ink,
                            borderRadius: t.id === 'doujin' ? '4px' : '0px',
                          }}
                        />
                        <span
                          className="h-5 w-5 border"
                          style={{
                            backgroundColor: swatch.accent,
                            borderColor: swatch.ink,
                            borderRadius: t.id === 'doujin' ? '4px' : '0px',
                          }}
                        />
                        <span
                          className="h-5 w-5 border"
                          style={{
                            backgroundColor: swatch.accentSecondary,
                            borderColor: swatch.ink,
                            borderRadius: t.id === 'doujin' ? '4px' : '0px',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Style Metadata */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <h4 className="pt-display text-lg font-bold text-[var(--pt-ink)]">
                          {copy.name}
                        </h4>
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {t.nativeName}
                        </span>
                      </div>
                      {active && (
                        <ToolBadge tone="accent">
                          <Check className="h-3 w-3" />
                          <span>{messages.common.active}</span>
                        </ToolBadge>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                      {copy.tagline}
                    </p>
                  </div>
                </div>

                {/* Style Trait Pills */}
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  {copy.details.map((trait) => (
                    <span
                      key={trait}
                      className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-medium text-[var(--pt-ink-soft)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
      </ToolPanel>

      {/* 2. Color Mode (Light / Dark / System) & 3. Language */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Color Mode */}
        <ToolPanel
          eyebrow={messages.settings.colorModeEyebrow}
          title={messages.settings.colorModeTitle}
          actions={
            <span className="inline-flex items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
              {resolvedColorMode === 'dark' ? (
                <Moon className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              )}
              <span>ALT+D</span>
            </span>
          }
        >
          <p className="mb-4 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {messages.settings.colorModeDescription}
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {COLOR_MODES.map((mode) => {
              const Icon = COLOR_MODE_ICONS[mode]
              const active = colorMode === mode
              const opt = messages.settings.colorModeOptions[mode]
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setColorMode(mode)}
                  aria-pressed={active}
                  className={cn(
                    'flex cursor-pointer flex-col justify-between border p-3.5 text-left transition-all',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </div>
                  <div className="mt-3">
                    <div className="pt-mono text-xs font-bold tracking-wider uppercase">
                      {opt.label}
                    </div>
                    <p
                      className={cn(
                        'mt-1 text-[11px] leading-snug',
                        active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                      )}
                    >
                      {opt.description}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          {colorMode === 'system' && (
            <div className="mt-3 flex items-center gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
              <Monitor className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              <span>{messages.settings.systemDetected(systemColorMode)}</span>
            </div>
          )}
        </ToolPanel>

        {/* Language */}
        <ToolPanel
          eyebrow={messages.settings.languageEyebrow}
          title={messages.settings.languageTitle}
          actions={
            <span className="inline-flex items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
              <Languages className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              <span>{activeLocaleDef.code}</span>
            </span>
          }
        >
          <p className="mb-4 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {messages.settings.languageDescription}
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {locales.map((loc) => {
              const active = locale === loc.id
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setLocale(loc.id)}
                  aria-pressed={active}
                  className={cn(
                    'flex cursor-pointer flex-col justify-between border p-3.5 text-left transition-all',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'border px-1.5 py-0.5 pt-mono text-[10px] font-bold',
                        active
                          ? 'border-current/40 bg-black/15'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {loc.code}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </div>
                  <div className="mt-3">
                    <div className="text-sm font-bold leading-tight">
                      {loc.nativeName}
                    </div>
                    <p
                      className={cn(
                        'mt-1 text-[11px] leading-snug',
                        active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                      )}
                    >
                      {loc.description}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </ToolPanel>
      </div>

      {/* 4. Live Appearance Preview & 5. Workspace Shortcuts / Storage */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Live Swatch */}
        <ToolPanel
          eyebrow={messages.settings.previewEyebrow}
          title={messages.settings.previewTitle}
        >
          <div className="space-y-4">
            <div className="pt-panel-alt p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="pt-display text-lg font-bold text-[var(--pt-ink)]">
                  {messages.settings.previewSampleTitle}
                </h4>
                <div className="flex items-center gap-1.5">
                  <ToolBadge tone="accent">A-01</ToolBadge>
                  <ToolBadge tone="success">OK</ToolBadge>
                </div>
              </div>
              <p className="pt-editorial-copy mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {messages.settings.previewSampleBody}
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="sm">
                  {messages.settings.previewPrimaryBtn}
                </ToolButton>
                <ToolButton variant="secondary" size="sm">
                  {messages.settings.previewSecondaryBtn}
                </ToolButton>
                <ToolButton variant="ghost" size="sm">
                  {messages.settings.previewGhostBtn}
                </ToolButton>
              </div>

              <div className="mt-3.5">
                <ToolInput
                  value={sampleInput}
                  onChange={(e) => setSampleInput(e.target.value)}
                  placeholder={messages.settings.previewInputPlaceholder}
                />
              </div>
            </div>
          </div>
        </ToolPanel>

        {/* Shortcuts & Local Storage */}
        <ToolPanel
          eyebrow={messages.settings.workspaceEyebrow}
          title={messages.settings.workspaceTitle}
        >
          <div className="space-y-4">
            <div>
              <div className="pt-label mb-2 flex items-center gap-1.5">
                <Keyboard className="h-3.5 w-3.5" />
                <span>{messages.settings.shortcutsLabel}</span>
              </div>
              <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
                {[
                  { keys: '⌘K / Ctrl+K', label: messages.settings.shortcutCommand },
                  { keys: 'Alt+T', label: messages.settings.shortcutStyle },
                  { keys: 'Alt+D', label: messages.settings.shortcutDarkMode },
                ].map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-[var(--pt-ink-soft)]">{item.label}</span>
                    <kbd
                      className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label={messages.settings.savedCountLabel}
                value={favorites.length}
              />
              <StatTile
                label={messages.settings.recentCountLabel}
                value={recentIds.length}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleClearRecent}
                disabled={recentIds.length === 0}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {clearedNotice
                    ? messages.settings.recentCleared
                    : messages.settings.clearRecent}
                </span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                size="sm"
                onClick={handleResetDefaults}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {resetNotice
                    ? messages.settings.defaultsRestored
                    : messages.settings.resetDefaults}
                </span>
              </ToolButton>
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
