import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { TOOL_CATEGORIES } from '#/tools/categories'
import { TOOLS } from '#/tools/registry'
import type { ToolCategory, ToolCategoryId, ToolDefinition } from '#/tools/types'

const FAVORITES_KEY = 'panetool:favorites:v1'
const RECENT_KEY = 'panetool:recent:v1'
const HIDDEN_TOOLS_KEY = 'panetool:hidden-tools:v1'

const DEFAULT_FAVORITES = ['image-compressor', 'image-converter', 'json-formatter', 'base64', 'timestamp']
const DEFAULT_RECENT = ['image-compressor', 'image-converter', 'image-resizer', 'json-formatter', 'color-converter']
const ALL_TOOL_IDS = TOOLS.map((t) => t.id)
const VALID_TOOL_ID_SET = new Set(ALL_TOOL_IDS)

interface ToolboxStoreValue {
  favorites: string[]
  visibleFavorites: string[]
  recentIds: string[]
  hiddenToolIds: string[]
  visibleTools: ToolDefinition[]
  visibleCategories: ToolCategory[]
  searchQuery: string
  selectedCategory: ToolCategoryId | 'all' | 'favorites'
  commandOpen: boolean
  setSearchQuery: (q: string) => void
  setSelectedCategory: (cat: ToolCategoryId | 'all' | 'favorites') => void
  setCommandOpen: (open: boolean) => void
  toggleFavorite: (toolId: string) => void
  isFavorite: (toolId: string) => boolean
  isToolVisible: (toolId: string) => boolean
  toggleToolVisibility: (toolId: string) => void
  setToolVisible: (toolId: string, visible: boolean) => void
  setCategoryVisible: (categoryId: ToolCategoryId, visible: boolean) => void
  showAllTools: () => void
  hideAllTools: () => void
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

function safeWriteStringArray(key: string, value: string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage errors
  }
}

export function ToolboxProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>(DEFAULT_FAVORITES)
  const [recentIds, setRecentIds] = useState<string[]>(DEFAULT_RECENT)
  const [hiddenToolIds, setHiddenToolIds] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<ToolCategoryId | 'all' | 'favorites'>('all')
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    setFavorites(safeReadStringArray(FAVORITES_KEY, DEFAULT_FAVORITES))
    setRecentIds(safeReadStringArray(RECENT_KEY, DEFAULT_RECENT))
    const storedHidden = safeReadStringArray(HIDDEN_TOOLS_KEY, [])
    const sanitized = Array.from(new Set(storedHidden.filter((id) => VALID_TOOL_ID_SET.has(id))))
    setHiddenToolIds(sanitized)
  }, [])

  const hiddenToolSet = useMemo(() => new Set(hiddenToolIds), [hiddenToolIds])

  const visibleTools = useMemo(
    () => TOOLS.filter((t) => !hiddenToolSet.has(t.id)),
    [hiddenToolSet],
  )

  const visibleCategories = useMemo(
    () => TOOL_CATEGORIES.filter((cat) => visibleTools.some((t) => t.category === cat.id)),
    [visibleTools],
  )

  const visibleFavorites = useMemo(
    () => favorites.filter((id) => VALID_TOOL_ID_SET.has(id) && !hiddenToolSet.has(id)),
    [favorites, hiddenToolSet],
  )

  // Reset selectedCategory to 'all' if the currently active category has no visible tools left
  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      selectedCategory !== 'favorites' &&
      !visibleCategories.some((c) => c.id === selectedCategory)
    ) {
      setSelectedCategory('all')
    }
  }, [selectedCategory, visibleCategories])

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
      safeWriteStringArray(FAVORITES_KEY, next)
      return next
    })
  }, [])

  const isFavorite = useCallback(
    (toolId: string) => favorites.includes(toolId),
    [favorites],
  )

  const isToolVisible = useCallback(
    (toolId: string) => !hiddenToolSet.has(toolId),
    [hiddenToolSet],
  )

  const toggleToolVisibility = useCallback((toolId: string) => {
    setHiddenToolIds((prev) => {
      const next = prev.includes(toolId)
        ? prev.filter((id) => id !== toolId)
        : [...prev, toolId]
      safeWriteStringArray(HIDDEN_TOOLS_KEY, next)
      return next
    })
  }, [])

  const setToolVisible = useCallback((toolId: string, visible: boolean) => {
    setHiddenToolIds((prev) => {
      const currentlyHidden = prev.includes(toolId)
      if (visible && !currentlyHidden) return prev
      if (!visible && currentlyHidden) return prev
      const next = visible
        ? prev.filter((id) => id !== toolId)
        : [...prev, toolId]
      safeWriteStringArray(HIDDEN_TOOLS_KEY, next)
      return next
    })
  }, [])

  const setCategoryVisible = useCallback((categoryId: ToolCategoryId, visible: boolean) => {
    const categoryToolIds = TOOLS.filter((t) => t.category === categoryId).map((t) => t.id)
    const categoryToolSet = new Set(categoryToolIds)
    setHiddenToolIds((prev) => {
      const next = visible
        ? prev.filter((id) => !categoryToolSet.has(id))
        : Array.from(new Set([...prev, ...categoryToolIds]))
      safeWriteStringArray(HIDDEN_TOOLS_KEY, next)
      return next
    })
  }, [])

  const showAllTools = useCallback(() => {
    setHiddenToolIds([])
    safeWriteStringArray(HIDDEN_TOOLS_KEY, [])
  }, [])

  const hideAllTools = useCallback(() => {
    const allIds = [...ALL_TOOL_IDS]
    setHiddenToolIds(allIds)
    safeWriteStringArray(HIDDEN_TOOLS_KEY, allIds)
  }, [])

  const recordVisit = useCallback((toolId: string) => {
    setRecentIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 8)
      safeWriteStringArray(RECENT_KEY, next)
      return next
    })
  }, [])

  const clearRecent = useCallback(() => {
    setRecentIds([])
    safeWriteStringArray(RECENT_KEY, [])
  }, [])

  const value = useMemo<ToolboxStoreValue>(
    () => ({
      favorites,
      visibleFavorites,
      recentIds,
      hiddenToolIds,
      visibleTools,
      visibleCategories,
      searchQuery,
      selectedCategory,
      commandOpen,
      setSearchQuery,
      setSelectedCategory,
      setCommandOpen,
      toggleFavorite,
      isFavorite,
      isToolVisible,
      toggleToolVisibility,
      setToolVisible,
      setCategoryVisible,
      showAllTools,
      hideAllTools,
      recordVisit,
      clearRecent,
    }),
    [
      favorites,
      visibleFavorites,
      recentIds,
      hiddenToolIds,
      visibleTools,
      visibleCategories,
      searchQuery,
      selectedCategory,
      commandOpen,
      toggleFavorite,
      isFavorite,
      isToolVisible,
      toggleToolVisibility,
      setToolVisible,
      setCategoryVisible,
      showAllTools,
      hideAllTools,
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
