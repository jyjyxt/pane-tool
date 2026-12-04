export type ThemeId = 'ukiyoe' | 'doujin'

export interface ThemePalettePreview {
  paper: string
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
}
