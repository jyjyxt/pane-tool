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
  const groups = await sqliteCatalogRepository.listAllIndexableToolsWithGuides()

  const groupMap = new Map(groups.map((g) => [g.categoryId, g.tools]))
  const indexableTotal = groups.reduce((sum, g) => sum + g.tools.length, 0)

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${buildHomeDescription(indexableTotal)}`,
    '',
    '## Core Principles',
    '',
    '- **100% Client-Side & Private**: All image, video, crypto, encoding, timing, calculation, and data processing runs locally in the user browser with zero file uploads to remote servers.',
    '- **Free & Zero Signup**: Every tool is free to use without accounts, paywalls, or watermarks.',
    '- **Hardware-Accelerated Video Pipeline**: Video tools use browser-native WebCodecs (via Mediabunny) with automatic FFmpeg.wasm fallback for broad container compatibility (MP4, WebM, MOV, MKV, AVI, GIF).',
    `- **Canonical URL**: ${SITE_URL}/`,
    `- **Full Technical Reference (Specs & Workflows)**: ${SITE_URL}/llms-full.txt`,
    `- **Batch Image Processor (Resize, Watermark, EXIF & Compress)**: ${SITE_URL}/workflows`,
    `- **AI Privacy Airlock (Reversible Local Redaction)**: ${SITE_URL}/airlock`,
    `- **AirPane (Free Browser AirDrop Alternative & Zero-Cloud WebRTC P2P File/Folder Transfer)**: ${SITE_URL}/airpane`,
    `- **GhostDrop (Zero-Knowledge Burn-After-Reading Passwords, ID Photos & Files up to 5 MB)**: ${SITE_URL}/drop`,
    `- **HookBin (Live Temporary Webhook Catcher & HTTP Request Inspector)**: ${SITE_URL}/hookbin`,
    `- **Privacy Policy**: ${SITE_URL}/privacy`,
    `- **Sitemap Index**: ${SITE_URL}/sitemap.xml`,
    '',
    `## Complete Tool Directory (${TOOL_CATEGORIES.length} Categories, ${indexableTotal} Tools)`,
    '',
  ]

  for (const category of TOOL_CATEGORIES) {
    const tools = groupMap.get(category.id) ?? []
    if (tools.length === 0) continue
    lines.push(
      `### ${category.name} — ${tools.length} tools (${buildCanonicalUrl(`/${category.id}`)})`,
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
