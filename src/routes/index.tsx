import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'
import { DEFAULT_SEO, buildPageHeadMeta } from '#/lib/seo'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: buildPageHeadMeta(DEFAULT_SEO),
  }),
  component: CatalogPage,
})

function CatalogPage() {
  return <CatalogView activeCategory="all" />
}
