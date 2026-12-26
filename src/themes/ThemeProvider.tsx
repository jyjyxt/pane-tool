import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { runRadialThemeTransition, type ThemeTransitionSource } from './radialTransition'
import {
  COLOR_MODE_STORAGE_KEY,
  DEFAULT_COLOR_MODE,
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
  getThemeDefinition,
  isColorMode,
  isThemeId,
} from './registry'
import type { ColorMode, ResolvedColorMode, ThemeDefinition, ThemeId } from './types'

interface ThemeContextValue {
  themeId: ThemeId
  theme: ThemeDefinition
  themes: readonly ThemeDefinition[]
  setThemeId: (id: ThemeId, source?: ThemeTransitionSource) => void
  colorMode: ColorMode
  resolvedColorMode: ResolvedColorMode
  systemColorMode: ResolvedColorMode
  setColorMode: (mode: ColorMode, source?: ThemeTransitionSource) => void
  toggleDarkMode: (source?: ThemeTransitionSource) => void
  resetAppearance: (source?: ThemeTransitionSource) => void
}

const THEME_FONT_URLS: Record<ThemeId, string> = {
  ukiyoe:
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Playfair+Display:wght@600;700;800&display=swap',
  doujin:
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Oswald:wght@500;600;700&display=swap',
  'ansi-bbs':
    'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap',
  nudge:
    'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap',
  eink:
    'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Noto+Sans:wght@400;500;600;700;800&family=Shantell+Sans:wght@500;600;700;800&display=swap',
}

const JAPANESE_SANS_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600;700;800&display=swap'
const JAPANESE_SERIF_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@500;600;700&display=swap'

function ensureStylesheetLoaded(attr: string, href: string) {
  if (typeof document === 'undefined') return
  if (document.querySelector(`link[${attr}="true"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  link.setAttribute(attr, 'true')
  document.head.appendChild(link)
}

function ensureThemeFontsLoaded(themeId: ThemeId, locale: LocaleId) {
  if (
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-pt-offline-fonts') === 'true'
  ) {
    return
  }
  ensureStylesheetLoaded(`data-pt-theme-font-${themeId}`, THEME_FONT_URLS[themeId])
  if (locale === 'ja') {
    ensureStylesheetLoaded('data-pt-locale-font-ja-sans', JAPANESE_SANS_FONT_URL)
    if (themeId === 'ukiyoe') {
      ensureStylesheetLoaded('data-pt-locale-font-ja-serif', JAPANESE_SERIF_FONT_URL)
    }
  }
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function getSystemColorMode(): ResolvedColorMode {
  if (typeof window === 'undefined') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function resolveColorMode(mode: ColorMode, systemMode: ResolvedColorMode): ResolvedColorMode {
  return mode === 'system' ? systemMode : mode
}

function readInitialTheme(): ThemeId {
  if (typeof window === 'undefined') {
    return DEFAULT_THEME_ID
  }
  try {
    const param = new URLSearchParams(window.location.search).get('theme')
    if (isThemeId(param)) {
      window.localStorage.setItem(THEME_STORAGE_KEY, param)
      return param
    }
  } catch {
    // ignore URL/storage errors
  }
  const attr = document.documentElement.getAttribute('data-theme')
  if (isThemeId(attr)) {
    return attr
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemeId(stored)) {
      return stored
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME_ID
}

function readInitialColorMode(): ColorMode {
  if (typeof window === 'undefined') {
    return DEFAULT_COLOR_MODE
  }
  try {
    const param = new URLSearchParams(window.location.search).get('mode')
    if (isColorMode(param)) {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, param)
      return param
    }
  } catch {
    // ignore URL/storage errors
  }
  try {
    const stored = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)
    if (isColorMode(stored)) {
      return stored
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_COLOR_MODE
}

function applyColorModeToDocument(resolved: ResolvedColorMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-color-mode', resolved)
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useI18n()
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID)
  const [colorMode, setColorModeState] = useState<ColorMode>(DEFAULT_COLOR_MODE)
  const [systemColorMode, setSystemColorMode] = useState<ResolvedColorMode>('light')
  const [hydrated, setHydrated] = useState(false)

  // Track latest intended theme/mode synchronously so rapid clicks or Alt+T bursts
  // never read stale closure values or revert each other across View Transitions.
  const themeIdRef = useRef<ThemeId>(DEFAULT_THEME_ID)
  const colorModeRef = useRef<ColorMode>(DEFAULT_COLOR_MODE)
  const systemColorModeRef = useRef<ResolvedColorMode>('light')

  useEffect(() => {
    const initialTheme = readInitialTheme()
    const initialMode = readInitialColorMode()
    const currentSystem = getSystemColorMode()
    const resolved = resolveColorMode(initialMode, currentSystem)

    themeIdRef.current = initialTheme
    colorModeRef.current = initialMode
    systemColorModeRef.current = currentSystem

    setThemeIdState(initialTheme)
    setColorModeState(initialMode)
    setSystemColorMode(currentSystem)

    document.documentElement.setAttribute('data-theme', initialTheme)
    applyColorModeToDocument(resolved)
    setHydrated(true)

    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => {
      const nextSys: ResolvedColorMode = e.matches ? 'dark' : 'light'
      systemColorModeRef.current = nextSys
      setSystemColorMode(nextSys)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolvedColorMode = useMemo<ResolvedColorMode>(
    () => resolveColorMode(colorMode, systemColorMode),
    [colorMode, systemColorMode],
  )

  useEffect(() => {
    if (!hydrated) return
    applyColorModeToDocument(resolvedColorMode)
  }, [resolvedColorMode, hydrated])

  useEffect(() => {
    if (!hydrated) return
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(() => ensureThemeFontsLoaded(themeId, locale), {
        timeout: 1200,
      })
      return () => win.cancelIdleCallback?.(idleId)
    }
    const timer = window.setTimeout(() => ensureThemeFontsLoaded(themeId, locale), 100)
    return () => window.clearTimeout(timer)
  }, [themeId, locale, hydrated])

  const commitAppearance = useCallback(() => {
    const nextTheme = themeIdRef.current
    const nextMode = colorModeRef.current
    const nextResolved = resolveColorMode(nextMode, systemColorModeRef.current)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', nextTheme)
    }
    applyColorModeToDocument(nextResolved)
    setThemeIdState(nextTheme)
    setColorModeState(nextMode)
  }, [])

  const setThemeId = useCallback(
    (next: ThemeId, source?: ThemeTransitionSource) => {
      if (next === themeIdRef.current) return
      themeIdRef.current = next
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // ignore storage errors
      }
      runRadialThemeTransition(commitAppearance, source)
    },
    [commitAppearance],
  )

  const cycleTheme = useCallback(() => {
    const idx = THEMES.findIndex((t) => t.id === themeIdRef.current)
    const next = THEMES[(idx + 1) % THEMES.length].id
    setThemeId(next)
  }, [setThemeId])

  const setColorMode = useCallback(
    (next: ColorMode, source?: ThemeTransitionSource) => {
      if (next === colorModeRef.current) return
      const prevResolved = resolveColorMode(colorModeRef.current, systemColorModeRef.current)
      const nextResolved = resolveColorMode(next, systemColorModeRef.current)
      colorModeRef.current = next
      try {
        window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, next)
      } catch {
        // ignore storage errors
      }
      // If resolved light/dark doesn't actually change (e.g. light -> system when OS is light),
      // update silently without running an empty full-screen radial reveal.
      if (nextResolved === prevResolved) {
        commitAppearance()
        return
      }
      runRadialThemeTransition(commitAppearance, source)
    },
    [commitAppearance],
  )

  const toggleDarkMode = useCallback(
    (source?: ThemeTransitionSource) => {
      const currentResolved = resolveColorMode(
        colorModeRef.current,
        systemColorModeRef.current,
      )
      const next: ColorMode = currentResolved === 'dark' ? 'light' : 'dark'
      setColorMode(next, source)
    },
    [setColorMode],
  )

  const resetAppearance = useCallback(
    (source?: ThemeTransitionSource) => {
      const prevTheme = themeIdRef.current
      const prevMode = colorModeRef.current
      if (prevTheme === DEFAULT_THEME_ID && prevMode === DEFAULT_COLOR_MODE) return

      const prevResolved = resolveColorMode(prevMode, systemColorModeRef.current)
      const nextResolved = resolveColorMode(DEFAULT_COLOR_MODE, systemColorModeRef.current)

      themeIdRef.current = DEFAULT_THEME_ID
      colorModeRef.current = DEFAULT_COLOR_MODE
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, DEFAULT_THEME_ID)
        window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, DEFAULT_COLOR_MODE)
      } catch {
        // ignore storage errors
      }

      if (prevTheme === DEFAULT_THEME_ID && prevResolved === nextResolved) {
        commitAppearance()
        return
      }
      runRadialThemeTransition(commitAppearance, source)
    },
    [commitAppearance],
  )

  // Keyboard shortcuts: Alt+T to cycle visual style, Alt+D to toggle dark mode
  // Check e.code first so macOS Option+T / Option+D (which emit '†' / '∂') work reliably.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const key = e.key.toLowerCase()
        if (e.code === 'KeyT' || key === 't') {
          e.preventDefault()
          cycleTheme()
        } else if (e.code === 'KeyD' || key === 'd') {
          e.preventDefault()
          toggleDarkMode()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cycleTheme, toggleDarkMode])

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeId,
      theme: getThemeDefinition(themeId),
      themes: THEMES,
      setThemeId,
      colorMode,
      resolvedColorMode,
      systemColorMode,
      setColorMode,
      toggleDarkMode,
      resetAppearance,
    }),
    [
      themeId,
      setThemeId,
      colorMode,
      resolvedColorMode,
      systemColorMode,
      setColorMode,
      toggleDarkMode,
      resetAppearance,
    ],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return ctx
}

/**
 * Inline head script string to apply stored theme, color mode, and lang before
 * React hydrates, preventing any flash of wrong theme or light/dark mode on SSR reload.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=new URLSearchParams(location.search);var tk='${THEME_STORAGE_KEY}';var qt=p.get('theme');var tv=(qt==='ukiyoe'||qt==='doujin'||qt==='ansi-bbs'||qt==='nudge'||qt==='eink')?qt:localStorage.getItem(tk);if(tv==='ukiyoe'||tv==='doujin'||tv==='ansi-bbs'||tv==='nudge'||tv==='eink'){document.documentElement.setAttribute('data-theme',tv);if(qt)localStorage.setItem(tk,tv);}else{document.documentElement.setAttribute('data-theme','${DEFAULT_THEME_ID}');}var mk='${COLOR_MODE_STORAGE_KEY}';var qm=p.get('mode');var mv=(qm==='light'||qm==='dark'||qm==='system')?qm:(localStorage.getItem(mk)||'${DEFAULT_COLOR_MODE}');if(qm&&(qm==='light'||qm==='dark'||qm==='system')){localStorage.setItem(mk,qm);}var sys=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var rm=mv==='system'?sys:(mv==='dark'?'dark':'light');document.documentElement.setAttribute('data-color-mode',rm);var lk='panetool:locale:v1';var nl=function(v){if(!v)return null;var t=String(v).trim();if(!t)return null;if(t==='en'||t==='zh-CN'||t==='ja')return t;var l=t.toLowerCase().replace(/_/g,'-');if(l==='zh'||l==='zh-cn'||l==='zh-sg'||l==='zh-hans'||l.indexOf('zh-hans-')===0)return'zh-CN';if(l==='ja'||l.indexOf('ja-')===0)return'ja';if(l==='en'||l.indexOf('en-')===0)return'en';return null;};var ql=nl(p.get('lang'));var sl=null;try{sl=nl(localStorage.getItem(lk));}catch(_){}var lv=ql||sl;if(!lv){var nav=(navigator.languages&&navigator.languages.length)?navigator.languages:(navigator.language?[navigator.language]:[]);for(var i=0;i<nav.length;i++){var m=nl(nav[i]);if(m){lv=m;break;}}lv=lv||'en';document.documentElement.lang=lv;try{localStorage.setItem(lk,lv);}catch(_){}}else{document.documentElement.lang=lv;if(ql){try{localStorage.setItem(lk,ql);}catch(_){}}}}catch(e){document.documentElement.setAttribute('data-theme','${DEFAULT_THEME_ID}');document.documentElement.setAttribute('data-color-mode','light');}})();`
