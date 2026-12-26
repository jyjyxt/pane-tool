import { flushSync } from 'react-dom'

export type ThemeTransitionSource =
  | { x: number; y: number }
  | {
      clientX: number
      clientY: number
      currentTarget?: EventTarget | null
    }
  | HTMLElement
  | null
  | undefined

interface ViewTransitionLike {
  ready: Promise<unknown>
  finished: Promise<unknown>
  skipTransition?: () => void
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike
}

const TRANSITION_ATTR = 'data-pt-theme-transition'
const RADIAL_DURATION_MS = 340
const RADIAL_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'

let activeTransition: ViewTransitionLike | null = null
let activeSeq = 0

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(value, min), max)
}

function getElementCenter(el: HTMLElement): { x: number; y: number } | null {
  try {
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) return null
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    }
  } catch {
    return null
  }
}

function resolveOrigin(source: ThemeTransitionSource): { x: number; y: number } {
  const vw = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1)
  const vh = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1)
  const fallback = { x: vw / 2, y: vh / 2 }

  if (!source) return fallback

  if (typeof HTMLElement !== 'undefined' && source instanceof HTMLElement) {
    const center = getElementCenter(source)
    return center
      ? { x: clamp(center.x, 0, vw), y: clamp(center.y, 0, vh) }
      : fallback
  }

  if ('x' in source && 'y' in source) {
    if (Number.isFinite(source.x) && Number.isFinite(source.y)) {
      return { x: clamp(source.x, 0, vw), y: clamp(source.y, 0, vh) }
    }
    return fallback
  }

  if ('clientX' in source && 'clientY' in source) {
    // Keyboard-activated buttons (Enter / Space) emit synthetic click events at (0, 0).
    // Expand from the button's visual center instead of the top-left corner.
    if (
      source.clientX === 0 &&
      source.clientY === 0 &&
      typeof HTMLElement !== 'undefined' &&
      source.currentTarget instanceof HTMLElement
    ) {
      const center = getElementCenter(source.currentTarget)
      if (center) {
        return { x: clamp(center.x, 0, vw), y: clamp(center.y, 0, vh) }
      }
    }

    if (Number.isFinite(source.clientX) && Number.isFinite(source.clientY)) {
      return {
        x: clamp(source.clientX, 0, vw),
        y: clamp(source.clientY, 0, vh),
      }
    }
  }

  return fallback
}

function canRunRadialTransition(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  if (document.visibilityState !== 'visible') {
    return false
  }
  // Skip View Transitions while native Fullscreen is active to avoid Top Layer conflicts.
  if (document.fullscreenElement) {
    return false
  }
  const doc = document as DocumentWithViewTransition
  if (typeof doc.startViewTransition !== 'function') {
    return false
  }
  if (typeof document.documentElement.animate !== 'function') {
    return false
  }
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false
    }
  } catch {
    return false
  }
  return true
}

function clearTransitionMarker(seq: number) {
  if (seq !== activeSeq) return
  activeTransition = null
  if (typeof document !== 'undefined') {
    document.documentElement.removeAttribute(TRANSITION_ATTR)
  }
}

/**
 * Runs a theme or color-mode DOM/state update inside a fast radial View Transition
 * expanding from the triggering click/button (or viewport center for shortcuts).
 *
 * Strictly fail-safe: always applies the update even if View Transitions are
 * unsupported, reduced-motion is active, fullscreen is open, rapid clicks interrupt
 * an in-flight transition, or the browser aborts/throws mid-transition.
 */
export function runRadialThemeTransition(
  applyUpdate: () => void,
  source?: ThemeTransitionSource,
): void {
  if (!canRunRadialTransition()) {
    applyUpdate()
    return
  }

  const doc = document as DocumentWithViewTransition
  const startViewTransition = doc.startViewTransition
  if (typeof startViewTransition !== 'function') {
    applyUpdate()
    return
  }

  const { x, y } = resolveOrigin(source)
  const vw = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1)
  const vh = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1)
  const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y))

  // Interrupt any in-flight transition so rapid clicks or Alt+T bursts never queue.
  if (activeTransition) {
    try {
      activeTransition.skipTransition?.()
    } catch {
      // ignore if already finished
    }
    activeTransition = null
  }

  const seq = ++activeSeq
  const root = document.documentElement
  root.setAttribute(TRANSITION_ATTR, 'active')

  let applied = false
  const commit = () => {
    if (applied) return
    applied = true
    let ran = false
    try {
      flushSync(() => {
        ran = true
        applyUpdate()
      })
    } catch {
      if (!ran) {
        applyUpdate()
      }
    }
  }

  let transition: ViewTransitionLike
  try {
    transition = startViewTransition.call(doc, commit)
  } catch {
    clearTransitionMarker(seq)
    commit()
    return
  }

  activeTransition = transition

  Promise.resolve(transition.ready)
    .then(() => {
      if (seq !== activeSeq) return
      try {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: RADIAL_DURATION_MS,
            easing: RADIAL_EASING,
            fill: 'both',
            pseudoElement: '::view-transition-new(root)',
          },
        )
      } catch {
        try {
          transition.skipTransition?.()
        } catch {
          // ignore
        }
      }
    })
    .catch(() => {
      // Transition was skipped or aborted before ready; guarantee the update still ran.
      commit()
    })

  Promise.resolve(transition.finished)
    .catch(() => {
      // Swallow AbortError / InvalidStateError on skipped transitions.
    })
    .finally(() => {
      commit()
      clearTransitionMarker(seq)
    })
}
