import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'

export const Route = createFileRoute('/')({
  component: CatalogPage,
})

function CatalogPage() {
  return <CatalogView activeCategory="all" />
}
