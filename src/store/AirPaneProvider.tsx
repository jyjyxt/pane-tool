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
  AirPaneReceivedFile,
  AirPaneReceivedText,
  AirPaneSession,
  AirPaneTransferProgress,
} from '#/tools/airpane/airpaneClient'
import {
  detectDeviceIdentity,
  type AirPanePeerInfo,
  type AirPaneRemoteCommand,
  type AirPaneTextIntent,
} from '#/tools/airpane/airpaneProtocol'
import { stageFileRelay, stageTextRelay } from '#/tools/omni/payloadRelay'

export interface AirPaneContextValue {
  localInfo: AirPanePeerInfo
  connState: AirPaneConnectionState
  connError: string | null
  roomId: string | null
  peerInfo: AirPanePeerInfo | null
  sasCode: string | null
  isConnected: boolean
  autoRouteIncoming: boolean
  setAutoRouteIncoming: (enabled: boolean) => void
  transfers: AirPaneTransferProgress[]
  receivedFiles: AirPaneReceivedFile[]
  receivedTexts: AirPaneReceivedText[]
  unreadCount: number
  remoteToast: string | null
  showToast: (message: string) => void
  startHost: () => Promise<void>
  joinRoom: (rawCode: string) => Promise<void>
  disconnect: () => void
  sendFiles: (
    files: readonly File[],
    options?: { targetToolId?: string; fromScanner?: boolean },
  ) => Promise<void>
  sendText: (text: string, intent?: AirPaneTextIntent) => boolean
  sendRemoteCommand: (action: AirPaneRemoteCommand) => boolean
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
  const [autoRouteIncoming, setAutoRouteIncoming] = useState(true)
  const [transfers, setTransfers] = useState<AirPaneTransferProgress[]>([])
  const [receivedFiles, setReceivedFiles] = useState<AirPaneReceivedFile[]>([])
  const [receivedTexts, setReceivedTexts] = useState<AirPaneReceivedText[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [remoteToast, setRemoteToast] = useState<string | null>(null)

  const sessionRef = useRef<AirPaneSession | null>(null)
  const sessionSeqRef = useRef(0)
  const autoRouteRef = useRef(autoRouteIncoming)
  autoRouteRef.current = autoRouteIncoming
  const isOnAirPaneRef = useRef(pathname === '/airpane')
  isOnAirPaneRef.current = pathname === '/airpane'

  // Detect browser device label client-side only
  useEffect(() => {
    setLocalInfo(detectDeviceIdentity())
  }, [])

  // Clear unread indicator when user views /airpane
  useEffect(() => {
    if (pathname === '/airpane') {
      setUnreadCount(0)
    }
  }, [pathname])

  // Auto-dismiss transient toast
  useEffect(() => {
    if (!remoteToast) return
    const timer = window.setTimeout(() => setRemoteToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [remoteToast])

  // Close WebRTC & signaling cleanly ONLY when the browser tab itself unloads (never on SPA route change)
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

    const { AirPaneSession: AirPaneSessionCtor } = await import('#/tools/airpane/airpaneClient')

    const session = new AirPaneSessionCtor(info, {
      onStateChange: (state, detail) => {
        if (sessionSeqRef.current !== seq) return
        setConnState(state)
        if (state === 'error' && detail) {
          setConnError(detail)
        } else if (state === 'connected') {
          setConnError(null)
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
        setTransfers((prev) => {
          const idx = prev.findIndex((p) => p.id === progress.id)
          if (idx === -1) return [progress, ...prev].slice(0, 20)
          const next = [...prev]
          next[idx] = progress
          return next
        })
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
    })

    if (sessionSeqRef.current === seq) {
      sessionRef.current = session
    } else {
      session.close()
    }
    return { session, seq }
  }, [navigate, routeFileToTarget, routeTextToTarget])

  const startHost = useCallback(async () => {
    const { session, seq } = await createSession()
    if (sessionSeqRef.current !== seq) return
    await session.createHostRoom()
  }, [createSession])

  const joinRoom = useCallback(
    async (rawCode: string) => {
      const { session, seq } = await createSession()
      if (sessionSeqRef.current !== seq) return
      await session.joinGuestRoom(rawCode)
    },
    [createSession],
  )

  const disconnect = useCallback(() => {
    sessionSeqRef.current++
    sessionRef.current?.close()
    sessionRef.current = null
    setConnState('idle')
    setConnError(null)
    setRoomId(null)
    setPeerInfo(null)
    setSasCode(null)
    setUnreadCount(0)
  }, [])

  const sendFiles = useCallback(
    async (
      files: readonly File[],
      options?: { targetToolId?: string; fromScanner?: boolean },
    ) => {
      if (!sessionRef.current?.isConnected || files.length === 0) return
      await sessionRef.current.sendFiles(files, options)
    },
    [],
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
      isConnected: connState === 'connected',
      autoRouteIncoming,
      setAutoRouteIncoming,
      transfers,
      receivedFiles,
      receivedTexts,
      unreadCount,
      remoteToast,
      showToast,
      startHost,
      joinRoom,
      disconnect,
      sendFiles,
      sendText,
      sendRemoteCommand,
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
      autoRouteIncoming,
      transfers,
      receivedFiles,
      receivedTexts,
      unreadCount,
      remoteToast,
      showToast,
      startHost,
      joinRoom,
      disconnect,
      sendFiles,
      sendText,
      sendRemoteCommand,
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
