import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT_DIR = path.join(ROOT_DIR, 'dist/client')
const VITE_MANIFEST_PATH = path.join(CLIENT_DIR, '.vite/manifest.json')
const CATALOG_DB_PATH = path.join(ROOT_DIR, 'dist/data/catalog.db')
const OUT_DIR = path.join(CLIENT_DIR, 'offline-packs')

// Any single dynamic asset above 2 MiB uncompressed (e.g. ONNX 23 MB, ImageMagick 15 MB,
// heic-to 3.1 MB) is excluded from default low-bandwidth packs so prepaid mobile users
// are never surprised by tens of megabytes of optional WASM.
const MAX_DYNAMIC_ASSET_RAW_BYTES = 2 * 1024 * 1024

// Tools that download external ML models or WASM cores from third-party CDNs on first run.
const EXTERNAL_RUNTIME_TOOL_IDS = new Set([
  'image-bg-remover',
  'image-ocr',
  'video-compressor',
  'video-to-gif',
  'video-trimmer',
])

const SHELL_ROUTE_KEYS = [
  'src/routes/index.tsx?tsr-split=component',
  'src/routes/tools.$toolId.tsx?tsr-split=component',
  'src/routes/$categoryId.tsx?tsr-split=component',
  'src/routes/saved.tsx?tsr-split=component',
  'src/routes/settings.tsx?tsr-split=component',
]

function parseEngineImportMap(enginesSource) {
  const map = new Map()
  const registryMatch = enginesSource.match(/ENGINE_REGISTRY[\s\S]*?=\s*\{([\s\S]*?)\n\}/)
  if (!registryMatch) {
    throw new Error('Failed to parse ENGINE_REGISTRY from src/tools/engines.ts')
  }
  const body = registryMatch[1]
  // Match entries like: 'json-formatter': lazyEngine(() => import('./impl/JsonFormatter'), ...)
  const entryRegex =
    /(?:'([^']+)'|"([^"]+)"|([a-zA-Z0-9_-]+))\s*:\s*lazyEngine\(\s*\(\)\s*=>\s*import\(['"]([^'"]+)['"]\)/g
  let m
  while ((m = entryRegex.exec(body)) !== null) {
    const engineId = m[1] || m[2] || m[3]
    const relImport = m[4]
    if (engineId && relImport) {
      map.set(engineId, relImport)
    }
  }
  return map
}

function parseBuiltinPacks(packsSource) {
  const startIdx = packsSource.indexOf('export const WORKSPACE_PACKS')
  if (startIdx === -1) {
    throw new Error('Failed to locate WORKSPACE_PACKS in src/tools/packs.ts')
  }
  const section = packsSource.slice(startIdx)
  const packs = []
  const packBlockRegex =
    /buildPack\(\{\s*id:\s*'([a-z0-9-]+)'[\s\S]*?tools:\s*\[([\s\S]*?)\]/g
  let m
  while ((m = packBlockRegex.exec(section)) !== null) {
    const id = m[1]
    const toolsBlock = m[2]
    const toolIds = []
    const toolIdRegex = /id:\s*'([^']+)'/g
    let tm
    while ((tm = toolIdRegex.exec(toolsBlock)) !== null) {
      toolIds.push(tm[1])
    }
    packs.push({ id, toolIds })
  }
  return packs
}

function findManifestKeyForImport(manifest, relImport) {
  // relImport is relative to src/tools/, e.g. './impl/JsonFormatter'
  const normalized = path.posix.normalize(path.posix.join('src/tools', relImport))
  const candidates = [
    `${normalized}.tsx`,
    `${normalized}.ts`,
    `${normalized}/index.tsx`,
    `${normalized}/index.ts`,
    normalized,
  ]
  for (const key of candidates) {
    if (manifest[key]) return key
  }
  return null
}

function createSizeReader() {
  const cache = new Map()
  return async (urlPath) => {
    if (cache.has(urlPath)) return cache.get(urlPath)
    const rel = urlPath.replace(/^\/+/, '')
    const abs = path.join(CLIENT_DIR, rel)
    if (!existsSync(abs)) {
      const zero = { raw: 0, gzip: 0 }
      cache.set(urlPath, zero)
      return zero
    }
    const buf = await readFile(abs)
    const raw = buf.byteLength
    const gzip = gzipSync(buf, { level: 9 }).byteLength
    const info = { raw, gzip }
    cache.set(urlPath, info)
    return info
  }
}

function mapSummaryRow(row) {
  const seo = row.seo_json ? JSON.parse(row.seo_json) : undefined
  const i18n = JSON.parse(row.translations_json)
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.short_name,
    description: row.description,
    category: row.category,
    ...(row.family ? { family: row.family } : {}),
    iconName: row.icon_name,
    ...(row.featured ? { featured: true } : {}),
    ...(seo ? { seo } : {}),
    i18n,
  }
}

function mapDetailRow(row) {
  const summary = mapSummaryRow(row)
  const keywords = row.keywords_json ? JSON.parse(row.keywords_json) : []
  const engineConfig = row.engine_config_json ? JSON.parse(row.engine_config_json) : undefined
  const relatedIds = row.related_ids_json ? JSON.parse(row.related_ids_json) : undefined
  return {
    ...summary,
    keywords,
    engineId: row.engine_id || row.id,
    ...(engineConfig ? { engineConfig } : {}),
    ...(relatedIds ? { relatedIds } : {}),
  }
}

function loadCatalogData(dbPath) {
  if (!existsSync(dbPath)) {
    throw new Error(`Catalog DB not found at ${dbPath}. Run "pnpm build:catalog" first.`)
  }
  const db = new DatabaseSync(dbPath, { readOnly: true })
  try {
    const allRows = db
      .prepare(
        `SELECT id, seq, code, name, short_name, description, category, family,
                keywords_json, icon_name, featured, engine_id, engine_config_json,
                related_ids_json, seo_json, translations_json
         FROM tools
         ORDER BY seq ASC`,
      )
      .all()

    const guideRows = db.prepare('SELECT tool_id, guide_json FROM tool_guides').all()
    const guidesById = new Map()
    for (const gr of guideRows) {
      guidesById.set(gr.tool_id, JSON.parse(gr.guide_json))
    }

    const detailById = new Map()
    const summaryById = new Map()
    const byCategory = new Map()
    const categoryCounts = {}
    const featuredTools = []

    for (const row of allRows) {
      const detail = mapDetailRow(row)
      const summary = mapSummaryRow(row)
      detailById.set(detail.id, detail)
      summaryById.set(summary.id, summary)
      categoryCounts[summary.category] = (categoryCounts[summary.category] ?? 0) + 1
      if (!byCategory.has(summary.category)) byCategory.set(summary.category, [])
      byCategory.get(summary.category).push(summary)
      if (summary.featured) featuredTools.push(summary)
    }

    const getRelatedTools = (tool, limit = 6) => {
      const out = []
      const seen = new Set([tool.id])
      if (Array.isArray(tool.relatedIds)) {
        for (const relId of tool.relatedIds) {
          if (out.length >= limit) break
          const s = summaryById.get(relId)
          if (s && !seen.has(s.id)) {
            seen.add(s.id)
            out.push(s)
          }
        }
      }
      const sameCat = byCategory.get(tool.category) ?? []
      for (const s of sameCat) {
        if (out.length >= limit) break
        if (!seen.has(s.id)) {
          seen.add(s.id)
          out.push(s)
        }
      }
      return out
    }

    return {
      totalTools: allRows.length,
      categoryCounts,
      featuredTools: featuredTools.slice(0, 12),
      detailById,
      guidesById,
      getRelatedTools,
    }
  } finally {
    db.close()
  }
}

async function main() {
  if (!existsSync(VITE_MANIFEST_PATH)) {
    throw new Error(
      `Vite client manifest not found at ${VITE_MANIFEST_PATH}. Run "pnpm exec vite build" first.`,
    )
  }

  const [manifestRaw, enginesSource, packsSource] = await Promise.all([
    readFile(VITE_MANIFEST_PATH, 'utf8'),
    readFile(path.join(ROOT_DIR, 'src/tools/engines.ts'), 'utf8'),
    readFile(path.join(ROOT_DIR, 'src/tools/packs.ts'), 'utf8'),
  ])

  const viteManifest = JSON.parse(manifestRaw)
  const engineImports = parseEngineImportMap(enginesSource)
  const builtinPacks = parseBuiltinPacks(packsSource)
  const catalog = loadCatalogData(CATALOG_DB_PATH)
  const getSize = createSizeReader()

  const collectRecursive = async (entryKeys, { includeDynamic, stopAtKeys }) => {
    const visitedKeys = new Set()
    const urls = new Set()
    const skippedHeavy = new Set()

    const visit = async (key, isDynamicBranch) => {
      if (!key || visitedKeys.has(key)) return
      if (stopAtKeys && stopAtKeys.has(key)) return
      const node = viteManifest[key]
      if (!node) return
      visitedKeys.add(key)

      const candidates = []
      if (node.file) candidates.push(`/${node.file}`)
      if (Array.isArray(node.css)) {
        for (const cssFile of node.css) candidates.push(`/${cssFile}`)
      }
      if (Array.isArray(node.assets)) {
        for (const assetFile of node.assets) candidates.push(`/${assetFile}`)
      }

      if (isDynamicBranch) {
        for (const url of candidates) {
          const sz = await getSize(url)
          if (sz.raw > MAX_DYNAMIC_ASSET_RAW_BYTES) {
            skippedHeavy.add(url)
            return
          }
        }
      }

      for (const url of candidates) {
        urls.add(url)
      }

      if (Array.isArray(node.imports)) {
        for (const imp of node.imports) {
          await visit(imp, isDynamicBranch)
        }
      }

      if (includeDynamic && Array.isArray(node.dynamicImports)) {
        for (const dynImp of node.dynamicImports) {
          await visit(dynImp, true)
        }
      }
    }

    for (const key of entryKeys) {
      await visit(key, false)
    }

    return { urls, skippedHeavy, visitedKeys }
  }

  // 1. Collect app shell assets (needed to run routes offline)
  const shellKeys = []
  for (const [k, node] of Object.entries(viteManifest)) {
    if (node.isEntry || k.endsWith('src/styles.css') || SHELL_ROUTE_KEYS.includes(k)) {
      shellKeys.push(k)
    }
  }
  const { urls: shellUrlSet, visitedKeys: shellVisitedKeys } = await collectRecursive(shellKeys, {
    includeDynamic: false,
  })
  const shellAssets = Array.from(shellUrlSet).sort()

  // Prepare output dir (clean stale catalog snapshots)
  await rm(OUT_DIR, { recursive: true, force: true })
  await mkdir(OUT_DIR, { recursive: true })

  // 2. Build per-pack asset lists & offline catalog snapshots
  const assetSizes = {}
  const recordAssetSize = async (url) => {
    if (!assetSizes[url]) {
      assetSizes[url] = await getSize(url)
    }
    return assetSizes[url]
  }

  let shellGzipBytes = 0
  let shellRawBytes = 0
  for (const url of shellAssets) {
    const sz = await recordAssetSize(url)
    shellGzipBytes += sz.gzip
    shellRawBytes += sz.raw
  }

  const packsOut = {}
  const buildHash = createHash('sha256')
  buildHash.update(shellAssets.join('|'))

  for (const pack of builtinPacks) {
    const packEntryKeys = []
    const skippedHeavyTools = new Set()
    const externalRuntimeTools = []
    const packCatalogTools = {}

    for (const toolId of pack.toolIds) {
      const detail = catalog.detailById.get(toolId)
      if (!detail) continue

      const relatedTools = catalog.getRelatedTools(detail, 6)
      const guideEntry = catalog.guidesById.get(toolId)
      packCatalogTools[toolId] = {
        tool: detail,
        relatedTools,
        ...(guideEntry ? { guideEntry } : {}),
      }

      if (EXTERNAL_RUNTIME_TOOL_IDS.has(toolId)) {
        externalRuntimeTools.push(toolId)
      }

      const relImport = engineImports.get(detail.engineId)
      if (!relImport) continue
      const manifestKey = findManifestKeyForImport(viteManifest, relImport)
      if (!manifestKey) continue

      const { skippedHeavy } = await collectRecursive([manifestKey], {
        includeDynamic: true,
        stopAtKeys: shellVisitedKeys,
      })
      if (skippedHeavy.size > 0) {
        skippedHeavyTools.add(toolId)
      }
      packEntryKeys.push(manifestKey)
    }

    const { urls: packAllUrls } = await collectRecursive(packEntryKeys, {
      includeDynamic: true,
      stopAtKeys: shellVisitedKeys,
    })

    // Keep pack-specific assets separate from shellAssets to avoid duplicate listing
    const packAssets = Array.from(packAllUrls)
      .filter((url) => !shellUrlSet.has(url))
      .sort()

    // Write content-hashed compact catalog snapshot for this pack
    const catalogPayload = JSON.stringify({
      packId: pack.id,
      overview: {
        totalTools: catalog.totalTools,
        categoryCounts: catalog.categoryCounts,
        featuredTools: catalog.featuredTools,
      },
      tools: packCatalogTools,
    })
    const catalogHash = createHash('sha256').update(catalogPayload).digest('hex').slice(0, 10)
    const catalogFileName = `catalog-${pack.id}-${catalogHash}.json`
    const catalogUrl = `/offline-packs/${catalogFileName}`
    await writeFile(path.join(OUT_DIR, catalogFileName), catalogPayload, 'utf8')

    const allPackUrls = [...packAssets, catalogUrl]
    let packGzipBytes = 0
    let packRawBytes = 0
    for (const url of allPackUrls) {
      const sz = await recordAssetSize(url)
      packGzipBytes += sz.gzip
      packRawBytes += sz.raw
    }

    const packVersionHash = createHash('sha256')
      .update(allPackUrls.join('|'))
      .digest('hex')
      .slice(0, 10)

    buildHash.update(`${pack.id}:${packVersionHash}`)

    const partialOfflineTools = Array.from(
      new Set([...externalRuntimeTools, ...skippedHeavyTools]),
    ).sort()

    packsOut[pack.id] = {
      id: pack.id,
      version: packVersionHash,
      toolIds: pack.toolIds,
      toolCount: pack.toolIds.length,
      catalogUrl,
      assets: packAssets,
      transferBytes: packGzipBytes,
      rawBytes: packRawBytes,
      partialOfflineTools,
    }
  }

  const buildId = buildHash.digest('hex').slice(0, 12)
  const manifest = {
    schemaVersion: 1,
    buildId,
    generatedAt: new Date().toISOString(),
    shellAssets,
    shellTransferBytes: shellGzipBytes,
    shellRawBytes,
    packs: packsOut,
    assetSizes,
  }

  await writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest), 'utf8')

  const fmtKb = (b) => (b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`)
  console.log(
    `[build-offline-packs] buildId=${buildId} shell=${fmtKb(shellGzipBytes)} gzip (${shellAssets.length} files)`,
  )
  for (const pack of Object.values(packsOut)) {
    const partialNote =
      pack.partialOfflineTools.length > 0
        ? ` | partial-offline: ${pack.partialOfflineTools.join(', ')}`
        : ''
    console.log(
      `  - ${pack.id.padEnd(7)} ${String(pack.toolCount).padStart(2)} tools | ${fmtKb(pack.transferBytes).padStart(8)} gzip (${pack.assets.length + 1} files)${partialNote}`,
    )
  }
}

main().catch((err) => {
  console.error('[build-offline-packs] failed:', err)
  process.exit(1)
})
