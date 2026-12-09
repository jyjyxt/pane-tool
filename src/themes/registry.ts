import type { ColorMode, ThemeDefinition, ThemeId } from './types'

/**
 * Central Theme Registry.
 * Every theme uses the exact same layout and DOM structure — switching themes
 * swaps `[data-theme="..."]` and `[data-color-mode="..."]` CSS tokens,
 * panel frames, button shapes, divider rules, typography, and textures.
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
      accent: '#D4553E',
      accentSecondary: '#35608C',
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
  {
    id: 'ansi-bbs',
    name: 'ANSI BBS',
    nativeName: '夜猫终端',
    shortLabel: 'ANSI BBS',
    tagline: 'CRT phosphor cyan, cobalt bracket buttons, corner-node box frames',
    preview: {
      paper: '#E7F0EF',
      surface: '#F2F7F6',
      ink: '#0E2629',
      accent: '#0E7E87',
      accentSecondary: '#1F3DB8',
    },
    darkPreview: {
      paper: '#080B0D',
      surface: '#0C1215',
      ink: '#B8ECEC',
      accent: '#44D4DA',
      accentSecondary: '#2440C8',
    },
  },
  {
    id: 'nudge',
    name: 'Nudge Dial',
    nativeName: '旋钮触感',
    shortLabel: 'NUDGE',
    tagline: 'Matte obsidian chassis, 3D rose duration pills, dial tick ruler & yellow sticker badge',
    preview: {
      paper: '#F4F4F1',
      surface: '#FBFAF7',
      ink: '#121214',
      accent: '#E0245E',
      accentSecondary: '#7346D9',
    },
    darkPreview: {
      paper: '#0B0B0C',
      surface: '#121214',
      ink: '#F5F5F7',
      accent: '#F5326F',
      accentSecondary: '#8457EA',
    },
  },
  {
    id: 'eink',
    name: 'E-Ink Bento',
    nativeName: '纸墨便当',
    shortLabel: 'E-INK',
    tagline: 'Paper-first monochrome Bento tiles, crisp 1px hairlines, ink-black pills & mechanical odometer digits',
    preview: {
      paper: '#F2F1ED',
      surface: '#F7F6F2',
      ink: '#141414',
      accent: '#141414',
      accentSecondary: '#5A5954',
    },
    darkPreview: {
      paper: '#121211',
      surface: '#181816',
      ink: '#F0EFEA',
      accent: '#F0EFEA',
      accentSecondary: '#9E9D96',
    },
  },
] as const

export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'] as const

export const DEFAULT_THEME_ID: ThemeId = 'nudge'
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
