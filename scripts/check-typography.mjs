import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = path.join(ROOT_DIR, 'src')
const MIN_PX = 12

const TW_ARBITRARY_FONT_RX = /(?:[a-z0-9-]+:)*text-\[([0-9.]+)(px|rem)\]/g
const CSS_FONT_SIZE_RX = /font-size:\s*([0-9.]+)(px|rem)\b/g

async function listSourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const out = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await listSourceFiles(full)))
    } else if (entry.isFile() && /\.(?:tsx?|jsx?|css)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out.sort()
}

function toPx(numStr, unit) {
  const val = Number.parseFloat(numStr)
  return unit === 'px' ? val : val * 16
}

async function main() {
  const files = await listSourceFiles(SRC_DIR)
  const violations = []

  for (const file of files) {
    const rel = path.relative(ROOT_DIR, file)
    const isCss = file.endsWith('.css')
    const lines = (await readFile(file, 'utf8')).split('\n')

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      for (const m of line.matchAll(TW_ARBITRARY_FONT_RX)) {
        const px = toPx(m[1], m[2])
        if (px < MIN_PX) {
          violations.push(`${rel}:${i + 1} — "${m[0]}" (${px.toFixed(1)}px < ${MIN_PX}px)`)
        }
      }
      if (isCss) {
        for (const m of line.matchAll(CSS_FONT_SIZE_RX)) {
          const px = toPx(m[1], m[2])
          if (px < MIN_PX) {
            violations.push(`${rel}:${i + 1} — "${m[0]}" (${px.toFixed(1)}px < ${MIN_PX}px)`)
          }
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error(
      `[check-typography] found ${violations.length} font size(s) below ${MIN_PX}px floor:`,
    )
    for (const v of violations.slice(0, 40)) console.error(`  x ${v}`)
    if (violations.length > 40) console.error(`  ... and ${violations.length - 40} more`)
    process.exit(1)
  }

  console.log(
    `[check-typography] OK — checked ${files.length} source files, zero font sizes below ${MIN_PX}px`,
  )
}

await main()
