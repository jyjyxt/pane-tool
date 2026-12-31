import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  Mail,
  MailOpen,
  MessageSquare,
  Paperclip,
  Pencil,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import { DropImageRedactorModal } from '#/components/drop/DropImageRedactorModal'
import { DROP_COPY, READ_OPTIONS, TTL_OPTIONS_E2EE } from '#/components/drop/dropCopy'
import { dispatchOmniTrigger } from '#/components/ui/OmniGlobalBootstrap'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import { trackToolOutput } from '#/lib/analytics'
import {
  type DropFileEntry,
  MAX_DROP_FILES,
  MAX_DROP_PAYLOAD_BYTES,
  decryptBurnSecret,
  decryptEnvelopeV2,
  decryptPickupSecret,
  deriveBurnPassVerifier,
  derivePickupLookupId,
  derivePickupPassVerifier,
  encryptEnvelopeV2,
  formatPickupCode,
  generatePickupCode,
  isWebCryptoAvailable,
  normalizePickupCode,
  parseDropPasteInput,
  toBase64Url,
  unwrapKeyWithPickupCode,
  wrapKeyWithPickupCode,
} from '#/tools/drop/dropCrypto'
import {
  type RedactionStroke,
  formatWatermarkWithDate,
  getTodayYmd,
  isRasterImageFile,
  prepareDropImage,
} from '#/tools/drop/dropImagePrep'
import { downloadBlob, formatBytes } from '#/tools/image/imageUtils'
import { stageTextRelay, useRelayedFiles, useRelayedText } from '#/tools/omni/payloadRelay'

type DropTab = 'send' | 'open'
type SenderLiveState = 'waiting' | 'claiming' | 'burned' | 'deleted' | 'expired'
type ActiveRulePanel = 'reads' | 'ttl' | 'pin' | 'extra' | null

interface DraftAttachment {
  uid: string
  originalFile: File
  isImage: boolean
  name: string
  type: string
  originalSize: number
  preparedBlob: Blob
  preparedSize: number
  previewUrl: string | null
  metadataStripped: boolean
  watermarked: boolean
  redacted: boolean
  redactionStrokes: RedactionStroke[]
  processing: boolean
}

interface CreatedEnvelopeState {
  id: string
  mode: 'v2' | 'raw'
  keyFragment: string | null
  shareUrl: string
  deleteToken: string
  maxReads: number
  remainingReads: number
  expiresAt: number
  hasPassphrase: boolean
  pickupCode: string | null
  curlCmd: string | null
  summaryText: boolean
  summaryImages: number
  summaryFiles: number
}

interface PeekedDropMeta {
  id: string
  kind: 'burn' | 'pickup' | 'raw'
  payloadFormat?: 'v1' | 'v2' | 'raw'
  salt?: string | null
  hasPassphrase: boolean
  hasPassVerifier?: boolean
  remainingPassAttempts?: number | null
  remainingReads: number
  maxReads: number
  sizeBytes: number
  createdAt: number
  expiresAt: number
  wrappedKey?: string | null
  wrappedIv?: string | null
  pickupSalt?: string | null
  pickupCode?: string
  keyFragment?: string
}

interface RevealedFileItem {
  uid: string
  name: string
  type: string
  size: number
  isImage: boolean
  blob: Blob
  url: string
}

interface RevealedResult {
  text: string
  label?: string
  files: RevealedFileItem[]
  burned: boolean
  remainingReads: number
  kind: 'burn' | 'pickup' | 'raw'
}

// Cache scrubbed #k= per drop ID in memory only so React 19 StrictMode double-effects
// do not lose the key after history.replaceState strips it from the address bar.
const scrubbedKeyCache = new Map<string, string>()

function parseKeyFromHash(): string {
  if (typeof window === 'undefined') return ''
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return ''
  const params = new URLSearchParams(hash)
  return params.get('k')?.trim() ?? ''
}

function consumeKeyFromHash(dropId?: string): string {
  if (typeof window === 'undefined') return ''
  const key = parseKeyFromHash()
  if (key) {
    if (dropId) scrubbedKeyCache.set(dropId, key)
    try {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      )
    } catch {
      // Ignore history API restrictions in embedded webviews
    }
    return key
  }
  return dropId ? (scrubbedKeyCache.get(dropId) ?? '') : ''
}

function scrubDropUrlToCleanRoot(): void {
  if (typeof window === 'undefined') return
  if (!window.location.search && !window.location.hash) return
  try {
    window.history.replaceState(null, '', '/drop')
  } catch {
    // Ignore history API restrictions
  }
}

function makeClaimToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(18)
    crypto.getRandomValues(bytes)
    return toBase64Url(bytes)
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`
}

function makeUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

interface ParsedQuickLine {
  label: string
  value: string
}

/**
 * Extracts tidy "Label: Value" lines when a short secret contains 2–6 structured rows
 * (e.g. "账号: foo" / "密码: bar"), enabling effortless 1-tap copy on mobile.
 */
function extractQuickCopyLines(text: string): ParsedQuickLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2 || lines.length > 6) return []

  const results: ParsedQuickLine[] = []
  for (const line of lines) {
    const match = line.match(/^([^\s:：=]{1,18})\s*[:：=]\s*(.+)$/)
    if (!match) return []
    const label = match[1].trim()
    const value = match[2].trim()
    if (!value || value.length > 200) return []
    results.push({ label, value })
  }
  return results
}

function detectMobileChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  return /MicroMessenger|QQ\/|DingTalk|Lark|Feishu|WeCom|iPhone|iPad|Android/i.test(
    navigator.userAgent,
  )
}

export function BurnDropView({
  initialId,
  initialCode,
}: {
  initialId?: string
  initialCode?: string
}) {
  const copy = useLocalizedCopy(DROP_COPY)
  const navigate = useNavigate()

  const isDirectLinkArrival = Boolean(initialId || initialCode)
  const [tab, setTab] = useState<DropTab>(isDirectLinkArrival ? 'open' : 'send')

  // Compose state
  const [secretText, setSecretText] = useState('')
  const [attachments, setAttachments] = useState<DraftAttachment[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [watermarkEnabled, setWatermarkEnabled] = useState(false)
  const [watermarkIncludeDate, setWatermarkIncludeDate] = useState(true)
  const [watermarkText, setWatermarkText] = useState('')
  const [redactingUid, setRedactingUid] = useState<string | null>(null)
  const [activeRulePanel, setActiveRulePanel] = useState<ActiveRulePanel>(null)
  const [showComposePin, setShowComposePin] = useState(false)
  const [ttlMs, setTtlMs] = useState<string>(String(60 * 60 * 1000)) // 1h default
  const [maxReads, setMaxReads] = useState<number>(1)
  const [labelText, setLabelText] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [rawCurlMode, setRawCurlMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [composeError, setComposeError] = useState<string | null>(null)

  // Sender result & live receipt state
  const [createdEnvelope, setCreatedEnvelope] = useState<CreatedEnvelopeState | null>(null)
  const [liveStatus, setLiveStatus] = useState<SenderLiveState>('waiting')
  const [attachingPickup, setAttachingPickup] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [customLinkNote, setCustomLinkNote] = useState<string | null>(null)
  const [editingLinkNote, setEditingLinkNote] = useState(false)
  const [customPickupNote, setCustomPickupNote] = useState<string | null>(null)
  const [editingPickupNote, setEditingPickupNote] = useState(false)

  // Open / Retrieve state
  const [lookupCodeInput, setLookupCodeInput] = useState(
    initialCode ? formatPickupCode(initialCode) : '',
  )
  const [openPassphrase, setOpenPassphrase] = useState('')
  const [peekMeta, setPeekMeta] = useState<PeekedDropMeta | null>(null)
  const [revealed, setRevealed] = useState<RevealedResult | null>(null)
  const [wipedScreen, setWipedScreen] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [openBusy, setOpenBusy] = useState(false)
  const [openError, setOpenError] = useState<string | null>(null)
  const [canRetryNetwork, setCanRetryNetwork] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const composePinInputRef = useRef<HTMLInputElement | null>(null)
  const linkNoteInputRef = useRef<HTMLTextAreaElement | null>(null)
  const pickupNoteInputRef = useRef<HTMLTextAreaElement | null>(null)
  const codeInputRef = useRef<HTMLInputElement | null>(null)
  const passphraseInputRef = useRef<HTMLInputElement | null>(null)
  const openRequestSeqRef = useRef(0)
  const lastAutoTriggeredCodeRef = useRef('')
  const attachmentsRef = useRef<DraftAttachment[]>(attachments)
  attachmentsRef.current = attachments
  const itemPrepSeqRef = useRef<Map<string, number>>(new Map())
  const pendingClaimRef = useRef<{ id: string; token: string } | null>(null)
  const activeDraftUrlsRef = useRef<Set<string>>(new Set())
  const activeRevealedUrlsRef = useRef<Set<string>>(new Set())

  const hasImages = useMemo(() => attachments.some((a) => a.isImage), [attachments])
  const isPreparingImages = useMemo(
    () => attachments.some((a) => a.processing),
    [attachments],
  )
  const isMobileOrChat = useMemo(() => detectMobileChatBrowser(), [])
  const todayYmd = useMemo(() => getTodayYmd(), [])

  // Initialize default watermark text lazily when toggled on, optionally stamping today's date
  const effectiveWatermark = watermarkEnabled
    ? formatWatermarkWithDate(
        watermarkText.trim() || copy.watermarkPlaceholder,
        watermarkIncludeDate,
      )
    : ''

  // Clean up all Object URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of activeDraftUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
      activeDraftUrlsRef.current.clear()
      for (const url of activeRevealedUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
      activeRevealedUrlsRef.current.clear()
    }
  }, [])

  // Receive text or files relayed from Omni, homepage card drop, or other PaneTool tools
  useRelayedText('drop', (text) => {
    setSecretText(text)
    setTab('send')
    setCreatedEnvelope(null)
  })
  const addFilesToDraftRef = useRef<(files: FileList | File[]) => void>(() => {})
  useRelayedFiles('drop', (files) => {
    setTab('send')
    setCreatedEnvelope(null)
    addFilesToDraftRef.current(files)
  })

  // Auto-focus inline PIN input when opened
  useEffect(() => {
    if (activeRulePanel === 'pin') {
      const timer = window.setTimeout(() => composePinInputRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }
  }, [activeRulePanel])

  // Reset per-envelope custom share notes whenever a new envelope is sealed or cleared
  useEffect(() => {
    setCustomLinkNote(null)
    setEditingLinkNote(false)
    setCustomPickupNote(null)
    setEditingPickupNote(false)
  }, [createdEnvelope?.id])

  // Auto-focus inline share note editors when opened
  useEffect(() => {
    if (!editingLinkNote) return
    const timer = window.setTimeout(() => {
      const el = linkNoteInputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [editingLinkNote])

  useEffect(() => {
    if (!editingPickupNote) return
    const timer = window.setTimeout(() => {
      const el = pickupNoteInputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [editingPickupNote])

  // Clamp TTL if rawCurlMode is toggled on
  useEffect(() => {
    if (rawCurlMode && Number(ttlMs) > 10 * 60 * 1000) {
      setTtlMs(String(10 * 60 * 1000))
    }
    if (rawCurlMode && activeRulePanel === 'pin') {
      setActiveRulePanel(null)
    }
  }, [rawCurlMode, ttlMs, activeRulePanel])

  // Auto-disable rawCurlMode if files are attached
  useEffect(() => {
    if (attachments.length > 0 && rawCurlMode) {
      setRawCurlMode(false)
    }
  }, [attachments.length, rawCurlMode])

  // Generate QR code for sealed envelope
  useEffect(() => {
    const targetUrl =
      createdEnvelope && liveStatus === 'waiting' ? createdEnvelope.shareUrl : ''
    if (!targetUrl) {
      setQrDataUrl(null)
      return
    }
    let cancelled = false
    void QRCode.toDataURL(targetUrl, {
      margin: 1,
      width: 196,
      color: { dark: '#111827', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [createdEnvelope, liveStatus])

  // Poll live burn/revoke status for sender while envelope is waiting or actively being claimed
  useEffect(() => {
    if (!createdEnvelope || (liveStatus !== 'waiting' && liveStatus !== 'claiming')) return
    let stopped = false

    const pollOnce = async () => {
      if (stopped) return
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      try {
        const res = await fetch(
          `/api/drop?id=${encodeURIComponent(createdEnvelope.id)}&status=1&token=${encodeURIComponent(createdEnvelope.deleteToken)}`,
        )
        if (!res.ok || stopped) return
        const data = (await res.json()) as {
          state?: SenderLiveState
          remainingReads?: number
          expiresAt?: number
        }
        if (stopped) return
        if (data.state === 'burned' || data.state === 'deleted' || data.state === 'expired') {
          setLiveStatus(data.state)
        } else if (data.state === 'claiming') {
          setLiveStatus('claiming')
        } else if (data.state === 'waiting') {
          setLiveStatus('waiting')
          setCreatedEnvelope((prev) =>
            prev && prev.id === createdEnvelope.id
              ? {
                  ...prev,
                  remainingReads:
                    typeof data.remainingReads === 'number'
                      ? data.remainingReads
                      : prev.remainingReads,
                  expiresAt:
                    typeof data.expiresAt === 'number' ? data.expiresAt : prev.expiresAt,
                }
              : prev,
          )
        }
      } catch {
        // Ignore transient network hiccups
      }
    }

    const timer = window.setInterval(() => {
      void pollOnce()
    }, 4000)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pollOnce()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [createdEnvelope?.id, createdEnvelope?.deleteToken, liveStatus])

  // Race-safe per-attachment image preparation (zero side effects inside setState updaters!)
  const prepareSingleAttachment = useCallback(
    (
      uid: string,
      originalFile: File,
      watermark: string,
      strokes: ReadonlyArray<RedactionStroke>,
    ) => {
      const seq = (itemPrepSeqRef.current.get(uid) ?? 0) + 1
      itemPrepSeqRef.current.set(uid, seq)

      setAttachments((prev) =>
        prev.map((item) => (item.uid === uid ? { ...item, processing: true } : item)),
      )

      void prepareDropImage(originalFile, {
        watermarkText: watermark,
        redactionStrokes: strokes,
      })
        .then((prepared) => {
          if (itemPrepSeqRef.current.get(uid) !== seq) return
          const nextUrl = URL.createObjectURL(prepared.blob)
          activeDraftUrlsRef.current.add(nextUrl)
          setAttachments((prev) => {
            const exists = prev.some((p) => p.uid === uid)
            if (!exists) {
              activeDraftUrlsRef.current.delete(nextUrl)
              URL.revokeObjectURL(nextUrl)
              return prev
            }
            return prev.map((p) => {
              if (p.uid !== uid) return p
              if (p.previewUrl) {
                activeDraftUrlsRef.current.delete(p.previewUrl)
                URL.revokeObjectURL(p.previewUrl)
              }
              return {
                ...p,
                name: prepared.name,
                type: prepared.type,
                preparedBlob: prepared.blob,
                preparedSize: prepared.compressedSize,
                previewUrl: nextUrl,
                metadataStripped: prepared.metadataStripped,
                watermarked: prepared.watermarked,
                redacted: prepared.redacted,
                processing: false,
              }
            })
          })
        })
        .catch(() => {
          if (itemPrepSeqRef.current.get(uid) !== seq) return
          setAttachments((prev) =>
            prev.map((p) => (p.uid === uid ? { ...p, processing: false } : p)),
          )
          setComposeError(copy.imagePrepErr)
        })
    },
    [copy.imagePrepErr],
  )

  // Re-prepare attached images when watermark toggle, date flag, or text changes (debounced)
  useEffect(() => {
    const imageTargets = attachmentsRef.current.filter((item) => item.isImage)
    if (imageTargets.length === 0) return
    const timer = window.setTimeout(() => {
      const latestTargets = attachmentsRef.current.filter((item) => item.isImage)
      for (const item of latestTargets) {
        prepareSingleAttachment(
          item.uid,
          item.originalFile,
          effectiveWatermark,
          item.redactionStrokes,
        )
      }
    }, 180)
    return () => window.clearTimeout(timer)
  }, [effectiveWatermark, prepareSingleAttachment])

  const handleApplyRedaction = useCallback(
    (uid: string, nextStrokes: RedactionStroke[]) => {
      setRedactingUid(null)
      const target = attachmentsRef.current.find((item) => item.uid === uid)
      if (!target || !target.isImage) return
      setAttachments((prev) =>
        prev.map((item) =>
          item.uid === uid
            ? {
                ...item,
                redactionStrokes: nextStrokes,
                redacted: nextStrokes.length > 0,
              }
            : item,
        ),
      )
      prepareSingleAttachment(uid, target.originalFile, effectiveWatermark, nextStrokes)
    },
    [effectiveWatermark, prepareSingleAttachment],
  )

  const addFilesToDraft = useCallback(
    (incomingList: FileList | File[]) => {
      setComposeError(null)
      const incoming = Array.from(incomingList)
      if (incoming.length === 0) return

      const currentCount = attachmentsRef.current.length
      const slotsLeft = MAX_DROP_FILES - currentCount
      if (slotsLeft <= 0) {
        setComposeError(copy.maxFilesErr)
        return
      }

      const accepted = incoming.slice(0, slotsLeft)
      if (incoming.length > slotsLeft) {
        setComposeError(copy.maxFilesErr)
      }

      const newItems: DraftAttachment[] = accepted.map((file) => {
        const isImg = isRasterImageFile(file)
        const fallbackUrl = isImg ? URL.createObjectURL(file) : null
        if (fallbackUrl) activeDraftUrlsRef.current.add(fallbackUrl)
        return {
          uid: makeUid(),
          originalFile: file,
          isImage: isImg,
          name: file.name || (isImg ? 'screenshot.png' : 'file'),
          type: file.type || 'application/octet-stream',
          originalSize: file.size,
          preparedBlob: file,
          preparedSize: file.size,
          previewUrl: fallbackUrl,
          metadataStripped: false,
          watermarked: false,
          redacted: false,
          redactionStrokes: [],
          processing: isImg,
        }
      })

      setAttachments((prev) => [...prev, ...newItems])

      // Process raster images asynchronously (EXIF strip + compress + optional watermark)
      const wm = effectiveWatermark
      for (const item of newItems) {
        if (!item.isImage) continue
        prepareSingleAttachment(item.uid, item.originalFile, wm, [])
      }
    },
    [copy.maxFilesErr, effectiveWatermark, prepareSingleAttachment],
  )
  addFilesToDraftRef.current = addFilesToDraft

  const removeDraftAttachment = useCallback((uid: string) => {
    itemPrepSeqRef.current.delete(uid)
    setRedactingUid((curr) => (curr === uid ? null : curr))
    setAttachments((prev) => {
      const target = prev.find((item) => item.uid === uid)
      if (target?.previewUrl) {
        activeDraftUrlsRef.current.delete(target.previewUrl)
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((item) => item.uid !== uid)
    })
    setComposeError(null)
  }, [])

  const clearAllDraftAttachments = useCallback(() => {
    itemPrepSeqRef.current.clear()
    setRedactingUid(null)
    setAttachments((prev) => {
      for (const item of prev) {
        if (item.previewUrl) {
          activeDraftUrlsRef.current.delete(item.previewUrl)
          URL.revokeObjectURL(item.previewUrl)
        }
      }
      return []
    })
  }, [])

  // Global paste listener for effortless Ctrl+V screenshots on Send view
  useEffect(() => {
    if (tab !== 'send' || createdEnvelope) return
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      const pastedFiles: File[] = []
      for (let i = 0; i < items.length; i++) {
        const entry = items[i]
        if (entry.kind === 'file') {
          const f = entry.getAsFile()
          if (f) pastedFiles.push(f)
        }
      }
      if (pastedFiles.length > 0) {
        event.preventDefault()
        addFilesToDraft(pastedFiles)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [tab, createdEnvelope, addFilesToDraft])

  const handleCopy = useCallback(async (val: string, key: string) => {
    if (!val) return
    try {
      await navigator.clipboard.writeText(val)
      trackToolOutput('copy')
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
    } catch {
      // Fallback for restricted mobile webviews
      try {
        const ta = document.createElement('textarea')
        ta.value = val
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.focus()
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        trackToolOutput('copy')
        setCopiedKey(key)
        window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
      } catch {
        // ignore
      }
    }
  }, [])

  // Auto-focus inputs on Open tab
  useEffect(() => {
    if (tab !== 'open') return
    if (peekMeta?.hasPassphrase) {
      window.setTimeout(() => passphraseInputRef.current?.focus(), 0)
    } else if (!peekMeta && !revealed && !wipedScreen) {
      window.setTimeout(() => codeInputRef.current?.focus(), 0)
    }
  }, [tab, peekMeta, revealed, wipedScreen])

  const revokeRevealedUrls = useCallback(() => {
    for (const url of activeRevealedUrlsRef.current) {
      URL.revokeObjectURL(url)
    }
    activeRevealedUrlsRef.current.clear()
  }, [])

  const buildRevealedFiles = useCallback(
    (entries: DropFileEntry[]): RevealedFileItem[] => {
      revokeRevealedUrls()
      return entries.map((entry) => {
        const copyBuf = new ArrayBuffer(entry.bytes.byteLength)
        new Uint8Array(copyBuf).set(entry.bytes)
        const blob = new Blob([copyBuf], {
          type: entry.type || 'application/octet-stream',
        })
        const url = URL.createObjectURL(blob)
        activeRevealedUrlsRef.current.add(url)
        const isImg = isRasterImageFile({ name: entry.name, type: entry.type })
        return {
          uid: makeUid(),
          name: entry.name,
          type: entry.type,
          size: entry.size,
          isImage: isImg,
          blob,
          url,
        }
      })
    },
    [revokeRevealedUrls],
  )

  const getOrCreateClaimToken = useCallback((dropId: string): string => {
    if (pendingClaimRef.current?.id === dropId) {
      return pendingClaimRef.current.token
    }
    const token = makeClaimToken()
    pendingClaimRef.current = { id: dropId, token }
    return token
  }, [])

  const sendClaimAck = useCallback((dropId: string, claimToken: string) => {
    void fetch('/api/drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'ack',
        id: dropId,
        claimToken,
      }),
      keepalive: true,
    }).catch(() => {
      // Server grace lock auto-burns after 60s even if ack fails to reach server
    })
  }, [])

  const claimAndDecrypt = useCallback(
    async (meta: PeekedDropMeta, passInput: string, seq?: number): Promise<boolean> => {
      const isStale = () => seq !== undefined && seq !== openRequestSeqRef.current
      let keyFrag = meta.keyFragment || consumeKeyFromHash(meta.id)

      // If opened via 6-char pickup code with a wrapped v2 master key, unwrap locally first
      if (!keyFrag && meta.wrappedKey && meta.wrappedIv && meta.pickupSalt && meta.pickupCode) {
        if (!isWebCryptoAvailable()) {
          if (!isStale()) setOpenError(copy.cryptoUnavailableErr)
          return false
        }
        try {
          keyFrag = await unwrapKeyWithPickupCode({
            code: meta.pickupCode,
            wrappedKey: meta.wrappedKey,
            wrappedIv: meta.wrappedIv,
            pickupSalt: meta.pickupSalt,
          })
        } catch {
          if (!isStale()) setOpenError(copy.notFoundErr)
          return false
        }
      }

      const isV2 = meta.payloadFormat === 'v2'
      const isBurnLike = isV2 || meta.kind === 'burn'

      if (isBurnLike) {
        if (!keyFrag) {
          if (!isStale()) setOpenError(copy.missingFragmentErr)
          return false
        }
        if (!isWebCryptoAvailable()) {
          if (!isStale()) setOpenError(copy.cryptoUnavailableErr)
          return false
        }
      }

      if (meta.kind === 'pickup' && !isWebCryptoAvailable()) {
        if (!isStale()) setOpenError(copy.cryptoUnavailableErr)
        return false
      }

      let passVerifier: string | undefined
      if (meta.hasPassphrase && meta.hasPassVerifier && meta.salt) {
        if (isBurnLike) {
          passVerifier = await deriveBurnPassVerifier({
            keyFragment: keyFrag,
            salt: meta.salt,
            passphrase: passInput,
          })
        } else if (meta.kind === 'pickup') {
          passVerifier = await derivePickupPassVerifier({
            code: meta.pickupCode ?? lookupCodeInput,
            salt: meta.salt,
            passphrase: passInput,
          })
        }
      }

      const claimToken = getOrCreateClaimToken(meta.id)
      let res: Response
      try {
        res = await fetch('/api/drop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'claim',
            id: meta.id,
            passVerifier,
            claimToken,
          }),
        })
      } catch {
        if (!isStale()) {
          setCanRetryNetwork(true)
          setOpenError(copy.networkRetryErr)
        }
        return false
      }
      if (isStale()) return false

      if (res.status === 429) {
        setOpenError(copy.rateLimitErr)
        return false
      }

      if (res.status === 403) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string
          remainingAttempts?: number
          burned?: boolean
        }
        if (errData.error === 'WRONG_PASSPHRASE') {
          if (errData.burned || Number(errData.remainingAttempts ?? 0) <= 0) {
            pendingClaimRef.current = null
            setCanRetryNetwork(false)
            setOpenError(copy.wrongPassBurnedErr)
            setPeekMeta(null)
          } else {
            const left = Number(errData.remainingAttempts ?? 1)
            setOpenError(copy.wrongPassRetryErr(left))
            setOpenPassphrase('')
            setPeekMeta((prev) =>
              prev ? { ...prev, remainingPassAttempts: left } : null,
            )
            window.setTimeout(() => passphraseInputRef.current?.focus(), 0)
          }
          return false
        }
      }

      if (!res.ok) {
        pendingClaimRef.current = null
        setCanRetryNetwork(false)
        setOpenError(copy.notFoundErr)
        setPeekMeta(null)
        return false
      }

      // Binary v2 response path
      const formatHeader = res.headers.get('X-Drop-Format')
      if (formatHeader === 'v2') {
        const claimedId = res.headers.get('X-Drop-Id') || meta.id
        const iv = res.headers.get('X-Drop-Iv') ?? ''
        const salt = res.headers.get('X-Drop-Salt')
        const burned = res.headers.get('X-Drop-Burned') === '1'
        const ackRequired = res.headers.get('X-Drop-Ack-Required') === '1'
        const remainingReads = Number(res.headers.get('X-Drop-Remaining-Reads') ?? '0')
        let buf: ArrayBuffer
        try {
          buf = await res.arrayBuffer()
        } catch {
          if (!isStale()) {
            setCanRetryNetwork(true)
            setOpenError(copy.networkRetryErr)
          }
          return false
        }
        if (isStale()) return false

        try {
          const decrypted = await decryptEnvelopeV2({
            cipherBytes: new Uint8Array(buf),
            iv,
            keyFragment: keyFrag,
            salt,
            passphrase: passInput,
          })
          if (isStale()) return false
          pendingClaimRef.current = null
          setCanRetryNetwork(false)
          if (ackRequired) {
            sendClaimAck(claimedId, claimToken)
          }
          scrubbedKeyCache.delete(meta.id)
          scrubDropUrlToCleanRoot()

          const fileItems = buildRevealedFiles(decrypted.files)
          setRevealed({
            text: decrypted.text,
            label: decrypted.label,
            files: fileItems,
            burned,
            remainingReads,
            kind: 'burn',
          })
          setWipedScreen(false)
          setPeekMeta(null)
          setOpenPassphrase('')
          trackToolOutput('complete', 'drop')
          return true
        } catch {
          if (isStale()) return false
          if (ackRequired) {
            sendClaimAck(claimedId, claimToken)
          }
          pendingClaimRef.current = null
          setCanRetryNetwork(false)
          setOpenError(copy.wrongPassErr)
          if (burned) {
            setPeekMeta(null)
          } else {
            setPeekMeta((prev) => (prev ? { ...prev, remainingReads } : null))
          }
          return false
        }
      }

      // Legacy v1 / raw JSON response path
      let data: {
        id?: string
        kind: 'burn' | 'pickup' | 'raw'
        ciphertext: string
        iv: string
        salt?: string | null
        burned: boolean
        ackRequired?: boolean
        remainingReads: number
      }
      try {
        data = (await res.json()) as typeof data
      } catch {
        if (!isStale()) {
          setCanRetryNetwork(true)
          setOpenError(copy.networkRetryErr)
        }
        return false
      }
      if (isStale()) return false

      const claimedId = data.id || meta.id
      if (data.kind === 'raw') {
        pendingClaimRef.current = null
        setCanRetryNetwork(false)
        scrubDropUrlToCleanRoot()
        revokeRevealedUrls()
        setRevealed({
          text: data.ciphertext,
          files: [],
          burned: data.burned,
          remainingReads: data.remainingReads,
          kind: 'raw',
        })
        setWipedScreen(false)
        setPeekMeta(null)
        trackToolOutput('complete', 'drop')
        return true
      }

      try {
        if (data.kind === 'burn') {
          const envelope = await decryptBurnSecret({
            ciphertext: data.ciphertext,
            iv: data.iv,
            keyFragment: keyFrag,
            salt: data.salt,
            passphrase: passInput,
          })
          if (isStale()) return false
          pendingClaimRef.current = null
          setCanRetryNetwork(false)
          if (data.ackRequired) {
            sendClaimAck(claimedId, claimToken)
          }
          scrubbedKeyCache.delete(meta.id)
          scrubDropUrlToCleanRoot()
          revokeRevealedUrls()
          setRevealed({
            text: envelope.text,
            label: envelope.label,
            files: [],
            burned: data.burned,
            remainingReads: data.remainingReads,
            kind: 'burn',
          })
        } else {
          const envelope = await decryptPickupSecret({
            code: meta.pickupCode ?? lookupCodeInput,
            ciphertext: data.ciphertext,
            iv: data.iv,
            salt: data.salt ?? '',
            passphrase: passInput,
          })
          if (isStale()) return false
          pendingClaimRef.current = null
          setCanRetryNetwork(false)
          if (data.ackRequired) {
            sendClaimAck(claimedId, claimToken)
          }
          scrubDropUrlToCleanRoot()
          revokeRevealedUrls()
          setRevealed({
            text: envelope.text,
            label: envelope.label,
            files: [],
            burned: data.burned,
            remainingReads: data.remainingReads,
            kind: 'pickup',
          })
        }
        setWipedScreen(false)
        setPeekMeta(null)
        setOpenPassphrase('')
        trackToolOutput('complete', 'drop')
        return true
      } catch {
        if (isStale()) return false
        if (data.ackRequired) {
          sendClaimAck(claimedId, claimToken)
        }
        pendingClaimRef.current = null
        setCanRetryNetwork(false)
        setOpenError(copy.wrongPassErr)
        if (data.burned) {
          setPeekMeta(null)
        } else {
          setPeekMeta((prev) =>
            prev ? { ...prev, remainingReads: data.remainingReads } : null,
          )
        }
        return false
      }
    },
    [
      buildRevealedFiles,
      copy.cryptoUnavailableErr,
      copy.missingFragmentErr,
      copy.networkRetryErr,
      copy.notFoundErr,
      copy.rateLimitErr,
      copy.wrongPassBurnedErr,
      copy.wrongPassErr,
      copy.wrongPassRetryErr,
      getOrCreateClaimToken,
      lookupCodeInput,
      revokeRevealedUrls,
      sendClaimAck,
    ],
  )

  const peekDropById = useCallback(
    async (id: string, pickupCode?: string, keyFragment?: string) => {
      const seq = ++openRequestSeqRef.current
      pendingClaimRef.current = null
      setCanRetryNetwork(false)
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      setWipedScreen(false)
      try {
        const res = await fetch(`/api/drop?id=${encodeURIComponent(id)}`)
        if (seq !== openRequestSeqRef.current) return
        if (res.status === 429) {
          setOpenError(copy.rateLimitErr)
          return
        }
        if (!res.ok) {
          setOpenError(copy.notFoundErr)
          return
        }
        const data = (await res.json()) as PeekedDropMeta
        if (seq !== openRequestSeqRef.current) return
        setPeekMeta({ ...data, pickupCode, keyFragment })
      } catch {
        if (seq === openRequestSeqRef.current) setOpenError(copy.notFoundErr)
      } finally {
        if (seq === openRequestSeqRef.current) setOpenBusy(false)
      }
    },
    [copy.notFoundErr, copy.rateLimitErr],
  )

  const fetchPickupMeta = useCallback(
    async (clean: string): Promise<{ meta: PeekedDropMeta | null; rateLimited?: boolean }> => {
      if (isWebCryptoAvailable()) {
        const e2eeId = await derivePickupLookupId(clean)
        const res = await fetch(`/api/drop?id=${encodeURIComponent(e2eeId)}`)
        if (res.status === 429) return { meta: null, rateLimited: true }
        if (res.ok) {
          const data = (await res.json()) as PeekedDropMeta
          return { meta: { ...data, pickupCode: clean } }
        }
      }
      const rawRes = await fetch(`/api/drop?id=${encodeURIComponent(`raw_${clean}`)}`)
      if (rawRes.status === 429) return { meta: null, rateLimited: true }
      if (rawRes.ok) {
        const data = (await rawRes.json()) as PeekedDropMeta
        return { meta: { ...data, pickupCode: clean } }
      }
      return { meta: null }
    },
    [],
  )

  const peekPickupCode = useCallback(
    async (rawCode: string) => {
      const clean = normalizePickupCode(rawCode)
      if (clean.length < 6) {
        setOpenError(copy.notFoundErr)
        return
      }
      const seq = ++openRequestSeqRef.current
      pendingClaimRef.current = null
      setCanRetryNetwork(false)
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      setWipedScreen(false)
      try {
        const { meta, rateLimited } = await fetchPickupMeta(clean)
        if (seq !== openRequestSeqRef.current) return
        if (rateLimited) {
          setOpenError(copy.rateLimitErr)
          return
        }
        if (!meta) {
          setOpenError(copy.notFoundErr)
          return
        }
        setPeekMeta(meta)
      } catch {
        if (seq === openRequestSeqRef.current) setOpenError(copy.notFoundErr)
      } finally {
        if (seq === openRequestSeqRef.current) setOpenBusy(false)
      }
    },
    [copy.notFoundErr, copy.rateLimitErr, fetchPickupMeta],
  )

  const retrievePickupCodeDirect = useCallback(
    async (rawCode: string) => {
      const clean = normalizePickupCode(rawCode)
      if (clean.length < 6) {
        setOpenError(copy.notFoundErr)
        return
      }
      const seq = ++openRequestSeqRef.current
      pendingClaimRef.current = null
      setCanRetryNetwork(false)
      setOpenBusy(true)
      setOpenError(null)
      setPeekMeta(null)
      setRevealed(null)
      setWipedScreen(false)
      try {
        const { meta, rateLimited } = await fetchPickupMeta(clean)
        if (seq !== openRequestSeqRef.current) return
        if (rateLimited) {
          setOpenError(copy.rateLimitErr)
          return
        }
        if (!meta) {
          setOpenError(copy.notFoundErr)
          return
        }
        if (meta.hasPassphrase) {
          setPeekMeta(meta)
          return
        }
        setPeekMeta(meta)
        await claimAndDecrypt(meta, '', seq)
      } catch {
        if (seq === openRequestSeqRef.current) setOpenError(copy.notFoundErr)
      } finally {
        if (seq === openRequestSeqRef.current) setOpenBusy(false)
      }
    },
    [claimAndDecrypt, copy.notFoundErr, copy.rateLimitErr, fetchPickupMeta],
  )

  const handleResetOpen = useCallback(
    (showWipedBanner = false) => {
      openRequestSeqRef.current++
      lastAutoTriggeredCodeRef.current = ''
      pendingClaimRef.current = null
      setCanRetryNetwork(false)
      revokeRevealedUrls()
      setLookupCodeInput('')
      setOpenPassphrase('')
      setPeekMeta(null)
      setRevealed(null)
      setLightboxUrl(null)
      setOpenError(null)
      setOpenBusy(false)
      setWipedScreen(showWipedBanner)
      if (
        typeof window !== 'undefined' &&
        (window.location.search || window.location.hash)
      ) {
        void navigate({ to: '/drop', replace: true })
      }
      if (!showWipedBanner) {
        window.setTimeout(() => codeInputRef.current?.focus(), 0)
      }
    },
    [navigate, revokeRevealedUrls],
  )

  const handlePickupInputChange = useCallback(
    (rawValue: string) => {
      setWipedScreen(false)
      const parsedLink = parseDropPasteInput(rawValue)
      if (parsedLink) {
        setTab('open')
        if (parsedLink.type === 'pickup') {
          setLookupCodeInput(formatPickupCode(parsedLink.code))
          lastAutoTriggeredCodeRef.current = parsedLink.code
          void retrievePickupCodeDirect(parsedLink.code)
        } else {
          setLookupCodeInput('')
          lastAutoTriggeredCodeRef.current = ''
          void peekDropById(parsedLink.id, undefined, parsedLink.keyFragment)
        }
        return
      }

      const clean = normalizePickupCode(rawValue)
      const formatted = formatPickupCode(clean)
      setLookupCodeInput(formatted)
      if (clean.length < 6) {
        lastAutoTriggeredCodeRef.current = ''
        setOpenError(null)
      } else if (clean.length === 6 && lastAutoTriggeredCodeRef.current !== clean) {
        lastAutoTriggeredCodeRef.current = clean
        void retrievePickupCodeDirect(clean)
      }
    },
    [peekDropById, retrievePickupCodeDirect],
  )

  // Auto-peek on ?id=... or ?code=... URL arrival (and immediately scrub #k= from address bar!)
  useEffect(() => {
    if (initialId) {
      setTab('open')
      const keyFrag = consumeKeyFromHash(initialId)
      void peekDropById(initialId, undefined, keyFrag || undefined)
    } else if (initialCode) {
      setTab('open')
      setLookupCodeInput(formatPickupCode(initialCode))
      lastAutoTriggeredCodeRef.current = normalizePickupCode(initialCode)
      void peekPickupCode(initialCode)
    }
  }, [initialId, initialCode, peekDropById, peekPickupCode])

  const textByteCount = useMemo(
    () => new TextEncoder().encode(secretText).byteLength,
    [secretText],
  )
  const filesByteCount = useMemo(
    () => attachments.reduce((sum, item) => sum + item.preparedSize, 0),
    [attachments],
  )
  const totalPayloadBytes = textByteCount + filesByteCount
  const isOverLimit = totalPayloadBytes > MAX_DROP_PAYLOAD_BYTES
  const hasAnyContent = Boolean(secretText.trim() || attachments.length > 0)

  const handleSealEnvelope = async () => {
    setComposeError(null)
    if (!hasAnyContent) {
      setComposeError(copy.emptyPayloadErr)
      return
    }
    if (isOverLimit) {
      setComposeError(copy.tooLargeErr)
      return
    }
    if (isPreparingImages) return

    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'

    setBusy(true)
    setLiveStatus('waiting')
    try {
      // Optional geek raw curl mode (text-only)
      if (rawCurlMode && attachments.length === 0) {
        if (textByteCount > 64 * 1024) {
          setComposeError(copy.tooLargeErr)
          return
        }
        const res = await fetch('/api/drop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create',
            kind: 'raw',
            text: secretText,
            maxReads,
            ttlMs: Math.min(Number(ttlMs), 10 * 60 * 1000),
          }),
        })
        const data = (await res.json()) as {
          id?: string
          code?: string
          deleteToken?: string
          maxReads?: number
          expiresAt?: number
          error?: string
        }
        if (!res.ok || !data.id || !data.code || !data.deleteToken) {
          setComposeError(data.error || 'Failed to create drop')
          return
        }
        setCreatedEnvelope({
          id: data.id,
          mode: 'raw',
          keyFragment: null,
          shareUrl: `${origin}/drop?code=${data.code}`,
          deleteToken: data.deleteToken,
          maxReads: data.maxReads ?? maxReads,
          remainingReads: data.maxReads ?? maxReads,
          expiresAt: data.expiresAt ?? Date.now() + Math.min(Number(ttlMs), 10 * 60 * 1000),
          hasPassphrase: false,
          pickupCode: data.code,
          curlCmd: `curl -s "${origin}/api/drop?raw=${data.code}"`,
          summaryText: true,
          summaryImages: 0,
          summaryFiles: 0,
        })
        setSecretText('')
        setLabelText('')
        trackToolOutput('complete', 'drop')
        return
      }

      if (!isWebCryptoAvailable()) {
        setComposeError(copy.cryptoUnavailableErr)
        return
      }

      // Pack & encrypt all text + files locally into a single v2 binary blob
      const fileEntries: DropFileEntry[] = await Promise.all(
        attachments.map(async (item) => {
          const buf = await item.preparedBlob.arrayBuffer()
          return {
            name: item.name,
            type: item.type,
            size: buf.byteLength,
            bytes: new Uint8Array(buf),
          }
        }),
      )

      const sealed = await encryptEnvelopeV2({
        text: secretText,
        label: labelText,
        files: fileEntries,
        passphrase,
      })

      const form = new FormData()
      form.append(
        'meta',
        JSON.stringify({
          iv: sealed.iv,
          salt: sealed.salt,
          passVerifier: sealed.passVerifier,
          hasPassphrase: sealed.hasPassphrase,
          sizeBytes: sealed.sizeBytes,
          maxReads,
          ttlMs: Number(ttlMs),
        }),
      )
      const blobBuf = new ArrayBuffer(sealed.cipherBytes.byteLength)
      new Uint8Array(blobBuf).set(sealed.cipherBytes)
      form.append('blob', new Blob([blobBuf], { type: 'application/octet-stream' }), 'drop.bin')

      const res = await fetch('/api/drop', {
        method: 'POST',
        body: form,
      })
      const data = (await res.json()) as {
        id?: string
        deleteToken?: string
        maxReads?: number
        expiresAt?: number
        error?: string
      }
      if (!res.ok || !data.id || !data.deleteToken) {
        setComposeError(data.error || 'Failed to seal envelope')
        return
      }

      const imageCount = attachments.filter((a) => a.isImage).length
      const otherCount = attachments.length - imageCount

      setCreatedEnvelope({
        id: data.id,
        mode: 'v2',
        keyFragment: sealed.keyFragment,
        shareUrl: `${origin}/drop?id=${encodeURIComponent(data.id)}#k=${sealed.keyFragment}`,
        deleteToken: data.deleteToken,
        maxReads: data.maxReads ?? maxReads,
        remainingReads: data.maxReads ?? maxReads,
        expiresAt: data.expiresAt ?? Date.now() + Number(ttlMs),
        hasPassphrase: sealed.hasPassphrase,
        pickupCode: null,
        curlCmd: null,
        summaryText: Boolean(secretText.trim()),
        summaryImages: imageCount,
        summaryFiles: otherCount,
      })
      setSecretText('')
      setPassphrase('')
      setShowComposePin(false)
      setActiveRulePanel(null)
      setLabelText('')
      clearAllDraftAttachments()
      trackToolOutput('complete', 'drop')
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        setComposeError(copy.tooLargeErr)
      } else {
        setComposeError('Failed to encrypt or upload envelope.')
      }
    } finally {
      setBusy(false)
    }
  }

  const handleAttachPickupCode = async () => {
    if (!createdEnvelope || !createdEnvelope.keyFragment || liveStatus !== 'waiting') return
    if (attachingPickup || createdEnvelope.pickupCode) return
    setAttachingPickup(true)
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generatePickupCode()
        const wrapped = await wrapKeyWithPickupCode({
          keyFragment: createdEnvelope.keyFragment,
          code,
        })
        const res = await fetch('/api/drop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'attach_pickup',
            id: createdEnvelope.id,
            deleteToken: createdEnvelope.deleteToken,
            pickupLookupId: wrapped.pickupLookupId,
            wrappedKey: wrapped.wrappedKey,
            wrappedIv: wrapped.wrappedIv,
            pickupSalt: wrapped.pickupSalt,
          }),
        })
        if (res.status === 409) continue
        if (res.ok) {
          setCreatedEnvelope((prev) => (prev ? { ...prev, pickupCode: code } : prev))
          return
        }
        if (res.status === 404) {
          setLiveStatus('burned')
          return
        }
        break
      }
    } catch {
      // ignore
    } finally {
      setAttachingPickup(false)
    }
  }

  const handleRevokeEnvelope = async () => {
    if (!createdEnvelope) return
    try {
      await fetch('/api/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          id: createdEnvelope.id,
          deleteToken: createdEnvelope.deleteToken,
        }),
      })
      setLiveStatus('deleted')
    } catch {
      // ignore
    }
  }

  const handleRevealClaim = async () => {
    if (!peekMeta) return
    setOpenError(null)
    setOpenBusy(true)
    try {
      await claimAndDecrypt(peekMeta, openPassphrase)
    } catch {
      setOpenError(copy.notFoundErr)
    } finally {
      setOpenBusy(false)
    }
  }

  const handleDownloadRevealedText = () => {
    if (!revealed?.text) return
    const safeName = (revealed.label || 'private-drop')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 48)
    const fileName = safeName.includes('.') ? safeName : `${safeName}.txt`
    downloadBlob(new Blob([revealed.text], { type: 'text/plain;charset=utf-8' }), fileName, {
      unique: false,
    })
  }

  const activeTtlKey =
    TTL_OPTIONS_E2EE.find((o) => o.value === ttlMs)?.key ?? 'h1'
  const quickCopyLines = useMemo(
    () => (revealed?.text ? extractQuickCopyLines(revealed.text) : []),
    [revealed?.text],
  )
  const revealedImages = useMemo(
    () => (revealed?.files ?? []).filter((f) => f.isImage),
    [revealed?.files],
  )
  const revealedOtherFiles = useMemo(
    () => (revealed?.files ?? []).filter((f) => !f.isImage),
    [revealed?.files],
  )

  const originForShare =
    typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'
  const dropPageUrl = `${originForShare}/drop`

  const linkMsgPresets = useMemo(
    () =>
      createdEnvelope
        ? copy.linkMsgPresets(createdEnvelope.maxReads, createdEnvelope.hasPassphrase)
        : [],
    [copy, createdEnvelope?.hasPassphrase, createdEnvelope?.maxReads, createdEnvelope],
  )
  const defaultLinkNote = linkMsgPresets[0]?.text ?? ''
  const activeLinkNote = customLinkNote ?? defaultLinkNote
  const isLinkNoteCustom = customLinkNote !== null && customLinkNote !== defaultLinkNote
  const assembledLinkMessage = useMemo(() => {
    if (!createdEnvelope) return ''
    const note = activeLinkNote.trim()
    return note ? `${note}\n${createdEnvelope.shareUrl}` : createdEnvelope.shareUrl
  }, [activeLinkNote, createdEnvelope])

  const formattedPickupCode = createdEnvelope?.pickupCode
    ? formatPickupCode(createdEnvelope.pickupCode)
    : ''
  const pickupMsgPresets = useMemo(
    () =>
      createdEnvelope
        ? copy.pickupMsgPresets(createdEnvelope.maxReads, createdEnvelope.hasPassphrase)
        : [],
    [copy, createdEnvelope?.hasPassphrase, createdEnvelope?.maxReads, createdEnvelope],
  )
  const defaultPickupNote = pickupMsgPresets[0]?.text ?? ''
  const activePickupNote = customPickupNote ?? defaultPickupNote
  const isPickupNoteCustom = customPickupNote !== null && customPickupNote !== defaultPickupNote
  const pickupTailText = formattedPickupCode
    ? copy.pickupTailLine(dropPageUrl, formattedPickupCode)
    : ''
  const assembledPickupMessage = useMemo(() => {
    if (!formattedPickupCode) return ''
    const note = activePickupNote.trim()
    return note ? `${note}\n${pickupTailText}` : pickupTailText
  }, [activePickupNote, formattedPickupCode, pickupTailText])

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{copy.backCatalog}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <ToolBadge tone="accent">
            <Lock className="h-3 w-3" />
            <span>{copy.badgeLocalLock}</span>
          </ToolBadge>
          <ToolBadge tone="success">
            <Flame className="h-3 w-3" />
            <span>{copy.badgeAutoBurn}</span>
          </ToolBadge>
          <ToolBadge tone="neutral">
            <MessageSquare className="h-3 w-3" />
            <span>{copy.badgeWeChatReady}</span>
          </ToolBadge>
        </div>
      </div>

      {/* Calm Human Hero */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="pt-display flex items-center gap-2.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
              <Flame className="h-6 w-6 text-[var(--pt-accent)]" />
              <span>{copy.title}</span>
            </h1>
          </div>

          {/* Clean 2-way switch */}
          <div
            className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-1"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <button
              type="button"
              onClick={() => {
                setTab('send')
                setComposeError(null)
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'send'
                  ? 'bg-[var(--pt-accent)] text-white'
                  : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
              }`}
              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{copy.tabSend}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('open')
                setOpenError(null)
                setWipedScreen(false)
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'open'
                  ? 'bg-[var(--pt-accent)] text-white'
                  : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]'
              }`}
              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{copy.tabOpen}</span>
            </button>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TAB 1: SEND ENVELOPE                                                  */}
      {/* ===================================================================== */}
      {tab === 'send' && (
        <>
          {createdEnvelope ? (
            <ToolPanel
              title={copy.resultTitle}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCreatedEnvelope(null)
                    setLiveStatus('waiting')
                    setComposeError(null)
                  }}
                >
                  <span>{copy.newEnvelopeBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-5">
                {/* Live Receipt Status Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border px-4 py-3 text-xs font-semibold ${
                    liveStatus === 'burned'
                      ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                      : liveStatus === 'deleted' || liveStatus === 'expired'
                        ? 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                        : 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center gap-2">
                    {liveStatus === 'burned' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    ) : liveStatus === 'deleted' || liveStatus === 'expired' ? (
                      <Trash2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                    )}
                    <span>
                      {liveStatus === 'burned'
                        ? copy.statusBurned
                        : liveStatus === 'claiming'
                          ? copy.statusClaiming
                          : liveStatus === 'deleted'
                            ? copy.statusDeleted
                            : liveStatus === 'expired'
                              ? copy.statusExpired
                              : copy.statusWaiting(
                                  Math.max(
                                    1,
                                    Math.round((createdEnvelope.expiresAt - Date.now()) / 60000),
                                  ),
                                  createdEnvelope.remainingReads,
                                )}
                    </span>
                  </div>

                  {(liveStatus === 'waiting' || liveStatus === 'claiming') && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleRevokeEnvelope()}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                      <span className="text-[var(--pt-danger)]">{copy.revokeBtn}</span>
                    </ToolButton>
                  )}
                </div>

                {liveStatus === 'waiting' && (
                  <div className="grid gap-5 md:grid-cols-[1fr_auto]">
                    <div className="min-w-0 space-y-4">
                      {/* Transparent Share Message Preview + Protected Link Card */}
                      <div
                        className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] px-3.5 py-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                            <MessageSquare className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                            <span>{copy.linkMsgPreviewLabel}</span>
                            {isLinkNoteCustom && (
                              <span
                                className="border border-[var(--pt-accent)]/40 bg-[var(--pt-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--pt-accent)]"
                                style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                              >
                                {copy.customTag}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {isLinkNoteCustom && (
                              <button
                                type="button"
                                onClick={() => setCustomLinkNote(null)}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>{copy.resetMsgBtn}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingLinkNote((v) => !v)}
                              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-accent)] transition-opacity hover:opacity-80"
                            >
                              {editingLinkNote ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>{copy.doneEditBtn}</span>
                                </>
                              ) : (
                                <>
                                  <Pencil className="h-3 w-3" />
                                  <span>{copy.editMsgBtn}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="px-3.5 py-2.5">
                          {editingLinkNote ? (
                            <div className="space-y-2">
                              <textarea
                                ref={linkNoteInputRef}
                                rows={2}
                                maxLength={280}
                                value={activeLinkNote}
                                onChange={(e) => setCustomLinkNote(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setEditingLinkNote(false)
                                }}
                                placeholder={copy.linkMsgPlaceholder}
                                className="pt-textarea w-full resize-none px-2.5 py-2 text-xs leading-relaxed"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {linkMsgPresets.map((preset) => {
                                    const active = activeLinkNote === preset.text
                                    return (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() =>
                                          setCustomLinkNote(
                                            preset.id === 'standard' ? null : preset.text,
                                          )
                                        }
                                        className={`cursor-pointer border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                          active
                                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                            : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                                        }`}
                                        style={{
                                          borderRadius: 'calc(var(--pt-radius-input) - 2px)',
                                        }}
                                      >
                                        {preset.label}
                                      </button>
                                    )
                                  })}
                                </div>
                                <span className="text-[11px] text-[var(--pt-ink-muted)]">
                                  {copy.protectedLinkHint}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingLinkNote(true)}
                              className="w-full cursor-text text-left text-xs leading-relaxed transition-opacity hover:opacity-80"
                            >
                              {activeLinkNote.trim() ? (
                                <span className="whitespace-pre-wrap text-[var(--pt-ink)]">
                                  {activeLinkNote}
                                </span>
                              ) : (
                                <span className="italic text-[var(--pt-ink-muted)]">
                                  {copy.emptyNoteFallbackLink}
                                </span>
                              )}
                            </button>
                          )}
                        </div>

                        {/* Locked encrypted URL footer */}
                        <div className="flex items-start gap-2 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3.5 py-2">
                          <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                          <span className="break-all pt-mono text-[11px] text-[var(--pt-ink-soft)]">
                            {createdEnvelope.shareUrl}
                          </span>
                        </div>
                      </div>

                      {/* Primary 1-click actions */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <ToolButton
                          variant="primary"
                          onClick={() => void handleCopy(assembledLinkMessage, 'wechat-msg')}
                        >
                          {copiedKey === 'wechat-msg' ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <MessageSquare className="h-4 w-4" />
                          )}
                          <span>
                            {copiedKey === 'wechat-msg' ? copy.copiedMsg : copy.copyWeChatBtn}
                          </span>
                        </ToolButton>

                        <ToolButton
                          variant="secondary"
                          onClick={() => void handleCopy(createdEnvelope.shareUrl, 'raw-url')}
                        >
                          {copiedKey === 'raw-url' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedKey === 'raw-url' ? copy.copiedLink : copy.copyLinkBtn}
                          </span>
                        </ToolButton>
                      </div>

                      {/* Optional 1-click 6-char pickup code attachment */}
                      {createdEnvelope.mode === 'v2' && (
                        <div
                          className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {createdEnvelope.pickupCode ? (
                            <div className="space-y-3">
                              <div className="text-xs font-semibold text-[var(--pt-ink-soft)]">
                                {copy.pickupCodeTitle}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <span className="pt-mono text-2xl font-extrabold tracking-[0.22em] text-[var(--pt-accent)]">
                                  {formattedPickupCode}
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  <ToolButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                      void handleCopy(formattedPickupCode, 'pickup-code')
                                    }
                                  >
                                    {copiedKey === 'pickup-code' ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      {copiedKey === 'pickup-code'
                                        ? copy.copiedCode
                                        : copy.copyCodeBtn}
                                    </span>
                                  </ToolButton>
                                  <ToolButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                      void handleCopy(assembledPickupMessage, 'pickup-msg')
                                    }
                                  >
                                    {copiedKey === 'pickup-msg' ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <MessageSquare className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      {copiedKey === 'pickup-msg'
                                        ? copy.copiedCodeMsg
                                        : copy.copyCodeWeChatBtn}
                                    </span>
                                  </ToolButton>
                                </div>
                              </div>

                              {/* Compact pickup message preview + on-demand inline edit */}
                              <div
                                className="overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)]"
                                style={{ borderRadius: 'calc(var(--pt-radius-input) - 1px)' }}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] px-3 py-1.5">
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                                    <span>{copy.pickupMsgPreviewLabel}</span>
                                    {isPickupNoteCustom && (
                                      <span
                                        className="border border-[var(--pt-accent)]/40 bg-[var(--pt-surface-alt)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--pt-accent)]"
                                        style={{
                                          borderRadius: 'calc(var(--pt-radius-input) - 2px)',
                                        }}
                                      >
                                        {copy.customTag}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {isPickupNoteCustom && (
                                      <button
                                        type="button"
                                        onClick={() => setCustomPickupNote(null)}
                                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        <span>{copy.resetMsgBtn}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingPickupNote((v) => !v)}
                                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--pt-accent)] transition-opacity hover:opacity-80"
                                    >
                                      {editingPickupNote ? (
                                        <>
                                          <Check className="h-3 w-3" />
                                          <span>{copy.doneEditBtn}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Pencil className="h-3 w-3" />
                                          <span>{copy.editMsgBtn}</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>

                                <div className="px-3 py-2">
                                  {editingPickupNote ? (
                                    <div className="space-y-2">
                                      <textarea
                                        ref={pickupNoteInputRef}
                                        rows={2}
                                        maxLength={280}
                                        value={activePickupNote}
                                        onChange={(e) => setCustomPickupNote(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Escape') setEditingPickupNote(false)
                                        }}
                                        placeholder={copy.pickupMsgPlaceholder}
                                        className="pt-textarea w-full resize-none px-2.5 py-2 text-xs leading-relaxed"
                                      />
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {pickupMsgPresets.map((preset) => {
                                            const active = activePickupNote === preset.text
                                            return (
                                              <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() =>
                                                  setCustomPickupNote(
                                                    preset.id === 'standard'
                                                      ? null
                                                      : preset.text,
                                                  )
                                                }
                                                className={`cursor-pointer border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                                  active
                                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                                                }`}
                                                style={{
                                                  borderRadius:
                                                    'calc(var(--pt-radius-input) - 2px)',
                                                }}
                                              >
                                                {preset.label}
                                              </button>
                                            )
                                          })}
                                        </div>
                                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                                          {copy.protectedPickupHint}
                                        </span>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setEditingPickupNote(true)}
                                      className="w-full cursor-text text-left text-xs leading-relaxed transition-opacity hover:opacity-80"
                                    >
                                      {activePickupNote.trim() ? (
                                        <span className="whitespace-pre-wrap text-[var(--pt-ink-soft)]">
                                          {activePickupNote}
                                        </span>
                                      ) : (
                                        <span className="italic text-[var(--pt-ink-muted)]">
                                          {copy.emptyNoteFallbackPickup}
                                        </span>
                                      )}
                                    </button>
                                  )}
                                </div>

                                {/* Protected current page link + pickup code footer */}
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                                  <span className="inline-flex items-center gap-1 break-all">
                                    <Link2 className="h-3 w-3 shrink-0" />
                                    <span>{dropPageUrl}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--pt-ink-soft)]">
                                    <KeyRound className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                                    <span>{formattedPickupCode}</span>
                                  </span>
                                </div>
                              </div>
                              {!createdEnvelope.hasPassphrase && (
                                <p className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                                  {copy.pickupSecurityTipNoPin}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <span className="text-xs text-[var(--pt-ink-soft)]">
                                {copy.genPickupPrompt}
                              </span>
                              <ToolButton
                                variant="secondary"
                                size="sm"
                                disabled={attachingPickup}
                                onClick={() => void handleAttachPickupCode()}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>
                                  {attachingPickup
                                    ? copy.generatingPickupBtn
                                    : copy.genPickupBtn}
                                </span>
                              </ToolButton>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Terminal curl box when created in geek raw mode */}
                      {createdEnvelope.curlCmd && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="pt-label flex items-center gap-1.5">
                              <Terminal className="h-3 w-3" />
                              <span>Terminal curl</span>
                            </span>
                            <ToolButton
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                void handleCopy(createdEnvelope.curlCmd ?? '', 'curl')
                              }
                            >
                              {copiedKey === 'curl' ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedKey === 'curl' ? copy.copied : copy.copyCurlBtn}
                              </span>
                            </ToolButton>
                          </div>
                          <pre
                            className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 pt-mono text-xs text-[var(--pt-ink)]"
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            {createdEnvelope.curlCmd}
                          </pre>
                        </div>
                      )}

                      <p className="text-xs text-[var(--pt-ink-muted)]">
                        {copy.zeroKnowledgeNote}
                      </p>
                    </div>

                    {qrDataUrl && (
                      <div className="flex flex-col items-center gap-2 self-start">
                        <img
                          src={qrDataUrl}
                          alt={copy.shareQrLabel}
                          className="h-36 w-36 border border-[var(--pt-border)] bg-white p-2"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        />
                        <span className="text-xs text-[var(--pt-ink-muted)]">
                          {copy.shareQrLabel}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </ToolPanel>
          ) : (
            <ToolPanel>
              <div
                className={`space-y-4 transition-colors ${
                  isDragging
                    ? 'ring-2 ring-[var(--pt-accent)] ring-offset-4 ring-offset-[var(--pt-surface)]'
                    : ''
                }`}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (!isDragging) setIsDragging(true)
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                  setIsDragging(false)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                    addFilesToDraft(e.dataTransfer.files)
                  }
                }}
              >
                {/* Unified Envelope Input Box */}
                <div className="relative">
                  <ToolTextarea
                    rows={6}
                    value={secretText}
                    onChange={(e) => {
                      setSecretText(e.target.value)
                      if (composeError) setComposeError(null)
                    }}
                    placeholder={copy.composePlaceholder}
                    className="text-sm leading-relaxed"
                  />
                  {isDragging && (
                    <div
                      className="pointer-events-none absolute inset-0 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/90 text-sm font-semibold text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {copy.dropHereHint}
                    </div>
                  )}
                </div>

                {/* Attachment Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          addFilesToDraft(e.target.files)
                        }
                        e.target.value = ''
                      }}
                    />
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={attachments.length >= MAX_DROP_FILES}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>{copy.addFileBtn}</span>
                    </ToolButton>
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.maxFilesNotice(MAX_DROP_FILES)}
                    </span>
                  </div>

                  <span
                    className={`pt-mono text-xs font-semibold ${
                      isOverLimit ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {copy.capacityLabel(formatBytes(totalPayloadBytes), '5 MB')}
                  </span>
                </div>

                {/* Attached Files Preview Strip (hidden when empty) */}
                {attachments.length > 0 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {attachments.map((item) => (
                        <div
                          key={item.uid}
                          className="flex items-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {item.isImage && item.previewUrl ? (
                            <button
                              type="button"
                              onClick={() => setRedactingUid(item.uid)}
                              title={copy.redactBtn}
                              className="group relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden border border-[var(--pt-border-subtle)] bg-white"
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              <img
                                src={item.previewUrl}
                                alt={item.name}
                                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                              />
                            </button>
                          ) : (
                            <div
                              className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)]"
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              <FileText className="h-5 w-5" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {item.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pt-ink-muted)]">
                              {item.processing ? (
                                <span>{copy.processingLabel}</span>
                              ) : (
                                <>
                                  <span className="pt-mono">
                                    {item.isImage && item.originalSize > item.preparedSize * 1.15
                                      ? `${formatBytes(item.originalSize)} → ${formatBytes(item.preparedSize)}`
                                      : formatBytes(item.preparedSize)}
                                  </span>
                                  {item.metadataStripped && (
                                    <span className="text-[var(--pt-success)]">
                                      · {copy.exifStrippedShort}
                                    </span>
                                  )}
                                  {item.redacted && (
                                    <span className="font-semibold text-[var(--pt-accent)]">
                                      · {copy.redactedShort}
                                    </span>
                                  )}
                                  {item.watermarked && (
                                    <span className="text-[var(--pt-accent)]">
                                      · {copy.watermarkedShort}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {item.isImage && (
                              <button
                                type="button"
                                onClick={() => setRedactingUid(item.uid)}
                                className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 text-[11px] font-semibold transition-colors ${
                                  item.redacted
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                                }`}
                                style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                              >
                                <Eraser className="h-3 w-3" />
                                <span>{copy.redactBtn}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeDraftAttachment(item.uid)}
                              className="cursor-pointer p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-danger)]"
                              aria-label="Remove file"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Smart Photo Privacy & Anti-Misuse Watermark Bar (only when images attached) */}
                    {hasImages && (
                      <div
                        className="space-y-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <ToolToggle
                            checked={watermarkEnabled}
                            onChange={(checked) => {
                              setWatermarkEnabled(checked)
                              if (checked && !watermarkText.trim()) {
                                setWatermarkText(copy.watermarkPlaceholder)
                              }
                            }}
                            label={copy.watermarkToggle}
                          />
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--pt-success)]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{copy.photoExifStripped}</span>
                          </span>
                        </div>

                        {watermarkEnabled && (
                          <div className="space-y-2 pt-1">
                            <ToolInput
                              value={watermarkText}
                              onChange={(e) => setWatermarkText(e.target.value)}
                              placeholder={copy.watermarkPlaceholder}
                              maxLength={48}
                            />
                            <div className="flex flex-wrap items-center gap-1.5">
                              {copy.watermarkPresets.map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => setWatermarkText(preset.value)}
                                  className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                                >
                                  <Sparkles className="h-3 w-3" />
                                  <span>{preset.label}</span>
                                </button>
                              ))}
                              <button
                                type="button"
                                aria-pressed={watermarkIncludeDate}
                                onClick={() => setWatermarkIncludeDate((v) => !v)}
                                className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  watermarkIncludeDate
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                                }`}
                                style={{ borderRadius: 'var(--pt-radius-input)' }}
                              >
                                <Calendar className="h-3 w-3" />
                                <span>
                                  {copy.watermarkDateToggle} ({todayYmd})
                                </span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Direct-Manipulation Rule Chips (Zero Dropdowns!) */}
                <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Chip 1: View Limit */}
                      <button
                        type="button"
                        aria-expanded={activeRulePanel === 'reads'}
                        onClick={() =>
                          setActiveRulePanel((prev) => (prev === 'reads' ? null : 'reads'))
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          activeRulePanel === 'reads'
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                            : maxReads !== 1
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Flame className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {maxReads <= 1
                            ? copy.policySummaryBurnOnce
                            : copy.policySummaryViews(maxReads)}
                        </span>
                      </button>

                      {/* Chip 2: Auto-Expire TTL */}
                      <button
                        type="button"
                        aria-expanded={activeRulePanel === 'ttl'}
                        onClick={() =>
                          setActiveRulePanel((prev) => (prev === 'ttl' ? null : 'ttl'))
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          activeRulePanel === 'ttl'
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                            : ttlMs !== String(60 * 60 * 1000)
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.policySummaryTtl(copy.ttlNames[activeTtlKey])}</span>
                      </button>

                      {/* Chip 3: Optional PIN */}
                      {!rawCurlMode && (
                        <button
                          type="button"
                          aria-expanded={activeRulePanel === 'pin'}
                          onClick={() =>
                            setActiveRulePanel((prev) => (prev === 'pin' ? null : 'pin'))
                          }
                          className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                            activeRulePanel === 'pin'
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                              : passphrase.trim()
                                ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {passphrase.trim() ? copy.policyPinActive : copy.policyPinAdd}
                          </span>
                        </button>
                      )}

                      {rawCurlMode && (
                        <ToolBadge tone="accent">
                          <Terminal className="h-3 w-3" />
                          <span>{copy.policyCurlActive}</span>
                        </ToolBadge>
                      )}
                    </div>

                    {/* Subtle More Options (Title + Geek curl) */}
                    <button
                      type="button"
                      aria-expanded={activeRulePanel === 'extra'}
                      onClick={() =>
                        setActiveRulePanel((prev) => (prev === 'extra' ? null : 'extra'))
                      }
                      className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs font-semibold transition-colors ${
                        activeRulePanel === 'extra' || labelText.trim() || rawCurlMode
                          ? 'text-[var(--pt-accent)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>
                        {activeRulePanel === 'extra'
                          ? copy.moreOptionsHide
                          : copy.moreOptionsShow}
                      </span>
                    </button>
                  </div>

                  {/* Inline Segmented Control: View Limit */}
                  {activeRulePanel === 'reads' && (
                    <div
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="pt-label">{copy.readsLabel}</span>
                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                          {copy.readsHint}
                        </span>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label={copy.readsLabel}
                        className="grid grid-cols-4 gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {READ_OPTIONS.map((n) => {
                          const active = maxReads === n
                          return (
                            <button
                              key={n}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setMaxReads(n)}
                              className={`min-h-[36px] cursor-pointer px-2 py-1.5 text-center text-xs font-semibold transition-all ${
                                active
                                  ? 'bg-[var(--pt-accent)] text-white shadow-sm'
                                  : 'text-[var(--pt-ink-soft)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]'
                              }`}
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              {copy.readsPill(n)}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Segmented Control: Auto-Expire TTL */}
                  {activeRulePanel === 'ttl' && (
                    <div
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="pt-label">{copy.ttlLabel}</span>
                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                          {rawCurlMode ? copy.ttlHintCurl : copy.ttlHint}
                        </span>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label={copy.ttlLabel}
                        className="grid grid-cols-4 gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {TTL_OPTIONS_E2EE.map((opt) => {
                          const active = ttlMs === opt.value
                          const disabled =
                            rawCurlMode && Number(opt.value) > 10 * 60 * 1000
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={disabled}
                              onClick={() => setTtlMs(opt.value)}
                              className={`min-h-[36px] cursor-pointer px-2 py-1.5 text-center text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-35 ${
                                active
                                  ? 'bg-[var(--pt-accent)] text-white shadow-sm'
                                  : 'text-[var(--pt-ink-soft)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]'
                              }`}
                              style={{ borderRadius: 'calc(var(--pt-radius-input) - 2px)' }}
                            >
                              {copy.ttlNames[opt.key]}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline PIN Input with Peek Toggle */}
                  {activeRulePanel === 'pin' && !rawCurlMode && (
                    <div
                      className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="pt-label">{copy.passphraseLabel}</span>
                        <span className="text-[11px] text-[var(--pt-ink-muted)]">
                          {copy.passphraseHint}
                        </span>
                      </div>
                      <div className="relative flex items-center">
                        <ToolInput
                          ref={composePinInputRef}
                          type={showComposePin ? 'text' : 'password'}
                          value={passphrase}
                          onChange={(e) => setPassphrase(e.target.value)}
                          placeholder={copy.passphrasePlaceholder}
                          autoComplete="new-password"
                          className="w-full pr-16"
                        />
                        <div className="absolute right-2 flex items-center gap-1">
                          {passphrase && (
                            <button
                              type="button"
                              onClick={() => setPassphrase('')}
                              aria-label={copy.clearPinAria}
                              className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowComposePin((v) => !v)}
                            aria-label={copy.togglePinAria}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                          >
                            {showComposePin ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Inline Extra Options (Label + Geek curl) */}
                  {activeRulePanel === 'extra' && (
                    <div
                      className="space-y-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {!rawCurlMode && (
                        <ToolField label={copy.titleLabel}>
                          <ToolInput
                            value={labelText}
                            onChange={(e) => setLabelText(e.target.value)}
                            placeholder={copy.titlePlaceholder}
                            maxLength={80}
                          />
                        </ToolField>
                      )}

                      <div className={rawCurlMode ? '' : 'border-t border-[var(--pt-border-subtle)] pt-2.5'}>
                        {attachments.length > 0 ? (
                          <p className="text-xs text-[var(--pt-ink-muted)]">
                            {copy.rawCurlDisabledWithFiles}
                          </p>
                        ) : (
                          <div className="space-y-2">
                            <ToolToggle
                              checked={rawCurlMode}
                              onChange={setRawCurlMode}
                              label={copy.rawCurlToggle}
                            />
                            {rawCurlMode && (
                              <p className="text-xs text-[var(--pt-ink-soft)]">
                                {copy.rawCurlWarn}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {composeError && (
                  <div
                    className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {composeError}
                  </div>
                )}

                {/* One Big Primary Action */}
                <div className="pt-1">
                  <ToolButton
                    variant="primary"
                    disabled={busy || isPreparingImages || !hasAnyContent || isOverLimit}
                    onClick={() => void handleSealEnvelope()}
                    className="w-full justify-center py-2.5 text-sm sm:w-auto sm:px-6"
                  >
                    <Lock className="h-4 w-4" />
                    <span>
                      {isPreparingImages
                        ? copy.preparingImagesBtn
                        : busy
                          ? copy.sealingBtn
                          : copy.sealBtn}
                    </span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: OPEN / RECEIVE ENVELOPE                                        */}
      {/* ===================================================================== */}
      {tab === 'open' && (
        <div className="space-y-5">
          {wipedScreen && (
            <ToolPanel>
              <div className="flex flex-wrap items-center justify-between gap-3 py-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pt-success)]">
                  <EyeOff className="h-4 w-4" />
                  <span>{copy.wipedNotice}</span>
                </div>
                <div className="flex gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setWipedScreen(false)
                      setTab('send')
                    }}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>{copy.tabSend}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => handleResetOpen(false)}
                  >
                    <span>{copy.retrieveAnotherBtn}</span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          )}

          {!peekMeta && !revealed && !wipedScreen && (
            <ToolPanel title={copy.openTitle}>
              <form
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault()
                  const clean = normalizePickupCode(lookupCodeInput)
                  if (clean.length === 6) {
                    lastAutoTriggeredCodeRef.current = clean
                    void retrievePickupCodeDirect(clean)
                  }
                }}
              >
                <ToolField
                  label={copy.openCodeLabel}
                  hint={copy.openCodeHint}
                  className="flex-1"
                >
                  <ToolInput
                    ref={codeInputRef}
                    value={lookupCodeInput}
                    onChange={(e) => handlePickupInputChange(e.target.value)}
                    placeholder={copy.openCodePlaceholder}
                    className="pt-mono text-base font-bold tracking-[0.2em] uppercase"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </ToolField>
                <ToolButton
                  type="submit"
                  variant="primary"
                  disabled={openBusy || normalizePickupCode(lookupCodeInput).length < 6}
                >
                  <Unlock className="h-4 w-4" />
                  <span>{openBusy ? copy.checkingBtn : copy.lookupBtn}</span>
                </ToolButton>
              </form>
              {openError && (
                <div
                  className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {openError}
                </div>
              )}
            </ToolPanel>
          )}

          {/* Sealed Envelope Gate (Link-preview safe!) */}
          {peekMeta && (
            <ToolPanel
              title={
                peekMeta.hasPassphrase ? copy.envelopeGatePinTitle : copy.envelopeGateTitle
              }
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleResetOpen(false)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.switchCodeBtn}</span>
                </ToolButton>
              }
            >
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!openBusy && (!peekMeta.hasPassphrase || openPassphrase.trim())) {
                    void handleRevealClaim()
                  }
                }}
              >
                <div className="flex flex-wrap gap-2">
                  <ToolBadge tone="accent">
                    <Flame className="h-3 w-3" />
                    <span>{copy.readsRemaining(peekMeta.remainingReads)}</span>
                  </ToolBadge>
                  <ToolBadge tone="neutral">{formatBytes(peekMeta.sizeBytes)}</ToolBadge>
                  <ToolBadge tone="neutral">
                    {copy.expiresIn(
                      Math.max(1, Math.round((peekMeta.expiresAt - Date.now()) / 60000)),
                    )}
                  </ToolBadge>
                </div>

                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {peekMeta.hasPassphrase && peekMeta.hasPassVerifier
                    ? copy.envelopeGatePinDesc
                    : copy.envelopeGateDesc}
                </p>

                {peekMeta.hasPassphrase && (
                  <ToolField label={copy.passphrasePromptLabel}>
                    <ToolInput
                      ref={passphraseInputRef}
                      type="password"
                      value={openPassphrase}
                      onChange={(e) => setOpenPassphrase(e.target.value)}
                      placeholder={copy.passphrasePromptPlaceholder}
                      autoComplete="off"
                    />
                  </ToolField>
                )}

                {openError && (
                  <div
                    className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {openError}
                  </div>
                )}

                <ToolButton
                  type="submit"
                  variant="primary"
                  disabled={openBusy || (peekMeta.hasPassphrase && !openPassphrase.trim())}
                  className="w-full justify-center py-2.5 text-sm sm:w-auto sm:px-6"
                >
                  <MailOpen className="h-4 w-4" />
                  <span>
                    {openBusy
                      ? copy.unsealingBtn
                      : canRetryNetwork
                        ? copy.retryDownloadBtn
                        : peekMeta.remainingReads <= 1
                          ? copy.unsealBurnBtn
                          : copy.unsealViewsBtn(peekMeta.remainingReads)}
                  </span>
                </ToolButton>
              </form>
            </ToolPanel>
          )}

          {/* Revealed Content (Optimized for Mobile / WeChat) */}
          {revealed && (
            <ToolPanel
              title={revealed.label || copy.revealedTitle}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ToolBadge tone={revealed.burned ? 'danger' : 'success'}>
                    {revealed.burned
                      ? copy.revealedBurnedBadge
                      : copy.revealedRemainingBadge(revealed.remainingReads)}
                  </ToolBadge>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleResetOpen(true)}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>{copy.wipeScreenBtn}</span>
                  </ToolButton>
                </div>
              }
            >
              <div className="space-y-5">
                {/* Gentle stay-on-screen warning */}
                <div
                  className="flex items-start gap-2 border border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs text-[var(--pt-ink-soft)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.revealedStayNotice}</span>
                </div>

                {/* Revealed Text */}
                {revealed.text && (
                  <div className="space-y-3">
                    <pre
                      className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-sm leading-relaxed text-[var(--pt-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {revealed.text}
                    </pre>

                    {/* Quick 1-tap copy chips when text is structured key:value lines */}
                    {quickCopyLines.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {quickCopyLines.map((row, idx) => {
                          const key = `line-${idx}`
                          return (
                            <div
                              key={`${row.label}-${idx}`}
                              className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2"
                              style={{ borderRadius: 'var(--pt-radius-input)' }}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] text-[var(--pt-ink-muted)]">
                                  {row.label}
                                </div>
                                <div className="truncate pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                                  {row.value}
                                </div>
                              </div>
                              <ToolButton
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleCopy(row.value, key)}
                              >
                                {copiedKey === key ? (
                                  <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {copiedKey === key ? copy.copied : copy.copyLineBtn}
                                </span>
                              </ToolButton>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => void handleCopy(revealed.text, 'revealed-text')}
                      >
                        {copiedKey === 'revealed-text' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedKey === 'revealed-text' ? copy.copied : copy.copyTextBtn}
                        </span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadRevealedText}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadTextBtn}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          stageTextRelay({
                            text: revealed.text,
                            targetToolId: 'airlock',
                            fromLabel: 'drop',
                          })
                          void navigate({ to: '/airlock' })
                        }}
                      >
                        <Shield className="h-3.5 w-3.5" />
                        <span>{copy.sendToAirlock}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          dispatchOmniTrigger({ kind: 'paste-text', text: revealed.text })
                        }
                      >
                        <span>{copy.sendToOmni}</span>
                      </ToolButton>
                    </div>
                  </div>
                )}

                {/* Revealed Images Gallery (WeChat long-press native friendly!) */}
                {revealedImages.length > 0 && (
                  <div className="space-y-3">
                    {isMobileOrChat && (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--pt-accent)]">
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>{copy.wechatLongPressTip}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {revealedImages.map((img) => (
                        <div
                          key={img.uid}
                          className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <div className="relative bg-black/5">
                            <img
                              src={img.url}
                              alt={img.name}
                              onClick={() => setLightboxUrl(img.url)}
                              className="max-h-80 w-full cursor-zoom-in object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                                {img.name}
                              </div>
                              <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                                {formatBytes(img.size)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <ToolButton
                                variant="ghost"
                                size="sm"
                                onClick={() => setLightboxUrl(img.url)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </ToolButton>
                              <ToolButton
                                variant="secondary"
                                size="sm"
                                onClick={() => downloadBlob(img.blob, img.name, { unique: false })}
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>{copy.saveImageBtn}</span>
                              </ToolButton>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Revealed Other Files */}
                {revealedOtherFiles.length > 0 && (
                  <div className="space-y-2">
                    {revealedOtherFiles.map((file) => (
                      <div
                        key={file.uid}
                        className="flex items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-3"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-5 w-5 shrink-0 text-[var(--pt-accent)]" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                              {file.name}
                            </div>
                            <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                              {formatBytes(file.size)}
                            </div>
                          </div>
                        </div>
                        <ToolButton
                          variant="primary"
                          size="sm"
                          onClick={() => downloadBlob(file.blob, file.name, { unique: false })}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadFileBtn}</span>
                        </ToolButton>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ToolPanel>
          )}
        </div>
      )}

      {/* Photo Redaction Modal (Permanent pixel mosaic / solid bar) */}
      {(() => {
        const redactingItem = redactingUid
          ? attachments.find((item) => item.uid === redactingUid && item.isImage)
          : null
        if (!redactingItem) return null
        return (
          <DropImageRedactorModal
            file={redactingItem.originalFile}
            fileName={redactingItem.name}
            initialStrokes={redactingItem.redactionStrokes}
            copy={copy}
            onCancel={() => setRedactingUid(null)}
            onApply={(strokes) => handleApplyRedaction(redactingItem.uid, strokes)}
          />
        )
      })()}

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label="Close preview"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Preview"
            className="max-h-[90vh] max-w-[95vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Always-Visible Plain-Language Trust Explainer */}
      <section
        className="space-y-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-4"
        style={{ borderRadius: 'var(--pt-radius-input)' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pt-ink-soft)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
          <span>{copy.howHeading}</span>
        </div>

        <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
          {copy.subtitle}
        </p>

        <div className="grid gap-3 md:grid-cols-3">
          {copy.howSteps.map((step, idx) => (
            <div
              key={step.title}
              className="space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="text-xs font-bold text-[var(--pt-accent)]">
                0{idx + 1} · {step.title}
              </div>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Compact Specs & Trust FAQ (always visible for users, SEO & AI search) */}
      <ToolPanel
        eyebrow={copy.faqEyebrow}
        title={copy.faqTitle}
        actions={
          <Link
            to="/airpane"
            className="inline-flex items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[0.72rem] font-semibold text-[var(--pt-accent)] transition-colors hover:border-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <span>{copy.airpaneLinkBtn}</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {copy.specs.map((spec) => (
              <div
                key={spec.label}
                className="space-y-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="pt-mono text-[0.68rem] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                  {spec.label}
                </div>
                <div className="text-xs font-semibold leading-snug text-[var(--pt-ink)]">
                  {spec.value}
                </div>
              </div>
            ))}
          </div>

          <dl className="grid gap-3 md:grid-cols-2">
            {copy.faqs.map((item, idx) => (
              <div
                key={item.q}
                className={`space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-3 ${
                  idx === copy.faqs.length - 1 && copy.faqs.length % 2 === 1
                    ? 'md:col-span-2'
                    : ''
                }`}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <dt className="text-xs font-bold leading-snug text-[var(--pt-ink)]">{item.q}</dt>
                <dd className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">{item.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </ToolPanel>

      <ToolCoCreationSection
        toolId="drop"
        toolName={copy.title}
        toolCode="E2EE"
        categoryId="crypto"
      />
    </div>
  )
}
