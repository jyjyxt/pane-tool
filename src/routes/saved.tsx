import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { SAVED_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/saved')({
  head: () => buildPageHead(SAVED_SEO),
  component: SavedPage,
})

function SavedPage() {
  return <CatalogView activeCategory="favorites" />
}
