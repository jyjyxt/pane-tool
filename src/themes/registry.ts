import type { ThemeDefinition, ThemeId } from './types'

/**
 * Central Theme Registry.
 * Every theme uses the exact same layout and DOM structure — switching themes
 * only swaps `[data-theme="..."]` CSS tokens, typography, borders, and textures.
 */
export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'ukiyoe',
    name: 'Ukiyo-e Press',
    nativeName: '浮世版画',
    shortLabel: 'UKIYO-E',
    tagline: 'Kozo paper, indigo & vermilion, editorial woodblock serif',
    preview: {
      paper: '#E5DAC5',
      ink: '#1E2124',
      accent: '#A83A26',
      accentSecondary: '#1D354F',
    },
  },
  {
    id: 'doujin',
    name: 'Doujin Catalog',
    nativeName: '同人目录',
    shortLabel: 'DOUJIN',
    tagline: 'Newsprint pulp, crimson rule, condensed grotesk & blue pen marks',
    preview: {
      paper: '#D5CFC3',
      ink: '#232321',
      accent: '#A63429',
      accentSecondary: '#244078',
    },
  },
] as const

export const DEFAULT_THEME_ID: ThemeId = 'ukiyoe'

export const THEME_STORAGE_KEY = 'panetool:theme:v1'

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((t) => t.id === value)
}

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
