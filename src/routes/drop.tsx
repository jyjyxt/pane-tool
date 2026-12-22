import { createFileRoute } from '@tanstack/react-router'
import { BurnDropView } from '#/components/drop/BurnDropView'
import { DROP_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/drop')({
  validateSearch: (search: Record<string, unknown>): { id?: string; code?: string } => ({
    id:
      typeof search.id === 'string' && search.id.trim()
        ? search.id.trim().slice(0, 48)
        : undefined,
    code:
      typeof search.code === 'string' && search.code.trim()
        ? search.code.trim().toUpperCase().slice(0, 10)
        : undefined,
  }),
  head: () => buildPageHead(DROP_SEO),
  component: DropPage,
})

function DropPage() {
  const { id, code } = Route.useSearch()
  return <BurnDropView initialId={id} initialCode={code} />
}
