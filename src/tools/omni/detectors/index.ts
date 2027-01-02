import { registerAirlockDetectors } from './airlockDetectors'
import { registerEverydayTextDetectors } from './everydayDetectors'
import { registerBuiltinFileRoutes } from './fileRoutes'
import { registerBuiltinTextDetectors } from './textDetectors'

let initialized = false

/**
 * Idempotently registers all built-in Omni text detectors and file routing rules.
 */
export function ensureBuiltinOmniDetectors(): void {
  if (initialized) return
  initialized = true
  registerAirlockDetectors()
  registerBuiltinTextDetectors()
  registerEverydayTextDetectors()
  registerBuiltinFileRoutes()
}
