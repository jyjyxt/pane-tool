import { createFileRoute } from '@tanstack/react-router'
import { SettingsView } from '#/components/settings/SettingsView'
import { SETTINGS_SEO, buildPageHead } from '#/lib/seo'
import { catalogRepository } from '#/tools/catalog/repository'

export const Route = createFileRoute('/settings')({
  loader: async () => ({
    overview: await catalogRepository.getOverview(),
  }),
  head: () => buildPageHead(SETTINGS_SEO),
  component: SettingsPage,
})

function SettingsPage() {
  const { overview } = Route.useLoaderData()
  return <SettingsView overview={overview} />
}
