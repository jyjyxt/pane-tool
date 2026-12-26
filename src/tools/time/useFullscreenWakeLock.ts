import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'

interface WakeLockSentinelLike {
  released: boolean
  release: () => Promise<void>
  addEventListener?: (type: 'release', listener: () => void) => void
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>
  }
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null
  const doc = document as FullscreenDocument
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

export function useWakeLock(shouldKeepAwake: boolean) {
  const [supported, setSupported] = useState(false)
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null)

  useEffect(() => {
    const nav = navigator as NavigatorWithWakeLock
    setSupported(Boolean(nav.wakeLock))
  }, [])

  useEffect(() => {
    const nav = navigator as NavigatorWithWakeLock
    if (!nav.wakeLock) {
      setActive(false)
      setError(null)
      return
    }

    let cancelled = false
    let acquiring = false

    const acquire = async () => {
      if (
        cancelled ||
        !shouldKeepAwake ||
        document.visibilityState !== 'visible' ||
        acquiring
      ) {
        return
      }
      if (sentinelRef.current && !sentinelRef.current.released) {
        setActive(true)
        setError(null)
        return
      }
      acquiring = true
      try {
        const sentinel = await nav.wakeLock!.request('screen')
        if (cancelled) {
          void sentinel.release().catch(() => {})
          return
        }
        const prev = sentinelRef.current
        if (prev && !prev.released && prev !== sentinel) {
          void prev.release().catch(() => {})
        }
        sentinelRef.current = sentinel
        setActive(true)
        setError(null)
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null
            setActive(false)
          }
        })
      } catch (err) {
        if (!cancelled && !sentinelRef.current) {
          setActive(false)
          setError(err instanceof Error ? err.message : 'Wake Lock unavailable')
        }
      } finally {
        acquiring = false
      }
    }

    const release = async () => {
      const current = sentinelRef.current
      sentinelRef.current = null
      if (current && !current.released) {
        try {
          await current.release()
        } catch {
          // ignore
        }
      }
      if (!sentinelRef.current) {
        setActive(false)
      }
      if (!shouldKeepAwake) {
        setError(null)
      }
    }

    if (shouldKeepAwake) {
      void acquire()
    } else {
      void release()
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwake) {
        void acquire()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibility)
      void release()
    }
  }, [shouldKeepAwake])

  return useMemo(() => ({ supported, active, error }), [supported, active, error])
}

export function useFullscreenStage(stageRef: RefObject<HTMLElement | null>) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false)
  const [nativeSupported, setNativeSupported] = useState(false)

  useEffect(() => {
    const doc = document as Document & { webkitFullscreenEnabled?: boolean }
    const el = stageRef.current as FullscreenElement | null
    const canRequest = Boolean(
      el &&
        (typeof el.requestFullscreen === 'function' ||
          typeof el.webkitRequestFullscreen === 'function'),
    )
    const enabled =
      doc.fullscreenEnabled !== undefined
        ? Boolean(doc.fullscreenEnabled)
        : doc.webkitFullscreenEnabled !== undefined
          ? Boolean(doc.webkitFullscreenEnabled)
          : canRequest
    setNativeSupported(canRequest && enabled)
  }, [stageRef])

  useEffect(() => {
    const onFullscreenChange = () => {
      const el = stageRef.current
      const native = Boolean(el && getFullscreenElement() === el)
      setIsNativeFullscreen(native)
      if (native) {
        // Native OS fullscreen has taken over; clear pseudo flag so Esc exits cleanly in one press
        setIsPseudoFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    document.addEventListener('webkitfullscreenchange', onFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange)
    }
  }, [stageRef])

  useEffect(() => {
    if (!isPseudoFullscreen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPseudoFullscreen(false)
      }
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isPseudoFullscreen])

  const enter = useCallback(async () => {
    const el = stageRef.current as FullscreenElement | null
    if (!el) return
    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen()
        return
      } catch {
        // Fallback to prefixed or overlay fullscreen if native API is blocked
      }
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      try {
        await el.webkitRequestFullscreen()
        return
      } catch {
        // Fallback to overlay fullscreen if prefixed API is blocked
      }
    }
    setIsPseudoFullscreen(true)
  }, [stageRef])

  const enterPseudo = useCallback(() => {
    setIsPseudoFullscreen(true)
  }, [])

  const exit = useCallback(async () => {
    const doc = document as FullscreenDocument
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      try {
        await doc.exitFullscreen()
      } catch {
        // ignore
      }
    } else if (
      doc.webkitFullscreenElement &&
      typeof doc.webkitExitFullscreen === 'function'
    ) {
      try {
        await doc.webkitExitFullscreen()
      } catch {
        // ignore
      }
    }
    setIsPseudoFullscreen(false)
  }, [])

  const isFullscreen = isNativeFullscreen || isPseudoFullscreen

  const toggle = useCallback(() => {
    if (isFullscreen) {
      void exit()
    } else {
      void enter()
    }
  }, [isFullscreen, enter, exit])

  return useMemo(
    () => ({
      isFullscreen,
      isNativeFullscreen,
      isPseudoFullscreen,
      nativeSupported,
      enter,
      enterPseudo,
      exit,
      toggle,
    }),
    [
      isFullscreen,
      isNativeFullscreen,
      isPseudoFullscreen,
      nativeSupported,
      enter,
      enterPseudo,
      exit,
      toggle,
    ],
  )
}
