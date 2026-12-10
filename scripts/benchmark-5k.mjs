import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { buildCatalogDatabase } from './build-catalog.mjs'

const TARGET_TOTAL = 5000
const CATEGORIES = [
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

async function main() {
  const tmpDir = path.join(os.tmpdir(), `panetool-bench-5k-${Date.now()}`)
  const specsDir = path.join(tmpDir, 'specs')
  const i18nEnDir = path.join(tmpDir, 'i18n/en')
  const i18nZhDir = path.join(tmpDir, 'i18n/zh-CN')
  const i18nJaDir = path.join(tmpDir, 'i18n/ja')
  const guidesDir = path.join(tmpDir, 'guides')
  const dbPath = path.join(tmpDir, 'catalog.db')

  try {
    await mkdir(specsDir, { recursive: true })
    await mkdir(i18nEnDir, { recursive: true })
    await mkdir(i18nZhDir, { recursive: true })
    await mkdir(i18nJaDir, { recursive: true })
    await mkdir(guidesDir, { recursive: true })

    const existingSpecs = JSON.parse(
      await readFile(path.resolve('src/tools/catalog/specs.json'), 'utf8'),
    )
    const syntheticCount = Math.max(0, TARGET_TOTAL - existingSpecs.length)
    const specs = []
    const enMap = {}
    const zhMap = {}
    const jaMap = {}
    const guidesMap = {}

    for (let i = 1; i <= syntheticCount; i++) {
      const cat = CATEGORIES[i % CATEGORIES.length]
      const id = `bench-tool-${String(i).padStart(4, '0')}`
      const isUnit = i % 3 === 0
      const isFormula = i % 3 === 1
      const engineId = isUnit
        ? 'unit-converter'
        : isFormula
          ? 'formula-calculator'
          : 'image-resizer'

      const name = isUnit
        ? `Unit Converter Preset #${i}`
        : isFormula
          ? `Formula Calculator Preset #${i}`
          : `Image Resize Preset ${800 + (i % 400)}x${600 + (i % 300)} #${i}`
      const description = `Instant browser-local ${engineId} preset #${i} for ${cat} workflows with zero server uploads.`

      specs.push({
        id,
        code: `B-${String(i).padStart(4, '0')}`,
        name,
        shortName: `Preset #${i}`,
        description,
        category: cat,
        family: `${cat}-${engineId}`,
        keywords: [cat, engineId, `preset-${i}`, 'converter', 'calculator'],
        iconName: isUnit ? 'arrow-left-right' : isFormula ? 'calculator' : 'maximize-2',
        engineId,
        engineConfig: isUnit
          ? { dimension: 'length', defaultFrom: 'km', defaultTo: 'mi', defaultValue: i }
          : isFormula
            ? {
                inputs: [{ key: 'x', label: 'Value', defaultValue: i }],
                outputs: [{ label: 'Doubled', formula: 'x * 2', precision: 2 }],
              }
            : { defaultWidth: 1200, defaultHeight: 630 },
      })

      enMap[id] = {
        name,
        shortName: `Preset #${i}`,
        description,
        keywords: [cat, engineId, `preset-${i}`],
      }
      zhMap[id] = {
        name: `预设工具 #${i}（${cat}）`,
        shortName: `预设 #${i}`,
        description: `纯本地运行的 ${cat} 场景参数化预设工具 #${i}，无需上传服务器。`,
        keywords: ['预设', '换算', '图片压缩', cat, `tool-${i}`],
      }
      jaMap[id] = {
        name: `プリセットツール #${i} (${cat})`,
        shortName: `プリセット #${i}`,
        description: `ブラウザ内で完結する ${cat} 向けプリセットツール #${i}。`,
        keywords: ['プリセット', '変換', cat],
      }
      guidesMap[id] = {
        en: { summary: description, specs: [{ label: 'Mode', value: 'Local' }] },
        'zh-CN': { summary: zhMap[id].description, specs: [{ label: '模式', value: '本地' }] },
        ja: { summary: jaMap[id].description, specs: [{ label: 'モード', value: 'ローカル' }] },
      }
    }

    await Promise.all([
      writeFile(path.join(specsDir, 'synthetic-5k.json'), JSON.stringify(specs)),
      writeFile(path.join(i18nEnDir, 'synthetic-5k.json'), JSON.stringify(enMap)),
      writeFile(path.join(i18nZhDir, 'synthetic-5k.json'), JSON.stringify(zhMap)),
      writeFile(path.join(i18nJaDir, 'synthetic-5k.json'), JSON.stringify(jaMap)),
      writeFile(path.join(guidesDir, 'synthetic-5k.json'), JSON.stringify(guidesMap)),
    ])

    const buildStats = await buildCatalogDatabase({
      out: dbPath,
      extraSpecsDir: specsDir,
      extraI18nDir: path.join(tmpDir, 'i18n'),
      extraGuidesDir: guidesDir,
      quiet: true,
    })

    const db = new DatabaseSync(dbPath, { readOnly: true })
    db.exec('PRAGMA mmap_size = 67108864; PRAGMA cache_size = -16000;')

    const timeQuery = (label, fn) => {
      const t0 = performance.now()
      const res = fn()
      const ms = (performance.now() - t0).toFixed(2)
      console.log(`  - ${label}: ${ms}ms (${res})`)
    }

    console.log(
      `[benchmark-5k] Compiled ${buildStats.toolCount} tools -> ${(buildStats.sizeBytes / 1024 / 1024).toFixed(2)} MB SQLite DB in ${buildStats.elapsedMs}ms`,
    )

    timeQuery('getOverview (precomputed meta)', () => {
      const row = db.prepare('SELECT value FROM meta WHERE key = ?').get('overview_json')
      return `${JSON.parse(row.value).totalTools} tools`
    })

    timeQuery('listTools page 1 (24 rows)', () => {
      const rows = db.prepare('SELECT id, name FROM tools ORDER BY seq LIMIT 24 OFFSET 0').all()
      return `${rows.length} rows`
    })

    timeQuery('listTools category=images page 15 (24 rows)', () => {
      const rows = db
        .prepare('SELECT id, name FROM tools WHERE category = ? ORDER BY seq LIMIT 24 OFFSET 336')
        .all('images')
      return `${rows.length} rows`
    })

    timeQuery('FTS5 English search ("converter preset")', () => {
      const rows = db
        .prepare(
          `SELECT t.id FROM tools_fts JOIN tools t ON t.id = tools_fts.tool_id
           WHERE tools_fts MATCH '"converter"* AND "preset"*'
           ORDER BY bm25(tools_fts) LIMIT 24`,
        )
        .all()
      return `${rows.length} hits`
    })

    timeQuery('CJK search ("图片压缩")', () => {
      const rows = db
        .prepare('SELECT id FROM tools WHERE search_blob LIKE ? ORDER BY featured DESC, seq ASC LIMIT 24')
        .all('%图片压缩%')
      return `${rows.length} hits`
    })

    timeQuery('getToolPageData (detail + guide + 8 related)', () => {
      const tool = db.prepare('SELECT * FROM tools WHERE id = ?').get('bench-tool-2500')
      const guide = db.prepare('SELECT guide_json FROM tool_guides WHERE tool_id = ?').get('bench-tool-2500')
      const rel = db
        .prepare('SELECT id FROM tools WHERE category = ? AND seq > ? ORDER BY seq ASC LIMIT 8')
        .all(tool.category, tool.seq)
      return `tool=${tool.id}, guide=${guide ? 'yes' : 'no'}, related=${rel.length}`
    })

    timeQuery(`sitemap indexable refs (all ${buildStats.toolCount.toLocaleString()} IDs)`, () => {
      const rows = db.prepare('SELECT id, category FROM tools WHERE indexable = 1 ORDER BY seq ASC').all()
      return `${rows.length} URLs`
    })

    db.close()
  } finally {
    await rm(tmpDir, { recursive: true, force: true })
  }
}

await main()
