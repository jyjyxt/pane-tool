import { createFileRoute } from '@tanstack/react-router'
import { FeedbackHubView } from '#/components/feedback/FeedbackHubView'
import { FEEDBACK_SEO, buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/feedback')({
  head: () => buildPageHead(FEEDBACK_SEO),
  component: FeedbackPage,
})

function FeedbackPage() {
  return <FeedbackHubView />
}
