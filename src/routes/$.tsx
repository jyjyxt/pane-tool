import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { SITE_NAME, buildPageHead, getNotFoundMeta } from '#/lib/seo'

export const Route = createFileRoute('/$')({
  loader: ({ params }) => {
    throw notFound({ data: { splat: params._splat ?? '' } })
  },
  head: () => buildPageHead(getNotFoundMeta()),
  notFoundComponent: CatchAllNotFound,
  component: CatchAllNotFound,
})

function CatchAllNotFound({ data }: { data?: unknown }) {
  const { messages } = useI18n()
  const splat =
    data && typeof data === 'object' && 'splat' in data && typeof data.splat === 'string'
      ? data.splat
      : ''

  return (
    <ToolPanel
      eyebrow={messages.workspace.notFoundEyebrow}
      title="Page Not Found"
      headingLevel="h1"
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        {splat
          ? `No page exists at /${splat} on ${SITE_NAME}.`
          : `The requested page could not be found on ${SITE_NAME}.`}{' '}
        Browse all local-first image, video, data, and developer tools in the catalog.
      </p>
      <div className="mt-4">
        <Link
          to="/"
          className="pt-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs"
        >
          {messages.common.backToCatalog}
        </Link>
      </div>
    </ToolPanel>
  )
}
