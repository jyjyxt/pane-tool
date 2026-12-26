import { Link } from '@tanstack/react-router'
import { Moon, Settings, Sun } from 'lucide-react'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useTheme } from '#/themes/ThemeProvider'
import type { ThemeId } from '#/themes/types'

const STYLE_DECK_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    shortcutHint: string
    toLight: string
    toDark: string
    lightLabel: string
    darkLabel: string
    moreSettings: string
    switchThemeAria: (name: string) => string
  }
> = {
  en: {
    eyebrow: 'Visual Style · Instant Switch',
    shortcutHint: 'Alt+T',
    toLight: 'Switch to light mode (Alt+D)',
    toDark: 'Switch to dark mode (Alt+D)',
    lightLabel: 'Light',
    darkLabel: 'Dark',
    moreSettings: 'Settings',
    switchThemeAria: (name) => `Switch visual style to ${name}`,
  },
  'zh-CN': {
    eyebrow: '5 套视觉风格 · 一秒切换',
    shortcutHint: 'Alt+T',
    toLight: '切换为浅色模式 (Alt+D)',
    toDark: '切换为深色模式 (Alt+D)',
    lightLabel: '浅色',
    darkLabel: '深色',
    moreSettings: '设置',
    switchThemeAria: (name) => `切换视觉风格为${name}`,
  },
  ja: {
    eyebrow: '5 つのスタイル · ワンクリック切替',
    shortcutHint: 'Alt+T',
    toLight: 'ライトモードへ切替 (Alt+D)',
    toDark: 'ダークモードへ切替 (Alt+D)',
    lightLabel: 'ライト',
    darkLabel: 'ダーク',
    moreSettings: '設定',
    switchThemeAria: (name) => `スタイルを「${name}」に切替`,
  },
}

const DISPLAY_ORDER: readonly ThemeId[] = [
  'nudge',
  'eink',
  'ukiyoe',
  'ansi-bbs',
  'doujin',
]

/**
 * Tactile 5-world visual style deck mounted directly on the homepage hero.
 * Lets visitors flip between all 5 visual worlds + light/dark mode in one click
 * without hunting inside Settings.
 */
export function StyleDeckSwitcher() {
  const { themeId, themes, setThemeId, resolvedColorMode, toggleDarkMode } = useTheme()
  const { getThemeCopy } = useI18n()
  const copy = useLocalizedCopy(STYLE_DECK_COPY)

  const orderedThemes = DISPLAY_ORDER.map((id) =>
    themes.find((t) => t.id === id),
  ).filter((t): t is (typeof themes)[number] => Boolean(t))

  const isDark = resolvedColorMode === 'dark'

  return (
    <div className="pt-panel flex flex-col gap-2.5 p-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
            {copy.eyebrow}
          </span>
          <kbd className="pt-kbd hidden sm:inline-block">{copy.shortcutHint}</kbd>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleDarkMode}
            title={isDark ? copy.toLight : copy.toDark}
            className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            {isDark ? (
              <>
                <Sun className="h-3 w-3 text-[var(--pt-accent)]" />
                <span>{copy.lightLabel}</span>
              </>
            ) : (
              <>
                <Moon className="h-3 w-3 text-[var(--pt-accent)]" />
                <span>{copy.darkLabel}</span>
              </>
            )}
          </button>

          <Link
            to="/settings"
            className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border-subtle)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Settings className="h-3 w-3" />
            <span>{copy.moreSettings}</span>
          </Link>
        </div>
      </div>

      {/* 5 Visual World Swatch Tiles */}
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={copy.eyebrow}>
        {orderedThemes.map((item) => {
          const active = item.id === themeId
          const palette = isDark ? item.darkPreview : item.preview
          const themeCopy = getThemeCopy(item.id)
          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => setThemeId(item.id, e)}
              aria-pressed={active}
              aria-label={copy.switchThemeAria(themeCopy.name)}
              title={`${themeCopy.name} · ${themeCopy.tagline}`}
              className={`group flex min-w-0 cursor-pointer flex-col items-stretch gap-1.5 border p-1.5 text-left transition-all ${
                active
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] shadow-xs'
                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border)] hover:bg-[var(--pt-surface-elevated)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {/* Mini Material Swatch */}
              <div
                className="relative flex h-6 w-full items-center justify-between overflow-hidden border border-black/15 px-1.5"
                style={{
                  backgroundColor: palette.paper,
                  borderRadius: 'calc(var(--pt-radius-input) * 0.65)',
                }}
                aria-hidden="true"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: palette.accent }}
                />
                <div className="flex items-center gap-0.5">
                  <span
                    className="h-1.5 w-3 rounded-xs opacity-75"
                    style={{ backgroundColor: palette.ink }}
                  />
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: palette.accentSecondary }}
                  />
                </div>
              </div>

              {/* Theme Name */}
              <div className="flex items-center justify-between gap-1 px-0.5">
                <span
                  className={`truncate pt-mono text-[0.75rem] leading-tight font-bold ${
                    active
                      ? 'text-[var(--pt-accent)]'
                      : 'text-[var(--pt-ink-soft)] group-hover:text-[var(--pt-ink)]'
                  }`}
                >
                  {themeCopy.name}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
