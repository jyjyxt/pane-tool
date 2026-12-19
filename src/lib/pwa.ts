import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

interface LaunchParamsLike {
  files?: ReadonlyArray<{ getFile: () => Promise<File> }>
}

interface LaunchQueueLike {
  setConsumer: (consumer: (params: LaunchParamsLike) => void) => void
}

interface WindowWithPwa extends Window {
  launchQueue?: LaunchQueueLike
}

export interface SharedInboxPayload {
  files: File[]
  text: string
  createdAt: number
}

const SHARE_DB_NAME = 'panetool-share-inbox'
const SHARE_STORE_NAME = 'pending'
const SHARE_TTL_MS = 120_000

let pwaInitialized = false
let deferredPrompt: BeforeInstallPromptEvent | null = null
let swRegistered = false
const listeners = new Set<() => void>()

function emitChange(): void {
  for (const listener of listeners) {
    listener()
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    nav.standalone === true
  )
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/i.test(ua)
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)
  return isIos && isSafari
}

/**
 * Initialize PWA Service Worker & install prompt capture once on the client.
 * Registers SW after `load` so it adds 0ms to first paint / hydration.
 */
export function initPwa(): void {
  if (typeof window === 'undefined' || pwaInitialized) return
  pwaInitialized = true

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    emitChange()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    emitChange()
  })

  if ('serviceWorker' in navigator && !import.meta.env.DEV) {
    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(() => {
          swRegistered = true
          emitChange()
        })
        .catch(() => {
          // Ignore SW registration failure (e.g. private browsing / unsupported context)
        })
    }
    if (document.readyState === 'complete') {
      register()
    } else {
      window.addEventListener('load', register, { once: true })
    }
  }
}

export function usePwaInstall() {
  const [, setTick] = useState(0)

  useEffect(() => {
    initPwa()
    const notify = () => setTick((t) => t + 1)
    listeners.add(notify)
    return () => {
      listeners.delete(notify)
    }
  }, [])

  const isInstalled = detectStandalone()
  const canInstall = Boolean(deferredPrompt) && !isInstalled
  const isIosSafari = detectIosSafari() && !isInstalled

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable'
    const evt = deferredPrompt
    deferredPrompt = null
    emitChange()
    try {
      await evt.prompt()
      const choice = await evt.userChoice
      return choice.outcome
    } catch {
      return 'dismissed'
    }
  }

  return {
    canInstall,
    isInstalled,
    isIosSafari,
    swReady: swRegistered,
    promptInstall,
  }
}

/**
 * Subscribe to OS-level File Handling API (`Open With -> PaneTool`).
 */
export function subscribeLaunchQueueFiles(onFiles: (files: File[]) => void): void {
  if (typeof window === 'undefined') return
  const lq = (window as WindowWithPwa).launchQueue
  if (!lq?.setConsumer) return

  lq.setConsumer((launchParams) => {
    if (!launchParams?.files || launchParams.files.length === 0) return
    void Promise.all(
      launchParams.files.map((handle) =>
        handle.getFile().catch(() => null),
      ),
    ).then((resolved) => {
      const valid = resolved.filter((f): f is File => f !== null)
      if (valid.length > 0) {
        onFiles(valid)
      }
    })
  })
}

/**
 * Read and immediately delete the pending local Web Share Target payload stored by `sw.js`.
 */
export async function consumePendingSharePayload(): Promise<SharedInboxPayload | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return null

  return new Promise((resolve) => {
    let req: IDBOpenDBRequest
    try {
      req = indexedDB.open(SHARE_DB_NAME, 1)
    } catch {
      resolve(null)
      return
    }

    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME)
      }
    }

    req.onerror = () => resolve(null)
    req.onsuccess = () => {
      const db = req.result
      try {
        const tx = db.transaction(SHARE_STORE_NAME, 'readwrite')
        const store = tx.objectStore(SHARE_STORE_NAME)
        const getReq = store.get('latest')
        getReq.onsuccess = () => {
          const payload = getReq.result as SharedInboxPayload | undefined
          store.delete('latest')
          db.close()
          if (!payload || Date.now() - payload.createdAt > SHARE_TTL_MS) {
            resolve(null)
            return
          }
          resolve(payload)
        }
        getReq.onerror = () => {
          db.close()
          resolve(null)
        }
      } catch {
        db.close()
        resolve(null)
      }
    }
  })
}
