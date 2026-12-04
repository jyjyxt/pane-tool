import type { ColorMode, ThemeDefinition, ThemeId } from './types'

/**
 * Central Theme Registry.
 * Every theme uses the exact same layout and DOM structure — switching themes
 * only swaps `[data-theme="..."]` and `[data-color-mode="..."]` CSS tokens,
 * typography, borders, and textures.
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
      surface: '#ECE2CF',
      ink: '#1E2124',
      accent: '#A83A26',
      accentSecondary: '#1D354F',
    },
    darkPreview: {
      paper: '#131820',
      surface: '#1A212C',
      ink: '#ECE3D2',
      accent: '#D95B43',
      accentSecondary: '#3B6998',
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
      surface: '#DDD8CC',
      ink: '#232321',
      accent: '#A63429',
      accentSecondary: '#244078',
    },
    darkPreview: {
      paper: '#181816',
      surface: '#20201D',
      ink: '#EDE8DC',
      accent: '#D64D40',
      accentSecondary: '#5C88DB',
    },
  },
] as const

export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'] as const

export const DEFAULT_THEME_ID: ThemeId = 'ukiyoe'
export const DEFAULT_COLOR_MODE: ColorMode = 'system'

export const THEME_STORAGE_KEY = 'panetool:theme:v1'
export const COLOR_MODE_STORAGE_KEY = 'panetool:color-mode:v1'

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((t) => t.id === value)
}

export function isColorMode(value: string | null | undefined): value is ColorMode {
  return value === 'light' || value === 'dark' || value === 'system'
}

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
