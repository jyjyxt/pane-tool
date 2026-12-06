const RELOAD_STORAGE_KEY = 'panetool:chunk-reload:v1'
const RELOAD_COOLDOWN_MS = 15_000
const RETRY_DELAY_MS = 250

interface ReloadRecord {
  target: string
  ts: number
}

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /unable to preload css/i,
  /loading chunk [\w-]+ failed/i,
  /chunkloaderror/i,
]

function extractErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === 'string') return msg
  }
  return ''
}

/**
 * Returns true when an error looks like a failed Vite/ESM dynamic import
 * (commonly caused by stale hashed chunks after a new Cloudflare Workers deploy
 * or a transient network drop during client-side navigation).
 */
export function isChunkLoadError(error: unknown): boolean {
  const message = extractErrorMessage(error)
  if (!message) return false
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message))
}

function readLastReload(): ReloadRecord | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(RELOAD_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ReloadRecord>
    if (typeof parsed.target === 'string' && typeof parsed.ts === 'number') {
      return { target: parsed.target, ts: parsed.ts }
    }
  } catch {
    // ignore storage errors
  }
  return null
}

function writeLastReload(record: ReloadRecord): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // ignore storage errors
  }
}

/**
 * Triggers a full document navigation/reload so the browser fetches the latest
 * HTML + asset manifest from the current deployment. Protected by a short
 * sessionStorage cooldown per target URL to prevent infinite reload loops when offline.
 */
export function triggerChunkReload(targetHref?: string): boolean {
  if (typeof window === 'undefined') return false

  const resolvedTarget = targetHref
    ? new URL(targetHref, window.location.origin).href
    : window.location.href

  const now = Date.now()
  const last = readLastReload()
  if (last && last.target === resolvedTarget && now - last.ts < RELOAD_COOLDOWN_MS) {
    return false
  }

  writeLastReload({ target: resolvedTarget, ts: now })

  if (resolvedTarget !== window.location.href) {
    window.location.assign(resolvedTarget)
  } else {
    window.location.reload()
  }
  return true
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/**
 * Wraps a dynamic `import()` loader with:
 * 1. One fast automatic retry for transient network blips.
 * 2. Automatic full-page reload when a stale post-deploy chunk hash is detected
 *    (returning a pending promise while the browser reloads so no error screen flashes).
 * 3. Safe fallback: rethrows if a reload was already attempted recently (e.g. offline),
 *    letting the Route ErrorBoundary render a manual Retry / Reload card.
 */
export async function importWithRetry<T>(
  loader: () => Promise<T>,
  options?: { reloadOnChunkError?: boolean; targetHref?: string },
): Promise<T> {
  const reloadOnChunkError = options?.reloadOnChunkError ?? true

  try {
    return await loader()
  } catch (firstError) {
    if (typeof window === 'undefined' || !isChunkLoadError(firstError)) {
      throw firstError
    }

    await delay(RETRY_DELAY_MS)

    try {
      return await loader()
    } catch (secondError) {
      if (
        reloadOnChunkError &&
        isChunkLoadError(secondError) &&
        triggerChunkReload(options?.targetHref)
      ) {
        return new Promise<T>(() => {
          // Keep Suspense fallback visible until the browser finishes reloading.
        })
      }
      throw secondError
    }
  }
}
