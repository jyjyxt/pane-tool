import { createFileRoute } from '@tanstack/react-router'
import { SITE_URL, buildCanonicalUrl, escapeXml } from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES, findCategory } from '#/tools/categories'

function renderUrlSet(
  urls: ReadonlyArray<{ loc: string; lastmod: string }>,
): string {
  const entries = urls
    .map(
      ({ loc, lastmod }) =>
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`,
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
}

export const Route = createFileRoute('/sitemaps/$name')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const rawName = params.name
        if (!rawName.endsWith('.xml')) {
          return new Response('Not Found', { status: 404 })
        }

        const slug = rawName.slice(0, -4)
        const lastmod = await sqliteCatalogRepository.getCatalogLastModified()

        if (slug === 'pages') {
          const urls = [
            { loc: `${SITE_URL}/`, lastmod },
            ...TOOL_CATEGORIES.map((category) => ({
              loc: buildCanonicalUrl(`/${category.id}`),
              lastmod,
            })),
            {
              loc: buildCanonicalUrl('/workflows'),
              lastmod,
            },
            {
              loc: buildCanonicalUrl('/airlock'),
              lastmod,
            },
            {
              loc: buildCanonicalUrl('/airpane'),
              lastmod,
            },
            {
              loc: buildCanonicalUrl('/drop'),
              lastmod,
            },
            {
              loc: buildCanonicalUrl('/hookbin'),
              lastmod,
            },
            {
              loc: buildCanonicalUrl('/feedback'),
              lastmod,
            },
            {
              loc: buildCanonicalUrl('/privacy'),
              lastmod,
            },
          ]
          return new Response(renderUrlSet(urls), {
            status: 200,
            headers: {
              'Content-Type': 'application/xml; charset=utf-8',
              'Cache-Control': 'public, max-age=3600, s-maxage=86400',
            },
          })
        }

        const category = findCategory(slug)
        if (!category) {
          return new Response('Not Found', { status: 404 })
        }

        const refs = await sqliteCatalogRepository.listIndexableToolRefs(category.id)
        const urls = refs.map((ref) => ({
          loc: buildCanonicalUrl(`/tools/${ref.id}`),
          lastmod: ref.lastmod || lastmod,
        }))

        return new Response(renderUrlSet(urls), {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          },
        })
      },
    },
  },
})
