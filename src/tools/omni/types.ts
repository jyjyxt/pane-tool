import type { LocaleId } from '#/i18n/types'

export type OmniLocalizedText = string | Record<LocaleId, string>

export type OmniFieldTone = 'default' | 'accent' | 'good' | 'warn'

export interface OmniField {
  label: string
  value: string
  tone?: OmniFieldTone
  copyValue?: string
}

export interface OmniToolAction {
  toolId: string
  route: 'tool' | 'workflows' | 'airlock' | 'airpane'
  label: string
  badge?: string
  relayKind: 'text' | 'files'
  relayText?: string
}

export type OmniDetectMode = 'search' | 'paste'

export interface OmniTextDetection {
  /** Unique detector / format identifier (open string union for custom plugins). */
  kind: string
  badge: string
  title: string
  summary: string
  statusBadge?: { label: string; tone: OmniFieldTone }
  swatchColor?: string
  fields: OmniField[]
  previewCode?: string
  primaryCopyLabel: string
  primaryCopyValue: string
  actions: OmniToolAction[]
}

export interface OmniFileDetection {
  /** Unique file group identifier (open string for custom file route plugins). */
  kind: string
  badge: string
  title: string
  subtitle: string
  files: File[]
  totalBytes: number
  textFileKind?: string
  actions: OmniToolAction[]
}

export interface OmniTextDetectContext {
  raw: string
  trimmed: string
  locale: LocaleId
  mode: OmniDetectMode
}

/**
 * Synchronous text / instant-compute detector plugin.
 * Register new detectors via `registerTextDetector(...)`.
 */
export interface OmniTextDetector {
  /** Stable unique ID (re-registering with the same ID replaces the previous entry). */
  id: string
  /** Higher priority runs earlier (built-in range: 10..100). */
  priority: number
  /** Which Omni entry surfaces this detector participates in. Defaults to `['search', 'paste']`. */
  modes?: readonly OmniDetectMode[]
  /** Optional quick pre-filter before running full parse logic. */
  quickCheck?: (trimmed: string) => boolean
  /** Return a structured detection card, or `null` if input does not match. */
  detect: (ctx: OmniTextDetectContext) => OmniTextDetection | null
}

/**
 * Optional asynchronous detector extension point (e.g. Chrome Prompt API `window.ai`,
 * WebGPU local classifier, or WebMCP intent router).
 */
export interface OmniAsyncTextDetector {
  id: string
  priority: number
  modes?: readonly OmniDetectMode[]
  detect: (
    ctx: OmniTextDetectContext,
    signal?: AbortSignal,
  ) => Promise<OmniTextDetection | null>
}

/**
 * Declarative file-classification & tool-routing plugin.
 * Register new file families (e.g. fonts, archives, parquet, subtitles) via `registerFileRoute(...)`.
 */
export interface OmniFileRouteRule {
  id: string
  /** Higher priority matches first when classifying each file. */
  priority: number
  /** File kind slug emitted by this rule (e.g. `'image'`, `'pdf'`, `'video'`, `'font'`). */
  kind: string
  /** Whether a given File belongs to this rule. */
  match: (file: File) => boolean
  /** Build the OmniFileDetection card for a matched batch of files. */
  buildDetection: (params: {
    files: File[]
    locale: LocaleId
    totalBytes: number
    subtitle: string
  }) => OmniFileDetection
}
