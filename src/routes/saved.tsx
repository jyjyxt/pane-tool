import { createFileRoute } from '@tanstack/react-router'
import { CatalogView } from '#/components/catalog/CatalogView'

export const Route = createFileRoute('/saved')({
  head: () => ({
    meta: [
      {
        title: 'Saved Tools — PaneTool',
      },
    ],
  }),
  component: SavedPage,
})

function SavedPage() {
  return <CatalogView activeCategory="favorites" />
}
