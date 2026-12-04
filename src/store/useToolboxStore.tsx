import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ToolCategoryId } from '#/tools/types'

const FAVORITES_KEY = 'panetool:favorites:v1'
const RECENT_KEY = 'panetool:recent:v1'

const DEFAULT_FAVORITES = ['json-formatter', 'jwt-decoder', 'base64', 'regex-tester', 'timestamp']
const DEFAULT_RECENT = ['json-formatter', 'base64', 'jwt-decoder', 'cron-explainer', 'color-converter']

interface ToolboxStoreValue {
  favorites: string[]
  recentIds: string[]
  searchQuery: string
  selectedCategory: ToolCategoryId | 'all' | 'favorites'
  commandOpen: boolean
  setSearchQuery: (q: string) => void
  setSelectedCategory: (cat: ToolCategoryId | 'all' | 'favorites') => void
  setCommandOpen: (open: boolean) => void
  toggleFavorite: (toolId: string) => void
  isFavorite: (toolId: string) => boolean
  recordVisit: (toolId: string) => void
  clearRecent: () => void
}

const ToolboxContext = createContext<ToolboxStoreValue | null>(null)

function safeReadStringArray(key: string, fallback: string[]): string[] {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
      return parsed
    }
  } catch {
    // ignore storage errors
  }
  return fallback
}

export function ToolboxProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>(DEFAULT_FAVORITES)
  const [recentIds, setRecentIds] = useState<string[]>(DEFAULT_RECENT)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<ToolCategoryId | 'all' | 'favorites'>('all')
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    setFavorites(safeReadStringArray(FAVORITES_KEY, DEFAULT_FAVORITES))
    setRecentIds(safeReadStringArray(RECENT_KEY, DEFAULT_RECENT))
  }, [])

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((open) => !open)
      } else if (e.key === 'Escape') {
        setCommandOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const toggleFavorite = useCallback((toolId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(toolId)
        ? prev.filter((id) => id !== toolId)
        : [toolId, ...prev]
      try {
        window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const isFavorite = useCallback(
    (toolId: string) => favorites.includes(toolId),
    [favorites],
  )

  const recordVisit = useCallback((toolId: string) => {
    setRecentIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 8)
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const clearRecent = useCallback(() => {
    setRecentIds([])
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify([]))
    } catch {
      // ignore
    }
  }, [])

  const value = useMemo<ToolboxStoreValue>(
    () => ({
      favorites,
      recentIds,
      searchQuery,
      selectedCategory,
      commandOpen,
      setSearchQuery,
      setSelectedCategory,
      setCommandOpen,
      toggleFavorite,
      isFavorite,
      recordVisit,
      clearRecent,
    }),
    [
      favorites,
      recentIds,
      searchQuery,
      selectedCategory,
      commandOpen,
      toggleFavorite,
      isFavorite,
      recordVisit,
      clearRecent,
    ],
  )

  return <ToolboxContext.Provider value={value}>{children}</ToolboxContext.Provider>
}

export function useToolboxStore(): ToolboxStoreValue {
  const ctx = useContext(ToolboxContext)
  if (!ctx) {
    throw new Error('useToolboxStore must be used within a ToolboxProvider')
  }
  return ctx
}
