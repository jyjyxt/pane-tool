import type { ToolGuide } from '#/tools/guides/types'
import type {
  ToolCategory,
  ToolCategoryId,
  ToolDetail,
  ToolSummary,
} from '#/tools/types'

export const SITE_NAME = 'PaneTool'
export const SITE_URL = 'https://panetool.com'
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png?v=nudge`
export const DEFAULT_OG_IMAGE_ALT =
  'PaneTool — Free Open-Source Local-First Online Tools'

export interface PageSeoMeta {
  title: string
  description: string
  canonicalPath?: string
  robots?: string
  jsonLd?: Record<string, unknown>
}

export function buildCanonicalUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${SITE_URL}${normalized}`
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

const FALLBACK_TOTAL_TOOLS = 329

export function buildHomeDescription(totalTools = FALLBACK_TOTAL_TOOLS): string {
  return `Free open-source browser toolbox: ${totalTools} local tools for PDFs, images, videos, JSON, Base64, timers & crypto. 100% private, no signup, zero uploads.`
}

export function buildHomePaginatedDescription(
  page: number,
  totalTools = FALLBACK_TOTAL_TOOLS,
): string {
  return `Page ${page} of ${totalTools} free local browser tools for PDFs, images, videos, timers, data, crypto, and dev workflows. 100% private with zero uploads.`
}

export const DEFAULT_SEO: PageSeoMeta = {
  title: 'PaneTool — Free Local Image, PDF, Video & Dev Tools',
  description: buildHomeDescription(),
  canonicalPath: '/',
}

export const SAVED_SEO: PageSeoMeta = {
  title: `Saved Tools — Local Bookmarks | ${SITE_NAME}`,
  description:
    'Access your bookmarked PaneTool utilities in one place. Saved privately in local browser storage for instant, zero-upload execution.',
  canonicalPath: '/saved',
  robots: 'noindex, follow',
}

export const SETTINGS_SEO: PageSeoMeta = {
  title: `Settings — Theme, Language & Tools | ${SITE_NAME}`,
  description:
    'Customize PaneTool visual styles, light or dark color mode, display language, visible tools per category, and local workspace preferences.',
  canonicalPath: '/settings',
  robots: 'noindex, follow',
}

export const WORKFLOWS_SEO: PageSeoMeta = {
  title: `Batch Image Processor — Resize, Watermark & EXIF | ${SITE_NAME}`,
  description:
    'Batch resize, crop, compress, watermark, filter, and strip EXIF from folders of images in one reusable pipeline. 100% local in your browser, zero uploads.',
  canonicalPath: '/workflows',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/workflows#webapp`,
        name: `Batch Image Processor (Recipe Pipeline) | ${SITE_NAME}`,
        description:
          'Batch resize, crop, compress, watermark, filter, and strip EXIF from folders of images locally in your browser with reusable recipe links.',
        url: `${SITE_URL}/workflows`,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any (Web Browser)',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/workflows#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Image Recipe Pipeline',
            item: `${SITE_URL}/workflows`,
          },
        ],
      },
    ],
  },
}

export const AIRLOCK_SEO: PageSeoMeta = {
  title: `Redact API Keys & PII for AI Prompts — Airlock | ${SITE_NAME}`,
  description:
    'Mask API keys, secrets, PII, and screenshots locally before pasting into ChatGPT or Claude, then restore real values in one click from RAM. Zero uploads.',
  canonicalPath: '/airlock',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/airlock#webapp`,
        name: `AI Prompt Privacy Redactor (Airlock) | ${SITE_NAME}`,
        description:
          'Reversible local-first privacy airlock to mask API keys, secrets, PII, and screenshots before pasting into ChatGPT, Claude, or other AI assistants, with one-click local restoration.',
        url: `${SITE_URL}/airlock`,
        applicationCategory: 'SecurityApplication',
        operatingSystem: 'Any (Web Browser)',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/airlock#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'AI Privacy Airlock',
            item: `${SITE_URL}/airlock`,
          },
        ],
      },
    ],
  },
}

export const AIRPANE_SEO: PageSeoMeta = {
  title: `AirPane P2P File & Folder Transfer · Same-Wi-Fi Radar & Cross-Network Bridge | ${SITE_NAME}`,
  description:
    'Zero-install LocalSend & PairDrop alternative: auto-discover devices on the same Wi-Fi, drop files or folders onto an avatar to beam P2P, stream directly to disk, download ZIP bundles, or route phone scans straight into Desktop OCR & AI Cutout.',
  canonicalPath: '/airpane',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/airpane#webapp`,
        name: `AirPane P2P File & Folder Transfer Bridge | ${SITE_NAME}`,
        description:
          'Zero-install, zero-cloud WebRTC P2P bridge with same-Wi-Fi nearby device auto-discovery, cross-network QR pairing, folder tree transfer, direct-to-disk streaming, accept/decline gate, live signature pad, and wireless barcode scanner.',
        url: `${SITE_URL}/airpane`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (Web Browser)',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/airpane#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'AirPane P2P Bridge',
            item: `${SITE_URL}/airpane`,
          },
        ],
      },
    ],
  },
}

export const DROP_SEO: PageSeoMeta = {
  title: `Burn-After-Reading Secrets & Pickup Clipboard | ${SITE_NAME}`,
  description:
    'Share .env files, passwords, and API keys via AES-256-GCM burn-after-reading links or 6-char pickup codes. Key stays in URL hash, zero plaintext stored.',
  canonicalPath: '/drop',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/drop#webapp`,
        name: `BurnDrop Zero-Knowledge Secret & Pickup Clipboard | ${SITE_NAME}`,
        description:
          'Client-side AES-256-GCM burn-after-reading secret links and 6-character cross-device pickup clipboard with link-preview bot protection.',
        url: `${SITE_URL}/drop`,
        applicationCategory: 'SecurityApplication',
        operatingSystem: 'Any (Web Browser)',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/drop#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'BurnDrop Secrets',
            item: `${SITE_URL}/drop`,
          },
        ],
      },
    ],
  },
}

export const HOOKBIN_SEO: PageSeoMeta = {
  title: `Live Webhook Catcher & HTTP Request Inspector | ${SITE_NAME}`,
  description:
    'Generate a free temporary public webhook URL instantly with no signup. Inspect Stripe, GitHub, and Slack payloads live, mock responses, and replay cURL.',
  canonicalPath: '/hookbin',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/hookbin#webapp`,
        name: `HookBin Live Webhook Catcher & Inspector | ${SITE_NAME}`,
        description:
          'Instant ephemeral public webhook endpoint to capture and inspect incoming HTTP requests, configure mock responses, and generate localhost replay cURL commands.',
        url: `${SITE_URL}/hookbin`,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any (Web Browser)',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/hookbin#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'HookBin Webhook Catcher',
            item: `${SITE_URL}/hookbin`,
          },
        ],
      },
    ],
  },
}

export const FEEDBACK_SEO: PageSeoMeta = {
  title: `Feedback & Credits — Help Improve ${SITE_NAME}`,
  description:
    'Report a bug or suggest a feature for PaneTool. Valid contributors are listed on our credits wall, with a small $30 USDC pool on Arc.',
  canonicalPath: '/feedback',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/feedback#webpage`,
        name: `Feedback & Thank-You Wall | ${SITE_NAME}`,
        description:
          'Solo-developer feedback hub and permanent contributor thank-you wall for PaneTool.',
        url: `${SITE_URL}/feedback`,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/feedback#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Feedback & Thank-You Wall',
            item: `${SITE_URL}/feedback`,
          },
        ],
      },
    ],
  },
}

export const PRIVACY_SEO: PageSeoMeta = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description:
    'Read the PaneTool Privacy Policy. All browser tools run 100% locally with zero file uploads, no accounts, and transparent analytics disclosures.',
  canonicalPath: '/privacy',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/privacy#webpage`,
        name: `Privacy Policy | ${SITE_NAME}`,
        description:
          'PaneTool Privacy Policy covering client-side local processing, browser localStorage preferences, analytics, and third-party infrastructure.',
        url: `${SITE_URL}/privacy`,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/privacy#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Privacy Policy',
            item: `${SITE_URL}/privacy`,
          },
        ],
      },
    ],
  },
}

const CATEGORY_SEO: Record<ToolCategoryId, Omit<PageSeoMeta, 'canonicalPath'>> = {
  images: {
    title: `Free Online Image & PDF Tools — Compress & Edit | ${SITE_NAME}`,
    description:
      'Compress, convert (PNG/JPG/WebP/AVIF/HEIC/SVG), resize, remove backgrounds, run OCR, and merge, split, or sign PDFs locally in your browser. Zero uploads.',
  },
  videos: {
    title: `Free Online Video & Audio Tools — Convert & Edit | ${SITE_NAME}`,
    description:
      'Convert MP4/WebM/MOV/MKV, compress video for Discord/Gmail, make GIFs, trim, edit SRT subtitles, record screen, and edit audio locally. Zero uploads.',
  },
  random: {
    title: `Random Pickers & Games — Wheel, Dice, Coin & RNG | ${SITE_NAME}`,
    description:
      'Spin decision wheels, roll TRPG dice, flip coins, pick random names, generate teams or Secret Santa pairs, draw cards, and run fair raffles locally.',
  },
  generators: {
    title: `Design, CSS & Data Generators — Color, QR & SVG | ${SITE_NAME}`,
    description:
      'Generate color palettes, WCAG/APCA contrast matrices, Tailwind scales, CSS layouts & animations, SVG patterns, QR/barcodes, and mock datasets locally.',
  },
  crypto: {
    title: `Encryption & Security Tools — AES, JWT, Hash | ${SITE_NAME}`,
    description:
      'Encrypt text or files with AES-256-GCM, generate RSA/SSH/X.509 keys, TOTP 2FA, UUIDs, strong passwords, SHA/HMAC hashes, and decode JWTs locally.',
  },
  encoders: {
    title: `Encoders & Binary Codecs — Base64, URL & Protobuf | ${SITE_NAME}`,
    description:
      'Encode & decode Base64, URL, HTML entities, Gzip, MessagePack, CBOR, Protobuf, ASN.1, IEEE-754 floats, hex dumps, and number bases locally. Zero uploads.',
  },
  data: {
    title: `JSON, SQL, CSV & Diff Tools — Format & Convert | ${SITE_NAME}`,
    description:
      'Format & query JSON/JSONPath/JSONL, convert YAML/TOML/XML/CSV/SQL, extract bank PDFs to CSV, generate TS/Zod types, and run code or table diffs locally.',
  },
  web: {
    title: `Web, Network & DevOps Tools — Cron, Subnet & CSP | ${SITE_NAME}`,
    description:
      'Explain cron schedules, calculate IPv4/IPv6 CIDR subnets, build Nginx/Docker/CSP/CORS/SPF/robots.txt configs, and test keyboards or OAuth PKCE locally.',
  },
  text: {
    title: `Text, Regex & Markdown Tools — Case, Word Count | ${SITE_NAME}`,
    description:
      'Test regex & globs, convert text case or Japanese Kana, edit Markdown, count words & LLM tokens, chunk text for RAG, redact PII, and clean transcripts.',
  },
  time: {
    title: `Online Timers, Flip Clock & Timezone Tools | ${SITE_NAME}`,
    description:
      'Free online countdown timer, fullscreen flip clock, Pomodoro, stopwatch, world clock, alarm, HIIT timer, date/age calculators, and Unix timestamps.',
  },
}

const CATEGORY_SCHEMA_APP_TYPE: Record<ToolCategoryId, string> = {
  images: 'MultimediaApplication',
  videos: 'MultimediaApplication',
  random: 'UtilitiesApplication',
  generators: 'DesignApplication',
  crypto: 'SecurityApplication',
  encoders: 'DeveloperApplication',
  data: 'DeveloperApplication',
  web: 'DeveloperApplication',
  text: 'DeveloperApplication',
  time: 'UtilitiesApplication',
}

function buildToolTitle(tool: ToolSummary): string {
  const override = tool.seo?.titleOverride?.trim()
  if (override) return override

  return `${tool.name} | ${SITE_NAME}`
}

function buildToolDescription(tool: ToolSummary): string {
  const override = tool.seo?.descriptionOverride?.trim()
  if (override) return override

  const base = tool.description.trim()
  const mentionsPrivacy = /\b(zero uploads?|no uploads?|offline)\b/i.test(base)
  if (mentionsPrivacy) {
    if (base.length <= 160) return base
    return `${base.slice(0, 157).replace(/\s+\S*$/, '')}…`
  }

  const mentionsLocally = /\blocal(ly)?\b/i.test(base)
  const suffixes = mentionsLocally
    ? [
        'Runs free in your browser with zero uploads.',
        'Free in your browser, zero uploads.',
        'Zero uploads.',
      ]
    : [
        'Free, 100% local in your browser with zero uploads.',
        'Free, local in your browser, zero uploads.',
        '100% local, zero uploads.',
      ]

  for (const suffix of suffixes) {
    const combined = `${base} ${suffix}`
    if (combined.length <= 160) return combined
  }

  if (base.length <= 160) return base
  return `${base.slice(0, 157).replace(/\s+\S*$/, '')}…`
}

export function buildHomeJsonLd(totalTools = FALLBACK_TOTAL_TOOLS): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/apple-touch-icon.png`,
          width: 180,
          height: 180,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        description: buildHomeDescription(totalTools),
        inLanguage: 'en',
        publisher: {
          '@id': `${SITE_URL}/#organization`,
        },
      },
    ],
  }
}

export function buildHomePaginatedJsonLd(
  tools: readonly ToolSummary[],
  totalTools: number,
  page: number,
  pageSize: number,
): Record<string, unknown> {
  const pageUrl = buildCanonicalUrl(`/?page=${page}`)
  const startPosition = (page - 1) * pageSize + 1
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#webpage`,
        name: `All Tools (Page ${page}) — ${SITE_NAME}`,
        description: buildHomePaginatedDescription(page, totalTools),
        url: pageUrl,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        mainEntity: {
          '@type': 'ItemList',
          name: `${SITE_NAME} Tool Directory — Page ${page}`,
          numberOfItems: tools.length,
          itemListElement: tools.map((tool, index) => ({
            '@type': 'ListItem',
            position: startPosition + index,
            name: tool.name,
            description: tool.description,
            url: buildCanonicalUrl(`/tools/${tool.seo?.canonicalId ?? tool.id}`),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: `Page ${page}`,
            item: pageUrl,
          },
        ],
      },
    ],
  }
}

export function buildCategoryJsonLd(
  category: ToolCategory,
  tools: readonly ToolSummary[],
  page = 1,
  pageSize = 48,
): Record<string, unknown> {
  const isPaginated = page > 1
  const categoryUrl = buildCanonicalUrl(`/${category.id}`)
  const pageUrl = isPaginated
    ? buildCanonicalUrl(`/${category.id}?page=${page}`)
    : categoryUrl
  const seo = CATEGORY_SEO[category.id]
  const startPosition = (page - 1) * pageSize + 1

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#webpage`,
        name: isPaginated ? `${seo.title} — Page ${page}` : seo.title,
        description: isPaginated
          ? `Page ${page} of ${category.name} tools on ${SITE_NAME}. ${seo.description}`
          : seo.description,
        url: pageUrl,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        mainEntity: {
          '@type': 'ItemList',
          name: isPaginated
            ? `${category.name} (Page ${page}) — ${SITE_NAME}`
            : `${category.name} — ${SITE_NAME}`,
          numberOfItems: tools.length,
          itemListElement: tools.map((tool, index) => ({
            '@type': 'ListItem',
            position: startPosition + index,
            name: tool.name,
            description: tool.description,
            url: buildCanonicalUrl(`/tools/${tool.seo?.canonicalId ?? tool.id}`),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: category.name,
            item: categoryUrl,
          },
          ...(isPaginated
            ? [
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: `Page ${page}`,
                  item: pageUrl,
                },
              ]
            : []),
        ],
      },
    ],
  }
}

export function buildToolJsonLd(
  tool: ToolSummary | ToolDetail,
  category: ToolCategory,
  guide?: ToolGuide,
): Record<string, unknown> {
  const canonicalId = tool.seo?.canonicalId ?? tool.id
  const toolUrl = buildCanonicalUrl(`/tools/${canonicalId}`)
  const categoryUrl = buildCanonicalUrl(`/${category.id}`)
  const featureList = guide?.specs.map((spec) => `${spec.label}: ${spec.value}`)

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'WebApplication',
      '@id': `${toolUrl}#app`,
      name: tool.name,
      ...(tool.shortName && tool.shortName !== tool.name
        ? { alternateName: tool.shortName }
        : {}),
      url: toolUrl,
      image: DEFAULT_OG_IMAGE,
      description: buildToolDescription(tool),
      applicationCategory: CATEGORY_SCHEMA_APP_TYPE[tool.category],
      operatingSystem: 'Any (Web Browser)',
      browserRequirements: 'Requires a modern web browser with JavaScript enabled',
      inLanguage: 'en',
      isAccessibleForFree: true,
      isPartOf: {
        '@id': `${SITE_URL}/#website`,
      },
      ...(tool.keywords?.length ? { keywords: tool.keywords.join(', ') } : {}),
      ...(featureList ? { featureList } : {}),
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      publisher: {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
      },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${toolUrl}#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: SITE_NAME,
          item: `${SITE_URL}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: category.name,
          item: categoryUrl,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: tool.name,
          item: toolUrl,
        },
      ],
    },
    ...(guide?.faq?.length
      ? [
          {
            '@type': 'FAQPage',
            '@id': `${toolUrl}#faq`,
            mainEntity: guide.faq.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer,
              },
            })),
          },
        ]
      : []),
  ]

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  }
}

export function getNotFoundMeta(
  title = `Page Not Found | ${SITE_NAME}`,
  description = `The requested page could not be found on ${SITE_NAME}. Browse all local-first image, video, data, and developer tools.`,
): PageSeoMeta {
  return {
    title,
    description,
    robots: 'noindex, nofollow',
  }
}

export function getHomeMeta(
  totalTools = FALLBACK_TOTAL_TOOLS,
  page = 1,
  tools: readonly ToolSummary[] = [],
  pageSize = 24,
): PageSeoMeta {
  const isPaginated = page > 1
  return {
    title: isPaginated
      ? `All Tools (Page ${page}) — Local Browser Utilities | ${SITE_NAME}`
      : DEFAULT_SEO.title,
    description: isPaginated
      ? buildHomePaginatedDescription(page, totalTools)
      : buildHomeDescription(totalTools),
    canonicalPath: isPaginated ? `/?page=${page}` : '/',
    ...(isPaginated ? { robots: 'noindex, follow' } : {}),
    jsonLd: isPaginated
      ? buildHomePaginatedJsonLd(tools, totalTools, page, pageSize)
      : buildHomeJsonLd(totalTools),
  }
}

export function getCategoryMeta(
  category: ToolCategory | undefined,
  categoryId: string,
  tools: readonly ToolSummary[] = [],
  page = 1,
  pageSize = 48,
): PageSeoMeta {
  if (!category) {
    return getNotFoundMeta(
      `Category Not Found | ${SITE_NAME}`,
      `No tool category registered under /${categoryId}. Browse all local-first image, video, data, and developer tools in ${SITE_NAME}.`,
    )
  }

  const base = CATEGORY_SEO[category.id]
  const isPaginated = page > 1
  const paginatedDesc = `Page ${page} of ${category.name} tools on ${SITE_NAME}. ${base.description}`
  return {
    title: isPaginated
      ? `${category.name} (Page ${page}) | ${SITE_NAME}`
      : base.title,
    description: isPaginated
      ? paginatedDesc.length <= 155
        ? paginatedDesc
        : `${paginatedDesc.slice(0, 152).replace(/\s+\S*$/, '')}…`
      : base.description,
    canonicalPath: isPaginated ? `/${category.id}?page=${page}` : `/${category.id}`,
    jsonLd: buildCategoryJsonLd(category, tools, page, pageSize),
  }
}

export function getToolMeta(
  tool: ToolSummary | ToolDetail | undefined | null,
  toolId: string,
  category?: ToolCategory,
  guide?: ToolGuide,
): PageSeoMeta {
  if (!tool) {
    return {
      title: `Tool Not Found | ${SITE_NAME}`,
      description: `No tool registered under "${toolId}". Browse all local-first image, video, data, and developer tools in ${SITE_NAME}.`,
      robots: 'noindex, nofollow',
    }
  }

  const canonicalId = tool.seo?.canonicalId ?? tool.id
  return {
    title: buildToolTitle(tool),
    description: buildToolDescription(tool),
    canonicalPath: `/tools/${canonicalId}`,
    ...(tool.seo?.indexable === false ? { robots: 'noindex, follow' } : {}),
    jsonLd: category ? buildToolJsonLd(tool, category, guide) : undefined,
  }
}

export function buildPageHeadMeta(meta: PageSeoMeta) {
  const canonicalUrl = meta.canonicalPath
    ? buildCanonicalUrl(meta.canonicalPath)
    : undefined

  return [
    {
      title: meta.title,
    },
    {
      name: 'description',
      content: meta.description,
    },
    {
      property: 'og:title',
      content: meta.title,
    },
    {
      property: 'og:description',
      content: meta.description,
    },
    ...(canonicalUrl
      ? [
          {
            property: 'og:url',
            content: canonicalUrl,
          },
        ]
      : []),
    {
      property: 'og:image',
      content: DEFAULT_OG_IMAGE,
    },
    {
      property: 'og:image:type',
      content: 'image/png',
    },
    {
      property: 'og:image:width',
      content: '1200',
    },
    {
      property: 'og:image:height',
      content: '630',
    },
    {
      property: 'og:image:alt',
      content: DEFAULT_OG_IMAGE_ALT,
    },
    {
      name: 'twitter:card',
      content: 'summary_large_image',
    },
    {
      name: 'twitter:title',
      content: meta.title,
    },
    {
      name: 'twitter:description',
      content: meta.description,
    },
    {
      name: 'twitter:image',
      content: DEFAULT_OG_IMAGE,
    },
    {
      name: 'twitter:image:alt',
      content: DEFAULT_OG_IMAGE_ALT,
    },
    ...(meta.robots
      ? [
          {
            name: 'robots',
            content: meta.robots,
          },
        ]
      : []),
    ...(meta.jsonLd
      ? [
          {
            'script:ld+json': meta.jsonLd,
          },
        ]
      : []),
  ]
}

export function buildPageHeadLinks(meta: PageSeoMeta) {
  if (!meta.canonicalPath) return []
  return [
    {
      rel: 'canonical',
      href: buildCanonicalUrl(meta.canonicalPath),
    },
  ]
}

export function buildPageHead(meta: PageSeoMeta) {
  return {
    meta: buildPageHeadMeta(meta),
    links: buildPageHeadLinks(meta),
  }
}
