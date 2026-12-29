import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT_PATH = path.join(ROOT_DIR, 'dist/data/catalog.db')
const LOCALES = ['en', 'zh-CN', 'ja']
const VALID_CATEGORIES = [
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
]
const VALID_CATEGORY_SET = new Set(VALID_CATEGORIES)

function parseArgs(argv) {
  const opts = {
    out: DEFAULT_OUT_PATH,
    extraSpecsDir: null,
    extraI18nDir: null,
    extraGuidesDir: null,
    quiet: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--out' && argv[i + 1]) opts.out = path.resolve(argv[++i])
    else if (arg === '--extra-specs' && argv[i + 1]) opts.extraSpecsDir = path.resolve(argv[++i])
    else if (arg === '--extra-i18n' && argv[i + 1]) opts.extraI18nDir = path.resolve(argv[++i])
    else if (arg === '--extra-guides' && argv[i + 1]) opts.extraGuidesDir = path.resolve(argv[++i])
    else if (arg === '--quiet') opts.quiet = true
  }
  return opts
}

async function listFilesRecursive(dir, ext) {
  if (!dir || !existsSync(dir)) return []
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursive(full, ext)))
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      files.push(full)
    }
  }
  files.sort()
  return files
}

async function extractRegisteredEngineIds() {
  const enginesFile = path.join(ROOT_DIR, 'src/tools/engines.ts')
  const source = await readFile(enginesFile, 'utf8')
  const match = source.match(/ENGINE_REGISTRY[\s\S]*?=\s*\{([\s\S]*?)\n\}/)
  if (!match) {
    throw new Error('Failed to parse ENGINE_REGISTRY in src/tools/engines.ts')
  }
  const ids = new Set()
  const keyRegex = /^\s*(?:'([^']+)'|"([^"]+)"|([a-zA-Z0-9_-]+))\s*:/gm
  let m
  while ((m = keyRegex.exec(match[1])) !== null) {
    ids.add(m[1] || m[2] || m[3])
  }
  return ids
}

async function loadAllSpecs(extraSpecsDir) {
  const basePath = path.join(ROOT_DIR, 'src/tools/catalog/specs.json')
  const baseSpecs = JSON.parse(await readFile(basePath, 'utf8'))
  const allSpecs = [...baseSpecs]

  const shardDirs = [path.join(ROOT_DIR, 'data/specs')]
  if (extraSpecsDir) shardDirs.push(extraSpecsDir)

  for (const dir of shardDirs) {
    const files = await listFilesRecursive(dir, '.json')
    for (const file of files) {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      if (Array.isArray(parsed)) {
        allSpecs.push(...parsed)
      } else if (parsed && Array.isArray(parsed.tools)) {
        allSpecs.push(...parsed.tools)
      } else {
        throw new Error(`Invalid spec shard format in ${file}`)
      }
    }
  }

  return allSpecs
}

async function loadAllTranslations(extraI18nDir) {
  const byLocale = { en: {}, 'zh-CN': {}, ja: {} }

  for (const locale of LOCALES) {
    const baseFile = path.join(ROOT_DIR, `src/i18n/toolCatalog/${locale}.json`)
    if (existsSync(baseFile)) {
      Object.assign(byLocale[locale], JSON.parse(await readFile(baseFile, 'utf8')))
    }

    const dirs = [path.join(ROOT_DIR, `data/i18n/${locale}`)]
    if (extraI18nDir) dirs.push(path.join(extraI18nDir, locale))

    for (const dir of dirs) {
      const files = await listFilesRecursive(dir, '.json')
      for (const file of files) {
        const parsed = JSON.parse(await readFile(file, 'utf8'))
        Object.assign(byLocale[locale], parsed)
      }
    }
  }

  return byLocale
}

async function loadAllGuides(extraGuidesDir) {
  const guides = new Map()

  const tsDir = path.join(ROOT_DIR, 'src/tools/guides/tools')
  const tsFiles = await listFilesRecursive(tsDir, '.ts')
  for (const file of tsFiles) {
    const toolId = path.basename(file, '.ts')
    const mod = await import(pathToFileURL(file).href)
    if (mod?.default) {
      guides.set(toolId, mod.default)
    }
  }

  const jsonDirs = [path.join(ROOT_DIR, 'data/guides')]
  if (extraGuidesDir) jsonDirs.push(extraGuidesDir)

  for (const dir of jsonDirs) {
    const files = await listFilesRecursive(dir, '.json')
    for (const file of files) {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      if (parsed && typeof parsed === 'object') {
        if ('en' in parsed && ('zh-CN' in parsed || 'ja' in parsed)) {
          const toolId = path.basename(file, '.json')
          guides.set(toolId, parsed)
        } else {
          for (const [toolId, entry] of Object.entries(parsed)) {
            if (entry && typeof entry === 'object') {
              guides.set(toolId, entry)
            }
          }
        }
      }
    }
  }

  return guides
}

function buildFallbackGuide(spec, translations) {
  const en = translations.en
  const zh = translations['zh-CN']
  const ja = translations.ja
  return {
    en: {
      summary: en?.description || spec.description,
      specs: [
        { label: 'Category', value: spec.category },
        { label: 'Execution', value: '100% local in your browser' },
        { label: 'Privacy', value: 'Zero uploads, no account required' },
      ],
    },
    'zh-CN': {
      summary: zh?.description || spec.description,
      specs: [
        { label: '所属分类', value: spec.category },
        { label: '运行方式', value: '100% 浏览器本地实时计算' },
        { label: '隐私安全', value: '无需上传文件，无需注册登录' },
      ],
    },
    ja: {
      summary: ja?.description || spec.description,
      specs: [
        { label: 'カテゴリ', value: spec.category },
        { label: '実行環境', value: '100% ブラウザ内ローカル処理' },
        { label: 'プライバシー', value: 'アップロード不要・登録不要' },
      ],
    },
  }
}

function resolveCatalogLastMod() {
  try {
    const out = execFileSync(
      'git',
      [
        'log',
        '-1',
        '--format=%cs',
        '--',
        'src/tools/catalog/specs.json',
        'src/tools/guides',
        'src/tools/categories.ts',
      ],
      { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(out)) return out
  } catch {
    // Fall back to build date when git metadata is unavailable
  }
  return new Date().toISOString().slice(0, 10)
}

function resolveToolLastMods() {
  const map = new Map()
  try {
    const out = execFileSync(
      'git',
      [
        'log',
        '--format=DATE:%cs',
        '--name-only',
        '--',
        'src/tools/guides/tools',
      ],
      {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    )
    let currentDate = null
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (!line) continue
      if (line.startsWith('DATE:')) {
        const d = line.slice(5).trim()
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) currentDate = d
        continue
      }
      if (!currentDate) continue
      const match = line.match(/^src\/tools\/guides\/tools\/([^/]+)\.ts$/)
      if (match && !map.has(match[1])) {
        map.set(match[1], currentDate)
      }
    }
  } catch {
    // Fall back to catalog-level lastmod when git history is unavailable
  }
  return map
}

function buildCodeAliases(code) {
  if (typeof code !== 'string') return []
  const trimmed = code.trim()
  if (!trimmed) return []
  const aliases = [trimmed]
  const match = trimmed.match(/^([A-Za-z]+)-(\d+)$/)
  if (match) {
    const prefix = match[1]
    const numStr = match[2]
    const compact = `${prefix}${numStr}`
    if (!aliases.includes(compact)) aliases.push(compact)
    const unpadded = numStr.replace(/^0+(?=\d)/, '')
    if (unpadded !== numStr) {
      aliases.push(`${prefix}-${unpadded}`, `${prefix}${unpadded}`)
    }
  } else if (trimmed.includes('-')) {
    aliases.push(trimmed.replace(/-/g, ''))
  }
  return aliases
}

function buildSearchBlob(spec, translations) {
  const parts = [
    spec.id,
    ...buildCodeAliases(spec.code),
    spec.category,
    spec.family || '',
    spec.name,
    spec.shortName,
    spec.description,
    ...(spec.keywords || []),
  ]
  for (const locale of LOCALES) {
    const t = translations[locale]
    if (!t) continue
    parts.push(t.name || '', t.shortName || '', t.description || '', ...(t.keywords || []))
  }
  return parts.join(' ').toLowerCase()
}

export async function buildCatalogDatabase(options = {}) {
  const startMs = performance.now()
  const outPath = options.out || DEFAULT_OUT_PATH
  const registeredEngines = await extractRegisteredEngineIds()
  const [specs, translationsByLocale, guidesMap] = await Promise.all([
    loadAllSpecs(options.extraSpecsDir),
    loadAllTranslations(options.extraI18nDir),
    loadAllGuides(options.extraGuidesDir),
  ])

  const seenIds = new Set()
  const categoryCounts = Object.fromEntries(VALID_CATEGORIES.map((c) => [c, 0]))
  const featuredTools = []
  const newReleasePath = path.join(ROOT_DIR, 'src/tools/catalog/newReleases.json')
  const newReleaseIds = existsSync(newReleasePath)
    ? JSON.parse(await readFile(newReleasePath, 'utf8'))
    : []
  const newReleaseSet = new Set(newReleaseIds)
  const newToolsById = new Map()

  for (const spec of specs) {
    if (!spec.id || typeof spec.id !== 'string') {
      throw new Error(`Tool spec missing valid string id: ${JSON.stringify(spec)}`)
    }
    if (seenIds.has(spec.id)) {
      throw new Error(`Duplicate tool id detected: ${spec.id}`)
    }
    seenIds.add(spec.id)

    if (!VALID_CATEGORY_SET.has(spec.category)) {
      throw new Error(`Tool "${spec.id}" has invalid category "${spec.category}"`)
    }
    if (!registeredEngines.has(spec.engineId)) {
      throw new Error(
        `Tool "${spec.id}" references unregistered engineId "${spec.engineId}"`,
      )
    }
  }

  await mkdir(path.dirname(outPath), { recursive: true })
  await rm(outPath, { force: true })
  await rm(`${outPath}-wal`, { force: true })
  await rm(`${outPath}-shm`, { force: true })

  const db = new DatabaseSync(outPath)
  try {
    db.exec(`
      PRAGMA journal_mode = OFF;
      PRAGMA synchronous = OFF;
      PRAGMA temp_store = MEMORY;
      PRAGMA page_size = 4096;

      CREATE TABLE meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE tools (
        id TEXT PRIMARY KEY,
        seq INTEGER NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        family TEXT,
        keywords_json TEXT NOT NULL,
        icon_name TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        engine_id TEXT NOT NULL,
        engine_config_json TEXT,
        related_ids_json TEXT,
        seo_json TEXT,
        indexable INTEGER NOT NULL DEFAULT 1,
        lastmod TEXT,
        translations_json TEXT NOT NULL,
        search_blob TEXT NOT NULL
      );

      CREATE TABLE tool_guides (
        tool_id TEXT PRIMARY KEY,
        guide_json TEXT NOT NULL
      );

      CREATE VIRTUAL TABLE tools_fts USING fts5(
        tool_id UNINDEXED,
        category UNINDEXED,
        code,
        name_en,
        short_name_en,
        desc_en,
        keywords_en,
        name_zh,
        short_name_zh,
        desc_zh,
        keywords_zh,
        name_ja,
        short_name_ja,
        desc_ja,
        keywords_ja,
        tokenize = 'unicode61'
      );
    `)

    const insertTool = db.prepare(`
      INSERT INTO tools (
        id, seq, code, name, short_name, description, category, family,
        keywords_json, icon_name, featured, engine_id, engine_config_json,
        related_ids_json, seo_json, indexable, lastmod, translations_json, search_blob
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?
      )
    `)

    const insertGuide = db.prepare(`
      INSERT INTO tool_guides (tool_id, guide_json) VALUES (?, ?)
    `)

    const insertFts = db.prepare(`
      INSERT INTO tools_fts (
        tool_id, category, code,
        name_en, short_name_en, desc_en, keywords_en,
        name_zh, short_name_zh, desc_zh, keywords_zh,
        name_ja, short_name_ja, desc_ja, keywords_ja
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const insertMeta = db.prepare(`
      INSERT INTO meta (key, value) VALUES (?, ?)
    `)

    const catalogLastMod = resolveCatalogLastMod()
    const toolLastMods = resolveToolLastMods()

    db.exec('BEGIN')

    for (let seq = 0; seq < specs.length; seq++) {
      const spec = specs[seq]
      const enCopy = translationsByLocale.en[spec.id] || {
        name: spec.name,
        shortName: spec.shortName,
        description: spec.description,
        keywords: spec.keywords || [],
      }
      const zhCopy = translationsByLocale['zh-CN'][spec.id] || enCopy
      const jaCopy = translationsByLocale.ja[spec.id] || enCopy

      const translations = {
        en: enCopy,
        'zh-CN': zhCopy,
        ja: jaCopy,
      }

      const pickDisplayCopy = (copy) => ({
        name: copy.name,
        shortName: copy.shortName,
        description: copy.description,
      })

      // Client UI never displays keywords (search runs server-side in SQLite FTS5),
      // and English falls back directly to top-level name/shortName/description.
      const displayTranslations = {}
      if (
        enCopy.name !== spec.name ||
        enCopy.shortName !== spec.shortName ||
        enCopy.description !== spec.description
      ) {
        displayTranslations.en = pickDisplayCopy(enCopy)
      }
      displayTranslations['zh-CN'] = pickDisplayCopy(zhCopy)
      displayTranslations.ja = pickDisplayCopy(jaCopy)

      const hasForeignCanonical =
        Boolean(spec.seo?.canonicalId) && spec.seo.canonicalId !== spec.id
      const indexable =
        spec.seo?.indexable === false || hasForeignCanonical ? 0 : 1
      const featured = spec.featured ? 1 : 0
      const searchBlob = buildSearchBlob(spec, translations)

      insertTool.run(
        spec.id,
        seq,
        spec.code,
        spec.name,
        spec.shortName,
        spec.description,
        spec.category,
        spec.family || null,
        JSON.stringify(spec.keywords || []),
        spec.iconName,
        featured,
        spec.engineId,
        spec.engineConfig ? JSON.stringify(spec.engineConfig) : null,
        spec.relatedIds ? JSON.stringify(spec.relatedIds) : null,
        spec.seo ? JSON.stringify(spec.seo) : null,
        indexable,
        toolLastMods.get(spec.id) || catalogLastMod,
        JSON.stringify(displayTranslations),
        searchBlob,
      )

      const guide = guidesMap.get(spec.id) || buildFallbackGuide(spec, translations)
      insertGuide.run(spec.id, JSON.stringify(guide))

      insertFts.run(
        spec.id,
        spec.category,
        buildCodeAliases(spec.code).join(' '),
        enCopy.name || '',
        enCopy.shortName || '',
        enCopy.description || '',
        (enCopy.keywords || []).join(' '),
        zhCopy.name || '',
        zhCopy.shortName || '',
        zhCopy.description || '',
        (zhCopy.keywords || []).join(' '),
        jaCopy.name || '',
        jaCopy.shortName || '',
        jaCopy.description || '',
        (jaCopy.keywords || []).join(' '),
      )

      categoryCounts[spec.category] = (categoryCounts[spec.category] || 0) + 1
      const summaryObj = {
        id: spec.id,
        code: spec.code,
        name: spec.name,
        shortName: spec.shortName,
        description: spec.description,
        category: spec.category,
        ...(spec.family ? { family: spec.family } : {}),
        iconName: spec.iconName,
        ...(featured ? { featured: true } : {}),
        ...(spec.seo ? { seo: spec.seo } : {}),
        i18n: displayTranslations,
      }
      if (featured && featuredTools.length < 6) {
        featuredTools.push(summaryObj)
      }
      if (newReleaseSet.has(spec.id)) {
        newToolsById.set(spec.id, summaryObj)
      }
    }

    const newTools = newReleaseIds
      .map((id) => newToolsById.get(id))
      .filter(Boolean)

    const overview = {
      totalTools: specs.length,
      categoryCounts,
      featuredTools,
      newTools,
    }

    insertMeta.run('schema_version', '1')
    insertMeta.run('built_at', new Date().toISOString())
    insertMeta.run('catalog_lastmod', catalogLastMod)
    insertMeta.run('total_tools', String(specs.length))
    insertMeta.run('overview_json', JSON.stringify(overview))

    db.exec(`
      COMMIT;
      CREATE INDEX idx_tools_category_seq ON tools(category, seq);
      CREATE INDEX idx_tools_family_seq ON tools(family, seq);
      CREATE INDEX idx_tools_featured_seq ON tools(featured, seq);
      CREATE INDEX idx_tools_indexable_category_seq ON tools(indexable, category, seq);
      INSERT INTO tools_fts(tools_fts) VALUES('optimize');
      PRAGMA journal_mode = DELETE;
      ANALYZE;
    `)
  } finally {
    db.close()
  }

  const dbStat = await stat(outPath)
  const elapsedMs = Math.round(performance.now() - startMs)
  if (!options.quiet) {
    console.log(
      `[build-catalog] compiled ${specs.length} tools (${guidesMap.size} bespoke guides) -> ${path.relative(ROOT_DIR, outPath)} (${(dbStat.size / 1024).toFixed(1)} KB) in ${elapsedMs}ms`,
    )
  }

  return {
    toolCount: specs.length,
    bespokeGuideCount: guidesMap.size,
    sizeBytes: dbStat.size,
    elapsedMs,
    outPath,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2))
  await buildCatalogDatabase(opts)
}
