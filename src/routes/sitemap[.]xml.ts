import { createFileRoute } from '@tanstack/react-router'
import { SITE_URL, buildCanonicalUrl } from '#/lib/seo'
import { catalogRepository } from '#/tools/catalog/repository'
import { TOOL_CATEGORIES } from '#/tools/categories'

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

async function buildSitemapXml(): Promise<string> {
  const indexableTools = await catalogRepository.listIndexableTools()

  const urls: Array<{ loc: string; changefreq: string; priority: string }> = [
    {
      loc: `${SITE_URL}/`,
      changefreq: 'weekly',
      priority: '1.0',
    },
    ...TOOL_CATEGORIES.map((category) => ({
      loc: buildCanonicalUrl(`/${category.id}`),
      changefreq: 'weekly',
      priority: '0.9',
    })),
    ...indexableTools.map((tool) => ({
      loc: buildCanonicalUrl(`/tools/${tool.id}`),
      changefreq: 'monthly',
      priority: '0.8',
    })),
    {
      loc: buildCanonicalUrl('/privacy'),
      changefreq: 'yearly',
      priority: '0.3',
    },
  ]

  const entries = urls
    .map(
      ({ loc, changefreq, priority }) =>
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () =>
        new Response(await buildSitemapXml(), {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          },
        }),
    },
  },
})
