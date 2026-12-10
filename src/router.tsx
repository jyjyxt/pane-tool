import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { RouteErrorFallback } from '#/components/ui/RouteErrorFallback'
import { triggerChunkReload } from '#/lib/chunkRecovery'
import { routeTree } from './routeTree.gen'

let preloadListenerAttached = false

const ROUTE_CACHE_STALE_MS = 10 * 60 * 1000

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultStaleTime: ROUTE_CACHE_STALE_MS,
    defaultPreloadStaleTime: ROUTE_CACHE_STALE_MS,
    notFoundMode: 'root',
    defaultErrorComponent: RouteErrorFallback,
  })

  if (typeof window !== 'undefined' && !preloadListenerAttached) {
    preloadListenerAttached = true
    window.addEventListener('vite:preloadError', (event) => {
      // Only auto-reload when a real navigation is in progress (not a hover intent preload).
      if (
        router.state.status === 'pending' &&
        triggerChunkReload(router.state.location.href)
      ) {
        event.preventDefault()
      }
    })
  }

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
