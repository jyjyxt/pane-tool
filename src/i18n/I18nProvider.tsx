import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { importWithRetry } from '#/lib/chunkRecovery'
import type { ThemeId } from '#/themes/types'
import type { ToolCategoryId, ToolSummary } from '#/tools/types'
import { EN_MESSAGES } from './messages/en'
import type {
  LocaleDefinition,
  LocaleId,
  LocalizedCategory,
  LocalizedTheme,
  LocalizedTool,
  Messages,
} from './types'

const LOCALE_STORAGE_KEY = 'panetool:locale:v1'
const DEFAULT_LOCALE: LocaleId = 'en'

const LOCALES: readonly LocaleDefinition[] = [
  {
    id: 'en',
    nativeName: 'English',
    code: 'EN',
    description: 'English interface & documentation',
  },
  {
    id: 'zh-CN',
    nativeName: '简体中文',
    code: 'ZH',
    description: '简体中文界面与中文检索关键词',
  },
  {
    id: 'ja',
    nativeName: '日本語',
    code: 'JA',
    description: '日本語インターフェースと検索キーワード',
  },
] as const

const messageCache = new Map<LocaleId, Messages>([['en', EN_MESSAGES]])
const pendingMessageLoads = new Map<LocaleId, Promise<Messages>>()

async function loadMessages(locale: LocaleId): Promise<Messages> {
  const cached = messageCache.get(locale)
  if (cached) return cached

  const inflight = pendingMessageLoads.get(locale)
  if (inflight) return inflight

  const promise = (async () => {
    let loaded: Messages
    if (locale === 'zh-CN') {
      const mod = await importWithRetry(() => import('./messages/zh-CN'))
      loaded = mod.ZH_CN_MESSAGES
    } else if (locale === 'ja') {
      const mod = await importWithRetry(() => import('./messages/ja'))
      loaded = mod.JA_MESSAGES
    } else {
      loaded = EN_MESSAGES
    }
    messageCache.set(locale, loaded)
    return loaded
  })().finally(() => {
    pendingMessageLoads.delete(locale)
  })

  pendingMessageLoads.set(locale, promise)
  return promise
}

export function isLocaleId(value: string | null | undefined): value is LocaleId {
  return value === 'en' || value === 'zh-CN' || value === 'ja'
}

function normalizeLocale(value: string | null | undefined): LocaleId | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (isLocaleId(trimmed)) return trimmed
  const lower = trimmed.toLowerCase().replace(/_/g, '-')
  if (
    lower === 'zh' ||
    lower === 'zh-cn' ||
    lower === 'zh-sg' ||
    lower === 'zh-hans' ||
    lower.startsWith('zh-hans-')
  ) {
    return 'zh-CN'
  }
  if (lower === 'ja' || lower.startsWith('ja-')) return 'ja'
  if (lower === 'en' || lower.startsWith('en-')) return 'en'
  return null
}

function detectBrowserLocale(): LocaleId {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : []
  for (const tag of candidates) {
    const matched = normalizeLocale(tag)
    if (matched) return matched
  }
  return DEFAULT_LOCALE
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
  // First visit (no URL param and no persisted locale): detect browser language once
  // across the 3 supported locales (en / zh-CN / ja), falling back to en, and persist it.
  const detected = detectBrowserLocale()
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, detected)
  } catch {
    // ignore storage errors
  }
  return detected
}

interface I18nContextValue {
  locale: LocaleId
  locales: readonly LocaleDefinition[]
  setLocale: (next: LocaleId) => void
  messages: Messages
  getCategoryCopy: (id: ToolCategoryId) => LocalizedCategory
  getToolCopy: (tool: ToolSummary) => LocalizedTool
  getThemeCopy: (id: ThemeId) => LocalizedTheme
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Always start with DEFAULT_LOCALE for deterministic SSR hydration,
  // then sync with stored / URL preference on mount and lazy-load non-default bundles.
  const [locale, setLocaleState] = useState<LocaleId>(DEFAULT_LOCALE)
  const [messages, setMessages] = useState<Messages>(EN_MESSAGES)

  useEffect(() => {
    const initial = readInitialLocale()
    setLocaleState(initial)
    if (typeof document !== 'undefined') {
      document.documentElement.lang = initial
    }
    const cachedMsg = messageCache.get(initial)
    if (cachedMsg) setMessages(cachedMsg)
  }, [])

  useEffect(() => {
    let cancelled = false

    const cachedMsg = messageCache.get(locale)
    if (cachedMsg) {
      setMessages(cachedMsg)
    } else {
      void loadMessages(locale).then((loaded) => {
        if (!cancelled) setMessages(loaded)
      })
    }

    return () => {
      cancelled = true
    }
  }, [locale])

  const setLocale = useCallback((next: LocaleId) => {
    setLocaleState(next)
    const cachedMsg = messageCache.get(next)
    if (cachedMsg) setMessages(cachedMsg)
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next
    }
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  const getCategoryCopy = useCallback(
    (id: ToolCategoryId): LocalizedCategory => messages.categories[id],
    [messages],
  )

  const getToolCopy = useCallback(
    (tool: ToolSummary): LocalizedTool =>
      tool.i18n?.[locale] ??
      tool.i18n?.en ?? {
        name: tool.name,
        shortName: tool.shortName,
        description: tool.description,
      },
    [locale],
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
