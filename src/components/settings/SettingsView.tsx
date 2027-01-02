import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  Cat,
  Check,
  ExternalLink,
  Keyboard,
  Languages,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  TOPBAR_CAT_CHANGE_EVENT,
  readTopbarCatHidden,
  setTopbarCatHidden,
} from '#/components/shells/topbarCatPrefs'
import { PwaEntryPanel } from '#/components/settings/PwaEntryPanel'
import { ToolVisibilityPanel } from '#/components/settings/ToolVisibilityPanel'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useTheme } from '#/themes/ThemeProvider'
import { COLOR_MODES } from '#/themes/registry'
import type { ColorMode } from '#/themes/types'
import type { CatalogOverview } from '#/tools/types'

const TELEGRAM_GROUP_URL = 'https://t.me/+i8FQUwBJl6ZmMzdl'

const TOPBAR_CAT_SETTINGS_COPY: Record<
  LocaleId,
  {
    label: string
    hint: string
    shown: string
    hidden: string
  }
> = {
  en: {
    label: 'Topbar Pixel Cat',
    hint: 'Lazy-loaded companion perched on the navigation bar',
    shown: 'Awake',
    hidden: 'Napping',
  },
  'zh-CN': {
    label: '顶栏像素小猫',
    hint: '懒加载的导航栏陪伴小猫（可随时开关）',
    shown: '已显示',
    hidden: '已回窝',
  },
  ja: {
    label: 'トップバーのピクセルねこ',
    hint: 'ナビゲーションバーに待機する遅延読込マスコット',
    shown: '表示中',
    hidden: 'おやすみ中',
  },
}

const COLOR_MODE_ICONS: Record<ColorMode, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
}

export function SettingsView({
  overview,
}: {
  overview: CatalogOverview
}) {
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
  const catCopy = useLocalizedCopy(TOPBAR_CAT_SETTINGS_COPY)
  const shortcuts = useShortcutLabels()
  const { visibleFavorites, recentIds, clearRecent, getTotalVisibleCount } =
    useToolboxStore()
  const visibleToolCount = getTotalVisibleCount(overview.categoryCounts)

  const [sampleInput, setSampleInput] = useState('panetool --mode=local --zero-telemetry')
  const [clearedNotice, setClearedNotice] = useState(false)
  const [resetNotice, setResetNotice] = useState(false)
  const [catHidden, setCatHiddenState] = useState(false)

  useEffect(() => {
    setCatHiddenState(readTopbarCatHidden())
    const sync = () => setCatHiddenState(readTopbarCatHidden())
    window.addEventListener(TOPBAR_CAT_CHANGE_EVENT, sync)
    return () => window.removeEventListener(TOPBAR_CAT_CHANGE_EVENT, sync)
  }, [])

  const handleToggleTopbarCat = () => {
    const nextHidden = !catHidden
    setTopbarCatHidden(nextHidden)
    setCatHiddenState(nextHidden)
  }

  const activeThemeCopy = getThemeCopy(themeId)
  const activeLocaleDef = locales.find((l) => l.id === locale) ?? locales[0]

  const handleClearRecent = () => {
    clearRecent()
    setClearedNotice(true)
    window.setTimeout(() => setClearedNotice(false), 1800)
  }

  const handleResetDefaults = (e?: React.MouseEvent<HTMLButtonElement>) => {
    resetAppearance(e)
    setResetNotice(true)
    window.setTimeout(() => setResetNotice(false), 1800)
  }

  return (
    <div className="space-y-6">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      {/* Header Banner */}
      <header data-pt-tool-panel="true" className="pt-panel px-3 py-3.5 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
              <Settings className="h-6 w-6 stroke-[1.6]" />
            </div>

            <div>
              <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-2">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>{messages.nav.catalog}</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-[var(--pt-ink-muted)]">
                    /
                  </li>
                  <li>
                    <ToolBadge tone="accent">{messages.settings.eyebrow}</ToolBadge>
                  </li>
                </ol>
              </nav>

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
            <ToolBadge tone={visibleToolCount === 0 ? 'danger' : 'neutral'}>
              {messages.settings.toolsCountBadge(visibleToolCount, overview.totalTools)}
            </ToolBadge>
          </div>
        </div>
      </header>

      {/* 1. Color Mode (Light / Dark / System) & 2. Language */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Color Mode */}
        <ToolPanel
          eyebrow={messages.settings.colorModeEyebrow}
          title={messages.settings.colorModeTitle}
          actions={
            <span className="inline-flex items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                  onClick={(e) => setColorMode(mode, e)}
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
                        'mt-1 text-xs leading-snug',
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
            <div className="mt-3 flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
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
            <span className="inline-flex items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                  lang={loc.id}
                  onClick={() => setLocale(loc.id)}
                  aria-pressed={active}
                  className={cn(
                    'flex cursor-pointer flex-col justify-between border p-3.5 text-left transition-all',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                  )}
                  style={{
                    borderRadius: 'var(--pt-radius-input)',
                    fontFamily: 'var(--pt-cjk-sans)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'border px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold',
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
                        'mt-1 text-xs leading-snug',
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

      {/* 3. Dedicated Visual Style Switcher */}
      <ToolPanel
        eyebrow={messages.settings.styleEyebrow}
        title={messages.settings.styleTitle}
        actions={
          <span className="inline-flex items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
            <Palette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span>ALT+T</span>
          </span>
        }
      >
        <p className="mb-3 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
          {messages.settings.styleDescription}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {themes.map((t) => {
            const active = t.id === themeId
            const copy = getThemeCopy(t.id)
            const swatch =
              resolvedColorMode === 'dark' ? t.darkPreview : t.preview
            const isAnsi = t.id === 'ansi-bbs'
            const isDoujin = t.id === 'doujin'
            const isNudge = t.id === 'nudge'
            const isEink = t.id === 'eink'
            const cardRadius = isNudge
              ? '12px'
              : isEink
                ? '13px 9px 14px 10px / 10px 14px 9px 13px'
                : isDoujin
                  ? '7px'
                  : '0px'

            return (
              <button
                key={t.id}
                type="button"
                onClick={(e) => setThemeId(t.id, e)}
                aria-pressed={active}
                className={cn(
                  'group flex cursor-pointer flex-col justify-between border p-3 text-left transition-all',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] ring-2 ring-[var(--pt-accent-soft)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)] hover:bg-[var(--pt-surface-elevated)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="space-y-2.5">
                  {/* Miniature Medium-Native Frame Preview */}
                  <div
                    className="relative overflow-hidden border p-2.5"
                    style={{
                      backgroundColor: swatch.paper,
                      backgroundImage: isEink
                        ? `radial-gradient(${
                            resolvedColorMode === 'dark'
                              ? 'rgba(240,238,230,0.14)'
                              : 'rgba(24,24,22,0.16)'
                          } 1px, transparent 1px)`
                        : undefined,
                      backgroundSize: isEink ? '10px 10px' : undefined,
                      borderColor: isNudge
                        ? resolvedColorMode === 'dark'
                          ? '#2D2D2E'
                          : '#D6D6DA'
                        : isEink
                          ? resolvedColorMode === 'dark'
                            ? '#5A5850'
                            : '#252421'
                          : isAnsi
                            ? swatch.accent
                            : swatch.ink,
                      borderRadius: cardRadius,
                      boxShadow: isNudge
                        ? resolvedColorMode === 'dark'
                          ? 'inset 0 1px 0 rgba(255,255,255,0.07)'
                          : 'inset 0 1px 0 rgba(255,255,255,0.85)'
                        : isEink
                          ? `inset 1px -1px 0 ${
                              resolvedColorMode === 'dark'
                                ? 'rgba(240,238,230,0.22)'
                                : 'rgba(24,24,22,0.2)'
                            }, 2.5px 2.5px 0 ${swatch.paper}, 2.5px 2.5px 0 1px ${swatch.ink}`
                          : isDoujin
                            ? `2.5px 2.5px 0 ${swatch.ink}`
                            : isAnsi
                              ? `inset 0 0 0 2px ${swatch.paper}, inset 0 0 0 3px ${swatch.accent}55`
                              : `inset 0 0 0 2px ${swatch.paper}, inset 0 0 0 3px ${swatch.ink}35`,
                    }}
                  >
                    {/* Style-specific mini top rule */}
                    {isNudge ? (
                      <div
                        className="relative mb-2 h-[6px] w-full border-b"
                        style={{
                          borderColor:
                            resolvedColorMode === 'dark' ? '#2D2D2E' : '#D6D6DA',
                          backgroundImage: `repeating-linear-gradient(90deg, transparent 0px, transparent 9px, ${
                            resolvedColorMode === 'dark' ? '#2D2D2E' : '#C8C8CE'
                          } 9px, ${
                            resolvedColorMode === 'dark' ? '#2D2D2E' : '#C8C8CE'
                          } 10px)`,
                          backgroundSize: '100% 4px',
                          backgroundPosition: 'bottom',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        <span
                          className="absolute bottom-0 left-1/2 h-[6px] w-[2px] -translate-x-1/2 rounded-full"
                          style={{ backgroundColor: '#FF473C' }}
                        />
                      </div>
                    ) : isEink ? (
                      <div
                        className="mb-2 h-[6px] w-full overflow-hidden border"
                        style={{
                          borderColor: swatch.ink,
                          borderRadius: '255px 12px 225px 12px / 12px 225px 12px 255px',
                          backgroundColor: swatch.surface,
                          backgroundImage: `linear-gradient(90deg, transparent 0%, transparent 46%, ${swatch.surface} 46%, ${swatch.surface} 100%), repeating-linear-gradient(-45deg, ${swatch.ink} 0px, ${swatch.ink} 1.4px, transparent 1.4px, transparent 4px)`,
                        }}
                      />
                    ) : isAnsi ? (
                      <div
                        className="mb-2 h-[4px] w-full border-y"
                        style={{ borderColor: swatch.accent }}
                      />
                    ) : isDoujin ? (
                      <div
                        className="mb-2 h-[3px] w-full rounded-sm"
                        style={{ backgroundColor: swatch.accent }}
                      />
                    ) : (
                      <div
                        className="relative mb-2 h-[1px] w-full"
                        style={{ backgroundColor: swatch.ink }}
                      >
                        <span
                          className="absolute -top-[2px] left-[20%] h-[5px] w-4"
                          style={{ backgroundColor: swatch.ink }}
                        />
                        <span
                          className="absolute -top-[1.5px] right-[14%] h-[3px] w-2.5"
                          style={{ backgroundColor: swatch.accent }}
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 space-y-1.5">
                        <div
                          className="truncate text-xs font-bold leading-none"
                          style={{
                            color: swatch.ink,
                            fontFamily: isNudge
                              ? "'Plus Jakarta Sans', 'Inter', var(--pt-cjk-sans)"
                              : isEink
                                ? "'Shantell Sans', 'Noto Sans', var(--pt-cjk-sans)"
                                : isAnsi
                                  ? "'JetBrains Mono', SFMono-Regular, Menlo, Monaco, Consolas, var(--pt-cjk-mono)"
                                  : isDoujin
                                    ? "'Oswald', var(--pt-cjk-sans)"
                                    : "'Playfair Display', var(--pt-cjk-serif)",
                            letterSpacing:
                              isNudge || isEink
                                ? '-0.02em'
                                : isAnsi
                                  ? '0.08em'
                                  : isDoujin
                                    ? '0.04em'
                                    : '-0.01em',
                          }}
                        >
                          {t.shortLabel} · {t.nativeName}
                        </div>

                        {/* Style-specific mini button preview */}
                        <div className="flex items-center gap-1">
                          <span
                            className="inline-block px-1.5 py-0.5 text-[0.75rem] font-bold tracking-wider uppercase"
                            style={{
                              backgroundColor: isNudge
                                ? swatch.accent
                                : isEink || isDoujin
                                  ? swatch.ink
                                  : swatch.accentSecondary,
                              color:
                                isEink || isDoujin ? swatch.paper : '#FFFFFF',
                              borderRadius: isNudge
                                ? '9999px'
                                : isEink
                                  ? '255px 14px 225px 14px / 14px 225px 14px 255px'
                                  : isDoujin
                                    ? '3px'
                                    : '0px',
                              border: isAnsi ? '1px solid #FFFFFFaa' : 'none',
                              boxShadow: isNudge
                                ? 'inset 0 1px 0 rgba(255,255,255,0.32), inset 0 -2px 0 #9E1C46'
                                : isEink
                                  ? `1.5px 1.5px 0 ${swatch.paper}, 1.5px 1.5px 0 1px ${swatch.ink}`
                                  : isDoujin
                                    ? `1.5px 1.5px 0 ${swatch.accent}`
                                    : 'none',
                              fontFamily: isAnsi
                                ? "'JetBrains Mono', monospace"
                                : undefined,
                            }}
                          >
                            {isAnsi
                              ? '[ OK ]'
                              : isNudge
                                ? '320ms'
                                : isEink
                                  ? 'Resume'
                                  : 'ACTION'}
                          </span>
                          <span
                            className="inline-block px-1.5 py-0.5 text-[0.75rem] font-bold tracking-wider uppercase"
                            style={{
                              backgroundColor: isNudge
                                ? '#F5E648'
                                : isEink
                                  ? swatch.surface
                                  : 'transparent',
                              color: isNudge
                                ? '#0B0B0C'
                                : isEink || isDoujin
                                  ? swatch.ink
                                  : swatch.accent,
                              border: isNudge
                                ? `1.5px solid ${resolvedColorMode === 'dark' ? '#FBFAF7' : '#121214'}`
                                : isEink
                                  ? `1px solid ${swatch.ink}`
                                  : `1px ${isDoujin ? 'dashed' : 'solid'} ${
                                      isDoujin ? swatch.ink : swatch.accent
                                    }`,
                              borderRadius: isNudge
                                ? '6px'
                                : isEink
                                  ? '255px 14px 225px 14px / 14px 225px 14px 255px'
                                  : isDoujin
                                    ? '3px'
                                    : '0px',
                              transform: isNudge ? 'rotate(4deg)' : undefined,
                              fontFamily: isAnsi
                                ? "'JetBrains Mono', monospace"
                                : undefined,
                            }}
                          >
                            {isAnsi
                              ? '[ MENU ]'
                              : isNudge
                                ? '0.1'
                                : isEink
                                  ? 'Details'
                                  : 'INDEX'}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className="h-3.5 w-3.5 border"
                          style={{
                            backgroundColor: swatch.surface,
                            borderColor: isNudge
                              ? resolvedColorMode === 'dark'
                                ? '#454548'
                                : '#C8C8CE'
                              : isEink
                                ? swatch.ink
                                : isAnsi
                                  ? swatch.accent
                                  : swatch.ink,
                            borderRadius:
                              isNudge || isEink
                                ? '9999px'
                                : isDoujin
                                  ? '3px'
                                  : '0px',
                          }}
                        />
                        <span
                          className="h-3.5 w-3.5 border"
                          style={{
                            backgroundColor: swatch.accent,
                            borderColor: isNudge
                              ? 'transparent'
                              : isEink
                                ? swatch.ink
                                : isAnsi
                                  ? swatch.accent
                                  : swatch.ink,
                            borderRadius:
                              isNudge || isEink
                                ? '9999px'
                                : isDoujin
                                  ? '3px'
                                  : '0px',
                          }}
                        />
                        <span
                          className="h-3.5 w-3.5 border"
                          style={{
                            backgroundColor: swatch.accentSecondary,
                            borderColor: isNudge
                              ? 'transparent'
                              : isEink
                                ? swatch.ink
                                : isAnsi
                                  ? swatch.accent
                                  : swatch.ink,
                            borderRadius:
                              isNudge || isEink
                                ? '9999px'
                                : isDoujin
                                  ? '3px'
                                  : '0px',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Style Metadata */}
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-baseline gap-1.5">
                        <h3 className="pt-display truncate text-[15px] font-bold text-[var(--pt-ink)]">
                          {copy.name}
                        </h3>
                        <span className="shrink-0 pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {t.nativeName}
                        </span>
                      </div>
                      {active && (
                        <ToolBadge tone="accent" className="shrink-0 px-1.5 py-0.5 text-[0.75rem]">
                          <Check className="h-2.5 w-2.5" />
                          <span>{messages.common.active}</span>
                        </ToolBadge>
                      )}
                    </div>

                    <p className="mt-1 line-clamp-2 text-xs leading-snug text-[var(--pt-ink-soft)]">
                      {copy.tagline}
                    </p>
                  </div>
                </div>

                {/* Style Trait Pills */}
                <div className="mt-2.5 flex flex-wrap gap-1 border-t border-[var(--pt-border-subtle)] pt-2">
                  {copy.details.map((trait) => (
                    <span
                      key={trait}
                      className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-medium text-[var(--pt-ink-soft)]"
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

      {/* 4. Supported Tools Visibility Manager */}
      <ToolVisibilityPanel overview={overview} />

      {/* 5. Live Appearance Preview & 6. Workspace Shortcuts / Storage */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Live Swatch */}
        <ToolPanel
          eyebrow={messages.settings.previewEyebrow}
          title={messages.settings.previewTitle}
        >
          <div className="space-y-4">
            <div className="pt-panel-alt space-y-3.5 p-4">
              <div className="pt-top-rule" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="pt-display text-lg font-bold text-[var(--pt-ink)]">
                  {messages.settings.previewSampleTitle}
                </h3>
                <div className="flex items-center gap-1.5">
                  <ToolBadge tone="accent">A-01</ToolBadge>
                  <ToolBadge tone="success">OK</ToolBadge>
                </div>
              </div>
              <p className="pt-editorial-copy text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {messages.settings.previewSampleBody}
              </p>

              <div className="pt-divider" />

              <div className="flex flex-wrap items-center gap-2">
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

              <div>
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
                  { keys: shortcuts.search, label: messages.settings.shortcutCommand },
                  { keys: 'Alt+T', label: messages.settings.shortcutStyle },
                  { keys: 'Alt+D', label: messages.settings.shortcutDarkMode },
                ].map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-[var(--pt-ink-soft)]">{item.label}</span>
                    <kbd
                      className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-xs font-semibold text-[var(--pt-ink)]"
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
                value={visibleFavorites.length}
              />
              <StatTile
                label={messages.settings.recentCountLabel}
                value={recentIds.length}
              />
            </div>

            <div
              className="flex items-center justify-between gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Cat className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--pt-ink)]">
                    {catCopy.label}
                  </div>
                  <p className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                    {catCopy.hint}
                  </p>
                </div>
              </div>
              <ToolButton
                variant={catHidden ? 'secondary' : 'primary'}
                size="sm"
                onClick={handleToggleTopbarCat}
                aria-pressed={!catHidden}
              >
                {catHidden ? catCopy.hidden : catCopy.shown}
              </ToolButton>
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

      {/* 7. Always-On Entry: PWA Desktop App, OS Right-Click & OpenSearch */}
      <PwaEntryPanel />

      {/* 8. Community, Contact & Bug Reports */}
      <ToolPanel
        eyebrow={messages.settings.contactEyebrow}
        title={messages.settings.contactTitle}
        actions={
          <span className="inline-flex items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
            <MessageCircle className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span>TELEGRAM</span>
          </span>
        }
      >
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <a
            href={TELEGRAM_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 border border-[var(--pt-border)] bg-white p-2 transition-colors hover:border-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
            title={messages.settings.contactJoinTelegram}
          >
            <img
              src="/panetool-qrcode.svg"
              alt={messages.settings.contactQrAlt}
              width={144}
              height={144}
              className="block h-36 w-36"
              loading="lazy"
            />
          </a>

          <div className="min-w-0 flex-1 space-y-3">
            <p className="max-w-xl text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {messages.settings.contactDescription}
            </p>

            <div
              className="inline-block max-w-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs break-all text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {TELEGRAM_GROUP_URL}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <a
                href={TELEGRAM_GROUP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="pt-btn-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{messages.settings.contactJoinTelegram}</span>
              </a>

              <CopyButton
                value={TELEGRAM_GROUP_URL}
                label={messages.settings.contactCopyLink}
              />
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
