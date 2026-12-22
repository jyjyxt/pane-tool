import { createFileRoute } from '@tanstack/react-router'
import { HookBinView } from '#/components/hookbin/HookBinView'
import { HOOKBIN_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/hookbin')({
  head: () => buildPageHead(HOOKBIN_SEO),
  component: HookBinPage,
})

function HookBinPage() {
  return <HookBinView />
}
