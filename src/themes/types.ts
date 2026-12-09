export type ThemeId = 'ukiyoe' | 'doujin' | 'ansi-bbs' | 'nudge' | 'eink'

export type ColorMode = 'light' | 'dark' | 'system'

export type ResolvedColorMode = 'light' | 'dark'

export interface ThemePalettePreview {
  paper: string
  surface: string
  ink: string
  accent: string
  accentSecondary: string
}

export interface ThemeDefinition {
  id: ThemeId
  name: string
  nativeName: string
  shortLabel: string
  tagline: string
  preview: ThemePalettePreview
  darkPreview: ThemePalettePreview
}
