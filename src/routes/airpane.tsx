import { createFileRoute } from '@tanstack/react-router'
import { AirPaneView, type AirPaneDeckMode } from '#/components/airpane/AirPaneView'
import { AIRPANE_SEO, buildPageHead } from '#/lib/seo'

function parseMode(raw: unknown): AirPaneDeckMode | undefined {
  if (raw === 'sign' || raw === 'scan' || raw === 'files') return raw
  return undefined
}

export const Route = createFileRoute('/airpane')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { join?: string; mode?: AirPaneDeckMode } => ({
    join:
      typeof search.join === 'string' && search.join.trim()
        ? search.join.trim().toUpperCase().slice(0, 12)
        : undefined,
    mode: parseMode(search.mode),
  }),
  head: () => buildPageHead(AIRPANE_SEO),
  component: AirPanePage,
})

function AirPanePage() {
  const { join, mode } = Route.useSearch()
  return <AirPaneView initialJoinCode={join} initialMode={mode} />
}
