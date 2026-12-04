import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { AppShell } from '#/components/shells/AppShell'
import { I18nProvider } from '#/i18n/I18nProvider'
import { ToolboxProvider } from '#/store/useToolboxStore'
import { THEME_INIT_SCRIPT, ThemeProvider } from '#/themes/ThemeProvider'
import appCss from '../styles.css?url'

const GA_SCRIPT_SRC = 'https://www.googletagmanager.com/gtm.js?id=GTM-NVJQZSH4'
const GA_INIT_SCRIPT = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'PaneTool — Everyday Local Toolbox · 浮世版画 & 同人目录',
      },
      {
        name: 'description',
        content:
          'Local-first everyday toolbox for images, conversion, compression, data, and text—zero uploads, instant browser execution, switchable visual styles, and customizable tool visibility.',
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
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;600;700&family=Noto+Serif+SC:wght@600;700&family=Oswald:wght@500;600;700&family=Playfair+Display:wght@600;700;800&display=swap',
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
  return (
    <html lang="en" data-theme="ukiyoe" data-color-mode="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
        <script async src={GA_SCRIPT_SRC} />
        <script dangerouslySetInnerHTML={{ __html: GA_INIT_SCRIPT }} />
      </head>
      <body>
        <I18nProvider>
          <ThemeProvider>
            <ToolboxProvider>
              <AppShell>{children}</AppShell>
            </ToolboxProvider>
          </ThemeProvider>
        </I18nProvider>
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
        <Scripts />
      </body>
    </html>
  )
}
