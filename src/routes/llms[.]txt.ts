import { createFileRoute } from '@tanstack/react-router'
import {
  SITE_NAME,
  SITE_URL,
  buildCanonicalUrl,
  buildHomeDescription,
} from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES } from '#/tools/categories'

async function buildLlmsTxt(): Promise<string> {
  const [overview, groups] = await Promise.all([
    sqliteCatalogRepository.getOverview(),
    sqliteCatalogRepository.listAllIndexableToolsWithGuides(),
  ])

  const groupMap = new Map(groups.map((g) => [g.categoryId, g.tools]))

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${buildHomeDescription(overview.totalTools)}`,
    '',
    '## Core Principles',
    '',
    '- **100% Client-Side & Private**: All image, video, crypto, encoding, unit conversion, calculation, and data processing runs locally in the user browser with zero file uploads to remote servers.',
    '- **Free & Zero Signup**: Every tool is free to use without accounts, paywalls, or watermarks.',
    '- **Hardware-Accelerated Video Pipeline**: Video tools use browser-native WebCodecs (via Mediabunny) with automatic FFmpeg.wasm fallback for broad container compatibility (MP4, WebM, MOV, MKV, AVI, GIF).',
    `- **Canonical URL**: ${SITE_URL}/`,
    `- **Full Technical Reference (Specs & Workflows)**: ${SITE_URL}/llms-full.txt`,
    `- **Privacy Policy**: ${SITE_URL}/privacy`,
    `- **Sitemap Index**: ${SITE_URL}/sitemap.xml`,
    '',
    `## Complete Tool Directory (${TOOL_CATEGORIES.length} Categories, ${overview.totalTools} Tools)`,
    '',
  ]

  for (const category of TOOL_CATEGORIES) {
    const tools = groupMap.get(category.id) ?? []
    const count = overview.categoryCounts[category.id] ?? tools.length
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
