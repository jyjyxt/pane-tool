import {
  ArrowUpLeft,
  BookmarkPlus,
  Check,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  Eraser,
  Image as ImageIcon,
  Lock,
  Pin,
  PinOff,
  QrCode,
  Trash2,
  X,
} from 'lucide-react'
import {
  type ChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import { trackToolOutput } from '#/lib/analytics'
import { downloadBlob } from '#/lib/download'
import {
  MAX_SAVED_CLIPS,
  type ParsedHashEnvelope,
  QR_HARD_MAX_BYTES,
  type SavedClip,
  URL_HASH_MAX_BYTES,
  cleanClipboardText,
  countCharsAndLines,
  countHiddenChars,
  createClipId,
  decodeClipboardHash,
  encodeClipboardHash,
  extractPlainFromHtml,
  loadSavedClips,
  parseClipboardHash,
  persistSavedClips,
  sortClips,
} from '#/tools/clipboard/clipboardCodec'
import { ONLINE_CLIPBOARD_COPY } from '#/tools/clipboard/clipboardCopy'
import { extFromMime, formatBytes } from '#/tools/image/imageUtils'

interface PastedImage {
  url: string
  blob: Blob
  width: number
  height: number
  mime: string
  size: number
  name: string
}

const QR_CSS_SIZE = 172
const textEncoder = new TextEncoder()

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

async function loadImageBlob(blob: Blob, name?: string): Promise<PastedImage> {
  const url = URL.createObjectURL(blob)
  try {
    const dims = await new Promise<{ width: number; height: number }>(
      (resolve, reject) => {
        const img = new Image()
        img.onload = () =>
          resolve({
            width: img.naturalWidth || img.width || 1,
            height: img.naturalHeight || img.height || 1,
          })
        img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'))
        img.src = url
      },
    )
    const mime = blob.type || 'image/png'
    return {
      url,
      blob,
      width: dims.width,
      height: dims.height,
      mime,
      size: blob.size,
      name: name || `clipboard.${extFromMime(mime)}`,
    }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  }
}

async function exportImageToBlob(
  image: PastedImage,
  mime: 'image/png' | 'image/jpeg',
): Promise<Blob> {
  if (mime === 'image/png' && image.mime === 'image/png') return image.blob
  const img = new Image()
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'))
    img.src = image.url
  })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, img.naturalWidth || image.width)
  canvas.height = Math.max(1, img.naturalHeight || image.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE')
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, mime === 'image/jpeg' ? 0.92 : undefined),
  )
  if (!blob) throw new Error('EXPORT_FAILED')
  return blob
}

export function OnlineClipboardTool() {
  const copy = useLocalizedCopy(ONLINE_CLIPBOARD_COPY)

  // Primary clipboard text + optional captured raw HTML
  const [text, setText] = useState('')
  const [rawHtml, setRawHtml] = useState('')
  const [showHtml, setShowHtml] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [isMac, setIsMac] = useState(false)
  const [copiedMain, setCopiedMain] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // Pasted screenshot / image
  const [pastedImage, setPastedImage] = useState<PastedImage | null>(null)
  const [copiedPng, setCopiedPng] = useState(false)
  const [dragging, setDragging] = useState(false)

  // Saved clips shelf
  const [clips, setClips] = useState<SavedClip[]>([])
  const [copiedClipId, setCopiedClipId] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)

  // Inline QR / Link share drawer
  const [shareOpen, setShareOpen] = useState(false)
  const [sharePass, setSharePass] = useState('')
  const [debouncedText, setDebouncedText] = useState('')
  const [debouncedPass, setDebouncedPass] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [shareEncrypted, setShareEncrypted] = useState(false)
  const [qrReady, setQrReady] = useState(false)
  const [shareError, setShareError] = useState<'qrTooLarge' | 'hashTooLarge' | null>(
    null,
  )
  const [dprTick, setDprTick] = useState(0)

  // Incoming URL #clip=... state
  const [incomingLocked, setIncomingLocked] = useState<ParsedHashEnvelope | null>(
    null,
  )
  const [incomingBadge, setIncomingBadge] = useState(false)
  const [incomingPass, setIncomingPass] = useState('')
  const [incomingError, setIncomingError] = useState<string | null>(null)
  const [incomingBusy, setIncomingBusy] = useState(false)

  const hydratedRef = useRef(false)
  const activeImageUrlRef = useRef<string | null>(null)
  const dragDepthRef = useRef(0)
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const shareRunIdRef = useRef(0)
  const toastTimerRef = useRef<number | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  const replacePastedImage = useCallback((next: PastedImage | null) => {
    if (activeImageUrlRef.current) {
      URL.revokeObjectURL(activeImageUrlRef.current)
    }
    activeImageUrlRef.current = next?.url ?? null
    setPastedImage(next)
  }, [])

  // Hydrate saved clips, platform keycap label, and incoming #clip=... hash on mount
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent))
    setClips(loadSavedClips())
    hydratedRef.current = true

    const handleHash = () => {
      const parsed = parseClipboardHash(window.location.hash)
      if (!parsed) return
      setIncomingError(null)
      setIncomingPass('')
      if (parsed.kind === 'plain') {
        setIncomingLocked(null)
        void decodeClipboardHash(parsed)
          .then((decoded) => {
            setText(decoded)
            setRawHtml('')
            setShowHtml(false)
            setIncomingBadge(true)
          })
          .catch(() => {
            setIncomingError(copy.incoming.invalid)
          })
      } else {
        setIncomingLocked(parsed)
        setIncomingBadge(false)
      }
    }

    handleHash()
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    persistSavedClips(clips)
  }, [clips])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (activeImageUrlRef.current) {
        URL.revokeObjectURL(activeImageUrlRef.current)
        activeImageUrlRef.current = null
      }
    }
  }, [])

  // Debounce text + passphrase for QR/link generation when share drawer is open
  useEffect(() => {
    if (!shareOpen) return
    const id = window.setTimeout(() => {
      setDebouncedText(text)
      setDebouncedPass(sharePass)
    }, 140)
    return () => window.clearTimeout(id)
  }, [shareOpen, text, sharePass])

  useEffect(() => {
    if (
      !shareOpen ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return
    }
    const dpr = window.devicePixelRatio || 1
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const onChange = () => setDprTick((v) => v + 1)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [shareOpen, dprTick])

  useEffect(() => {
    if (!shareOpen) return
    const runId = ++shareRunIdRef.current
    const raw = debouncedText

    const clearCanvas = () => {
      const c = qrCanvasRef.current
      if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    }

    if (!raw.trim()) {
      clearCanvas()
      setShareUrl('')
      setShareEncrypted(false)
      setQrReady(false)
      setShareError(null)
      return
    }

    const run = async () => {
      const rawBytes = textEncoder.encode(raw).byteLength
      if (rawBytes > URL_HASH_MAX_BYTES) {
        if (runId !== shareRunIdRef.current) return
        clearCanvas()
        setShareUrl('')
        setShareEncrypted(false)
        setQrReady(false)
        setShareError('hashTooLarge')
        return
      }

      try {
        const encoded = await encodeClipboardHash(raw, debouncedPass)
        if (runId !== shareRunIdRef.current) return
        const origin =
          typeof window !== 'undefined' && window.location.origin
            ? window.location.origin
            : 'https://panetool.com'
        const pathname =
          typeof window !== 'undefined' && window.location.pathname
            ? window.location.pathname
            : '/tools/online-clipboard'
        const url = `${origin}${pathname}#${encoded.fragment}`
        setShareUrl(url)
        setShareEncrypted(encoded.encrypted)

        if (textEncoder.encode(url).byteLength > QR_HARD_MAX_BYTES) {
          clearCanvas()
          setQrReady(false)
          setShareError('qrTooLarge')
          return
        }

        const QRCode = await import('qrcode')
        if (runId !== shareRunIdRef.current || !qrCanvasRef.current) return
        const dpr = Math.min(2.5, window.devicePixelRatio || 1)
        const ecLevel = url.length > 700 ? 'L' : 'M'
        await QRCode.toCanvas(qrCanvasRef.current, url, {
          width: Math.round(QR_CSS_SIZE * dpr),
          margin: 2,
          errorCorrectionLevel: ecLevel,
          color: { dark: '#121214', light: '#ffffff' },
        })
        if (runId !== shareRunIdRef.current || !qrCanvasRef.current) return
        qrCanvasRef.current.style.width = `${QR_CSS_SIZE}px`
        qrCanvasRef.current.style.height = `${QR_CSS_SIZE}px`
        setQrReady(true)
        setShareError(null)
      } catch {
        if (runId !== shareRunIdRef.current) return
        clearCanvas()
        setQrReady(false)
        setShareError('hashTooLarge')
      }
    }

    void run()
  }, [shareOpen, debouncedText, debouncedPass, dprTick])

  const captureImageFile = useCallback(
    async (blob: Blob, name?: string) => {
      try {
        const loaded = await loadImageBlob(blob, name)
        replacePastedImage(loaded)
      } catch {
        // ignore invalid image
      }
    },
    [replacePastedImage],
  )

  const handleDataTransfer = useCallback(
    async (data: DataTransfer, replaceText: boolean) => {
      const imageItem = Array.from(data.items ?? []).find(
        (item) => item.kind === 'file' && item.type.startsWith('image/'),
      )
      if (imageItem) {
        const file = imageItem.getAsFile()
        if (file) {
          await captureImageFile(file, file.name || undefined)
          return true
        }
      }

      const html = data.getData('text/html') || ''
      const plain = data.getData('text/plain') || ''
      if (!plain && !html) return false

      if (html) setRawHtml(html)
      else if (replaceText) {
        setRawHtml('')
        setShowHtml(false)
      }

      if (replaceText) {
        setText(plain || extractPlainFromHtml(html))
        setIncomingBadge(false)
      }
      return true
    },
    [captureImageFile],
  )

  // Global paste listener when user is not typing inside an input/textarea
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target) || !e.clipboardData) return
      e.preventDefault()
      void handleDataTransfer(e.clipboardData, true)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [handleDataTransfer])

  const handleTextareaPaste = (e: ReactClipboardEvent<HTMLTextAreaElement>) => {
    const data = e.clipboardData
    const hasImage = Array.from(data.items ?? []).some(
      (item) => item.kind === 'file' && item.type.startsWith('image/'),
    )
    if (hasImage) {
      e.preventDefault()
      void handleDataTransfer(data, false)
      return
    }
    const html = data.getData('text/html') || ''
    if (html) setRawHtml(html)
  }

  const handleReadClipboard = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      showToast(copy.pasteDenied)
      return
    }
    try {
      if (typeof navigator.clipboard.read === 'function') {
        const items = await navigator.clipboard.read()
        let gotAny = false
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'))
          if (imgType) {
            const blob = await item.getType(imgType)
            await captureImageFile(blob)
            gotAny = true
            break
          }
        }
        let plain = ''
        let html = ''
        for (const item of items) {
          if (!plain && item.types.includes('text/plain')) {
            plain = await (await item.getType('text/plain')).text()
          }
          if (!html && item.types.includes('text/html')) {
            html = await (await item.getType('text/html')).text()
          }
        }
        if (plain || html) {
          setText(plain || extractPlainFromHtml(html))
          setRawHtml(html)
          if (!html) setShowHtml(false)
          setIncomingBadge(false)
          gotAny = true
        }
        if (!gotAny) showToast(copy.pasteEmpty)
        return
      }
      if (typeof navigator.clipboard.readText === 'function') {
        const plain = await navigator.clipboard.readText()
        if (!plain) {
          showToast(copy.pasteEmpty)
          return
        }
        setText(plain)
        setRawHtml('')
        setShowHtml(false)
        setIncomingBadge(false)
        return
      }
      showToast(copy.pasteDenied)
    } catch {
      showToast(copy.pasteDenied)
    }
  }

  const handleImagePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.currentTarget.value = ''
    if (file && file.type.startsWith('image/')) {
      void captureImageFile(file, file.name)
    }
  }

  const handleCopyMain = async () => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      trackToolOutput('copy')
      setCopiedMain(true)
      window.setTimeout(() => setCopiedMain(false), 1500)
    } catch {
      // ignore
    }
  }

  const handleCleanFormat = () => {
    const source = text || (rawHtml ? extractPlainFromHtml(rawHtml) : '')
    if (!source) return
    setText(cleanClipboardText(source))
    setRawHtml('')
    setShowHtml(false)
    showToast(copy.cleanedToast)
  }

  const handleSaveSlot = () => {
    if (!text.trim()) return
    const now = Date.now()
    const existingIdx = clips.findIndex((item) => item.content === text)
    let next: SavedClip[]
    if (existingIdx !== -1) {
      next = clips.map((item, idx) =>
        idx === existingIdx ? { ...item, updatedAt: now } : item,
      )
    } else {
      next = [
        { id: createClipId(), content: text, pinned: false, updatedAt: now },
        ...clips,
      ]
    }
    setClips(sortClips(next).slice(0, MAX_SAVED_CLIPS))
    showToast(copy.savedToast)
  }

  const handleClearAll = () => {
    setText('')
    setRawHtml('')
    setShowHtml(false)
    setIncomingBadge(false)
    setShareOpen(false)
    replacePastedImage(null)
  }

  const handleDownloadImage = async (mime: 'image/png' | 'image/jpeg') => {
    if (!pastedImage) return
    try {
      const blob = await exportImageToBlob(pastedImage, mime)
      const ext = extFromMime(blob.type || mime)
      downloadBlob(blob, `clipboard.${ext}`, { brand: true })
    } catch {
      // ignore
    }
  }

  const handleCopyImagePng = async () => {
    if (!pastedImage) return
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function' ||
      typeof ClipboardItem === 'undefined'
    ) {
      showToast(copy.image.copyUnsupported)
      return
    }
    try {
      // Pass Promise synchronously into ClipboardItem for Safari compatibility
      const blobPromise = exportImageToBlob(pastedImage, 'image/png')
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blobPromise }),
      ])
      trackToolOutput('copy')
      setCopiedPng(true)
      window.setTimeout(() => setCopiedPng(false), 1500)
    } catch {
      showToast(copy.image.copyUnsupported)
    }
  }

  const handleDownloadQr = async () => {
    const canvas = qrCanvasRef.current
    if (!canvas || !qrReady) return
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (blob) downloadBlob(blob, 'clipboard-qr.png', { brand: true })
  }

  const clearUrlHash = () => {
    if (typeof window !== 'undefined' && window.location.hash.includes('clip=')) {
      try {
        const url = new URL(window.location.href)
        url.hash = ''
        window.history.replaceState(window.history.state, '', url.toString())
      } catch {
        // ignore
      }
    }
  }

  const handleUnlockIncoming = async () => {
    if (!incomingLocked) return
    setIncomingBusy(true)
    setIncomingError(null)
    try {
      const decoded = await decodeClipboardHash(incomingLocked, incomingPass)
      setText(decoded)
      setRawHtml('')
      setShowHtml(false)
      setIncomingLocked(null)
      setIncomingBadge(true)
      clearUrlHash()
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setIncomingError(
        msg === 'WRONG_PASSPHRASE' || msg === 'PASSPHRASE_REQUIRED'
          ? copy.incoming.wrongPass
          : copy.incoming.invalid,
      )
    } finally {
      setIncomingBusy(false)
    }
  }

  const handleCopyClip = async (clip: SavedClip) => {
    try {
      await navigator.clipboard.writeText(clip.content)
      trackToolOutput('copy')
      setCopiedClipId(clip.id)
      window.setTimeout(
        () => setCopiedClipId((cur) => (cur === clip.id ? null : cur)),
        1400,
      )
    } catch {
      // ignore
    }
  }

  const handleCopyAllClips = async () => {
    if (clips.length === 0) return
    try {
      await navigator.clipboard.writeText(clips.map((c) => c.content).join('\n\n'))
      trackToolOutput('copy')
      setCopiedAll(true)
      window.setTimeout(() => setCopiedAll(false), 1500)
    } catch {
      // ignore
    }
  }

  const handleDragEnter = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current += 1
    setDragging(true)
  }

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
  }

  const handleDragLeave = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDragging(false)
  }

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = 0
    setDragging(false)
    const imageFile = Array.from(e.dataTransfer.files).find((f) =>
      f.type.startsWith('image/'),
    )
    if (imageFile) void captureImageFile(imageFile, imageFile.name)
  }

  const stats = useMemo(() => countCharsAndLines(text), [text])
  const hiddenCount = useMemo(() => countHiddenChars(text), [text])
  const hasContent = Boolean(text || rawHtml || pastedImage)
  const showEmptyOverlay = !text && !pastedImage && !isFocused && !shareOpen
  const shortcutCombo = isMac ? '⌘ V' : 'Ctrl V'

  return (
    <div className="flex flex-1 flex-col gap-3">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImagePick}
        className="hidden"
      />

      {/* Encrypted incoming #clip= prompt */}
      {incomingLocked && (
        <ToolPanel className="border-[var(--pt-accent)]">
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="accent">
              <Lock className="h-3 w-3" />
              <span>{copy.incoming.badge}</span>
            </ToolBadge>
            <span className="text-xs font-medium text-[var(--pt-ink)]">
              {copy.incoming.encryptedHint}
            </span>
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <ToolInput
                type="password"
                size="sm"
                value={incomingPass}
                onChange={(e) => setIncomingPass(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleUnlockIncoming()
                }}
                placeholder={copy.incoming.passphrasePlaceholder}
                className="min-w-[180px] flex-1 sm:max-w-[240px]"
              />
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleUnlockIncoming}
                disabled={incomingBusy || !incomingPass.trim()}
              >
                {copy.incoming.unlock}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIncomingLocked(null)
                  setIncomingError(null)
                  clearUrlHash()
                }}
              >
                <X className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </div>
          {incomingError && (
            <p className="mt-2 text-xs text-[var(--pt-danger)]">{incomingError}</p>
          )}
        </ToolPanel>
      )}

      {/* Main Unified Clipboard Stage */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'relative flex flex-col rounded-[var(--pt-radius-card)] transition-shadow',
          clips.length === 0 && 'lg:flex-1',
          dragging && 'ring-2 ring-[var(--pt-accent)]',
        )}
      >
        <ToolPanel
          className={cn(
            'flex flex-col',
            clips.length === 0 && 'lg:flex-1',
          )}
        >
          <div className="flex flex-1 flex-col gap-3">
            {/* State-Aware Single-Row Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={text ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => void handleReadClipboard()}
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>{copy.paste}</span>
                </ToolButton>

                {text && (
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleCopyMain()}
                  >
                    {copiedMain ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedMain ? copy.copied : copy.copy}</span>
                  </ToolButton>
                )}

                {(text || rawHtml) && (
                  <ToolButton
                    variant={rawHtml || hiddenCount > 0 ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={handleCleanFormat}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>{copy.clean}</span>
                  </ToolButton>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {text.trim() && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleSaveSlot}
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>{copy.save}</span>
                  </ToolButton>
                )}

                {(text.trim() || shareOpen) && (
                  <ToolButton
                    variant={shareOpen ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShareOpen((v) => !v)}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{copy.share}</span>
                  </ToolButton>
                )}

                {!pastedImage && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => imageInputRef.current?.click()}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>{copy.pickImage}</span>
                  </ToolButton>
                )}

                {hasContent && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleClearAll}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.clear}</span>
                  </ToolButton>
                )}
              </div>
            </div>

            {incomingBadge && (
              <div className="flex items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs">
                <ToolBadge tone="accent">{copy.incoming.badge}</ToolBadge>
                <button
                  type="button"
                  onClick={() => {
                    setIncomingBadge(false)
                    clearUrlHash()
                  }}
                  className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                  aria-label={copy.incoming.dismiss}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {toast && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs text-[var(--pt-ink)]"
              >
                <span>{toast}</span>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Auto-Appearing Pasted Screenshot Card */}
            {pastedImage && (
              <div className="flex flex-col gap-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 sm:flex-row sm:items-center">
                <div
                  className="flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded border border-[var(--pt-border)] sm:w-44"
                  style={{
                    backgroundColor: 'var(--pt-surface)',
                    backgroundImage:
                      'conic-gradient(var(--pt-border-subtle) 90deg, transparent 90deg 180deg, var(--pt-border-subtle) 180deg 270deg, transparent 270deg)',
                    backgroundSize: '14px 14px',
                  }}
                >
                  <img
                    src={pastedImage.url}
                    alt={pastedImage.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolBadge tone="accent">{copy.image.badge}</ToolBadge>
                    <ToolBadge tone="neutral">
                      {pastedImage.width} × {pastedImage.height}
                    </ToolBadge>
                    <ToolBadge tone="neutral">
                      {formatBytes(pastedImage.size)}
                    </ToolBadge>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => void handleDownloadImage('image/png')}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.image.downloadPng}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleDownloadImage('image/jpeg')}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.image.downloadJpg}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleCopyImagePng()}
                    >
                      {copiedPng ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedPng ? copy.image.copiedPng : copy.image.copyPng}
                      </span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => replacePastedImage(null)}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{copy.image.dismiss}</span>
                    </ToolButton>
                  </div>
                </div>
              </div>
            )}

            {/* Main Live Clipboard Canvas + Optional Inline QR/Link Drawer */}
            <div
              className={cn(
                'grid flex-1 grid-cols-1 gap-3',
                shareOpen && 'lg:grid-cols-[minmax(0,1fr)_264px]',
              )}
            >
              <div className="relative flex flex-1 flex-col gap-2">
                <div className="relative flex flex-1 flex-col">
                  <ToolTextarea
                    ref={textareaRef}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    onPaste={handleTextareaPaste}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault()
                        handleSaveSlot()
                      }
                    }}
                    placeholder={isFocused ? copy.placeholder : ''}
                    rows={8}
                    className={cn(
                      'w-full flex-1 resize-y leading-relaxed',
                      clips.length === 0
                        ? 'min-h-[250px] lg:min-h-[360px]'
                        : 'min-h-[190px] lg:min-h-[240px]',
                    )}
                  />

                  {/* Centered non-blocking invitation when canvas is empty */}
                  {showEmptyOverlay && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                      <kbd className="pt-mono inline-flex items-center rounded-lg border border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] px-3 py-1.5 text-sm font-bold tracking-wide text-[var(--pt-ink)] shadow-sm">
                        {shortcutCombo}
                      </kbd>
                      <div className="space-y-1">
                        <p className="text-base font-semibold text-[var(--pt-ink)]">
                          {copy.emptyTitle}
                        </p>
                        <p className="text-xs text-[var(--pt-ink-muted)]">
                          {copy.emptySub}
                        </p>
                      </div>
                    </div>
                  )}

                  {dragging && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[var(--pt-radius-input)] bg-[var(--pt-surface)]/85 backdrop-blur-[2px]">
                      <span className="text-sm font-semibold text-[var(--pt-accent)]">
                        {copy.dropOverlay}
                      </span>
                    </div>
                  )}
                </div>

                {/* Status & HTML Peek Strip (shown only when content exists) */}
                {(text || rawHtml) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rawHtml && (
                        <>
                          <ToolBadge tone="accent2">{copy.htmlBadge}</ToolBadge>
                          <button
                            type="button"
                            onClick={() => setShowHtml((v) => !v)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--pt-accent)] hover:underline"
                          >
                            <Code2 className="h-3.5 w-3.5" />
                            <span>{showHtml ? copy.hideHtml : copy.viewHtml}</span>
                          </button>
                        </>
                      )}
                      {hiddenCount > 0 && (
                        <ToolBadge tone="danger">
                          {copy.hiddenBadge(hiddenCount)}
                        </ToolBadge>
                      )}
                    </div>
                    <span className="pt-mono text-[0.75rem]">
                      {copy.stats(stats.chars, stats.lines)}
                    </span>
                  </div>
                )}

                {showHtml && rawHtml && (
                  <div className="space-y-1.5">
                    <div className="flex justify-end">
                      <CopyButton value={rawHtml} label={copy.copyHtml} />
                    </div>
                    <CodeOutput
                      value={rawHtml}
                      copyable={false}
                      className="max-h-48 overflow-y-auto"
                    />
                  </div>
                )}
              </div>

              {/* Compact QR / Link Drawer */}
              {shareOpen && (
                <div className="flex flex-col items-center justify-between gap-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="pt-label">{copy.sharePanel.title}</span>
                    {shareEncrypted && (
                      <ToolBadge tone="accent2">
                        <Lock className="h-3 w-3" />
                        <span>{copy.sharePanel.encrypted}</span>
                      </ToolBadge>
                    )}
                  </div>

                  <div className="relative flex h-[188px] w-[188px] items-center justify-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-white p-2">
                    <canvas
                      ref={qrCanvasRef}
                      className={cn(
                        'block rounded-sm transition-opacity',
                        qrReady ? 'opacity-100' : 'opacity-0',
                      )}
                      style={{ width: QR_CSS_SIZE, height: QR_CSS_SIZE }}
                    />
                    {!qrReady && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center text-[#52525b]">
                        <QrCode className="h-7 w-7 opacity-40" />
                        <span className="text-xs leading-snug">
                          {shareError === 'hashTooLarge'
                            ? copy.sharePanel.hashTooLarge
                            : shareError === 'qrTooLarge'
                              ? copy.sharePanel.qrTooLarge
                              : copy.sharePanel.emptyHint}
                        </span>
                      </div>
                    )}
                  </div>

                  <ToolInput
                    type="password"
                    size="sm"
                    value={sharePass}
                    onChange={(e) => setSharePass(e.target.value)}
                    placeholder={copy.sharePanel.passphrasePlaceholder}
                    autoComplete="new-password"
                    className="w-full"
                  />

                  <div className="grid w-full grid-cols-2 gap-1.5">
                    <CopyButton
                      value={shareUrl}
                      label={copy.sharePanel.copyLink}
                      className="w-full"
                    />
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleDownloadQr()}
                      disabled={!qrReady}
                      className="w-full"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.sharePanel.downloadQr}</span>
                    </ToolButton>
                  </div>
                </div>
              )}
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* Saved Clips Shelf (only shown when user has saved clips) */}
      {clips.length > 0 && (
        <ToolPanel>
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="pt-label">{copy.shelf.title(clips.length)}</span>
              <div className="flex items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleCopyAllClips()}
                >
                  {copiedAll ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedAll ? copy.copied : copy.shelf.copyAll}</span>
                </ToolButton>
                {clips.some((c) => !c.pinned) && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setClips((prev) => prev.filter((item) => item.pinned))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.shelf.clearUnpinned}</span>
                  </ToolButton>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {clips.map((clip) => {
                const isCopied = copiedClipId === clip.id
                return (
                  <div
                    key={clip.id}
                    className={cn(
                      'flex items-start gap-2 rounded-[var(--pt-radius-input)] border bg-[var(--pt-surface-elevated)] p-2.5 transition-colors',
                      clip.pinned
                        ? 'border-[var(--pt-accent)]'
                        : 'border-[var(--pt-border)]',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void handleCopyClip(clip)}
                      className="pt-mono min-w-0 flex-1 cursor-pointer text-left text-xs leading-relaxed whitespace-pre-wrap break-words text-[var(--pt-ink)] line-clamp-3 hover:opacity-80"
                      title={copy.copy}
                    >
                      {clip.content}
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <ToolButton
                        variant={isCopied ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => void handleCopyClip(clip)}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setClips((prev) =>
                            sortClips(
                              prev.map((item) =>
                                item.id === clip.id
                                  ? {
                                      ...item,
                                      pinned: !item.pinned,
                                      updatedAt: Date.now(),
                                    }
                                  : item,
                              ),
                            ),
                          )
                        }
                        title={clip.pinned ? copy.shelf.unpin : copy.shelf.pin}
                      >
                        {clip.pinned ? (
                          <PinOff className="h-3.5 w-3.5" />
                        ) : (
                          <Pin className="h-3.5 w-3.5" />
                        )}
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setText(clip.content)
                          setRawHtml('')
                          setShowHtml(false)
                          textareaRef.current?.focus()
                        }}
                        title={copy.shelf.load}
                      >
                        <ArrowUpLeft className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setClips((prev) =>
                            prev.filter((item) => item.id !== clip.id),
                          )
                        }
                        title={copy.shelf.remove}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </ToolPanel>
      )}

      {/* Externalized shortcut hint */}
      <p className="px-1 text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>
    </div>
  )
}
