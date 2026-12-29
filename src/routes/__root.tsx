import { HeadContent, Link, Scripts, createRootRoute, useMatch } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { AnalyticsTracker } from '#/components/AnalyticsTracker'
import { AppShell } from '#/components/shells/AppShell'
import { ToolPanel } from '#/components/ui/Primitives'
import { I18nProvider, useI18n } from '#/i18n/I18nProvider'
import {
  GTM_INIT_SCRIPT,
  GTM_NOSCRIPT_SRC,
} from '#/lib/analytics'
import { DEFAULT_SEO, SITE_NAME, SITE_URL, buildPageHeadMeta } from '#/lib/seo'
import { AirPaneProvider } from '#/store/AirPaneProvider'
import { WorkbenchProvider } from '#/store/WorkbenchProvider'
import { ToolboxProvider } from '#/store/useToolboxStore'
import { THEME_INIT_SCRIPT, ThemeProvider } from '#/themes/ThemeProvider'
import { catalogRepository } from '#/tools/catalog/repository'
import appCss from '../styles.css?url'

function parseTruthyEnv(value: string | undefined): boolean {
  if (!value) return false
  const normalized = value.trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on'
}

function readRuntimeDeploymentFlags() {
  const env = typeof process !== 'undefined' ? process.env : undefined
  const selfHosted = parseTruthyEnv(env?.SELF_HOSTED)
  const disableAnalytics =
    import.meta.env.DEV || selfHosted || parseTruthyEnv(env?.PANETOOL_DISABLE_ANALYTICS)
  const offlineFonts = parseTruthyEnv(env?.PANETOOL_OFFLINE_FONTS)
  return {
    selfHosted,
    analyticsEnabled: !disableAnalytics,
    offlineFonts,
  }
}

export const Route = createRootRoute({
  staleTime: Infinity,
  loader: async () => ({
    overview: await catalogRepository.getOverview(),
    runtimeFlags: readRuntimeDeploymentFlags(),
  }),
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      ...buildPageHeadMeta({
        title: DEFAULT_SEO.title,
        description: DEFAULT_SEO.description,
      }),
      {
        property: 'og:type',
        content: 'website',
      },
      {
        property: 'og:site_name',
        content: SITE_NAME,
      },
      {
        name: 'apple-mobile-web-app-capable',
        content: 'yes',
      },
      {
        name: 'apple-mobile-web-app-title',
        content: SITE_NAME,
      },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'black-translucent',
      },
    ],
    links: [
      {
        rel: 'manifest',
        href: '/manifest.webmanifest',
      },
      {
        rel: 'search',
        type: 'application/opensearchdescription+xml',
        title: SITE_NAME,
        href: '/opensearch.xml',
      },
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
      {
        rel: 'icon',
        type: 'image/x-icon',
        href: '/favicon.ico',
        sizes: '32x32',
      },
      {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        href: '/apple-touch-icon.png',
      },
      {
        rel: 'alternate',
        type: 'text/plain',
        href: `${SITE_URL}/llms.txt`,
        title: `${SITE_NAME} LLM Index`,
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  notFoundComponent: RootNotFound,
  shellComponent: RootDocument,
})

function RootNotFound() {
  const { messages } = useI18n()

  return (
    <ToolPanel
      eyebrow={messages.workspace.notFoundEyebrow}
      title="Page Not Found"
      headingLevel="h1"
    >
      <p className="text-sm text-[var(--pt-ink-soft)]">
        The requested page could not be found on {SITE_NAME}. Browse the full catalog of
        local-first browser tools below.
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

function RootDocument({ children }: { children: React.ReactNode }) {
  const rootMatch = useMatch({ from: '__root__', shouldThrow: false })
  const overview = rootMatch?.loaderData?.overview
  const runtimeFlags = rootMatch?.loaderData?.runtimeFlags
  const analyticsEnabled = !import.meta.env.DEV && (runtimeFlags?.analyticsEnabled ?? true)
  const offlineFonts = runtimeFlags?.offlineFonts ?? false

  return (
    <html
      lang="en"
      data-theme="nudge"
      data-color-mode="light"
      data-pt-no-analytics={analyticsEnabled ? undefined : 'true'}
      data-pt-offline-fonts={offlineFonts ? 'true' : undefined}
      suppressHydrationWarning
    >
      <head>
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F4F4F1" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0B0B0C" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
        {analyticsEnabled ? (
          <script dangerouslySetInnerHTML={{ __html: GTM_INIT_SCRIPT }} />
        ) : null}
      </head>
      <body>
        {analyticsEnabled ? (
          <>
            <noscript>
              <iframe
                src={GTM_NOSCRIPT_SRC}
                height="0"
                width="0"
                style={{ display: 'none', visibility: 'hidden' }}
                title="Google Tag Manager"
              />
            </noscript>
            <AnalyticsTracker />
          </>
        ) : null}
        <I18nProvider>
          <ThemeProvider>
            <ToolboxProvider>
              <AirPaneProvider>
                <WorkbenchProvider>
                  <AppShell overview={overview}>{children}</AppShell>
                </WorkbenchProvider>
              </AirPaneProvider>
            </ToolboxProvider>
          </ThemeProvider>
        </I18nProvider>
        {import.meta.env.DEV ? (
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        ) : null}
        <Scripts />
      </body>
    </html>
  )
}
