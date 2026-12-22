import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { dispatchOmniTrigger } from '#/components/ui/OmniGlobalBootstrap'
import type {
  AirPaneConnectionState,
  AirPaneNetworkPath,
  AirPanePersistedSession,
  AirPaneReceivedFile,
  AirPaneReceivedText,
  AirPaneSession,
  AirPaneTransferProgress,
  AirPaneTransferStatus,
} from '#/tools/airpane/airpaneClient'
import {
  AIRPANE_CHUNK_BYTES,
  computeFileFingerprint,
  detectDeviceIdentity,
  type AirPaneBarcodeScan,
  type AirPanePeerInfo,
  type AirPaneRemoteCommand,
  type AirPaneSignatureEvent,
  type AirPaneSignatureStroke,
  type AirPaneTextIntent,
} from '#/tools/airpane/airpaneProtocol'
import {
  clearAllPartials,
  deletePartial,
  listPartials,
  purgeExpiredPartials,
  type StoredPartialTransfer,
} from '#/tools/airpane/airpaneStorage'
import { stageFileRelay, stageTextRelay } from '#/tools/omni/payloadRelay'

const SESSION_STORAGE_KEY = 'panetool:airpane:session:v1'

interface QueuedSendTask {
  id: string
  fileKey: string
  file: File
  targetToolId?: string
  fromScanner?: boolean
  status: AirPaneTransferStatus
}

function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function readPersistedSession(): AirPanePersistedSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AirPanePersistedSession>
    if (
      typeof parsed.roomId !== 'string' ||
      typeof parsed.token !== 'string' ||
      (parsed.role !== 'host' && parsed.role !== 'guest') ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null
    }
    if (parsed.expiresAt <= Date.now()) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
      return null
    }
    return {
      roomId: parsed.roomId,
      token: parsed.token,
      role: parsed.role,
      peerInfo: parsed.peerInfo ?? null,
      expiresAt: parsed.expiresAt,
    }
  } catch {
    return null
  }
}

function writePersistedSession(session: AirPanePersistedSession | null): void {
  if (typeof window === 'undefined') return
  try {
    if (!session) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    } else {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    }
  } catch {
    // Ignore storage restriction in private windows
  }
}

export interface AirPaneContextValue {
  localInfo: AirPanePeerInfo
  connState: AirPaneConnectionState
  connError: string | null
  roomId: string | null
  peerInfo: AirPanePeerInfo | null
  sasCode: string | null
  networkPath: AirPaneNetworkPath | null
  isConnected: boolean
  isReconnecting: boolean
  autoRouteIncoming: boolean
  setAutoRouteIncoming: (enabled: boolean) => void
  transfers: AirPaneTransferProgress[]
  pendingPartials: StoredPartialTransfer[]
  receivedFiles: AirPaneReceivedFile[]
  receivedTexts: AirPaneReceivedText[]
  signatureStrokes: AirPaneSignatureStroke[]
  scannedBarcodes: AirPaneBarcodeScan[]
  unreadCount: number
  remoteToast: string | null
  showToast: (message: string) => void
  startHost: () => Promise<void>
  joinRoom: (rawCode: string) => Promise<void>
  retryReconnect: () => void
  disconnect: () => void
  sendFiles: (
    files: readonly File[],
    options?: { targetToolId?: string; fromScanner?: boolean },
  ) => Promise<void>
  pauseTransfer: (id: string) => void
  resumeTransfer: (id: string) => void
  cancelTransfer: (id: string) => void
  clearPartialCache: (fileKey?: string) => Promise<void>
  sendText: (text: string, intent?: AirPaneTextIntent) => boolean
  sendRemoteCommand: (action: AirPaneRemoteCommand) => boolean
  applySignatureEvent: (event: AirPaneSignatureEvent, broadcast?: boolean) => void
  recordBarcodeScan: (scan: AirPaneBarcodeScan, broadcast?: boolean) => void
  clearScannedBarcodes: () => void
  routeFileToTarget: (file: File, dest: string) => void
  routeTextToTarget: (text: string, dest: 'airlock' | 'text-magnifier' | 'omni') => void
}

const AirPaneContext = createContext<AirPaneContextValue | null>(null)

export function AirPaneProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const [localInfo, setLocalInfo] = useState<AirPanePeerInfo>({
    name: 'PaneTool Device',
    platform: 'desktop',
  })
  const [connState, setConnState] = useState<AirPaneConnectionState>('idle')
  const [connError, setConnError] = useState<string | null>(null)
  const [roomId, setRoomId] = useState<string | null>(null)
  const [peerInfo, setPeerInfo] = useState<AirPanePeerInfo | null>(null)
  const [sasCode, setSasCode] = useState<string | null>(null)
  const [networkPath, setNetworkPath] = useState<AirPaneNetworkPath | null>(null)
  const [autoRouteIncoming, setAutoRouteIncoming] = useState(true)
  const [transfers, setTransfers] = useState<AirPaneTransferProgress[]>([])
  const [pendingPartials, setPendingPartials] = useState<StoredPartialTransfer[]>([])
  const [receivedFiles, setReceivedFiles] = useState<AirPaneReceivedFile[]>([])
  const [receivedTexts, setReceivedTexts] = useState<AirPaneReceivedText[]>([])
  const [signatureStrokes, setSignatureStrokes] = useState<AirPaneSignatureStroke[]>([])
  const [scannedBarcodes, setScannedBarcodes] = useState<AirPaneBarcodeScan[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [remoteToast, setRemoteToast] = useState<string | null>(null)

  const sessionRef = useRef<AirPaneSession | null>(null)
  const sessionSeqRef = useRef(0)
  const autoRouteRef = useRef(autoRouteIncoming)
  autoRouteRef.current = autoRouteIncoming
  const isOnAirPaneRef = useRef(pathname === '/airpane')
  isOnAirPaneRef.current = pathname === '/airpane'
  const restoredOnceRef = useRef(false)

  const sendQueueRef = useRef<QueuedSendTask[]>([])
  const pumpRunningRef = useRef(false)
  const activeSendIdRef = useRef<string | null>(null)

  const refreshPartials = useCallback(async () => {
    try {
      const items = await listPartials()
      setPendingPartials(items)
    } catch {
      // ignore
    }
  }, [])

  // Detect browser device label & purge expired resume caches client-side only
  useEffect(() => {
    setLocalInfo(detectDeviceIdentity())
    void purgeExpiredPartials().then(() => refreshPartials())
  }, [refreshPartials])

  // Clear unread indicator when user views /airpane
  useEffect(() => {
    if (pathname === '/airpane') {
      setUnreadCount(0)
    }
  }, [pathname])

  // Auto-dismiss transient toast
  useEffect(() => {
    if (!remoteToast) return
    const timer = window.setTimeout(() => setRemoteToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [remoteToast])

  // Wake up reconnect immediately when mobile returns to foreground or network recovers
  useEffect(() => {
    const onWake = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      sessionRef.current?.nudgeReconnect()
    }
    const onOnline = () => {
      sessionRef.current?.nudgeReconnect()
    }
    window.addEventListener('visibilitychange', onWake)
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onWake)
    return () => {
      window.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onWake)
    }
  }, [])

  // Close local transport cleanly on unload (keeps server room alive for quick reload reconnect)
  useEffect(() => {
    const handleUnload = (e: Event) => {
      if (e.type === 'pagehide' && (e as PageTransitionEvent).persisted) return
      sessionRef.current?.close()
      sessionRef.current = null
    }
    window.addEventListener('beforeunload', handleUnload)
    window.addEventListener('pagehide', handleUnload)
    return () => {
      window.removeEventListener('beforeunload', handleUnload)
      window.removeEventListener('pagehide', handleUnload)
      sessionRef.current?.close()
      sessionRef.current = null
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setRemoteToast(message)
  }, [])

  const applySignatureEvent = useCallback(
    (event: AirPaneSignatureEvent, broadcast = false) => {
      setSignatureStrokes((prev) => {
        if (event.action === 'clear') return []
        if (event.action === 'undo') return prev.slice(0, -1)
        if (event.action === 'begin') {
          return [
            ...prev.slice(-199),
            {
              id: event.strokeId,
              color: event.color,
              width: event.width,
              points: [event.point],
            },
          ]
        }
        if (event.action === 'points' && event.points.length > 0) {
          const idx = prev.findIndex((s) => s.id === event.strokeId)
          if (idx === -1) return prev
          const next = [...prev]
          next[idx] = {
            ...next[idx],
            points: [...next[idx].points, ...event.points],
          }
          return next
        }
        return prev
      })
      if (broadcast && sessionRef.current?.isConnected) {
        sessionRef.current.sendSignatureEvent(event)
      }
    },
    [],
  )

  const recordBarcodeScan = useCallback(
    (scan: AirPaneBarcodeScan, broadcast = false) => {
      setScannedBarcodes((prev) => {
        if (prev.some((item) => item.id === scan.id)) return prev
        return [scan, ...prev].slice(0, 100)
      })
      if (broadcast && sessionRef.current?.isConnected) {
        sessionRef.current.sendBarcodeScan(scan)
      }
    },
    [],
  )

  const clearScannedBarcodes = useCallback(() => {
    setScannedBarcodes([])
  }, [])

  const upsertTransfer = useCallback((progress: AirPaneTransferProgress) => {
    setTransfers((prev) => {
      const idxById = prev.findIndex((p) => p.id === progress.id)
      if (idxById !== -1) {
        const next = [...prev]
        next[idxById] = progress
        return next
      }
      // If an unfinished transfer for the same fileKey & direction exists (e.g. peer re-selected same file),
      // replace it in-place so the queue stays clean and shows continuous progress.
      if (progress.fileKey) {
        const idxByKey = prev.findIndex(
          (p) =>
            p.direction === progress.direction &&
            p.fileKey === progress.fileKey &&
            !p.done &&
            p.status !== 'cancelled',
        )
        if (idxByKey !== -1) {
          const next = [...prev]
          next[idxByKey] = progress
          return next
        }
      }
      return [progress, ...prev].slice(0, 30)
    })
  }, [])

  const routeFileToTarget = useCallback(
    (file: File, dest: string) => {
      if (!dest) return
      stageFileRelay({
        files: [file],
        targetToolId: dest,
        fromToolId: 'airpane',
      })
      if (dest === 'workflows') {
        void navigate({ to: '/workflows' })
      } else if (dest === 'airlock') {
        void navigate({ to: '/airlock' })
      } else {
        void navigate({ to: '/tools/$toolId', params: { toolId: dest } })
      }
    },
    [navigate],
  )

  const routeTextToTarget = useCallback(
    (text: string, dest: 'airlock' | 'text-magnifier' | 'omni') => {
      if (dest === 'omni') {
        dispatchOmniTrigger({ kind: 'paste-text', text })
        return
      }
      stageTextRelay({
        text,
        targetToolId: dest,
        fromLabel: 'airpane',
      })
      if (dest === 'airlock') {
        void navigate({ to: '/airlock' })
      } else {
        void navigate({ to: '/tools/$toolId', params: { toolId: 'text-magnifier' } })
      }
    },
    [navigate],
  )

  const pumpSendQueue = useCallback(async () => {
    if (pumpRunningRef.current) return
    pumpRunningRef.current = true
    try {
      while (true) {
        const session = sessionRef.current
        if (!session || !session.isConnected) break
        const nextTask = sendQueueRef.current.find((t) => t.status === 'queued')
        if (!nextTask) break

        nextTask.status = 'transferring'
        activeSendIdRef.current = nextTask.id

        const outcome = await session.sendFileTask({
          id: nextTask.id,
          fileKey: nextTask.fileKey,
          file: nextTask.file,
          targetToolId: nextTask.targetToolId,
          fromScanner: nextTask.fromScanner,
        })

        activeSendIdRef.current = null

        if (outcome === 'completed') {
          nextTask.status = 'completed'
          sendQueueRef.current = sendQueueRef.current.filter((t) => t.id !== nextTask.id)
        } else if (outcome === 'cancelled') {
          nextTask.status = 'cancelled'
          sendQueueRef.current = sendQueueRef.current.filter((t) => t.id !== nextTask.id)
        } else if (outcome === 'paused') {
          nextTask.status = 'paused'
        } else if (outcome === 'interrupted') {
          nextTask.status = 'interrupted'
          // Stop pumping until connection recovers; task stays queued for auto-resume
          break
        } else {
          nextTask.status = 'failed'
          sendQueueRef.current = sendQueueRef.current.filter((t) => t.id !== nextTask.id)
        }
      }
    } finally {
      activeSendIdRef.current = null
      pumpRunningRef.current = false
    }
  }, [])

  const autoResumeInterruptedTasks = useCallback(() => {
    let resumedCount = 0
    for (const task of sendQueueRef.current) {
      if (task.status === 'interrupted') {
        task.status = 'queued'
        resumedCount++
      }
    }
    if (resumedCount > 0 || sendQueueRef.current.some((t) => t.status === 'queued')) {
      void pumpSendQueue()
    }
  }, [pumpSendQueue])

  const createSession = useCallback(async (): Promise<{
    session: AirPaneSession
    seq: number
  }> => {
    const seq = ++sessionSeqRef.current
    sessionRef.current?.close()
    sessionRef.current = null

    const info = detectDeviceIdentity()
    setLocalInfo(info)
    setConnError(null)
    setPeerInfo(null)
    setSasCode(null)
    setNetworkPath(null)

    const { AirPaneSession: AirPaneSessionCtor } = await import('#/tools/airpane/airpaneClient')

    const session = new AirPaneSessionCtor(info, {
      onStateChange: (state, detail) => {
        if (sessionSeqRef.current !== seq) return
        setConnState(state)
        if (state === 'error' && detail) {
          setConnError(detail)
        } else if (state === 'connected') {
          setConnError(null)
          // Automatically resume any interrupted or queued file transfers as soon as P2P is back!
          autoResumeInterruptedTasks()
        } else if (state === 'reconnecting') {
          setConnError(null)
          setNetworkPath(null)
        }
      },
      onRoomReady: (id) => {
        if (sessionSeqRef.current !== seq) return
        setRoomId(id)
      },
      onPeerInfo: (peer) => {
        if (sessionSeqRef.current !== seq) return
        setPeerInfo(peer)
      },
      onSasCode: (sas) => {
        if (sessionSeqRef.current !== seq) return
        setSasCode(sas)
      },
      onNetworkPath: (path) => {
        if (sessionSeqRef.current !== seq) return
        setNetworkPath(path)
      },
      onSessionChange: (persisted) => {
        if (sessionSeqRef.current !== seq) return
        writePersistedSession(persisted)
      },
      onPartialsChanged: () => {
        void refreshPartials()
      },
      onPeerDisconnected: () => {
        if (sessionSeqRef.current !== seq) return
        sendQueueRef.current = []
        setRoomId(null)
        setPeerInfo(null)
        setSasCode(null)
        setNetworkPath(null)
      },
      onTextReceived: (item) => {
        if (sessionSeqRef.current !== seq) return
        setReceivedTexts((prev) => [item, ...prev].slice(0, 40))
        const willAutoRoute =
          autoRouteRef.current && (item.intent === 'magnifier' || item.intent === 'airlock')
        if (willAutoRoute) {
          if (item.intent === 'magnifier') {
            routeTextToTarget(item.text, 'text-magnifier')
          } else if (item.intent === 'airlock') {
            routeTextToTarget(item.text, 'airlock')
          }
        } else if (!isOnAirPaneRef.current) {
          setUnreadCount((n) => n + 1)
          const preview = item.text.trim().slice(0, 28)
          setRemoteToast(`AirPane · ${preview}${item.text.trim().length > 28 ? '…' : ''}`)
        }
      },
      onFileProgress: (progress) => {
        if (sessionSeqRef.current !== seq) return
        upsertTransfer(progress)
      },
      onFileReceived: (item) => {
        if (sessionSeqRef.current !== seq) return
        setReceivedFiles((prev) => [item, ...prev].slice(0, 30))
        if (autoRouteRef.current && item.targetToolId) {
          routeFileToTarget(item.file, item.targetToolId)
        } else if (!isOnAirPaneRef.current) {
          setUnreadCount((n) => n + 1)
          setRemoteToast(`AirPane · ${item.file.name}`)
        }
      },
      onRemoteCommand: (action: AirPaneRemoteCommand) => {
        if (sessionSeqRef.current !== seq) return
        if (action.command === 'open-tool') {
          void navigate({ to: '/tools/$toolId', params: { toolId: action.toolId } })
        } else if (action.command === 'magnifier-text') {
          routeTextToTarget(action.text, 'text-magnifier')
        } else if (action.command === 'open-airlock-text') {
          routeTextToTarget(action.text, 'airlock')
        } else if (action.command === 'ping') {
          setRemoteToast(`P2P Ping ✓ (${Math.max(1, Math.abs(Date.now() - action.sentAt))} ms)`)
        }
      },
      onSignatureEvent: (event: AirPaneSignatureEvent) => {
        if (sessionSeqRef.current !== seq) return
        applySignatureEvent(event, false)
      },
      onBarcodeScan: (scan: AirPaneBarcodeScan) => {
        if (sessionSeqRef.current !== seq) return
        recordBarcodeScan(scan, false)
        if (!isOnAirPaneRef.current) {
          setUnreadCount((n) => n + 1)
          const preview = scan.value.slice(0, 28)
          setRemoteToast(`Scan · ${preview}${scan.value.length > 28 ? '…' : ''}`)
        }
      },
    })

    if (sessionSeqRef.current === seq) {
      sessionRef.current = session
    } else {
      session.close()
    }
    return { session, seq }
  }, [
    applySignatureEvent,
    autoResumeInterruptedTasks,
    navigate,
    recordBarcodeScan,
    refreshPartials,
    routeFileToTarget,
    routeTextToTarget,
    upsertTransfer,
  ])

  // Auto-restore paired session after page refresh (unless user navigated with a new ?join= code)
  useEffect(() => {
    if (restoredOnceRef.current || typeof window === 'undefined') return
    restoredOnceRef.current = true
    const saved = readPersistedSession()
    if (!saved) return
    const urlParams = new URLSearchParams(window.location.search)
    const joinParam = urlParams.get('join')?.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (joinParam && joinParam !== saved.roomId) {
      return
    }
    void createSession().then(({ session, seq }) => {
      if (sessionSeqRef.current !== seq) return
      void session.restoreSession(saved)
    })
  }, [createSession])

  const startHost = useCallback(async () => {
    writePersistedSession(null)
    const { session, seq } = await createSession()
    if (sessionSeqRef.current !== seq) return
    await session.createHostRoom()
  }, [createSession])

  const joinRoom = useCallback(
    async (rawCode: string) => {
      writePersistedSession(null)
      const { session, seq } = await createSession()
      if (sessionSeqRef.current !== seq) return
      await session.joinGuestRoom(rawCode)
    },
    [createSession],
  )

  const retryReconnect = useCallback(() => {
    sessionRef.current?.nudgeReconnect()
  }, [])

  const disconnect = useCallback(() => {
    sessionSeqRef.current++
    sendQueueRef.current = []
    writePersistedSession(null)
    sessionRef.current?.disconnectByUser()
    sessionRef.current = null
    setConnState('idle')
    setConnError(null)
    setRoomId(null)
    setPeerInfo(null)
    setSasCode(null)
    setNetworkPath(null)
    setUnreadCount(0)
  }, [])

  const sendFiles = useCallback(
    async (
      files: readonly File[],
      options?: { targetToolId?: string; fromScanner?: boolean },
    ) => {
      if (files.length === 0) return
      const session = sessionRef.current
      if (!session || (!session.isConnected && !session.canAutoReconnect)) return

      for (const file of files) {
        const fileKey = await computeFileFingerprint(file, AIRPANE_CHUNK_BYTES)
        // Deduplicate if the same file is already in the send queue (e.g. paused/interrupted)
        const existing = sendQueueRef.current.find(
          (t) => t.fileKey === fileKey && t.status !== 'completed' && t.status !== 'cancelled',
        )
        if (existing) {
          if (existing.status === 'paused' || existing.status === 'interrupted') {
            existing.status = 'queued'
            upsertTransfer({
              id: existing.id,
              fileKey: existing.fileKey,
              direction: 'send',
              name: existing.file.name,
              mime: existing.file.type || 'application/octet-stream',
              size: existing.file.size,
              transferredBytes: 0,
              done: false,
              status: 'queued',
              targetToolId: existing.targetToolId,
              fromScanner: existing.fromScanner,
            })
          }
          continue
        }

        const task: QueuedSendTask = {
          id: createTaskId(),
          fileKey,
          file,
          targetToolId: options?.targetToolId,
          fromScanner: options?.fromScanner,
          status: session.isConnected ? 'queued' : 'interrupted',
        }
        sendQueueRef.current.push(task)
        upsertTransfer({
          id: task.id,
          fileKey: task.fileKey,
          direction: 'send',
          name: file.name,
          mime: file.type || 'application/octet-stream',
          size: file.size,
          transferredBytes: 0,
          done: false,
          status: task.status,
          targetToolId: task.targetToolId,
          fromScanner: task.fromScanner,
        })
      }

      if (sessionRef.current?.isConnected) {
        await pumpSendQueue()
      }
    },
    [pumpSendQueue, upsertTransfer],
  )

  const pauseTransfer = useCallback((id: string) => {
    const queued = sendQueueRef.current.find((t) => t.id === id)
    if (queued && activeSendIdRef.current !== id) {
      queued.status = 'paused'
      setTransfers((prev) =>
        prev.map((tr) => (tr.id === id ? { ...tr, status: 'paused', speedBps: undefined } : tr)),
      )
      return
    }
    sessionRef.current?.pauseTransfer(id)
  }, [])

  const resumeTransfer = useCallback(
    (id: string) => {
      const queued = sendQueueRef.current.find((t) => t.id === id)
      if (!queued) return
      queued.status = 'queued'
      setTransfers((prev) =>
        prev.map((tr) => (tr.id === id ? { ...tr, status: 'queued' } : tr)),
      )
      if (sessionRef.current?.isConnected) {
        void pumpSendQueue()
      } else {
        sessionRef.current?.nudgeReconnect()
      }
    },
    [pumpSendQueue],
  )

  const cancelTransfer = useCallback((id: string) => {
    const queued = sendQueueRef.current.find((t) => t.id === id)
    if (queued && activeSendIdRef.current !== id) {
      sendQueueRef.current = sendQueueRef.current.filter((t) => t.id !== id)
      setTransfers((prev) =>
        prev.map((tr) =>
          tr.id === id ? { ...tr, status: 'cancelled', speedBps: undefined } : tr,
        ),
      )
      return
    }
    sessionRef.current?.cancelTransfer(id)
  }, [])

  const clearPartialCache = useCallback(
    async (fileKey?: string) => {
      if (fileKey) {
        await deletePartial(fileKey)
      } else {
        await clearAllPartials()
      }
      await refreshPartials()
    },
    [refreshPartials],
  )

  const sendText = useCallback((text: string, intent: AirPaneTextIntent = 'none') => {
    if (!sessionRef.current?.isConnected) return false
    return sessionRef.current.sendText(text, intent)
  }, [])

  const sendRemoteCommand = useCallback((action: AirPaneRemoteCommand) => {
    if (!sessionRef.current?.isConnected) return false
    return sessionRef.current.sendRemoteCommand(action)
  }, [])

  const value = useMemo<AirPaneContextValue>(
    () => ({
      localInfo,
      connState,
      connError,
      roomId,
      peerInfo,
      sasCode,
      networkPath,
      isConnected: connState === 'connected',
      isReconnecting: connState === 'reconnecting',
      autoRouteIncoming,
      setAutoRouteIncoming,
      transfers,
      pendingPartials,
      receivedFiles,
      receivedTexts,
      signatureStrokes,
      scannedBarcodes,
      unreadCount,
      remoteToast,
      showToast,
      startHost,
      joinRoom,
      retryReconnect,
      disconnect,
      sendFiles,
      pauseTransfer,
      resumeTransfer,
      cancelTransfer,
      clearPartialCache,
      sendText,
      sendRemoteCommand,
      applySignatureEvent,
      recordBarcodeScan,
      clearScannedBarcodes,
      routeFileToTarget,
      routeTextToTarget,
    }),
    [
      localInfo,
      connState,
      connError,
      roomId,
      peerInfo,
      sasCode,
      networkPath,
      autoRouteIncoming,
      transfers,
      pendingPartials,
      receivedFiles,
      receivedTexts,
      signatureStrokes,
      scannedBarcodes,
      unreadCount,
      remoteToast,
      showToast,
      startHost,
      joinRoom,
      retryReconnect,
      disconnect,
      sendFiles,
      pauseTransfer,
      resumeTransfer,
      cancelTransfer,
      clearPartialCache,
      sendText,
      sendRemoteCommand,
      applySignatureEvent,
      recordBarcodeScan,
      clearScannedBarcodes,
      routeFileToTarget,
      routeTextToTarget,
    ],
  )

  return <AirPaneContext.Provider value={value}>{children}</AirPaneContext.Provider>
}

export function useAirPane(): AirPaneContextValue {
  const ctx = useContext(AirPaneContext)
  if (!ctx) {
    throw new Error('useAirPane must be used within AirPaneProvider')
  }
  return ctx
}
