import type { LocaleId } from '#/i18n/types'
import { ensureBuiltinOmniDetectors } from './detectors/index'
import { runFileRoutes, runTextDetectors } from './registry'
import type { OmniDetectMode, OmniFileDetection, OmniTextDetection } from './types'

export type {
  OmniDetectMode,
  OmniField,
  OmniFieldTone,
  OmniFileDetection,
  OmniFileRouteRule,
  OmniLocalizedText,
  OmniTextDetectContext,
  OmniTextDetection,
  OmniTextDetector,
  OmniToolAction,
} from './types'

export { formatByteSize } from './utils'

/**
 * Synchronously sniff text via all registered Omni detectors (priority ordered).
 */
export function sniffText(
  raw: string,
  locale: LocaleId,
  options?: { mode?: OmniDetectMode },
): OmniTextDetection | null {
  ensureBuiltinOmniDetectors()
  return runTextDetectors(raw, locale, options?.mode ?? 'search')
}

/**
 * Classify files & build recommended tool actions via registered file route rules.
 */
export function sniffFiles(files: File[], locale: LocaleId): OmniFileDetection {
  ensureBuiltinOmniDetectors()
  return runFileRoutes(files, locale)
}
