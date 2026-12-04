import { createFileRoute } from '@tanstack/react-router'
import { SettingsView } from '#/components/settings/SettingsView'

export const Route = createFileRoute('/settings')({
  head: () => ({
    meta: [
      {
        title: 'Settings — PaneTool',
      },
    ],
  }),
  component: SettingsPage,
})

function SettingsPage() {
  return <SettingsView />
}
