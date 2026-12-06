import { createFileRoute } from '@tanstack/react-router'
import { SettingsView } from '#/components/settings/SettingsView'
import { SETTINGS_SEO, buildPageHead } from '#/lib/seo'
import { catalogRepository } from '#/tools/catalog/repository'

export const Route = createFileRoute('/settings')({
  loader: async () => {
    const [overview, groupedTools] = await Promise.all([
      catalogRepository.getOverview(),
      catalogRepository.listGroupedByCategory(),
    ])
    return { overview, groupedTools }
  },
  head: () => buildPageHead(SETTINGS_SEO),
  component: SettingsPage,
})

function SettingsPage() {
  const { overview, groupedTools } = Route.useLoaderData()
  return <SettingsView overview={overview} groupedTools={groupedTools} />
}
