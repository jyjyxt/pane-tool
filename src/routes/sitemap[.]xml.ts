import { createFileRoute } from '@tanstack/react-router'
import { buildCanonicalUrl, escapeXml } from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES } from '#/tools/categories'

async function buildSitemapIndexXml(): Promise<string> {
  const [overview, lastmod, catLastmods] = await Promise.all([
    sqliteCatalogRepository.getOverview(),
    sqliteCatalogRepository.getCatalogLastModified(),
    sqliteCatalogRepository.getCategoryLastModifiedMap(),
  ])
  const entriesList = [
    { loc: buildCanonicalUrl('/sitemaps/pages.xml'), lastmod },
    ...TOOL_CATEGORIES.filter((cat) => (overview.categoryCounts[cat.id] ?? 0) > 0).map(
      (cat) => ({
        loc: buildCanonicalUrl(`/sitemaps/${cat.id}.xml`),
        lastmod: catLastmods[cat.id] || lastmod,
      }),
    ),
  ]

  const entries = entriesList
    .map(
      ({ loc, lastmod: lm }) =>
        `  <sitemap>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lm}</lastmod>\n  </sitemap>`,
    )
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
