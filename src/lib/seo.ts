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

const FALLBACK_TOTAL_TOOLS = 337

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
            name: 'Batch Image Processor',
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
  title: `Free AirDrop Alternative for PC & Phone — AirPane | ${SITE_NAME}`,
  description:
    'Send full-quality photos, files, and folders between iPhone, Android, Windows & Mac in your browser. Zero-install Snapdrop/PairDrop/LocalSend alternative.',
  canonicalPath: '/airpane',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/airpane#webapp`,
        name: `AirPane — Free Browser AirDrop Alternative & P2P File Transfer | ${SITE_NAME}`,
        alternateName: 'AirPane',
        description:
          'Free, zero-install browser AirDrop alternative for iPhone, Android, Windows, Mac, and Linux. Auto-discover devices on the same Wi-Fi or pair across networks with QR / 6-char code to transfer full-quality photos, videos, clipboard text, and nested folders directly peer-to-peer over DTLS-encrypted WebRTC with zero cloud uploads.',
        url: `${SITE_URL}/airpane`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (Web Browser)',
        browserRequirements: 'Requires a modern web browser with WebRTC enabled',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        keywords:
          'AirDrop alternative for Windows, send files from iPhone to Windows PC, transfer photos without losing quality, Snapdrop alternative, PairDrop alternative, LocalSend browser alternative, WebRTC P2P file transfer, folder transfer',
        featureList: [
          'Cross-platform browser transfer between iPhone, Android, Windows, Mac, and Linux with zero install',
          'Same-Wi-Fi Nearby Radar auto-discovery and drop-on-avatar sending',
          'Cross-network Wi-Fi to 4G/5G pairing via QR code or 6-character code',
          'Full-quality lossless photo, video, and nested folder tree transfer with 0 bytes stored on servers',
          'Direct-to-disk streaming on desktop Chrome/Edge and 1-click structured ZIP download',
          'Accept/decline confirmation gate, trusted devices, 15-minute auto-reconnect, and 24-hour resume',
          'Instant clipboard sharing (Cmd/Ctrl+V) and 1-tap routing to local OCR, AI Cutout, and PDF tools',
        ],
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        publisher: {
          '@type': 'Organization',
          '@id': `${SITE_URL}/#organization`,
          name: SITE_NAME,
          url: `${SITE_URL}/`,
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
            name: 'AirPane P2P File Transfer',
            item: `${SITE_URL}/airpane`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/airpane#faq`,
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Can I use AirPane as a free AirDrop alternative between iPhone, Android, Windows, and Mac?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Open panetool.com/airpane in any modern browser on iOS, Android, Windows, macOS, or Linux—no app install or account required. Devices on the same Wi-Fi appear automatically in Nearby Radar, and devices on different networks pair via QR code or a 6-character code.',
            },
          },
          {
            '@type': 'Question',
            name: 'Does AirPane compress photos or videos, or upload files to a cloud server?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Never. Photos, videos, PDFs, and nested folders transfer byte-for-byte at original quality directly between your devices over DTLS-encrypted WebRTC P2P. Only tiny pairing signals touch the server—0 bytes of your files are ever uploaded or stored.',
            },
          },
          {
            '@type': 'Question',
            name: 'Is there a file size limit for P2P transfers?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'There is no server-side file size cap because files stream directly peer-to-peer. On desktop Chrome or Edge, pick a Direct Save Folder to stream multi-GB videos and entire project folders straight to disk without browser RAM spikes.',
            },
          },
          {
            '@type': 'Question',
            name: 'When should I use AirPane vs GhostDrop (/drop)?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Use AirPane when both devices are online and you want instant, lossless P2P transfer of photos, large files, or whole folders. Use GhostDrop (/drop) when you want to send a password, API key, ID photo, or small file (up to 5 MB) asynchronously via a self-destructing one-time link.',
            },
          },
        ],
      },
    ],
  },
}

export const DROP_SEO: PageSeoMeta = {
  title: `Share Passwords & Files One-Time Link — GhostDrop | ${SITE_NAME}`,
  description:
    'Send self-destructing passwords, .env keys, ID photos & files (up to 5 MB) with a one-time link. Encrypted locally, auto EXIF strip, watermark & burn on open.',
  canonicalPath: '/drop',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/drop#webapp`,
        name: `GhostDrop — Zero-Knowledge One-Time Secret & File Sharing | ${SITE_NAME}`,
        alternateName: 'GhostDrop',
        description:
          'Free zero-knowledge alternative to OneTimeSecret and Privnote. Encrypt passwords, .env API keys, ID photos, and files (up to 5 MB / 5 files) locally with AES-256-GCM before upload, strip photo GPS/EXIF metadata, add anti-misuse watermarks or pixel redaction, and burn on open with link-preview protection.',
        url: `${SITE_URL}/drop`,
        applicationCategory: 'SecurityApplication',
        operatingSystem: 'Any (Web Browser)',
        browserRequirements: 'Requires a modern web browser with Web Crypto API enabled',
        isAccessibleForFree: true,
        image: DEFAULT_OG_IMAGE,
        inLanguage: 'en',
        keywords:
          'share password securely one-time link, self-destructing note, burn after reading file sharing, share .env API key securely, OneTimeSecret alternative, Privnote alternative, send ID photo securely, zero-knowledge encrypted sharing',
        featureList: [
          'Client-side AES-256-GCM encryption with decryption key kept strictly in the URL #fragment',
          'Burn-after-reading (1 view) or configurable multi-view limits (1, 3, 5, or 10 views)',
          'Auto-expiration timer (5 min, 10 min, 1 hour, or 24 hours) plus instant sender revoke',
          'Supports text, passwords, .env keys, photos, and files up to 5 MB (up to 5 files per envelope)',
          'Chat link-preview safe: Slack, Discord, Teams, Telegram, and WeChat crawlers never burn one-time links',
          'Automatic photo GPS/EXIF removal, anti-misuse watermarks, and permanent pixel mosaic/black-bar redaction',
          'Optional extra passcode (5 safe retries) and 6-character cross-device pickup code',
        ],
        isPartOf: {
          '@id': `${SITE_URL}/#website`,
        },
        publisher: {
          '@type': 'Organization',
          '@id': `${SITE_URL}/#organization`,
          name: SITE_NAME,
          url: `${SITE_URL}/`,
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
            name: 'GhostDrop One-Time Secret Sharing',
            item: `${SITE_URL}/drop`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/drop#faq`,
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Will Slack, Discord, Teams, Telegram, or WeChat link previews accidentally burn a one-time link?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Opening the URL only shows a non-destructive preview gate—nothing is decrypted or burned until a human clicks "Open & Burn Now" (and enters the optional passcode if set). On flaky mobile networks, a 60-second single-session retry lock also prevents losing the secret mid-download.',
            },
          },
          {
            '@type': 'Question',
            name: 'What is the file size limit, and how long do unopened links stay available?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Each GhostDrop envelope holds text plus up to 5 files totaling up to 5 MB. You can set auto-expiration to 5 minutes, 10 minutes, 1 hour (default), or 24 hours. Reaching the view limit, expiring, or clicking Revoke permanently deletes the encrypted blob from the server.',
            },
          },
          {
            '@type': 'Question',
            name: 'How is zero-knowledge sharing different from pasting passwords in chat or using OneTimeSecret / Privnote?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Chat apps store searchable plaintext logs across servers and synced devices. Unlike text-only tools such as OneTimeSecret or Privnote, GhostDrop encrypts both secrets (.env files, API keys, passwords) and sensitive photos or documents locally with AES-256-GCM (key stays in the URL #fragment, never sent to servers), while also stripping photo GPS/EXIF metadata and supporting anti-misuse watermarks and permanent redaction.',
            },
          },
          {
            '@type': 'Question',
            name: 'What if I enter the wrong passcode or paste the link into the wrong chat?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Optional passcodes allow up to 5 retries before burning, so a typo will not destroy the drop. If you sent a link to the wrong person or group chat, click "Revoke now" on your sender screen to wipe it immediately before it is opened.',
            },
          },
          {
            '@type': 'Question',
            name: 'When should I use GhostDrop vs AirPane (/airpane)?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Use GhostDrop (/drop) for asynchronous sharing of passwords, API keys, ID photos, or small files under 5 MB that must self-destruct after reading. Use AirPane (/airpane) when both devices are online and you want to transfer full-quality photos, large videos, or whole folders directly peer-to-peer with no size cap.',
            },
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
  const mentionsPrivacy =
    /\b(zero\s+(?:\w+\s+)?uploads?|no\s+(?:\w+\s+)?uploads?|offline)\b/i.test(
      base,
    )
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
