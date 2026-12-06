import { createFileRoute } from '@tanstack/react-router'
import { DEFAULT_SEO, SITE_NAME, SITE_URL, buildCanonicalUrl } from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES } from '#/tools/categories'

const MAX_TOOLS_PER_CATEGORY_IN_LLMS_TXT = 12

async function buildLlmsTxt(): Promise<string> {
  const [overview, featuredByCategory] = await Promise.all([
    sqliteCatalogRepository.getOverview(),
    sqliteCatalogRepository.listFeaturedByCategory(MAX_TOOLS_PER_CATEGORY_IN_LLMS_TXT),
  ])

  const groupMap = new Map(featuredByCategory.map((g) => [g.categoryId, g.tools]))

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${DEFAULT_SEO.description}`,
    '',
    '## Core Principles',
    '',
    '- **100% Client-Side & Private**: All image, video, crypto, encoding, unit conversion, calculation, and data processing runs locally in the user browser with zero file uploads to remote servers.',
    '- **Free & Zero Signup**: Every tool is free to use without accounts, paywalls, or watermarks.',
    '- **Hardware-Accelerated Video Pipeline**: Video tools use browser-native WebCodecs (via Mediabunny) with automatic FFmpeg.wasm fallback for broad container compatibility (MP4, WebM, MOV, MKV, AVI, GIF).',
    '- **Multi-Language UI**: Supports English, Simplified Chinese (zh-CN), and Japanese (ja).',
    `- **Canonical URL**: ${SITE_URL}/`,
    `- **Privacy Policy**: ${SITE_URL}/privacy`,
    `- **Sitemap Index**: ${SITE_URL}/sitemap.xml`,
    '',
    `## Tool Categories (${TOOL_CATEGORIES.length} Categories, ${overview.totalTools} Tools)`,
    '',
  ]

  for (const category of TOOL_CATEGORIES) {
    const count = overview.categoryCounts[category.id] ?? 0
    const tools = groupMap.get(category.id) ?? []
    lines.push(
      `### ${category.name} — ${count} tools (${buildCanonicalUrl(`/${category.id}`)})`,
    )
    lines.push('')
    lines.push(category.description)
    lines.push('')
    for (const tool of tools) {
      lines.push(
        `- [${tool.name}](${buildCanonicalUrl(`/tools/${tool.id}`)}): ${tool.description}`,
      )
    }
    if (count > tools.length) {
      lines.push(
        `- ...and ${count - tools.length} more tools in [${category.name}](${buildCanonicalUrl(`/${category.id}`)}) (full URL list: ${buildCanonicalUrl(`/sitemaps/${category.id}.xml`)})`,
      )
    }
    lines.push('')
  }

  return `${lines.join('\n').trimEnd()}\n`
}

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () =>
        new Response(await buildLlmsTxt(), {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          },
        }),
    },
  },
})
