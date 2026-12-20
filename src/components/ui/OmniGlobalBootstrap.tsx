import { useNavigate } from '@tanstack/react-router'
import { Suspense, lazy, useEffect, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import { importWithRetry } from '#/lib/chunkRecovery'
import {
  consumePendingSharePayload,
  initPwa,
  subscribeLaunchQueueFiles,
} from '#/lib/pwa'
import { useToolboxStore } from '#/store/useToolboxStore'
import { stageFileRelay, stageTextRelay } from '#/tools/omni/payloadRelay'

export type OmniInitialTrigger =
  | { id: number; kind: 'paste-files'; files: File[] }
  | { id: number; kind: 'paste-text'; text: string }
  | { id: number; kind: 'drag-start'; mode: 'fullscreen' | 'dock' }

export const OMNI_TRIGGER_EVENT = 'panetool:omni-trigger'

export function dispatchOmniTrigger(
  trigger:
    | { kind: 'paste-files'; files: File[] }
    | { kind: 'paste-text'; text: string },
): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<OmniInitialTrigger>(OMNI_TRIGGER_EVENT, {
      detail: { ...trigger, id: Date.now() },
    }),
  )
}

const LazyOmniDropOverlay = lazy(async () => {
  const mod = await importWithRetry(() => import('#/components/ui/OmniDropOverlay'))
  return { default: mod.OmniDropOverlay }
})

function isEditableElement(el: EventTarget | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (el.isContentEditable) return true
  return Boolean(el.closest('[contenteditable="true"]'))
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico)$/i.test(file.name)
  )
}

function hasPageFileDropzone(): boolean {
  return Boolean(document.querySelector('[data-pt-dropzone], main input[type="file"]'))
}

/**
 * Tiny zero-dependency global listener mounted in AppShell.
 * Keeps OmniDropOverlay, OmniResultCard, and all sniffers completely out of the
 * initial main bundle until the user actually pastes or drags files.
 */
export function OmniGlobalBootstrap() {
  const { commandOpen, setSearchQuery } = useToolboxStore()
  const { locale } = useI18n()
  const navigate = useNavigate()
  const [mounted, setMounted] = useState(false)
  const [initialTrigger, setInitialTrigger] = useState<OmniInitialTrigger | null>(null)

  // Always-on entry hooks: PWA SW, OS File Handling (`Open With`), Share Target, OpenSearch (`?q=`), `#omni=`
  useEffect(() => {
    initPwa()

    const fireTrigger = (
      payload:
        | { kind: 'paste-files'; files: File[] }
        | { kind: 'paste-text'; text: string },
    ) => {
      const next: OmniInitialTrigger = { ...payload, id: Date.now() }
      setInitialTrigger(next)
      setMounted(true)
      // Also broadcast for the case where LazyOmniDropOverlay is already mounted
      window.dispatchEvent(new CustomEvent<OmniInitialTrigger>(OMNI_TRIGGER_EVENT, { detail: next }))
    }

    // 1. OS-level Right-Click -> Open With -> PaneTool (PWA File Handling API)
    subscribeLaunchQueueFiles((files) => {
      fireTrigger({ kind: 'paste-files', files })
    })

    const url = new URL(window.location.href)
    const launch = url.searchParams.get('launch')
    const queryParam = url.searchParams.get('q')?.trim()
    const hash = window.location.hash

    // 2. Mobile / OS Share Menu -> PaneTool (Web Share Target via local SW)
    if (launch === 'share') {
      url.searchParams.delete('launch')
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
      void consumePendingSharePayload().then((shared) => {
        if (!shared) return
        if (shared.files.length > 0) {
          fireTrigger({ kind: 'paste-files', files: shared.files })
        } else if (shared.text) {
          fireTrigger({ kind: 'paste-text', text: shared.text })
        }
      })
      return
    }

    if (launch === 'file') {
      url.searchParams.delete('launch')
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    }

    // 3. Pure client-side `#omni=<encoded>` deep-link (macOS Shortcuts / Raycast)
    if (hash.startsWith('#omni=')) {
      const encoded = hash.slice('#omni='.length)
      window.history.replaceState({}, '', `${url.pathname}${url.search}`)
      try {
        const decoded = decodeURIComponent(encoded).trim()
        if (decoded) {
          fireTrigger({ kind: 'paste-text', text: decoded })
          return
        }
      } catch {
        // ignore malformed hash
      }
    }

    // 4. OpenSearch browser address-bar shortcut (`?q=...`): instant-compute if structured, else filter catalog
    if (queryParam) {
      void importWithRetry(() => import('#/tools/omni/contentSniffer')).then((mod) => {
        const match = mod.sniffText(queryParam, locale, { mode: 'search' })
        if (match) {
          fireTrigger({ kind: 'paste-text', text: queryParam })
        } else {
          setSearchQuery(queryParam)
        }
      })
    }

    // 5. Chrome / Edge Side Panel Extension postMessage bridge
    const onExtensionMessage = async (event: MessageEvent) => {
      const origin = event.origin || ''
      const allowed =
        origin === window.location.origin ||
        origin.startsWith('chrome-extension://') ||
        origin.startsWith('moz-extension://') ||
        origin.startsWith('safari-web-extension://')
      if (!allowed) return

      const data = event.data as
        | {
            type?: string
            kind?: 'text' | 'file'
            text?: string
            dataUrl?: string
            fileName?: string
            mimeType?: string
            targetToolId?: string
          }
        | null
        | undefined
      if (!data || data.type !== 'panetool:ext-payload') return

      if (data.kind === 'text' && typeof data.text === 'string' && data.text.trim()) {
        const text = data.text.trim()
        if (data.targetToolId === 'airlock') {
          stageTextRelay({ text, targetToolId: 'airlock', fromLabel: 'Side Panel' })
          await navigate({ to: '/airlock' })
        } else if (data.targetToolId) {
          stageTextRelay({ text, targetToolId: data.targetToolId, fromLabel: 'Side Panel' })
          await navigate({ to: '/tools/$toolId', params: { toolId: data.targetToolId } })
        } else {
          fireTrigger({ kind: 'paste-text', text })
        }
        return
      }

      if (data.kind === 'file' && typeof data.dataUrl === 'string' && data.dataUrl.startsWith('data:')) {
        try {
          const resp = await fetch(data.dataUrl)
          const blob = await resp.blob()
          const mime = data.mimeType || blob.type || 'image/png'
          const fileName = data.fileName || `web-image-${Date.now()}.png`
          const file = new File([blob], fileName, { type: mime })
          if (data.targetToolId === 'airlock') {
            stageFileRelay({ files: [file], targetToolId: 'airlock', fromToolId: 'extension' })
            await navigate({ to: '/airlock' })
          } else if (data.targetToolId === 'workflows') {
            stageFileRelay({ files: [file], targetToolId: 'workflows', fromToolId: 'extension' })
            await navigate({ to: '/workflows' })
          } else if (data.targetToolId) {
            stageFileRelay({ files: [file], targetToolId: data.targetToolId, fromToolId: 'extension' })
            await navigate({ to: '/tools/$toolId', params: { toolId: data.targetToolId } })
          } else {
            fireTrigger({ kind: 'paste-files', files: [file] })
          }
        } catch {
          // ignore invalid dataUrl
        }
      }
    }

    const messageHandler = (e: MessageEvent) => {
      void onExtensionMessage(e)
    }
    window.addEventListener('message', messageHandler)

    // Notify parent Side Panel host that PaneTool is ready to receive queued payloads
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ type: 'panetool:ready' }, '*')
      } catch {
        // ignore
      }
    }

    return () => {
      window.removeEventListener('message', messageHandler)
    }
  }, [locale, setSearchQuery, navigate])

  useEffect(() => {
    if (mounted) return

    const onPaste = (e: ClipboardEvent) => {
      if (commandOpen || e.defaultPrevented) return
      if (isEditableElement(document.activeElement) || isEditableElement(e.target)) return
      const cd = e.clipboardData
      if (!cd) return

      const pastedFiles: File[] = []
      if (cd.items) {
        for (const item of Array.from(cd.items)) {
          if (item.kind === 'file') {
            const f = item.getAsFile()
            if (f) pastedFiles.push(f)
          }
        }
      }
      if (pastedFiles.length > 0) {
        if (
          pastedFiles.every(isImageFile) &&
          document.querySelector('[data-pt-dropzone="image"]')
        ) {
          return
        }
        e.preventDefault()
        setInitialTrigger({ id: Date.now(), kind: 'paste-files', files: pastedFiles })
        setMounted(true)
        return
      }

      const text = cd.getData('text/plain')?.trim()
      if (!text || text.length < 3) return
      setInitialTrigger({ id: Date.now(), kind: 'paste-text', text })
      setMounted(true)
    }

    const onDragEnter = (e: DragEvent) => {
      const types = e.dataTransfer?.types
      if (!types || !Array.from(types).includes('Files')) return
      const mode = hasPageFileDropzone() ? 'dock' : 'fullscreen'
      setInitialTrigger({ id: Date.now(), kind: 'drag-start', mode })
      setMounted(true)
    }

    const onCustomTrigger = (e: Event) => {
      const detail = (e as CustomEvent<OmniInitialTrigger>).detail
      if (!detail) return
      setInitialTrigger(detail)
      setMounted(true)
    }

    window.addEventListener('paste', onPaste)
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener(OMNI_TRIGGER_EVENT, onCustomTrigger)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener(OMNI_TRIGGER_EVENT, onCustomTrigger)
    }
  }, [mounted, commandOpen])

  if (!mounted) return null

  return (
    <Suspense fallback={null}>
      <LazyOmniDropOverlay initialTrigger={initialTrigger} />
    </Suspense>
  )
}
