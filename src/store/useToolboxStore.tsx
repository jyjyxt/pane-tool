import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { CATEGORY_BY_ID, TOOL_CATEGORIES } from '#/tools/categories'
import {
  getWorkspacePack,
  isWorkspacePackId,
  type WorkspacePack,
  type WorkspacePackId,
} from '#/tools/packs'
import type { ToolCategory, ToolCategoryId } from '#/tools/types'

const FAVORITES_KEY = 'panetool:favorites:v1'
const RECENT_KEY = 'panetool:recent:v1'
const HIDDEN_TOOLS_KEY = 'panetool:hidden-tools:v1'
const HIDDEN_CATEGORIES_KEY = 'panetool:hidden-categories:v1'
const HIDDEN_TOOL_CATEGORIES_KEY = 'panetool:hidden-tool-categories:v1'
const ACTIVE_PACK_KEY = 'panetool:active-pack:v1'

const DEFAULT_FAVORITES = [
  'image-compressor',
  'image-converter',
  'json-formatter',
  'base64-encoder',
  'base64-decoder',
  'timestamp',
]

const LEGACY_TOOL_ID_EXPANSIONS: Record<string, readonly string[]> = {
  base64: ['base64-encoder', 'base64-decoder'],
}

function migrateToolIds(ids: string[], expandAll: boolean): { list: string[]; changed: boolean } {
  let changed = false
  const out: string[] = []
  const seen = new Set<string>()
  for (const id of ids) {
    const mapped = LEGACY_TOOL_ID_EXPANSIONS[id]
    if (mapped) {
      changed = true
      const replacements = expandAll ? mapped : [mapped[0]]
      for (const nextId of replacements) {
        if (!seen.has(nextId)) {
          seen.add(nextId)
          out.push(nextId)
        }
      }
    } else if (!seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
  }
  return { list: out, changed }
}
const DEFAULT_RECENT = [
  'image-compressor',
  'image-converter',
  'image-resizer',
  'json-formatter',
  'color-converter',
]

/**
 * Pure user-preference ID store.
 *
 * Intentionally decoupled from the full tool catalog so the client never needs
 * all tool definitions in memory (supports scaling to 10k+ tools seamlessly).
 */
interface ToolboxStoreValue {
  favorites: string[]
  visibleFavorites: string[]
  recentIds: string[]
  hiddenToolIds: string[]
  hiddenCategoryIds: ToolCategoryId[]
  visibleCategories: ToolCategory[]
  activePackId: WorkspacePackId | null
  activePack: WorkspacePack | null
  searchQuery: string
  commandOpen: boolean
  setActivePackId: (packId: WorkspacePackId | null) => void
  setSearchQuery: (q: string) => void
  setCommandOpen: (open: boolean) => void
  toggleFavorite: (toolId: string) => void
  isFavorite: (toolId: string) => boolean
  isToolVisible: (toolId: string, categoryId?: ToolCategoryId) => boolean
  getVisibleCountForCategory: (categoryId: ToolCategoryId, totalInCategory: number) => number
  getTotalVisibleCount: (categoryCounts: Record<ToolCategoryId, number>) => number
  toggleToolVisibility: (toolId: string, categoryId?: ToolCategoryId) => void
  setCategoryVisible: (categoryId: ToolCategoryId, visible: boolean) => void
  showAllTools: () => void
  hideAllCategories: () => void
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

function safeReadCategoryMap(key: string): Record<string, ToolCategoryId> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const result: Record<string, ToolCategoryId> = {}
      for (const [toolId, catId] of Object.entries(parsed)) {
        if (typeof catId === 'string' && CATEGORY_BY_ID.has(catId)) {
          result[toolId] = catId as ToolCategoryId
        }
      }
      return result
    }
  } catch {
    // ignore storage errors
  }
  return {}
}

function safeWriteJson(key: string, value: unknown): void {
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
  const [hiddenCategoryIds, setHiddenCategoryIds] = useState<ToolCategoryId[]>([])
  const [hiddenToolCategoryMap, setHiddenToolCategoryMap] = useState<
    Record<string, ToolCategoryId>
  >({})
  const [activePackId, setActivePackIdState] = useState<WorkspacePackId | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    try {
      const paramPack = new URLSearchParams(window.location.search).get('pack')
      if (paramPack === 'all' || paramPack === 'none') {
        window.localStorage.removeItem(ACTIVE_PACK_KEY)
        setActivePackIdState(null)
      } else if (isWorkspacePackId(paramPack)) {
        window.localStorage.setItem(ACTIVE_PACK_KEY, paramPack)
        setActivePackIdState(paramPack)
      } else {
        const storedPack = window.localStorage.getItem(ACTIVE_PACK_KEY)
        if (isWorkspacePackId(storedPack)) {
          setActivePackIdState(storedPack)
        }
      }
    } catch {
      // ignore URL/storage errors
    }

    const favMigration = migrateToolIds(
      safeReadStringArray(FAVORITES_KEY, DEFAULT_FAVORITES),
      true,
    )
    if (favMigration.changed) safeWriteJson(FAVORITES_KEY, favMigration.list)
    setFavorites(favMigration.list)

    const recentMigration = migrateToolIds(
      safeReadStringArray(RECENT_KEY, DEFAULT_RECENT),
      false,
    )
    if (recentMigration.changed) safeWriteJson(RECENT_KEY, recentMigration.list)
    setRecentIds(recentMigration.list)

    const hiddenMigration = migrateToolIds(
      safeReadStringArray(HIDDEN_TOOLS_KEY, []),
      true,
    )
    if (hiddenMigration.changed) safeWriteJson(HIDDEN_TOOLS_KEY, hiddenMigration.list)
    setHiddenToolIds(hiddenMigration.list)

    const storedHiddenCats = Array.from(
      new Set(
        safeReadStringArray(HIDDEN_CATEGORIES_KEY, []).filter((id): id is ToolCategoryId =>
          CATEGORY_BY_ID.has(id),
        ),
      ),
    )
    setHiddenCategoryIds(storedHiddenCats)

    const storedHiddenMap = safeReadCategoryMap(HIDDEN_TOOL_CATEGORIES_KEY)
    let mapChanged = false
    for (const [legacyId, replacements] of Object.entries(LEGACY_TOOL_ID_EXPANSIONS)) {
      const catId = storedHiddenMap[legacyId]
      if (catId) {
        delete storedHiddenMap[legacyId]
        for (const nextId of replacements) {
          storedHiddenMap[nextId] = catId
        }
        mapChanged = true
      }
    }
    if (mapChanged) safeWriteJson(HIDDEN_TOOL_CATEGORIES_KEY, storedHiddenMap)
    setHiddenToolCategoryMap(storedHiddenMap)
  }, [])

  const hiddenToolSet = useMemo(() => new Set(hiddenToolIds), [hiddenToolIds])
  const hiddenCategorySet = useMemo(() => new Set(hiddenCategoryIds), [hiddenCategoryIds])
  const favoriteSet = useMemo(() => new Set(favorites), [favorites])
  const activePack = useMemo(() => getWorkspacePack(activePackId), [activePackId])

  const setActivePackId = useCallback((packId: WorkspacePackId | null) => {
    setActivePackIdState(packId)
    try {
      if (packId) {
        window.localStorage.setItem(ACTIVE_PACK_KEY, packId)
      } else {
        window.localStorage.removeItem(ACTIVE_PACK_KEY)
      }
      const url = new URL(window.location.href)
      if (url.searchParams.has('pack')) {
        if (packId) {
          url.searchParams.set('pack', packId)
        } else {
          url.searchParams.delete('pack')
        }
        window.history.replaceState(window.history.state, '', url.toString())
      }
    } catch {
      // ignore storage/history errors
    }
  }, [])

  const visibleCategories = useMemo(
    () =>
      TOOL_CATEGORIES.filter((cat) => {
        if (hiddenCategorySet.has(cat.id)) return false
        if (activePack && !(activePack.categoryCounts[cat.id] ?? 0)) return false
        return true
      }),
    [hiddenCategorySet, activePack],
  )

  const visibleFavorites = useMemo(
    () =>
      favorites.filter((id) => {
        if (hiddenToolSet.has(id)) return false
        if (activePack && !activePack.toolIdSet.has(id)) return false
        return true
      }),
    [favorites, hiddenToolSet, activePack],
  )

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
      safeWriteJson(FAVORITES_KEY, next)
      return next
    })
  }, [])

  const isFavorite = useCallback(
    (toolId: string) => favoriteSet.has(toolId),
    [favoriteSet],
  )

  const isToolVisible = useCallback(
    (toolId: string, categoryId?: ToolCategoryId) => {
      if (activePack && !activePack.toolIdSet.has(toolId)) return false
      if (categoryId && hiddenCategorySet.has(categoryId)) return false
      return !hiddenToolSet.has(toolId)
    },
    [activePack, hiddenToolSet, hiddenCategorySet],
  )

  const hiddenCountByCategory = useMemo(() => {
    const counts: Partial<Record<ToolCategoryId, number>> = {}
    for (const toolId of hiddenToolIds) {
      const catId = hiddenToolCategoryMap[toolId]
      if (catId) {
        counts[catId] = (counts[catId] ?? 0) + 1
      }
    }
    return counts
  }, [hiddenToolIds, hiddenToolCategoryMap])

  const getHiddenCountForCategory = useCallback(
    (categoryId: ToolCategoryId, totalInCategory: number) => {
      if (hiddenCategorySet.has(categoryId)) return totalInCategory
      return Math.min(totalInCategory, hiddenCountByCategory[categoryId] ?? 0)
    },
    [hiddenCategorySet, hiddenCountByCategory],
  )

  const getVisibleCountForCategory = useCallback(
    (categoryId: ToolCategoryId, totalInCategory: number) => {
      if (hiddenCategorySet.has(categoryId)) return 0
      if (activePack) {
        let count = 0
        for (const t of activePack.tools) {
          if (t.category === categoryId && !hiddenToolSet.has(t.id)) {
            count++
          }
        }
        return Math.min(totalInCategory, count)
      }
      return Math.max(0, totalInCategory - getHiddenCountForCategory(categoryId, totalInCategory))
    },
    [hiddenCategorySet, activePack, hiddenToolSet, getHiddenCountForCategory],
  )

  const getTotalVisibleCount = useCallback(
    (categoryCounts: Record<ToolCategoryId, number>) => {
      let total = 0
      for (const cat of TOOL_CATEGORIES) {
        const count = categoryCounts[cat.id] ?? 0
        total += getVisibleCountForCategory(cat.id, count)
      }
      return total
    },
    [getVisibleCountForCategory],
  )

  const toggleToolVisibility = useCallback(
    (toolId: string, categoryId?: ToolCategoryId) => {
      // If the tool's entire category was hidden, unhiding one tool unhides the category
      // (unless caller uses setCategoryVisible). Keep behavior intuitive:
      if (categoryId && hiddenCategorySet.has(categoryId)) {
        setHiddenCategoryIds((prev) => {
          const next = prev.filter((id) => id !== categoryId)
          safeWriteJson(HIDDEN_CATEGORIES_KEY, next)
          return next
        })
        setHiddenToolIds((prev) => {
          const next = prev.filter((id) => id !== toolId)
          safeWriteJson(HIDDEN_TOOLS_KEY, next)
          return next
        })
        return
      }

      setHiddenToolIds((prev) => {
        const isCurrentlyHidden = prev.includes(toolId)
        const next = isCurrentlyHidden
          ? prev.filter((id) => id !== toolId)
          : [...prev, toolId]
        safeWriteJson(HIDDEN_TOOLS_KEY, next)

        setHiddenToolCategoryMap((prevMap) => {
          const nextMap = { ...prevMap }
          if (isCurrentlyHidden) {
            delete nextMap[toolId]
          } else if (categoryId) {
            nextMap[toolId] = categoryId
          }
          safeWriteJson(HIDDEN_TOOL_CATEGORIES_KEY, nextMap)
          return nextMap
        })

        return next
      })
    },
    [hiddenCategorySet],
  )

  const setCategoryVisible = useCallback(
    (categoryId: ToolCategoryId, visible: boolean) => {
      setHiddenCategoryIds((prev) => {
        const currentlyHidden = prev.includes(categoryId)
        if (visible && !currentlyHidden) return prev
        if (!visible && currentlyHidden) return prev
        const next = visible
          ? prev.filter((id) => id !== categoryId)
          : [...prev, categoryId]
        safeWriteJson(HIDDEN_CATEGORIES_KEY, next)
        return next
      })

      // Clear individual tool overrides inside this category so category toggle is authoritative
      setHiddenToolIds((prev) => {
        const next = prev.filter((id) => hiddenToolCategoryMap[id] !== categoryId)
        if (next.length !== prev.length) {
          safeWriteJson(HIDDEN_TOOLS_KEY, next)
        }
        return next
      })

      setHiddenToolCategoryMap((prevMap) => {
        const nextMap = { ...prevMap }
        let changed = false
        for (const [toolId, catId] of Object.entries(nextMap)) {
          if (catId === categoryId) {
            delete nextMap[toolId]
            changed = true
          }
        }
        if (changed) {
          safeWriteJson(HIDDEN_TOOL_CATEGORIES_KEY, nextMap)
        }
        return changed ? nextMap : prevMap
      })
    },
    [hiddenToolCategoryMap],
  )

  const showAllTools = useCallback(() => {
    setActivePackId(null)
    setHiddenToolIds([])
    setHiddenCategoryIds([])
    setHiddenToolCategoryMap({})
    safeWriteJson(HIDDEN_TOOLS_KEY, [])
    safeWriteJson(HIDDEN_CATEGORIES_KEY, [])
    safeWriteJson(HIDDEN_TOOL_CATEGORIES_KEY, {})
  }, [setActivePackId])

  const hideAllCategories = useCallback(() => {
    const allCats = TOOL_CATEGORIES.map((c) => c.id)
    setHiddenCategoryIds(allCats)
    setHiddenToolIds([])
    setHiddenToolCategoryMap({})
    safeWriteJson(HIDDEN_CATEGORIES_KEY, allCats)
    safeWriteJson(HIDDEN_TOOLS_KEY, [])
    safeWriteJson(HIDDEN_TOOL_CATEGORIES_KEY, {})
  }, [])

  const recordVisit = useCallback((toolId: string) => {
    setRecentIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 8)
      safeWriteJson(RECENT_KEY, next)
      return next
    })
  }, [])

  const clearRecent = useCallback(() => {
    setRecentIds([])
    safeWriteJson(RECENT_KEY, [])
  }, [])

  const value = useMemo<ToolboxStoreValue>(
    () => ({
      favorites,
      visibleFavorites,
      recentIds,
      hiddenToolIds,
      hiddenCategoryIds,
      visibleCategories,
      activePackId,
      activePack,
      searchQuery,
      commandOpen,
      setActivePackId,
      setSearchQuery,
      setCommandOpen,
      toggleFavorite,
      isFavorite,
      isToolVisible,
      getVisibleCountForCategory,
      getTotalVisibleCount,
      toggleToolVisibility,
      setCategoryVisible,
      showAllTools,
      hideAllCategories,
      recordVisit,
      clearRecent,
    }),
    [
      favorites,
      visibleFavorites,
      recentIds,
      hiddenToolIds,
      hiddenCategoryIds,
      visibleCategories,
      activePackId,
      activePack,
      searchQuery,
      commandOpen,
      setActivePackId,
      toggleFavorite,
      isFavorite,
      isToolVisible,
      getVisibleCountForCategory,
      getTotalVisibleCount,
      toggleToolVisibility,
      setCategoryVisible,
      showAllTools,
      hideAllCategories,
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
