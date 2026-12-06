import { createFileRoute } from '@tanstack/react-router'
import { SITE_URL, buildCanonicalUrl } from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES, findCategory } from '#/tools/categories'

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function renderUrlSet(
  urls: ReadonlyArray<{ loc: string; changefreq: string; priority: string }>,
): string {
  const entries = urls
    .map(
      ({ loc, changefreq, priority }) =>
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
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
        if (slug === 'pages') {
          const urls = [
            { loc: `${SITE_URL}/`, changefreq: 'weekly', priority: '1.0' },
            ...TOOL_CATEGORIES.map((category) => ({
              loc: buildCanonicalUrl(`/${category.id}`),
              changefreq: 'weekly',
              priority: '0.9',
            })),
            {
              loc: buildCanonicalUrl('/privacy'),
              changefreq: 'yearly',
              priority: '0.3',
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
          changefreq: 'monthly',
          priority: '0.8',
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
