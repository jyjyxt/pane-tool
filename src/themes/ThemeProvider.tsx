import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
  getThemeDefinition,
  isThemeId,
} from './registry'
import type { ThemeDefinition, ThemeId } from './types'

interface ThemeContextValue {
  themeId: ThemeId
  theme: ThemeDefinition
  themes: readonly ThemeDefinition[]
  setThemeId: (id: ThemeId) => void
  cycleTheme: () => void
  hydrated: boolean
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const initial = readInitialTheme()
    setThemeIdState(initial)
    document.documentElement.setAttribute('data-theme', initial)
    setHydrated(true)
  }, [])

  const setThemeId = useCallback((next: ThemeId) => {
    setThemeIdState(next)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next)
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  const cycleTheme = useCallback(() => {
    setThemeIdState((prev) => {
      const idx = THEMES.findIndex((t) => t.id === prev)
      const next = THEMES[(idx + 1) % THEMES.length].id
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', next)
      }
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // ignore storage errors
      }
      return next
    })
  }, [])

  // Keyboard shortcut: Alt+T to cycle visual style
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 't') {
        e.preventDefault()
        cycleTheme()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cycleTheme])

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeId,
      theme: getThemeDefinition(themeId),
      themes: THEMES,
      setThemeId,
      cycleTheme,
      hydrated,
    }),
    [themeId, setThemeId, cycleTheme, hydrated],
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
 * Inline head script string to apply stored theme before React hydrates,
 * preventing any flash of wrong theme on SSR reload.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var q=new URLSearchParams(location.search).get('theme');var v=(q==='ukiyoe'||q==='doujin')?q:localStorage.getItem(k);if(v==='ukiyoe'||v==='doujin'){document.documentElement.setAttribute('data-theme',v);if(q)localStorage.setItem(k,v);}else{document.documentElement.setAttribute('data-theme','${DEFAULT_THEME_ID}');}}catch(e){document.documentElement.setAttribute('data-theme','${DEFAULT_THEME_ID}');}})();`
