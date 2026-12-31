/**
 * Lightweight browser runtime helpers for crisp, power-efficient `<canvas>` & `rAF` stages:
 * - `observeDevicePixelRatio`: re-syncs backing store on zoom or cross-monitor DPR changes.
 * - `observeElementVisibility`: gates offscreen/background-tab loops via `IntersectionObserver` + `visibilitychange`.
 */

export function observeDevicePixelRatio(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }

  let disposed = false
  let cleanupCurrent: (() => void) | null = null

  const bind = () => {
    if (disposed) return
    const dpr = window.devicePixelRatio || 1
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)

    const handleChange = () => {
      if (disposed) return
      cleanupCurrent?.()
      cleanupCurrent = null
      try {
        onChange()
      } finally {
        if (!disposed) bind()
      }
    }

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange, { once: true })
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(handleChange)
    }

    cleanupCurrent = () => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', handleChange)
      } else if (typeof mq.removeListener === 'function') {
        mq.removeListener(handleChange)
      }
    }
  }

  bind()

  return () => {
    disposed = true
    cleanupCurrent?.()
    cleanupCurrent = null
  }
}

export function observeElementVisibility(
  el: Element,
  onChange: (visible: boolean) => void,
  rootMargin = '80px',
): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {}
  }

  let inViewport = true
  let lastVisible = !document.hidden

  const emit = () => {
    const next = inViewport && !document.hidden
    if (next !== lastVisible) {
      lastVisible = next
      onChange(next)
    }
  }

  let io: IntersectionObserver | null = null
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) return
        inViewport = entry.isIntersecting
        emit()
      },
      { rootMargin },
    )
    io.observe(el)
  }

  const onVisibilityChange = () => emit()
  document.addEventListener('visibilitychange', onVisibilityChange)

  return () => {
    io?.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}
