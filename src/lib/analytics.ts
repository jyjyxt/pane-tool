const GTM_ID = 'GTM-NVJQZSH4'
const GTM_SCRIPT_SRC = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`
export const GTM_NOSCRIPT_SRC = `https://www.googletagmanager.com/ns.html?id=${GTM_ID}`

const GA_MEASUREMENT_ID =
  (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || ''

const GA_DIRECT_SCRIPT_SRC = GA_MEASUREMENT_ID
  ? `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`
  : ''

const GA_DIRECT_CONFIG_LINE = GA_MEASUREMENT_ID
  ? `gtag('config',${JSON.stringify(GA_MEASUREMENT_ID)},{send_page_view:false});`
  : ''

const GTM_INIT_HOST_GUARD = GA_MEASUREMENT_ID
  ? `if(!h||h==='localhost'||h==='0.0.0.0'||h==='::1'||h==='[::1]'||/^127(?:\\.\\d{1,3}){3}$/.test(h)||h.endsWith('.localhost')||h.endsWith('.local'))return;`
  : `if(h!=='panetool.com'&&h!=='www.panetool.com')return;`

/**
 * Inline head bootstrap for Google Tag Manager + gtag.
 * Runs before gtm.js loads so the GTM container initialization event (`gtm.js`)
 * and `window.gtag` are always available on allowed production hosts, while
 * remaining a no-op on localhost / loopback / unauthorized hosts.
 */
export const GTM_INIT_SCRIPT = `(function(){var h=(window.location&&window.location.hostname||'').toLowerCase();${GTM_INIT_HOST_GUARD}window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});function gtag(){window.dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());${GA_DIRECT_CONFIG_LINE}})();`

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | IArguments>
    gtag?: (...args: unknown[]) => void
  }
}

let analyticsScriptsLoaded = false

const OFFICIAL_ANALYTICS_HOSTS = new Set(['panetool.com', 'www.panetool.com'])
const LOCAL_ANALYTICS_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'])

function isLocalHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase()
  if (!host) return true
  return (
    LOCAL_ANALYTICS_HOSTS.has(host) ||
    /^127(?:\.\d{1,3}){3}$/.test(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local')
  )
}

/**
 * Analytics only runs in production builds on non-local hosts: either the
 * official hosted domain (`panetool.com`) or a non-local host when a custom
 * `VITE_GA_MEASUREMENT_ID` is explicitly configured. Strictly disabled in dev
 * mode, on localhost/loopback hosts, and whenever `SELF_HOSTED=true` /
 * `PANETOOL_DISABLE_ANALYTICS=true`.
 */
function isAnalyticsAllowed(): boolean {
  if (import.meta.env.DEV) {
    return false
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  if (document.documentElement.getAttribute('data-pt-no-analytics') === 'true') {
    return false
  }
  const host = window.location.hostname.toLowerCase()
  if (isLocalHostname(host)) {
    return false
  }
  if (OFFICIAL_ANALYTICS_HOSTS.has(host)) {
    return true
  }
  return Boolean(GA_MEASUREMENT_ID)
}

/**
 * Injects external GTM / GA scripts non-blockingly after initial paint so they
 * never compete with FCP/LCP/hydration. Any early events pushed to `dataLayer`
 * via `GTM_INIT_SCRIPT` are automatically replayed once GTM loads.
 */
export function loadAnalyticsScripts(): void {
  if (analyticsScriptsLoaded || typeof document === 'undefined') return
  if (!isAnalyticsAllowed()) return
  analyticsScriptsLoaded = true

  const inject = (src: string, attr: string) => {
    if (!src || document.querySelector(`script[${attr}="true"]`)) return
    const script = document.createElement('script')
    script.async = true
    script.src = src
    script.setAttribute(attr, 'true')
    document.head.appendChild(script)
  }

  const host = window.location.hostname.toLowerCase()
  if (OFFICIAL_ANALYTICS_HOSTS.has(host)) {
    inject(GTM_SCRIPT_SRC, 'data-pt-gtm')
  }
  if (GA_DIRECT_SCRIPT_SRC) {
    inject(GA_DIRECT_SCRIPT_SRC, 'data-pt-ga')
  }
}

export function normalizePagePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}

type ToolOutputAction =
  | 'copy'
  | 'download'
  | 'share'
  | 'relay'
  | 'stash'
  | 'split'
  | 'p2p'
  | 'complete'

type ToolInteractAction = 'input' | 'paste' | 'file' | 'click'

let lastTrackedPagePath = ''
const reportedOutputsForVisit = new Set<string>()
const reportedInteractsForVisit = new Set<string>()

function syncVisitPagePath(pagePath: string) {
  if (pagePath !== lastTrackedPagePath) {
    lastTrackedPagePath = pagePath
    reportedOutputsForVisit.clear()
    reportedInteractsForVisit.clear()
  }
}

function sendGtagEvent(eventName: string, params: Record<string, string>) {
  window.dataLayer = window.dataLayer || []
  if (typeof window.gtag !== 'function') {
    window.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
  }
  window.gtag('event', eventName, params)
}

function resolveToolIdFromPath(pagePath: string): string {
  if (pagePath.startsWith('/tools/')) {
    return pagePath.slice('/tools/'.length).split('/')[0] || 'tool'
  }
  if (pagePath === '/workflows') return 'workflows'
  if (pagePath === '/airpane') return 'airpane'
  if (pagePath === '/airlock') return 'airlock'
  if (pagePath === '/') return 'home'
  return pagePath.replace(/^\/+/, '') || 'home'
}

/**
 * Report a page view keyed strictly by normalized pathname (ignoring query strings
 * such as ?theme= / ?lang= so each tool path aggregates cleanly).
 */
export function trackPageView(pathname: string, pageTitle: string) {
  if (!isAnalyticsAllowed()) {
    return
  }

  const pagePath = normalizePagePath(pathname)
  syncVisitPagePath(pagePath)

  const pageLocation = `${window.location.origin}${pagePath}`

  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({
    event: 'virtual_page_view',
    page_path: pagePath,
    page_location: pageLocation,
    page_title: pageTitle,
  })

  if (GA_MEASUREMENT_ID && typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_path: pagePath,
      page_location: pageLocation,
      page_title: pageTitle,
    })
  }
}

/**
 * Report a single anonymous `tool_interact` event per tool per page visit on the
 * user's first trusted interaction inside a tool stage (typing, pasting, file drop/pick,
 * or clicking an interactive control). Strictly sends only `tool_id`, `interact_action`,
 * and normalized `page_path` — never any user input, output content, or filenames.
 */
export function trackToolInteract(action: ToolInteractAction, toolId?: string) {
  if (!isAnalyticsAllowed()) {
    return
  }

  const pagePath = normalizePagePath(window.location.pathname)
  syncVisitPagePath(pagePath)

  const resolvedToolId = toolId?.trim() || resolveToolIdFromPath(pagePath)
  const visitKey = `${pagePath}::${resolvedToolId}`
  if (reportedInteractsForVisit.has(visitKey)) {
    return
  }
  reportedInteractsForVisit.add(visitKey)

  sendGtagEvent('tool_interact', {
    tool_id: resolvedToolId,
    interact_action: action,
    page_path: pagePath,
  })
}

/**
 * Report a single anonymous `tool_output` event per tool per page visit when the
 * user explicitly copies, downloads, relays, stashes, or beams a result.
 * Strictly sends only `tool_id`, `output_action`, and normalized `page_path` —
 * never any user input, output content, or filenames.
 */
export function trackToolOutput(action: ToolOutputAction, toolId?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('panetool:tool-output', { detail: { action } }),
    )
  }

  if (!isAnalyticsAllowed()) {
    return
  }

  const pagePath = normalizePagePath(window.location.pathname)
  syncVisitPagePath(pagePath)

  const resolvedToolId = toolId?.trim() || resolveToolIdFromPath(pagePath)
  const visitKey = `${pagePath}::${resolvedToolId}`
  if (reportedOutputsForVisit.has(visitKey)) {
    return
  }
  reportedOutputsForVisit.add(visitKey)

  sendGtagEvent('tool_output', {
    tool_id: resolvedToolId,
    output_action: action,
    page_path: pagePath,
  })
}
