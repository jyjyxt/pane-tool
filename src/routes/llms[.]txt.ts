import { createFileRoute } from '@tanstack/react-router'
import { DEFAULT_SEO, SITE_NAME, SITE_URL, buildCanonicalUrl } from '#/lib/seo'
import { catalogRepository } from '#/tools/catalog/repository'
import { TOOL_CATEGORIES } from '#/tools/categories'
import type { ToolCategoryId, ToolSummary } from '#/tools/types'

async function buildLlmsTxt(): Promise<string> {
  const indexableTools = await catalogRepository.listIndexableTools()
  const byCategory = new Map<ToolCategoryId, ToolSummary[]>()
  for (const tool of indexableTools) {
    const bucket = byCategory.get(tool.category)
    if (bucket) {
      bucket.push(tool)
    } else {
      byCategory.set(tool.category, [tool])
    }
  }

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${DEFAULT_SEO.description}`,
    '',
    '## Core Principles',
    '',
    '- **100% Client-Side & Private**: All image, video, crypto, encoding, and data processing runs locally in the user browser with zero file uploads to remote servers.',
    '- **Free & Zero Signup**: Every tool is free to use without accounts, paywalls, or watermarks.',
    '- **Hardware-Accelerated Video Pipeline**: Video tools use browser-native WebCodecs (via Mediabunny) with automatic FFmpeg.wasm fallback for broad container compatibility (MP4, WebM, MOV, MKV, AVI, GIF).',
    '- **Multi-Language UI**: Supports English, Simplified Chinese (zh-CN), and Japanese (ja).',
    `- **Canonical URL**: ${SITE_URL}/`,
    `- **Privacy Policy**: ${SITE_URL}/privacy`,
    `- **Sitemap**: ${SITE_URL}/sitemap.xml`,
    '',
    `## Tool Categories (${TOOL_CATEGORIES.length} Categories, ${indexableTools.length} Tools)`,
    '',
  ]

  for (const category of TOOL_CATEGORIES) {
    const categoryTools = byCategory.get(category.id) ?? []
    lines.push(
      `### ${category.name} (${buildCanonicalUrl(`/${category.id}`)})`,
    )
    lines.push('')
    lines.push(category.description)
    lines.push('')
    for (const tool of categoryTools) {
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
