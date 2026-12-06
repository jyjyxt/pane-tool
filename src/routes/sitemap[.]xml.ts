import { createFileRoute } from '@tanstack/react-router'
import { buildCanonicalUrl } from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES } from '#/tools/categories'

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

async function buildSitemapIndexXml(): Promise<string> {
  const overview = await sqliteCatalogRepository.getOverview()
  const locations = [
    buildCanonicalUrl('/sitemaps/pages.xml'),
    ...TOOL_CATEGORIES.filter((cat) => (overview.categoryCounts[cat.id] ?? 0) > 0).map(
      (cat) => buildCanonicalUrl(`/sitemaps/${cat.id}.xml`),
    ),
  ]

  const entries = locations
    .map((loc) => `  <sitemap>\n    <loc>${escapeXml(loc)}</loc>\n  </sitemap>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () =>
        new Response(await buildSitemapIndexXml(), {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          },
        }),
    },
  },
})
