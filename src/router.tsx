import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { RouteErrorFallback } from '#/components/ui/RouteErrorFallback'
import { triggerChunkReload } from '#/lib/chunkRecovery'
import { routeTree } from './routeTree.gen'

let preloadListenerAttached = false

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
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
