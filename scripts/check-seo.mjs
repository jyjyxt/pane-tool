import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SERVER_ENTRY_PATH = path.join(ROOT_DIR, 'dist/server/server.js')
const ORIGIN = 'https://panetool.com'

const { default: serverEntry } = await import(pathToFileURL(SERVER_ENTRY_PATH).href)

const failures = []
const notes = []

function assert(condition, message) {
  if (!condition) failures.push(message)
}

function decodeEntities(str) {
  return str
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
}

async function fetchApp(urlPath, method = 'GET') {
  const req = new Request(`${ORIGIN}${urlPath}`, {
    method,
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  })
  const res = await serverEntry.fetch(req)
  const text = method === 'HEAD' ? '' : await res.text()
  return {
    status: res.status,
    headers: Object.fromEntries(res.headers.entries()),
    text,
    bytes: Buffer.byteLength(text, 'utf8'),
  }
}

function parsePage(html) {
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || ''
  const body = (html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] || '').replace(
    /<script[\s\S]*?<\/script>/gi,
    '',
  )

  const titles = [...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) =>
    decodeEntities(m[1]),
  )
  const metas = [...head.matchAll(/<meta\b([^>]*)>/gi)].map((m) => {
    const attrs = {}
    for (const a of m[1].matchAll(/([a-zA-Z0-9:_-]+)=["']([^"']*)["']/g)) {
      attrs[a[1].toLowerCase()] = decodeEntities(a[2])
    }
    return attrs
  })
  const links = [...head.matchAll(/<link\b([^>]*)>/gi)].map((m) => {
    const attrs = {}
    for (const a of m[1].matchAll(/([a-zA-Z0-9:_-]+)=["']([^"']*)["']/g)) {
      attrs[a[1].toLowerCase()] = decodeEntities(a[2])
    }
    return attrs
  })
  const jsonLds = [
    ...html.matchAll(
      /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    ),
  ].map((m) => {
    try {
      return { ok: true, data: JSON.parse(m[1]) }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  const h1s = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
    decodeEntities(m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()),
  )
  const anchors = [...body.matchAll(/<a\b([^>]*)>((?:(?!<\/a>)[\s\S])*)<\/a>/gi)]
  const nestedButtonInAnchor = anchors.some((a) => /<button\b/i.test(a[2]))
  const imgs = [...body.matchAll(/<img\b([^>]*)>/gi)]
  const missingAlt = imgs.some((img) => !/\balt=/i.test(img[1]))
  const badExternalBlank = anchors.some(
    (a) =>
      /target=["']_blank["']/i.test(a[1]) &&
      !/rel=["'][^"']*noopener/i.test(a[1]),
  )
  const modulepreloads = links.filter((l) => l.rel === 'modulepreload').length

  return {
    head,
    body,
    titles,
    metas,
    links,
    jsonLds,
    h1s,
    anchors,
    nestedButtonInAnchor,
    missingAlt,
    badExternalBlank,
    modulepreloads,
    hasSuspenseFallback: html.includes('aria-busy="true"'),
    hasStreamingRc: html.includes('$RC(') || html.includes('<!--$?-->'),
  }
}

// 1. Sitemaps & LLMs
const smIdx = await fetchApp('/sitemap.xml')
assert(smIdx.status === 200, `/sitemap.xml returned ${smIdx.status}`)
const subSitemaps = [...smIdx.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
assert(subSitemaps.length >= 2, 'Expected multiple sub-sitemaps in /sitemap.xml')

const sitemapUrls = []
for (const smUrl of subSitemaps) {
  const smPath = new URL(smUrl).pathname
  const smRes = await fetchApp(smPath)
  assert(smRes.status === 200, `${smPath} returned ${smRes.status}`)
  const locs = [...smRes.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  sitemapUrls.push(...locs)
}
assert(
  sitemapUrls.length === new Set(sitemapUrls).size,
  'Duplicate URLs detected across sitemaps',
)

const llmsTxt = await fetchApp('/llms.txt')
const llmsFullTxt = await fetchApp('/llms-full.txt')
assert(llmsTxt.status === 200 && llmsTxt.bytes > 1000, '/llms.txt invalid')
assert(llmsFullTxt.status === 200 && llmsFullTxt.bytes > 10000, '/llms-full.txt invalid')
notes.push(
  `Sitemaps: ${subSitemaps.length} sub-sitemaps, ${sitemapUrls.length} unique URLs | llms.txt: ${(llmsTxt.bytes / 1024).toFixed(1)} KB | llms-full.txt: ${(llmsFullTxt.bytes / 1024).toFixed(1)} KB`,
)

// 2. Crawl every sitemap URL
const seenTitles = new Map()
const seenDescs = new Map()
const validPaths = new Set([
  ...sitemapUrls.map((u) => new URL(u).pathname),
  '/saved',
  '/settings',
])

let homePreloads = 0

for (const fullUrl of sitemapUrls) {
  const p = new URL(fullUrl).pathname
  const r = await fetchApp(p)
  assert(r.status === 200, `Sitemap URL ${p} returned ${r.status}`)
  if (r.status !== 200) continue

  const page = parsePage(r.text)
  if (p === '/') {
    homePreloads = page.modulepreloads
    const themeColors = page.metas.filter((m) => m.name === 'theme-color')
    assert(
      themeColors.length === 2,
      `Expected 2 theme-color metas (light & dark), got ${themeColors.length}`,
    )
    const llmsLink = page.links.find(
      (l) => l.rel === 'alternate' && l.href === `${ORIGIN}/llms.txt`,
    )
    assert(Boolean(llmsLink), 'Missing <link rel="alternate" href=".../llms.txt"> in head')
  }

  assert(page.titles.length === 1, `${p}: expected 1 <title>, got ${page.titles.length}`)
  const title = page.titles[0] || ''
  assert(
    title.length >= 15 && title.length <= 60,
    `${p}: title length ${title.length} outside [15, 60]: "${title}"`,
  )
  assert(
    !/—\s*(Free Online Tool|Online Tool|Free Tool|Free Online|Free Local|Free Offline|Free & Local|Free|Online|Local)\s*\|/i.test(
      title,
    ),
    `${p}: title uses generic non-intent suffix: "${title}"`,
  )

  const desc = page.metas.find((m) => m.name === 'description')?.content || ''
  assert(
    desc.length >= 50 && desc.length <= 160,
    `${p}: description length ${desc.length} outside [50, 160]: "${desc}"`,
  )
  assert(
    !desc.endsWith('…') && !desc.endsWith('...'),
    `${p}: description must not be truncated with ellipsis: "${desc}"`,
  )
  assert(
    !/\.\s*(Free|Local|Free & local)\.?$/i.test(desc),
    `${p}: description ends with orphan filler sentence: "${desc}"`,
  )
  assert(
    !/zero(?:\s+\w+)?\s+uploads?\.\s*zero(?:\s+\w+)?\s+uploads?/i.test(desc),
    `${p}: description contains duplicated "Zero uploads": "${desc}"`,
  )

  const canonicals = page.links.filter((l) => l.rel === 'canonical').map((l) => l.href)
  assert(
    canonicals.length === 1 && canonicals[0] === fullUrl,
    `${p}: canonical mismatch (${JSON.stringify(canonicals)} vs ${fullUrl})`,
  )

  const ogUrls = page.metas.filter((m) => m.property === 'og:url').map((m) => m.content)
  assert(
    ogUrls.length === 1 && ogUrls[0] === fullUrl,
    `${p}: og:url mismatch (${JSON.stringify(ogUrls)} vs ${fullUrl})`,
  )

  const robots = page.metas.filter((m) => m.name === 'robots').map((m) => m.content)
  assert(
    !robots.some((val) => val.includes('noindex')),
    `${p}: sitemap URL has noindex`,
  )

  assert(page.h1s.length === 1, `${p}: expected 1 <h1>, got ${page.h1s.length} (${JSON.stringify(page.h1s)})`)
  assert(!page.nestedButtonInAnchor, `${p}: invalid <a><button> nesting detected`)
  assert(!page.missingAlt, `${p}: <img> missing alt attribute`)
  assert(!page.badExternalBlank, `${p}: external target="_blank" link missing rel="noopener"`)
  assert(!page.hasSuspenseFallback, `${p}: SSR emitted Suspense fallback`)
  assert(!page.hasStreamingRc, `${p}: SSR emitted streaming $RC swap`)

  assert(page.jsonLds.length === 1 && page.jsonLds[0].ok, `${p}: invalid or missing JSON-LD`)
  if (page.jsonLds[0]?.ok) {
    const graph = page.jsonLds[0].data['@graph'] || []
    for (const node of graph) {
      if (node['@type'] === 'CollectionPage') {
        assert(node.inLanguage === 'en', `${p}: CollectionPage missing inLanguage`)
      }
      if (node['@type'] === 'WebApplication') {
        assert(Boolean(node.image), `${p}: WebApplication missing image`)
        assert(Boolean(node.isPartOf), `${p}: WebApplication missing isPartOf`)
        assert(node.url === fullUrl, `${p}: WebApplication url mismatch (${node.url} vs ${fullUrl})`)
      }
    }
  }

  for (const a of page.anchors) {
    const href = a[1].match(/\bhref=["']([^"']+)["']/i)?.[1]
    if (href && href.startsWith('/')) {
      const pathOnly = href.split('?')[0].split('#')[0]
      assert(validPaths.has(pathOnly), `${p}: broken internal link "${href}"`)
    }
  }

  assert(!seenTitles.has(title), `Duplicate title "${title}" on ${p} and ${seenTitles.get(title)}`)
  seenTitles.set(title, p)
  assert(!seenDescs.has(desc), `Duplicate description on ${p} and ${seenDescs.get(desc)}`)
  seenDescs.set(desc, p)
}

notes.push(`Home <link rel="modulepreload"> count: ${homePreloads}`)

// 3. Home pagination checks (/?page=2..N based on live catalog size)
const homeCatalogRes = await fetchApp('/api/catalog/tools?page=1&pageSize=24')
assert(homeCatalogRes.status === 200, `/api/catalog/tools returned ${homeCatalogRes.status}`)
const homeCatalogData = JSON.parse(homeCatalogRes.text)
const homeTotalPages = Number(homeCatalogData.totalPages) || 1
assert(homeTotalPages >= 2, `Expected homeTotalPages >= 2, got ${homeTotalPages}`)

const imagesCatalogRes = await fetchApp('/api/catalog/tools?category=images&page=1&pageSize=100')
assert(imagesCatalogRes.status === 200, `/api/catalog/tools?category=images returned ${imagesCatalogRes.status}`)
const imagesCatalogData = JSON.parse(imagesCatalogRes.text)
const imagesTotalPages = Number(imagesCatalogData.totalPages) || 1

notes.push(`Catalog pagination: home=${homeTotalPages} pages (${homeCatalogData.total} tools), images=${imagesTotalPages} page(s) (${imagesCatalogData.total} tools)`)

const seenPagedH1s = new Set()
for (let pNum = 2; pNum <= homeTotalPages; pNum++) {
  const pathStr = `/?page=${pNum}`
  const r = await fetchApp(pathStr)
  assert(r.status === 200, `${pathStr} returned ${r.status}`)
  const page = parsePage(r.text)
  const desc = page.metas.find((m) => m.name === 'description')?.content || ''
  const canonical = page.links.find((l) => l.rel === 'canonical')?.href
  const robots = page.metas.filter((m) => m.name === 'robots').map((m) => m.content)
  assert(canonical === `${ORIGIN}${pathStr}`, `${pathStr}: canonical=${canonical}`)
  assert(
    robots.some((v) => v.includes('noindex') && v.includes('follow')),
    `${pathStr}: paginated home page should have robots="noindex, follow"`,
  )
  assert(!seenDescs.has(desc), `${pathStr}: description duplicates another page`)
  seenDescs.set(desc, pathStr)
  assert(page.h1s.length === 1 && !seenPagedH1s.has(page.h1s[0]), `${pathStr}: duplicate or missing H1 (${JSON.stringify(page.h1s)})`)
  if (page.h1s[0]) seenPagedH1s.add(page.h1s[0])
  const graph = page.jsonLds[0]?.data?.['@graph'] || []
  assert(
    graph.some((n) => n['@type'] === 'CollectionPage' && n.url === `${ORIGIN}${pathStr}`),
    `${pathStr}: expected CollectionPage JSON-LD matching ${pathStr}`,
  )
}

// 4. P0 Edge cases: malformed/redundant page params (zero 500; redirect cleanly to page 1)
for (const [p, expectedLoc] of [
  ['/?page=abc', '/'],
  ['/images?page=abc', '/images'],
  ['/saved?page=abc', '/saved'],
  ['/?page=NaN', '/'],
  ['/?page=1.5', '/'],
  ['/?page=2.9', '/'],
  ['/?page=0', '/'],
  ['/?page=-1', '/'],
  ['/?page=1', '/'],
  ['/?page=Infinity', '/'],
]) {
  const r = await fetchApp(p)
  assert(
    r.status === 307 && r.headers.location === expectedLoc,
    `Malformed query ${p} should redirect 307 -> ${expectedLoc} (no 500), got ${r.status} -> ${r.headers.location}`,
  )
}

// 5. P0 Edge cases: out-of-range pagination & deep 404s (must be 404 + noindex + no canonical + 1 H1)
for (const p of [
  `/?page=${homeTotalPages + 1}`,
  '/?page=999',
  `/images?page=${imagesTotalPages + 1}`,
  '/images?page=99',
  '/nonexistent-category',
  '/tools/nonexistent-tool',
  '/images/extra',
  '/tools/json-formatter/extra',
  '/privacy/extra',
  '/saved/extra',
  '/settings/extra',
  '/a/b/c/nonexistent',
]) {
  const r = await fetchApp(p)
  assert(r.status === 404, `Expected 404 for ${p}, got ${r.status}`)
  const page = parsePage(r.text)
  const canonicals = page.links.filter((l) => l.rel === 'canonical')
  const robots = page.metas.filter((m) => m.name === 'robots').map((m) => m.content)
  assert(canonicals.length === 0, `404 page ${p} must not emit canonical`)
  assert(
    robots.some((v) => v.includes('noindex')),
    `404 page ${p} missing noindex meta`,
  )
  assert(page.h1s.length === 1, `404 page ${p} should have 1 <h1>, got ${page.h1s.length}`)
  assert(!page.nestedButtonInAnchor, `404 page ${p} has invalid <a><button> nesting`)
}

// 6. Reachability BFS from '/' (no orphan pages)
const reachable = new Set(['/'])
const queue = ['/']
while (queue.length > 0) {
  const cur = queue.shift()
  const r = await fetchApp(cur)
  const hrefs = [...r.text.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1])
  for (const h of hrefs) {
    if (!h.startsWith('/')) continue
    const clean = h.split('#')[0]
    if (!reachable.has(clean)) {
      reachable.add(clean)
      if (clean === '/' || clean.startsWith('/?page=') || (!clean.startsWith('/tools/') && clean !== '/saved' && clean !== '/settings')) {
        queue.push(clean)
      }
    }
  }
}
const orphans = sitemapUrls
  .map((u) => new URL(u).pathname)
  .filter((p) => !reachable.has(p))
assert(orphans.length === 0, `Orphan sitemap URLs unreachable via HTML links: ${orphans.slice(0, 5).join(', ')}`)

// 7. Live HTTP server.mjs end-to-end checks (301s, X-Robots-Tag, LRU cache whitelist, robots.txt, HEAD)
const TEST_PORT = 15541 + Math.floor(Math.random() * 1000)
const child = spawn(process.execPath, [path.join(ROOT_DIR, 'server.mjs')], {
  cwd: ROOT_DIR,
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(TEST_PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'pipe', 'pipe'],
})

try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for server.mjs')), 8000)
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('listening on')) {
        clearTimeout(timer)
        resolve()
      }
    })
    child.on('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`server.mjs exited early with code ${code}`))
    })
  })

  const base = `http://127.0.0.1:${TEST_PORT}`

  // 301 checks (tools alias, legacy tool redirects, trailing slashes, malformed/redundant page params)
  for (const [from, expectedLoc] of [
    ['/tools', '/'],
    ['/tools/', '/'],
    ['/tools/base64', '/tools/base64-encoder'],
    ['/tools/base64/', '/tools/base64-encoder'],
    ['/images/', '/images'],
    ['/tools/json-formatter/', '/tools/json-formatter'],
    ['/?page=1', '/'],
    ['/?page=abc', '/'],
    ['/?page=1.5', '/'],
    ['/images?page=abc', '/images'],
    ['/saved?page=0', '/saved'],
  ]) {
    const res = await fetch(`${base}${from}`, { redirect: 'manual' })
    assert(
      res.status === 301 && res.headers.get('location') === expectedLoc,
      `server.mjs ${from}: expected 301 -> ${expectedLoc}, got ${res.status} -> ${res.headers.get('location')}`,
    )
  }

  // robots.txt check
  const robotsRes = await fetch(`${base}/robots.txt`)
  const robotsText = await robotsRes.text()
  assert(robotsRes.status === 200, `/robots.txt returned ${robotsRes.status}`)
  for (const bot of ['OAI-SearchBot', 'GPTBot', 'PerplexityBot', 'ClaudeBot', 'Claude-SearchBot', 'Sitemap: https://panetool.com/sitemap.xml']) {
    assert(robotsText.includes(bot), `/robots.txt missing "${bot}"`)
  }

  // X-Robots-Tag on 404 & /api/*
  const notFoundRes = await fetch(`${base}/images/extra`)
  assert(notFoundRes.status === 404, `server.mjs /images/extra expected 404, got ${notFoundRes.status}`)
  assert(
    (notFoundRes.headers.get('x-robots-tag') || '').includes('noindex'),
    'server.mjs 404 response missing X-Robots-Tag: noindex',
  )

  const apiRes = await fetch(`${base}/api/catalog/overview`)
  assert(
    (apiRes.headers.get('x-robots-tag') || '').includes('noindex'),
    'server.mjs /api/* response missing X-Robots-Tag: noindex',
  )

  // LRU cache whitelist check (junk query must HIT '/' cache, not MISS)
  const homeFirst = await fetch(`${base}/`)
  assert(homeFirst.status === 200 && homeFirst.headers.get('x-ssr-cache') === 'MISS', 'First GET / should be cache MISS')
  const junkQuery = await fetch(`${base}/?foo=bar&random=999&utm_source=x&lang=zh-CN`)
  assert(
    junkQuery.status === 200 && junkQuery.headers.get('x-ssr-cache') === 'HIT',
    `Junk query should HIT "/" cache, got ${junkQuery.headers.get('x-ssr-cache')}`,
  )

  // HEAD checks
  for (const hp of ['/sitemap.xml', '/llms.txt', '/llms-full.txt', '/', '/images']) {
    const hRes = await fetch(`${base}${hp}`, { method: 'HEAD' })
    assert(hRes.status === 200, `HEAD ${hp} returned ${hRes.status}`)
  }
} finally {
  child.kill('SIGTERM')
}

for (const n of notes) console.log(`[check-seo] ${n}`)

if (failures.length > 0) {
  console.error(`\n[check-seo] FAILED with ${failures.length} issue(s):`)
  for (const f of failures) console.error(`  x ${f}`)
  process.exit(1)
}

console.log('\n[check-seo] ALL CHECKS PASSED (0 failures)')
