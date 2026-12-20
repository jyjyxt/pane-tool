import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  clearAllShelfItems,
  deleteShelfItem,
  loadShelfItems,
  putShelfFiles,
  putShelfText,
  type ShelfItem,
} from '#/tools/workbench/shelfStore'

const SPLIT_TOOL_KEY = 'panetool:workbench:split-tool:v1'
const AUTO_COPY_MAP_KEY = 'panetool:workbench:auto-copy:v1'

interface WorkbenchContextValue {
  // Split Pane
  splitOpen: boolean
  splitToolId: string | null
  openSplitPane: (toolId?: string | null) => void
  closeSplitPane: () => void
  toggleSplitPane: (defaultToolId?: string | null) => void
  setSplitToolId: (toolId: string) => void

  // Asset Shelf
  shelfOpen: boolean
  setShelfOpen: (open: boolean) => void
  shelfItems: ShelfItem[]
  addTextToShelf: (text: string, label?: string, sourceToolId?: string) => Promise<void>
  addFilesToShelf: (files: File[], sourceToolId?: string) => Promise<void>
  removeShelfItem: (id: string) => Promise<void>
  clearShelf: () => Promise<void>

  // Per-tool Auto-Copy Mode
  isAutoCopyEnabled: (toolId: string) => boolean
  toggleAutoCopy: (toolId: string) => void

  // Sidepanel / Embedded compact chrome mode (`?embed=sidepanel`)
  isEmbeddedSidePanel: boolean

  // Lightweight global toast
  toastMessage: string | null
  showWorkbenchToast: (msg: string) => void
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null)

function readAutoCopyMap(): Record<string, boolean> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(AUTO_COPY_MAP_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, boolean>
    }
  } catch {
    // ignore
  }
  return {}
}

export function WorkbenchProvider({ children }: { children: React.ReactNode }) {
  const [splitOpen, setSplitOpen] = useState(false)
  const [splitToolId, setSplitToolIdState] = useState<string | null>(null)
  const [shelfOpen, setShelfOpen] = useState(false)
  const [shelfItems, setShelfItems] = useState<ShelfItem[]>([])
  const [autoCopyMap, setAutoCopyMap] = useState<Record<string, boolean>>({})
  const [isEmbeddedSidePanel, setIsEmbeddedSidePanel] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const toastTimerRef = useRef<number | null>(null)

  const showWorkbenchToast = useCallback((msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
      toastTimerRef.current = null
    }, 2400)
  }, [])

  useEffect(() => {
    // Detect `?embed=sidepanel` (from Chrome/Edge Side Panel extension)
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.get('embed') === 'sidepanel') {
        setIsEmbeddedSidePanel(true)
        window.sessionStorage.setItem('panetool:embed-mode', 'sidepanel')
      } else if (window.sessionStorage.getItem('panetool:embed-mode') === 'sidepanel') {
        setIsEmbeddedSidePanel(true)
      }
    } catch {
      // ignore
    }

    // Restore last split tool ID (keep split closed on fresh load unless user opens it)
    try {
      const savedSplit = window.localStorage.getItem(SPLIT_TOOL_KEY)
      if (savedSplit) setSplitToolIdState(savedSplit)
    } catch {
      // ignore
    }

    setAutoCopyMap(readAutoCopyMap())

    // Load Asset Shelf items from IndexedDB
    let cancelled = false
    void loadShelfItems().then((items) => {
      if (!cancelled) setShelfItems(items)
    })

    return () => {
      cancelled = true
    }
  }, [])

  // Cleanup object URLs on unmount
  const itemsRef = useRef<ShelfItem[]>([])
  itemsRef.current = shelfItems
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        if (item.kind === 'file' && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl)
        }
      }
    }
  }, [])

  const setSplitToolId = useCallback((toolId: string) => {
    setSplitToolIdState(toolId)
    try {
      window.localStorage.setItem(SPLIT_TOOL_KEY, toolId)
    } catch {
      // ignore
    }
  }, [])

  const openSplitPane = useCallback(
    (toolId?: string | null) => {
      if (toolId) {
        setSplitToolId(toolId)
      } else if (!splitToolId) {
        setSplitToolId('text-diff')
      }
      setSplitOpen(true)
    },
    [setSplitToolId, splitToolId],
  )

  const closeSplitPane = useCallback(() => {
    setSplitOpen(false)
  }, [])

  const toggleSplitPane = useCallback(
    (defaultToolId?: string | null) => {
      setSplitOpen((prev) => {
        if (!prev) {
          const nextId = defaultToolId || splitToolId || 'text-diff'
          setSplitToolId(nextId)
        }
        return !prev
      })
    },
    [setSplitToolId, splitToolId],
  )

  // Global keyboard shortcuts: `⌘\` toggles Split Pane, `⌘.` toggles Asset Shelf
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        if (e.key === '\\') {
          e.preventDefault()
          toggleSplitPane()
        } else if (e.key === '.') {
          e.preventDefault()
          setShelfOpen((o) => !o)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleSplitPane])

  const addTextToShelf = useCallback(
    async (text: string, label?: string, sourceToolId?: string) => {
      const item = await putShelfText({ text, label, sourceToolId })
      if (!item) return
      setShelfItems((prev) => [item, ...prev].slice(0, 30))
    },
    [],
  )

  const addFilesToShelf = useCallback(
    async (files: File[], sourceToolId?: string) => {
      const items = await putShelfFiles({ files, sourceToolId })
      if (items.length === 0) return
      setShelfItems((prev) => [...items, ...prev].slice(0, 30))
    },
    [],
  )

  const removeShelfItem = useCallback(async (id: string) => {
    setShelfItems((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target?.kind === 'file' && target.previewUrl) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((item) => item.id !== id)
    })
    await deleteShelfItem(id)
  }, [])

  const clearShelf = useCallback(async () => {
    setShelfItems((prev) => {
      for (const item of prev) {
        if (item.kind === 'file' && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl)
        }
      }
      return []
    })
    await clearAllShelfItems()
  }, [])

  const isAutoCopyEnabled = useCallback(
    (toolId: string) => Boolean(autoCopyMap[toolId]),
    [autoCopyMap],
  )

  const toggleAutoCopy = useCallback((toolId: string) => {
    setAutoCopyMap((prev) => {
      const next = { ...prev, [toolId]: !prev[toolId] }
      try {
        window.localStorage.setItem(AUTO_COPY_MAP_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const value = useMemo<WorkbenchContextValue>(
    () => ({
      splitOpen,
      splitToolId,
      openSplitPane,
      closeSplitPane,
      toggleSplitPane,
      setSplitToolId,
      shelfOpen,
      setShelfOpen,
      shelfItems,
      addTextToShelf,
      addFilesToShelf,
      removeShelfItem,
      clearShelf,
      isAutoCopyEnabled,
      toggleAutoCopy,
      isEmbeddedSidePanel,
      toastMessage,
      showWorkbenchToast,
    }),
    [
      splitOpen,
      splitToolId,
      openSplitPane,
      closeSplitPane,
      toggleSplitPane,
      setSplitToolId,
      shelfOpen,
      shelfItems,
      addTextToShelf,
      addFilesToShelf,
      removeShelfItem,
      clearShelf,
      isAutoCopyEnabled,
      toggleAutoCopy,
      isEmbeddedSidePanel,
      toastMessage,
      showWorkbenchToast,
    ],
  )

  return (
    <WorkbenchContext.Provider value={value}>
      {children}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3.5 py-2 pt-mono text-xs font-semibold text-[var(--pt-ink)] shadow-lg"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-accent)]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </WorkbenchContext.Provider>
  )
}

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext)
  if (!ctx) {
    throw new Error('useWorkbench must be used inside WorkbenchProvider')
  }
  return ctx
}
