import { createFileRoute } from '@tanstack/react-router'
import { AirPaneView } from '#/components/airpane/AirPaneView'
import { AIRPANE_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/airpane')({
  validateSearch: (search: Record<string, unknown>): { join?: string } => ({
    join:
      typeof search.join === 'string' && search.join.trim()
        ? search.join.trim().toUpperCase().slice(0, 12)
        : undefined,
  }),
  head: () => buildPageHead(AIRPANE_SEO),
  component: AirPanePage,
})

function AirPanePage() {
  const { join } = Route.useSearch()
  return <AirPaneView initialJoinCode={join} />
}
