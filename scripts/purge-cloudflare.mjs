#!/usr/bin/env node
/**
 * Targeted Cloudflare edge cache purge for PaneTool deployments.
 *
 * Purges HTML pages, sitemaps, llms.txt, PWA metadata, and public catalog API
 * endpoints while leaving immutable content-hashed `/assets/*` files warm in
 * every Cloudflare POP worldwide.
 *
 * Usage:
 *   CLOUDFLARE_ZONE_ID=... CLOUDFLARE_API_TOKEN=... node scripts/purge-cloudflare.mjs
 *   node scripts/purge-cloudflare.mjs --dry-run
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SPECS_PATH = path.join(ROOT_DIR, 'src/tools/catalog/specs.json')
const ORIGIN = (process.env.PUBLIC_SITE_URL || 'https://panetool.com').replace(/\/+$/, '')
const PAGE_SIZE = 24
const BATCH_SIZE = 30 // Cloudflare API limit per purge_cache request

const STATIC_PATHS = [
  '/',
  '/workflows',
  '/airlock',
  '/airpane',
  '/drop',
  '/hookbin',
  '/feedback',
  '/privacy',
  '/saved',
  '/settings',
  '/sw.js',
  '/manifest.webmanifest',
  '/opensearch.xml',
  '/robots.txt',
  '/sitemap.xml',
  '/sitemaps/pages.xml',
  '/llms.txt',
  '/llms-full.txt',
  '/api/catalog/overview',
  '/api/catalog/tools',
]

async function collectUrls() {
  const raw = await readFile(SPECS_PATH, 'utf8')
  const specs = JSON.parse(raw)
  const urls = new Set(STATIC_PATHS.map((p) => `${ORIGIN}${p}`))

  const categoryCounts = new Map()
  for (const spec of specs) {
    if (spec?.id) {
      urls.add(`${ORIGIN}/tools/${spec.id}`)
    }
    if (spec?.category) {
      categoryCounts.set(spec.category, (categoryCounts.get(spec.category) || 0) + 1)
    }
  }

  const totalHomePages = Math.max(1, Math.ceil(specs.length / PAGE_SIZE))
  for (let p = 2; p <= totalHomePages; p++) {
    urls.add(`${ORIGIN}/?page=${p}`)
  }

  for (const [category, count] of categoryCounts.entries()) {
    urls.add(`${ORIGIN}/${category}`)
    urls.add(`${ORIGIN}/sitemaps/${category}.xml`)
    const catPages = Math.max(1, Math.ceil(count / PAGE_SIZE))
    for (let p = 2; p <= catPages; p++) {
      urls.add(`${ORIGIN}/${category}?page=${p}`)
    }
  }

  return Array.from(urls)
}

async function purgeBatch(zoneId, token, files) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ files }),
  })
  const text = await res.text()
  let parsed = null
  try {
    parsed = JSON.parse(text)
  } catch {
    // non-JSON response handled below
  }
  if (!res.ok || !parsed?.success) {
    throw new Error(`Cloudflare purge failed (HTTP ${res.status}): ${text.slice(0, 300)}`)
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const urls = await collectUrls()
  const batches = []
  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    batches.push(urls.slice(i, i + BATCH_SIZE))
  }

  if (dryRun) {
    console.log(
      `[dry-run] Would purge ${urls.length} non-asset URLs in ${batches.length} batches (origin=${ORIGIN}).`,
    )
    console.log('[dry-run] Sample URLs:', urls.slice(0, 10))
    return
  }

  const zoneId = (process.env.CLOUDFLARE_ZONE_ID || process.env.CF_ZONE_ID || '').trim()
  const token = (process.env.CLOUDFLARE_API_TOKEN || process.env.CF_API_TOKEN || '').trim()
  if (!zoneId || !token) {
    console.log('Cloudflare secrets not configured; skipping cache purge.')
    return
  }

  for (let i = 0; i < batches.length; i++) {
    await purgeBatch(zoneId, token, batches[i])
  }
  console.log(
    `Cloudflare targeted cache purge succeeded: ${urls.length} URLs in ${batches.length} batches (/assets/* preserved).`,
  )
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
