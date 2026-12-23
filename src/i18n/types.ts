import type { ColorMode, ThemeId } from '#/themes/types'
import type { ToolCategoryId } from '#/tools/types'

export type LocaleId = 'en' | 'zh-CN' | 'ja'

export interface LocaleDefinition {
  id: LocaleId
  nativeName: string
  code: string
  description: string
}

export interface LocalizedCategory {
  name: string
  shortName: string
  description: string
}

export interface LocalizedTool {
  name: string
  shortName: string
  description: string
  keywords?: string[]
}

export interface LocalizedTheme {
  name: string
  tagline: string
  details: string[]
}

export interface Messages {
  brand: {
    subtitle: string
    localBadge: string
  }
  nav: {
    primaryAria: string
    catalog: string
    saved: string
    search: string
    settings: string
    feedback: string
    privacy: string
    searchToolsAria: string
    toggleNavAria: string
    openSettingsAria: string
  }
  common: {
    copy: string
    copied: string
    copyTitle: string
    outputPlaceholder: string
    active: string
    light: string
    dark: string
    backToCatalog: string
    openTool: string
    saveTool: string
    saved: string
    removeBookmark: string
    resetFilter: string
  }
  catalog: {
    clientSideUtilities: (count: number) => string
    openSourceBadge: string
    openSourceButton: string
    heroHeadline: string
    heroDescription: string
    browseCatalog: string
    appearanceSettings: string
    quickJump: (shortcut: string) => string
    pillars: {
      localTop: string
      localSub: string
      toolsTop: (count: number) => string
      toolsSub: string
      latencyTop: string
      latencySub: string
      cssTop: string
      cssSub: string
    }
    currentEdition: string
    workbenchLine1: string
    workbenchLine2: string
    handcraftedUtilities: (count: number) => string
    developerDisciplines: (count: number) => string
    savedBookmarks: (count: number) => string
    styleWorld: string
    styleCardNote: string
    openStyleSettings: string
    completeIndex: string
    savedCollection: string
    sectionZone: (zone: string) => string
    allDeveloperTools: string
    bookmarkedTools: string
    searchPlaceholder: string
    tabAll: (count: number) => string
    tabSaved: (count: number) => string
    noMatchingTools: string
    allToolsHidden: string
    manageToolsInSettings: string
    prevPage: string
    nextPage: string
    pageIndicator: (page: number, totalPages: number) => string
    showingRange: (start: number, end: number, total: number) => string
  }
  workspace: {
    relatedTools: string
    viewAllInCategory: (name: string) => string
    notFoundEyebrow: string
    notFoundTitle: string
    notFoundMessage: (toolId: string) => string
    categoryNotFoundTitle: string
    categoryNotFoundMessage: (categoryId: string) => string
  }
  commandPalette: {
    placeholder: string
    closeAria: string
    quickPreferences: string
    openSettings: string
    noResults: (query: string) => string
    allToolsHidden: string
    footerNavigate: string
    footerShortcuts: (pasteShortcut: string) => string
  }
  settings: {
    eyebrow: string
    title: string
    description: string
    styleEyebrow: string
    styleTitle: string
    styleDescription: string
    colorModeEyebrow: string
    colorModeTitle: string
    colorModeDescription: string
    colorModeOptions: Record<
      ColorMode,
      {
        label: string
        description: string
      }
    >
    systemDetected: (mode: 'light' | 'dark') => string
    languageEyebrow: string
    languageTitle: string
    languageDescription: string
    toolsEyebrow: string
    toolsTitle: string
    toolsDescription: string
    toolsCountBadge: (visible: number, total: number) => string
    showAllTools: string
    hideAllTools: string
    categoryShowAll: string
    categoryHideAll: string
    allToolsHiddenHint: string
    filterToolsPlaceholder: string
    previewEyebrow: string
    previewTitle: string
    previewSampleTitle: string
    previewSampleBody: string
    previewPrimaryBtn: string
    previewSecondaryBtn: string
    previewGhostBtn: string
    previewInputPlaceholder: string
    workspaceEyebrow: string
    workspaceTitle: string
    shortcutsLabel: string
    shortcutCommand: string
    shortcutStyle: string
    shortcutDarkMode: string
    savedCountLabel: string
    recentCountLabel: string
    clearRecent: string
    recentCleared: string
    resetDefaults: string
    defaultsRestored: string
    contactEyebrow: string
    contactTitle: string
    contactDescription: string
    contactQrAlt: string
    contactJoinTelegram: string
    contactCopyLink: string
  }
  themes: Record<ThemeId, LocalizedTheme>
  categories: Record<ToolCategoryId, LocalizedCategory>
}
