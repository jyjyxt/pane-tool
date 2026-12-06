import { createFileRoute } from '@tanstack/react-router'
import { PrivacyView } from '#/components/legal/PrivacyView'
import { PRIVACY_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/privacy')({
  head: () => buildPageHead(PRIVACY_SEO),
  component: PrivacyPage,
})

function PrivacyPage() {
  return <PrivacyView />
}
