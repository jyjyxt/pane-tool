import {
  AIRPANE_CHUNK_BYTES,
  computeSasCode,
  decodeBinaryChunk,
  encodeBinaryChunk,
  type AirPaneControlMessage,
  type AirPanePeerInfo,
  type AirPaneRemoteCommand,
  type AirPaneTextIntent,
} from './airpaneProtocol'

export type AirPaneConnectionState =
  | 'idle'
  | 'creating'
  | 'waiting-peer'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error'

export interface AirPaneTransferProgress {
  id: string
  direction: 'send' | 'receive'
  name: string
  mime: string
  size: number
  transferredBytes: number
  done: boolean
  targetToolId?: string
  fromScanner?: boolean
}

export interface AirPaneReceivedFile {
  id: string
  file: File
  targetToolId?: string
  fromScanner?: boolean
  receivedAt: number
}

export interface AirPaneReceivedText {
  id: string
  text: string
  intent?: AirPaneTextIntent
  receivedAt: number
}

export interface AirPaneCallbacks {
  onStateChange: (state: AirPaneConnectionState, detail?: string) => void
  onRoomReady: (roomId: string, expiresAt: number) => void
  onPeerInfo: (peer: AirPanePeerInfo) => void
  onSasCode: (sas: string) => void
  onTextReceived: (item: AirPaneReceivedText) => void
  onFileProgress: (progress: AirPaneTransferProgress) => void
  onFileReceived: (item: AirPaneReceivedFile) => void
  onRemoteCommand: (action: AirPaneRemoteCommand) => void
}

interface IncomingFileAssembly {
  id: string
  name: string
  mime: string
  size: number
  totalChunks: number
  receivedBytes: number
  chunks: Array<Uint8Array | undefined>
  targetToolId?: string
  fromScanner?: boolean
}

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: ['stun:stun.cloudflare.com:3478'] },
]

const POLL_INTERVAL_MS = 650
const MAX_BUFFERED_AMOUNT = 512 * 1024
const LOW_BUFFERED_THRESHOLD = 128 * 1024

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export class AirPaneSession {
  private callbacks: AirPaneCallbacks
  private localInfo: AirPanePeerInfo
  private roomId: string | null = null
  private token: string | null = null
  private role: 'host' | 'guest' | null = null
  private pc: RTCPeerConnection | null = null
  private dc: RTCDataChannel | null = null
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private pollSince = 0
  private offerStarted = false
  private remoteDescSet = false
  private pendingRemoteIce: RTCIceCandidateInit[] = []
  private incomingFiles = new Map<string, IncomingFileAssembly>()
  private closed = false

  constructor(localInfo: AirPanePeerInfo, callbacks: AirPaneCallbacks) {
    this.localInfo = localInfo
    this.callbacks = callbacks
  }

  public get isConnected(): boolean {
    return this.dc?.readyState === 'open'
  }

  public async createHostRoom(): Promise<void> {
    this.closed = false
    this.callbacks.onStateChange('creating')
    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          deviceName: this.localInfo.name,
          platform: this.localInfo.platform,
        }),
      })
      const data = (await res.json()) as {
        roomId?: string
        token?: string
        expiresAt?: number
        error?: string
      }
      if (!res.ok || !data.roomId || !data.token) {
        throw new Error(data.error || 'Failed to create pairing room')
      }
      this.roomId = data.roomId
      this.token = data.token
      this.role = 'host'
      this.callbacks.onRoomReady(data.roomId, data.expiresAt ?? Date.now() + 900_000)
      this.callbacks.onStateChange('waiting-peer')
      this.startPolling()
    } catch (err) {
      this.callbacks.onStateChange('error', err instanceof Error ? err.message : String(err))
    }
  }

  public async joinGuestRoom(rawRoomId: string): Promise<void> {
    this.closed = false
    const cleanId = rawRoomId.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (cleanId.length < 4) {
      this.callbacks.onStateChange('error', 'Invalid pairing code')
      return
    }
    this.callbacks.onStateChange('connecting')
    try {
      const res = await fetch('/api/airpane/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          roomId: cleanId,
          deviceName: this.localInfo.name,
          platform: this.localInfo.platform,
        }),
      })
      const data = (await res.json()) as {
        roomId?: string
        token?: string
        peerInfo?: AirPanePeerInfo
        expiresAt?: number
        error?: string
      }
      if (!res.ok || !data.roomId || !data.token) {
        throw new Error(data.error || 'Unable to join room')
      }
      this.roomId = data.roomId
      this.token = data.token
      this.role = 'guest'
      this.callbacks.onRoomReady(data.roomId, data.expiresAt ?? Date.now() + 900_000)
      if (data.peerInfo) {
        this.callbacks.onPeerInfo(data.peerInfo)
      }
      this.setupPeerConnection()
      this.startPolling()
    } catch (err) {
      this.callbacks.onStateChange('error', err instanceof Error ? err.message : String(err))
    }
  }

  private setupPeerConnection(): RTCPeerConnection {
    if (this.pc) return this.pc
    const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS })
    this.pc = pc

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void this.postSignal('ice', event.candidate.toJSON())
      }
    }

    pc.onconnectionstatechange = () => {
      if (this.closed) return
      const st = pc.connectionState
      if (st === 'failed') {
        this.callbacks.onStateChange('error', 'P2P connection failed (network/NAT blocked)')
      } else if (st === 'disconnected' || st === 'closed') {
        this.callbacks.onStateChange('disconnected')
      }
    }

    if (this.role === 'host') {
      const dc = pc.createDataChannel('airpane', { ordered: true })
      this.attachDataChannel(dc)
    } else {
      pc.ondatachannel = (event) => {
        this.attachDataChannel(event.channel)
      }
    }

    return pc
  }

  private attachDataChannel(dc: RTCDataChannel): void {
    this.dc = dc
    dc.binaryType = 'arraybuffer'
    dc.bufferedAmountLowThreshold = LOW_BUFFERED_THRESHOLD

    dc.onopen = () => {
      if (this.closed) return
      // Stop HTTP signaling poll as soon as P2P DataChannel is live!
      this.stopPolling()
      this.callbacks.onStateChange('connected')
      this.sendControl({
        type: 'hello',
        name: this.localInfo.name,
        platform: this.localInfo.platform,
      })
      void this.updateSasFingerprint()
      // Ask signaling server to discard ephemeral room immediately now that P2P is up
      void this.notifyCloseRoom()
    }

    dc.onclose = () => {
      if (!this.closed) {
        this.callbacks.onStateChange('disconnected')
      }
    }

    dc.onerror = () => {
      if (!this.closed) {
        this.callbacks.onStateChange('error', 'DataChannel interrupted')
      }
    }

    dc.onmessage = (event) => {
      if (typeof event.data === 'string') {
        this.handleControlMessage(event.data)
      } else if (event.data instanceof ArrayBuffer) {
        this.handleBinaryChunk(event.data)
      } else if (event.data instanceof Blob) {
        void event.data.arrayBuffer().then((buf) => this.handleBinaryChunk(buf))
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

  private startPolling(): void {
    this.stopPolling()
    const tick = async () => {
      if (this.closed || !this.roomId || !this.token) return
      try {
        const res = await fetch(
          `/api/airpane/signal?roomId=${encodeURIComponent(this.roomId)}&token=${encodeURIComponent(this.token)}&since=${this.pollSince}`,
          { cache: 'no-store' },
        )
        if (!res.ok) {
          if (res.status === 404 && !this.isConnected) {
            this.stopPolling()
            this.callbacks.onStateChange('error', 'Pairing room expired')
          }
          return
        }
        const data = (await res.json()) as {
          peerJoined?: boolean
          peerInfo?: AirPanePeerInfo | null
          messages?: Array<{ seq: number; kind: string; payload: unknown }>
          nextSeq?: number
        }

        if (data.peerInfo) {
          this.callbacks.onPeerInfo(data.peerInfo)
        }

        // Host kicks off WebRTC offer as soon as guest joins
        if (this.role === 'host' && data.peerJoined && !this.offerStarted) {
          this.offerStarted = true
          this.callbacks.onStateChange('connecting')
          const pc = this.setupPeerConnection()
          const offer = await pc.createOffer()
          await pc.setLocalDescription(offer)
          await this.postSignal('offer', offer)
        }

        if (Array.isArray(data.messages) && data.messages.length > 0) {
          this.pollSince = data.nextSeq ?? this.pollSince
          for (const msg of data.messages) {
            await this.handleSignal(msg.kind, msg.payload)
          }
        }
      } catch {
        // Transient network hiccup during poll; retry next tick
      }
    }

    void tick()
    this.pollTimer = setInterval(() => {
      void tick()
    }, POLL_INTERVAL_MS)
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  private async postSignal(kind: 'offer' | 'answer' | 'ice' | 'bye', payload: unknown): Promise<void> {
    if (!this.roomId || !this.token || this.closed) return
    await fetch('/api/airpane/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'signal',
        roomId: this.roomId,
        token: this.token,
        kind,
        payload,
      }),
    })
  }

  private async handleSignal(kind: string, payload: unknown): Promise<void> {
    if (this.closed) return
    if (kind === 'bye') {
      this.callbacks.onStateChange('disconnected')
      return
    }
    const pc = this.setupPeerConnection()
    if (kind === 'offer' && this.role === 'guest') {
      const offer = payload as RTCSessionDescriptionInit
      await pc.setRemoteDescription(new RTCSessionDescription(offer))
      this.remoteDescSet = true
      await this.flushPendingIce()
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      await this.postSignal('answer', answer)
    } else if (kind === 'answer' && this.role === 'host') {
      const answer = payload as RTCSessionDescriptionInit
      await pc.setRemoteDescription(new RTCSessionDescription(answer))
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

  private sendControl(message: AirPaneControlMessage): void {
    if (!this.dc || this.dc.readyState !== 'open') return
    this.dc.send(JSON.stringify(message))
  }

  private handleControlMessage(raw: string): void {
    let msg: AirPaneControlMessage
    try {
      msg = JSON.parse(raw) as AirPaneControlMessage
    } catch {
      return
    }
    if (msg.type === 'hello') {
      this.callbacks.onPeerInfo({ name: msg.name, platform: msg.platform })
    } else if (msg.type === 'text') {
      this.callbacks.onTextReceived({
        id: msg.id,
        text: msg.text,
        intent: msg.intent,
        receivedAt: Date.now(),
      })
    } else if (msg.type === 'file-start') {
      this.incomingFiles.set(msg.id, {
        id: msg.id,
        name: msg.name,
        mime: msg.mime || 'application/octet-stream',
        size: msg.size,
        totalChunks: msg.totalChunks,
        receivedBytes: 0,
        chunks: new Array<Uint8Array | undefined>(msg.totalChunks),
        targetToolId: msg.targetToolId,
        fromScanner: msg.fromScanner,
      })
      this.callbacks.onFileProgress({
        id: msg.id,
        direction: 'receive',
        name: msg.name,
        mime: msg.mime || 'application/octet-stream',
        size: msg.size,
        transferredBytes: 0,
        done: false,
        targetToolId: msg.targetToolId,
        fromScanner: msg.fromScanner,
      })
    } else if (msg.type === 'file-end') {
      const assembly = this.incomingFiles.get(msg.id)
      if (!assembly) return
      this.incomingFiles.delete(msg.id)
      const parts: BlobPart[] = []
      for (const chunk of assembly.chunks) {
        if (chunk) parts.push(chunk as unknown as BlobPart)
      }
      const file = new File(parts, assembly.name, {
        type: assembly.mime,
        lastModified: Date.now(),
      })
      this.callbacks.onFileProgress({
        id: assembly.id,
        direction: 'receive',
        name: assembly.name,
        mime: assembly.mime,
        size: assembly.size,
        transferredBytes: assembly.size,
        done: true,
        targetToolId: assembly.targetToolId,
        fromScanner: assembly.fromScanner,
      })
      this.callbacks.onFileReceived({
        id: assembly.id,
        file,
        targetToolId: assembly.targetToolId,
        fromScanner: assembly.fromScanner,
        receivedAt: Date.now(),
      })
    } else if (msg.type === 'remote-command') {
      this.callbacks.onRemoteCommand(msg.action)
    }
  }

  private handleBinaryChunk(buffer: ArrayBuffer): void {
    const decoded = decodeBinaryChunk(buffer)
    if (!decoded) return
    const assembly = this.incomingFiles.get(decoded.header.id)
    if (!assembly) return
    // Copy slice out of DataChannel ArrayBuffer so it's safely retained
    const copy = new Uint8Array(decoded.bytes.byteLength)
    copy.set(decoded.bytes)
    assembly.chunks[decoded.header.index] = copy
    assembly.receivedBytes += copy.byteLength
    this.callbacks.onFileProgress({
      id: assembly.id,
      direction: 'receive',
      name: assembly.name,
      mime: assembly.mime,
      size: assembly.size,
      transferredBytes: Math.min(assembly.size, assembly.receivedBytes),
      done: false,
      targetToolId: assembly.targetToolId,
      fromScanner: assembly.fromScanner,
    })
  }

  private async waitForBufferDrain(): Promise<void> {
    const dc = this.dc
    if (!dc || dc.bufferedAmount <= MAX_BUFFERED_AMOUNT) return
    await new Promise<void>((resolve) => {
      const onLow = () => {
        dc.removeEventListener('bufferedamountlow', onLow)
        dc.removeEventListener('close', onLow)
        resolve()
      }
      dc.addEventListener('bufferedamountlow', onLow)
      dc.addEventListener('close', onLow)
    })
  }

  public sendText(text: string, intent: AirPaneTextIntent = 'none'): boolean {
    if (!this.isConnected || !text.trim()) return false
    this.sendControl({
      type: 'text',
      id: createId(),
      text,
      createdAt: Date.now(),
      intent,
    })
    return true
  }

  public sendRemoteCommand(action: AirPaneRemoteCommand): boolean {
    if (!this.isConnected) return false
    this.sendControl({ type: 'remote-command', action })
    return true
  }

  public async sendFiles(
    files: readonly File[],
    options?: { targetToolId?: string; fromScanner?: boolean },
  ): Promise<void> {
    if (!this.dc || this.dc.readyState !== 'open') return
    for (const file of files) {
      if (!this.dc || this.dc.readyState !== 'open') break
      const id = createId()
      const totalChunks = Math.max(1, Math.ceil(file.size / AIRPANE_CHUNK_BYTES))
      this.sendControl({
        type: 'file-start',
        id,
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        totalChunks,
        targetToolId: options?.targetToolId,
        fromScanner: options?.fromScanner,
      })

      this.callbacks.onFileProgress({
        id,
        direction: 'send',
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        transferredBytes: 0,
        done: false,
        targetToolId: options?.targetToolId,
        fromScanner: options?.fromScanner,
      })

      const fullBuffer = await file.arrayBuffer()
      let sent = 0
      for (let index = 0; index < totalChunks; index++) {
        if (!this.dc || this.dc.readyState !== 'open') break
        const start = index * AIRPANE_CHUNK_BYTES
        const end = Math.min(file.size, start + AIRPANE_CHUNK_BYTES)
        const slice = new Uint8Array(fullBuffer, start, end - start)
        await this.waitForBufferDrain()
        if (!this.dc || this.dc.readyState !== 'open') break
        this.dc.send(encodeBinaryChunk({ id, index }, slice))
        sent = end
        this.callbacks.onFileProgress({
          id,
          direction: 'send',
          name: file.name,
          mime: file.type || 'application/octet-stream',
          size: file.size,
          transferredBytes: sent,
          done: false,
          targetToolId: options?.targetToolId,
          fromScanner: options?.fromScanner,
        })
      }

      if (this.dc && this.dc.readyState === 'open') {
        this.sendControl({ type: 'file-end', id })
        this.callbacks.onFileProgress({
          id,
          direction: 'send',
          name: file.name,
          mime: file.type || 'application/octet-stream',
          size: file.size,
          transferredBytes: file.size,
          done: true,
          targetToolId: options?.targetToolId,
          fromScanner: options?.fromScanner,
        })
      }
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
      })
    } catch {
      // Ignore cleanup failures
    }
  }

  public close(): void {
    this.closed = true
    this.stopPolling()
    void this.notifyCloseRoom()
    if (this.dc) {
      try {
        this.dc.close()
      } catch {
        // ignore
      }
      this.dc = null
    }
    if (this.pc) {
      try {
        this.pc.close()
      } catch {
        // ignore
      }
      this.pc = null
    }
    this.incomingFiles.clear()
    this.roomId = null
    this.token = null
    this.role = null
    this.offerStarted = false
    this.remoteDescSet = false
    this.pendingRemoteIce = []
  }
}
