import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { EN_MESSAGES } from './messages/en'
import { JA_MESSAGES } from './messages/ja'
import { ZH_CN_MESSAGES } from './messages/zh-CN'
import type {
  LocaleDefinition,
  LocaleId,
  LocalizedCategory,
  LocalizedTheme,
  LocalizedTool,
  Messages,
} from './types'
import type { ThemeId } from '#/themes/types'
import type { ToolCategoryId } from '#/tools/types'

export const LOCALE_STORAGE_KEY = 'panetool:locale:v1'
export const DEFAULT_LOCALE: LocaleId = 'en'

const CJK_FONT_STYLESHEET_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&family=Noto+Serif+SC:wght@600;700&display=swap'

function ensureCjkFontsLoaded(locale: LocaleId) {
  if (typeof document === 'undefined') return
  if (locale !== 'zh-CN' && locale !== 'ja') return
  if (document.querySelector('link[data-pt-cjk-fonts="true"]')) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = CJK_FONT_STYLESHEET_URL
  link.setAttribute('data-pt-cjk-fonts', 'true')
  document.head.appendChild(link)
}

export const LOCALES: readonly LocaleDefinition[] = [
  {
    id: 'en',
    name: 'English',
    nativeName: 'English',
    code: 'EN',
    description: 'English interface & documentation',
  },
  {
    id: 'zh-CN',
    name: 'Simplified Chinese',
    nativeName: '简体中文',
    code: 'ZH',
    description: '简体中文界面与中文检索关键词',
  },
  {
    id: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    code: 'JA',
    description: '日本語インターフェースと検索キーワード',
  },
] as const

const MESSAGE_MAP: Record<LocaleId, Messages> = {
  en: EN_MESSAGES,
  'zh-CN': ZH_CN_MESSAGES,
  ja: JA_MESSAGES,
}

export function isLocaleId(value: string | null | undefined): value is LocaleId {
  return value === 'en' || value === 'zh-CN' || value === 'ja'
}

function normalizeLocale(value: string | null | undefined): LocaleId | null {
  if (!value) return null
  if (isLocaleId(value)) return value
  const lower = value.toLowerCase()
  if (lower === 'zh' || lower === 'zh-hans' || lower === 'zh-cn') return 'zh-CN'
  if (lower === 'ja-jp') return 'ja'
  if (lower.startsWith('en-')) return 'en'
  return null
}

function readInitialLocale(): LocaleId {
  if (typeof window === 'undefined') return DEFAULT_LOCALE
  try {
    const param = normalizeLocale(new URLSearchParams(window.location.search).get('lang'))
    if (param) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, param)
      return param
    }
  } catch {
    // ignore URL/storage errors
  }
  try {
    const stored = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY))
    if (stored) {
      return stored
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LOCALE
}

interface I18nContextValue {
  locale: LocaleId
  locales: readonly LocaleDefinition[]
  setLocale: (next: LocaleId) => void
  messages: Messages
  getCategoryCopy: (id: ToolCategoryId) => LocalizedCategory
  getToolCopy: (id: string) => LocalizedTool | undefined
  getThemeCopy: (id: ThemeId) => LocalizedTheme
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Always start with DEFAULT_LOCALE for deterministic SSR hydration,
  // then sync with stored / URL / browser preference on mount.
  const [locale, setLocaleState] = useState<LocaleId>(DEFAULT_LOCALE)

  useEffect(() => {
    const initial = readInitialLocale()
    setLocaleState(initial)
    if (typeof document !== 'undefined') {
      document.documentElement.lang = initial
    }
    ensureCjkFontsLoaded(initial)
  }, [])

  const setLocale = useCallback((next: LocaleId) => {
    setLocaleState(next)
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next
    }
    ensureCjkFontsLoaded(next)
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  const messages = MESSAGE_MAP[locale]

  const getCategoryCopy = useCallback(
    (id: ToolCategoryId): LocalizedCategory => messages.categories[id],
    [messages],
  )

  const getToolCopy = useCallback(
    (id: string): LocalizedTool | undefined => messages.tools[id],
    [messages],
  )

  const getThemeCopy = useCallback(
    (id: ThemeId): LocalizedTheme => messages.themes[id],
    [messages],
  )

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      locales: LOCALES,
      setLocale,
      messages,
      getCategoryCopy,
      getToolCopy,
      getThemeCopy,
    }),
    [locale, setLocale, messages, getCategoryCopy, getToolCopy, getThemeCopy],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider')
  }
  return ctx
}

export function useLocalizedCopy<T>(copyByLocale: Record<LocaleId, T>): T {
  const { locale } = useI18n()
  return copyByLocale[locale]
}
