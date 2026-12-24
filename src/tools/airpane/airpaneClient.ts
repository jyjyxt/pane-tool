import {
  AIRPANE_ACK_BATCH_CHUNKS,
  AIRPANE_CHUNK_BYTES,
  AIRPANE_MAX_INFLIGHT_CHUNKS,
  AIRPANE_PROTOCOL_VERSION,
  computeFileFingerprint,
  computeSasCode,
  decodeBinaryChunk,
  encodeBinaryChunk,
  sanitizeTransferRelativePath,
  type AirPaneBarcodeScan,
  type AirPaneControlMessage,
  type AirPanePeerInfo,
  type AirPaneRemoteCommand,
  type AirPaneSignatureEvent,
  type AirPaneTextIntent,
} from './airpaneProtocol'
import {
  PARTIAL_TTL_MS,
  appendChunkBatch,
  assemblePartialFile,
  deletePartial,
  getPartial,
  initOrUpdatePartial,
  type StoredPartialTransfer,
} from './airpaneStorage'

export type AirPaneConnectionState =
  | 'idle'
  | 'creating'
  | 'waiting-peer'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error'

export type AirPaneNetworkPath = 'lan' | 'cross-network' | 'relay' | 'unknown'

export type AirPaneTransferStatus =
  | 'queued'
  | 'negotiating'
  | 'awaiting-accept'
  | 'transferring'
  | 'paused'
  | 'interrupted'
  | 'completed'
  | 'declined'
  | 'cancelled'
  | 'failed'

export interface AirPaneTransferProgress {
  id: string
  fileKey: string
  direction: 'send' | 'receive'
  name: string
  relativePath?: string
  mime: string
  size: number
  transferredBytes: number
  done: boolean
  status: AirPaneTransferStatus
  resumedFromBytes?: number
  speedBps?: number
  error?: string
  targetToolId?: string
  fromScanner?: boolean
  savedToDisk?: boolean
}

export interface AirPaneIncomingOffer {
  id: string
  fileKey: string
  name: string
  relativePath?: string
  mime: string
  size: number
  targetToolId?: string
  fromScanner?: boolean
  receivedAt: number
}

export interface AirPaneReceivedFile {
  id: string
  file: File
  relativePath?: string
  targetToolId?: string
  fromScanner?: boolean
  savedToDisk?: boolean
  receivedAt: number
}

export interface AirPaneReceivedText {
  id: string
  text: string
  intent?: AirPaneTextIntent
  receivedAt: number
}

export interface AirPanePersistedSession {
  roomId: string
  token: string
  role: 'host' | 'guest'
  peerInfo: AirPanePeerInfo | null
  expiresAt: number
  everConnected?: boolean
}

export interface AirPaneJoinOptions {
  clientId?: string
  previousToken?: string
}

export interface AirPaneRestoreOptions {
  maxAttempts?: number
  handshakeTimeoutMs?: number
  silentFallback?: boolean
}

export interface AirPaneSendTaskInput {
  id: string
  fileKey: string
  file: File
  relativePath?: string
  targetToolId?: string
  fromScanner?: boolean
}

export type AirPaneSendOutcome =
  | 'completed'
  | 'paused'
  | 'interrupted'
  | 'declined'
  | 'cancelled'
  | 'failed'

export interface AirPaneCallbacks {
  onStateChange: (state: AirPaneConnectionState, detail?: string) => void
  onRoomReady: (roomId: string, expiresAt: number) => void
  onPeerInfo: (peer: AirPanePeerInfo) => void
  onSasCode: (sas: string) => void
  onNetworkPath?: (path: AirPaneNetworkPath) => void
  onTextReceived: (item: AirPaneReceivedText) => void
  onFileProgress: (progress: AirPaneTransferProgress) => void
  onFileReceived: (item: AirPaneReceivedFile) => void
  shouldAutoAcceptFile?: (offer: AirPaneIncomingOffer) => boolean
  onIncomingFileOffer?: (offer: AirPaneIncomingOffer) => void
  onIncomingOfferResolved?: (id: string) => void
  getDirectSaveDirectory?: () => FileSystemDirectoryHandle | null
  onRemoteCommand: (action: AirPaneRemoteCommand) => void
  onSignatureEvent?: (event: AirPaneSignatureEvent) => void
  onBarcodeScan?: (scan: AirPaneBarcodeScan) => void
  onPairRemember?: (pairKey: string) => void
  onSessionChange?: (session: AirPanePersistedSession | null) => void
  onPartialsChanged?: () => void
  onPeerDisconnected?: () => void
}

interface DirectDiskWriter {
  fileHandle: FileSystemFileHandle
  writable: FileSystemWritableFileStream
  finalName: string
  finalRelativePath: string
}

interface IncomingFileState {
  id: string
  fileKey: string
  meta: StoredPartialTransfer
  directWriter: DirectDiskWriter | null
  resumedFromBytes: number
  expectedIndex: number
  ackedIndex: number
  pendingBatch: Array<{ index: number; bytes: Uint8Array }>
  writeQueue: Promise<void>
  failedError: string | null
  cancelled: boolean
  paused: boolean
  lastProgressAt: number
  speedAnchorBytes: number
  speedAnchorAt: number
  speedBps: number
}

interface OutgoingControlState {
  id: string
  fileKey: string
  paused: boolean
  cancelled: boolean
  declined: boolean
  ackedIndex: number
  resumeTimer: ReturnType<typeof setTimeout> | null
  resumeResolver: ((nextChunkIndex: number | null | 'declined') => void) | null
  completeResolver: ((res: { ok: boolean; error?: string } | null) => void) | null
  ackWaiters: Set<() => void>
  onAwaitingAccept?: () => void
}

const RTC_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'stun:stun.cloudflare.com:3478',
      'stun:stun.miwifi.com:3478',
      'stun:stun.qq.com:3478',
      'stun:stun.l.google.com:19302',
    ],
  },
]

const POLL_INTERVAL_MS = 650
const HOST_RETRY_POLL_INTERVAL_MS = 1500
const OFFER_WAIT_TIMEOUT_MS = 12_000
const CONNECT_HANDSHAKE_TIMEOUT_MS = 22_000

function isPrivateOrLocalAddress(raw: string): boolean {
  const addr = raw.trim().toLowerCase()
  if (!addr) return true
  if (addr.endsWith('.local')) return true
  if (addr === '::1' || addr.startsWith('fe80:') || addr.startsWith('fc') || addr.startsWith('fd')) {
    return true
  }
  if (
    addr.startsWith('10.') ||
    addr.startsWith('127.') ||
    addr.startsWith('169.254.') ||
    addr.startsWith('192.168.')
  ) {
    return true
  }
  const m172 = /^172\.(\d+)\./.exec(addr)
  if (m172) {
    const second = Number(m172[1])
    if (second >= 16 && second <= 31) return true
  }
  return false
}
const DISCONNECT_GRACE_MS = 4000
const KEEPALIVE_INTERVAL_MS = 4 * 60 * 1000
const RECONNECT_HANDSHAKE_TIMEOUT_MS = 12_000
const DEFAULT_LIVE_RECONNECT_MAX_ATTEMPTS = 4
const SIGNAL_FETCH_TIMEOUT_MS = 10_000
const RESUME_HANDSHAKE_TIMEOUT_MS = 10_000
const COMPLETE_ACK_TIMEOUT_MS = 20_000
const ACK_STALL_TIMEOUT_MS = 14_000
const MAX_BUFFERED_AMOUNT = 512 * 1024
const LOW_BUFFERED_THRESHOLD = 128 * 1024
const SEND_READ_BATCH_CHUNKS = 16
const PROGRESS_THROTTLE_MS = 180

async function readJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T
  } catch {
    return null
  }
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function splitFilenameStemExt(name: string): { stem: string; ext: string } {
  const dotIdx = name.lastIndexOf('.')
  if (dotIdx <= 0) return { stem: name, ext: '' }
  return { stem: name.slice(0, dotIdx), ext: name.slice(dotIdx) }
}

async function openDirectDiskWriter(
  rootDir: FileSystemDirectoryHandle,
  relativePath: string,
  fallbackName: string,
): Promise<DirectDiskWriter | null> {
  try {
    const safeRel = sanitizeTransferRelativePath(relativePath, fallbackName)
    const segments = safeRel.split('/').filter(Boolean)
    const rawFileName = segments.pop() || fallbackName || 'file.bin'

    let currentDir = rootDir
    for (const dirSeg of segments) {
      const cleanSeg = dirSeg.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 120) || 'folder'
      currentDir = await currentDir.getDirectoryHandle(cleanSeg, { create: true })
    }

    const cleanBase = rawFileName.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 180) || 'file.bin'
    const { stem, ext } = splitFilenameStemExt(cleanBase)

    let chosenName = cleanBase
    for (let attempt = 0; attempt < 50; attempt++) {
      const candidate = attempt === 0 ? cleanBase : `${stem} (${attempt})${ext}`
      try {
        await currentDir.getFileHandle(candidate, { create: false })
        // File already exists; pick next numbered suffix like LocalSend
      } catch {
        chosenName = candidate
        break
      }
    }

    const fileHandle = await currentDir.getFileHandle(chosenName, { create: true })
    const writable = await fileHandle.createWritable()
    const finalRelativePath =
      segments.length > 0 ? `${segments.join('/')}/${chosenName}` : chosenName
    return { fileHandle, writable, finalName: chosenName, finalRelativePath }
  } catch {
    return null
  }
}

export class AirPaneSession {
  private callbacks: AirPaneCallbacks
  private localInfo: AirPanePeerInfo
  private roomId: string | null = null
  private token: string | null = null
  private role: 'host' | 'guest' | null = null
  private peerInfo: AirPanePeerInfo | null = null
  private expiresAt = 0
  private epoch = 1
  private transportGen = 0

  private pc: RTCPeerConnection | null = null
  private dc: RTCDataChannel | null = null
  private pollTimer: ReturnType<typeof setTimeout> | null = null
  private pollActive = false
  private pollSince = 0
  private pollIntervalMs = POLL_INTERVAL_MS
  private offerStarted = false
  private remoteDescSet = false
  private signalingPaused = false
  private everConnected = false
  private userDisconnected = false
  private reconnecting = false
  private reconnectAttempts = 0
  private maxReconnectAttempts: number | null = null
  private reconnectHandshakeTimeoutMs = RECONNECT_HANDSHAKE_TIMEOUT_MS
  private silentFailOnRestore = false
  private reconnectOpSeq = 0
  private reconnectAbort: AbortController | null = null
  private requestAbort: AbortController | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectTimeoutTimer: ReturnType<typeof setTimeout> | null = null
  private offerWaitTimer: ReturnType<typeof setTimeout> | null = null
  private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null
  private disconnectGraceTimer: ReturnType<typeof setTimeout> | null = null
  private pendingRemoteIce: RTCIceCandidateInit[] = []

  private peerResumable: boolean | null = null
  private incomingFiles = new Map<string, IncomingFileState>()
  private pendingIncomingOffers = new Map<
    string,
    Extract<AirPaneControlMessage, { type: 'file-start' }>
  >()
  private outgoingControls = new Map<string, OutgoingControlState>()
  private closed = false

  constructor(localInfo: AirPanePeerInfo, callbacks: AirPaneCallbacks) {
    this.localInfo = localInfo
    this.callbacks = callbacks
  }

  public get isConnected(): boolean {
    return this.dc?.readyState === 'open'
  }

  public get currentRoomId(): string | null {
    return this.roomId
  }

  public get canAutoReconnect(): boolean {
    return (
      !this.closed &&
      !this.userDisconnected &&
      this.everConnected &&
      Boolean(this.roomId && this.token && this.role) &&
      this.expiresAt > Date.now()
    )
  }

  private emitSessionSnapshot(): void {
    if (!this.callbacks.onSessionChange) return
    if (
      this.closed ||
      this.userDisconnected ||
      !this.roomId ||
      !this.token ||
      !this.role
    ) {
      this.callbacks.onSessionChange(null)
      return
    }
    // Persist guest token immediately after join so refreshes / tab re-opens can re-enter the same room.
    // For host, only persist once connected so normal page refreshes still open a fresh QR cleanly.
    if (this.role === 'host' && !this.everConnected) {
      return
    }
    this.callbacks.onSessionChange({
      roomId: this.roomId,
      token: this.token,
      role: this.role,
      peerInfo: this.peerInfo,
      expiresAt: this.expiresAt,
      everConnected: this.everConnected,
    })
  }

  private clearInitialHandshakeTimers(): void {
    if (this.offerWaitTimer !== null) {
      clearTimeout(this.offerWaitTimer)
      this.offerWaitTimer = null
    }
    if (this.connectTimeoutTimer !== null) {
      clearTimeout(this.connectTimeoutTimer)
      this.connectTimeoutTimer = null
    }
  }

  private armInitialGuestHandshakeTimers(): void {
    this.clearInitialHandshakeTimers()
    this.offerWaitTimer = setTimeout(() => {
      this.offerWaitTimer = null
      if (this.closed || this.isConnected || this.everConnected || this.remoteDescSet) return
      this.stopPolling()
      this.teardownTransport()
      this.clearInitialHandshakeTimers()
      this.callbacks.onStateChange('error', 'Host device did not respond')
    }, OFFER_WAIT_TIMEOUT_MS)

    this.connectTimeoutTimer = setTimeout(() => {
      this.connectTimeoutTimer = null
      if (this.closed || this.isConnected || this.everConnected) return
      this.stopPolling()
      this.teardownTransport()
      this.clearInitialHandshakeTimers()
      this.callbacks.onStateChange('error', 'P2P connection failed (network/NAT blocked)')
    }, CONNECT_HANDSHAKE_TIMEOUT_MS)
  }

  public async createHostRoom(): Promise<void> {
    this.closed = false
    this.userDisconnected = false
    this.signalingPaused = false
    this.everConnected = false
    this.pollIntervalMs = POLL_INTERVAL_MS
    this.maxReconnectAttempts = null
    this.silentFailOnRestore = false
    this.callbacks.onStateChange('creating')
    this.requestAbort?.abort()
    const controller = new AbortController()
    this.requestAbort = controller
    const timeoutId = setTimeout(() => controller.abort(), SIGNAL_FETCH_TIMEOUT_MS)
    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'create',
          deviceName: this.localInfo.name,
          platform: this.localInfo.platform,
        }),
      })
      if (this.closed || this.requestAbort !== controller) return
      const data = await readJsonSafe<{
        roomId?: string
        token?: string
        epoch?: number
        expiresAt?: number
        error?: string
      }>(res)
      if (this.closed || this.requestAbort !== controller) return
      if (!res.ok || !data?.roomId || !data?.token) {
        throw new Error(
          data?.error || (res.status >= 500 ? 'Signaling server unreachable' : 'Failed to create pairing room'),
        )
      }
      this.roomId = data.roomId
      this.token = data.token
      this.role = 'host'
      this.epoch = Math.max(1, Number(data.epoch ?? 1))
      this.expiresAt = data.expiresAt ?? Date.now() + 900_000
      this.callbacks.onRoomReady(data.roomId, this.expiresAt)
      this.callbacks.onStateChange('waiting-peer')
      this.startPolling()
    } catch (err) {
      if (this.closed || this.requestAbort !== controller) return
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Signaling server unreachable'
          : err instanceof Error
            ? err.message
            : String(err)
      this.callbacks.onStateChange('error', msg)
    } finally {
      clearTimeout(timeoutId)
      if (this.requestAbort === controller) {
        this.requestAbort = null
      }
    }
  }

  public async joinGuestRoom(
    rawRoomId: string,
    options?: AirPaneJoinOptions,
  ): Promise<void> {
    this.closed = false
    this.userDisconnected = false
    this.signalingPaused = false
    this.everConnected = false
    this.pollIntervalMs = POLL_INTERVAL_MS
    this.maxReconnectAttempts = null
    this.silentFailOnRestore = false
    const cleanId = rawRoomId.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (cleanId.length < 4) {
      this.callbacks.onStateChange('error', 'Invalid pairing code')
      return
    }
    this.callbacks.onStateChange('connecting')
    this.requestAbort?.abort()
    const controller = new AbortController()
    this.requestAbort = controller
    const timeoutId = setTimeout(() => controller.abort(), SIGNAL_FETCH_TIMEOUT_MS)
    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'join',
          roomId: cleanId,
          deviceName: this.localInfo.name,
          platform: this.localInfo.platform,
          clientId: options?.clientId,
          previousToken: options?.previousToken,
        }),
      })
      if (this.closed || this.requestAbort !== controller) return
      const data = await readJsonSafe<{
        roomId?: string
        token?: string
        epoch?: number
        peerInfo?: AirPanePeerInfo
        expiresAt?: number
        error?: string
      }>(res)
      if (this.closed || this.requestAbort !== controller) return
      if (!res.ok || !data?.roomId || !data?.token) {
        throw new Error(
          data?.error || (res.status >= 500 ? 'Signaling server unreachable' : 'Unable to join room'),
        )
      }
      this.roomId = data.roomId
      this.token = data.token
      this.role = 'guest'
      this.epoch = Math.max(1, Number(data.epoch ?? 1))
      this.expiresAt = data.expiresAt ?? Date.now() + 900_000
      this.emitSessionSnapshot()
      this.callbacks.onRoomReady(data.roomId, this.expiresAt)
      if (data.peerInfo) {
        this.peerInfo = data.peerInfo
        this.callbacks.onPeerInfo(data.peerInfo)
      }
      this.setupPeerConnection()
      this.startPolling()
      this.armInitialGuestHandshakeTimers()
    } catch (err) {
      if (this.closed || this.requestAbort !== controller) return
      this.clearInitialHandshakeTimers()
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Signaling server unreachable'
          : err instanceof Error
            ? err.message
            : String(err)
      this.callbacks.onStateChange('error', msg)
    } finally {
      clearTimeout(timeoutId)
      if (this.requestAbort === controller) {
        this.requestAbort = null
      }
    }
  }

  /**
   * Restore a previously paired room (e.g. after accidental page refresh or mobile wake)
   * and negotiate a fresh WebRTC tunnel without scanning a QR code again.
   */
  public async restoreSession(
    saved: AirPanePersistedSession,
    options?: AirPaneRestoreOptions,
  ): Promise<void> {
    this.closed = false
    this.userDisconnected = false
    this.roomId = saved.roomId
    this.token = saved.token
    this.role = saved.role
    this.peerInfo = saved.peerInfo
    this.expiresAt = saved.expiresAt
    this.everConnected = true
    this.epoch = 1
    this.pollIntervalMs = POLL_INTERVAL_MS
    this.maxReconnectAttempts = options?.maxAttempts ?? null
    this.reconnectHandshakeTimeoutMs =
      options?.handshakeTimeoutMs ?? RECONNECT_HANDSHAKE_TIMEOUT_MS
    this.silentFailOnRestore = Boolean(options?.silentFallback)

    this.callbacks.onRoomReady(saved.roomId, saved.expiresAt)
    if (saved.peerInfo) {
      this.callbacks.onPeerInfo(saved.peerInfo)
    }
    this.callbacks.onStateChange('reconnecting')
    await this.performReconnectAttempt()
  }

  /**
   * Called when tab returns to foreground (`visibilitychange`) or network comes back (`online`),
   * or when user clicks "Retry Now" during reconnect.
   */
  public nudgeReconnect(): void {
    if (this.closed || this.userDisconnected || !this.everConnected) return
    if (this.isConnected) {
      const connState = this.pc?.connectionState
      const iceState = this.pc?.iceConnectionState
      if (
        connState === 'failed' ||
        connState === 'disconnected' ||
        iceState === 'failed' ||
        iceState === 'disconnected'
      ) {
        this.handleUnexpectedDrop()
        return
      }
      // Gently probe keepalive if tab woke up or network changed while socket looked open
      void this.sendKeepalive()
      return
    }
    if (!this.roomId || !this.token || !this.role) return
    if (this.expiresAt <= Date.now()) {
      this.finishUnrecoverableDisconnect()
      return
    }
    this.clearReconnectTimers()
    this.reconnectAttempts = 0
    void this.performReconnectAttempt()
  }

  private clearDisconnectGraceTimer(): void {
    if (this.disconnectGraceTimer !== null) {
      clearTimeout(this.disconnectGraceTimer)
      this.disconnectGraceTimer = null
    }
  }

  private clearReconnectTimers(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.reconnectTimeoutTimer !== null) {
      clearTimeout(this.reconnectTimeoutTimer)
      this.reconnectTimeoutTimer = null
    }
  }

  private stopKeepalive(): void {
    if (this.keepaliveTimer !== null) {
      clearInterval(this.keepaliveTimer)
      this.keepaliveTimer = null
    }
  }

  private startKeepalive(): void {
    this.stopKeepalive()
    this.keepaliveTimer = setInterval(() => {
      if (!this.closed && this.isConnected) {
        void this.sendKeepalive()
      }
    }, KEEPALIVE_INTERVAL_MS)
  }

  private teardownTransport(): void {
    this.transportGen++
    this.clearDisconnectGraceTimer()
    this.offerStarted = false
    this.remoteDescSet = false
    this.pendingRemoteIce = []
    this.peerResumable = null

    if (this.dc) {
      try {
        this.dc.onopen = null
        this.dc.onclose = null
        this.dc.onerror = null
        this.dc.onmessage = null
        this.dc.close()
      } catch {
        // ignore
      }
      this.dc = null
    }

    if (this.pc) {
      try {
        this.pc.onicecandidate = null
        this.pc.onconnectionstatechange = null
        this.pc.oniceconnectionstatechange = null
        this.pc.ondatachannel = null
        this.pc.close()
      } catch {
        // ignore
      }
      this.pc = null
    }
  }

  private abortInFlightTransfers(): void {
    for (const id of Array.from(this.pendingIncomingOffers.keys())) {
      this.pendingIncomingOffers.delete(id)
      this.callbacks.onIncomingOfferResolved?.(id)
    }

    for (const ctrl of this.outgoingControls.values()) {
      if (ctrl.resumeTimer !== null) {
        clearTimeout(ctrl.resumeTimer)
        ctrl.resumeTimer = null
      }
      if (ctrl.resumeResolver) {
        const resolve = ctrl.resumeResolver
        ctrl.resumeResolver = null
        resolve(null)
      }
      if (ctrl.completeResolver) {
        const resolve = ctrl.completeResolver
        ctrl.completeResolver = null
        resolve(null)
      }
      for (const wake of ctrl.ackWaiters) wake()
      ctrl.ackWaiters.clear()
    }

    for (const incoming of this.incomingFiles.values()) {
      if (incoming.cancelled || incoming.paused) continue
      if (incoming.directWriter) {
        const writer = incoming.directWriter
        incoming.directWriter = null
        void incoming.writeQueue
          .then(() => writer.writable.abort())
          .catch(() => {
            // ignore
          })
        this.emitIncomingProgress(incoming, 'interrupted')
        continue
      }
      // Flush any buffered incoming chunks to IndexedDB immediately so reconnect picks up right here
      void this.flushIncomingBatch(incoming, false).then(() => {
        if (this.incomingFiles.get(incoming.id) !== incoming) return
        this.emitIncomingProgress(incoming, 'interrupted')
        this.callbacks.onPartialsChanged?.()
      })
    }
  }

  private handleUnexpectedDrop(): void {
    if (this.closed || this.userDisconnected) return
    this.stopKeepalive()
    this.abortInFlightTransfers()

    if (this.canAutoReconnect) {
      if (this.maxReconnectAttempts === null) {
        this.maxReconnectAttempts = DEFAULT_LIVE_RECONNECT_MAX_ATTEMPTS
      }
      this.scheduleReconnect(600)
    } else {
      this.finishUnrecoverableDisconnect()
    }
  }

  private finishUnrecoverableDisconnect(): void {
    const returnIdle = this.silentFailOnRestore
    this.reconnecting = false
    this.silentFailOnRestore = false
    this.maxReconnectAttempts = null
    this.clearReconnectTimers()
    this.clearInitialHandshakeTimers()
    this.stopPolling()
    this.stopKeepalive()
    this.teardownTransport()
    this.abortInFlightTransfers()
    this.everConnected = false
    this.callbacks.onSessionChange?.(null)
    this.callbacks.onStateChange(returnIdle ? 'idle' : 'disconnected')
  }

  private scheduleReconnect(delayMs?: number): void {
    if (
      this.closed ||
      this.userDisconnected ||
      !this.canAutoReconnect ||
      (this.maxReconnectAttempts !== null &&
        this.reconnectAttempts >= this.maxReconnectAttempts)
    ) {
      this.finishUnrecoverableDisconnect()
      return
    }
    this.reconnecting = true
    this.callbacks.onStateChange('reconnecting')
    this.clearReconnectTimers()

    const backoff =
      delayMs ?? Math.min(5000, 1000 + this.reconnectAttempts * 1000)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      void this.performReconnectAttempt()
    }, backoff)
  }

  private async performReconnectAttempt(): Promise<void> {
    if (this.closed || this.userDisconnected || !this.roomId || !this.token || !this.role) {
      return
    }
    if (this.isConnected) {
      this.reconnecting = false
      return
    }
    if (this.expiresAt <= Date.now()) {
      this.finishUnrecoverableDisconnect()
      return
    }

    // While offline or screen-locked/backgrounded, pause burning attempts and wait for
    // online / visibilitychange wake (nudgeReconnect), re-checking periodically for expiry.
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false
    const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
    if (isOffline || isHidden) {
      this.reconnecting = true
      this.callbacks.onStateChange('reconnecting')
      this.clearReconnectTimers()
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null
        void this.performReconnectAttempt()
      }, isOffline ? 5000 : 8000)
      return
    }

    if (
      this.maxReconnectAttempts !== null &&
      this.reconnectAttempts >= this.maxReconnectAttempts
    ) {
      this.finishUnrecoverableDisconnect()
      return
    }

    const opSeq = ++this.reconnectOpSeq
    this.reconnectAbort?.abort()
    const controller = new AbortController()
    this.reconnectAbort = controller
    const fetchTimeoutId = setTimeout(() => controller.abort(), SIGNAL_FETCH_TIMEOUT_MS)

    this.reconnecting = true
    this.reconnectAttempts++
    this.callbacks.onStateChange('reconnecting')
    this.teardownTransport()
    this.stopPolling()
    this.signalingPaused = false
    this.pollIntervalMs = POLL_INTERVAL_MS

    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'reconnect',
          roomId: this.roomId,
          token: this.token,
          epoch: this.epoch,
        }),
      })
      if (this.closed || this.userDisconnected || this.reconnectOpSeq !== opSeq) return
      if (res.status === 404 || res.status === 403) {
        // Room expired or peer explicitly disconnected
        this.finishUnrecoverableDisconnect()
        return
      }
      const data = await readJsonSafe<{
        ok?: boolean
        epoch?: number
        peerJoined?: boolean
        peerInfo?: AirPanePeerInfo | null
        expiresAt?: number
      }>(res)
      if (this.closed || this.userDisconnected || this.reconnectOpSeq !== opSeq) return
      if (!res.ok || !data?.ok || typeof data.epoch !== 'number') {
        this.scheduleReconnect()
        return
      }

      this.epoch = data.epoch
      if (typeof data.expiresAt === 'number') {
        this.expiresAt = data.expiresAt
      }
      if (data.peerInfo) {
        this.peerInfo = data.peerInfo
        this.callbacks.onPeerInfo(data.peerInfo)
      }
      this.pollSince = 0
      this.emitSessionSnapshot()

      if (this.role === 'host' && data.peerJoined) {
        await this.startHostOfferForCurrentEpoch()
      } else {
        this.setupPeerConnection()
      }
      if (this.closed || this.userDisconnected || this.reconnectOpSeq !== opSeq) return
      this.startPolling()

      // If handshake does not complete within timeout (e.g. peer still locked), bump epoch and retry
      this.clearReconnectTimers()
      this.reconnectTimeoutTimer = setTimeout(() => {
        this.reconnectTimeoutTimer = null
        if (
          !this.closed &&
          !this.userDisconnected &&
          !this.isConnected &&
          this.reconnectOpSeq === opSeq
        ) {
          this.scheduleReconnect(1500)
        }
      }, this.reconnectHandshakeTimeoutMs)
    } catch {
      if (!this.closed && !this.userDisconnected && this.reconnectOpSeq === opSeq) {
        this.scheduleReconnect()
      }
    } finally {
      clearTimeout(fetchTimeoutId)
      if (this.reconnectAbort === controller) {
        this.reconnectAbort = null
      }
    }
  }

  private async startHostOfferForCurrentEpoch(): Promise<void> {
    if (this.closed || this.role !== 'host' || this.offerStarted) return
    this.offerStarted = true
    const expectedEpoch = this.epoch
    const pc = this.setupPeerConnection()
    const offer = await pc.createOffer()
    if (this.closed || this.epoch !== expectedEpoch) return
    await pc.setLocalDescription(offer)
    if (this.closed || this.epoch !== expectedEpoch) return
    const sent = await this.postSignal('offer', pc.localDescription?.toJSON() ?? offer)
    if (!sent && !this.closed && !this.isConnected && !this.reconnecting) {
      this.stopPolling()
      this.callbacks.onStateChange('error', 'Signaling server unreachable')
    }
  }

  private setupPeerConnection(): RTCPeerConnection {
    if (this.pc) return this.pc
    const gen = this.transportGen
    const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS })
    this.pc = pc

    pc.onicecandidate = (event) => {
      if (this.transportGen !== gen || this.closed || this.signalingPaused) return
      if (event.candidate) {
        void this.postSignal('ice', event.candidate.toJSON())
      }
    }

    pc.onconnectionstatechange = () => {
      if (this.transportGen !== gen || this.closed) return
      const st = pc.connectionState
      if (st === 'connected') {
        this.clearDisconnectGraceTimer()
      } else if (st === 'failed') {
        this.clearDisconnectGraceTimer()
        if (this.everConnected && !this.userDisconnected) {
          this.handleUnexpectedDrop()
        } else {
          this.handleInitialHandshakeFailure()
        }
      } else if (st === 'closed') {
        this.clearDisconnectGraceTimer()
        if (this.everConnected && !this.userDisconnected) {
          this.handleUnexpectedDrop()
        } else {
          this.callbacks.onStateChange('disconnected')
        }
      } else if (st === 'disconnected') {
        if (!this.isConnected) {
          this.handleUnexpectedDrop()
        } else if (this.disconnectGraceTimer === null) {
          // Give transient Wi-Fi / mobile dips a brief window to self-recover
          this.disconnectGraceTimer = setTimeout(() => {
            this.disconnectGraceTimer = null
            if (this.transportGen !== gen || this.closed) return
            if (this.pc?.connectionState === 'disconnected') {
              this.handleUnexpectedDrop()
            }
          }, DISCONNECT_GRACE_MS)
        }
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (this.transportGen !== gen || this.closed) return
      const iceState = pc.iceConnectionState
      if (iceState === 'connected' || iceState === 'completed') {
        this.clearDisconnectGraceTimer()
        void this.updateNetworkPath(gen)
      } else if (iceState === 'failed') {
        this.clearDisconnectGraceTimer()
        if (this.everConnected && !this.userDisconnected) {
          this.handleUnexpectedDrop()
        } else {
          this.handleInitialHandshakeFailure()
        }
      }
    }

    if (this.role === 'host') {
      const dc = pc.createDataChannel('airpane', { ordered: true })
      this.attachDataChannel(dc, gen)
    } else {
      pc.ondatachannel = (event) => {
        if (this.transportGen !== gen || this.closed) return
        this.attachDataChannel(event.channel, gen)
      }
    }

    return pc
  }

  private handleInitialHandshakeFailure(): void {
    this.clearInitialHandshakeTimers()
    if (this.role === 'host' && !this.closed && !this.userDisconnected) {
      // Keep the host room listening gently so if the mobile peer retries the same code,
      // the host immediately adopts the bumped epoch and renegotiates without needing a new QR.
      this.teardownTransport()
      this.pollIntervalMs = HOST_RETRY_POLL_INTERVAL_MS
      if (!this.pollActive) {
        this.startPolling()
      }
      this.callbacks.onStateChange('error', 'P2P connection failed (network/NAT blocked)')
      return
    }
    this.stopPolling()
    this.teardownTransport()
    this.callbacks.onStateChange('error', 'P2P connection failed (network/NAT blocked)')
  }

  private attachDataChannel(dc: RTCDataChannel, gen: number): void {
    this.dc = dc
    dc.binaryType = 'arraybuffer'
    dc.bufferedAmountLowThreshold = LOW_BUFFERED_THRESHOLD

    dc.onopen = () => {
      if (this.transportGen !== gen || this.closed) return
      this.clearDisconnectGraceTimer()
      this.clearReconnectTimers()
      this.clearInitialHandshakeTimers()
      this.stopPolling()
      this.signalingPaused = true
      this.everConnected = true
      this.reconnecting = false
      this.reconnectAttempts = 0
      this.maxReconnectAttempts = null
      this.reconnectHandshakeTimeoutMs = RECONNECT_HANDSHAKE_TIMEOUT_MS
      this.silentFailOnRestore = false
      this.pollIntervalMs = POLL_INTERVAL_MS
      this.startKeepalive()
      this.emitSessionSnapshot()
      this.callbacks.onStateChange('connected')
      this.sendControl({
        type: 'hello',
        name: this.localInfo.name,
        platform: this.localInfo.platform,
        protocolVersion: AIRPANE_PROTOCOL_VERSION,
        capabilities: { resumable: true },
      })
      void this.updateSasFingerprint()
      void this.updateNetworkPath(gen)
      void this.notifyPeerConnected()
    }

    dc.onclose = () => {
      if (this.transportGen !== gen || this.closed) return
      this.clearDisconnectGraceTimer()
      if (!this.userDisconnected) {
        this.handleUnexpectedDrop()
      }
    }

    dc.onerror = () => {
      if (this.transportGen !== gen || this.closed) return
      if (dc.readyState === 'closing' || dc.readyState === 'closed') {
        return
      }
      if (this.everConnected && !this.userDisconnected) {
        this.handleUnexpectedDrop()
      } else {
        this.callbacks.onStateChange('error', 'DataChannel interrupted')
      }
    }

    dc.onmessage = (event) => {
      if (this.transportGen !== gen || this.closed) return
      if (typeof event.data === 'string') {
        this.handleControlMessage(event.data)
      } else if (event.data instanceof ArrayBuffer) {
        this.handleBinaryChunk(event.data)
      } else if (event.data instanceof Blob) {
        void event.data.arrayBuffer().then((buf) => {
          if (this.transportGen === gen && !this.closed) {
            this.handleBinaryChunk(buf)
          }
        })
      }
    }
  }

  private async updateSasFingerprint(): Promise<void> {
    const sas = await computeSasCode(
      this.pc?.localDescription?.sdp,
      this.pc?.remoteDescription?.sdp,
    )
    if (sas) {
      this.callbacks.onSasCode(sas)
    }
  }

  private async updateNetworkPath(gen: number): Promise<void> {
    const pc = this.pc
    if (!pc || this.transportGen !== gen || this.closed) return
    try {
      const stats = await pc.getStats()
      if (this.transportGen !== gen || this.closed) return

      let selectedPairId: string | null = null
      const pairs: Array<{
        id: string
        state?: string
        nominated?: boolean
        localCandidateId?: string
        remoteCandidateId?: string
      }> = []
      const candidates = new Map<
        string,
        { candidateType?: string; address?: string; ip?: string }
      >()

      stats.forEach((report) => {
        const rec = report as Record<string, unknown>
        if (rec.type === 'transport' && typeof rec.selectedCandidatePairId === 'string') {
          selectedPairId = rec.selectedCandidatePairId
        } else if (rec.type === 'candidate-pair') {
          pairs.push({
            id: String(rec.id ?? ''),
            state: typeof rec.state === 'string' ? rec.state : undefined,
            nominated: Boolean(rec.nominated),
            localCandidateId:
              typeof rec.localCandidateId === 'string' ? rec.localCandidateId : undefined,
            remoteCandidateId:
              typeof rec.remoteCandidateId === 'string' ? rec.remoteCandidateId : undefined,
          })
        } else if (rec.type === 'local-candidate' || rec.type === 'remote-candidate') {
          candidates.set(String(rec.id ?? ''), {
            candidateType:
              typeof rec.candidateType === 'string' ? rec.candidateType : undefined,
            address: typeof rec.address === 'string' ? rec.address : undefined,
            ip: typeof rec.ip === 'string' ? rec.ip : undefined,
          })
        }
      })

      const activePair =
        (selectedPairId ? pairs.find((p) => p.id === selectedPairId) : undefined) ??
        pairs.find((p) => p.state === 'succeeded' && p.nominated) ??
        pairs.find((p) => p.state === 'succeeded')

      if (!activePair) return

      const local = activePair.localCandidateId
        ? candidates.get(activePair.localCandidateId)
        : undefined
      const remote = activePair.remoteCandidateId
        ? candidates.get(activePair.remoteCandidateId)
        : undefined

      const localType = local?.candidateType
      const remoteType = remote?.candidateType

      let detected: AirPaneNetworkPath = 'unknown'
      if (localType === 'relay' || remoteType === 'relay') {
        detected = 'relay'
      } else if (
        localType === 'srflx' ||
        localType === 'prflx' ||
        remoteType === 'srflx' ||
        remoteType === 'prflx'
      ) {
        detected = 'cross-network'
      } else if (localType === 'host' && remoteType === 'host') {
        const localAddr = local?.address || local?.ip || ''
        const remoteAddr = remote?.address || remote?.ip || ''
        const hasPublicAddr =
          (localAddr !== '' && !isPrivateOrLocalAddress(localAddr)) ||
          (remoteAddr !== '' && !isPrivateOrLocalAddress(remoteAddr))
        detected = hasPublicAddr ? 'cross-network' : 'lan'
      }

      if (detected !== 'unknown') {
        this.callbacks.onNetworkPath?.(detected)
      }
    } catch {
      // Ignore browsers that restrict WebRTC stats inspection
    }
  }

  private startPolling(): void {
    this.stopPolling()
    this.pollActive = true

    const scheduleNext = (delayMs: number) => {
      if (!this.pollActive || this.closed || this.isConnected) return
      this.pollTimer = setTimeout(() => {
        this.pollTimer = null
        void tick()
      }, delayMs)
    }

    const tick = async () => {
      if (!this.pollActive || this.closed || !this.roomId || !this.token) return
      try {
        const res = await fetch(
          `/api/airpane/signal?roomId=${encodeURIComponent(this.roomId)}&token=${encodeURIComponent(this.token)}&since=${this.pollSince}`,
          { cache: 'no-store' },
        )
        if (!this.pollActive || this.closed) return
        if (!res.ok) {
          if (res.status === 404) {
            this.stopPolling()
            if (this.reconnecting || this.everConnected) {
              this.finishUnrecoverableDisconnect()
            } else if (!this.isConnected && !this.remoteDescSet) {
              this.callbacks.onStateChange('error', 'Pairing room expired')
            }
            return
          }
          if (res.status === 403) {
            this.stopPolling()
            if (this.reconnecting) {
              this.finishUnrecoverableDisconnect()
            } else {
              this.callbacks.onStateChange('error', 'Unauthorized peer token')
            }
            return
          }
          return
        }
        const data = await readJsonSafe<{
          epoch?: number
          peerJoined?: boolean
          peerInfo?: AirPanePeerInfo | null
          messages?: Array<{ seq: number; epoch?: number; kind: string; payload: unknown }>
          nextSeq?: number
          expiresAt?: number
        }>(res)
        if (!data || !this.pollActive || this.closed) return

        if (typeof data.expiresAt === 'number') {
          this.expiresAt = data.expiresAt
        }
        if (data.peerInfo) {
          this.peerInfo = data.peerInfo
          this.callbacks.onPeerInfo(data.peerInfo)
        }

        // If the remote peer bumped the room epoch for reconnect, adopt the new epoch immediately
        if (typeof data.epoch === 'number' && data.epoch > this.epoch) {
          this.pollIntervalMs = POLL_INTERVAL_MS
          this.adoptRemoteEpoch(data.epoch)
          if (this.role === 'host' && data.peerJoined) {
            if (!this.reconnecting) {
              this.callbacks.onStateChange('connecting')
            }
            await this.startHostOfferForCurrentEpoch()
          }
        }

        // Host kicks off WebRTC offer as soon as guest joins
        if (this.role === 'host' && data.peerJoined && !this.offerStarted) {
          if (!this.reconnecting) {
            this.callbacks.onStateChange('connecting')
          }
          await this.startHostOfferForCurrentEpoch()
        }

        if (Array.isArray(data.messages) && data.messages.length > 0) {
          for (const msg of data.messages) {
            if (this.closed) return
            this.pollSince = Math.max(this.pollSince, msg.seq)
            if (typeof msg.epoch === 'number' && msg.epoch < this.epoch) continue
            await this.handleSignal(msg.kind, msg.payload, msg.epoch)
          }
          if (typeof data.nextSeq === 'number') {
            this.pollSince = Math.max(this.pollSince, data.nextSeq)
          }
        }
      } catch {
        // Transient network hiccup during poll; retry on next scheduled tick
      } finally {
        scheduleNext(this.pollIntervalMs)
      }
    }

    void tick()
  }

  private adoptRemoteEpoch(nextEpoch: number): void {
    this.epoch = nextEpoch
    this.pollSince = 0
    this.signalingPaused = false
    this.teardownTransport()
    if (this.role === 'guest') {
      this.setupPeerConnection()
    }
  }

  private stopPolling(): void {
    this.pollActive = false
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
  }

  private async postSignal(
    kind: 'offer' | 'answer' | 'ice' | 'bye',
    payload: unknown,
  ): Promise<boolean> {
    if (!this.roomId || !this.token || this.closed) return false
    const expectedEpoch = this.epoch
    const maxAttempts = kind === 'offer' || kind === 'answer' ? 3 : 2
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (this.closed || !this.roomId || !this.token || this.epoch !== expectedEpoch) {
        return false
      }
      try {
        const res = await fetch('/api/airpane/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'signal',
            roomId: this.roomId,
            token: this.token,
            epoch: expectedEpoch,
            kind,
            payload,
          }),
        })
        if (res.ok) {
          const data = await readJsonSafe<{ ok?: boolean; stale?: boolean; epoch?: number }>(res)
          if (data?.stale && typeof data.epoch === 'number' && data.epoch > this.epoch) {
            this.adoptRemoteEpoch(data.epoch)
            return false
          }
          return true
        }
        if (res.status === 404 || res.status === 403 || res.status === 400) {
          return false
        }
      } catch {
        // Transient network failure; retry below
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
      }
    }
    return false
  }

  private async handleSignal(kind: string, payload: unknown, msgEpoch?: number): Promise<void> {
    if (this.closed) return
    if (kind === 'bye') {
      this.userDisconnected = true
      this.finishUnrecoverableDisconnect()
      this.callbacks.onPeerDisconnected?.()
      return
    }
    if (kind === 'reconnect') {
      const targetEpoch =
        typeof msgEpoch === 'number'
          ? msgEpoch
          : typeof (payload as { epoch?: unknown } | null)?.epoch === 'number'
            ? Number((payload as { epoch: number }).epoch)
            : this.epoch
      if (targetEpoch > this.epoch) {
        this.adoptRemoteEpoch(targetEpoch)
      }
      if (this.role === 'host' && !this.offerStarted) {
        await this.startHostOfferForCurrentEpoch()
      }
      return
    }

    const expectedEpoch = this.epoch
    const pc = this.setupPeerConnection()
    if (kind === 'offer' && this.role === 'guest') {
      if (this.remoteDescSet) return
      if (this.offerWaitTimer !== null) {
        clearTimeout(this.offerWaitTimer)
        this.offerWaitTimer = null
      }
      const offer = payload as RTCSessionDescriptionInit
      await pc.setRemoteDescription(new RTCSessionDescription(offer))
      if (this.closed || this.epoch !== expectedEpoch) return
      this.remoteDescSet = true
      await this.flushPendingIce()
      if (this.closed || this.epoch !== expectedEpoch) return
      const answer = await pc.createAnswer()
      if (this.closed || this.epoch !== expectedEpoch) return
      await pc.setLocalDescription(answer)
      if (this.closed || this.epoch !== expectedEpoch) return
      const sent = await this.postSignal('answer', pc.localDescription?.toJSON() ?? answer)
      if (!sent && !this.closed && !this.isConnected && !this.reconnecting) {
        this.stopPolling()
        this.callbacks.onStateChange('error', 'Signaling server unreachable')
      }
    } else if (kind === 'answer' && this.role === 'host') {
      if (this.remoteDescSet) return
      const answer = payload as RTCSessionDescriptionInit
      await pc.setRemoteDescription(new RTCSessionDescription(answer))
      if (this.closed || this.epoch !== expectedEpoch) return
      this.remoteDescSet = true
      await this.flushPendingIce()
    } else if (kind === 'ice' && payload) {
      const candidate = payload as RTCIceCandidateInit
      if (this.remoteDescSet) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
        } catch {
          // Ignore duplicate or late ICE candidates
        }
      } else {
        this.pendingRemoteIce.push(candidate)
      }
    }
  }

  private async flushPendingIce(): Promise<void> {
    if (!this.pc || this.pendingRemoteIce.length === 0) return
    const queued = this.pendingRemoteIce.splice(0, this.pendingRemoteIce.length)
    for (const c of queued) {
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(c))
      } catch {
        // Ignore stale candidate
      }
    }
  }

  private sendControl(message: AirPaneControlMessage): boolean {
    if (!this.dc || this.dc.readyState !== 'open') return false
    try {
      this.dc.send(JSON.stringify(message))
      return true
    } catch {
      return false
    }
  }

  private emitIncomingProgress(
    incoming: IncomingFileState,
    status: AirPaneTransferStatus,
    error?: string,
  ): void {
    const done = status === 'completed'
    const transferred = done
      ? incoming.meta.size
      : Math.min(incoming.meta.size, incoming.meta.receivedBytes)
    this.callbacks.onFileProgress({
      id: incoming.id,
      fileKey: incoming.fileKey,
      direction: 'receive',
      name: incoming.meta.name,
      relativePath: incoming.meta.relativePath,
      mime: incoming.meta.mime,
      size: incoming.meta.size,
      transferredBytes: transferred,
      done,
      status,
      resumedFromBytes: incoming.resumedFromBytes > 0 ? incoming.resumedFromBytes : undefined,
      speedBps: status === 'transferring' ? incoming.speedBps : undefined,
      error,
      targetToolId: incoming.meta.targetToolId,
      fromScanner: incoming.meta.fromScanner,
      savedToDisk: Boolean(incoming.directWriter),
    })
  }

  private flushIncomingBatch(incoming: IncomingFileState, sendAck: boolean): Promise<void> {
    if (incoming.pendingBatch.length === 0) {
      return incoming.writeQueue.then(() => {
        if (sendAck && !incoming.cancelled && !incoming.failedError) {
          incoming.ackedIndex = incoming.meta.nextChunkIndex
          this.sendControl({
            type: 'file-ack',
            id: incoming.id,
            ackedChunkIndex: incoming.ackedIndex,
          })
        }
      })
    }

    const batch = incoming.pendingBatch.splice(0, incoming.pendingBatch.length)
    const nextChunkIndex = incoming.expectedIndex
    const receivedBytes = incoming.meta.receivedBytes
    const now = Date.now()
    const snapshot: StoredPartialTransfer = {
      ...incoming.meta,
      nextChunkIndex,
      receivedBytes,
      updatedAt: now,
      expiresAt: now + PARTIAL_TTL_MS,
    }
    incoming.meta = snapshot

    incoming.writeQueue = incoming.writeQueue.then(async () => {
      if (incoming.cancelled || incoming.failedError) return
      try {
        if (incoming.directWriter) {
          for (const item of batch) {
            const exactSlice =
              item.bytes.byteOffset === 0 && item.bytes.byteLength === item.bytes.buffer.byteLength
                ? (item.bytes.buffer as ArrayBuffer)
                : item.bytes.slice().buffer
            await incoming.directWriter.writable.write(exactSlice)
          }
        } else {
          await appendChunkBatch(snapshot, batch)
        }
        incoming.ackedIndex = snapshot.nextChunkIndex
        if (sendAck && !incoming.cancelled) {
          this.sendControl({
            type: 'file-ack',
            id: incoming.id,
            ackedChunkIndex: incoming.ackedIndex,
          })
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'storage-write-failed'
        incoming.failedError = msg
        if (incoming.directWriter) {
          const writer = incoming.directWriter
          incoming.directWriter = null
          try {
            await writer.writable.abort()
          } catch {
            // ignore
          }
        }
        this.emitIncomingProgress(incoming, 'failed', msg)
        this.sendControl({
          type: 'file-complete',
          id: incoming.id,
          ok: false,
          error: msg,
        })
      }
    })

    return incoming.writeQueue
  }

  public acceptIncomingOffer(id: string): void {
    const msg = this.pendingIncomingOffers.get(id)
    if (!msg) return
    this.pendingIncomingOffers.delete(id)
    this.callbacks.onIncomingOfferResolved?.(id)
    void this.startAcceptedIncomingFile(msg)
  }

  public declineIncomingOffer(id: string): void {
    const msg = this.pendingIncomingOffers.get(id)
    if (!msg) return
    this.pendingIncomingOffers.delete(id)
    this.callbacks.onIncomingOfferResolved?.(id)
    this.sendControl({ type: 'file-reject', id, reason: 'declined' })
    this.callbacks.onFileProgress({
      id: msg.id,
      fileKey: msg.fileKey || `legacy-${msg.id}`,
      direction: 'receive',
      name: msg.name,
      relativePath: msg.relativePath,
      mime: msg.mime || 'application/octet-stream',
      size: msg.size,
      transferredBytes: 0,
      done: false,
      status: 'declined',
      targetToolId: msg.targetToolId,
      fromScanner: msg.fromScanner,
    })
  }

  private async handleIncomingFileStart(
    msg: Extract<AirPaneControlMessage, { type: 'file-start' }>,
  ): Promise<void> {
    const fileKey = msg.fileKey || `legacy-${msg.id}`
    const safeRelPath = sanitizeTransferRelativePath(msg.relativePath, msg.name)
    const offer: AirPaneIncomingOffer = {
      id: msg.id,
      fileKey,
      name: msg.name,
      relativePath: safeRelPath !== msg.name ? safeRelPath : undefined,
      mime: msg.mime || 'application/octet-stream',
      size: msg.size,
      targetToolId: msg.targetToolId,
      fromScanner: msg.fromScanner,
      receivedAt: Date.now(),
    }

    const autoAccept = this.callbacks.shouldAutoAcceptFile
      ? this.callbacks.shouldAutoAcceptFile(offer)
      : true

    if (!autoAccept) {
      this.pendingIncomingOffers.set(msg.id, msg)
      this.sendControl({ type: 'file-pending', id: msg.id })
      this.callbacks.onFileProgress({
        id: offer.id,
        fileKey: offer.fileKey,
        direction: 'receive',
        name: offer.name,
        relativePath: offer.relativePath,
        mime: offer.mime,
        size: offer.size,
        transferredBytes: 0,
        done: false,
        status: 'awaiting-accept',
        targetToolId: offer.targetToolId,
        fromScanner: offer.fromScanner,
      })
      this.callbacks.onIncomingFileOffer?.(offer)
      return
    }

    await this.startAcceptedIncomingFile(msg)
  }

  private async startAcceptedIncomingFile(
    msg: Extract<AirPaneControlMessage, { type: 'file-start' }>,
  ): Promise<void> {
    if (this.closed || !this.isConnected) return
    const chunkSize = msg.chunkSize && msg.chunkSize > 0 ? msg.chunkSize : AIRPANE_CHUNK_BYTES
    const fileKey = msg.fileKey || `legacy-${msg.id}`
    const mime = msg.mime || 'application/octet-stream'
    const safeRelPath = sanitizeTransferRelativePath(msg.relativePath, msg.name)
    const relativePath = safeRelPath !== msg.name ? safeRelPath : undefined
    const now = Date.now()

    // Try direct-to-disk streaming via File System Access API when user selected a Save Folder
    let directWriter: DirectDiskWriter | null = null
    const saveDir = this.callbacks.getDirectSaveDirectory?.() ?? null
    if (saveDir) {
      directWriter = await openDirectDiskWriter(saveDir, safeRelPath, msg.name)
    }

    // Check IndexedDB / memory cache for matching unfinished partial transfer (when not streaming direct to disk)
    let existing: StoredPartialTransfer | null = null
    if (!directWriter && msg.fileKey) {
      existing = await getPartial(fileKey)
      if (
        existing &&
        (existing.size !== msg.size ||
          existing.chunkSize !== chunkSize ||
          existing.totalChunks !== msg.totalChunks)
      ) {
        await deletePartial(fileKey)
        existing = null
      }
    }

    const nextChunkIndex = existing ? Math.min(existing.nextChunkIndex, msg.totalChunks) : 0
    const receivedBytes = existing
      ? Math.min(msg.size, existing.receivedBytes)
      : 0

    const meta: StoredPartialTransfer = {
      fileKey,
      name: directWriter ? directWriter.finalName : msg.name,
      relativePath: directWriter ? directWriter.finalRelativePath : relativePath,
      mime,
      size: msg.size,
      chunkSize,
      totalChunks: msg.totalChunks,
      nextChunkIndex,
      receivedBytes,
      targetToolId: msg.targetToolId,
      fromScanner: msg.fromScanner,
      updatedAt: now,
      expiresAt: now + PARTIAL_TTL_MS,
    }

    if (!directWriter) {
      try {
        await initOrUpdatePartial(meta)
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'storage-full'
        this.sendControl({
          type: 'file-complete',
          id: msg.id,
          ok: false,
          error: errMsg,
        })
        return
      }
    }

    // Remove any stale in-memory handle for the same fileKey (e.g. reconnect with new transfer id)
    for (const [oldId, oldState] of this.incomingFiles.entries()) {
      if (oldState.fileKey === fileKey && oldId !== msg.id) {
        this.incomingFiles.delete(oldId)
      }
    }

    const incoming: IncomingFileState = {
      id: msg.id,
      fileKey,
      meta,
      directWriter,
      resumedFromBytes: receivedBytes,
      expectedIndex: nextChunkIndex,
      ackedIndex: nextChunkIndex,
      pendingBatch: [],
      writeQueue: Promise.resolve(),
      failedError: null,
      cancelled: false,
      paused: false,
      lastProgressAt: now,
      speedAnchorBytes: receivedBytes,
      speedAnchorAt: now,
      speedBps: 0,
    }

    this.incomingFiles.set(msg.id, incoming)
    this.emitIncomingProgress(incoming, 'transferring')
    if (!directWriter) {
      this.callbacks.onPartialsChanged?.()
    }

    // Tell sender exactly which chunk index to start/resume from
    this.sendControl({
      type: 'file-resume',
      id: msg.id,
      fileKey,
      nextChunkIndex,
    })
  }

  private async handleIncomingFileEnd(id: string): Promise<void> {
    const incoming = this.incomingFiles.get(id)
    if (!incoming || incoming.cancelled) return

    await this.flushIncomingBatch(incoming, true)
    if (incoming.cancelled || incoming.failedError) {
      this.incomingFiles.delete(id)
      return
    }

    if (incoming.meta.nextChunkIndex < incoming.meta.totalChunks) {
      // Missing chunks (unexpected premature file-end); keep partial intact so sender can resume
      if (incoming.directWriter) {
        const writer = incoming.directWriter
        incoming.directWriter = null
        try {
          await writer.writable.abort()
        } catch {
          // ignore
        }
      }
      this.emitIncomingProgress(incoming, 'interrupted')
      this.sendControl({
        type: 'file-complete',
        id,
        ok: false,
        error: 'incomplete-chunks',
      })
      return
    }

    try {
      let file: File | null = null
      const savedToDisk = Boolean(incoming.directWriter)

      if (incoming.directWriter) {
        const writer = incoming.directWriter
        await writer.writable.close()
        // Chromium returns a lazy disk-backed File reference without loading bytes into RAM
        file = await writer.fileHandle.getFile()
      } else {
        file = await assemblePartialFile(incoming.meta)
        await deletePartial(incoming.fileKey)
      }

      if (!file) {
        this.incomingFiles.delete(id)
        this.emitIncomingProgress(incoming, 'failed', 'assemble-failed')
        this.sendControl({
          type: 'file-complete',
          id,
          ok: false,
          error: 'assemble-failed',
        })
        this.callbacks.onPartialsChanged?.()
        return
      }

      this.incomingFiles.delete(id)
      this.emitIncomingProgress(incoming, 'completed')
      this.sendControl({
        type: 'file-complete',
        id,
        ok: true,
      })
      if (!savedToDisk) {
        this.callbacks.onPartialsChanged?.()
      }
      this.callbacks.onFileReceived({
        id: incoming.id,
        file,
        relativePath: incoming.meta.relativePath,
        targetToolId: incoming.meta.targetToolId,
        fromScanner: incoming.meta.fromScanner,
        savedToDisk,
        receivedAt: Date.now(),
      })
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'assemble-failed'
      this.emitIncomingProgress(incoming, 'failed', errMsg)
      this.sendControl({
        type: 'file-complete',
        id,
        ok: false,
        error: errMsg,
      })
    }
  }

  private handleControlMessage(raw: string): void {
    let msg: AirPaneControlMessage
    try {
      msg = JSON.parse(raw) as AirPaneControlMessage
    } catch {
      return
    }

    if (msg.type === 'hello') {
      this.peerInfo = { name: msg.name, platform: msg.platform }
      this.peerResumable =
        Boolean(msg.capabilities?.resumable) || (msg.protocolVersion ?? 1) >= 2
      this.emitSessionSnapshot()
      this.callbacks.onPeerInfo(this.peerInfo)
    } else if (msg.type === 'bye') {
      this.userDisconnected = true
      this.finishUnrecoverableDisconnect()
      this.callbacks.onPeerDisconnected?.()
    } else if (msg.type === 'text') {
      this.callbacks.onTextReceived({
        id: msg.id,
        text: msg.text,
        intent: msg.intent,
        receivedAt: Date.now(),
      })
    } else if (msg.type === 'file-start') {
      void this.handleIncomingFileStart(msg)
    } else if (msg.type === 'file-pending') {
      const ctrl = this.outgoingControls.get(msg.id)
      if (ctrl) {
        if (ctrl.resumeTimer !== null) {
          clearTimeout(ctrl.resumeTimer)
          ctrl.resumeTimer = null
        }
        ctrl.onAwaitingAccept?.()
      }
    } else if (msg.type === 'file-reject') {
      const ctrl = this.outgoingControls.get(msg.id)
      if (ctrl) {
        ctrl.declined = true
        if (ctrl.resumeTimer !== null) {
          clearTimeout(ctrl.resumeTimer)
          ctrl.resumeTimer = null
        }
        if (ctrl.resumeResolver) {
          const resolve = ctrl.resumeResolver
          ctrl.resumeResolver = null
          resolve('declined')
        }
      }
    } else if (msg.type === 'file-resume') {
      const ctrl = this.outgoingControls.get(msg.id)
      if (ctrl?.resumeResolver) {
        if (ctrl.resumeTimer !== null) {
          clearTimeout(ctrl.resumeTimer)
          ctrl.resumeTimer = null
        }
        const resolve = ctrl.resumeResolver
        ctrl.resumeResolver = null
        resolve(msg.nextChunkIndex)
      }
    } else if (msg.type === 'file-ack') {
      const ctrl = this.outgoingControls.get(msg.id)
      if (ctrl) {
        ctrl.ackedIndex = Math.max(ctrl.ackedIndex, msg.ackedChunkIndex)
        for (const wake of ctrl.ackWaiters) wake()
        ctrl.ackWaiters.clear()
      }
    } else if (msg.type === 'file-pause') {
      // Peer paused either an incoming or outgoing transfer
      const outCtrl = this.outgoingControls.get(msg.id)
      if (outCtrl) {
        outCtrl.paused = true
        for (const wake of outCtrl.ackWaiters) wake()
        outCtrl.ackWaiters.clear()
      }
      const incoming = this.incomingFiles.get(msg.id)
      if (incoming && !incoming.cancelled) {
        incoming.paused = true
        void this.flushIncomingBatch(incoming, true).then(() => {
          this.emitIncomingProgress(incoming, 'paused')
          this.callbacks.onPartialsChanged?.()
        })
      }
    } else if (msg.type === 'file-cancel') {
      const outCtrl = this.outgoingControls.get(msg.id)
      if (outCtrl) {
        outCtrl.cancelled = true
        if (outCtrl.resumeResolver) {
          const resolve = outCtrl.resumeResolver
          outCtrl.resumeResolver = null
          resolve(null)
        }
        if (outCtrl.completeResolver) {
          const resolve = outCtrl.completeResolver
          outCtrl.completeResolver = null
          resolve(null)
        }
        for (const wake of outCtrl.ackWaiters) wake()
        outCtrl.ackWaiters.clear()
      }
      const pendingOffer = this.pendingIncomingOffers.get(msg.id)
      if (pendingOffer) {
        this.pendingIncomingOffers.delete(msg.id)
        this.callbacks.onIncomingOfferResolved?.(msg.id)
        this.callbacks.onFileProgress({
          id: pendingOffer.id,
          fileKey: pendingOffer.fileKey || `legacy-${pendingOffer.id}`,
          direction: 'receive',
          name: pendingOffer.name,
          relativePath: pendingOffer.relativePath,
          mime: pendingOffer.mime || 'application/octet-stream',
          size: pendingOffer.size,
          transferredBytes: 0,
          done: false,
          status: 'cancelled',
        })
      }
      const incoming = this.incomingFiles.get(msg.id)
      if (incoming) {
        incoming.cancelled = true
        this.incomingFiles.delete(msg.id)
        if (incoming.directWriter) {
          const writer = incoming.directWriter
          incoming.directWriter = null
          void incoming.writeQueue.then(() => writer.writable.abort()).catch(() => {})
        } else {
          void deletePartial(incoming.fileKey).then(() => {
            this.callbacks.onPartialsChanged?.()
          })
        }
        this.emitIncomingProgress(incoming, 'cancelled')
      }
    } else if (msg.type === 'file-end') {
      void this.handleIncomingFileEnd(msg.id)
    } else if (msg.type === 'file-complete') {
      const ctrl = this.outgoingControls.get(msg.id)
      if (ctrl?.completeResolver) {
        const resolve = ctrl.completeResolver
        ctrl.completeResolver = null
        resolve({ ok: msg.ok, error: msg.error })
      }
    } else if (msg.type === 'remote-command') {
      this.callbacks.onRemoteCommand(msg.action)
    } else if (msg.type === 'signature-event') {
      this.callbacks.onSignatureEvent?.(msg.event)
    } else if (msg.type === 'barcode-scan') {
      this.callbacks.onBarcodeScan?.(msg.scan)
    } else if (msg.type === 'pair-remember') {
      if (typeof msg.pairKey === 'string' && msg.pairKey.trim().length >= 16) {
        this.callbacks.onPairRemember?.(msg.pairKey.trim().slice(0, 64))
      }
    }
  }

  private handleBinaryChunk(buffer: ArrayBuffer): void {
    const decoded = decodeBinaryChunk(buffer)
    if (!decoded) return
    const incoming = this.incomingFiles.get(decoded.header.id)
    if (!incoming || incoming.cancelled || incoming.failedError) return

    // Strictly ordered & idempotent: ignore duplicate chunks already persisted
    if (decoded.header.index !== incoming.expectedIndex) {
      return
    }

    const copy = new Uint8Array(decoded.bytes.byteLength)
    copy.set(decoded.bytes)

    incoming.expectedIndex++
    incoming.meta.receivedBytes = Math.min(
      incoming.meta.size,
      incoming.meta.receivedBytes + copy.byteLength,
    )
    incoming.pendingBatch.push({ index: decoded.header.index, bytes: copy })

    const now = Date.now()
    const elapsedMs = now - incoming.speedAnchorAt
    if (elapsedMs >= 500) {
      const deltaBytes = incoming.meta.receivedBytes - incoming.speedAnchorBytes
      incoming.speedBps = Math.max(0, Math.round((deltaBytes * 1000) / elapsedMs))
      incoming.speedAnchorBytes = incoming.meta.receivedBytes
      incoming.speedAnchorAt = now
    }

    if (now - incoming.lastProgressAt >= PROGRESS_THROTTLE_MS) {
      incoming.lastProgressAt = now
      this.emitIncomingProgress(incoming, 'transferring')
    }

    if (incoming.pendingBatch.length >= AIRPANE_ACK_BATCH_CHUNKS) {
      void this.flushIncomingBatch(incoming, true)
    }
  }

  private async waitForBufferDrain(): Promise<boolean> {
    const dc = this.dc
    if (!dc || dc.readyState !== 'open') return false
    if (dc.bufferedAmount <= MAX_BUFFERED_AMOUNT) return true
    return new Promise<boolean>((resolve) => {
      let settled = false
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        dc.removeEventListener('bufferedamountlow', onLow)
        dc.removeEventListener('close', onClose)
        resolve(ok)
      }
      const onLow = () => finish(dc.readyState === 'open')
      const onClose = () => finish(false)
      const timer = setTimeout(() => {
        finish(dc.readyState === 'open' && dc.bufferedAmount <= MAX_BUFFERED_AMOUNT * 2)
      }, ACK_STALL_TIMEOUT_MS)
      dc.addEventListener('bufferedamountlow', onLow)
      dc.addEventListener('close', onClose)
    })
  }

  private async waitForAckWindow(
    ctrl: OutgoingControlState,
    sentIndex: number,
  ): Promise<'ok' | 'paused' | 'cancelled' | 'stalled'> {
    while (sentIndex - ctrl.ackedIndex >= AIRPANE_MAX_INFLIGHT_CHUNKS) {
      if (ctrl.cancelled) return 'cancelled'
      if (ctrl.paused) return 'paused'
      if (!this.isConnected) return 'stalled'

      const advanced = await new Promise<boolean>((resolve) => {
        let settled = false
        const wake = () => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          ctrl.ackWaiters.delete(wake)
          resolve(true)
        }
        const timer = setTimeout(() => {
          if (settled) return
          settled = true
          ctrl.ackWaiters.delete(wake)
          resolve(false)
        }, ACK_STALL_TIMEOUT_MS)
        ctrl.ackWaiters.add(wake)
      })

      if (!advanced) return 'stalled'
    }
    return 'ok'
  }

  public pauseTransfer(id: string): void {
    const outCtrl = this.outgoingControls.get(id)
    if (outCtrl) {
      outCtrl.paused = true
      for (const wake of outCtrl.ackWaiters) wake()
      outCtrl.ackWaiters.clear()
      this.sendControl({ type: 'file-pause', id })
      return
    }
    const incoming = this.incomingFiles.get(id)
    if (incoming && !incoming.cancelled) {
      incoming.paused = true
      this.sendControl({ type: 'file-pause', id })
      void this.flushIncomingBatch(incoming, true).then(() => {
        this.emitIncomingProgress(incoming, 'paused')
        this.callbacks.onPartialsChanged?.()
      })
    }
  }

  public cancelTransfer(id: string): void {
    const outCtrl = this.outgoingControls.get(id)
    if (outCtrl) {
      outCtrl.cancelled = true
      if (outCtrl.resumeTimer !== null) {
        clearTimeout(outCtrl.resumeTimer)
        outCtrl.resumeTimer = null
      }
      if (outCtrl.resumeResolver) {
        const resolve = outCtrl.resumeResolver
        outCtrl.resumeResolver = null
        resolve(null)
      }
      if (outCtrl.completeResolver) {
        const resolve = outCtrl.completeResolver
        outCtrl.completeResolver = null
        resolve(null)
      }
      for (const wake of outCtrl.ackWaiters) wake()
      outCtrl.ackWaiters.clear()
      this.sendControl({ type: 'file-cancel', id })
      return
    }

    if (this.pendingIncomingOffers.has(id)) {
      this.declineIncomingOffer(id)
      return
    }

    const incoming = this.incomingFiles.get(id)
    if (incoming) {
      incoming.cancelled = true
      this.incomingFiles.delete(id)
      this.sendControl({ type: 'file-cancel', id })
      if (incoming.directWriter) {
        const writer = incoming.directWriter
        incoming.directWriter = null
        void incoming.writeQueue.then(() => writer.writable.abort()).catch(() => {})
      } else {
        void deletePartial(incoming.fileKey).then(() => {
          this.callbacks.onPartialsChanged?.()
        })
      }
      this.emitIncomingProgress(incoming, 'cancelled')
    }
  }

  public sendText(text: string, intent: AirPaneTextIntent = 'none'): boolean {
    if (!this.isConnected || !text.trim()) return false
    return this.sendControl({
      type: 'text',
      id: createId(),
      text,
      createdAt: Date.now(),
      intent,
    })
  }

  public sendRemoteCommand(action: AirPaneRemoteCommand): boolean {
    if (!this.isConnected) return false
    return this.sendControl({ type: 'remote-command', action })
  }

  public sendSignatureEvent(event: AirPaneSignatureEvent): boolean {
    if (!this.isConnected) return false
    return this.sendControl({ type: 'signature-event', event })
  }

  public sendBarcodeScan(scan: AirPaneBarcodeScan): boolean {
    if (!this.isConnected) return false
    return this.sendControl({ type: 'barcode-scan', scan })
  }

  public sendPairRemember(pairKey: string): boolean {
    if (!this.isConnected || pairKey.trim().length < 16) return false
    return this.sendControl({ type: 'pair-remember', pairKey: pairKey.trim().slice(0, 64) })
  }

  /**
   * Stream a single file over the active DataChannel with automatic resume negotiation,
   * chunked reading (no whole-file RAM spike), ACK flow control, and pause/cancel support.
   */
  public async sendFileTask(task: AirPaneSendTaskInput): Promise<AirPaneSendOutcome> {
    if (!this.isConnected) return 'interrupted'

    const { id, file, targetToolId, fromScanner } = task
    const safeRelPath = sanitizeTransferRelativePath(task.relativePath, file.name)
    const relativePath = safeRelPath !== file.name ? safeRelPath : undefined
    const mime = file.type || 'application/octet-stream'
    const fileKey = task.fileKey || (await computeFileFingerprint(file, AIRPANE_CHUNK_BYTES))
    const totalChunks = file.size === 0 ? 0 : Math.ceil(file.size / AIRPANE_CHUNK_BYTES)

    const ctrl: OutgoingControlState = {
      id,
      fileKey,
      paused: false,
      cancelled: false,
      declined: false,
      ackedIndex: 0,
      resumeTimer: null,
      resumeResolver: null,
      completeResolver: null,
      ackWaiters: new Set(),
    }
    this.outgoingControls.set(id, ctrl)

    const emitSendProgress = (
      status: AirPaneTransferStatus,
      transferredBytes: number,
      resumedFromBytes?: number,
      speedBps?: number,
      error?: string,
    ) => {
      this.callbacks.onFileProgress({
        id,
        fileKey,
        direction: 'send',
        name: file.name,
        relativePath,
        mime,
        size: file.size,
        transferredBytes: Math.min(file.size, transferredBytes),
        done: status === 'completed',
        status,
        resumedFromBytes:
          resumedFromBytes && resumedFromBytes > 0 ? resumedFromBytes : undefined,
        speedBps: status === 'transferring' ? speedBps : undefined,
        error,
        targetToolId,
        fromScanner,
      })
    }

    ctrl.onAwaitingAccept = () => {
      emitSendProgress('awaiting-accept', 0)
    }

    try {
      emitSendProgress('negotiating', 0)

      // Prepare resume handshake waiter before sending file-start to avoid any race
      const resumePromise =
        this.peerResumable === false
          ? Promise.resolve<number | null | 'declined'>(0)
          : new Promise<number | null | 'declined'>((resolve) => {
              ctrl.resumeTimer = setTimeout(() => {
                ctrl.resumeTimer = null
                if (ctrl.resumeResolver) {
                  ctrl.resumeResolver = null
                  // Fallback to index 0 only if peer hello never confirmed v2; otherwise treat as stalled
                  resolve(this.peerResumable === true ? null : 0)
                }
              }, RESUME_HANDSHAKE_TIMEOUT_MS)
              ctrl.resumeResolver = (idx) => {
                if (ctrl.resumeTimer !== null) {
                  clearTimeout(ctrl.resumeTimer)
                  ctrl.resumeTimer = null
                }
                resolve(idx)
              }
            })

      const started = this.sendControl({
        type: 'file-start',
        id,
        fileKey,
        name: file.name,
        relativePath,
        mime,
        size: file.size,
        chunkSize: AIRPANE_CHUNK_BYTES,
        totalChunks,
        targetToolId,
        fromScanner,
      })
      if (!started) {
        emitSendProgress('interrupted', 0)
        return 'interrupted'
      }

      const startIndex = await resumePromise
      if (startIndex === 'declined' || ctrl.declined) {
        emitSendProgress('declined', 0)
        return 'declined'
      }
      if (ctrl.cancelled) {
        emitSendProgress('cancelled', 0)
        return 'cancelled'
      }
      if (ctrl.paused) {
        emitSendProgress('paused', 0)
        return 'paused'
      }
      if (startIndex === null || !this.isConnected) {
        emitSendProgress('interrupted', 0)
        return 'interrupted'
      }

      const safeStartIndex = Math.max(0, Math.min(totalChunks, startIndex))
      ctrl.ackedIndex = safeStartIndex
      const resumedFromBytes = Math.min(file.size, safeStartIndex * AIRPANE_CHUNK_BYTES)
      let lastSentBytes = resumedFromBytes
      let lastProgressAt = Date.now()
      let speedAnchorBytes = resumedFromBytes
      let speedAnchorAt = lastProgressAt
      let currentSpeedBps = 0

      emitSendProgress('transferring', resumedFromBytes, resumedFromBytes, 0)

      // Stream file in 16-chunk (~960 KB) slices instead of loading the entire file into memory
      for (
        let batchStart = safeStartIndex;
        batchStart < totalChunks;
        batchStart += SEND_READ_BATCH_CHUNKS
      ) {
        if (ctrl.cancelled) {
          emitSendProgress('cancelled', lastSentBytes, resumedFromBytes)
          return 'cancelled'
        }
        if (ctrl.paused) {
          const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
          emitSendProgress('paused', ackedBytes, resumedFromBytes)
          return 'paused'
        }
        if (!this.isConnected) {
          const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
          emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
          return 'interrupted'
        }

        const batchEnd = Math.min(totalChunks, batchStart + SEND_READ_BATCH_CHUNKS)
        const byteStart = batchStart * AIRPANE_CHUNK_BYTES
        const byteEnd = Math.min(file.size, batchEnd * AIRPANE_CHUNK_BYTES)
        const batchBuf = await file.slice(byteStart, byteEnd).arrayBuffer()

        for (let index = batchStart; index < batchEnd; index++) {
          if (ctrl.cancelled) {
            emitSendProgress('cancelled', lastSentBytes, resumedFromBytes)
            return 'cancelled'
          }
          if (ctrl.paused) {
            const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
            emitSendProgress('paused', ackedBytes, resumedFromBytes)
            return 'paused'
          }

          if (this.peerResumable !== false) {
            const win = await this.waitForAckWindow(ctrl, index)
            if (win === 'cancelled') {
              emitSendProgress('cancelled', lastSentBytes, resumedFromBytes)
              return 'cancelled'
            }
            if (win === 'paused') {
              const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
              emitSendProgress('paused', ackedBytes, resumedFromBytes)
              return 'paused'
            }
            if (win === 'stalled') {
              const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
              emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
              if (this.everConnected && !this.userDisconnected) {
                this.handleUnexpectedDrop()
              }
              return 'interrupted'
            }
          }

          const drained = await this.waitForBufferDrain()
          if (!drained || !this.dc || this.dc.readyState !== 'open') {
            const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
            emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
            return 'interrupted'
          }

          const localStart = (index - batchStart) * AIRPANE_CHUNK_BYTES
          const chunkLen = Math.min(AIRPANE_CHUNK_BYTES, batchBuf.byteLength - localStart)
          const slice = new Uint8Array(batchBuf, localStart, chunkLen)

          try {
            this.dc.send(encodeBinaryChunk({ id, index }, slice))
          } catch {
            const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
            emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
            return 'interrupted'
          }

          lastSentBytes = Math.min(file.size, (index + 1) * AIRPANE_CHUNK_BYTES)
          const now = Date.now()
          const speedElapsed = now - speedAnchorAt
          if (speedElapsed >= 500) {
            const delta = lastSentBytes - speedAnchorBytes
            currentSpeedBps = Math.max(0, Math.round((delta * 1000) / speedElapsed))
            speedAnchorBytes = lastSentBytes
            speedAnchorAt = now
          }

          if (now - lastProgressAt >= PROGRESS_THROTTLE_MS) {
            lastProgressAt = now
            emitSendProgress('transferring', lastSentBytes, resumedFromBytes, currentSpeedBps)
          }
        }
      }

      if (!this.isConnected) {
        const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
        emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
        return 'interrupted'
      }

      const completePromise =
        this.peerResumable === false
          ? Promise.resolve<{ ok: boolean; error?: string } | null>({ ok: true })
          : new Promise<{ ok: boolean; error?: string } | null>((resolve) => {
              const timer = setTimeout(() => {
                if (ctrl.completeResolver) {
                  ctrl.completeResolver = null
                  resolve(null)
                }
              }, COMPLETE_ACK_TIMEOUT_MS)
              ctrl.completeResolver = (res) => {
                clearTimeout(timer)
                resolve(res)
              }
            })

      if (!this.sendControl({ type: 'file-end', id })) {
        const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
        emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
        return 'interrupted'
      }

      const result = await completePromise
      if (ctrl.cancelled) {
        emitSendProgress('cancelled', lastSentBytes, resumedFromBytes)
        return 'cancelled'
      }
      if (!result) {
        const ackedBytes = Math.min(file.size, ctrl.ackedIndex * AIRPANE_CHUNK_BYTES)
        emitSendProgress('interrupted', ackedBytes, resumedFromBytes)
        return 'interrupted'
      }
      if (!result.ok) {
        emitSendProgress('failed', lastSentBytes, resumedFromBytes, undefined, result.error)
        return 'failed'
      }

      emitSendProgress('completed', file.size, resumedFromBytes)
      return 'completed'
    } finally {
      this.outgoingControls.delete(id)
    }
  }

  public async sendFiles(
    files: readonly File[],
    options?: { targetToolId?: string; fromScanner?: boolean },
  ): Promise<void> {
    for (const file of files) {
      if (!this.isConnected) break
      const fileKey = await computeFileFingerprint(file, AIRPANE_CHUNK_BYTES)
      await this.sendFileTask({
        id: createId(),
        fileKey,
        file,
        targetToolId: options?.targetToolId,
        fromScanner: options?.fromScanner,
      })
    }
  }

  private async notifyPeerConnected(): Promise<void> {
    if (!this.roomId || !this.token) return
    const roomId = this.roomId
    const token = this.token
    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'connected', roomId, token }),
        keepalive: true,
      })
      const data = await readJsonSafe<{ expiresAt?: number }>(res)
      if (typeof data?.expiresAt === 'number') {
        this.expiresAt = data.expiresAt
        this.emitSessionSnapshot()
      }
    } catch {
      // Ignore cleanup failures
    }
  }

  private async sendKeepalive(): Promise<void> {
    if (!this.roomId || !this.token || this.closed || this.userDisconnected) return
    const activeRoomId = this.roomId
    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'keepalive',
          roomId: activeRoomId,
          token: this.token,
        }),
      })
      if (this.closed || this.userDisconnected || this.roomId !== activeRoomId) return
      if (res.status === 404 || res.status === 403) {
        // Peer explicitly closed the room or it expired while our network was interrupted
        this.userDisconnected = true
        this.finishUnrecoverableDisconnect()
        this.callbacks.onPeerDisconnected?.()
        return
      }
      const data = await readJsonSafe<{ ok?: boolean; epoch?: number; expiresAt?: number }>(res)
      if (this.closed || this.userDisconnected || this.roomId !== activeRoomId) return
      if (typeof data?.expiresAt === 'number') {
        this.expiresAt = data.expiresAt
        this.emitSessionSnapshot()
      }
      if (
        typeof data?.epoch === 'number' &&
        data.epoch > this.epoch &&
        !this.closed &&
        !this.userDisconnected
      ) {
        this.handleUnexpectedDrop()
      }
    } catch {
      // Ignore transient keepalive hiccups
    }
  }

  private async notifyCloseRoom(): Promise<void> {
    if (!this.roomId || !this.token) return
    const roomId = this.roomId
    const token = this.token
    try {
      await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'close', roomId, token }),
        keepalive: true,
      })
    } catch {
      // Ignore cleanup failures
    }
  }

  /**
   * Explicit user-initiated disconnect: notifies peer, destroys server room,
   * clears persisted reconnect token, and shuts down WebRTC.
   */
  public disconnectByUser(): void {
    this.userDisconnected = true
    this.sendControl({ type: 'bye', reason: 'user-disconnect' })
    void this.notifyCloseRoom()
    this.callbacks.onSessionChange?.(null)
    this.close()
  }

  /**
   * Local transport shutdown (used on page reload / unmount).
   * Preserves the server room so the peer can auto-reconnect without re-scanning QR.
   */
  public close(): void {
    this.closed = true
    this.reconnecting = false
    this.reconnectOpSeq++
    this.reconnectAbort?.abort()
    this.reconnectAbort = null
    this.requestAbort?.abort()
    this.requestAbort = null
    this.clearReconnectTimers()
    this.clearInitialHandshakeTimers()
    this.stopKeepalive()
    this.stopPolling()
    this.abortInFlightTransfers()
    this.teardownTransport()
    this.incomingFiles.clear()
    this.pendingIncomingOffers.clear()
    this.outgoingControls.clear()
    this.roomId = null
    this.token = null
    this.role = null
    this.signalingPaused = false
  }
}
