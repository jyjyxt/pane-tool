import { HeadContent, Scripts, createRootRoute, useMatch } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { AnalyticsTracker } from '#/components/AnalyticsTracker'
import { AppShell } from '#/components/shells/AppShell'
import { I18nProvider } from '#/i18n/I18nProvider'
import {
  GA_DIRECT_SCRIPT_SRC,
  GTM_INIT_SCRIPT,
  GTM_NOSCRIPT_SRC,
  GTM_SCRIPT_SRC,
} from '#/lib/analytics'
import { DEFAULT_SEO, SITE_NAME, buildPageHeadMeta } from '#/lib/seo'
import { ToolboxProvider } from '#/store/useToolboxStore'
import { THEME_INIT_SCRIPT, ThemeProvider } from '#/themes/ThemeProvider'
import { catalogRepository } from '#/tools/catalog/repository'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  staleTime: Infinity,
  loader: async () => ({
    overview: await catalogRepository.getOverview(),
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
        name: 'theme-color',
        media: '(prefers-color-scheme: light)',
        content: '#E5DAC5',
      },
      {
        name: 'theme-color',
        media: '(prefers-color-scheme: dark)',
        content: '#131820',
      },
    ],
    links: [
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
        rel: 'preconnect',
        href: 'https://fonts.googleapis.com',
      },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Oswald:wght@500;600;700&family=Playfair+Display:wght@600;700;800&display=swap',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const rootMatch = useMatch({ from: '__root__', shouldThrow: false })
  const overview = rootMatch?.loaderData?.overview

  return (
    <html lang="en" data-theme="ukiyoe" data-color-mode="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: GTM_INIT_SCRIPT }} />
        <script async src={GTM_SCRIPT_SRC} />
        {GA_DIRECT_SCRIPT_SRC ? <script async src={GA_DIRECT_SCRIPT_SRC} /> : null}
      </head>
      <body>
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
        <I18nProvider>
          <ThemeProvider>
            <ToolboxProvider>
              <AppShell overview={overview}>{children}</AppShell>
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
