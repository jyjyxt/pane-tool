import { normalizeGlyphRows, PIXEL_FONT_5, PIXEL_FONT_7, SLANT_FONT_5 } from './asciiFonts'

export type AsciiStyleId =
  | 'ansi-shadow'
  | 'slant'
  | 'voxel-3d'
  | 'block-hd'
  | 'blueprint'
  | 'braille'
  | 'ascii-shade'
  | 'matrix'
  | 'mosaic'
  | 'mini'

export type FontSourceId = 'auto' | 'pixel' | 'sans' | 'serif' | 'mono'
export type SizePreset = 'compact' | 'normal' | 'large'
export type AlignMode = 'left' | 'center' | 'right'

export interface RenderAsciiOptions {
  text: string
  style: AsciiStyleId
  fontSource: FontSourceId
  size: SizePreset
  letterSpacing: number
  align: AlignMode
  mosaicPattern: string
  italicTilt: boolean
}

export interface AsciiRenderResult {
  lines: string[]
  engineUsed: 'pixel' | 'slant' | 'canvas'
  maxCols: number
  rowCount: number
}

const ASCII_SHADE_RAMP = ' .:-=+*#%@'

/**
 * Estimates terminal monospace cell width of a single Unicode grapheme/character.
 * Wide CJK ideographs, Hiragana/Katakana, Hangul, fullwidth forms, and Emoji occupy 2 cells.
 */
export function getCharCellWidth(char: string): number {
  if (!char) return 0
  const cp = char.codePointAt(0) ?? 0
  if (cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f)) return 0
  // Combining marks
  if (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    cp === 0x200d
  ) {
    return 0
  }
  // Box drawing, block elements, braille, geometric shapes used in ASCII art are 1-cell
  if (
    (cp >= 0x2500 && cp <= 0x259f) ||
    (cp >= 0x2800 && cp <= 0x28ff) ||
    (cp >= 0x25a0 && cp <= 0x25ff && cp !== 0x25aa && cp !== 0x25ab)
  ) {
    return 1
  }
  // Fullwidth / CJK / Hangul / Kana / Emoji ranges
  if (
    cp >= 0x1100 &&
    (cp <= 0x115f ||
      cp === 0x2329 ||
      cp === 0x232a ||
      (cp >= 0x2e80 && cp <= 0xa4cf && cp !== 0x303f) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe10 && cp <= 0xfe19) ||
      (cp >= 0xfe30 && cp <= 0xfe6f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      cp >= 0x1f300)
  ) {
    return 2
  }
  return 1
}

export function splitGraphemes(text: string): string[] {
  const seg = new Intl.Segmenter('en', { granularity: 'grapheme' })
  return Array.from(seg.segment(text), (s) => s.segment)
}

export function getLineCellWidth(line: string): number {
  let width = 0
  for (const g of splitGraphemes(line)) {
    width += getCharCellWidth(g)
  }
  return width
}

export function hasNonAsciiOrUnsupported(text: string, table: Record<string, string[]>): boolean {
  for (const ch of text) {
    if (ch === '\n' || ch === '\r') continue
    const upper = ch.toUpperCase()
    if (!table[upper]) return true
  }
  return false
}

function createEmptyGrid(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
}

/**
 * Builds a crisp grayscale (0..255) bitmap from a handcrafted pixel font table.
 */
function buildPixelFontBitmap(
  line: string,
  table: Record<string, string[]>,
  spacing: number,
  scaleX = 1,
  scaleY = 1,
): number[][] {
  const chars = Array.from(line.toUpperCase())
  const glyphs = chars.map((ch) => table[ch] ?? table[' '] ?? ['...'])
  if (glyphs.length === 0) return []

  const baseRows = glyphs[0].length
  const totalBaseCols =
    glyphs.reduce((sum, g) => sum + (g[0]?.length ?? 0), 0) +
    Math.max(0, glyphs.length - 1) * Math.max(0, spacing)

  const outRows = baseRows * scaleY
  const outCols = Math.max(1, totalBaseCols * scaleX)
  const grid = createEmptyGrid(outRows, outCols)

  let cursor = 0
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i]
    const gW = g[0]?.length ?? 0
    for (let r = 0; r < g.length; r++) {
      for (let c = 0; c < gW; c++) {
        if (g[r][c] === '#') {
          for (let sy = 0; sy < scaleY; sy++) {
            for (let sx = 0; sx < scaleX; sx++) {
              grid[r * scaleY + sy][(cursor + c) * scaleX + sx] = 255
            }
          }
        }
      }
    }
    cursor += gW + Math.max(0, spacing)
  }

  return grid
}

/**
 * Rasterizes arbitrary text (including Chinese, Japanese, Korean, Emoji, or custom font families)
 * into a grayscale bitmap using an offscreen Canvas on the client.
 */
function rasterizeLineWithCanvas(
  line: string,
  targetPixelHeight: number,
  fontSource: FontSourceId,
  letterSpacing: number,
  aspectStretchX = 1,
): number[][] | null {
  if (typeof document === 'undefined') return null
  if (!line.trim()) return createEmptyGrid(targetPixelHeight, 4)

  const fontFamily =
    fontSource === 'serif'
      ? '"Noto Serif SC", "Songti SC", "Yu Mincho", Georgia, serif'
      : fontSource === 'mono'
        ? '"JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace'
        : '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Yu Gothic", "Inter", system-ui, sans-serif'

  // Render at higher internal resolution then downsample for crisp, uniform stroke thickness
  const oversample = 3
  const fontSize = Math.max(12, Math.round(targetPixelHeight * oversample * 0.92))
  const fontSpec = `900 ${fontSize}px ${fontFamily}`

  const measureCanvas = document.createElement('canvas')
  const mctx = measureCanvas.getContext('2d')
  if (!mctx) return null
  mctx.font = fontSpec

  const graphemes = splitGraphemes(line)
  const extraGapPx = Math.max(0, letterSpacing - 1) * oversample * 1.4
  const widths = graphemes.map((g) => Math.max(4, mctx.measureText(g).width))
  const totalTextWidth =
    widths.reduce((a, b) => a + b, 0) + Math.max(0, graphemes.length - 1) * extraGapPx

  const padX = Math.round(fontSize * 0.4)
  const padY = Math.round(fontSize * 0.35)
  const hiW = Math.min(2400, Math.ceil(totalTextWidth + padX * 2))
  const hiH = Math.ceil(fontSize + padY * 2)

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(8, hiW)
  canvas.height = Math.max(8, hiH)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = fontSpec
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  let x = padX
  const midY = canvas.height / 2
  for (let i = 0; i < graphemes.length; i++) {
    ctx.fillText(graphemes[i], x, midY)
    x += widths[i] + extraGapPx
  }

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)

  // Find tight alpha bounding box
  let minX = canvas.width
  let maxX = -1
  let minY = canvas.height
  let maxY = -1

  for (let py = 0; py < canvas.height; py++) {
    for (let px = 0; px < canvas.width; px++) {
      const a = data[(py * canvas.width + px) * 4 + 3]
      if (a > 24) {
        if (px < minX) minX = px
        if (px > maxX) maxX = px
        if (py < minY) minY = py
        if (py > maxY) maxY = py
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return createEmptyGrid(targetPixelHeight, 4)
  }

  const cropW = maxX - minX + 1
  const cropH = maxY - minY + 1
  const outH = Math.max(5, targetPixelHeight)
  const outW = Math.min(
    180,
    Math.max(4, Math.round((cropW / cropH) * outH * aspectStretchX)),
  )

  const grid = createEmptyGrid(outH, outW)
  for (let r = 0; r < outH; r++) {
    const sy0 = minY + (r / outH) * cropH
    const sy1 = minY + ((r + 1) / outH) * cropH
    for (let c = 0; c < outW; c++) {
      const sx0 = minX + (c / outW) * cropW
      const sx1 = minX + ((c + 1) / outW) * cropW

      let sum = 0
      let count = 0
      const yStart = Math.floor(sy0)
      const yEnd = Math.min(canvas.height - 1, Math.ceil(sy1) - 1)
      const xStart = Math.floor(sx0)
      const xEnd = Math.min(canvas.width - 1, Math.ceil(sx1) - 1)

      for (let yy = yStart; yy <= Math.max(yStart, yEnd); yy++) {
        for (let xx = xStart; xx <= Math.max(xStart, xEnd); xx++) {
          sum += data[(yy * canvas.width + xx) * 4 + 3]
          count++
        }
      }
      grid[r][c] = count > 0 ? Math.round(sum / count) : 0
    }
  }

  return grid
}

function applyTilt(grid: number[][]): number[][] {
  const rows = grid.length
  if (rows === 0) return grid
  const cols = grid[0].length
  const maxShift = Math.floor(rows / 2)
  const out = createEmptyGrid(rows, cols + maxShift)
  for (let r = 0; r < rows; r++) {
    const shift = Math.floor(((rows - 1 - r) / Math.max(1, rows - 1)) * maxShift)
    for (let c = 0; c < cols; c++) {
      out[r][c + shift] = grid[r][c]
    }
  }
  return out
}

function toBoolGrid(grid: number[][], threshold = 96): boolean[][] {
  return grid.map((row) => row.map((v) => v >= threshold))
}

/**
 * 1. ANSI Shadow 3D Extruder:
 * Turns ANY 2D boolean bitmap (Latin OR Chinese/Japanese!) into crisp `█` + `╗╝║═╔╚` 3D typography.
 */
function renderAnsiShadow(bitmap: boolean[][]): string[] {
  const rows = bitmap.length
  const cols = bitmap[0]?.length ?? 0
  if (rows === 0 || cols === 0) return []

  const isOn = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && bitmap[r][c]

  const out: string[] = []
  for (let r = 0; r <= rows; r++) {
    let line = ''
    for (let c = 0; c <= cols; c++) {
      if (isOn(r, c)) {
        line += '█'
      } else {
        const L = isOn(r, c - 1)
        const T = isOn(r - 1, c)
        const TL = isOn(r - 1, c - 1)
        if (L && T) line += '╔'
        else if (L && !T && TL) line += '║'
        else if (L && !T && !TL) line += '╗'
        else if (!L && T && TL) line += '═'
        else if (!L && T && !TL) line += '╚'
        else if (!L && !T && TL) line += '╝'
        else line += ' '
      }
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 2. Classic FIGlet Slant renderer with true diagonal kerning!
 */
function renderClassicSlant(line: string, letterSpacing: number): string[] {
  const chars = Array.from(line.toUpperCase())
  const height = 5
  const targetGap = Number.isFinite(letterSpacing) ? Math.max(0, Math.floor(letterSpacing) - 1) : 0
  let acc = Array.from({ length: height }, () => '')
  let prevWasSpace = false

  for (const ch of chars) {
    const raw = SLANT_FONT_5[ch] ?? SLANT_FONT_5[' ']
    const glyph = normalizeGlyphRows(raw)
    const isSpaceGlyph = ch === ' ' || glyph.every((row) => row.trim().length === 0)
    if (acc[0].length === 0) {
      acc = [...glyph]
      prevWasSpace = isSpaceGlyph
      continue
    }

    if (isSpaceGlyph) {
      acc = acc.map((prevRow, r) => prevRow + glyph[r])
      prevWasSpace = true
      continue
    }

    if (prevWasSpace) {
      const gap = ' '.repeat(targetGap)
      acc = acc.map((prevRow, r) => prevRow + gap + glyph[r])
      prevWasSpace = false
      continue
    }

    // Compute max collision-free diagonal overlap between acc and glyph
    let minGap = Infinity
    for (let r = 0; r < height; r++) {
      const rightSpaces = acc[r].length - acc[r].trimEnd().length
      const leftSpaces = glyph[r].length - glyph[r].trimStart().length
      minGap = Math.min(minGap, rightSpaces + leftSpaces)
    }
    if (!Number.isFinite(minGap)) minGap = 0
    const overlap = Math.max(0, Math.min(minGap - targetGap, glyph[0].length - 1))

    acc = acc.map((prevRow, r) => {
      if (overlap === 0) {
        return prevRow + ' '.repeat(targetGap) + glyph[r]
      }
      const leftPart = prevRow.slice(0, Math.max(0, prevRow.length - overlap))
      const overlapPrev = prevRow.slice(Math.max(0, prevRow.length - overlap))
      const overlapNext = glyph[r].slice(0, overlap)
      let merged = ''
      for (let i = 0; i < overlap; i++) {
        const a = overlapPrev[i] ?? ' '
        const b = overlapNext[i] ?? ' '
        merged += b !== ' ' ? b : a
      }
      return leftPart + merged + glyph[r].slice(overlap)
    })
    prevWasSpace = false
  }

  return trimRightLines(acc)
}

/**
 * 3. 3D Voxel Depth Extruder (`█` front, `▓` d1, `▒` d2, `░` d3).
 */
function renderVoxel3d(bitmap: boolean[][]): string[] {
  const rows = bitmap.length
  const cols = bitmap[0]?.length ?? 0
  if (rows === 0 || cols === 0) return []

  const depth = 3
  const isOn = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && bitmap[r][c]

  const out: string[] = []
  for (let r = 0; r < rows + depth; r++) {
    let line = ''
    for (let c = 0; c < cols + depth; c++) {
      if (isOn(r, c)) line += '█'
      else if (isOn(r - 1, c - 1)) line += '▓'
      else if (isOn(r - 2, c - 2)) line += '▒'
      else if (isOn(r - 3, c - 3)) line += '░'
      else line += ' '
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 4. Crisp Unicode Half-Block (`▀▄█ `) — packs 2 vertical pixel rows into 1 terminal row.
 */
function renderHalfBlock(bitmap: boolean[][]): string[] {
  const rows = bitmap.length
  const cols = bitmap[0]?.length ?? 0
  if (rows === 0 || cols === 0) return []

  const out: string[] = []
  for (let r = 0; r < rows; r += 2) {
    let line = ''
    for (let c = 0; c < cols; c++) {
      const top = bitmap[r]?.[c] ?? false
      const bot = bitmap[r + 1]?.[c] ?? false
      if (top && bot) line += '█'
      else if (top) line += '▀'
      else if (bot) line += '▄'
      else line += ' '
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 5. Blueprint Hollow Double-Line Outline (`╔═╗║╚╝`).
 */
function renderBlueprint(bitmap: boolean[][]): string[] {
  const rows = bitmap.length
  const cols = bitmap[0]?.length ?? 0
  if (rows === 0 || cols === 0) return []

  const isOn = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && bitmap[r][c]

  const out: string[] = []
  for (let r = 0; r < rows; r++) {
    let line = ''
    for (let c = 0; c < cols; c++) {
      if (!isOn(r, c)) {
        line += ' '
        continue
      }
      const T = isOn(r - 1, c)
      const B = isOn(r + 1, c)
      const L = isOn(r, c - 1)
      const R = isOn(r, c + 1)
      const eT = !T
      const eB = !B
      const eL = !L
      const eR = !R

      if (eT && eL) line += '╔'
      else if (eT && eR) line += '╗'
      else if (eB && eL) line += '╚'
      else if (eB && eR) line += '╝'
      else if (eT && eB) line += '═'
      else if (eL && eR) line += '║'
      else if (eT || eB) line += '═'
      else if (eL || eR) line += '║'
      else {
        const TL = isOn(r - 1, c - 1)
        const TR = isOn(r - 1, c + 1)
        const BL = isOn(r + 1, c - 1)
        const BR = isOn(r + 1, c + 1)
        if (!TR) line += '╚'
        else if (!TL) line += '╝'
        else if (!BR) line += '╔'
        else if (!BL) line += '╗'
        else line += ' '
      }
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 6. Braille HD (2x4 subpixels per character -> ultra sharp for CJK & Latin!).
 */
function renderBraille(bitmap: boolean[][]): string[] {
  const rows = bitmap.length
  const cols = bitmap[0]?.length ?? 0
  if (rows === 0 || cols === 0) return []

  const isOn = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && bitmap[r][c]

  const out: string[] = []
  for (let r = 0; r < rows; r += 4) {
    let line = ''
    for (let c = 0; c < cols; c += 2) {
      let mask = 0
      if (isOn(r + 0, c + 0)) mask |= 0x01
      if (isOn(r + 1, c + 0)) mask |= 0x02
      if (isOn(r + 2, c + 0)) mask |= 0x04
      if (isOn(r + 0, c + 1)) mask |= 0x08
      if (isOn(r + 1, c + 1)) mask |= 0x10
      if (isOn(r + 2, c + 1)) mask |= 0x20
      if (isOn(r + 3, c + 0)) mask |= 0x40
      if (isOn(r + 3, c + 1)) mask |= 0x80
      line += mask === 0 ? ' ' : String.fromCharCode(0x2800 + mask)
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 7. Classic Shaded ASCII Density Ramp (`@%#*+=-:. `).
 */
function renderAsciiShade(grayGrid: number[][]): string[] {
  const out: string[] = []
  for (let r = 0; r < grayGrid.length; r++) {
    let line = ''
    const row = grayGrid[r]
    for (let c = 0; c < row.length; c++) {
      const v = row[c]
      if (v < 24) {
        line += ' '
      } else {
        const idx = Math.min(
          ASCII_SHADE_RAMP.length - 1,
          Math.max(1, Math.round((v / 255) * (ASCII_SHADE_RAMP.length - 1))),
        )
        line += ASCII_SHADE_RAMP[idx]
      }
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 8. Matrix Cipher Fill — fills letter silhouettes with deterministic hacker symbols.
 */
function renderMatrix(bitmap: boolean[][], seedText: string): string[] {
  let seed = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i)
    seed = Math.imul(seed, 16777619)
  }

  const out: string[] = []
  for (let r = 0; r < bitmap.length; r++) {
    let line = ''
    for (let c = 0; c < (bitmap[r]?.length ?? 0); c++) {
      if (!bitmap[r][c]) {
        line += ' '
      } else {
        const h = Math.abs((seed ^ (r * 73856093) ^ (c * 19349663)) >>> 0)
        // Use only single-width ASCII hacker tokens so columns stay razor-aligned
        const asciiTokens = '01<>/{}[]$#%&@=+*:;^~'
        line += asciiTokens[h % asciiTokens.length]
      }
    }
    out.push(line)
  }
  return trimRightLines(out)
}

/**
 * 9. Custom Stamp / Emoji Sculptor — tiles ANY character, word, or Emoji into the letter silhouettes!
 */
function renderMosaic(bitmap: boolean[][], pattern: string): string[] {
  const cleanTokens = splitGraphemes(pattern.trim() || '★').filter((g) => g.trim().length > 0)
  const tokens = cleanTokens.length > 0 ? cleanTokens : ['★']
  const isWide = tokens.some((t) => getCharCellWidth(t) >= 2)
  const emptyCell = isWide ? '  ' : ' '

  const out: string[] = []
  let idx = 0
  for (let r = 0; r < bitmap.length; r++) {
    let line = ''
    for (let c = 0; c < (bitmap[r]?.length ?? 0); c++) {
      if (!bitmap[r][c]) {
        line += emptyCell
      } else {
        const tok = tokens[idx % tokens.length]
        idx++
        if (isWide && getCharCellWidth(tok) === 1) {
          line += tok + ' '
        } else {
          line += tok
        }
      }
    }
    out.push(line)
  }
  return trimRightLines(out)
}

function trimRightLines(lines: string[]): string[] {
  const trimmed = lines.map((l) => l.replace(/[ \t]+$/, ''))
  while (trimmed.length > 0 && trimmed[0].trim() === '') trimmed.shift()
  while (trimmed.length > 0 && trimmed[trimmed.length - 1].trim() === '') trimmed.pop()
  return trimmed
}

function alignBlocks(blocks: string[][], align: AlignMode): string[] {
  const blockWidths = blocks.map((b) =>
    b.reduce((m, l) => Math.max(m, getLineCellWidth(l)), 0),
  )
  const globalMax = Math.max(0, ...blockWidths)
  const joined: string[] = []

  blocks.forEach((block, i) => {
    if (i > 0) joined.push('')
    const diff = Math.max(0, globalMax - blockWidths[i])
    const shift =
      align === 'right' ? diff : align === 'center' ? Math.floor(diff / 2) : 0
    const prefix = shift > 0 ? ' '.repeat(shift) : ''
    for (const line of block) {
      joined.push(prefix + line)
    }
  })

  return joined
}

function renderSingleLine(
  line: string,
  options: RenderAsciiOptions,
): { lines: string[]; engine: 'pixel' | 'slant' | 'canvas' } {
  const { style, fontSource, size, letterSpacing, mosaicPattern, italicTilt } = options
  if (!line.trim()) {
    return { lines: [''], engine: 'pixel' }
  }

  // Size multiplier presets
  const pixelScale = size === 'large' ? 2 : 1
  const canvasBaseH = size === 'compact' ? 9 : size === 'large' ? 15 : 12

  // Special case: Classic FIGlet Slant
  if (
    style === 'slant' &&
    (fontSource === 'auto' || fontSource === 'pixel') &&
    !hasNonAsciiOrUnsupported(line, SLANT_FONT_5)
  ) {
    return { lines: renderClassicSlant(line, letterSpacing), engine: 'slant' }
  }

  // Special case: Mini compact 3-row half-block
  if (
    style === 'mini' &&
    (fontSource === 'auto' || fontSource === 'pixel') &&
    !hasNonAsciiOrUnsupported(line, PIXEL_FONT_5)
  ) {
    let gray = buildPixelFontBitmap(line, PIXEL_FONT_5, Math.max(1, letterSpacing), 1, 1)
    if (italicTilt) gray = applyTilt(gray)
    return { lines: renderHalfBlock(toBoolGrid(gray)), engine: 'pixel' }
  }

  const canUsePixel7 =
    (fontSource === 'auto' || fontSource === 'pixel') &&
    !hasNonAsciiOrUnsupported(line, PIXEL_FONT_7)

  const prefersCanvas =
    !canUsePixel7 ||
    (style === 'braille' && typeof document !== 'undefined') ||
    (style === 'ascii-shade' && typeof document !== 'undefined')

  let grayGrid: number[][] | null = null
  let engine: 'pixel' | 'canvas' = 'pixel'

  if (prefersCanvas && typeof document !== 'undefined') {
    const heightMul =
      style === 'braille'
        ? 2.8
        : style === 'block-hd'
          ? 1.5
          : style === 'mini'
            ? 0.65
            : 1.0
    const aspectX =
      style === 'braille'
        ? 1.05
        : style === 'block-hd' || style === 'mini'
          ? 1.05
          : style === 'mosaic'
            ? 1.1
            : 1.65
    const targetH = Math.max(6, Math.round(canvasBaseH * heightMul))
    grayGrid = rasterizeLineWithCanvas(line, targetH, fontSource, letterSpacing, aspectX)
    if (grayGrid) engine = 'canvas'
  }

  if (!grayGrid) {
    const sx =
      style === 'block-hd' || style === 'braille'
        ? pixelScale * 2
        : style === 'mosaic'
          ? 1
          : pixelScale
    const sy = style === 'braille' ? pixelScale * 2 : pixelScale
    const extraSpacing =
      style === 'ansi-shadow' ? 1 : style === 'voxel-3d' ? 2 : 0
    grayGrid = buildPixelFontBitmap(
      line,
      PIXEL_FONT_7,
      Math.max(1, letterSpacing + extraSpacing),
      sx,
      sy,
    )
    engine = 'pixel'
  }

  if (italicTilt || (style === 'slant' && engine === 'canvas')) {
    grayGrid = applyTilt(grayGrid)
  }

  const threshold = engine === 'canvas' ? (style === 'braille' ? 85 : 105) : 96
  const boolGrid = toBoolGrid(grayGrid, threshold)

  switch (style) {
    case 'ansi-shadow':
      return { lines: renderAnsiShadow(boolGrid), engine }
    case 'slant':
      return { lines: renderAnsiShadow(boolGrid), engine }
    case 'voxel-3d':
      return { lines: renderVoxel3d(boolGrid), engine }
    case 'block-hd':
    case 'mini':
      return { lines: renderHalfBlock(boolGrid), engine }
    case 'blueprint':
      return { lines: renderBlueprint(boolGrid), engine }
    case 'braille':
      return { lines: renderBraille(boolGrid), engine }
    case 'ascii-shade':
      return { lines: renderAsciiShade(grayGrid), engine }
    case 'matrix':
      return { lines: renderMatrix(boolGrid, line), engine }
    case 'mosaic':
      return { lines: renderMosaic(boolGrid, mosaicPattern), engine }
    default:
      return { lines: renderAnsiShadow(boolGrid), engine }
  }
}

export function renderAsciiText(options: RenderAsciiOptions): AsciiRenderResult {
  const rawLines = options.text.replace(/\r\n/g, '\n').split('\n').slice(0, 4)
  const nonEmpty = rawLines.length > 0 ? rawLines : ['PANETOOL']

  let engineUsed: 'pixel' | 'slant' | 'canvas' = 'pixel'
  const renderedBlocks = nonEmpty.map((line) => {
    const res = renderSingleLine(line, options)
    if (res.engine === 'canvas') engineUsed = 'canvas'
    else if (res.engine === 'slant' && engineUsed !== 'canvas') engineUsed = 'slant'
    return res.lines
  })

  const lines = alignBlocks(renderedBlocks, options.align)
  const maxCols = lines.reduce((m, l) => Math.max(m, getLineCellWidth(l)), 0)
  return {
    lines,
    engineUsed,
    maxCols,
    rowCount: lines.length,
  }
}
