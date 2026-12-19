import { createFileRoute } from '@tanstack/react-router'
import { AirlockView } from '#/components/airlock/AirlockView'
import { AIRLOCK_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/airlock')({
  head: () => buildPageHead(AIRLOCK_SEO),
  component: AirlockPage,
})

function AirlockPage() {
  return <AirlockView />
}
