import { createFileRoute } from '@tanstack/react-router'
import { FeedbackHubView } from '#/components/feedback/FeedbackHubView'
import { FEEDBACK_SEO, buildPageHead } from '#/lib/seo'

type FeedbackSearchKind = 'bug' | 'idea' | 'ux'

interface FeedbackSearchParams {
  kind?: FeedbackSearchKind
  target?: string
  msg?: string
}

function parseKind(value: unknown): FeedbackSearchKind | undefined {
  return value === 'bug' || value === 'idea' || value === 'ux' ? value : undefined
}

function parseText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLen) : undefined
}

export const Route = createFileRoute('/feedback')({
  validateSearch: (search: Record<string, unknown>): FeedbackSearchParams => {
    const kind = parseKind(search.kind)
    const target = parseText(search.target, 80)
    const msg = parseText(search.msg, 1200)
    return {
      ...(kind ? { kind } : {}),
      ...(target ? { target } : {}),
      ...(msg ? { msg } : {}),
    }
  },
  head: () => buildPageHead(FEEDBACK_SEO),
  component: FeedbackPage,
})

function FeedbackPage() {
  const { kind, target, msg } = Route.useSearch()
  return (
    <FeedbackHubView
      initialKind={kind}
      initialTarget={target}
      initialMessage={msg}
    />
  )
}
