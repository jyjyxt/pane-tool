import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { buildPageHead, getHomeMeta } from '#/lib/seo'

export const Route = createFileRoute('/')({
  head: () => buildPageHead(getHomeMeta()),
  component: CatalogPage,
})

function CatalogPage() {
  return <CatalogView activeCategory="all" />
}
