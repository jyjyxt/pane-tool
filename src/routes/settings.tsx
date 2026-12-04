import { createFileRoute } from '@tanstack/react-router'
import { SettingsView } from '#/components/settings/SettingsView'
import { SETTINGS_SEO, buildPageHeadMeta } from '#/lib/seo'

export const Route = createFileRoute('/settings')({
  head: () => ({
    meta: buildPageHeadMeta(SETTINGS_SEO),
  }),
  component: SettingsPage,
})

function SettingsPage() {
  return <SettingsView />
}
