import { useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import {
  loadAnalyticsScripts,
  normalizePagePath,
  trackPageView,
} from '#/lib/analytics'

/**
 * Tracks page views by normalized `pathname` across initial loads and
 * TanStack Router client-side navigations, while deferring external GTM/GA
 * script injection until the browser is idle.
 */
export function AnalyticsTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const lastTrackedPathRef = useRef<string | null>(null)

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(() => loadAnalyticsScripts(), {
        timeout: 2000,
      })
      return () => win.cancelIdleCallback?.(idleId)
    }
    const timer = window.setTimeout(() => loadAnalyticsScripts(), 1500)
    return () => window.clearTimeout(timer)
  }, [])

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
