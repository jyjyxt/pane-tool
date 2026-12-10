import { createFileRoute } from '@tanstack/react-router'
import {
  SITE_NAME,
  SITE_URL,
  buildCanonicalUrl,
  buildHomeDescription,
} from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES } from '#/tools/categories'

async function buildLlmsFullTxt(): Promise<string> {
  const [groups, lastmod] = await Promise.all([
    sqliteCatalogRepository.listAllIndexableToolsWithGuides(),
    sqliteCatalogRepository.getCatalogLastModified(),
  ])

  const groupMap = new Map(groups.map((g) => [g.categoryId, g.tools]))
  const indexableTotal = groups.reduce((sum, g) => sum + g.tools.length, 0)

  const lines: string[] = [
    `# ${SITE_NAME} — Full Tool Reference`,
    '',
    `> ${buildHomeDescription(indexableTotal)}`,
    '',
    `- **Canonical URL**: ${SITE_URL}/`,
    `- **Concise Index**: ${SITE_URL}/llms.txt`,
    `- **Sitemap Index**: ${SITE_URL}/sitemap.xml`,
    `- **Privacy Policy**: ${SITE_URL}/privacy`,
    `- **Catalog Updated**: ${lastmod}`,
    `- **Total Tools**: ${indexableTotal} across ${TOOL_CATEGORIES.length} categories`,
    '- **Execution Model**: 100% client-side in-browser (Web APIs, Canvas, WebCodecs/Mediabunny, FFmpeg.wasm, Web Crypto, Tesseract WASM). Zero server uploads, zero accounts, zero watermarks.',
    '',
  ]

  for (const category of TOOL_CATEGORIES) {
    const tools = groupMap.get(category.id) ?? []
    lines.push(
      `## ${category.name} (${tools.length} tools) — ${buildCanonicalUrl(`/${category.id}`)}`,
    )
    lines.push('')
    lines.push(category.description)
    lines.push('')

    for (const tool of tools) {
      const url = buildCanonicalUrl(`/tools/${tool.id}`)
      lines.push(`### ${tool.name}`)
      lines.push(`- **URL**: ${url}`)
      lines.push(`- **Summary**: ${tool.guide?.summary ?? tool.description}`)
      if (tool.guide?.specs?.length) {
        const specsText = tool.guide.specs
          .map((spec) => `${spec.label}: ${spec.value}`)
          .join(' | ')
        lines.push(`- **Capabilities**: ${specsText}`)
      }
      if (tool.guide?.steps?.length) {
        lines.push(
          `- **Workflow**: ${tool.guide.steps.map((s, i) => `${i + 1}) ${s}`).join(' ')}`,
        )
      }
      if (tool.guide?.note) {
        lines.push(`- **Note**: ${tool.guide.note}`)
      }
      lines.push('')
    }
  }

  return `${lines.join('\n').trimEnd()}\n`
}

export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: async () =>
        new Response(await buildLlmsFullTxt(), {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          },
        }),
    },
  },
})
