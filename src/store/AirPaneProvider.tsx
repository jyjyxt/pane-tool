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
  AirPaneIncomingOffer,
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
  computePairToken,
  detectDeviceIdentity,
  detectDeviceModel,
  generatePairKey,
  generateRandomDeviceAlias,
  getOrCreateDeviceAlias,
  probeLocalPublicIps,
  saveDeviceAlias,
  type AirPaneBarcodeScan,
  type AirPaneNearbyInvite,
  type AirPaneNearbyPeer,
  type AirPanePeerInfo,
  type AirPaneRemoteCommand,
  type AirPaneSignatureEvent,
  type AirPaneSignatureStroke,
  type AirPaneTextIntent,
} from '#/tools/airpane/airpaneProtocol'
import {
  installAirPaneAudioUnlock,
  playAirPaneChime,
  triggerAirPaneHaptic,
  unlockAirPaneAudio,
} from '#/tools/airpane/airpaneSound'
import {
  clearAllPartials,
  deletePartial,
  listPartials,
  purgeExpiredPartials,
  type StoredPartialTransfer,
} from '#/tools/airpane/airpaneStorage'
import { stageFileRelay, stageTextRelay } from '#/tools/omni/payloadRelay'

const SESSION_STORAGE_KEY = 'panetool:airpane:session:v1'
const GUEST_SESSION_STORAGE_KEY = 'panetool:airpane:guest-session:v1'
const CLIENT_ID_STORAGE_KEY = 'panetool:airpane:client-id:v1'
const TAB_PEER_ID_STORAGE_KEY = 'panetool:airpane:tab-peer-id:v1'
const PREFS_STORAGE_KEY = 'panetool:airpane:prefs:v1'
const TRUSTED_PEERS_STORAGE_KEY = 'panetool:airpane:trusted-peers:v1'
const PAIRED_KEYS_STORAGE_KEY = 'panetool:airpane:paired-keys:v1'
const TAB_SYNC_CHANNEL_NAME = 'panetool:airpane:tabs:v1'
const NEARBY_HEARTBEAT_MS = 3200
const NEARBY_HEARTBEAT_TIMEOUT_MS = 4800
const STUN_PROBE_TIMEOUT_MS = 4500
const STUN_REPROBE_BACKOFF_MS = [3500, 6500, 12_000, 24_000] as const
const ALERT_AUTO_DISMISS_MS = 9_000
const INVITE_RING_TIMEOUT_MS = 25_000

function getNetworkConnection(): EventTarget | null {
  if (typeof navigator === 'undefined') return null
  const nav = navigator as Navigator & {
    connection?: EventTarget
    mozConnection?: EventTarget
    webkitConnection?: EventTarget
  }
  const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection
  return conn && typeof conn.addEventListener === 'function' ? conn : null
}

function mergeAltIps(
  existing: readonly string[],
  incoming: readonly string[],
): { next: string[]; changed: boolean } {
  const merged: string[] = []
  const pushUnique = (ip: string) => {
    if (ip && !merged.includes(ip) && merged.length < 4) {
      merged.push(ip)
    }
  }
  for (const ip of incoming) pushUnique(ip)
  for (const ip of existing) pushUnique(ip)
  const changed =
    merged.length !== existing.length || merged.some((ip) => !existing.includes(ip))
  return { next: merged, changed }
}

export type AirPaneFileInput = File | { file: File; relativePath?: string }

export interface AirPaneIncomingAlert {
  id: string
  kind: 'offer' | 'file' | 'text' | 'barcode'
  peerName?: string
  name?: string
  relativePath?: string
  size?: number
  text?: string
  file?: File
  savedToDisk?: boolean
  offerId?: string
  createdAt: number
}

export type DesktopNotifyPermission = 'default' | 'granted' | 'denied' | 'unsupported'

interface StoredPairedKey {
  pairKey: string
  peerName?: string
  updatedAt: number
}

interface AirPaneStoredPrefs {
  discoverable: boolean
  autoAcceptFiles: boolean
  autoSaveFiles: boolean
  autoCopyText: boolean
  soundEnabled: boolean
  desktopNotify: boolean
}

const DEFAULT_PREFS: AirPaneStoredPrefs = {
  discoverable: true,
  autoAcceptFiles: false,
  autoSaveFiles: false,
  autoCopyText: false,
  soundEnabled: true,
  desktopNotify: false,
}

function readStoredPrefs(): AirPaneStoredPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<AirPaneStoredPrefs>
    return {
      discoverable: typeof parsed.discoverable === 'boolean' ? parsed.discoverable : true,
      autoAcceptFiles:
        typeof parsed.autoAcceptFiles === 'boolean' ? parsed.autoAcceptFiles : false,
      autoSaveFiles: typeof parsed.autoSaveFiles === 'boolean' ? parsed.autoSaveFiles : false,
      autoCopyText: typeof parsed.autoCopyText === 'boolean' ? parsed.autoCopyText : false,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      desktopNotify: typeof parsed.desktopNotify === 'boolean' ? parsed.desktopNotify : false,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

function readPairedKeys(): StoredPairedKey[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PAIRED_KEYS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is StoredPairedKey =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as StoredPairedKey).pairKey === 'string' &&
          (item as StoredPairedKey).pairKey.length >= 16,
      )
      .slice(0, 20)
  } catch {
    return []
  }
}

function upsertPairedKey(pairKey: string, peerName?: string): StoredPairedKey[] {
  const cleanKey = pairKey.trim().slice(0, 64)
  if (cleanKey.length < 16) return readPairedKeys()
  const existing = readPairedKeys()
  const cleanName = peerName?.trim().slice(0, 48) || undefined
  const filtered = existing.filter((item) => item.pairKey !== cleanKey)
  const next: StoredPairedKey[] = [
    { pairKey: cleanKey, peerName: cleanName, updatedAt: Date.now() },
    ...filtered,
  ].slice(0, 20)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PAIRED_KEYS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage restriction
    }
  }
  return next
}

function readNotificationPermission(): DesktopNotifyPermission {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported'
  }
  const perm = window.Notification.permission
  if (perm === 'granted' || perm === 'denied' || perm === 'default') return perm
  return 'default'
}

function writeStoredPrefs(prefs: AirPaneStoredPrefs): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage restriction
  }
}

function readTrustedDevices(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(TRUSTED_PEERS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, 50)
  } catch {
    return []
  }
}

function writeTrustedDevices(list: string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(TRUSTED_PEERS_STORAGE_KEY, JSON.stringify(list.slice(0, 50)))
  } catch {
    // Ignore storage restriction
  }
}

function getOrCreateTabPeerId(): string {
  if (typeof window === 'undefined') return 'pt_ssr'
  try {
    const existing = window.sessionStorage.getItem(TAB_PEER_ID_STORAGE_KEY)?.trim()
    if (existing && existing.length >= 6) return existing
    const created = `tp_${createTaskId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)}`
    window.sessionStorage.setItem(TAB_PEER_ID_STORAGE_KEY, created)
    return created
  } catch {
    return `tp_${createTaskId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)}`
  }
}

function triggerBrowserDownload(file: File): void {
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1200)
}

interface QueuedSendTask {
  id: string
  fileKey: string
  file: File
  relativePath?: string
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

let fallbackClientId: string | undefined

function getOrCreateClientId(): string | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY)?.trim()
    if (existing && existing.length >= 8) return existing
    const created = `pt_${createTaskId().replace(/[^A-Za-z0-9_-]/g, '')}`
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, created)
    return created
  } catch {
    if (!fallbackClientId) {
      fallbackClientId = `pt_${createTaskId().replace(/[^A-Za-z0-9_-]/g, '')}`
    }
    return fallbackClientId
  }
}

function parsePersistedSession(raw: string | null): AirPanePersistedSession | null {
  if (!raw) return null
  try {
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
      return null
    }
    return {
      roomId: parsed.roomId,
      token: parsed.token,
      role: parsed.role,
      peerInfo: parsed.peerInfo ?? null,
      expiresAt: parsed.expiresAt,
      everConnected: typeof parsed.everConnected === 'boolean' ? parsed.everConnected : true,
    }
  } catch {
    return null
  }
}

function readPersistedSession(): AirPanePersistedSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    const parsed = parsePersistedSession(raw)
    if (!parsed && raw) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    }
    return parsed
  } catch {
    return null
  }
}

function readPersistedGuestSession(): AirPanePersistedSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(GUEST_SESSION_STORAGE_KEY)
    const parsed = parsePersistedSession(raw)
    if (!parsed || parsed.role !== 'guest') {
      if (raw) window.localStorage.removeItem(GUEST_SESSION_STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function lookupSavedGuestToken(cleanRoomId: string): string | undefined {
  const tabSession = readPersistedSession()
  if (tabSession && tabSession.role === 'guest' && tabSession.roomId === cleanRoomId) {
    return tabSession.token
  }
  const guestSession = readPersistedGuestSession()
  if (guestSession && guestSession.roomId === cleanRoomId) {
    return guestSession.token
  }
  return undefined
}

function writePersistedSession(
  session: AirPanePersistedSession | null,
  options?: { clearGuest?: boolean },
): void {
  if (typeof window === 'undefined') return
  try {
    if (!session) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
      if (options?.clearGuest) {
        window.localStorage.removeItem(GUEST_SESSION_STORAGE_KEY)
      }
    } else {
      const serialized = JSON.stringify(session)
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, serialized)
      if (session.role === 'guest') {
        window.localStorage.setItem(GUEST_SESSION_STORAGE_KEY, serialized)
      }
    }
  } catch {
    // Ignore storage restriction in private windows
  }
}

export interface AirPaneContextValue {
  localInfo: AirPanePeerInfo
  localAlias: string
  setLocalAlias: (alias: string) => void
  randomizeLocalAlias: () => void
  connState: AirPaneConnectionState
  connError: string | null
  roomId: string | null
  sessionRole: 'host' | 'guest' | null
  peerInfo: AirPanePeerInfo | null
  sasCode: string | null
  networkPath: AirPaneNetworkPath | null
  isConnected: boolean
  isReconnecting: boolean
  nearbyPeers: AirPaneNearbyPeer[]
  isRescanningNearby: boolean
  nearbyError: boolean
  rescanNearby: () => Promise<void>
  incomingInvite: AirPaneNearbyInvite | null
  invitingPeerId: string | null
  discoverable: boolean
  setDiscoverable: (enabled: boolean) => void
  connectToNearbyPeer: (
    peer: AirPaneNearbyPeer,
    filesToAutoBeam?: readonly AirPaneFileInput[],
  ) => Promise<void>
  acceptIncomingInvite: () => Promise<void>
  declineIncomingInvite: () => Promise<void>
  trustedDevices: string[]
  isCurrentPeerTrusted: boolean
  trustCurrentPeer: () => void
  untrustDevice: (name: string) => void
  pendingOffers: AirPaneIncomingOffer[]
  acceptOffer: (id: string) => void
  acceptAllOffers: () => void
  acceptOfferAndTrust: (id?: string) => void
  declineOffer: (id: string) => void
  declineAllOffers: () => void
  autoAcceptFiles: boolean
  setAutoAcceptFiles: (enabled: boolean) => void
  autoSaveFiles: boolean
  setAutoSaveFiles: (enabled: boolean) => void
  autoCopyText: boolean
  setAutoCopyText: (enabled: boolean) => void
  soundEnabled: boolean
  setSoundEnabled: (enabled: boolean) => void
  desktopNotifyEnabled: boolean
  desktopNotifyPermission: DesktopNotifyPermission
  toggleDesktopNotify: () => Promise<void>
  incomingAlerts: AirPaneIncomingAlert[]
  dismissAlert: (id: string) => void
  dismissAllAlerts: () => void
  directSaveDirName: string | null
  canPickDirectSaveDir: boolean
  pickDirectSaveDir: () => Promise<boolean>
  clearDirectSaveDir: () => void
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
  startHost: () => Promise<string | null>
  joinRoom: (rawCode: string) => Promise<void>
  cancelConnecting: () => void
  retryReconnect: () => void
  disconnect: () => void
  sendFiles: (
    files: readonly AirPaneFileInput[],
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

  const [localAlias, setLocalAliasState] = useState<string>('Amber Fox')
  const [localInfo, setLocalInfo] = useState<AirPanePeerInfo>({
    name: 'PaneTool Device',
    platform: 'desktop',
    deviceModel: 'Desktop · Browser',
  })
  const [connState, setConnState] = useState<AirPaneConnectionState>('idle')
  const [connError, setConnError] = useState<string | null>(null)
  const [roomId, setRoomId] = useState<string | null>(null)
  const [sessionRole, setSessionRole] = useState<'host' | 'guest' | null>(null)
  const [peerInfo, setPeerInfo] = useState<AirPanePeerInfo | null>(null)
  const [sasCode, setSasCode] = useState<string | null>(null)
  const [networkPath, setNetworkPath] = useState<AirPaneNetworkPath | null>(null)
  const [nearbyPeers, setNearbyPeers] = useState<AirPaneNearbyPeer[]>([])
  const [isRescanningNearby, setIsRescanningNearby] = useState(false)
  const [nearbyError, setNearbyError] = useState(false)
  const [incomingInvite, setIncomingInvite] = useState<AirPaneNearbyInvite | null>(null)
  const [invitingPeerId, setInvitingPeerId] = useState<string | null>(null)
  const [prefs, setPrefs] = useState<AirPaneStoredPrefs>(DEFAULT_PREFS)
  const [trustedDevices, setTrustedDevices] = useState<string[]>([])
  const [pendingOffers, setPendingOffers] = useState<AirPaneIncomingOffer[]>([])
  const [directSaveDirName, setDirectSaveDirName] = useState<string | null>(null)
  const [canPickDirectSaveDir, setCanPickDirectSaveDir] = useState(false)
  const [autoRouteIncoming, setAutoRouteIncoming] = useState(true)
  const [transfers, setTransfers] = useState<AirPaneTransferProgress[]>([])
  const [pendingPartials, setPendingPartials] = useState<StoredPartialTransfer[]>([])
  const [receivedFiles, setReceivedFiles] = useState<AirPaneReceivedFile[]>([])
  const [receivedTexts, setReceivedTexts] = useState<AirPaneReceivedText[]>([])
  const [signatureStrokes, setSignatureStrokes] = useState<AirPaneSignatureStroke[]>([])
  const [scannedBarcodes, setScannedBarcodes] = useState<AirPaneBarcodeScan[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [remoteToast, setRemoteToast] = useState<string | null>(null)
  const [incomingAlerts, setIncomingAlerts] = useState<AirPaneIncomingAlert[]>([])
  const [desktopNotifyPermission, setDesktopNotifyPermission] =
    useState<DesktopNotifyPermission>('unsupported')

  const sessionRef = useRef<AirPaneSession | null>(null)
  const sessionSeqRef = useRef(0)
  const tabIdRef = useRef<string>(createTaskId())
  const tabPeerIdRef = useRef<string>('')
  const deviceIdRef = useRef<string>('')
  const connStateRef = useRef<AirPaneConnectionState>(connState)
  connStateRef.current = connState
  const roomIdRef = useRef<string | null>(null)
  roomIdRef.current = roomId
  const sessionRoleRef = useRef<'host' | 'guest' | null>(null)
  sessionRoleRef.current = sessionRole
  const peerInfoRef = useRef<AirPanePeerInfo | null>(null)
  peerInfoRef.current = peerInfo
  const localInfoRef = useRef<AirPanePeerInfo>(localInfo)
  localInfoRef.current = localInfo
  const prefsRef = useRef<AirPaneStoredPrefs>(prefs)
  prefsRef.current = prefs
  const trustedDevicesRef = useRef<string[]>(trustedDevices)
  trustedDevicesRef.current = trustedDevices
  const nearbyPeersRef = useRef<AirPaneNearbyPeer[]>(nearbyPeers)
  nearbyPeersRef.current = nearbyPeers
  const invitingPeerIdRef = useRef<string | null>(invitingPeerId)
  invitingPeerIdRef.current = invitingPeerId
  const stunAltIpsRef = useRef<string[]>([])
  const pairTokensRef = useRef<string[]>([])
  const radarControllerRef = useRef<{
    triggerBeat: (force?: boolean) => void
    rescan: () => Promise<void>
  } | null>(null)
  const rescanSeqRef = useRef(0)
  const alertTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const inviteRingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dismissedInviteKeysRef = useRef<Set<string>>(new Set())
  const radarYieldedRef = useRef(false)
  const hiddenAtRef = useRef<number>(0)
  const originalTitleRef = useRef<string | null>(null)
  const hiddenArrivalCountRef = useRef(0)
  const directSaveDirRef = useRef<FileSystemDirectoryHandle | null>(null)
  const autoRouteRef = useRef(autoRouteIncoming)
  autoRouteRef.current = autoRouteIncoming
  const isOnAirPaneRef = useRef(pathname === '/airpane')
  isOnAirPaneRef.current = pathname === '/airpane'
  const restoredOnceRef = useRef(false)
  const pendingAutoBeamRef = useRef<AirPaneFileInput[]>([])
  const hostRoomResolverRef = useRef<((id: string | null) => void) | null>(null)
  const lastInviteAtRef = useRef<number>(0)

  const sendQueueRef = useRef<QueuedSendTask[]>([])
  const pumpRunningRef = useRef(false)
  const activeSendIdRef = useRef<string | null>(null)

  const updatePref = useCallback(
    <K extends keyof AirPaneStoredPrefs>(key: K, value: AirPaneStoredPrefs[K]) => {
      setPrefs((prev) => {
        const next = { ...prev, [key]: value }
        writeStoredPrefs(next)
        return next
      })
    },
    [],
  )

  const setDiscoverable = useCallback(
    (enabled: boolean) => updatePref('discoverable', enabled),
    [updatePref],
  )
  const setAutoAcceptFiles = useCallback(
    (enabled: boolean) => updatePref('autoAcceptFiles', enabled),
    [updatePref],
  )
  const setAutoSaveFiles = useCallback(
    (enabled: boolean) => updatePref('autoSaveFiles', enabled),
    [updatePref],
  )
  const setAutoCopyText = useCallback(
    (enabled: boolean) => updatePref('autoCopyText', enabled),
    [updatePref],
  )
  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      if (enabled) unlockAirPaneAudio()
      updatePref('soundEnabled', enabled)
    },
    [updatePref],
  )

  const toggleDesktopNotify = useCallback(async () => {
    unlockAirPaneAudio()
    const currentPerm = readNotificationPermission()
    setDesktopNotifyPermission(currentPerm)
    if (currentPerm === 'unsupported') return

    if (prefsRef.current.desktopNotify && currentPerm === 'granted') {
      updatePref('desktopNotify', false)
      return
    }

    if (currentPerm === 'granted') {
      updatePref('desktopNotify', true)
      return
    }

    if (currentPerm === 'denied') {
      updatePref('desktopNotify', false)
      return
    }

    try {
      const result = await window.Notification.requestPermission()
      const nextPerm: DesktopNotifyPermission =
        result === 'granted' || result === 'denied' ? result : 'default'
      setDesktopNotifyPermission(nextPerm)
      updatePref('desktopNotify', nextPerm === 'granted')
    } catch {
      // Ignore permission prompt failures
    }
  }, [updatePref])

  const dismissAlert = useCallback((id: string) => {
    const timer = alertTimersRef.current.get(id)
    if (timer !== undefined) {
      clearTimeout(timer)
      alertTimersRef.current.delete(id)
    }
    setIncomingAlerts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const dismissAllAlerts = useCallback(() => {
    for (const timer of alertTimersRef.current.values()) {
      clearTimeout(timer)
    }
    alertTimersRef.current.clear()
    setIncomingAlerts([])
  }, [])

  const restoreTabTitle = useCallback(() => {
    hiddenArrivalCountRef.current = 0
    if (typeof document !== 'undefined' && originalTitleRef.current !== null) {
      document.title = originalTitleRef.current
      originalTitleRef.current = null
    }
  }, [])

  const notifyBackgroundArrival = useCallback(
    (title: string, body: string) => {
      if (typeof document === 'undefined') return
      const isBackground = document.hidden || !document.hasFocus()
      if (!isBackground) return

      if (originalTitleRef.current === null) {
        originalTitleRef.current = document.title
      }
      hiddenArrivalCountRef.current += 1
      document.title = `🔔 (${hiddenArrivalCountRef.current}) ${title} · ${originalTitleRef.current}`

      if (
        prefsRef.current.desktopNotify &&
        typeof window !== 'undefined' &&
        typeof window.Notification !== 'undefined' &&
        window.Notification.permission === 'granted'
      ) {
        try {
          const n = new window.Notification(title, {
            body,
            tag: 'panetool-airpane-arrival',
          })
          n.onclick = () => {
            try {
              window.focus()
            } catch {
              // ignore
            }
            n.close()
            if (!isOnAirPaneRef.current) {
              void navigate({ to: '/airpane' })
            }
          }
        } catch {
          // Ignore Notification errors on restricted platforms
        }
      }
    },
    [navigate],
  )

  const pushIncomingAlert = useCallback(
    (alert: AirPaneIncomingAlert, autoDismissMs?: number) => {
      const existingTimer = alertTimersRef.current.get(alert.id)
      if (existingTimer !== undefined) {
        clearTimeout(existingTimer)
        alertTimersRef.current.delete(alert.id)
      }
      setIncomingAlerts((prev) => [alert, ...prev.filter((item) => item.id !== alert.id)].slice(0, 5))
      if (autoDismissMs && autoDismissMs > 0) {
        const timer = setTimeout(() => {
          alertTimersRef.current.delete(alert.id)
          setIncomingAlerts((prev) => prev.filter((item) => item.id !== alert.id))
        }, autoDismissMs)
        alertTimersRef.current.set(alert.id, timer)
      }
    },
    [],
  )

  const refreshPairTokens = useCallback(async () => {
    const keys = readPairedKeys()
    if (keys.length === 0) {
      pairTokensRef.current = []
      return
    }
    try {
      const tokens = await Promise.all(keys.map((item) => computePairToken(item.pairKey)))
      pairTokensRef.current = tokens.filter(Boolean).slice(0, 20)
    } catch {
      // ignore
    }
  }, [])

  const setLocalAlias = useCallback((rawAlias: string) => {
    const saved = saveDeviceAlias(rawAlias)
    const { model, platform } = detectDeviceModel()
    setLocalAliasState(saved)
    setLocalInfo({
      name: `${saved} (${model})`,
      platform,
      deviceModel: model,
    })
  }, [])

  const randomizeLocalAlias = useCallback(() => {
    setLocalAlias(generateRandomDeviceAlias())
  }, [setLocalAlias])

  const trustDeviceByName = useCallback((name: string | undefined | null) => {
    if (!name || !name.trim()) return
    const clean = name.trim()
    setTrustedDevices((prev) => {
      if (prev.includes(clean)) return prev
      const next = [clean, ...prev].slice(0, 50)
      writeTrustedDevices(next)
      return next
    })
  }, [])

  const trustCurrentPeer = useCallback(() => {
    trustDeviceByName(peerInfoRef.current?.name)
  }, [trustDeviceByName])

  const untrustDevice = useCallback((name: string) => {
    setTrustedDevices((prev) => {
      const next = prev.filter((item) => item !== name)
      writeTrustedDevices(next)
      return next
    })
  }, [])

  const isCurrentPeerTrusted = useMemo(
    () => Boolean(peerInfo?.name && trustedDevices.includes(peerInfo.name)),
    [peerInfo, trustedDevices],
  )

  const pickDirectSaveDir = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined') return false
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>
      }
    ).showDirectoryPicker
    if (typeof picker !== 'function') return false
    try {
      const handle = await picker({ mode: 'readwrite' })
      directSaveDirRef.current = handle
      setDirectSaveDirName(handle.name || 'Selected Folder')
      return true
    } catch {
      return false
    }
  }, [])

  const clearDirectSaveDir = useCallback(() => {
    directSaveDirRef.current = null
    setDirectSaveDirName(null)
  }, [])

  const refreshPartials = useCallback(async () => {
    try {
      const items = await listPartials()
      setPendingPartials(items)
    } catch {
      // ignore
    }
  }, [])

  // Detect browser device label, prefs, trusted peers & purge expired resume caches client-side only
  useEffect(() => {
    tabPeerIdRef.current = getOrCreateTabPeerId()
    deviceIdRef.current = getOrCreateClientId() ?? ''
    const alias = getOrCreateDeviceAlias()
    setLocalAliasState(alias)
    setLocalInfo(detectDeviceIdentity())
    setPrefs(readStoredPrefs())
    setTrustedDevices(readTrustedDevices())
    setDesktopNotifyPermission(readNotificationPermission())
    setCanPickDirectSaveDir(
      typeof window !== 'undefined' &&
        typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
          'function',
    )
    const uninstallAudioUnlock = installAirPaneAudioUnlock()
    void refreshPairTokens()
    void purgeExpiredPartials().then(() => refreshPartials())
    return () => {
      uninstallAudioUnlock()
      for (const timer of alertTimersRef.current.values()) {
        clearTimeout(timer)
      }
      alertTimersRef.current.clear()
      if (inviteRingTimerRef.current !== null) {
        clearTimeout(inviteRingTimerRef.current)
        inviteRingTimerRef.current = null
      }
      restoreTabTitle()
    }
  }, [refreshPartials, refreshPairTokens, restoreTabTitle])

  const broadcastTabSync = useCallback((message: Record<string, unknown>) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
    try {
      const ch = new BroadcastChannel(TAB_SYNC_CHANNEL_NAME)
      ch.postMessage({ ...message, fromTabId: tabIdRef.current })
      ch.close()
    } catch {
      // Ignore BroadcastChannel failures in restricted contexts
    }
  }, [])

  const clearInvitingPeer = useCallback(() => {
    if (inviteRingTimerRef.current !== null) {
      clearTimeout(inviteRingTimerRef.current)
      inviteRingTimerRef.current = null
    }
    setInvitingPeerId(null)
  }, [])

  const markInvitingPeer = useCallback((peerId: string) => {
    if (inviteRingTimerRef.current !== null) {
      clearTimeout(inviteRingTimerRef.current)
    }
    setInvitingPeerId(peerId)
    inviteRingTimerRef.current = setTimeout(() => {
      inviteRingTimerRef.current = null
      if (connStateRef.current !== 'connecting' && connStateRef.current !== 'connected') {
        setInvitingPeerId(null)
      }
    }, INVITE_RING_TIMEOUT_MS)
  }, [])

  const isConnected = connState === 'connected'

  // PairDrop-style Nearby Discovery Heartbeat (HTTP IP + STUN dual-stack IPv4/IPv6 + Paired Tokens)
  // Runs ONLY while viewing /airpane & not yet connected
  useEffect(() => {
    if (typeof window === 'undefined') return
    const active = pathname === '/airpane' && !isConnected
    if (!active) {
      radarControllerRef.current = null
      radarYieldedRef.current = false
      setNearbyPeers([])
      setIncomingInvite(null)
      setNearbyError(false)
      setIsRescanningNearby(false)
      if (tabPeerIdRef.current) {
        void fetch('/api/airpane/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'nearby_leave',
            peerId: tabPeerIdRef.current,
          }),
          keepalive: true,
        }).catch(() => {})
      }
      return
    }

    let cancelled = false
    let beatTimer: ReturnType<typeof setTimeout> | null = null
    let quickBeatTimer: ReturnType<typeof setTimeout> | null = null
    let reprobeTimer: ReturnType<typeof setTimeout> | null = null
    let probeAbort: AbortController | null = null
    let beatAbort: AbortController | null = null
    let beatInFlight = false
    let pendingBeat = false
    let reprobeStep = 0
    let consecutiveFailures = 0

    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      radarYieldedRef.current = false
      broadcastTabSync({ type: 'radar-active' })
    }

    const scheduleNextBeat = (delayMs = NEARBY_HEARTBEAT_MS) => {
      if (cancelled) return
      if (beatTimer !== null) clearTimeout(beatTimer)
      beatTimer = setTimeout(() => {
        beatTimer = null
        void beat(false)
      }, delayMs)
    }

    const beat = async (force = false): Promise<boolean> => {
      if (cancelled) return false
      // If another visible tab on this same browser took over radar while we are hidden, stay quiet
      if (
        radarYieldedRef.current &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        scheduleNextBeat(NEARBY_HEARTBEAT_MS * 2)
        return false
      }
      if (force) {
        if (beatTimer !== null) {
          clearTimeout(beatTimer)
          beatTimer = null
        }
        if (quickBeatTimer !== null) {
          clearTimeout(quickBeatTimer)
          quickBeatTimer = null
        }
        pendingBeat = false
        if (beatAbort) {
          beatAbort.abort()
          beatAbort = null
          beatInFlight = false
        }
      } else if (beatInFlight) {
        pendingBeat = true
        return false
      }

      const peerId = tabPeerIdRef.current || getOrCreateTabPeerId()
      tabPeerIdRef.current = peerId
      const deviceId = deviceIdRef.current || getOrCreateClientId() || ''
      if (deviceId) deviceIdRef.current = deviceId
      const info = localInfoRef.current
      // Only advertise our host roomId when actively waiting for a peer (never during reconnect/error)
      const hostCode =
        sessionRoleRef.current === 'host' && connStateRef.current === 'waiting-peer'
          ? roomIdRef.current
          : null

      const controller = new AbortController()
      let timedOut = false
      const timeoutId = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, NEARBY_HEARTBEAT_TIMEOUT_MS)

      beatAbort = controller
      beatInFlight = true
      let ok = false

      try {
        const res = await fetch('/api/airpane/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            action: 'nearby_heartbeat',
            peerId,
            deviceId: deviceId || undefined,
            displayName: info.name,
            deviceModel: info.deviceModel || info.platform,
            platform: info.platform,
            roomId: hostCode,
            discoverable: prefsRef.current.discoverable,
            altIps: stunAltIpsRef.current,
            pairTokens: pairTokensRef.current,
          }),
        })
        if (cancelled || beatAbort !== controller) return false
        if (res.ok) {
          ok = true
          consecutiveFailures = 0
          setNearbyError(false)
          const data = (await res.json()) as {
            peers?: AirPaneNearbyPeer[]
            invite?: AirPaneNearbyInvite | null
          }
          if (cancelled || beatAbort !== controller) return false
          if (Array.isArray(data.peers)) {
            setNearbyPeers(data.peers)
            const currentInviting = invitingPeerIdRef.current
            if (
              currentInviting &&
              connStateRef.current !== 'connecting' &&
              !data.peers.some((p) => p.peerId === currentInviting)
            ) {
              clearInvitingPeer()
            }
          }
          const rawInvite = data.invite ?? null
          const inviteKey = rawInvite ? `${rawInvite.roomId}:${rawInvite.invitedAt}` : ''
          const shouldIgnoreInvite = Boolean(
            rawInvite &&
              (dismissedInviteKeysRef.current.has(inviteKey) ||
                (roomIdRef.current &&
                  rawInvite.roomId === roomIdRef.current &&
                  (connStateRef.current === 'connecting' ||
                    connStateRef.current === 'connected'))),
          )
          const nextInvite = shouldIgnoreInvite ? null : rawInvite
          setIncomingInvite(nextInvite)
          if (nextInvite && nextInvite.invitedAt !== lastInviteAtRef.current) {
            lastInviteAtRef.current = nextInvite.invitedAt
            playAirPaneChime('offer', prefsRef.current.soundEnabled)
            triggerAirPaneHaptic([40, 30, 60])
            notifyBackgroundArrival(
              'AirPane',
              `${nextInvite.fromName} wants to connect`,
            )
          }
        } else {
          consecutiveFailures++
          setNearbyError(true)
          if (consecutiveFailures >= 2) {
            setNearbyPeers([])
            clearInvitingPeer()
          }
        }
      } catch {
        // Ignore intentional aborts (force-rescan or unmount); surface timeouts/network failures
        if (!cancelled && beatAbort === controller && (timedOut || !controller.signal.aborted)) {
          consecutiveFailures++
          setNearbyError(true)
          if (consecutiveFailures >= 2) {
            setNearbyPeers([])
            clearInvitingPeer()
          }
        }
      } finally {
        clearTimeout(timeoutId)
        if (beatAbort === controller) {
          beatAbort = null
          beatInFlight = false
          if (!cancelled) {
            if (pendingBeat) {
              pendingBeat = false
              scheduleNextBeat(120)
            } else {
              scheduleNextBeat(NEARBY_HEARTBEAT_MS)
            }
          }
        }
      }
      return ok
    }

    const triggerQuickBeat = (force = false) => {
      if (cancelled) return
      if (force) {
        void beat(true)
        return
      }
      if (quickBeatTimer !== null) return
      quickBeatTimer = setTimeout(() => {
        quickBeatTimer = null
        if (!cancelled) void beat(false)
      }, 140)
    }

    const runStunProbe = async (options?: { replace?: boolean }): Promise<boolean> => {
      if (cancelled || !prefsRef.current.discoverable) return false
      const replace = Boolean(options?.replace)
      probeAbort?.abort()
      const controller = new AbortController()
      probeAbort = controller
      let receivedAnyUpdate = false
      let anyChanged = false

      const ips = await probeLocalPublicIps({
        timeoutMs: STUN_PROBE_TIMEOUT_MS,
        signal: controller.signal,
        onUpdate: (liveIps) => {
          if (cancelled || probeAbort !== controller) return
          if (replace && !receivedAnyUpdate) {
            receivedAnyUpdate = true
            const prev = stunAltIpsRef.current
            const changed =
              liveIps.length !== prev.length || liveIps.some((ip) => !prev.includes(ip))
            stunAltIpsRef.current = liveIps
            if (changed) {
              anyChanged = true
              triggerQuickBeat()
            }
          } else {
            const { next, changed } = mergeAltIps(stunAltIpsRef.current, liveIps)
            if (changed) {
              stunAltIpsRef.current = next
              anyChanged = true
              triggerQuickBeat()
            }
          }
        },
      })

      if (cancelled || probeAbort !== controller) return anyChanged
      if (replace) {
        const prev = stunAltIpsRef.current
        const changed = ips.length !== prev.length || ips.some((ip) => !prev.includes(ip))
        if (changed) {
          stunAltIpsRef.current = ips
          anyChanged = true
          triggerQuickBeat()
        }
      } else if (ips.length > 0) {
        const { next, changed } = mergeAltIps(stunAltIpsRef.current, ips)
        if (changed) {
          stunAltIpsRef.current = next
          anyChanged = true
          triggerQuickBeat()
        }
      }
      return anyChanged
    }

    const scheduleReprobe = () => {
      if (cancelled) return
      if (reprobeTimer !== null) clearTimeout(reprobeTimer)
      const hasPeers = nearbyPeersRef.current.length > 0
      const delayMs = hasPeers
        ? STUN_REPROBE_BACKOFF_MS[STUN_REPROBE_BACKOFF_MS.length - 1]
        : STUN_REPROBE_BACKOFF_MS[Math.min(reprobeStep, STUN_REPROBE_BACKOFF_MS.length - 1)]
      reprobeTimer = setTimeout(() => {
        reprobeTimer = null
        if (cancelled) return
        if (prefsRef.current.discoverable && nearbyPeersRef.current.length === 0) {
          reprobeStep = Math.min(reprobeStep + 1, STUN_REPROBE_BACKOFF_MS.length - 1)
          void runStunProbe({ replace: false }).finally(() => {
            if (!cancelled) scheduleReprobe()
          })
        } else {
          scheduleReprobe()
        }
      }, delayMs)
    }

    const rescan = async () => {
      if (cancelled || !prefsRef.current.discoverable) return
      const seq = ++rescanSeqRef.current
      setIsRescanningNearby(true)
      setNearbyError(false)
      reprobeStep = 0
      if (reprobeTimer !== null) {
        clearTimeout(reprobeTimer)
        reprobeTimer = null
      }
      const startedAt = Date.now()
      try {
        await refreshPairTokens()
        if (cancelled) return
        const probePromise = runStunProbe({ replace: true })
        await beat(true)
        const ipsChanged = await probePromise
        if (!cancelled && ipsChanged) {
          await beat(true)
        }
        const elapsed = Date.now() - startedAt
        if (!cancelled && elapsed < 450) {
          await new Promise<void>((resolve) => setTimeout(resolve, 450 - elapsed))
        }
      } finally {
        if (!cancelled) {
          scheduleReprobe()
        }
        if (rescanSeqRef.current === seq) {
          setIsRescanningNearby(false)
        }
      }
    }

    radarControllerRef.current = {
      triggerBeat: triggerQuickBeat,
      rescan,
    }

    const handleNetworkRefresh = () => {
      if (cancelled) return
      // Drop stale STUN IPs from the previous Wi-Fi / hotspot immediately on network transition
      stunAltIpsRef.current = []
      clearInvitingPeer()
      reprobeStep = 0
      void runStunProbe({ replace: true }).finally(() => {
        if (!cancelled) scheduleReprobe()
      })
      void beat(true)
    }

    const handleOffline = () => {
      if (cancelled) return
      clearInvitingPeer()
      setNearbyError(true)
    }

    const handleVisibilityWake = () => {
      if (cancelled) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now()
        return
      }
      const wasHiddenMs = hiddenAtRef.current > 0 ? Date.now() - hiddenAtRef.current : 0
      hiddenAtRef.current = 0
      radarYieldedRef.current = false
      broadcastTabSync({ type: 'radar-active' })
      reprobeStep = 0
      // If user left the tab for >= 2s (e.g. switched Wi-Fi/hotspot in system settings), replace STUN IPs cleanly
      const shouldReplaceIps = wasHiddenMs >= 2000
      if (shouldReplaceIps) {
        stunAltIpsRef.current = []
      }
      void runStunProbe({ replace: shouldReplaceIps }).finally(() => {
        if (!cancelled) scheduleReprobe()
      })
      void beat(true)
    }

    void refreshPairTokens().then(() => {
      if (!cancelled) {
        void beat(true)
        void runStunProbe({ replace: false }).finally(() => {
          if (!cancelled) scheduleReprobe()
        })
      }
    })

    const netConn = getNetworkConnection()
    window.addEventListener('online', handleNetworkRefresh)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('visibilitychange', handleVisibilityWake)
    netConn?.addEventListener('change', handleNetworkRefresh)

    return () => {
      cancelled = true
      radarControllerRef.current = null
      probeAbort?.abort()
      beatAbort?.abort()
      if (beatTimer !== null) clearTimeout(beatTimer)
      if (quickBeatTimer !== null) clearTimeout(quickBeatTimer)
      if (reprobeTimer !== null) clearTimeout(reprobeTimer)
      window.removeEventListener('online', handleNetworkRefresh)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('visibilitychange', handleVisibilityWake)
      netConn?.removeEventListener('change', handleNetworkRefresh)
    }
  }, [
    pathname,
    isConnected,
    prefs.discoverable,
    broadcastTabSync,
    clearInvitingPeer,
    notifyBackgroundArrival,
    refreshPairTokens,
  ])

  // Push an immediate heartbeat when device alias, host room, or connection state changes without aborting STUN probe
  useEffect(() => {
    if (pathname !== '/airpane' || isConnected || !prefs.discoverable) return
    radarControllerRef.current?.triggerBeat()
  }, [pathname, isConnected, prefs.discoverable, localInfo, roomId, sessionRole, connState])

  const rescanNearby = useCallback(async () => {
    if (!radarControllerRef.current) return
    await radarControllerRef.current.rescan()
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
    const timer = window.setTimeout(() => setRemoteToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [remoteToast])

  // Wake up reconnect immediately when mobile returns to foreground or network recovers / switches
  useEffect(() => {
    const onWake = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      restoreTabTitle()
      sessionRef.current?.nudgeReconnect()
    }
    const onNetworkChange = () => {
      sessionRef.current?.nudgeReconnect()
    }
    const netConn = getNetworkConnection()
    window.addEventListener('visibilitychange', onWake)
    window.addEventListener('online', onNetworkChange)
    window.addEventListener('focus', onWake)
    netConn?.addEventListener('change', onNetworkChange)
    return () => {
      window.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('online', onNetworkChange)
      window.removeEventListener('focus', onWake)
      netConn?.removeEventListener('change', onNetworkChange)
    }
  }, [restoreTabTitle])

  // Coordinate same-origin tabs on the same device:
  // - guest-takeover: older background tab yields immediately when a new tab joins the same room
  // - radar-active: hidden sibling tab stops advertising presence so only the active foreground tab appears
  // - invite-resolved: sibling tabs clear the same incoming invite simultaneously
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel(TAB_SYNC_CHANNEL_NAME)
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as
          | { type?: string; roomId?: string; inviteKey?: string; fromTabId?: string }
          | null
        if (!data || data.fromTabId === tabIdRef.current) return
        if (
          data.type === 'guest-takeover' &&
          data.roomId &&
          sessionRoleRef.current === 'guest' &&
          roomIdRef.current === data.roomId
        ) {
          sessionSeqRef.current++
          sendQueueRef.current = []
          sessionRef.current?.close()
          sessionRef.current = null
          writePersistedSession(null, { clearGuest: false })
          setConnState('idle')
          setConnError(null)
          setRoomId(null)
          setSessionRole(null)
          setPeerInfo(null)
          setSasCode(null)
          setNetworkPath(null)
        } else if (
          data.type === 'radar-active' &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden'
        ) {
          radarYieldedRef.current = true
          if (tabPeerIdRef.current) {
            void fetch('/api/airpane/signal', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'nearby_leave',
                peerId: tabPeerIdRef.current,
              }),
              keepalive: true,
            }).catch(() => {})
          }
        } else if (data.type === 'invite-resolved' && data.inviteKey) {
          dismissedInviteKeysRef.current.add(data.inviteKey)
          setIncomingInvite((prev) =>
            prev && `${prev.roomId}:${prev.invitedAt}` === data.inviteKey ? null : prev,
          )
        }
      }
    } catch {
      return
    }
    return () => {
      try {
        channel?.close()
      } catch {
        // ignore
      }
    }
  }, [])

  // Close local transport cleanly on unload (keeps server room alive for quick reload reconnect)
  useEffect(() => {
    const handleUnload = (e: Event) => {
      if (e.type === 'pagehide' && (e as PageTransitionEvent).persisted) return
      if (tabPeerIdRef.current) {
        void fetch('/api/airpane/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'nearby_leave',
            peerId: tabPeerIdRef.current,
          }),
          keepalive: true,
        }).catch(() => {})
      }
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
          relativePath: nextTask.relativePath,
          targetToolId: nextTask.targetToolId,
          fromScanner: nextTask.fromScanner,
        })

        activeSendIdRef.current = null

        if (outcome === 'completed') {
          nextTask.status = 'completed'
          sendQueueRef.current = sendQueueRef.current.filter((t) => t.id !== nextTask.id)
          playAirPaneChime('complete', prefsRef.current.soundEnabled)
        } else if (outcome === 'cancelled' || outcome === 'declined') {
          nextTask.status = outcome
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

  const createSession = useCallback(
    async (options?: {
      closePreviousRemoteRoom?: boolean
    }): Promise<{
      session: AirPaneSession
      seq: number
    }> => {
      const seq = ++sessionSeqRef.current
      if (options?.closePreviousRemoteRoom && sessionRef.current) {
        sendQueueRef.current = []
        sessionRef.current.disconnectByUser()
      } else {
        sessionRef.current?.close()
      }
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
            clearInvitingPeer()
            if (hostRoomResolverRef.current) {
              const resolve = hostRoomResolverRef.current
              hostRoomResolverRef.current = null
              resolve(null)
            }
          } else if (state === 'connected') {
            setConnError(null)
            clearInvitingPeer()
            setIncomingInvite(null)
            playAirPaneChime('connect', prefsRef.current.soundEnabled)
            // Host mints or reuses a shared pairKey over the DTLS-encrypted channel so both devices
            // remember each other and always auto-appear on Nearby Radar (even across hotspots/CGNAT/VPNs).
            if (sessionRoleRef.current === 'host') {
              const peerName = peerInfoRef.current?.name
              const existing = peerName
                ? readPairedKeys().find((item) => item.peerName && item.peerName === peerName)
                : undefined
              const pairKey = existing?.pairKey || generatePairKey()
              upsertPairedKey(pairKey, peerName)
              void refreshPairTokens()
              session.sendPairRemember(pairKey)
            }
            // Automatically resume any interrupted or queued file transfers as soon as P2P is back!
            autoResumeInterruptedTasks()
          } else if (state === 'reconnecting') {
            setConnError(null)
            setNetworkPath(null)
          } else if (state === 'idle' || state === 'disconnected') {
            setConnError(null)
            setRoomId(null)
            setSessionRole(null)
            setPeerInfo(null)
            setSasCode(null)
            setNetworkPath(null)
            clearInvitingPeer()
            setPendingOffers([])
            setIncomingAlerts((prev) => prev.filter((item) => item.kind !== 'offer'))
          }
        },
      onRoomReady: (id) => {
        if (sessionSeqRef.current !== seq) return
        setRoomId(id)
        if (hostRoomResolverRef.current) {
          const resolve = hostRoomResolverRef.current
          hostRoomResolverRef.current = null
          resolve(id)
        }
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
        writePersistedSession(persisted, {
          clearGuest: persisted === null && sessionRoleRef.current === 'guest',
        })
      },
      onPartialsChanged: () => {
        void refreshPartials()
      },
      onPeerDisconnected: () => {
        if (sessionSeqRef.current !== seq) return
        sendQueueRef.current = []
        writePersistedSession(null, { clearGuest: true })
        setRoomId(null)
        setSessionRole(null)
        setPeerInfo(null)
        setSasCode(null)
        setNetworkPath(null)
        setPendingOffers([])
          setIncomingAlerts((prev) => prev.filter((item) => item.kind !== 'offer'))
      },
      shouldAutoAcceptFile: (offer) => {
        if (prefsRef.current.autoAcceptFiles) return true
        if (offer.fromScanner && autoRouteRef.current) return true
        const currentPeerName = peerInfoRef.current?.name
        if (currentPeerName && trustedDevicesRef.current.includes(currentPeerName)) return true
        return false
      },
      onIncomingFileOffer: (offer) => {
        if (sessionSeqRef.current !== seq) return
        setPendingOffers((prev) =>
          prev.some((item) => item.id === offer.id) ? prev : [...prev, offer],
        )
        playAirPaneChime('offer', prefsRef.current.soundEnabled)
        triggerAirPaneHaptic([40, 30, 60])
        pushIncomingAlert({
          id: `offer:${offer.id}`,
          kind: 'offer',
          offerId: offer.id,
          peerName: peerInfoRef.current?.name,
          name: offer.name,
          relativePath: offer.relativePath,
          size: offer.size,
          createdAt: Date.now(),
        })
        notifyBackgroundArrival('AirPane', offer.relativePath || offer.name)
        if (!isOnAirPaneRef.current) {
          setUnreadCount((n) => n + 1)
          setRemoteToast(`AirPane · Incoming: ${offer.name}`)
        }
      },
      onIncomingOfferResolved: (id) => {
        if (sessionSeqRef.current !== seq) return
        setPendingOffers((prev) => prev.filter((item) => item.id !== id))
        dismissAlert(`offer:${id}`)
      },
      getDirectSaveDirectory: () => directSaveDirRef.current,
      onTextReceived: (item) => {
        if (sessionSeqRef.current !== seq) return
        setReceivedTexts((prev) => [item, ...prev].slice(0, 40))
        playAirPaneChime('text', prefsRef.current.soundEnabled)
        triggerAirPaneHaptic([30, 25, 45])
        if (
          prefsRef.current.autoCopyText &&
          typeof document !== 'undefined' &&
          document.hasFocus() &&
          typeof navigator !== 'undefined' &&
          navigator.clipboard?.writeText
        ) {
          void navigator.clipboard.writeText(item.text).catch(() => {})
        }
        const willAutoRoute =
          autoRouteRef.current && (item.intent === 'magnifier' || item.intent === 'airlock')
        const preview = item.text.trim().slice(0, 60)
        if (willAutoRoute) {
          if (item.intent === 'magnifier') {
            routeTextToTarget(item.text, 'text-magnifier')
          } else if (item.intent === 'airlock') {
            routeTextToTarget(item.text, 'airlock')
          }
        } else {
          pushIncomingAlert(
            {
              id: `text:${item.id}`,
              kind: 'text',
              peerName: peerInfoRef.current?.name,
              text: item.text,
              createdAt: Date.now(),
            },
            ALERT_AUTO_DISMISS_MS,
          )
          notifyBackgroundArrival(
            'AirPane',
            `${preview}${item.text.trim().length > 60 ? '…' : ''}`,
          )
          if (!isOnAirPaneRef.current) {
            setUnreadCount((n) => n + 1)
            setRemoteToast(`AirPane · ${preview.slice(0, 28)}${item.text.trim().length > 28 ? '…' : ''}`)
          }
        }
      },
      onFileProgress: (progress) => {
        if (sessionSeqRef.current !== seq) return
        upsertTransfer(progress)
      },
      onFileReceived: (item) => {
        if (sessionSeqRef.current !== seq) return
        setReceivedFiles((prev) => [item, ...prev].slice(0, 80))
        playAirPaneChime('complete', prefsRef.current.soundEnabled)
        triggerAirPaneHaptic([45, 30, 70])
        if (autoRouteRef.current && item.targetToolId) {
          routeFileToTarget(item.file, item.targetToolId)
        } else {
          if (prefsRef.current.autoSaveFiles && !item.savedToDisk) {
            triggerBrowserDownload(item.file)
          }
          pushIncomingAlert(
            {
              id: `file:${item.id}`,
              kind: 'file',
              peerName: peerInfoRef.current?.name,
              name: item.file.name,
              relativePath: item.relativePath,
              size: item.file.size,
              file: item.file,
              savedToDisk: item.savedToDisk,
              createdAt: Date.now(),
            },
            ALERT_AUTO_DISMISS_MS,
          )
          notifyBackgroundArrival('AirPane', item.relativePath || item.file.name)
          if (!isOnAirPaneRef.current) {
            setUnreadCount((n) => n + 1)
            setRemoteToast(`AirPane · ${item.file.name}`)
          }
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
        playAirPaneChime('text', prefsRef.current.soundEnabled)
        triggerAirPaneHaptic([25, 20, 40])
        pushIncomingAlert(
          {
            id: `scan:${scan.id}`,
            kind: 'barcode',
            peerName: peerInfoRef.current?.name,
            text: scan.value,
            createdAt: Date.now(),
          },
          7_000,
        )
        notifyBackgroundArrival('AirPane Scan', scan.value.slice(0, 60))
        if (!isOnAirPaneRef.current) {
          setUnreadCount((n) => n + 1)
          const preview = scan.value.slice(0, 28)
          setRemoteToast(`Scan · ${preview}${scan.value.length > 28 ? '…' : ''}`)
        }
      },
      onPairRemember: (pairKey: string) => {
        if (sessionSeqRef.current !== seq) return
        upsertPairedKey(pairKey, peerInfoRef.current?.name)
        void refreshPairTokens()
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
    clearInvitingPeer,
    dismissAlert,
    navigate,
    notifyBackgroundArrival,
    pushIncomingAlert,
    recordBarcodeScan,
    refreshPairTokens,
    refreshPartials,
    routeFileToTarget,
    routeTextToTarget,
    upsertTransfer,
  ])

  // Auto-restore paired session after page refresh or mobile cold re-entry.
  // If the URL carries ?join=CODE, skip restore here and let AirPaneView's joinRoom(CODE)
  // handle it cleanly (reusing any saved token/clientId without racing).
  useEffect(() => {
    if (restoredOnceRef.current || typeof window === 'undefined') return
    restoredOnceRef.current = true
    const urlParams = new URLSearchParams(window.location.search)
    const joinParam = urlParams.get('join')?.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (joinParam && joinParam.length >= 4) {
      return
    }

    const tabSaved = readPersistedSession()
    if (tabSaved && tabSaved.everConnected !== false) {
      // Mark reconnecting synchronously so AirPaneView's desktop auto-host never races with restoreSession
      setConnState('reconnecting')
      setSessionRole(tabSaved.role)
      setPeerInfo(tabSaved.peerInfo)
      void createSession().then(({ session, seq }) => {
        if (sessionSeqRef.current !== seq) return
        void session.restoreSession(tabSaved, {
          maxAttempts: 2,
          handshakeTimeoutMs: 8_000,
          silentFallback: true,
        })
      })
      return
    }

    const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    const guestSaved = readPersistedGuestSession()
    if (isMobileUa && guestSaved && guestSaved.everConnected === true) {
      setConnState('reconnecting')
      setSessionRole('guest')
      setPeerInfo(guestSaved.peerInfo)
      void createSession().then(({ session, seq }) => {
        if (sessionSeqRef.current !== seq) return
        void session.restoreSession(guestSaved, {
          maxAttempts: 2,
          handshakeTimeoutMs: 6_000,
          silentFallback: true,
        })
      })
    }
  }, [createSession])

  const broadcastGuestTakeover = useCallback(
    (cleanRoomId: string) => {
      broadcastTabSync({
        type: 'guest-takeover',
        roomId: cleanRoomId,
      })
    },
    [broadcastTabSync],
  )

  const startHost = useCallback(async (): Promise<string | null> => {
    const hadSession = Boolean(sessionRef.current)
    writePersistedSession(null, { clearGuest: true })
    setRoomId(null)
    setSessionRole('host')
    const { session, seq } = await createSession({ closePreviousRemoteRoom: hadSession })
    if (sessionSeqRef.current !== seq) return null

    const roomPromise = new Promise<string | null>((resolve) => {
      const timer = setTimeout(() => {
        if (hostRoomResolverRef.current === wrappedResolve) {
          hostRoomResolverRef.current = null
          resolve(null)
        }
      }, 10_000)
      const wrappedResolve = (id: string | null) => {
        clearTimeout(timer)
        resolve(id)
      }
      hostRoomResolverRef.current = wrappedResolve
    })

    await session.createHostRoom()
    return await roomPromise
  }, [createSession])

  const joinRoom = useCallback(
    async (rawCode: string) => {
      unlockAirPaneAudio()
      const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
      const previousToken = cleanCode.length >= 4 ? lookupSavedGuestToken(cleanCode) : undefined
      const clientId = getOrCreateClientId()
      const prevRoomId = sessionRef.current?.currentRoomId ?? roomIdRef.current
      const switchingToDifferentRoom = Boolean(
        prevRoomId && cleanCode.length >= 4 && prevRoomId !== cleanCode,
      )

      if (cleanCode.length >= 4) {
        broadcastGuestTakeover(cleanCode)
      }

      // Clear stale guest cache when switching to a different room; keep when re-entering the same room
      writePersistedSession(null, { clearGuest: switchingToDifferentRoom })
      setRoomId(null)
      setSessionRole('guest')
      const { session, seq } = await createSession({
        closePreviousRemoteRoom: switchingToDifferentRoom,
      })
      if (sessionSeqRef.current !== seq) return
      await session.joinGuestRoom(rawCode, { clientId, previousToken })
    },
    [broadcastGuestTakeover, createSession],
  )

  const connectToNearbyPeer = useCallback(
    async (peer: AirPaneNearbyPeer, filesToAutoBeam?: readonly AirPaneFileInput[]) => {
      unlockAirPaneAudio()
      if (filesToAutoBeam && filesToAutoBeam.length > 0) {
        pendingAutoBeamRef.current = [...pendingAutoBeamRef.current, ...filesToAutoBeam]
      }
      // Fast path: peer already has an open waiting room -> join directly with ZERO extra click!
      if (peer.roomId) {
        markInvitingPeer(peer.peerId)
        await joinRoom(peer.roomId)
        return
      }

      // Otherwise host a room (reusing our active waiting-peer host room ONLY; never a reconnecting/error room!)
      markInvitingPeer(peer.peerId)
      let activeHostCode =
        sessionRoleRef.current === 'host' &&
        connStateRef.current === 'waiting-peer' &&
        roomIdRef.current
          ? roomIdRef.current
          : null
      if (!activeHostCode) {
        activeHostCode = await startHost()
      }
      if (!activeHostCode) {
        clearInvitingPeer()
        return
      }

      const peerId = tabPeerIdRef.current || getOrCreateTabPeerId()
      tabPeerIdRef.current = peerId
      try {
        const res = await fetch('/api/airpane/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'nearby_invite',
            peerId,
            targetPeerId: peer.peerId,
            roomId: activeHostCode,
            fromName: localInfoRef.current.name,
            fromPlatform: localInfoRef.current.platform,
          }),
        })
        if (!res.ok) {
          clearInvitingPeer()
          radarControllerRef.current?.triggerBeat(true)
        }
      } catch {
        clearInvitingPeer()
      }
    },
    [clearInvitingPeer, joinRoom, markInvitingPeer, startHost],
  )

  const recordDismissedInvite = useCallback(
    (inv: AirPaneNearbyInvite) => {
      const key = `${inv.roomId}:${inv.invitedAt}`
      dismissedInviteKeysRef.current.add(key)
      if (dismissedInviteKeysRef.current.size > 50) {
        const first = dismissedInviteKeysRef.current.values().next().value
        if (first) dismissedInviteKeysRef.current.delete(first)
      }
      broadcastTabSync({ type: 'invite-resolved', inviteKey: key })
    },
    [broadcastTabSync],
  )

  const acceptIncomingInvite = useCallback(async () => {
    unlockAirPaneAudio()
    const inv = incomingInvite
    if (!inv) return
    recordDismissedInvite(inv)
    setIncomingInvite(null)
    clearInvitingPeer()
    const deviceId = deviceIdRef.current || getOrCreateClientId()
    if (tabPeerIdRef.current || deviceId) {
      void fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'nearby_clear_invite',
          peerId: tabPeerIdRef.current || undefined,
          deviceId: deviceId || undefined,
        }),
      }).catch(() => {})
    }
    await joinRoom(inv.roomId)
  }, [clearInvitingPeer, incomingInvite, joinRoom, recordDismissedInvite])

  const declineIncomingInvite = useCallback(async () => {
    const inv = incomingInvite
    if (inv) {
      recordDismissedInvite(inv)
    }
    setIncomingInvite(null)
    const deviceId = deviceIdRef.current || getOrCreateClientId()
    if (tabPeerIdRef.current || deviceId) {
      await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'nearby_clear_invite',
          peerId: tabPeerIdRef.current || undefined,
          deviceId: deviceId || undefined,
        }),
      }).catch(() => {})
    }
  }, [incomingInvite, recordDismissedInvite])

  const acceptOffer = useCallback((id: string) => {
    unlockAirPaneAudio()
    sessionRef.current?.acceptIncomingOffer(id)
  }, [])

  const acceptAllOffers = useCallback(() => {
    unlockAirPaneAudio()
    for (const offer of pendingOffers) {
      sessionRef.current?.acceptIncomingOffer(offer.id)
    }
  }, [pendingOffers])

  const acceptOfferAndTrust = useCallback(
    (id?: string) => {
      unlockAirPaneAudio()
      trustCurrentPeer()
      if (id) {
        sessionRef.current?.acceptIncomingOffer(id)
      } else {
        for (const offer of pendingOffers) {
          sessionRef.current?.acceptIncomingOffer(offer.id)
        }
      }
    },
    [pendingOffers, trustCurrentPeer],
  )

  const declineOffer = useCallback((id: string) => {
    sessionRef.current?.declineIncomingOffer(id)
  }, [])

  const declineAllOffers = useCallback(() => {
    for (const offer of pendingOffers) {
      sessionRef.current?.declineIncomingOffer(offer.id)
    }
  }, [pendingOffers])

  const cancelConnecting = useCallback(() => {
    sessionSeqRef.current++
    sendQueueRef.current = []
    pendingAutoBeamRef.current = []
    sessionRef.current?.close()
    sessionRef.current = null
    writePersistedSession(null, { clearGuest: false })
    setConnState('idle')
    setConnError(null)
    setRoomId(null)
    setSessionRole(null)
    setPeerInfo(null)
    setSasCode(null)
    setNetworkPath(null)
    clearInvitingPeer()
    setPendingOffers([])
    setIncomingAlerts((prev) => prev.filter((item) => item.kind !== 'offer'))
  }, [clearInvitingPeer])

  const retryReconnect = useCallback(() => {
    sessionRef.current?.nudgeReconnect()
  }, [])

  const disconnect = useCallback(() => {
    sessionSeqRef.current++
    sendQueueRef.current = []
    pendingAutoBeamRef.current = []
    writePersistedSession(null, { clearGuest: true })
    sessionRef.current?.disconnectByUser()
    sessionRef.current = null
    setConnState('idle')
    setConnError(null)
    setRoomId(null)
    setSessionRole(null)
    setPeerInfo(null)
    setSasCode(null)
    setNetworkPath(null)
    clearInvitingPeer()
    setPendingOffers([])
    setIncomingAlerts((prev) => prev.filter((item) => item.kind !== 'offer'))
    setUnreadCount(0)
  }, [clearInvitingPeer])

  const sendFiles = useCallback(
    async (
      inputs: readonly AirPaneFileInput[],
      options?: { targetToolId?: string; fromScanner?: boolean },
    ) => {
      if (inputs.length === 0) return
      const session = sessionRef.current
      if (!session || (!session.isConnected && !session.canAutoReconnect)) return

      for (const entry of inputs) {
        const file = entry instanceof File ? entry : entry.file
        const relativePath =
          entry instanceof File
            ? (file as File & { webkitRelativePath?: string }).webkitRelativePath || undefined
            : entry.relativePath
        const fileKey = await computeFileFingerprint(file, AIRPANE_CHUNK_BYTES)
        // Deduplicate if the same file is already in the send queue (e.g. paused/interrupted)
        const existing = sendQueueRef.current.find(
          (t) =>
            t.fileKey === fileKey &&
            t.status !== 'completed' &&
            t.status !== 'cancelled' &&
            t.status !== 'declined',
        )
        if (existing) {
          if (existing.status === 'paused' || existing.status === 'interrupted') {
            existing.status = 'queued'
            upsertTransfer({
              id: existing.id,
              fileKey: existing.fileKey,
              direction: 'send',
              name: existing.file.name,
              relativePath: existing.relativePath,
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
          relativePath,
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
          relativePath,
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

  // Flush any files dropped directly onto a Nearby Peer avatar card the moment P2P connects!
  useEffect(() => {
    if (connState !== 'connected' || pendingAutoBeamRef.current.length === 0) return
    const batch = pendingAutoBeamRef.current.splice(0, pendingAutoBeamRef.current.length)
    void sendFiles(batch)
  }, [connState, sendFiles])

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
      localAlias,
      setLocalAlias,
      randomizeLocalAlias,
      connState,
      connError,
      roomId,
      sessionRole,
      peerInfo,
      sasCode,
      networkPath,
      isConnected: connState === 'connected',
      isReconnecting: connState === 'reconnecting',
      nearbyPeers,
      isRescanningNearby,
      nearbyError,
      rescanNearby,
      incomingInvite,
      invitingPeerId,
      discoverable: prefs.discoverable,
      setDiscoverable,
      connectToNearbyPeer,
      acceptIncomingInvite,
      declineIncomingInvite,
      trustedDevices,
      isCurrentPeerTrusted,
      trustCurrentPeer,
      untrustDevice,
      pendingOffers,
      acceptOffer,
      acceptAllOffers,
      acceptOfferAndTrust,
      declineOffer,
      declineAllOffers,
      autoAcceptFiles: prefs.autoAcceptFiles,
      setAutoAcceptFiles,
      autoSaveFiles: prefs.autoSaveFiles,
      setAutoSaveFiles,
      autoCopyText: prefs.autoCopyText,
      setAutoCopyText,
      soundEnabled: prefs.soundEnabled,
      setSoundEnabled,
      desktopNotifyEnabled: prefs.desktopNotify && desktopNotifyPermission === 'granted',
      desktopNotifyPermission,
      toggleDesktopNotify,
      incomingAlerts,
      dismissAlert,
      dismissAllAlerts,
      directSaveDirName,
      canPickDirectSaveDir,
      pickDirectSaveDir,
      clearDirectSaveDir,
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
      cancelConnecting,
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
      localAlias,
      setLocalAlias,
      randomizeLocalAlias,
      connState,
      connError,
      roomId,
      sessionRole,
      peerInfo,
      sasCode,
      networkPath,
      nearbyPeers,
      isRescanningNearby,
      nearbyError,
      rescanNearby,
      incomingInvite,
      invitingPeerId,
      prefs,
      setDiscoverable,
      connectToNearbyPeer,
      acceptIncomingInvite,
      declineIncomingInvite,
      trustedDevices,
      isCurrentPeerTrusted,
      trustCurrentPeer,
      untrustDevice,
      pendingOffers,
      acceptOffer,
      acceptAllOffers,
      acceptOfferAndTrust,
      declineOffer,
      declineAllOffers,
      setAutoAcceptFiles,
      setAutoSaveFiles,
      setAutoCopyText,
      setSoundEnabled,
      desktopNotifyPermission,
      toggleDesktopNotify,
      incomingAlerts,
      dismissAlert,
      dismissAllAlerts,
      directSaveDirName,
      canPickDirectSaveDir,
      pickDirectSaveDir,
      clearDirectSaveDir,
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
      cancelConnecting,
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
