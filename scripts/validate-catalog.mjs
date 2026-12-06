import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCALES = ['en', 'zh-CN', 'ja']
const VALID_CATEGORIES = new Set([
  'images',
  'videos',
  'random',
  'generators',
  'crypto',
  'encoders',
  'data',
  'web',
  'text',
  'time',
])
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

async function listJsonFiles(dir) {
  if (!existsSync(dir)) return []
  const entries = await readdir(dir, { withFileTypes: true })
  const out = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await listJsonFiles(full)))
    else if (entry.isFile() && entry.name.endsWith('.json')) out.push(full)
  }
  return out.sort()
}

async function getEngineIds() {
  const src = await readFile(path.join(ROOT_DIR, 'src/tools/engines.ts'), 'utf8')
  const match = src.match(/ENGINE_REGISTRY[\s\S]*?=\s*\{([\s\S]*?)\n\}/)
  const ids = new Set()
  const rx = /^\s*(?:'([^']+)'|"([^"]+)"|([a-zA-Z0-9_-]+))\s*:/gm
  let m
  while (match && (m = rx.exec(match[1])) !== null) {
    ids.add(m[1] || m[2] || m[3])
  }
  return ids
}

async function main() {
  const errors = []
  const warnings = []
  const engineIds = await getEngineIds()

  const baseSpecs = JSON.parse(
    await readFile(path.join(ROOT_DIR, 'src/tools/catalog/specs.json'), 'utf8'),
  )
  const specs = [...baseSpecs]
  for (const file of await listJsonFiles(path.join(ROOT_DIR, 'data/specs'))) {
    const parsed = JSON.parse(await readFile(file, 'utf8'))
    specs.push(...(Array.isArray(parsed) ? parsed : parsed.tools || []))
  }

  const i18n = { en: {}, 'zh-CN': {}, ja: {} }
  for (const locale of LOCALES) {
    const baseFile = path.join(ROOT_DIR, `src/i18n/toolCatalog/${locale}.json`)
    if (existsSync(baseFile)) {
      Object.assign(i18n[locale], JSON.parse(await readFile(baseFile, 'utf8')))
    }
    for (const file of await listJsonFiles(path.join(ROOT_DIR, `data/i18n/${locale}`))) {
      Object.assign(i18n[locale], JSON.parse(await readFile(file, 'utf8')))
    }
  }

  const ids = new Set()
  const names = new Map()
  const byCategory = {}
  const byEngine = {}

  for (const spec of specs) {
    if (!SLUG_REGEX.test(spec.id)) {
      errors.push(`Invalid slug format: "${spec.id}"`)
    }
    if (ids.has(spec.id)) {
      errors.push(`Duplicate tool id: "${spec.id}"`)
    }
    ids.add(spec.id)

    if (!VALID_CATEGORIES.has(spec.category)) {
      errors.push(`Invalid category "${spec.category}" on "${spec.id}"`)
    }
    if (!engineIds.has(spec.engineId)) {
      errors.push(`Unregistered engineId "${spec.engineId}" on "${spec.id}"`)
    }
    if (!spec.description || spec.description.trim().length < 20) {
      warnings.push(`Short description (<20 chars) on "${spec.id}"`)
    }
    const normName = (spec.name || '').trim().toLowerCase()
    if (names.has(normName)) {
      warnings.push(`Duplicate English name "${spec.name}" (${names.get(normName)} & ${spec.id})`)
    } else {
      names.set(normName, spec.id)
    }

    for (const locale of ['zh-CN', 'ja']) {
      if (!i18n[locale][spec.id]) {
        warnings.push(`Missing ${locale} translation for "${spec.id}"`)
      }
    }

    byCategory[spec.category] = (byCategory[spec.category] || 0) + 1
    byEngine[spec.engineId] = (byEngine[spec.engineId] || 0) + 1
  }

  for (const spec of specs) {
    for (const relId of spec.relatedIds || []) {
      if (!ids.has(relId)) {
        errors.push(`Dangling relatedId "${relId}" referenced by "${spec.id}"`)
      }
    }
  }

  console.log(
    `[validate-catalog] checked ${specs.length} tools across ${Object.keys(byCategory).length} categories and ${Object.keys(byEngine).length} engines`,
  )
  console.log('[validate-catalog] category counts:', byCategory)
  if (warnings.length > 0) {
    console.warn(`[validate-catalog] ${warnings.length} warning(s):`)
    for (const w of warnings.slice(0, 20)) console.warn(`  - ${w}`)
    if (warnings.length > 20) console.warn(`  ... and ${warnings.length - 20} more`)
  }
  if (errors.length > 0) {
    console.error(`[validate-catalog] ${errors.length} error(s):`)
    for (const e of errors) console.error(`  x ${e}`)
    process.exit(1)
  }
  console.log('[validate-catalog] OK')
}

await main()
