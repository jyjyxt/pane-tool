import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { catalogRepository } from '#/tools/catalog/repository'
import { CATEGORY_BY_ID, TOOL_CATEGORIES } from '#/tools/categories'
import {
  MAX_CUSTOM_PACKS,
  MAX_CUSTOM_PACK_NAME_LENGTH,
  MAX_CUSTOM_PACK_TAGLINE_LENGTH,
  SHARED_PREVIEW_PACK_ID,
  WORKSPACE_PACKS,
  buildCustomWorkspacePack,
  generateCustomPackId,
  getWorkspacePack,
  isBuiltinWorkspacePackId,
  isCustomPackIconId,
  normalizePackToolRefs,
  parseSharedPackFromSearch,
  sanitizeCustomPackRecords,
  type CustomPackIconId,
  type CustomWorkspacePackRecord,
  type WorkspacePack,
  type WorkspacePackId,
  type WorkspacePackToolRef,
} from '#/tools/packs'
import type { ToolCategory, ToolCategoryId } from '#/tools/types'

const FAVORITES_KEY = 'panetool:favorites:v1'
const RECENT_KEY = 'panetool:recent:v1'
const HIDDEN_TOOLS_KEY = 'panetool:hidden-tools:v1'
const HIDDEN_CATEGORIES_KEY = 'panetool:hidden-categories:v1'
const HIDDEN_TOOL_CATEGORIES_KEY = 'panetool:hidden-tool-categories:v1'
const HIDDEN_MODULES_KEY = 'panetool:hidden-modules:v1'
const ACTIVE_PACK_KEY = 'panetool:active-pack:v1'
const CUSTOM_PACKS_KEY = 'panetool:custom-packs:v1'

export type FeaturedModuleId =
  | 'saved'
  | 'airpane'
  | 'drop'
  | 'workflows'
  | 'airlock'
  | 'hookbin'

export const FEATURED_MODULE_IDS: readonly FeaturedModuleId[] = [
  'saved',
  'airpane',
  'drop',
  'workflows',
  'airlock',
  'hookbin',
]

const FEATURED_MODULE_SET = new Set<string>(FEATURED_MODULE_IDS)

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
export interface CustomPackInput {
  name: string
  tagline?: string
  icon: CustomPackIconId
  tools: readonly WorkspacePackToolRef[]
}

interface ToolboxStoreValue {
  favorites: string[]
  visibleFavorites: string[]
  recentIds: string[]
  hiddenToolIds: string[]
  hiddenCategoryIds: ToolCategoryId[]
  hiddenModuleIds: FeaturedModuleId[]
  visibleCategories: ToolCategory[]
  customPacks: WorkspacePack[]
  allPacks: WorkspacePack[]
  sharedPreviewPack: WorkspacePack | null
  activePackId: WorkspacePackId | null
  activePack: WorkspacePack | null
  searchQuery: string
  commandOpen: boolean
  setActivePackId: (packId: WorkspacePackId | null) => void
  getPackById: (packId: WorkspacePackId | null | undefined) => WorkspacePack | null
  createCustomPack: (input: CustomPackInput, activate?: boolean) => WorkspacePack | null
  updateCustomPack: (
    id: string,
    patch: Partial<CustomPackInput>,
  ) => WorkspacePack | null
  deleteCustomPack: (id: string) => void
  saveSharedPack: () => WorkspacePack | null
  setSearchQuery: (q: string) => void
  setCommandOpen: (open: boolean) => void
  toggleFavorite: (toolId: string) => void
  isFavorite: (toolId: string) => boolean
  isToolVisible: (toolId: string, categoryId?: ToolCategoryId) => boolean
  isModuleVisible: (moduleId: FeaturedModuleId) => boolean
  getVisibleCountForCategory: (categoryId: ToolCategoryId, totalInCategory: number) => number
  getTotalVisibleCount: (categoryCounts: Record<ToolCategoryId, number>) => number
  toggleToolVisibility: (toolId: string, categoryId?: ToolCategoryId) => void
  toggleModuleVisibility: (moduleId: FeaturedModuleId) => void
  setAllModulesVisible: (visible: boolean) => void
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

function safeReadCustomPacks(): CustomWorkspacePackRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_PACKS_KEY)
    if (!raw) return []
    return sanitizeCustomPackRecords(JSON.parse(raw))
  } catch {
    return []
  }
}

async function resolveToolRefsByIds(
  toolIds: readonly string[],
): Promise<WorkspacePackToolRef[]> {
  if (toolIds.length === 0) return []
  const resolved: WorkspacePackToolRef[] = []
  const chunkSize = 100
  for (let i = 0; i < toolIds.length; i += chunkSize) {
    const chunk = toolIds.slice(i, i + chunkSize)
    try {
      const page = await catalogRepository.listTools({
        ids: chunk,
        page: 1,
        pageSize: chunk.length,
      })
      for (const item of page.items) {
        resolved.push({ id: item.id, category: item.category })
      }
    } catch {
      // ignore fetch failure for individual chunk
    }
  }
  return normalizePackToolRefs(resolved)
}

function stripPackShareParams(url: URL): boolean {
  const keys = ['pack', 'packName', 'packIcon', 'packDesc', 'packTools']
  let changed = false
  for (const key of keys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key)
      changed = true
    }
  }
  return changed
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
  const [hiddenModuleIds, setHiddenModuleIds] = useState<FeaturedModuleId[]>([])
  const [hiddenToolCategoryMap, setHiddenToolCategoryMap] = useState<
    Record<string, ToolCategoryId>
  >({})
  const [customPackRecords, setCustomPackRecords] = useState<
    CustomWorkspacePackRecord[]
  >([])
  const [sharedPreviewPack, setSharedPreviewPack] =
    useState<WorkspacePack | null>(null)
  const [activePackId, setActivePackIdState] = useState<WorkspacePackId | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    let cancelled = false

    const loadedCustomPacks = safeReadCustomPacks()
    setCustomPackRecords(loadedCustomPacks)
    const loadedCustomPackIds = new Set(loadedCustomPacks.map((p) => p.id))

    try {
      const sp = new URLSearchParams(window.location.search)
      const paramPack = sp.get('pack')
      if (paramPack === 'all' || paramPack === 'none') {
        window.localStorage.removeItem(ACTIVE_PACK_KEY)
        setActivePackIdState(null)
      } else if (paramPack === 'custom') {
        const parsedShared = parseSharedPackFromSearch(window.location.search)
        if (parsedShared) {
          void resolveToolRefsByIds(parsedShared.toolIds).then((refs) => {
            if (cancelled || refs.length === 0) return
            const now = Date.now()
            const preview = buildCustomWorkspacePack(
              {
                id: SHARED_PREVIEW_PACK_ID,
                name: parsedShared.name,
                tagline: parsedShared.tagline,
                icon: parsedShared.icon,
                tools: refs,
                createdAt: now,
                updatedAt: now,
              },
              { isSharedPreview: true },
            )
            setSharedPreviewPack(preview)
            setActivePackIdState(SHARED_PREVIEW_PACK_ID)
          })
        }
      } else if (isBuiltinWorkspacePackId(paramPack)) {
        window.localStorage.setItem(ACTIVE_PACK_KEY, paramPack)
        setActivePackIdState(paramPack)
      } else {
        const storedPack = window.localStorage.getItem(ACTIVE_PACK_KEY)
        if (
          storedPack &&
          (isBuiltinWorkspacePackId(storedPack) ||
            loadedCustomPackIds.has(storedPack))
        ) {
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

    const storedHiddenModules = Array.from(
      new Set(
        safeReadStringArray(HIDDEN_MODULES_KEY, []).filter((id): id is FeaturedModuleId =>
          FEATURED_MODULE_SET.has(id),
        ),
      ),
    )
    setHiddenModuleIds(storedHiddenModules)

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

    return () => {
      cancelled = true
    }
  }, [])

  const hiddenToolSet = useMemo(() => new Set(hiddenToolIds), [hiddenToolIds])
  const hiddenCategorySet = useMemo(() => new Set(hiddenCategoryIds), [hiddenCategoryIds])
  const hiddenModuleSet = useMemo(() => new Set(hiddenModuleIds), [hiddenModuleIds])
  const favoriteSet = useMemo(() => new Set(favorites), [favorites])
  const customPacks = useMemo(
    () => customPackRecords.map((record) => buildCustomWorkspacePack(record)),
    [customPackRecords],
  )
  const allPacks = useMemo(
    () => [...WORKSPACE_PACKS, ...customPacks],
    [customPacks],
  )
  const getPackById = useCallback(
    (packId: WorkspacePackId | null | undefined): WorkspacePack | null => {
      if (!packId) return null
      if (packId === SHARED_PREVIEW_PACK_ID) return sharedPreviewPack
      return getWorkspacePack(packId, customPacks)
    },
    [customPacks, sharedPreviewPack],
  )
  const activePack = useMemo(
    () => getPackById(activePackId),
    [getPackById, activePackId],
  )

  const setActivePackId = useCallback((packId: WorkspacePackId | null) => {
    setActivePackIdState(packId)
    if (packId !== SHARED_PREVIEW_PACK_ID) {
      setSharedPreviewPack(null)
    }
    try {
      if (packId && packId !== SHARED_PREVIEW_PACK_ID) {
        window.localStorage.setItem(ACTIVE_PACK_KEY, packId)
      } else if (!packId) {
        window.localStorage.removeItem(ACTIVE_PACK_KEY)
      }
      const url = new URL(window.location.href)
      if (packId && isBuiltinWorkspacePackId(packId)) {
        if (url.searchParams.has('pack')) {
          stripPackShareParams(url)
          url.searchParams.set('pack', packId)
          window.history.replaceState(window.history.state, '', url.toString())
        }
      } else if (packId !== SHARED_PREVIEW_PACK_ID) {
        if (stripPackShareParams(url)) {
          window.history.replaceState(window.history.state, '', url.toString())
        }
      }
    } catch {
      // ignore storage/history errors
    }
  }, [])

  const createCustomPack = useCallback(
    (input: CustomPackInput, activate = true): WorkspacePack | null => {
      const cleanName = input.name.trim().slice(0, MAX_CUSTOM_PACK_NAME_LENGTH)
      const normalizedTools = normalizePackToolRefs(input.tools)
      if (!cleanName || normalizedTools.length === 0) return null

      const now = Date.now()
      const record: CustomWorkspacePackRecord = {
        id: generateCustomPackId(),
        name: cleanName,
        tagline: (input.tagline ?? '')
          .trim()
          .slice(0, MAX_CUSTOM_PACK_TAGLINE_LENGTH),
        icon: isCustomPackIconId(input.icon) ? input.icon : 'folder',
        tools: normalizedTools,
        createdAt: now,
        updatedAt: now,
      }

      setCustomPackRecords((prev) => {
        const next = [...prev, record].slice(-MAX_CUSTOM_PACKS)
        safeWriteJson(CUSTOM_PACKS_KEY, next)
        return next
      })

      const built = buildCustomWorkspacePack(record)
      if (activate) {
        setActivePackId(record.id)
      }
      return built
    },
    [setActivePackId],
  )

  const updateCustomPack = useCallback(
    (
      id: string,
      patch: Partial<CustomPackInput>,
    ): WorkspacePack | null => {
      const existing = customPackRecords.find((item) => item.id === id)
      if (!existing) return null

      const nextName =
        patch.name !== undefined
          ? patch.name.trim().slice(0, MAX_CUSTOM_PACK_NAME_LENGTH)
          : existing.name
      const nextTools =
        patch.tools !== undefined
          ? normalizePackToolRefs(patch.tools)
          : existing.tools
      if (!nextName || nextTools.length === 0) return null

      const updatedRecord: CustomWorkspacePackRecord = {
        ...existing,
        name: nextName,
        tagline:
          patch.tagline !== undefined
            ? patch.tagline.trim().slice(0, MAX_CUSTOM_PACK_TAGLINE_LENGTH)
            : existing.tagline,
        icon:
          patch.icon !== undefined && isCustomPackIconId(patch.icon)
            ? patch.icon
            : existing.icon,
        tools: nextTools,
        updatedAt: Date.now(),
      }

      setCustomPackRecords((prev) => {
        const next = prev.map((item) => (item.id === id ? updatedRecord : item))
        safeWriteJson(CUSTOM_PACKS_KEY, next)
        return next
      })

      return buildCustomWorkspacePack(updatedRecord)
    },
    [customPackRecords],
  )

  const deleteCustomPack = useCallback(
    (id: string) => {
      setCustomPackRecords((prev) => {
        const next = prev.filter((item) => item.id !== id)
        if (next.length !== prev.length) {
          safeWriteJson(CUSTOM_PACKS_KEY, next)
        }
        return next
      })
      if (activePackId === id) {
        setActivePackId(null)
      }
    },
    [activePackId, setActivePackId],
  )

  const saveSharedPack = useCallback((): WorkspacePack | null => {
    if (!sharedPreviewPack) return null
    const saved = createCustomPack(
      {
        name: sharedPreviewPack.copy.en.name,
        tagline: sharedPreviewPack.rawTagline ?? '',
        icon: sharedPreviewPack.iconId ?? 'sparkles',
        tools: sharedPreviewPack.tools,
      },
      true,
    )
    if (saved) {
      setSharedPreviewPack(null)
    }
    return saved
  }, [sharedPreviewPack, createCustomPack])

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

  const isModuleVisible = useCallback(
    (moduleId: FeaturedModuleId) => !hiddenModuleSet.has(moduleId),
    [hiddenModuleSet],
  )

  const toggleModuleVisibility = useCallback((moduleId: FeaturedModuleId) => {
    setHiddenModuleIds((prev) => {
      const next = prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId]
      safeWriteJson(HIDDEN_MODULES_KEY, next)
      return next
    })
  }, [])

  const setAllModulesVisible = useCallback((visible: boolean) => {
    const next: FeaturedModuleId[] = visible ? [] : [...FEATURED_MODULE_IDS]
    setHiddenModuleIds(next)
    safeWriteJson(HIDDEN_MODULES_KEY, next)
  }, [])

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
    setHiddenModuleIds([])
    setHiddenToolCategoryMap({})
    safeWriteJson(HIDDEN_TOOLS_KEY, [])
    safeWriteJson(HIDDEN_CATEGORIES_KEY, [])
    safeWriteJson(HIDDEN_MODULES_KEY, [])
    safeWriteJson(HIDDEN_TOOL_CATEGORIES_KEY, {})
  }, [setActivePackId])

  const hideAllCategories = useCallback(() => {
    const allCats = TOOL_CATEGORIES.map((c) => c.id)
    const allModules = [...FEATURED_MODULE_IDS]
    setHiddenCategoryIds(allCats)
    setHiddenModuleIds(allModules)
    setHiddenToolIds([])
    setHiddenToolCategoryMap({})
    safeWriteJson(HIDDEN_CATEGORIES_KEY, allCats)
    safeWriteJson(HIDDEN_MODULES_KEY, allModules)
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
      hiddenModuleIds,
      visibleCategories,
      customPacks,
      allPacks,
      sharedPreviewPack,
      activePackId,
      activePack,
      searchQuery,
      commandOpen,
      setActivePackId,
      getPackById,
      createCustomPack,
      updateCustomPack,
      deleteCustomPack,
      saveSharedPack,
      setSearchQuery,
      setCommandOpen,
      toggleFavorite,
      isFavorite,
      isToolVisible,
      isModuleVisible,
      getVisibleCountForCategory,
      getTotalVisibleCount,
      toggleToolVisibility,
      toggleModuleVisibility,
      setAllModulesVisible,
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
      hiddenModuleIds,
      visibleCategories,
      customPacks,
      allPacks,
      sharedPreviewPack,
      activePackId,
      activePack,
      searchQuery,
      commandOpen,
      setActivePackId,
      getPackById,
      createCustomPack,
      updateCustomPack,
      deleteCustomPack,
      saveSharedPack,
      toggleFavorite,
      isFavorite,
      isToolVisible,
      isModuleVisible,
      getVisibleCountForCategory,
      getTotalVisibleCount,
      toggleToolVisibility,
      toggleModuleVisibility,
      setAllModulesVisible,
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
