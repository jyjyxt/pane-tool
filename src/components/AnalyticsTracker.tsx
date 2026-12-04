import { useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { normalizePagePath, trackPageView } from '#/lib/analytics'

/**
 * Tracks page views by normalized `pathname` across initial loads and
 * TanStack Router client-side navigations.
 */
export function AnalyticsTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const lastTrackedPathRef = useRef<string | null>(null)

  useEffect(() => {
    const normalizedPath = normalizePagePath(pathname)
    if (lastTrackedPathRef.current === normalizedPath) {
      return
    }

    const frameId = window.requestAnimationFrame(() => {
      if (lastTrackedPathRef.current === normalizedPath) {
        return
      }
      lastTrackedPathRef.current = normalizedPath
      trackPageView(normalizedPath, document.title)
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [pathname])

  return null
}
