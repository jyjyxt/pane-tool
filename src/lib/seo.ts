import type { ToolCategory, ToolCategoryId, ToolDefinition } from '#/tools/types'

export const SITE_NAME = 'PaneTool'

export interface PageSeoMeta {
  title: string
  description: string
  noIndex?: boolean
}

export const DEFAULT_SEO: PageSeoMeta = {
  title: 'PaneTool — Free Online Image, Video, JSON & Developer Tools',
  description:
    'Free local-first online toolbox for image and video compression, format conversion, frame extraction, JSON, Base64, regex, and 40+ utilities. Runs 100% in your browser with zero uploads.',
}

export const SAVED_SEO: PageSeoMeta = {
  title: `Saved Tools — Local Bookmarks | ${SITE_NAME}`,
  description:
    'Access your bookmarked PaneTool utilities in one place. Saved privately in local browser storage for instant, zero-upload execution.',
}

export const SETTINGS_SEO: PageSeoMeta = {
  title: `Settings — Appearance, Language & Tools | ${SITE_NAME}`,
  description:
    'Customize PaneTool visual styles, light or dark color mode, display language, visible tools per category, and local workspace preferences.',
}

const CATEGORY_SEO: Record<ToolCategoryId, PageSeoMeta> = {
  images: {
    title: `Free Online Image Tools — Compress, Convert & Crop | ${SITE_NAME}`,
    description:
      'Compress, convert (PNG, JPG, WebP, AVIF, ICO), resize, crop, watermark, filter, and inspect image EXIF locally in your browser. Free with zero uploads.',
  },
  videos: {
    title: `Free Online Video Tools — Convert, Compress, Frames & GIF | ${SITE_NAME}`,
    description:
      'Convert MP4/WebM/MOV/MKV, compress video size, extract frames to ZIP, create GIFs, trim, crop, rotate, change speed, and extract audio locally in your browser.',
  },
  crypto: {
    title: `Crypto & Security Tools — Hash, UUID, JWT & HMAC | ${SITE_NAME}`,
    description:
      'Generate MD5/SHA hashes, UUID v4/v7, NanoID, secure passwords, HMAC signatures, and decode JWT tokens locally in your browser with zero uploads.',
  },
  encoders: {
    title: `Encoders & Color Tools — Base64, URL, Radix & HEX | ${SITE_NAME}`,
    description:
      'Encode or decode Base64 & Base64URL, parse URLs, convert binary/hex/radix numbers, and convert HEX/RGB/HSL/CMYK colors with WCAG contrast checks.',
  },
  data: {
    title: `Data & Diff Tools — JSON, YAML, CSV & Text Diff | ${SITE_NAME}`,
    description:
      'Format, minify, and validate JSON, convert between JSON, YAML, and CSV, and compare text or code diffs side-by-side locally in your browser.',
  },
  web: {
    title: `Web & Network Tools — Cron, HTTP, Chmod & Subnet | ${SITE_NAME}`,
    description:
      'Explain cron expressions, search HTTP status codes, calculate Unix chmod permissions, and compute IPv4/CIDR subnets locally in your browser.',
  },
  text: {
    title: `Text & Regex Tools — Regex, Case Converter & Slug | ${SITE_NAME}`,
    description:
      'Test regular expressions with capture groups, convert camelCase/snake_case/kebab-case with byte stats, and generate URL slugs or placeholder copy.',
  },
  time: {
    title: `Unix Timestamp Converter & SVG QR Code Generator | ${SITE_NAME}`,
    description:
      'Convert Unix epoch timestamps between seconds, milliseconds, ISO 8601, and local timezones, and generate crisp downloadable SVG QR codes locally.',
  },
}

const TOOL_TITLE_OVERRIDES: Partial<Record<string, string>> = {
  'image-metadata': `Image EXIF Inspector & Stripper — Online Tool | ${SITE_NAME}`,
  'json-yaml-csv': `JSON to YAML & CSV Converter — Free Online Tool | ${SITE_NAME}`,
  'http-status': `HTTP Status Code Reference — Free Online Tool | ${SITE_NAME}`,
  'case-converter': `Case Converter & Word Counter — Free Online Tool | ${SITE_NAME}`,
  'slug-lorem': `URL Slug & Lorem Ipsum Generator — Online Tool | ${SITE_NAME}`,
}

export function getCategoryMeta(
  category: ToolCategory | undefined,
  categoryId: string,
): PageSeoMeta {
  if (!category) {
    return {
      title: `Category Not Found | ${SITE_NAME}`,
      description: `No tool category registered under /${categoryId}. Browse all local-first image, data, text, and developer utilities in the ${SITE_NAME} catalog.`,
      noIndex: true,
    }
  }

  return CATEGORY_SEO[category.id]
}

export function getToolMeta(
  tool: ToolDefinition | undefined,
  toolId: string,
): PageSeoMeta {
  if (!tool) {
    return {
      title: `Tool Not Found | ${SITE_NAME}`,
      description: `No tool registered under "${toolId}". Browse all local-first image, data, text, and developer utilities in the ${SITE_NAME} catalog.`,
      noIndex: true,
    }
  }

  const title =
    TOOL_TITLE_OVERRIDES[tool.id] ??
    `${tool.name} — Free Online Tool | ${SITE_NAME}`

  const mentionsLocally = /\blocal(ly)?\b/i.test(tool.description)
  const suffix = mentionsLocally
    ? 'Runs free in your browser with zero uploads.'
    : 'Free, 100% local in your browser with zero uploads.'

  return {
    title,
    description: `${tool.description} ${suffix}`,
  }
}

export function buildPageHeadMeta(meta: PageSeoMeta) {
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
    {
      name: 'twitter:title',
      content: meta.title,
    },
    {
      name: 'twitter:description',
      content: meta.description,
    },
    ...(meta.noIndex
      ? [
          {
            name: 'robots',
            content: 'noindex, nofollow',
          },
        ]
      : []),
  ]
}
