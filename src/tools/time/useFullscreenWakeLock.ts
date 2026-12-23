import { useCallback, useEffect, useRef, useState } from 'react'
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

export function useWakeLock(shouldKeepAwake: boolean) {
  const [supported, setSupported] = useState(false)
  const [active, setActive] = useState(false)
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null)
  const acquiringRef = useRef(false)

  useEffect(() => {
    const nav = navigator as NavigatorWithWakeLock
    setSupported(Boolean(nav.wakeLock))
  }, [])

  useEffect(() => {
    const nav = navigator as NavigatorWithWakeLock
    if (!nav.wakeLock) return

    let cancelled = false

    const acquire = async () => {
      if (
        cancelled ||
        !shouldKeepAwake ||
        document.visibilityState !== 'visible' ||
        acquiringRef.current
      ) {
        return
      }
      if (sentinelRef.current && !sentinelRef.current.released) {
        setActive(true)
        return
      }
      acquiringRef.current = true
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
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null
            setActive(false)
          }
        })
      } catch {
        if (!cancelled && !sentinelRef.current) {
          setActive(false)
        }
      } finally {
        acquiringRef.current = false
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

  return { supported, active }
}

export function useFullscreenStage(stageRef: RefObject<HTMLElement | null>) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false)

  useEffect(() => {
    const onFullscreenChange = () => {
      const el = stageRef.current
      setIsNativeFullscreen(Boolean(el && document.fullscreenElement === el))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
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
    const el = stageRef.current
    if (!el) return
    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen()
        return
      } catch {
        // Fallback to overlay fullscreen if native API is blocked
      }
    }
    setIsPseudoFullscreen(true)
  }, [stageRef])

  const exit = useCallback(async () => {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      try {
        await document.exitFullscreen()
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

  return {
    isFullscreen,
    isNativeFullscreen,
    isPseudoFullscreen,
    enter,
    exit,
    toggle,
  }
}
