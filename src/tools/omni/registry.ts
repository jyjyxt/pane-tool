import type { LocaleId } from '#/i18n/types'
import type {
  OmniAsyncTextDetector,
  OmniDetectMode,
  OmniFileDetection,
  OmniFileRouteRule,
  OmniTextDetectContext,
  OmniTextDetection,
  OmniTextDetector,
} from './types'
import { formatByteSize } from './utils'

/**
 * Extensible Omni Plugin Registry.
 *
 * Adding a new instant detector or file family takes a single registration call:
 *
 * ```ts
 * registerTextDetector({
 *   id: 'semver',
 *   priority: 55,
 *   modes: ['search', 'paste'],
 *   detect: ({ trimmed, locale }) => { ... },
 * })
 *
 * registerFileRoute({
 *   id: 'font',
 *   priority: 70,
 *   kind: 'font',
 *   match: (file) => /\.(woff2?|ttf|otf)$/i.test(file.name),
 *   buildDetection: ({ files, locale, totalBytes, subtitle }) => ({ ... }),
 * })
 * ```
 *
 * Every registered plugin runs inside an isolated `try / catch` boundary so a
 * faulty or experimental detector can never break `⌘K` or global paste/drop.
 */

const textDetectors = new Map<string, OmniTextDetector>()
const asyncTextDetectors = new Map<string, OmniAsyncTextDetector>()
const fileRoutes = new Map<string, OmniFileRouteRule>()

let sortedTextCache: OmniTextDetector[] | null = null
let sortedAsyncCache: OmniAsyncTextDetector[] | null = null
let sortedFileCache: OmniFileRouteRule[] | null = null

let fallbackFileRoute: OmniFileRouteRule | null = null

function getSortedTextDetectors(): OmniTextDetector[] {
  if (!sortedTextCache) {
    sortedTextCache = Array.from(textDetectors.values()).sort((a, b) => b.priority - a.priority)
  }
  return sortedTextCache
}

function getSortedAsyncDetectors(): OmniAsyncTextDetector[] {
  if (!sortedAsyncCache) {
    sortedAsyncCache = Array.from(asyncTextDetectors.values()).sort(
      (a, b) => b.priority - a.priority,
    )
  }
  return sortedAsyncCache
}

function getSortedFileRoutes(): OmniFileRouteRule[] {
  if (!sortedFileCache) {
    sortedFileCache = Array.from(fileRoutes.values()).sort((a, b) => b.priority - a.priority)
  }
  return sortedFileCache
}

/** Register (or replace by `id`) a synchronous text/compute detector. Returns an unregister fn. */
export function registerTextDetector(detector: OmniTextDetector): () => void {
  textDetectors.set(detector.id, detector)
  sortedTextCache = null
  return () => {
    if (textDetectors.get(detector.id) === detector) {
      textDetectors.delete(detector.id)
      sortedTextCache = null
    }
  }
}

/** Register (or replace by `id`) an async / AI text detector. Returns an unregister fn. */
export function registerAsyncTextDetector(detector: OmniAsyncTextDetector): () => void {
  asyncTextDetectors.set(detector.id, detector)
  sortedAsyncCache = null
  return () => {
    if (asyncTextDetectors.get(detector.id) === detector) {
      asyncTextDetectors.delete(detector.id)
      sortedAsyncCache = null
    }
  }
}

/** Register (or replace by `id`) a file family routing rule. Returns an unregister fn. */
export function registerFileRoute(rule: OmniFileRouteRule): () => void {
  fileRoutes.set(rule.id, rule)
  sortedFileCache = null
  return () => {
    if (fileRoutes.get(rule.id) === rule) {
      fileRoutes.delete(rule.id)
      sortedFileCache = null
    }
  }
}

/** Set the fallback file route used for mixed or unrecognized files. */
export function setFallbackFileRoute(rule: OmniFileRouteRule): void {
  fallbackFileRoute = rule
}

export function listTextDetectors(): readonly OmniTextDetector[] {
  return getSortedTextDetectors()
}

export function listFileRoutes(): readonly OmniFileRouteRule[] {
  return getSortedFileRoutes()
}

export function runTextDetectors(
  raw: string,
  locale: LocaleId,
  mode: OmniDetectMode = 'search',
): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const ctx: OmniTextDetectContext = { raw, trimmed, locale, mode }
  for (const detector of getSortedTextDetectors()) {
    const allowedModes = detector.modes ?? ['search', 'paste']
    if (!allowedModes.includes(mode)) continue
    try {
      if (detector.quickCheck && !detector.quickCheck(trimmed)) continue
      const match = detector.detect(ctx)
      if (match) return match
    } catch {
      // Isolate individual detector errors so Omni remains resilient
    }
  }
  return null
}

export async function runAsyncTextDetectors(
  raw: string,
  locale: LocaleId,
  options?: { mode?: OmniDetectMode; signal?: AbortSignal },
): Promise<OmniTextDetection | null> {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const mode = options?.mode ?? 'search'
  const ctx: OmniTextDetectContext = { raw, trimmed, locale, mode }

  for (const detector of getSortedAsyncDetectors()) {
    if (options?.signal?.aborted) return null
    const allowedModes = detector.modes ?? ['search', 'paste']
    if (!allowedModes.includes(mode)) continue
    try {
      const match = await detector.detect(ctx, options?.signal)
      if (match) return match
    } catch {
      // Isolate async detector errors
    }
  }
  return null
}

/** Optional file-group coalescing rules (e.g. mixed PNG + SVG + HEIC still routes as `image`). */
const FILE_FAMILY_GROUPS: Record<string, readonly string[]> = {
  image: ['image', 'svg', 'heic'],
}

export function runFileRoutes(files: File[], locale: LocaleId): OmniFileDetection {
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
  const firstName = files[0]?.name ?? ''
  const subtitle =
    files.length === 1
      ? `${firstName} · ${formatByteSize(totalBytes)}`
      : `${files
          .slice(0, 2)
          .map((f) => f.name)
          .join(', ')}${files.length > 2 ? ` +${files.length - 2}` : ''} · ${formatByteSize(totalBytes)}`

  const rules = getSortedFileRoutes()
  const matchedRules = new Map<string, OmniFileRouteRule>()

  for (const file of files) {
    let matched: OmniFileRouteRule | null = null
    for (const rule of rules) {
      try {
        if (rule.match(file)) {
          matched = rule
          break
        }
      } catch {
        // ignore faulty matcher
      }
    }
    matchedRules.set(matched ? matched.kind : '__other__', matched ?? fallbackFileRoute!)
  }

  let chosenRule: OmniFileRouteRule | null = null
  if (matchedRules.size === 1) {
    const [onlyKind, onlyRule] = Array.from(matchedRules.entries())[0]
    if (onlyKind !== '__other__') {
      chosenRule = onlyRule
    }
  } else {
    const matchedKinds = Array.from(matchedRules.keys())
    for (const [groupKind, members] of Object.entries(FILE_FAMILY_GROUPS)) {
      if (matchedKinds.every((k) => members.includes(k))) {
        chosenRule = rules.find((r) => r.kind === groupKind) ?? null
        break
      }
    }
  }

  const finalRule = chosenRule ?? fallbackFileRoute
  if (finalRule) {
    return finalRule.buildDetection({ files, locale, totalBytes, subtitle })
  }

  return {
    kind: 'mixed',
    badge: 'FILES',
    title: `${files.length} Files`,
    subtitle,
    files,
    totalBytes,
    actions: [],
  }
}
