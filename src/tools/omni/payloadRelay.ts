import { useEffect, useRef } from 'react'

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

const RELAY_TTL_MS = 60_000
const TEXT_RELAY_EVENT = 'panetool:text-relay'
const FILE_RELAY_EVENT = 'panetool:file-relay'

let pendingTextRelay: TextRelayPayload | null = null
let pendingFileRelay: FileRelayPayload | null = null

export function stageTextRelay(params: {
  text: string
  targetToolId: string
  fromLabel?: string
}): void {
  if (!params.text) return
  pendingTextRelay = {
    text: params.text,
    targetToolId: params.targetToolId,
    fromLabel: params.fromLabel,
    createdAt: Date.now(),
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TEXT_RELAY_EVENT, {
        detail: { targetToolId: params.targetToolId },
      }),
    )
  }
}

export function consumeTextRelay(expectedTargetId?: string): TextRelayPayload | null {
  if (!pendingTextRelay) return null
  if (Date.now() - pendingTextRelay.createdAt > RELAY_TTL_MS) {
    pendingTextRelay = null
    return null
  }
  if (
    expectedTargetId &&
    pendingTextRelay.targetToolId !== '*' &&
    pendingTextRelay.targetToolId !== expectedTargetId
  ) {
    return null
  }
  const payload = pendingTextRelay
  pendingTextRelay = null
  return payload
}

export function stageFileRelay(params: {
  files: File[]
  targetToolId: string
  fromToolId?: string
}): void {
  if (params.files.length === 0) return
  pendingFileRelay = {
    files: params.files,
    targetToolId: params.targetToolId,
    fromToolId: params.fromToolId ?? 'omni-drop',
    createdAt: Date.now(),
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(FILE_RELAY_EVENT, {
        detail: { targetToolId: params.targetToolId },
      }),
    )
  }
}

export function consumeFileRelay(expectedTargetId?: string): FileRelayPayload | null {
  if (!pendingFileRelay) return null
  if (Date.now() - pendingFileRelay.createdAt > RELAY_TTL_MS) {
    pendingFileRelay = null
    return null
  }
  if (
    expectedTargetId &&
    pendingFileRelay.targetToolId !== '*' &&
    pendingFileRelay.targetToolId !== expectedTargetId
  ) {
    return null
  }
  const payload = pendingFileRelay
  pendingFileRelay = null
  return payload
}

export function resolveCurrentToolRouteId(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const path = window.location.pathname
  if (path === '/workflows' || path.startsWith('/workflows/')) {
    return 'workflows'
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
): void {
  const onTextRef = useRef(onText)
  onTextRef.current = onText

  useEffect(() => {
    const consume = () => {
      const payload = consumeTextRelay(toolId)
      if (payload) {
        onTextRef.current(payload.text, payload)
      }
    }

    consume()

    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ targetToolId?: string }>).detail
      if (!detail?.targetToolId || detail.targetToolId === '*' || detail.targetToolId === toolId) {
        consume()
      }
    }
    window.addEventListener(TEXT_RELAY_EVENT, onEvent)
    return () => window.removeEventListener(TEXT_RELAY_EVENT, onEvent)
  }, [toolId])
}

/**
 * React hook that auto-consumes relayed files sent from Omni Drop/Paste or tool-to-tool relay.
 */
export function useRelayedFiles(
  toolId: string | undefined,
  onFiles: (files: File[], payload: FileRelayPayload) => void,
): void {
  const onFilesRef = useRef(onFiles)
  onFilesRef.current = onFiles

  useEffect(() => {
    const targetId = toolId ?? resolveCurrentToolRouteId()
    const consume = () => {
      const payload = consumeFileRelay(targetId)
      if (payload && payload.files.length > 0) {
        onFilesRef.current(payload.files, payload)
      }
    }

    consume()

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
    return () => window.removeEventListener(FILE_RELAY_EVENT, onEvent)
  }, [toolId])
}
