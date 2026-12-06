import { createFileRoute, getRouteApi } from '@tanstack/react-router'
import { SettingsView } from '#/components/settings/SettingsView'
import { SETTINGS_SEO, buildPageHead } from '#/lib/seo'

const rootRoute = getRouteApi('__root__')

export const Route = createFileRoute('/settings')({
  head: () => buildPageHead(SETTINGS_SEO),
  component: SettingsPage,
})

function SettingsPage() {
  const { overview } = rootRoute.useLoaderData()
  return <SettingsView overview={overview} />
}
