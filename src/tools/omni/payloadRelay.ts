import { createContext, createElement, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export interface ToolRelayScope {
  toolId: string
  isPrimaryStage: boolean
}

const ToolRelayScopeContext = createContext<ToolRelayScope | null>(null)

export function ToolRelayScopeProvider({
  toolId,
  isPrimaryStage = true,
  children,
}: {
  toolId: string
  isPrimaryStage?: boolean
  children: ReactNode
}) {
  const value = useMemo<ToolRelayScope>(
    () => ({ toolId, isPrimaryStage }),
    [toolId, isPrimaryStage],
  )
  return createElement(ToolRelayScopeContext.Provider, { value }, children)
}

export function useToolRelayScope(): ToolRelayScope | null {
  return useContext(ToolRelayScopeContext)
}

export interface TextRelayPayload {
  text: string
  targetToolId: string
  fromLabel?: string
  createdAt: number
}

export interface FileRelayPayload {
  files: File[]
  targetToolId: string
  fromToolId: string
  createdAt: number
}

export interface RecentConsumedRelayMeta {
  kind: 'text' | 'file'
  count: number
  fromToolId?: string
  consumedAt: number
}

const RELAY_TTL_MS = 60_000
const TEXT_RELAY_EVENT = 'panetool:text-relay'
const FILE_RELAY_EVENT = 'panetool:file-relay'
const RELAY_CONSUMED_EVENT = 'panetool:relay-consumed'

let pendingTextRelay: TextRelayPayload | null = null
let pendingFileRelay: FileRelayPayload | null = null
let textExpiryTimer: ReturnType<typeof setTimeout> | null = null
let fileExpiryTimer: ReturnType<typeof setTimeout> | null = null
const recentConsumedByTool = new Map<string, RecentConsumedRelayMeta>()

function recordConsumedRelay(
  toolId: string | undefined,
  meta: Omit<RecentConsumedRelayMeta, 'consumedAt'>,
): void {
  if (!toolId || toolId === '*') return
  recentConsumedByTool.set(toolId, {
    ...meta,
    consumedAt: Date.now(),
  })
}

export function wasRelayRecentlyConsumed(
  toolId: string | undefined,
  withinMs = 5000,
): boolean {
  if (!toolId) return false
  const entry = recentConsumedByTool.get(toolId)
  if (!entry) return false
  if (Date.now() - entry.consumedAt > withinMs) {
    recentConsumedByTool.delete(toolId)
    return false
  }
  return true
}

export function getRecentFileRelayMeta(
  toolId: string | undefined,
  withinMs = 8000,
): RecentConsumedRelayMeta | null {
  if (!toolId) return null
  const entry = recentConsumedByTool.get(toolId)
  if (!entry || entry.kind !== 'file') return null
  if (Date.now() - entry.consumedAt > withinMs) {
    recentConsumedByTool.delete(toolId)
    return null
  }
  return entry
}

export function clearRecentFileRelayMeta(toolId: string | undefined): void {
  if (!toolId) return
  const entry = recentConsumedByTool.get(toolId)
  if (entry?.kind === 'file') {
    recentConsumedByTool.delete(toolId)
  }
}

function clearTextTimer(): void {
  if (textExpiryTimer !== null) {
    clearTimeout(textExpiryTimer)
    textExpiryTimer = null
  }
}

function clearFileTimer(): void {
  if (fileExpiryTimer !== null) {
    clearTimeout(fileExpiryTimer)
    fileExpiryTimer = null
  }
}

function notifyConsumed(targetToolId: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(RELAY_CONSUMED_EVENT, { detail: { targetToolId } }),
    )
  }
}

export function stageTextRelay(params: {
  text: string
  targetToolId: string
  fromLabel?: string
}): void {
  if (!params.text) return
  clearTextTimer()
  const createdAt = Date.now()
  pendingTextRelay = {
    text: params.text,
    targetToolId: params.targetToolId,
    fromLabel: params.fromLabel,
    createdAt,
  }
  textExpiryTimer = setTimeout(() => {
    if (pendingTextRelay?.createdAt === createdAt) {
      pendingTextRelay = null
    }
    textExpiryTimer = null
  }, RELAY_TTL_MS)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TEXT_RELAY_EVENT, {
        detail: { targetToolId: params.targetToolId },
      }),
    )
  }
}

export function peekPendingTextRelay(expectedTargetId?: string): TextRelayPayload | null {
  if (!pendingTextRelay) return null
  if (Date.now() - pendingTextRelay.createdAt > RELAY_TTL_MS) {
    pendingTextRelay = null
    clearTextTimer()
    return null
  }
  if (
    expectedTargetId &&
    pendingTextRelay.targetToolId !== '*' &&
    pendingTextRelay.targetToolId !== expectedTargetId
  ) {
    return null
  }
  return pendingTextRelay
}

export function consumeTextRelay(expectedTargetId?: string): TextRelayPayload | null {
  const payload = peekPendingTextRelay(expectedTargetId)
  if (!payload) return null
  pendingTextRelay = null
  clearTextTimer()
  const resolvedId = expectedTargetId ?? (payload.targetToolId !== '*' ? payload.targetToolId : undefined)
  recordConsumedRelay(resolvedId, { kind: 'text', count: 1 })
  notifyConsumed(payload.targetToolId)
  return payload
}

export function stageFileRelay(params: {
  files: File[]
  targetToolId: string
  fromToolId?: string
}): void {
  if (params.files.length === 0) return
  clearFileTimer()
  const createdAt = Date.now()
  pendingFileRelay = {
    files: params.files,
    targetToolId: params.targetToolId,
    fromToolId: params.fromToolId ?? 'omni-drop',
    createdAt,
  }
  fileExpiryTimer = setTimeout(() => {
    if (pendingFileRelay?.createdAt === createdAt) {
      pendingFileRelay = null
    }
    fileExpiryTimer = null
  }, RELAY_TTL_MS)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(FILE_RELAY_EVENT, {
        detail: { targetToolId: params.targetToolId },
      }),
    )
  }
}

export function peekPendingFileRelay(expectedTargetId?: string): FileRelayPayload | null {
  if (!pendingFileRelay) return null
  if (Date.now() - pendingFileRelay.createdAt > RELAY_TTL_MS) {
    pendingFileRelay = null
    clearFileTimer()
    return null
  }
  if (
    expectedTargetId &&
    pendingFileRelay.targetToolId !== '*' &&
    pendingFileRelay.targetToolId !== expectedTargetId
  ) {
    return null
  }
  return pendingFileRelay
}

export function consumeFileRelay(expectedTargetId?: string): FileRelayPayload | null {
  const payload = peekPendingFileRelay(expectedTargetId)
  if (!payload) return null
  pendingFileRelay = null
  clearFileTimer()
  const resolvedId = expectedTargetId ?? (payload.targetToolId !== '*' ? payload.targetToolId : undefined)
  recordConsumedRelay(resolvedId, {
    kind: 'file',
    count: payload.files.length,
    fromToolId: payload.fromToolId,
  })
  notifyConsumed(payload.targetToolId)
  return payload
}

export function clearPendingRelay(expectedTargetId?: string): void {
  if (peekPendingTextRelay(expectedTargetId)) {
    pendingTextRelay = null
    clearTextTimer()
  }
  if (peekPendingFileRelay(expectedTargetId)) {
    pendingFileRelay = null
    clearFileTimer()
  }
  if (expectedTargetId) {
    notifyConsumed(expectedTargetId)
  }
}

export const OMNI_RELAY_EVENTS = {
  text: TEXT_RELAY_EVENT,
  file: FILE_RELAY_EVENT,
  consumed: RELAY_CONSUMED_EVENT,
} as const

export function resolveCurrentToolRouteId(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const path = window.location.pathname
  if (path === '/workflows' || path.startsWith('/workflows/')) {
    return 'workflows'
  }
  if (path === '/airlock' || path.startsWith('/airlock/')) {
    return 'airlock'
  }
  if (path === '/airpane' || path.startsWith('/airpane/')) {
    return 'airpane'
  }
  if (path === '/drop' || path.startsWith('/drop/')) {
    return 'drop'
  }
  if (path === '/hookbin' || path.startsWith('/hookbin/')) {
    return 'hookbin'
  }
  const match = path.match(/^\/tools\/([^/?#]+)/)
  return match?.[1]
}

/**
 * React hook that auto-consumes relayed text sent from Omni Paste/Drop or CommandPalette.
 * Handles both fresh navigation mounts and in-place updates when already on the target tool.
 */
export function useRelayedText(
  toolId: string,
  onText: (text: string, payload: TextRelayPayload) => void,
  options?: { disabled?: boolean },
): void {
  const scope = useToolRelayScope()
  const onTextRef = useRef(onText)
  onTextRef.current = onText
  const disabled = Boolean(options?.disabled) || (scope !== null && !scope.isPrimaryStage)

  useEffect(() => {
    if (disabled) return
    const consume = () => {
      const payload = consumeTextRelay(toolId)
      if (payload) {
        onTextRef.current(payload.text, payload)
      }
    }

    // Defer initial consumption to a macrotask so React 19 StrictMode's synthetic
    // mount -> cleanup -> remount cycle in dev doesn't consume the payload on the
    // discarded mount and get aborted by the tool's unmount cleanup (e.g. runIdRef).
    const mountTimer = window.setTimeout(consume, 0)

    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ targetToolId?: string }>).detail
      if (!detail?.targetToolId || detail.targetToolId === '*' || detail.targetToolId === toolId) {
        consume()
      }
    }
    window.addEventListener(TEXT_RELAY_EVENT, onEvent)
    return () => {
      window.clearTimeout(mountTimer)
      window.removeEventListener(TEXT_RELAY_EVENT, onEvent)
    }
  }, [toolId, disabled])
}

/**
 * React hook that auto-consumes relayed files sent from Omni Drop/Paste or tool-to-tool relay.
 */
export function useRelayedFiles(
  toolId: string | undefined,
  onFiles: (files: File[], payload: FileRelayPayload) => void,
  options?: { disabled?: boolean },
): void {
  const scope = useToolRelayScope()
  const onFilesRef = useRef(onFiles)
  onFilesRef.current = onFiles
  const disabled = Boolean(options?.disabled) || (scope !== null && !scope.isPrimaryStage)
  const [fallbackRouteId] = useState(() => resolveCurrentToolRouteId())
  const targetId = toolId ?? scope?.toolId ?? fallbackRouteId

  useEffect(() => {
    if (disabled) return
    const consume = () => {
      const payload = consumeFileRelay(targetId)
      if (payload && payload.files.length > 0) {
        onFilesRef.current(payload.files, payload)
      }
    }

    // Defer initial consumption to a macrotask so React 19 StrictMode's synthetic
    // mount -> cleanup -> remount cycle in dev doesn't consume the payload on the
    // discarded mount and get aborted by the tool's unmount cleanup (e.g. runIdRef).
    const mountTimer = window.setTimeout(consume, 0)

    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ targetToolId?: string }>).detail
      if (
        !targetId ||
        !detail?.targetToolId ||
        detail.targetToolId === '*' ||
        detail.targetToolId === targetId
      ) {
        consume()
      }
    }
    window.addEventListener(FILE_RELAY_EVENT, onEvent)
    return () => {
      window.clearTimeout(mountTimer)
      window.removeEventListener(FILE_RELAY_EVENT, onEvent)
    }
  }, [targetId, disabled])
}
